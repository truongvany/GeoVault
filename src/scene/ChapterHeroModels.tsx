/**
 * M19+ — ChapterHeroModels.tsx
 * 3 Dedicated, Ultra-Detailed Museum-Grade 3D Masterpieces for GeoVault's 3 Chapters in `Sảnh 3D`:
 *   1. Chương I (`dong_son`): Trống Đồng Ngọc Lũ (Heger I + 1024² tympanum + 3D 14-ray sun + frogs + solid underside)
 *   2. Chương II (`cham_pa`): Vương Miện Vàng Chăm Pa (24K hammered repoussé gold + 12 flame petals + rubies/emeralds + velvet brocade base)
 *   3. Chương III (`imperial_citadel`): Ấn Vàng Hoàng Đế Chi Bảo (2-tier beveled 24K plinth + coiling 5-clawed dragon + carved "皇帝之寶" underside)
 *
 * Normalized cleanly within `[-0.28..0.28]` X/Z and `[0..0.56]` Y with origin at `(0,0,0)`.
 * Every manual BufferGeometry & CanvasTexture is properly `.dispose()`d on unmount.
 */

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { ChapterId } from '../types/game';
import {
  getDongSonDrumBodyBumpTexture,
  getDongSonDrumBodyTexture,
  getDongSonDrumBumpTexture,
  getDongSonDrumTopTexture,
} from './artifactTextures';

// ---------------------------------------------------------------------------
// Procedural Ultra-HD PBR Texture Builders (with clean disposal per component)
// ---------------------------------------------------------------------------

/** 1024x512 Chăm Pa 24K hammered gold repoussé granulation & lotus-scroll relief */
function createChampaGoldReliefTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const ctx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bctx = bCanvas.getContext('2d');

  if (ctx && bctx) {
    // Rich warm 24K antique gold base
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#E7B94E');
    grad.addColorStop(0.5, '#D49E32');
    grad.addColorStop(1, '#A6721B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    bctx.fillStyle = '#505050';
    bctx.fillRect(0, 0, w, h);

    // Hammered fine gold micro-dimples
    for (let i = 0; i < 1600; i++) {
      const x = (i * 239) % w;
      const y = (i * 157) % h;
      const r = 1.5 + (i % 4);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,196,0.08)' : 'rgba(92,54,8,0.08)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = i % 2 === 0 ? '#666666' : '#404040';
      bctx.beginPath();
      bctx.arc(x, y, r, 0, Math.PI * 2);
      bctx.fill();
    }

    // Horizontal beaded granulation borders
    const beadRows = [44, 108, 220, 340, 444, 476];
    for (const y of beadRows) {
      for (let x = 8; x < w; x += 16) {
        ctx.fillStyle = '#FCE28B';
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#734B10';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        bctx.fillStyle = '#EAEAEA';
        bctx.beginPath();
        bctx.arc(x, y, 4.4, 0, Math.PI * 2);
        bctx.fill();
      }
    }

    // Chăm Pa lotus scroll vine arches along main diadem band
    const arches = 16;
    const step = w / arches;
    for (let i = 0; i < arches; i++) {
      const cx = i * step + step * 0.5;
      // Outer flame-lotus arch
      ctx.strokeStyle = '#FFF0A8';
      ctx.lineWidth = 4;
      bctx.strokeStyle = '#EFEFEF';
      bctx.lineWidth = 5;

      for (const c of [ctx, bctx]) {
        c.beginPath();
        c.moveTo(cx - step * 0.42, 326);
        c.quadraticCurveTo(cx - step * 0.32, 240, cx, 232);
        c.quadraticCurveTo(cx + step * 0.32, 240, cx + step * 0.42, 326);
        c.stroke();

        // Inner lotus bud medallion
        c.beginPath();
        c.arc(cx, 286, 13, 0, Math.PI * 2);
        c.stroke();
      }

      // Upper scrolled garland
      ctx.strokeStyle = '#F7D26A';
      ctx.lineWidth = 3;
      bctx.strokeStyle = '#DCDCDC';
      bctx.lineWidth = 3.5;
      for (const c of [ctx, bctx]) {
        c.beginPath();
        c.moveTo(cx - step * 0.45, 198);
        c.bezierCurveTo(cx - step * 0.2, 125, cx + step * 0.2, 125, cx + step * 0.45, 198);
        c.stroke();
      }
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/** 512x512 Royal Crimson Velvet & Gold Brocade cushion texture for Chăm Pa Crown base */
function createCrimsonBrocadeTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 270);
    grad.addColorStop(0, '#5A1318');
    grad.addColorStop(0.65, '#3E0B10');
    grad.addColorStop(1, '#260609');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle woven gold lotus diamond brocade
    ctx.strokeStyle = 'rgba(218, 165, 68, 0.28)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < size; y += 32) {
      for (let x = 0; x < size; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 4);
        ctx.lineTo(x + 28, y + 16);
        ctx.lineTo(x + 16, y + 28);
        ctx.lineTo(x + 4, y + 16);
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** 1024x1024 Authentic Carved Imperial Gold Seal Underside ("皇帝之寶" in archaic seal relief) */
function createImperialSealUndersideTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bctx = bCanvas.getContext('2d');

  if (ctx && bctx) {
    // Deep recessed cinnabar-bronze patina inside the carved grooves
    ctx.fillStyle = '#5D1E14';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#242424';
    bctx.fillRect(0, 0, size, size);

    // Outer solid polished 24K gold seal border
    const drawFrame = (c: CanvasRenderingContext2D, col: string) => {
      c.strokeStyle = col;
      c.lineWidth = 54;
      c.strokeRect(56, 56, size - 112, size - 112);
      c.lineWidth = 14;
      c.strokeRect(114, 114, size - 228, size - 228);

      // Center vertical & horizontal dividing hairline channels
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(size / 2, 128);
      c.lineTo(size / 2, size - 128);
      c.stroke();
    };
    drawFrame(ctx, '#F0C454');
    drawFrame(bctx, '#F4F4F4');

    // Four raised archaic seal characters: 皇 (top-right), 帝 (bottom-right), 之 (top-left), 寶 (bottom-left)
    const drawSealChars = (c: CanvasRenderingContext2D, col: string) => {
      c.fillStyle = col;
      c.strokeStyle = col;
      c.lineWidth = 10;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 260px "Noto Serif", "Times New Roman", serif';
      const cells: Array<[string, number, number]> = [
        ['皇', size * 0.71, size * 0.32],
        ['帝', size * 0.71, size * 0.68],
        ['之', size * 0.29, size * 0.32],
        ['寶', size * 0.29, size * 0.68],
      ];
      for (const [ch, x, y] of cells) {
        c.fillText(ch, x, y);
        c.strokeText(ch, x, y);
      }
    };
    drawSealChars(ctx, '#F7D26C');
    drawSealChars(bctx, '#FAFAFA');

    // Subtle antique vermilion seal-paste sheen & gold micro-scratches
    for (let i = 0; i < 700; i++) {
      const x = (i * 317) % size;
      const y = (i * 193) % size;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,235,170,0.08)' : 'rgba(130,22,12,0.09)';
      ctx.fillRect(x, y, 6, 2);
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/** 512x512 Imperial Dragon Scale & Cloud-Meander 24K Gold Bump + Albedo Map */
function createImperialGoldDragonTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bctx = bCanvas.getContext('2d');

  if (ctx && bctx) {
    ctx.fillStyle = '#E5B442';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#555555';
    bctx.fillRect(0, 0, size, size);

    // Overlapping imperial dragon scales
    const stepX = 28;
    const stepY = 20;
    for (let row = 0; row < size / stepY + 2; row++) {
      for (let col = 0; col < size / stepX + 2; col++) {
        const cx = col * stepX + (row % 2 === 0 ? 0 : stepX * 0.5);
        const cy = row * stepY;

        ctx.fillStyle = '#F2C95E';
        ctx.strokeStyle = '#996816';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI, false);
        ctx.fill();
        ctx.stroke();

        bctx.fillStyle = '#D8D8D8';
        bctx.strokeStyle = '#2A2A2A';
        bctx.lineWidth = 2.5;
        bctx.beginPath();
        bctx.arc(cx, cy, 14, 0, Math.PI, false);
        bctx.fill();
        bctx.stroke();
      }
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.5);
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1.5);
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/** 512x512 Antique Cast-Bronze Drum Underside concentric foundry texture */
function createDrumUndersideTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 10, 256, 256, 256);
    grad.addColorStop(0, '#3C2D1A');
    grad.addColorStop(0.55, '#2A1F12');
    grad.addColorStop(0.88, '#4F3B20');
    grad.addColorStop(1, '#7D5C2B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Concentric lost-wax foundry rings + subtle verdigris patina
    for (const r of [42, 86, 134, 182, 224, 244]) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.strokeStyle = r > 200 ? 'rgba(205, 158, 76, 0.55)' : 'rgba(65, 118, 96, 0.35)';
      ctx.lineWidth = r > 200 ? 6 : 3;
      ctx.stroke();
    }

    // Cast radial mold ribs inside drum cavity
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 44, 256 + Math.sin(a) * 44);
      ctx.lineTo(256 + Math.cos(a) * 222, 256 + Math.sin(a) * 222);
      ctx.strokeStyle = 'rgba(182, 134, 62, 0.25)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ===========================================================================
// 1. CHƯƠNG I: TRỐNG ĐỒNG NGỌC LŨ — ULTRA-DETAILED HERO MASTERPIECE
// ===========================================================================
function NgocLuDrumHeroModel() {
  const topTex = useMemo(() => getDongSonDrumTopTexture(), []);
  const topBumpTex = useMemo(() => getDongSonDrumBumpTexture(), []);
  const bodyTex = useMemo(() => getDongSonDrumBodyTexture(), []);
  const bodyBumpTex = useMemo(() => getDongSonDrumBodyBumpTexture(), []);
  const bottomTex = useMemo(() => createDrumUndersideTexture(), []);

  useEffect(() => {
    return () => {
      bottomTex.dispose();
    };
  }, [bottomTex]);

  // Authentic Heger I 3-part sculpted profile with deeply recessed solid bronze interior bottom
  const lathePts = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.085),
      new THREE.Vector2(0.162, 0.085),
      new THREE.Vector2(0.192, 0.012),
      new THREE.Vector2(0.198, 0.0),
      new THREE.Vector2(0.216, 0.0),
      new THREE.Vector2(0.212, 0.026),
      new THREE.Vector2(0.192, 0.078),
      new THREE.Vector2(0.168, 0.13),
      new THREE.Vector2(0.156, 0.175),
      new THREE.Vector2(0.154, 0.228),
      new THREE.Vector2(0.162, 0.278),
      new THREE.Vector2(0.186, 0.314),
      new THREE.Vector2(0.222, 0.354),
      new THREE.Vector2(0.244, 0.394),
      new THREE.Vector2(0.248, 0.422),
      new THREE.Vector2(0.242, 0.436),
      new THREE.Vector2(0.264, 0.444),
      new THREE.Vector2(0.267, 0.456),
      new THREE.Vector2(0.26, 0.462),
      new THREE.Vector2(0.0, 0.462),
    ],
    [],
  );

  const rays = useMemo(() => Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2), []);

  return (
    <group>
      {/* Main Heger I 64-segment cast-bronze drum body with engraved motifs & solid recessed underside */}
      <mesh castShadow receiveShadow>
        <latheGeometry args={[lathePts, 64]} />
        <meshStandardMaterial
          map={bodyTex}
          bumpMap={bodyBumpTex}
          bumpScale={0.028}
          color="#CE9E4B"
          metalness={0.88}
          roughness={0.31}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Engraved Antique Cast-Bronze Underside Cavity Plate (solid & detailed when tilted to view bottom!) */}
      <mesh position={[0, 0.082, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.166, 48]} />
        <meshStandardMaterial
          map={bottomTex}
          metalness={0.82}
          roughness={0.44}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Crisp 1024x1024 Ngọc Lũ Tympanum Disc (14-ray star + 18 flying Lạc birds + stilt houses) */}
      <mesh position={[0, 0.4635, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.258, 64]} />
        <meshStandardMaterial
          map={topTex}
          bumpMap={topBumpTex}
          bumpScale={0.036}
          metalness={0.86}
          roughness={0.32}
        />
      </mesh>

      {/* Sculpted 3D Raised Golden Sun Boss & 14 Dimensional Sun Rays on the Tympanum */}
      <mesh position={[0, 0.466, 0]} scale={[1, 0.34, 1]} castShadow>
        <sphereGeometry args={[0.036, 24, 12]} />
        <meshStandardMaterial color="#E9BC5B" metalness={0.92} roughness={0.22} />
      </mesh>
      {rays.map((ang, i) => (
        <mesh
          key={`ray-${i}`}
          position={[Math.cos(ang) * 0.06, 0.467, Math.sin(ang) * 0.06]}
          rotation={[0, -ang, -Math.PI / 2]}
          castShadow
        >
          <coneGeometry args={[0.008, 0.062, 4]} />
          <meshStandardMaterial color="#E2B24F" metalness={0.92} roughness={0.24} />
        </mesh>
      ))}

      {/* 5 Raised Cast-Bronze & Verdigris Relief Moulding Bands */}
      {[
        { y: 0.451, r: 0.266, tube: 0.006, col: '#D4A351' },
        { y: 0.388, r: 0.246, tube: 0.005, col: '#3B6656' },
        { y: 0.296, r: 0.178, tube: 0.0055, col: '#C89744' },
        { y: 0.155, r: 0.16, tube: 0.0055, col: '#3B6656' },
        { y: 0.014, r: 0.214, tube: 0.0055, col: '#C89744' },
      ].map((rib, idx) => (
        <mesh key={idx} position={[0, rib.y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[rib.r, rib.tube, 12, 64]} />
          <meshStandardMaterial color={rib.col} metalness={0.88} roughness={0.28} />
        </mesh>
      ))}

      {/* 4 Symmetrical Braided Double Handles (Quai Kép) */}
      {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((angle, idx) => (
        <group key={`hdl-${idx}`} rotation={[0, angle, 0]}>
          {[-0.017, 0.017].map((zOff, sIdx) => (
            <group key={sIdx} position={[0.204, 0.322, zOff]} rotation={[0, 0, -0.22]}>
              <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
                <torusGeometry args={[0.046, 0.009, 12, 24, Math.PI]} />
                <meshStandardMaterial color="#BD8D3E" metalness={0.88} roughness={0.3} />
              </mesh>
              <mesh position={[0.004, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                <torusGeometry args={[0.046, 0.0045, 8, 20, Math.PI]} />
                <meshStandardMaterial color="#355F50" metalness={0.78} roughness={0.4} />
              </mesh>
            </group>
          ))}
          {/* Cast-bronze anchor lugs */}
          <mesh position={[0.218, 0.364, 0]} castShadow>
            <boxGeometry args={[0.022, 0.02, 0.052]} />
            <meshStandardMaterial color="#A87A32" metalness={0.86} roughness={0.32} />
          </mesh>
          <mesh position={[0.194, 0.282, 0]} castShadow>
            <boxGeometry args={[0.022, 0.02, 0.052]} />
            <meshStandardMaterial color="#A87A32" metalness={0.86} roughness={0.32} />
          </mesh>
        </group>
      ))}

      {/* 4 Iconic Sculpted Đông Sơn Perimeter Bronze Frogs perched counter-clockwise on Rim */}
      {[Math.PI / 4, (Math.PI * 3) / 4, (Math.PI * 5) / 4, (Math.PI * 7) / 4].map((angle, i) => (
        <group
          key={`frog-${i}`}
          position={[Math.cos(angle) * 0.224, 0.474, Math.sin(angle) * 0.224]}
          rotation={[0, -angle, 0]}
        >
          {/* Sculpted frog torso */}
          <mesh scale={[0.9, 0.68, 1.35]} castShadow>
            <sphereGeometry args={[0.017, 14, 10]} />
            <meshStandardMaterial color="#D6A84F" metalness={0.9} roughness={0.26} />
          </mesh>
          {/* Head facing counter-clockwise */}
          <mesh position={[0, 0.007, -0.018]} scale={[0.92, 0.78, 1.0]} castShadow>
            <sphereGeometry args={[0.011, 12, 8]} />
            <meshStandardMaterial color="#DFB358" metalness={0.9} roughness={0.24} />
          </mesh>
          {/* Folded hind legs */}
          {[-0.014, 0.014].map((lx, li) => (
            <mesh key={li} position={[lx, -0.004, 0.009]} rotation={[0.25, 0, lx > 0 ? -0.35 : 0.35]}>
              <capsuleGeometry args={[0.0045, 0.014, 6, 8]} />
              <meshStandardMaterial color="#B5863A" metalness={0.86} roughness={0.32} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

// ===========================================================================
// 2. CHƯƠNG II: VƯƠNG MIỆN VÀNG CHĂM PA — ULTRA-DETAILED HERO MASTERPIECE
// ===========================================================================
function ChampaCrownHeroModel() {
  const goldRelief = useMemo(() => createChampaGoldReliefTextures(), []);
  const brocadeTex = useMemo(() => createCrimsonBrocadeTexture(), []);

  useEffect(() => {
    return () => {
      goldRelief.map.dispose();
      goldRelief.bumpMap.dispose();
      brocadeTex.dispose();
    };
  }, [goldRelief, brocadeTex]);

  // Royal velvet display cushion (solid closed bottom + flared brocade collar)
  const cushionPts = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.155, 0.0),
      new THREE.Vector2(0.185, 0.025),
      new THREE.Vector2(0.205, 0.068),
      new THREE.Vector2(0.194, 0.115),
      new THREE.Vector2(0.165, 0.13),
      new THREE.Vector2(0.0, 0.13),
    ],
    [],
  );

  // Main 24K hammered repoussé gold crown diadem & fluted 3-tier royal spire
  const spirePts = useMemo(
    () => [
      new THREE.Vector2(0.0, 0.11),
      new THREE.Vector2(0.172, 0.11),
      new THREE.Vector2(0.192, 0.125),
      new THREE.Vector2(0.196, 0.195),
      new THREE.Vector2(0.178, 0.212),
      new THREE.Vector2(0.154, 0.228),
      new THREE.Vector2(0.136, 0.278),
      new THREE.Vector2(0.114, 0.312),
      new THREE.Vector2(0.094, 0.365),
      new THREE.Vector2(0.064, 0.422),
      new THREE.Vector2(0.032, 0.478),
      new THREE.Vector2(0.012, 0.506),
      new THREE.Vector2(0.0, 0.512),
    ],
    [],
  );

  const petals = useMemo(() => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2), []);

  return (
    <group>
      {/* Royal Crimson-Gold Brocade Velvet Cushion Base (solid & luxurious from bottom too!) */}
      <mesh castShadow receiveShadow>
        <latheGeometry args={[cushionPts, 48]} />
        <meshStandardMaterial
          map={brocadeTex}
          roughness={0.74}
          metalness={0.14}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Engraved Antique Bronze Bottom Footplate on cushion underside */}
      <mesh position={[0, 0.004, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.148, 36]} />
        <meshStandardMaterial color="#8F6524" metalness={0.88} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.154, 0.008, 12, 48]} />
        <meshStandardMaterial color="#E3B34C" metalness={0.92} roughness={0.22} />
      </mesh>

      {/* Main Repoussé Hammered 24K Gold Crown Diadem & Conical Temple Spire */}
      <mesh castShadow receiveShadow>
        <latheGeometry args={[spirePts, 64]} />
        <meshStandardMaterial
          map={goldRelief.map}
          bumpMap={goldRelief.bumpMap}
          bumpScale={0.022}
          color="#F5CA5C"
          metalness={0.94}
          roughness={0.19}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 5 Chased Beaded Gold Filigree Collar Rings around Diadem & Spire Tiers */}
      {[
        { y: 0.122, r: 0.194, tube: 0.011 },
        { y: 0.204, r: 0.192, tube: 0.01 },
        { y: 0.282, r: 0.136, tube: 0.0075 },
        { y: 0.366, r: 0.094, tube: 0.0065 },
        { y: 0.448, r: 0.048, tube: 0.005 },
      ].map((ring, idx) => (
        <mesh key={`cr-${idx}`} position={[0, ring.y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[ring.r, ring.tube, 12, 56]} />
          <meshStandardMaterial color="#FCE085" metalness={0.96} roughness={0.16} />
        </mesh>
      ))}

      {/* 12 Sculpted Chăm Pa Flame-Lotus Petals + 12 Bezel-Set Burmese Rubies & Emeralds */}
      {petals.map((ang, i) => {
        const isRuby = i % 2 === 0;
        const gemHex = isRuby ? '#E11D48' : '#10B981';
        const gemEmissive = isRuby ? '#9F1239' : '#047857';
        return (
          <group key={`pet-${i}`} rotation={[0, ang, 0]}>
            {/* Outer tall flame-lotus gold petal */}
            <mesh position={[0.184, 0.276, 0]} rotation={[0, 0, 0.11]} scale={[0.55, 1.0, 1.0]} castShadow>
              <coneGeometry args={[0.036, 0.148, 6]} />
              <meshStandardMaterial color="#FAD46B" metalness={0.95} roughness={0.17} />
            </mesh>
            {/* Secondary inner flame accent tip */}
            <mesh position={[0.156, 0.258, 0.022]} rotation={[0.08, 0.3, 0.18]} scale={[0.45, 0.78, 0.85]}>
              <coneGeometry args={[0.022, 0.095, 5]} />
              <meshStandardMaterial color="#E5AE3A" metalness={0.93} roughness={0.22} />
            </mesh>

            {/* Lower Diadem Bezel Collet + Faceted Gem Cabochon */}
            <mesh position={[0.197, 0.164, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.0155, 0.0045, 10, 18]} />
              <meshStandardMaterial color="#FFF0A8" metalness={0.96} roughness={0.15} />
            </mesh>
            <mesh position={[0.201, 0.164, 0]} castShadow>
              <octahedronGeometry args={[0.013, 1]} />
              <meshStandardMaterial
                color={gemHex}
                emissive={gemEmissive}
                emissiveIntensity={0.6}
                metalness={0.18}
                roughness={0.12}
              />
            </mesh>

            {/* Upper Spire Ruby Bead */}
            {i % 2 === 0 && (
              <mesh position={[0.136, 0.304, 0]}>
                <sphereGeometry args={[0.0085, 10, 10]} />
                <meshStandardMaterial
                  color="#F43F5E"
                  emissive="#9F1239"
                  emissiveIntensity={0.5}
                  roughness={0.14}
                  metalness={0.2}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Sculpted 8-Petal Lotus Calyx & Faceted Crimson-Gold Sacred Flame Apex */}
      <mesh position={[0, 0.506, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.022, 0.006, 10, 20]} />
        <meshStandardMaterial color="#FFE58F" metalness={0.96} roughness={0.15} />
      </mesh>
      <mesh position={[0, 0.538, 0]} scale={[0.85, 1.35, 0.85]} castShadow>
        <octahedronGeometry args={[0.028, 1]} />
        <meshStandardMaterial
          color="#FB7185"
          emissive="#E11D48"
          emissiveIntensity={0.85}
          metalness={0.22}
          roughness={0.1}
        />
      </mesh>
    </group>
  );
}

// ===========================================================================
// 3. CHƯƠNG III: ẤN VÀNG HOÀNG ĐẾ CHI BẢO — ULTRA-DETAILED HERO MASTERPIECE
// ===========================================================================
function ImperialSealHeroModel() {
  const sealBottom = useMemo(() => createImperialSealUndersideTextures(), []);
  const dragonScale = useMemo(() => createImperialGoldDragonTextures(), []);

  // Organic coiling 5-clawed Imperial Dragon arch spine (`Quai Rồng Cuộn Mây`)
  const { dragonBodyGeo, spineSpikes } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 0.195, -0.105), // Coiled tail anchoring rear plinth
      new THREE.Vector3(-0.075, 0.255, -0.075), // Rear flank sweep
      new THREE.Vector3(-0.035, 0.355, -0.025), // Rising muscular haunch
      new THREE.Vector3(0.0, 0.415, 0.015), // High proud imperial dorsal arch
      new THREE.Vector3(0.022, 0.395, 0.078), // Graceful curved neck
      new THREE.Vector3(0.0, 0.335, 0.118), // Raised regal dragon head mount
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 56, 0.034, 16, false);
    // Taper tail & sculpt muscular chest/neck along tube length
    const pos = tubeGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const segIdx = Math.floor(i / 17);
      const u = Math.min(1, segIdx / 56);
      const center = curve.getPointAt(u);
      v.fromBufferAttribute(pos, i).sub(center);
      // Tail tapers thin, mid-body bold & muscular, neck sleek
      const radiusFactor = u < 0.18 ? 0.42 + u * 3.2 : u > 0.85 ? 0.88 - (u - 0.85) * 1.4 : 1.04;
      v.multiplyScalar(radiusFactor).add(center);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    tubeGeo.computeVertexNormals();

    // 16 Dorsal dragon crest spines along the ridge
    const spikes: Array<{ pos: [number, number, number]; rot: [number, number, number]; scale: number }> = [];
    for (let i = 0; i < 16; i++) {
      const u = 0.08 + (i / 15) * 0.8;
      const pt = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);
      spikes.push({
        pos: [pt.x, pt.y + 0.034, pt.z],
        rot: [-Math.atan2(tan.y, Math.hypot(tan.x, tan.z)) * 0.5, Math.atan2(tan.x, tan.z), 0],
        scale: 0.75 + Math.sin(u * Math.PI) * 0.55,
      });
    }
    return { dragonBodyGeo: tubeGeo, spineSpikes: spikes };
  }, []);

  useEffect(() => {
    return () => {
      sealBottom.map.dispose();
      sealBottom.bumpMap.dispose();
      dragonScale.map.dispose();
      dragonScale.bumpMap.dispose();
      dragonBodyGeo.dispose();
    };
  }, [sealBottom, dragonScale, dragonBodyGeo]);

  return (
    <group>
      {/* === 2-TIER BEVELED SOLID 24K IMPERIAL GOLD PLINTH === */}
      {/* Lower broad square gold seal block */}
      <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.37, 0.09, 0.37]} />
        <meshStandardMaterial
          map={dragonScale.map}
          bumpMap={dragonScale.bumpMap}
          bumpScale={0.008}
          color="#F3C34D"
          metalness={0.95}
          roughness={0.18}
        />
      </mesh>
      {/* Lower polished gold molding chamfer */}
      <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.345, 0.018, 0.345]} />
        <meshStandardMaterial color="#FCE084" metalness={0.96} roughness={0.15} />
      </mesh>
      {/* Upper recessed square royal terrace */}
      <mesh position={[0, 0.132, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.3, 0.06, 0.3]} />
        <meshStandardMaterial
          color="#EBB842"
          metalness={0.95}
          roughness={0.18}
        />
      </mesh>
      {/* Crisp top gold bezel frame */}
      <mesh position={[0, 0.165, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.278, 0.012, 0.278]} />
        <meshStandardMaterial color="#FFE694" metalness={0.96} roughness={0.14} />
      </mesh>

      {/* === AUTHENTIC CARVED IMPERIAL SEAL UNDERSIDE ("皇帝之寶" — 1024x1024 relief!) === */}
      <mesh position={[0, -0.001, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.354, 0.354]} />
        <meshStandardMaterial
          map={sealBottom.map}
          bumpMap={sealBottom.bumpMap}
          bumpScale={0.026}
          metalness={0.86}
          roughness={0.26}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* === SCULPTED COILING 5-CLAWED IMPERIAL DRAGON HANDLE (`Quai Rồng 5 Móng`) === */}
      <mesh geometry={dragonBodyGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={dragonScale.map}
          bumpMap={dragonScale.bumpMap}
          bumpScale={0.016}
          color="#F6CA58"
          metalness={0.95}
          roughness={0.17}
        />
      </mesh>

      {/* 16 Sculpted Golden Dorsal Crest Spines along Dragon's Arch */}
      {spineSpikes.map((sp, i) => (
        <mesh key={`sp-${i}`} position={sp.pos} rotation={sp.rot} scale={sp.scale} castShadow>
          <coneGeometry args={[0.0085, 0.032, 4]} />
          <meshStandardMaterial color="#FFE282" metalness={0.96} roughness={0.15} />
        </mesh>
      ))}

      {/* Sculpted Regal Dragon Head (snout, jaw, royal horns, whiskers & ruby eyes) */}
      <group position={[0.0, 0.338, 0.125]} rotation={[0.18, 0, 0]}>
        {/* Cranium & snout */}
        <mesh scale={[1.0, 0.85, 1.38]} castShadow>
          <sphereGeometry args={[0.038, 18, 14]} />
          <meshStandardMaterial color="#FAD469" metalness={0.95} roughness={0.16} />
        </mesh>
        {/* Upper regal snout ridge */}
        <mesh position={[0, 0.004, 0.044]} castShadow>
          <boxGeometry args={[0.038, 0.024, 0.042]} />
          <meshStandardMaterial color="#F4C44E" metalness={0.95} roughness={0.18} />
        </mesh>
        {/* Lower jaw */}
        <mesh position={[0, -0.02, 0.034]} rotation={[0.25, 0, 0]} castShadow>
          <boxGeometry args={[0.032, 0.014, 0.038]} />
          <meshStandardMaterial color="#DFA833" metalness={0.94} roughness={0.2} />
        </mesh>
        {/* Twin glowing crimson-ruby imperial dragon eyes */}
        {[-0.022, 0.022].map((ex, ei) => (
          <mesh key={`eye-${ei}`} position={[ex, 0.014, 0.028]}>
            <sphereGeometry args={[0.0075, 12, 12]} />
            <meshStandardMaterial
              color="#F43F5E"
              emissive="#E11D48"
              emissiveIntensity={1.0}
              roughness={0.12}
              metalness={0.15}
            />
          </mesh>
        ))}
        {/* Twin swept-back golden dragon antler horns */}
        {[-0.022, 0.022].map((hx, hi) => (
          <mesh
            key={`horn-${hi}`}
            position={[hx, 0.045, -0.022]}
            rotation={[-0.78, 0, hx > 0 ? -0.35 : 0.35]}
            castShadow
          >
            <coneGeometry args={[0.0075, 0.072, 6]} />
            <meshStandardMaterial color="#FFE898" metalness={0.96} roughness={0.14} />
          </mesh>
        ))}
        {/* Sweeping twin curved dragon whiskers (`Râu Rồng`) */}
        {[-1, 1].map((side) => (
          <mesh
            key={`wh-${side}`}
            position={[side * 0.032, -0.006, 0.042]}
            rotation={[0.2, side * 0.55, side * -0.4]}
          >
            <torusGeometry args={[0.028, 0.0035, 8, 16, Math.PI * 0.85]} />
            <meshStandardMaterial color="#FFE58C" metalness={0.96} roughness={0.16} />
          </mesh>
        ))}
      </group>

      {/* 4 Muscular Dragon Legs + 5-Clawed Paws gripping the 4 corners of the Gold Plinth */}
      {[
        [-0.088, 0.195, 0.072, 0.25],
        [0.088, 0.195, 0.072, -0.25],
        [-0.086, 0.195, -0.078, 0.3],
        [0.086, 0.195, -0.078, -0.3],
      ].map(([lx, ly, lz, rz], idx) => (
        <group key={`leg-${idx}`} position={[lx, ly, lz]}>
          {/* Muscular leg pillar */}
          <mesh rotation={[0, 0, rz]} castShadow>
            <cylinderGeometry args={[0.017, 0.022, 0.072, 10]} />
            <meshStandardMaterial color="#EEBC44" metalness={0.95} roughness={0.18} />
          </mesh>
          {/* 5-clawed imperial paw clutching gold terrace */}
          <mesh position={[0, -0.028, 0.01]} scale={[1.35, 0.55, 1.35]} castShadow>
            <sphereGeometry args={[0.018, 10, 8]} />
            <meshStandardMaterial color="#FCE080" metalness={0.96} roughness={0.16} />
          </mesh>
        </group>
      ))}

      {/* Glowing Flaming Imperial Pearl (`Hỏa Châu`) & Carved Golden Cloud Base beneath Chin */}
      <mesh position={[0, 0.228, 0.118]} castShadow>
        <sphereGeometry args={[0.022, 20, 16]} />
        <meshStandardMaterial
          color="#FDE68A"
          emissive="#F59E0B"
          emissiveIntensity={0.85}
          metalness={0.35}
          roughness={0.1}
        />
      </mesh>
      <mesh position={[0, 0.184, 0.112]} scale={[1.4, 0.65, 1.0]} castShadow>
        <sphereGeometry args={[0.028, 14, 10]} />
        <meshStandardMaterial color="#EAB33B" metalness={0.94} roughness={0.22} />
      </mesh>
    </group>
  );
}

/** Dispatches the dedicated Ultra-Detailed Hero 3D Masterpiece for each of the 3 Chapters */
export function ChapterHeroModel({ chapterId }: { chapterId: ChapterId }) {
  switch (chapterId) {
    case 'dong_son':
      return <NgocLuDrumHeroModel />;
    case 'cham_pa':
      return <ChampaCrownHeroModel />;
    case 'imperial_citadel':
      return <ImperialSealHeroModel />;
  }
}

export default ChapterHeroModel;
