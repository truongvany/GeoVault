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

const STRATA_DETAIL_ATLAS_KEY = 'strata_detail_atlas_v3_1024';
const STRATA_BUMP_ATLAS_KEY = 'strata_bump_atlas_v3_1024';
const CLAY_SHELL_COLOR_KEY = 'clay_shell_color_v1';
const CLAY_SHELL_BUMP_KEY = 'clay_shell_bump_v1';

/**
 * Generates both high-resolution 1024×1024 2×2 Photorealistic Strata Atlases (512×512 per stratum):
 * Distinct geological micro-relief across all 4 diggable strata with periodic tileable continuity:
 * - (0,0) Top-Left:     Alluvial Sand (fine sandy grain, quartz grit, fluvial/wind sediment ripples)
 * - (1,0) Top-Right:    Rammed Earth (compacted horizontal sedimentary layers + weathered staggered brick courses)
 * - (0,1) Bottom-Left:  Ancient Limestone (blocky fractured karst limestone ledges, stepped rock joints & pores)
 * - (1,1) Bottom-Right: Sealed Monolith (faceted dark-obsidian basalt cleavage planes + delicate crystalline veins)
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
      // (0,0) Alluvial Sand: fine warm sandy silt, crisp quartz grains & sediment ripple laminations
      // ------------------------------------------------------------------
      {
        const macro = tileFbm2D(u, v, 4, 101);
        const streakWarp = (macro - 0.5) * 0.16;
        const ripple = Math.sin((v * 11.0 + u * 0.6 + streakWarp) * Math.PI * 2) * 0.5 + 0.5;
        const microRipple = Math.sin((v * 28.0 - u * 1.0 + streakWarp * 2.0) * Math.PI * 2) * 0.5 + 0.5;
        const grit = tileNoise2D(u, v, 64, 113);
        const fineGrain = tileNoise2D(u, v, 128, 127);
        const ultraGrain = tileNoise2D(u, v, 256, 137);
        const pebble = tileNoise2D(u, v, 32, 131);

        const isQuartz = fineGrain > 0.89 && ultraGrain > 0.58;
        const isDarkSpeck = pebble < 0.085;

        const lum =
          0.66 +
          (macro - 0.5) * 0.18 +
          (ripple - 0.5) * 0.14 +
          (grit - 0.5) * 0.17 +
          (fineGrain - 0.5) * 0.13 +
          (ultraGrain - 0.5) * 0.08;
        const r = lum * 1.06 + (isQuartz ? 0.14 : 0) - (isDarkSpeck ? 0.13 : 0);
        const g = lum * 0.99 + (isQuartz ? 0.12 : 0) - (isDarkSpeck ? 0.14 : 0);
        const b = lum * 0.85 + (isQuartz ? 0.09 : 0) - (isDarkSpeck ? 0.15 : 0);
        const h =
          0.44 +
          (macro - 0.5) * 0.22 +
          (ripple - 0.5) * 0.22 +
          (microRipple - 0.5) * 0.09 +
          (grit - 0.5) * 0.26 +
          (fineGrain - 0.5) * 0.22 +
          (ultraGrain - 0.5) * 0.12 +
          (isQuartz ? 0.10 : 0) -
          (isDarkSpeck ? 0.09 : 0);

        writePixel(tx, ty, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (1,0) Rammed Earth: compacted horizontal earth strata + weathered ancient brick layers
      // ------------------------------------------------------------------
      {
        const macroWarp = (tileFbm2D(u, v, 4, 211) - 0.5) * 0.075;
        const vStrat = v + macroWarp;
        // Distinct compacted horizontal rammed-earth bands (periodic integer counts: 8 & 16 bands/tile)
        const bandPhase = ((vStrat * 8.0) % 1 + 1) % 1;
        const bandIndex = Math.floor(vStrat * 8.0 + 16) % 8;
        const bandTone = hash2D(bandIndex, 3, 229);
        const seamDistH = Math.min(bandPhase, 1.0 - bandPhase);
        const horizSeam = 1.0 - smoothstep(0.018, 0.075, seamDistH);

        // Staggered weathered ancient brick/terracotta joints embedded in compacted earth courses
        const brickRowOffset = (bandIndex % 2) * 0.5;
        const brickU = ((u * 4.0 + brickRowOffset + (tileFbm2D(u, v, 8, 217) - 0.5) * 0.08) % 1 + 1) % 1;
        const brickCol = Math.floor(u * 4.0 + brickRowOffset + 8) % 4;
        const brickCellHash = hash2D(brickCol, bandIndex, 239);
        // Only ~55% of cells have exposed weathered brick faces; the rest stay compacted earth
        const isBrickCourse = smoothstep(0.38, 0.58, brickCellHash);
        const seamDistV = Math.min(brickU, 1.0 - brickU);
        const vertJoint = (1.0 - smoothstep(0.014, 0.055, seamDistV)) * isBrickCourse;
        const jointRecess = clamp01(horizSeam * 0.85 + vertJoint * 0.72);

        const layerFbm = tileFbm2D(u, vStrat, 6, 223);
        const soilMacro = tileFbm2D(u, v, 8, 233);
        const soilGrit = tileNoise2D(u, v, 64, 241);
        const microPit = tileNoise2D(u, v, 128, 251);

        const fleck = tileNoise2D(u, v, 48, 263);
        const isRedClay = fleck > 0.86 || (isBrickCourse > 0.6 && soilGrit > 0.45);
        const isPaleLime = microPit > 0.93 && gritCheck(u, v);

        const baseLum =
          0.56 +
          (bandTone - 0.5) * 0.16 +
          (layerFbm - 0.5) * 0.24 +
          (soilMacro - 0.5) * 0.20 +
          (soilGrit - 0.5) * 0.18 +
          (microPit - 0.5) * 0.09;
        const lum = baseLum * (1.0 - jointRecess * 0.36);

        let r = lum * (1.07 + isBrickCourse * 0.08);
        let g = lum * (0.92 - isBrickCourse * 0.05);
        let b = lum * (0.78 - isBrickCourse * 0.07);

        if (isRedClay && jointRecess < 0.35) {
          const blend = isBrickCourse > 0.6 ? 0.34 : 0.55;
          r = r * (1 - blend) + 0.86 * lum * 1.28 * blend;
          g = g * (1 - blend) + 0.52 * lum * 1.20 * blend;
          b = b * (1 - blend) + 0.38 * lum * 1.15 * blend;
        } else if (isPaleLime) {
          r = 0.88;
          g = 0.83;
          b = 0.73;
        }

        const faceRelief =
          0.54 +
          (bandTone - 0.5) * 0.18 +
          isBrickCourse * 0.12 +
          (layerFbm - 0.5) * 0.22 +
          (soilGrit - 0.5) * 0.22 -
          (microPit < 0.14 ? 0.16 : 0);
        const h = faceRelief * (1.0 - jointRecess * 0.62) + 0.14 * jointRecess;

        writePixel(tx + tileSize, ty, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (0,1) Ancient Limestone: blocky fractured karst limestone relief, stepped bedding & rock joints
      // ------------------------------------------------------------------
      {
        const rockBroad = tileFbm2D(u, v, 4, 311);
        const rockMid = tileFbm2D(u + 0.19, v + 0.37, 10, 331);
        const warpU = (rockBroad - 0.5) * 0.14 + (rockMid - 0.5) * 0.05;
        const warpV = (tileFbm2D(u + 0.53, v + 0.11, 5, 347) - 0.5) * 0.12;

        // Blocky fractured limestone strata courses (4 horizontal bedding ledges × 3 staggered rock blocks)
        const vCourse = ((v + warpV) * 4.0 % 1 + 1) % 1;
        const rowId = Math.floor((v + warpV) * 4.0 + 8) % 4;
        const uShift = (rowId * 0.37) % 1;
        const uBlock = (((u + warpU) * 3.0 + uShift) % 1 + 1) % 1;
        const colId = Math.floor((u + warpU) * 3.0 + uShift + 6) % 3;
        const blockHeightBias = (hash2D(colId, rowId, 383) - 0.5) * 0.24;
        const blockToneBias = (hash2D(colId, rowId, 389) - 0.5) * 0.14;

        // Beveled stone block edges & deep stepped fracture joints
        const edgeV = Math.min(vCourse, 1.0 - vCourse);
        const edgeU = Math.min(uBlock, 1.0 - uBlock);
        const bedJoint = 1.0 - smoothstep(0.015, 0.068, edgeV);
        const crossJoint = 1.0 - smoothstep(0.012, 0.056, edgeU);
        const bevelV = smoothstep(0.025, 0.13, edgeV);
        const bevelU = smoothstep(0.022, 0.11, edgeU);
        const blockBevel = bevelV * bevelU;

        // Secondary diagonal hairline karst fractures via ridged fBM
        const ridge1 = Math.abs(tileFbm2D(u + warpU * 0.5, v + warpV * 0.5, 6, 367) - 0.5);
        const ridge2 = Math.abs(tileFbm2D(u + 0.41, v + 0.23, 14, 379) - 0.5);
        const hairlineFracture =
          (1.0 - smoothstep(0.006, 0.026, ridge1)) * 0.52 +
          (1.0 - smoothstep(0.005, 0.020, ridge2)) * 0.28;
        const crevice = clamp01(Math.max(bedJoint * 0.92, crossJoint * 0.80) + hairlineFracture * 0.55);

        const mineralSpeckle = tileNoise2D(u, v, 96, 353);
        const finePore = tileNoise2D(u, v, 128, 359);
        const pit = finePore < 0.12 ? 0.16 : 0.0;
        const calciteGlint = mineralSpeckle > 0.91 ? 0.12 : 0.0;

        const baseLum =
          0.65 +
          blockToneBias +
          (rockBroad - 0.5) * 0.24 +
          (rockMid - 0.5) * 0.20 +
          (mineralSpeckle - 0.5) * 0.15 -
          pit +
          calciteGlint;
        // Subtle light-catching chipped highlight right along the top bevel lip of limestone blocks
        const lipHighlight = (1.0 - bevelV) * smoothstep(0.015, 0.045, edgeV) * 0.08;
        const lum = (baseLum + lipHighlight) * (1.0 - crevice * 0.52);

        const warmTint = smoothstep(0.42, 0.80, rockBroad);
        const r = lum * (1.00 + warmTint * 0.05);
        const g = lum * (0.98 + warmTint * 0.01);
        const b = lum * (0.94 - warmTint * 0.05);

        const blockSurfaceH =
          0.56 +
          blockHeightBias +
          (rockBroad - 0.5) * 0.22 +
          (rockMid - 0.5) * 0.24 +
          (mineralSpeckle - 0.5) * 0.16 -
          pit * 1.15;
        const h =
          blockSurfaceH * (0.45 + 0.55 * blockBevel) * (1.0 - crevice * 0.72) +
          0.08 * crevice;

        writePixel(tx, ty + tileSize, r, g, b, h);
      }

      // ------------------------------------------------------------------
      // (1,1) Sealed Monolith: faceted dark-obsidian basalt cleavage planes + crystalline veins
      // ------------------------------------------------------------------
      {
        const basaltBroad = tileFbm2D(u, v, 5, 401);
        const basaltMid = tileFbm2D(u + 0.27, v + 0.13, 14, 419);
        const mineralGrain = tileNoise2D(u, v, 96, 431);
        const fineGrain = tileNoise2D(u, v, 128, 439);

        // Faceted basalt cleavage planes: sharp ridged fold planes so fragment normals catch crisp light facets
        const foldA = Math.abs(tileFbm2D(u * 1.0 + v * 0.5, v - u * 0.5, 6, 467) - 0.5) * 2.0;
        const foldB = Math.abs(tileFbm2D(u * 1.0 - v * 0.5 + 0.31, v + u * 0.5 + 0.17, 10, 479) - 0.5) * 2.0;
        const facetTerrace = Math.floor(clamp01(foldA * 0.62 + foldB * 0.38) * 5.0) / 5.0;
        const facetSlope = (foldA - foldB) * 0.5;
        // Micro-anisotropic conchoidal obsidian striations
        const striation =
          Math.sin(((u * 18.0 + v * 12.0) + (basaltBroad - 0.5) * 2.4) * Math.PI * 2) * 0.5 + 0.5;

        // Delicate luminous crystalline veins along cleavage seams
        const veinField1 = Math.abs(tileFbm2D(u + (basaltBroad - 0.5) * 0.12, v, 4, 449) - 0.5);
        const veinField2 = Math.abs(tileFbm2D(u + 0.33, v + 0.57, 9, 461) - 0.5);
        const vein = clamp01(
          (1.0 - smoothstep(0.004, 0.016, veinField1)) * 0.94 +
            (1.0 - smoothstep(0.003, 0.011, veinField2)) * 0.44,
        );

        const darkBase =
          0.38 +
          (facetTerrace - 0.5) * 0.18 +
          facetSlope * 0.14 +
          (basaltBroad - 0.5) * 0.18 +
          (basaltMid - 0.5) * 0.14 +
          (striation - 0.5) * 0.08 +
          (mineralGrain - 0.5) * 0.12 +
          (fineGrain - 0.5) * 0.07;
        const slateR = darkBase * 0.82;
        const slateG = darkBase * 0.89;
        const slateB = darkBase * 1.04;

        const veinCore = smoothstep(0.45, 0.95, vein);
        const veinR = 0.62 + veinCore * 0.34;
        const veinG = 0.92 + veinCore * 0.08;
        const veinB = 1.0;

        const r = slateR * (1.0 - vein) + veinR * vein;
        const g = slateG * (1.0 - vein) + veinG * vein;
        const b = slateB * (1.0 - vein) + veinB * vein;
        const h = clamp01(
          0.44 +
            (facetTerrace - 0.5) * 0.34 +
            facetSlope * 0.28 +
            (basaltMid - 0.5) * 0.18 +
            (striation - 0.5) * 0.10 +
            (mineralGrain - 0.5) * 0.12 +
            vein * 0.28,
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
 * Renders a single 512×512 rock fracture damage stage (1..4 -> 25%, 50%, 75%, 95%)
 * into a 2D canvas context with:
 * - Jagged charcoal-black fissure cores (`#0A0705`) tapered to razor tips
 * - Recessed soft ambient-occlusion lip immediately hugging the fissure
 * - Subtle chipped pale-stone bevel highlight along the upper-left edge so cracks read as carved INTO rock
 * - Smooth organic radial perimeter fade so ZERO square quad edges can ever appear
 */
function renderRockFractureTile(
  ctx: CanvasRenderingContext2D,
  tileSize: number,
  stage: 1 | 2 | 3 | 4,
): void {
  ctx.clearRect(0, 0, tileSize, tileSize);

  const cx = tileSize * 0.5;
  const cy = tileSize * 0.5;

  const fillTaperedFissure = (
    pts: readonly [number, number][],
    startHalfW: number,
    endHalfW: number,
    bevelAlpha: number,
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

    // 1. Subtle recessed dark ambient-occlusion shadow hugging the fissure edge
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = 'rgba(10, 7, 5, 0.24)';
    ctx.lineWidth = Math.max(2.5, startHalfW * 2.5);
    ctx.stroke();

    // 2. Subtle chipped pale-stone bevel highlight along one edge (carved-into-rock depth, ZERO yellow)
    ctx.beginPath();
    ctx.moveTo(pts[0][0] - 1.4, pts[0][1] - 1.4);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0] - 1.4, pts[i][1] - 1.4);
    }
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = `rgba(226, 218, 206, ${bevelAlpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(1.0, startHalfW * 0.65);
    ctx.stroke();

    // 3. Tapered jagged charcoal-black fissure core (#0A0705)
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
    ctx.fillStyle = '#0A0705';
    ctx.fill();
  };

  // Progressive 4-stage fracture geometry (25% / 50% / 75% / 95%)
  const armCount = stage === 1 ? 5 : stage === 2 ? 6 : stage === 3 ? 7 : 8;
  const maxReach = stage === 1 ? 116 : stage === 2 ? 162 : stage === 3 ? 198 : 226;
  const coreHalfW = stage === 1 ? 1.8 : stage === 2 ? 2.7 : stage === 3 ? 3.8 : 5.2;
  const bevelAlpha = stage === 1 ? 0.22 : stage === 2 ? 0.26 : stage === 3 ? 0.30 : 0.34;

  const armMidPoints: Array<[number, number]> = [];

  const drawFracturePath = (
    startX: number,
    startY: number,
    angle: number,
    length: number,
    halfW: number,
    seed: number,
    depth: number,
  ) => {
    const steps = depth === 0 ? 8 : depth === 1 ? 5 : 4;
    const pts: Array<[number, number]> = [[startX, startY]];
    let x = startX;
    let y = startY;
    let dir = angle;

    for (let s = 1; s <= steps; s++) {
      const segLen = (length / steps) * (0.66 + hash2D(s, seed, 701) * 0.64);
      dir += (hash2D(s, seed, 709) - 0.5) * (depth === 0 ? 0.78 : 0.88);
      x += Math.cos(dir) * segLen;
      y += Math.sin(dir) * segLen;
      pts.push([x, y]);

      if (depth === 0 && s === 3) {
        armMidPoints.push([x, y]);
      }

      // Secondary angular shard forks from stage 2 upward
      if (
        depth === 0 &&
        stage >= 2 &&
        (s === 2 || s === 4 || (stage >= 3 && s === 5) || (stage === 4 && s === 6))
      ) {
        const forkSign = hash2D(s, seed, 719) > 0.5 ? 1 : -1;
        const forkAngle = dir + forkSign * (0.44 + hash2D(s, seed, 727) * 0.56);
        const frac = 1 - s / steps;
        drawFracturePath(
          x,
          y,
          forkAngle,
          length * (0.34 + frac * 0.26),
          Math.max(0.85, halfW * frac * 0.74),
          seed * 19 + s * 7,
          1,
        );
      }

      // Tertiary splinter fractures on stages 3 & 4
      if (depth === 1 && stage >= 3 && (s === 2 || (stage === 4 && s === 3))) {
        const microSign = hash2D(s, seed, 743) > 0.5 ? 1 : -1;
        drawFracturePath(
          x,
          y,
          dir + microSign * (0.55 + hash2D(s, seed, 751) * 0.35),
          length * (stage === 4 ? 0.52 : 0.42),
          Math.max(0.55, halfW * 0.54),
          seed * 23 + s,
          2,
        );
      }
    }

    fillTaperedFissure(pts, halfW, 0.22, bevelAlpha * (depth === 0 ? 1.0 : 0.78));
  };

  for (let i = 0; i < armCount; i++) {
    const baseAngle = (i / armCount) * Math.PI * 2 + (hash2D(i, stage, 733) - 0.5) * 0.52;
    const reach = maxReach * (0.72 + hash2D(i, stage, 739) * 0.28);
    drawFracturePath(cx, cy, baseAngle, reach, coreHalfW, i * 37 + stage * 13, 0);
  }

  // Cross-fracture shard bridges on stages 3 & 4 (creates realistic separating rock polygons)
  if (stage >= 3 && armMidPoints.length >= 3) {
    const bridgeCount = stage === 3 ? 3 : armMidPoints.length;
    for (let i = 0; i < bridgeCount; i++) {
      const a = armMidPoints[i % armMidPoints.length];
      const b = armMidPoints[(i + 1) % armMidPoints.length];
      const mx = (a[0] + b[0]) * 0.5 + (hash2D(i, stage, 773) - 0.5) * 26;
      const my = (a[1] + b[1]) * 0.5 + (hash2D(i, stage, 787) - 0.5) * 26;
      fillTaperedFissure(
        [a, [mx, my], b],
        stage === 4 ? 2.4 : 1.5,
        stage === 4 ? 1.2 : 0.7,
        bevelAlpha * 0.85,
      );
    }
  }

  // Jagged dark impact pit at exact strike center + chipped pale rim highlight
  const chipVerts = stage === 4 ? 9 : 7;
  const chipR = stage === 1 ? 5.0 : stage === 2 ? 8.5 : stage === 3 ? 13.0 : 18.5;
  const chipPts: Array<[number, number]> = [];
  for (let i = 0; i < chipVerts; i++) {
    const a = (i / chipVerts) * Math.PI * 2;
    const r = chipR * (0.60 + hash2D(i, stage, 761) * 0.65);
    chipPts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }

  // Subtle chipped pale-stone rim on top-left of impact crater
  ctx.beginPath();
  ctx.moveTo(chipPts[0][0] - 1.6, chipPts[0][1] - 1.6);
  for (let i = 1; i < chipPts.length; i++) {
    ctx.lineTo(chipPts[i][0] - 1.6, chipPts[i][1] - 1.6);
  }
  ctx.closePath();
  ctx.strokeStyle = `rgba(226, 218, 206, ${(bevelAlpha * 0.95).toFixed(3)})`;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Deep charcoal-black core cavity (#0A0705)
  ctx.beginPath();
  ctx.moveTo(chipPts[0][0], chipPts[0][1]);
  for (let i = 1; i < chipPts.length; i++) {
    ctx.lineTo(chipPts[i][0], chipPts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = '#0A0705';
  ctx.fill();

  // Organic radial perimeter fade (destination-in) -> guarantees ZERO harsh square quad edges
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const fadeGrad = ctx.createRadialGradient(cx, cy, tileSize * 0.30, cx, cy, tileSize * 0.48);
  fadeGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  fadeGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0.96)');
  fadeGrad.addColorStop(0.88, 'rgba(255, 255, 255, 0.40)');
  fadeGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = fadeGrad;
  ctx.fillRect(0, 0, tileSize, tileSize);
  ctx.restore();
}

/**
 * Creates a fresh uncached 1024×1024 2×2 4-stage progressive dark rock fracture atlas
 * (stages 25% / 50% / 75% / 95% damage) owned by the caller so it can be `.dispose()`d on unmount.
 * - (0,0) Stage 1 (~25% damage)
 * - (1,0) Stage 2 (~50% damage)
 * - (0,1) Stage 3 (~75% damage)
 * - (1,1) Stage 4 (~95% damage)
 */
export function createRockFractureAtlasTexture(): THREE.Texture {
  const tileSize = 512;
  const atlasSize = tileSize * 2;
  const atlasSurface = createCanvas2D(atlasSize);
  const tileSurface = createCanvas2D(tileSize);
  if (!atlasSurface || !tileSurface) {
    return createFallbackDataTexture(10, 7, 5, 220);
  }

  atlasSurface.ctx.clearRect(0, 0, atlasSize, atlasSize);
  const quadrants: ReadonlyArray<{ stage: 1 | 2 | 3 | 4; ox: number; oy: number }> = [
    { stage: 1, ox: 0, oy: 0 },
    { stage: 2, ox: tileSize, oy: 0 },
    { stage: 3, ox: 0, oy: tileSize },
    { stage: 4, ox: tileSize, oy: tileSize },
  ];

  for (const q of quadrants) {
    renderRockFractureTile(tileSurface.ctx, tileSize, q.stage);
    atlasSurface.ctx.drawImage(tileSurface.canvas, q.ox, q.oy);
  }

  const tex = configureAtlasTexture(atlasSurface.canvas, THREE.SRGBColorSpace);
  tex.repeat.set(0.492, 0.492);
  tex.offset.set(0.004, 0.004);
  return tex;
}

/**
 * 512×512 cached single-stage rock-fracture crack decal texture (stages 1..4).
 */
export function getCrackDecalTexture(stage: 1 | 2 | 3 | 4): THREE.Texture {
  const key = `crack_decal_v4_stage_${stage}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const surface = createCanvas2D(size);
  if (!surface) {
    const fallback = createFallbackDataTexture(10, 7, 5, 220);
    textureCache.set(key, fallback);
    return fallback;
  }

  renderRockFractureTile(surface.ctx, size, stage);

  const tex = new THREE.CanvasTexture(surface.canvas);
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
