/**
 * Special Chest Extracted Celebration Overlay ("NHẬN ĐƯỢC RƯƠNG ĐẶC BIỆT!")
 * - Non-blocking (`pointer-events-none`, z-40), never steals Pointer Lock.
 * - Carved obsidian & engraved bronze craft (`.heritage-stone-card`, `.corner-filigree`, `.bronze-sheen`).
 * - 3 custom engraved SVG treasure chests tailored to common_chest, rare_chest & royal_chest.
 * - Auto-dismisses smoothly after 3800ms (respects `prefers-reduced-motion`).
 */

import { memo, useEffect, useId, useState } from 'react';
import { Award, Backpack, Sparkles } from 'lucide-react';
import { CHEST_TIER_DROP_TABLES, QUALITY_GRADE_RULES } from '../../data/dropTables';
import { useGameStore } from '../../store/useGameStore';
import type { ChestTier, QualityGrade } from '../../types/game';

const CELEBRATION_DURATION_MS = 3800;
const FADE_OUT_MS = 450;

const SUN_RAYS_14 = Array.from({ length: 14 }, (_, i) => (i * 360) / 14);

const TIER_THEME: Record<
  ChestTier,
  {
    accentHex: string;
    glowRgba: string;
    pillCls: string;
    raysCss: string;
  }
> = {
  common_chest: {
    accentHex: '#D4A359',
    glowRgba: 'rgba(212, 163, 89, 0.36)',
    pillCls: 'border-[#D4A359]/55 bg-[#D4A359]/15 text-amber-200',
    raysCss:
      'conic-gradient(from 0deg, transparent 0deg, rgba(212,163,89,0.5) 14deg, transparent 30deg, transparent 60deg, rgba(245,158,11,0.35) 74deg, transparent 90deg, transparent 120deg, rgba(212,163,89,0.45) 136deg, transparent 152deg, transparent 180deg, rgba(212,163,89,0.5) 194deg, transparent 210deg, transparent 240deg, rgba(245,158,11,0.35) 254deg, transparent 270deg, transparent 300deg, rgba(212,163,89,0.45) 316deg, transparent 332deg, transparent 360deg)',
  },
  rare_chest: {
    accentHex: '#2DD4BF',
    glowRgba: 'rgba(45, 212, 191, 0.36)',
    pillCls: 'border-[#2DD4BF]/60 bg-[#2DD4BF]/15 text-teal-200',
    raysCss:
      'conic-gradient(from 0deg, transparent 0deg, rgba(45,212,191,0.55) 14deg, transparent 30deg, transparent 60deg, rgba(212,163,89,0.35) 74deg, transparent 90deg, transparent 120deg, rgba(45,212,191,0.45) 136deg, transparent 152deg, transparent 180deg, rgba(45,212,191,0.55) 194deg, transparent 210deg, transparent 240deg, rgba(212,163,89,0.35) 254deg, transparent 270deg, transparent 300deg, rgba(45,212,191,0.45) 316deg, transparent 332deg, transparent 360deg)',
  },
  royal_chest: {
    accentHex: '#FBBF24',
    glowRgba: 'rgba(251, 191, 36, 0.45)',
    pillCls: 'border-amber-300/75 bg-amber-400/20 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.35)]',
    raysCss:
      'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.65) 12deg, transparent 28deg, transparent 58deg, rgba(45,212,191,0.38) 70deg, transparent 86deg, transparent 120deg, rgba(254,243,199,0.55) 134deg, transparent 150deg, transparent 180deg, rgba(251,191,36,0.65) 192deg, transparent 208deg, transparent 240deg, rgba(45,212,191,0.38) 252deg, transparent 268deg, transparent 300deg, rgba(254,243,199,0.55) 314deg, transparent 330deg, transparent 360deg)',
  },
};

const GRADE_STYLE: Record<QualityGrade, string> = {
  S: 'border-amber-300 bg-gradient-to-r from-amber-300 to-amber-500 text-stone-950 shadow-[0_0_18px_rgba(251,191,36,0.55)]',
  A: 'border-emerald-400/70 bg-emerald-400/20 text-emerald-200',
  B: 'border-stone-400/50 bg-stone-700/40 text-stone-200',
};

function EngravedChestSvg({ tier }: { tier: ChestTier }) {
  const uid = useId().replace(/:/g, '');
  const bodyGrad = `chest-body-${uid}`;
  const bandGrad = `chest-band-${uid}`;
  const lidGrad = `chest-lid-${uid}`;

  if (tier === 'royal_chest') {
    // Bảo Rương Hoàng Kim Chạm Rồng + 14-ray Ngọc Lũ sun clasp
    return (
      <svg viewBox="0 0 140 116" className="h-24 w-28 drop-shadow-[0_10px_22px_rgba(251,191,36,0.38)]" aria-hidden="true">
        <defs>
          <linearGradient id={bodyGrad} x1="16" y1="36" x2="124" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9A6E2B" />
            <stop offset="45%" stopColor="#5C3C14" />
            <stop offset="100%" stopColor="#2E1C09" />
          </linearGradient>
          <linearGradient id={lidGrad} x1="20" y1="14" x2="120" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="40%" stopColor="#D4A359" />
            <stop offset="100%" stopColor="#7C531D" />
          </linearGradient>
          <linearGradient id={bandGrad} x1="0" y1="16" x2="140" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
        </defs>

        {/* Sculpted royal feet */}
        <path d="M22 98 L34 98 L31 108 L19 108 Z" fill={`url(#${bandGrad})`} />
        <path d="M106 98 L118 98 L121 108 L109 108 Z" fill={`url(#${bandGrad})`} />
        {/* Stepped plinth */}
        <rect x="16" y="92" width="108" height="8" rx="2" fill={`url(#${bandGrad})`} />

        {/* Arched imperial lid */}
        <path
          d="M18 52 C18 24, 34 14, 70 14 C106 14, 122 24, 122 52 Z"
          fill={`url(#${lidGrad})`}
          stroke="#FEF3C7"
          strokeOpacity="0.6"
          strokeWidth="1.5"
        />
        {/* Chest body */}
        <rect
          x="18"
          y="52"
          width="104"
          height="42"
          rx="4"
          fill={`url(#${bodyGrad})`}
          stroke={`url(#${bandGrad})`}
          strokeWidth="2.2"
        />

        {/* Dragon scroll relief trim */}
        <path
          d="M28 73 Q40 62 52 73 Q40 84 28 73 Z M88 73 Q100 62 112 73 Q100 84 88 73 Z"
          stroke="#F5DFA8"
          strokeOpacity="0.55"
          strokeWidth="1.4"
          fill="none"
        />

        {/* Vertical ornate gold straps */}
        <rect x="33" y="18" width="9" height="78" rx="2" fill={`url(#${bandGrad})`} />
        <rect x="98" y="18" width="9" height="78" rx="2" fill={`url(#${bandGrad})`} />
        {/* Center seam bar */}
        <rect x="16" y="49" width="108" height="7" rx="2" fill={`url(#${bandGrad})`} />

        {/* 14-Ray Ngọc Lũ Sun Medallion Clasp */}
        <circle cx="70" cy="56" r="15" fill="#17120E" stroke="#FEF3C7" strokeWidth="1.8" />
        {SUN_RAYS_14.map((deg) => (
          <polygon
            key={deg}
            points="70,43 71.5,51 68.5,51"
            fill="#FBBF24"
            transform={`rotate(${deg} 70 56)`}
          />
        ))}
        <circle cx="70" cy="56" r="5" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1" />
        <circle cx="70" cy="56" r="2" fill="#2DD4BF" />
      </svg>
    );
  }

  if (tier === 'rare_chest') {
    // Rương Sơn Mài Khảm Bạc & Ngọc Đông Sơn
    return (
      <svg viewBox="0 0 140 116" className="h-24 w-28 drop-shadow-[0_10px_22px_rgba(45,212,191,0.34)]" aria-hidden="true">
        <defs>
          <linearGradient id={bodyGrad} x1="18" y1="48" x2="122" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#991B1B" />
            <stop offset="55%" stopColor="#6B1414" />
            <stop offset="100%" stopColor="#3B0B0B" />
          </linearGradient>
          <linearGradient id={lidGrad} x1="18" y1="18" x2="122" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#5C1010" />
          </linearGradient>
          <linearGradient id={bandGrad} x1="20" y1="18" x2="120" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F1F5F9" />
            <stop offset="50%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
        </defs>

        {/* Curved lacquer lid */}
        <path
          d="M20 52 C20 26, 36 18, 70 18 C104 18, 120 26, 120 52 Z"
          fill={`url(#${lidGrad})`}
          stroke={`url(#${bandGrad})`}
          strokeWidth="2"
        />
        {/* Lacquer body */}
        <rect
          x="20"
          y="52"
          width="100"
          height="44"
          rx="5"
          fill={`url(#${bodyGrad})`}
          stroke={`url(#${bandGrad})`}
          strokeWidth="2"
        />

        {/* Sculpted silver bands */}
        <rect x="34" y="21" width="9" height="75" rx="1.5" fill={`url(#${bandGrad})`} />
        <rect x="97" y="21" width="9" height="75" rx="1.5" fill={`url(#${bandGrad})`} />
        <rect x="18" y="49" width="104" height="6" rx="2" fill={`url(#${bandGrad})`} />

        {/* Glowing Đông Sơn Jade Cabochon Lock */}
        <rect x="57" y="44" width="26" height="24" rx="6" fill="#0F172A" stroke="#E2E8F0" strokeWidth="1.6" />
        <ellipse cx="70" cy="56" rx="7.5" ry="8.5" fill="#2DD4BF" stroke="#CCFBF1" strokeWidth="1.2" />
        <ellipse cx="68" cy="53" rx="2.5" ry="3.2" fill="#F0FDFA" fillOpacity="0.7" />
      </svg>
    );
  }

  // common_chest: Rương Gỗ Lim Bọc Đồng
  return (
    <svg viewBox="0 0 140 116" className="h-24 w-28 drop-shadow-[0_10px_20px_rgba(212,163,89,0.28)]" aria-hidden="true">
      <defs>
        <linearGradient id={bodyGrad} x1="20" y1="50" x2="120" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5C3A21" />
          <stop offset="55%" stopColor="#3E2716" />
          <stop offset="100%" stopColor="#26170C" />
        </linearGradient>
        <linearGradient id={lidGrad} x1="20" y1="20" x2="120" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6E4628" />
          <stop offset="100%" stopColor="#3B2414" />
        </linearGradient>
        <linearGradient id={bandGrad} x1="18" y1="20" x2="122" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EAD09A" />
          <stop offset="50%" stopColor="#C89B4B" />
          <stop offset="100%" stopColor="#6D491B" />
        </linearGradient>
      </defs>

      {/* Arched ironwood lid */}
      <path
        d="M20 52 C20 28, 38 20, 70 20 C102 20, 120 28, 120 52 Z"
        fill={`url(#${lidGrad})`}
        stroke={`url(#${bandGrad})`}
        strokeWidth="2"
      />
      {/* Ironwood body with plank lines */}
      <rect
        x="20"
        y="52"
        width="100"
        height="44"
        rx="4"
        fill={`url(#${bodyGrad})`}
        stroke={`url(#${bandGrad})`}
        strokeWidth="2"
      />
      <line x1="22" y1="67" x2="118" y2="67" stroke="#1E120A" strokeWidth="1.4" />
      <line x1="22" y1="82" x2="118" y2="82" stroke="#1E120A" strokeWidth="1.4" />

      {/* 3 Riveted Antique Bronze Straps */}
      <rect x="31" y="23" width="8" height="73" rx="1.5" fill={`url(#${bandGrad})`} />
      <rect x="66" y="20" width="8" height="76" rx="1.5" fill={`url(#${bandGrad})`} />
      <rect x="101" y="23" width="8" height="73" rx="1.5" fill={`url(#${bandGrad})`} />
      <rect x="18" y="49" width="104" height="6" rx="2" fill={`url(#${bandGrad})`} />

      {/* Brass Clasp */}
      <rect x="60" y="45" width="20" height="20" rx="4" fill="#17120E" stroke="#EAD09A" strokeWidth="1.6" />
      <circle cx="70" cy="54" r="3" fill="#F59E0B" />
      <rect x="68.8" y="55.5" width="2.4" height="5" rx="1" fill="#F59E0B" />
    </svg>
  );
}

export const ChestExtractedCelebration = memo(function ChestExtractedCelebration() {
  const banner = useGameStore((s) => s.lastExtractedChestBanner);
  const clearExtractedChestBanner = useGameStore((s) => s.clearExtractedChestBanner);

  const [phase, setPhase] = useState<'enter' | 'show' | 'exit'>('enter');

  useEffect(() => {
    if (!banner) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const totalMs = reducedMotion ? 2000 : CELEBRATION_DURATION_MS;
    const fadeStartMs = Math.max(400, totalMs - FADE_OUT_MS);

    setPhase('enter');
    const rafId = window.requestAnimationFrame(() => setPhase('show'));
    const fadeTimer = window.setTimeout(() => setPhase('exit'), fadeStartMs);
    const clearTimer = window.setTimeout(() => {
      clearExtractedChestBanner();
    }, totalMs);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(clearTimer);
    };
  }, [banner, clearExtractedChestBanner]);

  if (!banner) return null;

  const tierDef = CHEST_TIER_DROP_TABLES[banner.tier];
  const gradeDef = QUALITY_GRADE_RULES[banner.grade];
  const theme = TIER_THEME[banner.tier];

  const visibilityCls =
    phase === 'show'
      ? 'translate-y-0 scale-100 opacity-100'
      : phase === 'enter'
        ? '-translate-y-4 scale-90 opacity-0'
        : '-translate-y-3 scale-95 opacity-0';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-14 z-40 flex justify-center px-4"
    >
      <div
        className={`heritage-stone-card corner-filigree bronze-sheen relative flex w-full max-w-md flex-col items-center rounded-3xl px-6 py-5 text-center transition-all duration-400 ease-out ${visibilityCls}`}
        style={{
          boxShadow: `0 22px 60px rgba(0,0,0,0.78), 0 0 42px ${theme.glowRgba}`,
        }}
      >
        {/* Top engraved bronze rim highlight */}
        <div
          className="absolute inset-x-6 top-0 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${theme.accentHex}, transparent)`,
          }}
        />

        {/* Radiant rotating volumetric sunburst halo behind chest */}
        <div className="relative flex h-28 w-28 items-center justify-center">
          <div
            className="animate-spin-drum absolute -inset-7 rounded-full opacity-75"
            style={{
              background: theme.raysCss,
              maskImage: 'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.4) 55%, transparent 72%)',
              WebkitMaskImage:
                'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.4) 55%, transparent 72%)',
            }}
          />
          <div
            className="absolute inset-1 rounded-full blur-xl"
            style={{ backgroundColor: theme.glowRgba }}
          />
          {/* Subtle sparkling golden dust motes */}
          <span
            className="animate-dust-float absolute top-2 left-2 h-1.5 w-1.5 rounded-full bg-amber-200 shadow-[0_0_8px_#FBBF24]"
            style={{ ['--dust-dur' as string]: '2.4s', ['--dust-delay' as string]: '0s' }}
          />
          <span
            className="animate-dust-float absolute top-4 right-1 h-2 w-2 rounded-full bg-teal-300 shadow-[0_0_8px_#2DD4BF]"
            style={{ ['--dust-dur' as string]: '2.8s', ['--dust-delay' as string]: '-0.8s' }}
          />
          <span
            className="animate-dust-float absolute bottom-3 left-4 h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_#F59E0B]"
            style={{ ['--dust-dur' as string]: '2.2s', ['--dust-delay' as string]: '-1.2s' }}
          />

          <div className="relative z-10">
            <EngravedChestSvg tier={banner.tier} />
          </div>
        </div>

        {/* Heritage Serif Headline */}
        <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.26em] text-[#D4A359] uppercase">
          <Sparkles className="h-3 w-3 text-[#2DD4BF]" />
          <span>Khai Quật Thành Công</span>
          <Sparkles className="h-3 w-3 text-[#2DD4BF]" />
        </div>

        <h3
          className="font-heritage mt-1 text-2xl font-bold tracking-wide sm:text-3xl"
          style={{
            backgroundImage: 'linear-gradient(135deg, #FEF3C7 0%, #E2BA72 52%, #F59E0B 100%)',
            WebkitBackgroundClip: 'text',
            color: 'transparent',
          }}
        >
          NHẬN ĐƯỢC RƯƠNG ĐẶC BIỆT!
        </h3>

        {/* Tier & Quality Grade Badges */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
          <span
            className={`rounded-full border px-3 py-0.5 text-xs font-extrabold ${theme.pillCls}`}
          >
            {tierDef.nameVi}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-extrabold ${GRADE_STYLE[banner.grade]}`}
          >
            <Award className="h-3.5 w-3.5" />
            Hạng {banner.grade} · Nguyên vẹn {Math.round(banner.integrity)}%
          </span>
        </div>

        {/* Status Line */}
        <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] leading-snug text-stone-300">
          <Backpack className="h-3.5 w-3.5 shrink-0 text-[#D4A359]" />
          <span>
            Đã cất vào Ba lô ({banner.bagCount}/{banner.maxBagSlots}) — Về{' '}
            <strong className="text-amber-200">Kho Vật Phẩm</strong> ở Sảnh Chính để mở khóa cổ
            vật! ({gradeDef.labelVi})
          </span>
        </p>
      </div>
    </div>
  );
});

export default ChestExtractedCelebration;
