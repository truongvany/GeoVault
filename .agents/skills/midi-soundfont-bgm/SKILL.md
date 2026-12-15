---
name: midi-soundfont-bgm
description: Compose and render studio-clean acoustic game background music (BGM) and organic soundscapes using Python MIDI (`mido`), real sampled instruments via FluidSynth 2.x + SoundFont (`.sf3`/`.sf2`), and transparent FFmpeg mastering. Use whenever creating, redesigning, or troubleshooting game soundtracks so audio stays airy, bright, expressive, seamless, and free of mud, clipping, or horror-drone artifacts.
---

# MIDI + SoundFont Studio Game BGM Pipeline (`midi-soundfont-bgm`)

Inspired by `owoevan-dev/music-skill` and `jtydhr88/music-composition-skills`, this skill replaces artificial raw-sine synthesizers with **real recorded acoustic instrument samples** rendered from structured, human-phrased MIDI scores via **FluidSynth 2.x** and transparently mastered via **FFmpeg**.

---

## 1. Acoustic Architecture & Anti-Mud / Anti-Horror Rules (Mandatory)

Never fall into the traps that make synthetic game BGM sound muddy ("ù"), distorted ("rè"), or eerie ("nhạc kinh dị"):

1. **Real Sampled Instruments Only for BGM:**
   - Render all BGM tracks through **FluidSynth 2.x** with a studio-grade SoundFont (`tools/audio/MuseScore_General.sf3` or `tools/audio/GeneralUser_GS.sf2`).
   - Preferred General MIDI Program palette for warm, airy *Minecraft C418 × Studio Ghibli × Vietnamese Acoustic Heritage* soundtracks:
     - `0` — Acoustic Grand Piano (primary melodic & harmonic voice; natural hammer brightness)
     - `24` — Acoustic Guitar (nylon) (gentle arpeggio pulse & rhythmic warmth)
     - `46` — Orchestral Harp (sparkling pentatonic / major sweeps, zero harshness)
     - `73` — Flute (airy upper woodwind phrasing — use `CC#7` + `CC#11` gentle expression, sparse breathing phrases!)
     - `48` / `49` — String Ensemble 1 / Slow Strings (thin, high-passed accompaniment in mid-upper register `C4–G5`, NEVER stacked dense detuned bass clusters!)
     - `12` — Marimba / `11` Vibraphone (warm wooden acoustic articulation)
     - `45` — Pizzicato Strings (delicate rhythmic motion)
     - `107` — Koto / `106` Shamisen (subtle East-Asian pentatonic plucked accents at low velocity)
2. **NO Horror Drones & NO Low-Pass Mud:**
   - **Never** mix continuous band-passed low-frequency noise (`45–480 Hz`) under BGM or cave ambience.
   - **Never** low-pass master BGM below `4,000 Hz`. Real acoustic piano & nylon guitar need natural air across `1–8 kHz`.
   - **Always** apply a clean high-pass filter (`highpass=f=60`) on the master bus and keep sub-bass (`20–60 Hz`) below `2%` of total energy.
   - Keep harmony bright, open, and consonant: Major (`C`, `G`, `D`, `F`), Major 7th/9th, Add9, Sus2, and open Vietnamese pentatonic (`C–D–E–G–A`, `F–G–A–C–D`, `G–A–B–D–E`). Use gentle minor/modal chords (`Am7`, `Dm7`, `Em7`) only as passing emotional lift, never as static dissonant bass clusters.
3. **Zero Clipping & Transparent Mastering (No `tanh` Squashing!):**
   - Render FluidSynth with generous headroom (`-g 0.45` to `0.55`, internal reverb room modest `0.45–0.58`, damping `0.45`, level `0.28–0.35`, chorus off or very subtle).
   - Never apply heavy `tanh()` overdrive or unnormalized convolution IRs!
   - If custom convolution reverb is ever used for Foley SFX, normalize the IR strictly by its **L2 norm (`sqrt(sum(ir^2))`)**, NOT `rms * constant`!
   - Master with clean FFmpeg linear chain: gentle high-pass (`60 Hz`), mild muddy-band dip (`-1.5 dB` at `240 Hz`), natural acoustic sheen (`+1.5 dB` high-shelf at `4.5 kHz`), loudness normalization to `-18 LUFS` (`TP=-1.5 dBFS`, `LRA=11`), zero hard limiting artifacts.
4. **Humanized Musical Phrasing (`A – A' – B – A`):**
   - Real music breathes: include subtle velocity phrasing curves (`48..88`, never robotic `100`), gentle micro-timing humanization (`±8–16 ms`), arpeggiated piano chord rolls (`18–30 ms` strum), sustain pedal (`CC#64`) lifted cleanly on every chord change (NEVER let sustain blur two chords together!), and natural rests between melody phrases.
   - Render **1 extra tail bar** past the musical loop length, then crossfade the tail cleanly into beat 1 (`1.5s` equal-power fade) so the `.mp3` loops seamlessly with zero clicks or abrupt cutoffs.

---

## 2. Quantitative Verification Gate (Must Pass on Every Track!)

Run spectral & dynamics verification on every rendered `.mp3` / `.wav` before shipping:

| Metric | Target | What It Prevents |
| --- | --- | --- |
| Peak Level (`dBFS`) | `<= -1.2 dBFS` (`0` clipped samples `>= 0.99`) | Digital clipping / distortion ("rè") |
| Sub-bass Mud (`20–60 Hz`) | `< 2.0%` of energy | Booming subwoofer hum ("ù") |
| Low-mid Warmth (`60–500 Hz`) | `35% – 72%` of energy | Neither thin nor muddy |
| Acoustic Clarity (`500–4000 Hz`) | `25% – 60%` of energy | Crystal-clear piano/guitar/flute presence |
| Natural Air (`4000–12000 Hz`) | `1.5% – 14%` of energy | Silky open studio room, zero dullness or hiss |
| Dynamic Crest Factor (`Peak - RMS`) | `>= 11.0 dB` | Expressive breathing notes, not a flat horror drone |
| Integrated Loudness | `-20 to -16 LUFS` | Comfortable long-session game background listening |

---

## 3. Tooling & Commands (Windows PowerShell 5.1)

- **FluidSynth binary:** `tools/audio/fluidsynth/bin/fluidsynth.exe` (portable v2.6.x)
- **SoundFont:** `tools/audio/MuseScore_General.sf3` (or `tools/audio/GeneralUser_GS.sf2`)
- **MIDI authoring:** Python `mido`
- **Mastering & encoding:** `ffmpeg` (`-c:a libmp3lame -b:a 192k`)

Example render command:
```powershell
& tools\audio\fluidsynth\bin\fluidsynth.exe -ni -g 0.50 -r 44100 -o synth.reverb.active=1 -o synth.reverb.room-size=0.52 -o synth.reverb.damp=0.45 -o synth.reverb.level=0.30 -o synth.chorus.active=0 -F output_raw.wav tools\audio\MuseScore_General.sf3 input.mid
```
