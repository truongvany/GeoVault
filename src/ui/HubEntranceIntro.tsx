/**
 * T20.2 — Mandatory 2.8-second Cinematic Temple Gate Entrance Intro.
 * - Zero skip button & zero keyboard cancel: ALWAYS plays in full whenever entering the 3D Lobby
 * - Dual Carved Obsidian & Cast-Bronze Temple Gate Doors split smoothly apart in the final 850ms,
 *   unveiling the live 3D Relic Sanctuary directly beneath
 * - Synchronized with the 14-ray Ngọc Lũ Sunburst seal, volumetric god-rays, and subtle bronze chime
 * - Respects `prefers-reduced-motion` (calm 950ms reveal, still mandatory without skip)
 */

import { useEffect, useState } from 'react';
import { soundSynth } from '../audio/soundSynth';
import { useAuthStore } from '../store/authStore';
import { useGameStore } from '../store/useGameStore';
import { NgocLuDrumSvg } from './components/NgocLuDrumSvg';

const INTRO_SPLIT_START_MS = 1950;
const INTRO_TOTAL_MS = 2800;
const REDUCED_SPLIT_START_MS = 550;
const REDUCED_TOTAL_MS = 950;

const EMBER_RAYS = Array.from({ length: 14 }, (_, i) => ({
  angle: (i * 360) / 14,
  length: i % 2 === 0 ? 124 : 92,
  delayMs: (i % 5) * 70,
  jade: i % 4 === 2,
}));

export function HubEntranceIntro() {
  const showHubIntro = useGameStore((s) => s.showHubIntro);
  const setShowHubIntro = useGameStore((s) => s.setShowHubIntro);
  const displayName = useGameStore((s) => s.displayName);
  const user = useAuthStore((s) => s.user);

  const [openingDoors, setOpeningDoors] = useState(false);
  const [progressActive, setProgressActive] = useState(false);

  useEffect(() => {
    if (!showHubIntro) {
      setOpeningDoors(false);
      setProgressActive(false);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const splitMs = prefersReduced ? REDUCED_SPLIT_START_MS : INTRO_SPLIT_START_MS;
    const totalMs = prefersReduced ? REDUCED_TOTAL_MS : INTRO_TOTAL_MS;

    setOpeningDoors(false);
    setProgressActive(false);

    // Subtle ceremonial bronze chime (gracefully no-ops if browser hasn't unlocked audio yet)
    try {
      soundSynth.playStoryChime();
    } catch {
      // Ignore autoplay lock
    }

    const rafId = window.requestAnimationFrame(() => {
      setProgressActive(true);
    });

    const splitTimer = window.setTimeout(() => {
      setOpeningDoors(true);
    }, splitMs);

    const endTimer = window.setTimeout(() => {
      setShowHubIntro(false);
    }, totalMs);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(splitTimer);
      window.clearTimeout(endTimer);
    };
  }, [showHubIntro, setShowHubIntro]);

  if (!showHubIntro) return null;

  const explorerName = user?.displayName || displayName || 'Nhà Khảo Cổ';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Đang khai mở Đại Sảnh Khảo Cổ GeoVault"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden select-none"
    >
      {/* LEFT CARVED OBSIDIAN TEMPLE GATE LEAF */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1/2 overflow-hidden bg-[#090705] transition-transform duration-[850ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
        style={{
          transform: openingDoors ? 'translateX(-102%)' : 'translateX(0%)',
          backgroundImage:
            'radial-gradient(circle at 100% 48%, rgba(212,163,89,0.22) 0%, rgba(28,20,12,0.72) 34%, rgba(9,7,5,0.99) 76%)',
        }}
      >
        {/* Engraved inner brass gate border + corner framing */}
        <div className="absolute inset-y-0 right-0 w-[2px] bg-gradient-to-b from-transparent via-[#F5C563]/85 to-transparent shadow-[0_0_24px_rgba(245,158,11,0.75)]" />
        <div className="absolute inset-y-8 right-5 w-px bg-gradient-to-b from-transparent via-[#D4A359]/25 to-transparent" />
        <div className="pointer-events-none absolute left-6 top-6 h-10 w-10 border-l-2 border-t-2 border-[#D4A359]/45" />
        <div className="pointer-events-none absolute bottom-6 left-6 h-10 w-10 border-b-2 border-l-2 border-[#D4A359]/45" />
      </div>

      {/* RIGHT CARVED OBSIDIAN TEMPLE GATE LEAF */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-1/2 overflow-hidden bg-[#090705] transition-transform duration-[850ms] ease-[cubic-bezier(0.76,0,0.24,1)]"
        style={{
          transform: openingDoors ? 'translateX(102%)' : 'translateX(0%)',
          backgroundImage:
            'radial-gradient(circle at 0% 48%, rgba(212,163,89,0.22) 0%, rgba(28,20,12,0.72) 34%, rgba(9,7,5,0.99) 76%)',
        }}
      >
        {/* Engraved inner brass gate border + corner framing */}
        <div className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-transparent via-[#F5C563]/85 to-transparent shadow-[0_0_24px_rgba(245,158,11,0.75)]" />
        <div className="absolute inset-y-8 left-5 w-px bg-gradient-to-b from-transparent via-[#D4A359]/25 to-transparent" />
        <div className="pointer-events-none absolute right-6 top-6 h-10 w-10 border-r-2 border-t-2 border-[#D4A359]/45" />
        <div className="pointer-events-none absolute bottom-6 right-6 h-10 w-10 border-b-2 border-r-2 border-[#D4A359]/45" />
      </div>

      {/* CENTRAL SEAL MEDALLION, VOLUMETRIC GOD-RAYS & TITLE (fades cleanly as gates split!) */}
      <div
        className={`relative z-10 flex flex-col items-center px-6 text-center transition-all duration-500 ease-out ${
          openingDoors ? 'scale-110 opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        {/* Rotating Volumetric Sun Rays behind the Seal */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[40%] h-[110vmax] w-[110vmax] -translate-x-1/2 -translate-y-1/2 opacity-45"
          style={{
            WebkitMaskImage:
              'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.32) 32%, transparent 62%)',
            maskImage:
              'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.32) 32%, transparent 62%)',
          }}
        >
          <div
            className="h-full w-full"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, rgba(245,158,11,0.3) 10deg, transparent 22deg, transparent 52deg, rgba(45,212,191,0.16) 62deg, transparent 76deg, transparent 106deg, rgba(212,163,89,0.28) 118deg, transparent 132deg, transparent 168deg, rgba(245,158,11,0.25) 180deg, transparent 196deg, transparent 234deg, rgba(45,212,191,0.15) 246deg, transparent 262deg, transparent 296deg, rgba(212,163,89,0.26) 308deg, transparent 324deg, transparent 360deg)',
              animation: 'spin-drum 36s linear infinite',
            }}
          />
        </div>

        {/* Centerpiece Authentic Ngọc Lũ 14-Ray Bronze Sun Crest */}
        <div
          className="relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64"
          style={{ animation: 'drum-flare 2.1s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
        >
          {/* Expanding golden & jade shockwave rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-[#F59E0B]/55 animate-ping"
            style={{ animationDuration: '2.2s' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-full border border-[#D4A359]/30 animate-ping"
            style={{ animationDuration: '2.5s', animationDelay: '0.25s' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-8 rounded-full border border-[#2DD4BF]/20"
          />

          {/* 14 Radial Glowing Ember Streaks */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {EMBER_RAYS.map((ray) => (
              <span
                key={ray.angle}
                className="absolute left-1/2 top-1/2 origin-left"
                style={{
                  width: `${ray.length}px`,
                  height: '1.5px',
                  transform: `translateY(-50%) rotate(${ray.angle}deg) translateX(46px)`,
                  background: ray.jade
                    ? 'linear-gradient(90deg, rgba(45,212,191,0.9), rgba(212,163,89,0.4), transparent)'
                    : 'linear-gradient(90deg, rgba(254,243,199,0.95), rgba(245,158,11,0.45), transparent)',
                  boxShadow: ray.jade
                    ? '0 0 8px rgba(45,212,191,0.75)'
                    : '0 0 8px rgba(245,158,11,0.75)',
                  opacity: 0.72,
                  animation: `dust-float 2.2s ease-out ${ray.delayMs}ms infinite`,
                }}
              />
            ))}
          </div>

          <div
            className="relative z-10 h-full w-full"
            style={{ animation: 'spin-drum 28s linear infinite' }}
          >
            <NgocLuDrumSvg
              detailed
              className="h-full w-full drop-shadow-[0_0_38px_rgba(245,158,11,0.45)]"
            />
          </div>
        </div>

        {/* Engraved Game Emblem Title */}
        <p className="mt-6 text-[11px] font-semibold tracking-[0.34em] uppercase text-[#D4A359]/90">
          Kho Tàng Địa Tầng · Khai Mở Đại Sảnh
        </p>
        <h1 className="font-heritage mt-2 bg-gradient-to-b from-[#FFF7DF] via-[#F4CA73] to-[#B67E2F] bg-clip-text text-4xl font-semibold tracking-[0.22em] text-transparent sm:text-5xl">
          GEOVAULT
        </h1>
        <p className="mt-2.5 text-sm text-[#D6C6B0]">
          Chào mừng trở lại,{' '}
          <span className="font-semibold text-[#FDE68A]">{explorerName}</span>
        </p>

        {/* Sleek Bronze Gate-Unlock Progress Filament (NO Skip Button!) */}
        <div className="mt-7 flex w-56 flex-col items-center gap-2">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-[#D4A359]/20">
            <div
              className="h-full origin-left bg-gradient-to-r from-[#D4A359] via-[#FDE68A] to-[#5EEAD4] transition-transform duration-[1900ms] ease-out"
              style={{ transform: progressActive ? 'scaleX(1)' : 'scaleX(0.04)' }}
            />
          </div>
          <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#9A8A77]">
            Đang mở cổng đại sảnh 3D
          </span>
        </div>
      </div>
    </div>
  );
}

export default HubEntranceIntro;
