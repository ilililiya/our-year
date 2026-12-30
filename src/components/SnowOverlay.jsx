import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';

const FLAKE_COUNT = 28;

export default function SnowOverlay() {
  const canvasRef = useRef(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (prefersReduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let lastTime = performance.now();

    const makeFlake = (randomY = false) => ({
      x: Math.random() * (width || 430),
      y: randomY ? Math.random() * (height || 800) : -8 - Math.random() * 40,
      r: 0.7 + Math.random() * 1.45,
      speedY: 14 + Math.random() * 20,
      driftAmp: 6 + Math.random() * 12,
      driftFreq: 0.35 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.28,
    });

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width || Math.min(window.innerWidth, 430));
      height = Math.max(1, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const flakes = Array.from({ length: FLAKE_COUNT }, () => makeFlake(true));

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      const t = now * 0.001;

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        const drawX = f.x + Math.sin(t * f.driftFreq + f.phase) * f.driftAmp;

        if (f.y > height + 10) {
          flakes[i] = makeFlake(false);
          continue;
        }

        ctx.beginPath();
        ctx.arc(drawX, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(243, 239, 230, ${f.alpha})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId !== null || document.hidden) return;
      lastTime = performance.now();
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

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [prefersReduced]);

  if (prefersReduced) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-y-0 left-1/2 z-[15] h-full w-full max-w-[430px] -translate-x-1/2 opacity-90"
    />
  );
}
