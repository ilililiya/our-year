import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { BONUS_ITEMS } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics.js';
import { SectionDivider } from './Accents.jsx';
import HapticButton from './HapticButton.jsx';

export default function BonusCards({ onOpenDogLightbox }) {
  const videoRef = useRef(null);
  const progressBarRef = useRef(null);
  const progressFillRef = useRef(null);
  const flashTimerRef = useRef(null);
  const flashSeqRef = useRef(0);
  const isScrubbingRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [flashState, setFlashState] = useState(null);

  const videoItem = BONUS_ITEMS[0];
  const dogItem = BONUS_ITEMS[1];

  const setBarScale = (ratio) => {
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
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

  // Автопауза бонусного видео при уходе за пределы экрана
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

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = null;
    const tick = () => {
      const vid = videoRef.current;
      if (vid && vid.duration && !isScrubbingRef.current) {
        setBarScale(vid.currentTime / vid.duration);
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

  const toggleVideo = () => {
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

  const seekByClientX = (clientX) => {
    const vid = videoRef.current;
    const bar = progressBarRef.current;
    if (!vid || !bar || !vid.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    vid.currentTime = ratio * vid.duration;
    setBarScale(ratio);
  };

  const handleSeekPointerDown = (e) => {
    e.stopPropagation();
    isScrubbingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    triggerLightHaptic();
    seekByClientX(e.clientX);
  };

  const handleSeekPointerMove = (e) => {
    if (!isScrubbingRef.current) return;
    e.stopPropagation();
    seekByClientX(e.clientX);
  };

  const handleSeekPointerUp = (e) => {
    if (!isScrubbingRef.current) return;
    e.stopPropagation();
    isScrubbingRef.current = false;
  };

  return (
    <div className="mt-16 px-4">
      <SectionDivider mode="heart" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.65, ease: [0.32, 0.72, 0, 1] }}
        className="mb-6 mt-8 text-center"
      >
        <h3 className="font-serif text-[30px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
          И ещё пара важных кадров
        </h3>
      </motion.div>

      <div className="flex flex-col gap-5">
        {/* Бонусное вертикальное видео (управление как в Telegram / Reels) */}
        <motion.article
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
          className="liquid-glass overflow-hidden rounded-[24px] p-3"
        >
          <div
            onClick={toggleVideo}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                toggleVideo();
              }
            }}
            aria-label={isPlaying ? 'Поставить видео на паузу' : 'Воспроизвести видео'}
            className="relative cursor-pointer overflow-hidden rounded-[18px] bg-[#0B0B0C]"
          >
            <video
              ref={videoRef}
              src={videoItem.src}
              poster={videoItem.poster}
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
                setBarScale(0);
                audioManager.onVideoStop(e.currentTarget);
              }}
              className="aspect-[9/14] w-full object-cover"
            />

            {/* Кнопка Play: полностью скрыта при воспроизведении */}
            <div
              className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B0B0C]/20 transition-opacity duration-200 ${
                isPlaying ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <span className="liquid-glass-float flex h-14 w-14 items-center justify-center rounded-full text-[#F3EFE6]">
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
                  transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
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

            {/* Тонкая полоса прогресса внизу с возможностью перемотки тапом и свайпом */}
            <div
              ref={progressBarRef}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={handleSeekPointerDown}
              onPointerMove={handleSeekPointerMove}
              onPointerUp={handleSeekPointerUp}
              onPointerCancel={handleSeekPointerUp}
              role="slider"
              aria-label="Прогресс видео"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={0}
              style={{ touchAction: 'none' }}
              className="absolute inset-x-0 bottom-0 z-20 cursor-pointer px-3.5 pb-3 pt-6"
            >
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#F3EFE6]/25">
                <div
                  ref={progressFillRef}
                  className="h-full w-full origin-left rounded-full bg-[#F3EFE6]"
                  style={{ transform: 'scaleX(0)' }}
                />
              </div>
            </div>
          </div>
          <p className="px-2 pb-1.5 pt-3.5 text-center text-[14px] leading-[1.45] text-[#F3EFE6]/85">
            {videoItem.caption}
          </p>
        </motion.article>

        {/* Бонусное фото собачки */}
        <motion.article
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, delay: 0.05, ease: [0.32, 0.72, 0, 1] }}
          className="liquid-glass overflow-hidden rounded-[24px] p-3"
        >
          <HapticButton
            haptic="light"
            whileTap={{ scale: 0.985 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
            onClick={() => onOpenDogLightbox()}
            aria-label="Открыть фото собачки"
            className="relative block w-full cursor-pointer overflow-hidden rounded-[18px] bg-[#0B0B0C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C]"
          >
            <img
              src={dogItem.src}
              alt={dogItem.caption}
              loading="lazy"
              decoding="async"
              className="aspect-[4/5] w-full object-cover"
            />
          </HapticButton>
          <p className="px-2 pb-1.5 pt-3.5 text-center text-[14px] leading-[1.45] text-[#F3EFE6]/85">
            {dogItem.caption}
          </p>
        </motion.article>
      </div>
    </div>
  );
}
