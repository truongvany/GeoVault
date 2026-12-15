/**
 * M16 — HubMotionGraphics.tsx
 * Purposeful archaeological motion graphics & interactive SVG medallions for GeoVault.
 * Adheres strictly to `better-motion` (zero bounce springs, CSS transitions for hover reversals,
 * GPU-only transforms/opacity, prefers-reduced-motion safe).
 */

import type { CSSProperties } from 'react';
import type { ChapterId } from '../../types/game';
import { ArtifactEmblemSvg } from './ArtifactEmblemSvg';

/** Shared zero-bounce motion springs (better-motion §Springs take a duration and no bounce) */
export const TAB_SPRING = { type: 'spring', duration: 0.4, bounce: 0 } as const;
export const SWAP_SPRING = { type: 'spring', duration: 0.3, bounce: 0 } as const;
export const EASE_OUT_CUBIC = [0.22, 1, 0.36, 1] as const;

const CHAPTER_ORBIT_COLORS: Record<ChapterId, { ring: string; glow: string }> = {
  dong_son: { ring: '#D4A359', glow: 'rgba(212, 163, 89, 0.22)' },
  cham_pa: { ring: '#E07A48', glow: 'rgba(224, 122, 72, 0.24)' },
  imperial_citadel: { ring: '#5EEAD4', glow: 'rgba(94, 234, 212, 0.22)' },
};

/** Live 4-bar acoustic equalizer wave shown when Vietnamese story narration is playing */
export function VoiceWaveBars({ active }: { active: boolean }) {
  const bars = [
    { h: '10px', dur: '0.62s', delay: '0s' },
    { h: '14px', dur: '0.78s', delay: '0.14s' },
    { h: '12px', dur: '0.58s', delay: '0.28s' },
    { h: '9px', dur: '0.72s', delay: '0.1s' },
  ];

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-3.5 items-end gap-[2px]"
    >
      {bars.map((bar, idx) => (
        <span
          key={idx}
          className={`w-[2px] rounded-full transition-opacity duration-200 ${
            active
              ? 'animate-voice-eq bg-[#FDE68A] opacity-100'
              : 'bg-[#D4A359]/55 opacity-60'
          }`}
          style={
            {
              height: bar.h,
              transform: active ? undefined : 'scaleY(0.38)',
              '--eq-dur': bar.dur,
              '--eq-delay': bar.delay,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

/** Illuminated Relic Emblem inside a slowly rotating engraved brass astrolabe ring */
export function RelicOrbitEmblem({
  meshKind,
  chapterId,
  discovered,
  isGradeS = false,
}: {
  meshKind: string;
  chapterId: ChapterId;
  discovered: boolean;
  isGradeS?: boolean;
}) {
  const palette = CHAPTER_ORBIT_COLORS[chapterId];

  return (
    <div
      className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#E5D5C0]/12 bg-[#120E0B]"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 42%, ${palette.glow}, rgba(14,11,8,0.95) 72%)`,
      }}
    >
      {/* Slowly rotating astrolabe dashed ring */}
      <svg
        viewBox="0 0 64 64"
        aria-hidden="true"
        className="animate-orbit-slow pointer-events-none absolute inset-0 h-full w-full opacity-70"
      >
        <circle
          cx="32"
          cy="32"
          r="27"
          fill="none"
          stroke={palette.ring}
          strokeWidth="0.9"
          strokeDasharray="3 5"
          strokeOpacity="0.65"
        />
        <circle cx="32" cy="5" r="1.6" fill={palette.ring} />
        <circle cx="32" cy="59" r="1.2" fill={palette.ring} fillOpacity="0.55" />
      </svg>

      <ArtifactEmblemSvg
        meshKind={meshKind}
        discovered={discovered}
        isGradeS={isGradeS}
        className="relative z-10 h-10 w-10 transition-transform duration-300 ease-out group-hover/spotlight:scale-105"
      />
    </div>
  );
}

/** Medallion 1: Burnished Bronze Compass & Pickaxe (needle & dial respond on parent group hover) */
export function IslandPortalMedallion() {
  return (
    <svg viewBox="0 0 68 68" className="h-11 w-11 shrink-0" aria-hidden="true">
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
      <circle
        cx="34"
        cy="34"
        r="25"
        fill="none"
        stroke="#8C6226"
        strokeWidth="0.75"
        strokeDasharray="3 3"
        opacity="0.7"
        className="origin-center transition-transform duration-500 ease-out group-hover:rotate-45"
      />
      <polygon points="34,8 36.5,14 31.5,14" fill="#2DD4BF" />
      <g className="origin-center transition-transform duration-300 ease-out group-hover:-rotate-12">
        <path d="M 21 47 L 43 25" stroke="url(#medBronzeRim1)" strokeWidth="3.2" strokeLinecap="round" />
        <path
          d="M 28 20 Q 40 17.5 48 26.5 Q 44.5 31 40 27.5 Q 35.5 23 28 20 Z"
          fill="url(#medPickHead)"
          stroke="#6E4917"
          strokeWidth="0.9"
        />
      </g>
      <circle cx="34" cy="34" r="3.8" fill="#2DD4BF" stroke="#0B0907" strokeWidth="1.2" />
    </svg>
  );
}

/** Medallion 2: Engraved Relic Chest (lid & gold lock lift slightly on hover) */
export function WarehousePortalMedallion() {
  return (
    <svg viewBox="0 0 68 68" className="h-11 w-11 shrink-0" aria-hidden="true">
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
      <rect x="19" y="30" width="30" height="18" rx="3" fill="#2A1A0E" stroke="url(#medBronzeRim2)" strokeWidth="1.7" />
      <path
        d="M 19 31 Q 34 21 49 31 Z"
        fill="#5A381C"
        stroke="url(#medBronzeRim2)"
        strokeWidth="1.5"
        className="transition-transform duration-300 ease-out group-hover:-translate-y-[2.5px]"
      />
      <line x1="27" y1="27" x2="27" y2="48" stroke="#D4A359" strokeWidth="1.3" opacity="0.85" />
      <line x1="41" y1="27" x2="41" y2="48" stroke="#D4A359" strokeWidth="1.3" opacity="0.85" />
      <rect
        x="31"
        y="33"
        width="6"
        height="7"
        rx="1.2"
        fill="#FDE68A"
        stroke="#0B0907"
        strokeWidth="1.1"
        className="transition-transform duration-300 ease-out group-hover:scale-110"
        style={{ transformOrigin: '34px 36px' }}
      />
    </svg>
  );
}

/** Medallion 3: Ngọc Lũ Sunburst & Museum Pedestal (sunburst rotates smoothly on hover) */
export function MuseumPortalMedallion() {
  return (
    <svg viewBox="0 0 68 68" className="h-11 w-11 shrink-0" aria-hidden="true">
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
      <g
        className="transition-transform duration-700 ease-out group-hover:rotate-90"
        style={{ transformOrigin: '34px 27px' }}
      >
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
      </g>
      <circle cx="34" cy="27" r="3.4" fill="#F59E0B" />
      <rect x="22" y="42" width="24" height="4" rx="1" fill="#D4A359" />
      <rect x="18" y="47" width="32" height="4.5" rx="1.2" fill="#2DD4BF" opacity="0.85" />
    </svg>
  );
}
