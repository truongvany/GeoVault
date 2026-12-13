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

/** 4-octave tileable fractional Brownian motion (periodic & zero honeycomb seams). */
function tileFbm2D(u: number, v: number, basePeriod: number, seed: number): number {
  let sum = 0;
  let amp = 0.52;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < 4; o++) {
    sum += tileNoise2D(u, v, period, seed + o * 53) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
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

const STRATA_DETAIL_ATLAS_KEY = 'strata_detail_atlas_v2_1024';
const STRATA_BUMP_ATLAS_KEY = 'strata_bump_atlas_v2_1024';
const CLAY_SHELL_COLOR_KEY = 'clay_shell_color_v1';
const CLAY_SHELL_BUMP_KEY = 'clay_shell_bump_v1';

/**
 * Generates both high-resolution 1024×1024 2×2 Photorealistic Strata Atlases (512×512 per stratum):
 * ZERO thick black Voronoi polygon grids — pure multi-octave fBM mineral grain, subtle organic
 * sedimentary streaks, pebble speckles & micro-pitting:
 * - (0,0) Top-Left:     Alluvial Sand (warm sandy silt, quartz grit, gentle water/wind sediment streaks)
 * - (1,0) Top-Right:    Rammed Earth (rich natural loamy soil, horizontal sedimentary strata, tiny clay flecks)
 * - (0,1) Bottom-Left:  Ancient Limestone (natural weathered grey-beige mountain rock, mineral speckle, soft crevices)
 * - (1,1) Bottom-Right: Sealed Monolith (deep dark basalt/obsidian mineral grain + delicate thin crystalline veins)
 */
function ensureStrataAtlases(): { detail: THREE.Texture; bump: THREE.Texture } {
  const cachedDetail = textureCache.get(STRATA_DETAIL_ATLAS_KEY);
  const cachedBump = textureCache.get(STRATA_BUMP_ATLAS_KEY);
  if (cachedDetail && cachedBump) {
    return { detail: cachedDetail, bump: cachedBump };
  }

  const atlasSize = 1024;
  const tileSize = 512;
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
      // (0,0) Alluvial Sand: fine warm sandy silt, quartz grains & gentle sediment streaks
      // ------------------------------------------------------------------
      {
        const macro = tileFbm2D(u, v, 4, 101);
        const streakWarp = (macro - 0.5) * 0.14;
        const streak = Math.sin((v * 9.0 + u * 0.8 + streakWarp) * Math.PI * 2) * 0.5 + 0.5;
        const grit = tileNoise2D(u, v, 64, 113);
        const fineGrain = tileNoise2D(u, v, 128, 127);
        const pebble = tileNoise2D(u, v, 32, 131);

        const isQuartz = fineGrain > 0.90;
        const isDarkSpeck = pebble < 0.08;

        const lum =
          0.66 +
          (macro - 0.5) * 0.20 +
          (streak - 0.5) * 0.14 +
          (grit - 0.5) * 0.16 +
          (fineGrain - 0.5) * 0.12;
        const r = lum * 1.05 + (isQuartz ? 0.12 : 0) - (isDarkSpeck ? 0.12 : 0);
        const g = lum * 0.99 + (isQuartz ? 0.10 : 0) - (isDarkSpeck ? 0.13 : 0);
        const b = lum * 0.86 + (isQuartz ? 0.07 : 0) - (isDarkSpeck ? 0.14 : 0);
        const h =
          0.42 +
          (macro - 0.5) * 0.24 +
          streak * 0.18 +
          (grit - 0.5) * 0.22 +
          (fineGrain - 0.5) * 0.16 +
          (isQuartz ? 0.08 : 0);

        writePixel(tx, ty, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (1,0) Rammed Earth: natural loamy soil, organic sedimentary layers & tiny clay flecks
      // ------------------------------------------------------------------
      {
        const warp = (tileFbm2D(u, v, 4, 211) - 0.5) * 0.12;
        const layerFbm = tileFbm2D(u * 0.5, v * 2.2 + warp, 6, 223);
        const soilMacro = tileFbm2D(u, v, 6, 233);
        const soilGrit = tileNoise2D(u, v, 64, 241);
        const microPit = tileNoise2D(u, v, 128, 251);

        // Subtle organic reddish terracotta/clay mineral flecks (small natural grains, not big blocks)
        const fleck = tileNoise2D(u, v, 48, 263);
        const isRedClay = fleck > 0.88;
        const isPaleLime = microPit > 0.93 && gritCheck(u, v);

        let r: number;
        let g: number;
        let b: number;
        let h: number;

        if (isRedClay) {
          const s = 0.78 + soilGrit * 0.24;
          r = 0.94 * s;
          g = 0.58 * s;
          b = 0.42 * s;
          h = 0.62 + soilGrit * 0.16;
        } else if (isPaleLime) {
          r = 0.90;
          g = 0.85;
          b = 0.75;
          h = 0.64;
        } else {
          const lum =
            0.56 +
            (layerFbm - 0.5) * 0.30 +
            (soilMacro - 0.5) * 0.24 +
            (soilGrit - 0.5) * 0.18 +
            (microPit - 0.5) * 0.10;
          r = lum * 1.07;
          g = lum * 0.93;
          b = lum * 0.80;
          h =
            0.46 +
            (layerFbm - 0.5) * 0.28 +
            (soilMacro - 0.5) * 0.26 +
            (soilGrit - 0.5) * 0.22 -
            (microPit < 0.12 ? 0.16 : 0);
        }

        writePixel(tx + tileSize, ty, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (0,1) Ancient Limestone: realistic weathered grey-beige mountain rock & soft crevices
      // ------------------------------------------------------------------
      {
        const rockBroad = tileFbm2D(u, v, 4, 311);
        const rockMid = tileFbm2D(u + 0.19, v + 0.37, 10, 331);
        const strataStreak = tileFbm2D(u * 0.6 + (rockBroad - 0.5) * 0.15, v * 1.8, 6, 347);
        const mineralSpeckle = tileNoise2D(u, v, 96, 353);
        const finePore = tileNoise2D(u, v, 128, 359);

        // Soft organic hairline rock crevices via ridged fBM (NO polygon honeycomb grid!)
        const ridge1 = Math.abs(tileFbm2D(u, v, 5, 367) - 0.5);
        const ridge2 = Math.abs(tileFbm2D(u + 0.41, v + 0.23, 12, 379) - 0.5);
        const softCrevice =
          (1.0 - smoothstep(0.008, 0.032, ridge1)) * 0.48 +
          (1.0 - smoothstep(0.006, 0.022, ridge2)) * 0.26;
        const crevice = clamp01(softCrevice);

        const pit = finePore < 0.10 ? 0.14 : 0.0;
        const micaGlint = mineralSpeckle > 0.92 ? 0.10 : 0.0;

        const baseLum =
          0.66 +
          (rockBroad - 0.5) * 0.28 +
          (rockMid - 0.5) * 0.22 +
          (strataStreak - 0.5) * 0.16 +
          (mineralSpeckle - 0.5) * 0.16 -
          pit +
          micaGlint;
        const lum = baseLum * (1.0 - crevice * 0.46);

        // Subtle warm ochre weathering mixed with natural grey-beige stone
        const warmTint = smoothstep(0.45, 0.80, rockBroad);
        const r = lum * (1.00 + warmTint * 0.05);
        const g = lum * (0.98 + warmTint * 0.01);
        const b = lum * (0.94 - warmTint * 0.05);
        const h =
          (0.52 +
            (rockBroad - 0.5) * 0.34 +
            (rockMid - 0.5) * 0.26 +
            (mineralSpeckle - 0.5) * 0.18 -
            pit * 1.1) *
            (1.0 - crevice * 0.65) +
          0.14 * crevice;

        writePixel(tx, ty + tileSize, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (1,1) Sealed Monolith: dark basalt/obsidian mineral grain + delicate thin cyan veins
      // ------------------------------------------------------------------
      {
        const basaltBroad = tileFbm2D(u, v, 5, 401);
        const basaltMid = tileFbm2D(u + 0.27, v + 0.13, 14, 419);
        const mineralGrain = tileNoise2D(u, v, 96, 431);
        const fineGrain = tileNoise2D(u, v, 128, 439);

        // Delicate, organic thin crystalline veins from ridged fBM (NO thick honeycomb net!)
        const veinField1 = Math.abs(tileFbm2D(u + (basaltBroad - 0.5) * 0.12, v, 4, 449) - 0.5);
        const veinField2 = Math.abs(tileFbm2D(u + 0.33, v + 0.57, 9, 461) - 0.5);
        const vein = clamp01(
          (1.0 - smoothstep(0.004, 0.017, veinField1)) * 0.92 +
            (1.0 - smoothstep(0.003, 0.012, veinField2)) * 0.42,
        );

        const darkBase =
          0.42 +
          (basaltBroad - 0.5) * 0.24 +
          (basaltMid - 0.5) * 0.18 +
          (mineralGrain - 0.5) * 0.14 +
          (fineGrain - 0.5) * 0.08;
        const slateR = darkBase * 0.84;
        const slateG = darkBase * 0.90;
        const slateB = darkBase * 1.02;

        const veinCore = smoothstep(0.45, 0.95, vein);
        const veinR = 0.62 + veinCore * 0.34;
        const veinG = 0.92 + veinCore * 0.08;
        const veinB = 1.0;

        const r = slateR * (1.0 - vein) + veinR * vein;
        const g = slateG * (1.0 - vein) + veinG * vein;
        const b = slateB * (1.0 - vein) + veinB * vein;
        const h = clamp01(
          0.46 +
            (basaltBroad - 0.5) * 0.30 +
            (basaltMid - 0.5) * 0.22 +
            (mineralGrain - 0.5) * 0.14 +
            vein * 0.32,
        );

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

function gritCheck(u: number, v: number): boolean {
  return tileNoise2D(u, v, 32, 277) > 0.68;
}

/**
 * Generates paired 256×256 organic damp archaeological clay textures (albedo + bump)
 * with fine mineral grit and subtle warm golden mica flecks for BuriedChest clay shells.
 */
function ensureClayShellTextures(): { color: THREE.Texture; bump: THREE.Texture } {
  const cachedColor = textureCache.get(CLAY_SHELL_COLOR_KEY);
  const cachedBump = textureCache.get(CLAY_SHELL_BUMP_KEY);
  if (cachedColor && cachedBump) {
    return { color: cachedColor, bump: cachedBump };
  }

  const size = 256;
  const colorSurface = createCanvas2D(size);
  const bumpSurface = createCanvas2D(size);

  if (!colorSurface || !bumpSurface) {
    const colorFallback = cachedColor ?? createFallbackDataTexture(154, 123, 86);
    const bumpFallback = cachedBump ?? createFallbackDataTexture(128, 128, 128);
    textureCache.set(CLAY_SHELL_COLOR_KEY, colorFallback);
    textureCache.set(CLAY_SHELL_BUMP_KEY, bumpFallback);
    return { color: colorFallback, bump: bumpFallback };
  }

  const colorImg = colorSurface.ctx.createImageData(size, size);
  const bumpImg = bumpSurface.ctx.createImageData(size, size);
  const cData = colorImg.data;
  const bData = bumpImg.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const clayBroad = tileFbm2D(u, v, 4, 811);
      const clayFine = tileNoise2D(u, v, 48, 821);
      const mica = tileNoise2D(u, v, 96, 829);
      const isGoldFleck = mica > 0.955;

      const base = 0.72 + (clayBroad - 0.5) * 0.28 + (clayFine - 0.5) * 0.14;
      const r = isGoldFleck ? 0.92 : clamp01(base * 0.78);
      const g = isGoldFleck ? 0.78 : clamp01(base * 0.64);
      const b = isGoldFleck ? 0.42 : clamp01(base * 0.47);
      const h = clamp01(0.45 + (clayBroad - 0.5) * 0.36 + (clayFine - 0.5) * 0.24);

      const off = (y * size + x) * 4;
      cData[off] = Math.round(r * 255);
      cData[off + 1] = Math.round(g * 255);
      cData[off + 2] = Math.round(b * 255);
      cData[off + 3] = 255;

      const bh = Math.round(h * 255);
      bData[off] = bh;
      bData[off + 1] = bh;
      bData[off + 2] = bh;
      bData[off + 3] = 255;
    }
  }

  colorSurface.ctx.putImageData(colorImg, 0, 0);
  bumpSurface.ctx.putImageData(bumpImg, 0, 0);

  const color = configureTiledTexture(colorSurface.canvas, THREE.SRGBColorSpace);
  const bump = configureTiledTexture(bumpSurface.canvas, THREE.NoColorSpace);
  textureCache.set(CLAY_SHELL_COLOR_KEY, color);
  textureCache.set(CLAY_SHELL_BUMP_KEY, bump);
  return { color, bump };
}

export function getClayShellTexture(): THREE.Texture {
  return ensureClayShellTextures().color;
}

export function getClayShellBumpTexture(): THREE.Texture {
  return ensureClayShellTextures().bump;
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

/**
 * 512×512 pure-alpha razor-sharp angular rock-fracture crack decal texture (stages 1..3).
 * Uses tapered filled polygons (thickest at impact core, tapering linearly to 0.5px needle tips)
 * with ZERO yellow/orange outlines and ZERO rounded spaghetti strokes.
 * - Stage 1: fine hairline cleavage fractures
 * - Stage 2: branching angular fracture web splitting into shard polygons
 * - Stage 3: deep dark shadow chasm fractures + fine micro-splinters ready to shatter
 */
export function getCrackDecalTexture(stage: 1 | 2 | 3): THREE.Texture {
  const key = `crack_decal_v3_stage_${stage}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const surface = createCanvas2D(size);
  if (!surface) {
    const fallback = createFallbackDataTexture(14, 10, 7, 220);
    textureCache.set(key, fallback);
    return fallback;
  }

  const { canvas, ctx } = surface;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Helper: renders a sharp tapered fracture polygon along polyline `pts`
  // tapering linearly from `startHalfW` down to `0.25px` needle tip at the end.
  const fillTaperedCrack = (
    pts: readonly [number, number][],
    startHalfW: number,
    endHalfW: number,
  ) => {
    if (pts.length < 2) return;
    const leftPts: Array<[number, number]> = [];
    const rightPts: Array<[number, number]> = [];

    for (let i = 0; i < pts.length; i++) {
      const t = i / (pts.length - 1);
      const halfW = startHalfW * (1 - t) + endHalfW * t;
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      leftPts.push([pts[i][0] + nx * halfW, pts[i][1] + ny * halfW]);
      rightPts.push([pts[i][0] - nx * halfW, pts[i][1] - ny * halfW]);
    }

    // Subtle 1px paper-thin pale dust lip offset by (+1, +1) for recessed depth (NO yellow glow!)
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + 1, pts[0][1] + 1);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0] + 1, pts[i][1] + 1);
    }
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = 'rgba(235, 222, 200, 0.16)';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // Filled razor-sharp dark rock cleavage crevice
    ctx.beginPath();
    ctx.moveTo(leftPts[0][0], leftPts[0][1]);
    for (let i = 1; i < leftPts.length; i++) {
      ctx.lineTo(leftPts[i][0], leftPts[i][1]);
    }
    const tip = pts[pts.length - 1];
    ctx.lineTo(tip[0], tip[1]);
    for (let i = rightPts.length - 1; i >= 0; i--) {
      ctx.lineTo(rightPts[i][0], rightPts[i][1]);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(14, 10, 7, 0.94)';
    ctx.fill();
  };

  const armCount = stage === 1 ? 5 : stage === 2 ? 6 : 7;
  const maxReach = stage === 1 ? 148 : stage === 2 ? 204 : 232;
  const coreHalfW = stage === 1 ? 1.8 : stage === 2 ? 2.8 : 3.9;

  const drawFracturePath = (
    startX: number,
    startY: number,
    angle: number,
    length: number,
    halfW: number,
    seed: number,
    depth: number,
  ) => {
    const steps = depth === 0 ? 8 : 5;
    const pts: Array<[number, number]> = [[startX, startY]];
    let x = startX;
    let y = startY;
    let dir = angle;

    for (let s = 1; s <= steps; s++) {
      const segLen = (length / steps) * (0.68 + hash2D(s, seed, 701) * 0.64);
      // Sharp angular rock-cleavage kinks
      dir += (hash2D(s, seed, 709) - 0.5) * 0.72;
      x += Math.cos(dir) * segLen;
      y += Math.sin(dir) * segLen;
      pts.push([x, y]);

      // Secondary angular shard forks on stages 2 & 3
      if (depth === 0 && stage >= 2 && (s === 2 || s === 4 || (stage === 3 && s === 6))) {
        const forkSign = hash2D(s, seed, 719) > 0.5 ? 1 : -1;
        const forkAngle = dir + forkSign * (0.45 + hash2D(s, seed, 727) * 0.52);
        const frac = 1 - s / steps;
        drawFracturePath(
          x,
          y,
          forkAngle,
          length * (0.36 + frac * 0.22),
          Math.max(0.9, halfW * frac * 0.75),
          seed * 19 + s * 7,
          1,
        );
      }

      // Tertiary micro-splinters on stage 3
      if (depth === 1 && stage === 3 && s === 2) {
        const microSign = hash2D(s, seed, 743) > 0.5 ? 1 : -1;
        drawFracturePath(
          x,
          y,
          dir + microSign * 0.62,
          length * 0.45,
          Math.max(0.6, halfW * 0.55),
          seed * 23 + s,
          2,
        );
      }
    }

    fillTaperedCrack(pts, halfW, 0.25);
  };

  for (let i = 0; i < armCount; i++) {
    const baseAngle = (i / armCount) * Math.PI * 2 + (hash2D(i, stage, 733) - 0.5) * 0.55;
    const reach = maxReach * (0.70 + hash2D(i, stage, 739) * 0.30);
    drawFracturePath(cx, cy, baseAngle, reach, coreHalfW, i * 37 + stage * 13, 0);
  }

  // Compact jagged dark impact chip at exact center (NO hexagon ring!)
  ctx.beginPath();
  const chipVerts = 7;
  const chipR = stage === 1 ? 4.5 : stage === 2 ? 7.5 : 11.0;
  for (let i = 0; i < chipVerts; i++) {
    const a = (i / chipVerts) * Math.PI * 2;
    const r = chipR * (0.62 + hash2D(i, stage, 761) * 0.65);
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(12, 8, 5, 0.96)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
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
