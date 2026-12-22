// miniPottering · room.js
// Оболочка мастерской «Тихий круг»: пол, стены, окно с ночью, дверь, балки, часы,
// газовые трубы, четыре газовых рожка и переключатель газа. Всё процедурное.
import * as THREE from 'three';
import { createVessel } from './ceramics.js';
import { createAtmosphere } from './room-atmosphere.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const X0 = -6.8, X1 = 6.8, Z0 = -4.6, Z1 = 4.6, WALL_H = 5.7, WALL_T = 0.34;
// -----------------------------------------------------------------------------
// Мелкие canvas-хелперы (внешних ассетов нет — всё рисуем на месте)
// -----------------------------------------------------------------------------
function canvasOf(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function texOf(canvas, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
// Филёнка: дубовая доска с фаской и внутренней рамкой (одна текстура на панель).
function panelTexture(rng) {
  return texOf(canvasOf(512, 512, (g, W, H) => {
    g.fillStyle = '#6b4d32'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 95; i += 1) {
      const y = rng() * H;
      g.strokeStyle = 'rgba(' + (rng() < 0.5 ? '38,24,13' : '156,117,76') + ',' + (0.05 + rng() * 0.22).toFixed(3) + ')';
      g.lineWidth = 0.6 + rng() * 2.2;
      g.beginPath(); g.moveTo(-10, y);
      g.bezierCurveTo(W * 0.3, y + (rng() - 0.5) * 26, W * 0.66, y + (rng() - 0.5) * 26, W + 10, y + (rng() - 0.5) * 16);
      g.stroke();
    }
    for (let i = 0; i < 6; i += 1) {
      const x = 80 + rng() * 350, y = 80 + rng() * 350;
      for (let r = 0; r < 4; r += 1) {
        g.strokeStyle = 'rgba(34,21,11,' + (0.24 - r * 0.045).toFixed(3) + ')'; g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(x, y, 8 + r * 7, 4 + r * 4, rng() * 0.4 - 0.2, 0, TAU); g.stroke();
      }
    }
    // фаска: тень с верхнего-левого края, блик с нижнего-правого
    const edge = (x0, y0, x1, y1) => {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(10,6,3,.66)'); gr.addColorStop(0.7, 'rgba(16,10,5,.3)'); gr.addColorStop(1, 'rgba(16,10,5,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    };
    edge(0, 0, 48, 0); edge(0, 0, 0, 48); edge(W, 0, W - 48, 0); edge(0, H, 0, H - 48);
    g.strokeStyle = 'rgba(238,199,146,.25)'; g.lineWidth = 3; g.strokeRect(36, 36, W - 72, H - 72);
    g.strokeStyle = 'rgba(10,6,3,.6)'; g.lineWidth = 5; g.strokeRect(28, 28, W - 56, H - 56);
    const vg = g.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(16,10,6,.12)'); vg.addColorStop(0.5, 'rgba(255,225,170,.05)'); vg.addColorStop(1, 'rgba(10,6,3,.28)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }));
}
// Латунная гравированная табличка (вывеска на торце основания).
function plateTexture(text, opt = {}) {
  const W = opt.w || 2048, H = opt.h || 128, font = opt.font || 52, spacing = opt.spacing || 5;
  let s = opt.seed || 7; const rng = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return texOf(canvasOf(W, H, (g) => {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#5b4423'); bg.addColorStop(0.16, '#b48b4c'); bg.addColorStop(0.42, '#d6b16d');
    bg.addColorStop(0.62, '#a98043'); bg.addColorStop(0.86, '#7c5b2e'); bg.addColorStop(1, '#3d2b15');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const sh = g.createLinearGradient(0, 0, W, 0);
    sh.addColorStop(0, 'rgba(255,238,190,0)'); sh.addColorStop(0.24, 'rgba(255,238,190,.18)');
    sh.addColorStop(0.4, 'rgba(255,238,190,0)'); sh.addColorStop(0.68, 'rgba(255,238,190,.11)'); sh.addColorStop(1, 'rgba(255,238,190,0)');
    g.fillStyle = sh; g.fillRect(0, 0, W, H);
    for (let i = 0; i < Math.max(16, Math.round(W / 46)); i += 1) {
      const x = rng() * W, y = rng() * H, r = 8 + rng() * 52;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, rng() < 0.55 ? 'rgba(42,29,12,.22)' : 'rgba(255,226,166,.16)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const m = H * 0.09;
    g.strokeStyle = 'rgba(30,20,9,.85)'; g.lineWidth = Math.max(2, H * 0.024); g.strokeRect(m + H * 0.04, m, W - (m + H * 0.04) * 2, H - m * 2);
    g.strokeStyle = 'rgba(255,235,180,.36)'; g.lineWidth = Math.max(1, H * 0.01); g.strokeRect(m + H * 0.04 + 3, m + 3, W - (m + H * 0.04) * 2 - 6, H - m * 2 - 6);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = font;
    g.font = '600 ' + fs + 'px "Palatino Linotype", "Book Antiqua", Georgia, serif';
    if ('letterSpacing' in g) g.letterSpacing = spacing + 'px';
    while (g.measureText(text).width > W - H * 0.62 && fs > 14) {
      fs -= 1; g.font = '600 ' + fs + 'px "Palatino Linotype", "Book Antiqua", Georgia, serif';
    }
    g.fillStyle = 'rgba(255,236,186,.4)'; g.fillText(text, W / 2 + 1, H / 2 + 3);
    g.fillStyle = '#1c1308'; g.fillText(text, W / 2, H / 2 + 1);
    // винты и ромбики по краям
    for (const sx of [H * 0.5, W - H * 0.5]) {
      for (const sy of [H * 0.27, H * 0.73]) {
        const r = H * 0.064;
        const rg = g.createRadialGradient(sx - r * 0.3, sy - r * 0.3, 0, sx, sy, r);
        rg.addColorStop(0, '#f9e7b8'); rg.addColorStop(0.55, '#a37b42'); rg.addColorStop(1, '#4a3216');
        g.fillStyle = rg; g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(18,11,5,.85)'; g.lineWidth = Math.max(1.5, r * 0.24);
        g.beginPath(); g.moveTo(sx - r * 0.6, sy - r * 0.22); g.lineTo(sx + r * 0.6, sy + r * 0.22); g.stroke();
      }
    }
  }));
}
// Циферблат: римские цифры, минуты, надписи «ТИХІЙ КРУГЪ» и «МОСКВА · 1896».
function clockDialTexture(rng) {
  return texOf(canvasOf(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    g.fillStyle = '#e6d7b6'; g.beginPath(); g.arc(cx, cy, 256, 0, TAU); g.fill();
    const bg = g.createRadialGradient(cx - 40, cy - 60, 20, cx, cy, 256);
    bg.addColorStop(0, 'rgba(255,251,232,.92)'); bg.addColorStop(0.6, 'rgba(236,220,184,.35)'); bg.addColorStop(1, 'rgba(108,78,42,.7)');
    g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, 256, 0, TAU); g.fill();
    for (let i = 0; i < 20; i += 1) {
      const a = rng() * TAU, rad = 50 + rng() * 165, x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad, r = 12 + rng() * 42;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(110,78,40,' + (0.04 + rng() * 0.11).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(110,78,40,0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = 'rgba(56,40,24,.92)'; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, 248, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(56,40,24,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 232, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(56,40,24,.7)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 148, 0, TAU); g.stroke();
    for (let i = 0; i < 60; i += 1) {
      const a = (i / 60) * TAU, big = i % 5 === 0;
      g.strokeStyle = 'rgba(46,33,20,.88)'; g.lineWidth = big ? 4.4 : 1.8;
      g.beginPath(); g.moveTo(cx + Math.sin(a) * 226, cy - Math.cos(a) * 226);
      g.lineTo(cx + Math.sin(a) * (big ? 210 : 218), cy - Math.cos(a) * (big ? 210 : 218)); g.stroke();
    }
    const nums = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1e12';
    g.font = '600 50px "Palatino Linotype", Georgia, serif';
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      g.fillText(nums[i], cx + Math.sin(a) * 178, cy - Math.cos(a) * 178 + 2);
    }
    if ('letterSpacing' in g) g.letterSpacing = '3px';
    g.font = '600 23px "Palatino Linotype", Georgia, serif'; g.fillStyle = 'rgba(52,36,20,.92)';
    g.fillText('ТИХІЙ КРУГЪ', cx, cy - 54);
    g.font = '500 17px Georgia, serif'; if ('letterSpacing' in g) g.letterSpacing = '2px';
    g.fillText('МОСКВА · 1896', cx, cy + 62);
    g.strokeStyle = 'rgba(74,52,28,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 11, 0, TAU); g.stroke();
  }));
}
// Диагональные блики на стекле окна.
function glassTexture(rng) {
  return texOf(canvasOf(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save(); g.translate(w * 0.5, h * 0.5); g.rotate(-0.64); g.translate(-w * 0.5, -h * 0.5);
    const bands = [[w * 0.08, 80, 0.20], [w * 0.33, 26, 0.13], [w * 0.56, 130, 0.10], [w * 0.92, 42, 0.15]];
    for (const [x, bw, al] of bands) {
      const gr = g.createLinearGradient(x, 0, x + bw, 0);
      gr.addColorStop(0, 'rgba(190,215,240,0)'); gr.addColorStop(0.45, 'rgba(204,226,247,' + al + ')');
      gr.addColorStop(0.56, 'rgba(228,243,255,' + (al * 1.35).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(190,215,240,0)');
      g.fillStyle = gr; g.fillRect(x, -h, bw, h * 3);
    }
    for (let i = 0; i < 30; i += 1) {
      const x = rng() * w, y = rng() * h, l = 18 + rng() * 86;
      g.strokeStyle = 'rgba(212,233,250,' + (0.04 + rng() * 0.08).toFixed(3) + ')'; g.lineWidth = 0.6 + rng() * 0.7;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.42, y + l); g.stroke();
    }
    g.restore();
    const gr = g.createLinearGradient(0, h * 0.55, 0, h);
    gr.addColorStop(0, 'rgba(82,120,160,0)'); gr.addColorStop(1, 'rgba(92,138,180,.16)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));
}
// Торец балки: годовые кольца.
function endGrainTexture(rng) {
  return texOf(canvasOf(128, 128, (g, w, h) => {
    g.fillStyle = '#6a4a2c'; g.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.52;
    for (let r = 58; r > 4; r -= 4 + rng() * 3) {
      g.strokeStyle = 'rgba(' + (rng() < 0.5 ? '36,23,13' : '150,113,70') + ',' + (0.18 + rng() * 0.28).toFixed(3) + ')';
      g.lineWidth = 1 + rng() * 1.8;
      g.beginPath(); g.ellipse(cx + (rng() - 0.5) * 6, cy + (rng() - 0.5) * 4, r * 1.05, r * 0.8, (rng() - 0.5) * 0.2, 0, TAU); g.stroke();
    }
    g.strokeStyle = 'rgba(22,14,8,.65)'; g.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const a = rng() * TAU; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60); g.stroke();
    }
    g.strokeStyle = 'rgba(12,8,5,.8)'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
  }));
}
// Тёмная матовая «скатерть» под диорамой с тёплым центром.
function skirtTexture(rng) {
  return texOf(canvasOf(1024, 1024, (g, w, h) => {
    g.fillStyle = '#090807'; g.fillRect(0, 0, w, h);
    const r = g.createRadialGradient(w * 0.5, h * 0.52, 20, w * 0.5, h * 0.52, w * 0.58);
    r.addColorStop(0, '#2a2119'); r.addColorStop(0.3, '#1a1510'); r.addColorStop(0.65, '#0f0d0a'); r.addColorStop(1, '#080706');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i += 1) {
      g.fillStyle = 'rgba(' + (rng() < 0.5 ? '90,70,48' : '10,9,8') + ',' + (0.05 + rng() * 0.1).toFixed(3) + ')';
      g.beginPath(); g.arc(rng() * w, rng() * h, 1 + rng() * 14, 0, TAU); g.fill();
    }
  }));
}
// -----------------------------------------------------------------------------
// createRoom
// -----------------------------------------------------------------------------
export function createRoom(ctx) {
  const { lib, scene } = ctx;
  const T = lib.textures, M = lib.mats;
  const root = new THREE.Group(); root.name = 'room'; scene.add(root);
  const mk = (t, rx, ry) => lib.texRepeat(t, rx, ry);
  const rng = lib.rng(18961021);
  const rr = (a, b) => a + (b - a) * rng();
  // ---- материалы (переиспользуем на всей оболочке) ----
  const plaster = (rx, ry, color) => new THREE.MeshStandardMaterial({
    map: mk(T.plaster, rx, ry), bumpMap: mk(T.bumpPlaster, rx, ry), bumpScale: 0.05, color, roughness: 1, metalness: 0,
  });
  const mBack = plaster(2.6, 1.0, 0xc8bca9);
  const mLeft = plaster(1.7, 1.0, 0xbdb2a0);
  const mRight = plaster(1.7, 1.0, 0xc4b8a6);
  const mBrick = new THREE.MeshStandardMaterial({ map: mk(T.brick, 2.5, 3.7), bumpMap: mk(T.bumpBrick, 2.5, 3.7), bumpScale: 0.08, color: 0xd4bea4, roughness: 0.95 });
  const mFrame = new THREE.MeshStandardMaterial({ map: mk(T.woodDark, 2.4, 0.7), bumpMap: mk(T.bumpWood, 2.4, 0.7), bumpScale: 0.03, color: 0xf2e2ce, roughness: 0.64 });
  const mPanel = new THREE.MeshStandardMaterial({ map: panelTexture(lib.rng(311)), bumpMap: mk(T.bumpWood, 1.3, 1.3), bumpScale: 0.028, color: 0xe8d6bd, roughness: 0.68 });
  const mDoor = new THREE.MeshStandardMaterial({ map: mk(T.woodRed, 1.2, 2.0), bumpMap: mk(T.bumpWood, 1.2, 2.0), bumpScale: 0.03, color: 0xf3ddc6, roughness: 0.56 });
  const mBase = new THREE.MeshStandardMaterial({ map: mk(T.woodDark, 6.5, 0.55), bumpMap: mk(T.bumpWood, 6.5, 0.55), bumpScale: 0.025, color: 0xc6ae95, roughness: 0.56 });
  const mBaseTop = new THREE.MeshStandardMaterial({ map: mk(T.woodDark, 6.5, 0.45), bumpMap: mk(T.bumpWood, 6.5, 0.45), bumpScale: 0.02, color: 0xe4ceb3, roughness: 0.5 });
  const mBeam = new THREE.MeshStandardMaterial({ map: mk(T.woodDark, 3.6, 0.8), bumpMap: mk(T.bumpWood, 3.6, 0.8), bumpScale: 0.04, color: 0xeedcc6, roughness: 0.7, emissive: 0x1a130d, emissiveIntensity: 0.7 });
  const mPaint = new THREE.MeshStandardMaterial({ color: 0x1a2d2c, roughness: 0.54, metalness: 0.06, bumpMap: mk(T.bumpWood, 1.4, 1.4), bumpScale: 0.016 });
  const mCap = new THREE.MeshStandardMaterial({ map: mk(T.woodDark, 3.8, 0.5), bumpMap: mk(T.bumpWood, 3.8, 0.5), bumpScale: 0.035, color: 0xd9c2a8, roughness: 0.64 });
  const mBrass = M.brass, mBrassDark = M.brassDark, mIron = M.iron, mIronDark = M.ironDark, mDark = M.black;
  // ---- геометрии-примитивы и helpers ----
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const unitSph = new THREE.SphereGeometry(1, 10, 7);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  function addBox(parent, w, h, d, mat, x, y, z, cast = false, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; parent.add(m); return m;
  }
  function addCyl(parent, rt, rb, h, mat, x, y, z, seg = 14, rx = 0, rz = 0, cast = false) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z); m.rotation.x = rx; m.rotation.z = rz; m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  }
  function addTorus(parent, R, r, mat, x, y, z, rx = 0, ry = 0, rz = 0, seg = 24) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, seg), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = false; parent.add(m); return m;
  }
  function joint(parent, x, y, z, r, mat) {
    const m = new THREE.Mesh(unitSph, mat); m.position.set(x, y, z); m.scale.setScalar(r); parent.add(m); return m;
  }
  function rod(parent, ax, ay, az, bx, by, bz, r, mat, cast = false) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
    const m = new THREE.Mesh(unitCyl, mat);
    m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    m.scale.set(r, len, r);
    m.quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx / len, dy / len, dz / len));
    m.castShadow = cast; m.receiveShadow = false; parent.add(m); return m;
  }
  function tube(parent, pts, r, mat, seg = 14) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, 6, false), mat);
    m.castShadow = false; parent.add(m); return m;
  }
  function brace(parent, a, b, w, d, mat) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
    const m = new THREE.Mesh(unitBox, mat);
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    m.scale.set(len, w, d);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    m.castShadow = false; m.receiveShadow = true; parent.add(m); return m;
  }
  const sootMat = M.soot;
  function soot(parent, w, h, x, y, z, op = 0.8) {
    const mm = sootMat.clone(); mm.opacity = op;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mm);
    s.position.set(x, y, z); s.renderOrder = 1; s.raycast = () => {}; parent.add(s); return s;
  }
  // ===== ОСНОВАНИЕ, ПОЛ, ТЁМНАЯ ПОДЛОЖКА =====
  const base = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.46, 10.05), [mBase, mBase, mBaseTop, mBase, mBase, mBase]);
  base.position.set(0, -0.33, 0.025); base.castShadow = true; base.receiveShadow = true; base.name = 'plinth'; root.add(base);
  addBox(root, 14.36, 0.05, 10.11, mBaseTop, 0, -0.118, 0.025, false, true);       // верхняя губа плинтуса
  addBox(root, 14.36, 0.06, 10.11, M.stoneDark, 0, -0.535, 0.025, true, true);      // каменный подпятник
  const floor = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.10, 9.2), [mFrame, mFrame, M.floor, mFrame, mFrame, mFrame]);
  floor.position.set(0, -0.05, 0); floor.receiveShadow = true; floor.name = 'floor'; root.add(floor);
  addBox(root, 13.56, 0.075, 0.075, mFrame, 0, -0.018, 4.585, false, true);         // торцевая накладка пола
  // фасадная кромка основания
  addBox(root, 13.14, 0.27, 0.028, mBase, 0, -0.338, 5.058, false, true);
  addBox(root, 13.9, 0.018, 0.036, mBrass, 0, -0.183, 5.06, false, false);
  addBox(root, 13.9, 0.018, 0.036, mBrass, 0, -0.497, 5.06, false, false);
  for (const sx of [-1, 1]) {
    addBox(root, 0.12, 0.365, 0.045, mBrass, sx * 7.06, -0.335, 5.062, false, false);
    addBox(root, 0.12, 0.03, 0.10, mBrass, sx * 7.06, -0.158, 5.05, false, false);
    for (const sy of [-0.485, -0.195]) joint(root, sx * 7.06, sy, 5.09, 0.021, mBrassDark);
  }
  // латунная табличка с названием мастерской
  const signTex = plateTexture('ТИХIЙ КРУГЪ · ГОНЧАРНАЯ МАСТЕРСКАЯ · 1896', { w: 2048, h: 128, font: 50, spacing: 5.5, seed: 77 });
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, metalness: 0.5, roughness: 0.36, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.2 });
  addBox(root, 5.72, 0.352, 0.03, mBrassDark, 0, -0.335, 5.078, false, true);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.62, 0.31), signMat);
  sign.position.set(0, -0.335, 5.095); root.add(sign);
  // малая табличка «Зарядье · Москва»
  const s2Tex = plateTexture('ЗАРЯДЬЕ · МОСКВА', { w: 768, h: 128, font: 42, spacing: 4.5, seed: 91 });
  const s2Mat = signMat.clone(); s2Mat.map = s2Tex; s2Mat.emissiveMap = s2Tex;
  addBox(root, 1.66, 0.31, 0.03, mBrassDark, 5.45, -0.335, 5.078, false, true);
  const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.24), s2Mat);
  sign2.position.set(5.45, -0.335, 5.095); root.add(sign2);
  // тёмная плоскость-якорь под диорамой
  const groundMat = new THREE.MeshStandardMaterial({ map: skirtTexture(lib.rng(717)), roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.578, 0.5); ground.receiveShadow = true; ground.name = 'ground'; root.add(ground);
  // ===== ВАГОНКА =====
  function wainscot(parent, x0, x1) {
    const len = x1 - x0, cx = (x0 + x1) / 2;
    addBox(parent, len, 0.86, 0.03, mFrame, cx, 0.60, 0.016, false, true);
    addBox(parent, len, 0.17, 0.085, mFrame, cx, 0.085, 0.042, false, true);
    addBox(parent, len, 0.035, 0.11, mFrame, cx, 0.19, 0.055, false, true);
    addBox(parent, len, 0.10, 0.075, mFrame, cx, 1.04, 0.038, false, true);
    addBox(parent, len, 0.042, 0.125, mFrame, cx, 1.11, 0.058, false, true);
    addBox(parent, len, 0.018, 0.135, mFrame, cx, 1.138, 0.064, false, true);
    const n = Math.max(1, Math.round(len / 0.86)), bw = len / n;
    for (let i = 0; i < n; i += 1) {
      const left = x0 + i * bw, pcx = left + bw / 2;
      addBox(parent, bw - 0.13, 0.76, 0.028, mPanel, pcx, 0.60, 0.036, false, true);
      addBox(parent, 0.075, 0.845, 0.06, mFrame, i === 0 ? x0 + 0.04 : left + 0.02, 0.60, 0.046, false, true);
    }
    addBox(parent, 0.075, 0.845, 0.06, mFrame, x1 - 0.04, 0.60, 0.046, false, true);
  }
  // ===== ЗАДНЯЯ СТЕНА С ОКНОМ =====
  const back = new THREE.Group(); back.position.set(X0, 0, Z0); root.add(back); // local x: 0..13.6
  const WX0 = 4.0, WX1 = 7.3, WY0 = 2.2, WY1 = 4.55;
  const bseg = (x0, x1, y0, y1) => addBox(back, x1 - x0, y1 - y0, WALL_T, mBack, (x0 + x1) / 2, (y0 + y1) / 2, -WALL_T / 2, true, true);
  bseg(0, WX0, 0, WALL_H); bseg(WX1, 13.6, 0, WALL_H); bseg(WX0, WX1, 0, WY0); bseg(WX0, WX1, WY1, WALL_H);
  addBox(back, 13.9, 0.085, 0.40, mCap, 6.8, WALL_H + 0.0425, -0.17, false, true);
  addBox(back, 13.6, 0.10, 0.09, mFrame, 6.8, 5.62, 0.045, false, true);
  // открытая кирпичная кладка за горном (world x 3.25..6.8)
  addBox(back, 3.55, WALL_H, 0.06, mBrick, 11.825, WALL_H / 2, 0.03, true, true);
  addBox(back, 0.15, WALL_H, 0.13, mFrame, 10.02, WALL_H / 2, 0.065, false, true);
  wainscot(back, 0, 10.02);
  // окно: рама, переплёт, стекло
  const nightMat = new THREE.MeshBasicMaterial({ map: T.windowNight, toneMapped: true, fog: false });
  nightMat.color.setRGB(1.55, 1.68, 1.9);
  const night = new THREE.Mesh(new THREE.PlaneGeometry(3.36, 2.41), nightMat);
  night.position.set(5.65, 3.375, -0.228); night.name = 'window-night'; back.add(night);
  const glintMat = new THREE.MeshBasicMaterial({ map: glassTexture(lib.rng(611)), transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: 0xcfe3f6 });
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(3.16, 2.21), glintMat);
  glint.position.set(5.65, 3.375, -0.165); glint.renderOrder = 2; glint.raycast = () => {}; back.add(glint);
  // глубокая рама
  for (const [bx, by, bw, bh] of [[4.035, 3.375, 0.07, 2.35], [7.265, 3.375, 0.07, 2.35], [5.65, 4.515, 3.3, 0.07], [5.65, 2.235, 3.3, 0.07]]) {
    addBox(back, bw, bh, 0.34, mPaint, bx, by, -0.105, true, true);
  }
  const colW = (3.16 - 3 * 0.062) / 4;
  for (let i = 0; i < 3; i += 1) {
    addBox(back, 0.062, 2.21, 0.19, mPaint, 4.07 + colW * (i + 1) + 0.062 * i + 0.031, 3.375, -0.13, true, true);
  }
  addBox(back, 3.16, 0.062, 0.19, mPaint, 5.65, 3.56, -0.13, true, true);
  addBox(back, 3.16, 0.055, 0.19, mPaint, 5.65, 4.14, -0.13, true, true);
  // наличник и карниз
  addBox(back, 0.20, 2.45, 0.085, mPaint, 3.90, 3.425, 0.0425, false, true);
  addBox(back, 0.20, 2.45, 0.085, mPaint, 7.40, 3.425, 0.0425, false, true);
  addBox(back, 3.74, 0.17, 0.085, mPaint, 5.65, 4.635, 0.0425, false, true);
  addBox(back, 3.96, 0.085, 0.12, mPaint, 5.65, 4.765, 0.05, false, true);
  addBox(back, 4.12, 0.05, 0.15, mPaint, 5.65, 4.8325, 0.055, false, true);
  for (let i = 0; i < 9; i += 1) addBox(back, 0.065, 0.06, 0.06, mPaint, 4.12 + i * 0.3825, 4.63, 0.095, false, true);
  // подоконник (top y=2.20, выступ ~0.24 в комнату)
  addBox(back, 3.98, 0.085, 0.26, mFrame, 5.65, 2.1575, 0.07, false, true);
  addCyl(back, 0.045, 0.045, 3.98, mFrame, 5.65, 2.1575, 0.20, 14, 0, Math.PI / 2);
  addBox(back, 3.74, 0.09, 0.04, mFrame, 5.65, 2.055, 0.05, false, true);
  addBox(back, 0.10, 0.15, 0.15, mFrame, 3.96, 2.02, 0.06, false, true);
  addBox(back, 0.10, 0.15, 0.15, mFrame, 7.34, 2.02, 0.06, false, true);
  // два маленьких предмета на подоконнике
  const sillPot = createVessel(lib, { kind: 'pot', finish: 'terracotta', height: 0.245, radius: 0.086, seed: 11 });
  sillPot.position.set(4.56, 2.2, 0.075); sillPot.rotation.y = 0.5; back.add(sillPot);
  const sillJug = createVessel(lib, { kind: 'jug', color: '#6f7a3e', pattern: 'bands', accent: '#e8d8b7', height: 0.22, radius: 0.066, seed: 23 });
  sillJug.position.set(6.52, 2.2, 0.065); sillJug.rotation.y = 2.6; back.add(sillJug);
  // мягкое холодное сияние окна и копоть
  const winHalo = lib.glowSprite(0x7ea9d8, 4.4, 0.13);
  winHalo.position.set(5.65, 3.38, 0.10); back.add(winHalo);
  soot(back, 2.8, 1.0, 5.65, 5.22, 0.012, 0.62);
  soot(back, 2.4, 1.4, 0.9, 5.02, 0.014, 0.58);
  soot(back, 2.9, 1.7, 11.75, 4.8, 0.074, 0.85);
  soot(back, 2.0, 1.5, 8.6, 5.12, 0.014, 0.42);
  // ===== ЛЕВАЯ СТЕНА И ДВЕРЬ =====
  const left = new THREE.Group(); left.position.set(X0, 0, Z1); left.rotation.y = Math.PI / 2; root.add(left);
  addBox(left, 9.2, WALL_H, WALL_T, mLeft, 4.6, WALL_H / 2, -WALL_T / 2, true, true);
  addBox(left, 9.24, 0.085, 0.40, mCap, 4.6, WALL_H + 0.0425, -0.17, false, true);
  addBox(left, 9.2, 0.10, 0.09, mFrame, 4.6, 5.62, 0.045, false, true);
  addBox(left, 0.085, 5.79, 0.44, mCap, 0.045, 2.86, -0.17, false, true); // передний срез стены
  wainscot(left, 0, 0.87); wainscot(left, 2.53, 9.2);
  soot(left, 2.2, 1.2, 6.6, 5.15, 0.012, 0.5);
  soot(left, 1.8, 1.0, 1.7, 5.28, 0.012, 0.45);
  const DCX = 1.7;
  // коробка и наличники
  addBox(left, 0.17, 2.50, 0.095, mFrame, 0.955, 1.25, 0.0475, false, true);
  addBox(left, 0.17, 2.50, 0.095, mFrame, 2.445, 1.25, 0.0475, false, true);
  addBox(left, 1.70, 0.17, 0.11, mFrame, DCX, 2.44, 0.05, false, true);
  addBox(left, 1.88, 0.085, 0.135, mFrame, DCX, 2.575, 0.06, false, true);
  addBox(left, 1.72, 0.05, 0.17, mFrame, DCX, 2.64, 0.07, false, true);
  for (let i = 0; i < 5; i += 1) addBox(left, 0.07, 0.055, 0.06, mFrame, 1.28 + i * 0.21, 2.51, 0.10, false, true);
  addBox(left, 0.19, 0.24, 0.125, mFrame, 0.955, 0.12, 0.06, false, true);
  addBox(left, 0.19, 0.24, 0.125, mFrame, 2.445, 0.12, 0.06, false, true);
  addBox(left, 1.50, 0.05, 0.27, mFrame, DCX, 0.025, 0.085, false, true);
  addBox(left, 1.32, 0.014, 0.06, mBrass, DCX, 0.057, 0.11, false, false);
  // полотно двери
  addBox(left, 1.18, 2.30, 0.05, mDoor, DCX, 1.18, 0.032, false, true);
  for (const x of [1.16, 2.24]) addBox(left, 0.10, 2.30, 0.04, mDoor, x, 1.18, 0.057, false, true);
  addBox(left, 0.96, 0.13, 0.04, mDoor, DCX, 2.265, 0.057, false, true);
  addBox(left, 0.96, 0.16, 0.04, mDoor, DCX, 0.11, 0.057, false, true);
  addBox(left, 0.96, 0.16, 0.04, mDoor, DCX, 0.99, 0.057, false, true);
  addBox(left, 0.96, 0.08, 0.04, mDoor, DCX, 1.69, 0.057, false, true);
  // филёнки с внутренней рамкой
  for (const [py0, py1] of [[0.19, 0.91], [1.07, 1.65]]) {
    addBox(left, 0.94, py1 - py0, 0.03, mPanel, DCX, (py0 + py1) / 2, 0.05, false, true);
    addBox(left, 0.94, 0.028, 0.022, mFrame, DCX, py0 + 0.014, 0.068, false, true);
    addBox(left, 0.94, 0.028, 0.022, mFrame, DCX, py1 - 0.014, 0.068, false, true);
    addBox(left, 0.028, py1 - py0 - 0.028, 0.022, mFrame, 1.244, (py0 + py1) / 2, 0.068, false, true);
    addBox(left, 0.028, py1 - py0 - 0.028, 0.022, mFrame, 2.156, (py0 + py1) / 2, 0.068, false, true);
  }
  // матовое тёплое стекло в верхней филёнке
  const mFrost = new THREE.MeshStandardMaterial({ map: T.windowFrost, color: 0xd2bc95, emissiveMap: T.windowFrost, emissive: 0xff9f4a, emissiveIntensity: 0.55, roughness: 0.62 });
  addBox(left, 0.94, 0.47, 0.012, mFrost, DCX, 1.965, 0.065, false, true);
  addBox(left, 0.026, 0.47, 0.03, mFrame, 1.70, 1.965, 0.064, false, true);
  for (const gx of [1.54, 1.86]) addBox(left, 0.024, 0.47, 0.03, mFrame, gx, 1.965, 0.064, false, true);
  addBox(left, 0.94, 0.024, 0.03, mFrame, DCX, 1.965, 0.064, false, true);
  const doorGlow = lib.glowSprite(0xffb060, 1.15, 0.2);
  doorGlow.position.set(DCX, 1.965, 0.16); left.add(doorGlow);
  // латунная накладка, ручка, замочная скважина
  addBox(left, 0.90, 0.085, 0.012, mBrass, DCX, 0.122, 0.082, false, false);
  for (const rx of [-0.4, 0, 0.4]) joint(left, DCX + rx, 0.122, 0.09, 0.012, mBrassDark);
  addBox(left, 0.085, 0.26, 0.014, mBrass, 2.19, 1.0, 0.086, false, true);
  joint(left, 2.19, 1.13, 0.09, 0.026, mBrass); joint(left, 2.19, 0.87, 0.09, 0.026, mBrass);
  addTorus(left, 0.025, 0.008, mBrassDark, 2.19, 0.94, 0.096, 0, 0, 0, 14);
  addCyl(left, 0.013, 0.013, 0.012, mDark, 2.19, 0.94, 0.096, 10, Math.PI / 2);
  addTorus(left, 0.03, 0.012, mBrass, 2.19, 1.045, 0.10, 0, 0, 0, 16);
  addCyl(left, 0.017, 0.022, 0.085, mBrass, 2.19, 1.045, 0.135, 12, Math.PI / 2);
  joint(left, 2.19, 1.045, 0.185, 0.046, mBrass);
  for (const hy of [0.36, 1.18, 2.02]) {
    addCyl(left, 0.018, 0.018, 0.16, mBrass, 2.305, hy, 0.062, 10);
    addBox(left, 0.15, 0.046, 0.012, mBrass, 2.235, hy, 0.079, false, false);
    joint(left, 2.17, hy, 0.085, 0.012, mBrassDark);
  }
  // ===== ПРАВАЯ СТЕНА =====
  const right = new THREE.Group(); right.position.set(X1, 0, Z0); right.rotation.y = -Math.PI / 2; root.add(right);
  addBox(right, 9.2, WALL_H, WALL_T, mRight, 4.6, WALL_H / 2, -WALL_T / 2, true, true);
  addBox(right, 9.24, 0.085, 0.40, mCap, 4.6, WALL_H + 0.0425, -0.17, false, true);
  addBox(right, 9.2, 0.10, 0.09, mFrame, 4.6, 5.62, 0.045, false, true);
  addBox(right, 0.085, 5.79, 0.44, mCap, 9.155, 2.86, -0.17, false, true);
  wainscot(right, 0, 9.2);
  soot(right, 2.6, 1.3, 6.9, 5.12, 0.012, 0.52);
  soot(right, 1.8, 1.0, 1.2, 5.2, 0.012, 0.42);
  // ===== ПОТОЛОЧНЫЕ БАЛКИ: две тонкие поперечные + краевые, верх открыт =====
  const beams = new THREE.Group(); beams.name = 'beams'; root.add(beams);
  const mEndGrain = new THREE.MeshStandardMaterial({ map: endGrainTexture(lib.rng(808)), roughness: 0.72, metalness: 0 });
  const beamZ = [-4.1, 3.9];
  for (const z of beamZ) {
    addBox(beams, 13.44, 0.26, 0.20, mBeam, 0, 5.35, z, false, true);
    addBox(beams, 13.44, 0.026, 0.16, mFrame, 0, 5.217, z, false, true);
    for (const sx of [-1, 1]) {
      addBox(beams, 0.14, 0.32, 0.25, mFrame, sx * 6.74, 5.35, z, false, true);
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.24), mEndGrain);
      cap.position.set(sx * 6.667, 5.35, z); cap.rotation.y = -sx * Math.PI / 2; beams.add(cap);
    }
    for (const bx of [-5.3, 3.1]) {
      addBox(beams, 0.045, 0.295, 0.235, mIron, bx, 5.35, z, false, true);
      for (const sy of [5.43, 5.27]) addCyl(beams, 0.022, 0.024, 0.035, mIronDark, bx, sy, z + 0.13, 6, Math.PI / 2);
    }
  }
  for (const sx of [-1, 1]) {
    addBox(beams, 0.16, 0.16, 9.1, mBeam, sx * 6.42, 5.62, 0.05, false, true);      // краевой потолочный брус у стены
    addBox(beams, 0.13, 0.02, 9.1, mFrame, sx * 6.42, 5.532, 0.05, false, true);
    for (const z of [-2.4, 2.3]) addBox(beams, 0.185, 0.18, 0.05, mIron, sx * 6.42, 5.62, z, false, true);
    brace(beams, [sx * 6.78, 4.82, -4.1], [sx * 5.94, 5.23, -4.1], 0.13, 0.13, mBeam);
    addBox(beams, 0.09, 0.16, 0.18, mIron, sx * 6.74, 4.8, -4.1, false, true);
  }
  // ===== НАСТЕННЫЕ ЧАСЫ (19:40) =====
  const clock = new THREE.Group(); clock.name = 'clock'; clock.position.set(1.42, 4.08, -4.60); root.add(clock);
  const HY = 0.10;
  addCyl(clock, 0.30, 0.30, 0.035, mDark, 0, HY, 0.018, 32, Math.PI / 2);
  addCyl(clock, 0.283, 0.283, 0.105, mDoor, 0, HY, 0.055, 36, Math.PI / 2);
  addCyl(clock, 0.12, 0.12, 0.075, mDoor, 0, HY + 0.30, 0.045, 22, Math.PI / 2);
  addBox(clock, 0.44, 0.035, 0.085, mDoor, 0, HY + 0.245, 0.035, false, true);
  joint(clock, 0, HY + 0.388, 0.055, 0.028, mBrass);
  addCyl(clock, 0.012, 0.022, 0.05, mBrass, 0, HY + 0.43, 0.055, 10);
  for (const sx of [-1, 1]) {
    addCyl(clock, 0.038, 0.038, 0.03, mBrass, sx * 0.275, HY, 0.09, 16, Math.PI / 2);
    joint(clock, sx * 0.275, HY, 0.11, 0.02, mBrassDark);
  }
  const dialMat = new THREE.MeshStandardMaterial({ map: clockDialTexture(lib.rng(555)), roughness: 0.64 });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.236, 48), dialMat); dial.position.set(0, HY, 0.109); clock.add(dial);
  // гири-маятник в футляре
  addBox(clock, 0.27, 0.52, 0.07, mDoor, 0, -0.30, 0.035, false, true);
  for (const sx of [-1, 1]) addBox(clock, 0.045, 0.52, 0.09, mDoor, sx * 0.125, -0.30, 0.052, false, true);
  addBox(clock, 0.27, 0.05, 0.09, mDoor, 0, -0.055, 0.052, false, true);
  addBox(clock, 0.27, 0.06, 0.095, mDoor, 0, -0.535, 0.055, false, true);
  addBox(clock, 0.14, 0.36, 0.012, mDark, 0, -0.30, 0.075, false, false);
  const pend = new THREE.Group(); pend.position.set(0, -0.10, 0.088); clock.add(pend);
  rod(pend, 0, 0, 0, 0, -0.30, 0, 0.008, mBrassDark);
  addCyl(pend, 0.058, 0.058, 0.014, mBrass, 0, -0.30, 0, 20, Math.PI / 2);
  addTorus(pend, 0.066, 0.008, mBrassDark, 0, -0.30, 0, 0, 0, 0, 20);
  // стрелки
  const gh = new THREE.BoxGeometry(0.021, 0.105, 0.009); gh.translate(0, 0.036, 0);
  const gm = new THREE.BoxGeometry(0.013, 0.166, 0.009); gm.translate(0, 0.066, 0);
  const gs = new THREE.BoxGeometry(0.0055, 0.21, 0.006); gs.translate(0, 0.075, 0);
  const handMat = new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.5, metalness: 0.35 });
  const hourHand = new THREE.Mesh(gh, handMat); hourHand.position.set(0, HY, 0.118); hourHand.rotation.z = -((7 + 40 / 60) / 12) * TAU; clock.add(hourHand);
  const minHand = new THREE.Mesh(gm, handMat); minHand.position.set(0, HY, 0.122); minHand.rotation.z = -(40 / 60) * TAU; clock.add(minHand);
  const secHand = new THREE.Mesh(gs, mBrass); secHand.position.set(0, HY, 0.126); clock.add(secHand);
  joint(clock, 0, HY, 0.132, 0.023, mBrass);
  const clockGlassMat = new THREE.MeshStandardMaterial({ color: 0xb9cdd0, transparent: true, opacity: 0.1, roughness: 0.06, metalness: 0.1, depthWrite: false });
  const clockGlass = new THREE.Mesh(new THREE.CircleGeometry(0.241, 40), clockGlassMat); clockGlass.position.set(0, HY, 0.136); clockGlass.renderOrder = 2; clock.add(clockGlass);
  addTorus(clock, 0.252, 0.021, mBrass, 0, HY, 0.137, 0, 0, 0, 40);
  // ===== ГАЗОВЫЕ ТРУБЫ =====
  const pipes = new THREE.Group(); pipes.name = 'gas-pipes'; root.add(pipes);
  const PY = 4.95, PZ = -4.42, RP = 0.028;
  function coupling(ax, ay, az, bx, by, bz, t, r = 0.041, len = 0.11) {
    const px = ax + (bx - ax) * t, py = ay + (by - ay) * t, pz = az + (bz - az) * t;
    const d = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize();
    const c = addCyl(pipes, r, r, len, mIronDark, px, py, pz, 12);
    c.quaternion.setFromUnitVectors(UP, d);
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.003, 0.007, 6, 14), mIronDark);
      ring.position.set(px + d.x * s * len * 0.46, py + d.y * s * len * 0.46, pz + d.z * s * len * 0.46);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); pipes.add(ring);
    }
  }
  function valve(x, y, z, nx, ny, nz, r = 0.062) {
    joint(pipes, x, y, z, 0.044, mBrassDark);
    const n = new THREE.Vector3(nx, ny, nz).normalize();
    rod(pipes, x, y, z, x + n.x * 0.085, y + n.y * 0.085, z + n.z * 0.085, 0.016, mBrass);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const wx = x + n.x * 0.105, wy = y + n.y * 0.105, wz = z + n.z * 0.105;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 7, 22), mBrass);
    wheel.position.set(wx, wy, wz); wheel.quaternion.copy(q); pipes.add(wheel);
    for (let k = 0; k < 2; k += 1) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, r * 2.0, 6), mBrass);
      sp.position.set(wx, wy, wz);
      sp.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), k * Math.PI / 2));
      pipes.add(sp);
    }
    joint(pipes, wx, wy, wz, 0.019, mBrass);
  }
  function clampBack(x) {
    addBox(back, 0.11, 0.12, 0.022, mIron, x, PY - 0.005, 0.011, false, true);
    rod(pipes, x, PY, -4.585, x, PY, PZ, 0.016, mIron);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RP + 0.012, 0.011, 6, 16), mIron);
    ring.position.set(x, PY, PZ); ring.rotation.y = Math.PI / 2; pipes.add(ring);
  }
  function clampSide(sx, z) {
    addBox(root, 0.022, 0.12, 0.11, mIron, sx * 6.789, PY - 0.005, z, false, true);
    rod(pipes, sx * 6.778, PY, z, sx * 6.56, PY, z, 0.016, mIron);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RP + 0.012, 0.011, 6, 16), mIron);
    ring.position.set(sx * 6.56, PY, z); pipes.add(ring);
  }
  // магистрали: задняя, левая, правая
  rod(pipes, -6.56, PY, PZ, 6.56, PY, PZ, RP, mIronDark);
  rod(pipes, -6.56, PY, PZ, -6.56, PY, 4.3, RP, mIronDark);
  rod(pipes, 6.56, PY, PZ, 6.56, PY, 4.3, RP, mIronDark);
  for (const [x, z] of [[-6.56, PZ], [6.56, PZ], [-6.56, 4.3], [6.56, 4.3]]) joint(pipes, x, PY, z, RP * 1.45, mIronDark);
  for (const sx of [-1, 1]) {
    rod(pipes, sx * 6.56, PY, 4.3, sx * 6.56, 4.70, 4.3, RP, mIronDark);
    addCyl(pipes, 0.04, 0.04, 0.04, mBrassDark, sx * 6.56, 4.69, 4.3, 12);
    joint(pipes, sx * 6.56, 4.655, 4.3, 0.026, mBrass);
  }
  for (const x of [-5.4, -4.4, -2.1, -0.6, 1.5, 3.9, 5.5]) coupling(-6.56, PY, PZ, 6.56, PY, PZ, (x + 6.56) / 13.12);
  for (const z of [-3.35, -2.05, -0.35, 0.6, 2.35, 3.6]) coupling(-6.56, PY, PZ, -6.56, PY, 4.3, (z - PZ) / (4.3 - PZ));
  for (const z of [-3.3, -2.05, -0.35, 0.55, 2.2, 3.55]) coupling(6.56, PY, PZ, 6.56, PY, 4.3, (z - PZ) / (4.3 - PZ));
  for (const x of [-4.95, -1.7, 0.85, 2.55, 4.75]) clampBack(x);
  for (const z of [-3.9, -2.65, -1.0, 0.15, 2.0, 3.0]) clampSide(-1, z);
  for (const z of [-3.9, -1.0, 0.1, 2.7, 3.7]) clampSide(1, z);
  // вентили на магистралях
  valve(-3.6, PY, PZ, 0, 0, 1, 0.06);
  valve(-6.56, PY, 1.25, 1, 0, 0, 0.06);
  valve(6.56, PY, 1.55, -1, 0, 0, 0.06);
  // вертикальные стояки у стен
  rod(pipes, -6.56, PY, -1.6, -6.56, 1.32, -1.6, 0.026, mIronDark);
  joint(pipes, -6.56, PY, -1.6, 0.043, mIronDark);
  valve(-6.56, 2.08, -1.6, 1, 0, 0, 0.058);
  addCyl(pipes, 0.036, 0.04, 0.05, mBrassDark, -6.56, 1.29, -1.6, 12);
  joint(pipes, -6.56, 1.25, -1.6, 0.026, mBrass);
  coupling(-6.56, PY, -1.6, -6.56, 1.32, -1.6, 0.32, 0.038, 0.1);
  rod(pipes, 6.56, PY, -2.7, 6.56, 1.32, -2.7, 0.026, mIronDark);
  joint(pipes, 6.56, PY, -2.7, 0.043, mIronDark);
  valve(6.56, 2.08, -2.7, -1, 0, 0, 0.058);
  addCyl(pipes, 0.036, 0.04, 0.05, mBrassDark, 6.56, 1.29, -2.7, 12);
  joint(pipes, 6.56, 1.25, -2.7, 0.026, mBrass);
  coupling(6.56, PY, -2.7, 6.56, 1.32, -2.7, 0.32, 0.038, 0.1);
  // питание настенного бра по центральной стойке окна
  rod(pipes, -1.15, PY, PZ, -1.15, 3.93, PZ, 0.026, mIronDark);
  joint(pipes, -1.15, PY, PZ, 0.043, mIronDark);
  valve(-1.15, 4.56, PZ, 0, 0, 1, 0.05);
  rod(pipes, -1.15, 3.93, PZ, -1.15, 3.885, -4.545, 0.024, mIronDark);
  joint(pipes, -1.15, 3.93, PZ, 0.032, mIronDark);
  coupling(-1.15, PY, PZ, -1.15, 3.93, PZ, 0.52, 0.036, 0.09);
  // газовые рейлинги под потолком: от задней стены до передней балки, с отводами к рожкам
  for (const [lx, lz] of [[-3.0, 0.35], [0.2, 0.9], [4.6, 0.1]]) {
    rod(pipes, lx, PY, PZ, lx, 5.745, PZ, 0.026, mIronDark);
    joint(pipes, lx, PY, PZ, 0.043, mIronDark);
    joint(pipes, lx, 5.745, PZ, 0.037, mIronDark);
    rod(pipes, lx, 5.745, PZ, lx, 5.745, 3.95, 0.026, mIronDark);
    joint(pipes, lx, 5.745, lz, 0.035, mIronDark);
    rod(pipes, lx, 5.745, lz, lx, 5.705, lz, 0.024, mIronDark);
    addCyl(pipes, 0.035, 0.035, 0.04, mBrassDark, lx, 5.745, 3.95, 10, Math.PI / 2);
    coupling(lx, PY, PZ, lx, 5.745, PZ, 0.52, 0.036, 0.09);
    coupling(lx, 5.745, PZ, lx, 5.745, 3.95, 0.28, 0.035, 0.09);
    coupling(lx, 5.745, PZ, lx, 5.745, 3.95, 0.76, 0.035, 0.09);
    for (const hz of [-4.1, 3.9]) {           // подвес рейлинга к балке
      rod(pipes, lx, 5.49, hz, lx, 5.743, hz, 0.012, mIron);
      addBox(pipes, 0.075, 0.02, 0.07, mIron, lx, 5.495, hz, false, true);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.009, 6, 14), mIron);
      ring.position.set(lx, 5.745, hz); pipes.add(ring);
    }
  }
  // ===== ЧЕТЫРЕ ГАЗОВЫХ РОЖКА =====
  // точечные лампы без теней + 2 направленных SpotLight с тенями (3 shadow-пасса с луной)
  const lampDefs = [
    { id: 'wheel', x: -3.0, z: 0.35, phase: 0.7, intensity: 15, spot: 18, aim: [-3.25, 0.4], color: 0xffb673, dist: 12.5 },
    { id: 'center', x: 0.2, z: 0.9, phase: 2.1, intensity: 23, spot: 26, aim: [0.5, 0.55], color: 0xffbd7c, dist: 13.5 },
    { id: 'kiln', x: 4.6, z: 0.1, phase: 4.4, intensity: 26, color: 0xffb673, dist: 12.5 },
    { id: 'bench', x: -1.1, z: -4.27, phase: 3.3, intensity: 15, color: 0xffbd7c, dist: 9.5, sconce: true },
  ];
  const lampsGroup = new THREE.Group(); lampsGroup.name = 'lamps'; root.add(lampsGroup);
  const lampObjs = [];
  const glassWarm = new THREE.Color(0xffd49c), glassCold = new THREE.Color(0x4c4d47);
  const coreWarm = new THREE.Color(0xfff3d0), coreCold = new THREE.Color(0x1b150f);
  const mGlass = M.glassWarm.clone();
  mGlass.transparent = true; mGlass.opacity = 0.62; mGlass.depthWrite = false; mGlass.side = THREE.DoubleSide;
  const mCore = new THREE.MeshBasicMaterial({ color: 0xfff3d0, toneMapped: false });
  const v2 = (a) => new THREE.Vector2(a[0], a[1]);
  const globeGeo = new THREE.LatheGeometry([[0.055, 0], [0.11, 0.022], [0.15, 0.07], [0.17, 0.13], [0.168, 0.195], [0.145, 0.25], [0.106, 0.287], [0.079, 0.31], [0.072, 0.33]].map(v2), 28);
  const domeGeo = new THREE.LatheGeometry([[0.072, 0], [0.062, 0.026], [0.045, 0.05], [0.03, 0.064], [0.02, 0.088], [0.019, 0.108], [0.03, 0.122], [0.034, 0.138], [0.02, 0.158], [0.007, 0.172], [0, 0.18]].map(v2), 18);
  const collarGeo = new THREE.CylinderGeometry(0.078, 0.068, 0.05, 20);
  const ringGeo = new THREE.TorusGeometry(0.087, 0.012, 7, 24);
  const linkGeo = new THREE.TorusGeometry(0.027, 0.0065, 6, 12);
  const coreGeo = new THREE.SphereGeometry(0.036, 12, 8);
  const flameGeo = new THREE.ConeGeometry(0.02, 0.07, 8);
  function makeLamp(def) {
    const g = new THREE.Group(); g.name = 'lamp-' + def.id; g.position.set(def.x, 0, def.z); lampsGroup.add(g);
    const sc = !!def.sconce, s = sc ? 0.88 : 1;
    const gb = sc ? 3.30 : 4.12, topY = gb + 0.33 * s, cy = gb + 0.145 * s;
    const globe = new THREE.Mesh(globeGeo, mGlass); globe.position.y = gb; globe.scale.setScalar(s); globe.renderOrder = 6; g.add(globe);
    const core = new THREE.Mesh(coreGeo, mCore); core.position.y = cy; g.add(core);
    const flame = new THREE.Mesh(flameGeo, mCore); flame.position.y = cy + 0.055; g.add(flame);
    // латунный венчик, колпачок с навершием, три лапки
    addTorus(g, 0.087 * s, 0.012, mBrass, 0, topY + 0.008, 0, Math.PI / 2, 0, 0, 26);
    const collar = new THREE.Mesh(collarGeo, mBrass); collar.position.y = topY + 0.028; collar.scale.setScalar(s); g.add(collar);
    const dome = new THREE.Mesh(domeGeo, mBrass); dome.position.y = topY + 0.042; dome.scale.setScalar(s); g.add(dome);
    for (let k = 0; k < 3; k += 1) {
      const a = k * TAU / 3 + 0.55, ca = Math.cos(a), sa = Math.sin(a);
      const pts = [[0.078, topY + 0.03], [0.132, topY - 0.012], [0.162, gb + 0.21 * s], [0.17, gb + 0.14 * s]].map(([rr2, yy]) => [ca * rr2 * s, yy, sa * rr2 * s]);
      tube(g, pts, 0.0085, mBrass, 10);
    }
    // нижний финиал
    addCyl(g, 0.026, 0.033, 0.03, mBrass, 0, gb - 0.005, 0, 12);
    joint(g, 0, gb - 0.04, 0, 0.03, mBrass);
    addCyl(g, 0.011, 0.022, 0.045, mBrass, 0, gb - 0.092, 0, 10);
    joint(g, 0, gb - 0.12, 0, 0.019, mBrass);
    // газовый кран-барашек сбоку
    const tap = new THREE.Group(); tap.position.y = topY + 0.105; tap.rotation.y = def.phase * 0.7; g.add(tap);
    rod(tap, 0.025, 0, 0, 0.125, 0, 0, 0.011, mBrass);
    addTorus(tap, 0.024, 0.008, mBrass, 0.14, 0, 0, 0, 0, 0, 12);
    joint(tap, 0.125, 0, 0, 0.016, mBrass);
    if (!sc) {
      addCyl(g, 0.017, 0.023, 0.05, mBrass, 0, topY + 0.235, 0, 12);
      rod(g, 0, topY + 0.215, 0, 0, 5.27, 0, 0.0135, mIronDark);
      addCyl(g, 0.024, 0.024, 0.03, mBrass, 0, 4.93, 0, 12);
      addTorus(g, 0.028, 0.008, mBrass, 0, 4.93, 0, Math.PI / 2, 0, 0, 14);
      for (let i = 0; i < 7; i += 1) {
        const link = new THREE.Mesh(linkGeo, mIron);
        link.position.set(0, 5.275 + i * 0.056, 0);
        link.rotation.y = (i % 2 ? Math.PI / 2 : 0) + 0.35; link.rotation.x = 0.1;
        g.add(link);
      }
      addCyl(g, 0.095, 0.108, 0.032, mBrass, 0, 5.705, 0, 26);
      addTorus(g, 0.084, 0.012, mBrass, 0, 5.686, 0, Math.PI / 2, 0, 0, 26);
      addCyl(g, 0.048, 0.064, 0.05, mBrass, 0, 5.668, 0, 18);
      joint(g, 0, 5.635, 0, 0.028, mBrassDark);
    } else {
      // настенная латунная розетка на стойке окна и S-образная дужка
      addCyl(g, 0.086, 0.096, 0.036, mBrass, -0.05, 3.86, -0.245, 22, Math.PI / 2);
      addTorus(g, 0.094, 0.012, mBrass, -0.05, 3.86, -0.224, 0, 0, 0, 22);
      joint(g, -0.05, 3.86, -0.21, 0.038, mBrassDark);
      tube(g, [[-0.05, 3.9, -0.21], [0, 4.03, -0.1], [0.03, 4.03, 0.045], [0.02, 3.91, 0.085], [0, 3.8, 0.03], [0, 3.765, 0]], 0.023, mBrass, 26);
      const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.011, 6, 16, Math.PI * 1.45), mBrass);
      scroll.position.set(0.03, 3.985, 0.03); scroll.rotation.set(0.2, Math.PI / 2, 1.1); g.add(scroll);
      const scroll2 = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 6, 14, Math.PI * 1.3), mBrass);
      scroll2.position.set(-0.01, 3.9, 0.085); scroll2.rotation.set(0.4, Math.PI / 2, -0.6); g.add(scroll2);
    }
    // свет и ореолы (два слоя): PointLight без тени + SpotLight с тенью для двух ключевых ламп
    const light = new THREE.PointLight(def.color, def.intensity, def.dist, 2);
    light.position.set(0, sc ? 3.22 : 4.0, sc ? 0.1 : 0);
    g.add(light);
    const spots = [];
    if (def.spot) {
      const sp = new THREE.SpotLight(def.color, def.spot, def.dist + 1, 1.03, 0.72, 2);
      sp.position.set(0, sc ? 3.24 : 4.06, sc ? 0.1 : 0);
      sp.target.position.set(def.aim[0] - def.x, 0.15, def.aim[1] - def.z);
      sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024);
      sp.shadow.camera.near = 0.4; sp.shadow.camera.far = def.dist + 1;
      sp.shadow.bias = -0.0008; sp.shadow.normalBias = 0.022; sp.shadow.radius = 3;
      g.add(sp); g.add(sp.target);
      spots.push({ light: sp, base: def.spot });
    }
    const glows = [];
    const s1 = lib.glowSprite(0xffd08a, sc ? 0.95 : 1.15, 0.48); s1.position.set(0, cy, 0.02); g.add(s1); glows.push({ sprite: s1, base: 0.48 });
    const s2 = lib.glowSprite(0xffb55e, sc ? 1.9 : 2.55, 0.19); s2.position.set(0, cy, -0.01); g.add(s2); glows.push({ sprite: s2, base: 0.19 });
    const obj = { def, group: g, light, spots, glows, phase: def.phase, cy, gb };
    lampObjs.push(obj); return obj;
  }
  for (const d of lampDefs) makeLamp(d);
  // ===== ХОЛОДНЫЙ СВЕТ ОКНА, ЗАПОЛНЯЮЩИЙ СВЕТ, АТМОСФЕРА =====
  const moon = new THREE.DirectionalLight(0x8fb2d8, 2.3);
  moon.position.set(-1.82, 9.04, -12.83); moon.target.position.set(-0.75, 0, 0.3);
  moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -7.5; moon.shadow.camera.right = 7.5; moon.shadow.camera.top = 7.5; moon.shadow.camera.bottom = -7.5;
  moon.shadow.camera.near = 1; moon.shadow.camera.far = 30; moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.02; moon.shadow.radius = 2.5;
  moon.shadow.camera.updateProjectionMatrix();
  root.add(moon); root.add(moon.target);
  const hemi = new THREE.HemisphereLight(0xd9bd94, 0x2a3644, 0.34); root.add(hemi);
  const amb = new THREE.AmbientLight(0x33415a, 0.3); root.add(amb);
  const atmo = createAtmosphere(ctx, lampObjs.map((o) => ({ x: o.def.x, y: o.cy, z: o.def.z })));
  // ===== СТАТИКА → MERGED-МЕШИ ПО МАТЕРИАЛАМ (draw calls) =====
  // Анимируемое (стекло/фитиль/дверное стекло) остаётся на общих материалах; часы и лампы — в своих группах.
  function mergeScope(scope, skipRoots = []) {
    scope.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(scope.matrixWorld).invert();
    const buckets = new Map(), remove = [];
    const skipped = (o) => { for (let p = o; p; p = p.parent) if (skipRoots.includes(p)) return true; return false; };
    scope.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || skipped(o)) return;
      const key = o.material.uuid + '|' + (o.castShadow ? 1 : 0) + '|' + (o.receiveShadow ? 1 : 0) + '|' + o.renderOrder;
      let b = buckets.get(key);
      if (!b) { b = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, ro: o.renderOrder, geos: [] }; buckets.set(key, b); }
      b.geos.push(o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
      remove.push(o);
    });
    for (const b of buckets.values()) {
      const merged = b.geos.length > 1 ? mergeGeometries(b.geos, false) : b.geos[0];
      if (merged) {
        const m = new THREE.Mesh(merged, b.mat);
        m.castShadow = b.cast; m.receiveShadow = b.recv; m.renderOrder = b.ro; m.name = 'room-merged';
        scope.add(m);
      } else {
        for (const gm of b.geos) { const m = new THREE.Mesh(gm, b.mat); m.castShadow = b.cast; m.receiveShadow = b.recv; m.renderOrder = b.ro; scope.add(m); }
      }
    }
    for (const o of remove) if (o.parent) o.parent.remove(o);
  }
  mergeScope(lampsGroup);
  mergeScope(clock, [pend, secHand, hourHand, minHand]);
  mergeScope(root, [lampsGroup, clock, atmo.group]);
  // ===== ГАЗ: ПЕРЕКЛЮЧЕНИЕ, МЕРЦАНИЕ, ОБНОВЛЕНИЕ =====
  let gasTarget = ctx.state.gasOn === false ? 0 : 1;
  let gasLevel = gasTarget;
  ctx.state.gasOn = gasTarget === 1; ctx.state.gasCount = 4;
  function flicker(t, ph) {
    const f = 1 + 0.034 * Math.sin(t * 8.7 + ph) + 0.022 * Math.sin(t * 14.3 + ph * 2.1 + 1.3) + 0.014 * Math.sin(t * 3.1 + ph * 0.7);
    return Math.max(0.92, Math.min(1.06, f));
  }
  function setGas(on, announce = true) {
    on = !!on;
    if (ctx.state.gasOn === on) return;
    ctx.state.gasOn = on; ctx.state.gasCount = 4; gasTarget = on ? 1 : 0;
    if (ctx.refresh) ctx.refresh();
    if (announce && ctx.log) ctx.log(on ? 'Газ зажжён: четыре рожка заливают мастерскую янтарным светом.' : 'Газ погашен. Комната погружается в синие сумерки.');
  }
  const getGas = () => ctx.state.gasOn === true;

  function update(dt, t) {
    dt = Math.min(dt || 0.016, 0.05);
    gasLevel += (gasTarget - gasLevel) * Math.min(1, dt * 3.2);
    if (Math.abs(gasTarget - gasLevel) < 0.0015) gasLevel = gasTarget;
    const k = gasLevel;
    let fsum = 0;
    for (const o of lampObjs) {
      const f = flicker(t, o.phase); fsum += f;
      o.light.intensity = o.def.intensity * k * f;
      o.light.visible = k > 0.003;
      for (const sp of o.spots) { sp.light.intensity = sp.base * k * f; sp.light.visible = k > 0.003; }
      for (const gl of o.glows) gl.sprite.material.opacity = gl.base * (0.03 + 0.97 * k) * (0.72 + 0.28 * f);
    }
    const favg = fsum / lampObjs.length;
    mGlass.color.copy(glassCold).lerp(glassWarm, k);
    mGlass.emissiveIntensity = 0.03 + 1.0 * k * favg;
    mGlass.opacity = 0.22 + 0.37 * k;
    mCore.color.copy(coreCold).lerp(coreWarm, Math.min(1, k * 1.25 * favg));
    mFrost.emissiveIntensity = 0.14 + 0.42 * k;
    doorGlow.material.opacity = 0.05 + 0.18 * k + 0.015 * Math.sin(t * 1.7);
    winHalo.material.opacity = 0.11 + 0.025 * Math.sin(t * 0.7);
    // Стенные часы идут вместе с временем журнала: одна игровая минута = 25 с.
    const minutes = Number(ctx.state.clockMinutes) || 19 * 60 + 40;
    hourHand.rotation.z = -((minutes / 60) % 12 / 12) * TAU;
    minHand.rotation.z = -((minutes % 60) / 60) * TAU;
    secHand.rotation.z = -(minutes % 1) * TAU;
    pend.rotation.z = Math.sin(t * 2.05 + 0.6) * 0.075;
    if (ctx.state.gasOn === false && gasTarget !== 0) gasTarget = 0;
    else if (ctx.state.gasOn !== false && gasTarget !== 1) gasTarget = 1;
    atmo.setLevel(k); atmo.update(dt, t);
  }

  ctx.register({
    id: 'lamps', index: '07', eyebrow: 'СВЕТ · ГАЗЪ', title: 'Газовые рожки',
    lead: 'Четыре тёплых солнца под закопчённым потолком.',
    body: 'В 1896 году мастерскую освещал светильный газ: четыре рожка с латунными кранами и стеклянными колпаками под чугунными трубами. Газ горел неровно, коптил и дрожал от каждой сквозной струи, зато давал янтарный свет, при котором глина кажется живой. Зажгите или погасите газ — и комната сразу изменится.',
    icon: 'lamp', accent: '#f0b466', view: 'overview', anchor: new THREE.Vector3(0.2, 4.25, 0.9),
    group: lampsGroup, hit: [lampsGroup],
    getMeta: () => [['Рожков', '4'], ['Тяга', 'естественная'], ['Запас газа', 'до полуночи']],
    getStatus: () => (ctx.state.gasOn ? { label: 'Горят · 4 рожка', tone: 'good', progress: null } : { label: 'Погашены · синие сумерки', tone: 'idle', progress: null }),
    getAction: () => ({ label: ctx.state.gasOn ? 'Погасить газ' : 'Зажечь газ', hint: 'G', run: () => setGas(!ctx.state.gasOn) }),
  });

  return {
    update, setGas, getGas,
    lamps: lampObjs, materials: { mGlass, mCore, mFrost },
    dispose() { scene.remove(root); atmo.dispose(); },
  };
}
