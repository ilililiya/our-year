import { useCallback, useEffect, useRef, useState } from 'react';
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
const VOLUME_RAMP_IN_MS = 220;
const VOLUME_RAMP_OUT_MS = 160;

function formatSec(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.max(0, Math.ceil(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function safeSetVolume(vid, val) {
  if (!vid) return false;
  const clamped = Math.max(0, Math.min(1, val));
  try {
    vid.volume = clamped;
    return Math.abs(vid.volume - clamped) < 0.05;
  } catch {
    return false;
  }
}

export default function CircleVideo({
  video = CIRCLE_VIDEO,
  eyebrow = 'Особенный момент',
  className = 'mt-12',
}) {
  const prefersReduced = useReducedMotion();
  const videoRef = useRef(null);
  const ringCircleRef = useRef(null);
  const flashTimerRef = useRef(null);
  const flashSeqRef = useRef(0);
  const volumeRafRef = useRef(null);
  const isFadingOutRef = useRef(false);
  const lastDisplayedSecRef = useRef(-1);

  const [isPlaying, setIsPlaying] = useState(false);
  const [flashState, setFlashState] = useState(null);
  const [durationSec, setDurationSec] = useState(0);
  const [remainingSec, setRemainingSec] = useState(null);

  const cancelVolumeRamp = useCallback(() => {
    if (volumeRafRef.current) {
      cancelAnimationFrame(volumeRafRef.current);
      volumeRafRef.current = null;
    }
    isFadingOutRef.current = false;
  }, []);

  const rampVolume = useCallback(
    (vid, from, to, durationMs, onComplete) => {
      cancelVolumeRamp();
      if (!vid) {
        onComplete?.();
        return;
      }
      // На iOS Safari свойство video.volume только для чтения — проверяем запись безопасно
      const writable = safeSetVolume(vid, from);
      if (!writable) {
        onComplete?.();
        return;
      }

      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / Math.max(1, durationMs));
        const eased = to > from ? 1 - (1 - t) * (1 - t) : t * t;
        safeSetVolume(vid, from + (to - from) * eased);
        if (t < 1) {
          volumeRafRef.current = requestAnimationFrame(step);
        } else {
          volumeRafRef.current = null;
          onComplete?.();
        }
      };
      volumeRafRef.current = requestAnimationFrame(step);
    },
    [cancelVolumeRamp]
  );

  const setRingProgress = (ratio) => {
    if (ringCircleRef.current) {
      const clamped = Math.max(0, Math.min(1, ratio));
      ringCircleRef.current.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - clamped));
    }
  };

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      cancelVolumeRamp();
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (vid && !vid.paused) {
        vid.pause();
        audioManager.onVideoStop(vid);
      }
    };
  }, [cancelVolumeRamp]);

  // Автопауза, если кружочек пролистали за пределы экрана
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting && !vid.paused) {
          cancelVolumeRamp();
          vid.pause();
          safeSetVolume(vid, 1);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(vid);
    return () => observer.disconnect();
  }, [cancelVolumeRamp]);

  // 120 FPS обновление кольца прогресса напрямую без React-ререндеров
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = null;
    const tick = () => {
      const vid = videoRef.current;
      if (vid && vid.duration) {
        setRingProgress(vid.currentTime / vid.duration);
        const rem = Math.max(0, Math.ceil(vid.duration - vid.currentTime));
        if (rem !== lastDisplayedSecRef.current) {
          lastDisplayedSecRef.current = rem;
          setRemainingSec(rem);
        }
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

    if (vid.paused || isFadingOutRef.current) {
      cancelVolumeRamp();
      triggerFlash('play');
      audioManager.onVideoPlay(vid);

      // Ставим низкий старт и запускаем play() синхронно в обработчике тапа (требование iOS Safari)
      const startVol = vid.paused ? 0.05 : Math.max(0.05, vid.volume || 0.05);
      safeSetVolume(vid, startVol);
      const playPromise = vid.play();
      rampVolume(vid, startVol, 1.0, VOLUME_RAMP_IN_MS);

      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          cancelVolumeRamp();
          safeSetVolume(vid, 1);
          audioManager.onVideoStop(vid);
        });
      }
    } else {
      triggerFlash('pause');
      isFadingOutRef.current = true;
      const curVol = Number.isFinite(vid.volume) ? vid.volume : 1;
      rampVolume(vid, curVol, 0.02, VOLUME_RAMP_OUT_MS, () => {
        isFadingOutRef.current = false;
        vid.pause();
        safeSetVolume(vid, 1);
      });
    }
  };

  const timePillText =
    isPlaying && remainingSec !== null
      ? formatSec(remainingSec)
      : durationSec > 0
        ? formatSec(durationSec)
        : null;

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: prefersReduced ? 0.2 : 0.75, ease: [0.32, 0.72, 0, 1] }}
      className={`${className} flex flex-col items-center px-4 text-center`}
    >
      <div className="flex items-center gap-2">
        <p className="text-[12px] uppercase tracking-[0.2em] text-[#8C877E]">{eyebrow}</p>
        <OutlineHeart className="h-3 w-3 text-[#B85C5C]/75" />
      </div>
      <h3 className="mt-2 font-serif text-[32px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
        {video.heading}
      </h3>

      {/* Идеально круглый плеер с тонким кольцом прогресса по окружности */}
      <HapticButton
        haptic="none"
        onClick={togglePlay}
        whileTap={prefersReduced ? undefined : { scale: 0.975 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
        aria-label={isPlaying ? 'Поставить кружочек на паузу' : 'Воспроизвести кружочек'}
        className="relative mt-8 flex h-[296px] w-[296px] cursor-pointer items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B85C5C]"
      >
        {/* Дышащее радиальное тёпло-бордовое свечение (0 GPU blur-проходов) во время воспроизведения */}
        <motion.div
          aria-hidden="true"
          animate={
            isPlaying && !prefersReduced
              ? { opacity: [0.26, 0.58, 0.26], scale: [0.98, 1.04, 0.98] }
              : { opacity: isPlaying ? 0.38 : 0, scale: 1 }
          }
          transition={
            isPlaying && !prefersReduced
              ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
          }
          className="pointer-events-none absolute -inset-9 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(184, 92, 92, 0.36) 0%, rgba(243, 239, 230, 0.08) 38%, rgba(184, 92, 92, 0.08) 54%, transparent 74%)',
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

        {/* Круглое видео с мягким пружинным масштабированием и световой стеклянной кромкой */}
        <motion.div
          animate={{ scale: isPlaying && !prefersReduced ? 1.03 : 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 24 }}
          className={`relative h-[274px] w-[274px] overflow-hidden rounded-full border bg-[#141416] transition-[border-color,box-shadow] duration-500 will-change-transform ${
            isPlaying
              ? 'border-[#B85C5C]/45 shadow-[0_22px_58px_rgba(0,0,0,0.68),0_0_28px_rgba(184,92,92,0.18)]'
              : 'border-[#F3EFE6]/12 shadow-[0_20px_54px_rgba(0,0,0,0.6)]'
          }`}
        >
          <video
            ref={videoRef}
            src={video.src}
            poster={video.poster}
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => {
              const dur = e.currentTarget.duration;
              if (Number.isFinite(dur) && dur > 0) {
                setDurationSec(dur);
              }
            }}
            onPlay={(e) => {
              setIsPlaying(true);
              audioManager.onVideoPlay(e.currentTarget);
            }}
            onPause={(e) => {
              cancelVolumeRamp();
              setIsPlaying(false);
              audioManager.onVideoStop(e.currentTarget);
            }}
            onEnded={(e) => {
              cancelVolumeRamp();
              setIsPlaying(false);
              setRingProgress(0);
              lastDisplayedSecRef.current = -1;
              setRemainingSec(null);
              safeSetVolume(e.currentTarget, 1);
              audioManager.onVideoStop(e.currentTarget);
            }}
            className="h-full w-full scale-[1.03] object-cover"
          />

          {/* Внутренний деликатный блик стеклянной линзы по контуру кружочка */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              boxShadow: isPlaying
                ? 'inset 0 1px 0 rgba(243,239,230,0.22), inset 0 -1px 0 rgba(184,92,92,0.22)'
                : 'inset 0 1px 0 rgba(243,239,230,0.12)',
            }}
          />

          {/* Кнопка Play: шёлково растворяется при воспроизведении */}
          <div
            className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B0B0C]/25 transition-all duration-300 ease-out ${
              isPlaying ? 'scale-90 opacity-0' : 'scale-100 opacity-100'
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
        </motion.div>

        {/* Деликатный индикатор длительности / оставшегося времени */}
        <AnimatePresence>
          {timePillText && (
            <motion.span
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: isPlaying ? 1 : 0.78, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden="true"
              className="tabular-nums liquid-glass-float pointer-events-none absolute -bottom-2.5 z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium tracking-[0.06em] text-[#F3EFE6]/90"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                  isPlaying ? 'bg-[#B85C5C]' : 'bg-[#F3EFE6]/40'
                }`}
              />
              <span>{timePillText}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </HapticButton>

      <p className="mt-7 max-w-[300px] text-[14px] leading-[1.5] text-[#F3EFE6]/80">
        {video.caption}
      </p>
    </motion.div>
  );
}
