/**
 * T5.3 — RemotePlayers.tsx
 * Renders up to 3 interpolated low-poly Co-op teammates (< 280 tris each).
 * Guardrails:
 * - Reads high-frequency poses directly from `worldRuntime.remotePlayers` in ONE shared `useFrame` (0 Zustand updates at 18 Hz).
 * - STRICTLY ZERO dynamic lights (headlamp lens is emissive only, upholding 1-SpotLight WebGL2 budget).
 * - Disposes nameplate CanvasTextures cleanly on peer leave / unmount.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/useGameStore';
import { worldRuntime } from '../store/worldRuntime';

const TEAMMATE_PALETTE = ['#38BDF8', '#F59E0B', '#34D399', '#F472B6'] as const;

function createNameplateTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(12, 10, 9, 0.82)';
    ctx.beginPath();
    ctx.roundRect(8, 10, 240, 44, 12);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 18), 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface RemoteAvatarProps {
  playerId: string;
  registerNode: (playerId: string, root: THREE.Group | null, arm: THREE.Group | null) => void;
}

function RemoteAvatar({ playerId, registerNode }: RemoteAvatarProps) {
  const rootRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);

  const pose = worldRuntime.remotePlayers.get(playerId);
  const accentHex = TEAMMATE_PALETTE[(pose?.colorIndex ?? 0) % TEAMMATE_PALETTE.length];
  const displayName = pose?.displayName ?? 'Đồng Đội';

  const nameplateTexture = useMemo(
    () => createNameplateTexture(displayName, accentHex),
    [displayName, accentHex],
  );

  useEffect(() => {
    return () => {
      nameplateTexture.dispose();
    };
  }, [nameplateTexture]);

  useEffect(() => {
    registerNode(playerId, rootRef.current, rightArmRef.current);
    return () => {
      registerNode(playerId, null, null);
    };
  }, [playerId, registerNode]);

  return (
    <group ref={rootRef} position={pose ? pose.position : [32, 43, 22]}>
      {/* Legs */}
      <mesh position={[-0.12, 0.38, 0]}>
        <boxGeometry args={[0.16, 0.76, 0.18]} />
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>
      <mesh position={[0.12, 0.38, 0]}>
        <boxGeometry args={[0.16, 0.76, 0.18]} />
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>

      {/* Explorer Jacket Torso */}
      <mesh position={[0, 1.02, 0]}>
        <boxGeometry args={[0.46, 0.58, 0.26]} />
        <meshStandardMaterial color={accentHex} roughness={0.68} />
      </mesh>

      {/* Expedition Backpack */}
      <mesh position={[0, 1.04, 0.2]}>
        <boxGeometry args={[0.34, 0.44, 0.18]} />
        <meshStandardMaterial color="#78350F" roughness={0.8} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.48, 0]}>
        <boxGeometry args={[0.3, 0.3, 0.3]} />
        <meshStandardMaterial color="#FDBA74" roughness={0.75} />
      </mesh>

      {/* Hard-hat */}
      <mesh position={[0, 1.64, 0]}>
        <cylinderGeometry args={[0.19, 0.22, 0.14, 8]} />
        <meshStandardMaterial color="#FACC15" roughness={0.4} metalness={0.2} />
      </mesh>

      {/* Emissive Headlamp Lens (ZERO dynamic light!) */}
      <mesh position={[0, 1.64, -0.21]}>
        <boxGeometry args={[0.1, 0.06, 0.04]} />
        <meshStandardMaterial
          color="#FEF9C3"
          emissive="#FEF08A"
          emissiveIntensity={1.8}
          toneMapped={false}
        />
      </mesh>

      {/* Right Arm + Simplified Held Pickaxe Silhouette */}
      <group ref={rightArmRef} position={[0.3, 1.18, 0]}>
        <mesh position={[0, -0.2, 0]}>
          <boxGeometry args={[0.13, 0.46, 0.14]} />
          <meshStandardMaterial color={accentHex} roughness={0.7} />
        </mesh>
        {/* Pickaxe handle */}
        <mesh position={[0, -0.38, -0.22]} rotation={[Math.PI / 2.2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.56, 6]} />
          <meshStandardMaterial color="#92400E" roughness={0.85} />
        </mesh>
        {/* Pickaxe head */}
        <mesh position={[0, -0.32, -0.46]}>
          <boxGeometry args={[0.36, 0.06, 0.07]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>

      {/* Floating Billboard Nameplate Sprite */}
      <sprite position={[0, 2.08, 0]} scale={[1.35, 0.34, 1]}>
        <spriteMaterial map={nameplateTexture} transparent depthTest={false} />
      </sprite>
    </group>
  );
}

const _targetPos = new THREE.Vector3();

function lerpAngle(current: number, target: number, t: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

export function RemotePlayers() {
  const peerIds = useGameStore((s) => s.coop.peerIds);
  const nodesRef = useRef(
    new Map<string, { root: THREE.Group; arm: THREE.Group | null; swingPhase: number }>(),
  );

  const registerNode = useMemo(
    () => (playerId: string, root: THREE.Group | null, arm: THREE.Group | null) => {
      if (root) {
        nodesRef.current.set(playerId, { root, arm, swingPhase: 0 });
      } else {
        nodesRef.current.delete(playerId);
      }
    },
    [],
  );

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const smooth = 1 - Math.exp(-14 * dt);

    for (const [playerId, node] of nodesRef.current.entries()) {
      const pose = worldRuntime.remotePlayers.get(playerId);
      if (!pose) continue;

      _targetPos.set(pose.position[0], pose.position[1], pose.position[2]);
      node.root.position.lerp(_targetPos, smooth);
      node.root.rotation.y = lerpAngle(node.root.rotation.y, pose.yaw, smooth);

      if (node.arm) {
        if (pose.swinging) {
          node.swingPhase += dt * 14;
          node.arm.rotation.x = -0.35 + Math.sin(node.swingPhase) * 0.85;
        } else {
          node.swingPhase = 0;
          node.arm.rotation.x += (0 - node.arm.rotation.x) * smooth;
        }
      }
    }
  });

  if (peerIds.length === 0) return null;

  return (
    <group name="remote-coop-players">
      {peerIds.map((playerId) => (
        <RemoteAvatar key={playerId} playerId={playerId} registerNode={registerNode} />
      ))}
    </group>
  );
}
