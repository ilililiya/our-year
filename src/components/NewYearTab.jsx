import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Compass,
  FerrisWheel,
  HeartHandshake,
  Home,
  Hourglass,
  Lock,
  MessageCircleHeart,
  Send,
  Snowflake,
  Sunrise,
} from 'lucide-react';
import { CONFIG, DYNAMIC_ISLAND, NY_2027 } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { useEasterEgg } from '../utils/easterEggContext.js';
import {
  triggerLightHaptic,
  triggerMediumHaptic,
  triggerRevealHaptic,
  triggerSuccessHaptic,
} from '../utils/haptics.js';
import { lockBodyScroll } from '../utils/scrollLock.js';
import { OutlineHeart, SectionDivider } from './Accents.jsx';
import CircleVideo from './CircleVideo.jsx';
import HapticButton from './HapticButton.jsx';
import MidnightSparks from './MidnightSparks.jsx';
import RollingDigits from './RollingDigits.jsx';
import ScratchCoupon from './ScratchCoupon.jsx';
import SnowOverlay from './SnowOverlay.jsx';

const PLANS_STORAGE_KEY = 'our_year_ny2027_plans';
const VALID_PLAN_IDS = new Set(NY_2027.plans.items.map((item) => item.id));
const NY_TARGET_MS = new Date(NY_2027.targetDateISO).getTime();

const PLAN_ICONS = {
  FerrisWheel,
  Snowflake,
  Sunrise,
  Camera,
  HeartHandshake,
  Home,
  Compass,
  MessageCircleHeart,
};

function pluralRu(n, one, few, many) {
  const abs = Math.abs(n) % 100;
  const n1 = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (n1 > 1 && n1 < 5) return few;
  if (n1 === 1) return one;
  return many;
}

function renderFormattedText(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#F3EFE6]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function computeCountdown() {
  const now = Date.now();
  const diff = NY_TARGET_MS - now;

  if (diff <= 0) {
    return {
      isNewYear: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const totalSeconds = Math.ceil(diff / 1000);
  return {
    isNewYear: false,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

function isNyPreviewEnabled() {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('ny_preview') === '1';
  } catch {
    return false;
  }
}

function loadSavedPlans() {
  try {
    const raw = window.localStorage.getItem(PLANS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => VALID_PLAN_IDS.has(id)) : [];
  } catch {
    return [];
  }
}

const NewYearCountdown = memo(function NewYearCountdown({
  state,
  prefersReduced,
  onReplaySparks,
}) {
  if (state.isNewYear) {
    return (
      <div className="mt-8 flex flex-col items-center text-center">
        <HapticButton
          haptic="none"
          onClick={onReplaySparks}
          aria-label="Запустить новогодние искорки"
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          whileTap={prefersReduced ? undefined : { scale: 0.95 }}
          transition={{ duration: prefersReduced ? 0.2 : 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="liquid-glass-accent inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-medium tracking-[0.04em] text-[#F3EFE6] transition-colors hover:border-[#B85C5C]/55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
        >
          <Snowflake className="h-4 w-4 text-[#B85C5C]" strokeWidth={1.6} />
          <span>{NY_2027.celebrationBadge}</span>
        </HapticButton>
        <p className="mt-3 text-[13.5px] font-light text-[#F3EFE6]/70">
          {NY_2027.celebrationSubtitle}
        </p>
      </div>
    );
  }

  const cells = [
    {
      id: 'days',
      value: String(state.days),
      label: pluralRu(state.days, 'день', 'дня', 'дней'),
    },
    {
      id: 'hours',
      value: String(state.hours).padStart(2, '0'),
      label: pluralRu(state.hours, 'час', 'часа', 'часов'),
    },
    {
      id: 'minutes',
      value: String(state.minutes).padStart(2, '0'),
      label: pluralRu(state.minutes, 'минута', 'минуты', 'минут'),
    },
    {
      id: 'seconds',
      value: String(state.seconds).padStart(2, '0'),
      label: pluralRu(state.seconds, 'секунда', 'секунды', 'секунд'),
    },
  ];

  return (
    <div className="mt-8 w-full">
      <p className="mb-3 text-center text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
        {NY_2027.countdownLabel}
      </p>
      <div className="grid grid-cols-4 gap-2">
        {cells.map((cell) => (
          <div
            key={cell.id}
            className="liquid-glass-float flex flex-col items-center justify-center rounded-2xl px-1.5 py-3 text-center"
          >
            <div className="relative flex h-[26px] w-full items-center justify-center">
              <RollingDigits
                value={cell.value}
                direction="down"
                prefersReduced={prefersReduced}
                className="text-[22px] font-medium leading-none tracking-[-0.02em] text-[#F3EFE6]"
              />
            </div>
            <span className="mt-1.5 text-[11px] leading-none text-[#8C877E]">
              {cell.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
});

function HugBottomSheet({ open, onClose, telegramHref, prefersReduced }) {
  useEffect(() => {
    if (!open) return;
    const unlockScroll = lockBodyScroll();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unlockScroll();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          key="ny-hug-sheet-root"
          className="fixed inset-0 z-[75] flex items-end justify-center"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 overscroll-contain bg-[#0B0B0C]/70"
          />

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
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ny-hug-sheet-title"
              className="liquid-glass-sheet w-full rounded-t-[28px] px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-3"
            >
              <div
                className="mx-auto mb-5 h-[5px] w-10 rounded-full bg-[#F3EFE6]/25"
                aria-hidden="true"
              />

              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#B85C5C]/30 bg-[#B85C5C]/15 text-[#B85C5C]"
                  aria-hidden="true"
                >
                  <HeartHandshake className="h-[18px] w-[18px]" strokeWidth={1.5} />
                </span>
                <h4
                  id="ny-hug-sheet-title"
                  className="font-serif text-[28px] font-light leading-[1.15] tracking-[-0.01em] text-[#F3EFE6]"
                >
                  {NY_2027.hug.sheetTitle}
                </h4>
              </div>

              <p className="mt-5 text-[16px] font-light leading-[1.72] text-[#F3EFE6]/90">
                {NY_2027.hug.sheetText}
              </p>

              <div className="mt-7 flex flex-col gap-2.5">
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    triggerMediumHaptic();
                    audioManager.playSfx('tap');
                  }}
                  className="liquid-glass-accent flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[14px] font-medium text-[#F3EFE6] transition-colors hover:border-[#B85C5C]/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
                >
                  <Send className="h-3.5 w-3.5 text-[#B85C5C]" strokeWidth={1.7} />
                  <span>{NY_2027.hug.telegramLabel}</span>
                </a>

                <HapticButton
                  haptic="none"
                  onClick={onClose}
                  whileTap={prefersReduced ? undefined : { scale: 0.97 }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                  className="liquid-glass-subtle flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-full text-[14px] font-medium text-[#F3EFE6]/85 transition-colors hover:border-[#F3EFE6]/20 hover:text-[#F3EFE6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
                >
                  {NY_2027.hug.closeLabel}
                </HapticButton>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default function NewYearTab({ onOpenLightbox }) {
  const prefersReduced = useReducedMotion();
  const triggerEasterEgg = useEasterEgg();
  const previewUnlocked = useMemo(isNyPreviewEnabled, []);
  const [countdown, setCountdown] = useState(computeCountdown);
  const [selectedIds, setSelectedIds] = useState(loadSavedPlans);
  const [sparksSeq, setSparksSeq] = useState(0);
  const [hugSheetOpen, setHugSheetOpen] = useState(false);

  const isUnlocked = countdown.isNewYear || previewUnlocked;
  const wasLockedRef = useRef(!isUnlocked);

  // Точный таймер до полуночи по Москве (выравнивание по границам секунд + точный таймер полуночи + wakeup)
  useEffect(() => {
    let tickTimeoutId = null;
    let midnightTimeoutId = null;

    const clearTimers = () => {
      if (tickTimeoutId !== null) {
        clearTimeout(tickTimeoutId);
        tickTimeoutId = null;
      }
      if (midnightTimeoutId !== null) {
        clearTimeout(midnightTimeoutId);
        midnightTimeoutId = null;
      }
    };

    const schedule = () => {
      clearTimers();
      const now = Date.now();
      const diff = NY_TARGET_MS - now;
      const next = computeCountdown();
      setCountdown(next);

      if (diff <= 0 || document.hidden) return;

      const msToNextBoundary = diff % 1000 || 1000;
      const delay = Math.max(20, msToNextBoundary) + 12;
      tickTimeoutId = setTimeout(schedule, delay);

      if (diff < 2147483647) {
        midnightTimeoutId = setTimeout(() => {
          const check = computeCountdown();
          setCountdown(check);
          if (check.isNewYear) {
            clearTimers();
          } else {
            schedule();
          }
        }, Math.max(0, diff) + 15);
      }
    };

    schedule();

    const onVisibility = () => {
      if (document.hidden) clearTimers();
      else schedule();
    };
    const onWake = () => {
      if (!document.hidden) schedule();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onWake);
    window.addEventListener('pageshow', onWake);

    return () => {
      clearTimers();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('pageshow', onWake);
    };
  }, []);

  // Тактильный, звуковой и визуальный отклик ровно в момент живого открытия замка в полночь
  useEffect(() => {
    if (countdown.isNewYear && wasLockedRef.current) {
      wasLockedRef.current = false;
      audioManager.playSfx('reveal');
      triggerRevealHaptic();
      setSparksSeq((n) => n + 1);
    }
  }, [countdown.isNewYear]);

  const handleReplaySparks = useCallback(() => {
    triggerLightHaptic();
    audioManager.playSfx('reveal');
    setSparksSeq((n) => n + 1);
  }, []);

  const handleOpenHugSheet = useCallback(() => {
    triggerSuccessHaptic();
    audioManager.playSfx('reveal');
    setSparksSeq((n) => n + 1);
    setHugSheetOpen(true);
  }, []);

  const handleCloseHugSheet = useCallback(() => {
    triggerLightHaptic();
    setHugSheetOpen(false);
  }, []);

  const telegramHugHref = useMemo(() => {
    const cleanUsername = (CONFIG.telegramUsername || 'ililili_ya').trim().replace(/^@+/, '');
    const encoded = encodeURIComponent(NY_2027.hug.telegramText);
    return `https://t.me/${encodeURIComponent(cleanUsername)}?text=${encoded}`;
  }, []);

  const togglePlan = useCallback((planId) => {
    triggerLightHaptic();
    audioManager.playSfx('tap');
    setSelectedIds((prev) => {
      const next = prev.includes(planId)
        ? prev.filter((id) => id !== planId)
        : [...prev, planId];
      try {
        window.localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Игнорируем ограничения приватного режима
      }
      return next;
    });
  }, []);

  const telegramPlansHref = useMemo(() => {
    const cleanUsername = (
      NY_2027.plans.telegramUsername ||
      CONFIG.telegramUsername ||
      'ililili_ya'
    )
      .trim()
      .replace(/^@+/, '');
    const activeItems =
      selectedIds.length > 0
        ? NY_2027.plans.items.filter((item) => selectedIds.includes(item.id))
        : NY_2027.plans.items;
    const lines = activeItems.map((item) => `— ${item.text}`);
    const body = `${NY_2027.plans.telegramPrefix}${lines.join('\n')}`;
    const encoded = encodeURIComponent(body);
    return `https://t.me/${encodeURIComponent(cleanUsername)}?text=${encoded}`;
  }, [selectedIds]);

  const plansButtonLabel =
    selectedIds.length > 0
      ? `${NY_2027.plans.sendSelectedLabel} (${selectedIds.length})`
      : NY_2027.plans.sendAllLabel;

  const handleOpenDecemberPhoto = useCallback(
    (idx) => {
      audioManager.playSfx('tap');
      onOpenLightbox?.(NY_2027.decemberPhotos.items, idx, false);
    },
    [onOpenLightbox]
  );

  const handleScrollTop = () => {
    triggerLightHaptic();
    audioManager.playSfx('tap');
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  return (
    <div className="relative min-h-[100svh] w-full overflow-x-clip bg-[#0B0B0C]">
      {/* Тихий, почти невесомый снег на новогодней вкладке (и до, и после полуночи) */}
      <SnowOverlay />
      {/* Праздничные новогодние искорки в полночь и по нажатию */}
      <MidnightSparks triggerSeq={sparksSeq} />

      {/* 1. Новогодний Hero с обратным отсчётом */}
      <section className="relative z-20 flex min-h-[92svh] flex-col items-center justify-center px-5 pb-12 pt-[max(5.5rem,env(safe-area-inset-top))] text-center">
        {/* Мягкое тёплое свечение позади цифры 2027 (без blur-фильтров) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[22%] h-[420px] w-[420px] -translate-x-1/2 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(243,239,230,0.09) 0%, rgba(184,92,92,0.045) 38%, transparent 72%)',
          }}
        />

        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReduced ? 0.25 : 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex w-full flex-col items-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[#F3EFE6]/10 bg-[#F3EFE6]/[0.04] px-3.5 py-1.5 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]">
            <Snowflake className="h-3.5 w-3.5 text-[#B85C5C]" strokeWidth={1.6} />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={countdown.isNewYear ? 'ny-date-after' : 'ny-date-before'}
                initial={{ opacity: 0, y: prefersReduced ? 0 : 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: prefersReduced ? 0 : -4 }}
                transition={{
                  duration: prefersReduced ? 0.12 : 0.28,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                {countdown.isNewYear ? NY_2027.celebrationEyebrow : NY_2027.eyebrow}
              </motion.span>
            </AnimatePresence>
          </div>

          <h1 className="tabular-nums mt-5 font-serif text-[clamp(5.2rem,28vw,7.4rem)] font-light leading-[0.86] tracking-[-0.04em] text-[#F3EFE6]">
            {NY_2027.title}
          </h1>

          <p className="mt-4 max-w-[290px] font-serif text-[22px] font-light italic leading-[1.28] text-[#F3EFE6]/80">
            {NY_2027.subtitle}
          </p>

          <NewYearCountdown
            state={countdown}
            prefersReduced={prefersReduced}
            onReplaySparks={handleReplaySparks}
          />

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: prefersReduced ? 0.2 : 0.9, delay: prefersReduced ? 0 : 0.55 }}
            className="mt-10 flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]/80"
          >
            <span>{NY_2027.scrollHint}</span>
            <motion.span
              animate={prefersReduced ? {} : { y: [0, 3, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="inline-flex"
            >
              <ArrowDown className="h-3 w-3 text-[#B85C5C]/80" strokeWidth={1.6} />
            </motion.span>
          </motion.div>
        </motion.div>
      </section>

      <div className="relative z-20 px-4 pb-[max(4rem,env(safe-area-inset-bottom))]">
        <SectionDivider mode="line" />

        <AnimatePresence mode="wait">
          {!isUnlocked ? (
            /* Замок до полуночи: скрывает письмо, кадры декабря, планы, купон и капсулу */
            <motion.section
              key="ny-midnight-lock"
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: prefersReduced ? 0.2 : 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="relative mt-10 overflow-hidden rounded-[28px] px-6 py-10 text-center"
              style={{
                background:
                  'radial-gradient(120% 90% at 50% 0%, rgba(184, 92, 92, 0.14) 0%, rgba(28, 28, 33, 0.9) 42%, rgba(18, 18, 22, 0.96) 100%)',
                border: '1px solid rgba(243, 239, 230, 0.12)',
                boxShadow:
                  'inset 0 1px 0 rgba(243, 239, 230, 0.1), 0 16px 44px rgba(0, 0, 0, 0.45)',
              }}
            >
              <span
                aria-hidden="true"
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#B85C5C]/30 bg-[#B85C5C]/[0.12] text-[#B85C5C]"
              >
                <Lock className="h-5 w-5" strokeWidth={1.6} />
              </span>

              <p className="mt-5 text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
                {NY_2027.lock.eyebrow}
              </p>

              <h2 className="mt-2 font-serif text-[32px] font-light leading-[1.1] tracking-[-0.015em] text-[#F3EFE6]">
                {NY_2027.lock.title}
              </h2>

              <p className="mx-auto mt-3.5 max-w-[300px] text-[14.5px] font-light leading-[1.68] text-[#F3EFE6]/75">
                {NY_2027.lock.subtitle}
              </p>
            </motion.section>
          ) : (
            <motion.div
              key="ny-unlocked-content"
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReduced ? 0.25 : 0.72, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* 2. Новогоднее письмо */}
              <motion.article
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: prefersReduced ? 0.2 : 0.52, ease: [0.32, 0.72, 0, 1] }}
                className="relative mt-10 overflow-hidden rounded-[28px] px-6 py-8"
                style={{
                  background:
                    'radial-gradient(120% 90% at 50% 0%, rgba(184, 92, 92, 0.13) 0%, rgba(30, 30, 35, 0.9) 38%, rgba(20, 20, 24, 0.95) 100%)',
                  border: '1px solid rgba(243, 239, 230, 0.13)',
                  boxShadow:
                    'inset 0 1px 0 rgba(243, 239, 230, 0.11), 0 16px 44px rgba(0, 0, 0, 0.45), 0 0 36px rgba(184, 92, 92, 0.06)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -top-4 select-none font-serif text-[124px] font-light leading-none tracking-[-0.06em] text-[#F3EFE6]/[0.05]"
                >
                  27
                </span>

                <div className="relative z-10 mb-6 flex items-center justify-between border-b border-[#F3EFE6]/10 pb-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
                      {NY_2027.letter.eyebrow}
                    </p>
                    <h2 className="mt-1 font-serif text-[30px] font-light leading-none tracking-[-0.015em] text-[#F3EFE6]">
                      {NY_2027.letter.heading}
                    </h2>
                  </div>
                  <Snowflake className="h-5 w-5 text-[#B85C5C]/80" strokeWidth={1.5} />
                </div>

                <div className="relative z-10 space-y-5">
                  {NY_2027.letter.paragraphs.map((p, idx) => (
                    <p
                      key={idx}
                      className="text-[15.5px] font-light leading-[1.74] text-[#F3EFE6]/85"
                    >
                      {renderFormattedText(p)}
                    </p>
                  ))}
                </div>

                <div className="relative z-10 mt-6 flex flex-col gap-2 border-t border-[#F3EFE6]/[0.08] pt-4">
                  {NY_2027.letter.ps && (
                    <p className="font-serif text-[18px] font-light italic leading-[1.4] text-[#F3EFE6]/90">
                      {NY_2027.letter.ps}
                    </p>
                  )}
                  {NY_2027.letter.sign && (
                    <span className="self-end text-[12px] tracking-[0.06em] text-[#8C877E]">
                      {NY_2027.letter.sign}
                    </span>
                  )}
                </div>
              </motion.article>

              {/* 3. Новогодний кружочек */}
              <CircleVideo
                video={NY_2027.circleVideo}
                eyebrow={NY_2027.circleVideo.eyebrow}
                className="mt-14"
              />

              {/* 4. Кадры декабря */}
              <section className="mt-14">
                <motion.div
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.48, ease: [0.32, 0.72, 0, 1] }}
                  className="mb-5"
                >
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
                    {NY_2027.decemberPhotos.eyebrow}
                  </p>
                  <h3 className="mt-1.5 font-serif text-[30px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
                    {NY_2027.decemberPhotos.heading}
                  </h3>
                </motion.div>

                <div className="grid grid-cols-2 gap-3">
                  {NY_2027.decemberPhotos.items.map((photo, idx) => (
                    <motion.div
                      key={photo.id}
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.08 }}
                      transition={{
                        duration: prefersReduced ? 0.2 : 0.5,
                        delay: prefersReduced ? 0 : idx * 0.05,
                        ease: [0.32, 0.72, 0, 1],
                      }}
                      className="liquid-glass overflow-hidden rounded-[24px] p-1.5"
                    >
                      <HapticButton
                        haptic="light"
                        whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                        transition={{ type: 'spring', bounce: 0, duration: 0.18 }}
                        onClick={() => handleOpenDecemberPhoto(idx)}
                        aria-label={`Открыть кадр декабря ${idx + 1}`}
                        className="relative block min-h-[44px] w-full cursor-pointer overflow-hidden rounded-[18px] bg-[#0B0B0C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C]"
                      >
                        <img
                          src={photo.src}
                          alt={photo.caption || `Кадр декабря ${idx + 1}`}
                          loading="lazy"
                          decoding="async"
                          style={
                            photo.objectPosition
                              ? { objectPosition: photo.objectPosition }
                              : undefined
                          }
                          className="aspect-[3/4] w-full object-cover"
                        />
                      </HapticButton>
                    </motion.div>
                  ))}
                </div>
              </section>

              {/* 4. Интерактивные «Наши планы на 2027» */}
              <section className="mt-14">
                <motion.div
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.48, ease: [0.32, 0.72, 0, 1] }}
                  className="mb-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
                      {NY_2027.plans.eyebrow}
                    </p>
                    {selectedIds.length > 0 && (
                      <span className="tabular-nums text-[12px] text-[#B85C5C]">
                        {NY_2027.plans.sentHint}: {selectedIds.length}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-serif text-[30px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
                    {NY_2027.plans.heading}
                  </h3>
                  <p className="mt-1.5 text-[14px] font-light text-[#8C877E]">
                    {NY_2027.plans.subtitle}
                  </p>
                </motion.div>

                <div className="space-y-2.5">
                  {NY_2027.plans.items.map((item, idx) => {
                    const Icon = PLAN_ICONS[item.icon] || Snowflake;
                    const checked = selectedIds.includes(item.id);

                    return (
                      <HapticButton
                        key={item.id}
                        haptic="none"
                        onClick={() => togglePlan(item.id)}
                        aria-pressed={checked}
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                        viewport={{ once: true, amount: 0.08 }}
                        transition={{
                          duration: prefersReduced ? 0.18 : 0.48,
                          delay: prefersReduced ? 0 : idx * 0.03,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className={`flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 rounded-[20px] px-4 py-3.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C] ${
                          checked ? 'liquid-glass-accent' : 'liquid-glass'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              checked
                                ? 'border-[#B85C5C]/45 bg-[#B85C5C]/20 text-[#F3EFE6]'
                                : 'border-[#F3EFE6]/10 bg-[#F3EFE6]/[0.045] text-[#B85C5C]'
                            }`}
                            aria-hidden="true"
                          >
                            <Icon className="h-[17px] w-[17px]" strokeWidth={1.5} />
                          </span>
                          <span
                            className={`text-[14.5px] leading-[1.35] transition-colors ${
                              checked
                                ? 'font-medium text-[#F3EFE6]'
                                : 'font-light text-[#F3EFE6]/85'
                            }`}
                          >
                            {item.text}
                          </span>
                        </div>

                        <span
                          aria-hidden="true"
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            checked
                              ? 'border-[#B85C5C] bg-[#B85C5C] text-[#F3EFE6]'
                              : 'border-[#F3EFE6]/20 bg-transparent text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                        </span>
                      </HapticButton>
                    );
                  })}
                </div>

                {/* Кнопка отправки планов в Telegram — всегда видна под списком */}
                <div className="mt-5 flex justify-center">
                  <a
                    href={telegramPlansHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      triggerMediumHaptic();
                      audioManager.playSfx('tap');
                    }}
                    className={`inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 py-2.5 text-[13.5px] font-medium text-[#F3EFE6] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C] ${
                      selectedIds.length > 0
                        ? 'liquid-glass-accent hover:border-[#B85C5C]/65'
                        : 'liquid-glass border-[#B85C5C]/35 hover:border-[#B85C5C]/60'
                    }`}
                  >
                    <Send className="h-3.5 w-3.5 text-[#B85C5C]" strokeWidth={1.7} />
                    <span>{plansButtonLabel}</span>
                  </a>
                </div>
              </section>

              {/* 5. Новогодний скретч-купон №2 */}
              <ScratchCoupon coupon={NY_2027.coupon} />

              {/* 6. Капсула времени до следующей годовщины */}
              <motion.section
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: prefersReduced ? 0.2 : 0.52, ease: [0.32, 0.72, 0, 1] }}
                className="liquid-glass mt-14 rounded-[26px] px-6 py-7 text-center"
              >
                <span
                  aria-hidden="true"
                  className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#F3EFE6]/10 bg-[#F3EFE6]/[0.045] text-[#B85C5C]"
                >
                  <Hourglass className="h-[18px] w-[18px]" strokeWidth={1.5} />
                </span>
                <p className="mt-4 text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
                  {NY_2027.capsule.eyebrow} · {NY_2027.capsule.date}
                </p>
                <h3 className="mt-2 font-serif text-[26px] font-light leading-tight tracking-[-0.01em] text-[#F3EFE6]">
                  {NY_2027.capsule.title}
                </h3>
                <p className="mt-3 text-[14.5px] font-light leading-[1.7] text-[#F3EFE6]/80">
                  {NY_2027.capsule.text}
                </p>
              </motion.section>

              {/* 7. Кнопка обнимашек в новогоднюю ночь */}
              <motion.section
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: prefersReduced ? 0.2 : 0.5, ease: [0.32, 0.72, 0, 1] }}
                className="mt-12 flex flex-col items-center text-center"
              >
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
                  {NY_2027.hug.eyebrow}
                </p>
                <HapticButton
                  haptic="none"
                  onClick={handleOpenHugSheet}
                  whileTap={prefersReduced ? undefined : { scale: 0.96 }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
                  className="liquid-glass-accent mt-3.5 inline-flex min-h-[50px] cursor-pointer items-center gap-2.5 rounded-full px-6 py-3 text-[14.5px] font-medium text-[#F3EFE6] transition-colors hover:border-[#B85C5C]/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B85C5C]"
                >
                  <HeartHandshake className="h-[18px] w-[18px] text-[#B85C5C]" strokeWidth={1.6} />
                  <span>{NY_2027.hug.buttonLabel}</span>
                </HapticButton>
                <p className="mt-2.5 text-[12.5px] font-light text-[#8C877E]">
                  {NY_2027.hug.hint}
                </p>
              </motion.section>
            </motion.div>
          )}
        </AnimatePresence>

        <HugBottomSheet
          open={hugSheetOpen}
          onClose={handleCloseHugSheet}
          telegramHref={telegramHugHref}
          prefersReduced={prefersReduced}
        />

        {/* Финальная подпись */}
        <footer className="mt-16 flex flex-col items-center text-center">
          <HapticButton
            haptic="none"
            onClick={() => triggerEasterEgg?.()}
            whileTap={prefersReduced ? undefined : { scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 520, damping: 28 }}
            aria-label={DYNAMIC_ISLAND.triggerAriaLabel}
            className="-m-2.5 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#B85C5C]/80 transition-colors hover:text-[#B85C5C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C]"
          >
            <OutlineHeart className="h-4 w-4" />
          </HapticButton>
          <p className="mt-3.5 font-serif text-[20px] font-light italic leading-[1.35] text-[#F3EFE6]/85">
            {NY_2027.footer.text}
          </p>

          <HapticButton
            haptic="none"
            onClick={handleScrollTop}
            whileTap={prefersReduced ? undefined : { scale: 0.95 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
            className="liquid-glass-subtle mt-7 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-[12px] uppercase tracking-[0.16em] text-[#F3EFE6]/80 transition-colors hover:text-[#F3EFE6]"
          >
            <span>{NY_2027.footer.backToTop}</span>
            <ArrowUp className="h-3.5 w-3.5 text-[#B85C5C]" strokeWidth={1.7} />
          </HapticButton>
        </footer>
      </div>
    </div>
  );
}
