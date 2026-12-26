import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { VOICE_MESSAGE } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics.js';

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export default function VoiceMessagePlayer() {
  const prefersReduced = useReducedMotion();
  const audioRef = useRef(null);
  const waveRef = useRef(null);
  const barRefs = useRef([]);
  const isScrubbingRef = useRef(false);
  const lastShownSecRef = useRef(0);

  const [src, setSrc] = useState(VOICE_MESSAGE.src);
  const [triedFallback, setTriedFallback] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(VOICE_MESSAGE.defaultDurationSec || 0);
  const [shownSec, setShownSec] = useState(0);

  const bars = VOICE_MESSAGE.bars;

  const paintWaveProgress = useCallback(
    (ratio) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      const count = bars.length;
      for (let i = 0; i < count; i += 1) {
        const barEl = barRefs.current[i];
        if (!barEl) continue;
        const barStart = i / count;
        const barEnd = (i + 1) / count;
        const fill = Math.max(0, Math.min(1, (clamped - barStart) / (barEnd - barStart)));
        barEl.style.opacity = String(0.22 + 0.78 * fill);
      }
      if (waveRef.current) {
        waveRef.current.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));
      }
    },
    [bars.length]
  );

  useEffect(() => {
    const el = audioRef.current;
    return () => {
      if (el) {
        if (!el.paused) el.pause();
        audioManager.onVoiceStop(el);
      }
    };
  }, []);

  // 120 FPS заполнение 28 столбиков напрямую в DOM (React обновляется только раз в секунду!)
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = null;
    const tick = () => {
      const el = audioRef.current;
      if (el && Number.isFinite(el.duration) && el.duration > 0 && !isScrubbingRef.current) {
        paintWaveProgress(el.currentTime / el.duration);
        const sec = Math.floor(el.currentTime);
        if (sec !== lastShownSecRef.current) {
          lastShownSecRef.current = sec;
          setShownSec(sec);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, paintWaveProgress]);

  const handleAudioError = useCallback(() => {
    const el = audioRef.current;
    if (!triedFallback && VOICE_MESSAGE.fallbackSrc && src !== VOICE_MESSAGE.fallbackSrc) {
      setTriedFallback(true);
      setSrc(VOICE_MESSAGE.fallbackSrc);
      return;
    }
    setUnavailable(true);
    setIsPlaying(false);
    if (el) {
      audioManager.onVoiceStop(el);
    }
  }, [src, triedFallback]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || unavailable) return;
    triggerMediumHaptic();

    if (el.paused) {
      audioManager.onVoicePlay(el);
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          audioManager.onVoiceStop(el);
          setIsPlaying(false);
        });
      }
    } else {
      el.pause();
    }
  };

  const seekByRatio = useCallback(
    (ratio) => {
      const el = audioRef.current;
      if (!el || unavailable) return;
      const clamped = Math.max(0, Math.min(1, ratio));
      const targetDuration =
        Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;

      if (targetDuration > 0) {
        const nextTime = clamped * targetDuration;
        try {
          el.currentTime = nextTime;
        } catch {
          // Метаданные ещё не загрузились — обновим визуально без ошибки
        }
        const sec = Math.floor(nextTime);
        lastShownSecRef.current = sec;
        setShownSec(sec);
      }
      paintWaveProgress(clamped);
    },
    [duration, paintWaveProgress, unavailable]
  );

  const seekByClientX = useCallback(
    (clientX) => {
      const wave = waveRef.current;
      if (!wave) return;
      const rect = wave.getBoundingClientRect();
      if (rect.width <= 0) return;
      seekByRatio((clientX - rect.left) / rect.width);
    },
    [seekByRatio]
  );

  const handleWavePointerDown = (e) => {
    if (unavailable) return;
    e.stopPropagation();
    isScrubbingRef.current = true;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // игнорируем
    }
    triggerLightHaptic();
    seekByClientX(e.clientX);
  };

  const handleWavePointerMove = (e) => {
    if (!isScrubbingRef.current || unavailable) return;
    e.stopPropagation();
    seekByClientX(e.clientX);
  };

  const handleWavePointerUp = (e) => {
    if (!isScrubbingRef.current) return;
    e.stopPropagation();
    isScrubbingRef.current = false;
  };

  const handleWaveKeyDown = (e) => {
    if (unavailable) return;
    const el = audioRef.current;
    const total = Number.isFinite(el?.duration) && el.duration > 0 ? el.duration : duration;
    if (!total) return;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      seekByRatio(((el?.currentTime ?? shownSec) + 3) / total);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      seekByRatio(((el?.currentTime ?? shownSec) - 3) / total);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      togglePlay();
    }
  };

  const displayTime = isPlaying || shownSec > 0 ? formatTime(shownSec) : formatTime(duration);

  return (
    <div className="relative z-10 mt-6 border-t border-[#F3EFE6]/10 pt-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full bg-[#B85C5C] transition-opacity ${
              isPlaying && !prefersReduced ? 'animate-pulse opacity-100' : 'opacity-70'
            }`}
          />
          <p className="text-[11.5px] tracking-[0.06em] text-[#8C877E]">
            {unavailable ? VOICE_MESSAGE.unavailableLabel : VOICE_MESSAGE.label}
          </p>
        </div>
      </div>

      {/* Скрытый аудио-элемент с плавной обработкой ошибок и без шума в консоли */}
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        playsInline
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
            setUnavailable(false);
          }
        }}
        onPlay={(e) => {
          setIsPlaying(true);
          audioManager.onVoicePlay(e.currentTarget);
        }}
        onPause={(e) => {
          setIsPlaying(false);
          audioManager.onVoiceStop(e.currentTarget);
        }}
        onEnded={(e) => {
          setIsPlaying(false);
          lastShownSecRef.current = 0;
          setShownSec(0);
          paintWaveProgress(0);
          audioManager.onVoiceStop(e.currentTarget);
        }}
        onError={handleAudioError}
      />

      {/* Компактный стеклянный плеер в стиле iOS / Telegram voice note */}
      <div className="mt-2.5 flex items-center gap-3 rounded-[20px] border border-[#F3EFE6]/12 bg-[#0B0B0C]/45 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(243,239,230,0.07)]">
        {/* Круглая кнопка Play / Pause (44x44px HIG touch target) */}
        <motion.button
          type="button"
          onClick={togglePlay}
          disabled={unavailable}
          whileTap={unavailable ? undefined : { scale: 0.92 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
          aria-label={
            unavailable
              ? VOICE_MESSAGE.unavailableLabel
              : isPlaying
                ? 'Поставить голосовое на паузу'
                : 'Включить голосовое сообщение'
          }
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C] ${
            unavailable
              ? 'cursor-not-allowed border-[#F3EFE6]/10 bg-[#F3EFE6]/[0.04] text-[#8C877E]/60 opacity-55'
              : isPlaying
                ? 'cursor-pointer border-[#B85C5C] bg-[#B85C5C] text-[#F3EFE6] shadow-[0_0_20px_rgba(184,92,92,0.42)]'
                : 'cursor-pointer border-[#F3EFE6]/16 bg-[#F3EFE6]/[0.08] text-[#F3EFE6] hover:bg-[#F3EFE6]/[0.13]'
          }`}
        >
          {isPlaying ? (
            <Pause className="h-[18px] w-[18px]" fill="currentColor" strokeWidth={1.5} />
          ) : (
            <Play className="ml-0.5 h-[18px] w-[18px]" fill="currentColor" strokeWidth={1.5} />
          )}
        </motion.button>

        {/* Звуковая волна из 28 столбиков с перемоткой тапом и свайпом */}
        <div
          ref={waveRef}
          role="slider"
          tabIndex={unavailable ? -1 : 0}
          aria-label="Перемотка голосового сообщения"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          aria-disabled={unavailable}
          onPointerDown={handleWavePointerDown}
          onPointerMove={handleWavePointerMove}
          onPointerUp={handleWavePointerUp}
          onPointerCancel={handleWavePointerUp}
          onKeyDown={handleWaveKeyDown}
          style={{ touchAction: 'none' }}
          className={`flex h-9 flex-1 select-none items-center justify-between gap-[2.5px] px-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C] ${
            unavailable ? 'cursor-default opacity-45' : 'cursor-pointer'
          }`}
        >
          {bars.map((amp, idx) => {
            const heightPct = Math.round(18 + amp * 82);

            return (
              <span
                key={idx}
                ref={(el) => {
                  barRefs.current[idx] = el;
                }}
                aria-hidden="true"
                className="w-[2.5px] rounded-full bg-[#F3EFE6]"
                style={{
                  height: `${heightPct}%`,
                  opacity: 0.22,
                }}
              />
            );
          })}
        </div>

        {/* Текущее время / длительность */}
        <span
          className={`tabular-nums min-w-[36px] shrink-0 text-right text-[12.5px] tracking-[0.02em] transition-colors ${
            isPlaying ? 'text-[#F3EFE6]/90' : 'text-[#8C877E]'
          }`}
        >
          {unavailable ? '—:—' : displayTime}
        </span>
      </div>
    </div>
  );
}
