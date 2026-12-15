/**
 * M17 — HeritageBackdrop.tsx
 * Living 3-Chapter Vietnamese Heritage Atmospheric Backdrop (replaces legacy SVG drum).
 * - Photorealistic 16:9 cinema matte paintings for Dong Son, Cham Pa, and Imperial Citadel
 *   with smooth crossfade on chapter switch & subtle pointer parallax
 * - Diagonal volumetric god rays tinted per historical era
 * - 60 FPS GPU-light canvas: subtle flowing geological strata contours + rising torch embers
 *   & luminous mineral motes that react dynamically to the user's Cursor Lantern
 * - Strict prefers-reduced-motion support & clean animation frame cleanup
 */

import { useEffect, useRef } from 'react';
import type { ChapterId } from '../../types/game';

export interface HeritageBackdropProps {
  chapterId?: ChapterId;
  interactiveParallax?: boolean;
  intensity?: 'subtle' | 'rich';
  className?: string;
}

interface ChapterAtmosphereTheme {
  imageUrl: string;
  vignetteCss: string;
  rayColor: string;
  lanternGlow: string;
  contourRgba: string;
  motePrimary: [number, number, number];
  moteAccent: [number, number, number];
  emberBias: number;
}

const CHAPTER_THEMES: Record<ChapterId, ChapterAtmosphereTheme> = {
  dong_son: {
    imageUrl: '/images/backdrops/bg-dong-son.jpg',
    vignetteCss:
      'radial-gradient(ellipse 68% 64% at 50% 48%, rgba(9,8,7,0.58) 0%, rgba(10,9,7,0.34) 58%, rgba(7,6,5,0.72) 100%), linear-gradient(180deg, rgba(8,7,6,0.52) 0%, rgba(8,7,6,0.16) 35%, rgba(8,7,6,0.55) 100%)',
    rayColor: 'rgba(232, 188, 108, 0.14)',
    lanternGlow: 'rgba(236, 190, 102, 0.14)',
    contourRgba: 'rgba(212, 163, 89, 0.065)',
    motePrimary: [242, 200, 122],
    moteAccent: [78, 214, 184],
    emberBias: 0.25,
  },
  cham_pa: {
    imageUrl: '/images/backdrops/bg-cham-pa.jpg',
    vignetteCss:
      'radial-gradient(ellipse 68% 64% at 50% 48%, rgba(12,8,6,0.58) 0%, rgba(13,9,7,0.32) 58%, rgba(8,5,4,0.72) 100%), linear-gradient(180deg, rgba(10,7,5,0.5) 0%, rgba(10,7,5,0.14) 35%, rgba(9,6,5,0.58) 100%)',
    rayColor: 'rgba(244, 152, 86, 0.16)',
    lanternGlow: 'rgba(245, 162, 92, 0.16)',
    contourRgba: 'rgba(224, 122, 72, 0.075)',
    motePrimary: [250, 184, 114],
    moteAccent: [245, 118, 66],
    emberBias: 0.45,
  },
  imperial_citadel: {
    imageUrl: '/images/backdrops/bg-imperial.jpg',
    vignetteCss:
      'radial-gradient(ellipse 68% 64% at 50% 48%, rgba(7,10,11,0.56) 0%, rgba(8,11,12,0.3) 58%, rgba(5,7,8,0.74) 100%), linear-gradient(180deg, rgba(6,9,10,0.48) 0%, rgba(6,9,10,0.14) 35%, rgba(6,8,9,0.58) 100%)',
    rayColor: 'rgba(94, 234, 212, 0.11)',
    lanternGlow: 'rgba(110, 231, 210, 0.12)',
    contourRgba: 'rgba(94, 234, 212, 0.065)',
    motePrimary: [245, 206, 124],
    moteAccent: [94, 234, 212],
    emberBias: 0.2,
  },
};

const ALL_CHAPTERS: readonly ChapterId[] = ['dong_son', 'cham_pa', 'imperial_citadel'];

interface AtmosphericMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  speed: number;
  isAccent: boolean;
}

export function HeritageBackdrop({
  chapterId = 'dong_son',
  interactiveParallax = false,
  intensity = 'rich',
  className = '',
}: HeritageBackdropProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });

  const theme = CHAPTER_THEMES[chapterId];

  // Zero-re-render pointer parallax + lantern coordinate tracking
  useEffect(() => {
    if (!interactiveParallax || typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const handlePointerMove = (e: PointerEvent) => {
      const el = layerRef.current;
      if (!el) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = (e.clientX / w - 0.5) * 2;
      const ny = (e.clientY / h - 0.5) * 2;
      el.style.setProperty('--px', `${(nx * -14).toFixed(1)}px`);
      el.style.setProperty('--py', `${(ny * -10).toFixed(1)}px`);
      el.style.setProperty('--mx', `${((e.clientX / w) * 100).toFixed(2)}%`);
      el.style.setProperty('--my', `${((e.clientY / h) * 100).toFixed(2)}%`);
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [interactiveParallax]);

  // 60 FPS Atmospheric Canvas: Topographic Strata Waves + Luminous Embers/Mineral Motes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    const moteCount = intensity === 'rich' ? 48 : 28;
    const motes: AtmosphericMote[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent?.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, Math.floor(rect?.width ?? window.innerWidth));
      height = Math.max(1, Math.floor(rect?.height ?? window.innerHeight));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    for (let i = 0; i < moteCount; i++) {
      const depth = Math.random();
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * (0.1 + depth * 0.14),
        vy: -(0.12 + depth * 0.28),
        radius: 0.75 + depth * 1.45,
        alpha: 0.16 + depth * 0.34,
        phase: Math.random() * Math.PI * 2,
        speed: 0.008 + Math.random() * 0.014,
        isAccent: Math.random() < theme.emberBias,
      });
    }

    const onResize = () => resize();
    window.addEventListener('resize', onResize, { passive: true });

    let t = 0;
    const [pr, pg, pb] = theme.motePrimary;
    const [ar, ag, ab] = theme.moteAccent;

    const tick = () => {
      t += 1;
      ctx.clearRect(0, 0, width, height);

      // 1. Subtle flowing geological strata contour lines along lower 32% of viewport
      ctx.strokeStyle = theme.contourRgba;
      ctx.lineWidth = 1;
      const bandCount = 4;
      for (let b = 0; b < bandCount; b++) {
        const baseY = height * (0.72 + b * 0.075);
        ctx.beginPath();
        for (let x = 0; x <= width; x += 48) {
          const wave =
            Math.sin(x * 0.0045 + t * 0.004 + b * 1.3) * (10 + b * 3) +
            Math.cos(x * 0.009 - t * 0.0025 + b * 0.8) * 5;
          const y = baseY + wave;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // 2. Luminous rising embers & mineral dust motes (brighten near Cursor Lantern)
      const ptr = pointerRef.current;
      for (let i = 0; i < motes.length; i++) {
        const p = motes[i];
        p.x += p.vx + Math.sin(t * p.speed + p.phase) * 0.12;
        p.y += p.vy;

        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        } else if (p.x < -10) {
          p.x = width + 10;
        } else if (p.x > width + 10) {
          p.x = -10;
        }

        const flicker = 0.58 + 0.42 * Math.sin(t * p.speed * 1.7 + p.phase);
        let lanternBoost = 1;
        if (ptr.active) {
          const dx = p.x - ptr.x;
          const dy = p.y - ptr.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 62500) {
            lanternBoost = 1 + (1 - Math.sqrt(distSq) / 250) * 1.35;
          }
        }

        const a = Math.min(0.85, p.alpha * flicker * lanternBoost);
        const r = p.radius * (lanternBoost > 1.25 ? 1.25 : 1);

        const [cr, cg, cb] = p.isAccent ? [ar, ag, ab] : [pr, pg, pb];
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();

        // Soft halo on brighter embers
        if (r > 1.55 && a > 0.34) {
          ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${(a * 0.22).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [intensity, theme]);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#090807] ${className}`}
      style={{
        ['--px' as string]: '0px',
        ['--py' as string]: '0px',
        ['--mx' as string]: '50%',
        ['--my' as string]: '35%',
      }}
    >
      {/* Layer 1: Smoothly Crossfading 16:9 Photorealistic Heritage Backdrops */}
      <div
        className="absolute -inset-4"
        style={{
          transform: 'translate3d(var(--px, 0px), var(--py, 0px), 0) scale(1.03)',
          transition: interactiveParallax ? 'transform 220ms ease-out' : undefined,
        }}
      >
        {ALL_CHAPTERS.map((cid) => {
          const isActive = cid === chapterId;
          return (
            <img
              key={cid}
              src={CHAPTER_THEMES[cid].imageUrl}
              alt=""
              loading={isActive ? 'eager' : 'lazy'}
              className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ease-out ${
                isActive ? 'opacity-90' : 'opacity-0'
              }`}
            />
          );
        })}
      </div>

      {/* Layer 2: Sculpted Obsidian Framing Vignette (rich carved edges, legible calm center) */}
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{ background: theme.vignetteCss }}
      />

      {/* Layer 3: Subtle Diagonal Volumetric God Rays */}
      <div
        className="absolute inset-0 opacity-85 mix-blend-screen"
        style={{
          background: `linear-gradient(122deg, transparent 18%, ${theme.rayColor} 34%, transparent 50%), linear-gradient(114deg, transparent 54%, ${theme.rayColor} 66%, transparent 78%)`,
        }}
      />

      {/* Layer 4: Interactive Archaeologist Cursor Lantern Glow */}
      {interactiveParallax && (
        <div
          className="absolute inset-0 mix-blend-screen"
          style={{
            background: `radial-gradient(420px circle at var(--mx, 50%) var(--my, 35%), ${theme.lanternGlow}, transparent 68%)`,
          }}
        />
      )}

      {/* Layer 5: 60 FPS Topographic Strata Contours + Rising Torch Embers & Mineral Motes */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

export default HeritageBackdrop;
