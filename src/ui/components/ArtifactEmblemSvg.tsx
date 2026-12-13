/**
 * 24 distinct engraved vector emblems for every artifact `meshKind` in GeoVault.
 * Renders as burnished antique bronze/jade when discovered, or mysterious dark silhouette when locked.
 */

interface ArtifactEmblemSvgProps {
  meshKind: string;
  discovered: boolean;
  isGradeS?: boolean;
  className?: string;
}

export function ArtifactEmblemSvg({
  meshKind,
  discovered,
  isGradeS = false,
  className = 'h-14 w-14',
}: ArtifactEmblemSvgProps) {
  const stroke = discovered ? (isGradeS ? '#FBBF24' : '#D4A359') : '#57534E';
  const accent = discovered ? (isGradeS ? '#2DD4BF' : '#F59E0B') : '#44403C';
  const fillSoft = discovered
    ? isGradeS
      ? 'rgba(251, 191, 36, 0.14)'
      : 'rgba(212, 163, 89, 0.12)'
    : 'rgba(87, 83, 78, 0.12)';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {meshKind === 'dong_son_bronze_drum' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="32" cy="18" rx="20" ry="6" fill={fillSoft} />
          <path d="M12 18 C11 26, 17 29, 19 36 L16 50 C22 54, 42 54, 48 50 L45 36 C47 29, 53 26, 52 18" fill={fillSoft} />
          <circle cx="32" cy="18" r="3.2" stroke={accent} />
          <path d="M16 32 H48 M18 40 H46" strokeOpacity="0.6" strokeWidth="1.2" />
          <path d="M13 24 C9 25, 9 30, 14 30 M51 24 C55 25, 55 30, 50 30" stroke={accent} />
        </g>
      )}

      {meshKind === 'dong_son_dagger' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="11" r="4" fill={fillSoft} stroke={accent} />
          <path d="M27 16 H37 L35 26 H29 Z" fill={fillSoft} />
          <path d="M23 26 H41 L38 30 H26 Z" stroke={accent} />
          <path d="M27 30 L32 56 L37 30 Z" fill={fillSoft} />
          <line x1="32" y1="30" x2="32" y2="52" stroke={accent} strokeWidth="1.2" />
        </g>
      )}

      {meshKind === 'dong_son_bronze_jar' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 16 C25 11, 39 11, 43 16" stroke={accent} />
          <ellipse cx="32" cy="18" rx="13" ry="3.5" fill={fillSoft} />
          <path d="M19 18 L21 50 C25 53, 39 53, 43 50 L45 18" fill={fillSoft} />
          <path d="M20 28 H44 M21 38 H43" stroke={accent} strokeWidth="1.2" strokeOpacity="0.7" />
          <path d="M18 23 C14 24, 14 29, 19 29 M46 23 C50 24, 50 29, 45 29" />
        </g>
      )}

      {meshKind === 'dong_son_plowshare' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 12 H38 L37 22 H27 Z" fill={fillSoft} />
          <path d="M27 22 C16 25, 11 33, 14 40 C20 42, 26 48, 32 55 C38 48, 44 42, 50 40 C53 33, 48 25, 37 22 Z" fill={fillSoft} />
          <path d="M32 22 V52" stroke={accent} strokeWidth="1.3" />
        </g>
      )}

      {meshKind === 'dong_son_battle_axe' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 12 H38 L36 26 H28 Z" fill={fillSoft} />
          <path d="M28 26 C24 34, 14 38, 12 46 C22 52, 42 52, 52 46 C50 38, 40 34, 36 26 Z" fill={fillSoft} />
          <path d="M22 42 Q32 36, 42 42" stroke={accent} strokeWidth="1.3" />
        </g>
      )}

      {meshKind === 'dong_son_bronze_mirror' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="32" r="20" fill={fillSoft} />
          <circle cx="32" cy="32" r="14" stroke={accent} strokeDasharray="3 3" strokeWidth="1.3" />
          <circle cx="32" cy="32" r="5" fill={fillSoft} stroke={accent} />
        </g>
      )}

      {meshKind === 'dong_son_earring' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 24 C22 15, 42 15, 42 24" />
          <path d="M22 24 L13 31 L18 43 L27 38 M42 24 L51 31 L46 43 L37 38" fill={fillSoft} />
          <path d="M27 38 C29 44, 35 44, 37 38" stroke={accent} />
          <circle cx="19" cy="33" r="1.4" fill={accent} />
          <circle cx="45" cy="33" r="1.4" fill={accent} />
        </g>
      )}

      {meshKind === 'dong_son_arrowheads' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 10 L40 36 L32 32 L24 36 Z" fill={fillSoft} />
          <line x1="32" y1="10" x2="32" y2="54" stroke={accent} />
          <path d="M18 22 L22 36 L14 38 Z M46 22 L50 38 L42 36 Z" strokeOpacity="0.6" />
        </g>
      )}

      {meshKind === 'champa_apsara' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 52 V24 C18 14, 46 14, 46 24 V52 Z" fill={fillSoft} />
          <circle cx="32" cy="24" r="4" stroke={accent} />
          <path d="M32 28 C27 32, 24 38, 28 45 M32 28 C37 32, 40 38, 36 45" stroke={accent} />
          <path d="M24 33 C20 30, 20 26, 23 24 M40 33 C44 30, 44 26, 41 24" />
        </g>
      )}

      {meshKind === 'champa_golden_crown' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 46 L17 24 L25 32 L32 14 L39 32 L47 24 L50 46 Z" fill={fillSoft} />
          <rect x="14" y="46" width="36" height="5" rx="2" fill={fillSoft} stroke={accent} />
          <circle cx="32" cy="34" r="2.8" fill={accent} />
        </g>
      )}

      {meshKind === 'champa_tra_kieu_altar' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="12" y="44" width="40" height="8" rx="1.5" fill={fillSoft} />
          <rect x="16" y="28" width="32" height="16" fill={fillSoft} />
          <path d="M12 28 L16 22 H48 L52 28 Z" stroke={accent} fill={fillSoft} />
          <path d="M22 36 H42" stroke={accent} strokeDasharray="3 3" />
        </g>
      )}

      {meshKind === 'champa_garuda_relief' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 16 L37 24 L32 30 L27 24 Z" fill={fillSoft} stroke={accent} />
          <path d="M27 26 C18 22, 10 26, 10 35 C16 37, 22 35, 27 38" fill={fillSoft} />
          <path d="M37 26 C46 22, 54 26, 54 35 C48 37, 42 35, 37 38" fill={fillSoft} />
          <path d="M26 38 L22 50 M38 38 L42 50 M27 38 H37" />
        </g>
      )}

      {meshKind === 'champa_linga_yoni' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 42 H46 L54 46 L46 50 H14 Z" fill={fillSoft} />
          <rect x="18" y="34" width="24" height="8" fill={fillSoft} />
          <path d="M26 34 V20 C26 15, 34 15, 34 20 V34" fill={fillSoft} stroke={accent} />
        </g>
      )}

      {meshKind === 'champa_kosa_mask' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 22 C20 12, 44 12, 44 22 V38 C44 48, 36 53, 32 53 C28 53, 20 48, 20 38 Z" fill={fillSoft} />
          <path d="M25 28 H29 M35 28 H39" stroke={accent} />
          <path d="M32 29 V36 M27 42 Q32 45, 37 42" stroke={accent} />
          <path d="M26 16 L32 10 L38 16" stroke={accent} />
        </g>
      )}

      {meshKind === 'champa_go_sanh_vase' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M25 12 H39 L37 20 C44 25, 46 38, 40 50 H24 C18 38, 20 25, 27 20 Z" fill={fillSoft} />
          <path d="M22 31 H42 M23 39 H41" stroke={accent} strokeWidth="1.2" />
        </g>
      )}

      {meshKind === 'champa_gold_coin' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="32" r="18" fill={fillSoft} />
          <circle cx="32" cy="32" r="13" stroke={accent} strokeWidth="1.2" />
          <path d="M32 22 L35 29 L42 32 L35 35 L32 42 L29 35 L22 32 L29 29 Z" stroke={accent} fill={fillSoft} />
        </g>
      )}

      {meshKind === 'imperial_gold_seal' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="14" y="38" width="36" height="14" rx="2" fill={fillSoft} />
          <path d="M22 38 C22 24, 28 16, 32 16 C36 16, 42 24, 42 38" stroke={accent} fill={fillSoft} />
          <circle cx="32" cy="24" r="3" stroke={accent} />
          <line x1="18" y1="45" x2="46" y2="45" stroke={accent} strokeWidth="1.2" />
        </g>
      )}

      {meshKind === 'imperial_royal_scroll' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="16" y="16" width="32" height="32" fill={fillSoft} />
          <rect x="12" y="13" width="40" height="5" rx="2.5" stroke={accent} fill={fillSoft} />
          <rect x="12" y="46" width="40" height="5" rx="2.5" stroke={accent} fill={fillSoft} />
          <path d="M23 26 H41 M23 32 H41 M23 38 H35" stroke={accent} strokeWidth="1.3" />
        </g>
      )}

      {meshKind === 'imperial_chu_dau_vase' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M27 11 H37 L35 20 C45 24, 47 37, 39 51 H25 C17 37, 19 24, 29 20 Z" fill={fillSoft} />
          <circle cx="32" cy="34" r="6" stroke={accent} strokeWidth="1.3" />
          <path d="M22 26 Q32 23, 42 26 M24 44 H40" stroke={accent} strokeWidth="1.1" />
        </g>
      )}

      {meshKind === 'imperial_bodhi_leaf' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 10 C44 20, 48 34, 42 46 C38 51, 26 51, 22 46 C16 34, 20 20, 32 10 Z" fill={fillSoft} />
          <path d="M32 16 V52 M32 28 L25 34 M32 34 L39 40" stroke={accent} strokeWidth="1.3" />
        </g>
      )}

      {meshKind === 'imperial_ceremonial_sword' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 8 L36 40 H28 Z" fill={fillSoft} />
          <path d="M20 40 H44" stroke={accent} strokeWidth="2.2" />
          <line x1="32" y1="40" x2="32" y2="54" stroke={stroke} strokeWidth="2.4" />
          <circle cx="32" cy="55" r="2.5" fill={accent} />
        </g>
      )}

      {meshKind === 'imperial_jade_pendant' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="14" r="3" stroke={accent} />
          <polygon points="32,19 46,32 32,52 18,32" fill={fillSoft} />
          <circle cx="32" cy="33" r="5" stroke={accent} />
        </g>
      )}

      {meshKind === 'imperial_celadon_plate' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="32" cy="34" rx="22" ry="12" fill={fillSoft} />
          <ellipse cx="32" cy="34" rx="13" ry="6.5" stroke={accent} strokeWidth="1.2" />
          <circle cx="32" cy="34" r="3" stroke={accent} />
        </g>
      )}

      {meshKind === 'imperial_bronze_coin' && (
        <g stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="32" r="19" fill={fillSoft} />
          <rect x="25" y="25" width="14" height="14" stroke={accent} />
          <circle cx="32" cy="32" r="14" strokeOpacity="0.45" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
}
