/**
 * T3.2 — First-Person FPS Camera Rig, 3-State Pointer Lock Machine, Complete Input Dispatch,
 * Engine Tick Orchestrator & Single Dynamic `SpotLight` Flashlight.
 *
 * Hard Guardrails:
 * - Max 1 dynamic `THREE.SpotLight` (`castShadow={false}`) for the handheld Flashlight.
 * - Zero `requestPointerLock()` crashes (guarded inside user gesture / try-catch).
 * - Exact `spec.md §1.2` keybindings imported from `KEYBINDING_BY_ACTION` (`src/data/equipment.ts`).
 * - Throttled HUD mirror updates so React never re-renders 60 times/sec unnecessarily.
 */

import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getChapter } from '../data/chapters';
import {
  getBackpackTier,
  getPickaxeTier,
  KEYBINDING_BY_ACTION,
  SPRAY_COLORS,
  SPRAY_SYMBOLS,
} from '../data/equipment';
import { STRATA } from '../data/strata';
import { createPlacedBomb, tickBombs } from '../engine/bombEngine';
import { coopClient } from '../net/coopClient';
import { tickTrowelClean } from '../engine/chestEngine';
import {
  createSprayMark,
  findRetrievableLadder,
  placeIlluminatorInWorld,
  tickFlashlight,
  tryPlaceLadder,
} from '../engine/fieldToolsEngine';
import {
  GRAVITY,
  JUMP_VELOCITY,
  PLAYER_EYE_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  SPRINT_SPEED,
  stepFpsPhysics,
  WALK_SPEED,
  type PlayerMoveInput,
  type PlayerPhysicsState,
  type StaticPhysicsRegion,
} from '../engine/fpsPhysics';
import { raycastWorld, tickMining, type RaycastHit } from '../engine/miningEngine';
import { mulberry32 } from '../engine/prng';
import { scanRadar } from '../engine/radarEngine';
import { isInCampZone } from '../engine/siteGenerator';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore } from '../store/settingsStore';
import {
  worldRuntime,
  type ActiveModalId,
  type CrosshairTarget,
  type WorldInteractable,
} from '../store/worldRuntime';
import type { Vec3Tuple } from '../types/game';
import { isTouchMobileDevice } from '../utils/mobileOrientation';
import { HeldToolModels, type HeldToolAnimState } from './HeldToolModels';

const MOUSE_SENSITIVITY = 0.0022;
const PITCH_LIMIT = 1.48;
const INTERACT_MAX_DIST_M = 3.2;
const LADDER_HOLD_RETRIEVE_SEC = 0.6;
const FLASHLIGHT_BASE_INTENSITY: readonly number[] = [24, 30, 38, 46, 56];
const FLASHLIGHT_DISTANCE_BOOST = 1.45;
const RADAR_CONTINUOUS_SCAN_INTERVAL_SEC = 0.2;
const RADAR_PIP_INTERVAL_FAR_SEC = 0.95;
const RADAR_PIP_INTERVAL_NEAR_SEC = 0.16;

function collidesMuseumColliders(
  region: StaticPhysicsRegion | null,
  x: number,
  y: number,
  z: number,
): boolean {
  // Clamp inside standalone 3-Hall Museum perimeter (closed at South archway z = 5.8)
  if (x < 4.5 || x > 59.5 || z < -25.5 || z > 5.8) return true;
  if (!region) return false;
  const pMinX = x - PLAYER_RADIUS;
  const pMaxX = x + PLAYER_RADIUS;
  const pMinY = y + 0.05;
  const pMaxY = y + PLAYER_HEIGHT;
  const pMinZ = z - PLAYER_RADIUS;
  const pMaxZ = z + PLAYER_RADIUS;
  for (let i = 0; i < region.colliders.length; i++) {
    const b = region.colliders[i];
    if (
      pMaxX > b.minX &&
      pMinX < b.maxX &&
      pMaxY > b.minY &&
      pMinY < b.maxY &&
      pMaxZ > b.minZ &&
      pMinZ < b.maxZ
    ) {
      return true;
    }
  }
  return false;
}

function stepMuseumFlatPhysics(
  prev: PlayerPhysicsState,
  input: PlayerMoveInput,
  dt: number,
  region: StaticPhysicsRegion | null,
  fallbackFloorY: number,
): PlayerPhysicsState {
  const floorY = region?.floorY ?? fallbackFloorY;
  const ceilingY = region?.ceilingY ?? fallbackFloorY + 5.6;

  const sinYaw = Math.sin(prev.yaw);
  const cosYaw = Math.cos(prev.yaw);
  const fwdX = -sinYaw;
  const fwdZ = -cosYaw;
  const rightX = cosYaw;
  const rightZ = -sinYaw;

  let moveX = fwdX * input.forward + rightX * input.right;
  let moveZ = fwdZ * input.forward + rightZ * input.right;
  const len = Math.hypot(moveX, moveZ);
  if (len > 1) {
    moveX /= len;
    moveZ /= len;
  }

  const speed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
  const vx = moveX * speed;
  const vz = moveZ * speed;
  let vy = prev.velocity[1];

  if (prev.grounded && input.jump) {
    vy = JUMP_VELOCITY;
  } else {
    vy += GRAVITY * dt;
  }

  let x = prev.position[0];
  let y = prev.position[1];
  let z = prev.position[2];

  const nextX = x + vx * dt;
  if (!collidesMuseumColliders(region, nextX, y, z)) {
    x = nextX;
  }
  const nextZ = z + vz * dt;
  if (!collidesMuseumColliders(region, x, y, nextZ)) {
    z = nextZ;
  }

  y += vy * dt;
  let grounded = false;
  if (y <= floorY) {
    y = floorY;
    vy = 0;
    grounded = true;
  } else if (y + PLAYER_HEIGHT > ceilingY) {
    y = ceilingY - PLAYER_HEIGHT;
    vy = Math.min(0, vy);
  }

  return {
    ...prev,
    position: [x, y, z],
    velocity: [vx, vy, vz],
    grounded,
    onLadder: false,
    activeLadderId: null,
    recallHoldTime: 0,
  };
}

function requestPointerLockSafe(el: HTMLElement): void {
  try {
    const maybePromise = (el.requestPointerLock as (() => Promise<void> | void) | undefined)?.();
    if (maybePromise && typeof maybePromise.catch === 'function') {
      maybePromise.catch(() => {
        // Ignore browser cooldown / user-gesture rejection cleanly.
      });
    }
  } catch {
    // Ignore unsupported or restricted Pointer Lock calls.
  }
}

function exitPointerLockSafe(): void {
  try {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
  } catch {
    // Ignore exitPointerLock exceptions.
  }
}

function findLookedAtInteractable(
  origin: readonly [number, number, number],
  dir: readonly [number, number, number],
  interactables: readonly WorldInteractable[],
  maxDist = INTERACT_MAX_DIST_M,
): { item: WorldInteractable; distance: number } | null {
  let best: WorldInteractable | null = null;
  let bestDist = maxDist;

  for (let i = 0; i < interactables.length; i++) {
    const item = interactables[i];
    const ocX = item.position[0] - origin[0];
    const ocY = item.position[1] - origin[1];
    const ocZ = item.position[2] - origin[2];

    const proj = ocX * dir[0] + ocY * dir[1] + ocZ * dir[2];
    if (proj < 0 || proj > bestDist) continue;

    const closestX = origin[0] + dir[0] * proj;
    const closestY = origin[1] + dir[1] * proj;
    const closestZ = origin[2] + dir[2] * proj;

    const dx = item.position[0] - closestX;
    const dy = item.position[1] - closestY;
    const dz = item.position[2] - closestZ;
    const distSq = dx * dx + dy * dy + dz * dz;

    if (distSq <= item.radiusM * item.radiusM && proj < bestDist) {
      bestDist = proj;
      best = item;
    }
  }

  return best ? { item: best, distance: bestDist } : null;
}

function mapInteractableToModal(kind: WorldInteractable['kind']): Exclude<ActiveModalId, null> | null {
  switch (kind) {
    case 'appraisal_desk':
      return 'chest_unbox';
    case 'forge_shop':
      return 'forge_shop';
    case 'lore_desk':
      return 'lore_desk';
    case 'chapter_map':
      return 'chapter_map';
    case 'museum_pedestal':
      return 'artifact_inspect';
    default:
      return null;
  }
}

function crosshairTargetSignature(t: CrosshairTarget): string {
  const digQ = t.digProgress !== undefined ? Math.round(t.digProgress * 50) : -1;
  const clayQ = t.clayRemaining !== undefined ? Math.round(t.clayRemaining) : -1;
  const intQ = t.integrity !== undefined ? Math.round(t.integrity) : -1;
  return `${t.kind}|${t.stratumId ?? ''}|${digQ}|${t.chestId ?? ''}|${clayQ}|${intQ}|${t.interactableKind ?? ''}|${t.interactableId ?? ''}`;
}

export interface FirstPersonRigProps {
  mode?: 'island' | 'museum_3d';
}

export function FirstPersonRig({ mode = 'island' }: FirstPersonRigProps): React.JSX.Element {
  const { camera, gl } = useThree();
  const isMuseumMode = mode === 'museum_3d';

  // Atomic Zustand subscriptions ONLY for visual viewmodel props & modal lifecycle
  const activeTool = useGameStore((s) => s.activeTool);
  const pickaxeLevel = useGameStore((s) => s.equipment.pickaxeLevel);
  const bombVariant = useGameStore((s) => s.bombVariant);
  const sprayColorIndex = useGameStore((s) => s.sprayColorIndex);
  const activeModal = useGameStore((s) => s.activeModal);
  const uiMode = useGameStore((s) => s.uiMode);
  const cameraShakeEnabled = useSettingsStore((s) => s.cameraShakeEnabled);

  const rigGroupRef = useRef<THREE.Group | null>(null);
  const spotLightRef = useRef<THREE.SpotLight | null>(null);
  const spotTargetRef = useRef<THREE.Object3D | null>(null);
  const cameraShakeEnabledRef = useRef<boolean>(cameraShakeEnabled);

  // Sync cameraShakeEnabled into ref for zero-stale useFrame access & immediate suppression
  useEffect(() => {
    cameraShakeEnabledRef.current = cameraShakeEnabled;
    if (!cameraShakeEnabled) {
      shakeRef.current = 0;
    }
  }, [cameraShakeEnabled]);

  // Mutable input & timing refs (zero React state at 60 Hz)
  const keysDownRef = useRef<Set<string>>(new Set());
  const mouseDownRef = useRef<boolean>(false);
  const primaryPressPendingRef = useRef<boolean>(false);
  const wasLockedRef = useRef<boolean>(false);
  const ladderHoldSecRef = useRef<number>(0);
  const ladderRetrievedThisHoldRef = useRef<boolean>(false);
  const brushAudioCooldownRef = useRef<number>(0);
  const bombTickAccumRef = useRef<number>(0);
  const radarScanAccumRef = useRef<number>(0);
  const radarPipAccumRef = useRef<number>(0);
  const radarActiveProximityRef = useRef<number>(-1);
  const shakeRef = useRef<number>(0);
  const lastCrosshairSigRef = useRef<string>('');
  const lastBatteryMirroredRef = useRef<number>(100);
  const lastRetreatMirroredRef = useRef<number>(0);
  const lastDigProgressMirroredRef = useRef<number>(0);
  const lastExpeditionMaxDepthRef = useRef<number>(0);
  const entityCounterRef = useRef<number>(1);
  const miningRngRef = useRef(mulberry32((Date.now() >>> 0) || 42));

  const animRef = useRef<HeldToolAnimState>({
    swingProgress: 0,
    isBrushing: false,
    walkPhase: 0,
    walkAmount: 0,
    equipProgress: 1,
    radarProximity: 0,
    radarPulseAge: 10,
  });

  // Trigger tool drop-in animation whenever activeTool changes
  useEffect(() => {
    animRef.current.equipProgress = 0;
    animRef.current.swingProgress = 0;
  }, [activeTool]);

  // Attach SpotLight target object once on mount
  useEffect(() => {
    if (spotLightRef.current && spotTargetRef.current) {
      spotLightRef.current.target = spotTargetRef.current;
    }
  }, []);

  // Initialize camera Euler order & Museum spawn (stay in 'exploring' unlocked — never auto-open Pause on mount)
  useEffect(() => {
    camera.rotation.order = 'YXZ';
    if (isMuseumMode) {
      const surfaceY = getChapter(useGameStore.getState().currentChapter).depthConfig.surfaceY;
      worldRuntime.playerPhysics = {
        ...worldRuntime.playerPhysics,
        position: [32, surfaceY, 3.5],
        velocity: [0, 0, 0],
        yaw: 0,
        pitch: 0,
        grounded: true,
        onLadder: false,
        activeLadderId: null,
        recallHoldTime: 0,
      };
    }
  }, [camera, isMuseumMode]);

  // Release Pointer Lock cleanly whenever a modal opens
  useEffect(() => {
    if (activeModal !== null) {
      keysDownRef.current.clear();
      mouseDownRef.current = false;
      primaryPressPendingRef.current = false;
      exitPointerLockSafe();
    }
  }, [activeModal]);

  // Clear held movement/click inputs whenever leaving 'exploring' mode (never force requestPointerLock in effect)
  useEffect(() => {
    if (uiMode !== 'exploring') {
      keysDownRef.current.clear();
      mouseDownRef.current = false;
      primaryPressPendingRef.current = false;
    }
  }, [uiMode]);

  // Helpers that compute current eye origin & look direction from physics state
  const getLookRay = (): { origin: Vec3Tuple; dir: Vec3Tuple } => {
    const p = worldRuntime.playerPhysics;
    const origin: Vec3Tuple = [p.position[0], p.position[1] + PLAYER_EYE_HEIGHT, p.position[2]];
    const cosPitch = Math.cos(p.pitch);
    const dir: Vec3Tuple = [
      -Math.sin(p.yaw) * cosPitch,
      Math.sin(p.pitch),
      -Math.cos(p.yaw) * cosPitch,
    ];
    return { origin, dir };
  };

  // Trigger GPR Radar scan (used by [Q] or clicking with Radar equipped)
  const triggerRadarPulse = (): void => {
    if (isMuseumMode) return;
    const state = useGameStore.getState();
    const phys = worldRuntime.playerPhysics;
    const scan = scanRadar({
      playerPos: phys.position,
      playerYaw: phys.yaw,
      chests: worldRuntime.buriedChests,
      radarLevel: state.equipment.radarLevel,
      hintedChestId: state.hintedChestId,
    });
    state.setLastRadarScan(scan);
    for (let i = 0; i < scan.pings.length; i++) {
      worldRuntime.discoveredChestIds.add(scan.pings[i].chestId);
    }
    const proximity = scan.nearestPing ? scan.nearestPing.normalizedProximity : 0;
    radarScanAccumRef.current = 0;
    radarPipAccumRef.current = 0;
    radarActiveProximityRef.current = scan.nearestPing ? proximity : -1;
    animRef.current.radarProximity = proximity;
    animRef.current.radarPulseAge = 0;
    worldRuntime.pushAudio({ kind: 'radar_ping', proximity });
  };

  // Attempt to retrieve a placed ladder currently under crosshair
  const tryRetrieveLookedAtLadder = (): boolean => {
    const { origin, dir } = getLookRay();
    const ladder = findRetrievableLadder(origin, dir, worldRuntime.placedLadders);
    if (!ladder) return false;
    worldRuntime.placedLadders = worldRuntime.placedLadders.filter((l) => l.id !== ladder.id);
    worldRuntime.worldEntitiesVersion++;
    useGameStore.getState().refundLadder();
    worldRuntime.pushAudio({ kind: 'ui_click' });
    return true;
  };

  // Place active consumable tool (`ladder` | `illuminator` | `spray_paint` | `bomb`)
  const tryPlaceConsumableTool = (
    tool: 'ladder' | 'illuminator' | 'spray_paint' | 'bomb',
  ): boolean => {
    const state = useGameStore.getState();
    const { origin, dir } = getLookRay();
    const hit: RaycastHit | null = raycastWorld(
      worldRuntime.voxelWorld,
      worldRuntime.buriedChests,
      origin,
      dir,
    );
    if (!hit) return false;

    const nowMs = Date.now();
    const nextId = `${tool}_${nowMs}_${entityCounterRef.current++}`;

    if (tool === 'ladder') {
      if (state.consumables.ladder <= 0) return false;
      const placed = tryPlaceLadder(nextId, hit, worldRuntime.placedLadders, nowMs);
      if (!placed) return false;
      if (!state.consumeInventoryItem('ladder')) return false;
      worldRuntime.placedLadders.push(placed);
      worldRuntime.worldEntitiesVersion++;
      worldRuntime.pushAudio({ kind: 'ladder_place' });
      return true;
    }

    if (tool === 'illuminator') {
      if (state.consumables.illuminator <= 0) return false;
      if (!state.consumeInventoryItem('illuminator')) return false;
      const { illuminator } = placeIlluminatorInWorld(nextId, hit, worldRuntime.voxelWorld, nowMs);
      worldRuntime.placedIlluminators.push(illuminator);
      worldRuntime.worldEntitiesVersion++;
      worldRuntime.pushAudio({ kind: 'illuminator_place' });
      return true;
    }

    if (tool === 'spray_paint') {
      if (state.consumables.spray_paint_charges <= 0) return false;
      if (!state.consumeInventoryItem('spray_paint')) return false;
      const symbol = SPRAY_SYMBOLS[state.spraySymbolIndex % SPRAY_SYMBOLS.length] ?? 'arrow';
      const color = SPRAY_COLORS[state.sprayColorIndex % SPRAY_COLORS.length] ?? '#22D3EE';
      const { spray } = createSprayMark(nextId, hit, symbol, color, nowMs);
      worldRuntime.sprayMarks.push(spray);
      worldRuntime.worldEntitiesVersion++;
      worldRuntime.pushAudio({ kind: 'spray_use' });
      return true;
    }

    // bomb (standard or seismic)
    const variant = state.bombVariant;
    const stock = variant === 'bomb_seismic' ? state.consumables.bomb_seismic : state.consumables.bomb_standard;
    if (stock <= 0) return false;
    if (!state.consumeInventoryItem(variant)) return false;
    const bomb = createPlacedBomb(nextId, variant, hit);
    worldRuntime.activeBombs.push(bomb);
    worldRuntime.worldEntitiesVersion++;
    worldRuntime.pushAudio({ kind: 'ui_click' });
    return true;
  };

  // DOM event listeners for Pointer Lock, Mouse Look, Wheel & exact spec.md §1.2 Keybindings
  useEffect(() => {
    const domEl = gl.domElement;
    wasLockedRef.current = typeof document !== 'undefined' && document.pointerLockElement === domEl;

    const handleCanvasClick = (): void => {
      if (isTouchMobileDevice()) return;
      const state = useGameStore.getState();
      if (state.activeModal !== null || state.uiMode !== 'exploring') return;
      if (document.pointerLockElement !== domEl) {
        requestPointerLockSafe(domEl);
      }
    };

    const handlePointerLockChange = (): void => {
      const isLocked = document.pointerLockElement === domEl;
      const wasLocked = wasLockedRef.current;
      wasLockedRef.current = isLocked;
      const state = useGameStore.getState();
      if (isLocked) {
        if (state.activeModal === null && state.uiMode !== 'exploring') {
          state.setUiMode('exploring');
        }
      } else {
        keysDownRef.current.clear();
        mouseDownRef.current = false;
        primaryPressPendingRef.current = false;
        // Only auto-pause when transitioning FROM locked -> unlocked during active exploration
        if (wasLocked && state.activeModal === null && state.uiMode === 'exploring') {
          state.setUiMode('paused');
        }
      }
    };

    const handleMouseMove = (e: MouseEvent): void => {
      if (document.pointerLockElement !== domEl) return;
      if (useGameStore.getState().uiMode !== 'exploring') return;
      const { mouseSensitivity, invertY } = useSettingsStore.getState();
      const sens = MOUSE_SENSITIVITY * mouseSensitivity;
      const yDir = invertY ? -1 : 1;
      const phys = worldRuntime.playerPhysics;
      phys.yaw -= e.movementX * sens;
      phys.pitch = Math.max(
        -PITCH_LIMIT,
        Math.min(PITCH_LIMIT, phys.pitch - e.movementY * sens * yDir),
      );
    };

    const handleMouseDown = (e: MouseEvent): void => {
      if (e.button !== 0) return;
      if (document.pointerLockElement !== domEl) return;
      if (useGameStore.getState().uiMode !== 'exploring') return;
      mouseDownRef.current = true;
      primaryPressPendingRef.current = true;
    };

    const handleMouseUp = (e: MouseEvent): void => {
      if (e.button !== 0) return;
      mouseDownRef.current = false;
    };

    const handleWheel = (e: WheelEvent): void => {
      if (document.pointerLockElement !== domEl) return;
      const state = useGameStore.getState();
      if (state.uiMode !== 'exploring') return;
      if (state.activeTool === 'spray_paint' || state.activeTool === 'bomb') {
        state.cycleSecondaryMode(e.shiftKey || e.deltaY > 0);
      }
    };

    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.defaultPrevented) return;
      const state = useGameStore.getState();

      // ESC closes active modal cleanly, or opens Pause when exploring unlocked
      if (e.code === 'Escape' && !e.repeat) {
        if (state.activeModal !== null) {
          e.preventDefault();
          state.closeModal();
          return;
        }
        if (state.uiMode === 'exploring') {
          e.preventDefault();
          if (document.pointerLockElement === domEl) {
            exitPointerLockSafe();
          }
          state.setUiMode('paused');
          return;
        }
        return;
      }

      if (state.uiMode !== 'exploring' || state.activeModal !== null) return;

      // Prevent browser focus cycling on Tab
      if (e.code === KEYBINDING_BY_ACTION.cycle_tool_variant.code) {
        e.preventDefault();
        if (!e.repeat) {
          state.cycleSecondaryMode(e.shiftKey);
        }
        return;
      }

      keysDownRef.current.add(e.code);
      if (e.repeat) return;

      if (e.code === KEYBINDING_BY_ACTION.flashlight_or_interact.code) {
        const { origin, dir } = getLookRay();
        const looked = findLookedAtInteractable(origin, dir, worldRuntime.interactables);
        if (looked) {
          if (looked.item.kind === 'return_hub') {
            exitPointerLockSafe();
            state.setAppScreen('hub');
            return;
          }
          const modalId = mapInteractableToModal(looked.item.kind);
          if (modalId) {
            state.openModal(modalId, looked.item.artifactId);
            return;
          }
        }
        if (!isMuseumMode) {
          state.toggleFlashlight();
        }
        return;
      }

      if (isMuseumMode) return;

      if (e.code === KEYBINDING_BY_ACTION.tool_pickaxe.code) {
        state.setActiveTool('pickaxe');
      } else if (e.code === KEYBINDING_BY_ACTION.tool_trowel_brush.code) {
        state.setActiveTool('trowel_brush');
      } else if (e.code === KEYBINDING_BY_ACTION.tool_radar.code) {
        state.setActiveTool('radar');
        triggerRadarPulse();
      } else if (e.code === KEYBINDING_BY_ACTION.tool_ladder.code) {
        ladderHoldSecRef.current = 0;
        ladderRetrievedThisHoldRef.current = false;
        state.setActiveTool('ladder');
        const { origin, dir } = getLookRay();
        if (!findRetrievableLadder(origin, dir, worldRuntime.placedLadders)) {
          tryPlaceConsumableTool('ladder');
        }
      } else if (e.code === KEYBINDING_BY_ACTION.retrieve_ladder.code) {
        tryRetrieveLookedAtLadder();
      } else if (e.code === KEYBINDING_BY_ACTION.tool_illuminator.code) {
        state.setActiveTool('illuminator');
        tryPlaceConsumableTool('illuminator');
      } else if (e.code === KEYBINDING_BY_ACTION.tool_spray_paint.code) {
        state.setActiveTool('spray_paint');
        tryPlaceConsumableTool('spray_paint');
      } else if (e.code === KEYBINDING_BY_ACTION.tool_bomb.code) {
        state.setActiveTool('bomb');
        tryPlaceConsumableTool('bomb');
      } else if (e.code === KEYBINDING_BY_ACTION.use_battery_pack.code) {
        state.useBatteryPackAction();
      }
    };

    const handleKeyUp = (e: KeyboardEvent): void => {
      keysDownRef.current.delete(e.code);
      if (e.code === KEYBINDING_BY_ACTION.tool_ladder.code) {
        ladderHoldSecRef.current = 0;
        ladderRetrievedThisHoldRef.current = false;
      }
    };

    const handleWindowBlur = (): void => {
      keysDownRef.current.clear();
      mouseDownRef.current = false;
      primaryPressPendingRef.current = false;
    };

    domEl.addEventListener('click', handleCanvasClick);
    document.addEventListener('pointerlockchange', handlePointerLockChange);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      wasLockedRef.current = false;
      domEl.removeEventListener('click', handleCanvasClick);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [gl, isMuseumMode]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const store = useGameStore.getState();
    const isExploring = store.uiMode === 'exploring' && store.activeModal === null;
    const keys = keysDownRef.current;
    const touch = worldRuntime.touchInput;

    // 0. Consume zero-GC Mobile Touch look deltas & quick actions
    if (isExploring) {
      if (touch.lookDeltaX !== 0 || touch.lookDeltaY !== 0) {
        const { mouseSensitivity, invertY } = useSettingsStore.getState();
        const touchSens = MOUSE_SENSITIVITY * 1.65 * mouseSensitivity;
        const yDir = invertY ? -1 : 1;
        const phys = worldRuntime.playerPhysics;
        phys.yaw -= touch.lookDeltaX * touchSens;
        phys.pitch = Math.max(
          -PITCH_LIMIT,
          Math.min(PITCH_LIMIT, phys.pitch - touch.lookDeltaY * touchSens * yDir),
        );
        touch.lookDeltaX = 0;
        touch.lookDeltaY = 0;
      }

      if (touch.pendingActions.length > 0) {
        const actions = touch.pendingActions.splice(0, touch.pendingActions.length);
        for (const action of actions) {
          if (action === 'interact_or_flashlight') {
            const { origin: iOrig, dir: iDir } = getLookRay();
            const looked = findLookedAtInteractable(iOrig, iDir, worldRuntime.interactables);
            if (looked) {
              if (looked.item.kind === 'return_hub') {
                exitPointerLockSafe();
                store.setAppScreen('hub');
                break;
              }
              const modalId = mapInteractableToModal(looked.item.kind);
              if (modalId) {
                store.openModal(modalId, looked.item.artifactId);
                break;
              }
            }
            if (!isMuseumMode) {
              store.toggleFlashlight();
            }
          } else if (!isMuseumMode) {
            if (action === 'tool_pickaxe') {
              store.setActiveTool('pickaxe');
            } else if (action === 'tool_trowel_brush') {
              store.setActiveTool('trowel_brush');
            } else if (action === 'tool_radar') {
              store.setActiveTool('radar');
              triggerRadarPulse();
            } else if (action === 'tool_ladder') {
              store.setActiveTool('ladder');
              const { origin: lOrig, dir: lDir } = getLookRay();
              if (!findRetrievableLadder(lOrig, lDir, worldRuntime.placedLadders)) {
                tryPlaceConsumableTool('ladder');
              } else {
                tryRetrieveLookedAtLadder();
              }
            } else if (action === 'tool_illuminator') {
              store.setActiveTool('illuminator');
              tryPlaceConsumableTool('illuminator');
            } else if (action === 'tool_spray_paint') {
              store.setActiveTool('spray_paint');
              tryPlaceConsumableTool('spray_paint');
            } else if (action === 'tool_bomb') {
              store.setActiveTool('bomb');
              tryPlaceConsumableTool('bomb');
            } else if (action === 'use_battery_pack') {
              store.useBatteryPackAction();
            } else if (action === 'cycle_tool_variant') {
              store.cycleSecondaryMode(false);
            }
          }
        }
      }
    } else if (
      touch.lookDeltaX !== 0 ||
      touch.lookDeltaY !== 0 ||
      touch.pendingActions.length > 0 ||
      touch.primaryHeld ||
      touch.moveX !== 0 ||
      touch.moveY !== 0
    ) {
      worldRuntime.resetTouchInput();
    }

    // 1. Hold-[F] ladder retrieval check (spec.md §1.2)
    if (
      !isMuseumMode &&
      isExploring &&
      keys.has(KEYBINDING_BY_ACTION.tool_ladder.code) &&
      !ladderRetrievedThisHoldRef.current
    ) {
      ladderHoldSecRef.current += dt;
      if (ladderHoldSecRef.current >= LADDER_HOLD_RETRIEVE_SEC) {
        if (tryRetrieveLookedAtLadder()) {
          ladderRetrievedThisHoldRef.current = true;
        }
      }
    }

    // 2. Step FPS Physics (combining Keyboard WASD + Mobile Virtual Joystick seamlessly)
    const kbFwd =
      (keys.has(KEYBINDING_BY_ACTION.move_forward.code) ? 1 : 0) -
      (keys.has(KEYBINDING_BY_ACTION.move_backward.code) ? 1 : 0);
    const kbRight =
      (keys.has(KEYBINDING_BY_ACTION.move_right.code) ? 1 : 0) -
      (keys.has(KEYBINDING_BY_ACTION.move_left.code) ? 1 : 0);

    const moveInput: PlayerMoveInput = isExploring
      ? {
          forward: Math.max(-1, Math.min(1, kbFwd + touch.moveY)),
          right: Math.max(-1, Math.min(1, kbRight + touch.moveX)),
          jump: keys.has(KEYBINDING_BY_ACTION.jump_climb.code) || touch.jump,
          sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.sprint,
          holdingTrowel: !isMuseumMode && store.activeTool === 'trowel_brush',
          recallHeld:
            !isMuseumMode &&
            (keys.has(KEYBINDING_BY_ACTION.emergency_retreat.code) || touch.recallHeld),
        }
      : {
          forward: 0,
          right: 0,
          jump: false,
          sprint: false,
          holdingTrowel: false,
          recallHeld: false,
        };

    let physState: PlayerPhysicsState;
    if (isMuseumMode) {
      const fallbackFloorY = getChapter(store.currentChapter).depthConfig.surfaceY;
      physState = stepMuseumFlatPhysics(
        worldRuntime.playerPhysics,
        moveInput,
        dt,
        worldRuntime.staticRegion,
        fallbackFloorY,
      );
      worldRuntime.playerPhysics = physState;
    } else {
      const physRes = stepFpsPhysics(
        worldRuntime.playerPhysics,
        moveInput,
        dt,
        worldRuntime.voxelWorld,
        worldRuntime.placedLadders,
        worldRuntime.spawnPoint,
        worldRuntime.staticRegion,
      );
      physState = physRes.state;
      worldRuntime.playerPhysics = physState;

      if (physRes.recalledToCamp) {
        worldRuntime.pushAudio({ kind: 'ui_click' });
      }
      if (
        Math.abs(physRes.recallProgress - lastRetreatMirroredRef.current) > 0.02 ||
        (physRes.recallProgress === 0 && lastRetreatMirroredRef.current !== 0)
      ) {
        lastRetreatMirroredRef.current = physRes.recallProgress;
        store.setRetreatHoldProgress(physRes.recallProgress);
      }

      // Throttled expedition max-depth tracking (only dispatches when maxDepthM increases by >= 1m)
      if (!store.isTestIsland) {
        const trackedMaxDepth = store.activeExpedition?.maxDepthM ?? 0;
        if (trackedMaxDepth < lastExpeditionMaxDepthRef.current) {
          lastExpeditionMaxDepthRef.current = trackedMaxDepth;
        }
        const currentDepthM = Math.max(0, Math.round(worldRuntime.surfaceY - physState.position[1]));
        if (currentDepthM >= lastExpeditionMaxDepthRef.current + 1) {
          lastExpeditionMaxDepthRef.current = currentDepthM;
          store.updateExpeditionMaxDepth(currentDepthM);
        }
      }
    }

    // 3. Update walk bob & screen-shake decay (respects cameraShakeEnabled comfort toggle)
    const shakeAllowed = cameraShakeEnabledRef.current;
    const horizSpeed = Math.hypot(physState.velocity[0], physState.velocity[2]);
    const isMoving =
      shakeAllowed && isExploring && horizSpeed > 0.25 && (physState.grounded || physState.onLadder);
    const anim = animRef.current;
    anim.walkAmount += ((isMoving ? 1 : 0) - anim.walkAmount) * Math.min(1, dt * 10);
    if (isMoving) {
      anim.walkPhase += dt * (horizSpeed * 2.1);
    }
    anim.radarPulseAge += dt;

    if (!shakeAllowed) {
      shakeRef.current = 0;
    } else if (shakeRef.current > 0) {
      shakeRef.current = Math.max(0, shakeRef.current - dt * 6.5);
    }
    const shakeAmp = shakeAllowed ? shakeRef.current * 0.016 : 0;
    const shakeX = shakeAmp > 0 ? Math.sin(state.clock.elapsedTime * 78) * shakeAmp : 0;
    const shakeY = shakeAmp > 0 ? Math.cos(state.clock.elapsedTime * 64) * shakeAmp : 0;

    // Apply physics eye position + yaw/pitch to Three.js camera & rig
    const eyeX = physState.position[0];
    const eyeY = physState.position[1] + PLAYER_EYE_HEIGHT;
    const eyeZ = physState.position[2];
    camera.position.set(eyeX, eyeY, eyeZ);
    camera.rotation.set(physState.pitch + shakeX, physState.yaw + shakeY, 0, 'YXZ');

    if (rigGroupRef.current) {
      rigGroupRef.current.position.copy(camera.position);
      rigGroupRef.current.quaternion.copy(camera.quaternion);
    }

    // Standalone 3D Museum Mode: only update pedestal/return_hub crosshair target & return
    if (isMuseumMode) {
      if (spotLightRef.current) {
        spotLightRef.current.visible = false;
      }
      const { origin, dir } = getLookRay();
      const lookedInteractable = findLookedAtInteractable(origin, dir, worldRuntime.interactables);
      const target: CrosshairTarget = lookedInteractable
        ? {
            kind: 'interactable',
            distance: lookedInteractable.distance,
            interactableKind: lookedInteractable.item.kind,
            interactableId: lookedInteractable.item.id,
            labelVi: lookedInteractable.item.labelVi,
          }
        : { kind: 'none', distance: 0 };
      const sig = crosshairTargetSignature(target);
      if (sig !== lastCrosshairSigRef.current) {
        lastCrosshairSigRef.current = sig;
        store.setCrosshairTarget(target);
      }
      return;
    }

    // Stream throttled (~18 Hz) pose when in a Co-op room (no-op in Solo)
    coopClient.sendPoseIfNeeded(
      physState.position,
      physState.yaw,
      physState.pitch,
      store.activeTool,
      mouseDownRef.current,
      store.equipment.flashlightOn,
    );

    // 4. Single Dynamic SpotLight Flashlight (`castShadow={false}`)
    const inCamp = isInCampZone(physState.position, worldRuntime.surfaceY);
    const flashRes = tickFlashlight(store.equipment, dt, inCamp, state.clock.elapsedTime);

    if (
      Math.abs(flashRes.battery - lastBatteryMirroredRef.current) >= 0.25 ||
      (flashRes.battery === 0 && lastBatteryMirroredRef.current !== 0) ||
      (flashRes.battery === 100 && lastBatteryMirroredRef.current !== 100)
    ) {
      lastBatteryMirroredRef.current = flashRes.battery;
      store.setFlashlightBattery(flashRes.battery);
    }

    if (spotLightRef.current) {
      const baseIntensity = FLASHLIGHT_BASE_INTENSITY[store.equipment.flashlightLevel - 1] ?? 24;
      const boostedDistance = flashRes.isDepleted
        ? flashRes.rangeM * FLASHLIGHT_DISTANCE_BOOST
        : Math.min(35, Math.max(18, flashRes.rangeM * FLASHLIGHT_DISTANCE_BOOST + 6));
      spotLightRef.current.distance = boostedDistance;
      spotLightRef.current.intensity = baseIntensity * flashRes.intensityScale;
      spotLightRef.current.visible = flashRes.intensityScale > 0.001;
    }

    // 4b. Continuous Radar GPR scanning every 0.2s + accelerating proximity "pip" audio (0.95s -> 0.16s)
    if (isExploring && store.activeTool === 'radar') {
      radarScanAccumRef.current += dt;
      if (radarScanAccumRef.current >= RADAR_CONTINUOUS_SCAN_INTERVAL_SEC) {
        radarScanAccumRef.current = 0;
        const scan = scanRadar({
          playerPos: physState.position,
          playerYaw: physState.yaw,
          chests: worldRuntime.buriedChests,
          radarLevel: store.equipment.radarLevel,
          hintedChestId: store.hintedChestId,
        });
        store.setLastRadarScan(scan);
        for (let i = 0; i < scan.pings.length; i++) {
          worldRuntime.discoveredChestIds.add(scan.pings[i].chestId);
        }
        if (scan.nearestPing) {
          const prox = scan.nearestPing.normalizedProximity;
          anim.radarProximity = prox;
          radarActiveProximityRef.current = prox;
        } else {
          anim.radarProximity = 0;
          radarActiveProximityRef.current = -1;
        }
      }

      if (radarActiveProximityRef.current >= 0) {
        const prox = radarActiveProximityRef.current;
        const pipInterval =
          RADAR_PIP_INTERVAL_FAR_SEC -
          (RADAR_PIP_INTERVAL_FAR_SEC - RADAR_PIP_INTERVAL_NEAR_SEC) * prox;
        radarPipAccumRef.current += dt;
        if (radarPipAccumRef.current >= pipInterval) {
          radarPipAccumRef.current = 0;
          anim.radarPulseAge = 0;
          worldRuntime.pushAudio({ kind: 'radar_ping', proximity: prox });
        }
      } else {
        radarPipAccumRef.current = 0;
      }
    } else {
      radarScanAccumRef.current = 0;
      radarPipAccumRef.current = 0;
      radarActiveProximityRef.current = -1;
    }

    // 5. Tick Active Bombs (even while paused/exploring in real time)
    if (worldRuntime.activeBombs.length > 0) {
      const shortestFuse = worldRuntime.activeBombs.reduce(
        (min, b) => Math.min(min, b.fuseRemainingSec),
        2.5,
      );
      const fuseProg = Math.max(0, Math.min(1, 1 - shortestFuse / 2.5));
      const tickInterval = 0.42 - fuseProg * 0.3;
      bombTickAccumRef.current += dt;
      if (bombTickAccumRef.current >= tickInterval) {
        bombTickAccumRef.current = 0;
        worldRuntime.pushAudio({ kind: 'bomb_tick', progress: fuseProg });
      }

      const bombRes = tickBombs({
        bombs: worldRuntime.activeBombs,
        dt,
        world: worldRuntime.voxelWorld,
        chests: worldRuntime.buriedChests,
        illuminators: worldRuntime.placedIlluminators,
      });
      worldRuntime.activeBombs = bombRes.remainingBombs;

      if (bombRes.detonations.length > 0) {
        worldRuntime.worldEntitiesVersion++;
        for (const det of bombRes.detonations) {
          const isSeismic = det.variant === 'bomb_seismic';
          worldRuntime.pushFx({
            kind: 'explosion',
            position: det.position,
            colorHex: isSeismic ? '#38BDF8' : '#FB923C',
            count: isSeismic ? 36 : 24,
          });
          worldRuntime.pushAudio({ kind: 'bomb_explode', isSeismic });

          const dPlayer = Math.hypot(
            det.position[0] - eyeX,
            det.position[1] - eyeY,
            det.position[2] - eyeZ,
          );
          if (shakeAllowed && dPlayer < 16) {
            shakeRef.current = Math.min(1.5, shakeRef.current + (1 - dPlayer / 16) * 1.4);
          }

          if (det.damagedChests.length > 0) {
            store.triggerBufferBanner(3500);
            worldRuntime.pushAudio({ kind: 'clay_damage' });
          }
        }
      }
    }

    // 6. Advance Pickaxe swing animation
    const swingRate = getPickaxeTier(store.equipment.pickaxeLevel).swingSpeed;
    if (anim.swingProgress > 0) {
      anim.swingProgress += dt * swingRate;
      if (anim.swingProgress >= 1) {
        anim.swingProgress = 0;
      }
    }

    // 7. Primary Tool Actions (Mining / Trowel Cleaning / Tool Placement) & Crosshair Raycast
    const { origin, dir } = getLookRay();
    const isHoldingPrimary = isExploring && (mouseDownRef.current || touch.primaryHeld);
    const justPressedPrimary = isExploring && (primaryPressPendingRef.current || touch.primaryJustPressed);
    primaryPressPendingRef.current = false;
    touch.primaryJustPressed = false;

    anim.isBrushing = false;

    if (justPressedPrimary) {
      if (store.activeTool === 'radar') {
        triggerRadarPulse();
      } else if (
        store.activeTool === 'ladder' ||
        store.activeTool === 'illuminator' ||
        store.activeTool === 'spray_paint' ||
        store.activeTool === 'bomb'
      ) {
        tryPlaceConsumableTool(store.activeTool);
      }
    }

    let miningHit: RaycastHit | null = null;
    let currentDigProgress = 0;

    if (store.activeTool === 'pickaxe') {
      const mineRes = tickMining({
        dt,
        isHoldingDig: isHoldingPrimary,
        origin,
        direction: dir,
        world: worldRuntime.voxelWorld,
        chests: worldRuntime.buriedChests,
        illuminators: worldRuntime.placedIlluminators,
        equipment: store.equipment,
        chapterId: store.currentChapter,
        accumulator: worldRuntime.digAccumulator,
        rng: miningRngRef.current,
      });

      miningHit = mineRes.hit;
      currentDigProgress = mineRes.digProgress;

      if (mineRes.wearApplied > 0) {
        store.setEquipmentDurability(mineRes.newDurability);
      }

      if (
        mineRes.status === 'swing_hit' ||
        mineRes.status === 'carved' ||
        mineRes.status === 'bedrock_unbreakable' ||
        mineRes.status === 'chest_buffer_triggered' ||
        mineRes.status === 'chest_damaged'
      ) {
        anim.swingProgress = 0.01;
      }

      if (mineRes.status === 'swing_hit' && mineRes.hit) {
        const sDef = STRATA[mineRes.hit.stratumId];
        worldRuntime.pushFx({
          kind: 'debris',
          position: mineRes.hit.point,
          normal: mineRes.hit.normal,
          colorHex: sDef.color,
          count: 8,
        });
        if (sDef.spark) {
          worldRuntime.pushFx({
            kind: 'spark',
            position: mineRes.hit.point,
            normal: mineRes.hit.normal,
            colorHex: sDef.strongSpark ? '#7DD3FC' : '#FDBA74',
            count: sDef.strongSpark ? 18 : 9,
          });
          if (shakeAllowed) {
            shakeRef.current = Math.min(1, shakeRef.current + (sDef.strongSpark ? 0.85 : 0.42));
          }
        }
        worldRuntime.pushAudio({ kind: 'dig_hit', stratumId: mineRes.hit.stratumId });
      } else if (mineRes.status === 'carved' && mineRes.hit) {
        const sDef = STRATA[mineRes.hit.stratumId];
        worldRuntime.pushFx({
          kind: 'debris',
          position: mineRes.hit.point,
          normal: mineRes.hit.normal,
          colorHex: sDef.color,
          count: 16,
        });
        if (sDef.spark) {
          worldRuntime.pushFx({
            kind: 'spark',
            position: mineRes.hit.point,
            normal: mineRes.hit.normal,
            colorHex: sDef.strongSpark ? '#7DD3FC' : '#FDBA74',
            count: sDef.strongSpark ? 24 : 12,
          });
          if (shakeAllowed) {
            shakeRef.current = Math.min(1, shakeRef.current + (sDef.strongSpark ? 0.95 : 0.5));
          }
        }
        worldRuntime.pushAudio({ kind: 'dig_carve', stratumId: mineRes.hit.stratumId });

        if (!store.isTestIsland) {
          const digDepthM = Math.max(0, Math.round(worldRuntime.surfaceY - mineRes.hit.point[1]));
          store.recordExpeditionDig(digDepthM);
          if (digDepthM > lastExpeditionMaxDepthRef.current) {
            lastExpeditionMaxDepthRef.current = digDepthM;
          }
        }

        if (mineRes.drops) {
          const { coinRf, shardRf, shardKp } = mineRes.drops;
          const totalRf = coinRf + shardRf;
          if (totalRf > 0 || shardKp > 0) {
            store.addRewards(totalRf, shardKp);
            const nowMs = Date.now();
            if (coinRf > 0) {
              worldRuntime.pushFx({
                kind: 'coin',
                position: mineRes.hit.point,
                colorHex: '#FACC15',
                count: 3,
                amountRf: coinRf,
              });
              worldRuntime.pushAudio({ kind: 'coin_drop' });
            }
            if (shardRf > 0 || shardKp > 0) {
              worldRuntime.pushFx({
                kind: 'shard',
                position: mineRes.hit.point,
                colorHex: '#38BDF8',
                count: 2,
                amountRf: shardRf,
                amountKp: shardKp,
              });
              worldRuntime.pushAudio({ kind: 'shard_drop' });
            }
            store.setLastDropToast({
              rf: totalRf,
              kp: shardKp,
              kind: shardRf > 0 ? 'shard' : 'coin',
              atMs: nowMs,
            });
          }
        }
      } else if (mineRes.status === 'bedrock_unbreakable' && mineRes.hit) {
        worldRuntime.pushFx({
          kind: 'spark',
          position: mineRes.hit.point,
          normal: mineRes.hit.normal,
          colorHex: '#FDBA74',
          count: 8,
        });
        if (shakeAllowed) {
          shakeRef.current = Math.min(1, shakeRef.current + 0.45);
        }
        worldRuntime.pushAudio({ kind: 'dig_hit', stratumId: 'bedrock' });
      } else if (mineRes.status === 'chest_buffer_triggered' && mineRes.hit) {
        worldRuntime.worldEntitiesVersion++;
        store.triggerBufferBanner(3800);
        worldRuntime.pushFx({
          kind: 'clay_dust',
          position: mineRes.hit.point,
          normal: mineRes.hit.normal,
          colorHex: '#FACC15',
          count: 10,
        });
        worldRuntime.pushAudio({ kind: 'clay_buffer' });
      } else if (mineRes.status === 'chest_damaged' && mineRes.hit) {
        worldRuntime.worldEntitiesVersion++;
        store.triggerBufferBanner(3800);
        worldRuntime.pushFx({
          kind: 'clay_dust',
          position: mineRes.hit.point,
          normal: mineRes.hit.normal,
          colorHex: '#FB7185',
          count: 12,
        });
        if (shakeAllowed) {
          shakeRef.current = Math.min(1, shakeRef.current + 0.55);
        }
        worldRuntime.pushAudio({ kind: 'clay_damage' });
      }
    } else {
      // Raycast for crosshair & Trowel cleaning when not holding Pickaxe
      miningHit = raycastWorld(worldRuntime.voxelWorld, worldRuntime.buriedChests, origin, dir);

      if (store.activeTool === 'trowel_brush' && isHoldingPrimary && miningHit?.kind === 'chest_clay' && miningHit.chestId) {
        const chest = worldRuntime.buriedChests.find((c) => c.id === miningHit!.chestId);
        if (chest && !chest.extracted) {
          anim.isBrushing = true;
          const capacity = getBackpackTier(store.equipment.backpackLevel).chestSlots;
          const cleanRes = tickTrowelClean({
            chest,
            dt,
            trowelLevel: store.equipment.trowelLevel,
            currentBagCount: store.chestBag.length,
            bagCapacity: capacity,
            chapterId: store.currentChapter,
            world: worldRuntime.voxelWorld,
            illuminators: worldRuntime.placedIlluminators,
          });

          currentDigProgress = cleanRes.progress;
          brushAudioCooldownRef.current -= dt;
          if (brushAudioCooldownRef.current <= 0) {
            brushAudioCooldownRef.current = 0.22;
            worldRuntime.pushAudio({ kind: 'brush_sweep' });
            worldRuntime.pushFx({
              kind: 'clay_dust',
              position: miningHit.point,
              normal: miningHit.normal,
              colorHex: STRATA.preservation_clay.color,
              count: 4,
            });
          }

          if (cleanRes.status === 'extracted' && cleanRes.extractedItem) {
            store.addExtractedChest(cleanRes.extractedItem);
            worldRuntime.worldEntitiesVersion++;
            worldRuntime.pushAudio({ kind: 'chest_extracted' });
          }
        }
      }
    }

    if (
      store.activeTool === 'pickaxe' &&
      miningHit &&
      miningHit.kind === 'terrain' &&
      currentDigProgress > 0
    ) {
      worldRuntime.digHitPoint = miningHit.point;
      worldRuntime.digHitNormal = miningHit.normal;
    } else {
      worldRuntime.digHitPoint = null;
      worldRuntime.digHitNormal = null;
    }

    if (Math.abs(currentDigProgress - lastDigProgressMirroredRef.current) >= 0.02 || (currentDigProgress === 0 && lastDigProgressMirroredRef.current !== 0)) {
      lastDigProgressMirroredRef.current = currentDigProgress;
      store.setDigProgress(currentDigProgress);
    }

    // 8. Build Smart CrosshairTarget (prioritize Camp/Museum interactables -> Ladder -> Chest Clay -> Stratum)
    let target: CrosshairTarget = { kind: 'none', distance: 0 };

    const lookedInteractable = findLookedAtInteractable(origin, dir, worldRuntime.interactables);
    if (lookedInteractable) {
      target = {
        kind: 'interactable',
        distance: lookedInteractable.distance,
        interactableKind: lookedInteractable.item.kind,
        interactableId: lookedInteractable.item.id,
        labelVi: lookedInteractable.item.labelVi,
      };
    } else {
      const lookedLadder = findRetrievableLadder(origin, dir, worldRuntime.placedLadders);
      if (lookedLadder) {
        const ld = Math.hypot(
          lookedLadder.position[0] - eyeX,
          lookedLadder.position[1] - eyeY,
          lookedLadder.position[2] - eyeZ,
        );
        target = {
          kind: 'interactable',
          distance: ld,
          interactableKind: 'placed_ladder',
          interactableId: lookedLadder.id,
          labelVi: 'Thu hồi Thang Dây [X]',
        };
      } else if (miningHit?.kind === 'chest_clay' && miningHit.chestId) {
        const chest = worldRuntime.buriedChests.find((c) => c.id === miningHit!.chestId);
        if (chest) {
          target = {
            kind: 'chest_clay',
            distance: miningHit.distance,
            stratumId: 'preservation_clay',
            chestId: chest.id,
            chestTier: chest.tier,
            clayRemaining: chest.clayRemaining,
            integrity: chest.integrity,
          };
        }
      } else if (miningHit) {
        target = {
          kind: 'stratum',
          distance: miningHit.distance,
          stratumId: miningHit.stratumId,
          digProgress: currentDigProgress,
        };
      }
    }

    const sig = crosshairTargetSignature(target);
    if (sig !== lastCrosshairSigRef.current) {
      lastCrosshairSigRef.current = sig;
      store.setCrosshairTarget(target);
    }
  });

  return (
    <group ref={rigGroupRef} name="geovault-fps-rig">
      {/* SINGLE dynamic SpotLight for handheld Flashlight (castShadow=false per AGENTS.md §2.3) */}
      <spotLight
        ref={spotLightRef}
        position={[0.18, -0.14, -0.1]}
        color="#FFF4E0"
        intensity={24}
        distance={18}
        angle={0.72}
        penumbra={0.55}
        decay={1.15}
        castShadow={false}
      />
      <object3D ref={spotTargetRef} position={[0, -0.05, -10]} />

      {/* First-person procedural / GLB-fallback held tools (hidden in standalone 3D Museum) */}
      {!isMuseumMode && (
        <HeldToolModels
          activeTool={activeTool}
          pickaxeLevel={pickaxeLevel}
          bombVariant={bombVariant}
          sprayColorIndex={sprayColorIndex}
          animRef={animRef}
        />
      )}
    </group>
  );
}
