import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion';
import { Heart, Snowflake, Volume2, VolumeX } from 'lucide-react';
import { NY_2027 } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic } from '../utils/haptics.js';
import HapticButton from './HapticButton.jsx';

const TABS = [
  { id: 'year', label: NY_2027.tabYearLabel, Icon: Heart },
  { id: 'ny2027', label: NY_2027.tabNyLabel, Icon: Snowflake },
];

const TRACK_PADDING = 4;
const DEFAULT_CAPSULE_WIDTH = 236;
const DEFAULT_CAPSULE_HEIGHT = 48;
const TAP_SLOP_PX = 6;
const FILTER_ID = 'liquid-glass-lens-refract';

const LENS_SPRING = {
  type: 'spring',
  stiffness: 380,
  damping: 28,
  mass: 0.85,
};

const SPECULAR_RIM_STYLE = {
  padding: '1px',
  background:
    'linear-gradient(180deg, rgba(255, 255, 255, 0.46) 0%, rgba(255, 255, 255, 0.08) 32%, rgba(255, 255, 255, 0.05) 68%, rgba(255, 255, 255, 0.25) 100%)',
  WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  WebkitMaskComposite: 'xor',
  mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  maskComposite: 'exclude',
};

const LENS_RIM_STYLE = {
  padding: '1px',
  background:
    'linear-gradient(180deg, rgba(255, 255, 255, 0.62) 0%, rgba(255, 255, 255, 0.14) 28%, rgba(255, 255, 255, 0.07) 72%, rgba(255, 255, 255, 0.34) 100%)',
  WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  WebkitMaskComposite: 'xor',
  mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  maskComposite: 'exclude',
};

const CHROMATIC_EDGE_SHEEN_STYLE = {
  padding: '1.5px',
  background:
    'linear-gradient(135deg, rgba(145, 226, 255, 0.32) 0%, rgba(255, 255, 255, 0.06) 28%, rgba(255, 255, 255, 0.0) 52%, rgba(255, 214, 150, 0.14) 76%, rgba(242, 130, 178, 0.28) 100%)',
  WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  WebkitMaskComposite: 'xor',
  mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  maskComposite: 'exclude',
};

function useReducedTransparency() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-transparency: reduce)');
    const onChange = (e) => setReduced(e.matches);
    setReduced(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return reduced;
}

/**
 * Generates a 2D SDF rounded-capsule normal/displacement map (PNG data URL):
 * - Optical center stays strictly neutral (R=128, G=128) for razor-sharp clarity.
 * - Outer 20% perimeter bevel encodes analytical convex capsule SDF normals
 *   so <feDisplacementMap> bends & prismatically disperses icons/labels/dot passing underneath.
 */
function createCapsuleDisplacementMap(width, height) {
  if (typeof document === 'undefined' || width <= 0 || height <= 0) return '';
  try {
    const oversample = 2;
    const w = Math.max(4, Math.round(width * oversample));
    const h = Math.max(4, Math.round(height * oversample));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const img = ctx.createImageData(w, h);
    const data = img.data;

    const hx = w * 0.5;
    const hy = h * 0.5;
    const r = hy; // full stadium / pill endcap radius
    const segHalf = Math.max(0, hx - r);
    const bevel = h * 0.2; // outer 20% of pill height

    for (let y = 0; y < h; y++) {
      const py = y + 0.5 - hy;
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - hx;

        // Analytical rounded-box / capsule SDF (sdRoundedBox with radius = hy)
        const ax = Math.abs(px) - segHalf;
        const cx = ax > 0 ? ax : 0;
        const distToSpine = Math.hypot(cx, py);
        const sd = distToSpine - r; // <= 0 inside, 0 at perimeter
        const depth = -sd;

        let rChan = 128;
        let gChan = 128;

        if (depth < bevel) {
          // u = 0 where bevel meets clear center, u = 1 at outer rim
          const u = Math.max(0, Math.min(1, 1 - depth / bevel));
          // Smooth zero-seam convex refraction slope steepening toward the glass rim
          const mag = Math.pow(u, 1.75);

          let nx = 0;
          let ny = 0;
          if (ax > 0 && distToSpine > 1e-5) {
            nx = (px >= 0 ? cx : -cx) / distToSpine;
            ny = py / distToSpine;
          } else if (Math.abs(py) > 1e-5) {
            nx = 0;
            ny = py > 0 ? 1 : -1;
          }

          // Snell refraction through a convex glass dome bends rays inward (-normal)
          rChan = Math.round(128 - nx * mag * 126);
          gChan = Math.round(128 - ny * mag * 126);
        }

        const idx = (y * w + x) * 4;
        data[idx] = Math.max(0, Math.min(255, rChan));
        data[idx + 1] = Math.max(0, Math.min(255, gChan));
        data[idx + 2] = 128;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

function applyRubberband(value, min, max) {
  if (value < min) {
    const over = min - value;
    return min - (over * 0.28) / (1 + over / 36);
  }
  if (value > max) {
    const over = value - max;
    return max + (over * 0.28) / (1 + over / 36);
  }
  return value;
}

export default function TopTabBar({
  activeTab,
  onSelectTab,
  hasUnseenNy = false,
  hidden = false,
}) {
  const [muted, setMuted] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const prefersReduced = useReducedMotion();
  const prefersReducedTransparency = useReducedTransparency();

  const navRef = useRef(null);
  const animRef = useRef(null);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const initializedRef = useRef(false);

  const [metrics, setMetrics] = useState({
    trackWidth: DEFAULT_CAPSULE_WIDTH - TRACK_PADDING * 2,
    lensWidth: (DEFAULT_CAPSULE_WIDTH - TRACK_PADDING * 2) / 2,
    lensHeight: DEFAULT_CAPSULE_HEIGHT - TRACK_PADDING * 2,
  });

  const activeIndex = activeTab === 'ny2027' ? 1 : 0;
  const maxX = Math.max(0, metrics.trackWidth - metrics.lensWidth);
  const showNyDot = hasUnseenNy && activeTab !== 'ny2027';

  // Live horizontal position of the movable glass droplet
  const lensX = useMotionValue(activeIndex * metrics.lensWidth);
  const inverseLensX = useTransform(lensX, (v) => -v);

  // Liquid surface-tension stretch driven by live lensX velocity
  const rawVelocity = useVelocity(lensX);
  const smoothVelocity = useSpring(rawVelocity, {
    stiffness: 310,
    damping: 24,
    mass: 0.5,
  });
  const pressScale = useSpring(1, {
    stiffness: 460,
    damping: 30,
    mass: 0.6,
  });

  const lensScaleX = useTransform([smoothVelocity, pressScale], ([vel, p]) => {
    if (prefersReduced) return 1;
    const norm = Math.min(Math.abs(vel) / 1050, 1);
    return p * (1 + norm * 0.14);
  });

  const lensScaleY = useTransform([smoothVelocity, pressScale], ([vel, p]) => {
    if (prefersReduced) return 1;
    const norm = Math.min(Math.abs(vel) / 1050, 1);
    return p * (1 - norm * 0.08);
  });

  // Measure capsule geometry on mount & resize
  useEffect(() => {
    const el = navRef.current;
    if (!el) return undefined;

    const updateMetrics = () => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const trackWidth = Math.max(120, Math.round(rect.width - TRACK_PADDING * 2));
      const lensHeight = Math.max(28, Math.round(rect.height - TRACK_PADDING * 2));
      const lensWidth = trackWidth / 2;
      setMetrics((prev) =>
        prev.trackWidth === trackWidth &&
        prev.lensWidth === lensWidth &&
        prev.lensHeight === lensHeight
          ? prev
          : { trackWidth, lensWidth, lensHeight }
      );
    };

    updateMetrics();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(updateMetrics);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Generate procedural SDF displacement map once per lens size
  const dispMapUrl = useMemo(() => {
    if (prefersReducedTransparency) return '';
    return createCapsuleDisplacementMap(metrics.lensWidth, metrics.lensHeight);
  }, [metrics.lensWidth, metrics.lensHeight, prefersReducedTransparency]);

  // Subscribe to audioManager mute state
  useEffect(() => {
    return audioManager.subscribe((state) => {
      setMuted(state.muted);
    });
  }, []);

  // Animate lens to target index
  const snapToIndex = useCallback(
    (targetIdx, velocity = 0) => {
      const targetX = targetIdx === 1 ? maxX : 0;
      animRef.current?.stop();
      if (prefersReduced) {
        lensX.set(targetX);
        return;
      }
      animRef.current = animate(lensX, targetX, {
        ...LENS_SPRING,
        velocity,
      });
    },
    [lensX, maxX, prefersReduced]
  );

  // Keep droplet synced when activeTab changes externally or geometry resizes
  useEffect(() => {
    if (dragRef.current?.isDragging) return;
    const targetX = activeIndex === 1 ? maxX : 0;
    if (!initializedRef.current) {
      initializedRef.current = true;
      lensX.set(targetX);
      return;
    }
    snapToIndex(activeIndex, 0);
  }, [activeIndex, maxX, lensX, snapToIndex]);

  useEffect(() => {
    return () => {
      animRef.current?.stop();
    };
  }, []);

  const commitTab = useCallback(
    (tabId) => {
      if (tabId === activeTab) return;
      triggerLightHaptic();
      audioManager.playSfx('tap');
      onSelectTab(tabId);
    },
    [activeTab, onSelectTab]
  );

  const handleToggleAudio = () => {
    audioManager.toggleMute();
  };

  const handlePointerDown = (e) => {
    if (hidden) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const navEl = navRef.current;
    if (!navEl) return;

    animRef.current?.stop();
    try {
      navEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    const rect = navEl.getBoundingClientRect();
    const localX = e.clientX - rect.left - TRACK_PADDING;
    const currentLensX = lensX.get();
    const startedOnLens =
      localX >= currentLensX - 6 && localX <= currentLensX + metrics.lensWidth + 6;

    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startLensX: currentLensX,
      startedOnLens,
      rectLeft: rect.left,
      isDragging: false,
      samples: [{ x: currentLensX, t: performance.now() }],
    };

    setIsPressed(true);
    if (!prefersReduced) {
      pressScale.set(1.028);
    }
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;

    if (!drag.isDragging) {
      if (Math.hypot(dx, dy) < TAP_SLOP_PX) return;
      drag.isDragging = true;
    }

    const rawX = drag.startedOnLens
      ? drag.startLensX + dx
      : e.clientX - drag.rectLeft - TRACK_PADDING - metrics.lensWidth * 0.5;

    const nextX = applyRubberband(rawX, 0, maxX);
    lensX.set(nextX);

    const now = performance.now();
    drag.samples.push({ x: nextX, t: now });
    // Keep only samples within the last 90ms for responsive release velocity
    while (drag.samples.length > 2 && now - drag.samples[0].t > 90) {
      drag.samples.shift();
    }
  };

  const finishPointer = (e, cancelled) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    try {
      navRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Already released
    }

    setIsPressed(false);
    pressScale.set(1);

    if (cancelled) {
      snapToIndex(activeIndex, 0);
      return;
    }

    suppressClickRef.current = true;
    requestAnimationFrame(() => {
      suppressClickRef.current = false;
    });

    if (!drag.isDragging) {
      // Short tap (< 6px): immediately spring to the tapped tab
      const rect = navRef.current?.getBoundingClientRect();
      const relX = rect ? e.clientX - rect.left - TRACK_PADDING : 0;
      const tappedIdx = relX >= metrics.trackWidth * 0.5 ? 1 : 0;
      snapToIndex(tappedIdx, 0);
      commitTab(TABS[tappedIdx].id);
      return;
    }

    // Compute release velocity from recent drag samples
    let vx = 0;
    const samples = drag.samples;
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt > 0.004) {
        vx = (last.x - first.x) / dt;
      }
    } else {
      vx = lensX.getVelocity();
    }

    // Clamp extreme velocity spikes for natural snap
    vx = Math.max(-2200, Math.min(2200, vx));

    const currentX = lensX.get();
    const projectedX = currentX + vx * 0.08;
    const targetIdx = projectedX >= maxX * 0.5 ? 1 : 0;

    snapToIndex(targetIdx, vx);
    commitTab(TABS[targetIdx].id);
  };

  const handleButtonClick = (tabIdx) => {
    if (suppressClickRef.current) return;
    snapToIndex(tabIdx, 0);
    commitTab(TABS[tabIdx].id);
  };

  const useOpticalRefraction = !prefersReducedTransparency && Boolean(dispMapUrl);

  const capsuleGlassStyle = prefersReducedTransparency
    ? {
        background: '#18181B',
        border: '1px solid rgba(243, 239, 230, 0.16)',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
      }
    : {
        background:
          'linear-gradient(180deg, rgba(28, 28, 34, 0.72) 0%, rgba(15, 15, 19, 0.78) 100%)',
        backdropFilter: 'blur(18px) saturate(165%)',
        WebkitBackdropFilter: 'blur(18px) saturate(165%)',
        boxShadow: [
          'inset 0 1px 0.5px rgba(255, 255, 255, 0.22)',
          'inset 0 -1px 0.5px rgba(255, 255, 255, 0.11)',
          'inset 0 6px 12px rgba(255, 255, 255, 0.03)',
          'inset 0 -6px 12px rgba(0, 0, 0, 0.3)',
          '0 12px 32px rgba(0, 0, 0, 0.48)',
          '0 2px 8px rgba(0, 0, 0, 0.32)',
        ].join(', '),
      };

  const dropletGlassStyle = prefersReducedTransparency
    ? {
        background: '#2C2C33',
        border: '1px solid rgba(243, 239, 230, 0.22)',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
      }
    : {
        background:
          'linear-gradient(180deg, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0.04) 38%, rgba(18, 18, 24, 0.36) 72%, rgba(255, 255, 255, 0.08) 100%)',
        backdropFilter: 'blur(2.5px) saturate(190%) brightness(1.08)',
        WebkitBackdropFilter: 'blur(2.5px) saturate(190%) brightness(1.08)',
        boxShadow: [
          'inset 0 1px 0.5px rgba(255, 255, 255, 0.42)',
          'inset 0 -1px 0.5px rgba(255, 255, 255, 0.22)',
          'inset 0 0 6px rgba(0, 0, 0, 0.45)',
          '0 4px 14px rgba(0, 0, 0, 0.44)',
          '0 1px 3px rgba(0, 0, 0, 0.32)',
        ].join(', '),
      };

  const renderTabContent = (tab, bright) => {
    const Icon = tab.Icon;
    const isNy = tab.id === 'ny2027';
    return (
      <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
        <Icon
          className={`h-[15px] w-[15px] shrink-0 ${
            bright ? 'text-white' : 'text-[#F3EFE6]/65'
          }`}
          strokeWidth={bright ? 1.8 : 1.6}
          aria-hidden="true"
        />
        <span
          className={`text-[13px] font-medium tracking-[-0.01em] ${
            bright ? 'text-white' : 'text-[#F3EFE6]/62'
          }`}
        >
          {tab.label}
        </span>
        {isNy && showNyDot && (
          <span
            aria-label={bright ? undefined : 'Новый раздел'}
            aria-hidden={bright || undefined}
            className="h-[6px] w-[6px] shrink-0 rounded-full bg-[#D94B4B]"
            style={{
              boxShadow: bright
                ? '0 0 8px rgba(217, 75, 75, 0.95), 0 0 3px rgba(255, 160, 160, 0.8)'
                : '0 0 7px rgba(184, 92, 92, 0.85)',
            }}
          />
        )}
      </span>
    );
  };

  return (
    <motion.div
      aria-hidden={hidden || undefined}
      animate={{
        opacity: hidden ? 0 : 1,
        y: hidden ? -10 : 0,
        scale: hidden ? 0.96 : 1,
      }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto flex max-w-[430px] items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]"
    >
      {/* Inline SVG filter: SDF capsule displacement + 3-channel prismatic RGB dispersion */}
      <svg
        aria-hidden="true"
        focusable="false"
        width="0"
        height="0"
        style={{
          position: 'absolute',
          width: 0,
          height: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <defs>
          {useOpticalRefraction && (
            <filter
              id={FILTER_ID}
              x="0"
              y="0"
              width={metrics.lensWidth}
              height={metrics.lensHeight}
              filterUnits="userSpaceOnUse"
              primitiveUnits="userSpaceOnUse"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={dispMapUrl}
                x="0"
                y="0"
                width={metrics.lensWidth}
                height={metrics.lensHeight}
                preserveAspectRatio="none"
                result="disp"
              />

              {/* Red channel — strongest prismatic bend */}
              <feDisplacementMap
                in="SourceGraphic"
                in2="disp"
                scale="17"
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispR"
              />
              <feColorMatrix
                in="dispR"
                type="matrix"
                values="1 0 0 0 0
                        0 0 0 0 0
                        0 0 0 0 0
                        0 0 0 1 0"
                result="chanR"
              />

              {/* Green channel — medium optical bend */}
              <feDisplacementMap
                in="SourceGraphic"
                in2="disp"
                scale="13.5"
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispG"
              />
              <feColorMatrix
                in="dispG"
                type="matrix"
                values="0 0 0 0 0
                        0 1 0 0 0
                        0 0 0 0 0
                        0 0 0 1 0"
                result="chanG"
              />

              {/* Blue channel — tightest bend */}
              <feDisplacementMap
                in="SourceGraphic"
                in2="disp"
                scale="10"
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispB"
              />
              <feColorMatrix
                in="dispB"
                type="matrix"
                values="0 0 0 0 0
                        0 0 0 0 0
                        0 0 1 0 0
                        0 0 0 1 0"
                result="chanB"
              />

              {/* Screen-blend R + G + B back into full color with chromatic bevel fringes */}
              <feBlend in="chanR" in2="chanG" mode="screen" result="rg" />
              <feBlend in="rg" in2="chanB" mode="screen" />
            </filter>
          )}
        </defs>
      </svg>

      {/* Base Capsule: Floating Liquid Glass Tab Bar */}
      <nav
        ref={navRef}
        aria-label="Разделы сайта"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, false)}
        onPointerCancel={(e) => finishPointer(e, true)}
        style={capsuleGlassStyle}
        className={`relative flex h-12 w-[236px] select-none items-center rounded-full p-1 touch-none ${
          hidden ? 'pointer-events-none' : 'pointer-events-auto cursor-grab active:cursor-grabbing'
        }`}
      >
        {/* Ultra-thin 1px specular gradient rim (brighter top & bottom, softer sides) */}
        {!prefersReducedTransparency && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={SPECULAR_RIM_STYLE}
          />
        )}

        {/* Subtle vertical top/bottom inner edge refraction highlight */}
        {!prefersReducedTransparency && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 top-[1px] h-[1px] rounded-full bg-gradient-to-r from-transparent via-white/35 to-transparent"
          />
        )}

        {/* Layer A: Base dimmed tab items */}
        <div className="relative z-10 grid h-full w-full grid-cols-2 items-center">
          {TABS.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                tabIndex={hidden ? -1 : 0}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleButtonClick(idx)}
                className="relative flex h-full w-full items-center justify-center rounded-full transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B85C5C]"
              >
                {renderTabContent(tab, false)}
              </button>
            );
          })}
        </div>

        {/* Layer B: Movable Convex Liquid Glass Droplet / Lens */}
        <motion.div
          aria-hidden="true"
          style={{
            x: lensX,
            scaleX: lensScaleX,
            scaleY: lensScaleY,
            width: metrics.lensWidth,
            height: metrics.lensHeight,
            transformOrigin: 'center center',
            willChange: 'transform',
            ...dropletGlassStyle,
          }}
          className="pointer-events-none absolute left-1 top-1 z-20 overflow-hidden rounded-full"
        >
          {/* Optical refraction layer: inversely-translated full-brightness tab strip */}
          <div
            style={{
              width: metrics.lensWidth,
              height: metrics.lensHeight,
              filter: useOpticalRefraction ? `url(#${FILTER_ID})` : undefined,
            }}
            className="relative overflow-hidden rounded-full"
          >
            <motion.div
              style={{
                x: inverseLensX,
                width: metrics.trackWidth,
                height: metrics.lensHeight,
                willChange: 'transform',
              }}
              className="grid grid-cols-2 items-center"
            >
              {TABS.map((tab) => (
                <div
                  key={tab.id}
                  className="flex h-full w-full items-center justify-center"
                >
                  {renderTabContent(tab, true)}
                </div>
              ))}
            </motion.div>
          </div>

          {/* Subtle chromatic edge sheen along the bevel */}
          {!prefersReducedTransparency && (
            <span
              className="pointer-events-none absolute inset-0 rounded-full transition-opacity duration-150"
              style={{
                ...CHROMATIC_EDGE_SHEEN_STYLE,
                opacity: isPressed ? 0.95 : 0.65,
              }}
            />
          )}

          {/* Crisp glossy specular gradient rim on the lens */}
          {!prefersReducedTransparency && (
            <span
              className="pointer-events-none absolute inset-0 rounded-full"
              style={LENS_RIM_STYLE}
            />
          )}

          {/* Top glossy Fresnel specular ridge */}
          {!prefersReducedTransparency && (
            <span className="pointer-events-none absolute inset-x-3 top-[1px] h-[1px] rounded-full bg-gradient-to-r from-transparent via-white/55 to-transparent" />
          )}

          {/* Subtle bottom Fresnel bounce highlight */}
          {!prefersReducedTransparency && (
            <span className="pointer-events-none absolute inset-x-4 bottom-[1px] h-[1px] rounded-full bg-gradient-to-r from-transparent via-white/25 to-transparent" />
          )}
        </motion.div>
      </nav>

      {/* AudioToggle button styled to match the smoky Liquid Glass + 1px specular rim */}
      <HapticButton
        onClick={handleToggleAudio}
        haptic="light"
        tabIndex={hidden ? -1 : 0}
        whileTap={hidden || prefersReduced ? undefined : { scale: 0.92 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        aria-label={muted ? 'Включить музыку' : 'Выключить музыку'}
        aria-pressed={muted}
        style={capsuleGlassStyle}
        className={`relative flex h-12 w-12 items-center justify-center rounded-full text-[#F3EFE6]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C] ${
          hidden ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        {!prefersReducedTransparency && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={SPECULAR_RIM_STYLE}
          />
        )}
        {muted ? (
          <VolumeX className="relative z-10 h-[18px] w-[18px] text-[#8C877E]" strokeWidth={1.6} />
        ) : (
          <Volume2 className="relative z-10 h-[18px] w-[18px] text-[#F3EFE6]" strokeWidth={1.6} />
        )}
      </HapticButton>
    </motion.div>
  );
}
