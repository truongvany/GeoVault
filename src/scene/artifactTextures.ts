/**
 * T4.1 — Procedural CanvasTexture Motif Generator for 24 Vietnamese Historical Artifacts.
 * Cached by key with full `.dispose()` support so switching scenes/modals leaks zero GPU textures.
 */

import * as THREE from 'three';

const artifactTextureCache = new Map<string, THREE.CanvasTexture>();

function createCachedTexture(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeat = false,
): THREE.CanvasTexture {
  const existing = artifactTextureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  artifactTextureCache.set(key, tex);
  return tex;
}

/** 14-point Ngọc Lũ sun star + concentric Lac bird rings on antique bronze. */
export function getNgocLuDrumTexture(): THREE.CanvasTexture {
  return createCachedTexture('ngoc_lu_drum', 256, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, s * 0.5);
    grad.addColorStop(0, '#B5944E');
    grad.addColorStop(0.55, '#7E6332');
    grad.addColorStop(0.85, '#4A6B5C');
    grad.addColorStop(1, '#365447');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Concentric rings
    ctx.strokeStyle = '#DFC47B';
    ctx.lineWidth = 2;
    for (const r of [34, 52, 74, 96, 114]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 14-point central sun star
    ctx.fillStyle = '#F3DA92';
    ctx.beginPath();
    const rays = 14;
    for (let i = 0; i < rays * 2; i++) {
      const a = (i * Math.PI) / rays;
      const r = i % 2 === 0 ? 32 : 12;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // Stylized Lac birds flying counter-clockwise
    ctx.strokeStyle = '#EBD38F';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      const bx = cx + Math.cos(a) * 85;
      const by = cy + Math.sin(a) * 85;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.moveTo(-2, -6);
      ctx.lineTo(2, 0);
      ctx.lineTo(-2, 6);
      ctx.stroke();
      ctx.restore();
    }
  });
}

/** Geometric spiral & war-boat band texture for Đông Sơn bronze jars/axes. */
export function getDongSonBandTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'dong_son_band',
    256,
    (ctx, s) => {
      ctx.fillStyle = '#6D562E';
      ctx.fillRect(0, 0, s, s);
      // Verdigris patina bands
      ctx.fillStyle = 'rgba(61, 107, 94, 0.45)';
      ctx.fillRect(0, 0, s, 44);
      ctx.fillRect(0, s - 48, s, 48);

      ctx.strokeStyle = '#D8BE78';
      ctx.lineWidth = 2;
      for (const y of [48, 92, 164, 208]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      // Sawtooth & circle-dot motifs
      for (let x = 8; x < s; x += 24) {
        ctx.beginPath();
        ctx.arc(x, 70, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 10, 128);
        ctx.lineTo(x, 114);
        ctx.lineTo(x + 10, 128);
        ctx.stroke();
      }
    },
    true,
  );
}

/** Cobalt-blue floral chrysanthemum & lotus petal motif for Chu Đậu porcelain. */
export function getChuDauPorcelainTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'chu_dau_porcelain',
    256,
    (ctx, s) => {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, s, s);

      ctx.strokeStyle = '#1D4ED8';
      ctx.fillStyle = '#2563EB';
      ctx.lineWidth = 3;

      // Neck lotus band
      for (let x = 16; x < s; x += 32) {
        ctx.beginPath();
        ctx.ellipse(x, 28, 12, 20, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Main floral chrysanthemum scrolls
      for (let x = 32; x < s; x += 64) {
        const y = 128;
        for (let p = 0; p < 8; p++) {
          const a = (p * Math.PI) / 4;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * 16, y + Math.sin(a) * 16, 9, 5, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#EFF6FF';
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2563EB';
      }

      // Horizontal cobalt borders
      for (const y of [58, 66, 194, 202]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }

      // Foot lotus petals
      for (let x = 12; x < s; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x - 10, s);
        ctx.quadraticCurveTo(x, 210, x + 10, s);
        ctx.stroke();
      }
    },
    true,
  );
}

/** Imperial silk scroll texture with golden dragon silhouette, clouds & crimson seal. */
export function getImperialScrollTexture(): THREE.CanvasTexture {
  return createCachedTexture('imperial_scroll', 256, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#FEF3C7');
    grad.addColorStop(0.5, '#FDE68A');
    grad.addColorStop(1, '#F5D08A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Inner brocade border
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, s - 24, s - 24);
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, s - 40, s - 40);

    // Stylized golden dragon curve
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(42, 180);
    ctx.bezierCurveTo(85, 110, 125, 200, 170, 115);
    ctx.bezierCurveTo(195, 70, 210, 95, 216, 76);
    ctx.stroke();

    // Sun pearl
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(204, 58, 12, 0, Math.PI * 2);
    ctx.fill();

    // Imperial crimson square seal stamp
    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(36, 36, 32, 32);
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2;
    ctx.strokeRect(41, 41, 22, 22);
  });
}

/** Chăm Pa sandstone relief frieze texture for Trà Kiệu altar & Garuda stele. */
export function getChampaReliefTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'champa_relief',
    256,
    (ctx, s) => {
      ctx.fillStyle = '#C9A47B';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#7C5A38';
      ctx.lineWidth = 4;
      for (let x = 20; x < s; x += 44) {
        ctx.beginPath();
        ctx.arc(x + 16, 128, 16, Math.PI, 0);
        ctx.lineTo(x + 32, 210);
        ctx.lineTo(x, 210);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.fillStyle = '#A67C52';
      ctx.fillRect(0, 0, s, 28);
      ctx.fillRect(0, s - 28, s, 28);
    },
    true,
  );
}

/** Gò Sành brown ash-glaze stoneware texture. */
export function getGoSanhGlazeTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'go_sanh_glaze',
    128,
    (ctx, s) => {
      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, '#5C2A12');
      grad.addColorStop(0.45, '#8A4A1F');
      grad.addColorStop(0.8, '#A16207');
      grad.addColorStop(1, '#57361E');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      ctx.strokeStyle = 'rgba(254, 243, 199, 0.22)';
      ctx.lineWidth = 2;
      for (let y = 32; y < s - 20; y += 22) {
        ctx.beginPath();
        for (let x = 0; x <= s; x += 8) {
          const wy = y + Math.sin(x * 0.2) * 3;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    },
    true,
  );
}

/** Trần celadon green lotus dish texture. */
export function getCeladonLotusTexture(): THREE.CanvasTexture {
  return createCachedTexture('celadon_lotus', 256, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, s * 0.5);
    grad.addColorStop(0, '#A7F3D0');
    grad.addColorStop(0.65, '#34D399');
    grad.addColorStop(1, '#047857');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    ctx.strokeStyle = '#ECFDF5';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, -56, 14, 34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** Thái Bình Hưng Bảo bronze coin face texture. */
export function getThaiBinhCoinTexture(): THREE.CanvasTexture {
  return createCachedTexture('thai_binh_coin', 256, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    ctx.fillStyle = '#7C5D32';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#C9A45C';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    // Central square rim
    ctx.lineWidth = 6;
    ctx.strokeRect(cx - 32, cy - 32, 64, 64);

    // 4 embossed calligraphic characters
    ctx.fillStyle = '#E7CF91';
    ctx.font = 'bold 34px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('太', cx, 46);
    ctx.fillText('平', cx, s - 46);
    ctx.fillText('興', s - 46, cy);
    ctx.fillText('寶', 46, cy);
  });
}

export function disposeArtifactTextureCache(): void {
  for (const tex of artifactTextureCache.values()) {
    tex.dispose();
  }
  artifactTextureCache.clear();
}
