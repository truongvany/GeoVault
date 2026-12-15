/**
 * T3.4 — Procedural Web Audio API Sound Synthesizer (Zero external audio files).
 * Follows SKILL.md §5 and plans/phase-m3-scene-ui.md §4.
 */

import type { SfxMasterTune } from '../store/settingsStore';
import type { AudioEvent } from '../store/worldRuntime';
import type { ArtifactRarity, StratumId } from '../types/game';

export interface SharedAudioGraph {
  ctx: AudioContext;
  masterGain: GainNode;
  bgmGain: GainNode;
  ambienceGain: GainNode;
  sfxGain: GainNode;
  radarUiGain: GainNode;
  reverbSendGain: GainNode;
  analyser: AnalyserNode;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function jitter(range = 0.06): number {
  return 1 + (Math.random() * 2 - 1) * range;
}

export function decodeAudioDataCompat(
  ctx: AudioContext,
  rawBuffer: ArrayBuffer,
): Promise<AudioBuffer> {
  const copy = rawBuffer.slice(0);
  return new Promise<AudioBuffer>((resolve, reject) => {
    let settled = false;
    const onResolve = (decoded: AudioBuffer) => {
      if (settled) return;
      settled = true;
      resolve(decoded);
    };
    const onReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    try {
      const maybePromise = ctx.decodeAudioData(copy, onResolve, onReject);
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(onResolve, onReject);
      }
    } catch (err) {
      onReject(err);
    }
  });
}

function configureIosAudioSessionPlayback(): void {
  try {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore browsers without AudioSession API
  }
}

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  if ('ontouchstart' in window) return true;
  if (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0) return true;
  return false;
}

class SoundSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxToneFilter: BiquadFilterNode | null = null;
  private radarUiGain: GainNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.75;
  private bgmVolume = 0.42;
  private ambienceVolume = 0.52;
  private sfxVolume = 0.85;
  private radarUiVolume = 0.85;
  private caveReverbMix = 0.34;
  private sfxTune: SfxMasterTune = { pitchSemitones: 0, filterHz: 12000, punch: 1.0 };

  private unlockListenersBound = false;
  private unlockCallbacks = new Set<() => void>();
  private unlockNotified = false;
  private notifyingUnlock = false;
  private iosAudioWarmedUp = false;
  private stateChangeHandler: (() => void) | null = null;
  private gestureCleanup: (() => void) | null = null;
  private sampleCache = new Map<string, AudioBuffer>();
  private manifestLoading = false;
  private manifestLoaded = false;

  onAudioUnlocked(cb: () => void): () => void {
    this.unlockCallbacks.add(cb);
    return () => {
      this.unlockCallbacks.delete(cb);
    };
  }

  private createCaveImpulseResponse(ctx: AudioContext): AudioBuffer {
    const durationSec = 1.65;
    const length = Math.floor(ctx.sampleRate * durationSec);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.75);
        const white = Math.random() * 2 - 1;
        // Soft low-passed tail for warm limestone cave resonance
        last = last * 0.55 + white * 0.45;
        data[i] = last * decay * (ch === 0 ? 0.82 : 0.78);
      }
    }
    return ir;
  }

  /**
   * Lazily creates and unlocks the Web Audio API context inside a user gesture.
   * Safe in headless/SSR/Node environments (no-op if window/AudioContext unavailable).
   */
  unlockAudio(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    // Allow Web Audio on iOS 17+ Safari even if the physical iPhone Silent Switch is enabled
    configureIosAudioSessionPlayback();

    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = this.muted ? 0 : this.volume;

        const bgm = ctx.createGain();
        bgm.gain.value = this.bgmVolume;
        bgm.connect(master);

        const ambience = ctx.createGain();
        ambience.gain.value = this.ambienceVolume;
        ambience.connect(master);

        const sfxFilter = ctx.createBiquadFilter();
        sfxFilter.type = 'lowpass';
        sfxFilter.frequency.value = this.sfxTune.filterHz;

        const sfx = ctx.createGain();
        sfx.gain.value = this.sfxVolume * this.sfxTune.punch;
        sfx.connect(sfxFilter);
        sfxFilter.connect(master);

        const reverbSend = ctx.createGain();
        reverbSend.gain.value = this.caveReverbMix * 0.42;
        const convolver = ctx.createConvolver();
        convolver.buffer = this.createCaveImpulseResponse(ctx);
        sfxFilter.connect(reverbSend);
        reverbSend.connect(convolver);
        convolver.connect(master);

        const radarUi = ctx.createGain();
        radarUi.gain.value = this.radarUiVolume;
        radarUi.connect(master);

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 12;
        comp.ratio.value = 8;
        comp.attack.value = 0.003;
        comp.release.value = 0.15;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.82;

        master.connect(comp);
        comp.connect(analyser);
        analyser.connect(ctx.destination);

        this.ctx = ctx;
        this.masterGain = master;
        this.bgmGain = bgm;
        this.ambienceGain = ambience;
        this.sfxGain = sfx;
        this.sfxToneFilter = sfxFilter;
        this.radarUiGain = radarUi;
        this.reverbSendGain = reverbSend;
        this.analyser = analyser;
        this.whiteNoiseBuffer = this.createNoiseBuffer(ctx, 'white');
        this.brownNoiseBuffer = this.createNoiseBuffer(ctx, 'brown');

        // Track AudioContext state transitions (e.g. mobile 'interrupted' / 'suspended' -> 'running')
        const onStateChange = () => {
          if (!this.ctx) return;
          if (this.ctx.state === 'running') {
            this.notifyUnlockedOnce();
            void this.preloadStudioSamples();
          } else {
            this.unlockNotified = false;
          }
        };
        this.stateChangeHandler = onStateChange;
        ctx.addEventListener?.('statechange', onStateChange);
      } catch {
        return;
      }
    }

    // On iOS/mobile touch browsers, play a 1-frame silent buffer inside a gesture to wake the audio bus
    if (this.ctx && !this.iosAudioWarmedUp && isTouchDevice()) {
      try {
        const silent = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
        this.iosAudioWarmedUp = true;
      } catch {
        // Ignore if context cannot start silent warmup yet
      }
    }

    // Handle BOTH 'suspended' and iOS Safari 'interrupted' states without ever deadlocking resume()
    const state = this.ctx?.state as string | undefined;
    if (this.ctx && state && state !== 'running' && state !== 'closed') {
      this.unlockNotified = false;
      try {
        const resumeResult = this.ctx.resume();
        if (resumeResult && typeof resumeResult.then === 'function') {
          void resumeResult
            .then(() => {
              if (this.ctx && this.ctx.state === 'running') {
                this.notifyUnlockedOnce();
                void this.preloadStudioSamples();
              }
            })
            .catch(() => {});
        }
      } catch {
        // Ignore synchronous resume rejection
      }
    } else if (this.ctx && this.ctx.state === 'running') {
      this.notifyUnlockedOnce();
      void this.preloadStudioSamples();
    }
  }

  private notifyUnlockedOnce(): void {
    if (this.unlockNotified || this.notifyingUnlock) return;
    this.unlockNotified = true;
    this.notifyingUnlock = true;
    try {
      for (const cb of Array.from(this.unlockCallbacks)) {
        try {
          cb();
        } catch {
          // Ignore callback failures
        }
      }
    } finally {
      this.notifyingUnlock = false;
    }
  }

  getAudioGraph(): SharedAudioGraph | null {
    if (
      !this.ctx ||
      !this.masterGain ||
      !this.bgmGain ||
      !this.ambienceGain ||
      !this.sfxGain ||
      !this.radarUiGain ||
      !this.reverbSendGain ||
      !this.analyser
    ) {
      return null;
    }
    return {
      ctx: this.ctx,
      masterGain: this.masterGain,
      bgmGain: this.bgmGain,
      ambienceGain: this.ambienceGain,
      sfxGain: this.sfxGain,
      radarUiGain: this.radarUiGain,
      reverbSendGain: this.reverbSendGain,
      analyser: this.analyser,
    };
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  getCachedSample(key: string): AudioBuffer | null {
    return this.sampleCache.get(key) ?? null;
  }

  /** Lazily loads mastered studio SFX MP3 pack from `/audio/manifest.json` (seamless procedural fallback). */
  async preloadStudioSamples(): Promise<void> {
    if (this.manifestLoaded || this.manifestLoading) return;
    if (typeof window === 'undefined' || typeof fetch === 'undefined' || !this.ctx) return;
    this.manifestLoading = true;
    try {
      const res = await fetch('/audio/manifest.json');
      if (!res.ok) return;
      const manifest = (await res.json()) as {
        sfx?: Record<string, { url: string }>;
      };
      const entries = Object.entries(manifest.sfx ?? {});
      await Promise.all(
        entries.map(async ([key, meta]) => {
          if (!meta?.url || !this.ctx) return;
          try {
            const r = await fetch(meta.url);
            if (!r.ok) return;
            const buf = await r.arrayBuffer();
            if (!this.ctx) return;
            const decoded = await decodeAudioDataCompat(this.ctx, buf);
            this.sampleCache.set(key, decoded);
          } catch {
            // Keep procedural fallback for this sample
          }
        }),
      );
      this.manifestLoaded = true;
    } catch {
      // Offline / missing manifest -> procedural fallback stays active
    } finally {
      this.manifestLoading = false;
    }
  }

  private playMasteredSample(key: string, gainScale = 0.85, jitterRange = 0.04): boolean {
    const buf = this.sampleCache.get(key);
    const g = this.getReadyGraph('sfx');
    if (!buf || !g) return false;

    const src = g.ctx.createBufferSource();
    src.buffer = buf;
    const pitchMul = Math.pow(2, this.sfxTune.pitchSemitones / 12) * jitter(jitterRange);
    src.playbackRate.setValueAtTime(Math.max(0.5, Math.min(2.0, pitchMul)), g.ctx.currentTime);

    const gain = g.ctx.createGain();
    gain.gain.setValueAtTime(gainScale, g.ctx.currentTime);
    src.connect(gain);
    gain.connect(g.out);
    src.start(g.ctx.currentTime);
    return true;
  }

  /**
   * Binds lightweight capture-phase gesture & visibility listeners so AudioContext unlocks reliably
   * on Desktop, iOS Safari (touchend/click), and Android Chrome, and auto-recovers after fullscreen
   * or orientation transitions.
   */
  bindAutoUnlock(): void {
    if (typeof window === 'undefined' || this.unlockListenersBound) return;
    this.unlockListenersBound = true;

    const onGesture = () => {
      // Ultra-fast O(1) path once audio is already running and unlocked
      if (this.ctx && this.ctx.state === 'running' && this.unlockNotified) {
        return;
      }
      this.unlockAudio();
    };

    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden && this.ctx) {
        if ((this.ctx.state as string) !== 'running') {
          this.unlockAudio();
        }
      }
    };

    const opts: AddEventListenerOptions = { capture: true, passive: true };
    const events: ReadonlyArray<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'touchend',
      'click',
      'keydown',
    ];
    for (const evt of events) {
      window.addEventListener(evt, onGesture, opts);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    this.gestureCleanup = () => {
      for (const evt of events) {
        window.removeEventListener(evt, onGesture, opts);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(vol: number): void {
    this.volume = clamp01(vol);
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  setChannelVolumes(volumes: {
    master?: number;
    bgm?: number;
    ambience?: number;
    sfx?: number;
    radarUi?: number;
  }): void {
    if (volumes.master !== undefined) {
      this.volume = clamp01(volumes.master);
      if (this.masterGain && this.ctx && !this.muted) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
      }
    }
    if (volumes.bgm !== undefined) {
      this.bgmVolume = clamp01(volumes.bgm);
      if (this.bgmGain && this.ctx) {
        this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.04);
      }
    }
    if (volumes.ambience !== undefined) {
      this.ambienceVolume = clamp01(volumes.ambience);
      if (this.ambienceGain && this.ctx) {
        this.ambienceGain.gain.setTargetAtTime(this.ambienceVolume, this.ctx.currentTime, 0.04);
      }
    }
    if (volumes.sfx !== undefined) {
      this.sfxVolume = clamp01(volumes.sfx);
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(
          this.sfxVolume * this.sfxTune.punch,
          this.ctx.currentTime,
          0.015,
        );
      }
    }
    if (volumes.radarUi !== undefined) {
      this.radarUiVolume = clamp01(volumes.radarUi);
      if (this.radarUiGain && this.ctx) {
        this.radarUiGain.gain.setTargetAtTime(this.radarUiVolume, this.ctx.currentTime, 0.015);
      }
    }
  }

  setStudioTuning(params: {
    pitchSemitones?: number;
    filterHz?: number;
    punch?: number;
    caveReverbMix?: number;
  }): void {
    if (params.pitchSemitones !== undefined) {
      this.sfxTune = {
        ...this.sfxTune,
        pitchSemitones: Math.max(-6, Math.min(6, params.pitchSemitones)),
      };
    }
    if (params.filterHz !== undefined) {
      this.sfxTune = {
        ...this.sfxTune,
        filterHz: Math.max(1200, Math.min(16000, params.filterHz)),
      };
      if (this.sfxToneFilter && this.ctx) {
        this.sfxToneFilter.frequency.setTargetAtTime(
          this.sfxTune.filterHz,
          this.ctx.currentTime,
          0.02,
        );
      }
    }
    if (params.punch !== undefined) {
      this.sfxTune = {
        ...this.sfxTune,
        punch: Math.max(0.5, Math.min(1.5, params.punch)),
      };
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(
          this.sfxVolume * this.sfxTune.punch,
          this.ctx.currentTime,
          0.02,
        );
      }
    }
    if (params.caveReverbMix !== undefined) {
      this.caveReverbMix = clamp01(params.caveReverbMix);
      if (this.reverbSendGain && this.ctx) {
        this.reverbSendGain.gain.setTargetAtTime(
          this.caveReverbMix * 0.42,
          this.ctx.currentTime,
          0.03,
        );
      }
    }
  }

  /** Ceremonial Ngoc Lu Bronze Drum signature hit (Hub Intro & Sound Studio). */
  playBronzeDrumHero(): void {
    this.unlockAudio();
    if (this.playMasteredSample('sfx_bronze_drum_hero', 0.9, 0.015)) return;
    this.playTestTone();
  }

  /** Plays a velvety warm Fmaj9 Rhodes chord so users test volume gently with zero harshness. */
  playTestTone(): void {
    this.unlockAudio();
    if (this.playMasteredSample('sfx_clay_buffer', 0.85, 0.0)) return;
    const sfx = this.getReadyGraph('sfx');
    if (sfx) {
      [174.61, 220.0, 261.63, 329.63, 392.0].forEach((freq, idx) => {
        this.playTone({
          ...sfx,
          type: 'sine',
          freqStart: freq,
          durationSec: 1.5,
          gainPeak: 0.12,
          delaySec: idx * 0.06,
          attackSec: 0.02,
          lowpassHz: 1400,
        });
      });
    }
  }

  private getReadyGraph(channel: 'sfx' | 'radar_ui' = 'sfx'): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted) return null;
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return null;
    }
    const out =
      channel === 'radar_ui'
        ? (this.radarUiGain ?? this.masterGain)
        : (this.sfxGain ?? this.masterGain);
    return { ctx: this.ctx, out };
  }

  private createNoiseBuffer(ctx: AudioContext, kind: 'white' | 'brown'): AudioBuffer {
    const length = ctx.sampleRate; // 1.0s reusable buffer
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (kind === 'white') {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = Math.max(-1, Math.min(1, lastOut * 3.5));
      }
    }
    return buffer;
  }

  private playNoiseBurst(params: {
    ctx: AudioContext;
    out: GainNode;
    kind: 'white' | 'brown';
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    durationSec: number;
    gainPeak: number;
    delaySec?: number;
    attackSec?: number;
  }): void {
    const buffer = params.kind === 'white' ? this.whiteNoiseBuffer : this.brownNoiseBuffer;
    if (!buffer) return;

    const now = params.ctx.currentTime + (params.delaySec ?? 0);
    const src = params.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = params.ctx.createBiquadFilter();
    filter.type = params.filterType;
    filter.frequency.setValueAtTime(params.freqStart, now);
    if (params.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(20, params.freqEnd),
        now + params.durationSec,
      );
    }
    if (params.q !== undefined) {
      filter.Q.setValueAtTime(params.q, now);
    }

    const gain = params.ctx.createGain();
    const atk = params.attackSec ?? 0.004;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(params.gainPeak, now + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + params.durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(params.out);

    const offset = Math.random() * 0.45;
    src.start(now, offset, params.durationSec + 0.02);
  }

  private playTone(params: {
    ctx: AudioContext;
    out: GainNode;
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    durationSec: number;
    gainPeak: number;
    delaySec?: number;
    attackSec?: number;
    lowpassHz?: number;
  }): void {
    const now = params.ctx.currentTime + (params.delaySec ?? 0);
    const osc = params.ctx.createOscillator();
    osc.type = params.type;
    osc.frequency.setValueAtTime(params.freqStart, now);
    if (params.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, params.freqEnd),
        now + params.durationSec,
      );
    }

    const gain = params.ctx.createGain();
    const atk = params.attackSec ?? 0.004;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(params.gainPeak, now + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + params.durationSec);

    if (params.lowpassHz !== undefined) {
      const lp = params.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(params.lowpassHz, now);
      osc.connect(lp);
      lp.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(params.out);
    osc.start(now);
    osc.stop(now + params.durationSec + 0.02);
  }

  /** Stratum-differentiated pickaxe strike sound (SKILL.md §5 — Hybrid Mastered + Procedural). */
  playDigHit(stratumId: StratumId = 'alluvial_sand'): void {
    const sampleByStratum: Partial<Record<StratumId, string>> = {
      alluvial_sand: 'sfx_dig_alluvial',
      rammed_earth: 'sfx_dig_rammed',
      ancient_limestone: 'sfx_dig_limestone',
      sealed_monolith: 'sfx_dig_monolith',
    };
    const key = sampleByStratum[stratumId];
    if (key && this.playMasteredSample(key, 0.86, 0.05)) {
      return;
    }

    const g = this.getReadyGraph();
    if (!g) return;
    const j = jitter(0.06) * Math.pow(2, this.sfxTune.pitchSemitones / 12);

    switch (stratumId) {
      case 'alluvial_sand':
        // Soft sandy rustle ("xột xoạt")
        this.playNoiseBurst({
          ...g,
          kind: 'white',
          filterType: 'bandpass',
          freqStart: 1200 * j,
          q: 0.8,
          durationSec: 0.09,
          gainPeak: 0.28,
        });
        break;

      case 'rammed_earth':
        // Heavy earthen thud ("bụp")
        this.playNoiseBurst({
          ...g,
          kind: 'brown',
          filterType: 'lowpass',
          freqStart: 420 * j,
          durationSec: 0.11,
          gainPeak: 0.36,
        });
        this.playTone({
          ...g,
          type: 'sine',
          freqStart: 110 * j,
          freqEnd: 45 * j,
          durationSec: 0.11,
          gainPeak: 0.34,
        });
        break;

      case 'ancient_limestone':
        // Crisp rock knock ("cốc")
        this.playNoiseBurst({
          ...g,
          kind: 'white',
          filterType: 'bandpass',
          freqStart: 2400 * j,
          q: 1.2,
          durationSec: 0.055,
          gainPeak: 0.24,
        });
        this.playTone({
          ...g,
          type: 'triangle',
          freqStart: 680 * j,
          freqEnd: 260 * j,
          durationSec: 0.075,
          gainPeak: 0.32,
        });
        break;

      case 'sealed_monolith':
        // Sharp metallic spark ring ("KENG!")
        this.playTone({
          ...g,
          type: 'sine',
          freqStart: 1420 * j,
          freqEnd: 1380 * j,
          durationSec: 0.22,
          gainPeak: 0.26,
        });
        this.playTone({
          ...g,
          type: 'triangle',
          freqStart: 2890 * j,
          freqEnd: 2740 * j,
          durationSec: 0.19,
          gainPeak: 0.22,
        });
        this.playNoiseBurst({
          ...g,
          kind: 'white',
          filterType: 'highpass',
          freqStart: 4500 * j,
          durationSec: 0.065,
          gainPeak: 0.2,
        });
        break;

      case 'bedrock':
        // Dull unbreakable clang
        this.playTone({
          ...g,
          type: 'square',
          freqStart: 175 * j,
          freqEnd: 140 * j,
          durationSec: 0.095,
          gainPeak: 0.18,
          lowpassHz: 600,
        });
        this.playTone({
          ...g,
          type: 'sine',
          freqStart: 295 * j,
          freqEnd: 220 * j,
          durationSec: 0.095,
          gainPeak: 0.18,
        });
        break;

      default:
        this.playNoiseBurst({
          ...g,
          kind: 'brown',
          filterType: 'lowpass',
          freqStart: 600 * j,
          durationSec: 0.08,
          gainPeak: 0.22,
        });
        break;
    }
  }

  /** Voxel pocket break / crumble sound. */
  playDigCarve(stratumId: StratumId = 'alluvial_sand'): void {
    const g = this.getReadyGraph();
    if (!g) return;
    const j = jitter(0.06);
    const freqMap: Record<StratumId, number> = {
      air: 320,
      alluvial_sand: 540,
      rammed_earth: 340,
      ancient_limestone: 460,
      sealed_monolith: 620,
      preservation_clay: 380,
      bedrock: 240,
    };

    this.playNoiseBurst({
      ...g,
      kind: 'brown',
      filterType: 'lowpass',
      freqStart: (freqMap[stratumId] ?? 320) * j,
      freqEnd: 120,
      durationSec: 0.18,
      gainPeak: 0.42,
    });
    this.playDigHit(stratumId);
  }

  /** 1st pickaxe hit on preservation_clay — soft thud + gentle golden warning chime. */
  playClayBufferWarning(): void {
    if (this.playMasteredSample('sfx_clay_buffer', 0.9, 0.02)) return;
    const g = this.getReadyGraph();
    if (!g) return;

    this.playTone({
      ...g,
      type: 'sine',
      freqStart: 260,
      freqEnd: 180,
      durationSec: 0.13,
      gainPeak: 0.34,
    });
    this.playTone({
      ...g,
      type: 'sine',
      freqStart: 523.25,
      durationSec: 0.14,
      gainPeak: 0.22,
      delaySec: 0.06,
    });
    this.playTone({
      ...g,
      type: 'sine',
      freqStart: 659.25,
      durationSec: 0.2,
      gainPeak: 0.22,
      delaySec: 0.14,
    });
  }

  /** Subsequent pickaxe hits on clay reducing chest integrity. */
  playClayDamage(): void {
    const g = this.getReadyGraph();
    if (!g) return;

    this.playTone({
      ...g,
      type: 'sawtooth',
      freqStart: 340 * jitter(0.04),
      freqEnd: 140,
      durationSec: 0.18,
      gainPeak: 0.26,
      lowpassHz: 900,
    });
  }

  /** Gentle bristle brush sweep sound while cleaning clay with Trowel & Brush ([2]). */
  playBrushSweep(): void {
    const g = this.getReadyGraph();
    if (!g) return;

    this.playNoiseBurst({
      ...g,
      kind: 'white',
      filterType: 'bandpass',
      freqStart: 2800 * jitter(0.08),
      q: 1.4,
      durationSec: 0.14,
      gainPeak: 0.14,
      attackSec: 0.035,
    });
  }

  /** Warm celebratory arpeggio when chest clay reaches 0% and chest enters backpack. */
  playChestExtracted(): void {
    const g = this.getReadyGraph();
    if (!g) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({
        ...g,
        type: i % 2 === 0 ? 'sine' : 'triangle',
        freqStart: notes[i],
        durationSec: 0.22,
        gainPeak: 0.2,
        delaySec: i * 0.065,
      });
    }
  }

  /** Crisp GPR sonar "pip" beep scaling pitch 680Hz (far) .. 1560Hz (right next to chest). */
  playRadarPing(proximity = 0.5): void {
    const g = this.getReadyGraph('radar_ui');
    if (!g) return;
    const p = clamp01(proximity);
    const freq = 680 + p * (1560 - 680);
    const dur = 0.068 - p * 0.016; // Tighter, snappier pip as player gets closer
    const peakGain = 0.28 + p * 0.1;

    // Primary crisp sonar sine pip
    this.playTone({
      ...g,
      type: 'sine',
      freqStart: freq,
      freqEnd: freq * 1.015,
      durationSec: dur,
      gainPeak: peakGain,
      attackSec: 0.0025,
    });
    // Subtle high harmonic ping so the pip stays unmistakable on all speakers
    this.playTone({
      ...g,
      type: 'triangle',
      freqStart: freq * 2,
      freqEnd: freq * 1.98,
      durationSec: dur * 0.65,
      gainPeak: 0.065 + p * 0.035,
      attackSec: 0.002,
    });
  }

  /** Crisp Ancient Gold Coin / Shard pickup chime ("leng keng"). */
  playCoinDrop(isShard = false): void {
    const g = this.getReadyGraph();
    if (!g) return;
    const j = jitter(0.03);

    this.playTone({
      ...g,
      type: 'sine',
      freqStart: 1318.5 * j,
      durationSec: 0.11,
      gainPeak: 0.22,
    });
    this.playTone({
      ...g,
      type: 'sine',
      freqStart: 1760 * j,
      durationSec: 0.14,
      gainPeak: 0.24,
      delaySec: 0.05,
    });
    if (isShard) {
      this.playTone({
        ...g,
        type: 'triangle',
        freqStart: 2637 * j,
        durationSec: 0.18,
        gainPeak: 0.16,
        delaySec: 0.09,
      });
    }
  }

  /** Accelerating piezo tick during bomb 2.5s countdown. */
  playBombTick(progress = 0): void {
    const g = this.getReadyGraph();
    if (!g) return;
    const freq = 880 + clamp01(progress) * 660;
    this.playTone({
      ...g,
      type: 'sine',
      freqStart: freq,
      durationSec: 0.045,
      gainPeak: 0.2,
    });
  }

  /** Micro bomb / Seismic bomb detonation boom. */
  playBombExplode(isSeismic = false): void {
    if (isSeismic && this.playMasteredSample('sfx_bomb_seismic', 0.95, 0.03)) return;
    const g = this.getReadyGraph();
    if (!g) return;
    const dur = isSeismic ? 0.78 : 0.56;

    this.playTone({
      ...g,
      type: 'sine',
      freqStart: isSeismic ? 135 : 120,
      freqEnd: isSeismic ? 24 : 28,
      durationSec: dur,
      gainPeak: isSeismic ? 0.58 : 0.48,
    });
    this.playNoiseBurst({
      ...g,
      kind: 'brown',
      filterType: 'lowpass',
      freqStart: isSeismic ? 820 : 650,
      freqEnd: 110,
      durationSec: dur,
      gainPeak: isSeismic ? 0.55 : 0.46,
    });
  }

  /** Unboxing fanfare scaled by artifact rarity. */
  playUnboxFanfare(rarity: ArtifactRarity = 'common'): void {
    if (rarity === 'legendary' && this.playMasteredSample('sfx_unbox_legendary', 0.92, 0.01)) {
      return;
    }
    const g = this.getReadyGraph();
    if (!g) return;

    if (rarity === 'common') {
      this.playTone({ ...g, type: 'sine', freqStart: 523.25, durationSec: 0.2, gainPeak: 0.2 });
      this.playTone({
        ...g,
        type: 'sine',
        freqStart: 659.25,
        durationSec: 0.3,
        gainPeak: 0.22,
        delaySec: 0.11,
      });
      return;
    }

    if (rarity === 'rare') {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        this.playTone({
          ...g,
          type: 'triangle',
          freqStart: f,
          durationSec: 0.28,
          gainPeak: 0.22,
          delaySec: idx * 0.09,
        });
      });
      return;
    }

    if (rarity === 'epic') {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((f, idx) => {
        this.playTone({
          ...g,
          type: idx === 3 ? 'triangle' : 'sawtooth',
          freqStart: f,
          durationSec: 0.36,
          gainPeak: 0.18,
          delaySec: idx * 0.09,
          lowpassHz: 2400,
        });
      });
      return;
    }

    // Legendary: Vietnamese pentatonic chime + resonant bronze drum base
    this.playTone({
      ...g,
      type: 'sine',
      freqStart: 196,
      freqEnd: 184,
      durationSec: 0.95,
      gainPeak: 0.32,
    });
    const pentatonic = [392, 440, 523.25, 659.25, 783.99, 1046.5];
    pentatonic.forEach((f, idx) => {
      this.playTone({
        ...g,
        type: 'triangle',
        freqStart: f,
        durationSec: 0.45,
        gainPeak: 0.2,
        delaySec: idx * 0.085,
      });
    });
  }

  playToolSwitch(): void {
    const g = this.getReadyGraph('radar_ui');
    if (!g) return;
    this.playTone({
      ...g,
      type: 'triangle',
      freqStart: 320,
      freqEnd: 480,
      durationSec: 0.055,
      gainPeak: 0.14,
    });
  }

  playFlashlightToggle(): void {
    const g = this.getReadyGraph();
    if (!g) return;
    this.playTone({
      ...g,
      type: 'square',
      freqStart: 1100,
      freqEnd: 720,
      durationSec: 0.03,
      gainPeak: 0.12,
      lowpassHz: 1800,
    });
  }

  playPlaceTool(): void {
    const g = this.getReadyGraph();
    if (!g) return;
    this.playTone({
      ...g,
      type: 'triangle',
      freqStart: 240,
      freqEnd: 380,
      durationSec: 0.085,
      gainPeak: 0.2,
    });
  }

  playSprayUse(): void {
    const g = this.getReadyGraph();
    if (!g) return;
    this.playNoiseBurst({
      ...g,
      kind: 'white',
      filterType: 'highpass',
      freqStart: 3200 * jitter(0.05),
      durationSec: 0.16,
      gainPeak: 0.18,
      attackSec: 0.015,
    });
  }

  playUiClick(): void {
    if (this.muted) return;
    if (!this.ctx || this.ctx.state !== 'running') {
      this.unlockAudio();
    }
    const g = this.getReadyGraph('radar_ui');
    if (!g) return;
    this.playTone({
      ...g,
      type: 'sine',
      freqStart: 680,
      freqEnd: 820,
      durationSec: 0.04,
      gainPeak: 0.12,
    });
  }

  /** Dispatches a single AudioEvent from worldRuntime.audioQueue. */
  playEvent(ev: AudioEvent): void {
    switch (ev.kind) {
      case 'dig_hit':
        this.playDigHit(ev.stratumId);
        break;
      case 'dig_carve':
        this.playDigCarve(ev.stratumId);
        break;
      case 'clay_buffer':
        this.playClayBufferWarning();
        break;
      case 'clay_damage':
        this.playClayDamage();
        break;
      case 'brush_sweep':
        this.playBrushSweep();
        break;
      case 'chest_extracted':
        this.playChestExtracted();
        break;
      case 'radar_ping':
        this.playRadarPing(ev.proximity);
        break;
      case 'coin_drop':
        this.playCoinDrop(false);
        break;
      case 'shard_drop':
        this.playCoinDrop(true);
        break;
      case 'bomb_tick':
        this.playBombTick(ev.progress);
        break;
      case 'bomb_explode':
        this.playBombExplode(ev.isSeismic);
        break;
      case 'unbox_fanfare':
        this.playUnboxFanfare(ev.rarity);
        break;
      case 'tool_switch':
        this.playToolSwitch();
        break;
      case 'flashlight_toggle':
        this.playFlashlightToggle();
        break;
      case 'ladder_place':
      case 'illuminator_place':
        this.playPlaceTool();
        break;
      case 'spray_use':
        this.playSprayUse();
        break;
      case 'ui_click':
        this.playUiClick();
        break;
    }
  }

  /** Soft parchment / chronicle page-turn rustle for the Story Reader. */
  playStoryPageTurn(): void {
    const g = this.getReadyGraph('radar_ui');
    if (!g) return;
    this.playNoiseBurst({
      ...g,
      kind: 'white',
      filterType: 'bandpass',
      freqStart: 2100,
      freqEnd: 1100,
      q: 1.6,
      durationSec: 0.14,
      gainPeak: 0.09,
      attackSec: 0.02,
    });
  }

  /** Warm bronze bell chime when completing a 3-act historical story (+KP). */
  playStoryChime(): void {
    const g = this.getReadyGraph('radar_ui');
    if (!g) return;
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 warm harmonic triad
    notes.forEach((freq, i) => {
      const start = g.ctx.currentTime + i * 0.08;
      const osc = g.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const gain = g.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
      osc.connect(gain);
      gain.connect(g.out);
      osc.start(start);
      osc.stop(start + 0.75);
    });
  }

  /** Drains and plays a batch of queued AudioEvents. */
  drainRuntimeAudio(events: readonly AudioEvent[]): void {
    for (let i = 0; i < events.length; i++) {
      this.playEvent(events[i]);
    }
  }

  dispose(): void {
    if (this.gestureCleanup) {
      this.gestureCleanup();
      this.gestureCleanup = null;
    }
    if (this.ctx) {
      if (this.stateChangeHandler) {
        this.ctx.removeEventListener?.('statechange', this.stateChangeHandler);
        this.stateChangeHandler = null;
      }
      void Promise.resolve(this.ctx.close?.()).catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.bgmGain = null;
      this.ambienceGain = null;
      this.sfxGain = null;
      this.sfxToneFilter = null;
      this.radarUiGain = null;
      this.reverbSendGain = null;
      this.analyser = null;
      this.whiteNoiseBuffer = null;
      this.brownNoiseBuffer = null;
    }
    this.unlockListenersBound = false;
    this.unlockNotified = false;
    this.notifyingUnlock = false;
    this.iosAudioWarmedUp = false;
    this.manifestLoading = false;
    this.manifestLoaded = false;
    this.sampleCache.clear();
  }
}

export const soundSynth = new SoundSynth();
