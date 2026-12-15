/**
 * PauseSettingsModal.tsx — Unified AAA 2-Column Pause & Settings Suite (Obsidian & Antique Bronze).
 * Shared seamlessly across:
 *   - `context="island"`    -> In-game Pause Menu on ESC (includes Expedition Overview + Đảo Test Controls)
 *   - `context="museum_3d"` -> In-Museum Pause & Settings Menu on ESC / Gear button
 *   - `context="hub"`       -> Settings & Profile Modal opened from MainHubScreen header
 *
 * Strictly uses atomic Zustand selectors (ZERO bare `useGameStore()` calls).
 */

import { useEffect, useState, type FormEvent } from 'react';
import {
  AudioWaveform,
  Award,
  Backpack,
  BookOpen,
  Check,
  Cloud,
  Coins,
  Compass,
  Download,
  FlaskConical,
  Gamepad2,
  HardDrive,
  Home,
  LayoutGrid,
  LogOut,
  Map as MapIcon,
  Monitor,
  PackagePlus,
  Pickaxe,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { musicEngine } from '../../audio/musicEngine';
import { soundSynth } from '../../audio/soundSynth';
import { ARTIFACTS } from '../../data/artifacts';
import { getChapter } from '../../data/chapters';
import { getBackpackTier, getPickaxeTier, KEYBINDINGS } from '../../data/equipment';
import { useAuthStore } from '../../store/authStore';
import {
  GRAPHICS_PRESET_CONFIGS,
  useSettingsStore,
  type AntialiasingMode,
  type ColorGradingPreset,
  type GraphicsPresetId,
  type ParticleDensity,
  type ShadowQuality,
  type ViewDistanceMode,
} from '../../store/settingsStore';
import { useGameStore, type UpgradeSlot } from '../../store/useGameStore';
import { worldRuntime } from '../../store/worldRuntime';
import type { EquipmentLevel } from '../../types/game';

export type PauseSettingsContext = 'island' | 'museum_3d' | 'hub';
export type PauseSettingsTab = 'overview' | 'audio' | 'graphics' | 'controls' | 'profile';

export interface PauseSettingsModalProps {
  open: boolean;
  context: PauseSettingsContext;
  initialTab?: PauseSettingsTab;
  onClose: () => void;
  onResume?: () => void;
  onTeleportToCamp?: () => void;
  onOpenMountainMap?: () => void;
  onReturnToHub?: () => void;
}

const SANDBOX_LEVELS: readonly EquipmentLevel[] = [1, 2, 3, 4, 5];

const QUALITY_PRESETS: ReadonlyArray<{
  id: GraphicsPresetId;
  label: string;
  desc: string;
  spec: string;
}> = [
  {
    id: 'low',
    label: 'Thấp',
    desc: 'Tối ưu máy yếu & pin laptop, tắt bóng và hậu kỳ.',
    spec: `${Math.round(GRAPHICS_PRESET_CONFIGS.low.renderScale * 100)}% · Tắt bóng · Gần`,
  },
  {
    id: 'medium',
    label: 'Trung bình',
    desc: 'Cân bằng 60 FPS ổn định, bóng 1024px & MSAA 2×.',
    spec: `${Math.round(GRAPHICS_PRESET_CONFIGS.medium.renderScale * 100)}% · 1024px · MSAA 2×`,
  },
  {
    id: 'high',
    label: 'Cao',
    desc: 'Chuẩn Bảo Tàng, bóng mềm 2048px & tầm nhìn xa.',
    spec: `${Math.round(GRAPHICS_PRESET_CONFIGS.high.renderScale * 100)}% · 2048px · MSAA 4×`,
  },
  {
    id: 'ultra',
    label: 'Cực đại',
    desc: 'Độ phân giải gốc 200%, sắc nét tối đa toàn cảnh.',
    spec: `${Math.round(GRAPHICS_PRESET_CONFIGS.ultra.renderScale * 100)}% · 2048px · MSAA 4×`,
  },
];

const SHADOW_OPTIONS: ReadonlyArray<{ value: ShadowQuality; label: string }> = [
  { value: 'off', label: 'Tắt' },
  { value: 'medium', label: '1024px' },
  { value: 'high', label: '2048px' },
];

const VIEW_DISTANCE_OPTIONS: ReadonlyArray<{ value: ViewDistanceMode; label: string }> = [
  { value: 'near', label: 'Gần' },
  { value: 'medium', label: 'Vừa' },
  { value: 'far', label: 'Xa' },
];

const COLOR_GRADING_OPTIONS: ReadonlyArray<{ value: ColorGradingPreset; label: string }> = [
  { value: 'heritage', label: 'Di Sản' },
  { value: 'vivid', label: 'Thực Địa Sắc Nét' },
  { value: 'cinematic', label: 'Điện Ảnh' },
];

const ANTIALIASING_OPTIONS: ReadonlyArray<{ value: AntialiasingMode; label: string }> = [
  { value: 'off', label: 'Tắt' },
  { value: 'msaa2', label: '2×' },
  { value: 'msaa4', label: '4×' },
];

const PARTICLE_DENSITY_OPTIONS: ReadonlyArray<{ value: ParticleDensity; label: string }> = [
  { value: 'low', label: 'Thấp' },
  { value: 'medium', label: 'Vừa' },
  { value: 'high', label: 'Cao' },
];

function SegmentedRow<T extends string>({
  label,
  hint,
  value,
  options,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (next: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-stone-100">{label}</div>
        {hint && <div className="mt-0.5 text-[11px] leading-snug text-stone-400">{hint}</div>}
      </div>
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex shrink-0 flex-wrap items-center gap-1 rounded-lg border border-[#D4A359]/18 bg-[#080605] p-0.5"
      >
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? 'bg-[#D4A359]/22 text-[#FEF6E4] shadow-[inset_0_0_0_1px_rgba(212,163,89,0.55)]'
                  : 'text-stone-400 hover:bg-stone-900/80 hover:text-stone-200'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function EditorialToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-stone-100">{label}</div>
        <div className="mt-0.5 text-[11px] leading-snug text-stone-400">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full border transition ${
          checked
            ? 'border-[#D4A359]/70 bg-amber-500/80'
            : 'border-stone-700 bg-stone-800/90'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full shadow transition ${
            checked ? 'translate-x-5 bg-[#FEF6E4]' : 'translate-x-1 bg-stone-400'
          }`}
        />
      </button>
    </div>
  );
}

function SliderRow({
  id,
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  disabled = false,
  onChange,
}: {
  id: string;
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled?: boolean;
  onChange: (next: number) => void;
}) {
  return (
    <div className={`space-y-2 ${disabled ? 'opacity-45' : ''}`}>
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="font-semibold text-stone-200">
          {label}
        </label>
        <span className="rounded-md border border-amber-400/25 bg-stone-950/90 px-2 py-0.5 font-semibold text-amber-200 tabular-nums">
          {valueLabel}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-stone-800 accent-amber-400 disabled:cursor-not-allowed"
      />
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-stone-800/90 bg-stone-950/75 px-4 py-3">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-stone-100">{label}</div>
        <div className="mt-0.5 text-[11px] leading-relaxed text-stone-400">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
          checked
            ? 'border-amber-300/70 bg-amber-500/80'
            : 'border-stone-700 bg-stone-800'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-stone-950 shadow transition ${
            checked ? 'translate-x-5 bg-amber-50' : 'translate-x-1 bg-stone-400'
          }`}
        />
      </button>
    </div>
  );
}

export function PauseSettingsModal({
  open,
  context,
  initialTab,
  onClose,
  onResume,
  onTeleportToCamp,
  onOpenMountainMap,
  onReturnToHub,
}: PauseSettingsModalProps) {
  const defaultTab: PauseSettingsTab =
    initialTab ?? (context === 'island' ? 'overview' : 'audio');

  const [activeTab, setActiveTab] = useState<PauseSettingsTab>(defaultTab);
  const [nameInput, setNameInput] = useState('');
  const [profileNotice, setProfileNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Atomic Settings Store selectors
  const muted = useSettingsStore((s) => s.muted);
  const masterVolume = useSettingsStore((s) => s.masterVolume);
  const bgmVolume = useSettingsStore((s) => s.bgmVolume);
  const caveReverbMix = useSettingsStore((s) => s.caveReverbMix);
  const sfxVolume = useSettingsStore((s) => s.sfxVolume);
  const radarUiVolume = useSettingsStore((s) => s.radarUiVolume);
  const graphicsQuality = useSettingsStore((s) => s.graphicsQuality);
  const renderScale = useSettingsStore((s) => s.renderScale);
  const shadowQuality = useSettingsStore((s) => s.shadowQuality);
  const viewDistance = useSettingsStore((s) => s.viewDistance);
  const exposure = useSettingsStore((s) => s.exposure);
  const particleDensity = useSettingsStore((s) => s.particleDensity);
  const antialiasing = useSettingsStore((s) => s.antialiasing);
  const colorGrading = useSettingsStore((s) => s.colorGrading);
  const fov = useSettingsStore((s) => s.fov);
  const bloomEnabled = useSettingsStore((s) => s.bloomEnabled);
  const vignetteEnabled = useSettingsStore((s) => s.vignetteEnabled);
  const cameraShakeEnabled = useSettingsStore((s) => s.cameraShakeEnabled);
  const showFps = useSettingsStore((s) => s.showFps);
  const showGpuTelemetry = useSettingsStore((s) => s.showGpuTelemetry);
  const mouseSensitivity = useSettingsStore((s) => s.mouseSensitivity);
  const invertY = useSettingsStore((s) => s.invertY);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const setGraphicsQuality = useSettingsStore((s) => s.setGraphicsQuality);
  const resetDefaults = useSettingsStore((s) => s.resetDefaults);

  // Atomic Auth Store selectors
  const user = useAuthStore((s) => s.user);
  const updateDisplayName = useAuthStore((s) => s.updateDisplayName);
  const logout = useAuthStore((s) => s.logout);

  // Atomic Game Store selectors
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);
  const rf = useGameStore((s) => s.rf);
  const kp = useGameStore((s) => s.kp);
  const displayName = useGameStore((s) => s.displayName);
  const museum = useGameStore((s) => s.museum);
  const chestBagLength = useGameStore((s) => s.chestBag.length);
  const pickaxeLevel = useGameStore((s) => s.equipment.pickaxeLevel);
  const pickaxeDurability = useGameStore((s) => s.equipment.pickaxeDurability);
  const radarLevel = useGameStore((s) => s.equipment.radarLevel);
  const flashlightLevel = useGameStore((s) => s.equipment.flashlightLevel);
  const trowelLevel = useGameStore((s) => s.equipment.trowelLevel);
  const backpackLevel = useGameStore((s) => s.equipment.backpackLevel);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const toggleGameSoundMuted = useGameStore((s) => s.toggleSoundMuted);
  const setSandboxEquipmentLevel = useGameStore((s) => s.setSandboxEquipmentLevel);
  const refillSandboxSupplies = useGameStore((s) => s.refillSandboxSupplies);
  const resetTestIsland = useGameStore((s) => s.resetTestIsland);
  const setAppScreen = useGameStore((s) => s.setAppScreen);

  const explorerName = user?.displayName || displayName || 'Nhà Khảo Cổ';
  const effectiveMuted = muted || soundMuted;

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab ?? (context === 'island' ? 'overview' : 'audio'));
      setNameInput(user?.displayName || displayName || 'Nhà Khảo Cổ');
      setProfileNotice(null);
    }
  }, [open, initialTab, context, user?.displayName, displayName]);

  // Close Pause/Settings cleanly with Escape in all contexts (decoupled from PointerLock)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Escape' || e.code === 'Escape') && !e.repeat) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const chapterDef = getChapter(currentChapter);
  const pickaxeTier = getPickaxeTier(pickaxeLevel);
  const maxBagSlots = getBackpackTier(backpackLevel).chestSlots;
  const pickaxePct = Math.round((pickaxeDurability / pickaxeTier.maxDurability) * 100);
  const discoveredCount = ARTIFACTS.filter((a) => Boolean(museum[a.id])).length;
  const gradeSCount = ARTIFACTS.filter((a) => museum[a.id]?.bestGrade === 'S').length;
  const depthM = Math.max(0, Math.round(worldRuntime.surfaceY - worldRuntime.playerPhysics.position[1]));

  const handleToggleMute = () => {
    soundSynth.unlockAudio();
    const nextMuted = !effectiveMuted;
    updateSettings({ muted: nextMuted });
    if (soundMuted !== nextMuted) {
      toggleGameSoundMuted();
    }
    soundSynth.setMuted(nextMuted);
    if (!nextMuted) {
      musicEngine.syncResumePending();
    }
  };

  const handleAudioChange = (patch: {
    masterVolume?: number;
    bgmVolume?: number;
    sfxVolume?: number;
    radarUiVolume?: number;
    caveReverbMix?: number;
  }) => {
    soundSynth.unlockAudio();
    updateSettings(patch);
    soundSynth.setChannelVolumes({
      master: patch.masterVolume ?? masterVolume,
      bgm: patch.bgmVolume ?? bgmVolume,
      sfx: patch.sfxVolume ?? sfxVolume,
      radarUi: patch.radarUiVolume ?? radarUiVolume,
    });
    if (patch.caveReverbMix !== undefined) {
      soundSynth.setStudioTuning({ caveReverbMix: patch.caveReverbMix });
    }
  };

  const handleTestAudio = () => {
    soundSynth.unlockAudio();
    if (effectiveMuted) {
      handleToggleMute();
    }
    soundSynth.setChannelVolumes({
      master: masterVolume,
      sfx: sfxVolume,
      radarUi: radarUiVolume,
    });
    soundSynth.playTestTone();
  };

  const handleSaveDisplayName = (e: FormEvent) => {
    e.preventDefault();
    const res = updateDisplayName(nameInput);
    if (res.ok) {
      setProfileNotice({ ok: true, text: 'Đã cập nhật tên hiển thị thành công.' });
    } else {
      setProfileNotice({ ok: false, text: res.error ?? 'Không thể cập nhật tên hiển thị.' });
    }
  };

  const handleExportSave = () => {
    try {
      const state = useGameStore.getState();
      const payload = {
        exportedAt: new Date().toISOString(),
        account: user
          ? { username: user.username, displayName: user.displayName, isGuest: user.isGuest }
          : { displayName: state.displayName },
        rf: state.rf,
        kp: state.kp,
        currentChapter: state.currentChapter,
        currentSiteSeed: state.currentSiteSeed,
        unlockedChapters: state.unlockedChapters,
        equipment: state.equipment,
        consumables: state.consumables,
        museum: state.museum,
        chestBag: state.chestBag,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `geovault-backup-${(user?.username || 'explorer').replace(/[^a-z0-9_-]/gi, '')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setProfileNotice({ ok: true, text: 'Đã tải xuống tệp sao lưu JSON.' });
    } catch {
      setProfileNotice({ ok: false, text: 'Không thể xuất tệp sao lưu trên trình duyệt này.' });
    }
  };

  const handleLogout = () => {
    try {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore pointer lock exit errors
    }
    onClose();
    logout();
    setAppScreen('landing');
  };

  const navItems: Array<{
    id: PauseSettingsTab;
    label: string;
    icon: typeof Compass;
    badge?: string;
  }> = [
    ...(context === 'island'
      ? [
          {
            id: 'overview' as const,
            label: isTestIsland ? 'Đảo Test & Tổng quan' : 'Tổng quan chuyến đi',
            icon: isTestIsland ? FlaskConical : Compass,
          },
        ]
      : []),
    { id: 'audio', label: 'Âm thanh', icon: effectiveMuted ? VolumeX : Volume2 },
    { id: 'graphics', label: 'Đồ họa', icon: Monitor },
    { id: 'controls', label: 'Điều khiển', icon: Gamepad2 },
    { id: 'profile', label: 'Hồ sơ', icon: User },
  ];

  const sandboxSlots: Array<{ slot: UpgradeSlot; label: string; current: EquipmentLevel }> = [
    { slot: 'pickaxe', label: 'Cuốc Địa Chất', current: pickaxeLevel },
    { slot: 'radar', label: 'Radar 360°', current: radarLevel },
    { slot: 'flashlight', label: 'Đèn Pin Hầm', current: flashlightLevel },
    { slot: 'trowel', label: 'Bay & Chổi', current: trowelLevel },
  ];

  const hotbarKeys = KEYBINDINGS.filter((k) => k.hotbarSlot);

  const headerMeta: Record<PauseSettingsTab, { title: string; subtitle: string }> = {
    overview: {
      title: isTestIsland ? 'Phòng Thử Nghiệm Đảo Test' : 'Trạng Thái Chuyến Khai Quật',
      subtitle: isTestIsland
        ? 'Chỉnh nhanh cấp trang bị Lv.1–5, nạp vật tư và reset 4 hang địa chất mà không ảnh hưởng lưu thật.'
        : `${chapterDef.shortNameVi} · Seed #${currentSiteSeed} · ${depthM <= 1 ? 'Đang ở Trại Căn Cứ' : `Độ sâu hiện tại -${depthM}m`}`,
    },
    audio: {
      title: 'Cài Đặt Âm Thanh',
      subtitle: 'Tùy chỉnh độc lập âm lượng tổng, tiếng cuốc đào thực địa và tín hiệu Radar 360°.',
    },
    graphics: {
      title: 'Cài Đặt Đồ Họa & Hiệu Năng',
      subtitle: 'Áp dụng trực tiếp lên công cụ dựng hình 3D WebGL2 — tự động lưu cho mọi phiên chơi.',
    },
    controls: {
      title: 'Điều Khiển FPS & Phím Tắt',
      subtitle: 'Tinh chỉnh tốc độ xoay góc nhìn chuột và tra cứu trọn bộ phím công cụ thực địa.',
    },
    profile: {
      title: 'Hồ Sơ Nhà Khảo Cổ',
      subtitle: 'Quản lý danh tính trưng bày trong Bảo Tàng 3D, thống kê tiến trình và sao lưu dữ liệu.',
    },
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Menu tạm dừng và cài đặt GeoVault"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={context === 'hub' ? onClose : undefined}
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#050403]/80 p-3 backdrop-blur-md sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="heritage-stone-card flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#D4A359]/35 bg-[#0D0A08]/96 text-stone-100 shadow-[0_32px_90px_rgba(0,0,0,0.88)] md:flex-row"
          >
            {/* ============================================================ */}
            {/* LEFT RAIL: CONTEXT HEADER, PRIMARY ACTION, TABS & NAVIGATION */}
            {/* ============================================================ */}
            <aside className="flex shrink-0 flex-col justify-between border-b border-[#D4A359]/20 bg-[#090706]/92 p-4 md:w-64 md:border-r md:border-b-0 md:p-5">
              <div className="space-y-4">
                {/* Title Plaque */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.2em] text-amber-400/90 uppercase">
                      <SlidersHorizontal className="h-3 w-3" />
                      <span>
                        {context === 'hub'
                          ? 'Hệ Thống'
                          : context === 'museum_3d'
                            ? 'Bảo Tàng 3D'
                            : isTestIsland
                              ? 'Sandbox'
                              : 'Tạm Dừng'}
                      </span>
                    </div>
                    <h2 className="font-heritage mt-1 text-2xl leading-tight font-bold text-amber-50">
                      {context === 'hub' ? 'Cài Đặt & Hồ Sơ' : 'GeoVault'}
                    </h2>
                  </div>

                  {context === 'hub' && (
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Đóng cài đặt"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-800 bg-stone-950 text-stone-400 transition hover:border-amber-400/60 hover:text-amber-200 md:hidden"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Primary Resume Button (Island & 3D Museum) */}
                {context !== 'hub' && onResume && (
                  <button
                    type="button"
                    onClick={onResume}
                    className="bronze-sheen flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/65 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 px-4 py-3 text-sm font-bold text-stone-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 active:scale-[0.99]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {context === 'museum_3d' ? 'Tiếp tục tham quan' : 'Tiếp tục khai quật'}
                  </button>
                )}

                {/* Vertical Navigation Tabs */}
                <nav
                  aria-label="Danh mục cài đặt"
                  className="flex gap-1.5 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0"
                >
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                          active
                            ? 'border-amber-400/45 bg-gradient-to-r from-amber-500/18 to-amber-400/8 text-amber-100 shadow-[inset_2px_0_0_#F59E0B]'
                            : 'border-transparent text-stone-400 hover:border-stone-800 hover:bg-stone-900/70 hover:text-stone-200'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-amber-300' : 'text-stone-500'
                          }`}
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Bottom Quick Actions (Island / Museum) */}
              {context !== 'hub' && (
                <div className="mt-4 space-y-2 border-t border-[#D4A359]/15 pt-4">
                  {context === 'island' && onOpenMountainMap && (
                    <button
                      type="button"
                      onClick={onOpenMountainMap}
                      className="flex w-full items-center gap-2 rounded-xl border border-teal-400/35 bg-teal-950/45 px-3 py-2 text-xs font-semibold text-teal-200 transition hover:border-teal-300 hover:bg-teal-950/80"
                    >
                      <MapIcon className="h-3.5 w-3.5 text-teal-300" />
                      Bản Đồ Núi 3D
                    </button>
                  )}

                  {context === 'island' && onTeleportToCamp && (
                    <button
                      type="button"
                      onClick={onTeleportToCamp}
                      className="flex w-full items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/80 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:border-amber-400/45 hover:text-amber-100"
                    >
                      <Home className="h-3.5 w-3.5 text-amber-300" />
                      {isTestIsland ? 'Về Quảng Trường Test' : 'Về Trại Căn Cứ ngay'}
                    </button>
                  )}

                  {onReturnToHub && (
                    <button
                      type="button"
                      onClick={onReturnToHub}
                      className="flex w-full items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/35 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:border-amber-400 hover:bg-amber-950/65"
                    >
                      <LayoutGrid className="h-3.5 w-3.5 text-amber-400" />
                      {isTestIsland ? 'Thoát Đảo Test về Sảnh' : 'Về Sảnh Chính'}
                    </button>
                  )}
                </div>
              )}
            </aside>

            {/* ============================================================ */}
            {/* RIGHT CONTENT STAGE: TAB BODY                                */}
            {/* ============================================================ */}
            <section className="flex min-h-0 flex-1 flex-col bg-[#0D0A08]/85">
              {/* Stage Header */}
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#D4A359]/18 px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <h3 className="font-heritage text-2xl font-bold text-amber-50">
                    {headerMeta[activeTab].title}
                  </h3>
                  <p className="mt-0.5 text-xs text-stone-400">
                    {headerMeta[activeTab].subtitle}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {(activeTab === 'audio' || activeTab === 'graphics' || activeTab === 'controls') && (
                    <button
                      type="button"
                      onClick={() => {
                        resetDefaults();
                        soundSynth.setMuted(false);
                        soundSynth.setChannelVolumes({ master: 0.75, sfx: 0.85, radarUi: 0.85 });
                      }}
                      title="Khôi phục toàn bộ cài đặt về mặc định"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950/85 px-2.5 py-1.5 text-[11px] font-semibold text-stone-300 transition hover:border-amber-400/50 hover:text-amber-200"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Mặc định
                    </button>
                  )}

                  {context === 'hub' && (
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Đóng cài đặt"
                      className="hidden h-8 w-8 items-center justify-center rounded-lg border border-stone-800 bg-stone-950 text-stone-400 transition hover:border-amber-400/60 hover:text-amber-200 md:inline-flex"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable Tab Body */}
              <div className="min-h-0 flex-1 overflow-y-auto scroll-smooth px-5 py-5 sm:px-6">
                {/* TAB 1: OVERVIEW / ĐẢO TEST */}
                {activeTab === 'overview' && (
                  <div className="space-y-5">
                    {/* Expedition Telemetry Grid */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-[#D4A359]/22 bg-stone-950/80 p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <Coins className="h-3.5 w-3.5 text-amber-400" />
                          <span>Quỹ Phục Chế</span>
                        </div>
                        <div className="mt-1.5 text-lg font-bold text-amber-200 tabular-nums">
                          {rf.toLocaleString('vi-VN')} <span className="text-xs font-medium text-amber-400/80">RF</span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-teal-400/22 bg-stone-950/80 p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <BookOpen className="h-3.5 w-3.5 text-teal-400" />
                          <span>Tri Thức</span>
                        </div>
                        <div className="mt-1.5 text-lg font-bold text-teal-200 tabular-nums">
                          {kp.toLocaleString('vi-VN')} <span className="text-xs font-medium text-teal-400/80">KP</span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-stone-800 bg-stone-950/80 p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <Backpack className="h-3.5 w-3.5 text-amber-300" />
                          <span>Ba Lô Rương</span>
                        </div>
                        <div className="mt-1.5 text-lg font-bold text-stone-100 tabular-nums">
                          {chestBagLength}/{maxBagSlots}
                        </div>
                      </div>

                      <div className="rounded-xl border border-stone-800 bg-stone-950/80 p-3.5">
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                          <Pickaxe className="h-3.5 w-3.5 text-amber-300" />
                          <span>Cuốc Lv.{pickaxeLevel}</span>
                        </div>
                        <div className="mt-1.5 text-lg font-bold text-stone-100 tabular-nums">
                          {pickaxePct}% bền
                        </div>
                      </div>
                    </div>

                    {/* Sandbox Test Panel (only when inside Đảo Test) */}
                    {isTestIsland && (
                      <div className="space-y-3.5 rounded-2xl border border-teal-400/35 bg-teal-950/20 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300">
                            <FlaskConical className="h-4 w-4" />
                            Bảng Điều Khiển Đảo Test (4 Hang · 4 Đất · Bom)
                          </span>
                          <span className="rounded-full border border-teal-400/30 bg-teal-950/70 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                            Không ảnh hưởng lưu thật
                          </span>
                        </div>

                        <div className="space-y-2">
                          {sandboxSlots.map((row) => (
                            <div
                              key={row.slot}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800/80 bg-stone-950/75 px-3 py-2 text-xs"
                            >
                              <span className="font-semibold text-stone-200">{row.label}</span>
                              <div className="flex items-center gap-1">
                                {SANDBOX_LEVELS.map((lv) => (
                                  <button
                                    key={lv}
                                    type="button"
                                    onClick={() => setSandboxEquipmentLevel(row.slot, lv)}
                                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold tabular-nums transition ${
                                      row.current === lv
                                        ? 'bg-teal-400 text-stone-950 shadow'
                                        : 'bg-stone-900 text-stone-300 hover:bg-stone-800'
                                    }`}
                                  >
                                    Lv.{lv}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() => refillSandboxSupplies()}
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-950/40 px-3 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-950/75"
                          >
                            <PackagePlus className="h-4 w-4" />
                            Nạp đầy Bom &amp; Vật Tư (+20)
                          </button>
                          <button
                            type="button"
                            onClick={() => resetTestIsland()}
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-950/40 px-3 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-950/75"
                          >
                            <RotateCcw className="h-4 w-4" />
                            Reset 4 Hang &amp; 4 Kho Báu
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Quick Field Tips */}
                    <div className="rounded-xl border border-[#D4A359]/20 bg-stone-950/70 p-4 text-xs leading-relaxed text-stone-300">
                      <div className="font-semibold text-amber-200">
                        Mẹo khai quật chuẩn Hạng S
                      </div>
                      <ul className="mt-2 space-y-1.5 text-stone-400">
                        <li>
                          • Bấm <strong className="text-amber-200">[Q]</strong> để quét Radar 360° và nghe tiếng pip định vị rương ẩn quanh bạn.
                        </li>
                        <li>
                          • Khi chạm lớp <strong className="text-amber-200">Đất sét bảo quản</strong>, chuyển sang <strong className="text-amber-200">[2] Bay &amp; Chổi</strong> để bóc vỏ giữ nguyên vẹn 100%.
                        </li>
                        <li>
                          • Giữ <strong className="text-amber-200">[H]</strong> trong 1.5 giây để rút lui khẩn cấp về Trại Căn Cứ bất kỳ lúc nào.
                        </li>
                      </ul>
                    </div>
                  </div>
                )}

                {/* TAB 2: AUDIO */}
                {activeTab === 'audio' && (
                  <div className="space-y-5">
                    <ToggleRow
                      label="Âm thanh trò chơi"
                      description="Bật hoặc tắt nhanh toàn bộ hiệu ứng Web Audio (cuốc đào, nổ bom, tiếng pip Radar)."
                      checked={!effectiveMuted}
                      onToggle={handleToggleMute}
                    />

                    <div className="space-y-4 rounded-xl border border-stone-800/90 bg-stone-950/70 p-4">
                      <SliderRow
                        id="settings-master-vol"
                        label="Âm lượng tổng (Master)"
                        valueLabel={`${Math.round(masterVolume * 100)}%`}
                        min={0}
                        max={1}
                        step={0.05}
                        value={masterVolume}
                        disabled={effectiveMuted}
                        onChange={(val) => handleAudioChange({ masterVolume: val })}
                      />

                      <SliderRow
                        id="settings-bgm-vol"
                        label="Nhạc nền Di Sản (BGM)"
                        valueLabel={`${Math.round(bgmVolume * 100)}%`}
                        min={0}
                        max={1}
                        step={0.05}
                        value={bgmVolume}
                        disabled={effectiveMuted}
                        onChange={(val) => handleAudioChange({ bgmVolume: val })}
                      />

                      <SliderRow
                        id="settings-sfx-vol"
                        label="Hiệu ứng thực địa (Cuốc, Bay–Chổi, Bom nổ)"
                        valueLabel={`${Math.round(sfxVolume * 100)}%`}
                        min={0}
                        max={1}
                        step={0.05}
                        value={sfxVolume}
                        disabled={effectiveMuted}
                        onChange={(val) => handleAudioChange({ sfxVolume: val })}
                      />

                      <SliderRow
                        id="settings-radar-vol"
                        label="Tín hiệu Radar 360° & Giao diện"
                        valueLabel={`${Math.round(radarUiVolume * 100)}%`}
                        min={0}
                        max={1}
                        step={0.05}
                        value={radarUiVolume}
                        disabled={effectiveMuted}
                        onChange={(val) => handleAudioChange({ radarUiVolume: val })}
                      />

                      <SliderRow
                        id="settings-reverb-mix"
                        label="Độ vang Hang động (Cave Reverb)"
                        valueLabel={`${Math.round(caveReverbMix * 100)}%`}
                        min={0}
                        max={1}
                        step={0.05}
                        value={caveReverbMix}
                        disabled={effectiveMuted}
                        onChange={(val) => handleAudioChange({ caveReverbMix: val })}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4A359]/20 bg-stone-950/60 px-4 py-3">
                      <span className="text-xs text-stone-400">
                        Kiểm tra mức âm lượng hiện tại hoặc mở phòng thu phối khí &amp; xuất .wav.
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleTestAudio}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          Nghe thử âm thanh
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              if (typeof document !== 'undefined' && document.pointerLockElement) {
                                document.exitPointerLock();
                              }
                            } catch {
                              // Ignore pointer lock exit errors
                            }
                            onClose();
                            setAppScreen('audio_studio');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-400/45 bg-teal-950/50 px-3 py-2 text-xs font-semibold text-teal-200 transition hover:border-teal-300 hover:bg-teal-950/85"
                        >
                          <AudioWaveform className="h-3.5 w-3.5 text-teal-300" />
                          Mở Sound Studio
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: GRAPHICS (Editorial Taste Skill — Hairline Sections, Zero Box-in-Box) */}
                {activeTab === 'graphics' && (
                  <div className="space-y-6 pb-2">
                    {/* Section 1: Chất lượng tổng thể */}
                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-[0.18em] text-[#D4A359] uppercase">
                          Chất lượng tổng thể
                        </span>
                        {graphicsQuality === 'custom' && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-200">
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-amber-400"
                            />
                            Đang dùng cấu hình Tùy chỉnh
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                        {QUALITY_PRESETS.map((preset) => {
                          const active = graphicsQuality === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setGraphicsQuality(preset.id)}
                              className={`flex flex-col justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                                active
                                  ? 'border-[#D4A359]/75 bg-[#D4A359]/14 shadow-[inset_0_1px_0_rgba(254,246,228,0.12)]'
                                  : 'border-stone-800/90 bg-stone-950/60 hover:border-[#D4A359]/35 hover:bg-stone-900/55'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className={`text-xs font-bold ${
                                      active ? 'text-[#FEF6E4]' : 'text-stone-200'
                                    }`}
                                  >
                                    {preset.label}
                                  </span>
                                  {active && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-[#D4A359]" />
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] leading-snug text-stone-400">
                                  {preset.desc}
                                </p>
                              </div>
                              <div className="mt-2.5 border-t border-[#D4A359]/12 pt-1.5 text-[10px] font-semibold text-[#E5C992]/85 tabular-nums">
                                {preset.spec}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Section 2: Hiển thị & Ánh sáng */}
                    <div className="border-t border-[#D4A359]/18 pt-5">
                      <div className="mb-2 text-[11px] font-semibold tracking-[0.18em] text-[#D4A359] uppercase">
                        Hiển thị &amp; Ánh sáng
                      </div>
                      <div className="divide-y divide-[#D4A359]/12">
                        <div className="py-2.5">
                          <SliderRow
                            id="settings-render-scale"
                            label="Độ phân giải (Render Scale)"
                            valueLabel={`${Math.round(renderScale * 100)}%`}
                            min={0.75}
                            max={2.0}
                            step={0.05}
                            value={renderScale}
                            onChange={(val) => updateSettings({ renderScale: val })}
                          />
                        </div>

                        <SegmentedRow
                          label="Bóng đổ mặt trời"
                          hint="Bóng nắng mềm ngoài đảo (PCFSoftShadowMap)."
                          value={shadowQuality}
                          options={SHADOW_OPTIONS}
                          onChange={(val) => updateSettings({ shadowQuality: val })}
                        />

                        <SegmentedRow
                          label="Tầm nhìn & Sương mù"
                          hint="Khoảng cách hiện địa hình núi, mặt biển và sương mù chân trời."
                          value={viewDistance}
                          options={VIEW_DISTANCE_OPTIONS}
                          onChange={(val) => updateSettings({ viewDistance: val })}
                        />

                        <div className="py-2.5">
                          <SliderRow
                            id="settings-exposure"
                            label="Độ sáng & Phơi sáng hang tối"
                            valueLabel={`${Math.round(exposure * 100)}%`}
                            min={0.75}
                            max={1.45}
                            step={0.05}
                            value={exposure}
                            onChange={(val) => updateSettings({ exposure: val })}
                          />
                        </div>

                        <div className="py-2.5">
                          <SliderRow
                            id="settings-fov"
                            label="Góc nhìn camera (FOV)"
                            valueLabel={`${fov}°`}
                            min={60}
                            max={95}
                            step={1}
                            value={fov}
                            onChange={(val) => updateSettings({ fov: val })}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Hậu kỳ & Môi trường */}
                    <div className="border-t border-[#D4A359]/18 pt-5">
                      <div className="mb-2 text-[11px] font-semibold tracking-[0.18em] text-[#D4A359] uppercase">
                        Hậu kỳ &amp; Môi trường
                      </div>
                      <div className="divide-y divide-[#D4A359]/12">
                        <SegmentedRow
                          label="Bộ màu 3D"
                          hint="Áp dụng trực tiếp lên không gian đảo và Bảo Tàng 3D."
                          value={colorGrading}
                          options={COLOR_GRADING_OPTIONS}
                          onChange={(val) => updateSettings({ colorGrading: val })}
                        />

                        <SegmentedRow
                          label="Khử răng cưa MSAA"
                          hint="Đổi trực tiếp trên bộ hậu kỳ không cần tải lại màn hình."
                          value={antialiasing}
                          options={ANTIALIASING_OPTIONS}
                          onChange={(val) => updateSettings({ antialiasing: val })}
                        />

                        <SegmentedRow
                          label="Mật độ Hạt & Cây cỏ"
                          hint="Điều tiết bụi nắng, bụi khoáng, mảnh đá bắn và mật độ thảm thực vật."
                          value={particleDensity}
                          options={PARTICLE_DENSITY_OPTIONS}
                          onChange={(val) => updateSettings({ particleDensity: val })}
                        />

                        <EditorialToggleRow
                          label="Phát sáng Bloom"
                          description="Tạo quầng sáng mềm cho Đèn Cắm Hang, vòng hào quang cổ vật Hạng S và tủ kính Bảo Tàng 3D."
                          checked={bloomEnabled}
                          onToggle={() => updateSettings({ bloomEnabled: !bloomEnabled })}
                        />

                        <EditorialToggleRow
                          label="Viền tối điện ảnh Vignette"
                          description="Phủ tối nhẹ bốn góc khung hình tăng chiều sâu điện ảnh trong hang và Đại Bảo Tàng."
                          checked={vignetteEnabled}
                          onToggle={() => updateSettings({ vignetteEnabled: !vignetteEnabled })}
                        />

                        <EditorialToggleRow
                          label="Rung camera khi đào (Tắt để chống say FPS)"
                          description="Giữ góc nhìn ổn định tuyệt đối bằng cách tắt rung màn hình khi bổ cuốc và nhịp bước chân."
                          checked={cameraShakeEnabled}
                          onToggle={() =>
                            updateSettings({ cameraShakeEnabled: !cameraShakeEnabled })
                          }
                        />
                      </div>
                    </div>

                    {/* Section 4: Giám sát hiệu năng */}
                    <div className="border-t border-[#D4A359]/18 pt-5">
                      <div className="mb-2 text-[11px] font-semibold tracking-[0.18em] text-[#D4A359] uppercase">
                        Giám sát hiệu năng
                      </div>
                      <div className="divide-y divide-[#D4A359]/12">
                        <EditorialToggleRow
                          label="Hiển thị FPS"
                          description="Gắn bộ đếm khung hình gọn nhẹ ở góc dưới bên phải trong Đảo và Bảo Tàng 3D."
                          checked={showFps}
                          onToggle={() => updateSettings({ showFps: !showFps })}
                        />

                        <EditorialToggleRow
                          label="Thông số GPU nâng cao (FPS · Draw Calls · Tris · DPR)"
                          description="Hiển thị thêm số lượt vẽ (Draw Calls), tổng đa giác (Tris) và tỷ lệ điểm ảnh WebGL2."
                          checked={showGpuTelemetry}
                          onToggle={() => updateSettings({ showGpuTelemetry: !showGpuTelemetry })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: CONTROLS */}
                {activeTab === 'controls' && (
                  <div className="space-y-5">
                    <div className="space-y-4 rounded-xl border border-stone-800/90 bg-stone-950/70 p-4">
                      <SliderRow
                        id="settings-mouse-sens"
                        label="Độ nhạy chuột góc nhìn FPS"
                        valueLabel={`${mouseSensitivity.toFixed(2)}x`}
                        min={0.4}
                        max={2.5}
                        step={0.05}
                        value={mouseSensitivity}
                        onChange={(val) => updateSettings({ mouseSensitivity: val })}
                      />
                    </div>

                    <ToggleRow
                      label="Đảo chiều trục Y chuột (Invert Y)"
                      description="Kéo chuột lên trên để nhìn xuống dưới (phù hợp thói quen điều khiển mô phỏng bay)."
                      checked={invertY}
                      onToggle={() => updateSettings({ invertY: !invertY })}
                    />

                    {/* Full Spacious Keybinding Table (Zero truncated text) */}
                    <div className="rounded-xl border border-[#D4A359]/22 bg-stone-950/75 p-4">
                      <div className="mb-3 text-xs font-bold tracking-wider text-amber-300 uppercase">
                        Bảng phím điều khiển đầy đủ
                      </div>
                      <div className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                        <div className="flex items-center justify-between gap-3 border-b border-stone-800/70 pb-1.5">
                          <span className="text-stone-300">Di chuyển / Chạy nhanh</span>
                          <kbd className="shrink-0 rounded-md border border-amber-400/25 bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                            WASD · Shift
                          </kbd>
                        </div>
                        <div className="flex items-center justify-between gap-3 border-b border-stone-800/70 pb-1.5">
                          <span className="text-stone-300">Nhảy / Leo thang</span>
                          <kbd className="shrink-0 rounded-md border border-amber-400/25 bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                            Space
                          </kbd>
                        </div>
                        <div className="flex items-center justify-between gap-3 border-b border-stone-800/70 pb-1.5">
                          <span className="text-stone-300">Đào / Bóc đất sét / Đặt đồ</span>
                          <kbd className="shrink-0 rounded-md border border-amber-400/25 bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                            Chuột Trái
                          </kbd>
                        </div>
                        <div className="flex items-center justify-between gap-3 border-b border-stone-800/70 pb-1.5">
                          <span className="text-stone-300">Đổi loại Bom / Màu Sơn</span>
                          <kbd className="shrink-0 rounded-md border border-amber-400/25 bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                            Tab · Lăn chuột
                          </kbd>
                        </div>
                        {hotbarKeys.map((kb) => (
                          <div
                            key={kb.action}
                            className="flex items-center justify-between gap-3 border-b border-stone-800/70 pb-1.5"
                          >
                            <span className="text-stone-300">{kb.descriptionVi}</span>
                            <kbd className="shrink-0 rounded-md border border-amber-400/25 bg-stone-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                              {kb.label}
                            </kbd>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 5: PROFILE */}
                {activeTab === 'profile' && (
                  <div className="space-y-5">
                    {/* Profile Identity Card */}
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4A359]/28 bg-stone-950/85 p-4">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/45 bg-gradient-to-br from-amber-500/25 to-stone-900 font-heritage text-2xl font-bold text-amber-200">
                          {explorerName.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-base font-bold text-amber-50">{explorerName}</div>
                          <div className="text-xs text-stone-400">
                            {user ? `@${user.username}` : '@explorer'}
                          </div>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-700 bg-stone-900 px-3 py-1 text-xs font-medium text-stone-200">
                        {user?.authMode === 'cloud' ? (
                          <>
                            <Cloud className="h-3.5 w-3.5 text-teal-300" />
                            <span>Đồng bộ Cloud D1</span>
                          </>
                        ) : user?.isGuest ? (
                          <>
                            <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                            <span>Tài khoản Khách</span>
                          </>
                        ) : (
                          <>
                            <HardDrive className="h-3.5 w-3.5 text-amber-300" />
                            <span>Tài khoản Cục bộ</span>
                          </>
                        )}
                      </span>
                    </div>

                    {/* Live Archaeological Stats */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3">
                        <div className="text-[11px] text-stone-400">Quỹ RF</div>
                        <div className="mt-1 text-base font-bold text-amber-300 tabular-nums">
                          {rf.toLocaleString('vi-VN')}
                        </div>
                      </div>
                      <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3">
                        <div className="text-[11px] text-stone-400">Điểm KP</div>
                        <div className="mt-1 text-base font-bold text-teal-300 tabular-nums">
                          {kp.toLocaleString('vi-VN')}
                        </div>
                      </div>
                      <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3">
                        <div className="text-[11px] text-stone-400">Cổ vật Bảo Tàng</div>
                        <div className="mt-1 text-base font-bold text-stone-100 tabular-nums">
                          {discoveredCount}/24
                        </div>
                      </div>
                      <div className="rounded-xl border border-stone-800 bg-stone-950/75 p-3">
                        <div className="flex items-center gap-1 text-[11px] text-stone-400">
                          <Award className="h-3 w-3 text-amber-400" />
                          <span>Chuẩn Hạng S</span>
                        </div>
                        <div className="mt-1 text-base font-bold text-amber-200 tabular-nums">
                          {gradeSCount}/24
                        </div>
                      </div>
                    </div>

                    {/* Inline Rename Display Name Form */}
                    <form
                      onSubmit={handleSaveDisplayName}
                      className="space-y-3 rounded-xl border border-stone-800/90 bg-stone-950/75 p-4"
                    >
                      <label htmlFor="profile-display-name" className="block text-xs font-semibold text-stone-200">
                        Đổi tên hiển thị (Bảo Tàng &amp; Phòng Co-op)
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          id="profile-display-name"
                          type="text"
                          minLength={2}
                          maxLength={24}
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="Nhập tên nhà khảo cổ..."
                          className="flex-1 rounded-xl border border-stone-800 bg-[#090706] px-3.5 py-2 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-400/75 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-4 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Lưu tên mới
                        </button>
                      </div>
                      {profileNotice && (
                        <div
                          className={`text-xs font-medium ${
                            profileNotice.ok ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {profileNotice.text}
                        </div>
                      )}
                    </form>

                    {/* Backup & Sign Out Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-800/90 bg-stone-950/70 p-4">
                      <button
                        type="button"
                        onClick={handleExportSave}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-teal-400/35 bg-teal-950/40 px-3.5 py-2 text-xs font-semibold text-teal-200 transition hover:border-teal-400 hover:bg-teal-950/75"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Xuất tệp sao lưu JSON
                      </button>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:border-rose-400 hover:bg-rose-950/75"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Đăng xuất &amp; Đổi tài khoản
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default PauseSettingsModal;
