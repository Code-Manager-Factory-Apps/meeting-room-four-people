import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

const TILE_METRES = 0.6;
const ROOM_WIDTH = 7.4;
const ROOM_DEPTH = 5.2;

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makeTexture(canvas, { color = true, repeat = null } = {}) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  texture.wrapS = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  texture.wrapT = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  if (repeat) texture.repeat.set(repeat[0], repeat[1]);
  texture.needsUpdate = true;
  return texture;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function trackedText(ctx, text, centerX, y, tracking) {
  const widths = [...text].map((character) => ctx.measureText(character).width);
  const totalWidth = widths.reduce((sum, width) => sum + width, 0) + tracking * (text.length - 1);
  let x = centerX - totalWidth / 2;
  [...text].forEach((character, index) => {
    ctx.fillText(character, x, y);
    x += widths[index] + tracking;
  });
}

function drawSpeckles(ctx, width, height, seed, count, palette, maxRadius = 2) {
  const random = seededRandom(seed);
  for (let i = 0; i < count; i += 1) {
    const color = palette[Math.floor(random() * palette.length)];
    const radius = 0.3 + random() * maxRadius;
    ctx.globalAlpha = 0.035 + random() * 0.12;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(random() * width, random() * height, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A single glossy 60 cm ceramic tile, repeated to cover the 7.4 × 5.2 m floor. */
export function createFloorTexture() {
  const size = 768;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c9cbc8';
  ctx.fillRect(0, 0, size, size);

  const grout = 10;
  const tile = ctx.createLinearGradient(0, grout, size, size - grout);
  tile.addColorStop(0, '#f7f7f3');
  tile.addColorStop(0.52, '#f0f0ec');
  tile.addColorStop(1, '#e9eae6');
  ctx.fillStyle = tile;
  ctx.fillRect(grout, grout, size - grout * 2, size - grout * 2);

  const reflection = ctx.createLinearGradient(35, 40, size - 40, size - 80);
  reflection.addColorStop(0, 'rgba(255,255,255,0.24)');
  reflection.addColorStop(0.45, 'rgba(255,255,255,0.04)');
  reflection.addColorStop(0.74, 'rgba(255,255,255,0.11)');
  reflection.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = reflection;
  ctx.fillRect(grout, grout, size - grout * 2, size - grout * 2);

  drawSpeckles(ctx, size, size, 1581, 650, ['#aeb4b1', '#ffffff', '#b9bfbc'], 1.15);
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 2;
  ctx.strokeRect(grout + 2, grout + 2, size - 2 * grout - 4, size - 2 * grout - 4);
  ctx.strokeStyle = 'rgba(145,149,146,0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(grout + 5, grout + 5, size - 2 * grout - 10, size - 2 * grout - 10);

  return makeTexture(canvas, { repeat: [ROOM_WIDTH / TILE_METRES, ROOM_DEPTH / TILE_METRES] });
}

/** Linear grayscale roughness map paired with createFloorTexture(). */
export function createFloorRoughnessTexture() {
  const size = 768;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#a0a0a0';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#555555';
  ctx.fillRect(10, 10, size - 20, size - 20);

  const glaze = ctx.createLinearGradient(10, 10, size - 10, size - 10);
  glaze.addColorStop(0, '#383838');
  glaze.addColorStop(0.45, '#454545');
  glaze.addColorStop(1, '#5b5b5b');
  ctx.fillStyle = glaze;
  ctx.fillRect(10, 10, size - 20, size - 20);

  const random = seededRandom(7822);
  for (let i = 0; i < 520; i += 1) {
    const tone = 58 + Math.floor(random() * 28);
    ctx.fillStyle = `rgba(${tone},${tone},${tone},${0.05 + random() * 0.12})`;
    ctx.fillRect(12 + random() * (size - 24), 12 + random() * (size - 24), 1 + random() * 4, 1 + random() * 4);
  }
  ctx.strokeStyle = '#a0a0a0';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);
  return makeTexture(canvas, { color: false, repeat: [ROOM_WIDTH / TILE_METRES, ROOM_DEPTH / TILE_METRES] });
}

/** White acoustic ceiling panel with fine dark suspension-grid edges. */
export function createCeilingTexture() {
  const size = 768;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const panel = ctx.createLinearGradient(0, 0, size, size);
  panel.addColorStop(0, '#f7f7f4');
  panel.addColorStop(0.5, '#eeeeeb');
  panel.addColorStop(1, '#e5e6e2');
  ctx.fillStyle = panel;
  ctx.fillRect(0, 0, size, size);
  drawSpeckles(ctx, size, size, 3921, 430, ['#c5c8c5', '#ffffff', '#d2d3d0'], 1.1);

  const grid = 16;
  ctx.fillStyle = '#171a1c';
  ctx.fillRect(0, 0, size, grid);
  ctx.fillRect(0, size - grid, size, grid);
  ctx.fillRect(0, 0, grid, size);
  ctx.fillRect(size - grid, 0, grid, size);
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillRect(grid, grid, size - grid * 2, 4);
  ctx.fillRect(grid, grid, 4, size - grid * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(grid, size - grid - 4, size - grid * 2, 4);
  ctx.fillRect(size - grid - 4, grid, 4, size - grid * 2);
  return makeTexture(canvas, { repeat: [ROOM_WIDTH / TILE_METRES, ROOM_DEPTH / TILE_METRES] });
}

/** Procedural oak veneer. Use tone 'light' or 'warm' for the two room finishes. */
export function createOakTexture(tone = 'light') {
  const size = 1024;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const warm = tone === 'warm';
  const base = warm ? ['#b77842', '#c88c53', '#a96f3d'] : ['#d3a66f', '#dfb982', '#c49760'];
  const random = seededRandom(warm ? 41573 : 30917);
  const baseGradient = ctx.createLinearGradient(0, 0, 0, size);
  baseGradient.addColorStop(0, base[0]);
  baseGradient.addColorStop(0.5, base[1]);
  baseGradient.addColorStop(1, base[2]);
  ctx.fillStyle = baseGradient;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 48; i += 1) {
    const y = random() * size;
    const amplitude = 1.5 + random() * 13;
    const phase = random() * Math.PI * 2;
    const frequency = 0.002 + random() * 0.009;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      const offset = Math.sin(x * frequency + phase) * amplitude + Math.sin(x * frequency * 0.31 + phase) * amplitude * 0.34;
      ctx.lineTo(x, y + offset);
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(99,55,26,0.12)' : 'rgba(255,235,192,0.14)';
    ctx.lineWidth = 1 + random() * (i % 5 === 0 ? 6 : 2);
    ctx.stroke();
  }

  for (let i = 0; i < 300; i += 1) {
    const y = random() * size;
    const x = random() * size;
    const length = 20 + random() * 270;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + length * 0.3, y - 2 + random() * 4, x + length * 0.7, y - 2 + random() * 4, x + length, y + (random() - 0.5) * 3);
    ctx.strokeStyle = random() > 0.55 ? 'rgba(102,61,31,0.16)' : 'rgba(255,240,204,0.19)';
    ctx.lineWidth = 0.5 + random() * 2.4;
    ctx.stroke();
  }

  for (let i = 0; i < 5; i += 1) {
    const x = 100 + random() * (size - 200);
    const y = random() * size;
    const radiusX = 12 + random() * 20;
    const radiusY = 3 + random() * 7;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((random() - 0.5) * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(93,56,31,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, radiusX * 0.58, radiusY * 0.52, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(250,220,170,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  const satin = ctx.createLinearGradient(0, 0, 0, size);
  satin.addColorStop(0, 'rgba(255,245,219,0.12)');
  satin.addColorStop(0.35, 'rgba(255,255,255,0)');
  satin.addColorStop(1, 'rgba(84,45,19,0.08)');
  ctx.fillStyle = satin;
  ctx.fillRect(0, 0, size, size);
  return makeTexture(canvas);
}

function drawMountainRange(ctx, points, fill, snowLines = null) {
  ctx.beginPath();
  ctx.moveTo(0, 840);
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(1536, 840);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  if (snowLines) {
    snowLines.forEach((shape) => {
      ctx.beginPath();
      ctx.moveTo(shape[0][0], shape[0][1]);
      shape.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.closePath();
      ctx.fillStyle = 'rgba(247,249,245,0.91)';
      ctx.fill();
    });
  }
}

function drawLogo(ctx) {
  const x = 1162;
  const y = 52;
  const width = 315;
  const height = 94;
  roundRect(ctx, x, y, width, height, 17);
  ctx.fillStyle = 'rgba(9,24,39,0.43)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.translate(x + 24, y + 20);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#c7e9ef';
  ctx.beginPath();
  ctx.moveTo(5, 14);
  ctx.lineTo(31, 0);
  ctx.lineTo(57, 14);
  ctx.lineTo(57, 43);
  ctx.lineTo(31, 58);
  ctx.lineTo(5, 43);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#f2c877';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(14, 35);
  ctx.lineTo(31, 25);
  ctx.lineTo(48, 35);
  ctx.lineTo(31, 47);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 43px Arial, Helvetica, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('SELISE', x + 104, y + 48);
}

/** 1536 × 840 Alpine poster artwork, including a crisp top-right SELISE mark. */
export function createPosterTexture() {
  const width = 1536;
  const height = 840;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#607f9b');
  sky.addColorStop(0.29, '#9bb8c6');
  sky.addColorStop(0.57, '#e8c9ae');
  sky.addColorStop(1, '#d6d3c7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const sunGlow = ctx.createRadialGradient(1130, 390, 8, 1130, 390, 320);
  sunGlow.addColorStop(0, 'rgba(255,237,204,0.5)');
  sunGlow.addColorStop(1, 'rgba(255,237,204,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(700, 50, 800, 700);

  drawMountainRange(ctx,
    [[0, 481], [142, 354], [223, 413], [379, 273], [516, 424], [667, 303], [828, 460], [976, 340], [1127, 434], [1283, 295], [1434, 397], [1536, 326]],
    '#8199a4');
  drawMountainRange(ctx,
    [[0, 560], [126, 443], [240, 512], [374, 329], [498, 481], [651, 237], [790, 442], [924, 348], [1088, 512], [1255, 300], [1384, 461], [1536, 350]],
    '#5c7483', [
      [[374, 329], [348, 373], [369, 366], [384, 396], [400, 375], [423, 406], [403, 346]],
      [[651, 237], [613, 301], [640, 283], [656, 316], [677, 278], [704, 326], [687, 274]],
      [[1255, 300], [1221, 347], [1248, 334], [1267, 367], [1284, 337], [1315, 378], [1294, 320]],
    ]);
  drawMountainRange(ctx,
    [[0, 640], [166, 535], [319, 597], [480, 463], [640, 568], [814, 442], [969, 563], [1128, 462], [1284, 582], [1420, 477], [1536, 540]],
    '#3e5962', [
      [[480, 463], [455, 502], [480, 495], [500, 519], [521, 488], [545, 527], [514, 480]],
      [[814, 442], [779, 493], [806, 478], [822, 510], [846, 477], [871, 512], [841, 460]],
      [[1128, 462], [1100, 506], [1126, 495], [1145, 523], [1166, 489], [1194, 526], [1160, 476]],
    ]);

  const valley = ctx.createLinearGradient(0, 590, 0, height);
  valley.addColorStop(0, '#687e75');
  valley.addColorStop(1, '#253b42');
  ctx.fillStyle = valley;
  ctx.beginPath();
  ctx.moveTo(0, 610);
  ctx.bezierCurveTo(270, 568, 376, 714, 690, 656);
  ctx.bezierCurveTo(965, 599, 1214, 684, 1536, 587);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  const water = ctx.createLinearGradient(0, 696, 0, height);
  water.addColorStop(0, 'rgba(175,196,192,0.78)');
  water.addColorStop(0.45, 'rgba(87,125,133,0.9)');
  water.addColorStop(1, 'rgba(42,72,81,0.96)');
  ctx.fillStyle = water;
  ctx.beginPath();
  ctx.moveTo(400, 713);
  ctx.bezierCurveTo(647, 662, 919, 710, 1207, 672);
  ctx.lineTo(1339, 840);
  ctx.lineTo(298, 840);
  ctx.closePath();
  ctx.fill();

  const random = seededRandom(44019);
  ctx.lineCap = 'round';
  for (let i = 0; i < 44; i += 1) {
    const y = 718 + random() * 108;
    const x = 380 + random() * 890;
    const length = 28 + random() * 155;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y + (random() - 0.5) * 3);
    ctx.strokeStyle = `rgba(226,236,227,${0.08 + random() * 0.18})`;
    ctx.lineWidth = 1 + random() * 3;
    ctx.stroke();
  }

  for (let i = 0; i < 55; i += 1) {
    const x = random() * width;
    const baseY = 660 + random() * 180;
    const h = 18 + random() * 74;
    const r = 5 + random() * 13;
    ctx.fillStyle = i % 4 === 0 ? '#273e3c' : '#314d46';
    ctx.beginPath();
    ctx.moveTo(x, baseY - h);
    ctx.lineTo(x - r, baseY - h * 0.24);
    ctx.lineTo(x - r * 0.48, baseY - h * 0.28);
    ctx.lineTo(x - r * 1.18, baseY + 1);
    ctx.lineTo(x + r * 1.18, baseY + 1);
    ctx.lineTo(x + r * 0.48, baseY - h * 0.28);
    ctx.lineTo(x + r, baseY - h * 0.24);
    ctx.closePath();
    ctx.fill();
  }

  const vignette = ctx.createRadialGradient(width * 0.5, height * 0.44, 250, width * 0.5, height * 0.5, 1050);
  vignette.addColorStop(0, 'rgba(255,255,255,0)');
  vignette.addColorStop(1, 'rgba(15,28,37,0.23)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  drawLogo(ctx);
  return makeTexture(canvas);
}

/** 1024 × 340 charcoal wayfinding plaque with right-reading sans-serif text. */
export function createPlaqueTexture() {
  const width = 1024;
  const height = 340;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const metal = ctx.createLinearGradient(0, 0, 0, height);
  metal.addColorStop(0, '#343a40');
  metal.addColorStop(0.22, '#252b31');
  metal.addColorStop(0.78, '#1d2328');
  metal.addColorStop(1, '#30363a');
  ctx.fillStyle = metal;
  ctx.fillRect(0, 0, width, height);

  for (let y = 14; y < height; y += 7) {
    ctx.fillStyle = y % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.028)';
    ctx.fillRect(0, y, width, 1);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 5;
  ctx.strokeRect(11, 11, width - 22, height - 22);
  ctx.strokeStyle = 'rgba(0,0,0,0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  [[34, 34], [width - 34, 34], [34, height - 34], [width - 34, height - 34]].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '600 78px Arial, Helvetica, sans-serif';
  ctx.shadowColor = 'rgba(255,255,255,0.24)';
  ctx.shadowBlur = 2;
  trackedText(ctx, 'MEETING ROOM', width / 2, height / 2 + 3, 8);
  ctx.shadowBlur = 0;
  return makeTexture(canvas);
}

function drawDashboardScreen(ctx, width, height) {
  ctx.fillStyle = '#0c1625';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#111f32';
  ctx.fillRect(0, 0, 190, height);
  ctx.fillStyle = '#ecf2fa';
  ctx.font = '700 28px Arial, Helvetica, sans-serif';
  ctx.fillText('NORTHSTAR', 26, 48);
  ctx.fillStyle = '#6f829b';
  ctx.font = '14px Arial, Helvetica, sans-serif';
  ['Workspace', 'Projects', 'Analytics', 'Team space', 'Settings'].forEach((label, index) => {
    const y = 116 + index * 54;
    if (index === 1) {
      roundRect(ctx, 14, y - 27, 162, 38, 9);
      ctx.fillStyle = '#233b59';
      ctx.fill();
    }
    ctx.fillStyle = index === 1 ? '#ffffff' : '#8ca0b8';
    ctx.fillText(label, 31, y);
  });

  const left = 230;
  ctx.fillStyle = '#a9b8cb';
  ctx.font = '14px Arial, Helvetica, sans-serif';
  ctx.fillText('MONDAY, 18 DECEMBER', left, 42);
  ctx.fillStyle = '#f5f7fb';
  ctx.font = '600 32px Arial, Helvetica, sans-serif';
  ctx.fillText('Team overview', left, 91);
  ctx.fillStyle = '#91a0b4';
  ctx.font = '16px Arial, Helvetica, sans-serif';
  ctx.fillText('Project health and delivery this week', left, 121);

  const cardY = 151;
  const cardW = 235;
  const cardGap = 18;
  ['12 active projects', '86% on track', '24 team members'].forEach((label, index) => {
    const x = left + index * (cardW + cardGap);
    roundRect(ctx, x, cardY, cardW, 105, 12);
    ctx.fillStyle = '#17273b';
    ctx.fill();
    ctx.fillStyle = '#95a8c0';
    ctx.font = '14px Arial, Helvetica, sans-serif';
    ctx.fillText(label.split(' ').slice(1).join(' '), x + 18, cardY + 27);
    ctx.fillStyle = index === 1 ? '#55d6b3' : '#f5f7fb';
    ctx.font = '600 30px Arial, Helvetica, sans-serif';
    ctx.fillText(label.split(' ')[0], x + 18, cardY + 71);
  });

  roundRect(ctx, left, 277, 470, 195, 13);
  ctx.fillStyle = '#15253a';
  ctx.fill();
  ctx.fillStyle = '#dce6f3';
  ctx.font = '600 18px Arial, Helvetica, sans-serif';
  ctx.fillText('Delivery trend', left + 18, 307);
  ctx.strokeStyle = '#293d57';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const y = 338 + i * 34;
    ctx.beginPath();
    ctx.moveTo(left + 18, y);
    ctx.lineTo(left + 448, y);
    ctx.stroke();
  }
  ctx.beginPath();
  [[left + 22, 428], [left + 86, 403], [left + 150, 415], [left + 216, 372], [left + 282, 388], [left + 348, 348], [left + 434, 360]].forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = '#53d4b0';
  ctx.lineWidth = 4;
  ctx.stroke();

  roundRect(ctx, 722, 277, 230, 195, 13);
  ctx.fillStyle = '#15253a';
  ctx.fill();
  ctx.fillStyle = '#dce6f3';
  ctx.font = '600 18px Arial, Helvetica, sans-serif';
  ctx.fillText('Milestones', 741, 307);
  ['Design review', 'Prototype', 'Stakeholder demo'].forEach((label, index) => {
    const y = 347 + index * 42;
    ctx.fillStyle = index === 0 ? '#55d6b3' : '#647993';
    ctx.beginPath();
    ctx.arc(749, y - 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b7c4d5';
    ctx.font = '14px Arial, Helvetica, sans-serif';
    ctx.fillText(label, 767, y);
  });
}

function drawDocumentScreen(ctx, width, height) {
  ctx.fillStyle = '#dfe7ef';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, 46);
  ctx.fillStyle = '#31445c';
  ctx.font = '600 17px Arial, Helvetica, sans-serif';
  ctx.fillText('Field Notes  /  Weekly planning', 24, 30);
  ctx.fillStyle = '#5c7189';
  ctx.font = '13px Arial, Helvetica, sans-serif';
  ctx.fillText('File     Edit     View     Insert     Share', 615, 30);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(160, 76, 630, 405);
  ctx.fillStyle = '#24374f';
  ctx.font = '700 26px Arial, Helvetica, sans-serif';
  ctx.fillText('Weekly product sync', 204, 123);
  ctx.fillStyle = '#718198';
  ctx.font = '13px Arial, Helvetica, sans-serif';
  ctx.fillText('Monday, 18 December  ·  10:30 AM', 204, 151);
  ctx.strokeStyle = '#e2e8ef';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(204, 173);
  ctx.lineTo(747, 173);
  ctx.stroke();

  const lines = [
    ['Agenda', true],
    ['01   Review design handoff and open questions', false],
    ['02   Confirm owners for the January release', false],
    ['03   Align on customer research sessions', false],
    ['Decisions', true],
    ['•  Share updated prototype with the wider team', false],
    ['•  Keep the first rollout focused on core workflows', false],
  ];
  let y = 207;
  lines.forEach(([text, heading]) => {
    ctx.fillStyle = heading ? '#2b4260' : '#52647a';
    ctx.font = heading ? '600 17px Arial, Helvetica, sans-serif' : '14px Arial, Helvetica, sans-serif';
    ctx.fillText(text, 204, y);
    y += heading ? 30 : 34;
  });

  roundRect(ctx, 820, 76, 132, 405, 12);
  ctx.fillStyle = '#f5f8fb';
  ctx.fill();
  ctx.fillStyle = '#3a506a';
  ctx.font = '600 14px Arial, Helvetica, sans-serif';
  ctx.fillText('Participants', 837, 108);
  const names = [['AM', '#c47c64'], ['JL', '#7188c4'], ['SK', '#6b9b8d'], ['RP', '#bb9a61']];
  names.forEach(([initials, color], index) => {
    const yPos = 153 + index * 58;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(851, yPos, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 11px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(initials, 851, yPos + 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64758a';
    ctx.font = '12px Arial, Helvetica, sans-serif';
    ctx.fillText(['A. Morgan', 'J. Lee', 'S. Khan', 'R. Patel'][index], 876, yPos + 4);
  });
}

/** Office UI for a laptop display; variant 'document' draws notes, otherwise a dashboard. */
export function createLaptopScreenTexture(variant = 'dashboard') {
  const width = 1024;
  const height = 512;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (variant === 'document' || variant === 'notes') drawDocumentScreen(ctx, width, height);
  else drawDashboardScreen(ctx, width, height);

  const bezel = ctx.createLinearGradient(0, height - 34, 0, height);
  bezel.addColorStop(0, 'rgba(5,9,15,0)');
  bezel.addColorStop(1, 'rgba(5,9,15,0.30)');
  ctx.fillStyle = bezel;
  ctx.fillRect(0, height - 34, width, 34);
  return makeTexture(canvas);
}

function drawWeave(ctx, size, seed) {
  const random = seededRandom(seed);
  for (let y = 0; y < size; y += 4) {
    const shade = Math.floor(224 + random() * 23);
    ctx.fillStyle = `rgba(${shade},${shade},${shade - 2},0.22)`;
    ctx.fillRect(0, y, size, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.fillRect(0, y + 1, size, 1);
  }
  for (let x = 1; x < size; x += 9) {
    const alpha = 0.06 + random() * 0.08;
    ctx.fillStyle = `rgba(135,143,145,${alpha})`;
    ctx.fillRect(x, 0, 1, size);
  }
}

function drawBlindSilhouettes(ctx, size) {
  ctx.save();
  ctx.filter = 'blur(23px)';
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#7b7771';
  [0.23, 0.50, 0.76].forEach((fraction, index) => {
    const x = size * fraction;
    const y = size * (0.26 + (index === 1 ? 0.035 : 0));
    ctx.fillRect(x - 3, 0, 6, y - 5);
    ctx.beginPath();
    ctx.ellipse(x, y, 33, 14, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(x + 33, y + 7);
    ctx.lineTo(x - 33, y + 7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y + 28, 16, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.globalAlpha = 0.19;
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#77736d';
  ctx.beginPath();
  ctx.moveTo(size * 0.14, size * 0.76);
  ctx.lineTo(size * 0.14, size * 0.60);
  ctx.quadraticCurveTo(size * 0.14, size * 0.49, size * 0.25, size * 0.49);
  ctx.quadraticCurveTo(size * 0.36, size * 0.49, size * 0.36, size * 0.60);
  ctx.lineTo(size * 0.36, size * 0.77);
  ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(size * 0.11, size * 0.76);
  ctx.lineTo(size * 0.39, size * 0.76);
  ctx.moveTo(size * 0.15, size * 0.81);
  ctx.lineTo(size * 0.13, size * 0.94);
  ctx.moveTo(size * 0.35, size * 0.81);
  ctx.lineTo(size * 0.38, size * 0.94);
  ctx.stroke();
  ctx.restore();
}

/** Woven white blind; pass true for the softly shaded window-side lamp/chair silhouettes. */
export function createBlindTexture(withSilhouette = false) {
  const size = 1024;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const base = ctx.createLinearGradient(0, 0, size, size * 0.3);
  base.addColorStop(0, '#f8f8f4');
  base.addColorStop(0.52, '#efefeb');
  base.addColorStop(1, '#e5e6e2');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  if (withSilhouette) drawBlindSilhouettes(ctx, size);
  drawWeave(ctx, size, withSilhouette ? 7581 : 3277);

  const sideShade = ctx.createLinearGradient(0, 0, size, 0);
  sideShade.addColorStop(0, 'rgba(80,87,87,0.11)');
  sideShade.addColorStop(0.08, 'rgba(255,255,255,0)');
  sideShade.addColorStop(0.92, 'rgba(255,255,255,0)');
  sideShade.addColorStop(1, 'rgba(80,87,87,0.12)');
  ctx.fillStyle = sideShade;
  ctx.fillRect(0, 0, size, size);
  return makeTexture(canvas);
}

export function createWindowBlindTexture() {
  return createBlindTexture(true);
}

export function createLeftBlindTexture() {
  return createBlindTexture(false);
}

/** Build the full set once so materials can share each generated canvas. */
export function createTextures() {
  const floor = createFloorTexture();
  const floorRoughness = createFloorRoughnessTexture();
  const ceiling = createCeilingTexture();
  const oakLight = createOakTexture('light');
  const oakWarm = createOakTexture('warm');
  const poster = createPosterTexture();
  const plaque = createPlaqueTexture();
  const laptopScreen = createLaptopScreenTexture('dashboard');
  const laptopScreenAlt = createLaptopScreenTexture('document');
  const windowBlind = createWindowBlindTexture();
  const leftBlind = createLeftBlindTexture();

  return {
    floor,
    floorColor: floor,
    floorRoughness,
    roughness: floorRoughness,
    ceiling,
    ceilingColor: ceiling,
    oakLight,
    woodLight: oakLight,
    oakWarm,
    woodWarm: oakWarm,
    poster,
    posterArt: poster,
    plaque,
    plaqueArt: plaque,
    laptopScreen,
    laptopScreen1: laptopScreen,
    laptopScreen2: laptopScreenAlt,
    laptopScreenAlt,
    laptopScreenDocument: laptopScreenAlt,
    windowBlind,
    blindWindow: windowBlind,
    blind: windowBlind,
    leftBlind,
    blindClean: leftBlind,
  };
}
