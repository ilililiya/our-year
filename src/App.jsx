import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BONUS_ITEMS } from './data.js';
import PinLockScreen from './components/PinLockScreen.jsx';
import AudioToggle from './components/AudioToggle.jsx';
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
  const [lightboxState, setLightboxState] = useState({ items: [], index: null });
  const [grainUrl, setGrainUrl] = useState('');
  const continuationRef = useRef(null);

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_CONTINUATION_STORAGE_KEY);
    } catch {
      // Безопасно игнорируем в приватном режиме Safari
    }
    setGrainUrl(createFilmGrainDataUrl());
  }, []);

  const handleOpenLightbox = useCallback((items, index) => {
    setLightboxState({ items, index });
  }, []);

  const handleOpenDogLightbox = useCallback(() => {
    setLightboxState({ items: [BONUS_ITEMS[1]], index: 0 });
  }, []);

  const handleCloseLightbox = useCallback(() => {
    setLightboxState((prev) => ({ ...prev, index: null }));
  }, []);

  const handleChangeLightboxIndex = useCallback((index) => {
    setLightboxState((prev) => ({ ...prev, index }));
  }, []);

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
          <>
            <AudioToggle />
            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            >
              <HeroSection />
              <BentoStats />
              <ChaptersGallery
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
          </>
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
