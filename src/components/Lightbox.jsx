import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { audioManager } from '../utils/audioManager.js';

export default function Lightbox({ items, index, onClose, onChangeIndex }) {
  const isOpen = index !== null && items && items[index];
  const current = isOpen ? items[index] : null;
  const hasMultiple = items && items.length > 1;

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasMultiple) {
        audioManager.playSfx('swipe');
        onChangeIndex((index - 1 + items.length) % items.length);
      }
      if (e.key === 'ArrowRight' && hasMultiple) {
        audioManager.playSfx('swipe');
        onChangeIndex((index + 1) % items.length);
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, index, items, hasMultiple, onClose, onChangeIndex]);

  const handlePrev = (e) => {
    e.stopPropagation();
    audioManager.playSfx('swipe');
    onChangeIndex((index - 1 + items.length) % items.length);
  };

  const handleNext = (e) => {
    e.stopPropagation();
    audioManager.playSfx('swipe');
    onChangeIndex((index + 1) % items.length);
  };

  return (
    <AnimatePresence>
      {isOpen && current && (
        <motion.div
          key="lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
          onClick={onClose}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#0B0B0C]/95 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] backdrop-blur-2xl"
          role="dialog"
          aria-modal="true"
          aria-label="Просмотр фотографии"
        >
          {/* Кнопка закрытия */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть просмотр"
            className="liquid-glass absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-10 flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6] active:scale-95"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>

          {/* Счётчик */}
          {hasMultiple && (
            <div className="tabular-nums absolute left-4 top-[max(1.4rem,env(safe-area-inset-top))] z-10 rounded-full px-3 py-1 text-[12px] tracking-[0.08em] text-[#F3EFE6]/80 liquid-glass-subtle">
              {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </div>
          )}

          {/* Медиа */}
          <motion.div
            key={current.id}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.34 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[76svh] w-full max-w-[430px] items-center justify-center"
          >
            {current.type === 'video' ? (
              <video
                src={current.src}
                controls
                playsInline
                autoPlay
                onPlay={(e) => audioManager.onVideoPlay(e.currentTarget)}
                onPause={(e) => audioManager.onVideoStop(e.currentTarget)}
                onEnded={(e) => audioManager.onVideoStop(e.currentTarget)}
                className="max-h-[74svh] w-full rounded-[20px] object-contain"
              />
            ) : (
              <img
                src={current.src}
                alt={current.caption || 'Наш кадр'}
                className="max-h-[74svh] w-auto max-w-full rounded-[20px] object-contain shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
              />
            )}
          </motion.div>

          {/* Подпись */}
          {current.caption && (
            <p className="mt-4 max-w-[360px] text-center text-[14px] leading-[1.45] text-[#F3EFE6]/85">
              {current.caption}
            </p>
          )}

          {/* Навигация */}
          {hasMultiple && (
            <div className="mt-5 flex items-center gap-4">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Предыдущее фото"
                className="liquid-glass flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6] active:scale-95"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Следующее фото"
                className="liquid-glass flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6] active:scale-95"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
