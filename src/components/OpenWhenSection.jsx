import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import { CloudLightning, CloudRain, MessageCircleHeart, MoonStar } from 'lucide-react';
import { OPEN_WHEN } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic } from '../utils/haptics.js';
import { lockBodyScroll } from '../utils/scrollLock.js';
import { OutlineHeart } from './Accents.jsx';
import HapticButton from './HapticButton.jsx';

const ICON_MAP = {
  MessageCircleHeart,
  CloudLightning,
  CloudRain,
  MoonStar,
};

// Проекция импульса по Apple WWDC "Designing Fluid Interfaces"
function project(velocityPxPerSec, decelerationRate = 0.998) {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

// Прогрессивное сопротивление при потягивании шторки вверх
function rubberband(overshoot, dimension = 160, constant = 0.32) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

function IosBottomSheet({ item, onClose }) {
  const prefersReduced = useReducedMotion();
  const sheetY = useMotionValue(0);
  const scrimAlpha = useTransform(sheetY, [0, 320], [0.68, 0.16]);
  const scrimBg = useTransform(scrimAlpha, (a) => `rgba(11, 11, 12, ${a})`);

  const dragRef = useRef({
    activeId: null,
    dragging: false,
    startY: 0,
    samples: [],
  });

  useEffect(() => {
    if (!item) return;
    sheetY.set(0);
    const unlockScroll = lockBodyScroll();

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unlockScroll();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [item, onClose, sheetY]);

  const handlePointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('button, a, label, input')) return;

    dragRef.current = {
      activeId: e.pointerId,
      dragging: false,
      startY: e.clientY,
      samples: [{ y: e.clientY, t: performance.now() }],
    };
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (d.activeId !== e.pointerId) return;

    const dy = e.clientY - d.startY;
    if (!d.dragging) {
      if (Math.abs(dy) < 6) return;
      d.dragging = true;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // игнорируем
      }
    }

    const now = performance.now();
    d.samples.push({ y: e.clientY, t: now });
    while (d.samples.length > 6 || (d.samples.length > 2 && now - d.samples[0].t > 100)) {
      d.samples.shift();
    }

    if (dy >= 0) {
      sheetY.set(dy);
    } else {
      sheetY.set(-rubberband(Math.abs(dy), 160, 0.32));
    }
  };

  const handlePointerEnd = (e, isCancel = false) => {
    const d = dragRef.current;
    if (d.activeId !== e.pointerId) return;

    const wasDragging = d.dragging;
    d.activeId = null;
    d.dragging = false;

    if (!wasDragging) return;

    let vy = 0;
    if (d.samples.length >= 2) {
      const first = d.samples[0];
      const last = d.samples[d.samples.length - 1];
      const dt = Math.max(12, last.t - first.t) / 1000;
      vy = Math.max(-2400, Math.min(2800, (last.y - first.y) / dt));
    }

    const curY = sheetY.get();
    const projectedY = curY + project(vy, 0.998) * 0.35;

    if (!isCancel && (curY > 85 || vy > 450 || projectedY > 130)) {
      onClose();
      return;
    }

    animate(
      sheetY,
      0,
      prefersReduced
        ? { duration: 0.16, ease: 'easeOut' }
        : { type: 'spring', stiffness: 440, damping: 36, velocity: vy }
    );
  };

  if (typeof document === 'undefined') return null;

  const Icon = item ? ICON_MAP[item.icon] || MessageCircleHeart : MessageCircleHeart;

  return createPortal(
    <AnimatePresence>
      {item && (
        <div
          key="open-when-sheet-root"
          className="fixed inset-0 z-[75] flex items-end justify-center"
        >
          {/* Затемнённый фон без двойного blur для стабильных 120 FPS при перетаскивании */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            style={{ backgroundColor: scrimBg }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 overscroll-contain"
          />

          {/* Внешний слой отвечает за пружинный въезд/выезд шторки без конфликта с MotionValue */}
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { y: '100%' }}
            animate={prefersReduced ? { opacity: 1 } : { y: 0 }}
            exit={
              prefersReduced
                ? { opacity: 0, transition: { duration: 0.18 } }
                : { y: '100%', transition: { duration: 0.26, ease: [0.32, 0.72, 0, 1] } }
            }
            transition={
              prefersReduced
                ? { duration: 0.2 }
                : { type: 'spring', bounce: 0, duration: 0.38 }
            }
            className="relative z-[76] mx-auto w-full max-w-[430px] will-change-transform"
          >
            {/* Нативная iOS bottom-sheet шторка с 1:1 drag-to-dismiss */}
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby={`open-when-title-${item.id}`}
              style={{ y: prefersReduced ? 0 : sheetY, touchAction: 'none' }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => handlePointerEnd(e, false)}
              onPointerCancel={(e) => handlePointerEnd(e, true)}
              className="liquid-glass-sheet w-full rounded-t-[28px] px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-3 will-change-transform"
            >
              {/* Тонкая полоска-хэндл сверху */}
              <div
                className="mx-auto mb-5 h-[5px] w-10 rounded-full bg-[#F3EFE6]/25"
                aria-hidden="true"
              />

              {/* Заголовок с иконкой */}
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#B85C5C]/30 bg-[#B85C5C]/15 text-[#B85C5C]"
                  aria-hidden="true"
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
                </span>
                <h4
                  id={`open-when-title-${item.id}`}
                  className="font-serif text-[28px] font-light leading-[1.15] tracking-[-0.01em] text-[#F3EFE6]"
                >
                  {item.title}
                </h4>
              </div>

              {/* Текст послания */}
              <p className="mt-5 text-[16px] font-light leading-[1.72] text-[#F3EFE6]/90">
                {item.text}
              </p>

              {/* Кнопка «Закрыть» */}
              <HapticButton
                haptic="none"
                onClick={onClose}
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                className="liquid-glass-subtle mt-7 flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-full text-[14px] font-medium text-[#F3EFE6] transition-colors hover:border-[#F3EFE6]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
              >
                {OPEN_WHEN.closeLabel}
              </HapticButton>
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default function OpenWhenSection() {
  const [activeItem, setActiveItem] = useState(null);

  const handleOpen = useCallback((item) => {
    triggerLightHaptic();
    audioManager.playSfx('tap');
    setActiveItem(item);
  }, []);

  const handleClose = useCallback(() => {
    triggerLightHaptic();
    setActiveItem(null);
  }, []);

  return (
    <div className="mt-14">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.65, ease: [0.32, 0.72, 0, 1] }}
        className="mb-5"
      >
        <div className="flex items-center gap-2">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
            {OPEN_WHEN.eyebrow}
          </p>
          <OutlineHeart className="h-3 w-3 text-[#B85C5C]/75" />
        </div>
        <h3 className="mt-1.5 font-serif text-[30px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
          {OPEN_WHEN.heading}
        </h3>
      </motion.div>

      <div className="grid grid-cols-2 gap-3">
        {OPEN_WHEN.items.map((item, idx) => {
          const Icon = ICON_MAP[item.icon] || MessageCircleHeart;
          return (
            <HapticButton
              key={item.id}
              haptic="none"
              onClick={() => handleOpen(item)}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              whileTap={{ scale: 0.96 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.55,
                delay: idx * 0.045,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="liquid-glass group relative flex min-h-[120px] cursor-pointer flex-col justify-between overflow-hidden rounded-[22px] p-4 text-left transition-colors hover:border-[#F3EFE6]/[0.16] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F3EFE6]/10 bg-[#F3EFE6]/[0.045] text-[#B85C5C] transition-colors group-hover:border-[#B85C5C]/30 group-hover:bg-[#B85C5C]/10"
                aria-hidden="true"
              >
                <Icon className="h-[17px] w-[17px]" strokeWidth={1.5} />
              </span>

              <span className="mt-4 block text-[14.5px] font-normal leading-[1.28] text-[#F3EFE6]">
                {item.title}
              </span>
            </HapticButton>
          );
        })}
      </div>

      <IosBottomSheet item={activeItem} onClose={handleClose} />
    </div>
  );
}
