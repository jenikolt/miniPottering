// miniPottering · materials.js
// Процедурные текстуры и общая библиотека материалов. Никаких внешних файлов.
// Все генераторы детерминированы по seed. Текстуры рисуются на canvas при запуске.
import * as THREE from 'three';

// -----------------------------------------------------------------------------
// Детерминированный генератор случайных чисел (mulberry32)
// -----------------------------------------------------------------------------
export function mulberry32(seed = 1) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rr = (rng, a, b) => a + (b - a) * rng();
const ri = (rng, a, b) => Math.floor(rr(rng, a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(w, h, draw, opt = {}) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = opt.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = opt.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (opt.repeat) t.repeat.set(opt.repeat[0], opt.repeat[1]);
  t.anisotropy = opt.anisotropy || 8;
  t.name = opt.name || 'procedural';
  t.needsUpdate = true;
  return { texture: t, canvas };
}

function shade(hex, k = 1) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return '#' + c.getHexString();
}
function rgba(hex, a = 1) {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
}
function speckle(ctx, w, h, rng, count, colors, maxR = 2, alpha = 0.2) {
  for (let i = 0; i < count; i += 1) {
    ctx.globalAlpha = alpha * rr(rng, 0.25, 1);
    ctx.fillStyle = pick(rng, colors);
    const r = rr(rng, 0.4, maxR);
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// -----------------------------------------------------------------------------
// Текстуры: дерево, штукатурка, кирпич, камень
// -----------------------------------------------------------------------------
function drawFloorWood(ctx, w, h) {
  const rng = mulberry32(4811);
  ctx.fillStyle = '#60452c';
  ctx.fillRect(0, 0, w, h);
  const cols = 7;
  const cw = w / cols;
  for (let c = 0; c < cols; c += 1) {
    const x = c * cw;
    const tone = pick(rng, ['#6d4d30', '#755434', '#5c4029', '#69482c', '#795638', '#65452b']);
    ctx.fillStyle = tone;
    ctx.fillRect(x, 0, cw - 2, h);
    // продольные волокна
    for (let g = 0; g < 46; g += 1) {
      ctx.strokeStyle = rgba(pick(rng, ['#3d2a19', '#8a6540', '#4b331f', '#a17a50']), rr(rng, 0.12, 0.4));
      ctx.lineWidth = rr(rng, 0.6, 2.1);
      const gx = x + rr(rng, 5, cw - 8);
      ctx.beginPath();
      ctx.moveTo(gx, -10);
      ctx.bezierCurveTo(gx + rr(rng, -12, 12), h * 0.33, gx + rr(rng, -14, 14), h * 0.66, gx + rr(rng, -8, 8), h + 10);
      ctx.stroke();
    }
    // сучки
    if (rng() < 0.72) {
      const kx = x + rr(rng, 25, cw - 25);
      const ky = rr(rng, 80, h - 80);
      for (let ring = 0; ring < 5; ring += 1) {
        ctx.strokeStyle = rgba('#2d1e12', 0.27 - ring * 0.035);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 6 + ring * 4.2, 11 + ring * 6.4, rr(rng, -0.18, 0.18), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(40,26,15,.42)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // поперечные стыки досок
    const joints = ri(rng, 1, 2);
    for (let j = 0; j < joints; j += 1) {
      const jy = (j + 0.4 + rng() * 0.2) * (h / joints);
      ctx.fillStyle = 'rgba(22,14,9,.75)';
      ctx.fillRect(x, jy, cw - 2, 3);
      ctx.fillStyle = 'rgba(185,145,95,.16)';
      ctx.fillRect(x, jy + 3, cw - 2, 1);
      for (const nx of [x + 12, x + cw - 16]) {
        ctx.fillStyle = 'rgba(18,16,14,.85)';
        ctx.beginPath(); ctx.arc(nx, jy + 9, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(176,140,92,.38)';
        ctx.beginPath(); ctx.arc(nx - 0.8, jy + 8.2, 1, 0, Math.PI * 2); ctx.fill();
      }
    }
    // тёмный шов между досками
    ctx.fillStyle = 'rgba(19,13,8,.9)';
    ctx.fillRect(x - 1.5, 0, 4, h);
    ctx.fillStyle = 'rgba(196,154,102,.22)';
    ctx.fillRect(x + 3, 0, 1.4, h);
    // потёртости
    for (let k = 0; k < 10; k += 1) {
      ctx.fillStyle = rgba(pick(rng, ['#b38b5c', '#3f2b1b', '#9f7748']), rr(rng, 0.04, 0.12));
      ctx.beginPath();
      ctx.ellipse(x + rr(rng, 12, cw - 12), rr(rng, 0, h), rr(rng, 4, 20), rr(rng, 14, 75), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // пыль и общая неравномерность
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(25,16,10,.10)');
  grad.addColorStop(0.5, 'rgba(203,165,115,.05)');
  grad.addColorStop(1, 'rgba(25,16,10,.14)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  speckle(ctx, w, h, rng, 700, ['#2a1c11', '#c5a070', '#553922'], 1.8, 0.18);
}

function drawWoodGrain(ctx, w, h, base, dark, light, seed = 1) {
  const rng = mulberry32(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 72; i += 1) {
    ctx.strokeStyle = rgba(pick(rng, [dark, dark, light, base]), rr(rng, 0.14, 0.45));
    ctx.lineWidth = rr(rng, 0.7, 2.8);
    const y = rr(rng, -20, h + 20);
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.bezierCurveTo(w * 0.3, y + rr(rng, -24, 24), w * 0.66, y + rr(rng, -22, 22), w + 20, y + rr(rng, -16, 16));
    ctx.stroke();
  }
  for (let k = 0; k < 3; k += 1) {
    const kx = rr(rng, 60, w - 60); const ky = rr(rng, 50, h - 50);
    for (let ring = 0; ring < 5; ring += 1) {
      ctx.strokeStyle = rgba(dark, 0.36 - ring * 0.05);
      ctx.lineWidth = rr(rng, 1, 2.2);
      ctx.beginPath(); ctx.ellipse(kx, ky, 10 + ring * 7, 5 + ring * 4, rr(rng, -0.2, 0.2), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = rgba(dark, 0.5); ctx.beginPath(); ctx.ellipse(kx, ky, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 42; i += 1) {
    ctx.strokeStyle = rgba(light, rr(rng, 0.04, 0.14));
    ctx.lineWidth = rr(rng, 1, 4);
    const y = rr(rng, 0, h);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + rr(rng, -10, 10)); ctx.stroke();
  }
  speckle(ctx, w, h, rng, 240, [dark, light], 1.4, 0.15);
}

function drawPlaster(ctx, w, h) {
  const rng = mulberry32(90317);
  ctx.fillStyle = '#cdb894'; ctx.fillRect(0, 0, w, h);
  // большие пятна старой штукатурки
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * w, y = rng() * h, r = rr(rng, 40, 260);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = pick(rng, ['#b09973', '#dfceb0', '#c1a984', '#d6c3a1', '#a8916e']);
    g.addColorStop(0, rgba(c, rr(rng, 0.1, 0.34)));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // мелкая крапчатость
  speckle(ctx, w, h, rng, 7000, ['#8e7a5e', '#f1e4c8', '#a08a6c', '#d9c8a7'], 1.5, 0.16);
  // трещины-паутинки
  for (let c = 0; c < 18; c += 1) {
    let x = rng() * w, y = rng() * h;
    let ang = rr(rng, -0.6, 0.6) + (rng() < 0.5 ? Math.PI : 0);
    ctx.strokeStyle = rgba('#554634', rr(rng, 0.22, 0.5));
    ctx.lineWidth = rr(rng, 0.7, 1.8);
    ctx.beginPath(); ctx.moveTo(x, y);
    const len = ri(rng, 5, 18);
    for (let s = 0; s < len; s += 1) {
      ang += rr(rng, -0.7, 0.7);
      x += Math.cos(ang) * rr(rng, 8, 28); y += Math.sin(ang) * rr(rng, 8, 28);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // потёки сырости сверху
  for (let s = 0; s < 9; s += 1) {
    const x = rr(rng, 0, w); const len = rr(rng, 80, 330);
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, 'rgba(86,70,48,.22)'); g.addColorStop(1, 'rgba(86,70,48,0)');
    ctx.fillStyle = g; ctx.fillRect(x, 0, rr(rng, 10, 46), len);
  }
  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0, 'rgba(68,52,34,.14)'); vg.addColorStop(0.35, 'rgba(255,240,210,.05)'); vg.addColorStop(1, 'rgba(60,45,30,.24)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}

function drawBrick(ctx, w, h, palette, mortar, seed = 1, soot = true) {
  const rng = mulberry32(seed);
  ctx.fillStyle = mortar; ctx.fillRect(0, 0, w, h);
  const rows = 14, bw = 128, bh = h / rows, gap = 7;
  for (let r = 0; r < rows; r += 1) {
    const off = r % 2 === 0 ? 0 : -bw / 2;
    for (let c = -1; c <= w / bw + 1; c += 1) {
      const x = c * bw + off + gap / 2;
      const y = r * bh + gap / 2;
      const bwid = bw - gap, bhei = bh - gap;
      ctx.fillStyle = pick(rng, palette);
      ctx.fillRect(x, y, bwid, bhei);
      const g = ctx.createLinearGradient(x, y, x, y + bhei);
      g.addColorStop(0, 'rgba(255,220,180,.13)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,10,5,.25)');
      ctx.fillStyle = g; ctx.fillRect(x, y, bwid, bhei);
      // сколы и шероховатости
      for (let k = 0; k < 12; k += 1) {
        ctx.fillStyle = rgba(pick(rng, ['#2b1b14', '#d48d62', '#6d3f30', '#e2b18a']), rr(rng, 0.08, 0.34));
        ctx.beginPath(); ctx.arc(x + rr(rng, 2, bwid - 2), y + rr(rng, 2, bhei - 2), rr(rng, 1, 5), 0, Math.PI * 2); ctx.fill();
      }
      if (rng() < 0.3) {
        ctx.strokeStyle = 'rgba(38,20,14,.42)'; ctx.lineWidth = rr(rng, 0.7, 2);
        ctx.beginPath(); ctx.moveTo(x + rr(rng, 8, bwid * 0.6), y + rr(rng, 4, bhei - 6));
        ctx.lineTo(x + rr(rng, bwid * 0.5, bwid - 8), y + rr(rng, 6, bhei - 4)); ctx.stroke();
      }
      // светлая кромка
      ctx.fillStyle = 'rgba(255,225,190,.09)'; ctx.fillRect(x, y, bwid, 2);
    }
  }
  if (soot) {
    for (let s = 0; s < 16; s += 1) {
      const x = rng() * w, y = rng() * h, r = rr(rng, 40, 200);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(18,15,13,.42)'); g.addColorStop(1, 'rgba(18,15,13,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  speckle(ctx, w, h, rng, 900, ['#22140e', '#e7b391', '#5f372a'], 1.4, 0.22);
}

function drawStone(ctx, w, h, base = '#777268', seed = 1) {
  const rng = mulberry32(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 55; i += 1) {
    const x = rng() * w, y = rng() * h, r = rr(rng, 20, 150);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = pick(rng, ['#49453f', '#9a9488', '#615d56', '#b0aa9d', '#514b44']);
    g.addColorStop(0, rgba(c, rr(rng, 0.14, 0.35))); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  speckle(ctx, w, h, rng, 4000, ['#2e2b27', '#d7d2c5', '#8a857a'], 1.6, 0.22);
  for (let c = 0; c < 7; c += 1) {
    let x = rng() * w, y = rng() * h, a = rng() * Math.PI * 2;
    ctx.strokeStyle = 'rgba(24,22,20,.4)'; ctx.lineWidth = rr(rng, 1, 2.2);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 7; s += 1) { a += rr(rng, -0.8, 0.8); x += Math.cos(a) * rr(rng, 8, 26); y += Math.sin(a) * rr(rng, 6, 18); ctx.lineTo(x, y); }
    ctx.stroke();
  }
}

function drawBurlap(ctx, w, h) {
  const rng = mulberry32(715);
  ctx.fillStyle = '#9a7f56'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i += 1) {
    ctx.fillStyle = rgba(pick(rng, ['#7d633f', '#b59a6e', '#8b7049']), rr(rng, 0.22, 0.55));
    ctx.fillRect(0, i * 8 + rr(rng, 0, 3), w, rr(rng, 2, 5.5));
  }
  for (let i = 0; i < 70; i += 1) {
    ctx.fillStyle = rgba(pick(rng, ['#6f5737', '#c1a67a', '#8d724a']), rr(rng, 0.2, 0.46));
    ctx.fillRect(i * 8 + rr(rng, 0, 3), 0, rr(rng, 2, 5), h);
  }
  for (let i = 0; i < 90; i += 1) {
    ctx.strokeStyle = rgba(pick(rng, ['#d1b789', '#4d3a24']), 0.26); ctx.lineWidth = 1;
    ctx.beginPath(); const x = rng() * w, y = rng() * h; ctx.moveTo(x, y); ctx.lineTo(x + rr(rng, -8, 8), y + rr(rng, 12, 32)); ctx.stroke();
  }
  speckle(ctx, w, h, rng, 700, ['#3e2e1b', '#d9c39b'], 1.6, 0.25);
}

function drawPaper(ctx, w, h) {
  const rng = mulberry32(202);
  ctx.fillStyle = '#e7d7b8'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i += 1) {
    const x = rng() * w, y = rng() * h, r = rr(rng, 20, 120);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba('#bda57b', rr(rng, 0.05, 0.18))); g.addColorStop(1, 'rgba(189,165,123,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 450; i += 1) {
    ctx.strokeStyle = rgba(pick(rng, ['#8f7a56', '#fff4d9', '#b7a07a']), rr(rng, 0.08, 0.24));
    ctx.lineWidth = rr(rng, 0.4, 1.2);
    const x = rng() * w, y = rng() * h; ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + rr(rng, 5, 36), y + rr(rng, -6, 6)); ctx.stroke();
  }
  speckle(ctx, w, h, rng, 900, ['#6f5a39', '#fff6df'], 1.2, 0.15);
}

function drawWicker(ctx, w, h) {
  const rng = mulberry32(5519);
  ctx.fillStyle = '#4a3320'; ctx.fillRect(0, 0, w, h);
  const step = 26;
  for (let y = 0; y < h; y += step) {
    for (let x = -20; x < w + 20; x += 52) {
      const off = (Math.floor(y / step) % 2) * 26;
      const g = ctx.createLinearGradient(x + off, y, x + off + 46, y + step - 5);
      g.addColorStop(0, '#8a6337'); g.addColorStop(0.45, '#cf9f62'); g.addColorStop(0.7, '#a87947'); g.addColorStop(1, '#634528');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(x + off + 2, y + 2, 44, step - 6, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(45,30,16,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  for (let x = 0; x <= w; x += 52) {
    ctx.fillStyle = 'rgba(48,31,17,.6)'; ctx.fillRect(x, 0, 4, h);
    ctx.fillStyle = 'rgba(234,192,125,.22)'; ctx.fillRect(x + 4, 0, 2, h);
  }
  speckle(ctx, w, h, rng, 450, ['#392514', '#f0c788'], 1.5, 0.2);
}

function drawRug(ctx, w, h) {
  const rng = mulberry32(909);
  ctx.fillStyle = '#6e2d25'; ctx.fillRect(0, 0, w, h);
  // бахрома по коротким сторонам
  for (let y = 24; y < h - 20; y += 9) {
    for (const x of [0, w - 34]) {
      ctx.strokeStyle = pick(rng, ['#d9c39b', '#b49869', '#8e2f28']); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 5, y); ctx.lineTo(x + 27, y + rr(rng, -3, 3)); ctx.stroke();
    }
  }
  ctx.fillStyle = '#703028'; ctx.fillRect(31, 0, w - 62, h);
  const border = 76;
  // внешняя кайма
  ctx.fillStyle = '#2f3d43'; ctx.fillRect(34, 22, w - 68, h - 44);
  ctx.fillStyle = '#b58949'; ctx.fillRect(52, 40, w - 104, h - 80);
  ctx.fillStyle = '#7a3329'; ctx.fillRect(66, 54, w - 132, h - 108);
  // орнамент каймы: ступенчатые ромбы
  const drawDiamond = (x, y, rx, ry, col) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - ry); ctx.lineTo(x + rx, y); ctx.lineTo(x, y + ry); ctx.lineTo(x - rx, y); ctx.closePath(); ctx.fill();
  };
  for (let x = 104; x < w - 84; x += 62) {
    for (const y of [49, h - 49]) {
      drawDiamond(x, y, 17, 12, '#d0b070'); drawDiamond(x, y, 7, 5, '#6e2d25');
      ctx.fillStyle = '#3c5f63'; ctx.fillRect(x - 28, y - 2, 14, 4); ctx.fillRect(x + 14, y - 2, 14, 4);
    }
  }
  // центральное поле
  ctx.fillStyle = '#83372b'; ctx.fillRect(border + 34, border + 10, w - (border + 34) * 2, h - (border + 10) * 2);
  const cx = w / 2, cy = h / 2;
  for (let i = 0; i < 4; i += 1) {
    drawDiamond(cx, cy, 220 - i * 44, 154 - i * 31, i % 2 ? '#d7b577' : '#2f4a50');
    drawDiamond(cx, cy, 186 - i * 44, 130 - i * 31, i % 2 ? '#7f3026' : '#b78b4e');
  }
  drawDiamond(cx, cy, 70, 48, '#d7b577'); drawDiamond(cx, cy, 44, 30, '#7a3329'); drawDiamond(cx, cy, 18, 13, '#2f4a50');
  // малые ромбы по сторонам
  for (const sx of [-1, 1]) {
    for (let j = 0; j < 3; j += 1) {
      const x = cx + sx * (250 + j * 66); const y = cy + (j - 1) * 0;
      if (x > border + 50 && x < w - border - 50) {
        drawDiamond(x, cy, 24, 36, '#d0b070'); drawDiamond(x, cy, 11, 17, '#2f4a50');
      }
    }
  }
  // геометрические зубцы
  for (let i = 0; i < 34; i += 1) {
    const x = 100 + i * 24;
    if (x < w - 100) {
      for (const y of [88, h - 88]) {
        ctx.fillStyle = i % 2 ? '#c8a265' : '#3c5f63';
        ctx.fillRect(x, y - 7, 13, 14);
      }
    }
  }
  // потёртости и ворс
  const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, w * 0.55);
  g.addColorStop(0, 'rgba(240,214,166,.16)'); g.addColorStop(0.7, 'rgba(20,12,9,0)'); g.addColorStop(1, 'rgba(12,8,6,.38)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  speckle(ctx, w, h, rng, 5000, ['#2a1b14', '#dcc693', '#a08a5d'], 1.5, 0.15);
  for (let i = 0; i < 40; i += 1) {
    ctx.strokeStyle = 'rgba(20,15,10,.16)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rng() * w, rng() * h); ctx.lineTo(rng() * w, rng() * h); ctx.stroke();
  }
}

function drawWindowNight(ctx, w, h) {
  const rng = mulberry32(1896);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#07111d'); sky.addColorStop(0.48, '#122a3e'); sky.addColorStop(0.75, '#2a4050'); sky.addColorStop(1, '#182531');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  // звёзды и дымка
  for (let i = 0; i < 120; i += 1) {
    ctx.fillStyle = `rgba(215,226,225,${rr(rng, 0.12, 0.52)})`;
    ctx.beginPath(); ctx.arc(rng() * w, rng() * h * 0.6, rr(rng, 0.5, 1.8), 0, Math.PI * 2); ctx.fill();
  }
  // луна за облаками
  const mx = w * 0.74, my = h * 0.23;
  const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 210);
  halo.addColorStop(0, 'rgba(206,220,214,.48)'); halo.addColorStop(0.32, 'rgba(146,171,175,.22)'); halo.addColorStop(1, 'rgba(80,110,125,0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - 210, my - 210, 420, 420);
  ctx.fillStyle = '#d8decf'; ctx.beginPath(); ctx.arc(mx, my, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(152,165,150,.35)';
  for (const [ox, oy, r] of [[-14, -8, 9], [10, 7, 12], [-4, 15, 6], [18, -14, 5], [2, -3, 6]]) { ctx.beginPath(); ctx.arc(mx + ox, my + oy, r, 0, Math.PI * 2); ctx.fill(); }
  for (let i = 0; i < 7; i += 1) {
    const x = rr(rng, -100, w), y = rr(rng, 80, 300), rx = rr(rng, 220, 430), ry = rr(rng, 28, 62);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, 'rgba(42,61,75,.7)'); g.addColorStop(0.6, 'rgba(25,44,60,.45)'); g.addColorStop(1, 'rgba(25,44,60,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  // дальние крыши
  ctx.fillStyle = '#0d1b28';
  ctx.beginPath(); ctx.moveTo(0, h * 0.73);
  for (let x = 0; x <= w; x += 38) { ctx.lineTo(x, h * 0.73 - rr(rng, 6, 34)); }
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  // ближние дома с трубами
  const houses = [
    { x: 0, w: 190, top: 470, col: '#0b1722' }, { x: 160, w: 140, top: 500, col: '#0c1925' },
    { x: 290, w: 160, top: 430, col: '#0a151f' }, { x: 430, w: 120, top: 505, col: '#0c1925' },
    { x: 530, w: 175, top: 455, col: '#0a151f' }, { x: 720, w: 130, top: 480, col: '#0c1925' },
    { x: 830, w: 170, top: 438, col: '#0b1722' }, { x: 960, w: 130, top: 495, col: '#0a151f' }
  ];
  for (const hs of houses) {
    const y = hs.top * (h / 768); ctx.fillStyle = hs.col;
    ctx.beginPath(); ctx.moveTo(hs.x, h * 0.64); ctx.lineTo(hs.x + 26, y); ctx.lineTo(hs.x + 40, y - 20); ctx.lineTo(hs.x + hs.w - 36, y - 18); ctx.lineTo(hs.x + hs.w - 22, y - 48); ctx.lineTo(hs.x + hs.w - 10, y - 46); ctx.lineTo(hs.x + hs.w, y + 12); ctx.lineTo(hs.x + hs.w, h); ctx.lineTo(hs.x, h); ctx.closePath(); ctx.fill();
  }
  // трубы и дым
  for (const [x, top, wd] of [[120, 365, 22], [355, 322, 20], [598, 338, 24], [890, 315, 20]]) {
    ctx.fillStyle = '#09131c'; ctx.fillRect(x, top * h / 768, wd, 130); ctx.fillRect(x - 5, top * h / 768, wd + 10, 10);
    for (let s = 0; s < 8; s += 1) {
      const sx = x + wd / 2 + s * 15 + rr(rng, -12, 12), sy = top * h / 768 - s * 23;
      const r = 16 + s * 7; const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, 'rgba(78,92,101,.32)'); g.addColorStop(1, 'rgba(78,92,101,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // силуэт церкви с главкой слева
  const cx = 235, baseY = 500 * (h / 768);
  ctx.fillStyle = '#07111a';
  ctx.fillRect(cx - 48, baseY, 96, h - baseY);
  ctx.beginPath(); ctx.moveTo(cx - 42, baseY); ctx.lineTo(cx - 42, baseY - 90); ctx.lineTo(cx + 42, baseY - 90); ctx.lineTo(cx + 42, baseY); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 24, baseY - 88); ctx.quadraticCurveTo(cx - 46, baseY - 132, cx - 10, baseY - 178); ctx.quadraticCurveTo(cx, baseY - 196, cx + 10, baseY - 178); ctx.quadraticCurveTo(cx + 46, baseY - 132, cx + 24, baseY - 88); ctx.closePath(); ctx.fill();
  ctx.fillRect(cx - 2, baseY - 238, 4, 48); ctx.fillRect(cx - 12, baseY - 224, 24, 4);
  // тёплые окна
  for (const [x, y, ww, hh, col] of [[72, 560, 16, 24, '#ffbe6b'], [310, 520, 14, 22, '#f7aa55'], [320, 560, 14, 22, '#ffc778'], [760, 562, 16, 22, '#ffb65f'], [884, 526, 12, 20, '#f7b25e'], [1015, 590, 12, 20, '#ffc173'], [520, 600, 10, 18, '#e89c4d']]) {
    ctx.fillStyle = col; ctx.globalAlpha = 0.82; ctx.fillRect(x, y * h / 768, ww, hh); ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(x + ww / 2, y * h / 768 + hh / 2, 1, x + ww / 2, y * h / 768 + hh / 2, 42);
    g.addColorStop(0, 'rgba(255,175,90,.30)'); g.addColorStop(1, 'rgba(255,175,90,0)'); ctx.fillStyle = g; ctx.fillRect(x - 35, y * h / 768 - 30, 100, 100);
  }
  // мокрые блики дождя
  for (let i = 0; i < 150; i += 1) {
    ctx.strokeStyle = `rgba(178,203,210,${rr(rng, 0.04, 0.14)})`; ctx.lineWidth = 1;
    const x = rng() * w, y = rng() * h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 34); ctx.stroke();
  }
  // холодная дымка у низа
  const lower = ctx.createLinearGradient(0, h * 0.6, 0, h);
  lower.addColorStop(0, 'rgba(20,39,53,0)'); lower.addColorStop(1, 'rgba(22,36,45,.8)');
  ctx.fillStyle = lower; ctx.fillRect(0, 0, w, h);
}

function drawWindowFrost(ctx, w, h) {
  const rng = mulberry32(311);
  ctx.fillStyle = '#d7d5c0'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * w, y = rng() * h, r = rr(rng, 20, 150);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(pick(rng, ['#eef0df', '#b8c5be', '#fff6d8', '#9cb4b3']), 0.36)); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let b = 0; b < 28; b += 1) {
    let x = pick(rng, [0, w, rr(rng, 0, w)]), y = pick(rng, [0, h]);
    const base = Math.atan2(h / 2 - y, w / 2 - x) + rr(rng, -0.5, 0.5);
    ctx.strokeStyle = 'rgba(255,252,235,.4)'; ctx.lineWidth = rr(rng, 0.8, 2.2);
    for (let j = 0; j < 5; j += 1) {
      const a = base + (j - 2) * 0.22; const len = rr(rng, 30, 130);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
    }
  }
  speckle(ctx, w, h, rng, 1800, ['#ffffff', '#9aafaa', '#fff0c7'], 2, 0.22);
}

function drawGlazeSpeckle(ctx, w, h) {
  const rng = mulberry32(4422);
  ctx.fillStyle = '#f0ede4'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i += 1) {
    const x = rng() * w, y = rng() * h, r = rr(rng, 26, 150);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(pick(rng, ['#ffffff', '#b8c3c7', '#e7d9bd', '#cdd6cd']), rr(rng, 0.1, 0.28))); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 14; i += 1) {
    const x = rng() * w; const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.25, 'rgba(255,255,255,.17)'); g.addColorStop(0.75, 'rgba(50,50,40,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x, 0, rr(rng, 3, 20), h);
  }
  speckle(ctx, w, h, rng, 900, ['#453f38', '#ffffff', '#8e7f65', '#5c6d76', '#e4d1a8'], 2.2, 0.34);
  speckle(ctx, w, h, rng, 2600, ['#594c40', '#faf8f2'], 0.9, 0.36);
}

function drawRadial(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,246,220,.92)'); g.addColorStop(0.45, 'rgba(255,215,156,.38)'); g.addColorStop(0.75, 'rgba(255,185,100,.10)'); g.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

function drawSoot(ctx, w, h) {
  const rng = mulberry32(178);
  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 38; i += 1) {
    const x = rng() * w, y = h * (0.3 + rng() * 0.7), r = rr(rng, 20, 130);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(12,9,7,${rr(rng, 0.14, 0.46)})`); g.addColorStop(1, 'rgba(12,9,7,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function drawBump(ctx, w, h, kind, seed = 1) {
  const rng = mulberry32(seed);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
  if (kind === 'brick') {
    const rows = 14, bh = h / rows, bw = w / 8;
    ctx.fillStyle = '#3f3f3f'; ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r += 1) { const off = r % 2 ? -bw / 2 : 0; for (let c = -1; c < 10; c += 1) { ctx.fillStyle = `rgb(${ri(rng, 115, 150)},${ri(rng, 115, 150)},${ri(rng, 115, 150)})`; ctx.fillRect(c * bw + off + 4, r * bh + 4, bw - 8, bh - 8); } }
  } else if (kind === 'wood') {
    for (let i = 0; i < 90; i += 1) {
      ctx.strokeStyle = `rgba(${ri(rng, 40, 105)},${ri(rng, 40, 105)},${ri(rng, 40, 105)},.5)`; ctx.lineWidth = rr(rng, 1, 3);
      const x = rng() * w; ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + rr(rng, -12, 12), h * 0.3, x + rr(rng, -12, 12), h * 0.7, x + rr(rng, -8, 8), h); ctx.stroke();
    }
  } else {
    for (let i = 0; i < 800; i += 1) { ctx.fillStyle = `rgba(${ri(rng, 20, 235)},${ri(rng, 20, 235)},${ri(rng, 20, 235)},.06)`; ctx.beginPath(); ctx.arc(rng() * w, rng() * h, rr(rng, 2, 24), 0, Math.PI * 2); ctx.fill(); }
    for (let i = 0; i < 12; i += 1) { let x = rng() * w, y = rng() * h; ctx.strokeStyle = 'rgba(20,20,20,.5)'; ctx.lineWidth = rr(rng, 0.8, 2); ctx.beginPath(); ctx.moveTo(x, y); for (let s = 0; s < 6; s += 1) { x += rr(rng, -30, 30); y += rr(rng, -30, 30); ctx.lineTo(x, y); } ctx.stroke(); }
  }
}

// -----------------------------------------------------------------------------
// Библиотека текстур
// -----------------------------------------------------------------------------
export function createTextureLibrary(anisotropy = 8) {
  const tex = {};
  const add = (key, w, h, draw, opt = {}) => { tex[key] = canvasTexture(w, h, draw, { anisotropy, ...opt }).texture; return tex[key]; };
  add('floorWood', 1024, 1024, drawFloorWood, { repeat: [5.2, 4.0], name: 'floorWood' });
  add('wood', 512, 512, (c, w, h) => drawWoodGrain(c, w, h, '#6f4c2f', '#3a2617', '#b0875b', 11), { name: 'wood' });
  add('woodDark', 512, 512, (c, w, h) => drawWoodGrain(c, w, h, '#38261b', '#160e0a', '#6a4c36', 17), { name: 'woodDark' });
  add('woodLight', 512, 512, (c, w, h) => drawWoodGrain(c, w, h, '#967348', '#573d24', '#c6a577', 19), { name: 'woodLight' });
  add('woodRed', 512, 512, (c, w, h) => drawWoodGrain(c, w, h, '#5e2f1f', '#2c140d', '#9c5d3c', 23), { name: 'woodRed' });
  add('plaster', 1024, 1024, drawPlaster, { repeat: [2.0, 1.35], name: 'plaster' });
  add('brick', 1024, 1024, (c, w, h) => drawBrick(c, w, h, ['#8d513b', '#9b5c42', '#7e4633', '#a46649', '#834932', '#a05e45'], '#746451', 31), { repeat: [2.2, 1.6], name: 'brick' });
  add('brickWarm', 1024, 1024, (c, w, h) => drawBrick(c, w, h, ['#9b553a', '#a96444', '#884730', '#b16c4a', '#8f4d34', '#a45a3d'], '#6e5b48', 37, false), { repeat: [1.6, 1.5], name: 'brickWarm' });
  add('stone', 512, 512, (c, w, h) => drawStone(c, w, h, '#777268', 43), { name: 'stone' });
  add('stoneDark', 512, 512, (c, w, h) => drawStone(c, w, h, '#514c44', 47), { name: 'stoneDark' });
  add('burlap', 512, 512, drawBurlap, { name: 'burlap' });
  add('paper', 512, 512, drawPaper, { name: 'paper' });
  add('wicker', 512, 512, drawWicker, { repeat: [1.5, 1.5], name: 'wicker' });
  add('rug', 1024, 640, drawRug, { clamp: true, name: 'rug' });
  add('windowNight', 1024, 768, drawWindowNight, { clamp: true, name: 'windowNight' });
  add('windowFrost', 512, 512, drawWindowFrost, { clamp: true, name: 'windowFrost' });
  add('glazeSpeckle', 512, 512, drawGlazeSpeckle, { name: 'glazeSpeckle' });
  add('radialGlow', 256, 256, drawRadial, { clamp: true, name: 'radialGlow' });
  add('soot', 512, 512, drawSoot, { clamp: true, name: 'soot' });
  add('bumpWood', 512, 512, (c, w, h) => drawBump(c, w, h, 'wood', 53), { srgb: false, name: 'bumpWood' });
  add('bumpBrick', 1024, 1024, (c, w, h) => drawBump(c, w, h, 'brick', 59), { srgb: false, repeat: [2.2, 1.6], name: 'bumpBrick' });
  add('bumpPlaster', 512, 512, (c, w, h) => drawBump(c, w, h, 'plaster', 61), { srgb: false, repeat: [2.0, 1.35], name: 'bumpPlaster' });
  return tex;
}

// -----------------------------------------------------------------------------
// Текстовые таблички и ярлыки
// -----------------------------------------------------------------------------
function fontString(size, weight, italic, family) {
  return `${italic ? 'italic ' : ''}${weight || 600} ${size}px ${family || '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif'}`;
}

export function labelTexture(lines, opts = {}) {
  const {
    width = 512, height = 256, bg = 'transparent', fg = '#f2e6cf', border = null,
    borderColor = 'rgba(214,166,92,.7)', padding = 26, align = 'center',
    font = null, weight = 600, italic = false, fontSize = null, lineHeight = 1.12,
    uppercase = false, sub = null, subSize = null, subColor = null, letterSpacing = 0,
    textureWidth = 512, textureHeight = null, cornerTicks = false, alpha = 1,
  } = opts;
  const arr = (Array.isArray(lines) ? lines : String(lines).split('\n')).map((s) => (uppercase ? s.toUpperCase() : s));
  const tw = textureWidth, th = textureHeight || Math.round(tw * (height / width));
  const c = makeCanvas(tw, th); const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, tw, th);
  if (bg !== 'transparent') {
    ctx.globalAlpha = alpha; ctx.fillStyle = bg;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(2, 2, tw - 4, th - 4, Math.max(4, Math.min(18, th * 0.04))); else ctx.rect(2, 2, tw - 4, th - 4); ctx.fill();
    if (border) { ctx.strokeStyle = border; ctx.lineWidth = Math.max(1.5, tw / 300); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  if (cornerTicks) {
    const m = Math.max(12, tw * 0.035), l = Math.max(10, tw * 0.025);
    ctx.strokeStyle = borderColor; ctx.lineWidth = Math.max(1.2, tw / 350);
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [tw - m, m, -1, 1], [m, th - m, 1, -1], [tw - m, th - m, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x + sx * l, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * l); ctx.stroke();
    }
  }
  const baseFont = font || '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
  const maxW = tw - padding * 2;
  let fs = fontSize || Math.min(th * 0.42, tw / Math.max(6, Math.max(...arr.map((s) => s.length))) * 1.52);
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (letterSpacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${letterSpacing}px`;
  // авто-подгонка по ширине
  let f = fontString(fs, weight, italic, baseFont); ctx.font = f;
  let widest = Math.max(...arr.map((s) => ctx.measureText(s).width), 1);
  if (widest > maxW) { fs *= maxW / widest; f = fontString(fs, weight, italic, baseFont); ctx.font = f; }
  const lh = fs * lineHeight;
  const subFs = subSize || fs * 0.42;
  const total = arr.length * lh + (sub ? subFs * 1.75 + 8 : 0);
  let y = (th - total) / 2 + lh * 0.48;
  ctx.fillStyle = fg;
  for (const s of arr) { ctx.fillText(s, align === 'center' ? tw / 2 : align === 'right' ? tw - padding : padding, y); y += lh; }
  if (sub) {
    ctx.font = fontString(subFs, 500, false, baseFont); ctx.fillStyle = subColor || fg; ctx.globalAlpha = 0.8;
    ctx.fillText(String(sub), align === 'center' ? tw / 2 : align === 'right' ? tw - padding : padding, y + 4);
    ctx.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; t.name = 'label';
  return t;
}

export function makeSign(lines, opts = {}) {
  const texture = labelTexture(lines, opts);
  const transparent = (opts.bg ?? 'transparent') === 'transparent';
  const material = new THREE.MeshStandardMaterial({ map: texture, transparent, alphaTest: transparent ? 0.02 : 0, roughness: opts.roughness ?? 0.82, metalness: opts.metalness ?? 0.0, side: THREE.DoubleSide, color: 0xffffff });
  if (opts.emissive) { material.emissive = new THREE.Color(opts.emissive); material.emissiveIntensity = opts.emissiveIntensity ?? 0.25; material.emissiveMap = texture; }
  return { texture, material, aspect: (opts.width || 512) / (opts.height || 256), canvas: texture.image };
}

export function labelPlane(lines, opts = {}) {
  const { worldWidth = 0.42, ...rest } = opts;
  const texture = labelTexture(lines, rest);
  const aspect = (rest.width || 512) / (rest.height || 256);
  const mat = new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: 0.02, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  if (rest.selfLit) { mat.emissive = new THREE.Color(0xffffff); mat.emissiveMap = texture; mat.emissiveIntensity = rest.selfLit; }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldWidth, worldWidth / aspect), mat);
  mesh.userData.aspect = aspect; mesh.renderOrder = 2;
  return mesh;
}

// -----------------------------------------------------------------------------
// Библиотека материалов
// -----------------------------------------------------------------------------
export function createMaterialLibrary(anisotropy = 8) {
  const textures = createTextureLibrary(anisotropy);
  const T = textures;
  const std = (p) => new THREE.MeshStandardMaterial(p);
  const phy = (p) => new THREE.MeshPhysicalMaterial(p);
  const woodBump = { bumpMap: T.bumpWood, bumpScale: 0.035 };
  const plasterBump = { bumpMap: T.bumpPlaster, bumpScale: 0.05 };
  const brickBump = { bumpMap: T.bumpBrick, bumpScale: 0.075 };

  const mats = {};
  mats.woodDark = std({ map: T.woodDark, color: 0xffffff, roughness: 0.78, metalness: 0.02, ...woodBump });
  mats.woodMid = std({ map: T.wood, color: 0xfff3df, roughness: 0.7, metalness: 0.02, ...woodBump });
  mats.woodLight = std({ map: T.woodLight, color: 0xffffff, roughness: 0.74, ...woodBump });
  mats.woodRed = std({ map: T.woodRed, color: 0xffffff, roughness: 0.62, ...woodBump });
  mats.woodPale = std({ map: T.woodLight, color: 0xd8c09d, roughness: 0.82, ...woodBump });
  mats.plaster = std({ map: T.plaster, color: 0xffffff, roughness: 0.96, metalness: 0, ...plasterBump });
  mats.plasterDirty = std({ map: T.plaster, color: 0xb5a184, roughness: 1, metalness: 0, ...plasterBump });
  mats.brick = std({ map: T.brick, color: 0xfff2e2, roughness: 0.93, metalness: 0, ...brickBump });
  mats.brickWarm = std({ map: T.brickWarm, color: 0xfff0dd, roughness: 0.9, metalness: 0, ...brickBump });
  mats.stone = std({ map: T.stone, color: 0xffffff, roughness: 0.86, metalness: 0.02, bumpMap: T.bumpPlaster, bumpScale: 0.035 });
  mats.stoneDark = std({ map: T.stoneDark, color: 0xffffff, roughness: 0.9, metalness: 0.02, bumpMap: T.bumpPlaster, bumpScale: 0.03 });
  mats.floor = std({ map: T.floorWood, color: 0xfff1dc, roughness: 0.64, metalness: 0.03, bumpMap: T.bumpWood, bumpScale: 0.045, envMapIntensity: 0.55 });
  mats.floorBase = std({ map: T.woodDark, color: 0x776655, roughness: 0.86 });
  mats.iron = std({ color: 0x2c2b29, roughness: 0.48, metalness: 0.78, envMapIntensity: 1.0 });
  mats.ironDark = std({ color: 0x181716, roughness: 0.56, metalness: 0.72, envMapIntensity: 0.9 });
  mats.ironRust = std({ color: 0x6b4630, roughness: 0.86, metalness: 0.42, bumpMap: T.bumpPlaster, bumpScale: 0.05 });
  mats.brass = std({ color: 0xc4914c, roughness: 0.27, metalness: 0.92, envMapIntensity: 1.45 });
  mats.brassDark = std({ color: 0x7a5a2f, roughness: 0.4, metalness: 0.86, envMapIntensity: 1.15 });
  mats.copper = std({ color: 0xa55a35, roughness: 0.36, metalness: 0.88, envMapIntensity: 1.2 });
  mats.tin = std({ color: 0x8d8d80, roughness: 0.42, metalness: 0.82, envMapIntensity: 1.1 });
  mats.black = std({ color: 0x0b0a09, roughness: 0.92, metalness: 0.0 });
  mats.clayDry = std({ color: 0xb18e6a, roughness: 0.96, metalness: 0, bumpMap: T.bumpPlaster, bumpScale: 0.045 });
  mats.clayWet = phy({ color: 0x7d5a41, roughness: 0.34, metalness: 0.0, clearcoat: 0.45, clearcoatRoughness: 0.38, bumpMap: T.bumpPlaster, bumpScale: 0.025, envMapIntensity: 0.7 });
  mats.clayRaw = std({ color: 0x8f6e52, roughness: 0.93, metalness: 0, bumpMap: T.bumpPlaster, bumpScale: 0.055 });
  mats.clayFired = std({ color: 0xb17a55, roughness: 0.82, metalness: 0, bumpMap: T.bumpPlaster, bumpScale: 0.035 });
  mats.terracotta = std({ color: 0xb76a49, roughness: 0.76, metalness: 0.01, bumpMap: T.bumpPlaster, bumpScale: 0.03, envMapIntensity: 0.45 });
  mats.terracottaDark = std({ color: 0x874a35, roughness: 0.82, metalness: 0.01 });
  mats.burlap = std({ map: T.burlap, color: 0xffffff, roughness: 0.98, metalness: 0, bumpMap: T.burlap, bumpScale: 0.06 });
  mats.canvas = std({ map: T.burlap, color: 0xc8b796, roughness: 0.98, metalness: 0 });
  mats.leather = std({ color: 0x3d281c, roughness: 0.68, metalness: 0.03, bumpMap: T.bumpPlaster, bumpScale: 0.04 });
  mats.paper = std({ map: T.paper, color: 0xffffff, roughness: 0.95, metalness: 0 });
  mats.paperOld = std({ map: T.paper, color: 0xc8b08a, roughness: 0.98, metalness: 0 });
  mats.rope = std({ map: T.burlap, color: 0xbda278, roughness: 1, metalness: 0 });
  mats.straw = std({ map: T.burlap, color: 0xcfb37a, roughness: 1, metalness: 0 });
  mats.wicker = std({ map: T.wicker, color: 0xffe9c4, roughness: 0.86, metalness: 0 });
  mats.wickerDark = std({ map: T.wicker, color: 0x9a7d56, roughness: 0.9, metalness: 0 });
  mats.rug = std({ map: T.rug, color: 0xffffff, roughness: 1, metalness: 0 });
  mats.glassWarm = std({ color: 0xffdeb0, emissive: 0xffa24b, emissiveIntensity: 2.2, roughness: 0.16, metalness: 0.0, transparent: true, opacity: 0.62, depthWrite: false, envMapIntensity: 0.8 });
  mats.glassDark = phy({ color: 0x1e2b29, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.36, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
  mats.glassClear = phy({ color: 0xcfe0d8, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.22, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4 });
  mats.ash = std({ color: 0x8a857c, roughness: 1, metalness: 0, bumpMap: T.bumpPlaster, bumpScale: 0.05 });
  mats.coals = std({ color: 0x17120f, roughness: 0.92, metalness: 0.05, emissive: 0xff4b16, emissiveIntensity: 0.16 });
  mats.soot = new THREE.MeshBasicMaterial({ map: T.soot, transparent: true, depthWrite: false, opacity: 0.82, color: 0xffffff, side: THREE.DoubleSide });
  mats.dust = std({ color: 0xcbb590, roughness: 1 });
  mats.ceramicWhite = phy({ color: 0xdcd4c2, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.14, envMapIntensity: 0.8 });

  const GLAZE_HEX = {
    cobalt: 0x214a70, teal: 0x2f7f78, olive: 0x6d783c, honey: 0xb27b36, cream: 0xd8c8a1,
    ochre: 0xba873b, manganese: 0x4d2c27, white: 0xdbd6c5, rust: 0x9e5234, blue: 0x315f86,
    green: 0x5b7650, clear: 0x93886a, amber: 0x9e5c1d, plum: 0x583148,
  };
  const glazeCache = new Map();
  function makeGlaze(color = 0x2f7f78, opts = {}) {
    const key = [String(color), opts.roughness ?? '', opts.clearcoat ?? '', opts.metalness ?? '', opts.map ? 'map' : ''].join('|');
    if (!opts.unique && glazeCache.has(key)) return glazeCache.get(key);
    const c = new THREE.Color(color);
    const m = new THREE.MeshPhysicalMaterial({
      color: c, map: opts.map === null ? null : (opts.map || T.glazeSpeckle),
      roughness: opts.roughness ?? 0.27, metalness: opts.metalness ?? 0.02,
      clearcoat: opts.clearcoat ?? 0.72, clearcoatRoughness: opts.clearcoatRoughness ?? 0.13,
      envMapIntensity: opts.envMapIntensity ?? 1.0, emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0, transparent: !!opts.transparent,
      opacity: opts.opacity ?? 1, side: opts.side ?? THREE.FrontSide,
    });
    if (!opts.unique) glazeCache.set(key, m);
    return m;
  }
  for (const [name, hex] of Object.entries(GLAZE_HEX)) mats['glaze' + name[0].toUpperCase() + name.slice(1)] = makeGlaze(hex);
  // дополнительные удобные имена
  mats.glazeGreenSoft = makeGlaze(0x7c9a70, { roughness: 0.34, clearcoat: 0.55 });
  mats.glazeIvory = makeGlaze(0xd8c9a5, { roughness: 0.3, clearcoat: 0.68 });
  mats.glazeChestnut = makeGlaze(0x6a3a24, { roughness: 0.3, clearcoat: 0.65 });
  mats.glazeCeladon = makeGlaze(0x93aa8d, { roughness: 0.36, clearcoat: 0.57 });
  mats.glazeDeepBlue = makeGlaze(0x152f4b, { roughness: 0.22, clearcoat: 0.82 });

  function makeClay(color = 0x8f6e52, wet = false) {
    return wet ? phy({ color, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.38, bumpMap: T.bumpPlaster, bumpScale: 0.03 }) : std({ color, roughness: 0.95, bumpMap: T.bumpPlaster, bumpScale: 0.055 });
  }

  function texRepeat(texture, rx, ry) {
    const t = texture.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t;
  }

  function glowSprite(color = 0xffbf78, size = 1.4, opacity = 0.65) {
    const mat = new THREE.SpriteMaterial({ map: T.radialGlow, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false });
    const s = new THREE.Sprite(mat); s.scale.set(size, size, 1); s.renderOrder = 12; s.raycast = () => {};
    return s;
  }

  return { textures, mats, makeGlaze, makeClay, makeSign, labelTexture, labelPlane, glowSprite, texRepeat, rng: mulberry32, rand: (seed = 1) => mulberry32(seed)(), pick, rr, ri, clamp, lerp, colors: GLAZE_HEX };
}
