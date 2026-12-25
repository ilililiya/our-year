import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, MoveHorizontal, Pause, Play } from 'lucide-react';
import { audioManager } from '../utils/audioManager.js';

// Функция проекции импульса по Apple WWDC "Designing Fluid Interfaces"
function project(velocityPxPerSec, decelerationRate = 0.992) {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

function StackCard({
  item,
  stackOffset,
  isTop,
  showSwipeHint,
  onSwipe,
  onOpenLightbox,
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-9, 9]);
  const cardOpacity = useTransform(x, [-280, 0, 280], [0.65, 1, 0.65]);
  const dragDistanceRef = useRef(0);
  const videoRef = useRef(null);
  const progressBarRef = useRef(null);
  const flashTimerRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [flashIcon, setFlashIcon] = useState(null);

  useEffect(() => {
    if (!isTop && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, [isTop]);

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (vid && !vid.paused) {
        audioManager.onVideoStop(vid);
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = null;
    const tick = () => {
      const vid = videoRef.current;
      if (vid && vid.duration) {
        setProgress(Math.min(1, vid.currentTime / vid.duration));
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
    setFlashIcon(iconName);
    flashTimerRef.current = setTimeout(() => {
      setFlashIcon(null);
    }, 400);
  };

  const toggleVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      triggerFlash('play');
      vid.play().catch(() => {});
    } else {
      triggerFlash('pause');
      vid.pause();
    }
  };

  const handleSeek = (e) => {
    e.stopPropagation();
    const vid = videoRef.current;
    const bar = progressBarRef.current;
    if (!vid || !bar || !vid.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    vid.currentTime = ratio * vid.duration;
    setProgress(ratio);
  };

  const handleDragStart = () => {
    dragDistanceRef.current = 0;
  };

  const handleDrag = (_, info) => {
    dragDistanceRef.current = Math.max(dragDistanceRef.current, Math.abs(info.offset.x));
  };

  const handleDragEnd = (_, info) => {
    const projectedX = info.offset.x + project(info.velocity.x, 0.985) * 0.35;
    if (Math.abs(projectedX) > 105 || Math.abs(info.offset.x) > 90) {
      const direction = projectedX < 0 || info.offset.x < 0 ? 1 : -1;
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      onSwipe(direction);
    }
  };

  const handleTap = () => {
    if (!isTop) return;
    if (dragDistanceRef.current > 10) return;
    if (item.type === 'video') {
      toggleVideo();
      return;
    }
    onOpenLightbox();
  };

  const scale = stackOffset === 0 ? 1 : stackOffset === 1 ? 0.95 : 0.9;
  const translateY = stackOffset === 0 ? 0 : stackOffset === 1 ? 14 : 28;
  const baseRotate = stackOffset === 0 ? 0 : stackOffset === 1 ? -1.8 : 2.1;
  const depthOpacity = stackOffset === 0 ? 1 : stackOffset === 1 ? 0.78 : 0.5;
  const zIndex = 30 - stackOffset * 10;

  return (
    <motion.div
      style={{
        x: isTop ? x : 0,
        rotate: isTop ? rotate : baseRotate,
        opacity: isTop ? cardOpacity : depthOpacity,
        zIndex,
        touchAction: isTop ? 'pan-y' : 'none',
      }}
      initial={{
        scale: Math.max(0.86, scale - 0.04),
        y: translateY + 12,
        opacity: 0,
      }}
      animate={{
        scale,
        y: translateY,
        opacity: depthOpacity,
      }}
      exit={{
        x: -240,
        opacity: 0,
        rotate: -8,
        transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] },
      }}
      transition={{ type: 'spring', bounce: 0.14, duration: 0.42 }}
      drag={isTop ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      onClick={handleTap}
      className={`absolute inset-0 overflow-hidden rounded-[24px] border border-[#F3EFE6]/10 bg-[#141416] shadow-[0_18px_46px_rgba(0,0,0,0.55)] ${
        isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      }`}
    >
      {item.type === 'video' ? (
        <div className="relative h-full w-full bg-[#0B0B0C]">
          <video
            ref={videoRef}
            src={item.src}
            poster={item.poster}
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
              setProgress(0);
              audioManager.onVideoStop(e.currentTarget);
            }}
            className="h-full w-full object-cover"
          />

          {/* Кнопка Play: полностью исчезает при воспроизведении */}
          <div
            className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B0B0C]/20 transition-opacity duration-200 ${
              isPlaying ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <span className="liquid-glass flex h-14 w-14 items-center justify-center rounded-full text-[#F3EFE6]">
              <Play className="ml-0.5 h-6 w-6" strokeWidth={1.6} />
            </span>
          </div>

          {/* Короткий 400мс всплывающий индикатор при тапе */}
          <AnimatePresence>
            {flashIcon && (
              <motion.div
                key={`${flashIcon}-${Date.now()}`}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 0.92, scale: 1 }}
                exit={{ opacity: 0, scale: 1.08 }}
                transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <span className="liquid-glass flex h-14 w-14 items-center justify-center rounded-full text-[#F3EFE6]">
                  {flashIcon === 'pause' ? (
                    <Pause className="h-5 w-5" strokeWidth={1.6} />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5" strokeWidth={1.6} />
                  )}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Тонкая полоса прогресса внизу с перемоткой тапом */}
          <div
            ref={progressBarRef}
            onClick={handleSeek}
            onPointerDown={(e) => e.stopPropagation()}
            role="slider"
            aria-label="Прогресс видео"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="absolute inset-x-0 bottom-0 z-20 cursor-pointer px-4 pb-3 pt-6"
          >
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#F3EFE6]/25">
              <div
                className="h-full rounded-full bg-[#F3EFE6]"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <img
          src={item.src}
          alt={item.caption || 'Фотография из главы'}
          draggable="false"
          loading={isTop ? 'eager' : 'lazy'}
          className="h-full w-full select-none object-cover"
        />
      )}

      {/* Ненавязчивая подсказка свайпа на первой карточке до первого свайпа */}
      <AnimatePresence>
        {isTop && showSwipeHint && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
            className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4"
          >
            <div className="liquid-glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12px] text-[#F3EFE6]/90">
              <MoveHorizontal className="h-3.5 w-3.5 text-[#B85C5C]" strokeWidth={1.6} />
              <span>Свайпай фото влево или вправо</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Еле заметная верхняя каёмка стекла */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-[#F3EFE6]/10"
      />
    </motion.div>
  );
}

export default function PhotoStack({
  items,
  currentIndex,
  onChangeIndex,
  onOpenLightbox,
  nextChapterLabel,
  onNextChapter,
  showSwipeHint,
  onFirstSwipe,
}) {
  const total = items.length;
  const safeIndex = ((currentIndex % total) + total) % total;
  const currentItem = items[safeIndex];
  const isLastInChapter = safeIndex === total - 1;

  const handleStep = (delta) => {
    audioManager.playSfx('swipe');
    onFirstSwipe?.();
    onChangeIndex((safeIndex + delta + total) % total);
  };

  // СТРОГО 3 верхние карточки в DOM для стабильных 60 FPS
  const visibleCards = [];
  const count = Math.min(3, total);
  for (let offset = count - 1; offset >= 0; offset--) {
    const idx = (safeIndex + offset) % total;
    visibleCards.push({
      item: items[idx],
      idx,
      offset,
    });
  }

  return (
    <div className="flex flex-col items-center">
      {/* Стопка карточек */}
      <div className="relative h-[430px] w-full max-w-[340px]">
        {visibleCards.map(({ item, offset }) => (
          <StackCard
            key={item.id}
            item={item}
            stackOffset={offset}
            isTop={offset === 0}
            showSwipeHint={showSwipeHint && offset === 0}
            onSwipe={handleStep}
            onOpenLightbox={() => onOpenLightbox(safeIndex)}
          />
        ))}
      </div>

      {/* Подпись текущего кадра (если есть) */}
      <div className="mt-10 flex min-h-[44px] w-full max-w-[340px] items-center justify-center px-2 text-center">
        {currentItem.caption ? (
          <motion.p
            key={currentItem.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
            className="text-[14px] leading-[1.45] text-[#F3EFE6]/85"
          >
            {currentItem.caption}
          </motion.p>
        ) : (
          <p className="text-[12px] tracking-[0.04em] text-[#8C877E]/75">
            {currentItem.type === 'video'
              ? 'Нажми на видео, чтобы посмотреть'
              : 'Нажми на кадр, чтобы открыть полностью'}
          </p>
        )}
      </div>

      {/* Управление стопкой */}
      <div className="mt-3 flex w-full max-w-[340px] items-center justify-between">
        <motion.button
          type="button"
          onClick={() => handleStep(-1)}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          aria-label="Предыдущий кадр"
          className="liquid-glass flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6]"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
        </motion.button>

        <div className="tabular-nums text-[13px] tracking-[0.14em] text-[#8C877E]">
          <span className="text-[#F3EFE6]">{String(safeIndex + 1).padStart(2, '0')}</span>
          <span className="mx-1.5 opacity-50">/</span>
          <span>{String(total).padStart(2, '0')}</span>
        </div>

        <motion.button
          type="button"
          onClick={() => handleStep(1)}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          aria-label="Следующий кадр"
          className="liquid-glass flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6]"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
        </motion.button>
      </div>

      {/* Заметная кнопка перехода к следующей главе */}
      {nextChapterLabel && (
        <motion.button
          type="button"
          onClick={onNextChapter}
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
          className={`${
            isLastInChapter ? 'liquid-glass-accent text-[#F3EFE6]' : 'liquid-glass text-[#F3EFE6]/90'
          } mt-6 inline-flex min-h-[46px] items-center gap-2.5 rounded-full px-6 py-2.5 text-[14px] font-medium transition-colors`}
        >
          <span>Следующая глава</span>
          <span className="text-[#8C877E]">·</span>
          <span className="text-[#F3EFE6]/75">{nextChapterLabel}</span>
          <ArrowRight className="h-4 w-4 text-[#B85C5C]" strokeWidth={1.7} />
        </motion.button>
      )}
    </div>
  );
}
