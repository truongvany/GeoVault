import { memo, useEffect, useState } from 'react';
import {
  Backpack,
  BatteryCharging,
  BookOpen,
  Coins,
  Flame,
  Flashlight,
  FlaskConical,
  Home,
  Map as MapIcon,
  Paintbrush,
  Pickaxe,
  Radar,
  Settings,
  ShieldAlert,
  Sparkles,
  SprayCan,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { getChapter } from '../data/chapters';
import { CHEST_TIER_DROP_TABLES } from '../data/dropTables';
import {
  FLASHLIGHT_LOW_BATTERY_THRESHOLD,
  getBackpackTier,
  getPickaxeTier,
  getRadarTier,
  KEYBINDING_BY_ACTION,
  SPRAY_COLORS,
  SPRAY_SYMBOLS,
} from '../data/equipment';
import { STRATA } from '../data/strata';
import { soundSynth } from '../audio/soundSynth';
import { useSettingsStore } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime, type MobileQuickAction } from '../store/worldRuntime';
import type { ActiveToolId, SpraySymbol } from '../types/game';
import { useMobileLandscapeState } from '../utils/mobileOrientation';
import { MountainWireframeMap } from './MountainWireframeMap';
import { ChestExtractedCelebration } from './components/ChestExtractedCelebration';
import { MobileTouchControls } from './components/MobileTouchControls';
import { PauseSettingsModal } from './components/PauseSettingsModal';

const SPRAY_SYMBOL_GLYPH: Record<SpraySymbol, string> = {
  arrow: '→',
  cross: 'X',
  star: '★',
};

function requestCanvasPointerLock(): void {
  const canvas = document.querySelector('canvas');
  if (!canvas) return;
  try {
    const req = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
    if (req && typeof req.catch === 'function') {
      req.catch(() => {
        // Ignore browser SecurityError during ESC cooldown.
      });
    }
  } catch {
    // Ignore unsupported pointer lock errors.
  }
}

const TopResourceBar = memo(function TopResourceBar({ compact }: { compact?: boolean }) {
  const rf = useGameStore((s) => s.rf);
  const kp = useGameStore((s) => s.kp);
  const chestCount = useGameStore((s) => s.chestBag.length);
  const backpackLevel = useGameStore((s) => s.equipment.backpackLevel);
  const pickaxeLevel = useGameStore((s) => s.equipment.pickaxeLevel);
  const pickaxeDurability = useGameStore((s) => s.equipment.pickaxeDurability);
  const flashlightBattery = useGameStore((s) => s.equipment.flashlightBattery);
  const museumCount = useGameStore((s) => Object.keys(s.museum).length);

  const maxSlots = getBackpackTier(backpackLevel).chestSlots;
  const bagFull = chestCount >= maxSlots;
  const durPct = Math.round(
    (pickaxeDurability / getPickaxeTier(pickaxeLevel).maxDurability) * 100,
  );
  const batPct = Math.round(flashlightBattery);

  return (
    <div
      className={`pointer-events-none flex shrink-0 flex-col rounded-xl border border-[#D4A359]/28 bg-[#0D0A08]/84 text-[#F2E9DE] shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md ${
        compact ? 'gap-1 px-2.5 py-1.5' : 'gap-1.5 px-3.5 py-2.5'
      }`}
    >
      <div
        className={`flex items-center font-semibold tabular-nums ${
          compact ? 'gap-2.5 text-xs' : 'gap-4 text-sm'
        }`}
      >
        <span className="flex items-center gap-1 text-[#F5B951]">
          <Coins className={compact ? 'h-3.5 w-3.5 text-[#D4A359]' : 'h-4 w-4 text-[#D4A359]'} />
          {rf.toLocaleString('vi-VN')} <span className="text-[10px] text-[#C8B28E]">RF</span>
        </span>
        <span className="flex items-center gap-1 text-[#5EEAD4]">
          <BookOpen className={compact ? 'h-3.5 w-3.5 text-[#2DD4BF]' : 'h-4 w-4 text-[#2DD4BF]'} />
          {kp.toLocaleString('vi-VN')} <span className="text-[10px] text-[#89C9BF]">KP</span>
        </span>
        <span className="flex items-center gap-1 text-[11px] text-[#E5D5C0]">
          <Sparkles className="h-3 w-3 text-[#D4A359]" />
          {museumCount}/24
        </span>
      </div>
      <div className="flex items-center gap-2 text-[11px] tabular-nums">
        <Backpack className={`h-3 w-3 ${bagFull ? 'text-[#F59E0B]' : 'text-[#A89A89]'}`} />
        <span className={bagFull ? 'font-semibold text-[#FDE68A]' : 'text-[#C8B9A6]'}>
          {chestCount}/{maxSlots}
        </span>
        {compact ? (
          <>
            <span className="text-[#5C5044]">·</span>
            <span className="flex items-center gap-1 text-[#E5C99C]">
              <Pickaxe className="h-3 w-3 text-[#D4A359]" />
              {durPct}%
            </span>
            <span className="flex items-center gap-1 text-[#99F6E4]">
              <Flashlight className="h-3 w-3 text-[#2DD4BF]" />
              {batPct}%
            </span>
          </>
        ) : (
          <div className="flex items-center gap-1">
            {Array.from({ length: maxSlots }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2 w-2 rounded-full ${
                  idx < chestCount
                    ? 'bg-[#F59E0B] shadow-[0_0_6px_rgba(245,158,11,0.85)]'
                    : 'bg-[#2A231C]'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

const SiteInfoBar = memo(function SiteInfoBar({
  onOpenMountainMap,
}: {
  onOpenMountainMap: () => void;
}) {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const toggleSoundMuted = useGameStore((s) => s.toggleSoundMuted);
  const settingsMuted = useSettingsStore((s) => s.muted);
  const setSettingsMuted = useSettingsStore((s) => s.setMuted);
  const setUiMode = useGameStore((s) => s.setUiMode);
  const coopStatus = useGameStore((s) => s.coop.status);
  const coopRoomCode = useGameStore((s) => s.coop.roomCode);
  const coopPeerCount = useGameStore((s) => s.coop.peers.length);
  const openModal = useGameStore((s) => s.openModal);

  const [depthM, setDepthM] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      const py = worldRuntime.playerPhysics.position[1];
      const nextDepth = Math.max(0, Math.round(worldRuntime.surfaceY - py));
      setDepthM((prev) => (prev === nextDepth ? prev : nextDepth));
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const chapter = getChapter(currentChapter);
  const effectiveMuted = soundMuted || settingsMuted;

  const handleToggleMute = () => {
    soundSynth.unlockAudio();
    const nextMuted = !effectiveMuted;
    setSettingsMuted(nextMuted);
    if (soundMuted !== nextMuted) {
      toggleSoundMuted();
    }
    soundSynth.setMuted(nextMuted);
  };

  const handleOpenPause = () => {
    try {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore pointer lock exit errors
    }
    setUiMode('paused');
  };

  return (
    <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl border border-[#D4A359]/25 bg-[#0D0A08]/84 px-3.5 py-2 text-right text-[#F2E9DE] shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md">
      <div className="pointer-events-none">
        <div className="font-heritage text-sm leading-tight font-semibold text-[#FDE68A]">
          {chapter.shortNameVi}
        </div>
        <div className="text-[11px] text-[#B5A694] tabular-nums">
          {depthM <= 1 ? 'Trại Căn Cứ (Bề mặt)' : `Độ sâu: -${depthM}m`}
        </div>
      </div>
      <button
        type="button"
        onClick={onOpenMountainMap}
        title="Mở Bản Đồ Địa Hình Núi 3D"
        className="btn-press pointer-events-auto flex items-center gap-1.5 rounded-lg border border-[#2DD4BF]/40 bg-[#0F2420]/85 px-2.5 py-1.5 text-[11px] font-semibold text-[#99F6E4] hover:border-[#5EEAD4] hover:bg-[#14302B] hover:text-white"
      >
        <MapIcon className="h-3.5 w-3.5" />
        <span>Bản Đồ Núi 3D</span>
      </button>
      <button
        type="button"
        onClick={() => openModal('coop_lobby')}
        title="Mở Phòng Co-op 2–4 Người & Cloud Save"
        className={`btn-press pointer-events-auto flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
          coopStatus === 'connected'
            ? 'border-[#2DD4BF]/55 bg-[#122D27]/90 text-[#CCFBF1] hover:bg-[#163830]'
            : 'border-[#E5D5C0]/16 bg-[#17130F]/90 text-[#D8CCC0] hover:border-[#D4A359]/50 hover:text-[#FDE68A]'
        }`}
      >
        <Users className="h-3.5 w-3.5" />
        <span>
          {coopStatus === 'connected' && coopRoomCode
            ? `Co-op: ${coopRoomCode} · ${coopPeerCount}/4`
            : 'Chơi Đơn'}
        </span>
      </button>
      {/* Click-only audio mute toggle (no undocumented keyboard shortcut; spec.md §1.2) */}
      <button
        type="button"
        onClick={handleToggleMute}
        title={effectiveMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        aria-label={effectiveMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        className="btn-press pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5D5C0]/16 bg-[#17130F]/90 text-[#D8CCC0] hover:border-[#D4A359]/60 hover:text-[#FDE68A]"
      >
        {effectiveMuted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
      </button>
      <button
        type="button"
        onClick={handleOpenPause}
        title="Mở Menu Tạm Dừng & Cài Đặt (ESC)"
        aria-label="Mở Menu Tạm Dừng và Cài Đặt"
        className="btn-press pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4A359]/40 bg-[#1B140C]/90 text-[#FDE68A] hover:border-[#FDE68A]/75 hover:bg-[#261C11]"
      >
        <Settings className="h-4 w-4" />
      </button>
    </div>
  );
});

const SandboxTestBanner = memo(function SandboxTestBanner() {
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const [remainingChests, setRemainingChests] = useState(4);

  useEffect(() => {
    if (!isTestIsland) return;
    const syncCount = () => {
      const count = worldRuntime.buriedChests.filter((c) => !c.extracted).length;
      setRemainingChests((prev) => (prev === count ? prev : count));
    };
    syncCount();
    const id = window.setInterval(syncCount, 250);
    return () => window.clearInterval(id);
  }, [isTestIsland]);

  if (!isTestIsland) return null;

  return (
    <div className="pointer-events-none flex flex-wrap items-center justify-center gap-2 rounded-xl border border-cyan-400/55 bg-slate-950/85 px-3.5 py-1.5 text-xs text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.2)] backdrop-blur-md">
      <span className="inline-flex items-center gap-1 rounded-md bg-cyan-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 uppercase">
        <FlaskConical className="h-3 w-3" />
        SANDBOX TEST
      </span>
      <span className="font-bold text-amber-300">{remainingChests}/4 Kho Báu</span>
      <span className="hidden text-slate-500 sm:inline">|</span>
      <span className="hidden text-[11px] text-slate-300 sm:inline">
        [Q] Radar · [G]+[Tab] Bom Thường/Địa Chấn · [ESC] Mở Bảng Test
      </span>
    </div>
  );
});

const BufferWarningBanner = memo(function BufferWarningBanner() {
  const bufferBannerUntilMs = useGameStore((s) => s.bufferBannerUntilMs);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const remaining = bufferBannerUntilMs - Date.now();
    if (remaining <= 0) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), remaining);
    return () => window.clearTimeout(timer);
  }, [bufferBannerUntilMs]);

  if (!visible) return null;

  return (
    <div className="pointer-events-none flex items-center gap-2 rounded-xl border-2 border-amber-400 bg-amber-950/90 px-4 py-2 text-sm font-semibold text-amber-100 shadow-[0_0_24px_rgba(250,204,21,0.45)] backdrop-blur-md">
      <ShieldAlert className="h-5 w-5 shrink-0 text-amber-300" />
      <span>
        Chạm lớp Đất sét bảo quản! Đổi sang{' '}
        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-xs font-bold text-slate-950">
          [2] Bay &amp; Chổi
        </span>{' '}
        để giữ nguyên vẹn 100%!
      </span>
    </div>
  );
});

const RadarCompassWidget = memo(function RadarCompassWidget() {
  const lastRadarScan = useGameStore((s) => s.lastRadarScan);
  const radarLevel = useGameStore((s) => s.equipment.radarLevel);

  if (!lastRadarScan) return null;

  const nearest = lastRadarScan.nearestPing;
  const prox = nearest?.normalizedProximity ?? 0;
  const activeBars = nearest ? Math.max(1, Math.ceil(prox * 5)) : 0;
  const tierInfo = nearest?.tier ? CHEST_TIER_DROP_TABLES[nearest.tier] : null;
  const thermalLabel =
    !nearest
      ? 'Yên tĩnh'
      : prox >= 0.78
        ? 'Rất nóng!'
        : prox >= 0.52
          ? 'Nóng'
          : prox >= 0.25
            ? 'Ấm dần'
            : 'Yếu (Xa)';
  const barTone =
    prox >= 0.78
      ? 'bg-yellow-300'
      : prox >= 0.52
        ? 'bg-amber-400'
        : prox >= 0.25
          ? 'bg-cyan-300'
          : 'bg-cyan-500';

  return (
    <div className="pointer-events-none flex items-center gap-3 rounded-xl border border-[#2DD4BF]/35 bg-[#0D0A08]/84 px-3.5 py-1.5 text-xs text-[#CCFBF1] shadow-[0_10px_28px_rgba(0,0,0,0.5)] backdrop-blur-md">
      <Radar className="h-4 w-4 text-[#2DD4BF]" />
      {nearest ? (
        <>
          <div className="flex items-end gap-0.5" aria-label="Cường độ tín hiệu Radar">
            {[1, 2, 3, 4, 5].map((bar) => (
              <span
                key={bar}
                style={{ height: `${6 + bar * 2.5}px` }}
                className={`w-1 rounded-sm ${
                  bar <= activeBars ? barTone : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
          <span
            className={`font-semibold ${
              prox >= 0.78
                ? 'text-yellow-300'
                : prox >= 0.52
                  ? 'text-amber-300'
                  : 'text-cyan-200'
            }`}
          >
            {thermalLabel}
          </span>
          {nearest.distanceM !== null && (
            <span className="font-mono font-bold text-white tabular-nums">
              ~{nearest.distanceM.toFixed(1)}m
            </span>
          )}
          {tierInfo && (
            <span
              className="rounded px-1.5 py-0.5 text-[11px] font-bold text-slate-950"
              style={{ backgroundColor: tierInfo.radarColor }}
            >
              {tierInfo.nameVi}
            </span>
          )}
          {radarLevel >= 2 && (
            <span className="text-[11px] text-slate-400 tabular-nums">
              ({lastRadarScan.pings.length} tín hiệu · Lv.{radarLevel})
            </span>
          )}
        </>
      ) : (
        <span className="text-slate-400">
          Radar Lv.{radarLevel} ({lastRadarScan.scanRadiusM}m): Chưa bắt được tín hiệu
        </span>
      )}
    </div>
  );
});

const SmartCrosshair = memo(function SmartCrosshair() {
  const target = useGameStore((s) => s.crosshairTarget);
  const digProgress = useGameStore((s) => s.digProgress);
  const pickaxeLevel = useGameStore((s) => s.equipment.pickaxeLevel);
  const pickaxeDurability = useGameStore((s) => s.equipment.pickaxeDurability);
  const retreatHoldProgress = useGameStore((s) => s.retreatHoldProgress);
  const chestCount = useGameStore((s) => s.chestBag.length);
  const backpackLevel = useGameStore((s) => s.equipment.backpackLevel);
  const uiMode = useGameStore((s) => s.uiMode);

  if (uiMode !== 'exploring') return null;

  const isPickaxeBroken = pickaxeDurability <= 0;
  const maxSlots = getBackpackTier(backpackLevel).chestSlots;
  const bagFull = chestCount >= maxSlots;

  const stratumDef = target.stratumId ? STRATA[target.stratumId] : null;
  const isUnderleveled =
    stratumDef !== null &&
    stratumDef.breakableByPickaxe &&
    pickaxeLevel < stratumDef.recLv;

  const activeProgress = target.digProgress ?? digProgress;

  const ringColor = isPickaxeBroken
    ? 'border-rose-500'
    : target.kind === 'chest_clay'
      ? 'border-amber-400'
      : target.kind === 'interactable'
        ? 'border-emerald-400'
        : isUnderleveled
          ? 'border-orange-400'
          : 'border-white/85';

  const retreatCircumference = 2 * Math.PI * 22;

  return (
    <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
      <div className="relative flex flex-col items-center">
        {/* Retreat progress ring around crosshair */}
        {retreatHoldProgress > 0 && (
          <svg
            className="absolute -top-4 h-14 w-14 -rotate-90"
            viewBox="0 0 52 52"
            aria-hidden="true"
          >
            <circle
              cx="26"
              cy="26"
              r="22"
              fill="none"
              stroke="rgba(15,23,42,0.75)"
              strokeWidth="4"
            />
            <circle
              cx="26"
              cy="26"
              r="22"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="4"
              strokeDasharray={retreatCircumference}
              strokeDashoffset={retreatCircumference * (1 - retreatHoldProgress)}
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* Center reticle */}
        <div
          className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${ringColor} shadow-[0_0_8px_rgba(0,0,0,0.85)]`}
        >
          <span className="h-1 w-1 rounded-full bg-white" />
        </div>

        {/* Context label below reticle */}
        <div className="mt-4 flex flex-col items-center gap-1">
          {retreatHoldProgress > 0 && (
            <div className="rounded-lg border border-sky-400/60 bg-slate-950/85 px-3 py-1 text-xs font-semibold text-sky-200">
              Đang rút lui về Trại... ({Math.round(retreatHoldProgress * 100)}%)
            </div>
          )}

          {isPickaxeBroken && (
            <div className="animate-pulse rounded-lg border border-rose-500/80 bg-rose-950/90 px-3 py-1 text-xs font-semibold text-rose-100">
              Cuốc đã hỏng — Nhấn giữ [H] về Trại sửa!
            </div>
          )}

          {target.kind === 'interactable' && target.labelVi && (
            <div className="rounded-lg border border-emerald-400/60 bg-slate-950/85 px-3 py-1 text-xs font-semibold text-emerald-200 shadow-md">
              <span className="mr-1.5 rounded bg-emerald-400 px-1.5 py-0.5 font-bold text-slate-950">
                {KEYBINDING_BY_ACTION.flashlight_or_interact.label}
              </span>
              {target.labelVi}
            </div>
          )}

          {target.kind === 'stratum' && target.stratumId === 'bedrock' && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/65 bg-[#0B0D11]/92 px-3 py-1.5 text-xs font-bold text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.28)]">
              <span className="h-2.5 w-2.5 rounded-full border border-rose-400/70 bg-[#101216]" />
              <span>Đá Đen Nền Đảo · Không thể đào</span>
            </div>
          )}

          {target.kind === 'stratum' && target.stratumId !== 'bedrock' && stratumDef && (
            <div className="flex flex-col items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-950/80 px-3 py-1.5 text-xs shadow-md">
              <div className="flex items-center gap-2 font-semibold text-slate-100">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/40"
                  style={{ backgroundColor: stratumDef.color }}
                />
                <span>{stratumDef.nameVi}</span>
                {stratumDef.breakableByPickaxe ? (
                  <span
                    className={`text-[11px] ${
                      isUnderleveled ? 'text-orange-300' : 'text-slate-400'
                    }`}
                  >
                    (Cần Cuốc Lv.{stratumDef.recLv})
                  </span>
                ) : (
                  <span className="text-[11px] text-rose-300">(Không thể phá)</span>
                )}
              </div>
              {activeProgress > 0 && (
                <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400 transition-all duration-75"
                    style={{ width: `${Math.round(activeProgress * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {target.kind === 'chest_clay' && (
            <div className="flex flex-col items-center gap-1 rounded-lg border border-amber-400/75 bg-slate-950/85 px-3 py-1.5 text-xs shadow-md">
              <div className="flex items-center gap-2 font-semibold text-amber-200">
                <span>Đất sét bảo quản</span>
                {target.integrity !== undefined && (
                  <span className="text-[11px] text-emerald-300">
                    Nguyên vẹn: {Math.round(target.integrity)}%
                  </span>
                )}
              </div>
              {target.clayRemaining !== undefined && (
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-amber-300 transition-all duration-75"
                      style={{ width: `${Math.round(100 - target.clayRemaining)}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-300">
                    Bóc {Math.round(100 - target.clayRemaining)}%
                  </span>
                </div>
              )}
              {bagFull ? (
                <span className="text-[11px] font-semibold text-amber-300">
                  Ba lô đầy — Về Trại mở Rương!
                </span>
              ) : (
                <span className="text-[11px] text-slate-300">Giữ chuột trái với [2] Bay &amp; Chổi</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

const FloatingDropToast = memo(function FloatingDropToast() {
  const toast = useGameStore((s) => s.lastDropToast);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!toast) {
      setVisible(false);
      return;
    }
    const elapsed = Date.now() - toast.atMs;
    const remaining = 2600 - elapsed;
    if (remaining <= 0) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), remaining);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!toast || !visible) return null;

  const isShard = toast.kind === 'shard';

  return (
    <div
      className={`pointer-events-none flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold shadow-lg backdrop-blur-md ${
        isShard
          ? 'border-sky-400/70 bg-sky-950/85 text-sky-100'
          : 'border-amber-400/70 bg-amber-950/85 text-amber-100'
      }`}
    >
      {isShard ? (
        <Sparkles className="h-4 w-4 text-sky-300" />
      ) : (
        <Coins className="h-4 w-4 text-amber-300" />
      )}
      <span>
        +{toast.rf} RF
        {toast.kp > 0 ? ` · +${toast.kp} KP` : ''} ·{' '}
        {isShard ? 'Mảnh Cổ Đại' : 'Xu Vàng Cổ'}
      </span>
    </div>
  );
});

const RADAR_SCOPE_RECENT_MS = 4000;
const RADAR_SCOPE_CENTER = 68;
const RADAR_SCOPE_RADIUS = 54;

/**
 * M13 — Pure Hot-Cold GPR Signal Pulse Meter (ZERO target blips, ZERO directional hints).
 * Pulses concentric waves faster and warmer as the player moves closer to any buried chest;
 * players walk left/right/forward and listen to pip tempo to deduce the dig spot themselves!
 */
const RadarScopeWidget = memo(function RadarScopeWidget() {
  const activeTool = useGameStore((s) => s.activeTool);
  const lastRadarScan = useGameStore((s) => s.lastRadarScan);
  const radarLevel = useGameStore((s) => s.equipment.radarLevel);

  const [recentVisible, setRecentVisible] = useState(false);
  const [pulsePhase, setPulsePhase] = useState(0);

  useEffect(() => {
    if (!lastRadarScan) {
      setRecentVisible(false);
      return;
    }
    setRecentVisible(true);
    const timer = window.setTimeout(() => setRecentVisible(false), RADAR_SCOPE_RECENT_MS);
    return () => window.clearTimeout(timer);
  }, [lastRadarScan]);

  const isVisible = activeTool === 'radar' || recentVisible;
  const nearest = lastRadarScan?.nearestPing ?? null;
  const prox = nearest?.normalizedProximity ?? 0;

  useEffect(() => {
    if (!isVisible) return;
    const speed = 0.00055 * (1 + prox * 1.9);
    const id = window.setInterval(() => {
      setPulsePhase((performance.now() * speed) % 1);
    }, 60);
    return () => window.clearInterval(id);
  }, [isVisible, prox]);

  if (!isVisible) return null;

  const scanRadiusM = lastRadarScan?.scanRadiusM ?? getRadarTier(radarLevel).scanRadiusM;
  const tierInfo = nearest?.tier ? CHEST_TIER_DROP_TABLES[nearest.tier] : null;
  const signalColor = tierInfo
    ? tierInfo.radarColor
    : prox >= 0.78
      ? '#FDE047'
      : prox >= 0.52
        ? '#F59E0B'
        : '#22D3EE';
  const thermalLabel =
    !nearest
      ? 'Yên tĩnh'
      : prox >= 0.78
        ? 'Rất nóng!'
        : prox >= 0.52
          ? 'Nóng'
          : prox >= 0.25
            ? 'Ấm dần'
            : 'Yếu (Xa)';
  const activeBars = nearest ? Math.max(1, Math.ceil(prox * 5)) : 0;
  const pingCount = lastRadarScan?.pings.length ?? 0;

  return (
    <div className="pointer-events-none flex w-[158px] flex-col items-center gap-1.5 rounded-2xl border border-[#D4A359]/28 bg-[#0D0A08]/86 p-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.62)] backdrop-blur-md">
      <div className="flex w-full items-center justify-between px-1 text-[10px] font-bold tracking-wide text-[#E5D5C0]">
        <span className="flex items-center gap-1">
          <Radar className="h-3 w-3" style={{ color: signalColor }} />
          GPR Lv.{radarLevel}
        </span>
        <span className="font-mono text-[#5EEAD4]">{scanRadiusM}m</span>
      </div>

      <div className="relative h-[112px] w-[112px]">
        <svg viewBox="0 0 136 136" className="relative h-full w-full" aria-label="Cảm biến Radar Nóng–Lạnh">
          {/* Outer bezel */}
          <circle
            cx={RADAR_SCOPE_CENTER}
            cy={RADAR_SCOPE_CENTER}
            r={RADAR_SCOPE_RADIUS}
            fill="rgba(6, 20, 32, 0.78)"
            stroke={signalColor}
            strokeOpacity={nearest ? 0.6 : 0.32}
            strokeWidth="1.5"
          />
          {/* Static concentric scale guides */}
          <circle
            cx={RADAR_SCOPE_CENTER}
            cy={RADAR_SCOPE_CENTER}
            r={RADAR_SCOPE_RADIUS * 0.66}
            fill="none"
            stroke={signalColor}
            strokeOpacity="0.18"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle
            cx={RADAR_SCOPE_CENTER}
            cy={RADAR_SCOPE_CENTER}
            r={RADAR_SCOPE_RADIUS * 0.33}
            fill="none"
            stroke={signalColor}
            strokeOpacity="0.22"
            strokeWidth="1"
            strokeDasharray="2 3"
          />
          {/* Expanding Hot-Cold sonar rings (ZERO plotted coordinates) */}
          {[0, 0.5].map((offset) => {
            const p = (pulsePhase + offset) % 1;
            const r = 6 + p * (RADAR_SCOPE_RADIUS - 8);
            const op = (1 - p) * (nearest ? 0.72 : 0.25);
            return (
              <circle
                key={offset}
                cx={RADAR_SCOPE_CENTER}
                cy={RADAR_SCOPE_CENTER}
                r={r}
                fill="none"
                stroke={signalColor}
                strokeWidth={nearest ? 2.2 : 1.2}
                strokeOpacity={op}
              />
            );
          })}
          {/* Center pulse core */}
          <circle
            cx={RADAR_SCOPE_CENTER}
            cy={RADAR_SCOPE_CENTER}
            r={nearest ? 4 + prox * 5 : 3}
            fill={signalColor}
            fillOpacity={nearest ? 0.85 : 0.45}
          />
        </svg>
      </div>

      {/* Signal intensity bars + thermal readout */}
      <div className="flex w-full items-center justify-between px-1 text-[11px]">
        <div className="flex items-end gap-0.5">
          {[1, 2, 3, 4, 5].map((bar) => (
            <span
              key={bar}
              style={{
                height: `${5 + bar * 2.2}px`,
                backgroundColor: bar <= activeBars ? signalColor : 'rgba(51,65,85,0.85)',
              }}
              className="w-1.5 rounded-sm"
            />
          ))}
        </div>
        <span className="font-semibold" style={{ color: nearest ? signalColor : '#94A3B8' }}>
          {nearest?.distanceM !== null && nearest?.distanceM !== undefined
            ? `~${nearest.distanceM.toFixed(1)}m`
            : thermalLabel}
        </span>
      </div>

      <div className="flex w-full items-center justify-between px-1 text-[10px] text-slate-400">
        <span>{tierInfo ? tierInfo.nameVi : thermalLabel}</span>
        {radarLevel >= 2 && (
          <span className="tabular-nums">{pingCount > 0 ? `${pingCount} sóng` : '0 sóng'}</span>
        )}
      </div>
    </div>
  );
});

const ToolVitalsPanel = memo(function ToolVitalsPanel() {
  const pickaxeLevel = useGameStore((s) => s.equipment.pickaxeLevel);
  const pickaxeDurability = useGameStore((s) => s.equipment.pickaxeDurability);
  const flashlightBattery = useGameStore((s) => s.equipment.flashlightBattery);
  const flashlightOn = useGameStore((s) => s.equipment.flashlightOn);
  const batteryPacks = useGameStore((s) => s.consumables.battery_pack);

  const pickaxeTier = getPickaxeTier(pickaxeLevel);
  const durPct = Math.round((pickaxeDurability / pickaxeTier.maxDurability) * 100);
  const batPct = Math.round(flashlightBattery);

  const isBroken = pickaxeDurability <= 0;
  const isDurLow = !isBroken && durPct <= 25;
  const isBatLow = batPct < FLASHLIGHT_LOW_BATTERY_THRESHOLD;

  return (
    <div className="pointer-events-none flex w-64 flex-col gap-2 rounded-xl border border-[#D4A359]/26 bg-[#0D0A08]/84 px-3.5 py-2.5 text-xs text-[#F2E9DE] shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-md">
      {/* Pickaxe Durability */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold text-[#EAE0D2]">
            <Pickaxe className="h-3.5 w-3.5 text-[#D4A359]" />
            Cuốc Lv.{pickaxeLevel}
          </span>
          <span
            className={`font-mono font-bold tabular-nums ${
              isBroken
                ? 'animate-pulse text-rose-400'
                : isDurLow
                  ? 'text-[#FDE68A]'
                  : 'text-[#EAE0D2]'
            }`}
          >
            {Math.ceil(pickaxeDurability)}/{pickaxeTier.maxDurability} ({durPct}%)
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#241E18]">
          <div
            className={`h-full transition-[width] duration-150 ease-out ${
              isBroken
                ? 'bg-rose-500'
                : isDurLow
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#D4A359]'
            }`}
            style={{ width: `${Math.max(0, Math.min(100, durPct))}%` }}
          />
        </div>
      </div>

      {/* Flashlight Battery */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold text-[#EAE0D2]">
            <Flashlight
              className={`h-3.5 w-3.5 ${flashlightOn ? 'text-[#FDE68A]' : 'text-[#786A5B]'}`}
            />
            Đèn Pin {flashlightOn ? '(BẬT)' : '(TẮT)'}
          </span>
          <span
            className={`font-mono font-bold tabular-nums ${
              isBatLow ? 'animate-pulse text-[#FDE68A]' : 'text-[#EAE0D2]'
            }`}
          >
            {batPct}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#241E18]">
          <div
            className={`h-full transition-[width] duration-150 ease-out ${
              batPct <= 0
                ? 'bg-rose-500'
                : isBatLow
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#2DD4BF]'
            }`}
            style={{ width: `${Math.max(0, Math.min(100, batPct))}%` }}
          />
        </div>
        {isBatLow && (
          <div className="text-[11px] font-medium text-amber-300">
            {batteryPacks > 0
              ? `Pin yếu — Bấm [${KEYBINDING_BY_ACTION.use_battery_pack.label}] nạp Pin (+50%)!`
              : 'Pin yếu — Về Trại sạc đầy miễn phí!'}
          </div>
        )}
      </div>
    </div>
  );
});

interface HotbarSlotProps {
  hotkey: string;
  label: string;
  active?: boolean;
  badge?: string;
  dimmed?: boolean;
  compact?: boolean;
  icon: React.ReactNode;
  onSelect?: () => void;
}

function HotbarSlot({
  hotkey,
  label,
  active,
  badge,
  dimmed,
  compact,
  icon,
  onSelect,
}: HotbarSlotProps) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (!onSelect) return;
        e.stopPropagation();
        soundSynth.unlockAudio();
        onSelect();
      }}
      className={`pointer-events-auto relative flex shrink-0 flex-col items-center justify-center rounded-lg border transition-[border-color,background-color,color,box-shadow] duration-150 active:scale-95 ${
        compact ? 'min-w-[44px] px-1.5 py-1 text-[9.5px]' : 'min-w-[60px] px-2 py-1.5 text-[11px]'
      } ${
        active
          ? 'border-[#D4A359]/85 bg-[#261B0E]/92 text-[#FEF6E4] shadow-[0_0_16px_rgba(212,163,89,0.28)]'
          : dimmed
            ? 'border-[#E5D5C0]/8 bg-[#0E0B09]/70 text-[#6F6254]'
            : 'border-[#E5D5C0]/14 bg-[#14100C]/85 text-[#D8CCC0]'
      }`}
    >
      {!compact && (
        <span className="absolute left-1 top-0.5 font-mono text-[10px] font-bold text-[#D4A359]">
          {hotkey}
        </span>
      )}
      {badge !== undefined && (
        <span className="absolute right-0.5 top-0.5 rounded bg-[#221A13] px-1 font-mono text-[9px] font-semibold text-[#E5D5C0] tabular-nums">
          {badge}
        </span>
      )}
      <div className={compact ? 'mt-1' : 'mt-2'}>{icon}</div>
      <span className="mt-0.5 truncate font-medium">{label}</span>
      {active && (
        <span
          aria-hidden="true"
          className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-full bg-[#F59E0B]"
        />
      )}
    </button>
  );
}

const HotbarPanel = memo(function HotbarPanel({ compact }: { compact?: boolean }) {
  const activeTool = useGameStore((s) => s.activeTool);
  const pickaxeLevel = useGameStore((s) => s.equipment.pickaxeLevel);
  const flashlightOn = useGameStore((s) => s.equipment.flashlightOn);
  const batteryPack = useGameStore((s) => s.consumables.battery_pack);
  const illuminator = useGameStore((s) => s.consumables.illuminator);
  const ladder = useGameStore((s) => s.consumables.ladder);
  const sprayCharges = useGameStore((s) => s.consumables.spray_paint_charges);
  const bombStandard = useGameStore((s) => s.consumables.bomb_standard);
  const bombSeismic = useGameStore((s) => s.consumables.bomb_seismic);
  const bombVariant = useGameStore((s) => s.bombVariant);
  const spraySymbolIndex = useGameStore((s) => s.spraySymbolIndex);
  const sprayColorIndex = useGameStore((s) => s.sprayColorIndex);

  const activeSpraySymbol = SPRAY_SYMBOLS[spraySymbolIndex % SPRAY_SYMBOLS.length];
  const activeSprayColor = SPRAY_COLORS[sprayColorIndex % SPRAY_COLORS.length];
  const activeBombCount = bombVariant === 'bomb_seismic' ? bombSeismic : bombStandard;

  const isTool = (t: ActiveToolId) => activeTool === t;
  const dispatchTouch = (action: MobileQuickAction) => {
    worldRuntime.touchInput.pendingActions.push(action);
  };

  return (
    <div className="pointer-events-none flex flex-col items-center gap-1">
      {/* Contextual sub-mode pill for Spray Paint or Bomb */}
      {!compact && activeTool === 'spray_paint' && (
        <div className="flex items-center gap-2 rounded-full border border-slate-600/80 bg-slate-950/85 px-3 py-1 text-xs text-slate-100 shadow-md backdrop-blur-md">
          <span
            className="h-3 w-3 rounded-full border border-white/50"
            style={{ backgroundColor: activeSprayColor }}
          />
          <span className="font-bold">Ký hiệu: {SPRAY_SYMBOL_GLYPH[activeSpraySymbol]}</span>
          <span className="text-slate-400">
            [{KEYBINDING_BY_ACTION.cycle_tool_variant.label}] Đổi ký hiệu · Shift+Tab Đổi màu
          </span>
        </div>
      )}

      {!compact && activeTool === 'bomb' && (
        <div className="flex items-center gap-2 rounded-full border border-slate-600/80 bg-slate-950/85 px-3 py-1 text-xs text-slate-100 shadow-md backdrop-blur-md">
          <Flame
            className={`h-3.5 w-3.5 ${
              bombVariant === 'bomb_seismic' ? 'text-sky-400' : 'text-rose-400'
            }`}
          />
          <span className="font-bold">
            {bombVariant === 'bomb_seismic'
              ? 'Bom Địa Chấn (r=3.0m · Phá Phong Ấn)'
              : 'Thuốc Nổ Thường (r=2.6m)'}
          </span>
          <span className="text-slate-400">
            [{KEYBINDING_BY_ACTION.cycle_tool_variant.label}] Đổi loại
          </span>
        </div>
      )}

      {/* Tappable Hotbar Slots strictly aligned with spec.md §1.2 */}
      <div
        className={`pointer-events-auto flex items-center rounded-xl border border-[#D4A359]/25 bg-[#0D0A08]/84 shadow-[0_14px_38px_rgba(0,0,0,0.65)] backdrop-blur-md ${
          compact
            ? 'max-w-[calc(100vw-285px)] flex-nowrap gap-1 overflow-x-auto p-1'
            : 'flex-wrap justify-center gap-1.5 p-1.5'
        }`}
      >
        <HotbarSlot
          compact={compact}
          hotkey={KEYBINDING_BY_ACTION.tool_pickaxe.label}
          label="Cuốc"
          badge={`Lv${pickaxeLevel}`}
          active={isTool('pickaxe')}
          icon={<Pickaxe className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
          onSelect={() => dispatchTouch('tool_pickaxe')}
        />
        <HotbarSlot
          compact={compact}
          hotkey={KEYBINDING_BY_ACTION.tool_trowel_brush.label}
          label={compact ? 'Chổi' : 'Bay-Chổi'}
          active={isTool('trowel_brush')}
          icon={<Paintbrush className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
          onSelect={() => dispatchTouch('tool_trowel_brush')}
        />
        <HotbarSlot
          compact={compact}
          hotkey={KEYBINDING_BY_ACTION.tool_radar.label}
          label="Radar"
          active={isTool('radar')}
          icon={<Radar className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
          onSelect={() => dispatchTouch('tool_radar')}
        />
        {!compact && (
          <HotbarSlot
            hotkey={KEYBINDING_BY_ACTION.flashlight_or_interact.label}
            label="Đèn Pin"
            badge={flashlightOn ? 'ON' : 'OFF'}
            active={flashlightOn}
            icon={<Flashlight className="h-4 w-4" />}
            onSelect={() => dispatchTouch('interact_or_flashlight')}
          />
        )}
        <HotbarSlot
          compact={compact}
          hotkey={KEYBINDING_BY_ACTION.tool_ladder.label}
          label="Thang"
          badge={String(ladder)}
          active={isTool('ladder')}
          dimmed={ladder <= 0}
          icon={<Wrench className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
          onSelect={() => dispatchTouch('tool_ladder')}
        />
        <HotbarSlot
          compact={compact}
          hotkey={KEYBINDING_BY_ACTION.tool_illuminator.label}
          label={compact ? 'Cắm' : 'Đèn Cắm'}
          badge={String(illuminator)}
          active={isTool('illuminator')}
          dimmed={illuminator <= 0}
          icon={<Sparkles className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
          onSelect={() => dispatchTouch('tool_illuminator')}
        />
        <HotbarSlot
          compact={compact}
          hotkey={KEYBINDING_BY_ACTION.tool_spray_paint.label}
          label="Sơn"
          badge={String(sprayCharges)}
          active={isTool('spray_paint')}
          dimmed={sprayCharges <= 0}
          icon={<SprayCan className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
          onSelect={() => dispatchTouch('tool_spray_paint')}
        />
        <HotbarSlot
          compact={compact}
          hotkey={KEYBINDING_BY_ACTION.tool_bomb.label}
          label={bombVariant === 'bomb_seismic' ? 'Địa Chấn' : 'Bom'}
          badge={String(activeBombCount)}
          active={isTool('bomb')}
          dimmed={activeBombCount <= 0}
          icon={<Flame className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
          onSelect={() => dispatchTouch('tool_bomb')}
        />
        <HotbarSlot
          compact={compact}
          hotkey={KEYBINDING_BY_ACTION.use_battery_pack.label}
          label="Pin"
          badge={String(batteryPack)}
          dimmed={batteryPack <= 0}
          icon={<BatteryCharging className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
          onSelect={() => dispatchTouch('use_battery_pack')}
        />
        {!compact && (
          <HotbarSlot
            hotkey={KEYBINDING_BY_ACTION.emergency_retreat.label}
            label="Về Trại"
            icon={<Home className="h-4 w-4" />}
          />
        )}
      </div>
    </div>
  );
});

const PauseOverlay = memo(function PauseOverlay({
  suppressed,
  onOpenMountainMap,
}: {
  suppressed: boolean;
  onOpenMountainMap: () => void;
}) {
  const uiMode = useGameStore((s) => s.uiMode);
  const activeModal = useGameStore((s) => s.activeModal);
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const setUiMode = useGameStore((s) => s.setUiMode);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const exitTestIsland = useGameStore((s) => s.exitTestIsland);

  const isOpen = uiMode === 'paused' && activeModal === null && !suppressed;

  const handleDismissPause = () => {
    setUiMode('exploring');
  };

  const handleResume = () => {
    soundSynth.unlockAudio();
    setUiMode('exploring');
    requestCanvasPointerLock();
  };

  const handleReturnToHub = () => {
    soundSynth.unlockAudio();
    try {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore exitPointerLock exceptions.
    }
    if (isTestIsland) {
      exitTestIsland();
    } else {
      setAppScreen('hub');
    }
  };

  const handleTeleportToCamp = () => {
    soundSynth.unlockAudio();
    const spawn = worldRuntime.spawnPoint;
    worldRuntime.playerPhysics.position = [spawn[0], spawn[1], spawn[2]];
    worldRuntime.playerPhysics.velocity = [0, 0, 0];
    worldRuntime.playerPhysics.onLadder = false;
    worldRuntime.playerPhysics.activeLadderId = null;
    worldRuntime.playerPhysics.recallHoldTime = 0;
    setUiMode('exploring');
    requestCanvasPointerLock();
  };

  return (
    <PauseSettingsModal
      open={isOpen}
      context="island"
      onClose={handleDismissPause}
      onResume={handleResume}
      onTeleportToCamp={handleTeleportToCamp}
      onOpenMountainMap={onOpenMountainMap}
      onReturnToHub={handleReturnToHub}
    />
  );
});

/**
 * T3.5a — Explorer HUD.
 * Zero bare `useGameStore()` subscriptions: every sub-panel uses atomic selectors.
 */
export function ExplorerHud() {
  const [mountainMapOpen, setMountainMapOpen] = useState(false);
  const { isTouchMobile } = useMobileLandscapeState();
  const setUiMode = useGameStore((s) => s.setUiMode);

  const handleOpenMountainMap = () => {
    try {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore pointer lock exit errors
    }
    setUiMode('modal');
    setMountainMapOpen(true);
  };

  const handleCloseMountainMap = () => {
    setMountainMapOpen(false);
    if (useGameStore.getState().activeModal === null) {
      setUiMode('exploring');
    }
  };

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-20 h-dvh w-screen overflow-hidden select-none">
        {/* Top Bar — Top-Left resources, center banners, Top-Right flush to viewport right edge */}
        <div
          className={`pointer-events-none fixed inset-x-0 top-0 flex w-full items-start justify-between gap-2 ${
            isTouchMobile ? 'safe-area-hud' : 'p-4'
          }`}
        >
          <div className="shrink-0">
            <TopResourceBar compact={isTouchMobile} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <SandboxTestBanner />
            <BufferWarningBanner />
            <RadarCompassWidget />
          </div>
          <div className="ml-auto shrink-0">
            <SiteInfoBar onOpenMountainMap={handleOpenMountainMap} />
          </div>
        </div>

        {/* Center Smart Crosshair */}
        <SmartCrosshair />

        {/* Special Chest Extracted Celebration Overlay (non-blocking) */}
        <ChestExtractedCelebration />

        {/* Right Floating Drop Toast */}
        <div
          className={`fixed flex flex-col items-end gap-2 ${
            isTouchMobile ? 'right-3 top-16' : 'right-4 top-28'
          }`}
        >
          <FloatingDropToast />
        </div>

        {/* Bottom Bar (on touch mobile, hides bulky left panel so Left Joystick sits cleanly) */}
        <div
          className={`fixed flex items-end justify-between gap-3 ${
            isTouchMobile ? 'bottom-2 left-2 right-2 justify-center' : 'bottom-4 left-4 right-4'
          }`}
        >
          {!isTouchMobile && (
            <div className="flex flex-col items-start gap-2.5">
              <RadarScopeWidget />
              <ToolVitalsPanel />
            </div>
          )}
          <div className="mx-auto">
            <HotbarPanel compact={isTouchMobile} />
          </div>
          {!isTouchMobile && <div className="hidden w-64 xl:block" aria-hidden="true" />}
        </div>
      </div>

      {/* Ergonomic Dual-Thumb Mobile Touch Controls (auto-mounts only on touch devices) */}
      <MobileTouchControls mode="island" />

      {/* Pause Overlay (top-level stacking context z-50, cleanly hidden when 3D Mountain Map opens) */}
      <PauseOverlay suppressed={mountainMapOpen} onOpenMountainMap={handleOpenMountainMap} />

      {/* 3D Topographic Wireframe Mountain Map (top-level stacking context z-[60]) */}
      <MountainWireframeMap
        open={mountainMapOpen}
        onClose={handleCloseMountainMap}
      />
    </>
  );
}
