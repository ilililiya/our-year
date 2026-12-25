import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic } from '../utils/haptics.js';
import { OutlineHeart } from './Accents.jsx';

export default function Lightbox({ items, index, onClose, onChangeIndex }) {
  const isOpen = index !== null && items && items[index];
  const current = isOpen ? items[index] : null;
  const hasMultiple = items && items.length > 1;

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape') {
        triggerLightHaptic();
        onClose();
      }
      if (e.key === 'ArrowLeft' && hasMultiple) {
        triggerLightHaptic();
        audioManager.playSfx('swipe');
        onChangeIndex((index - 1 + items.length) % items.length);
      }
      if (e.key === 'ArrowRight' && hasMultiple) {
        triggerLightHaptic();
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

  const handleClose = () => {
    triggerLightHaptic();
    onClose();
  };

  const handlePrev = (e) => {
    e?.stopPropagation();
    triggerLightHaptic();
    audioManager.playSfx('swipe');
    onChangeIndex((index - 1 + items.length) % items.length);
  };

  const handleNext = (e) => {
    e?.stopPropagation();
    triggerLightHaptic();
    audioManager.playSfx('swipe');
    onChangeIndex((index + 1) % items.length);
  };

  const handleDragEnd = (_, info) => {
    // Свайп вниз — закрыть
    if (info.offset.y > 110 || info.velocity.y > 500) {
      handleClose();
      return;
    }
    if (!hasMultiple) return;
    if (info.offset.x < -70 || info.velocity.x < -380) {
      handleNext();
    } else if (info.offset.x > 70 || info.velocity.x > 380) {
      handlePrev();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && current && (
        <motion.div
          key="lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
          onClick={handleClose}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#0B0B0C]/95 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] backdrop-blur-2xl"
          role="dialog"
          aria-modal="true"
          aria-label="Просмотр фотографии"
        >
          {/* Кнопка закрытия */}
          <button
            type="button"
            onClick={handleClose}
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

          {/* Медиа со свайпом влево/вправо и вниз для закрытия */}
          <motion.div
            key={current.id}
            drag
            dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
            dragElastic={0.6}
            onDragEnd={handleDragEnd}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[76svh] w-full max-w-[430px] items-center justify-center will-change-transform"
          >
            {current.type === 'video' ? (
              <video
                src={current.src}
                poster={current.poster}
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
                draggable="false"
                className="max-h-[74svh] w-auto max-w-full select-none rounded-[20px] object-contain shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
              />
            )}
          </motion.div>

          {/* Выделенная подпись (только если она есть) */}
          {current.caption && (
            <div className="liquid-glass-accent mt-4 inline-flex max-w-[360px] items-center gap-2 rounded-2xl border-[#B85C5C]/30 px-4 py-2 text-center">
              <OutlineHeart className="h-3.5 w-3.5 shrink-0 text-[#B85C5C]" />
              <p className="text-[14px] leading-[1.42] text-[#F3EFE6]">{current.caption}</p>
            </div>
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
