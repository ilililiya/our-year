import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { audioManager } from '../utils/audioManager.js';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics.js';
import { OutlineHeart } from './Accents.jsx';
import HapticButton from './HapticButton.jsx';

// Кэш предзагруженных URL, чтобы не пересоздавать Image() при свайпах
const PRELOADED_URLS = new Set();
const MAX_PRELOAD_CACHE = 40;

function preloadImageUrl(src) {
  if (!src || PRELOADED_URLS.has(src)) return;
  if (PRELOADED_URLS.size >= MAX_PRELOAD_CACHE) {
    const first = PRELOADED_URLS.values().next().value;
    if (first) PRELOADED_URLS.delete(first);
  }
  PRELOADED_URLS.add(src);
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  img.decode?.().catch(() => {});
}

// Проекция импульса по Apple WWDC "Designing Fluid Interfaces"
function project(velocityPxPerSec, decelerationRate = 0.99) {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const REST_TARGETS = {
  0: { scale: 1, y: 0, rotate: 0, opacity: 1 },
  1: { scale: 0.94, y: 14, rotate: -1.6, opacity: 0.82 },
  2: { scale: 0.885, y: 26, rotate: 2.0, opacity: 0.46 },
};

const SETTLE_SPRING = {
  type: 'spring',
  stiffness: 400,
  damping: 33,
  mass: 0.82,
};

const RETURN_SPRING = {
  type: 'spring',
  stiffness: 380,
  damping: 33,
  mass: 0.82,
};

function StackCard({
  item,
  depth,
  leavingInfo,
  enterFromBack,
  isInitialMount,
  dragProgress,
  isDraggingTopRef,
  dragCancelTick,
  showSwipeHint,
  onCommitSwipe,
  onCancelSwipe,
  onOpenLightbox,
}) {
  const prefersReduced = useReducedMotion();
  const isTop = depth === 0 && !leavingInfo;

  const getInitialValues = () => {
    if (enterFromBack && depth === 0) {
      return {
        x: prefersReduced ? 0 : -340,
        y: prefersReduced ? 0 : 14,
        scale: 1,
        rotate: prefersReduced ? 0 : -11,
        opacity: 0,
      };
    }
    if (!isInitialMount && depth === 0) {
      return {
        x: 0,
        y: prefersReduced ? 0 : 10,
        scale: prefersReduced ? 1 : 0.96,
        rotate: 0,
        opacity: 0,
      };
    }
    if (!isInitialMount && depth >= 2) {
      return {
        x: 0,
        y: prefersReduced ? 26 : 34,
        scale: prefersReduced ? 0.885 : 0.84,
        rotate: prefersReduced ? 0 : 2.6,
        opacity: 0,
      };
    }
    const rest = REST_TARGETS[Math.min(2, Math.max(0, depth))];
    return {
      x: 0,
      y: rest.y,
      scale: rest.scale,
      rotate: prefersReduced ? 0 : rest.rotate,
      opacity: rest.opacity,
    };
  };

  const initialRef = useRef(null);
  if (!initialRef.current) {
    initialRef.current = getInitialValues();
  }

  const x = useMotionValue(initialRef.current.x);
  const y = useMotionValue(initialRef.current.y);
  const cardScale = useMotionValue(initialRef.current.scale);
  const cardRotate = useMotionValue(initialRef.current.rotate);
  const cardOpacity = useMotionValue(initialRef.current.opacity);

  const sheenOpacity = useTransform(x, [-220, 0, 220], [0.16, 0, 0.16]);

  const activeAnimsRef = useRef([]);
  const pointerRef = useRef({
    activeId: null,
    state: 'idle', // 'idle' | 'pending' | 'dragging' | 'scrolling'
    startX: 0,
    startY: 0,
    grabBaseX: 0,
    grabBaseY: 0,
    pivotFactor: 1,
    samples: [],
  });
  const wasDraggedRef = useRef(false);

  // Видео-состояние (120 FPS прогресс через прямую запись transform: scaleX без React-ререндеров)
  const videoRef = useRef(null);
  const progressBarRef = useRef(null);
  const progressFillRef = useRef(null);
  const flashTimerRef = useRef(null);
  const isScrubbingRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [flashIcon, setFlashIcon] = useState(null);

  const stopAllAnims = useCallback(() => {
    activeAnimsRef.current.forEach((ctrl) => {
      try {
        ctrl?.stop?.();
      } catch {
        // безопасно игнорируем
      }
    });
    activeAnimsRef.current = [];
  }, []);

  const setBarScale = useCallback((ratio) => {
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
    }
  }, []);

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      stopAllAnims();
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (vid && !vid.paused) {
        vid.pause();
        audioManager.onVideoStop(vid);
      }
    };
  }, [stopAllAnims]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!isTop && vid && !vid.paused) {
      vid.pause();
    }
  }, [isTop]);

  // Автопауза видео, если пользователь пролистал стопку далеко за пределы экрана
  useEffect(() => {
    const vid = videoRef.current;
    if (!isTop || !vid || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting && !vid.paused) {
          vid.pause();
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(vid);
    return () => observer.disconnect();
  }, [isTop]);

  // 120 FPS обновление шкалы прогресса видео без React-ререндеров
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = null;
    const tick = () => {
      const vid = videoRef.current;
      if (vid && vid.duration && !isScrubbingRef.current) {
        setBarScale(vid.currentTime / vid.duration);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, setBarScale]);

  useMotionValueEvent(dragProgress, 'change', (p) => {
    if (!isDraggingTopRef.current || leavingInfo) return;
    if (depth === 1) {
      stopAllAnims();
      cardScale.set(lerp(REST_TARGETS[1].scale, REST_TARGETS[0].scale, p));
      y.set(lerp(REST_TARGETS[1].y, REST_TARGETS[0].y, p));
      cardRotate.set(prefersReduced ? 0 : lerp(REST_TARGETS[1].rotate, REST_TARGETS[0].rotate, p));
      cardOpacity.set(lerp(REST_TARGETS[1].opacity, REST_TARGETS[0].opacity, p));
    } else if (depth === 2) {
      stopAllAnims();
      cardScale.set(lerp(REST_TARGETS[2].scale, REST_TARGETS[1].scale, p));
      y.set(lerp(REST_TARGETS[2].y, REST_TARGETS[1].y, p));
      cardRotate.set(prefersReduced ? 0 : lerp(REST_TARGETS[2].rotate, REST_TARGETS[1].rotate, p));
      cardOpacity.set(lerp(REST_TARGETS[2].opacity, REST_TARGETS[1].opacity, p));
    }
  });

  const isLeaving = Boolean(leavingInfo);
  const leaveDir = leavingInfo?.dir ?? -1;
  const leaveVx = leavingInfo?.vx ?? 0;
  const leaveVy = leavingInfo?.vy ?? 0;

  useEffect(() => {
    stopAllAnims();

    if (isLeaving) {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      if (prefersReduced) {
        activeAnimsRef.current = [
          animate(cardOpacity, 0, { duration: 0.2, ease: 'easeOut' }),
          animate(cardScale, 0.96, { duration: 0.2, ease: 'easeOut' }),
        ];
        return;
      }

      const targetX = leaveDir * (430 + Math.min(180, Math.abs(leaveVx) * 0.08));
      const targetY = y.get() + 20 + Math.max(-40, Math.min(60, leaveVy * 0.04));
      const targetRot = leaveDir * 15;

      activeAnimsRef.current = [
        animate(x, targetX, {
          type: 'spring',
          stiffness: 260,
          damping: 27,
          mass: 0.82,
          velocity: leaveVx,
        }),
        animate(y, targetY, {
          type: 'spring',
          stiffness: 250,
          damping: 28,
          mass: 0.82,
          velocity: leaveVy * 0.25,
        }),
        animate(cardRotate, targetRot, {
          type: 'spring',
          stiffness: 270,
          damping: 26,
        }),
        animate(cardOpacity, 0, {
          duration: 0.28,
          ease: [0.32, 0.72, 0, 1],
        }),
      ];
      return;
    }

    const clampedDepth = Math.min(2, Math.max(0, depth));
    const target = REST_TARGETS[clampedDepth];
    const springCfg = prefersReduced
      ? { duration: 0.2, ease: 'easeOut' }
      : enterFromBack && depth === 0
        ? RETURN_SPRING
        : SETTLE_SPRING;

    activeAnimsRef.current = [
      animate(x, 0, springCfg),
      animate(y, target.y, springCfg),
      animate(cardScale, target.scale, springCfg),
      animate(cardRotate, prefersReduced ? 0 : target.rotate, springCfg),
      animate(cardOpacity, target.opacity, {
        duration: prefersReduced ? 0.18 : 0.22,
        ease: [0.22, 1, 0.36, 1],
      }),
    ];
  }, [
    depth,
    isLeaving,
    leaveDir,
    leaveVx,
    leaveVy,
    dragCancelTick,
    enterFromBack,
    prefersReduced,
    stopAllAnims,
    x,
    y,
    cardScale,
    cardRotate,
    cardOpacity,
  ]);

  const triggerFlash = (iconName) => {
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashIcon(iconName);
    flashTimerRef.current = setTimeout(() => {
      setFlashIcon(null);
    }, 360);
  };

  const toggleVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    triggerMediumHaptic();
    if (vid.paused) {
      triggerFlash('play');
      audioManager.onVideoPlay(vid);
      vid.play().catch(() => {
        audioManager.onVideoStop(vid);
      });
    } else {
      triggerFlash('pause');
      vid.pause();
    }
  };

  const seekByClientX = (clientX) => {
    const vid = videoRef.current;
    const bar = progressBarRef.current;
    if (!vid || !bar || !vid.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    vid.currentTime = ratio * vid.duration;
    setBarScale(ratio);
  };

  const handleSeekPointerDown = (e) => {
    e.stopPropagation();
    isScrubbingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    triggerLightHaptic();
    seekByClientX(e.clientX);
  };

  const handleSeekPointerMove = (e) => {
    if (!isScrubbingRef.current) return;
    e.stopPropagation();
    seekByClientX(e.clientX);
  };

  const handleSeekPointerUp = (e) => {
    if (!isScrubbingRef.current) return;
    e.stopPropagation();
    isScrubbingRef.current = false;
  };

  const handlePointerDown = (e) => {
    if (!isTop) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    stopAllAnims();
    wasDraggedRef.current = false;

    const rect = e.currentTarget.getBoundingClientRect();
    const relY = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
    const pivotFactor = relY > 0.58 ? 0.55 : 1.0;

    pointerRef.current = {
      activeId: e.pointerId,
      state: 'pending',
      startX: e.clientX,
      startY: e.clientY,
      grabBaseX: x.get(),
      grabBaseY: y.get(),
      pivotFactor,
      samples: [{ x: e.clientX, y: e.clientY, t: performance.now() }],
    };
  };

  const handlePointerMove = (e) => {
    const p = pointerRef.current;
    if (!isTop || p.activeId !== e.pointerId || p.state === 'scrolling' || p.state === 'idle') {
      return;
    }

    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;

    if (p.state === 'pending') {
      // Вертикальный скролл страницы всегда имеет приоритет — не блокируем скролл на Android/iOS!
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx) * 0.85) {
        p.state = 'scrolling';
        return;
      }
      // Горизонтальный свайп включается только при явном горизонтальном движении
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        p.state = 'dragging';
        wasDraggedRef.current = true;
        isDraggingTopRef.current = true;
        try {
          e.currentTarget.setPointerCapture?.(e.pointerId);
        } catch {
          // игнорируем
        }
      } else {
        return;
      }
    }

    const now = performance.now();
    p.samples.push({ x: e.clientX, y: e.clientY, t: now });
    while (p.samples.length > 6 || (p.samples.length > 2 && now - p.samples[0].t > 100)) {
      p.samples.shift();
    }

    const nextX = p.grabBaseX + dx;
    const nextY = p.grabBaseY + dy * 0.22 - Math.min(8, Math.abs(nextX) * 0.025);

    x.set(nextX);
    y.set(nextY);
    if (!prefersReduced) {
      cardRotate.set((nextX / 220) * 13 * p.pivotFactor);
    }
    dragProgress.set(Math.min(1, Math.abs(nextX) / 155));
  };

  const finishGesture = (e, isCancel) => {
    const p = pointerRef.current;
    if (p.activeId !== e.pointerId) return;

    const wasDragging = p.state === 'dragging';
    p.activeId = null;
    p.state = 'idle';

    if (!wasDragging) return;

    let vx = 0;
    let vy = 0;
    if (p.samples.length >= 2) {
      const first = p.samples[0];
      const last = p.samples[p.samples.length - 1];
      const dt = Math.max(12, last.t - first.t) / 1000;
      vx = Math.max(-3200, Math.min(3200, (last.x - first.x) / dt));
      vy = Math.max(-2400, Math.min(2400, (last.y - first.y) / dt));
    }

    const currentX = x.get();
    const projectedX = currentX + project(vx, 0.99) * 0.42;
    const committed =
      !isCancel &&
      (Math.abs(projectedX) > 86 || Math.abs(currentX) > 76 || Math.abs(vx) > 500);

    if (committed) {
      const flyDir = (Math.abs(vx) > 220 ? vx : currentX) < 0 ? -1 : 1;
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      onCommitSwipe(item.id, flyDir, vx, vy);
    } else {
      onCancelSwipe();
      stopAllAnims();
      const cancelSpring = prefersReduced
        ? { duration: 0.18, ease: 'easeOut' }
        : { type: 'spring', stiffness: 440, damping: 33, velocity: vx };
      activeAnimsRef.current = [
        animate(x, 0, cancelSpring),
        animate(
          y,
          0,
          prefersReduced
            ? { duration: 0.18, ease: 'easeOut' }
            : { type: 'spring', stiffness: 440, damping: 33, velocity: vy * 0.25 }
        ),
        animate(
          cardRotate,
          0,
          prefersReduced
            ? { duration: 0.18, ease: 'easeOut' }
            : { type: 'spring', stiffness: 440, damping: 33 }
        ),
      ];
    }
  };

  const handleClick = () => {
    if (!isTop) return;
    if (wasDraggedRef.current) {
      wasDraggedRef.current = false;
      return;
    }
    if (item.type === 'video') {
      toggleVideo();
      return;
    }
    triggerLightHaptic();
    onOpenLightbox();
  };

  const zIndex = isLeaving ? 40 + (leavingInfo.seq % 100) : depth === 0 ? 30 : depth === 1 ? 20 : 10;

  return (
    <motion.div
      style={{
        x,
        y,
        scale: cardScale,
        rotate: cardRotate,
        opacity: cardOpacity,
        zIndex,
        touchAction: isTop ? 'pan-y' : 'none',
        pointerEvents: isTop ? 'auto' : 'none',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishGesture(e, false)}
      onPointerCancel={(e) => finishGesture(e, true)}
      onClick={handleClick}
      aria-hidden={!isTop}
      className={`absolute inset-0 overflow-hidden rounded-[24px] border bg-[#141416] will-change-transform ${
        isTop
          ? 'cursor-grab border-[#F3EFE6]/12 shadow-[0_20px_48px_rgba(0,0,0,0.6)] active:cursor-grabbing'
          : depth === 1
            ? 'border-[#F3EFE6]/10 shadow-[0_16px_38px_rgba(0,0,0,0.5)]'
            : 'border-[#F3EFE6]/8 shadow-[0_12px_30px_rgba(0,0,0,0.42)]'
      }`}
    >
      {item.type === 'video' ? (
        <div className="relative h-full w-full bg-[#0B0B0C]">
          <img
            src={item.poster}
            alt={item.caption || 'Видео из главы'}
            draggable="false"
            decoding="async"
            className="h-full w-full select-none object-cover"
          />

          {isTop && (
            <video
              ref={videoRef}
              src={item.src}
              poster={item.poster}
              playsInline
              preload="metadata"
              onLoadedData={() => setVideoReady(true)}
              onPlay={(e) => {
                setVideoReady(true);
                setIsPlaying(true);
                audioManager.onVideoPlay(e.currentTarget);
              }}
              onPause={(e) => {
                setIsPlaying(false);
                audioManager.onVideoStop(e.currentTarget);
              }}
              onEnded={(e) => {
                setIsPlaying(false);
                setBarScale(0);
                audioManager.onVideoStop(e.currentTarget);
              }}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
                videoReady || isPlaying ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}

          {isTop && (
            <div
              className={`pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B0B0C]/20 transition-opacity duration-200 ${
                isPlaying ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <span className="liquid-glass-float flex h-14 w-14 items-center justify-center rounded-full text-[#F3EFE6]">
                <Play className="ml-0.5 h-6 w-6" strokeWidth={1.6} />
              </span>
            </div>
          )}

          <AnimatePresence>
            {isTop && flashIcon && (
              <motion.div
                key={`${flashIcon}-${Date.now()}`}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 0.92, scale: 1 }}
                exit={{ opacity: 0, scale: 1.08 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <span className="liquid-glass-float flex h-14 w-14 items-center justify-center rounded-full text-[#F3EFE6]">
                  {flashIcon === 'pause' ? (
                    <Pause className="h-5 w-5" strokeWidth={1.6} />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5" strokeWidth={1.6} />
                  )}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {isTop && (
            <div
              ref={progressBarRef}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={handleSeekPointerDown}
              onPointerMove={handleSeekPointerMove}
              onPointerUp={handleSeekPointerUp}
              onPointerCancel={handleSeekPointerUp}
              role="slider"
              aria-label="Прогресс видео"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={0}
              className="absolute inset-x-0 bottom-0 z-20 cursor-pointer px-4 pb-3 pt-6"
              style={{ touchAction: 'none' }}
            >
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#F3EFE6]/25">
                <div
                  ref={progressFillRef}
                  className="h-full w-full origin-left rounded-full bg-[#F3EFE6]"
                  style={{ transform: 'scaleX(0)' }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <img
          src={item.src}
          alt={item.caption || 'Фотография из главы'}
          draggable="false"
          decoding="async"
          loading="eager"
          className="h-full w-full select-none object-cover"
        />
      )}

      {isTop && !prefersReduced && (
        <motion.div
          aria-hidden="true"
          style={{
            opacity: sheenOpacity,
            background:
              'linear-gradient(125deg, rgba(243,239,230,0.45) 0%, rgba(243,239,230,0.06) 42%, transparent 70%)',
          }}
          className="pointer-events-none absolute inset-0"
        />
      )}

      <AnimatePresence>
        {isTop && showSwipeHint && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4"
          >
            <div className="liquid-glass-float inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12px] text-[#F3EFE6]/90">
              <MoveHorizontal className="h-3.5 w-3.5 text-[#B85C5C]" strokeWidth={1.6} />
              <span>Свайпай фото влево или вправо</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[24px] ring-1 ring-inset ring-[#F3EFE6]/10"
      />
    </motion.div>
  );
}

function ChapterCompleteCard({
  chapterNumber,
  totalChapters,
  allArchiveViewed,
  nextIncompleteChapter,
  continuationUnlocked,
  onGoToChapter,
  onOpenContinuation,
  onRestartChapter,
}) {
  const swipeStartRef = useRef(null);

  const handlePointerDown = (e) => {
    if (e.target.closest('button, label, input, a')) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (allArchiveViewed) {
        triggerMediumHaptic();
        onOpenContinuation();
      } else if (nextIncompleteChapter) {
        triggerMediumHaptic();
        onGoToChapter(nextIncompleteChapter.idx);
      }
    }
  };

  return (
    <motion.div
      key="chapter-complete"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        swipeStartRef.current = null;
      }}
      initial={{ opacity: 0, scale: 0.94, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      style={{ touchAction: 'pan-y' }}
      className="liquid-glass-accent absolute inset-0 z-30 flex flex-col items-center justify-center rounded-[24px] px-6 text-center"
    >
      <OutlineHeart className="h-6 w-6 text-[#B85C5C]" />

      <p className="mt-4 text-[11px] uppercase tracking-[0.22em] text-[#8C877E]">
        {allArchiveViewed
          ? `Все ${totalChapters} глав просмотрены`
          : `Глава ${String(chapterNumber).padStart(2, '0')} просмотрена`}
      </p>

      <h4 className="mt-3 font-serif text-[26px] font-light italic leading-[1.24] text-[#F3EFE6]">
        {allArchiveViewed
          ? 'дальше — самое тёплое'
          : nextIncompleteChapter?.title || nextIncompleteChapter?.tabLabel || 'продолжаем архив'}
      </h4>

      <div className="mt-7 flex w-full flex-col items-center gap-3">
        {allArchiveViewed ? (
          <HapticButton
            haptic="medium"
            onClick={() => onOpenContinuation()}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#B85C5C]/40 bg-[#B85C5C]/20 px-6 text-[14px] font-medium text-[#F3EFE6] shadow-[0_10px_28px_rgba(184,92,92,0.18)]"
          >
            <span>{continuationUnlocked ? 'К любимому кружочку' : 'Открыть продолжение'}</span>
            <ArrowDown className="h-4 w-4 text-[#F3EFE6]" strokeWidth={1.7} />
          </HapticButton>
        ) : nextIncompleteChapter ? (
          <HapticButton
            haptic="medium"
            onClick={() => onGoToChapter(nextIncompleteChapter.idx)}
            whileTap={{ scale: 0.96 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#B85C5C]/40 bg-[#B85C5C]/20 px-6 text-[14px] font-medium text-[#F3EFE6] shadow-[0_10px_28px_rgba(184,92,92,0.18)]"
          >
            <span>Перейти · {nextIncompleteChapter.tabLabel}</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#F3EFE6]" strokeWidth={1.7} />
          </HapticButton>
        ) : null}

        <HapticButton
          haptic="light"
          onClick={() => onRestartChapter()}
          whileTap={{ scale: 0.96 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 text-[13px] text-[#8C877E] transition-colors hover:text-[#F3EFE6]"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span>Посмотреть ещё раз</span>
        </HapticButton>
      </div>
    </motion.div>
  );
}

export default function PhotoStack({
  chapterId,
  items,
  viewedIds,
  nextSwipeChapter = null,
  nextChapterPreviewItems = [],
  canGoPrevChapter = false,
  chapterNumber,
  totalChapters,
  currentIndex,
  isFinished,
  isCurrentChapterComplete,
  allArchiveViewed,
  nextIncompleteChapter,
  continuationUnlocked,
  onChangeIndex,
  onSetFinished,
  onMarkViewed,
  onOpenLightbox,
  onSwipeNextChapter,
  onStepPrevChapter,
  onGoToChapter,
  onOpenContinuation,
  showSwipeHint,
  onFirstSwipe,
}) {
  const total = items.length;
  const safeIndex = Math.max(0, Math.min(total - 1, currentIndex));
  const currentItem = items[safeIndex];

  const dragProgress = useMotionValue(0);
  const isDraggingTopRef = useRef(false);
  const initialMountRef = useRef(true);
  const leaveSeqRef = useRef(0);
  const leaveTimersRef = useRef(new Map());
  const filmstripRef = useRef(null);
  const thumbRefs = useRef([]);

  const [leavingCards, setLeavingCards] = useState({});
  const [returningId, setReturningId] = useState(null);
  const [dragCancelTick, setDragCancelTick] = useState(0);

  useEffect(() => {
    initialMountRef.current = false;
    return () => {
      leaveTimersRef.current.forEach((timerId) => clearTimeout(timerId));
      leaveTimersRef.current.clear();
    };
  }, []);

  // Сбрасываем ref-ы миниатюр при переключении главы
  useEffect(() => {
    thumbRefs.current = [];
  }, [chapterId]);

  // Дедуплицированная предзагрузка следующих 3 кадров + 2 кадров следующей главы
  useEffect(() => {
    const candidates = [
      items[safeIndex + 1],
      items[safeIndex + 2],
      items[safeIndex + 3],
      ...nextChapterPreviewItems,
    ];
    candidates.forEach((candidate) => {
      if (!candidate) return;
      preloadImageUrl(candidate.type === 'video' ? candidate.poster : candidate.src);
    });
  }, [safeIndex, items, nextChapterPreviewItems]);

  // Мягко центрируем активную миниатюру в ленте кадров под стопкой
  useEffect(() => {
    const container = filmstripRef.current;
    const activeThumb = thumbRefs.current[safeIndex];
    if (!container || !activeThumb) return;
    const targetLeft =
      activeThumb.offsetLeft - container.clientWidth / 2 + activeThumb.clientWidth / 2;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [safeIndex, chapterId]);

  const scheduleLeaveCleanup = useCallback((itemId) => {
    const prevTimer = leaveTimersRef.current.get(itemId);
    if (prevTimer) clearTimeout(prevTimer);

    const timerId = setTimeout(() => {
      leaveTimersRef.current.delete(itemId);
      setLeavingCards((prev) => {
        if (!prev[itemId]) return prev;
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      });
    }, 380);

    leaveTimersRef.current.set(itemId, timerId);
  }, []);

  const clearLeavingFor = useCallback((itemId) => {
    const prevTimer = leaveTimersRef.current.get(itemId);
    if (prevTimer) {
      clearTimeout(prevTimer);
      leaveTimersRef.current.delete(itemId);
    }
    setLeavingCards((prev) => {
      if (!prev[itemId]) return prev;
      const copy = { ...prev };
      delete copy[itemId];
      return copy;
    });
  }, []);

  const advanceCard = useCallback(
    (itemId, flyDir, vx = 0, vy = 0) => {
      const isLastInChapter = safeIndex >= total - 1;
      const switchingChapter = isLastInChapter && Boolean(nextSwipeChapter);

      onMarkViewed?.(itemId);
      audioManager.playSfx('swipe');
      if (switchingChapter) {
        triggerMediumHaptic();
      } else {
        triggerLightHaptic();
      }
      onFirstSwipe?.();

      isDraggingTopRef.current = false;
      dragProgress.set(0);
      setReturningId(null);

      const leavingItem = items.find((it) => it.id === itemId) || currentItem;
      if (leavingItem) {
        leaveSeqRef.current += 1;
        const seq = leaveSeqRef.current;
        setLeavingCards((prev) => ({
          ...prev,
          [itemId]: { item: leavingItem, dir: flyDir, vx, vy, seq },
        }));
        scheduleLeaveCleanup(itemId);
      }

      if (isLastInChapter) {
        if (nextSwipeChapter) {
          onSwipeNextChapter?.();
        } else {
          onSetFinished(true);
        }
      } else {
        onChangeIndex(safeIndex + 1);
      }
    },
    [
      currentItem,
      dragProgress,
      items,
      nextSwipeChapter,
      onChangeIndex,
      onFirstSwipe,
      onMarkViewed,
      onSetFinished,
      onSwipeNextChapter,
      safeIndex,
      scheduleLeaveCleanup,
      total,
    ]
  );

  const handleCancelSwipe = useCallback(() => {
    isDraggingTopRef.current = false;
    dragProgress.set(0);
    setDragCancelTick((t) => t + 1);
  }, [dragProgress]);

  const handlePrevBtn = () => {
    audioManager.playSfx('swipe');
    triggerLightHaptic();
    onFirstSwipe?.();
    isDraggingTopRef.current = false;
    dragProgress.set(0);

    if (isFinished) {
      const targetItem = items[total - 1];
      if (targetItem) {
        clearLeavingFor(targetItem.id);
        setReturningId(targetItem.id);
      }
      onSetFinished(false);
      onChangeIndex(total - 1);
      return;
    }

    if (safeIndex > 0) {
      const targetItem = items[safeIndex - 1];
      if (targetItem) {
        clearLeavingFor(targetItem.id);
        setReturningId(targetItem.id);
      }
      onChangeIndex(safeIndex - 1);
      return;
    }

    if (canGoPrevChapter) {
      const prevChapterLast = onStepPrevChapter?.();
      if (prevChapterLast) {
        clearLeavingFor(prevChapterLast.id);
        setReturningId(prevChapterLast.id);
      }
    }
  };

  const handleNextBtn = () => {
    if (isFinished || !currentItem) return;
    advanceCard(currentItem.id, -1, -900, -40);
  };

  const handleJumpToThumb = (idx) => {
    const targetItem = items[idx];
    if (!targetItem) return;
    triggerLightHaptic();
    audioManager.playSfx('tap');
    onFirstSwipe?.();
    isDraggingTopRef.current = false;
    dragProgress.set(0);
    clearLeavingFor(targetItem.id);
    setReturningId(null);
    onSetFinished(false);
    onChangeIndex(idx);
    onMarkViewed?.(targetItem.id);
  };

  const handleRestartChapter = () => {
    audioManager.playSfx('swipe');
    isDraggingTopRef.current = false;
    dragProgress.set(0);
    setReturningId(null);
    leaveTimersRef.current.forEach((timerId) => clearTimeout(timerId));
    leaveTimersRef.current.clear();
    setLeavingCards({});
    onSetFinished(false);
    onChangeIndex(0);
  };

  // Активное 3-карточное окно + подгляд первых кадров следующей главы (для 120 FPS свайпа без мигания)
  const visibleEntries = [];
  const activeIds = new Set();

  if (!isFinished) {
    const activeWindow = [];
    for (let i = safeIndex; i < Math.min(total, safeIndex + 3); i += 1) {
      activeWindow.push({ item: items[i], idx: i });
    }
    if (activeWindow.length < 3 && nextChapterPreviewItems.length > 0) {
      for (const nextItem of nextChapterPreviewItems) {
        if (activeWindow.length >= 3) break;
        if (!activeWindow.some((entry) => entry.item.id === nextItem.id)) {
          activeWindow.push({ item: nextItem, idx: -1 });
        }
      }
    }

    activeWindow.forEach(({ item, idx }, depth) => {
      activeIds.add(item.id);
      visibleEntries.push({
        item,
        idx,
        depth,
        leavingInfo: null,
      });
    });
  }

  // Добавляем улетающие карточки (включая последнюю карточку предыдущей главы!)
  Object.values(leavingCards).forEach((info) => {
    if (info?.item && !activeIds.has(info.item.id)) {
      visibleEntries.push({
        item: info.item,
        idx: -1,
        depth: 0,
        leavingInfo: info,
      });
    }
  });

  const isOnLastFrameWithNextChapter =
    !isFinished && safeIndex === total - 1 && Boolean(nextSwipeChapter);

  return (
    <div className="flex flex-col items-center">
      {/* Стопка карточек */}
      <div className="relative h-[420px] w-full max-w-[340px]">
        {visibleEntries.map(({ item, idx, depth, leavingInfo }) => (
          <StackCard
            key={item.id}
            item={item}
            depth={depth}
            leavingInfo={leavingInfo}
            enterFromBack={returningId === item.id && depth === 0 && !leavingInfo}
            isInitialMount={initialMountRef.current}
            dragProgress={dragProgress}
            isDraggingTopRef={isDraggingTopRef}
            dragCancelTick={dragCancelTick}
            showSwipeHint={showSwipeHint && depth === 0 && !leavingInfo}
            onCommitSwipe={advanceCard}
            onCancelSwipe={handleCancelSwipe}
            onOpenLightbox={() => onOpenLightbox(idx)}
          />
        ))}

        <AnimatePresence>
          {isFinished && (
            <ChapterCompleteCard
              key="chapter-complete-card"
              chapterNumber={chapterNumber}
              totalChapters={totalChapters}
              allArchiveViewed={allArchiveViewed}
              nextIncompleteChapter={nextIncompleteChapter}
              continuationUnlocked={continuationUnlocked}
              onGoToChapter={onGoToChapter}
              onOpenContinuation={onOpenContinuation}
              onRestartChapter={handleRestartChapter}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Подпись (если есть) */}
      <div className="mt-8 flex min-h-[24px] w-full max-w-[340px] items-center justify-center px-1 text-center">
        <AnimatePresence mode="wait">
          {!isFinished && currentItem?.caption ? (
            <motion.div
              key={currentItem.id}
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="liquid-glass-accent inline-flex max-w-full items-center gap-2.5 rounded-2xl border-[#B85C5C]/30 px-4 py-2.5 shadow-[0_10px_26px_rgba(184,92,92,0.12)]"
            >
              <OutlineHeart className="h-3.5 w-3.5 shrink-0 text-[#B85C5C]" />
              <p className="text-[14.5px] font-normal leading-[1.42] text-[#F3EFE6]">
                {currentItem.caption}
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Кнопки Вперёд / Назад + счётчик */}
      <div className="mt-3 flex w-full max-w-[340px] items-center justify-between">
        <HapticButton
          haptic="none"
          onClick={handlePrevBtn}
          disabled={!isFinished && safeIndex === 0 && !canGoPrevChapter}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          aria-label="Предыдущий кадр"
          className="liquid-glass flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6] transition-opacity disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
        </HapticButton>

        <div className="flex flex-col items-center">
          <div className="tabular-nums text-[13px] tracking-[0.14em] text-[#8C877E]">
            {isFinished ? (
              <span className="text-[#F3EFE6]/85">Готово</span>
            ) : (
              <>
                <span className="text-[#F3EFE6]">{String(safeIndex + 1).padStart(2, '0')}</span>
                <span className="mx-1.5 opacity-50">/</span>
                <span>{String(total).padStart(2, '0')}</span>
              </>
            )}
          </div>
          <AnimatePresence>
            {isOnLastFrameWithNextChapter && (
              <motion.span
                key={`hint-${nextSwipeChapter.idx}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#B85C5C]"
              >
                <span>Свайп дальше → {nextSwipeChapter.tabLabel}</span>
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <HapticButton
          haptic="none"
          onClick={handleNextBtn}
          disabled={isFinished}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.16 }}
          aria-label={
            isOnLastFrameWithNextChapter
              ? `Перейти к главе ${nextSwipeChapter.tabLabel}`
              : 'Следующий кадр'
          }
          className="liquid-glass flex h-11 w-11 items-center justify-center rounded-full text-[#F3EFE6] transition-opacity disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
        </HapticButton>
      </div>

      {/* Интерактивная лента миниатюр (iOS Photos Scrubber) для быстрого перехода к любому кадру */}
      <div
        ref={filmstripRef}
        className="no-scrollbar mt-4 flex w-full max-w-[340px] items-center gap-1.5 overflow-x-auto px-1 py-1.5"
        aria-label="Лента кадров главы"
      >
        {items.map((item, idx) => {
          const isActive = !isFinished && idx === safeIndex;
          const isViewed = viewedIds?.has(item.id);
          const thumbSrc = item.type === 'video' ? item.poster : item.src;
          return (
            <HapticButton
              key={item.id}
              ref={(el) => {
                thumbRefs.current[idx] = el;
              }}
              haptic="none"
              onClick={() => handleJumpToThumb(idx)}
              whileTap={{ scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              aria-label={`Кадр ${idx + 1}`}
              aria-current={isActive ? 'true' : undefined}
              className={`relative h-[44px] w-[34px] shrink-0 overflow-hidden rounded-[9px] border transition-transform duration-200 ${
                isActive
                  ? 'scale-110 border-[#F3EFE6] opacity-100 shadow-[0_6px_16px_rgba(0,0,0,0.5)]'
                  : isViewed
                    ? 'border-[#F3EFE6]/16 opacity-75 hover:opacity-100'
                    : 'border-[#F3EFE6]/10 opacity-45 hover:opacity-80'
              }`}
            >
              <img
                src={thumbSrc}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              {item.type === 'video' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center bg-[#0B0B0C]/35"
                >
                  <Play className="h-2.5 w-2.5 text-[#F3EFE6]" fill="currentColor" />
                </span>
              )}
            </HapticButton>
          );
        })}
      </div>

      {/* Быстрый переход к следующей непросмотренной главе */}
      <AnimatePresence>
        {!isFinished && isCurrentChapterComplete && nextIncompleteChapter && (
          <HapticButton
            key={`quick-next-${nextIncompleteChapter.idx}`}
            haptic="medium"
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onGoToChapter(nextIncompleteChapter.idx)}
            whileTap={{ scale: 0.97 }}
            className="liquid-glass-accent mt-5 inline-flex min-h-[46px] items-center gap-2.5 rounded-full px-6 py-2.5 text-[14px] font-medium text-[#F3EFE6]"
          >
            <span>Следующая глава</span>
            <span className="text-[#8C877E]">·</span>
            <span className="text-[#F3EFE6]/80">{nextIncompleteChapter.tabLabel}</span>
            <ArrowRight className="h-4 w-4 text-[#B85C5C]" strokeWidth={1.7} />
          </HapticButton>
        )}
      </AnimatePresence>
    </div>
  );
}
