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
const CROSSFADE_SEC = CONFIG.bgMusicCrossfadeSec ?? 8.5;
const TAB_CROSSFADE_SEC = CONFIG.tabCrossfadeSec ?? 2.0;

// Предрассчитанные equal-power (cos/sin) кривые для идеально ровного кроссфейда без провала громкости
const CURVE_POINTS = 128;
const FADE_OUT_CURVE = new Float32Array(CURVE_POINTS);
const FADE_IN_CURVE = new Float32Array(CURVE_POINTS);
for (let i = 0; i < CURVE_POINTS; i += 1) {
  const t = i / (CURVE_POINTS - 1);
  FADE_OUT_CURVE[i] = Math.max(SILENT_GAIN, Math.cos(t * Math.PI * 0.5));
  FADE_IN_CURVE[i] = Math.max(SILENT_GAIN, Math.sin(t * Math.PI * 0.5));
}

/**
 * Автоматически находит реальный слышимый конец трека (отсекая тихий хвост MP3),
 * чтобы две песни действительно плавно накладывались друг на друга.
 */
function computeEffectiveEnd(buffer) {
  if (!buffer || !buffer.duration) return 0;
  try {
    const ch = buffer.getChannelData(0);
    const step = 256;
    let lastAudibleSample = ch.length - 1;
    for (let i = ch.length - 1; i >= 0; i -= step) {
      if (Math.abs(ch[i]) > 0.012) {
        lastAudibleSample = i;
        break;
      }
    }
    const audibleSec = lastAudibleSample / buffer.sampleRate + 0.25;
    const minEnd = Math.max(Math.min(buffer.duration, 10), buffer.duration - 10);
    return Math.max(minEnd, Math.min(buffer.duration, audibleSec));
  } catch {
    return buffer.duration;
  }
}

/**
 * Умный аудио-менеджер на чистом Web Audio API:
 * [Track Deck Source -> deckGain (equal-power crossfade)] -> [musicGain (мастер + ducking)] -> destination.
 * - Гарантирует плавный старт, 8.5-секундный DJ-кроссфейд между 1-й и 2-й песней (и по кругу),
 *   моментальное приглушение до 0.018 под видео и голосовые и взаимную паузу всех медиа.
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.musicGain = null;

    this.playlists = {
      year:
        Array.isArray(CONFIG.bgMusicTracks) && CONFIG.bgMusicTracks.length > 0
          ? CONFIG.bgMusicTracks
          : [CONFIG.bgMusicSrc],
      ny2027:
        Array.isArray(CONFIG.nyMusicTracks) && CONFIG.nyMusicTracks.length > 0
          ? CONFIG.nyMusicTracks
          : [],
    };

    this.playlistState = {};
    Object.entries(this.playlists).forEach(([id, urls]) => {
      this.playlistState[id] = {
        urls,
        buffers: new Array(urls.length).fill(null),
        effectiveEnds: new Array(urls.length).fill(0),
        rawPromises: new Array(urls.length).fill(null),
        decodePromises: new Array(urls.length).fill(null),
        currentTrackIdx: 0,
        offset: 0,
      };
    });

    this.activePlaylist = 'year';
    this.switchSeq = 0;

    this.activeDeck = null; // { playlistId, trackIdx, source, deckGain, startedAt, effectiveEnd, crossfadeScheduled }
    this.fadingDecks = new Set();
    this.crossfadeInterval = null;
    this.nextTrackWarmupTimer = null;

    this.isMusicRunning = false;

    this.sfxBuffers = {};
    this.sfxLoading = false;
    this.musicDecodeTimer = null;
    this.iosSessionConfigured = false;

    this.unlocked = false;
    this.userMuted = false;
    this.activeVideos = new Set();
    this.activeVoice = null;
    this.stopTimer = null;
    this.listeners = new Set();
    this.stateListenerAttached = false;
    this.visibilityListenerAttached = false;
  }

  // Убираем «зависшие» видео/голосовые, которые удалены из DOM без события pause
  // (например, карточка стопки улетела во время воспроизведения) — иначе музыка навсегда остаётся приглушённой.
  pruneStaleMedia() {
    let changed = false;
    this.activeVideos.forEach((vid) => {
      if (!vid || !vid.isConnected) {
        this.activeVideos.delete(vid);
        changed = true;
      }
    });
    if (this.activeVoice && !this.activeVoice.isConnected) {
      this.activeVoice = null;
      changed = true;
    }
    return changed;
  }

  hasActiveMedia() {
    this.pruneStaleMedia();
    return this.activeVideos.size > 0 || Boolean(this.activeVoice);
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  getPlaylist(playlistId = this.activePlaylist) {
    return this.playlistState[playlistId] || this.playlistState.year;
  }

  getState() {
    return {
      unlocked: this.unlocked,
      muted: this.userMuted,
      isPlaying: this.isMusicRunning && !this.userMuted,
      playlist: this.activePlaylist,
      trackIdx: this.getPlaylist(this.activePlaylist)?.currentTrackIdx ?? 0,
    };
  }

  emit() {
    const state = this.getState();
    this.listeners.forEach((fn) => fn(state));
  }

  configureIosAudioSession() {
    if (this.iosSessionConfigured) return;
    this.iosSessionConfigured = true;
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch {
      // Не поддерживается в этом браузере
    }
  }

  prefetchTrack(trackIdx = 0, playlistId = this.activePlaylist) {
    const pl = this.getPlaylist(playlistId);
    const url = pl?.urls?.[trackIdx];
    if (!url) return Promise.resolve(null);
    if (pl.rawPromises[trackIdx]) return pl.rawPromises[trackIdx];

    pl.rawPromises[trackIdx] = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .catch(() => {
        pl.rawPromises[trackIdx] = null;
        return null;
      });

    return pl.rawPromises[trackIdx];
  }

  /**
   * Загружаем первый mp3 как ArrayBuffer ещё на экране ПИН-кода.
   */
  prefetchMusic(playlistId = 'year') {
    return this.prefetchTrack(0, playlistId);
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

  ensureTrackDecoded(trackIdx = 0, playlistId = this.activePlaylist) {
    const pl = this.getPlaylist(playlistId);
    if (!pl || !pl.urls[trackIdx]) return Promise.resolve(null);
    if (pl.buffers[trackIdx]) return Promise.resolve(pl.buffers[trackIdx]);
    if (pl.decodePromises[trackIdx]) return pl.decodePromises[trackIdx];

    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(null);

    pl.decodePromises[trackIdx] = this.prefetchTrack(trackIdx, playlistId)
      .then((raw) => {
        if (!raw) return null;
        const copy = raw.slice(0);
        return new Promise((resolve) => {
          const done = (decoded) => {
            pl.buffers[trackIdx] = decoded;
            pl.effectiveEnds[trackIdx] = computeEffectiveEnd(decoded);
            resolve(decoded);
          };
          const fail = () => {
            pl.decodePromises[trackIdx] = null;
            resolve(null);
          };
          const maybePromise = ctx.decodeAudioData(copy, done, fail);
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(fail);
          }
        });
      })
      .catch(() => {
        pl.decodePromises[trackIdx] = null;
        return null;
      });

    return pl.decodePromises[trackIdx];
  }

  ensureMusicDecoded() {
    const pl = this.getPlaylist(this.activePlaylist);
    return this.ensureTrackDecoded(pl.currentTrackIdx, this.activePlaylist);
  }

  scheduleNextTrackWarmup(currentIdx, playlistId = this.activePlaylist) {
    const pl = this.getPlaylist(playlistId);
    if (!pl || pl.urls.length < 2) return;
    const nextIdx = (currentIdx + 1) % pl.urls.length;
    if (pl.buffers[nextIdx] || pl.decodePromises[nextIdx]) return;

    if (this.nextTrackWarmupTimer) clearTimeout(this.nextTrackWarmupTimer);
    this.nextTrackWarmupTimer = setTimeout(() => {
      this.nextTrackWarmupTimer = null;
      this.ensureTrackDecoded(nextIdx, playlistId);
    }, 2000);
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

  primeOnUserGesture({ deferMusicDecode = true } = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      this.unlockContextWithSilentBuffer(ctx);
    }
    this.preloadSfx();
    if (deferMusicDecode) {
      // Не грузим аудиопоток тяжёлым декодированием 4.4 МБ MP3 в тот же кадр,
      // когда играет звук нажатия клавиши ПИН-кода.
      if (!this.musicDecodeTimer && !this.getPlaylist(this.activePlaylist).buffers[0]) {
        this.musicDecodeTimer = setTimeout(() => {
          this.musicDecodeTimer = null;
          this.ensureTrackDecoded(0, this.activePlaylist);
        }, 120);
      }
    } else {
      this.ensureTrackDecoded(0, this.activePlaylist);
    }
  }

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

  stopDeck(deck) {
    if (!deck) return;
    try {
      deck.source.onended = null;
      deck.source.stop();
    } catch {
      // Уже остановлен
    }
    try {
      deck.source.disconnect();
      deck.deckGain.disconnect();
    } catch {
      // Уже отключён
    }
  }

  clearCrossfadeMonitor() {
    if (this.crossfadeInterval) {
      clearInterval(this.crossfadeInterval);
      this.crossfadeInterval = null;
    }
  }

  armCrossfadeMonitor() {
    this.clearCrossfadeMonitor();
    this.crossfadeInterval = setInterval(() => {
      this.checkCrossfade();
    }, 450);
  }

  fadeOutDeckQuickly(deck, durationSec = 0.45) {
    if (!deck || !this.ctx) {
      this.stopDeck(deck);
      return;
    }
    try {
      const now = this.ctx.currentTime;
      const g = deck.deckGain.gain;
      const cur = Math.max(SILENT_GAIN, g.value || 1);
      g.cancelScheduledValues(now);
      g.setValueAtTime(cur, now);
      g.exponentialRampToValueAtTime(SILENT_GAIN, now + Math.max(0.08, durationSec));
      deck.source.stop(now + durationSec + 0.08);
      this.fadingDecks.add(deck);
      deck.source.onended = () => {
        this.fadingDecks.delete(deck);
        this.stopDeck(deck);
      };
    } catch {
      this.fadingDecks.delete(deck);
      this.stopDeck(deck);
    }
  }

  saveActiveDeckOffset() {
    if (!this.activeDeck || !this.ctx) return;
    const deck = this.activeDeck;
    const pl = this.getPlaylist(deck.playlistId);
    if (!pl) return;
    const elapsed = this.ctx.currentTime - deck.startedAt;
    pl.currentTrackIdx = deck.trackIdx;
    pl.offset =
      elapsed > 0 && elapsed < deck.effectiveEnd - 0.5 ? elapsed : 0;
  }

  /**
   * Монитор кроссфейда, синхронизированный строго по AudioContext.currentTime
   * (не сбивается, даже если вкладку сворачивали на несколько минут).
   */
  checkCrossfade() {
    if (!this.isMusicRunning || this.userMuted || !this.ctx || !this.activeDeck) return;
    if (this.ctx.state !== 'running') return;

    // Если последнее видео пропало из DOM — возвращаем громкость
    if (this.pruneStaleMedia() && !this.hasActiveMedia()) {
      this.rampMusicGain(TARGET_GAIN, 1.0);
    }

    const deck = this.activeDeck;
    if (deck.crossfadeScheduled) return;

    const pl = this.getPlaylist(deck.playlistId);
    if (!pl || !pl.urls.length) return;

    const now = this.ctx.currentTime;
    const elapsed = now - deck.startedAt;
    const remaining = deck.effectiveEnd - elapsed;

    // За 25 секунд до перехода убедимся, что следующий трек точно декодирован
    const nextIdx = (deck.trackIdx + 1) % pl.urls.length;
    if (remaining <= CROSSFADE_SEC + 20 && !pl.buffers[nextIdx]) {
      this.ensureTrackDecoded(nextIdx, deck.playlistId);
    }

    if (remaining > CROSSFADE_SEC + 0.85) return;

    const targetIdx = pl.buffers[nextIdx] ? nextIdx : deck.trackIdx;
    const nextBuffer = pl.buffers[targetIdx];
    if (!nextBuffer) return;

    // Если таймер проснулся слишком поздно (например, после блокировки экрана), мягко запускаем следующий трек без накладки
    if (remaining <= 0.4) {
      deck.crossfadeScheduled = true;
      this.stopDeck(deck);
      pl.currentTrackIdx = targetIdx;
      pl.offset = 0;
      this.activeDeck = null;
      this.isMusicRunning = false;
      this.startBufferPlayback(this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN, 1.2);
      return;
    }

    deck.crossfadeScheduled = true;

    const fadeEndTime = deck.startedAt + deck.effectiveEnd;
    const xfadeStart = Math.max(now + 0.05, fadeEndTime - CROSSFADE_SEC);
    const xfadeDur = Math.max(2.0, Math.min(CROSSFADE_SEC, fadeEndTime - xfadeStart));

    try {
      // Плавное затухание текущей песни по equal-power косинусной кривой
      // Без дублирования setValueAtTime в точке xfadeStart (иначе Safari выбрасывает NotSupportedError)
      deck.deckGain.gain.cancelScheduledValues(now);
      if (xfadeStart - 0.015 > now) {
        deck.deckGain.gain.setValueAtTime(1, now);
        deck.deckGain.gain.setValueAtTime(1, xfadeStart - 0.015);
      }
      deck.deckGain.gain.setValueCurveAtTime(FADE_OUT_CURVE, xfadeStart, xfadeDur);
      deck.source.stop(xfadeStart + xfadeDur + 0.15);

      const outgoingDeck = deck;
      this.fadingDecks.add(outgoingDeck);
      outgoingDeck.source.onended = () => {
        this.fadingDecks.delete(outgoingDeck);
        this.stopDeck(outgoingDeck);
      };

      // Плавный заход следующей песни внахлёст по equal-power синусной кривой
      const nextSource = this.ctx.createBufferSource();
      nextSource.buffer = nextBuffer;
      nextSource.loop = false;

      const nextDeckGain = this.ctx.createGain();
      nextDeckGain.gain.setValueAtTime(SILENT_GAIN, now);
      if (xfadeStart - 0.015 > now) {
        nextDeckGain.gain.setValueAtTime(SILENT_GAIN, xfadeStart - 0.015);
      }
      nextDeckGain.gain.setValueCurveAtTime(FADE_IN_CURVE, xfadeStart, xfadeDur);

      nextSource.connect(nextDeckGain);
      nextDeckGain.connect(this.musicGain);
      nextSource.start(xfadeStart, 0);

      const nextEffectiveEnd =
        pl.effectiveEnds[targetIdx] || computeEffectiveEnd(nextBuffer);

      const nextDeck = {
        playlistId: deck.playlistId,
        trackIdx: targetIdx,
        source: nextSource,
        deckGain: nextDeckGain,
        startedAt: xfadeStart,
        effectiveEnd: nextEffectiveEnd,
        crossfadeScheduled: false,
      };
      nextSource.onended = () => {
        if (
          this.activeDeck === nextDeck &&
          !nextDeck.crossfadeScheduled &&
          this.isMusicRunning &&
          !this.userMuted
        ) {
          this.stopDeck(nextDeck);
          pl.currentTrackIdx = (nextDeck.trackIdx + 1) % pl.urls.length;
          pl.offset = 0;
          this.activeDeck = null;
          this.isMusicRunning = false;
          this.startBufferPlayback(this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN, 1.2);
        }
      };

      this.activeDeck = nextDeck;
      pl.currentTrackIdx = targetIdx;
      pl.offset = 0;

      // Заранее прогреваем следующий трек по кругу
      this.scheduleNextTrackWarmup(targetIdx, deck.playlistId);
    } catch {
      deck.crossfadeScheduled = false;
    }
  }

  startBufferPlayback(targetGain, fadeDurationSec) {
    if (!this.ctx || !this.musicGain) return;
    if (this.userMuted) return;

    const playlistId = this.activePlaylist;
    const pl = this.getPlaylist(playlistId);
    if (!pl) return;

    const buffer = pl.buffers[pl.currentTrackIdx] || pl.buffers[0];
    if (!buffer) return;

    const trackIdx = pl.buffers[pl.currentTrackIdx] ? pl.currentTrackIdx : 0;

    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    if (this.isMusicRunning && this.activeDeck && this.activeDeck.playlistId === playlistId) {
      this.rampMusicGain(targetGain, fadeDurationSec);
      return;
    }

    try {
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = false;

      const deckGain = this.ctx.createGain();
      const now = this.ctx.currentTime;
      deckGain.gain.setValueAtTime(1, now);

      source.connect(deckGain);
      deckGain.connect(this.musicGain);

      const effectiveEnd = pl.effectiveEnds[trackIdx] || computeEffectiveEnd(buffer);
      const maxOffset = Math.max(0, effectiveEnd - 1);
      const safeOffset = pl.offset >= maxOffset ? 0 : Math.max(0, pl.offset);

      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(SILENT_GAIN, now);
      source.start(now, safeOffset);

      const deck = {
        playlistId,
        trackIdx,
        source,
        deckGain,
        startedAt: now - safeOffset,
        effectiveEnd,
        crossfadeScheduled: false,
      };
      source.onended = () => {
        if (
          this.activeDeck === deck &&
          !deck.crossfadeScheduled &&
          this.isMusicRunning &&
          !this.userMuted
        ) {
          this.stopDeck(deck);
          pl.currentTrackIdx = (deck.trackIdx + 1) % pl.urls.length;
          pl.offset = 0;
          this.activeDeck = null;
          this.isMusicRunning = false;
          this.startBufferPlayback(this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN, 1.2);
        }
      };

      this.activeDeck = deck;
      pl.currentTrackIdx = trackIdx;
      this.isMusicRunning = true;

      this.rampMusicGain(targetGain, fadeDurationSec, SILENT_GAIN);
      this.armCrossfadeMonitor();
      this.scheduleNextTrackWarmup(trackIdx, playlistId);
      this.emit();
    } catch {
      // Безопасно игнорируем
    }
  }

  pauseActiveMedia() {
    this.activeVideos.forEach((vid) => {
      if (vid && !vid.paused) vid.pause();
    });
    this.activeVideos.clear();
    if (this.activeVoice && !this.activeVoice.paused) {
      this.activeVoice.pause();
    }
    this.activeVoice = null;
  }

  /**
   * Плавный equal-power кроссфейд между плейлистами (например, «Наш год» ↔ «2027»)
   * с сохранением места, где остановился предыдущий трек.
   */
  switchPlaylist(playlistId, xfadeSec = TAB_CROSSFADE_SEC) {
    const pl = this.playlistState[playlistId];
    if (!pl || !pl.urls.length) return;
    if (playlistId === this.activePlaylist) return;

    this.pauseActiveMedia();
    this.activePlaylist = playlistId;
    const seq = (this.switchSeq += 1);
    this.emit();

    // Всегда заранее подтягиваем первый трек целевого плейлиста
    const targetIdx = pl.buffers[pl.currentTrackIdx] ? pl.currentTrackIdx : 0;

    if (!this.unlocked || this.userMuted) {
      this.saveActiveDeckOffset();
      this.prefetchTrack(targetIdx, playlistId);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const performSwitch = () => {
      if (seq !== this.switchSeq) return;
      if (!this.unlocked || this.userMuted) return;
      if (this.activePlaylist !== playlistId) return;

      const resolvedIdx = pl.buffers[pl.currentTrackIdx] ? pl.currentTrackIdx : 0;
      const nextBuffer = pl.buffers[resolvedIdx];
      if (!nextBuffer) return;

      const destGain = this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN;

      // Если сейчас ничего не играет — просто плавно запускаем целевой плейлист
      if (!this.isMusicRunning || !this.activeDeck) {
        this.startBufferPlayback(destGain, Math.min(1.6, xfadeSec));
        return;
      }

      if (this.activeDeck.playlistId === playlistId) {
        this.rampMusicGain(destGain, 0.8);
        return;
      }

      if (this.stopTimer) {
        clearTimeout(this.stopTimer);
        this.stopTimer = null;
      }

      // Если ещё доигрывают старые затухающие деки — мягко убираем их, чтобы не было щелчков
      Array.from(this.fadingDecks).forEach((d) => {
        this.fadeOutDeckQuickly(d, 0.45);
      });

      this.saveActiveDeckOffset();
      const outgoingDeck = this.activeDeck;
      outgoingDeck.crossfadeScheduled = true;

      try {
        const now = ctx.currentTime;
        const dur = Math.max(0.6, xfadeSec);
        const startAt = now + 0.03;

        // Плавное затухание текущего плейлиста (без дублирования setValueAtTime в startAt для Safari)
        const outGain = outgoingDeck.deckGain.gain;
        outGain.cancelScheduledValues(now);
        outGain.setValueCurveAtTime(FADE_OUT_CURVE, startAt, dur);
        outgoingDeck.source.stop(startAt + dur + 0.12);

        this.fadingDecks.add(outgoingDeck);
        outgoingDeck.source.onended = () => {
          this.fadingDecks.delete(outgoingDeck);
          this.stopDeck(outgoingDeck);
        };

        // Плавный вход нового плейлиста
        const nextSource = ctx.createBufferSource();
        nextSource.buffer = nextBuffer;
        nextSource.loop = false;

        const nextDeckGain = ctx.createGain();
        nextDeckGain.gain.setValueAtTime(SILENT_GAIN, now);
        nextDeckGain.gain.setValueCurveAtTime(FADE_IN_CURVE, startAt, dur);

        nextSource.connect(nextDeckGain);
        nextDeckGain.connect(this.musicGain);

        const nextEffectiveEnd =
          pl.effectiveEnds[resolvedIdx] || computeEffectiveEnd(nextBuffer);
        const maxOffset = Math.max(0, nextEffectiveEnd - 1);
        const safeOffset = pl.offset >= maxOffset ? 0 : Math.max(0, pl.offset);

        nextSource.start(startAt, safeOffset);

        const nextDeck = {
          playlistId,
          trackIdx: resolvedIdx,
          source: nextSource,
          deckGain: nextDeckGain,
          startedAt: startAt - safeOffset,
          effectiveEnd: nextEffectiveEnd,
          crossfadeScheduled: false,
        };
        nextSource.onended = () => {
          if (
            this.activeDeck === nextDeck &&
            !nextDeck.crossfadeScheduled &&
            this.isMusicRunning &&
            !this.userMuted
          ) {
            this.stopDeck(nextDeck);
            pl.currentTrackIdx = (nextDeck.trackIdx + 1) % pl.urls.length;
            pl.offset = 0;
            this.activeDeck = null;
            this.isMusicRunning = false;
            this.startBufferPlayback(this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN, 1.2);
          }
        };

        this.activeDeck = nextDeck;
        pl.currentTrackIdx = resolvedIdx;
        this.isMusicRunning = true;

        this.rampMusicGain(destGain, 0.5);
        this.armCrossfadeMonitor();
        this.scheduleNextTrackWarmup(resolvedIdx, playlistId);
        this.emit();
      } catch {
        // Фолбэк: аккуратный перезапуск
        this.stopDeck(outgoingDeck);
        this.activeDeck = null;
        this.isMusicRunning = false;
        this.startBufferPlayback(destGain, 1.2);
      }
    };

    if (pl.buffers[targetIdx]) {
      if (ctx.state !== 'running') {
        ctx.resume().then(performSwitch).catch(performSwitch);
      } else {
        performSwitch();
      }
    } else {
      this.ensureTrackDecoded(targetIdx, playlistId).then(() => {
        if (ctx.state !== 'running') {
          ctx.resume().then(performSwitch).catch(performSwitch);
        } else {
          performSwitch();
        }
      });
    }
  }

  stopBufferPlayback(fadeOutSec = 0.32) {
    if (!this.ctx || !this.musicGain || !this.isMusicRunning || !this.activeDeck) return;

    const deckToStop = this.activeDeck;
    const fadingToStop = Array.from(this.fadingDecks);
    this.fadingDecks.clear();

    this.saveActiveDeckOffset();

    this.clearCrossfadeMonitor();
    this.rampMusicGain(SILENT_GAIN, fadeOutSec);
    this.isMusicRunning = false;
    this.activeDeck = null;

    this.stopTimer = setTimeout(() => {
      this.stopDeck(deckToStop);
      fadingToStop.forEach((d) => this.stopDeck(d));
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

    const pl = this.getPlaylist(this.activePlaylist);
    const launch = () => {
      if (!this.unlocked || this.userMuted) return;
      const destGain = this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN;
      this.startBufferPlayback(destGain, 2.8);
    };

    if (pl.buffers[pl.currentTrackIdx]) {
      if (ctx.state !== 'running') {
        ctx.resume().then(launch).catch(launch);
      } else {
        launch();
      }
    } else {
      this.ensureTrackDecoded(pl.currentTrackIdx, this.activePlaylist).then(() => {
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

    const pl = this.getPlaylist(this.activePlaylist);
    if (this.userMuted) {
      this.userMuted = false;
      const destGain = this.hasActiveMedia() ? DUCKED_GAIN : TARGET_GAIN;
      if (pl.buffers[pl.currentTrackIdx]) {
        this.startBufferPlayback(destGain, 0.85);
      } else {
        this.ensureTrackDecoded(pl.currentTrackIdx, this.activePlaylist).then(() => {
          if (!this.userMuted) this.startBufferPlayback(destGain, 0.85);
        });
      }
    } else {
      this.userMuted = true;
      this.stopBufferPlayback(0.32);
    }
    this.emit();
  }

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
      } else if (this.getPlaylist().buffers[this.getPlaylist().currentTrackIdx]) {
        this.startBufferPlayback(DUCKED_GAIN, 0.38);
      }
    }
  }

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
    } else if (this.getPlaylist().buffers[this.getPlaylist().currentTrackIdx]) {
      this.startBufferPlayback(TARGET_GAIN, 1.05);
    }
    this.emit();
  }

  /**
   * Плавное приглушение фонового трека до 0.018 за 0.4 сек при запуске любого голосового
   * и автоматическая пауза другого голосового или видео/кружочка.
   */
  onVoicePlay(audioEl) {
    const prevVoice = this.activeVoice;
    const alreadyActive = prevVoice === audioEl;
    this.activeVoice = audioEl;

    if (prevVoice && prevVoice !== audioEl && !prevVoice.paused) {
      prevVoice.pause();
    }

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
      } else if (this.getPlaylist().buffers[this.getPlaylist().currentTrackIdx]) {
        this.startBufferPlayback(DUCKED_GAIN, 0.4);
      }
    }
  }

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
    } else if (this.getPlaylist().buffers[this.getPlaylist().currentTrackIdx]) {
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
