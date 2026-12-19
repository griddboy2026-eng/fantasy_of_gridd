import * as THREE from 'three';
import {
  createClothPanel,
  createGriddCharMaterial,
  createHumanoidSkeleton,
  type HumanoidSkeleton,
  type NpcAnimRig,
  type NpcAnimRole,
} from './characterSystem';
import type { TexturePack } from './textures';
import type { WeaponId } from './types';

export interface WandererRig {
  root: THREE.Group;
  body: THREE.Group;
  skeleton: HumanoidSkeleton;
  cloakMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  swordPivot: THREE.Group; // mounted on rightHand
  damagedBlade: THREE.Group;
  moonlitBlade: THREE.Group;
  daggerMesh: THREE.Group;
  offhandDaggerMesh: THREE.Group;
  hammerMesh: THREE.Group;
  spearMesh: THREE.Group;
  staffMesh: THREE.Group;
  greatswordMesh: THREE.Group;
  // Visible Armor & Equipment Evolution Meshes
  plateChestGroup: THREE.Group;
  ashenChestGroup: THREE.Group;
  voidBootsGroup: THREE.Group;
  runeGauntletsGroup: THREE.Group;
  pendantGlow: THREE.Group;
  slashArc: THREE.Mesh;
  castRuneCircle: THREE.Mesh;
  frostShield: THREE.Mesh;
  guardAura: THREE.Mesh;
  chargeRing: THREE.Mesh;
  forgeAura: THREE.Mesh;
  starlessCrown: THREE.Group;
  celestialAegis: THREE.Group;
  shadowCloakRing: THREE.Mesh;
}

export interface CompanionRig {
  root: THREE.Group;
  body: THREE.Group;
  skeleton: HumanoidSkeleton;
  lanternOrb: THREE.Mesh;
  lanternLight: THREE.PointLight;
}

function addContactShadow(parent: THREE.Object3D, radius: number, textures: TexturePack): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.74,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  parent.add(shadow);
  return shadow;
}

/**
 * Helper to attach tapered anatomical limbs (upper arm, forearm, thigh, shin, boot) to a HumanoidSkeleton.
 */
function dressHumanoidLimbs(
  skel: HumanoidSkeleton,
  mats: {
    sleeve: THREE.Material;
    gauntlet: THREE.Material;
    trouser: THREE.Material;
    boot: THREE.Material;
    pauldron?: THREE.Material;
  },
  scale = 1,
): void {
  const s = scale;
  // Upper arms
  const uArmGeo = new THREE.CylinderGeometry(0.088 * s, 0.072 * s, 0.32 * s, 6);
  const fArmGeo = new THREE.CylinderGeometry(0.072 * s, 0.058 * s, 0.28 * s, 6);
  const handGeo = new THREE.OctahedronGeometry(0.068 * s, 0);

  const lUA = new THREE.Mesh(uArmGeo, mats.sleeve);
  lUA.position.y = -0.15 * s;
  lUA.castShadow = true;
  skel.leftUpperArm.add(lUA);

  const rUA = new THREE.Mesh(uArmGeo, mats.sleeve);
  rUA.position.y = -0.15 * s;
  rUA.castShadow = true;
  skel.rightUpperArm.add(rUA);

  const lFA = new THREE.Mesh(fArmGeo, mats.gauntlet);
  lFA.position.y = -0.14 * s;
  skel.leftForearm.add(lFA);

  const rFA = new THREE.Mesh(fArmGeo, mats.gauntlet);
  rFA.position.y = -0.14 * s;
  skel.rightForearm.add(rFA);

  // Gauntlet cuff rings
  const cuffGeo = new THREE.CylinderGeometry(0.082 * s, 0.076 * s, 0.07 * s, 6);
  const lCuff = new THREE.Mesh(cuffGeo, mats.gauntlet);
  lCuff.position.y = -0.04 * s;
  skel.leftForearm.add(lCuff);
  const rCuff = new THREE.Mesh(cuffGeo, mats.gauntlet);
  rCuff.position.y = -0.04 * s;
  skel.rightForearm.add(rCuff);

  const lHand = new THREE.Mesh(handGeo, mats.gauntlet);
  lHand.scale.set(0.85, 1.15, 0.9);
  skel.leftHand.add(lHand);
  const rHand = new THREE.Mesh(handGeo, mats.gauntlet);
  rHand.scale.set(0.85, 1.15, 0.9);
  skel.rightHand.add(rHand);

  // Sculpted shoulder pauldrons
  if (mats.pauldron) {
    const pGeo = new THREE.SphereGeometry(0.145 * s, 6, 5, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const lP = new THREE.Mesh(pGeo, mats.pauldron);
    lP.position.set(-0.03 * s, 0.04 * s, 0);
    lP.rotation.z = 0.35;
    lP.castShadow = true;
    skel.leftUpperArm.add(lP);

    const rP = new THREE.Mesh(pGeo, mats.pauldron);
    rP.position.set(0.03 * s, 0.04 * s, 0);
    rP.rotation.z = -0.35;
    rP.castShadow = true;
    skel.rightUpperArm.add(rP);
  }

  // Thighs, Shins, Knee Pads & Cuffed Boots
  const thighGeo = new THREE.CylinderGeometry(0.115 * s, 0.088 * s, 0.44 * s, 6);
  const shinGeo = new THREE.CylinderGeometry(0.088 * s, 0.068 * s, 0.42 * s, 6);
  const kneeGeo = new THREE.OctahedronGeometry(0.072 * s, 0);
  const bootGeo = new THREE.BoxGeometry(0.14 * s, 0.11 * s, 0.27 * s);

  const lTh = new THREE.Mesh(thighGeo, mats.trouser);
  lTh.position.y = -0.21 * s;
  lTh.castShadow = true;
  skel.leftThigh.add(lTh);

  const rTh = new THREE.Mesh(thighGeo, mats.trouser);
  rTh.position.y = -0.21 * s;
  rTh.castShadow = true;
  skel.rightThigh.add(rTh);

  const lSh = new THREE.Mesh(shinGeo, mats.boot);
  lSh.position.y = -0.2 * s;
  lSh.castShadow = true;
  skel.leftShin.add(lSh);

  const rSh = new THREE.Mesh(shinGeo, mats.boot);
  rSh.position.y = -0.2 * s;
  rSh.castShadow = true;
  skel.rightShin.add(rSh);

  const lKnee = new THREE.Mesh(kneeGeo, mats.gauntlet);
  lKnee.position.set(0, 0.01 * s, 0.085 * s);
  skel.leftShin.add(lKnee);
  const rKnee = new THREE.Mesh(kneeGeo, mats.gauntlet);
  rKnee.position.set(0, 0.01 * s, 0.085 * s);
  skel.rightShin.add(rKnee);

  const lBoot = new THREE.Mesh(bootGeo, mats.boot);
  lBoot.position.set(0, -0.02 * s, 0.06 * s);
  skel.leftFoot.add(lBoot);
  const rBoot = new THREE.Mesh(bootGeo, mats.boot);
  rBoot.position.set(0, -0.02 * s, 0.06 * s);
  skel.rightFoot.add(rBoot);
}

/**
 * Helper to build a sculpted dark-fantasy hooded head with cowl overhang & inner void shadow.
 */
function buildSculptedHoodedHead(
  headGroup: THREE.Group,
  hoodMat: THREE.Material,
  trimMat: THREE.Material,
  eyeColor: number,
  tallPoint = false,
  scale = 1,
): void {
  const s = scale;
  const voidMat = new THREE.MeshStandardMaterial({
    color: 0x06050f,
    roughness: 0.98,
    flatShading: true,
  });

  // Inner shadowed face cavity
  const faceVoid = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 * s, 1), voidMat);
  faceVoid.scale.set(0.88, 1.05, 0.92);
  faceVoid.position.set(0, 0.14 * s, 0.03 * s);
  headGroup.add(faceVoid);

  // Outer sculpted cowl dome
  const cowlBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.24 * s, 7, 6, 0, Math.PI * 2, 0, Math.PI * 0.72),
    hoodMat,
  );
  cowlBack.position.set(0, 0.17 * s, -0.02 * s);
  cowlBack.rotation.x = -0.22;
  cowlBack.castShadow = true;
  headGroup.add(cowlBack);

  // Draped pointed tail of hood trailing back
  const hoodTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.21 * s, (tallPoint ? 0.62 : 0.44) * s, 6),
    hoodMat,
  );
  hoodTip.position.set(0, (tallPoint ? 0.34 : 0.24) * s, (tallPoint ? -0.14 : -0.19) * s);
  hoodTip.rotation.x = tallPoint ? -0.45 : -0.82;
  hoodTip.castShadow = true;
  headGroup.add(hoodTip);

  // Brow visor rim framing face
  const cowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.19 * s, 0.045 * s, 5, 8, Math.PI * 1.25), trimMat);
  cowlRim.position.set(0, 0.14 * s, 0.12 * s);
  cowlRim.rotation.z = -Math.PI * 0.125;
  cowlRim.rotation.x = 0.2;
  headGroup.add(cowlRim);

  // Luminous eyes set deep inside the hood
  const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });
  const eyeGeo = new THREE.BoxGeometry(0.052 * s, 0.024 * s, 0.03 * s);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.068 * s, 0.15 * s, 0.185 * s);
  leftEye.rotation.z = -0.14;
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.068 * s, 0.15 * s, 0.185 * s);
  rightEye.rotation.z = 0.14;
  headGroup.add(leftEye, rightEye);
}

// =========================================================================
// 1. THE FORGOTTEN WANDERER (PLAYER HERO RIG + SWAPPABLE ARMOR & WEAPONS)
// =========================================================================

export function buildWandererModel(textures: TexturePack, initialWeapon: WeaponId): WandererRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  addContactShadow(root, 0.92, textures);

  const skeleton = createHumanoidSkeleton(body, {
    hipY: 0.9,
    hipWidth: 0.26,
    lowerSpineH: 0.21,
    chestH: 0.35,
    shoulderW: 0.36,
    upperArmL: 0.3,
    forearmL: 0.28,
    thighL: 0.42,
    shinL: 0.42,
    neckH: 0.1,
  });

  // PS1-era Textured & Rim-Lit Hero Materials
  const cloakMat = createGriddCharMaterial({
    color: 0x262f59,
    map: textures.wovenCloak,
    roughness: 0.82,
    metalness: 0.08,
    rimColor: 0x4eeeff,
    rimStrength: 0.42,
    side: THREE.DoubleSide,
  });
  const leatherMat = createGriddCharMaterial({
    color: 0x4d352c,
    map: textures.stitchedLeather,
    roughness: 0.78,
    metalness: 0.14,
    rimColor: 0x9980b8,
    rimStrength: 0.22,
  });
  const armorMat = createGriddCharMaterial({
    color: 0x626c8f,
    map: textures.weatheredMetal,
    roughness: 0.38,
    metalness: 0.76,
    rimColor: 0x6ceeff,
    rimStrength: 0.4,
  });
  const trouserMat = createGriddCharMaterial({
    color: 0x1b1e36,
    map: textures.wovenCloak,
    roughness: 0.88,
    metalness: 0.06,
    rimColor: 0x3b4880,
    rimStrength: 0.2,
  });
  const bootMat = createGriddCharMaterial({
    color: 0x2a2433,
    map: textures.stitchedLeather,
    roughness: 0.65,
    metalness: 0.28,
    rimColor: 0x5c6ea3,
    rimStrength: 0.24,
  });
  const goldMat = createGriddCharMaterial({
    color: 0xe6c373,
    map: textures.weatheredMetal,
    roughness: 0.26,
    metalness: 0.88,
    rimColor: 0xffe49e,
    rimStrength: 0.35,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0xa6f7ff,
    emissive: 0x22e6ff,
    emissiveIntensity: 1.7,
    roughness: 0.2,
    flatShading: true,
  });

  // Dress full articulated arms, pauldrons, gauntlets, thighs, greaves & boots
  dressHumanoidLimbs(skeleton, {
    sleeve: cloakMat,
    gauntlet: armorMat,
    trouser: trouserMat,
    boot: bootMat,
    pauldron: armorMat,
  });

  // --- PELVIS, BELT & STITCHED UTILITY POUCHES ---
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.16, 7), trouserMat);
  skeleton.hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.09, 8), leatherMat);
  belt.position.y = 0.04;
  skeleton.hips.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), goldMat);
  buckle.position.set(0, 0.04, 0.2);
  skeleton.hips.add(buckle);

  // Stitched belt pouches (left & right hip)
  const pouchGeo = new THREE.BoxGeometry(0.11, 0.14, 0.12);
  const pouchL = new THREE.Mesh(pouchGeo, leatherMat);
  pouchL.position.set(-0.22, -0.01, 0.06);
  const pouchR = new THREE.Mesh(pouchGeo, leatherMat);
  pouchR.position.set(0.22, -0.01, 0.04);
  skeleton.hips.add(pouchL, pouchR);

  // --- LOWER SPINE / WAIST TUNIC ---
  const waistTunic = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.24, 7), cloakMat);
  waistTunic.position.y = 0.11;
  waistTunic.castShadow = true;
  skeleton.lowerSpine.add(waistTunic);

  // --- UPPER CHESTPLATE, LEATHER CROSS-STRAPS & HOODED MANTLE ---
  const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.36, 7), cloakMat);
  chestCore.position.y = 0.17;
  chestCore.scale.set(1.06, 1, 0.84);
  chestCore.castShadow = true;
  skeleton.chest.add(chestCore);

  // Layered breastplate cuirass over tunic
  const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.26), armorMat);
  cuirass.position.set(0, 0.19, 0.04);
  cuirass.castShadow = true;
  skeleton.chest.add(cuirass);

  // Leather diagonal bandolier strap across chest
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.44, 0.29), leatherMat);
  strap.position.set(0, 0.18, 0.04);
  strap.rotation.z = 0.52;
  skeleton.chest.add(strap);

  // Sculpted shoulder mantle & high collar
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.16, 8), cloakMat);
  mantle.position.y = 0.33;
  mantle.castShadow = true;
  skeleton.chest.add(mantle);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 5, 8), leatherMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.37;
  skeleton.chest.add(collar);

  // --- TWO-SYMBOL CELESTIAL PENDANT (Crescent Moon + Radiant Sun on Chest!) ---
  const pendantGlow = new THREE.Group();
  pendantGlow.position.set(0, 0.24, 0.21);
  const moonCrescent = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.018, 4, 8, Math.PI * 1.3),
    cyanGlowMat,
  );
  moonCrescent.rotation.z = 0.65;
  const sunCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.036, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffd278,
      emissive: 0xff9b38,
      emissiveIntensity: 1.8,
      flatShading: true,
    }),
  );
  sunCore.position.set(0.015, 0, 0.015);
  pendantGlow.add(moonCrescent, sunCore);
  skeleton.chest.add(pendantGlow);

  // --- SCULPTED HOODED HEAD ---
  buildSculptedHoodedHead(skeleton.head, cloakMat, leatherMat, 0x7df7ff, false, 1.0);

  // --- REAL-TIME VERTEX CLOTH: FLOWING BACK CAPE & FRONT SPLIT TABARD ---
  const backCape = createClothPanel(cloakMat, {
    topWidth: 0.56,
    bottomWidth: 0.96,
    length: 1.18,
    cols: 5,
    rows: 7,
    backCurve: -0.22,
    tatterDepth: 0.09,
    stiffness: 32,
    damping: 6.4,
    windScale: 1.05,
  });
  backCape.mesh.position.set(0, 0.35, -0.18);
  skeleton.chest.add(backCape.mesh);
  skeleton.clothPanels.push(backCape);

  const tabardMat = createGriddCharMaterial({
    color: 0x323d73,
    map: textures.runeCloth,
    roughness: 0.78,
    metalness: 0.12,
    rimColor: 0x5eeeff,
    rimStrength: 0.38,
    side: THREE.DoubleSide,
  });
  const frontTabard = createClothPanel(tabardMat, {
    topWidth: 0.24,
    bottomWidth: 0.34,
    length: 0.58,
    cols: 3,
    rows: 5,
    backCurve: 0.05,
    tatterDepth: 0.05,
    stiffness: 38,
    damping: 7.5,
    windScale: 0.75,
    isFrontTabard: true,
  });
  frontTabard.mesh.position.set(0, 0.02, 0.21);
  skeleton.hips.add(frontTabard.mesh);
  skeleton.clothPanels.push(frontTabard);

  // --- VISIBLY SWAPPABLE ARMOR EVOLUTION LAYERS ---
  // Tier 2–4 Heavy Knight Plate Overlays
  const plateChestGroup = new THREE.Group();
  const heavyPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.31), armorMat);
  heavyPlate.position.set(0, 0.19, 0.04);
  const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 5, 8), goldMat);
  gorget.rotation.x = Math.PI / 2;
  gorget.position.y = 0.36;
  plateChestGroup.add(heavyPlate, gorget);
  plateChestGroup.visible = false;
  skeleton.chest.add(plateChestGroup);

  // Ashen King's Armor (Spiked Crimson-Black Plate with Glowing Ember Ribs!)
  const ashenChestGroup = new THREE.Group();
  const ashenPlateMat = createGriddCharMaterial({
    color: 0x3b131c,
    map: textures.weatheredMetal,
    roughness: 0.34,
    metalness: 0.82,
    emissive: 0x5c1118,
    emissiveIntensity: 0.45,
    rimColor: 0xff7b38,
    rimStrength: 0.52,
  });
  const emberTrimMat = new THREE.MeshStandardMaterial({
    color: 0xff8a38,
    emissive: 0xe63b1c,
    emissiveIntensity: 1.75,
    flatShading: true,
  });
  const ashenBreast = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.33), ashenPlateMat);
  ashenBreast.position.set(0, 0.2, 0.04);
  const ashenCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), emberTrimMat);
  ashenCore.position.set(0, 0.22, 0.21);
  const spikeL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 4), ashenPlateMat);
  spikeL.position.set(-0.36, 0.44, -0.02);
  spikeL.rotation.z = 0.55;
  const spikeR = spikeL.clone();
  spikeR.position.x = 0.36;
  spikeR.rotation.z = -0.55;
  ashenChestGroup.add(ashenBreast, ashenCore, spikeL, spikeR);
  ashenChestGroup.visible = false;
  skeleton.chest.add(ashenChestGroup);

  // Voidwalker Boots (Glowing Violet Greave Spurs)
  const voidBootsGroup = new THREE.Group();
  const voidBootMat = new THREE.MeshStandardMaterial({
    color: 0xc282ff,
    emissive: 0x7b29e6,
    emissiveIntensity: 1.6,
    flatShading: true,
  });
  const vSpurL = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), voidBootMat);
  vSpurL.position.set(0, -0.14, -0.09);
  skeleton.leftShin.add(vSpurL);
  const vSpurR = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), voidBootMat);
  vSpurR.position.set(0, -0.14, -0.09);
  skeleton.rightShin.add(vSpurR);
  // Track visibility via group hook (we toggle both spurs in updateWandererBladeVisual via voidBootsGroup userData)
  voidBootsGroup.userData = { spurs: [vSpurL, vSpurR] };
  voidBootsGroup.visible = false;
  vSpurL.visible = false;
  vSpurR.visible = false;
  skeleton.hips.add(voidBootsGroup);

  // Glowing Spell Focus / Runic Gauntlet Cuffs
  const runeGauntletsGroup = new THREE.Group();
  const cuffGlowL = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 4, 8), cyanGlowMat);
  cuffGlowL.rotation.x = Math.PI / 2;
  cuffGlowL.position.y = -0.18;
  cuffGlowL.visible = false;
  skeleton.leftForearm.add(cuffGlowL);
  const cuffGlowR = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 4, 8), cyanGlowMat);
  cuffGlowR.rotation.x = Math.PI / 2;
  cuffGlowR.position.y = -0.18;
  cuffGlowR.visible = false;
  skeleton.rightForearm.add(cuffGlowR);
  runeGauntletsGroup.userData = { cuffs: [cuffGlowL, cuffGlowR] };
  runeGauntletsGroup.visible = false;
  skeleton.chest.add(runeGauntletsGroup);

  // Starless Crown (Floating Spired Crown over Hood!)
  const starlessCrown = new THREE.Group();
  starlessCrown.position.set(0, 0.44, -0.01);
  const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.036, 5, 10), goldMat);
  crownBand.rotation.x = Math.PI / 2;
  starlessCrown.add(crownBand);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 4), goldMat);
    spire.position.set(Math.cos(a) * 0.23, 0.08, Math.sin(a) * 0.23);
    starlessCrown.add(spire);
  }
  starlessCrown.visible = false;
  skeleton.head.add(starlessCrown);

  // Celestial Aegis Shield mounted on Left Forearm!
  const celestialAegis = new THREE.Group();
  celestialAegis.position.set(-0.1, -0.14, 0.09);
  celestialAegis.rotation.y = -0.35;
  const aegisPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.07), armorMat);
  const aegisTrim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 4, 6), cyanGlowMat);
  aegisTrim.position.z = 0.045;
  const aegisCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), cyanGlowMat);
  aegisCore.position.z = 0.07;
  celestialAegis.add(aegisPlate, aegisTrim, aegisCore);
  celestialAegis.visible = false;
  skeleton.leftForearm.add(celestialAegis);

  // --- WEAPONS MOUNTED DIRECTLY IN RIGHT HAND (and Off-Hand Dagger in Left Hand!) ---
  const swordPivot = new THREE.Group();
  // Oriented so local +Z points forward out of the hand grip!
  swordPivot.position.set(0, -0.04, 0.04);
  skeleton.rightHand.add(swordPivot);

  const ironMat = createGriddCharMaterial({
    color: 0x9aa3ba,
    map: textures.weatheredMetal,
    roughness: 0.34,
    metalness: 0.84,
    rimColor: 0x8cc8ff,
    rimStrength: 0.36,
  });
  const hiltMat = createGriddCharMaterial({
    color: 0x523929,
    map: textures.stitchedLeather,
    roughness: 0.8,
    metalness: 0.18,
  });
  const moonMetalMat = createGriddCharMaterial({
    color: 0xdcf7ff,
    map: textures.weatheredMetal,
    emissive: 0x1fd8f7,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.9,
    rimColor: 0x8cf6ff,
    rimStrength: 0.55,
  });

  // 1. Damaged Wanderer Sword (notched dark iron blade with leather-wrapped grip & pommel)
  const damagedBlade = new THREE.Group();
  const dPommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), goldMat);
  dPommel.position.z = -0.18;
  const dGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.24, 6), hiltMat);
  dGrip.rotation.x = Math.PI / 2;
  dGrip.position.z = -0.04;
  const dGuard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.075), ironMat);
  dGuard.position.z = 0.09;
  const dBlade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.78), ironMat);
  dBlade.position.z = 0.5;
  const dTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), ironMat);
  dTip.rotation.x = Math.PI / 2;
  dTip.scale.set(1, 1, 0.42);
  dTip.position.set(0.008, 0, 1.0);
  damagedBlade.add(dPommel, dGrip, dGuard, dBlade, dTip);
  swordPivot.add(damagedBlade);

  // 2. Moonlit Blade (ornate silver-cyan blade with crescent crossguard)
  const moonlitBlade = new THREE.Group();
  const mGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.26, 6), hiltMat);
  mGrip.rotation.x = Math.PI / 2;
  const mGuard = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 5, 8, Math.PI), goldMat);
  mGuard.rotation.x = Math.PI / 2;
  mGuard.rotation.z = Math.PI;
  mGuard.position.z = 0.14;
  const mGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), cyanGlowMat);
  mGem.position.z = 0.14;
  const mBlade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.032, 1.1), moonMetalMat);
  mBlade.position.z = 0.72;
  const mTip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 4), moonMetalMat);
  mTip.rotation.x = Math.PI / 2;
  mTip.scale.set(1, 1, 0.4);
  mTip.position.z = 1.42;
  moonlitBlade.add(mGrip, mGuard, mGem, mBlade, mTip);
  swordPivot.add(moonlitBlade);

  // 3. Twin Whisper-Fang Daggers (Main-hand + Left-Hand Offhand!)
  const daggerMesh = new THREE.Group();
  const dagHilt = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.05), goldMat);
  dagHilt.position.z = 0.08;
  const dagBlade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.62, 4), moonMetalMat);
  dagBlade.rotation.x = Math.PI / 2;
  dagBlade.scale.set(1, 1, 0.42);
  dagBlade.position.z = 0.42;
  daggerMesh.add(dagHilt, dagBlade);
  daggerMesh.visible = false;
  swordPivot.add(daggerMesh);

  const offhandDaggerMesh = new THREE.Group();
  offhandDaggerMesh.position.set(0, -0.04, 0.04);
  const oHilt = dagHilt.clone();
  const oBlade = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.58, 4), ironMat);
  oBlade.rotation.x = Math.PI / 2;
  oBlade.scale.set(1, 1, 0.42);
  oBlade.position.z = 0.4;
  offhandDaggerMesh.add(oHilt, oBlade);
  offhandDaggerMesh.visible = false;
  skeleton.leftHand.add(offhandDaggerMesh);

  // 4. Heavy Forged War-Hammer
  const hammerMesh = new THREE.Group();
  const hamShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 1.42, 6), hiltMat);
  hamShaft.rotation.x = Math.PI / 2;
  hamShaft.position.z = 0.56;
  const hamHead = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.3), ironMat);
  hamHead.position.z = 1.24;
  const hamCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), emberTrimMat);
  hamCore.position.set(0, 0.04, 1.24);
  hammerMesh.add(hamShaft, hamHead, hamCore);
  hammerMesh.visible = false;
  swordPivot.add(hammerMesh);

  // 5. Long Piercing Astral Spear
  const spearMesh = new THREE.Group();
  const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 2.25, 6), hiltMat);
  spearShaft.rotation.x = Math.PI / 2;
  spearShaft.position.z = 0.85;
  const spearCollar = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), goldMat);
  spearCollar.position.z = 1.92;
  const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.56, 4), moonMetalMat);
  spearHead.rotation.x = Math.PI / 2;
  spearHead.scale.set(1, 1, 0.4);
  spearHead.position.z = 2.24;
  spearMesh.add(spearShaft, spearCollar, spearHead);
  spearMesh.visible = false;
  swordPivot.add(spearMesh);

  // 6. Astrum Conduit Staff
  const staffMesh = new THREE.Group();
  const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 1.88, 6), hiltMat);
  staffShaft.rotation.x = Math.PI / 2;
  staffShaft.position.z = 0.76;
  const staffRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 5, 8), goldMat);
  staffRing.position.z = 1.72;
  const staffGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), cyanGlowMat);
  staffGem.position.z = 1.72;
  staffMesh.add(staffShaft, staffRing, staffGem);
  staffMesh.visible = false;
  swordPivot.add(staffMesh);

  // 7. Moonfall Greatsword
  const greatswordMesh = new THREE.Group();
  const gsGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.36, 6), hiltMat);
  gsGrip.rotation.x = Math.PI / 2;
  const gsGuard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.12), goldMat);
  gsGuard.position.z = 0.22;
  const gsBlade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 1.56), moonMetalMat);
  gsBlade.position.z = 1.02;
  const gsTip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.44, 4), moonMetalMat);
  gsTip.rotation.x = Math.PI / 2;
  gsTip.scale.set(1, 1, 0.4);
  gsTip.position.z = 1.98;
  greatswordMesh.add(gsGrip, gsGuard, gsBlade, gsTip);
  greatswordMesh.visible = false;
  swordPivot.add(greatswordMesh);

  const forgeAura = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.1, 0),
    new THREE.MeshBasicMaterial({ color: 0xff9b42, transparent: true, opacity: 0 }),
  );
  forgeAura.position.set(0, 0.06, 0.78);
  swordPivot.add(forgeAura);

  damagedBlade.visible = initialWeapon === 'damaged_sword';
  moonlitBlade.visible = initialWeapon === 'moonlit_blade';

  // --- COMBAT FX OVERLAYS (Slash Trail Arc, Left-Hand Cast Rune Circle, Frost/Guard/Charge Rings) ---
  const slashGeo = new THREE.RingGeometry(0.92, 2.02, 12, 1, -Math.PI * 0.48, Math.PI * 0.96);
  const slashMat = new THREE.MeshBasicMaterial({
    color: initialWeapon === 'moonlit_blade' ? 0x22e6ff : 0xd4dcf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.rotation.z = -Math.PI / 2;
  slashArc.position.set(0, 1.12, 0.42);
  body.add(slashArc);

  const castRuneCircle = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.42, 10),
    new THREE.MeshBasicMaterial({
      color: 0x62f0ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  castRuneCircle.position.set(0, -0.06, 0.24);
  castRuneCircle.visible = false;
  skeleton.leftHand.add(castRuneCircle);

  const frostShield = new THREE.Mesh(
    new THREE.CylinderGeometry(1.18, 1.08, 2.05, 6, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x8ef5ff,
      emissive: 0x38d9ff,
      emissiveIntensity: 1.25,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      flatShading: true,
    }),
  );
  frostShield.position.y = 1.08;
  frostShield.visible = false;
  root.add(frostShield);

  const shadowCloakRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 1.18, 12),
    new THREE.MeshBasicMaterial({
      color: 0x9b59ff,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shadowCloakRing.rotation.x = -Math.PI / 2;
  shadowCloakRing.position.y = 0.08;
  shadowCloakRing.visible = false;
  root.add(shadowCloakRing);

  const guardAura = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 6),
    new THREE.MeshBasicMaterial({
      color: 0x62f0ff,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  guardAura.position.set(0, 1.18, 0.76);
  guardAura.visible = false;
  body.add(guardAura);

  const chargeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.98, 14),
    new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  chargeRing.rotation.x = -Math.PI / 2;
  chargeRing.position.y = 0.09;
  chargeRing.visible = false;
  root.add(chargeRing);

  return {
    root,
    body,
    skeleton,
    cloakMat,
    armorMat,
    swordPivot,
    damagedBlade,
    moonlitBlade,
    daggerMesh,
    offhandDaggerMesh,
    hammerMesh,
    spearMesh,
    staffMesh,
    greatswordMesh,
    plateChestGroup,
    ashenChestGroup,
    voidBootsGroup,
    runeGauntletsGroup,
    pendantGlow,
    slashArc,
    castRuneCircle,
    frostShield,
    guardAura,
    chargeRing,
    forgeAura,
    starlessCrown,
    celestialAegis,
    shadowCloakRing,
  };
}

// =========================================================================
// 2. COMPANION RIG: LANTERN-KEEPER LYRA
// =========================================================================

export function buildCompanionModel(textures: TexturePack): CompanionRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  addContactShadow(root, 0.78, textures);

  const skeleton = createHumanoidSkeleton(body, {
    hipY: 0.82,
    hipWidth: 0.22,
    lowerSpineH: 0.19,
    chestH: 0.3,
    shoulderW: 0.3,
    upperArmL: 0.26,
    forearmL: 0.24,
    thighL: 0.38,
    shinL: 0.38,
    neckH: 0.09,
  });

  const cloakMat = createGriddCharMaterial({
    color: 0x24426b,
    map: textures.wovenCloak,
    roughness: 0.78,
    metalness: 0.08,
    rimColor: 0x62f2ff,
    rimStrength: 0.45,
    side: THREE.DoubleSide,
  });
  const scarfMat = createGriddCharMaterial({
    color: 0x45a3bd,
    map: textures.runeCloth,
    emissive: 0x164f63,
    emissiveIntensity: 0.4,
    roughness: 0.65,
    rimColor: 0x8ef7ff,
    rimStrength: 0.42,
    side: THREE.DoubleSide,
  });
  const leatherMat = createGriddCharMaterial({
    color: 0x3b2c2a,
    map: textures.stitchedLeather,
    roughness: 0.8,
  });

  dressHumanoidLimbs(
    skeleton,
    {
      sleeve: cloakMat,
      gauntlet: leatherMat,
      trouser: leatherMat,
      boot: leatherMat,
    },
    0.88,
  );

  const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.46, 7), cloakMat);
  tunic.position.y = 0.18;
  skeleton.lowerSpine.add(tunic);

  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 5, 8), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.y = 0.3;
  skeleton.chest.add(scarfCollar);

  buildSculptedHoodedHead(skeleton.head, cloakMat, scarfMat, 0x9cf7ff, false, 0.9);

  // Flowing vertex-cloth scout cape + scarf tail
  const cape = createClothPanel(cloakMat, {
    topWidth: 0.44,
    bottomWidth: 0.76,
    length: 0.98,
    cols: 4,
    rows: 6,
    backCurve: -0.18,
    tatterDepth: 0.07,
  });
  cape.mesh.position.set(0, 0.29, -0.15);
  skeleton.chest.add(cape.mesh);
  skeleton.clothPanels.push(cape);

  // Lantern Staff mounted cleanly in Right Hand
  const staff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.04, 1.85, 5),
    leatherMat,
  );
  staff.position.set(0, 0.32, 0.06);
  const crook = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.025, 4, 8, Math.PI * 1.2),
    leatherMat,
  );
  crook.position.set(0, 1.28, 0.14);
  const lanternOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.15, 0),
    new THREE.MeshBasicMaterial({ color: 0x7cf5ff }),
  );
  lanternOrb.position.set(0, 1.18, 0.22);
  const lanternLight = new THREE.PointLight(0x5be8ff, 4.2, 12, 1.7);
  lanternLight.position.set(0, 1.2, 0.3);
  skeleton.rightHand.add(staff, crook, lanternOrb, lanternLight);

  return { root, body, skeleton, lanternOrb, lanternLight };
}

// =========================================================================
// 3. DETAILED ARTICULATED NPCS (Mages, Blacksmiths, Elders, Villagers)
// =========================================================================

function registerNpcRig(
  root: THREE.Group,
  skeleton: HumanoidSkeleton,
  role: NpcAnimRole,
  extra?: Partial<NpcAnimRig>,
): THREE.Group {
  const rig: NpcAnimRig = {
    root,
    skeleton,
    role,
    phaseOffset: Math.random() * Math.PI * 2,
    ...extra,
  };
  root.userData.npcAnimRig = rig;
  return root;
}

function buildSculptedHumanFace(
  headGroup: THREE.Group,
  skinColor: number,
  hairColor: number,
  hasBeard: boolean,
  hatStyle: 'none' | 'shawl' | 'smith_cap' | 'reeve_helm' | 'artisan_band' | 'scholar_cap',
  hatMat: THREE.Material,
  metalMat?: THREE.Material,
): void {
  const skinMat = createGriddCharMaterial({
    color: skinColor,
    roughness: 0.78,
    rimColor: 0xffd4a3,
    rimStrength: 0.22,
  });
  const hairMat = createGriddCharMaterial({
    color: hairColor,
    roughness: 0.88,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1726 });

  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.175, 1), skinMat);
  cranium.scale.set(0.9, 1.08, 0.94);
  cranium.position.y = 0.15;
  cranium.castShadow = true;
  headGroup.add(cranium);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 4), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.14, 0.17);
  headGroup.add(nose);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.02), eyeMat);
  eyeL.position.set(-0.06, 0.17, 0.155);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.06;
  headGroup.add(eyeL, eyeR);

  if (hasBeard) {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 5), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 0.0, 0.09);
    headGroup.add(beard);
  }

  if (hatStyle === 'shawl') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.42, 7), hatMat);
    hood.position.set(0, 0.26, -0.05);
    hood.rotation.x = -0.28;
    headGroup.add(hood);
  } else if (hatStyle === 'reeve_helm' && metalMat) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.58),
      metalMat,
    );
    dome.position.y = 0.19;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.25, 0.04, 7), metalMat);
    brim.position.y = 0.2;
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.24), hatMat);
    plume.position.set(0, 0.36, -0.04);
    headGroup.add(dome, brim, plume);
  } else if (hatStyle === 'smith_cap') {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat,
    );
    hair.position.y = 0.19;
    headGroup.add(hair);
  } else if (hatStyle === 'artisan_band') {
    const hair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 0), hairMat);
    hair.position.set(0, 0.19, -0.05);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.025, 4, 8), hatMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.22;
    headGroup.add(hair, band);
  } else if (hatStyle === 'scholar_cap') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.14, 6), hatMat);
    cap.position.y = 0.3;
    headGroup.add(cap);
  }
}

// Helper for Wandering Mages (Tall tattered hood, layered rune robes, vertex cloth, glowing staff & hovering orb)
function buildWanderingMageBase(
  textures: TexturePack,
  opts: {
    robeColor: number;
    emissiveColor: number;
    glowColor: number;
    rimColor: number;
    scale: number;
    hasHalo?: boolean;
    hasStaff?: boolean;
    staffLeft?: boolean;
    hasChestSeam?: boolean;
  },
): THREE.Group {
  const root = new THREE.Group();
  const s = opts.scale;
  addContactShadow(root, 0.95 * s, textures);

  const skel = createHumanoidSkeleton(root, {
    hipY: 0.95 * s,
    hipWidth: 0.24 * s,
    lowerSpineH: 0.22 * s,
    chestH: 0.36 * s,
    shoulderW: 0.34 * s,
    upperArmL: 0.3 * s,
    forearmL: 0.28 * s,
    thighL: 0.44 * s,
    shinL: 0.44 * s,
    neckH: 0.1 * s,
  });

  const robeMat = createGriddCharMaterial({
    color: opts.robeColor,
    map: textures.runeCloth,
    emissive: opts.emissiveColor,
    emissiveIntensity: 0.45,
    roughness: 0.76,
    rimColor: opts.rimColor,
    rimStrength: 0.48,
    side: THREE.DoubleSide,
  });
  const trimMat = createGriddCharMaterial({
    color: opts.robeColor,
    map: textures.wovenCloak,
    roughness: 0.82,
    rimColor: opts.rimColor,
    rimStrength: 0.35,
    side: THREE.DoubleSide,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: opts.glowColor,
    emissive: opts.glowColor,
    emissiveIntensity: 1.85,
    roughness: 0.2,
    flatShading: true,
  });
  const woodMat = createGriddCharMaterial({
    color: 0x453024,
    map: textures.bark,
    roughness: 0.88,
  });

  dressHumanoidLimbs(
    skel,
    {
      sleeve: robeMat,
      gauntlet: trimMat,
      trouser: trimMat,
      boot: woodMat,
    },
    s,
  );

  // Sculpted layered lower robe skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.56 * s, 1.05 * s, 8), robeMat);
  skirt.position.y = -0.36 * s;
  skirt.castShadow = true;
  skel.hips.add(skirt);

  // Chest & draped layered mage shawl
  const chestMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.2 * s, 0.46 * s, 7), robeMat);
  chestMesh.position.y = 0.16 * s;
  skel.chest.add(chestMesh);

  const shawl = new THREE.Mesh(new THREE.ConeGeometry(0.46 * s, 0.34 * s, 8), trimMat);
  shawl.position.y = 0.3 * s;
  skel.chest.add(shawl);

  // Tall tattered pointed mage hood
  buildSculptedHoodedHead(skel.head, robeMat, trimMat, opts.glowColor, true, s * 1.08);

  // Real-time Vertex Cloth: Long rune-stitched back cloak + front stole
  const backCloak = createClothPanel(robeMat, {
    topWidth: 0.52 * s,
    bottomWidth: 0.94 * s,
    length: 1.38 * s,
    cols: 5,
    rows: 7,
    backCurve: -0.24 * s,
    tatterDepth: 0.12 * s,
    windScale: 1.25,
  });
  backCloak.mesh.position.set(0, 0.34 * s, -0.17 * s);
  skel.chest.add(backCloak.mesh);
  skel.clothPanels.push(backCloak);

  const frontStole = createClothPanel(robeMat, {
    topWidth: 0.22 * s,
    bottomWidth: 0.28 * s,
    length: 0.95 * s,
    cols: 3,
    rows: 6,
    backCurve: 0.08 * s,
    tatterDepth: 0.08 * s,
    isFrontTabard: true,
  });
  frontStole.mesh.position.set(0, 0.32 * s, 0.22 * s);
  skel.chest.add(frontStole.mesh);
  skel.clothPanels.push(frontStole);

  if (opts.hasChestSeam) {
    const seam = new THREE.Mesh(new THREE.OctahedronGeometry(0.14 * s, 0), glowMat);
    seam.position.set(0, 0.22 * s, 0.24 * s);
    skel.chest.add(seam);
  }

  let haloMesh: THREE.Object3D | undefined;
  if (opts.hasHalo) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58 * s, 0.042 * s, 5, 12), glowMat);
    halo.position.set(0, 0.24 * s, -0.3 * s);
    skel.head.add(halo);
    haloMesh = halo;
  }

  let orbMesh: THREE.Object3D | undefined;
  if (opts.hasStaff !== false) {
    const hand = opts.staffLeft ? skel.leftHand : skel.rightHand;
    const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * s, 0.05 * s, 2.15 * s, 6), woodMat);
    staffShaft.position.set(0, 0.38 * s, 0.06 * s);
    const prongRing = new THREE.Mesh(new THREE.TorusGeometry(0.18 * s, 0.03 * s, 4, 8), glowMat);
    prongRing.position.set(0, 1.54 * s, 0.06 * s);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 * s, 0), glowMat);
    orb.position.set(0, 1.54 * s, 0.06 * s);
    hand.add(staffShaft, prongRing, orb);
    orbMesh = orb;
  } else {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 * s, 0), glowMat);
    orb.position.set(0, 0.12 * s, 0.22 * s);
    skel.leftHand.add(orb);
    orbMesh = orb;
  }

  return registerNpcRig(root, skel, 'mage', { npcSlot: 'elder', orbMesh, haloMesh });
}

export function buildBlueHermitNpc(textures: TexturePack): THREE.Group {
  return buildWanderingMageBase(textures, {
    robeColor: 0x1c4282,
    emissiveColor: 0x0b1f48,
    glowColor: 0x52f0ff,
    rimColor: 0x52f0ff,
    scale: 1.04,
    hasStaff: true,
  });
}

export function buildRiverSeerNpc(textures: TexturePack): THREE.Group {
  return buildWanderingMageBase(textures, {
    robeColor: 0x1b4d63,
    emissiveColor: 0x0e2a3d,
    glowColor: 0x9cf7ff,
    rimColor: 0x7ef5ff,
    scale: 1.08,
    hasHalo: true,
    hasStaff: true,
    staffLeft: true,
  });
}

export function buildStarlessOneNpc(textures: TexturePack): THREE.Group {
  return buildWanderingMageBase(textures, {
    robeColor: 0x130e2c,
    emissiveColor: 0x261452,
    glowColor: 0x7df5ff,
    rimColor: 0xb87dff,
    scale: 1.24,
    hasHalo: true,
    hasStaff: false,
  });
}

export function buildBrokenTwinNpc(textures: TexturePack): THREE.Group {
  return buildWanderingMageBase(textures, {
    robeColor: 0x352759,
    emissiveColor: 0x231445,
    glowColor: 0xc27bff,
    rimColor: 0x7cf2ff,
    scale: 1.02,
    hasHalo: true,
    hasChestSeam: true,
    hasStaff: false,
  });
}

// Blacksmith NPC (Brannick Ironveil — muscular arms, rolled sleeves, heavy leather apron, beard, tongs & forging hammer!)
export function buildBrannickNpc(textures: TexturePack): THREE.Group {
  const root = new THREE.Group();
  addContactShadow(root, 1.0, textures);

  const skel = createHumanoidSkeleton(root, {
    hipY: 0.9,
    hipWidth: 0.32,
    lowerSpineH: 0.24,
    chestH: 0.4,
    shoulderW: 0.44,
    upperArmL: 0.32,
    forearmL: 0.3,
    thighL: 0.42,
    shinL: 0.42,
    neckH: 0.1,
  });

  const tunicMat = createGriddCharMaterial({
    color: 0x382a27,
    map: textures.wovenCloak,
    roughness: 0.9,
    rimColor: 0xffa652,
    rimStrength: 0.36,
  });
  const apronMat = createGriddCharMaterial({
    color: 0x633f28,
    map: textures.stitchedLeather,
    roughness: 0.78,
    metalness: 0.12,
    rimColor: 0xffa652,
    rimStrength: 0.32,
    side: THREE.DoubleSide,
  });
  const skinMat = createGriddCharMaterial({
    color: 0xc49c82,
    roughness: 0.76,
    rimColor: 0xffb36b,
    rimStrength: 0.28,
  });
  const steelMat = createGriddCharMaterial({
    color: 0x9aa3ba,
    map: textures.weatheredMetal,
    roughness: 0.3,
    metalness: 0.85,
    rimColor: 0xffb866,
    rimStrength: 0.42,
  });

  // Rolled-up sleeves -> muscular bare forearms + leather gloves!
  dressHumanoidLimbs(
    skel,
    {
      sleeve: tunicMat,
      gauntlet: skinMat,
      trouser: tunicMat,
      boot: apronMat,
    },
    1.12,
  );

  // Broad muscular chest & soot-stained tunic
  const chestBox = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.44, 7), tunicMat);
  chestBox.position.y = 0.2;
  chestBox.scale.set(1.12, 1, 0.88);
  chestBox.castShadow = true;
  skel.chest.add(chestBox);

  // Heavy Stitched Leather Blacksmith Apron (bib + real-time cloth lower flap!)
  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.08), apronMat);
  bib.position.set(0, 0.18, 0.25);
  skel.chest.add(bib);

  const apronFlap = createClothPanel(apronMat, {
    topWidth: 0.42,
    bottomWidth: 0.48,
    length: 0.64,
    cols: 3,
    rows: 5,
    backCurve: 0.05,
    tatterDepth: 0.03,
    stiffness: 42,
    damping: 8,
    isFrontTabard: true,
  });
  apronFlap.mesh.position.set(0, 0.02, 0.24);
  skel.hips.add(apronFlap.mesh);
  skel.clothPanels.push(apronFlap);

  buildSculptedHumanFace(skel.head, 0xc49c82, 0xa8aebf, true, 'smith_cap', apronMat);

  // Forging Hammer in Right Hand!
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.72, 5), apronMat);
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.28;
  const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.36), steelMat);
  hHead.position.z = 0.64;
  skel.rightHand.add(handle, hHead);

  // Iron Tongs + Glowing Ember Ingot in Left Hand!
  const tongs = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.56), steelMat);
  tongs.position.z = 0.26;
  const hotBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.06, 0.1),
    new THREE.MeshStandardMaterial({
      color: 0xffa638,
      emissive: 0xff5a1a,
      emissiveIntensity: 2.0,
      flatShading: true,
    }),
  );
  hotBar.position.z = 0.54;
  skel.leftHand.add(tongs, hotBar);

  return registerNpcRig(root, skel, 'blacksmith', {
    npcSlot: 'blacksmith',
    hammerImpactOffset: new THREE.Vector3(0.15, 0.92, 0.72),
  });
}

// Village Elder NPC (Elder Maren — layered shawl, hood, lantern, expressive conversational gestures)
export function buildElderNpc(textures: TexturePack): THREE.Group {
  const root = new THREE.Group();
  addContactShadow(root, 0.85, textures);

  const skel = createHumanoidSkeleton(root, {
    hipY: 0.84,
    hipWidth: 0.23,
    lowerSpineH: 0.2,
    chestH: 0.32,
    shoulderW: 0.32,
    upperArmL: 0.28,
    forearmL: 0.26,
    thighL: 0.4,
    shinL: 0.4,
    neckH: 0.09,
  });

  const coatMat = createGriddCharMaterial({
    color: 0x5c463d,
    map: textures.wovenCloak,
    roughness: 0.88,
    rimColor: 0xf2bc6d,
    rimStrength: 0.34,
    side: THREE.DoubleSide,
  });
  const shawlMat = createGriddCharMaterial({
    color: 0x7d5d47,
    map: textures.wovenCloak,
    roughness: 0.85,
    rimColor: 0xffcf82,
    rimStrength: 0.36,
    side: THREE.DoubleSide,
  });
  const bootMat = createGriddCharMaterial({
    color: 0x2e221e,
    map: textures.stitchedLeather,
    roughness: 0.82,
  });

  dressHumanoidLimbs(
    skel,
    { sleeve: coatMat, gauntlet: bootMat, trouser: coatMat, boot: bootMat },
    0.92,
  );

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.44, 0.92, 7), coatMat);
  robe.position.y = -0.32;
  skel.hips.add(robe);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.38, 7), coatMat);
  torso.position.y = 0.16;
  skel.chest.add(torso);

  const shawl = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 7), shawlMat);
  shawl.position.y = 0.28;
  skel.chest.add(shawl);

  buildSculptedHumanFace(skel.head, 0xc7b09e, 0xd4d0c8, false, 'shawl', shawlMat);

  const cape = createClothPanel(shawlMat, {
    topWidth: 0.46,
    bottomWidth: 0.72,
    length: 0.92,
    cols: 4,
    rows: 5,
    backCurve: -0.16,
    tatterDepth: 0.04,
  });
  cape.mesh.position.set(0, 0.28, -0.16);
  skel.chest.add(cape.mesh);
  skel.clothPanels.push(cape);

  // Warm Amber Hand Lantern in Right Hand
  const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 5), bootMat);
  lanternFrame.position.set(0, -0.14, 0.14);
  const lanternCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffd282,
      emissive: 0xe69238,
      emissiveIntensity: 1.9,
      flatShading: true,
    }),
  );
  lanternCore.position.set(0, -0.14, 0.14);
  skel.rightHand.add(lanternFrame, lanternCore);

  return registerNpcRig(root, skel, 'villager', { npcSlot: 'elder' });
}

// Settlement Townsfolk NPCs (Reeve Aldric, Artisan Orla, Steward, Blacksmith Torven)
export function buildTownsfolkNpc(
  textures: TexturePack,
  role: 'reeve' | 'craftswoman' | 'steward' | 'torven',
): THREE.Group {
  if (role === 'torven') {
    const g = buildBrannickNpc(textures);
    // Attach Torven's local village anvil & forge light right in front of his hammer swing
    const anvilMat = createGriddCharMaterial({
      color: 0x3b4054,
      map: textures.weatheredMetal,
      roughness: 0.4,
      metalness: 0.84,
    });
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.66, 0.52), anvilMat);
    anvil.position.set(0.22, 0.33, 0.82);
    const forgeGlow = new THREE.PointLight(0xff8432, 3.8, 9, 1.6);
    forgeGlow.position.set(0.22, 1.15, 0.82);
    g.add(anvil, forgeGlow);
    return g;
  }

  const root = new THREE.Group();
  addContactShadow(root, 0.88, textures);

  const skel = createHumanoidSkeleton(root, {
    hipY: 0.88,
    hipWidth: 0.25,
    lowerSpineH: 0.21,
    chestH: 0.34,
    shoulderW: 0.36,
    upperArmL: 0.3,
    forearmL: 0.28,
    thighL: 0.42,
    shinL: 0.42,
    neckH: 0.09,
  });

  const coatColor = role === 'reeve' ? 0x522532 : role === 'craftswoman' ? 0x2a4e59 : 0x2f3c6b;
  const accentColor = role === 'reeve' ? 0xe89b45 : role === 'craftswoman' ? 0x5be8ff : 0x9cc8ff;

  const coatMat = createGriddCharMaterial({
    color: coatColor,
    map: textures.wovenCloak,
    roughness: 0.82,
    rimColor: accentColor,
    rimStrength: 0.36,
    side: THREE.DoubleSide,
  });
  const leatherMat = createGriddCharMaterial({
    color: 0x3f2e28,
    map: textures.stitchedLeather,
    roughness: 0.78,
  });
  const steelMat = createGriddCharMaterial({
    color: 0x8d97b5,
    map: textures.weatheredMetal,
    roughness: 0.34,
    metalness: 0.82,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.8,
    roughness: 0.3,
    flatShading: true,
  });

  dressHumanoidLimbs(
    skel,
    {
      sleeve: coatMat,
      gauntlet: role === 'reeve' ? steelMat : leatherMat,
      trouser: leatherMat,
      boot: leatherMat,
      pauldron: role === 'reeve' ? steelMat : undefined,
    },
    0.98,
  );

  const chestMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.36, 7), coatMat);
  chestMesh.position.y = 0.17;
  skel.chest.add(chestMesh);

  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), accMat);
  emblem.position.set(0, 0.22, 0.22);
  skel.chest.add(emblem);

  // Flowing cloak on every settlement leader
  const cloak = createClothPanel(coatMat, {
    topWidth: 0.48,
    bottomWidth: 0.78,
    length: 1.02,
    cols: 4,
    rows: 6,
    backCurve: -0.18,
    tatterDepth: 0.05,
  });
  cloak.mesh.position.set(0, 0.32, -0.16);
  skel.chest.add(cloak.mesh);
  skel.clothPanels.push(cloak);

  if (role === 'reeve') {
    buildSculptedHumanFace(skel.head, 0xc7a790, 0x45352c, true, 'reeve_helm', accMat, steelMat);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.3, 5), leatherMat);
    pole.position.set(0, 0.55, 0.08);
    const axe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.32), steelMat);
    axe.position.set(0, 1.52, 0.18);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 4), steelMat);
    spike.position.set(0, 1.85, 0.08);
    skel.rightHand.add(pole, axe, spike);
    return registerNpcRig(root, skel, 'reeve', { npcSlot: 'guard' });
  }

  if (role === 'craftswoman') {
    buildSculptedHumanFace(skel.head, 0xd4b6a0, 0x2a1f36, false, 'artisan_band', accMat);
    const stall = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.72, 0.62),
      createGriddCharMaterial({ color: 0x5c4132, map: textures.timber, roughness: 0.86 }),
    );
    stall.position.set(-0.98, 0.36, 0.38);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), accMat);
    gem.position.set(-0.98, 0.9, 0.38);
    root.add(stall, gem);
    return registerNpcRig(root, skel, 'villager', { npcSlot: 'blacksmith', orbMesh: gem });
  }

  // Steward
  buildSculptedHumanFace(skel.head, 0xc9b4a4, 0x6b6f82, true, 'scholar_cap', coatMat);
  const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.3), leatherMat);
  ledger.position.set(0, 0.02, 0.14);
  skel.rightHand.add(ledger);
  return registerNpcRig(root, skel, 'villager', { npcSlot: 'villager' });
}
