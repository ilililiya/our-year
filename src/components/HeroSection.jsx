import { memo, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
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

const LiveTimer = memo(function LiveTimer({ prefersReduced }) {
  const [elapsed, setElapsed] = useState(computeElapsed);
  const timerRef = useRef(null);

  useEffect(() => {
    let intervalId = null;
    let isVisibleOnScreen = true;

    const stopTicking = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const startTicking = () => {
      stopTicking();
      setElapsed(computeElapsed());
      if (isVisibleOnScreen && !document.hidden) {
        intervalId = setInterval(() => {
          setElapsed(computeElapsed());
        }, 1000);
      }
    };

    startTicking();

    let observer = null;
    if (typeof IntersectionObserver !== 'undefined' && timerRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          isVisibleOnScreen = Boolean(entries[0]?.isIntersecting);
          if (isVisibleOnScreen && !document.hidden) {
            startTicking();
          } else {
            stopTicking();
          }
        },
        { threshold: 0.05 }
      );
      observer.observe(timerRef.current);
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopTicking();
      } else if (isVisibleOnScreen) {
        startTicking();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopTicking();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const timeCells = [
    {
      id: 'days',
      value: String(elapsed.days),
      label: pluralRu(elapsed.days, 'день', 'дня', 'дней'),
    },
    {
      id: 'hours',
      value: String(elapsed.hours).padStart(2, '0'),
      label: pluralRu(elapsed.hours, 'час', 'часа', 'часов'),
    },
    {
      id: 'minutes',
      value: String(elapsed.minutes).padStart(2, '0'),
      label: pluralRu(elapsed.minutes, 'минута', 'минуты', 'минут'),
    },
    {
      id: 'seconds',
      value: String(elapsed.seconds).padStart(2, '0'),
      label: pluralRu(elapsed.seconds, 'секунда', 'секунды', 'секунд'),
    },
  ];

  return (
    <div ref={timerRef}>
      <div className="grid grid-cols-4 gap-2">
        {timeCells.map((cell) => (
          <div
            key={cell.id}
            className="liquid-glass-float flex flex-col items-center justify-center rounded-2xl px-1.5 py-3 text-center"
          >
            <div className="relative flex h-[24px] w-full items-center justify-center overflow-hidden">
              {prefersReduced ? (
                <span className="tabular-nums text-[22px] font-medium leading-none tracking-[-0.02em] text-[#F3EFE6]">
                  {cell.value}
                </span>
              ) : (
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={cell.value}
                    initial={{ opacity: 0, y: 7 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -7 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="tabular-nums block text-[22px] font-medium leading-none tracking-[-0.02em] text-[#F3EFE6]"
                  >
                    {cell.value}
                  </motion.span>
                </AnimatePresence>
              )}
            </div>
            <span className="mt-1.5 text-[11px] leading-none text-[#8C877E]">{cell.label}</span>
          </div>
        ))}
      </div>

      {elapsed.isAnniversary && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="mt-3 flex justify-center"
        >
          <div className="liquid-glass-accent inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12px] tracking-[0.06em] text-[#F3EFE6]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#B85C5C]" aria-hidden="true" />
            <span>{CONFIG.anniversaryBadge}</span>
          </div>
        </motion.div>
      )}
    </div>
  );
});

export default function HeroSection() {
  const containerRef = useRef(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 34,
    mass: 0.2,
  });

  const titleY = useTransform(smoothScroll, [0, 1], prefersReduced ? [0, 0] : [0, 56]);
  const photoY = useTransform(smoothScroll, [0, 1], prefersReduced ? [0, 0] : [0, -24]);
  const photoScale = useTransform(smoothScroll, [0, 1], prefersReduced ? [1, 1] : [1, 1.03]);

  return (
    <section
      ref={containerRef}
      className="relative flex min-h-[100svh] w-full flex-col justify-end overflow-hidden bg-[#0B0B0C]"
    >
      {/* Мягкое студийное свечение за силуэтом (0 GPU blur-проходов) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[12%] h-[520px] w-[420px] -translate-x-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(243,239,230,0.08) 0%, rgba(243,239,230,0.025) 42%, transparent 72%)',
        }}
      />

      {/* Задний слой (z-10): дата и крупный заголовок «НАШ ГОД» */}
      <motion.div
        style={{ y: titleY }}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-x-0 top-[max(4.5rem,11vh)] z-10 flex flex-col items-center px-3 text-center will-change-transform"
      >
        <p className="text-[12px] uppercase tracking-[0.22em] text-[#8C877E]">
          {CONFIG.startDateLabel}
        </p>
        <h1 className="mt-2 w-full whitespace-nowrap font-serif text-[clamp(3.35rem,18vw,5.25rem)] font-light leading-[0.86] tracking-[-0.03em] text-[#F3EFE6]">
          НАШ ГОД
        </h1>
      </motion.div>

      {/* Передний слой (z-20): вырезанное фото hero.png, перекрывающее нижнюю часть букв */}
      <motion.div
        style={{ y: photoY, scale: photoScale }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.0, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none relative z-20 mx-auto mt-[clamp(7.5rem,21vh,10.5rem)] flex w-full items-end justify-center px-2 will-change-transform"
      >
        <img
          src={CONFIG.heroPhotoSrc}
          alt="Мы вместе"
          draggable="false"
          decoding="async"
          fetchPriority="high"
          className="h-[68svh] max-h-[610px] w-auto select-none object-contain object-bottom"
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

      {/* Изолированный живой таймер поверх нижней зоны (z-40) */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.85, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-40 -mt-28 w-full px-4 pb-7"
      >
        <LiveTimer prefersReduced={prefersReduced} />

        {/* Мягкая направляющая подсказка вниз */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.65 }}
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
