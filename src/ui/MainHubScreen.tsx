/**
 * MainHubScreen.tsx — Editorial Museum Main Hub (Taste Skill & gemini-frontend-design standard).
 * - Single-line 64px top navigation bar (`whitespace-nowrap`, plain typographic tabs with crisp
 *   gold active underline, zero wrapped text, zero pill-cage clutter)
 * - Full-bleed atmospheric Chapter Hero stage letting the active Vietnamese heritage artwork shine
 *   beside monumental Serif display type and one unmistakable primary action
 * - Unified hairline-divided 3-destination exhibition panel (zero box-in-box cages, zero decorative
 *   eyebrows/pills/crowns, consistent 14px body scale, explicit GPU transitions)
 */

import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  AudioWaveform,
  BookOpen,
  Coins,
  LogOut,
  PackageOpen,
  Pickaxe,
  Settings,
  Users,
} from 'lucide-react';
import { ARTIFACTS } from '../data/artifacts';
import { getChapter } from '../data/chapters';
import { getPickaxeTier } from '../data/equipment';
import { useAuthStore } from '../store/authStore';
import { useGameStore, type HubSection } from '../store/useGameStore';
import type { ChapterId } from '../types/game';
import { ExpeditionSummaryModal } from './components/ExpeditionSummaryModal';
import { GeoVaultLogo } from './components/GeoVaultLogo';
import { HeritageBackdrop } from './components/HeritageBackdrop';
import { PauseSettingsModal, type PauseSettingsTab } from './components/PauseSettingsModal';
import { IslandSelectView } from './IslandSelectView';
import { MuseumGalleryView } from './MuseumGalleryView';
import { WarehouseView } from './WarehouseView';

const LoreDeskModal = lazy(() =>
  import('./LoreDeskModal').then((m) => ({ default: m.LoreDeskModal })),
);

const CHAPTER_BANNER_ART: Record<ChapterId, string> = {
  dong_son: '/images/landing/chapter-dong-son.jpg',
  cham_pa: '/images/landing/chapter-cham-pa.jpg',
  imperial_citadel: '/images/landing/chapter-imperial.jpg',
};

/** Custom Metallic SVG Medallion 1: Burnished Bronze Compass & Pickaxe (Đảo Khai Quật) */
function IslandPortalMedallion() {
  return (
    <svg viewBox="0 0 68 68" className="h-12 w-12 shrink-0" aria-hidden="true">
      <defs>
        <radialGradient id="medBronzeBg1" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#2A2016" />
          <stop offset="65%" stopColor="#140F0B" />
          <stop offset="100%" stopColor="#0B0907" />
        </radialGradient>
        <linearGradient id="medBronzeRim1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="45%" stopColor="#C89B4B" />
          <stop offset="100%" stopColor="#6E4917" />
        </linearGradient>
        <linearGradient id="medPickHead" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF3CC" />
          <stop offset="50%" stopColor="#D4A359" />
          <stop offset="100%" stopColor="#8C5A1B" />
        </linearGradient>
      </defs>
      <circle cx="34" cy="34" r="31" fill="url(#medBronzeBg1)" stroke="url(#medBronzeRim1)" strokeWidth="1.6" />
      <circle cx="34" cy="34" r="25" fill="none" stroke="#8C6226" strokeWidth="0.75" strokeDasharray="3 3" opacity="0.7" />
      <polygon points="34,8 36.5,14 31.5,14" fill="#2DD4BF" />
      <path d="M 21 47 L 43 25" stroke="url(#medBronzeRim1)" strokeWidth="3.2" strokeLinecap="round" />
      <path
        d="M 28 20 Q 40 17.5 48 26.5 Q 44.5 31 40 27.5 Q 35.5 23 28 20 Z"
        fill="url(#medPickHead)"
        stroke="#6E4917"
        strokeWidth="0.9"
      />
      <circle cx="34" cy="34" r="3.8" fill="#2DD4BF" stroke="#0B0907" strokeWidth="1.2" />
    </svg>
  );
}

/** Custom Metallic SVG Medallion 2: Engraved Relic Chest (Kho Vật Phẩm) */
function WarehousePortalMedallion() {
  return (
    <svg viewBox="0 0 68 68" className="h-12 w-12 shrink-0" aria-hidden="true">
      <defs>
        <radialGradient id="medBronzeBg2" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#2D2014" />
          <stop offset="65%" stopColor="#140F0B" />
          <stop offset="100%" stopColor="#0B0907" />
        </radialGradient>
        <linearGradient id="medBronzeRim2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="50%" stopColor="#D4A359" />
          <stop offset="100%" stopColor="#7C4D17" />
        </linearGradient>
      </defs>
      <circle cx="34" cy="34" r="31" fill="url(#medBronzeBg2)" stroke="url(#medBronzeRim2)" strokeWidth="1.6" />
      <circle cx="34" cy="34" r="25" fill="none" stroke="#8C6226" strokeWidth="0.75" strokeDasharray="2 4" opacity="0.75" />
      <rect x="19" y="29" width="30" height="19" rx="3" fill="#2A1A0E" stroke="url(#medBronzeRim2)" strokeWidth="1.7" />
      <path d="M 19 31 Q 34 21 49 31 Z" fill="#5A381C" stroke="url(#medBronzeRim2)" strokeWidth="1.5" />
      <line x1="27" y1="26" x2="27" y2="48" stroke="#D4A359" strokeWidth="1.3" opacity="0.85" />
      <line x1="41" y1="26" x2="41" y2="48" stroke="#D4A359" strokeWidth="1.3" opacity="0.85" />
      <rect x="31" y="33" width="6" height="7" rx="1.2" fill="#FDE68A" stroke="#0B0907" strokeWidth="1.1" />
    </svg>
  );
}

/** Custom Metallic SVG Medallion 3: Ngọc Lũ Sunburst & Museum Pedestal (Bảo Tàng) */
function MuseumPortalMedallion() {
  return (
    <svg viewBox="0 0 68 68" className="h-12 w-12 shrink-0" aria-hidden="true">
      <defs>
        <radialGradient id="medJadeBg" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#132B27" />
          <stop offset="68%" stopColor="#0E1715" />
          <stop offset="100%" stopColor="#090C0B" />
        </radialGradient>
        <linearGradient id="medJadeRim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#99F6E4" />
          <stop offset="52%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#1D5E53" />
        </linearGradient>
      </defs>
      <circle cx="34" cy="34" r="31" fill="url(#medJadeBg)" stroke="url(#medJadeRim)" strokeWidth="1.6" />
      <circle cx="34" cy="27" r="11" fill="none" stroke="#D4A359" strokeWidth="1.2" opacity="0.85" />
      {Array.from({ length: 12 }).map((_, idx) => {
        const angle = (idx * 30 * Math.PI) / 180;
        const x1 = 34 + Math.cos(angle) * 4.2;
        const y1 = 27 + Math.sin(angle) * 4.2;
        const x2 = 34 + Math.cos(angle) * 9.5;
        const y2 = 27 + Math.sin(angle) * 9.5;
        return (
          <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" />
        );
      })}
      <circle cx="34" cy="27" r="3.4" fill="#F59E0B" />
      <rect x="22" y="42" width="24" height="4" rx="1" fill="#D4A359" />
      <rect x="18" y="47" width="32" height="4.5" rx="1.2" fill="#2DD4BF" opacity="0.85" />
    </svg>
  );
}

interface DestinationPanelProps {
  medallion: ReactNode;
  title: string;
  statusText: string;
  statusHighlight?: boolean;
  description: string;
  actionLabel: string;
  accent?: 'bronze' | 'jade';
  onClick: () => void;
}

function DestinationPanel({
  medallion,
  title,
  statusText,
  statusHighlight = false,
  description,
  actionLabel,
  accent = 'bronze',
  onClick,
}: DestinationPanelProps) {
  const isJade = accent === 'jade';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col justify-between p-5 text-left transition-colors duration-200 hover:bg-[#17120D]/80 focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#D4A359]/60 sm:p-6"
    >
      <div>
        <div className="flex items-center justify-between gap-4">
          <div className="transition-transform duration-200 ease-out group-hover:scale-105">
            {medallion}
          </div>
          <span
            className={`text-sm font-semibold tabular-nums ${
              statusHighlight
                ? 'text-[#F59E0B]'
                : isJade
                  ? 'text-[#5EEAD4]'
                  : 'text-[#C8B9A6]'
            }`}
          >
            {statusText}
          </span>
        </div>

        <h2
          className={`font-heritage mt-3.5 text-2xl font-bold tracking-tight text-[#FEF6E4] transition-colors duration-200 ${
            isJade ? 'group-hover:text-[#99F6E4]' : 'group-hover:text-[#FDE68A]'
          }`}
        >
          {title}
        </h2>

        <p className="mt-1.5 max-w-[34ch] text-sm leading-relaxed text-[#A89A89]">
          {description}
        </p>
      </div>

      <div
        className={`mt-4 inline-flex items-center gap-2 text-sm font-semibold transition-colors duration-200 ${
          isJade
            ? 'text-[#2DD4BF] group-hover:text-[#99F6E4]'
            : 'text-[#E5B567] group-hover:text-[#FDE68A]'
        }`}
      >
        <span>{actionLabel}</span>
        <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-1" />
      </div>
    </button>
  );
}

export function MainHubScreen() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const hubSection = useGameStore((s) => s.hubSection);
  const setHubSection = useGameStore((s) => s.setHubSection);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const openModal = useGameStore((s) => s.openModal);

  const displayName = useGameStore((s) => s.displayName);
  const rf = useGameStore((s) => s.rf);
  const kp = useGameStore((s) => s.kp);
  const museum = useGameStore((s) => s.museum);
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

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [hubSection]);

  const discoveredCount = ARTIFACTS.filter((a) => Boolean(museum[a.id])).length;
  const gradeSCount = ARTIFACTS.filter((a) => museum[a.id]?.bestGrade === 'S').length;
  const activeChapter = getChapter(currentChapter);
  const pickaxeTier = getPickaxeTier(equipment.pickaxeLevel);
  const pickaxeDurPct = Math.round((equipment.pickaxeDurability / pickaxeTier.maxDurability) * 100);
  const collectionPct = Math.round((discoveredCount / ARTIFACTS.length) * 100);
  const explorerName = user?.displayName || displayName || 'Nhà Khảo Cổ';
  const totalSupplies = Object.values(consumables).reduce((sum, count) => sum + count, 0);
  const activeDepthM = activeChapter.depthConfig.surfaceY - activeChapter.depthConfig.bedrockMaxY;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<PauseSettingsTab>('audio');

  const openSettings = (tab: PauseSettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const handleLogout = () => {
    logout();
    setAppScreen('landing');
  };

  const navTabs: ReadonlyArray<{
    id: HubSection;
    label: string;
    count?: number;
  }> = [
    { id: 'home', label: 'Sảnh chính' },
    { id: 'islands', label: 'Đảo khai quật' },
    { id: 'warehouse', label: 'Kho vật phẩm', count: chestBag.length > 0 ? chestBag.length : undefined },
    { id: 'museum', label: 'Bảo tàng' },
  ];

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#0A0806] text-stone-100">
      <HeritageBackdrop interactiveParallax intensity="subtle" />

      <div className="relative z-10 flex h-full w-full flex-col overflow-hidden">
        {/* ================================================================ */}
        {/* SINGLE-LINE EDITORIAL NAVIGATION BAR (Zero wrapping, zero cages) */}
        {/* ================================================================ */}
        <header className="shrink-0 border-b border-[#D4A359]/18 bg-[#0A0806]/92 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3.5 sm:gap-4 sm:px-8">
            {/* Left: Stronger Brand Wordmark */}
            <button
              type="button"
              onClick={() => setHubSection('home')}
              className="shrink-0 text-left transition-opacity duration-200 hover:opacity-90 focus:outline-none"
              title="Về Sảnh chính"
            >
              <GeoVaultLogo size="sm" />
            </button>

            {/* Center: Crisp Single-Line Text Navigation with Gold Active Underline */}
            <nav
              aria-label="Điều hướng chính"
              className="hidden h-full items-center gap-7 lg:flex"
            >
              {navTabs.map((tab) => {
                const active = hubSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHubSection(tab.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative inline-flex h-full shrink-0 items-center gap-2 whitespace-nowrap text-sm font-medium transition-colors duration-200 focus:outline-none focus-visible:text-[#FDE68A] ${
                      active ? 'text-[#FEF6E4]' : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F59E0B] px-1.5 text-xs font-bold text-[#0A0806] tabular-nums">
                        {tab.count}
                      </span>
                    )}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right: Plain Typographic Wallet + Minimal Utility Icons + Profile */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3.5">
              {/* Plain Typographic Balance (no pill cage) */}
              <div className="hidden items-center gap-4 text-sm font-semibold tabular-nums sm:flex">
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

              <span aria-hidden="true" className="hidden h-4 w-px bg-[#D4A359]/22 sm:block" />

              {/* Clean Borderless Icon Utilities */}
              <div className="flex items-center gap-0.5 sm:gap-1">
                <button
                  type="button"
                  onClick={() => openModal('coop_lobby')}
                  title={
                    coopStatus === 'connected' && coopRoomCode
                      ? `Phòng Co-op #${coopRoomCode}`
                      : 'Phòng Co-op 2–4 người'
                  }
                  aria-label="Phòng Co-op"
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359]/60 sm:h-9 sm:px-2.5 ${
                    coopStatus === 'connected'
                      ? 'bg-[#142925] text-[#99F6E4]'
                      : 'text-[#B5A694] hover:bg-stone-900/80 hover:text-[#FEF6E4]'
                  }`}
                >
                  <Users className="h-4 w-4" />
                  {coopStatus === 'connected' && coopRoomCode && (
                    <span className="hidden text-xs tabular-nums xl:inline">#{coopRoomCode}</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setAppScreen('audio_studio')}
                  title="Studio âm thanh"
                  aria-label="Studio âm thanh"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#B5A694] transition-colors duration-200 hover:bg-stone-900/80 hover:text-[#5EEAD4] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359]/60 sm:h-9 sm:w-9"
                >
                  <AudioWaveform className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => openSettings('audio')}
                  title="Cài đặt"
                  aria-label="Cài đặt"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#B5A694] transition-colors duration-200 hover:bg-stone-900/80 hover:text-[#FEF6E4] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359]/60 sm:h-9 sm:w-9"
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>

              {/* Clean Explorer Profile Trigger */}
              <button
                type="button"
                onClick={() => openSettings('profile')}
                title="Hồ sơ nhà khảo cổ"
                className="inline-flex items-center gap-2 rounded-lg p-1 text-sm font-medium text-[#EFE6D8] transition-colors duration-200 hover:bg-stone-900/80 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359]/60 sm:pr-2"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D4A359]/45 bg-[#1B140E] font-heritage text-sm font-bold text-[#FDE68A]">
                  {explorerName.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[144px] truncate sm:inline">{explorerName}</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#8C7E6E] transition-colors duration-200 hover:bg-rose-950/50 hover:text-rose-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A359]/60 sm:h-9 sm:w-9"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Compact Mobile RF · KP Balance Strip (< sm, zero horizontal overflow on 390px) */}
          <div className="flex items-center justify-between gap-2 border-t border-[#D4A359]/12 bg-[#0C0907]/70 px-3.5 py-1.5 text-xs font-semibold tabular-nums sm:hidden">
            <span className="min-w-0 truncate text-[11px] font-medium text-[#A89A89]">
              {activeChapter.shortNameVi}
            </span>
            <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
              <span className="inline-flex items-center gap-1 text-[#F5B951]">
                <Coins className="h-3.5 w-3.5 text-[#D4A359]" />
                {rf.toLocaleString('vi-VN')}
                <span className="text-[10px] font-medium text-[#A89680]">RF</span>
              </span>
              <span aria-hidden="true" className="text-[#D4A359]/35">·</span>
              <span className="inline-flex items-center gap-1 text-[#5EEAD4]">
                <BookOpen className="h-3.5 w-3.5 text-[#2DD4BF]" />
                {kp.toLocaleString('vi-VN')}
                <span className="text-[10px] font-medium text-[#7AA8A0]">KP</span>
              </span>
            </div>
          </div>

          {/* Compact Mobile / Tablet Single-Row Section Strip (< lg, fits 390px cleanly) */}
          <div className="flex items-center justify-between gap-2 border-t border-[#D4A359]/14 px-3.5 py-2.5 lg:hidden">
            {navTabs.map((tab) => {
              const active = hubSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHubSection(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[13px] font-medium transition-colors duration-200 focus:outline-none ${
                    active ? 'text-[#FDE68A]' : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="rounded-full bg-[#F59E0B] px-1.5 text-[11px] font-bold text-[#0A0806] tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Main Scrollable Content */}
        <div ref={scrollContainerRef} className="flex-1 overflow-x-hidden overflow-y-auto">
          {hubSection === 'home' && (
            <div className="w-full">
              {/* ============================================================ */}
              {/* EDITORIAL CHAPTER HERO STAGE (Full-Bleed Art, Zero Box Cage) */}
              {/* ============================================================ */}
              <section className="relative overflow-hidden border-b border-[#D4A359]/16">
                {/* Luminous Active Chapter Artwork bleeding cleanly on the right */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                  <img
                    src={CHAPTER_BANNER_ART[currentChapter]}
                    alt=""
                    className="h-full w-full object-cover object-center opacity-80 sm:object-right"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(90deg, #0A0806 0%, rgba(10,8,6,0.96) 35%, rgba(10,8,6,0.56) 62%, rgba(10,8,6,0.12) 100%), linear-gradient(180deg, rgba(10,8,6,0.3) 0%, transparent 28%, #0A0806 100%)',
                    }}
                  />
                </div>

                <div className="relative z-10 mx-auto max-w-7xl px-5 pt-7 pb-6 sm:px-8 sm:pt-10 sm:pb-8">
                  <div className="max-w-xl">
                    {/* Starts directly with monumental H1 — zero decorative eyebrow pill */}
                    <h1 className="font-heritage text-4xl leading-[1.06] font-bold tracking-tight text-[#FEF6E4] sm:text-5xl lg:text-[52px]">
                      {activeChapter.shortNameVi}
                    </h1>

                    <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#CFC3B4] sm:text-base">
                      {activeChapter.eraSummaryVi} · Địa đạo #{currentSiteSeed} sâu {activeDepthM}m.
                      Chào mừng trở lại, <span className="font-semibold text-[#FDE68A]">{explorerName}</span>.
                    </p>

                    {/* One Primary Forged Bronze CTA (+ contextual chest link only when chests exist) */}
                    <div className="mt-5 flex flex-wrap items-center gap-5">
                      <button
                        type="button"
                        onClick={() => setAppScreen('island')}
                        className="bronze-sheen inline-flex items-center gap-2.5 rounded-xl border border-[#FDE68A]/65 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] px-7 py-3 text-sm font-bold text-[#0A0806] shadow-[0_10px_32px_rgba(212,163,89,0.32)] transition-transform duration-200 ease-out hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] active:scale-[0.98]"
                      >
                        <Pickaxe className="h-4.5 w-4.5" />
                        Vào đảo khai quật
                      </button>

                      {chestBag.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setHubSection('warehouse')}
                          className="inline-flex items-center gap-2 text-sm font-semibold text-[#FDE68A] transition-colors duration-200 hover:text-white focus:outline-none"
                        >
                          <PackageOpen className="h-4 w-4 text-[#F59E0B]" />
                          <span>Mở {chestBag.length} rương đang chờ</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quiet Inline Telemetry Hairline Row (No Nested Card Cages) */}
                  <div className="mt-7 grid max-w-3xl grid-cols-1 gap-5 border-t border-[#D4A359]/18 pt-5 sm:grid-cols-3 sm:gap-6">
                    <div>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate text-[#A89A89]">{pickaxeTier.nameVi}</span>
                        <span
                          className={`shrink-0 font-semibold tabular-nums ${
                            pickaxeDurPct <= 25 ? 'text-rose-400' : 'text-[#FEF6E4]'
                          }`}
                        >
                          Lv.{equipment.pickaxeLevel} · {pickaxeDurPct}%
                        </span>
                      </div>
                      <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-stone-800/90">
                        <div
                          className={`h-full rounded-full ${
                            pickaxeDurPct <= 25 ? 'bg-rose-500' : 'bg-[#D4A359]'
                          }`}
                          style={{ width: `${Math.max(0, Math.min(100, pickaxeDurPct))}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="text-[#A89A89]">Bộ sưu tập</span>
                        <span className="font-semibold text-[#FEF6E4] tabular-nums">
                          {discoveredCount}/24 · <span className="text-[#5EEAD4]">{gradeSCount} S</span>
                        </span>
                      </div>
                      <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-stone-800/90">
                        <div
                          className="h-full rounded-full bg-[#2DD4BF]"
                          style={{ width: `${collectionPct}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="text-[#A89A89]">Hành trang</span>
                        <span className="font-semibold text-[#FEF6E4] tabular-nums">
                          {totalSupplies} vật tư · {unlockedChapters.length}/3 chương
                        </span>
                      </div>
                      <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-stone-800/90">
                        <div
                          className="h-full rounded-full bg-[#E5B567]"
                          style={{ width: `${Math.round((unlockedChapters.length / 3) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* ============================================================ */}
              {/* UNIFIED HAIRLINE-DIVIDED 3-DESTINATION EXHIBITION STRIP      */}
              {/* ============================================================ */}
              <section
                aria-label="Ba khu vực chính"
                className="mx-auto max-w-7xl px-5 py-5 sm:px-8 sm:py-6"
              >
                <div className="grid grid-cols-1 divide-y divide-[#D4A359]/16 overflow-hidden rounded-2xl border border-[#D4A359]/20 bg-[#0F0C09]/85 backdrop-blur-sm lg:grid-cols-3 lg:divide-x lg:divide-y-0">
                  <DestinationPanel
                    onClick={() => setHubSection('islands')}
                    medallion={<IslandPortalMedallion />}
                    title="Đảo khai quật"
                    statusText={`${unlockedChapters.length}/3 chương`}
                    description="Chọn 1 trong 3 di chỉ lịch sử Việt Nam, tạo địa đạo mới hoặc vào Đảo Test thử trang bị."
                    actionLabel="Chọn di chỉ & xuống hầm"
                  />

                  <DestinationPanel
                    onClick={() => setHubSection('warehouse')}
                    medallion={<WarehousePortalMedallion />}
                    title="Kho vật phẩm"
                    statusText={
                      chestBag.length > 0 ? `${chestBag.length} rương chờ mở` : `${totalSupplies} vật tư`
                    }
                    statusHighlight={chestBag.length > 0}
                    description="Mở rương cổ vật 360°, rèn nâng cấp 5 trang bị chuyên dụng và tiếp tế vật tư thực địa."
                    actionLabel={
                      chestBag.length > 0 ? `Mở ${chestBag.length} rương & xưởng rèn` : 'Mở kho & xưởng rèn'
                    }
                  />

                  <DestinationPanel
                    onClick={() => setHubSection('museum')}
                    medallion={<MuseumPortalMedallion />}
                    title="Bảo tàng của tôi"
                    statusText={`${discoveredCount}/24 · ${gradeSCount} S`}
                    description="Chiêm ngưỡng 24 cổ vật xoay 360°, đọc sử liệu và đi bộ tham quan Đại Bảo Tàng 3D."
                    actionLabel="Xem bộ sưu tập & 3D"
                    accent="jade"
                  />
                </div>
              </section>
            </div>
          )}

          {hubSection === 'islands' && <IslandSelectView onBack={() => setHubSection('home')} />}
          {hubSection === 'warehouse' && <WarehouseView onBack={() => setHubSection('home')} />}
          {hubSection === 'museum' && <MuseumGalleryView onBack={() => setHubSection('home')} />}
        </div>
      </div>

      <PauseSettingsModal
        open={settingsOpen}
        context="hub"
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
      />

      {hasExpeditionSummary && <ExpeditionSummaryModal />}

      {activeModal === 'lore_desk' && (
        <Suspense fallback={null}>
          <LoreDeskModal />
        </Suspense>
      )}
    </div>
  );
}

export default MainHubScreen;
