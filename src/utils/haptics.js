/**
 * Кроссбраузерная тактильная вибрация:
 * - iOS 18..26.5+ Safari: реальный прозрачный <input type="checkbox" switch> внутри HapticButton
 *   (срабатывает от прямого касания пальца даже после патча Apple в iOS 26.5) + фолбэк label.click() для iOS 18..26.4.
 * - Android Chrome / стандартный Vibration API: импульсы 28–70мс для уверенного запуска ERM/LRA-мотора.
 * - Telegram Mini App: Telegram.WebApp.HapticFeedback (когда запущено через бота).
 * - Психоакустический саб-импульс Web Audio для браузеров/WebView, где вибромотор заблокирован.
 */
import { audioManager } from './audioManager.js';

let iosSwitchLabel = null;
let cachedIosSwitchSupport = null;
let lastLightAt = 0;
let lastScratchAt = 0;

/**
 * Определяет iPhone/iPad WebKit с поддержкой нативного <input type="checkbox" switch>.
 */
export function isIosNativeSwitchSupported() {
  if (cachedIosSwitchSupport !== null) return cachedIosSwitchSupport;
  if (typeof document === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  try {
    const input = document.createElement('input');
    const hasSwitch = 'switch' in input;
    const isTouch = navigator.maxTouchPoints > 0;
    cachedIosSwitchSupport = hasSwitch && isTouch;
  } catch {
    cachedIosSwitchSupport = false;
  }
  return cachedIosSwitchSupport;
}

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
 * Лёгкий тактильный щелчок (45мс на Android — уверенно чувствуется на любом вибромоторе).
 */
export function triggerLightHaptic(skipIosFallback = false) {
  const now = performance.now();
  if (now - lastLightAt < 18) return;
  lastLightAt = now;

  const tg = getTelegramHaptics();
  if (tg?.impactOccurred) {
    try {
      tg.impactOccurred('light');
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid(45);
  if (!vibrated && !skipIosFallback) {
    pulseIosTaptic();
  }
  audioManager.playTactilePulse('light');
}

/**
 * Средний акцентный отклик (65мс на Android).
 */
export function triggerMediumHaptic(skipIosFallback = false) {
  const tg = getTelegramHaptics();
  if (tg?.impactOccurred) {
    try {
      tg.impactOccurred('medium');
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid(65);
  if (!vibrated && !skipIosFallback) {
    pulseIosTaptic();
  }
  audioManager.playTactilePulse('medium');
}

/**
 * Отклик ошибки (неверный ПИН-код).
 */
export function triggerErrorHaptic(skipIosFallback = false) {
  const tg = getTelegramHaptics();
  if (tg?.notificationOccurred) {
    try {
      tg.notificationOccurred('error');
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid([65, 50, 65, 50, 65]);
  if (!vibrated && !skipIosFallback) {
    pulseIosTaptic();
  }
  audioManager.playTactilePulse('medium');
}

/**
 * Приятный двойной импульс подтверждения (правильный ПИН, раскрытие купона).
 */
export function triggerSuccessHaptic(skipIosFallback = false) {
  const tg = getTelegramHaptics();
  if (tg?.notificationOccurred) {
    try {
      tg.notificationOccurred('success');
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid([50, 55, 70]);
  if (!vibrated && !skipIosFallback) {
    pulseIosTaptic();
  }
  audioManager.playTactilePulse('medium');
}

/**
 * Троттленный тактильный отклик каждые ~75мс при стирании скретч-карточки (28мс на Android).
 */
export function triggerScratchHaptic() {
  const now = performance.now();
  if (now - lastScratchAt < 75) return;
  lastScratchAt = now;

  const tg = getTelegramHaptics();
  if (tg?.selectionChanged) {
    try {
      tg.selectionChanged();
    } catch {
      // игнорируем
    }
  }

  const vibrated = vibrateAndroid(28);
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
