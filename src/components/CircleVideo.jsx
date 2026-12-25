import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { CIRCLE_VIDEO } from '../data.js';
import { audioManager } from '../utils/audioManager.js';

const RING_SIZE = 296;
const STROKE = 2.5;
const RADIUS = (RING_SIZE - STROKE * 2) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function CircleVideo() {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (vid && !vid.paused) {
        audioManager.onVideoStop(vid);
      }
    };
  }, []);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !vid.duration) return;
    setProgress(Math.min(1, vid.currentTime / vid.duration));
  };

  const strokeOffset = CIRCUMFERENCE * (1 - progress);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.75, ease: [0.32, 0.72, 0, 1] }}
      className="mt-24 flex flex-col items-center px-4 text-center"
    >
      <p className="text-[12px] uppercase tracking-[0.2em] text-[#8C877E]">Особенный момент</p>
      <h3 className="mt-2 font-serif text-[32px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
        {CIRCLE_VIDEO.heading}
      </h3>

      {/* Идеально круглый плеер с тонким кольцом прогресса по окружности */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Поставить кружочек на паузу' : 'Воспроизвести кружочек'}
        className="group relative mt-8 flex h-[296px] w-[296px] items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B85C5C]"
      >
        {/* SVG-кольцо прогресса */}
        <svg
          width={RING_SIZE}
          height={RING_SIZE}
          className="pointer-events-none absolute inset-0 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="rgba(243, 239, 230, 0.12)"
            strokeWidth={STROKE}
          />
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="#B85C5C"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeOffset}
            style={{ transition: 'stroke-dashoffset 120ms linear' }}
          />
        </svg>

        {/* Круглое видео без белых полей */}
        <div className="relative h-[274px] w-[274px] overflow-hidden rounded-full border border-[#F3EFE6]/10 bg-[#141416] shadow-[0_20px_54px_rgba(0,0,0,0.6)]">
          <video
            ref={videoRef}
            src={CIRCLE_VIDEO.src}
            playsInline
            preload="metadata"
            onPlay={(e) => {
              setIsPlaying(true);
              audioManager.onVideoPlay(e.currentTarget);
            }}
            onPause={(e) => {
              setIsPlaying(false);
              audioManager.onVideoStop(e.currentTarget);
            }}
            onEnded={(e) => {
              setIsPlaying(false);
              setProgress(0);
              audioManager.onVideoStop(e.currentTarget);
            }}
            onTimeUpdate={handleTimeUpdate}
            className="h-full w-full scale-[1.03] object-cover"
          />

          {/* Затемнение и кнопка play/pause */}
          <div
            className={`absolute inset-0 flex items-center justify-center bg-[#0B0B0C]/25 transition-opacity duration-300 ${
              isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
            }`}
          >
            <span className="liquid-glass flex h-16 w-16 items-center justify-center rounded-full text-[#F3EFE6]">
              {isPlaying ? (
                <Pause className="h-6 w-6" strokeWidth={1.6} />
              ) : (
                <Play className="ml-0.5 h-6 w-6" strokeWidth={1.6} />
              )}
            </span>
          </div>
        </div>
      </button>

      <p className="mt-6 max-w-[300px] text-[14px] leading-[1.5] text-[#F3EFE6]/80">
        {CIRCLE_VIDEO.caption}
      </p>
    </motion.div>
  );
}
