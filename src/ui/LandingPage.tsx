/**
 * LandingPage.tsx — Editorial Scroll-Motion Archaeological Descent (0m -> -41m).
 * - Zero heavy 3D WebGL canvas on initial load: ultra-fast, razor-legible obsidian & antique-bronze craft
 * - 5-stage scroll storytelling driven by `motion/react` (`useScroll({ container: scrollRef })`)
 * - Live Stratigraphic Depth Meter (0m -> -41m) synced to scroll progress on desktop
 * - Bespoke museum-grade Vietnamese heritage artworks (`public/images/landing/*.jpg`) with smooth parallax
 * - On-demand glassmorphic `AuthModal` opens cleanly when clicking "Đăng nhập" or "Đăng ký"
 */

import { useRef, useState } from 'react';
import {
  ArrowDown,
  Brush,
  Compass,
  Flame,
  Hammer,
  Landmark,
  LogIn,
  Pickaxe,
  Radar,
  Shield,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  MotionConfig,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { CHAPTERS } from '../data/chapters';
import { useAuthStore } from '../store/authStore';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId } from '../types/game';
import { AuthModal } from './components/AuthModal';
import type { AuthCardTab } from './components/EmbeddedAuthCard';
import { GeoVaultLogo } from './components/GeoVaultLogo';

interface DepthMilestone {
  id: string;
  depthLabel: string;
  depthMeters: number;
  title: string;
  stratum: string;
}

const DEPTH_MILESTONES: readonly DepthMilestone[] = [
  { id: 'stage-hero', depthLabel: '0m', depthMeters: 0, title: 'Mặt đất', stratum: 'Trại Khảo Cổ' },
  { id: 'stage-strata', depthLabel: '-8m', depthMeters: 8, title: 'Địa tầng', stratum: 'Đất Bồi · Đất Nện' },
  { id: 'stage-chapters', depthLabel: '-18m', depthMeters: 18, title: '3 Di chỉ', stratum: 'Đá Vôi Cổ' },
  { id: 'stage-arsenal', depthLabel: '-30m', depthMeters: 30, title: 'Bảo tàng', stratum: 'Tầng Bảo Vật' },
  { id: 'stage-cta', depthLabel: '-41m', depthMeters: 41, title: 'Khởi hành', stratum: 'Đá Phong Ấn' },
];

const GEOLOGICAL_STRATA = [
  {
    level: 'Tầng 1',
    depth: '0m – 10m',
    name: 'Đất Bồi Phù Sa',
    tool: 'Cuốc Sắt Lv.1',
    note: 'Tầng đất tơi xốp gần bề mặt, dễ mở miệng địa đạo và cất giấu các Rương Đồng phổ thông.',
    swatch: 'from-[#8A6743] to-[#63472B]',
    border: 'border-amber-700/40',
  },
  {
    level: 'Tầng 2',
    depth: '10m – 22m',
    name: 'Đất Nện & Gạch Vỡ',
    tool: 'Cuốc Thép Lv.2',
    note: 'Lớp đất pha mảnh gốm nung và gạch cổ nén chặt, đòi hỏi lực cuốc ổn định và đèn pin soi hang.',
    swatch: 'from-[#9A4E2F] to-[#6D331E]',
    border: 'border-orange-700/45',
  },
  {
    level: 'Tầng 3',
    depth: '22m – 34m',
    name: 'Đá Vôi Cổ Đại',
    tool: 'Cuốc Hợp Kim Lv.3',
    note: 'Địa tầng đá trầm tích cứng sâu trong lòng núi, nơi phát tín hiệu Radar của các Rương Bạc Sử Thi.',
    swatch: 'from-[#6D6A64] to-[#464440]',
    border: 'border-stone-600/50',
  },
  {
    level: 'Tầng 4',
    depth: '34m – 41m',
    name: 'Đá Phong Ấn Lõi Sâu',
    tool: 'Cuốc Titan Lv.4 · Bom Địa Chấn',
    note: 'Lớp vỏ cứng nhất bảo vệ Rương Vàng Huyền Thoại Hạng S. Phá mở bằng Cuốc Titan hoặc Bom Địa Chấn.',
    swatch: 'from-[#2A4A49] to-[#17282A]',
    border: 'border-teal-500/40',
  },
] as const;

const EXCAVATION_STEPS = [
  {
    step: '01',
    icon: Radar,
    title: 'Quét Radar 360° tìm tín hiệu',
    desc: 'Phát xung sóng xuyên lòng núi để đo khoảng cách, hướng và độ sâu của rương cổ vật ẩn trong địa đạo.',
    accent: 'text-teal-300',
  },
  {
    step: '02',
    icon: Pickaxe,
    title: 'Đào địa đạo Smooth Voxel',
    desc: 'Vung cuốc khoét xuyên 4 tầng đất đá với hệ thống ánh sáng hang tối, thang dây và đèn cắm tự bố trí.',
    accent: 'text-amber-300',
  },
  {
    step: '03',
    icon: Brush,
    title: 'Bóc Đất Sét bằng Bay & Chổi',
    desc: 'Chạm vỏ đất sét bảo quản thì đổi sang Bay & Chổi nhẹ tay để giữ độ nguyên vẹn 100% — nhận chuẩn Hạng S.',
    accent: 'text-orange-300',
  },
] as const;

const CHAPTER_EDITORIAL: Record<
  ChapterId,
  {
    image: string;
    alt: string;
    depthBadge: string;
    highlights: string[];
    accentText: string;
    accentRing: string;
  }
> = {
  dong_son: {
    image: '/images/landing/chapter-dong-son.jpg',
    alt: 'Hầm khai quật Văn Lang – Đông Sơn với Thạp đồng Đào Thịnh và phù điêu chim Lạc',
    depthBadge: 'Châu thổ Sông Hồng · 16 Rương ẩn',
    highlights: ['Trống Đồng Ngọc Lũ', 'Thạp Đồng Đào Thịnh', 'Dao Găm Cán Tượng Người'],
    accentText: 'text-amber-300',
    accentRing: 'border-amber-400/30',
  },
  cham_pa: {
    image: '/images/landing/chapter-cham-pa.jpg',
    alt: 'Vòm tháp gạch nung Chăm Pa và Vương Miện Vàng trên đài sen sa thạch',
    depthBadge: 'Duyên hải Miền Trung · 16 Rương ẩn',
    highlights: ['Vương Miện Vàng Chăm Pa', 'Đài Thờ Trà Kiệu', 'Phù Điêu Vũ Nữ Apsara'],
    accentText: 'text-orange-300',
    accentRing: 'border-orange-400/30',
  },
  imperial_citadel: {
    image: '/images/landing/chapter-imperial.jpg',
    alt: 'Hầm báu vật Hoàng Thành Cố Đô với Ấn Vàng Rồng Cuộn và bình gốm Chu Đậu',
    depthBadge: 'Kinh thành Thăng Long – Huế · 17 Rương ẩn',
    highlights: ['Ấn Vàng Hoàng Đế Rồng Cuộn', 'Bình Gốm Hoa Lam Chu Đậu', 'Ngọc Tỷ Triều Đình'],
    accentText: 'text-teal-300',
    accentRing: 'border-teal-400/30',
  },
};

function getStratumLabel(depthMeters: number): string {
  if (depthMeters < 4) return 'Trại Khảo Cổ';
  if (depthMeters < 14) return 'Đất Bồi Phù Sa';
  if (depthMeters < 24) return 'Đất Nện & Gạch Vỡ';
  if (depthMeters < 34) return 'Đá Vôi Cổ Đại';
  return 'Đá Phong Ấn';
}

export function LandingPage() {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const loginAsGuest = useAuthStore((s) => s.loginAsGuest);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthCardTab>('login');
  const [currentDepth, setCurrentDepth] = useState(0);
  const [headerElevated, setHeaderElevated] = useState(false);

  const { scrollYProgress } = useScroll({ container: scrollRef });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });

  // Smooth parallax transforms for Hero artwork & decorative drum ring
  const heroImageY = useTransform(scrollYProgress, [0, 0.28], [0, 96]);
  const heroImageScale = useTransform(scrollYProgress, [0, 0.28], [1.03, 1.12]);
  const drumRotate = useTransform(scrollYProgress, [0, 1], [0, 75]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    const meters = Math.round(latest * 41);
    setCurrentDepth((prev) => (prev === meters ? prev : meters));
    const elevated = latest > 0.015;
    setHeaderElevated((prev) => (prev === elevated ? prev : elevated));
  });

  const openAuth = (tab: AuthCardTab) => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const handleGuestPlay = () => {
    const res = loginAsGuest();
    if (res.ok) {
      useGameStore.getState().setShowHubIntro(true);
    }
  };

  const scrollToSection = (id: string) => {
    const el = scrollRef.current?.querySelector(`#${id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Trigger scroll reveals promptly as elements enter the scroll container (prevents blank gaps at -18m)
  const revealViewport = {
    once: true,
    amount: 0.05,
    margin: '0px 0px 80px 0px',
    root: scrollRef,
  } as const;

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={scrollRef}
        className="relative h-full w-full overflow-x-hidden overflow-y-auto scroll-smooth bg-[#090706] text-stone-100"
      >
        {/* Subtle Fixed Obsidian Texture & Ambient Depth Gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              'radial-gradient(60% 45% at 75% 18%, rgba(212,163,89,0.08), transparent 70%), radial-gradient(50% 40% at 15% 65%, rgba(45,212,191,0.045), transparent 72%)',
          }}
        />

        {/* Subtle Scroll-Linked Ngọc Lũ Bronze Drum SVG Watermark in top-right atmosphere */}
        <motion.div
          aria-hidden="true"
          style={{ rotate: drumRotate }}
          className="pointer-events-none fixed -top-44 -right-44 z-0 h-[540px] w-[540px] opacity-[0.06]"
        >
          <svg viewBox="0 0 400 400" className="h-full w-full text-amber-300" fill="none">
            <circle cx="200" cy="200" r="192" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="200" cy="200" r="168" stroke="currentColor" strokeWidth="0.9" strokeDasharray="6 6" />
            <circle cx="200" cy="200" r="134" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="200" cy="200" r="96" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 5" />
            <circle cx="200" cy="200" r="56" stroke="currentColor" strokeWidth="1.2" />
            {Array.from({ length: 14 }).map((_, i) => {
              const angle = (i * 360) / 14;
              return (
                <polygon
                  key={angle}
                  points="200,152 206,184 200,200 194,184"
                  fill="currentColor"
                  opacity="0.7"
                  transform={`rotate(${angle} 200 200)`}
                />
              );
            })}
          </svg>
        </motion.div>

        {/* STICKY TOP NAVIGATION BAR */}
        <header
          className={`sticky top-0 z-40 w-full transition-colors duration-300 ${
            headerElevated
              ? 'border-b border-[#D4A359]/18 bg-[#0A0806]/92 backdrop-blur-xl'
              : 'border-b border-transparent bg-gradient-to-b from-[#0A0806]/90 to-transparent'
          }`}
        >
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
            <button
              type="button"
              onClick={() => scrollToSection('stage-hero')}
              className="shrink-0 text-left focus:outline-none"
              aria-label="GeoVault về đầu trang"
            >
              <GeoVaultLogo size="sm" />
            </button>

            <nav aria-label="Điều hướng trang chủ" className="hidden items-center gap-7 md:flex">
              <button
                type="button"
                onClick={() => scrollToSection('stage-strata')}
                className="whitespace-nowrap text-sm font-medium text-[#B5A694] transition-colors duration-200 hover:text-[#FDE68A]"
              >
                4 Tầng Địa Chất
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('stage-chapters')}
                className="whitespace-nowrap text-sm font-medium text-[#B5A694] transition-colors duration-200 hover:text-[#FDE68A]"
              >
                3 Chương Di Chỉ
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('stage-arsenal')}
                className="whitespace-nowrap text-sm font-medium text-[#B5A694] transition-colors duration-200 hover:text-[#FDE68A]"
              >
                Công Cụ &amp; Bảo Tàng
              </button>
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4A359]/30 bg-stone-950/75 px-3 py-1.5 text-xs font-semibold text-amber-100 transition-colors duration-200 hover:border-amber-400/75 hover:bg-stone-900 sm:px-3.5 sm:py-2"
              >
                <LogIn className="h-3.5 w-3.5 text-amber-300" />
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => openAuth('register')}
                className="bronze-sheen inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300/60 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 px-3.5 py-1.5 text-xs font-bold text-stone-950 shadow-md shadow-amber-500/20 transition-[filter,transform] duration-200 hover:brightness-110 sm:px-4 sm:py-2"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Đăng ký
              </button>
            </div>
          </div>

          {/* Smooth 60 FPS Scroll-Depth Progress Hairline */}
          <motion.div
            aria-hidden="true"
            style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
            className="h-[2px] w-full bg-gradient-to-r from-amber-500 via-amber-300 to-teal-300"
          />
        </header>

        {/* FLOATING RIGHT STRATIGRAPHIC DEPTH METER (Desktop xl+, tucked cleanly in right safe gutter) */}
        <aside
          aria-label="Thanh đo độ sâu khai quật"
          className="fixed top-1/2 right-4 z-30 hidden w-[118px] -translate-y-1/2 flex-col items-end gap-2.5 xl:flex"
        >
          <div className="w-full rounded-xl border border-[#D4A359]/22 bg-[#0D0A08]/90 px-2.5 py-2 text-right backdrop-blur-md">
            <div className="text-[10px] font-medium text-[#A89A89]">Độ sâu hiện tại</div>
            <div className="font-heritage text-xl leading-tight font-bold text-amber-300 tabular-nums">
              {currentDepth === 0 ? '0m' : `-${currentDepth}m`}
            </div>
            <div className="truncate text-[11px] font-medium text-teal-300">
              {getStratumLabel(currentDepth)}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 pr-0.5">
            {DEPTH_MILESTONES.map((m) => {
              const active = Math.abs(currentDepth - m.depthMeters) <= 6;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => scrollToSection(m.id)}
                  className="group flex items-center gap-2 whitespace-nowrap text-right focus:outline-none"
                >
                  <span
                    className={`text-[11px] font-medium tabular-nums transition-colors duration-200 ${
                      active ? 'text-amber-200' : 'text-stone-500 group-hover:text-stone-300'
                    }`}
                  >
                    {m.depthLabel} · {m.title}
                  </span>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full transition-[transform,background-color,box-shadow] duration-200 ${
                      active
                        ? 'scale-125 bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.85)]'
                        : 'bg-stone-700 group-hover:bg-amber-300/70'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </aside>

        {/* ==================================================================== */}
        {/* STAGE 1 (0m): FULL-BLEED EDITORIAL HERO WITH PARALLAX ARTWORK        */}
        {/* ==================================================================== */}
        <section
          id="stage-hero"
          className="relative z-10 flex min-h-[calc(100svh-58px)] w-full items-center overflow-hidden"
        >
          {/* Parallax Hero Artwork (Ngọc Lũ Bronze Drum on Obsidian Basalt) */}
          <motion.div
            aria-hidden="true"
            style={{ y: heroImageY, scale: heroImageScale }}
            className="pointer-events-none absolute inset-0"
          >
            <img
              src="/images/landing/hero-ngoc-lu.jpg"
              alt="Trống Đồng Ngọc Lũ nổi lên từ tầng đá bazan dưới ánh đèn bảo tàng"
              className="h-full w-full object-cover object-right opacity-90 sm:object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, #090706 0%, rgba(9,7,6,0.92) 34%, rgba(9,7,6,0.45) 60%, rgba(9,7,6,0.22) 100%), linear-gradient(180deg, rgba(9,7,6,0.55) 0%, transparent 25%, transparent 72%, #090706 100%)',
              }}
            />
          </motion.div>

          <div className="relative z-10 mx-auto w-full max-w-6xl px-5 py-7 sm:px-8 sm:py-10 lg:py-8 xl:pr-36 2xl:pr-8">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-2xl space-y-4 sm:space-y-5"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D4A359]/30 bg-[#0D0A08]/80 px-3 py-1 text-xs font-semibold text-amber-200 backdrop-blur-md">
                <Compass className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                <span>Hành trình khảo cổ di sản Việt Nam · Độ sâu 0m → -41m</span>
              </div>

              <h1 className="font-heritage max-w-xl text-3xl leading-[1.06] font-bold tracking-tight text-[#FEF6E4] sm:text-5xl lg:text-[54px]">
                Đánh thức kho tàng ngàn năm dưới lòng đất Việt
              </h1>

              <p className="max-w-lg text-sm leading-relaxed text-[#CFC3B4] sm:text-base">
                Tự tay đào xuyên 4 tầng địa chất, dò Radar 360° tìm rương ẩn, bóc tách đất sét bằng
                Bay &amp; Chổi để phục dựng 24 bảo vật trong Đại Bảo Tàng của riêng bạn.
              </p>

              {/* Primary CTA Row — single crisp horizontal row at >= sm (1280x720 zero wrapping) */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1 sm:flex-nowrap sm:gap-3">
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="bronze-sheen inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-amber-300/65 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 px-5 py-3 text-sm font-bold text-stone-950 shadow-xl shadow-amber-500/20 transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.99]"
                >
                  <LogIn className="h-4 w-4" />
                  Đăng nhập &amp; Khai quật
                </button>

                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#D4A359]/35 bg-[#120E0B]/85 px-4 py-3 text-sm font-semibold text-amber-100 backdrop-blur-md transition-colors duration-200 hover:border-amber-400 hover:bg-stone-900"
                >
                  <UserPlus className="h-4 w-4 text-amber-300" />
                  Đăng ký
                </button>

                <button
                  type="button"
                  onClick={handleGuestPlay}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-400/30 bg-teal-950/35 px-3.5 py-3 text-xs font-semibold text-teal-200 backdrop-blur-md transition-colors duration-200 hover:border-teal-400/70 hover:bg-teal-950/65 sm:text-sm"
                >
                  <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                  Chơi thử (Khách)
                </button>
              </div>

              {/* Quiet Key Facts Strip */}
              <div className="grid max-w-md grid-cols-3 gap-3 border-t border-[#D4A359]/18 pt-4 sm:gap-4">
                <div>
                  <div className="font-heritage text-xl font-bold text-amber-200 tabular-nums sm:text-2xl">
                    3 Di chỉ
                  </div>
                  <div className="text-xs text-[#A89A89]">Đông Sơn · Chăm Pa · Cố Đô</div>
                </div>
                <div>
                  <div className="font-heritage text-xl font-bold text-amber-200 tabular-nums sm:text-2xl">
                    24 Cổ vật
                  </div>
                  <div className="text-xs text-[#A89A89]">Chuẩn bảo tàng Hạng S</div>
                </div>
                <div>
                  <div className="font-heritage text-xl font-bold text-teal-300 tabular-nums sm:text-2xl">
                    Co-op 2–4
                  </div>
                  <div className="text-xs text-[#A89A89]">Cùng đào, rương độc lập</div>
                </div>
              </div>
            </motion.div>

            {/* Bottom Scroll Cue — stays clearly above the 720px fold */}
            <motion.button
              type="button"
              onClick={() => scrollToSection('stage-strata')}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.5 }}
              className="mt-6 inline-flex items-center gap-2 text-xs font-medium text-[#A89A89] transition-colors duration-200 hover:text-amber-200 lg:mt-7"
            >
              <span className="inline-flex h-7 w-7 animate-bounce items-center justify-center rounded-full border border-[#D4A359]/30 bg-stone-950/70 text-amber-300">
                <ArrowDown className="h-3.5 w-3.5" />
              </span>
              <span>Cuộn xuống để đào sâu qua 4 tầng địa chất</span>
            </motion.button>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* STAGE 2 (-8m): 4 TẦNG ĐỊA CHẤT & VÒNG LẶP KHAI QUẬT                  */}
        {/* ==================================================================== */}
        <section
          id="stage-strata"
          className="relative z-10 border-t border-[#D4A359]/14 bg-gradient-to-b from-[#090706] via-[#110D0A] to-[#0D0A08] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8 xl:pr-36 2xl:pr-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={revealViewport}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-2xl space-y-3"
            >
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 tabular-nums">
                <span className="h-px w-8 bg-amber-400/70" />
                <span>ĐỘ SÂU -8M · MẶT CẮT ĐỊA CHẤT</span>
              </div>
              <h2 className="font-heritage text-3xl leading-tight font-bold text-[#FEF6E4] sm:text-5xl">
                Càng đào sâu vào lõi núi, địa tầng càng khắc nghiệt
              </h2>
              <p className="text-sm leading-relaxed text-[#A89A89] sm:text-base">
                Mỗi hòn đảo khảo cổ được kiến tạo từ 4 lớp đất đá thật với độ cứng tăng dần. Nâng
                cấp dụng cụ đúng lúc để chạm tới những hầm bảo vật cổ nhất.
              </p>
            </motion.div>

            {/* 4 Animated Geological Strata Bands */}
            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {GEOLOGICAL_STRATA.map((stratum, index) => (
                <motion.article
                  key={stratum.name}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={revealViewport}
                  transition={{
                    duration: 0.42,
                    delay: index * 0.04,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{ y: -4 }}
                  className={`heritage-stone-card rounded-2xl border p-5 ${stratum.border}`}
                >
                  <div className={`mb-4 h-2 w-full rounded-full bg-gradient-to-r ${stratum.swatch}`} />
                  <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                    <span className="text-amber-300">{stratum.level}</span>
                    <span className="text-[#A89A89]">{stratum.depth}</span>
                  </div>
                  <h3 className="font-heritage mt-2 text-2xl font-bold text-[#FEF6E4]">
                    {stratum.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#A89A89]">{stratum.note}</p>
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950/80 px-2.5 py-1 text-[11px] font-medium text-stone-200">
                    <Pickaxe className="h-3 w-3 text-amber-400" />
                    <span>{stratum.tool}</span>
                  </div>
                </motion.article>
              ))}
            </div>

            {/* 3-Step Signature Excavation Loop */}
            <div className="mt-10 grid grid-cols-1 divide-y divide-[#D4A359]/16 overflow-hidden rounded-2xl border border-[#D4A359]/18 bg-[#120E0B]/85 md:grid-cols-3 md:divide-x md:divide-y-0">
              {EXCAVATION_STEPS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div
                    key={item.step}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={revealViewport}
                    transition={{ duration: 0.42, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    className="p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4A359]/25 bg-stone-950/90">
                        <Icon className={`h-5 w-5 ${item.accent}`} />
                      </span>
                      <span className="font-heritage text-2xl font-bold text-stone-600 tabular-nums">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#FEF6E4]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#A89A89]">{item.desc}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* STAGE 3 (-18m): 3 CHƯƠNG DI CHỈ LỊCH SỬ VIỆT NAM                     */}
        {/* ==================================================================== */}
        <section
          id="stage-chapters"
          className="relative z-10 border-t border-[#D4A359]/14 bg-gradient-to-b from-[#0D0A08] via-[#120E0B] to-[#0A0807] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8 xl:pr-36 2xl:pr-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={revealViewport}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-2xl space-y-3"
            >
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 tabular-nums">
                <span className="h-px w-8 bg-teal-400/70" />
                <span>ĐỘ SÂU -18M · 3 DI CHỈ LỊCH SỬ</span>
              </div>
              <h2 className="font-heritage text-3xl leading-tight font-bold text-[#FEF6E4] sm:text-5xl">
                Ba nền văn minh lớn qua hàng nghìn năm lịch sử
              </h2>
              <p className="text-sm leading-relaxed text-[#A89A89] sm:text-base">
                Tích lũy Điểm Tri Thức (KP) qua từng cuộc khai quật để mở khóa hành trình từ thời
                đại đúc đồng Văn Lang tới tháp gạch Chăm Pa và Hoàng Thành Cố Đô.
              </p>
            </motion.div>

            <div className="mt-10 space-y-10 sm:space-y-12">
              {CHAPTERS.map((chapter, idx) => {
                const ed = CHAPTER_EDITORIAL[chapter.id];
                const reversed = idx % 2 === 1;
                return (
                  <motion.article
                    key={chapter.id}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={revealViewport}
                    transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                    className={`grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8 ${
                      reversed ? 'lg:[&>*:first-child]:order-2' : ''
                    }`}
                  >
                    {/* Bespoke Museum Artwork Frame */}
                    <div className="lg:col-span-7">
                      <div
                        className={`group relative overflow-hidden rounded-2xl border ${ed.accentRing} bg-stone-950 shadow-[0_24px_60px_rgba(0,0,0,0.65)]`}
                      >
                        <img
                          src={ed.image}
                          alt={ed.alt}
                          loading="lazy"
                          className="aspect-[16/9] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090706]/80 via-transparent to-transparent" />
                        <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-[#D4A359]/25 bg-[#090706]/80 px-3 py-1 text-xs font-medium text-stone-200 backdrop-blur-md">
                          <span className={`font-bold tabular-nums ${ed.accentText}`}>
                            Chương 0{idx + 1}
                          </span>
                          <span className="text-stone-600">·</span>
                          <span>{ed.depthBadge}</span>
                        </div>
                      </div>
                    </div>

                    {/* Concise Editorial Copy */}
                    <div className="space-y-3.5 lg:col-span-5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-semibold ${ed.accentText}`}>
                          {chapter.eraSummaryVi}
                        </span>
                        <span className="rounded-full border border-stone-800 bg-stone-950 px-2.5 py-0.5 font-semibold text-stone-300 tabular-nums">
                          {chapter.unlockKp === 0 ? 'Mở sẵn từ đầu' : `Mở khóa ${chapter.unlockKp} KP`}
                        </span>
                      </div>

                      <h3 className="font-heritage text-3xl font-bold text-[#FEF6E4] sm:text-4xl">
                        {chapter.shortNameVi}
                      </h3>

                      <p className="text-sm leading-relaxed text-[#CFC3B4] sm:text-base">
                        {chapter.descriptionVi}
                      </p>

                      <div className="pt-1">
                        <div className="mb-2 text-xs font-medium text-[#A89A89]">
                          Bảo vật tiêu biểu chờ phục dựng:
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {ed.highlights.map((artifact) => (
                            <span
                              key={artifact}
                              className="rounded-lg border border-[#D4A359]/20 bg-stone-950/90 px-3 py-1.5 text-xs font-medium text-amber-100"
                            >
                              {artifact}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* STAGE 4 (-30m): CÔNG CỤ THỰC ĐỊA, CO-OP & ĐẠI BẢO TÀNG 3D            */}
        {/* ==================================================================== */}
        <section
          id="stage-arsenal"
          className="relative z-10 border-t border-[#D4A359]/14 bg-gradient-to-b from-[#0A0807] via-[#0F0C09] to-[#090706] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8 xl:pr-36 2xl:pr-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={revealViewport}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-2xl space-y-3"
            >
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 tabular-nums">
                <span className="h-px w-8 bg-amber-400/70" />
                <span>ĐỘ SÂU -30M · HỆ SINH THÁI KHẢO CỔ</span>
              </div>
              <h2 className="font-heritage text-3xl leading-tight font-bold text-[#FEF6E4] sm:text-5xl">
                Từ xưởng rèn thực địa đến Đại Bảo Tàng di sản
              </h2>
              <p className="text-sm leading-relaxed text-[#A89A89] sm:text-base">
                Mọi chuyến khai quật đều mang về cổ vật thật, kinh nghiệm và điểm phục chế để nâng
                tầm trang bị lẫn không gian trưng bày của bạn.
              </p>
            </motion.div>

            {/* Clean 2x2 Bento Grid (safely padded from floating depth rail on xl+) */}
            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={revealViewport}
                transition={{ duration: 0.42 }}
                className="heritage-stone-card rounded-2xl p-6 sm:p-7"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-amber-300">
                  <Hammer className="h-5 w-5" />
                </div>
                <h3 className="font-heritage mt-4 text-2xl font-bold text-[#FEF6E4]">
                  5 Trang bị chuyên dụng nâng cấp Lv.1 → Lv.5
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A89A89]">
                  Rèn Cuốc Khai Quật, Bay &amp; Chổi tinh xảo, Radar Địa Tầng 360°, Đèn Pin hầm sâu
                  và Ba Lô chứa rương bằng điểm RF ngay tại Kho Vật Phẩm.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={revealViewport}
                transition={{ duration: 0.42, delay: 0.04 }}
                className="heritage-stone-card rounded-2xl p-6 sm:p-7"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-orange-400/30 bg-orange-500/10 text-orange-300">
                  <Flame className="h-5 w-5" />
                </div>
                <h3 className="font-heritage mt-4 text-2xl font-bold text-[#FEF6E4]">
                  6 Vật tư sinh tồn trong lòng núi tối
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A89A89]">
                  Cắm Đèn Hang thắp sáng hầm tối, thả Thang Dây leo vách cao, xịt Sơn đánh dấu ngã
                  rẽ và kích nổ Bom Địa Chấn mở đường xuyên qua Đá Phong Ấn.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={revealViewport}
                transition={{ duration: 0.42, delay: 0.08 }}
                className="heritage-stone-card rounded-2xl p-6 sm:p-7"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-teal-400/30 bg-teal-500/10 text-teal-300">
                  <Landmark className="h-5 w-5" />
                </div>
                <h3 className="font-heritage mt-4 text-2xl font-bold text-[#FEF6E4]">
                  Đại Bảo Tàng 3D trưng bày 24 bảo vật
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A89A89]">
                  Tự do bước đi trong Đại Sảnh mái vòm 16 sườn đồng, chiêm ngưỡng từng cổ vật điêu
                  khắc Blender dưới tủ kính rọi sáng và đọc thẻ sử liệu tương tác.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={revealViewport}
                transition={{ duration: 0.42, delay: 0.12 }}
                className="heritage-stone-card rounded-2xl p-6 sm:p-7"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/10 text-amber-300">
                  <Users className="h-5 w-5" />
                </div>
                <h3 className="font-heritage mt-4 text-2xl font-bold text-[#FEF6E4]">
                  Đội khai quật Co-op 2–4 người
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A89A89]">
                  Cùng bạn bè mở chung một địa đạo Smooth Voxel theo thời gian thực. Mọi rương cổ
                  vật đều có phần thưởng độc lập — ai chạm tay cũng nhận trọn di sản.
                </p>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ==================================================================== */}
        {/* STAGE 5 (-41m): TẦNG ĐÁ GỐC · FINALE CTA & FOOTER                    */}
        {/* ==================================================================== */}
        <section id="stage-cta" className="relative z-10 pt-8 pb-16 sm:pb-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8 xl:pr-36 2xl:pr-8">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={revealViewport}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="heritage-stone-card corner-filigree rounded-3xl px-6 py-12 text-center sm:px-12 sm:py-14"
            >
              <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-950/40 px-3.5 py-1 text-xs font-semibold text-teal-200 tabular-nums">
                <Shield className="h-3.5 w-3.5 text-teal-300" />
                <span>ĐỘ SÂU -41M · TẦNG ĐÁ PHONG ẤN</span>
              </div>

              <h2 className="font-heritage mx-auto mt-5 max-w-2xl text-3xl leading-tight font-bold text-[#FEF6E4] sm:text-5xl">
                Sẵn sàng cầm cuốc mở địa đạo đầu tiên?
              </h2>

              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#CFC3B4] sm:text-base">
                Đăng nhập để đồng bộ bộ sưu tập 24 cổ vật, hoặc vào thẳng với tài khoản Khách lưu cục
                bộ ngay trên trình duyệt của bạn.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="bronze-sheen inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-amber-300/65 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 px-6 py-3 text-sm font-bold text-stone-950 shadow-xl shadow-amber-500/20 transition-[filter,transform] duration-200 hover:brightness-110"
                >
                  <LogIn className="h-4 w-4" />
                  Đăng nhập ngay
                </button>

                <button
                  type="button"
                  onClick={() => openAuth('register')}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-[#D4A359]/35 bg-stone-950/90 px-5 py-3 text-sm font-semibold text-amber-100 transition-colors duration-200 hover:border-amber-400 hover:bg-stone-900"
                >
                  <UserPlus className="h-4 w-4 text-amber-300" />
                  Đăng ký tài khoản
                </button>

                <button
                  type="button"
                  onClick={handleGuestPlay}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-teal-400/35 bg-teal-950/40 px-5 py-3 text-xs font-semibold text-teal-200 transition-colors duration-200 hover:border-teal-400/75 hover:bg-teal-950/70 sm:text-sm"
                >
                  <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                  Chơi nhanh (Khách)
                </button>
              </div>
            </motion.div>

            <footer className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-stone-800/80 pt-6 text-xs text-stone-500 sm:flex-row">
              <GeoVaultLogo size="sm" />
              <p>GeoVault · Khảo cổ học di sản Việt Nam · Bảo tàng 3D &amp; Smooth Voxel</p>
            </footer>
          </div>
        </section>

        {/* ON-DEMAND GLASSMORPHIC AUTH MODAL */}
        <AuthModal
          open={authModalOpen}
          initialTab={authModalTab}
          onClose={() => setAuthModalOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}

export default LandingPage;
