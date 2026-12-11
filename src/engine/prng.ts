/**
 * T1.1 — Deterministic Seeded PRNG (Mulberry32) & 3D Gradient Noise + FBM.
 * Track A Pure TypeScript: ZERO Three.js, ZERO DOM, ZERO Math.random().
 */

export type Rng = () => number;

/**
 * Deterministic 32-bit PRNG (Mulberry32) returning floats in [0, 1).
 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Avalanche-mixes a base seed with an integer salt so independent subsystems
 * (strata, caves, chests) receive uncorrelated deterministic streams.
 */
export function hashSeed(baseSeed: number, salt: number): number {
  let x = ((baseSeed >>> 0) ^ Math.imul(salt >>> 0, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35) >>> 0;
  x ^= x >>> 16;
  return x >>> 0;
}

/**
 * Deterministic uniform float in [min, max).
 */
export function randRange(rng: Rng, min: number, max: number): number {
  return min + rng() * (max - min);
}

/**
 * Deterministic uniform integer in [minInclusive, maxInclusive].
 */
export function randInt(rng: Rng, minInclusive: number, maxInclusive: number): number {
  const lo = Math.ceil(Math.min(minInclusive, maxInclusive));
  const hi = Math.floor(Math.max(minInclusive, maxInclusive));
  if (lo >= hi) return lo;
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export interface Noise3D {
  /** Returns deterministic smooth 3D gradient noise in [-1, 1]. */
  sample(x: number, y: number, z: number): number;
  /** Returns deterministic smooth 3D noise remapped to [0, 1]. */
  sample01(x: number, y: number, z: number): number;
  /** Normalized Fractal Brownian Motion in [-1, 1]. */
  fbm(
    x: number,
    y: number,
    z: number,
    octaves?: number,
    lacunarity?: number,
    gain?: number,
  ): number;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(t: number, a: number, b: number): number {
  return a + t * (b - a);
}

function grad3(hash: number, x: number, y: number, z: number): number {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}

/**
 * Creates a deterministic 3D Improved Perlin Gradient Noise sampler seeded via Mulberry32.
 */
export function createNoise3D(seed: number): Noise3D {
  const rng = mulberry32(seed);
  const perm = new Uint8Array(512);

  for (let i = 0; i < 256; i++) {
    perm[i] = i;
  }

  // Deterministic Fisher-Yates shuffle
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }

  for (let i = 0; i < 256; i++) {
    perm[i + 256] = perm[i];
  }

  function sample(x: number, y: number, z: number): number {
    const fx = Math.floor(x);
    const fy = Math.floor(y);
    const fz = Math.floor(z);

    const X = fx & 255;
    const Y = fy & 255;
    const Z = fz & 255;

    const rx = x - fx;
    const ry = y - fy;
    const rz = z - fz;

    const u = fade(rx);
    const v = fade(ry);
    const w = fade(rz);

    const A = perm[X] + Y;
    const AA = perm[A] + Z;
    const AB = perm[A + 1] + Z;
    const B = perm[X + 1] + Y;
    const BA = perm[B] + Z;
    const BB = perm[B + 1] + Z;

    const res = lerp(
      w,
      lerp(
        v,
        lerp(u, grad3(perm[AA], rx, ry, rz), grad3(perm[BA], rx - 1, ry, rz)),
        lerp(u, grad3(perm[AB], rx, ry - 1, rz), grad3(perm[BB], rx - 1, ry - 1, rz)),
      ),
      lerp(
        v,
        lerp(u, grad3(perm[AA + 1], rx, ry, rz - 1), grad3(perm[BA + 1], rx - 1, ry, rz - 1)),
        lerp(
          u,
          grad3(perm[AB + 1], rx, ry - 1, rz - 1),
          grad3(perm[BB + 1], rx - 1, ry - 1, rz - 1),
        ),
      ),
    );

    return res < -1 ? -1 : res > 1 ? 1 : res;
  }

  function sample01(x: number, y: number, z: number): number {
    const v = sample(x, y, z) * 0.5 + 0.5;
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function fbm(
    x: number,
    y: number,
    z: number,
    octaves = 3,
    lacunarity = 2.0,
    gain = 0.5,
  ): number {
    let sum = 0;
    let amp = 1.0;
    let freq = 1.0;
    let ampSum = 0;

    for (let i = 0; i < octaves; i++) {
      sum += amp * sample(x * freq, y * freq, z * freq);
      ampSum += amp;
      amp *= gain;
      freq *= lacunarity;
    }

    if (ampSum <= 0) return 0;
    const normalized = sum / ampSum;
    return normalized < -1 ? -1 : normalized > 1 ? 1 : normalized;
  }

  return { sample, sample01, fbm };
}
