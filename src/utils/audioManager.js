import { CONFIG } from '../data.js';

const SFX_GAINS = {
  tap: 0.14,
  error: 0.18,
  unlock: 0.2,
  swipe: 0.14,
  reveal: 0.2,
};

const TARGET_GAIN = CONFIG.bgMusicTargetVolume ?? 0.85;
const DUCKED_GAIN = 0.06;

class AudioManager {
  constructor() {
    this.ctx = null;
    this.bgAudio = null;
    this.bgSource = null;
    this.bgGain = null;
    this.useGainNode = false;

    this.sfxBuffers = {};
    this.sfxLoading = false;

    this.unlocked = false;
    this.userMuted = false;
    this.activeVideos = new Set();
    this.fadeRaf = null;
    this.pauseTimer = null;
    this.listeners = new Set();
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  getState() {
    return {
      unlocked: this.unlocked,
      muted: this.userMuted,
      isPlaying: Boolean(this.bgAudio && !this.bgAudio.paused && !this.userMuted),
    };
  }

  emit() {
    const state = this.getState();
    this.listeners.forEach((fn) => fn(state));
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  ensureBgAudio() {
    if (this.bgAudio) return this.bgAudio;
    const audio = new Audio();
    audio.src = CONFIG.bgMusicSrc;
    audio.loop = true;
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    this.bgAudio = audio;

    const ctx = this.ensureContext();
    if (ctx && !this.bgSource) {
      try {
        const src = ctx.createMediaElementSource(audio);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        src.connect(gain);
        gain.connect(ctx.destination);
        this.bgSource = src;
        this.bgGain = gain;
        this.useGainNode = true;
      } catch {
        this.useGainNode = false;
      }
    }
    return audio;
  }

  preloadSfx() {
    if (this.sfxLoading) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.sfxLoading = true;

    Object.entries(CONFIG.sfx).forEach(([key, url]) => {
      if (this.sfxBuffers[key]) return;
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.sfxBuffers[key] = decoded;
        })
        .catch(() => {});
    });
  }

  setGainImmediate(value) {
    const clamped = Math.max(0.001, Math.min(1, value));
    if (this.useGainNode && this.bgGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.bgGain.gain.cancelScheduledValues(now);
      this.bgGain.gain.setValueAtTime(clamped, now);
    } else if (this.bgAudio) {
      this.bgAudio.volume = Math.max(0, Math.min(1, value));
    }
  }

  rampGainTo(target, durationSec = 0.8, onComplete) {
    if (this.pauseTimer) {
      clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.fadeRaf) {
      cancelAnimationFrame(this.fadeRaf);
      this.fadeRaf = null;
    }

    const safeTarget = Math.max(0.001, Math.min(1, target));

    if (this.useGainNode && this.bgGain && this.ctx) {
      const scheduleRamp = () => {
        if (!this.ctx || !this.bgGain) return;
        const now = this.ctx.currentTime;
        const current = Math.max(0.001, this.bgGain.gain.value);
        this.bgGain.gain.cancelScheduledValues(now);
        this.bgGain.gain.setValueAtTime(current, now);
        this.bgGain.gain.linearRampToValueAtTime(safeTarget, now + durationSec);
      };

      scheduleRamp();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().then(scheduleRamp).catch(() => {});
      }

      if (onComplete) {
        this.pauseTimer = setTimeout(onComplete, Math.ceil(durationSec * 1000) + 50);
      }
      return;
    }

    if (!this.bgAudio) {
      onComplete?.();
      return;
    }

    const startVol = this.bgAudio.volume;
    const endVol = target <= 0.002 ? 0 : Math.min(1, target);
    const startTime = performance.now();
    const durationMs = durationSec * 1000;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      if (this.bgAudio) {
        this.bgAudio.volume = Math.max(0, Math.min(1, startVol + (endVol - startVol) * t));
      }
      if (t < 1) {
        this.fadeRaf = requestAnimationFrame(tick);
      } else {
        this.fadeRaf = null;
        onComplete?.();
      }
    };
    this.fadeRaf = requestAnimationFrame(tick);
  }

  /**
   * Синхронно вызывается внутри обработчика клика по 4-й правильной цифре ПИН-кода.
   * На iOS Safari громкость управляется исключительно через Web Audio GainNode.
   */
  unlockAndPlayMusic() {
    const ctx = this.ensureContext();
    const audio = this.ensureBgAudio();
    this.preloadSfx();

    this.unlocked = true;
    this.userMuted = false;

    this.setGainImmediate(0.001);
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }

    const startRamp = () => {
      if (!this.userMuted && this.activeVideos.size === 0) {
        this.setGainImmediate(0.001);
        this.rampGainTo(TARGET_GAIN, 2.6);
      }
    };

    if (ctx && ctx.state === 'suspended') {
      ctx.resume().then(startRamp).catch(() => startRamp());
    } else {
      startRamp();
    }
    this.emit();
  }

  toggleMute() {
    this.ensureContext();
    const audio = this.ensureBgAudio();

    if (this.userMuted) {
      this.userMuted = false;
      const destGain = this.activeVideos.size > 0 ? DUCKED_GAIN : TARGET_GAIN;
      if (audio.paused) {
        this.setGainImmediate(0.001);
        audio.play().catch(() => {});
      }
      this.rampGainTo(destGain, 0.8);
    } else {
      this.userMuted = true;
      this.rampGainTo(0.001, 0.25, () => {
        if (this.userMuted && this.bgAudio) {
          this.bgAudio.pause();
        }
      });
    }
    this.emit();
  }

  /**
   * Плавное приглушение фонового трека до 0.06 за 0.6 сек при старте видео или кружочка.
   * Музыка продолжает еле слышно играть на фоне, без резкой остановки.
   */
  onVideoPlay(videoEl) {
    this.activeVideos.forEach((other) => {
      if (other !== videoEl && !other.paused) {
        other.pause();
      }
    });
    this.activeVideos.add(videoEl);

    if (this.unlocked && !this.userMuted && this.bgAudio) {
      if (this.bgAudio.paused) {
        this.setGainImmediate(0.001);
        this.bgAudio.play().catch(() => {});
      }
      this.rampGainTo(DUCKED_GAIN, 0.6);
    }
  }

  /**
   * Плавное возвращение громкости к 0.85 за 1.0 сек после паузы или завершения видео.
   */
  onVideoStop(videoEl) {
    this.activeVideos.delete(videoEl);
    if (this.activeVideos.size > 0) return;
    if (!this.unlocked || this.userMuted || !this.bgAudio) return;

    if (this.bgAudio.paused) {
      this.setGainImmediate(DUCKED_GAIN);
      this.bgAudio.play().catch(() => {});
    }
    this.rampGainTo(TARGET_GAIN, 1.0);
    this.emit();
  }

  playSfx(name) {
    if (this.userMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.sfxLoading) {
      this.preloadSfx();
    }

    const volume = SFX_GAINS[name] ?? 0.14;
    const buffer = this.sfxBuffers[name];
    if (buffer) {
      try {
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buffer;
        gain.gain.value = volume;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(0);
        return;
      } catch {
        // Fallback below
      }
    }

    this.playFallbackTone(ctx, name, volume);
  }

  playFallbackTone(ctx, name, volume) {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (name === 'tap') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.035);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (name === 'error') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
        gain.gain.setValueAtTime(volume * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.16);
      } else if (name === 'unlock') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.16);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (name === 'swipe') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.06);
        gain.gain.setValueAtTime(volume * 0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.09);
      } else if (name === 'reveal') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.28);
        gain.gain.setValueAtTime(volume * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.38);
      }
    } catch {
      // Игнорируем если Web Audio недоступен
    }
  }
}

export const audioManager = new AudioManager();
