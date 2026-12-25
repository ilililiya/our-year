import { useRef, useState } from 'react';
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

const CONTINUATION_STORAGE_KEY = 'our_year_continuation_unlocked';

function readContinuationUnlocked() {
  try {
    return window.localStorage.getItem(CONTINUATION_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [unlocked, setUnlocked] = useState(false);
  const [continuationUnlocked, setContinuationUnlocked] = useState(readContinuationUnlocked);
  const [lightboxState, setLightboxState] = useState({ items: [], index: null });
  const continuationRef = useRef(null);

  const handleOpenLightbox = (items, index) => {
    setLightboxState({ items, index });
  };

  const handleOpenDogLightbox = () => {
    setLightboxState({ items: [BONUS_ITEMS[1]], index: 0 });
  };

  const handleCloseLightbox = () => {
    setLightboxState((prev) => ({ ...prev, index: null }));
  };

  const handleChangeLightboxIndex = (index) => {
    setLightboxState((prev) => ({ ...prev, index }));
  };

  const handleUnlockContinuation = () => {
    setContinuationUnlocked(true);
    try {
      window.localStorage.setItem(CONTINUATION_STORAGE_KEY, '1');
    } catch {
      // Безопасно игнорируем в приватном режиме Safari
    }
    setTimeout(() => {
      continuationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  };

  return (
    <div className="min-h-[100svh] w-full bg-[#0B0B0C] text-[#F3EFE6]">
      <main className="relative mx-auto min-h-[100svh] w-full max-w-[430px] overflow-x-clip bg-[#0B0B0C]">
        {unlocked && (
          <>
            <AudioToggle />
            <HeroSection />
            <BentoStats />
            <ChaptersGallery
              onOpenLightbox={handleOpenLightbox}
              continuationUnlocked={continuationUnlocked}
              onUnlockContinuation={handleUnlockContinuation}
            />

            <AnimatePresence>
              {continuationUnlocked && (
                <motion.div
                  ref={continuationRef}
                  key="continuation-blocks"
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
                  className="scroll-mt-8 pt-6"
                >
                  <SectionDivider mode="26" />
                  <CircleVideo />
                  <BonusCards onOpenDogLightbox={handleOpenDogLightbox} />
                  <LetterAndCoupon />
                </motion.div>
              )}
            </AnimatePresence>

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

      {/* Еле заметный film-grain поверх всего экрана */}
      <div className="film-grain" aria-hidden="true" />
    </div>
  );
}
