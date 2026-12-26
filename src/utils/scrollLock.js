/**
 * Безопасная блокировка прокрутки body с подсчётом ссылок,
 * чтобы вложенные модалки (Lightbox / iOS BottomSheet) никогда не оставляли
 * document.body.style.overflow = 'hidden' после закрытия.
 */
let lockCount = 0;

export function lockBodyScroll() {
  if (typeof document === 'undefined' || !document.body) {
    return () => {};
  }

  let released = false;
  lockCount += 1;
  if (lockCount === 1) {
    document.body.style.overflow = 'hidden';
  }

  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0 && document.body) {
      document.body.style.overflow = '';
    }
  };
}
