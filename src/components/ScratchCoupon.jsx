import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { COUPON } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerRevealHaptic, triggerScratchHaptic } from '../utils/haptics.js';

export default function ScratchCoupon() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const lastMidRef = useRef(null);
  const strokeCountRef = useRef(0);
  const [revealed, setRevealed] = useState(false);

  const paintCover = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    // Матовое тёмно-графитовое покрытие с тонким металлическим отливом
    const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    grad.addColorStop(0, '#242428');
    grad.addColorStop(0.35, '#343338');
    grad.addColorStop(0.55, '#262529');
    grad.addColorStop(0.8, '#38363B');
    grad.addColorStop(1, '#1E1E22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Деликатное металлическое микрозерно
    for (let i = 0; i < 420; i++) {
      const px = Math.random() * rect.width;
      const py = Math.random() * rect.height;
      const alpha = 0.02 + Math.random() * 0.04;
      ctx.fillStyle = i % 2 === 0 ? `rgba(243,239,230,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(px, py, 1.4, 1.4);
    }

    // Тонкая внутренняя рамка
    ctx.strokeStyle = 'rgba(243, 239, 230, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, rect.width - 20, rect.height - 20);

    // Надпись «Сотри пальцем»
    ctx.fillStyle = 'rgba(243, 239, 230, 0.82)';
    ctx.font = '400 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(COUPON.scratchHint, rect.width / 2, rect.height / 2);
  }, []);

  useEffect(() => {
    paintCover();
  }, [paintCover]);

  const checkProgress = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || revealed) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const { width, height } = canvas;
    const img = ctx.getImageData(0, 0, width, height).data;
    let cleared = 0;
    let total = 0;
    for (let i = 3; i < img.length; i += 64) {
      total++;
      if (img[i] < 120) cleared++;
    }
    if (total > 0 && cleared / total > 0.48) {
      setRevealed(true);
      audioManager.playSfx('reveal');
      triggerRevealHaptic();
    }
  }, [revealed]);

  const scratchPoint = (ctx, x, y) => {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 44;

    if (lastPointRef.current) {
      const prev = lastPointRef.current;
      const mid = { x: (prev.x + x) / 2, y: (prev.y + y) / 2 };
      const prevMid = lastMidRef.current || prev;

      ctx.beginPath();
      ctx.moveTo(prevMid.x, prevMid.y);
      ctx.quadraticCurveTo(prev.x, prev.y, mid.x, mid.y);
      ctx.stroke();

      lastMidRef.current = mid;
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      lastMidRef.current = { x, y };
    }

    lastPointRef.current = { x, y };
  };

  const handlePointerDown = (e) => {
    if (revealed) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    isDrawingRef.current = true;
    lastPointRef.current = null;
    lastMidRef.current = null;
    e.currentTarget.setPointerCapture?.(e.pointerId);

    const rect = canvas.getBoundingClientRect();
    scratchPoint(ctx, e.clientX - rect.left, e.clientY - rect.top);
    triggerScratchHaptic();
  };

  const handlePointerMove = (e) => {
    if (!isDrawingRef.current || revealed) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const rect = canvas.getBoundingClientRect();
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    const list = events.length > 0 ? events : [e];

    for (let i = 0; i < list.length; i += 1) {
      const ev = list[i];
      scratchPoint(ctx, ev.clientX - rect.left, ev.clientY - rect.top);
    }

    triggerScratchHaptic();
    strokeCountRef.current += 1;
    if (strokeCountRef.current % 6 === 0) {
      checkProgress();
    }
  };

  const handlePointerEnd = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    lastMidRef.current = null;
    checkProgress();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.35 }}
      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      className="mt-14"
    >
      <div
        ref={containerRef}
        className="liquid-glass-accent relative mx-auto h-[220px] w-full overflow-hidden rounded-[26px]"
      >
        {/* Открытый купон под защитным слоем */}
        <motion.div
          animate={revealed ? { scale: 1 } : { scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="flex h-full w-full flex-col items-center justify-center px-6 text-center will-change-transform"
        >
          <span className="text-[11px] uppercase tracking-[0.22em] text-[#B85C5C]">
            {COUPON.eyebrow}
          </span>
          <h4 className="mt-3 font-serif text-[32px] font-normal leading-[1.08] tracking-[-0.015em] text-[#F3EFE6]">
            {COUPON.title}
          </h4>
          <p className="mt-2 font-serif text-[21px] font-light italic text-[#F3EFE6]/80">
            {COUPON.subtitle}
          </p>
          <p className="mt-4 text-[12px] tracking-[0.14em] text-[#8C877E]">{COUPON.ps}</p>
        </motion.div>

        {/* Скретч-слой на HTML5 Canvas с 120Hz coalesced Bezier сглаживанием */}
        <motion.canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
          animate={{ opacity: revealed ? 0 : 1 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          style={{
            touchAction: 'none',
            pointerEvents: revealed ? 'none' : 'auto',
          }}
          className="absolute inset-0 h-full w-full cursor-pointer select-none"
          aria-label="Сотри защитный слой пальцем, чтобы открыть купон"
        />
      </div>
    </motion.div>
  );
}
