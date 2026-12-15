/**
 * T3.2 / Hybrid BlenderMCP Asset Loader (`GlbWithFallback`).
 * Per AGENTS.md §2.4 & SKILL.md §1.4:
 * - Reactive manifest store (`useSyncExternalStore`) so components immediately swap from
 *   procedural fallback to exported Blender `.glb` assets as soon as `manifest.json` loads.
 * - Supports `artifacts`, `chests`, `tools`, `camp`, and `museum` categories.
 * - Falls back seamlessly to procedural Three.js geometry with ZERO 404 console spam when
 *   an asset is absent or fails to load.
 */

import React, { Component, Suspense, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export interface ModelManifest {
  artifacts: Record<string, string>;
  chests: Record<string, string>;
  tools: Record<string, string>;
  camp: Record<string, string>;
  museum: Record<string, string>;
}

export const MODEL_MANIFEST: ModelManifest = {
  artifacts: {},
  chests: {},
  tools: {},
  camp: {},
  museum: {},
};

let manifestVersion = 0;
let manifestLoadPromise: Promise<void> | null = null;
const manifestListeners = new Set<() => void>();

/**
 * Idempotently loads `/models/manifest.json` once in browser environments so
 * HubShowcase3D, Warehouse previews, Museum Gallery, and Island all immediately
 * render exported Blender `.glb` hero assets without waiting for Island mount.
 */
export function ensureModelManifestLoaded(): void {
  if (manifestLoadPromise || typeof window === 'undefined' || typeof fetch !== 'function') {
    return;
  }
  manifestLoadPromise = fetch('/models/manifest.json')
    .then((res) => (res.ok ? (res.json() as Promise<Partial<ModelManifest>>) : null))
    .then((data) => {
      if (data) registerModelManifest(data);
    })
    .catch(() => {
      // Allow graceful procedural fallback if offline or manifest missing
    });
}

function subscribeManifest(listener: () => void): () => void {
  manifestListeners.add(listener);
  return () => {
    manifestListeners.delete(listener);
  };
}

function getManifestSnapshot(): number {
  return manifestVersion;
}

export function registerModelManifest(partial: Partial<ModelManifest>): void {
  let changed = false;
  if (partial.artifacts) {
    Object.assign(MODEL_MANIFEST.artifacts, partial.artifacts);
    changed = true;
  }
  if (partial.chests) {
    Object.assign(MODEL_MANIFEST.chests, partial.chests);
    changed = true;
  }
  if (partial.tools) {
    Object.assign(MODEL_MANIFEST.tools, partial.tools);
    changed = true;
  }
  if (partial.camp) {
    Object.assign(MODEL_MANIFEST.camp, partial.camp);
    changed = true;
  }
  if (partial.museum) {
    Object.assign(MODEL_MANIFEST.museum, partial.museum);
    changed = true;
  }
  if (changed) {
    manifestVersion++;
    for (const listener of manifestListeners) {
      listener();
    }
  }
}

interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class GlbErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(): void {
    // Gracefully fall back to procedural geometry without crashing the 3D scene.
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface GlbModelInstanceProps {
  url: string;
}

function GlbModelInstance({ url }: GlbModelInstanceProps): React.JSX.Element {
  const gltf = useGLTF(url);

  const clonedScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = false;
        node.receiveShadow = false;
        if (Array.isArray(node.material)) {
          node.material = node.material.map((m) => {
            const mat = m.clone();
            mat.side = THREE.DoubleSide;
            return mat;
          });
        } else if (node.material) {
          const mat = node.material.clone();
          mat.side = THREE.DoubleSide;
          node.material = mat;
        }
      }
    });
    return clone;
  }, [gltf.scene]);

  useEffect(() => {
    return () => {
      // Dispose only cloned materials; geometries remain owned by useGLTF cache.
      clonedScene.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          if (Array.isArray(node.material)) {
            for (const mat of node.material) mat.dispose();
          } else if (node.material) {
            node.material.dispose();
          }
        }
      });
    };
  }, [clonedScene]);

  return <primitive object={clonedScene} />;
}

export interface GlbWithFallbackProps {
  category?: keyof ModelManifest;
  assetKey?: string;
  url?: string;
  fallback: React.ReactNode;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}

export function GlbWithFallback({
  category,
  assetKey,
  url,
  fallback,
  position,
  rotation,
  scale,
}: GlbWithFallbackProps): React.JSX.Element {
  // Subscribe reactively so components upgrade to GLB as soon as manifest.json resolves
  useSyncExternalStore(subscribeManifest, getManifestSnapshot, getManifestSnapshot);

  useEffect(() => {
    ensureModelManifestLoaded();
  }, []);

  const resolvedUrl =
    url ?? (category && assetKey ? MODEL_MANIFEST[category][assetKey] : undefined);

  if (!resolvedUrl) {
    return (
      <group position={position} rotation={rotation} scale={scale}>
        {fallback}
      </group>
    );
  }

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <GlbErrorBoundary key={resolvedUrl} fallback={fallback}>
        <Suspense fallback={fallback}>
          <GlbModelInstance key={resolvedUrl} url={resolvedUrl} />
        </Suspense>
      </GlbErrorBoundary>
    </group>
  );
}
