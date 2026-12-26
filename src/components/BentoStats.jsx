import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { BENTO_STATS, QUOTE, RINK_BRIDGE } from '../data.js';
import { triggerLightHaptic } from '../utils/haptics.js';
import { OutlineHeart, SectionDivider, Watermark26 } from './Accents.jsx';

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
    <section className="relative overflow-hidden px-4 pt-10">
      {/* Деликатный фоновый водяной знак «26» */}
      <Watermark26 className="absolute -right-4 top-2 text-[148px]" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 mb-6 flex items-baseline justify-between"
      >
        <div className="flex items-center gap-2.5">
          <h2 className="font-serif text-[30px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
            Наш год в цифрах
          </h2>
          <OutlineHeart className="h-3.5 w-3.5 text-[#B85C5C]/75" />
        </div>
        <span className="text-[12px] tracking-[0.1em] text-[#8C877E]">365 дней</span>
      </motion.div>

      <div className="relative z-10 grid grid-cols-2 gap-3">
        {BENTO_STATS.map((item, idx) => {
          const isWide = item.span === 2;
          return (
            <motion.article
              key={item.id}
              onClick={() => triggerLightHaptic()}
              initial={{ opacity: 0, y: 18, scale: 0.985 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              whileTap={{ scale: 0.98 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.62,
                delay: idx * 0.045,
                ease: [0.22, 1, 0.36, 1],
              }}
              className={`${
                item.accent ? 'liquid-glass-accent' : 'liquid-glass'
              } ${isWide ? 'col-span-2 px-5 py-6' : 'col-span-1 px-4 py-5'} cursor-pointer rounded-[22px]`}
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
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="mb-14 mt-20 px-2 text-center"
      >
        <p className="font-serif text-[25px] font-light italic leading-[1.36] tracking-[-0.01em] text-[#F3EFE6]/95">
          {QUOTE.lines[0]}
          <br />
          {QUOTE.lines[1]}
        </p>
        <footer className="mt-5 text-[12px] uppercase tracking-[0.14em] text-[#8C877E]">
          {QUOTE.author}
        </footer>
      </motion.blockquote>

      <SectionDivider mode="26" />

      {/* Атмосферная строчка-мостик перед началом Архива */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.88, ease: [0.22, 1, 0.36, 1] }}
        className="px-4 py-16 text-center"
      >
        <p className="font-serif text-[27px] font-light italic leading-[1.32] tracking-[-0.01em] text-[#F3EFE6]/[0.92]">
          «{RINK_BRIDGE}»
        </p>
        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]/75">
          <OutlineHeart className="h-3 w-3 text-[#B85C5C]/70" />
          <span>Листай дальше</span>
          <ArrowDown className="h-3 w-3 text-[#B85C5C]/80" strokeWidth={1.6} />
        </div>
      </motion.div>
    </section>
  );
}
