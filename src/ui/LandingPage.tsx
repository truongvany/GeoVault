/**
 * T20.3 — LandingPage.tsx
 * Pure-Game AAA Official Website for GeoVault (inspired by Black Myth: Wukong & Elden Ring).
 * - Zero SaaS/startup layout tropes: opens with a 100dvh full-bleed cinematic temple cavern
 *   key art (`/images/landing/hero-sanctuary-gate.jpg`), floating golden ash embers canvas,
 *   cursor torchlight glow, engraved gold GEOVAULT title, and ONE monumental forged-gold CTA
 * - 4 Cinematic Acts:
 *     Act I   (0m)   — Cổng Đền Khai Mở (Full-Bleed Key Art + Title + Play CTA)
 *     Act II  (-18m) — Sân Khấu 3 Vùng Đất (Full-Bleed Interactive Chapter Switcher)
 *     Act III (-30m) — Sổ Tay Thực Địa (Interactive 4 Geological Strata + 3-Step Core Loop)
 *     Act IV  (-41m) — Cổng Xuống Hầm (Monumental Finale CTA + Minimal Game Footer)
 * - Zero Three.js/R3F imported here so initial landing bundle stays blazing-fast
 * - On-demand Obsidian `AuthModal` opens cleanly on Login / Register; Guest enters directly
 *   into the mandatory 2.8s Temple Gate Intro -> 3D Lobby
 */

import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brush,
  ChevronDown,
  Compass,
  Landmark,
  LogIn,
  Pickaxe,
  Radar,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from 'motion/react';
import { musicEngine } from '../audio/musicEngine';
import { soundSynth } from '../audio/soundSynth';
import { CHAPTERS } from '../data/chapters';
import { useAuthStore } from '../store/authStore';
import { useSettingsStore } from '../store/settingsStore';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId } from '../types/game';
import { requestGameLandscape } from '../utils/mobileOrientation';
import { AuthModal } from './components/AuthModal';
import type { AuthCardTab } from './components/EmbeddedAuthCard';
import { GeoVaultLogo } from './components/GeoVaultLogo';
import { EASE_OUT_CUBIC, TAB_SPRING } from './components/HubMotionGraphics';

interface ActWaypoint {
  id: string;
  roman: string;
  depthLabel: string;
  shortLabel: string;
}

const ACT_WAYPOINTS: readonly ActWaypoint[] = [
  { id: 'act-gate', roman: 'I', depthLabel: '0m', shortLabel: 'Cổng Đền' },
  { id: 'act-realms', roman: 'II', depthLabel: '-18m', shortLabel: '3 Di Chỉ' },
  { id: 'act-codex', roman: 'III', depthLabel: '-30m', shortLabel: 'Thực Địa' },
  { id: 'act-abyss', roman: 'IV', depthLabel: '-41m', shortLabel: 'Xuống Hầm' },
];

const CHAPTER_SHOWCASE_DATA: Record<
  ChapterId,
  {
    roman: string;
    backdrop: string;
    relicArt: string;
    relicAlt: string;
    regionVi: string;
    epigraphVi: string;
    chestsCount: number;
    signatureRelics: readonly string[];
    accentHex: string;
    accentText: string;
  }
> = {
  dong_son: {
    roman: 'I',
    backdrop: '/images/backdrops/bg-dong-son.jpg',
    relicArt: '/images/landing/chapter-dong-son.jpg',
    relicAlt: 'Hầm khai quật Văn Lang – Đông Sơn với Thạp đồng Đào Thịnh và phù điêu chim Lạc',
    regionVi: 'Châu thổ Sông Hồng · Thế kỷ VII TCN – I SCN',
    epigraphVi: '“Nơi tiếng trống đồng gọi mùa còn vang vọng dưới lớp phù sa ngàn năm.”',
    chestsCount: 16,
    signatureRelics: ['Trống Đồng Ngọc Lũ', 'Thạp Đồng Đào Thịnh', 'Dao Găm Cán Tượng Người'],
    accentHex: '#E5B567',
    accentText: 'text-[#FDE68A]',
  },
  cham_pa: {
    roman: 'II',
    backdrop: '/images/backdrops/bg-cham-pa.jpg',
    relicArt: '/images/landing/chapter-cham-pa.jpg',
    relicAlt: 'Vòm tháp gạch nung Chăm Pa và Vương Miện Vàng trên đài sen sa thạch',
    regionVi: 'Thánh địa Mỹ Sơn & Thương cảng Cổ · Thế kỷ II – XV',
    epigraphVi: '“Giữa tháp gạch đỏ không mạch vữa, vàng ròng hoàng gia vẫn rực ánh lửa thần.”',
    chestsCount: 16,
    signatureRelics: ['Vương Miện Vàng Chăm Pa', 'Tượng Vũ Nữ Apsara', 'Đài Thờ Trà Kiệu'],
    accentHex: '#F59E42',
    accentText: 'text-[#FDBA74]',
  },
  imperial_citadel: {
    roman: 'III',
    backdrop: '/images/backdrops/bg-imperial.jpg',
    relicArt: '/images/landing/chapter-imperial.jpg',
    relicAlt: 'Hầm báu vật Hoàng Thành Cố Đô với Ấn Vàng Hoàng Đế Chi Bảo và gốm Chu Đậu',
    regionVi: 'Hoàng thành Thăng Long & Cố đô Huế · Thế kỷ XI – XIX',
    epigraphVi: '“Dưới lớp gạch cổ cấm thành là ấn vàng rồng năm móng và dòng gốm ngọc triều đình.”',
    chestsCount: 17,
    signatureRelics: ['Ấn Vàng Hoàng Đế Chi Bảo', 'Tranh Cuộn Hoàng Triều', 'Bình Gốm Hoa Lam Chu Đậu'],
    accentHex: '#5EEAD4',
    accentText: 'text-[#99F6E4]',
  },
};

const STRATA_CODEX = [
  {
    id: 'stratum-1',
    roman: 'I',
    level: 'Tầng Cấp 1',
    depth: '0m – 10m',
    name: 'Đất Bồi Phù Sa',
    tool: 'Cuốc Sắt Lv.1',
    chestTier: 'Rương Đồng Phổ Thông',
    swatch: 'linear-gradient(135deg, #8E6942 0%, #583F25 100%)',
    accent: '#D4A359',
    desc: 'Lộ thiên ngay chân sườn núi để bạn mở cửa địa đạo. Đất tơi xốp dễ đào, dẫn sâu vào các nhánh hầm đan chéo bên trong lõi núi.',
  },
  {
    id: 'stratum-2',
    roman: 'II',
    level: 'Tầng Cấp 2',
    depth: '10m – 22m',
    name: 'Đất Nện & Gạch Cổ',
    tool: 'Cuốc Thép Lv.2',
    chestTier: 'Rương Đồng · Rương Bạc Hiếm',
    swatch: 'linear-gradient(135deg, #9F5232 0%, #632D19 100%)',
    accent: '#EA8C55',
    desc: 'Tầng địa chất trộn mảnh gốm nung và gạch cổ nén chặt. Ánh sáng tự nhiên tắt dần — cần bật Đèn Pin và cắm Đèn Hang dẫn lối.',
  },
  {
    id: 'stratum-3',
    roman: 'III',
    level: 'Tầng Cấp 3',
    depth: '22m – 34m',
    name: 'Đá Vôi Trầm Tích',
    tool: 'Cuốc Hợp Kim Lv.3',
    chestTier: 'Rương Bạc Sử Thi',
    swatch: 'linear-gradient(135deg, #747068 0%, #43403B 100%)',
    accent: '#D6D3CD',
    desc: 'Đá trầm tích nứt tảng sâu trong lòng núi, nơi nhịp xung Radar Nóng–Lạnh bắt đầu dồn dập quanh các hốc báu vật Sử Thi.',
  },
  {
    id: 'stratum-4',
    roman: 'IV',
    level: 'Tầng Cấp 4',
    depth: '34m – 41m',
    name: 'Đá Phong Ấn Lõi Sâu',
    tool: 'Cuốc Titan Lv.4 · Bom Địa Chấn',
    chestTier: 'Rương Vàng Hoàng Gia (Hạng S)',
    swatch: 'linear-gradient(135deg, #274D4B 0%, #132527 100%)',
    accent: '#5EEAD4',
    desc: 'Lớp vỏ bọc toàn bộ sườn núi ngoài và phong ấn những hốc Rương Hoàng Gia bí mật. Phá vỡ bằng Cuốc Titan hoặc đặt Bom Địa Chấn.',
  },
] as const;

const CORE_LOOP_STEPS = [
  {
    num: '01',
    icon: Radar,
    title: 'Tự Dò Radar Nóng–Lạnh',
    desc: 'Không X-ray, không chấm chỉ đường. Cầm máy dò GPR và lắng nghe nhịp pip-pip tăng tốc dần để tự phán đoán hướng kho báu.',
    tone: 'text-[#5EEAD4]',
  },
  {
    num: '02',
    icon: Pickaxe,
    title: 'Đào Địa Đạo Smooth Voxel',
    desc: 'Vung cuốc khoét hang tự do trong lòng núi, tự đặt Thang Dây vượt vách, cắm Đèn Hang soi lối và kích nổ Bom phá đá phong ấn.',
    tone: 'text-[#FDE68A]',
  },
  {
    num: '03',
    icon: Brush,
    title: 'Bóc Đất Sét Bay & Chổi',
    desc: 'Chạm lớp đất sét bảo quản thì đổi ngay sang Bay & Chổi gọt nhẹ tay để giữ nguyên vẹn 100% — nhận giám định chuẩn Hạng S.',
    tone: 'text-[#FDBA74]',
  },
] as const;

/** Lightweight 60 FPS Golden Ash Embers Canvas for the Hero Key Art */
function LandingEmbersCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles = Array.from({ length: prefersReduced ? 12 : 42 }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      size: 1.1 + ((i * 29) % 10) * 0.22,
      speedY: 0.00018 + ((i * 37) % 10) * 0.000045,
      driftPhase: i * 0.85,
      jade: i % 5 === 0,
      alpha: 0.28 + ((i * 19) % 10) * 0.055,
    }));

    const render = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const t = now * 0.001;

      for (const p of particles) {
        if (!prefersReduced) {
          p.y -= p.speedY * 16;
          if (p.y < -0.04) {
            p.y = 1.04;
            p.x = (p.x + 0.37) % 1;
          }
        }
        const px = p.x * width + Math.sin(t * 0.7 + p.driftPhase) * 18;
        const py = p.y * height;
        const pulse = 0.65 + 0.35 * Math.sin(t * 1.9 + p.driftPhase);
        const a = p.alpha * pulse;

        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.jade
          ? `rgba(94, 234, 212, ${a * 0.85})`
          : `rgba(252, 211, 77, ${a})`;
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    window.addEventListener('resize', resize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[4] h-full w-full"
    />
  );
}

export function LandingPage() {
  const loginAsGuest = useAuthStore((s) => s.loginAsGuest);
  const muted = useSettingsStore((s) => s.muted);
  const toggleMuted = useSettingsStore((s) => s.toggleMuted);
  const gameSoundMuted = useGameStore((s) => s.soundMuted);
  const toggleGameSoundMuted = useGameStore((s) => s.toggleSoundMuted);
  const effectiveMuted = muted || gameSoundMuted;

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthCardTab>('login');
  const [activeActIndex, setActiveActIndex] = useState(0);
  const [navSolid, setNavSolid] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<ChapterId>('dong_son');
  const [selectedStratumIdx, setSelectedStratumIdx] = useState(0);
  const [heroTorch, setHeroTorch] = useState({ x: 54, y: 42 });

  const { scrollYProgress } = useScroll({ container: scrollRef });
  const heroArtY = useTransform(scrollYProgress, [0, 0.32], ['0%', '12%']);
  const heroArtScale = useTransform(scrollYProgress, [0, 0.32], [1.03, 1.12]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const idx =
      latest < 0.2 ? 0 : latest < 0.5 ? 1 : latest < 0.8 ? 2 : 3;
    setActiveActIndex((prev) => (prev === idx ? prev : idx));
    setNavSolid((prev) => {
      const next = latest > 0.04;
      return prev === next ? prev : next;
    });
  });

  const openAuthModal = (tab: AuthCardTab) => {
    soundSynth.unlockAudio();
    soundSynth.playUiClick();
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const handleGuestStart = () => {
    soundSynth.unlockAudio();
    soundSynth.playUiClick();
    void requestGameLandscape();
    loginAsGuest();
  };

  const handleToggleSound = () => {
    soundSynth.unlockAudio();
    const nextMuted = !effectiveMuted;
    if (muted !== nextMuted) {
      toggleMuted();
    }
    if (gameSoundMuted !== nextMuted) {
      toggleGameSoundMuted();
    }
    soundSynth.setMuted(nextMuted);
    if (!nextMuted) {
      musicEngine.setGameScene('hub');
      musicEngine.syncResumePending();
      soundSynth.playUiClick();
    }
  };

  const scrollToAct = (id: string) => {
    const container = scrollRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`#${id}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeChapterMeta = CHAPTERS.find((c) => c.id === selectedChapter) ?? CHAPTERS[0];
  const activeShowcase = CHAPTER_SHOWCASE_DATA[selectedChapter];
  const activeStratum = STRATA_CODEX[selectedStratumIdx] ?? STRATA_CODEX[0];

  return (
    <div
      ref={scrollRef}
      className="relative h-dvh w-screen overflow-y-auto overflow-x-hidden bg-[#070605] text-[#F5EFE6] selection:bg-[#D4A359]/30 selection:text-[#FEF3C7]"
    >
      {/* =================================================================== */}
      {/* ARCHITECTURAL AAA GAME NAVBAR (TRUE 3-COL CENTERED + BRONZE TRIM)   */}
      {/* =================================================================== */}
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
          navSolid
            ? 'bg-[#090705]/88 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md'
            : 'bg-gradient-to-b from-[#070605]/92 via-[#070605]/52 to-transparent backdrop-blur-[4px]'
        }`}
      >
        <div className="mx-auto grid h-[68px] max-w-[1440px] grid-cols-[1fr_auto] items-center gap-4 px-5 sm:px-8 lg:grid-cols-[1fr_auto_1fr]">
          {/* Left: Authentic Ngọc Lũ Bronze Drum Logo */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={() => scrollToAct('act-gate')}
              className="btn-press flex items-center text-left focus-visible:outline-none"
            >
              <GeoVaultLogo size="sm" showSubtitle />
            </button>
          </div>

          {/* Center: Mathematically Centered 4-Act Game Navigation Pill Rail */}
          <nav
            aria-label="Điều hướng trang chủ"
            className="hidden items-center gap-0.5 rounded-full border border-[#D4A359]/22 bg-[#100C09]/78 px-1.5 py-1 shadow-[inset_0_1px_0_rgba(254,243,199,0.06)] backdrop-blur-md lg:flex"
          >
            {ACT_WAYPOINTS.map((wp, idx) => {
              const isActive = idx === activeActIndex;
              return (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() => {
                    soundSynth.playUiClick();
                    scrollToAct(wp.id);
                  }}
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                    isActive ? 'text-[#FEF6E4]' : 'text-[#A89A89] hover:text-[#EFE6D8]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="landing-nav-pill"
                      transition={TAB_SPRING}
                      className="absolute inset-0 rounded-full border border-[#D4A359]/50 bg-gradient-to-b from-[#2B1F11]/95 to-[#1B130A]/95 shadow-[0_0_14px_rgba(212,163,89,0.2)]"
                    />
                  )}
                  <span className="relative z-10 font-mono text-[10px] text-[#D4A359]">
                    {wp.roman}
                  </span>
                  <span className="relative z-10">{wp.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Cohesive Carved-Bronze Audio Toggle + Login + Quick Play */}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={effectiveMuted ? 'Bật âm thanh nền' : 'Tắt âm thanh nền'}
              title={effectiveMuted ? 'Bật nhạc nền' : 'Tắt nhạc nền'}
              className={`btn-press relative inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                effectiveMuted
                  ? 'border-[#E5D5C0]/16 bg-[#120E0A]/80 text-[#9E9080] hover:border-[#D4A359]/50 hover:text-[#FDE68A]'
                  : 'border-[#D4A359]/50 bg-[#1D150C]/90 text-[#FDE68A] shadow-[0_0_14px_rgba(212,163,89,0.22)]'
              }`}
            >
              {effectiveMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="rpg-corner-panel btn-press inline-flex h-9 items-center gap-1.5 px-3.5 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#EFE6D8] hover:border-[#D4A359]/60 hover:text-[#FDE68A]"
            >
              <LogIn className="h-3.5 w-3.5 text-[#D4A359]" />
              <span>Đăng nhập</span>
            </button>

            <button
              type="button"
              onClick={handleGuestStart}
              className="rpg-play-cta btn-press hidden h-9 items-center gap-1.5 px-4 text-[11px] font-bold tracking-[0.13em] uppercase text-[#140D05] sm:inline-flex"
            >
              <Pickaxe className="h-3.5 w-3.5" />
              <span>Chơi Ngay</span>
            </button>
          </div>
        </div>

        {/* Tapered Engraved Antique Bronze Bottom Horizon Line */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative h-px w-full"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(212,163,89,0.16) 18%, rgba(245,197,99,0.48) 50%, rgba(212,163,89,0.16) 82%, transparent 100%)',
          }}
        >
          <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#FDE68A]/80 bg-[#14100B]" />
        </div>
      </header>

      {/* =================================================================== */}
      {/* DIEGETIC RIGHT-EDGE ACT WAYPOINT RAIL (Desktop)                     */}
      {/* =================================================================== */}
      <aside
        aria-label="Hành trình khám phá"
        className="pointer-events-auto fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 lg:flex"
      >
        {ACT_WAYPOINTS.map((wp, idx) => {
          const isActive = idx === activeActIndex;
          return (
            <button
              key={wp.id}
              type="button"
              onClick={() => scrollToAct(wp.id)}
              aria-label={`Đi tới màn ${wp.roman}: ${wp.shortLabel}`}
              className="group flex items-center gap-2.5 py-0.5 focus-visible:outline-none"
            >
              <span
                className={`font-mono text-[10px] tracking-[0.16em] uppercase transition-all duration-200 ${
                  isActive
                    ? 'translate-x-0 text-[#FDE68A] opacity-100'
                    : 'translate-x-1 text-[#A89A89] opacity-0 group-hover:translate-x-0 group-hover:opacity-90'
                }`}
              >
                {wp.depthLabel} · {wp.shortLabel}
              </span>
              <span
                className={`block rotate-45 border transition-all duration-200 ${
                  isActive
                    ? 'h-2.5 w-2.5 border-[#FDE68A] bg-[#F59E0B] shadow-[0_0_12px_rgba(245,158,11,0.8)]'
                    : 'h-2 w-2 border-[#D4A359]/45 bg-[#120E0A] group-hover:border-[#FDE68A]'
                }`}
              />
            </button>
          );
        })}
      </aside>

      {/* =================================================================== */}
      {/* ACT I: CỔNG ĐỀN KHAI MỞ — 100DVH FULL-BLEED AAA GAME HERO           */}
      {/* =================================================================== */}
      <section
        id="act-gate"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setHeroTorch({
            x: ((e.clientX - rect.left) / rect.width) * 100,
            y: ((e.clientY - rect.top) / rect.height) * 100,
          });
        }}
        className="relative flex min-h-[100dvh] w-full flex-col items-center justify-end overflow-hidden pb-12 pt-24 sm:pb-14"
      >
        {/* Full-bleed Unreal-grade Vietnamese subterranean temple key art with scroll parallax */}
        <motion.div
          aria-hidden="true"
          style={{ y: heroArtY, scale: heroArtScale }}
          className="pointer-events-none absolute inset-0 z-0"
        >
          <img
            src="/images/landing/hero-sanctuary-gate.jpg"
            alt="Cổng đền đá bazan ngầm dưới lòng đất Việt với Trống Đồng Đông Sơn dưới luồng nắng vàng"
            fetchPriority="high"
            className="h-full w-full object-cover object-[50%_38%]"
          />
        </motion.div>

        {/* Cursor Torchlight subtle atmospheric glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] transition-opacity duration-500"
          style={{
            background: `radial-gradient(520px circle at ${heroTorch.x}% ${heroTorch.y}%, rgba(245,180,75,0.14) 0%, transparent 65%)`,
          }}
        />

        {/* Deep cinematic bottom & perimeter vignette so the lower-center game emblem pops */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[3]"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,6,5,0.58) 0%, rgba(7,6,5,0.08) 28%, rgba(7,6,5,0.22) 56%, rgba(7,6,5,0.88) 82%, #070605 100%), radial-gradient(ellipse 88% 72% at 50% 42%, transparent 45%, rgba(7,6,5,0.72) 100%)',
          }}
        />

        {/* Floating golden embers & teal mist motes */}
        <LandingEmbersCanvas />

        {/* Subtle Engraved 4-Corner Brass Safe-Zone Filigree Brackets */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-5 z-[6] hidden sm:block">
          <span className="absolute left-0 top-12 h-8 w-8 border-l border-t border-[#D4A359]/35" />
          <span className="absolute right-0 top-12 h-8 w-8 border-r border-t border-[#D4A359]/35" />
          <span className="absolute bottom-0 left-0 h-8 w-8 border-b border-l border-[#D4A359]/35" />
          <span className="absolute bottom-0 right-0 h-8 w-8 border-b border-r border-[#D4A359]/35" />
        </div>

        {/* Monumental Lower-Center Pure-Game Title & Single Heroic Play CTA */}
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.72, ease: EASE_OUT_CUBIC }}
          className="relative z-10 mx-auto flex max-w-3xl flex-col items-center px-5 text-center"
        >
          {/* Ornamental brass divider + tracked game genre crest */}
          <div className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.28em] uppercase text-[#E5B869]">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#D4A359]/80 sm:w-12" />
            <span>Khảo Cổ 3D · Smooth Voxel · Di Sản Việt</span>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#D4A359]/80 sm:w-12" />
          </div>

          {/* Engraved Gold-Ivory Game Wordmark */}
          <h1 className="font-heritage mt-3 bg-gradient-to-b from-[#FFF9E6] via-[#F4C86A] to-[#B07624] bg-clip-text text-5xl font-semibold tracking-[0.18em] text-transparent drop-shadow-[0_10px_32px_rgba(0,0,0,0.92)] sm:text-7xl">
            GEOVAULT
          </h1>

          {/* Concise poetic 1-line game hook */}
          <p className="mt-3 max-w-xl text-balance text-base leading-relaxed text-[#E7DDD0]/92 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] sm:text-lg">
            Đánh thức 24 bảo vật ngàn năm ẩn sâu dưới bốn tầng địa chất của những nền văn minh Việt cổ.
          </p>

          {/* SINGLE MONUMENTAL FORGED-GOLD PLAY CTA */}
          <div className="mt-7 flex flex-col items-center gap-3.5">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="rpg-play-cta btn-press inline-flex items-center justify-center gap-3 px-10 py-4 text-sm font-bold tracking-[0.16em] uppercase text-[#140D05] sm:text-base"
            >
              <Pickaxe className="h-5 w-5" />
              <span>Bắt Đầu Khai Quật</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {/* Quiet diegetic secondary entry links (never competing with primary CTA) */}
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-medium text-[#C8B9A6]">
              <button
                type="button"
                onClick={handleGuestStart}
                className="transition-colors hover:text-[#5EEAD4]"
              >
                Chơi thử ngay (Khách)
              </button>
              <span aria-hidden="true" className="h-1 w-1 rotate-45 bg-[#D4A359]/60" />
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="transition-colors hover:text-[#FDE68A]"
              >
                Tạo tài khoản mới
              </button>
            </div>
          </div>

          {/* Scroll cue */}
          <button
            type="button"
            onClick={() => scrollToAct('act-realms')}
            className="mt-8 inline-flex flex-col items-center gap-1 text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E9080] transition-colors hover:text-[#FDE68A]"
          >
            <span>Khám phá thế giới</span>
            <ChevronDown className="h-4 w-4 animate-bounce text-[#D4A359]" />
          </button>
        </motion.div>
      </section>

      {/* =================================================================== */}
      {/* ACT II: SÂN KHẤU 3 VÙNG ĐẤT — FULL-BLEED INTERACTIVE REALM STAGE   */}
      {/* =================================================================== */}
      <section
        id="act-realms"
        className="relative flex min-h-[96dvh] w-full items-center overflow-hidden border-t border-[#D4A359]/18 py-20 sm:py-24"
      >
        {/* Crossfading full-bleed photorealistic sanctuary backdrop per selected Chapter */}
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={selectedChapter}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: EASE_OUT_CUBIC }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
          >
            <img
              src={activeShowcase.backdrop}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover object-center opacity-55"
            />
          </motion.div>
        </AnimatePresence>

        {/* Cinematic dark gradient scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{
            background:
              'linear-gradient(180deg, #070605 0%, rgba(7,6,5,0.48) 18%, rgba(7,6,5,0.58) 78%, #070605 100%), linear-gradient(90deg, rgba(7,6,5,0.92) 0%, rgba(7,6,5,0.52) 52%, rgba(7,6,5,0.72) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto w-full max-w-[1280px] px-5 sm:px-8">
          {/* Section Header + 3 Interactive Roman Chapter Crest Tabs */}
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono text-[11px] font-semibold tracking-[0.24em] uppercase text-[#D4A359]">
                Màn II · Ba Vùng Đất Huyền Sử
              </p>
              <h2 className="font-heritage mt-2 text-3xl font-semibold text-[#FEF6E4] sm:text-4xl">
                Ba Nền Văn Minh Chôn Vùi Dưới Lòng Núi
              </h2>
            </div>

            {/* 3 Chapter Selector Ribbon */}
            <div
              role="tablist"
              aria-label="Chọn vùng đất di chỉ"
              className="rpg-corner-panel inline-flex w-fit flex-wrap items-center gap-1 p-1.5"
            >
              {CHAPTERS.map((ch) => {
                const isSelected = ch.id === selectedChapter;
                const data = CHAPTER_SHOWCASE_DATA[ch.id];
                return (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      soundSynth.playUiClick();
                      setSelectedChapter(ch.id);
                    }}
                    className={`relative rounded px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isSelected ? 'text-[#FEF6E4]' : 'text-[#A89A89] hover:text-[#EFE6D8]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="landing-chapter-pill"
                        transition={TAB_SPRING}
                        className="absolute inset-0 rounded border border-[#D4A359]/55 bg-[#2A1E11]/90"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-[#D4A359]">{data.roman}</span>
                      <span>{ch.shortNameVi}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Asymmetric Full-Bleed Showcase Content */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedChapter}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.34, ease: EASE_OUT_CUBIC }}
              className="mt-10 grid items-center gap-8 lg:grid-cols-12 lg:gap-10"
            >
              {/* Left Lore & Signature Treasures */}
              <div className="lg:col-span-6">
                <p className="font-mono text-xs tracking-[0.14em] text-[#D4A359]">
                  {activeShowcase.regionVi}
                </p>
                <h3 className="font-heritage mt-2 text-4xl font-semibold leading-tight text-[#FEF6E4] sm:text-5xl">
                  {activeChapterMeta.nameVi}
                </h3>

                <blockquote
                  className="mt-5 border-l-2 pl-4 font-heritage text-base italic leading-relaxed text-[#E7D8C3] sm:text-lg"
                  style={{ borderColor: activeShowcase.accentHex }}
                >
                  {activeShowcase.epigraphVi}
                </blockquote>

                <p className="mt-4 text-sm leading-relaxed text-[#C8B9A6] sm:text-base">
                  {activeChapterMeta.descriptionVi}
                </p>

                {/* Signature Treasures */}
                <div className="mt-6">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.2em] uppercase text-[#9E9080]">
                    Bảo vật tiêu biểu trong lòng di chỉ
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {activeShowcase.signatureRelics.map((relic) => (
                      <span
                        key={relic}
                        className="rounded-md border border-[#D4A359]/30 bg-[#14100C]/85 px-3 py-1.5 text-xs font-medium text-[#F5E6CE]"
                      >
                        {relic}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Depth & Hidden Chests Telemetry Strip */}
                <div className="mt-7 flex flex-wrap items-center gap-6 border-t border-[#E5D5C0]/12 pt-5 font-mono text-xs text-[#B9AA98]">
                  <div>
                    <span className="block text-[10px] uppercase text-[#8A7D6D]">Độ sâu tối đa</span>
                    <span className={`text-base font-semibold ${activeShowcase.accentText}`}>
                      {activeChapterMeta.depthConfig.surfaceY -
                        activeChapterMeta.depthConfig.bedrockMaxY}
                      m
                    </span>
                  </div>
                  <span aria-hidden="true" className="h-7 w-px bg-[#E5D5C0]/12" />
                  <div>
                    <span className="block text-[10px] uppercase text-[#8A7D6D]">Rương cổ ẩn</span>
                    <span className="text-base font-semibold text-[#FEF6E4]">
                      {activeShowcase.chestsCount} Rương / Hầm
                    </span>
                  </div>
                  <span aria-hidden="true" className="h-7 w-px bg-[#E5D5C0]/12" />
                  <div>
                    <span className="block text-[10px] uppercase text-[#8A7D6D]">Bộ sưu tập</span>
                    <span className="text-base font-semibold text-[#FEF6E4]">8 Bảo vật 3D</span>
                  </div>
                </div>
              </div>

              {/* Right Framed Relic Key Art */}
              <div className="lg:col-span-6">
                <div className="rpg-corner-panel group relative overflow-hidden p-2">
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    <img
                      src={activeShowcase.relicArt}
                      alt={activeShowcase.relicAlt}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0907]/85 via-transparent to-transparent"
                    />
                    <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3">
                      <div>
                        <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#D4A359]">
                          Chương {activeShowcase.roman} · {activeChapterMeta.eraSummaryVi}
                        </span>
                        <p className="font-heritage text-lg font-semibold text-[#FEF6E4]">
                          {activeShowcase.signatureRelics[0]}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openAuthModal('login')}
                        className="btn-press inline-flex items-center gap-1.5 rounded border border-[#D4A359]/55 bg-[#19120B]/90 px-3 py-1.5 text-xs font-semibold text-[#FDE68A] hover:border-[#FDE68A]"
                      >
                        <Compass className="h-3.5 w-3.5" />
                        <span>Khám phá</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* =================================================================== */}
      {/* ACT III: SỔ TAY THỰC ĐỊA — EXCAVATION CODEX & 4 STRATA              */}
      {/* =================================================================== */}
      <section
        id="act-codex"
        className="relative overflow-hidden border-t border-[#D4A359]/18 bg-[#0A0806] py-20 sm:py-24"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(ellipse 68% 50% at 15% 15%, rgba(212,163,89,0.09) 0%, transparent 60%), radial-gradient(ellipse 60% 50% at 88% 85%, rgba(45,212,191,0.08) 0%, transparent 60%)',
          }}
        />

        <div className="relative z-10 mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-semibold tracking-[0.24em] uppercase text-[#5EEAD4]">
              Màn III · Sổ Tay Khai Quật Thực Địa
            </p>
            <h2 className="font-heritage mt-2 text-3xl font-semibold text-[#FEF6E4] sm:text-4xl">
              Cơ Chế Đào Hang Voxel &amp; Địa Chất Bốn Tầng
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#B9AA98] sm:text-base">
              Mỗi hòn đảo được bao bọc bởi vỏ Đá Phong Ấn Cấp 4 — bạn phải tìm mạch Đất Bồi lộ thiên, đào sâu theo mạng địa đạo đan chéo và giữ nguyên vẹn bảo vật trước khi đưa về Bảo Tàng.
            </p>
          </div>

          {/* Interactive 4-Stratum Geological Codex */}
          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            {/* Left: Clickable 4-layer geological cross-section stack */}
            <div className="flex flex-col gap-2 lg:col-span-5" role="tablist" aria-label="4 tầng địa chất">
              {STRATA_CODEX.map((st, idx) => {
                const isSelected = idx === selectedStratumIdx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      soundSynth.playUiClick();
                      setSelectedStratumIdx(idx);
                    }}
                    className={`rpg-rail-btn btn-press group flex w-full items-center gap-3.5 px-4 py-3 text-left ${
                      isSelected ? 'border-[#D4A359]/65 bg-[#1B140C]/95' : ''
                    }`}
                  >
                    <span
                      className="h-10 w-10 shrink-0 rounded border border-white/15 shadow-inner"
                      style={{ background: st.swatch }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heritage text-base font-semibold text-[#FEF6E4]">
                          {st.name}
                        </span>
                        <span className="font-mono text-[11px] text-[#9E9080]">{st.depth}</span>
                      </div>
                      <span className="mt-0.5 block text-xs text-[#B5A694]">{st.tool}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Active Stratum Detail + Core Gameplay Loop */}
            <div className="flex flex-col justify-between gap-5 lg:col-span-7">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeStratum.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.24, ease: EASE_OUT_CUBIC }}
                  className="rpg-corner-panel p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="font-mono text-xs font-semibold tracking-[0.18em] uppercase"
                      style={{ color: activeStratum.accent }}
                    >
                      {activeStratum.level} · Độ sâu {activeStratum.depth}
                    </span>
                    <span className="rounded border border-[#D4A359]/30 bg-[#1B140D] px-2.5 py-1 font-mono text-[11px] text-[#FDE68A]">
                      {activeStratum.chestTier}
                    </span>
                  </div>

                  <h3 className="font-heritage mt-2.5 text-2xl font-semibold text-[#FEF6E4] sm:text-3xl">
                    {activeStratum.name}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#C8B9A6] sm:text-base">
                    {activeStratum.desc}
                  </p>

                  <div className="mt-5 flex items-center gap-3 border-t border-[#E5D5C0]/12 pt-4 text-xs text-[#D6C6B0]">
                    <Pickaxe className="h-4 w-4 text-[#D4A359]" />
                    <span>
                      Trang bị khuyên dùng:{' '}
                      <strong className="text-[#FEF6E4]">{activeStratum.tool}</strong>
                    </span>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* 3-Step Core Excavation Loop */}
              <div className="grid gap-3 sm:grid-cols-3">
                {CORE_LOOP_STEPS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.num}
                      className="bento-panel flex flex-col justify-between p-4"
                    >
                      <div className="flex items-center justify-between">
                        <Icon className={`h-4 w-4 ${item.tone}`} />
                        <span className="font-mono text-[11px] font-semibold text-[#7A6E60]">
                          {item.num}
                        </span>
                      </div>
                      <h4 className="font-heritage mt-3 text-base font-semibold text-[#FEF6E4]">
                        {item.title}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#B5A694]">{item.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3 Compact Heritage Game Pillars */}
          <div className="mt-10 grid gap-4 border-t border-[#D4A359]/16 pt-8 md:grid-cols-3">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#5EEAD4]/35 bg-[#0E2421] text-[#5EEAD4]">
                <Landmark className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-heritage text-base font-semibold text-[#FEF6E4]">
                  Đại Bảo Tàng 3D Đi Bộ
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#A89A89]">
                  Tự do bước qua 3 đại sảnh điêu khắc vòm tròn, chiêm ngưỡng 24 cổ vật xoay 360° chuẩn ánh sáng bảo tàng.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4A359]/35 bg-[#1F170E] text-[#FDE68A]">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-heritage text-base font-semibold text-[#FEF6E4]">
                  24 Truyện Sử Liệu 3 Hồi
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#A89A89]">
                  Mỗi cổ vật mang theo biên niên sử riêng có thuyết minh giọng đọc tiếng Việt và thưởng điểm Tri Thức KP.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4A359]/35 bg-[#1F170E] text-[#FDBA74]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-heritage text-base font-semibold text-[#FEF6E4]">
                  Co-op 2–4 Nhà Khảo Cổ
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#A89A89]">
                  Tạo mã phòng cùng bạn bè đào chung một địa đạo Smooth Voxel, chia sẻ ánh sáng đèn hang và nhận rương độc lập.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* ACT IV: CỔNG XUỐNG HẦM -41M — MONUMENTAL FINALE CTA & FOOTER        */}
      {/* =================================================================== */}
      <section
        id="act-abyss"
        className="relative flex min-h-[74dvh] w-full flex-col justify-between overflow-hidden border-t border-[#D4A359]/20"
      >
        <img
          src="/images/backdrops/bg-dong-son.jpg"
          alt=""
          loading="lazy"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 65% 65% at 50% 42%, rgba(212,163,89,0.16) 0%, rgba(7,6,5,0.84) 68%, #070605 100%)',
          }}
        />

        <div className="relative z-10 mx-auto flex flex-1 max-w-2xl flex-col items-center justify-center px-5 py-20 text-center">
          <span className="font-mono text-[11px] font-semibold tracking-[0.28em] uppercase text-[#D4A359]">
            Màn IV · Độ Sâu -41m · Sẵn Sàng Xuất Phát
          </span>
          <h2 className="font-heritage mt-3 text-balance text-3xl font-semibold leading-tight text-[#FEF6E4] sm:text-5xl">
            Cầm Cuốc Lên. Lịch Sử Đang Chờ Dưới Lòng Đất.
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#C8B9A6] sm:text-base">
            Chạy trực tiếp trên trình duyệt WebGL2 ở 60 FPS, tự động lưu tiến trình khảo cổ và mở miễn phí cả chế độ Chơi Đơn lẫn Co-op.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3.5 sm:flex-row">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="rpg-play-cta btn-press inline-flex items-center justify-center gap-3 px-9 py-4 text-sm font-bold tracking-[0.16em] uppercase text-[#140D05]"
            >
              <Pickaxe className="h-5 w-5" />
              <span>Bước Vào Hầm Mỏ</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleGuestStart}
              className="rpg-corner-panel btn-press inline-flex items-center justify-center gap-2 px-6 py-4 text-xs font-semibold tracking-[0.14em] uppercase text-[#99F6E4] hover:border-[#5EEAD4]/60"
            >
              <span>Chơi thử không đăng ký</span>
            </button>
          </div>
        </div>

        {/* Minimalist Pure-Game Footer */}
        <footer className="relative z-10 border-t border-white/[0.06] bg-[#070605]/85">
          <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-3 px-5 py-5 text-[11px] text-[#8A7D6D] sm:flex-row sm:px-8">
            <div className="flex items-center gap-3">
              <GeoVaultLogo size="sm" />
              <span aria-hidden="true" className="h-3 w-px bg-white/10" />
              <span>Kho Tàng Địa Tầng · Di Sản Khảo Cổ Việt Nam</span>
            </div>
            <p className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#75695B]">
              WebGL2 Smooth Voxel · 3 Di Chỉ · 24 Bảo Vật 3D
            </p>
          </div>
        </footer>
      </section>

      {/* On-Demand Obsidian Auth Modal */}
      <AuthModal
        open={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

export default LandingPage;
