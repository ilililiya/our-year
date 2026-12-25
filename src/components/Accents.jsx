/**
 * Минималистичные декоративные акценты сайта:
 * тонкие контурные SVG-сердечки, разделители «· 26 ·» и фоновые водяные знаки «26».
 */

export function OutlineHeart({ className = 'h-3.5 w-3.5 text-[#B85C5C]' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 20.2C12 20.2 4.2 15.1 4.2 9.4C4.2 6.8 6.2 4.8 8.7 4.8C10.2 4.8 11.4 5.6 12 6.8C12.6 5.6 13.8 4.8 15.3 4.8C17.8 4.8 19.8 6.8 19.8 9.4C19.8 15.1 12 20.2 12 20.2Z" />
    </svg>
  );
}

export function SectionDivider({ mode = 'heart', hint = '' }) {
  return (
    <div className="flex flex-col items-center py-4" aria-hidden={!hint}>
      <div className="flex w-full max-w-[220px] items-center gap-3">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#F3EFE6]/15" />
        {mode === '26' ? (
          <span className="font-serif text-[13px] italic tracking-[0.22em] text-[#8C877E]/80">
            · 26 ·
          </span>
        ) : (
          <OutlineHeart className="h-3.5 w-3.5 text-[#B85C5C]/75" />
        )}
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#F3EFE6]/15" />
      </div>
      {hint && (
        <p className="mt-3 text-[11px] uppercase tracking-[0.2em] text-[#8C877E]/75">{hint}</p>
      )}
    </div>
  );
}

export function Watermark26({ className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none select-none font-serif italic font-light leading-none text-[#F3EFE6]/[0.048] ${className}`}
    >
      26
    </span>
  );
}
