// miniPottering · wheel.js
// Гончарный круг «КРУГЪ № 3»: дубовая станина, гранитный маховик, ножной привод, таз,
// вращающаяся головка с лепящимся кувшином, табурет мастера, ведро и инструменты.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const UP = new THREE.Vector3(0, 1, 0);
const SPH = new THREE.SphereGeometry(1, 14, 10);

// Скруглённый параллелепипед: экструзия скруглённого прямоугольника с мягкой фаской.
function roundedBoxGeo(w, h, d, r = 0.012, bevel = 0.008) {
  const rr = Math.min(r, w * 0.46, d * 0.46);
  const b = Math.min(bevel, h * 0.35, rr * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + rr, -d / 2);
  s.lineTo(w / 2 - rr, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + rr);
  s.lineTo(w / 2, d / 2 - rr); s.quadraticCurveTo(w / 2, d / 2, w / 2 - rr, d / 2);
  s.lineTo(-w / 2 + rr, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - rr);
  s.lineTo(-w / 2, -d / 2 + rr); s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + rr, -d / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.002, h - b * 2), bevelEnabled: b > 0.0008, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2);
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z);
  return g;
}
const latheGeo = (pts, segs = 48, phiStart = 0) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), segs, phiStart, TAU);

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
  m.castShadow = o.cast === true; m.receiveShadow = o.recv !== false;
  if (o.name) m.name = o.name;
  parent.add(m);
  return m;
}
const addBox = (p, w, h, d, m, x, y, z, o = {}) => addMesh(p, roundedBoxGeo(w, h, d, o.r ?? 0.012, o.bevel ?? 0.008), m, x, y, z, o);
const addCyl = (p, rt, rb, h, m, x, y, z, o = {}) => addMesh(p, new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 14, 1, o.open === true), m, x, y, z, o);
function addBeam(parent, a, b, w, d, mat, o = {}) {
  const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = B.clone().sub(A); const len = dir.length();
  const m = new THREE.Mesh(roundedBoxGeo(w, len + (o.extra ?? 0.02), d, o.r ?? 0.012, o.bevel ?? 0.008), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  m.castShadow = o.cast === true; m.receiveShadow = o.recv !== false;
  parent.add(m);
  return m;
}
function addSph(parent, rx, ry, rz, mat, x, y, z, o = {}) {
  const m = addMesh(parent, o.geo || SPH, mat, x, y, z, o); m.scale.set(rx, ry, rz); return m;
}
const hash = (n) => { const x = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return x - Math.floor(x); };

// ---------------------------------------------------------------------------
// Профиль сосуда: комок → цилиндр → стройный кувшин. [доля высоты, радиус]
// ---------------------------------------------------------------------------
const POT_KEYS = [
  { h: 0.25, pts: [[0, 0], [0.0, 0.073], [0.05, 0.092], [0.14, 0.106], [0.28, 0.112], [0.44, 0.1125], [0.60, 0.102], [0.74, 0.084], [0.86, 0.061], [0.93, 0.042], [0.97, 0.025], [0.992, 0.010], [1, 0]] },
  { h: 0.335, pts: [[0, 0], [0, 0.082], [0.045, 0.097], [0.13, 0.099], [0.30, 0.096], [0.52, 0.092], [0.74, 0.088], [0.90, 0.086], [0.96, 0.091], [0.985, 0.096], [1, 0.100]] },
  { h: 0.42, pts: [[0, 0], [0, 0.086], [0.035, 0.099], [0.09, 0.101], [0.20, 0.113], [0.32, 0.120], [0.45, 0.122], [0.56, 0.114], [0.66, 0.096], [0.75, 0.072], [0.83, 0.056], [0.878, 0.052], [0.92, 0.058], [0.958, 0.075], [0.985, 0.089], [1, 0.098]] },
];
const POT_RINGS = [0.30, 0.42, 0.54, 0.66];

function evalKey(k, t) {
  const P = k.pts, n = P.length;
  if (t <= P[0][0]) return P[0][1];
  if (t >= P[n - 1][0]) return P[n - 1][1];
  let i = 0; while (i < n - 2 && t > P[i + 1][0]) i += 1;
  const p1 = P[i], p2 = P[i + 1], p0 = P[Math.max(0, i - 1)], p3 = P[Math.min(n - 1, i + 2)];
  const dt = p2[0] - p1[0], u = (t - p1[0]) / dt, u2 = u * u, u3 = u2 * u;
  const m1 = ((p2[1] - p0[1]) / Math.max(1e-5, p2[0] - p0[0])) * dt;
  const m2 = ((p3[1] - p1[1]) / Math.max(1e-5, p3[0] - p1[0])) * dt;
  return Math.max(0, (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2);
}
function potShape(t, p) {
  let a, b, s;
  if (p <= 0.5) { a = POT_KEYS[0]; b = POT_KEYS[1]; s = smooth(0, 1, p * 2); }
  else { a = POT_KEYS[1]; b = POT_KEYS[2]; s = smooth(0, 1, (p - 0.5) * 2); }
  return { h: lerp(a.h, b.h, s), r: lerp(evalKey(a, clamp(t, 0, 1)), evalKey(b, clamp(t, 0, 1)), s) };
}
// Собирает Lathe-геометрию сосуда и точки ручки для текущего прогресса лепки.
function buildPot(p) {
  const H = potShape(1, p).h, rAt = (t) => potShape(t, p).r;
  const ringW = smooth(0.25, 0.92, p);
  const outer = [];
  for (let i = 0; i < 72; i += 1) {
    const t = i / 71; let r = rAt(t);
    if (i > 3 && i < 68 && ringW > 0.001) {
      let g = 0; for (const c of POT_RINGS) { const d = (t - c) / 0.020; g += Math.exp(-d * d); }
      r *= 1 - 0.036 * ringW * Math.min(1.15, g);
    }
    outer.push([Math.max(0, r), t * H]);
  }
  const rTop = outer[outer.length - 1][0], lip = smooth(0.10, 0.5, p);
  const pts = outer.slice();
  pts.push([Math.max(0, rTop - 0.002 * lip), H], [Math.max(0, rTop - 0.007 * lip), H + 0.0014 * lip], [Math.max(0, rTop - 0.012 * lip), H - 0.002 * lip]);
  for (const t of [0.982, 0.958, 0.925, 0.885, 0.835, 0.775, 0.70, 0.62, 0.54, 0.46, 0.38, 0.30, 0.22, 0.15, 0.10, 0.072]) {
    const wall = lip * (0.011 + 0.008 * (1 - t)) + (1 - lip) * 0.0038;
    pts.push([Math.max(0, rAt(t) - wall), t * H]);
  }
  pts.push([0, 0.052 * H]);
  const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 48, Math.PI, TAU);
  // Комок слегка «мят»: низкочастотная угловая деформация, затухающая к середине лепки.
  const wob = 0.16 * (1 - smooth(0.06, 0.62, p));
  if (wob > 0.002) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x);
      const f = 1 + wob * (0.64 * Math.sin(3 * a + 0.5) + 0.36 * Math.sin(5 * a + 1.8));
      pos.setX(i, x * f); pos.setZ(i, z * f);
      const ty = pos.getY(i) / H;
      pos.setY(i, pos.getY(i) * (1 + 0.06 * ty * (1 - smooth(0.78, 1, ty)) * Math.sin(2 * a + 0.9)));
    }
    geo.computeVertexNormals();
  }
  const hx = [rAt(0.93) * 0.94, rAt(0.93) + 0.028, 0.112, 0.118, 0.106, Math.max(0.02, rAt(0.615) - 0.008)];
  const hy = [0.932 * H, 0.960 * H, 0.870 * H, 0.745 * H, 0.665 * H, 0.615 * H];
  return { geo, hpts: hx.map((x, i) => [x, hy[i]]), H, rTop };
}

// ---------------------------------------------------------------------------
// Процедурные canvas-текстуры станции (без сети, детерминированно)
// ---------------------------------------------------------------------------
function makeClaySkin(rng) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, 512);
  base.addColorStop(0, '#26150f'); base.addColorStop(0.225, '#341c14'); base.addColorStop(0.27, '#583526');
  base.addColorStop(0.36, '#693d2a'); base.addColorStop(0.48, '#72422e'); base.addColorStop(0.62, '#74442f'); base.addColorStop(0.78, '#683c29'); base.addColorStop(0.92, '#563224'); base.addColorStop(1, '#45271b');
  g.fillStyle = base; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 90; i += 1) {
    g.strokeStyle = 'rgba(' + (rng() > 0.5 ? '186,132,98' : '34,19,12') + ',' + (0.05 + rng() * 0.11).toFixed(3) + ')';
    g.lineWidth = 0.8 + rng() * 2.6; const x = rng() * 256;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (rng() - 0.5) * 16, 170, x + (rng() - 0.5) * 16, 340, x + (rng() - 0.5) * 8, 512); g.stroke();
  }
  for (const y of [232, 300, 360, 410]) {
    g.strokeStyle = 'rgba(40,22,14,.24)'; g.lineWidth = 4; g.beginPath();
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x * 0.09 + y) * 2.4); g.stroke();
    g.strokeStyle = 'rgba(212,158,120,.15)'; g.lineWidth = 2.2; g.beginPath();
    for (let x = 0; x <= 256; x += 8) g.lineTo(x, y - 6 + Math.sin(x * 0.09 + y) * 2.4); g.stroke();
  }
  const sh = g.createLinearGradient(0, 138, 0, 250);
  sh.addColorStop(0, 'rgba(214,162,122,.24)'); sh.addColorStop(0.55, 'rgba(214,162,122,.08)'); sh.addColorStop(1, 'rgba(214,162,122,0)');
  g.fillStyle = sh; g.fillRect(0, 138, 256, 112);
  for (let i = 0; i < 420; i += 1) {
    g.fillStyle = rng() > 0.45 ? 'rgba(224,186,150,' + (0.05 + rng() * 0.2).toFixed(3) + ')' : 'rgba(32,19,13,' + (0.08 + rng() * 0.24).toFixed(3) + ')';
    g.beginPath(); g.arc(rng() * 256, rng() * 512, 0.5 + rng() * 1.9, 0, TAU); g.fill();
  }
  for (let i = 0; i < 7; i += 1) {
    const x = 20 + rng() * 216, y0 = 150 + rng() * 60, len = 40 + rng() * 90;
    const gr = g.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, 'rgba(244,210,176,.34)'); gr.addColorStop(1, 'rgba(244,210,176,0)');
    g.fillStyle = gr; g.fillRect(x, y0, 2 + rng() * 3, len);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function makeWaterTex(rng) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#191812'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i += 1) {
    const x = 60 + rng() * 140, y = 60 + rng() * 140, r = 20 + rng() * 58;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(156,108,74,' + (0.2 + rng() * 0.27).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(156,108,74,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  for (let i = 0; i < 6; i += 1) {
    g.strokeStyle = 'rgba(228,204,170,' + (0.08 + rng() * 0.13).toFixed(3) + ')'; g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(128 + (rng() - 0.5) * 60, 128 + (rng() - 0.5) * 60, 30 + rng() * 70, 15 + rng() * 38, rng() * 3, 0, TAU); g.stroke();
  }
  for (let i = 0; i < 70; i += 1) { g.fillStyle = 'rgba(236,218,188,' + (0.1 + rng() * 0.3).toFixed(3) + ')'; g.beginPath(); g.arc(rng() * 256, rng() * 256, 0.5 + rng() * 1.4, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
function makeStaves(rng) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const n = 14, cols = ['#6a4a2f', '#775436', '#5e4029', '#71503a', '#80603f', '#654528'];
  for (let i = 0; i < n; i += 1) {
    const x = i * 512 / n, sw = 512 / n;
    g.fillStyle = cols[Math.floor(rng() * cols.length)]; g.fillRect(x, 0, sw, 256);
    g.fillStyle = 'rgba(20,13,8,.88)'; g.fillRect(x, 0, 3, 256);
    g.fillStyle = 'rgba(230,196,150,.15)'; g.fillRect(x + 3, 0, 2, 256);
    for (let k = 0; k < 9; k += 1) {
      g.strokeStyle = 'rgba(' + (rng() > 0.5 ? '40,26,15' : '170,130,86') + ',' + (0.12 + rng() * 0.24).toFixed(3) + ')';
      g.lineWidth = 0.8 + rng() * 1.6; const yy = rng() * 256;
      g.beginPath(); g.moveTo(x + 4, yy); g.lineTo(x + sw - 2, yy + (rng() - 0.5) * 14); g.stroke();
    }
  }
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(10,8,6,.42)'); gr.addColorStop(0.16, 'rgba(10,8,6,0)'); gr.addColorStop(0.72, 'rgba(14,10,7,0)'); gr.addColorStop(1, 'rgba(12,9,7,.55)');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function makeSponge(rng) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#b08d55'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 300; i += 1) {
    g.fillStyle = 'rgba(' + (rng() > 0.5 ? '72,50,25' : '216,182,122') + ',' + (0.25 + rng() * 0.45).toFixed(3) + ')';
    g.beginPath(); g.ellipse(rng() * 128, rng() * 128, 1 + rng() * 3.6, 1 + rng() * 2.6, rng() * 3, 0, TAU); g.fill();
  }
  for (let i = 0; i < 14; i += 1) { g.fillStyle = 'rgba(48,32,17,.55)'; g.beginPath(); g.ellipse(rng() * 128, rng() * 128, 2 + rng() * 2.6, 1.5 + rng() * 2.2, rng() * 3, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
function makeAOTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 3, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(0.45, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
}
function ribGeo(len, wid, thick) {
  const s = new THREE.Shape();
  s.moveTo(-wid * 0.5, -len * 0.34);
  s.bezierCurveTo(-wid * 0.92, -len * 0.12, -wid * 0.62, len * 0.24, -wid * 0.12, len * 0.5);
  s.quadraticCurveTo(0, len * 0.56, wid * 0.12, len * 0.5);
  s.bezierCurveTo(wid * 0.62, len * 0.24, wid * 0.92, -len * 0.12, wid * 0.5, -len * 0.34);
  s.quadraticCurveTo(0, -len * 0.40, -wid * 0.5, -len * 0.34);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: thick * 0.35, bevelThickness: thick * 0.35, bevelSegments: 2, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z);
  return g;
}

// ===========================================================================
// Станция
// ===========================================================================
export function createWheelStation(ctx) {
  const lib = ctx.lib, M0 = lib.mats, state = ctx.state;
  if (typeof state.wheelRunning !== 'boolean') state.wheelRunning = false;
  if (typeof state.wheelProgress !== 'number') state.wheelProgress = 0;
  if (typeof state.wheelComplete !== 'boolean') state.wheelComplete = false;
  if (typeof state.potsMade !== 'number') state.potsMade = 0;
  const rng = lib.rng(189603);

  // --- материалы (переиспользуем библиотеку; свои — только там, где нужен характер)
  const oakD = M0.woodDark, oak = M0.woodMid, oakL = M0.woodLight;
  const iron = M0.iron, ironD = M0.ironDark, brass = M0.brass, brassD = M0.brassDark, copper = M0.copper, terracotta = M0.terracotta;
  const clayWet = M0.clayWet, clayRaw = M0.clayRaw;
  const oakWarm = oak.clone(); oakWarm.color.setHex(0xae8d6b); oakWarm.roughness = 0.72;
  const ribMat = oakL.clone(); ribMat.color.setHex(0xcfb48c);
  const granite = new THREE.MeshStandardMaterial({ map: lib.textures.stoneDark, color: 0xdcd8d0, roughness: 0.68, metalness: 0.03, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.03, envMapIntensity: 0.65 });
  const zinc = new THREE.MeshStandardMaterial({ color: 0x5f645c, roughness: 0.42, metalness: 0.78, envMapIntensity: 1.0 });
  const zincHi = new THREE.MeshStandardMaterial({ color: 0xa39a88, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.3 });
  const slip = new THREE.MeshPhysicalMaterial({ color: 0x4f3125, roughness: 0.2, metalness: 0.0, clearcoat: 0.85, clearcoatRoughness: 0.16, envMapIntensity: 0.8 });
  const clayFloor = new THREE.MeshStandardMaterial({ color: 0x4a3226, roughness: 0.62, metalness: 0.0, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.012, envMapIntensity: 0.3 });
  const lumpMat = new THREE.MeshPhysicalMaterial({ color: 0x5c3e2e, roughness: 0.6, clearcoat: 0.16, clearcoatRoughness: 0.55, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.022, envMapIntensity: 0.45 });
  const crackMat = new THREE.MeshStandardMaterial({ color: 0x1a110b, roughness: 0.95 });
  const clayTex = makeClaySkin(rng), waterTex = makeWaterTex(rng), staveTex = makeStaves(rng), spongeTex = makeSponge(rng), aoTex = makeAOTex();
  const potMat = new THREE.MeshPhysicalMaterial({ map: clayTex, color: 0xffffff, roughness: 0.38, metalness: 0.0, clearcoat: 0.48, clearcoatRoughness: 0.26, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.012, envMapIntensity: 0.75, side: THREE.DoubleSide });
  const headClay = new THREE.MeshPhysicalMaterial({ color: 0x89654d, roughness: 0.42, metalness: 0.05, clearcoat: 0.45, clearcoatRoughness: 0.3, envMapIntensity: 0.75, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.012 });
  const waterMat = new THREE.MeshPhysicalMaterial({ map: waterTex, color: 0xffffff, roughness: 0.07, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.5 });
  const spongeMat = new THREE.MeshStandardMaterial({ map: spongeTex, bumpMap: spongeTex, bumpScale: 0.02, roughness: 1.0, color: 0xffffff });
  const staveMat = new THREE.MeshStandardMaterial({ map: staveTex, roughness: 0.68, metalness: 0.02, bumpMap: lib.textures.bumpWood, bumpScale: 0.03 });
  const ragMat = M0.canvas.clone(); ragMat.color.setHex(0x8ea0b8); ragMat.roughness = 0.97;
  const dropMat = new THREE.MeshPhysicalMaterial({ color: 0x8a5f48, roughness: 0.2, clearcoat: 0.85, clearcoatRoughness: 0.1, transparent: true, opacity: 0.9, depthWrite: false, envMapIntensity: 0.9 });

  const station = new THREE.Group(); station.name = 'wheel-station'; station.position.set(-3.35, 0, 0.35); ctx.scene.add(station);
  const hit = [];

  // --- мягкие контактные тени под станцией и табуретом
  const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.62, depthWrite: false, color: 0x000000 });
  const ao1 = addMesh(station, new THREE.PlaneGeometry(2.7, 2.3), aoMat, 0.02, 0.006, 0.16, { rx: -Math.PI / 2, recv: false });
  ao1.renderOrder = 1;
  const ao2 = addMesh(station, new THREE.PlaneGeometry(1.0, 0.9), aoMat, -1.20, 0.0065, 0.45, { rx: -Math.PI / 2, recv: false }); ao2.renderOrder = 1;

  // =========================================================================
  // 1. Дубовая станина
  // =========================================================================
  const legs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  legs.forEach(([sx, sz]) => {
    const a = [sx * 0.665, 0.012, sz * 0.458], b = [sx * 0.598, 0.806, sz * 0.388];
    addBeam(station, a, b, 0.10, 0.10, oakD, { cast: true, r: 0.016, bevel: 0.012 });
    addBox(station, 0.124, 0.028, 0.124, ironD, sx * 0.665, 0.016, sz * 0.458, { r: 0.014, bevel: 0.006, recv: false });
    if (sz > 0) {
      for (const y of [0.25, 0.69]) {
        const k = (y - 0.012) / 0.794, lx = sx * (0.665 - 0.067 * k), lz = 0.458 - 0.07 * k;
        addMesh(station, new THREE.CylinderGeometry(0.013, 0.013, 0.014, 8), iron, lx, y, lz + 0.052, { rx: Math.PI / 2, recv: false });
      }
    }
  });
  // нижние и верхние обвязки
  addBox(station, 0.072, 0.062, 0.84, oakD, 0.66, 0.108, 0.03, { r: 0.014 });
  addBox(station, 0.072, 0.062, 0.84, oakD, -0.66, 0.108, 0.03, { r: 0.014 });
  addBox(station, 1.27, 0.06, 0.07, oakD, 0, 0.105, -0.438, { r: 0.014 });
  addBox(station, 1.26, 0.056, 0.065, oakD, 0, 0.096, 0.452, { r: 0.014 });
  hit.push(addBox(station, 1.24, 0.125, 0.058, oakD, 0, 0.748, 0.492, { r: 0.014, cast: true }));
  addBox(station, 1.27, 0.022, 0.070, oakD, 0, 0.680, 0.494, { r: 0.012 });
  addBox(station, 1.24, 0.075, 0.052, oakD, 0, 0.776, -0.398, { r: 0.014 });
  // латунная табличка «КРУГЪ № 3»: вынесена вперёд, чтобы свет читал гравировку
  const brassPlate = new THREE.MeshStandardMaterial({ color: 0xc9a25d, roughness: 0.4, metalness: 0.38, envMapIntensity: 0.85, emissive: 0x2c1f0d, emissiveIntensity: 0.6, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.012 });
  const plateTex = lib.labelTexture(['КРУГЪ № 3'], { width: 512, height: 164, bg: 'transparent', fg: '#180f07', font: 'Georgia, "Times New Roman", serif', weight: 700, fontSize: 82, letterSpacing: 3, padding: 16, cornerTicks: true, borderColor: 'rgba(28,18,9,.8)' });
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, transparent: true, alphaTest: 0.03, roughness: 0.82, metalness: 0.0, depthWrite: false });
  addBox(station, 0.372, 0.122, 0.022, brassPlate, 0.22, 0.748, 0.530, { r: 0.016, bevel: 0.005, recv: false });
  const plateText = addMesh(station, new THREE.PlaneGeometry(0.342, 0.1096), plateMat, 0.22, 0.748, 0.5498, { recv: false }); plateText.renderOrder = 3;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) addSph(station, 0.0065, 0.0065, 0.005, brass, 0.22 + sx * 0.170, 0.748 + sy * 0.050, 0.5502, { recv: false });
  addBox(station, 0.052, 0.075, 0.84, oakD, 0.602, 0.776, 0.035, { r: 0.014 });
  addBox(station, 0.052, 0.075, 0.84, oakD, -0.602, 0.776, 0.035, { r: 0.014 });
  // боковые раскосы (снаружи, хорошо читаются справа)
  for (const sx of [-1, 1]) {
    addBeam(station, [sx * 0.682, 0.17, 0.405], [sx * 0.634, 0.735, -0.365], 0.04, 0.06, oakD, { r: 0.011, bevel: 0.007 });
  }
  // задний крест
  addBeam(station, [-0.61, 0.17, -0.452], [0.61, 0.735, -0.425], 0.05, 0.036, oakD, { r: 0.01, bevel: 0.006 });
  addBeam(station, [0.61, 0.17, -0.452], [-0.61, 0.735, -0.425], 0.05, 0.036, oakD, { r: 0.01, bevel: 0.006 });
  // средняя поперечина + железный кронштейн подшипника
  addBox(station, 1.26, 0.085, 0.078, oakD, 0, 0.56, 0.405, { cast: true, r: 0.016 });
  addBox(station, 0.075, 0.05, 0.38, ironD, 0, 0.553, 0.215, { r: 0.012, bevel: 0.008 });
  addCyl(station, 0.062, 0.062, 0.09, iron, 0, 0.56, 0.0, { seg: 18 });
  addMesh(station, new THREE.TorusGeometry(0.062, 0.011, 7, 20), iron, 0, 0.603, 0.0, { rx: Math.PI / 2 });
  for (const sx of [-1, 1]) addCyl(station, 0.012, 0.012, 0.018, brass, sx * 0.024, 0.584, 0.33, { seg: 8, recv: false });
  // нижняя опора вала
  addCyl(station, 0.082, 0.09, 0.03, ironD, 0, 0.015, 0, { seg: 22 });
  addCyl(station, 0.048, 0.07, 0.075, iron, 0, 0.065, 0, { seg: 18 });
  addMesh(station, new THREE.TorusGeometry(0.05, 0.009, 6, 18), brassD, 0, 0.1, 0, { rx: Math.PI / 2 });

  // =========================================================================
  // 2. Маховик (вращается медленнее головки)
  // =========================================================================
  const fly = new THREE.Group(); fly.name = 'flywheel'; fly.userData.dyn = true; station.add(fly);
  const stoneGeo = latheGeo([[0, -0.064], [0.50, -0.064], [0.552, -0.062], [0.578, -0.046], [0.592, -0.022], [0.592, 0.022], [0.578, 0.046], [0.552, 0.062], [0.50, 0.064], [0, 0.064]], 64);
  const stone = addMesh(fly, stoneGeo, granite, 0, 0.225, 0, { cast: true, name: 'flywheel-stone' }); hit.push(stone);
  hit.push(addCyl(fly, 0.597, 0.597, 0.05, ironD, 0, 0.225, 0, { seg: 64, open: true, recv: false }));
  for (const y of [0.196, 0.254]) addMesh(fly, new THREE.TorusGeometry(0.594, 0.0085, 6, 56), iron, 0, y, 0, { rx: Math.PI / 2, recv: false });
  for (let i = 0; i < 12; i += 1) {
    const a = i / 12 * TAU + 0.2;
    addSph(fly, 0.0105, 0.0105, 0.0105, iron, Math.sin(a) * 0.598, 0.225, Math.cos(a) * 0.598, { geo: SPH, recv: false });
  }
  // стяжная железная полоса по диаметру + болты
  addBox(fly, 0.99, 0.018, 0.064, ironD, 0, 0.297, 0, { r: 0.03, bevel: 0.006 });
  for (const sx of [-1, 1]) for (const x of [0.17, 0.26, 0.35, 0.44]) addCyl(fly, 0.012, 0.012, 0.014, iron, sx * x, 0.309, 0, { seg: 8, recv: false });
  addBox(fly, 0.064, 0.018, 0.56, ironD, 0, 0.297, 0.30, { r: 0.03, bevel: 0.006, cast: false });
  for (const z of [0.24, 0.34, 0.44, 0.53]) addCyl(fly, 0.012, 0.012, 0.014, iron, 0, 0.309, z, { seg: 8, recv: false });
  // ступица и латунная гайка
  addCyl(fly, 0.128, 0.142, 0.032, ironD, 0, 0.306, 0, { seg: 28 });
  addMesh(fly, new THREE.TorusGeometry(0.126, 0.012, 7, 28), iron, 0, 0.322, 0, { rx: Math.PI / 2 });
  addCyl(fly, 0.052, 0.064, 0.036, brass, 0, 0.344, 0, { seg: 18 });
  addSph(fly, 0.034, 0.022, 0.034, brass, 0, 0.365, 0, {});
  // кривошип: плечо + палец на верхней плоскости маховика
  addBox(fly, 0.038, 0.016, 0.125, iron, 0, 0.310, 0.058, { r: 0.016, bevel: 0.005, recv: false });
  addCyl(fly, 0.017, 0.017, 0.062, brassD, 0, 0.345, 0.085, { seg: 10 });
  addSph(fly, 0.021, 0.012, 0.021, brass, 0, 0.377, 0.085, { recv: false });
  addCyl(fly, 0.03, 0.036, 0.02, ironD, 0, 0.336, 0.085, { seg: 10, recv: false });

  // =========================================================================
  // 3. Столешница, таз-брызговик и подмазанные глиной кромки
  // =========================================================================
  const tableTop = addBox(station, 1.34, 0.06, 0.99, oakWarm, 0, 0.835, 0.035, { r: 0.05, bevel: 0.014, cast: true, name: 'wheel-table' }); hit.push(tableTop);
  addBox(station, 1.40, 0.026, 1.05, oakD, 0, 0.793, 0.035, { r: 0.055, bevel: 0.01 });
  addBox(station, 1.26, 0.012, 0.028, oakD, 0, 0.868, 0.503, { r: 0.01, bevel: 0.004, recv: false });
  const basin = new THREE.Group(); basin.position.set(0, 0.865, 0); station.add(basin);
  addCyl(basin, 0.457, 0.468, 0.024, zinc, 0, 0.012, 0, { seg: 56 });
  const basinWall = addMesh(basin, latheGeo([[0.43, 0], [0.468, 0], [0.482, 0.012], [0.491, 0.04], [0.495, 0.062], [0.492, 0.077], [0.484, 0.089], [0.47, 0.094], [0.456, 0.091], [0.444, 0.079], [0.437, 0.045], [0.432, 0.012], [0.43, 0]], 56), zinc, 0, 0, 0, { cast: true, name: 'wheel-basin' }); hit.push(basinWall);
  addMesh(basin, new THREE.TorusGeometry(0.485, 0.0075, 7, 64), zincHi, 0, 0.0905, 0, { rx: Math.PI / 2, recv: false });
  addMesh(basin, new THREE.TorusGeometry(0.196, 0.018, 7, 40), zinc, 0, 0.028, 0, { rx: Math.PI / 2 });
  addMesh(basin, new THREE.TorusGeometry(0.409, 0.009, 6, 56), zinc, 0, 0.027, 0, { rx: Math.PI / 2, recv: false });
  const splatGeo = new THREE.CircleGeometry(1, 16);
  for (let i = 0; i < 6; i += 1) {
    const a = 0.5 + i * 1.07 + rng() * 0.3, rad = 0.245 + rng() * 0.16, sx = 0.018 + rng() * 0.036;
    const s = addMesh(basin, splatGeo, i === 3 ? clayRaw : slip, Math.cos(a) * rad, 0.0252 + i * 0.0002, Math.sin(a) * rad, { rx: -Math.PI / 2, ry: rng() * 3, recv: false });
    s.scale.set(sx * (1 + rng() * 1.1), sx * (0.5 + rng() * 0.4), 1);
  }
  for (const [a, r, sy] of [[0.6, 0.024, 0.011], [2.8, 0.018, 0.009], [4.4, 0.028, 0.012], [5.4, 0.016, 0.008]]) addSph(basin, r * 1.4, sy, r, slip, Math.cos(a) * 0.486, 0.094, Math.sin(a) * 0.486, { recv: false });
  for (const [a, y, h] of [[1.1, 0.05, 0.032], [2.2, 0.035, 0.024], [5.2, 0.06, 0.036]]) addSph(basin, 0.009, h, 0.014, slip, Math.cos(a) * 0.497, y, Math.sin(a) * 0.497, { recv: false });
  // забытые на столе губка и комок
  addSph(station, 0.058, 0.03, 0.046, spongeMat, 0.545, 0.879, 0.395, { ry: 0.5, cast: false });
  addSph(station, 0.052, 0.03, 0.04, lumpMat, -0.55, 0.883, 0.37, { ry: 0.4, rx: 0.15 });
  for (const [x, z, rx, rz] of [[-0.46, 0.22, 0.065, 0.035], [0.40, 0.27, 0.045, 0.05], [0.55, 0.10, 0.03, 0.024]]) {
    const s = addMesh(station, splatGeo, slip, x, 0.8668, z, { rx: -Math.PI / 2, ry: rng() * 3, recv: false }); s.scale.set(rx, rz, 1);
  }

  // =========================================================================
  // 4. Шпиндель, головка и вращающийся кувшин
  // =========================================================================
  const fast = new THREE.Group(); fast.name = 'head-spin'; fast.userData.dyn = true; station.add(fast);
  addCyl(fast, 0.028, 0.031, 0.86, iron, 0, 0.48, 0, { seg: 16, recv: false });
  addCyl(fast, 0.037, 0.037, 0.05, brassD, 0, 0.64, 0, { seg: 16, recv: false });
  addCyl(fast, 0.05, 0.066, 0.045, ironD, 0, 0.783, 0, { seg: 18, recv: false });
  const headMetal = addCyl(fast, 0.170, 0.166, 0.036, ironD, 0, 0.915, 0, { seg: 48 }); hit.push(headMetal);
  addMesh(fast, new THREE.TorusGeometry(0.171, 0.006, 6, 48), zincHi, 0, 0.930, 0, { rx: Math.PI / 2, recv: false });
  const headTop = addMesh(fast, latheGeo([[0, 0.014], [0.03, 0.0145], [0.062, 0.0145], [0.065, 0.0095], [0.071, 0.0095], [0.074, 0.0145], [0.094, 0.0145], [0.097, 0.0095], [0.103, 0.0095], [0.106, 0.0145], [0.124, 0.0145], [0.127, 0.0095], [0.133, 0.0095], [0.136, 0.0145], [0.152, 0.0145], [0.158, 0.0135], [0.166, 0.0095], [0.170, 0.004], [0.168, 0], [0.10, 0], [0, 0]], 48), headClay, 0, 0.931, 0); hit.push(headTop);
  for (let i = 0; i < 4; i += 1) { const a = i / 4 * TAU + 0.6; addCyl(fast, 0.011, 0.011, 0.008, brassD, Math.sin(a) * 0.156, 0.939, Math.cos(a) * 0.156, { seg: 8, recv: false }); }

  const POT_Y = 0.946;
  const potRig = new THREE.Group(); potRig.userData.live = true; potRig.position.y = POT_Y; fast.add(potRig);
  const potBody = addMesh(potRig, new THREE.BufferGeometry(), potMat, 0, 0, 0, { cast: true, name: 'pot-body' }); hit.push(potBody);
  const handleG = new THREE.Group(); potRig.add(handleG);
  const handleMesh = addMesh(handleG, new THREE.BufferGeometry(), potMat, 0, 0, 0, { cast: true, recv: false }); hit.push(handleMesh);
  const hk0 = addSph(handleG, 1, 1, 1, potMat, 0, 0, 0, { recv: false });
  const hk1 = addSph(handleG, 1, 1, 1, potMat, 0, 0, 0, { recv: false });
  let potBuilt = -1;
  function refreshPot(p) {
    p = clamp(p, 0, 1);
    if (potBuilt >= 0 && Math.abs(p - potBuilt) < 0.0035) return;
    const built = buildPot(p);
    potBody.geometry.dispose(); potBody.geometry = built.geo;
    const curve = new THREE.CatmullRomCurve3(built.hpts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
    handleMesh.geometry.dispose(); handleMesh.geometry = new THREE.TubeGeometry(curve, 26, 0.0098, 8, false);
    hk0.position.set(built.hpts[0][0], built.hpts[0][1], 0); hk0.scale.set(0.016, 0.014, 0.012);
    hk1.position.set(built.hpts[5][0], built.hpts[5][1], 0); hk1.scale.set(0.019, 0.016, 0.014);
    const hs = smooth(0.30, 0.80, p);
    handleG.scale.setScalar(Math.max(0.001, hs)); handleG.visible = hs > 0.03;
    potBuilt = p;
  }
  refreshPot(0);

  // =========================================================================
  // 5. Педаль, кривошип и шатун
  // =========================================================================
  const PIV = new THREE.Vector3(-0.20, 0.105, 1.07);
  addBox(station, 0.30, 0.07, 0.08, oakD, PIV.x, 0.04, PIV.z, { r: 0.014 });
  addCyl(station, 0.014, 0.014, 0.30, iron, PIV.x, PIV.y, PIV.z, { rz: Math.PI / 2, seg: 10, recv: false });
  for (const sx of [-1, 1]) addBox(station, 0.03, 0.08, 0.10, ironD, PIV.x + sx * 0.085, 0.088, PIV.z, { r: 0.008, bevel: 0.005, recv: false });
  const pedal = new THREE.Group(); pedal.userData.dyn = true; pedal.position.copy(PIV); station.add(pedal);
  hit.push(addBox(pedal, 0.195, 0.034, 0.60, oakWarm, 0, 0, -0.30, { r: 0.03, bevel: 0.01, cast: true }));
  for (const sx of [-1, 1]) addBox(pedal, 0.028, 0.008, 0.52, ironD, sx * 0.066, 0.021, -0.30, { r: 0.01, bevel: 0.003, recv: false });
  addBox(pedal, 0.16, 0.008, 0.16, iron, 0, 0.0205, -0.09, { r: 0.014, bevel: 0.003, recv: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addCyl(pedal, 0.008, 0.008, 0.008, brass, sx * 0.058, 0.027, -0.09 + sz * 0.058, { seg: 7, recv: false });
  addBox(pedal, 0.030, 0.20, 0.02, ironD, 0, 0.125, -0.55, { r: 0.008, bevel: 0.004, recv: false });
  addMesh(pedal, new THREE.TorusGeometry(0.019, 0.007, 6, 16), iron, 0, 0.228, -0.55, { recv: false });
  const rod = addMesh(station, new THREE.CylinderGeometry(0.0125, 0.0125, 1, 8), oakWarm, 0, 0, 0, { recv: false }); rod.userData.dyn = true;
  // =========================================================================
  // 6. Табурет мастера с тряпицей
  // =========================================================================
  const stool = new THREE.Group(); stool.position.set(-1.20, 0, 0.45); stool.rotation.y = 0.42; station.add(stool);
  const seat = addMesh(stool, latheGeo([[0, 0], [0.215, 0], [0.252, 0.008], [0.268, 0.026], [0.268, 0.046], [0.255, 0.064], [0.224, 0.074], [0.12, 0.070], [0, 0.066]], 44), oakWarm, 0, 0.50, 0, { cast: true, name: 'stool-seat' }); hit.push(seat);
  addBox(stool, 0.36, 0.0025, 0.008, crackMat, -0.015, 0.5718, 0.02, { ry: 0.08, recv: false });
  addMesh(stool, new THREE.TorusGeometry(0.252, 0.011, 6, 44), oakD, 0, 0.508, 0, { rx: Math.PI / 2, recv: false });
  const legGeo = latheGeo([[0.044, 0], [0.054, 0.024], [0.043, 0.10], [0.036, 0.22], [0.041, 0.34], [0.05, 0.43], [0.042, 0.465], [0.048, 0.50]], 14);
  const stoolLegPts = [];
  for (let i = 0; i < 3; i += 1) {
    const a = 0.30 + i * TAU / 3;
    const lg = new THREE.Group(); lg.rotation.y = a; stool.add(lg);
    const leg = addMesh(lg, legGeo, oakD, 0.19, 0.248, 0, { rz: 0.18, cast: true }); hit.push(leg);
    stoolLegPts.push([Math.cos(a) * 0.222, 0.155, -Math.sin(a) * 0.222]);
  }
  for (let i = 0; i < 3; i += 1) addBeam(stool, stoolLegPts[i], stoolLegPts[(i + 1) % 3], 0.034, 0.03, oakD, { r: 0.011, bevel: 0.006 });
  const rag = new THREE.Group(); rag.position.set(0.10, 0.574, 0.035); rag.rotation.y = 0.2; stool.add(rag);
  addBox(rag, 0.195, 0.034, 0.15, ragMat, 0, 0.017, 0, { r: 0.05, bevel: 0.012 });
  addBox(rag, 0.17, 0.028, 0.12, ragMat, -0.01, 0.047, 0.008, { ry: 0.3, r: 0.045, bevel: 0.011 });
  addBox(rag, 0.024, 0.15, 0.11, ragMat, 0.165, -0.075, 0.02, { rz: 0.38, r: 0.012, bevel: 0.007 });
  addBox(rag, 0.024, 0.12, 0.08, ragMat, -0.155, -0.06, -0.02, { rz: -0.3, r: 0.012, bevel: 0.007 });

  // =========================================================================
  // 7. Ведро с водой и шликером на низкой подставке
  // =========================================================================
  const bucket = new THREE.Group(); bucket.position.set(0.98, 0, 0.57); station.add(bucket);
  const standTop = addBox(bucket, 0.46, 0.034, 0.42, oak, 0, 0.145, 0, { r: 0.035, bevel: 0.01 }); hit.push(standTop);
  addBox(bucket, 0.50, 0.026, 0.46, oakD, 0, 0.122, 0, { r: 0.035, bevel: 0.008 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBeam(bucket, [sx * 0.17, 0.006, sz * 0.15], [sx * 0.195, 0.125, sz * 0.17], 0.052, 0.052, oakD, { r: 0.012, bevel: 0.006 });
  for (const sz of [-1, 1]) addBox(bucket, 0.33, 0.028, 0.035, oakD, 0, 0.07, sz * 0.166, { r: 0.01 });
  const bG = new THREE.Group(); bG.position.y = 0.162; bucket.add(bG);
  const bucketBody = addMesh(bG, latheGeo([[0, 0], [0.135, 0], [0.148, 0.008], [0.163, 0.1], [0.182, 0.22], [0.192, 0.295], [0.195, 0.305], [0.184, 0.303], [0.176, 0.29], [0.168, 0.22], [0.15, 0.1], [0.131, 0.02], [0, 0.018]], 40), staveMat, 0, 0, 0, { cast: true, name: 'bucket-body' }); hit.push(bucketBody);
  for (const [y, r, h] of [[0.07, 0.161, 0.03], [0.235, 0.187, 0.03]]) addCyl(bG, r + 0.004, r + 0.002, h, iron, 0, y, 0, { seg: 36, open: true, recv: false });
  for (let i = 0; i < 8; i += 1) { const a = i / 8 * TAU + 0.3; addSph(bG, 0.008, 0.008, 0.008, iron, Math.sin(a) * 0.19, 0.235, Math.cos(a) * 0.19, { recv: false }); }
  addMesh(bG, new THREE.TorusGeometry(0.194, 0.0075, 6, 40), iron, 0, 0.305, 0, { rx: Math.PI / 2, recv: false });
  addMesh(bG, new THREE.CircleGeometry(0.173, 40), waterMat, 0, 0.269, 0, { rx: -Math.PI / 2, ry: 0.6, recv: false });
  const bHandle = new THREE.Group(); bHandle.position.set(0, 0.305, 0); bHandle.rotation.set(-0.32, 0.85, 0, 'YXZ'); bG.add(bHandle);
  addMesh(bHandle, new THREE.TorusGeometry(0.20, 0.0085, 7, 32, Math.PI), iron, 0, 0, 0, { recv: false });
  for (const sx of [-1, 1]) addSph(bHandle, 0.022, 0.018, 0.016, ironD, sx * 0.2, 0, 0, { recv: false });
  addSph(bG, 0.062, 0.032, 0.046, spongeMat, -0.125, 0.318, 0.12, { ry: 0.6 });
  addSph(bG, 0.034, 0.02, 0.028, spongeMat, -0.165, 0.31, 0.085, { ry: 1.1 });
  addBeam(bG, [0.02, 0.25, 0.05], [0.34, 0.55, -0.02], 0.026, 0.022, oakL, { r: 0.011, bevel: 0.005 });
  addSph(bG, 0.016, 0.016, 0.016, oakD, 0.34, 0.55, -0.02, { recv: false });
  addSph(bucket, 0.045, 0.028, 0.038, lumpMat, 0.175, 0.176, 0.145, { ry: 0.7, rx: 0.15 });

  // =========================================================================
  // 8. Низкая скамеечка с инструментами
  // =========================================================================
  const bench = new THREE.Group(); bench.position.set(1.03, 0, -0.10); bench.rotation.y = -0.1; station.add(bench);
  const benchTop = addBox(bench, 0.68, 0.036, 0.40, oak, 0, 0.374, 0, { r: 0.03, bevel: 0.01 }); hit.push(benchTop);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBeam(bench, [sx * 0.29, 0.006, sz * 0.16], [sx * 0.245, 0.356, sz * 0.13], 0.05, 0.05, oakD, { r: 0.012, bevel: 0.006 });
  for (const sx of [-1, 1]) addBox(bench, 0.03, 0.035, 0.31, oakD, sx * 0.272, 0.115, 0, { r: 0.01 });
  addBox(bench, 0.56, 0.03, 0.035, oakD, 0, 0.105, 0, { r: 0.01 });
  const TOP = 0.392;
  // деревянные рёбра-стеки
  addMesh(bench, ribGeo(0.175, 0.052, 0.013), ribMat, -0.205, TOP + 0.009, 0.085, { ry: 0.5, recv: false });
  addMesh(bench, ribGeo(0.14, 0.044, 0.012), ribMat, -0.115, TOP + 0.008, 0.105, { ry: -0.3, recv: false });
  addMesh(bench, ribGeo(0.115, 0.038, 0.011), ribMat, -0.035, TOP + 0.008, 0.07, { ry: 0.95, recv: false });
  // струна-резак с точёными ручками
  const cutter = new THREE.Group(); cutter.position.set(0, TOP, -0.13); cutter.rotation.y = 0.10; bench.add(cutter);
  const handleGeo = latheGeo([[0, 0], [0.011, 0], [0.0145, 0.012], [0.012, 0.045], [0.0135, 0.075], [0.010, 0.098], [0.006, 0.105], [0, 0.105]], 10);
  addMesh(cutter, handleGeo, oakWarm, -0.27, 0.012, 0, { rz: -Math.PI / 2, recv: false });
  addMesh(cutter, handleGeo, oakWarm, 0.075, 0.012, 0, { rz: -Math.PI / 2, recv: false });
  addCyl(cutter, 0.0024, 0.0024, 0.25, zincHi, -0.045, 0.0126, 0, { rz: Math.PI / 2, seg: 6, recv: false });
  for (const x of [-0.172, 0.082]) addCyl(cutter, 0.0135, 0.0135, 0.022, brassD, x, 0.012, 0, { rz: Math.PI / 2, seg: 10, recv: false });
  // моток проволоки
  for (let i = 0; i < 3; i += 1) addMesh(bench, new THREE.TorusGeometry(0.034 - i * 0.002, 0.0042, 6, 20), copper, 0.235, TOP + 0.006 + i * 0.0085, -0.115, { rx: Math.PI / 2, recv: false });
  addSph(bench, 0.02, 0.006, 0.05, copper, 0.21, TOP + 0.007, -0.075, { ry: 0.7, recv: false });
  // щётка
  const brush = new THREE.Group(); brush.position.set(0.045, TOP, 0.105); brush.rotation.y = -0.42; bench.add(brush);
  addMesh(brush, latheGeo([[0, 0], [0.0095, 0], [0.012, 0.014], [0.0095, 0.075], [0.011, 0.092], [0, 0.095]], 10), oakWarm, -0.02, 0.012, 0, { rz: -Math.PI / 2, recv: false });
  addCyl(brush, 0.0125, 0.0125, 0.024, brassD, 0.085, 0.012, 0, { rz: Math.PI / 2, seg: 10, recv: false });
  addBox(brush, 0.062, 0.024, 0.042, M0.straw, 0.128, 0.012, 0, { r: 0.016, bevel: 0.008, recv: false });
  addBox(brush, 0.028, 0.017, 0.05, M0.straw, 0.167, 0.0105, 0, { r: 0.012, bevel: 0.006, recv: false });
  // стека-палочка
  addMesh(bench, latheGeo([[0, 0], [0.008, 0], [0.011, 0.02], [0.008, 0.13], [0.002, 0.165], [0, 0.168]], 8), oakL, -0.06, TOP + 0.012, -0.005, { ry: 0.45, rz: -Math.PI / 2, recv: false });
  // плошка со шликером и комок
  addCyl(bench, 0.046, 0.034, 0.068, terracotta, 0.24, TOP + 0.034, 0.04, { seg: 20 });
  addMesh(bench, new THREE.TorusGeometry(0.045, 0.005, 6, 22), terracotta, 0.24, TOP + 0.067, 0.04, { rx: Math.PI / 2, recv: false });
  addCyl(bench, 0.039, 0.039, 0.006, slip, 0.24, TOP + 0.064, 0.04, { seg: 20, recv: false });
  addSph(bench, 0.05, 0.032, 0.042, lumpMat, 0.275, TOP + 0.03, 0.135, { ry: 0.6, rx: 0.1 });

  // =========================================================================
  // 9. Глина на полу, станине и табурете + капли сосуда
  // =========================================================================
  const floorSplats = [[-0.52, 0.88, 0.085, 0.052, 0.1], [0.30, 0.96, 0.06, 0.035, 1.4], [-0.80, 0.62, 0.05, 0.028, 0.8], [0.56, 0.90, 0.044, 0.028, 2.2], [0.10, 1.04, 0.04, 0.024, 0.3], [-0.98, 0.24, 0.055, 0.032, 1.9], [0.62, 0.29, 0.05, 0.032, 0.5], [0.70, -0.02, 0.06, 0.036, 1.1], [-0.12, 0.66, 0.03, 0.018, 2.6], [0.88, 0.30, 0.03, 0.022, 0.2]];
  for (const [x, z, rx, rz, rot] of floorSplats) { const m = addMesh(station, splatGeo, clayFloor, x, 0.0085, z, { rx: -Math.PI / 2, ry: rot, recv: false }); m.scale.set(rx, rz, 1); }
  addSph(station, 0.058, 0.034, 0.046, lumpMat, -0.62, 0.036, 0.90, { ry: 0.7, rx: 0.16 });
  addSph(station, 0.038, 0.024, 0.032, lumpMat, 0.62, 0.026, 0.80, { ry: 0.2, rx: -0.2 });
  addSph(station, 0.034, 0.022, 0.028, lumpMat, 0.47, 0.024, -0.08, { ry: 1.2 });
  addSph(station, 0.05, 0.012, 0.03, slip, 0.20, 0.812, 0.498, { ry: 0.1, recv: false });
  addSph(station, 0.03, 0.011, 0.045, slip, -0.65, 0.142, 0.32, { ry: 0.3, recv: false });
  addSph(station, 0.035, 0.011, 0.026, slip, 0.675, 0.155, 0.05, { ry: 0.2, recv: false });
  addSph(station, 0.045, 0.026, 0.05, lumpMat, -1.36, 0.029, 0.66, { ry: 0.4, rx: 0.12 });
  addSph(station, 0.028, 0.011, 0.02, slip, -0.60, 0.585, 0.36, { ry: 0.5, recv: false });

  const drops = [], dropGeo = new THREE.SphereGeometry(1, 7, 5);
  for (let i = 0; i < 14; i += 1) {
    const m = addMesh(station, dropGeo, dropMat, 0, -5, 0, { recv: false }); m.visible = false; m.userData.dyn = true;
    drops.push({ m, life: 0, age: 0, wait: 0.12 + i * 0.065, cycle: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, sz: 1 });
  }

  // =========================================================================
  // 10. Лепка, вращение, действия
  // =========================================================================
  const FLY_SPEED = 3.3, FAST_SPEED = 7.2;
  let flyAngle = 0.42, fastAngle = 0.15, flyVel = 0, fastVel = 0, removeT = -1;
  const CRANK_R = 0.085, PIN_Y = 0.362, ROD_DIR = new THREE.Vector3();
  function updateDrive() {
    pedal.rotation.x = 0.10 - 0.058 * Math.cos(flyAngle) * Math.min(1, flyVel / FLY_SPEED);
    const ca = Math.cos(pedal.rotation.x), sa = Math.sin(pedal.rotation.x);
    const qx = PIV.x, qy = PIV.y + 0.228 * ca + 0.55 * sa, qz = PIV.z + 0.228 * sa - 0.55 * ca;
    const px = CRANK_R * Math.sin(flyAngle), pz = CRANK_R * Math.cos(flyAngle);
    ROD_DIR.set(qx - px, qy - PIN_Y, qz - pz);
    const len = ROD_DIR.length() || 1;
    rod.position.set((px + qx) / 2, (PIN_Y + qy) / 2, (pz + qz) / 2);
    rod.quaternion.setFromUnitVectors(UP, ROD_DIR.multiplyScalar(1 / len));
    rod.scale.set(1, Math.max(0.02, len - 0.03), 1);
  }
  updateDrive();

  function update(dtRaw) {
    const dt = Math.min(0.05, Math.max(0, Number(dtRaw) || 0));
    const s = state;
    if (s.wheelRunning && removeT < 0) {
      flyVel += (FLY_SPEED - flyVel) * (1 - Math.exp(-dt * 4.0));
      fastVel += (FAST_SPEED - fastVel) * (1 - Math.exp(-dt * 3.6));
    } else {
      flyVel *= Math.exp(-dt / 0.34); fastVel *= Math.exp(-dt / 0.30);
      if (flyVel < 0.002) flyVel = 0; if (fastVel < 0.002) fastVel = 0;
    }
    flyAngle += flyVel * dt; fastAngle += fastVel * dt;
    fly.rotation.y = flyAngle; fast.rotation.y = fastAngle;
    updateDrive();

    let p = clamp(Number(s.wheelProgress) || 0, 0, 1);
    if (removeT < 0) {
      if (s.wheelRunning) {
        p = Math.min(1, p + dt / 8); s.wheelProgress = p;
        if (p >= 1 && !s.wheelComplete) {
          s.wheelComplete = true;
          ctx.log('Кувшин сформован — можно снимать с круга.', 'good'); ctx.refresh();
        }
      }
      refreshPot(p);
    }
    if (removeT >= 0) {
      removeT += dt;
      const k = clamp(removeT / 0.5, 0, 1), e = easeOut(k);
      potRig.position.set(e * 0.10, POT_Y + e * 0.17, e * 0.05);
      potRig.rotation.z = -0.24 * e;
      potRig.scale.setScalar(1 - 0.55 * smooth(0.5, 1, k));
      if (k >= 1) {
        removeT = -1; potRig.visible = false;
        s.wheelProgress = 0; s.wheelComplete = false; s.potsMade = (Number(s.potsMade) || 0) + 1;
        refreshPot(0);
        potRig.position.set(0, POT_Y, 0); potRig.rotation.z = 0; potRig.scale.setScalar(1); potRig.visible = true;
        ctx.log('Кувшин снят с круга и стоит на доске: сырец ждёт обжига.', 'good'); ctx.refresh();
      }
    }

    // влажные капли срываются с венчика при вращении
    const spraying = s.wheelRunning && removeT < 0 && p > 0.3;
    if (spraying) {
      const sh = potShape(1, p), rimR = Math.max(0.035, sh.r * 0.96), rimY = POT_Y + sh.h * 0.975;
      for (let i = 0; i < drops.length; i += 1) {
        const d = drops[i];
        if (d.life > 0) {
          d.age += dt; const q = d.age / d.life;
          d.vy -= 3.4 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
          if (q >= 1 || d.y < 0.845) { d.life = 0; d.m.visible = false; d.wait = 0.05 + hash(i * 31 + d.cycle * 17) * 0.26; }
          else { d.m.position.set(d.x, d.y, d.z); const sc = Math.min(1, q * 9) * (1 - smooth(0.72, 1, q)); d.m.scale.setScalar(Math.max(0.0001, 0.0056 * d.sz * sc)); }
        } else if (d.wait > 0) {
          d.wait -= dt;
          if (d.wait <= 0) {
            d.cycle += 1;
            const a = fastAngle + i * 2.39996 + d.cycle * 0.63, cr = Math.cos(a), sr = Math.sin(a);
            d.x = cr * rimR; d.y = rimY + (hash(i * 7 + d.cycle * 13) - 0.4) * 0.02; d.z = sr * rimR;
            const out = 0.34 + hash(i * 17 + d.cycle * 5) * 0.5, tan = 0.28 + hash(i * 29 + d.cycle * 3) * 0.34;
            d.vx = cr * out - sr * tan + 0.06; d.vz = sr * out + cr * tan; d.vy = 0.45 + hash(i * 11 + d.cycle * 7) * 0.55;
            d.life = 0.5 + hash(i * 23 + d.cycle) * 0.3; d.age = 0; d.sz = 0.6 + hash(i * 13 + d.cycle * 11) * 0.8;
            d.m.position.set(d.x, d.y, d.z); d.m.scale.setScalar(0.0001); d.m.visible = true;
          }
        }
      }
    } else {
      for (let i = 0; i < drops.length; i += 1) {
        const d = drops[i];
        if (d.life > 0) { d.life = 0; d.m.visible = false; }
        if (d.wait < 0.08 + i * 0.06) d.wait = 0.08 + i * 0.06;
      }
    }
  }

  function doStart() {
    if (state.wheelRunning || removeT >= 0) return;
    state.wheelRunning = true; state.wheelComplete = false;
    ctx.log('Круг запущен. Комок глины оживает под ладонями.', 'info'); ctx.refresh();
  }
  function doStop() {
    if (!state.wheelRunning) return;
    state.wheelRunning = false;
    ctx.log('Круг остановлен. Глина ждёт продолжения.', 'info'); ctx.refresh();
  }
  function doResume() {
    if (state.wheelRunning || removeT >= 0 || state.wheelComplete || !(Number(state.wheelProgress) > 0 && Number(state.wheelProgress) < 1)) return;
    state.wheelRunning = true;
    ctx.log('Круг снова ожил под ногой мастера.', 'info'); ctx.refresh();
  }
  function doRemove() {
    if (state.wheelRunning || !state.wheelComplete || removeT >= 0) return;
    removeT = 0;
    // Готовый кувшин продолжает жить: точная копия перелетает на доску сушки (batch.js).
    if (typeof ctx.onPotRemoved === 'function') { potRig.updateWorldMatrix(true, false); ctx.onPotRemoved(potRig.matrixWorld); potRig.visible = false; }
    ctx.refresh();
  }
  function getAction() {
    if (removeT >= 0) return { label: 'Снять горшок', hint: 'Пробел', run: doRemove, disabled: true, busy: true };
    if (state.wheelComplete) {
      // Готовый кувшин можно снять сразу: круг плавно останавливается, сосуд уходит на сушку.
      return { label: 'Снять горшок', hint: 'Пробел', run: () => { state.wheelRunning = false; doRemove(); }, disabled: false, busy: false };
    }
    if (state.wheelRunning) return { label: 'Остановить круг', hint: 'Пробел', run: doStop, disabled: false, busy: false };
    if (Number(state.wheelProgress) > 0) return { label: 'Продолжить круг', hint: 'Пробел', run: doResume, disabled: false, busy: false };
    return { label: 'Запустить круг', hint: 'Пробел', run: doStart, disabled: false, busy: false };
  }
  function getStatus() {
    const p = clamp(Number(state.wheelProgress) || 0, 0, 1), pct = Math.round(p * 100);
    if (state.wheelRunning && p < 1) return { label: 'Круг вращается · ' + pct + '%', tone: 'working', progress: p };
    if (state.wheelRunning) return { label: 'Кувшин готов · круг вращается', tone: 'good', progress: 1 };
    if (state.wheelComplete) return { label: 'Кувшин готов к сушке', tone: 'good', progress: 1 };
    if (p > 0) return { label: 'Пауза · ' + pct + '%', tone: 'idle', progress: p };
    return { label: 'Круг остановлен', tone: 'idle', progress: null };
  }
  function getMeta() {
    return [['Привод', 'ножной · гранит'], ['Мастер', 'Аким Фомич'], ['Глина', 'красная, местная'], ['Сформовано', String(Number(state.potsMade) || 0)]];
  }

  ctx.register({
    id: 'wheel', index: '01', eyebrow: 'РЕМЕСЛО', title: 'Гончарный круг',
    lead: 'Камень, дерево и мокрая глина превращаются в форму.',
    body: 'Тяжёлый гранитный маховик раскручивается ножной педалью. Мастер центрует комок, поднимает стенку и оставляет на изделии влажные кольца — след пальцев. Запустите круг и подождите восемь секунд: на головке вырастет кувшин, который можно снять на сушку.',
    icon: 'wheel', accent: '#e4a45f', view: 'wheel',
    anchor: new THREE.Vector3(-3.15, 1.62, 0.35),
    group: station, hit: [station],
    getStatus, getMeta, getAction,
  });

  function dispose() {
    station.traverse((o) => { if (o.isMesh && o.geometry && o.geometry !== SPH && o.geometry !== dropGeo) o.geometry.dispose(); });
    for (const t of [clayTex, waterTex, staveTex, spongeTex, aoTex]) t.dispose();
    ctx.scene.remove(station);
  }
  // Готовая форма для других модулей: тело и ручка одной группой с заданным материалом.
  function makePot(material) {
    const g = new THREE.Group(), built = buildPot(1);
    const curve = new THREE.CatmullRomCurve3(built.hpts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const body = new THREE.Mesh(built.geo, material), handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.0098, 8, false), material);
    body.castShadow = handle.castShadow = true; body.receiveShadow = true; g.add(body, handle);
    return g;
  }
  function debug() { return { flyAngle, fastAngle, flyVel, fastVel, removeT, potBuilt, potProgress: state.wheelProgress }; }
  return { update, dispose, station, debug, makePot };
}