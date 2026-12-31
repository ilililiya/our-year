import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

// Strictly dark-editorial warm palette: ivory, soft champagne gold, dusty bordeaux/rose
const PALETTE = [
  { rgb: '243, 239, 230', core: '255, 253, 248', weight: 0.44 }, // #F3EFE6 warm ivory
  { rgb: '232, 210, 166', core: '255, 247, 226', weight: 0.38 }, // #E8D2A6 soft champagne gold
  { rgb: '201, 104, 104', core: '246, 186, 186', weight: 0.18 }, // #C96868 dusty bordeaux/rose
];

const BURST_SCHEDULE = [
  { delayMs: 0, xFrac: 0.5, yFrac: 0.27, count: 28, speedScale: 1.0 },
  { delayMs: 240, xFrac: 0.27, yFrac: 0.35, count: 25, speedScale: 0.88 },
  { delayMs: 460, xFrac: 0.73, yFrac: 0.32, count: 25, speedScale: 0.9 },
];

const AIR_DRAG_60FPS = 0.965;
const GRAVITY_PX_S2 = 66;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function pickColorIndex() {
  const r = Math.random();
  let acc = 0;
  for (let i = 0; i < PALETTE.length; i += 1) {
    acc += PALETTE[i].weight;
    if (r <= acc) return i;
  }
  return 0;
}

function createGlowSprites() {
  if (typeof document === 'undefined') return [];
  const size = 28;
  const half = size * 0.5;

  return PALETTE.map(({ rgb, core }) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return c;

    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(${core}, 1)`);
    grad.addColorStop(0.24, `rgba(${rgb}, 0.85)`);
    grad.addColorStop(0.55, `rgba(${rgb}, 0.24)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);

    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  });
}

function spawnBurst(originX, originY, count, speedScale, sparksOut, flashesOut) {
  const angleStep = (Math.PI * 2) / count;
  const baseOffset = rand(0, Math.PI * 2);

  for (let i = 0; i < count; i += 1) {
    const angle = baseOffset + i * angleStep + rand(-angleStep * 0.34, angleStep * 0.34);
    const tier = Math.random();
    // Mix of outer graceful arcs and delicate inner embers
    const speed =
      (tier < 0.22 ? rand(46, 86) : rand(88, 178)) * speedScale;

    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed - rand(14, 34);
    const colorIdx = pickColorIndex();

    sparksOut.push({
      x: originX + rand(-2, 2),
      y: originY + rand(-2, 2),
      px: originX,
      py: originY,
      vx,
      vy,
      age: 0,
      life: rand(1.42, 2.22),
      size: rand(1.25, 2.45),
      glowScale: rand(4.6, 6.8),
      alpha: rand(0.76, 1.0),
      colorIdx,
      twinkleFreq: rand(13, 24),
      twinklePhase: rand(0, Math.PI * 2),
    });
  }

  // Subtle champagne ignition ember that dissolves softly over 280ms
  flashesOut.push({
    x: originX,
    y: originY,
    age: 0,
    life: 0.28,
    radius: rand(26, 36),
  });
}

export default function MidnightSparks({ triggerSeq = 0 }) {
  const prefersReduced = useReducedMotion();
  const canvasRef = useRef(null);
  const lastTriggerRef = useRef(0);
  const [active, setActive] = useState(false);

  // Mutable simulation state shared across triggers without restarting mid-burst
  const simRef = useRef({
    pendingBursts: [],
    sparks: [],
    flashes: [],
  });

  // Queue a new 3-point burst wave whenever triggerSeq increments (> 0)
  useEffect(() => {
    if (prefersReduced || triggerSeq <= 0) return;
    if (triggerSeq === lastTriggerRef.current) return;
    lastTriggerRef.current = triggerSeq;

    const now = performance.now();
    const sim = simRef.current;

    for (let i = 0; i < BURST_SCHEDULE.length; i += 1) {
      const b = BURST_SCHEDULE[i];
      sim.pendingBursts.push({
        fireAt: now + b.delayMs,
        xFrac: b.xFrac + rand(-0.035, 0.035),
        yFrac: b.yFrac + rand(-0.025, 0.025),
        count: b.count,
        speedScale: b.speedScale,
      });
    }

    setActive(true);
  }, [triggerSeq, prefersReduced]);

  // Run rAF simulation only while active; clear & unmount cleanly once all particles expire
  useEffect(() => {
    if (prefersReduced || !active) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    const sprites = createGlowSprites();
    if (!sprites.length) return undefined;

    let rafId = null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let lastTime = performance.now();

    const applySize = () => {
      const rect = canvas.getBoundingClientRect();
      const maxViewportW = Math.max(1, Math.min(window.innerWidth || 430, 430));
      const viewportH = Math.max(1, window.innerHeight || 800);
      const rawW = rect.width > 0 ? rect.width : maxViewportW;
      const rawH = rect.height > 0 ? rect.height : viewportH;
      const nextW = Math.max(1, Math.round(Math.min(rawW, maxViewportW)));
      const nextH = Math.max(1, Math.round(rawH > viewportH + 90 ? viewportH : rawH));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      if (nextW === width && nextH === height && nextDpr === dpr) return;

      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    applySize();

    const sim = simRef.current;

    const stopAndClear = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Spawn any bursts whose stagger timestamp has arrived
      for (let i = sim.pendingBursts.length - 1; i >= 0; i -= 1) {
        const burst = sim.pendingBursts[i];
        if (now >= burst.fireAt) {
          sim.pendingBursts.splice(i, 1);
          const ox = width * burst.xFrac;
          const oy = height * burst.yFrac;
          const widthRatio = Math.max(0.8, Math.min(1.08, width / 390));
          spawnBurst(
            ox,
            oy,
            burst.count,
            burst.speedScale * widthRatio,
            sim.sparks,
            sim.flashes
          );
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);

      // Additive blending for authentic warm luminous embers
      ctx.globalCompositeOperation = 'lighter';

      // Draw soft ignition flashes
      for (let i = sim.flashes.length - 1; i >= 0; i -= 1) {
        const f = sim.flashes[i];
        f.age += dt;
        if (f.age >= f.life) {
          sim.flashes.splice(i, 1);
          continue;
        }
        const p = f.age / f.life;
        const alpha = (1 - p) * (1 - p) * 0.28;
        const size = f.radius * (0.75 + p * 0.65) * 2;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprites[1], f.x - size * 0.5, f.y - size * 0.5, size, size);
      }

      // Frame-rate-independent air drag (~0.965 per 60fps step)
      const drag = Math.pow(AIR_DRAG_60FPS, dt * 60);
      ctx.lineCap = 'round';

      // Update & draw sparks
      for (let i = sim.sparks.length - 1; i >= 0; i -= 1) {
        const s = sim.sparks[i];
        s.age += dt;
        if (s.age >= s.life) {
          sim.sparks.splice(i, 1);
          continue;
        }

        s.px = s.x;
        s.py = s.y;
        s.vx *= drag;
        s.vy = s.vy * drag + GRAVITY_PX_S2 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const progress = s.age / s.life;
        const fadeIn = Math.min(1, s.age / 0.055);
        const fadeOut = Math.pow(1 - progress, 1.65);

        // Gentle twinkle flicker during fade-out
        const twinkle =
          progress > 0.35
            ? 0.72 + 0.28 * Math.sin(s.age * s.twinkleFreq + s.twinklePhase)
            : 1;

        const opacity = s.alpha * fadeIn * fadeOut * twinkle;
        if (opacity <= 0.008) continue;

        const palette = PALETTE[s.colorIdx];

        // Delicate short luminous motion trail
        const trailX = s.x - s.vx * 0.042;
        const trailY = s.y - s.vy * 0.042;
        ctx.globalAlpha = opacity * 0.56;
        ctx.strokeStyle = `rgb(${palette.rgb})`;
        ctx.lineWidth = Math.max(0.65, s.size * 0.68 * (1 - progress * 0.35));
        ctx.beginPath();
        ctx.moveTo(trailX, trailY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        // Soft glowing ember head
        const glowSize = s.size * s.glowScale * (1 - progress * 0.25);
        ctx.globalAlpha = opacity;
        ctx.drawImage(
          sprites[s.colorIdx],
          s.x - glowSize * 0.5,
          s.y - glowSize * 0.5,
          glowSize,
          glowSize
        );
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      if (
        sim.pendingBursts.length === 0 &&
        sim.sparks.length === 0 &&
        sim.flashes.length === 0
      ) {
        stopAndClear();
        setActive(false);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (
        rafId === null &&
        (sim.pendingBursts.length > 0 || sim.sparks.length > 0 || sim.flashes.length > 0)
      ) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('resize', applySize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);

    return () => {
      stopAndClear();
      window.removeEventListener('resize', applySize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active, prefersReduced]);

  if (prefersReduced || triggerSeq <= 0 || !active) return null;

  return (
    <canvas
      ref={canvasRef}
      data-midnight-sparks="true"
      aria-hidden="true"
      className="pointer-events-none fixed left-1/2 top-0 z-[45] h-screen h-[100dvh] w-full max-w-[430px] -translate-x-1/2"
    />
  );
}
