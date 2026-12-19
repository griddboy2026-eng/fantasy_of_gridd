import * as THREE from 'three';

export interface TexturePack {
  forestGround: THREE.CanvasTexture;
  villageGround: THREE.CanvasTexture;
  catacombFloor: THREE.CanvasTexture;
  riverWater: THREE.CanvasTexture;
  highlandSnow: THREE.CanvasTexture;
  castleMarble: THREE.CanvasTexture;
  astralGrass: THREE.CanvasTexture;
  observatoryFloor: THREE.CanvasTexture;
  cathedralTile: THREE.CanvasTexture;
  ashenGround: THREE.CanvasTexture;
  lunarSilver: THREE.CanvasTexture;
  solarGold: THREE.CanvasTexture;
  voidEyeFloor: THREE.CanvasTexture;
  weatheredStone: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  timber: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  // Character & Armor PS1-era procedural textures
  wovenCloak: THREE.CanvasTexture;
  stitchedLeather: THREE.CanvasTexture;
  weatheredMetal: THREE.CanvasTexture;
  crackedBone: THREE.CanvasTexture;
  runeCloth: THREE.CanvasTexture;
  trollHide: THREE.CanvasTexture;
  skyNebula: THREE.CanvasTexture;
  cobblestoneRoad: THREE.CanvasTexture;
  cobblestoneBump: THREE.CanvasTexture;
  corruptedCobble: THREE.CanvasTexture;
  acidPool: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makePixelTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, rand: () => number) => void,
  seed: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(seed);
  draw(ctx, rand);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.userData.sharedAsset = true;
  tex.needsUpdate = true;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(4, 4, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 5, 16, 0.36)');
  grad.addColorStop(1, 'rgba(6, 5, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedAsset = true;
  tex.needsUpdate = true;
  return tex;
}

export function createPs1Textures(maxAnisotropy: number): TexturePack {
  // Helper for organic irregular flagstone/cobble polygons (zero uniform checkerboard!)
  const drawIrregularStones = (
    ctx: CanvasRenderingContext2D,
    rand: () => number,
    size: number,
    baseBg: string,
    stoneColors: string[],
    mortarColor: string,
    mossColor: string | null,
    count: number,
  ) => {
    ctx.fillStyle = baseBg;
    ctx.fillRect(0, 0, size, size);
    // Subtle organic earth noise
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rand() > 0.5 ? mortarColor : stoneColors[0];
      ctx.fillRect(Math.floor(rand() * (size / 2)) * 2, Math.floor(rand() * (size / 2)) * 2, 2, 2);
    }
    // Scattered varied irregular stones wrapped seamlessly across tile edges
    for (let i = 0; i < count; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const w = 8 + Math.floor(rand() * 14);
      const h = 6 + Math.floor(rand() * 12);
      const col = stoneColors[Math.floor(rand() * stoneColors.length)];
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const sx = cx + ox;
          const sy = cy + oy;
          if (sx + w < 0 || sx - w > size || sy + h < 0 || sy - h > size) continue;
          ctx.fillStyle = mortarColor;
          ctx.fillRect(Math.floor(sx - 1), Math.floor(sy - 1), w + 2, h + 2);
          ctx.fillStyle = col;
          ctx.fillRect(Math.floor(sx), Math.floor(sy), w, h);
          // Chamfer corners slightly for organic cobble silhouette
          ctx.fillStyle = mortarColor;
          ctx.fillRect(Math.floor(sx), Math.floor(sy), 2, 2);
          ctx.fillRect(Math.floor(sx + w - 2), Math.floor(sy + h - 2), 2, 2);
          // Top edge specular highlight
          ctx.fillStyle = 'rgba(220,232,255,0.08)';
          ctx.fillRect(Math.floor(sx + 2), Math.floor(sy), Math.max(2, w - 4), 2);
        }
      }
    }
    if (mossColor) {
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = mossColor;
        ctx.fillRect(
          Math.floor(rand() * (size / 2)) * 2,
          Math.floor(rand() * (size / 2)) * 2,
          2 + Math.floor(rand() * 3) * 2,
          2,
        );
      }
    }
  };

  // Organic Whispering Woods mossy forest floor (dead leaves, soil clumps, twisted roots, glowing spores)
  const forestGround = makePixelTexture(
    128,
    (ctx, rand) => {
      ctx.fillStyle = '#1b2136';
      ctx.fillRect(0, 0, 128, 128);
      // Soft blotchy humus & moss clusters
      const patches = ['#172936', '#212942', '#1d363d', '#242038', '#151c2e', '#263847'];
      for (let i = 0; i < 210; i++) {
        ctx.fillStyle = patches[Math.floor(rand() * patches.length)];
        const px = Math.floor(rand() * 64) * 2;
        const py = Math.floor(rand() * 64) * 2;
        const pw = 4 + Math.floor(rand() * 8) * 2;
        const ph = 4 + Math.floor(rand() * 6) * 2;
        ctx.fillRect(px, py, pw, ph);
      }
      // Subtle roots & fallen twigs
      ctx.fillStyle = '#2d243b';
      for (let r = 0; r < 14; r++) {
        let rx = Math.floor(rand() * 120);
        let ry = Math.floor(rand() * 120);
        for (let s = 0; s < 10; s++) {
          ctx.fillRect(rx & 126, ry & 126, 2, 2);
          rx += rand() > 0.35 ? 2 : -2;
          ry += rand() > 0.5 ? 2 : 0;
        }
      }
      // Scattered mossy pebbles & bioluminescent forest spores
      for (let i = 0; i < 55; i++) {
        ctx.fillStyle = rand() > 0.72 ? '#2e6f7d' : rand() > 0.4 ? '#35485e' : '#2a3d4a';
        ctx.fillRect(Math.floor(rand() * 62) * 2, Math.floor(rand() * 62) * 2, 4, 2);
      }
    },
    101,
    11,
    11,
    maxAnisotropy,
  );

  // Worn irregular Hollowbrook cobblestone & packed earth (zero rigid square grid!)
  const villageGround = makePixelTexture(
    128,
    (ctx, rand) => {
      drawIrregularStones(
        ctx,
        rand,
        128,
        '#25202e',
        ['#3a3345', '#42394a', '#353142', '#4a3f4a', '#2f2b3d'],
        '#191622',
        '#2b453f',
        88,
      );
      // Warm amber dust / worn earth speckles
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = '#52443a';
        ctx.fillRect(Math.floor(rand() * 62) * 2, Math.floor(rand() * 62) * 2, 4, 2);
      }
    },
    202,
    10,
    10,
    maxAnisotropy,
  );

  // Ancient cracked rootbound catacomb flagstones with moss & dark crevices (no 4x4 square grid!)
  const catacombFloor = makePixelTexture(
    128,
    (ctx, rand) => {
      drawIrregularStones(
        ctx,
        rand,
        128,
        '#171626',
        ['#26243b', '#2e2c47', '#201e33', '#34304d'],
        '#0d0c18',
        '#1f4247',
        62,
      );
      // Hairline fracture cracks
      ctx.fillStyle = '#0a0912';
      for (let c = 0; c < 12; c++) {
        let cx = Math.floor(rand() * 120);
        let cy = Math.floor(rand() * 120);
        for (let s = 0; s < 8; s++) {
          ctx.fillRect(cx & 126, cy & 126, 2, 2);
          cx += rand() > 0.5 ? 2 : -2;
          cy += 2;
        }
      }
    },
    303,
    10,
    10,
    maxAnisotropy,
  );

  // Mistveil wet riverbank stone & rippling dark water with mist sheen
  const riverWater = makePixelTexture(
    128,
    (ctx, rand) => {
      ctx.fillStyle = '#112538';
      ctx.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 2) {
        const wave = Math.sin(y * 0.25) * 6;
        for (let x = 0; x < 128; x += 6) {
          const r = rand();
          ctx.fillStyle = r > 0.72 ? '#1e4a69' : r > 0.35 ? '#16354f' : '#0e2033';
          ctx.fillRect((x + Math.floor(wave) + 128) % 128, y, 8, 2);
        }
      }
      for (let i = 0; i < 56; i++) {
        ctx.fillStyle = rand() > 0.45 ? '#3588a6' : '#64cbe0';
        ctx.fillRect(Math.floor(rand() * 60) * 2, Math.floor(rand() * 62) * 2, 8 + Math.floor(rand() * 8), 2);
      }
    },
    707,
    13,
    13,
    maxAnisotropy,
  );

  // Thornwatch craggy highland rock, wind-swept snow drifts & slate scree
  const highlandSnow = makePixelTexture(
    128,
    (ctx, rand) => {
      ctx.fillStyle = '#292d47';
      ctx.fillRect(0, 0, 128, 128);
      const rockShades = ['#323757', '#242740', '#3d4466', '#4c5478', '#7382a8', '#98a8cc'];
      for (let i = 0; i < 260; i++) {
        const r = rand();
        const idx = r > 0.86 ? 5 : r > 0.72 ? 4 : Math.floor(r * 4);
        ctx.fillStyle = rockShades[idx];
        ctx.fillRect(
          Math.floor(rand() * 64) * 2,
          Math.floor(rand() * 64) * 2,
          4 + Math.floor(rand() * 8) * 2,
          2 + Math.floor(rand() * 4) * 2,
        );
      }
    },
    808,
    11,
    11,
    maxAnisotropy,
  );

  // Ancient Castle weathered irregular slate-violet flagstones (no rigid checkerboard!)
  const castleMarble = makePixelTexture(
    128,
    (ctx, rand) => {
      drawIrregularStones(
        ctx,
        rand,
        128,
        '#19142b',
        ['#2a2247', '#332a54', '#231c3d', '#3a305e', '#2e274a'],
        '#110d21',
        null,
        54,
      );
      // Subtle weathered marble veins
      ctx.fillStyle = 'rgba(164, 152, 212, 0.14)';
      for (let i = 0; i < 24; i++) {
        ctx.fillRect(Math.floor(rand() * 58) * 2, Math.floor(rand() * 62) * 2, 10, 2);
      }
    },
    909,
    10,
    10,
    maxAnisotropy,
  );

  // Act III: Astral Grasslands organic midnight meadow with glowing bioluminescent turf wisps
  const astralGrass = makePixelTexture(
    128,
    (ctx, rand) => {
      ctx.fillStyle = '#141b40';
      ctx.fillRect(0, 0, 128, 128);
      const shades = ['#1a2554', '#22316b', '#17385c', '#231f54', '#1d2d63'];
      for (let i = 0; i < 220; i++) {
        ctx.fillStyle = shades[Math.floor(rand() * shades.length)];
        ctx.fillRect(
          Math.floor(rand() * 64) * 2,
          Math.floor(rand() * 64) * 2,
          4 + Math.floor(rand() * 6) * 2,
          4 + Math.floor(rand() * 5) * 2,
        );
      }
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = rand() > 0.35 ? '#2bc4e3' : '#7ef5ff';
        ctx.fillRect(Math.floor(rand() * 63) * 2, Math.floor(rand() * 63) * 2, 2, 4);
      }
    },
    1010,
    12,
    12,
    maxAnisotropy,
  );

  // Act III: Forgotten Observatory star-slate stone with organic dust & subtle astrolabe etching
  const observatoryFloor = makePixelTexture(
    128,
    (ctx, rand) => {
      drawIrregularStones(
        ctx,
        rand,
        128,
        '#151330',
        ['#211f45', '#282552', '#1b193b', '#302c5c'],
        '#0d0b21',
        null,
        48,
      );
      ctx.strokeStyle = 'rgba(176, 146, 86, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(64, 64, 42, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = rand() > 0.5 ? '#3a518a' : '#4ce0ff';
        ctx.fillRect(Math.floor(rand() * 62) * 2, Math.floor(rand() * 62) * 2, 2, 2);
      }
    },
    1111,
    10,
    10,
    maxAnisotropy,
  );

  // Act III: Endless Cathedral fractured ashlar stone nave (no checkerboard!)
  const cathedralTile = makePixelTexture(
    128,
    (ctx, rand) => {
      drawIrregularStones(
        ctx,
        rand,
        128,
        '#151029',
        ['#29204a', '#322759', '#1e1738', '#3c3066'],
        '#0e0a1c',
        null,
        52,
      );
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = '#6e589e';
        ctx.fillRect(Math.floor(rand() * 60) * 2, Math.floor(rand() * 62) * 2, 4, 2);
      }
    },
    1212,
    10,
    10,
    maxAnisotropy,
  );

  // Act IV: Ashen Horizon scorched obsidian soil with glowing jagged ember fissures
  const ashenGround = makePixelTexture(
    128,
    (ctx, rand) => {
      ctx.fillStyle = '#1a111c';
      ctx.fillRect(0, 0, 128, 128);
      const ash = ['#261829', '#1f1422', '#301f33', '#160e18', '#382430'];
      for (let i = 0; i < 230; i++) {
        ctx.fillStyle = ash[Math.floor(rand() * ash.length)];
        ctx.fillRect(
          Math.floor(rand() * 64) * 2,
          Math.floor(rand() * 64) * 2,
          4 + Math.floor(rand() * 7) * 2,
          4 + Math.floor(rand() * 5) * 2,
        );
      }
      // Jagged smoldering ember veins
      for (let v = 0; v < 9; v++) {
        let vx = Math.floor(rand() * 120);
        let vy = Math.floor(rand() * 120);
        for (let s = 0; s < 10; s++) {
          ctx.fillStyle = s % 3 === 0 ? '#ff9638' : '#d94524';
          ctx.fillRect(vx & 126, vy & 126, 2, 2);
          vx += rand() > 0.45 ? 2 : -2;
          vy += 2;
        }
      }
    },
    1313,
    11,
    11,
    maxAnisotropy,
  );

  // Act IV: Moon's Kingdom dreamlike silver-indigo moonlit surface & ripples
  const lunarSilver = makePixelTexture(
    128,
    (ctx, rand) => {
      ctx.fillStyle = '#192247';
      ctx.fillRect(0, 0, 128, 128);
      const tones = ['#232f5e', '#2c3d78', '#1d2954', '#3b508c'];
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
        ctx.fillRect(
          Math.floor(rand() * 64) * 2,
          Math.floor(rand() * 64) * 2,
          6 + Math.floor(rand() * 8) * 2,
          2 + Math.floor(rand() * 3) * 2,
        );
      }
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = rand() > 0.45 ? '#8ce0ff' : '#dff5ff';
        ctx.fillRect(Math.floor(rand() * 60) * 2, Math.floor(rand() * 62) * 2, 6, 2);
      }
    },
    1414,
    11,
    11,
    maxAnisotropy,
  );

  // Act IV: Sunken Heaven scorched golden-bronze melted temple stone (no checkerboard!)
  const solarGold = makePixelTexture(
    128,
    (ctx, rand) => {
      drawIrregularStones(
        ctx,
        rand,
        128,
        '#2e180d',
        ['#4f2b16', '#5e341a', '#3d2010', '#6b3e1f'],
        '#1f0f08',
        null,
        56,
      );
      for (let i = 0; i < 55; i++) {
        ctx.fillStyle = rand() > 0.38 ? '#f59c2f' : '#ffe382';
        ctx.fillRect(Math.floor(rand() * 60) * 2, Math.floor(rand() * 62) * 2, 4, 2);
      }
    },
    1515,
    10,
    10,
    maxAnisotropy,
  );

  // Act IV: The Eye Beyond fractured obsidian-violet astral stone
  const voidEyeFloor = makePixelTexture(
    128,
    (ctx, rand) => {
      drawIrregularStones(
        ctx,
        rand,
        128,
        '#100821',
        ['#1e113b', '#28174d', '#170d2e', '#321c5e'],
        '#090414',
        null,
        46,
      );
      for (let i = 0; i < 65; i++) {
        const pick = rand();
        ctx.fillStyle = pick > 0.72 ? '#e62e4d' : pick > 0.38 ? '#42e8ff' : '#7b4ed1';
        ctx.fillRect(Math.floor(rand() * 62) * 2, Math.floor(rand() * 62) * 2, 2, 2);
      }
    },
    1616,
    10,
    10,
    maxAnisotropy,
  );

  const weatheredStone = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#2d314a';
      ctx.fillRect(0, 0, 64, 64);
      for (let row = 0; row < 8; row++) {
        const off = (row % 2) * 8;
        for (let col = 0; col < 4; col++) {
          const x = (col * 16 + off) % 64;
          const y = row * 8;
          const base = 46 + Math.floor(rand() * 24);
          ctx.fillStyle = `rgb(${base}, ${base + 4}, ${base + 20})`;
          ctx.fillRect(x + 1, y + 1, 14, 6);
          ctx.fillStyle = 'rgba(210,224,255,0.09)';
          ctx.fillRect(x + 1, y + 1, 14, 1);
        }
      }
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = rand() > 0.65 ? '#254a47' : rand() > 0.35 ? '#1c2036' : '#454c6e';
        ctx.fillRect(Math.floor(rand() * 32) * 2, Math.floor(rand() * 32) * 2, 2, 2);
      }
    },
    404,
    2,
    2,
    maxAnisotropy,
  );

  const bark = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#1e182e';
      ctx.fillRect(0, 0, 64, 64);
      for (let x = 0; x < 64; x += 4) {
        const shade = 28 + Math.floor(rand() * 22);
        ctx.fillStyle = `rgb(${shade + 6}, ${shade + 2}, ${shade + 16})`;
        ctx.fillRect(x, 0, 3, 64);
      }
      for (let i = 0; i < 110; i++) {
        ctx.fillStyle = rand() > 0.78 ? '#234a4d' : rand() > 0.4 ? '#120e1e' : '#352b4f';
        ctx.fillRect(Math.floor(rand() * 32) * 2, Math.floor(rand() * 32) * 2, 2, 4);
      }
    },
    505,
    1,
    2,
    maxAnisotropy,
  );

  const timber = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#3b2922';
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 8) {
        const c = 52 + Math.floor(rand() * 18);
        ctx.fillStyle = `rgb(${c + 14}, ${c - 2}, ${c - 9})`;
        ctx.fillRect(0, y + 1, 64, 6);
        ctx.fillStyle = '#211612';
        ctx.fillRect(0, y, 64, 1);
      }
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = '#2a1c17';
        ctx.fillRect(Math.floor(rand() * 58), Math.floor(rand() * 62), 6, 1);
      }
    },
    606,
    2,
    2,
    maxAnisotropy,
  );

  // Gridd Aesthetic Skybox Dome Texture: midnight indigo -> deep violet nebula bands -> hazy twilight horizon + crisp pixel stars
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 256;
  const sctx = skyCanvas.getContext('2d')!;
  const srand = seededRand(9090);

  const skyGrad = sctx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#040510');
  skyGrad.addColorStop(0.28, '#0b0e29');
  skyGrad.addColorStop(0.52, '#17153b');
  skyGrad.addColorStop(0.72, '#221c4a');
  skyGrad.addColorStop(0.88, '#161838');
  skyGrad.addColorStop(1.0, '#090a1a');
  sctx.fillStyle = skyGrad;
  sctx.fillRect(0, 0, 512, 256);

  // Swirling violet & bioluminescent cyan nebula bands across upper sky
  for (let b = 0; b < 32; b++) {
    const bx = srand() * 512;
    const by = 24 + srand() * 115;
    const br = 24 + srand() * 56;
    const ng = sctx.createRadialGradient(bx, by, 2, bx, by, br);
    const isCyan = b % 4 === 0;
    const isCrimson = b % 7 === 0;
    ng.addColorStop(
      0,
      isCyan ? 'rgba(46, 180, 224, 0.16)' : isCrimson ? 'rgba(180, 56, 98, 0.14)' : 'rgba(116, 78, 210, 0.19)',
    );
    ng.addColorStop(1, 'rgba(10, 12, 32, 0)');
    sctx.fillStyle = ng;
    sctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Soft stratified midnight clouds near horizon
  for (let c = 0; c < 44; c++) {
    const cx = srand() * 512;
    const cy = 115 + srand() * 58;
    const cw = 32 + srand() * 72;
    const ch = 4 + srand() * 10;
    sctx.fillStyle = c % 3 === 0 ? 'rgba(44, 54, 102, 0.28)' : 'rgba(26, 22, 58, 0.34)';
    sctx.fillRect(cx, cy, cw, ch);
  }

  // Crisp PS1 starfield in upper hemisphere
  for (let st = 0; st < 260; st++) {
    const sx = Math.floor(srand() * 512);
    const sy = Math.floor(srand() * 142);
    const bright = srand();
    sctx.fillStyle =
      bright > 0.88 ? '#7ef4ff' : bright > 0.75 ? '#ffdba8' : bright > 0.4 ? '#d8e4ff' : '#8596cc';
    const sz = bright > 0.9 ? 2 : 1;
    sctx.fillRect(sx, sy, sz, sz);
  }

  const skyNebula = new THREE.CanvasTexture(skyCanvas);
  skyNebula.colorSpace = THREE.SRGBColorSpace;
  skyNebula.wrapS = THREE.RepeatWrapping;
  skyNebula.wrapT = THREE.ClampToEdgeWrapping;
  skyNebula.anisotropy = Math.min(4, maxAnisotropy);
  skyNebula.needsUpdate = true;

  const contactShadow = makeContactShadowTexture();

  // PS1-era Character Textures: Woven Wool Cloak
  const wovenCloak = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#c8cde0';
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 2) {
        for (let x = 0; x < 64; x += 2) {
          const weave = ((x >> 1) + (y >> 1)) % 2 === 0;
          const v = (weave ? 196 : 168) + Math.floor(rand() * 26);
          ctx.fillStyle = `rgb(${v - 6}, ${v - 2}, ${Math.min(255, v + 12)})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Hem border & tattered distress along bottom edge
      ctx.fillStyle = '#8b94b8';
      ctx.fillRect(0, 54, 64, 2);
      ctx.fillStyle = '#e5ebf8';
      ctx.fillRect(0, 57, 64, 2);
      for (let x = 0; x < 64; x += 4) {
        ctx.fillStyle = rand() > 0.4 ? '#6e7699' : '#96a0c2';
        ctx.fillRect(x, 60, 2, 4);
      }
    },
    1717,
    1,
    1,
    maxAnisotropy,
  );

  // PS1-era Character Textures: Stitched Leather & Straps
  const stitchedLeather = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#b89478';
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 2) {
        for (let x = 0; x < 64; x += 2) {
          const grain = 160 + Math.floor(rand() * 34);
          ctx.fillStyle = `rgb(${grain}, ${Math.floor(grain * 0.84)}, ${Math.floor(grain * 0.72)})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Seam borders & bright saddle stitching
      ctx.fillStyle = '#614838';
      ctx.fillRect(0, 30, 64, 3);
      ctx.fillRect(30, 0, 3, 64);
      ctx.fillStyle = '#e8d4b5';
      for (let i = 2; i < 64; i += 6) {
        ctx.fillRect(i, 28, 3, 1);
        ctx.fillRect(i, 34, 3, 1);
        ctx.fillRect(28, i, 1, 3);
      }
      // Brass rivets at intersections
      ctx.fillStyle = '#f2cc78';
      ctx.fillRect(26, 26, 3, 3);
      ctx.fillRect(35, 26, 3, 3);
      ctx.fillRect(26, 35, 3, 3);
      ctx.fillRect(35, 35, 3, 3);
    },
    1818,
    1,
    1,
    maxAnisotropy,
  );

  // PS1-era Character Textures: Weathered Forged Metal Plate
  const weatheredMetal = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#bfc8db';
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 2) {
        for (let x = 0; x < 64; x += 2) {
          const v = 165 + Math.floor(rand() * 44);
          ctx.fillStyle = `rgb(${v - 4}, ${v}, ${Math.min(255, v + 10)})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Beveled plate seams & forged scratches
      ctx.fillStyle = '#5c667d';
      ctx.fillRect(0, 0, 64, 2);
      ctx.fillRect(0, 32, 64, 2);
      ctx.fillStyle = '#eef4ff';
      ctx.fillRect(0, 2, 64, 2);
      ctx.fillRect(0, 34, 64, 2);
      for (let i = 0; i < 16; i++) {
        const sx = Math.floor(rand() * 54);
        const sy = Math.floor(rand() * 58);
        ctx.fillStyle = rand() > 0.5 ? '#e4ecfc' : '#6f7991';
        ctx.fillRect(sx, sy, 6 + Math.floor(rand() * 6), 1);
      }
    },
    1919,
    1,
    1,
    maxAnisotropy,
  );

  // PS1-era Character Textures: Cracked Aged Bone
  const crackedBone = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#e0dac8';
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 2) {
        for (let x = 0; x < 64; x += 2) {
          const v = 200 + Math.floor(rand() * 34);
          ctx.fillStyle = `rgb(${v}, ${v - 6}, ${v - 18})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Hairline cracks & grime pits
      ctx.fillStyle = '#635c50';
      for (let i = 0; i < 14; i++) {
        let cx = Math.floor(rand() * 58);
        let cy = Math.floor(rand() * 58);
        for (let s = 0; s < 5; s++) {
          ctx.fillRect(cx, cy, 2, 2);
          cx += rand() > 0.5 ? 2 : -1;
          cy += 2;
        }
      }
    },
    2020,
    1,
    1,
    maxAnisotropy,
  );

  // PS1-era Character Textures: Rune-Stitched Mage & Royal Cloth
  const runeCloth = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#b4b8d8';
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 2) {
        for (let x = 0; x < 64; x += 2) {
          const v = 152 + Math.floor(rand() * 28);
          ctx.fillStyle = `rgb(${v - 8}, ${v - 4}, ${Math.min(255, v + 18)})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Geometric embroidered border + glowing Gridd rune glyphs along lower third
      ctx.fillStyle = '#e6c87a';
      ctx.fillRect(0, 44, 64, 2);
      ctx.fillRect(0, 58, 64, 2);
      ctx.fillStyle = '#7bf5ff';
      for (let x = 4; x < 60; x += 12) {
        ctx.fillRect(x + 2, 48, 2, 8);
        ctx.fillRect(x, 50, 6, 2);
        ctx.fillRect(x + 1, 54, 4, 2);
      }
    },
    2121,
    1,
    1,
    maxAnisotropy,
  );

  // PS1-era Character Textures: Craggy Stone-Like Troll Hide
  const trollHide = makePixelTexture(
    64,
    (ctx, rand) => {
      ctx.fillStyle = '#8b909e';
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 4) {
        for (let x = 0; x < 64; x += 4) {
          const v = 112 + Math.floor(rand() * 52);
          ctx.fillStyle = `rgb(${v - 4}, ${v}, ${v + 8})`;
          ctx.fillRect(x, y, 4, 4);
        }
      }
      // Craggy fissures
      ctx.fillStyle = '#3c404d';
      for (let i = 0; i < 18; i++) {
        ctx.fillRect(Math.floor(rand() * 56), Math.floor(rand() * 58), 6, 2);
        ctx.fillRect(Math.floor(rand() * 58), Math.floor(rand() * 56), 2, 6);
      }
    },
    2222,
    1,
    1,
    maxAnisotropy,
  );

  // Procedural Cobblestone Road Albedo & Matching Relief Heightmap/Roughness Map
  // Irregular rounded cobblestones with mossy/dirt seams & weathered highlight bevels
  const cobblePalette = [
    { fill: '#8b8378', rim: '#aba294', dark: '#6a635b' },
    { fill: '#7e7870', rim: '#9c9589', dark: '#5e5852' },
    { fill: '#94897a', rim: '#b5a897', dark: '#72695e' },
    { fill: '#73706a', rim: '#918c83', dark: '#54514d' },
    { fill: '#857d72', rim: '#a59b8d', dark: '#635d55' },
  ];

  // Shared deterministic stone layout so cobblestoneRoad and cobblestoneBump align pixel-for-pixel!
  interface CobbleStoneCell {
    x: number;
    y: number;
    rx: number;
    ry: number;
    rot: number;
    toneIdx: number;
    height: number;
  }
  const cobbleLayout: CobbleStoneCell[] = [];
  {
    const cRand = seededRand(88421);
    const cols = 7;
    const rows = 7;
    const cellW = 128 / cols;
    const cellH = 128 / rows;
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const stagger = (gy % 2) * (cellW * 0.45);
        const cx = (gx * cellW + stagger + (cRand() - 0.5) * 4.5 + 128) % 128;
        const cy = (gy * cellH + (cRand() - 0.5) * 4.2 + 128) % 128;
        cobbleLayout.push({
          x: cx,
          y: cy,
          rx: 5.4 + cRand() * 3.1,
          ry: 4.5 + cRand() * 2.7,
          rot: (cRand() - 0.5) * 0.75,
          toneIdx: Math.floor(cRand() * cobblePalette.length),
          height: 155 + Math.floor(cRand() * 80),
        });
      }
    }
  }

  const cobblestoneRoad = makePixelTexture(
    128,
    (ctx, rand) => {
      // Earthy mossy mortar base
      ctx.fillStyle = '#474238';
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = rand() > 0.62 ? '#3b4a3d' : rand() > 0.3 ? '#524b3f' : '#35312a';
        ctx.fillRect(Math.floor(rand() * 64) * 2, Math.floor(rand() * 64) * 2, 2, 2);
      }
      for (const st of cobbleLayout) {
        const pal = cobblePalette[st.toneIdx];
        for (const ox of [-128, 0, 128]) {
          for (const oy of [-128, 0, 128]) {
            const sx = st.x + ox;
            const sy = st.y + oy;
            if (sx < -20 || sx > 148 || sy < -20 || sy > 148) continue;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(st.rot);
            // Dark recessed seam rim
            ctx.fillStyle = '#2d2924';
            ctx.beginPath();
            ctx.ellipse(0.6, 0.8, st.rx + 1.2, st.ry + 1.1, 0, 0, Math.PI * 2);
            ctx.fill();
            // Main stone body
            ctx.fillStyle = pal.fill;
            ctx.beginPath();
            ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            // Subtle worn top bevel highlight
            ctx.fillStyle = pal.rim;
            ctx.beginPath();
            ctx.ellipse(-0.9, -1.0, st.rx * 0.62, st.ry * 0.56, 0, 0, Math.PI * 2);
            ctx.fill();
            // Shaded lower lip
            ctx.fillStyle = pal.dark;
            ctx.beginPath();
            ctx.ellipse(0.8, 1.1, st.rx * 0.55, st.ry * 0.32, 0, 0, Math.PI);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      // Subtle moss tufts tucked in crevices
      for (let i = 0; i < 48; i++) {
        ctx.fillStyle = rand() > 0.45 ? 'rgba(62, 108, 78, 0.55)' : 'rgba(84, 122, 86, 0.45)';
        ctx.fillRect(Math.floor(rand() * 124), Math.floor(rand() * 124), 3, 2);
      }
    },
    88422,
    1,
    1,
    maxAnisotropy,
  );
  cobblestoneRoad.magFilter = THREE.LinearFilter;
  cobblestoneRoad.minFilter = THREE.LinearMipmapLinearFilter;

  const cobblestoneBump = makePixelTexture(
    128,
    (ctx, rand) => {
      // Dark recessed crevices = low height / rougher mortar
      ctx.fillStyle = 'rgb(28, 28, 28)';
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 400; i++) {
        const g = 24 + Math.floor(rand() * 24);
        ctx.fillStyle = `rgb(${g}, ${g}, ${g})`;
        ctx.fillRect(Math.floor(rand() * 128), Math.floor(rand() * 128), 2, 2);
      }
      for (const st of cobbleLayout) {
        for (const ox of [-128, 0, 128]) {
          for (const oy of [-128, 0, 128]) {
            const sx = st.x + ox;
            const sy = st.y + oy;
            if (sx < -20 || sx > 148 || sy < -20 || sy > 148) continue;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(st.rot);
            const hMid = Math.max(90, st.height - 32);
            ctx.fillStyle = `rgb(${hMid}, ${hMid}, ${hMid})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, st.rx, st.ry, 0, 0, Math.PI * 2);
            ctx.fill();
            const hTop = Math.min(250, st.height + 16);
            ctx.fillStyle = `rgb(${hTop}, ${hTop}, ${hTop})`;
            ctx.beginPath();
            ctx.ellipse(-0.5, -0.5, st.rx * 0.72, st.ry * 0.68, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    },
    88423,
    1,
    1,
    maxAnisotropy,
  );
  cobblestoneBump.colorSpace = THREE.NoColorSpace;
  cobblestoneBump.magFilter = THREE.LinearFilter;
  cobblestoneBump.minFilter = THREE.LinearMipmapLinearFilter;

  const corruptedCobble = makePixelTexture(
    128,
    (ctx, rand) => {
      // Dark obsidian mortar + glowing indigo/violet seams & dark stone slabs
      ctx.fillStyle = '#241438';
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 320; i++) {
        ctx.fillStyle = rand() > 0.5 ? '#5c2ee6' : '#3a1a5e';
        ctx.fillRect(Math.floor(rand() * 64) * 2, Math.floor(rand() * 64) * 2, 2, 2);
      }
      for (const st of cobbleLayout) {
        for (const ox of [-128, 0, 128]) {
          for (const oy of [-128, 0, 128]) {
            const sx = st.x + ox;
            const sy = st.y + oy;
            if (sx < -20 || sx > 148 || sy < -20 || sy > 148) continue;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(st.rot);
            ctx.fillStyle = '#7b3dff';
            ctx.beginPath();
            ctx.ellipse(0, 0, st.rx + 1.0, st.ry + 1.0, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = st.toneIdx % 2 === 0 ? '#2b283a' : '#221f30';
            ctx.beginPath();
            ctx.ellipse(0, 0, st.rx * 0.9, st.ry * 0.9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#3f3954';
            ctx.beginPath();
            ctx.ellipse(-0.8, -0.8, st.rx * 0.48, st.ry * 0.44, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    },
    88424,
    2,
    2,
    maxAnisotropy,
  );
  corruptedCobble.magFilter = THREE.LinearFilter;
  corruptedCobble.minFilter = THREE.LinearMipmapLinearFilter;

  const acidPool = makePixelTexture(
    128,
    (ctx, rand) => {
      ctx.fillStyle = '#1d3616';
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle =
          rand() > 0.72 ? '#59e64c' : rand() > 0.35 ? '#359c2d' : '#43205e';
        ctx.fillRect(Math.floor(rand() * 64) * 2, Math.floor(rand() * 64) * 2, 4, 2);
      }
      for (let i = 0; i < 24; i++) {
        const bx = rand() * 128;
        const by = rand() * 128;
        const r = 3 + rand() * 7;
        ctx.strokeStyle = rand() > 0.3 ? 'rgba(155, 255, 98, 0.72)' : 'rgba(182, 107, 255, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    88425,
    3,
    3,
    maxAnisotropy,
  );
  acidPool.magFilter = THREE.LinearFilter;
  acidPool.minFilter = THREE.LinearMipmapLinearFilter;

  return {
    forestGround,
    villageGround,
    catacombFloor,
    riverWater,
    highlandSnow,
    castleMarble,
    astralGrass,
    observatoryFloor,
    cathedralTile,
    ashenGround,
    lunarSilver,
    solarGold,
    voidEyeFloor,
    weatheredStone,
    bark,
    timber,
    contactShadow,
    wovenCloak,
    stitchedLeather,
    weatheredMetal,
    crackedBone,
    runeCloth,
    trollHide,
    skyNebula,
    cobblestoneRoad,
    cobblestoneBump,
    corruptedCobble,
    acidPool,
    dispose: () => {
      forestGround.dispose();
      villageGround.dispose();
      catacombFloor.dispose();
      riverWater.dispose();
      highlandSnow.dispose();
      castleMarble.dispose();
      astralGrass.dispose();
      observatoryFloor.dispose();
      cathedralTile.dispose();
      ashenGround.dispose();
      lunarSilver.dispose();
      solarGold.dispose();
      voidEyeFloor.dispose();
      weatheredStone.dispose();
      bark.dispose();
      timber.dispose();
      contactShadow.dispose();
      wovenCloak.dispose();
      stitchedLeather.dispose();
      weatheredMetal.dispose();
      crackedBone.dispose();
      runeCloth.dispose();
      trollHide.dispose();
      skyNebula.dispose();
      cobblestoneRoad.dispose();
      cobblestoneBump.dispose();
      corruptedCobble.dispose();
      acidPool.dispose();
    },
  };
}
