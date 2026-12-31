import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

const LAYER_SPECS = [
  // Far layer: tiny crisp flecks, gentle fall & subtle parallax
  {
    count: 26,
    rMin: 0.9,
    rMax: 1.5,
    speedMin: 12,
    speedMax: 20,
    alphaMin: 0.22,
    alphaMax: 0.38,
    parallax: 0.07,
    windScale: 0.45,
    flutterAmpMin: 3,
    flutterAmpMax: 7,
    spriteDrawScale: 2.8,
    spriteIds: [0, 1],
  },
  // Mid layer: medium soft fluffy flakes
  {
    count: 24,
    rMin: 1.7,
    rMax: 3.0,
    speedMin: 22,
    speedMax: 36,
    alphaMin: 0.34,
    alphaMax: 0.58,
    parallax: 0.18,
    windScale: 0.85,
    flutterAmpMin: 6,
    flutterAmpMax: 14,
    spriteDrawScale: 2.6,
    spriteIds: [2, 3],
  },
  // Near bokeh layer: larger soft out-of-focus foreground flakes
  {
    count: 9,
    rMin: 3.6,
    rMax: 6.2,
    speedMin: 38,
    speedMax: 56,
    alphaMin: 0.18,
    alphaMax: 0.34,
    parallax: 0.34,
    windScale: 1.35,
    flutterAmpMin: 10,
    flutterAmpMax: 20,
    spriteDrawScale: 2.5,
    spriteIds: [4, 5],
  },
];

const MARGIN_X = 28;
const MARGIN_Y = 28;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function wrap(value, min, max) {
  const range = max - min;
  if (range <= 0) return min;
  return ((((value - min) % range) + range) % range) + min;
}

/**
 * Pre-renders tiny offscreen radial-gradient snow sprites once at startup
 * so per-frame rendering uses only ctx.drawImage() + ctx.globalAlpha (zero blur/gradient cost).
 */
function createSnowSprites() {
  if (typeof document === 'undefined') return [];

  const configs = [
    // 0: far warm ivory crisp
    { size: 20, rgb: '248, 246, 240', stops: [[0, 1], [0.34, 0.78], [0.7, 0.18], [1, 0]] },
    // 1: far winter ice-white crisp
    { size: 20, rgb: '226, 236, 250', stops: [[0, 0.96], [0.34, 0.72], [0.7, 0.16], [1, 0]] },
    // 2: mid warm ivory fluffy
    { size: 32, rgb: '248, 246, 240', stops: [[0, 0.98], [0.42, 0.64], [0.74, 0.16], [1, 0]] },
    // 3: mid winter ice-white fluffy
    { size: 32, rgb: '226, 236, 250', stops: [[0, 0.95], [0.42, 0.6], [0.74, 0.14], [1, 0]] },
    // 4: near warm ivory bokeh
    { size: 48, rgb: '248, 246, 240', stops: [[0, 0.84], [0.48, 0.56], [0.78, 0.18], [1, 0]] },
    // 5: near winter ice-white bokeh
    { size: 48, rgb: '226, 236, 250', stops: [[0, 0.8], [0.48, 0.52], [0.78, 0.16], [1, 0]] },
  ];

  return configs.map(({ size, rgb, stops }) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return c;

    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    for (let i = 0; i < stops.length; i += 1) {
      grad.addColorStop(stops[i][0], `rgba(${rgb}, ${stops[i][1]})`);
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  });
}

export default function SnowOverlay() {
  const canvasRef = useRef(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    const sprites = createSnowSprites();
    if (!sprites.length) return undefined;

    let rafId = null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let lastTime = performance.now();
    let lastScrollY = window.scrollY || 0;
    let pendingScrollDelta = 0;

    const applySize = (force) => {
      const rect = canvas.getBoundingClientRect();
      const maxViewportW = Math.max(1, Math.min(window.innerWidth || 430, 430));
      const viewportH = Math.max(1, window.innerHeight || 800);
      const rawW = rect.width > 0 ? rect.width : maxViewportW;
      const rawH = rect.height > 0 ? rect.height : viewportH;
      const nextW = Math.max(1, Math.round(Math.min(rawW, maxViewportW)));
      const nextH = Math.max(
        1,
        Math.round(rawH > viewportH + 90 ? viewportH : rawH)
      );
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      // Ignore minor height jitter from iOS Safari dynamic address bar show/hide
      if (
        !force &&
        Math.abs(nextW - width) <= 2 &&
        Math.abs(nextH - height) <= 90 &&
        nextDpr === dpr
      ) {
        return false;
      }

      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };

    applySize(true);

    // Build all 3 depth layers back-to-front (59 flakes total)
    const flakes = [];
    for (let layerIdx = 0; layerIdx < LAYER_SPECS.length; layerIdx += 1) {
      const spec = LAYER_SPECS[layerIdx];
      for (let i = 0; i < spec.count; i += 1) {
        const r = rand(spec.rMin, spec.rMax);
        const spriteIndex =
          spec.spriteIds[Math.random() < 0.68 ? 0 : spec.spriteIds.length - 1];
        flakes.push({
          x: rand(-MARGIN_X, width + MARGIN_X),
          y: rand(-MARGIN_Y, height + MARGIN_Y),
          r,
          drawSize: r * spec.spriteDrawScale,
          speedY: rand(spec.speedMin, spec.speedMax),
          baseDrift: rand(-4, 4),
          alpha: rand(spec.alphaMin, spec.alphaMax),
          parallax: spec.parallax,
          windScale: spec.windScale,
          flutterAmp: rand(spec.flutterAmpMin, spec.flutterAmpMax),
          flutterFreq: rand(0.42, 0.92),
          phase: rand(0, Math.PI * 2),
          breathFreq: rand(0.28, 0.62),
          breathPhase: rand(0, Math.PI * 2),
          sprite: sprites[spriteIndex],
        });
      }
    }

    const onScroll = () => {
      const currentY = window.scrollY || 0;
      pendingScrollDelta += currentY - lastScrollY;
      lastScrollY = currentY;
    };

    const onResize = () => {
      const changed = applySize(false);
      if (!changed) return;
      // Preserve existing flakes seamlessly without resetting positions
      for (let i = 0; i < flakes.length; i += 1) {
        flakes[i].x = wrap(flakes[i].x, -MARGIN_X, width + MARGIN_X);
        flakes[i].y = wrap(flakes[i].y, -MARGIN_Y, height + MARGIN_Y);
      }
    };

    let settleFramesLeft = 45;

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = now * 0.001;

      if (settleFramesLeft > 0) {
        settleFramesLeft -= 1;
        onResize();
      }

      // Frame-rate-independent smoothing for scroll parallax
      let stepScroll = 0;
      if (pendingScrollDelta !== 0) {
        const blend = 1 - Math.exp(-16 * dt);
        stepScroll = pendingScrollDelta * blend;
        pendingScrollDelta -= stepScroll;
        if (Math.abs(pendingScrollDelta) < 0.05) {
          stepScroll += pendingScrollDelta;
          pendingScrollDelta = 0;
        }
      }

      // Layered low-frequency organic winter wind gust
      const globalWind = Math.sin(t * 0.18) * 14 + Math.sin(t * 0.43 + 1.1) * 6;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];

        // Slow vertical buoyancy breathing + organic wind drift
        const breath = 1 + Math.sin(t * f.breathFreq + f.breathPhase) * 0.15;
        f.x += (globalWind * f.windScale + f.baseDrift) * dt;
        f.y += f.speedY * breath * dt - stepScroll * f.parallax;

        // Seamless toroidal wrapping on both horizontal and vertical boundaries
        f.x = wrap(f.x, -MARGIN_X, width + MARGIN_X);
        f.y = wrap(f.y, -MARGIN_Y, height + MARGIN_Y);

        const drawX = f.x + Math.sin(t * f.flutterFreq + f.phase) * f.flutterAmp;
        const drawY = f.y;
        const half = f.drawSize * 0.5;

        ctx.globalAlpha = f.alpha;
        ctx.drawImage(f.sprite, drawX - half, drawY - half, f.drawSize, f.drawSize);
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId !== null || document.hidden) return;
      lastTime = performance.now();
      lastScrollY = window.scrollY || 0;
      pendingScrollDelta = 0;
      rafId = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(canvas);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [prefersReduced]);

  if (prefersReduced) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-1/2 top-0 z-[15] h-screen h-[100dvh] w-full max-w-[430px] -translate-x-1/2"
    />
  );
}
