/**
 * wavExporter.ts — Studio 16-bit Stereo PCM WAV Encoder & Offline Audio Renderer.
 * `encodePcm16Wav` is 100% pure TypeScript (unit-testable in Node/Vitest without DOM).
 */

import type { BgmSceneDef, SfxPadDef } from '../data/audioCatalog';
import type { SfxMasterTune } from '../store/settingsStore';

/**
 * Encodes stereo Float32 channels (-1..+1) into a valid standard RIFF/WAVE 16-bit PCM byte buffer.
 */
export function encodePcm16Wav(
  left: Float32Array,
  right: Float32Array,
  sampleRate = 44100,
): Uint8Array {
  const frameCount = Math.min(left.length, right.length);
  const numChannels = 2;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = frameCount * blockAlign;
  const totalSize = 44 + dataSize;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, totalSize - 8, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk length
  view.setUint16(20, 1, true); // PCM format = 1
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let ptr = 44;
  for (let i = 0; i < frameCount; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(ptr, l < 0 ? Math.round(l * 32768) : Math.round(l * 32767), true);
    ptr += 2;
    view.setInt16(ptr, r < 0 ? Math.round(r * 32768) : Math.round(r * 32767), true);
    ptr += 2;
  }

  return new Uint8Array(buffer);
}

/** Triggers a clean browser download of a WAV Uint8Array. */
export function downloadWavBytes(bytes: Uint8Array, filename: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const safeName = filename.endsWith('.wav') ? filename : `${filename}.wav`;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Renders a customized 4-bar studio heritage loop offline using `OfflineAudioContext`
 * respecting the user's live BPM, layer gains, and cave reverb mix.
 */
export async function renderStudioLoopWav(params: {
  scene: BgmSceneDef;
  bpm: number;
  layers: { drum: number; melody: number; pad: number; ambience: number };
  reverbMix: number;
}): Promise<Uint8Array> {
  const sampleRate = 44100;
  const beatSec = 60 / Math.max(45, Math.min(135, params.bpm));
  const durationSec = Math.min(16, Math.max(6, beatSec * 16));
  const totalFrames = Math.floor(durationSec * sampleRate);

  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!OfflineCtx) {
    // Pure fallback tone if OfflineAudioContext is unavailable
    const l = new Float32Array(totalFrames);
    const r = new Float32Array(totalFrames);
    for (let i = 0; i < totalFrames; i++) {
      const t = i / sampleRate;
      const v = 0.25 * Math.sin(2 * Math.PI * params.scene.rootHz * t) * Math.exp(-t * 0.25);
      l[i] = v;
      r[i] = v;
    }
    return encodePcm16Wav(l, r, sampleRate);
  }

  const ctx = new OfflineCtx(2, totalFrames, sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.82;
  master.connect(ctx.destination);

  // Subtle stereo delay reverb network
  const wetGain = ctx.createGain();
  wetGain.gain.value = params.reverbMix * 0.45;
  const delayL = ctx.createDelay(0.5);
  delayL.delayTime.value = 0.14;
  const fb = ctx.createGain();
  fb.gain.value = 0.32;
  delayL.connect(fb);
  fb.connect(delayL);
  delayL.connect(wetGain);
  wetGain.connect(master);

  const connectOut = (node: AudioNode) => {
    node.connect(master);
    node.connect(delayL);
  };

  // Velvet 4-Bar Progression (Flowing Wooden Kalimba + Warm Rhodes + Soft Cello — ZERO sawtooth!)
  const stepsPerBar = params.scene.meter === '6/8' ? 6 : 8;
  const stepSec = beatSec * (params.scene.meter === '6/8' ? 1 / 1.5 : 0.5);
  const barSec = stepSec * stepsPerBar;
  const pat = params.scene.meter === '6/8' ? [0, 1, 2, 3, 2, 1] : [0, 1, 2, 1, 3, 2, 1, 2];

  for (let bar = 0; bar < 4; bar++) {
    const t = bar * barSec;
    if (t >= durationSec - 0.1) break;
    const chord = params.scene.chords[bar % params.scene.chords.length];

    // Layer 1 (drum slot = Warm Velvet Rhodes chords & singing melody)
    if (params.layers.drum > 0.01) {
      chord.stringsHz.slice(0, 3).forEach((freq, idx) => {
        const st = t + idx * 0.05;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, st);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1100;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.11 * params.layers.drum, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + barSec);
        osc.connect(lp);
        lp.connect(g);
        connectOut(g);
        osc.start(st);
        osc.stop(st + barSec + 0.05);
      });
      chord.melodyHz.forEach((mf, idx) => {
        const st = t + (idx === 0 ? 0 : stepSec * (stepsPerBar / 2));
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(mf, st);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.18 * params.layers.drum, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + stepSec * 4.2);
        osc.connect(g);
        connectOut(g);
        osc.start(st);
        osc.stop(st + stepSec * 4.5);
      });
    }

    // Layer 2 (melody slot = Flowing Wooden Kalimba arpeggio)
    if (params.layers.melody > 0.01) {
      for (let s = 0; s < stepsPerBar; s++) {
        const st = t + s * stepSec;
        if (st >= durationSec - 0.05) break;
        const f = chord.stringsHz[pat[s] % chord.stringsHz.length];
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, st);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 960;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.13 * params.layers.melody, st + 0.009);
        g.gain.exponentialRampToValueAtTime(0.0001, st + stepSec * 2.6);
        osc.connect(lp);
        lp.connect(g);
        connectOut(g);
        osc.start(st);
        osc.stop(st + stepSec * 2.8);
      }
    }

    // Layer 3 (pad slot = Velvet Cello Bass — warm triangle through 520 Hz lowpass)
    if (params.layers.pad > 0.01) {
      [chord.bassHz, chord.bassHz * 2].forEach((bf, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bf, t);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 520;
        const g = ctx.createGain();
        const peak = (idx === 0 ? 0.18 : 0.09) * params.layers.pad;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.9);
        g.gain.linearRampToValueAtTime(0.0001, t + barSec + 0.5);
        osc.connect(lp);
        lp.connect(g);
        connectOut(g);
        osc.start(t);
        osc.stop(t + barSec + 0.6);
      });
    }
  }

  // Layer 4: Subtle cave breeze noise
  if (params.layers.ambience > 0.01) {
    const noiseBuf = ctx.createBuffer(1, totalFrames, sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < totalFrames; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 2.4;
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const g = ctx.createGain();
    g.gain.value = 0.16 * params.layers.ambience;
    src.connect(lp);
    lp.connect(g);
    g.connect(master);
    src.start(0);
  }

  const rendered = await ctx.startRendering();
  return encodePcm16Wav(rendered.getChannelData(0), rendered.getChannelData(1), sampleRate);
}

/**
 * Renders any tuned SFX pad offline to a 16-bit Stereo PCM `.wav` ready for download.
 */
export async function renderStudioSfxWav(params: {
  pad: SfxPadDef;
  tune: SfxMasterTune;
  reverbMix: number;
  masteredBuffer?: AudioBuffer | null;
}): Promise<Uint8Array> {
  const sampleRate = 44100;
  const pitchMul = Math.pow(2, params.tune.pitchSemitones / 12);
  const durationSec = params.masteredBuffer
    ? Math.min(3.2, params.masteredBuffer.duration / pitchMul + 0.45)
    : 1.1;
  const totalFrames = Math.floor(durationSec * sampleRate);

  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!OfflineCtx) {
    const l = new Float32Array(totalFrames);
    const r = new Float32Array(totalFrames);
    return encodePcm16Wav(l, r, sampleRate);
  }

  const ctx = new OfflineCtx(2, totalFrames, sampleRate);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = params.tune.filterHz;

  const gain = ctx.createGain();
  gain.gain.value = Math.min(1.4, params.tune.punch * 0.85);
  filter.connect(gain);
  gain.connect(ctx.destination);

  if (params.reverbMix > 0.02) {
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.085;
    const wet = ctx.createGain();
    wet.gain.value = params.reverbMix * 0.38;
    gain.connect(delay);
    delay.connect(wet);
    wet.connect(ctx.destination);
  }

  if (params.masteredBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = params.masteredBuffer;
    src.playbackRate.value = pitchMul;
    src.connect(filter);
    src.start(0);
  } else {
    // Procedural fallback offline synthesis matching the pad event
    const ev = params.pad.event;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const baseFreq =
      ev.kind === 'radar_ping'
        ? (680 + (ev.proximity ?? 0.5) * 880) * pitchMul
        : ev.kind === 'bomb_tick'
          ? 1100 * pitchMul
          : ev.kind === 'chest_extracted'
            ? 523.25 * pitchMul
            : 420 * pitchMul;
    osc.type = ev.kind === 'radar_ping' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, 0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, baseFreq * 0.72), 0.35);
    g.gain.setValueAtTime(0.0001, 0);
    g.gain.linearRampToValueAtTime(0.45, 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, 0.42);
    osc.connect(g);
    g.connect(filter);
    osc.start(0);
    osc.stop(0.45);
  }

  const rendered = await ctx.startRendering();
  return encodePcm16Wav(rendered.getChannelData(0), rendered.getChannelData(1), sampleRate);
}
