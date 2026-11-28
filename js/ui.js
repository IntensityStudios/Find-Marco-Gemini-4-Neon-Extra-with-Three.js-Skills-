// Artisanal Cartographer's Brass & Slate UI: Real Rotary Volume Knob, 3D Portrait Dossier Strip,
// Unified Spatial Focus Navigator (Arrows/D-Pad + Enter/Back), Adaptive Control Hints, and Menus.
import { clamp, formatTime, formatScore } from './utils.js';

const CONTROL_HINTS = {
  pc: 'Drag: Pan · Right-Drag / Q·E: Orbit · Scroll: Zoom · Click: Inspect · Esc: Pause',
  touch: 'Tap: Inspect · Drag: Pan · Pinch & Twist: Zoom & Orbit',
  gamepad: 'L-Stick: Pan · R-Stick: Orbit · LT/RT: Zoom · A: Inspect · X: Reset · Start: Pause',
  tv: 'Arrows: Move · OK: Inspect · M / Chip: Switch Pan/Orbit/Zoom · Back: Pause',
};

const MUTE_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M11 5L6 9H3v6h3l5 4V5zm4.5 7c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zm2.5 0c0 3.04-1.72 5.68-4.25 7l-.75-1.45A6.25 6.25 0 0016.5 12c0-2.42-1.36-4.53-3.5-5.55L13.75 5C16.28 6.32 18 8.96 18 12z"/></svg>`;
const MUTED_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M11 5L6 9H3v6h3l5 4V5zm9.7 4.3l-1.4-1.4L17 10.2l-2.3-2.3-1.4 1.4 2.3 2.3-2.3 2.3 1.4 1.4 2.3-2.3 2.3 2.3 1.4-1.4-2.3-2.3 2.3-2.3z"/></svg>`;

// ============================================================================
// Real Interactive Brass Rotary Volume Knob Widget (SVG + Pointer/Wheel/Keyboard)
// ============================================================================
class RotaryVolumeKnob {
  constructor(container, onChange, initialVal = 0.72) {
    this.container = container;
    this.onChange = onChange;
    this.value = clamp(initialVal, 0, 1);
    this.muted = false;
    this.dragging = false;
    this.dragStartY = 0;
    this.dragStartVal = this.value;

    const btn = document.createElement('div');
    btn.className = 'volume-knob focusable';
    btn.tabIndex = 0;
    btn.setAttribute('role', 'slider');
    btn.setAttribute('aria-label', 'Master Volume');
    btn.setAttribute('aria-valuemin', '0');
    btn.setAttribute('aria-valuemax', '100');
    btn.title = 'Volume Knob (Drag, Scroll, or Arrows)';

    // Build machined SVG brass dial with 270° swept track, glowing saffron arc, tick marks, and indicator notch
    const ticks = [];
    for (let i = 0; i <= 10; i++) {
      const deg = -135 + (i / 10) * 270;
      const rad = ((deg - 90) * Math.PI) / 180;
      const x1 = 24 + Math.cos(rad) * 19.5;
      const y1 = 24 + Math.sin(rad) * 19.5;
      const x2 = 24 + Math.cos(rad) * 22.2;
      const y2 = 24 + Math.sin(rad) * 22.2;
      ticks.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="knob-tick"/>`);
    }

    btn.innerHTML = `
      <svg viewBox="0 0 48 48" class="knob-svg" aria-hidden="true">
        <g class="knob-ticks">${ticks.join('')}</g>
        <circle cx="24" cy="24" r="16" class="knob-track" stroke-dasharray="75.4 100.5" transform="rotate(135 24 24)"/>
        <circle cx="24" cy="24" r="16" class="knob-fill" stroke-dasharray="0 100.5" transform="rotate(135 24 24)"/>
        <g class="knob-cap">
          <circle cx="24" cy="24" r="12.5" class="knob-body"/>
          <circle cx="24" cy="24" r="10.2" class="knob-rim"/>
          <line x1="24" y1="24" x2="24" y2="14.2" class="knob-needle"/>
          <circle cx="24" cy="24" r="2.2" class="knob-center"/>
        </g>
      </svg>
      <span class="knob-readout">72%</span>
    `;

    container.appendChild(btn);
    this.el = btn;
    this.fillEl = btn.querySelector('.knob-fill');
    this.capEl = btn.querySelector('.knob-cap');
    this.readoutEl = btn.querySelector('.knob-readout');

    this._bind();
    this.render(this.value, this.muted);
  }

  _bind() {
    this.el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.dragging = true;
      this.dragStartY = e.clientY;
      this.dragStartX = e.clientX;
      this.dragStartVal = this.value;
      this.el.classList.add('is-dragging');
      try { this.el.setPointerCapture(e.pointerId); } catch {}
    });

    this.el.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      e.stopPropagation();
      const dy = this.dragStartY - e.clientY;
      const dx = e.clientX - this.dragStartX;
      const delta = (dy + dx * 0.45) / 110;
      const next = clamp(this.dragStartVal + delta, 0, 1);
      if (Math.abs(next - this.value) > 0.004) {
        this.value = next;
        this.onChange(this.value);
      }
    });

    const endDrag = (e) => {
      if (!this.dragging) return;
      e.stopPropagation();
      this.dragging = false;
      this.el.classList.remove('is-dragging');
    };
    this.el.addEventListener('pointerup', endDrag);
    this.el.addEventListener('pointercancel', endDrag);

    this.el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const step = e.deltaY < 0 ? 0.06 : -0.06;
        this.value = clamp(this.value + step, 0, 1);
        this.onChange(this.value);
      },
      { passive: false }
    );

    this.el.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowRight' || e.code === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        this.value = clamp(this.value + 0.08, 0, 1);
        this.onChange(this.value);
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        this.value = clamp(this.value - 0.08, 0, 1);
        this.onChange(this.value);
      }
    });
  }

  render(value, muted) {
    this.value = clamp(value, 0, 1);
    this.muted = Boolean(muted);
    const visual = this.muted ? 0 : this.value;
    const arcLen = 75.4 * visual;
    const deg = -135 + visual * 270;
    this.fillEl.setAttribute('stroke-dasharray', `${arcLen.toFixed(1)} 100.5`);
    this.capEl.setAttribute('transform', `rotate(${deg.toFixed(1)} 24 24)`);
    this.readoutEl.textContent = this.muted ? 'MUTE' : `${Math.round(this.value * 100)}%`;
    this.el.classList.toggle('is-muted', this.muted);
    this.el.setAttribute('aria-valuenow', String(Math.round(visual * 100)));
  }
}

// ============================================================================
// Main Game UI Controller
// ============================================================================
export class GameUI {
  constructor(callbacks) {
    this.cb = callbacks;
    this.portraits = {};
    this.stageTargets = [];
    this.activeScreen = 'title';
    this.dossierOpen = false;
    this.focusedEl = null;

    this.el = {
      hud: document.getElementById('hud'),
      stageCode: document.getElementById('hud-stage-code'),
      stageName: document.getElementById('hud-stage-name'),
      timer: document.getElementById('hud-timer'),
      score: document.getElementById('hud-score'),
      streak: document.getElementById('hud-streak'),
      dossierStrip: document.getElementById('dossier-strip'),
      hintPill: document.getElementById('control-hint'),
      modeToggleBtn: document.getElementById('btn-cam-mode'),
      reticle: document.getElementById('spyglass-reticle'),
      floatLayer: document.getElementById('float-feedback-layer'),
      muteBtns: Array.from(document.querySelectorAll('.btn-mute-toggle')),
      btnResetCam: document.getElementById('btn-reset-cam'),
      btnPause: document.getElementById('btn-pause'),
      // Screens
      screenTitle: document.getElementById('screen-title'),
      screenStages: document.getElementById('screen-stages'),
      screenPause: document.getElementById('screen-pause'),
      screenClear: document.getElementById('screen-clear'),
      screenGameOver: document.getElementById('screen-gameover'),
      screenDossier: document.getElementById('screen-dossier'),
      // Dynamic slots
      titleBest: document.getElementById('title-high-score'),
      stageGrid: document.getElementById('stage-select-grid'),
      dossierDetailBody: document.getElementById('dossier-detail-body'),
      clearTitle: document.getElementById('clear-title'),
      clearSub: document.getElementById('clear-subtitle'),
      clearBreakdown: document.getElementById('clear-breakdown'),
      btnNextStage: document.getElementById('btn-next-stage'),
      overSummary: document.getElementById('gameover-summary'),
      reducedMotionBtn: document.getElementById('btn-reduced-motion'),
    };

    // Instantiate synchronized Brass Rotary Volume Knobs (HUD + Pause Menu)
    this.volumeKnobs = [];
    for (const slot of document.querySelectorAll('.volume-knob-slot')) {
      const knob = new RotaryVolumeKnob(slot, (val) => this.cb.onVolumeChange?.(val), 0.72);
      this.volumeKnobs.push(knob);
    }

    this._bindButtons();
  }

  _bindButtons() {
    document.getElementById('btn-play')?.addEventListener('click', () => this.cb.onStartGrandTour?.());
    document.getElementById('btn-open-stages')?.addEventListener('click', () => this.showScreen('stages'));
    document.getElementById('btn-stages-back')?.addEventListener('click', () => this.showScreen('title'));

    this.el.btnPause?.addEventListener('click', () => this.cb.onPauseToggle?.());
    this.el.btnResetCam?.addEventListener('click', () => this.cb.onResetCamera?.());
    this.el.modeToggleBtn?.addEventListener('click', () => this.cb.onCycleControlMode?.());

    for (const mb of this.el.muteBtns) {
      mb.addEventListener('click', (e) => {
        e.stopPropagation();
        this.cb.onMuteToggle?.();
      });
    }

    document.getElementById('btn-resume')?.addEventListener('click', () => this.cb.onResume?.());
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => this.cb.onRestartStage?.());
    document.getElementById('btn-pause-stages')?.addEventListener('click', () => this.showScreen('stages'));
    document.getElementById('btn-pause-title')?.addEventListener('click', () => this.cb.onReturnTitle?.());
    this.el.reducedMotionBtn?.addEventListener('click', () => this.cb.onToggleReducedMotion?.());

    this.el.btnNextStage?.addEventListener('click', () => this.cb.onNextStage?.());
    document.getElementById('btn-clear-replay')?.addEventListener('click', () => this.cb.onRestartStage?.());
    document.getElementById('btn-clear-title')?.addEventListener('click', () => this.cb.onReturnTitle?.());

    document.getElementById('btn-over-retry')?.addEventListener('click', () => this.cb.onRestartStage?.());
    document.getElementById('btn-over-stages')?.addEventListener('click', () => this.showScreen('stages'));
    document.getElementById('btn-over-title')?.addEventListener('click', () => this.cb.onReturnTitle?.());

    document.getElementById('btn-dossier-close')?.addEventListener('click', () => this.setDossierOpen(false));
  }

  setPortraits(portraitMap) {
    this.portraits = portraitMap;
    const titleImg = document.getElementById('title-marco-portrait');
    if (titleImg && portraitMap.marco) {
      titleImg.src = portraitMap.marco;
    }
  }

  syncAudioState(volume, muted) {
    for (const k of this.volumeKnobs) k.render(volume, muted);
    for (const btn of this.el.muteBtns) {
      btn.innerHTML = muted ? MUTED_SVG : MUTE_SVG;
      btn.setAttribute('aria-pressed', String(muted));
      btn.setAttribute('aria-label', muted ? 'Unmute Audio' : 'Mute Audio');
      btn.classList.toggle('is-muted', muted);
    }
  }

  syncReducedMotion(on) {
    if (this.el.reducedMotionBtn) {
      this.el.reducedMotionBtn.textContent = on ? 'Reduced Motion: ON' : 'Reduced Motion: OFF';
      this.el.reducedMotionBtn.setAttribute('aria-pressed', String(on));
    }
  }

  updateHighScore(score) {
    if (this.el.titleBest) {
      this.el.titleBest.textContent = formatScore(score);
    }
  }

  renderStageSelect(stages, stageBests) {
    const grid = this.el.stageGrid;
    if (!grid) return;
    grid.innerHTML = '';
    for (const s of stages) {
      const best = stageBests[s.id] || 0;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'stage-card focusable';
      card.dataset.stageId = String(s.id);
      card.innerHTML = `
        <div class="stage-card-top">
          <span class="stage-roman">${s.code}</span>
          <span class="stage-targets-count">${s.targets.length} Targets · ${formatTime(s.timeLimit)}</span>
        </div>
        <div class="stage-card-name">${s.name}</div>
        <div class="stage-card-sub">${s.subtitle}</div>
        <div class="stage-card-best">${best > 0 ? `Best: ${formatScore(best)}` : 'Uncharted'}</div>
      `;
      card.addEventListener('click', () => this.cb.onSelectStage?.(s.id));
      grid.appendChild(card);
    }
  }

  setupStageHud(stage, targets) {
    this.stageTargets = targets;
    this.el.stageCode.textContent = `WORLD ${stage.code}`;
    this.el.stageName.textContent = stage.name;
    this.updateScore(0, 1);
    this.updateTimer(stage.timeLimit);

    // Build compact horizontal 3D-portrait dossier strip
    const strip = this.el.dossierStrip;
    strip.innerHTML = '';
    for (const t of targets) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `dossier-card${t.isPrimary ? ' is-primary' : ''}`;
      card.dataset.targetId = t.id;
      card.title = `${t.name} — ${t.role} (Click for visual traits)`;
      const imgSrc = this.portraits[t.id] || '';
      card.innerHTML = `
        <div class="dossier-thumb">
          <img src="${imgSrc}" alt="${t.name}" draggable="false"/>
          <span class="dossier-check" aria-hidden="true">✓</span>
        </div>
        <span class="dossier-label">${t.shortName || t.name}</span>
      `;
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openDossierDetail(t.id);
      });
      strip.appendChild(card);
    }
  }

  markTargetFound(targetId) {
    const card = this.el.dossierStrip.querySelector(`[data-target-id="${targetId}"]`);
    if (card) {
      card.classList.add('is-found');
      card.animate([{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], {
        duration: 240,
        easing: 'ease-out',
      });
    }
  }

  openDossierDetail(focusTargetId = null) {
    const body = this.el.dossierDetailBody;
    if (!body) return;
    body.innerHTML = '';
    for (const t of this.stageTargets) {
      const row = document.createElement('div');
      row.className = `trait-row${t.found ? ' is-found' : ''}${t.id === focusTargetId ? ' is-highlighted' : ''}`;
      row.innerHTML = `
        <img src="${this.portraits[t.id] || ''}" alt="${t.name}" class="trait-portrait"/>
        <div class="trait-info">
          <div class="trait-title">${t.name} <span class="trait-role">· ${t.role}</span> ${t.found ? '<span class="trait-done">FOUND</span>' : ''}</div>
          <ul class="trait-list">${t.traits.map((tr) => `<li>${tr}</li>`).join('')}</ul>
        </div>
      `;
      body.appendChild(row);
    }
    this.setDossierOpen(true);
  }

  setDossierOpen(open) {
    this.dossierOpen = Boolean(open);
    this.el.screenDossier.hidden = !this.dossierOpen;
    if (this.dossierOpen) {
      this.cb.onDossierVisibility?.(true);
      this._focusFirstIn(this.el.screenDossier);
    } else {
      this.cb.onDossierVisibility?.(false);
    }
  }

  updateTimer(seconds) {
    this.el.timer.textContent = formatTime(seconds);
    this.el.timer.classList.toggle('is-warn', seconds <= 25 && seconds > 12);
    this.el.timer.classList.toggle('is-danger', seconds <= 12);
  }

  updateScore(score, streakMultiplier) {
    this.el.score.textContent = formatScore(score);
    if (streakMultiplier > 1.05) {
      this.el.streak.textContent = `${streakMultiplier.toFixed(1)}×`;
      this.el.streak.hidden = false;
    } else {
      this.el.streak.hidden = true;
    }
  }

  punchScore() {
    this.el.score.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], {
      duration: 150,
      easing: 'ease-out',
    });
  }

  pulsePenalty() {
    this.el.timer.animate(
      [
        { transform: 'translateX(0)', color: '#ff5263' },
        { transform: 'translateX(-4px)', color: '#ff5263' },
        { transform: 'translateX(4px)', color: '#ff5263' },
        { transform: 'translateX(0)' },
      ],
      { duration: 240 }
    );
    if (this.el.reticle) {
      this.el.reticle.classList.add('is-cooldown');
      clearTimeout(this._reticleTimer);
      this._reticleTimer = setTimeout(() => this.el.reticle.classList.remove('is-cooldown'), 750);
    }
  }

  spawnFloatingFeedback(screenX, screenY, text, tone = 'find') {
    const chip = document.createElement('div');
    chip.className = `float-chip tone-${tone}`;
    chip.textContent = text;
    const x = clamp(screenX, 90, window.innerWidth - 90);
    const y = clamp(screenY, 72, window.innerHeight - 100);
    chip.style.left = `${x}px`;
    chip.style.top = `${y}px`;
    this.el.floatLayer.appendChild(chip);

    const anim = chip.animate(
      [
        { opacity: 0, transform: 'translate(-50%, -20%) scale(0.84)' },
        { opacity: 1, transform: 'translate(-50%, -85%) scale(1.04)', offset: 0.18 },
        { opacity: 1, transform: 'translate(-50%, -115%) scale(1.0)', offset: 0.72 },
        { opacity: 0, transform: 'translate(-50%, -150%) scale(0.95)' },
      ],
      { duration: tone === 'marco' ? 1450 : 1050, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    anim.onfinish = () => chip.remove();
  }

  updateInputMode(mode, subMode) {
    if (this.el.hintPill) {
      this.el.hintPill.textContent = CONTROL_HINTS[mode] || CONTROL_HINTS.pc;
    }
    const showReticle = mode === 'gamepad' || mode === 'tv';
    if (this.el.reticle) {
      this.el.reticle.hidden = !showReticle || this.activeScreen !== 'playing';
    }
    const showSubMode = mode === 'touch' || mode === 'tv';
    if (this.el.modeToggleBtn) {
      this.el.modeToggleBtn.hidden = !showSubMode;
      this.el.modeToggleBtn.textContent = `CAM: ${subMode.toUpperCase()}`;
    }
  }

  showStageClear({ stage, foundPoints, timeBonus, precisionBonus, stageTotal, runScore, highScore, isFinalStage }) {
    this.el.clearTitle.textContent = isFinalStage ? 'GRAND TOUR COMPLETE!' : `WORLD ${stage.code} CLEARED`;
    this.el.clearSub.textContent = isFinalStage
      ? 'You tracked down Marco across all five miniature worlds!'
      : `${stage.name} — All targets discovered`;

    this.el.clearBreakdown.innerHTML = `
      <div class="score-line"><span>Discovery Score</span><strong>${formatScore(foundPoints)}</strong></div>
      <div class="score-line"><span>Time Remaining Bonus</span><strong>+${formatScore(timeBonus)}</strong></div>
      <div class="score-line"><span>Zero-Miss Precision</span><strong>${precisionBonus > 0 ? `+${formatScore(precisionBonus)}` : '—'}</strong></div>
      <div class="score-line total"><span>Stage Total</span><strong>${formatScore(stageTotal)}</strong></div>
      <div class="score-line best"><span>Expedition Total / High Score</span><strong>${formatScore(runScore)} / ${formatScore(highScore)}</strong></div>
    `;
    this.el.btnNextStage.textContent = isFinalStage ? 'New Grand Tour' : 'Next World →';
    this.showScreen('clear');
  }

  showGameOver({ stage, foundCount, totalTargets, runScore, highScore }) {
    this.el.overSummary.innerHTML = `
      <div class="score-line"><span>Location</span><strong>${stage.name}</strong></div>
      <div class="score-line"><span>Targets Discovered</span><strong>${foundCount} / ${totalTargets}</strong></div>
      <div class="score-line total"><span>Run Score</span><strong>${formatScore(runScore)}</strong></div>
      <div class="score-line best"><span>High Score</span><strong>${formatScore(highScore)}</strong></div>
    `;
    this.showScreen('gameover');
  }

  showScreen(name) {
    this.activeScreen = name;
    this.dossierOpen = false;
    this.el.screenDossier.hidden = true;

    this.el.hud.hidden = name !== 'playing';
    this.el.screenTitle.hidden = name !== 'title';
    this.el.screenStages.hidden = name !== 'stages';
    this.el.screenPause.hidden = name !== 'pause';
    this.el.screenClear.hidden = name !== 'clear';
    this.el.screenGameOver.hidden = name !== 'gameover';

    const container = this._getActiveMenuContainer();
    if (container) {
      this._focusFirstIn(container);
    } else {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      this.focusedEl = null;
    }

    if (this.el.reticle) {
      const showReticle = name === 'playing' && (this.cb.getInputMode?.() === 'gamepad' || this.cb.getInputMode?.() === 'tv');
      this.el.reticle.hidden = !showReticle;
    }
  }

  _getActiveMenuContainer() {
    if (this.dossierOpen) return this.el.screenDossier;
    switch (this.activeScreen) {
      case 'title': return this.el.screenTitle;
      case 'stages': return this.el.screenStages;
      case 'pause': return this.el.screenPause;
      case 'clear': return this.el.screenClear;
      case 'gameover': return this.el.screenGameOver;
      default: return null;
    }
  }

  _getFocusableList(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll('.focusable, button, a[href]')).filter((el) => {
      if (el.hidden || el.disabled) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
  }

  _focusFirstIn(container) {
    const items = this._getFocusableList(container);
    if (items.length > 0) {
      const primary = items.find((el) => el.classList.contains('btn-primary'));
      this._setFocus(primary || items[0]);
    }
  }

  _setFocus(el) {
    if (!el) return;
    this.focusedEl = el;
    el.focus({ preventScroll: false });
  }

  navigateMenu(dir) {
    const container = this._getActiveMenuContainer();
    if (!container) return;
    const items = this._getFocusableList(container);
    if (!items.length) return;

    const current = items.includes(document.activeElement) ? document.activeElement : this.focusedEl || items[0];

    // If focused on Rotary Volume Knob, Left/Right adjusts volume directly!
    if (current.classList.contains('volume-knob') && (dir === 'left' || dir === 'right')) {
      const step = dir === 'right' ? 0.08 : -0.08;
      this.cb.onVolumeDelta?.(step);
      return;
    }

    const curRect = current.getBoundingClientRect();
    const cx = curRect.left + curRect.width * 0.5;
    const cy = curRect.top + curRect.height * 0.5;

    let best = null;
    let bestScore = Infinity;

    for (const candidate of items) {
      if (candidate === current) continue;
      const r = candidate.getBoundingClientRect();
      const tx = r.left + r.width * 0.5;
      const ty = r.top + r.height * 0.5;
      const dx = tx - cx;
      const dy = ty - cy;

      let primary = 0;
      let ortho = 0;
      if (dir === 'up' && dy < -8) { primary = -dy; ortho = Math.abs(dx); }
      else if (dir === 'down' && dy > 8) { primary = dy; ortho = Math.abs(dx); }
      else if (dir === 'left' && dx < -8) { primary = -dx; ortho = Math.abs(dy); }
      else if (dir === 'right' && dx > 8) { primary = dx; ortho = Math.abs(dy); }
      else continue;

      const score = primary + ortho * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    // Wrap fallback linearly so D-pad never gets stranded
    if (!best) {
      const idx = items.indexOf(current);
      const step = dir === 'down' || dir === 'right' ? 1 : -1;
      best = items[(idx + step + items.length) % items.length];
    }

    if (best && best !== current) {
      this._setFocus(best);
      this.cb.onUiMove?.();
    }
  }

  confirmMenu() {
    const container = this._getActiveMenuContainer();
    if (!container) return;
    const items = this._getFocusableList(container);
    const active = items.includes(document.activeElement) ? document.activeElement : this.focusedEl || items[0];
    if (active) {
      this.cb.onUiConfirm?.();
      active.click();
    }
  }
}
