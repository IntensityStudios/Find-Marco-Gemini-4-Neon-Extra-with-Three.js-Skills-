// Procedural 3D models: StaticBatchBuilder, 5 original hero targets, articulated InstancedMesh crowd & decoys,
// flock animals, and live offscreen 3D portrait snapshot generator.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _tmpColor = new THREE.Color();

// ============================================================================
// Static Geometry Batch Builder (merges architectural geometry by material role)
// ============================================================================
export class StaticBatchBuilder {
  constructor() {
    this.buckets = new Map();
  }

  add(bucketName, rawGeo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], color = 0xffffff, aoBottom = 0.0 } = {}) {
    let geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
    // Apply transform
    _tmpEuler.set(rot[0], rot[1], rot[2], 'YXZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpPos.set(pos[0], pos[1], pos[2]);
    _tmpScale.set(scale[0], scale[1], scale[2]);
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    geo.applyMatrix4(_tmpMat);

    // Ensure consistent attributes (position, normal, uv, color)
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const posAttr = geo.attributes.position;
    if (!geo.attributes.uv) {
      const uvs = new Float32Array(posAttr.count * 2);
      for (let i = 0; i < posAttr.count; i++) {
        uvs[i * 2] = (posAttr.getX(i) + posAttr.getZ(i)) * 0.25;
        uvs[i * 2 + 1] = posAttr.getY(i) * 0.25;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }

    // Bake vertex color + optional bottom AO darkening
    _tmpColor.set(color);
    const colors = new Float32Array(posAttr.count * 3);
    let minY = Infinity;
    let maxY = -Infinity;
    if (aoBottom > 0) {
      for (let i = 0; i < posAttr.count; i++) {
        const y = posAttr.getY(i);
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const spanY = Math.max(0.001, maxY - minY);
    for (let i = 0; i < posAttr.count; i++) {
      let shade = 1.0;
      if (aoBottom > 0) {
        const t = (posAttr.getY(i) - minY) / spanY;
        shade = 1.0 - aoBottom * (1.0 - Math.min(1, t * 1.4));
      }
      colors[i * 3] = _tmpColor.r * shade;
      colors[i * 3 + 1] = _tmpColor.g * shade;
      colors[i * 3 + 2] = _tmpColor.b * shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Drop any stray attributes not in the standard 4
    for (const key of Object.keys(geo.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
        geo.deleteAttribute(key);
      }
    }

    if (!this.buckets.has(bucketName)) this.buckets.set(bucketName, []);
    this.buckets.get(bucketName).push(geo);
  }

  buildInto(parentGroup, materialKit, { castShadowBuckets = new Set(), receiveShadowBuckets = new Set() } = {}) {
    const meshes = [];
    for (const [name, geos] of this.buckets.entries()) {
      if (!geos.length || !materialKit[name]) continue;
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, materialKit[name]);
      mesh.name = `static_${name}`;
      mesh.castShadow = castShadowBuckets.has(name);
      mesh.receiveShadow = receiveShadowBuckets.has(name);
      parentGroup.add(mesh);
      meshes.push(mesh);
    }
    this.buckets.clear();
    return meshes;
  }
}

// ============================================================================
// Shared Character / Relic Materials Helper
// ============================================================================
function stdMat(color, roughness = 0.72, metalness = 0.05, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 0.75,
    ...extra,
  });
}

// ============================================================================
// 1. MARCO THE CARTOGRAPHER (100% Original Non-Infringing Hero Design)
//    - Wide-brimmed Indigo-Teal Sun Hat + Saffron Band + Tall Emerald Feather
//    - Saffron-Ochre Double-Breasted Travel Coat + Navy Lapels + Brass Compass Clasp
//    - Diagonal Rolled Ivory Parchment Map Scroll on Back w/ Brass Caps & Wax Seal
//    - Holds tiny open field notebook & periodically sketches/glances around
// ============================================================================
export function buildMarcoModel(contactShadowMat) {
  const root = new THREE.Group();
  root.name = 'target_marco';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const mIndigoHat = stdMat(0x165366, 0.78, 0.04);
  const mSaffronCoat = stdMat(0xe89f26, 0.74, 0.04);
  const mNavyTrim = stdMat(0x1b2b48, 0.76, 0.06);
  const mEmeraldFeather = new THREE.MeshPhysicalMaterial({
    color: 0x1fd482,
    emissive: new THREE.Color(0x093a24),
    emissiveIntensity: 0.35,
    roughness: 0.36,
    metalness: 0.05,
    clearcoat: 0.55,
    envMapIntensity: 0.9,
  });
  const mBrass = stdMat(0xe2b84a, 0.28, 0.88, { envMapIntensity: 1.25 });
  const mParchment = stdMat(0xf5ebd2, 0.84, 0.02);
  const mWaxCrimson = stdMat(0xb83232, 0.48, 0.08);
  const mSkin = stdMat(0xf0c29e, 0.74, 0.02);
  const mHair = stdMat(0x4b2a1c, 0.82, 0.04);
  const mPants = stdMat(0x5c3e2b, 0.84, 0.02);
  const mBoots = stdMat(0x2d1e17, 0.62, 0.08);
  const mDarkEye = stdMat(0x1a1e26, 0.25, 0.1);
  const mAscot = stdMat(0xf7f1e3, 0.82, 0.0);

  // Contact shadow disc
  if (contactShadowMat) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    root.add(sh);
  }

  // Legs & Explorer Boots
  const legGeo = new THREE.CylinderGeometry(0.068, 0.058, 0.32, 10);
  const bootGeo = new THREE.BoxGeometry(0.11, 0.11, 0.17);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.095, 0.32, 0);
  const lLegMesh = new THREE.Mesh(legGeo, mPants);
  lLegMesh.position.y = -0.14;
  lLegMesh.castShadow = true;
  const lBoot = new THREE.Mesh(bootGeo, mBoots);
  lBoot.position.set(0, -0.27, 0.025);
  lBoot.castShadow = true;
  leftLeg.add(lLegMesh, lBoot);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.095, 0.32, 0);
  const rLegMesh = new THREE.Mesh(legGeo, mPants);
  rLegMesh.position.y = -0.14;
  rLegMesh.castShadow = true;
  const rBoot = new THREE.Mesh(bootGeo, mBoots);
  rBoot.position.set(0, -0.27, 0.025);
  rBoot.castShadow = true;
  rightLeg.add(rLegMesh, rBoot);
  bodyPivot.add(rightLeg);

  // Tailored Saffron-Ochre Travel Coat (Lathe silhouette with flared coat skirt)
  const coatPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.205, 0.16),
    new THREE.Vector2(0.175, 0.34),
    new THREE.Vector2(0.19, 0.44),
    new THREE.Vector2(0.125, 0.49),
    new THREE.Vector2(0.0, 0.49),
  ];
  const coatMesh = new THREE.Mesh(new THREE.LatheGeometry(coatPoints, 14), mSaffronCoat);
  coatMesh.position.y = 0.25;
  coatMesh.castShadow = true;
  coatMesh.receiveShadow = true;
  bodyPivot.add(coatMesh);

  // Sculpted Navy Capelet Collar & Double-Breasted Lapels
  const capelet = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.225, 0.13, 12), mNavyTrim);
  capelet.position.y = 0.65;
  capelet.castShadow = true;
  bodyPivot.add(capelet);

  const ascot = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.12, 8), mAscot);
  ascot.rotation.x = Math.PI;
  ascot.position.set(0, 0.66, 0.155);
  bodyPivot.add(ascot);

  // Belt + Brass Compass Buckle + Double-Breasted Brass Buttons
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.188, 0.055, 14), mBoots);
  belt.position.y = 0.47;
  bodyPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.024, 10), mBrass);
  buckle.rotation.x = Math.PI / 2;
  buckle.position.set(0, 0.47, 0.185);
  bodyPivot.add(buckle);

  const btnGeo = new THREE.SphereGeometry(0.017, 6, 6);
  for (const bx of [-0.048, 0.048]) {
    for (const by of [0.54, 0.60]) {
      const btn = new THREE.Mesh(btnGeo, mBrass);
      btn.position.set(bx, by, 0.175);
      bodyPivot.add(btn);
    }
  }

  // Diagonal Rolled Parchment Map Scroll strapped on Back (signature rear silhouette!)
  const scrollGroup = new THREE.Group();
  scrollGroup.position.set(0.0, 0.56, -0.205);
  scrollGroup.rotation.z = -0.56;
  const scrollBody = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.48, 12), mParchment);
  scrollBody.castShadow = true;
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 12), mBrass);
  capTop.position.y = 0.24;
  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.045, 12), mBrass);
  capBot.position.y = -0.24;
  const waxBand = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.061, 0.048, 12), mWaxCrimson);
  scrollGroup.add(scrollBody, capTop, capBot, waxBand);
  bodyPivot.add(scrollGroup);

  // Arms (left holds open field notebook, right waves/sketches)
  const sleeveGeo = new THREE.CylinderGeometry(0.056, 0.046, 0.27, 10);
  const handGeo = new THREE.SphereGeometry(0.044, 8, 8);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.215, 0.67, 0.01);
  const lSleeve = new THREE.Mesh(sleeveGeo, mSaffronCoat);
  lSleeve.position.y = -0.12;
  lSleeve.castShadow = true;
  const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), mNavyTrim);
  lCuff.position.y = -0.24;
  const lHand = new THREE.Mesh(handGeo, mSkin);
  lHand.position.y = -0.275;
  // Tiny open leather field notebook in left hand
  const notebook = new THREE.Group();
  notebook.position.set(0.04, -0.28, 0.08);
  notebook.rotation.set(0.55, 0.2, -0.15);
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.10), mNavyTrim);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.022, 0.088), mParchment);
  pages.position.y = 0.006;
  notebook.add(cover, pages);
  leftArm.add(lSleeve, lCuff, lHand, notebook);
  leftArm.rotation.set(-0.55, 0, 0.14);
  bodyPivot.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.215, 0.67, 0.01);
  const rSleeve = new THREE.Mesh(sleeveGeo, mSaffronCoat);
  rSleeve.position.y = -0.12;
  rSleeve.castShadow = true;
  const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), mNavyTrim);
  rCuff.position.y = -0.24;
  const rHand = new THREE.Mesh(handGeo, mSkin);
  rHand.position.y = -0.275;
  rightArm.add(rSleeve, rCuff, rHand);
  rightArm.rotation.set(-0.25, 0, -0.15);
  bodyPivot.add(rightArm);

  // Sculpted Head + Wide-Brimmed Indigo Explorer Hat + Tall Emerald Feather
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.77, 0);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), mSkin);
  head.position.y = 0.11;
  head.castShadow = true;
  headPivot.add(head);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair);
  hairBack.position.set(0, 0.125, -0.025);
  headPivot.add(hairBack);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), mSkin);
  nose.position.set(0, 0.105, 0.142);
  headPivot.add(nose);

  const eyeGeo = new THREE.SphereGeometry(0.017, 8, 8);
  const lEye = new THREE.Mesh(eyeGeo, mDarkEye);
  lEye.position.set(-0.048, 0.128, 0.132);
  const rEye = new THREE.Mesh(eyeGeo, mDarkEye);
  rEye.position.set(0.048, 0.128, 0.132);
  headPivot.add(lEye, rEye);

  // Signature Wide-Brimmed Indigo-Teal Sun Hat
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.215, 0);
  hatGroup.rotation.x = -0.08;
  headPivot.add(hatGroup);

  const brimPoints = [
    new THREE.Vector2(0.12, 0.0),
    new THREE.Vector2(0.24, -0.012),
    new THREE.Vector2(0.31, 0.014),
    new THREE.Vector2(0.315, 0.032),
    new THREE.Vector2(0.23, 0.012),
    new THREE.Vector2(0.12, 0.025),
  ];
  const brim = new THREE.Mesh(new THREE.LatheGeometry(brimPoints, 20), mIndigoHat);
  brim.castShadow = true;
  hatGroup.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.148, 0.145, 16), mIndigoHat);
  crown.position.y = 0.085;
  crown.castShadow = true;
  hatGroup.add(crown);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.144, 0.151, 0.042, 16), mSaffronCoat);
  hatBand.position.y = 0.042;
  hatGroup.add(hatBand);

  const hatPin = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), mBrass);
  hatPin.position.set(0.148, 0.048, 0.03);
  hatGroup.add(hatPin);

  // Signature Tall Curved Emerald-Jade Feather (instantly identifies real Marco!)
  const featherGroup = new THREE.Group();
  featherGroup.position.set(0.145, 0.06, 0.02);
  featherGroup.rotation.set(-0.18, 0.25, -0.34);
  const featherShape = new THREE.Shape();
  featherShape.moveTo(0, 0);
  featherShape.quadraticCurveTo(0.055, 0.13, 0.02, 0.29);
  featherShape.quadraticCurveTo(-0.045, 0.16, 0, 0);
  const featherGeo = new THREE.ExtrudeGeometry(featherShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  featherGeo.translate(0, 0, -0.008);
  const featherMesh = new THREE.Mesh(featherGeo, mEmeraldFeather);
  featherMesh.castShadow = true;
  featherGroup.add(featherMesh);
  hatGroup.add(featherGroup);

  let celebrating = 0;
  return {
    id: 'marco',
    name: 'Marco',
    role: 'The Cartographer',
    traits: ['Indigo wide-brim hat + tall emerald feather', 'Saffron coat with navy lapels', 'Ivory parchment map scroll on back'],
    badgeColor: '#20d982',
    points: 1000,
    isPrimary: true,
    group: root,
    colliderRadius: 0.48,
    colliderHeight: 1.28,
    focusOffsetY: 0.66,
    portraitCam: { pos: [0.42, 0.88, 1.52], lookAt: [0, 0.72, 0] },
    celebrate() {
      celebrating = 2.4;
    },
    update(t, dt, found) {
      if (celebrating > 0) {
        celebrating = Math.max(0, celebrating - dt);
        const hop = Math.abs(Math.sin(t * 9.5)) * 0.22 * Math.min(1, celebrating);
        bodyPivot.position.y = hop;
        rightArm.rotation.z = -2.35 + Math.sin(t * 14) * 0.35;
        rightArm.rotation.x = -0.25;
        hatGroup.rotation.z = Math.sin(t * 10) * 0.14;
        headPivot.rotation.y = Math.sin(t * 6) * 0.25;
      } else if (found) {
        bodyPivot.position.y = Math.sin(t * 3.0) * 0.025;
        rightArm.rotation.z = -2.1 + Math.sin(t * 5.2) * 0.22;
        rightArm.rotation.x = -0.15;
        headPivot.rotation.y = Math.sin(t * 2.1) * 0.28;
        hatGroup.rotation.z = 0;
      } else {
        // Subtle cartographer idle: glances down at sketchbook, peeks left & right
        const cycle = (t * 0.42) % 1;
        const lookDown = cycle < 0.45 ? Math.sin((cycle / 0.45) * Math.PI) * 0.24 : 0;
        headPivot.rotation.x = lookDown;
        headPivot.rotation.y = Math.sin(t * 1.15) * 0.42;
        leftArm.rotation.x = -0.58 - lookDown * 0.45;
        rightArm.rotation.x = -0.35 + Math.sin(t * 4.5) * 0.14 * (lookDown > 0.05 ? 1 : 0.2);
        rightArm.rotation.z = -0.18;
        bodyPivot.position.y = Math.sin(t * 2.2) * 0.012;
        featherGroup.rotation.z = -0.34 + Math.sin(t * 3.2) * 0.06;
      }
    },
  };
}

// ============================================================================
// 2. PIP THE CLOCKWORK FOX (Copper & Ivory Automaton Pet w/ Spinning Brass Key)
// ============================================================================
export function buildPipModel(contactShadowMat) {
  const root = new THREE.Group();
  root.name = 'target_pip';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const mCopper = stdMat(0xc76832, 0.36, 0.72, { envMapIntensity: 1.1 });
  const mIvory = stdMat(0xf5ede0, 0.42, 0.06);
  const mBrass = stdMat(0xe7be52, 0.25, 0.9, { envMapIntensity: 1.25 });
  const mTealEye = stdMat(0x14262b, 0.15, 0.1, {
    emissive: new THREE.Color(0x28f0d8),
    emissiveIntensity: 1.85,
  });
  const mTealTrim = stdMat(0x1a707a, 0.52, 0.25);

  if (contactShadowMat) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    root.add(sh);
  }

  // Seated automaton body
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.28, 10), mCopper);
  torso.position.y = 0.18;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), mIvory);
  chest.scale.set(0.9, 1.08, 0.7);
  chest.position.set(0, 0.19, 0.07);
  bodyPivot.add(chest);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.022, 8, 16), mTealTrim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.305;
  bodyPivot.add(collar);

  // Paws
  const pawGeo = new THREE.CylinderGeometry(0.036, 0.04, 0.14, 8);
  for (const px of [-0.072, 0.072]) {
    const paw = new THREE.Mesh(pawGeo, mIvory);
    paw.position.set(px, 0.07, 0.09);
    paw.castShadow = true;
    bodyPivot.add(paw);
  }

  // Articulated Head with tall copper/teal fox ears and turquoise optics
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.36, 0.02);
  bodyPivot.add(headPivot);

  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.125, 0), mCopper);
  skull.scale.set(1.06, 0.92, 1.05);
  skull.castShadow = true;
  headPivot.add(skull);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 8), mIvory);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.02, 0.14);
  headPivot.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), mBrass);
  nose.position.set(0, -0.015, 0.21);
  headPivot.add(nose);

  const earGeo = new THREE.ConeGeometry(0.052, 0.16, 6);
  const earInnerGeo = new THREE.ConeGeometry(0.032, 0.11, 6);
  for (const ex of [-0.082, 0.082]) {
    const ear = new THREE.Mesh(earGeo, mCopper);
    ear.position.set(ex, 0.135, -0.01);
    ear.rotation.z = ex < 0 ? 0.24 : -0.24;
    ear.castShadow = true;
    const earIn = new THREE.Mesh(earInnerGeo, mTealTrim);
    earIn.position.set(ex * 0.98, 0.125, 0.018);
    earIn.rotation.z = ear.rotation.z;
    headPivot.add(ear, earIn);
  }

  const eyeGeo = new THREE.SphereGeometry(0.024, 8, 8);
  for (const ex of [-0.052, 0.052]) {
    const eye = new THREE.Mesh(eyeGeo, mTealEye);
    eye.position.set(ex, 0.025, 0.102);
    headPivot.add(eye);
  }

  // Curled Bushy Fox Tail with Ivory Tip
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.10, -0.14);
  const tailBase = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.26, 8), mCopper);
  tailBase.rotation.x = -0.85;
  tailBase.position.set(0.05, 0.09, -0.07);
  tailBase.castShadow = true;
  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 8), mIvory);
  tailTip.rotation.x = -0.5;
  tailTip.position.set(0.09, 0.19, -0.15);
  tailPivot.add(tailBase, tailTip);
  bodyPivot.add(tailPivot);

  // Signature Rotating Brass Wind-Up Key on Back!
  const keyPivot = new THREE.Group();
  keyPivot.position.set(0, 0.24, -0.13);
  keyPivot.rotation.x = -0.25;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), mBrass);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.05;
  const loopL = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.015, 8, 14), mBrass);
  loopL.position.set(-0.055, 0, -0.11);
  const loopR = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.015, 8, 14), mBrass);
  loopR.position.set(0.055, 0, -0.11);
  keyPivot.add(shaft, loopL, loopR);
  bodyPivot.add(keyPivot);

  let celebrating = 0;
  return {
    id: 'pip',
    name: 'Pip',
    role: 'Clockwork Fox',
    traits: ['Copper-and-ivory mechanical fox', 'Glowing turquoise eyes', 'Spinning brass wind-up key on back'],
    badgeColor: '#28f0d8',
    points: 600,
    isPrimary: false,
    group: root,
    colliderRadius: 0.42,
    colliderHeight: 0.72,
    focusOffsetY: 0.34,
    portraitCam: { pos: [0.65, 0.56, 0.92], lookAt: [0, 0.30, 0] },
    celebrate() {
      celebrating = 2.0;
    },
    update(t, dt, found) {
      const keySpeed = celebrating > 0 ? 11.0 : found ? 4.5 : 2.2;
      keyPivot.rotation.z = t * keySpeed;
      tailPivot.rotation.y = Math.sin(t * 3.8) * 0.25;
      headPivot.rotation.z = Math.sin(t * 1.9) * 0.12;
      headPivot.rotation.y = Math.sin(t * 1.3) * 0.28;
      if (celebrating > 0) {
        celebrating = Math.max(0, celebrating - dt);
        bodyPivot.position.y = Math.abs(Math.sin(t * 10)) * 0.18 * Math.min(1, celebrating);
        bodyPivot.rotation.y += dt * 7.5;
      } else {
        bodyPivot.position.y = 0;
        if (found) bodyPivot.rotation.y = Math.sin(t * 2.2) * 0.35;
      }
    },
  };
}

// ============================================================================
// 3. THE BRASS ASTROLABE (Nested Spinning Armillary Rings + Celadon Crystal Core)
// ============================================================================
export function buildAstrolabeModel(contactShadowMat) {
  const root = new THREE.Group();
  root.name = 'target_astrolabe';
  const pivot = new THREE.Group();
  root.add(pivot);

  const mWalnut = stdMat(0x4a2f1e, 0.72, 0.06);
  const mBrass = stdMat(0xebc254, 0.22, 0.92, { envMapIntensity: 1.35 });
  const mCrystal = stdMat(0x163830, 0.12, 0.1, {
    emissive: new THREE.Color(0x44f2b8),
    emissiveIntensity: 1.95,
  });

  if (contactShadowMat) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    root.add(sh);
  }

  // Carved walnut tripod base
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.11, 10), mWalnut);
  hub.position.y = 0.22;
  pivot.add(hub);

  const legGeo = new THREE.CylinderGeometry(0.024, 0.018, 0.28, 8);
  const footGeo = new THREE.SphereGeometry(0.026, 8, 8);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(legGeo, mWalnut);
    leg.position.set(Math.cos(a) * 0.095, 0.12, Math.sin(a) * 0.095);
    leg.rotation.z = -Math.cos(a) * 0.42;
    leg.rotation.x = Math.sin(a) * 0.42;
    leg.castShadow = true;
    const foot = new THREE.Mesh(footGeo, mBrass);
    foot.position.set(Math.cos(a) * 0.155, 0.024, Math.sin(a) * 0.155);
    pivot.add(leg, foot);
  }

  // Nested counter-rotating brass armillary rings
  const sphereCenter = new THREE.Group();
  sphereCenter.position.y = 0.48;
  pivot.add(sphereCenter);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 10, 28), mBrass);
  outerRing.castShadow = true;
  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.018, 10, 24), mBrass);
  midRing.rotation.x = Math.PI / 3;
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 20), mBrass);
  innerRing.rotation.y = Math.PI / 2;
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 8), mBrass);
  finial.position.y = 0.245;

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), mCrystal);
  sphereCenter.add(outerRing, midRing, innerRing, finial, core);

  let celebrating = 0;
  return {
    id: 'astrolabe',
    name: 'Brass Astrolabe',
    shortName: 'Astrolabe',
    role: 'Navigational Relic',
    traits: ['Triple spinning golden armillary rings', 'Glowing celadon crystal core', 'Dark walnut tripod stand'],
    badgeColor: '#f0c44d',
    points: 550,
    isPrimary: false,
    group: root,
    colliderRadius: 0.42,
    colliderHeight: 0.82,
    focusOffsetY: 0.42,
    portraitCam: { pos: [0.55, 0.62, 0.96], lookAt: [0, 0.42, 0] },
    celebrate() {
      celebrating = 2.0;
    },
    update(t, dt) {
      const mult = celebrating > 0 ? 4.8 : 1.0;
      if (celebrating > 0) celebrating = Math.max(0, celebrating - dt);
      outerRing.rotation.y = t * 0.7 * mult;
      midRing.rotation.x = Math.PI / 3 + t * 1.15 * mult;
      midRing.rotation.z = t * 0.45 * mult;
      innerRing.rotation.y = t * -1.6 * mult;
      core.rotation.y = t * 1.8;
      core.position.y = Math.sin(t * 3.1) * 0.022;
      sphereCenter.position.y = 0.48 + (celebrating > 0 ? Math.sin(t * 8) * 0.06 : 0);
    },
  };
}

// ============================================================================
// 4. BRAMBLE THE COURIER PIGEON (Slate-Blue Bird + Teal Courier Saddlebag)
// ============================================================================
export function buildBrambleModel(contactShadowMat) {
  const root = new THREE.Group();
  root.name = 'target_bramble';
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const mSlate = stdMat(0x5d7694, 0.68, 0.08);
  const mNeck = new THREE.MeshPhysicalMaterial({
    color: 0x20887e,
    roughness: 0.34,
    metalness: 0.25,
    clearcoat: 0.6,
    envMapIntensity: 1.0,
  });
  const mIvory = stdMat(0xeef1f5, 0.76, 0.02);
  const mTealBag = stdMat(0x167888, 0.74, 0.05);
  const mSaffron = stdMat(0xf0b232, 0.72, 0.05);
  const mCoralFoot = stdMat(0xd96654, 0.65, 0.02);
  const mBrass = stdMat(0xe8bf52, 0.25, 0.9);
  const mBeak = stdMat(0x2c2f38, 0.5, 0.1);
  const mAmberEye = stdMat(0xf2a922, 0.2, 0.1, { emissive: new THREE.Color(0x663e00), emissiveIntensity: 0.5 });

  if (contactShadowMat) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.48), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    root.add(sh);
  }

  // Legs + Signature Brass Courier Leg Band
  const legGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.13, 6);
  for (const lx of [-0.048, 0.048]) {
    const leg = new THREE.Mesh(legGeo, mCoralFoot);
    leg.position.set(lx, 0.065, 0.01);
    bodyPivot.add(leg);
  }
  const legRing = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 8), mBrass);
  legRing.position.set(0.048, 0.06, 0.01);
  bodyPivot.add(legRing);

  // Plump body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), mSlate);
  torso.scale.set(0.92, 0.88, 1.32);
  torso.position.set(0, 0.21, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Tail feathers
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.18), mSlate);
  tail.position.set(0, 0.17, -0.21);
  tail.rotation.x = -0.22;
  bodyPivot.add(tail);

  // Articulated Wings with Ivory Bars
  const wingGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const leftWing = new THREE.Mesh(wingGeo, mSlate);
  leftWing.scale.set(0.32, 0.68, 1.15);
  leftWing.position.set(-0.12, 0.22, -0.02);
  const rightWing = leftWing.clone();
  rightWing.position.x = 0.12;
  const barGeo = new THREE.BoxGeometry(0.025, 0.042, 0.13);
  const lBar = new THREE.Mesh(barGeo, mIvory);
  lBar.position.set(-0.145, 0.215, -0.02);
  const rBar = lBar.clone();
  rBar.position.x = 0.145;
  bodyPivot.add(leftWing, rightWing, lBar, rBar);

  // Signature Teal Courier Saddlebag + Saffron Flap + Tiny Sealed Letter!
  const saddle = new THREE.Group();
  saddle.position.set(0, 0.255, -0.03);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.018, 6, 14), mTealBag);
  strap.rotation.y = Math.PI / 2;
  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.105, 0.115), mTealBag);
  pouchL.position.set(-0.14, -0.025, 0);
  const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.045, 0.12), mSaffron);
  flapL.position.set(-0.142, 0.022, 0);
  const pouchR = pouchL.clone();
  pouchR.position.x = 0.14;
  const flapR = flapL.clone();
  flapR.position.x = 0.142;
  const letter = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.085), mIvory);
  letter.position.set(0.145, 0.06, 0.01);
  letter.rotation.z = -0.25;
  saddle.add(strap, pouchL, flapL, pouchR, flapR, letter);
  bodyPivot.add(saddle);

  // Iridescent Neck & Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.30, 0.11);
  bodyPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.095, 0.11, 10), mNeck);
  neck.position.y = 0.02;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), mSlate);
  head.position.set(0, 0.095, 0.015);
  head.castShadow = true;
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.075, 6), mBeak);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.088, 0.10);
  const eyeGeo = new THREE.SphereGeometry(0.016, 6, 6);
  const lEye = new THREE.Mesh(eyeGeo, mAmberEye);
  lEye.position.set(-0.058, 0.11, 0.052);
  const rEye = lEye.clone();
  rEye.position.x = 0.058;
  headPivot.add(neck, head, beak, lEye, rEye);

  let celebrating = 0;
  return {
    id: 'bramble',
    name: 'Bramble',
    role: 'Courier Pigeon',
    traits: ['Iridescent teal-neck slate pigeon', 'Teal & saffron mail saddlebag', 'Tiny white sealed letter tucked in pouch'],
    badgeColor: '#56a8f5',
    points: 600,
    isPrimary: false,
    group: root,
    colliderRadius: 0.40,
    colliderHeight: 0.62,
    focusOffsetY: 0.28,
    portraitCam: { pos: [0.58, 0.44, 0.72], lookAt: [0, 0.26, 0.02] },
    celebrate() {
      celebrating = 2.0;
    },
    update(t, dt) {
      headPivot.position.z = 0.11 + Math.sin(t * 4.4) * 0.024;
      headPivot.rotation.y = Math.sin(t * 1.6) * 0.35;
      if (celebrating > 0) {
        celebrating = Math.max(0, celebrating - dt);
        bodyPivot.position.y = Math.abs(Math.sin(t * 11)) * 0.20 * Math.min(1, celebrating);
        leftWing.rotation.z = 0.55 + Math.sin(t * 22) * 0.45;
        rightWing.rotation.z = -leftWing.rotation.z;
      } else {
        bodyPivot.position.y = 0;
        leftWing.rotation.z = 0;
        rightWing.rotation.z = 0;
      }
    },
  };
}

// ============================================================================
// 5. THE CORAL FIELD LANTERN (Hexagonal Copper + Coral Stained Glass + Teal Arch)
// ============================================================================
export function buildCoralLanternModel(contactShadowMat) {
  const root = new THREE.Group();
  root.name = 'target_lantern';
  const pivot = new THREE.Group();
  root.add(pivot);

  const mCopper = stdMat(0xb86a3a, 0.34, 0.82, { envMapIntensity: 1.15 });
  const mTealMetal = stdMat(0x1db8a6, 0.36, 0.62, { envMapIntensity: 1.05 });
  const mCoralGlass = stdMat(0xff5e7e, 0.2, 0.05, {
    emissive: new THREE.Color(0xff4f72),
    emissiveIntensity: 1.85,
  });

  if (contactShadowMat) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    root.add(sh);
  }

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.075, 6), mCopper);
  base.position.y = 0.04;
  base.castShadow = true;
  pivot.add(base);

  const glassBody = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.31, 6), mCoralGlass);
  glassBody.position.y = 0.23;
  pivot.add(glassBody);

  // 6 wrought copper corner ribs
  const ribGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const rib = new THREE.Mesh(ribGeo, mCopper);
    rib.position.set(Math.cos(a) * 0.128, 0.23, Math.sin(a) * 0.128);
    pivot.add(rib);
  }

  const roofCap = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.13, 6), mCopper);
  roofCap.position.y = 0.445;
  roofCap.castShadow = true;
  pivot.add(roofCap);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), mTealMetal);
  finial.position.y = 0.52;
  pivot.add(finial);

  // Signature Curved Verdigris-Teal Handle Arch
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.02, 8, 18, Math.PI), mTealMetal);
  handle.position.y = 0.44;
  pivot.add(handle);

  let celebrating = 0;
  return {
    id: 'lantern',
    name: 'Coral Lantern',
    shortName: 'Lantern',
    role: 'Expedition Beacon',
    traits: ['Hexagonal rose-coral glowing glass', 'Hammered copper pagoda roof', 'Curved verdigris-teal handle loop'],
    badgeColor: '#ff5e7e',
    points: 550,
    isPrimary: false,
    group: root,
    colliderRadius: 0.40,
    colliderHeight: 0.72,
    focusOffsetY: 0.30,
    portraitCam: { pos: [0.54, 0.48, 0.86], lookAt: [0, 0.30, 0] },
    celebrate() {
      celebrating = 2.0;
    },
    update(t, dt) {
      mCoralGlass.emissiveIntensity = (celebrating > 0 ? 3.1 : 1.75) + Math.sin(t * 7.5) * 0.22;
      if (celebrating > 0) {
        celebrating = Math.max(0, celebrating - dt);
        pivot.position.y = Math.abs(Math.sin(t * 9)) * 0.16 * Math.min(1, celebrating);
        pivot.rotation.y += dt * 5.0;
      } else {
        pivot.position.y = 0;
        pivot.rotation.z = Math.sin(t * 2.1) * 0.03;
      }
    },
  };
}

export function createTargetModelById(id, contactShadowMat) {
  switch (id) {
    case 'marco': return buildMarcoModel(contactShadowMat);
    case 'pip': return buildPipModel(contactShadowMat);
    case 'astrolabe': return buildAstrolabeModel(contactShadowMat);
    case 'bramble': return buildBrambleModel(contactShadowMat);
    case 'lantern': return buildCoralLanternModel(contactShadowMat);
    default: return buildMarcoModel(contactShadowMat);
  }
}

// ============================================================================
// Live 3D Studio Portrait Snapshot Renderer (Zero External Images!)
// ============================================================================
export function renderTargetPortraits(renderer, targetIds) {
  const portraits = {};
  const size = 128;
  const rt = new THREE.WebGLRenderTarget(size, size, {
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    samples: 0,
  });

  const pScene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xfff5e4, 2.8);
  key.position.set(2.0, 3.0, 3.2);
  const fill = new THREE.HemisphereLight(0xdff2ff, 0x7a6a5e, 1.85);
  const rim = new THREE.DirectionalLight(0xa8ecff, 1.5);
  rim.position.set(-2.2, 2.0, -2.0);
  pScene.add(key, fill, rim);

  // Precompute linear -> sRGB 8-bit LUT (WebGLRenderTarget stores linear RGB)
  const srgbLut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    const lin = i / 255;
    const s = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
    srgbLut[i] = Math.min(255, Math.max(0, Math.round(s * 255)));
  }

  const pCam = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  const prevTarget = renderer.getRenderTarget();
  const prevClearColor = new THREE.Color();
  renderer.getClearColor(prevClearColor);
  const prevClearAlpha = renderer.getClearAlpha();

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const pixels = new Uint8Array(size * size * 4);

  for (const id of targetIds) {
    const model = createTargetModelById(id, null);
    pScene.add(model.group);
    pCam.position.set(
      model.portraitCam.pos[0] * 1.08,
      model.portraitCam.pos[1] * 1.05,
      model.portraitCam.pos[2] * 1.08
    );
    pCam.lookAt(...model.portraitCam.lookAt);

    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, true);
    renderer.render(pScene, pCam);
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, pixels);

    // Flip Y & apply sRGB encoding into 2D canvas
    const imgData = ctx.createImageData(size, size);
    const out = imgData.data;
    for (let y = 0; y < size; y++) {
      const srcRow = (size - 1 - y) * size * 4;
      const dstRow = y * size * 4;
      for (let x = 0; x < size * 4; x += 4) {
        out[dstRow + x] = srgbLut[pixels[srcRow + x]];
        out[dstRow + x + 1] = srgbLut[pixels[srcRow + x + 1]];
        out[dstRow + x + 2] = srgbLut[pixels[srcRow + x + 2]];
        out[dstRow + x + 3] = pixels[srcRow + x + 3];
      }
    }
    ctx.putImageData(imgData, 0, 0);
    portraits[id] = canvas.toDataURL('image/png');

    pScene.remove(model.group);
    model.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
  }

  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevClearColor, prevClearAlpha);
  rt.dispose();
  return portraits;
}

// ============================================================================
// High-Craft Articulated InstancedMesh Crowd & Lookalike Decoy System
// Renders 70–210 lively citizens in ~10 draw calls with zero per-frame GC!
// ============================================================================
export class CrowdSystem {
  constructor(citizens, contactShadowMat) {
    this.citizens = citizens;
    this.count = citizens.length;
    this.group = new THREE.Group();
    this.group.name = 'crowd_system';

    const mMatte = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.55,
    });
    const mHat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.75,
      metalness: 0.04,
      envMapIntensity: 0.6,
    });
    this.sharedMaterials = [mMatte, mHat];

    // Sculpted coat/tunic Lathe torso
    const coatPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.21, 0.0),
      new THREE.Vector2(0.195, 0.16),
      new THREE.Vector2(0.17, 0.33),
      new THREE.Vector2(0.185, 0.43),
      new THREE.Vector2(0.12, 0.48),
      new THREE.Vector2(0.0, 0.48),
    ];
    const torsoGeo = new THREE.LatheGeometry(coatPts, 10);
    const headGeo = new THREE.SphereGeometry(0.135, 10, 8);
    const legGeo = new THREE.CylinderGeometry(0.062, 0.055, 0.30, 6);
    const armGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.26, 6);

    // Wide-brim explorer hat (for hat-decoys & rival travelers — NO emerald feather!)
    const widePts = [
      new THREE.Vector2(0.12, 0.0),
      new THREE.Vector2(0.28, 0.01),
      new THREE.Vector2(0.285, 0.032),
      new THREE.Vector2(0.14, 0.032),
      new THREE.Vector2(0.115, 0.155),
      new THREE.Vector2(0.0, 0.16),
    ];
    const wideHatGeo = new THREE.LatheGeometry(widePts, 12);
    const capGeo = new THREE.CylinderGeometry(0.145, 0.155, 0.09, 10);
    const strawGeo = new THREE.ConeGeometry(0.24, 0.15, 10);
    const satchelGeo = new THREE.BoxGeometry(0.17, 0.19, 0.095);
    const shadowGeo = new THREE.PlaneGeometry(0.68, 0.68);
    shadowGeo.rotateX(-Math.PI / 2);

    this.torsoMesh = new THREE.InstancedMesh(torsoGeo, mMatte, this.count);
    this.headMesh = new THREE.InstancedMesh(headGeo, mMatte, this.count);
    this.legMesh = new THREE.InstancedMesh(legGeo, mMatte, this.count * 2);
    this.armMesh = new THREE.InstancedMesh(armGeo, mMatte, this.count * 2);
    this.shadowMesh = new THREE.InstancedMesh(shadowGeo, contactShadowMat, this.count);

    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.headMesh.castShadow = true;

    // Partition headwear & satchel instances cleanly so each bucket only draws its own members
    this.wideIdx = [];
    this.capIdx = [];
    this.strawIdx = [];
    this.satchelIdx = [];

    for (let i = 0; i < this.count; i++) {
      const c = citizens[i];
      if (c.hatType === 'wide') this.wideIdx.push(i);
      else if (c.hatType === 'cap') this.capIdx.push(i);
      else if (c.hatType === 'straw') this.strawIdx.push(i);
      if (c.hasSatchel) this.satchelIdx.push(i);
    }

    this.wideMesh = this.wideIdx.length ? new THREE.InstancedMesh(wideHatGeo, mHat, this.wideIdx.length) : null;
    this.capMesh = this.capIdx.length ? new THREE.InstancedMesh(capGeo, mHat, this.capIdx.length) : null;
    this.strawMesh = this.strawIdx.length ? new THREE.InstancedMesh(strawGeo, mHat, this.strawIdx.length) : null;
    this.satchelMesh = this.satchelIdx.length ? new THREE.InstancedMesh(satchelGeo, mMatte, this.satchelIdx.length) : null;

    if (this.wideMesh) this.wideMesh.castShadow = true;

    // Set instance colors once
    for (let i = 0; i < this.count; i++) {
      const c = citizens[i];
      this.torsoMesh.setColorAt(i, _tmpColor.set(c.coatColor));
      this.headMesh.setColorAt(i, _tmpColor.set(c.skinColor));
      this.legMesh.setColorAt(i * 2, _tmpColor.set(c.pantsColor));
      this.legMesh.setColorAt(i * 2 + 1, _tmpColor.set(c.pantsColor));
      this.armMesh.setColorAt(i * 2, _tmpColor.set(c.coatColor));
      this.armMesh.setColorAt(i * 2 + 1, _tmpColor.set(c.coatColor));
    }
    this.torsoMesh.instanceColor.needsUpdate = true;
    this.headMesh.instanceColor.needsUpdate = true;
    this.legMesh.instanceColor.needsUpdate = true;
    this.armMesh.instanceColor.needsUpdate = true;

    const colorBucket = (mesh, indices, key) => {
      if (!mesh) return;
      for (let k = 0; k < indices.length; k++) {
        mesh.setColorAt(k, _tmpColor.set(citizens[indices[k]][key]));
      }
      mesh.instanceColor.needsUpdate = true;
    };
    colorBucket(this.wideMesh, this.wideIdx, 'hatColor');
    colorBucket(this.capMesh, this.capIdx, 'hatColor');
    colorBucket(this.strawMesh, this.strawIdx, 'hatColor');
    colorBucket(this.satchelMesh, this.satchelIdx, 'satchelColor');

    this.group.add(this.torsoMesh, this.headMesh, this.legMesh, this.armMesh, this.shadowMesh);
    if (this.wideMesh) this.group.add(this.wideMesh);
    if (this.capMesh) this.group.add(this.capMesh);
    if (this.strawMesh) this.group.add(this.strawMesh);
    if (this.satchelMesh) this.group.add(this.satchelMesh);

    // Tag clickable meshes so raycasting knows which citizen was clicked
    this.torsoMesh.userData.crowdMap = 'direct';
    this.headMesh.userData.crowdMap = 'direct';
    if (this.wideMesh) this.wideMesh.userData.crowdMap = this.wideIdx;
    if (this.capMesh) this.capMesh.userData.crowdMap = this.capIdx;
    if (this.strawMesh) this.strawMesh.userData.crowdMap = this.strawIdx;

    this.clickableMeshes = [this.torsoMesh, this.headMesh];
    if (this.wideMesh) this.clickableMeshes.push(this.wideMesh);
    if (this.capMesh) this.clickableMeshes.push(this.capMesh);
    if (this.strawMesh) this.clickableMeshes.push(this.strawMesh);

    this.update(0, 0);
  }

  resolveCitizenIndex(hit) {
    const map = hit.object?.userData?.crowdMap;
    if (map === 'direct') return hit.instanceId;
    if (Array.isArray(map)) return map[hit.instanceId] ?? -1;
    return -1;
  }

  triggerStartle(index) {
    const c = this.citizens[index];
    if (c) c.startleTimer = 0.85;
  }

  update(t, dt) {
    const citizens = this.citizens;
    const count = this.count;

    // Pre-allocate index counters for hat/satchel buckets
    let wPtr = 0;
    let cPtr = 0;
    let sPtr = 0;
    let bPtr = 0;

    for (let i = 0; i < count; i++) {
      const c = citizens[i];
      if (c.startleTimer > 0) c.startleTimer = Math.max(0, c.startleTimer - dt);

      let x = c.x;
      let y = c.y;
      let z = c.z;
      let yaw = c.yaw;
      let walkAmp = 0;

      if (c.mode === 'stroll') {
        const cycle = (t * c.speed + c.phase) % 2;
        const ping = cycle < 1 ? cycle : 2 - cycle;
        const smooth = ping * ping * (3 - 2 * ping);
        x = c.x + (c.tx - c.x) * smooth;
        z = c.z + (c.tz - c.z) * smooth;
        yaw = cycle < 1 ? c.walkYaw : c.walkYaw + Math.PI;
        walkAmp = 0.42;
      } else {
        yaw = c.yaw + Math.sin(t * 0.9 + c.phase * 6.2) * 0.25;
      }

      const startleJump = c.startleTimer > 0 ? Math.sin((c.startleTimer / 0.85) * Math.PI) * 0.16 : 0;
      const sc = c.scale;
      const bob = (walkAmp > 0 ? Math.abs(Math.sin(t * 6.5 + c.phase * 10)) * 0.032 : Math.sin(t * 2.1 + c.phase * 7) * 0.008) + startleJump;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);

      // Save current world pos for click feedback
      c.curX = x;
      c.curY = y;
      c.curZ = z;

      // Ground contact shadow
      _tmpPos.set(x, y + 0.014, z);
      _tmpQuat.identity();
      _tmpScale.set(sc, 1, sc);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      this.shadowMesh.setMatrixAt(i, _tmpMat);

      // Torso
      _tmpPos.set(x, y + (0.24 + bob) * sc, z);
      _tmpEuler.set(0, yaw, c.startleTimer > 0 ? Math.sin(t * 28) * 0.12 : 0, 'YXZ');
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(sc, sc, sc);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      this.torsoMesh.setMatrixAt(i, _tmpMat);

      // Head
      const headYaw = yaw + Math.sin(t * 1.4 + c.phase * 9) * 0.22;
      _tmpPos.set(x, y + (0.85 + bob) * sc, z);
      _tmpEuler.set(0, headYaw, 0, 'YXZ');
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      this.headMesh.setMatrixAt(i, _tmpMat);

      // Legs
      const swing = walkAmp > 0 ? Math.sin(t * 6.5 + c.phase * 10) * walkAmp : 0;
      for (let side = 0; side < 2; side++) {
        const sgn = side === 0 ? -1 : 1;
        const lx = x + cosY * (sgn * 0.09 * sc);
        const lz = z - sinY * (sgn * 0.09 * sc);
        _tmpPos.set(lx, y + (0.15 + bob * 0.3) * sc, lz);
        _tmpEuler.set(sgn * swing, yaw, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.legMesh.setMatrixAt(i * 2 + side, _tmpMat);
      }

      // Arms (tucked cleanly into coat shoulders)
      const shrug = c.startleTimer > 0 ? -1.45 : 0;
      const chatGesture = c.mode === 'chat' ? -0.35 + Math.sin(t * 4.2 + c.phase * 8) * 0.28 : 0;
      for (let side = 0; side < 2; side++) {
        const sgn = side === 0 ? -1 : 1;
        const ax = x + cosY * (sgn * 0.175 * sc);
        const az = z - sinY * (sgn * 0.175 * sc);
        _tmpPos.set(ax, y + (0.56 + bob) * sc, az);
        const armPitch = walkAmp > 0 ? -sgn * swing * 0.88 : side === 1 ? chatGesture : 0;
        _tmpEuler.set(armPitch, yaw, sgn * (0.12 + shrug * -0.55), 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.armMesh.setMatrixAt(i * 2 + side, _tmpMat);
      }

      // Headwear
      if (c.hatType !== 'none') {
        _tmpPos.set(x, y + (0.94 + bob) * sc, z);
        _tmpEuler.set(-0.06, headYaw, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        if (c.hatType === 'wide' && this.wideMesh) this.wideMesh.setMatrixAt(wPtr++, _tmpMat);
        else if (c.hatType === 'cap' && this.capMesh) this.capMesh.setMatrixAt(cPtr++, _tmpMat);
        else if (c.hatType === 'straw' && this.strawMesh) this.strawMesh.setMatrixAt(sPtr++, _tmpMat);
      }

      // Back satchel (distinct square box — visually distinct from Marco's rolled ivory tube!)
      if (c.hasSatchel && this.satchelMesh) {
        const bx = x - sinY * (0.19 * sc);
        const bz = z - cosY * (0.19 * sc);
        _tmpPos.set(bx, y + (0.53 + bob) * sc, bz);
        _tmpEuler.set(0, yaw, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.satchelMesh.setMatrixAt(bPtr++, _tmpMat);
      }
    }

    this.torsoMesh.instanceMatrix.needsUpdate = true;
    this.headMesh.instanceMatrix.needsUpdate = true;
    this.legMesh.instanceMatrix.needsUpdate = true;
    this.armMesh.instanceMatrix.needsUpdate = true;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    if (this.wideMesh) this.wideMesh.instanceMatrix.needsUpdate = true;
    if (this.capMesh) this.capMesh.instanceMatrix.needsUpdate = true;
    if (this.strawMesh) this.strawMesh.instanceMatrix.needsUpdate = true;
    if (this.satchelMesh) this.satchelMesh.instanceMatrix.needsUpdate = true;
  }
}

// ============================================================================
// Instanced Flock Animals (Decoy Town Pigeons & Ginger/Tuxedo Alley Cats)
// ============================================================================
export class AnimalFlockSystem {
  constructor(pigeons, cats) {
    this.pigeons = pigeons;
    this.cats = cats;
    this.group = new THREE.Group();
    this.group.name = 'animal_flock_system';

    const mMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.55,
    });

    if (pigeons.length > 0) {
      const pBodyGeo = new THREE.SphereGeometry(0.115, 8, 8);
      pBodyGeo.scale(0.9, 0.85, 1.3);
      const pHeadGeo = new THREE.SphereGeometry(0.064, 8, 8);
      this.pBodyMesh = new THREE.InstancedMesh(pBodyGeo, mMat, pigeons.length);
      this.pHeadMesh = new THREE.InstancedMesh(pHeadGeo, mMat, pigeons.length);
      for (let i = 0; i < pigeons.length; i++) {
        this.pBodyMesh.setColorAt(i, _tmpColor.set(pigeons[i].color));
        this.pHeadMesh.setColorAt(i, _tmpColor.set(pigeons[i].headColor));
      }
      this.pBodyMesh.instanceColor.needsUpdate = true;
      this.pHeadMesh.instanceColor.needsUpdate = true;
      this.group.add(this.pBodyMesh, this.pHeadMesh);
    }

    if (cats.length > 0) {
      const cBodyGeo = new THREE.CylinderGeometry(0.095, 0.125, 0.25, 8);
      const cHeadGeo = new THREE.SphereGeometry(0.095, 8, 8);
      const cEarGeo = new THREE.ConeGeometry(0.036, 0.09, 5);
      this.cBodyMesh = new THREE.InstancedMesh(cBodyGeo, mMat, cats.length);
      this.cHeadMesh = new THREE.InstancedMesh(cHeadGeo, mMat, cats.length);
      this.cEarMesh = new THREE.InstancedMesh(cEarGeo, mMat, cats.length * 2);
      for (let i = 0; i < cats.length; i++) {
        this.cBodyMesh.setColorAt(i, _tmpColor.set(cats[i].color));
        this.cHeadMesh.setColorAt(i, _tmpColor.set(cats[i].color));
        this.cEarMesh.setColorAt(i * 2, _tmpColor.set(cats[i].earColor));
        this.cEarMesh.setColorAt(i * 2 + 1, _tmpColor.set(cats[i].earColor));
      }
      this.cBodyMesh.instanceColor.needsUpdate = true;
      this.cHeadMesh.instanceColor.needsUpdate = true;
      this.cEarMesh.instanceColor.needsUpdate = true;
      this.group.add(this.cBodyMesh, this.cHeadMesh, this.cEarMesh);
    }

    this.update(0);
  }

  update(t) {
    if (this.pBodyMesh) {
      for (let i = 0; i < this.pigeons.length; i++) {
        const p = this.pigeons[i];
        const peck = Math.max(0, Math.sin(t * 2.8 + p.phase * 11) - 0.55) * 1.4;
        const yaw = p.yaw + Math.sin(t * 0.7 + p.phase * 5) * 0.4;
        _tmpPos.set(p.x, p.y + 0.14, p.z);
        _tmpEuler.set(peck * 0.35, yaw, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.setScalar(1);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.pBodyMesh.setMatrixAt(i, _tmpMat);

        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        _tmpPos.set(p.x + sinY * 0.11, p.y + 0.25 - peck * 0.08, p.z + cosY * 0.11);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.pHeadMesh.setMatrixAt(i, _tmpMat);
      }
      this.pBodyMesh.instanceMatrix.needsUpdate = true;
      this.pHeadMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.cBodyMesh) {
      for (let i = 0; i < this.cats.length; i++) {
        const c = this.cats[i];
        const yaw = c.yaw + Math.sin(t * 0.8 + c.phase * 6) * 0.2;
        _tmpPos.set(c.x, c.y + 0.13, c.z);
        _tmpEuler.set(0, yaw, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpScale.setScalar(1);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.cBodyMesh.setMatrixAt(i, _tmpMat);

        const hYaw = yaw + Math.sin(t * 1.3 + c.phase * 8) * 0.35;
        _tmpPos.set(c.x, c.y + 0.31, c.z);
        _tmpEuler.set(0, hYaw, 0, 'YXZ');
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
        this.cHeadMesh.setMatrixAt(i, _tmpMat);

        const sinH = Math.sin(hYaw);
        const cosH = Math.cos(hYaw);
        for (let s = 0; s < 2; s++) {
          const sgn = s === 0 ? -1 : 1;
          _tmpPos.set(c.x + cosH * (sgn * 0.055), c.y + 0.40, c.z - sinH * (sgn * 0.055));
          _tmpEuler.set(0, hYaw, -sgn * 0.2, 'YXZ');
          _tmpQuat.setFromEuler(_tmpEuler);
          _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
          this.cEarMesh.setMatrixAt(i * 2 + s, _tmpMat);
        }
      }
      this.cBodyMesh.instanceMatrix.needsUpdate = true;
      this.cHeadMesh.instanceMatrix.needsUpdate = true;
      this.cEarMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
