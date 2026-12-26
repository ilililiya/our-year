/**
 * Многоканальная тактильная вибрация для iOS, Android и Telegram In-App Browser:
 * 1. Telegram WebApp HapticFeedback (если сайт открыт внутри Telegram).
 * 2. Android / стандартный Vibration API с достаточной длительностью импульса (16–40мс),
 *    чтобы мотор реально успевал раскрутиться.
 * 3. iOS Safari 17.4+/18: живой видимый для WebKit <label><input type="checkbox" switch /></label>
 *    (не перекрытый z-index: -1), синхронный .click() по которому запускает Taptic Engine.
 * 4. Психоакустический саб-импульс Web Audio в качестве усиления там, где браузер блокирует вибромотор.
 */
import { audioManager } from './audioManager.js';

let iosSwitchLabel = null;
let lastLightAt = 0;
let lastScratchAt = 0;

export function initHaptics() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (iosSwitchLabel && document.body.contains(iosSwitchLabel)) {
    return iosSwitchLabel;
  }

  const existing = document.getElementById('ios-taptic-switch-label');
  if (existing) {
    iosSwitchLabel = existing;
    return existing;
  }

  const label = document.createElement('label');
  label.id = 'ios-taptic-switch-label';
  label.htmlFor = 'ios-taptic-switch';
  label.setAttribute('aria-hidden', 'true');
  label.tabIndex = -1;
  // Невидим для глаза и не перехватывает нажатия, но не скрыт за body и имеет реальную геометрию switch
  Object.assign(label.style, {
    position: 'fixed',
    bottom: '0',
    left: '0',
    width: '32px',
    height: '20px',
    opacity: '0.01',
    pointerEvents: 'none',
    zIndex: '2147483647',
  });

  const input = document.createElement('input');
  input.id = 'ios-taptic-switch';
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  Object.assign(input.style, {
    width: '100%',
    height: '100%',
    margin: '0',
    pointerEvents: 'none',
  });

  label.appendChild(input);
  document.body.appendChild(label);
  iosSwitchLabel = label;
  return label;
}

function getTelegramHaptics() {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp?.HapticFeedback || null;
}

function pulseIosTaptic() {
  try {
    const label = initHaptics();
    label?.click();
  } catch {
    // Безопасно игнорируем
  }
}

function vibrateAndroid(pattern) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      return Boolean(navigator.vibrate(pattern));
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Лёгкий тактильный щелчок (клавиатура ПИН, главы, переключение режима, свайп, карточки, кнопки).
 */
export function triggerLightHaptic() {
  const now = performance.now();
  if (now - lastLightAt < 28) return;
  lastLightAt = now;

  const tg = getTelegramHaptics();
  if (tg?.impactOccurred) {
    try {
      tg.impactOccurred('light');
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid(24);
  if (!vibrated) {
    pulseIosTaptic();
  }
  audioManager.playTactilePulse('light');
}

/**
 * Средний акцентный отклик (пуск/пауза видео, голосового и кружочка, переход к главе).
 */
export function triggerMediumHaptic() {
  const tg = getTelegramHaptics();
  if (tg?.impactOccurred) {
    try {
      tg.impactOccurred('medium');
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid(38);
  if (!vibrated) {
    pulseIosTaptic();
  }
  audioManager.playTactilePulse('medium');
}

/**
 * Отклик ошибки (неверный ПИН-код) — вызывается синхронно в обработчике тапа.
 */
export function triggerErrorHaptic() {
  const tg = getTelegramHaptics();
  if (tg?.notificationOccurred) {
    try {
      tg.notificationOccurred('error');
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid([36, 48, 36, 48, 36]);
  if (!vibrated) {
    pulseIosTaptic();
  }
  audioManager.playTactilePulse('medium');
}

/**
 * Приятный двойной импульс подтверждения (правильный ПИН-код, раскрытие скретч-купона).
 */
export function triggerSuccessHaptic() {
  const tg = getTelegramHaptics();
  if (tg?.notificationOccurred) {
    try {
      tg.notificationOccurred('success');
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid([26, 45, 40]);
  if (!vibrated) {
    pulseIosTaptic();
  }
  audioManager.playTactilePulse('medium');
}

/**
 * Мягкий троттленный отклик каждые ~60мс при стирании скретч-карточки.
 */
export function triggerScratchHaptic() {
  const now = performance.now();
  if (now - lastScratchAt < 60) return;
  lastScratchAt = now;

  const tg = getTelegramHaptics();
  if (tg?.selectionChanged) {
    try {
      tg.selectionChanged();
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid(16);
  if (!vibrated) {
    pulseIosTaptic();
  }
}

export const triggerRevealHaptic = triggerSuccessHaptic;

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initHaptics(), { once: true });
  } else {
    initHaptics();
  }
}
