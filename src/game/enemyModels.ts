import * as THREE from 'three';
import {
  createClothPanel,
  createGriddCharMaterial,
  createHumanoidSkeleton,
  type ClothPanel,
  type HumanoidSkeleton,
  type QuadrupedSkeleton,
} from './characterSystem';
import { createOverheadHealthBar, type OverheadHealthBar } from './npcAssets';
import type { TexturePack } from './textures';

export type EnemyKind =
  | 'forest_skeleton'
  | 'corrupted_wolf'
  | 'shadow_spirit'
  | 'giant_bat'
  | 'rogue_dark_mage'
  | 'ash_troll'
  | 'possessed_warrior'
  | 'hollow_stag'
  | 'gravekeeper'
  // Act II
  | 'drowned_skeleton'
  | 'mist_wraith'
  | 'river_troll'
  | 'corrupted_fisherman'
  | 'mountain_troll'
  | 'armored_skeleton'
  | 'mountain_beast'
  | 'dark_apprentice'
  | 'faceless_king'
  // Act III
  | 'astral_wolf'
  | 'void_knight'
  | 'floating_shadow'
  | 'celestial_guardian'
  | 'mirror_wanderer'
  // Act IV
  | 'ember_knight'
  | 'moon_cursed_skeleton'
  | 'corrupted_troll'
  | 'astral_dark_mage'
  | 'hollow_moon'
  | 'hollow_sun'
  | 'hollow_gaze'
  // Roaming Celestial Fusion Mini-Bosses
  | 'eclipse_conjoined'
  | 'crescent_herald'
  // Additions #1-#4 (Frozen Tomb, Long Stretch, Volcano Citadel)
  | 'frost_golem'
  | 'frost_minion'
  | 'magma_golem'
  | 'rock_golem'
  | 'orc_warrior'
  | 'flame_skeleton'
  | 'flame_skeleton_leader'
  | 'corrupted_armor_guard'
  | 'lava_queen'
  // Act V: 100km Frontier Bosses
  | 'crypt_warden'
  | 'cinder_colossus'
  | 'astral_sentinel'
  | 'architect_of_fractures';

export interface EnemyVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  skeleton?: HumanoidSkeleton;
  quadruped?: QuadrupedSkeleton;
  clothPanels: ClothPanel[];
  hunched?: boolean;
  levitating?: boolean;
  weaponPivot?: THREE.Group;
  shieldMesh?: THREE.Group;
  telegraphRing?: THREE.Mesh;
  buffRing?: THREE.Mesh;
  hpBar?: OverheadHealthBar;
  leftWing?: THREE.Group;
  rightWing?: THREE.Group;
  crown?: THREE.Object3D;
  halo?: THREE.Object3D;
  pupil?: THREE.Mesh;
  outerRings?: THREE.Group;
  flashMaterials: THREE.MeshStandardMaterial[];
}

const SHIELD_BEARER_KINDS = new Set<EnemyKind>([
  'armored_skeleton',
  'void_knight',
  'ember_knight',
  'possessed_warrior',
  'drowned_skeleton',
  'moon_cursed_skeleton',
  'corrupted_armor_guard',
  'astral_sentinel',
]);

function addContactShadow(parent: THREE.Object3D, radius: number, textures: TexturePack): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  parent.add(shadow);
  return shadow;
}

/**
 * Builds an anatomical skeletal skull (cranium, cheekbones, hinged jawbone, sunken glowing eyes).
 */
function attachSkull(
  head: THREE.Group,
  boneMat: THREE.Material,
  eyeColor: number,
  scale = 1,
): void {
  const s = scale;
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x07050f });
  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: eyeColor });

  const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 * s, 1), boneMat);
  cranium.scale.set(0.92, 1.05, 1.02);
  cranium.position.set(0, 0.16 * s, -0.01 * s);
  cranium.castShadow = true;
  head.add(cranium);

  // Cheekbone ridge & nose cavity
  const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.08 * s, 0.14 * s), boneMat);
  cheek.position.set(0, 0.11 * s, 0.09 * s);
  head.add(cheek);

  // Hinged jawbone with teeth ridge
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.17 * s, 0.09 * s, 0.15 * s), boneMat);
  jaw.position.set(0, 0.03 * s, 0.08 * s);
  jaw.rotation.x = 0.14;
  head.add(jaw);

  // Sunken eye sockets + glowing embers/cyan orbs
  const sockGeo = new THREE.BoxGeometry(0.068 * s, 0.064 * s, 0.05 * s);
  const eyeGeo = new THREE.OctahedronGeometry(0.028 * s, 0);
  [-1, 1].forEach((side) => {
    const sock = new THREE.Mesh(sockGeo, socketMat);
    sock.position.set(side * 0.064 * s, 0.16 * s, 0.155 * s);
    const orb = new THREE.Mesh(eyeGeo, eyeGlowMat);
    orb.position.set(side * 0.064 * s, 0.16 * s, 0.185 * s);
    head.add(sock, orb);
  });
}

/**
 * Builds an anatomical ribcage + vertebrae spine + bone limbs on a HumanoidSkeleton.
 */
function buildSkeletonBody(
  skel: HumanoidSkeleton,
  boneMat: THREE.Material,
  armorMat: THREE.Material | null,
  s = 1,
): void {
  // Pelvis & lumbar vertebrae
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.12 * s, 0.18 * s), boneMat);
  skel.hips.add(pelvis);

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * s, 0.06 * s, 0.56 * s, 5), boneMat);
  spine.position.y = 0.26 * s;
  skel.lowerSpine.add(spine);

  // Arched 3-tier ribcage
  const ribSizes = [
    { y: 0.06, w: 0.28, d: 0.18 },
    { y: 0.17, w: 0.34, d: 0.22 },
    { y: 0.28, w: 0.36, d: 0.22 },
  ];
  for (const r of ribSizes) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r.w * 0.45 * s, 0.028 * s, 4, 8), boneMat);
    rib.rotation.x = Math.PI / 2;
    rib.scale.set(1.15, r.d / r.w, 1);
    rib.position.set(0, r.y * s, 0.03 * s);
    skel.chest.add(rib);
  }
  const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.28 * s, 0.05 * s), boneMat);
  sternum.position.set(0, 0.17 * s, 0.13 * s);
  skel.chest.add(sternum);

  // Collarbones
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.045 * s, 0.06 * s), boneMat);
  collar.position.set(0, 0.33 * s, 0.04 * s);
  skel.chest.add(collar);

  // Articulated bone arms & legs
  const boneLimb = new THREE.CylinderGeometry(0.042 * s, 0.036 * s, 0.32 * s, 5);
  const boneLeg = new THREE.CylinderGeometry(0.052 * s, 0.042 * s, 0.42 * s, 5);
  const jointKnob = new THREE.OctahedronGeometry(0.055 * s, 0);

  [skel.leftUpperArm, skel.rightUpperArm].forEach((u) => {
    const b = new THREE.Mesh(boneLimb, boneMat);
    b.position.y = -0.15 * s;
    const j = new THREE.Mesh(jointKnob, boneMat);
    u.add(b, j);
  });
  [skel.leftForearm, skel.rightForearm].forEach((f) => {
    const b = new THREE.Mesh(boneLimb, boneMat);
    b.position.y = -0.14 * s;
    f.add(b);
  });
  [skel.leftThigh, skel.rightThigh].forEach((th) => {
    const b = new THREE.Mesh(boneLeg, boneMat);
    b.position.y = -0.21 * s;
    th.add(b);
  });
  [skel.leftShin, skel.rightShin].forEach((sh) => {
    const b = new THREE.Mesh(boneLeg, boneMat);
    b.position.y = -0.2 * s;
    const k = new THREE.Mesh(jointKnob, boneMat);
    sh.add(b, k);
  });
  const footGeo = new THREE.BoxGeometry(0.11 * s, 0.06 * s, 0.22 * s);
  [skel.leftFoot, skel.rightFoot].forEach((ft) => {
    const m = new THREE.Mesh(footGeo, boneMat);
    m.position.set(0, -0.02 * s, 0.05 * s);
    ft.add(m);
  });

  // Optional rusted pauldrons & breastplate scraps for armored undead
  if (armorMat) {
    const pGeo = new THREE.SphereGeometry(0.14 * s, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const pL = new THREE.Mesh(pGeo, armorMat);
    pL.position.set(-0.02 * s, 0.05 * s, 0);
    pL.rotation.z = 0.35;
    skel.leftUpperArm.add(pL);
    const pR = new THREE.Mesh(pGeo, armorMat);
    pR.position.set(0.02 * s, 0.05 * s, 0);
    pR.rotation.z = -0.35;
    skel.rightUpperArm.add(pR);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.24 * s, 0.22 * s), armorMat);
    plate.position.set(0, 0.19 * s, 0.04 * s);
    skel.chest.add(plate);
  }
}

/**
 * Helper to dress heavy knight / boss armored limbs cleanly.
 */
function buildArmoredLimbs(
  skel: HumanoidSkeleton,
  plateMat: THREE.Material,
  accentMat: THREE.Material,
  scale = 1,
): void {
  const s = scale;
  const uGeo = new THREE.CylinderGeometry(0.11 * s, 0.09 * s, 0.34 * s, 6);
  const fGeo = new THREE.CylinderGeometry(0.095 * s, 0.075 * s, 0.32 * s, 6);
  const thGeo = new THREE.CylinderGeometry(0.135 * s, 0.105 * s, 0.46 * s, 6);
  const shGeo = new THREE.CylinderGeometry(0.105 * s, 0.08 * s, 0.44 * s, 6);
  const pauldronGeo = new THREE.SphereGeometry(0.19 * s, 6, 5, 0, Math.PI * 2, 0, Math.PI * 0.65);

  [
    { u: skel.leftUpperArm, f: skel.leftForearm, side: -1 },
    { u: skel.rightUpperArm, f: skel.rightForearm, side: 1 },
  ].forEach(({ u, f, side }) => {
    const um = new THREE.Mesh(uGeo, plateMat);
    um.position.y = -0.16 * s;
    const pm = new THREE.Mesh(pauldronGeo, accentMat);
    pm.position.set(side * 0.04 * s, 0.06 * s, 0);
    pm.rotation.z = -side * 0.42;
    pm.castShadow = true;
    const fm = new THREE.Mesh(fGeo, plateMat);
    fm.position.y = -0.15 * s;
    u.add(um, pm);
    f.add(fm);
  });

  [
    { th: skel.leftThigh, sh: skel.leftShin, ft: skel.leftFoot },
    { th: skel.rightThigh, sh: skel.rightShin, ft: skel.rightFoot },
  ].forEach(({ th, sh, ft }) => {
    const tm = new THREE.Mesh(thGeo, plateMat);
    tm.position.y = -0.22 * s;
    const sm = new THREE.Mesh(shGeo, plateMat);
    sm.position.y = -0.21 * s;
    const knee = new THREE.Mesh(new THREE.OctahedronGeometry(0.085 * s, 0), accentMat);
    knee.position.set(0, 0.02 * s, 0.1 * s);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.12 * s, 0.3 * s), plateMat);
    boot.position.set(0, -0.03 * s, 0.07 * s);
    th.add(tm);
    sh.add(sm, knee);
    ft.add(boot);
  });
}

export function buildEnemyVisual(kind: EnemyKind, textures: TexturePack): EnemyVisualRig {
  const rig = buildEnemyVisualBase(kind, textures);

  const isLarge =
    kind === 'mountain_troll' ||
    kind === 'river_troll' ||
    kind === 'ash_troll' ||
    kind === 'corrupted_troll' ||
    kind === 'hollow_stag' ||
    kind === 'gravekeeper' ||
    kind === 'faceless_king' ||
    kind === 'hollow_moon' ||
    kind === 'hollow_sun' ||
    kind === 'hollow_gaze' ||
    kind === 'celestial_guardian' ||
    kind === 'eclipse_conjoined' ||
    kind === 'crescent_herald' ||
    kind === 'frost_golem' ||
    kind === 'magma_golem' ||
    kind === 'cinder_colossus' ||
    kind === 'rock_golem' ||
    kind === 'lava_queen' ||
    kind === 'architect_of_fractures' ||
    kind === 'crypt_warden' ||
    kind === 'astral_sentinel';

  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(isLarge ? 1.55 : 0.85, isLarge ? 2.45 : 1.35, 18),
    new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.06;
  telegraphRing.visible = false;
  rig.root.add(telegraphRing);
  rig.telegraphRing = telegraphRing;

  const buffRing = new THREE.Mesh(
    new THREE.RingGeometry(isLarge ? 1.1 : 0.62, isLarge ? 1.45 : 0.88, 12),
    new THREE.MeshBasicMaterial({
      color: 0xc27dff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  buffRing.rotation.x = -Math.PI / 2;
  buffRing.position.y = 0.09;
  buffRing.visible = false;
  rig.root.add(buffRing);
  rig.buffRing = buffRing;

  // Sculpted Heater/Kite Shield mounted onto Left Forearm of Shield & Armored Guards!
  if (SHIELD_BEARER_KINDS.has(kind)) {
    const shieldGroup = new THREE.Group();
    const isVoid = kind === 'void_knight';
    const isEmber = kind === 'ember_knight';
    const shieldFaceMat = createGriddCharMaterial({
      color: isVoid ? 0x2a1c4a : isEmber ? 0x451a1d : 0x3b425c,
      map: textures.weatheredMetal,
      roughness: 0.42,
      metalness: 0.78,
      rimColor: isVoid ? 0xb87dff : isEmber ? 0xff7a38 : 0x7cb8ff,
      rimStrength: 0.42,
    });
    const shieldTrimMat = new THREE.MeshStandardMaterial({
      color: isVoid ? 0xb87dff : isEmber ? 0xff7a38 : 0x9ca6c4,
      emissive: isVoid ? 0x6c26e6 : isEmber ? 0xc23814 : 0x203259,
      emissiveIntensity: 0.75,
      roughness: 0.28,
      metalness: 0.86,
      flatShading: true,
    });

    const upperPlate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.09), shieldFaceMat);
    upperPlate.position.y = 0.14;
    const lowerPoint = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.48, 4), shieldFaceMat);
    lowerPoint.rotation.x = Math.PI;
    lowerPoint.rotation.y = Math.PI / 4;
    lowerPoint.scale.set(1.22, 1, 0.24);
    lowerPoint.position.y = -0.34;
    const bossGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), shieldTrimMat);
    bossGem.position.set(0, 0.06, 0.08);
    const rimBar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.12), shieldTrimMat);
    rimBar.position.set(0, 0.4, 0);
    shieldGroup.add(upperPlate, lowerPoint, bossGem, rimBar);

    if (rig.skeleton) {
      shieldGroup.position.set(-0.08, -0.14, 0.12);
      rig.skeleton.leftForearm.add(shieldGroup);
    } else {
      shieldGroup.position.set(-0.56, 1.15, 0.48);
      rig.body.add(shieldGroup);
    }
    rig.shieldMesh = shieldGroup;
  }

  // Attach floating overhead HP bar above all standard (non-boss / non-mini-boss) enemies
  const BOSS_OR_MINIBOSS_KINDS = new Set<EnemyKind>([
    'gravekeeper',
    'faceless_king',
    'mirror_wanderer',
    'hollow_moon',
    'hollow_sun',
    'hollow_gaze',
    'hollow_stag',
    'eclipse_conjoined',
    'crescent_herald',
    'frost_golem',
    'magma_golem',
    'lava_queen',
  ]);
  if (!BOSS_OR_MINIBOSS_KINDS.has(kind)) {
    const barY =
      kind === 'rock_golem' ||
      kind === 'mountain_troll' ||
      kind === 'river_troll' ||
      kind === 'ash_troll' ||
      kind === 'corrupted_troll'
        ? 3.15
        : kind === 'flame_skeleton_leader' || kind === 'orc_warrior' || kind === 'corrupted_armor_guard'
          ? 2.55
          : kind === 'corrupted_wolf' || kind === 'astral_wolf' || kind === 'mountain_beast'
            ? 1.75
            : 2.3;
    const hpBar = createOverheadHealthBar(barY);
    rig.root.add(hpBar.sprite);
    rig.hpBar = hpBar;
  }

  return rig;
}

function buildEnemyVisualBase(kind: EnemyKind, textures: TexturePack): EnemyVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const clothPanels: ClothPanel[] = [];

  const trackMat = (mat: THREE.MeshStandardMaterial) => {
    flashMaterials.push(mat);
    return mat;
  };

  // =========================================================================
  // 1. SKELETONS & UNDEAD WARRIORS (Full Anatomical Ribcage + Skull + Cloth)
  // =========================================================================
  if (
    kind === 'forest_skeleton' ||
    kind === 'possessed_warrior' ||
    kind === 'drowned_skeleton' ||
    kind === 'armored_skeleton' ||
    kind === 'corrupted_fisherman' ||
    kind === 'moon_cursed_skeleton'
  ) {
    addContactShadow(root, 0.88, textures);
    const s = kind === 'armored_skeleton' || kind === 'possessed_warrior' ? 1.08 : 1.0;
    const skel = createHumanoidSkeleton(body, {
      hipY: 0.88 * s,
      hipWidth: 0.24 * s,
      lowerSpineH: 0.21 * s,
      chestH: 0.34 * s,
      shoulderW: 0.34 * s,
      upperArmL: 0.3 * s,
      forearmL: 0.28 * s,
      thighL: 0.42 * s,
      shinL: 0.42 * s,
      neckH: 0.09 * s,
    });

    const boneColor =
      kind === 'drowned_skeleton'
        ? 0x82b8b5
        : kind === 'moon_cursed_skeleton'
          ? 0xc2eaff
          : kind === 'armored_skeleton'
            ? 0xa4aec7
            : kind === 'corrupted_fisherman'
              ? 0x62736e
              : 0xdcd6c8;
    const eyeHex =
      kind === 'drowned_skeleton' || kind === 'corrupted_fisherman' || kind === 'moon_cursed_skeleton'
        ? 0x42f5ff
        : 0xff6d2b;

    const boneMat = trackMat(
      createGriddCharMaterial({
        color: boneColor,
        map: textures.crackedBone,
        roughness: 0.72,
        metalness: 0.08,
        rimColor: eyeHex,
        rimStrength: 0.38,
      }),
    );
    const scrapArmorMat =
      kind === 'armored_skeleton' || kind === 'possessed_warrior'
        ? trackMat(
            createGriddCharMaterial({
              color: kind === 'possessed_warrior' ? 0x3b2c59 : 0x565e78,
              map: textures.weatheredMetal,
              roughness: 0.42,
              metalness: 0.78,
              rimColor: eyeHex,
              rimStrength: 0.38,
            }),
          )
        : null;
    const ragMat = trackMat(
      createGriddCharMaterial({
        color:
          kind === 'drowned_skeleton'
            ? 0x1a4752
            : kind === 'moon_cursed_skeleton'
              ? 0x1d3463
              : 0x2c2440,
        map: textures.wovenCloak,
        roughness: 0.9,
        rimColor: eyeHex,
        rimStrength: 0.32,
        side: THREE.DoubleSide,
      }),
    );

    buildSkeletonBody(skel, boneMat, scrapArmorMat, s);
    attachSkull(skel.head, boneMat, eyeHex, s);

    if (kind === 'armored_skeleton') {
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.21 * s, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.56),
        scrapArmorMat!,
      );
      helm.position.y = 0.21 * s;
      skel.head.add(helm);
    } else if (kind === 'moon_cursed_skeleton') {
      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(0.24 * s, 0.035 * s, 4, 8, Math.PI * 1.25),
        new THREE.MeshBasicMaterial({ color: 0x62f2ff }),
      );
      crescent.position.set(0, 0.42 * s, 0);
      skel.head.add(crescent);
    }

    // Tattered vertex-cloth cape / shroud
    const cape = createClothPanel(ragMat, {
      topWidth: 0.44 * s,
      bottomWidth: 0.72 * s,
      length: 0.96 * s,
      cols: 4,
      rows: 5,
      backCurve: -0.18 * s,
      tatterDepth: 0.14 * s,
    });
    cape.mesh.position.set(0, 0.32 * s, -0.14 * s);
    skel.chest.add(cape.mesh);
    skel.clothPanels.push(cape);
    clothPanels.push(cape);

    // Weapon in Right Hand
    const weaponPivot = new THREE.Group();
    const steelMat = trackMat(
      createGriddCharMaterial({
        color: kind === 'moon_cursed_skeleton' ? 0x62f2ff : 0x8d95b0,
        map: textures.weatheredMetal,
        emissive: kind === 'moon_cursed_skeleton' ? 0x2299ff : 0x000000,
        emissiveIntensity: kind === 'moon_cursed_skeleton' ? 0.9 : 0,
        roughness: 0.35,
        metalness: 0.82,
      }),
    );
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.05 * s, 0.06 * s), steelMat);
    guard.position.z = 0.1;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.08 * s, 0.03 * s, (kind === 'moon_cursed_skeleton' ? 1.38 : 0.96) * s),
      steelMat,
    );
    blade.position.z = kind === 'moon_cursed_skeleton' ? 0.75 * s : 0.56 * s;
    weaponPivot.add(guard, blade);
    skel.rightHand.add(weaponPivot);

    return { root, body, skeleton: skel, clothPanels, weaponPivot, flashMaterials };
  }

  // =========================================================================
  // 2. DARK KNIGHTS (Void Knight & Ember Knight — Full Fluted Plate + Cloth Cape)
  // =========================================================================
  if (kind === 'void_knight' || kind === 'ember_knight') {
    const isVoid = kind === 'void_knight';
    addContactShadow(root, 1.15, textures);
    const s = 1.18;
    const skel = createHumanoidSkeleton(body, {
      hipY: 0.92 * s,
      hipWidth: 0.28 * s,
      lowerSpineH: 0.23 * s,
      chestH: 0.38 * s,
      shoulderW: 0.4 * s,
      upperArmL: 0.32 * s,
      forearmL: 0.3 * s,
      thighL: 0.44 * s,
      shinL: 0.44 * s,
      neckH: 0.1 * s,
    });

    const glowHex = isVoid ? 0xb86bff : 0xff7728;
    const plateMat = trackMat(
      createGriddCharMaterial({
        color: isVoid ? 0x1c163a : 0x2c141c,
        map: textures.weatheredMetal,
        roughness: 0.34,
        metalness: 0.85,
        rimColor: glowHex,
        rimStrength: 0.5,
      }),
    );
    const trimMat = trackMat(
      createGriddCharMaterial({
        color: isVoid ? 0x45337a : 0x5c2620,
        map: textures.weatheredMetal,
        roughness: 0.3,
        metalness: 0.88,
        rimColor: glowHex,
        rimStrength: 0.45,
      }),
    );
    const glowMat = new THREE.MeshStandardMaterial({
      color: glowHex,
      emissive: isVoid ? 0x7b29e6 : 0xe6351c,
      emissiveIntensity: 1.9,
      flatShading: true,
    });
    const capeMat = trackMat(
      createGriddCharMaterial({
        color: isVoid ? 0x26124d : 0x47121c,
        map: textures.runeCloth,
        roughness: 0.82,
        rimColor: glowHex,
        rimStrength: 0.45,
        side: THREE.DoubleSide,
      }),
    );

    buildArmoredLimbs(skel, plateMat, trimMat, s);

    // Fluted breastplate & tassets
    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.22 * s, 0.44 * s, 7), plateMat);
    cuirass.position.y = 0.2 * s;
    cuirass.scale.set(1.12, 1, 0.86);
    cuirass.castShadow = true;
    const coreCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 * s, 0), glowMat);
    coreCrest.position.set(0, 0.22 * s, 0.23 * s);
    skel.chest.add(cuirass, coreCrest);

    // Visored Knight Greathelm with horns/plume
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.21 * s, 0.32 * s, 6), plateMat);
    helm.position.y = 0.17 * s;
    const helmCrown = new THREE.Mesh(new THREE.ConeGeometry(0.18 * s, 0.24 * s, 5), trimMat);
    helmCrown.position.y = 0.4 * s;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.055 * s, 0.14 * s), glowMat);
    visor.position.set(0, 0.17 * s, 0.15 * s);
    skel.head.add(helm, helmCrown, visor);

    // Flowing knight cape + front tabard
    const cape = createClothPanel(capeMat, {
      topWidth: 0.56 * s,
      bottomWidth: 0.92 * s,
      length: 1.24 * s,
      cols: 5,
      rows: 6,
      backCurve: -0.22 * s,
      tatterDepth: 0.12 * s,
    });
    cape.mesh.position.set(0, 0.36 * s, -0.2 * s);
    skel.chest.add(cape.mesh);
    skel.clothPanels.push(cape);
    clothPanels.push(cape);

    const weaponPivot = new THREE.Group();
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.08 * s, 0.09 * s), trimMat);
    guard.position.z = 0.16;
    const greatsword = new THREE.Mesh(new THREE.BoxGeometry(0.13 * s, 0.045 * s, 1.55 * s), glowMat);
    greatsword.position.z = 0.96 * s;
    weaponPivot.add(guard, greatsword);
    skel.rightHand.add(weaponPivot);

    return { root, body, skeleton: skel, clothPanels, weaponPivot, flashMaterials };
  }

  // =========================================================================
  // 3. DARK MAGES & CASTERS (Tattered Hood, Rune Robes, Vertex Cloth, Staff)
  // =========================================================================
  if (kind === 'rogue_dark_mage' || kind === 'dark_apprentice' || kind === 'astral_dark_mage') {
    addContactShadow(root, 0.95, textures);
    const isAstral = kind === 'astral_dark_mage';
    const isApp = kind === 'dark_apprentice';
    const glowHex = isAstral ? 0xc77dff : isApp ? 0xb852ff : 0xff5a2b;

    const skel = createHumanoidSkeleton(body, {
      hipY: 0.92,
      hipWidth: 0.23,
      lowerSpineH: 0.22,
      chestH: 0.35,
      shoulderW: 0.32,
      upperArmL: 0.29,
      forearmL: 0.27,
      thighL: 0.42,
      shinL: 0.42,
      neckH: 0.1,
    });

    const robeMat = trackMat(
      createGriddCharMaterial({
        color: isAstral ? 0x1a1238 : isApp ? 0x2c1747 : 0x3b1426,
        map: textures.runeCloth,
        emissive: isAstral ? 0x2a104f : 0x1c0824,
        emissiveIntensity: 0.45,
        roughness: 0.78,
        rimColor: glowHex,
        rimStrength: 0.48,
        side: THREE.DoubleSide,
      }),
    );
    const orbMat = new THREE.MeshStandardMaterial({
      color: glowHex,
      emissive: glowHex,
      emissiveIntensity: 2.0,
      flatShading: true,
    });

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.56, 1.05, 7), robeMat);
    skirt.position.y = -0.36;
    skel.hips.add(skirt);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.44, 7), robeMat);
    torso.position.y = 0.16;
    skel.chest.add(torso);

    // Sleeves
    const slvGeo = new THREE.CylinderGeometry(0.085, 0.12, 0.34, 6);
    [skel.leftUpperArm, skel.rightUpperArm].forEach((u) => {
      const m = new THREE.Mesh(slvGeo, robeMat);
      m.position.y = -0.16;
      u.add(m);
    });
    [skel.leftForearm, skel.rightForearm].forEach((f) => {
      const m = new THREE.Mesh(slvGeo, robeMat);
      m.position.y = -0.14;
      f.add(m);
    });

    // Masked Hooded Head
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 6), robeMat);
    hood.position.set(0, 0.26, -0.05);
    hood.rotation.x = -0.22;
    const mask = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), orbMat);
    mask.scale.set(0.85, 1.1, 0.65);
    mask.position.set(0, 0.14, 0.12);
    skel.head.add(hood, mask);

    const cloak = createClothPanel(robeMat, {
      topWidth: 0.48,
      bottomWidth: 0.86,
      length: 1.24,
      cols: 4,
      rows: 6,
      backCurve: -0.2,
      tatterDepth: 0.14,
    });
    cloak.mesh.position.set(0, 0.32, -0.16);
    skel.chest.add(cloak.mesh);
    skel.clothPanels.push(cloak);
    clothPanels.push(cloak);

    // Crooked Staff + Floating Orb in Right Hand
    const weaponPivot = new THREE.Group();
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 2.05, 5), robeMat);
    staff.position.set(0, 0.35, 0.08);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), orbMat);
    orb.position.set(0, 1.48, 0.08);
    weaponPivot.add(staff, orb);
    skel.rightHand.add(weaponPivot);

    let halo: THREE.Mesh | undefined;
    if (isAstral) {
      halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 4, 10), orbMat);
      halo.position.set(0, 0.24, -0.26);
      skel.head.add(halo);
    }

    return { root, body, skeleton: skel, clothPanels, levitating: isAstral, weaponPivot, halo, flashMaterials };
  }

  // =========================================================================
  // 4. TROLLS & BRUTES (Hunched Muscular Torso, Stone Skin, Horns/Tusks, Club)
  // =========================================================================
  if (
    kind === 'ash_troll' ||
    kind === 'river_troll' ||
    kind === 'mountain_troll' ||
    kind === 'corrupted_troll'
  ) {
    const scale = kind === 'corrupted_troll' ? 1.22 : kind === 'mountain_troll' ? 1.15 : 1.04;
    addContactShadow(root, 1.65 * scale, textures);

    const skel = createHumanoidSkeleton(body, {
      hipY: 1.12 * scale,
      hipWidth: 0.62 * scale,
      lowerSpineH: 0.32 * scale,
      chestH: 0.68 * scale,
      shoulderW: 0.88 * scale,
      upperArmL: 0.56 * scale,
      forearmL: 0.54 * scale,
      thighL: 0.54 * scale,
      shinL: 0.52 * scale,
      neckH: 0.14 * scale,
    });

    const skinColor =
      kind === 'river_troll'
        ? 0x2c4e54
        : kind === 'mountain_troll'
          ? 0x4b526e
          : kind === 'corrupted_troll'
            ? 0x331f42
            : 0x423845;
    const coreColor =
      kind === 'river_troll'
        ? 0x22e6ff
        : kind === 'mountain_troll'
          ? 0xb57bff
          : kind === 'corrupted_troll'
            ? 0xff3b52
            : 0xff752b;

    const skinMat = trackMat(
      createGriddCharMaterial({
        color: skinColor,
        map: textures.trollHide,
        roughness: 0.9,
        metalness: 0.08,
        rimColor: coreColor,
        rimStrength: 0.44,
      }),
    );
    const hornMat = trackMat(
      createGriddCharMaterial({
        color: 0xc9c0a8,
        map: textures.crackedBone,
        roughness: 0.68,
      }),
    );
    const coreMat = new THREE.MeshStandardMaterial({
      color: coreColor,
      emissive: coreColor,
      emissiveIntensity: 1.85,
      flatShading: true,
    });
    const loinMat = trackMat(
      createGriddCharMaterial({
        color: 0x382822,
        map: textures.stitchedLeather,
        roughness: 0.88,
        side: THREE.DoubleSide,
      }),
    );

    // Massive hunched muscular torso + dorsal crag spines + glowing chest fissure
    const belly = new THREE.Mesh(new THREE.DodecahedronGeometry(0.54 * scale, 0), skinMat);
    belly.scale.set(1.1, 0.85, 0.95);
    skel.hips.add(belly);

    const hulkChest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76 * scale, 0), skinMat);
    hulkChest.scale.set(1.24, 1.0, 0.92);
    hulkChest.position.set(0, 0.34 * scale, 0.06 * scale);
    hulkChest.castShadow = true;
    skel.chest.add(hulkChest);

    // Glowing corrupted chest fissure core
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * scale, 0), coreMat);
    chestCore.position.set(0, 0.36 * scale, 0.66 * scale);
    skel.chest.add(chestCore);

    // Dorsal crag spikes along hunched back
    for (let i = 0; i < 3; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14 * scale, 0.42 * scale, 5), hornMat);
      spike.position.set((i - 1) * 0.24 * scale, 0.68 * scale, -0.35 * scale);
      spike.rotation.x = -0.65;
      skel.chest.add(spike);
    }

    // Brutal Troll Head: heavy brow, jutting jaw, twin ivory tusks & curved horns!
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.56 * scale, 0.42 * scale, 0.54 * scale), skinMat);
    cranium.position.set(0, 0.2 * scale, 0.14 * scale);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.48 * scale, 0.18 * scale, 0.48 * scale), skinMat);
    jaw.position.set(0, -0.02 * scale, 0.2 * scale);
    skel.head.add(cranium, jaw);

    [-1, 1].forEach((side) => {
      // Glowing eye beneath brow
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1 * scale, 0.05 * scale, 0.06 * scale), coreMat);
      eye.position.set(side * 0.15 * scale, 0.22 * scale, 0.42 * scale);
      // Curved bull horn
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08 * scale, 0.46 * scale, 5), hornMat);
      horn.position.set(side * 0.32 * scale, 0.46 * scale, 0.12 * scale);
      horn.rotation.z = -side * 0.58;
      horn.rotation.x = 0.25;
      // Lower jaw upward tusk
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.045 * scale, 0.22 * scale, 4), hornMat);
      tusk.position.set(side * 0.16 * scale, 0.08 * scale, 0.44 * scale);
      skel.head.add(eye, horn, tusk);
    });

    // Thick muscular arms & stomping legs
    const uArmGeo = new THREE.CylinderGeometry(0.24 * scale, 0.2 * scale, 0.58 * scale, 6);
    const fArmGeo = new THREE.CylinderGeometry(0.22 * scale, 0.18 * scale, 0.54 * scale, 6);
    const fistGeo = new THREE.DodecahedronGeometry(0.21 * scale, 0);
    [skel.leftUpperArm, skel.rightUpperArm].forEach((u) => {
      const m = new THREE.Mesh(uArmGeo, skinMat);
      m.position.y = -0.26 * scale;
      u.add(m);
    });
    [skel.leftForearm, skel.rightForearm].forEach((f) => {
      const m = new THREE.Mesh(fArmGeo, skinMat);
      m.position.y = -0.24 * scale;
      f.add(m);
    });
    [skel.leftHand, skel.rightHand].forEach((h) => h.add(new THREE.Mesh(fistGeo, skinMat)));

    const legGeo = new THREE.CylinderGeometry(0.22 * scale, 0.18 * scale, 0.54 * scale, 6);
    [skel.leftThigh, skel.rightThigh, skel.leftShin, skel.rightShin].forEach((l) => {
      const m = new THREE.Mesh(legGeo, skinMat);
      m.position.y = -0.26 * scale;
      l.add(m);
    });

    // Tattered leather loincloth
    const loincloth = createClothPanel(loinMat, {
      topWidth: 0.62 * scale,
      bottomWidth: 0.72 * scale,
      length: 0.72 * scale,
      cols: 3,
      rows: 4,
      backCurve: 0.08 * scale,
      tatterDepth: 0.1 * scale,
      isFrontTabard: true,
    });
    loincloth.mesh.position.set(0, -0.04 * scale, 0.46 * scale);
    skel.hips.add(loincloth.mesh);
    skel.clothPanels.push(loincloth);
    clothPanels.push(loincloth);

    // Massive Iron-Banded Stone War-Club in Right Hand!
    const weaponPivot = new THREE.Group();
    const clubMat = trackMat(
      createGriddCharMaterial({ color: 0x3b3540, map: textures.weatheredStone, roughness: 0.92 }),
    );
    const ironBandMat = createGriddCharMaterial({
      color: 0x6c738a,
      map: textures.weatheredMetal,
      metalness: 0.8,
      roughness: 0.38,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.1 * scale, 1.2 * scale, 6), clubMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.5 * scale;
    const headClub = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.18 * scale, 1.15 * scale, 7), clubMat);
    headClub.rotation.x = Math.PI / 2;
    headClub.position.z = 1.48 * scale;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.28 * scale, 0.05 * scale, 4, 8), ironBandMat);
    band.position.z = 1.68 * scale;
    weaponPivot.add(shaft, headClub, band);
    skel.rightHand.add(weaponPivot);

    return { root, body, skeleton: skel, clothPanels, hunched: true, weaponPivot, flashMaterials };
  }

  // =========================================================================
  // 5. QUADRUPED BEASTS (Corrupted Wolf, Astral Wolf, Mountain Beast)
  // =========================================================================
  if (kind === 'astral_wolf' || kind === 'corrupted_wolf' || kind === 'mountain_beast') {
    const s = kind === 'mountain_beast' ? 1.32 : kind === 'astral_wolf' ? 1.12 : 1.0;
    addContactShadow(root, 1.05 * s, textures);
    const isAstral = kind === 'astral_wolf';
    const eyeHex = isAstral ? 0x5be8ff : 0xff3c28;
    const furMat = trackMat(
      createGriddCharMaterial({
        color: isAstral ? 0x162652 : kind === 'mountain_beast' ? 0x3e4261 : 0x221b36,
        map: textures.trollHide,
        emissive: isAstral ? 0x123e66 : 0x000000,
        emissiveIntensity: isAstral ? 0.55 : 0,
        roughness: 0.85,
        rimColor: eyeHex,
        rimStrength: 0.44,
      }),
    );
    const eyeMat = new THREE.MeshBasicMaterial({ color: eyeHex });

    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.72 * s;
    body.add(bodyPivot);

    // Sculpted ribcage chest + leaner haunches
    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38 * s, 0), furMat);
    chest.scale.set(0.95, 0.92, 1.35);
    chest.position.z = 0.25 * s;
    chest.castShadow = true;
    const haunch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 * s, 0), furMat);
    haunch.scale.set(0.92, 0.88, 1.25);
    haunch.position.z = -0.36 * s;
    const mane = new THREE.Mesh(new THREE.ConeGeometry(0.42 * s, 0.62 * s, 6), furMat);
    mane.rotation.x = Math.PI / 2 + 0.3;
    mane.position.set(0, 0.14 * s, 0.48 * s);
    bodyPivot.add(chest, haunch, mane);

    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.14 * s, 0.58 * s);
    bodyPivot.add(neckPivot);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.08 * s, 0.18 * s);
    neckPivot.add(headPivot);

    const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 * s, 0), furMat);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.38 * s, 5), furMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.02 * s, 0.28 * s);
    headPivot.add(cranium, snout);
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07 * s, 0.24 * s, 4), furMat);
      ear.position.set(side * 0.14 * s, 0.22 * s, -0.02 * s);
      ear.rotation.z = -side * 0.24;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.04 * s, 0.05 * s), eyeMat);
      eye.position.set(side * 0.1 * s, 0.06 * s, 0.18 * s);
      headPivot.add(ear, eye);
    });

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.08 * s, -0.68 * s);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.62 * s, 5), furMat);
    tail.rotation.x = -1.1;
    tail.position.set(0, 0.1 * s, -0.26 * s);
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    const makeQuadLeg = (x: number, z: number) => {
      const upper = new THREE.Group();
      upper.position.set(x, -0.1 * s, z);
      const uMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * s, 0.072 * s, 0.34 * s, 5), furMat);
      uMesh.position.y = -0.16 * s;
      upper.add(uMesh);
      const lower = new THREE.Group();
      lower.position.y = -0.32 * s;
      const lMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * s, 0.052 * s, 0.32 * s, 5), furMat);
      lMesh.position.y = -0.15 * s;
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.11 * s, 0.06 * s, 0.16 * s), furMat);
      paw.position.set(0, -0.3 * s, 0.04 * s);
      lower.add(lMesh, paw);
      upper.add(lower);
      bodyPivot.add(upper);
      return { upper, lower };
    };

    const fl = makeQuadLeg(-0.22 * s, 0.42 * s);
    const fr = makeQuadLeg(0.22 * s, 0.42 * s);
    const bl = makeQuadLeg(-0.22 * s, -0.44 * s);
    const br = makeQuadLeg(0.22 * s, -0.44 * s);

    const quadruped: QuadrupedSkeleton = {
      bodyPivot,
      neckPivot,
      headPivot,
      tailPivot,
      flUpper: fl.upper,
      flLower: fl.lower,
      frUpper: fr.upper,
      frLower: fr.lower,
      blUpper: bl.upper,
      blLower: bl.lower,
      brUpper: br.upper,
      brLower: br.lower,
      baseBodyY: 0.72 * s,
      stridePhase: Math.random() * Math.PI * 2,
      clothPanels: [],
    };
    return { root, body, quadruped, clothPanels, flashMaterials };
  }

  // =========================================================================
  // 6. GIANT CAVE BAT (Ribbed Membrane Wings + Pointed Ears + Fanged Snout)
  // =========================================================================
  if (kind === 'giant_bat') {
    addContactShadow(root, 0.85, textures);
    const batMat = trackMat(
      createGriddCharMaterial({
        color: 0x2d1e42,
        map: textures.stitchedLeather,
        roughness: 0.82,
        rimColor: 0xff5a45,
        rimStrength: 0.4,
        side: THREE.DoubleSide,
      }),
    );
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4c33 });

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), batMat);
    torso.scale.set(0.9, 1.25, 0.85);
    torso.position.y = 1.6;
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), batMat);
    head.position.set(0, 1.72, 0.24);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 4), batMat);
    earL.position.set(-0.11, 1.94, 0.2);
    const earR = earL.clone();
    earR.position.x = 0.11;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.04), eyeMat);
    eyeL.position.set(-0.07, 1.76, 0.42);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.07;

    const makeWing = (side: -1 | 1) => {
      const wg = new THREE.Group();
      wg.position.set(side * 0.24, 1.66, 0);
      const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 1.15, 4), batMat);
      spar.rotation.z = Math.PI / 2;
      spar.position.set(side * 0.56, 0.06, 0.06);
      const mem = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.62), batMat);
      mem.position.set(side * 0.58, -0.02, -0.14);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 4), batMat);
      tip.rotation.z = -side * Math.PI / 2;
      tip.scale.set(0.2, 1, 1);
      tip.position.set(side * 1.24, -0.02, -0.1);
      wg.add(spar, mem, tip);
      return wg;
    };
    const leftWing = makeWing(-1);
    const rightWing = makeWing(1);
    body.add(torso, head, earL, earR, eyeL, eyeR, leftWing, rightWing);
    return { root, body, clothPanels, leftWing, rightWing, flashMaterials };
  }

  // =========================================================================
  // 7. WRAITHS & SHADOW SPIRITS (Cowl + Porcelain Mask + Twin Cloth Shrouds)
  // =========================================================================
  if (kind === 'shadow_spirit' || kind === 'mist_wraith' || kind === 'floating_shadow') {
    addContactShadow(root, 0.85, textures);
    const isMist = kind === 'mist_wraith';
    const isFloat = kind === 'floating_shadow';
    const glowHex = isMist ? 0x42e8ff : isFloat ? 0xff5277 : 0xb87dff;

    const skel = createHumanoidSkeleton(body, {
      hipY: isFloat ? 1.45 : 1.08,
      hipWidth: 0.22,
      lowerSpineH: 0.2,
      chestH: 0.34,
      shoulderW: 0.36,
      upperArmL: 0.32,
      forearmL: 0.3,
      thighL: 0.3,
      shinL: 0.3,
      neckH: 0.1,
    });

    const shroudMat = trackMat(
      createGriddCharMaterial({
        color: isMist ? 0x265b73 : isFloat ? 0x160a2e : 0x2f1b52,
        map: textures.runeCloth,
        emissive: isMist ? 0x1a7e9e : isFloat ? 0x5c1a9e : 0x3b1875,
        emissiveIntensity: 0.85,
        roughness: 0.65,
        transparent: true,
        opacity: 0.88,
        rimColor: glowHex,
        rimStrength: 0.6,
        side: THREE.DoubleSide,
      }),
    );
    const maskMat = new THREE.MeshStandardMaterial({
      color: 0xe6efff,
      emissive: glowHex,
      emissiveIntensity: 1.25,
      flatShading: true,
    });

    const chest = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.56, 6), shroudMat);
    chest.position.y = 0.2;
    skel.chest.add(chest);

    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 6), shroudMat);
    hood.position.set(0, 0.24, -0.04);
    const mask = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), maskMat);
    mask.scale.set(0.82, 1.15, 0.65);
    mask.position.set(0, 0.15, 0.14);
    skel.head.add(hood, mask);

    // Spectral Claw Arms
    const clawGeo = new THREE.ConeGeometry(0.05, 0.34, 4);
    [skel.leftForearm, skel.rightForearm].forEach((f) => {
      const m = new THREE.Mesh(clawGeo, shroudMat);
      m.rotation.x = Math.PI;
      m.position.y = -0.18;
      f.add(m);
    });

    // Twin fluttering vertex-cloth spectral shrouds (back + front)!
    const backShroud = createClothPanel(shroudMat, {
      topWidth: 0.48,
      bottomWidth: 0.82,
      length: 1.35,
      cols: 4,
      rows: 6,
      backCurve: -0.22,
      tatterDepth: 0.2,
      windScale: 1.5,
    });
    backShroud.mesh.position.set(0, 0.3, -0.14);
    skel.chest.add(backShroud.mesh);

    const frontShroud = createClothPanel(shroudMat, {
      topWidth: 0.36,
      bottomWidth: 0.54,
      length: 1.12,
      cols: 3,
      rows: 5,
      backCurve: 0.08,
      tatterDepth: 0.18,
      windScale: 1.4,
      isFrontTabard: true,
    });
    frontShroud.mesh.position.set(0, 0.2, 0.16);
    skel.chest.add(frontShroud.mesh);
    skel.clothPanels.push(backShroud, frontShroud);
    clothPanels.push(backShroud, frontShroud);

    return { root, body, skeleton: skel, clothPanels, levitating: true, flashMaterials };
  }

  // =========================================================================
  // 8. CELESTIAL GUARDIAN (Ornate Towering Automaton + Winged Halo + Halberd)
  // =========================================================================
  if (kind === 'celestial_guardian') {
    addContactShadow(root, 1.55, textures);
    const s = 1.42;
    const skel = createHumanoidSkeleton(body, {
      hipY: 0.96 * s,
      hipWidth: 0.3 * s,
      lowerSpineH: 0.26 * s,
      chestH: 0.42 * s,
      shoulderW: 0.46 * s,
      upperArmL: 0.36 * s,
      forearmL: 0.34 * s,
      thighL: 0.46 * s,
      shinL: 0.46 * s,
      neckH: 0.12 * s,
    });

    const goldMat = trackMat(
      createGriddCharMaterial({
        color: 0x8f7ca8,
        map: textures.weatheredMetal,
        roughness: 0.3,
        metalness: 0.86,
        rimColor: 0x62f2ff,
        rimStrength: 0.5,
      }),
    );
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x5be8ff,
      emissive: 0xd93855,
      emissiveIntensity: 1.75,
      flatShading: true,
    });
    const bannerMat = trackMat(
      createGriddCharMaterial({
        color: 0x261d47,
        map: textures.runeCloth,
        rimColor: 0x62f2ff,
        rimStrength: 0.48,
        side: THREE.DoubleSide,
      }),
    );

    buildArmoredLimbs(skel, goldMat, coreMat, s);

    const chest = new THREE.Mesh(new THREE.OctahedronGeometry(0.46 * s, 0), goldMat);
    chest.position.y = 0.22 * s;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2 * s, 0), coreMat);
    core.position.set(0, 0.22 * s, 0.36 * s);
    skel.chest.add(chest, core);

    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 0.44 * s, 5), goldMat);
    helm.position.y = 0.22 * s;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.76 * s, 0.06 * s, 5, 12), coreMat);
    halo.position.set(0, 0.26 * s, -0.26 * s);
    skel.head.add(helm, halo);

    const cape = createClothPanel(bannerMat, {
      topWidth: 0.62 * s,
      bottomWidth: 0.96 * s,
      length: 1.38 * s,
      cols: 4,
      rows: 6,
      backCurve: -0.22 * s,
      tatterDepth: 0.14 * s,
    });
    cape.mesh.position.set(0, 0.36 * s, -0.26 * s);
    skel.chest.add(cape.mesh);
    skel.clothPanels.push(cape);
    clothPanels.push(cape);

    const weaponPivot = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.06 * s, 2.3 * s, 6), goldMat);
    pole.rotation.x = Math.PI / 2;
    pole.position.z = 0.85 * s;
    const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.16 * s, 0.72 * s, 4), coreMat);
    spearHead.rotation.x = Math.PI / 2;
    spearHead.position.z = 2.15 * s;
    weaponPivot.add(pole, spearHead);
    skel.rightHand.add(weaponPivot);

    return { root, body, skeleton: skel, clothPanels, weaponPivot, halo, flashMaterials };
  }

  // =========================================================================
  // BOSS 1: THE HOLLOW STAG (Gaunt Ribcage Stag + Bleached Skull + Crimson Antlers)
  // =========================================================================
  if (kind === 'hollow_stag') {
    addContactShadow(root, 2.25, textures);
    const hideMat = trackMat(
      createGriddCharMaterial({
        color: 0x1c1934,
        map: textures.trollHide,
        roughness: 0.82,
        metalness: 0.14,
        rimColor: 0x52eeff,
        rimStrength: 0.45,
      }),
    );
    const skullMat = trackMat(
      createGriddCharMaterial({
        color: 0xe3dfd5,
        map: textures.crackedBone,
        roughness: 0.62,
        rimColor: 0x7df7ff,
        rimStrength: 0.42,
      }),
    );
    const antlerMat = new THREE.MeshStandardMaterial({
      color: 0x422130,
      emissive: 0xe63524,
      emissiveIntensity: 1.3,
      roughness: 0.42,
      flatShading: true,
    });
    const moonCrownMat = new THREE.MeshStandardMaterial({
      color: 0x8ef5ff,
      emissive: 0x22e6ff,
      emissiveIntensity: 2.0,
      flatShading: true,
    });
    const shroudMat = trackMat(
      createGriddCharMaterial({
        color: 0x1e2b38,
        map: textures.wovenCloak,
        roughness: 0.9,
        rimColor: 0x4ae8ff,
        rimStrength: 0.35,
        side: THREE.DoubleSide,
      }),
    );

    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 1.65;
    body.add(bodyPivot);

    // Sculpted gaunt torso + glowing exposed ribcage core
    const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), hideMat);
    chest.scale.set(0.95, 0.95, 1.38);
    chest.position.z = 0.42;
    chest.castShadow = true;
    const hind = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), hideMat);
    hind.scale.set(0.92, 0.9, 1.32);
    hind.position.z = -0.68;
    const rotCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), antlerMat);
    rotCore.position.set(0, -0.08, 0.38);
    bodyPivot.add(chest, hind, rotCore);

    // Exposed pale bone ribs framing the glowing rot core
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 4, 8), skullMat);
      rib.position.set(0, -0.05, 0.1 + i * 0.24);
      rib.scale.set(1.12, 0.95, 1);
      bodyPivot.add(rib);
    }

    // Tattered moss shroud draping from the Hollow Stag's back
    const shroud = createClothPanel(shroudMat, {
      topWidth: 1.15,
      bottomWidth: 1.55,
      length: 1.25,
      cols: 4,
      rows: 5,
      backCurve: -0.25,
      tatterDepth: 0.22,
    });
    shroud.mesh.position.set(0, 0.56, -0.55);
    bodyPivot.add(shroud.mesh);
    clothPanels.push(shroud);

    // Long arched neck & bleached stag skull with jaw & towering branching antlers
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.32, 0.95);
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 1.35, 6), hideMat);
    neckMesh.position.set(0, 0.56, 0.22);
    neckMesh.rotation.x = 0.36;
    neckPivot.add(neckMesh);
    bodyPivot.add(neckPivot);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.15, 0.48);
    neckPivot.add(headPivot);

    const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), skullMat);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.88, 5), skullMat);
    snout.rotation.x = Math.PI / 2 + 0.22;
    snout.position.set(0, -0.14, 0.58);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.65), skullMat);
    jaw.position.set(0, -0.26, 0.42);
    jaw.rotation.x = 0.28;
    headPivot.add(cranium, snout, jaw);

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), moonCrownMat);
      eye.position.set(side * 0.22, 0.04, 0.26);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.95, 5), antlerMat);
      beam.position.set(side * 0.65, 0.88, -0.14);
      beam.rotation.z = -side * 0.52;
      beam.rotation.x = -0.28;
      const tine1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 1.05, 5), antlerMat);
      tine1.position.set(side * 1.12, 1.48, 0.06);
      tine1.rotation.z = -side * 0.18;
      const tine2 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.85, 5), antlerMat);
      tine2.position.set(side * 0.82, 1.56, -0.35);
      tine2.rotation.z = -side * 0.72;
      headPivot.add(eye, beam, tine1, tine2);
    });

    // Levitating Moonlit Crescent Relic suspended between antlers!
    const crownCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 5, 10, Math.PI * 1.35), moonCrownMat);
    crownCrescent.position.set(0, 1.32, -0.08);
    crownCrescent.rotation.z = 0.4;
    headPivot.add(crownCrescent);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.18, -1.25);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 4), hideMat);
    tail.rotation.x = -0.8;
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    const makeStagLeg = (x: number, z: number) => {
      const upper = new THREE.Group();
      upper.position.set(x, -0.22, z);
      const uMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.74, 5), hideMat);
      uMesh.position.y = -0.36;
      upper.add(uMesh);
      const lower = new THREE.Group();
      lower.position.y = -0.72;
      const lMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.72, 5), skullMat);
      lMesh.position.y = -0.35;
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.22), antlerMat);
      hoof.position.set(0, -0.68, 0.04);
      lower.add(lMesh, hoof);
      upper.add(lower);
      bodyPivot.add(upper);
      return { upper, lower };
    };
    const fl = makeStagLeg(-0.46, 0.82);
    const fr = makeStagLeg(0.46, 0.82);
    const bl = makeStagLeg(-0.46, -0.86);
    const br = makeStagLeg(0.46, -0.86);

    const quadruped: QuadrupedSkeleton = {
      bodyPivot,
      neckPivot,
      headPivot,
      tailPivot,
      flUpper: fl.upper,
      flLower: fl.lower,
      frUpper: fr.upper,
      frLower: fr.lower,
      blUpper: bl.upper,
      blLower: bl.lower,
      brUpper: br.upper,
      brLower: br.lower,
      baseBodyY: 1.65,
      stridePhase: 0,
      clothPanels: [shroud],
    };
    return { root, body, quadruped, clothPanels, crown: crownCrescent, flashMaterials };
  }

  // =========================================================================
  // BOSS 2: THE FACELESS KING (Towering Royal Sovereign + Broken Gold Crown + Cloth)
  // =========================================================================
  if (kind === 'faceless_king') {
    addContactShadow(root, 2.4, textures);
    const s = 1.62;
    const skel = createHumanoidSkeleton(body, {
      hipY: 1.0 * s,
      hipWidth: 0.34 * s,
      lowerSpineH: 0.26 * s,
      chestH: 0.44 * s,
      shoulderW: 0.5 * s,
      upperArmL: 0.36 * s,
      forearmL: 0.34 * s,
      thighL: 0.48 * s,
      shinL: 0.48 * s,
      neckH: 0.14 * s,
    });

    const royalMantle = trackMat(
      createGriddCharMaterial({
        color: 0x221445,
        map: textures.runeCloth,
        roughness: 0.76,
        metalness: 0.16,
        rimColor: 0xe6c373,
        rimStrength: 0.52,
        side: THREE.DoubleSide,
      }),
    );
    const goldMat = trackMat(
      createGriddCharMaterial({
        color: 0xdcb45c,
        map: textures.weatheredMetal,
        roughness: 0.26,
        metalness: 0.9,
        rimColor: 0xffe49e,
        rimStrength: 0.48,
      }),
    );
    const voidHeadMat = new THREE.MeshStandardMaterial({
      color: 0x05030a,
      emissive: 0x731440,
      emissiveIntensity: 0.75,
      roughness: 0.95,
      flatShading: true,
    });
    const eclipseGlow = new THREE.MeshStandardMaterial({
      color: 0x6ce8ff,
      emissive: 0xe6294b,
      emissiveIntensity: 1.95,
      flatShading: true,
    });

    buildArmoredLimbs(skel, royalMantle, goldMat, s);

    // Gilded royal cuirass & high collar
    const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.24 * s, 0.48 * s, 8), goldMat);
    cuirass.position.y = 0.22 * s;
    cuirass.castShadow = true;
    const highCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38 * s, 0.28 * s, 0.28 * s, 7, 1, true, Math.PI * 0.25, Math.PI * 1.5),
      royalMantle,
    );
    highCollar.position.y = 0.48 * s;
    skel.chest.add(cuirass, highCollar);

    // Hollow faceless eclipse-void head + floating spired royal crown + memory halo
    const voidHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.26 * s, 0), voidHeadMat);
    voidHead.position.y = 0.18 * s;
    skel.head.add(voidHead);

    const crownGroup = new THREE.Group();
    crownGroup.position.y = 0.52 * s;
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.32 * s, 0.055 * s, 5, 10), goldMat);
    crownRing.rotation.x = Math.PI / 2;
    crownGroup.add(crownRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.05 * s, (i % 2 === 0 ? 0.34 : 0.2) * s, 4), goldMat);
      spire.position.set(Math.cos(a) * 0.31 * s, 0.14 * s, Math.sin(a) * 0.31 * s);
      crownGroup.add(spire);
    }
    skel.head.add(crownGroup);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75 * s, 0.045 * s, 5, 14), eclipseGlow);
    halo.position.set(0, 0.3 * s, -0.36 * s);
    skel.head.add(halo);

    // Flowing royal cape + long royal front tabard (Vertex Cloth!)
    const cape = createClothPanel(royalMantle, {
      topWidth: 0.72 * s,
      bottomWidth: 1.25 * s,
      length: 1.52 * s,
      cols: 5,
      rows: 7,
      backCurve: -0.26 * s,
      tatterDepth: 0.16 * s,
    });
    cape.mesh.position.set(0, 0.42 * s, -0.24 * s);
    const tabard = createClothPanel(royalMantle, {
      topWidth: 0.32 * s,
      bottomWidth: 0.46 * s,
      length: 0.96 * s,
      cols: 3,
      rows: 5,
      backCurve: 0.08 * s,
      tatterDepth: 0.1 * s,
      isFrontTabard: true,
    });
    tabard.mesh.position.set(0, 0.04 * s, 0.26 * s);
    skel.chest.add(cape.mesh);
    skel.hips.add(tabard.mesh);
    skel.clothPanels.push(cape, tabard);
    clothPanels.push(cape, tabard);

    // Colossal Eclipse Greatsword
    const weaponPivot = new THREE.Group();
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.1 * s, 0.12 * s), goldMat);
    hilt.position.z = 0.24 * s;
    const greatsword = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.06 * s, 1.95 * s), eclipseGlow);
    greatsword.position.z = 1.22 * s;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.48 * s, 4), eclipseGlow);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 2.4 * s;
    weaponPivot.add(hilt, greatsword, tip);
    skel.rightHand.add(weaponPivot);

    return { root, body, skeleton: skel, clothPanels, weaponPivot, crown: crownGroup, halo, flashMaterials };
  }

  // =========================================================================
  // BOSS 3: THE MIRROR WANDERER (Dark Mirrored Reflection of the Hero!)
  // =========================================================================
  if (kind === 'mirror_wanderer') {
    addContactShadow(root, 1.55, textures);
    const s = 1.32;
    const skel = createHumanoidSkeleton(body, {
      hipY: 0.94 * s,
      hipWidth: 0.28 * s,
      lowerSpineH: 0.23 * s,
      chestH: 0.38 * s,
      shoulderW: 0.4 * s,
      upperArmL: 0.32 * s,
      forearmL: 0.3 * s,
      thighL: 0.44 * s,
      shinL: 0.44 * s,
      neckH: 0.1 * s,
    });

    const mirrorCloak = trackMat(
      createGriddCharMaterial({
        color: 0x200e33,
        map: textures.runeCloth,
        roughness: 0.68,
        metalness: 0.26,
        rimColor: 0xff4568,
        rimStrength: 0.56,
        side: THREE.DoubleSide,
      }),
    );
    const mirrorGlass = trackMat(
      createGriddCharMaterial({
        color: 0xe6f4ff,
        map: textures.weatheredMetal,
        emissive: 0xd92b4b,
        emissiveIntensity: 1.0,
        roughness: 0.12,
        metalness: 0.94,
        rimColor: 0xff5277,
        rimStrength: 0.55,
      }),
    );

    buildArmoredLimbs(skel, mirrorCloak, mirrorGlass, s);

    const cuirass = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.36 * s, 0.28 * s), mirrorGlass);
    cuirass.position.set(0, 0.2 * s, 0.04 * s);
    skel.chest.add(cuirass);

    // Cracked mirrored visage inside dark hood + crimson eyes
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.36 * s, 0.64 * s, 6), mirrorCloak);
    hood.position.set(0, 0.26 * s, -0.06 * s);
    hood.rotation.x = -0.22;
    const mask = new THREE.Mesh(new THREE.OctahedronGeometry(0.22 * s, 0), mirrorGlass);
    mask.position.set(0, 0.16 * s, 0.08 * s);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b58 });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.03 * s, 0.04 * s), eyeMat);
    eyeL.position.set(-0.08 * s, 0.18 * s, 0.26 * s);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08 * s;
    skel.head.add(hood, mask, eyeL, eyeR);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.84 * s, 0.055 * s, 5, 14),
      new THREE.MeshStandardMaterial({
        color: 0xff5277,
        emissive: 0xd92b4b,
        emissiveIntensity: 1.9,
        flatShading: true,
      }),
    );
    halo.position.set(0, 0.24 * s, -0.34 * s);
    skel.head.add(halo);

    const cape = createClothPanel(mirrorCloak, {
      topWidth: 0.62 * s,
      bottomWidth: 1.08 * s,
      length: 1.38 * s,
      cols: 5,
      rows: 7,
      backCurve: -0.24 * s,
      tatterDepth: 0.16 * s,
    });
    cape.mesh.position.set(0, 0.36 * s, -0.2 * s);
    skel.chest.add(cape.mesh);
    skel.clothPanels.push(cape);
    clothPanels.push(cape);

    const weaponPivot = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15 * s, 0.05 * s, 1.75 * s), mirrorGlass);
    blade.position.z = 1.0 * s;
    weaponPivot.add(blade);
    skel.rightHand.add(weaponPivot);

    return { root, body, skeleton: skel, clothPanels, weaponPivot, halo, flashMaterials };
  }

  // =========================================================================
  // BOSS 4: THE HOLLOW MOON (Colossal Weeping Lunar Visage + Flowing Silver Ribbons)
  // =========================================================================
  if (kind === 'hollow_moon') {
    addContactShadow(root, 3.2, textures);
    const moonMat = trackMat(
      createGriddCharMaterial({
        color: 0xcbe8ff,
        map: textures.weatheredStone,
        emissive: 0x264873,
        emissiveIntensity: 0.65,
        roughness: 0.62,
        rimColor: 0x7df7ff,
        rimStrength: 0.6,
      }),
    );
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x060512 });
    const tearGlowMat = new THREE.MeshStandardMaterial({
      color: 0x52eeff,
      emissive: 0x22d4ff,
      emissiveIntensity: 2.2,
      flatShading: true,
    });
    const crimsonCrackMat = new THREE.MeshBasicMaterial({ color: 0xe6294b });
    const ribbonMat = createGriddCharMaterial({
      color: 0x2a4578,
      map: textures.runeCloth,
      emissive: 0x164266,
      emissiveIntensity: 0.7,
      rimColor: 0x7cf5ff,
      rimStrength: 0.55,
      side: THREE.DoubleSide,
    });

    const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(2.35, 2), moonMat);
    sphere.position.y = 3.55;
    sphere.castShadow = true;

    // Deep sculpted weeping lunar visage + glowing tear fissures
    const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.4), socketMat);
    leftEye.position.set(-0.78, 3.96, 2.02);
    leftEye.rotation.z = 0.24;
    const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.4), socketMat);
    rightEye.position.set(0.78, 3.96, 2.02);
    rightEye.rotation.z = -0.24;

    const lPupil = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), tearGlowMat);
    lPupil.position.set(-0.78, 3.92, 2.28);
    const rPupil = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), tearGlowMat);
    rPupil.position.set(0.78, 3.92, 2.28);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.44, 0.4), socketMat);
    mouth.position.set(0, 2.8, 2.04);
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.95, 0.28), crimsonCrackMat);
    crack.position.set(0.18, 4.45, 2.14);
    crack.rotation.z = 0.25;

    // 3 Trailing Astral Silver Vertex-Cloth Ribbons hanging beneath the Moon!
    [-1.2, 0, 1.2].forEach((rx) => {
      const ribbon = createClothPanel(ribbonMat, {
        topWidth: 0.72,
        bottomWidth: 0.28,
        length: 2.45,
        cols: 3,
        rows: 6,
        backCurve: -0.32,
        tatterDepth: 0.22,
        windScale: 1.5,
      });
      ribbon.mesh.position.set(rx, 1.95, -0.35);
      body.add(ribbon.mesh);
      clothPanels.push(ribbon);
    });

    const outerRings = new THREE.Group();
    outerRings.position.y = 3.55;
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.12, 5, 20), tearGlowMat);
    ringA.rotation.x = Math.PI / 3;
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(3.95, 0.09, 5, 20), crimsonCrackMat);
    ringB.rotation.y = Math.PI / 4;
    outerRings.add(ringA, ringB);

    body.add(sphere, leftEye, rightEye, lPupil, rPupil, mouth, crack, outerRings);
    return { root, body, clothPanels, outerRings, flashMaterials };
  }

  // =========================================================================
  // BOSS 5: THE HOLLOW SUN (Gilded Celestial Furnace + Corona Blades + Flame Banners)
  // =========================================================================
  if (kind === 'hollow_sun') {
    addContactShadow(root, 3.4, textures);
    const furnaceMat = trackMat(
      createGriddCharMaterial({
        color: 0xffb338,
        emissive: 0xff5a14,
        emissiveIntensity: 1.5,
        roughness: 0.36,
        rimColor: 0xffe885,
        rimStrength: 0.6,
      }),
    );
    const goldMetal = trackMat(
      createGriddCharMaterial({
        color: 0xd99b38,
        map: textures.weatheredMetal,
        roughness: 0.26,
        metalness: 0.9,
        rimColor: 0xffd26b,
        rimStrength: 0.5,
      }),
    );
    const darkCoreMat = new THREE.MeshBasicMaterial({ color: 0x1a0604 });
    const bannerMat = createGriddCharMaterial({
      color: 0x7a2410,
      map: textures.runeCloth,
      emissive: 0xb83b12,
      emissiveIntensity: 0.85,
      rimColor: 0xffd26b,
      rimStrength: 0.55,
      side: THREE.DoubleSide,
    });

    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), furnaceMat);
    core.position.y = 3.75;
    const eclipseSlit = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.25, 0.42), darkCoreMat);
    eclipseSlit.position.set(0, 3.75, 2.12);

    const outerRings = new THREE.Group();
    outerRings.position.y = 3.75;
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.28, 0.18, 5, 16), goldMetal);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.98, 0.14, 5, 16), furnaceMat);
    ring2.rotation.x = Math.PI / 2;
    outerRings.add(ring1, ring2);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.55, 4), furnaceMat);
      ray.position.set(Math.cos(a) * 3.15, Math.sin(a) * 3.15, 0);
      ray.rotation.z = a - Math.PI / 2;
      outerRings.add(ray);
    }

    // Twin Blazing Solar Pennants streaming beneath the furnace
    [-1.4, 1.4].forEach((bx) => {
      const pennant = createClothPanel(bannerMat, {
        topWidth: 0.8,
        bottomWidth: 0.3,
        length: 2.5,
        cols: 3,
        rows: 6,
        backCurve: -0.28,
        tatterDepth: 0.25,
        windScale: 1.6,
      });
      pennant.mesh.position.set(bx, 2.1, -0.3);
      body.add(pennant.mesh);
      clothPanels.push(pennant);
    });

    body.add(core, eclipseSlit, outerRings);
    return { root, body, clothPanels, outerRings, flashMaterials };
  }

  // =========================================================================
  // BOSS 6: THE HOLLOW GAZE (Colossal Cosmic Eye + Sculpted Eyelids + Void Tendrils)
  // =========================================================================
  if (kind === 'hollow_gaze') {
    addContactShadow(root, 4.2, textures);
    const scleraMat = trackMat(
      createGriddCharMaterial({
        color: 0x160a24,
        map: textures.weatheredStone,
        emissive: 0x3b0f47,
        emissiveIntensity: 0.72,
        roughness: 0.52,
        rimColor: 0xe62958,
        rimStrength: 0.65,
      }),
    );
    const irisMat = new THREE.MeshStandardMaterial({
      color: 0xff2b55,
      emissive: 0xe61c3d,
      emissiveIntensity: 2.35,
      flatShading: true,
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x030108 });
    const lunarRingMat = new THREE.MeshBasicMaterial({ color: 0x52eeff });
    const solarRingMat = new THREE.MeshBasicMaterial({ color: 0xffa838 });
    const tendrilMat = createGriddCharMaterial({
      color: 0x1a082b,
      map: textures.runeCloth,
      emissive: 0x6b1448,
      emissiveIntensity: 0.75,
      rimColor: 0xff4268,
      rimStrength: 0.6,
      side: THREE.DoubleSide,
    });

    const eyeball = new THREE.Mesh(new THREE.IcosahedronGeometry(2.75, 2), scleraMat);
    eyeball.position.y = 4.25;

    const iris = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 0.35, 12), irisMat);
    iris.rotation.x = Math.PI / 2;
    iris.position.set(0, 4.25, 2.32);

    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.8, 0.38), pupilMat);
    pupil.position.set(0, 4.25, 2.54);

    // Sculpted jagged upper & lower ocular lids framing the Eye
    const upperLid = new THREE.Mesh(
      new THREE.TorusGeometry(2.85, 0.38, 5, 12, Math.PI),
      scleraMat,
    );
    upperLid.position.set(0, 4.45, 0.6);
    const lowerLid = upperLid.clone();
    lowerLid.rotation.z = Math.PI;
    lowerLid.position.set(0, 4.05, 0.6);

    const outerRings = new THREE.Group();
    outerRings.position.y = 4.25;
    const ringMoon = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.13, 5, 20), lunarRingMat);
    ringMoon.rotation.x = Math.PI / 3;
    const ringSun = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.13, 5, 20), solarRingMat);
    ringSun.rotation.y = Math.PI / 3;
    outerRings.add(ringMoon, ringSun);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), scleraMat);
      shard.position.set(Math.cos(a) * 5.1, Math.sin(a) * 2.25, Math.sin(a * 2) * 1.45);
      outerRings.add(shard);
    }

    // 4 Void-cloth reality tendrils streaming beneath The Hollow Gaze
    [-1.6, -0.55, 0.55, 1.6].forEach((tx) => {
      const tendril = createClothPanel(tendrilMat, {
        topWidth: 0.68,
        bottomWidth: 0.22,
        length: 2.75,
        cols: 3,
        rows: 6,
        backCurve: -0.3,
        tatterDepth: 0.28,
        windScale: 1.75,
      });
      tendril.mesh.position.set(tx, 2.2, -0.3);
      body.add(tendril.mesh);
      clothPanels.push(tendril);
    });

    body.add(eyeball, iris, pupil, upperLid, lowerLid, outerRings);
    return { root, body, clothPanels, pupil, outerRings, flashMaterials };
  }

  // =========================================================================
  // ROAMING CELESTIAL FUSION MINI-BOSS #1: ECLIPSE CONJOINED (Sun + Moon)
  // =========================================================================
  if (kind === 'eclipse_conjoined') {
    addContactShadow(root, 2.05, textures);
    const s = 1.62;
    const skel = createHumanoidSkeleton(body, {
      hipY: 1.02 * s,
      hipWidth: 0.42 * s,
      lowerSpineH: 0.28 * s,
      chestH: 0.52 * s,
      shoulderW: 0.58 * s,
      upperArmL: 0.4 * s,
      forearmL: 0.38 * s,
      thighL: 0.48 * s,
      shinL: 0.48 * s,
      neckH: 0.14 * s,
    });

    const solarMetalMat = trackMat(
      createGriddCharMaterial({
        color: 0xd98c38,
        map: textures.weatheredMetal,
        roughness: 0.34,
        metalness: 0.78,
        emissive: 0x8a2c0e,
        emissiveIntensity: 0.72,
        rimColor: 0xffb84d,
        rimStrength: 0.65,
      }),
    );
    const lunarStoneMat = trackMat(
      createGriddCharMaterial({
        color: 0xbcd0f7,
        map: textures.weatheredStone,
        roughness: 0.56,
        metalness: 0.24,
        emissive: 0x2c417d,
        emissiveIntensity: 0.68,
        rimColor: 0x62f4ff,
        rimStrength: 0.62,
      }),
    );
    const eclipseRobeMat = trackMat(
      createGriddCharMaterial({
        color: 0x1b1533,
        map: textures.wovenCloak,
        roughness: 0.86,
        rimColor: 0xff8a3b,
        rimStrength: 0.44,
        side: THREE.DoubleSide,
      }),
    );
    const sunCoreMat = new THREE.MeshBasicMaterial({ color: 0xffcc52 });
    const moonCoreMat = new THREE.MeshBasicMaterial({ color: 0x6ef6ff });
    const voidMat = new THREE.MeshBasicMaterial({ color: 0x090410 });

    buildArmoredLimbs(skel, eclipseRobeMat, solarMetalMat, s);

    // Split asymmetrical chest: molten solar armor on right (+X), pale lunar cuirass on left (-X)
    const solarHalfChest = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 0.56 * s, 0.36 * s), solarMetalMat);
    solarHalfChest.position.set(0.18 * s, 0.26 * s, 0);
    const lunarHalfChest = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.52 * s, 0.34 * s), lunarStoneMat);
    lunarHalfChest.position.set(-0.18 * s, 0.24 * s, 0);
    const fusedHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.18 * s, 0), sunCoreMat);
    fusedHeart.position.set(0.05 * s, 0.26 * s, 0.22 * s);
    const lunarTearGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14 * s, 0), moonCoreMat);
    lunarTearGem.position.set(-0.08 * s, 0.24 * s, 0.21 * s);
    skel.chest.add(solarHalfChest, lunarHalfChest, fusedHeart, lunarTearGem);

    // Asymmetrical pauldrons (spiked sun shoulder on right, crescent lunar shoulder on left)
    const sunPauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26 * s, 0), solarMetalMat);
    sunPauldron.position.set(0.56 * s, 0.46 * s, 0);
    const moonPauldron = new THREE.Mesh(
      new THREE.TorusGeometry(0.24 * s, 0.08 * s, 8, 16, Math.PI * 1.25),
      lunarStoneMat,
    );
    moonPauldron.position.set(-0.56 * s, 0.44 * s, 0);
    moonPauldron.rotation.z = 0.6;
    skel.chest.add(sunPauldron, moonPauldron);

    // TWIN CONJOINED CELESTIAL HEADS fused at the collar!
    const sunHead = new THREE.Group();
    sunHead.position.set(0.22 * s, 0.22 * s, 0.04 * s);
    sunHead.rotation.z = -0.14;
    const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 16, 12), solarMetalMat);
    sunDisc.scale.set(1.0, 1.08, 0.72);
    const sunEyeL = new THREE.Mesh(new THREE.CircleGeometry(0.055 * s, 10), voidMat);
    sunEyeL.position.set(-0.08 * s, 0.05 * s, 0.19 * s);
    const sunEyeR = sunEyeL.clone();
    sunEyeR.position.x = 0.08 * s;
    const sunPupilL = new THREE.Mesh(new THREE.CircleGeometry(0.025 * s, 8), sunCoreMat);
    sunPupilL.position.set(-0.08 * s, 0.05 * s, 0.2 * s);
    const sunPupilR = sunPupilL.clone();
    sunPupilR.position.x = 0.08 * s;
    const sunGrin = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.055 * s, 0.04 * s), voidMat);
    sunGrin.position.set(0, -0.09 * s, 0.19 * s);
    sunHead.add(sunDisc, sunEyeL, sunEyeR, sunPupilL, sunPupilR, sunGrin);
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.4 + (i / 6) * Math.PI * 1.2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.045 * s, 0.24 * s, 5), sunCoreMat);
      ray.position.set(Math.cos(a) * 0.34 * s, Math.sin(a) * 0.34 * s, -0.02 * s);
      ray.rotation.z = a - Math.PI / 2;
      sunHead.add(ray);
    }

    const moonHead = new THREE.Group();
    moonHead.position.set(-0.22 * s, 0.18 * s, 0.03 * s);
    moonHead.rotation.z = 0.16;
    const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 16, 12), lunarStoneMat);
    moonDisc.scale.set(0.96, 1.12, 0.72);
    const moonEyeL = new THREE.Mesh(new THREE.CircleGeometry(0.055 * s, 10), voidMat);
    moonEyeL.position.set(-0.075 * s, 0.04 * s, 0.18 * s);
    const moonEyeR = moonEyeL.clone();
    moonEyeR.position.x = 0.075 * s;
    const moonIrisL = new THREE.Mesh(new THREE.CircleGeometry(0.028 * s, 8), moonCoreMat);
    moonIrisL.position.set(-0.075 * s, 0.04 * s, 0.19 * s);
    const moonIrisR = moonIrisL.clone();
    moonIrisR.position.x = 0.075 * s;
    const moonMouth = new THREE.Mesh(new THREE.TorusGeometry(0.07 * s, 0.015 * s, 6, 12, Math.PI), voidMat);
    moonMouth.position.set(0, -0.1 * s, 0.18 * s);
    moonHead.add(moonDisc, moonEyeL, moonEyeR, moonIrisL, moonIrisR, moonMouth);

    skel.head.add(sunHead, moonHead);

    // Interlocked orbiting Solar-Lunar Eclipse Halo Rings
    const outerRings = new THREE.Group();
    outerRings.position.set(0, 0.32 * s, -0.18 * s);
    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95 * s, 0.036 * s, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xff9e3b, transparent: true, opacity: 0.78 }),
    );
    const silverRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12 * s, 0.032 * s, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x62e8ff, transparent: true, opacity: 0.74 }),
    );
    silverRing.rotation.x = Math.PI * 0.25;
    silverRing.rotation.y = Math.PI * 0.22;
    outerRings.add(goldRing, silverRing);
    skel.chest.add(outerRings);

    // Dual golden-ember + silver-indigo volumetric glow lights
    const solarLight = new THREE.PointLight(0xff8c2e, 4.4, 14, 1.5);
    solarLight.position.set(0.55 * s, 0.45 * s, 0.45 * s);
    const lunarLight = new THREE.PointLight(0x62d9ff, 3.8, 14, 1.5);
    lunarLight.position.set(-0.55 * s, 0.45 * s, 0.45 * s);
    skel.chest.add(solarLight, lunarLight);

    // Tattered Eclipse Cloak
    const cape = createClothPanel(eclipseRobeMat, {
      topWidth: 0.92 * s,
      bottomWidth: 1.55 * s,
      length: 1.6 * s,
      cols: 5,
      rows: 7,
      backCurve: -0.28 * s,
      tatterDepth: 0.2 * s,
    });
    cape.mesh.position.set(0, 0.42 * s, -0.26 * s);
    skel.chest.add(cape.mesh);
    skel.clothPanels.push(cape);
    clothPanels.push(cape);

    // Right Hand: Blazing Solar-Lunar Cleaver Halberd
    const weaponPivot = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * s, 0.056 * s, 2.35 * s, 6), solarMetalMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.85 * s;
    const sunBlade = new THREE.Mesh(new THREE.BoxGeometry(0.54 * s, 0.06 * s, 0.85 * s), sunCoreMat);
    sunBlade.position.set(0.14 * s, 0, 1.92 * s);
    const moonCrescentEdge = new THREE.Mesh(
      new THREE.TorusGeometry(0.38 * s, 0.045 * s, 6, 16, Math.PI * 1.1),
      moonCoreMat,
    );
    moonCrescentEdge.rotation.x = Math.PI / 2;
    moonCrescentEdge.rotation.z = Math.PI * 0.5;
    moonCrescentEdge.position.set(-0.12 * s, 0, 1.98 * s);
    weaponPivot.add(shaft, sunBlade, moonCrescentEdge);
    skel.rightHand.add(weaponPivot);

    // Left Hand: Orbiting Lunar Gravity Orb
    const gravOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19 * s, 1), moonCoreMat);
    gravOrb.position.set(0, -0.12 * s, 0.22 * s);
    skel.leftHand.add(gravOrb);

    return { root, body, skeleton: skel, clothPanels, weaponPivot, outerRings, flashMaterials };
  }

  // =========================================================================
  // ROAMING CELESTIAL FUSION MINI-BOSS #2: STAR-CROWNED DARK CRESCENT HERALD
  // =========================================================================
  if (kind === 'crescent_herald') {
    addContactShadow(root, 1.85, textures);
    const s = 1.54;
    const skel = createHumanoidSkeleton(body, {
      hipY: 1.08 * s,
      hipWidth: 0.34 * s,
      lowerSpineH: 0.28 * s,
      chestH: 0.48 * s,
      shoulderW: 0.5 * s,
      upperArmL: 0.38 * s,
      forearmL: 0.36 * s,
      thighL: 0.46 * s,
      shinL: 0.46 * s,
      neckH: 0.14 * s,
    });

    const voidRobeMat = trackMat(
      createGriddCharMaterial({
        color: 0x120d26,
        map: textures.wovenCloak,
        roughness: 0.88,
        emissive: 0x1b1240,
        emissiveIntensity: 0.52,
        rimColor: 0xa47cff,
        rimStrength: 0.65,
        side: THREE.DoubleSide,
      }),
    );
    const silverCrescentMat = trackMat(
      createGriddCharMaterial({
        color: 0x9faee6,
        map: textures.weatheredMetal,
        roughness: 0.32,
        metalness: 0.82,
        emissive: 0x4b3b8c,
        emissiveIntensity: 0.65,
        rimColor: 0xc299ff,
        rimStrength: 0.68,
      }),
    );
    const darkMoonMat = trackMat(
      createGriddCharMaterial({
        color: 0x1b1830,
        map: textures.weatheredStone,
        roughness: 0.72,
        emissive: 0x261c52,
        emissiveIntensity: 0.6,
        rimColor: 0xb48cff,
        rimStrength: 0.72,
      }),
    );
    const burningStarMat = new THREE.MeshBasicMaterial({ color: 0xffe88c });
    const violetGlowMat = new THREE.MeshBasicMaterial({ color: 0xc28cff });
    const voidMat = new THREE.MeshBasicMaterial({ color: 0x05020d });

    buildArmoredLimbs(skel, voidRobeMat, silverCrescentMat, s);

    // Tall tapered dark astral robe torso with glowing star-sigil sternum
    const robeTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.46 * s, 0.78 * s, 7), voidRobeMat);
    robeTorso.position.y = 0.18 * s;
    const starSigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.15 * s, 0), burningStarMat);
    starSigil.position.set(0, 0.28 * s, 0.29 * s);
    skel.chest.add(robeTorso, starSigil);

    // HEAD: Shadowed Dark-Moon Eclipse Face cradled inside a Giant Gleaming Crescent Crest!
    const darkMoonDisc = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 18, 14), darkMoonMat);
    darkMoonDisc.scale.set(0.95, 1.08, 0.72);
    darkMoonDisc.position.set(0, 0.22 * s, 0.02 * s);
    const eyeSockL = new THREE.Mesh(new THREE.CircleGeometry(0.06 * s, 10), voidMat);
    eyeSockL.position.set(-0.09 * s, 0.26 * s, 0.22 * s);
    const eyeSockR = eyeSockL.clone();
    eyeSockR.position.x = 0.09 * s;
    const eyeGlowL = new THREE.Mesh(new THREE.CircleGeometry(0.032 * s, 8), violetGlowMat);
    eyeGlowL.position.set(-0.09 * s, 0.26 * s, 0.232 * s);
    const eyeGlowR = eyeGlowL.clone();
    eyeGlowR.position.x = 0.09 * s;
    const darkSmile = new THREE.Mesh(new THREE.TorusGeometry(0.085 * s, 0.016 * s, 6, 14, Math.PI), violetGlowMat);
    darkSmile.rotation.z = Math.PI;
    darkSmile.position.set(0, 0.13 * s, 0.22 * s);

    const crescentCrest = new THREE.Mesh(
      new THREE.TorusGeometry(0.46 * s, 0.075 * s, 8, 24, Math.PI * 1.38),
      silverCrescentMat,
    );
    crescentCrest.position.set(0, 0.26 * s, -0.04 * s);
    crescentCrest.rotation.z = Math.PI * 0.82;
    skel.head.add(darkMoonDisc, eyeSockL, eyeSockR, eyeGlowL, eyeGlowR, darkSmile, crescentCrest);

    // ORBITING CROWN OF 6 BURNING STARS hovering above & around the Crescent Herald!
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.84 * s, 0);
    const starRingTrack = new THREE.Mesh(
      new THREE.TorusGeometry(0.68 * s, 0.018 * s, 6, 28),
      new THREE.MeshBasicMaterial({ color: 0xb685ff, transparent: true, opacity: 0.55 }),
    );
    starRingTrack.rotation.x = Math.PI / 2;
    crownGroup.add(starRingTrack);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const starNode = new THREE.Group();
      starNode.position.set(Math.cos(a) * 0.68 * s, Math.sin(i * 1.3) * 0.09 * s, Math.sin(a) * 0.68 * s);
      const starA = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 * s, 0), burningStarMat);
      const starB = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 * s, 0), violetGlowMat);
      starB.rotation.set(Math.PI / 4, Math.PI / 4, 0);
      starB.scale.setScalar(0.84);
      starNode.add(starA, starB);
      crownGroup.add(starNode);
    }
    skel.head.add(crownGroup);

    // Volumetric midnight-violet glow light
    const heraldLight = new THREE.PointLight(0x9a6bff, 4.5, 16, 1.5);
    heraldLight.position.set(0, 0.5 * s, 0.35 * s);
    skel.chest.add(heraldLight);

    // Flowing midnight shroud cape
    const cape = createClothPanel(voidRobeMat, {
      topWidth: 0.82 * s,
      bottomWidth: 1.52 * s,
      length: 1.72 * s,
      cols: 5,
      rows: 7,
      backCurve: -0.3 * s,
      tatterDepth: 0.24 * s,
    });
    cape.mesh.position.set(0, 0.42 * s, -0.22 * s);
    skel.chest.add(cape.mesh);
    skel.clothPanels.push(cape);
    clothPanels.push(cape);

    // Starfall Astrolabe Staff in Right Hand
    const weaponPivot = new THREE.Group();
    const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * s, 0.044 * s, 2.3 * s, 6), silverCrescentMat);
    staffShaft.rotation.x = Math.PI / 2;
    staffShaft.position.z = 0.88 * s;
    const staffCrescent = new THREE.Mesh(
      new THREE.TorusGeometry(0.26 * s, 0.038 * s, 6, 16, Math.PI * 1.35),
      silverCrescentMat,
    );
    staffCrescent.position.z = 2.08 * s;
    staffCrescent.rotation.z = Math.PI * 0.85;
    const staffStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.14 * s, 0), burningStarMat);
    staffStar.position.z = 2.12 * s;
    weaponPivot.add(staffShaft, staffCrescent, staffStar);
    skel.rightHand.add(weaponPivot);

    return {
      root,
      body,
      skeleton: skel,
      clothPanels,
      levitating: true,
      weaponPivot,
      crown: crownGroup,
      outerRings: crownGroup,
      flashMaterials,
    };
  }

  // =========================================================================
  // 14. GOLEMS (Frost Golem Boss, Magma Golem, Rock Golem, Frost Minion)
  // =========================================================================
  if (
    kind === 'frost_golem' ||
    kind === 'magma_golem' ||
    kind === 'cinder_colossus' ||
    kind === 'rock_golem' ||
    kind === 'frost_minion'
  ) {
    const isFrost = kind === 'frost_golem' || kind === 'frost_minion';
    const isMagma = kind === 'magma_golem' || kind === 'cinder_colossus';
    const s =
      kind === 'cinder_colossus'
        ? 2.02
        : kind === 'frost_golem'
          ? 1.72
          : kind === 'magma_golem'
            ? 1.56
            : kind === 'frost_minion'
              ? 0.84
              : 1.38;
    addContactShadow(root, 1.3 * s, textures);

    const skel = createHumanoidSkeleton(body, {
      hipY: 0.92 * s,
      hipWidth: 0.32 * s,
      lowerSpineH: 0.24 * s,
      chestH: 0.42 * s,
      shoulderW: 0.56 * s,
      upperArmL: 0.38 * s,
      forearmL: 0.36 * s,
      thighL: 0.44 * s,
      shinL: 0.44 * s,
      neckH: 0.08 * s,
    });

    const coreColor = isFrost ? 0x52e8ff : isMagma ? 0xff6224 : 0xa3b0cc;
    const stoneMat = trackMat(
      createGriddCharMaterial({
        color: isFrost ? 0x20486e : isMagma ? 0x2b1716 : 0x3b404f,
        map: textures.weatheredStone,
        roughness: isFrost ? 0.35 : 0.86,
        metalness: isFrost ? 0.22 : 0.14,
        rimColor: coreColor,
        rimStrength: 0.52,
      }),
    );
    const fissureMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: coreColor,
        emissive: coreColor,
        emissiveIntensity: isFrost ? 1.55 : isMagma ? 2.1 : 0.55,
        roughness: 0.28,
        flatShading: true,
      }),
    );

    const pelvis = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46 * s, 0), stoneMat);
    pelvis.scale.set(1.1, 0.72, 0.88);
    skel.hips.add(pelvis);

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68 * s, 0), stoneMat);
    torso.scale.set(1.22, 1.05, 0.92);
    torso.position.y = 0.28 * s;
    torso.castShadow = true;
    skel.chest.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * s, 0), fissureMat);
    core.position.set(0, 0.28 * s, 0.5 * s);
    skel.chest.add(core);

    // Jagged back crystal / lava spikes (also where frost_minion surges from!)
    const spikeCount = kind === 'frost_golem' ? 5 : 3;
    for (let i = 0; i < spikeCount; i++) {
      const sp = new THREE.Mesh(
        new THREE.ConeGeometry(0.14 * s, (0.48 + (i % 2) * 0.18) * s, 5),
        isFrost || isMagma ? fissureMat : stoneMat,
      );
      const frac = i - (spikeCount - 1) / 2;
      sp.position.set(frac * 0.25 * s, 0.56 * s, -0.34 * s);
      sp.rotation.x = -0.58;
      sp.rotation.z = -frac * 0.2;
      skel.chest.add(sp);
    }

    // Boulder / Ice Head
    const headMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 * s, 0), stoneMat);
    headMesh.position.set(0, 0.18 * s, 0.08 * s);
    skel.head.add(headMesh);
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.045 * s, 0.06 * s), fissureMat);
      eye.position.set(side * 0.11 * s, 0.2 * s, 0.34 * s);
      skel.head.add(eye);
    });

    // Heavy stone/ice arms & boulder fists
    const armGeo = new THREE.CylinderGeometry(0.2 * s, 0.17 * s, 0.44 * s, 6);
    const fistGeo = new THREE.DodecahedronGeometry(0.22 * s, 0);
    [skel.leftUpperArm, skel.rightUpperArm, skel.leftForearm, skel.rightForearm].forEach((a) => {
      const m = new THREE.Mesh(armGeo, stoneMat);
      m.position.y = -0.2 * s;
      a.add(m);
    });
    [skel.leftHand, skel.rightHand].forEach((h) => {
      h.add(new THREE.Mesh(fistGeo, stoneMat));
      if (isFrost || isMagma) {
        const knuckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 * s, 0), fissureMat);
        knuckle.position.z = 0.16 * s;
        h.add(knuckle);
      }
    });
    const legGeo = new THREE.CylinderGeometry(0.21 * s, 0.18 * s, 0.48 * s, 6);
    [skel.leftThigh, skel.rightThigh, skel.leftShin, skel.rightShin].forEach((l) => {
      const m = new THREE.Mesh(legGeo, stoneMat);
      m.position.y = -0.22 * s;
      l.add(m);
    });

    const weaponPivot = new THREE.Group();
    if (kind === 'frost_golem') {
      const iceBlade = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 1.45 * s, 5), fissureMat);
      iceBlade.rotation.x = Math.PI / 2;
      iceBlade.position.z = 0.85 * s;
      weaponPivot.add(iceBlade);
    }
    skel.rightHand.add(weaponPivot);

    return { root, body, skeleton: skel, clothPanels, weaponPivot, hunched: true, flashMaterials };
  }

  // =========================================================================
  // 15. VOLCANO & LONG STRETCH WARRIORS (Orc, Flame Skeletons, Corrupted Armor)
  // =========================================================================
  if (
    kind === 'orc_warrior' ||
    kind === 'flame_skeleton' ||
    kind === 'flame_skeleton_leader' ||
    kind === 'corrupted_armor_guard' ||
    kind === 'crypt_warden' ||
    kind === 'astral_sentinel'
  ) {
    const isOrc = kind === 'orc_warrior';
    const isArmor = kind === 'corrupted_armor_guard' || kind === 'astral_sentinel';
    const isLeader = kind === 'flame_skeleton_leader' || kind === 'crypt_warden';
    const s = kind === 'astral_sentinel' ? 1.48 : kind === 'crypt_warden' ? 1.38 : isLeader || isArmor ? 1.2 : isOrc ? 1.24 : 1.06;
    addContactShadow(root, 0.98 * s, textures);

    const skel = createHumanoidSkeleton(body, {
      hipY: 0.9 * s,
      hipWidth: 0.27 * s,
      lowerSpineH: 0.22 * s,
      chestH: 0.37 * s,
      shoulderW: 0.4 * s,
      upperArmL: 0.32 * s,
      forearmL: 0.3 * s,
      thighL: 0.43 * s,
      shinL: 0.43 * s,
      neckH: 0.1 * s,
    });

    const glowHex = isOrc ? 0xffa042 : 0xff5422;
    const bodyMat = trackMat(
      createGriddCharMaterial({
        color: isOrc ? 0x3b4d2b : isArmor ? 0x2a1418 : 0xb59a8c,
        map: isArmor ? textures.weatheredMetal : textures.crackedBone,
        roughness: isArmor ? 0.36 : 0.72,
        metalness: isArmor ? 0.84 : 0.12,
        rimColor: glowHex,
        rimStrength: 0.46,
      }),
    );
    const steelMat = trackMat(
      createGriddCharMaterial({
        color: isArmor || isLeader ? 0x542622 : 0x626b7a,
        map: textures.weatheredMetal,
        roughness: 0.38,
        metalness: 0.82,
        rimColor: glowHex,
        rimStrength: 0.42,
      }),
    );
    const flameMat = new THREE.MeshStandardMaterial({
      color: glowHex,
      emissive: 0xe63514,
      emissiveIntensity: 1.9,
      flatShading: true,
    });

    if (isOrc || isArmor) {
      buildArmoredLimbs(skel, bodyMat, steelMat, s);
      const cuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.24 * s, 0.44 * s, 7), steelMat);
      cuirass.position.y = 0.2 * s;
      skel.chest.add(cuirass);
      if (isOrc) {
        const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.36 * s, 0.4 * s), bodyMat);
        cranium.position.y = 0.18 * s;
        skel.head.add(cranium);
        [-1, 1].forEach((side) => {
          const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.035 * s, 0.16 * s, 4), flameMat);
          tusk.position.set(side * 0.12 * s, 0.08 * s, 0.24 * s);
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.035 * s, 0.05 * s), flameMat);
          eye.position.set(side * 0.1 * s, 0.2 * s, 0.21 * s);
          skel.head.add(tusk, eye);
        });
      } else {
        const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.22 * s, 0.4 * s, 7), steelMat);
        helm.position.y = 0.2 * s;
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.05 * s, 0.08 * s), flameMat);
        visor.position.set(0, 0.21 * s, 0.19 * s);
        skel.head.add(helm, visor);
      }
    } else {
      buildSkeletonBody(skel, bodyMat, steelMat, s);
      attachSkull(skel.head, bodyMat, glowHex, s);
      if (isLeader) {
        const hornedCrown = new THREE.Mesh(new THREE.TorusGeometry(0.22 * s, 0.04 * s, 4, 8), steelMat);
        hornedCrown.rotation.x = Math.PI / 2;
        hornedCrown.position.y = 0.34 * s;
        const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 * s, 0), flameMat);
        crownGem.position.set(0, 0.4 * s, 0.16 * s);
        skel.head.add(hornedCrown, crownGem);
      }
      const flameHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.12 * s, 0), flameMat);
      flameHeart.position.set(0, 0.18 * s, 0.12 * s);
      skel.chest.add(flameHeart);
    }

    const capeMat = trackMat(
      createGriddCharMaterial({
        color: 0x3b1216,
        map: textures.wovenCloak,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    const cape = createClothPanel(capeMat, {
      topWidth: 0.5 * s,
      bottomWidth: 0.82 * s,
      length: 1.05 * s,
      cols: 4,
      rows: 5,
      backCurve: -0.18 * s,
      tatterDepth: 0.14 * s,
    });
    cape.mesh.position.set(0, 0.32 * s, -0.16 * s);
    skel.chest.add(cape.mesh);
    skel.clothPanels.push(cape);
    clothPanels.push(cape);

    // Weapon: Battle Axe for Orc / Skeleton Leader, Ember Blade for Flame Skeleton / Armor Guard
    const weaponPivot = new THREE.Group();
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * s, 0.046 * s, 1.48 * s, 6), steelMat);
    haft.rotation.x = Math.PI / 2;
    haft.position.z = 0.65 * s;
    weaponPivot.add(haft);
    if (isOrc || isLeader) {
      const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.04 * s, 0.36 * s), flameMat);
      axeBlade.position.set(0.14 * s, 0, 1.25 * s);
      const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 0.28 * s, 4), steelMat);
      backSpike.rotation.z = Math.PI / 2;
      backSpike.position.set(-0.18 * s, 0, 1.25 * s);
      weaponPivot.add(axeBlade, backSpike);
    } else {
      const swordBlade = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.03 * s, 1.15 * s), flameMat);
      swordBlade.position.z = 0.85 * s;
      weaponPivot.add(swordBlade);
    }
    skel.rightHand.add(weaponPivot);

    return { root, body, skeleton: skel, clothPanels, weaponPivot, flashMaterials };
  }

  // =========================================================================
  // 16. BOSS: THE LAVA QUEEN (Horned Molten Sorceress + Flame Aura)
  // =========================================================================
  if (kind === 'lava_queen' || kind === 'architect_of_fractures') {
    addContactShadow(root, 1.9, textures);
    const s = kind === 'architect_of_fractures' ? 1.58 : 1.42;
    const skel = createHumanoidSkeleton(body, {
      hipY: 0.96 * s,
      hipWidth: 0.26 * s,
      lowerSpineH: 0.26 * s,
      chestH: 0.4 * s,
      shoulderW: 0.42 * s,
      upperArmL: 0.34 * s,
      forearmL: 0.32 * s,
      thighL: 0.44 * s,
      shinL: 0.44 * s,
      neckH: 0.12 * s,
    });

    const obsidianMat = trackMat(
      createGriddCharMaterial({
        color: 0x241016,
        map: textures.weatheredMetal,
        roughness: 0.32,
        metalness: 0.82,
        rimColor: 0xff6e26,
        rimStrength: 0.62,
      }),
    );
    const robeMat = trackMat(
      createGriddCharMaterial({
        color: 0x3b0f18,
        map: textures.runeCloth,
        roughness: 0.78,
        rimColor: 0xff5a20,
        rimStrength: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    const moltenMat = new THREE.MeshStandardMaterial({
      color: 0xff7824,
      emissive: 0xff3b12,
      emissiveIntensity: 2.2,
      flatShading: true,
    });

    buildArmoredLimbs(skel, robeMat, obsidianMat, s);
    const corset = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.2 * s, 0.44 * s, 7), obsidianMat);
    corset.position.y = 0.22 * s;
    const emberHeart = new THREE.Mesh(new THREE.OctahedronGeometry(0.14 * s, 0), moltenMat);
    emberHeart.position.set(0, 0.24 * s, 0.22 * s);
    skel.chest.add(corset, emberHeart);

    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 0.44 * s, 6), obsidianMat);
    helm.position.y = 0.2 * s;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.045 * s, 0.06 * s), moltenMat);
    visor.position.set(0, 0.17 * s, 0.19 * s);
    skel.head.add(helm, visor);

    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.36 * s, 0);
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065 * s, 0.52 * s, 5), obsidianMat);
      horn.position.set(side * 0.18 * s, 0.18 * s, 0);
      horn.rotation.z = -side * 0.44;
      crownGroup.add(horn);
    });
    const crownFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.12 * s, 0), moltenMat);
    crownFlame.position.y = 0.28 * s;
    crownGroup.add(crownFlame);
    skel.head.add(crownGroup);

    const cape = createClothPanel(robeMat, {
      topWidth: 0.64 * s,
      bottomWidth: 1.18 * s,
      length: 1.46 * s,
      cols: 5,
      rows: 7,
      backCurve: -0.24 * s,
      tatterDepth: 0.16 * s,
    });
    cape.mesh.position.set(0, 0.38 * s, -0.2 * s);
    skel.chest.add(cape.mesh);
    skel.clothPanels.push(cape);
    clothPanels.push(cape);

    const weaponPivot = new THREE.Group();
    const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.046 * s, 2.2 * s, 6), obsidianMat);
    staffShaft.rotation.x = Math.PI / 2;
    staffShaft.position.z = 0.85 * s;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.2 * s, 0), moltenMat);
    orb.position.z = 2.02 * s;
    weaponPivot.add(staffShaft, orb);
    skel.rightHand.add(weaponPivot);

    return {
      root,
      body,
      skeleton: skel,
      clothPanels,
      levitating: true,
      weaponPivot,
      crown: crownGroup,
      flashMaterials,
    };
  }

  // =========================================================================
  // BOSS 7: THE GRAVEKEEPER (Iron Cage-Crown + Rib Cuirass + Soul Lantern + Spade Halberd)
  // =========================================================================
  addContactShadow(root, 2.25, textures);
  const s = 1.54;
  const skel = createHumanoidSkeleton(body, {
    hipY: 0.98 * s,
    hipWidth: 0.34 * s,
    lowerSpineH: 0.26 * s,
    chestH: 0.44 * s,
    shoulderW: 0.48 * s,
    upperArmL: 0.36 * s,
    forearmL: 0.34 * s,
    thighL: 0.46 * s,
    shinL: 0.46 * s,
    neckH: 0.12 * s,
  });

  const shroudMat = trackMat(
    createGriddCharMaterial({
      color: 0x26173d,
      map: textures.wovenCloak,
      roughness: 0.86,
      metalness: 0.12,
      rimColor: 0xff6233,
      rimStrength: 0.48,
      side: THREE.DoubleSide,
    }),
  );
  const ironMat = trackMat(
    createGriddCharMaterial({
      color: 0x626882,
      map: textures.weatheredMetal,
      roughness: 0.36,
      metalness: 0.86,
      rimColor: 0xff753b,
      rimStrength: 0.45,
    }),
  );
  const crimsonGlow = new THREE.MeshStandardMaterial({
    color: 0xff6233,
    emissive: 0xe6351c,
    emissiveIntensity: 2.1,
    flatShading: true,
  });

  buildArmoredLimbs(skel, shroudMat, ironMat, s);

  const ribCuirass = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.24 * s, 0.48 * s, 7), ironMat);
  ribCuirass.position.y = 0.22 * s;
  const heartFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 * s, 0), crimsonGlow);
  heartFlame.position.set(0, 0.22 * s, 0.26 * s);
  skel.chest.add(ribCuirass, heartFlame);

  // Hood + Iron Cage Crown
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.34 * s, 0.62 * s, 6), shroudMat);
  hood.position.set(0, 0.26 * s, -0.04 * s);
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 0.42 * s, 0);
  const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.048 * s, 4, 8), ironMat);
  crownBand.rotation.x = Math.PI / 2;
  crownGroup.add(crownBand);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04 * s, 0.32 * s, 0.04 * s), ironMat);
    bar.position.set(Math.cos(a) * 0.26 * s, 0.14 * s, Math.sin(a) * 0.26 * s);
    crownGroup.add(bar);
  }
  skel.head.add(hood, crownGroup);

  // Tattered funeral cape + stole
  const cape = createClothPanel(shroudMat, {
    topWidth: 0.72 * s,
    bottomWidth: 1.24 * s,
    length: 1.48 * s,
    cols: 5,
    rows: 7,
    backCurve: -0.25 * s,
    tatterDepth: 0.18 * s,
  });
  cape.mesh.position.set(0, 0.4 * s, -0.22 * s);
  skel.chest.add(cape.mesh);
  skel.clothPanels.push(cape);
  clothPanels.push(cape);

  // Swinging Crimson Soul-Lantern in Left Hand!
  const lanternCage = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.14 * s, 0.34 * s, 5), ironMat);
  lanternCage.position.set(0, -0.22 * s, 0.16 * s);
  const lanternCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.15 * s, 0), crimsonGlow);
  lanternCore.position.set(0, -0.22 * s, 0.16 * s);
  skel.leftHand.add(lanternCage, lanternCore);

  // Colossal Iron Grave-Spade Halberd in Right Hand!
  const weaponPivot = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * s, 0.056 * s, 2.25 * s, 6), ironMat);
  pole.rotation.x = Math.PI / 2;
  pole.position.z = 0.78 * s;
  const spadeHead = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.06 * s, 0.62 * s), ironMat);
  spadeHead.position.z = 1.98 * s;
  const spadeEdge = new THREE.Mesh(new THREE.ConeGeometry(0.28 * s, 0.36 * s, 4), crimsonGlow);
  spadeEdge.rotation.x = Math.PI / 2;
  spadeEdge.scale.set(1.15, 1, 0.22);
  spadeEdge.position.z = 2.42 * s;
  weaponPivot.add(pole, spadeHead, spadeEdge);
  skel.rightHand.add(weaponPivot);

  return { root, body, skeleton: skel, clothPanels, weaponPivot, crown: crownGroup, flashMaterials };
}
