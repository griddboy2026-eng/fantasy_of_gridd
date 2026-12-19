import * as THREE from 'three';
import { getWalkableHeight, isDeepRiverWater } from './openWorld';
import type { WildlifeAssetRegistry, WildlifeModelController } from './wildlifeAssets';

// =========================================================================
// VOLUMETRIC FIREFLIES WITH DYNAMIC LIGHT POOLS & SMALL AMBIENT CRITTERS
// Zero flat square sprites: tiny luminous light cores + smooth radial additive
// volumetric halos + pooled dynamic PointLights illuminating dark terrain corners.
// =========================================================================

interface FireflyData {
  baseX: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  heightOffset: number;
  phase: number;
  speed: number;
  hueType: number; // 0 = warm amber-gold, 1 = bioluminescent cyan, 2 = dream violet
}

interface CritterEntity {
  kind: 'moth' | 'rabbit' | 'beetle';
  root: THREE.Group;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  body: THREE.Group;
  customController: WildlifeModelController | null;
  x: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  timer: number;
  phase: number;
}

interface GlbFireflyActor {
  controller: WildlifeModelController;
  baseIdx: number;
}

export class VolumetricAtmosphereManager {
  public readonly root = new THREE.Group();

  private fireflies: FireflyData[] = [];
  private fireflyPoints: THREE.Points;
  private fireflyPosAttr: THREE.BufferAttribute;
  private fireflyMat: THREE.ShaderMaterial;
  private lightPools: THREE.PointLight[] = [];
  private lightPoolOrbs: THREE.Mesh[] = [];
  private critters: CritterEntity[] = [];
  private glbFireflies: GlbFireflyActor[] = [];
  private assetRegistry: WildlifeAssetRegistry | null = null;
  private lastAssetRev = -1;
  private maxGlbFireflies = 8;

  constructor(assetRegistry?: WildlifeAssetRegistry) {
    this.assetRegistry = assetRegistry ?? null;
    const count = 90;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    const palette = [
      new THREE.Color(0xffe17a), // warm golden firefly
      new THREE.Color(0x5ef6ff), // bioluminescent cyan
      new THREE.Color(0xc58aff), // surreal violet wisp
    ];

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 7) * 0.4;
      const rad = 3.5 + ((i * 19.37) % 36);
      const fx = Math.cos(ang) * rad;
      const fz = Math.sin(ang) * rad;
      const hOff = 0.65 + ((i * 7.13) % 2.9);
      const fy = getWalkableHeight(fx, fz) + hOff;
      const hueType = i % 3 === 0 ? 1 : i % 5 === 0 ? 2 : 0;

      this.fireflies.push({
        baseX: fx,
        baseZ: fz,
        x: fx,
        y: fy,
        z: fz,
        heightOffset: hOff,
        phase: i * 1.37,
        speed: 0.65 + (i % 5) * 0.16,
        hueType,
      });

      positions[i * 3] = fx;
      positions[i * 3 + 1] = fy;
      positions[i * 3 + 2] = fz;

      const c = palette[hueType];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      phases[i] = i * 1.71;
      sizes[i] = 16 + (i % 4) * 5.5;
    }

    const geo = new THREE.BufferGeometry();
    this.fireflyPosAttr = new THREE.BufferAttribute(positions, 3);
    geo.setAttribute('position', this.fireflyPosAttr);
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    // Tiny pinprick bright light core + soft exponential volumetric glow halo (zero hard square edges!)
    this.fireflyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        varying vec3 vColor;
        varying float vPulse;
        void main() {
          vColor = aColor;
          vPulse = 0.48 + 0.52 * sin(uTime * 2.6 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (16.0 / max(2.2, -mvPosition.z)) * (0.8 + 0.35 * vPulse);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vPulse;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          // Crisp tiny pinprick light point + smooth volumetric light-pool bloom
          float pinpoint = exp(-d * d * 24.0);
          float halo = exp(-d * d * 3.8) * 0.58;
          vec3 finalCol = mix(vColor, vec3(1.0, 0.98, 0.92), pinpoint * 0.85);
          float alpha = clamp((pinpoint + halo) * vPulse, 0.0, 1.0) * smoothstep(1.0, 0.72, d);
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.fireflyPoints = new THREE.Points(geo, this.fireflyMat);
    this.fireflyPoints.frustumCulled = false;
    this.root.add(this.fireflyPoints);

    // 4 Dynamic Volumetric Light Pools carried by the brightest firefly clusters to illuminate dark corners!
    const poolColors = [0xffd86b, 0x4ef2ff, 0xffe48f, 0x9e7dff];
    const poolOrbGeo = new THREE.SphereGeometry(0.95, 12, 10);
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(poolColors[i], 3.4, 13.5, 1.8);
      this.root.add(light);
      this.lightPools.push(light);

      // Subtle volumetric mist-pool sphere around the light point
      const orbMat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(poolColors[i]) },
          uOpacity: { value: 0.22 },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float rim = pow(max(0.0, dot(vNormal, vViewDir)), 2.4);
            gl_FragColor = vec4(uColor, rim * uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const orb = new THREE.Mesh(poolOrbGeo, orbMat);
      this.root.add(orb);
      this.lightPoolOrbs.push(orb);
    }

    // Small Ambient Critters (luminous fluttering night-moths, scurrying forest rabbits, glowing fire-beetles)
    this.initCritters();
  }

  private initCritters(): void {
    const mothBodyMat = new THREE.MeshStandardMaterial({ color: 0x262845, roughness: 0.7 });
    const mothWingMat = new THREE.MeshBasicMaterial({
      color: 0x7df6ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const rabbitMat = new THREE.MeshStandardMaterial({ color: 0x8f8278, roughness: 0.9, flatShading: true });
    const rabbitTailMat = new THREE.MeshStandardMaterial({ color: 0xe8e0d5, roughness: 0.9 });
    const beetleShellMat = new THREE.MeshStandardMaterial({
      color: 0x1b2338,
      emissive: 0xffa638,
      emissiveIntensity: 1.4,
      roughness: 0.35,
      metalness: 0.5,
    });

    const kinds: CritterEntity['kind'][] = [
      'moth', 'moth', 'moth', 'moth', 'moth',
      'rabbit', 'rabbit', 'rabbit', 'rabbit',
      'beetle', 'beetle', 'beetle', 'beetle',
    ];

    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i];
      const root = new THREE.Group();
      const body = new THREE.Group();
      root.add(body);

      let wingL: THREE.Mesh | undefined;
      let wingR: THREE.Mesh | undefined;

      if (kind === 'moth') {
        const thorax = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.09, 4, 6), mothBodyMat);
        thorax.rotation.x = Math.PI / 2;
        body.add(thorax);
        const wGeo = new THREE.PlaneGeometry(0.22, 0.16);
        wGeo.translate(0.11, 0, 0);
        wingL = new THREE.Mesh(wGeo, mothWingMat);
        wingR = new THREE.Mesh(wGeo, mothWingMat);
        wingR.scale.x = -1;
        body.add(wingL, wingR);
      } else if (kind === 'rabbit') {
        const torso = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), rabbitMat);
        torso.scale.set(0.85, 0.85, 1.35);
        torso.position.y = 0.15;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), rabbitMat);
        head.position.set(0, 0.24, 0.18);
        const earL = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.14, 4, 5), rabbitMat);
        earL.position.set(-0.045, 0.36, 0.15);
        earL.rotation.x = -0.25;
        const earR = earL.clone();
        earR.position.x = 0.045;
        const tail = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), rabbitTailMat);
        tail.position.set(0, 0.16, -0.2);
        body.add(torso, head, earL, earR, tail);
      } else {
        // Glowing ember/cyan forest beetle
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), beetleShellMat);
        shell.scale.set(0.9, 0.6, 1.3);
        shell.position.y = 0.07;
        body.add(shell);
      }

      const ang = (i / kinds.length) * Math.PI * 2;
      const rad = 7 + (i % 5) * 4.5;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;
      root.position.set(sx, getWalkableHeight(sx, sz), sz);
      this.root.add(root);

      this.critters.push({
        kind,
        root,
        wingL,
        wingR,
        body,
        customController: null,
        x: sx,
        z: sz,
        yaw: ang,
        targetX: sx,
        targetZ: sz,
        timer: 1 + (i % 4),
        phase: i * 1.9,
      });
    }
  }

  public setAssetRegistry(registry: WildlifeAssetRegistry | null): void {
    this.assetRegistry = registry;
    this.lastAssetRev = -1;
  }

  public setMaxGlbFireflies(count: number): void {
    this.maxGlbFireflies = Math.max(0, Math.min(12, Math.round(count)));
    while (this.glbFireflies.length > this.maxGlbFireflies) {
      const removed = this.glbFireflies.pop()!;
      this.root.remove(removed.controller.root);
      removed.controller.dispose();
    }
  }

  private syncWildlifeGlbAssets(): void {
    if (!this.assetRegistry) return;
    const rev = this.assetRegistry.getRevision();
    if (rev === this.lastAssetRev) return;
    this.lastAssetRev = rev;

    if (this.assetRegistry.hasPrototype('rabbit')) {
      for (const c of this.critters) {
        if (c.kind === 'rabbit' && !c.customController) {
          const ctrl = this.assetRegistry.createController('rabbit', 1.0);
          if (ctrl) {
            c.customController = ctrl;
            c.body.visible = false;
            c.root.add(ctrl.root);
          }
        }
      }
    }

    if (this.assetRegistry.hasPrototype('firefly')) {
      while (this.glbFireflies.length < this.maxGlbFireflies) {
        const ctrl = this.assetRegistry.createController('firefly', 1.0);
        if (!ctrl) break;
        const baseIdx = (this.glbFireflies.length * 7) % Math.max(1, this.fireflies.length);
        this.root.add(ctrl.root);
        this.glbFireflies.push({ controller: ctrl, baseIdx });
      }
    }
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    this.syncWildlifeGlbAssets();
    this.fireflyMat.uniforms.uTime.value = elapsed;
    const arr = this.fireflyPosAttr.array as Float32Array;
    const px = playerPos.x;
    const pz = playerPos.z;

    for (let i = 0; i < this.fireflies.length; i++) {
      const f = this.fireflies[i];
      // Seamlessly wrap fireflies within 42u of the player across the 70x40 open continent
      const dx = f.baseX - px;
      const dz = f.baseZ - pz;
      if (dx * dx + dz * dz > 42 * 42) {
        const ang = Math.random() * Math.PI * 2;
        const r = 16 + Math.random() * 22;
        f.baseX = px + Math.cos(ang) * r;
        f.baseZ = pz + Math.sin(ang) * r;
      }

      f.x = f.baseX + Math.sin(elapsed * f.speed + f.phase) * 2.2 + Math.cos(elapsed * 0.4 + f.phase) * 1.1;
      f.z = f.baseZ + Math.cos(elapsed * f.speed * 0.85 + f.phase) * 2.2;
      const gy = getWalkableHeight(f.x, f.z);
      f.y = gy + f.heightOffset + Math.sin(elapsed * 1.9 + f.phase) * 0.45;

      arr[i * 3] = f.x;
      arr[i * 3 + 1] = f.y;
      arr[i * 3 + 2] = f.z;
    }
    this.fireflyPosAttr.needsUpdate = true;

    // Anchor the 4 dynamic volumetric light pools to 4 distributed fireflies near the player
    for (let p = 0; p < this.lightPools.length; p++) {
      const f = this.fireflies[p * 11];
      const pulse = 0.72 + 0.28 * Math.sin(elapsed * 2.8 + f.phase);
      this.lightPools[p].position.set(f.x, f.y, f.z);
      this.lightPools[p].intensity = 3.2 * pulse;
      this.lightPoolOrbs[p].position.set(f.x, f.y, f.z);
      this.lightPoolOrbs[p].scale.setScalar(0.85 + 0.3 * pulse);
    }

    // Animate pooled 3D firefly.glb swarm tracking glowing firefly clusters
    const safeDt = Math.min(0.05, dt);
    for (let g = 0; g < this.glbFireflies.length; g++) {
      const actor = this.glbFireflies[g];
      const f = this.fireflies[actor.baseIdx];
      actor.controller.root.position.set(f.x, f.y, f.z);
      actor.controller.root.rotation.y = elapsed * 0.9 + f.phase;
      actor.controller.update(safeDt, elapsed, 'fly', f.phase);
    }

    // Animate small ambient critters (moths, darting rabbits, glowing beetles)
    for (let i = 0; i < this.critters.length; i++) {
      const c = this.critters[i];
      const distP = Math.hypot(c.x - px, c.z - pz);
      if (distP > 44) {
        const ang = Math.random() * Math.PI * 2;
        const r = 16 + Math.random() * 18;
        c.x = px + Math.cos(ang) * r;
        c.z = pz + Math.sin(ang) * r;
        c.targetX = c.x;
        c.targetZ = c.z;
      }

      c.timer -= dt;
      // Rabbits dart away playfully if player walks very close!
      if (c.kind === 'rabbit' && distP < 4.5) {
        const awayX = (c.x - px) / Math.max(0.1, distP);
        const awayZ = (c.z - pz) / Math.max(0.1, distP);
        c.targetX = c.x + awayX * 9.0;
        c.targetZ = c.z + awayZ * 9.0;
        c.timer = 1.6;
      } else if (c.timer <= 0) {
        c.timer = 2.0 + Math.random() * 3.0;
        const ang = Math.random() * Math.PI * 2;
        const rad = c.kind === 'moth' ? 4.5 : 6.0;
        const nx = c.x + Math.cos(ang) * rad;
        const nz = c.z + Math.sin(ang) * rad;
        if (!isDeepRiverWater(nx, nz)) {
          c.targetX = nx;
          c.targetZ = nz;
        }
      }

      const toX = c.targetX - c.x;
      const toZ = c.targetZ - c.z;
      const d = Math.hypot(toX, toZ);
      const spd = c.kind === 'rabbit' ? (distP < 6 ? 5.6 : 2.3) : c.kind === 'moth' ? 2.1 : 1.15;

      if (d > 0.2) {
        const step = Math.min(d, spd * dt);
        const nx = c.x + (toX / d) * step;
        const nz = c.z + (toZ / d) * step;
        if (c.kind === 'moth' || !isDeepRiverWater(nx, nz)) {
          c.x = nx;
          c.z = nz;
        }
        c.yaw = Math.atan2(toX, toZ);
      }

      const gy = getWalkableHeight(c.x, c.z);
      if (c.kind === 'moth') {
        c.root.position.set(c.x, gy + 1.35 + Math.sin(elapsed * 4.5 + c.phase) * 0.35, c.z);
        if (c.wingL && c.wingR) {
          const flap = Math.sin(elapsed * 22 + c.phase) * 0.85;
          c.wingL.rotation.z = flap;
          c.wingR.rotation.z = -flap;
        }
      } else if (c.kind === 'rabbit') {
        const hop = d > 0.3 ? Math.abs(Math.sin(elapsed * 12 + c.phase)) * 0.34 : 0;
        c.root.position.set(c.x, gy + hop, c.z);
        if (c.customController) {
          c.customController.update(safeDt, elapsed, d > 0.3 ? 'move' : 'idle', c.phase);
        }
      } else {
        c.root.position.set(c.x, gy + 0.02, c.z);
      }
      c.root.rotation.y = c.yaw;
    }
  }

  public dispose(): void {
    for (const c of this.critters) {
      if (c.customController) {
        c.root.remove(c.customController.root);
        c.customController.dispose();
        c.customController = null;
      }
    }
    for (const gf of this.glbFireflies) {
      this.root.remove(gf.controller.root);
      gf.controller.dispose();
    }
    this.glbFireflies = [];
    this.fireflyPoints.geometry.dispose();
    this.fireflyMat.dispose();
    for (const orb of this.lightPoolOrbs) {
      orb.geometry.dispose();
      (orb.material as THREE.Material).dispose();
    }
  }
}
