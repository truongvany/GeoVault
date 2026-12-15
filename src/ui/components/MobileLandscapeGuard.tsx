/**
 * M21 — MobileLandscapeGuard.tsx
 * Enforces horizontal landscape play whenever a touch mobile player enters the game
 * (`hub`, `island`, `museum_3d`).
 * - Tapping the forged-gold button invokes Fullscreen + `screen.orientation.lock('landscape')`
 *   so Android Chrome flips straight into immersive landscape gameplay in 1 tap.
 * - On iOS Safari, gently prompts the player to rotate their phone sideways and disappears
 *   immediately the instant `innerWidth > innerHeight`.
 */

import { Maximize2, Smartphone } from 'lucide-react';
import { requestGameLandscape, useMobileLandscapeState } from '../../utils/mobileOrientation';
import { GeoVaultLogo } from './GeoVaultLogo';

interface MobileLandscapeGuardProps {
  active: boolean;
}

export function MobileLandscapeGuard({ active }: MobileLandscapeGuardProps) {
  const { isTouchMobile, isPortrait } = useMobileLandscapeState();

  if (!active || !isTouchMobile || !isPortrait) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xoay ngang điện thoại để vào game"
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#080605]/96 px-6 text-center backdrop-blur-xl select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 42%, rgba(212,163,89,0.20) 0%, rgba(11,9,7,0.98) 68%)',
      }}
    >
      <GeoVaultLogo size="sm" showSubtitle />

      {/* Animated Rotating Phone Emblem */}
      <div className="relative mt-8 flex h-24 w-24 items-center justify-center rounded-2xl border border-[#D4A359]/45 bg-[#15100B] shadow-[0_0_32px_rgba(212,163,89,0.2)]">
        <Smartphone
          className="h-12 w-12 text-[#FDE68A]"
          style={{ animation: 'phone-rotate-landscape 2.2s ease-in-out infinite' }}
        />
      </div>

      <p className="mt-6 font-mono text-[10px] font-semibold tracking-[0.26em] uppercase text-[#D4A359]">
        Chế Độ Toàn Màn Hình Ngang
      </p>
      <h2 className="font-heritage mt-2 text-2xl font-semibold text-[#FEF6E4]">
        Xoay Ngang Điện Thoại Để Vào Game
      </h2>
      <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-[#B9AA98]">
        GeoVault được thiết kế tối ưu theo chiều ngang với cụm phím cảm ứng 2 tay cho trải nghiệm đào hầm 3D và Sảnh Bảo Tàng mượt mà nhất.
      </p>

      <button
        type="button"
        onClick={() => {
          void requestGameLandscape();
        }}
        className="rpg-play-cta btn-press mt-7 inline-flex items-center gap-2.5 px-7 py-3.5 text-xs font-bold tracking-[0.14em] uppercase text-[#140D05]"
      >
        <Maximize2 className="h-4 w-4" />
        <span>Xoay Ngang Toàn Màn Hình</span>
      </button>

      <p className="mt-4 text-[11px] text-[#8A7D6D]">
        (Nếu dùng iPhone/iPad, tắt Khóa Xoay và xoay ngang máy để tiếp tục ngay)
      </p>
    </div>
  );
}

export default MobileLandscapeGuard;
