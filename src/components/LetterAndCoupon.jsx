import { motion } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { DYNAMIC_ISLAND, FINAL_VOICE_MESSAGE, FOOTER, LETTER, VOICE_MESSAGE } from '../data.js';
import { audioManager } from '../utils/audioManager.js';
import { useEasterEgg } from '../utils/easterEggContext.js';
import { triggerLightHaptic } from '../utils/haptics.js';
import { OutlineHeart, SectionDivider, Watermark26 } from './Accents.jsx';
import HapticButton from './HapticButton.jsx';
import VoiceMessagePlayer from './VoiceMessagePlayer.jsx';
import OpenWhenSection from './OpenWhenSection.jsx';
import ScratchCoupon from './ScratchCoupon.jsx';

function renderFormattedText(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#F3EFE6]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export default function LetterAndCoupon() {
  const triggerEasterEgg = useEasterEgg();

  const handleScrollTop = () => {
    triggerLightHaptic();
    audioManager.playSfx('tap');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section className="relative overflow-hidden px-4 pb-[max(4rem,env(safe-area-inset-bottom))] pt-16">
      <SectionDivider mode="26" />

      {/* Выразительная карточка письма из матового Liquid Glass */}
      <motion.article
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.85, ease: [0.32, 0.72, 0, 1] }}
        className="relative mt-10 overflow-hidden rounded-[28px] px-6 py-8"
        style={{
          background:
            'radial-gradient(120% 90% at 50% 0%, rgba(184, 92, 92, 0.13) 0%, rgba(30, 30, 35, 0.9) 38%, rgba(20, 20, 24, 0.95) 100%)',
          border: '1px solid rgba(243, 239, 230, 0.13)',
          boxShadow:
            'inset 0 1px 0 rgba(243, 239, 230, 0.11), 0 16px 44px rgba(0, 0, 0, 0.45), 0 0 36px rgba(184, 92, 92, 0.06)',
        }}
      >
        {/* Деликатный водяной знак «26» в углу карточки */}
        <Watermark26 className="absolute -right-2 -top-4 text-[128px] text-[#F3EFE6]/[0.05]" />

        <div className="relative z-10 mb-6 flex items-center justify-between border-b border-[#F3EFE6]/10 pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">От меня</p>
            <h2 className="mt-1 font-serif text-[32px] font-light leading-none tracking-[-0.015em] text-[#F3EFE6]">
              {LETTER.heading}
            </h2>
          </div>
          <OutlineHeart className="h-5 w-5 text-[#B85C5C]/80" />
        </div>

        {/* Точный текст письма по абзацам с выделениями <strong> */}
        <div className="relative z-10 space-y-5">
          {LETTER.paragraphs.map((paragraph, idx) => (
            <motion.p
              key={idx}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.65,
                delay: idx === 0 ? 0 : 0.04,
                ease: [0.32, 0.72, 0, 1],
              }}
              className="text-[15.5px] font-light leading-[1.74] text-[#F3EFE6]/85"
            >
              {renderFormattedText(paragraph)}
            </motion.p>
          ))}
        </div>

        <div className="relative z-10 mt-6 flex items-center justify-between pt-2">
          <HapticButton
            haptic="none"
            onClick={() => triggerEasterEgg?.()}
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 520, damping: 28 }}
            aria-label={DYNAMIC_ISLAND.triggerAriaLabel}
            className="-ml-2 cursor-pointer rounded-full px-2.5 py-1 font-serif text-[13px] italic tracking-[0.2em] text-[#8C877E]/75 transition-colors hover:text-[#F3EFE6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C]"
          >
            · 26 ·
          </HapticButton>
          <span className="text-[13px] tracking-[0.04em] text-[#8C877E]">{LETTER.ps}</span>
        </div>

        {/* Первое голосовое сообщение сразу под подписью письма */}
        <VoiceMessagePlayer voice={VOICE_MESSAGE} variant="embedded" />
      </motion.article>

      {/* Секция «Открой, когда…» (4 iOS-шторки) */}
      <OpenWhenSection />

      {/* Секретный скретч-купон */}
      <ScratchCoupon />

      {/* Второе голосовое сообщение в самом конце сайта («я тебя люблю») */}
      <VoiceMessagePlayer voice={FINAL_VOICE_MESSAGE} variant="standalone" />

      {/* Тёплая финальная подпись + кнопка «Наверх ↑» */}
      <footer className="mt-16 flex flex-col items-center text-center">
        <HapticButton
          haptic="none"
          onClick={() => triggerEasterEgg?.()}
          whileTap={{ scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 520, damping: 28 }}
          aria-label={DYNAMIC_ISLAND.triggerAriaLabel}
          className="-m-2.5 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[#B85C5C]/80 transition-colors hover:text-[#B85C5C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C]"
        >
          <OutlineHeart className="h-4 w-4" />
        </HapticButton>
        <p className="mt-3.5 font-serif text-[20px] font-light italic leading-[1.35] text-[#F3EFE6]/85">
          {FOOTER.text}
        </p>

        <HapticButton
          haptic="none"
          onClick={handleScrollTop}
          whileTap={{ scale: 0.95 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          className="liquid-glass-subtle mt-7 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-[12px] uppercase tracking-[0.16em] text-[#F3EFE6]/80 transition-colors hover:text-[#F3EFE6]"
        >
          <span>{FOOTER.backToTop}</span>
          <ArrowUp className="h-3.5 w-3.5 text-[#B85C5C]" strokeWidth={1.7} />
        </HapticButton>
      </footer>
    </section>
  );
}
