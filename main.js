// Find Marco — Main Game Orchestrator, Pure-Skill Occlusion Raycasting, Lifecycle, Quality Scaler & Diagnostics.
import * as THREE from 'three';
import { clamp, Storage, disposeObject3D } from './js/utils.js';
import { createProceduralTextureLibrary, initEnvironmentIBL } from './js/materials.js';
import { renderTargetPortraits } from './js/models.js';
import { STAGES, generateLevel } from './js/levels.js';
import { VfxSystem } from './js/vfx.js';
import { AudioSystem } from './js/audio.js';
import { CameraRig, InputManager, triggerGamepadRumble } from './js/input.js';
import { GameUI } from './js/ui.js';

const ALL_TARGET_IDS = ['marco', 'pip', 'astrolabe', 'bramble', 'lantern'];

class FindMarcoGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.seed = this._readUrlSeed() || (Math.floor(Date.now() % 100000) + 17);
    this.runSeedCounter = 0;

    // 1. Renderer setup (DPR capped at 2, ACES Filmic, PCFShadowMap)
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;

    this.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.activeDpr = this.maxDpr;
    this.renderer.setPixelRatio(this.activeDpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    // 2. Scene, Camera, Lighting Rig & IBL
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / Math.max(1, window.innerHeight), 0.25, 360);
    this.envTex = initEnvironmentIBL(this.renderer, this.scene);
    this.texLib = createProceduralTextureLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.sharedTextures = new Set(Object.values(this.texLib));

    this._initLights();

    // 3. Core Systems (VFX, Audio, CameraRig, Input, UI)
    this.vfx = new VfxSystem(this.renderer, this.scene, this.camera, this.seed + 31);
    this.audio = new AudioSystem(this.seed + 53);
    this.cameraRig = new CameraRig(this.camera);

    // Render live 3D studio portraits of all 5 targets directly from procedural 3D models
    this.portraits = renderTargetPortraits(this.renderer, ALL_TARGET_IDS);

    // Persistent scores
    this.highScore = Number(Storage.get('highScore', 0)) || 0;
    this.stageBests = Storage.get('stageBests', {}) || {};
    this.reducedMotion = Boolean(Storage.get('reducedMotion', false));

    // Gameplay state
    this.state = 'title'; // 'title' | 'stages' | 'playing' | 'paused' | 'clear' | 'gameover'
    this.stageIndex = 0;
    this.currentLevel = null;
    this.timeLeft = 95;
    this.lastWholeSecond = 95;
    this.stageScore = 0;
    this.runScore = 0;
    this.streak = 0;
    this.missesInStage = 0;
    this.inspectCooldown = 0;
    this.lastMissTime = -10;
    this.stageClearDelay = 0;

    // Simulation clocks & hitstop
    this.elapsed = 0;
    this.gameplayElapsed = 0;
    this.hitstopRemaining = 0;
    this.timeScale = 1.0;
    this.pausedForScreenshot = false;

    // Adaptive FPS quality scaler
    this.qualityTier = 'high';
    this.fpsSmoothed = 60;
    this.lowFpsSeconds = 0;

    this.raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._projVec = new THREE.Vector3();

    // UI + Input wiring
    this.ui = new GameUI({
      onStartGrandTour: () => this.startGrandTour(),
      onSelectStage: (idx) => this.startStage(idx, true),
      onPauseToggle: () => this.togglePause(),
      onResume: () => this.resumeGame(),
      onRestartStage: () => this.restartCurrentStage(),
      onNextStage: () => this.advanceNextStage(),
      onReturnTitle: () => this.returnToTitle(),
      onResetCamera: () => this.cameraRig.resetView(),
      onVolumeChange: (val) => this._setVolume(val),
      onVolumeDelta: (delta) => this._setVolume(this.audio.volume + delta),
      onMuteToggle: () => this._toggleMute(),
      onToggleReducedMotion: () => this.setReducedMotion(!this.reducedMotion),
      onCycleControlMode: () => this.input.cycleControlSubMode(),
      onDossierVisibility: (open) => this._onDossierVisibility(open),
      onUiMove: () => { this.audio.unlock(); this.audio.playUiMove(); },
      onUiConfirm: () => { this.audio.unlock(); this.audio.playUiConfirm(); },
      getInputMode: () => this.input?.inputMode || 'pc',
    });
    this.ui.setPortraits(this.portraits);
    this.ui.syncAudioState(this.audio.volume, this.audio.muted);
    this.ui.syncReducedMotion(this.reducedMotion);
    this.ui.updateHighScore(this.highScore);
    this.ui.renderStageSelect(STAGES, this.stageBests);

    this.input = new InputManager(this.canvas, this.cameraRig, {
      onUserGesture: () => this._onFirstGesture(),
      onInputModeChange: (mode, subMode) => this.ui.updateInputMode(mode, subMode),
      onSubModeChange: (subMode) => this.ui.updateInputMode(this.input.inputMode, subMode),
      onInspectPoint: (nx, ny, sx, sy) => this.inspectAtNdc(nx, ny, sx, sy),
      onPauseToggle: () => this.togglePause(),
      onToggleDossier: () => this._toggleDossier(),
      onMenuNav: (dir) => this.ui.navigateMenu(dir),
      onMenuConfirm: () => this.ui.confirmMenu(),
      onMenuBack: () => this._handleMenuBack(),
    });
    this.ui.updateInputMode('pc', 'pan');

    this.setReducedMotion(this.reducedMotion);

    // Load Stage 1 diorama live behind the Title Screen!
    this._loadLevel(0, this.seed, true);
    this.cameraRig.showcaseOrbit = true;
    this.ui.showScreen('title');

    this._bindLifecycle();
    this._exposeHooks();
    this._updateDiagnostics();

    this.lastFrameMs = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _readUrlSeed() {
    try {
      const p = new URLSearchParams(window.location.search);
      const s = Number(p.get('seed'));
      return Number.isFinite(s) && s > 0 ? Math.floor(s) : 0;
    } catch {
      return 0;
    }
  }

  _initLights() {
    this.keyLight = new THREE.DirectionalLight(0xffe6ba, 2.3);
    this.keyLight.position.set(18, 26, 15);
    this.keyLight.castShadow = true;
    const isMobile = Math.min(window.innerWidth, window.innerHeight) < 760;
    const mapSize = isMobile ? 1024 : 2048;
    this.keyLight.shadow.mapSize.set(mapSize, mapSize);
    this.keyLight.shadow.camera.near = 4;
    this.keyLight.shadow.camera.far = 72;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0007;
    this.keyLight.shadow.normalBias = 0.03;

    this.hemiLight = new THREE.HemisphereLight(0x9cd0ff, 0x8a6d52, 0.95);
    this.rimLight = new THREE.DirectionalLight(0x7bc9ff, 0.72);
    this.rimLight.position.set(-16, 14, -18);

    this.scene.add(this.keyLight, this.hemiLight, this.rimLight);
  }

  _applyStageLighting(theme) {
    this.keyLight.color.setHex(theme.keyColor);
    this.keyLight.intensity = theme.keyIntensity;
    this.keyLight.position.set(...theme.keyPos);

    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;

    this.rimLight.color.setHex(theme.rimColor);
    this.rimLight.intensity = theme.rimIntensity;
    this.rimLight.position.set(-theme.keyPos[0] * 0.85, theme.keyPos[1] * 0.55, -theme.keyPos[2] * 0.85);

    this.renderer.toneMappingExposure = theme.exposure || 1.02;
    this.scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);
    this.scene.background = new THREE.Color(theme.skyHorizon);
  }

  _loadLevel(stageIdx, levelSeed, snapCamera = false) {
    if (this.currentLevel) {
      this.scene.remove(this.currentLevel.root);
      disposeObject3D(this.currentLevel.root, null, this.sharedTextures);
      this.currentLevel = null;
    }
    this.vfx.clearStageVfx();

    this.stageIndex = clamp(stageIdx, 0, STAGES.length - 1);
    const level = generateLevel(this.stageIndex, levelSeed, this.texLib);
    this.currentLevel = level;
    this.scene.add(level.root);

    this._applyStageLighting(level.stage.theme);
    this.vfx.setupStageAmbient(level.stage.ambientType, level.boundsRadius);
    this.cameraRig.configureForLevel(level.cameraDefaults, level.boundsRadius, snapCamera);

    this.timeLeft = level.stage.timeLimit;
    this.lastWholeSecond = Math.ceil(this.timeLeft);
    this.stageScore = 0;
    this.streak = 0;
    this.missesInStage = 0;
    this.inspectCooldown = 0;
    this.lastMissTime = -10;
    this.stageClearDelay = 0;

    this.audio.setStageMusic(level.stage.musicStyle);
    this.audio.setUrgent(false);
    this.ui.setupStageHud(level.stage, level.targets);
  }

  _onFirstGesture() {
    if (!this.audio.unlocked) {
      this.audio.unlock();
      if (this.state === 'playing' || this.state === 'title') {
        this.audio.startMusic();
      }
    }
  }

  _setVolume(val) {
    this.audio.unlock();
    this.audio.setVolume(val);
    this.ui.syncAudioState(this.audio.volume, this.audio.muted);
    this._updateDiagnostics();
  }

  _toggleMute() {
    this.audio.unlock();
    this.audio.toggleMute();
    this.ui.syncAudioState(this.audio.volume, this.audio.muted);
    this._updateDiagnostics();
  }

  setReducedMotion(on) {
    this.reducedMotion = Boolean(on);
    Storage.set('reducedMotion', this.reducedMotion);
    this.vfx.setReducedMotion(this.reducedMotion);
    this.cameraRig.setReducedMotion(this.reducedMotion);
    this.ui.syncReducedMotion(this.reducedMotion);
  }

  // --------------------------------------------------------------------------
  // State Transitions
  // --------------------------------------------------------------------------
  startGrandTour() {
    this.audio.unlock();
    this.audio.playUiConfirm();
    this.runScore = 0;
    this.startStage(0, false);
  }

  startStage(stageIdx, resetRunScore = true) {
    this.audio.unlock();
    if (resetRunScore) this.runScore = 0;
    this.runSeedCounter++;
    const levelSeed = this._readUrlSeed() ? this.seed + this.runSeedCounter - 1 : this.seed + this.runSeedCounter * 37;
    this._loadLevel(stageIdx, levelSeed, false);

    this.state = 'playing';
    this.cameraRig.showcaseOrbit = false;
    this.input.setGamePhase('playing');
    this.ui.showScreen('playing');
    this.ui.updateScore(this.runScore + this.stageScore, 1);
    this.audio.startMusic();
  }

  restartCurrentStage() {
    this.audio.unlock();
    this.audio.playUiConfirm();
    this.startStage(this.stageIndex, false);
  }

  advanceNextStage() {
    this.audio.unlock();
    this.audio.playUiConfirm();
    if (this.stageIndex + 1 < STAGES.length) {
      this.startStage(this.stageIndex + 1, false);
    } else {
      this.startGrandTour();
    }
  }

  togglePause() {
    if (this.ui.dossierOpen) {
      this.ui.setDossierOpen(false);
      return;
    }
    if (this.state === 'playing') {
      this.state = 'paused';
      this.input.setGamePhase('menu');
      this.ui.showScreen('pause');
      this.audio.playUiMove();
    } else if (this.state === 'paused') {
      this.resumeGame();
    }
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.input.setGamePhase('playing');
    this.ui.showScreen('playing');
    this.audio.resumeFromHidden();
    this.audio.playUiConfirm();
  }

  returnToTitle() {
    this.audio.playUiMove();
    this.state = 'title';
    this.input.setGamePhase('menu');
    this.cameraRig.showcaseOrbit = true;
    this.ui.renderStageSelect(STAGES, this.stageBests);
    this.ui.updateHighScore(this.highScore);
    this.ui.showScreen('title');
  }

  _toggleDossier() {
    if (this.state !== 'playing') return;
    if (this.ui.dossierOpen) {
      this.ui.setDossierOpen(false);
    } else {
      this.ui.openDossierDetail();
    }
  }

  _onDossierVisibility(open) {
    if (this.state === 'playing') {
      this.input.setGamePhase(open ? 'menu' : 'playing');
    }
  }

  _handleMenuBack() {
    if (this.ui.dossierOpen) {
      this.ui.setDossierOpen(false);
      return;
    }
    if (this.state === 'paused') {
      this.resumeGame();
    } else if (this.ui.activeScreen === 'stages') {
      if (this.state === 'paused') this.ui.showScreen('pause');
      else this.ui.showScreen('title');
    } else if (this.state === 'clear' || this.state === 'gameover') {
      this.returnToTitle();
    }
  }

  // --------------------------------------------------------------------------
  // Pure-Skill Inspection & Line-of-Sight Occlusion Raycasting
  // --------------------------------------------------------------------------
  inspectAtNdc(ndcX, ndcY, screenX, screenY) {
    if (this.state !== 'playing' || !this.currentLevel || this.stageClearDelay > 0) return null;
    if (this.inspectCooldown > 0) return { outcome: 'cooldown' };

    this._ndc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this._ndc, this.camera);

    // 1. Find nearest opaque world wall/building hit distance so you CANNOT click through walls!
    const staticHits = this.raycaster.intersectObjects(this.currentLevel.staticMeshes, false);
    const wallDist = staticHits.length > 0 ? staticHits[0].distance : Infinity;

    // 2. Check all unfound hero targets (ray-mesh OR fair tight ray-capsule distance, verified in front of walls!)
    let foundTarget = null;
    let bestTargetDist = Infinity;
    const ray = this.raycaster.ray;
    const closestPt = new THREE.Vector3();

    for (const t of this.currentLevel.targets) {
      if (t.found) continue;

      // Exact mesh hit check first
      const meshHits = this.raycaster.intersectObject(t.group, true);
      if (meshHits.length > 0) {
        const d = meshHits[0].distance;
        if (d < wallDist + 0.35 && d < bestTargetDist) {
          bestTargetDist = d;
          foundTarget = t;
          continue;
        }
      }

      // Fair precision bounding capsule check (prevents frustrating sub-pixel misses on small props like Pip/Bramble)
      const center = t.worldPos;
      ray.closestPointToPoint(center, closestPt);
      const distFromRay = closestPt.distanceTo(center);
      const camDist = this.camera.position.distanceTo(center);
      // Tighten generosity when far out so players still need to zoom/aim deliberately
      const hitRadius = t.colliderRadius * clamp(0.88 + camDist * 0.012, 0.9, 1.22);
      if (distFromRay <= hitRadius && camDist < wallDist + 0.45 && camDist < bestTargetDist) {
        bestTargetDist = camDist;
        foundTarget = t;
      }
    }

    if (foundTarget) {
      return this._handleTargetFound(foundTarget, screenX, screenY);
    }

    // 3. Missed! Check if player clicked a lookalike decoy citizen for crisp teaching feedback
    let hitPos = staticHits.length > 0 ? staticHits[0].point.clone() : null;
    let isDecoy = false;
    let decoyText = 'Not a target!';

    const crowdHits = this.raycaster.intersectObjects(this.currentLevel.crowdSystem.clickableMeshes, false);
    if (crowdHits.length > 0 && crowdHits[0].distance < wallDist + 0.25) {
      const hit = crowdHits[0];
      hitPos = hit.point.clone();
      const idx = this.currentLevel.crowdSystem.resolveCitizenIndex(hit);
      if (idx >= 0) {
        this.currentLevel.crowdSystem.triggerStartle(idx);
        const citizen = this.currentLevel.crowdSystem.citizens[idx];
        if (citizen?.isDecoy) {
          isDecoy = true;
          decoyText = citizen.decoyLabel || 'Lookalike Decoy!';
        } else {
          decoyText = 'Just a local!';
        }
      }
    }

    if (!hitPos) {
      // Clicked empty sky/water — still penalizes spam clicking!
      hitPos = new THREE.Vector3();
      ray.at(14, hitPos);
    }

    return this._handleMisclick(hitPos, isDecoy, decoyText, screenX, screenY);
  }

  _handleTargetFound(target, screenX, screenY) {
    target.found = true;
    target.celebrate();
    this.streak++;

    const multiplier = Math.min(2.5, 1 + (this.streak - 1) * 0.5);
    const awarded = Math.round(target.points * multiplier);
    this.stageScore += awarded;

    // Small breather time bonus on secondary finds only (never trivializes the clock)
    if (!target.isPrimary) {
      this.timeLeft = Math.min(this.currentLevel.stage.timeLimit, this.timeLeft + 4.0);
    }

    // 5-beat kinesthetic feel + VFX + Audio sync
    this.hitstopRemaining = target.isPrimary ? 0.08 : 0.055;
    this.timeScale = 0.08;
    this.cameraRig.addTrauma(target.isPrimary ? 0.22 : 0.14);
    this.cameraRig.punchFov(target.isPrimary ? -3.8 : -2.4);
    this.cameraRig.focusBrieflyOn(target.worldPos);
    this.vfx.triggerDiscovery(target.worldPos, target.isPrimary);
    this.audio.playFind(this.streak, target.isPrimary);
    triggerGamepadRumble(target.isPrimary ? 210 : 120, target.isPrimary ? 0.55 : 0.3, 0.3);

    this.ui.markTargetFound(target.id);
    this.ui.updateScore(this.runScore + this.stageScore, multiplier);
    this.ui.punchScore();

    const label = target.isPrimary
      ? `MARCO FOUND! +${awarded.toLocaleString()}`
      : `${target.name.toUpperCase()}! +${awarded.toLocaleString()}`;
    this.ui.spawnFloatingFeedback(screenX, screenY, label, target.isPrimary ? 'marco' : 'find');

    // Check if all targets in the stage are found!
    const allFound = this.currentLevel.targets.every((t) => t.found);
    if (allFound) {
      this.stageClearDelay = 1.35;
      this.audio.setUrgent(false);
    }

    return { outcome: 'found', targetId: target.id, awarded };
  }

  _handleMisclick(worldPos, isDecoy, decoyText, screenX, screenY) {
    const isHasty = this.elapsed - this.lastMissTime < 2.6;
    const penaltySec = isHasty ? 7.0 : 5.0;
    this.lastMissTime = this.elapsed;
    this.missesInStage++;
    this.streak = 0;
    this.inspectCooldown = 0.85;
    this.timeLeft = Math.max(0, this.timeLeft - penaltySec);

    this.cameraRig.addTrauma(0.26);
    this.vfx.triggerMisclick(worldPos);
    this.audio.playMisclick(isDecoy);
    triggerGamepadRumble(160, 0.65, 0.45);

    this.ui.updateScore(this.runScore + this.stageScore, 1);
    this.ui.updateTimer(this.timeLeft);
    this.ui.pulsePenalty();

    const msg = isHasty ? `-${penaltySec}s · HASTY CLICK!` : `-${penaltySec}s · ${decoyText}`;
    this.ui.spawnFloatingFeedback(screenX, screenY, msg, 'miss');

    if (this.timeLeft <= 0) {
      this._triggerGameOver();
    }
    return { outcome: 'miss', isDecoy, penaltySec };
  }

  _triggerStageClear() {
    this.state = 'clear';
    this.input.setGamePhase('menu');
    this.cameraRig.showcaseOrbit = true;

    const stage = this.currentLevel.stage;
    const foundPoints = this.stageScore;
    const timeBonus = Math.round(this.timeLeft * 25);
    const precisionBonus = this.missesInStage === 0 ? 750 : 0;
    const stageTotal = foundPoints + timeBonus + precisionBonus;
    this.runScore += stageTotal;
    this.stageScore = 0;

    if (this.runScore > this.highScore) {
      this.highScore = this.runScore;
      Storage.set('highScore', this.highScore);
    }
    if (stageTotal > (this.stageBests[stage.id] || 0)) {
      this.stageBests[stage.id] = stageTotal;
      Storage.set('stageBests', this.stageBests);
    }

    this.ui.updateHighScore(this.highScore);
    this.ui.renderStageSelect(STAGES, this.stageBests);
    this.audio.playStageClear();

    this.ui.showStageClear({
      stage,
      foundPoints,
      timeBonus,
      precisionBonus,
      stageTotal,
      runScore: this.runScore,
      highScore: this.highScore,
      isFinalStage: this.stageIndex >= STAGES.length - 1,
    });
    this._updateDiagnostics();
  }

  _triggerGameOver() {
    this.state = 'gameover';
    this.input.setGamePhase('menu');
    this.cameraRig.showcaseOrbit = true;
    this.audio.setUrgent(false);
    this.audio.playGameOver();

    const totalScore = this.runScore + this.stageScore;
    if (totalScore > this.highScore) {
      this.highScore = totalScore;
      Storage.set('highScore', this.highScore);
      this.ui.updateHighScore(this.highScore);
    }

    const foundCount = this.currentLevel.targets.filter((t) => t.found).length;
    this.ui.showGameOver({
      stage: this.currentLevel.stage,
      foundCount,
      totalTargets: this.currentLevel.targets.length,
      runScore: totalScore,
      highScore: this.highScore,
    });
    this._updateDiagnostics();
  }

  // --------------------------------------------------------------------------
  // Viewport Resize, Visibility Auto-Pause & Adaptive Performance Scaling
  // --------------------------------------------------------------------------
  _bindLifecycle() {
    const onResize = () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
      this._applyDprForTier();
      this.renderer.setSize(w, h, false);
      this.vfx.resize(w, h, this.activeDpr);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

    // Automatically pause gameplay & suspend audio when tab is hidden!
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.audio.suspendForHidden();
        if (this.state === 'playing') {
          this.state = 'paused';
          this.input.setGamePhase('menu');
          this.ui.showScreen('pause');
          this._updateDiagnostics();
        }
      } else {
        this.lastFrameMs = performance.now();
        if (this.state !== 'paused') {
          this.audio.resumeFromHidden();
        }
      }
    });
  }

  _applyDprForTier() {
    if (this.qualityTier === 'high') this.activeDpr = this.maxDpr;
    else if (this.qualityTier === 'medium') this.activeDpr = Math.min(this.maxDpr, 1.35);
    else this.activeDpr = Math.min(this.maxDpr, 1.1);
    this.renderer.setPixelRatio(this.activeDpr);
  }

  _monitorPerformance(dt) {
    if (dt <= 0.001 || dt > 0.25) return;
    const instFps = 1 / dt;
    this.fpsSmoothed = this.fpsSmoothed * 0.92 + instFps * 0.08;

    if (this.fpsSmoothed < 32 && this.elapsed > 3.5) {
      this.lowFpsSeconds += dt;
      if (this.lowFpsSeconds > 2.4) {
        this.lowFpsSeconds = 0;
        if (this.qualityTier === 'high') {
          this.qualityTier = 'medium';
          this._applyDprForTier();
          this.vfx.setQualityTier('medium');
          this.vfx.resize(window.innerWidth, window.innerHeight, this.activeDpr);
        } else if (this.qualityTier === 'medium') {
          this.qualityTier = 'low';
          this._applyDprForTier();
          this.vfx.setQualityTier('low');
          this.keyLight.castShadow = false;
        }
      }
    } else {
      this.lowFpsSeconds = Math.max(0, this.lowFpsSeconds - dt * 0.5);
    }
  }

  // --------------------------------------------------------------------------
  // Main Render & Simulation Loop
  // --------------------------------------------------------------------------
  _loop(nowMs) {
    requestAnimationFrame(this._loop);
    const rawDt = Math.min(0.05, Math.max(0.0001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    if (this.pausedForScreenshot) {
      return;
    }

    this._monitorPerformance(rawDt);

    // Hitstop decays in real time so feedback stays snappy
    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining -= rawDt;
      if (this.hitstopRemaining <= 0) this.timeScale = 1.0;
    }

    const isActivelyPlaying = this.state === 'playing' && !this.ui.dossierOpen;
    const simDt = this.state === 'paused' ? 0 : rawDt * this.timeScale;

    this.elapsed += rawDt;
    this.gameplayElapsed += simDt;

    this.input.update(rawDt);
    this.cameraRig.update(rawDt);

    if (this.currentLevel && this.state !== 'paused') {
      this.currentLevel.update(this.gameplayElapsed, simDt);
    }

    if (isActivelyPlaying) {
      if (this.inspectCooldown > 0) {
        this.inspectCooldown = Math.max(0, this.inspectCooldown - rawDt);
      }

      if (this.stageClearDelay > 0) {
        this.stageClearDelay -= rawDt;
        if (this.stageClearDelay <= 0) {
          this._triggerStageClear();
        }
      } else {
        this.timeLeft = Math.max(0, this.timeLeft - rawDt);
        this.ui.updateTimer(this.timeLeft);
        this.audio.setUrgent(this.timeLeft <= 20 && this.timeLeft > 0);

        const whole = Math.ceil(this.timeLeft);
        if (whole !== this.lastWholeSecond) {
          this.lastWholeSecond = whole;
          if (whole <= 10 && whole > 0) {
            this.audio.playTick(whole <= 5);
          }
        }

        if (this.timeLeft <= 0) {
          this._triggerGameOver();
        }
      }
    }

    this.vfx.update(rawDt, this.elapsed);
    this.renderer.info.reset();
    this.vfx.render();
    this._updateDiagnostics();
  }

  // --------------------------------------------------------------------------
  // Diagnostics & Deterministic Verification Contract (No Visible Debug UI)
  // --------------------------------------------------------------------------
  _updateDiagnostics() {
    const info = this.renderer.info;
    window.__THREE_GAME_DIAGNOSTICS__ = {
      state: this.state,
      stageIndex: this.stageIndex,
      stageName: this.currentLevel?.stage?.name || '',
      fps: Math.round(this.fpsSmoothed),
      dpr: Number(this.activeDpr.toFixed(2)),
      qualityTier: this.qualityTier,
      timeLeft: Number(this.timeLeft.toFixed(2)),
      score: this.runScore + this.stageScore,
      highScore: this.highScore,
      foundCount: this.currentLevel ? this.currentLevel.targets.filter((t) => t.found).length : 0,
      totalTargets: this.currentLevel ? this.currentLevel.targets.length : 0,
      crowdCount: this.currentLevel?.crowdSystem?.count || 0,
      render: {
        calls: info.render.calls,
        triangles: info.render.triangles,
      },
      memory: {
        geometries: info.memory.geometries,
        textures: info.memory.textures,
      },
      audio: {
        unlocked: this.audio.unlocked,
        volume: Number(this.audio.volume.toFixed(2)),
        muted: this.audio.muted,
        state: this.audio.ctx ? this.audio.ctx.state : 'idle',
      },
    };
  }

  _exposeHooks() {
    window.__GAME_TEST__ = {
      setSeed: (s) => {
        this.seed = Number(s) || 42;
      },
      setPausedForScreenshot: (paused) => {
        this.pausedForScreenshot = Boolean(paused);
        if (this.pausedForScreenshot) {
          this.renderer.info.reset();
          this.vfx.render();
          this._updateDiagnostics();
        }
      },
      stepAndRender: (dt = 0.05) => {
        const step = Math.min(0.1, Math.max(0.001, Number(dt) || 0.05));
        this.elapsed += step;
        this.gameplayElapsed += step;
        if (this.inspectCooldown > 0) this.inspectCooldown = Math.max(0, this.inspectCooldown - step);
        if (this.stageClearDelay > 0) {
          this.stageClearDelay -= step;
          if (this.stageClearDelay <= 0) this._triggerStageClear();
        }
        this.cameraRig.update(step);
        if (this.currentLevel && this.state !== 'paused') {
          this.currentLevel.update(this.gameplayElapsed, step);
        }
        this.vfx.update(step, this.elapsed);
        this.renderer.info.reset();
        this.vfx.render();
        this._updateDiagnostics();
      },
      setReducedMotion: (on) => this.setReducedMotion(on),
      setState: (name) => {
        if (name === 'title') {
          this.returnToTitle();
        } else if (name === 'stages') {
          this.ui.showScreen('stages');
        } else if (name === 'playing' || name.startsWith('stage-')) {
          const idx = name.startsWith('stage-') ? clamp(Number(name.split('-')[1]) - 1, 0, STAGES.length - 1) : 0;
          this.runSeedCounter = 0;
          this._loadLevel(idx, this.seed, true);
          this.state = 'playing';
          this.cameraRig.showcaseOrbit = false;
          this.input.setGamePhase('playing');
          this.ui.showScreen('playing');
          this.audio.startMusic();
        } else if (name === 'pause') {
          if (this.state !== 'playing') {
            this.startStage(0, true);
          }
          this.togglePause();
        } else if (name === 'dossier') {
          if (this.state !== 'playing') this.startStage(0, true);
          this.ui.openDossierDetail('marco');
        } else if (name === 'clear') {
          if (!this.currentLevel) this.startStage(0, true);
          this.stageScore = 2400;
          this._triggerStageClear();
        } else if (name === 'gameover') {
          if (!this.currentLevel) this.startStage(0, true);
          this.timeLeft = 0;
          this._triggerGameOver();
        }
        return true;
      },
      focusTargetForQA: (targetId) => {
        const t = this.currentLevel?.targets.find((x) => x.id === targetId);
        if (!t) return null;
        // Find a clean unobstructed angle around the target using fast Box3 occluders
        const testRay = new THREE.Ray();
        const hitTmp = new THREE.Vector3();
        const boxes = this.currentLevel.occluderBoxes || [];
        let chosenYaw = 0.6;
        let chosenPitch = 0.68;
        for (let i = 0; i < 12; i++) {
          const yaw = (i / 12) * Math.PI * 2;
          const pitch = i % 2 === 0 ? 0.56 : 0.92;
          const dist = 12;
          const camPos = new THREE.Vector3(
            t.worldPos.x + Math.cos(pitch) * Math.sin(yaw) * dist,
            t.worldPos.y + Math.sin(pitch) * dist,
            t.worldPos.z + Math.cos(pitch) * Math.cos(yaw) * dist
          );
          const dir = new THREE.Vector3().subVectors(t.worldPos, camPos).normalize();
          testRay.set(camPos, dir);
          const maxSq = (dist - 0.55) * (dist - 0.55);
          const blocked = boxes.some((b) => testRay.intersectBox(b, hitTmp) && hitTmp.distanceToSquared(camPos) < maxSq);
          if (!blocked) {
            chosenYaw = yaw;
            chosenPitch = pitch;
            break;
          }
        }
        this.cameraRig.target.copy(t.worldPos);
        this.cameraRig.desiredTarget.copy(t.worldPos);
        this.cameraRig.yaw = chosenYaw;
        this.cameraRig.desiredYaw = chosenYaw;
        this.cameraRig.pitch = chosenPitch;
        this.cameraRig.desiredPitch = chosenPitch;
        this.cameraRig.distance = 8.2;
        this.cameraRig.desiredDistance = 8.2;
        this.cameraRig._applyTransform();
        this.camera.updateMatrixWorld(true);
        this._projVec.copy(t.worldPos).project(this.camera);
        return {
          id: t.id,
          ndcX: this._projVec.x,
          ndcY: this._projVec.y,
          screenX: (this._projVec.x * 0.5 + 0.5) * window.innerWidth,
          screenY: (-this._projVec.y * 0.5 + 0.5) * window.innerHeight,
        };
      },
      getTargets: () =>
        (this.currentLevel?.targets || []).map((t) => ({
          id: t.id,
          name: t.name,
          found: t.found,
          spotKind: t.spotKind,
          pos: [t.worldPos.x, t.worldPos.y, t.worldPos.z],
        })),
      getDecoyScreenPoint: () => {
        const decoys = (this.currentLevel?.crowdSystem?.citizens || []).filter((c) => c.isDecoy);
        if (!decoys.length) return null;
        const c = decoys[0];
        const p = new THREE.Vector3(c.curX, c.curY + 0.55, c.curZ);
        this.cameraRig.target.copy(p);
        this.cameraRig.desiredTarget.copy(p);
        this.cameraRig.distance = 7.5;
        this.cameraRig.desiredDistance = 7.5;
        this.cameraRig._applyTransform();
        this.camera.updateMatrixWorld(true);
        p.project(this.camera);
        return {
          screenX: (p.x * 0.5 + 0.5) * window.innerWidth,
          screenY: (-p.y * 0.5 + 0.5) * window.innerHeight,
          label: c.decoyLabel,
        };
      },
    };
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new FindMarcoGame();
});
