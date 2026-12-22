// miniPottering · clutter-wall.js
// Стены мастерской: крючки со сменной одеждой и сапогами, картина, календарь, прайс-лист «ЦѢНЫ»,
// полка с горшочками, сушёные травы, вывеска «ЗАПАСЪ» над бочками. Всё процедурное, детерминированное.
import * as THREE from 'three';
import { createVessel } from './ceramics.js';

const lerp = (a, b, t) => a + (b - a) * t;
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; }
function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = opts.anisotropy || 8;
  t.wrapS = opts.wrapS ?? THREE.ClampToEdgeWrapping; t.wrapT = opts.wrapT ?? THREE.ClampToEdgeWrapping;
  if (opts.flipY === false) t.flipY = false;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.needsUpdate = true; return t;
}

// Тканое полотно (лён, шерсть): основной цвет, переплетение, складки-тени, пыль, полосы.
function clothTexture(lib, { base, light, dark, seed = 5, dust = 0.6, w = 256, h = 512, stripes = null, grid = false, flipY = false, hem = false }) {
  const rng = lib.rng(seed);
  return canvasTex(w, h, (c, W, H) => {
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i += 1) { c.fillStyle = hexA(rng() < 0.5 ? light : dark, 0.05 + rng() * 0.1); c.fillRect(rng() * W, 0, 8 + rng() * 44, H); }
    for (let y = 0; y < H; y += 3) { c.fillStyle = hexA(rng() < 0.5 ? light : dark, 0.06 + rng() * 0.08); c.fillRect(0, y, W, 1.3); }
    for (let x = 0; x < W; x += 3) { c.fillStyle = hexA(rng() < 0.5 ? dark : light, 0.05 + rng() * 0.07); c.fillRect(x, 0, 1.1, H); }
    if (grid) for (let k = 0; k < 4; k += 1) {
      c.fillStyle = hexA(light, 0.22); c.fillRect((k + 0.15) * W / 4, 0, W / 16, H); c.fillRect(0, (k + 0.15) * H / 4, W, H / 16);
      c.fillStyle = hexA(dark, 0.3); c.fillRect((k + 0.55) * W / 4, 0, W / 22, H); c.fillRect(0, (k + 0.55) * H / 4, W, H / 22);
    }
    for (let i = 0; i < 7; i += 1) {
      const x = rng() * W, gw = 16 + rng() * 26, g = c.createLinearGradient(x - gw, 0, x + gw, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, hexA(dark, 0.32)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - gw, 0, gw * 2, H);
    }
    for (let i = 0; i < 380; i += 1) {
      const x = rng() * W, y = rng() * H, len = 10 + rng() * 40;
      c.strokeStyle = hexA(rng() < 0.5 ? light : dark, 0.05 + rng() * 0.1); c.lineWidth = 0.7 + rng();
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rng() - 0.5) * 3, y + len); c.stroke();
    }
    if (stripes) for (const s of stripes) { c.fillStyle = hexA(s.color, s.a ?? 0.88); c.fillRect(0, s.y * H, W, s.h * H); }
    if (hem) { c.strokeStyle = hexA(light, 0.62); c.lineWidth = 2.2; c.setLineDash([9, 6]); for (const yy of [H * 0.025, H * 0.968]) { c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke(); } c.setLineDash([]); }
    if (dust > 0) for (let i = 0; i < Math.round(18 * dust); i += 1) {
      const x = rng() * W, y = H * (0.22 + rng() * 0.76), r = 9 + rng() * 38, g = c.createRadialGradient(x, y, 0, x, y, r), col = rng() < 0.62 ? '#d2bd9c' : '#9c8c72';
      g.addColorStop(0, hexA(col, (0.09 + rng() * 0.2) * dust)); g.addColorStop(1, hexA(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const eg = c.createLinearGradient(0, 0, 0, H); eg.addColorStop(0, 'rgba(8,6,5,.22)'); eg.addColorStop(0.14, 'rgba(0,0,0,0)'); eg.addColorStop(0.86, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(8,6,5,.3)');
    c.fillStyle = eg; c.fillRect(0, 0, W, H);
  }, { flipY, w, h });
}

// Кусок ткани как сетка с провисанием и складками (origin — середина верхнего края, свисает вниз по -y, выпуклость в +z).
function clothGeo({ wTop, wBot, height, bulge = 0.03, folds = 2, amp = 0.012, segU = 12, segV = 14, seed = 0.6, gather = 0 }) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= segV; j += 1) {
    const v = j / segV, half = lerp(wTop, wBot, v) / 2;
    for (let i = 0; i <= segU; i += 1) {
      const u = i / segU;
      const x = (u - 0.5) * 2 * half * (1 + gather * Math.sin(v * 7.3 + seed * 2.1));
      const b = bulge * Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.94));
      const fa = amp * (0.22 + 0.78 * v);
      const z = b + fa * Math.sin(u * Math.PI * folds + seed + v * 2.1) + fa * 0.42 * Math.sin(u * Math.PI * folds * 2.1 + 1.3 + seed);
      pos.push(x, -v * height, z); uv.push(u, v);
    }
  }
  for (let j = 0; j < segV; j += 1) for (let i = 0; i < segU; i += 1) { const a = j * (segU + 1) + i, b = a + 1, c = a + segU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function curveTube(parent, pts, radius, mat, seg = 16, radial = 7) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const m = new THREE.Mesh(new THREE.TubeGeometry(cv, seg, radius, radial, false), mat); parent.add(m); return m;
}

// ---------- Живопись: «Зарядье. Вечеръ» ----------
function paintingTexture(lib) {
  const rng = lib.rng(1896);
  return canvasTex(512, 400, (c, W, H) => {
    const hz = H * 0.66;
    const sky = c.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#0c1626'); sky.addColorStop(0.45, '#1d3049'); sky.addColorStop(0.78, '#5a4a45'); sky.addColorStop(1, '#a06a3e');
    c.fillStyle = sky; c.fillRect(0, 0, W, hz);
    // луна и облака
    const mg = c.createRadialGradient(372, 92, 4, 372, 92, 86); mg.addColorStop(0, 'rgba(255,236,196,.95)'); mg.addColorStop(0.18, 'rgba(240,214,164,.55)'); mg.addColorStop(1, 'rgba(180,160,130,0)');
    c.fillStyle = mg; c.fillRect(270, 0, 210, 190);
    c.fillStyle = '#f4e4bd'; c.beginPath(); c.arc(372, 92, 22, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 16; i += 1) { const x = rng() * W, y = 20 + rng() * hz * 0.55, rw = 50 + rng() * 100, rh = 8 + rng() * 18; c.fillStyle = hexA(rng() < 0.5 ? '#3b4a5e' : '#16202f', 0.3 + rng() * 0.25); c.beginPath(); c.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 46; i += 1) { c.fillStyle = hexA('#f5e6c2', 0.25 + rng() * 0.6); c.beginPath(); c.arc(rng() * W, rng() * hz * 0.6, 0.6 + rng() * 1.3, 0, Math.PI * 2); c.fill(); }
    // дальний кремль/силуэты
    c.fillStyle = '#141c28';
    c.beginPath(); c.moveTo(0, hz); c.lineTo(0, hz - 34); c.lineTo(38, hz - 36); c.lineTo(44, hz - 50); c.lineTo(52, hz - 36); c.lineTo(96, hz - 36); c.lineTo(104, hz - 74); c.lineTo(112, hz - 50); c.lineTo(124, hz - 46); c.lineTo(130, hz - 64); c.lineTo(136, hz - 46); c.lineTo(150, hz - 44); c.lineTo(150, hz); c.closePath(); c.fill();
    // колокольня с шатром слева
    c.fillStyle = '#111925'; c.beginPath(); c.moveTo(66, hz); c.lineTo(68, 150); c.lineTo(80, 150); c.lineTo(80, 132); c.lineTo(90, 132); c.lineTo(95, 96); c.lineTo(100, 132); c.lineTo(110, 132); c.lineTo(110, 150); c.lineTo(122, 150); c.lineTo(124, hz); c.closePath(); c.fill();
    c.fillStyle = '#e2b060'; c.fillRect(84, 164, 10, 14); c.fillStyle = hexA('#e2b060', 0.35); c.fillRect(82, 158, 14, 26);
    // купола справа
    c.fillStyle = '#131c29';
    for (const [dx, r, top] of [[330, 24, 176], [382, 18, 190], [428, 26, 182]]) {
      c.beginPath(); c.moveTo(dx - r, hz - 40); c.lineTo(dx - r, hz - 62); c.bezierCurveTo(dx - r, top + 16, dx - 7, top + 8, dx, top); c.bezierCurveTo(dx + 7, top + 8, dx + r, top + 16, dx + r, hz - 62); c.lineTo(dx + r, hz - 40); c.closePath(); c.fill();
      c.fillRect(dx - 1.2, top - 14, 2.4, 16); c.fillRect(dx - 6, top - 8, 12, 2.4);
      c.fillStyle = hexA('#e8b465', 0.8); c.fillRect(dx - 5, hz - 58, 4, 8); c.fillRect(dx + 4, hz - 58, 4, 8); c.fillStyle = '#131c29';
    }
    c.fillStyle = '#141c28'; c.fillRect(300, hz - 46, 196, 46);
    // тёплые окна
    for (let i = 0; i < 12; i += 1) { const x = 308 + rng() * 176, y = hz - 36 + rng() * 24; c.fillStyle = hexA(rng() < 0.6 ? '#ffc370' : '#e8a04a', 0.55 + rng() * 0.4); c.fillRect(x, y, 4 + rng() * 3, 5 + rng() * 3); }
    // река
    const wg = c.createLinearGradient(0, hz, 0, H); wg.addColorStop(0, '#25384a'); wg.addColorStop(0.4, '#172736'); wg.addColorStop(1, '#0b151e');
    c.fillStyle = wg; c.fillRect(0, hz, W, H - hz);
    // отражения
    for (let i = 0; i < 60; i += 1) {
      const x = 240 + rng() * 230, y = hz + 4 + rng() * 120, len = 10 + rng() * 46;
      c.strokeStyle = hexA(rng() < 0.6 ? '#f0d197' : '#cf9a55', 0.08 + rng() * 0.3); c.lineWidth = 1 + rng() * 2.2; c.beginPath(); c.moveTo(x - len / 2, y); c.lineTo(x + len / 2, y + (rng() - 0.5) * 2); c.stroke();
    }
    for (let i = 0; i < 26; i += 1) { const x = 300 + rng() * 160, y = hz + 6 + rng() * 56; c.strokeStyle = hexA('#ffc370', 0.1 + rng() * 0.28); c.lineWidth = 1 + rng() * 1.8; c.beginPath(); c.moveTo(x - 8 - rng() * 14, y); c.lineTo(x + 8 + rng() * 14, y); c.stroke(); }
    // лодка у левого берега
    c.fillStyle = '#0a1018'; c.beginPath(); c.moveTo(56, hz + 44); c.quadraticCurveTo(104, hz + 56, 146, hz + 42); c.quadraticCurveTo(104, hz + 48, 56, hz + 44); c.fill();
    c.strokeStyle = '#0a1018'; c.lineWidth = 2; c.beginPath(); c.moveTo(98, hz + 44); c.lineTo(104, hz + 22); c.stroke();
    c.fillStyle = '#0a1018'; c.beginPath(); c.arc(105, hz + 26, 5, 0, Math.PI * 2); c.fill();
    // передний план — тёмный берег
    c.fillStyle = '#0a0f14'; c.beginPath(); c.moveTo(0, H); c.lineTo(0, hz + 76); c.bezierCurveTo(60, hz + 70, 128, hz + 104, 190, H); c.closePath(); c.fill();
    // мазки
    for (let i = 0; i < 260; i += 1) {
      const x = rng() * W, y = rng() * H, len = 5 + rng() * 20, a = (rng() - 0.5) * 0.5;
      c.strokeStyle = hexA(y < hz ? (rng() < 0.5 ? '#243a55' : '#7a6450') : (rng() < 0.5 ? '#2c4658' : '#c9a06a'), 0.05 + rng() * 0.1);
      c.lineWidth = 1 + rng() * 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); c.stroke();
    }
    // кракелюр и лак
    for (let i = 0; i < 26; i += 1) { let x = rng() * W, y = rng() * H, a = rng() * 6.28; c.strokeStyle = 'rgba(20,14,8,.24)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k += 1) { a += (rng() - 0.5) * 1.2; x += Math.cos(a) * (6 + rng() * 14); y += Math.sin(a) * (6 + rng() * 14); c.lineTo(x, y); } c.stroke(); }
    const vg = c.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 320); vg.addColorStop(0, 'rgba(255,220,160,.08)'); vg.addColorStop(0.7, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,5,3,.55)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  });
}

// ---------- Календарь «ОКТЯБРЬ 1896» ----------
function calendarTexture(lib) {
  const rng = lib.rng(2110);
  return canvasTex(400, 620, (c, W, H) => {
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#ecdcbb'); bg.addColorStop(0.5, '#e3d0ab'); bg.addColorStop(1, '#d4bf97');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i += 1) { const x = rng() * W, y = rng() * H, r = 20 + rng() * 70, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(rng() < 0.5 ? '#b59a6c' : '#f6ecd2', 0.22)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.strokeStyle = '#3a2a1c'; c.lineWidth = 2.4; c.strokeRect(14, 14, W - 28, H - 28); c.lineWidth = 1; c.strokeStyle = 'rgba(58,42,28,.55)'; c.strokeRect(20, 20, W - 40, H - 40);
    c.fillStyle = '#2b1f15'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 58px "Palatino Linotype", Georgia, serif'; c.fillText('ОКТЯБРЬ', W / 2, 66);
    c.font = '600 15px Georgia, serif'; c.fillStyle = '#7a2c23'; c.fillText('Л Ѣ Т А   1 8 9 6', W / 2, 108);
    c.strokeStyle = '#7a2c23'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(70, 128); c.lineTo(W - 70, 128); c.stroke();
    c.fillStyle = '#7a2c23'; c.beginPath(); c.arc(W / 2, 128, 3, 0, Math.PI * 2); c.fill();
    // сетка
    const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']; const gx = 34, gy = 152, cw = (W - 68) / 7, rh = 54;
    c.font = '700 17px Georgia, serif';
    for (let d = 0; d < 7; d += 1) { c.fillStyle = d === 6 ? '#9a3327' : '#3a2b1d'; c.fillText(days[d], gx + cw * (d + 0.5), gy); }
    c.strokeStyle = 'rgba(58,43,29,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(gx, gy + 16); c.lineTo(W - gx, gy + 16); c.stroke();
    const first = 3; // 1 октября 1896 — четверг
    c.font = '600 25px "Palatino Linotype", Georgia, serif';
    for (let d = 1; d <= 31; d += 1) {
      const idx = first + d - 1, col = idx % 7, row = Math.floor(idx / 7);
      const x = gx + cw * (col + 0.5), y = gy + 30 + row * rh + rh * 0.42;
      const sun = col === 6; c.fillStyle = sun ? '#9a3327' : '#2e2218';
      if (d === 21) { c.save(); c.strokeStyle = '#9a3327'; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y - 1, 20, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(154,51,39,.14)'; c.fill(); c.fillStyle = '#8e2a20'; c.font = '700 27px "Palatino Linotype", Georgia, serif'; c.fillText(String(d), x, y + 1); c.restore(); }
      else c.fillText(String(d), x, y);
      if (sun && d !== 21) { c.fillStyle = '#9a3327'; c.beginPath(); c.arc(x, y - 15, 1.4, 0, Math.PI * 2); c.fill(); }
    }
    // крупная дата внизу
    c.strokeStyle = 'rgba(58,43,29,.5)'; c.beginPath(); c.moveTo(gx, 458); c.lineTo(W - gx, 458); c.stroke();
    c.fillStyle = '#8e2a20'; c.textAlign = 'left'; c.font = 'italic 700 104px "Palatino Linotype", Georgia, serif'; c.fillText('21', 44, 520);
    c.fillStyle = '#2e2218'; c.font = '700 26px "Palatino Linotype", Georgia, serif'; c.fillText('СРЕДА', 184, 500);
    c.font = 'italic 500 22px Georgia, serif'; c.fillStyle = '#4a3625'; c.fillText('октября', 185, 532);
    c.font = 'italic 400 18px Georgia, serif'; c.fillStyle = '#6b4a36'; c.fillText('вечеръ · Зарядье', 185, 560);
    c.textAlign = 'center'; c.font = '600 13px Georgia, serif'; c.fillStyle = '#7a2c23'; c.fillText('Т И Х I Й   К Р У Г Ъ', W / 2, 590);
    // рукописная пометка
    c.save(); c.translate(300, 566); c.rotate(-0.08); c.fillStyle = 'rgba(70,86,110,.75)'; c.font = 'italic 500 16px "Segoe Script", "Comic Sans MS", cursive'; c.fillText('къ 6 час.', 0, 0); c.restore();
    // пятнышки, заломы
    for (let i = 0; i < 30; i += 1) { c.fillStyle = hexA(rng() < 0.5 ? '#8a6f48' : '#fff3d6', 0.1 + rng() * 0.14); c.beginPath(); c.arc(rng() * W, rng() * H, 0.8 + rng() * 2.4, 0, Math.PI * 2); c.fill(); }
    const fold = c.createLinearGradient(0, 300, 0, 314); fold.addColorStop(0, 'rgba(60,40,20,0)'); fold.addColorStop(0.5, 'rgba(60,40,20,.16)'); fold.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = fold; c.fillRect(20, 300, W - 40, 14);
    const vg = c.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 420); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,24,10,.34)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  });
}

// ---------- Прайс-лист «ЦѢНЫ» ----------
function priceTexture(lib) {
  const rng = lib.rng(35);
  return canvasTex(520, 730, (c, W, H) => {
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#ead9b6'); bg.addColorStop(0.55, '#e0cba3'); bg.addColorStop(1, '#cdb58a');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i += 1) { const x = rng() * W, y = rng() * H, r = 24 + rng() * 90, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(rng() < 0.5 ? '#a8895a' : '#f8efd8', 0.22)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.strokeStyle = '#4a3320'; c.lineWidth = 3; c.strokeRect(16, 16, W - 32, H - 32); c.lineWidth = 1.2; c.strokeRect(25, 25, W - 50, H - 50);
    c.fillStyle = '#2b1d12'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 68px "Palatino Linotype", Georgia, serif'; c.fillText('ЦѢНЫ', W / 2, 86);
    c.font = 'italic 500 20px Georgia, serif'; c.fillStyle = '#5c4028'; c.fillText('мастерской «Тихій кругъ»', W / 2, 136);
    c.strokeStyle = '#7a2c23'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(84, 162); c.lineTo(W - 84, 162); c.stroke();
    c.fillStyle = '#7a2c23'; c.beginPath(); c.arc(W / 2, 162, 3.4, 0, Math.PI * 2); c.fill();
    const items = [
      ['Горшокъ простой', '8 коп.'], ['Крынка малая', '14 коп.'], ['Кувшинъ глазурный', '35 коп.'], ['Миска росписная', '28 коп.'],
      ['Кружка пивная', '22 коп.'], ['Чайникъ къ столу', '1 руб. 20 коп.'], ['Ваза съ росписью', '2 руб. 50 коп.'], ['Блюдо праздничное', '1 руб. 10 коп.'],
    ];
    items.forEach(([name, price], i) => {
      const y = 214 + i * 54;
      c.font = '600 23px "Palatino Linotype", Georgia, serif'; c.textAlign = 'left'; c.fillStyle = '#2e2015'; c.fillText(name, 52, y);
      const lw = c.measureText(name).width;
      c.font = 'italic 600 21px Georgia, serif'; c.textAlign = 'right'; c.fillStyle = '#5a2a1e'; c.fillText(price, W - 52, y);
      const pw = c.measureText(price).width;
      const x0 = 52 + lw + 10, x1 = W - 52 - pw - 10;
      if (x1 > x0) { c.strokeStyle = 'rgba(60,42,26,.5)'; c.lineWidth = 1.4; c.setLineDash([1.5, 6]); c.beginPath(); c.moveTo(x0, y + 5); c.lineTo(x1, y + 5); c.stroke(); c.setLineDash([]); }
    });
    c.textAlign = 'center'; c.font = 'italic 500 19px Georgia, serif'; c.fillStyle = '#4a3625';
    c.fillText('Торгъ у Зарядья · съ 10 утра до 7 вечера', W / 2, 668);
    c.font = '600 14px Georgia, serif'; c.fillStyle = '#7a2c23'; c.fillText('Ц ѣ н ы   о т ъ   м а с т е р а', W / 2, 696);
    // круглая печать
    c.save(); c.translate(W - 98, H - 84); c.rotate(-0.26); c.strokeStyle = 'rgba(70,90,120,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 44, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, 36, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(70,90,120,.6)'; c.font = '700 13px Georgia, serif'; c.fillText('ТИХIЙ', 0, -8); c.fillText('КРУГЪ', 0, 9); c.font = '600 9px Georgia, serif'; c.fillText('МОСКВА', 0, 25); c.restore();
    for (let i = 0; i < 44; i += 1) { c.fillStyle = hexA(rng() < 0.5 ? '#7d6340' : '#fff3d8', 0.1 + rng() * 0.12); c.beginPath(); c.arc(rng() * W, rng() * H, 0.8 + rng() * 2.2, 0, Math.PI * 2); c.fill(); }
    const vg = c.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 500); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(45,28,12,.34)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  });
}

// ---------- Вывеска «ЗАПАСЪ» ----------
function signStockTexture(lib) {
  const rng = lib.rng(77);
  return canvasTex(680, 360, (c, W, H) => {
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a2a1c'); bg.addColorStop(0.5, '#33241a'); bg.addColorStop(1, '#271b13');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i += 1) { c.strokeStyle = hexA(rng() < 0.5 ? '#6b4c2f' : '#150e09', 0.14 + rng() * 0.2); c.lineWidth = 1 + rng() * 2.4; const y = rng() * H; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + (rng() - 0.5) * 16, W * 0.7, y + (rng() - 0.5) * 16, W, y + (rng() - 0.5) * 10); c.stroke(); }
    // рама-бордюр
    c.strokeStyle = '#c79a55'; c.lineWidth = 3; c.strokeRect(16, 16, W - 32, H - 32); c.lineWidth = 1.2; c.strokeStyle = 'rgba(199,154,85,.6)'; c.strokeRect(26, 26, W - 52, H - 52);
    // ромбики по углам
    for (const [x, y] of [[46, 46], [W - 46, 46], [46, H - 46], [W - 46, H - 46]]) { c.fillStyle = '#c79a55'; c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-7, -7, 14, 14); c.restore(); }
    // надпись
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const tg = c.createLinearGradient(0, 96, 0, 210); tg.addColorStop(0, '#f3d99c'); tg.addColorStop(0.55, '#e0bd77'); tg.addColorStop(1, '#b88d4c');
    c.fillStyle = 'rgba(10,7,4,.55)'; c.font = '700 100px "Palatino Linotype", Georgia, serif'; c.fillText('ЗАПАСЪ', W / 2 + 4, 160 + 5);
    c.fillStyle = tg; c.fillText('ЗАПАСЪ', W / 2, 160);
    c.font = '600 25px Georgia, serif'; c.fillStyle = '#cfa968'; c.fillText('Т А Р А   ·   У П А К О В К А   ·   С Ъ   1 8 9 6', W / 2, 258);
    // маленькие бочонок и ящик
    c.strokeStyle = '#c79a55'; c.lineWidth = 3; c.fillStyle = 'rgba(199,154,85,.16)';
    c.beginPath(); c.ellipse(72, 160, 22, 31, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(52, 146); c.lineTo(92, 146); c.moveTo(52, 176); c.lineTo(92, 176); c.stroke();
    c.strokeRect(W - 98, 138, 40, 38); c.beginPath(); c.moveTo(W - 98, 138); c.lineTo(W - 80, 125); c.lineTo(W - 40, 125); c.lineTo(W - 58, 138); c.moveTo(W - 40, 125); c.lineTo(W - 40, 163); c.lineTo(W - 58, 176); c.lineTo(W - 58, 138); c.stroke();
    // потёртости
    for (let i = 0; i < 40; i += 1) { c.fillStyle = hexA(rng() < 0.5 ? '#e2bc7c' : '#0e0906', 0.06 + rng() * 0.1); c.beginPath(); c.ellipse(rng() * W, rng() * H, 6 + rng() * 26, 2 + rng() * 5, rng() * 3, 0, Math.PI * 2); c.fill(); }
    const vg = c.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 420); vg.addColorStop(0, 'rgba(255,220,160,.07)'); vg.addColorStop(1, 'rgba(0,0,0,.42)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  });
}

function plaqueTexture(lib) {
  const rng = lib.rng(52);
  return canvasTex(560, 140, (c, W, H) => {
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3c2a1b'); bg.addColorStop(0.5, '#32231a'); bg.addColorStop(1, '#241811'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 24; i += 1) { c.strokeStyle = hexA(rng() < 0.5 ? '#6d5033' : '#140d08', 0.2); c.lineWidth = 1 + rng() * 2; const y = rng() * H; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + (rng() - 0.5) * 10, W * 0.7, y + (rng() - 0.5) * 10, W, y + (rng() - 0.5) * 8); c.stroke(); }
    c.strokeStyle = '#c69b58'; c.lineWidth = 2.4; c.strokeRect(11, 11, W - 22, H - 22); c.lineWidth = 1; c.strokeStyle = 'rgba(198,155,88,.5)'; c.strokeRect(18, 18, W - 36, H - 36);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e6c98e'; c.font = '700 50px "Palatino Linotype", Georgia, serif'; c.fillText('СМЕННАЯ ОДЕЖДА', W / 2, H / 2 - 2);
    c.fillStyle = '#c69b58'; for (const x of [36, W - 36]) { c.beginPath(); c.arc(x, H / 2, 4.5, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 16; i += 1) { c.fillStyle = hexA('#e2bc7c', 0.08); c.beginPath(); c.ellipse(rng() * W, rng() * H, 5 + rng() * 16, 2 + rng() * 3, 0, 0, Math.PI * 2); c.fill(); }
  });
}


// =============================================================================
// Сборка настенного убранства
// =============================================================================
export function buildWalls(ctx) {
  const { lib } = ctx;
  const group = new THREE.Group(); group.name = 'clutter:walls';
  const leftG = new THREE.Group(); leftG.position.set(-6.775, 0, 0); leftG.rotation.y = Math.PI / 2; group.add(leftG);
  const rightG = new THREE.Group(); rightG.position.set(6.775, 0, 0); rightG.rotation.y = -Math.PI / 2; group.add(rightG);
  const backG = new THREE.Group(); backG.position.set(0, 0, -4.585); group.add(backG);

  const woodDark = lib.mats.woodDark, woodMid = lib.mats.woodMid, woodLight = lib.mats.woodLight, ironDark = lib.mats.ironDark;
  const brassAged = lib.mats.brass.clone(); brassAged.color.set(0xb98a48); brassAged.roughness = 0.36; brassAged.metalness = 0.86;
  const leatherB = new THREE.MeshStandardMaterial({ color: 0x553625, roughness: 0.6, metalness: 0.04, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.022 });
  const leatherDk = new THREE.MeshStandardMaterial({ color: 0x2f2018, roughness: 0.72, metalness: 0.03 });
  const strapTan = new THREE.MeshStandardMaterial({ color: 0x8c6c46, roughness: 0.92 });
  const box = (w, h, d, mat, x, y, z, parent, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.rotation.z = rz; parent.add(m); return m; };
  const sway = [];
  const pivotAt = (x, y, z, parent = leftG) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };
  const addSway = (pivot, side, inp, speed, phase) => { pivot.userData.dyn = true; sway.push({ pivot, side, inp, speed, phase }); };

  // ---------------- Левая стена: деревянная планка и латунные крючки ----------------
  const rail = box(1.46, 0.15, 0.05, woodDark, -1.435, 2.1, 0.032, leftG); rail.castShadow = true;
  box(1.51, 0.03, 0.075, woodMid, -1.435, 2.178, 0.043, leftG);
  box(1.51, 0.024, 0.066, woodDark, -1.435, 2.028, 0.04, leftG);
  for (const lx of [-2.12, -0.75]) {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.014, 10), brassAged); sc.rotation.x = Math.PI / 2; sc.position.set(lx, 2.1, 0.058); leftG.add(sc);
  }
  const HOOKS = [-2.05, -1.76, -1.42, -1.13, -0.82]; // мировые z = 2.05, 1.76, 1.42, 1.13, 0.82
  const hookCurve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -0.014, 0.048], [0, 0.004, 0.08], [0, 0.046, 0.096], [0, 0.08, 0.08], [0, 0.09, 0.052]].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const hookGeo = new THREE.TubeGeometry(hookCurve, 16, 0.0115, 7, false);
  const hookTip = new THREE.SphereGeometry(0.0145, 8, 6), hookBase = new THREE.CylinderGeometry(0.025, 0.03, 0.012, 12);
  for (const hx of HOOKS) {
    const hg = new THREE.Group(); hg.position.set(hx, 2.085, 0.055); leftG.add(hg);
    const base = new THREE.Mesh(hookBase, brassAged); base.rotation.x = Math.PI / 2; base.position.z = 0.006; hg.add(base);
    const hk = new THREE.Mesh(hookGeo, brassAged); hk.castShadow = false; hg.add(hk);
    const tip = new THREE.Mesh(hookTip, brassAged); tip.position.set(0, 0.09, 0.052); hg.add(tip);
  }

  // ---------------- Фартук (тёмно-синий лён) ----------------
  const apronPivot = pivotAt(-1.76, 2.152, 0.132);
  addSway(apronPivot, 0.013, 0.009, 0.62, 0.4);
  const apron = new THREE.Group(); apron.rotation.x = 0.075; apronPivot.add(apron);
  const indigoMat = new THREE.MeshStandardMaterial({ map: clothTexture(lib, { base: '#354863', light: '#607a9c', dark: '#1a2738', seed: 21, dust: 0.95, hem: true }), roughness: 0.97, side: THREE.DoubleSide });
  const indigoDark = new THREE.MeshStandardMaterial({ map: clothTexture(lib, { base: '#283750', light: '#445a79', dark: '#131d2c', seed: 23, dust: 0.55 }), roughness: 0.97, side: THREE.DoubleSide });
  const apronParts = [
    [clothGeo({ wTop: 0.3, wBot: 0.4, height: 0.38, bulge: 0.024, folds: 1.4, amp: 0.007, segU: 12, segV: 10, seed: 0.35 }), indigoMat, 0, -0.095, 0.012, 0],
    [clothGeo({ wTop: 0.42, wBot: 0.58, height: 0.97, bulge: 0.04, folds: 3.2, amp: 0.019, segU: 20, segV: 22, seed: 1.15 }), indigoMat, 0, -0.44, 0.008, 0],
    [clothGeo({ wTop: 0.45, wBot: 0.465, height: 0.075, bulge: 0.05, folds: 0.5, amp: 0.004, segU: 12, segV: 3, seed: 0.2 }), indigoDark, 0, -0.425, 0.012, 0],
    [clothGeo({ wTop: 0.055, wBot: 0.075, height: 0.46, bulge: 0.03, folds: 0.9, amp: 0.012, segU: 5, segV: 9, seed: 2.1 }), indigoDark, 0.232, -0.45, 0.03, 0.1],
    [clothGeo({ wTop: 0.055, wBot: 0.075, height: 0.42, bulge: 0.03, folds: 0.9, amp: 0.012, segU: 5, segV: 9, seed: 2.8 }), indigoDark, -0.232, -0.45, 0.03, -0.09],
  ];
  apronParts.forEach(([g, mat, x, y, z, rz], i) => { const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = i < 2; apron.add(m); });
  curveTube(apron, [[-0.115, -0.105, 0.03], [-0.07, -0.03, 0.04], [0, 0.024, 0.036], [0.07, -0.03, 0.04], [0.115, -0.105, 0.03]], 0.009, leatherB, 16, 6);
  const apronRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0065, 6, 14), brassAged); apronRing.position.set(0, 0.004, 0.04); apron.add(apronRing);
  const pocketTex = canvasTex(160, 160, (c, W, H) => {
    c.fillStyle = '#34465f'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) { c.fillStyle = 'rgba(120,142,172,.12)'; c.fillRect(0, y, W, 1.2); }
    for (let x = 0; x < W; x += 3) { c.fillStyle = 'rgba(16,24,36,.16)'; c.fillRect(x, 0, 1.1, H); }
    c.strokeStyle = 'rgba(214,186,136,.8)'; c.lineWidth = 2.4; c.setLineDash([7, 5]); c.strokeRect(8, 8, W - 16, H - 16); c.strokeStyle = 'rgba(214,186,136,.55)'; c.beginPath(); c.moveTo(8, 30); c.lineTo(W - 8, 30); c.stroke(); c.setLineDash([]);
    for (const [x, y, r] of [[40, 108, 26], [104, 126, 22], [82, 70, 16], [126, 86, 14]]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(196,172,136,.5)'); g.addColorStop(1, 'rgba(196,172,136,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  }, { flipY: false });
  const pocket = new THREE.Mesh(clothGeo({ wTop: 0.195, wBot: 0.225, height: 0.235, bulge: 0.014, folds: 0.7, amp: 0.004, segU: 8, segV: 8, seed: 0.5 }), new THREE.MeshStandardMaterial({ map: pocketTex, roughness: 0.97, side: THREE.DoubleSide }));
  pocket.position.set(0.105, -0.845, 0.066); apron.add(pocket);
  const rib = box(0.024, 0.25, 0.011, woodLight, 0.074, -0.755, 0.09, apron, 0, 0.1);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0075, 0.28, 6), woodMid); stick.position.set(0.132, -0.75, 0.093); stick.rotation.z = -0.13; apron.add(stick);
  rib.castShadow = false;

  // ---------------- Кепка (сукно) на крючке ----------------
  const capPivot = pivotAt(-1.13, 2.162, 0.13);
  addSway(capPivot, 0.02, 0.014, 0.74, 1.7);
  const cap = new THREE.Group(); cap.rotation.set(0.5, 0.18, 0.13); cap.position.set(0, 0.022, 0.034); capPivot.add(cap);
  const woolMat = new THREE.MeshStandardMaterial({ map: clothTexture(lib, { base: '#443e30', light: '#655c48', dark: '#221f17', seed: 31, dust: 0.35, w: 256, h: 256, grid: true }), roughness: 0.98, side: THREE.DoubleSide });
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 16), woolMat); crown.scale.set(0.178, 0.108, 0.172); crown.position.set(0, 0.04, 0); crown.castShadow = true; cap.add(crown);
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.187, 0.064, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x27231a, roughness: 0.95, side: THREE.DoubleSide })); capBand.scale.z = 0.955; capBand.position.y = 0.006; cap.add(capBand);
  const capBandTop = new THREE.Mesh(new THREE.TorusGeometry(0.176, 0.008, 6, 30), leatherDk); capBandTop.rotation.x = Math.PI / 2; capBandTop.scale.set(1, 0.955, 1); capBandTop.position.y = 0.036; cap.add(capBandTop);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.172, 0.022, 26, 1, false, -1.08, 2.16), new THREE.MeshStandardMaterial({ color: 0x2b241b, roughness: 0.68, metalness: 0.03 })); brim.scale.z = 1.24; brim.position.set(0, -0.008, 0.044); brim.rotation.x = 0.22; brim.castShadow = false; cap.add(brim);
  const capBtn = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), leatherDk); capBtn.position.set(0, 0.15, 0); cap.add(capBtn);
  curveTube(capPivot, [[0, 0.008, 0.0], [0.004, -0.02, 0.024], [0.012, -0.052, 0.052]], 0.007, leatherB, 8, 5);

  // ---------------- Холщовая сумка на ремне ----------------
  const bagPivot = pivotAt(-0.82, 2.152, 0.13);
  addSway(bagPivot, 0.024, 0.012, 0.68, 2.9);
  const bag = new THREE.Group(); bag.rotation.x = 0.05; bagPivot.add(bag);
  for (const s of [-1, 1]) curveTube(bag, [[0.012 * s, 0.022, 0.014], [0.046 * s, -0.07, 0.03], [0.09 * s, -0.2, 0.055], [0.108 * s, -0.33, 0.07]], 0.0095, strapTan, 14, 6);
  const bagBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.075, 8, 20), new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 1.6, 1.6), color: 0xd8cdb6, roughness: 0.98 })); bagBody.scale.set(1.18, 1, 0.42); bagBody.position.set(0, -0.525, 0.07); bagBody.castShadow = true; bag.add(bagBody);
  const bagFlapMat = new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 1.4, 1.4), color: 0x93927e, roughness: 0.98 });
  const bagFlap = new THREE.Mesh(new THREE.CapsuleGeometry(0.118, 0.06, 8, 18), bagFlapMat); bagFlap.scale.set(1.38, 1, 0.5); bagFlap.position.set(0, -0.455, 0.082); bagFlap.castShadow = false; bag.add(bagFlap);
  box(0.034, 0.155, 0.012, leatherB, 0, -0.535, 0.152, bag).rotation.x = 0.06;
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 16), brassAged); buckle.position.set(0, -0.598, 0.16); bag.add(buckle);
  const bucklePin = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.045, 5), brassAged); bucklePin.rotation.z = Math.PI / 2; bucklePin.position.set(0, -0.598, 0.163); bag.add(bucklePin);
  box(0.032, 0.105, 0.01, leatherB, 0, -0.668, 0.142, bag).rotation.x = -0.2;
  const stamp = lib.labelPlane(['Т.К.'], { worldWidth: 0.07, width: 128, height: 118, fg: '#33220f', font: '"Palatino Linotype", Georgia, serif', weight: 700 }); stamp.position.set(0.064, -0.648, 0.132); stamp.rotation.x = -0.12; bag.add(stamp);

  // ---------------- Полотенце с ткаными полосами ----------------
  const towelPivot = pivotAt(-1.42, 2.152, 0.13);
  addSway(towelPivot, 0.026, 0.016, 0.8, 0.9);
  const towel = new THREE.Group(); towel.rotation.x = 0.06; towelPivot.add(towel);
  const towelMat = new THREE.MeshStandardMaterial({ map: clothTexture(lib, { base: '#d6c5a4', light: '#f0e3c8', dark: '#a9997c', seed: 41, dust: 0.45, stripes: [{ y: 0.79, h: 0.05, color: '#8a3a30' }, { y: 0.86, h: 0.014, color: '#b98a45' }, { y: 0.895, h: 0.024, color: '#8a3a30' }] }), roughness: 0.98, side: THREE.DoubleSide });
  const towelBackMat = new THREE.MeshStandardMaterial({ map: clothTexture(lib, { base: '#b3a282', light: '#d2c3a4', dark: '#877759', seed: 43, dust: 0.3, stripes: [{ y: 0.845, h: 0.04, color: '#74332c' }] }), roughness: 0.98, side: THREE.DoubleSide });
  const tb = new THREE.Mesh(clothGeo({ wTop: 0.18, wBot: 0.268, height: 0.71, bulge: 0.02, folds: 2.0, amp: 0.011, segU: 12, segV: 14, seed: 1.5 }), towelBackMat); tb.position.set(0.008, -0.01, 0.008); tb.castShadow = false; towel.add(tb);
  const tf = new THREE.Mesh(clothGeo({ wTop: 0.17, wBot: 0.255, height: 0.59, bulge: 0.026, folds: 2.2, amp: 0.013, segU: 12, segV: 14, seed: 0.7 }), towelMat); tf.position.set(-0.004, -0.012, 0.03); tf.castShadow = true; towel.add(tf);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.185, 10), towelMat); roll.rotation.z = Math.PI / 2; roll.position.set(0, 0.004, 0.034); towel.add(roll);
  const frMat = new THREE.MeshStandardMaterial({ color: 0xe7d9bc, roughness: 0.96 });
  for (let i = 0; i < 9; i += 1) {
    const u = (i + 0.5) / 9, fx = (u - 0.5) * 0.24;
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0045, 0.06, 5), frMat); a.position.set(fx, -0.623, 0.036 + Math.sin(u * 7) * 0.006); a.rotation.z = Math.sin(i * 2.1) * 0.18; towel.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0042, 0.05, 5), frMat); b.position.set(fx * 1.05, -0.735, 0.014 + Math.sin(u * 5.5) * 0.005); b.rotation.z = Math.sin(i * 1.7 + 1) * 0.16; towel.add(b);
  }

  // ---------------- Связка ключей ----------------
  const keysPivot = pivotAt(-2.05, 2.158, 0.132);
  addSway(keysPivot, 0.05, 0.02, 1.1, 0.2);
  const keys = new THREE.Group(); keys.rotation.x = 0.04; keysPivot.add(keys);
  curveTube(keys, [[0, 0.008, 0.0], [0.004, -0.05, 0.012], [0.012, -0.1, 0.022]], 0.0052, leatherB, 8, 5);
  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.0066, 7, 18), brassAged); keyRing.position.set(0.012, -0.134, 0.026); keyRing.rotation.y = 0.22; keys.add(keyRing);
  const keyDefs = [{ x: -0.026, rz: -0.28, rz2: 0.3, mat: brassAged, len: 0.125 }, { x: 0.004, rz: 0.04, rz2: 0.15, mat: ironDark, len: 0.145 }, { x: 0.03, rz: 0.32, rz2: -0.2, mat: brassAged, len: 0.11 }];
  for (const k of keyDefs) {
    const kg = new THREE.Group(); kg.position.set(0.012 + k.x, -0.166, 0.026 + k.x * 0.4); kg.rotation.z = k.rz; kg.rotation.x = k.rz2; keys.add(kg);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0065, 6, 14), k.mat); kg.add(bow);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, k.len, 7), k.mat); shaft.position.y = -0.022 - k.len / 2; kg.add(shaft);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.004, 5, 10), k.mat); collar.rotation.x = Math.PI / 2; collar.position.y = -0.032; kg.add(collar);
    const bit = box(0.03, 0.017, 0.008, k.mat, 0.019, -k.len - 0.006, 0, kg); box(0.023, 0.014, 0.008, k.mat, 0.016, -k.len - 0.026, 0, kg);
    bit.castShadow = false;
  }

  // ---------------- Сапоги на деревянном поддоне ----------------
  const bootsRoot = new THREE.Group(); bootsRoot.position.set(-6.42, 0, 1.9); bootsRoot.rotation.y = Math.PI / 2 - 0.13; group.add(bootsRoot);
  const tray = new THREE.Group(); bootsRoot.add(tray);
  const tb0 = box(0.66, 0.028, 0.44, woodDark, 0, 0.014, 0, tray); tb0.castShadow = true; tb0.receiveShadow = true;
  for (const z of [-0.142, 0, 0.142]) box(0.61, 0.016, 0.118, woodMid, 0, 0.036, z, tray);
  for (const x of [-0.335, 0.335]) box(0.036, 0.052, 0.46, woodDark, x, 0.028, 0, tray);
  const SPHb = new THREE.SphereGeometry(1, 20, 14);
  function makeBoot(parent) {
    const g = new THREE.Group(); parent.add(g);
    const b = (mat, sx, sy, sz, x, y, z, cast = false) => { const m = new THREE.Mesh(SPHb, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = cast; g.add(m); return m; };
    b(leatherDk, 0.084, 0.03, 0.176, 0, 0.024, 0.05); // подошва
    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.076, 0.052, 14), leatherDk); heel.scale.z = 0.62; heel.position.set(0, 0.028, -0.088); heel.castShadow = false; g.add(heel);
    b(leatherB, 0.08, 0.066, 0.17, 0, 0.082, 0.046, true); // носок
    b(leatherB, 0.086, 0.06, 0.085, 0, 0.095, -0.02); // подъём
    b(leatherB, 0.082, 0.09, 0.086, 0, 0.152, -0.05); // щиколотка
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.094, 0.37, 16), leatherB); shaft.scale.z = 0.93; shaft.position.set(0, 0.36, -0.068); shaft.castShadow = true; g.add(shaft);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.016, 8, 20), leatherDk); cuff.rotation.x = Math.PI / 2; cuff.scale.set(1, 0.93, 1); cuff.position.set(0, 0.538, -0.068); g.add(cuff);
    for (const sx of [-0.066, 0.066]) { const tab = box(0.022, 0.075, 0.012, leatherDk, sx, 0.56, -0.068, g); tab.rotation.z = sx * -1.4; }
    const welt = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.007, 6, 18), leatherDk); welt.rotation.x = Math.PI / 2; welt.scale.set(1, 1.05, 1); welt.position.set(0, 0.146, -0.046); g.add(welt);
    // потёртый блик на носке
    const shine = new THREE.Mesh(SPHb, new THREE.MeshStandardMaterial({ color: 0x6d4a33, roughness: 0.42, metalness: 0.05 })); shine.scale.set(0.055, 0.03, 0.07); shine.position.set(-0.015, 0.118, 0.135); g.add(shine);
    return g;
  }
  const boot1 = makeBoot(bootsRoot); boot1.position.set(-0.1, 0.04, 0.005); boot1.rotation.y = 0.07;
  const boot2 = makeBoot(bootsRoot); boot2.position.set(0.118, 0.04, 0.012); boot2.rotation.set(-0.05, 0.27, 0.07);
  const bootRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.15, 10), new THREE.MeshStandardMaterial({ map: clothTexture(lib, { base: '#c9b994', light: '#e5d6b8', dark: '#9c8c6c', seed: 47, dust: 0.3, w: 128, h: 128 }), roughness: 0.98 })); bootRoll.rotation.set(0, 0.5, Math.PI / 2); bootRoll.position.set(-0.255, 0.082, 0.13); bootsRoot.add(bootRoll);
  for (const [x, z, r] of [[0.12, 0.2, 0.018], [-0.05, 0.205, 0.013], [0.2, 0.23, 0.011]]) { const cl = new THREE.Mesh(SPHb, lib.mats.clayDry); cl.scale.set(r, r * 0.4, r); cl.position.set(x, 0.047, z); bootsRoot.add(cl); }

  // ---------------- Картина «Зарядье. Вечеръ» ----------------
  const paintG = new THREE.Group(); paintG.position.set(-0.27, 3.21, 0); paintG.rotation.z = 0.008; leftG.add(paintG);
  const paintBack = box(0.66, 0.55, 0.04, woodDark, 0, 0, 0.024, paintG); paintBack.castShadow = true;
  const paintTex = paintingTexture(lib);
  const paintMat = new THREE.MeshStandardMaterial({ map: paintTex, roughness: 0.62, metalness: 0.02, emissive: 0x3a2c1c, emissiveIntensity: 0.32, emissiveMap: paintTex });
  const paintArt = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.39), paintMat); paintArt.position.set(0, 0, 0.049); paintG.add(paintArt);
  for (const sy of [-1, 1]) box(0.655, 0.066, 0.062, woodDark, 0, sy * 0.247, 0.046, paintG);
  for (const sx of [-1, 1]) box(0.066, 0.432, 0.062, woodDark, sx * 0.272, 0, 0.046, paintG);
  for (const sy of [-1, 1]) box(0.54, 0.012, 0.064, brassAged, 0, sy * 0.2055, 0.049, paintG);
  for (const sx of [-1, 1]) box(0.012, 0.39, 0.064, brassAged, sx * 0.244, 0, 0.049, paintG);
  curveTube(paintG, [[-0.21, 0.268, 0.012], [-0.1, 0.33, 0.008], [0, 0.362, 0.006], [0.1, 0.33, 0.008], [0.21, 0.268, 0.012]], 0.0026, ironDark, 14, 4);
  const paintNail = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), brassAged); paintNail.position.set(0, 0.366, 0.008); paintG.add(paintNail);

  // ---------------- Календарь «ОКТЯБРЬ 1896» ----------------
  const calG = new THREE.Group(); calG.position.set(-0.76, 3.03, 0); calG.rotation.z = -0.022; leftG.add(calG);
  const calTex = calendarTexture(lib);
  const calMat = new THREE.MeshStandardMaterial({ map: calTex, roughness: 0.94, metalness: 0, emissive: 0x2e2418, emissiveIntensity: 0.3, emissiveMap: calTex });
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.335, 0.52), calMat); cal.position.set(0, 0, 0.028); calG.add(cal);
  box(0.38, 0.032, 0.022, woodDark, 0, 0.262, 0.032, calG);
  for (const sx of [-1, 1]) { const pin = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), brassAged); pin.position.set(sx * 0.14, 0.262, 0.046); calG.add(pin); }

  // ---------------- Табличка «СМЕННАЯ ОДЕЖДА» ----------------
  const plqG = new THREE.Group(); plqG.position.set(-1.4, 2.44, 0); leftG.add(plqG);
  const plqBack = box(0.72, 0.2, 0.034, woodDark, 0, 0, 0.017, plqG); plqBack.castShadow = false;
  const plaqueTex = plaqueTexture(lib);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.165), new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.72, metalness: 0.08, emissive: 0x2a2014, emissiveIntensity: 0.22, emissiveMap: plaqueTex })); plaque.position.set(0, 0, 0.036); plqG.add(plaque);
  for (const sx of [-1, 1]) { const pin = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), brassAged); pin.position.set(sx * 0.3, 0.078, 0.042); plqG.add(pin); }

  // ---------------- Задняя стена: полка с горшочками ----------------
  const shelfG = new THREE.Group(); shelfG.position.set(1.6, 2.66, 0); backG.add(shelfG);
  const board = box(0.96, 0.045, 0.215, woodMid, 0, 0.03, 0.118, shelfG); board.castShadow = true; board.receiveShadow = true;
  box(0.98, 0.085, 0.026, woodDark, 0, 0.04, 0.014, shelfG);
  for (const sx of [-0.37, 0.37]) {
    box(0.034, 0.17, 0.034, woodDark, sx, -0.065, 0.032, shelfG);
    const diag = box(0.032, 0.032, 0.225, woodDark, sx, -0.062, 0.108, shelfG); diag.rotation.x = -0.66;
  }
  const shelfTop = 0.053;
  const jarA = createVessel(lib, { kind: 'jug', color: '#b27b36', seed: 311, height: 0.245, radius: 0.082 }); jarA.position.set(-0.315, shelfTop, 0.128); jarA.rotation.y = 0.5; shelfG.add(jarA);
  const jarB = createVessel(lib, { kind: 'jar', color: '#2f5b7d', pattern: 'bands', seed: 312, height: 0.2, radius: 0.086 }); jarB.position.set(-0.015, shelfTop, 0.122); jarB.rotation.y = -0.4; shelfG.add(jarB);
  const jarC = createVessel(lib, { kind: 'pot', color: '#2f7f78', seed: 313, height: 0.155, radius: 0.088 }); jarC.position.set(0.305, shelfTop, 0.132); jarC.rotation.y = 0.2; jarC.traverse((o) => { o.castShadow = false; }); shelfG.add(jarC);
  const tag = lib.labelPlane(['28 к.'], { worldWidth: 0.105, width: 160, height: 96, bg: '#e6d6b4', fg: '#3a2a1a', border: '#8b6a45', weight: 600 }); tag.position.set(-0.015, -0.028, 0.232); tag.rotation.x = -0.14; shelfG.add(tag);

  // ---------------- Задняя стена: прайс-лист «ЦѢНЫ» ----------------
  const priceG = new THREE.Group(); priceG.position.set(2.66, 3.04, 0); priceG.rotation.z = 0.011; backG.add(priceG);
  const priceBack = box(0.56, 0.74, 0.032, woodDark, 0, 0, 0.016, priceG); priceBack.castShadow = true;
  const priceTex = priceTexture(lib);
  const priceArt = new THREE.Mesh(new THREE.PlaneGeometry(0.445, 0.624), new THREE.MeshStandardMaterial({ map: priceTex, roughness: 0.9, emissive: 0x33281a, emissiveIntensity: 0.3, emissiveMap: priceTex })); priceArt.position.set(0, 0, 0.034); priceG.add(priceArt);
  for (const sy of [-1, 1]) box(0.56, 0.058, 0.048, woodDark, 0, sy * 0.341, 0.03, priceG);
  for (const sx of [-1, 1]) box(0.058, 0.624, 0.048, woodDark, sx * 0.251, 0, 0.03, priceG);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const cm = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), brassAged); cm.position.set(sx * 0.252, sy * 0.341, 0.056); priceG.add(cm); }
  for (const sx of [-1, 1]) { const pin = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), brassAged); pin.position.set(sx * 0.2, 0.385, 0.012); priceG.add(pin); }

  // ---------------- Задняя стена: связки сушёных трав ----------------
  const herbMat = new THREE.MeshStandardMaterial({ color: 0x7d7c50, roughness: 0.96 });
  const herbDry = new THREE.MeshStandardMaterial({ color: 0xa8864e, roughness: 0.95 });
  const herbSage = new THREE.MeshStandardMaterial({ color: 0x5f6b4c, roughness: 0.95 });
  const twineMat = new THREE.MeshStandardMaterial({ color: 0xc7ab7c, roughness: 0.98 });
  function herbBundle(x, y, len, seed) {
    const rng = lib.rng(seed); const hg = new THREE.Group(); hg.position.set(x, y, 0); backG.add(hg);
    const nail = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), brassAged); nail.position.set(0, 0, 0.024); hg.add(nail);
    curveTube(hg, [[0, 0, 0.026], [0.004, -0.035, 0.06], [0, -0.075, 0.075]], 0.004, twineMat, 8, 5);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.008, 6, 12), twineMat); knot.position.set(0, -0.09, 0.075); knot.rotation.x = 1.2; hg.add(knot);
    for (let i = 0; i < 9; i += 1) {
      const a = (i - 4) * 0.08 + (rng() - 0.5) * 0.06, L = len * (0.78 + rng() * 0.3);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.006, L, 5), i % 3 === 0 ? herbDry : herbMat);
      stem.position.set(Math.sin(a) * L * 0.42, -0.085 - L * 0.45, 0.078 + (rng() - 0.5) * 0.02 + Math.cos(a) * 0.02); stem.rotation.z = a; hg.add(stem);
      for (let l = 0; l < 3; l += 1) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5), i % 2 ? herbSage : herbDry);
        const lt = 0.35 + l * 0.24; leaf.scale.set(0.016, 0.034, 0.01); leaf.position.set(Math.sin(a) * L * lt, -0.085 - L * lt, 0.082 + (rng() - 0.5) * 0.018); leaf.rotation.set(rng() * 0.8, rng() * 2, a * 1.4 + (l % 2 ? 0.6 : -0.6)); hg.add(leaf);
      }
    }
    return hg;
  }
  herbBundle(0.87, 3.42, 0.3, 71);
  herbBundle(1.02, 3.34, 0.25, 73);

  // ---------------- Правая стена: вывеска «ЗАПАСЪ» над бочками ----------------
  const signG = new THREE.Group(); signG.position.set(3.72, 2.72, 0); signG.rotation.z = -0.012; rightG.add(signG);
  const signBack = box(0.92, 0.5, 0.036, woodDark, 0, 0, 0.02, signG); signBack.castShadow = true;
  const signTex = signStockTexture(lib);
  const signArt = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.455), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.68, metalness: 0.06, emissive: 0x2c2216, emissiveIntensity: 0.26, emissiveMap: signTex })); signArt.position.set(0, 0, 0.04); signG.add(signArt);
  box(1.0, 0.05, 0.062, woodDark, 0, 0.27, 0.036, signG);
  for (const sx of [-1, 1]) {
    const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), ironDark); bolt.position.set(sx * 0.42, 0.27, 0.068); signG.add(bolt);
    const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.008, 10), ironDark); washer.rotation.x = Math.PI / 2; washer.position.set(sx * 0.42, 0.27, 0.062); signG.add(washer);
  }

  // ---------------- Живое покачивание висящих вещей ----------------
  function update(dt, elapsed) {
    for (const s of sway) {
      s.pivot.rotation.z = Math.sin(elapsed * s.speed + s.phase) * s.side + Math.sin(elapsed * s.speed * 2.3 + s.phase * 1.7) * s.side * 0.32;
      s.pivot.rotation.x = Math.sin(elapsed * s.speed * 0.83 + s.phase + 0.8) * s.inp;
    }
  }
  return { group, update };
}
