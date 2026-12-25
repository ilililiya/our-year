import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { audioManager } from '../utils/audioManager.js';

// Функция проекции импульса по Apple WWDC "Designing Fluid Interfaces"
function project(velocityPxPerSec, decelerationRate = 0.992) {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

function StackCard({
  item,
  stackOffset,
  isTop,
  onSwipe,
  onOpenLightbox,
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-9, 9]);
  const cardOpacity = useTransform(x, [-280, 0, 280], [0.65, 1, 0.65]);
  const dragDistanceRef = useRef(0);
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    // При уходе карточки с вершины стопки останавливаем видео
    if (!isTop && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
  }, [isTop]);

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (vid && !vid.paused) {
        audioManager.onVideoStop(vid);
      }
    };
  }, []);

  const toggleVideo = (e) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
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
      const vid = videoRef.current;
      if (vid) {
        if (vid.paused) vid.play().catch(() => {});
        else vid.pause();
      }
      return;
    }
    onOpenLightbox();
  };

  // Визуальные слои для 3 видимых карточек в стопке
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
              audioManager.onVideoStop(e.currentTarget);
            }}
            className="h-full w-full object-cover"
          />
          <button
            type="button"
            onClick={toggleVideo}
            aria-label={isPlaying ? 'Пауза видео' : 'Воспроизвести видео'}
            className={`liquid-glass absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[#F3EFE6] transition-opacity duration-200 ${
              isPlaying ? 'opacity-0 hover:opacity-100' : 'opacity-100'
            }`}
          >
            {isPlaying ? (
              <Pause className="h-6 w-6" strokeWidth={1.6} />
            ) : (
              <Play className="ml-0.5 h-6 w-6" strokeWidth={1.6} />
            )}
          </button>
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
}) {
  const total = items.length;
  const safeIndex = ((currentIndex % total) + total) % total;
  const currentItem = items[safeIndex];

  const handleStep = (delta) => {
    audioManager.playSfx('swipe');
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
          <p className="text-[12px] tracking-[0.04em] text-[#8C877E]/70">
            Нажми на кадр, чтобы открыть полностью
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

      {/* Кнопка перехода к следующей главе */}
      {nextChapterLabel && (
        <motion.button
          type="button"
          onClick={onNextChapter}
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
          className="liquid-glass-subtle mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 text-[13px] text-[#F3EFE6]/85 transition-colors hover:text-[#F3EFE6]"
        >
          <span>Дальше: {nextChapterLabel}</span>
          <ArrowRight className="h-4 w-4 text-[#B85C5C]" strokeWidth={1.6} />
        </motion.button>
      )}
    </div>
  );
}
