import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BONUS_ITEMS, DYNAMIC_ISLAND, easterEggs } from './data.js';
import { audioManager } from './utils/audioManager.js';
import { EasterEggContext } from './utils/easterEggContext.js';
import { triggerLightHaptic } from './utils/haptics.js';
import PinLockScreen from './components/PinLockScreen.jsx';
import AudioToggle from './components/AudioToggle.jsx';
import DynamicIsland from './components/DynamicIsland.jsx';
import HeroSection from './components/HeroSection.jsx';
import BentoStats from './components/BentoStats.jsx';
import ChaptersGallery from './components/ChaptersGallery.jsx';
import CircleVideo from './components/CircleVideo.jsx';
import BonusCards from './components/BonusCards.jsx';
import LetterAndCoupon from './components/LetterAndCoupon.jsx';
import Lightbox from './components/Lightbox.jsx';
import { SectionDivider } from './components/Accents.jsx';

const LEGACY_CONTINUATION_STORAGE_KEY = 'our_year_continuation_unlocked';

function createFilmGrainDataUrl() {
  if (typeof document === 'undefined') return '';
  try {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export default function App() {
  const [unlocked, setUnlocked] = useState(false);
  const [archiveCompleted, setArchiveCompleted] = useState(false);
  const [continuationUnlocked, setContinuationUnlocked] = useState(false);
  const [viewedIds, setViewedIds] = useState(() => new Set());
  const [lightboxState, setLightboxState] = useState({ items: [], index: null, trackViewed: false });
  const [syncedArchivePos, setSyncedArchivePos] = useState(null);
  const [grainUrl, setGrainUrl] = useState('');
  const [eggState, setEggState] = useState({ visible: false, index: -1, seq: 0 });
  const continuationRef = useRef(null);
  const eggTimerRef = useRef(null);

  const markItemViewed = useCallback((itemId) => {
    if (!itemId) return;
    setViewedIds((prev) => {
      if (prev.has(itemId)) return prev;
      const next = new Set(prev);
      next.add(itemId);
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_CONTINUATION_STORAGE_KEY);
    } catch {
      // Безопасно игнорируем в приватном режиме Safari
    }
    setGrainUrl(createFilmGrainDataUrl());
    return () => {
      if (eggTimerRef.current) clearTimeout(eggTimerRef.current);
    };
  }, []);

  const triggerEasterEgg = useCallback(() => {
    if (!easterEggs.length) return;
    triggerLightHaptic();
    audioManager.playSfx('island');

    if (eggTimerRef.current) {
      clearTimeout(eggTimerRef.current);
    }

    setEggState((prev) => ({
      visible: true,
      index: (prev.index + 1) % easterEggs.length,
      seq: prev.seq + 1,
    }));

    eggTimerRef.current = setTimeout(() => {
      setEggState((prev) => ({ ...prev, visible: false }));
      eggTimerRef.current = null;
    }, DYNAMIC_ISLAND.autoHideMs);
  }, []);

  const dismissEasterEgg = useCallback(() => {
    if (eggTimerRef.current) {
      clearTimeout(eggTimerRef.current);
      eggTimerRef.current = null;
    }
    triggerLightHaptic();
    setEggState((prev) => ({ ...prev, visible: false }));
  }, []);

  const handleOpenLightbox = useCallback(
    (items, index, trackViewed = true) => {
      if (trackViewed && items?.[index]?.id) {
        markItemViewed(items[index].id);
      }
      setLightboxState({ items, index, trackViewed });
    },
    [markItemViewed]
  );

  const handleOpenDogLightbox = useCallback(() => {
    setLightboxState({ items: [BONUS_ITEMS[1]], index: 0, trackViewed: false });
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setLightboxState((prev) => ({ ...prev, index: null }));
  }, []);

  const handleChangeLightboxIndex = useCallback(
    (index) => {
      setLightboxState((prev) => {
        const nextItem = prev.items?.[index];
        if (prev.trackViewed && nextItem?.id) {
          markItemViewed(nextItem.id);
          if (typeof nextItem.chapterIdx === 'number' && typeof nextItem.indexInChapter === 'number') {
            setSyncedArchivePos({
              chapterIdx: nextItem.chapterIdx,
              cardIdx: nextItem.indexInChapter,
              seq: Date.now() + Math.random(),
            });
          }
        }
        return { ...prev, index };
      });
    },
    [markItemViewed]
  );

  const handleUnlockContinuation = useCallback(
    (force = false) => {
      if (!archiveCompleted && !force) return;
      setContinuationUnlocked(true);
      requestAnimationFrame(() => {
        setTimeout(() => {
          continuationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 90);
      });
    },
    [archiveCompleted]
  );

  return (
    <div className="min-h-[100svh] w-full bg-[#0B0B0C] text-[#F3EFE6]">
      <main className="relative mx-auto min-h-[100svh] w-full max-w-[430px] overflow-x-clip bg-[#0B0B0C]">
        {unlocked && (
          <EasterEggContext.Provider value={triggerEasterEgg}>
            <AudioToggle hidden={eggState.visible} />
            <DynamicIsland
              activeEgg={
                eggState.visible && eggState.index >= 0
                  ? { text: easterEggs[eggState.index], seq: eggState.seq }
                  : null
              }
              onDismiss={dismissEasterEgg}
            />
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <HeroSection />
              <BentoStats />
              <ChaptersGallery
                viewedIds={viewedIds}
                syncedArchivePos={syncedArchivePos}
                onMarkViewed={markItemViewed}
                onOpenLightbox={handleOpenLightbox}
                archiveCompleted={archiveCompleted}
                onArchiveCompleteChange={setArchiveCompleted}
                continuationUnlocked={continuationUnlocked}
                onUnlockContinuation={handleUnlockContinuation}
              />

              <AnimatePresence>
                {continuationUnlocked && (
                  <motion.div
                    ref={continuationRef}
                    key="continuation-blocks"
                    initial={{ opacity: 0, y: 28 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                    className="scroll-mt-8 pt-6"
                  >
                    <SectionDivider mode="26" />
                    <CircleVideo />
                    <BonusCards onOpenDogLightbox={handleOpenDogLightbox} />
                    <LetterAndCoupon />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            <Lightbox
              items={lightboxState.items}
              index={lightboxState.index}
              onClose={handleCloseLightbox}
              onChangeIndex={handleChangeLightboxIndex}
            />
          </EasterEggContext.Provider>
        )}

        <AnimatePresence>
          {!unlocked && <PinLockScreen onUnlock={() => setUnlocked(true)} />}
        </AnimatePresence>
      </main>

      {/* GPU-кэшированный film-grain поверх экрана без нагрузки на SVG-фильтры */}
      <div
        className="film-grain"
        aria-hidden="true"
        style={grainUrl ? { backgroundImage: `url(${grainUrl})` } : undefined}
      />
    </div>
  );
}
