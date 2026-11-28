// AAA Procedural VFX Pipeline: HalfFloatType selective bloom, custom NaN-safe OpticalPostPass,
// 5-beat discovery compass bursts, orthogonal misclick X-bursts, found markers, and per-stage ambient particles.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSeededRng, easeOutCubic, easeOutBack, easeOutExpo, clamp } from './utils.js';

const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _proj = new THREE.Vector3();

// ============================================================================
// Startup-Baked Procedural Star Glint Texture (Zero External Files)
// ============================================================================
function createStarGlintTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  const rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  rad.addColorStop(0, 'rgba(255,255,255,1.0)');
  rad.addColorStop(0.25, 'rgba(255,244,200,0.85)');
  rad.addColorStop(0.65, 'rgba(255,220,140,0.18)');
  rad.addColorStop(1, 'rgba(255,220,140,0.0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point concave star needles
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.moveTo(cx, 6);
  ctx.quadraticCurveTo(cx + 6, cy - 6, size - 6, cy);
  ctx.quadraticCurveTo(cx + 6, cy + 6, cx, size - 6);
  ctx.quadraticCurveTo(cx - 6, cy + 6, 6, cy);
  ctx.quadraticCurveTo(cx - 6, cy - 6, cx, 6);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// Unified NaN-Safe Optical Post-Processing Pass (Vignette + Radial Shockwave + Penalty Pulse)
// ============================================================================
const OpticalPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAspect: { value: 1.77 },
    uVignetteStrength: { value: 0.24 },
    uShockProgress: { value: 0.0 },
    uShockStrength: { value: 0.0 },
    uTargetUV: { value: new THREE.Vector2(0.5, 0.5) },
    uPenaltyPulse: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uAspect;
    uniform float uVignetteStrength;
    uniform float uShockProgress;
    uniform float uShockStrength;
    uniform vec2 uTargetUV;
    uniform float uPenaltyPulse;
    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      float ringGlow = 0.0;

      if (uShockStrength > 0.001) {
        vec2 diff = uv - uTargetUV;
        vec2 aspectDiff = vec2(diff.x * uAspect, diff.y);
        float dist = length(aspectDiff);
        float waveR = uShockProgress * 0.72;
        float bandDist = (dist - waveR) / 0.055;
        float band = exp(-(bandDist * bandDist));
        vec2 dir = dist > 0.0005 ? (diff / dist) : vec2(0.0);
        uv -= dir * band * uShockStrength * 0.022;
        ringGlow = band * uShockStrength * 0.28;
      }

      vec4 col = texture2D(tDiffuse, clamp(uv, 0.001, 0.999));

      // Subtle emerald-gold refraction shimmer along expanding discovery wave
      col.rgb += vec3(0.45, 0.95, 0.72) * ringGlow;

      // Subtle edge vignette keeping focus centered on diorama
      vec2 centered = vUv - vec2(0.5);
      float edgeDist = length(centered * vec2(1.0, 1.08));
      float vig = mix(1.0, smoothstep(0.92, 0.36, edgeDist), uVignetteStrength);
      col.rgb *= vig;

      // Crisp crimson edge flash on misclick penalty
      if (uPenaltyPulse > 0.001) {
        float rimMask = smoothstep(0.30, 0.78, edgeDist);
        col.rgb = mix(col.rgb, vec3(0.95, 0.16, 0.22), rimMask * uPenaltyPulse * 0.42);
      }

      gl_FragColor = col;
    }
  `,
};

// ============================================================================
// Main VFX Manager
// ============================================================================
export class VfxSystem {
  constructor(renderer, scene, camera, rngSeed = 99) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.rng = createSeededRng(rngSeed);
    this.reducedMotion = false;
    this.qualityTier = 'high';
    this.useComposer = true;

    this.root = new THREE.Group();
    this.root.name = 'vfx_root';
    scene.add(this.root);

    // 1. HalfFloatType MSAA EffectComposer + Selective HDR Bloom + OutputPass + OpticalPostPass
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const isMobileViewport = Math.min(w, h) < 760;
    let isSoftwareGpu = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      const rStr = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
      isSoftwareGpu = /swiftshader|llvmpipe|software/i.test(String(rStr));
    } catch {}
    this.hdrTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: renderer.capabilities.isWebGL2 && !isMobileViewport && !isSoftwareGpu ? 4 : 0,
    });
    this.composer = new EffectComposer(renderer, this.hdrTarget);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.28, 1.06);
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.opticalPass = new ShaderPass(OpticalPostShader);
    this.opticalPass.uniforms.uAspect.value = w / h;
    this.composer.addPass(this.opticalPass);

    // 2. Shared Procedural Textures & Pooled Dynamic Light
    this.starTex = createStarGlintTexture();
    this.burstLight = new THREE.PointLight(0xffdd88, 0, 8.5, 1.6);
    this.burstLight.position.set(0, -50, 0);
    this.root.add(this.burstLight);

    // 3. Pooled Discovery Bursts (Octagonal Compass Star + Faceted Diamond + Ground Crest + Instanced Shards)
    this.activeDiscoveries = [];
    this.activeMisclicks = [];
    this.foundPins = [];

    this._initShardPool();
    this.ambientGroup = null;
    this.ambientData = [];
    this.ambientMesh = null;
    this.ambientType = 'dust';

    // Optical shockwave state
    this.shockWorldPos = new THREE.Vector3();
    this.shockTime = 99;
    this.shockDuration = 0.65;
    this.shockPeak = 0;
    this.penaltyTime = 99;
  }

  _initShardPool() {
    this.maxShards = 120;
    const shardGeo = new THREE.OctahedronGeometry(0.085, 0);
    shardGeo.scale(0.65, 1.45, 0.65);
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, this.maxShards);
    this.shardMesh.frustumCulled = false;
    this.shards = [];
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxShards; i++) {
      this.shards.push({
        active: false,
        age: 0,
        life: 1,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        spin: 0,
        curl: 0,
        size: 1,
      });
      this.shardMesh.setMatrixAt(i, zeroMat);
      this.shardMesh.setColorAt(i, new THREE.Color(0xffe07d));
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;
    this.shardMesh.instanceColor.needsUpdate = true;
    this.root.add(this.shardMesh);
    this.shardCursor = 0;
  }

  _spawnShard(x, y, z, vx, vy, vz, life, size, colorHex, curl = 1.0) {
    const idx = this.shardCursor;
    this.shardCursor = (this.shardCursor + 1) % this.maxShards;
    const s = this.shards[idx];
    s.active = true;
    s.age = 0;
    s.life = life;
    s.x = x; s.y = y; s.z = z;
    s.vx = vx; s.vy = vy; s.vz = vz;
    s.spin = this.rng.range(-8, 8);
    s.curl = curl;
    s.size = size;
    this.shardMesh.setColorAt(idx, new THREE.Color(colorHex));
    this.shardMesh.instanceColor.needsUpdate = true;
  }

  // --------------------------------------------------------------------------
  // Per-Stage Ambient Particles (1 single InstancedMesh draw call!)
  // --------------------------------------------------------------------------
  setupStageAmbient(type, boundsRadius) {
    if (this.ambientMesh) {
      this.root.remove(this.ambientMesh);
      this.ambientMesh.geometry.dispose();
      this.ambientMesh.material.dispose();
      this.ambientMesh = null;
    }
    this.ambientType = type;
    this.ambientData = [];

    const count = type === 'skylanterns' ? 32 : 58;
    let geo;
    let mat;

    if (type === 'skylanterns') {
      geo = new THREE.CylinderGeometry(0.14, 0.11, 0.24, 6);
      mat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 });
    } else if (type === 'petals') {
      geo = new THREE.PlaneGeometry(0.16, 0.11);
      mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
    } else {
      geo = new THREE.OctahedronGeometry(type === 'fireflies' ? 0.08 : 0.065, 0);
      mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    }

    this.ambientMesh = new THREE.InstancedMesh(geo, mat, count);
    this.ambientMesh.frustumCulled = false;

    const palette =
      type === 'petals'
        ? [0xffc4da, 0xf7a8c8, 0xd4c2ff, 0xfff0f5]
        : type === 'fireflies'
        ? [0xffd86b, 0xffaa44, 0x99ffcf]
        : type === 'embers'
        ? [0xff9e44, 0xffd066, 0xff623b]
        : type === 'skylanterns'
        ? [0xffcc68, 0xffa855, 0xffdf99]
        : [0xfff2c2, 0xffe4a0, 0xffffff];

    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      this.ambientData.push({
        x: this.rng.range(-boundsRadius * 0.9, boundsRadius * 0.9),
        y: this.rng.range(0.8, type === 'skylanterns' ? 16 : 10),
        z: this.rng.range(-boundsRadius * 0.9, boundsRadius * 0.9),
        speed: this.rng.range(0.28, 0.78),
        phase: this.rng.range(0, Math.PI * 2),
        scale: this.rng.range(0.75, 1.35),
        bounds: boundsRadius,
      });
      this.ambientMesh.setColorAt(i, col.set(this.rng.pick(palette)));
    }
    this.ambientMesh.instanceColor.needsUpdate = true;
    this.root.add(this.ambientMesh);
  }

  // --------------------------------------------------------------------------
  // 5-Beat Discovery Flourish (Octagonal Compass Star + Faceted Diamond + Optical Shockwave)
  // --------------------------------------------------------------------------
  triggerDiscovery(worldPos, isMarco = false) {
    const group = new THREE.Group();
    group.position.copy(worldPos);
    this.root.add(group);

    const primaryHex = isMarco ? 0x28f29c : 0xf4c84c;
    const hotHex = isMarco ? 0xfff2aa : 0xd8fff0;

    // 4-pointed compass star geometry (distinct non-circular silhouette!)
    const starShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? 1.0 : 0.28;
      const sx = Math.cos(a) * r;
      const sy = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    const starGeo = new THREE.ShapeGeometry(starShape);
    starGeo.rotateX(-Math.PI / 2);

    const starMat = new THREE.MeshBasicMaterial({
      color: primaryHex,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const compassMesh = new THREE.Mesh(starGeo, starMat);
    compassMesh.position.y = -0.32;
    group.add(compassMesh);

    // Ascending faceted diamond spire
    const diamondGeo = new THREE.OctahedronGeometry(0.28, 0);
    diamondGeo.scale(0.8, 1.75, 0.8);
    const diamondMat = new THREE.MeshBasicMaterial({
      color: hotHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const diamond = new THREE.Mesh(diamondGeo, diamondMat);
    diamond.position.y = 0.65;
    group.add(diamond);

    // Crisp octagonal ground crest (NOT a soft torus)
    const octGeo = new THREE.RingGeometry(0.68, 0.84, 8);
    octGeo.rotateX(-Math.PI / 2);
    const octMat = new THREE.MeshBasicMaterial({
      color: hotHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const octMesh = new THREE.Mesh(octGeo, octMat);
    octMesh.position.y = -0.3;
    group.add(octMesh);

    this.activeDiscoveries.push({
      group,
      compassMesh,
      diamond,
      octMesh,
      starMat,
      diamondMat,
      octMat,
      age: 0,
      duration: isMarco ? 1.85 : 1.35,
      isMarco,
      lightPos: worldPos.clone(),
    });

    // Spawn 34–50 curl-rising brass & emerald glints
    const count = isMarco ? 48 : 32;
    for (let i = 0; i < count; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(0.9, isMarco ? 3.2 : 2.3);
      const col = this.rng.chance(0.5) ? primaryHex : hotHex;
      this._spawnShard(
        worldPos.x + Math.cos(a) * 0.18,
        worldPos.y + this.rng.range(-0.1, 0.35),
        worldPos.z + Math.sin(a) * 0.18,
        Math.cos(a) * spd,
        this.rng.range(1.6, isMarco ? 4.4 : 3.2),
        Math.sin(a) * spd,
        this.rng.range(0.75, 1.45),
        this.rng.range(0.75, 1.55),
        col,
        isMarco ? 1.8 : 1.1
      );
    }

    // Trigger screen-space radial optical shockwave refraction
    if (!this.reducedMotion) {
      this.shockWorldPos.copy(worldPos);
      this.shockTime = 0;
      this.shockDuration = isMarco ? 0.82 : 0.56;
      this.shockPeak = isMarco ? 1.0 : 0.65;
    }

    // Add persistent floating emerald-gold diamond pin so player remembers this target is found
    this._addFoundPin(worldPos, primaryHex);
  }

  _addFoundPin(worldPos, colorHex) {
    const pinGeo = new THREE.OctahedronGeometry(0.14, 0);
    pinGeo.scale(0.85, 1.45, 0.85);
    const pinMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 1.55,
      roughness: 0.25,
      metalness: 0.4,
    });
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.position.set(worldPos.x, worldPos.y + 0.95, worldPos.z);
    this.root.add(pin);
    this.foundPins.push({ mesh: pin, baseY: worldPos.y + 0.95, phase: this.foundPins.length * 1.3 });
  }

  // --------------------------------------------------------------------------
  // Sharp Orthogonal Crimson X-Burst on Misclick / Decoy
  // --------------------------------------------------------------------------
  triggerMisclick(worldPos) {
    const group = new THREE.Group();
    group.position.copy(worldPos);
    group.position.y += 0.48;
    this.root.add(group);

    const barGeo = new THREE.BoxGeometry(0.76, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff3b4e,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const b1 = new THREE.Mesh(barGeo, mat);
    b1.rotation.z = Math.PI / 4;
    const b2 = new THREE.Mesh(barGeo, mat);
    b2.rotation.z = -Math.PI / 4;
    group.add(b1, b2);

    this.activeMisclicks.push({ group, mat, age: 0, duration: 0.58 });

    for (let i = 0; i < 14; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const spd = this.rng.range(0.8, 2.0);
      this._spawnShard(
        worldPos.x,
        worldPos.y + 0.35,
        worldPos.z,
        Math.cos(a) * spd,
        this.rng.range(0.8, 2.2),
        Math.sin(a) * spd,
        this.rng.range(0.32, 0.58),
        0.7,
        0xff4455,
        0.0
      );
    }

    if (!this.reducedMotion) {
      this.penaltyTime = 0;
    }
  }

  clearStageVfx() {
    for (const d of this.activeDiscoveries) {
      this.root.remove(d.group);
      d.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    this.activeDiscoveries.length = 0;

    for (const m of this.activeMisclicks) {
      this.root.remove(m.group);
      m.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    this.activeMisclicks.length = 0;

    for (const p of this.foundPins) {
      this.root.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    this.foundPins.length = 0;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxShards; i++) {
      this.shards[i].active = false;
      this.shardMesh.setMatrixAt(i, zeroMat);
    }
    this.shardMesh.instanceMatrix.needsUpdate = true;

    this.burstLight.intensity = 0;
    this.shockTime = 99;
    this.penaltyTime = 99;
    this.opticalPass.uniforms.uShockStrength.value = 0;
    this.opticalPass.uniforms.uPenaltyPulse.value = 0;
  }

  setReducedMotion(on) {
    this.reducedMotion = Boolean(on);
    if (this.reducedMotion) {
      this.opticalPass.uniforms.uShockStrength.value = 0;
      this.opticalPass.uniforms.uPenaltyPulse.value = 0;
    }
  }

  setQualityTier(tier) {
    this.qualityTier = tier;
    if (tier === 'high') {
      this.useComposer = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.32;
    } else if (tier === 'medium') {
      this.useComposer = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.24;
    } else {
      this.useComposer = false;
    }
  }

  resize(width, height, dpr) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
    this.opticalPass.uniforms.uAspect.value = w / h;
  }

  update(dt, elapsed) {
    // 1. Update 5-beat discovery effects + pooled point light
    let lightIntensity = 0;
    for (let i = this.activeDiscoveries.length - 1; i >= 0; i--) {
      const d = this.activeDiscoveries[i];
      d.age += dt;
      const k = clamp(d.age / d.duration, 0, 1);

      // 5-beat curve: quick anticipation pinch (0..0.06), explosive climax (0.06..0.3), graceful cooloff
      let compassScale;
      if (k < 0.06) {
        compassScale = 0.25 + (1 - k / 0.06) * 0.45;
      } else {
        const ck = (k - 0.06) / 0.94;
        compassScale = (d.isMarco ? 2.6 : 1.85) * easeOutExpo(Math.min(1, ck * 1.4));
      }

      d.compassMesh.scale.setScalar(compassScale);
      d.compassMesh.rotation.y = elapsed * 2.4;
      d.starMat.opacity = (1 - easeOutCubic(k)) * 0.92;

      d.octMesh.scale.setScalar(0.4 + easeOutExpo(k) * (d.isMarco ? 2.9 : 2.1));
      d.octMat.opacity = Math.max(0, 1 - k * 1.35) * 0.85;

      d.diamond.position.y = 0.6 + easeOutBack(Math.min(1, k * 2.1)) * (d.isMarco ? 1.55 : 1.05);
      d.diamond.rotation.y = elapsed * 5.2;
      const dSc = k < 0.25 ? easeOutBack(k / 0.25) : Math.max(0, 1 - (k - 0.25) / 0.75);
      d.diamond.scale.setScalar(dSc * (d.isMarco ? 1.25 : 0.92));
      d.diamondMat.opacity = Math.max(0, 1 - k * 1.1);

      const peakL = k < 0.22 ? Math.sin((k / 0.22) * Math.PI) : Math.max(0, (1 - k) * 0.65);
      const thisLight = peakL * (d.isMarco ? 4.8 : 3.2);
      if (thisLight > lightIntensity) {
        lightIntensity = thisLight;
        this.burstLight.position.copy(d.lightPos).add(new THREE.Vector3(0, 1.1, 0));
      }

      if (d.age >= d.duration) {
        this.root.remove(d.group);
        d.group.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        this.activeDiscoveries.splice(i, 1);
      }
    }
    this.burstLight.intensity = lightIntensity;

    // 2. Update misclick orthogonal X bursts (billboarded toward camera)
    for (let i = this.activeMisclicks.length - 1; i >= 0; i--) {
      const m = this.activeMisclicks[i];
      m.age += dt;
      const k = clamp(m.age / m.duration, 0, 1);
      m.group.quaternion.copy(this.camera.quaternion);
      m.group.position.y += dt * 0.55;
      const sc = k < 0.22 ? easeOutBack(k / 0.22) : 1.0 - (k - 0.22) * 0.6;
      m.group.scale.setScalar(Math.max(0.01, sc));
      m.mat.opacity = Math.max(0, 1 - k * 1.15);
      if (m.age >= m.duration) {
        this.root.remove(m.group);
        m.group.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        this.activeMisclicks.splice(i, 1);
      }
    }

    // 3. Update persistent found pins
    for (const p of this.foundPins) {
      p.mesh.position.y = p.baseY + Math.sin(elapsed * 2.8 + p.phase) * 0.1;
      p.mesh.rotation.y = elapsed * 1.9 + p.phase;
    }

    // 4. Update instanced burst shards (zero allocations)
    let shardsDirty = false;
    for (let i = 0; i < this.maxShards; i++) {
      const s = this.shards[i];
      if (!s.active) continue;
      shardsDirty = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        _mat.makeScale(0, 0, 0);
        this.shardMesh.setMatrixAt(i, _mat);
        continue;
      }
      const k = s.age / s.life;
      s.vy -= 2.4 * dt;
      const curlX = Math.cos(elapsed * 5 + i) * s.curl * dt;
      const curlZ = Math.sin(elapsed * 5 + i) * s.curl * dt;
      s.x += (s.vx + curlX) * dt;
      s.y += s.vy * dt;
      s.z += (s.vz + curlZ) * dt;

      const sc = s.size * (1 - k * k);
      _pos.set(s.x, s.y, s.z);
      _euler.set(s.age * s.spin, s.age * s.spin * 0.7, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(Math.max(0.001, sc));
      _mat.compose(_pos, _quat, _scale);
      this.shardMesh.setMatrixAt(i, _mat);
    }
    if (shardsDirty) this.shardMesh.instanceMatrix.needsUpdate = true;

    // 5. Update stage ambient particles
    if (this.ambientMesh && this.ambientData.length) {
      const type = this.ambientType;
      for (let i = 0; i < this.ambientData.length; i++) {
        const a = this.ambientData[i];
        if (type === 'skylanterns') {
          a.y += a.speed * 0.65 * dt;
          if (a.y > 18) a.y = 1.2;
          _pos.set(a.x + Math.sin(elapsed * 0.55 + a.phase) * 0.65, a.y, a.z + Math.cos(elapsed * 0.45 + a.phase) * 0.65);
          _euler.set(0, elapsed * 0.4 + a.phase, Math.sin(elapsed + a.phase) * 0.08);
          _quat.setFromEuler(_euler);
          _scale.setScalar(a.scale);
        } else if (type === 'petals') {
          a.y -= a.speed * 0.55 * dt;
          a.x += Math.sin(elapsed * 0.8 + a.phase) * 0.45 * dt;
          if (a.y < 0.3) {
            a.y = 10.5;
            a.x = clamp(a.x, -a.bounds * 0.85, a.bounds * 0.85);
          }
          _pos.set(a.x, a.y, a.z + Math.cos(elapsed * 0.7 + a.phase) * 0.5);
          _euler.set(elapsed * 1.8 + a.phase, elapsed * 1.2, a.phase);
          _quat.setFromEuler(_euler);
          _scale.setScalar(a.scale);
        } else {
          const rise = type === 'embers' ? 0.55 : 0.14;
          a.y += a.speed * rise * dt;
          if (a.y > 11.5) a.y = 0.8;
          _pos.set(
            a.x + Math.sin(elapsed * 0.7 + a.phase) * 0.85,
            a.y + Math.sin(elapsed * 1.5 + a.phase) * 0.25,
            a.z + Math.cos(elapsed * 0.6 + a.phase) * 0.85
          );
          _quat.identity();
          const pulse = type === 'fireflies' ? 0.55 + 0.55 * Math.sin(elapsed * 3.8 + a.phase * 3) : 1.0;
          _scale.setScalar(a.scale * pulse);
        }
        _mat.compose(_pos, _quat, _scale);
        this.ambientMesh.setMatrixAt(i, _mat);
      }
      this.ambientMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Update OpticalPostPass uniforms (dormant fast-path when idle)
    if (this.shockTime < this.shockDuration && !this.reducedMotion) {
      this.shockTime += dt;
      const k = clamp(this.shockTime / this.shockDuration, 0, 1);
      _proj.copy(this.shockWorldPos).project(this.camera);
      if (_proj.z <= 1.0) {
        this.opticalPass.uniforms.uTargetUV.value.set(_proj.x * 0.5 + 0.5, _proj.y * 0.5 + 0.5);
        this.opticalPass.uniforms.uShockProgress.value = easeOutCubic(k);
        this.opticalPass.uniforms.uShockStrength.value = (1 - k) * this.shockPeak;
      } else {
        this.opticalPass.uniforms.uShockStrength.value = 0;
      }
    } else {
      this.opticalPass.uniforms.uShockStrength.value = 0;
    }

    if (this.penaltyTime < 0.36 && !this.reducedMotion) {
      this.penaltyTime += dt;
      const pk = clamp(this.penaltyTime / 0.36, 0, 1);
      this.opticalPass.uniforms.uPenaltyPulse.value = (1 - pk) * (1 - pk);
    } else {
      this.opticalPass.uniforms.uPenaltyPulse.value = 0;
    }
  }

  render() {
    if (this.useComposer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    this.clearStageVfx();
    if (this.ambientMesh) {
      this.ambientMesh.geometry.dispose();
      this.ambientMesh.material.dispose();
    }
    this.shardMesh.geometry.dispose();
    this.shardMesh.material.dispose();
    this.starTex.dispose();
    this.hdrTarget.dispose();
    this.composer.dispose();
  }
}
