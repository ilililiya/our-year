import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { CIRCLE_VIDEO } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerMediumHaptic } from '../utils/haptics.js';
import { OutlineHeart } from './Accents.jsx';
import HapticButton from './HapticButton.jsx';

const RING_SIZE = 296;
const STROKE = 2.5;
const RADIUS = (RING_SIZE - STROKE * 2) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function CircleVideo() {
  const prefersReduced = useReducedMotion();
  const videoRef = useRef(null);
  const ringCircleRef = useRef(null);
  const flashTimerRef = useRef(null);
  const flashSeqRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [flashState, setFlashState] = useState(null);

  const setRingProgress = (ratio) => {
    if (ringCircleRef.current) {
      const clamped = Math.max(0, Math.min(1, ratio));
      ringCircleRef.current.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - clamped));
    }
  };

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (vid && !vid.paused) {
        vid.pause();
        audioManager.onVideoStop(vid);
      }
    };
  }, []);

  // Автопауза, если кружочек пролистали за пределы экрана
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting && !vid.paused) {
          vid.pause();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(vid);
    return () => observer.disconnect();
  }, []);

  // 120 FPS обновление кольца прогресса напрямую без React-ререндеров
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = null;
    const tick = () => {
      const vid = videoRef.current;
      if (vid && vid.duration) {
        setRingProgress(vid.currentTime / vid.duration);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying]);

  const triggerFlash = (iconName) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashSeqRef.current += 1;
    setFlashState({ icon: iconName, seq: flashSeqRef.current });
    flashTimerRef.current = setTimeout(() => {
      setFlashState(null);
    }, 400);
  };

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    triggerMediumHaptic();
    if (vid.paused) {
      triggerFlash('play');
      audioManager.onVideoPlay(vid);
      vid.play().catch(() => {
        audioManager.onVideoStop(vid);
      });
    } else {
      triggerFlash('pause');
      vid.pause();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.75, ease: [0.32, 0.72, 0, 1] }}
      className="mt-12 flex flex-col items-center px-4 text-center"
    >
      <div className="flex items-center gap-2">
        <p className="text-[12px] uppercase tracking-[0.2em] text-[#8C877E]">Особенный момент</p>
        <OutlineHeart className="h-3 w-3 text-[#B85C5C]/75" />
      </div>
      <h3 className="mt-2 font-serif text-[32px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
        {CIRCLE_VIDEO.heading}
      </h3>

      {/* Идеально круглый плеер с тонким кольцом прогресса по окружности */}
      <HapticButton
        haptic="none"
        onClick={togglePlay}
        whileTap={{ scale: 0.975 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
        aria-label={isPlaying ? 'Поставить кружочек на паузу' : 'Воспроизвести кружочек'}
        className="relative mt-8 flex h-[296px] w-[296px] cursor-pointer items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B85C5C]"
      >
        {/* Дышащее радиальное свечение (0 GPU blur-проходов) во время воспроизведения */}
        <motion.div
          aria-hidden="true"
          animate={
            isPlaying && !prefersReduced
              ? { opacity: [0.22, 0.52, 0.22] }
              : { opacity: isPlaying ? 0.35 : 0 }
          }
          transition={
            isPlaying && !prefersReduced
              ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
          }
          className="pointer-events-none absolute -inset-8 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(184, 92, 92, 0.34) 0%, rgba(184, 92, 92, 0.12) 44%, transparent 72%)',
          }}
        />
        {/* SVG-кольцо прогресса */}
        <svg
          width={RING_SIZE}
          height={RING_SIZE}
          className="pointer-events-none absolute inset-0 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="rgba(243, 239, 230, 0.12)"
            strokeWidth={STROKE}
          />
          <circle
            ref={ringCircleRef}
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="#B85C5C"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE}
          />
        </svg>

        {/* Круглое видео без белых полей */}
        <div className="relative h-[274px] w-[274px] overflow-hidden rounded-full border border-[#F3EFE6]/10 bg-[#141416] shadow-[0_20px_54px_rgba(0,0,0,0.6)]">
          <video
            ref={videoRef}
            src={CIRCLE_VIDEO.src}
            poster={CIRCLE_VIDEO.poster}
            playsInline
            preload="metadata"
            onPlay={(e) => {
              setIsPlaying(true);
              audioManager.onVideoPlay(e.currentTarget);
            }}
            onPause={(e) => {
              setIsPlaying(false);
              audioManager.onVideoStop(e.currentTarget);
            }}
            onEnded={(e) => {
              setIsPlaying(false);
              setRingProgress(0);
              audioManager.onVideoStop(e.currentTarget);
            }}
            className="h-full w-full scale-[1.03] object-cover"
          />

          {/* Кнопка Play: полностью исчезает при воспроизведении */}
          <div
            className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B0B0C]/25 transition-all duration-200 ${
              isPlaying ? 'scale-95 opacity-0' : 'scale-100 opacity-100'
            }`}
          >
            <span className="liquid-glass-float flex h-16 w-16 items-center justify-center rounded-full text-[#F3EFE6]">
              <Play className="ml-0.5 h-6 w-6" strokeWidth={1.6} />
            </span>
          </div>

          {/* Короткий 400мс всплывающий индикатор при тапе */}
          <AnimatePresence>
            {flashState && (
              <motion.div
                key={flashState.seq}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 0.92, scale: 1 }}
                exit={{ opacity: 0, scale: 1.08 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <span className="liquid-glass-float flex h-14 w-14 items-center justify-center rounded-full text-[#F3EFE6]">
                  {flashState.icon === 'pause' ? (
                    <Pause className="h-5 w-5" strokeWidth={1.6} />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5" strokeWidth={1.6} />
                  )}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </HapticButton>

      <p className="mt-6 max-w-[300px] text-[14px] leading-[1.5] text-[#F3EFE6]/80">
        {CIRCLE_VIDEO.caption}
      </p>
    </motion.div>
  );
}
