/**
 * M21 — MobileTouchControls.tsx
 * Ergonomic Dual-Thumb Landscape Touch Controls for 3D FPS Island & 3D Museum:
 * - Zero React re-renders per frame: writes analog joystick & camera-look deltas directly
 *   into `worldRuntime.touchInput` (consumed inside `FirstPersonRig.useFrame`).
 * - Multi-touch safe: separate pointer IDs for Left Virtual Joystick, Right Camera Look Pad,
 *   and Right-Thumb Action Buttons (Dig/Brush/Place, Jump, Interact/Flashlight, Radar, Recall).
 * - Only mounts on touch devices when actively exploring (`uiMode === 'exploring' && activeModal === null`).
 */

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Eye,
  Flame,
  Flashlight,
  Home,
  Paintbrush,
  Pickaxe,
  Radar,
  RefreshCw,
  Sparkles,
  SprayCan,
  Wrench,
} from 'lucide-react';
import { soundSynth } from '../../audio/soundSynth';
import { useGameStore } from '../../store/useGameStore';
import { worldRuntime, type MobileQuickAction } from '../../store/worldRuntime';
import { useMobileLandscapeState } from '../../utils/mobileOrientation';

const JOYSTICK_RADIUS = 42;

interface MobileTouchControlsProps {
  mode: 'island' | 'museum_3d';
}

export function MobileTouchControls({ mode }: MobileTouchControlsProps) {
  const { isTouchMobile } = useMobileLandscapeState();
  const uiMode = useGameStore((s) => s.uiMode);
  const activeModal = useGameStore((s) => s.activeModal);
  const activeTool = useGameStore((s) => s.activeTool);
  const flashlightOn = useGameStore((s) => s.equipment.flashlightOn);
  const crosshairTarget = useGameStore((s) => s.crosshairTarget);

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0, sprinting: false });
  const [primaryPressed, setPrimaryPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [recallPressed, setRecallPressed] = useState(false);

  const stickPointerIdRef = useRef<number | null>(null);
  const stickCenterRef = useRef({ x: 0, y: 0 });
  const lookPointerRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const visible = isTouchMobile && uiMode === 'exploring' && activeModal === null;

  useEffect(() => {
    if (!visible) {
      stickPointerIdRef.current = null;
      lookPointerRef.current = null;
      setKnobOffset({ x: 0, y: 0, sprinting: false });
      setPrimaryPressed(false);
      setJumpPressed(false);
      setRecallPressed(false);
      worldRuntime.resetTouchInput();
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      worldRuntime.resetTouchInput();
    };
  }, []);

  if (!visible) return null;

  const isInteractable = crosshairTarget.kind === 'interactable';
  const showCycleVariant =
    mode === 'island' && (activeTool === 'spray_paint' || activeTool === 'bomb');

  // --- LEFT VIRTUAL ANALOG JOYSTICK ---
  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerIdRef.current !== null) return;
    soundSynth.unlockAudio();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    stickCenterRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    stickPointerIdRef.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickCenterRef.current.x;
    const dy = clientY - stickCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOYSTICK_RADIUS);
    const nx = dist > 0.001 ? (dx / dist) * (clamped / JOYSTICK_RADIUS) : 0;
    const ny = dist > 0.001 ? (dy / dist) * (clamped / JOYSTICK_RADIUS) : 0;
    // Deadzone 12%
    const mag = Math.hypot(nx, ny);
    const moveX = mag < 0.12 ? 0 : nx;
    const moveY = mag < 0.12 ? 0 : -ny; // up on screen = forward (+1)
    const sprinting = moveY > 0.82 && mag > 0.86;

    worldRuntime.touchInput.moveX = moveX;
    worldRuntime.touchInput.moveY = moveY;
    worldRuntime.touchInput.sprint = sprinting;
    setKnobOffset({
      x: nx * JOYSTICK_RADIUS,
      y: ny * JOYSTICK_RADIUS,
      sprinting,
    });
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    stickPointerIdRef.current = null;
    worldRuntime.touchInput.moveX = 0;
    worldRuntime.touchInput.moveY = 0;
    worldRuntime.touchInput.sprint = false;
    setKnobOffset({ x: 0, y: 0, sprinting: false });
  };

  // --- RIGHT-SIDE CAMERA LOOK SURFACE ---
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerRef.current !== null) return;
    soundSynth.unlockAudio();
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lookPointerRef.current;
    if (!prev || prev.id !== e.pointerId) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    lookPointerRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    worldRuntime.touchInput.lookDeltaX += dx;
    worldRuntime.touchInput.lookDeltaY += dy;
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lookPointerRef.current;
    if (!prev || prev.id !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    lookPointerRef.current = null;
  };

  // --- QUICK ACTION DISPATCH ---
  const triggerAction = (action: MobileQuickAction) => {
    soundSynth.unlockAudio();
    worldRuntime.touchInput.pendingActions.push(action);
  };

  const primaryMeta = (() => {
    if (mode === 'museum_3d') {
      return { label: isInteractable ? 'XEM' : 'SOI', icon: <Eye className="h-6 w-6" /> };
    }
    switch (activeTool) {
      case 'trowel_brush':
        return { label: 'CHẢI', icon: <Paintbrush className="h-6 w-6" /> };
      case 'radar':
        return { label: 'QUÉT', icon: <Radar className="h-6 w-6" /> };
      case 'ladder':
        return { label: 'THANG', icon: <Wrench className="h-6 w-6" /> };
      case 'illuminator':
        return { label: 'ĐÈN', icon: <Sparkles className="h-6 w-6" /> };
      case 'spray_paint':
        return { label: 'XỊT', icon: <SprayCan className="h-6 w-6" /> };
      case 'bomb':
        return { label: 'ĐẶT BOM', icon: <Flame className="h-6 w-6" /> };
      default:
        return { label: 'ĐÀO', icon: <Pickaxe className="h-6 w-6" /> };
    }
  })();

  return (
    <div className="pointer-events-none fixed inset-0 z-[24] overflow-hidden select-none">
      {/* Invisible Full-Height Camera Look Pad (right 58% of screen, under HUD buttons) */}
      <div
        aria-label="Kéo để xoay góc nhìn 3D"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="pointer-events-auto absolute inset-y-0 right-0 left-[40%] touch-none"
      />

      {/* LEFT THUMB: VIRTUAL ANALOG JOYSTICK */}
      <div
        role="application"
        aria-label="Cần điều khiển di chuyển"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        style={{
          left: 'max(18px, env(safe-area-inset-left))',
          bottom: 'max(20px, env(safe-area-inset-bottom))',
        }}
        className={`pointer-events-auto absolute flex h-[112px] w-[112px] touch-none items-center justify-center rounded-full border bg-[#0C0907]/58 shadow-[0_8px_28px_rgba(0,0,0,0.55)] backdrop-blur-sm transition-colors ${
          knobOffset.sprinting ? 'border-[#F59E0B]/80' : 'border-[#D4A359]/38'
        }`}
      >
        {/* Cross compass ticks inside joystick pad */}
        <span className="pointer-events-none absolute top-2 h-1.5 w-1.5 rotate-45 bg-[#D4A359]/50" />
        <span className="pointer-events-none absolute bottom-2 h-1.5 w-1.5 rotate-45 bg-[#D4A359]/30" />
        <span className="pointer-events-none absolute left-2 h-1.5 w-1.5 rotate-45 bg-[#D4A359]/30" />
        <span className="pointer-events-none absolute right-2 h-1.5 w-1.5 rotate-45 bg-[#D4A359]/30" />

        {/* Analog Thumb Knob */}
        <div
          className={`pointer-events-none flex h-11 w-11 items-center justify-center rounded-full border shadow-lg transition-colors ${
            knobOffset.sprinting
              ? 'border-[#FEF3C7] bg-gradient-to-b from-[#F59E0B] to-[#B45309]'
              : 'border-[#F5C563]/75 bg-gradient-to-b from-[#2A1F12]/95 to-[#16100A]/95'
          }`}
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        >
          <span className="h-2.5 w-2.5 rotate-45 border border-[#FDE68A]/80 bg-[#D4A359]/40" />
        </div>
      </div>

      {/* RIGHT THUMB: ERGONOMIC ACTION CLUSTER */}
      <div
        style={{
          right: 'max(16px, env(safe-area-inset-right))',
          bottom: 'max(18px, env(safe-area-inset-bottom))',
        }}
        className="pointer-events-none absolute flex flex-col items-end gap-2"
      >
        {/* Secondary quick row: Cycle Variant / Radar / Hold Recall */}
        {mode === 'island' && (
          <div className="pointer-events-auto flex items-center gap-2">
            {showCycleVariant && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  triggerAction('cycle_tool_variant');
                }}
                className="flex h-10 items-center gap-1 rounded-full border border-[#D4A359]/45 bg-[#120E0A]/84 px-3 text-[10px] font-bold uppercase text-[#FDE68A] backdrop-blur-sm active:scale-95"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Đổi loại</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Quét Radar GPR"
              onPointerDown={(e) => {
                e.stopPropagation();
                triggerAction('tool_radar');
              }}
              className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-sm active:scale-95 ${
                activeTool === 'radar'
                  ? 'border-[#5EEAD4] bg-[#0F2C28]/90 text-[#99F6E4]'
                  : 'border-[#D4A359]/35 bg-[#120E0A]/80 text-[#C8B9A6]'
              }`}
            >
              <Radar className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="Giữ để rút về Trại"
              onPointerDown={(e) => {
                e.stopPropagation();
                soundSynth.unlockAudio();
                e.currentTarget.setPointerCapture(e.pointerId);
                worldRuntime.touchInput.recallHeld = true;
                setRecallPressed(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                worldRuntime.touchInput.recallHeld = false;
                setRecallPressed(false);
              }}
              onPointerCancel={() => {
                worldRuntime.touchInput.recallHeld = false;
                setRecallPressed(false);
              }}
              className={`flex h-10 items-center gap-1 rounded-full border px-2.5 text-[10px] font-bold uppercase backdrop-blur-sm ${
                recallPressed
                  ? 'border-[#5EEAD4] bg-[#134E4A]/90 text-[#CCFBF1]'
                  : 'border-[#D4A359]/35 bg-[#120E0A]/80 text-[#D6C6B0]'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              <span>Trại</span>
            </button>
          </div>
        )}

        {/* Main Thumb Arc: Interact/Flashlight + Jump + Primary Dig/Brush */}
        <div className="pointer-events-auto flex items-end gap-2.5">
          {/* Context Interact / Flashlight Button */}
          <button
            type="button"
            aria-label={isInteractable ? 'Tương tác' : 'Bật hoặc tắt Đèn Pin'}
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerAction('interact_or_flashlight');
            }}
            className={`flex h-[52px] w-[52px] flex-col items-center justify-center rounded-full border text-[9px] font-bold uppercase shadow-lg backdrop-blur-sm active:scale-95 ${
              isInteractable
                ? 'border-[#5EEAD4] bg-[#0F3D36]/92 text-[#CCFBF1] shadow-[0_0_18px_rgba(45,212,191,0.45)]'
                : flashlightOn
                  ? 'border-[#F5C563]/75 bg-[#2A1E0F]/90 text-[#FDE68A]'
                  : 'border-[#D4A359]/35 bg-[#120E0A]/82 text-[#B9AA98]'
            }`}
          >
            {isInteractable ? <Eye className="h-4 w-4" /> : <Flashlight className="h-4 w-4" />}
            <span className="mt-0.5">{isInteractable ? 'MỞ' : 'ĐÈN'}</span>
          </button>

          {/* Jump / Climb Button */}
          <button
            type="button"
            aria-label="Nhảy hoặc leo thang"
            onPointerDown={(e) => {
              e.stopPropagation();
              soundSynth.unlockAudio();
              e.currentTarget.setPointerCapture(e.pointerId);
              worldRuntime.touchInput.jump = true;
              setJumpPressed(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              worldRuntime.touchInput.jump = false;
              setJumpPressed(false);
            }}
            onPointerCancel={() => {
              worldRuntime.touchInput.jump = false;
              setJumpPressed(false);
            }}
            className={`mb-5 flex h-[52px] w-[52px] flex-col items-center justify-center rounded-full border text-[9px] font-bold uppercase shadow-lg backdrop-blur-sm ${
              jumpPressed
                ? 'scale-95 border-[#FDE68A] bg-[#362612]/95 text-[#FEF6E4]'
                : 'border-[#D4A359]/40 bg-[#120E0A]/82 text-[#E5D5C0]'
            }`}
          >
            <ArrowUp className="h-4 w-4" />
            <span className="mt-0.5">NHẢY</span>
          </button>

          {/* Primary Forged-Gold Dig / Brush / Place / Inspect Action */}
          <button
            type="button"
            aria-label={primaryMeta.label}
            onPointerDown={(e) => {
              e.stopPropagation();
              soundSynth.unlockAudio();
              if (mode === 'museum_3d') {
                triggerAction('interact_or_flashlight');
                return;
              }
              e.currentTarget.setPointerCapture(e.pointerId);
              worldRuntime.touchInput.primaryHeld = true;
              worldRuntime.touchInput.primaryJustPressed = true;
              setPrimaryPressed(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              worldRuntime.touchInput.primaryHeld = false;
              setPrimaryPressed(false);
            }}
            onPointerCancel={() => {
              worldRuntime.touchInput.primaryHeld = false;
              setPrimaryPressed(false);
            }}
            className={`flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full border-2 text-[10px] font-extrabold tracking-wider uppercase shadow-[0_10px_28px_rgba(212,163,89,0.4)] transition-transform ${
              primaryPressed
                ? 'scale-92 border-[#FFFBEB] bg-gradient-to-b from-[#F59E0B] to-[#B45309] text-[#140D05]'
                : 'border-[#FEF3C7]/80 bg-gradient-to-b from-[#F5C563] via-[#D99B38] to-[#A86B1A] text-[#140D05]'
            }`}
          >
            {primaryMeta.icon}
            <span className="mt-0.5 leading-none">{primaryMeta.label}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default MobileTouchControls;
