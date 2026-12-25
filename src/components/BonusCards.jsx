import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';
import { BONUS_ITEMS } from '../data.js';
import { audioManager } from '../utils/audioManager.js';

export default function BonusCards({ onOpenDogLightbox }) {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const videoItem = BONUS_ITEMS[0];
  const dogItem = BONUS_ITEMS[1];

  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (vid && !vid.paused) {
        audioManager.onVideoStop(vid);
      }
    };
  }, []);

  const toggleVideo = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };

  return (
    <div className="mt-24 px-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.65, ease: [0.32, 0.72, 0, 1] }}
        className="mb-6 text-center"
      >
        <h3 className="font-serif text-[30px] font-light leading-tight tracking-[-0.015em] text-[#F3EFE6]">
          И ещё пара важных кадров
        </h3>
      </motion.div>

      <div className="flex flex-col gap-5">
        {/* Бонусное вертикальное видео */}
        <motion.article
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
          className="liquid-glass overflow-hidden rounded-[24px] p-3"
        >
          <div className="relative overflow-hidden rounded-[18px] bg-[#0B0B0C]">
            <video
              ref={videoRef}
              src={videoItem.src}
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
                audioManager.onVideoStop(e.currentTarget);
              }}
              onClick={toggleVideo}
              className="aspect-[9/14] w-full cursor-pointer object-cover"
            />
            <button
              type="button"
              onClick={toggleVideo}
              aria-label={isPlaying ? 'Поставить видео на паузу' : 'Воспроизвести видео'}
              className={`liquid-glass absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[#F3EFE6] transition-opacity duration-200 ${
                isPlaying ? 'opacity-0 hover:opacity-100' : 'opacity-100'
              }`}
            >
              {isPlaying ? (
                <Pause className="h-6 w-6" strokeWidth={1.6} />
              ) : (
                <Play className="ml-0.5 h-6 w-6" strokeWidth={1.6} />
              )}
            </button>
          </div>
          <p className="px-2 pb-1.5 pt-3.5 text-center text-[14px] leading-[1.45] text-[#F3EFE6]/85">
            {videoItem.caption}
          </p>
        </motion.article>

        {/* Бонусное фото собачки */}
        <motion.article
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, delay: 0.05, ease: [0.32, 0.72, 0, 1] }}
          className="liquid-glass overflow-hidden rounded-[24px] p-3"
        >
          <button
            type="button"
            onClick={onOpenDogLightbox}
            aria-label="Открыть фото собачки"
            className="block w-full overflow-hidden rounded-[18px] bg-[#0B0B0C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B85C5C]"
          >
            <img
              src={dogItem.src}
              alt={dogItem.caption}
              loading="lazy"
              className="aspect-[4/5] w-full object-cover transition-transform duration-500 active:scale-[0.99]"
            />
          </button>
          <p className="px-2 pb-1.5 pt-3.5 text-center text-[14px] leading-[1.45] text-[#F3EFE6]/85">
            {dogItem.caption}
          </p>
        </motion.article>
      </div>
    </div>
  );
}
