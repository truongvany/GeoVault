/**
 * GeoVault Heritage Craft — NgocLuDrumSvg.tsx
 * 100% historically faithful Mặt Trống Đồng Ngọc Lũ (Heger I) vector artwork:
 * - Center 14-ray raised sun star + 14 alternating peacock-feather triangles
 * - Bead dots -> parallel comb strokes -> tangent circles with center dots -> sawtooth frieze
 * - Ceremonial frieze (curved-roof Đông Sơn stilt houses, boats & feathered dancers)
 * - Outer band of 18 detailed Lạc Birds flying counter-clockwise
 * - Burnished antique bronze + recessed verdigris patina gradients (zero plastic yellow)
 */

import { useId } from 'react';

export interface NgocLuDrumSvgProps {
  className?: string;
  detailed?: boolean;
}

const SUN_RAYS = Array.from({ length: 14 }, (_, i) => (i * 360) / 14);
const BEAD_DOTS = Array.from({ length: 56 }, (_, i) => (i * 360) / 56);
const COMB_TICKS = Array.from({ length: 96 }, (_, i) => (i * 360) / 96);
const TANGENT_CIRCLES_INNER = Array.from({ length: 36 }, (_, i) => (i * 360) / 36);
const SAWTOOTH_TRIANGLES = Array.from({ length: 48 }, (_, i) => (i * 360) / 48);
const LAC_BIRDS_18 = Array.from({ length: 18 }, (_, i) => i * 20);
const DANCER_ANGLES = [22, 45, 68, 112, 135, 158, 202, 225, 248, 292, 315, 338] as const;
const OUTER_BEADS = Array.from({ length: 72 }, (_, i) => (i * 360) / 72);

export function NgocLuDrumSvg({ className = '', detailed = true }: NgocLuDrumSvgProps) {
  const uid = useId().replace(/:/g, '');
  const bronzeFaceId = `nl-face-${uid}`;
  const bronzeRidgeId = `nl-ridge-${uid}`;
  const patinaGrooveId = `nl-patina-${uid}`;
  const sunCoreId = `nl-sun-${uid}`;

  return (
    <svg
      viewBox="0 0 600 600"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        {/* Aged cast-bronze tympanum disc gradient */}
        <radialGradient id={bronzeFaceId} cx="46%" cy="42%" r="58%">
          <stop offset="0%" stopColor="#6D5025" stopOpacity="0.42" />
          <stop offset="42%" stopColor="#3B2B17" stopOpacity="0.58" />
          <stop offset="76%" stopColor="#1E2C27" stopOpacity="0.68" />
          <stop offset="100%" stopColor="#120E0A" stopOpacity="0.82" />
        </radialGradient>

        {/* Burnished raised bronze engraving gradient */}
        <linearGradient id={bronzeRidgeId} x1="60" y1="40" x2="540" y2="560" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EAD09A" />
          <stop offset="36%" stopColor="#C89B4B" />
          <stop offset="70%" stopColor="#9E7432" />
          <stop offset="100%" stopColor="#6B4A1C" />
        </linearGradient>

        {/* Verdigris jade-green patina recessed inside grooves */}
        <radialGradient id={patinaGrooveId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2B5B4E" stopOpacity="0.45" />
          <stop offset="70%" stopColor="#1F4A3F" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#122B24" stopOpacity="0.85" />
        </radialGradient>

        {/* Raised 14-ray central sun highlight */}
        <radialGradient id={sunCoreId} cx="44%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#F5DFA8" />
          <stop offset="52%" stopColor="#C89B4B" />
          <stop offset="100%" stopColor="#7C5520" />
        </radialGradient>
      </defs>

      {/* Base Cast-Bronze Tympanum Disc */}
      <circle
        cx="300"
        cy="300"
        r="294"
        fill={`url(#${bronzeFaceId})`}
        stroke={`url(#${bronzeRidgeId})`}
        strokeWidth="3.5"
      />
      {/* Recessed Verdigris Patina Rim Groove */}
      <circle cx="300" cy="300" r="287" stroke={`url(#${patinaGrooveId})`} strokeWidth="5" />
      <circle cx="300" cy="300" r="282" stroke={`url(#${bronzeRidgeId})`} strokeWidth="1.4" />

      {/* Outer Rim Bead Ring */}
      {detailed &&
        OUTER_BEADS.map((deg) => (
          <circle
            key={`ob-${deg}`}
            cx="300"
            cy="24.5"
            r="1.7"
            fill={`url(#${bronzeRidgeId})`}
            fillOpacity="0.85"
            transform={`rotate(${deg} 300 300)`}
          />
        ))}

      {/* Concentric Engraved Band Dividers */}
      <circle cx="300" cy="300" r="270" stroke={`url(#${bronzeRidgeId})`} strokeWidth="1.6" />
      <circle cx="300" cy="300" r="214" stroke={`url(#${bronzeRidgeId})`} strokeWidth="1.6" />
      <circle cx="300" cy="300" r="210" stroke="#2B5B4E" strokeOpacity="0.65" strokeWidth="2.4" />
      <circle cx="300" cy="300" r="158" stroke={`url(#${bronzeRidgeId})`} strokeWidth="1.5" />
      <circle cx="300" cy="300" r="140" stroke={`url(#${bronzeRidgeId})`} strokeWidth="1.2" />
      <circle cx="300" cy="300" r="116" stroke={`url(#${bronzeRidgeId})`} strokeWidth="1.2" />
      <circle cx="300" cy="300" r="98" stroke={`url(#${bronzeRidgeId})`} strokeWidth="1.1" />
      <circle cx="300" cy="300" r="80" stroke={`url(#${bronzeRidgeId})`} strokeWidth="1.5" />

      {/* BAND 6 (r=214..270): 18 DETAILED LẠC BIRDS FLYING COUNTER-CLOCKWISE */}
      <g>
        {LAC_BIRDS_18.map((deg) => (
          <g key={`bird-${deg}`} transform={`rotate(${deg} 300 300)`}>
            {/* Bird positioned at top (y~242 radius => cy=58), facing LEFT (counter-clockwise) */}
            {/* Long slender beak pointing counter-clockwise (-X) */}
            <path
              d="M 281 56 L 266 53.5 L 281 59.5 Z"
              fill={`url(#${bronzeRidgeId})`}
            />
            {/* Head + curved crest plumage (mào lông chim Lạc) */}
            <circle cx="283.5" cy="57.5" r="3" fill={`url(#${bronzeRidgeId})`} />
            <path
              d="M 284 55 C 288 49, 294 48, 299 51 C 294 52, 289.5 53.5, 286 56.5 Z"
              fill={`url(#${bronzeRidgeId})`}
              fillOpacity="0.92"
            />
            {/* Eye dot with verdigris accent */}
            <circle cx="283" cy="57.2" r="0.9" fill="#2DD4BF" />
            {/* Graceful elongated body & outstretched wings */}
            <path
              d="M 286 58.5 C 294 57.5, 304 58, 314 61 C 306 63.5, 295 63, 286 60 Z"
              fill={`url(#${bronzeRidgeId})`}
            />
            {/* Upper & lower sweeping wings */}
            <path
              d="M 294 58.5 C 299 47, 308 42, 316 44 C 311 49, 305 54, 301 59 Z"
              fill={`url(#${bronzeRidgeId})`}
              fillOpacity="0.9"
            />
            <path
              d="M 295 61.5 C 301 69, 310 73, 318 71 C 312 67, 306 64, 301 61 Z"
              fill={`url(#${bronzeRidgeId})`}
              fillOpacity="0.82"
            />
            {/* Forked swallowtail pointing clockwise (+X) */}
            <path
              d="M 312 60.5 L 326 56 L 319 61.5 L 326 66 L 312 62 Z"
              fill={`url(#${bronzeRidgeId})`}
            />
          </g>
        ))}
      </g>

      {/* BAND 5 (r=158..210): CEREMONIAL LIFE FRIEZE (Stilt Houses, Boats & Feathered Dancers) */}
      {detailed && (
        <g>
          {/* 2 Curved-Roof Đông Sơn Stilt Houses (0° and 180°) */}
          {[0, 180].map((deg) => (
            <g key={`house-${deg}`} transform={`rotate(${deg} 300 300)`}>
              {/* Boat-shaped curved roof (mái cong hình thuyền) */}
              <path
                d="M 274 102 Q 300 118 326 102 L 320 116 Q 300 124 280 116 Z"
                fill={`url(#${bronzeRidgeId})`}
                fillOpacity="0.92"
              />
              {/* Stilt pillars & raised floor */}
              <line x1="284" y1="117" x2="284" y2="136" stroke={`url(#${bronzeRidgeId})`} strokeWidth="2.2" />
              <line x1="300" y1="120" x2="300" y2="136" stroke={`url(#${bronzeRidgeId})`} strokeWidth="2" />
              <line x1="316" y1="117" x2="316" y2="136" stroke={`url(#${bronzeRidgeId})`} strokeWidth="2.2" />
              <line x1="278" y1="128" x2="322" y2="128" stroke={`url(#${bronzeRidgeId})`} strokeWidth="2" />
              {/* Miniature bronze drum emblem under stilt roof */}
              <circle cx="292" cy="123" r="2.2" fill="#2DD4BF" fillOpacity="0.85" />
              <circle cx="308" cy="123" r="2.2" fill="#2DD4BF" fillOpacity="0.85" />
            </g>
          ))}

          {/* 2 Stylized Ceremonial Boats (90° and 270°) */}
          {[90, 270].map((deg) => (
            <g key={`boat-${deg}`} transform={`rotate(${deg} 300 300)`}>
              <path
                d="M 272 114 Q 300 132 328 114 Q 300 124 272 114 Z"
                fill={`url(#${bronzeRidgeId})`}
                fillOpacity="0.92"
              />
              {/* Prow feather crest & paddlers */}
              <path d="M 273 114 L 267 104 L 278 111 Z" fill={`url(#${bronzeRidgeId})`} />
              <path d="M 327 114 L 333 104 L 322 111 Z" fill={`url(#${bronzeRidgeId})`} />
              <line x1="288" y1="112" x2="288" y2="120" stroke={`url(#${bronzeRidgeId})`} strokeWidth="2" />
              <line x1="300" y1="111" x2="300" y2="121" stroke={`url(#${bronzeRidgeId})`} strokeWidth="2" />
              <line x1="312" y1="112" x2="312" y2="120" stroke={`url(#${bronzeRidgeId})`} strokeWidth="2" />
            </g>
          ))}

          {/* 12 Feathered Ceremonial Dancers (Người hóa trang lông chim) */}
          {DANCER_ANGLES.map((deg) => (
            <g key={`dancer-${deg}`} transform={`rotate(${deg} 300 300)`}>
              {/* Tall feathered headdress */}
              <path
                d="M 300 100 L 295 110 L 300 107 L 305 110 Z"
                fill={`url(#${bronzeRidgeId})`}
                fillOpacity="0.88"
              />
              {/* Head, torso, raised arms & stride */}
              <circle cx="300" cy="113" r="2.3" fill={`url(#${bronzeRidgeId})`} />
              <path
                d="M 293 119 L 300 116 L 307 119 M 300 116 L 300 128 M 300 128 L 295 136 M 300 128 L 305 136"
                stroke={`url(#${bronzeRidgeId})`}
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      )}

      {/* BAND 4 (r=140..158): SAWTOOTH TRIANGLE FRIEZE (Văn răng cưa) */}
      <g>
        {SAWTOOTH_TRIANGLES.map((deg) => (
          <polygon
            key={`saw-${deg}`}
            points="300,143 305.5,156.5 294.5,156.5"
            fill={`url(#${bronzeRidgeId})`}
            fillOpacity="0.78"
            transform={`rotate(${deg} 300 300)`}
          />
        ))}
      </g>

      {/* BAND 3 (r=116..140): TANGENT CIRCLES WITH CENTER DOTS (Văn vòng tròn tiếp tuyến) */}
      <g>
        {TANGENT_CIRCLES_INNER.map((deg) => (
          <g key={`tc-${deg}`} transform={`rotate(${deg} 300 300)`}>
            <circle
              cx="300"
              cy="172"
              r="7.2"
              stroke={`url(#${bronzeRidgeId})`}
              strokeWidth="1.25"
              fill="#1E3F36"
              fillOpacity="0.35"
            />
            <circle cx="300" cy="172" r="2" fill={`url(#${bronzeRidgeId})`} />
            {/* Tangent diagonal connector to next circle */}
            <line
              x1="305"
              y1="167"
              x2="314"
              y2="177"
              stroke={`url(#${bronzeRidgeId})`}
              strokeOpacity="0.55"
              strokeWidth="0.9"
            />
          </g>
        ))}
      </g>

      {/* BAND 2 (r=98..116): PARALLEL COMB STROKES (Văn răng lược) */}
      <g>
        {COMB_TICKS.map((deg) => (
          <line
            key={`comb-${deg}`}
            x1="300"
            y1="186"
            x2="300"
            y2="199"
            stroke={`url(#${bronzeRidgeId})`}
            strokeOpacity="0.72"
            strokeWidth="1.2"
            transform={`rotate(${deg} 300 300)`}
          />
        ))}
      </g>

      {/* BAND 1 (r=80..98): BEAD DOT RING */}
      <g>
        {BEAD_DOTS.map((deg) => (
          <circle
            key={`bead-${deg}`}
            cx="300"
            cy="211"
            r="2.1"
            fill={`url(#${bronzeRidgeId})`}
            fillOpacity="0.88"
            transform={`rotate(${deg} 300 300)`}
          />
        ))}
      </g>

      {/* CENTER (r=0..80): 14-RAY NGỌC LŨ SUN STAR + 14 PEACOCK-FEATHER TRIANGLES */}
      <g>
        {/* Recessed verdigris background inside sun halo */}
        <circle cx="300" cy="300" r="78" fill={`url(#${patinaGrooveId})`} />

        {/* 14 Peacock-Feather Triangles nestled between rays */}
        {SUN_RAYS.map((deg) => {
          const midDeg = deg + 360 / 28;
          return (
            <g key={`peacock-${deg}`} transform={`rotate(${midDeg} 300 300)`}>
              <path
                d="M 291 224 L 300 258 L 309 224"
                stroke={`url(#${bronzeRidgeId})`}
                strokeWidth="1.35"
                fill="none"
              />
              <path
                d="M 294.5 227 L 300 248 L 305.5 227"
                stroke={`url(#${bronzeRidgeId})`}
                strokeOpacity="0.72"
                strokeWidth="1"
                fill="none"
              />
              <circle cx="300" cy="233" r="2" fill="#2DD4BF" fillOpacity="0.8" />
            </g>
          );
        })}

        {/* 14 Raised Sharp Sun Rays */}
        {SUN_RAYS.map((deg) => (
          <polygon
            key={`ray-${deg}`}
            points="300,223 306.2,276 293.8,276"
            fill={`url(#${sunCoreId})`}
            stroke="#FEF3C7"
            strokeOpacity="0.35"
            strokeWidth="0.6"
            transform={`rotate(${deg} 300 300)`}
          />
        ))}

        {/* Raised Sun Hub */}
        <circle
          cx="300"
          cy="300"
          r="27"
          fill={`url(#${sunCoreId})`}
          stroke="#FEF3C7"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <circle cx="300" cy="300" r="17" fill="#17120E" fillOpacity="0.45" stroke="#EAD09A" strokeWidth="1" />
        <circle cx="300" cy="300" r="6" fill="#EAD09A" />
      </g>
    </svg>
  );
}

export default NgocLuDrumSvg;
