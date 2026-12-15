/**
 * AudioStudioScreen.tsx — GeoVault Heritage Sound Studio (Interactive Audio Workstation).
 * - Live 60 FPS Oscilloscope & FFT Spectrum Canvas wired directly to `soundSynth.getAnalyser()`
 *   (zero per-frame React state updates)
 * - Mode 1: Heritage BGM Composer & 4-Layer Mixer (5 Vietnamese scenes, Master MP3 vs Live Sequencer,
 *   BPM, Cave Reverb, Simulated Depth 0m..-41m, 1-click `.wav` loop export)
 * - Mode 2: 18-Pad Foley & SFX Designer (Pitch, Lowpass Filter, Punch, Cave Reverb, Apply to Game,
 *   1-click `.wav` export)
 */

import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  AudioWaveform,
  Check,
  Download,
  Music,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { musicEngine, type StudioLayerMix, type StudioPlaybackMode } from '../audio/musicEngine';
import { soundSynth } from '../audio/soundSynth';
import {
  downloadWavBytes,
  renderStudioLoopWav,
  renderStudioSfxWav,
} from '../audio/wavExporter';
import {
  BGM_SCENES,
  BGM_SCENE_BY_ID,
  SFX_CATEGORIES,
  SFX_PADS,
  type BgmSceneId,
  type SfxCategoryId,
  type SfxPadDef,
} from '../data/audioCatalog';
import {
  DEFAULT_SFX_MASTER_TUNE,
  useSettingsStore,
  type SfxMasterTune,
} from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import { GeoVaultLogo } from './components/GeoVaultLogo';
import { HeritageBackdrop } from './components/HeritageBackdrop';

type StudioTab = 'bgm' | 'sfx';
type VisualizerMode = 'spectrum' | 'waveform';

function AudioVisualizerCanvas({ mode }: { mode: VisualizerMode }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const freqData = new Uint8Array(1024);
    const timeData = new Uint8Array(2048);

    const draw = (timeMs: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0) {
        const targetW = Math.round(w * dpr);
        const targetH = Math.round(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Subtle engraved studio grid
      ctx.strokeStyle = 'rgba(212, 163, 89, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const analyser = soundSynth.getAnalyser();

      if (mode === 'spectrum') {
        const bars = 56;
        const gap = 3;
        const barW = Math.max(2, (w - gap * (bars - 1)) / bars);
        let hasEnergy = false;

        if (analyser) {
          analyser.getByteFrequencyData(freqData);
          for (let i = 0; i < 120; i++) {
            if (freqData[i] > 2) {
              hasEnergy = true;
              break;
            }
          }
        }

        for (let i = 0; i < bars; i++) {
          const bin = Math.floor(Math.pow(i / bars, 1.35) * 260);
          const raw = hasEnergy ? freqData[bin] / 255 : 0.04 + 0.025 * Math.sin(timeMs * 0.002 + i * 0.25);
          const barH = Math.max(3, raw * (h - 14));
          const x = i * (barW + gap);
          const y = h - barH;

          const grad = ctx.createLinearGradient(0, h, 0, y);
          grad.addColorStop(0, 'rgba(140, 98, 38, 0.85)');
          grad.addColorStop(0.55, 'rgba(245, 158, 11, 0.92)');
          grad.addColorStop(1, 'rgba(45, 212, 191, 0.95)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, barH, [3, 3, 0, 0]);
          ctx.fill();
        }
      } else {
        // Oscilloscope waveform
        let hasSignal = false;
        if (analyser) {
          analyser.getByteTimeDomainData(timeData);
          for (let i = 0; i < timeData.length; i += 16) {
            if (Math.abs(timeData[i] - 128) > 1) {
              hasSignal = true;
              break;
            }
          }
        }

        ctx.lineWidth = 2.2;
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, '#D4A359');
        grad.addColorStop(0.5, '#FEF08A');
        grad.addColorStop(1, '#2DD4BF');
        ctx.strokeStyle = grad;
        ctx.beginPath();

        const points = 240;
        for (let i = 0; i < points; i++) {
          const x = (i / (points - 1)) * w;
          let norm = 0;
          if (hasSignal) {
            const idx = Math.floor((i / points) * timeData.length);
            norm = (timeData[idx] - 128) / 128;
          } else {
            norm = 0.04 * Math.sin(timeMs * 0.003 + i * 0.09);
          }
          const y = h * 0.5 + norm * (h * 0.44);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode]);

  return (
    <canvas
      ref={canvasRef}
      className="h-16 w-full rounded-lg border border-[#D4A359]/20 bg-[#070504]/90 sm:h-[68px]"
      aria-label="Biểu đồ sóng và phổ tần số âm thanh thời gian thực"
    />
  );
}

export function AudioStudioScreen() {
  const setAppScreen = useGameStore((s) => s.setAppScreen);

  // Atomic settings selectors
  const muted = useSettingsStore((s) => s.muted);
  const masterVolume = useSettingsStore((s) => s.masterVolume);
  const bgmVolume = useSettingsStore((s) => s.bgmVolume);
  const ambienceVolume = useSettingsStore((s) => s.ambienceVolume);
  const sfxVolume = useSettingsStore((s) => s.sfxVolume);
  const caveReverbMix = useSettingsStore((s) => s.caveReverbMix);
  const storedTune = useSettingsStore((s) => s.sfxMasterTune);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const toggleMuted = useSettingsStore((s) => s.toggleMuted);

  // Studio UI State
  const [studioTab, setStudioTab] = useState<StudioTab>('bgm');
  const [vizMode, setVizMode] = useState<VisualizerMode>('spectrum');

  // BGM Composer State
  const [selectedSceneId, setSelectedSceneId] = useState<BgmSceneId>('hub');
  const [playbackMode, setPlaybackMode] = useState<StudioPlaybackMode>('master');
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState<number>(BGM_SCENE_BY_ID.hub.defaultBpm);
  const [layers, setLayers] = useState<StudioLayerMix>({
    drum: 0.85,
    melody: 0.85,
    pad: 0.78,
    ambience: 0.3,
  });
  const [simDepthM, setSimDepthM] = useState(8);

  // SFX Designer State
  const [sfxCategory, setSfxCategory] = useState<SfxCategoryId | 'all'>('all');
  const [selectedPad, setSelectedPad] = useState<SfxPadDef>(SFX_PADS[0]);
  const [draftTune, setDraftTune] = useState<SfxMasterTune>({ ...storedTune });
  const [draftReverb, setDraftReverb] = useState<number>(caveReverbMix);

  // Feedback / Export status
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const selectedScene = BGM_SCENE_BY_ID[selectedSceneId];

  // Enter & cleanly exit studio audio mode on mount/unmount
  useEffect(() => {
    musicEngine.enterStudio();
    return () => {
      musicEngine.leaveStudio();
    };
  }, []);

  // Push live DSP tuning changes straight to soundSynth so auditions respond immediately
  useEffect(() => {
    soundSynth.setStudioTuning({
      pitchSemitones: draftTune.pitchSemitones,
      filterHz: draftTune.filterHz,
      punch: draftTune.punch,
      caveReverbMix: draftReverb,
    });
  }, [draftTune, draftReverb]);

  // Sync live studio sequencer params when running
  useEffect(() => {
    if (!isPlaying) return;
    musicEngine.updateStudioParams({ bpm, layers });
  }, [bpm, layers, isPlaying]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
  };

  const handleSelectScene = (sceneId: BgmSceneId) => {
    const def = BGM_SCENE_BY_ID[sceneId];
    setSelectedSceneId(sceneId);
    setBpm(def.defaultBpm);
    if (isPlaying) {
      musicEngine.startStudioPlayback({
        sceneId,
        mode: playbackMode,
        bpm: def.defaultBpm,
        layers,
      });
    }
  };

  const handleSwitchMode = (nextMode: StudioPlaybackMode) => {
    setPlaybackMode(nextMode);
    if (isPlaying) {
      musicEngine.startStudioPlayback({
        sceneId: selectedSceneId,
        mode: nextMode,
        bpm,
        layers,
      });
    }
  };

  const handleTogglePlay = () => {
    soundSynth.unlockAudio();
    if (muted) {
      toggleMuted();
      soundSynth.setMuted(false);
    }
    if (isPlaying) {
      musicEngine.stopStudioPlayback();
      setIsPlaying(false);
    } else {
      musicEngine.startStudioPlayback({
        sceneId: selectedSceneId,
        mode: playbackMode,
        bpm,
        layers,
      });
      setIsPlaying(true);
    }
  };

  const handleDepthSimChange = (meters: number) => {
    setSimDepthM(meters);
    const depthRatio = Math.max(0, Math.min(1, (meters - 2) / 30));
    const nextAmb = Math.round(depthRatio * 100) / 100;
    const nextRev = Math.round((0.18 + depthRatio * 0.65) * 100) / 100;
    setLayers((prev) => ({ ...prev, ambience: nextAmb }));
    setDraftReverb(nextRev);
  };

  const handleTriggerPad = (pad: SfxPadDef) => {
    soundSynth.unlockAudio();
    if (muted) {
      toggleMuted();
      soundSynth.setMuted(false);
    }
    setSelectedPad(pad);
    soundSynth.setStudioTuning({
      pitchSemitones: draftTune.pitchSemitones,
      filterHz: draftTune.filterHz,
      punch: draftTune.punch,
      caveReverbMix: draftReverb,
    });
    soundSynth.playEvent(pad.event);
  };

  const handleApplyToGame = () => {
    updateSettings({
      sfxMasterTune: { ...draftTune },
      caveReverbMix: draftReverb,
    });
    showToast('Đã lưu và áp dụng cấu hình âm thanh vào toàn bộ game!');
  };

  const handleResetTune = () => {
    setDraftTune({ ...DEFAULT_SFX_MASTER_TUNE });
    setDraftReverb(0.34);
    updateSettings({
      sfxMasterTune: { ...DEFAULT_SFX_MASTER_TUNE },
      caveReverbMix: 0.34,
    });
    showToast('Đã khôi phục thông số DSP về chuẩn Bảo Tàng.');
  };

  const handleExportBgmWav = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const bytes = await renderStudioLoopWav({
        scene: selectedScene,
        bpm,
        layers,
        reverbMix: draftReverb,
      });
      downloadWavBytes(bytes, `geovault-${selectedScene.id}-${bpm}bpm.wav`);
      showToast(`Đã xuất file geovault-${selectedScene.id}-${bpm}bpm.wav (44.1 kHz Stereo)!`);
    } catch {
      showToast('Không thể xuất file WAV trên trình duyệt này.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportSfxWav = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const mastered = selectedPad.masterFileKey
        ? soundSynth.getCachedSample(selectedPad.masterFileKey)
        : null;
      const bytes = await renderStudioSfxWav({
        pad: selectedPad,
        tune: draftTune,
        reverbMix: draftReverb,
        masteredBuffer: mastered,
      });
      downloadWavBytes(bytes, `geovault-${selectedPad.id}.wav`);
      showToast(`Đã xuất file geovault-${selectedPad.id}.wav (16-bit PCM)!`);
    } catch {
      showToast('Không thể xuất file SFX WAV trên trình duyệt này.');
    } finally {
      setExporting(false);
    }
  };

  const visiblePads =
    sfxCategory === 'all' ? SFX_PADS : SFX_PADS.filter((p) => p.category === sfxCategory);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0A0806] text-stone-100">
      <HeritageBackdrop chapterId={selectedSceneId === 'cham_pa' || selectedSceneId === 'imperial_citadel' ? selectedSceneId : 'dong_son'} interactiveParallax intensity="subtle" />

      <div className="relative z-10 flex h-full w-full flex-col overflow-hidden">
        {/* TOP STUDIO CONSOLE HEADER — Single-line Editorial Bar */}
        <header className="shrink-0 border-b border-[#D4A359]/18 bg-[#0A0806]/92 backdrop-blur-xl">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3.5 sm:gap-4 sm:px-6">
            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  musicEngine.stopStudioPlayback();
                  setAppScreen('hub');
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4A359]/30 bg-[#14100C] px-3 py-1.5 text-xs font-semibold text-amber-100 transition-colors duration-200 hover:border-[#F59E0B]"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-amber-400" />
                Về Sảnh Chính
              </button>
              <div className="hidden h-5 w-px bg-[#D4A359]/22 md:block" />
              <div className="hidden md:block">
                <GeoVaultLogo size="sm" />
              </div>
              <span className="hidden items-center gap-1.5 text-xs font-semibold text-[#5EEAD4] sm:inline-flex">
                <AudioWaveform className="h-3.5 w-3.5 text-[#2DD4BF]" />
                Sound Studio
              </span>
            </div>

            {/* Clean Underline Mode Switcher (Matches MainHubScreen) */}
            <nav aria-label="Chế độ phòng thu" className="hidden h-full items-center gap-6 lg:flex">
              <button
                type="button"
                onClick={() => setStudioTab('bgm')}
                aria-current={studioTab === 'bgm' ? 'page' : undefined}
                className={`relative inline-flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-colors duration-200 focus:outline-none ${
                  studioTab === 'bgm'
                    ? 'text-[#FEF6E4]'
                    : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                }`}
              >
                <Music className="h-3.5 w-3.5 text-[#D4A359]" />
                Bàn Phối Nhạc Nền
                {studioTab === 'bgm' && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('sfx')}
                aria-current={studioTab === 'sfx' ? 'page' : undefined}
                className={`relative inline-flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium transition-colors duration-200 focus:outline-none ${
                  studioTab === 'sfx'
                    ? 'text-[#FEF6E4]'
                    : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                }`}
              >
                <Sliders className="h-3.5 w-3.5 text-[#2DD4BF]" />
                Foley &amp; SFX (18 Pad)
                {studioTab === 'sfx' && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
                  />
                )}
              </button>
            </nav>

            {/* Quick Master Mute & Bronze Drum Signature */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => soundSynth.playBronzeDrumHero()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#D4A359]/35 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition-colors duration-200 hover:bg-amber-500/20 sm:px-3"
                title="Nghe thử hợp âm chủ đề Dmaj9 Piano & Đồng trầm"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">Hợp Âm Chủ Đề</span>
                <span className="sm:hidden">Chủ Đề</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  toggleMuted();
                  soundSynth.setMuted(next);
                }}
                aria-label={muted ? 'Bật âm thanh Studio' : 'Tắt âm thanh Studio'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-800 bg-stone-950/90 text-stone-200 transition-colors duration-200 hover:border-amber-400/60"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                )}
              </button>
            </div>
          </div>

          {/* Compact Mobile / Tablet Mode Strip (< lg) */}
          <div className="flex items-center justify-center gap-6 border-t border-[#D4A359]/14 px-4 py-2 lg:hidden">
            <button
              type="button"
              onClick={() => setStudioTab('bgm')}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors duration-200 ${
                studioTab === 'bgm' ? 'text-[#FDE68A]' : 'text-[#9C8E7D]'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
              Bàn Phối Nhạc Nền
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('sfx')}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors duration-200 ${
                studioTab === 'sfx' ? 'text-[#FDE68A]' : 'text-[#9C8E7D]'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Foley &amp; SFX (18 Pad)
            </button>
          </div>
        </header>

        {/* SCROLLABLE STUDIO WORKSPACE (Tightened vertical density for clean 1280x720 fit) */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-7xl space-y-3">
            {/* COMPACT LIVE ANALYZER DECK */}
            <section className="heritage-stone-card rounded-2xl px-4 py-2.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Activity className="h-4 w-4 shrink-0 text-teal-300" />
                  <h1 className="font-heritage truncate text-lg font-bold text-[#FEF6E4] sm:text-xl">
                    Phòng Thu Di Sản GeoVault
                  </h1>
                  <span className="hidden text-xs text-[#A89A89] md:inline">
                    · 44.1 kHz Stereo Hybrid DSP &amp; Mastered Pack (14 tệp MP3)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {statusNotice && (
                    <div className="hidden items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-950/50 px-2.5 py-1 text-[11px] font-medium text-emerald-200 xl:flex">
                      <Check className="h-3 w-3 shrink-0 text-emerald-300" />
                      <span className="max-w-[300px] truncate">{statusNotice}</span>
                      <button
                        type="button"
                        onClick={() => setStatusNotice(null)}
                        className="ml-1 text-emerald-300/80 hover:text-emerald-100"
                      >
                        Đóng
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-0.5 rounded-lg border border-stone-800/90 bg-stone-950/90 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setVizMode('spectrum')}
                      className={`rounded-md px-2.5 py-0.5 font-semibold transition-colors duration-200 ${
                        vizMode === 'spectrum'
                          ? 'bg-amber-500/25 text-amber-200'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      Phổ FFT
                    </button>
                    <button
                      type="button"
                      onClick={() => setVizMode('waveform')}
                      className={`rounded-md px-2.5 py-0.5 font-semibold transition-colors duration-200 ${
                        vizMode === 'waveform'
                          ? 'bg-amber-500/25 text-amber-200'
                          : 'text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      Sóng Oscilloscope
                    </button>
                  </div>
                </div>
              </div>

              <AudioVisualizerCanvas mode={vizMode} />

              {statusNotice && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-emerald-400/35 bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-200 xl:hidden">
                  <span className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                    {statusNotice}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStatusNotice(null)}
                    className="text-[11px] text-emerald-300/80 hover:text-emerald-100"
                  >
                    Đóng
                  </button>
                </div>
              )}
            </section>

            {/* ============================================================ */}
            {/* TAB 1: HERITAGE BGM COMPOSER & 4-LAYER MIXER                 */}
            {/* ============================================================ */}
            {studioTab === 'bgm' && (
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
                {/* Left: 5 Acoustic Heritage Tracks in ONE Hairline-Divided Panel */}
                <div className="overflow-hidden rounded-2xl border border-[#D4A359]/20 bg-[#0F0C09]/90 lg:col-span-5">
                  <div className="flex items-center justify-between border-b border-[#D4A359]/16 px-4 py-2.5">
                    <h2 className="font-heritage text-lg font-bold text-[#FEF6E4]">
                      5 Bản Giao Hưởng Acoustic
                    </h2>
                    <span className="text-[11px] text-[#A89A89]">Piano · Guitar · Hạc · Sáo</span>
                  </div>

                  <div className="divide-y divide-[#D4A359]/14">
                    {BGM_SCENES.map((scene) => {
                      const active = selectedSceneId === scene.id;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => handleSelectScene(scene.id)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-200 ${
                            active
                              ? 'bg-amber-500/12 shadow-[inset_3px_0_0_#F59E0B]'
                              : 'hover:bg-[#17120D]/80'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: scene.accentColor }}
                              />
                              <span
                                className={`truncate text-sm font-bold ${
                                  active ? 'text-[#FDE68A]' : 'text-[#FEF6E4]'
                                }`}
                              >
                                {scene.nameVi}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-[#A89A89]">
                              {scene.descriptionVi}
                            </p>
                            <div className="mt-0.5 truncate text-[11px] font-medium text-[#E5B567]/85">
                              {scene.instrumentsVi}
                            </div>
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-[#C8B9A6] tabular-nums">
                            {scene.defaultBpm} BPM
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right: Unified Hairline-Divided Mixer, Depth Acoustic Sim & WAV Export */}
                <div className="lg:col-span-7">
                  <div className="heritage-stone-card overflow-hidden rounded-2xl">
                    {/* Transport Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#D4A359]/16 px-5 py-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-teal-300">
                          {selectedScene.eraVi}
                        </div>
                        <h3 className="font-heritage truncate text-xl font-bold text-[#FEF6E4] sm:text-2xl">
                          {selectedScene.nameVi}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex rounded-lg border border-stone-800/90 bg-stone-950/90 p-0.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleSwitchMode('master')}
                            className={`rounded-md px-2.5 py-1 font-semibold transition-colors duration-200 ${
                              playbackMode === 'master'
                                ? 'bg-amber-500/25 text-amber-200'
                                : 'text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            Bản Master MP3
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSwitchMode('sequencer')}
                            className={`rounded-md px-2.5 py-1 font-semibold transition-colors duration-200 ${
                              playbackMode === 'sequencer'
                                ? 'bg-teal-500/25 text-teal-200'
                                : 'text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            Phối Sequencer 4 Lớp
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleTogglePlay}
                          className={`bronze-sheen inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-[filter,background-color] duration-200 ${
                            isPlaying
                              ? 'border border-rose-400/60 bg-rose-950/75 text-rose-100 hover:bg-rose-900'
                              : 'border border-amber-300/70 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-stone-950 hover:brightness-110'
                          }`}
                        >
                          {isPlaying ? (
                            <>
                              <Square className="h-3.5 w-3.5 fill-current" />
                              Dừng phát
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5 fill-current" />
                              Phát nghe thử
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* 4-Layer Studio Mixer — Clean open grid, zero nested box cages */}
                    <div className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 py-3.5 sm:grid-cols-2">
                      {(
                        [
                          { key: 'drum', label: 'Lớp 1 · Grand Piano Chủ Đạo', color: 'accent-amber-400' },
                          { key: 'melody', label: 'Lớp 2 · Guitar Nylon & Đàn Hạc', color: 'accent-amber-300' },
                          { key: 'pad', label: 'Lớp 3 · Dàn Dây Thoáng & Sáo', color: 'accent-teal-400' },
                          { key: 'ambience', label: 'Lớp 4 · Suối Ngầm Hang Đá', color: 'accent-cyan-400' },
                        ] as const
                      ).map((row) => (
                        <div key={row.key} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-semibold text-stone-200">{row.label}</span>
                            <span className="shrink-0 font-semibold text-amber-200 tabular-nums">
                              {Math.round(layers[row.key] * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={layers[row.key]}
                            onChange={(e) =>
                              setLayers((prev) => ({
                                ...prev,
                                [row.key]: parseFloat(e.target.value),
                              }))
                            }
                            className={`h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 ${row.color}`}
                          />
                        </div>
                      ))}
                    </div>

                    {/* Tempo, Depth Acoustic Simulator & Master Volumes — Separated by crisp 1px hairline */}
                    <div className="grid grid-cols-1 gap-x-6 gap-y-3 border-t border-[#D4A359]/16 bg-[#0B0907]/45 px-5 py-3.5 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Nhịp độ (Tempo Sequencer)</span>
                          <span className="font-semibold text-amber-300 tabular-nums">{bpm} BPM</span>
                        </div>
                        <input
                          type="range"
                          min={52}
                          max={120}
                          step={1}
                          value={bpm}
                          onChange={(e) => setBpm(parseInt(e.target.value, 10))}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-amber-400"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Mô phỏng độ sâu hang động</span>
                          <span className="font-semibold text-teal-300 tabular-nums">
                            {simDepthM === 0 ? '0m (Mặt đất)' : `-${simDepthM}m`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={41}
                          step={1}
                          value={simDepthM}
                          onChange={(e) => handleDepthSimChange(parseInt(e.target.value, 10))}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-teal-400"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Âm lượng Nhạc nền (BGM)</span>
                          <span className="font-semibold text-amber-200 tabular-nums">
                            {Math.round(bgmVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={bgmVolume}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            updateSettings({ bgmVolume: v });
                            soundSynth.setChannelVolumes({ bgm: v });
                          }}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-amber-400"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Âm lượng Tổng (Master)</span>
                          <span className="font-semibold text-amber-200 tabular-nums">
                            {Math.round(masterVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={masterVolume}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            updateSettings({ masterVolume: v });
                            soundSynth.setChannelVolumes({ master: v });
                          }}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-amber-400"
                        />
                      </div>
                    </div>

                    {/* Studio Action Footer — Sits comfortably above the 720px fold */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4A359]/16 px-5 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          updateSettings({
                            caveReverbMix: draftReverb,
                            ambienceVolume,
                            bgmVolume,
                          });
                          showToast('Đã lưu mức Nhạc nền & Độ vang hang vào cấu hình game!');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 transition-colors duration-200 hover:bg-amber-500/25"
                      >
                        <Check className="h-4 w-4" />
                        Lưu cấu hình Nhạc nền
                      </button>

                      <button
                        type="button"
                        disabled={exporting}
                        onClick={() => void handleExportBgmWav()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-teal-400/45 bg-teal-950/50 px-4 py-2 text-xs font-bold text-teal-200 transition-colors duration-200 hover:border-teal-300 hover:bg-teal-950/85 disabled:opacity-50"
                      >
                        <Download className="h-4 w-4" />
                        {exporting ? 'Đang xuất WAV...' : 'Xuất Loop 4-Bar (.wav)'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================ */}
            {/* TAB 2: 18-PAD FOLEY & SFX DESIGNER                           */}
            {/* ============================================================ */}
            {studioTab === 'sfx' && (
              <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
                {/* Left: 18 Interactive SFX Pads */}
                <div className="space-y-2.5 lg:col-span-7">
                  {/* Clean Hairline Category Tabs */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[#D4A359]/16 pb-2">
                    <button
                      type="button"
                      onClick={() => setSfxCategory('all')}
                      className={`text-xs font-semibold transition-colors duration-200 ${
                        sfxCategory === 'all'
                          ? 'text-[#FDE68A]'
                          : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                      }`}
                    >
                      Tất cả ({SFX_PADS.length})
                    </button>
                    {SFX_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSfxCategory(cat.id)}
                        className={`text-xs font-semibold transition-colors duration-200 ${
                          sfxCategory === cat.id
                            ? 'text-[#FDE68A]'
                            : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                        }`}
                      >
                        {cat.labelVi}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {visiblePads.map((pad) => {
                      const active = selectedPad.id === pad.id;
                      return (
                        <button
                          key={pad.id}
                          type="button"
                          onClick={() => handleTriggerPad(pad)}
                          className={`group flex items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] ${
                            active
                              ? 'border-amber-400/75 bg-amber-500/14 shadow-[0_0_16px_rgba(245,158,11,0.12)]'
                              : 'border-[#D4A359]/16 bg-[#0F0C09]/85 hover:border-amber-400/40 hover:bg-[#17120D]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Play
                                className={`h-3 w-3 shrink-0 fill-current ${
                                  active ? 'text-amber-300' : 'text-stone-500 group-hover:text-amber-300'
                                }`}
                              />
                              <span className="truncate text-xs font-bold text-[#FEF6E4]">
                                {pad.labelVi}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[#A89A89]">
                              {pad.shortDescVi}
                            </div>
                          </div>
                          {pad.masterFileKey && (
                            <span className="shrink-0 text-[10px] font-bold tracking-wide text-teal-300">
                              MASTER
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right: Compact Hairline-Divided DSP Mastering Rack (Fits 1280x720 fold cleanly) */}
                <div className="lg:col-span-5">
                  <div className="heritage-stone-card sticky top-2 overflow-hidden rounded-2xl">
                    <div className="border-b border-[#D4A359]/16 px-4 py-3">
                      <h3 className="font-heritage text-xl font-bold text-[#FEF6E4]">
                        {selectedPad.labelVi}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#A89A89]">
                        Bộ tinh chỉnh DSP thời gian thực · {selectedPad.shortDescVi}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-x-4 gap-y-3 px-4 py-3.5 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Cao độ (Pitch)</span>
                          <span className="font-semibold text-amber-200 tabular-nums">
                            {draftTune.pitchSemitones > 0
                              ? `+${draftTune.pitchSemitones}`
                              : draftTune.pitchSemitones}{' '}
                            st
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-6}
                          max={6}
                          step={0.5}
                          value={draftTune.pitchSemitones}
                          onChange={(e) =>
                            setDraftTune((prev) => ({
                              ...prev,
                              pitchSemitones: parseFloat(e.target.value),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-amber-400"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Sắc âm (Lowpass)</span>
                          <span className="font-semibold text-amber-200 tabular-nums">
                            {draftTune.filterHz.toLocaleString('vi-VN')} Hz
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1200}
                          max={16000}
                          step={200}
                          value={draftTune.filterHz}
                          onChange={(e) =>
                            setDraftTune((prev) => ({
                              ...prev,
                              filterHz: parseInt(e.target.value, 10),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-amber-400"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Độ vang Hang</span>
                          <span className="font-semibold text-teal-300 tabular-nums">
                            {Math.round(draftReverb * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={draftReverb}
                          onChange={(e) => setDraftReverb(parseFloat(e.target.value))}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-teal-400"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Lực đánh (Punch)</span>
                          <span className="font-semibold text-amber-200 tabular-nums">
                            {draftTune.punch.toFixed(2)}x
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.5}
                          max={1.5}
                          step={0.05}
                          value={draftTune.punch}
                          onChange={(e) =>
                            setDraftTune((prev) => ({
                              ...prev,
                              punch: parseFloat(e.target.value),
                            }))
                          }
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-amber-400"
                        />
                      </div>

                      <div className="space-y-1.5 sm:col-span-2">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-stone-200">Âm lượng kênh SFX</span>
                          <span className="font-semibold text-amber-200 tabular-nums">
                            {Math.round(sfxVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={sfxVolume}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            updateSettings({ sfxVolume: v });
                            soundSynth.setChannelVolumes({ sfx: v });
                          }}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-amber-400"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-[#D4A359]/16 bg-[#0B0907]/45 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleTriggerPad(selectedPad)}
                        className="bronze-sheen flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/65 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 px-4 py-2 text-xs font-bold text-stone-950 shadow-lg shadow-amber-500/20 transition-[filter,transform] duration-200 hover:brightness-110"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Nghe thử &ldquo;{selectedPad.labelVi}&rdquo;
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleApplyToGame}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors duration-200 hover:bg-amber-500/25"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Áp dụng vào Game
                        </button>
                        <button
                          type="button"
                          disabled={exporting}
                          onClick={() => void handleExportSfxWav()}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-400/45 bg-teal-950/50 px-3 py-1.5 text-xs font-semibold text-teal-200 transition-colors duration-200 hover:bg-teal-950/80 disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Xuất .wav
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleResetTune}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1 text-xs font-medium text-[#9C8E7D] transition-colors duration-200 hover:text-stone-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Khôi phục thông số DSP chuẩn
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AudioStudioScreen;
