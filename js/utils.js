// Shared deterministic math, seeded PRNG, tweens, storage, and GPU disposal helpers.

export function createSeededRng(seed = 42) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (min, max) => min + (max - min) * next();
  next.int = (min, max) => Math.floor(min + (max - min + 1) * next());
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.chance = (p) => next() < p;
  next.shuffle = (arr) => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };
  return next;
}

export const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (current, target, lambda, dt) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt));

export const easeInCubic = (t) => t * t * t;
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInOutQuad = (t) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export class TweenManager {
  constructor() {
    this.tweens = [];
  }

  tween(durationSec, onUpdate, easing = easeOutCubic, onComplete = null) {
    const entry = {
      elapsed: 0,
      duration: Math.max(0.001, durationSec),
      easing,
      onUpdate,
      onComplete,
      cancelled: false,
    };
    this.tweens.push(entry);
    return () => {
      entry.cancelled = true;
    };
  }

  update(dt) {
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const t = this.tweens[i];
      if (t.cancelled) {
        this.tweens.splice(i, 1);
        continue;
      }
      t.elapsed += dt;
      const k = Math.min(t.elapsed / t.duration, 1);
      t.onUpdate(t.easing(k), k);
      if (t.elapsed >= t.duration) {
        if (t.onComplete) t.onComplete();
        this.tweens.splice(i, 1);
      }
    }
  }

  clear() {
    this.tweens.length = 0;
  }
}

const STORAGE_PREFIX = 'findMarco_v1_';

export const Storage = {
  get(key, fallback) {
    try {
      const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    } catch {
      // Storage may be unavailable in private/sandboxed contexts
    }
  },
};

export function disposeObject3D(root, sharedMaterials = null, sharedTextures = null) {
  if (!root) return;
  const disposedGeos = new Set();
  const disposedMats = new Set();

  root.traverse((obj) => {
    if (obj.geometry && !disposedGeos.has(obj.geometry)) {
      obj.geometry.dispose();
      disposedGeos.add(obj.geometry);
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat || disposedMats.has(mat)) continue;
        if (sharedMaterials && sharedMaterials.has(mat)) continue;
        for (const key of Object.keys(mat)) {
          const val = mat[key];
          if (val && val.isTexture && (!sharedTextures || !sharedTextures.has(val))) {
            val.dispose();
          }
        }
        mat.dispose();
        disposedMats.add(mat);
      }
    }
  });
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

export function formatScore(score) {
  return Math.max(0, Math.round(score)).toLocaleString('en-US');
}
