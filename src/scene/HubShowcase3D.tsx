/**
 * M19+ — HubShowcase3D.tsx
 * Museum-Grade Full-Screen 3D Relic Sanctuary for GeoVault's AAA 4-Corner Main Lobby.
 * - Proportional sculptural scale so the full Relic, Overhead Ceiling Chandelier Lamp,
 *   Multi-Tier Carved Architectural Altar, and Cast Shadows sit cleanly in center frame
 * - Overhead Carved Cast-Bronze Ceiling Sanctuary Lamp pouring a fluted GLSL volumetric
 *   light shaft directly onto the Hero Artifact & engraved Sunburst Altar plate
 * - Real PCF cast shadows (`directionalLight castShadow`) + `<ContactShadows>` grounding
 *   the levitating Blender `.glb` artifact onto the procedural 512×512 bronze mandala inlay
 * - Strict `AGENTS.md` compliance: 0 `<pointLight>`, 0 extra `<spotLight>`, full `.dispose()`
 *   of every manual geometry, material, and procedural CanvasTexture on unmount.
 */

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { useSettingsStore } from '../store/settingsStore';
import type { ChapterId } from '../types/game';
import { ChapterHeroModel } from './ChapterHeroModels';

interface HubShowcase3DProps {
  chapterId: ChapterId;
}

const CHAPTER_LIGHT_PALETTE: Record<
  ChapterId,
  {
    keyHex: string;
    rimHex: string;
    ringHex: string;
    beamHex: string;
    emberHex: string;
    lampCoreHex: string;
  }
> = {
  dong_son: {
    keyHex: '#FFF3D6',
    rimHex: '#2DD4BF',
    ringHex: '#E5B567',
    beamHex: '#F3C76B',
    emberHex: '#FCD34D',
    lampCoreHex: '#FFF8DF',
  },
  cham_pa: {
    keyHex: '#FFE7C8',
    rimHex: '#F97316',
    ringHex: '#F4A261',
    beamHex: '#F8A952',
    emberHex: '#FDBA74',
    lampCoreHex: '#FFF3DC',
  },
  imperial_citadel: {
    keyHex: '#F4F8FF',
    rimHex: '#5EEAD4',
    ringHex: '#D4A359',
    beamHex: '#7DEFD9',
    emberHex: '#99F6E4',
    lampCoreHex: '#F0FDFA',
  },
};

/**
 * Generates an ultra-detailed 512x512 procedural engraved Bronze & Obsidian Sunburst Mandala
 * texture set (albedo + bump + roughness) for the top shadow-receiving altar plate.
 */
function createAltarMedallionTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;

  // 1. Albedo Canvas
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  // 2. Bump Canvas (bright = raised bronze inlay, dark = recessed obsidian stone)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  // 3. Roughness Canvas (dark = mirror bronze/obsidian, bright = matte etched stone)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  if (ctx && bctx && rctx) {
    // Base obsidian stone surface with subtle radial sheen
    const bgGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 256);
    bgGrad.addColorStop(0, '#272017');
    bgGrad.addColorStop(0.55, '#17120D');
    bgGrad.addColorStop(1, '#0F0C09');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    bctx.fillStyle = '#383838';
    bctx.fillRect(0, 0, size, size);

    rctx.fillStyle = '#686868';
    rctx.fillRect(0, 0, size, size);

    // Subtle stone grain speckles
    for (let i = 0; i < 900; i++) {
      const x = ((i * 197) % size);
      const y = ((i * 353) % size);
      const alpha = 0.03 + ((i * 17) % 10) * 0.004;
      ctx.fillStyle = i % 2 === 0 ? `rgba(212,163,89,${alpha})` : `rgba(0,0,0,${alpha * 2})`;
      ctx.fillRect(x, y, 2, 2);
    }

    const drawRing = (r: number, width: number, color: string, bumpHex: string, roughHex: string) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();

      bctx.beginPath();
      bctx.arc(cx, cy, r, 0, Math.PI * 2);
      bctx.strokeStyle = bumpHex;
      bctx.lineWidth = width;
      bctx.stroke();

      rctx.beginPath();
      rctx.arc(cx, cy, r, 0, Math.PI * 2);
      rctx.strokeStyle = roughHex;
      rctx.lineWidth = width;
      rctx.stroke();
    };

    // Concentric bronze heritage rings
    drawRing(242, 7, '#B9873E', '#DFDFDF', '#2E2E2E');
    drawRing(226, 2.5, '#7A592A', '#9A9A9A', '#444444');
    drawRing(194, 4, '#C59347', '#D6D6D6', '#323232');
    drawRing(148, 3, '#9E7336', '#B8B8B8', '#3B3B3B');
    drawRing(104, 3.5, '#D4A359', '#E0E0E0', '#2B2B2B');
    drawRing(52, 2.5, '#C28F44', '#CFCFCF', '#303030');

    // Sawtooth geometric Đông Sơn band (r = 152..190)
    const teeth = 48;
    ctx.strokeStyle = '#9F7438';
    ctx.lineWidth = 2;
    bctx.strokeStyle = '#BBBBBB';
    bctx.lineWidth = 2;
    ctx.beginPath();
    bctx.beginPath();
    for (let i = 0; i <= teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const r = i % 2 === 0 ? 186 : 156;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) {
        ctx.moveTo(px, py);
        bctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
        bctx.lineTo(px, py);
      }
    }
    ctx.stroke();
    bctx.stroke();

    // 32 Outer braided compass ticks (r = 198..224)
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const major = i % 4 === 0;
      const r1 = major ? 198 : 204;
      const r2 = 222;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.strokeStyle = major ? '#E5B567' : '#8A6532';
      ctx.lineWidth = major ? 3.2 : 1.8;
      ctx.stroke();

      bctx.beginPath();
      bctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      bctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      bctx.strokeStyle = major ? '#ECECEC' : '#9E9E9E';
      bctx.lineWidth = major ? 3.2 : 1.8;
      bctx.stroke();
    }

    // 14-Ray Heritage Sunburst Star in the center (r = 34..100)
    const rays = 14;
    ctx.beginPath();
    bctx.beginPath();
    rctx.beginPath();
    for (let i = 0; i < rays * 2; i++) {
      const a = (i / (rays * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 96 : 44;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) {
        ctx.moveTo(px, py);
        bctx.moveTo(px, py);
        rctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
        bctx.lineTo(px, py);
        rctx.lineTo(px, py);
      }
    }
    ctx.closePath();
    bctx.closePath();
    rctx.closePath();
    ctx.fillStyle = 'rgba(185, 136, 62, 0.38)';
    ctx.fill();
    ctx.strokeStyle = '#D9AA5C';
    ctx.lineWidth = 2;
    ctx.stroke();

    bctx.fillStyle = '#9C9C9C';
    bctx.fill();
    rctx.fillStyle = '#383838';
    rctx.fill();

    // Center raised bronze sun boss
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#A87A38';
    ctx.fill();
    ctx.strokeStyle = '#F3C76B';
    ctx.lineWidth = 2;
    ctx.stroke();

    bctx.beginPath();
    bctx.arc(cx, cy, 24, 0, Math.PI * 2);
    bctx.fillStyle = '#E5E5E5';
    bctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  return { map, bumpMap, roughnessMap };
}

/**
 * Translucent GLSL additive volumetric light shaft descending directly from the
 * Overhead Ceiling Sanctuary Lamp onto the Relic and engraved Bronze Altar.
 */
function VolumetricSanctuaryBeam({ colorHex }: { colorHex: string }) {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);

  const { geometry, material } = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.155, 0.9, 2.08, 40, 1, true);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          // Smooth volumetric cylindrical falloff
          float edge = pow(abs(dot(N, V)), 1.55);
          // Brightest near the ceiling lamp lens (vUv.y ~ 1), softly dispersing toward the altar (vUv.y ~ 0)
          float vertical = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          // Subtle temple dust shaft fluting
          float flutes = 0.82 + 0.18 * sin(vUv.x * 37.699 + uTime * 0.45);
          float alpha = edge * vertical * flutes * 0.22;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => {
    material.uniforms.uColor.value.set(colorHex);
  }, [colorHex, material]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh
      position={[0, 0.3, 0]}
      geometry={geometry}
      material={material}
      ref={(mesh) => {
        matRef.current = mesh ? (mesh.material as THREE.ShaderMaterial) : null;
      }}
    />
  );
}

/**
 * Compact, Ornate Carved Cast-Bronze Overhead Ceiling Sanctuary Lamp (Fixed at Top-Center)
 * suspended above the Artifact, emitting the glowing diffuser light & volumetric cone.
 */
function CeilingSanctuaryLamp({
  beamHex,
  ringHex,
  lampCoreHex,
}: {
  beamHex: string;
  ringHex: string;
  lampCoreHex: string;
}) {
  const ribs = useMemo(
    () => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2),
    [],
  );

  return (
    <group position={[0, 1.38, 0]} scale={0.64}>
      {/* Upper ceiling suspension stem extending cleanly out of top frame */}
      <mesh position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.024, 0.034, 1.12, 12]} />
        <meshStandardMaterial color="#2A2118" metalness={0.86} roughness={0.34} />
      </mesh>
      {/* Decorative suspension collar rings */}
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.075, 0.105, 0.055, 16]} />
        <meshStandardMaterial color={ringHex} metalness={0.88} roughness={0.28} />
      </mesh>

      {/* Main stepped octagonal cast-bronze lamp hood */}
      <mesh position={[0, 0.075, 0]}>
        <cylinderGeometry args={[0.15, 0.32, 0.15, 8]} />
        <meshStandardMaterial color="#1C150F" metalness={0.78} roughness={0.36} />
      </mesh>

      {/* Lower carved bronze bezel rim */}
      <mesh position={[0, -0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.3, 0.021, 12, 32]} />
        <meshStandardMaterial
          color={ringHex}
          emissive={ringHex}
          emissiveIntensity={0.38}
          metalness={0.9}
          roughness={0.22}
        />
      </mesh>

      {/* 8 Radial sculptural bronze crest fins & corner studs around hood */}
      {ribs.map((ang, idx) => (
        <group key={idx} rotation={[0, ang, 0]}>
          <mesh position={[0.235, 0.075, 0]} rotation={[0, 0, 0.42]}>
            <boxGeometry args={[0.02, 0.165, 0.022]} />
            <meshStandardMaterial color={ringHex} metalness={0.88} roughness={0.26} />
          </mesh>
          <mesh position={[0.32, -0.01, 0]}>
            <octahedronGeometry args={[0.02, 0]} />
            <meshStandardMaterial
              color="#FDE68A"
              emissive={beamHex}
              emissiveIntensity={0.78}
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* Glowing alabaster/gold ceiling diffuser dome */}
      <mesh position={[0, -0.022, 0]} rotation={[Math.PI, 0, 0]}>
        <sphereGeometry args={[0.24, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.44]} />
        <meshStandardMaterial
          color={lampCoreHex}
          emissive={beamHex}
          emissiveIntensity={2.6}
          roughness={0.18}
          metalness={0.05}
        />
      </mesh>

      {/* Inner concentrated aperture glow disc */}
      <mesh position={[0, -0.032, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.185, 32]} />
        <meshBasicMaterial color={lampCoreHex} transparent opacity={0.92} />
      </mesh>
    </group>
  );
}

/**
 * Multi-tier Museum Architectural Sanctuary Altar:
 * - Procedural 512x512 engraved Bronze Sunburst Mandala top plate (receives crisp cast shadow!)
 * - 12 Fluted Bronze Colonnade Pilasters with brass capitals & plinth rings
 * - Glowing recessed jade/amber rune channel
 * - Stepped 8-sided Carved Basalt Plinth with 8 bronze corner clasps & 16 rivet studs
 */
function SanctuaryAltar({
  ringHex,
  rimHex,
}: {
  ringHex: string;
  rimHex: string;
}) {
  const medallionTextures = useMemo(() => createAltarMedallionTextures(), []);

  useEffect(() => {
    return () => {
      medallionTextures.map.dispose();
      medallionTextures.bumpMap.dispose();
      medallionTextures.roughnessMap.dispose();
    };
  }, [medallionTextures]);

  const pillars = useMemo(
    () => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2),
    [],
  );
  const corners = useMemo(
    () => Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2 + Math.PI / 8),
    [],
  );
  const rivets = useMemo(
    () => Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2),
    [],
  );

  return (
    <group position={[0, -0.52, 0]}>
      {/* === TIER 1: Top Altar Deck + Engraved Sunburst Mandala Plate === */}
      {/* Engraved Mandala shadow-receiving disc */}
      <mesh position={[0, 0.082, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.56, 64]} />
        <meshStandardMaterial
          map={medallionTextures.map}
          bumpMap={medallionTextures.bumpMap}
          bumpScale={0.018}
          roughnessMap={medallionTextures.roughnessMap}
          roughness={0.55}
          metalness={0.62}
        />
      </mesh>

      {/* Beveled dark obsidian top cornice */}
      <mesh position={[0, 0.036, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.585, 0.635, 0.09, 48]} />
        <meshStandardMaterial color="#15110D" roughness={0.34} metalness={0.48} />
      </mesh>

      {/* Precision double-grooved cast-bronze bezel collar */}
      <mesh position={[0, 0.082, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <torusGeometry args={[0.574, 0.015, 14, 64]} />
        <meshStandardMaterial
          color={ringHex}
          emissive={ringHex}
          emissiveIntensity={0.42}
          metalness={0.9}
          roughness={0.22}
        />
      </mesh>

      {/* 16 Embossed Bronze Rivets around the beveled cornice */}
      {rivets.map((ang, i) => (
        <mesh
          key={`riv-${i}`}
          position={[Math.cos(ang) * 0.618, 0.032, Math.sin(ang) * 0.618]}
          castShadow
        >
          <sphereGeometry args={[0.013, 10, 10]} />
          <meshStandardMaterial color={ringHex} metalness={0.92} roughness={0.22} />
        </mesh>
      ))}

      {/* === TIER 2: Fluted Bronze Colonnade Waist === */}
      {/* Recessed dark carved obsidian waist core */}
      <mesh position={[0, -0.095, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.51, 0.56, 0.175, 32]} />
        <meshStandardMaterial color="#100D0A" roughness={0.62} metalness={0.26} />
      </mesh>

      {/* Glowing recessed rune energy ring nestled behind the 12 bronze pilasters */}
      <mesh position={[0, -0.095, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.542, 0.012, 12, 64]} />
        <meshStandardMaterial
          color={rimHex}
          emissive={rimHex}
          emissiveIntensity={1.15}
          metalness={0.5}
          roughness={0.22}
        />
      </mesh>

      {/* 12 Miniature Architectural Bronze Pilasters with top & bottom capitals */}
      {pillars.map((ang, i) => {
        const px = Math.cos(ang) * 0.575;
        const pz = Math.sin(ang) * 0.575;
        return (
          <group key={`pil-${i}`} position={[px, -0.095, pz]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.02, 0.023, 0.165, 10]} />
              <meshStandardMaterial color="#7C5C2E" metalness={0.86} roughness={0.32} />
            </mesh>
            <mesh position={[0, 0.076, 0]}>
              <cylinderGeometry args={[0.032, 0.024, 0.022, 8]} />
              <meshStandardMaterial color={ringHex} metalness={0.9} roughness={0.24} />
            </mesh>
            <mesh position={[0, -0.076, 0]}>
              <cylinderGeometry args={[0.024, 0.034, 0.022, 8]} />
              <meshStandardMaterial color={ringHex} metalness={0.9} roughness={0.24} />
            </mesh>
          </group>
        );
      })}

      {/* === TIER 3: Monumental Octagonal Stepped Basalt Base === */}
      {/* Mid octagonal ledge */}
      <mesh position={[0, -0.215, 0]} rotation={[0, Math.PI / 8, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.69, 0.76, 0.075, 8]} />
        <meshStandardMaterial color="#18130E" roughness={0.48} metalness={0.36} />
      </mesh>
      {/* Lower broad octagonal plinth */}
      <mesh position={[0, -0.295, 0]} rotation={[0, Math.PI / 8, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.79, 0.89, 0.095, 8]} />
        <meshStandardMaterial color="#110E0B" roughness={0.62} metalness={0.24} />
      </mesh>

      {/* Lower glowing jade/amber perimeter trim */}
      <mesh position={[0, -0.178, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]}>
        <torusGeometry args={[0.68, 0.0085, 10, 8]} />
        <meshStandardMaterial
          color={ringHex}
          emissive={ringHex}
          emissiveIntensity={0.58}
          metalness={0.88}
          roughness={0.24}
        />
      </mesh>

      {/* 8 Carved Cast-Bronze Corner Clasps & Finials on the Octagonal Base */}
      {corners.map((ang, i) => {
        const cx = Math.cos(ang) * 0.775;
        const cz = Math.sin(ang) * 0.775;
        return (
          <group key={`cor-${i}`} position={[cx, -0.23, cz]} rotation={[0, -ang, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.085, 0.11, 0.044]} />
              <meshStandardMaterial color="#3A2B18" metalness={0.82} roughness={0.34} />
            </mesh>
            <mesh position={[0.025, 0.068, 0]} castShadow>
              <octahedronGeometry args={[0.024, 0]} />
              <meshStandardMaterial
                color={ringHex}
                emissive={ringHex}
                emissiveIntensity={0.45}
                metalness={0.92}
                roughness={0.2}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** 24 Instanced Engraved Degree Tick Marks along the Outer Astrolabe Ring (1 draw call) */
function AstrolabeDegreeTicks({ radius, colorHex }: { radius: number; colorHex: string }) {
  const COUNT = 24;
  const instRef = useRef<THREE.InstancedMesh | null>(null);

  const { geometry, material } = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.024, 0.004, 0.006);
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.18,
      metalness: 0.85,
      roughness: 0.3,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    });
    return { geometry: geo, material: mat };
  }, []);

  useEffect(() => {
    material.color.set(colorHex);
    material.emissive.set(colorHex);
  }, [colorHex, material]);

  useEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < COUNT; i++) {
      const ang = (i / COUNT) * Math.PI * 2;
      const major = i % 6 === 0;
      dummy.position.set(Math.cos(ang) * radius, Math.sin(ang) * radius, 0);
      dummy.rotation.set(0, 0, ang);
      dummy.scale.set(major ? 1.5 : 0.85, major ? 1.25 : 0.9, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [radius]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return <instancedMesh ref={instRef} args={[geometry, material, COUNT]} />;
}

/** 32 Instanced 3D golden embers drifting softly upward inside the overhead light shaft */
function SanctuaryEmbers3D({ colorHex }: { colorHex: string }) {
  const COUNT = 32;
  const instRef = useRef<THREE.InstancedMesh | null>(null);

  const { geometry, material, seeds, dummy } = useMemo(() => {
    const geo = new THREE.OctahedronGeometry(0.013, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.74,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const list = Array.from({ length: COUNT }, (_, i) => {
      const a = (i / COUNT) * Math.PI * 2 + (i % 5) * 0.37;
      return {
        angle: a,
        radius: 0.24 + ((i * 73) % 100) / 145,
        speed: 0.14 + ((i * 31) % 100) / 380,
        riseSpeed: 0.1 + ((i * 47) % 100) / 440,
        yOffset: ((i * 19) % 100) / 100,
        scale: 0.5 + ((i * 29) % 100) / 130,
      };
    });
    return { geometry: geo, material: mat, seeds: list, dummy: new THREE.Object3D() };
  }, []);

  useEffect(() => {
    material.color.set(colorHex);
  }, [colorHex, material]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state) => {
    const mesh = instRef.current;
    if (!mesh) return;
    const t = state.clock.getElapsedTime();
    for (let i = 0; i < COUNT; i++) {
      const s = seeds[i];
      const life = (s.yOffset + t * s.riseSpeed) % 1;
      const y = -0.42 + life * 1.68;
      const theta = s.angle + t * s.speed;
      const r = s.radius * (1 - life * 0.32);
      const fade = Math.sin(life * Math.PI);
      dummy.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
      dummy.rotation.set(t * 0.8 + i, t * 1.1 + i, 0);
      dummy.scale.setScalar(s.scale * fade);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={instRef} args={[geometry, material, COUNT]} />;
}

interface TurntableState {
  dragging: boolean;
  targetYaw: number;
  currentYaw: number;
  yawVelocity: number;
  targetPitch: number;
  currentPitch: number;
  pitchHoldTimer: number;
}

/** Complete Sanctuary Rig: Fixed Overhead Lamp + Interactive 360° Turntable Chapter Masterpiece + Rotating Detailed Altar */
function RelicSanctuaryRig({
  chapterId,
  turntableRef,
}: HubShowcase3DProps & { turntableRef: React.MutableRefObject<TurntableState> }) {
  const palette = CHAPTER_LIGHT_PALETTE[chapterId];
  const relicWrapRef = useRef<THREE.Group | null>(null);
  const altarWrapRef = useRef<THREE.Group | null>(null);
  const outerRingRef = useRef<THREE.Group | null>(null);
  const innerRingRef = useRef<THREE.Group | null>(null);
  const thirdRingRef = useRef<THREE.Group | null>(null);
  const swapProgressRef = useRef(0);

  // Trigger silky materialization flourish whenever active Chapter Masterpiece changes
  useEffect(() => {
    swapProgressRef.current = 0;
    turntableRef.current.targetPitch = 0;
    turntableRef.current.pitchHoldTimer = 0;
    turntableRef.current.yawVelocity = 0;
  }, [chapterId, turntableRef]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    if (swapProgressRef.current < 1) {
      swapProgressRef.current = Math.min(1, swapProgressRef.current + dt * 3.1);
    }
    const p = 1 - Math.pow(1 - swapProgressRef.current, 3);

    const tt = turntableRef.current;
    if (!tt.dragging) {
      // Carry flick inertia after fast swipes, then settle into gentle museum idle spin
      tt.targetYaw += tt.yawVelocity * dt + dt * (0.36 + (1 - p) * 2.1);
      tt.yawVelocity *= Math.exp(-dt * 4.2);

      // Hold the user's top/bottom inspection angle briefly before smoothly relaxing upright
      if (tt.pitchHoldTimer > 0) {
        tt.pitchHoldTimer = Math.max(0, tt.pitchHoldTimer - dt);
      } else {
        tt.targetPitch *= Math.exp(-dt * 1.8);
      }
    }
    const lerpAlpha = 1 - Math.exp(-dt * 14);
    tt.currentYaw += (tt.targetYaw - tt.currentYaw) * lerpAlpha;
    tt.currentPitch += (tt.targetPitch - tt.currentPitch) * lerpAlpha;

    if (relicWrapRef.current) {
      const hoverY = Math.sin(t * 1.45) * 0.026;
      const scaleVal = 1.7 * (0.82 + 0.18 * p);
      // Extra gentle lift when tilted steeply so top/bottom inspection never clips the altar
      const tiltLift = Math.abs(Math.sin(tt.currentPitch)) * 0.12;
      // Pivot at the artifact's geometric center (+0.26 * scale) so ±88° top/bottom tilt stays dead-center
      relicWrapRef.current.position.y = -0.25 + 0.26 * scaleVal + hoverY + tiltLift + (1 - p) * -0.1;
      relicWrapRef.current.scale.setScalar(scaleVal);
      relicWrapRef.current.rotation.order = 'XYZ';
      relicWrapRef.current.rotation.x = tt.currentPitch;
      relicWrapRef.current.rotation.y = tt.currentYaw;
    }

    if (altarWrapRef.current) {
      altarWrapRef.current.rotation.y = tt.currentYaw;
    }

    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = t * 0.16;
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z = -t * 0.24;
    }
    if (thirdRingRef.current) {
      thirdRingRef.current.rotation.z = t * 0.1;
    }
  });

  return (
    <group position={[0, 0.02, 0]}>
      {/* Fixed Overhead Compact Carved Cast-Bronze Sanctuary Ceiling Lamp */}
      <CeilingSanctuaryLamp
        beamHex={palette.beamHex}
        ringHex={palette.ringHex}
        lampCoreHex={palette.lampCoreHex}
      />

      {/* Lowered Sanctuary Stage: Hero Artifact + Hairline Aura Rings + Rotating Altar + Shadows */}
      <group position={[0, -0.14, 0]}>
        {/* Bespoke Ultra-Detailed Chapter Hero 3D Masterpiece — pivoted at geometric center */}
        <group ref={relicWrapRef} position={[0, 0.192, 0]}>
          <group position={[0, -0.26, 0]}>
            <Suspense fallback={null}>
              <ChapterHeroModel key={chapterId} chapterId={chapterId} />
            </Suspense>
          </group>
        </group>

        {/* Ring 1: Hairline Translucent Outer Brass Astrolabe Ring */}
        <group position={[0, 0.16, 0]} rotation={[Math.PI * 0.42, 0.16, 0.13]}>
          <group ref={outerRingRef}>
            <mesh>
              <torusGeometry args={[0.88, 0.0036, 10, 84]} />
              <meshStandardMaterial
                color={palette.ringHex}
                emissive={palette.ringHex}
                emissiveIntensity={0.18}
                metalness={0.86}
                roughness={0.3}
                transparent
                opacity={0.16}
                depthWrite={false}
              />
            </mesh>
            <AstrolabeDegreeTicks radius={0.88} colorHex={palette.ringHex} />
            {[0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].map((ang, i) => (
              <mesh key={i} position={[Math.cos(ang) * 0.88, Math.sin(ang) * 0.88, 0]}>
                <octahedronGeometry args={[0.015, 0]} />
                <meshStandardMaterial
                  color="#FDE68A"
                  emissive={palette.ringHex}
                  emissiveIntensity={0.45}
                  metalness={0.9}
                  roughness={0.24}
                  transparent
                  opacity={0.22}
                  depthWrite={false}
                />
              </mesh>
            ))}
          </group>
        </group>

        {/* Ring 2: Hairline Counter-Rotating Jade / Amber Astrolabe Ring */}
        <group position={[0, 0.16, 0]} rotation={[Math.PI * 0.58, -0.2, -0.15]}>
          <group ref={innerRingRef}>
            <mesh>
              <torusGeometry args={[0.72, 0.0028, 10, 72]} />
              <meshStandardMaterial
                color={palette.rimHex}
                emissive={palette.rimHex}
                emissiveIntensity={0.22}
                metalness={0.8}
                roughness={0.32}
                transparent
                opacity={0.13}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>

        {/* Ring 3: Whisper-Faint Hairline Wide Ethereal Aura Ring */}
        <group position={[0, 0.16, 0]} rotation={[Math.PI * 0.49, 0.06, -0.24]}>
          <group ref={thirdRingRef}>
            <mesh>
              <torusGeometry args={[0.98, 0.0022, 10, 84]} />
              <meshStandardMaterial
                color={palette.beamHex}
                emissive={palette.beamHex}
                emissiveIntensity={0.16}
                metalness={0.75}
                roughness={0.36}
                transparent
                opacity={0.09}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>

        {/* Soft Contact Shadows right on top of the engraved Sunburst Altar plate */}
        <ContactShadows
          position={[0, -0.435, 0]}
          opacity={0.78}
          scale={1.85}
          blur={1.8}
          far={1.35}
          resolution={256}
          color="#050302"
        />

        {/* Ultra-Detailed Multi-Tier Carved Architectural Sanctuary Altar (rotates in sync with Relic) */}
        <group ref={altarWrapRef}>
          <SanctuaryAltar ringHex={palette.ringHex} rimHex={palette.rimHex} />
        </group>

        {/* Grounding Shadow Pool beneath the Octagonal Basalt Base */}
        <ContactShadows
          position={[0, -0.865, 0]}
          opacity={0.65}
          scale={2.8}
          blur={2.4}
          far={1.2}
          resolution={128}
          color="#040201"
        />
      </group>

      {/* Fluted Volumetric Overhead Light Shaft descending from the Ceiling Lamp */}
      <VolumetricSanctuaryBeam colorHex={palette.beamHex} />

      {/* 32 Instanced Rising 3D Embers */}
      <SanctuaryEmbers3D colorHex={palette.emberHex} />
    </group>
  );
}

/** Keeps the Sanctuary camera locked cleanly at the focal center so the Ceiling Lamp & Altar never drift */
function FixedSanctuaryCamera() {
  useFrame(({ camera }) => {
    camera.lookAt(0, 0.14, 0);
  });
  return null;
}

export function HubShowcase3D({ chapterId }: HubShowcase3DProps) {
  const renderScale = useSettingsStore((s) => s.renderScale);
  const palette = CHAPTER_LIGHT_PALETTE[chapterId];
  const dpr = Math.min(1.65, Math.max(1, renderScale));

  const [isDragging, setIsDragging] = useState(false);
  const lastPointerRef = useRef<{ x: number; y: number; t: number; id: number } | null>(null);
  const turntableRef = useRef<TurntableState>({
    dragging: false,
    targetYaw: 0,
    currentYaw: 0,
    yawVelocity: 0,
    targetPitch: 0,
    currentPitch: 0,
    pitchHoldTimer: 0,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPointerRef.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    turntableRef.current.dragging = true;
    turntableRef.current.yawVelocity = 0;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lastPointerRef.current;
    if (!prev || prev.id !== e.pointerId || !turntableRef.current.dragging) return;
    const now = performance.now();
    const dtSec = Math.max(0.008, (now - prev.t) / 1000);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    lastPointerRef.current = { x: e.clientX, y: e.clientY, t: now, id: e.pointerId };

    // Strong, tactile 360° spin & full ±88° top/bottom face inspection
    const dYaw = dx * 0.0185;
    turntableRef.current.targetYaw += dYaw;
    turntableRef.current.yawVelocity = Math.max(-12, Math.min(12, dYaw / dtSec));
    turntableRef.current.targetPitch = Math.max(
      -Math.PI * 0.49,
      Math.min(Math.PI * 0.49, turntableRef.current.targetPitch + dy * 0.0155),
    );
    turntableRef.current.pitchHoldTimer = 2.4;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lastPointerRef.current;
    if (!prev || prev.id !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    lastPointerRef.current = null;
    turntableRef.current.dragging = false;
    setIsDragging(false);
  };

  const handleDoubleClick = () => {
    turntableRef.current.targetPitch = 0;
    turntableRef.current.pitchHoldTimer = 0;
    turntableRef.current.yawVelocity = 0;
  };

  return (
    <div
      className={`absolute inset-0 z-[5] touch-none select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onDoubleClick={handleDoubleClick}
    >
      <Canvas
        shadows="percentage"
        dpr={dpr}
        camera={{ position: [0, 0.72, 4.65], fov: 33, near: 0.1, far: 30 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.24,
        }}
        style={{ background: 'transparent' }}
      >
        <FixedSanctuaryCamera />

        {/* Studio + Overhead Lamp Reflection Lightformers for gleaming museum bronze/gold */}
        <Environment resolution={128} frames={1}>
          <Lightformer
            form="circle"
            intensity={3.4}
            color={palette.lampCoreHex}
            position={[0, 4.2, 0.2]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={3.6}
          />
          <Lightformer
            form="ring"
            intensity={2.2}
            color="#FEF3C7"
            position={[0, 5.2, 1.4]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={6.2}
          />
          <Lightformer
            form="rect"
            intensity={1.9}
            color={palette.keyHex}
            position={[4.2, 2.2, 3.0]}
            rotation={[0, -Math.PI / 3, 0]}
            scale={[5, 3, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.65}
            color={palette.rimHex}
            position={[-4.2, 1.6, -2.5]}
            rotation={[0, Math.PI / 2.2, 0]}
            scale={[5, 3, 1]}
          />
        </Environment>

        {/* Strict AGENTS.md Lighting Budget: 0 PointLights, 0 extra SpotLights.
            Primary Overhead Ceiling Key Light casts crisp PCF shadows onto the engraved Sunburst Altar. */}
        <hemisphereLight args={['#FFFDF5', '#1A140E', 1.1]} />
        <ambientLight intensity={0.42} color="#FEF3C7" />
        <directionalLight
          castShadow
          position={[0.55, 4.8, 1.35]}
          intensity={3.25}
          color={palette.keyHex}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={1.0}
          shadow-camera-far={10.0}
          shadow-camera-left={-1.65}
          shadow-camera-right={1.65}
          shadow-camera-top={1.65}
          shadow-camera-bottom={-1.65}
          shadow-bias={-0.0004}
          shadow-normalBias={0.024}
          shadow-radius={3.2}
        />
        <directionalLight position={[-0.4, 4.4, 0.5]} intensity={1.75} color={palette.beamHex} />
        <directionalLight position={[-3.2, 2.1, -2.6]} intensity={1.45} color={palette.rimHex} />

        <RelicSanctuaryRig chapterId={chapterId} turntableRef={turntableRef} />
      </Canvas>
    </div>
  );
}

export default HubShowcase3D;
