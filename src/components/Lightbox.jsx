import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic } from '../utils/haptics.js';
import { lockBodyScroll } from '../utils/scrollLock.js';
import { OutlineHeart } from './Accents.jsx';
import HapticButton from './HapticButton.jsx';

function LightboxVideo({ src, poster }) {
  const videoRef = useRef(null);

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (vid) {
        if (!vid.paused) vid.pause();
        audioManager.onVideoStop(vid);
      }
    };
  }, []);

  return (
    <video
      ref={videoRef}
      src={src}
      poster={poster}
      controls
      playsInline
      autoPlay
      onPlay={(e) => audioManager.onVideoPlay(e.currentTarget)}
      onPause={(e) => audioManager.onVideoStop(e.currentTarget)}
      onEnded={(e) => audioManager.onVideoStop(e.currentTarget)}
      className="max-h-[74svh] w-full rounded-[20px] object-contain"
    />
  );
}

function project(velocityPxPerSec, decelerationRate = 0.99) {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

const SLIDE_VARIANTS = {
  enter: ({ dir, reduced }) => ({
    x: reduced ? 0 : dir >= 0 ? 110 : -110,
    opacity: 0,
    scale: reduced ? 1 : 0.96,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 360,
      damping: 32,
      mass: 0.85,
    },
  },
  exit: ({ dir, reduced }) => ({
    x: reduced ? 0 : dir >= 0 ? -110 : 110,
    opacity: 0,
    scale: reduced ? 1 : 0.96,
    transition: {
      duration: 0.22,
      ease: [0.32, 0.72, 0, 1],
    },
  }),
};

export default function Lightbox({ items, index, onClose, onChangeIndex }) {
  const prefersReduced = useReducedMotion();
  const isOpen = index !== null && items && items[index];
  const current = isOpen ? items[index] : null;
  const hasMultiple = Boolean(items && items.length > 1);

  const [direction, setDirection] = useState(1);

  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const backdropAlpha = useTransform(dragY, [-260, 0, 260], [0.48, 0.96, 0.48]);
  const backdropBg = useTransform(backdropAlpha, (a) => `rgba(11, 11, 12, ${a})`);
  const mediaDragScale = useTransform(dragY, [-240, 0, 240], [0.88, 1, 0.88]);

  const isSwipingOutRef = useRef(false);
  const gestureRef = useRef({
    activeId: null,
    axis: null, // 'x' | 'y'
    startX: 0,
    startY: 0,
    samples: [],
  });

  // Сбрасываем смещение при открытии/переключении фото
  useEffect(() => {
    dragX.set(0);
    dragY.set(0);
  }, [index, isOpen, dragX, dragY]);

  // Предзагрузка соседних фото
  useEffect(() => {
    if (!isOpen || !hasMultiple) return;
    const prevItem = items[(index - 1 + items.length) % items.length];
    const nextItem = items[(index + 1) % items.length];
    [prevItem, nextItem].forEach((cand) => {
      if (!cand) return;
      const src = cand.type === 'video' ? cand.poster : cand.src;
      if (!src) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      img.decode?.().catch(() => {});
    });
  }, [isOpen, hasMultiple, index, items]);

  const handleClose = useCallback(
    (withHaptic = true) => {
      if (withHaptic) triggerLightHaptic();
      onClose();
    },
    [onClose]
  );

  const handlePrev = useCallback(
    (e, withHaptic = true) => {
      e?.stopPropagation();
      if (!hasMultiple) return;
      setDirection(-1);
      if (withHaptic) triggerLightHaptic();
      audioManager.playSfx('swipe');
      onChangeIndex((index - 1 + items.length) % items.length);
    },
    [hasMultiple, index, items, onChangeIndex]
  );

  const handleNext = useCallback(
    (e, withHaptic = true) => {
      e?.stopPropagation();
      if (!hasMultiple) return;
      setDirection(1);
      if (withHaptic) triggerLightHaptic();
      audioManager.playSfx('swipe');
      onChangeIndex((index + 1) % items.length);
    },
    [hasMultiple, index, items, onChangeIndex]
  );

  useEffect(() => {
    if (!isOpen) return;
    const unlockScroll = lockBodyScroll();

    const onKey = (e) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowLeft' && hasMultiple) {
        handlePrev();
      } else if (e.key === 'ArrowRight' && hasMultiple) {
        handleNext();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      unlockScroll();
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, hasMultiple, handleClose, handlePrev, handleNext]);

  const handlePointerDown = (e) => {
    if (isSwipingOutRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    gestureRef.current = {
      activeId: e.pointerId,
      axis: null,
      startX: e.clientX,
      startY: e.clientY,
      samples: [{ x: e.clientX, y: e.clientY, t: performance.now() }],
    };
  };

  const handlePointerMove = (e) => {
    if (isSwipingOutRef.current) return;
    const g = gestureRef.current;
    if (g.activeId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      g.axis = Math.abs(dy) > Math.abs(dx) * 1.1 || !hasMultiple ? 'y' : 'x';
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // игнорируем
      }
    }

    const now = performance.now();
    g.samples.push({ x: e.clientX, y: e.clientY, t: now });
    while (g.samples.length > 6 || (g.samples.length > 2 && now - g.samples[0].t > 100)) {
      g.samples.shift();
    }

    if (g.axis === 'y') {
      dragY.set(dy);
      dragX.set(dx * 0.2);
    } else {
      dragX.set(dx);
    }
  };

  const handlePointerEnd = (e) => {
    const g = gestureRef.current;
    if (g.activeId !== e.pointerId) return;

    const axis = g.axis;
    g.activeId = null;
    g.axis = null;

    if (!axis) return;

    let vx = 0;
    let vy = 0;
    if (g.samples.length >= 2) {
      const first = g.samples[0];
      const last = g.samples[g.samples.length - 1];
      const dt = Math.max(12, last.t - first.t) / 1000;
      vx = Math.max(-2800, Math.min(2800, (last.x - first.x) / dt));
      vy = Math.max(-2800, Math.min(2800, (last.y - first.y) / dt));
    }

    if (axis === 'y') {
      const curY = dragY.get();
      if (Math.abs(curY) > 95 || Math.abs(vy) > 480) {
        handleClose();
        return;
      }
    } else if (axis === 'x' && hasMultiple) {
      const curX = dragX.get();
      const projected = curX + project(vx, 0.99) * 0.38;
      if (projected < -75 || curX < -68) {
        isSwipingOutRef.current = true;
        animate(dragX, -260, {
          duration: prefersReduced ? 0.01 : 0.11,
          ease: [0.32, 0.72, 0, 1],
        }).then(() => {
          dragX.set(0);
          isSwipingOutRef.current = false;
          handleNext(null, true);
        });
        return;
      }
      if (projected > 75 || curX > 68) {
        isSwipingOutRef.current = true;
        animate(dragX, 260, {
          duration: prefersReduced ? 0.01 : 0.11,
          ease: [0.32, 0.72, 0, 1],
        }).then(() => {
          dragX.set(0);
          isSwipingOutRef.current = false;
          handlePrev(null, true);
        });
        return;
      }
    }

    animate(dragX, 0, { type: 'spring', stiffness: 420, damping: 34, velocity: vx });
    animate(dragY, 0, { type: 'spring', stiffness: 420, damping: 34, velocity: vy });
  };

  return (
    <AnimatePresence>
      {isOpen && current && (
        <motion.div
          key="lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          style={{ backgroundColor: backdropBg }}
          onClick={handleClose}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]"
          role="dialog"
          aria-modal="true"
          aria-label="Просмотр фотографии"
        >
          {/* Кнопка закрытия */}
          <HapticButton
            haptic="light"
            onClick={(e) => {
              e?.stopPropagation?.();
              handleClose(false);
            }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
            aria-label="Закрыть просмотр"
            className="liquid-glass-float absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-20 flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6]"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </HapticButton>

          {/* Счётчик (с названием текущей главы при сквозном листании архива) */}
          {hasMultiple && (
            <div className="tabular-nums liquid-glass-float absolute left-4 top-[max(1.2rem,env(safe-area-inset-top))] z-20 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] tracking-[0.06em] text-[#F3EFE6]/85">
              {current.chapterTabLabel ? (
                <>
                  <span className="text-[#F3EFE6]/90">{current.chapterTabLabel}</span>
                  <span className="text-[#8C877E]">·</span>
                  <span>
                    {String(current.indexInChapter + 1).padStart(2, '0')} /{' '}
                    {String(current.chapterTotal).padStart(2, '0')}
                  </span>
                </>
              ) : (
                <>
                  {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
                </>
              )}
            </div>
          )}

          {/* Медиа с интерактивным свайпом влево/вправо и pull-to-dismiss */}
          <motion.div
            style={{
              x: dragX,
              y: dragY,
              scale: prefersReduced ? 1 : mediaDragScale,
              touchAction: 'none',
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-[74svh] w-full max-w-[430px] items-center justify-center will-change-transform"
          >
            <AnimatePresence
              initial={false}
              custom={{ dir: direction, reduced: prefersReduced }}
              mode="popLayout"
            >
              <motion.div
                key={current.id}
                custom={{ dir: direction, reduced: prefersReduced }}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                className="flex max-h-full w-full items-center justify-center will-change-transform"
              >
                {current.type === 'video' ? (
                  <LightboxVideo
                    key={current.id}
                    src={current.src}
                    poster={current.poster}
                  />
                ) : (
                  <img
                    src={current.src}
                    alt={current.caption || 'Наш кадр'}
                    draggable="false"
                    decoding="async"
                    className="max-h-[74svh] w-auto max-w-full select-none rounded-[20px] object-contain shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>

          {/* Выделенная подпись (только если она есть) */}
          <div className="mt-4 flex min-h-[40px] items-center justify-center">
            <AnimatePresence mode="wait">
              {current.caption ? (
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="liquid-glass-accent inline-flex max-w-[360px] items-center gap-2 rounded-2xl border-[#B85C5C]/30 px-4 py-2 text-center"
                >
                  <OutlineHeart className="h-3.5 w-3.5 shrink-0 text-[#B85C5C]" />
                  <p className="text-[14px] leading-[1.42] text-[#F3EFE6]">{current.caption}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* Навигация */}
          {hasMultiple && (
            <div className="mt-4 flex items-center gap-4">
              <HapticButton
                haptic="light"
                onClick={(e) => handlePrev(e, false)}
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                aria-label="Предыдущее фото"
                className="liquid-glass-float flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6]"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
              </HapticButton>
              <HapticButton
                haptic="light"
                onClick={(e) => handleNext(e, false)}
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                aria-label="Следующее фото"
                className="liquid-glass-float flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6]"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
              </HapticButton>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
