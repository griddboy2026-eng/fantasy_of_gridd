import * as THREE from 'three';

export type GraphicsQualitySetting = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export type ResolvedGraphicsTier = 'low' | 'medium' | 'high' | 'ultra';

export interface GraphicsSettings {
  qualityPreset: GraphicsQualitySetting;
  lowRenderScale: boolean; // 0.75x internal render scale toggle
  dynamicResolution: boolean;
  showFpsHud: boolean;
  bloomEnabled: boolean;
}

export interface PerformanceTelemetry {
  fps: number;
  resolvedTier: ResolvedGraphicsTier;
  renderScale: number;
  dynamicScale: number;
  geometries: number;
  textures: number;
  drawCalls: number;
  heapMb: number | null;
}

export interface QualityTierProfile {
  tier: ResolvedGraphicsTier;
  label: string;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowType: THREE.ShadowMapType;
  shadowMapSize: number;
  shadowBounds: number;
  chunkRadius: number;
  foliageDensity: number;
  propCullDist: number;
  enemyCullDist: number;
  fogScale: number;
  wildlifeMax: number;
  skyHighDetail: boolean;
  allowBloom: boolean;
}

export const QUALITY_TIER_PROFILES: Record<ResolvedGraphicsTier, QualityTierProfile> = {
  low: {
    tier: 'low',
    label: 'Low',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowType: THREE.PCFShadowMap,
    shadowMapSize: 0,
    shadowBounds: 16,
    chunkRadius: 1,
    foliageDensity: 0.45,
    propCullDist: 68,
    enemyCullDist: 46,
    fogScale: 1.38,
    wildlifeMax: 6,
    skyHighDetail: false,
    allowBloom: false,
  },
  medium: {
    tier: 'medium',
    label: 'Medium',
    maxPixelRatio: 1.25,
    shadowsEnabled: true,
    shadowType: THREE.PCFShadowMap,
    shadowMapSize: 1024,
    shadowBounds: 20,
    chunkRadius: 2,
    foliageDensity: 0.72,
    propCullDist: 105,
    enemyCullDist: 58,
    fogScale: 1.12,
    wildlifeMax: 10,
    skyHighDetail: true,
    allowBloom: false,
  },
  high: {
    tier: 'high',
    label: 'High',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowType: THREE.PCFSoftShadowMap,
    shadowMapSize: 2048,
    shadowBounds: 32,
    chunkRadius: 2,
    foliageDensity: 1.0,
    propCullDist: 145,
    enemyCullDist: 72,
    fogScale: 1.0,
    wildlifeMax: 15,
    skyHighDetail: true,
    allowBloom: true,
  },
  ultra: {
    tier: 'ultra',
    label: 'Ultra',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowType: THREE.PCFSoftShadowMap,
    shadowMapSize: 2048,
    shadowBounds: 36,
    chunkRadius: 3,
    foliageDensity: 1.15,
    propCullDist: 185,
    enemyCullDist: 86,
    fogScale: 0.92,
    wildlifeMax: 18,
    skyHighDetail: true,
    allowBloom: true,
  },
};

export const GRAPHICS_STORAGE_KEY = 'gridd_graphics_settings_v1';
export const SAFE_MODE_STORAGE_KEY = 'gridd_safe_mode_v1';

/**
 * Returns true when the browser reports 4 GB RAM or less (e.g. Itel P70 / Vista Tab 30).
 */
export function isLowRamDevice(): boolean {
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
  } catch {
    return false;
  }
}

/**
 * Returns true when Safe Mode is being auto-suggested due to <= 4 GB device memory.
 */
export function isSafeModeAutoSuggested(): boolean {
  return isLowRamDevice();
}

/**
 * Checks whether Safe Mode / Low-RAM Boot is enabled via URL (?safeMode=1 or ?lowRam=1),
 * explicit localStorage toggle ('1' or '0'), or auto-suggested when deviceMemory <= 4.
 */
export function isSafeModeEnabled(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    const qSafe = params.get('safeMode') ?? params.get('lowRam');
    if (qSafe === '1' || qSafe === 'true') return true;
    if (qSafe === '0' || qSafe === 'false') return false;
    const saved = window.localStorage.getItem(SAFE_MODE_STORAGE_KEY);
    if (saved === '1') return true;
    if (saved === '0') return false;
    return isLowRamDevice();
  } catch {
    return isLowRamDevice();
  }
}

export function setSafeModeEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SAFE_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

/**
 * Fast heuristic usable BEFORE creating a WebGLRenderer so we can disable
 * antialiasing, PMREM environment maps, and heavy buffers on budget devices (e.g. Itel P70).
 */
export function detectPreInitLowTier(): boolean {
  if (isSafeModeEnabled()) return true;
  try {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;
    const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
    return mem <= 4 || cores <= 4;
  } catch {
    return false;
  }
}

/**
 * Caps decoded GLB / procedural texture dimensions on low-memory devices so 2K–4K Sketchfab
 * textures do not trigger tab OOM crashes.
 */
export function getLowRamMaxTextureSize(tier?: ResolvedGraphicsTier): number {
  if (isSafeModeEnabled()) return 512;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;
  if (mem <= 3) return 512;
  if (mem <= 4 || tier === 'low') return 1024;
  return 2048;
}

/**
 * Safely downscales an Image/ImageBitmap/Canvas-backed THREE.Texture if either dimension
 * exceeds maxSize. Skips cleanly if image is missing, unreadable, or already within bounds.
 */
export function downscaleTextureIfNeeded(tex: THREE.Texture | null | undefined, maxSize: number): void {
  if (!tex || maxSize <= 0) return;
  const img = tex.image as
    | (HTMLImageElement & { width?: number; height?: number })
    | ImageBitmap
    | HTMLCanvasElement
    | null
    | undefined;
  if (!img) return;
  const w = Number((img as { width?: number }).width ?? 0);
  const h = Number((img as { height?: number }).height ?? 0);
  if (!w || !h || (w <= maxSize && h <= maxSize)) return;

  try {
    const scale = maxSize / Math.max(w, h);
    const nw = Math.max(1, Math.round(w * scale));
    const nh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = nw;
    canvas.height = nh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) {
      try {
        img.close();
      } catch {
        // ignore close failure
      }
    }
    tex.image = canvas;
    tex.generateMipmaps = maxSize >= 512;
    tex.needsUpdate = true;
  } catch {
    // tainted canvas or unsupported source — leave original texture intact
  }
}

export function defaultGraphicsSettings(): GraphicsSettings {
  return {
    qualityPreset: 'auto',
    lowRenderScale: false,
    dynamicResolution: true,
    showFpsHud: false,
    bloomEnabled: true,
  };
}

export function loadGraphicsSettings(): GraphicsSettings {
  try {
    const raw = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (!raw) return defaultGraphicsSettings();
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const validPreset =
      parsed.qualityPreset === 'auto' ||
      parsed.qualityPreset === 'low' ||
      parsed.qualityPreset === 'medium' ||
      parsed.qualityPreset === 'high' ||
      parsed.qualityPreset === 'ultra'
        ? parsed.qualityPreset
        : 'auto';
    return {
      qualityPreset: validPreset,
      lowRenderScale: Boolean(parsed.lowRenderScale),
      dynamicResolution: parsed.dynamicResolution ?? true,
      showFpsHud: Boolean(parsed.showFpsHud),
      bloomEnabled: parsed.bloomEnabled ?? true,
    };
  } catch {
    return defaultGraphicsSettings();
  }
}

export function saveGraphicsSettings(settings: GraphicsSettings): void {
  try {
    window.localStorage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function getWebGlRendererString(renderer: THREE.WebGLRenderer): string {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      return String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
    }
    return String(gl.getParameter(gl.RENDERER) ?? '');
  } catch {
    return '';
  }
}

/**
 * Estimates initial device tier from navigator.deviceMemory, hardwareConcurrency,
 * and the WebGL GPU renderer string. Refined after 3s by a live FPS benchmark when Auto.
 */
export function detectHardwareGraphicsTier(
  gpuString: string,
  isSoftwareGl: boolean,
): ResolvedGraphicsTier {
  if (isSoftwareGl || isSafeModeEnabled()) return 'low';

  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 4;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
  const gpu = gpuString.toLowerCase();

  // Flagship mobile & desktop GPUs
  const isFlagshipGpu =
    /adreno\s*\(tm\)\s*(7[3-9]\d|8\d\d)|apple\s*(m[1-9]|a1[5-9]|gpu)|rtx|radeon\s*rx|geforce\s*gtx\s*1[06-9]|immortalis|mali-g7[1-9]\d/i.test(
      gpu,
    );
  // Entry / budget GPUs (Itel P70 Mali-G57 MC1, PowerVR GE8320/GM9446, Adreno 5xx/610-620, Unisoc Mali-G52)
  const isBudgetGpu =
    /powervr|mali-g5[0-7]|mali-t|adreno\s*\(tm\)\s*(5\d\d|61\d|62\d)|unisoc|vivante|llvmpipe|swiftshader/i.test(
      gpu,
    );

  if (mem <= 4 || isBudgetGpu) {
    if (
      mem <= 4 ||
      /powervr|mali-g52|mali-g57|adreno\s*\(tm\)\s*(5\d\d|61\d|62\d)|unisoc|mali-t/i.test(gpu)
    ) {
      return 'low';
    }
    return 'medium';
  }
  if (cores <= 4) {
    return 'medium';
  }
  if (isFlagshipGpu && mem >= 6 && cores >= 6) {
    return 'ultra';
  }
  if (mem >= 6 && cores >= 6) {
    return 'high';
  }
  return 'medium';
}

export function stepTierDown(tier: ResolvedGraphicsTier): ResolvedGraphicsTier {
  if (tier === 'ultra') return 'high';
  if (tier === 'high') return 'medium';
  return 'low';
}

export function stepTierUp(tier: ResolvedGraphicsTier): ResolvedGraphicsTier {
  if (tier === 'low') return 'medium';
  if (tier === 'medium') return 'high';
  return tier;
}

const TEXTURE_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
] as const;

/**
 * Safely disposes owned geometries, materials, and non-shared textures inside an Object3D subtree.
 * Meshes/materials/textures tagged with `userData.sharedAsset = true` are skipped so TexturePack
 * and shared geometry/material pools stay intact across chunk unloads and enemy deaths.
 */
export function disposeObject3DTree(root: THREE.Object3D): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj.userData?.sharedAsset) return;

    const anyObj = obj as THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite;
    if ('geometry' in anyObj && anyObj.geometry && !anyObj.geometry.userData?.sharedAsset) {
      if (!seenGeo.has(anyObj.geometry)) {
        seenGeo.add(anyObj.geometry);
        anyObj.geometry.dispose();
      }
    }

    if ('material' in anyObj && anyObj.material) {
      const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
      for (const mat of mats) {
        if (!mat || mat.userData?.sharedAsset || seenMat.has(mat)) continue;
        seenMat.add(mat);
        const recordMat = mat as unknown as Record<string, unknown>;
        for (const key of TEXTURE_KEYS) {
          const tex = recordMat[key];
          if (tex instanceof THREE.Texture && !tex.userData?.sharedAsset && !seenTex.has(tex)) {
            seenTex.add(tex);
            tex.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}
