import * as THREE from 'three';
import { HomeButtonUi } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(maxAnisotropy, 16));
  tex.needsUpdate = true;
  return tex;
}

export function createBrushedMetalRoughnessTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3c3c3c';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const shade = 44 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function drawSpiderWeb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  spokes: number,
  rings: number
) {
  ctx.save();
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i <= spokes; i++) {
    const a = startAng + ((endAng - startAng) * i) / spokes;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.stroke();
  }
  ctx.lineWidth = 1.6;
  for (let r = 1; r <= rings; r++) {
    const rr = (radius * r) / rings;
    ctx.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const a = startAng + ((endAng - startAng) * i) / spokes;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawSlimeDrips(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  scale: number,
  isEmissive: boolean
) {
  ctx.save();
  ctx.fillStyle = isEmissive ? '#5EDB1F' : '#7BFF2E';
  ctx.strokeStyle = '#090306';
  ctx.lineWidth = 2.5 * scale;
  ctx.beginPath();
  ctx.moveTo(x, y);
  const drops = 7;
  const step = width / drops;
  for (let i = 0; i < drops; i++) {
    const dx = x + i * step;
    const dropLen = (10 + ((i * 17) % 14)) * scale;
    ctx.quadraticCurveTo(dx + step * 0.25, y + dropLen * 0.2, dx + step * 0.35, y + dropLen);
    ctx.arc(dx + step * 0.5, y + dropLen, step * 0.16, Math.PI, 0, true);
    ctx.quadraticCurveTo(dx + step * 0.75, y + dropLen * 0.2, dx + step, y);
  }
  ctx.closePath();
  ctx.fill();
  if (!isEmissive) ctx.stroke();
  ctx.restore();
}

function drawComicBanner(
  ctx: CanvasRenderingContext2D,
  text: string,
  lx: number,
  ly: number,
  sx: number,
  sy: number,
  rot: number,
  bg: string,
  fg: string,
  isEmissive: boolean
) {
  ctx.save();
  ctx.translate(lx * sx, ly * sy);
  ctx.rotate(rot);
  const w = Math.max(58, text.length * 10.5) * sx * 0.6;
  const h = 16 * sy;
  ctx.fillStyle = bg;
  ctx.strokeStyle = '#090306';
  ctx.lineWidth = 4;
  ctx.fillRect(-w, -h * 0.55, w * 2, h * 1.1);
  if (!isEmissive) ctx.strokeRect(-w, -h * 0.55, w * 2, h * 1.1);

  ctx.font = `900 ${Math.round(11.5 * sx)}px Orbitron, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

export function createPlayfieldTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const W = 1024;
  const H = 1242; // Exact 330 : 400 aspect ratio
  const sx = W / 330;
  const sy = H / 400;

  const [albedo, actx] = makeCanvas(W, H);
  const [emissive, ectx] = makeCanvas(W, H);
  const [rough, rctx] = makeCanvas(W, H);

  // Rich crimson-lacquered wood base (inspired by classic horror-comic pinball playfield)
  const baseGrad = actx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, '#2A070D');
  baseGrad.addColorStop(0.22, '#6A0E16');
  baseGrad.addColorStop(0.54, '#9B161C');
  baseGrad.addColorStop(0.82, '#7D0F16');
  baseGrad.addColorStop(1, '#3B080D');
  actx.fillStyle = baseGrad;
  actx.fillRect(0, 0, W, H);

  // Upper dark cobalt/violet vaulted corners for depth under the skull & bone ramps
  const leftPool = actx.createRadialGradient(38 * sx, 165 * sy, 10, 38 * sx, 165 * sy, 118 * sx);
  leftPool.addColorStop(0, 'rgba(139, 92, 246, 0.55)');
  leftPool.addColorStop(0.5, 'rgba(30, 58, 138, 0.25)');
  leftPool.addColorStop(1, 'rgba(0,0,0,0)');
  actx.fillStyle = leftPool;
  actx.fillRect(0, 0, W, H);

  const topPool = actx.createRadialGradient(148 * sx, 48 * sy, 12, 148 * sx, 48 * sy, 130 * sx);
  topPool.addColorStop(0, 'rgba(245, 158, 11, 0.38)');
  topPool.addColorStop(0.55, 'rgba(220, 38, 38, 0.22)');
  topPool.addColorStop(1, 'rgba(0,0,0,0)');
  actx.fillStyle = topPool;
  actx.fillRect(0, 0, W, H);

  // Emissive starts black
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  // Glossy clearcoat wood roughness map with subtle ball wear lanes
  rctx.fillStyle = '#2a2a2a';
  rctx.fillRect(0, 0, W, H);
  rctx.strokeStyle = '#484848';
  rctx.lineWidth = 5;
  [36, 92, 144, 198, 252].forEach((gx) => {
    rctx.beginPath();
    rctx.moveTo(gx * sx, 40 * sy);
    rctx.lineTo(gx * sx, 355 * sy);
    rctx.stroke();
  });

  // Dramatic upper cobweb corner patches (deep cobalt-black behind bumper zone)
  actx.fillStyle = '#0D132B';
  actx.fillRect(204 * sx, 0, 82 * sx, 90 * sy);
  drawSpiderWeb(actx, 278 * sx, 10 * sy, 92 * sx, Math.PI * 0.5, Math.PI, 6, 5);

  // Right shooter lane (dark mahogany with warm amber hazard chevrons)
  actx.save();
  actx.fillStyle = '#1B0B0D';
  actx.fillRect(282 * sx, 0, 48 * sx, H);
  actx.strokeStyle = 'rgba(245, 158, 11, 0.38)';
  actx.lineWidth = 5;
  for (let y = 104; y < 380; y += 28) {
    actx.beginPath();
    actx.moveTo(294 * sx, y * sy);
    actx.lineTo(304 * sx, (y - 10) * sy);
    actx.lineTo(314 * sx, y * sy);
    actx.stroke();
  }
  actx.restore();
  ectx.save();
  ectx.strokeStyle = '#F59E0B';
  ectx.globalAlpha = 0.28;
  ectx.lineWidth = 4;
  for (let y = 104; y < 380; y += 28) {
    ectx.beginPath();
    ectx.moveTo(294 * sx, y * sy);
    ectx.lineTo(304 * sx, (y - 10) * sy);
    ectx.lineTo(314 * sx, y * sy);
    ectx.stroke();
  }
  ectx.restore();

  // Iconic central fiery starburst + cobalt-blue vortex medallion
  const vx = 144 * sx;
  const vy = 264 * sy;
  const drawSunburstVortex = (ctx: CanvasRenderingContext2D, isEmissive: boolean) => {
    ctx.save();
    ctx.translate(vx, vy);

    // Outer fiery amber jagged sunburst
    const rays = 20;
    ctx.beginPath();
    for (let i = 0; i < rays * 2; i++) {
      const a = (Math.PI * i) / rays;
      const rr = i % 2 === 0 ? 116 * sx : 84 * sx;
      const px = Math.cos(a) * rr * 0.94;
      const py = Math.sin(a) * rr * 0.72;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = isEmissive ? 'rgba(245, 158, 11, 0.28)' : '#F59E0B';
    ctx.fill();
    if (!isEmissive) {
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#090306';
      ctx.stroke();
    }

    // Inner electric cobalt-blue core disc
    ctx.beginPath();
    for (let i = 0; i < 16 * 2; i++) {
      const a = (Math.PI * i) / 16;
      const rr = i % 2 === 0 ? 80 * sx : 62 * sx;
      const px = Math.cos(a) * rr * 0.92;
      const py = Math.sin(a) * rr * 0.72;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = isEmissive ? 'rgba(37, 99, 235, 0.35)' : '#1D4ED8';
    ctx.fill();
    if (!isEmissive) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#090306';
      ctx.stroke();
    }

    // Concentric radial burst lines inside blue core
    ctx.strokeStyle = isEmissive ? 'rgba(96, 165, 250, 0.4)' : '#60A5FA';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18 * sx, Math.sin(a) * 14 * sy);
      ctx.lineTo(Math.cos(a) * 68 * sx, Math.sin(a) * 48 * sy);
      ctx.stroke();
    }

    // Dark abyssal crater mouth in dead center
    const holeGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 34 * sx);
    holeGrad.addColorStop(0, '#050208');
    holeGrad.addColorStop(0.72, '#1E1B4B');
    holeGrad.addColorStop(1, '#F59E0B');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 * sx, 26 * sy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jagged gold rim teeth around central pit
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 14 * 2; i++) {
      const a = (Math.PI * i) / 14;
      const rx = i % 2 === 0 ? 40 * sx : 30 * sx;
      const ry = i % 2 === 0 ? 31 * sy : 23 * sy;
      if (i === 0) ctx.moveTo(Math.cos(a) * rx, Math.sin(a) * ry);
      else ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  };
  drawSunburstVortex(actx, false);
  drawSunburstVortex(ectx, true);

  // Classic Vertical Ladder of Backlit Numbered Inserts (1–8, like STIFF-O-METER)
  const ladderColors = [
    '#FEF08A',
    '#FDE047',
    '#FACC15',
    '#FB923C',
    '#F97316',
    '#EF4444',
    '#EC4899',
    '#A855F7',
  ];
  for (let i = 0; i < 8; i++) {
    const lx = 144;
    const ly = 224 - i * 14.5;
    const col = ladderColors[i];
    [actx, ectx].forEach((ctx, idx) => {
      ctx.save();
      ctx.translate(lx * sx, ly * sy);
      ctx.fillStyle = col;
      ctx.globalAlpha = idx === 0 ? 0.96 : 0.72;
      ctx.strokeStyle = '#090306';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(-12 * sx, -5.5 * sy, 24 * sx, 11 * sy, 4);
      ctx.fill();
      if (idx === 0) ctx.stroke();

      ctx.fillStyle = '#090306';
      ctx.font = `900 ${Math.round(8.5 * sx)}px Orbitron, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 0, 0.5);
      ctx.restore();
    });
  }

  // Painted Bone-Cream Circular Lane Rings around Pop Bumpers
  const bumperRings = [
    { x: 96, y: 112, r: 34, c: '#F43F5E' },
    { x: 204, y: 112, r: 34, c: '#F59E0B' },
    { x: 150, y: 184, r: 38, c: '#60A5FA' },
  ];
  bumperRings.forEach((br) => {
    [actx, ectx].forEach((ctx, idx) => {
      ctx.save();
      ctx.strokeStyle = br.c;
      ctx.globalAlpha = idx === 0 ? 0.85 : 0.55;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(br.x * sx, br.y * sy, br.r * sx, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FEF3C7';
      ctx.globalAlpha = idx === 0 ? 0.7 : 0.25;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(br.x * sx, br.y * sy, (br.r + 7) * sx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  });

  // Glowing Round Playfield Feature Inserts (LIGHT LOCK / SPIN / X2)
  const roundInserts = [
    { x: 98, y: 210, c: '#38BDF8', label: 'LOCK' },
    { x: 192, y: 210, c: '#E879F9', label: 'SPIN' },
    { x: 38, y: 218, c: '#FB923C', label: 'X2' },
    { x: 250, y: 218, c: '#FACC15', label: 'X3' },
  ];
  roundInserts.forEach((ins) => {
    [actx, ectx].forEach((ctx, idx) => {
      ctx.save();
      ctx.translate(ins.x * sx, ins.y * sy);
      ctx.fillStyle = ins.c;
      ctx.globalAlpha = idx === 0 ? 0.92 : 0.65;
      ctx.strokeStyle = '#090306';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 12.5 * sx, 0, Math.PI * 2);
      ctx.fill();
      if (idx === 0) ctx.stroke();

      ctx.fillStyle = '#090306';
      ctx.font = `900 ${Math.round(5.8 * sx)}px Orbitron, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ins.label, 0, 0.5);
      ctx.restore();
    });
  });

  // Comic Callout Banners across the crimson deck
  [actx, ectx].forEach((ctx, idx) => {
    const isEm = idx === 1;
    drawComicBanner(ctx, 'JACKPOT!', 86, 174, sx, sy, -0.18, '#FACC15', '#991B1B', isEm);
    drawComicBanner(ctx, 'JACKPOT!', 206, 174, sx, sy, 0.16, '#FACC15', '#991B1B', isEm);
    drawComicBanner(ctx, 'SUPER BONUS', 144, 304, sx, sy, 0, '#FEF08A', '#090306', isEm);
    drawComicBanner(ctx, '500 PT', 144, 324, sx, sy, 0, '#090306', '#FACC15', isEm);
  });

  // Dripping neon-lime slime trims along the lower slingshot/apron zone
  drawSlimeDrips(actx, 10 * sx, 336 * sy, 76 * sx, 1.0, false);
  drawSlimeDrips(ectx, 10 * sx, 336 * sy, 76 * sx, 1.0, true);
  drawSlimeDrips(actx, 204 * sx, 336 * sy, 76 * sx, 1.0, false);
  drawSlimeDrips(ectx, 204 * sx, 336 * sy, 76 * sx, 1.0, true);

  // Lower black cobweb apron wings framing the drain
  actx.save();
  actx.fillStyle = '#09060D';
  actx.beginPath();
  actx.moveTo(0, 344 * sy);
  actx.lineTo(108 * sx, 400 * sy);
  actx.lineTo(0, 400 * sy);
  actx.closePath();
  actx.fill();
  drawSpiderWeb(actx, 4 * sx, 398 * sy, 92 * sx, -Math.PI * 0.45, 0, 6, 5);

  actx.beginPath();
  actx.moveTo(282 * sx, 344 * sy);
  actx.lineTo(176 * sx, 400 * sy);
  actx.lineTo(282 * sx, 400 * sy);
  actx.closePath();
  actx.fill();
  drawSpiderWeb(actx, 280 * sx, 398 * sy, 92 * sx, Math.PI, Math.PI * 1.45, 6, 5);
  actx.restore();

  // Golden circular "SHOOT AGAIN" insert between flippers
  [actx, ectx].forEach((ctx, idx) => {
    ctx.save();
    ctx.translate(150 * sx, 384 * sy);
    ctx.fillStyle = '#FACC15';
    ctx.globalAlpha = idx === 0 ? 0.95 : 0.72;
    ctx.strokeStyle = '#090306';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 14 * sx, 0, Math.PI * 2);
    ctx.fill();
    if (idx === 0) ctx.stroke();

    ctx.fillStyle = '#090306';
    ctx.font = `900 ${Math.round(5.4 * sx)}px Orbitron, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHOOT', 0, -3.5 * sy);
    ctx.fillText('AGAIN', 0, 3.8 * sy);
    ctx.restore();
  });

  // Left lane fiery skull flame chevrons leading toward the Skull Ramp
  [
    { x: 64, y: 78, rot: -2.42 },
    { x: 52, y: 66, rot: -2.42 },
  ].forEach((chev, i) => {
    [actx, ectx].forEach((ctx) => {
      ctx.save();
      ctx.translate(chev.x * sx, chev.y * sy);
      ctx.rotate(chev.rot);
      ctx.strokeStyle = i === 0 ? '#FACC15' : '#EF4444';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -12);
      ctx.lineTo(10, 0);
      ctx.lineTo(-14, 12);
      ctx.stroke();
      ctx.restore();
    });
  });

  return {
    map: finalizeColorTexture(albedo, maxAnisotropy),
    emissiveMap: finalizeColorTexture(emissive, maxAnisotropy),
    roughnessMap: (() => {
      const t = new THREE.CanvasTexture(rough);
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = Math.max(1, Math.min(maxAnisotropy, 16));
      t.needsUpdate = true;
      return t;
    })(),
  };
}

export function createBumperCapTexture(
  pts: number,
  bgColor: string,
  textColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(104, 90, 10, 128, 128, 124);
  grad.addColorStop(0, '#FFFBEB');
  grad.addColorStop(0.28, bgColor);
  grad.addColorStop(0.86, '#1F070C');
  grad.addColorStop(1, '#090306');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();

  // Scalloped cream ring border like vintage glass pop-bumper caps
  ctx.strokeStyle = '#FEF3C7';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#090306';
  ctx.lineWidth = 5;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = textColor;
  ctx.font = '900 66px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`+${pts}`, 128, 134);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createJackpotDiscTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#0B0308';
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 118);
  grad.addColorStop(0, '#3B0714');
  grad.addColorStop(0.55, '#B91C1C');
  grad.addColorStop(0.88, '#F59E0B');
  grad.addColorStop(1, '#FEF08A');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = '#090306';
  ctx.lineWidth = 6;
  ctx.font = '900 34px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('JACK', 128, 108);
  ctx.fillText('JACK', 128, 108);
  ctx.strokeText('POT', 128, 148);
  ctx.fillText('POT', 128, 148);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createUpperBonusDiscTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, '#FFFBEB');
  grad.addColorStop(0.28, '#FACC15');
  grad.addColorStop(0.62, '#F59E0B');
  grad.addColorStop(0.88, '#C026D3');
  grad.addColorStop(1, '#3B0764');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  // Arcade starburst rays
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = 'rgba(255, 251, 235, 0.34)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-10, -120);
    ctx.lineTo(10, -120);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 110, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#090306';
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 9;
  ctx.font = '900 46px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('BONUS', 128, 116);
  ctx.fillText('BONUS', 128, 116);

  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 6;
  ctx.font = '900 32px Orbitron, sans-serif';
  ctx.strokeText('★ SPARA ★', 128, 164);
  ctx.fillText('★ SPARA ★', 128, 164);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createUpperBonusSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 144);
  const grad = ctx.createLinearGradient(0, 0, 512, 144);
  grad.addColorStop(0, '#4C0519');
  grad.addColorStop(0.5, '#701A75');
  grad.addColorStop(1, '#451A03');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 144);

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 128);

  ctx.fillStyle = '#FEF08A';
  ctx.strokeStyle = '#090306';
  ctx.lineWidth = 10;
  ctx.font = '900 72px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('★ BONUS ★', 256, 76);
  ctx.fillText('★ BONUS ★', 256, 76);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createSoccerPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 384);

  // Classic mowed alternating green stadium turf stripes
  const stripeCount = 8;
  const sh = 384 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#16a34a';
    ctx.fillRect(0, i * sh, 512, sh + 1);
  }

  // Soft stadium vignette near edges
  const vig = ctx.createRadialGradient(256, 192, 90, 256, 192, 310);
  vig.addColorStop(0, 'rgba(255,255,255,0.08)');
  vig.addColorStop(1, 'rgba(5,46,22,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 512, 384);

  // Crisp white pitch markings
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 356);

  // Goal line behind the goal mouth
  ctx.beginPath();
  ctx.moveTo(14, 58);
  ctx.lineTo(498, 58);
  ctx.stroke();

  // Penalty box (big box)
  ctx.strokeRect(84, 58, 344, 184);

  // 6-yard goal area (small box)
  ctx.strokeRect(144, 58, 224, 78);

  // Penalty arc
  ctx.beginPath();
  ctx.arc(256, 206, 62, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  // Penalty spot (dischetto del rigore!)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(256, 278, 11, 0, Math.PI * 2);
  ctx.fill();

  // Subtle turf watermark inside box
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.font = '900 34px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RIGORI', 256, 168);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createGoalNetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 4;
  const step = 28;
  for (let x = 0; x <= 256; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = finalizeColorTexture(c, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createSoccerGoalSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 144);
  const grad = ctx.createLinearGradient(0, 0, 512, 144);
  grad.addColorStop(0, '#052e16');
  grad.addColorStop(0.5, '#15803d');
  grad.addColorStop(1, '#052e16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 144);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 128);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 108);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#052e16';
  ctx.lineWidth = 10;
  ctx.font = '900 70px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('⚽ RIGORI! ⚽', 256, 76);
  ctx.fillText('⚽ RIGORI! ⚽', 256, 76);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createBallFaceTexture(ui: HomeButtonUi, maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const bg = ui.bg;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  const sheen = ctx.createLinearGradient(0, 0, 0, 256);
  sheen.addColorStop(0, 'rgba(255,255,255,0.48)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#FEF3C7';
  ctx.lineWidth = 18;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.fillStyle = ui.fg;
  ctx.font = '900 66px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ui.short, 128, 134);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createMarqueeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, '#1C050B');
  grad.addColorStop(0.5, '#5C0D16');
  grad.addColorStop(1, '#12071F');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Corner cobwebs in marquee
  drawSpiderWeb(ctx, 18, 18, 135, 0, Math.PI * 0.5, 5, 4);
  drawSpiderWeb(ctx, 1006, 18, 135, Math.PI * 0.5, Math.PI, 5, 4);

  // Outer crimson & gold marquee border
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, 992, 224);
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, 960, 192);

  // Title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#090306';
  ctx.lineWidth = 10;
  ctx.fillStyle = '#FEF08A';
  ctx.font = '900 72px Orbitron, sans-serif';
  ctx.strokeText('MOBILE KID', 512, 104);
  ctx.fillText('MOBILE KID', 512, 104);

  ctx.fillStyle = '#FB7185';
  ctx.font = '700 30px "Press Start 2P", monospace';
  ctx.fillText('TALES OF FLIPPER', 512, 178);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createSynthUnitTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#12080A';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, 500, 116);

  // Warning crate stencil stripes
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(20, 32);
  ctx.lineTo(175, 32);
  ctx.moveTo(20, 96);
  ctx.lineTo(175, 96);
  ctx.stroke();

  ctx.strokeStyle = '#F59E0B';
  ctx.beginPath();
  ctx.moveTo(338, 32);
  ctx.lineTo(492, 32);
  ctx.moveTo(338, 96);
  ctx.lineTo(492, 96);
  ctx.stroke();

  // Center crate display plate
  ctx.fillStyle = '#2B0910';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4;
  ctx.fillRect(180, 22, 152, 84);
  ctx.strokeRect(180, 22, 152, 84);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FACC15';
  ctx.font = '900 22px Orbitron, sans-serif';
  ctx.fillText('CRYPT-84', 256, 52);
  ctx.fillStyle = '#FB7185';
  ctx.font = '700 12px Orbitron, sans-serif';
  ctx.fillText('SCARED ARCADE', 256, 82);

  return finalizeColorTexture(c, maxAnisotropy);
}

export function createComicBubbleTexture(word: string, bg: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 160);
  ctx.clearRect(0, 0, 256, 160);

  ctx.save();
  ctx.translate(128, 80);
  ctx.beginPath();
  const spikes = 10;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 1.0 : 0.66;
    const a = (Math.PI * i) / spikes;
    const px = Math.cos(a) * 116 * r;
    const py = Math.sin(a) * 66 * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#FEF3C7';
  ctx.stroke();

  ctx.fillStyle =
    bg === '#FACC15' || bg === '#F59E0B' || bg === '#FFE600' || bg === '#00F0FF'
      ? '#090306'
      : '#FFFFFF';
  ctx.font = '900 36px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(word, 0, 4);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStudioFloorGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#090407';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(220, 38, 38, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 32; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
  }

  const tex = finalizeColorTexture(c, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.8)');
  grad.addColorStop(0.55, 'rgba(8, 2, 5, 0.48)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
