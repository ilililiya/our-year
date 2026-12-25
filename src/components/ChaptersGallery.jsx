import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CHAPTERS } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import PhotoStack from './PhotoStack.jsx';
import CircleVideo from './CircleVideo.jsx';
import BonusCards from './BonusCards.jsx';

export default function ChaptersGallery({ onOpenLightbox, onOpenDogLightbox }) {
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [cardIndices, setCardIndices] = useState(() => CHAPTERS.map(() => 0));
  const tabsContainerRef = useRef(null);
  const tabRefs = useRef([]);

  const activeChapter = CHAPTERS[activeChapterIdx];
  const nextChapter = CHAPTERS[activeChapterIdx + 1] || null;
  const currentCardIdx = cardIndices[activeChapterIdx] || 0;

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
    audioManager.playSfx('tap');
    setActiveChapterIdx(idx);
  };

  const handleChangeCardIndex = (nextIdx) => {
    setCardIndices((prev) => {
      const copy = [...prev];
      copy[activeChapterIdx] = nextIdx;
      return copy;
    });
  };

  return (
    <section className="relative pt-4">
      {/* Заголовок раздела */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.65, ease: [0.32, 0.72, 0, 1] }}
        className="mb-5 px-4"
      >
        <p className="text-[12px] uppercase tracking-[0.2em] text-[#8C877E]">Архив</p>
        <h2 className="mt-1 font-serif text-[34px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
          Наши главы
        </h2>
      </motion.div>

      {/* Горизонтальная полоса стеклянных капсул-табов */}
      <div
        ref={tabsContainerRef}
        className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2"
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
      <div className="mb-7 mt-5 min-h-[56px] px-4 text-center">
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
      <div className="px-4">
        <PhotoStack
          key={activeChapter.id}
          items={activeChapter.items}
          currentIndex={currentCardIdx}
          onChangeIndex={handleChangeCardIndex}
          onOpenLightbox={(idx) => onOpenLightbox(activeChapter.items, idx)}
          nextChapterLabel={nextChapter ? nextChapter.tabLabel : null}
          onNextChapter={() => {
            if (nextChapter) handleSelectChapter(activeChapterIdx + 1);
          }}
        />
      </div>

      {/* Кружочек (файл 6) */}
      <CircleVideo />

      {/* Два бонусных кадра */}
      <BonusCards onOpenDogLightbox={onOpenDogLightbox} />
    </section>
  );
}
