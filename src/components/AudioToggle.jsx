import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { motion } from 'framer-motion';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic } from '../utils/haptics.js';

export default function AudioToggle() {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    return audioManager.subscribe((state) => {
      setMuted(state.muted);
    });
  }, []);

  const handleToggle = () => {
    triggerLightHaptic();
    audioManager.toggleMute();
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto flex max-w-[430px] justify-end px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <motion.button
        type="button"
        onClick={handleToggle}
        whileTap={{ scale: 0.92 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.2 }}
        aria-label={muted ? 'Включить звук' : 'Выключить звук'}
        aria-pressed={muted}
        className="liquid-glass-float pointer-events-auto relative flex h-10 w-10 items-center justify-center rounded-full text-[#F3EFE6]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
      >
        {/* Расширенная зона тапа до 48x48 для удобства на iOS */}
        <span className="absolute -inset-1" aria-hidden="true" />
        {muted ? (
          <VolumeX className="h-[18px] w-[18px] text-[#8C877E]" strokeWidth={1.6} />
        ) : (
          <Volume2 className="h-[18px] w-[18px] text-[#F3EFE6]" strokeWidth={1.6} />
        )}
      </motion.button>
    </div>
  );
}
