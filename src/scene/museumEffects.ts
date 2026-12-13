/**
 * Grand National Heritage Museum — Procedural Shaders, Signboards & Marble Textures.
 * Zero external image fetches, zero PointLights, full explicit `.dispose()` registry.
 */

import * as THREE from 'three';
import type { QualityGrade } from '../types/game';

const museumTextureCache = new Map<string, THREE.Texture>();

function createCanvas2D(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function makeFallbackTex(): THREE.DataTexture {
  const data = new Uint8Array([180, 180, 180, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom GLSL Volumetric Spotlight Cone material (AdditiveBlending, Fresnel edge softening,
 * vertical top-to-bottom attenuation, subtle drifting dust-shaft shimmer).
 */
export function createVolumetricBeamMaterial(
  colorHex: string,
  opacity = 0.24,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        // vUv.y = 1.0 at ceiling apex, 0.0 at floor/pedestal base
        float verticalFade = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float topBoost = mix(0.45, 1.15, vUv.y);

        // Soft volumetric edge falloff via view-space Fresnel
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.65);

        // Subtle drifting light-dust shafts inside the cone
        float shaft = 0.88 + 0.12 * sin(vUv.x * 18.84955 + uTime * 0.45) * cos(vUv.y * 8.0 - uTime * 0.35);

        float alpha = verticalFade * topBoost * edge * shaft * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * 512×512 seamless polished black-marble roughness map with delicate golden mineral veins
 * for the Grand Museum reflective floor.
 */
export function getMuseumMarbleRoughnessTexture(): THREE.Texture {
  const key = 'museum_marble_roughness_v1';
  const cached = museumTextureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const surface = createCanvas2D(size, size);
  if (!surface) {
    const fb = makeFallbackTex();
    museumTextureCache.set(key, fb);
    return fb;
  }

  const { canvas, ctx } = surface;
  ctx.fillStyle = '#525252';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile grid grout lines (4×4 polished dark marble slabs)
  ctx.strokeStyle = '#9C9C9C';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const p = (i * size) / 4;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Organic pale marble veins (smoother glossy streaks)
  for (let v = 0; v < 26; v++) {
    let x = ((v * 137) % size);
    let y = ((v * 211) % size);
    ctx.strokeStyle = v % 3 === 0 ? 'rgba(42,42,42,0.45)' : 'rgba(135,135,135,0.28)';
    ctx.lineWidth = 0.8 + (v % 3) * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 14; s++) {
      x += Math.sin(v * 2.1 + s * 0.65) * 26;
      y += 28;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  museumTextureCache.set(key, tex);
  return tex;
}

/**
 * 512×128 engraved museum portal signboard for each of the 3 cultural halls.
 */
export function getHallSignTexture(
  hallKey: string,
  titleVi: string,
  subtitleVi: string,
  accentHex: string,
): THREE.Texture {
  const key = `museum_hall_sign_${hallKey}`;
  const cached = museumTextureCache.get(key);
  if (cached) return cached;

  const surface = createCanvas2D(512, 128);
  if (!surface) {
    const fb = makeFallbackTex();
    museumTextureCache.set(key, fb);
    return fb;
  }

  const { canvas, ctx } = surface;
  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#130F0B');
  grad.addColorStop(0.5, '#1D1610');
  grad.addColorStop(1, '#130F0B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Double engraved bronze border
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.strokeStyle = 'rgba(247, 241, 227, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 14, 484, 100);

  // Corner diamond studs
  ctx.fillStyle = accentHex;
  for (const [cx, cy] of [
    [24, 24],
    [488, 24],
    [24, 104],
    [488, 104],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FEF3C7';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(titleVi, 256, 49);

  ctx.fillStyle = accentHex;
  ctx.font = '600 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitleVi, 256, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  museumTextureCache.set(key, tex);
  return tex;
}

/**
 * 512×192 Grand Rotunda Honor Board showing live X/24 collection progress & Grade S count.
 */
export function createHonorBoardTexture(discoveredCount: number, gradeSCount: number): THREE.CanvasTexture {
  const surface = createCanvas2D(512, 192);
  if (!surface) {
    return new THREE.CanvasTexture(document.createElement('canvas'));
  }

  const { canvas, ctx } = surface;
  const grad = ctx.createLinearGradient(0, 0, 0, 192);
  grad.addColorStop(0, '#18120C');
  grad.addColorStop(1, '#0D0A07');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#D4A359';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, 16, 480, 160);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#D4A359';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('BẢO TÀNG KHẢO CỔ QUỐC GIA · GEOVAULT', 256, 44);

  ctx.fillStyle = '#FEF3C7';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText(`${discoveredCount} / 24 Cổ Vật`, 256, 98);

  // Progress bar
  const barX = 76;
  const barY = 128;
  const barW = 360;
  const barH = 10;
  ctx.fillStyle = '#292524';
  ctx.fillRect(barX, barY, barW, barH);
  const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  fillGrad.addColorStop(0, '#D97706');
  fillGrad.addColorStop(1, '#2DD4BF');
  ctx.fillStyle = fillGrad;
  ctx.fillRect(barX, barY, Math.round((discoveredCount / 24) * barW), barH);

  ctx.fillStyle = '#FBBF24';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(`★ ${gradeSCount} Bảo Vật Đạt Hạng S · Bấm [E] trước tủ kính để giám định`, 256, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 256×96 engraved bronze museum plaque mounted on the front face of each pedestal.
 */
export function getPedestalPlaqueTexture(
  artifactId: string,
  nameVi: string,
  grade: QualityGrade | null,
): THREE.Texture {
  const key = `plaque_${artifactId}_${grade ?? 'locked'}`;
  const cached = museumTextureCache.get(key);
  if (cached) return cached;

  const surface = createCanvas2D(256, 96);
  if (!surface) {
    const fb = makeFallbackTex();
    museumTextureCache.set(key, fb);
    return fb;
  }

  const { canvas, ctx } = surface;
  ctx.fillStyle = grade ? '#1B140C' : '#121110';
  ctx.fillRect(0, 0, 256, 96);

  ctx.strokeStyle = grade === 'S' ? '#FBBF24' : grade ? '#B4833E' : '#44403C';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const displayTitle = grade ? nameVi : 'Hiện Vật Chưa Khai Quật';
  const trimmed = displayTitle.length > 22 ? `${displayTitle.slice(0, 21)}…` : displayTitle;

  ctx.fillStyle = grade ? '#FEF3C7' : '#78716C';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(trimmed, 128, 36);

  ctx.fillStyle = grade === 'S' ? '#FBBF24' : grade === 'A' ? '#2DD4BF' : grade ? '#D6D3D1' : '#57534E';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(
    grade ? `★ HẠNG ${grade} · [E] GIÁM ĐỊNH` : 'CHƯA TÌM THẤY',
    128,
    68,
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  museumTextureCache.set(key, tex);
  return tex;
}

export function disposeMuseumEffectTextures(): void {
  for (const tex of museumTextureCache.values()) {
    tex.dispose();
  }
  museumTextureCache.clear();
}
