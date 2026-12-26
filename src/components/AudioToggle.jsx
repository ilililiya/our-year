import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { audioManager } from '../utils/audioManager.js';
import HapticButton from './HapticButton.jsx';

export default function AudioToggle({ hidden = false }) {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    return audioManager.subscribe((state) => {
      setMuted(state.muted);
    });
  }, []);

  const handleToggle = () => {
    audioManager.toggleMute();
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto flex max-w-[430px] justify-end px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <HapticButton
        onClick={handleToggle}
        haptic="light"
        aria-hidden={hidden || undefined}
        tabIndex={hidden ? -1 : 0}
        animate={{ opacity: hidden ? 0 : 1, scale: hidden ? 0.82 : 1 }}
        whileTap={hidden ? undefined : { scale: 0.92 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        aria-label={muted ? 'Включить звук' : 'Выключить звук'}
        aria-pressed={muted}
        className={`liquid-glass-float relative flex h-10 w-10 items-center justify-center rounded-full text-[#F3EFE6]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C] ${
          hidden ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        {/* Расширенная зона тапа до 48x48 для удобства на iOS */}
        <span className="absolute -inset-1" aria-hidden="true" />
        {muted ? (
          <VolumeX className="h-[18px] w-[18px] text-[#8C877E]" strokeWidth={1.6} />
        ) : (
          <Volume2 className="h-[18px] w-[18px] text-[#F3EFE6]" strokeWidth={1.6} />
        )}
      </HapticButton>
    </div>
  );
}
