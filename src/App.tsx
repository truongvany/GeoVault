import { lazy, Suspense, useEffect } from 'react';
import { ArrowLeft, Landmark, Settings } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { musicEngine } from './audio/musicEngine';
import { soundSynth } from './audio/soundSynth';
import { setAuthApiBaseUrl, useAuthStore } from './store/authStore';
import { useSettingsStore } from './store/settingsStore';
import { useGameStore } from './store/useGameStore';
import { HubEntranceIntro } from './ui/HubEntranceIntro';
import { LandingPage } from './ui/LandingPage';
import { MobileLandscapeGuard } from './ui/components/MobileLandscapeGuard';
import { MobileTouchControls } from './ui/components/MobileTouchControls';

// Code-split heavy non-landing views & 3D WebGL pipelines so Landing Page loads zero Three.js/R3F
const loadGeoVaultCanvas = () =>
  import('./scene/GeoVaultCanvas').then((m) => ({ default: m.GeoVaultCanvas }));
const loadMainHubScreen = () =>
  import('./ui/MainHubScreen').then((m) => ({ default: m.MainHubScreen }));
const loadAudioStudioScreen = () =>
  import('./ui/AudioStudioScreen').then((m) => ({ default: m.AudioStudioScreen }));
const loadAuthScreen = () =>
  import('./ui/AuthScreen').then((m) => ({ default: m.AuthScreen }));
const loadExplorerHud = () =>
  import('./ui/ExplorerHud').then((m) => ({ default: m.ExplorerHud }));
const loadArtifactInspectHud = () =>
  import('./ui/ArtifactInspectHud').then((m) => ({ default: m.ArtifactInspectHud }));
const loadCoopLobbyModal = () =>
  import('./ui/CoopLobbyModal').then((m) => ({ default: m.CoopLobbyModal }));
const loadLoreDeskModal = () =>
  import('./ui/LoreDeskModal').then((m) => ({ default: m.LoreDeskModal }));
const loadPauseSettingsModal = () =>
  import('./ui/components/PauseSettingsModal').then((m) => ({ default: m.PauseSettingsModal }));

const GeoVaultCanvas = lazy(loadGeoVaultCanvas);
const MainHubScreen = lazy(loadMainHubScreen);
const AudioStudioScreen = lazy(loadAudioStudioScreen);
const AuthScreen = lazy(loadAuthScreen);
const ExplorerHud = lazy(loadExplorerHud);
const ArtifactInspectHud = lazy(loadArtifactInspectHud);
const CoopLobbyModal = lazy(loadCoopLobbyModal);
const LoreDeskModal = lazy(loadLoreDeskModal);
const PauseSettingsModal = lazy(loadPauseSettingsModal);

function HeritageLoadingFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex h-dvh w-screen flex-col items-center justify-center gap-4 bg-[#0B0907] text-stone-200 select-none"
    >
      <div className="relative flex h-12 w-12 items-center justify-center">
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-[#D4A359]/20 border-t-[#D4A359]" />
        <span className="h-2 w-2 rotate-45 border border-[#F59E0B]/80 bg-[#17120E]" />
      </div>
      <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#D4A359]/90">{label}</p>
    </div>
  );
}

export default function App() {
  const appScreen = useGameStore((s) => s.appScreen);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const uiMode = useGameStore((s) => s.uiMode);
  const activeModal = useGameStore((s) => s.activeModal);
  const showHubIntro = useGameStore((s) => s.showHubIntro);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const setHubSection = useGameStore((s) => s.setHubSection);
  const setUiMode = useGameStore((s) => s.setUiMode);

  useEffect(() => {
    soundSynth.bindAutoUnlock();
    const s = useSettingsStore.getState();
    soundSynth.setMuted(s.muted);
    soundSynth.setChannelVolumes({
      master: s.masterVolume,
      bgm: s.bgmVolume,
      ambience: s.ambienceVolume,
      sfx: s.sfxVolume,
      radarUi: s.radarUiVolume,
    });
    soundSynth.setStudioTuning({
      pitchSemitones: s.sfxMasterTune.pitchSemitones,
      filterHz: s.sfxMasterTune.filterHz,
      punch: s.sfxMasterTune.punch,
      caveReverbMix: s.caveReverbMix,
    });
    const unsubUnlock = soundSynth.onAudioUnlocked(() => {
      musicEngine.syncResumePending();
    });

    // When built for unified Cloudflare Workers Static Assets + API, automatically point Auth API to same origin
    if (
      import.meta.env.VITE_SAME_ORIGIN_API === 'true' &&
      !(import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() &&
      typeof window !== 'undefined'
    ) {
      setAuthApiBaseUrl(window.location.origin);
    }

    const restored = useAuthStore.getState().restoreSession();
    if (!restored) {
      useGameStore.getState().setAppScreen('landing');
    }
    return () => {
      unsubUnlock();
    };
  }, []);

  // Preload MainHubScreen chunk quietly while the 2.4s Bronze Drum intro plays
  useEffect(() => {
    if (appScreen === 'hub' && showHubIntro) {
      void loadMainHubScreen();
    }
  }, [appScreen, showHubIntro]);

  // Automatically crossfade heritage BGM per screen & active Vietnamese chapter
  useEffect(() => {
    if (appScreen === 'hub' || appScreen === 'landing' || appScreen === 'auth') {
      musicEngine.setCaveDepth(0);
      musicEngine.setGameScene('hub');
    } else if (appScreen === 'island') {
      musicEngine.setGameScene(currentChapter);
    } else if (appScreen === 'museum_3d') {
      musicEngine.setCaveDepth(0);
      musicEngine.setGameScene('museum_3d');
    } else {
      musicEngine.setGameScene(null);
    }
  }, [appScreen, currentChapter]);

  const handleReturnFromMuseum3D = () => {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore pointer lock exit errors
    }
    setHubSection('home');
    setAppScreen('hub');
  };

  const handleResumeMuseum3D = () => {
    // Always exit paused state first so rejected/unavailable pointer lock never traps the user
    setUiMode('exploring');
    soundSynth.unlockAudio();
    const canvas = document.querySelector('canvas');
    try {
      const req = canvas?.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (req && typeof req.catch === 'function') {
        req.catch(() => {
          // Ignore pointer lock cooldown / unsupported errors
        });
      }
    } catch {
      // Ignore pointer lock cooldown errors
    }
  };

  const handleOpenMuseumPause = () => {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore pointer lock exit errors
    }
    setUiMode('paused');
  };

  return (
    <MotionConfig reducedMotion="user">
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0B0907] text-stone-100">
      {appScreen === 'landing' && <LandingPage />}

      {appScreen === 'auth' && (
        <Suspense fallback={<HeritageLoadingFallback label="Đang mở Cổng Đăng Nhập..." />}>
          <AuthScreen />
        </Suspense>
      )}

      {appScreen === 'audio_studio' && (
        <Suspense fallback={<HeritageLoadingFallback label="Đang mở Phòng Thu Di Sản..." />}>
          <AudioStudioScreen />
        </Suspense>
      )}

      {appScreen === 'hub' && (
        <>
          {showHubIntro ? (
            <HubEntranceIntro />
          ) : (
            <Suspense fallback={<HeritageLoadingFallback label="Đang mở Sảnh Chính..." />}>
              <MainHubScreen />
            </Suspense>
          )}
          {activeModal === 'artifact_inspect' && (
            <Suspense fallback={null}>
              <ArtifactInspectHud />
            </Suspense>
          )}
          {activeModal === 'coop_lobby' && (
            <Suspense fallback={null}>
              <CoopLobbyModal />
            </Suspense>
          )}
        </>
      )}

      {appScreen === 'island' && (
        <div className="relative h-dvh w-screen overflow-hidden">
          <Suspense fallback={<HeritageLoadingFallback label="Đang khởi tạo Khu Khai Quật 3D..." />}>
            <GeoVaultCanvas mode="island" />
            <ExplorerHud />
          </Suspense>
          {activeModal === 'lore_desk' && (
            <Suspense fallback={null}>
              <LoreDeskModal />
            </Suspense>
          )}
          {activeModal === 'artifact_inspect' && (
            <Suspense fallback={null}>
              <ArtifactInspectHud />
            </Suspense>
          )}
          {activeModal === 'coop_lobby' && (
            <Suspense fallback={null}>
              <CoopLobbyModal />
            </Suspense>
          )}
        </div>
      )}

      {appScreen === 'museum_3d' && (
        <div className="relative h-dvh w-screen overflow-hidden">
          <Suspense fallback={<HeritageLoadingFallback label="Đang mở Bảo Tàng Di Sản 3D..." />}>
            <GeoVaultCanvas mode="museum_3d" />
          </Suspense>

          {/* Dual-Thumb Mobile Touch Controls for 3D Museum */}
          <MobileTouchControls mode="museum_3d" />

          {/* Minimal 3D Museum Navigation Overlay */}
          <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 p-4">
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={handleReturnFromMuseum3D}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4A359]/45 bg-[#0B0907]/85 px-4 py-2 text-xs font-bold text-amber-100 shadow-lg backdrop-blur-md transition hover:border-[#D4A359] hover:bg-[#17120E]"
              >
                <ArrowLeft className="h-4 w-4 text-[#D4A359]" />
                Quay về Sảnh Chính
              </button>
              <button
                type="button"
                onClick={handleOpenMuseumPause}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4A359]/35 bg-[#0B0907]/85 px-3.5 py-2 text-xs font-semibold text-amber-100 shadow-lg backdrop-blur-md transition hover:border-[#D4A359] hover:bg-[#17120E]"
              >
                <Settings className="h-4 w-4 text-[#D4A359]" />
                Cài đặt
              </button>
            </div>

            <div className="hidden items-center gap-2 rounded-xl border border-[#D4A359]/25 bg-[#0B0907]/80 px-3.5 py-2 text-xs text-stone-200 backdrop-blur-md sm:flex">
              <Landmark className="h-4 w-4 text-[#D4A359]" />
              <span className="font-semibold text-amber-100">Bảo Tàng Di Sản 3D</span>
              <span className="text-stone-500">·</span>
              <span className="text-stone-400">
                WASD di chuyển · [E] Xem hiện vật · [ESC] Tạm dừng &amp; Cài đặt
              </span>
            </div>
          </div>

          <Suspense fallback={null}>
            <PauseSettingsModal
              open={uiMode === 'paused' && activeModal === null}
              context="museum_3d"
              onClose={handleResumeMuseum3D}
              onResume={handleResumeMuseum3D}
              onReturnToHub={handleReturnFromMuseum3D}
            />
          </Suspense>

          {activeModal === 'artifact_inspect' && (
            <Suspense fallback={null}>
              <ArtifactInspectHud />
            </Suspense>
          )}
        </div>
      )}

      {/* Auto-Landscape Prompt & Fullscreen Lock for Mobile Players Once Inside Game */}
      <MobileLandscapeGuard
        active={appScreen === 'hub' || appScreen === 'island' || appScreen === 'museum_3d'}
      />
    </main>
    </MotionConfig>
  );
}
