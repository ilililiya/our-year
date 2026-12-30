import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import { CONFIG, COUPON } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import {
  triggerMediumHaptic,
  triggerRevealHaptic,
  triggerScratchHaptic,
} from '../utils/haptics.js';

const GRID_COLS = 16;
const GRID_ROWS = 10;
const GRID_TOTAL = GRID_COLS * GRID_ROWS;

export default function ScratchCoupon({ coupon = COUPON }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const sizeRef = useRef({ width: 340, height: 272 });
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const lastMidRef = useRef(null);
  const clearedGridRef = useRef(new Uint8Array(GRID_TOTAL));
  const clearedCountRef = useRef(0);
  const [revealed, setRevealed] = useState(false);

  const paintCover = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    sizeRef.current = { width: rect.width, height: rect.height };
    clearedGridRef.current.fill(0);
    clearedCountRef.current = 0;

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
    ctx.fillText(coupon.scratchHint, rect.width / 2, rect.height / 2);
  }, [coupon.scratchHint]);

  useEffect(() => {
    paintCover();
    if (revealed || typeof ResizeObserver === 'undefined' || !containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      if (clearedCountRef.current > 0) return;
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      if (
        Math.abs(rect.width - sizeRef.current.width) > 2 ||
        Math.abs(rect.height - sizeRef.current.height) > 2
      ) {
        paintCover();
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [paintCover, revealed]);

  useEffect(() => {
    if (revealed) return;
    let cancelled = false;
    document.fonts?.ready?.then(() => {
      if (!cancelled && clearedCountRef.current === 0) {
        paintCover();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [paintCover, revealed]);

  // O(1) учёт стёртой площади в памяти без синхронных getImageData (0 тормозов на Android GPU!)
  const markGridArea = useCallback(
    (x, y) => {
      if (revealed) return;
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) return;

      const brushR = 24;
      const cellW = width / GRID_COLS;
      const cellH = height / GRID_ROWS;
      const minC = Math.max(0, Math.floor((x - brushR) / cellW));
      const maxC = Math.min(GRID_COLS - 1, Math.floor((x + brushR) / cellW));
      const minR = Math.max(0, Math.floor((y - brushR) / cellH));
      const maxR = Math.min(GRID_ROWS - 1, Math.floor((y + brushR) / cellH));

      const grid = clearedGridRef.current;
      const rSq = brushR * brushR;
      for (let r = minR; r <= maxR; r += 1) {
        const cy = (r + 0.5) * cellH;
        const dy = cy - y;
        for (let c = minC; c <= maxC; c += 1) {
          const idx = r * GRID_COLS + c;
          if (grid[idx]) continue;
          const cx = (c + 0.5) * cellW;
          const dx = cx - x;
          if (dx * dx + dy * dy <= rSq) {
            grid[idx] = 1;
            clearedCountRef.current += 1;
          }
        }
      }

      if (clearedCountRef.current / GRID_TOTAL >= 0.46) {
        setRevealed(true);
        audioManager.playSfx('reveal');
        triggerRevealHaptic();
      }
    },
    [revealed]
  );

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

      markGridArea(mid.x, mid.y);
      lastMidRef.current = mid;
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      lastMidRef.current = { x, y };
    }

    markGridArea(x, y);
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
  };

  const handlePointerEnd = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    lastMidRef.current = null;
  };

  const cleanUsername = (coupon.telegramUsername || CONFIG.telegramUsername || '')
    .trim()
    .replace(/^@+/, '');
  const encodedText = encodeURIComponent(coupon.telegramText);
  const telegramHref = cleanUsername
    ? `https://t.me/${encodeURIComponent(cleanUsername)}?text=${encodedText}`
    : `https://t.me/share/url?url=&text=${encodedText}`;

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
        className="liquid-glass-accent relative mx-auto h-[272px] w-full overflow-hidden rounded-[26px]"
      >
        {/* Открытый купон под защитным слоем */}
        <motion.div
          animate={revealed ? { scale: 1 } : { scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="flex h-full w-full flex-col items-center justify-center px-6 text-center will-change-transform"
        >
          <span className="text-[11px] uppercase tracking-[0.22em] text-[#B85C5C]">
            {coupon.eyebrow}
          </span>
          <h4 className="mt-2.5 font-serif text-[30px] font-normal leading-[1.08] tracking-[-0.015em] text-[#F3EFE6]">
            {coupon.title}
          </h4>
          <p className="mt-1.5 font-serif text-[20px] font-light italic text-[#F3EFE6]/80">
            {coupon.subtitle}
          </p>
          <p className="mt-2.5 text-[12px] tracking-[0.14em] text-[#8C877E]">{coupon.ps}</p>

          {/* Аккуратная стеклянная кнопка активации купона в Telegram */}
          <motion.a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={revealed ? 0 : -1}
            aria-hidden={!revealed}
            onClick={() => {
              triggerMediumHaptic();
              audioManager.playSfx('tap');
            }}
            whileTap={{ scale: 0.95 }}
            animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ pointerEvents: revealed ? 'auto' : 'none' }}
            className="liquid-glass mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-full border-[#B85C5C]/35 px-5 py-2 text-[13px] font-medium text-[#F3EFE6] transition-colors hover:border-[#B85C5C]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
          >
            <Send className="h-3.5 w-3.5 text-[#B85C5C]" strokeWidth={1.7} />
            <span>{coupon.activateLabel}</span>
          </motion.a>
        </motion.div>

        {/* Скретч-слой на HTML5 Canvas с 120Hz coalesced Bezier сглаживанием */}
        <motion.canvas
          ref={canvasRef}
          tabIndex={revealed ? -1 : 0}
          onKeyDown={(e) => {
            if (revealed) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setRevealed(true);
              audioManager.playSfx('reveal');
              triggerRevealHaptic();
            }
          }}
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
          className="absolute inset-0 h-full w-full cursor-pointer select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B85C5C]"
          aria-label="Сотри защитный слой пальцем, чтобы открыть купон"
        />
      </div>
    </motion.div>
  );
}
