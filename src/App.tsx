import { useEffect } from 'react';
import { ArrowLeft, Landmark } from 'lucide-react';
import { soundSynth } from './audio/soundSynth';
import { GeoVaultCanvas } from './scene/GeoVaultCanvas';
import { useAuthStore } from './store/authStore';
import { useGameStore } from './store/useGameStore';
import { ArtifactInspectHud } from './ui/ArtifactInspectHud';
import { AuthScreen } from './ui/AuthScreen';
import { ChapterMapModal } from './ui/ChapterMapModal';
import { ChestUnboxModal } from './ui/ChestUnboxModal';
import { CoopLobbyModal } from './ui/CoopLobbyModal';
import { ExplorerHud } from './ui/ExplorerHud';
import { ForgeShopModal } from './ui/ForgeShopModal';
import { LoreDeskModal } from './ui/LoreDeskModal';
import { MainHubScreen } from './ui/MainHubScreen';

export default function App() {
  const appScreen = useGameStore((s) => s.appScreen);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const setHubSection = useGameStore((s) => s.setHubSection);

  useEffect(() => {
    soundSynth.bindAutoUnlock();
    useAuthStore.getState().restoreSession();
  }, []);

  const handleReturnFromMuseum3D = () => {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    setHubSection('museum');
    setAppScreen('hub');
  };

  return (
    <main className="relative h-full w-full overflow-hidden bg-stone-950 text-stone-100">
      {appScreen === 'auth' && <AuthScreen />}

      {appScreen === 'hub' && (
        <>
          <MainHubScreen />
          <ArtifactInspectHud />
          <CoopLobbyModal />
        </>
      )}

      {appScreen === 'island' && (
        <>
          <GeoVaultCanvas mode="island" />
          <ExplorerHud />
          <ChestUnboxModal />
          <ForgeShopModal />
          <ChapterMapModal />
          <LoreDeskModal />
          <ArtifactInspectHud />
          <CoopLobbyModal />
        </>
      )}

      {appScreen === 'museum_3d' && (
        <>
          <GeoVaultCanvas mode="museum_3d" />

          {/* Minimal 3D Museum Navigation Overlay */}
          <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between p-4">
            <button
              type="button"
              onClick={handleReturnFromMuseum3D}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-amber-400/45 bg-stone-950/85 px-4 py-2 text-xs font-bold text-amber-100 shadow-lg backdrop-blur-md transition hover:border-amber-300 hover:bg-stone-900"
            >
              <ArrowLeft className="h-4 w-4 text-amber-400" />
              Quay về Sảnh Chính
            </button>

            <div className="hidden items-center gap-2 rounded-xl border border-stone-700/80 bg-stone-950/80 px-3.5 py-2 text-xs text-stone-200 backdrop-blur-md sm:flex">
              <Landmark className="h-4 w-4 text-amber-400" />
              <span className="font-semibold text-amber-100">Bảo Tàng Di Sản 3D</span>
              <span className="text-stone-500">·</span>
              <span className="text-stone-400">
                WASD di chuyển · [E] Xem hiện vật · [ESC] Hiện chuột
              </span>
            </div>
          </div>

          <ArtifactInspectHud />
        </>
      )}
    </main>
  );
}
