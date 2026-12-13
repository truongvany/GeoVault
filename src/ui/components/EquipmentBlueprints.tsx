/**
 * EquipmentBlueprints.tsx — Engraved Metallic SVG Blueprint Schematics for GeoVault Forge.
 * Dynamically shifts alloy palette across Lv.1 -> Lv.5:
 *   Lv.1 Sắt Thực Địa | Lv.2 Thép Tôi | Lv.3 Đồng Cổ | Lv.4 Titan Ngọc | Lv.5 Hoàng Kim & Kim Cương
 */

import type { UpgradeSlot } from '../../store/useGameStore';
import type { EquipmentLevel } from '../../types/game';

export interface TierMetalPalette {
  tierLabel: string;
  primary: string;
  highlight: string;
  shadow: string;
  accent: string;
  glowRgba: string;
  badgeCls: string;
}

export const TIER_METAL_PALETTES: Record<EquipmentLevel, TierMetalPalette> = {
  1: {
    tierLabel: 'Bậc I · Sắt Thực Địa',
    primary: '#94A3B8',
    highlight: '#E2E8F0',
    shadow: '#475569',
    accent: '#CBD5E1',
    glowRgba: 'rgba(148, 163, 184, 0.22)',
    badgeCls: 'border-slate-500/45 bg-slate-900/80 text-slate-200',
  },
  2: {
    tierLabel: 'Bậc II · Thép Tôi Luyện',
    primary: '#7DD3FC',
    highlight: '#E0F2FE',
    shadow: '#0369A1',
    accent: '#38BDF8',
    glowRgba: 'rgba(56, 189, 248, 0.24)',
    badgeCls: 'border-sky-400/45 bg-sky-950/70 text-sky-200',
  },
  3: {
    tierLabel: 'Bậc III · Hợp Kim Đồng Cổ',
    primary: '#D4A359',
    highlight: '#FEF3C7',
    shadow: '#784A16',
    accent: '#F59E0B',
    glowRgba: 'rgba(212, 163, 89, 0.28)',
    badgeCls: 'border-amber-400/50 bg-amber-950/70 text-amber-200',
  },
  4: {
    tierLabel: 'Bậc IV · Hợp Kim Titan Ngọc',
    primary: '#2DD4BF',
    highlight: '#CCFBF1',
    shadow: '#115E59',
    accent: '#5EEAD4',
    glowRgba: 'rgba(45, 212, 191, 0.30)',
    badgeCls: 'border-teal-400/55 bg-teal-950/70 text-teal-200',
  },
  5: {
    tierLabel: 'Bậc V · Hoàng Kim & Kim Cương',
    primary: '#FBBF24',
    highlight: '#FFFBEB',
    shadow: '#92400E',
    accent: '#2DD4BF',
    glowRgba: 'rgba(251, 191, 36, 0.36)',
    badgeCls: 'border-amber-300/75 bg-amber-500/20 text-amber-100',
  },
};

export interface EquipmentBlueprintProps {
  slot: UpgradeSlot;
  level: EquipmentLevel;
  size?: 'sm' | 'lg';
  className?: string;
}

export function EquipmentBlueprint({
  slot,
  level,
  size = 'lg',
  className = '',
}: EquipmentBlueprintProps) {
  const pal = TIER_METAL_PALETTES[level];
  const uid = `${slot}-${level}-${size}`;
  const isLarge = size === 'lg';

  return (
    <svg
      viewBox="0 0 160 160"
      className={`${isLarge ? 'h-40 w-40 sm:h-44 sm:w-44' : 'h-11 w-11'} shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={pal.primary} stopOpacity={isLarge ? '0.22' : '0.26'} />
          <stop offset="68%" stopColor="#140F0B" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#090706" stopOpacity="0.98" />
        </radialGradient>
        <linearGradient id={`metal-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={pal.highlight} />
          <stop offset="48%" stopColor={pal.primary} />
          <stop offset="100%" stopColor={pal.shadow} />
        </linearGradient>
        <linearGradient id={`wood-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9A6B3F" />
          <stop offset="55%" stopColor="#5C3A1E" />
          <stop offset="100%" stopColor="#2E1B0C" />
        </linearGradient>
      </defs>

      {/* Outer Medallion / Drafting Reticle */}
      <circle cx="80" cy="80" r="74" fill={`url(#bg-${uid})`} stroke={pal.primary} strokeOpacity="0.48" strokeWidth={isLarge ? '1.6' : '2.6'} />
      {isLarge && (
        <>
          <circle cx="80" cy="80" r="64" fill="none" stroke={pal.primary} strokeOpacity="0.22" strokeWidth="1" strokeDasharray="4 4" />
          <circle cx="80" cy="80" r="46" fill="none" stroke={pal.accent} strokeOpacity="0.14" strokeWidth="0.9" />
          <line x1="14" y1="80" x2="146" y2="80" stroke={pal.primary} strokeOpacity="0.1" strokeWidth="0.8" />
          <line x1="80" y1="14" x2="80" y2="146" stroke={pal.primary} strokeOpacity="0.1" strokeWidth="0.8" />
        </>
      )}

      {/* TOOL 1: GEOLOGICAL PICKAXE */}
      {slot === 'pickaxe' && (
        <g>
          {/* Forged Wooden & Wrapped Handle */}
          <path d="M 42 118 L 106 54" stroke={`url(#wood-${uid})`} strokeWidth="9.5" strokeLinecap="round" />
          <path d="M 46 114 L 58 102" stroke={pal.primary} strokeWidth="9.5" strokeLinecap="round" strokeOpacity="0.45" />
          {/* Curved Tempered Pickaxe Head */}
          <path
            d="M 55 41 Q 87 30 120 62 Q 112 72 99 63 Q 83 51 55 41 Z"
            fill={`url(#metal-${uid})`}
            stroke={pal.highlight}
            strokeWidth="1.4"
          />
          {/* Rear Flat Hammer Poll */}
          <path
            d="M 103 45 L 116 36 L 124 44 L 112 56 Z"
            fill={`url(#metal-${uid})`}
            stroke={pal.shadow}
            strokeWidth="1.2"
          />
          {/* Core Gem / Socket Stud */}
          <circle cx="96" cy="64" r="6.5" fill={pal.accent} stroke="#0B0907" strokeWidth="2.2" />
          {level === 5 && (
            <polygon points="96,52 100,60 96,68 92,60" fill="#FFFBEB" opacity="0.9" />
          )}
        </g>
      )}

      {/* TOOL 2: ARCHAEOLOGICAL TROWEL & BRUSH */}
      {slot === 'trowel' && (
        <g>
          {/* Left-tilted Pointed Mason Trowel */}
          <path d="M 44 116 L 76 84" stroke={`url(#wood-${uid})`} strokeWidth="8.5" strokeLinecap="round" />
          <path
            d="M 74 86 L 86 52 L 114 42 L 102 72 L 74 86 Z"
            fill={`url(#metal-${uid})`}
            stroke={pal.highlight}
            strokeWidth="1.4"
          />
          <line x1="80" y1="80" x2="108" y2="48" stroke={pal.shadow} strokeWidth="1.4" opacity="0.65" />

          {/* Crossed Soft Bristle Preservation Brush */}
          <path d="M 114 116 L 82 84" stroke={`url(#wood-${uid})`} strokeWidth="7.5" strokeLinecap="round" />
          <rect
            x="55"
            y="50"
            width="24"
            height="14"
            rx="3"
            transform="rotate(-45 67 57)"
            fill={`url(#metal-${uid})`}
            stroke={pal.highlight}
            strokeWidth="1.2"
          />
          <path
            d="M 42 46 L 62 66 L 51 77 L 34 55 Z"
            fill="#E7D7B8"
            stroke="#8C6226"
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* TOOL 3: GPR 360° RADAR SCANNER */}
      {slot === 'radar' && (
        <g>
          {/* Concentric Sonar Rings */}
          <circle cx="80" cy="80" r="46" fill="none" stroke={pal.accent} strokeWidth="1.6" strokeOpacity="0.45" />
          <circle cx="80" cy="80" r="31" fill="none" stroke={pal.primary} strokeWidth="1.5" strokeOpacity="0.65" />
          <circle cx="80" cy="80" r="16" fill="none" stroke={pal.highlight} strokeWidth="1.5" strokeOpacity="0.8" />
          {/* Radar Sweep Wedge */}
          <path
            d="M 80 80 L 80 34 A 46 46 0 0 1 120 58 Z"
            fill={pal.accent}
            fillOpacity="0.24"
          />
          <line x1="80" y1="80" x2="118" y2="56" stroke={pal.highlight} strokeWidth="2.4" strokeLinecap="round" />
          {/* Detected Chest Pings */}
          <circle cx="101" cy="56" r="4.5" fill={pal.accent} />
          <circle cx="56" cy="96" r="3.5" fill={pal.primary} />
          {/* Center Emitter Core */}
          <circle cx="80" cy="80" r="7" fill={`url(#metal-${uid})`} stroke="#090706" strokeWidth="2" />
        </g>
      )}

      {/* TOOL 4: SUBTERRANEAN FLASHLIGHT */}
      {slot === 'flashlight' && (
        <g>
          {/* Volumetric Light Beam Cone */}
          <polygon
            points="92,68 144,36 144,98 92,88"
            fill={pal.highlight}
            fillOpacity="0.18"
          />
          <line x1="96" y1="74" x2="138" y2="54" stroke={pal.highlight} strokeOpacity="0.45" strokeWidth="1.4" />
          <line x1="96" y1="82" x2="138" y2="82" stroke={pal.highlight} strokeOpacity="0.35" strokeWidth="1.2" />
          {/* Heavy Cylindrical Torch Body */}
          <rect
            x="30"
            y="68"
            width="48"
            height="24"
            rx="6"
            fill={`url(#metal-${uid})`}
            stroke={pal.highlight}
            strokeWidth="1.4"
          />
          {/* Flared Brass / Titan Lens Hood */}
          <path
            d="M 76 66 L 98 56 L 98 104 L 76 94 Z"
            fill={`url(#metal-${uid})`}
            stroke={pal.highlight}
            strokeWidth="1.5"
          />
          {/* Glowing Lens & Power Switch */}
          <ellipse cx="98" cy="80" rx="4" ry="20" fill={pal.highlight} />
          <rect x="46" y="64" width="12" height="5" rx="2" fill={pal.accent} />
        </g>
      )}

      {/* TOOL 5: SHOCKPROOF RELIC BACKPACK */}
      {slot === 'backpack' && (
        <g>
          {/* Top Handle */}
          <path d="M 62 46 Q 80 30 98 46" fill="none" stroke={pal.primary} strokeWidth="5" strokeLinecap="round" />
          {/* Main Reinforced Pack Shell */}
          <rect
            x="42"
            y="46"
            width="76"
            height="76"
            rx="16"
            fill={`url(#wood-${uid})`}
            stroke={`url(#metal-${uid})`}
            strokeWidth="3"
          />
          {/* Upper Flap */}
          <path
            d="M 42 66 Q 80 82 118 66 L 118 56 Q 118 46 106 46 L 54 46 Q 42 46 42 56 Z"
            fill={`url(#metal-${uid})`}
            fillOpacity="0.34"
            stroke={pal.highlight}
            strokeWidth="1.3"
          />
          {/* Dual Bronze Straps & Buckles */}
          <rect x="57" y="54" width="8" height="62" rx="2" fill={`url(#metal-${uid})`} />
          <rect x="95" y="54" width="8" height="62" rx="2" fill={`url(#metal-${uid})`} />
          <rect x="55" y="76" width="12" height="10" rx="2" fill={pal.highlight} stroke="#0B0907" strokeWidth="1.5" />
          <rect x="93" y="76" width="12" height="10" rx="2" fill={pal.highlight} stroke="#0B0907" strokeWidth="1.5" />
          {/* Center Relic Crest */}
          <polygon points="80,86 88,95 80,104 72,95" fill={pal.accent} stroke="#0B0907" strokeWidth="1.6" />
        </g>
      )}
    </svg>
  );
}

export default EquipmentBlueprint;
