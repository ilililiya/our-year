import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BONUS_ITEMS } from './data.js';
import PinLockScreen from './components/PinLockScreen.jsx';
import AudioToggle from './components/AudioToggle.jsx';
import HeroSection from './components/HeroSection.jsx';
import BentoStats from './components/BentoStats.jsx';
import ChaptersGallery from './components/ChaptersGallery.jsx';
import LetterAndCoupon from './components/LetterAndCoupon.jsx';
import Lightbox from './components/Lightbox.jsx';

export default function App() {
  const [unlocked, setUnlocked] = useState(false);
  const [lightboxState, setLightboxState] = useState({ items: [], index: null });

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
              onOpenDogLightbox={handleOpenDogLightbox}
            />
            <LetterAndCoupon />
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
