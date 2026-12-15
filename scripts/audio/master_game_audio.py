"""
master_game_audio.py — GeoVault Acoustic Heritage Orchestra Mastering Pipeline.

Architecture (guided by `.agents/skills/midi-soundfont-bgm/SKILL.md`):
  - All 5 BGM tracks + musical SFX are authored as humanized multi-track MIDI (`mido`)
    and rendered through REAL sampled acoustic instruments using FluidSynth 2.6.x +
    `MuseScore_General.sf3` (Acoustic Grand Piano, Nylon Guitar, Orchestral Harp,
    Wood Flute, Marimba, Celesta, Pizzicato & airy upper Strings).
  - Bright, peaceful, inspiring "Minecraft C418 x Studio Ghibli x Vietnamese Acoustic"
    harmony (C Major / G Major / D Major / F Major open pentatonic & major-7th voicings).
  - ZERO horror sub-bass rumble, ZERO low-pass mud, ZERO 21x convolution blowup,
    ZERO `tanh` clipping distortion.
  - Transparent FFmpeg linear mastering (`highpass=60Hz`, subtle acoustic clarity EQ,
    true-peak safe loudness normalization around -18 LUFS) + automated spectral/clip QA.
"""

from __future__ import annotations

import json
import math
import random
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import mido
import numpy as np

SR = 44100
TICKS_PER_BEAT = 480
ROOT_DIR = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT_DIR / "public" / "audio"
TOOLS_AUDIO_DIR = ROOT_DIR / "tools" / "audio"


# ==============================================================================
# TOOL DISCOVERY & NOTE HELPERS
# ==============================================================================

NOTE_SEMITONES = {
    "C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4,
    "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9,
    "A#": 10, "Bb": 10, "B": 11,
}


def find_fluidsynth() -> Path:
    candidates = sorted(TOOLS_AUDIO_DIR.rglob("fluidsynth.exe"))
    if not candidates:
        raise FileNotFoundError(
            f"fluidsynth.exe not found under {TOOLS_AUDIO_DIR}. "
            "See `.agents/skills/midi-soundfont-bgm/SKILL.md` for install instructions."
        )
    return candidates[0]


def find_soundfont() -> Path:
    for name in ("MuseScore_General.sf3", "GeneralUser_GS.sf2", "FluidR3_GM.sf2"):
        p = TOOLS_AUDIO_DIR / name
        if p.exists() and p.stat().st_size > 1_000_000:
            return p
    found = list(TOOLS_AUDIO_DIR.rglob("*.sf3")) + list(TOOLS_AUDIO_DIR.rglob("*.sf2"))
    if not found:
        raise FileNotFoundError(f"No .sf3/.sf2 SoundFont found under {TOOLS_AUDIO_DIR}.")
    return found[0]


def note_midi(name: str) -> int:
    if len(name) >= 3 and name[1] in ("#", "b"):
        pc, octave = name[:2], int(name[2:])
    else:
        pc, octave = name[0], int(name[1:])
    return (octave + 1) * 12 + NOTE_SEMITONES[pc]


def note_hz(name: str) -> float:
    return 440.0 * (2.0 ** ((note_midi(name) - 69.0) / 12.0))


# ==============================================================================
# MIDI SCORE BUILDER (HUMANIZED PHRASING, CLEAN PEDAL LIFTS, ZERO MUD)
# ==============================================================================

class MidiScore:
    """Beat-addressed multi-channel MIDI composer with humanization and clean CC lifts."""

    def __init__(self, bpm: float, seed: int = 42) -> None:
        self.bpm = bpm
        self.rng = random.Random(seed)
        self.events: List[Tuple[int, int, mido.Message]] = []  # (tick, order, msg)
        self.channels_setup: Dict[int, int] = {}

    def _to_tick(self, beat: float, jitter_beats: float = 0.0) -> int:
        b = beat
        if jitter_beats > 0.0 and beat > 0.02:
            b += self.rng.uniform(-jitter_beats, jitter_beats)
        return max(0, int(round(b * TICKS_PER_BEAT)))

    def setup_channel(
        self,
        ch: int,
        program: int,
        *,
        volume: int = 100,
        pan: int = 64,
        reverb_send: int = 44,
        chorus_send: int = 0,
    ) -> None:
        self.channels_setup[ch] = program
        self.events.append((0, 0, mido.Message("program_change", channel=ch, program=program, time=0)))
        self.events.append((0, 1, mido.Message("control_change", channel=ch, control=7, value=volume, time=0)))
        self.events.append((0, 2, mido.Message("control_change", channel=ch, control=10, value=pan, time=0)))
        self.events.append((0, 3, mido.Message("control_change", channel=ch, control=91, value=reverb_send, time=0)))
        self.events.append((0, 4, mido.Message("control_change", channel=ch, control=93, value=chorus_send, time=0)))
        self.events.append((0, 5, mido.Message("control_change", channel=ch, control=11, value=118, time=0)))

    def add_cc(self, ch: int, control: int, value: int, beat: float, order: int = 10) -> None:
        val = max(0, min(127, int(value)))
        self.events.append((self._to_tick(beat), order, mido.Message("control_change", channel=ch, control=control, value=val, time=0)))

    def add_sustain_bar(self, ch: int, start_beat: float, dur_beats: float) -> None:
        """Press sustain slightly after beat 1 and lift cleanly BEFORE the next chord change."""
        self.add_cc(ch, 64, 0, max(0.0, start_beat - 0.04), order=8)
        self.add_cc(ch, 64, 127, start_beat + 0.04, order=12)
        self.add_cc(ch, 64, 0, start_beat + max(0.2, dur_beats - 0.14), order=14)

    def add_note(
        self,
        ch: int,
        note: str | int,
        start_beat: float,
        dur_beats: float,
        vel: int,
        *,
        jitter_beats: float = 0.012,
        vel_jitter: int = 3,
    ) -> None:
        pitch = note_midi(note) if isinstance(note, str) else int(note)
        v = max(18, min(112, int(vel + self.rng.randint(-vel_jitter, vel_jitter))))
        t_on = self._to_tick(start_beat, jitter_beats)
        t_off = max(t_on + 24, self._to_tick(start_beat + dur_beats, jitter_beats * 0.5))
        self.events.append((t_on, 20, mido.Message("note_on", channel=ch, note=pitch, velocity=v, time=0)))
        self.events.append((t_off, 15, mido.Message("note_off", channel=ch, note=pitch, velocity=0, time=0)))

    def add_rolled_chord(
        self,
        ch: int,
        notes: List[str],
        start_beat: float,
        dur_beats: float,
        vel: int,
        spread_beats: float = 0.045,
    ) -> None:
        for i, n_name in enumerate(notes):
            v = max(24, vel - 4 + i * 2)
            self.add_note(
                ch,
                n_name,
                start_beat + i * spread_beats,
                max(0.25, dur_beats - i * spread_beats),
                v,
                jitter_beats=0.008,
                vel_jitter=2,
            )

    def write(self, path: Path, end_beat: float) -> None:
        mid = mido.MidiFile(ticks_per_beat=TICKS_PER_BEAT)
        track = mido.MidiTrack()
        mid.tracks.append(track)

        tempo = mido.bpm2tempo(self.bpm)
        track.append(mido.MetaMessage("set_tempo", tempo=tempo, time=0))

        # Ensure all sustain pedals lift before track end
        end_tick = self._to_tick(end_beat)
        all_events = list(self.events)
        for ch in self.channels_setup:
            all_events.append((max(0, end_tick - 60), 90, mido.Message("control_change", channel=ch, control=64, value=0, time=0)))

        all_events.sort(key=lambda item: (item[0], item[1]))
        prev_tick = 0
        for tick, _order, msg in all_events:
            delta = max(0, tick - prev_tick)
            track.append(msg.copy(time=delta))
            prev_tick = tick

        end_delta = max(0, end_tick - prev_tick)
        track.append(mido.MetaMessage("end_of_track", time=end_delta))
        mid.save(str(path))


# ==============================================================================
# AUDIO I/O, FLUIDSYNTH RENDERING, SEAMLESS LOOPING & CLEAN FFMPEG MASTERING
# ==============================================================================

def read_wav_stereo(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        sr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    if sr != SR:
        raise ValueError(f"Expected {SR} Hz WAV, got {sr} Hz in {path}")
    if sw == 2:
        data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sw == 4:
        data = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        raise ValueError(f"Unsupported WAV sample width {sw}")
    if ch == 1:
        data = np.stack([data, data], axis=1)
    else:
        data = data.reshape(-1, ch)[:, :2]
    return data


def write_wav_stereo(path: Path, stereo: np.ndarray) -> None:
    clipped = np.clip(stereo, -0.99, 0.99)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def render_midi_fluidsynth(
    score: MidiScore,
    end_beat: float,
    fluidsynth_exe: Path,
    soundfont: Path,
    *,
    gain: float = 0.48,
    reverb_room: float = 0.50,
    reverb_damp: float = 0.45,
    reverb_level: float = 0.28,
) -> np.ndarray:
    with tempfile.TemporaryDirectory() as tmp:
        mid_path = Path(tmp) / "score.mid"
        wav_path = Path(tmp) / "raw.wav"
        score.write(mid_path, end_beat=end_beat)
        cmd = [
            str(fluidsynth_exe),
            "-ni",
            "-q",
            "-g", f"{gain:.2f}",
            "-r", str(SR),
            "-o", "synth.reverb.active=1",
            "-o", f"synth.reverb.room-size={reverb_room:.2f}",
            "-o", f"synth.reverb.damp={reverb_damp:.2f}",
            "-o", f"synth.reverb.level={reverb_level:.2f}",
            "-o", "synth.chorus.active=0",
            "-F", str(wav_path),
            str(soundfont),
            str(mid_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not wav_path.exists():
            raise RuntimeError(f"FluidSynth failed ({res.returncode}): {res.stderr or res.stdout}")
        return read_wav_stereo(wav_path)


def make_seamless_loop(stereo: np.ndarray, loop_sec: float, tail_xfade_sec: float = 1.6) -> np.ndarray:
    """
    Wraps the natural reverb tail past `loop_sec` cleanly back into the beginning
    with zero clicks and no phase cancellation, preserving crisp beat-1 transients.
    """
    loop_n = int(round(loop_sec * SR))
    if stereo.shape[0] <= loop_n:
        pad = np.zeros((loop_n - stereo.shape[0], 2), dtype=np.float32)
        return np.vstack([stereo, pad])

    body = stereo[:loop_n].copy()
    tail = stereo[loop_n:]
    wrap_n = min(tail.shape[0], int(round(tail_xfade_sec * SR)), loop_n // 4)
    if wrap_n > 0:
        # Tail naturally decays via FluidSynth reverb; fade tail out smoothly onto bar 1
        fade_out = np.cos(np.linspace(0.0, math.pi * 0.5, wrap_n, dtype=np.float32))[:, None]
        body[:wrap_n] += tail[:wrap_n] * fade_out

    # Tiny 6ms anti-click boundary guard
    edge = min(int(0.006 * SR), loop_n // 16)
    if edge > 1:
        ramp = np.linspace(0.0, 1.0, edge, dtype=np.float32)[:, None]
        body[:edge] *= ramp
        body[-edge:] *= ramp[::-1]
    return body


def master_and_encode_mp3(
    stereo: np.ndarray,
    mp3_path: Path,
    *,
    target_lufs: float = -18.0,
    highpass_hz: float = 60.0,
    is_bgm: bool = True,
    bitrate: str = "192k",
) -> Tuple[int, Dict[str, float]]:
    """
    Transparent linear FFmpeg mastering (ZERO distortion / ZERO `tanh` squashing).
    Returns (mp3_bytes, spectral_metrics_dict).
    """
    mp3_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        in_wav = Path(tmp) / "in.wav"
        master_wav = Path(tmp) / "master.wav"
        # Soft peak safety scale BEFORE writing 16-bit WAV so input never clips
        peak_in = float(np.max(np.abs(stereo))) + 1e-8
        safe_in = stereo * (0.88 / peak_in) if peak_in > 0.88 else stereo
        write_wav_stereo(in_wav, safe_in)

        if is_bgm:
            # Clean studio acoustic polish: remove sub-60Hz rumble, gently scoop 230Hz boxiness,
            # lift natural acoustic air at 4.5kHz, and linearly normalize loudness (-18 LUFS, TP -1.5 dBFS).
            af = (
                f"highpass=f={highpass_hz}:poles=2,"
                "equalizer=f=230:t=q:w=1.2:g=-1.6,"
                "treble=g=1.4:f=4500:t=s:w=0.7,"
                f"loudnorm=I={target_lufs}:TP=-1.5:LRA=11:linear=true"
            )
        else:
            af = (
                f"highpass=f={highpass_hz}:poles=2,"
                f"loudnorm=I={target_lufs}:TP=-1.5:LRA=12:linear=true"
            )

        # Render mastered WAV first so we can run exact spectral & clipping verification
        res_wav = subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(in_wav), "-af", af, "-ar", str(SR), "-ac", "2", str(master_wav)],
            capture_output=True,
            text=True,
        )
        if res_wav.returncode != 0:
            raise RuntimeError(f"FFmpeg master WAV failed: {res_wav.stderr}")

        mastered = read_wav_stereo(master_wav)
        # Final linear peak guard (strictly <= -1.5 dBFS = 0.841, zero clipping!)
        mx = float(np.max(np.abs(mastered)))
        if mx > 0.841:
            mastered *= 0.841 / mx
            write_wav_stereo(master_wav, mastered)

        metrics = analyze_audio_quality(mastered)

        # Encode crisp 192 kbps MP3
        res_mp3 = subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", str(master_wav),
                "-c:a", "libmp3lame",
                "-b:a", bitrate,
                "-ar", str(SR),
                str(mp3_path),
            ],
            capture_output=True,
            text=True,
        )
        if res_mp3.returncode != 0:
            raise RuntimeError(f"FFmpeg MP3 encode failed: {res_mp3.stderr}")

    return mp3_path.stat().st_size, metrics


def analyze_audio_quality(stereo: np.ndarray) -> Dict[str, float]:
    """Computes exact peak, RMS, crest factor, clipped samples, and 4-band spectral energy %."""
    mono = 0.5 * (stereo[:, 0] + stereo[:, 1])
    peak = float(np.max(np.abs(stereo)))
    rms = float(np.sqrt(np.mean(stereo ** 2))) + 1e-12
    peak_db = 20.0 * math.log10(max(1e-9, peak))
    rms_db = 20.0 * math.log10(rms)
    crest_db = peak_db - rms_db
    clipped = int(np.sum(np.abs(stereo) >= 0.99))

    spec = np.abs(np.fft.rfft(mono)) ** 2
    freqs = np.fft.rfftfreq(len(mono), d=1.0 / SR)
    total = float(np.sum(spec)) + 1e-12

    def band_pct(lo: float, hi: float) -> float:
        mask = (freqs >= lo) & (freqs < hi)
        return 100.0 * float(np.sum(spec[mask])) / total

    return {
        "peak_dbfs": round(peak_db, 2),
        "rms_dbfs": round(rms_db, 2),
        "crest_db": round(crest_db, 2),
        "clipped_samples": clipped,
        "sub_20_60_pct": round(band_pct(20, 60), 2),
        "warm_60_500_pct": round(band_pct(60, 500), 2),
        "clarity_500_4k_pct": round(band_pct(500, 4000), 2),
        "air_4k_12k_pct": round(band_pct(4000, 12000), 2),
    }


# ==============================================================================
# 5 ORIGINAL STUDIO ACOUSTIC COMPOSITIONS (MINECRAFT C418 x GHIBLI x VIETNAMESE)
# ==============================================================================

def compose_bgm_hub() -> Tuple[MidiScore, float, float]:
    """
    Sảnh Chính · Nắng Sớm Bảo Tàng
    C Major · 3/4 Cozy Waltz · 84 BPM · 16 bars (48 beats = 34.29s)
    Acoustic Grand Piano + Nylon Guitar + Orchestral Harp + Wood Flute + whisper upper Strings
    """
    bpm = 84.0
    beats_per_bar = 3.0
    num_bars = 16
    loop_beats = num_bars * beats_per_bar
    s = MidiScore(bpm=bpm, seed=101)

    s.setup_channel(0, 0, volume=106, pan=64, reverb_send=42)   # Acoustic Grand Piano
    s.setup_channel(1, 24, volume=86, pan=44, reverb_send=38)   # Nylon Guitar
    s.setup_channel(2, 46, volume=78, pan=86, reverb_send=52)   # Orchestral Harp
    s.setup_channel(3, 73, volume=70, pan=74, reverb_send=54)   # Wood Flute
    s.setup_channel(4, 48, volume=48, pan=64, reverb_send=58)   # Airy Upper Strings

    # Bright, open C Major waltz progression (A - A' - B - A)
    chords = [
        # A (bars 0-3)
        ("C3", ["G3", "C4", "E4", "B4"]),   # Cmaj7
        ("A2", ["E3", "A3", "C4", "G4"]),   # Am7
        ("F2", ["C3", "F3", "A3", "E4"]),   # Fmaj7
        ("G2", ["D3", "G3", "B3", "E4"]),   # G6
        # A' (bars 4-7)
        ("C3", ["G3", "C4", "E4", "D5"]),   # Cadd9
        ("E2", ["B2", "E3", "G3", "D4"]),   # Em7
        ("F2", ["C3", "F3", "A3", "E4"]),   # Fmaj7
        ("G2", ["D3", "G3", "C4", "A4"]),   # G9sus4
        # B (bars 8-11) — warm sunlit lift
        ("F2", ["C3", "F3", "A3", "E4"]),   # Fmaj7
        ("G2", ["D3", "G3", "B3", "D4"]),   # G
        ("E2", ["B2", "E3", "G3", "D4"]),   # Em7
        ("A2", ["E3", "A3", "C4", "E4"]),   # Am7
        # A return (bars 12-15)
        ("D3", ["A3", "D4", "F4", "C5"]),   # Dm7
        ("G2", ["D3", "G3", "B3", "E4"]),   # G6
        ("C3", ["G3", "C4", "D4", "E4"]),   # Cadd9
        ("C3", ["G3", "C4", "E4", "G4"]),   # Cmaj
    ]

    for bar, (bass, notes) in enumerate(chords):
        t0 = bar * beats_per_bar
        s.add_sustain_bar(0, t0, beats_per_bar)

        # Gentle Piano waltz left hand: bass on 1, warm open voicing on 2 & 3
        s.add_note(0, bass, t0, 2.75, 62)
        s.add_rolled_chord(0, notes[:3], t0 + 1.0, 1.65, 52, spread_beats=0.03)
        s.add_note(0, notes[1], t0 + 2.0, 0.85, 44)

        # Nylon Guitar warm flowing 3/4 arpeggio (6 eighth notes per bar)
        g_pat = [notes[0], notes[1], notes[2], notes[3], notes[2], notes[1]]
        g_vel = [62, 48, 54, 58, 48, 44]
        for step, (gn, gv) in enumerate(zip(g_pat, g_vel)):
            s.add_note(1, gn, t0 + step * 0.5, 0.72, gv, jitter_beats=0.014)

        # Orchestral Harp shimmering sweep every 2 bars
        if bar % 2 == 0:
            s.add_rolled_chord(2, notes, t0, 2.6, 56, spread_beats=0.14)

        # Whisper-light upper Strings only in section B (bars 8-13), strictly mid-high register
        if 8 <= bar <= 13:
            for st_note in notes[1:3]:
                # Shift up into comfortable airy register (C4-G5)
                p = note_midi(st_note)
                while p < 60:
                    p += 12
                s.add_note(4, p, t0, beats_per_bar - 0.15, 42, jitter_beats=0.02)

    # Singing, memorable Piano lead melody (G4–G5, clear & warm like Ghibli / C418)
    piano_melody = [
        # A (bars 0-3)
        (0.0, "E5", 1.5, 76), (1.5, "G5", 0.5, 70), (2.0, "D5", 1.0, 68),
        (3.0, "C5", 1.5, 74), (4.5, "B4", 0.5, 66), (5.0, "A4", 1.0, 64),
        (6.0, "A4", 1.0, 70), (7.0, "C5", 1.0, 74), (8.0, "E5", 1.0, 78),
        (9.0, "D5", 2.5, 72),
        # A' (bars 4-7)
        (12.0, "E5", 1.5, 78), (13.5, "G5", 0.5, 72), (14.0, "A5", 1.0, 76),
        (15.0, "G5", 1.5, 74), (16.5, "E5", 0.5, 68), (17.0, "D5", 1.0, 68),
        (18.0, "C5", 1.0, 72), (19.0, "E5", 1.0, 76), (20.0, "D5", 1.0, 70),
        (21.0, "C5", 2.0, 70), (23.0, "D5", 0.9, 64),
        # B (bars 8-11) — lyrical soaring lift
        (24.0, "E5", 2.0, 80), (26.0, "C5", 1.0, 70),
        (27.0, "D5", 2.0, 76), (29.0, "B4", 1.0, 68),
        (30.0, "G5", 1.5, 80), (31.5, "E5", 0.5, 72), (32.0, "D5", 1.0, 70),
        (33.0, "C5", 2.5, 72),
        # A return (bars 12-15) — warm home resolution
        (36.0, "A4", 1.0, 70), (37.0, "C5", 1.0, 74), (38.0, "F5", 1.0, 78),
        (39.0, "E5", 1.5, 76), (40.5, "D5", 0.5, 70), (41.0, "B4", 1.0, 66),
        (42.0, "D5", 1.5, 72), (43.5, "E5", 0.5, 70), (44.0, "C5", 1.0, 74),
        (45.0, "C5", 2.8, 68),
    ]
    for b, n, d, v in piano_melody:
        s.add_note(0, n, b, d, v, jitter_beats=0.015)

    # Airy Wood Flute answering phrases in section B
    flute_phrases = [
        (25.5, "G5", 1.4, 58), (28.5, "G5", 1.4, 56),
        (33.5, "E5", 1.2, 54), (34.75, "G5", 1.2, 58),
        (39.0, "G5", 2.0, 56), (42.0, "G5", 1.8, 54), (45.0, "E5", 2.6, 50),
    ]
    for b, n, d, v in flute_phrases:
        s.add_note(3, n, b, d, v, jitter_beats=0.018)

    loop_sec = loop_beats * (60.0 / bpm)
    return s, loop_sec, loop_beats + 4.0


def compose_bgm_dong_son() -> Tuple[MidiScore, float, float]:
    """
    Chương 1 · Sương Sớm Văn Lang
    G Major Pentatonic · 4/4 Flowing · 82 BPM · 16 bars (64 beats = 46.83s)
    Acoustic Grand Piano + Nylon Guitar + Wooden Marimba + Bamboo-style Wood Flute
    """
    bpm = 82.0
    beats_per_bar = 4.0
    num_bars = 16
    loop_beats = num_bars * beats_per_bar
    s = MidiScore(bpm=bpm, seed=202)

    s.setup_channel(0, 0, volume=102, pan=60, reverb_send=40)   # Acoustic Grand Piano
    s.setup_channel(1, 24, volume=88, pan=42, reverb_send=36)   # Nylon Guitar
    s.setup_channel(2, 12, volume=82, pan=84, reverb_send=38)   # Wooden Marimba (T'rung warmth)
    s.setup_channel(3, 73, volume=74, pan=72, reverb_send=52)   # Wood Flute (Sáo trúc vibe)
    s.setup_channel(4, 46, volume=70, pan=52, reverb_send=48)   # Orchestral Harp

    chords = [
        # A
        ("G2", ["D3", "G3", "A3", "B3", "D4"]),   # Gadd9
        ("E2", ["B2", "E3", "G3", "B3", "D4"]),   # Em7
        ("C3", ["G3", "C4", "D4", "E4", "G4"]),   # Cadd9
        ("D3", ["A3", "D4", "E4", "F#4", "A4"]),  # D6/9
        # A'
        ("G2", ["D3", "G3", "B3", "D4", "F#4"]),  # Gmaj7
        ("B2", ["F#3", "B3", "D4", "F#4", "A4"]), # Bm7
        ("C3", ["G3", "C4", "E4", "G4", "B4"]),   # Cmaj7
        ("D3", ["A3", "D4", "G4", "A4", "E5"]),   # D9sus4
        # B — open sunlit Vietnamese valley lift
        ("C3", ["G3", "C4", "E4", "G4", "D5"]),   # Cmaj9
        ("D3", ["A3", "D4", "F#4", "A4", "E5"]),  # D6
        ("B2", ["F#3", "B3", "D4", "F#4", "A4"]), # Bm7
        ("E2", ["B2", "E3", "G3", "B3", "D4"]),   # Em7
        # A return
        ("A2", ["E3", "A3", "C4", "E4", "G4"]),   # Am7
        ("D3", ["A3", "D4", "F#4", "A4", "D5"]),  # D
        ("G2", ["D3", "G3", "A3", "B3", "D4"]),   # Gadd9
        ("G2", ["D3", "G3", "B3", "D4", "G4"]),   # G
    ]

    for bar, (bass, notes) in enumerate(chords):
        t0 = bar * beats_per_bar
        s.add_sustain_bar(0, t0, beats_per_bar)

        # Piano warm rhythmic anchor
        s.add_note(0, bass, t0, 3.6, 62)
        s.add_rolled_chord(0, notes[1:4], t0, 2.2, 54, spread_beats=0.035)
        s.add_note(0, notes[2], t0 + 2.5, 1.3, 46)

        # Flowing 8th-note Nylon Guitar fingerpicking
        g_idx = [0, 1, 2, 1, 3, 2, 1, 2]
        g_vel = [62, 46, 54, 46, 58, 48, 50, 44]
        for step, (idx, gv) in enumerate(zip(g_idx, g_vel)):
            s.add_note(1, notes[idx], t0 + step * 0.5, 0.78, gv, jitter_beats=0.013)

        # Wooden Marimba gentle syncopated pentatonic sparkle (bars 2..15)
        if bar >= 2:
            m_steps = [(0.5, 3, 52), (1.5, 4, 58), (2.5, 2, 50), (3.5, 3, 54)]
            for offset, idx, mv in m_steps:
                s.add_note(2, notes[idx], t0 + offset, 0.55, mv, jitter_beats=0.012)

        if bar in (0, 4, 8, 12, 14):
            s.add_rolled_chord(4, notes[1:5], t0, 3.2, 54, spread_beats=0.12)

    # Pentatonic Piano melody (G4–G5)
    mel = [
        # A
        (0.0, "B4", 1.0, 74), (1.0, "D5", 1.0, 78), (2.0, "E5", 1.5, 80), (3.5, "D5", 0.5, 70),
        (4.0, "B4", 1.5, 74), (5.5, "A4", 0.5, 68), (6.0, "G4", 2.0, 70),
        (8.0, "A4", 1.0, 72), (9.0, "B4", 1.0, 74), (10.0, "D5", 1.5, 78), (11.5, "E5", 0.5, 74),
        (12.0, "D5", 3.5, 74),
        # A'
        (16.0, "B4", 1.0, 76), (17.0, "D5", 1.0, 78), (18.0, "G5", 1.5, 82), (19.5, "E5", 0.5, 74),
        (20.0, "D5", 1.5, 76), (21.5, "B4", 0.5, 70), (22.0, "A4", 2.0, 70),
        (24.0, "G4", 1.0, 72), (25.0, "A4", 1.0, 74), (26.0, "B4", 1.0, 76), (27.0, "D5", 1.0, 78),
        (28.0, "A4", 3.2, 72),
        # B
        (32.0, "E5", 1.5, 80), (33.5, "G5", 0.5, 76), (34.0, "E5", 1.0, 74), (35.0, "D5", 1.0, 72),
        (36.0, "D5", 1.5, 76), (37.5, "E5", 0.5, 72), (38.0, "A4", 2.0, 70),
        (40.0, "B4", 1.0, 74), (41.0, "D5", 1.0, 76), (42.0, "F#5", 1.0, 78), (43.0, "E5", 1.0, 74),
        (44.0, "D5", 1.5, 74), (45.5, "B4", 0.5, 70), (46.0, "G4", 2.0, 68),
        # A return
        (48.0, "A4", 1.0, 72), (49.0, "C5", 1.0, 74), (50.0, "E5", 1.5, 78), (51.5, "D5", 0.5, 72),
        (52.0, "D5", 1.5, 76), (53.5, "B4", 0.5, 70), (54.0, "A4", 2.0, 70),
        (56.0, "B4", 1.0, 74), (57.0, "A4", 1.0, 70), (58.0, "G4", 2.0, 74),
        (60.0, "G4", 3.5, 68),
    ]
    for b, n, d, v in mel:
        s.add_note(0, n, b, d, v, jitter_beats=0.015)

    # Airy Wood Flute folk phrasing (bright Vietnamese bamboo color)
    flute = [
        (6.0, "D5", 1.8, 56), (13.0, "G5", 1.2, 58), (14.25, "E5", 1.4, 54),
        (22.0, "D5", 1.6, 56), (29.0, "E5", 1.5, 58), (30.5, "D5", 1.2, 54),
        (32.0, "G5", 2.5, 62), (36.0, "F#5", 2.2, 58), (40.0, "D5", 1.8, 56), (42.0, "B5", 1.5, 52),
        (44.0, "G5", 2.5, 56), (52.0, "F#5", 2.0, 56), (56.0, "D5", 2.5, 54), (60.0, "B4", 3.2, 50),
    ]
    for b, n, d, v in flute:
        s.add_note(3, n, b, d, v, jitter_beats=0.018)

    loop_sec = loop_beats * (60.0 / bpm)
    return s, loop_sec, loop_beats + 4.0


def compose_bgm_cham_pa() -> Tuple[MidiScore, float, float]:
    """
    Chương 2 · Nắng Chiều Tháp Cổ
    D Major · 6/8 Warm Coastal Flow · 76 BPM · 16 bars (48 beats = 37.89s)
    Nylon Guitar + Acoustic Piano + Orchestral Harp + Wood Flute + soft Koto shimmer
    """
    bpm = 76.0
    beats_per_bar = 3.0  # 6 eighth-notes per bar (6/8)
    num_bars = 16
    loop_beats = num_bars * beats_per_bar
    s = MidiScore(bpm=bpm, seed=303)

    s.setup_channel(0, 0, volume=100, pan=64, reverb_send=44)   # Acoustic Grand Piano
    s.setup_channel(1, 24, volume=92, pan=42, reverb_send=40)   # Nylon Guitar (lead pulse)
    s.setup_channel(2, 46, volume=78, pan=86, reverb_send=52)   # Orchestral Harp
    s.setup_channel(3, 73, volume=72, pan=74, reverb_send=54)   # Wood Flute
    s.setup_channel(4, 107, volume=62, pan=88, reverb_send=46)  # Koto (delicate heritage pluck)

    chords = [
        ("D3", ["A3", "D4", "F#4", "C#5"]),   # Dmaj7
        ("B2", ["F#3", "B3", "D4", "A4"]),    # Bm7
        ("G2", ["D3", "G3", "B3", "F#4"]),    # Gmaj7
        ("A2", ["E3", "A3", "C#4", "F#4"]),   # A6
        ("D3", ["A3", "D4", "E4", "F#4"]),    # Dadd9
        ("F#2", ["C#3", "F#3", "A3", "E4"]),  # F#m7
        ("G2", ["D3", "G3", "B3", "F#4"]),    # Gmaj7
        ("A2", ["E3", "A3", "D4", "B4"]),     # A9sus4
        # B
        ("G2", ["D3", "G3", "B3", "F#4"]),    # Gmaj7
        ("A2", ["E3", "A3", "C#4", "E4"]),    # A
        ("F#2", ["C#3", "F#3", "A3", "E4"]),  # F#m7
        ("B2", ["F#3", "B3", "D4", "A4"]),    # Bm7
        # Return
        ("E2", ["B2", "E3", "G3", "D4"]),     # Em7
        ("A2", ["E3", "A3", "C#4", "G4"]),    # A7(13)
        ("D3", ["A3", "D4", "E4", "F#4"]),    # Dadd9
        ("D3", ["A3", "D4", "F#4", "A4"]),    # D
    ]

    for bar, (bass, notes) in enumerate(chords):
        t0 = bar * beats_per_bar
        s.add_sustain_bar(0, t0, beats_per_bar)

        # Warm Piano chord support
        s.add_note(0, bass, t0, 2.7, 60)
        s.add_rolled_chord(0, notes[:3], t0, 2.4, 52, spread_beats=0.04)

        # Coastal 6/8 Nylon Guitar arpeggio
        pat = [0, 1, 2, 3, 2, 1]
        vels = [66, 48, 56, 62, 50, 46]
        for step, (idx, gv) in enumerate(zip(pat, vels)):
            s.add_note(1, notes[idx], t0 + step * 0.5, 0.80, gv, jitter_beats=0.014)

        if bar % 2 == 0:
            s.add_rolled_chord(2, notes, t0 + 1.5, 1.4, 54, spread_beats=0.10)

        # Subtle Koto pentatonic glint on select bars
        if bar in (1, 3, 5, 7, 9, 11, 13, 15):
            s.add_note(4, notes[3], t0 + 1.5, 0.9, 48)
            s.add_note(4, notes[2], t0 + 2.0, 0.8, 44)

    mel = [
        # A
        (0.0, "F#5", 1.5, 74), (1.5, "E5", 0.5, 68), (2.0, "D5", 1.0, 70),
        (3.0, "A4", 1.5, 70), (4.5, "B4", 0.5, 68), (5.0, "D5", 1.0, 72),
        (6.0, "B4", 1.5, 72), (7.5, "D5", 0.5, 70), (8.0, "F#5", 1.0, 76),
        (9.0, "E5", 2.5, 72),
        # A'
        (12.0, "F#5", 1.5, 76), (13.5, "A5", 0.5, 74), (14.0, "F#5", 1.0, 72),
        (15.0, "E5", 1.5, 72), (16.5, "D5", 0.5, 68), (17.0, "C#5", 1.0, 68),
        (18.0, "B4", 1.0, 70), (19.0, "D5", 1.0, 74), (20.0, "E5", 1.0, 76),
        (21.0, "E5", 2.4, 70),
        # B
        (24.0, "G5", 1.5, 78), (25.5, "F#5", 0.5, 74), (26.0, "D5", 1.0, 72),
        (27.0, "E5", 1.5, 76), (28.5, "C#5", 0.5, 70), (29.0, "A4", 1.0, 68),
        (30.0, "A5", 1.5, 76), (31.5, "F#5", 0.5, 72), (32.0, "E5", 1.0, 70),
        (33.0, "D5", 2.5, 72),
        # Return
        (36.0, "B4", 1.0, 70), (37.0, "D5", 1.0, 74), (38.0, "G5", 1.0, 76),
        (39.0, "F#5", 1.5, 74), (40.5, "E5", 0.5, 70), (41.0, "C#5", 1.0, 68),
        (42.0, "E5", 1.5, 72), (43.5, "F#5", 0.5, 70), (44.0, "D5", 1.0, 74),
        (45.0, "D5", 2.8, 68),
    ]
    for b, n, d, v in mel:
        s.add_note(0, n, b, d, v, jitter_beats=0.015)

    flute = [
        (9.5, "A5", 1.8, 56), (21.5, "F#5", 1.8, 56),
        (24.0, "B5", 1.5, 52), (25.5, "A5", 1.4, 54), (27.0, "A5", 1.8, 56),
        (33.5, "F#5", 2.0, 56), (42.0, "A5", 2.2, 54), (45.0, "F#5", 2.6, 50),
    ]
    for b, n, d, v in flute:
        s.add_note(3, n, b, d, v, jitter_beats=0.018)

    loop_sec = loop_beats * (60.0 / bpm)
    return s, loop_sec, loop_beats + 4.0


def compose_bgm_imperial() -> Tuple[MidiScore, float, float]:
    """
    Chương 3 · Sân Rồng Hoàng Thành
    F Major · 4/4 Noble Serene Garden · 78 BPM · 16 bars (64 beats = 49.23s)
    Acoustic Grand Piano + Orchestral Harp + Pizzicato Strings + Wood Flute + airy upper Strings
    """
    bpm = 78.0
    beats_per_bar = 4.0
    num_bars = 16
    loop_beats = num_bars * beats_per_bar
    s = MidiScore(bpm=bpm, seed=404)

    s.setup_channel(0, 0, volume=104, pan=62, reverb_send=44)   # Acoustic Grand Piano
    s.setup_channel(1, 46, volume=86, pan=44, reverb_send=50)   # Orchestral Harp
    s.setup_channel(2, 45, volume=72, pan=84, reverb_send=38)   # Pizzicato Strings
    s.setup_channel(3, 73, volume=72, pan=74, reverb_send=54)   # Wood Flute
    s.setup_channel(4, 48, volume=48, pan=64, reverb_send=58)   # Airy Upper Strings

    chords = [
        ("F2", ["C3", "F3", "A3", "C4", "E4"]),   # Fmaj7
        ("D3", ["A3", "D4", "F4", "A4", "C5"]),   # Dm7
        ("Bb2", ["F3", "Bb3", "D4", "F4", "A4"]), # Bbmaj7
        ("C3", ["G3", "C4", "D4", "E4", "A4"]),   # C6/9
        ("F2", ["C3", "F3", "G3", "A3", "C4"]),   # Fadd9
        ("A2", ["E3", "A3", "C4", "E4", "G4"]),   # Am7
        ("Bb2", ["F3", "Bb3", "D4", "F4", "A4"]), # Bbmaj7
        ("C3", ["G3", "C4", "F4", "G4", "D5"]),   # C9sus4
        # B — noble imperial sunlit courtyard
        ("Bb2", ["F3", "Bb3", "D4", "F4", "A4"]), # Bbmaj7
        ("C3", ["G3", "C4", "E4", "G4", "A4"]),   # C6
        ("A2", ["E3", "A3", "C4", "E4", "G4"]),   # Am7
        ("D3", ["A3", "D4", "F4", "A4", "C5"]),   # Dm7
        # Return
        ("G2", ["D3", "G3", "Bb3", "D4", "F4"]),  # Gm7
        ("C3", ["G3", "C4", "E4", "G4", "Bb4"]),  # C7(9)
        ("F2", ["C3", "F3", "G3", "A3", "C4"]),   # Fadd9
        ("F2", ["C3", "F3", "A3", "C4", "F4"]),   # F
    ]

    for bar, (bass, notes) in enumerate(chords):
        t0 = bar * beats_per_bar
        s.add_sustain_bar(0, t0, beats_per_bar)

        s.add_note(0, bass, t0, 3.6, 62)
        s.add_rolled_chord(0, notes[1:4], t0, 2.5, 54, spread_beats=0.04)

        # Flowing Harp courtyard arpeggios
        h_pat = [0, 1, 2, 3, 4, 3, 2, 1]
        h_vel = [62, 50, 56, 60, 64, 52, 54, 48]
        for step, (idx, hv) in enumerate(zip(h_pat, h_vel)):
            s.add_note(1, notes[idx], t0 + step * 0.5, 0.95, hv, jitter_beats=0.014)

        # Delicate courtly Pizzicato pulses on beats 2 & 4
        if bar >= 2:
            s.add_note(2, notes[2], t0 + 1.0, 0.45, 52)
            s.add_note(2, notes[3], t0 + 3.0, 0.45, 50)

        # Airy upper strings in section B (bars 8..13)
        if 8 <= bar <= 13:
            for st_note in notes[2:4]:
                p = note_midi(st_note)
                while p < 60:
                    p += 12
                s.add_note(4, p, t0, 3.7, 42)

    mel = [
        # A
        (0.0, "A4", 1.0, 74), (1.0, "C5", 1.0, 78), (2.0, "F5", 1.5, 80), (3.5, "E5", 0.5, 72),
        (4.0, "D5", 1.5, 76), (5.5, "C5", 0.5, 70), (6.0, "A4", 2.0, 70),
        (8.0, "Bb4", 1.0, 72), (9.0, "C5", 1.0, 74), (10.0, "D5", 1.5, 78), (11.5, "F5", 0.5, 74),
        (12.0, "E5", 3.4, 74),
        # A'
        (16.0, "A4", 1.0, 76), (17.0, "C5", 1.0, 78), (18.0, "G5", 1.5, 82), (19.5, "F5", 0.5, 74),
        (20.0, "E5", 1.5, 76), (21.5, "D5", 0.5, 70), (22.0, "C5", 2.0, 72),
        (24.0, "D5", 1.0, 74), (25.0, "C5", 1.0, 72), (26.0, "A4", 1.0, 70), (27.0, "C5", 1.0, 74),
        (28.0, "G4", 3.4, 70),
        # B
        (32.0, "F5", 1.5, 80), (33.5, "G5", 0.5, 76), (34.0, "A5", 1.0, 78), (35.0, "F5", 1.0, 74),
        (36.0, "E5", 1.5, 76), (37.5, "D5", 0.5, 70), (38.0, "C5", 2.0, 72),
        (40.0, "E5", 1.0, 74), (41.0, "G5", 1.0, 78), (42.0, "F5", 1.0, 76), (43.0, "E5", 1.0, 74),
        (44.0, "D5", 3.4, 74),
        # Return
        (48.0, "D5", 1.0, 74), (49.0, "F5", 1.0, 78), (50.0, "G5", 1.5, 80), (51.5, "F5", 0.5, 72),
        (52.0, "E5", 1.5, 76), (53.5, "D5", 0.5, 70), (54.0, "C5", 2.0, 72),
        (56.0, "A4", 1.0, 72), (57.0, "G4", 1.0, 70), (58.0, "F4", 2.0, 72),
        (60.0, "F4", 3.5, 68),
    ]
    for b, n, d, v in mel:
        s.add_note(0, n, b, d, v, jitter_beats=0.015)

    flute = [
        (12.5, "G5", 1.8, 56), (28.5, "C5", 1.8, 56), (30.5, "D5", 1.2, 54),
        (32.0, "A5", 2.2, 58), (36.0, "G5", 2.4, 56), (44.0, "F5", 2.6, 56),
        (52.0, "G5", 2.0, 56), (56.0, "C5", 2.5, 54), (60.0, "A4", 3.2, 50),
    ]
    for b, n, d, v in flute:
        s.add_note(3, n, b, d, v, jitter_beats=0.018)

    loop_sec = loop_beats * (60.0 / bpm)
    return s, loop_sec, loop_beats + 4.0


def compose_bgm_museum() -> Tuple[MidiScore, float, float]:
    """
    Đại Bảo Tàng · Sảnh Ngọc Lưu Ly
    C Major / F Lydian · 4/4 Minecraft C418 Calm · 72 BPM · 16 bars (64 beats = 53.33s)
    Solo Acoustic Grand Piano + Celesta crystal glints + Orchestral Harp + whisper upper Strings
    """
    bpm = 72.0
    beats_per_bar = 4.0
    num_bars = 16
    loop_beats = num_bars * beats_per_bar
    s = MidiScore(bpm=bpm, seed=505)

    s.setup_channel(0, 0, volume=106, pan=64, reverb_send=48)   # Acoustic Grand Piano (hero)
    s.setup_channel(1, 46, volume=76, pan=42, reverb_send=54)   # Orchestral Harp
    s.setup_channel(2, 8, volume=64, pan=86, reverb_send=56)    # Celesta (sunlight on glass)
    s.setup_channel(3, 49, volume=44, pan=64, reverb_send=60)   # Slow Strings (ultra-thin halo)

    chords = [
        ("C3", ["G3", "C4", "E4", "B4"]),   # Cmaj7
        ("G2", ["D3", "G3", "B3", "F#4"]),  # Gmaj7
        ("A2", ["E3", "A3", "C4", "G4"]),   # Am7
        ("F2", ["C3", "F3", "A3", "E4"]),   # Fmaj7
        ("C3", ["G3", "C4", "D4", "E4"]),   # Cadd9
        ("E2", ["B2", "E3", "G3", "D4"]),   # Em7
        ("F2", ["C3", "F3", "A3", "E4"]),   # Fmaj7
        ("G2", ["D3", "G3", "C4", "D4"]),   # Gsus4
        # B — quiet crystalline reflection
        ("F2", ["C3", "F3", "A3", "E4"]),   # Fmaj7
        ("G2", ["D3", "G3", "B3", "D4"]),   # G
        ("E2", ["B2", "E3", "G3", "D4"]),   # Em7
        ("A2", ["E3", "A3", "C4", "E4"]),   # Am7
        # Return
        ("D3", ["A3", "D4", "F4", "C5"]),   # Dm7
        ("G2", ["D3", "G3", "B3", "E4"]),   # G6
        ("F2", ["C3", "F3", "A3", "C4"]),   # F
        ("C3", ["G3", "C4", "E4", "G4"]),   # C
    ]

    for bar, (bass, notes) in enumerate(chords):
        t0 = bar * beats_per_bar
        s.add_sustain_bar(0, t0, beats_per_bar)

        # Spacious C418-style piano broken chords (breathing openly, never rushed!)
        s.add_note(0, bass, t0, 3.7, 58)
        s.add_note(0, notes[0], t0 + 0.5, 3.1, 52)
        s.add_note(0, notes[1], t0 + 1.0, 2.7, 54)
        s.add_note(0, notes[2], t0 + 2.0, 1.8, 52)
        s.add_note(0, notes[3], t0 + 3.0, 0.9, 46)

        # Gentle Harp arpeggio on alternating bars
        if bar % 2 == 0:
            s.add_rolled_chord(1, notes, t0, 3.2, 52, spread_beats=0.18)

        # Celesta crystal glint on quiet beats
        if bar in (1, 3, 5, 7, 9, 11, 13, 15):
            p = note_midi(notes[3])
            if p < 72:
                p += 12
            s.add_note(2, p, t0 + 2.5, 1.4, 44)

        # Thin airy upper strings only in bars 8..13
        if 8 <= bar <= 13:
            for st_note in notes[1:3]:
                p = note_midi(st_note)
                while p < 60:
                    p += 12
                s.add_note(3, p, t0, 3.7, 38)

    # Pure, contemplative Piano melody
    mel = [
        (0.0, "G5", 2.0, 72), (2.0, "E5", 2.0, 68),
        (4.0, "D5", 2.0, 68), (6.0, "B4", 2.0, 64),
        (8.0, "C5", 1.5, 70), (9.5, "D5", 0.5, 66), (10.0, "E5", 2.0, 72),
        (12.0, "A4", 2.0, 66), (14.0, "C5", 2.0, 68),
        (16.0, "G5", 1.5, 74), (17.5, "E5", 0.5, 68), (18.0, "D5", 2.0, 70),
        (20.0, "B4", 2.0, 66), (22.0, "D5", 2.0, 68),
        (24.0, "E5", 1.5, 72), (25.5, "C5", 0.5, 68), (26.0, "A4", 2.0, 66),
        (28.0, "D5", 3.5, 68),
        # B
        (32.0, "E5", 2.0, 74), (34.0, "G5", 2.0, 76),
        (36.0, "D5", 2.0, 72), (38.0, "G5", 2.0, 74),
        (40.0, "E5", 1.5, 74), (41.5, "D5", 0.5, 68), (42.0, "B4", 2.0, 68),
        (44.0, "C5", 3.5, 70),
        # Return
        (48.0, "A4", 1.5, 68), (49.5, "C5", 0.5, 68), (50.0, "F5", 2.0, 74),
        (52.0, "E5", 1.5, 72), (53.5, "D5", 0.5, 68), (54.0, "B4", 2.0, 66),
        (56.0, "C5", 2.0, 70), (58.0, "A4", 2.0, 66),
        (60.0, "G4", 3.6, 66),
    ]
    for b, n, d, v in mel:
        s.add_note(0, n, b, d, v, jitter_beats=0.016)

    loop_sec = loop_beats * (60.0 / bpm)
    return s, loop_sec, loop_beats + 4.0


# ==============================================================================
# CLEAN L2-NORMALIZED ROOM REVERB & ORGANIC AMBIENCE / FOLEY SFX
# ==============================================================================

def make_clean_room_ir(duration_sec: float = 0.85, seed: int = 77) -> np.ndarray:
    """
    Properly L2-energy-normalized short stone chamber IR (UNIT gain, ZERO blowup!).
    """
    rng = np.random.default_rng(seed)
    n = int(duration_sec * SR)
    t = np.arange(n, dtype=np.float32) / SR
    ir = np.zeros((n, 2), dtype=np.float32)
    for ch in range(2):
        noise = rng.normal(0.0, 1.0, n).astype(np.float32)
        env = np.exp(-t * 6.5) * np.minimum(1.0, t / 0.015)
        raw = noise * env
        # Gentle natural room damping at 3.8 kHz
        spec = np.fft.rfft(raw)
        freqs = np.fft.rfftfreq(n, d=1.0 / SR)
        spec *= 1.0 / np.sqrt(1.0 + (freqs / 3800.0) ** 2)
        clean = np.fft.irfft(spec, n=n).astype(np.float32)
        # Strictly L2-normalized so convolution output stays ~1.0x gain (NEVER 21x!)
        l2 = float(np.sqrt(np.sum(clean ** 2))) + 1e-8
        ir[:, ch] = clean / l2
    return ir


def convolve_unit_room(stereo: np.ndarray, ir: np.ndarray, wet_mix: float = 0.22) -> np.ndarray:
    n_sig = stereo.shape[0]
    n_ir = ir.shape[0]
    n_fft = 1 << (n_sig + n_ir - 1).bit_length()
    wet = np.zeros((n_sig, 2), dtype=np.float32)
    for ch in range(2):
        s_fft = np.fft.rfft(stereo[:, ch], n=n_fft)
        i_fft = np.fft.rfft(ir[:, ch], n=n_fft)
        wet[:, ch] = np.fft.irfft(s_fft * i_fft, n=n_fft)[:n_sig].astype(np.float32)
    return stereo * (1.0 - wet_mix * 0.35) + wet * wet_mix


def bandpass_fft(sig: np.ndarray, lo_hz: float, hi_hz: float) -> np.ndarray:
    n = sig.shape[0]
    spec = np.fft.rfft(sig, axis=0)
    freqs = np.fft.rfftfreq(n, d=1.0 / SR)
    hp = 1.0 / np.sqrt(1.0 + (max(20.0, lo_hz) / np.maximum(1.0, freqs)) ** 4)
    lp = 1.0 / np.sqrt(1.0 + (freqs / max(100.0, hi_hz)) ** 4)
    resp = hp * lp
    spec *= resp[:, None] if sig.ndim == 2 else resp
    return np.fft.irfft(spec, n=n, axis=0).astype(np.float32)


def place_stereo(buf: np.ndarray, sig: np.ndarray, start_sec: float, pan: float = 0.0, gain: float = 1.0) -> None:
    idx = int(start_sec * SR)
    if idx < 0 or idx >= buf.shape[0]:
        return
    n = min(sig.shape[0], buf.shape[0] - idx)
    if n <= 0:
        return
    if sig.ndim == 1:
        ang = (pan + 1.0) * math.pi * 0.25
        buf[idx : idx + n, 0] += sig[:n] * (math.cos(ang) * gain)
        buf[idx : idx + n, 1] += sig[:n] * (math.sin(ang) * gain)
    else:
        buf[idx : idx + n] += sig[:n] * gain


def render_clean_cave_spring_ambience(room_ir: np.ndarray, dur: float = 24.0) -> np.ndarray:
    """
    Ultra-quiet, serene subterranean crystal water droplets with near-silent room air
    (ZERO horror rumble, ZERO waterfall hiss, ZERO distortion!).
    """
    rng = np.random.default_rng(707)
    total_dur = dur + 2.0
    n = int(total_dur * SR)
    buf = np.zeros((n, 2), dtype=np.float32)

    # Whisper-quiet organic stone chamber air (kept around -46 dBFS, zero hiss)
    for ch in range(2):
        raw = rng.normal(0.0, 1.0, n).astype(np.float32)
        air = bandpass_fft(raw, 280.0, 950.0)
        t = np.arange(n, dtype=np.float32) / SR
        swell = 0.8 + 0.2 * np.sin(2.0 * math.pi * (0.05 + ch * 0.014) * t)
        buf[:, ch] = air * swell * 0.004

    # Soft, sparkling crystal water droplets in C Major pentatonic (G5–E6)
    drip_notes = [note_hz("G5"), note_hz("A5"), note_hz("C6"), note_hz("D6"), note_hz("E6")]
    times = np.linspace(1.6, dur - 1.6, 8)
    for idx, dt in enumerate(times):
        jt = float(dt + rng.uniform(-0.35, 0.35))
        dn = int(0.14 * SR)
        t = np.arange(dn, dtype=np.float32) / SR
        f0 = drip_notes[idx % len(drip_notes)]
        f_inst = f0 * (0.86 + 0.26 * np.minimum(1.0, t / 0.042))
        phase = 2.0 * math.pi * np.cumsum(f_inst) / SR
        drip = np.sin(phase) * np.exp(-t * 36.0) * np.minimum(1.0, t / 0.005)
        place_stereo(buf, drip.astype(np.float32), jt, pan=float(rng.uniform(-0.6, 0.6)), gain=0.22)

    buf = convolve_unit_room(buf, room_ir, wet_mix=0.45)
    looped = make_seamless_loop(buf, loop_sec=dur, tail_xfade_sec=1.6)
    peak = float(np.max(np.abs(looped))) + 1e-8
    return (looped * (0.36 / peak)).astype(np.float32)


def render_clean_sfx_pack(
    room_ir: np.ndarray,
    fluidsynth_exe: Path,
    soundfont: Path,
) -> Dict[str, np.ndarray]:
    """
    Crisp, clean, studio-grade Foley & musical cues:
    - Musical cues (`sfx_clay_buffer`, `sfx_unbox_legendary`, `sfx_bronze_drum_hero`)
      rendered via FluidSynth real sampled Harp / Piano / Celesta / Timpani!
    - 4 tactile excavation impacts + seismic bomb rendered cleanly with L2-normalized room tail.
    """
    rng = np.random.default_rng(2026)
    sfx: Dict[str, np.ndarray] = {}

    def finish_clean(sig: np.ndarray, wet: float = 0.16) -> np.ndarray:
        st = np.stack([sig, sig], axis=1) if sig.ndim == 1 else sig.copy()
        if wet > 0:
            st = convolve_unit_room(st, room_ir, wet_mix=wet)
        peak = float(np.max(np.abs(st))) + 1e-8
        return (st * (0.82 / peak)).astype(np.float32)

    # 1. Alluvial Sand dig (crisp loose sand rustle + soft earth thump)
    n = int(0.24 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    sand = bandpass_fft(rng.normal(0, 1, n).astype(np.float32), 450.0, 4200.0) * np.exp(-t * 18.0) * np.minimum(1.0, t / 0.008)
    thump = np.sin(2 * math.pi * 110.0 * np.exp(-t * 14.0) * t) * np.exp(-t * 22.0) * 0.35
    sfx["sfx_dig_alluvial"] = finish_clean(sand * 0.72 + thump, wet=0.10)

    # 2. Rammed Earth dig (packed clay & terracotta crunch)
    n = int(0.28 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    crunch = bandpass_fft(rng.normal(0, 1, n).astype(np.float32), 320.0, 3200.0) * np.exp(-t * 15.0) * np.minimum(1.0, t / 0.005)
    body = np.sin(2 * math.pi * 140.0 * np.exp(-t * 11.0) * t) * np.exp(-t * 17.0) * 0.55
    sfx["sfx_dig_rammed"] = finish_clean(crunch * 0.65 + body, wet=0.12)

    # 3. Ancient Limestone hit (crisp stone chisel clink)
    n = int(0.32 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    click = bandpass_fft(rng.normal(0, 1, n).astype(np.float32), 900.0, 5600.0) * np.exp(-t * 32.0)
    stone = (
        0.50 * np.sin(2 * math.pi * 640.0 * t) * np.exp(-t * 24.0)
        + 0.35 * np.sin(2 * math.pi * 1180.0 * t) * np.exp(-t * 30.0)
        + 0.25 * np.sin(2 * math.pi * 220.0 * t) * np.exp(-t * 19.0)
    )
    sfx["sfx_dig_limestone"] = finish_clean(click * 0.55 + stone * 0.75, wet=0.16)

    # 4. Sealed Monolith strike (bright crystalline bronze/anvil ring — zero harshness)
    n = int(0.46 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    spark = bandpass_fft(rng.normal(0, 1, n).astype(np.float32), 1800.0, 7500.0) * np.exp(-t * 28.0) * 0.40
    ring = (
        0.48 * np.sin(2 * math.pi * 523.25 * t) * np.exp(-t * 7.5)   # C5
        + 0.32 * np.sin(2 * math.pi * 783.99 * t) * np.exp(-t * 9.5) # G5
        + 0.22 * np.sin(2 * math.pi * 1567.98 * t) * np.exp(-t * 14.0)
    )
    sfx["sfx_dig_monolith"] = finish_clean(spark + ring, wet=0.22)

    # 5. Seismic Bomb (punchy controlled low impact + stone crumble — zero clipped buzz)
    n = int(1.15 * SR)
    t = np.arange(n, dtype=np.float32) / SR
    boom_f = 130.0 * np.exp(-t * 5.2) + 46.0
    boom_ph = 2.0 * math.pi * np.cumsum(boom_f) / SR
    boom = np.sin(boom_ph) * np.exp(-t * 3.8) * np.minimum(1.0, t / 0.008)
    debris = bandpass_fft(rng.normal(0, 1, n).astype(np.float32), 180.0, 2600.0) * np.exp(-t * 4.5) * 0.55
    sfx["sfx_bomb_seismic"] = finish_clean(boom * 0.85 + debris, wet=0.22)

    def trim_sfx(st: np.ndarray, max_sec: float, fade_sec: float = 0.28) -> np.ndarray:
        max_n = min(st.shape[0], int(round(max_sec * SR)))
        out = st[:max_n].copy()
        fade_n = min(int(round(fade_sec * SR)), max_n // 3)
        if fade_n > 1:
            ramp = np.cos(np.linspace(0.0, math.pi * 0.5, fade_n, dtype=np.float32))[:, None]
            out[-fade_n:] *= ramp
        return out

    # 6. Clay Buffer Safe Cue — real sampled Acoustic Piano + Harp gentle Cmaj9 bell
    sc_clay = MidiScore(bpm=100.0, seed=601)
    sc_clay.setup_channel(0, 46, volume=105, pan=56, reverb_send=48)  # Harp
    sc_clay.setup_channel(1, 0, volume=95, pan=72, reverb_send=42)    # Piano
    sc_clay.add_note(0, "C5", 0.0, 0.9, 76)
    sc_clay.add_note(0, "G5", 0.14, 1.0, 74)
    sc_clay.add_note(1, "E5", 0.06, 1.1, 70)
    sfx["sfx_clay_buffer"] = trim_sfx(
        render_midi_fluidsynth(
            sc_clay, end_beat=2.2, fluidsynth_exe=fluidsynth_exe, soundfont=soundfont,
            gain=0.58, reverb_room=0.45, reverb_level=0.28,
        ),
        max_sec=1.9,
    )

    # 7. Legendary Unbox Fanfare — uplifting Ghibli-style Harp + Piano + Celesta + Strings Cmaj9 arpeggio
    sc_unbox = MidiScore(bpm=112.0, seed=602)
    sc_unbox.setup_channel(0, 46, volume=106, pan=46, reverb_send=52)  # Harp
    sc_unbox.setup_channel(1, 0, volume=102, pan=64, reverb_send=46)   # Grand Piano
    sc_unbox.setup_channel(2, 8, volume=86, pan=84, reverb_send=56)    # Celesta
    sc_unbox.setup_channel(3, 48, volume=68, pan=64, reverb_send=54)   # Strings
    arp = ["C4", "E4", "G4", "B4", "D5", "E5", "G5", "C6"]
    for i, note_name in enumerate(arp):
        sc_unbox.add_note(0, note_name, i * 0.16, 1.8, 72 + i * 2)
    sc_unbox.add_rolled_chord(1, ["C3", "G3", "E4", "B4", "D5"], 0.95, 2.6, 80, spread_beats=0.05)
    sc_unbox.add_note(2, "G5", 1.05, 1.8, 76)
    sc_unbox.add_note(2, "C6", 1.35, 2.2, 82)
    sc_unbox.add_rolled_chord(3, ["E4", "G4", "C5"], 1.10, 2.5, 58, spread_beats=0.04)
    sfx["sfx_unbox_legendary"] = trim_sfx(
        render_midi_fluidsynth(
            sc_unbox, end_beat=5.2, fluidsynth_exe=fluidsynth_exe, soundfont=soundfont,
            gain=0.54, reverb_room=0.54, reverb_level=0.32,
        ),
        max_sec=3.8,
    )

    # 8. Ngoc Lu Ceremonial Intro Cue — warm Timpani + Harp + Acoustic Piano sunlit entrance
    sc_hero = MidiScore(bpm=96.0, seed=603)
    sc_hero.setup_channel(0, 47, volume=92, pan=64, reverb_send=48)   # Orchestral Timpani
    sc_hero.setup_channel(1, 46, volume=104, pan=48, reverb_send=54)  # Harp
    sc_hero.setup_channel(2, 0, volume=98, pan=74, reverb_send=46)    # Grand Piano
    sc_hero.add_note(0, "C3", 0.0, 1.4, 78)
    sc_hero.add_note(0, "G2", 0.02, 1.4, 62)
    for i, n_name in enumerate(["C4", "G4", "D5", "E5", "G5"]):
        sc_hero.add_note(1, n_name, 0.08 + i * 0.14, 1.8, 70 + i * 3)
    sc_hero.add_rolled_chord(2, ["C4", "E4", "G4", "D5"], 0.32, 2.2, 74, spread_beats=0.05)
    sfx["sfx_bronze_drum_hero"] = trim_sfx(
        render_midi_fluidsynth(
            sc_hero, end_beat=4.0, fluidsynth_exe=fluidsynth_exe, soundfont=soundfont,
            gain=0.56, reverb_room=0.50, reverb_level=0.30,
        ),
        max_sec=2.9,
    )

    return sfx


# ==============================================================================
# MAIN BUILD & AUTOMATED SPECTRAL QA GATE
# ==============================================================================

def main() -> None:
    fluidsynth_exe = find_fluidsynth()
    soundfont = find_soundfont()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Using FluidSynth: {fluidsynth_exe}")
    print(f"Using SoundFont : {soundfont.name} ({soundfont.stat().st_size / 1_048_576:.1f} MB)")

    manifest: Dict[str, Dict[str, object]] = {"bgm": {}, "ambience": {}, "sfx": {}}

    bgm_specs = [
        ("hub", "bgm_hub.mp3", compose_bgm_hub),
        ("dong_son", "bgm_dong_son.mp3", compose_bgm_dong_son),
        ("cham_pa", "bgm_cham_pa.mp3", compose_bgm_cham_pa),
        ("imperial_citadel", "bgm_imperial.mp3", compose_bgm_imperial),
        ("museum_3d", "bgm_museum.mp3", compose_bgm_museum),
    ]

    print("\n=== RENDERING 5 REAL-INSTRUMENT ACOUSTIC BGM TRACKS ===")
    qa_failures: List[str] = []
    for scene_id, filename, composer in bgm_specs:
        score, loop_sec, end_beat = composer()
        raw = render_midi_fluidsynth(
            score,
            end_beat=end_beat,
            fluidsynth_exe=fluidsynth_exe,
            soundfont=soundfont,
            gain=0.48,
            reverb_room=0.52,
            reverb_damp=0.45,
            reverb_level=0.28,
        )
        looped = make_seamless_loop(raw, loop_sec=loop_sec, tail_xfade_sec=1.6)
        out_path = OUT_DIR / filename
        n_bytes, m = master_and_encode_mp3(
            looped, out_path, target_lufs=-18.0, highpass_hz=60.0, is_bgm=True, bitrate="192k"
        )
        manifest["bgm"][scene_id] = {
            "url": f"/audio/{filename}",
            "bytes": n_bytes,
            "durationSec": round(loop_sec, 2),
        }
        print(
            f"  [BGM] {filename:18s} {loop_sec:5.2f}s | {n_bytes/1024:6.1f} KB | "
            f"peak={m['peak_dbfs']:6.2f} dB | rms={m['rms_dbfs']:6.2f} dB | crest={m['crest_db']:5.2f} dB | "
            f"clip={m['clipped_samples']} | sub={m['sub_20_60_pct']:4.2f}% | "
            f"warm={m['warm_60_500_pct']:5.1f}% | clarity={m['clarity_500_4k_pct']:5.1f}% | air={m['air_4k_12k_pct']:4.2f}%"
        )
        if m["clipped_samples"] > 0:
            qa_failures.append(f"{filename}: clipped_samples={m['clipped_samples']}")
        if m["peak_dbfs"] > -1.2:
            qa_failures.append(f"{filename}: peak_dbfs={m['peak_dbfs']} > -1.2")
        if m["sub_20_60_pct"] >= 2.0:
            qa_failures.append(f"{filename}: sub_20_60_pct={m['sub_20_60_pct']}% >= 2.0%")
        if m["clarity_500_4k_pct"] < 20.0:
            qa_failures.append(f"{filename}: clarity_500_4k_pct={m['clarity_500_4k_pct']}% < 20%")
        if m["crest_db"] < 10.5:
            qa_failures.append(f"{filename}: crest_db={m['crest_db']} < 10.5")

    print("\n=== RENDERING CLEAN CAVE SPRING AMBIENCE ===")
    room_ir = make_clean_room_ir(duration_sec=0.85, seed=77)
    amb = render_clean_cave_spring_ambience(room_ir, dur=24.0)
    amb_path = OUT_DIR / "amb_cave_deep.mp3"
    # Do NOT loudnorm sparse droplets (would lift quiet room floor into hiss); encode clean directly
    with tempfile.TemporaryDirectory() as tmp:
        amb_wav = Path(tmp) / "amb.wav"
        write_wav_stereo(amb_wav, amb)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(amb_wav), "-c:a", "libmp3lame", "-b:a", "160k", "-ar", str(SR), str(amb_path)],
            check=True,
        )
    amb_bytes = amb_path.stat().st_size
    amb_m = analyze_audio_quality(amb)
    manifest["ambience"]["cave_deep"] = {
        "url": "/audio/amb_cave_deep.mp3",
        "bytes": amb_bytes,
        "durationSec": 24.0,
    }
    print(
        f"  [AMB] amb_cave_deep.mp3  24.00s | {amb_bytes/1024:6.1f} KB | "
        f"peak={amb_m['peak_dbfs']:6.2f} dB | clip={amb_m['clipped_samples']} | "
        f"sub={amb_m['sub_20_60_pct']:4.2f}% | clarity={amb_m['clarity_500_4k_pct']:5.1f}%"
    )

    print("\n=== RENDERING 8 CLEAN ACOUSTIC SFX ===")
    sfx_pack = render_clean_sfx_pack(room_ir, fluidsynth_exe, soundfont)
    for key, audio in sfx_pack.items():
        filename = f"{key}.mp3"
        out_path = OUT_DIR / filename
        n_bytes, sm = master_and_encode_mp3(
            audio, out_path, target_lufs=-16.0, highpass_hz=45.0, is_bgm=False, bitrate="160k"
        )
        manifest["sfx"][key] = {
            "url": f"/audio/{filename}",
            "bytes": n_bytes,
        }
        print(
            f"  [SFX] {filename:24s} | {n_bytes/1024:5.1f} KB | "
            f"peak={sm['peak_dbfs']:6.2f} dB | clip={sm['clipped_samples']}"
        )
        if sm["clipped_samples"] > 0:
            qa_failures.append(f"{filename}: clipped_samples={sm['clipped_samples']}")

    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")

    total_kb = sum(
        p.stat().st_size for p in OUT_DIR.glob("*.mp3")
    ) / 1024.0
    print(f"\nMastered 14 audio files cleanly ({total_kb:.1f} KB total) -> {manifest_path}")

    if qa_failures:
        print("\nQA GATE WARNINGS/FAILURES:")
        for f in qa_failures:
            print("  -", f)
        raise SystemExit(1)
    print("ALL SPECTRAL & ZERO-CLIP QA GATES PASSED 100%!")


if __name__ == "__main__":
    main()
