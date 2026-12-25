import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { CONFIG } from '../data.js';

function pluralRu(n, one, few, many) {
  const abs = Math.abs(n) % 100;
  const n1 = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}

function computeElapsed() {
  const start = new Date(CONFIG.startDateISO).getTime();
  const anniversary = new Date(CONFIG.anniversaryDateISO).getTime();
  const now = Date.now();
  const diff = Math.max(0, now - start);

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days,
    hours,
    minutes,
    seconds,
    isAnniversary: now >= anniversary,
  };
}

export default function HeroSection() {
  const containerRef = useRef(null);
  const prefersReduced = useReducedMotion();
  const [elapsed, setElapsed] = useState(computeElapsed);

  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(computeElapsed());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  const titleY = useTransform(scrollYProgress, [0, 1], prefersReduced ? [0, 0] : [0, 56]);
  const photoY = useTransform(scrollYProgress, [0, 1], prefersReduced ? [0, 0] : [0, -24]);
  const photoScale = useTransform(scrollYProgress, [0, 1], prefersReduced ? [1, 1] : [1, 1.03]);

  const timeCells = [
    { value: String(elapsed.days), label: pluralRu(elapsed.days, 'день', 'дня', 'дней') },
    { value: String(elapsed.hours).padStart(2, '0'), label: pluralRu(elapsed.hours, 'час', 'часа', 'часов') },
    { value: String(elapsed.minutes).padStart(2, '0'), label: pluralRu(elapsed.minutes, 'минута', 'минуты', 'минут') },
    { value: String(elapsed.seconds).padStart(2, '0'), label: pluralRu(elapsed.seconds, 'секунда', 'секунды', 'секунд') },
  ];

  return (
    <section
      ref={containerRef}
      className="relative flex min-h-[100svh] w-full flex-col justify-end overflow-hidden bg-[#0B0B0C]"
    >
      {/* Мягкое студийное свечение за силуэтом */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[22%] h-[420px] w-[360px] -translate-x-1/2 rounded-full blur-[90px]"
        style={{ background: 'radial-gradient(circle, rgba(243,239,230,0.085) 0%, transparent 72%)' }}
      />

      {/* Задний слой (z-10): дата и крупный заголовок «НАШ ГОД» */}
      <motion.div
        style={{ y: titleY }}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.32, 0.72, 0, 1] }}
        className="pointer-events-none absolute inset-x-0 top-[max(4.5rem,11vh)] z-10 flex flex-col items-center px-3 text-center"
      >
        <p className="text-[12px] uppercase tracking-[0.22em] text-[#8C877E]">
          {CONFIG.startDateLabel}
        </p>
        <h1 className="mt-2 w-full font-serif text-[clamp(3.85rem,19vw,5.4rem)] font-light leading-[0.86] tracking-[-0.03em] text-[#F3EFE6]">
          НАШ ГОД
        </h1>
      </motion.div>

      {/* Передний слой (z-20): вырезанное фото hero.png, перекрывающее нижнюю часть букв */}
      <motion.div
        style={{ y: photoY, scale: photoScale }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.0, delay: 0.08, ease: [0.32, 0.72, 0, 1] }}
        className="pointer-events-none relative z-20 mx-auto mt-[clamp(7.5rem,21vh,10.5rem)] flex w-full items-end justify-center px-2"
      >
        <img
          src={CONFIG.heroPhotoSrc}
          alt="Мы вместе"
          draggable="false"
          className="h-[68svh] max-h-[610px] w-auto select-none object-contain object-bottom drop-shadow-[0_18px_48px_rgba(0,0,0,0.65)]"
        />
      </motion.div>

      {/* Градиент растворения нижних 25% силуэта (z-30) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[38%]"
        style={{
          background:
            'linear-gradient(to top, #0B0B0C 22%, rgba(11,11,12,0.78) 58%, transparent 100%)',
        }}
      />

      {/* Живой таймер поверх нижней зоны (z-40) */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.85, delay: 0.2, ease: [0.32, 0.72, 0, 1] }}
        className="relative z-40 -mt-28 w-full px-4 pb-7"
      >
        <div className="grid grid-cols-4 gap-2">
          {timeCells.map((cell) => (
            <div
              key={cell.label}
              className="liquid-glass flex flex-col items-center justify-center rounded-2xl px-1.5 py-3 text-center"
            >
              <span className="tabular-nums text-[22px] font-medium leading-none tracking-[-0.02em] text-[#F3EFE6]">
                {cell.value}
              </span>
              <span className="mt-1.5 text-[11px] leading-none text-[#8C877E]">{cell.label}</span>
            </div>
          ))}
        </div>

        {elapsed.isAnniversary && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
            className="mt-3 flex justify-center"
          >
            <div className="liquid-glass-accent inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12px] tracking-[0.06em] text-[#F3EFE6]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B85C5C]" aria-hidden="true" />
              <span>{CONFIG.anniversaryBadge}</span>
            </div>
          </motion.div>
        )}

        {/* Мягкая направляющая подсказка вниз */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.7 }}
          className="mt-6 flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]/80"
        >
          <span>Листай дальше</span>
          <motion.span
            animate={prefersReduced ? {} : { y: [0, 3, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="inline-flex"
          >
            <ArrowDown className="h-3 w-3 text-[#B85C5C]/80" strokeWidth={1.6} />
          </motion.span>
        </motion.div>
      </motion.div>
    </section>
  );
}
