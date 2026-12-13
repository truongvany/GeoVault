/**
 * T4.1 — Procedural CanvasTexture Motif Generator for 24 Vietnamese Historical Artifacts.
 * Cached by key with full `.dispose()` support so switching scenes/modals leaks zero GPU textures.
 */

import * as THREE from 'three';

const artifactTextureCache = new Map<string, THREE.CanvasTexture>();

function createCachedTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options?: { repeat?: boolean; colorSpace?: THREE.ColorSpace },
): THREE.CanvasTexture {
  const existing = artifactTextureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options?.colorSpace ?? THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  if (options?.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  artifactTextureCache.set(key, tex);
  return tex;
}

/** Deterministic PRNG for authentic micro-cast bronze pitting & patina mottling. */
function drumRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Draws a single historically-inspired Đông Sơn Lạc Bird flying counter-clockwise
 * (long beak, crested head plume, outstretched arched wings, forked tail).
 */
function drawLacBird(
  ctx: CanvasRenderingContext2D,
  r: number,
  scale: number,
  strokeCol: string,
  fillCol: string,
  shadowCol: string,
): void {
  // Subtle recessed groove / patina halo behind raised relief
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawSilhouette = (lineW: number, stroke: string, fill: string) => {
    ctx.strokeStyle = stroke;
    ctx.fillStyle = fill;
    ctx.lineWidth = lineW;

    // Slender elongated body + long pointed beak pointing left (-X = counter-clockwise tangent)
    ctx.beginPath();
    ctx.moveTo(-24 * scale, -1 * scale); // beak tip
    ctx.lineTo(-10 * scale, -3.5 * scale); // upper head
    ctx.quadraticCurveTo(0, -5.5 * scale, 11 * scale, -2 * scale); // back
    ctx.lineTo(24 * scale, -6.5 * scale); // upper forked tail
    ctx.lineTo(15 * scale, 0); // tail notch
    ctx.lineTo(24 * scale, 5.5 * scale); // lower forked tail
    ctx.lineTo(10 * scale, 2.5 * scale); // belly
    ctx.quadraticCurveTo(-2 * scale, 3 * scale, -10 * scale, 1.5 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swept-back head crest plume
    ctx.beginPath();
    ctx.moveTo(-10 * scale, -3.5 * scale);
    ctx.quadraticCurveTo(-5 * scale, -11 * scale, 3 * scale, -10 * scale);
    ctx.stroke();

    // Upper outstretched wing
    ctx.beginPath();
    ctx.moveTo(-4 * scale, -3 * scale);
    ctx.quadraticCurveTo(2 * scale, -16 * scale, 13 * scale, -14 * scale);
    ctx.quadraticCurveTo(7 * scale, -9 * scale, 4 * scale, -2.5 * scale);
    ctx.fill();
    ctx.stroke();

    // Lower outstretched wing
    ctx.beginPath();
    ctx.moveTo(-3 * scale, 2 * scale);
    ctx.quadraticCurveTo(3 * scale, 15 * scale, 14 * scale, 13 * scale);
    ctx.quadraticCurveTo(7 * scale, 8 * scale, 4 * scale, 2 * scale);
    ctx.fill();
    ctx.stroke();
  };

  ctx.translate(0, -r);
  drawSilhouette(4.2 * scale, shadowCol, shadowCol);
  drawSilhouette(1.8 * scale, strokeCol, fillCol);
  ctx.restore();
}

/**
 * Shared 1024×1024 Ngọc Lũ Heger I tympanum renderer used in lockstep for both
 * Albedo (`isBump = false`) and Relief Bump (`isBump = true`).
 */
function drawNgocLuTympanum(ctx: CanvasRenderingContext2D, s: number, isBump: boolean): void {
  const cx = s / 2;
  const cy = s / 2;
  const R = s * 0.486;
  const rand = drumRand(14180);

  const raisedGold = isBump ? '#E8E8E8' : '#D5AA5B';
  const brightGold = isBump ? '#FFFFFF' : '#E8C578';
  const midBronze = isBump ? '#A6A6A6' : '#9E7432';
  const grooveCol = isBump ? '#1A1A1A' : '#264E43';
  const deepGroove = isBump ? '#101010' : '#1E3C34';

  // 1. Base antique bronze surface / mid-recessed bump field
  if (isBump) {
    ctx.fillStyle = '#4C4C4C';
    ctx.fillRect(0, 0, s, s);
  } else {
    const bg = ctx.createRadialGradient(cx, cy, R * 0.04, cx, cy, R * 1.03);
    bg.addColorStop(0.0, '#A57E3B');
    bg.addColorStop(0.24, '#7E5E2A');
    bg.addColorStop(0.54, '#6A5127');
    bg.addColorStop(0.76, '#4F492C');
    bg.addColorStop(0.92, '#355346');
    bg.addColorStop(1.0, '#274439');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, s, s);

    // Organic aged verdigris patina pools & dark bronze mottling
    for (let i = 0; i < 64; i++) {
      const a = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * R * 0.96;
      const pr = 18 + rand() * 58;
      const px = cx + Math.cos(a) * dist;
      const py = cy + Math.sin(a) * dist;
      const pg = ctx.createRadialGradient(px, py, 2, px, py, pr);
      if (rand() > 0.42) {
        pg.addColorStop(0, 'rgba(43, 91, 78, 0.28)');
        pg.addColorStop(1, 'rgba(43, 91, 78, 0)');
      } else {
        pg.addColorStop(0, 'rgba(38, 28, 16, 0.24)');
        pg.addColorStop(1, 'rgba(38, 28, 16, 0)');
      }
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Micro-cast bronze pitting grain (kills plastic smoothness)
  for (let i = 0; i < 2600; i++) {
    const a = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * R;
    const px = cx + Math.cos(a) * dist;
    const py = cy + Math.sin(a) * dist;
    const sz = 0.8 + rand() * 1.9;
    const light = rand() > 0.5;
    if (isBump) {
      ctx.fillStyle = light ? 'rgba(130,130,130,0.28)' : 'rgba(28,28,28,0.34)';
    } else {
      ctx.fillStyle = light ? 'rgba(218,178,104,0.14)' : 'rgba(24,38,32,0.22)';
    }
    ctx.fillRect(px, py, sz, sz);
  }

  const ringLine = (radius: number, width: number) => {
    ctx.strokeStyle = grooveCol;
    ctx.lineWidth = width + 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = raisedGold;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  };

  // Recessed patina band washes so figures & motifs sit in dark verdigris channels
  const fillPatinaChannel = (rInner: number, rOuter: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
    ctx.arc(cx, cy, rInner, 0, Math.PI * 2, true);
    ctx.fillStyle = isBump ? '#303030' : 'rgba(36, 76, 65, 0.52)';
    ctx.fill();
    ctx.restore();
  };

  fillPatinaChannel(R * 0.395, R * 0.555);
  fillPatinaChannel(R * 0.635, R * 0.815);

  // 2. Center: 14-ray raised sun star + 14 peacock-feather triangles between rays
  const rays = 14;
  const rInnerStar = R * 0.088;
  const rOuterStar = R * 0.215;

  // 14 Peacock-feather chevron triangles nestled between sun rays
  for (let i = 0; i < rays; i++) {
    const aMid = ((i + 0.5) * Math.PI * 2) / rays;
    const aLeft = ((i + 0.16) * Math.PI * 2) / rays;
    const aRight = ((i + 0.84) * Math.PI * 2) / rays;

    ctx.save();
    ctx.strokeStyle = raisedGold;
    ctx.fillStyle = deepGroove;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(aMid) * (R * 0.115), cy + Math.sin(aMid) * (R * 0.115));
    ctx.lineTo(cx + Math.cos(aLeft) * (R * 0.205), cy + Math.sin(aLeft) * (R * 0.205));
    ctx.lineTo(cx + Math.cos(aRight) * (R * 0.205), cy + Math.sin(aRight) * (R * 0.205));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner peacock chevron + eye dot
    ctx.strokeStyle = midBronze;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(aMid) * (R * 0.145), cy + Math.sin(aMid) * (R * 0.145));
    ctx.lineTo(cx + Math.cos(aLeft) * (R * 0.192), cy + Math.sin(aLeft) * (R * 0.192));
    ctx.moveTo(cx + Math.cos(aMid) * (R * 0.145), cy + Math.sin(aMid) * (R * 0.145));
    ctx.lineTo(cx + Math.cos(aRight) * (R * 0.192), cy + Math.sin(aRight) * (R * 0.192));
    ctx.stroke();

    ctx.fillStyle = brightGold;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(aMid) * (R * 0.182), cy + Math.sin(aMid) * (R * 0.182), 3.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Raised 14-ray sun star with shadow groove + burnished highlight
  ctx.beginPath();
  for (let i = 0; i < rays * 2; i++) {
    const a = (i * Math.PI) / rays;
    const r = i % 2 === 0 ? rOuterStar : rInnerStar;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = deepGroove;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = raisedGold;
  ctx.fill();

  // Sharp raised spine along each of the 14 rays
  ctx.strokeStyle = brightGold;
  ctx.lineWidth = 2.4;
  for (let i = 0; i < rays; i++) {
    const a = (i * Math.PI * 2) / rays;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * (rOuterStar - 2), cy + Math.sin(a) * (rOuterStar - 2));
    ctx.stroke();
  }

  // Central domed sun boss
  const bossGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, R * 0.072);
  if (isBump) {
    bossGrad.addColorStop(0, '#FFFFFF');
    bossGrad.addColorStop(0.75, '#D4D4D4');
    bossGrad.addColorStop(1, '#707070');
  } else {
    bossGrad.addColorStop(0, '#F0D084');
    bossGrad.addColorStop(0.65, '#C89B4B');
    bossGrad.addColorStop(1, '#7A5926');
  }
  ctx.fillStyle = bossGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.072, 0, Math.PI * 2);
  ctx.fill();

  // 3. Band 1: Bead dots (0.22..0.255R)
  ringLine(R * 0.22, 2.6);
  ringLine(R * 0.255, 2.2);
  const beadCount1 = 56;
  for (let i = 0; i < beadCount1; i++) {
    const a = (i * Math.PI * 2) / beadCount1;
    const px = cx + Math.cos(a) * (R * 0.238);
    const py = cy + Math.sin(a) * (R * 0.238);
    ctx.fillStyle = grooveCol;
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = brightGold;
    ctx.beginPath();
    ctx.arc(px, py, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Helper: Short parallel comb strokes band
  const drawCombBand = (rIn: number, rOut: number, count: number) => {
    ctx.strokeStyle = grooveCol;
    ctx.lineWidth = 3.2;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }
    ctx.strokeStyle = raisedGold;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }
  };

  // Helper: Tangent circles with center dots band
  const drawTangentCirclesBand = (rMid: number, circleR: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      const aNext = ((i + 1) * Math.PI * 2) / count;
      const px = cx + Math.cos(a) * rMid;
      const py = cy + Math.sin(a) * rMid;
      const nx = cx + Math.cos(aNext) * rMid;
      const ny = cy + Math.sin(aNext) * rMid;

      // Tangent connecting stroke between adjacent circles
      ctx.strokeStyle = midBronze;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a + 0.5) * circleR, py + Math.sin(a + 0.5) * circleR);
      ctx.lineTo(nx - Math.cos(aNext + 0.5) * circleR, ny - Math.sin(aNext + 0.5) * circleR);
      ctx.stroke();

      // Circle recess + raised rim + center dot
      ctx.fillStyle = grooveCol;
      ctx.beginPath();
      ctx.arc(px, py, circleR + 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = raisedGold;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(px, py, circleR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = brightGold;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.0, circleR * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // Helper: Sawtooth triangles band
  const drawSawtoothBand = (rIn: number, rOut: number, count: number) => {
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const a0 = (i * Math.PI * 2) / count;
      const aMid = ((i + 0.5) * Math.PI * 2) / count;
      const a1 = ((i + 1) * Math.PI * 2) / count;
      ctx.moveTo(cx + Math.cos(a0) * rIn, cy + Math.sin(a0) * rIn);
      ctx.lineTo(cx + Math.cos(aMid) * rOut, cy + Math.sin(aMid) * rOut);
      ctx.lineTo(cx + Math.cos(a1) * rIn, cy + Math.sin(a1) * rIn);
    }
    ctx.strokeStyle = grooveCol;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    ctx.strokeStyle = raisedGold;
    ctx.lineWidth = 2.0;
    ctx.stroke();
  };

  // 4. Band 2: Comb strokes (0.255..0.295R)
  drawCombBand(R * 0.26, R * 0.29, 128);
  ringLine(R * 0.295, 2.2);

  // 5. Band 3: Tangent circles with center dots (0.295..0.355R)
  drawTangentCirclesBand(R * 0.325, R * 0.022, 34);
  ringLine(R * 0.355, 2.2);

  // 6. Band 4: Sawtooth ring (0.355..0.395R)
  drawSawtoothBand(R * 0.36, R * 0.39, 52);
  ringLine(R * 0.395, 2.6);

  // 7. Band 5: Ceremonial Frieze (0.395..0.555R) — Stilt Houses, Feathered Dancers & Boats
  const rCeremony = R * 0.475;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.translate(0, -rCeremony);
    ctx.strokeStyle = raisedGold;
    ctx.fillStyle = raisedGold;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (i === 0 || i === 6) {
      // Curved-roof Đông Sơn stilt house (nhà sàn mái cong)
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.quadraticCurveTo(0, -2, 26, -12); // upturned saddle roof
      ctx.lineTo(18, 4);
      ctx.lineTo(-18, 4);
      ctx.closePath();
      ctx.stroke();
      // Stilt pillars & platform
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-16, 4);
      ctx.lineTo(-16, 18);
      ctx.moveTo(16, 4);
      ctx.lineTo(16, 18);
      ctx.moveTo(-22, 18);
      ctx.lineTo(22, 18);
      ctx.moveTo(-5, 4);
      ctx.lineTo(-5, 18);
      ctx.moveTo(5, 4);
      ctx.lineTo(5, 18);
      ctx.stroke();
    } else if (i === 3 || i === 9) {
      // Stylized ceremonial war boat with curved prow & oarsmen
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-28, -4);
      ctx.quadraticCurveTo(0, 20, 28, -4);
      ctx.stroke();
      ctx.lineWidth = 2.0;
      for (const ox of [-14, -5, 5, 14]) {
        ctx.beginPath();
        ctx.moveTo(ox, 6);
        ctx.lineTo(ox, -10);
        ctx.lineTo(ox - 5, -16); // feather plume
        ctx.stroke();
      }
    } else {
      // Feathered ceremonial dancers striding counter-clockwise
      for (const dx of [-11, 11]) {
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(dx, -9, 3.2, 0, Math.PI * 2);
        ctx.fill();
        // Sweeping feathered headdress
        ctx.beginPath();
        ctx.moveTo(dx, -12);
        ctx.quadraticCurveTo(dx + 7, -22, dx + 13, -15);
        ctx.moveTo(dx - 2, -12);
        ctx.quadraticCurveTo(dx + 3, -20, dx + 9, -18);
        ctx.stroke();
        // Body, raised spear/khen & striding legs
        ctx.beginPath();
        ctx.moveTo(dx, -6);
        ctx.lineTo(dx, 7);
        ctx.moveTo(dx - 8, -2);
        ctx.lineTo(dx + 7, -4);
        ctx.moveTo(dx, 7);
        ctx.lineTo(dx - 6, 17);
        ctx.moveTo(dx, 7);
        ctx.lineTo(dx + 6, 16);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 8. Band 6: Separator rings + tangent circles (0.555..0.635R)
  ringLine(R * 0.555, 2.6);
  drawCombBand(R * 0.562, R * 0.582, 180);
  ringLine(R * 0.586, 2.0);
  drawTangentCirclesBand(R * 0.61, R * 0.017, 64);
  ringLine(R * 0.635, 2.6);

  // 9. Band 7: Outer Ring of 18 Lạc Birds Flying Counter-Clockwise (0.635..0.815R)
  const birdCount = 18;
  const rBirds = R * 0.725;
  for (let i = 0; i < birdCount; i++) {
    const a = (i * Math.PI * 2) / birdCount;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    drawLacBird(ctx, rBirds, 1.48, brightGold, raisedGold, deepGroove);
    ctx.restore();
  }

  // 10. Band 8: Outer Comb, Tangent Circles, Sawtooth & Burnished Rim (0.815..0.988R)
  ringLine(R * 0.815, 2.6);
  drawCombBand(R * 0.822, R * 0.85, 220);
  ringLine(R * 0.855, 2.2);
  drawTangentCirclesBand(R * 0.885, R * 0.02, 72);
  ringLine(R * 0.915, 2.2);
  drawSawtoothBand(R * 0.922, R * 0.952, 84);
  ringLine(R * 0.96, 3.2);
  ringLine(R * 0.985, 4.0);
}

/**
 * Shared 1024×512 Ngọc Lũ drum body renderer (shoulder war-boats, waist warrior panels,
 * raised relief ribs & verdigris patina) for Albedo & Bump maps.
 */
function drawNgocLuBody(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isBump: boolean,
): void {
  const rand = drumRand(9071);
  const raisedGold = isBump ? '#E6E6E6' : '#C89B4B';
  const brightGold = isBump ? '#FFFFFF' : '#E2BD70';
  const grooveCol = isBump ? '#1A1A1A' : '#264F43';

  if (isBump) {
    ctx.fillStyle = '#505050';
    ctx.fillRect(0, 0, w, h);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#3D5C4E'); // verdigris under tympanum lip
    grad.addColorStop(0.1, '#85642F'); // shoulder tang
    grad.addColorStop(0.45, '#6C5229'); // mid waist lung
    grad.addColorStop(0.75, '#594626'); // lower waist
    grad.addColorStop(0.92, '#345346'); // verdigris foot chan
    grad.addColorStop(1.0, '#2A443A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal verdigris weathering washes
    for (let i = 0; i < 48; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 24 + rand() * 80;
      const ry = 8 + rand() * 26;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(43, 91, 78, 0.24)' : 'rgba(28, 20, 10, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Micro-cast bronze pitting
  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const sz = 1 + rand() * 2;
    ctx.fillStyle = isBump
      ? rand() > 0.5
        ? 'rgba(135,135,135,0.28)'
        : 'rgba(28,28,28,0.32)'
      : rand() > 0.5
        ? 'rgba(220,182,108,0.14)'
        : 'rgba(26,44,38,0.22)';
    ctx.fillRect(x, y, sz, sz);
  }

  const hLine = (y: number, lw: number) => {
    ctx.strokeStyle = grooveCol;
    ctx.lineWidth = lw + 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    ctx.strokeStyle = raisedGold;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  };

  // Horizontal decorative bands along the Heger I body
  for (const y of [34, 62, 168, 198, 224, 344, 374, 410]) {
    hLine(y, 2.8);
  }

  // Comb stroke bands
  const drawHComb = (y0: number, y1: number, step: number) => {
    ctx.strokeStyle = grooveCol;
    ctx.lineWidth = 3;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.stroke();
    }
    ctx.strokeStyle = raisedGold;
    ctx.lineWidth = 1.5;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.stroke();
    }
  };
  drawHComb(38, 58, 8);
  drawHComb(172, 194, 8);
  drawHComb(348, 370, 8);

  // Tangent circle-dot band around waist rib
  for (let x = 16; x < w; x += 32) {
    ctx.strokeStyle = grooveCol;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, 211, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = raisedGold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, 211, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = brightGold;
    ctx.beginPath();
    ctx.arc(x, 211, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Upper shoulder (tang): 6 Đông Sơn Ceremonial War Boats
  const boatCount = 6;
  const boatSpan = w / boatCount;
  for (let i = 0; i < boatCount; i++) {
    const bx = (i + 0.5) * boatSpan;
    const by = 116;
    ctx.save();
    ctx.strokeStyle = grooveCol;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(bx - 64, by - 22);
    ctx.quadraticCurveTo(bx, by + 34, bx + 64, by - 22);
    ctx.stroke();

    ctx.strokeStyle = raisedGold;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(bx - 64, by - 22);
    ctx.quadraticCurveTo(bx, by + 34, bx + 64, by - 22);
    ctx.stroke();

    // Feathered oarsmen & standing warrior
    ctx.lineWidth = 2.2;
    for (const dx of [-36, -18, 0, 18, 36]) {
      ctx.beginPath();
      ctx.moveTo(bx + dx, by + 4);
      ctx.lineTo(bx + dx, by - 18);
      ctx.lineTo(bx + dx - 8, by - 26); // plume
      ctx.stroke();
    }
    ctx.restore();
  }

  // Mid waist (lung): Architectural panel dividers with feathered warriors
  const panelCount = 12;
  const panelW = w / panelCount;
  for (let i = 0; i < panelCount; i++) {
    const x0 = i * panelW;
    const mx = x0 + panelW * 0.5;
    // Vertical comb column divider
    ctx.strokeStyle = grooveCol;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x0, 226);
    ctx.lineTo(x0, 342);
    ctx.stroke();
    ctx.strokeStyle = raisedGold;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, 226);
    ctx.lineTo(x0, 342);
    ctx.stroke();

    // Warrior silhouette inside panel
    ctx.strokeStyle = raisedGold;
    ctx.fillStyle = brightGold;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(mx, 256, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(mx, 252);
    ctx.quadraticCurveTo(mx + 12, 236, mx + 20, 246);
    ctx.moveTo(mx, 261);
    ctx.lineTo(mx, 294);
    ctx.moveTo(mx - 14, 272);
    ctx.lineTo(mx + 14, 268);
    ctx.moveTo(mx, 294);
    ctx.lineTo(mx - 10, 322);
    ctx.moveTo(mx, 294);
    ctx.lineTo(mx + 10, 322);
    ctx.stroke();
  }

  // Lower sawtooth frieze above flared foot
  ctx.beginPath();
  for (let x = 0; x < w; x += 24) {
    ctx.moveTo(x, 408);
    ctx.lineTo(x + 12, 378);
    ctx.lineTo(x + 24, 408);
  }
  ctx.strokeStyle = grooveCol;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = raisedGold;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

/**
 * 1024×1024 ultra-crisp archaeological Ngọc Lũ Heger I tympanum albedo texture:
 * 14-ray sun star, peacock-feather motifs, comb strokes, tangent circles, sawtooth,
 * ceremonial dancers/stilt houses, 18 counter-clockwise Lạc Birds & verdigris patina.
 */
export function getDongSonDrumTopTexture(): THREE.CanvasTexture {
  return createCachedTexture('dong_son_drum_top_1024', 1024, 1024, (ctx, w) => {
    drawNgocLuTympanum(ctx, w, false);
  });
}

/**
 * 1024×1024 high-contrast relief bump map aligned 1:1 with `getDongSonDrumTopTexture()`.
 */
export function getDongSonDrumBumpTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'dong_son_drum_bump_1024',
    1024,
    1024,
    (ctx, w) => {
      drawNgocLuTympanum(ctx, w, true);
    },
    { colorSpace: THREE.NoColorSpace },
  );
}

/**
 * 1024×512 antique bronze patina & horizontal relief bands for the Heger I drum body.
 */
export function getDongSonDrumBodyTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'dong_son_drum_body_1024x512',
    1024,
    512,
    (ctx, w, h) => {
      drawNgocLuBody(ctx, w, h, false);
    },
    { repeat: true },
  );
}

/**
 * 1024×512 relief bump map aligned 1:1 with `getDongSonDrumBodyTexture()`.
 */
export function getDongSonDrumBodyBumpTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'dong_son_drum_body_bump_1024x512',
    1024,
    512,
    (ctx, w, h) => {
      drawNgocLuBody(ctx, w, h, true);
    },
    { repeat: true, colorSpace: THREE.NoColorSpace },
  );
}

/** Backward-compatible alias returning the upgraded 1024×1024 Ngọc Lũ tympanum texture. */
export function getNgocLuDrumTexture(): THREE.CanvasTexture {
  return getDongSonDrumTopTexture();
}

/** Geometric spiral & war-boat band texture for Đông Sơn bronze jars/axes. */
export function getDongSonBandTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'dong_son_band',
    256,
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
    { repeat: true },
  );
}

/** Cobalt-blue floral chrysanthemum & lotus petal motif for Chu Đậu porcelain. */
export function getChuDauPorcelainTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'chu_dau_porcelain',
    256,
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
    { repeat: true },
  );
}

/** Imperial silk scroll texture with golden dragon silhouette, clouds & crimson seal. */
export function getImperialScrollTexture(): THREE.CanvasTexture {
  return createCachedTexture('imperial_scroll', 256, 256, (ctx, s) => {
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
    { repeat: true },
  );
}

/** Gò Sành brown ash-glaze stoneware texture. */
export function getGoSanhGlazeTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'go_sanh_glaze',
    128,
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
    { repeat: true },
  );
}

/** Trần celadon green lotus dish texture. */
export function getCeladonLotusTexture(): THREE.CanvasTexture {
  return createCachedTexture('celadon_lotus', 256, 256, (ctx, s) => {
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
  return createCachedTexture('thai_binh_coin', 256, 256, (ctx, s) => {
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
