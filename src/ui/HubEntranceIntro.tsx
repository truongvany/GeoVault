/**
 * T7.4 (Craft Upgrade) — Cinematic 2.4-second Ngọc Lũ Bronze Drum Entrance Intro.
 * Uses the 100% historically faithful `<NgocLuDrumSvg detailed />` centerpiece with
 * volumetric rotating god-rays, expanding golden/jade shockwave rings, 14 radial ember
 * streaks, and an engraved metallic serif title. Respects `prefers-reduced-motion`.
 */

import { useCallback, useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useGameStore } from '../store/useGameStore';
import { NgocLuDrumSvg } from './components/NgocLuDrumSvg';

const INTRO_DURATION_MS = 2400;
const INTRO_FADE_START_MS = 1920;
const REDUCED_DURATION_MS = 400;
const REDUCED_FADE_START_MS = 180;

const EMBER_RAYS = Array.from({ length: 14 }, (_, i) => ({
  angle: (i * 360) / 14,
  length: i % 2 === 0 ? 116 : 88,
  delayMs: (i % 5) * 65,
  jade: i % 4 === 2,
}));

export function HubEntranceIntro() {
  const showHubIntro = useGameStore((s) => s.showHubIntro);
  const setShowHubIntro = useGameStore((s) => s.setShowHubIntro);
  const displayName = useGameStore((s) => s.displayName);
  const user = useAuthStore((s) => s.user);

  const [fadingOut, setFadingOut] = useState(false);

  const dismiss = useCallback(() => {
    setShowHubIntro(false);
  }, [setShowHubIntro]);

  useEffect(() => {
    if (!showHubIntro) {
      setFadingOut(false);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fadeMs = prefersReduced ? REDUCED_FADE_START_MS : INTRO_FADE_START_MS;
    const totalMs = prefersReduced ? REDUCED_DURATION_MS : INTRO_DURATION_MS;

    setFadingOut(false);

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, fadeMs);

    const endTimer = window.setTimeout(() => {
      setShowHubIntro(false);
    }, totalMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        setShowHubIntro(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(endTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showHubIntro, setShowHubIntro]);

  if (!showHubIntro) return null;

  const explorerName = user?.displayName || displayName || 'Nhà Khảo Cổ';

  return (
    <div
      role="dialog"
      aria-label="Khai mở hành trình khảo cổ"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#0B0907] select-none transition-opacity duration-500 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Inline stone micro-grain to eliminate flat digital banding */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.045]"
      >
        <filter id="introStoneGrain">
          <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#introStoneGrain)" />
      </svg>

      {/* Deep obsidian & warm amber-jade radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(212,163,89,0.24) 0%, rgba(168,118,45,0.12) 24%, rgba(45,212,191,0.065) 44%, rgba(11,9,7,0.98) 72%)',
        }}
      />

      {/* Rotating Volumetric God-Ray Beams behind the Bronze Drum */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[45%] h-[135vmax] w-[135vmax] -translate-x-1/2 -translate-y-1/2 opacity-45"
        style={{
          WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 36%, transparent 66%)',
          maskImage: 'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.35) 36%, transparent 66%)',
        }}
      >
        <div
          className="h-full w-full"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg, rgba(245,158,11,0.28) 9deg, transparent 22deg, transparent 51deg, rgba(45,212,191,0.16) 60deg, transparent 74deg, transparent 104deg, rgba(212,163,89,0.26) 114deg, transparent 128deg, transparent 162deg, rgba(245,158,11,0.24) 172deg, transparent 186deg, transparent 224deg, rgba(45,212,191,0.14) 234deg, transparent 248deg, transparent 288deg, rgba(212,163,89,0.25) 298deg, transparent 314deg, transparent 360deg)',
            animation: 'spin-drum 42s linear infinite',
          }}
        />
      </div>

      {/* Top-right Carved Obsidian Skip Button */}
      <button
        type="button"
        onClick={dismiss}
        className="bronze-sheen absolute right-5 top-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-[#D4A359]/45 bg-[#14100C]/90 px-4 py-1.5 text-xs font-semibold tracking-wide text-[#F3D59B] shadow-[0_4px_20px_rgba(0,0,0,0.65)] backdrop-blur-md transition hover:border-[#F59E0B] hover:text-amber-100"
      >
        Bỏ qua →
      </button>

      {/* Centerpiece Authentic Ngọc Lũ Bronze Drum Reveal */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <div
          className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72"
          style={{ animation: 'drum-flare 2.3s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
        >
          {/* 3 Staggered Expanding Golden & Jade Energy Shockwave Rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-1 rounded-full border border-[#F59E0B]/55 animate-ping"
            style={{ animationDuration: '2.2s' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-3 rounded-full border border-[#D4A359]/35 animate-ping"
            style={{ animationDuration: '2.4s', animationDelay: '0.25s' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-7 rounded-full border border-[#2DD4BF]/25"
          />

          {/* 14 Radial Glowing Ember Streaks Bursting from the 14-Ray Sun Core */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {EMBER_RAYS.map((ray) => (
              <span
                key={ray.angle}
                className="absolute left-1/2 top-1/2 origin-left"
                style={{
                  width: `${ray.length}px`,
                  height: '1.5px',
                  transform: `translateY(-50%) rotate(${ray.angle}deg) translateX(42px)`,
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

          {/* 100% Historically Authentic Ngọc Lũ Bronze Drum SVG */}
          <div
            className="relative h-full w-full rounded-full p-1 drop-shadow-[0_0_38px_rgba(212,163,89,0.42)]"
            style={{ animation: 'spin-drum 36s linear infinite' }}
          >
            <NgocLuDrumSvg detailed className="h-full w-full" />
          </div>
        </div>

        {/* Engraved Metallic Heritage Typography Reveal */}
        <div className="mt-7 flex flex-col items-center">
          <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.36em] text-[#2DD4BF]/90">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#2DD4BF]/70" />
            <span>Di Sản Khảo Cổ Việt Nam</span>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#2DD4BF]/70" />
          </div>

          <h1 className="font-heritage bronze-sheen mt-3 bg-gradient-to-r from-[#D4A359] via-[#FFF3CC] to-[#C89B4B] bg-clip-text px-2 text-3xl font-bold tracking-[0.1em] text-transparent drop-shadow-[0_4px_22px_rgba(245,158,11,0.3)] sm:text-4xl">
            KHAI MỞ HÀNH TRÌNH KHẢO CỔ
          </h1>

          <p className="mt-2 text-sm font-medium tracking-wide text-[#C4A882] sm:text-base">
            Chào mừng Nhà Khảo Cổ{' '}
            <span className="font-bold text-[#FEF3C7]">{explorerName}</span>
          </p>

          {/* Engraved Double-Hairline Bronze Ornament */}
          <div className="mt-5 flex items-center gap-3">
            <span className="h-px w-20 bg-gradient-to-r from-transparent via-[#8C6226] to-[#D4A359]" />
            <span className="h-2.5 w-2.5 rotate-45 border border-[#F59E0B] bg-[#14100C] shadow-[0_0_10px_rgba(45,212,191,0.75)]" />
            <span className="h-px w-20 bg-gradient-to-l from-transparent via-[#8C6226] to-[#D4A359]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default HubEntranceIntro;
