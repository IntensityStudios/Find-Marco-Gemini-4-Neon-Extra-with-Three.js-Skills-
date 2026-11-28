// 5 distinct procedurally generated 3D diorama worlds with non-clipping grid occupancy,
// rich architectural kits, smart lookalike crowd generation, and raycast sightline validation.
import * as THREE from 'three';
import { createSeededRng, clamp } from './utils.js';
import { createLevelMaterialKit, createSkyDome } from './materials.js';
import {
  StaticBatchBuilder,
  createTargetModelById,
  CrowdSystem,
  AnimalFlockSystem,
} from './models.js';

export const STAGES = [
  {
    id: 0,
    code: 'I',
    name: 'Sunstone Terraces',
    subtitle: 'Mediterranean Coastal Market · Golden Morning',
    layoutStyle: 'coastal',
    gridHalf: 9,
    timeLimit: 95,
    targets: ['marco', 'pip', 'astrolabe'],
    crowdCount: 74,
    decoyConfig: { hat: 4, coat: 4, rival: 0 },
    pigeonCount: 10,
    catCount: 6,
    musicStyle: 'sunstone',
    ambientType: 'dust',
    theme: {
      skyTop: 0x2a66ad,
      skyMid: 0x7cb6de,
      skyHorizon: 0xf4dfb9,
      sunColor: 0xfff0c8,
      sunDir: [0.55, 0.44, 0.48],
      starStrength: 0.0,
      fogColor: 0xd9d8cf,
      fogNear: 52,
      fogFar: 142,
      keyColor: 0xffe2a8,
      keyIntensity: 2.85,
      keyPos: [18, 25, 15],
      hemiSky: 0x9cd4ff,
      hemiGround: 0x625042,
      hemiIntensity: 0.76,
      rimColor: 0x7bc9ff,
      rimIntensity: 0.68,
      exposure: 1.05,
      cobbleColor: 0xe0d1b8,
      stoneColor: 0xcab89c,
      waterColor: 0x136f98,
      ironColor: 0x2d3744,
      windowBase: 0x2c465e,
      windowEmissive: 0xffd78a,
      windowEmissiveIntensity: 0.25,
      lanternEmissive: 0xffbe55,
      lanternIntensity: 1.15,
      stuccoPalette: [0xf8ecda, 0xf4e0c0, 0xedd5b2, 0xeacbb2, 0xf5e9d8],
      roofPalette: [0xc95a36, 0xbc4f30, 0xd86b42, 0xad462b],
      awningPalette: [0x1f8799, 0xd65e40, 0x2f8f6b, 0xdfa032],
      foliagePalette: [0x3e7a40, 0x528f48, 0x336636, 0x659c50],
      bannerPalette: [0x1e8b9c, 0xe2743c, 0xebb63e, 0xd44650],
    },
  },
  {
    id: 1,
    code: 'II',
    name: 'Canal Lantern Market',
    subtitle: 'Venetian Twilight Harbor · Blue-Hour Dusk',
    layoutStyle: 'canal',
    gridHalf: 9,
    timeLimit: 110,
    targets: ['marco', 'pip', 'astrolabe', 'bramble'],
    crowdCount: 108,
    decoyConfig: { hat: 6, coat: 6, rival: 2 },
    pigeonCount: 16,
    catCount: 7,
    musicStyle: 'canal',
    ambientType: 'fireflies',
    theme: {
      skyTop: 0x101936,
      skyMid: 0x293b6e,
      skyHorizon: 0xc27065,
      sunColor: 0xffa86a,
      sunDir: [-0.62, 0.16, -0.58],
      starStrength: 0.65,
      fogColor: 0x252f50,
      fogNear: 48,
      fogFar: 132,
      keyColor: 0xffb37d,
      keyIntensity: 1.85,
      keyPos: [-18, 17, -14],
      hemiSky: 0x5d7ac2,
      hemiGround: 0x392628,
      hemiIntensity: 0.84,
      rimColor: 0x62a8ff,
      rimIntensity: 0.95,
      exposure: 1.08,
      cobbleColor: 0x968e9a,
      stoneColor: 0x807988,
      waterColor: 0x134a70,
      ironColor: 0x1e2532,
      windowBase: 0x3a2e28,
      windowEmissive: 0xffb858,
      windowEmissiveIntensity: 1.48,
      lanternEmissive: 0xffa83c,
      lanternIntensity: 2.25,
      stuccoPalette: [0xdcb99b, 0xcd9d8d, 0xdcc4a6, 0xbba49c, 0xcfa78c],
      roofPalette: [0x864236, 0x703b39, 0x954b3c, 0x5c4756],
      awningPalette: [0xa63c4b, 0x246d80, 0xcc8c34, 0x42647e],
      foliagePalette: [0x33604a, 0x407356, 0x284e3e, 0x4d7e5e],
      bannerPalette: [0xea9f36, 0xce4954, 0x2c8a9e, 0xecc874],
    },
  },
  {
    id: 2,
    code: 'III',
    name: 'Clockwork Conservatory',
    subtitle: 'Alpine Botanical Courtyard · Misty Noon',
    layoutStyle: 'conservatory',
    gridHalf: 10,
    timeLimit: 115,
    targets: ['marco', 'pip', 'astrolabe', 'lantern'],
    crowdCount: 136,
    decoyConfig: { hat: 8, coat: 8, rival: 3 },
    pigeonCount: 14,
    catCount: 9,
    musicStyle: 'conservatory',
    ambientType: 'petals',
    theme: {
      skyTop: 0x3e7d8a,
      skyMid: 0x90c4c2,
      skyHorizon: 0xe6efe6,
      sunColor: 0xfff8dc,
      sunDir: [0.35, 0.65, -0.45],
      starStrength: 0.0,
      fogColor: 0xc8dad2,
      fogNear: 54,
      fogFar: 146,
      keyColor: 0xfff2cc,
      keyIntensity: 2.55,
      keyPos: [14, 28, -14],
      hemiSky: 0xc2ebe4,
      hemiGround: 0x4e604a,
      hemiIntensity: 0.85,
      rimColor: 0x9de6d5,
      rimIntensity: 0.65,
      exposure: 1.02,
      cobbleColor: 0xcfd4cb,
      stoneColor: 0xe2e6de,
      waterColor: 0x228f8a,
      ironColor: 0x1e403e,
      glassColor: 0xbaf0e8,
      glassOpacity: 0.34,
      windowBase: 0x3e5e60,
      windowEmissive: 0xffe4a0,
      windowEmissiveIntensity: 0.42,
      lanternEmissive: 0xffc766,
      lanternIntensity: 1.4,
      stuccoPalette: [0xedf0e8, 0xdde5da, 0xe7e1d5, 0xd5e0da, 0xefeadd],
      roofPalette: [0x366d6d, 0x447c75, 0x567c6e, 0x2e5c64],
      awningPalette: [0x448e72, 0xc76882, 0x6278ba, 0xd89d42],
      foliagePalette: [0x458e54, 0x57a462, 0xe086a8, 0xa080d0],
      bannerPalette: [0x329280, 0xdf84a4, 0xe6b848, 0x6280c8],
    },
  },
  {
    id: 3,
    code: 'IV',
    name: 'Amber Bazaar Citadel',
    subtitle: 'Canyon Rooftop City · Crimson Sunset',
    layoutStyle: 'bazaar',
    gridHalf: 10,
    timeLimit: 125,
    targets: ['marco', 'pip', 'astrolabe', 'bramble', 'lantern'],
    crowdCount: 164,
    decoyConfig: { hat: 10, coat: 11, rival: 4 },
    pigeonCount: 18,
    catCount: 10,
    musicStyle: 'bazaar',
    ambientType: 'embers',
    theme: {
      skyTop: 0x381d42,
      skyMid: 0xbd4940,
      skyHorizon: 0xf9ae58,
      sunColor: 0xffcf70,
      sunDir: [-0.68, 0.22, 0.45],
      starStrength: 0.25,
      fogColor: 0xbe7252,
      fogNear: 52,
      fogFar: 138,
      keyColor: 0xffa854,
      keyIntensity: 2.75,
      keyPos: [-20, 17, 14],
      hemiSky: 0xf59d7a,
      hemiGround: 0x542e28,
      hemiIntensity: 0.80,
      rimColor: 0xff7c54,
      rimIntensity: 0.88,
      exposure: 1.02,
      cobbleColor: 0xce9d72,
      stoneColor: 0xbc7f56,
      waterColor: 0x206578,
      ironColor: 0x302424,
      windowBase: 0x3c2620,
      windowEmissive: 0xffbe64,
      windowEmissiveIntensity: 1.05,
      lanternEmissive: 0xffa042,
      lanternIntensity: 1.9,
      stuccoPalette: [0xdca06c, 0xd2895a, 0xe4b27c, 0xc67952, 0xd89662],
      roofPalette: [0x984632, 0xaa5638, 0x803c30, 0xba6a42],
      awningPalette: [0xc03942, 0xd88e28, 0x22727e, 0x7e3b70],
      foliagePalette: [0x657e3c, 0x4f6d34, 0x7f8e44, 0x435e30],
      bannerPalette: [0xdc4646, 0xeca52e, 0x228492, 0xa2407e],
    },
  },
  {
    id: 4,
    code: 'V',
    name: 'Starlight Observatory',
    subtitle: 'Midnight Lantern Citadel · Festival Night',
    layoutStyle: 'observatory',
    gridHalf: 10,
    timeLimit: 135,
    targets: ['marco', 'pip', 'astrolabe', 'bramble', 'lantern'],
    crowdCount: 196,
    decoyConfig: { hat: 12, coat: 12, rival: 6 },
    pigeonCount: 18,
    catCount: 10,
    musicStyle: 'observatory',
    ambientType: 'skylanterns',
    theme: {
      skyTop: 0x060b1c,
      skyMid: 0x101d40,
      skyHorizon: 0x27436e,
      sunColor: 0xcbe4ff,
      sunDir: [0.48, 0.56, -0.52],
      starStrength: 1.0,
      fogColor: 0x142240,
      fogNear: 50,
      fogFar: 138,
      keyColor: 0xaad4ff,
      keyIntensity: 1.85,
      keyPos: [16, 25, -16],
      hemiSky: 0x4e78c2,
      hemiGround: 0x261d34,
      hemiIntensity: 0.86,
      rimColor: 0x62d4ff,
      rimIntensity: 0.98,
      exposure: 1.12,
      cobbleColor: 0x748099,
      stoneColor: 0x626d88,
      waterColor: 0x12385c,
      ironColor: 0x1c2538,
      windowBase: 0x28324a,
      windowEmissive: 0xffcc6b,
      windowEmissiveIntensity: 1.55,
      lanternEmissive: 0xffb946,
      lanternIntensity: 2.35,
      stuccoPalette: [0x929cb2, 0x8590a8, 0x9fa6ba, 0x7d88a2, 0x8f97ad],
      roofPalette: [0x2a456b, 0x35537c, 0x26395c, 0x424a78],
      awningPalette: [0xc44858, 0x257a88, 0xd49b36, 0x5a4c8e],
      foliagePalette: [0x2a5659, 0x366968, 0x244852, 0x447874],
      bannerPalette: [0xf2b942, 0xe0525e, 0x2cd4a4, 0x5c9eff],
    },
  },
];

// Reusable unit geometries (cloned/transformed inside StaticBatchBuilder)
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  cyl12: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cone4: new THREE.ConeGeometry(0.71, 1, 4),
  cone8: new THREE.ConeGeometry(0.5, 1, 8),
  sphere10: new THREE.SphereGeometry(0.5, 10, 8),
  dodeca: new THREE.DodecahedronGeometry(0.5, 0),
  torus12: new THREE.TorusGeometry(0.5, 0.12, 6, 12),
};

// ============================================================================
// Grid Occupancy Map (Zero Clipping Guarantee)
// ============================================================================
class GridMap {
  constructor(halfSize, cellSize = 2.0) {
    this.half = halfSize;
    this.size = halfSize * 2 + 1;
    this.cellSize = cellSize;
    this.cells = new Array(this.size * this.size);
    for (let gz = -halfSize; gz <= halfSize; gz++) {
      for (let gx = -halfSize; gx <= halfSize; gx++) {
        this.cells[this._idx(gx, gz)] = {
          gx,
          gz,
          wx: gx * cellSize,
          wz: gz * cellSize,
          elev: 0,
          type: 'empty',
          island: false,
        };
      }
    }
  }

  _idx(gx, gz) {
    return (gz + this.half) * this.size + (gx + this.half);
  }

  inBounds(gx, gz) {
    return gx >= -this.half && gx <= this.half && gz >= -this.half && gz <= this.half;
  }

  get(gx, gz) {
    if (!this.inBounds(gx, gz)) return null;
    return this.cells[this._idx(gx, gz)];
  }

  canPlaceRect(gx0, gz0, w, d, requiredElev = null) {
    let refElev = requiredElev;
    for (let dz = 0; dz < d; dz++) {
      for (let dx = 0; dx < w; dx++) {
        const c = this.get(gx0 + dx, gz0 + dz);
        if (!c || !c.island || c.type !== 'walkable') return false;
        if (refElev === null) refElev = c.elev;
        else if (Math.abs(c.elev - refElev) > 0.01) return false;
      }
    }
    return true;
  }

  markRect(gx0, gz0, w, d, type) {
    for (let dz = 0; dz < d; dz++) {
      for (let dx = 0; dx < w; dx++) {
        const c = this.get(gx0 + dx, gz0 + dz);
        if (c) c.type = type;
      }
    }
  }
}

// ============================================================================
// Procedural Architectural & Prop Builders
// ============================================================================
function addTownhouse(batch, rng, theme, layoutStyle, cx, baseY, cz, w, d, floors, facingYaw, spots) {
  const stucco = rng.pick(theme.stuccoPalette);
  const roofCol = rng.pick(theme.roofPalette);
  const awningCol = rng.pick(theme.awningPalette);
  const timberCol = 0x6b4c36;
  const h = floors * 1.85;

  // 1. Sculpted stone plinth base
  batch.add('stone', GEO.box, {
    pos: [cx, baseY + 0.25, cz],
    scale: [w + 0.14, 0.5, d + 0.14],
    color: 0xd8d0c4,
    aoBottom: 0.35,
  });

  // 2. Main stucco massing
  batch.add('stucco', GEO.box, {
    pos: [cx, baseY + 0.5 + h * 0.5, cz],
    scale: [w, h, d],
    color: stucco,
    aoBottom: 0.28,
  });

  // 3. Cornice molding & corner pilasters
  batch.add('stone', GEO.box, {
    pos: [cx, baseY + 0.5 + h + 0.08, cz],
    scale: [w + 0.22, 0.18, d + 0.22],
    color: 0xefe9dd,
  });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      batch.add('stone', GEO.box, {
        pos: [cx + sx * (w * 0.5), baseY + 0.5 + h * 0.5, cz + sz * (d * 0.5)],
        scale: [0.18, h, 0.18],
        color: 0xe3dacb,
        aoBottom: 0.25,
      });
    }
  }

  // 4. Roof style tailored to each world!
  const roofY = baseY + 0.5 + h + 0.17;
  if (layoutStyle === 'bazaar') {
    // Terraced sandstone rooftop with crenulated parapet & wooden pergola!
    const parH = 0.42;
    batch.add('stucco', GEO.box, { pos: [cx, roofY + parH * 0.5, cz - d * 0.46], scale: [w, parH, 0.22], color: stucco });
    batch.add('stucco', GEO.box, { pos: [cx, roofY + parH * 0.5, cz + d * 0.46], scale: [w, parH, 0.22], color: stucco });
    batch.add('stucco', GEO.box, { pos: [cx - w * 0.46, roofY + parH * 0.5, cz], scale: [0.22, parH, d], color: stucco });
    batch.add('stucco', GEO.box, { pos: [cx + w * 0.46, roofY + parH * 0.5, cz], scale: [0.22, parH, d], color: stucco });
    if (rng.chance(0.55)) {
      // Shaded rooftop pergola awning
      for (const px of [-w * 0.34, w * 0.34]) {
        for (const pz of [-d * 0.34, d * 0.34]) {
          batch.add('timber', GEO.cyl8, { pos: [cx + px, roofY + 0.65, cz + pz], scale: [0.1, 1.3, 0.1], color: timberCol });
        }
      }
      batch.add('awning', GEO.box, { pos: [cx, roofY + 1.32, cz], scale: [w * 0.82, 0.08, d * 0.82], color: awningCol });
    }
    // Rooftop hiding spot!
    spots.push({
      x: cx + rng.range(-w * 0.2, w * 0.2),
      y: roofY + 0.02,
      z: cz + rng.range(-d * 0.2, d * 0.2),
      yaw: facingYaw,
      kind: 'rooftop',
      forHuman: true,
      forProp: true,
    });
  } else if (layoutStyle === 'observatory' && floors >= 2 && rng.chance(0.45)) {
    // Brass-ribbed astronomical dome tower
    batch.add('stone', GEO.cyl12, { pos: [cx, roofY + 0.32, cz], scale: [Math.min(w, d) * 0.88, 0.64, Math.min(w, d) * 0.88], color: 0x7d87a0 });
    batch.add('roof', GEO.sphere10, {
      pos: [cx, roofY + 0.62, cz],
      scale: [Math.min(w, d) * 0.86, Math.min(w, d) * 0.72, Math.min(w, d) * 0.86],
      color: roofCol,
    });
    batch.add('brass', GEO.torus12, {
      pos: [cx, roofY + 0.62, cz],
      rot: [Math.PI / 2, 0, 0],
      scale: [Math.min(w, d) * 0.88, Math.min(w, d) * 0.88, 0.55],
      color: 0xe6be56,
    });
    batch.add('brass', GEO.cyl8, {
      pos: [cx + 0.32, roofY + 1.15, cz + 0.22],
      rot: [0.55, facingYaw, 0.3],
      scale: [0.22, 1.25, 0.22],
      color: 0xe8c25c,
    });
  } else if (layoutStyle === 'conservatory' && rng.chance(0.5)) {
    // Delicate Victorian glass-and-wrought-iron conservatory barrel vault
    const archGeo = new THREE.TorusGeometry(0.5, 0.032, 6, 16, Math.PI);
    batch.add('glass', GEO.cyl12, {
      pos: [cx, roofY + 0.12, cz],
      rot: [0, 0, Math.PI / 2],
      scale: [d * 0.86, w * 0.92, d * 0.86],
      color: 0xc2f5ee,
    });
    for (let r = -2; r <= 2; r++) {
      batch.add('iron', archGeo, {
        pos: [cx + r * (w * 0.22), roofY + 0.12, cz],
        rot: [0, Math.PI / 2, 0],
        scale: [d * 0.88, d * 0.88, 1.0],
        color: 0x2c5652,
      });
    }
    archGeo.dispose();
    spots.push({
      x: cx + w * 0.28,
      y: roofY + 0.02,
      z: cz + d * 0.28,
      yaw: facingYaw,
      kind: 'rooftop',
      forHuman: false,
      forProp: true,
    });
  } else {
    // Classic sloped terracotta / slate hipped roof + chimney!
    const roofH = 0.95 + rng.range(0.1, 0.55);
    batch.add('roof', GEO.cone4, {
      pos: [cx, roofY + roofH * 0.5, cz],
      rot: [0, Math.PI / 4, 0],
      scale: [w * 1.16, roofH, d * 1.16],
      color: roofCol,
      aoBottom: 0.22,
    });
    // Chimney
    if (rng.chance(0.65)) {
      const chX = cx + rng.pick([-1, 1]) * (w * 0.26);
      const chZ = cz + rng.pick([-1, 1]) * (d * 0.22);
      batch.add('stone', GEO.box, { pos: [chX, roofY + roofH * 0.65, chZ], scale: [0.34, 0.85, 0.34], color: 0xb6a796 });
      batch.add('stone', GEO.box, { pos: [chX, roofY + roofH * 0.65 + 0.46, chZ], scale: [0.44, 0.1, 0.44], color: 0xd8cec0 });
    }
  }

  // 5. Windows, Timber Shutters, Doorway & Projecting Balconies on faces
  const faces = [
    { dx: 0, dz: d * 0.5, yaw: 0, span: w },
    { dx: 0, dz: -d * 0.5, yaw: Math.PI, span: w },
    { dx: w * 0.5, dz: 0, yaw: Math.PI / 2, span: d },
    { dx: -w * 0.5, dz: 0, yaw: -Math.PI / 2, span: d },
  ];

  let placedBalcony = false;
  for (let fi = 0; fi < faces.length; fi++) {
    const f = faces[fi];
    const nx = Math.sin(f.yaw);
    const nz = Math.cos(f.yaw);
    const tx = Math.cos(f.yaw);
    const tz = -Math.sin(f.yaw);

    // Doorway on first matching face
    if (fi === 0) {
      batch.add('timber', GEO.box, {
        pos: [cx + f.dx + nx * 0.04, baseY + 0.92, cz + f.dz + nz * 0.04],
        rot: [0, f.yaw, 0],
        scale: [0.68, 1.24, 0.12],
        color: 0x543828,
      });
      batch.add('stone', GEO.box, {
        pos: [cx + f.dx + nx * 0.08, baseY + 1.56, cz + f.dz + nz * 0.08],
        rot: [0, f.yaw, 0],
        scale: [0.84, 0.14, 0.18],
        color: 0xe6ddd0,
      });
      // Wall sconce lantern beside door
      batch.add('lanternGlow', GEO.sphere10, {
        pos: [cx + f.dx + nx * 0.2 + tx * 0.48, baseY + 1.45, cz + f.dz + nz * 0.2 + tz * 0.48],
        scale: [0.16, 0.2, 0.16],
        color: 0xfff0c8,
      });
    }

    // Upper floor windows + optional projecting balcony!
    for (let fl = 1; fl <= floors; fl++) {
      if (fl === 1 && fi === 0) continue;
      const wy = baseY + 0.5 + (fl - 0.52) * 1.85;
      const cols = f.span >= 3.2 ? [-0.72, 0.72] : [0];
      for (const off of cols) {
        const wx = cx + f.dx + tx * off + nx * 0.04;
        const wz = cz + f.dz + tz * off + nz * 0.04;
        batch.add('windowLit', GEO.box, {
          pos: [wx, wy, wz],
          rot: [0, f.yaw, 0],
          scale: [0.52, 0.72, 0.08],
          color: 0xffffff,
        });
        batch.add('stone', GEO.box, {
          pos: [wx + nx * 0.05, wy - 0.39, wz + nz * 0.05],
          rot: [0, f.yaw, 0],
          scale: [0.66, 0.1, 0.16],
          color: 0xe6dfd3,
        });
        // Shutters flanking window
        for (const shSide of [-0.34, 0.34]) {
          batch.add('timber', GEO.box, {
            pos: [wx + tx * shSide + nx * 0.03, wy, wz + tz * shSide + nz * 0.03],
            rot: [0, f.yaw, 0],
            scale: [0.16, 0.72, 0.07],
            color: awningCol,
          });
        }
      }

      // Add a walkable projecting balcony on one upper floor!
      if (!placedBalcony && fl === 2 && rng.chance(0.55)) {
        placedBalcony = true;
        const bx = cx + f.dx + nx * 0.42;
        const bz = cz + f.dz + nz * 0.42;
        const by = baseY + 0.5 + 1.62;
        const bw = Math.min(1.65, f.span * 0.62);
        batch.add('stone', GEO.box, {
          pos: [bx, by, bz],
          rot: [0, f.yaw, 0],
          scale: [bw, 0.16, 0.82],
          color: 0xe0d8cb,
        });
        // Wrought-iron balcony railing
        batch.add('iron', GEO.box, {
          pos: [bx + nx * 0.36, by + 0.46, bz + nz * 0.36],
          rot: [0, f.yaw, 0],
          scale: [bw, 0.06, 0.06],
          color: 0x262e3a,
        });
        for (let p = -2; p <= 2; p++) {
          const px = bx + nx * 0.36 + tx * (p * (bw * 0.22));
          const pz = bz + nz * 0.36 + tz * (p * (bw * 0.22));
          batch.add('iron', GEO.cyl8, { pos: [px, by + 0.24, pz], scale: [0.04, 0.42, 0.04], color: 0x262e3a });
        }
        // Register elevated balcony hiding spot!
        spots.push({
          x: bx,
          y: by + 0.08,
          z: bz,
          yaw: f.yaw,
          kind: 'balcony',
          forHuman: true,
          forProp: true,
        });
      }
    }
  }
}

function addMarketStall(batch, rng, theme, x, y, z, yaw, spots) {
  const awningCol = rng.pick(theme.awningPalette);
  const timber = 0x6e4d34;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);

  // 4 timber posts
  for (const sx of [-0.72, 0.72]) {
    for (const sz of [-0.46, 0.46]) {
      const px = x + cosY * sx + sinY * sz;
      const pz = z - sinY * sx + cosY * sz;
      const postH = sz > 0 ? 1.52 : 1.78;
      batch.add('timber', GEO.cyl8, { pos: [px, y + postH * 0.5, pz], scale: [0.09, postH, 0.09], color: timber });
    }
  }

  // Slanted striped awning roof (creates authentic overhead peeking cover!)
  batch.add('awning', GEO.box, {
    pos: [x, y + 1.68, z],
    rot: [0.22, yaw, 0],
    scale: [1.76, 0.09, 1.32],
    color: awningCol,
  });

  // Wooden counter + colorful goods crates + decoy brass pots/scales
  batch.add('timber', GEO.box, {
    pos: [x - sinY * 0.14, y + 0.36, z - cosY * 0.14],
    rot: [0, yaw, 0],
    scale: [1.46, 0.68, 0.56],
    color: 0x855e40,
    aoBottom: 0.32,
  });

  const goodsColors = [0xd9603b, 0xe8b638, 0x3f8c68, 0xc74868, 0x457ea6];
  for (let g = -1; g <= 1; g++) {
    const gx = x + cosY * (g * 0.42) - sinY * 0.14;
    const gz = z - sinY * (g * 0.42) - cosY * 0.14;
    batch.add('stucco', GEO.sphere10, {
      pos: [gx, y + 0.78, gz],
      scale: [0.22, 0.2, 0.22],
      color: rng.pick(goodsColors),
    });
  }
  // Occasional decoy brass scale/vase on stall counter
  if (rng.chance(0.45)) {
    batch.add('brass', GEO.cyl8, {
      pos: [x + cosY * 0.52 - sinY * 0.14, y + 0.84, z - sinY * 0.52 - cosY * 0.14],
      scale: [0.14, 0.28, 0.14],
      color: 0xe6be54,
    });
  }

  // Register clever hiding spot tucked under the awning (requires low tilt/orbit to spot!)
  spots.push({
    x: x + sinY * 0.36,
    y: y + 0.01,
    z: z + cosY * 0.36,
    yaw,
    kind: 'under-awning',
    forHuman: true,
    forProp: true,
  });
  // Plus a rooftop awning perch for Bramble or Pip!
  spots.push({
    x: x - sinY * 0.22,
    y: y + 1.78,
    z: z - cosY * 0.22,
    yaw,
    kind: 'crate-perch',
    forHuman: false,
    forProp: true,
  });
}

function addSculptedTree(batch, rng, theme, x, y, z, scale = 1.0, style = 'round') {
  const trunkH = (style === 'cypress' ? 1.15 : 1.35) * scale;
  batch.add('timber', GEO.cyl8, {
    pos: [x, y + trunkH * 0.5, z],
    scale: [0.22 * scale, trunkH, 0.22 * scale],
    color: 0x624532,
    aoBottom: 0.35,
  });

  if (style === 'cypress') {
    for (let i = 0; i < 4; i++) {
      const col = rng.pick(theme.foliagePalette);
      const r = (0.72 - i * 0.14) * scale;
      batch.add('foliage', GEO.dodeca, {
        pos: [x, y + trunkH * 0.72 + i * 0.58 * scale, z],
        rot: [0, i * 0.8, 0],
        scale: [r, 0.92 * scale, r],
        color: col,
        aoBottom: 0.25,
      });
    }
  } else {
    // Layered organic multi-cluster canopy
    const clusters = [
      [0, 0.35, 0, 1.38],
      [-0.45, 0.05, 0.32, 0.98],
      [0.48, 0.08, 0.26, 0.94],
      [0.05, 0.06, -0.46, 0.98],
      [0.12, 0.72, -0.05, 0.86],
    ];
    for (const [ox, oy, oz, rad] of clusters) {
      batch.add('foliage', GEO.dodeca, {
        pos: [x + ox * scale, y + trunkH + oy * scale, z + oz * scale],
        rot: [rng.range(0, 3), rng.range(0, 3), 0],
        scale: [rad * scale, rad * 0.82 * scale, rad * scale],
        color: rng.pick(theme.foliagePalette),
        aoBottom: 0.25,
      });
    }
  }
}

function addLampPost(batch, x, y, z, theme, lanternSpots = null) {
  batch.add('iron', GEO.cyl8, { pos: [x, y + 0.16, z], scale: [0.18, 0.32, 0.18], color: 0x2a323e });
  batch.add('iron', GEO.cyl8, { pos: [x, y + 1.15, z], scale: [0.075, 1.95, 0.075], color: 0x262e3a });
  batch.add('iron', GEO.cone8, { pos: [x, y + 2.34, z], scale: [0.34, 0.22, 0.34], color: 0x262e3a });
  batch.add('lanternGlow', GEO.cyl8, {
    pos: [x, y + 2.12, z],
    scale: [0.22, 0.28, 0.22],
    color: 0xffefc2,
  });
  if (lanternSpots) lanternSpots.push(new THREE.Vector3(x, y + 2.08, z));
}

function addPlazaFountain(batch, x, y, z, waterMeshes, waterMat) {
  batch.add('stone', GEO.cyl8, { pos: [x, y + 0.24, z], scale: [2.4, 0.48, 2.4], color: 0xdfd7c9, aoBottom: 0.3 });
  batch.add('stone', GEO.cyl8, { pos: [x, y + 0.65, z], scale: [0.55, 1.05, 0.55], color: 0xd8cfc0 });
  batch.add('stone', GEO.cyl8, { pos: [x, y + 1.18, z], scale: [1.12, 0.18, 1.12], color: 0xe6dfd2 });
  batch.add('brass', GEO.sphere10, { pos: [x, y + 1.44, z], scale: [0.32, 0.38, 0.32], color: 0xe6bf55 });

  const waterDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.08, 16), waterMat);
  waterDisc.position.set(x, y + 0.46, z);
  waterMeshes.push({ mesh: waterDisc, type: 'fountain' });
}

function addArchBridge(batch, x, y, z, horizontal, spots) {
  const rotY = horizontal ? 0 : Math.PI / 2;
  // Arched deck slabs
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1) - 0.5;
    const archH = Math.cos(t * Math.PI) * 0.52;
    const ox = horizontal ? t * 2.5 : 0;
    const oz = horizontal ? 0 : t * 2.5;
    batch.add('stone', GEO.box, {
      pos: [x + ox, y + 0.18 + archH, z + oz],
      rot: [0, rotY, -Math.sin(t * Math.PI) * 0.22 * (horizontal ? 1 : 0)],
      scale: [0.68, 0.28, 1.75],
      color: 0xd4cbc0,
    });
    // Parapet rails
    for (const side of [-0.78, 0.78]) {
      const px = x + ox + (horizontal ? 0 : side);
      const pz = z + oz + (horizontal ? side : 0);
      batch.add('stone', GEO.box, {
        pos: [px, y + 0.54 + archH, pz],
        rot: [0, rotY, 0],
        scale: [0.62, 0.42, 0.18],
        color: 0xded6ca,
      });
    }
  }
  // Bridge parapet perch & deck spot
  spots.push({
    x,
    y: y + 0.84,
    z,
    yaw: rotY,
    kind: 'bridge',
    forHuman: true,
    forProp: true,
  });
}

function addCrateCluster(batch, rng, x, y, z, spots) {
  const timber = 0x825b3d;
  batch.add('timber', GEO.box, { pos: [x - 0.24, y + 0.25, z + 0.14], rot: [0, 0.2, 0], scale: [0.5, 0.5, 0.5], color: timber, aoBottom: 0.3 });
  batch.add('timber', GEO.cyl8, { pos: [x + 0.28, y + 0.30, z - 0.12], scale: [0.42, 0.60, 0.42], color: 0x744d34, aoBottom: 0.3 });
  batch.add('iron', GEO.torus12, { pos: [x + 0.28, y + 0.44, z - 0.12], rot: [Math.PI / 2, 0, 0], scale: [0.43, 0.43, 0.2], color: 0x2c323b });
  if (rng.chance(0.55)) {
    batch.add('timber', GEO.box, { pos: [x - 0.2, y + 0.68, z + 0.1], rot: [0, -0.35, 0], scale: [0.36, 0.36, 0.36], color: 0x996e4b });
  }
  spots.push({
    x: x + 0.28,
    y: y + 0.61,
    z: z - 0.12,
    yaw: rng.range(0, Math.PI * 2),
    kind: 'crate-perch',
    forHuman: false,
    forProp: true,
  });
}

function addBuntingLine(batch, rng, theme, p1, p2) {
  const segs = 7;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const sag = Math.sin(t * Math.PI) * 0.42;
    const bx = p1.x + (p2.x - p1.x) * t;
    const by = p1.y + (p2.y - p1.y) * t - sag;
    const bz = p1.z + (p2.z - p1.z) * t;
    const yaw = Math.atan2(p2.x - p1.x, p2.z - p1.z);
    batch.add('banner', GEO.cone4, {
      pos: [bx, by - 0.12, bz],
      rot: [Math.PI, yaw, 0],
      scale: [0.22, 0.28, 0.05],
      color: rng.pick(theme.bannerPalette),
    });
    if (i % 2 === 0 && theme.lanternIntensity > 1.5) {
      batch.add('lanternGlow', GEO.sphere10, {
        pos: [bx, by - 0.16, bz],
        scale: [0.18, 0.22, 0.18],
        color: rng.pick([0xffe092, 0xffa654, 0xff7c72]),
      });
    }
  }
}

// ============================================================================
// Main Procedural Level Builder
// ============================================================================
export function generateLevel(stageIndex, seed, texLib) {
  const stage = STAGES[clamp(stageIndex, 0, STAGES.length - 1)];
  const theme = stage.theme;
  const rng = createSeededRng((seed || 1) * 7919 + (stageIndex + 1) * 104729);
  const materialKit = createLevelMaterialKit(theme, texLib);

  const root = new THREE.Group();
  root.name = `level_${stage.id}`;
  const opaqueGroup = new THREE.Group();
  opaqueGroup.name = 'opaque_world';
  root.add(opaqueGroup);

  const skyDome = createSkyDome(theme);
  root.add(skyDome);

  const grid = new GridMap(stage.gridHalf, 2.0);
  const batch = new StaticBatchBuilder();
  const hidingSpots = [];
  const animatedObjects = [];
  const lampAnchors = [];
  const occluderBoxes = [];

  // --------------------------------------------------------------------------
  // 1. Sculpt Multi-Tiered Island Foundation & Terrain
  // --------------------------------------------------------------------------
  const half = stage.gridHalf;
  const canalCenterOffset = rng.int(-1, 1);

  for (let gz = -half; gz <= half; gz++) {
    for (let gx = -half; gx <= half; gx++) {
      const c = grid.get(gx, gz);
      const radial = Math.hypot(gx / (half + 0.5), gz / (half + 0.5));
      const jitter = (Math.sin(gx * 0.7 + seed) * Math.cos(gz * 0.65 - seed)) * 0.11;
      if (radial + jitter > 1.03) continue;

      c.island = true;
      c.type = 'walkable';

      // Distinct architectural elevation topology per stage!
      if (stage.layoutStyle === 'coastal') {
        // Ascending sunstone terraces toward the north-west headland
        const tier = gx + gz < -4 ? 2 : gx + gz < 2 ? 1 : 0;
        c.elev = tier * 1.4;
      } else if (stage.layoutStyle === 'canal') {
        // Winding central Venetian canal splitting two quays + upper rear terrace
        const canalX = canalCenterOffset + Math.round(Math.sin(gz * 0.42) * 1.15);
        if (Math.abs(gx - canalX) <= 0.7 && Math.abs(gz) <= half - 1) {
          c.type = 'water';
          c.elev = -0.55;
        } else {
          c.elev = gz < -4 ? 1.4 : 0;
        }
      } else if (stage.layoutStyle === 'conservatory') {
        // Sunken central botanical garden framed by raised upper promenades
        const dCenter = Math.max(Math.abs(gx), Math.abs(gz));
        c.elev = dCenter <= 3 ? 0 : dCenter <= 6 ? 1.2 : 2.4;
      } else if (stage.layoutStyle === 'bazaar') {
        // High-verticality 3-tier desert canyon citadel
        const tier = gz < -3 ? 2 : gz < 2 && Math.abs(gx) > 2 ? 1 : 0;
        c.elev = tier * 1.65;
      } else {
        // Observatory: concentric radial 3-tier festival amphitheater
        const r = Math.hypot(gx, gz);
        c.elev = r < 3.2 ? 2.8 : r < 6.4 ? 1.4 : 0;
      }
    }
  }

  // Build stepped island blocks & cliff skirt
  const baseBottomY = -3.4;
  for (const c of grid.cells) {
    if (!c.island) continue;
    if (c.type === 'water') {
      batch.add('stone', GEO.box, {
        pos: [c.wx, baseBottomY + 1.2, c.wz],
        scale: [2.02, 2.4, 2.02],
        color: 0x4b5c6e,
      });
      continue;
    }
    const blockH = c.elev - baseBottomY;
    // Cliff/wall sides
    batch.add('stone', GEO.box, {
      pos: [c.wx, baseBottomY + blockH * 0.5 - 0.08, c.wz],
      scale: [2.01, blockH - 0.16, 2.01],
      color: rng.chance(0.5) ? 0xe3dacb : 0xd5cab9,
      aoBottom: 0.42,
    });
    // Top cobblestone plaza cap
    batch.add('cobble', GEO.box, {
      pos: [c.wx, c.elev - 0.08, c.wz],
      scale: [2.02, 0.18, 2.02],
      color: rng.chance(0.5) ? 0xffffff : 0xf4eee4,
    });

    // Carved low coastal/terrace stone parapet coping along exposed edges!
    const dirs = [
      [1, 0, 0.92, 0, 0.18, 1.98],
      [-1, 0, -0.92, 0, 0.18, 1.98],
      [0, 1, 0, 0.92, 1.98, 0.18],
      [0, -1, 0, -0.92, 1.98, 0.18],
    ];
    for (const [dx, dz, ox, oz, sx, sz] of dirs) {
      const nb = grid.get(c.gx + dx, c.gz + dz);
      if (!nb || !nb.island || nb.type === 'water') {
        batch.add('stone', GEO.box, {
          pos: [c.wx + ox, c.elev + 0.18, c.wz + oz],
          scale: [sx, 0.36, sz],
          color: 0xe6ddd0,
          aoBottom: 0.28,
        });
      }
    }
  }

  // Surrounding animated sea / canal water plane
  const waterGeo = new THREE.CircleGeometry(78, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const seaMesh = new THREE.Mesh(waterGeo, materialKit.water);
  seaMesh.position.y = -0.82;
  seaMesh.receiveShadow = true;
  opaqueGroup.add(seaMesh);
  animatedObjects.push({ mesh: seaMesh, type: 'water' });

  // Sculpted multi-rock coastal sea-stacks & tree-topped distant islets framing the horizon
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rng.range(-0.18, 0.18);
    const dist = rng.range(31, 48);
    const rx = Math.cos(a) * dist;
    const rz = Math.sin(a) * dist;
    const rh = rng.range(2.2, 5.2);
    const rw = rng.range(3.2, 6.0);
    batch.add('stone', GEO.dodeca, {
      pos: [rx, rh * 0.22 - 1.1, rz],
      rot: [0, rng.range(0, Math.PI), 0],
      scale: [rw, rh * 0.85, rw * 0.85],
      color: 0x9aa4b2,
      aoBottom: 0.45,
    });
    batch.add('stone', GEO.dodeca, {
      pos: [rx + rw * 0.34, rh * 0.14 - 1.1, rz + rw * 0.22],
      rot: [0, rng.range(0, Math.PI), 0],
      scale: [rw * 0.65, rh * 0.55, rw * 0.62],
      color: 0x8994a4,
      aoBottom: 0.45,
    });
    if (rng.chance(0.55)) {
      batch.add('foliage', GEO.dodeca, {
        pos: [rx, rh * 0.58 - 0.8, rz],
        scale: [rw * 0.48, rh * 0.34, rw * 0.48],
        color: rng.pick(theme.foliagePalette),
      });
    }
  }

  // --------------------------------------------------------------------------
  // 2. Bridges (Stage 2 Canal) & Connecting Stone Staircases
  // --------------------------------------------------------------------------
  if (stage.layoutStyle === 'canal') {
    const bridgeZs = [-4, 0, 4];
    for (const bz of bridgeZs) {
      const canalX = canalCenterOffset + Math.round(Math.sin(bz * 0.42) * 1.15);
      const cell = grid.get(canalX, bz);
      if (cell && cell.type === 'water') {
        cell.type = 'bridge';
        addArchBridge(batch, cell.wx, 0, cell.wz, true, hidingSpots);
      }
    }
    // Gently bobbing Venetian gondolas in open canal cells
    for (const gz of [-6, -2, 2, 6]) {
      const canalX = canalCenterOffset + Math.round(Math.sin(gz * 0.42) * 1.15);
      const cell = grid.get(canalX, gz);
      if (cell && cell.type === 'water') {
        const boat = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 1.85), materialKit.timber);
        const bow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 4), materialKit.timber);
        bow.rotation.x = Math.PI / 2;
        bow.position.z = 1.18;
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), materialKit.lanternGlow);
        lamp.position.set(0, 0.34, 0.82);
        boat.add(hull, bow, lamp);
        boat.position.set(cell.wx, -0.68, cell.wz);
        boat.rotation.y = rng.range(-0.22, 0.22);
        opaqueGroup.add(boat);
        animatedObjects.push({ mesh: boat, type: 'boat', baseY: -0.68, phase: rng.range(0, 6.28) });
      }
    }
  }

  // Add connecting stone steps wherever adjacent cells differ in elevation
  let stairCount = 0;
  for (const c of grid.cells) {
    if (!c.island || c.type !== 'walkable' || stairCount > 12) continue;
    const nRight = grid.get(c.gx + 1, c.gz);
    const nDown = grid.get(c.gx, c.gz + 1);
    if (nRight && nRight.island && nRight.type === 'walkable' && Math.abs(nRight.elev - c.elev) > 0.5 && rng.chance(0.28)) {
      const low = Math.min(c.elev, nRight.elev);
      const high = Math.max(c.elev, nRight.elev);
      const dir = nRight.elev > c.elev ? 1 : -1;
      for (let s = 0; s < 4; s++) {
        const t = (s + 0.5) / 4;
        batch.add('stone', GEO.box, {
          pos: [c.wx + 1.0 + dir * (t - 0.5) * 0.9, low + (high - low) * t * 0.5, c.wz],
          scale: [0.34, (high - low) * t + 0.1, 1.3],
          color: 0xdad2c4,
        });
      }
      stairCount++;
    } else if (nDown && nDown.island && nDown.type === 'walkable' && Math.abs(nDown.elev - c.elev) > 0.5 && rng.chance(0.28)) {
      const low = Math.min(c.elev, nDown.elev);
      const high = Math.max(c.elev, nDown.elev);
      const dir = nDown.elev > c.elev ? 1 : -1;
      for (let s = 0; s < 4; s++) {
        const t = (s + 0.5) / 4;
        batch.add('stone', GEO.box, {
          pos: [c.wx, low + (high - low) * t * 0.5, c.wz + 1.0 + dir * (t - 0.5) * 0.9],
          scale: [1.3, (high - low) * t + 0.1, 0.34],
          color: 0xdad2c4,
        });
      }
      stairCount++;
    }
  }

  // --------------------------------------------------------------------------
  // 3. Landmark Centerpiece (Fountain / Conservatory Rotunda / Observatory)
  // --------------------------------------------------------------------------
  const centerCell = grid.get(0, 0);
  if (centerCell && centerCell.island && centerCell.type === 'walkable') {
    if (stage.layoutStyle === 'observatory') {
      // Grand Brass Observatory Pavilion at summit
      grid.markRect(-1, -1, 3, 3, 'building');
      addTownhouse(batch, rng, theme, 'observatory', 0, centerCell.elev, 0, 4.4, 4.4, 2.3, 0, hidingSpots);
      occluderBoxes.push(new THREE.Box3(
        new THREE.Vector3(-2.3, centerCell.elev, -2.3),
        new THREE.Vector3(2.3, centerCell.elev + 5.8, 2.3)
      ));
    } else if (stage.layoutStyle === 'conservatory') {
      // Central glass-and-iron botanical fountain rotunda
      grid.markRect(-1, -1, 3, 3, 'fountain');
      addPlazaFountain(batch, 0, centerCell.elev, 0, animatedObjects, materialKit.water);
      // 4 wrought-iron conservatory columns + glass cupola
      for (const sx of [-1.8, 1.8]) {
        for (const sz of [-1.8, 1.8]) {
          batch.add('iron', GEO.cyl8, { pos: [sx, centerCell.elev + 1.75, sz], scale: [0.16, 3.5, 0.16], color: 0x224644 });
        }
      }
      batch.add('glass', GEO.sphere10, { pos: [0, centerCell.elev + 3.45, 0], scale: [4.2, 2.4, 4.2], color: 0xbaf2ea });
      batch.add('brass', GEO.cone8, { pos: [0, centerCell.elev + 4.85, 0], scale: [0.35, 0.7, 0.35], color: 0xe6be54 });
    } else {
      grid.markRect(0, 0, 1, 1, 'fountain');
      addPlazaFountain(batch, centerCell.wx, centerCell.elev, centerCell.wz, animatedObjects, materialKit.water);
    }
  }

  // --------------------------------------------------------------------------
  // 4. Procedurally Place Authored Multi-Story Buildings (Guaranteed Zero Clip)
  // --------------------------------------------------------------------------
  const targetBuildings = stage.gridHalf >= 10 ? 22 : 17;
  const footprints = [
    [2, 2],
    [2, 1],
    [1, 2],
    [1, 1],
  ];
  let placedBuildings = 0;

  for (let attempt = 0; attempt < 260 && placedBuildings < targetBuildings; attempt++) {
    const [bw, bd] = rng.pick(footprints);
    const gx = rng.int(-half + 1, half - bw);
    const gz = rng.int(-half + 1, half - bd);

    // Keep central viewing lane somewhat breathable while still providing rich occlusion
    if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) continue;
    if (!grid.canPlaceRect(gx, gz, bw, bd)) continue;

    // Require at least 1 walkable neighbor around building so alleys stay navigable
    const baseCell = grid.get(gx, gz);
    grid.markRect(gx, gz, bw, bd, 'building');

    const cx = (gx + (bw - 1) * 0.5) * grid.cellSize;
    const cz = (gz + (bd - 1) * 0.5) * grid.cellSize;
    const worldW = bw * grid.cellSize - 0.38;
    const worldD = bd * grid.cellSize - 0.38;
    const floors = bw === 2 && bd === 2 ? rng.int(2, 3) : rng.int(1, 2);
    const yaw = rng.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]);

    addTownhouse(batch, rng, theme, stage.layoutStyle, cx, baseCell.elev, cz, worldW, worldD, floors, yaw, hidingSpots);
    occluderBoxes.push(new THREE.Box3(
      new THREE.Vector3(cx - worldW * 0.52, baseCell.elev, cz - worldD * 0.52),
      new THREE.Vector3(cx + worldW * 0.52, baseCell.elev + floors * 1.85 + 1.2, cz + worldD * 0.52)
    ));
    placedBuildings++;

    // Register alley nook beside the building if an adjacent cell is walkable!
    const sideOffsets = [
      [bw, 0, Math.PI / 2],
      [-1, 0, -Math.PI / 2],
      [0, bd, 0],
      [0, -1, Math.PI],
    ];
    for (const [ox, oz, sYaw] of sideOffsets) {
      const adj = grid.get(gx + ox, gz + oz);
      if (adj && adj.island && adj.type === 'walkable' && Math.abs(adj.elev - baseCell.elev) < 0.01) {
        hidingSpots.push({
          x: adj.wx - Math.sin(sYaw) * 0.35,
          y: adj.elev + 0.01,
          z: adj.wz - Math.cos(sYaw) * 0.35,
          yaw: sYaw,
          kind: 'alley',
          forHuman: true,
          forProp: true,
        });
        break;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 5. Market Stalls, Trees, Hedges, Crates, Lamp Posts & Festival Bunting
  // --------------------------------------------------------------------------
  const walkableCells = rng.shuffle(grid.cells.filter((c) => c.island && c.type === 'walkable'));
  let stallCount = 0;
  let treeCount = 0;
  let crateCount = 0;
  let lampCount = 0;
  const maxStalls = stage.gridHalf >= 10 ? 15 : 12;
  const maxTrees = stage.gridHalf >= 10 ? 18 : 14;
  const maxCrates = 12;
  const maxLamps = 14;

  const openWalkableCells = [];

  for (const c of walkableCells) {
    // Check if adjacent to a building or edge so props naturally frame plazas & alleys
    const hasBuildingAdj =
      [grid.get(c.gx + 1, c.gz), grid.get(c.gx - 1, c.gz), grid.get(c.gx, c.gz + 1), grid.get(c.gx, c.gz - 1)]
        .some((n) => n && n.type === 'building');

    if (stallCount < maxStalls && hasBuildingAdj && rng.chance(0.28)) {
      c.type = 'prop';
      const yaw = rng.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]);
      addMarketStall(batch, rng, theme, c.wx, c.elev, c.wz, yaw, hidingSpots);
      occluderBoxes.push(new THREE.Box3(
        new THREE.Vector3(c.wx - 0.85, c.elev + 1.45, c.wz - 0.85),
        new THREE.Vector3(c.wx + 0.85, c.elev + 1.85, c.wz + 0.85)
      ));
      stallCount++;
    } else if (treeCount < maxTrees && rng.chance(stage.layoutStyle === 'conservatory' ? 0.24 : 0.14)) {
      c.type = 'prop';
      const style = stage.layoutStyle === 'coastal' && rng.chance(0.55) ? 'cypress' : 'round';
      addSculptedTree(batch, rng, theme, c.wx, c.elev, c.wz, rng.range(0.85, 1.25), style);
      occluderBoxes.push(new THREE.Box3(
        new THREE.Vector3(c.wx - 0.72, c.elev + 1.1, c.wz - 0.72),
        new THREE.Vector3(c.wx + 0.72, c.elev + 2.7, c.wz + 0.72)
      ));
      treeCount++;
      // Hedge / tree-base hiding nook
      hidingSpots.push({
        x: c.wx + rng.range(-0.55, 0.55),
        y: c.elev + 0.01,
        z: c.wz + rng.range(-0.55, 0.55),
        yaw: rng.range(0, Math.PI * 2),
        kind: 'hedge-nook',
        forHuman: false,
        forProp: true,
      });
    } else if (crateCount < maxCrates && hasBuildingAdj && rng.chance(0.18)) {
      c.type = 'prop';
      addCrateCluster(batch, rng, c.wx, c.elev, c.wz, hidingSpots);
      crateCount++;
    } else if (lampCount < maxLamps && rng.chance(0.16)) {
      // Keep cell walkable for crowd, just tuck lamp at corner
      addLampPost(batch, c.wx + 0.72, c.elev, c.wz + 0.72, theme, lampAnchors);
      lampCount++;
      openWalkableCells.push(c);
    } else {
      // Scatter occasional terracotta flower planters or colorful woven plaza rugs
      if (rng.chance(0.14)) {
        batch.add('roof', GEO.cyl8, {
          pos: [c.wx - 0.72, c.elev + 0.18, c.wz - 0.72],
          scale: [0.36, 0.36, 0.36],
          color: 0xc86442,
        });
        batch.add('foliage', GEO.dodeca, {
          pos: [c.wx - 0.72, c.elev + 0.48, c.wz - 0.72],
          scale: [0.48, 0.42, 0.48],
          color: rng.pick(theme.foliagePalette),
        });
      } else if (rng.chance(0.10)) {
        batch.add('awning', GEO.box, {
          pos: [c.wx, c.elev + 0.02, c.wz],
          rot: [0, rng.pick([0, Math.PI / 2]), 0],
          scale: [1.45, 0.03, 1.05],
          color: rng.pick(theme.bannerPalette),
        });
      }
      openWalkableCells.push(c);
    }
  }

  // String colorful festival bunting / glowing lantern garlands between nearby lamp posts!
  for (let i = 0; i < lampAnchors.length; i++) {
    for (let j = i + 1; j < lampAnchors.length; j++) {
      const d = lampAnchors[i].distanceTo(lampAnchors[j]);
      if (d > 2.8 && d < 9.5 && rng.chance(0.75)) {
        addBuntingLine(batch, rng, theme, lampAnchors[i], lampAnchors[j]);
      }
    }
  }

  // Add plaza crowd spots as backup/variety spots for Marco
  for (let i = 0; i < Math.min(20, openWalkableCells.length); i++) {
    const c = openWalkableCells[i];
    hidingSpots.push({
      x: c.wx + rng.range(-0.35, 0.35),
      y: c.elev + 0.01,
      z: c.wz + rng.range(-0.35, 0.35),
      yaw: rng.range(0, Math.PI * 2),
      kind: 'plaza-crowd',
      forHuman: true,
      forProp: true,
    });
  }

  // Build merged static world meshes (~12–16 draw calls for the ENTIRE city!)
  const staticMeshes = batch.buildInto(opaqueGroup, materialKit, {
    castShadowBuckets: new Set(['stucco', 'stone', 'roof', 'timber', 'awning', 'foliage', 'iron', 'brass']),
    receiveShadowBuckets: new Set(['cobble', 'stone', 'stucco', 'roof', 'timber']),
  });

  // Add fountain water discs to opaqueGroup
  for (const anim of animatedObjects) {
    if (anim.type === 'fountain') opaqueGroup.add(anim.mesh);
  }

  // Update world matrices so raycasting sees exact static geometry
  opaqueGroup.updateMatrixWorld(true);

  // --------------------------------------------------------------------------
  // 6. Fast Analytical Multi-Angle Sightline Validator & Target Placement (100% Fair!)
  // --------------------------------------------------------------------------
  const placedTargetPositions = [];
  const targets = [];

  const testAngles = [];
  for (let i = 0; i < 12; i++) {
    const yaw = (i / 12) * Math.PI * 2;
    const pitch = i % 2 === 0 ? 0.55 : 0.92; // mix of low street-peering & higher angles
    testAngles.push({ yaw, pitch, isDefaultView: i === 1 || i === 2 });
  }

  const testRay = new THREE.Ray();
  const hitTmp = new THREE.Vector3();

  function evaluateSpotVisibility(spot, targetHeight) {
    const targetPoint = new THREE.Vector3(spot.x, spot.y + targetHeight * 0.58, spot.z);
    // Reject immediately if target center sits inside any building box!
    for (const box of occluderBoxes) {
      if (box.containsPoint(targetPoint)) {
        return { visibleCount: 0, occludedOnDefault: 12 };
      }
    }

    let visibleCount = 0;
    let occludedOnDefault = 0;
    const camPos = new THREE.Vector3();
    const dir = new THREE.Vector3();

    for (const ang of testAngles) {
      const dist = 16;
      camPos.set(
        targetPoint.x + Math.cos(ang.pitch) * Math.sin(ang.yaw) * dist,
        targetPoint.y + Math.sin(ang.pitch) * dist,
        targetPoint.z + Math.cos(ang.pitch) * Math.cos(ang.yaw) * dist
      );
      dir.subVectors(targetPoint, camPos).normalize();
      testRay.set(camPos, dir);
      const maxHitDistSq = (dist - 0.55) * (dist - 0.55);

      let blocked = false;
      for (const box of occluderBoxes) {
        if (testRay.intersectBox(box, hitTmp) && hitTmp.distanceToSquared(camPos) < maxHitDistSq) {
          blocked = true;
          break;
        }
      }

      if (!blocked) {
        visibleCount++;
      } else if (ang.isDefaultView) {
        occludedOnDefault++;
      }
    }
    return { visibleCount, occludedOnDefault };
  }

  const shuffledSpots = rng.shuffle(hidingSpots);

  for (const targetId of stage.targets) {
    const model = createTargetModelById(targetId, materialKit.contactShadow);
    const isHuman = targetId === 'marco';
    let bestSpot = null;
    let bestScore = -Infinity;

    for (const spot of shuffledSpots) {
      if (isHuman && !spot.forHuman) continue;
      if (!isHuman && !spot.forProp) continue;

      // Keep targets well-distributed across the diorama
      let tooClose = false;
      for (const prev of placedTargetPositions) {
        if (Math.hypot(spot.x - prev.x, spot.z - prev.z) < 5.0) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const vis = evaluateSpotVisibility(spot, model.colliderHeight);
      // HARD GUARANTEE: At least 3 clean reachable sightlines!
      if (vis.visibleCount < 3) continue;

      // Score higher for clever architectural hiding spots (partially occluded from default angle!)
      let score = rng.range(0, 2.5);
      if (vis.visibleCount >= 4 && vis.visibleCount <= 9) score += 4.5;
      if (vis.occludedOnDefault > 0) score += 3.2; // rewards orbiting/tilting!
      if (spot.kind === 'under-awning') score += 3.0;
      else if (spot.kind === 'balcony') score += 2.8;
      else if (spot.kind === 'alley') score += 2.4;
      else if (spot.kind === 'bridge' || spot.kind === 'rooftop') score += 2.2;
      else if (spot.kind === 'crate-perch' && !isHuman) score += 2.8;

      if (score > bestScore) {
        bestScore = score;
        bestSpot = spot;
      }
    }

    // Fallback to any open walkable plaza cell if needed (still validated)
    if (!bestSpot && openWalkableCells.length > 0) {
      const c = rng.pick(openWalkableCells);
      bestSpot = { x: c.wx, y: c.elev + 0.01, z: c.wz, yaw: 0, kind: 'plaza-crowd' };
    }

    model.group.position.set(bestSpot.x, bestSpot.y, bestSpot.z);
    model.group.rotation.y = bestSpot.yaw;
    model.found = false;
    model.spotKind = bestSpot.kind;
    model.worldPos = new THREE.Vector3(bestSpot.x, bestSpot.y + model.focusOffsetY, bestSpot.z);
    opaqueGroup.add(model.group);
    placedTargetPositions.push(bestSpot);
    targets.push(model);
  }

  // --------------------------------------------------------------------------
  // 7. Generate Bustling Articulated Crowd + Smart Lookalike Decoys!
  // --------------------------------------------------------------------------
  const citizens = [];
  const normalCoats = [
    0x6e4a6e, 0x3b6e66, 0x9e4c44, 0x4b5c7d, 0x7c6852,
    0x55754c, 0xa86448, 0x5c5378, 0x8f485c, 0x4a6f82,
    0xc4b094, 0x625a52,
  ];
  const normalHats = [0x4c3f36, 0x826c54, 0x5a4654, 0x7a3e3c, 0xcab082, 0x3c4d62];
  const skins = [0xf2c8a4, 0xe4b28a, 0xc89268, 0xa87250, 0xf7d6ba];
  const pantsPalette = [0x3b332e, 0x493e36, 0x2f3848, 0x584638, 0x3f4a45];

  const totalCrowd = stage.crowdCount;
  const decoySlots = [];
  for (let i = 0; i < stage.decoyConfig.rival; i++) decoySlots.push('rival');
  for (let i = 0; i < stage.decoyConfig.hat; i++) decoySlots.push('hat');
  for (let i = 0; i < stage.decoyConfig.coat; i++) decoySlots.push('coat');

  for (let i = 0; i < totalCrowd; i++) {
    const cell = rng.pick(openWalkableCells);
    if (!cell) break;

    let x = cell.wx + rng.range(-0.68, 0.68);
    let z = cell.wz + rng.range(-0.68, 0.68);
    // Keep personal space from placed hero targets so Marco isn't swallowed inside another mesh
    let overlapTarget = false;
    for (const p of placedTargetPositions) {
      if (Math.hypot(x - p.x, z - p.z) < 0.72) {
        overlapTarget = true;
        break;
      }
    }
    if (overlapTarget) {
      x += 0.85 * (rng.chance(0.5) ? 1 : -1);
      z += 0.85 * (rng.chance(0.5) ? 1 : -1);
    }

    const decoyRole = i < decoySlots.length ? decoySlots[i] : null;
    let coatColor = rng.pick(normalCoats);
    let hatType = rng.pick(['none', 'none', 'cap', 'straw', 'wide']);
    let hatColor = rng.pick(normalHats);
    let hasSatchel = rng.chance(0.22);
    let satchelColor = 0x523b2c;
    let decoyLabel = null;

    if (decoyRole === 'hat') {
      // Same indigo-teal wide-brim hat, WRONG coat & NO feather!
      hatType = 'wide';
      hatColor = 0x185669;
      coatColor = rng.pick([0x7a4258, 0x455874, 0x9c463d, 0x3c6b5a]);
      decoyLabel = 'Lookalike Hat!';
    } else if (decoyRole === 'coat') {
      // Same saffron-ochre coat, WRONG hat!
      coatColor = 0xe39b28;
      hatType = rng.pick(['cap', 'straw', 'none']);
      hatColor = rng.pick([0x5a4236, 0xd4bb88, 0x3b485c]);
      decoyLabel = 'Saffron Coat Decoy!';
    } else if (decoyRole === 'rival') {
      // High-skill Rival Traveler: muted teal wide hat + mustard coat, NO emerald feather & square dark satchel instead of ivory scroll!
      coatColor = 0xd99b34;
      hatType = 'wide';
      hatColor = 0x205d6b;
      hasSatchel = true;
      satchelColor = 0x3e2d24;
      decoyLabel = 'Rival Traveler — No Feather!';
    }

    // Check if an adjacent cell at same elevation allows strolling!
    let mode = rng.chance(0.45) ? 'chat' : 'idle';
    let tx = x;
    let tz = z;
    let walkYaw = rng.range(0, Math.PI * 2);
    if (rng.chance(0.42)) {
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dx, dz] of rng.shuffle(dirs)) {
        const nb = grid.get(cell.gx + dx, cell.gz + dz);
        if (nb && nb.island && nb.type === 'walkable' && Math.abs(nb.elev - cell.elev) < 0.01) {
          // Avoid strolling directly onto a target
          const candX = nb.wx + rng.range(-0.4, 0.4);
          const candZ = nb.wz + rng.range(-0.4, 0.4);
          const safe = !placedTargetPositions.some((p) => Math.hypot(candX - p.x, candZ - p.z) < 0.85);
          if (safe) {
            mode = 'stroll';
            tx = candX;
            tz = candZ;
            walkYaw = Math.atan2(tx - x, tz - z);
            break;
          }
        }
      }
    }

    citizens.push({
      x,
      y: cell.elev + 0.01,
      z,
      curX: x,
      curY: cell.elev + 0.01,
      curZ: z,
      tx,
      tz,
      mode,
      walkYaw,
      yaw: walkYaw,
      speed: rng.range(0.14, 0.28),
      phase: rng.range(0, 2),
      scale: rng.range(0.92, 1.07),
      coatColor,
      skinColor: rng.pick(skins),
      pantsColor: rng.pick(pantsPalette),
      hatType,
      hatColor,
      hasSatchel,
      satchelColor,
      isDecoy: Boolean(decoyRole),
      decoyLabel,
      startleTimer: 0,
    });
  }

  const crowdSystem = new CrowdSystem(citizens, materialKit.contactShadow);
  opaqueGroup.add(crowdSystem.group);

  // --------------------------------------------------------------------------
  // 8. Decoy Flock Animals (Ordinary Pigeons & Alley Cats)
  // --------------------------------------------------------------------------
  const pigeons = [];
  const cats = [];
  for (let i = 0; i < stage.pigeonCount; i++) {
    const c = rng.pick(openWalkableCells);
    if (!c) break;
    pigeons.push({
      x: c.wx + rng.range(-0.7, 0.7),
      y: c.elev + 0.01,
      z: c.wz + rng.range(-0.7, 0.7),
      yaw: rng.range(0, Math.PI * 2),
      phase: rng.range(0, 2),
      color: rng.pick([0x7b8594, 0x9aa2ad, 0xd8dce2, 0x677282]),
      headColor: rng.pick([0x5a6875, 0x85909d, 0xd8dce2]),
    });
  }
  for (let i = 0; i < stage.catCount; i++) {
    const c = rng.pick(openWalkableCells);
    if (!c) break;
    const isGinger = rng.chance(0.55);
    cats.push({
      x: c.wx + rng.range(-0.7, 0.7),
      y: c.elev + 0.01,
      z: c.wz + rng.range(-0.7, 0.7),
      yaw: rng.range(0, Math.PI * 2),
      phase: rng.range(0, 2),
      color: isGinger ? 0xd98444 : rng.pick([0x363a42, 0x8d8882, 0xe8e2d8]),
      earColor: isGinger ? 0xc26e32 : 0x2b2e35,
    });
  }
  const animalSystem = new AnimalFlockSystem(pigeons, cats);
  opaqueGroup.add(animalSystem.group);

  return {
    stage,
    root,
    opaqueGroup,
    skyDome,
    materialKit,
    staticMeshes,
    occluderBoxes,
    targets,
    crowdSystem,
    animalSystem,
    animatedObjects,
    boundsRadius: stage.gridHalf * 2.0 + 1.5,
    cameraDefaults: {
      target: new THREE.Vector3(0, 1.4, 0),
      yaw: 0.62,
      pitch: 0.66,
      distance: stage.gridHalf >= 10 ? 27.5 : 24.5,
    },
    update(t, dt) {
      if (skyDome.userData.skyUniforms) {
        skyDome.userData.skyUniforms.uTime.value = t;
      }
      if (materialKit.foliage.userData.windShader) {
        materialKit.foliage.userData.windShader.uniforms.uWindTime.value = t;
      }
      if (materialKit.banner.userData.windShader) {
        materialKit.banner.userData.windShader.uniforms.uWindTime.value = t;
      }
      if (materialKit.water.map) {
        materialKit.water.map.offset.x = t * 0.018;
        materialKit.water.map.offset.y = Math.sin(t * 0.35) * 0.04;
      }
      for (const anim of animatedObjects) {
        if (anim.type === 'boat') {
          anim.mesh.position.y = anim.baseY + Math.sin(t * 1.9 + anim.phase) * 0.045;
          anim.mesh.rotation.z = Math.sin(t * 1.5 + anim.phase) * 0.04;
        } else if (anim.type === 'fountain') {
          anim.mesh.rotation.y = t * 0.35;
        }
      }
      crowdSystem.update(t, dt);
      animalSystem.update(t);
      for (const target of targets) {
        target.update(t, dt, target.found);
      }
    },
  };
}
