/**
 * M19 — MainHubScreen.tsx
 * AAA Full-Screen 3D Game Lobby + 4-Corner Chamfered Heritage RPG HUD
 * (inspired by Honkai: Star Rail, Genshin Impact, Destiny 2 & Valorant).
 * - On `hubSection === 'home'`: Full-screen live 3D Relic Sanctuary (`HubShowcase3D`, lazy-loaded)
 *   floating over the 3-Chapter living `HeritageBackdrop` with 4-corner perimeter HUD zones &
 *   vertical left portal rail, leaving the center 100% open for 360° drag-orbiting the 3D Relic!
 * - On sub-sections (`islands`, `warehouse`, `museum`): Unmounts 3D lobby canvas (zero dual WebGL)
 *   and presents the clean 64px top navigation bar over the living `HeritageBackdrop`.
 */

import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AudioWaveform,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  FlaskConical,
  Footprints,
  Hammer,
  Landmark,
  Lock,
  LogOut,
  MapPin,
  Move3d,
  PackageOpen,
  Pause,
  Pickaxe,
  RefreshCw,
  ScrollText,
  Settings,
  Sparkles,
  Users,
  Volume2,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { soundSynth } from '../audio/soundSynth';
import { storyNarrator, type NarrationState } from '../audio/storyNarrator';
import { ARTIFACTS, ARTIFACTS_BY_ID } from '../data/artifacts';
import { CHAPTERS, getChapter } from '../data/chapters';
import { getPickaxeTier } from '../data/equipment';
import { getArtifactStory } from '../data/historicalStories';
import { useAuthStore } from '../store/authStore';
import { useGameStore, type HubSection } from '../store/useGameStore';
import type { ChapterId } from '../types/game';
import { requestGameLandscape } from '../utils/mobileOrientation';
import { StoryReaderModal } from './components/ArtifactStoryReader';
import { ExpeditionSummaryModal } from './components/ExpeditionSummaryModal';
import { GeoVaultLogo } from './components/GeoVaultLogo';
import { HeritageBackdrop } from './components/HeritageBackdrop';
import {
  EASE_OUT_CUBIC,
  SWAP_SPRING,
  TAB_SPRING,
  VoiceWaveBars,
} from './components/HubMotionGraphics';
import { PauseSettingsModal, type PauseSettingsTab } from './components/PauseSettingsModal';
import { IslandSelectView } from './IslandSelectView';
import { MuseumGalleryView } from './MuseumGalleryView';
import { WarehouseView } from './WarehouseView';

const HubShowcase3D = lazy(() =>
  import('../scene/HubShowcase3D').then((m) => ({ default: m.HubShowcase3D })),
);
const LoreDeskModal = lazy(() =>
  import('./LoreDeskModal').then((m) => ({ default: m.LoreDeskModal })),
);

const RARITY_ORDER = { legendary: 4, epic: 3, rare: 2, common: 1 } as const;

const CHAPTER_HERO_SHOWCASE: readonly { chapterId: ChapterId; artifactId: string }[] = [
  { chapterId: 'dong_son', artifactId: 'ds_ngoc_lu_drum' },
  { chapterId: 'cham_pa', artifactId: 'cp_golden_crown' },
  { chapterId: 'imperial_citadel', artifactId: 'ic_imperial_gold_seal' },
];

const CHAPTER_CORNER_AURA: Record<ChapterId, string> = {
  dong_son: 'rgba(212, 163, 89, 0.20)',
  cham_pa: 'rgba(234, 126, 62, 0.22)',
  imperial_citadel: 'rgba(45, 212, 191, 0.18)',
};

const CHAPTER_ROMAN: Record<ChapterId, string> = {
  dong_son: 'I',
  cham_pa: 'II',
  imperial_citadel: 'III',
};

interface VerticalPortalItemProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  badge?: string;
  badgeTone?: 'neutral' | 'amber' | 'jade' | 'warn';
  jade?: boolean;
  onClick: () => void;
}

function VerticalPortalItem({
  icon,
  title,
  subtitle,
  badge,
  badgeTone = 'neutral',
  jade = false,
  onClick,
}: VerticalPortalItemProps) {
  const badgeCls =
    badgeTone === 'amber'
      ? 'bg-[#F59E0B] text-[#0A0806] font-bold'
      : badgeTone === 'warn'
        ? 'border border-rose-400/45 bg-rose-500/18 text-rose-200 font-semibold'
        : badgeTone === 'jade'
          ? 'border border-[#2DD4BF]/40 bg-[#112A26] text-[#99F6E4] font-semibold'
          : 'border border-[#E5D5C0]/15 bg-[#1B1611] text-[#C8B9A6] font-medium';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rpg-rail-btn btn-press group flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left ${
        jade ? 'rpg-rail-btn-jade' : ''
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
            jade
              ? 'border-[#2DD4BF]/35 bg-[#0F2420]/90 text-[#5EEAD4]'
              : 'border-[#D4A359]/30 bg-[#1B140D]/90 text-[#E5B567]'
          }`}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold text-[#FEF6E4] transition-colors group-hover:text-[#FDE68A]">
            {title}
          </div>
          <div className="truncate text-[11px] text-[#9E9080]">{subtitle}</div>
        </div>
      </div>

      {badge && (
        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${badgeCls}`}>
          {badge}
        </span>
      )}
    </button>
  );
}

/** Decorative Engraved 4-Corner Filigree Frame + Ambient Chapter Corner Glows */
function CornerFiligreeOverlay({ chapterId }: { chapterId: ChapterId }) {
  const aura = CHAPTER_CORNER_AURA[chapterId];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[8] overflow-hidden">
      {/* Subtle 4-corner ambient luminescence */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(280px circle at 0% 0%, ${aura}, transparent 72%), radial-gradient(280px circle at 100% 0%, ${aura}, transparent 72%), radial-gradient(300px circle at 0% 100%, ${aura}, transparent 72%), radial-gradient(340px circle at 100% 100%, ${aura}, transparent 72%)`,
        }}
      />
      {/* 4 Engraved Metallic L-Corner Brackets */}
      <span className="absolute top-3 left-3 h-5 w-5 border-t-[1.5px] border-l-[1.5px] border-[#D4A359]/55" />
      <span className="absolute top-3 right-3 h-5 w-5 border-t-[1.5px] border-r-[1.5px] border-[#D4A359]/55" />
      <span className="absolute bottom-3 left-3 h-5 w-5 border-b-[1.5px] border-l-[1.5px] border-[#D4A359]/55" />
      <span className="absolute right-3 bottom-3 h-5 w-5 border-r-[1.5px] border-b-[1.5px] border-[#D4A359]/55" />
    </div>
  );
}

export function MainHubScreen() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const hubSection = useGameStore((s) => s.hubSection);
  const setHubSection = useGameStore((s) => s.setHubSection);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const selectChapter = useGameStore((s) => s.selectChapter);
  const generateNewSiteSeed = useGameStore((s) => s.generateNewSiteSeed);
  const enterTestIsland = useGameStore((s) => s.enterTestIsland);
  const getPickaxeRepairCost = useGameStore((s) => s.getPickaxeRepairCost);
  const repairPickaxe = useGameStore((s) => s.repairPickaxe);
  const openModal = useGameStore((s) => s.openModal);

  const displayName = useGameStore((s) => s.displayName);
  const rf = useGameStore((s) => s.rf);
  const kp = useGameStore((s) => s.kp);
  const museum = useGameStore((s) => s.museum);
  const readStoryIds = useGameStore((s) => s.readStoryIds);
  const chestBag = useGameStore((s) => s.chestBag);
  const unlockedChapters = useGameStore((s) => s.unlockedChapters);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const currentSiteSeed = useGameStore((s) => s.currentSiteSeed);
  const equipment = useGameStore((s) => s.equipment);
  const consumables = useGameStore((s) => s.consumables);
  const coopStatus = useGameStore((s) => s.coop.status);
  const coopRoomCode = useGameStore((s) => s.coop.roomCode);
  const activeModal = useGameStore((s) => s.activeModal);
  const hasExpeditionSummary = useGameStore((s) => s.lastExpeditionSummary !== null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [storyModalArtifactId, setStoryModalArtifactId] = useState<string | null>(null);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightDir, setSpotlightDir] = useState<1 | -1>(1);
  const [seedSpinCount, setSeedSpinCount] = useState(0);
  const [hubToast, setHubToast] = useState<{ text: string; tone: 'gold' | 'jade' } | null>(null);
  const [narration, setNarration] = useState<NarrationState>(() => storyNarrator.getState());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<PauseSettingsTab>('audio');

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [hubSection]);

  useEffect(() => {
    const unsub = storyNarrator.subscribe(setNarration);
    return () => {
      unsub();
      if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync the 3D Hero Masterpiece whenever the user switches active Chapter in top-left
  useEffect(() => {
    const idx = CHAPTER_HERO_SHOWCASE.findIndex((item) => item.chapterId === currentChapter);
    setSpotlightIndex(idx >= 0 ? idx : 0);
  }, [currentChapter]);

  const showToast = useCallback((text: string, tone: 'gold' | 'jade' = 'gold') => {
    setHubToast({ text, tone });
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setHubToast(null), 3200);
  }, []);

  const discoveredList = useMemo(
    () =>
      ARTIFACTS.filter((a) => Boolean(museum[a.id])).sort((a, b) => {
        const sameChapterA = a.chapterId === currentChapter ? 1 : 0;
        const sameChapterB = b.chapterId === currentChapter ? 1 : 0;
        if (sameChapterB !== sameChapterA) return sameChapterB - sameChapterA;
        return RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
      }),
    [museum, currentChapter],
  );

  // Exclusively showcase the 3 dedicated Ultra-Detailed Hero Masterpieces (1 per Chapter: 1/3, 2/3, 3/3)
  const spotlightPool = CHAPTER_HERO_SHOWCASE;

  const safeSpotlightIndex =
    spotlightPool.length > 0
      ? ((spotlightIndex % spotlightPool.length) + spotlightPool.length) % spotlightPool.length
      : 0;
  const featuredShowcase = spotlightPool[safeSpotlightIndex] ?? CHAPTER_HERO_SHOWCASE[0];
  const featuredChapterId = featuredShowcase.chapterId;
  const featuredArtifactId = featuredShowcase.artifactId;
  const featuredArtifact = ARTIFACTS_BY_ID[featuredArtifactId] ?? ARTIFACTS[0];
  const featuredStory = getArtifactStory(featuredArtifact.id);
  const featuredEntry = museum[featuredArtifact.id];
  const featuredOwned = Boolean(featuredEntry);
  const featuredRead = readStoryIds.includes(featuredArtifact.id);

  const discoveredCount = discoveredList.length;
  const gradeSCount = discoveredList.filter((a) => museum[a.id]?.bestGrade === 'S').length;
  const activeChapter = getChapter(currentChapter);
  const pickaxeTier = getPickaxeTier(equipment.pickaxeLevel);
  const pickaxeDurPct = Math.round((equipment.pickaxeDurability / pickaxeTier.maxDurability) * 100);
  const repairCostRf = getPickaxeRepairCost();
  const canQuickRepair = pickaxeDurPct < 100 && repairCostRf > 0 && rf >= repairCostRf;
  const pickaxeNeedsRepair = pickaxeDurPct <= 45;
  const explorerName = user?.displayName || displayName || 'Nhà Khảo Cổ';
  const totalSupplies = Object.values(consumables).reduce((sum, count) => sum + count, 0);
  const activeDepthM = activeChapter.depthConfig.surfaceY - activeChapter.depthConfig.bedrockMaxY;

  const spotlightAudioKey = `hub_spotlight:${featuredArtifact.id}`;
  const isSpotlightSpeaking =
    narration.activeKey === spotlightAudioKey && narration.status === 'speaking';
  const isSpotlightPaused =
    narration.activeKey === spotlightAudioKey && narration.status === 'paused';

  const handleStepSpotlight = (delta: 1 | -1) => {
    soundSynth.playStoryPageTurn();
    storyNarrator.stop();
    setSpotlightDir(delta);
    setSpotlightIndex((prev) => (prev + delta + spotlightPool.length) % spotlightPool.length);
  };

  const handleToggleQuickNarration = () => {
    if (!featuredStory) return;
    soundSynth.unlockAudio();
    if (isSpotlightSpeaking) {
      storyNarrator.pause();
      return;
    }
    if (isSpotlightPaused) {
      storyNarrator.resume();
      return;
    }
    storyNarrator.speakSequence(spotlightAudioKey, [
      {
        actIndex: 0,
        text: `${featuredArtifact.nameVi}. ${featuredStory.chronicleTitleVi}. ${featuredStory.teaserVi} ${featuredStory.acts[0].bodyVi}`,
      },
    ]);
  };

  const handleQuickRepair = () => {
    if (!canQuickRepair) {
      setHubSection('warehouse');
      return;
    }
    soundSynth.unlockAudio();
    const res = repairPickaxe();
    if (res.repaired > 0) {
      soundSynth.playUnboxFanfare('common');
      showToast(
        `Đã rèn sửa Cuốc đầy 100% (-${res.costRf.toLocaleString('vi-VN')} RF)`,
        'jade',
      );
    }
  };

  const handleQuickNewSeed = () => {
    soundSynth.unlockAudio();
    const nextSeed = generateNewSiteSeed();
    setSeedSpinCount((c) => c + 1);
    soundSynth.playUiClick();
    showToast(`Đã kiến tạo địa đạo mới #${nextSeed} cho ${activeChapter.shortNameVi}`, 'gold');
  };

  const openSettings = (tab: PauseSettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const handleLogout = () => {
    storyNarrator.stop();
    logout();
    setAppScreen('landing');
  };

  const navTabs: ReadonlyArray<{
    id: HubSection;
    label: string;
    count?: number;
  }> = [
    { id: 'home', label: 'Sảnh 3D' },
    { id: 'islands', label: 'Đảo khai quật' },
    { id: 'warehouse', label: 'Kho vật phẩm', count: chestBag.length > 0 ? chestBag.length : undefined },
    { id: 'museum', label: 'Bảo tàng' },
  ];

  const isHomeLobby = hubSection === 'home';

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0A0806] text-stone-100">
      {/* Layer 0: Living 3-Chapter Photorealistic Heritage Backdrop (synced live with the 3 Hero Masterpieces on Sảnh 3D!) */}
      <HeritageBackdrop
        chapterId={isHomeLobby ? featuredChapterId : currentChapter}
        interactiveParallax
        intensity="rich"
      />

      {/* Action Feedback Floating Toast */}
      <AnimatePresence>
        {hubToast && (
          <motion.div
            key={hubToast.text}
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_OUT_CUBIC }}
            role="status"
            aria-live="polite"
            className={`pointer-events-none fixed top-5 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold shadow-2xl backdrop-blur-md ${
              hubToast.tone === 'jade'
                ? 'border-[#2DD4BF]/45 bg-[#0D211E]/95 text-[#CCFBF1]'
                : 'border-[#D4A359]/45 bg-[#1C140C]/95 text-[#FDE68A]'
            }`}
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                hubToast.tone === 'jade' ? 'text-[#5EEAD4]' : 'text-[#F59E0B]'
              }`}
            />
            <span>{hubToast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================================================================== */}
      {/* MODE A: FULL-SCREEN 3D AAA GAME LOBBY + 4-CORNER PERIMETER HUD       */}
      {/* ==================================================================== */}
      {isHomeLobby ? (
        <div className="relative h-full w-full overflow-hidden">
          {/* Layer 1 (z-5): Full-Screen Live 3D Chapter Hero Masterpiece Sanctuary (3 bespoke ultra-detailed models) */}
          <Suspense fallback={null}>
            <HubShowcase3D chapterId={featuredChapterId} />
          </Suspense>

          {/* Layer 2 (z-8): Engraved 4-Corner Filigree Frame & Chapter Corner Glows */}
          <CornerFiligreeOverlay chapterId={featuredChapterId} />

          {/* Layer 3 (z-20): 4-Corner Chamfered RPG Perimeter HUD (center open for 3D!) */}
          <div className="pointer-events-none relative z-20 flex h-full w-full flex-col justify-between p-4 sm:p-5">
            {/* TOP ROW: TOP-LEFT (Profile + Chapters + Pickaxe) | TOP-RIGHT (Wallet + Utilities) */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              {/* TOP-LEFT CORNER CLUSTER */}
              <motion.div
                initial={{ opacity: 0, x: -16, y: -10 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.34, ease: EASE_OUT_CUBIC }}
                className="pointer-events-auto flex flex-col gap-2"
              >
                <div className="rpg-corner-panel flex flex-wrap items-center gap-3 px-3.5 py-2">
                  <GeoVaultLogo size="sm" />
                  <span aria-hidden="true" className="hidden h-4 w-px bg-[#D4A359]/25 sm:block" />
                  <button
                    type="button"
                    onClick={() => openSettings('profile')}
                    title="Hồ sơ nhà khảo cổ"
                    className="btn-press inline-flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-xs font-medium text-[#EFE6D8] hover:bg-white/5"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#D4A359]/50 bg-[#1B140E] font-heritage text-xs font-semibold text-[#FDE68A]">
                      {explorerName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="max-w-[116px] truncate">{explorerName}</span>
                  </button>
                </div>

                {/* Chapter Quick-Switch Ribbon (live swaps both 3D Sanctuary & Backdrop!) */}
                <div
                  role="tablist"
                  aria-label="Chuyển nhanh chương di chỉ"
                  className="rpg-corner-panel inline-flex w-fit flex-wrap items-center gap-1 p-1"
                >
                  {CHAPTERS.map((ch) => {
                    const isUnlocked = unlockedChapters.includes(ch.id);
                    const isActive = currentChapter === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => {
                          soundSynth.playUiClick();
                          if (isUnlocked) {
                            selectChapter(ch.id);
                          } else {
                            setHubSection('islands');
                          }
                        }}
                        className={`relative inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                          isActive
                            ? 'text-[#FDE68A]'
                            : isUnlocked
                              ? 'text-[#B5A694] hover:text-[#FEF6E4]'
                              : 'text-[#7A6E60] hover:text-[#B5A694]'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="lobbyChapterPill"
                            transition={TAB_SPRING}
                            className="absolute inset-0 rounded-md border border-[#D4A359]/45 bg-[#D4A359]/22"
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-1">
                          {!isUnlocked ? (
                            <Lock className="h-3 w-3 shrink-0" />
                          ) : (
                            <span className="font-mono text-[10px] text-[#D4A359]">
                              {CHAPTER_ROMAN[ch.id]}
                            </span>
                          )}
                          <span>{ch.shortNameVi}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Pickaxe Vitals + 1-Click Quick Repair right under Top-Left */}
                <div className="rpg-corner-panel hidden w-fit items-center gap-2.5 px-3 py-1.5 text-xs sm:inline-flex">
                  <Pickaxe className="h-3.5 w-3.5 shrink-0 text-[#D4A359]" />
                  <span className="text-[#C8B9A6]">{pickaxeTier.nameVi}</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      pickaxeDurPct <= 25
                        ? 'text-rose-400'
                        : pickaxeNeedsRepair
                          ? 'text-amber-300'
                          : 'text-[#5EEAD4]'
                    }`}
                  >
                    Lv.{equipment.pickaxeLevel} · {pickaxeDurPct}%
                  </span>
                  {pickaxeDurPct < 100 && (
                    <button
                      type="button"
                      onClick={handleQuickRepair}
                      className={`btn-press inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                        canQuickRepair
                          ? 'border-[#2DD4BF]/45 bg-[#102522] text-[#99F6E4] hover:border-[#5EEAD4]'
                          : 'border-[#E5D5C0]/16 bg-[#17130F] text-[#9C8E7D]'
                      }`}
                    >
                      <Wrench className="h-2.5 w-2.5" />
                      Sửa -{repairCostRf} RF
                    </button>
                  )}
                </div>
              </motion.div>

              {/* TOP-RIGHT CORNER CLUSTER: Resource Vault + Utility Orbs */}
              <motion.div
                initial={{ opacity: 0, x: 16, y: -10 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.34, ease: EASE_OUT_CUBIC }}
                className="pointer-events-auto flex flex-col items-end gap-2"
              >
                <div className="rpg-corner-panel flex items-center gap-3 px-3.5 py-2">
                  <div className="flex items-center gap-3.5 text-xs font-semibold tabular-nums sm:text-sm">
                    <span className="inline-flex items-center gap-1.5 text-[#F5B951]">
                      <Coins className="h-4 w-4 shrink-0 text-[#D4A359]" />
                      {rf.toLocaleString('vi-VN')}
                      <span className="text-[11px] font-medium text-[#A89680]">RF</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[#5EEAD4]">
                      <BookOpen className="h-4 w-4 shrink-0 text-[#2DD4BF]" />
                      {kp.toLocaleString('vi-VN')}
                      <span className="text-[11px] font-medium text-[#7AA8A0]">KP</span>
                    </span>
                    <span className="hidden items-center gap-1 text-xs text-[#E5D5C0] md:inline-flex">
                      <Sparkles className="h-3.5 w-3.5 text-[#D4A359]" />
                      {discoveredCount}/24
                    </span>
                  </div>

                  <span aria-hidden="true" className="h-4 w-px bg-[#D4A359]/22" />

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModal('coop_lobby')}
                      title={
                        coopStatus === 'connected' && coopRoomCode
                          ? `Phòng Co-op #${coopRoomCode}`
                          : 'Phòng Co-op 2–4 người'
                      }
                      aria-label="Phòng Co-op"
                      className={`btn-press inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                        coopStatus === 'connected'
                          ? 'border-[#2DD4BF]/50 bg-[#142925] text-[#99F6E4]'
                          : 'border-[#E5D5C0]/14 bg-[#17130F]/85 text-[#C8B9A6] hover:border-[#D4A359]/50 hover:text-[#FDE68A]'
                      }`}
                    >
                      <Users className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAppScreen('audio_studio')}
                      title="Studio âm thanh"
                      aria-label="Studio âm thanh"
                      className="btn-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5D5C0]/14 bg-[#17130F]/85 text-[#C8B9A6] hover:border-[#5EEAD4]/50 hover:text-[#5EEAD4]"
                    >
                      <AudioWaveform className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openSettings('audio')}
                      title="Cài đặt"
                      aria-label="Cài đặt"
                      className="btn-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5D5C0]/14 bg-[#17130F]/85 text-[#C8B9A6] hover:border-[#D4A359]/50 hover:text-[#FDE68A]"
                    >
                      <Settings className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      title="Đăng xuất"
                      aria-label="Đăng xuất"
                      className="btn-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5D5C0]/12 bg-[#17130F]/85 text-[#9C8E7D] hover:border-rose-400/45 hover:bg-rose-950/45 hover:text-rose-200"
                    >
                      <LogOut className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* COMPACT LANDSCAPE MOBILE PORTAL RAIL (640px..1023px, e.g. 844x390 phone landscape) */}
            <nav
              aria-label="Cổng trò chơi di động"
              className="pointer-events-auto my-auto hidden w-[156px] flex-col gap-1 sm:flex lg:hidden"
            >
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiClick();
                  setHubSection('islands');
                }}
                className="rpg-rail-btn btn-press flex items-center justify-between gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#FEF6E4]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 text-[#D4A359]" />
                  <span>Đảo</span>
                </span>
                <span className="font-mono text-[10px] text-[#C8B9A6]">{unlockedChapters.length}/3</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiClick();
                  setHubSection('warehouse');
                }}
                className="rpg-rail-btn btn-press flex items-center justify-between gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#FDE68A]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Hammer className="h-3.5 w-3.5 text-[#D4A359]" />
                  <span>Kho &amp; Rèn</span>
                </span>
                {chestBag.length > 0 && (
                  <span className="font-mono text-[10px] text-[#F59E0B]">{chestBag.length}</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.playUiClick();
                  setHubSection('museum');
                }}
                className="rpg-rail-btn rpg-rail-btn-jade btn-press flex items-center justify-between gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#99F6E4]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Landmark className="h-3.5 w-3.5 text-[#5EEAD4]" />
                  <span>Bảo Tàng</span>
                </span>
                <span className="font-mono text-[10px] text-[#5EEAD4]">{discoveredCount}/24</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundSynth.unlockAudio();
                  void requestGameLandscape();
                  setAppScreen('museum_3d');
                }}
                className="rpg-rail-btn rpg-rail-btn-jade btn-press flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#CCFBF1]"
              >
                <Footprints className="h-3.5 w-3.5 text-[#5EEAD4]" />
                <span>Bảo Tàng 3D</span>
              </button>
            </nav>

            {/* MIDDLE-LEFT VERTICAL GAME PORTAL RAIL (Desktop >= 1024px) */}
            <motion.nav
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.36, delay: 0.08, ease: EASE_OUT_CUBIC }}
              aria-label="Cổng trò chơi"
              className="pointer-events-auto my-auto hidden w-[264px] flex-col gap-2 lg:flex"
            >
              <VerticalPortalItem
                icon={<Compass className="h-4 w-4" />}
                title="Đảo Khai Quật"
                subtitle="3 Di chỉ & tạo địa đạo"
                badge={`${unlockedChapters.length}/3`}
                onClick={() => {
                  soundSynth.playUiClick();
                  setHubSection('islands');
                }}
              />
              <VerticalPortalItem
                icon={<Hammer className="h-4 w-4" />}
                title="Kho & Xưởng Rèn"
                subtitle="Mở rương · Nâng cấp"
                badge={
                  chestBag.length > 0
                    ? `${chestBag.length} rương`
                    : pickaxeNeedsRepair
                      ? `Cuốc ${pickaxeDurPct}%`
                      : `${totalSupplies} VT`
                }
                badgeTone={
                  chestBag.length > 0 ? 'amber' : pickaxeNeedsRepair ? 'warn' : 'neutral'
                }
                onClick={() => {
                  soundSynth.playUiClick();
                  setHubSection('warehouse');
                }}
              />
              <VerticalPortalItem
                icon={<Landmark className="h-4 w-4" />}
                title="Bảo Tàng & Sử Liệu"
                subtitle="24 Cổ vật · Truyện 3 hồi"
                badge={`${discoveredCount}/24`}
                badgeTone="jade"
                jade
                onClick={() => {
                  soundSynth.playUiClick();
                  setHubSection('museum');
                }}
              />
              <VerticalPortalItem
                icon={<Footprints className="h-4 w-4" />}
                title="Đại Bảo Tàng 3D"
                subtitle="Đi bộ tham quan 3 sảnh"
                badge={`${gradeSCount} S`}
                badgeTone="jade"
                jade
                onClick={() => {
                  soundSynth.unlockAudio();
                  void requestGameLandscape();
                  setAppScreen('museum_3d');
                }}
              />
              <VerticalPortalItem
                icon={<FlaskConical className="h-4 w-4" />}
                title="Đảo Test Sandbox"
                subtitle="Thử cuốc, Radar & Bom"
                onClick={() => {
                  soundSynth.unlockAudio();
                  void requestGameLandscape();
                  enterTestIsland();
                }}
              />
            </motion.nav>

            {/* BOTTOM ROW: BOTTOM-LEFT (Live 3D Relic Controller) | CENTER HINT | BOTTOM-RIGHT (PLAY LAUNCHER) */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              {/* Mobile Quick Portal Strip (< lg) — compact floating strip cleanly above bottom cards */}
              <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:hidden">
                <button
                  type="button"
                  onClick={() => setHubSection('islands')}
                  className="rpg-corner-panel btn-press shrink-0 px-3 py-1.5 text-xs font-semibold text-[#FEF6E4]"
                >
                  Đảo ({unlockedChapters.length}/3)
                </button>
                <button
                  type="button"
                  onClick={() => setHubSection('warehouse')}
                  className="rpg-corner-panel btn-press shrink-0 px-3 py-1.5 text-xs font-semibold text-[#FDE68A]"
                >
                  Kho {chestBag.length > 0 ? `(${chestBag.length})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setHubSection('museum')}
                  className="rpg-corner-panel btn-press shrink-0 px-3 py-1.5 text-xs font-semibold text-[#99F6E4]"
                >
                  Bảo Tàng ({discoveredCount}/24)
                </button>
                <button
                  type="button"
                  onClick={() => setAppScreen('museum_3d')}
                  className="rpg-corner-panel btn-press shrink-0 px-3 py-1.5 text-xs font-semibold text-[#5EEAD4]"
                >
                  Bảo Tàng 3D
                </button>
              </div>

              {/* BOTTOM-LEFT CORNER: Live 3D Relic Chronicle Card (← / → swaps the 3D artifact in center!) */}
              <motion.div
                initial={{ opacity: 0, x: -16, y: 14 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.36, delay: 0.14, ease: EASE_OUT_CUBIC }}
                className="rpg-corner-panel pointer-events-auto w-full max-w-[270px] p-2.5 sm:max-w-[300px] lg:max-w-[356px] lg:p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#D4A359]">
                    <ScrollText className="h-3.5 w-3.5 shrink-0" />
                    <span>Cổ vật 3D đang trình chiếu</span>
                  </span>

                  <div className="flex items-center gap-1.5">
                    {featuredOwned && !featuredRead && featuredStory && (
                      <span className="rounded-full border border-[#5EEAD4]/40 bg-[#5EEAD4]/12 px-2 py-0.5 text-[10px] font-semibold text-[#7CF3E0] tabular-nums">
                        +{featuredStory.storyKpReward} KP
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-[#9E9080] tabular-nums">
                      {safeSpotlightIndex + 1}/{spotlightPool.length}
                    </span>

                    {spotlightPool.length > 1 && (
                      <div className="inline-flex items-center gap-0.5 rounded-md border border-[#E5D5C0]/14 bg-[#14100D] p-0.5">
                        <button
                          type="button"
                          onClick={() => handleStepSpotlight(-1)}
                          aria-label="Cổ vật 3D trước"
                          className="btn-press flex h-5 w-5 items-center justify-center rounded text-[#B5A694] hover:bg-[#221B14] hover:text-[#FDE68A]"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStepSpotlight(1)}
                          aria-label="Cổ vật 3D tiếp theo"
                          className="btn-press flex h-5 w-5 items-center justify-center rounded text-[#B5A694] hover:bg-[#221B14] hover:text-[#FDE68A]"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={featuredArtifact.id}
                    initial={{ opacity: 0, x: spotlightDir * 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: spotlightDir * -10 }}
                    transition={SWAP_SPRING}
                    className="mt-2"
                  >
                    <h2 className="font-heritage text-lg font-semibold leading-[1.24] text-[#FEF6E4]">
                      {featuredStory?.chronicleTitleVi ?? featuredArtifact.nameVi}
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#C8B9A6]">
                      <span className="font-medium text-[#E5C99C]">{featuredArtifact.nameVi}</span>
                      {featuredStory && (
                        <span className="inline-flex items-center gap-1 text-[#9E9080]">
                          <MapPin className="h-3 w-3 shrink-0 text-[#D4A359]" />
                          <span className="truncate">{featuredStory.locationVi}</span>
                        </span>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E5D5C0]/12 pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        storyNarrator.stop();
                        setStoryModalArtifactId(featuredArtifact.id);
                      }}
                      className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#D4A359]/45 bg-[#1D150D] px-2.5 py-1.5 text-xs font-semibold text-[#FDE68A] hover:border-[#FDE68A]/75 hover:bg-[#271C12]"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[#D4A359]" />
                      <span>Đọc 3 hồi</span>
                    </button>

                    {narration.supported && (
                      <button
                        type="button"
                        onClick={handleToggleQuickNarration}
                        className={`btn-press inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          isSpotlightSpeaking
                            ? 'border-[#D4A359]/65 bg-[#D4A359]/20 text-[#FDE68A]'
                            : 'border-[#E5D5C0]/16 bg-[#14100D] text-[#D8C5A8] hover:border-[#D4A359]/45 hover:text-[#FDE68A]'
                        }`}
                      >
                        {isSpotlightSpeaking ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            <VoiceWaveBars active />
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-[#D4A359]" />
                            <span>{isSpotlightPaused ? 'Tiếp' : 'Nghe'}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setHubSection('museum')}
                    className="btn-press inline-flex items-center gap-1 text-xs font-medium text-[#A89A89] hover:text-[#FEF6E4]"
                  >
                    <span>Biên niên</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>

              {/* SUBTLE BOTTOM-CENTER 3D ORBIT HINT (Desktop) */}
              <div className="pointer-events-none hidden items-center gap-1.5 rounded-full border border-[#E5D5C0]/12 bg-[#0C0907]/60 px-3 py-1 text-[11px] text-[#B5A694] backdrop-blur-sm xl:inline-flex">
                <Move3d className="h-3.5 w-3.5 text-[#D4A359]" />
                <span>Kéo xoay 360° cổ vật 3D ở giữa màn hình</span>
              </div>

              {/* BOTTOM-RIGHT CORNER: Monumental Active Chapter & PLAY LAUNCHER */}
              <motion.div
                initial={{ opacity: 0, x: 16, y: 14 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.36, delay: 0.14, ease: EASE_OUT_CUBIC }}
                className="pointer-events-auto flex flex-col items-end gap-2"
              >
                {chestBag.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHubSection('warehouse')}
                    className="rpg-corner-panel btn-press inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-[#FDE68A] hover:border-[#F59E0B]/70"
                  >
                    <PackageOpen className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Mở {chestBag.length} rương đang chờ tại Kho</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}

                <div className="rpg-corner-panel flex flex-col items-end gap-2 p-2.5 text-right lg:gap-2.5 lg:p-4">
                  <div>
                    <h1 className="font-heritage text-lg font-semibold leading-[1.15] text-[#FEF6E4] lg:text-3xl">
                      {activeChapter.shortNameVi}
                    </h1>
                    <div className="mt-0.5 hidden flex-wrap items-center justify-end gap-2 text-xs text-[#C8B9A6] lg:flex">
                      <span>{activeChapter.eraSummaryVi}</span>
                      <span className="text-[#6F6254]">·</span>
                      <span className="font-mono text-[11px] text-[#E5C99C]">
                        #{currentSiteSeed}
                      </span>
                      <button
                        type="button"
                        onClick={handleQuickNewSeed}
                        title="Tạo địa đạo mới"
                        className="btn-press inline-flex items-center gap-1 rounded border border-[#E5D5C0]/16 bg-[#17120E] px-1.5 py-0.5 text-[10px] font-medium text-[#D8C5A8] hover:border-[#D4A359]/50 hover:text-[#FDE68A]"
                      >
                        <RefreshCw
                          className="h-2.5 w-2.5 transition-transform duration-300"
                          style={{ transform: `rotate(${seedSpinCount * 180}deg)` }}
                        />
                        Đổi seed
                      </button>
                      <span className="text-[#6F6254]">·</span>
                      <span className="tabular-nums">Sâu {activeDepthM}m</span>
                    </div>
                  </div>

                  {/* MONUMENTAL FORGED-GOLD PLAY CTA */}
                  <button
                    type="button"
                    onClick={() => {
                      soundSynth.unlockAudio();
                      soundSynth.playUiClick();
                      storyNarrator.stop();
                      void requestGameLandscape();
                      setAppScreen('island');
                    }}
                    className="rpg-play-cta bronze-sheen inline-flex w-full min-w-[188px] items-center justify-center gap-2 px-4 py-2.5 text-xs font-extrabold tracking-wide text-[#0A0806] sm:w-auto lg:min-w-[248px] lg:gap-2.5 lg:px-7 lg:py-3.5 lg:text-base"
                  >
                    <Pickaxe className="h-5 w-5 shrink-0" />
                    <span>KHAI QUẬT NGAY</span>
                    <ArrowRight className="h-4.5 w-4.5 shrink-0" />
                  </button>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      ) : (
        /* ================================================================== */
        /* MODE B: SUB-PAGES (Đảo / Kho / Bảo Tàng) WITH CLEAN 64PX NAV BAR   */
        /* ================================================================== */
        <div className="relative z-10 flex h-full w-full flex-col overflow-hidden">
          <header className="shrink-0 border-b border-[#D4A359]/18 bg-[#0B0907]/78 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundSynth.playUiClick();
                    setHubSection('home');
                  }}
                  className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[#D4A359]/30 bg-[#17120D]/90 px-3 py-1.5 text-xs font-semibold text-[#FDE68A] hover:border-[#FDE68A]/65"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Sảnh 3D</span>
                </button>
                <div className="hidden sm:block">
                  <GeoVaultLogo size="sm" />
                </div>
              </div>

              <nav aria-label="Điều hướng chính" className="hidden h-full items-center gap-7 lg:flex">
                {navTabs.map((tab) => {
                  const active = hubSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        soundSynth.playUiClick();
                        setHubSection(tab.id);
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={`relative inline-flex h-full shrink-0 items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors duration-150 ${
                        active ? 'text-[#FEF6E4]' : 'text-[#9E9080] hover:text-[#EAE0D2]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count !== undefined && (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F59E0B] px-1.5 text-xs font-bold text-[#0A0806] tabular-nums">
                          {tab.count}
                        </span>
                      )}
                      {active && (
                        <motion.span
                          layoutId="hubNavIndicator"
                          transition={TAB_SPRING}
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <div className="hidden items-center gap-3.5 text-sm font-semibold tabular-nums sm:flex">
                  <span className="inline-flex items-center gap-1.5 text-[#F5B951]">
                    <Coins className="h-4 w-4 text-[#D4A359]" />
                    {rf.toLocaleString('vi-VN')}
                    <span className="text-xs font-medium text-[#A89680]">RF</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#5EEAD4]">
                    <BookOpen className="h-4 w-4 text-[#2DD4BF]" />
                    {kp.toLocaleString('vi-VN')}
                    <span className="text-xs font-medium text-[#7AA8A0]">KP</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openSettings('audio')}
                  aria-label="Cài đặt"
                  className="btn-press inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#B5A694] hover:bg-stone-900/80 hover:text-[#FEF6E4]"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Mobile Sub-page Tabs */}
            <div className="flex items-center justify-between gap-2 border-t border-[#D4A359]/14 px-4 py-2 lg:hidden">
              {navTabs.map((tab) => {
                const active = hubSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHubSection(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium ${
                      active ? 'text-[#FDE68A]' : 'text-[#9C8E7D]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span className="rounded-full bg-[#F59E0B] px-1.5 text-[10px] font-bold text-[#0A0806]">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </header>

          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-x-hidden overflow-y-auto scroll-pt-16"
          >
            <AnimatePresence mode="wait" initial={false}>
              {hubSection === 'islands' && (
                <motion.div
                  key="hub-islands"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_CUBIC }}
                >
                  <IslandSelectView onBack={() => setHubSection('home')} />
                </motion.div>
              )}

              {hubSection === 'warehouse' && (
                <motion.div
                  key="hub-warehouse"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_CUBIC }}
                >
                  <WarehouseView onBack={() => setHubSection('home')} />
                </motion.div>
              )}

              {hubSection === 'museum' && (
                <motion.div
                  key="hub-museum"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_CUBIC }}
                >
                  <MuseumGalleryView onBack={() => setHubSection('home')} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      <PauseSettingsModal
        open={settingsOpen}
        context="hub"
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
      />

      {hasExpeditionSummary && <ExpeditionSummaryModal />}

      <StoryReaderModal
        artifactId={storyModalArtifactId}
        onClose={() => setStoryModalArtifactId(null)}
        onSelectArtifact={(nextId) => {
          setStoryModalArtifactId(null);
          openModal('artifact_inspect', nextId);
        }}
      />

      {activeModal === 'lore_desk' && (
        <Suspense fallback={null}>
          <LoreDeskModal />
        </Suspense>
      )}
    </div>
  );
}

export default MainHubScreen;
