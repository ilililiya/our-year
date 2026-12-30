import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { Delete, Headphones } from 'lucide-react';
import { CONFIG } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import {
  triggerErrorHaptic,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from '../utils/haptics.js';
import HapticButton from './HapticButton.jsx';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', 'delete'],
];

export default function PinLockScreen({ onUnlock }) {
  const [digits, setDigits] = useState('');
  const digitsRef = useRef('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [pressedKey, setPressedKey] = useState(null);
  const errorTimerRef = useRef(null);
  const unlockTimerRef = useRef(null);
  const shakeControls = useAnimationControls();

  useEffect(() => {
    // Заранее начинаем загрузку mp3 и декодирование hero-фото, чтобы разблокировка прошла мгновенно
    audioManager.prefetchMusic();
    audioManager.preloadSfx();
    const img = new Image();
    img.decoding = 'async';
    img.src = CONFIG.heroPhotoSrc;
    img.decode?.().catch(() => {});

    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    };
  }, []);

  const triggerError = useCallback(() => {
    audioManager.playSfx('error');
    triggerErrorHaptic();
    setErrorMsg(CONFIG.pinError);
    shakeControls.start({
      x: [0, -12, 12, -8, 8, -4, 4, 0],
      transition: { duration: 0.44, ease: [0.36, 0.07, 0.19, 0.97] },
    });
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      digitsRef.current = '';
      setDigits('');
      errorTimerRef.current = null;
    }, 360);
  }, [shakeControls]);

  const handleDigit = useCallback(
    (digit) => {
      if (isUnlocking) return;
      const prev = digitsRef.current;
      if (prev.length >= 4) return;

      const next = prev + digit;
      digitsRef.current = next;
      setDigits(next);
      setErrorMsg('');

      if (next.length === 4) {
        if (next === CONFIG.pinCode) {
          // СИНХРОННО внутри обработчика тапа — критично для iOS Safari и Android Chrome
          triggerSuccessHaptic();
          audioManager.unlockAndPlayMusic();
          audioManager.playSfx('unlock');
          setIsUnlocking(true);
          if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
          unlockTimerRef.current = setTimeout(() => {
            unlockTimerRef.current = null;
            onUnlock();
          }, 240);
        } else {
          audioManager.primeOnUserGesture();
          triggerError();
        }
      } else {
        // Звук нажатия уже сыгран на pointerdown
        audioManager.primeOnUserGesture();
      }
    },
    [isUnlocking, onUnlock, triggerError]
  );

  const handleDelete = useCallback(() => {
    if (isUnlocking) return;
    setErrorMsg('');
    const next = digitsRef.current.slice(0, -1);
    digitsRef.current = next;
    setDigits(next);
  }, [isUnlocking]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleDelete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleDelete]);

  return (
    <motion.div
      key="pin-lock"
      initial={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className={`fixed inset-0 z-50 mx-auto flex min-h-[100svh] max-w-[430px] flex-col items-center justify-between gap-4 overflow-y-auto bg-[#0B0B0C] px-8 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] ${
        isUnlocking ? 'pointer-events-none' : ''
      }`}
    >
      {/* Еле заметное тёплое радиальное свечение (0 GPU blur-проходов) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[8%] h-[380px] w-[380px] -translate-x-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(243,239,230,0.075) 0%, rgba(243,239,230,0.022) 40%, transparent 72%)',
        }}
      />

      {/* Верхняя подсказка о наушниках */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex items-center gap-2 rounded-full px-4 py-2 text-[13px] tracking-[0.01em] text-[#F3EFE6]/75 liquid-glass-subtle"
      >
        <Headphones className="h-[15px] w-[15px] text-[#B85C5C]" strokeWidth={1.6} />
        <span>{CONFIG.headphonesLabel}</span>
      </motion.div>

      {/* Центр: заголовок, подсказка и 4 индикатора */}
      <div className="relative z-10 flex flex-col items-center">
        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="font-serif text-[36px] font-light leading-none tracking-[-0.01em] text-[#F3EFE6]"
        >
          {CONFIG.pinTitle}
        </motion.h1>
        {CONFIG.pinHint ? (
          <p className="mt-2.5 text-[13px] text-[#8C877E]">{CONFIG.pinHint}</p>
        ) : null}

        {/* 4 точки-индикатора */}
        <motion.div
          animate={shakeControls}
          className="mt-8 flex items-center gap-4"
          role="status"
          aria-live="polite"
          aria-label={`Введено цифр: ${digits.length} из 4`}
        >
          {[0, 1, 2, 3].map((i) => {
            const filled = i < digits.length;
            return (
              <motion.span
                key={i}
                animate={
                  isUnlocking
                    ? {
                        scale: [1.15, 1.35, 1.08],
                        backgroundColor: '#F3EFE6',
                        borderColor: '#F3EFE6',
                        boxShadow: '0 0 14px rgba(243, 239, 230, 0.55)',
                      }
                    : {
                        scale: filled ? 1.15 : 1,
                        backgroundColor: filled
                          ? errorMsg
                            ? '#B85C5C'
                            : '#F3EFE6'
                          : 'rgba(243, 239, 230, 0)',
                        borderColor: errorMsg
                          ? 'rgba(184, 92, 92, 0.75)'
                          : filled
                            ? '#F3EFE6'
                            : 'rgba(243, 239, 230, 0.35)',
                        boxShadow: '0 0 0 rgba(243, 239, 230, 0)',
                      }
                }
                transition={
                  isUnlocking
                    ? { duration: 0.24, delay: i * 0.03, ease: [0.22, 1, 0.36, 1] }
                    : { type: 'spring', bounce: 0.2, duration: 0.24 }
                }
                className="h-3.5 w-3.5 rounded-full border"
              />
            );
          })}
        </motion.div>

        <div className="mt-4 h-5 text-center">
          {errorMsg ? (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="text-[13px] text-[#B85C5C]"
            >
              {errorMsg}
            </motion.p>
          ) : null}
        </div>
      </div>

      {/* Нижняя стеклянная клавиатура с 0ms откликом на pointerdown */}
      <div className="relative z-10 grid w-full max-w-[276px] grid-cols-3 justify-items-center gap-y-3.5 sm:gap-y-4">
        {KEYPAD_ROWS.flat().map((key, idx) => {
          if (key === '') {
            return <div key={`empty-${idx}`} className="h-[64px] w-[64px] sm:h-[72px] sm:w-[72px]" />;
          }

          const isPressed = pressedKey === key;

          if (key === 'delete') {
            return (
              <HapticButton
                key="delete"
                haptic="light"
                onPointerDown={() => {
                  setPressedKey('delete');
                  audioManager.primeOnUserGesture();
                  audioManager.playSfx('tap');
                }}
                onPointerUp={() => setPressedKey(null)}
                onPointerCancel={() => setPressedKey(null)}
                onPointerLeave={() => setPressedKey(null)}
                onClick={handleDelete}
                animate={{ scale: isPressed ? 0.91 : 1 }}
                transition={{ type: 'spring', stiffness: 600, damping: 32 }}
                aria-label="Удалить последнюю цифру"
                className="flex h-[64px] w-[64px] items-center justify-center rounded-full text-[#F3EFE6]/70 transition-colors active:text-[#F3EFE6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C] sm:h-[72px] sm:w-[72px]"
              >
                <Delete className="h-6 w-6" strokeWidth={1.5} />
              </HapticButton>
            );
          }

          return (
            <HapticButton
              key={key}
              haptic={digits.length < 3 ? 'light' : 'none'}
              onPointerDown={() => {
                setPressedKey(key);
                audioManager.primeOnUserGesture();
                if (digitsRef.current.length < 3) audioManager.playSfx('tap');
              }}
              onPointerUp={() => setPressedKey(null)}
              onPointerCancel={() => setPressedKey(null)}
              onPointerLeave={() => setPressedKey(null)}
              onClick={() => handleDigit(key)}
              animate={{ scale: isPressed ? 0.92 : 1 }}
              transition={{ type: 'spring', stiffness: 620, damping: 34 }}
              aria-label={`Цифра ${key}`}
              className="liquid-glass tabular-nums relative flex h-[64px] w-[64px] select-none items-center justify-center overflow-hidden rounded-full text-[26px] font-light text-[#F3EFE6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C] sm:h-[72px] sm:w-[72px] sm:text-[28px]"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-full bg-[#F3EFE6]/[0.16] transition-opacity duration-100 ${
                  isPressed ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <span className="relative z-10">{key}</span>
            </HapticButton>
          );
        })}
      </div>
    </motion.div>
  );
}
