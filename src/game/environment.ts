import * as THREE from 'three';
import type { TexturePack } from './textures';
import type { ActNumber, RegionId } from './types';

export interface CampfireRig {
  root: THREE.Group;
  flameGroup: THREE.Group;
  light: THREE.PointLight;
  phase: number;
}

export interface CelestialFaceRig {
  kind: 'moon' | 'sun';
  group: THREE.Group;
  pupilL: THREE.Mesh;
  pupilR: THREE.Mesh;
  lidL: THREE.Mesh;
  lidR: THREE.Mesh;
  browL: THREE.Object3D;
  browR: THREE.Object3D;
  mouthGroup: THREE.Group;
  lowerLip: THREE.Object3D;
  halo: THREE.Object3D;
  basePos: THREE.Vector3;
  blinkTimer: number;
  blinkDuration: number;
  expressionPhase: number;
}

export interface SkyboxRig {
  group: THREE.Group;
  skyDome: THREE.Mesh;
  starRing: THREE.Points;
  moonFace: CelestialFaceRig | null;
  sunFace: CelestialFaceRig | null;
  act: ActNumber;
}

// Smooth deterministic pseudo-noise for organic terrain without allocations
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x: number, z: number): number {
  return (
    smoothNoise2D(x, z) * 0.62 +
    smoothNoise2D(x * 2.13 + 7.4, z * 2.13 - 3.9) * 0.28 +
    smoothNoise2D(x * 4.3 - 11.2, z * 4.3 + 5.1) * 0.1
  );
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const INTERIOR_REGIONS = new Set<RegionId>([
  'rootbound_catacombs',
  'castle_hollow_kings',
  'forgotten_observatory',
  'dim_endless_cathedral',
]);

/**
 * Deterministic ground elevation at (x, z) for a given region.
 * Keeps key trails, plazas, bridges, and interior flagstones readable while
 * adding gentle organic ground swells indoors/outdoors and sculpted hills around the outer rim.
 */
export function getTerrainHeight(region: RegionId, x: number, z: number, playableRadius = 36): number {
  const dist = Math.hypot(x, z);

  // Interior architectural floors stay near flat inside playable area, rising stone outer walls beyond
  if (INTERIOR_REGIONS.has(region)) {
    const wear = (fbm2D(x * 0.14, z * 0.14) - 0.5) * 0.08;
    const outerRim = smoothstep(playableRadius + 1.5, playableRadius + 24, dist) * 5.2;
    return wear + outerRim;
  }

  // Mistveil Rivers: keep water level flat at y=0, banks/islands raised subtly outside river channel
  if (region === 'mistveil_rivers') {
    const channelMask = smoothstep(4.2, 10.5, Math.abs(z));
    const n = (fbm2D(x * 0.09, z * 0.09) - 0.45) * 0.65;
    const outerRim = smoothstep(playableRadius + 2, playableRadius + 26, dist) * 6.5;
    return Math.max(0, channelMask * (0.28 + Math.max(0, n))) + outerRim;
  }

  // Dream / Cosmic realms: gentle floating-swell ground, flatter inner arena
  if (
    region === 'moons_kingdom' ||
    region === 'sunken_heaven' ||
    region === 'the_eye_beyond' ||
    region === 'dim_upside_down'
  ) {
    const innerFlat = smoothstep(8, 22, dist);
    const swell = (fbm2D(x * 0.075, z * 0.075) - 0.5) * 0.72 * innerFlat;
    const rim = smoothstep(playableRadius + 2, playableRadius + 28, dist) * 4.8;
    return swell + rim;
  }

  // Compute trail/road flattening mask so north-south & east-west paths and village squares stay smooth
  const nsPath = 1 - smoothstep(2.4, 7.2, Math.abs(x));
  const ewPath = 1 - smoothstep(2.4, 7.2, Math.abs(z));
  const centerPlaza =
    region === 'hollowbrook_village' || region === 'hermit_watchtower'
      ? 1 - smoothstep(9.0, 17.5, dist)
      : 1 - smoothstep(4.5, 10.5, dist);
  const pathFlatten = Math.min(1, Math.max(nsPath, ewPath, centerPlaza));

  const baseNoise = fbm2D(x * 0.085, z * 0.085) - 0.48;
  const microNoise = (smoothNoise2D(x * 0.28 + 3.1, z * 0.28 - 4.7) - 0.5) * 0.22;

  let amp = 0.85;
  let outerHillHeight = 8.2;
  if (region === 'thornwatch_highlands') {
    amp = 1.45;
    outerHillHeight = 13.5;
  } else if (region === 'hollowbrook_village' || region === 'dim_forgotten_village') {
    amp = 0.52;
    outerHillHeight = 6.8;
  } else if (region === 'ashen_horizon') {
    amp = 1.15;
    outerHillHeight = 11.0;
  } else if (region === 'astral_grasslands') {
    amp = 1.05;
    outerHillHeight = 7.5;
  }

  const innerHeight = (baseNoise * amp + microNoise) * (1 - pathFlatten * 0.82);

  // Outer natural hills/cliffs rising beyond playable border so there is no flat horizon void
  const rimT = smoothstep(playableRadius - 1.0, playableRadius + 28, dist);
  const rimNoise = 0.65 + fbm2D(x * 0.06 + 19, z * 0.06 - 13) * 0.85;
  // Carve subtle valleys along the 4 cardinal road directions so biome exits look like real passes!
  const roadPassCut = 1 - Math.max(1 - smoothstep(3.5, 10.5, Math.abs(x)), 1 - smoothstep(3.5, 10.5, Math.abs(z))) * 0.55;
  const outerHeight = rimT * outerHillHeight * rimNoise * roadPassCut;

  return innerHeight + outerHeight;
}

interface TerrainPalette {
  base: THREE.Color;
  path: THREE.Color;
  mossOrAccent: THREE.Color;
  ridge: THREE.Color;
  roughness: number;
  metalness: number;
}

function getTerrainPalette(region: RegionId): TerrainPalette {
  switch (region) {
    case 'hollowbrook_village':
    case 'dim_forgotten_village':
      return {
        base: new THREE.Color(0x9a928a),
        path: new THREE.Color(0xc4ad8f),
        mossOrAccent: new THREE.Color(0x6e7c6e),
        ridge: new THREE.Color(0x5b586e),
        roughness: 0.9,
        metalness: 0.05,
      };
    case 'rootbound_catacombs':
      return {
        base: new THREE.Color(0x8884a0),
        path: new THREE.Color(0x9e97b8),
        mossOrAccent: new THREE.Color(0x526b6e),
        ridge: new THREE.Color(0x46415e),
        roughness: 0.92,
        metalness: 0.08,
      };
    case 'mistveil_rivers':
      return {
        base: new THREE.Color(0x82b4c9),
        path: new THREE.Color(0x90a4b8),
        mossOrAccent: new THREE.Color(0x5b8287),
        ridge: new THREE.Color(0x4c5870),
        roughness: 0.38,
        metalness: 0.34,
      };
    case 'thornwatch_highlands':
      return {
        base: new THREE.Color(0x8f99b8),
        path: new THREE.Color(0x7c7482),
        mossOrAccent: new THREE.Color(0xb8c6e0),
        ridge: new THREE.Color(0x5d617d),
        roughness: 0.86,
        metalness: 0.1,
      };
    case 'castle_hollow_kings':
    case 'dim_upside_down':
      return {
        base: new THREE.Color(0x9c92b8),
        path: new THREE.Color(0xb8aecf),
        mossOrAccent: new THREE.Color(0x695a85),
        ridge: new THREE.Color(0x4d4166),
        roughness: 0.72,
        metalness: 0.16,
      };
    case 'astral_grasslands':
      return {
        base: new THREE.Color(0x7f95c4),
        path: new THREE.Color(0x9c8fc9),
        mossOrAccent: new THREE.Color(0x58d4e8),
        ridge: new THREE.Color(0x4f4582),
        roughness: 0.82,
        metalness: 0.12,
      };
    case 'forgotten_observatory':
      return {
        base: new THREE.Color(0x8c87b0),
        path: new THREE.Color(0xb5a27d),
        mossOrAccent: new THREE.Color(0x637ea6),
        ridge: new THREE.Color(0x48446b),
        roughness: 0.76,
        metalness: 0.22,
      };
    case 'dim_endless_cathedral':
      return {
        base: new THREE.Color(0xa69cc4),
        path: new THREE.Color(0xc7b597),
        mossOrAccent: new THREE.Color(0x756b96),
        ridge: new THREE.Color(0x52486e),
        roughness: 0.74,
        metalness: 0.18,
      };
    case 'ashen_horizon':
      return {
        base: new THREE.Color(0x8a757c),
        path: new THREE.Color(0x786266),
        mossOrAccent: new THREE.Color(0xc96240),
        ridge: new THREE.Color(0x523f48),
        roughness: 0.92,
        metalness: 0.09,
      };
    case 'moons_kingdom':
      return {
        base: new THREE.Color(0x9ec0e0),
        path: new THREE.Color(0xc7dcf2),
        mossOrAccent: new THREE.Color(0x74d8f2),
        ridge: new THREE.Color(0x5c759e),
        roughness: 0.44,
        metalness: 0.26,
      };
    case 'sunken_heaven':
      return {
        base: new THREE.Color(0xb89669),
        path: new THREE.Color(0xd9b377),
        mossOrAccent: new THREE.Color(0xc96638),
        ridge: new THREE.Color(0x6e4f3b),
        roughness: 0.65,
        metalness: 0.28,
      };
    case 'the_eye_beyond':
      return {
        base: new THREE.Color(0x87689c),
        path: new THREE.Color(0xa87ca8),
        mossOrAccent: new THREE.Color(0xb84664),
        ridge: new THREE.Color(0x473059),
        roughness: 0.76,
        metalness: 0.2,
      };
    default:
      // Whispering Woods & Hermit Watchtower
      return {
        base: new THREE.Color(0x7d8a9c),
        path: new THREE.Color(0xa89b88),
        mossOrAccent: new THREE.Color(0x5b9e96),
        ridge: new THREE.Color(0x4e4a6b),
        roughness: 0.92,
        metalness: 0.05,
      };
  }
}

/**
 * Builds an organic undulating PS1-textured terrain mesh with multi-tone vertex-color blending
 * (cobble paths, mossy hollows, craggy ridges) completely eliminating uniform repeating grids.
 */
export function createOrganicTerrain(
  region: RegionId,
  textures: TexturePack,
  playableRadius: number,
): THREE.Mesh {
  const floorTex =
    region === 'hollowbrook_village' || region === 'dim_forgotten_village'
      ? textures.villageGround
      : region === 'rootbound_catacombs'
        ? textures.catacombFloor
        : region === 'mistveil_rivers'
          ? textures.riverWater
          : region === 'thornwatch_highlands'
            ? textures.highlandSnow
            : region === 'castle_hollow_kings' || region === 'dim_upside_down'
              ? textures.castleMarble
              : region === 'astral_grasslands'
                ? textures.astralGrass
                : region === 'forgotten_observatory'
                  ? textures.observatoryFloor
                  : region === 'dim_endless_cathedral'
                    ? textures.cathedralTile
                    : region === 'ashen_horizon'
                      ? textures.ashenGround
                      : region === 'moons_kingdom'
                        ? textures.lunarSilver
                        : region === 'sunken_heaven'
                          ? textures.solarGold
                          : region === 'the_eye_beyond'
                            ? textures.voidEyeFloor
                            : textures.forestGround;

  const size = 188;
  const segs = 68;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const pal = getTerrainPalette(region);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = getTerrainHeight(region, vx, vz, playableRadius);
    pos.setY(i, vy);

    // Organic vertex color blending: path, moss/accent patches, and outer hills
    const dist = Math.hypot(vx, vz);
    const nsPath = 1 - smoothstep(2.1, 6.0, Math.abs(vx + Math.sin(vz * 0.14) * 1.4));
    const ewPath = 1 - smoothstep(2.1, 6.0, Math.abs(vz + Math.cos(vx * 0.14) * 1.2));
    const plaza =
      region === 'hollowbrook_village' || region === 'hermit_watchtower'
        ? (1 - smoothstep(7.5, 14.5, dist)) * 0.72
        : 0;
    const pathWeight = Math.min(1, Math.max(nsPath * 0.85, ewPath * 0.7, plaza));

    const patchNoise = fbm2D(vx * 0.12 + 5.2, vz * 0.12 - 8.4);
    const mossWeight = smoothstep(0.46, 0.76, patchNoise) * (1 - pathWeight * 0.8);
    const ridgeWeight = smoothstep(1.2, 6.2, vy);

    tmpColor.copy(pal.base);
    tmpColor.lerp(pal.mossOrAccent, mossWeight * 0.65);
    tmpColor.lerp(pal.path, pathWeight * 0.72);
    tmpColor.lerp(pal.ridge, ridgeWeight * 0.78);

    // Subtle organic tonal variation to break up any texture repetition
    const grit = 0.92 + smoothNoise2D(vx * 0.35, vz * 0.35) * 0.16;
    colors[i * 3] = Math.min(1, tmpColor.r * grit);
    colors[i * 3 + 1] = Math.min(1, tmpColor.g * grit);
    colors[i * 3 + 2] = Math.min(1, tmpColor.b * grit);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: floorTex,
    vertexColors: true,
    roughness: pal.roughness,
    metalness: pal.metalness,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

// =========================================================================
// GRIDD AESTHETIC SKYBOX WITH SURREAL WATCHING MOON & SUN FACES
// =========================================================================

function buildSurrealMoonFace(act: ActNumber): CelestialFaceRig {
  const group = new THREE.Group();
  // Scaled proportionally for the massive ~540u skybox horizon so it looms grandly over mountains
  const radius = act === 1 ? 34 : act === 2 ? 39 : act === 3 ? 45 : 51;

  // Smooth sculpted surreal lunar disc + soft volumetric moonlight glow
  const lunarMat = new THREE.MeshStandardMaterial({
    color: act >= 3 ? 0xc2d4f8 : 0xdbe8ff,
    emissive: act >= 3 ? 0x45589c : 0x3b538f,
    emissiveIntensity: act >= 3 ? 1.28 : 1.02,
    roughness: 0.58,
    metalness: 0.08,
    flatShading: false,
    fog: false,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x99aee0,
    emissive: 0x33467d,
    emissiveIntensity: 0.72,
    roughness: 0.62,
    flatShading: false,
    fog: false,
  });
  const cheekShadeMat = new THREE.MeshStandardMaterial({
    color: 0x7689bd,
    emissive: 0x222f5c,
    emissiveIntensity: 0.55,
    roughness: 0.74,
    flatShading: false,
    fog: false,
  });
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x050412, fog: false });
  const irisMat = new THREE.MeshBasicMaterial({
    color: act >= 4 ? 0xff708a : act === 3 ? 0xb18cff : 0x6ef6ff,
    fog: false,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x030208, fog: false });
  const tearMat = new THREE.MeshBasicMaterial({
    color: act >= 3 ? 0xe64560 : 0x5beeff,
    transparent: true,
    opacity: 0.78,
    fog: false,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff, fog: false });

  // Soft volumetric atmospheric halo behind the Moon (smooth GLSL radial falloff, zero pixelation)
  const moonAuraMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(act >= 4 ? 0xd94874 : 0x5cd6ff) },
      uCoreColor: { value: new THREE.Color(0xcce8ff) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float glow = exp(-d * d * 4.2) * 0.72 + smoothstep(1.0, 0.25, d) * 0.24;
        vec3 col = mix(uColor, uCoreColor, smoothstep(0.65, 0.0, d));
        gl_FragColor = vec4(col, clamp(glow, 0.0, 0.85) * smoothstep(1.0, 0.85, d));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const moonAura = new THREE.Mesh(new THREE.PlaneGeometry(radius * 5.2, radius * 5.2), moonAuraMat);
  moonAura.position.z = -radius * 0.35;
  group.add(moonAura);

  // Smooth high-segment watching lunar visage
  const disc = new THREE.Mesh(new THREE.SphereGeometry(radius, 36, 26), lunarMat);
  disc.scale.set(1, 1.05, 0.44);
  group.add(disc);

  // Carved lunar facial relief: high hollow cheekbones, chin ridge, and forehead crescent crest
  const cheekL = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.24, 16, 12), rimMat);
  cheekL.scale.set(1.15, 0.68, 0.42);
  cheekL.position.set(-radius * 0.44, -radius * 0.08, radius * 0.34);
  const cheekR = cheekL.clone();
  cheekR.position.x = radius * 0.44;

  const hollowL = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.16, 12, 10), cheekShadeMat);
  hollowL.scale.set(1.1, 0.85, 0.28);
  hollowL.position.set(-radius * 0.46, -radius * 0.26, radius * 0.32);
  const hollowR = hollowL.clone();
  hollowR.position.x = radius * 0.46;

  const chin = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.2, 14, 10), rimMat);
  chin.scale.set(1.25, 0.65, 0.45);
  chin.position.set(0, -radius * 0.66, radius * 0.33);

  const foreheadCrest = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.16, radius * 0.025, 8, 24, Math.PI * 1.25),
    tearMat,
  );
  foreheadCrest.position.set(0, radius * 0.56, radius * 0.39);
  foreheadCrest.rotation.z = Math.PI * 0.88;

  // Sculpted Roman-carved nose bridge + lower tip
  const nose = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.13, radius * 0.56, 12), rimMat);
  nose.position.set(0, 0.03 * radius, radius * 0.48);
  nose.rotation.x = 0.14;
  const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.055, radius * 0.28, 6, 10), rimMat);
  noseBridge.position.set(0, radius * 0.18, radius * 0.44);
  group.add(cheekL, cheekR, hollowL, hollowR, chin, foreheadCrest, nose, noseBridge);

  // Articulated expressive eyebrows (pivot cleanly for shifting sorrowful / eerie grin moods)
  const eyeOffsetX = radius * 0.34;
  const eyeY = radius * 0.14;
  const eyeZ = radius * 0.42;

  const browL = new THREE.Group();
  browL.position.set(-eyeOffsetX, eyeY + radius * 0.24, eyeZ + radius * 0.03);
  const browMeshL = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.055, radius * 0.34, 6, 10), rimMat);
  browMeshL.rotation.z = Math.PI / 2;
  browL.add(browMeshL);

  const browR = new THREE.Group();
  browR.position.set(eyeOffsetX, eyeY + radius * 0.24, eyeZ + radius * 0.03);
  const browMeshR = browMeshL.clone();
  browR.add(browMeshR);
  group.add(browL, browR);

  // Sunken hollow eye sockets + luminous irises + live tracking pupils + pinpoint highlight
  const socketL = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.21, 24), socketMat);
  socketL.scale.set(1.12, 0.88, 1);
  socketL.position.set(-eyeOffsetX, eyeY, eyeZ);
  const socketR = socketL.clone();
  socketR.position.x = eyeOffsetX;

  const irisL = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.125, 24), irisMat);
  irisL.position.set(-eyeOffsetX, eyeY, eyeZ + radius * 0.015);
  const irisR = irisL.clone();
  irisR.position.x = eyeOffsetX;

  const pupilL = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.068, 18), pupilMat);
  pupilL.position.set(-eyeOffsetX, eyeY, eyeZ + radius * 0.03);
  const glintL = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.022, 10), glintMat);
  glintL.position.set(radius * 0.024, radius * 0.026, radius * 0.008);
  pupilL.add(glintL);

  const pupilR = pupilL.clone();
  pupilR.position.x = eyeOffsetX;

  // Heavy lunar eyelids (used for eerie slow blinks & half-lidded dreaming gaze)
  const lidGeo = new THREE.PlaneGeometry(radius * 0.5, radius * 0.44);
  const lidL = new THREE.Mesh(lidGeo, lunarMat);
  lidL.position.set(-eyeOffsetX, eyeY + radius * 0.22, eyeZ + radius * 0.05);
  lidL.scale.y = 0.12;
  const lidR = lidL.clone();
  lidR.position.x = eyeOffsetX;

  // Luminous weeping crescent tear marks beneath both eyes
  const tearL = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.04, radius * 0.34, 8), tearMat);
  tearL.position.set(-eyeOffsetX * 0.92, eyeY - radius * 0.32, eyeZ + radius * 0.02);
  tearL.rotation.z = Math.PI + 0.14;
  const tearR = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.036, radius * 0.28, 8), tearMat);
  tearR.position.set(eyeOffsetX * 0.92, eyeY - radius * 0.3, eyeZ + radius * 0.02);
  tearR.rotation.z = Math.PI - 0.14;

  group.add(socketL, socketR, irisL, irisR, pupilL, pupilR, lidL, lidR, tearL, tearR);

  // Expressive sculpted crescent mouth (shifts between sorrowful sigh and unsettling dreamlike grin)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -radius * 0.36, eyeZ + radius * 0.02);
  const mouthCavity = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.26, 20), socketMat);
  mouthCavity.scale.set(1.25, 0.36, 1);
  const upperLip = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.26, radius * 0.038, 10, 24, Math.PI),
    rimMat,
  );
  upperLip.position.y = -radius * 0.02;
  const lowerLip = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.24, radius * 0.034, 10, 24, Math.PI),
    rimMat,
  );
  lowerLip.rotation.z = Math.PI;
  lowerLip.position.y = radius * 0.02;
  // Subtle eerie carved smile glint inside the mouth cavity
  const teethGlint = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.34, radius * 0.045), glintMat);
  teethGlint.position.set(0, 0.01 * radius, radius * 0.012);
  mouthGroup.add(mouthCavity, upperLip, lowerLip, teethGlint);
  group.add(mouthGroup);

  // Escalating lunar corruption fractures
  if (act >= 2) {
    const crack1 = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.045, radius * 0.85, radius * 0.06), tearMat);
    crack1.position.set(-eyeOffsetX * 0.88, -radius * 0.12, eyeZ + radius * 0.03);
    crack1.rotation.z = -0.18;
    group.add(crack1);
  }
  if (act >= 3) {
    const crack2 = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.05, radius * 1.1, radius * 0.06), tearMat);
    crack2.position.set(eyeOffsetX * 0.92, -radius * 0.04, eyeZ + radius * 0.035);
    crack2.rotation.z = 0.22;
    group.add(crack2);
  }

  // Smooth luminous celestial halo rings
  const halo = new THREE.Group();
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.34, radius * 0.028, 12, 48),
    new THREE.MeshBasicMaterial({
      color: act >= 4 ? 0xd94874 : 0x62d4ff,
      transparent: true,
      opacity: 0.48,
      fog: false,
    }),
  );
  halo.add(haloRing);
  const outerArc = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.62, radius * 0.018, 10, 40, Math.PI * 1.25),
    new THREE.MeshBasicMaterial({
      color: 0xa2b6ff,
      transparent: true,
      opacity: 0.34,
      fog: false,
    }),
  );
  halo.add(outerArc);
  group.add(halo);
  group.traverse((obj) => {
    obj.frustumCulled = false;
  });

  return {
    kind: 'moon',
    group,
    pupilL,
    pupilR,
    lidL,
    lidR,
    browL,
    browR,
    mouthGroup,
    lowerLip,
    halo,
    basePos: new THREE.Vector3(),
    blinkTimer: 4.5 + Math.random() * 5.0,
    blinkDuration: 0,
    expressionPhase: 0,
  };
}

function buildSurrealSunFace(act: ActNumber): CelestialFaceRig {
  const group = new THREE.Group();
  // Scaled proportionally for the massive ~540u skybox horizon
  const radius = act === 1 ? 28 : act === 2 ? 33 : act === 3 ? 39 : 45;

  const sunMat = new THREE.MeshStandardMaterial({
    color: act >= 4 ? 0xeb6234 : 0xf5ad49,
    emissive: act >= 4 ? 0xc2261d : 0xd96821,
    emissiveIntensity: act >= 4 ? 1.62 : 1.32,
    roughness: 0.46,
    flatShading: false,
    fog: false,
  });
  const gildedMaskMat = new THREE.MeshStandardMaterial({
    color: 0xe8b554,
    emissive: 0x824014,
    emissiveIntensity: 0.78,
    roughness: 0.34,
    metalness: 0.62,
    flatShading: false,
    fog: false,
  });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x14040a, fog: false });
  const blazingIrisMat = new THREE.MeshBasicMaterial({ color: 0xfff099, fog: false });
  const emberGlowMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f, fog: false });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a0308, fog: false });

  // Volumetric radiant solar corona halo behind the Sun face
  const sunAuraMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(act >= 4 ? 0xff3b24 : 0xff8a2b) },
      uCoreColor: { value: new THREE.Color(0xffe08a) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float d = length(p) * 2.0;
        float ang = atan(p.y, p.x);
        float rays = 0.84 + 0.16 * sin(ang * 12.0);
        float glow = (exp(-d * d * 3.6) * 0.78 + smoothstep(1.0, 0.2, d) * 0.28) * rays;
        vec3 col = mix(uColor, uCoreColor, smoothstep(0.6, 0.0, d));
        gl_FragColor = vec4(col, clamp(glow, 0.0, 0.88) * smoothstep(1.0, 0.84, d));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const sunAura = new THREE.Mesh(new THREE.PlaneGeometry(radius * 5.6, radius * 5.6), sunAuraMat);
  sunAura.position.z = -radius * 0.36;
  group.add(sunAura);

  const core = new THREE.Mesh(new THREE.SphereGeometry(radius, 36, 26), sunMat);
  core.scale.set(1, 1, 0.44);
  group.add(core);

  // Carved gilded solar facial mask plates (angular cheekbones, sun-crown forehead emblem, sculpted nose)
  const cheekPlateL = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.38, radius * 0.24, radius * 0.16), gildedMaskMat);
  cheekPlateL.position.set(-radius * 0.44, -radius * 0.1, radius * 0.38);
  cheekPlateL.rotation.z = 0.22;
  const cheekPlateR = cheekPlateL.clone();
  cheekPlateR.position.x = radius * 0.44;
  cheekPlateR.rotation.z = -0.22;

  const thirdEyeCrest = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.12, 0), emberGlowMat);
  thirdEyeCrest.scale.set(0.68, 1.35, 0.45);
  thirdEyeCrest.position.set(0, radius * 0.54, radius * 0.44);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.14, radius * 0.54, 8), gildedMaskMat);
  nose.position.set(0, 0.04 * radius, radius * 0.47);
  group.add(cheekPlateL, cheekPlateR, thirdEyeCrest, nose);

  // Articulated fierce solar brows (angle between stern judgment and manic blazing grin)
  const ex = radius * 0.34;
  const ey = radius * 0.14;
  const ez = radius * 0.43;

  const browL = new THREE.Group();
  browL.position.set(-ex, ey + radius * 0.24, ez + radius * 0.04);
  const browMeshL = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.44, radius * 0.095, radius * 0.12), gildedMaskMat);
  browL.add(browMeshL);

  const browR = new THREE.Group();
  browR.position.set(ex, ey + radius * 0.24, ez + radius * 0.04);
  const browMeshR = browMeshL.clone();
  browR.add(browMeshR);
  group.add(browL, browR);

  // Piercing solar eyes (wide fiery sockets + vertical slit pupils)
  const sockL = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.22, 24), voidMat);
  sockL.scale.set(1.16, 0.84, 1);
  sockL.position.set(-ex, ey, ez);
  const sockR = sockL.clone();
  sockR.position.x = ex;

  const irisL = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.135, 24), blazingIrisMat);
  irisL.position.set(-ex, ey, ez + radius * 0.015);
  const irisR = irisL.clone();
  irisR.position.x = ex;

  const pupilL = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.068, radius * 0.22), pupilMat);
  pupilL.position.set(-ex, ey, ez + radius * 0.032);
  const pupilR = pupilL.clone();
  pupilR.position.x = ex;

  const lidL = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.52, radius * 0.44), sunMat);
  lidL.position.set(-ex, ey + radius * 0.23, ez + radius * 0.052);
  lidL.scale.y = 0.08;
  const lidR = lidL.clone();
  lidR.position.x = ex;

  group.add(sockL, sockR, irisL, irisR, pupilL, pupilR, lidL, lidR);

  // Expressive carved solar grimace / furnace grin mouth with glowing golden teeth bars
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -radius * 0.34, ez + radius * 0.025);
  const mouthVoid = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.54, radius * 0.19, radius * 0.06), voidMat);
  const mouthGlow = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.48, radius * 0.12), emberGlowMat);
  mouthGlow.position.z = radius * 0.035;
  const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.58, radius * 0.065, radius * 0.09), gildedMaskMat);
  lowerLip.position.set(0, -radius * 0.11, radius * 0.03);
  const upperBar = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.58, radius * 0.065, radius * 0.09), gildedMaskMat);
  upperBar.position.set(0, radius * 0.11, radius * 0.03);
  mouthGroup.add(mouthVoid, mouthGlow, lowerLip, upperBar);
  for (let i = -2; i <= 2; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.04, radius * 0.18, radius * 0.07), gildedMaskMat);
    tooth.position.set(i * radius * 0.1, 0, radius * 0.042);
    mouthGroup.add(tooth);
  }
  group.add(mouthGroup);

  // Smooth rotating spiked solar corona halo
  const halo = new THREE.Group();
  const rayMat = new THREE.MeshBasicMaterial({
    color: act >= 4 ? 0xff5a2e : 0xffb84d,
    transparent: true,
    opacity: 0.82,
    fog: false,
  });
  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * Math.PI * 2;
    const isLong = i % 2 === 0;
    const ray = new THREE.Mesh(
      new THREE.ConeGeometry(radius * (isLong ? 0.15 : 0.1), radius * (isLong ? 0.96 : 0.58), 8),
      rayMat,
    );
    const rDist = radius * (isLong ? 1.32 : 1.18);
    ray.position.set(Math.cos(a) * rDist, Math.sin(a) * rDist, 0);
    ray.rotation.z = a - Math.PI / 2;
    halo.add(ray);
  }
  const coronaRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 1.18, radius * 0.034, 12, 48),
    new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.54, fog: false }),
  );
  halo.add(coronaRing);
  group.add(halo);
  group.traverse((obj) => {
    obj.frustumCulled = false;
  });

  return {
    kind: 'sun',
    group,
    pupilL,
    pupilR,
    lidL,
    lidR,
    browL,
    browR,
    mouthGroup,
    lowerLip,
    halo,
    basePos: new THREE.Vector3(),
    blinkTimer: 6.2 + Math.random() * 6.0,
    blinkDuration: 0,
    expressionPhase: Math.PI * 0.65,
  };
}

export function createGriddSkybox(region: RegionId, act: ActNumber, _textures: TexturePack): SkyboxRig {
  const group = new THREE.Group();

  // Smooth Anti-Aliased Procedural Gridd Sky Dome Shader (Zero pixelation — midnight indigo, violet nebula clouds & twinkling stars!)
  const zenithHex =
    region === 'ashen_horizon'
      ? 0x0d0410
      : region === 'sunken_heaven'
        ? 0x16090e
        : region === 'moons_kingdom'
          ? 0x05091d
          : 0x040516;
  const midHex =
    region === 'ashen_horizon'
      ? 0x2b1024
      : region === 'sunken_heaven'
        ? 0x3b1819
        : region === 'astral_grasslands' || region === 'forgotten_observatory'
          ? 0x1e1348
          : 0x14123a;
  const horizonHex =
    region === 'ashen_horizon'
      ? 0x451b26
      : region === 'sunken_heaven'
        ? 0x5c2c1c
        : region === 'mistveil_rivers'
          ? 0x142c44
          : 0x201d4d;
  const nebulaAHex = act >= 4 ? 0xb5345d : 0x5c36b5;
  const nebulaBHex = region === 'sunken_heaven' ? 0xe07b38 : 0x24a8d9;

  const skyShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(zenithHex) },
      uMid: { value: new THREE.Color(midHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uNebulaA: { value: new THREE.Color(nebulaAHex) },
      uNebulaB: { value: new THREE.Color(nebulaBHex) },
      uMilkyWay: { value: 0.25 },
      uDetail: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uNebulaA;
      uniform vec3 uNebulaB;
      uniform float uMilkyWay;
      uniform float uDetail;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
        float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
        float nx00 = mix(n000, n100, f.x);
        float nx10 = mix(n010, n110, f.x);
        float nx01 = mix(n001, n101, f.x);
        float nx11 = mix(n011, n111, f.x);
        return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.05 + vec3(1.7, -1.2, 2.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, 0.0, 1.0);

        // Smooth midnight-indigo -> twilight violet -> mystical horizon gradient
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.34, elev));
        col = mix(col, uZenith, smoothstep(0.28, 0.88, elev));

        // Drifting cosmic nebula clouds & luminous dreamlike aurora bands (skipped on Low preset)
        if (uDetail > 0.5) {
          vec3 driftA = dir * 2.8 + vec3(uTime * 0.012, uTime * 0.004, -uTime * 0.009);
          vec3 driftB = dir * 4.4 + vec3(-uTime * 0.016, 0.5, uTime * 0.011);
          float cloudA = fbm3(driftA);
          float cloudB = fbm3(driftB);
          float bandMask = smoothstep(0.04, 0.45, elev) * (1.0 - smoothstep(0.75, 0.99, elev));
          float ribbon = smoothstep(0.46, 0.78, cloudA * 0.65 + cloudB * 0.45) * bandMask;
          float cyanWisp = smoothstep(0.58, 0.86, cloudB) * smoothstep(0.1, 0.65, elev) * 0.55;

          col += uNebulaA * ribbon * 0.52;
          col += uNebulaB * cyanWisp * 0.46;

          // Galactic Milky Way Arc (indigo, violet & magenta cosmic band overhead)
          if (uMilkyWay > 0.01) {
            float tiltPlane = abs(dot(dir, normalize(vec3(0.46, 0.58, -0.67))));
            float mwBand = exp(-tiltPlane * tiltPlane * 16.0) * smoothstep(0.05, 0.32, elev);
            float mwDust = fbm3(dir * 6.5 + vec3(uTime * 0.006, 1.4, -uTime * 0.004));
            vec3 indigoCore = vec3(0.19, 0.16, 0.56);
            vec3 violetBand = vec3(0.48, 0.20, 0.72);
            vec3 magentaMist = vec3(0.78, 0.22, 0.62);
            vec3 mwColor = mix(indigoCore, violetBand, smoothstep(0.32, 0.62, mwDust));
            mwColor = mix(mwColor, magentaMist, smoothstep(0.55, 0.85, cloudB));
            col += mwColor * mwBand * (0.48 + mwDust * 0.75) * uMilkyWay;
          }
        }

        // Subtle atmospheric horizon glow veil
        float horizonGlow = exp(-elev * 9.5) * 0.22;
        col += mix(uHorizon, uNebulaA, 0.35) * horizonGlow;

        // Crisp twinkling high-altitude procedural stars (smooth circular falloff)
        vec3 starCell = dir * 135.0;
        vec3 cellId = floor(starCell);
        vec3 cellF = fract(starCell) - 0.5;
        float rnd = hash31(cellId);
        if (rnd > (0.968 - uMilkyWay * 0.018) && elev > 0.08) {
          float dist = length(cellF);
          float twinkle = 0.62 + 0.38 * sin(uTime * (2.2 + fract(rnd * 97.0) * 3.5) + rnd * 60.0);
          float star = smoothstep(0.26, 0.03, dist) * twinkle * smoothstep(0.08, 0.28, elev);
          vec3 starCol = mix(vec3(0.78, 0.88, 1.0), vec3(0.92, 0.68, 1.0), fract(rnd * 31.0));
          col += starCol * star * 0.98;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });

  // Massively expanded sky dome (1150u radius) so distant mountains & far horizons NEVER clip
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1150, 48, 32), skyShaderMat);
  skyDome.renderOrder = -20;
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // Soft glowing anti-aliased parallax starfield (scaled far beyond all terrain chunks)
  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  const starSize = new Float32Array(starCount);
  const starPhase = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const theta = hash2(i, 17) * Math.PI * 2;
    const phi = 0.08 + hash2(i, 43) * 0.46 * Math.PI;
    const r = 860 + hash2(i, 91) * 110;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 40;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    starSize[i] = 2.8 + hash2(i, 61) * 4.8;
    starPhase[i] = hash2(i, 29) * Math.PI * 2;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));

  const starShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(act >= 4 ? 0xffd5c2 : 0xd8f0ff) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.55 + 0.45 * sin(uTime * 1.9 + aPhase);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (960.0 / max(24.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 7.0);
        float halo = smoothstep(1.0, 0.0, d) * 0.35;
        gl_FragColor = vec4(uColor, (core + halo) * vTwinkle);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

  const starRing = new THREE.Points(starGeo, starShaderMat);
  starRing.renderOrder = -18;
  starRing.frustumCulled = false;
  group.add(starRing);

  // Far-horizon atmospheric mountain silhouette ring (760u radius, well behind real continent peaks)
  const horizonGeo = new THREE.CylinderGeometry(740, 790, 128, 72, 1, true);
  const hPos = horizonGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hPos.count; i++) {
    const y = hPos.getY(i);
    if (y > 0) {
      const ang = Math.atan2(hPos.getZ(i), hPos.getX(i));
      const jagged =
        Math.sin(ang * 7) * 28.0 +
        Math.cos(ang * 13 + 1.2) * 19.5 +
        Math.sin(ang * 23 - 0.8) * 10.5;
      hPos.setY(i, y + jagged);
    }
  }
  horizonGeo.computeVertexNormals();
  const horizonBand = new THREE.Mesh(
    horizonGeo,
    new THREE.MeshBasicMaterial({
      color: 0x0b0d22,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.72,
      fog: false,
      depthWrite: false,
    }),
  );
  horizonBand.position.y = 14;
  horizonBand.renderOrder = -16;
  horizonBand.frustumCulled = false;
  group.add(horizonBand);

  // Sculpted Giant Watching Moon Face AND Corrupted Sun Face looming far overhead!
  const moonFace = buildSurrealMoonFace(act);
  moonFace.basePos.set(-195, 275, -510);
  moonFace.group.position.copy(moonFace.basePos);
  moonFace.group.lookAt(0, 8, 0);
  group.add(moonFace.group);

  const sunFace = buildSurrealSunFace(act);
  sunFace.basePos.set(228, 242, -525);
  sunFace.group.position.copy(sunFace.basePos);
  sunFace.group.lookAt(0, 8, 0);
  group.add(sunFace.group);

  return { group, skyDome, starRing, moonFace, sunFace, act };
}

function animateCelestialFace(
  face: CelestialFaceRig,
  dt: number,
  elapsed: number,
  playerPos: THREE.Vector3,
  offsetSign: number,
): void {
  // Subtle surreal breathing float
  face.group.position.y = face.basePos.y + Math.sin(elapsed * 0.42 + offsetSign) * 4.2;
  face.halo.rotation.z += dt * (0.14 * offsetSign);

  // Expressive shifting gaze & mood wave (slow dreamlike transition between melancholy/stern & eerie grin)
  const moodWave = Math.sin(elapsed * 0.24 + face.expressionPhase);
  const microSquint = Math.sin(elapsed * 0.71 + offsetSign * 2.1) * 0.5 + 0.5;

  // Tracking pupil gaze following the Wanderer across the continent
  const gx = THREE.MathUtils.clamp(playerPos.x * 0.012 - face.basePos.x * 0.004, -1.8, 1.8);
  const gy = THREE.MathUtils.clamp(-0.55 + Math.sin(elapsed * 0.55 + offsetSign) * 0.35, -1.25, 1.25);
  if (face.pupilL.userData.baseX === undefined) {
    face.pupilL.userData.baseX = face.pupilL.position.x;
    face.pupilL.userData.baseY = face.pupilL.position.y;
    face.pupilR.userData.baseX = face.pupilR.position.x;
    face.pupilR.userData.baseY = face.pupilR.position.y;
    face.lowerLip.userData.baseY = face.lowerLip.position.y;
  }
  face.pupilL.position.x = (face.pupilL.userData.baseX as number) + gx;
  face.pupilL.position.y = (face.pupilL.userData.baseY as number) + gy;
  face.pupilR.position.x = (face.pupilR.userData.baseX as number) + gx;
  face.pupilR.position.y = (face.pupilR.userData.baseY as number) + gy;

  // Articulated eyebrow & mouth expressions
  if (face.kind === 'moon') {
    // Moon alternates between weeping sorrow (inner brows up) and unsettling calm amusement
    const browTilt = 0.24 * moodWave + 0.08;
    face.browL.rotation.z = browTilt;
    face.browR.rotation.z = -browTilt;
    // Mouth subtly shifts between downturned sigh and eerie wide crescent smile
    face.mouthGroup.scale.x = 1.0 + Math.max(0, moodWave) * 0.22;
    face.mouthGroup.scale.y = 0.85 + Math.abs(moodWave) * 0.42;
    face.mouthGroup.rotation.z = Math.sin(elapsed * 0.31) * 0.04;
    face.lowerLip.position.y = (face.lowerLip.userData.baseY as number) - moodWave * 0.9;
  } else {
    // Sun alternates between furrowed burning wrath and wide manic solar grimace
    const browFury = -0.34 + moodWave * 0.16;
    face.browL.rotation.z = browFury;
    face.browR.rotation.z = -browFury;
    // Solar slit pupils dilate slightly on anger pulses
    const pupilStretch = 0.85 + microSquint * 0.32;
    face.pupilL.scale.x = pupilStretch;
    face.pupilR.scale.x = pupilStretch;
    face.mouthGroup.scale.y = 0.9 + (moodWave * 0.5 + 0.5) * 0.45;
    face.mouthGroup.scale.x = 1.0 + Math.max(0, moodWave) * 0.14;
  }

  // Rare eerie slow blink + subtle brooding half-lid squint
  const baseLid = face.kind === 'moon' ? 0.12 + (1 - moodWave) * 0.08 : 0.08 + microSquint * 0.1;
  if (face.blinkDuration > 0) {
    face.blinkDuration = Math.max(0, face.blinkDuration - dt);
    const phase = Math.sin((1 - face.blinkDuration / 0.48) * Math.PI);
    const lidScale = baseLid + phase * 1.05;
    face.lidL.scale.y = lidScale;
    face.lidR.scale.y = lidScale;
  } else {
    face.lidL.scale.y = baseLid;
    face.lidR.scale.y = baseLid;
    face.blinkTimer -= dt;
    if (face.blinkTimer <= 0) {
      face.blinkDuration = 0.48;
      face.blinkTimer = 6.2 + Math.random() * 7.8;
    }
  }
}

export function setSkyboxMood(
  skybox: SkyboxRig | undefined,
  mood: 'default' | 'long_stretch' | 'volcano' | 'moonlit_halls',
  dt: number,
): void {
  if (!skybox) return;
  const mat = skybox.skyDome.material as THREE.ShaderMaterial;
  const u = mat.uniforms;
  if (!u?.uZenith) return;

  const rate = Math.min(1, dt * 1.4);
  if (mood === 'long_stretch') {
    (u.uZenith.value as THREE.Color).lerp(new THREE.Color(0x06041b), rate);
    (u.uMid.value as THREE.Color).lerp(new THREE.Color(0x21114d), rate);
    (u.uHorizon.value as THREE.Color).lerp(new THREE.Color(0x361857), rate);
    (u.uNebulaA.value as THREE.Color).lerp(new THREE.Color(0xb8339e), rate);
    (u.uNebulaB.value as THREE.Color).lerp(new THREE.Color(0x4f46e5), rate);
    if (u.uMilkyWay) u.uMilkyWay.value = THREE.MathUtils.lerp(u.uMilkyWay.value, 1.35, rate);
  } else if (mood === 'volcano') {
    (u.uZenith.value as THREE.Color).lerp(new THREE.Color(0x14040a), rate);
    (u.uMid.value as THREE.Color).lerp(new THREE.Color(0x360c14), rate);
    (u.uHorizon.value as THREE.Color).lerp(new THREE.Color(0x5c1d10), rate);
    (u.uNebulaA.value as THREE.Color).lerp(new THREE.Color(0xe6452e), rate);
    (u.uNebulaB.value as THREE.Color).lerp(new THREE.Color(0x8a2be2), rate);
    if (u.uMilkyWay) u.uMilkyWay.value = THREE.MathUtils.lerp(u.uMilkyWay.value, 0.35, rate);
  } else if (mood === 'moonlit_halls') {
    (u.uZenith.value as THREE.Color).lerp(new THREE.Color(0x04071d), rate);
    (u.uMid.value as THREE.Color).lerp(new THREE.Color(0x131d47), rate);
    (u.uHorizon.value as THREE.Color).lerp(new THREE.Color(0x1b2c63), rate);
    (u.uNebulaA.value as THREE.Color).lerp(new THREE.Color(0x5c4be8), rate);
    (u.uNebulaB.value as THREE.Color).lerp(new THREE.Color(0x38d9ff), rate);
    if (u.uMilkyWay) u.uMilkyWay.value = THREE.MathUtils.lerp(u.uMilkyWay.value, 0.95, rate);
  } else {
    (u.uZenith.value as THREE.Color).lerp(new THREE.Color(0x040516), rate);
    (u.uMid.value as THREE.Color).lerp(new THREE.Color(0x14123a), rate);
    (u.uHorizon.value as THREE.Color).lerp(new THREE.Color(0x201d4d), rate);
    (u.uNebulaA.value as THREE.Color).lerp(new THREE.Color(0x5c36b5), rate);
    (u.uNebulaB.value as THREE.Color).lerp(new THREE.Color(0x24a8d9), rate);
    if (u.uMilkyWay) u.uMilkyWay.value = THREE.MathUtils.lerp(u.uMilkyWay.value, 0.25, rate);
  }
}

export function setSkyboxDetail(skybox: SkyboxRig | undefined, highDetail: boolean): void {
  if (!skybox) return;
  const mat = skybox.skyDome.material as THREE.ShaderMaterial;
  if (mat.uniforms?.uDetail) {
    mat.uniforms.uDetail.value = highDetail ? 1.0 : 0.0;
  }
  skybox.starRing.visible = highDetail;
}

export function animateGriddSkybox(
  skybox: SkyboxRig | undefined,
  dt: number,
  elapsed: number,
  playerPos: THREE.Vector3,
): void {
  if (!skybox) return;
  const skyMat = skybox.skyDome.material as THREE.ShaderMaterial;
  if (skyMat.uniforms?.uTime) {
    skyMat.uniforms.uTime.value = elapsed;
  }
  const starMat = skybox.starRing.material as THREE.ShaderMaterial;
  if (starMat.uniforms?.uTime) {
    starMat.uniforms.uTime.value = elapsed;
  }
  skybox.starRing.rotation.y -= dt * 0.008;
  if (skybox.moonFace) {
    animateCelestialFace(skybox.moonFace, dt, elapsed, playerPos, 1);
  }
  if (skybox.sunFace) {
    animateCelestialFace(skybox.sunFace, dt, elapsed, playerPos, -1);
  }
}

// =========================================================================
// COMPOSITE PS1 DARK-FANTASY ENVIRONMENTAL PROPS
// =========================================================================

export function createRuinedArch(textures: TexturePack, scale = 1, mossTint = 0x3b6359): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x525674,
    roughness: 0.9,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x676b8c,
    roughness: 0.86,
    flatShading: true,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: mossTint,
    roughness: 0.95,
    flatShading: true,
  });

  // Stepped pillar bases & carved shafts
  [-2.2, 2.2].forEach((px, idx) => {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 1.35), trimMat);
    plinth.position.set(px, 0.275, 0);
    const shaftH = idx === 0 ? 3.8 : 3.4;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.95, shaftH, 0.95), stoneMat);
    shaft.position.set(px, 0.55 + shaftH * 0.5, 0);
    shaft.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.38, 1.22), trimMat);
    cap.position.set(px, 0.55 + shaftH + 0.19, 0);
    g.add(plinth, shaft, cap);
  });

  // Arch voussoirs & tilted keystone
  const leftSpring = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 1.02), stoneMat);
  leftSpring.position.set(-1.35, 4.75, 0);
  leftSpring.rotation.z = 0.28;
  const rightSpring = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.68, 1.02), stoneMat);
  rightSpring.position.set(1.32, 4.45, 0);
  rightSpring.rotation.z = -0.34;
  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.95, 1.12), trimMat);
  keystone.position.set(-0.04, 5.02, 0);
  keystone.rotation.z = 0.06;

  // Moss drapes & fallen rubble blocks at base
  const mossCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), mossMat);
  mossCap.scale.set(1.8, 0.45, 0.9);
  mossCap.position.set(-1.5, 5.12, 0.2);
  const rubble1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), stoneMat);
  rubble1.scale.set(1.3, 0.65, 1.0);
  rubble1.position.set(2.9, 0.24, 0.55);
  const rubble2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mossMat);
  rubble2.position.set(-2.95, 0.18, -0.45);

  g.add(leftSpring, rightSpring, keystone, mossCap, rubble1, rubble2);
  g.scale.setScalar(scale);
  return g;
}

export function createStoneBridge(textures: TexturePack, length = 11, width = 3.6): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x525770,
    roughness: 0.9,
    flatShading: true,
  });
  const plankMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x453533,
    roughness: 0.88,
    flatShading: true,
  });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x355956, roughness: 0.94, flatShading: true });

  // Slightly arched deck built from 3 angled stone/timber segments
  const segLen = length / 3;
  const midDeck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.45, segLen * 1.15), stoneMat);
  midDeck.position.set(0, 0.52, 0);
  midDeck.receiveShadow = true;

  const rampN = new THREE.Mesh(new THREE.BoxGeometry(width, 0.42, segLen * 1.15), stoneMat);
  rampN.position.set(0, 0.34, -segLen);
  rampN.rotation.x = 0.1;

  const rampS = new THREE.Mesh(new THREE.BoxGeometry(width, 0.42, segLen * 1.15), stoneMat);
  rampS.position.set(0, 0.34, segLen);
  rampS.rotation.x = -0.1;
  g.add(midDeck, rampN, rampS);

  // Cross-planks along bridge center
  const plankCount = 7;
  for (let i = 0; i < plankCount; i++) {
    const t = (i / (plankCount - 1)) - 0.5;
    const z = t * (length - 1.2);
    const archY = 0.72 - Math.abs(t) * 0.34;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.08, 0.48), plankMat);
    plank.position.set(0, archY, z);
    g.add(plank);
  }

  // Low stone parapets & carved posts on both sides
  [-width * 0.48, width * 0.48].forEach((sx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, length * 0.94), stoneMat);
    rail.position.set(sx, 0.92, 0);
    g.add(rail);
    [-length * 0.44, 0, length * 0.44].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.15, 0.5), stoneMat);
      post.position.set(sx, 1.08, pz);
      g.add(post);
    });
  });

  // Moss clumps along the piers
  const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), mossMat);
  moss.scale.set(1.4, 0.5, 2.2);
  moss.position.set(-width * 0.5, 0.65, 1.4);
  g.add(moss);

  return g;
}

export function createCampfire(textures: TexturePack, phase = 0): CampfireRig {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x4c4a5e,
    roughness: 0.92,
    flatShading: true,
  });
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    color: 0x33221c,
    roughness: 0.94,
    flatShading: true,
  });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a20 });

  // Ring of 7 fieldstones
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + (i % 2) * 0.05, 0), stoneMat);
    rock.scale.set(1.2, 0.72, 1.0);
    rock.position.set(Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72);
    rock.rotation.y = a;
    root.add(rock);
  }

  // Charred cross logs & glowing ash pit
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.05, 5), logMat);
    log.position.set(Math.cos(a) * 0.12, 0.24, Math.sin(a) * 0.12);
    log.rotation.z = Math.PI / 2 - 0.38;
    log.rotation.y = a;
    root.add(log);
  }
  const coalBed = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.12, 7), emberMat);
  coalBed.position.y = 0.08;
  root.add(coalBed);

  // Layered flickering flame group
  const flameGroup = new THREE.Group();
  flameGroup.position.y = 0.26;
  const f1 = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 1.05, 5),
    new THREE.MeshBasicMaterial({ color: 0xff6e24, transparent: true, opacity: 0.9 }),
  );
  f1.position.y = 0.45;
  const f2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.78, 5),
    new THREE.MeshBasicMaterial({ color: 0xffd066 }),
  );
  f2.position.set(0.06, 0.34, -0.04);
  const f3 = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.62, 4),
    new THREE.MeshBasicMaterial({ color: 0xff9436, transparent: true, opacity: 0.85 }),
  );
  f3.position.set(-0.14, 0.28, 0.1);
  f3.rotation.z = 0.22;
  flameGroup.add(f1, f2, f3);
  root.add(flameGroup);

  const light = new THREE.PointLight(0xff8e3c, 5.2, 13, 1.65);
  light.position.y = 1.15;
  root.add(light);

  return { root, flameGroup, light, phase };
}

export function createBarrelCluster(textures: TexturePack, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x5c3f2e,
    roughness: 0.88,
    flatShading: true,
  });
  const hoopMat = new THREE.MeshStandardMaterial({
    color: 0x3a3b4a,
    roughness: 0.55,
    metalness: 0.68,
    flatShading: true,
  });

  const makeBarrel = (bx: number, bz: number, tilt = 0) => {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.32, 0.86, 7), woodMat);
    body.position.y = 0.43;
    const hoopTop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 7), hoopMat);
    hoopTop.position.y = 0.68;
    const hoopBot = hoopTop.clone();
    hoopBot.position.y = 0.18;
    b.add(body, hoopTop, hoopBot);
    b.position.set(bx, 0, bz);
    b.rotation.z = tilt;
    return b;
  };

  g.add(makeBarrel(0, 0, 0));
  g.add(makeBarrel(0.72, 0.28, 0.04));

  // Slatted wooden supply crate beside barrels
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.84), woodMat);
  crate.position.set(-0.68, 0.36, 0.38);
  crate.rotation.y = 0.35;
  const crateTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 0.88), hoopMat);
  crateTrim.position.set(-0.68, 0.66, 0.38);
  crateTrim.rotation.y = 0.35;
  g.add(crate, crateTrim);

  g.scale.setScalar(scale);
  return g;
}

export function createMossyBoulder(
  textures: TexturePack,
  scale = 1,
  rockTint = 0x3b3d57,
  mossTint = 0x335c56,
): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: rockTint,
    roughness: 0.93,
    flatShading: true,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: mossTint,
    roughness: 0.95,
    flatShading: true,
  });

  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), rockMat);
  main.scale.set(1.25, 0.78, 1.05);
  main.position.y = 0.62;
  main.rotation.set(0.2, 0.6, 0.12);

  const side = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 0), rockMat);
  side.scale.set(1.1, 0.68, 0.95);
  side.position.set(0.95, 0.38, 0.42);
  side.rotation.set(-0.25, 1.1, 0.18);

  const mossCap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 0), mossMat);
  mossCap.scale.set(1.15, 0.32, 0.92);
  mossCap.position.set(-0.08, 1.18, 0.04);

  g.add(main, side, mossCap);
  g.scale.setScalar(scale);
  return g;
}

export function createStoneWallSegment(
  textures: TexturePack,
  length = 8,
  height = 2.6,
  ruined = false,
): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x4b4e6b,
    roughness: 0.9,
    flatShading: true,
  });
  const capMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x626685,
    roughness: 0.85,
    flatShading: true,
  });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x355c54, roughness: 0.95, flatShading: true });

  // Stepped base foundation
  const base = new THREE.Mesh(new THREE.BoxGeometry(length + 0.25, 0.5, 1.15), capMat);
  base.position.y = 0.25;
  const bodyH = ruined ? height * 0.72 : height;
  const body = new THREE.Mesh(new THREE.BoxGeometry(length, bodyH, 0.88), stoneMat);
  body.position.y = 0.42 + bodyH * 0.5;
  g.add(base, body);

  // Buttress pilasters at ends & center
  const pilasterXs = length >= 8 ? [-length * 0.46, 0, length * 0.46] : [-length * 0.44, length * 0.44];
  pilasterXs.forEach((px, i) => {
    const ph = ruined && i === 1 ? bodyH * 0.8 : bodyH + 0.36;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.78, ph, 1.18), capMat);
    pil.position.set(px, 0.42 + ph * 0.5, 0);
    g.add(pil);
  });

  // Crenellations / coping stones
  const merlonCount = Math.max(2, Math.floor(length / 2.2));
  for (let i = 0; i < merlonCount; i++) {
    if (ruined && i % 2 === 1) continue;
    const mx = -length * 0.38 + (i / Math.max(1, merlonCount - 1)) * (length * 0.76);
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 0.96), capMat);
    merlon.position.set(mx, 0.42 + bodyH + 0.22, 0);
    g.add(merlon);
  }

  if (ruined) {
    const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), mossMat);
    moss.scale.set(2.1, 0.4, 1.1);
    moss.position.set(length * 0.15, 0.42 + bodyH, 0.15);
    g.add(moss);
  }

  return g;
}

export function createRoadSignpost(textures: TexturePack, lanternGlow = 0xffbd59): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x45322b,
    roughness: 0.9,
    flatShading: true,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: lanternGlow });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.8, 5), woodMat);
  post.position.y = 1.4;
  const board1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.08), woodMat);
  board1.position.set(0.42, 2.25, 0);
  board1.rotation.z = 0.08;
  const board2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.08), woodMat);
  board2.position.set(-0.34, 1.85, 0.06);
  board2.rotation.y = 0.35;
  board2.rotation.z = -0.06;
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
  lamp.position.set(0.86, 2.0, 0);
  g.add(post, board1, board2, lamp);
  return g;
}

/**
 * High-performance InstancedMesh foliage/grass/fern/reed tufts grounded on the organic terrain.
 * Uses setColorAt() for rich biome variation and calls computeBoundingSphere() so nothing frustum-culls!
 */
export function createInstancedFoliage(
  region: RegionId,
  playableRadius: number,
  groundHeightAt: (x: number, z: number) => number,
): THREE.InstancedMesh | null {
  if (INTERIOR_REGIONS.has(region) || region === 'the_eye_beyond') return null;

  // Build a crisp crossed 2-blade tuft geometry (very low triangle count, authentic PS1 silhouette)
  const geo = new THREE.ConeGeometry(0.32, 0.92, 4);
  geo.translate(0, 0.44, 0);

  const count = region === 'whispering_woods' || region === 'astral_grasslands' ? 190 : 125;
  const isGlowing = region === 'astral_grasslands' || region === 'moons_kingdom';
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: isGlowing ? (region === 'astral_grasslands' ? 0x1c7596 : 0x265480) : 0x060a14,
    emissiveIntensity: isGlowing ? 0.62 : 0.18,
    roughness: 0.88,
    flatShading: true,
  });

  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const palette =
    region === 'astral_grasslands'
      ? [0x38d9f0, 0x62b8ff, 0x8668e6]
      : region === 'ashen_horizon'
        ? [0x473338, 0x663a35, 0x99482e]
        : region === 'moons_kingdom'
          ? [0x9cc8eb, 0x70a2d9, 0x5ae6ff]
          : region === 'thornwatch_highlands'
            ? [0x6e7b94, 0x8c9cb8, 0x4b5c69]
            : region === 'hollowbrook_village' || region === 'dim_forgotten_village'
              ? [0x3b594b, 0x4e664b, 0x666b52]
              : [0x214a52, 0x2e5e5e, 0x3b4d70];

  let placed = 0;
  let attempt = 0;
  while (placed < count && attempt < count * 5) {
    attempt++;
    const r = 3.2 + hash2(attempt, 13) * (playableRadius + 14);
    const ang = hash2(attempt, 29) * Math.PI * 2;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;

    // Keep clear of main road centerlines and Mistveil water channel
    if (Math.abs(x) < 2.6 || Math.abs(z) < 2.6) continue;
    if (region === 'mistveil_rivers' && Math.abs(z) < 5.6) continue;
    if (region === 'hollowbrook_village' && r < 11.5) continue;

    const y = groundHeightAt(x, z);
    const sx = 0.72 + hash2(attempt, 53) * 0.95;
    const sy = 0.65 + hash2(attempt, 71) * 1.05;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(
      (hash2(attempt, 83) - 0.5) * 0.25,
      hash2(attempt, 97) * Math.PI * 2,
      (hash2(attempt, 109) - 0.5) * 0.25,
    );
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);

    const hex = palette[placed % palette.length];
    color.setHex(hex).offsetHSL(0, 0, (hash2(attempt, 131) - 0.5) * 0.08);
    inst.setColorAt(placed, color);
    placed++;
  }

  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}
