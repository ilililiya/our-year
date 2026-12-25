/**
 * Кроссбраузерная тактильная вибрация:
 * - Android / Chrome: navigator.vibrate(...)
 * - iOS Safari 17.4+/18: заранее смонтированный в viewport живой <label><input type="checkbox" switch /></label>,
 *   синхронный .click() по которому внутри обработчика тапа запускает реальный Taptic Engine.
 */

let iosSwitchLabel = null;
let lastLightAt = 0;
let lastScratchAt = 0;

export function initHaptics() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (iosSwitchLabel && document.body.contains(iosSwitchLabel)) {
    return iosSwitchLabel;
  }

  let existing = document.getElementById('ios-taptic-switch-label');
  if (existing) {
    iosSwitchLabel = existing;
    return existing;
  }

  const label = document.createElement('label');
  label.id = 'ios-taptic-switch-label';
  label.htmlFor = 'ios-taptic-switch';
  label.setAttribute('aria-hidden', 'true');
  label.tabIndex = -1;
  // Важно для WebKit: элемент должен быть ВНУТРИ viewport и иметь ненулевой layout/opacity,
  // иначе iOS Safari не запускает Taptic Engine при программном click().
  Object.assign(label.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '2px',
    height: '2px',
    opacity: '0.001',
    overflow: 'hidden',
    zIndex: '-1',
    pointerEvents: 'auto',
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
  });

  label.appendChild(input);
  document.body.appendChild(label);
  iosSwitchLabel = label;
  return label;
}

function pulseIosTaptic() {
  try {
    const label = initHaptics();
    label?.click();
  } catch {
    // Безопасно игнорируем
  }
}

function vibrate(pattern) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Лёгкий тактильный щелчок (цифры ПИН-кода, табы, кнопки, свайп карточки, кнопка звука).
 */
export function triggerLightHaptic() {
  const now = performance.now();
  if (now - lastLightAt < 30) return;
  lastLightAt = now;

  if (!vibrate(10)) {
    pulseIosTaptic();
  }
}

/**
 * Средний акцентный отклик (пуск/пауза видео и кружочка, переход к следующей главе).
 */
export function triggerMediumHaptic() {
  if (!vibrate(18)) {
    pulseIosTaptic();
  }
}

/**
 * Отклик ошибки (неверный ПИН-код).
 */
export function triggerErrorHaptic() {
  if (!vibrate([24, 40, 24])) {
    pulseIosTaptic();
    setTimeout(() => pulseIosTaptic(), 80);
  }
}

/**
 * Приятный двойной импульс подтверждения (правильный ПИН-код, раскрытие скретч-купона).
 */
export function triggerSuccessHaptic() {
  if (!vibrate([15, 40, 25])) {
    pulseIosTaptic();
    setTimeout(() => pulseIosTaptic(), 75);
  }
}

/**
 * Мягкий троттленный отклик каждые ~55мс при стирании скретч-карточки.
 */
export function triggerScratchHaptic() {
  const now = performance.now();
  if (now - lastScratchAt < 55) return;
  lastScratchAt = now;

  if (!vibrate(8)) {
    pulseIosTaptic();
  }
}

// Совместимость со старым именем
export const triggerRevealHaptic = triggerSuccessHaptic;

// Предварительный монтаж сразу после готовности DOM
if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initHaptics(), { once: true });
  } else {
    initHaptics();
  }
}
