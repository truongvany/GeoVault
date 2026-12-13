/**
 * AuthScreen.tsx — Lightweight Obsidian Auth Route (no heavy 3D canvas).
 * Reuses `EmbeddedAuthCard` over the blurred Ngọc Lũ artwork backdrop so any flow
 * navigating directly to `appScreen === 'auth'` matches the new editorial Landing Page.
 */

import { ArrowLeft } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { EmbeddedAuthCard } from './components/EmbeddedAuthCard';
import { GeoVaultLogo } from './components/GeoVaultLogo';

export function AuthScreen() {
  const setAppScreen = useGameStore((s) => s.setAppScreen);

  return (
    <div className="relative flex min-h-full w-full flex-col items-center justify-center overflow-y-auto bg-[#090706] p-4 text-stone-100">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        <img
          src="/images/landing/hero-ngoc-lu.jpg"
          alt=""
          className="h-full w-full scale-105 object-cover opacity-35 blur-md"
        />
        <div className="absolute inset-0 bg-[#090706]/75" />
      </div>

      <button
        type="button"
        onClick={() => setAppScreen('landing')}
        className="fixed top-4 left-4 z-20 inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-stone-950/80 px-3.5 py-2 text-xs font-semibold text-amber-100 backdrop-blur-md transition hover:border-amber-400"
      >
        <ArrowLeft className="h-4 w-4 text-amber-400" />
        Quay lại Trang Chủ
      </button>

      <div className="relative z-10 flex w-full max-w-[420px] flex-col items-center gap-5">
        <GeoVaultLogo size="md" showSubtitle />
        <EmbeddedAuthCard />
      </div>
    </div>
  );
}

export default AuthScreen;
