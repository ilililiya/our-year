import { CONFIG } from '../data.js';

const SFX_GAINS = {
  tap: 0.14,
  error: 0.18,
  unlock: 0.2,
  swipe: 0.14,
  reveal: 0.2,
  island: 0.11,
};

const TARGET_GAIN = CONFIG.bgMusicTargetVolume ?? 0.85;
const DUCKED_GAIN = CONFIG.bgMusicDuckedVolume ?? 0.018;
const SILENT_GAIN = 0.0001;

/**
 * Умный аудио-менеджер на чистом Web Audio API (AudioBufferSourceNode -> GainNode -> destination).
 * - На iOS Safari свойство HTMLAudioElement.volume read-only, а MediaElementAudioSourceNode
 *   нестабильно слушается GainNode и прерывается AVAudioSession при старте <video>.
 * - AudioBufferSourceNode гарантирует плавный экспоненциальный fade-in при запуске,
 *   мягкое приглушение до 0.06 под видео/кружочки и плавный возврат к 0.85 на iPhone.
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.musicSource = null;
    this.musicBuffer = null;
    this.musicRawPromise = null;
    this.musicDecodePromise = null;

    this.isMusicRunning = false;
    this.musicStartedAt = 0;
    this.musicOffset = 0;

    this.sfxBuffers = {};
    this.sfxLoading = false;

    this.unlocked = false;
    this.userMuted = false;
    this.activeVideos = new Set();
    this.activeVoice = null;
    this.stopTimer = null;
    this.listeners = new Set();
    this.stateListenerAttached = false;
    this.visibilityListenerAttached = false;
  }

  hasActiveMedia() {
    return this.activeVideos.size > 0 || Boolean(this.activeVoice);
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
      isPlaying: this.isMusicRunning && !this.userMuted,
    };
  }

  emit() {
    const state = this.getState();
    this.listeners.forEach((fn) => fn(state));
  }

  configureIosAudioSession() {
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch {
      // Не поддерживается в этом браузере
    }
  }

  /**
   * Загружаем mp3 как ArrayBuffer ещё на экране ПИН-кода.
   */
  prefetchMusic() {
    if (this.musicRawPromise) return this.musicRawPromise;
    this.musicRawPromise = fetch(CONFIG.bgMusicSrc)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .catch(() => {
        this.musicRawPromise = null;
        return null;
      });
    return this.musicRawPromise;
  }

  ensureContext() {
    this.configureIosAudioSession();
    if (this.ctx) {
      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(SILENT_GAIN, this.ctx.currentTime);
      this.musicGain.connect(this.ctx.destination);

      if (!this.stateListenerAttached) {
        this.stateListenerAttached = true;
        this.ctx.addEventListener('statechange', () => {
          if (
            this.unlocked &&
            !this.userMuted &&
            !document.hidden &&
            (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')
          ) {
            this.ctx.resume().catch(() => {});
          }
        });
      }

      if (!this.visibilityListenerAttached && typeof document !== 'undefined') {
        this.visibilityListenerAttached = true;
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.activeVideos.forEach((vid) => {
              if (vid && !vid.paused) vid.pause();
            });
            if (this.activeVoice && !this.activeVoice.paused) {
              this.activeVoice.pause();
            }
            if (this.ctx && this.ctx.state === 'running') {
              this.ctx.suspend().catch(() => {});
            }
          } else if (this.unlocked && !this.userMuted && this.ctx) {
            this.ctx.resume().catch(() => {});
          }
        });
      }

      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlockContextWithSilentBuffer(ctx) {
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Безопасно игнорируем
    }
  }

  ensureMusicDecoded() {
    if (this.musicBuffer) return Promise.resolve(this.musicBuffer);
    if (this.musicDecodePromise) return this.musicDecodePromise;

    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(null);

    this.musicDecodePromise = this.prefetchMusic()
      .then((raw) => {
        if (!raw) return null;
        const copy = raw.slice(0);
        return new Promise((resolve) => {
          const done = (decoded) => {
            this.musicBuffer = decoded;
            resolve(decoded);
          };
          const fail = () => {
            this.musicDecodePromise = null;
            resolve(null);
          };
          const maybePromise = ctx.decodeAudioData(copy, done, fail);
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(fail);
          }
        });
      })
      .catch(() => {
        this.musicDecodePromise = null;
        return null;
      });

    return this.musicDecodePromise;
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
        .then((buf) => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
        .then((decoded) => {
          if (decoded) this.sfxBuffers[key] = decoded;
        })
        .catch(() => {});
    });
  }

  /**
   * Заранее разблокирует AudioContext и запускает декодирование mp3 на первых цифрах ПИН-кода.
   */
  primeOnUserGesture() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.unlockContextWithSilentBuffer(ctx);
    this.preloadSfx();
    this.ensureMusicDecoded();
  }

  /**
   * Экспоненциальное изменение громкости (логарифмически ровное для слуха, без скачка в начале).
   */
  rampMusicGain(targetGain, durationSec, startFrom = null) {
    if (!this.ctx || !this.musicGain) return;
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    const now = this.ctx.currentTime;
    const gainParam = this.musicGain.gain;
    const safeTarget = Math.max(SILENT_GAIN, Math.min(1, targetGain));
    const currentVal =
      startFrom !== null
        ? Math.max(SILENT_GAIN, startFrom)
        : Math.max(SILENT_GAIN, gainParam.value || SILENT_GAIN);

    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(currentVal, now);
    gainParam.exponentialRampToValueAtTime(safeTarget, now + Math.max(0.05, durationSec));
  }

  startBufferPlayback(targetGain, fadeDurationSec) {
    if (!this.ctx || !this.musicGain || !this.musicBuffer) return;
    if (this.userMuted) return;

    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    if (this.isMusicRunning && this.musicSource) {
      this.rampMusicGain(targetGain, fadeDurationSec);
      return;
    }

    try {
      const source = this.ctx.createBufferSource();
      source.buffer = this.musicBuffer;
      source.loop = true;
      source.connect(this.musicGain);

      const offset = this.musicOffset % this.musicBuffer.duration;
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(SILENT_GAIN, now);
      source.start(now, offset);

      this.musicSource = source;
      this.musicStartedAt = now - offset;
      this.isMusicRunning = true;

      this.rampMusicGain(targetGain, fadeDurationSec, SILENT_GAIN);
      this.emit();
    } catch {
      // Безопасно игнорируем
    }
  }

  stopBufferPlayback(fadeOutSec = 0.32) {
    if (!this.ctx || !this.musicGain || !this.isMusicRunning || !this.musicSource) return;

    const sourceToStop = this.musicSource;
    const duration = this.musicBuffer ? this.musicBuffer.duration : 1;
    this.musicOffset = (this.ctx.currentTime - this.musicStartedAt) % duration;
    if (this.musicOffset < 0) this.musicOffset = 0;

    this.rampMusicGain(SILENT_GAIN, fadeOutSec);
    this.isMusicRunning = false;
    this.musicSource = null;

    this.stopTimer = setTimeout(() => {
      try {
        sourceToStop.stop();
        sourceToStop.disconnect();
      } catch {
        // Уже остановлен
      }
      this.stopTimer = null;
    }, Math.ceil(fadeOutSec * 1000) + 40);

    this.emit();
  }

  /**
   * Синхронно вызывается на 4-й правильной цифре ПИН-кода:
   * плавный старт 0.0001 -> 0.85 за 2.8 сек.
   */
  unlockAndPlayMusic() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.unlockContextWithSilentBuffer(ctx);
    this.preloadSfx();

    this.unlocked = true;
    this.userMuted = false;

    const launch = () => {
      if (!this.unlocked || this.userMuted) return;
      const destGain = this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN;
      this.startBufferPlayback(destGain, 2.8);
    };

    if (this.musicBuffer) {
      if (ctx.state !== 'running') {
        ctx.resume().then(launch).catch(launch);
      } else {
        launch();
      }
    } else {
      this.ensureMusicDecoded().then(() => {
        if (ctx.state !== 'running') {
          ctx.resume().then(launch).catch(launch);
        } else {
          launch();
        }
      });
    }

    this.emit();
  }

  toggleMute() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.userMuted) {
      this.userMuted = false;
      const destGain = this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN;
      if (this.musicBuffer) {
        this.startBufferPlayback(destGain, 0.85);
      } else {
        this.ensureMusicDecoded().then(() => {
          if (!this.userMuted) this.startBufferPlayback(destGain, 0.85);
        });
      }
    } else {
      this.userMuted = true;
      this.stopBufferPlayback(0.32);
    }
    this.emit();
  }

  /**
   * Идемпотентное быстрое и плавное приглушение фонового трека до 0.018 за 0.38 сек,
   * чтобы голос в видео и кружочках был идеально слышен.
   */
  onVideoPlay(videoEl) {
    if (this.activeVideos.has(videoEl)) return;

    this.activeVideos.add(videoEl);
    this.activeVideos.forEach((other) => {
      if (other !== videoEl && !other.paused) {
        other.pause();
      }
    });
    if (this.activeVoice && !this.activeVoice.paused) {
      this.activeVoice.pause();
    }

    if (this.unlocked && !this.userMuted && this.ctx) {
      if (this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
      if (this.isMusicRunning) {
        this.rampMusicGain(DUCKED_GAIN, 0.38);
      } else if (this.musicBuffer) {
        this.startBufferPlayback(DUCKED_GAIN, 0.38);
      }
    }
  }

  /**
   * Плавное возвращение громкости к 0.85 за 1.05 сек после паузы или завершения видео.
   */
  onVideoStop(videoEl) {
    if (!this.activeVideos.has(videoEl)) return;
    this.activeVideos.delete(videoEl);
    if (this.hasActiveMedia()) return;
    if (!this.unlocked || this.userMuted || !this.ctx) return;

    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    if (this.isMusicRunning) {
      this.rampMusicGain(TARGET_GAIN, 1.05);
    } else if (this.musicBuffer) {
      this.startBufferPlayback(TARGET_GAIN, 1.05);
    }
    this.emit();
  }

  /**
   * Плавное приглушение фонового трека до 0.018 за 0.4 сек при запуске голосового
   * и автоматическая пауза любого играющего видео/кружочка.
   */
  onVoicePlay(audioEl) {
    const alreadyActive = this.activeVoice === audioEl;
    this.activeVoice = audioEl;

    this.activeVideos.forEach((vid) => {
      if (vid && !vid.paused) {
        vid.pause();
      }
    });

    if (alreadyActive && this.isMusicRunning) return;

    if (this.unlocked && !this.userMuted && this.ctx) {
      if (this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
      }
      if (this.isMusicRunning) {
        this.rampMusicGain(DUCKED_GAIN, 0.4);
      } else if (this.musicBuffer) {
        this.startBufferPlayback(DUCKED_GAIN, 0.4);
      }
    }
  }

  /**
   * Плавное возвращение фонового трека к 0.85 за 1.0 сек после паузы или окончания голосового.
   */
  onVoiceStop(audioEl) {
    if (this.activeVoice !== audioEl) return;
    this.activeVoice = null;
    if (this.hasActiveMedia()) return;
    if (!this.unlocked || this.userMuted || !this.ctx) return;

    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    if (this.isMusicRunning) {
      this.rampMusicGain(TARGET_GAIN, 1.0);
    } else if (this.musicBuffer) {
      this.startBufferPlayback(TARGET_GAIN, 1.0);
    }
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
        // Fallback ниже
      }
    }

    this.playFallbackTone(ctx, name, volume);
  }

  /**
   * Мягкий психоакустический саб-импульс (14–20мс, 64->34 Гц) — физический тактильный отклик
   * даже в браузерах/WebView, где системный Vibration API ограничен.
   */
  playTactilePulse(kind = 'light') {
    if (this.userMuted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      const dur = kind === 'medium' ? 0.02 : 0.014;
      const peak = kind === 'medium' ? 0.075 : 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'medium' ? 72 : 64, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + dur);
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.004);
    } catch {
      // Безопасно игнорируем
    }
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
      } else if (name === 'island') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
        gain.gain.setValueAtTime(volume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    } catch {
      // Игнорируем если Web Audio недоступен
    }
  }
}

export const audioManager = new AudioManager();
