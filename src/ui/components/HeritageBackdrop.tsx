/**
 * HeritageBackdrop.tsx — Refined via `gemini-frontend-design` & `geovault-heritage-craft`:
 * - Clean, quiet obsidian basalt canvas so foreground typography & cards command full focus
 * - Authentic <NgocLuDrumSvg detailed /> anchored cleanly in the bottom-right corner,
 *   gently rotating with a soft radial mask fade (never competing behind center content)
 * - Ultra-fine museum dust motes (0.6px–1.6px, zero loud bokeh blobs) on 60 FPS canvas
 * - Subtle architectural survey hairline grid & stone micro-grain (respects prefers-reduced-motion)
 */

import { useEffect, useId, useRef } from 'react';
import { NgocLuDrumSvg } from './NgocLuDrumSvg';

export interface HeritageBackdropProps {
  interactiveParallax?: boolean;
  intensity?: 'subtle' | 'rich';
  className?: string;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  speed: number;
  isJade: boolean;
}

export function HeritageBackdrop({
  interactiveParallax = false,
  intensity = 'subtle',
  className = '',
}: HeritageBackdropProps) {
  const uid = useId().replace(/:/g, '');
  const grainFilterId = `gv-grain-${uid}`;
  const layerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Zero-re-render subtle corner parallax + soft lantern aura via CSS custom properties
  useEffect(() => {
    if (!interactiveParallax) return;
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const handlePointerMove = (e: PointerEvent) => {
      const el = layerRef.current;
      if (!el) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = (e.clientX / w - 0.5) * 2;
      const ny = (e.clientY / h - 0.5) * 2;
      el.style.setProperty('--px', `${(nx * -12).toFixed(1)}px`);
      el.style.setProperty('--py', `${(ny * -10).toFixed(1)}px`);
      el.style.setProperty('--mx', `${((e.clientX / w) * 100).toFixed(2)}%`);
      el.style.setProperty('--my', `${((e.clientY / h) * 100).toFixed(2)}%`);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [interactiveParallax]);

  // Restraint-first fine golden museum dust motes (0.6px–1.6px, zero large bokeh blobs)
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
    const count = intensity === 'rich' ? 36 : 22;

    const motes: DustMote[] = [];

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

    for (let i = 0; i < count; i++) {
      const depth = Math.random();
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * (0.08 + depth * 0.1),
        vy: -(0.06 + depth * 0.18),
        radius: 0.65 + depth * 1.0,
        alpha: 0.12 + depth * 0.24,
        phase: Math.random() * Math.PI * 2,
        speed: 0.006 + Math.random() * 0.01,
        isJade: i % 8 === 0,
      });
    }

    const onResize = () => resize();
    window.addEventListener('resize', onResize, { passive: true });

    let t = 0;
    const tick = () => {
      t += 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < motes.length; i++) {
        const p = motes[i];
        p.x += p.vx + Math.sin(t * p.speed + p.phase) * 0.08;
        p.y += p.vy;

        if (p.y < -8) {
          p.y = height + 8;
          p.x = Math.random() * width;
        } else if (p.x < -8) {
          p.x = width + 8;
        } else if (p.x > width + 8) {
          p.x = -8;
        }

        const flicker = 0.6 + 0.4 * Math.sin(t * p.speed * 1.6 + p.phase);
        const a = p.alpha * flicker;

        ctx.fillStyle = p.isJade
          ? `rgba(94, 234, 212, ${a.toFixed(3)})`
          : `rgba(232, 194, 122, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [intensity]);

  const drumOpacity = intensity === 'rich' ? 'opacity-[0.20]' : 'opacity-[0.13]';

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
      {/* Calm editorial obsidian depth — warm bronze aura localized to the bottom-right drum corner */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 92% 96%, rgba(196,147,68,0.16) 0%, rgba(120,76,28,0.06) 44%, transparent 74%), radial-gradient(ellipse 55% 45% at 12% 10%, rgba(45,102,92,0.09) 0%, transparent 65%), linear-gradient(180deg, #090807 0%, #0D0B09 52%, #080706 100%)',
        }}
      />

      {/* Ultra-subtle archaeological topographic survey grid */}
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(rgba(212,163,89,0.028) 1px, transparent 1px), linear-gradient(90deg, rgba(212,163,89,0.028) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(ellipse 85% 80% at 50% 45%, rgba(0,0,0,0.85) 0%, transparent 90%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 80% at 50% 45%, rgba(0,0,0,0.85) 0%, transparent 90%)',
        }}
      />

      {/* Corner-anchored gently-rotating Mặt Trống Đồng Ngọc Lũ (bottom-right) */}
      <div
        className="absolute -right-[14%] -bottom-[24%] sm:-right-[10%] sm:-bottom-[26%]"
        style={{
          transform: 'translate3d(var(--px, 0px), var(--py, 0px), 0)',
          transition: interactiveParallax ? 'transform 180ms ease-out' : undefined,
          maskImage: 'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.95) 28%, rgba(0,0,0,0.5) 62%, transparent 78%)',
          WebkitMaskImage:
            'radial-gradient(circle at 50% 50%, rgba(0,0,0,0.95) 28%, rgba(0,0,0,0.5) 62%, transparent 78%)',
        }}
      >
        <NgocLuDrumSvg
          detailed
          className={`h-[clamp(440px,52vw,720px)] w-[clamp(440px,52vw,720px)] animate-spin-drum ${drumOpacity}`}
        />
      </div>

      {/* Subtle Cursor Lantern Aura */}
      {interactiveParallax && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(360px circle at var(--mx, 50%) var(--my, 35%), rgba(224, 178, 96, 0.075), transparent 70%)',
          }}
        />
      )}

      {/* Fine Museum Dust Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Micro-Grain Stone Surface Texture */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.032]" aria-hidden="true">
        <filter id={grainFilterId}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${grainFilterId})`} />
      </svg>
    </div>
  );
}

export default HeritageBackdrop;
