import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { DYNAMIC_ISLAND } from '../data.js';
import { OutlineHeart } from './Accents.jsx';
import HapticButton from './HapticButton.jsx';

export default function DynamicIsland({ activeEgg, onDismiss }) {
  const prefersReduced = useReducedMotion();

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[max(14px,env(safe-area-inset-top))] z-50 flex justify-center px-3.5">
      <AnimatePresence>
        {activeEgg && (
          <HapticButton
            key="dynamic-island-pill"
            haptic="none"
            onClick={onDismiss}
            aria-label={DYNAMIC_ISLAND.closeAriaLabel}
            role="status"
            aria-live="polite"
            initial={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: -14, scaleX: 0.46, scaleY: 0.62 }
            }
            animate={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scaleX: 1, scaleY: 1 }
            }
            exit={
              prefersReduced
                ? { opacity: 0, transition: { duration: 0.18 } }
                : {
                    opacity: 0,
                    y: -10,
                    scaleX: 0.52,
                    scaleY: 0.66,
                    transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] },
                  }
            }
            transition={
              prefersReduced
                ? { duration: 0.18 }
                : { type: 'spring', stiffness: 430, damping: 28, mass: 0.8 }
            }
            whileTap={{ scale: 0.96 }}
            style={{ transformOrigin: 'top center' }}
            className="liquid-glass-island pointer-events-auto inline-flex min-h-[44px] max-w-[min(366px,calc(100vw-28px))] cursor-pointer items-center gap-2.5 rounded-full py-2 pl-2.5 pr-4 text-left will-change-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#B85C5C]/30 bg-[#B85C5C]/15"
              aria-hidden="true"
            >
              <OutlineHeart className="h-3.5 w-3.5 text-[#B85C5C]" />
            </span>

            <div className="min-w-0 flex-1 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={activeEgg.seq}
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="block text-[13px] font-normal leading-[1.3] tracking-[-0.005em] text-[#F3EFE6]"
                >
                  {activeEgg.text}
                </motion.span>
              </AnimatePresence>
            </div>
          </HapticButton>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
}
