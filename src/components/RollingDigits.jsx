import { AnimatePresence, motion } from 'framer-motion';

const DIGIT_RE = /^[0-9]$/;

const SLOT_MASK_STYLE = {
  WebkitMaskImage:
    'linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)',
  maskImage:
    'linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)',
};

const ROLL_SPRING = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.65,
};

export default function RollingDigits({
  value,
  direction = 'down',
  prefersReduced = false,
  className = '',
}) {
  const text = String(value ?? '');

  if (prefersReduced) {
    return (
      <span className={`inline-flex items-baseline tabular-nums ${className}`}>
        {text}
      </span>
    );
  }

  const chars = Array.from(text);
  const enterY = direction === 'up' ? '65%' : '-65%';
  const exitY = direction === 'up' ? '-65%' : '65%';

  // Count digit index from right-to-left for subtle right-to-left cascade on multi-digit rolls
  let digitsFromRight = 0;
  const digitRightIndices = new Array(chars.length).fill(-1);
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    if (DIGIT_RE.test(chars[i])) {
      digitRightIndices[i] = digitsFromRight;
      digitsFromRight += 1;
    }
  }

  return (
    <span
      aria-label={text}
      className={`inline-flex items-center justify-center tabular-nums ${className}`}
    >
      {chars.map((char, idx) => {
        const rightSlot = chars.length - 1 - idx;

        if (!DIGIT_RE.test(char)) {
          return (
            <span
              key={`sep-${rightSlot}`}
              aria-hidden="true"
              className="inline-flex h-[1.2em] items-center justify-center"
            >
              {char}
            </span>
          );
        }

        const digitOrder = digitRightIndices[idx];
        const delay = Math.min(digitOrder * 0.025, 0.075);

        return (
          <span
            key={`digit-${rightSlot}`}
            aria-hidden="true"
            style={SLOT_MASK_STYLE}
            className="relative inline-flex h-[1.2em] w-[0.64em] min-w-[1ch] items-center justify-center overflow-hidden tabular-nums"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={char}
                initial={{ y: enterY, opacity: 0, scale: 0.88 }}
                animate={{ y: '0%', opacity: 1, scale: 1 }}
                exit={{ y: exitY, opacity: 0, scale: 0.88 }}
                transition={{ ...ROLL_SPRING, delay }}
                className="inline-flex items-center justify-center will-change-transform"
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}
