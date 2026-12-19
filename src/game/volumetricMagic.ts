import * as THREE from 'three';

// =========================================================================
// VOLUMETRIC 3D SPELLS, ENEMY ATTACKS, LIGHT SHAFTS & EQUIPPED TRINKET VFX
// Zero flat pixelated rings — true Fresnel 3D volumetric energy shells,
// incandescent cores, swirling particle trails, and pooled dynamic lights!
// =========================================================================

const FRESNEL_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRESNEL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPower;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
    float rim = pow(1.0 - ndv, uPower);
    float core = pow(ndv, 2.2) * 0.55;
    float swirl = 0.78 + 0.22 * sin(vLocalPos.y * 8.0 - uTime * 7.5 + atan(vLocalPos.z, vLocalPos.x) * 3.0);
    vec3 col = mix(uColor, uCoreColor, clamp(core + rim * 0.45, 0.0, 1.0));
    float alpha = clamp((rim * 0.95 + core) * swirl * uOpacity, 0.0, 1.0);
    gl_FragColor = vec4(col * (1.15 + rim * 0.6), alpha);
  }
`;

const BEAM_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uTime;
  uniform float uOpacity;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
    float edgeFade = pow(ndv, 1.45);
    float verticalPulse = 0.72 + 0.28 * sin(vLocalPos.y * 1.4 - uTime * 11.0);
    float endFade = smoothstep(-9.0, -5.5, vLocalPos.y) * (1.0 - smoothstep(5.5, 9.0, vLocalPos.y));
    vec3 col = mix(uColor, uCoreColor, pow(ndv, 2.6));
    float alpha = edgeFade * verticalPulse * endFade * uOpacity;
    gl_FragColor = vec4(col * 1.45, alpha);
  }
`;

export function createVolumetricFresnelMaterial(
  colorHex: number,
  coreHex = 0xffffff,
  opacity = 0.85,
  power = 2.0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uPower: { value: power },
    },
    vertexShader: FRESNEL_VERT,
    fragmentShader: FRESNEL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function markSharedGeo<T extends THREE.BufferGeometry>(g: T): T {
  g.userData.sharedAsset = true;
  return g;
}

const SHARED_PROJ_CORE_GEO = markSharedGeo(new THREE.SphereGeometry(0.18, 12, 10));
const SHARED_PROJ_SHELL_GEO = markSharedGeo(new THREE.SphereGeometry(0.46, 18, 14));
const SHARED_PROJ_MOTE_GEO = markSharedGeo(new THREE.OctahedronGeometry(0.08, 0));

const SHARED_BEAM_OUTER_GEO = markSharedGeo(new THREE.CylinderGeometry(1.45, 2.05, 18, 20, 1, true));
const SHARED_BEAM_INNER_GEO = markSharedGeo(new THREE.CylinderGeometry(0.32, 0.58, 18, 12, 1, true));
const SHARED_BEAM_IMPACT_GEO = markSharedGeo(new THREE.SphereGeometry(2.1, 20, 14));

/**
 * Creates a true 3D volumetric spell/enemy projectile:
 * Bright incandescent core + smooth Fresnel volumetric outer orb + 4 orbiting spark motes +
 * optional dynamic PointLight (for player & boss spells). Reuses shared geometries!
 */
export function createVolumetricProjectileMesh(
  colorHex: number,
  scale = 1.0,
  withPointLight = true,
): THREE.Group {
  const g = new THREE.Group();
  const baseCol = new THREE.Color(colorHex);
  const coreCol = baseCol.clone().lerp(new THREE.Color(0xffffff), 0.72);

  // 1. Bright incandescent energy core
  const core = new THREE.Mesh(
    SHARED_PROJ_CORE_GEO,
    new THREE.MeshBasicMaterial({ color: coreCol }),
  );
  core.scale.setScalar(scale);
  g.add(core);

  // 2. Outer Fresnel 3D volumetric aura shell
  const shellMat = createVolumetricFresnelMaterial(colorHex, coreCol.getHex(), 0.92, 1.75);
  const shell = new THREE.Mesh(SHARED_PROJ_SHELL_GEO, shellMat);
  shell.scale.setScalar(scale);
  g.add(shell);

  // 3. Swirling 3D energy corona halo
  const moteGroup = new THREE.Group();
  const moteMat = new THREE.MeshBasicMaterial({
    color: coreCol,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const m = new THREE.Mesh(SHARED_PROJ_MOTE_GEO, moteMat);
    m.scale.setScalar(scale);
    m.position.set(
      Math.cos(ang) * 0.38 * scale,
      Math.sin(ang * 2) * 0.16 * scale,
      Math.sin(ang) * 0.38 * scale,
    );
    moteGroup.add(m);
  }
  g.add(moteGroup);
  g.userData.moteGroup = moteGroup;
  g.userData.shellMat = shellMat;

  // 4. Optional dynamic scene PointLight casting real volumetric glow as spell flies!
  if (withPointLight) {
    const pt = new THREE.PointLight(colorHex, 3.6 * scale, 11 * scale, 1.7);
    g.add(pt);
  }

  return g;
}

/**
 * Builds a towering 3D volumetric light pillar for Starfall & Celestial Boss Beams:
 * Bright central starlight shaft + soft Fresnel outer volumetric beam + ground bloom sphere.
 * Reuses shared geometries!
 */
export function createVolumetricStarBeam(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const baseCol = new THREE.Color(colorHex);
  const coreCol = baseCol.clone().lerp(new THREE.Color(0xffffff), 0.78);

  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: baseCol },
      uCoreColor: { value: coreCol },
      uTime: { value: 0 },
      uOpacity: { value: 0.85 },
    },
    vertexShader: FRESNEL_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Wide soft volumetric outer shaft
  const outerShaft = new THREE.Mesh(SHARED_BEAM_OUTER_GEO, beamMat);
  outerShaft.position.y = 9.0;
  g.add(outerShaft);

  // Bright core beam
  const innerShaft = new THREE.Mesh(
    SHARED_BEAM_INNER_GEO,
    new THREE.MeshBasicMaterial({
      color: coreCol,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  innerShaft.position.y = 9.0;
  g.add(innerShaft);

  // Volumetric ground impact orb (replaces flat ground circle!)
  const impactMat = createVolumetricFresnelMaterial(colorHex, coreCol.getHex(), 0.9, 1.6);
  const impactOrb = new THREE.Mesh(SHARED_BEAM_IMPACT_GEO, impactMat);
  impactOrb.scale.set(1.0, 0.45, 1.0);
  impactOrb.position.y = 0.25;
  g.add(impactOrb);

  g.userData.beamMat = beamMat;
  g.userData.impactMat = impactMat;
  return g;
}

// =========================================================================
// VOLUMETRIC 3D BURSTS, TRAILS & POOLED SCENE LIGHTING MANAGER
// Zero per-cast BufferGeometry / Material allocations (pooled for 4+ hr sessions!)
// =========================================================================

export type VolumetricBurstKind = 'shockwave' | 'vortex' | 'pillar' | 'stitch' | 'ice';

interface ActiveBurst {
  group: THREE.Group;
  shell: THREE.Mesh;
  shellMat: THREE.ShaderMaterial;
  motes: THREE.Group;
  moteMat: THREE.MeshBasicMaterial;
  kind: VolumetricBurstKind;
  maxRadius: number;
  age: number;
  duration: number;
  lightIdx: number;
  baseIntensity: number;
}

interface ActiveTrailMote {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vy: number;
  age: number;
  duration: number;
}

const MAX_POOLED_BURSTS = 14;
const MAX_POOLED_TRAILS = 48;

export class VolumetricMagicManager {
  public readonly root = new THREE.Group();
  private bursts: ActiveBurst[] = [];
  private freeBursts: ActiveBurst[] = [];
  private trails: ActiveTrailMote[] = [];
  private freeTrails: ActiveTrailMote[] = [];
  private lightPool: THREE.PointLight[] = [];
  private lightOwner: number[] = [];

  private readonly sphereGeo = markSharedGeo(new THREE.SphereGeometry(1, 20, 14));
  private readonly octGeo = markSharedGeo(new THREE.OctahedronGeometry(0.14, 0));
  private readonly trailGeo = markSharedGeo(new THREE.SphereGeometry(0.14, 8, 6));
  private readonly tmpCoreCol = new THREE.Color();

  constructor() {
    // 3 pooled dynamic PointLights for spell impacts & bursts (budgeted for 60 FPS mobile!)
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0x4ef4ff, 0, 16, 1.5);
      l.position.set(0, -200, 0);
      this.root.add(l);
      this.lightPool.push(l);
      this.lightOwner.push(-1);
    }
  }

  private createBurstSlot(): ActiveBurst {
    const group = new THREE.Group();
    group.visible = false;
    const shellMat = createVolumetricFresnelMaterial(0x4ef4ff, 0xffffff, 0.95, 1.85);
    const shell = new THREE.Mesh(this.sphereGeo, shellMat);
    group.add(shell);

    const motes = new THREE.Group();
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const moteCount = 10;
    for (let i = 0; i < moteCount; i++) {
      const ang = (i / moteCount) * Math.PI * 2;
      const m = new THREE.Mesh(this.octGeo, moteMat);
      m.userData.dirX = Math.cos(ang);
      m.userData.dirZ = Math.sin(ang);
      m.userData.dirY = 0.35 + (i % 3) * 0.45;
      motes.add(m);
    }
    group.add(motes);
    this.root.add(group);

    return {
      group,
      shell,
      shellMat,
      motes,
      moteMat,
      kind: 'shockwave',
      maxRadius: 3.2,
      age: 0,
      duration: 0.62,
      lightIdx: -1,
      baseIntensity: 5,
    };
  }

  private createTrailSlot(): ActiveTrailMote {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x4ef4ff,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.trailGeo, mat);
    mesh.visible = false;
    this.root.add(mesh);
    return { mesh, mat, vy: 0.8, age: 0, duration: 0.35 };
  }

  private allocLight(x: number, y: number, z: number, colorHex: number, intensity: number): number {
    let idx = this.lightOwner.indexOf(-1);
    if (idx === -1) idx = 0;
    const l = this.lightPool[idx];
    l.color.setHex(colorHex);
    l.intensity = intensity;
    l.position.set(x, y + 1.0, z);
    this.lightOwner[idx] = 1;
    return idx;
  }

  /** Spawns a pooled 3D volumetric burst (zero geometry/material allocations at runtime) */
  public spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    maxRadius = 3.2,
    kind: VolumetricBurstKind = 'shockwave',
    duration = 0.62,
  ): void {
    let slot = this.freeBursts.pop();
    if (!slot) {
      if (this.bursts.length >= MAX_POOLED_BURSTS) {
        slot = this.bursts.shift()!;
        if (slot.lightIdx >= 0) {
          this.lightPool[slot.lightIdx].intensity = 0;
          this.lightOwner[slot.lightIdx] = -1;
        }
      } else {
        slot = this.createBurstSlot();
      }
    }

    this.tmpCoreCol.setHex(colorHex).lerp(new THREE.Color(0xffffff), 0.72);
    slot.group.position.set(x, y + 0.65, z);
    slot.group.visible = true;
    slot.shellMat.uniforms.uColor.value.setHex(colorHex);
    slot.shellMat.uniforms.uCoreColor.value.copy(this.tmpCoreCol);
    slot.shellMat.uniforms.uOpacity.value = 0.95;
    slot.shellMat.uniforms.uPower.value = kind === 'ice' ? 2.4 : kind === 'vortex' ? 1.5 : 1.85;
    slot.moteMat.color.copy(this.tmpCoreCol);
    slot.moteMat.opacity = 0.92;

    if (kind === 'pillar') {
      slot.shell.scale.set(0.5, 2.2, 0.5);
    } else if (kind === 'stitch') {
      slot.shell.scale.set(0.7, 1.2, 0.7);
    } else {
      slot.shell.scale.setScalar(0.35);
    }
    slot.shell.rotation.set(0, 0, 0);
    slot.motes.rotation.set(0, 0, 0);
    for (let i = 0; i < slot.motes.children.length; i++) {
      const m = slot.motes.children[i] as THREE.Mesh;
      m.position.set(m.userData.dirX * 0.25, 0.1, m.userData.dirZ * 0.25);
      m.scale.setScalar(1);
    }

    const baseIntensity = Math.min(8.5, 4.2 + maxRadius * 0.8);
    slot.kind = kind;
    slot.maxRadius = maxRadius;
    slot.age = 0;
    slot.duration = duration;
    slot.baseIntensity = baseIntensity;
    slot.lightIdx = this.allocLight(x, y, z, colorHex, baseIntensity);

    this.bursts.push(slot);
  }

  /** Emits a pooled luminous trail mote behind moving spells or weapon arcs */
  public spawnTrailMote(x: number, y: number, z: number, colorHex: number, scale = 1.0): void {
    if (this.trails.length >= MAX_POOLED_TRAILS) return;
    const slot = this.freeTrails.pop() ?? this.createTrailSlot();
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.75;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(scale);
    slot.mesh.visible = true;
    slot.vy = 0.65 + Math.random() * 0.6;
    slot.age = 0;
    slot.duration = 0.32 + Math.random() * 0.16;
    this.trails.push(slot);
  }

  public clearTransientEffects(): void {
    while (this.bursts.length > 0) {
      const b = this.bursts.pop()!;
      b.group.visible = false;
      if (b.lightIdx >= 0) {
        this.lightPool[b.lightIdx].intensity = 0;
        this.lightPool[b.lightIdx].position.set(0, -200, 0);
        this.lightOwner[b.lightIdx] = -1;
        b.lightIdx = -1;
      }
      this.freeBursts.push(b);
    }
    while (this.trails.length > 0) {
      const tr = this.trails.pop()!;
      tr.mesh.visible = false;
      this.freeTrails.push(tr);
    }
  }

  public update(dt: number, elapsed: number): void {
    // Animate pooled 3D volumetric bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      const t = Math.min(1, b.age / b.duration);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const fade = 1 - t * t;

      b.shellMat.uniforms.uTime.value = elapsed;
      b.shellMat.uniforms.uOpacity.value = fade * 0.95;
      b.moteMat.opacity = fade * 0.92;

      const r = THREE.MathUtils.lerp(0.35, b.maxRadius, easeOut);
      if (b.kind === 'vortex') {
        b.shell.scale.set(r * 0.9, r * 1.35, r * 0.9);
        b.shell.rotation.y += dt * 7.5;
      } else if (b.kind === 'pillar') {
        b.shell.scale.set(r * 0.65, r * 2.8, r * 0.65);
        b.shell.rotation.y += dt * 4.5;
      } else if (b.kind === 'ice') {
        b.shell.scale.set(r, r * 0.9, r);
        b.shell.rotation.y -= dt * 3.0;
      } else {
        b.shell.scale.set(r, r * 0.78, r);
      }

      b.motes.rotation.y += dt * (b.kind === 'vortex' ? 6.5 : 2.8);
      for (let m = 0; m < b.motes.children.length; m++) {
        const mote = b.motes.children[m] as THREE.Mesh;
        const spread = r * 0.95;
        mote.position.set(
          mote.userData.dirX * spread,
          mote.userData.dirY * spread * 0.75,
          mote.userData.dirZ * spread,
        );
        mote.scale.setScalar(Math.max(0.01, fade * 1.15));
      }

      if (b.lightIdx >= 0) {
        this.lightPool[b.lightIdx].intensity = b.baseIntensity * fade;
      }

      if (b.age >= b.duration) {
        b.group.visible = false;
        if (b.lightIdx >= 0) {
          this.lightPool[b.lightIdx].intensity = 0;
          this.lightPool[b.lightIdx].position.set(0, -200, 0);
          this.lightOwner[b.lightIdx] = -1;
          b.lightIdx = -1;
        }
        this.bursts.splice(i, 1);
        this.freeBursts.push(b);
      }
    }

    // Animate pooled trailing luminous motes
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const tr = this.trails[i];
      tr.age += dt;
      const t = Math.min(1, tr.age / tr.duration);
      tr.mesh.position.y += tr.vy * dt;
      tr.mat.opacity = (1 - t) * 0.72;
      tr.mesh.scale.multiplyScalar(0.95);
      if (tr.age >= tr.duration) {
        tr.mesh.visible = false;
        this.trails.splice(i, 1);
        this.freeTrails.push(tr);
      }
    }
  }

  public dispose(): void {
    for (const b of [...this.bursts, ...this.freeBursts]) {
      this.root.remove(b.group);
      b.shellMat.dispose();
      b.moteMat.dispose();
    }
    for (const tr of [...this.trails, ...this.freeTrails]) {
      this.root.remove(tr.mesh);
      tr.mat.dispose();
    }
    this.bursts = [];
    this.freeBursts = [];
    this.trails = [];
    this.freeTrails = [];
    this.sphereGeo.dispose();
    this.octGeo.dispose();
    this.trailGeo.dispose();
    this.root.clear();
  }
}

// =========================================================================
// EQUIPPED TRINKET VOLUMETRIC 3D AURA & ORBITING RELIC WISP RIG
// =========================================================================

const TRINKET_VISUAL_PALETTE: Record<string, { color: number; core: number }> = {
  moon_glass_lens: { color: 0x5eeeff, core: 0xe8ffff },
  trinket_moonglass_lens: { color: 0x5eeeff, core: 0xe8ffff },
  trinket_moss_lantern: { color: 0x4ef5b8, core: 0xd8ffee },
  hearth_seal: { color: 0xffb347, core: 0xfff0c2 },
  trinket_hearth_seal: { color: 0xffb347, core: 0xfff0c2 },
  trinket_orla_prism: { color: 0xb67aff, core: 0xf2e4ff },
  stag_antler_charm: { color: 0x4ef0d0, core: 0xd9fff6 },
  trinket_hollow_antler: { color: 0x4ef0d0, core: 0xd9fff6 },
  trinket_bone_bell: { color: 0xa48cff, core: 0xede6ff },
  trinket_tideworn_coin: { color: 0x46d2ff, core: 0xdcf7ff },
  trinket_steward_locket: { color: 0x70d4ff, core: 0xeaf9ff },
  trinket_vanguard_crest: { color: 0xff7043, core: 0xffe0c2 },
  trinket_cultist_idol: { color: 0xd946ef, core: 0xfbe0ff },
  trinket_tidebreaker_fang: { color: 0x38bdf8, core: 0xe0f7ff },
  trinket_dewdrop_phial: { color: 0x67e8f9, core: 0xecfeff },
};

export class TrinketVolumetricRig {
  public readonly root = new THREE.Group();
  private wispGroup = new THREE.Group();
  private coreMesh: THREE.Mesh;
  private shellMat: THREE.ShaderMaterial;
  private motes: THREE.Mesh[] = [];
  private light: THREE.PointLight;
  private activeTrinketId: string | null = null;

  constructor() {
    this.coreMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 1),
      new THREE.MeshBasicMaterial({ color: 0xe6ffff }),
    );
    this.shellMat = createVolumetricFresnelMaterial(0x52ecff, 0xffffff, 0.85, 1.8);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), this.shellMat);
    this.wispGroup.add(this.coreMesh, shell);

    const moteGeo = new THREE.OctahedronGeometry(0.045, 0);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        moteGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      this.motes.push(m);
      this.wispGroup.add(m);
    }

    this.light = new THREE.PointLight(0x52ecff, 2.2, 8.5, 1.8);
    this.wispGroup.add(this.light);
    this.root.add(this.wispGroup);
    this.root.visible = false;
  }

  public setTrinket(trinketId: string | null): void {
    if (this.activeTrinketId === trinketId) return;
    this.activeTrinketId = trinketId;
    if (!trinketId) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    const pal = TRINKET_VISUAL_PALETTE[trinketId] ?? { color: 0x64eaff, core: 0xf0ffff };
    this.shellMat.uniforms.uColor.value.setHex(pal.color);
    this.shellMat.uniforms.uCoreColor.value.setHex(pal.core);
    (this.coreMesh.material as THREE.MeshBasicMaterial).color.setHex(pal.core);
    this.light.color.setHex(pal.color);
    for (const m of this.motes) {
      (m.material as THREE.MeshBasicMaterial).color.setHex(pal.core);
    }
  }

  public update(elapsed: number): void {
    if (!this.root.visible) return;
    this.shellMat.uniforms.uTime.value = elapsed;
    // Gently orbit the Wanderer's shoulder like a living volumetric relic spirit
    const ang = elapsed * 1.35;
    this.wispGroup.position.set(
      Math.cos(ang) * 0.92,
      1.68 + Math.sin(elapsed * 2.4) * 0.16,
      Math.sin(ang) * 0.92,
    );
    this.coreMesh.rotation.y = elapsed * 2.5;
    this.coreMesh.rotation.x = elapsed * 1.7;

    for (let i = 0; i < this.motes.length; i++) {
      const ma = elapsed * 3.1 + (i / this.motes.length) * Math.PI * 2;
      this.motes[i].position.set(
        Math.cos(ma) * 0.34,
        Math.sin(ma * 1.7) * 0.18,
        Math.sin(ma) * 0.34,
      );
    }
  }
}
