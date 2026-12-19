import * as THREE from 'three';
import type { WeaponCategory } from './types';

// =========================================================================
// GRIDD CHARACTER MATERIAL FACTORY (PS1 Crunchy Texture + Fresnel Rim Glow)
// =========================================================================

export interface GriddMatOptions {
  color: number;
  map?: THREE.Texture;
  roughness?: number;
  metalness?: number;
  emissive?: number;
  emissiveIntensity?: number;
  rimColor?: number;
  rimStrength?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  flatShading?: boolean;
}

/**
 * Creates a PBR MeshStandardMaterial augmented with subtle Fresnel rim lighting
 * via onBeforeCompile so dark-fantasy silhouettes pop cleanly against midnight indigo fog.
 */
export function createGriddCharMaterial(opts: GriddMatOptions): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.color,
    map: opts.map,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    flatShading: opts.flatShading ?? true,
  });

  const rimStrength = opts.rimStrength ?? 0.34;
  if (rimStrength > 0.01) {
    const rimCol = new THREE.Color(opts.rimColor ?? 0x4fd2ff);
    const cacheKey = `gridd_rim_${rimCol.getHexString()}_${Math.round(rimStrength * 100)}`;
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimCol };
      shader.uniforms.uRimStrength = { value: rimStrength };
      shader.fragmentShader =
        `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          vec3 griddViewDir = normalize(vViewPosition);
          float griddRim = pow(1.0 - clamp(abs(dot(normalize(normal), griddViewDir)), 0.0, 1.0), 2.75);
          gl_FragColor.rgb += uRimColor * griddRim * uRimStrength;
          #include <dithering_fragment>
          `,
        );
    };
  }

  return mat;
}

// =========================================================================
// REAL-TIME VERTEX CLOTH SIMULATION (Capes, Cloaks, Scarves, Tabards, Robes)
// =========================================================================

export interface ClothPanel {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  basePositions: Float32Array;
  cols: number;
  rows: number;
  rowLagX: Float32Array;
  rowLagZ: Float32Array;
  rowVelX: Float32Array;
  rowVelZ: Float32Array;
  rowFlare: Float32Array;
  stiffness: number;
  damping: number;
  windScale: number;
  phaseOffset: number;
  isFrontTabard?: boolean;
}

export interface ClothConfig {
  topWidth: number;
  bottomWidth: number;
  length: number;
  cols?: number;
  rows?: number;
  backCurve?: number; // subtle outward bow so cloth never clips legs
  tatterDepth?: number; // jagged lower hem for worn dark-fantasy look
  stiffness?: number;
  damping?: number;
  windScale?: number;
  isFrontTabard?: boolean;
}

export function createClothPanel(
  material: THREE.Material,
  cfg: ClothConfig,
): ClothPanel {
  const cols = cfg.cols ?? 4;
  const rows = cfg.rows ?? 6;
  const vertCount = (cols + 1) * (rows + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  const backCurve = cfg.backCurve ?? -0.14;
  const tatterDepth = cfg.tatterDepth ?? 0.08;

  let ptr = 0;
  let uvPtr = 0;
  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = pinned top, 1 = free hem
    const halfW = THREE.MathUtils.lerp(cfg.topWidth, cfg.bottomWidth, v) * 0.5;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const xNorm = u * 2 - 1; // -1..1
      const x = xNorm * halfW;
      // Subtle tatter zigzag along bottom hem
      const tatter =
        r === rows && tatterDepth > 0
          ? ((c % 2 === 0 ? 1 : -0.45) * tatterDepth * (0.6 + Math.abs(xNorm) * 0.4))
          : 0;
      const y = -v * cfg.length - tatter;
      // Gentle convex arch across width + natural drape curve along length
      const archZ = (1 - xNorm * xNorm) * (cfg.isFrontTabard ? 0.045 : -0.055);
      const z = backCurve * v * v + archZ;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;
      uvs[uvPtr++] = u;
      uvs[uvPtr++] = 1 - v;
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;

  return {
    mesh,
    geometry,
    basePositions: new Float32Array(positions),
    cols,
    rows,
    rowLagX: new Float32Array(rows + 1),
    rowLagZ: new Float32Array(rows + 1),
    rowVelX: new Float32Array(rows + 1),
    rowVelZ: new Float32Array(rows + 1),
    rowFlare: new Float32Array(rows + 1),
    stiffness: cfg.stiffness ?? 34,
    damping: cfg.damping ?? 7.2,
    windScale: cfg.windScale ?? 1.0,
    phaseOffset: Math.random() * Math.PI * 2,
    isFrontTabard: cfg.isFrontTabard,
  };
}

export interface ClothSimInput {
  dt: number;
  elapsed: number;
  forwardSpeed: number; // local forward speed (+Z)
  turnRate: number; // yaw angular velocity rad/s
  verticalVel: number; // bounce/jump velocity
  attackSpinBurst: number; // 0..1 flare impulse during combat swings
  windStrength?: number;
}

/**
 * High-speed spring-wave vertex cloth solver (zero allocations per frame).
 * Updates cape/cloak/robe/tabard vertices dynamically from speed, turning inertia,
 * combat flare bursts, and ambient wind.
 */
export function updateClothPanel(panel: ClothPanel, input: ClothSimInput): void {
  const dt = Math.min(0.04, input.dt);
  const { cols, rows, basePositions, rowLagX, rowLagZ, rowVelX, rowVelZ, rowFlare } = panel;
  const posAttr = panel.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const windStr = (input.windStrength ?? 1.0) * panel.windScale;
  const t = input.elapsed + panel.phaseOffset;

  const speedBillow = THREE.MathUtils.clamp(input.forwardSpeed * 0.085, -0.32, 0.85);
  const turnWhip = THREE.MathUtils.clamp(-input.turnRate * 0.11, -0.48, 0.48);
  const burstFlare = THREE.MathUtils.clamp(input.attackSpinBurst, 0, 1.35);
  const vertLift = THREE.MathUtils.clamp(-input.verticalVel * 0.04, -0.18, 0.24);

  // Row 0 is pinned to shoulders/waist
  rowLagX[0] = 0;
  rowLagZ[0] = 0;
  rowFlare[0] = 0;

  for (let r = 1; r <= rows; r++) {
    const v = r / rows;
    const v2 = v * v;

    // Target displacement follows parent row + speed billow + turn inertia + ambient wind wave
    const windZ =
      (Math.sin(t * 2.4 - v * 3.1) * 0.07 + Math.sin(t * 4.3 - v * 5.2) * 0.03) * windStr;
    const windX = Math.cos(t * 1.9 - v * 2.6) * 0.055 * windStr;

    const dirSign = panel.isFrontTabard ? 1 : -1;
    // Front tabard flows backward only slightly (preventing knee clipping), flares forward/out on spin
    const targetZ = panel.isFrontTabard
      ? 0.04 * v + Math.max(0, speedBillow) * 0.24 * v2 + burstFlare * 0.28 * v2 + Math.abs(windZ) * 0.45 * v
      : dirSign * (speedBillow * 0.72 * v2 + burstFlare * 0.56 * v2 + vertLift * 0.3 * v) +
        windZ * v +
        rowLagZ[r - 1] * 0.35;

    const targetX = turnWhip * 0.78 * v2 + windX * v + rowLagX[r - 1] * 0.35;

    // Second-order damped spring per row
    const accX = (targetX - rowLagX[r]) * panel.stiffness - rowVelX[r] * panel.damping;
    const accZ = (targetZ - rowLagZ[r]) * panel.stiffness - rowVelZ[r] * panel.damping;
    rowVelX[r] += accX * dt;
    rowVelZ[r] += accZ * dt;
    rowLagX[r] += rowVelX[r] * dt;
    rowLagZ[r] += rowVelZ[r] * dt;
    rowFlare[r] = THREE.MathUtils.damp(
      rowFlare[r],
      burstFlare * 0.28 * v2 + Math.abs(speedBillow) * 0.08 * v,
      9,
      dt,
    );
  }

  const stride = cols + 1;
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const lagX = rowLagX[r];
    const lagZ = rowLagZ[r];
    const flare = rowFlare[r];
    // Preserve approximate cloth arc length when billowing outward (lift hem slightly)
    const billowDistSq = lagX * lagX + lagZ * lagZ;
    const liftY = Math.min(0.42 * v, billowDistSq * 0.32);

    for (let c = 0; c <= cols; c++) {
      const idx = (r * stride + c) * 3;
      const u = c / cols;
      const xNorm = u * 2 - 1;
      const flutter =
        r > 0
          ? Math.sin(t * 4.8 + xNorm * 2.4 - v * 4.0) * 0.035 * v * (0.65 + Math.abs(speedBillow) * 1.4) * windStr
          : 0;

      const bx = basePositions[idx];
      const by = basePositions[idx + 1];
      const bz = basePositions[idx + 2];

      arr[idx] = bx * (1 + flare) + lagX + xNorm * flare * 0.16;
      arr[idx + 1] = by + liftY + Math.abs(flutter) * 0.35;
      arr[idx + 2] = bz + lagZ + flutter;
    }
  }

  posAttr.needsUpdate = true;
}

// =========================================================================
// MULTI-JOINT HIERARCHICAL SKELETAL RIGS (Humanoid & Quadruped)
// =========================================================================

export interface HumanoidSkeleton {
  hips: THREE.Group;
  lowerSpine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftClavicle: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  rightClavicle: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  leftFoot: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  rightFoot: THREE.Group;
  baseHipY: number;
  stridePhase: number;
  clothPanels: ClothPanel[];
}

export interface HumanoidProportions {
  hipY?: number;
  hipWidth?: number;
  lowerSpineH?: number;
  chestH?: number;
  shoulderW?: number;
  upperArmL?: number;
  forearmL?: number;
  thighL?: number;
  shinL?: number;
  neckH?: number;
}

/**
 * Creates a clean, hierarchically nested humanoid skeleton with bottom-center ground pivot.
 */
export function createHumanoidSkeleton(
  parent: THREE.Object3D,
  p: HumanoidProportions = {},
): HumanoidSkeleton {
  const thighL = p.thighL ?? 0.44;
  const shinL = p.shinL ?? 0.44;
  const hipY = p.hipY ?? thighL + shinL + 0.06;
  const hipWidth = p.hipWidth ?? 0.24;
  const lowerSpineH = p.lowerSpineH ?? 0.22;
  const chestH = p.chestH ?? 0.34;
  const shoulderW = p.shoulderW ?? 0.34;
  const upperArmL = p.upperArmL ?? 0.32;
  const forearmL = p.forearmL ?? 0.3;
  const neckH = p.neckH ?? 0.12;

  const hips = new THREE.Group();
  hips.position.set(0, hipY, 0);
  parent.add(hips);

  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 0.06, 0);
  hips.add(lowerSpine);

  const chest = new THREE.Group();
  chest.position.set(0, lowerSpineH, 0);
  lowerSpine.add(chest);

  const neck = new THREE.Group();
  neck.position.set(0, chestH, 0);
  chest.add(neck);

  const head = new THREE.Group();
  head.position.set(0, neckH, 0);
  neck.add(head);

  // Arms
  const leftClavicle = new THREE.Group();
  leftClavicle.position.set(-shoulderW * 0.55, chestH - 0.06, 0);
  chest.add(leftClavicle);

  const leftUpperArm = new THREE.Group();
  leftUpperArm.position.set(-shoulderW * 0.45, -0.02, 0);
  leftClavicle.add(leftUpperArm);

  const leftForearm = new THREE.Group();
  leftForearm.position.set(0, -upperArmL, 0);
  leftUpperArm.add(leftForearm);

  const leftHand = new THREE.Group();
  leftHand.position.set(0, -forearmL, 0);
  leftForearm.add(leftHand);

  const rightClavicle = new THREE.Group();
  rightClavicle.position.set(shoulderW * 0.55, chestH - 0.06, 0);
  chest.add(rightClavicle);

  const rightUpperArm = new THREE.Group();
  rightUpperArm.position.set(shoulderW * 0.45, -0.02, 0);
  rightClavicle.add(rightUpperArm);

  const rightForearm = new THREE.Group();
  rightForearm.position.set(0, -upperArmL, 0);
  rightUpperArm.add(rightForearm);

  const rightHand = new THREE.Group();
  rightHand.position.set(0, -forearmL, 0);
  rightForearm.add(rightHand);

  // Legs
  const leftThigh = new THREE.Group();
  leftThigh.position.set(-hipWidth * 0.5, -0.02, 0);
  hips.add(leftThigh);

  const leftShin = new THREE.Group();
  leftShin.position.set(0, -thighL, 0);
  leftThigh.add(leftShin);

  const leftFoot = new THREE.Group();
  leftFoot.position.set(0, -shinL, 0);
  leftShin.add(leftFoot);

  const rightThigh = new THREE.Group();
  rightThigh.position.set(hipWidth * 0.5, -0.02, 0);
  hips.add(rightThigh);

  const rightShin = new THREE.Group();
  rightShin.position.set(0, -thighL, 0);
  rightThigh.add(rightShin);

  const rightFoot = new THREE.Group();
  rightFoot.position.set(0, -shinL, 0);
  rightShin.add(rightFoot);

  return {
    hips,
    lowerSpine,
    chest,
    neck,
    head,
    leftClavicle,
    leftUpperArm,
    leftForearm,
    leftHand,
    rightClavicle,
    rightUpperArm,
    rightForearm,
    rightHand,
    leftThigh,
    leftShin,
    leftFoot,
    rightThigh,
    rightShin,
    rightFoot,
    baseHipY: hipY,
    stridePhase: Math.random() * Math.PI * 2,
    clothPanels: [],
  };
}

export interface QuadrupedSkeleton {
  bodyPivot: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group;
  flUpper: THREE.Group;
  flLower: THREE.Group;
  frUpper: THREE.Group;
  frLower: THREE.Group;
  blUpper: THREE.Group;
  blLower: THREE.Group;
  brUpper: THREE.Group;
  brLower: THREE.Group;
  baseBodyY: number;
  stridePhase: number;
  clothPanels: ClothPanel[];
}

// =========================================================================
// FLUID PROCEDURAL SKELETAL ANIMATION STATE MACHINE
// =========================================================================

export interface HumanoidAnimState {
  dt: number;
  elapsed: number;
  speed: number; // world units/sec
  maxSpeed: number;
  turnRate: number; // rad/s
  lookYawOffset?: number; // subtle head turn toward nearby enemy/NPC
  weaponCategory?: WeaponCategory;
  // Combat / action states
  attackProgress?: number; // -1 = none, 0..1 = anticipation -> strike -> recovery
  comboStep?: number; // 1 | 2 | 3
  isHeavyAttack?: boolean;
  attackVariant?: 'standard' | 'dodge_counter' | 'parry_riposte';
  chargeRatio?: number; // 0..1 while charging heavy
  isGuarding?: boolean;
  isParryWindow?: boolean;
  parryRecoil?: number; // 0..1
  dodgeProgress?: number; // -1 = none, 0..1 = roll/quick-step
  castProgress?: number; // -1 = none, 0..1 = spell cast gesture
  hitFlinch?: number; // 0..1 stagger/recoil
  staggered?: boolean;
  hunched?: boolean; // trolls / undead posture
  levitating?: boolean; // mages / hovering bosses
  deathProgress?: number; // 0 = alive, >0..1 = collapse ragdoll
  enemyWindupRatio?: number; // 0..1 boss/enemy telegraph anticipation
  enemyStrikeRecoil?: number; // 0..1 boss/enemy strike follow-through
  hasShield?: boolean;
  shieldRaised?: boolean;
}

function easeOutCubic(t: number): number {
  const u = 1 - THREE.MathUtils.clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutQuad(t: number): number {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

/**
 * Drives a full multi-joint humanoid skeleton with natural breathing, grounded walk/run cycles,
 * banking turns, weighty 3-phase combat swings, weapon-specific stances, dodge rolls,
 * guard/parry recoils, spell gestures, hit flinch, and dramatic death collapses.
 */
export function animateHumanoidRig(skel: HumanoidSkeleton, state: HumanoidAnimState): void {
  const dt = Math.min(0.05, state.dt);
  const t = state.elapsed;
  const speedRatio = THREE.MathUtils.clamp(state.speed / Math.max(0.5, state.maxSpeed), 0, 1.35);
  const moveBlend = THREE.MathUtils.clamp(speedRatio * 1.35, 0, 1);
  const weaponCat = state.weaponCategory ?? 'sword';
  const dampRate = 13;

  // --- DRAMATIC DEATH COLLAPSE ANIMATION ---
  if (state.deathProgress && state.deathProgress > 0) {
    const dp = THREE.MathUtils.clamp(state.deathProgress, 0, 1);
    const buckle = easeOutCubic(Math.min(1, dp * 1.9));
    const fall = easeInOutQuad(Math.max(0, (dp - 0.18) / 0.82));

    skel.hips.position.y = THREE.MathUtils.lerp(skel.baseHipY, 0.24, fall);
    skel.hips.position.z = -fall * 0.35;
    skel.hips.rotation.x = -fall * 1.48;
    skel.hips.rotation.z = fall * 0.28;
    skel.hips.rotation.y = fall * 0.35;

    skel.lowerSpine.rotation.set(buckle * 0.42 - fall * 0.25, 0, fall * 0.15);
    skel.chest.rotation.set(buckle * 0.28, 0, -fall * 0.12);
    skel.head.rotation.set(0.45 * fall, -0.35 * fall, 0.25 * fall);

    skel.leftThigh.rotation.set(-buckle * 0.95 + fall * 0.45, 0, -0.18 * fall);
    skel.leftShin.rotation.set(buckle * 1.35 - fall * 0.55, 0, 0);
    skel.rightThigh.rotation.set(-buckle * 0.72 + fall * 0.35, 0, 0.22 * fall);
    skel.rightShin.rotation.set(buckle * 1.1 - fall * 0.4, 0, 0);

    skel.leftUpperArm.rotation.set(-0.4 * fall, 0, -0.85 * fall - 0.25);
    skel.leftForearm.rotation.set(-0.35 * fall, 0, 0);
    skel.rightUpperArm.rotation.set(-0.35 * fall, 0, 0.92 * fall + 0.25);
    skel.rightForearm.rotation.set(-0.3 * fall, 0, 0);

    for (const cloth of skel.clothPanels) {
      updateClothPanel(cloth, {
        dt,
        elapsed: t,
        forwardSpeed: -fall * 2.5,
        turnRate: 0,
        verticalVel: -4 * (1 - fall),
        attackSpinBurst: 0,
        windStrength: 0.45,
      });
    }
    return;
  }

  // Advance gait stride phase proportionally to actual horizontal speed (eliminates foot sliding)
  const strideFreq = 5.0 + speedRatio * 6.5;
  if (moveBlend > 0.05) {
    skel.stridePhase += dt * strideFreq;
  }

  const s = skel.stridePhase;
  const sinS = Math.sin(s);
  const cosS = Math.cos(s);
  const breath = Math.sin(t * 2.35 + skel.baseHipY);

  // Target joint angles (accumulated cleanly from locomotion + stance + combat layers)
  let hipY = skel.baseHipY;
  let hipPitch = state.hunched ? 0.24 : 0;
  let hipYaw = 0;
  let hipRoll = 0;

  let spinePitch = state.hunched ? 0.22 : 0.04;
  let spineYaw = 0;
  let spineRoll = 0;

  let chestPitch = breath * 0.028;
  let chestYaw = 0;

  let headPitch = state.hunched ? -0.28 : -breath * 0.018;
  let headYaw = THREE.MathUtils.clamp(state.lookYawOffset ?? 0, -0.58, 0.58);

  // Legs
  let lThighX = 0;
  let lShinX = 0;
  let lFootX = 0;
  let rThighX = 0;
  let rShinX = 0;
  let rFootX = 0;

  // Arms (default relaxed hero combat readiness)
  let lUpperX = -0.14;
  let lUpperY = 0;
  let lUpperZ = -0.16;
  let lForeX = -0.35;

  let rUpperX = -0.22;
  let rUpperY = 0.08;
  let rUpperZ = 0.16;
  let rForeX = -0.52;
  let rHandX = 0;
  let rHandY = 0;

  // Weapon-specific idle readiness stance
  if (weaponCat === 'dagger') {
    hipY -= 0.06;
    spinePitch += 0.14;
    lUpperX = -0.45;
    lUpperZ = -0.28;
    lForeX = -0.78;
    rUpperX = -0.42;
    rUpperZ = 0.28;
    rForeX = -0.82;
  } else if (weaponCat === 'greatsword' || weaponCat === 'hammer') {
    rUpperX = -0.48;
    rUpperZ = 0.26;
    rForeX = -0.72;
    lUpperX = -0.36;
    lUpperZ = -0.14;
    lForeX = -0.62;
  } else if (weaponCat === 'spear') {
    rUpperX = -0.28;
    rUpperZ = 0.12;
    rForeX = -0.88;
    lUpperX = -0.52;
    lUpperZ = 0.12;
    lForeX = -0.62;
  } else if (weaponCat === 'staff') {
    rUpperX = -0.32;
    rUpperZ = 0.2;
    rForeX = -0.78;
    lUpperX = -0.18;
    lUpperZ = -0.24;
    lForeX = -0.42;
  }

  // --- LAYER 1: WALK / RUN / LEVITATE LOCOMOTION ---
  if (state.levitating) {
    hipY = skel.baseHipY + Math.sin(t * 2.6) * 0.14;
    spinePitch += moveBlend * 0.22;
    lThighX = 0.22 + moveBlend * 0.25;
    lShinX = 0.35;
    rThighX = 0.14 + moveBlend * 0.22;
    rShinX = 0.28;
  } else if (moveBlend > 0.02) {
    const strideAmp = (0.48 + speedRatio * 0.38) * moveBlend;
    // Double-frequency vertical bob (lowest on contact, highest on passing)
    const bob = (Math.abs(cosS) - 0.52) * 0.1 * moveBlend * (0.7 + speedRatio * 0.5);
    hipY += bob - speedRatio * 0.05;
    hipRoll = sinS * 0.075 * moveBlend + THREE.MathUtils.clamp(-state.turnRate * 0.08, -0.22, 0.22);
    hipYaw = sinS * 0.12 * moveBlend;
    // Lean forward into sprints & counter-rotate spine/shoulders
    spinePitch += (0.12 + speedRatio * 0.16) * moveBlend;
    spineYaw = -sinS * 0.16 * moveBlend;
    chestYaw = -sinS * 0.12 * moveBlend;
    spineRoll = THREE.MathUtils.clamp(-state.turnRate * 0.06, -0.18, 0.18);

    // Grounded knee-bend & heel-to-toe lift cycle
    lThighX = -sinS * strideAmp;
    rThighX = sinS * strideAmp;
    // Bend knee during swing-forward phase (when leg lifts off ground)
    const lLift = Math.max(0, cosS);
    const rLift = Math.max(0, -cosS);
    lShinX = (0.14 + lLift * 0.92 + Math.max(0, -sinS) * 0.25) * moveBlend;
    rShinX = (0.14 + rLift * 0.92 + Math.max(0, sinS) * 0.25) * moveBlend;
    lFootX = (sinS * 0.28 - lLift * 0.32) * moveBlend;
    rFootX = (-sinS * 0.28 - rLift * 0.32) * moveBlend;

    // Counter-swinging arms while running
    lUpperX += sinS * 0.52 * moveBlend;
    lForeX -= Math.max(0, sinS) * 0.32 * moveBlend;
    rUpperX -= sinS * 0.42 * moveBlend;
    rForeX -= Math.max(0, -sinS) * 0.26 * moveBlend;
  } else {
    // Grounded combat idle breathing & subtle weight shift
    hipY += breath * 0.016;
    hipRoll = Math.sin(t * 1.15) * 0.025;
    lThighX = -0.06;
    lShinX = 0.12;
    rThighX = 0.08;
    rShinX = 0.08;
    lUpperX += breath * 0.04;
    rUpperX -= breath * 0.035;
  }

  // --- LAYER 2: SHIELD BEARER GUARD POSTURE (Enemies) ---
  if (state.hasShield) {
    if (state.shieldRaised) {
      lUpperX = -0.95;
      lUpperY = 0.48;
      lUpperZ = 0.18;
      lForeX = -0.82;
      chestYaw -= 0.18;
    } else {
      lUpperX = -0.3;
      lUpperZ = -0.45;
      lForeX = -0.42;
    }
  }

  let attackSpinBurst = 0;

  // --- LAYER 3: DODGE ROLL / QUICK-STEP ---
  if (state.dodgeProgress !== undefined && state.dodgeProgress >= 0) {
    const dp = THREE.MathUtils.clamp(state.dodgeProgress, 0, 1);
    const tuck = Math.sin(dp * Math.PI);
    hipY = skel.baseHipY - tuck * 0.42;
    hipPitch = dp * Math.PI * 2; // full fluid dark-fantasy tuck roll!
    spinePitch = 0.65 * tuck;
    lThighX = -1.1 * tuck;
    lShinX = 1.6 * tuck;
    rThighX = -1.0 * tuck;
    rShinX = 1.5 * tuck;
    lUpperX = -1.2 * tuck;
    rUpperX = -1.1 * tuck;
    attackSpinBurst = 1.15 * tuck;
  }

  // --- LAYER 4: GUARD / PARRY STANCE & PARRY RECOIL ---
  if (state.isGuarding) {
    const inParry = state.isParryWindow;
    hipY -= 0.12;
    spinePitch += 0.12;
    chestYaw -= inParry ? 0.36 : 0.24;
    lThighX = -0.28;
    lShinX = 0.46;
    rThighX = 0.24;
    rShinX = 0.22;
    // Raised cross-guard weapon + shield/gauntlet
    rUpperX = inParry ? -1.35 : -1.05;
    rUpperY = -0.52;
    rUpperZ = -0.35;
    rForeX = -0.95;
    lUpperX = inParry ? -1.25 : -0.98;
    lUpperY = 0.55;
    lUpperZ = 0.25;
    lForeX = -0.9;
  }

  if (state.parryRecoil && state.parryRecoil > 0) {
    const pr = Math.sin(state.parryRecoil * Math.PI);
    chestYaw += pr * 0.55;
    rUpperX -= pr * 0.65;
    rUpperZ += pr * 0.72;
    lUpperZ -= pr * 0.65;
    attackSpinBurst = Math.max(attackSpinBurst, pr * 0.9);
  }

  // --- LAYER 5: CHARGING HEAVY ATTACK (Coiled Anticipation) ---
  if (state.chargeRatio && state.chargeRatio > 0.02) {
    const cr = easeOutCubic(state.chargeRatio);
    hipY -= cr * 0.14;
    spinePitch += cr * 0.18;
    spineYaw += cr * 0.42;
    chestYaw += cr * 0.55;
    lThighX = -0.32 * cr;
    lShinX = 0.52 * cr;
    rThighX = 0.28 * cr;
    rShinX = 0.28 * cr;

    if (weaponCat === 'spear') {
      rUpperX = THREE.MathUtils.lerp(rUpperX, 0.38, cr);
      rForeX = THREE.MathUtils.lerp(rForeX, -1.25, cr);
      lUpperX = THREE.MathUtils.lerp(lUpperX, -0.78, cr);
    } else if (weaponCat === 'dagger') {
      rUpperX = THREE.MathUtils.lerp(rUpperX, -1.35, cr);
      lUpperX = THREE.MathUtils.lerp(lUpperX, -1.35, cr);
      rUpperZ = 0.75 * cr;
      lUpperZ = -0.75 * cr;
    } else {
      // Drawn high back over right shoulder for heavy cleave/crush
      rUpperX = THREE.MathUtils.lerp(rUpperX, -2.05, cr);
      rUpperZ = THREE.MathUtils.lerp(rUpperZ, 0.52, cr);
      rForeX = THREE.MathUtils.lerp(rForeX, -0.68, cr);
      lUpperX = THREE.MathUtils.lerp(lUpperX, -1.15, cr);
      lUpperZ = THREE.MathUtils.lerp(lUpperZ, 0.28, cr);
    }
  }

  // --- LAYER 6: WEIGHTY 3-PHASE MELEE COMBOS, WEAPON FIGHTING STYLES & COUNTERS ---
  if (state.attackProgress !== undefined && state.attackProgress >= 0) {
    const p = THREE.MathUtils.clamp(state.attackProgress, 0, 1);
    const heavy = Boolean(state.isHeavyAttack);
    const combo = state.comboStep ?? 1;
    const variant = state.attackVariant ?? 'standard';

    // 3-phase timing: Anticipation (0..0.22) -> Fast Strike (0.22..0.56) -> Recovery Follow-Through (0.56..1.0)
    let phaseSwing: number; // -1 (wound back) -> +1 (full follow-through)
    if (p < 0.22) {
      const a = easeOutCubic(p / 0.22);
      phaseSwing = -a;
    } else if (p < 0.56) {
      const st = easeOutCubic((p - 0.22) / 0.34);
      phaseSwing = THREE.MathUtils.lerp(-1, 1, st);
      attackSpinBurst = Math.max(attackSpinBurst, heavy || variant === 'parry_riposte' ? 1.35 : 0.88);
    } else {
      const rec = easeInOutQuad((p - 0.56) / 0.44);
      phaseSwing = THREE.MathUtils.lerp(1, 0.12, rec);
      attackSpinBurst = Math.max(attackSpinBurst, (1 - rec) * (heavy ? 0.72 : 0.36));
    }

    const weightMul = heavy ? 1.38 : weaponCat === 'greatsword' || weaponCat === 'hammer' ? 1.24 : 1.0;
    const u = (phaseSwing + 1) * 0.5; // 0..1 strike sweep interpolation

    if (variant === 'parry_riposte') {
      // Explosive Parry-Riposte: coiled golden forward piercing lunge!
      const thrust = Math.max(0, phaseSwing);
      const pullback = Math.max(0, -phaseSwing);
      hipY -= 0.18 * thrust;
      spinePitch += 0.34 * thrust - 0.14 * pullback;
      spineYaw = 0.48 * pullback - 0.58 * thrust;
      chestYaw = 0.62 * pullback - 0.74 * thrust;
      rUpperX = THREE.MathUtils.lerp(0.35, -1.62, u);
      rUpperY = -0.18 * thrust;
      rUpperZ = THREE.MathUtils.lerp(0.45, -0.12, u);
      rForeX = THREE.MathUtils.lerp(-1.25, -0.1, u);
      lUpperX = -0.45 + thrust * 0.65;
      lUpperZ = -0.75 - thrust * 0.35;
      lThighX = -0.68 * thrust;
      lShinX = 0.78 * thrust;
      rThighX = 0.54 * thrust;
    } else if (variant === 'dodge_counter') {
      // Dodge-Counter: crouching rising upward-diagonal snap cut right out of a roll!
      hipY -= 0.22 * (1 - u * 0.65);
      spinePitch += 0.28 - u * 0.32;
      spineYaw = THREE.MathUtils.lerp(0.42, -0.58, u);
      chestYaw = THREE.MathUtils.lerp(0.55, -0.76, u);
      rUpperX = THREE.MathUtils.lerp(-0.45, -2.18, u);
      rUpperY = -phaseSwing * 0.75;
      rUpperZ = THREE.MathUtils.lerp(-0.68, 0.92, u);
      rForeX = -0.35;
      lUpperX = -0.82;
      lUpperZ = -0.55;
      lThighX = -0.52 * (1 - u * 0.4);
      lShinX = 0.68 * (1 - u * 0.4);
    } else if (weaponCat === 'spear') {
      // SPEAR STYLE: Hit 1 = braced quick jab; Hit 2 = high-angled lunge thrust; Hit 3 / Heavy = wide spinning haft-sweep!
      if (combo === 3 || heavy) {
        hipY -= 0.14 * Math.abs(phaseSwing);
        spinePitch += 0.22;
        spineYaw = -phaseSwing * 0.58 * weightMul;
        chestYaw = -phaseSwing * 0.92 * weightMul;
        rUpperX = -1.25;
        rUpperY = -phaseSwing * 1.1;
        rUpperZ = THREE.MathUtils.lerp(1.05, -0.95, u);
        rForeX = -0.35;
        lUpperX = -1.15;
        lUpperZ = THREE.MathUtils.lerp(0.42, -0.82, u);
        lForeX = -0.52;
      } else {
        const thrust = Math.max(0, phaseSwing);
        const pullback = Math.max(0, -phaseSwing);
        const highLunge = combo === 2 ? 0.28 : 0;
        hipY -= (0.14 + highLunge * 0.15) * (thrust + pullback * 0.5);
        spinePitch += (0.28 + highLunge * 0.25) * thrust - 0.1 * pullback;
        chestYaw += 0.44 * pullback - 0.56 * thrust;
        rUpperX = (-1.48 - highLunge) * thrust + 0.52 * pullback;
        rUpperZ = combo === 2 ? -0.14 : 0.1;
        rForeX = -0.14 * thrust - 1.38 * pullback;
        lUpperX = -0.98 * thrust - 0.36 * pullback;
        lForeX = -0.45;
        lThighX = -0.62 * thrust;
        lShinX = 0.68 * thrust;
        rThighX = 0.5 * thrust;
      }
    } else if (weaponCat === 'dagger') {
      // DAGGER STYLE: Rapid crouched alternating cross-slashes + explosive twin X-scissor lunge!
      const isRight = combo !== 2;
      const dualCross = combo === 3 || heavy;
      hipY -= 0.16;
      spinePitch += 0.26;
      spineYaw = (isRight ? -1 : 1) * phaseSwing * 0.42 * weightMul;
      chestYaw = (isRight ? -1 : 1) * phaseSwing * 0.78 * weightMul;
      if (dualCross) {
        rUpperX = -1.18 - phaseSwing * 0.58;
        rUpperZ = 0.92 - phaseSwing * 1.42;
        rForeX = -0.62;
        lUpperX = -1.18 - phaseSwing * 0.58;
        lUpperZ = -0.92 + phaseSwing * 1.42;
        lForeX = -0.62;
        lThighX = -0.45 * Math.max(0, phaseSwing);
      } else if (isRight) {
        rUpperX = -1.18 - phaseSwing * 0.48;
        rUpperY = -phaseSwing * 0.98;
        rUpperZ = 0.52 - phaseSwing * 0.92;
        rForeX = -0.52;
        lUpperX = -0.58;
        lUpperZ = -0.48;
      } else {
        lUpperX = -1.18 - phaseSwing * 0.48;
        lUpperY = phaseSwing * 0.98;
        lUpperZ = -0.52 + phaseSwing * 0.92;
        lForeX = -0.52;
        rUpperX = -0.48;
        rUpperZ = 0.48;
      }
    } else if (weaponCat === 'hammer') {
      // HAMMER STYLE: Hit 1 = rising golf-swing crush; Hit 2 = two-handed horizontal sweep; Hit 3 / Heavy = earth-shattering overhead slam!
      if (heavy || combo === 3) {
        hipY -= 0.2 * Math.max(0, phaseSwing);
        spinePitch += THREE.MathUtils.lerp(-0.28, 0.58, u);
        chestYaw = -phaseSwing * 0.38;
        rUpperX = THREE.MathUtils.lerp(-2.75, -0.25, u);
        rUpperZ = THREE.MathUtils.lerp(0.32, -0.22, u);
        rForeX = -0.24;
        lUpperX = THREE.MathUtils.lerp(-2.45, -0.35, u);
        lUpperZ = THREE.MathUtils.lerp(-0.25, 0.25, u);
        lForeX = -0.35;
        rHandX = phaseSwing * 0.45;
      } else if (combo === 1) {
        // Low-to-high rising bone-crusher uppercut!
        hipY -= 0.14 * (1 - u);
        spinePitch += THREE.MathUtils.lerp(0.36, -0.14, u);
        spineYaw = -phaseSwing * 0.45;
        chestYaw = -phaseSwing * 0.72;
        rUpperX = THREE.MathUtils.lerp(-0.35, -2.15, u);
        rUpperZ = THREE.MathUtils.lerp(0.88, -0.62, u);
        rForeX = -0.4;
        lUpperX = THREE.MathUtils.lerp(-0.55, -1.65, u);
        lUpperZ = THREE.MathUtils.lerp(0.38, -0.32, u);
      } else {
        // Heavy two-handed reverse horizontal sweep!
        hipY -= 0.12;
        spinePitch += 0.22;
        spineYaw = phaseSwing * 0.56;
        chestYaw = phaseSwing * 0.88;
        rUpperX = -1.25;
        rUpperY = phaseSwing * 0.95;
        rUpperZ = THREE.MathUtils.lerp(-0.95, 1.18, u);
        rForeX = -0.28;
        lUpperX = -1.15;
        lUpperZ = THREE.MathUtils.lerp(-0.52, 0.65, u);
      }
    } else if (weaponCat === 'greatsword') {
      // GREATSWORD STYLE: Wide weighty two-handed shoulder cleaves & guillotine slam
      if (heavy || combo === 3) {
        hipY -= 0.16 * Math.abs(phaseSwing);
        spinePitch += THREE.MathUtils.lerp(-0.22, 0.52, u);
        spineYaw = -phaseSwing * 0.45 * weightMul;
        chestYaw = -phaseSwing * 0.78 * weightMul;
        rUpperX = THREE.MathUtils.lerp(-2.62, -0.32, u);
        rUpperZ = THREE.MathUtils.lerp(0.75, -0.68, u);
        rForeX = -0.28;
        lUpperX = THREE.MathUtils.lerp(-2.05, -0.45, u);
        lUpperZ = THREE.MathUtils.lerp(0.35, -0.48, u);
        lForeX = -0.42;
        rHandX = phaseSwing * 0.42;
      } else if (combo === 2) {
        hipY -= 0.12;
        spinePitch += 0.18;
        spineYaw = phaseSwing * 0.52 * weightMul;
        chestYaw = phaseSwing * 0.86 * weightMul;
        rUpperX = -1.32;
        rUpperY = phaseSwing * 1.02;
        rUpperZ = THREE.MathUtils.lerp(-0.92, 1.24, u);
        rForeX = -0.24;
        lUpperX = -1.12;
        lUpperZ = THREE.MathUtils.lerp(-0.48, 0.68, u);
      } else {
        hipY -= 0.1;
        spinePitch += 0.2;
        spineYaw = -phaseSwing * 0.48 * weightMul;
        chestYaw = -phaseSwing * 0.84 * weightMul;
        rUpperX = THREE.MathUtils.lerp(-2.22, -0.68, u);
        rUpperY = -phaseSwing * 0.88;
        rUpperZ = THREE.MathUtils.lerp(1.12, -0.95, u);
        rForeX = -0.26;
        lUpperX = THREE.MathUtils.lerp(-1.55, -0.78, u);
        lUpperZ = THREE.MathUtils.lerp(0.45, -0.42, u);
      }
    } else if (weaponCat === 'staff' || weaponCat === 'ancient_relic') {
      // STAFF / RELIC STYLE: Sweeping arcane crescent arcs & forward conduit blast thrust!
      if (heavy || combo === 3) {
        const thrust = Math.max(0, phaseSwing);
        spinePitch += 0.2 * thrust;
        chestYaw = -0.35 * thrust;
        rUpperX = THREE.MathUtils.lerp(-2.25, -1.38, u);
        rUpperZ = THREE.MathUtils.lerp(0.45, -0.15, u);
        rForeX = THREE.MathUtils.lerp(-0.85, -0.14, u);
        lUpperX = THREE.MathUtils.lerp(-0.95, -1.62, u);
        lUpperZ = -0.22;
        lForeX = -0.18;
      } else if (combo === 2) {
        spineYaw = phaseSwing * 0.42;
        chestYaw = phaseSwing * 0.72;
        rUpperX = -1.35;
        rUpperY = phaseSwing * 0.95;
        rUpperZ = THREE.MathUtils.lerp(-0.78, 1.05, u);
        rForeX = -0.32;
        lUpperX = -1.25;
        lUpperZ = -0.48;
      } else {
        spineYaw = -phaseSwing * 0.36;
        chestYaw = -phaseSwing * 0.68;
        rUpperX = THREE.MathUtils.lerp(-1.95, -0.78, u);
        rUpperY = -phaseSwing * 0.78;
        rUpperZ = THREE.MathUtils.lerp(0.95, -0.82, u);
        rForeX = -0.35;
        lUpperX = -0.95;
        lUpperZ = -0.32;
      }
    } else if (heavy || combo === 3) {
      // SWORD STYLE Hit 3 / Heavy: Stepping overhead diagonal finisher!
      hipY -= 0.14 * Math.abs(phaseSwing);
      spinePitch += phaseSwing * 0.4 * weightMul;
      chestYaw = -phaseSwing * 0.68 * weightMul;
      rUpperX = THREE.MathUtils.lerp(-2.48, -0.35, u);
      rUpperZ = THREE.MathUtils.lerp(0.72, -0.62, u);
      rForeX = -0.34;
      lUpperX = THREE.MathUtils.lerp(-1.62, -0.45, u);
      lUpperZ = THREE.MathUtils.lerp(0.32, -0.42, u);
      lForeX = -0.52;
      rHandX = phaseSwing * 0.38;
      lThighX = -0.48 * Math.max(0, phaseSwing);
    } else if (combo === 2) {
      // SWORD STYLE Hit 2: Crisp reverse horizontal backhand cut (Left-to-Right!)
      spinePitch += 0.16;
      spineYaw = phaseSwing * 0.38 * weightMul;
      chestYaw = phaseSwing * 0.72 * weightMul;
      rUpperX = -1.28;
      rUpperY = phaseSwing * 0.88;
      rUpperZ = THREE.MathUtils.lerp(-0.82, 1.18, u);
      rForeX = -0.26;
      lUpperX = -0.48;
      lUpperZ = -0.64 - phaseSwing * 0.28;
    } else {
      // SWORD STYLE Hit 1: Disciplined medieval diagonal forehand cleave!
      spinePitch += 0.18;
      spineYaw = -phaseSwing * 0.34 * weightMul;
      chestYaw = -phaseSwing * 0.7 * weightMul;
      rUpperX = THREE.MathUtils.lerp(-2.08, -0.68, u);
      rUpperY = -phaseSwing * 0.74;
      rUpperZ = THREE.MathUtils.lerp(0.96, -0.84, u);
      rForeX = -0.3;
      lUpperX = -0.65;
      lUpperZ = -0.42;
      lForeX = -0.65;
    }
  }

  // --- LAYER 7: SPELL CASTING GESTURE (Staff Raise + Left-Hand Arcane Rune Push) ---
  if (state.castProgress !== undefined && state.castProgress >= 0) {
    const cp = THREE.MathUtils.clamp(state.castProgress, 0, 1);
    const surge = Math.sin(cp * Math.PI);
    spinePitch -= surge * 0.12;
    chestYaw += surge * 0.25;
    lUpperX = THREE.MathUtils.lerp(lUpperX, -1.65, surge);
    lUpperZ = THREE.MathUtils.lerp(lUpperZ, -0.18, surge);
    lForeX = THREE.MathUtils.lerp(lForeX, -0.15, surge);
    if (weaponCat === 'staff') {
      rUpperX = THREE.MathUtils.lerp(rUpperX, -2.25, surge);
      rForeX = THREE.MathUtils.lerp(rForeX, -0.22, surge);
    }
    attackSpinBurst = Math.max(attackSpinBurst, surge * 0.75);
  }

  // --- LAYER 8: ENEMY / BOSS TELEGRAPHED WIND-UP & SLAM ---
  if (state.enemyWindupRatio && state.enemyWindupRatio > 0) {
    const w = easeOutCubic(state.enemyWindupRatio);
    hipY -= w * 0.14;
    spinePitch -= w * 0.26;
    chestYaw += w * 0.45;
    rUpperX = THREE.MathUtils.lerp(rUpperX, -2.55, w);
    rUpperZ = THREE.MathUtils.lerp(rUpperZ, 0.55, w);
    rForeX = THREE.MathUtils.lerp(rForeX, -0.45, w);
    lUpperX = THREE.MathUtils.lerp(lUpperX, -1.75, w);
    lUpperZ = THREE.MathUtils.lerp(lUpperZ, -0.45, w);
  }
  if (state.enemyStrikeRecoil && state.enemyStrikeRecoil > 0) {
    const sr = easeOutCubic(state.enemyStrikeRecoil);
    spinePitch += sr * 0.52;
    chestYaw -= sr * 0.72;
    rUpperX = THREE.MathUtils.lerp(rUpperX, -0.32, sr);
    rUpperZ = THREE.MathUtils.lerp(rUpperZ, -0.65, sr);
    attackSpinBurst = Math.max(attackSpinBurst, sr * 1.15);
  }

  // --- LAYER 9: HIT-FLINCH & POISE STAGGER ---
  if (state.staggered) {
    const wobble = Math.sin(t * 14);
    hipY -= 0.16;
    spinePitch += 0.34;
    spineRoll += wobble * 0.18;
    headPitch += 0.35;
    lUpperX = -0.35;
    lUpperZ = -0.68;
    rUpperX = -0.25;
    rUpperZ = 0.68;
  } else if (state.hitFlinch && state.hitFlinch > 0) {
    const fl = Math.sin(state.hitFlinch * Math.PI);
    spinePitch -= fl * 0.38;
    chestYaw += fl * 0.32;
    headPitch -= fl * 0.35;
    lUpperZ -= fl * 0.45;
    rUpperZ += fl * 0.45;
  }

  // Apply smooth exponential damping to every joint (except crisp dodge roll wrap)
  skel.hips.position.y = THREE.MathUtils.damp(skel.hips.position.y, hipY, dampRate, dt);
  skel.hips.position.z = THREE.MathUtils.damp(skel.hips.position.z, 0, dampRate, dt);
  if (state.dodgeProgress !== undefined && state.dodgeProgress >= 0) {
    skel.hips.rotation.x = hipPitch;
  } else {
    skel.hips.rotation.x = THREE.MathUtils.damp(skel.hips.rotation.x, hipPitch, dampRate, dt);
  }
  skel.hips.rotation.y = THREE.MathUtils.damp(skel.hips.rotation.y, hipYaw, dampRate, dt);
  skel.hips.rotation.z = THREE.MathUtils.damp(skel.hips.rotation.z, hipRoll, dampRate, dt);

  skel.lowerSpine.rotation.x = THREE.MathUtils.damp(skel.lowerSpine.rotation.x, spinePitch, dampRate, dt);
  skel.lowerSpine.rotation.y = THREE.MathUtils.damp(skel.lowerSpine.rotation.y, spineYaw, dampRate, dt);
  skel.lowerSpine.rotation.z = THREE.MathUtils.damp(skel.lowerSpine.rotation.z, spineRoll, dampRate, dt);

  skel.chest.rotation.x = THREE.MathUtils.damp(skel.chest.rotation.x, chestPitch, dampRate, dt);
  skel.chest.rotation.y = THREE.MathUtils.damp(skel.chest.rotation.y, chestYaw, dampRate, dt);

  skel.head.rotation.x = THREE.MathUtils.damp(skel.head.rotation.x, headPitch, 8, dt);
  skel.head.rotation.y = THREE.MathUtils.damp(skel.head.rotation.y, headYaw, 7, dt);

  skel.leftThigh.rotation.x = THREE.MathUtils.damp(skel.leftThigh.rotation.x, lThighX, dampRate, dt);
  skel.leftShin.rotation.x = THREE.MathUtils.damp(skel.leftShin.rotation.x, lShinX, dampRate, dt);
  skel.leftFoot.rotation.x = THREE.MathUtils.damp(skel.leftFoot.rotation.x, lFootX, dampRate, dt);
  skel.rightThigh.rotation.x = THREE.MathUtils.damp(skel.rightThigh.rotation.x, rThighX, dampRate, dt);
  skel.rightShin.rotation.x = THREE.MathUtils.damp(skel.rightShin.rotation.x, rShinX, dampRate, dt);
  skel.rightFoot.rotation.x = THREE.MathUtils.damp(skel.rightFoot.rotation.x, rFootX, dampRate, dt);

  const armDamp = state.attackProgress !== undefined && state.attackProgress >= 0 ? 28 : 14;
  skel.leftUpperArm.rotation.x = THREE.MathUtils.damp(skel.leftUpperArm.rotation.x, lUpperX, armDamp, dt);
  skel.leftUpperArm.rotation.y = THREE.MathUtils.damp(skel.leftUpperArm.rotation.y, lUpperY, armDamp, dt);
  skel.leftUpperArm.rotation.z = THREE.MathUtils.damp(skel.leftUpperArm.rotation.z, lUpperZ, armDamp, dt);
  skel.leftForearm.rotation.x = THREE.MathUtils.damp(skel.leftForearm.rotation.x, lForeX, armDamp, dt);

  skel.rightUpperArm.rotation.x = THREE.MathUtils.damp(skel.rightUpperArm.rotation.x, rUpperX, armDamp, dt);
  skel.rightUpperArm.rotation.y = THREE.MathUtils.damp(skel.rightUpperArm.rotation.y, rUpperY, armDamp, dt);
  skel.rightUpperArm.rotation.z = THREE.MathUtils.damp(skel.rightUpperArm.rotation.z, rUpperZ, armDamp, dt);
  skel.rightForearm.rotation.x = THREE.MathUtils.damp(skel.rightForearm.rotation.x, rForeX, armDamp, dt);
  skel.rightHand.rotation.x = THREE.MathUtils.damp(skel.rightHand.rotation.x, rHandX, armDamp, dt);
  skel.rightHand.rotation.y = THREE.MathUtils.damp(skel.rightHand.rotation.y, rHandY, armDamp, dt);

  // Update attached vertex cloth panels
  for (const cloth of skel.clothPanels) {
    updateClothPanel(cloth, {
      dt,
      elapsed: t,
      forwardSpeed: state.speed,
      turnRate: state.turnRate,
      verticalVel: (hipY - skel.hips.position.y) * 10,
      attackSpinBurst,
    });
  }
}

// =========================================================================
// QUADRUPED ANIMATOR (Wolves, Mountain Beasts, The Hollow Stag)
// =========================================================================

export function animateQuadrupedRig(
  q: QuadrupedSkeleton,
  dt: number,
  elapsed: number,
  speed: number,
  maxSpeed: number,
  windupRatio: number,
  staggered: boolean,
  deathProgress: number,
): void {
  const safeDt = Math.min(0.05, dt);
  if (deathProgress > 0) {
    const dp = easeOutCubic(deathProgress);
    q.bodyPivot.position.y = THREE.MathUtils.lerp(q.baseBodyY, 0.34, dp);
    q.bodyPivot.rotation.z = dp * 1.45;
    q.neckPivot.rotation.x = dp * 0.45;
    q.flUpper.rotation.x = -0.6 * dp;
    q.frUpper.rotation.x = 0.4 * dp;
    q.blUpper.rotation.x = 0.5 * dp;
    q.brUpper.rotation.x = -0.4 * dp;
    return;
  }

  const speedRatio = THREE.MathUtils.clamp(speed / Math.max(0.5, maxSpeed), 0, 1.3);
  const moveBlend = THREE.MathUtils.clamp(speedRatio * 1.3, 0, 1);
  if (moveBlend > 0.05) {
    q.stridePhase += safeDt * (7.5 + speedRatio * 6.5);
  }
  const s = q.stridePhase;
  const breath = Math.sin(elapsed * 2.5 + q.baseBodyY);

  // Galloping / bounding gait for quadrupeds
  const fl = Math.sin(s) * 0.72 * moveBlend;
  const fr = Math.sin(s + 0.65) * 0.72 * moveBlend;
  const bl = Math.sin(s + Math.PI) * 0.72 * moveBlend;
  const br = Math.sin(s + Math.PI + 0.65) * 0.72 * moveBlend;

  let bodyY = q.baseBodyY + Math.abs(Math.cos(s)) * 0.12 * moveBlend + breath * 0.025;
  let bodyPitch = Math.sin(s) * 0.14 * moveBlend;
  let neckPitch = -0.06 + breath * 0.04;

  // Rearing / antler charge windup!
  if (windupRatio > 0) {
    const w = easeOutCubic(windupRatio);
    bodyY += w * 0.25;
    bodyPitch = -w * 0.45;
    neckPitch = w * 0.55;
  }

  q.bodyPivot.position.y = THREE.MathUtils.damp(q.bodyPivot.position.y, bodyY, 12, safeDt);
  q.bodyPivot.rotation.x = THREE.MathUtils.damp(q.bodyPivot.rotation.x, bodyPitch, 12, safeDt);
  q.bodyPivot.rotation.z = THREE.MathUtils.damp(
    q.bodyPivot.rotation.z,
    staggered ? Math.sin(elapsed * 18) * 0.22 : 0,
    12,
    safeDt,
  );
  q.neckPivot.rotation.x = THREE.MathUtils.damp(q.neckPivot.rotation.x, neckPitch, 10, safeDt);
  q.headPivot.rotation.y = THREE.MathUtils.damp(q.headPivot.rotation.y, Math.sin(elapsed * 1.4) * 0.16, 6, safeDt);
  q.tailPivot.rotation.y = Math.sin(elapsed * (3.5 + speedRatio * 4)) * 0.35;

  q.flUpper.rotation.x = THREE.MathUtils.damp(q.flUpper.rotation.x, fl, 14, safeDt);
  q.flLower.rotation.x = THREE.MathUtils.damp(q.flLower.rotation.x, Math.max(0, -fl) * 0.85, 14, safeDt);
  q.frUpper.rotation.x = THREE.MathUtils.damp(q.frUpper.rotation.x, fr, 14, safeDt);
  q.frLower.rotation.x = THREE.MathUtils.damp(q.frLower.rotation.x, Math.max(0, -fr) * 0.85, 14, safeDt);
  q.blUpper.rotation.x = THREE.MathUtils.damp(q.blUpper.rotation.x, bl, 14, safeDt);
  q.blLower.rotation.x = THREE.MathUtils.damp(q.blLower.rotation.x, Math.max(0, bl) * 0.85, 14, safeDt);
  q.brUpper.rotation.x = THREE.MathUtils.damp(q.brUpper.rotation.x, br, 14, safeDt);
  q.brLower.rotation.x = THREE.MathUtils.damp(q.brLower.rotation.x, Math.max(0, br) * 0.85, 14, safeDt);

  for (const cloth of q.clothPanels) {
    updateClothPanel(cloth, {
      dt: safeDt,
      elapsed,
      forwardSpeed: speed,
      turnRate: 0,
      verticalVel: 0,
      attackSpinBurst: windupRatio > 0 ? 0.65 : 0,
    });
  }
}

// =========================================================================
// NPC ROLE ANIMATOR (Blacksmith Hammering, Mage Channeling, Villager Gestures)
// =========================================================================

export type NpcAnimRole = 'blacksmith' | 'mage' | 'villager' | 'reeve' | 'craftswoman';

import type { NpcSlot } from './npcAssets';

export interface NpcAnimRig {
  root: THREE.Group;
  skeleton: HumanoidSkeleton;
  role: NpcAnimRole;
  npcSlot?: NpcSlot;
  phaseOffset: number;
  orbMesh?: THREE.Object3D;
  haloMesh?: THREE.Object3D;
  hammerImpactOffset?: THREE.Vector3; // local offset for anvil spark bursts
  lastHammerCycle?: number;
}

/**
 * Animates village NPCs, blacksmiths, wandering mages, and elders with distinct
 * purposeful gestures, head tracking toward the Wanderer, and live cloth sway.
 * Returns true on the exact frame a blacksmith hammer strikes the anvil (for spark FX!).
 */
export function animateNpcRig(
  npc: NpcAnimRig,
  dt: number,
  elapsed: number,
  playerWorldPos: THREE.Vector3,
): boolean {
  const safeDt = Math.min(0.05, dt);
  const t = elapsed + npc.phaseOffset;
  const skel = npc.skeleton;
  let hammerStruck = false;

  // Compute gentle head look-at yaw toward nearby player
  const dx = playerWorldPos.x - npc.root.position.x;
  const dz = playerWorldPos.z - npc.root.position.z;
  const dist = Math.hypot(dx, dz);
  let targetHeadYaw = Math.sin(t * 0.7) * 0.14;
  if (dist < 10.5) {
    const worldAng = Math.atan2(dx, dz);
    let rel = worldAng - npc.root.rotation.y;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    targetHeadYaw = THREE.MathUtils.clamp(rel, -0.68, 0.68);
  }

  const breath = Math.sin(t * 2.1);

  if (npc.role === 'blacksmith') {
    // Rhythmic heavy forging cycle: lift hammer -> crisp strike on anvil -> recoil!
    const cyclePos = (t * 0.92) % 1;
    const cycleCount = Math.floor(t * 0.92);
    let rArmX: number;
    let spineX: number;
    if (cyclePos < 0.52) {
      // Anticipation raise
      const u = easeInOutQuad(cyclePos / 0.52);
      rArmX = THREE.MathUtils.lerp(-0.45, -2.25, u);
      spineX = THREE.MathUtils.lerp(0.18, -0.06, u);
    } else if (cyclePos < 0.66) {
      // Fast heavy downward strike!
      const u = easeOutCubic((cyclePos - 0.52) / 0.14);
      rArmX = THREE.MathUtils.lerp(-2.25, -0.32, u);
      spineX = THREE.MathUtils.lerp(-0.06, 0.28, u);
    } else {
      // Rebound & steady hold
      const u = easeOutCubic((cyclePos - 0.66) / 0.34);
      rArmX = THREE.MathUtils.lerp(-0.32, -0.48, u);
      spineX = THREE.MathUtils.lerp(0.28, 0.18, u);
      if (npc.lastHammerCycle !== cycleCount) {
        npc.lastHammerCycle = cycleCount;
        hammerStruck = true;
      }
    }

    skel.hips.position.y = skel.baseHipY - Math.max(0, spineX) * 0.12;
    skel.lowerSpine.rotation.x = THREE.MathUtils.damp(skel.lowerSpine.rotation.x, spineX, 14, safeDt);
    skel.chest.rotation.y = THREE.MathUtils.damp(skel.chest.rotation.y, cyclePos < 0.52 ? 0.18 : -0.14, 12, safeDt);
    skel.rightUpperArm.rotation.x = THREE.MathUtils.damp(skel.rightUpperArm.rotation.x, rArmX, 18, safeDt);
    skel.rightUpperArm.rotation.z = 0.24;
    skel.rightForearm.rotation.x = -0.58;
    // Left hand holds tongs steady over anvil
    skel.leftUpperArm.rotation.x = -0.82 + breath * 0.04;
    skel.leftUpperArm.rotation.z = -0.16;
    skel.leftForearm.rotation.x = -0.55;
    skel.head.rotation.y = THREE.MathUtils.damp(skel.head.rotation.y, targetHeadYaw * 0.6, 5, safeDt);
    skel.head.rotation.x = 0.14;
  } else if (npc.role === 'mage') {
    // Solemn levitating / robe-billowing arcane channeling
    const hover = Math.sin(t * 1.9) * 0.09;
    skel.hips.position.y = skel.baseHipY + hover;
    skel.lowerSpine.rotation.x = 0.04 + breath * 0.03;
    skel.chest.rotation.y = Math.sin(t * 0.8) * 0.12;
    // Staff hand raised & steady; free hand tracing slow arcane gestures
    skel.rightUpperArm.rotation.x = -0.68 + Math.sin(t * 1.6) * 0.08;
    skel.rightUpperArm.rotation.z = 0.22;
    skel.rightForearm.rotation.x = -0.78;
    skel.leftUpperArm.rotation.x = -0.92 + Math.sin(t * 2.2) * 0.24;
    skel.leftUpperArm.rotation.z = -0.32 + Math.cos(t * 1.7) * 0.16;
    skel.leftForearm.rotation.x = -0.65 + Math.cos(t * 2.2) * 0.22;
    skel.head.rotation.y = THREE.MathUtils.damp(skel.head.rotation.y, targetHeadYaw, 5, safeDt);
    skel.head.rotation.x = -0.04 + breath * 0.03;

    if (npc.orbMesh) {
      npc.orbMesh.rotation.y = t * 1.8;
      npc.orbMesh.rotation.x = t * 1.1;
      npc.orbMesh.position.y += Math.sin(t * 3.1) * 0.002;
    }
    if (npc.haloMesh) {
      npc.haloMesh.rotation.z = t * 0.85;
    }
  } else if (npc.role === 'reeve') {
    // Stalwart guard posture with halberd plant & attentive watch
    skel.hips.position.y = skel.baseHipY + breath * 0.014;
    skel.lowerSpine.rotation.x = 0.04;
    skel.rightUpperArm.rotation.x = -0.42;
    skel.rightUpperArm.rotation.z = 0.18;
    skel.rightForearm.rotation.x = -0.82;
    // Left arm gestures when player is close
    const talk = dist < 7.5 ? 1 : 0;
    skel.leftUpperArm.rotation.x = THREE.MathUtils.damp(
      skel.leftUpperArm.rotation.x,
      talk ? -0.58 + Math.sin(t * 3.4) * 0.22 : -0.14,
      8,
      safeDt,
    );
    skel.leftForearm.rotation.x = talk ? -0.78 : -0.32;
    skel.head.rotation.y = THREE.MathUtils.damp(skel.head.rotation.y, targetHeadYaw, 6, safeDt);
  } else {
    // Villager / Elder / Craftswoman: warm breathing, lantern hold, expressive hand gestures near player
    const nearPlayer = dist < 7.5;
    skel.hips.position.y = skel.baseHipY + breath * 0.015;
    skel.lowerSpine.rotation.x = 0.07 + breath * 0.025;
    skel.chest.rotation.y = nearPlayer ? Math.sin(t * 1.8) * 0.12 : Math.sin(t * 0.65) * 0.08;
    // Right hand holds lantern or tools gently
    skel.rightUpperArm.rotation.x = -0.55 + Math.sin(t * 2.0) * 0.06;
    skel.rightUpperArm.rotation.z = 0.18;
    skel.rightForearm.rotation.x = -0.75;
    // Left hand gestures expressively when conversing
    skel.leftUpperArm.rotation.x = THREE.MathUtils.damp(
      skel.leftUpperArm.rotation.x,
      nearPlayer ? -0.75 + Math.sin(t * 3.8) * 0.28 : -0.18 + breath * 0.05,
      8,
      safeDt,
    );
    skel.leftUpperArm.rotation.z = nearPlayer ? -0.26 + Math.cos(t * 2.6) * 0.14 : -0.14;
    skel.leftForearm.rotation.x = nearPlayer ? -0.68 + Math.sin(t * 4.2) * 0.2 : -0.36;
    skel.head.rotation.y = THREE.MathUtils.damp(skel.head.rotation.y, targetHeadYaw, 6, safeDt);
    skel.head.rotation.x = nearPlayer ? -0.04 + Math.sin(t * 2.4) * 0.06 : 0.02;
  }

  for (const cloth of skel.clothPanels) {
    updateClothPanel(cloth, {
      dt: safeDt,
      elapsed: t,
      forwardSpeed: 0,
      turnRate: 0,
      verticalVel: 0,
      attackSpinBurst: hammerStruck ? 0.45 : 0,
      windStrength: npc.role === 'mage' ? 1.35 : 0.85,
    });
  }

  return hammerStruck;
}
