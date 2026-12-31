import { forwardRef, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  isIosNativeSwitchSupported,
  triggerLightHaptic,
  triggerMediumHaptic,
} from '../utils/haptics.js';

const POSITION_RE = /\b(relative|absolute|fixed|sticky)\b/;
const DRAG_CANCEL_PX = 8;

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
 * - На iOS 18..26.5+ Safari рендерит <motion.label> с компактным 1×1px <input type="checkbox" switch>
 *   (pointerEvents: 'none'), чтобы вертикальный скролл пальцем над карточками/кнопками работал 100% нативно,
 *   а чистый тап по <label> по-прежнему нативно переключал switch и запускал Taptic Engine.
 * - На Android и десктопе рендерит стандартную <motion.button type="button"> и синхронно вызывает navigator.vibrate().
 */
const HapticButton = forwardRef(function HapticButton(
  {
    children,
    onClick,
    disabled = false,
    className = '',
    style,
    haptic = 'light',
    role,
    onKeyDown,
    onPointerDown,
    onPointerMove,
    onPointerCancel,
    onTouchStart,
    onTouchMove,
    onTouchCancel,
    ...rest
  },
  ref
) {
  const useIosSwitch = isIosNativeSwitchSupported();
  const safeClassName = POSITION_RE.test(className) ? className : `relative ${className}`;
  const mergedStyle = { touchAction: 'pan-y', ...style };
  const gestureStartRef = useRef(null);
  const didDragRef = useRef(false);

  const setSwitchAttr = useCallback((el) => {
    if (el && !el.hasAttribute('switch')) {
      el.setAttribute('switch', '');
    }
  }, []);

  const recordStart = (x, y) => {
    gestureStartRef.current = { x, y };
    didDragRef.current = false;
  };

  const checkDrag = (x, y) => {
    const start = gestureStartRef.current;
    if (start && Math.hypot(x - start.x, y - start.y) > DRAG_CANCEL_PX) {
      didDragRef.current = true;
    }
  };

  const handlePointerDown = (e) => {
    recordStart(e.clientX, e.clientY);
    onPointerDown?.(e);
  };

  const handlePointerMove = (e) => {
    checkDrag(e.clientX, e.clientY);
    onPointerMove?.(e);
  };

  const handlePointerCancel = (e) => {
    gestureStartRef.current = null;
    onPointerCancel?.(e);
  };

  const handleTouchStart = (e) => {
    const t = e.touches?.[0];
    if (t) recordStart(t.clientX, t.clientY);
    onTouchStart?.(e);
  };

  const handleTouchMove = (e) => {
    const t = e.touches?.[0];
    if (t) checkDrag(t.clientX, t.clientY);
    onTouchMove?.(e);
  };

  const handleTouchCancel = (e) => {
    gestureStartRef.current = null;
    onTouchCancel?.(e);
  };

  if (useIosSwitch) {
    const handleSwitchChange = (e) => {
      e.stopPropagation();
      gestureStartRef.current = null;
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
        style={mergedStyle}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerCancel={handlePointerCancel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchCancel={handleTouchCancel}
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
              top: 0,
              left: 0,
              width: '1px',
              height: '1px',
              opacity: 0,
              margin: 0,
              padding: 0,
              border: 0,
              overflow: 'hidden',
              pointerEvents: 'none',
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
      style={mergedStyle}
      onKeyDown={onKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerCancel={handlePointerCancel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchCancel={handleTouchCancel}
      onClick={(e) => {
        gestureStartRef.current = null;
        if (didDragRef.current) {
          didDragRef.current = false;
          return;
        }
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
