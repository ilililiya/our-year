import { forwardRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  isIosNativeSwitchSupported,
  triggerLightHaptic,
  triggerMediumHaptic,
} from '../utils/haptics.js';

const POSITION_RE = /\b(relative|absolute|fixed|sticky)\b/;

function fireHaptic(kind, skipIosFallback) {
  if (kind === 'none') return;
  if (kind === 'medium') {
    triggerMediumHaptic(skipIosFallback);
  } else {
    triggerLightHaptic(skipIosFallback);
  }
}

/**
 * Универсальная тактильная кнопка:
 * - На iOS 18..26.5+ Safari рендерит <motion.label> с нативным прозрачным <input type="checkbox" switch>
 *   поверх хитбокса, чтобы физическое касание пальца напрямую запускало Taptic Engine (даже после патча iOS 26.5).
 * - На Android и десктопе рендерит стандартную <motion.button type="button"> и синхронно вызывает navigator.vibrate().
 */
const HapticButton = forwardRef(function HapticButton(
  {
    children,
    onClick,
    disabled = false,
    className = '',
    haptic = 'light',
    role,
    onKeyDown,
    ...rest
  },
  ref
) {
  const useIosSwitch = isIosNativeSwitchSupported();
  const safeClassName = POSITION_RE.test(className) ? className : `relative ${className}`;

  const setSwitchAttr = useCallback((el) => {
    if (el && !el.hasAttribute('switch')) {
      el.setAttribute('switch', '');
    }
  }, []);

  if (useIosSwitch) {
    const handleSwitchChange = (e) => {
      e.stopPropagation();
      if (disabled) return;
      fireHaptic(haptic, true);
      onClick?.(e);
    };

    const handleKeyDown = (e) => {
      onKeyDown?.(e);
      if (disabled) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fireHaptic(haptic, true);
        onClick?.(e);
      }
    };

    return (
      <motion.label
        ref={ref}
        role={role || 'button'}
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        onKeyDown={handleKeyDown}
        className={`${safeClassName} ${disabled ? 'pointer-events-none opacity-30' : ''}`}
        {...rest}
      >
        {!disabled && (
          <input
            type="checkbox"
            ref={setSwitchAttr}
            tabIndex={-1}
            aria-hidden="true"
            onChange={handleSwitchChange}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0,
              margin: 0,
              padding: 0,
              zIndex: 30,
              cursor: 'pointer',
            }}
          />
        )}
        {children}
      </motion.label>
    );
  }

  return (
    <motion.button
      ref={ref}
      type="button"
      role={role}
      disabled={disabled}
      onKeyDown={onKeyDown}
      onClick={(e) => {
        if (disabled) return;
        fireHaptic(haptic, false);
        onClick?.(e);
      }}
      className={safeClassName}
      {...rest}
    >
      {children}
    </motion.button>
  );
});

export default HapticButton;
