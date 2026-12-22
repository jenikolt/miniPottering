// miniPottering · ceramics.js
// Процедурная керамика: точеные силуэты, глазури, роспись, ручки и носики.
// Использование:
//   const vase = createVessel(lib, { kind: 'ewer', color: '#2f5b7d', pattern: 'floral', accent: '#e8d8b7' });
//   scene.add(vase); // группа стоит на y=0, центр по x/z, ручка по +x
//   const plate = createPlate(lib, { color: '#d8c8a1', accent: '#2f5b7d' }); // лежит плашмя
import * as THREE from 'three';

export const GLAZE_PALETTE = [
  '#2f5b7d', '#2f7f78', '#6f7a3e', '#b27b36', '#d8c8a1', '#bb8a3d',
  '#4d2c27', '#dbd6c5', '#9e5234', '#315f86', '#5b7650', '#7d3c2d',
  '#8faaa2', '#c79d57', '#3a2c24', '#e5d8ba',
];

// Профили: [радиус в долях максимума, высота 0..1]. Кривые сглаживаются сплайном.
const PROFILES = {
  amphora: { h: 0.46, r: 0.145, handles: 'two',
    outer: [[0.27, 0.02], [0.37, 0.06], [0.61, 0.17], [0.83, 0.36], [0.94, 0.53], [0.86, 0.67], [0.62, 0.78], [0.4, 0.87], [0.33, 0.93], [0.38, 0.975], [0.48, 1.0]],
    inner: [[0.4, 0.985], [0.26, 0.94], [0.22, 0.86], [0.1, 0.81], [0, 0.8]] },
  ewer: { h: 0.37, r: 0.112, handles: 'one', spout: true,
    outer: [[0.34, 0.02], [0.52, 0.05], [0.76, 0.18], [0.95, 0.35], [0.99, 0.48], [0.82, 0.62], [0.5, 0.72], [0.34, 0.8], [0.3, 0.87], [0.37, 0.935], [0.54, 0.982], [0.6, 1.0]],
    inner: [[0.52, 0.985], [0.36, 0.94], [0.24, 0.86], [0.15, 0.78], [0.05, 0.74], [0, 0.73]] },
  jug: { h: 0.29, r: 0.105, handles: 'one',
    outer: [[0.36, 0.02], [0.52, 0.06], [0.76, 0.18], [0.95, 0.37], [0.98, 0.52], [0.82, 0.67], [0.52, 0.78], [0.36, 0.86], [0.36, 0.93], [0.47, 0.98], [0.55, 1.0]],
    inner: [[0.47, 0.985], [0.32, 0.93], [0.25, 0.85], [0.16, 0.77], [0.05, 0.73], [0, 0.72]] },
  vase: { h: 0.35, r: 0.105, handles: 'none',
    outer: [[0.32, 0.02], [0.45, 0.04], [0.65, 0.15], [0.87, 0.32], [0.99, 0.48], [0.88, 0.63], [0.6, 0.75], [0.42, 0.84], [0.38, 0.9], [0.47, 0.96], [0.56, 1.0]],
    inner: [[0.46, 0.985], [0.3, 0.93], [0.24, 0.85], [0.16, 0.78], [0.05, 0.74], [0, 0.73]] },
  vaseHigh: { h: 0.48, r: 0.085, handles: 'none',
    outer: [[0.36, 0.01], [0.52, 0.04], [0.72, 0.16], [0.95, 0.36], [0.98, 0.5], [0.8, 0.64], [0.52, 0.75], [0.36, 0.85], [0.32, 0.93], [0.4, 0.98], [0.48, 1.0]],
    inner: [[0.39, 0.985], [0.27, 0.93], [0.2, 0.86], [0.12, 0.79], [0.04, 0.76], [0, 0.75]] },
  urn: { h: 0.52, r: 0.17, handles: 'two', lid: true,
    outer: [[0.3, 0.02], [0.46, 0.05], [0.71, 0.18], [0.9, 0.38], [0.98, 0.53], [0.88, 0.68], [0.58, 0.79], [0.36, 0.86], [0.32, 0.94], [0.41, 0.995]],
    inner: [[0.34, 0.99], [0.25, 0.95], [0.22, 0.89], [0.08, 0.85], [0, 0.84]] },
  bowl: { h: 0.115, r: 0.215, handles: 'none',
    outer: [[0.22, 0.0], [0.46, 0.05], [0.72, 0.2], [0.9, 0.45], [0.99, 0.75], [1.0, 1.0]],
    inner: [[0.93, 0.985], [0.86, 0.78], [0.69, 0.48], [0.43, 0.24], [0.19, 0.12], [0, 0.1]] },
  plate: { h: 0.048, r: 0.245, handles: 'none',
    outer: [[0.2, 0.0], [0.45, 0.04], [0.72, 0.18], [0.9, 0.46], [0.99, 0.78], [1.0, 1.0]],
    inner: [[0.925, 0.985], [0.84, 0.78], [0.64, 0.45], [0.4, 0.22], [0.19, 0.12], [0, 0.1]] },
  mug: { h: 0.15, r: 0.078, handles: 'one',
    outer: [[0.84, 0.01], [0.9, 0.04], [0.97, 0.28], [0.99, 0.67], [0.99, 0.92], [0.97, 1.0]],
    inner: [[0.9, 0.99], [0.88, 0.82], [0.84, 0.3], [0.72, 0.09], [0.4, 0.06], [0, 0.055]] },
  tankard: { h: 0.19, r: 0.078, handles: 'one',
    outer: [[0.86, 0.01], [0.93, 0.035], [0.99, 0.22], [0.97, 0.66], [0.97, 0.9], [1.04, 0.95], [1.04, 1.0]],
    inner: [[0.94, 0.99], [0.9, 0.9], [0.85, 0.56], [0.8, 0.24], [0.58, 0.08], [0.3, 0.055], [0, 0.05]] },
  cup: { h: 0.098, r: 0.062, handles: 'one',
    outer: [[0.62, 0.01], [0.76, 0.05], [0.92, 0.22], [1.0, 0.5], [1.0, 0.82], [0.98, 1.0]],
    inner: [[0.9, 0.985], [0.88, 0.8], [0.82, 0.42], [0.65, 0.17], [0.3, 0.09], [0, 0.08]] },
  teapot: { h: 0.225, r: 0.135, handles: 'one', spout: true, lid: true,
    outer: [[0.42, 0.01], [0.6, 0.05], [0.83, 0.17], [0.98, 0.35], [1.0, 0.52], [0.91, 0.68], [0.72, 0.8], [0.56, 0.9], [0.57, 1.0]],
    inner: [[0.5, 0.99], [0.44, 0.92], [0.3, 0.8], [0.1, 0.74], [0, 0.73]] },
  jar: { h: 0.29, r: 0.126, handles: 'none', lid: false,
    outer: [[0.45, 0.01], [0.6, 0.05], [0.82, 0.18], [0.97, 0.4], [1.0, 0.58], [0.92, 0.75], [0.72, 0.88], [0.68, 0.96], [0.74, 1.0]],
    inner: [[0.65, 0.985], [0.55, 0.93], [0.36, 0.82], [0.2, 0.76], [0.05, 0.73], [0, 0.72]] },
  crock: { h: 0.34, r: 0.16, handles: 'none',
    outer: [[0.65, 0.01], [0.76, 0.04], [0.86, 0.2], [0.93, 0.55], [0.97, 0.85], [1.02, 0.93], [1.03, 0.98], [1.01, 1.0]],
    inner: [[0.93, 0.985], [0.88, 0.92], [0.82, 0.6], [0.74, 0.2], [0.5, 0.07], [0.2, 0.05], [0, 0.045]] },
  pot: { h: 0.235, r: 0.14, handles: 'none',
    outer: [[0.5, 0.0], [0.56, 0.03], [0.64, 0.2], [0.78, 0.52], [0.93, 0.82], [1.0, 0.93], [1.04, 0.97], [1.03, 1.0]],
    inner: [[0.94, 0.99], [0.9, 0.92], [0.78, 0.67], [0.58, 0.3], [0.4, 0.1], [0.1, 0.07], [0, 0.065]] },
  bottle: { h: 0.35, r: 0.074, handles: 'none',
    outer: [[0.56, 0.01], [0.76, 0.05], [0.95, 0.18], [0.99, 0.3], [0.86, 0.42], [0.56, 0.5], [0.34, 0.57], [0.28, 0.74], [0.29, 0.9], [0.39, 0.96], [0.43, 1.0]],
    inner: [[0.35, 0.985], [0.22, 0.94], [0.2, 0.8], [0.24, 0.64], [0.46, 0.51], [0.62, 0.34], [0.4, 0.12], [0.2, 0.06], [0, 0.055]] },
};

const DEFAULTS = {
  amphora: '#2f5b7d', ewer: '#2f7f78', jug: '#b27b36', vase: '#6f7a3e', vaseHigh: '#2f5b7d', urn: '#4d2c27',
  bowl: '#2f7f78', plate: '#d8c8a1', mug: '#b27b36', tankard: '#4d2c27', cup: '#dbd6c5', teapot: '#2f5b7d',
  jar: '#d8c8a1', crock: '#9e5234', pot: '#b76a49', bottle: '#5b7650',
};

// -----------------------------------------------------------------------------
// Кэш базовых глазурей и росписи
// -----------------------------------------------------------------------------
const glazeCache = new WeakMap();
function resolveColor(lib, c) {
  if (typeof c === 'number') return c;
  if (typeof c === 'string') {
    if (lib.colors && Object.prototype.hasOwnProperty.call(lib.colors, c)) return lib.colors[c];
    return new THREE.Color(c).getHex();
  }
  return 0x2f7f78;
}
function baseGlaze(lib, color, extra = {}) {
  const hex = resolveColor(lib, color);
  let cache = glazeCache.get(lib);
  if (!cache) { cache = new Map(); glazeCache.set(lib, cache); }
  const key = hex + '|' + (extra.roughness ?? '') + '|' + (extra.clearcoat ?? '');
  if (cache.has(key)) return cache.get(key);
  const m = lib.makeGlaze(hex, extra);
  cache.set(key, m);
  return m;
}

function paintCanvas(ctx, w, h, base, accent, accent2, style, seed) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const rng = libRng(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 28; i += 1) {
    const x = rng() * w, y = rng() * h, r = 30 + rng() * 130;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${0.04 + rng() * 0.08})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Внешняя часть профиля занимает примерно 62% высоты UV (сверху вниз: горло→дно).
  const y = (v) => (1 - v) * h;
  const topBand = y(0.9), lowBand = y(0.12), mid = y(0.5);
  const band = (yy, th, col) => { ctx.fillStyle = col; ctx.fillRect(0, yy - th / 2, w, th); };
  const strokeBand = (yy, th, col) => { ctx.strokeStyle = col; ctx.lineWidth = th; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke(); };
  // тонкая обводка у кромки и у дна
  strokeBand(topBand - h * 0.055, h * 0.016, accent);
  strokeBand(topBand - h * 0.022, h * 0.008, accent2 || accent);
  strokeBand(lowBand + h * 0.055, h * 0.014, accent);
  strokeBand(lowBand + h * 0.082, h * 0.007, accent2 || accent);
  ctx.fillStyle = accent;
  for (let x = 12; x < w; x += 32) { ctx.beginPath(); ctx.arc(x, topBand - h * 0.11, 3.2, 0, Math.PI * 2); ctx.fill(); }

  if (style === 'floral') {
    const reps = 4;
    for (let k = 0; k < reps; k += 1) {
      const cx = (k + 0.5) * (w / reps), cy = mid;
      ctx.save(); ctx.translate(cx, cy);
      // листья
      ctx.fillStyle = accent2 || accent; ctx.globalAlpha = 0.86;
      for (const a of [-0.72, 0.72, 2.4, 3.85]) {
        ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -34, 11, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.globalAlpha = 1;
      // лепестки
      ctx.fillStyle = accent;
      for (let p = 0; p < 6; p += 1) { ctx.save(); ctx.rotate(p * Math.PI / 3); ctx.beginPath(); ctx.ellipse(0, -18, 9, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = accent2 || '#b27b36'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      // усики
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 34, 18); ctx.quadraticCurveTo(sx * 58, 4, sx * 66, -22); ctx.stroke(); }
      ctx.restore();
    }
    for (let x = 16; x < w; x += 28) {
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(x, mid + h * 0.13, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (style === 'lozenge') {
    const reps = 6;
    for (let k = 0; k < reps; k += 1) {
      const cx = (k + 0.5) * (w / reps);
      const dia = (dx, dy, rx, ry, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx + dx, mid + dy - ry); ctx.lineTo(cx + dx + rx, mid + dy); ctx.lineTo(cx + dx, mid + dy + ry); ctx.lineTo(cx + dx - rx, mid + dy); ctx.closePath(); ctx.fill(); };
      dia(0, 0, 27, 43, accent); dia(0, 0, 16, 27, base); dia(0, 0, 7, 12, accent2 || accent);
      ctx.fillStyle = accent2 || accent;
      for (const [dx, dy] of [[0, -60], [0, 60]]) { ctx.beginPath(); ctx.arc(cx + dx, mid + dy, 5.5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    for (const yy of [mid - 64, mid + 64]) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke(); }
    ctx.fillStyle = accent2 || accent;
    for (let x = 14; x < w; x += 26) { ctx.fillRect(x, mid - 74, 9, 9); ctx.fillRect(x + 13, mid + 66, 9, 9); }
  } else if (style === 'bands') {
    for (let k = 0; k < 9; k += 1) {
      const yy = mid - 74 + k * 18;
      ctx.fillStyle = k % 2 ? accent : accent2 || accent;
      ctx.globalAlpha = k % 2 ? 0.95 : 0.66; ctx.fillRect(0, yy, w, k % 3 === 0 ? 7 : 4);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
    for (let x = 10; x < w; x += 26) { ctx.beginPath(); ctx.moveTo(x, mid - 92); ctx.lineTo(x + 8, mid - 86); ctx.lineTo(x, mid - 80); ctx.lineTo(x - 8, mid - 86); ctx.closePath(); ctx.fill(); }
  } else { // dots / дамасский горошек
    const rows = [mid - 38, mid + 8, mid + 52];
    rows.forEach((yy, r) => {
      for (let x = (r % 2) * 22 + 12; x < w; x += 44) {
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(x, yy, r === 1 ? 7.5 : 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = accent2 || base; ctx.beginPath(); ctx.arc(x, yy, r === 1 ? 2.8 : 1.8, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    for (const yy of [mid - 58, mid + 72]) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke(); }
  }
  // лёгкая зернистость и блики глазури
  for (let i = 0; i < 950; i += 1) {
    ctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '20,16,12'},${0.025 + rnd() * 0.075})`;
    ctx.beginPath(); ctx.arc(rng() * w, rng() * h, 0.6 + rng() * 1.6, 0, Math.PI * 2); ctx.fill();
  }
}

// маленький локальный rng, чтобы не зависеть от замыкания lib
function libRng(seed = 1) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPaintedGlaze(lib, opts = {}) {
  const { base = '#2f5b7d', accent = '#e8d8b7', accent2 = '#b27b36', style = 'floral', seed = 1 } = opts;
  const bc = '#' + new THREE.Color(resolveColor(lib, base)).getHexString();
  const ac = '#' + new THREE.Color(resolveColor(lib, accent)).getHexString();
  const a2 = '#' + new THREE.Color(resolveColor(lib, accent2)).getHexString();
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  paintCanvas(ctx, 512, 512, bc, ac, a2, style, seed);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 8; tex.needsUpdate = true; tex.name = 'paintedGlaze';
  return new THREE.MeshPhysicalMaterial({
    map: tex, roughness: opts.roughness ?? 0.26, metalness: 0.02, clearcoat: opts.clearcoat ?? 0.78,
    clearcoatRoughness: 0.12, envMapIntensity: 1.05, color: 0xffffff,
  });
}

// -----------------------------------------------------------------------------
// Геометрия сосуда
// -----------------------------------------------------------------------------
function sampleSpline(ctrl, n, scaleR, scaleH) {
  const curve = new THREE.SplineCurve(ctrl.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)));
  return curve.getPoints(n).map((p) => new THREE.Vector2(Math.max(0, p.x) * scaleR, Math.max(0, p.y) * scaleH));
}

function profilePoints(def, height, radius, segments) {
  const n = segments >= 36 ? 22 : 15;
  const outer = sampleSpline(def.outer, n, radius, height);
  const inner = sampleSpline(def.inner, Math.max(8, Math.round(n * 0.6)), radius, height);
  // гарантируем, что дно начинается в центре, а горло замкнуто внутрь
  outer[0].x = 0; outer[0].y = Math.max(0, outer[0].y);
  const pts = outer.concat(inner);
  pts[outer.length - 1].x = Math.max(pts[outer.length - 1].x, 0.004);
  return { pts, outerFrac: outer.length / pts.length };
}

function addHandle(group, material, points, radius, segs = 7, tubular = 22) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, tubular, radius, segs, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true; mesh.receiveShadow = true;
  group.add(mesh);
  // маленькие шарики-налепы в местах крепления
  for (const end of [points[0], points[points.length - 1]]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.35, 10, 8), material);
    knob.position.set(end[0], end[1], end[2] || 0); knob.castShadow = true; group.add(knob);
  }
  return mesh;
}

function addLid(group, material, def, height, radius, kind) {
  const topR = kind === 'teapot' ? radius * 0.55 : radius * 0.33;
  const topY = kind === 'teapot' ? height * 0.98 : height * 0.975;
  const pts = [new THREE.Vector2(topR * 0.96, topY), new THREE.Vector2(topR * 1.05, topY + height * 0.025), new THREE.Vector2(topR * 0.92, topY + height * 0.055), new THREE.Vector2(topR * 0.52, topY + height * 0.085), new THREE.Vector2(topR * 0.22, topY + height * 0.095), new THREE.Vector2(topR * 0.13, topY + height * 0.12), new THREE.Vector2(topR * 0.22, topY + height * 0.15), new THREE.Vector2(0, topY + height * 0.16)];
  const geo = new THREE.LatheGeometry(pts, 26);
  const lid = new THREE.Mesh(geo, material); lid.castShadow = true; group.add(lid);
  // ободок крышки
  const band = new THREE.Mesh(new THREE.TorusGeometry(topR * 1.02, Math.max(0.004, radius * 0.035), 6, 26), material);
  band.rotation.x = Math.PI / 2; band.position.y = topY + height * 0.022; group.add(band);
  return lid;
}

// -----------------------------------------------------------------------------
// Публичный конструктор сосуда
// -----------------------------------------------------------------------------
export function createVessel(lib, opts = {}) {
  const kind = PROFILES[opts.kind] ? opts.kind : 'jug';
  const def = PROFILES[kind];
  const seed = (opts.seed ?? 1) >>> 0;
  const rng = libRng(seed + 97);
  const height = opts.height ?? def.h * (0.93 + rng() * 0.14);
  const radius = opts.radius ?? def.r * (0.93 + rng() * 0.12);
  const segments = opts.segments ?? (opts.hero ? 44 : 28);
  const group = new THREE.Group();
  group.name = 'vessel:' + kind;
  let material;
  const finish = opts.finish || 'glaze';
  const baseColor = opts.color ?? DEFAULTS[kind] ?? '#2f7f78';
  if (finish === 'terracotta') material = lib.mats.terracotta;
  else if (finish === 'terracottaDark') material = lib.mats.terracottaDark;
  else if (finish === 'bisque' || finish === 'clay') material = lib.mats.clayRaw;
  else if (finish === 'fired') material = lib.mats.clayFired;
  else if (opts.pattern) {
    material = createPaintedGlaze(lib, {
      base: baseColor, accent: opts.accent ?? '#e8d8b7', accent2: opts.accent2 ?? '#b27b36',
      style: opts.pattern === true ? 'floral' : opts.pattern, seed: seed * 13 + 7,
    });
  } else material = baseGlaze(lib, baseColor, { roughness: opts.roughness ?? 0.27, clearcoat: opts.clearcoat ?? 0.72 });

  const { pts, outerFrac } = profilePoints(def, height, radius, segments);
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, material);
  body.castShadow = true; body.receiveShadow = true;
  group.add(body);

  // ручки
  const handleMat = opts.handleColor
    ? baseGlaze(lib, opts.handleColor)
    : (opts.pattern ? baseGlaze(lib, baseColor) : material);
  const handles = opts.handles ?? def.handles;
  const tubeR = Math.max(0.0085, radius * 0.095);
  if (handles === 'one' || handles === 'two') {
    if (kind === 'mug' || kind === 'tankard' || kind === 'cup') {
      const yb = height * 0.3, yt = height * 0.82;
      addHandle(group, handleMat, [[radius * 0.92, yt], [radius * 1.55, yt * 0.98], [radius * 1.72, (yt + yb) * 0.5], [radius * 1.4, yb * 0.86], [radius * 0.93, yb]], tubeR * 0.9);
    } else if (kind === 'teapot') {
      addHandle(group, handleMat, [[-radius * 0.86, height * 0.62], [-radius * 1.4, height * 0.57], [-radius * 1.66, height * 0.42], [-radius * 1.38, height * 0.26], [-radius * 0.95, height * 0.27]], tubeR);
    } else if (kind === 'ewer' || kind === 'jug') {
      addHandle(group, handleMat, [[radius * 0.56, height * 0.9], [radius * 1.15, height * 0.87], [radius * 1.4, height * 0.65], [radius * 1.2, height * 0.42], [radius * 0.83, height * 0.28]], tubeR);
    } else {
      addHandle(group, handleMat, [[radius * 0.5, height * 0.8], [radius * 1.25, height * 0.83], [radius * 1.42, height * 0.66], [radius * 1.15, height * 0.52], [radius * 0.9, height * 0.5]], tubeR);
    }
  }
  if (handles === 'two') {
    addHandle(group, handleMat, [[radius * 0.5, height * 0.82], [radius * 1.23, height * 0.84], [radius * 1.38, height * 0.66], [radius * 1.06, height * 0.54], [radius * 0.82, height * 0.55]], tubeR);
    addHandle(group, handleMat, [[-radius * 0.5, height * 0.82], [-radius * 1.23, height * 0.84], [-radius * 1.38, height * 0.66], [-radius * 1.06, height * 0.54], [-radius * 0.82, height * 0.55]], tubeR);
  }
  // носик чайника / кувшина
  if (def.spout) {
    if (kind === 'teapot') {
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(radius * 0.82, height * 0.4, 0), new THREE.Vector3(radius * 1.25, height * 0.48, 0),
        new THREE.Vector3(radius * 1.6, height * 0.66, 0), new THREE.Vector3(radius * 1.92, height * 0.8, 0),
      ]);
      const sp = new THREE.Mesh(new THREE.TubeGeometry(c, 16, tubeR * 0.95, 8, false), handleMat);
      sp.castShadow = true; group.add(sp);
      const tip = new THREE.Mesh(new THREE.TorusGeometry(tubeR * 0.95, tubeR * 0.35, 6, 12), handleMat);
      tip.position.set(radius * 1.92, height * 0.8, 0); tip.rotation.y = Math.PI / 2; tip.rotation.x = 0.5; group.add(tip);
    } else if (kind === 'ewer') {
      const lip = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.19, height * 0.16, 12, 1, true), material);
      lip.position.set(radius * 0.52, height * 0.965, 0); lip.rotation.z = -0.9; lip.rotation.x = 0.2; lip.castShadow = true; group.add(lip);
    }
  }
  if (opts.lid || def.lid) addLid(group, opts.lidMaterial || handleMat, def, height, radius, kind);
  group.userData = { kind, height, radius, outerFrac, material, baseColor };
  return group;
}

export function createPlate(lib, opts = {}) {
  const g = createVessel(lib, { ...opts, kind: 'plate', seed: opts.seed ?? 3 });
  return g;
}

export const VESSEL_KINDS = Object.keys(PROFILES);
export default createVessel;
