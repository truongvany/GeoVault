import { memo, useEffect, useState } from 'react';
import {
  Backpack,
  BatteryCharging,
  BookOpen,
  Coins,
  Compass,
  Flame,
  Flashlight,
  FlaskConical,
  Home,
  LayoutGrid,
  PackagePlus,
  Paintbrush,
  Pickaxe,
  Radar,
  RotateCcw,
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
  KEYBINDINGS,
  SPRAY_COLORS,
  SPRAY_SYMBOLS,
} from '../data/equipment';
import { STRATA } from '../data/strata';
import { soundSynth } from '../audio/soundSynth';
import { useGameStore, type UpgradeSlot } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';
import type { ActiveToolId, EquipmentLevel, SpraySymbol } from '../types/game';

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

const TopResourceBar = memo(function TopResourceBar() {
  const rf = useGameStore((s) => s.rf);
  const kp = useGameStore((s) => s.kp);
  const chestCount = useGameStore((s) => s.chestBag.length);
  const backpackLevel = useGameStore((s) => s.equipment.backpackLevel);
  const museumCount = useGameStore((s) => Object.keys(s.museum).length);

  const maxSlots = getBackpackTier(backpackLevel).chestSlots;
  const bagFull = chestCount >= maxSlots;

  return (
    <div className="pointer-events-none flex flex-col gap-1.5 rounded-xl border border-amber-500/25 bg-slate-950/75 px-3.5 py-2.5 text-slate-100 shadow-lg backdrop-blur-md">
      <div className="flex items-center gap-4 text-sm font-semibold">
        <span className="flex items-center gap-1.5 text-amber-300">
          <Coins className="h-4 w-4 text-amber-400" />
          {rf.toLocaleString('vi-VN')} <span className="text-xs text-amber-200/80">RF</span>
        </span>
        <span className="flex items-center gap-1.5 text-sky-300">
          <BookOpen className="h-4 w-4 text-sky-400" />
          {kp.toLocaleString('vi-VN')} <span className="text-xs text-sky-200/80">KP</span>
        </span>
        <span className="flex items-center gap-1 text-xs text-emerald-300">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          {museumCount}/24
        </span>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <Backpack className={`h-3.5 w-3.5 ${bagFull ? 'text-amber-400' : 'text-slate-300'}`} />
        <span className={bagFull ? 'font-semibold text-amber-300' : 'text-slate-300'}>
          Rương: {chestCount}/{maxSlots}
        </span>
        <div className="flex items-center gap-1">
          {Array.from({ length: maxSlots }).map((_, idx) => (
            <span
              key={idx}
              className={`h-2 w-2 rounded-full ${
                idx < chestCount
                  ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                  : 'bg-slate-600'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
});

const SiteInfoBar = memo(function SiteInfoBar() {
  const currentChapter = useGameStore((s) => s.currentChapter);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const toggleSoundMuted = useGameStore((s) => s.toggleSoundMuted);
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

  const handleToggleMute = () => {
    soundSynth.unlockAudio();
    const nextMuted = !soundMuted;
    toggleSoundMuted();
    soundSynth.setMuted(nextMuted);
  };

  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-700/60 bg-slate-950/75 px-3.5 py-2 text-right text-slate-100 shadow-lg backdrop-blur-md">
      <div className="pointer-events-none">
        <div className="text-xs font-semibold text-amber-200">{chapter.shortNameVi}</div>
        <div className="text-[11px] text-slate-300">
          {depthM <= 1 ? 'Trại Căn Cứ (Bề mặt)' : `Độ sâu: -${depthM}m`}
        </div>
      </div>
      <button
        type="button"
        onClick={() => openModal('coop_lobby')}
        title="Mở Phòng Co-op 2–4 Người & Cloud Save"
        className={`pointer-events-auto flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
          coopStatus === 'connected'
            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
            : 'border-sky-400/40 bg-slate-800/90 text-sky-200 hover:border-sky-400 hover:text-sky-100'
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
        title={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        aria-label={soundMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600/80 bg-slate-800/90 text-slate-200 transition hover:border-amber-400/70 hover:text-amber-300"
      >
        {soundMuted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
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
  const activeBars = nearest ? Math.max(1, Math.ceil(nearest.normalizedProximity * 5)) : 0;
  const tierInfo = nearest?.tier ? CHEST_TIER_DROP_TABLES[nearest.tier] : null;

  return (
    <div className="pointer-events-none flex items-center gap-3 rounded-xl border border-cyan-500/35 bg-slate-950/75 px-3.5 py-1.5 text-xs text-cyan-100 shadow-lg backdrop-blur-md">
      <Radar className="h-4 w-4 text-cyan-400" />
      {nearest ? (
        <>
          <div className="flex items-end gap-0.5" aria-label="Cường độ tín hiệu Radar">
            {[1, 2, 3, 4, 5].map((bar) => (
              <span
                key={bar}
                style={{ height: `${6 + bar * 2.5}px` }}
                className={`w-1 rounded-sm ${
                  bar <= activeBars ? 'bg-cyan-400' : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
          {nearest.relativeAngleRad !== null && (
            <span className="flex items-center gap-1 font-semibold text-cyan-200">
              <Compass
                className="h-4 w-4 text-amber-300"
                style={{ transform: `rotate(${(nearest.relativeAngleRad * 180) / Math.PI}deg)` }}
              />
              {nearest.verticalHint === 'above'
                ? '↑ Trên'
                : nearest.verticalHint === 'below'
                  ? '↓ Dưới'
                  : '• Ngang'}
            </span>
          )}
          {nearest.distanceM !== null && (
            <span className="font-mono font-bold text-white">{nearest.distanceM.toFixed(1)}m</span>
          )}
          {tierInfo && (
            <span
              className="rounded px-1.5 py-0.5 text-[11px] font-bold text-slate-950"
              style={{ backgroundColor: tierInfo.radarColor }}
            >
              {tierInfo.nameVi}
            </span>
          )}
          {nearest.isHinted && (
            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300">
              Gợi ý Tư Liệu
            </span>
          )}
          <span className="text-[11px] text-slate-400">
            ({lastRadarScan.pings.length} tín hiệu · Lv.{radarLevel})
          </span>
        </>
      ) : (
        <span className="text-slate-400">
          Radar Lv.{radarLevel} ({lastRadarScan.scanRadiusM}m): Không có Rương trong tầm quét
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

          {target.kind === 'stratum' && stratumDef && (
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

interface RadarScopeBlip {
  id: string;
  svgX: number;
  svgY: number;
  color: string;
  isHinted: boolean;
  isNearest: boolean;
  verticalHint: 'above' | 'level' | 'below' | null;
}

const RADAR_SCOPE_RECENT_MS = 4000;
const RADAR_SCOPE_CENTER = 68;
const RADAR_SCOPE_RADIUS = 56;

const RadarScopeWidget = memo(function RadarScopeWidget() {
  const activeTool = useGameStore((s) => s.activeTool);
  const lastRadarScan = useGameStore((s) => s.lastRadarScan);
  const radarLevel = useGameStore((s) => s.equipment.radarLevel);

  const [recentVisible, setRecentVisible] = useState(false);
  const [scopeState, setScopeState] = useState<{
    blips: RadarScopeBlip[];
    nearestDistM: number | null;
    sweepDeg: number;
  }>({ blips: [], nearestDistM: null, sweepDeg: 0 });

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

  useEffect(() => {
    if (!isVisible) return;

    const updateBlips = () => {
      const scan = useGameStore.getState().lastRadarScan;
      const scanRadiusM = scan?.scanRadiusM ?? getRadarTier(radarLevel).scanRadiusM;
      const phys = worldRuntime.playerPhysics;
      const px = phys.position[0];
      const pz = phys.position[2];
      const sinYaw = Math.sin(phys.yaw);
      const cosYaw = Math.cos(phys.yaw);
      const fwdX = -sinYaw;
      const fwdZ = -cosYaw;
      const rightX = cosYaw;
      const rightZ = -sinYaw;

      const pings = scan?.pings ?? [];
      const chests = worldRuntime.buriedChests;
      const blips: RadarScopeBlip[] = [];
      let nearestDistM: number | null = null;

      for (let i = 0; i < pings.length; i++) {
        const ping = pings[i];
        const chest = chests.find((c) => c.id === ping.chestId && !c.extracted);
        const pos = ping.worldPosition ?? chest?.position ?? null;
        if (!pos) continue;

        const dx = pos[0] - px;
        const dy = pos[1] - phys.position[1];
        const dz = pos[2] - pz;
        const dist3d = Math.hypot(dx, dy, dz);
        if (nearestDistM === null || dist3d < nearestDistM) {
          nearestDistM = dist3d;
        }

        const fwdDot = dx * fwdX + dz * fwdZ;
        const rightDot = dx * rightX + dz * rightZ;

        let nx = rightDot / Math.max(1, scanRadiusM);
        let ny = fwdDot / Math.max(1, scanRadiusM);
        const normLen = Math.hypot(nx, ny);
        if (normLen > 0.92) {
          nx = (nx / normLen) * 0.92;
          ny = (ny / normLen) * 0.92;
        }

        const color = ping.isHinted
          ? '#FACC15'
          : ping.tier
            ? CHEST_TIER_DROP_TABLES[ping.tier].radarColor
            : '#22D3EE';

        blips.push({
          id: ping.chestId,
          svgX: RADAR_SCOPE_CENTER + nx * RADAR_SCOPE_RADIUS,
          svgY: RADAR_SCOPE_CENTER - ny * RADAR_SCOPE_RADIUS,
          color,
          isHinted: ping.isHinted,
          isNearest: i === 0,
          verticalHint: ping.verticalHint,
        });
      }

      const sweepDeg = ((performance.now() * 0.16) % 360);
      setScopeState({ blips, nearestDistM, sweepDeg });
    };

    updateBlips();
    const id = window.setInterval(updateBlips, 80);
    return () => window.clearInterval(id);
  }, [isVisible, radarLevel]);

  if (!isVisible) return null;

  const scanRadiusM = lastRadarScan?.scanRadiusM ?? getRadarTier(radarLevel).scanRadiusM;

  return (
    <div className="pointer-events-none flex flex-col items-center gap-1.5 rounded-2xl border border-cyan-400/45 bg-slate-950/82 p-2.5 shadow-[0_0_24px_rgba(34,211,238,0.22)] backdrop-blur-md">
      <div className="flex w-full items-center justify-between px-1 text-[10px] font-bold tracking-wide text-cyan-200">
        <span className="flex items-center gap-1">
          <Radar className="h-3 w-3 text-cyan-400" />
          GPR 360° Lv.{radarLevel}
        </span>
        <span className="font-mono text-cyan-300">{scanRadiusM}m</span>
      </div>

      <div className="relative h-[136px] w-[136px]">
        {/* Rotating radar sweep beam */}
        <div
          className="absolute inset-2 rounded-full opacity-55"
          style={{
            transform: `rotate(${scopeState.sweepDeg}deg)`,
            background:
              'conic-gradient(from 0deg, rgba(34,211,238,0.42) 0deg, rgba(34,211,238,0.06) 52deg, transparent 78deg, transparent 360deg)',
          }}
        />

        <svg viewBox="0 0 136 136" className="relative h-full w-full" aria-label="Bản đồ Radar 360 độ">
          {/* Outer bezel & background */}
          <circle
            cx={RADAR_SCOPE_CENTER}
            cy={RADAR_SCOPE_CENTER}
            r={RADAR_SCOPE_RADIUS}
            fill="rgba(6, 20, 32, 0.72)"
            stroke="rgba(34, 211, 238, 0.55)"
            strokeWidth="1.5"
          />
          {/* Concentric range rings */}
          <circle
            cx={RADAR_SCOPE_CENTER}
            cy={RADAR_SCOPE_CENTER}
            r={RADAR_SCOPE_RADIUS * 0.66}
            fill="none"
            stroke="rgba(34, 211, 238, 0.24)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle
            cx={RADAR_SCOPE_CENTER}
            cy={RADAR_SCOPE_CENTER}
            r={RADAR_SCOPE_RADIUS * 0.33}
            fill="none"
            stroke="rgba(34, 211, 238, 0.24)"
            strokeWidth="1"
            strokeDasharray="2 3"
          />
          {/* Crosshair axes */}
          <line
            x1={RADAR_SCOPE_CENTER}
            y1={RADAR_SCOPE_CENTER - RADAR_SCOPE_RADIUS}
            x2={RADAR_SCOPE_CENTER}
            y2={RADAR_SCOPE_CENTER + RADAR_SCOPE_RADIUS}
            stroke="rgba(34, 211, 238, 0.18)"
            strokeWidth="1"
          />
          <line
            x1={RADAR_SCOPE_CENTER - RADAR_SCOPE_RADIUS}
            y1={RADAR_SCOPE_CENTER}
            x2={RADAR_SCOPE_CENTER + RADAR_SCOPE_RADIUS}
            y2={RADAR_SCOPE_CENTER}
            stroke="rgba(34, 211, 238, 0.18)"
            strokeWidth="1"
          />
          {/* Forward heading cone */}
          <path
            d={`M ${RADAR_SCOPE_CENTER} ${RADAR_SCOPE_CENTER} L ${RADAR_SCOPE_CENTER - 16} ${RADAR_SCOPE_CENTER - RADAR_SCOPE_RADIUS + 4} A ${RADAR_SCOPE_RADIUS} ${RADAR_SCOPE_RADIUS} 0 0 1 ${RADAR_SCOPE_CENTER + 16} ${RADAR_SCOPE_CENTER - RADAR_SCOPE_RADIUS + 4} Z`}
            fill="rgba(56, 189, 248, 0.09)"
          />
          {/* Forward tick at 12 o'clock */}
          <polygon
            points={`${RADAR_SCOPE_CENTER},8 ${RADAR_SCOPE_CENTER - 4},14 ${RADAR_SCOPE_CENTER + 4},14`}
            fill="#38BDF8"
          />

          {/* Detected chest blips rotated by player yaw */}
          {scopeState.blips.map((blip) => (
            <g key={blip.id}>
              {(blip.isHinted || blip.isNearest) && (
                <circle
                  cx={blip.svgX}
                  cy={blip.svgY}
                  r={blip.isHinted ? 8.5 : 6.5}
                  fill="none"
                  stroke={blip.color}
                  strokeWidth={blip.isHinted ? 1.8 : 1.1}
                  opacity={0.78}
                  className={blip.isHinted ? 'animate-pulse' : undefined}
                />
              )}
              <circle
                cx={blip.svgX}
                cy={blip.svgY}
                r={blip.isHinted ? 4.4 : blip.isNearest ? 4.0 : 3.2}
                fill={blip.color}
                stroke="#020617"
                strokeWidth="1"
              />
            </g>
          ))}

          {/* Player center marker */}
          <circle cx={RADAR_SCOPE_CENTER} cy={RADAR_SCOPE_CENTER} r="3" fill="#F8FAFC" />
        </svg>
      </div>

      {/* Nearest distance readout */}
      <div className="flex w-full items-center justify-between px-1 text-[11px]">
        <span className="text-slate-400">
          {scopeState.blips.length > 0 ? `${scopeState.blips.length} mục tiêu` : 'Đang quét...'}
        </span>
        <span className="font-mono font-bold text-cyan-200">
          {scopeState.nearestDistM !== null ? `${scopeState.nearestDistM.toFixed(1)}m` : '--'}
        </span>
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
    <div className="pointer-events-none flex w-64 flex-col gap-2 rounded-xl border border-slate-700/60 bg-slate-950/75 px-3.5 py-2.5 text-xs text-slate-100 shadow-lg backdrop-blur-md">
      {/* Pickaxe Durability */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold text-slate-200">
            <Pickaxe className="h-3.5 w-3.5 text-amber-400" />
            Cuốc Lv.{pickaxeLevel}
          </span>
          <span
            className={`font-mono font-bold ${
              isBroken
                ? 'animate-pulse text-rose-400'
                : isDurLow
                  ? 'text-amber-300'
                  : 'text-slate-200'
            }`}
          >
            {Math.ceil(pickaxeDurability)}/{pickaxeTier.maxDurability} ({durPct}%)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-all duration-150 ${
              isBroken
                ? 'bg-rose-500'
                : isDurLow
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
            }`}
            style={{ width: `${Math.max(0, Math.min(100, durPct))}%` }}
          />
        </div>
      </div>

      {/* Flashlight Battery */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold text-slate-200">
            <Flashlight
              className={`h-3.5 w-3.5 ${flashlightOn ? 'text-yellow-300' : 'text-slate-500'}`}
            />
            Đèn Pin {flashlightOn ? '(BẬT)' : '(TẮT)'}
          </span>
          <span
            className={`font-mono font-bold ${
              isBatLow ? 'animate-pulse text-amber-300' : 'text-slate-200'
            }`}
          >
            {batPct}%
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-all duration-150 ${
              batPct <= 0
                ? 'bg-rose-500'
                : isBatLow
                  ? 'bg-amber-400'
                  : 'bg-sky-400'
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
  icon: React.ReactNode;
}

function HotbarSlot({ hotkey, label, active, badge, dimmed, icon }: HotbarSlotProps) {
  return (
    <div
      className={`relative flex min-w-[60px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-[11px] transition ${
        active
          ? 'border-amber-400 bg-amber-500/20 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
          : dimmed
            ? 'border-slate-800 bg-slate-950/60 text-slate-500'
            : 'border-slate-700/70 bg-slate-950/75 text-slate-200'
      }`}
    >
      <span className="absolute left-1 top-0.5 font-mono text-[10px] font-bold text-amber-300">
        {hotkey}
      </span>
      {badge !== undefined && (
        <span className="absolute right-1 top-0.5 rounded bg-slate-800/95 px-1 font-mono text-[10px] font-semibold text-slate-200">
          {badge}
        </span>
      )}
      <div className="mt-2">{icon}</div>
      <span className="mt-0.5 truncate font-medium">{label}</span>
    </div>
  );
}

const HotbarPanel = memo(function HotbarPanel() {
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

  return (
    <div className="pointer-events-none flex flex-col items-center gap-1.5">
      {/* Contextual sub-mode pill for Spray Paint or Bomb */}
      {activeTool === 'spray_paint' && (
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

      {activeTool === 'bomb' && (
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

      {/* 10 Hotbar Slots strictly aligned with spec.md §1.2 */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-slate-700/60 bg-slate-950/70 p-1.5 shadow-xl backdrop-blur-md">
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.tool_pickaxe.label}
          label="Cuốc"
          badge={`Lv${pickaxeLevel}`}
          active={isTool('pickaxe')}
          icon={<Pickaxe className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.tool_trowel_brush.label}
          label="Bay-Chổi"
          active={isTool('trowel_brush')}
          icon={<Paintbrush className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.tool_radar.label}
          label="Radar"
          active={isTool('radar')}
          icon={<Radar className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.flashlight_or_interact.label}
          label="Đèn Pin"
          badge={flashlightOn ? 'ON' : 'OFF'}
          active={flashlightOn}
          icon={<Flashlight className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.tool_ladder.label}
          label="Thang"
          badge={String(ladder)}
          active={isTool('ladder')}
          dimmed={ladder <= 0}
          icon={<Wrench className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.tool_illuminator.label}
          label="Đèn Cắm"
          badge={String(illuminator)}
          active={isTool('illuminator')}
          dimmed={illuminator <= 0}
          icon={<Sparkles className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.tool_spray_paint.label}
          label="Sơn"
          badge={String(sprayCharges)}
          active={isTool('spray_paint')}
          dimmed={sprayCharges <= 0}
          icon={<SprayCan className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.tool_bomb.label}
          label={bombVariant === 'bomb_seismic' ? 'Địa Chấn' : 'Bom'}
          badge={String(activeBombCount)}
          active={isTool('bomb')}
          dimmed={activeBombCount <= 0}
          icon={<Flame className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.use_battery_pack.label}
          label="Pin"
          badge={String(batteryPack)}
          dimmed={batteryPack <= 0}
          icon={<BatteryCharging className="h-4 w-4" />}
        />
        <HotbarSlot
          hotkey={KEYBINDING_BY_ACTION.emergency_retreat.label}
          label="Về Trại"
          icon={<Home className="h-4 w-4" />}
        />
      </div>
    </div>
  );
});

const SANDBOX_LEVELS: readonly EquipmentLevel[] = [1, 2, 3, 4, 5];

const PauseOverlay = memo(function PauseOverlay() {
  const uiMode = useGameStore((s) => s.uiMode);
  const activeModal = useGameStore((s) => s.activeModal);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const pickaxeLevel = useGameStore((s) => s.equipment.pickaxeLevel);
  const radarLevel = useGameStore((s) => s.equipment.radarLevel);
  const flashlightLevel = useGameStore((s) => s.equipment.flashlightLevel);
  const trowelLevel = useGameStore((s) => s.equipment.trowelLevel);
  const toggleSoundMuted = useGameStore((s) => s.toggleSoundMuted);
  const setUiMode = useGameStore((s) => s.setUiMode);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const setSandboxEquipmentLevel = useGameStore((s) => s.setSandboxEquipmentLevel);
  const refillSandboxSupplies = useGameStore((s) => s.refillSandboxSupplies);
  const resetTestIsland = useGameStore((s) => s.resetTestIsland);
  const exitTestIsland = useGameStore((s) => s.exitTestIsland);

  if (uiMode !== 'paused' || activeModal !== null) return null;

  const handleResume = () => {
    soundSynth.unlockAudio();
    requestCanvasPointerLock();
    setUiMode('exploring');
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

  const sandboxSlots: Array<{ slot: UpgradeSlot; label: string; current: EquipmentLevel }> = [
    { slot: 'pickaxe', label: 'Cuốc', current: pickaxeLevel },
    { slot: 'radar', label: 'Radar', current: radarLevel },
    { slot: 'flashlight', label: 'Đèn Pin', current: flashlightLevel },
    { slot: 'trowel', label: 'Bay-Chổi', current: trowelLevel },
  ];

  const handleTeleportToCamp = () => {
    soundSynth.unlockAudio();
    const spawn = worldRuntime.spawnPoint;
    worldRuntime.playerPhysics.position = [spawn[0], spawn[1], spawn[2]];
    worldRuntime.playerPhysics.velocity = [0, 0, 0];
    worldRuntime.playerPhysics.onLadder = false;
    worldRuntime.playerPhysics.activeLadderId = null;
    worldRuntime.playerPhysics.recallHoldTime = 0;
    requestCanvasPointerLock();
    setUiMode('exploring');
  };

  const handleToggleMute = () => {
    soundSynth.unlockAudio();
    const nextMuted = !soundMuted;
    toggleSoundMuted();
    soundSynth.setMuted(nextMuted);
  };

  const hotbarKeys = KEYBINDINGS.filter((k) => k.hotbarSlot);

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl border border-amber-500/35 bg-slate-900/95 p-6 text-slate-100 shadow-2xl">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold tracking-wide text-amber-300">
            {isTestIsland ? 'ĐẢO TEST — BẢNG ĐIỀU KHIỂN' : 'GEOVAULT — TẠM DỪNG'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Bấm &ldquo;Tiếp tục khai quật&rdquo; để khóa chuột FPS và xuống địa đạo.
          </p>
        </div>

        {/* Sandbox Test Control Panel */}
        {isTestIsland && (
          <div className="space-y-3 rounded-xl border border-cyan-400/40 bg-cyan-950/25 p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-cyan-300 uppercase">
                <FlaskConical className="h-3.5 w-3.5" />
                Bảng Điều Khiển Đảo Test
              </span>
              <span className="text-[10px] font-semibold text-cyan-200/80">
                Không ảnh hưởng lưu thật
              </span>
            </div>

            <div className="space-y-2">
              {sandboxSlots.map((row) => (
                <div key={row.slot} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-200">{row.label}</span>
                  <div className="flex items-center gap-1">
                    {SANDBOX_LEVELS.map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => setSandboxEquipmentLevel(row.slot, lv)}
                        className={`rounded-md px-2 py-1 font-mono text-[11px] font-bold transition ${
                          row.current === lv
                            ? 'bg-cyan-400 text-slate-950 shadow'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        Lv.{lv}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => refillSandboxSupplies()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-2 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                Nạp Đầy Bom &amp; Vật Tư (+20)
              </button>
              <button
                type="button"
                onClick={() => resetTestIsland()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-2 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset 4 Hang &amp; 4 Kho Báu
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleResume}
            className="w-full rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-300"
          >
            Tiếp tục khai quật
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleTeleportToCamp}
              className="flex items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-950/60 px-3 py-2.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-900/70"
            >
              <Home className="h-4 w-4" />
              {isTestIsland ? 'Về Quảng Trường Test' : 'Về Trại ngay'}
            </button>
            <button
              type="button"
              onClick={handleReturnToHub}
              className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/45 bg-amber-950/55 px-3 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-900/65"
            >
              <LayoutGrid className="h-4 w-4" />
              {isTestIsland ? 'Thoát Đảo Test về Sảnh Chính' : 'Về Sảnh Chính'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-400/60"
          >
            {soundMuted ? (
              <>
                <VolumeX className="h-4 w-4 text-rose-400" />
                Âm thanh: Đang tắt
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-emerald-400" />
                Âm thanh: Đang bật
              </>
            )}
          </button>
        </div>

        {/* Quick Keybinding Cheat-Sheet sourced directly from KEYBINDINGS (spec.md §1.2) */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300/90">
            Phím điều khiển nhanh
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-300">
            <div className="flex items-center justify-between">
              <span>Di chuyển / Nhảy</span>
              <span className="font-mono font-semibold text-amber-200">WASD · Space</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Dùng công cụ</span>
              <span className="font-mono font-semibold text-amber-200">Chuột Trái</span>
            </div>
            {hotbarKeys.map((kb) => (
              <div key={kb.action} className="flex items-center justify-between gap-2">
                <span className="truncate">{kb.descriptionVi}</span>
                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                  {kb.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

/**
 * T3.5a — Explorer HUD.
 * Zero bare `useGameStore()` subscriptions: every sub-panel uses atomic selectors.
 */
export function ExplorerHud() {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Top Bar */}
      <div className="flex items-start justify-between p-4">
        <TopResourceBar />
        <div className="flex flex-col items-center gap-2">
          <SandboxTestBanner />
          <BufferWarningBanner />
          <RadarCompassWidget />
        </div>
        <SiteInfoBar />
      </div>

      {/* Center Smart Crosshair */}
      <SmartCrosshair />

      {/* Right Floating Drop Toast */}
      <div className="fixed right-4 top-28 flex flex-col items-end gap-2">
        <FloatingDropToast />
      </div>

      {/* Bottom Bar */}
      <div className="fixed bottom-4 left-4 right-4 flex items-end justify-between gap-4">
        <div className="flex flex-col items-start gap-2.5">
          <RadarScopeWidget />
          <ToolVitalsPanel />
        </div>
        <div className="mx-auto">
          <HotbarPanel />
        </div>
        <div className="hidden w-64 xl:block" aria-hidden="true" />
      </div>

      {/* Pause Overlay (Pointer Lock Resume) */}
      <PauseOverlay />
    </div>
  );
}
