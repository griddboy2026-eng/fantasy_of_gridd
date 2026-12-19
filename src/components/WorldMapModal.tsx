import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  Flag,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  X,
  ArrowLeft,
  Skull,
  Gem,
} from 'lucide-react';
import { getRegionAnchor } from '../game/openWorld';
import type { HudSnapshot, RegionId } from '../game/types';

export type LandmarkCategory = 'main' | 'side' | 'treasure';
export type ActNumber = 1 | 2 | 3 | 4 | 5;

interface WorldLandmark {
  id: RegionId;
  name: string;
  act: ActNumber;
  category: LandmarkCategory;
  /** Full-image percentage (0..100) on 1672x941 world_map_100km artwork */
  xPct: number;
  yPct: number;
  biome: string;
  bossOrTrial?: string;
  reward?: string;
  notes: string;
  kmMark?: number;
}

const IMAGE_W = 1672;
const IMAGE_H = 941;
// Inner map band of the painted artwork (excluding baked header and footer)
const CROP_TOP_PCT = 10.5;
const CROP_BOTTOM_PCT = 90.8;
const CROP_HEIGHT_PCT = CROP_BOTTOM_PCT - CROP_TOP_PCT; // 80.3
const INNER_ASPECT = IMAGE_W / (IMAGE_H * (CROP_HEIGHT_PCT / 100)); // ~2.2127

const MAP_SRC_HIGH = './assets/ui/world_map_100km.webp';
const MAP_SRC_LOW = './assets/ui/world_map_100km_low.webp';
const MAP_SRC_FALLBACK = './assets/aistudio/file_00000000df68821186896dddefca6c8c_d15df9ae.png';

const LANDMARKS: WorldLandmark[] = [
  {
    id: 'moons_kingdom',
    name: "Moon's Kingdom",
    act: 4,
    category: 'main',
    xPct: 17.6,
    yPct: 24.1,
    biome: 'Moonlit Citadel',
    bossOrTrial: 'The Hollow Moon',
    reward: 'Lunar Heart',
    notes: 'High obsidian spires bathed in perpetual eclipse. Holds the Lunar Heart fragment.',
  },
  {
    id: 'the_eye_beyond',
    name: 'Eye Beyond',
    act: 4,
    category: 'main',
    xPct: 35.7,
    yPct: 25.8,
    biome: 'Fractured Void Ridge',
    bossOrTrial: 'The Hollow Gaze',
    reward: 'Crown of Awakening',
    notes: 'An ancient cosmic tear watching over Gridd. Confront the source of the Endless Dream.',
  },
  {
    id: 'sunken_heaven',
    name: 'Sunken Heaven',
    act: 4,
    category: 'main',
    xPct: 50.8,
    yPct: 27.6,
    biome: 'Golden Sky Ruins',
    bossOrTrial: 'The Hollow Sun',
    reward: 'Solar Heart',
    notes: 'Fallen gilded temples above roaring waterfalls. Guards the Solar Heart relic.',
  },
  {
    id: 'ashen_horizon',
    name: 'Ashen Horizon',
    act: 4,
    category: 'main',
    xPct: 4.4,
    yPct: 43.2,
    biome: 'Scorched Ash Wastes',
    bossOrTrial: 'Celestial Heart Altar',
    reward: 'Ember Relic',
    notes: 'Smoldering caldera ridge where the western sky burns through the dream.',
  },
  {
    id: 'hollowbrook_village',
    name: 'Hollowbrook Village',
    act: 1,
    category: 'side',
    xPct: 19.1,
    yPct: 42.1,
    biome: 'Lantern Hamlet',
    bossOrTrial: 'Guild Forge & Survivors',
    reward: 'Armor & Gear Upgrades',
    notes: 'Warm cobblestone settlement offering the Ironbound Forge and villager trust quests.',
  },
  {
    id: 'hermit_watchtower',
    name: "Blue Hermit's Watchtower",
    act: 1,
    category: 'main',
    xPct: 28.5,
    yPct: 37.8,
    biome: 'Mistbound Ridge',
    bossOrTrial: 'Blue Hermit Trial',
    reward: 'Ember Spark Spell',
    notes: 'Beacon tower overlooking the heartland trails. Speak with the Blue Hermit to kindle your magic.',
  },
  {
    id: 'thornwatch_highlands',
    name: 'Thornwatch Highlands',
    act: 2,
    category: 'treasure',
    xPct: 40.1,
    yPct: 43.2,
    biome: 'Alpine Crags & Caves',
    bossOrTrial: 'Frost Golem / Mountain Forge',
    reward: 'Ice Staff Quest & Rare Ores',
    notes: 'Wind-swept passes hiding icy caverns, rich ore veins, and the Frost Golem boss.',
  },
  {
    id: 'whispering_woods',
    name: 'Whispering Woods',
    act: 1,
    category: 'main',
    xPct: 18.6,
    yPct: 52.3,
    biome: 'Sleeping Forest',
    bossOrTrial: 'The Hollow Stag',
    reward: 'starter_sword (Opening Blade)',
    notes: 'Cobblestone lantern paths winding beneath ancient boughs where your journey awakens.',
  },
  {
    id: 'dim_upside_down',
    name: 'Upside-Down Kingdom',
    act: 3,
    category: 'side',
    xPct: 5.5,
    yPct: 60.4,
    biome: 'Corrupted Dimension',
    bossOrTrial: 'Inverted Acid Trench',
    reward: 'Shadow Veil Shard',
    notes: 'Floating masonry suspended above boiling acid pools. Requires steady parkour jumps.',
  },
  {
    id: 'rootbound_catacombs',
    name: 'Rootbound Catacombs',
    act: 1,
    category: 'main',
    xPct: 26.2,
    yPct: 57.5,
    biome: 'Sunken Tombs',
    bossOrTrial: 'The Gravekeeper',
    reward: 'Catacomb Seal Key',
    notes: 'Mossy burial vaults reached past the Corrupted Rootbound Mire parkour crossing.',
  },
  {
    id: 'astral_grasslands',
    name: 'Astral Grasslands',
    act: 3,
    category: 'main',
    xPct: 37.7,
    yPct: 56.2,
    biome: 'Starlit Plains',
    bossOrTrial: 'The Starless One',
    reward: 'Starfall & Gravity Thread',
    notes: 'Luminescent meadow beneath shifting constellations. Unlocks astral sorcery.',
  },
  {
    id: 'mistveil_rivers',
    name: 'Mistveil Rivers',
    act: 2,
    category: 'main',
    xPct: 47.7,
    yPct: 60.5,
    biome: 'Cosmic River Delta',
    bossOrTrial: 'Tide Bell Crossing',
    reward: 'Frost Veil Spell',
    notes: 'Silver tributaries crossed by stone bridges and misty riverside docks.',
  },
  {
    id: 'dim_endless_cathedral',
    name: 'Endless Cathedral',
    act: 3,
    category: 'main',
    xPct: 18.0,
    yPct: 76.2,
    biome: 'Violet Void Nave',
    bossOrTrial: 'Mirror Wanderer',
    reward: 'Celestial Key',
    notes: 'Infinite Gothic arches echoing with violet corruption and shattered glass memories.',
  },
  {
    id: 'dim_forgotten_village',
    name: 'Forgotten Village',
    act: 3,
    category: 'side',
    xPct: 34.0,
    yPct: 67.6,
    biome: 'Echoing Ruins',
    bossOrTrial: 'Time Loop Echoes',
    reward: 'Rift Step & Reality Stitch',
    notes: 'A village trapped in a repeating dusk. Align its anchors to break the loop.',
  },
  {
    id: 'forgotten_observatory',
    name: 'Forgotten Observatory',
    act: 3,
    category: 'treasure',
    xPct: 49.1,
    yPct: 79.8,
    biome: 'Clifftop Dome',
    bossOrTrial: 'Star-Vault Puzzle',
    reward: 'Vault of the Third Companion',
    notes: 'Ancient brass telescope overlooking waterfalls and chasm bridges.',
  },
  {
    id: 'sunken_mist_grove',
    name: 'Sunken Mist Grove',
    act: 5,
    category: 'main',
    xPct: 56.6,
    yPct: 45.2,
    biome: 'Ancient Toxic Swamp',
    bossOrTrial: 'Hermit of the Hollow (3 Echoing Spores)',
    reward: 'mist_rod (Earned)',
    notes: 'Firefly-lit swamp forest crossing broken cobblestone bridges over toxic mist.',
    kmMark: 14,
  },
  {
    id: 'whispering_crypts',
    name: 'Whispering Crypts',
    act: 5,
    category: 'main',
    xPct: 66.2,
    yPct: 53.6,
    biome: 'Frontier Bone Labyrinth',
    bossOrTrial: 'Crypt Warden Boss',
    reward: 'soul_dagger (Earned)',
    notes: 'Echoing mausoleum ruins swarming with restless skeletons and corrupted armor.',
    kmMark: 34,
  },
  {
    id: 'obsidian_caldera',
    name: 'Obsidian Caldera',
    act: 5,
    category: 'main',
    xPct: 78.5,
    yPct: 56.2,
    biome: 'Molten Volcanic Basin',
    bossOrTrial: 'Cinder Colossus Boss',
    reward: 'magma_mage_blade (Earned)',
    notes: 'Active magma fissure surrounded by magma golems and scorched obsidian bridges.',
    kmMark: 56,
  },
  {
    id: 'astral_spire',
    name: 'Astral Spire',
    act: 5,
    category: 'main',
    xPct: 82.1,
    yPct: 33.4,
    biome: 'Floating Sky Islands',
    bossOrTrial: 'Astral Sentinel Boss',
    reward: 'celestial_blade (Earned)',
    notes: 'Shattered stone islets drifting above the clouds connected by golden light bridges.',
    kmMark: 78,
  },
  {
    id: 'temple_first_dream',
    name: 'Temple of the First Dream',
    act: 5,
    category: 'main',
    xPct: 87.9,
    yPct: 49.0,
    biome: 'Sanctum of Dawn · 100 km',
    bossOrTrial: 'Architect of Fractures',
    reward: 'Peace_Bringer (Final Blade)',
    notes: 'The crystal sanctuary at the 100 km frontier where the First Dream began.',
    kmMark: 100,
  },
];

const CODEX_WEAPONS = [
  {
    id: 'starter_sword',
    name: 'Wanderer Blade',
    source: 'Act I · Whispering Woods',
    act: 'Act I',
    note: 'Awakened starter blade forged from worn steel. Reliable poise and balanced swings.',
  },
  {
    id: 'ice_staff',
    name: 'Frostweaver Staff',
    source: 'Act II · Thornwatch Highlands',
    act: 'Act II',
    note: 'Earned by defeating the Frost Golem inside the icy caverns and claiming the Heart of Winter.',
  },
  {
    id: 'mist_rod',
    name: 'Mist Rod',
    source: 'Act V · Sunken Mist Grove (14 km)',
    act: 'Act V',
    note: 'Gifted by the blind Hermit of the Hollow after gathering three Echoing Spores from bat-guarded shrines.',
  },
  {
    id: 'soul_dagger',
    name: 'Soul Dagger',
    source: 'Act V · Whispering Crypts (34 km)',
    act: 'Act V',
    note: 'Claimed from the fallen Crypt Warden. High critical speed and swift rift-stepping strikes.',
  },
  {
    id: 'magma_mage_blade',
    name: 'Magma Mage Blade',
    source: 'Act V · Obsidian Caldera (56 km)',
    act: 'Act V',
    note: 'Dropped by the Cinder Colossus amidst the caldera lava flows. Ignites corrupted foes.',
  },
  {
    id: 'celestial_blade',
    name: 'Celestial Blade',
    source: 'Act V · Astral Spire (78 km)',
    act: 'Act V',
    note: 'Bestowed after conquering the Astral Sentinel across the floating sky islands.',
  },
  {
    id: 'Peace_Bringer',
    name: 'Peace Bringer',
    source: 'Act V · Temple of the First Dream (100 km)',
    act: 'Act V',
    note: 'Mythic final relic earned from the Architect of Fractures at the eastern edge of Gridd.',
  },
];

const CODEX_BESTIARY = [
  { name: 'The Hollow Stag', zone: 'Whispering Woods (Act I)', desc: 'Corrupted guardian of the lantern trail whose antlers channel dream-rot.' },
  { name: 'The Gravekeeper', zone: 'Rootbound Catacombs (Act I)', desc: 'Ancient warden stalking the sunken vaults past the acid mire.' },
  { name: 'Frost Golem', zone: 'Thornwatch Caverns (Act II)', desc: 'Towering glacier construct shielding the Heart of Winter.' },
  { name: 'The Hollow Gaze', zone: 'Eye Beyond (Act IV)', desc: 'Cosmic presence fracturing Gridd between waking and the Last Dream.' },
  { name: 'Crypt Warden', zone: 'Whispering Crypts (Act V)', desc: 'Armored phantom commanding skeleton cohorts; guards the Soul Dagger.' },
  { name: 'Cinder Colossus', zone: 'Obsidian Caldera (Act V)', desc: 'Molten titan reborn in volcanic magma; guards the Magma Mage Blade.' },
  { name: 'Astral Sentinel', zone: 'Astral Spire (Act V)', desc: 'Starlight knight suspended above the cloud sea; guards the Celestial Blade.' },
  { name: 'Architect of Fractures', zone: 'Temple of the First Dream (100 km)', desc: 'Final sovereign of the 100 km Frontier; yields Peace Bringer.' },
];

const ACT_COLORS: Record<ActNumber, string> = {
  1: '#86efac',
  2: '#67e8f9',
  3: '#c4b5fd',
  4: '#fda4af',
  5: '#fcd34d',
};

const ACT_LABELS: Record<ActNumber, string> = {
  1: 'Act I',
  2: 'Act II',
  3: 'Act III',
  4: 'Act IV',
  5: 'Act V · 100 km',
};

function toInnerYPct(fullYPct: number): number {
  return ((fullYPct - CROP_TOP_PCT) / CROP_HEIGHT_PCT) * 100;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Project live 3D world coordinates (x, z) onto the painted 1672x941 map coordinate space (%).
 * Piecewise linear mapping fits Acts I–IV (x: -240..426) and the 100 km Act V Frontier (x: 426..1326).
 */
function projectPlayerToMapPct(wx: number, wz: number): { xPct: number; yPct: number } {
  if (wx <= 426) {
    const nx = (wx - -230) / (426 - -230);
    const nz = (wz - -220) / (145 - -220);
    return {
      xPct: clamp(4 + nx * 49, 2.5, 54.5),
      yPct: clamp(23 + nz * 57, 14, 86),
    };
  }
  const fx = (wx - 426) / (1326 - 426);
  const fz = (wz - -265) / (-180 - -265);
  return {
    xPct: clamp(53.5 + fx * 35.5, 53.5, 92.5),
    yPct: clamp(32 + fz * 26, 20, 74),
  };
}

function formatDistanceToRegion(px: number, pz: number, regionId: RegionId, kmMark?: number): string {
  const anchor = getRegionAnchor(regionId);
  const distUnits = Math.hypot(anchor.x - px, anchor.z - pz);
  if (distUnits < 14) return 'Here';
  if (kmMark !== undefined || anchor.x > 426 || distUnits >= 160) {
    return `${(distUnits / 9).toFixed(1)} km`;
  }
  return `${Math.round(distUnits)} m`;
}

interface WorldMapModalProps {
  open: boolean;
  hud: HudSnapshot;
  safeMode: boolean;
  showWaypointMarker: boolean;
  customWaypointRegion: RegionId | null;
  onSetWaypoint: (regionId: RegionId | null) => void;
  onFastTravel?: (regionId: RegionId) => void;
  onOpenCodexArchive: () => void;
  onOpenPortals?: () => void;
  onCodexOpenChange?: (open: boolean) => void;
  closeCodexSignal?: number;
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  open,
  hud,
  safeMode,
  showWaypointMarker,
  customWaypointRegion,
  onSetWaypoint,
  onFastTravel,
  onOpenCodexArchive,
  onOpenPortals,
  onCodexOpenChange,
  closeCodexSignal = 0,
  onClose,
}) => {
  // Lazy-load the WebP texture ONLY after the first time the player opens the map
  const [hasEverOpened, setHasEverOpened] = useState(open);
  const [imgSrc, setImgSrc] = useState<string>(safeMode ? MAP_SRC_LOW : MAP_SRC_HIGH);
  const [imgLoaded, setImgLoaded] = useState(false);

  // Filters
  const [showMain, setShowMain] = useState(true);
  const [showSide, setShowSide] = useState(true);
  const [showTreasure, setShowTreasure] = useState(true);
  const [activeActs, setActiveActs] = useState<Record<ActNumber, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
    5: true,
  });

  // Selection & Codex Drawer
  const [selectedId, setSelectedId] = useState<RegionId | null>(null);
  const [focusedId, setFocusedId] = useState<RegionId | null>(null);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexTab, setCodexTab] = useState<'weapons' | 'regions' | 'bestiary'>('weapons');

  useEffect(() => {
    onCodexOpenChange?.(codexOpen);
  }, [codexOpen, onCodexOpenChange]);

  useEffect(() => {
    if (closeCodexSignal > 0) {
      setCodexOpen(false);
    }
  }, [closeCodexSignal]);

  // Pan & Zoom state
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [vpSize, setVpSize] = useState({ w: 960, h: 480 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const vpRef = useRef({ w: 960, h: 480 });

  // Active pointers for drag & two-finger pinch
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number; midX: number; midY: number; panX: number; panY: number } | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null);

  useEffect(() => {
    if (open && !hasEverOpened) {
      setHasEverOpened(true);
    }
  }, [open, hasEverOpened]);

  useEffect(() => {
    if (hasEverOpened) {
      setImgSrc(safeMode ? MAP_SRC_LOW : MAP_SRC_HIGH);
    }
  }, [safeMode, hasEverOpened]);

  const baseSize = useMemo(() => {
    const { w, h } = vpSize;
    if (w <= 0 || h <= 0) return { w: 960, h: 434 };
    // Cover-fit inner artwork so there is zero empty void at zoom >= 1.0
    const containerAspect = w / h;
    if (containerAspect > INNER_ASPECT) {
      return { w, h: w / INNER_ASPECT };
    }
    return { w: h * INNER_ASPECT, h };
  }, [vpSize]);

  const clampPan = useCallback(
    (nx: number, ny: number, z: number) => {
      const { w, h } = vpRef.current;
      const bw = w / h > INNER_ASPECT ? w : h * INNER_ASPECT;
      const bh = bw / INNER_ASPECT;
      const maxOffsetX = Math.max(0, (bw * z - w) / 2);
      const maxOffsetY = Math.max(0, (bh * z - h) / 2);
      return {
        x: clamp(nx, -maxOffsetX, maxOffsetX),
        y: clamp(ny, -maxOffsetY, maxOffsetY),
      };
    },
    [],
  );

  const applyView = useCallback(
    (nextZoom: number, nextPanX: number, nextPanY: number) => {
      const z = clamp(nextZoom, 1, 3);
      const clamped = clampPan(nextPanX, nextPanY, z);
      zoomRef.current = z;
      panRef.current = clamped;
      setZoom(z);
      setPan(clamped);
    },
    [clampPan],
  );

  const centerOnMapPct = useCallback(
    (xPct: number, yPct: number, targetZoom?: number) => {
      const z = clamp(targetZoom ?? zoomRef.current, 1, 3);
      const { w, h } = vpRef.current;
      const bw = w / h > INNER_ASPECT ? w : h * INNER_ASPECT;
      const bh = bw / INNER_ASPECT;
      const innerY = toInnerYPct(yPct);
      const dx = (0.5 - xPct / 100) * bw * z;
      const dy = (0.5 - innerY / 100) * bh * z;
      applyView(z, dx, dy);
    },
    [applyView],
  );

  const playerMapPos = useMemo(() => projectPlayerToMapPct(hud.playerX, hud.playerZ), [hud.playerX, hud.playerZ]);

  const centerOnPlayer = useCallback(
    (targetZoom?: number) => {
      centerOnMapPct(playerMapPos.xPct, playerMapPos.yPct, targetZoom ?? Math.max(zoomRef.current, 1.35));
    },
    [centerOnMapPct, playerMapPos.xPct, playerMapPos.yPct],
  );

  const resetView = useCallback(() => {
    applyView(1, 0, 0);
  }, [applyView]);

  const visibleLandmarks = useMemo(() => {
    return LANDMARKS.filter((lm) => {
      if (!activeActs[lm.act]) return false;
      if (lm.category === 'main' && !showMain) return false;
      if (lm.category === 'side' && !showSide) return false;
      if (lm.category === 'treasure' && !showTreasure) return false;
      return true;
    });
  }, [activeActs, showMain, showSide, showTreasure]);

  const selectedLandmark = useMemo(
    () => (selectedId ? LANDMARKS.find((l) => l.id === selectedId) ?? null : null),
    [selectedId],
  );

  // Measure viewport only while open
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = viewportRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const next = { w: rect.width, h: rect.height };
        vpRef.current = next;
        setVpSize(next);
        const clamped = clampPan(panRef.current.x, panRef.current.y, zoomRef.current);
        panRef.current = clamped;
        setPan(clamped);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, [open, clampPan]);

  // Reset focused landmark and close Codex on fresh open
  useEffect(() => {
    if (!open) {
      pointersRef.current.clear();
      pinchStartRef.current = null;
      dragStartRef.current = null;
      return;
    }
    setCodexOpen(false);
    setFocusedId((prev) => prev ?? customWaypointRegion ?? hud.region ?? 'whispering_woods');
  }, [open, customWaypointRegion, hud.region]);

  // Keyboard shortcuts (active ONLY while open)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (codexOpen) {
          setCodexOpen(false);
        } else {
          onClose();
        }
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        applyView(zoomRef.current + 0.3, panRef.current.x, panRef.current.y);
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        applyView(zoomRef.current - 0.3, panRef.current.x, panRef.current.y);
      } else if (e.code === 'KeyC') {
        centerOnPlayer();
      } else if (e.code === 'KeyR') {
        resetView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, codexOpen, onClose, applyView, centerOnPlayer, resetView]);

  // Wheel zoom listener (non-passive, active ONLY while open)
  useEffect(() => {
    if (!open) return;
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.22 : -0.22;
      const nextZ = clamp(zoomRef.current + delta, 1, 3);
      const scale = nextZ / zoomRef.current;
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left - rect.width / 2;
      const cy = e.clientY - rect.top - rect.height / 2;
      const nx = cx - (cx - panRef.current.x) * scale;
      const ny = cy - (cy - panRef.current.y) * scale;
      applyView(nextZ, nx, ny);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [open, applyView]);

  // DualShock / Gamepad polling loop (active ONLY while open, since engine.tick is paused)
  const visibleLandmarksRef = useRef<WorldLandmark[]>(visibleLandmarks);
  visibleLandmarksRef.current = visibleLandmarks;
  const focusedIdRef = useRef<RegionId | null>(focusedId);
  focusedIdRef.current = focusedId;
  const selectedIdRef = useRef<RegionId | null>(selectedId);
  selectedIdRef.current = selectedId;
  const codexOpenRef = useRef(codexOpen);
  codexOpenRef.current = codexOpen;
  const customWpRef = useRef(customWaypointRegion);
  customWpRef.current = customWaypointRegion;

  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    let lastTs = performance.now();
    // Seed prev button states so holding Circle/Share when opening doesn't immediately close
    const initPrev: boolean[] = [];
    const gamepadsInit = navigator.getGamepads?.() ?? [];
    for (const gp of gamepadsInit) {
      if (gp) {
        gp.buttons.forEach((b, i) => {
          initPrev[i] = b.pressed;
        });
        break;
      }
    }
    const prevBtn = initPrev;
    let dpadCooldown = 0;

    const jumpFocus = (dirX: number, dirY: number) => {
      const list = visibleLandmarksRef.current;
      if (list.length === 0) return;
      const current = list.find((l) => l.id === focusedIdRef.current) ?? list[0];
      let best: WorldLandmark | null = null;
      let bestScore = Infinity;
      for (const lm of list) {
        if (lm.id === current.id) continue;
        const dx = lm.xPct - current.xPct;
        const dy = lm.yPct - current.yPct;
        const dot = dx * dirX + dy * dirY;
        if (dot <= 1.2) continue;
        const perp = Math.abs(dx * -dirY + dy * dirX);
        const score = Math.hypot(dx, dy) + perp * 1.1;
        if (score < bestScore) {
          bestScore = score;
          best = lm;
        }
      }
      if (!best) {
        // Wrap around horizontally or vertically if at edge
        const idx = list.findIndex((l) => l.id === current.id);
        best = list[(idx + (dirX + dirY >= 0 ? 1 : -1) + list.length) % list.length];
      }
      if (best) {
        setFocusedId(best.id);
        setSelectedId(best.id);
        centerOnMapPct(best.xPct, best.yPct);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      dpadCooldown = Math.max(0, dpadCooldown - dt);

      const gamepads = navigator.getGamepads?.() ?? [];
      let gp: Gamepad | null = null;
      for (const pad of gamepads) {
        if (pad && pad.connected) {
          gp = pad;
          break;
        }
      }

      if (gp) {
        const isPressed = (i: number) => Boolean(gp!.buttons[i]?.pressed);
        const justPressed = (i: number) => isPressed(i) && !prevBtn[i];

        // Circle / O (1) or Share/Map (8) closes Codex or Map
        if (justPressed(1) || justPressed(8)) {
          if (codexOpenRef.current) setCodexOpen(false);
          else onClose();
        }
        // Square (2) toggles Codex
        if (justPressed(2)) {
          setCodexOpen((prev) => !prev);
        }
        // Triangle (3) fast-travels if unlocked & selected, else centers on player
        if (justPressed(3) && !codexOpenRef.current) {
          const sel = selectedIdRef.current;
          if (hud.postGamePortalsUnlocked && onFastTravel && sel) {
            onFastTravel(sel);
            onClose();
          } else {
            centerOnPlayer();
          }
        }
        // Cross / X (0) selects focused pin, or toggles waypoint if already selected
        if (justPressed(0) && !codexOpenRef.current) {
          const fid = focusedIdRef.current;
          if (fid) {
            if (selectedIdRef.current === fid) {
              onSetWaypoint(customWpRef.current === fid ? null : fid);
            } else {
              setSelectedId(fid);
            }
          }
        }

        if (!codexOpenRef.current) {
          // Left Stick pan
          const ax = Math.abs(gp.axes[0] ?? 0) > 0.18 ? gp.axes[0] : 0;
          const ay = Math.abs(gp.axes[1] ?? 0) > 0.18 ? gp.axes[1] : 0;
          if (ax !== 0 || ay !== 0) {
            const speed = 420 * dt;
            applyView(zoomRef.current, panRef.current.x - ax * speed, panRef.current.y - ay * speed);
          }

          // L1/L2 zoom out, R1/R2 zoom in
          const l2 = gp.buttons[6]?.value ?? 0;
          const r2 = gp.buttons[7]?.value ?? 0;
          const zoomVel =
            (isPressed(5) || r2 > 0.25 ? 1 : 0) - (isPressed(4) || l2 > 0.25 ? 1 : 0);
          if (zoomVel !== 0) {
            applyView(zoomRef.current + zoomVel * 1.45 * dt, panRef.current.x, panRef.current.y);
          }

          // D-pad jumps between landmark pins
          if (dpadCooldown <= 0) {
            if (isPressed(12)) {
              jumpFocus(0, -1);
              dpadCooldown = 0.22;
            } else if (isPressed(13)) {
              jumpFocus(0, 1);
              dpadCooldown = 0.22;
            } else if (isPressed(14)) {
              jumpFocus(-1, 0);
              dpadCooldown = 0.22;
            } else if (isPressed(15)) {
              jumpFocus(1, 0);
              dpadCooldown = 0.22;
            }
          }
        }

        gp.buttons.forEach((b, i) => {
          prevBtn[i] = b.pressed;
        });
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [open, hud.postGamePortalsUnlocked, onFastTravel, onClose, onSetWaypoint, applyView, centerOnMapPct, centerOnPlayer]);

  // Pointer drag & two-finger pinch handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
        moved: false,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(10, dist),
        zoom: zoomRef.current,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      dragStartRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const nextZ = clamp(pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist), 1, 3);
      const dx = midX - pinchStartRef.current.midX;
      const dy = midY - pinchStartRef.current.midY;
      applyView(nextZ, pinchStartRef.current.panX + dx, pinchStartRef.current.panY + dy);
    } else if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 4) dragStartRef.current.moved = true;
      applyView(zoomRef.current, dragStartRef.current.panX + dx, dragStartRef.current.panY + dy);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
    } else if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      dragStartRef.current = {
        x: remaining.x,
        y: remaining.y,
        panX: panRef.current.x,
        panY: panRef.current.y,
        moved: true,
      };
    }
  };

  const toggleActFilter = (act: ActNumber) => {
    setActiveActs((prev) => {
      const allActive = (Object.values(prev) as boolean[]).every(Boolean);
      const onlyThis = prev[act] && (Object.entries(prev) as Array<[string, boolean]>).every(([k, v]) => Number(k) === act || !v);
      if (allActive) {
        return { 1: act === 1, 2: act === 2, 3: act === 3, 4: act === 4, 5: act === 5 };
      }
      if (onlyThis) {
        return { 1: true, 2: true, 3: true, 4: true, 5: true };
      }
      const next = { ...prev, [act]: !prev[act] };
      // Never leave zero acts visible
      if (!(Object.values(next) as boolean[]).some(Boolean)) {
        return { 1: true, 2: true, 3: true, 4: true, 5: true };
      }
      return next;
    });
  };

  const activeWaypoint = customWaypointRegion
    ? LANDMARKS.find((l) => l.id === customWaypointRegion) ?? null
    : null;

  return (
    <div
      role="dialog"
      aria-modal={open ? 'true' : undefined}
      aria-hidden={!open}
      aria-label="World Map — Gridd & 100 km Frontier"
      className={open ? 'fixed inset-0 z-50 flex flex-col bg-[#050814] text-[#f3e9d2] select-none' : 'hidden'}
    >
      {/* Top Beveled Slate-and-Gold Header Bar */}
      <header className="relative z-20 flex flex-none flex-wrap items-center justify-between gap-2 border-b-2 border-[#a88950]/80 bg-gradient-to-b from-[#0c1428] via-[#091022] to-[#070c1a] px-3 py-2 sm:px-5 sm:py-2.5 shadow-[0_6px_22px_rgba(0,0,0,0.65)]">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#d4b06b] bg-[radial-gradient(circle_at_35%_35%,#1d4ed8,#09122e_72%)] shadow-[0_0_12px_rgba(92,169,255,0.45)] sm:h-10 sm:w-10">
            <Compass className="h-5 w-5 text-[#9ceeff]" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-xs font-bold tracking-[0.11em] text-[#f7e7c1] uppercase sm:text-base">
              Fantasy of Gridd : The Last Dream
            </h2>
            <p className="truncate font-mono-tabular text-[10px] text-[#9eb4db] sm:text-[11px]">
              <span className="italic text-[#dec898]">The World Map · Gridd &amp; 100 km Frontier</span>
              <span className="mx-1.5 text-[#5a6b8c]">|</span>
              <span>{hud.coordsCompactLabel}</span>
              {activeWaypoint && (
                <>
                  <span className="mx-1.5 text-[#5a6b8c]">·</span>
                  <span className="text-[#ffd66b]">Waypoint: {activeWaypoint.name}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hud.postGamePortalsUnlocked && onOpenPortals && (
            <button
              type="button"
              onClick={onOpenPortals}
              className="hidden min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#5ad3ff]/80 bg-[#0d2842] px-3 font-display text-[11px] font-bold tracking-wider text-[#9cf4ff] uppercase sm:flex"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Portals</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCodexOpen((prev) => !prev)}
            className={`flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[4px] border-2 px-3 font-display text-[11px] font-bold tracking-[0.12em] uppercase transition ${
              codexOpen
                ? 'border-[#ffd978] bg-[#2c210e] text-[#fff0c4] shadow-[0_0_12px_rgba(255,214,107,0.3)]'
                : 'border-[#c49f59]/90 bg-[#181622] text-[#f1deb2] hover:bg-[#242031]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-[#ffd978]" />
            <span>Codex</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close World Map"
            className="flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[4px] border-2 border-[#7f6a44] bg-[#141a2b] text-[#f3e9d2] hover:border-[#d4b06b] hover:bg-[#1e2740]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Interactive Cartographic Canvas */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative flex-1 overflow-hidden bg-[#040713] touch-none cursor-grab active:cursor-grabbing"
      >
        {/* Loading indicator while lazy WebP decodes on first open */}
        {hasEverOpened && !imgLoaded && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#060a18]">
            <Compass className="h-8 w-8 animate-spin text-[#ffd978]" />
            <p className="mt-2 font-display text-xs tracking-widest text-[#d4c094] uppercase">
              Unfurling 100 km Atlas{safeMode ? ' (Safe Mode)' : ''}...
            </p>
          </div>
        )}

        {/* Transformable Map Layer (Inner artwork + pinned landmarks + live player chevron) */}
        <div
          className="absolute left-1/2 top-1/2 will-change-transform"
          style={{
            width: `${baseSize.w}px`,
            height: `${baseSize.h}px`,
            transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})`,
          }}
        >
          {/* Cropped inner artwork matching the exact 10.5% -> 90.8% map canvas band */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#050918]">
            {hasEverOpened && (
              <img
                src={imgSrc}
                alt="Cartographic map of Gridd and the 100 km Frontier"
                draggable={false}
                onLoad={() => setImgLoaded(true)}
                onError={() => {
                  if (imgSrc !== MAP_SRC_FALLBACK) setImgSrc(MAP_SRC_FALLBACK);
                }}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: `${-(CROP_TOP_PCT / CROP_HEIGHT_PCT) * 100}%`,
                  width: '100%',
                  height: `${(100 / CROP_HEIGHT_PCT) * 100}%`,
                  maxWidth: 'none',
                }}
              />
            )}
          </div>

          {/* Interactive Landmark Pins anchored over painted artwork */}
          {visibleLandmarks.map((lm) => {
            const isSelected = selectedId === lm.id;
            const isFocused = focusedId === lm.id;
            const isWaypoint = customWaypointRegion === lm.id;
            const isCurrent = hud.region === lm.id;
            const accent = ACT_COLORS[lm.act];
            const invScale = 1 / Math.max(1, zoom * 0.85);

            return (
              <button
                key={lm.id}
                type="button"
                aria-label={`${lm.name} (${ACT_LABELS[lm.act]})`}
                onClick={(e) => {
                  e.stopPropagation();
                  setFocusedId(lm.id);
                  setSelectedId(lm.id);
                }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none"
                style={{
                  left: `${lm.xPct}%`,
                  top: `${toInnerYPct(lm.yPct)}%`,
                  transform: `translate(-50%, -50%) scale(${invScale})`,
                }}
              >
                <span className="relative flex h-8 w-8 items-center justify-center rounded-full">
                  {/* Selection / Waypoint pulse ring */}
                  {(isSelected || isWaypoint || isFocused) && (
                    <span
                      className="absolute inset-0 rounded-full border-2 animate-pulse"
                      style={{
                        borderColor: isWaypoint ? '#ffd866' : isSelected ? '#7ceeff' : accent,
                        boxShadow: isWaypoint
                          ? '0 0 12px rgba(255,216,102,0.85)'
                          : '0 0 10px rgba(124,238,255,0.75)',
                      }}
                    />
                  )}
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full border transition-transform group-hover:scale-125"
                    style={{
                      backgroundColor: isWaypoint ? '#332207' : isCurrent ? '#0b2b3d' : 'rgba(8,12,24,0.86)',
                      borderColor: isWaypoint ? '#ffd866' : isSelected ? '#7ceeff' : accent,
                      boxShadow: `0 0 8px ${isWaypoint ? '#ffd866' : accent}88`,
                    }}
                  >
                    {isWaypoint ? (
                      <Flag className="h-2.5 w-2.5 text-[#ffd866]" />
                    ) : lm.category === 'treasure' ? (
                      <Gem className="h-2.5 w-2.5" style={{ color: accent }} />
                    ) : lm.category === 'side' ? (
                      <MapPin className="h-2.5 w-2.5" style={{ color: accent }} />
                    ) : (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: accent }}
                      />
                    )}
                  </span>
                </span>
              </button>
            );
          })}

          {/* Live Rotating Player Position Chevron */}
          <div
            aria-label="Your current location"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${playerMapPos.xPct}%`,
              top: `${toInnerYPct(playerMapPos.yPct)}%`,
              transform: `translate(-50%, -50%) scale(${1 / Math.max(1, zoom * 0.8)})`,
            }}
          >
            <div className="relative flex h-9 w-9 items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-[#4ce6ff]/25 ring-2 ring-[#64ecff]/80 animate-ping" />
              <div
                className="relative flex h-7 w-7 items-center justify-center rounded-full border border-[#081529] bg-[#0b2740]/90 shadow-[0_0_12px_rgba(92,238,255,0.95)]"
                style={{ transform: `rotate(${hud.headingDeg}deg)` }}
              >
                <Navigation className="h-4 w-4 -translate-y-[0.5px] fill-[#6ceeff] text-[#081529]" />
              </div>
            </div>
          </div>
        </div>

        {/* Floating Zoom & Center Controls (Bottom-Right of canvas) */}
        <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => applyView(zoomRef.current + 0.35, panRef.current.x, panRef.current.y)}
            aria-label="Zoom In"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-[#9f824e] bg-[#0c1324]/92 text-[#f4e6c3] hover:bg-[#192442]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <div className="rounded-[3px] border border-[#5f5036] bg-[#0a0f1f]/90 px-1.5 py-0.5 text-center font-mono-tabular text-[10px] text-[#e7cf98]">
            {zoom.toFixed(1)}×
          </div>
          <button
            type="button"
            onClick={() => applyView(zoomRef.current - 0.35, panRef.current.x, panRef.current.y)}
            aria-label="Zoom Out"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-[#9f824e] bg-[#0c1324]/92 text-[#f4e6c3] hover:bg-[#192442]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => centerOnPlayer()}
            title="Center on Player (C)"
            aria-label="Center on Player"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-[#54d7f7]/80 bg-[#0b2338]/92 text-[#80efff] hover:bg-[#123654]"
          >
            <Crosshair className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            title="Reset Map View (R)"
            aria-label="Reset Map View"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-[#726040] bg-[#111524]/92 text-[#d8c79e] hover:bg-[#1d2238]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Selected Landmark Detail Card */}
        {selectedLandmark && !codexOpen && (
          <div className="absolute bottom-3 left-3 z-20 w-[min(320px,calc(100%-64px))] rounded-[6px] border-2 border-[#b59454] bg-[#0a1021]/95 p-3 shadow-[0_12px_28px_rgba(0,0,0,0.8)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-[3px] border px-1.5 py-0.5 font-display text-[9px] font-bold tracking-wider uppercase"
                    style={{
                      borderColor: `${ACT_COLORS[selectedLandmark.act]}aa`,
                      color: ACT_COLORS[selectedLandmark.act],
                      backgroundColor: 'rgba(10,16,32,0.85)',
                    }}
                  >
                    {ACT_LABELS[selectedLandmark.act]}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[#9eb6dd]">
                    {formatDistanceToRegion(hud.playerX, hud.playerZ, selectedLandmark.id, selectedLandmark.kmMark)}
                  </span>
                  {selectedLandmark.kmMark !== undefined && (
                    <span className="rounded-[3px] border border-[#f5ca64]/50 bg-[#2a200d] px-1.5 py-0.5 font-mono-tabular text-[9px] text-[#ffe08a]">
                      {selectedLandmark.kmMark} km
                    </span>
                  )}
                </div>
                <h3 className="mt-1 font-display text-sm font-bold text-[#f8e7be]">
                  {selectedLandmark.name}
                </h3>
                <p className="text-[11px] text-[#9bb3dc]">{selectedLandmark.biome}</p>
              </div>
              <button
                type="button"
                aria-label="Close Landmark Details"
                onClick={() => setSelectedId(null)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[4px] border border-[#4c5b78] bg-[#131b30] text-[#d9e2f5]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="mt-2 text-[11px] leading-relaxed text-[#cfd9ee]">{selectedLandmark.notes}</p>

            {(selectedLandmark.bossOrTrial || selectedLandmark.reward) && (
              <div className="mt-2 space-y-1 rounded-[4px] border border-[#3a3328] bg-[#111528] p-2 text-[11px]">
                {selectedLandmark.bossOrTrial && (
                  <div className="flex items-center gap-1.5 text-[#f7c1b8]">
                    <Skull className="h-3.5 w-3.5 shrink-0 text-[#f59a8e]" />
                    <span>{selectedLandmark.bossOrTrial}</span>
                  </div>
                )}
                {selectedLandmark.reward && (
                  <div className="flex items-center gap-1.5 text-[#ffe394]">
                    <Swords className="h-3.5 w-3.5 shrink-0 text-[#ffd262]" />
                    <span>{selectedLandmark.reward}</span>
                  </div>
                )}
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  onSetWaypoint(customWaypointRegion === selectedLandmark.id ? null : selectedLandmark.id)
                }
                className={`flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border-2 px-2.5 font-display text-[11px] font-bold tracking-wider uppercase ${
                  customWaypointRegion === selectedLandmark.id
                    ? 'border-[#ffda73] bg-[#36260d] text-[#ffeba8]'
                    : 'border-[#57d8ff]/90 bg-[#0d2c47] text-[#9df3ff] hover:bg-[#144066]'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{customWaypointRegion === selectedLandmark.id ? 'Clear Waypoint' : 'Set Waypoint'}</span>
              </button>

              {hud.postGamePortalsUnlocked && onFastTravel && (
                <button
                  type="button"
                  onClick={() => {
                    onFastTravel(selectedLandmark.id);
                    onClose();
                  }}
                  className="flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-[4px] border border-[#c4a2ff]/80 bg-[#231542] px-3 font-display text-[11px] font-bold tracking-wider text-[#e2d0ff] uppercase hover:bg-[#311d5c]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Travel</span>
                </button>
              )}
            </div>

            {!showWaypointMarker && (
              <p className="mt-1.5 text-[10px] text-[#a6926c]">
                Compass waypoint markers are hidden in Settings → HUD.
              </p>
            )}
          </div>
        )}

        {/* In-Map Codex Drawer */}
        {codexOpen && (
          <div className="absolute inset-y-0 right-0 z-30 flex w-full max-w-md flex-col border-l-2 border-[#b59454] bg-[#080e1f]/97 shadow-[-12px_0_32px_rgba(0,0,0,0.8)]">
            <div className="flex items-center justify-between border-b border-[#3f3728] px-4 py-3">
              <button
                type="button"
                onClick={() => setCodexOpen(false)}
                className="flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#a88950] bg-[#171829] px-3 font-display text-[11px] font-bold tracking-wider text-[#f7e3b5] uppercase hover:bg-[#24263f]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Map</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCodexOpen(false);
                  onOpenCodexArchive();
                }}
                className="cursor-pointer font-display text-[10px] font-bold tracking-wider text-[#8ce8ff] uppercase underline decoration-[#8ce8ff]/40 underline-offset-4"
              >
                Full Archive
              </button>
            </div>

            <div className="grid grid-cols-3 border-b border-[#2e3852] bg-[#0c142a]">
              {([
                ['weapons', 'Weapons'],
                ['regions', 'Regions'],
                ['bestiary', 'Bestiary'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCodexTab(key)}
                  className={`min-h-[40px] cursor-pointer border-b-2 font-display text-[11px] font-bold tracking-wider uppercase ${
                    codexTab === key
                      ? 'border-[#ffd873] bg-[#18213d] text-[#ffe9ae]'
                      : 'border-transparent text-[#98accf] hover:text-[#e6edf9]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
              {codexTab === 'weapons' && (
                <>
                  <p className="text-[11px] text-[#b4c5e2]">
                    Every blade and relic after the starter sword is earned through trials, quests, or boss victories across Gridd and the 100 km Frontier.
                  </p>
                  {CODEX_WEAPONS.map((w) => (
                    <div key={w.id} className="rounded-[4px] border border-[#4a4132] bg-[#11172b] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-display text-xs font-bold text-[#ffe6a3]">
                          <Swords className="h-3.5 w-3.5 text-[#ffd262]" />
                          {w.name}
                        </span>
                        <span className="rounded-[3px] border border-[#5f5036] bg-[#1e180d] px-1.5 py-0.5 text-[9px] text-[#e7cf98]">
                          {w.act}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] font-semibold text-[#87d9ff]">{w.source}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#ccd6eb]">{w.note}</p>
                    </div>
                  ))}
                </>
              )}

              {codexTab === 'regions' && (
                <>
                  {LANDMARKS.map((lm) => (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => {
                        setCodexOpen(false);
                        setFocusedId(lm.id);
                        setSelectedId(lm.id);
                        centerOnMapPct(lm.xPct, lm.yPct, Math.max(zoomRef.current, 1.7));
                      }}
                      className="w-full cursor-pointer rounded-[4px] border border-[#3a4563] bg-[#101629] p-2.5 text-left hover:border-[#b59454]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-[#f3e5c2]">{lm.name}</span>
                        <span
                          className="text-[10px] font-semibold"
                          style={{ color: ACT_COLORS[lm.act] }}
                        >
                          {ACT_LABELS[lm.act]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-[#9eb5dc]">{lm.biome}</p>
                      {lm.reward && <p className="mt-1 text-[10px] text-[#ffe08a]">Reward: {lm.reward}</p>}
                    </button>
                  ))}
                </>
              )}

              {codexTab === 'bestiary' && (
                <>
                  {CODEX_BESTIARY.map((b) => (
                    <div key={b.name} className="rounded-[4px] border border-[#4c3742] bg-[#141224] p-3">
                      <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#ffccc4]">
                        <Shield className="h-3.5 w-3.5 text-[#f28f82]" />
                        <span>{b.name}</span>
                      </div>
                      <p className="mt-0.5 text-[10px] font-semibold text-[#c6b5f5]">{b.zone}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#cfd8eb]">{b.desc}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Interactive Legend & Filter Bar */}
      <footer className="relative z-20 flex flex-none flex-wrap items-center justify-between gap-2 border-t-2 border-[#a88950]/80 bg-gradient-to-b from-[#0a1123] to-[#060916] px-2.5 py-2 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => centerOnPlayer()}
            className="flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-[4px] border border-[#5ad6f5]/80 bg-[#0d273f] px-2.5 text-[11px] font-semibold text-[#91f0ff] hover:bg-[#133859]"
          >
            <Navigation className="h-3 w-3 fill-[#64ecff] text-[#64ecff]" />
            <span>You (Player)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMain((v) => !v)}
            className={`flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 text-[11px] font-semibold transition ${
              showMain
                ? 'border-[#e6bf5e]/85 bg-[#2a210e] text-[#ffdf85]'
                : 'border-[#333c54] bg-[#0d1222] text-[#6e7b98] line-through'
            }`}
          >
            <Flag className="h-3 w-3" />
            <span>Main Quest</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSide((v) => !v)}
            className={`flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 text-[11px] font-semibold transition ${
              showSide
                ? 'border-[#b794f6]/85 bg-[#201638] text-[#d5bfff]'
                : 'border-[#333c54] bg-[#0d1222] text-[#6e7b98] line-through'
            }`}
          >
            <MapPin className="h-3 w-3" />
            <span>Side Quest</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTreasure((v) => !v)}
            className={`flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[4px] border px-2.5 text-[11px] font-semibold transition ${
              showTreasure
                ? 'border-[#d4a56a]/85 bg-[#291c0e] text-[#f5ca8a]'
                : 'border-[#333c54] bg-[#0d1222] text-[#6e7b98] line-through'
            }`}
          >
            <Gem className="h-3 w-3" />
            <span>Treasure</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {([1, 2, 3, 4, 5] as ActNumber[]).map((act) => {
            const active = activeActs[act];
            return (
              <button
                key={act}
                type="button"
                onClick={() => toggleActFilter(act)}
                className="min-h-[30px] cursor-pointer rounded-[4px] border px-2 text-[10px] font-bold tracking-wide transition sm:text-[11px]"
                style={{
                  borderColor: active ? `${ACT_COLORS[act]}aa` : '#2d354a',
                  backgroundColor: active ? 'rgba(20,28,48,0.92)' : 'rgba(10,14,26,0.75)',
                  color: active ? ACT_COLORS[act] : '#63708d',
                }}
              >
                {ACT_LABELS[act]}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
