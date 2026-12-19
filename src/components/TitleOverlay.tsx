import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Play, Settings, Shield, AlertTriangle } from 'lucide-react';

interface TitleOverlayProps {
  hasSavedGame: boolean;
  savedRegionTitle?: string;
  savedActLabel?: string;
  isFullscreen: boolean;
  fullscreenNote?: string | null;
  safeMode: boolean;
  safeModeSuggested?: boolean;
  versionLabel?: string;
  booting?: boolean;
  onContinue: () => void;
  onNewJourney: () => void;
  onOpenSettings: () => void;
  onToggleFullscreen: () => void;
  onToggleSafeMode: () => void;
}

type MenuActionId = 'resume' | 'new' | 'settings' | 'fullscreen' | 'safemode';

const ART_SRC = './assets/aistudio/1797626452678_2815dfba.jpg';

const STAR_FIELD = [
  { x: 26, y: 8, s: 1.5, d: 0.2 },
  { x: 31, y: 14, s: 2, d: 1.4 },
  { x: 36, y: 6, s: 1.4, d: 2.3 },
  { x: 42, y: 11, s: 1.8, d: 0.9 },
  { x: 47, y: 5, s: 2.2, d: 3.1 },
  { x: 52, y: 9, s: 1.4, d: 1.7 },
  { x: 58, y: 6, s: 1.9, d: 2.8 },
  { x: 63, y: 12, s: 1.6, d: 0.5 },
  { x: 68, y: 8, s: 2.1, d: 1.9 },
  { x: 72, y: 17, s: 1.5, d: 3.4 },
  { x: 34, y: 24, s: 1.6, d: 2.1 },
  { x: 66, y: 23, s: 1.8, d: 0.8 },
  { x: 49, y: 19, s: 1.3, d: 1.2 },
  { x: 56, y: 27, s: 1.4, d: 2.6 },
  { x: 40, y: 29, s: 1.5, d: 3.7 },
];

const FIREFLIES = [
  { x: 14, y: 74, d: 0.2, c: '#c8ff8c' },
  { x: 21, y: 68, d: 1.9, c: '#ffe08a' },
  { x: 28, y: 82, d: 3.1, c: '#a4ff9e' },
  { x: 74, y: 80, d: 0.8, c: '#a8ff96' },
  { x: 82, y: 71, d: 2.4, c: '#ffd982' },
  { x: 88, y: 76, d: 4.1, c: '#c4ff8f' },
];

const CompassSwordIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Compass Star */}
    <circle cx="14" cy="14" r="9.5" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
    <path
      d="M14 2.5L15.9 10.6L24 12.5L15.9 14.4L14 22.5L12.1 14.4L4 12.5L12.1 10.6L14 2.5Z"
      fill="currentColor"
      fillOpacity="0.24"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Diagonal Crossed Sword */}
    <path
      d="M7.5 21.5L21 7.5M18 7.5H21V10.5M9 17.2L11.8 20M6.8 22.2L8.7 20.3"
      stroke="#f2e6cf"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CornerStud: React.FC<{ className: string }> = ({ className }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute h-3.5 w-3.5 rotate-45 border border-[#b8975d] bg-[#142038] shadow-[0_0_8px_rgba(124,214,255,0.45)] ${className}`}
  >
    <span className="absolute inset-[3px] bg-[#96e8ff]/80" />
  </span>
);

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasSavedGame,
  savedRegionTitle,
  savedActLabel,
  isFullscreen,
  fullscreenNote,
  safeMode,
  safeModeSuggested = false,
  versionLabel = 'v0.1 BETA',
  booting = false,
  onContinue,
  onNewJourney,
  onOpenSettings,
  onToggleFullscreen,
  onToggleSafeMode,
}) => {
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [confirmChoice, setConfirmChoice] = useState<'cancel' | 'confirm'>('cancel');
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [focusedId, setFocusedId] = useState<MenuActionId>(hasSavedGame ? 'resume' : 'new');
  const [focusVisibleFromInput, setFocusVisibleFromInput] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Parallax refs (compositor-only transforms, zero React re-renders per frame)
  const skyLayerRef = useRef<HTMLDivElement | null>(null);
  const wingsLayerRef = useRef<HTMLDivElement | null>(null);
  const fgLayerRef = useRef<HTMLDivElement | null>(null);
  const targetParallax = useRef({ x: 0, y: 0 });
  const currentParallax = useRef({ x: 0, y: 0 });
  const prevPadButtons = useRef<boolean[]>(new Array(18).fill(false));
  const lastStickNav = useRef(0);

  const navOrder = useMemo<MenuActionId[]>(
    () =>
      hasSavedGame
        ? ['resume', 'new', 'settings', 'fullscreen', 'safemode']
        : ['new', 'settings', 'fullscreen', 'safemode'],
    [hasSavedGame],
  );

  // Sync default focus when save presence changes
  useEffect(() => {
    if (!hasSavedGame && focusedId === 'resume') {
      setFocusedId('new');
    }
  }, [hasSavedGame, focusedId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const parallaxActive = !safeMode && !reducedMotion;

  const triggerAction = useCallback(
    (id: MenuActionId) => {
      if (booting) return;
      if (id === 'resume') {
        if (hasSavedGame) onContinue();
      } else if (id === 'new') {
        if (hasSavedGame) {
          setConfirmChoice('cancel');
          setConfirmOverwrite(true);
        } else {
          onNewJourney();
        }
      } else if (id === 'settings') {
        onOpenSettings();
      } else if (id === 'fullscreen') {
        onToggleFullscreen();
      } else if (id === 'safemode') {
        onToggleSafeMode();
      }
    },
    [booting, hasSavedGame, onContinue, onNewJourney, onOpenSettings, onToggleFullscreen, onToggleSafeMode],
  );

  const moveFocus = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right') => {
      setFocusVisibleFromInput(true);
      if (confirmOverwrite) {
        if (dir === 'left' || dir === 'up') setConfirmChoice('cancel');
        else setConfirmChoice('confirm');
        return;
      }

      setFocusedId((prev) => {
        if (prev === 'settings' && dir === 'right') return 'fullscreen';
        if (prev === 'fullscreen' && dir === 'left') return 'settings';
        if (prev === 'settings' && dir === 'up') return 'new';
        if (prev === 'fullscreen' && dir === 'up') return 'new';
        if (prev === 'settings' && dir === 'down') return 'safemode';
        if (prev === 'fullscreen' && dir === 'down') return 'safemode';
        if (prev === 'new' && dir === 'down') return 'settings';
        if (prev === 'safemode' && dir === 'up') return 'settings';

        const idx = navOrder.indexOf(prev);
        if (idx === -1) return navOrder[0];
        if (dir === 'down' || dir === 'right') return navOrder[(idx + 1) % navOrder.length];
        return navOrder[(idx - 1 + navOrder.length) % navOrder.length];
      });
    },
    [confirmOverwrite, navOrder],
  );

  // Pointer parallax (disabled in Safe Mode / reduced motion)
  useEffect(() => {
    if (!parallaxActive) {
      targetParallax.current = { x: 0, y: 0 };
      currentParallax.current = { x: 0, y: 0 };
      if (skyLayerRef.current) skyLayerRef.current.style.transform = 'translate3d(0,0,0)';
      if (wingsLayerRef.current) wingsLayerRef.current.style.transform = 'translate3d(0,0,0)';
      if (fgLayerRef.current) fgLayerRef.current.style.transform = 'translate3d(0,0,0)';
      return;
    }

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      targetParallax.current = { x: nx, y: ny };
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [parallaxActive]);

  // Keyboard navigation + Enter/Escape support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmOverwrite) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          moveFocus('left');
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          moveFocus('right');
        } else if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (confirmChoice === 'confirm') {
            setConfirmOverwrite(false);
            onNewJourney();
          } else {
            setConfirmOverwrite(false);
          }
        } else if (e.code === 'Escape') {
          e.preventDefault();
          setConfirmOverwrite(false);
        }
        return;
      }

      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        moveFocus('up');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        moveFocus('down');
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        moveFocus('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        moveFocus('right');
      } else if ((e.code === 'Enter' || e.code === 'Space') && focusVisibleFromInput) {
        e.preventDefault();
        triggerAction(focusedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmOverwrite, confirmChoice, focusVisibleFromInput, focusedId, moveFocus, onNewJourney, triggerAction]);

  // Lightweight DualShock / Gamepad detection, menu navigation & parallax tilt loop (zero WebGL)
  useEffect(() => {
    const checkPads = () => {
      const pads = navigator.getGamepads?.() ?? [];
      return Array.from(pads).find((p) => p && p.connected) ?? null;
    };

    const initial = checkPads();
    setGamepadConnected(Boolean(initial));

    const onConnect = () => setGamepadConnected(true);
    const onDisconnect = () => setGamepadConnected(Boolean(checkPads()));
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);

    let raf = 0;
    const tick = (now: number) => {
      const pad = checkPads();
      if (pad) {
        if (!gamepadConnected) setGamepadConnected(true);

        // Subtle right/left stick parallax tilt (disabled in Safe Mode)
        if (parallaxActive) {
          const rx = Math.abs(pad.axes[2] ?? 0) > 0.14 ? pad.axes[2] : pad.axes[0] ?? 0;
          const ry = Math.abs(pad.axes[3] ?? 0) > 0.14 ? pad.axes[3] : pad.axes[1] ?? 0;
          if (Math.abs(rx) > 0.12 || Math.abs(ry) > 0.12) {
            targetParallax.current = {
              x: Math.max(-1, Math.min(1, rx)),
              y: Math.max(-1, Math.min(1, ry)),
            };
          }
        }

        const btn = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
        const pressed = (idx: number) => btn(idx) && !prevPadButtons.current[idx];

        if (pressed(12)) moveFocus('up');
        else if (pressed(13)) moveFocus('down');
        else if (pressed(14)) moveFocus('left');
        else if (pressed(15)) moveFocus('right');

        const lx = pad.axes[0] ?? 0;
        const ly = pad.axes[1] ?? 0;
        if (now - lastStickNav.current > 240) {
          if (ly < -0.58) {
            moveFocus('up');
            lastStickNav.current = now;
          } else if (ly > 0.58) {
            moveFocus('down');
            lastStickNav.current = now;
          } else if (lx < -0.58) {
            moveFocus('left');
            lastStickNav.current = now;
          } else if (lx > 0.58) {
            moveFocus('right');
            lastStickNav.current = now;
          }
        }

        if (pressed(0)) {
          setFocusVisibleFromInput(true);
          if (confirmOverwrite) {
            if (confirmChoice === 'confirm') {
              setConfirmOverwrite(false);
              onNewJourney();
            } else {
              setConfirmOverwrite(false);
            }
          } else {
            triggerAction(focusedId);
          }
        } else if (pressed(1)) {
          if (confirmOverwrite) {
            setConfirmOverwrite(false);
          }
        }

        for (let i = 0; i < prevPadButtons.current.length; i++) {
          prevPadButtons.current[i] = btn(i);
        }
      }

      if (parallaxActive) {
        const lerp = 0.08;
        currentParallax.current.x += (targetParallax.current.x - currentParallax.current.x) * lerp;
        currentParallax.current.y += (targetParallax.current.y - currentParallax.current.y) * lerp;
        const px = currentParallax.current.x;
        const py = currentParallax.current.y;
        if (skyLayerRef.current) {
          skyLayerRef.current.style.transform = `translate3d(${(-px * 8).toFixed(2)}px, ${(-py * 5).toFixed(2)}px, 0) scale(1.04)`;
        }
        if (wingsLayerRef.current) {
          wingsLayerRef.current.style.transform = `translate3d(${(-px * 16).toFixed(2)}px, ${(-py * 9).toFixed(2)}px, 0) scale(1.04)`;
        }
        if (fgLayerRef.current) {
          fgLayerRef.current.style.transform = `translate3d(${(-px * 24).toFixed(2)}px, ${(-py * 12).toFixed(2)}px, 0)`;
        }
      }

      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
  }, [
    confirmChoice,
    confirmOverwrite,
    focusedId,
    gamepadConnected,
    moveFocus,
    onNewJourney,
    parallaxActive,
    triggerAction,
  ]);

  const isFocused = (id: MenuActionId) => focusVisibleFromInput && focusedId === id;
  const focusRing =
    'ring-2 ring-[#7fefff] ring-offset-2 ring-offset-[#0a101d] shadow-[0_0_24px_rgba(110,235,255,0.45)]';

  const resumeSubtitle = hasSavedGame
    ? [savedActLabel, savedRegionTitle].filter(Boolean).join(' · ') || 'Whispering Woods'
    : 'No saved journey found';

  return (
    <div
      className="fixed inset-0 z-30 overflow-hidden bg-[#050814]"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
      }}
    >
      {/* Layer 1: Deep Moonlit Sky, Milky Way Mist & Twinkling Stars */}
      <div
        ref={skyLayerRef}
        className="pointer-events-none absolute -inset-6 will-change-transform"
        style={{
          background:
            'radial-gradient(ellipse 68% 42% at 72% 16%, rgba(164, 92, 186, 0.24), transparent 64%), radial-gradient(ellipse 56% 42% at 22% 18%, rgba(74, 108, 178, 0.26), transparent 66%), radial-gradient(ellipse 75% 36% at 50% 0%, rgba(30, 52, 104, 0.42), transparent 68%), radial-gradient(ellipse 46% 36% at 83% 44%, rgba(255, 118, 42, 0.16), transparent 72%), linear-gradient(180deg, #050814 0%, #0b1329 48%, #070b17 100%)',
        }}
      >
        {!safeMode &&
          STAR_FIELD.map((st, idx) => (
            <span
              key={idx}
              className="gridd-twinkle absolute rounded-full bg-[#e6f3ff]"
              style={{
                left: `${st.x}%`,
                top: `${st.y}%`,
                width: `${st.s}px`,
                height: `${st.s}px`,
                animationDelay: `${st.d}s`,
                boxShadow: '0 0 6px rgba(180,224,255,0.8)',
              }}
            />
          ))}
      </div>

      {/* Layer 2: Painted Left (Moon + Watchtower + Trail) & Right (Volcano + Citadel + Trail) Wings
          Cropped precisely to the outer 27% text-free margins of the user's mockup and feathered seamlessly */}
      <div
        ref={wingsLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden will-change-transform"
      >
        {!imgFailed && (
          <>
            {/* Left Wing: Eclipse Moon, Ancient Watchtower, Gnarled Tree, Warm Lantern, Cobblestone Trail */}
            <div
              className="absolute inset-y-0 left-0 overflow-hidden opacity-55 sm:opacity-85 lg:opacity-95"
              style={{
                width: 'min(48vw, calc(100vh * 1.7778 * 0.275))',
                WebkitMaskImage:
                  'linear-gradient(90deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 70%, rgba(0,0,0,0) 100%)',
                maskImage:
                  'linear-gradient(90deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 70%, rgba(0,0,0,0) 100%)',
              }}
            >
              <img
                src={ART_SRC}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full max-w-none object-cover object-left"
                style={{
                  width: 'calc(100vh * 1.7778)',
                  minWidth: '360%',
                }}
              />
            </div>

            {/* Right Wing: Milky Way Nebula, Erupting Volcano, Ruined Castle, Warm Lantern, Cobblestone Trail */}
            <div
              className="absolute inset-y-0 right-0 overflow-hidden opacity-55 sm:opacity-85 lg:opacity-95"
              style={{
                width: 'min(48vw, calc(100vh * 1.7778 * 0.275))',
                WebkitMaskImage:
                  'linear-gradient(270deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 70%, rgba(0,0,0,0) 100%)',
                maskImage:
                  'linear-gradient(270deg, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 70%, rgba(0,0,0,0) 100%)',
              }}
            >
              <img
                src={ART_SRC}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="absolute right-0 h-full max-w-none object-cover object-right"
                style={{
                  width: 'calc(100vh * 1.7778)',
                  minWidth: '360%',
                }}
              />
            </div>
          </>
        )}

        {/* Fallback painterly silhouettes if image ever fails to load */}
        {imgFailed && (
          <svg
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full opacity-80"
            aria-hidden="true"
          >
            <circle cx="240" cy="180" r="78" fill="#181f38" stroke="#b5c9e8" strokeWidth="2" />
            <path d="M120 900V430l40-35v-80h90v80l35 35v470Z" fill="#0d1424" />
            <path d="M1040 900l150-380 42-6 180 386Z" fill="#151020" />
            <path d="M1190 520l18 75-30 55 24 85" stroke="#ff7a2b" strokeWidth="5" fill="none" />
          </svg>
        )}

        {/* Subtle warm lantern glow & volcano crater flicker */}
        {!safeMode && (
          <>
            <div
              className="gridd-lantern-glow absolute hidden h-28 w-28 rounded-full sm:block"
              style={{
                left: '9%',
                top: '55%',
                background: 'radial-gradient(circle, rgba(255,176,72,0.34) 0%, transparent 70%)',
              }}
            />
            <div
              className="gridd-lantern-glow absolute hidden h-24 w-24 rounded-full sm:block"
              style={{
                right: '8%',
                top: '58%',
                animationDelay: '1.1s',
                background: 'radial-gradient(circle, rgba(255,172,68,0.3) 0%, transparent 70%)',
              }}
            />
            <div
              className="gridd-ember-glow absolute hidden h-40 w-40 rounded-full sm:block"
              style={{
                right: '11%',
                top: '27%',
                background: 'radial-gradient(circle, rgba(255,102,38,0.28) 0%, transparent 70%)',
              }}
            />
          </>
        )}
      </div>

      {/* Layer 3: Lower Cobblestone Forest Road + Ambient Fireflies + Subtle Vignette */}
      <div
        ref={fgLayerRef}
        className="pointer-events-none absolute inset-0 will-change-transform"
      >
        {/* Lower Cobblestone Road Connecting Left & Right Trails (Left Visible Beneath the Card) */}
        <svg
          viewBox="0 0 1200 220"
          preserveAspectRatio="xMidYMax slice"
          className="absolute inset-x-0 bottom-0 h-[24vh] min-h-[120px] w-full opacity-90"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="griddRoadGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#141926" stopOpacity="0" />
              <stop offset="45%" stopColor="#1f2533" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#282f3e" stopOpacity="0.92" />
            </linearGradient>
            <radialGradient id="griddWarmPoolL" cx="15%" cy="35%" r="32%">
              <stop offset="0%" stopColor="#ffae4a" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#ffae4a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="griddWarmPoolR" cx="85%" cy="35%" r="32%">
              <stop offset="0%" stopColor="#ffae4a" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#ffae4a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path
            d="M0 165 Q240 125 460 155 Q600 175 740 155 Q960 125 1200 165 L1200 220 L0 220 Z"
            fill="url(#griddRoadGrad)"
          />
          {/* Subtle cobblestone silhouettes along lower path */}
          <g fill="#394152" fillOpacity="0.45" stroke="#0d111a" strokeWidth="1.2">
            <ellipse cx="440" cy="196" rx="22" ry="7" />
            <ellipse cx="496" cy="192" rx="26" ry="8" />
            <ellipse cx="556" cy="198" rx="28" ry="8.5" />
            <ellipse cx="622" cy="194" rx="30" ry="9" />
            <ellipse cx="688" cy="198" rx="25" ry="8" />
            <ellipse cx="744" cy="194" rx="22" ry="7" />
            <ellipse cx="525" cy="176" rx="19" ry="5.5" />
            <ellipse cx="585" cy="178" rx="24" ry="6" />
            <ellipse cx="648" cy="176" rx="21" ry="5.5" />
          </g>
          <rect width="1200" height="220" fill="url(#griddWarmPoolL)" />
          <rect width="1200" height="220" fill="url(#griddWarmPoolR)" />
        </svg>

        {/* Ambient Floating Fireflies */}
        {!safeMode &&
          FIREFLIES.map((ff, i) => (
            <span
              key={i}
              className="gridd-firefly absolute h-1.5 w-1.5 rounded-full"
              style={{
                left: `${ff.x}%`,
                top: `${ff.y}%`,
                backgroundColor: ff.c,
                animationDelay: `${ff.d}s`,
                boxShadow: `0 0 10px ${ff.c}`,
              }}
            />
          ))}

        {/* Readability Center Scrim so Title & Card Always Stay Crisp */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 56% 74% at 50% 42%, rgba(5, 8, 20, 0.52) 0%, rgba(5, 8, 20, 0.22) 62%, rgba(3, 5, 14, 0.45) 100%)',
          }}
        />
      </div>

      {/* Main Content Foreground — Balanced so the Lower Cobblestone Road Stays Visible */}
      <div className="relative z-10 flex h-full w-full flex-col items-center justify-between">
        {/* Top Monument Title & Subtitle */}
        <header className="mt-[clamp(0.4rem,2.4vh,2.1rem)] flex max-w-2xl flex-col items-center px-3 text-center">
          <h1
            className="gridd-title-silver font-display font-bold leading-none tracking-[0.06em]"
            style={{ fontSize: 'clamp(1.75rem, 5.2vw, 3.85rem)' }}
          >
            FANTASY OF GRIDD
          </h1>

          {/* Ornate Diamond Divider */}
          <div className="my-[clamp(0.3rem,0.9vh,0.65rem)] flex w-full max-w-[320px] items-center gap-3">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#96b0cc]/75 to-[#d4be92]" />
            <span className="h-2 w-2 rotate-45 border border-[#b9d9f5] bg-[#162844]" />
            <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#96b0cc]/75 to-[#d4be92]" />
          </div>

          <p
            className="font-display font-medium uppercase text-[#dbe7f7]"
            style={{
              fontSize: 'clamp(0.85rem, 1.8vw, 1.45rem)',
              letterSpacing: '0.26em',
              textShadow: '0 2px 10px rgba(0,0,0,0.85)',
            }}
          >
            The Last Dream
          </p>

          <p
            className="mt-[clamp(0.3rem,1vh,0.75rem)] max-w-md italic leading-snug text-[#cdd7ea]"
            style={{
              fontSize: 'clamp(0.68rem, 1.2vw, 0.88rem)',
              textShadow: '0 2px 8px rgba(0,0,0,0.9)',
            }}
          >
            Awaken beneath the sleeping boughs of Whispering Woods.
            <br />
            Do not let The Hollow Gaze see you remember.
          </p>
        </header>

        {/* Center Compact Beveled Slate-and-Gold Menu Card */}
        <section
          aria-label="Main Menu"
          className="gridd-menu-card relative my-auto w-full rounded-[6px] border-2 border-[#7c6540]/90"
          style={{
            maxWidth: 'clamp(300px, 90vw, 490px)',
            padding: 'clamp(0.75rem, 2.2vh, 1.35rem)',
          }}
        >
          {/* Decorative Antique Gold Corner Diamond Rivets */}
          <CornerStud className="-top-2 -left-2" />
          <CornerStud className="-top-2 -right-2" />
          <CornerStud className="-bottom-2 -left-2" />
          <CornerStud className="-bottom-2 -right-2" />

          <div className="flex flex-col" style={{ gap: 'clamp(0.5rem, 1.2vh, 0.78rem)' }}>
            {/* RESUME JOURNEY (Primary Glowing Button, Dimmed Cleanly If No Save Exists) */}
            <button
              type="button"
              disabled={booting || !hasSavedGame}
              onClick={() => triggerAction('resume')}
              onMouseEnter={() => {
                if (hasSavedGame) setFocusedId('resume');
              }}
              className={`group flex w-full items-center justify-between rounded-[5px] border px-4 text-left transition-all duration-150 focus-visible:outline-none ${
                hasSavedGame
                  ? 'gridd-resume-btn cursor-pointer border-[#58d2ff]/90 text-white active:scale-[0.99]'
                  : 'cursor-not-allowed border-[#2c364d] bg-[#0e1422]/75 text-[#6d7a94] opacity-55'
              } ${isFocused('resume') && hasSavedGame ? focusRing : ''}`}
              style={{
                minHeight: 'clamp(50px, 7.6vh, 66px)',
                paddingTop: 'clamp(0.45rem, 1vh, 0.7rem)',
                paddingBottom: 'clamp(0.45rem, 1vh, 0.7rem)',
              }}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center ${
                    hasSavedGame ? 'text-[#89ecff] drop-shadow-[0_0_10px_rgba(92,226,255,0.8)]' : 'text-[#55617a]'
                  }`}
                >
                  <Play className="h-7 w-7 fill-current" />
                </span>
                <div className="min-w-0">
                  <span
                    className="block truncate font-display font-bold tracking-[0.06em] uppercase"
                    style={{ fontSize: 'clamp(0.85rem, 1.75vw, 1.12rem)' }}
                  >
                    {booting && hasSavedGame ? 'Entering Gridd...' : 'Resume Journey'}
                  </span>
                  <span
                    className={`block truncate text-[11px] ${
                      hasSavedGame ? 'text-[#b5e9ff]' : 'text-[#66738e]'
                    }`}
                  >
                    {resumeSubtitle}
                  </span>
                </div>
              </div>
              <span
                className={`ml-2 shrink-0 font-display text-[11px] font-semibold tracking-[0.14em] uppercase whitespace-nowrap ${
                  hasSavedGame ? 'text-[#7ceeff]' : 'text-[#57647d]'
                }`}
              >
                {hasSavedGame ? 'Resume' : 'Empty'}
              </span>
            </button>

            {/* NEW JOURNEY (Compass + Crossed Sword Icon, Confirmation Before Overwrite) */}
            <button
              type="button"
              disabled={booting}
              onClick={() => triggerAction('new')}
              onMouseEnter={() => setFocusedId('new')}
              className={`gridd-bronze-btn flex w-full cursor-pointer items-center justify-between rounded-[5px] border border-[#8e7448]/75 px-4 text-left text-[#f2ece0] transition-all duration-150 hover:border-[#c8a66a] active:scale-[0.99] disabled:opacity-55 focus-visible:outline-none ${
                isFocused('new') ? focusRing : ''
              }`}
              style={{
                minHeight: 'clamp(48px, 7.2vh, 62px)',
                paddingTop: 'clamp(0.45rem, 0.9vh, 0.65rem)',
                paddingBottom: 'clamp(0.45rem, 0.9vh, 0.65rem)',
              }}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <CompassSwordIcon className="h-8 w-8 shrink-0 text-[#c9d8eb]" />
                <div className="min-w-0">
                  <span
                    className="block truncate font-display font-bold tracking-[0.06em] uppercase"
                    style={{ fontSize: 'clamp(0.84rem, 1.7vw, 1.08rem)' }}
                  >
                    {booting && !hasSavedGame ? 'Entering Gridd...' : 'New Journey'}
                  </span>
                  <span className="block truncate text-[11px] text-[#b4becf]">
                    Act I · Whispering Woods
                  </span>
                </div>
              </div>
              <span className="ml-2 shrink-0 font-display text-[11px] font-semibold tracking-[0.14em] text-[#7be7ff] uppercase whitespace-nowrap">
                Begin
              </span>
            </button>

            {/* Side-by-Side SETTINGS & FULLSCREEN */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={booting}
                onClick={() => triggerAction('settings')}
                onMouseEnter={() => setFocusedId('settings')}
                className={`gridd-bronze-btn flex w-full cursor-pointer items-center justify-center gap-2 rounded-[5px] border border-[#7c6642]/75 px-3 font-display text-xs font-bold tracking-[0.1em] text-[#e6edf7] uppercase transition-all duration-150 hover:border-[#b8975d] hover:text-white active:scale-[0.99] disabled:opacity-55 focus-visible:outline-none ${
                  isFocused('settings') ? focusRing : ''
                }`}
                style={{ minHeight: 'clamp(44px, 5.8vh, 50px)' }}
              >
                <Settings className="h-4 w-4 shrink-0 text-[#b4c4da]" />
                <span className="whitespace-nowrap">Settings</span>
              </button>

              <button
                type="button"
                disabled={booting}
                onClick={() => triggerAction('fullscreen')}
                onMouseEnter={() => setFocusedId('fullscreen')}
                className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-[5px] border px-3 font-display text-xs font-bold tracking-[0.1em] uppercase transition-all duration-150 active:scale-[0.99] disabled:opacity-55 focus-visible:outline-none ${
                  isFullscreen
                    ? 'border-[#58d2ff] bg-[#14304c]/95 text-[#a6f2ff] shadow-[0_0_16px_rgba(78,214,255,0.28)]'
                    : 'gridd-bronze-btn border-[#588cb3]/80 text-[#e6f0fb] hover:border-[#78c8f5] hover:text-white'
                } ${isFocused('fullscreen') ? focusRing : ''}`}
                style={{ minHeight: 'clamp(44px, 5.8vh, 50px)' }}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4 shrink-0 text-[#7ceeff]" />
                ) : (
                  <Maximize2 className="h-4 w-4 shrink-0 text-[#a4cef0]" />
                )}
                <span className="whitespace-nowrap">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
              </button>
            </div>

            {/* Subtle Horizontal Gold Hairline Above Safe Mode */}
            <div className="my-0.5 h-[1px] w-full bg-gradient-to-r from-transparent via-[#75603e]/60 to-transparent" />

            {/* SAFE MODE / LOW-RAM BOOT Toggle Row */}
            <button
              type="button"
              role="switch"
              aria-checked={safeMode}
              disabled={booting}
              onClick={() => triggerAction('safemode')}
              onMouseEnter={() => setFocusedId('safemode')}
              className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-[5px] border px-3.5 text-left transition-all duration-150 active:scale-[0.995] disabled:opacity-55 focus-visible:outline-none ${
                safeMode
                  ? 'border-[#d6a95e]/90 bg-[#261d12]/90 text-[#ffe6be]'
                  : 'border-[#40495d]/75 bg-[#0f1522]/85 text-[#dbe3f2] hover:border-[#697896]'
              } ${isFocused('safemode') ? focusRing : ''}`}
              style={{
                minHeight: 'clamp(44px, 6.2vh, 54px)',
                paddingTop: '0.45rem',
                paddingBottom: '0.45rem',
              }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Shield
                  className={`h-5 w-5 shrink-0 ${safeMode ? 'text-[#f2c46d]' : 'text-[#9cb0cc]'}`}
                />
                <div className="min-w-0">
                  <span className="block truncate font-display text-[11px] font-bold tracking-[0.07em] uppercase sm:text-xs">
                    Safe Mode / Low-RAM Boot
                  </span>
                  <span
                    className={`block truncate text-[10px] ${
                      safeMode ? 'text-[#e8cb92]' : 'text-[#95a4bf]'
                    }`}
                  >
                    {safeMode
                      ? safeModeSuggested
                        ? 'Auto-enabled for 3–4 GB RAM device (Itel P70)'
                        : 'Low preset & low-memory boot forced'
                      : 'Recommended for 3–4 GB phones (Itel P70 / Vista Tab 30)'}
                  </span>
                </div>
              </div>

              {/* Sliding Pill Toggle Switch */}
              <span
                className={`relative inline-flex h-6 w-[58px] shrink-0 items-center rounded-full border transition-colors ${
                  safeMode
                    ? 'border-[#f2c46d] bg-[#4a3517]'
                    : 'border-[#48556e] bg-[#1a2233]'
                }`}
              >
                <span
                  className={`absolute h-4 w-4 rounded-full shadow transition-transform duration-150 ${
                    safeMode
                      ? 'translate-x-[35px] bg-[#ffd985]'
                      : 'translate-x-[3px] bg-[#95a4bd]'
                  }`}
                />
                <span
                  className={`w-full font-mono-tabular text-[9px] font-bold tracking-wider uppercase ${
                    safeMode ? 'pl-2 text-left text-[#ffe6be]' : 'pr-2 text-right text-[#b5c2d9]'
                  }`}
                >
                  {safeMode ? 'ON' : 'OFF'}
                </span>
              </span>
            </button>

            {fullscreenNote && (
              <p
                role="status"
                className="rounded border border-[#8c6b39]/80 bg-[#1a130b]/92 px-3 py-2 text-center text-[11px] leading-snug text-[#f5cf8a]"
              >
                {fullscreenNote}
              </p>
            )}
          </div>
        </section>

        {/* Bottom Safe Margin — Keeps Cobblestone Road Clear & Shows DualShock Badges ONLY When Connected */}
        <footer className="relative flex min-h-[clamp(2.2rem,5vh,3.4rem)] w-full items-end justify-center pb-0.5 text-center">
          {gamepadConnected ? (
            <div className="flex items-center gap-4 text-[11px] font-medium tracking-wide text-[#dce7f7] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#62d6ff]/80 bg-[#0d1c30]/90 font-mono-tabular text-[10px] font-bold text-[#8ef0ff]">
                  ✕
                </span>
                <span>Confirm</span>
              </span>
              {confirmOverwrite && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#ff7c8f]/80 bg-[#2a111a]/90 font-mono-tabular text-[10px] font-bold text-[#ffb0bc]">
                    ○
                  </span>
                  <span>Back</span>
                </span>
              )}
            </div>
          ) : (
            <p className="text-[10px] tracking-[0.08em] text-[#b4c2d9]/75 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              Touch Controls or DualShock Controller Ready
            </p>
          )}

          {/* Subtle Production Version Badge */}
          <span
            aria-label={`Version ${versionLabel}`}
            className="pointer-events-none absolute right-1 bottom-0.5 rounded-[3px] border border-[#7c6540]/55 bg-[#0a0f1e]/75 px-2 py-0.5 font-mono-tabular text-[9px] font-medium tracking-[0.12em] text-[#d9c496]/85 uppercase"
          >
            {versionLabel}
          </span>
        </footer>
      </div>

      {/* Overwrite Existing Save Confirmation Dialog */}
      {confirmOverwrite && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="overwrite-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060f]/80 p-5"
        >
          <div className="gridd-menu-card relative w-full max-w-sm rounded-[6px] border-2 border-[#a88246] p-5 text-center">
            <CornerStud className="-top-1.5 -left-1.5" />
            <CornerStud className="-top-1.5 -right-1.5" />
            <CornerStud className="-bottom-1.5 -left-1.5" />
            <CornerStud className="-bottom-1.5 -right-1.5" />
            <AlertTriangle className="mx-auto h-7 w-7 text-[#f2c46d]" />
            <h2
              id="overwrite-title"
              className="mt-2 font-display text-base font-bold tracking-[0.08em] text-[#ffe8bd] uppercase"
            >
              Overwrite Saved Journey?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#cfd8e8]">
              Starting a new journey will replace your saved progress in{' '}
              <span className="font-semibold text-[#8eeeff]">
                {savedRegionTitle || 'Whispering Woods'}
              </span>
              .
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmOverwrite(false)}
                className={`min-h-[44px] cursor-pointer rounded-[4px] border border-[#56647d] bg-[#141b2c] px-3 font-display text-xs font-bold tracking-wider text-[#dbe4f2] uppercase transition-colors hover:bg-[#1e2840] ${
                  confirmChoice === 'cancel' && focusVisibleFromInput ? focusRing : ''
                }`}
              >
                Keep Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOverwrite(false);
                  onNewJourney();
                }}
                className={`min-h-[44px] cursor-pointer rounded-[4px] border border-[#e86942] bg-[#361614] px-3 font-display text-xs font-bold tracking-wider text-[#ffd8cb] uppercase transition-colors hover:bg-[#4a1e1a] ${
                  confirmChoice === 'confirm' && focusVisibleFromInput ? focusRing : ''
                }`}
              >
                Start Fresh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
