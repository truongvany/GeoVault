/**
 * 3D Topographic Wireframe Mountain Map (Brilliantcrypto-inspired cyan holographic mesh).
 * - Projects `computeSurfaceHeightmap(worldRuntime.voxelWorld, 28)` into a 360°-rotatable 3D wireframe.
 * - Shows red North (N) compass arrow, glowing cyan center crosshair (+), live green player marker,
 *   discovered/hinted buried chest pins (color-coded by tier), illuminators, and spray marks.
 * - Zero Three.js dependency, zero React re-renders during drag/animation.
 */

import { useEffect, useRef } from 'react';
import { Compass, Map as MapIcon, RotateCw, X } from 'lucide-react';
import { getChapter } from '../data/chapters';
import { CHEST_TIER_DROP_TABLES } from '../data/dropTables';
import { computeSurfaceHeightmap } from '../engine/siteGenerator';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';

export interface MountainWireframeMapProps {
  open: boolean;
  onClose: () => void;
}

const GRID_SIZE = 28;
const WORLD_SIZE = 64;

interface ProjectedPoint {
  x: number;
  y: number;
  z: number; // camera-space depth
  scale: number;
}

function project3D(
  wx: number,
  wy: number,
  wz: number,
  rotY: number,
  rotX: number,
  camDist: number,
  cx: number,
  cy: number,
  fov: number,
): ProjectedPoint {
  // Center world around (32, 16, 32)
  const dx = wx - 32;
  const dy = wy - 16;
  const dz = wz - 32;

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const rx = dx * cosY - dz * sinY;
  const rz1 = dx * sinY + dz * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const ry = dy * cosX - rz1 * sinX;
  const rz = dy * sinX + rz1 * cosX;

  const depth = Math.max(12, camDist + rz);
  const scale = fov / depth;
  return {
    x: cx + rx * scale,
    y: cy - ry * scale,
    z: rz,
    scale,
  };
}

export function MountainWireframeMap({ open, onClose }: MountainWireframeMapProps) {
  const isTestIsland = useGameStore((s) => s.isTestIsland);
  const hintedChestId = useGameStore((s) => s.hintedChestId);
  const currentChapter = useGameStore((s) => s.currentChapter);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef({
    rotY: -0.42,
    rotX: 0.62,
    camDist: 96,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  // Release pointer lock & bind Escape key while map modal is open
  useEffect(() => {
    if (!open) return;
    try {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore pointer lock exit errors
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Render 3D holographic mountain wireframe on Canvas
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const heightmap = computeSurfaceHeightmap(worldRuntime.voxelWorld, GRID_SIZE);
    let minH = 48;
    let maxH = 0;
    for (let i = 0; i < heightmap.length; i++) {
      if (heightmap[i] < minH) minH = heightmap[i];
      if (heightmap[i] > maxH) maxH = heightmap[i];
    }
    const hSpan = Math.max(1, maxH - minH);

    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(300, Math.floor(rect.width));
      height = Math.max(260, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const onResize = () => resize();
    window.addEventListener('resize', onResize);

    const onPointerDown = (e: PointerEvent) => {
      cameraRef.current.dragging = true;
      cameraRef.current.lastX = e.clientX;
      cameraRef.current.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!cameraRef.current.dragging) return;
      const dx = e.clientX - cameraRef.current.lastX;
      const dy = e.clientY - cameraRef.current.lastY;
      cameraRef.current.lastX = e.clientX;
      cameraRef.current.lastY = e.clientY;
      cameraRef.current.rotY += dx * 0.0085;
      cameraRef.current.rotX = Math.max(0.2, Math.min(1.32, cameraRef.current.rotX + dy * 0.0075));
    };
    const onPointerUp = (e: PointerEvent) => {
      cameraRef.current.dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraRef.current.camDist = Math.max(
        64,
        Math.min(132, cameraRef.current.camDist + e.deltaY * 0.06),
      );
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const projectedGrid: ProjectedPoint[] = new Array(GRID_SIZE * GRID_SIZE);
    let rafId = 0;

    const renderFrame = (nowMs: number) => {
      const { rotY, rotX, camDist } = cameraRef.current;
      const cx = width * 0.5;
      const cy = height * 0.54;
      const fov = Math.min(width, height) * 1.08;
      const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.006);

      // Deep obsidian-teal backdrop
      ctx.fillStyle = '#040A0C';
      ctx.fillRect(0, 0, width, height);

      // Subtle radial holographic glow
      const bgGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(width, height) * 0.6);
      bgGrad.addColorStop(0, 'rgba(20, 184, 166, 0.14)');
      bgGrad.addColorStop(0.55, 'rgba(13, 60, 66, 0.08)');
      bgGrad.addColorStop(1, 'rgba(4, 10, 12, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Project 28x28 heightmap vertices
      const step = (WORLD_SIZE - 1) / (GRID_SIZE - 1);
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        const wz = gz * step;
        for (let gx = 0; gx < GRID_SIZE; gx++) {
          const idx = gz * GRID_SIZE + gx;
          const wx = gx * step;
          const wy = heightmap[idx];
          projectedGrid[idx] = project3D(wx, wy, wz, rotY, rotX, camDist, cx, cy, fov);
        }
      }

      // Draw wireframe quads (depth & elevation shaded cyan/teal)
      ctx.lineWidth = 1;
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        for (let gx = 0; gx < GRID_SIZE; gx++) {
          const idx = gz * GRID_SIZE + gx;
          const p0 = projectedGrid[idx];
          const hNorm = (heightmap[idx] - minH) / hSpan;
          const alpha = 0.22 + hNorm * 0.62;
          const stroke =
            hNorm > 0.62
              ? `rgba(94, 234, 212, ${alpha.toFixed(2)})`
              : hNorm > 0.3
                ? `rgba(45, 212, 191, ${alpha.toFixed(2)})`
                : `rgba(20, 184, 166, ${alpha.toFixed(2)})`;

          ctx.strokeStyle = stroke;
          if (gx + 1 < GRID_SIZE) {
            const pRight = projectedGrid[idx + 1];
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(pRight.x, pRight.y);
            ctx.stroke();
          }
          if (gz + 1 < GRID_SIZE) {
            const pDown = projectedGrid[idx + GRID_SIZE];
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(pDown.x, pDown.y);
            ctx.stroke();
          }
        }
      }

      // Draw Red North (N) Arrow at North Rim (z = 2, x = 32)
      const northBase = project3D(32, worldRuntime.surfaceY + 1, 5, rotY, rotX, camDist, cx, cy, fov);
      const northTip = project3D(32, worldRuntime.surfaceY + 1, -1.5, rotY, rotX, camDist, cx, cy, fov);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(northBase.x, northBase.y);
      ctx.lineTo(northTip.x, northTip.y);
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(northTip.x, northTip.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 13px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('N', northTip.x, northTip.y - 7);

      // Draw Landing Camp / Foothill Pad marker
      const camp = worldRuntime.campCenter;
      const campP = project3D(camp[0], camp[1] + 0.5, camp[2], rotY, rotX, camDist, cx, cy, fov);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(campP.x, campP.y, 7, 0, Math.PI * 2);
      ctx.stroke();

      // Draw Placed Illuminators (warm amber pins)
      for (let i = 0; i < worldRuntime.placedIlluminators.length; i++) {
        const il = worldRuntime.placedIlluminators[i];
        const p = project3D(
          il.position[0],
          il.position[1],
          il.position[2],
          rotY,
          rotX,
          camDist,
          cx,
          cy,
          fov,
        );
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Spray Marks (neon color dots)
      for (let i = 0; i < worldRuntime.sprayMarks.length; i++) {
        const sp = worldRuntime.sprayMarks[i];
        const p = project3D(
          sp.position[0],
          sp.position[1],
          sp.position[2],
          rotY,
          rotX,
          camDist,
          cx,
          cy,
          fov,
        );
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Discovered / Hinted / Test Buried Chests (color-coded pins + vertical stem)
      for (let i = 0; i < worldRuntime.buriedChests.length; i++) {
        const chest = worldRuntime.buriedChests[i];
        if (chest.extracted) continue;
        const isHinted = hintedChestId === chest.id;
        const isVisible =
          isTestIsland || isHinted || worldRuntime.discoveredChestIds.has(chest.id);
        if (!isVisible) continue;

        const [bx, by, bz] = chest.position;
        const gx = Math.max(0, Math.min(GRID_SIZE - 1, Math.round((bx / (WORLD_SIZE - 1)) * (GRID_SIZE - 1))));
        const gz = Math.max(0, Math.min(GRID_SIZE - 1, Math.round((bz / (WORLD_SIZE - 1)) * (GRID_SIZE - 1))));
        const surfY = Math.max(by + 3, heightmap[gz * GRID_SIZE + gx] + 1.5);

        const pBase = project3D(bx, by, bz, rotY, rotX, camDist, cx, cy, fov);
        const pPin = project3D(bx, surfY, bz, rotY, rotX, camDist, cx, cy, fov);
        const pinColor = isHinted ? '#FACC15' : CHEST_TIER_DROP_TABLES[chest.tier].radarColor;

        ctx.strokeStyle = pinColor;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pBase.x, pBase.y);
        ctx.lineTo(pPin.x, pPin.y);
        ctx.stroke();

        if (isHinted) {
          ctx.strokeStyle = `rgba(250, 204, 21, ${(0.35 + pulse * 0.55).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pPin.x, pPin.y, 8 + pulse * 4, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = pinColor;
        ctx.beginPath();
        ctx.arc(pPin.x, pPin.y, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#040A0C';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Draw Live Green Explorer Marker + Facing Heading Tick
      const phys = worldRuntime.playerPhysics;
      const px = phys.position[0];
      const py = phys.position[1];
      const pz = phys.position[2];
      const playerP = project3D(px, py + 0.8, pz, rotY, rotX, camDist, cx, cy, fov);
      const fwdX = -Math.sin(phys.yaw) * 3.5;
      const fwdZ = -Math.cos(phys.yaw) * 3.5;
      const lookP = project3D(px + fwdX, py + 0.8, pz + fwdZ, rotY, rotX, camDist, cx, cy, fov);

      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(playerP.x, playerP.y);
      ctx.lineTo(lookP.x, lookP.y);
      ctx.stroke();

      ctx.strokeStyle = `rgba(34, 197, 94, ${(0.4 + pulse * 0.45).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(playerP.x, playerP.y, 8 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(playerP.x, playerP.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#040A0C';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Glowing Cyan Center Crosshair (+)
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy);
      ctx.lineTo(cx + 10, cy);
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx, cy + 10);
      ctx.stroke();

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [open, isTestIsland, hintedChestId]);

  if (!open) return null;

  const chapter = getChapter(currentChapter);
  const discoveredCount = isTestIsland
    ? worldRuntime.buriedChests.filter((c) => !c.extracted).length
    : worldRuntime.buriedChests.filter(
        (c) =>
          !c.extracted &&
          (c.id === hintedChestId || worldRuntime.discoveredChestIds.has(c.id)),
      ).length;

  const handleResetView = () => {
    cameraRef.current.rotY = -0.42;
    cameraRef.current.rotX = 0.62;
    cameraRef.current.camDist = 96;
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="flex h-[min(86vh,680px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-teal-400/40 bg-[#040A0C] text-slate-100 shadow-[0_0_60px_rgba(20,184,166,0.2)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-teal-500/25 bg-[#061216] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-400/40 bg-teal-500/15 text-teal-300">
              <MapIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-wide text-teal-100 uppercase">
                Bản Đồ Địa Hình Núi 3D — {isTestIsland ? 'Đảo Test (4 Hang)' : chapter.shortNameVi}
              </h2>
              <p className="text-[11px] text-teal-300/75">
                {discoveredCount} ghim Rương đang hiển thị · Kéo chuột xoay 360° · Cuộn để phóng to/thu nhỏ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/35 bg-teal-950/60 px-3 py-1.5 text-xs font-semibold text-teal-200 transition hover:border-teal-400 hover:bg-teal-900/60"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Đặt lại góc nhìn
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-teal-400/60 hover:text-white"
            >
              <X className="h-4 w-4" />
              Đóng [ESC]
            </button>
          </div>
        </div>

        {/* 3D Interactive Wireframe Canvas */}
        <div className="relative flex-1 cursor-grab active:cursor-grabbing">
          <canvas ref={canvasRef} className="h-full w-full touch-none" />
          <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 rounded-lg border border-teal-500/30 bg-[#040A0C]/80 px-2.5 py-1 text-[11px] font-medium text-teal-200">
            <Compass className="h-3.5 w-3.5 text-red-400" />
            <span>Mũi tên đỏ: Hướng Bắc (N)</span>
          </div>
        </div>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-teal-500/20 bg-[#061216] px-5 py-2.5 text-[11px] text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
              Vị trí của bạn
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              Hướng Bắc (N)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              Rương Hoàng Gia / Gợi ý
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-purple-400" />
              Rương Hiếm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
              Rương Phổ Thông
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Đèn Cắm
            </span>
          </div>
          <span className="text-teal-300/70">Dùng Radar [Q] để ghim thêm Rương lên bản đồ</span>
        </div>
      </div>
    </div>
  );
}

export default MountainWireframeMap;
