import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { BENTO_STATS, QUOTE } from '../data.js';

function formatRuNumber(n) {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
}

function AnimatedStatValue({ item }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(
    item.kind === 'static' ? item.display : prefersReduced ? formatRuNumber(item.value) : '0'
  );

  useEffect(() => {
    if (item.kind !== 'number' || !inView) return;
    if (prefersReduced) {
      setDisplay(formatRuNumber(item.value));
      return;
    }

    const duration = item.value >= 500000 ? 1800 : 1400;
    const start = performance.now();
    let rafId = null;

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutExpo
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setDisplay(formatRuNumber(item.value * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [inView, item, prefersReduced]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
      {item.suffix || ''}
    </span>
  );
}

export default function BentoStats() {
  return (
    <section className="relative px-4 pt-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.65, ease: [0.32, 0.72, 0, 1] }}
        className="mb-6 flex items-baseline justify-between"
      >
        <h2 className="font-serif text-[30px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
          Наш год в цифрах
        </h2>
        <span className="text-[12px] tracking-[0.1em] text-[#8C877E]">365 дней</span>
      </motion.div>

      <div className="grid grid-cols-2 gap-3">
        {BENTO_STATS.map((item, idx) => {
          const isWide = item.span === 2;
          return (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.65,
                delay: idx * 0.05,
                ease: [0.32, 0.72, 0, 1],
              }}
              className={`${
                item.accent ? 'liquid-glass-accent' : 'liquid-glass'
              } ${isWide ? 'col-span-2 px-5 py-6' : 'col-span-1 px-4 py-5'} rounded-[22px]`}
            >
              <div
                className={`${
                  isWide ? 'text-[38px] leading-[1.02]' : 'text-[28px] leading-[1.08]'
                } font-medium tracking-[-0.025em] text-[#F3EFE6]`}
              >
                <AnimatedStatValue item={item} />
              </div>
              <p className="mt-2 text-[13px] leading-[1.4] text-[#8C877E]">{item.label}</p>
            </motion.article>
          );
        })}
      </div>

      {/* Типографическая пауза — цитата из трека MAYOT */}
      <motion.blockquote
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.9, ease: [0.32, 0.72, 0, 1] }}
        className="my-24 px-2 text-center"
      >
        <p className="font-serif text-[25px] font-light italic leading-[1.36] tracking-[-0.01em] text-[#F3EFE6]/95">
          {QUOTE.lines[0]}
          <br />
          {QUOTE.lines[1]}
        </p>
        <footer className="mt-5 text-[12px] tracking-[0.14em] uppercase text-[#8C877E]">
          {QUOTE.author}
        </footer>
      </motion.blockquote>
    </section>
  );
}
