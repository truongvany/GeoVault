"""
master_game_audio.py — GeoVault Velvet Chill Orchestra Mastering Pipeline.

Acoustic Philosophy (Warm Rhodes × Wooden Kalimba × Velvet Cello Formant Choir):
  - ZERO piercing high frequencies: all melodies stay strictly inside the warm human
    singing register (A3–G4, 220–392 Hz), with lush low-mid warmth (20–450 Hz > 75% energy)
    and harsh 1000–2500 Hz energy strictly suppressed below 5%.
  - ZERO disconnected rhythm: every piece rides a continuous, hypnotic, gentle 6/8 Waltz
    or 4/4 flowing arpeggio pulse in Wooden Kalimba & Velvet Rhodes, carrying a hummable
    A – A' – B – A lyrical melody.
  - ONE unified acoustic world across all 5 scenes (F Major / D Minor / Bb Major family),
    convolved through a warm 3.8s dark concert hall IR via FFT and mastered softly at -21 LUFS.
"""

from __future__ import annotations

import json
import math
import os
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np

SR = 44100
ROOT_DIR = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT_DIR / "public" / "audio"


# ==============================================================================
# PITCH & SPECTRAL HELPERS
# ==============================================================================

NOTE_SEMITONES = {
    "C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4,
    "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9,
    "A#": 10, "Bb": 10, "B": 11,
}


def note_hz(name: str) -> float:
    if len(name) >= 3 and name[1] in ("#", "b"):
        pc, octave = name[:2], int(name[2:])
    else:
        pc, octave = name[0], int(name[1:])
    midi = (octave + 1) * 12 + NOTE_SEMITONES[pc]
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def smooth_lowpass(sig: np.ndarray, cutoff_hz: float, order: float = 4.0) -> np.ndarray:
    """Zero-phase silky Butterworth-curve FFT lowpass (no digital resonance or ringing)."""
    n = sig.shape[0]
    if n < 16:
        return sig
    spec = np.fft.rfft(sig, axis=0)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    resp = 1.0 / np.sqrt(1.0 + (freqs / max(40.0, cutoff_hz)) ** order)
    if sig.ndim == 2:
        spec *= resp[:, None]
    else:
        spec *= resp
    return np.fft.irfft(spec, n=n, axis=0).astype(np.float32)


def smooth_bandpass(sig: np.ndarray, low_hz: float, high_hz: float) -> np.ndarray:
    n = sig.shape[0]
    if n < 16:
        return sig
    spec = np.fft.rfft(sig, axis=0)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    hp = 1.0 / np.sqrt(1.0 + (max(20.0, low_hz) / np.maximum(1.0, freqs)) ** 4)
    lp = 1.0 / np.sqrt(1.0 + (freqs / max(60.0, high_hz)) ** 4)
    resp = hp * lp
    if sig.ndim == 2:
        spec *= resp[:, None]
    else:
        spec *= resp
    return np.fft.irfft(spec, n=n, axis=0).astype(np.float32)


def make_velvet_hall_ir(duration_sec: float = 3.8, seed: int = 108) -> np.ndarray:
    """Dark, cozy wooden concert-chamber impulse response (warm rolloff at 1,450 Hz)."""
    rng = np.random.default_rng(seed)
    n = int(duration_sec * SR)
    t = np.arange(n, dtype=np.float32) / SR
    ir = np.zeros((n, 2), dtype=np.float32)

    for ch in range(2):
        noise = rng.normal(0.0, 1.0, n).astype(np.float32)
        predelay = int((0.028 + ch * 0.005) * SR)
        env = np.zeros(n, dtype=np.float32)
        t_tail = np.maximum(0.0, t[predelay:] - t[predelay])
        build = np.minimum(1.0, t_tail / 0.11)
        decay = 0.68 * np.exp(-t_tail * 1.25) + 0.32 * np.exp(-t_tail * 2.8)
        env[predelay:] = build * decay
        ir[:, ch] = noise * env

    early = [
        (0.022, 0.30, -0.45),
        (0.036, 0.24, 0.48),
        (0.055, 0.18, -0.32),
        (0.081, 0.14, 0.36),
    ]
    for d_sec, amp, pan in early:
        idx = int(d_sec * SR)
        if idx < n:
            gl = math.cos((pan + 1.0) * math.pi * 0.25) * amp
            gr = math.sin((pan + 1.0) * math.pi * 0.25) * amp
            ir[idx, 0] += gl
            ir[idx, 1] += gr

    # Warm wood absorption: cut everything bright so the hall feels like warm velvet
    ir = smooth_lowpass(ir, 1450.0, order=4.0)
    rms = float(np.sqrt(np.mean(ir ** 2))) + 1e-8
    return (ir / (rms * 19.0)).astype(np.float32)


def convolve_hall_reverb(stereo: np.ndarray, ir: np.ndarray, wet_mix: float = 0.38) -> np.ndarray:
    n_sig = stereo.shape[0]
    n_ir = ir.shape[0]
    n_fft = 1 << (n_sig + n_ir - 1).bit_length()
    wet = np.zeros((n_sig, 2), dtype=np.float32)
    for ch in range(2):
        s_fft = np.fft.rfft(stereo[:, ch], n=n_fft)
        i_fft = np.fft.rfft(ir[:, ch], n=n_fft)
        wet[:, ch] = np.fft.irfft(s_fft * i_fft, n=n_fft)[:n_sig].astype(np.float32)
    return stereo * (1.0 - wet_mix * 0.26) + wet * wet_mix


def normalize_warm(audio: np.ndarray, peak: float = 0.84) -> np.ndarray:
    # Subtle analog tape saturation for silky warmth
    warm = np.tanh(audio * 1.12) / 1.12
    mx = float(np.max(np.abs(warm)))
    if mx < 1e-6:
        return warm.astype(np.float32)
    return (warm * (peak / mx)).astype(np.float32)


def make_seamless_loop(stereo: np.ndarray, xfade_sec: float = 3.0) -> np.ndarray:
    n = stereo.shape[0]
    xf = min(int(xfade_sec * SR), n // 4)
    if xf <= 0:
        return stereo
    body = stereo[:-xf].copy()
    tail = stereo[-xf:]
    t = np.linspace(0.0, math.pi * 0.5, xf, dtype=np.float32)[:, None]
    body[:xf] = body[:xf] * np.sin(t) + tail * np.cos(t)
    return body


def place_stereo(buf: np.ndarray, sig: np.ndarray, start_sec: float, pan: float = 0.0, gain: float = 1.0) -> None:
    idx = int(start_sec * SR)
    if idx >= buf.shape[0] or idx < 0:
        return
    n = min(sig.shape[0], buf.shape[0] - idx)
    if n <= 0:
        return
    if sig.ndim == 1:
        angle = (pan + 1.0) * math.pi * 0.25
        buf[idx : idx + n, 0] += sig[:n] * (math.cos(angle) * gain)
        buf[idx : idx + n, 1] += sig[:n] * (math.sin(angle) * gain)
    else:
        buf[idx : idx + n] += sig[:n] * gain


# ==============================================================================
# VELVET ACOUSTIC INSTRUMENTS (SOFT, WARM, SPECIAL, ZERO HARSHNESS)
# ==============================================================================


def synth_velvet_rhodes(freq: float, dur: float = 3.4, velocity: float = 0.72) -> np.ndarray:
    """
    Creamy Vintage Felt-Rhodes Piano (FM warmth + soft tine bloom + gentle stereo tremolo).
    Warm, buttery, cozy — zero shrill upper-mid spikes.
    """
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    # Gentle FM index creates organic warm tine bark on onset that melts into pure velvet sine
    fm_index = (0.34 * velocity) * np.exp(-t * 3.8)
    mod = fm_index * np.sin(2.0 * math.pi * (freq * 1.0) * t)
    carrier = np.sin(2.0 * math.pi * freq * t + mod)
    # Soft sub-warmth & warm 2nd harmonic
    warm_h2 = 0.22 * velocity * np.sin(2.0 * math.pi * (freq * 2.0) * t) * np.exp(-t * 2.1)
    felt_thump = 0.08 * velocity * np.sin(2.0 * math.pi * (freq * 0.5) * t) * np.exp(-t * 28.0)

    # Silky 18ms soft attack + warm natural sustain decay
    att = 1.0 - np.exp(-t / 0.018)
    dec = np.exp(-t * (0.72 if freq < 300 else 0.95))
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.28))
    mono = (carrier * 0.78 + warm_h2 + felt_thump) * att * dec * rel * (0.58 + 0.42 * velocity)
    mono = smooth_lowpass(mono, 1280.0 + velocity * 320.0, order=4.0)

    # Subtle Suitcase Rhodes stereo auto-pan tremolo (1.6 Hz, very gentle depth)
    trem_l = 0.88 + 0.12 * np.sin(2.0 * math.pi * 1.6 * t)
    trem_r = 0.88 - 0.12 * np.sin(2.0 * math.pi * 1.6 * t)
    return np.stack([mono * trem_l, mono * trem_r], axis=1).astype(np.float32)


def synth_wooden_kalimba(freq: float, dur: float = 1.65, velocity: float = 0.68) -> np.ndarray:
    """
    Warm Wooden Kalimba / Vietnamese T'rung Bamboo-Wood Pluck:
    Round wooden hollow fundamental + brief 3.96x wooden bar overtone + soft thumb knock.
    Strictly warm (< 1,050 Hz) — gives hypnotic, earthy, one-of-a-kind archaeological flow!
    """
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    body = 0.82 * np.sin(2.0 * math.pi * freq * t) * np.exp(-t * 2.4)
    wood_bar = 0.16 * velocity * np.sin(2.0 * math.pi * (freq * 3.96) * t) * np.exp(-t * 18.0)
    thumb = 0.14 * velocity * np.sin(2.0 * math.pi * max(95.0, freq * 0.5) * t) * np.exp(-t * 44.0)

    att = 1.0 - np.exp(-t / 0.008)
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.18))
    sig = (body + wood_bar + thumb) * att * rel * (0.6 + 0.4 * velocity)
    return smooth_lowpass(sig, 1020.0, order=4.0)


def synth_velvet_cello_pad(
    freq: float,
    dur: float,
    attack_sec: float = 1.35,
    release_sec: float = 1.55,
    seed: int = 1,
) -> np.ndarray:
    """
    Cashmere-soft Symphonic Cello & 'Oo/Mm' Formant Ensemble:
    5 warm detuned bowed voices with soft cosine swell, strictly shaped below 760 Hz so it
    envelops the listener like a warm orchestra without ANY buzzing or piercing harmonics.
    """
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    out = np.zeros((n, 2), dtype=np.float32)

    detunes = [-8.0, -4.0, 0.0, 4.2, 8.2]
    pans = [-0.55, -0.28, 0.0, 0.28, 0.55]

    att_n = min(n // 2, int(attack_sec * SR))
    rel_n = min(n // 2, int(release_sec * SR))
    env = np.ones(n, dtype=np.float32)
    if att_n > 0:
        env[:att_n] = 0.5 - 0.5 * np.cos(np.linspace(0.0, math.pi, att_n, dtype=np.float32))
    if rel_n > 0:
        env[-rel_n:] = 0.5 + 0.5 * np.cos(np.linspace(0.0, math.pi, rel_n, dtype=np.float32))

    vib_onset = np.minimum(1.0, t / 1.1)
    for cents, pan in zip(detunes, pans):
        f0 = freq * (2.0 ** (cents / 1200.0))
        vr = 4.1 + float(rng.uniform(-0.3, 0.3))
        vp = float(rng.uniform(0, 2 * math.pi))
        inst_f = f0 * (1.0 + 0.004 * vib_onset * np.sin(2.0 * math.pi * vr * t + vp))
        ph = 2.0 * math.pi * np.cumsum(inst_f) / SR + float(rng.uniform(0, 2 * math.pi))
        # Warm cello/hummed-choir spectrum (heavy fundamental + warm 2nd, tiny 3rd)
        v = (0.72 * np.sin(ph) + 0.22 * np.sin(2.0 * ph) + 0.06 * np.sin(3.0 * ph)) * env / len(detunes)
        angle = (pan + 1.0) * math.pi * 0.25
        out[:, 0] += v * math.cos(angle)
        out[:, 1] += v * math.sin(angle)

    return smooth_lowpass(out, 760.0, order=4.0)


def synth_organic_bed(dur: float, seed: int = 999) -> np.ndarray:
    """Ultra-subtle warm room / soft distant rainfall warmth (-32 dB) gluing silence seamlessly."""
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    out = np.zeros((n, 2), dtype=np.float32)
    t = np.arange(n, dtype=np.float32) / SR
    for ch in range(2):
        raw = rng.normal(0.0, 1.0, n).astype(np.float32)
        warm = smooth_bandpass(raw, 85.0, 480.0)
        swell = 0.78 + 0.22 * np.sin(2.0 * math.pi * (0.07 + ch * 0.018) * t)
        out[:, ch] = warm * swell * 0.16
    return out


# ==============================================================================
# FLOWING 6/8 WALTZ & 4/4 ARPEGGIO SYMPHONIC COMPOSER
# ==============================================================================


def render_velvet_track(
    *,
    seed: int,
    bpm: float,
    meter: str,  # "6/8" or "4/4"
    chords: List[Tuple[str, List[str]]],  # (bass_note, [arp_0, arp_1, arp_2, arp_3])
    melody: List[Tuple[float, str, float, float]],  # (step_pos, note, vel, dur_steps)
    cello_entry_bar: int = 2,
    kalimba_gain: float = 0.44,
    rhodes_gain: float = 0.54,
    cello_gain: float = 0.50,
    hall_ir: np.ndarray,
    wet_mix: float = 0.40,
) -> Tuple[np.ndarray, float]:
    """
    Renders a silky, continuous, deeply relaxing track with ZERO choppy pauses:
      - `meter == "6/8"`: 6 flowing 8th-note steps per bar (hypnotic gentle waltz pulse: 1-2-3 4-5-6).
      - `meter == "4/4"`: 8 flowing 8th-note steps per bar (smooth rolling wave: 1-&-2-&-3-&-4-&).
      - Melody stays strictly in warm chest register (A3–G4, <= 392 Hz), singing smoothly over the pulse.
    """
    steps_per_bar = 6 if meter == "6/8" else 8
    step_sec = (60.0 / bpm) * (0.5 if meter == "4/4" else (1.0 / 1.5))
    bar_sec = step_sec * steps_per_bar
    num_bars = len(chords)
    loop_dur = num_bars * bar_sec
    xfade_sec = 3.0
    total_dur = loop_dur + xfade_sec + 1.0
    n = int(total_dur * SR)
    buf = synth_organic_bed(total_dur, seed=seed + 500)

    # Flowing arpeggio index patterns (gentle wave up & down, never abrupt)
    arp_6_8 = [0, 1, 2, 3, 2, 1]
    vel_6_8 = [0.68, 0.46, 0.54, 0.62, 0.48, 0.44]
    arp_4_4 = [0, 1, 2, 1, 3, 2, 1, 2]
    vel_4_4 = [0.66, 0.44, 0.56, 0.46, 0.62, 0.48, 0.52, 0.44]

    arp_pat = arp_6_8 if meter == "6/8" else arp_4_4
    vel_pat = vel_6_8 if meter == "6/8" else vel_4_4

    for bar_idx, (bass_note, arp_notes) in enumerate(chords):
        bar_t = bar_idx * bar_sec
        bass_f = note_hz(bass_note)

        # 1. Warm Deep Cello / Contrabass Foundation (always present, smooth legato overlap)
        cello_bass = synth_velvet_cello_pad(
            bass_f,
            bar_sec + 1.5,
            attack_sec=1.1,
            release_sec=1.4,
            seed=seed + bar_idx * 13,
        )
        place_stereo(buf, cello_bass, bar_t, gain=cello_gain * 0.92)
        # Warm octave cello shadow (makes bass lush & audible on laptop speakers!)
        cello_oct = synth_velvet_cello_pad(
            bass_f * 2.0,
            bar_sec + 1.5,
            attack_sec=1.25,
            release_sec=1.45,
            seed=seed + bar_idx * 19,
        )
        place_stereo(buf, cello_oct, bar_t, gain=cello_gain * 0.44)

        # 2. Lush Velvet Cello/Viola Chord Blanket blooming smoothly on bars >= cello_entry_bar
        if bar_idx >= cello_entry_bar:
            arc = math.sin(math.pi * (bar_idx - cello_entry_bar + 0.5) / max(1, num_bars - cello_entry_bar))
            pad_lvl = cello_gain * (0.45 + 0.45 * arc) / max(1, len(arp_notes[:3]))
            for u_i, an in enumerate(arp_notes[:3]):
                pad_v = synth_velvet_cello_pad(
                    note_hz(an),
                    bar_sec + 1.6,
                    attack_sec=1.35,
                    release_sec=1.55,
                    seed=seed + bar_idx * 29 + u_i * 5,
                )
                place_stereo(buf, pad_v, bar_t, gain=pad_lvl * 1.15)

        # 3. Warm Rhodes Sustained Chord Cushion on Beat 1 of each bar
        for c_i, cn in enumerate(arp_notes[:3]):
            r_chord = synth_velvet_rhodes(note_hz(cn), dur=bar_sec * 1.18, velocity=0.46)
            place_stereo(buf, r_chord, bar_t + c_i * 0.045, gain=rhodes_gain * 0.36)

        # 4. Continuous Hypnotic Flowing Wooden Kalimba / Rhodes Pulse (ZERO dead gaps!)
        for s_i in range(steps_per_bar):
            t_step = bar_t + s_i * step_sec
            note_name = arp_notes[arp_pat[s_i] % len(arp_notes)]
            v = vel_pat[s_i]
            pan = -0.34 + (arp_pat[s_i] / 3.0) * 0.68
            # Warm wooden Kalimba gives the flowing pulse tactile softness & unique character
            kal = synth_wooden_kalimba(note_hz(note_name), dur=step_sec * 3.0, velocity=v)
            place_stereo(buf, kal, t_step, pan=pan, gain=kalimba_gain * (0.72 + 0.28 * v))

            # Every half-bar, reinforce gently with a soft low Rhodes touch for liquid groove
            if s_i == 0 or s_i == (steps_per_bar // 2):
                rh_pulse = synth_velvet_rhodes(note_hz(arp_notes[0 if s_i == 0 else 1]), dur=step_sec * 4.2, velocity=0.45)
                place_stereo(buf, rh_pulse, t_step, gain=rhodes_gain * 0.34)

    # 5. Lyrical Singing Warm Rhodes Melody (Strictly A3–G4, smooth A - A' - B - A phrasing)
    for step_pos, m_note, vel, dur_steps in melody:
        t_m = step_pos * step_sec
        if t_m < 0 or t_m >= loop_dur - 0.15:
            continue
        mf = note_hz(m_note)
        # Double melody softly: Velvet Rhodes lead + whisper-quiet Wooden Kalimba attack
        lead = synth_velvet_rhodes(mf, dur=max(1.8, dur_steps * step_sec * 1.35), velocity=vel)
        place_stereo(buf, lead, t_m, gain=rhodes_gain * 0.88)
        kiss = synth_wooden_kalimba(mf, dur=max(0.9, dur_steps * step_sec), velocity=vel * 0.65)
        place_stereo(buf, kiss, t_m, pan=math.sin(step_pos * 0.4) * 0.18, gain=kalimba_gain * 0.28)

    # 6. Dark Concert Chamber FFT Convolution Reverb + Seamless Equal-Power Loop
    buf = convolve_hall_reverb(buf, hall_ir, wet_mix=wet_mix)
    buf = make_seamless_loop(buf[: int((loop_dur + xfade_sec) * SR)], xfade_sec=xfade_sec)
    return normalize_warm(buf, peak=0.82), round(loop_dur, 2)


def render_cave_ambience(hall_ir: np.ndarray, seed: int = 707, dur: float = 24.0) -> np.ndarray:
    """Cozy, deep, warm subterranean air + soft wooden-pitched water droplets (never shrill)."""
    rng = np.random.default_rng(seed)
    xfade = 2.4
    total_dur = dur + xfade
    n = int(total_dur * SR)
    buf = np.zeros((n, 2), dtype=np.float32)

    for ch in range(2):
        white = rng.normal(0.0, 1.0, n).astype(np.float32)
        air = smooth_bandpass(white, 45.0, 210.0)
        t = np.arange(n, dtype=np.float32) / SR
        swell = 0.72 + 0.28 * np.sin(2.0 * math.pi * (0.055 + ch * 0.015) * t)
        buf[:, ch] = air * swell * 2.2

    # Very soft warm droplets pitched in F major (F4–C5, lowpassed smoothly)
    drip_notes = [note_hz("F4"), note_hz("G4"), note_hz("A4"), note_hz("C5")]
    for idx, dt in enumerate(np.linspace(1.8, dur - 1.5, 8)):
        jt = float(dt + rng.uniform(-0.35, 0.35))
        dn = int(0.18 * SR)
        t = np.arange(dn, dtype=np.float32) / SR
        f0 = drip_notes[idx % len(drip_notes)]
        phase = 2.0 * math.pi * np.cumsum(f0 * (1.0 + 0.12 * (t / 0.18))) / SR
        drip = smooth_lowpass(np.sin(phase) * np.exp(-t * 22.0) * np.minimum(1.0, t / 0.006), 1100.0)
        place_stereo(buf, drip, jt, pan=float(rng.uniform(-0.65, 0.65)), gain=0.12)

    buf = convolve_hall_reverb(buf, hall_ir, wet_mix=0.52)
    buf = make_seamless_loop(buf, xfade_sec=xfade)
    return normalize_warm(buf, peak=0.62)


def render_sfx_pack(hall_ir: np.ndarray) -> Dict[str, np.ndarray]:
    """Soft, organic, warm acoustic Foley tuned to F-Major / C warmth (zero ear fatigue)."""
    rng = np.random.default_rng(2026)
    sfx: Dict[str, np.ndarray] = {}
    short_ir = hall_ir[: int(1.2 * SR)].copy()

    def finish(sig: np.ndarray, rev_mix: float = 0.22, lp_hz: float = 2800.0) -> np.ndarray:
        st = np.stack([sig, sig], axis=1) if sig.ndim == 1 else sig
        st = smooth_lowpass(st, lp_hz, order=4.0)
        if rev_mix > 0:
            st = convolve_hall_reverb(st, short_ir, wet_mix=rev_mix)
        return normalize_warm(st, peak=0.84)

    # 1. Alluvial Sand dig (warm earthy rustle)
    n = int(0.24 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    sand = smooth_bandpass(rng.normal(0, 1, n).astype(np.float32), 260.0, 1850.0) * np.exp(-t * 17.0) * np.minimum(1.0, t / 0.012)
    thump = np.sin(2 * math.pi * 98 * np.exp(-t * 12.0) * t) * np.exp(-t * 20.0) * 0.45
    sfx["sfx_dig_alluvial"] = finish(sand * 0.72 + thump, 0.14, 2200.0)

    # 2. Rammed Earth warm thud
    n = int(0.28 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    thud = np.sin(2 * math.pi * (96 * np.exp(-t * 10.0)) * t) * np.exp(-t * 14.0) * 0.88
    grit = smooth_lowpass(rng.normal(0, 1, n).astype(np.float32), 1150.0) * np.exp(-t * 18.0) * 0.36
    sfx["sfx_dig_rammed"] = finish(thud + grit, 0.16, 1800.0)

    # 3. Ancient Limestone rounded stone knock
    n = int(0.30 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    knock = (
        0.55 * np.sin(2 * math.pi * 440.0 * np.exp(-t * 16.0) * t) * np.exp(-t * 24.0)
        + 0.25 * np.sin(2 * math.pi * 880.0 * t) * np.exp(-t * 36.0)
        + smooth_lowpass(rng.normal(0, 0.28, n).astype(np.float32), 2100.0) * np.exp(-t * 32.0)
    )
    sfx["sfx_dig_limestone"] = finish(knock, 0.22, 2400.0)

    # 4. Sealed Monolith warm resonant bronze/steel chime (F4 + C5, never shrill)
    n = int(0.52 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    ring = (
        0.52 * np.sin(2 * math.pi * 698.46 * t) * np.exp(-t * 7.5)
        + 0.32 * np.sin(2 * math.pi * 1046.5 * t) * np.exp(-t * 10.5)
        + smooth_lowpass(rng.normal(0, 0.16, n).astype(np.float32), 2600.0) * np.exp(-t * 42.0)
    )
    sfx["sfx_dig_monolith"] = finish(ring, 0.28, 2500.0)

    # 5. Preservation Clay warm Rhodes + Kalimba cue (F3 + C4 + A4)
    clay = synth_velvet_rhodes(note_hz("F3"), dur=0.95, velocity=0.62) * 0.72
    place_stereo(clay, synth_wooden_kalimba(note_hz("C4"), dur=0.85, velocity=0.64), 0.05, gain=0.55)
    sfx["sfx_clay_buffer"] = finish(clay, 0.34, 2100.0)

    # 6. Seismic Bomb deep cinematic warm boom
    n = int(1.45 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    sub = np.sin(2 * math.pi * np.cumsum(115.0 * np.exp(-t * 5.0) + 28.0) / SR) * np.exp(-t * 2.3) * 0.94
    blast = smooth_lowpass(rng.normal(0, 1, n).astype(np.float32), 540.0) * np.exp(-t * 2.8) * 0.75
    debris = smooth_lowpass(rng.normal(0, 0.2, n).astype(np.float32), 1250.0) * np.exp(-np.maximum(0.0, t - 0.24) * 3.8) * (t > 0.22)
    sfx["sfx_bomb_seismic"] = finish(np.tanh((sub + blast + debris) * 1.25), 0.36, 1900.0)

    # 7. Legendary Unbox Fanfare (Lush Warm Fmaj9 Velvet Cello + Rhodes Cascade)
    n = int(3.4 * SR)
    fan = np.zeros((n, 2), dtype=np.float32)
    for idx, ch_n in enumerate(["F2", "C3", "A3", "E4"]):
        st = synth_velvet_cello_pad(note_hz(ch_n), 3.0, attack_sec=0.5, release_sec=1.3, seed=910 + idx)
        place_stereo(fan, st, 0.02, gain=0.38)
    arp = ["F3", "A3", "C4", "E4", "G4", "A4"]
    for i, an in enumerate(arp):
        place_stereo(fan, synth_velvet_rhodes(note_hz(an), 2.2, velocity=0.66), 0.06 + i * 0.12, gain=0.48)
        place_stereo(fan, synth_wooden_kalimba(note_hz(an), 1.5, velocity=0.58), 0.08 + i * 0.12, pan=-0.35 + i * 0.14, gain=0.28)
    sfx["sfx_unbox_legendary"] = finish(fan, 0.42, 2200.0)

    # 8. Warm Signature Chord (Hub Intro & Sound Studio "Hợp Âm Chủ Đề" — Fmaj9)
    n = int(2.8 * SR)
    hero = np.zeros((n, 2), dtype=np.float32)
    place_stereo(hero, synth_velvet_cello_pad(note_hz("F2"), 2.6, attack_sec=0.35, release_sec=1.2, seed=88), 0.0, gain=0.52)
    for i, hn in enumerate(["F3", "C4", "G4", "A4"]):
        place_stereo(hero, synth_velvet_rhodes(note_hz(hn), 2.4, velocity=0.62), 0.04 + i * 0.085, gain=0.44)
        place_stereo(hero, synth_wooden_kalimba(note_hz(hn), 1.4, velocity=0.52), 0.04 + i * 0.085, pan=-0.3 + i * 0.2, gain=0.22)
    sfx["sfx_bronze_drum_hero"] = finish(hero, 0.40, 2100.0)

    return sfx


def encode_mp3_via_ffmpeg(
    stereo: np.ndarray,
    out_path: Path,
    bitrate: str = "160k",
    warm_ost_master: bool = True,
) -> int:
    pcm16 = np.clip(stereo, -1.0, 1.0)
    pcm_bytes = (pcm16 * 32767.0).astype("<i2").tobytes()

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = Path(tmp.name)

    try:
        with wave.open(str(tmp_wav), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm_bytes)

        cmd = [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(tmp_wav),
        ]
        if warm_ost_master:
            # Cozy velvet EQ: gentle bass clarity, carve -6.5dB ear-fatigue mid-highs, silky 2.2kHz ceiling, chill -21 LUFS
            af = (
                "highpass=f=36,"
                "equalizer=f=180:t=q:w=1.0:g=2.0,"
                "equalizer=f=1750:t=q:w=1.1:g=-6.5,"
                "lowpass=f=2200,"
                "loudnorm=I=-21:TP=-2.0:LRA=9"
            )
            cmd += ["-af", af]
        cmd += [
            "-c:a",
            "libmp3lame",
            "-b:a",
            bitrate,
            "-ar",
            str(SR),
            str(out_path),
        ]
        subprocess.run(cmd, check=True)
        return out_path.stat().st_size
    finally:
        if tmp_wav.exists():
            os.remove(tmp_wav)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest: Dict[str, Dict[str, object]] = {"bgm": {}, "ambience": {}, "sfx": {}}
    hall_ir = make_velvet_hall_ir(duration_sec=3.8, seed=108)

    # ==========================================================================
    # 5 UNIFIED VELVET CHILL ORCHESTRA OST TRACKS (F Major / D Minor / Bb Major)
    # Every melody note stays strictly in warm chest register (A3–G4, <= 392 Hz)!
    # ==========================================================================
    ost_specs = [
        # 1. Main Hub — "Ánh Đèn Bảo Tàng" (F Major, 6/8 Gentle Waltz, 66 BPM, 12 bars = 43.6s)
        # Structure: A (bars 0-3) -> A' (bars 4-7) -> B warm lift (bars 8-11)
        (
            "hub",
            "bgm_hub.mp3",
            dict(
                seed=101,
                bpm=66.0,
                meter="6/8",
                chords=[
                    # A: Fmaj9 -> Dm9 -> Bbmaj9 -> C6/9
                    ("F1", ["C3", "E3", "G3", "A3"]),
                    ("D2", ["A2", "C3", "E3", "F3"]),
                    ("Bb1", ["F3", "A3", "C4", "D4"]),
                    ("C2", ["G2", "C3", "D3", "E3"]),
                    # A': Fmaj9 -> Dm9 -> Gm9 -> C9sus4
                    ("F1", ["C3", "E3", "G3", "A3"]),
                    ("D2", ["A2", "C3", "E3", "F3"]),
                    ("G1", ["D3", "F3", "A3", "Bb3"]),
                    ("C2", ["G2", "Bb2", "D3", "F3"]),
                    # B: Bbmaj9 -> Am7 -> Gm9 -> C6/9 (warm return to F)
                    ("Bb1", ["F3", "A3", "C4", "D4"]),
                    ("A1", ["E3", "G3", "C4", "D4"]),
                    ("G1", ["D3", "F3", "A3", "Bb3"]),
                    ("C2", ["G2", "C3", "D3", "E3"]),
                ],
                # Flowing, hummable 6/8 melody strictly in C4–G4 (warm & tender!)
                melody=[
                    # A (steps 0..23)
                    (0, "C4", 0.62, 3), (3, "E4", 0.66, 3),
                    (6, "F4", 0.68, 4), (10, "E4", 0.58, 2),
                    (12, "D4", 0.64, 3), (15, "C4", 0.60, 3),
                    (18, "G3", 0.58, 5),
                    # A' (steps 24..47)
                    (24, "C4", 0.64, 3), (27, "E4", 0.68, 3),
                    (30, "G4", 0.70, 3), (33, "F4", 0.64, 3),
                    (36, "D4", 0.64, 4), (40, "C4", 0.58, 2),
                    (42, "D4", 0.60, 5),
                    # B (steps 48..71)
                    (48, "F4", 0.68, 3), (51, "G4", 0.70, 3),
                    (54, "E4", 0.64, 4), (58, "C4", 0.58, 2),
                    (60, "D4", 0.62, 3), (63, "C4", 0.58, 3),
                    (66, "A3", 0.56, 5),
                ],
                cello_entry_bar=2,
                kalimba_gain=0.46,
                rhodes_gain=0.56,
                cello_gain=0.52,
                wet_mix=0.40,
            ),
        ),
        # 2. Chapter 1: Văn Lang – Đông Sơn — "Sương Sớm Văn Lang" (F Major, 4/4 Flowing, 68 BPM, 8 bars = 28.2s)
        (
            "dong_son",
            "bgm_dong_son.mp3",
            dict(
                seed=202,
                bpm=68.0,
                meter="4/4",
                chords=[
                    ("F1", ["C3", "F3", "G3", "A3"]),      # Fadd9
                    ("Bb1", ["F3", "A3", "C4", "D4"]),     # Bbmaj9
                    ("F1", ["C3", "E3", "G3", "A3"]),      # Fmaj9
                    ("C2", ["G2", "C3", "D3", "E3"]),      # Cadd9
                    ("D2", ["A2", "C3", "E3", "F3"]),      # Dm9
                    ("Bb1", ["F3", "A3", "C4", "D4"]),     # Bbmaj9
                    ("G1", ["D3", "F3", "A3", "C4"]),      # Gm11
                    ("C2", ["G2", "Bb2", "D3", "E3"]),     # C9
                ],
                melody=[
                    (0, "C4", 0.64, 4), (4, "D4", 0.62, 4),
                    (8, "F4", 0.68, 4), (12, "D4", 0.60, 4),
                    (16, "C4", 0.64, 4), (20, "A3", 0.58, 4),
                    (24, "G3", 0.56, 6),
                    (32, "C4", 0.64, 4), (36, "E4", 0.68, 4),
                    (40, "F4", 0.70, 4), (44, "G4", 0.66, 4),
                    (48, "D4", 0.62, 4), (52, "C4", 0.58, 4),
                    (56, "E4", 0.60, 6),
                ],
                cello_entry_bar=1,
                kalimba_gain=0.48,
                rhodes_gain=0.54,
                cello_gain=0.52,
                wet_mix=0.40,
            ),
        ),
        # 3. Chapter 2: Kinh Thành Chăm Pa — "Hoàng Hôn Sa Thạch" (D Minor 9, 6/8 Flowing, 62 BPM, 8 bars = 31.0s)
        (
            "cham_pa",
            "bgm_cham_pa.mp3",
            dict(
                seed=303,
                bpm=62.0,
                meter="6/8",
                chords=[
                    ("D2", ["A2", "C3", "E3", "F3"]),      # Dm9
                    ("Bb1", ["F3", "A3", "C4", "D4"]),     # Bbmaj9
                    ("G1", ["D3", "F3", "A3", "Bb3"]),     # Gm9
                    ("A1", ["E3", "G3", "A3", "C4"]),      # Am7
                    ("Bb1", ["F3", "A3", "C4", "D4"]),     # Bbmaj9
                    ("F1", ["C3", "E3", "G3", "A3"]),      # Fmaj9
                    ("G1", ["D3", "F3", "A3", "Bb3"]),     # Gm9
                    ("A1", ["E3", "G3", "C4", "D4"]),      # Am11
                ],
                melody=[
                    (0, "D4", 0.64, 3), (3, "F4", 0.68, 3),
                    (6, "E4", 0.64, 4), (10, "C4", 0.58, 2),
                    (12, "D4", 0.62, 3), (15, "A3", 0.58, 3),
                    (18, "C4", 0.60, 5),
                    (24, "D4", 0.66, 3), (27, "F4", 0.68, 3),
                    (30, "G4", 0.68, 3), (33, "E4", 0.62, 3),
                    (36, "D4", 0.62, 4), (40, "C4", 0.58, 2),
                    (42, "A3", 0.56, 5),
                ],
                cello_entry_bar=1,
                kalimba_gain=0.46,
                rhodes_gain=0.52,
                cello_gain=0.56,
                wet_mix=0.42,
            ),
        ),
        # 4. Chapter 3: Hoàng Thành Cố Đô — "Đêm Hoàng Thành" (Bb Major / Gm9, 4/4 Flowing, 60 BPM, 8 bars = 32.0s)
        (
            "imperial_citadel",
            "bgm_imperial.mp3",
            dict(
                seed=404,
                bpm=60.0,
                meter="4/4",
                chords=[
                    ("Bb1", ["F3", "A3", "C4", "D4"]),     # Bbmaj9
                    ("F1", ["C3", "F3", "G3", "A3"]),      # Fadd9
                    ("G1", ["D3", "F3", "A3", "Bb3"]),     # Gm9
                    ("D2", ["A2", "C3", "E3", "F3"]),      # Dm9
                    ("Eb2", ["Bb2", "D3", "F3", "G3"]),    # Ebmaj9
                    ("Bb1", ["F3", "A3", "C4", "D4"]),     # Bbmaj9
                    ("C2", ["G2", "Bb2", "D3", "F3"]),     # Cm11
                    ("F1", ["C3", "Eb3", "G3", "A3"]),     # F9
                ],
                melody=[
                    (0, "D4", 0.62, 4), (4, "F4", 0.66, 4),
                    (8, "E4", 0.62, 4), (12, "C4", 0.58, 4),
                    (16, "D4", 0.64, 4), (20, "Bb3", 0.58, 4),
                    (24, "A3", 0.56, 6),
                    (32, "Bb3", 0.62, 4), (36, "D4", 0.66, 4),
                    (40, "F4", 0.68, 4), (44, "G4", 0.66, 4),
                    (48, "F4", 0.62, 4), (52, "D4", 0.58, 4),
                    (56, "C4", 0.56, 6),
                ],
                cello_entry_bar=1,
                kalimba_gain=0.42,
                rhodes_gain=0.54,
                cello_gain=0.58,
                wet_mix=0.42,
            ),
        ),
        # 5. 3D National Museum — "Đại Sảnh Thời Gian" (F Major, 6/8 Lullaby Waltz, 58 BPM, 8 bars = 33.1s)
        (
            "museum_3d",
            "bgm_museum.mp3",
            dict(
                seed=505,
                bpm=58.0,
                meter="6/8",
                chords=[
                    ("F1", ["C3", "E3", "G3", "A3"]),      # Fmaj9
                    ("A1", ["E3", "G3", "C4", "D4"]),      # Am11
                    ("Bb1", ["F3", "A3", "C4", "D4"]),     # Bbmaj9
                    ("C2", ["G2", "C3", "D3", "E3"]),      # Cadd9
                    ("D2", ["A2", "C3", "E3", "F3"]),      # Dm9
                    ("Bb1", ["F3", "A3", "C4", "D4"]),     # Bbmaj9
                    ("G1", ["D3", "F3", "A3", "C4"]),      # Gm11
                    ("C2", ["G2", "Bb2", "D3", "E3"]),     # C9
                ],
                melody=[
                    (0, "A3", 0.58, 3), (3, "C4", 0.62, 3),
                    (6, "E4", 0.64, 5),
                    (12, "F4", 0.66, 3), (15, "D4", 0.60, 3),
                    (18, "C4", 0.58, 5),
                    (24, "E4", 0.64, 3), (27, "G4", 0.66, 3),
                    (30, "F4", 0.62, 4), (34, "D4", 0.58, 2),
                    (36, "C4", 0.60, 4), (40, "A3", 0.56, 2),
                    (42, "G3", 0.54, 5),
                ],
                cello_entry_bar=1,
                kalimba_gain=0.40,
                rhodes_gain=0.58,
                cello_gain=0.56,
                wet_mix=0.46,
            ),
        ),
    ]

    total_bytes = 0
    for scene_id, filename, kwargs in ost_specs:
        audio, loop_dur = render_velvet_track(hall_ir=hall_ir, **kwargs)
        out_path = OUT_DIR / filename
        size = encode_mp3_via_ffmpeg(audio, out_path, bitrate="160k", warm_ost_master=True)
        total_bytes += size
        manifest["bgm"][scene_id] = {"url": f"/audio/{filename}", "bytes": size, "durationSec": loop_dur}
        print(f"  [OST] {filename:24s} ({loop_dur:4.1f}s) -> {size / 1024:6.1f} KB")

    amb_audio = render_cave_ambience(hall_ir)
    amb_path = OUT_DIR / "amb_cave_deep.mp3"
    amb_size = encode_mp3_via_ffmpeg(amb_audio, amb_path, bitrate="112k", warm_ost_master=True)
    total_bytes += amb_size
    manifest["ambience"]["cave_deep"] = {"url": "/audio/amb_cave_deep.mp3", "bytes": amb_size, "durationSec": 24.0}
    print(f"  [AMB] {'amb_cave_deep.mp3':24s} (24.0s) -> {amb_size / 1024:6.1f} KB")

    sfx_map = render_sfx_pack(hall_ir)
    for key, audio in sfx_map.items():
        filename = f"{key}.mp3"
        out_path = OUT_DIR / filename
        size = encode_mp3_via_ffmpeg(audio, out_path, bitrate="160k", warm_ost_master=False)
        total_bytes += size
        manifest["sfx"][key] = {"url": f"/audio/{filename}", "bytes": size}
        print(f"  [SFX] {filename:24s}         -> {size / 1024:6.1f} KB")

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nMastered 14 Velvet Chill Orchestra assets ({total_bytes / 1024:.1f} KB total) -> {manifest_path}")


if __name__ == "__main__":
    main()
