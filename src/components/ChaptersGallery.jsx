import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, Lock } from 'lucide-react';
import { CHAPTERS } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics.js';
import { OutlineHeart, Watermark26 } from './Accents.jsx';
import PhotoStack from './PhotoStack.jsx';

export default function ChaptersGallery({
  onOpenLightbox,
  continuationUnlocked,
  onUnlockContinuation,
}) {
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [cardIndices, setCardIndices] = useState(() => CHAPTERS.map(() => 0));
  const [finishedMap, setFinishedMap] = useState(() => CHAPTERS.map(() => false));
  const [hasSwipedOnce, setHasSwipedOnce] = useState(false);
  const [visitedChapters, setVisitedChapters] = useState(() => new Set([0]));
  const tabsContainerRef = useRef(null);
  const tabRefs = useRef([]);

  const activeChapter = CHAPTERS[activeChapterIdx];
  const nextChapter = CHAPTERS[activeChapterIdx + 1] || null;
  const currentCardIdx = cardIndices[activeChapterIdx] || 0;
  const isCurrentFinished = finishedMap[activeChapterIdx] || false;
  const isFinalChapter = activeChapterIdx === CHAPTERS.length - 1;
  const readyForContinuation =
    isFinalChapter || visitedChapters.size >= CHAPTERS.length;

  useEffect(() => {
    const activeBtn = tabRefs.current[activeChapterIdx];
    const container = tabsContainerRef.current;
    if (!activeBtn || !container) return;

    const btnLeft = activeBtn.offsetLeft;
    const btnWidth = activeBtn.offsetWidth;
    const targetScroll = btnLeft - container.clientWidth / 2 + btnWidth / 2;
    container.scrollTo({ left: targetScroll, behavior: 'smooth' });
  }, [activeChapterIdx]);

  const handleSelectChapter = (idx) => {
    if (idx === activeChapterIdx) return;
    triggerLightHaptic();
    audioManager.playSfx('tap');
    setActiveChapterIdx(idx);
    setFinishedMap((prev) => {
      if (!prev[idx]) return prev;
      const copy = [...prev];
      copy[idx] = false;
      return copy;
    });
    setVisitedChapters((prev) => {
      if (prev.has(idx)) return prev;
      const next = new Set(prev);
      next.add(idx);
      return next;
    });
  };

  const handleChangeCardIndex = (nextIdx) => {
    setCardIndices((prev) => {
      const copy = [...prev];
      copy[activeChapterIdx] = nextIdx;
      return copy;
    });
  };

  const handleSetFinished = (val) => {
    setFinishedMap((prev) => {
      const copy = [...prev];
      copy[activeChapterIdx] = val;
      return copy;
    });
  };

  const handleOpenNextSection = () => {
    triggerMediumHaptic();
    audioManager.playSfx('unlock');
    onUnlockContinuation();
  };

  return (
    <section className="relative overflow-hidden pt-2">
      {/* Фоновый водяной знак «26» */}
      <Watermark26 className="absolute -left-3 top-0 text-[138px]" />

      {/* Заголовок раздела */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.65, ease: [0.32, 0.72, 0, 1] }}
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

      {/* Горизонтальная полоса стеклянных капсул-табов */}
      <div
        ref={tabsContainerRef}
        className="no-scrollbar relative z-10 flex gap-2 overflow-x-auto px-4 pb-2"
        role="tablist"
        aria-label="Главы нашего года"
      >
        {CHAPTERS.map((chapter, idx) => {
          const isActive = idx === activeChapterIdx;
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
                  transition={{ type: 'spring', bounce: 0.15, duration: 0.38 }}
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
              <span className="relative z-10 whitespace-nowrap">{chapter.tabLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Полное название выбранной главы */}
      <div className="relative z-10 mb-7 mt-5 min-h-[56px] px-4 text-center">
        <motion.p
          key={activeChapter.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
          className="font-serif text-[23px] font-light italic leading-[1.25] text-[#F3EFE6]/95"
        >
          {activeChapter.title}
        </motion.p>
      </div>

      {/* Интерактивная стопка карточек */}
      <div className="relative z-10 px-4">
        <PhotoStack
          key={activeChapter.id}
          items={activeChapter.items}
          chapterNumber={activeChapterIdx + 1}
          totalChapters={CHAPTERS.length}
          currentIndex={currentCardIdx}
          isFinished={isCurrentFinished}
          onChangeIndex={handleChangeCardIndex}
          onSetFinished={handleSetFinished}
          onOpenLightbox={(idx) => onOpenLightbox(activeChapter.items, idx)}
          nextChapterLabel={nextChapter ? nextChapter.tabLabel : null}
          nextChapterTitle={nextChapter ? nextChapter.title : null}
          isFinalChapter={isFinalChapter}
          continuationUnlocked={continuationUnlocked}
          onNextChapter={() => {
            if (nextChapter) handleSelectChapter(activeChapterIdx + 1);
          }}
          onOpenContinuation={handleOpenNextSection}
          showSwipeHint={
            !hasSwipedOnce && activeChapterIdx === 0 && currentCardIdx === 0 && !isCurrentFinished
          }
          onFirstSwipe={() => setHasSwipedOnce(true)}
        />
      </div>

      {/* Стоп-блок: скрывает продолжение до просмотра глав или нажатия кнопки */}
      <AnimatePresence mode="wait">
        {!continuationUnlocked && (
          <motion.div
            key="archive-stop-block"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
            className="relative z-10 mt-10 px-4 pb-16"
          >
            {readyForContinuation ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
                className="flex flex-col items-center text-center"
              >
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
              <div className="liquid-glass-subtle flex flex-col items-center rounded-[24px] px-5 py-6 text-center">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F3EFE6]/10 bg-[#0B0B0C]/60 text-[#B85C5C]">
                  <Lock className="h-4 w-4" strokeWidth={1.5} />
                </span>
                <p className="mt-3.5 text-[14px] leading-[1.45] text-[#F3EFE6]/85">
                  Посмотри все 5 глав — дальше тебя ждёт продолжение
                </p>
                <p className="tabular-nums mt-1.5 text-[12px] text-[#8C877E]">
                  Открыто глав: {visitedChapters.size} из {CHAPTERS.length}
                </p>
                <button
                  type="button"
                  onClick={handleOpenNextSection}
                  className="mt-5 min-h-[36px] px-3 text-[12px] text-[#8C877E]/80 underline decoration-[#8C877E]/35 underline-offset-4 transition-colors hover:text-[#F3EFE6]/80"
                >
                  Уже смотрела — открыть дальше
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
