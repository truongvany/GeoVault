/**
 * T3.4 — Procedural Web Audio API Sound Synthesizer (Zero external audio files).
 * Follows SKILL.md §5 and plans/phase-m3-scene-ui.md §4.
 */

import type { AudioEvent } from '../store/worldRuntime';
import type { ArtifactRarity, StratumId } from '../types/game';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function jitter(range = 0.06): number {
  return 1 + (Math.random() * 2 - 1) * range;
}

class SoundSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.72;
  private unlockListenersBound = false;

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

    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = this.muted ? 0 : this.volume;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 12;
        comp.ratio.value = 8;
        comp.attack.value = 0.003;
        comp.release.value = 0.15;

        master.connect(comp);
        comp.connect(ctx.destination);

        this.ctx = ctx;
        this.masterGain = master;
        this.whiteNoiseBuffer = this.createNoiseBuffer(ctx, 'white');
        this.brownNoiseBuffer = this.createNoiseBuffer(ctx, 'brown');
      } catch {
        return;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  /**
   * Binds a one-time window pointerdown/keydown listener to unlock AudioContext cleanly.
   */
  bindAutoUnlock(): void {
    if (typeof window === 'undefined' || this.unlockListenersBound) return;
    this.unlockListenersBound = true;
    const onGesture = () => {
      this.unlockAudio();
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('keydown', onGesture);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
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

  private getReadyGraph(): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted) return null;
    if (!this.ctx || !this.masterGain) {
      this.unlockAudio();
    }
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return null;
    }
    return { ctx: this.ctx, out: this.masterGain };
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

  /** Stratum-differentiated pickaxe strike sound (SKILL.md §5). */
  playDigHit(stratumId: StratumId = 'alluvial_sand'): void {
    const g = this.getReadyGraph();
    if (!g) return;
    const j = jitter(0.06);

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
    const g = this.getReadyGraph();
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
    const g = this.getReadyGraph();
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
    const g = this.getReadyGraph();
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

  /** Drains and plays a batch of queued AudioEvents. */
  drainRuntimeAudio(events: readonly AudioEvent[]): void {
    for (let i = 0; i < events.length; i++) {
      this.playEvent(events[i]);
    }
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.whiteNoiseBuffer = null;
      this.brownNoiseBuffer = null;
    }
  }
}

export const soundSynth = new SoundSynth();
