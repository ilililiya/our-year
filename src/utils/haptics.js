/**
 * Кроссбраузерная тактильная вибрация:
 * - Android / Chrome: navigator.vibrate(...)
 * - iOS Safari 17.4+: скрытый <label><input type="checkbox" switch /></label>,
 *   клик по которому внутри touch/pointer-обработчика запускает Taptic Engine.
 */

let iosSwitchLabel = null;
let lastScratchHapticAt = 0;

function ensureIosHapticSwitch() {
  if (typeof document === 'undefined') return null;
  if (iosSwitchLabel && document.body.contains(iosSwitchLabel)) {
    return iosSwitchLabel;
  }

  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.tabIndex = -1;
  Object.assign(label.style, {
    position: 'fixed',
    left: '-9999px',
    top: '-9999px',
    width: '1px',
    height: '1px',
    opacity: '0',
    pointerEvents: 'none',
    overflow: 'hidden',
  });

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  label.appendChild(input);
  document.body.appendChild(label);

  iosSwitchLabel = label;
  return label;
}

function pulseIosTaptic() {
  try {
    const label = ensureIosHapticSwitch();
    label?.click();
  } catch {
    // Безопасно игнорируем
  }
}

/**
 * Лёгкий хаптик-отклик при стирании скретч-карточки (троттлинг ~55мс).
 */
export function triggerScratchHaptic() {
  const now = performance.now();
  if (now - lastScratchHapticAt < 55) return;
  lastScratchHapticAt = now;

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(8);
      return;
    } catch {
      // Fallback ниже
    }
  }

  pulseIosTaptic();
}

/**
 * Двойной приятный хаптик-импульс при полном открытии скретч-купона.
 */
export function triggerRevealHaptic() {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([15, 40, 25]);
      return;
    } catch {
      // Fallback ниже
    }
  }

  pulseIosTaptic();
  setTimeout(() => {
    pulseIosTaptic();
  }, 75);
}
