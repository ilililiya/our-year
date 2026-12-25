import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics.js';
import { OutlineHeart } from './Accents.jsx';

// Проекция импульса по Apple WWDC "Designing Fluid Interfaces"
function project(velocityPxPerSec, decelerationRate = 0.992) {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

// Направленный вылет с наследованием реальной скорости пальца vx
const EXIT_VARIANTS = {
  exit: (custom) => {
    const dir = custom?.dir ?? -1;
    const vx = custom?.vx ?? 0;
    const extra = Math.min(180, Math.abs(vx) * 0.08);
    return {
      x: dir * (420 + extra),
      y: 24,
      rotate: dir * 16,
      opacity: 0,
      scale: 0.96,
      transition: {
        duration: 0.34,
        ease: [0.22, 1, 0.36, 1],
      },
    };
  },
};

function TopCard({
  item,
  stackPull,
  showSwipeHint,
  onCommitSwipe,
  onOpenLightbox,
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-14, 0, 14]);
  const cardOpacity = useTransform(x, [-360, -240, 0, 240, 360], [0.55, 0.95, 1, 0.95, 0.55]);

  const dragDistanceRef = useRef(0);
  const videoRef = useRef(null);
  const progressBarRef = useRef(null);
  const flashTimerRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [flashIcon, setFlashIcon] = useState(null);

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
    const dist = Math.hypot(info.offset.x, info.offset.y);
    dragDistanceRef.current = Math.max(dragDistanceRef.current, dist);
    const pull = Math.min(1, Math.abs(info.offset.x) / 165);
    stackPull.set(pull);
  };

  const handleDragEnd = (_, info) => {
    const projectedX = info.offset.x + project(info.velocity.x, 0.988) * 0.36;
    const committed = Math.abs(projectedX) > 95 || Math.abs(info.offset.x) > 80;

    if (committed) {
      const flyDir = projectedX < 0 ? -1 : 1;
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      onCommitSwipe(flyDir, info.velocity.x);
    } else {
      // Мягкий возврат карточки и подложки при отмене свайпа
      animate(stackPull, 0, {
        type: 'spring',
        stiffness: 360,
        damping: 32,
      });
    }
  };

  const handleTap = () => {
    if (dragDistanceRef.current > 10) return;
    if (item.type === 'video') {
      toggleVideo();
      return;
    }
    triggerLightHaptic();
    onOpenLightbox();
  };

  return (
    <motion.div
      variants={EXIT_VARIANTS}
      exit="exit"
      style={{
        x,
        y,
        rotate,
        opacity: cardOpacity,
        zIndex: 30,
        touchAction: 'none',
      }}
      drag
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={0.85}
      dragTransition={{ bounceStiffness: 420, bounceDamping: 32 }}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      onClick={handleTap}
      className="absolute inset-0 cursor-grab overflow-hidden rounded-[24px] border border-[#F3EFE6]/12 bg-[#141416] shadow-[0_22px_54px_rgba(0,0,0,0.62)] will-change-transform active:cursor-grabbing"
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
          decoding="async"
          loading="eager"
          className="h-full w-full select-none object-cover"
        />
      )}

      {/* Ненавязчивая подсказка свайпа на первой карточке до первого свайпа */}
      <AnimatePresence>
        {showSwipeHint && (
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

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-[#F3EFE6]/10"
      />
    </motion.div>
  );
}

function ChapterCompleteCard({
  chapterNumber,
  totalChapters,
  nextChapterLabel,
  nextChapterTitle,
  isFinalChapter,
  continuationUnlocked,
  onNextChapter,
  onOpenContinuation,
  onRestartChapter,
}) {
  return (
    <motion.div
      key="chapter-complete"
      initial={{ opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="liquid-glass-accent absolute inset-0 z-30 flex flex-col items-center justify-center rounded-[24px] px-6 text-center"
    >
      <OutlineHeart className="h-6 w-6 text-[#B85C5C]" />

      <p className="mt-4 text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
        {isFinalChapter
          ? `Все ${totalChapters} глав просмотрены`
          : `Глава ${String(chapterNumber).padStart(2, '0')} просмотрена`}
      </p>

      <h4 className="mt-3 font-serif text-[26px] font-light italic leading-[1.24] text-[#F3EFE6]">
        {isFinalChapter
          ? 'дальше — самое тёплое'
          : nextChapterTitle || nextChapterLabel}
      </h4>

      <div className="mt-7 flex w-full flex-col items-center gap-3">
        {isFinalChapter ? (
          <motion.button
            type="button"
            onClick={() => {
              triggerMediumHaptic();
              onOpenContinuation();
            }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#B85C5C]/40 bg-[#B85C5C]/20 px-6 text-[14px] font-medium text-[#F3EFE6] shadow-[0_10px_28px_rgba(184,92,92,0.18)]"
          >
            <span>
              {continuationUnlocked ? 'К любимому кружочку' : 'Открыть продолжение'}
            </span>
            <ArrowDown className="h-4 w-4 text-[#F3EFE6]" strokeWidth={1.7} />
          </motion.button>
        ) : (
          <motion.button
            type="button"
            onClick={() => {
              triggerMediumHaptic();
              onNextChapter();
            }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#B85C5C]/40 bg-[#B85C5C]/20 px-6 text-[14px] font-medium text-[#F3EFE6] shadow-[0_10px_28px_rgba(184,92,92,0.18)]"
          >
            <span>Перейти к следующей главе</span>
            <ArrowRight className="h-4 w-4 text-[#F3EFE6]" strokeWidth={1.7} />
          </motion.button>
        )}

        <motion.button
          type="button"
          onClick={() => {
            triggerLightHaptic();
            onRestartChapter();
          }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-[13px] text-[#8C877E] transition-colors hover:text-[#F3EFE6]"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span>Посмотреть ещё раз</span>
        </motion.button>
      </div>
    </motion.div>
  );
}

export default function PhotoStack({
  items,
  chapterNumber,
  totalChapters,
  currentIndex,
  isFinished,
  onChangeIndex,
  onSetFinished,
  onOpenLightbox,
  nextChapterLabel,
  nextChapterTitle,
  isFinalChapter,
  continuationUnlocked,
  onNextChapter,
  onOpenContinuation,
  showSwipeHint,
  onFirstSwipe,
}) {
  const total = items.length;
  const safeIndex = Math.max(0, Math.min(total - 1, currentIndex));
  const currentItem = items[safeIndex];

  // Отдельный контейнер подложки: 0.94 * 1.0638 = 1.000 — нулевой скачок при смене карточек!
  const stackPull = useMotionValue(0);
  const underScale = useTransform(stackPull, [0, 1], [1, 1.0638]);
  const underY = useTransform(stackPull, [0, 1], [0, -14]);

  const [exitCustom, setExitCustom] = useState({ dir: -1, vx: 0 });

  // Предзагрузка следующих 2 фото в память GPU, чтобы при быстром свайпе не было фризов
  useEffect(() => {
    [safeIndex + 1, safeIndex + 2].forEach((idx) => {
      const candidate = items[idx];
      if (candidate && candidate.type === 'image') {
        const img = new Image();
        img.decoding = 'async';
        img.src = candidate.src;
      }
    });
  }, [safeIndex, items]);

  const handleCommitSwipe = (flyDir, vx = 0) => {
    setExitCustom({ dir: flyDir, vx });
    audioManager.playSfx('swipe');
    triggerLightHaptic();
    onFirstSwipe?.();
    stackPull.set(0);

    if (flyDir < 0) {
      // Свайп влево — вперёд
      if (safeIndex >= total - 1) {
        onSetFinished(true);
      } else {
        onChangeIndex(safeIndex + 1);
      }
    } else {
      // Свайп вправо — назад
      if (safeIndex > 0) {
        onChangeIndex(safeIndex - 1);
      }
    }
  };

  const handlePrevBtn = () => {
    audioManager.playSfx('swipe');
    triggerLightHaptic();
    onFirstSwipe?.();
    stackPull.set(0);
    if (isFinished) {
      onSetFinished(false);
      onChangeIndex(total - 1);
      return;
    }
    if (safeIndex > 0) {
      setExitCustom({ dir: 1, vx: 0 });
      onChangeIndex(safeIndex - 1);
    }
  };

  const handleNextBtn = () => {
    audioManager.playSfx('swipe');
    triggerLightHaptic();
    onFirstSwipe?.();
    stackPull.set(0);
    if (isFinished) return;
    setExitCustom({ dir: -1, vx: 0 });
    if (safeIndex >= total - 1) {
      onSetFinished(true);
    } else {
      onChangeIndex(safeIndex + 1);
    }
  };

  const handleRestartChapter = () => {
    audioManager.playSfx('swipe');
    stackPull.set(0);
    onSetFinished(false);
    onChangeIndex(0);
  };

  // Только 2 карточки в подложке + 1 верхняя = строго 3 карточки в DOM
  const next1 = !isFinished && safeIndex + 1 < total ? items[safeIndex + 1] : null;
  const next2 = !isFinished && safeIndex + 2 < total ? items[safeIndex + 2] : null;

  return (
    <div className="flex flex-col items-center">
      {/* Стопка карточек */}
      <div className="relative h-[430px] w-full max-w-[340px]">
        {/* Подложка: математически точно дотягивается до scale=1, y=0 во время перетаскивания */}
        {!isFinished && (next1 || next2) && (
          <motion.div
            style={{ scale: underScale, y: underY }}
            className="pointer-events-none absolute inset-0 origin-center will-change-transform"
            aria-hidden="true"
          >
            {next2 && (
              <div
                key={`u2-${next2.id}`}
                style={{
                  transform: 'translate3d(0, 28px, 0) scale(0.8836) rotate(2.1deg)',
                  opacity: 0.45,
                  zIndex: 10,
                }}
                className="absolute inset-0 overflow-hidden rounded-[24px] border border-[#F3EFE6]/8 bg-[#141416] shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
              >
                {next2.type === 'video' ? (
                  <img
                    src={next2.poster}
                    alt=""
                    draggable="false"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={next2.src}
                    alt=""
                    draggable="false"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            )}

            {next1 && (
              <div
                key={`u1-${next1.id}`}
                style={{
                  transform: 'translate3d(0, 14px, 0) scale(0.94) rotate(-1.6deg)',
                  opacity: 0.8,
                  zIndex: 20,
                }}
                className="absolute inset-0 overflow-hidden rounded-[24px] border border-[#F3EFE6]/10 bg-[#141416] shadow-[0_18px_42px_rgba(0,0,0,0.52)]"
              >
                {next1.type === 'video' ? (
                  <img
                    src={next1.poster}
                    alt=""
                    draggable="false"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={next1.src}
                    alt=""
                    draggable="false"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* Верхняя активная карточка ИЛИ карточка завершения главы */}
        <AnimatePresence initial={false} custom={exitCustom}>
          {isFinished ? (
            <ChapterCompleteCard
              key="chapter-complete-card"
              chapterNumber={chapterNumber}
              totalChapters={totalChapters}
              nextChapterLabel={nextChapterLabel}
              nextChapterTitle={nextChapterTitle}
              isFinalChapter={isFinalChapter}
              continuationUnlocked={continuationUnlocked}
              onNextChapter={onNextChapter}
              onOpenContinuation={onOpenContinuation}
              onRestartChapter={handleRestartChapter}
            />
          ) : (
            <TopCard
              key={currentItem.id}
              item={currentItem}
              stackPull={stackPull}
              showSwipeHint={showSwipeHint}
              onCommitSwipe={handleCommitSwipe}
              onOpenLightbox={() => onOpenLightbox(safeIndex)}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Подпись: если текст есть — выделяем в красивой стеклянной плашке; если нет — НИЧЕГО не пишем */}
      <div className="mt-9 flex min-h-[24px] w-full max-w-[340px] items-center justify-center px-1 text-center">
        <AnimatePresence mode="wait">
          {!isFinished && currentItem.caption ? (
            <motion.div
              key={currentItem.id}
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
              className="liquid-glass-accent inline-flex max-w-full items-center gap-2.5 rounded-2xl border-[#B85C5C]/30 px-4 py-2.5 shadow-[0_10px_26px_rgba(184,92,92,0.12)]"
            >
              <OutlineHeart className="h-3.5 w-3.5 shrink-0 text-[#B85C5C]" />
              <p className="text-[14.5px] font-normal leading-[1.42] text-[#F3EFE6]">
                {currentItem.caption}
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Управление стопкой */}
      <div className="mt-3 flex w-full max-w-[340px] items-center justify-between">
        <motion.button
          type="button"
          onClick={handlePrevBtn}
          disabled={!isFinished && safeIndex === 0}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          aria-label="Предыдущий кадр"
          className="liquid-glass flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6] transition-opacity disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
        </motion.button>

        <div className="tabular-nums text-[13px] tracking-[0.14em] text-[#8C877E]">
          {isFinished ? (
            <span className="text-[#F3EFE6]/85">Готово</span>
          ) : (
            <>
              <span className="text-[#F3EFE6]">{String(safeIndex + 1).padStart(2, '0')}</span>
              <span className="mx-1.5 opacity-50">/</span>
              <span>{String(total).padStart(2, '0')}</span>
            </>
          )}
        </div>

        <motion.button
          type="button"
          onClick={handleNextBtn}
          disabled={isFinished}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          aria-label="Следующий кадр"
          className="liquid-glass flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6] transition-opacity disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
        </motion.button>
      </div>

      {/* Кнопка быстрого перехода к следующей главе (внизу всегда доступна, кроме экрана завершения) */}
      {!isFinished && nextChapterLabel && (
        <motion.button
          type="button"
          onClick={() => {
            triggerMediumHaptic();
            onNextChapter();
          }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
          className={`${
            safeIndex === total - 1
              ? 'liquid-glass-accent text-[#F3EFE6]'
              : 'liquid-glass text-[#F3EFE6]/90'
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
