import { forwardRef, useCallback, useRef } from 'react';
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
    onPointerDown,
    onPointerMove,
    onPointerCancel,
    ...rest
  },
  ref
) {
  const useIosSwitch = isIosNativeSwitchSupported();
  const safeClassName = POSITION_RE.test(className) ? className : `relative ${className}`;
  const pointerStartRef = useRef(null);
  const didDragRef = useRef(false);

  const setSwitchAttr = useCallback((el) => {
    if (el && !el.hasAttribute('switch')) {
      el.setAttribute('switch', '');
    }
  }, []);

  if (useIosSwitch) {
    const handlePointerDown = (e) => {
      pointerStartRef.current = { x: e.clientX, y: e.clientY };
      didDragRef.current = false;
      onPointerDown?.(e);
    };

    const handlePointerMove = (e) => {
      const start = pointerStartRef.current;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
        didDragRef.current = true;
      }
      onPointerMove?.(e);
    };

    const handlePointerCancel = (e) => {
      pointerStartRef.current = null;
      onPointerCancel?.(e);
    };

    const handleSwitchChange = (e) => {
      e.stopPropagation();
      pointerStartRef.current = null;
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }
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
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerCancel={handlePointerCancel}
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
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerCancel={onPointerCancel}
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
