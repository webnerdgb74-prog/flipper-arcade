import * as THREE from 'three';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  if (isColor) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.needsUpdate = true;
  return texture;
}

export interface StudioTextureSet {
  brushedBump: THREE.CanvasTexture;
  brushedRoughness: THREE.CanvasTexture;
  genevaAlbedo: THREE.CanvasTexture;
  genevaBump: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  travertineAlbedo: THREE.CanvasTexture;
  knurlBump: THREE.CanvasTexture;
  plinthGrid: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  chapterDial: THREE.CanvasTexture;
  vernierScale: THREE.CanvasTexture;
  dispose: () => void;
}

export function createStudioTextures(maxAnisotropy: number): StudioTextureSet {
  const allTextures: THREE.CanvasTexture[] = [];
  const track = (tex: THREE.CanvasTexture) => {
    allTextures.push(tex);
    return tex;
  };

  // 1. Brushed metal directional grain (bump + roughness, linear)
  const [brushC, brushCtx] = createCanvas(512, 512);
  brushCtx.fillStyle = '#808080';
  brushCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const shade = 112 + Math.floor(Math.sin(y * 0.8) * 8 + (Math.random() - 0.5) * 32);
    brushCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    brushCtx.fillRect(0, y, 512, 1);
  }
  const brushedBump = track(finalizeTexture(brushC, false, maxAnisotropy, 2, 2));

  const [brushRC, brushRCtx] = createCanvas(512, 512);
  brushRCtx.fillStyle = '#585858';
  brushRCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y++) {
    const shade = 70 + Math.floor(Math.random() * 50);
    brushRCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    brushRCtx.fillRect(0, y, 512, 1);
  }
  const brushedRoughness = track(finalizeTexture(brushRC, false, maxAnisotropy, 2, 2));

  // 2. Horology Geneva Stripes (Côtes de Genève)
  const [genC, genCtx] = createCanvas(512, 512);
  const [genBC, genBCtx] = createCanvas(512, 512);
  const stripeCount = 12;
  const stripeW = 512 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const x0 = i * stripeW;
    const grad = genCtx.createLinearGradient(x0, 0, x0 + stripeW, 0);
    grad.addColorStop(0, '#9ea4ae');
    grad.addColorStop(0.18, '#c8ced6');
    grad.addColorStop(0.52, '#a7aeb9');
    grad.addColorStop(0.86, '#cfd5dd');
    grad.addColorStop(1, '#8c929c');
    genCtx.fillStyle = grad;
    genCtx.fillRect(x0, 0, stripeW, 512);

    const bGrad = genBCtx.createLinearGradient(x0, 0, x0 + stripeW, 0);
    bGrad.addColorStop(0, '#505050');
    bGrad.addColorStop(0.25, '#dcdcdc');
    bGrad.addColorStop(0.55, '#8a8a8a');
    bGrad.addColorStop(0.85, '#dcdcdc');
    bGrad.addColorStop(1, '#505050');
    genBCtx.fillStyle = bGrad;
    genBCtx.fillRect(x0, 0, stripeW, 512);

    // Subtle circular polishing arcs
    genCtx.strokeStyle = 'rgba(255,255,255,0.08)';
    genCtx.lineWidth = 1;
    for (let y = -stripeW; y < 512 + stripeW; y += 6) {
      genCtx.beginPath();
      genCtx.arc(x0 + stripeW * 0.5, y, stripeW * 0.56, Math.PI * 0.12, Math.PI * 0.88);
      genCtx.stroke();
    }
  }
  const genevaAlbedo = track(finalizeTexture(genC, true, maxAnisotropy, 1, 1));
  const genevaBump = track(finalizeTexture(genBC, false, maxAnisotropy, 1, 1));

  // 3. Board-formed architectural concrete
  const [concC, concCtx] = createCanvas(512, 512);
  concCtx.fillStyle = '#c8c5be';
  concCtx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    const tone = 192 + Math.floor((Math.random() - 0.5) * 18);
    concCtx.fillStyle = `rgb(${tone},${tone - 3},${tone - 8})`;
    concCtx.fillRect(0, y, 512, plankH - 1);
    concCtx.fillStyle = 'rgba(70,68,64,0.22)';
    concCtx.fillRect(0, y + plankH - 2, 512, 2);
  }
  for (let i = 0; i < 6500; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const alpha = Math.random() * 0.08;
    concCtx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(55,52,48,${alpha})`;
    concCtx.fillRect(px, py, 2, 2);
  }
  const concreteAlbedo = track(finalizeTexture(concC, true, maxAnisotropy, 2, 2));

  const [concRC, concRCtx] = createCanvas(512, 512);
  concRCtx.fillStyle = '#cfcfcf';
  concRCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const shade = 185 + Math.floor(Math.random() * 55);
    concRCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    concRCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  const concreteRoughness = track(finalizeTexture(concRC, false, maxAnisotropy, 2, 2));

  // 4. Warm honed travertine stone
  const [travC, travCtx] = createCanvas(512, 512);
  travCtx.fillStyle = '#d4cab9';
  travCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    const band = Math.sin(y * 0.06) * 8 + (Math.random() - 0.5) * 10;
    const r = Math.min(255, Math.max(0, 210 + band));
    const g = Math.min(255, Math.max(0, 200 + band));
    const b = Math.min(255, Math.max(0, 184 + band));
    travCtx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    travCtx.fillRect(0, y, 512, 3);
  }
  for (let i = 0; i < 320; i++) {
    travCtx.fillStyle = 'rgba(120,108,92,0.14)';
    travCtx.fillRect(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 24, 1.5);
  }
  const travertineAlbedo = track(finalizeTexture(travC, true, maxAnisotropy, 2, 2));

  // 5. Diamond knurl bump texture for microscope knobs / watch crown
  const [knurlC, knurlCtx] = createCanvas(256, 256);
  knurlCtx.fillStyle = '#202020';
  knurlCtx.fillRect(0, 0, 256, 256);
  knurlCtx.strokeStyle = '#e5e5e5';
  knurlCtx.lineWidth = 4;
  const step = 16;
  for (let i = -256; i < 512; i += step) {
    knurlCtx.beginPath();
    knurlCtx.moveTo(i, 0);
    knurlCtx.lineTo(i + 256, 256);
    knurlCtx.stroke();
    knurlCtx.beginPath();
    knurlCtx.moveTo(i + 256, 0);
    knurlCtx.lineTo(i, 256);
    knurlCtx.stroke();
  }
  const knurlBump = track(finalizeTexture(knurlC, false, maxAnisotropy, 2, 1));

  // 6. Subtle studio floor precision grid (transparent radial fade)
  const [gridC, gridCtx] = createCanvas(1024, 1024);
  gridCtx.clearRect(0, 0, 1024, 1024);
  gridCtx.strokeStyle = 'rgba(160, 172, 190, 0.14)';
  gridCtx.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 64) {
    gridCtx.beginPath();
    gridCtx.moveTo(i, 0);
    gridCtx.lineTo(i, 1024);
    gridCtx.stroke();
    gridCtx.beginPath();
    gridCtx.moveTo(0, i);
    gridCtx.lineTo(1024, i);
    gridCtx.stroke();
  }
  // Concentric calibration rings
  gridCtx.strokeStyle = 'rgba(180, 192, 210, 0.2)';
  gridCtx.lineWidth = 1.5;
  [180, 320, 440].forEach((radius) => {
    gridCtx.beginPath();
    gridCtx.arc(512, 512, radius, 0, Math.PI * 2);
    gridCtx.stroke();
  });
  // Soft radial alpha fade so grid dissolves cleanly into floor
  gridCtx.globalCompositeOperation = 'destination-in';
  const fadeGrad = gridCtx.createRadialGradient(512, 512, 60, 512, 512, 505);
  fadeGrad.addColorStop(0, 'rgba(255,255,255,1)');
  fadeGrad.addColorStop(0.68, 'rgba(255,255,255,0.65)');
  fadeGrad.addColorStop(1, 'rgba(255,255,255,0)');
  gridCtx.fillStyle = fadeGrad;
  gridCtx.fillRect(0, 0, 1024, 1024);
  gridCtx.globalCompositeOperation = 'source-over';
  const plinthGrid = track(finalizeTexture(gridC, true, maxAnisotropy, 1, 1));
  plinthGrid.wrapS = THREE.ClampToEdgeWrapping;
  plinthGrid.wrapT = THREE.ClampToEdgeWrapping;

  // 7. Soft radial contact shadow plane texture
  const [shadowC, shadowCtx] = createCanvas(512, 512);
  shadowCtx.clearRect(0, 0, 512, 512);
  const shGrad = shadowCtx.createRadialGradient(256, 256, 24, 256, 256, 246);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.65)');
  shGrad.addColorStop(0.45, 'rgba(0,0,0,0.32)');
  shGrad.addColorStop(0.75, 'rgba(0,0,0,0.08)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shadowCtx.fillStyle = shGrad;
  shadowCtx.fillRect(0, 0, 512, 512);
  const contactShadow = track(finalizeTexture(shadowC, true, maxAnisotropy, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Watch chapter ring dial markings (razor-sharp high-res transparent ring)
  const [dialC, dialCtx] = createCanvas(1024, 1024);
  dialCtx.clearRect(0, 0, 1024, 1024);
  dialCtx.save();
  dialCtx.translate(512, 512);
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2;
    const isMajor = i % 5 === 0;
    const rOuter = 472;
    const rInner = isMajor ? 426 : 448;
    dialCtx.strokeStyle = isMajor ? '#e8ecf2' : 'rgba(218,224,234,0.65)';
    dialCtx.lineWidth = isMajor ? 7 : 3;
    dialCtx.beginPath();
    dialCtx.moveTo(Math.cos(angle) * rInner, Math.sin(angle) * rInner);
    dialCtx.lineTo(Math.cos(angle) * rOuter, Math.sin(angle) * rOuter);
    dialCtx.stroke();
  }
  dialCtx.fillStyle = '#f59e0b';
  dialCtx.font = '600 32px "Outfit", sans-serif';
  dialCtx.textAlign = 'center';
  dialCtx.textBaseline = 'middle';
  ['12', '3', '6', '9'].forEach((num, idx) => {
    const angle = idx * (Math.PI / 2) - Math.PI / 2;
    const r = 382;
    dialCtx.fillStyle = idx === 0 ? '#f59e0b' : '#e2e8f0';
    dialCtx.fillText(num, Math.cos(angle) * r, Math.sin(angle) * r);
  });
  dialCtx.restore();
  const chapterDial = track(finalizeTexture(dialC, true, maxAnisotropy, 1, 1));
  chapterDial.wrapS = THREE.ClampToEdgeWrapping;
  chapterDial.wrapT = THREE.ClampToEdgeWrapping;

  // 9. Microscope vernier scale texture
  const [vernC, vernCtx] = createCanvas(512, 64);
  vernCtx.fillStyle = '#1b1f27';
  vernCtx.fillRect(0, 0, 512, 64);
  vernCtx.strokeStyle = '#cbd5e1';
  vernCtx.fillStyle = '#cbd5e1';
  vernCtx.font = '500 18px "JetBrains Mono", monospace';
  vernCtx.textAlign = 'center';
  for (let i = 0; i <= 40; i++) {
    const x = 24 + (i / 40) * 464;
    const major = i % 5 === 0;
    vernCtx.lineWidth = major ? 2 : 1;
    vernCtx.beginPath();
    vernCtx.moveTo(x, 0);
    vernCtx.lineTo(x, major ? 24 : 13);
    vernCtx.stroke();
    if (major) {
      vernCtx.fillText(String(i * 2), x, 48);
    }
  }
  const vernierScale = track(finalizeTexture(vernC, true, maxAnisotropy, 1, 1));
  vernierScale.wrapS = THREE.ClampToEdgeWrapping;
  vernierScale.wrapT = THREE.ClampToEdgeWrapping;

  return {
    brushedBump,
    brushedRoughness,
    genevaAlbedo,
    genevaBump,
    concreteAlbedo,
    concreteRoughness,
    travertineAlbedo,
    knurlBump,
    plinthGrid,
    contactShadow,
    chapterDial,
    vernierScale,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}

export function createTextLabelTexture(
  text: string,
  options: {
    width?: number;
    height?: number;
    color?: string;
    bgColor?: string;
    fontSize?: number;
    align?: CanvasTextAlign;
  } = {},
): THREE.CanvasTexture {
  const width = options.width ?? 512;
  const height = options.height ?? 96;
  const [canvas, ctx] = createCanvas(width, height);
  ctx.clearRect(0, 0, width, height);
  if (options.bgColor) {
    ctx.fillStyle = options.bgColor;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.fillStyle = options.color ?? '#e2e8f0';
  ctx.font = `600 ${options.fontSize ?? 34}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = options.align ?? 'center';
  ctx.textBaseline = 'middle';
  const x = options.align === 'left' ? 16 : options.align === 'right' ? width - 16 : width / 2;
  ctx.fillText(text.slice(0, 22), x, height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
