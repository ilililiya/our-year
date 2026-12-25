import { motion } from 'framer-motion';
import { LETTER_PARAGRAPHS } from '../data.js';
import ScratchCoupon from './ScratchCoupon.jsx';

export default function LetterAndCoupon() {
  return (
    <section className="px-5 pb-[max(4rem,env(safe-area-inset-bottom))] pt-28">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
        className="mb-10"
      >
        <p className="text-[12px] uppercase tracking-[0.2em] text-[#8C877E]">От меня</p>
        <h2 className="mt-1 font-serif text-[34px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
          Тебе
        </h2>
      </motion.div>

      {/* Чистый типографический блок без рамок и декора */}
      <div className="space-y-6">
        {LETTER_PARAGRAPHS.map((paragraph, idx) => (
          <motion.p
            key={idx}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: 0.75,
              delay: idx === 0 ? 0 : 0.04,
              ease: [0.32, 0.72, 0, 1],
            }}
            className="text-[16px] font-light leading-[1.72] text-[#F3EFE6]/90"
          >
            {paragraph}
          </motion.p>
        ))}
      </div>

      {/* Секретный скретч-купон */}
      <ScratchCoupon />

      {/* Тихая финальная дата */}
      <p className="mt-14 text-center text-[11px] uppercase tracking-[0.22em] text-[#8C877E]/70">
        26.12.2025 — 26.12.2026
      </p>
    </section>
  );
}
