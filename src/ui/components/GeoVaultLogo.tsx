/**
 * T20+ — GeoVaultLogo.tsx
 * Iconic Cast-Bronze Ngọc Lũ Bronze Drum Emblem (`Trống Đồng Ngọc Lũ Heger I`):
 * - Authentic embossed 14-ray split-facet Sun Star + domed central cast-bronze Sun Boss
 * - Deep recessed verdigris-patina frieze ring with 6 counter-clockwise flying Lạc Birds
 * - Concentric sawtooth comb-teeth band + 4 iconic perimeter rim Bronze Frogs at 45°/135°/225°/315°
 * - Smooth metallic hover turn + sculpted antique gold `GEOVAULT` heritage serif wordmark
 */

import { useId } from 'react';

export interface GeoVaultLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    svg: 42,
    gap: 'gap-2.5',
    title: 'text-[17px] tracking-[0.2em]',
    sub: 'text-[8.5px] tracking-[0.28em]',
  },
  md: {
    svg: 58,
    gap: 'gap-3.5',
    title: 'text-2xl tracking-[0.22em]',
    sub: 'text-[10px] tracking-[0.3em]',
  },
  lg: {
    svg: 92,
    gap: 'gap-4',
    title: 'text-4xl sm:text-5xl tracking-[0.24em]',
    sub: 'text-xs tracking-[0.34em]',
  },
} as const;

const SUN_RAY_ANGLES = Array.from({ length: 14 }, (_, i) => (i * 360) / 14);
const LAC_BIRD_ANGLES = Array.from({ length: 6 }, (_, i) => i * 60 + 15);
const FROG_ANGLES = [45, 135, 225, 315] as const;
const SAWTOOTH_ANGLES = Array.from({ length: 28 }, (_, i) => (i * 360) / 28);

export function GeoVaultLogo({
  size = 'md',
  showSubtitle = false,
  className = '',
}: GeoVaultLogoProps) {
  const uid = useId().replace(/:/g, '');
  const cfg = SIZE_CONFIG[size];
  const bronzeRimId = `gv-drum-rim-${uid}`;
  const goldLightId = `gv-drum-light-${uid}`;
  const bronzeShadowId = `gv-drum-shadow-${uid}`;
  const patinaBgId = `gv-drum-patina-${uid}`;
  const bossGradId = `gv-drum-boss-${uid}`;

  return (
    <div className={`group/logo inline-flex items-center ${cfg.gap} select-none ${className}`}>
      <svg
        width={cfg.svg}
        height={cfg.svg}
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_3px_14px_rgba(218,165,68,0.38)] transition-all duration-500 ease-out group-hover/logo:scale-105 group-hover/logo:drop-shadow-[0_4px_20px_rgba(245,197,99,0.55)]"
        style={{ animation: 'spin-drum 34s linear infinite' }}
      >
        <defs>
          {/* Cast antique bronze bevel rim */}
          <linearGradient id={bronzeRimId} x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF0B8" />
            <stop offset="28%" stopColor="#DFA846" />
            <stop offset="68%" stopColor="#9B6B22" />
            <stop offset="100%" stopColor="#5C3B10" />
          </linearGradient>

          {/* Sunlit gold facet for 3D embossed sun rays */}
          <linearGradient id={goldLightId} x1="64" y1="22" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF7D6" />
            <stop offset="55%" stopColor="#E9B854" />
            <stop offset="100%" stopColor="#BA832A" />
          </linearGradient>

          {/* Shaded cast-bronze facet for 3D embossed sun rays */}
          <linearGradient id={bronzeShadowId} x1="64" y1="22" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C48F35" />
            <stop offset="100%" stopColor="#634011" />
          </linearGradient>

          {/* Authentic oxidized verdigris-patina & dark cast bronze tympanum face */}
          <radialGradient id={patinaBgId} cx="46%" cy="42%" r="58%">
            <stop offset="0%" stopColor="#2B493E" />
            <stop offset="48%" stopColor="#1B312A" />
            <stop offset="82%" stopColor="#141E1A" />
            <stop offset="100%" stopColor="#0E0B08" />
          </radialGradient>

          {/* Domed central cast-bronze Sun Boss */}
          <radialGradient id={bossGradId} cx="38%" cy="34%" r="64%">
            <stop offset="0%" stopColor="#FFF8DA" />
            <stop offset="38%" stopColor="#E9B650" />
            <stop offset="78%" stopColor="#A67121" />
            <stop offset="100%" stopColor="#59380E" />
          </radialGradient>
        </defs>

        {/* 4 Iconic Perimeter Đông Sơn Bronze Frogs (Cóc Vành Trống) */}
        {FROG_ANGLES.map((deg) => (
          <g key={`frog-${deg}`} transform={`rotate(${deg} 64 64)`}>
            <ellipse cx="64" cy="7.5" rx="5.2" ry="3.4" fill={`url(#${bronzeRimId})`} />
            <circle cx="64" cy="5.2" r="2.2" fill="#FBE193" />
          </g>
        ))}

        {/* Main Circular Tympanum Cast-Bronze Disc */}
        <circle
          cx="64"
          cy="64"
          r="56.5"
          fill={`url(#${patinaBgId})`}
          stroke={`url(#${bronzeRimId})`}
          strokeWidth="4.2"
        />

        {/* Outer Raised Cast-Bronze Lip & Inner Engraved Ring */}
        <circle cx="64" cy="64" r="52.2" stroke="#F8D985" strokeOpacity="0.55" strokeWidth="1.1" />
        <circle cx="64" cy="64" r="48.5" stroke={`url(#${bronzeRimId})`} strokeOpacity="0.65" strokeWidth="1.2" />

        {/* Geometric Sawtooth Comb-Teeth Ring (Vành Răng Cưa Đông Sơn) */}
        {SAWTOOTH_ANGLES.map((deg) => (
          <polygon
            key={`tooth-${deg}`}
            points="64,15.5 66.2,20.2 61.8,20.2"
            fill="#C99640"
            fillOpacity="0.78"
            transform={`rotate(${deg} 64 64)`}
          />
        ))}

        {/* Frieze Divider Ring */}
        <circle cx="64" cy="64" r="43.5" stroke={`url(#${bronzeRimId})`} strokeWidth="1.35" />

        {/* 6 Stylized Counter-Clockwise Flying Lạc Birds (Chim Lạc) in Frieze Band */}
        {LAC_BIRD_ANGLES.map((deg) => (
          <g key={`bird-${deg}`} transform={`rotate(${deg} 64 64)`}>
            {/* Sweeping Lạc bird beak, arched wings & forked tail */}
            <path
              d="M 52.5 26.2 L 60.8 24.4 C 65.5 23.6, 70.5 24.5, 74.8 26.8 L 69.2 27.1 L 73.2 29.8 C 68.5 28.5, 64.2 28.4, 60.2 29.8 C 58.2 27.8, 55.8 26.9, 52.5 26.2 Z"
              fill={`url(#${goldLightId})`}
            />
          </g>
        ))}

        {/* Inner Sun-Chamber Recessed Bronze Ring */}
        <circle
          cx="64"
          cy="64"
          r="34.2"
          fill="#151E1B"
          fillOpacity="0.72"
          stroke={`url(#${bronzeRimId})`}
          strokeWidth="1.8"
        />
        <circle cx="64" cy="64" r="31.5" stroke="#E5B567" strokeOpacity="0.35" strokeWidth="0.9" />

        {/* 14-Ray 3D Split-Facet Sculpted Ngọc Lũ Sun Star */}
        {SUN_RAY_ANGLES.map((deg) => (
          <g key={`ray-${deg}`} transform={`rotate(${deg} 64 64)`}>
            {/* Left sunlit half of ray */}
            <polygon points="64,32.5 64,51.5 61.1,51.5" fill={`url(#${goldLightId})`} />
            {/* Right shaded half of ray for metallic 3D relief */}
            <polygon points="64,32.5 66.9,51.5 64,51.5" fill={`url(#${bronzeShadowId})`} />
          </g>
        ))}

        {/* Raised Central Cast-Bronze Sun Boss (Tâm Mặt Trời Nổi) */}
        <circle
          cx="64"
          cy="64"
          r="13.2"
          fill={`url(#${bossGradId})`}
          stroke="#FFF2C2"
          strokeOpacity="0.65"
          strokeWidth="1.15"
        />
        <circle cx="64" cy="64" r="9.2" stroke="#6E4713" strokeOpacity="0.55" strokeWidth="0.9" />
        {/* Specular bronze crown glint */}
        <ellipse cx="60.5" cy="60.2" rx="3.4" ry="2.2" fill="#FFFBEB" fillOpacity="0.45" transform="rotate(-28 60.5 60.2)" />
      </svg>

      <div className="flex flex-col">
        <span
          className={`font-heritage font-bold leading-none ${cfg.title}`}
          style={{
            backgroundImage: 'linear-gradient(180deg, #FFF7DC 0%, #EBC066 48%, #B47C2A 100%)',
            WebkitBackgroundClip: 'text',
            color: 'transparent',
            filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.65))',
          }}
        >
          GEOVAULT
        </span>
        {showSubtitle && (
          <span className={`mt-1 font-semibold text-[#D4A359]/80 uppercase ${cfg.sub}`}>
            Kho Tàng Địa Tầng
          </span>
        )}
      </div>
    </div>
  );
}

export default GeoVaultLogo;
