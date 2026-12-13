/**
 * T7.2 + Heritage Craft Upgrade — GeoVaultLogo.tsx
 * Authentic engraved bronze-patina emblem:
 * 14-ray Ngọc Lũ sun with recessed verdigris patina groove, stylized Lạc Bird arcs,
 * diamond Vault core with jade glint, and Cormorant Garamond metallic wordmark.
 */

import { useId } from 'react';

export interface GeoVaultLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    svg: 40,
    gap: 'gap-2.5',
    title: 'text-lg tracking-[0.18em]',
    sub: 'text-[9px] tracking-[0.26em]',
  },
  md: {
    svg: 56,
    gap: 'gap-3.5',
    title: 'text-2xl tracking-[0.22em]',
    sub: 'text-[10px] tracking-[0.28em]',
  },
  lg: {
    svg: 88,
    gap: 'gap-4',
    title: 'text-4xl sm:text-5xl tracking-[0.24em]',
    sub: 'text-xs tracking-[0.34em]',
  },
} as const;

const SUN_RAY_ANGLES = Array.from({ length: 14 }, (_, i) => (i * 360) / 14);
const LAC_BIRD_ANGLES = [0, 90, 180, 270] as const;

export function GeoVaultLogo({
  size = 'md',
  showSubtitle = false,
  className = '',
}: GeoVaultLogoProps) {
  const uid = useId().replace(/:/g, '');
  const cfg = SIZE_CONFIG[size];
  const bronzeGradId = `gv-bronze-${uid}`;
  const patinaGradId = `gv-patina-${uid}`;
  const coreGradId = `gv-core-${uid}`;
  const sheenGradId = `gv-sheen-${uid}`;

  return (
    <div className={`inline-flex items-center ${cfg.gap} select-none ${className}`}>
      <svg
        width={cfg.svg}
        height={cfg.svg}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_4px_18px_rgba(200,155,75,0.28)]"
      >
        <defs>
          {/* Burnished antique bronze metallic gradient */}
          <linearGradient id={bronzeGradId} x1="10" y1="8" x2="112" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5DFA8" />
            <stop offset="35%" stopColor="#C89B4B" />
            <stop offset="72%" stopColor="#9A6E2B" />
            <stop offset="100%" stopColor="#5C3E16" />
          </linearGradient>

          {/* Recessed verdigris jade patina */}
          <radialGradient id={patinaGradId} cx="46%" cy="42%" r="58%">
            <stop offset="0%" stopColor="#2B5B4E" stopOpacity="0.6" />
            <stop offset="55%" stopColor="#1A332C" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#100D0A" stopOpacity="0.98" />
          </radialGradient>

          {/* Burnished core diamond */}
          <radialGradient id={coreGradId} cx="42%" cy="38%" r="58%">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="50%" stopColor="#C89B4B" />
            <stop offset="100%" stopColor="#6D491B" />
          </radialGradient>

          {/* Subtle top-left metallic sheen */}
          <linearGradient id={sheenGradId} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.28" />
            <stop offset="45%" stopColor="#FEF3C7" stopOpacity="0" />
            <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* Outer cast-bronze disc with verdigris recessed body */}
        <circle
          cx="60"
          cy="60"
          r="56"
          fill={`url(#${patinaGradId})`}
          stroke={`url(#${bronzeGradId})`}
          strokeWidth="2.8"
        />
        {/* Double-hairline engraved bronze inner rims */}
        <circle cx="60" cy="60" r="51" stroke="#C89B4B" strokeOpacity="0.45" strokeWidth="0.9" strokeDasharray="3 2.5" />
        <circle cx="60" cy="60" r="41.5" stroke="#2DD4BF" strokeOpacity="0.42" strokeWidth="1" />
        <circle cx="60" cy="60" r="39.5" stroke={`url(#${bronzeGradId})`} strokeOpacity="0.6" strokeWidth="0.8" />

        {/* 4 Stylized Lạc Bird sweeping arcs flying counter-clockwise */}
        {LAC_BIRD_ANGLES.map((deg) => (
          <g key={deg} transform={`rotate(${deg} 60 60)`}>
            <path
              d="M 46 13.5 L 55 11.8 C 62 11.5, 69 12.8, 74 15.2 C 67 14.8, 61 15.8, 56 17.8 C 53 15.5, 49.5 14.4, 46 13.5 Z"
              fill={`url(#${bronzeGradId})`}
            />
            <circle cx="56.5" cy="13.8" r="1.15" fill="#2DD4BF" />
          </g>
        ))}

        {/* 14-Ray Ngọc Lũ Sun Star */}
        {SUN_RAY_ANGLES.map((deg) => (
          <polygon
            key={deg}
            points="60,21 62.7,39.5 57.3,39.5"
            fill={`url(#${bronzeGradId})`}
            transform={`rotate(${deg} 60 60)`}
          />
        ))}

        {/* Engraved inner medallion bezel */}
        <circle cx="60" cy="60" r="20.5" fill="#14100C" stroke={`url(#${bronzeGradId})`} strokeWidth="1.8" />

        {/* Diamond Vault Core */}
        <polygon
          points="60,44 74,60 60,76 46,60"
          fill={`url(#${coreGradId})`}
          stroke="#FEF3C7"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        <polygon points="60,51 67,60 60,69 53,60" fill="#100D0A" fillOpacity="0.82" />
        <circle cx="60" cy="60" r="3.2" fill="#2DD4BF" />

        {/* Metallic sheen glaze */}
        <circle cx="60" cy="60" r="55" fill={`url(#${sheenGradId})`} />
      </svg>

      <div className="flex flex-col">
        <span
          className={`font-heritage font-bold leading-none ${cfg.title}`}
          style={{
            backgroundImage: 'linear-gradient(135deg, #FEF3C7 0%, #E2BA72 45%, #B88635 82%, #F59E0B 100%)',
            WebkitBackgroundClip: 'text',
            color: 'transparent',
          }}
        >
          GEOVAULT
        </span>
        {showSubtitle && (
          <span className={`mt-1 font-semibold text-[#D4A359]/75 uppercase ${cfg.sub}`}>
            Kho Tàng Địa Tầng
          </span>
        )}
      </div>
    </div>
  );
}

export default GeoVaultLogo;
