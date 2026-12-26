import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls, useInView } from 'framer-motion';
import { ArrowDown, Check, Lock } from 'lucide-react';
import { CHAPTERS } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics.js';
import { OutlineHeart, Watermark26 } from './Accents.jsx';
import PhotoStack from './PhotoStack.jsx';

const ALL_ITEMS_COUNT = CHAPTERS.reduce((sum, ch) => sum + ch.items.length, 0);

export default function ChaptersGallery({
  onOpenLightbox,
  archiveCompleted,
  onArchiveCompleteChange,
  continuationUnlocked,
  onUnlockContinuation,
}) {
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [cardIndices, setCardIndices] = useState(() => CHAPTERS.map(() => 0));
  const [finishedMap, setFinishedMap] = useState(() => CHAPTERS.map(() => false));
  const [hasSwipedOnce, setHasSwipedOnce] = useState(false);
  const [viewedIds, setViewedIds] = useState(() => new Set());

  const tabsContainerRef = useRef(null);
  const tabRefs = useRef([]);
  const stackAreaRef = useRef(null);
  const lockShakeControls = useAnimationControls();

  const isStackInView = useInView(stackAreaRef, { once: true, amount: 0.2 });

  const activeChapter = CHAPTERS[activeChapterIdx];
  const currentCardIdx = cardIndices[activeChapterIdx] || 0;
  const isCurrentFinished = finishedMap[activeChapterIdx] || false;

  const markItemViewed = useCallback((itemId) => {
    if (!itemId) return;
    setViewedIds((prev) => {
      if (prev.has(itemId)) return prev;
      const next = new Set(prev);
      next.add(itemId);
      return next;
    });
  }, []);

  // Отмечаем текущий открытый кадр просмотренным, как только архив появился на экране
  useEffect(() => {
    if (!isStackInView || isCurrentFinished) return;
    const item = activeChapter.items[currentCardIdx];
    if (item?.id) {
      markItemViewed(item.id);
    }
  }, [isStackInView, isCurrentFinished, activeChapter, currentCardIdx, markItemViewed]);

  // Точная статистика по каждой главе и по всему архиву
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
        return {
          idx,
          id: ch.id,
          tabLabel: ch.tabLabel,
          title: ch.title,
          viewedCount,
          total: ch.items.length,
          complete: viewedCount === ch.items.length,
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

  // Следующая непросмотренная глава: сначала ищем после текущей, затем сначала списка
  const nextIncompleteChapter = useMemo(() => {
    for (let i = activeChapterIdx + 1; i < chapterStats.length; i += 1) {
      if (!chapterStats[i].complete) return chapterStats[i];
    }
    for (let i = 0; i < activeChapterIdx; i += 1) {
      if (!chapterStats[i].complete) return chapterStats[i];
    }
    return null;
  }, [activeChapterIdx, chapterStats]);

  // Предзагрузка первых 2 кадров следующей главы для мгновенного переключения
  const preloadNextChapterItems = useMemo(() => {
    const targetIdx = nextIncompleteChapter
      ? nextIncompleteChapter.idx
      : activeChapterIdx + 1 < CHAPTERS.length
        ? activeChapterIdx + 1
        : null;
    if (targetIdx === null) return [];
    const targetChapter = CHAPTERS[targetIdx];
    const startIdx = nextIncompleteChapter ? nextIncompleteChapter.firstUnviewedIdx : 0;
    return targetChapter.items.slice(startIdx, startIdx + 2);
  }, [activeChapterIdx, nextIncompleteChapter]);

  // Синхронизируем статус полного просмотра архива с App.jsx
  useEffect(() => {
    if (archiveCompleted !== allArchiveViewed) {
      onArchiveCompleteChange?.(allArchiveViewed);
    }
  }, [archiveCompleted, allArchiveViewed, onArchiveCompleteChange]);

  useEffect(() => {
    const activeBtn = tabRefs.current[activeChapterIdx];
    const container = tabsContainerRef.current;
    if (!activeBtn || !container) return;

    const btnLeft = activeBtn.offsetLeft;
    const btnWidth = activeBtn.offsetWidth;
    const targetScroll = btnLeft - container.clientWidth / 2 + btnWidth / 2;
    container.scrollTo({ left: targetScroll, behavior: 'smooth' });
  }, [activeChapterIdx]);

  const handleSelectChapter = useCallback(
    (idx, options = {}) => {
      const { jumpToFirstUnviewed = false, scrollToStack = false } = options;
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

      if (scrollToStack) {
        requestAnimationFrame(() => {
          stackAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    },
    [activeChapterIdx, chapterStats]
  );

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
      transition: { duration: 0.36, ease: [0.36, 0.07, 0.19, 0.97] },
    });
    const targetChapter = currentChapterStat.complete
      ? nextIncompleteChapter
      : currentChapterStat;
    if (targetChapter) {
      handleSelectChapter(targetChapter.idx, {
        jumpToFirstUnviewed: true,
        scrollToStack: true,
      });
    }
  };

  const progressRatio = Math.min(1, viewedIds.size / ALL_ITEMS_COUNT);

  return (
    <section className="relative overflow-hidden pt-2">
      {/* Фоновый водяной знак «26» */}
      <Watermark26 className="absolute -left-3 top-0 text-[138px]" />

      {/* Заголовок раздела */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mb-5 px-4"
      >
        <div className="flex items-center gap-2">
          <p className="text-[12px] uppercase tracking-[0.2em] text-[#8C877E]">Архив</p>
          <OutlineHeart className="h-3 w-3 text-[#B85C5C]/75" />
        </div>
        <h2 className="mt-1 font-serif text-[34px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
          Наши главы
        </h2>
      </motion.div>

      {/* Горизонтальная полоса стеклянных капсул-табов с отметками просмотра */}
      <div
        ref={tabsContainerRef}
        className="no-scrollbar relative z-10 flex gap-2 overflow-x-auto px-4 pb-2"
        role="tablist"
        aria-label="Главы нашего года"
      >
        {CHAPTERS.map((chapter, idx) => {
          const isActive = idx === activeChapterIdx;
          const isComplete = chapterStats[idx].complete;
          return (
            <button
              key={chapter.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectChapter(idx)}
              className={`relative shrink-0 rounded-full px-4 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C] ${
                isActive ? 'text-[#F3EFE6]' : 'text-[#8C877E] hover:text-[#F3EFE6]/80'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="activeChapterTab"
                  transition={{ type: 'spring', bounce: 0.14, duration: 0.38 }}
                  className="liquid-glass-accent absolute inset-0 rounded-full"
                  aria-hidden="true"
                />
              )}
              {!isActive && (
                <span
                  className="liquid-glass-subtle absolute inset-0 rounded-full opacity-75"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
                <span>{chapter.tabLabel}</span>
                {isComplete && (
                  <motion.span
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', bounce: 0.25, duration: 0.32 }}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#B85C5C]/25 text-[#F3EFE6]"
                    aria-label="Глава просмотрена"
                  >
                    <Check className="h-2.5 w-2.5 text-[#B85C5C]" strokeWidth={2.4} />
                  </motion.span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Полное название выбранной главы */}
      <div className="relative z-10 mb-7 mt-5 min-h-[56px] px-4 text-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={activeChapter.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="font-serif text-[23px] font-light italic leading-[1.25] text-[#F3EFE6]/95"
          >
            {activeChapter.title}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Интерактивная стопка карточек */}
      <div ref={stackAreaRef} className="relative z-10 scroll-mt-10 px-4">
        <PhotoStack
          key={activeChapter.id}
          items={activeChapter.items}
          preloadItems={preloadNextChapterItems}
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
          onMarkViewed={markItemViewed}
          onOpenLightbox={(idx) => onOpenLightbox(activeChapter.items, idx)}
          onGoToChapter={(targetIdx) =>
            handleSelectChapter(targetIdx, {
              jumpToFirstUnviewed: true,
              scrollToStack: false,
            })
          }
          onOpenContinuation={handleOpenNextSection}
          showSwipeHint={
            !hasSwipedOnce && activeChapterIdx === 0 && currentCardIdx === 0 && !isCurrentFinished
          }
          onFirstSwipe={() => setHasSwipedOnce(true)}
        />
      </div>

      {/* Строгий стоп-блок: продолжение закрыто, пока не просмотрены все 59 кадров во всех 5 главах */}
      <AnimatePresence mode="wait">
        {!continuationUnlocked && (
          <motion.div
            key="archive-stop-block"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 mt-10 px-4 pb-16"
          >
            {allArchiveViewed ? (
              <motion.div
                key="archive-unlocked-cta"
                initial={{ opacity: 0, scale: 0.95, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center text-center"
              >
                <div className="mb-3 inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.18em] text-[#B85C5C]">
                  <OutlineHeart className="h-3.5 w-3.5" />
                  <span>Весь архив просмотрен</span>
                </div>
                <motion.button
                  type="button"
                  onClick={handleOpenNextSection}
                  whileTap={{ scale: 0.96 }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
                  className="liquid-glass-accent inline-flex min-h-[52px] items-center gap-2.5 rounded-full px-7 py-3 text-[15px] font-medium text-[#F3EFE6] shadow-[0_14px_38px_rgba(184,92,92,0.18)]"
                >
                  <span>Открыть продолжение</span>
                  <ArrowDown className="h-4 w-4 text-[#B85C5C]" strokeWidth={1.8} />
                </motion.button>
                <p className="mt-3 text-[12px] text-[#8C877E]">
                  Дальше — любимый кружочек, письмо и секретный бонус
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="archive-locked-card"
                animate={lockShakeControls}
                className="liquid-glass-subtle flex flex-col items-center rounded-[24px] px-5 py-6 text-center"
              >
                <button
                  type="button"
                  onClick={handleLockedTap}
                  className="flex flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B85C5C]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F3EFE6]/10 bg-[#0B0B0C]/65 text-[#B85C5C]">
                    <Lock className="h-4 w-4" strokeWidth={1.6} />
                  </span>
                  <p className="mt-3.5 text-[14px] leading-[1.45] text-[#F3EFE6]/90">
                    Посмотри все фото и видео в архиве — дальше откроется продолжение
                  </p>
                </button>

                {/* Плавная шкала прогресса просмотра архива */}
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

                {/* Интерактивные мини-пилюли по главам для быстрого возврата к непросмотренным */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                  {chapterStats.map((stat) => {
                    const num = String(stat.idx + 1).padStart(2, '0');
                    return (
                      <motion.button
                        key={stat.id}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                        onClick={() =>
                          handleSelectChapter(stat.idx, {
                            jumpToFirstUnviewed: !stat.complete,
                            scrollToStack: true,
                          })
                        }
                        className={`tabular-nums inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                          stat.complete
                            ? 'border-[#B85C5C]/35 bg-[#B85C5C]/15 text-[#F3EFE6]/90'
                            : stat.idx === activeChapterIdx
                              ? 'border-[#F3EFE6]/25 bg-[#F3EFE6]/10 text-[#F3EFE6]'
                              : 'border-[#F3EFE6]/10 bg-[#0B0B0C]/45 text-[#8C877E] hover:text-[#F3EFE6]/80'
                        }`}
                      >
                        <span>{num}</span>
                        {stat.complete ? (
                          <Check className="h-3 w-3 text-[#B85C5C]" strokeWidth={2.4} />
                        ) : (
                          <span className="opacity-75">
                            {stat.viewedCount}/{stat.total}
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenNextSection(true)}
                  className="mt-5 min-h-[36px] px-3 text-[12px] text-[#8C877E]/80 underline decoration-[#8C877E]/35 underline-offset-4 transition-colors hover:text-[#F3EFE6]/80"
                >
                  Уже смотрела — открыть дальше
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
