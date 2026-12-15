/**
 * T20+ — AuthScreen.tsx
 * Full-page Obsidian Temple Gate Auth Route reusing the Split-Panel AAA `EmbeddedAuthCard`.
 */

import { ArrowLeft } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { EmbeddedAuthCard } from './components/EmbeddedAuthCard';
import { HeritageBackdrop } from './components/HeritageBackdrop';

export function AuthScreen() {
  const setAppScreen = useGameStore((s) => s.setAppScreen);

  return (
    <div className="relative flex min-h-full w-full flex-col items-center justify-center overflow-y-auto bg-[#080605] p-4 text-stone-100">
      <HeritageBackdrop chapterId="dong_son" interactiveParallax intensity="rich" className="fixed" />

      <button
        type="button"
        onClick={() => setAppScreen('landing')}
        className="rpg-corner-panel btn-press fixed top-5 left-5 z-20 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold tracking-wider uppercase text-[#FDE68A] hover:border-[#F5C563]/70"
      >
        <ArrowLeft className="h-4 w-4 text-[#D4A359]" />
        <span>Quay lại Trang Chủ</span>
      </button>

      <div className="relative z-10 flex w-full max-w-[780px] flex-col items-center">
        <EmbeddedAuthCard />
      </div>
    </div>
  );
}

export default AuthScreen;
