/**
 * T3.1 — Procedural CanvasTexture Factory & Disposal Registry.
 * Track B (Three.js): Zero external image files; deterministic textures with explicit `.dispose()`.
 */

import * as THREE from 'three';
import type { SprayColorHex, SpraySymbol } from '../types/game';

const textureCache = new Map<string, THREE.Texture>();

/** Deterministic 2D integer hash returning [0..1). */
function hash2D(x: number, y: number, seed: number): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967296;
}

/** Tileable value noise on a periodic integer grid of size `period`. */
function tileNoise2D(u: number, v: number, period: number, seed: number): number {
  const gx = u * period;
  const gy = v * period;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;

  const n00 = hash2D(ix0, iy0, seed);
  const n10 = hash2D(ix1, iy0, seed);
  const n01 = hash2D(ix0, iy1, seed);
  const n11 = hash2D(ix1, iy1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function createCanvas2D(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function createFallbackDataTexture(r: number, g: number, b: number, a = 255): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, a]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function configureTiledTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace = THREE.NoColorSpace,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Tileable 2D Voronoi distance field on a periodic integer grid of size `cells`.
 * Returns `{ border: F2 - F1, f1, cellHash }` for crisp crystalline facets & veins.
 */
function tileVoronoi2D(
  u: number,
  v: number,
  cells: number,
  seed: number,
): { border: number; f1: number; cellHash: number } {
  const gx = u * cells;
  const gy = v * cells;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;

  let f1 = 8.0;
  let f2 = 8.0;
  let bestHash = 0.5;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = ((ix + dx) % cells + cells) % cells;
      const ny = ((iy + dy) % cells + cells) % cells;
      const ox = 0.15 + hash2D(nx, ny, seed) * 0.7;
      const oy = 0.15 + hash2D(nx, ny, seed + 37) * 0.7;
      const px = dx + ox - fx;
      const py = dy + oy - fy;
      const d = Math.hypot(px, py);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        bestHash = hash2D(nx, ny, seed + 73);
      } else if (d < f2) {
        f2 = d;
      }
    }
  }

  return { border: f2 - f1, f1, cellHash: bestHash };
}

function configureAtlasTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  // Disable mipmaps + flipY so 2x2 quadrants map 1:1 to (col, row) with zero cross-quadrant bleeding.
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.flipY = false;
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

const STRATA_DETAIL_ATLAS_KEY = 'strata_detail_atlas_v1';
const STRATA_BUMP_ATLAS_KEY = 'strata_bump_atlas_v1';

/**
 * Generates both crisp 512×512 2×2 Strata Atlases (Albedo Detail + Bump Height) in lockstep:
 * - (0,0) Top-Left:     Alluvial Sand (wind ripples, fine warm grains, micro-pebbles)
 * - (1,0) Top-Right:    Rammed Earth (bold horizontal compacted strata & terracotta brick flecks)
 * - (0,1) Bottom-Left:  Ancient Limestone (fractured ashlar stone blocks & deep dark mortar cracks)
 * - (1,1) Bottom-Right: Sealed Monolith (obsidian-slate Voronoi facets & bright cyan/silver veins)
 */
function ensureStrataAtlases(): { detail: THREE.Texture; bump: THREE.Texture } {
  const cachedDetail = textureCache.get(STRATA_DETAIL_ATLAS_KEY);
  const cachedBump = textureCache.get(STRATA_BUMP_ATLAS_KEY);
  if (cachedDetail && cachedBump) {
    return { detail: cachedDetail, bump: cachedBump };
  }

  const atlasSize = 512;
  const tileSize = 256;
  const detailSurface = createCanvas2D(atlasSize);
  const bumpSurface = createCanvas2D(atlasSize);

  if (!detailSurface || !bumpSurface) {
    const detailFallback = cachedDetail ?? createFallbackDataTexture(210, 210, 210);
    const bumpFallback = cachedBump ?? createFallbackDataTexture(128, 128, 128);
    textureCache.set(STRATA_DETAIL_ATLAS_KEY, detailFallback);
    textureCache.set(STRATA_BUMP_ATLAS_KEY, bumpFallback);
    return { detail: detailFallback, bump: bumpFallback };
  }

  const detailImg = detailSurface.ctx.createImageData(atlasSize, atlasSize);
  const bumpImg = bumpSurface.ctx.createImageData(atlasSize, atlasSize);
  const dData = detailImg.data;
  const bData = bumpImg.data;

  const writePixel = (
    px: number,
    py: number,
    r: number,
    g: number,
    b: number,
    bumpH: number,
  ): void => {
    const off = (py * atlasSize + px) * 4;
    dData[off] = Math.round(clamp01(r) * 255);
    dData[off + 1] = Math.round(clamp01(g) * 255);
    dData[off + 2] = Math.round(clamp01(b) * 255);
    dData[off + 3] = 255;

    const bh = Math.round(clamp01(bumpH) * 255);
    bData[off] = bh;
    bData[off + 1] = bh;
    bData[off + 2] = bh;
    bData[off + 3] = 255;
  };

  for (let ty = 0; ty < tileSize; ty++) {
    const v = ty / tileSize;
    for (let tx = 0; tx < tileSize; tx++) {
      const u = tx / tileSize;

      // ------------------------------------------------------------------
      // (0,0) Alluvial Sand: crisp wind-carved ripples + warm granular grit
      // ------------------------------------------------------------------
      {
        const warp =
          (tileNoise2D(u, v, 4, 101) - 0.5) * 0.24 +
          (tileNoise2D(u, v, 8, 107) - 0.5) * 0.09;
        const phase = (v * 7.0 + u * 1.0 + warp) * Math.PI * 2;
        const ripple = Math.sin(phase) * 0.5 + 0.5;
        const crest = Math.pow(ripple, 1.35);

        const grain = tileNoise2D(u, v, 64, 113);
        const micro = tileNoise2D(u, v, 128, 127);
        const pebble = tileNoise2D(u, v, 24, 131);
        const isPebble = pebble > 0.87;
        const isSparkle = micro > 0.89;

        const lum = 0.58 + crest * 0.36 + (grain - 0.5) * 0.24;
        const r = lum * 1.06 + (isSparkle ? 0.14 : 0) - (isPebble ? 0.1 : 0);
        const g = lum * 0.99 + (isSparkle ? 0.11 : 0) - (isPebble ? 0.12 : 0);
        const b = lum * 0.84 + (isSparkle ? 0.06 : 0) - (isPebble ? 0.14 : 0);
        const h = 0.16 + crest * 0.58 + (grain - 0.5) * 0.26 + (isPebble ? 0.18 : 0);

        writePixel(tx, ty, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (1,0) Rammed Earth: horizontal strata bands + terracotta brick flecks
      // ------------------------------------------------------------------
      {
        const bandWarp =
          (tileNoise2D(u, v, 4, 211) - 0.5) * 0.11 +
          (tileNoise2D(u, v, 12, 217) - 0.5) * 0.03;
        const vy = v + bandWarp;
        const majorBand = Math.sin(vy * Math.PI * 2 * 5.0) * 0.5 + 0.5;
        const minorBand = Math.sin(vy * Math.PI * 2 * 13.0 + 1.4) * 0.5 + 0.5;
        const sharpBand = smoothstep(0.18, 0.82, majorBand * 0.65 + minorBand * 0.35);

        const soilCoarse = tileNoise2D(u, v, 16, 223);
        const soilFine = tileNoise2D(u, v, 48, 229);

        // Periodic embedded terracotta brick shards on a 9x9 grid
        const bgx = u * 9.0;
        const bgy = v * 9.0;
        const bcx = Math.floor(bgx) % 9;
        const bcy = Math.floor(bgy) % 9;
        const bfx = bgx - Math.floor(bgx) - 0.5;
        const bfy = bgy - Math.floor(bgy) - 0.5;
        const hasBrick = hash2D(bcx, bcy, 241) > 0.62;
        const angle = hash2D(bcx, bcy, 251) * Math.PI;
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        const rx = bfx * ca - bfy * sa;
        const ry = bfx * sa + bfy * ca;
        const bw = 0.18 + hash2D(bcx, bcy, 257) * 0.14;
        const bhRect = 0.09 + hash2D(bcx, bcy, 263) * 0.08;
        const inBrick = hasBrick && Math.abs(rx) < bw && Math.abs(ry) < bhRect;

        // Occasional pale crushed-lime flecks on a 16x16 grid
        const lgx = u * 16.0;
        const lgy = v * 16.0;
        const lcx = Math.floor(lgx) % 16;
        const lcy = Math.floor(lgy) % 16;
        const lfx = lgx - Math.floor(lgx) - 0.5;
        const lfy = lgy - Math.floor(lgy) - 0.5;
        const inLime =
          hash2D(lcx, lcy, 271) > 0.89 && lfx * lfx + lfy * lfy < 0.06;

        let r: number;
        let g: number;
        let b: number;
        let h: number;

        if (inBrick) {
          const shade = 0.85 + soilFine * 0.25;
          r = 0.98 * shade;
          g = 0.48 * shade;
          b = 0.30 * shade;
          h = 0.76 + soilFine * 0.2;
        } else if (inLime) {
          r = 0.96;
          g = 0.91;
          b = 0.78;
          h = 0.72;
        } else {
          const lum = 0.42 + sharpBand * 0.46 + (soilCoarse - 0.5) * 0.18 + (soilFine - 0.5) * 0.14;
          r = lum * 1.08;
          g = lum * 0.92;
          b = lum * 0.78;
          h = 0.22 + sharpBand * 0.44 + (soilCoarse - 0.5) * 0.22 + (soilFine - 0.5) * 0.16;
        }

        writePixel(tx + tileSize, ty, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (0,1) Ancient Limestone: bold fractured stone blocks & deep cracks
      // ------------------------------------------------------------------
      {
        const rows = 4;
        const cols = 3;
        const ry = Math.floor(v * rows);
        const fy = v * rows - ry;
        const stagger = (ry % 2) * 0.5;
        const uScaled = u * cols + stagger;
        const rx = ((Math.floor(uScaled) % cols) + cols) % cols;
        const fx = uScaled - Math.floor(uScaled);

        const edgeWobble = (tileNoise2D(u, v, 16, 311) - 0.5) * 0.07;
        const distX = Math.min(fx, 1.0 - fx) * 0.85;
        const distY = Math.min(fy, 1.0 - fy);
        const mortarDist = Math.min(distX, distY) + edgeWobble;

        const mortarMask = 1.0 - smoothstep(0.045, 0.095, mortarDist);
        const bevelMask = smoothstep(0.08, 0.16, mortarDist);

        // Jagged hairline fractures across stone faces via ridged periodic noise
        const crackNoise = Math.abs(tileNoise2D(u, v, 8, 337) - 0.5);
        const crackNoise2 = Math.abs(tileNoise2D(u + 0.31, v + 0.17, 16, 347) - 0.5);
        const crackMask =
          (1.0 - smoothstep(0.012, 0.036, crackNoise)) * 0.85 +
          (1.0 - smoothstep(0.01, 0.026, crackNoise2)) * 0.45;
        const crevice = clamp01(Math.max(mortarMask, crackMask));

        const blockShade = 0.80 + hash2D(rx, ry, 349) * 0.22;
        const stoneGrain = tileNoise2D(u, v, 32, 353);
        const pitNoise = tileNoise2D(u, v, 64, 359);
        const pit = pitNoise < 0.14 ? 0.16 : 0.0;

        const faceLum = blockShade * (0.86 + (stoneGrain - 0.5) * 0.22) - pit;
        const creviceLum = 0.20 + stoneGrain * 0.08;
        const lum = faceLum * (1.0 - crevice) + creviceLum * crevice;

        const r = lum * 1.02;
        const g = lum * 1.0;
        const b = lum * 0.94;
        const h =
          (0.62 + bevelMask * 0.28 + (stoneGrain - 0.5) * 0.14 - pit * 1.2) * (1.0 - crevice) +
          0.08 * crevice;

        writePixel(tx, ty + tileSize, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (1,1) Sealed Monolith: dark obsidian-slate facets + cyan/silver veins
      // ------------------------------------------------------------------
      {
        const vor = tileVoronoi2D(u, v, 5, 401);
        const veinWarp = tileNoise2D(u, v, 10, 419);
        const slateGrain = tileNoise2D(u, v, 48, 431);
        const microVein = 1.0 - smoothstep(0.01, 0.032, Math.abs(tileNoise2D(u, v, 12, 439) - 0.5));

        // Crisp crystalline veins along angular Voronoi fracture borders
        const veinStrength =
          (1.0 - smoothstep(0.018, 0.082, vor.border)) * (0.45 + veinWarp * 0.75) +
          microVein * 0.35;
        const vein = clamp01(veinStrength);
        const darkFissure = (1.0 - smoothstep(0.0, 0.045, vor.border)) * (1.0 - vein);

        // Dark obsidian-slate faceted plates with distinct per-facet reflectance
        const facetBase = 0.34 + vor.cellHash * 0.32 + (slateGrain - 0.5) * 0.12 - darkFissure * 0.22;
        const slateR = facetBase * 0.80;
        const slateG = facetBase * 0.88;
        const slateB = facetBase * 1.04;

        // Bright cyan-silver crystalline veins
        const veinCore = smoothstep(0.55, 0.95, vein);
        const veinR = 0.62 + veinCore * 0.36;
        const veinG = 0.94 + veinCore * 0.06;
        const veinB = 1.0;

        const r = slateR * (1.0 - vein) + veinR * vein;
        const g = slateG * (1.0 - vein) + veinG * vein;
        const b = slateB * (1.0 - vein) + veinB * vein;

        const facetHeight = 0.30 + vor.cellHash * 0.42 + (slateGrain - 0.5) * 0.1;
        const h = clamp01(facetHeight * (1.0 - vein) + 0.96 * vein - darkFissure * 0.26);

        writePixel(tx + tileSize, ty + tileSize, r, g, b, h);
      }
    }
  }

  detailSurface.ctx.putImageData(detailImg, 0, 0);
  bumpSurface.ctx.putImageData(bumpImg, 0, 0);

  // Detail atlas is sampled as a linear albedo detail multiplier in onBeforeCompile.
  const detail = configureAtlasTexture(detailSurface.canvas, THREE.NoColorSpace);
  const bump = configureAtlasTexture(bumpSurface.canvas, THREE.NoColorSpace);
  textureCache.set(STRATA_DETAIL_ATLAS_KEY, detail);
  textureCache.set(STRATA_BUMP_ATLAS_KEY, bump);
  return { detail, bump };
}

/**
 * 512×512 2×2 Crisp Strata Albedo Detail Atlas:
 * (0,0) Alluvial Sand, (1,0) Rammed Earth, (0,1) Ancient Limestone, (1,1) Sealed Monolith.
 */
export function getStrataDetailAtlasTexture(): THREE.Texture {
  return ensureStrataAtlases().detail;
}

/**
 * 512×512 2×2 Crisp Strata Bump Height Atlas aligned 1:1 with `getStrataDetailAtlasTexture()`.
 */
export function getStrataBumpAtlasTexture(): THREE.Texture {
  return ensureStrataAtlases().bump;
}

/**
 * 256×256 tiled sedimentary mineral roughness map (`0.76..0.96` range)
 * so Smooth Voxel walls catch the handheld SpotLight organically.
 */
export function getRockRoughnessTexture(): THREE.Texture {
  const key = 'rock_roughness_v1';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const surface = createCanvas2D(size);
  if (!surface) {
    const fallback = createFallbackDataTexture(220, 220, 220);
    textureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = surface;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = tileNoise2D(u, v, 8, 17);
      const n2 = tileNoise2D(u, v, 24, 53);
      const n3 = tileNoise2D(u, v, 64, 97);
      const grain = n1 * 0.5 + n2 * 0.32 + n3 * 0.18;
      // Map into roughness byte 192..246 (0.75..0.96)
      const val = Math.round(192 + grain * 54);
      const off = (y * size + x) * 4;
      data[off] = val;
      data[off + 1] = val;
      data[off + 2] = val;
      data[off + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = configureTiledTexture(canvas, THREE.NoColorSpace);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 256×256 tiled geological bump map with horizontal sedimentary banding & micro-pitting.
 */
export function getRockBumpTexture(): THREE.Texture {
  const key = 'rock_bump_v1';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const surface = createCanvas2D(size);
  if (!surface) {
    const fallback = createFallbackDataTexture(128, 128, 128);
    textureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = surface;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const strataBand = Math.sin(v * Math.PI * 12) * 0.5 + 0.5;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const coarse = tileNoise2D(u, v, 6, 131);
      const med = tileNoise2D(u, v, 18, 251);
      const fine = tileNoise2D(u, v, 48, 389);
      const h = coarse * 0.42 + med * 0.30 + fine * 0.16 + strataBand * 0.12;
      const val = Math.max(0, Math.min(255, Math.round(h * 255)));
      const off = (y * size + x) * 4;
      data[off] = val;
      data[off + 1] = val;
      data[off + 2] = val;
      data[off + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = configureTiledTexture(canvas, THREE.NoColorSpace);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 128×128 neon glow decal texture for Spray Paint symbols (`arrow`, `cross`, `star`).
 */
export function getSprayDecalTexture(symbol: SpraySymbol, colorHex: SprayColorHex): THREE.Texture {
  const key = `spray_${symbol}_${colorHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const surface = createCanvas2D(size);
  if (!surface) {
    const fallback = createFallbackDataTexture(255, 255, 255, 255);
    textureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = surface;
  ctx.clearRect(0, 0, size, size);

  // Subtle deterministic overspray speckle ring
  ctx.fillStyle = colorHex;
  for (let i = 0; i < 65; i++) {
    const angle = hash2D(i, 1, 701) * Math.PI * 2;
    const dist = 16 + hash2D(i, 2, 709) * 42;
    const r = 1.0 + hash2D(i, 3, 719) * 2.2;
    ctx.globalAlpha = 0.12 + hash2D(i, 4, 727) * 0.25;
    ctx.beginPath();
    ctx.arc(size * 0.5 + Math.cos(angle) * dist, size * 0.5 + Math.sin(angle) * dist, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1.0;
  ctx.strokeStyle = colorHex;
  ctx.fillStyle = colorHex;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 14;

  const cx = size * 0.5;
  const cy = size * 0.5;

  if (symbol === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(24, cy);
    ctx.lineTo(96, cy);
    ctx.moveTo(68, 34);
    ctx.lineTo(98, cy);
    ctx.lineTo(68, 94);
    ctx.stroke();
  } else if (symbol === 'cross') {
    ctx.beginPath();
    ctx.moveTo(30, 30);
    ctx.lineTo(98, 98);
    ctx.moveTo(98, 30);
    ctx.lineTo(30, 98);
    ctx.stroke();
  } else {
    // 5-point star
    const outerR = 44;
    const innerR = 19;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * 256×256 procedural wood grain texture for handles, camp tables, chests & ladders.
 */
export function getWoodPlankTexture(tintHex = '#7C5332'): THREE.Texture {
  const key = `wood_${tintHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const surface = createCanvas2D(size);
  if (!surface) {
    const fallback = createFallbackDataTexture(124, 83, 50);
    textureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = surface;
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const v = y / size;
    const wave = Math.sin(v * Math.PI * 18) * 0.5 + 0.5;
    const n = tileNoise2D(0.25, v, 12, 911);
    ctx.fillStyle = wave * 0.5 + n * 0.5 > 0.5 ? 'rgba(255,235,205,0.08)' : 'rgba(20,10,4,0.14)';
    ctx.fillRect(0, y, size, 2);
  }

  // Plank seams
  ctx.fillStyle = 'rgba(15,8,2,0.35)';
  for (let p = 64; p < size; p += 64) {
    ctx.fillRect(0, p, size, 2);
  }

  const tex = configureTiledTexture(canvas, THREE.SRGBColorSpace);
  textureCache.set(key, tex);
  return tex;
}

/**
 * 128×128 brushed metallic streak texture for pickaxe heads & forge props.
 */
export function getMetalBrushedTexture(tintHex = '#CBD5E1'): THREE.Texture {
  const key = `metal_${tintHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const surface = createCanvas2D(size);
  if (!surface) {
    const fallback = createFallbackDataTexture(203, 213, 225);
    textureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = surface;
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const n = hash2D(13, y, 541);
    ctx.fillStyle = n > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, y, size, 1);
  }

  const tex = configureTiledTexture(canvas, THREE.SRGBColorSpace);
  textureCache.set(key, tex);
  return tex;
}

/** Disposes a single cached texture by key if present. */
export function disposeProceduralTexture(key: string): void {
  const tex = textureCache.get(key);
  if (tex) {
    tex.dispose();
    textureCache.delete(key);
  }
}

/** Disposes all cached procedural CanvasTextures (called on full scene teardown / memory audit). */
export function disposeAllProceduralTextures(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}
