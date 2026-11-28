// Smooth inertial spherical CameraRig + trauma shake + FOV punch + Unified PC, Touch, Gamepad, & TV Remote input.
import * as THREE from 'three';
import { clamp, damp } from './utils.js';

function pseudoNoise(t, seed) {
  const x = Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export function triggerGamepadRumble(durationMs = 140, strong = 0.45, weak = 0.25) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const pad of pads) {
    const actuator = pad && pad.vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') continue;
    try {
      const p = actuator.playEffect('dual-rumble', {
        duration: durationMs,
        strongMagnitude: strong,
        weakMagnitude: weak,
      });
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // Unsupported browser/controller rumble
    }
  }
}

// ============================================================================
// Inertial Spherical Camera Rig (Pan + 360° Orbit + Street-Level Tilt + Zoom + Shake + FOV Punch)
// ============================================================================
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.baseFov = 44;
    this.fovPunch = 0;

    this.boundsRadius = 18;
    this.minDist = 5.6;
    this.maxDist = 34.0;
    this.minPitch = 0.22; // low street-peering tilt (beneath awnings & arches!)
    this.maxPitch = 1.28; // crisp bird's-eye overview

    this.target = new THREE.Vector3(0, 1.4, 0);
    this.desiredTarget = new THREE.Vector3(0, 1.4, 0);

    this.yaw = 0.62;
    this.desiredYaw = 0.62;

    this.pitch = 0.66;
    this.desiredPitch = 0.66;

    this.distance = 25;
    this.desiredDistance = 25;

    this.defaultState = {
      target: new THREE.Vector3(0, 1.4, 0),
      yaw: 0.62,
      pitch: 0.66,
      distance: 25,
    };

    this.showcaseOrbit = true;
    this.trauma = 0;
    this.shakeTime = 0;
    this.reducedMotion = false;

    this._right = new THREE.Vector3();
    this._forward = new THREE.Vector3();
  }

  configureForLevel(defaults, boundsRadius, snap = true) {
    this.boundsRadius = boundsRadius;
    this.maxDist = Math.max(30, boundsRadius * 1.72);
    this.defaultState.target.copy(defaults.target);
    this.defaultState.yaw = defaults.yaw;
    this.defaultState.pitch = defaults.pitch;
    this.defaultState.distance = defaults.distance;

    this.desiredTarget.copy(defaults.target);
    this.desiredYaw = defaults.yaw;
    this.desiredPitch = defaults.pitch;
    this.desiredDistance = defaults.distance;

    if (snap) {
      this.target.copy(defaults.target);
      this.yaw = defaults.yaw;
      this.pitch = defaults.pitch;
      this.distance = defaults.distance;
    } else {
      // Gentle cinematic intro sweep into the stage
      this.distance = defaults.distance * 1.22;
      this.yaw = defaults.yaw - 0.32;
    }
    this._applyTransform();
  }

  resetView() {
    this.desiredTarget.copy(this.defaultState.target);
    this.desiredPitch = this.defaultState.pitch;
    this.desiredDistance = this.defaultState.distance;
    // Shortest angular route back to default yaw
    const diff = ((this.defaultState.yaw - this.desiredYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.desiredYaw += diff;
  }

  panScreen(dx, dy) {
    // dx, dy in normalized screen units scaled by zoom distance
    const speed = this.distance * 0.88;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    this._right.set(cosY, 0, -sinY);
    this._forward.set(-sinY, 0, -cosY);

    this.desiredTarget.addScaledVector(this._right, dx * speed);
    this.desiredTarget.addScaledVector(this._forward, dy * speed);

    const len = Math.hypot(this.desiredTarget.x, this.desiredTarget.z);
    if (len > this.boundsRadius) {
      const s = this.boundsRadius / len;
      this.desiredTarget.x *= s;
      this.desiredTarget.z *= s;
    }
  }

  orbit(dYaw, dPitch) {
    this.desiredYaw += dYaw;
    this.desiredPitch = clamp(this.desiredPitch + dPitch, this.minPitch, this.maxPitch);
  }

  zoomBy(factor) {
    this.desiredDistance = clamp(this.desiredDistance * factor, this.minDist, this.maxDist);
  }

  focusBrieflyOn(worldPos) {
    // Subtle pull toward discovered target without disorienting camera yank
    this.desiredTarget.x = this.desiredTarget.x * 0.62 + worldPos.x * 0.38;
    this.desiredTarget.z = this.desiredTarget.z * 0.62 + worldPos.z * 0.38;
    this.desiredTarget.y = clamp(worldPos.y * 0.55 + 0.8, 0.8, 4.2);
  }

  addTrauma(amount) {
    if (this.reducedMotion) return;
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  punchFov(degrees) {
    if (this.reducedMotion) return;
    this.fovPunch = clamp(this.fovPunch + degrees, -7, 8);
  }

  setReducedMotion(on) {
    this.reducedMotion = Boolean(on);
    if (on) {
      this.trauma = 0;
      this.fovPunch = 0;
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }
  }

  update(dt) {
    if (this.showcaseOrbit) {
      this.desiredYaw += dt * 0.14;
    }

    const damping = 10.5;
    this.target.x = damp(this.target.x, this.desiredTarget.x, damping, dt);
    this.target.y = damp(this.target.y, this.desiredTarget.y, damping, dt);
    this.target.z = damp(this.target.z, this.desiredTarget.z, damping, dt);
    this.yaw = damp(this.yaw, this.desiredYaw, damping, dt);
    this.pitch = damp(this.pitch, this.desiredPitch, damping, dt);
    this.distance = damp(this.distance, this.desiredDistance, damping, dt);

    // FOV punch decay
    if (Math.abs(this.fovPunch) > 0.005) {
      this.fovPunch *= Math.exp(-dt / 0.18);
      if (Math.abs(this.fovPunch) < 0.005) this.fovPunch = 0;
      this.camera.fov = this.baseFov + this.fovPunch;
      this.camera.updateProjectionMatrix();
    }

    this._applyTransform();

    // Trauma-based screenshake (squared curve, deterministic noise)
    this.shakeTime += dt;
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - 1.75 * dt);
      const shake = this.trauma * this.trauma;
      const freq = this.shakeTime * 34;
      this.camera.position.x += 0.42 * shake * pseudoNoise(freq, 1);
      this.camera.position.y += 0.32 * shake * pseudoNoise(freq, 2);
      this.camera.rotation.z += 0.032 * shake * pseudoNoise(freq, 3);
    }
  }

  _applyTransform() {
    const horiz = Math.cos(this.pitch) * this.distance;
    const vert = Math.sin(this.pitch) * this.distance;
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * horiz,
      this.target.y + vert,
      this.target.z + Math.cos(this.yaw) * horiz
    );
    this.camera.lookAt(this.target);
  }
}

// ============================================================================
// Unified Multi-Device Input Controller (PC, Touch, Gamepad, TV Remote)
// ============================================================================
export class InputManager {
  constructor(canvas, cameraRig, callbacks) {
    this.canvas = canvas;
    this.rig = cameraRig;
    this.cb = callbacks;

    this.gamePhase = 'menu'; // 'menu' | 'playing'
    this.inputMode = 'pc'; // 'pc' | 'touch' | 'gamepad' | 'tv'
    this.controlSubMode = 'pan'; // 'pan' | 'orbit' | 'zoom' (for touch one-thumb & 5-button TV remote)

    this.keys = new Set();
    this.pointers = new Map();
    this.dragState = null;
    this.pinchState = null;

    // Gamepad edge-trigger state
    this.prevPadButtons = [];
    this.padNavCooldown = 0;

    this._bindEvents();
  }

  setGamePhase(phase) {
    this.gamePhase = phase;
    this.pointers.clear();
    this.dragState = null;
    this.pinchState = null;
  }

  setControlSubMode(mode) {
    this.controlSubMode = mode;
    if (this.cb.onSubModeChange) this.cb.onSubModeChange(mode);
  }

  cycleControlSubMode() {
    const order = this.inputMode === 'tv' ? ['pan', 'orbit', 'zoom'] : ['pan', 'orbit'];
    const idx = (order.indexOf(this.controlSubMode) + 1) % order.length;
    this.setControlSubMode(order[idx]);
  }

  _setInputMode(mode) {
    if (this.inputMode === mode) return;
    this.inputMode = mode;
    if (mode !== 'tv' && this.controlSubMode === 'zoom') {
      this.controlSubMode = 'pan';
    }
    if (this.cb.onInputModeChange) this.cb.onInputModeChange(mode, this.controlSubMode);
  }

  _notifyGesture() {
    if (this.cb.onUserGesture) this.cb.onUserGesture();
  }

  _bindEvents() {
    const el = this.canvas;

    // Block context menu on canvas so Right-Drag orbits cleanly
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    // Prevent iOS Safari pinch/double-tap zoom on canvas
    el.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
    el.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });

    el.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));

    el.addEventListener(
      'wheel',
      (e) => {
        if (this.gamePhase !== 'playing') return;
        e.preventDefault();
        this._notifyGesture();
        this._setInputMode('pc');
        const factor = e.deltaY > 0 ? 1.11 : 0.90;
        this.rig.zoomBy(factor);
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointers.clear();
      this.dragState = null;
      this.pinchState = null;
    });
  }

  _onPointerDown(e) {
    this._notifyGesture();
    if (e.pointerType === 'touch') this._setInputMode('touch');
    else this._setInputMode('pc');

    if (this.gamePhase !== 'playing') return;

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in automated browsers may not support capture
    }

    this.pointers.set(e.pointerId, {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      button: e.button,
      type: e.pointerType,
    });

    if (this.pointers.size === 1) {
      const isOrbit =
        e.button === 2 ||
        e.button === 1 ||
        e.shiftKey ||
        (e.pointerType === 'touch' && this.controlSubMode === 'orbit');
      this.dragState = {
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        moved: 0,
        mode: isOrbit ? 'orbit' : 'pan',
        button: e.button,
      };
      this.pinchState = null;
    } else if (this.pointers.size === 2) {
      this.dragState = null;
      const pts = Array.from(this.pointers.values());
      this.pinchState = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        angle: Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x),
        midX: (pts[0].x + pts[1].x) * 0.5,
        midY: (pts[0].y + pts[1].y) * 0.5,
      };
    }
  }

  _onPointerMove(e) {
    const rec = this.pointers.get(e.pointerId);
    if (!rec) return;
    rec.x = e.clientX;
    rec.y = e.clientY;

    if (this.gamePhase !== 'playing') return;

    if (this.pointers.size === 2 && this.pinchState) {
      const pts = Array.from(this.pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      const midX = (pts[0].x + pts[1].x) * 0.5;
      const midY = (pts[0].y + pts[1].y) * 0.5;

      // 2-finger pinch zoom
      if (this.pinchState.dist > 12 && dist > 12) {
        const ratio = this.pinchState.dist / dist;
        this.rig.zoomBy(clamp(ratio, 0.85, 1.18));
      }
      // 2-finger twist yaw + vertical dual-drag tilt!
      let dAngle = angle - this.pinchState.angle;
      if (dAngle > Math.PI) dAngle -= Math.PI * 2;
      if (dAngle < -Math.PI) dAngle += Math.PI * 2;
      const dMidY = midY - this.pinchState.midY;
      this.rig.orbit(dAngle * 1.15, dMidY * 0.0055);

      this.pinchState.dist = dist;
      this.pinchState.angle = angle;
      this.pinchState.midX = midX;
      this.pinchState.midY = midY;
      return;
    }

    if (this.dragState && this.dragState.pointerId === e.pointerId) {
      const dx = e.clientX - this.dragState.lastX;
      const dy = e.clientY - this.dragState.lastY;
      this.dragState.moved += Math.hypot(dx, dy);
      this.dragState.lastX = e.clientX;
      this.dragState.lastY = e.clientY;

      const minDim = Math.max(360, Math.min(window.innerWidth, window.innerHeight));
      if (this.dragState.mode === 'orbit') {
        this.rig.orbit(-dx * 0.0068, dy * 0.0052);
      } else {
        this.rig.panScreen(-dx / minDim * 1.45, dy / minDim * 1.45);
      }
    }
  }

  _onPointerUp(e) {
    const rec = this.pointers.get(e.pointerId);
    if (!rec) return;
    this.pointers.delete(e.pointerId);

    if (this.gamePhase === 'playing' && this.dragState && this.dragState.pointerId === e.pointerId) {
      const isTap = this.dragState.moved < 9 && (this.dragState.button === 0 || rec.type === 'touch');
      if (isTap && this.cb.onInspectPoint) {
        const rect = this.canvas.getBoundingClientRect();
        const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        this.cb.onInspectPoint(ndcX, ndcY, e.clientX, e.clientY);
      }
    }

    if (this.pointers.size < 2) this.pinchState = null;
    if (this.pointers.size === 0) this.dragState = null;
  }

  _onKeyDown(e) {
    this._notifyGesture();
    const code = e.code;

    // Detect TV remote / arrow-only navigation vs standard PC keys
    if (code === 'BrowserBack' || code === 'GoBack') {
      this._setInputMode('tv');
    } else if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'KeyF'].includes(code)) {
      this._setInputMode('pc');
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) && this.inputMode === 'touch') {
      this._setInputMode('tv');
    }

    // Menu spatial navigation (100% navigable with Arrows + Enter + Escape/Back)
    if (this.gamePhase === 'menu') {
      if (code === 'ArrowUp' || code === 'KeyW') {
        e.preventDefault();
        this.cb.onMenuNav?.('up');
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        e.preventDefault();
        this.cb.onMenuNav?.('down');
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        e.preventDefault();
        this.cb.onMenuNav?.('left');
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        e.preventDefault();
        this.cb.onMenuNav?.('right');
      } else if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') {
        e.preventDefault();
        this.cb.onMenuConfirm?.();
      } else if (code === 'Escape' || code === 'Backspace' || code === 'BrowserBack' || code === 'GoBack') {
        e.preventDefault();
        this.cb.onMenuBack?.();
      }
      return;
    }

    // Gameplay shortcuts
    if (code === 'Escape' || code === 'KeyP' || code === 'BrowserBack' || code === 'GoBack') {
      e.preventDefault();
      this.cb.onPauseToggle?.();
      return;
    }

    if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') {
      e.preventDefault();
      // If pressing Enter/Space with arrows on PC/TV, switch to reticle inspect mode
      if (this.inputMode === 'pc' && this.keys.size === 0 && code === 'Enter') {
        this._setInputMode('tv');
      }
      this.cb.onInspectPoint?.(0, 0, window.innerWidth * 0.5, window.innerHeight * 0.5);
      return;
    }

    if (code === 'Home' || code === 'Digit0' || code === 'KeyX') {
      e.preventDefault();
      this.rig.resetView();
      return;
    }

    if (code === 'KeyM' || code === 'Tab') {
      e.preventDefault();
      if (code === 'Tab' && this.inputMode === 'pc') {
        this.cb.onToggleDossier?.();
      } else {
        this._setInputMode('tv');
        this.cycleControlSubMode();
      }
      return;
    }

    if (code === 'KeyI') {
      e.preventDefault();
      this.cb.onToggleDossier?.();
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);
  }

  update(dt) {
    this._pollGamepads(dt);

    if (this.gamePhase !== 'playing') return;

    // Keyboard & TV Remote continuous smooth camera control
    let panX = 0;
    let panY = 0;
    let orbitYaw = 0;
    let orbitPitch = 0;
    let zoomDir = 0;

    const arrowX = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
    const arrowY = (this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('ArrowDown') ? 1 : 0);

    if (this.inputMode === 'tv' && this.controlSubMode === 'orbit') {
      orbitYaw -= arrowX;
      orbitPitch -= arrowY;
    } else if (this.inputMode === 'tv' && this.controlSubMode === 'zoom') {
      zoomDir -= arrowY;
      orbitYaw -= arrowX;
    } else {
      panX += arrowX;
      panY += arrowY;
    }

    panX += (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    panY += (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    orbitYaw += (this.keys.has('KeyQ') ? 1 : 0) - (this.keys.has('KeyE') ? 1 : 0);
    orbitPitch += (this.keys.has('KeyZ') || this.keys.has('PageUp') ? 1 : 0) - (this.keys.has('KeyC') || this.keys.has('PageDown') ? 1 : 0);
    zoomDir += (this.keys.has('KeyF') || this.keys.has('Minus') ? 1 : 0) - (this.keys.has('KeyR') || this.keys.has('Equal') ? 1 : 0);

    if (panX !== 0 || panY !== 0) {
      this.rig.panScreen(panX * dt * 0.92, panY * dt * 0.92);
    }
    if (orbitYaw !== 0 || orbitPitch !== 0) {
      this.rig.orbit(orbitYaw * dt * 1.95, orbitPitch * dt * 1.35);
    }
    if (zoomDir !== 0) {
      this.rig.zoomBy(1 + zoomDir * dt * 1.45);
    }
  }

  _pollGamepads(dt) {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let pad = null;
    for (const p of pads) {
      if (p && p.connected) {
        pad = p;
        break;
      }
    }
    if (!pad) return;

    const btn = (idx) => Boolean(pad.buttons[idx] && pad.buttons[idx].pressed);
    const pressed = (idx) => btn(idx) && !this.prevPadButtons[idx];

    const dz = (v) => {
      const a = Math.abs(v);
      if (a < 0.16) return 0;
      const n = (a - 0.16) / 0.84;
      return Math.sign(v) * n * n;
    };

    const lx = dz(pad.axes[0] || 0);
    const ly = dz(pad.axes[1] || 0);
    const rx = dz(pad.axes[2] || 0);
    const ry = dz(pad.axes[3] || 0);

    const anyActivity =
      Math.abs(lx) > 0 ||
      Math.abs(ly) > 0 ||
      Math.abs(rx) > 0 ||
      Math.abs(ry) > 0 ||
      pad.buttons.some((b) => b && b.pressed);

    if (anyActivity) {
      this._notifyGesture();
      this._setInputMode('gamepad');
    }

    if (this.padNavCooldown > 0) this.padNavCooldown = Math.max(0, this.padNavCooldown - dt);

    if (this.gamePhase === 'menu') {
      const up = pressed(12) || (ly < -0.55 && this.padNavCooldown <= 0);
      const down = pressed(13) || (ly > 0.55 && this.padNavCooldown <= 0);
      const left = pressed(14) || (lx < -0.55 && this.padNavCooldown <= 0);
      const right = pressed(15) || (lx > 0.55 && this.padNavCooldown <= 0);

      if (up) { this.cb.onMenuNav?.('up'); this.padNavCooldown = 0.2; }
      else if (down) { this.cb.onMenuNav?.('down'); this.padNavCooldown = 0.2; }
      else if (left) { this.cb.onMenuNav?.('left'); this.padNavCooldown = 0.2; }
      else if (right) { this.cb.onMenuNav?.('right'); this.padNavCooldown = 0.2; }

      if (pressed(0)) this.cb.onMenuConfirm?.(); // A / Cross
      if (pressed(1) || pressed(9)) this.cb.onMenuBack?.(); // B / Start
    } else {
      // Gameplay controls
      const dpadX = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
      const dpadY = (btn(12) ? 1 : 0) - (btn(13) ? 1 : 0);
      const px = clamp(lx + dpadX * 0.85, -1, 1);
      const py = clamp(-ly + dpadY * 0.85, -1, 1);

      if (px !== 0 || py !== 0) this.rig.panScreen(px * dt * 1.05, py * dt * 1.05);
      if (rx !== 0 || ry !== 0) this.rig.orbit(-rx * dt * 2.15, ry * dt * 1.45);

      const zoomIn = (pad.buttons[7]?.value || 0) + (btn(5) ? 0.8 : 0);
      const zoomOut = (pad.buttons[6]?.value || 0) + (btn(4) ? 0.8 : 0);
      if (zoomIn > 0.1) this.rig.zoomBy(1 - zoomIn * dt * 1.45);
      if (zoomOut > 0.1) this.rig.zoomBy(1 + zoomOut * dt * 1.45);

      if (pressed(0)) {
        // A / Cross: Inspect at center spyglass reticle!
        this.cb.onInspectPoint?.(0, 0, window.innerWidth * 0.5, window.innerHeight * 0.5);
      }
      if (pressed(2)) this.rig.resetView(); // X / Square
      if (pressed(3)) this.cb.onToggleDossier?.(); // Y / Triangle
      if (pressed(9) || pressed(1)) this.cb.onPauseToggle?.(); // Start / B
    }

    this.prevPadButtons = pad.buttons.map((b) => Boolean(b && b.pressed));
  }
}
