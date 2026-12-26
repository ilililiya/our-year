import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls, useInView } from 'framer-motion';
import { ArrowDown, ArrowRight, Check, Layers, LayoutGrid, Lock, Play } from 'lucide-react';
import { CHAPTERS } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics.js';
import { OutlineHeart, Watermark26 } from './Accents.jsx';
import HapticButton from './HapticButton.jsx';
import PhotoStack from './PhotoStack.jsx';

const ALL_ITEMS_COUNT = CHAPTERS.reduce((sum, ch) => sum + ch.items.length, 0);

// Единый сквозной список всех 59 кадров архива для бесшовного листания глав в полноэкранном Lightbox
const ALL_ARCHIVE_ITEMS = [];
const ARCHIVE_GLOBAL_INDEX = new Map();
CHAPTERS.forEach((ch, chapterIdx) => {
  ch.items.forEach((item, indexInChapter) => {
    ARCHIVE_GLOBAL_INDEX.set(item.id, ALL_ARCHIVE_ITEMS.length);
    ALL_ARCHIVE_ITEMS.push({
      ...item,
      chapterIdx,
      chapterTabLabel: ch.tabLabel,
      indexInChapter,
      chapterTotal: ch.items.length,
    });
  });
});

function ChapterGridView({
  chapter,
  viewedIds,
  onMarkViewed,
  onOpenArchiveLightbox,
  onSwipeNextChapter,
  onStepPrevChapter,
  canGoPrevChapter,
  nextSwipeChapter,
  allArchiveViewed,
  nextIncompleteChapter,
  continuationUnlocked,
  onGoToChapter,
  onOpenContinuation,
}) {
  const tileRefs = useRef(new Map());
  const swipeStartRef = useRef(null);

  // Один общий IntersectionObserver автоматически отмечает кадры просмотренными при прокрутке сетки
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const itemId = entry.target.getAttribute('data-item-id');
            if (itemId) onMarkViewed?.(itemId);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.35 }
    );

    tileRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [chapter.id, onMarkViewed]);

  const handleGridPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleGridPointerUp = (e) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 72 && Math.abs(dx) > Math.abs(dy) * 1.65) {
      if (dx < 0 && nextSwipeChapter) {
        triggerMediumHaptic();
        audioManager.playSfx('swipe');
        onSwipeNextChapter?.();
      } else if (dx > 0 && canGoPrevChapter) {
        triggerLightHaptic();
        audioManager.playSfx('swipe');
        onStepPrevChapter?.();
      }
    }
  };

  return (
    <motion.div
      key={`grid-${chapter.id}`}
      onPointerDown={handleGridPointerDown}
      onPointerUp={handleGridPointerUp}
      onPointerCancel={() => {
        swipeStartRef.current = null;
      }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="px-4"
    >
      <div className="grid grid-cols-2 gap-2.5">
        {chapter.items.map((item, idx) => {
          const thumbSrc = item.type === 'video' ? item.poster : item.src;
          const isViewed = viewedIds.has(item.id);

          return (
            <HapticButton
              key={item.id}
              ref={(el) => {
                if (el) tileRefs.current.set(item.id, el);
                else tileRefs.current.delete(item.id);
              }}
              data-item-id={item.id}
              haptic="light"
              onClick={() => {
                audioManager.playSfx('tap');
                onMarkViewed?.(item.id);
                onOpenArchiveLightbox(item.id);
              }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              className="cv-auto group relative aspect-[4/5] w-full overflow-hidden rounded-[20px] border border-[#F3EFE6]/10 bg-[#141416] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
            >
              <img
                src={thumbSrc}
                alt={item.caption || `Кадр ${idx + 1}`}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-300 group-active:scale-[1.03]"
              />

              {/* Номер кадра */}
              <span className="tabular-nums absolute left-2 top-2 rounded-full bg-[#0B0B0C]/65 px-2 py-0.5 text-[10px] tracking-[0.06em] text-[#F3EFE6]/85">
                {String(idx + 1).padStart(2, '0')}
              </span>

              {/* Отметка просмотренного */}
              {isViewed && (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#0B0B0C]/65 text-[#B85C5C]"
                >
                  <Check className="h-3 w-3" strokeWidth={2.4} />
                </span>
              )}

              {/* Иконка видео */}
              {item.type === 'video' && (
                <span
                  aria-hidden="true"
                  className="liquid-glass-float absolute inset-0 m-auto flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6]"
                >
                  <Play className="ml-0.5 h-4 w-4" fill="currentColor" strokeWidth={1.6} />
                </span>
              )}

              {/* Подпись внизу карточки (если есть) */}
              {item.caption && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0B0C]/90 via-[#0B0B0C]/55 to-transparent px-2.5 pb-2.5 pt-7">
                  <div className="flex items-center gap-1.5">
                    <OutlineHeart className="h-3 w-3 shrink-0 text-[#B85C5C]" />
                    <p className="truncate text-[11.5px] leading-tight text-[#F3EFE6]/95">
                      {item.caption}
                    </p>
                  </div>
                </div>
              )}
            </HapticButton>
          );
        })}
      </div>

      {/* Удобная кнопка перехода дальше прямо внизу сетки */}
      <div className="mt-6 flex justify-center">
        {allArchiveViewed ? (
          <HapticButton
            haptic="medium"
            onClick={() => onOpenContinuation(false)}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
            className="liquid-glass-accent inline-flex min-h-[48px] items-center gap-2 rounded-full px-6 py-2.5 text-[14px] font-medium text-[#F3EFE6]"
          >
            <span>{continuationUnlocked ? 'К любимому кружочку' : 'Открыть продолжение'}</span>
            <ArrowDown className="h-4 w-4 text-[#B85C5C]" strokeWidth={1.8} />
          </HapticButton>
        ) : nextIncompleteChapter ? (
          <HapticButton
            haptic="medium"
            onClick={() => onGoToChapter(nextIncompleteChapter.idx)}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
            className="liquid-glass-accent inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 py-2.5 text-[14px] font-medium text-[#F3EFE6]"
          >
            <span>Дальше · {nextIncompleteChapter.tabLabel}</span>
            <ArrowRight className="h-4 w-4 text-[#B85C5C]" strokeWidth={1.8} />
          </HapticButton>
        ) : null}
      </div>
    </motion.div>
  );
}

export default function ChaptersGallery({
  viewedIds,
  syncedArchivePos,
  onMarkViewed,
  onOpenLightbox,
  archiveCompleted,
  onArchiveCompleteChange,
  continuationUnlocked,
  onUnlockContinuation,
}) {
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [viewMode, setViewMode] = useState('stack'); // 'stack' | 'grid'
  const [cardIndices, setCardIndices] = useState(() => CHAPTERS.map(() => 0));
  const [finishedMap, setFinishedMap] = useState(() => CHAPTERS.map(() => false));
  const [hasSwipedOnce, setHasSwipedOnce] = useState(false);

  const stageRef = useRef(null);
  const lockShakeControls = useAnimationControls();

  const isStageInView = useInView(stageRef, { once: true, amount: 0.15 });

  // Синхронизируем выбранную главу и индекс карточки, когда пользователь листает главы внутри Lightbox
  useEffect(() => {
    if (!syncedArchivePos) return;
    const { chapterIdx, cardIdx } = syncedArchivePos;
    setActiveChapterIdx(chapterIdx);
    setCardIndices((prev) => {
      if (prev[chapterIdx] === cardIdx) return prev;
      const copy = [...prev];
      copy[chapterIdx] = cardIdx;
      return copy;
    });
    setFinishedMap((prev) => {
      if (!prev[chapterIdx]) return prev;
      const copy = [...prev];
      copy[chapterIdx] = false;
      return copy;
    });
  }, [syncedArchivePos]);

  const handleOpenArchiveLightbox = useCallback(
    (itemId) => {
      const globalIdx = ARCHIVE_GLOBAL_INDEX.get(itemId);
      if (typeof globalIdx === 'number') {
        onOpenLightbox(ALL_ARCHIVE_ITEMS, globalIdx, true);
      }
    },
    [onOpenLightbox]
  );

  const activeChapter = CHAPTERS[activeChapterIdx];
  const currentCardIdx = cardIndices[activeChapterIdx] || 0;
  const isCurrentFinished = finishedMap[activeChapterIdx] || false;

  // Отмечаем открытый кадр просмотренным при появлении архива на экране
  useEffect(() => {
    if (!isStageInView || viewMode !== 'stack' || isCurrentFinished) return;
    const item = activeChapter.items[currentCardIdx];
    if (item?.id) {
      onMarkViewed?.(item.id);
    }
  }, [isStageInView, viewMode, isCurrentFinished, activeChapter, currentCardIdx, onMarkViewed]);

  const chapterStats = useMemo(
    () =>
      CHAPTERS.map((ch, idx) => {
        let viewedCount = 0;
        let firstUnviewedIdx = -1;
        ch.items.forEach((it, itemIdx) => {
          if (viewedIds.has(it.id)) {
            viewedCount += 1;
          } else if (firstUnviewedIdx === -1) {
            firstUnviewedIdx = itemIdx;
          }
        });
        const cover = ch.items[0];
        return {
          idx,
          id: ch.id,
          tabLabel: ch.tabLabel,
          title: ch.title,
          coverSrc: cover?.type === 'video' ? cover.poster : cover?.src,
          viewedCount,
          total: ch.items.length,
          complete: viewedCount === ch.items.length,
          ratio: ch.items.length > 0 ? viewedCount / ch.items.length : 0,
          firstUnviewedIdx: firstUnviewedIdx === -1 ? 0 : firstUnviewedIdx,
        };
      }),
    [viewedIds]
  );

  const completedChaptersCount = useMemo(
    () => chapterStats.filter((s) => s.complete).length,
    [chapterStats]
  );

  const allArchiveViewed =
    completedChaptersCount === CHAPTERS.length && viewedIds.size >= ALL_ITEMS_COUNT;

  const currentChapterStat = chapterStats[activeChapterIdx];

  const nextIncompleteChapter = useMemo(() => {
    for (let i = activeChapterIdx + 1; i < chapterStats.length; i += 1) {
      if (!chapterStats[i].complete) return chapterStats[i];
    }
    for (let i = 0; i < activeChapterIdx; i += 1) {
      if (!chapterStats[i].complete) return chapterStats[i];
    }
    return null;
  }, [activeChapterIdx, chapterStats]);

  // Следующая глава для бесшовного свайпа после последней фотки текущей главы
  const nextSwipeChapter = useMemo(() => {
    if (activeChapterIdx + 1 < CHAPTERS.length) {
      const seqStat = chapterStats[activeChapterIdx + 1];
      return {
        idx: seqStat.idx,
        tabLabel: seqStat.tabLabel,
        startIdx: seqStat.complete ? 0 : seqStat.firstUnviewedIdx,
        items: CHAPTERS[seqStat.idx].items,
      };
    }
    if (nextIncompleteChapter && nextIncompleteChapter.idx !== activeChapterIdx) {
      return {
        idx: nextIncompleteChapter.idx,
        tabLabel: nextIncompleteChapter.tabLabel,
        startIdx: nextIncompleteChapter.firstUnviewedIdx,
        items: CHAPTERS[nextIncompleteChapter.idx].items,
      };
    }
    if (continuationUnlocked) {
      const firstStat = chapterStats[0];
      return {
        idx: firstStat.idx,
        tabLabel: firstStat.tabLabel,
        startIdx: 0,
        items: CHAPTERS[0].items,
      };
    }
    return null;
  }, [activeChapterIdx, chapterStats, continuationUnlocked, nextIncompleteChapter]);

  // Первые 2 кадра следующей главы сразу лежат под последней карточкой для 120 FPS перехода
  const nextChapterPreviewItems = useMemo(() => {
    if (!nextSwipeChapter) return [];
    return nextSwipeChapter.items.slice(
      nextSwipeChapter.startIdx,
      nextSwipeChapter.startIdx + 2
    );
  }, [nextSwipeChapter]);

  useEffect(() => {
    if (archiveCompleted !== allArchiveViewed) {
      onArchiveCompleteChange?.(allArchiveViewed);
    }
  }, [archiveCompleted, allArchiveViewed, onArchiveCompleteChange]);

  const handleSelectChapter = useCallback(
    (idx, options = {}) => {
      const { jumpToFirstUnviewed = false, scrollToStage = false } = options;
      const stat = chapterStats[idx];

      if (idx !== activeChapterIdx) {
        triggerLightHaptic();
        audioManager.playSfx('tap');
        setActiveChapterIdx(idx);
      } else {
        triggerLightHaptic();
      }

      if (jumpToFirstUnviewed && stat) {
        setCardIndices((prev) => {
          const copy = [...prev];
          copy[idx] = stat.firstUnviewedIdx;
          return copy;
        });
      }

      setFinishedMap((prev) => {
        if (!prev[idx]) return prev;
        const copy = [...prev];
        copy[idx] = false;
        return copy;
      });

      if (scrollToStage) {
        requestAnimationFrame(() => {
          stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    },
    [activeChapterIdx, chapterStats]
  );

  const handleChangeViewMode = (mode) => {
    if (mode === viewMode) return;
    triggerLightHaptic();
    audioManager.playSfx('tap');
    setViewMode(mode);
  };

  const handleChangeCardIndex = useCallback(
    (nextIdx) => {
      setCardIndices((prev) => {
        const copy = [...prev];
        copy[activeChapterIdx] = nextIdx;
        return copy;
      });
    },
    [activeChapterIdx]
  );

  const handleSetFinished = useCallback(
    (val) => {
      setFinishedMap((prev) => {
        const copy = [...prev];
        copy[activeChapterIdx] = val;
        return copy;
      });
    },
    [activeChapterIdx]
  );

  // Бесшовный переход свайпом с последней фотографии на следующую главу (или сразу к продолжению после 5-й главы)
  const handleSwipeToNextChapter = useCallback(() => {
    if (!nextSwipeChapter) {
      if (allArchiveViewed && !continuationUnlocked) {
        audioManager.playSfx('unlock');
        onUnlockContinuation(true);
      }
      handleSetFinished(true);
      return;
    }

    const { idx: targetIdx, startIdx, items: targetItems } = nextSwipeChapter;
    setActiveChapterIdx(targetIdx);
    setCardIndices((prev) => {
      const copy = [...prev];
      copy[targetIdx] = startIdx;
      return copy;
    });
    setFinishedMap((prev) => {
      if (!prev[targetIdx]) return prev;
      const copy = [...prev];
      copy[targetIdx] = false;
      return copy;
    });

    const firstItem = targetItems[startIdx];
    if (firstItem?.id) {
      onMarkViewed?.(firstItem.id);
    }
  }, [
    allArchiveViewed,
    continuationUnlocked,
    handleSetFinished,
    nextSwipeChapter,
    onMarkViewed,
    onUnlockContinuation,
  ]);

  // Шаг назад с первого кадра главы на последний кадр предыдущей главы
  const handleStepToPrevChapter = useCallback(() => {
    if (activeChapterIdx <= 0) return null;
    const prevIdx = activeChapterIdx - 1;
    const prevItems = CHAPTERS[prevIdx].items;
    const lastIdx = Math.max(0, prevItems.length - 1);

    setActiveChapterIdx(prevIdx);
    setCardIndices((prev) => {
      const copy = [...prev];
      copy[prevIdx] = lastIdx;
      return copy;
    });
    setFinishedMap((prev) => {
      if (!prev[prevIdx]) return prev;
      const copy = [...prev];
      copy[prevIdx] = false;
      return copy;
    });

    return prevItems[lastIdx] || null;
  }, [activeChapterIdx]);

  const handleOpenNextSection = (force = false) => {
    if (!allArchiveViewed && !force) return;
    triggerMediumHaptic();
    audioManager.playSfx('unlock');
    onUnlockContinuation(force);
  };

  const handleLockedTap = () => {
    triggerLightHaptic();
    audioManager.playSfx('tap');
    lockShakeControls.start({
      x: [0, -7, 7, -4, 4, 0],
      transition: { duration: 0.34, ease: [0.36, 0.07, 0.19, 0.97] },
    });
    const targetChapter = currentChapterStat.complete
      ? nextIncompleteChapter
      : currentChapterStat;
    if (targetChapter) {
      handleSelectChapter(targetChapter.idx, {
        jumpToFirstUnviewed: true,
        scrollToStage: true,
      });
    }
  };

  const progressRatio = Math.min(1, viewedIds.size / ALL_ITEMS_COUNT);

  return (
    <section className="relative overflow-x-clip pt-2">
      <Watermark26 className="absolute -left-3 top-0 text-[138px]" />

      {/* Заголовок раздела + общий прогресс архива */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mb-5 px-4"
      >
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
                Архив · {CHAPTERS.length} глав
              </p>
              <OutlineHeart className="h-3 w-3 text-[#B85C5C]/75" />
            </div>
            <h2 className="mt-1 font-serif text-[34px] font-light leading-none tracking-[-0.015em] text-[#F3EFE6]">
              Наши главы
            </h2>
          </div>

          <div className="tabular-nums liquid-glass-subtle inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] text-[#F3EFE6]/85">
            <span>{viewedIds.size}</span>
            <span className="text-[#8C877E]">/</span>
            <span className="text-[#8C877E]">{ALL_ITEMS_COUNT}</span>
          </div>
        </div>

        {/* Тонкая полоса общего прогресса на GPU (scaleX) */}
        <div className="mt-3.5 h-[3px] w-full overflow-hidden rounded-full bg-[#F3EFE6]/10">
          <motion.div
            initial={false}
            animate={{ scaleX: progressRatio }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full rounded-full bg-gradient-to-r from-[#B85C5C] to-[#F3EFE6]/85"
          />
        </div>
      </motion.div>

      {/* Переработанное Bento-меню глав: все 5 глав видны сразу с обложками и прогрессом */}
      <div
        className="relative z-10 grid grid-cols-2 gap-2 px-4"
        role="tablist"
        aria-label="Главы нашего года"
      >
        {chapterStats.map((stat, idx) => {
          const isActive = idx === activeChapterIdx;
          const isFeaturedWide = idx === chapterStats.length - 1;
          const [numPart, ...nameParts] = stat.tabLabel.split(' · ');
          const chapterName = nameParts.join(' · ') || stat.tabLabel;

          return (
            <HapticButton
              key={stat.id}
              role="tab"
              haptic="none"
              aria-selected={isActive}
              onClick={() => handleSelectChapter(idx)}
              whileTap={{ scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              className={`relative flex items-center gap-2.5 overflow-hidden rounded-[18px] p-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C] ${
                isFeaturedWide ? 'col-span-2' : 'col-span-1'
              }`}
            >
              {/* Фон и 120 FPS пружинная подсветка активной главы */}
              {isActive ? (
                <motion.span
                  layoutId="activeChapterCard"
                  style={{ borderRadius: 18 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="liquid-glass-accent absolute inset-0 rounded-[18px]"
                  aria-hidden="true"
                />
              ) : (
                <span
                  className="liquid-glass-subtle absolute inset-0 rounded-[18px]"
                  aria-hidden="true"
                />
              )}

              {/* Обложка главы */}
              <div
                className={`relative z-10 h-10 w-10 shrink-0 overflow-hidden rounded-[12px] border bg-[#141416] ${
                  isActive ? 'border-[#B85C5C]/60' : 'border-[#F3EFE6]/[0.12]'
                }`}
              >
                <img
                  src={stat.coverSrc}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>

              {/* Название и счётчик кадров */}
              <div className="relative z-10 min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="tabular-nums text-[10px] uppercase tracking-[0.14em] text-[#8C877E]">
                    {numPart}
                  </span>
                  {stat.complete ? (
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#B85C5C]/25 text-[#B85C5C]"
                      aria-label="Глава просмотрена"
                    >
                      <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                    </span>
                  ) : (
                    <span className="tabular-nums text-[10.5px] text-[#8C877E]">
                      {stat.viewedCount}/{stat.total}
                    </span>
                  )}
                </div>
                <p
                  className={`mt-0.5 truncate text-[13.5px] font-medium leading-tight ${
                    isActive ? 'text-[#F3EFE6]' : 'text-[#F3EFE6]/[0.78]'
                  }`}
                >
                  {chapterName}
                </p>
                {isFeaturedWide && (
                  <p className="mt-0.5 text-[11px] text-[#8C877E]">
                    {stat.total} кадров — самая любимая коллекция
                  </p>
                )}
              </div>

              {/* Тонкая полоса прогресса внизу карточки главы */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2.5 bottom-0 h-[2px] overflow-hidden rounded-full bg-[#F3EFE6]/[0.07]"
              >
                <motion.span
                  initial={false}
                  animate={{ scaleX: stat.ratio }}
                  transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                  style={{ transformOrigin: 'left center' }}
                  className={`block h-full w-full rounded-full ${
                    stat.complete ? 'bg-[#B85C5C]' : 'bg-[#F3EFE6]/55'
                  }`}
                />
              </span>
            </HapticButton>
          );
        })}
      </div>

      {/* Сцена активной главы: описание + iOS переключатель «Стопка / Сетка» */}
      <div ref={stageRef} className="relative z-10 mt-6 scroll-mt-14">
        <div className="mb-4 px-4 text-center">
          <AnimatePresence mode="wait">
            <motion.p
              key={activeChapter.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="font-serif text-[22px] font-light italic leading-[1.26] text-[#F3EFE6]/95"
            >
              {activeChapter.title}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Строка управления режимом просмотра */}
        <div className="mb-5 flex items-center justify-between gap-3 px-4">
          <p className="tabular-nums text-[12px] text-[#8C877E]">
            {activeChapter.tabLabel} ·{' '}
            <span className="text-[#F3EFE6]/80">
              {currentChapterStat.viewedCount} из {currentChapterStat.total}
            </span>
          </p>

          {/* iOS Segmented Control: Стопка / Сетка */}
          <div
            className="liquid-glass-subtle relative inline-flex rounded-full p-1"
            role="group"
            aria-label="Режим просмотра фотографий"
          >
            {[
              { id: 'stack', label: 'Стопка', Icon: Layers },
              { id: 'grid', label: 'Сетка', Icon: LayoutGrid },
            ].map(({ id, label, Icon }) => {
              const selected = viewMode === id;
              return (
                <HapticButton
                  key={id}
                  haptic="none"
                  onClick={() => handleChangeViewMode(id)}
                  aria-pressed={selected}
                  className={`relative inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C] ${
                    selected ? 'text-[#F3EFE6]' : 'text-[#8C877E] hover:text-[#F3EFE6]/80'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="chapterViewModePill"
                      style={{ borderRadius: 9999 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                      className="liquid-glass-accent absolute inset-0 rounded-full"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" strokeWidth={1.7} />
                  <span className="relative z-10">{label}</span>
                </HapticButton>
              );
            })}
          </div>
        </div>

        {/* Основной просмотр: 120 FPS Стопка (постоянно смонтирована между главами!) или Apple Photos Сетка */}
        <AnimatePresence mode="wait">
          {viewMode === 'stack' ? (
            <motion.div
              key="stack-mode"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="px-4"
            >
              <PhotoStack
                chapterId={activeChapter.id}
                items={activeChapter.items}
                viewedIds={viewedIds}
                nextSwipeChapter={nextSwipeChapter}
                nextChapterPreviewItems={nextChapterPreviewItems}
                canGoPrevChapter={activeChapterIdx > 0}
                chapterNumber={activeChapterIdx + 1}
                totalChapters={CHAPTERS.length}
                currentIndex={currentCardIdx}
                isFinished={isCurrentFinished}
                isCurrentChapterComplete={currentChapterStat.complete}
                allArchiveViewed={allArchiveViewed}
                nextIncompleteChapter={nextIncompleteChapter}
                continuationUnlocked={continuationUnlocked}
                onChangeIndex={handleChangeCardIndex}
                onSetFinished={handleSetFinished}
                onMarkViewed={onMarkViewed}
                onOpenLightbox={(idx) => {
                  const item = activeChapter.items[idx];
                  if (item?.id) handleOpenArchiveLightbox(item.id);
                }}
                onSwipeNextChapter={handleSwipeToNextChapter}
                onStepPrevChapter={handleStepToPrevChapter}
                onGoToChapter={(targetIdx) =>
                  handleSelectChapter(targetIdx, {
                    jumpToFirstUnviewed: true,
                    scrollToStage: true,
                  })
                }
                onOpenContinuation={handleOpenNextSection}
                showSwipeHint={
                  !hasSwipedOnce &&
                  activeChapterIdx === 0 &&
                  currentCardIdx === 0 &&
                  !isCurrentFinished
                }
                onFirstSwipe={() => setHasSwipedOnce(true)}
              />
            </motion.div>
          ) : (
            <ChapterGridView
              key={`grid-wrap-${activeChapter.id}`}
              chapter={activeChapter}
              viewedIds={viewedIds}
              onMarkViewed={onMarkViewed}
              onOpenArchiveLightbox={handleOpenArchiveLightbox}
              onSwipeNextChapter={handleSwipeToNextChapter}
              onStepPrevChapter={handleStepToPrevChapter}
              canGoPrevChapter={activeChapterIdx > 0}
              nextSwipeChapter={nextSwipeChapter}
              allArchiveViewed={allArchiveViewed}
              nextIncompleteChapter={nextIncompleteChapter}
              continuationUnlocked={continuationUnlocked}
              onGoToChapter={(targetIdx) =>
                handleSelectChapter(targetIdx, {
                  jumpToFirstUnviewed: true,
                  scrollToStage: true,
                })
              }
              onOpenContinuation={handleOpenNextSection}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Стоп-блок продолжения */}
      <AnimatePresence mode="wait">
        {!continuationUnlocked && (
          <motion.div
            key="archive-stop-block"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 mt-10 px-4 pb-16"
          >
            {allArchiveViewed ? (
              <motion.div
                key="archive-unlocked-cta"
                initial={{ opacity: 0, scale: 0.95, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center text-center"
              >
                <div className="mb-3 inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.18em] text-[#B85C5C]">
                  <OutlineHeart className="h-3.5 w-3.5" />
                  <span>Весь архив просмотрен</span>
                </div>
                <HapticButton
                  haptic="none"
                  onClick={() => handleOpenNextSection(false)}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                  className="liquid-glass-accent inline-flex min-h-[52px] items-center gap-2.5 rounded-full px-7 py-3 text-[15px] font-medium text-[#F3EFE6] shadow-[0_14px_38px_rgba(184,92,92,0.18)]"
                >
                  <span>Открыть продолжение</span>
                  <ArrowDown className="h-4 w-4 text-[#B85C5C]" strokeWidth={1.8} />
                </HapticButton>
                <p className="mt-3 text-[12px] text-[#8C877E]">
                  Дальше — любимый кружочек, письмо, послания и секретный бонус
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="archive-locked-card"
                animate={lockShakeControls}
                className="liquid-glass-subtle flex flex-col items-center rounded-[24px] px-5 py-6 text-center"
              >
                <HapticButton
                  haptic="none"
                  onClick={handleLockedTap}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                  className="relative flex cursor-pointer flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B85C5C]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F3EFE6]/10 bg-[#0B0B0C]/65 text-[#B85C5C]">
                    <Lock className="h-4 w-4" strokeWidth={1.6} />
                  </span>
                  <p className="mt-3.5 text-[14px] leading-[1.45] text-[#F3EFE6]/90">
                    Посмотри все фото и видео в главах — дальше откроется продолжение
                  </p>
                </HapticButton>

                <div className="mt-4 w-full max-w-[260px]">
                  <div className="h-[4px] w-full overflow-hidden rounded-full bg-[#F3EFE6]/10">
                    <motion.div
                      initial={false}
                      animate={{ scaleX: progressRatio }}
                      transition={{ type: 'spring', stiffness: 280, damping: 30 }}
                      style={{ transformOrigin: 'left center' }}
                      className="h-full w-full rounded-full bg-gradient-to-r from-[#B85C5C] to-[#F3EFE6]/85"
                    />
                  </div>
                  <p className="tabular-nums mt-2 text-[12px] text-[#8C877E]">
                    Просмотрено {viewedIds.size} из {ALL_ITEMS_COUNT} кадров · Глав:{' '}
                    {completedChaptersCount} из {CHAPTERS.length}
                  </p>
                </div>

                <HapticButton
                  haptic="none"
                  onClick={() => handleOpenNextSection(true)}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                  className="relative mt-5 min-h-[38px] cursor-pointer px-3 text-[12px] text-[#8C877E]/85 underline decoration-[#8C877E]/35 underline-offset-4 transition-colors hover:text-[#F3EFE6]/85"
                >
                  Уже смотрела — открыть дальше
                </HapticButton>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
