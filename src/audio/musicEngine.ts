/**
 * musicEngine.ts — GeoVault Hybrid BGM Crossfade Engine, Depth-Reactive Cave Ambience
 * & Real-Time 4-Layer Vietnamese Heritage Sequencer (for GeoVault Sound Studio).
 *
 * Shares the single Web Audio graph owned by `soundSynth` (zero duplicate AudioContexts).
 */

import {
  AMBIENCE_CAVE_URL,
  BGM_SCENE_BY_ID,
  type BgmSceneId,
} from '../data/audioCatalog';
import { decodeAudioDataCompat, soundSynth } from './soundSynth';

export interface StudioLayerMix {
  drum: number; // 0..1
  melody: number; // 0..1
  pad: number; // 0..1
  ambience: number; // 0..1
}

export type StudioPlaybackMode = 'master' | 'sequencer';

class MusicEngine {
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingUrls = new Map<string, Promise<AudioBuffer | null>>();
  private failedUrls = new Set<string>();

  // Game BGM crossfade state
  private activeSceneId: BgmSceneId | null = null;
  private loadingSceneId: BgmSceneId | null = null;
  private sceneRequestToken = 0;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeSourceGain: GainNode | null = null;
  private pendingSceneId: BgmSceneId | null = null;
  private narrationDucked = false;

  // Cave Depth Ambience loop state
  private ambSource: AudioBufferSourceNode | null = null;
  private ambDepthGain: GainNode | null = null;
  private loadingAmbience = false;
  private ambRequestToken = 0;
  private currentDepthM = 0;

  // Interactive Studio Sequencer state
  private studioActive = false;
  private studioMode: StudioPlaybackMode = 'master';
  private studioSceneId: BgmSceneId = 'hub';
  private studioBpm = 72;
  private studioLayers: StudioLayerMix = {
    drum: 0.85,
    melody: 0.85,
    pad: 0.78,
    ambience: 0.35,
  };
  private seqTimerId: number | null = null;
  private seqStep = 0;
  private padOscs: Array<{ osc: OscillatorNode; gain: GainNode }> = [];

  private loadAudioBuffer(url: string): Promise<AudioBuffer | null> {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return Promise.resolve(null);
    }
    const cached = this.bufferCache.get(url);
    if (cached) return Promise.resolve(cached);
    if (this.failedUrls.has(url)) return Promise.resolve(null);
    const inflight = this.loadingUrls.get(url);
    if (inflight) return inflight;

    const initialGraph = soundSynth.getAudioGraph();
    if (!initialGraph) return Promise.resolve(null);

    let resolveBuffer!: (buf: AudioBuffer | null) => void;
    const promise = new Promise<AudioBuffer | null>((resolve) => {
      resolveBuffer = resolve;
    });
    // Register in-flight promise BEFORE any synchronous work or fetch call
    this.loadingUrls.set(url, promise);

    void (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          if (res.status === 404 || res.status === 410) {
            this.failedUrls.add(url);
          }
          resolveBuffer(null);
          return;
        }
        const arr = await res.arrayBuffer();
        const graph = soundSynth.getAudioGraph();
        if (!graph) {
          resolveBuffer(null);
          return;
        }
        const decoded = await decodeAudioDataCompat(graph.ctx, arr);
        this.bufferCache.set(url, decoded);
        resolveBuffer(decoded);
      } catch {
        // Keep retryable on transient mobile network or suspended-context hiccups
        resolveBuffer(null);
      } finally {
        this.loadingUrls.delete(url);
      }
    })();

    return promise;
  }

  /** Called on user gesture or screen change to resume any deferred BGM scene. */
  syncResumePending(): void {
    const graph = soundSynth.getAudioGraph();
    if (!graph || graph.ctx.state !== 'running') return;
    if (
      !this.studioActive &&
      this.pendingSceneId &&
      this.pendingSceneId !== this.activeSceneId &&
      this.pendingSceneId !== this.loadingSceneId
    ) {
      void this.startSceneTrack(this.pendingSceneId);
    }
    if (!this.studioActive && this.currentDepthM > 2 && !this.ambSource && !this.loadingAmbience) {
      void this.ensureAmbienceRunning();
    }
  }

  /** Crossfades smoothly into a mastered looping BGM track for the active game screen/chapter. */
  setGameScene(sceneId: BgmSceneId | null): void {
    this.pendingSceneId = sceneId;
    if (this.studioActive) return;

    if (sceneId === null) {
      this.stopGameBgm(0.6);
      this.stopAmbience(0.5);
      return;
    }

    if ((sceneId === this.activeSceneId && this.activeSource) || sceneId === this.loadingSceneId) {
      return;
    }

    const graph = soundSynth.getAudioGraph();
    if (!graph || graph.ctx.state !== 'running') {
      // Wait for first user gesture to unlock AudioContext
      return;
    }

    void this.startSceneTrack(sceneId);
  }

  private async startSceneTrack(sceneId: BgmSceneId): Promise<void> {
    const scene = BGM_SCENE_BY_ID[sceneId];
    if (!scene) return;
    if (this.loadingSceneId === sceneId) return;
    if (this.activeSceneId === sceneId && this.activeSource) return;

    const requestToken = ++this.sceneRequestToken;
    this.loadingSceneId = sceneId;

    try {
      const buf = await this.loadAudioBuffer(scene.fileUrl);
      if (!buf) return;
      // Guard against stale async completion or newer track request
      if (this.sceneRequestToken !== requestToken) return;
      if (!this.studioActive && this.pendingSceneId !== sceneId) return;
      if (this.studioActive && (this.studioMode !== 'master' || this.studioSceneId !== sceneId)) {
        return;
      }

      const graph = soundSynth.getAudioGraph();
      if (!graph || graph.ctx.state !== 'running') return;

      const now = graph.ctx.currentTime;
      const fadeSec = 0.9;

      // Fade out previous track cleanly
      if (this.activeSource && this.activeSourceGain) {
        const oldSrc = this.activeSource;
        const oldGain = this.activeSourceGain;
        try {
          oldGain.gain.cancelScheduledValues(now);
          oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
          oldGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
          oldSrc.stop(now + fadeSec + 0.05);
        } catch {
          // Ignore already-stopped source
        }
      }

      const src = graph.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const gain = graph.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(this.narrationDucked ? 0.28 : 1.0, now + fadeSec);

      src.connect(gain);
      gain.connect(graph.bgmGain);
      src.start(now);

      this.activeSource = src;
      this.activeSourceGain = gain;
      this.activeSceneId = sceneId;
    } finally {
      if (this.sceneRequestToken === requestToken && this.loadingSceneId === sceneId) {
        this.loadingSceneId = null;
      }
    }
  }

  stopGameBgm(fadeSec = 0.4): void {
    this.sceneRequestToken++;
    this.loadingSceneId = null;
    const graph = soundSynth.getAudioGraph();
    if (this.activeSource && this.activeSourceGain && graph) {
      const now = graph.ctx.currentTime;
      const src = this.activeSource;
      const gain = this.activeSourceGain;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
        src.stop(now + fadeSec + 0.05);
      } catch {
        // Ignore already-stopped source
      }
    }
    this.activeSource = null;
    this.activeSourceGain = null;
    this.activeSceneId = null;
  }

  /** Scales deep-cave ambience volume & echo smoothly based on excavation depth (0m..41m). */
  setCaveDepth(depthMeters: number): void {
    const clamped = Math.max(0, Math.min(41, depthMeters));
    this.currentDepthM = clamped;
    const depthRatio = Math.max(0, Math.min(1, (clamped - 2) / 26));

    if (depthRatio <= 0.02) {
      if (this.ambDepthGain) {
        const graph = soundSynth.getAudioGraph();
        if (graph) {
          this.ambDepthGain.gain.setTargetAtTime(0.0001, graph.ctx.currentTime, 0.25);
        }
      }
      return;
    }

    const graph = soundSynth.getAudioGraph();
    if (!graph || graph.ctx.state !== 'running') return;

    if (!this.ambSource && !this.loadingAmbience) {
      void this.ensureAmbienceRunning();
    } else if (this.ambDepthGain) {
      this.ambDepthGain.gain.setTargetAtTime(depthRatio, graph.ctx.currentTime, 0.25);
    }
  }

  private async ensureAmbienceRunning(): Promise<void> {
    if (this.ambSource || this.loadingAmbience) return;
    const requestToken = ++this.ambRequestToken;
    this.loadingAmbience = true;
    try {
      const buf = await this.loadAudioBuffer(AMBIENCE_CAVE_URL);
      if (!buf || this.ambSource || this.ambRequestToken !== requestToken) return;

      const graph = soundSynth.getAudioGraph();
      if (!graph || graph.ctx.state !== 'running') return;

      const src = graph.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const gain = graph.ctx.createGain();
      const depthRatio = this.studioActive
        ? this.studioLayers.ambience
        : Math.max(0.0001, Math.min(1, (this.currentDepthM - 2) / 26));
      gain.gain.setValueAtTime(depthRatio, graph.ctx.currentTime);

      src.connect(gain);
      gain.connect(graph.ambienceGain);
      src.start(graph.ctx.currentTime);

      this.ambSource = src;
      this.ambDepthGain = gain;
    } finally {
      if (this.ambRequestToken === requestToken) {
        this.loadingAmbience = false;
      }
    }
  }

  stopAmbience(fadeSec = 0.35): void {
    this.ambRequestToken++;
    this.loadingAmbience = false;
    const graph = soundSynth.getAudioGraph();
    if (this.ambSource && this.ambDepthGain && graph) {
      const now = graph.ctx.currentTime;
      const src = this.ambSource;
      const gain = this.ambDepthGain;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
        src.stop(now + fadeSec + 0.05);
      } catch {
        // Ignore stop errors
      }
    }
    this.ambSource = null;
    this.ambDepthGain = null;
  }

  // ============================================================================
  // INTERACTIVE GEO-VAULT SOUND STUDIO (LIVE COMPOSER & MIXER)
  // ============================================================================

  enterStudio(): void {
    this.studioActive = true;
    this.stopGameBgm(0.3);
    this.stopAmbience(0.3);
    this.stopSequencer();
  }

  leaveStudio(): void {
    this.stopSequencer();
    this.stopGameBgm(0.25);
    this.stopAmbience(0.25);
    this.studioActive = false;
    if (this.pendingSceneId) {
      this.setGameScene(this.pendingSceneId);
    }
  }

  startStudioPlayback(opts: {
    sceneId: BgmSceneId;
    mode: StudioPlaybackMode;
    bpm: number;
    layers: StudioLayerMix;
  }): void {
    this.studioActive = true;
    this.studioSceneId = opts.sceneId;
    this.studioMode = opts.mode;
    this.studioBpm = opts.bpm;
    this.studioLayers = { ...opts.layers };
    soundSynth.unlockAudio();

    if (opts.mode === 'master') {
      this.stopSequencer();
      void this.startSceneTrack(opts.sceneId);
      if (opts.layers.ambience > 0.02) {
        void this.ensureAmbienceRunning();
        this.updateStudioAmbienceGain(opts.layers.ambience);
      } else {
        this.stopAmbience(0.2);
      }
    } else {
      this.stopGameBgm(0.25);
      this.startSequencer();
      if (opts.layers.ambience > 0.02) {
        void this.ensureAmbienceRunning();
        this.updateStudioAmbienceGain(opts.layers.ambience);
      }
    }
  }

  updateStudioParams(opts: { bpm?: number; layers?: StudioLayerMix }): void {
    if (opts.bpm !== undefined) {
      const changed = Math.abs(opts.bpm - this.studioBpm) >= 1;
      this.studioBpm = opts.bpm;
      if (changed && this.seqTimerId !== null) {
        this.restartSequencerInterval();
      }
    }
    if (opts.layers) {
      this.studioLayers = { ...opts.layers };
      this.updatePadGains();
      this.updateStudioAmbienceGain(opts.layers.ambience);
      if (opts.layers.ambience > 0.02 && !this.ambSource && !this.loadingAmbience && this.studioActive) {
        void this.ensureAmbienceRunning();
      }
    }
  }

  stopStudioPlayback(): void {
    this.stopSequencer();
    this.stopGameBgm(0.25);
    this.stopAmbience(0.25);
  }

  private updateStudioAmbienceGain(level: number): void {
    const graph = soundSynth.getAudioGraph();
    if (this.ambDepthGain && graph) {
      this.ambDepthGain.gain.setTargetAtTime(Math.max(0.0001, level), graph.ctx.currentTime, 0.08);
    }
  }

  private startSequencer(): void {
    this.stopSequencer();
    this.seqStep = 0;
    this.triggerSequencerStep();
    this.restartSequencerInterval();
  }

  private restartSequencerInterval(): void {
    if (typeof window === 'undefined') return;
    if (this.seqTimerId !== null) {
      window.clearInterval(this.seqTimerId);
      this.seqTimerId = null;
    }
    const scene = BGM_SCENE_BY_ID[this.studioSceneId];
    const stepsPerBar = scene.meter === '6/8' ? 6 : 8;
    const stepSec =
      (60 / Math.max(45, Math.min(110, this.studioBpm))) *
      (scene.meter === '6/8' ? 1 / 1.5 : 0.5);
    const barMs = Math.round(stepSec * stepsPerBar * 1000);
    this.seqTimerId = window.setInterval(() => {
      this.triggerSequencerStep();
    }, barMs);
  }

  private updatePadGains(): void {
    const graph = soundSynth.getAudioGraph();
    if (!graph) return;
    for (const p of this.padOscs) {
      p.gain.gain.setTargetAtTime(0.08 * this.studioLayers.pad, graph.ctx.currentTime, 0.12);
    }
  }

  private playVelvetRhodes(
    ctx: AudioContext,
    dest: AudioNode,
    reverb: AudioNode,
    freq: number,
    startTime: number,
    durSec: number,
    gainPeak: number,
  ): void {
    // Crisp, bright Acoustic Piano / Felt-Piano tone (clean natural harmonics up to 4.2 kHz, zero mud)
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.0, startTime);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.24, startTime);
    g2.gain.exponentialRampToValueAtTime(0.015, startTime + Math.min(1.1, durSec));

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4200, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durSec);

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(env);
    env.connect(dest);
    env.connect(reverb);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + durSec + 0.05);
    osc2.stop(startTime + durSec + 0.05);
  }

  private playWoodenKalimba(
    ctx: AudioContext,
    dest: AudioNode,
    reverb: AudioNode,
    freq: number,
    startTime: number,
    durSec: number,
    gainPeak: number,
  ): void {
    // Bright plucked Nylon Guitar / Harp acoustic voice (natural brilliance up to 3.4 kHz)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, startTime);
    lp.frequency.exponentialRampToValueAtTime(1100, startTime + Math.min(0.6, durSec));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durSec);

    osc.connect(lp);
    lp.connect(env);
    env.connect(dest);
    env.connect(reverb);

    osc.start(startTime);
    osc.stop(startTime + durSec + 0.04);
  }

  private playVelvetCelloVoice(
    ctx: AudioContext,
    dest: AudioNode,
    reverb: AudioNode,
    freq: number,
    startTime: number,
    durSec: number,
    gainPeak: number,
  ): void {
    // Airy upper-register chamber strings halo (high-passed > 180 Hz so ZERO booming horror drone!)
    const airyFreq = freq < 220 ? freq * 2.0 : freq;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(airyFreq, startTime);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(180, startTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, startTime);

    const env = ctx.createGain();
    const att = Math.min(durSec * 0.35, 0.9);
    const rel = Math.min(durSec * 0.4, 1.1);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainPeak * 0.42, startTime + att);
    env.gain.setValueAtTime(gainPeak * 0.42, Math.max(startTime + att, startTime + durSec - rel));
    env.gain.linearRampToValueAtTime(0.0001, startTime + durSec);

    osc.connect(hp);
    hp.connect(lp);
    lp.connect(env);
    env.connect(dest);
    env.connect(reverb);

    osc.start(startTime);
    osc.stop(startTime + durSec + 0.08);
  }

  private triggerSequencerStep(): void {
    const graph = soundSynth.getAudioGraph();
    if (!graph || graph.ctx.state !== 'running') return;
    const scene = BGM_SCENE_BY_ID[this.studioSceneId];
    const now = graph.ctx.currentTime + 0.02;
    const stepsPerBar = scene.meter === '6/8' ? 6 : 8;
    const stepSec =
      (60 / Math.max(45, Math.min(110, this.studioBpm))) *
      (scene.meter === '6/8' ? 1 / 1.5 : 0.5);
    const barSec = stepSec * stepsPerBar;
    const chord = scene.chords[this.seqStep % scene.chords.length];
    this.seqStep++;

    // Layer 1 (drum slot = Velvet Rhodes warm chord cushion + singing melody)
    if (this.studioLayers.drum > 0.02) {
      chord.stringsHz.slice(0, 3).forEach((f, i) => {
        this.playVelvetRhodes(
          graph.ctx,
          graph.bgmGain,
          graph.reverbSendGain,
          f,
          now + i * 0.05,
          barSec * 1.15,
          0.11 * this.studioLayers.drum,
        );
      });
      chord.melodyHz.forEach((mf, i) => {
        const offset = i === 0 ? 0 : stepSec * (stepsPerBar / 2);
        this.playVelvetRhodes(
          graph.ctx,
          graph.bgmGain,
          graph.reverbSendGain,
          mf,
          now + offset,
          stepSec * (stepsPerBar * 0.72),
          0.19 * this.studioLayers.drum,
        );
      });
    }

    // Layer 2 (melody slot = Continuous Flowing Wooden Kalimba Pulse — zero dead gaps!)
    if (this.studioLayers.melody > 0.02) {
      const pat = scene.meter === '6/8' ? [0, 1, 2, 3, 2, 1] : [0, 1, 2, 1, 3, 2, 1, 2];
      const vels = scene.meter === '6/8' ? [0.85, 0.58, 0.68, 0.78, 0.6, 0.54] : [0.82, 0.55, 0.68, 0.58, 0.76, 0.6, 0.66, 0.54];
      for (let s = 0; s < stepsPerBar; s++) {
        const f = chord.stringsHz[pat[s] % chord.stringsHz.length];
        this.playWoodenKalimba(
          graph.ctx,
          graph.bgmGain,
          graph.reverbSendGain,
          f,
          now + s * stepSec,
          stepSec * 2.8,
          0.16 * vels[s] * this.studioLayers.melody,
        );
      }
    }

    // Layer 3 (pad slot = Velvet Cello Formant Choir & Deep Bass)
    if (this.studioLayers.pad > 0.02) {
      this.playVelvetCelloVoice(
        graph.ctx,
        graph.bgmGain,
        graph.reverbSendGain,
        chord.bassHz,
        now,
        barSec + 1.2,
        0.24 * this.studioLayers.pad,
      );
      this.playVelvetCelloVoice(
        graph.ctx,
        graph.bgmGain,
        graph.reverbSendGain,
        chord.bassHz * 2.0,
        now,
        barSec + 1.2,
        0.13 * this.studioLayers.pad,
      );
    }
  }

  private stopSequencer(): void {
    if (this.seqTimerId !== null) {
      if (typeof window !== 'undefined') {
        window.clearInterval(this.seqTimerId);
      }
      this.seqTimerId = null;
    }
    const graph = soundSynth.getAudioGraph();
    for (const p of this.padOscs) {
      try {
        if (graph) {
          const now = graph.ctx.currentTime;
          p.gain.gain.cancelScheduledValues(now);
          p.gain.gain.setValueAtTime(Math.max(0.0001, p.gain.gain.value), now);
          p.gain.gain.linearRampToValueAtTime(0.0001, now + 0.18);
          p.osc.stop(now + 0.2);
        } else {
          p.osc.stop();
        }
      } catch {
        // Ignore already-stopped oscillator
      }
    }
    this.padOscs = [];
  }

  /** Smoothly ducks BGM volume (~28%) while Vietnamese historical narration is speaking. */
  setNarrationDucking(active: boolean): void {
    this.narrationDucked = active;
    const graph = soundSynth.getAudioGraph();
    if (!graph || !this.activeSourceGain) return;
    const now = graph.ctx.currentTime;
    const target = active ? 0.28 : 1.0;
    try {
      this.activeSourceGain.gain.cancelScheduledValues(now);
      this.activeSourceGain.gain.setTargetAtTime(target, now, 0.18);
    } catch {
      // Ignore audio node state error
    }
  }

  dispose(): void {
    this.narrationDucked = false;
    this.stopSequencer();
    this.stopGameBgm(0);
    this.stopAmbience(0);
    this.pendingSceneId = null;
    this.studioActive = false;
    this.currentDepthM = 0;
    this.bufferCache.clear();
    this.loadingUrls.clear();
    this.failedUrls.clear();
  }
}

export const musicEngine = new MusicEngine();
