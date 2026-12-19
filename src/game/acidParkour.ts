import * as THREE from 'three';
import {
  CORRUPTED_ACID_ZONES,
  type AcidPoolZoneSpec,
} from './openWorld';
import type { ResolvedGraphicsTier } from './performance';
import type { TexturePack } from './textures';

export interface AcidPlatformSupport {
  platformId: string;
  topY: number;
  dx: number;
  dy: number;
  dz: number;
}

interface ParkourPlatformEntry {
  id: string;
  zone: AcidPoolZoneSpec;
  group: THREE.Group;
  deckMesh: THREE.Mesh;
  underMesh: THREE.Mesh;
  veinMeshes: THREE.Mesh[];
  veinMat: THREE.MeshStandardMaterial;
  basicVeinMat: THREE.MeshBasicMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  dirX: number;
  dirZ: number;
  perpX: number;
  perpZ: number;
  rotY: number;
  halfW: number;
  halfD: number;
  topOffset: number;
  phaseOffset: number;
  bobAmp: number;
  bobSpeed: number;
  driftAmp: number;
  driftSpeed: number;
  tiltAmp: number;
  currX: number;
  currY: number;
  currZ: number;
  dx: number;
  dy: number;
  dz: number;
  hiddenUntilMistRod?: boolean;
  revealed: boolean;
  revealTimer: number;
}

interface AcidPoolEntry {
  zone: AcidPoolZoneSpec;
  mesh: THREE.Mesh;
  basicMat: THREE.MeshBasicMaterial;
  simpleMat: THREE.MeshStandardMaterial;
  shaderMat: THREE.ShaderMaterial;
  centerX: number;
  centerZ: number;
}

interface BubbleParticle {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  isSplash: boolean;
}

const ACID_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vWave;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float w1 = sin(pos.x * 0.65 + uTime * 2.1) * cos(pos.y * 0.55 - uTime * 1.6);
    float w2 = sin((pos.x + pos.y) * 1.15 - uTime * 2.8);
    float ripple = w1 * 0.08 + w2 * 0.04;
    pos.z += ripple;
    vWave = ripple;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const ACID_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying float vWave;
  void main() {
    vec2 flowUv = vUv * vec2(2.4, 4.2) + vec2(sin(uTime * 0.35) * 0.08, uTime * 0.09);
    vec2 flowUv2 = vUv * vec2(1.7, 3.1) - vec2(uTime * 0.05, cos(uTime * 0.4) * 0.06);
    vec3 texA = texture2D(uMap, flowUv).rgb;
    vec3 texB = texture2D(uMap, flowUv2).rgb;
    vec3 baseCol = mix(texA, texB, 0.45);
    float caustic = smoothstep(0.03, 0.11, vWave);
    float edgeGlow = smoothstep(0.45, 0.5, abs(vUv.x - 0.5)) * 0.55;
    vec3 toxicGlow = vec3(0.35, 0.96, 0.28) * (0.38 + caustic * 0.85);
    vec3 corruptVein = vec3(0.55, 0.22, 0.92) * (edgeGlow + (1.0 - caustic) * 0.18);
    vec3 col = baseCol * 0.85 + toxicGlow * 0.55 + corruptVein * 0.45;
    gl_FragColor = vec4(col, 0.94);
  }
`;

/**
 * Corrupted Cobblestone Parkour & Bubbling Acid Pools across Corrupted Groves
 * and Dimensional Fractures. Moves cobblestone platforms with distinct phase
 * offsets, tracks per-frame platform deltas for smooth player carrying, and
 * adapts shader/particle complexity to the active Graphics Quality preset.
 */
export class CorruptedAcidParkourManager {
  public readonly root = new THREE.Group();
  private readonly pools: AcidPoolEntry[] = [];
  private readonly platforms: ParkourPlatformEntry[] = [];
  private readonly bubbles: BubbleParticle[] = [];
  private readonly sharedGeometries: THREE.BufferGeometry[] = [];
  private readonly sharedMaterials: THREE.Material[] = [];
  private cobbleMat!: THREE.MeshStandardMaterial;
  private basicCobbleMat!: THREE.MeshBasicMaterial;
  private darkRockMat!: THREE.MeshStandardMaterial;
  private basicDarkRockMat!: THREE.MeshBasicMaterial;
  private qualityTier: ResolvedGraphicsTier = 'medium';
  private bubbleSpawnAccum = 0;
  private mistRodEquipped = false;

  constructor(textures: TexturePack, initialTier: ResolvedGraphicsTier = 'medium') {
    this.root.userData.noGroundSeat = true;
    this.qualityTier = initialTier;

    this.cobbleMat = new THREE.MeshStandardMaterial({
      map: textures.corruptedCobble,
      bumpMap: textures.cobblestoneBump,
      bumpScale: 0.08,
      color: 0xb6adc9,
      roughness: 0.84,
      metalness: 0.12,
      flatShading: true,
    });
    this.basicCobbleMat = new THREE.MeshBasicMaterial({
      map: textures.corruptedCobble,
      color: 0xc2b8d8,
    });
    this.darkRockMat = new THREE.MeshStandardMaterial({
      map: textures.weatheredStone,
      color: 0x221b33,
      roughness: 0.94,
      flatShading: true,
    });
    this.basicDarkRockMat = new THREE.MeshBasicMaterial({
      color: 0x221b33,
    });
    const cobbleMat = this.cobbleMat;
    const darkRockMat = this.darkRockMat;
    const crystalRimMat = new THREE.MeshStandardMaterial({
      color: 0x8b46ff,
      emissive: 0x5f24cc,
      emissiveIntensity: 1.45,
      roughness: 0.35,
      flatShading: true,
    });
    const bubbleGeo = new THREE.SphereGeometry(0.14, 6, 5);
    bubbleGeo.userData.sharedAsset = true;
    const bubbleMat = new THREE.MeshBasicMaterial({
      color: 0x8aff52,
      transparent: true,
      opacity: 0.85,
    });
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xb4ff66,
      transparent: true,
      opacity: 0.92,
    });
    this.sharedGeometries.push(bubbleGeo);
    this.sharedMaterials.push(
      this.cobbleMat,
      this.basicCobbleMat,
      this.darkRockMat,
      this.basicDarkRockMat,
      crystalRimMat,
      bubbleMat,
      splashMat,
    );

    // Pre-allocate pooled acid bubble & splash particles (zero per-frame allocations)
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(bubbleGeo, i % 3 === 0 ? splashMat : bubbleMat);
      mesh.visible = false;
      this.root.add(mesh);
      this.bubbles.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        isSplash: false,
      });
    }

    const slabGeo = new THREE.BoxGeometry(3.4, 0.56, 3.3);
    const subChunkGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const veinGeo = new THREE.BoxGeometry(3.52, 0.14, 3.42);
    const veinCrossGeo = new THREE.BoxGeometry(0.28, 0.62, 2.75);
    const pillarCrystalGeo = new THREE.OctahedronGeometry(0.45, 0);
    const rimStoneGeo = new THREE.BoxGeometry(1.4, 0.45, 1.4);
    this.sharedGeometries.push(
      slabGeo,
      subChunkGeo,
      veinGeo,
      veinCrossGeo,
      pillarCrystalGeo,
      rimStoneGeo,
    );

    CORRUPTED_ACID_ZONES.forEach((zone, zoneIdx) => {
      const dx = zone.endX - zone.startX;
      const dz = zone.endZ - zone.startZ;
      const spanLen = Math.max(1, Math.hypot(dx, dz));
      const dirX = dx / spanLen;
      const dirZ = dz / spanLen;
      const perpX = -dirZ;
      const perpZ = dirX;
      const rotY = Math.atan2(dx, dz);
      const centerX = (zone.startX + zone.endX) * 0.5;
      const centerZ = (zone.startZ + zone.endZ) * 0.5;

      // 1. Bubbling Acid Pool Surface
      const poolGeo = new THREE.PlaneGeometry(zone.halfWidth * 2.15, spanLen + 6.5, 18, 22);
      this.sharedGeometries.push(poolGeo);
      const poolTint =
        zone.theme === 'mist'
          ? 0x3ef0c8
          : zone.theme === 'cloud'
            ? 0x9c72ff
            : 0x6dff47;
      const poolEmissive =
        zone.theme === 'mist'
          ? 0x168f78
          : zone.theme === 'cloud'
            ? 0x5c2dc2
            : 0x2ca81c;
      const basicMat = new THREE.MeshBasicMaterial({
        map: textures.acidPool,
        color: poolTint,
        transparent: true,
        opacity: 0.9,
      });
      const simpleMat = new THREE.MeshStandardMaterial({
        map: textures.acidPool,
        color: poolTint,
        emissive: poolEmissive,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.08,
        transparent: true,
        opacity: 0.9,
      });
      const shaderMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMap: { value: textures.acidPool },
        },
        vertexShader: ACID_VERTEX_SHADER,
        fragmentShader: ACID_FRAGMENT_SHADER,
        transparent: true,
      });
      this.sharedMaterials.push(basicMat, simpleMat, shaderMat);

      const useShader = this.qualityTier === 'high' || this.qualityTier === 'ultra';
      const initialPoolMat =
        this.qualityTier === 'low' ? basicMat : useShader ? shaderMat : simpleMat;
      const poolMesh = new THREE.Mesh(poolGeo, initialPoolMat);
      poolMesh.rotation.order = 'YXZ';
      poolMesh.rotation.y = rotY;
      poolMesh.rotation.x = -Math.PI / 2;
      poolMesh.position.set(centerX, zone.acidSurfaceY, centerZ);
      poolMesh.receiveShadow = false;
      this.root.add(poolMesh);

      this.pools.push({
        zone,
        mesh: poolMesh,
        basicMat,
        simpleMat,
        shaderMat,
        centerX,
        centerZ,
      });

      // 2. Entry & Exit Rim Markers (visual parkour thresholds along the trail)
      for (const endPoint of [
        { x: zone.startX - dirX * 1.4, z: zone.startZ - dirZ * 1.4 },
        { x: zone.endX + dirX * 1.4, z: zone.endZ + dirZ * 1.4 },
      ]) {
        for (const side of [-1, 1]) {
          const sx = endPoint.x + perpX * side * 3.1;
          const sz = endPoint.z + perpZ * side * 3.1;
          const stone = new THREE.Mesh(rimStoneGeo, darkRockMat);
          stone.position.set(sx, zone.rimElevation + 0.12, sz);
          stone.rotation.y = rotY + side * 0.4;
          this.root.add(stone);

          const shard = new THREE.Mesh(pillarCrystalGeo, crystalRimMat);
          shard.position.set(sx, zone.rimElevation + 0.72, sz);
          shard.scale.set(0.75, 1.45, 0.75);
          this.root.add(shard);
        }
      }

      // 3. Hovering Corrupted Cobblestone Chunks
      const count = zone.platformCount;
      for (let i = 0; i < count; i++) {
        const t = (i + 1) / (count + 1);
        const lateralJitter = i % 2 === 0 ? 1.05 : -1.05;
        const baseX = zone.startX + dx * t + perpX * lateralJitter;
        const baseZ = zone.startZ + dz * t + perpZ * lateralJitter;
        const baseY = zone.rimElevation - 0.18 + Math.sin(t * Math.PI) * 0.25;

        const platGroup = new THREE.Group();
        platGroup.position.set(baseX, baseY, baseZ);
        platGroup.rotation.y = rotY;

        const isLow = this.qualityTier === 'low';
        const veinMat = new THREE.MeshStandardMaterial({
          color: 0x9147ff,
          emissive: 0x6b28e0,
          emissiveIntensity: 1.35,
          roughness: 0.35,
          flatShading: true,
        });
        const basicVeinMat = new THREE.MeshBasicMaterial({
          color: 0x9d60ff,
        });
        this.sharedMaterials.push(veinMat, basicVeinMat);

        const deck = new THREE.Mesh(slabGeo, isLow ? this.basicCobbleMat : cobbleMat);
        deck.position.y = 0;
        deck.castShadow = !isLow;
        deck.receiveShadow = !isLow;
        platGroup.add(deck);

        const veinRim = new THREE.Mesh(veinGeo, isLow ? basicVeinMat : veinMat);
        veinRim.position.y = -0.14;
        platGroup.add(veinRim);

        const veinCross = new THREE.Mesh(veinCrossGeo, isLow ? basicVeinMat : veinMat);
        veinCross.position.y = 0.02;
        veinCross.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.38;
        platGroup.add(veinCross);

        const under = new THREE.Mesh(subChunkGeo, isLow ? this.basicDarkRockMat : darkRockMat);
        under.position.set(0, -0.78, 0);
        under.scale.set(1.35, 0.72, 1.3);
        under.rotation.set(0.2 * i, 0.5 * i, 0.15);
        platGroup.add(under);

        const underShard = new THREE.Mesh(pillarCrystalGeo, isLow ? basicVeinMat : veinMat);
        underShard.position.set(0, -1.35, 0);
        underShard.scale.set(0.65, 1.15, 0.65);
        platGroup.add(underShard);

        this.root.add(platGroup);

        const isMiddle = i > 0 && i < count - 1;
        const hiddenUntilMistRod = Boolean(zone.hasHiddenMistPlatforms && i % 2 === 1);
        if (hiddenUntilMistRod) {
          platGroup.visible = false;
        }
        this.platforms.push({
          id: `${zone.id}_plat_${i}`,
          zone,
          group: platGroup,
          deckMesh: deck,
          underMesh: under,
          veinMeshes: [veinRim, veinCross, underShard],
          veinMat,
          basicVeinMat,
          baseX,
          baseY,
          baseZ,
          dirX,
          dirZ,
          perpX,
          perpZ,
          rotY,
          halfW: 1.72,
          halfD: 1.68,
          topOffset: 0.29,
          phaseOffset: i * 1.48 + zoneIdx * 1.15,
          bobAmp: 0.36,
          bobSpeed: 1.45 + (i % 2) * 0.22,
          driftAmp: isMiddle ? 0.58 : 0.24,
          driftSpeed: 0.85,
          tiltAmp: 0.042,
          currX: baseX,
          currY: baseY,
          currZ: baseZ,
          dx: 0,
          dy: 0,
          dz: 0,
          hiddenUntilMistRod,
          revealed: !hiddenUntilMistRod,
          revealTimer: 0,
        });
      }
    });
  }

  public setQualityTier(tier: ResolvedGraphicsTier): void {
    this.qualityTier = tier;
    const isLow = tier === 'low';
    const useShader = tier === 'high' || tier === 'ultra';
    for (const pool of this.pools) {
      pool.mesh.material = isLow ? pool.basicMat : useShader ? pool.shaderMat : pool.simpleMat;
    }
    for (const p of this.platforms) {
      p.deckMesh.material = isLow ? this.basicCobbleMat : this.cobbleMat;
      p.deckMesh.castShadow = !isLow;
      p.deckMesh.receiveShadow = !isLow;
      p.underMesh.material = isLow ? this.basicDarkRockMat : this.darkRockMat;
      const vm = isLow ? p.basicVeinMat : p.veinMat;
      for (const m of p.veinMeshes) {
        m.material = vm;
      }
    }
  }

  public setMistRodEquipped(active: boolean): void {
    this.mistRodEquipped = active;
  }

  public revealNear(x: number, z: number, radius = 14, duration = 7.5): void {
    const rSq = radius * radius;
    for (const p of this.platforms) {
      if (!p.hiddenUntilMistRod) continue;
      const dSq = (p.baseX - x) * (p.baseX - x) + (p.baseZ - z) * (p.baseZ - z);
      if (dSq <= rSq) {
        p.revealTimer = Math.max(p.revealTimer, duration);
        p.revealed = true;
        p.group.visible = true;
      }
    }
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    // 1. Animate acid pools (basic UV scroll on low, emissive+UV on med, shader on high/ultra)
    const cullDistSq = this.qualityTier === 'low' ? 95 * 95 : 155 * 155;
    for (const pool of this.pools) {
      const distSq =
        (pool.centerX - playerPos.x) * (pool.centerX - playerPos.x) +
        (pool.centerZ - playerPos.z) * (pool.centerZ - playerPos.z);
      const visible = distSq <= cullDistSq;
      pool.mesh.visible = visible;
      if (!visible) continue;

      if (this.qualityTier === 'high' || this.qualityTier === 'ultra') {
        pool.shaderMat.uniforms.uTime.value = elapsed;
      } else if (this.qualityTier === 'low') {
        pool.basicMat.map?.offset.set((elapsed * 0.03) % 1, (elapsed * 0.055) % 1);
      } else {
        pool.simpleMat.map?.offset.set((elapsed * 0.03) % 1, (elapsed * 0.055) % 1);
        pool.simpleMat.emissiveIntensity = 0.82 + Math.sin(elapsed * 2.4) * 0.16;
      }
    }

    // 2. Move hovering corrupted cobblestone platforms & compute frame deltas (distance culled!)
    for (const p of this.platforms) {
      const pDistSq =
        (p.baseX - playerPos.x) * (p.baseX - playerPos.x) +
        (p.baseZ - playerPos.z) * (p.baseZ - playerPos.z);
      if (pDistSq > cullDistSq) {
        p.group.visible = false;
        continue;
      }

      if (p.hiddenUntilMistRod) {
        if (this.mistRodEquipped && pDistSq < 22 * 22) {
          p.revealTimer = Math.max(p.revealTimer, 0.8);
        }
        if (p.revealTimer > 0) {
          p.revealTimer = Math.max(0, p.revealTimer - dt);
        }
        p.revealed = p.revealTimer > 0;
        p.group.visible = p.revealed;
        if (!p.revealed) continue;
      } else {
        p.group.visible = true;
      }

      const prevX = p.currX;
      const prevY = p.currY;
      const prevZ = p.currZ;

      const bob = Math.sin(elapsed * p.bobSpeed + p.phaseOffset) * p.bobAmp;
      const sway = Math.sin(elapsed * p.driftSpeed + p.phaseOffset * 0.8) * p.driftAmp;
      const nx = p.baseX + p.perpX * sway;
      const ny = p.baseY + bob;
      const nz = p.baseZ + p.perpZ * sway;

      p.currX = nx;
      p.currY = ny;
      p.currZ = nz;
      p.dx = nx - prevX;
      p.dy = ny - prevY;
      p.dz = nz - prevZ;

      p.group.position.set(nx, ny, nz);
      p.group.rotation.x = Math.sin(elapsed * 1.15 + p.phaseOffset) * p.tiltAmp;
      p.group.rotation.z = Math.cos(elapsed * 0.95 + p.phaseOffset) * p.tiltAmp;
      p.veinMat.emissiveIntensity = p.hiddenUntilMistRod
        ? 1.85 + Math.sin(elapsed * 5.0 + p.phaseOffset) * 0.45
        : 1.15 + Math.sin(elapsed * 3.1 + p.phaseOffset) * 0.35;
    }

    // 3. Ambient acid pool bubbles (budget-scaled per graphics preset)
    const maxActiveBubbles =
      this.qualityTier === 'low' ? 8 : this.qualityTier === 'medium' ? 16 : 28;
    let activeCount = 0;
    for (const b of this.bubbles) {
      if (!b.active) continue;
      activeCount++;
      b.life -= dt;
      if (b.life <= 0) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.isSplash) {
        b.vy -= 11.5 * dt;
      } else {
        b.vy *= Math.max(0.85, 1 - dt * 1.4);
      }
      const scale = Math.max(0.15, b.life / b.maxLife) * (b.isSplash ? 1.25 : 0.85);
      b.mesh.scale.setScalar(scale);
    }

    this.bubbleSpawnAccum += dt;
    const spawnInterval = this.qualityTier === 'low' ? 0.28 : 0.12;
    if (this.bubbleSpawnAccum >= spawnInterval && activeCount < maxActiveBubbles) {
      this.bubbleSpawnAccum = 0;
      for (const pool of this.pools) {
        if (!pool.mesh.visible) continue;
        const d = Math.hypot(pool.centerX - playerPos.x, pool.centerZ - playerPos.z);
        if (d > 58) continue;
        const free = this.bubbles.find((b) => !b.active);
        if (!free) break;
        const t = Math.random();
        const sx = pool.zone.startX + (pool.zone.endX - pool.zone.startX) * t;
        const sz = pool.zone.startZ + (pool.zone.endZ - pool.zone.startZ) * t;
        free.active = true;
        free.isSplash = false;
        free.maxLife = 0.55 + Math.random() * 0.55;
        free.life = free.maxLife;
        free.vx = (Math.random() - 0.5) * 0.45;
        free.vy = 1.2 + Math.random() * 1.1;
        free.vz = (Math.random() - 0.5) * 0.45;
        free.mesh.position.set(
          sx + (Math.random() - 0.5) * pool.zone.halfWidth * 1.35,
          pool.zone.acidSurfaceY + 0.08,
          sz + (Math.random() - 0.5) * pool.zone.halfWidth * 1.35,
        );
        free.mesh.visible = true;
        break;
      }
    }
  }

  public spawnSplash(x: number, y: number, z: number): void {
    const count = this.qualityTier === 'low' ? 6 : 12;
    let spawned = 0;
    for (const b of this.bubbles) {
      if (b.active && !b.isSplash) continue;
      if (b.active) continue;
      const ang = (spawned / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.2 + Math.random() * 2.8;
      b.active = true;
      b.isSplash = true;
      b.maxLife = 0.55 + Math.random() * 0.35;
      b.life = b.maxLife;
      b.vx = Math.cos(ang) * spd;
      b.vy = 4.2 + Math.random() * 2.6;
      b.vz = Math.sin(ang) * spd;
      b.mesh.position.set(x, y + 0.12, z);
      b.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  public findSupport(x: number, y: number, z: number, playerVy: number): AcidPlatformSupport | null {
    let best: AcidPlatformSupport | null = null;
    for (const p of this.platforms) {
      if (p.hiddenUntilMistRod && !p.revealed) continue;
      const rx = x - p.currX;
      const rz = z - p.currZ;
      if (Math.abs(rx) > 5 || Math.abs(rz) > 5) continue;

      const c = Math.cos(-p.rotY);
      const s = Math.sin(-p.rotY);
      const localX = rx * c - rz * s;
      const localZ = rx * s + rz * c;
      if (Math.abs(localX) > p.halfW + 0.42 || Math.abs(localZ) > p.halfD + 0.42) continue;

      const topY = p.currY + p.topOffset;
      if (y >= topY - 1.15 && y <= topY + 0.85 && playerVy <= 2.8) {
        if (!best || topY > best.topY) {
          best = {
            platformId: p.id,
            topY,
            dx: p.dx,
            dy: p.dy,
            dz: p.dz,
          };
        }
      }
    }
    return best;
  }

  public getPlatformById(id: string): AcidPlatformSupport | null {
    const p = this.platforms.find((entry) => entry.id === id);
    if (!p) return null;
    return {
      platformId: p.id,
      topY: p.currY + p.topOffset,
      dx: p.dx,
      dy: p.dy,
      dz: p.dz,
    };
  }

  public isSubmergedInAcid(x: number, y: number, z: number): AcidPoolZoneSpec | null {
    for (const pool of this.pools) {
      const zSpec = pool.zone;
      const abx = zSpec.endX - zSpec.startX;
      const abz = zSpec.endZ - zSpec.startZ;
      const lenSq = Math.max(1e-5, abx * abx + abz * abz);
      const t = Math.max(
        0,
        Math.min(1, ((x - zSpec.startX) * abx + (z - zSpec.startZ) * abz) / lenSq),
      );
      const px = zSpec.startX + abx * t;
      const pz = zSpec.startZ + abz * t;
      const dist = Math.hypot(x - px, z - pz);
      if (dist <= zSpec.halfWidth - 0.55 && y <= zSpec.acidSurfaceY + 0.25) {
        return zSpec;
      }
    }
    return null;
  }

  public isNearAcidZone(x: number, z: number, extraRadius = 16): boolean {
    for (const pool of this.pools) {
      const zSpec = pool.zone;
      const abx = zSpec.endX - zSpec.startX;
      const abz = zSpec.endZ - zSpec.startZ;
      const lenSq = Math.max(1e-5, abx * abx + abz * abz);
      const t = Math.max(
        0,
        Math.min(1, ((x - zSpec.startX) * abx + (z - zSpec.startZ) * abz) / lenSq),
      );
      const px = zSpec.startX + abx * t;
      const pz = zSpec.startZ + abz * t;
      if (Math.hypot(x - px, z - pz) <= zSpec.halfWidth + extraRadius) {
        return true;
      }
    }
    return false;
  }

  public dispose(): void {
    for (const pool of this.pools) {
      pool.mesh.geometry.dispose();
    }
    for (const geo of this.sharedGeometries) {
      geo.dispose();
    }
    for (const mat of this.sharedMaterials) {
      mat.dispose();
    }
    this.pools.length = 0;
    this.platforms.length = 0;
    this.bubbles.length = 0;
    this.root.clear();
  }
}
