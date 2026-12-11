/**
 * T3.2 / Hybrid BlenderMCP Asset Loader (`GlbWithFallback`).
 * Per AGENTS.md §2.4 & SKILL.md §1.4:
 * - Resolves optional `.glb` exports from `public/models/<category>/<id>.glb` via `MODEL_MANIFEST`.
 * - Falls back immediately to procedural Three.js geometry with ZERO 404 console spam when
 *   `public/models/` is empty or a file fails to load.
 */

import React, { Component, Suspense, useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export interface ModelManifest {
  artifacts: Record<string, string>;
  chests: Record<string, string>;
  tools: Record<string, string>;
  camp: Record<string, string>;
}

/**
 * Static manifest of exported BlenderMCP `.glb` hero assets.
 * Empty by default so the game runs 100% procedurally with zero failed network requests.
 * Populated as `.glb` assets are exported to `public/models/<category>/<id>.glb`.
 */
export const MODEL_MANIFEST: ModelManifest = {
  artifacts: {},
  chests: {},
  tools: {},
  camp: {},
};

export function registerModelManifest(partial: Partial<ModelManifest>): void {
  if (partial.artifacts) Object.assign(MODEL_MANIFEST.artifacts, partial.artifacts);
  if (partial.chests) Object.assign(MODEL_MANIFEST.chests, partial.chests);
  if (partial.tools) Object.assign(MODEL_MANIFEST.tools, partial.tools);
  if (partial.camp) Object.assign(MODEL_MANIFEST.camp, partial.camp);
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
          node.material = node.material.map((m) => m.clone());
        } else if (node.material) {
          node.material = node.material.clone();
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
      <GlbErrorBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <GlbModelInstance url={resolvedUrl} />
        </Suspense>
      </GlbErrorBoundary>
    </group>
  );
}
