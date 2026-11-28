// Procedural PBR canvas texture library, RoomEnvironment IBL, shared material kits, and custom sky dome.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSeededRng } from './utils.js';

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function finalizeTexture(canvas, { srgb = true, repeat = 1, anisotropy = 4, clampEdge = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (repeat !== 1) tex.repeat.set(repeat, repeat);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextureLibrary(maxAnisotropy = 4) {
  const aniso = Math.min(4, maxAnisotropy || 4);
  const rng = createSeededRng(1337);
  const textures = {};

  // 1. Hand-laid cobblestone albedo & bump
  {
    const size = 256;
    const { canvas: cAlb, ctx: gAlb } = makeCanvas(size);
    const { canvas: cBmp, ctx: gBmp } = makeCanvas(size);
    gAlb.fillStyle = '#8b8378';
    gAlb.fillRect(0, 0, size, size);
    gBmp.fillStyle = '#242424';
    gBmp.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 8;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset + rng.range(-1.5, 1.5);
        const y = r * rh + rng.range(-1.2, 1.2);
        const w = cw - 4.2;
        const h = rh - 4.2;
        const v = Math.floor(rng.range(188, 232));
        const warm = Math.floor(rng.range(-8, 12));
        gAlb.fillStyle = `rgb(${v + warm}, ${v}, ${v - 8})`;
        gAlb.beginPath();
        gAlb.roundRect(x + 2, y + 2, w, h, 5);
        gAlb.fill();

        const bv = Math.floor(rng.range(175, 235));
        gBmp.fillStyle = `rgb(${bv},${bv},${bv})`;
        gBmp.beginPath();
        gBmp.roundRect(x + 2.5, y + 2.5, w - 1, h - 1, 5);
        gBmp.fill();
      }
    }
    // Fine grain speckles
    for (let i = 0; i < 650; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const a = rng.range(0.05, 0.14);
      gAlb.fillStyle = rng() > 0.5 ? `rgba(255,250,240,${a})` : `rgba(40,35,30,${a})`;
      gAlb.fillRect(x, y, 2, 2);
    }
    textures.cobbleMap = finalizeTexture(cAlb, { srgb: true, repeat: 6, anisotropy: aniso });
    textures.cobbleBump = finalizeTexture(cBmp, { srgb: false, repeat: 6, anisotropy: aniso });
  }

  // 2. Artisanal stucco plaster & stone masonry
  {
    const size = 256;
    const { canvas: cAlb, ctx: gAlb } = makeCanvas(size);
    const { canvas: cBmp, ctx: gBmp } = makeCanvas(size);
    gAlb.fillStyle = '#ece6dc';
    gAlb.fillRect(0, 0, size, size);
    gBmp.fillStyle = '#808080';
    gBmp.fillRect(0, 0, size, size);

    // Subtle horizontal stone ashlar courses
    for (let y = 0; y < size; y += 32) {
      gAlb.fillStyle = 'rgba(70,58,45,0.08)';
      gAlb.fillRect(0, y, size, 2);
      gBmp.fillStyle = 'rgba(30,30,30,0.4)';
      gBmp.fillRect(0, y, size, 2);
    }
    for (let i = 0; i < 1400; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = rng.range(2, 9);
      const light = rng() > 0.45;
      gAlb.fillStyle = light ? 'rgba(255,252,246,0.09)' : 'rgba(110,95,80,0.07)';
      gAlb.beginPath();
      gAlb.arc(x, y, r, 0, Math.PI * 2);
      gAlb.fill();

      gBmp.fillStyle = light ? 'rgba(210,210,210,0.12)' : 'rgba(65,65,65,0.12)';
      gBmp.beginPath();
      gBmp.arc(x, y, r * 0.7, 0, Math.PI * 2);
      gBmp.fill();
    }
    textures.stuccoMap = finalizeTexture(cAlb, { srgb: true, repeat: 2, anisotropy: aniso });
    textures.stuccoBump = finalizeTexture(cBmp, { srgb: false, repeat: 2, anisotropy: aniso });
  }

  // 3. Scalloped terracotta / slate barrel roof tiles
  {
    const size = 256;
    const { canvas: cAlb, ctx: gAlb } = makeCanvas(size);
    const { canvas: cBmp, ctx: gBmp } = makeCanvas(size);
    gAlb.fillStyle = '#d4d0cc';
    gAlb.fillRect(0, 0, size, size);
    gBmp.fillStyle = '#404040';
    gBmp.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 10;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const y = r * rh;
        const shade = Math.floor(rng.range(198, 245));
        const grad = gAlb.createLinearGradient(x, y, x + cw, y);
        grad.addColorStop(0, `rgb(${shade - 45},${shade - 45},${shade - 45})`);
        grad.addColorStop(0.45, `rgb(${shade},${shade},${shade})`);
        grad.addColorStop(1, `rgb(${shade - 55},${shade - 55},${shade - 55})`);
        gAlb.fillStyle = grad;
        gAlb.fillRect(x + 1, y + 1, cw - 2, rh - 2);

        gAlb.fillStyle = 'rgba(25,18,14,0.22)';
        gAlb.fillRect(x, y + rh - 3, cw, 3);

        const bGrad = gBmp.createLinearGradient(x, y, x + cw, y);
        bGrad.addColorStop(0, '#353535');
        bGrad.addColorStop(0.5, '#f0f0f0');
        bGrad.addColorStop(1, '#303030');
        gBmp.fillStyle = bGrad;
        gBmp.fillRect(x + 1, y + 2, cw - 2, rh - 4);
      }
    }
    textures.roofMap = finalizeTexture(cAlb, { srgb: true, repeat: 2, anisotropy: aniso });
    textures.roofBump = finalizeTexture(cBmp, { srgb: false, repeat: 2, anisotropy: aniso });
  }

  // 4. Weathered timber planks
  {
    const size = 256;
    const { canvas: cAlb, ctx: gAlb } = makeCanvas(size);
    const { canvas: cBmp, ctx: gBmp } = makeCanvas(size);
    gAlb.fillStyle = '#c8b8a4';
    gAlb.fillRect(0, 0, size, size);
    gBmp.fillStyle = '#909090';
    gBmp.fillRect(0, 0, size, size);

    const planks = 6;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const y = p * ph;
      const v = Math.floor(rng.range(180, 224));
      gAlb.fillStyle = `rgb(${v},${Math.floor(v * 0.94)},${Math.floor(v * 0.86)})`;
      gAlb.fillRect(0, y + 2, size, ph - 3);
      for (let s = 0; s < 14; s++) {
        const sy = y + 3 + rng() * (ph - 6);
        gAlb.fillStyle = rng() > 0.5 ? 'rgba(65,45,30,0.12)' : 'rgba(255,245,230,0.1)';
        gAlb.fillRect(0, sy, size, rng.range(1, 2.5));
        gBmp.fillStyle = 'rgba(180,180,180,0.22)';
        gBmp.fillRect(0, sy, size, 1.5);
      }
      gAlb.fillStyle = 'rgba(35,24,18,0.45)';
      gAlb.fillRect(0, y, size, 2);
      gBmp.fillStyle = '#1d1d1d';
      gBmp.fillRect(0, y, size, 2.5);
    }
    textures.timberMap = finalizeTexture(cAlb, { srgb: true, repeat: 2, anisotropy: aniso });
    textures.timberBump = finalizeTexture(cBmp, { srgb: false, repeat: 2, anisotropy: aniso });
  }

  // 5. Striped woven awning canvas (neutral white + tinted stripe so material.color or vertex colors style it cleanly)
  {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);
    ctx.fillStyle = '#f6efe2';
    ctx.fillRect(0, 0, size, size);
    const stripes = 8;
    const sw = size / stripes;
    for (let i = 0; i < stripes; i += 2) {
      ctx.fillStyle = '#9ea6ae';
      ctx.fillRect(i * sw, 0, sw, size);
    }
    // Fine linen weave
    for (let y = 0; y < size; y += 4) {
      ctx.fillStyle = 'rgba(0,0,0,0.035)';
      ctx.fillRect(0, y, size, 1);
    }
    // Decorative scalloped trim line at bottom edge
    ctx.fillStyle = 'rgba(35,30,25,0.18)';
    ctx.fillRect(0, size - 14, size, 4);
    textures.awningMap = finalizeTexture(canvas, { srgb: true, repeat: 1, anisotropy: aniso });
  }

  // 6. Stylized painterly foliage canopy texture
  {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);
    ctx.fillStyle = '#d8dfd2';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = rng.range(6, 16);
      const ry = rng.range(4, 11);
      const angle = rng() * Math.PI;
      const lum = Math.floor(rng.range(165, 250));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = `rgb(${lum - 10},${lum},${lum - 14})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    textures.foliageMap = finalizeTexture(canvas, { srgb: true, repeat: 2, anisotropy: aniso });
  }

  // 7. Shimmering stylized water caustics
  {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);
    ctx.fillStyle = '#7ea6b8';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 95; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = rng.range(10, 34);
      const ry = rng.range(3, 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rng.range(-0.2, 0.2), 0, Math.PI * 2);
      ctx.stroke();
    }
    textures.waterMap = finalizeTexture(canvas, { srgb: true, repeat: 5, anisotropy: aniso });
  }

  // 8. Soft radial contact shadow disc
  {
    const size = 128;
    const { canvas, ctx } = makeCanvas(size);
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(14, 16, 24, 0.62)');
    grad.addColorStop(0.55, 'rgba(14, 16, 24, 0.30)');
    grad.addColorStop(1, 'rgba(14, 16, 24, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    textures.contactShadow = finalizeTexture(canvas, { srgb: false, clampEdge: true, anisotropy: 1 });
  }

  return textures;
}

export function initEnvironmentIBL(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.72;
  pmrem.dispose();
  return envTex;
}

export function applyWindSwayShader(material, swayAmp = 0.06, speed = 1.6) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = { value: 0 };
    shader.uniforms.uWindAmp = { value: swayAmp };
    shader.uniforms.uWindSpeed = { value: speed };
    material.userData.windShader = shader;
    shader.vertexShader =
      'uniform float uWindTime;\nuniform float uWindAmp;\nuniform float uWindSpeed;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float wPhase = position.x * 0.45 + position.z * 0.45;
         float wMask = clamp((position.y - 0.5) * 0.22, 0.0, 1.5);
         transformed.x += sin(uWindTime * uWindSpeed + wPhase) * uWindAmp * wMask;
         transformed.z += cos(uWindTime * (uWindSpeed * 0.77) + wPhase * 1.3) * uWindAmp * 0.65 * wMask;`
      );
  };
  material.customProgramCacheKey = () => `wind-sway-${swayAmp.toFixed(2)}-${speed.toFixed(2)}`;
  return material;
}

export function createLevelMaterialKit(theme, texLib) {
  const kit = {};

  kit.cobble = new THREE.MeshStandardMaterial({
    color: theme.cobbleColor,
    map: texLib.cobbleMap,
    bumpMap: texLib.cobbleBump,
    bumpScale: 0.06,
    roughness: 0.86,
    metalness: 0.04,
    vertexColors: true,
    envMapIntensity: 0.55,
  });

  kit.stone = new THREE.MeshStandardMaterial({
    color: theme.stoneColor,
    map: texLib.stuccoMap,
    bumpMap: texLib.stuccoBump,
    bumpScale: 0.05,
    roughness: 0.84,
    metalness: 0.04,
    vertexColors: true,
    envMapIntensity: 0.5,
  });

  kit.stucco = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texLib.stuccoMap,
    bumpMap: texLib.stuccoBump,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.02,
    vertexColors: true,
    envMapIntensity: 0.55,
  });

  kit.roof = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texLib.roofMap,
    bumpMap: texLib.roofBump,
    bumpScale: 0.075,
    roughness: 0.76,
    metalness: 0.06,
    vertexColors: true,
    envMapIntensity: 0.65,
  });

  kit.timber = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texLib.timberMap,
    bumpMap: texLib.timberBump,
    bumpScale: 0.05,
    roughness: 0.78,
    metalness: 0.05,
    vertexColors: true,
    envMapIntensity: 0.55,
  });

  kit.awning = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texLib.awningMap,
    roughness: 0.88,
    metalness: 0.0,
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 0.45,
  });

  kit.foliage = applyWindSwayShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texLib.foliageMap,
      roughness: 0.82,
      metalness: 0.02,
      vertexColors: true,
      envMapIntensity: 0.5,
    }),
    0.045,
    1.55
  );

  kit.iron = new THREE.MeshStandardMaterial({
    color: theme.ironColor || 0x262d38,
    roughness: 0.46,
    metalness: 0.78,
    vertexColors: true,
    envMapIntensity: 1.0,
  });

  kit.brass = new THREE.MeshStandardMaterial({
    color: 0xdcb252,
    roughness: 0.3,
    metalness: 0.88,
    vertexColors: true,
    envMapIntensity: 1.2,
  });

  kit.glass = new THREE.MeshPhysicalMaterial({
    color: theme.glassColor || 0xaadcf0,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: theme.glassOpacity ?? 0.36,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.35,
    depthWrite: false,
  });

  kit.windowLit = new THREE.MeshStandardMaterial({
    color: theme.windowBase || 0x283649,
    emissive: new THREE.Color(theme.windowEmissive || 0xffc470),
    emissiveIntensity: theme.windowEmissiveIntensity ?? 0.55,
    roughness: 0.25,
    metalness: 0.15,
    vertexColors: true,
  });

  kit.lanternGlow = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: new THREE.Color(theme.lanternEmissive || 0xffb84d),
    emissiveIntensity: theme.lanternIntensity ?? 1.65,
    roughness: 0.3,
    metalness: 0.0,
    vertexColors: true,
  });

  kit.banner = applyWindSwayShader(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.0,
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 0.45,
    }),
    0.07,
    2.1
  );

  kit.water = new THREE.MeshPhysicalMaterial({
    color: theme.waterColor || 0x227292,
    map: texLib.waterMap,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 0.88,
    envMapIntensity: 1.25,
  });

  kit.contactShadow = new THREE.MeshBasicMaterial({
    map: texLib.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  return kit;
}

export function createSkyDome(theme) {
  const uniforms = {
    uTop: { value: new THREE.Color(theme.skyTop) },
    uMid: { value: new THREE.Color(theme.skyMid || theme.skyHorizon) },
    uHorizon: { value: new THREE.Color(theme.skyHorizon) },
    uSunColor: { value: new THREE.Color(theme.sunColor) },
    uSunDir: { value: new THREE.Vector3(...theme.sunDir).normalize() },
    uStarStrength: { value: theme.starStrength || 0.0 },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop, uMid, uHorizon, uSunColor, uSunDir;
      uniform float uStarStrength, uTime;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vDir + vec3(1e-5));
        float h = clamp(dir.y, -0.25, 1.0);
        float upper = clamp(h, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, upper));
        col = mix(col, uTop, pow(max(0.0001, upper), 0.72));
        // Soft mist beneath horizon
        col = mix(col, uHorizon * 0.78, smoothstep(0.0, -0.22, h));

        float sDot = clamp(dot(dir, normalize(uSunDir + vec3(1e-5))), 0.0, 1.0);
        float disc = pow(max(0.0001, sDot), 640.0) * 1.15;
        float halo = pow(max(0.0001, sDot), 9.0) * 0.28;
        col += uSunColor * (disc + halo);

        if (uStarStrength > 0.01 && dir.y > 0.06) {
          vec3 grid = floor(dir * 160.0);
          float hVal = hash31(grid);
          if (hVal > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + hVal * 120.0);
            float elev = smoothstep(0.06, 0.32, dir.y);
            col += vec3(0.88, 0.94, 1.0) * uStarStrength * twinkle * elev * 1.15;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.userData.skyUniforms = uniforms;
  return mesh;
}
