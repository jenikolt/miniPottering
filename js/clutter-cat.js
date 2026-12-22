// miniPottering · clutter-cat.js
// Уголёк — рыжий полосатый кот-хранитель: плетёная корзинка-лежанка, подушка, плед, миска с водой.
// Экспорт: buildCat(ctx) → { group, hit, update, startPet, anchor }
import * as THREE from 'three';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const pulse = (t, a, d) => (t > a && t < a + d ? Math.sin(((t - a) / d) * Math.PI) : 0);
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = opts.anisotropy || 8;
  t.wrapS = opts.wrapS ?? THREE.RepeatWrapping; t.wrapT = opts.wrapT ?? THREE.ClampToEdgeWrapping;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.needsUpdate = true; return t;
}

// Полосатая шерсть: вертикальные полосы в UV (на теле — от хребта к бокам, на хвосте — кольца).
function furTexture(lib, { seed = 1, mode = 'body', stripes = 9 }) {
  const rng = lib.rng(seed);
  const W = 512, H = 512;
  return canvasTex(W, H, (c) => {
    const light = mode === 'tail' ? '#c97d3e' : '#cf8444';
    const base = '#b86a35', dark = '#6d3a1c', cream = '#e6c99f';
    const g = c.createLinearGradient(0, 0, 0, H);
    if (mode === 'tail') { g.addColorStop(0, light); g.addColorStop(0.45, base); g.addColorStop(1, '#a35c2d'); }
    else { g.addColorStop(0, light); g.addColorStop(0.3, base); g.addColorStop(0.62, base); g.addColorStop(0.72, cream); g.addColorStop(1, '#d6b587'); }
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i += 1) {
      const x = rng() * W, y = rng() * H, r = 24 + rng() * 70;
      const rg = c.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, hexA(rng() < 0.5 ? '#e0a260' : '#8e4d25', 0.13)); rg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Полосы
    const yTop = (mode === 'tail' ? 0.02 : 0.025) * H;
    const yBot = (mode === 'tail' ? 0.99 : mode === 'head' ? 0.47 : 0.64) * H;
    const sw = (mode === 'tail' ? 0.62 : mode === 'head' ? 0.52 : 0.58) * (W / stripes) * 0.5;
    for (let s = 0; s < stripes; s += 1) {
      const cu = s + 0.5 + (rng() - 0.5) * 0.24;
      const top = yTop + rng() * H * 0.035, bot = yBot - rng() * H * (0.03 + (mode === 'tail' ? 0.0 : 0.09));
      const ph = rng() * 6.28, wobA = 0.07 * (W / stripes);
      for (const off of [-1, 0, 1]) {
        const cx = (cu + off * stripes) * (W / stripes) * 0; // заглушка не нужна
        const bx = (cu * (W / stripes)) + off * W;
        const N = 26;
        const half = (t) => { const taper = Math.pow(Math.sin(Math.PI * clamp01(t * 0.93 + 0.035)), 0.55); return sw * taper * (1 - 0.22 * t); };
        c.beginPath();
        for (let i = 0; i <= N; i += 1) { const t = i / N; const y = lerp(top, bot, t); const x = bx + Math.sin(t * 6.4 + ph) * wobA - half(t); if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }
        for (let i = N; i >= 0; i -= 1) { const t = i / N; const y = lerp(top, bot, t); const x = bx + Math.sin(t * 6.4 + ph) * wobA + half(t); c.lineTo(x, y); }
        c.closePath();
        const sg = c.createLinearGradient(0, top, 0, bot);
        sg.addColorStop(0, hexA(dark, 0.92)); sg.addColorStop(0.5, hexA(dark, 0.86)); sg.addColorStop(0.82, hexA(dark, 0.5)); sg.addColorStop(1, hexA(dark, 0));
        c.fillStyle = sg; c.fill();
        // тёмная сердцевина полосы
        c.strokeStyle = hexA('#4d2712', 0.32); c.lineWidth = 2.2; c.beginPath();
        for (let i = 0; i <= 12; i += 1) { const t = i / 12; const y = lerp(top + 8, lerp(top, bot, 0.72), t); const x = bx + Math.sin(t * 4.1 + ph) * wobA * 0.7; if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.stroke();
      }
    }
    // Шерстинки
    const cols = [light, base, dark, '#e2aa6c', '#a55c2c', '#f0c88e'];
    c.lineCap = 'round';
    for (let i = 0; i < 2600; i += 1) {
      const x = rng() * W, y = rng() * H, len = 3 + rng() * 11, a = (rng() - 0.5) * 0.55;
      c.strokeStyle = hexA(cols[Math.floor(rng() * cols.length)], 0.06 + rng() * 0.15);
      c.lineWidth = 0.6 + rng() * 1.3;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.sin(a) * 1.5, y + len * 0.5, x + Math.sin(a) * len, y + Math.cos(a) * len); c.stroke();
    }
    c.lineCap = 'butt';
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

// Ткань в клетку для подушки/пледа.
function woolTexture(lib, { seed = 5, base = '#8a3530', band = '#5a2323', line = '#d2a25f', accent = '#414f42', cells = 4, weave = 'twill' }) {
  const rng = lib.rng(seed);
  return canvasTex(256, 256, (c, W, H) => {
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    const cell = W / cells;
    for (let i = 0; i < cells; i += 1) {
      const p = i * cell;
      c.fillStyle = hexA(band, 0.5); c.fillRect(p + cell * 0.22, 0, cell * 0.3, H); c.fillRect(0, p + cell * 0.22, W, cell * 0.3);
      c.fillStyle = hexA(accent, 0.55); c.fillRect(p + cell * 0.58, 0, cell * 0.1, H); c.fillRect(0, p + cell * 0.58, W, cell * 0.1);
      c.fillStyle = hexA(line, 0.72); c.fillRect(p + cell * 0.2, 0, 2, H); c.fillRect(0, p + cell * 0.2, W, 2);
      c.fillRect(p + cell * 0.56, 0, 1.6, H); c.fillRect(0, p + cell * 0.56, W, 1.6);
      c.fillStyle = hexA(line, 0.5); c.fillRect(p + cell * 0.86, 0, 1.4, H); c.fillRect(0, p + cell * 0.86, W, 1.4);
    }
    // переплетение и ворс
    for (let i = 0; i < 1300; i += 1) {
      const x = rng() * W, y = rng() * H, horiz = weave === 'twill' ? ((i + Math.floor(x / 3)) % 2 === 0) : i % 2 === 0;
      c.strokeStyle = hexA(rng() < 0.5 ? '#f4deb0' : '#1c0e0c', 0.05 + rng() * 0.12); c.lineWidth = 0.7 + rng();
      c.beginPath(); c.moveTo(x, y); if (horiz) c.lineTo(x + 5 + rng() * 7, y + (rng() - 0.5) * 1.5); else c.lineTo(x + (rng() - 0.5) * 1.5, y + 5 + rng() * 7); c.stroke();
    }
    const vg = c.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(255,230,190,.08)'); vg.addColorStop(1, 'rgba(10,6,4,.18)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, repeat: [2, 2] });
}

function plateTexture(lib) {
  const rng = lib.rng(77);
  return canvasTex(256, 128, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#e2bb77'); g.addColorStop(0.48, '#c3944e'); g.addColorStop(1, '#8a612c');
    c.fillStyle = g; c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.47, H * 0.44, 0, 0, Math.PI * 2); c.fill();
    c.lineWidth = 5; c.strokeStyle = '#6e4a1f'; c.stroke(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,232,180,.55)';
    c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.43, H * 0.375, 0, 0, Math.PI * 2); c.stroke();
    for (const x of [36, W - 36]) { c.fillStyle = '#6e4a1f'; c.beginPath(); c.arc(x, H / 2, 5.5, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,235,190,.7)'; c.beginPath(); c.arc(x - 1.5, H / 2 - 1.5, 2, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#3a2712'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'italic 600 36px "Palatino Linotype", Georgia, serif';
    c.fillText('Уголёк', W / 2, H / 2 - 4);
    c.font = '500 13px Georgia, serif'; c.fillStyle = 'rgba(58,39,18,.82)'; c.fillText('Х Р А Н И Т Е Л Ь', W / 2, H / 2 + 27);
    for (let i = 0; i < 30; i += 1) { c.strokeStyle = hexA(rng() < 0.5 ? '#fff0c8' : '#3a2712', 0.1); c.lineWidth = 1; const x = rng() * W, y = rng() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8, y + (rng() - 0.5) * 3); c.stroke(); }
  }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function taperedTube(curve, t0, t1, r0, r1, segs = 22, radial = 9) {
  const cps = []; for (let k = 0; k <= 10; k += 1) cps.push(curve.getPoint(lerp(t0, t1, k / 10)));
  const sub = new THREE.CatmullRomCurve3(cps, false, 'catmullrom', 0.5);
  const frames = sub.computeFrenetFrames(segs, false);
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs, P = sub.getPointAt(t), r = lerp(r0, r1, t), N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radial; j += 1) {
      const a = (j / radial) * Math.PI * 2, cx = Math.cos(a), sx = Math.sin(a);
      pos.push(P.x + r * (cx * N.x + sx * B.x), P.y + r * (cx * N.y + sx * B.y), P.z + r * (cx * N.z + sx * B.z)); uvs.push(t, j / radial);
    }
  }
  for (let i = 0; i < segs; i += 1) for (let j = 0; j < radial; j += 1) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildCat(ctx) {
  const { lib, state } = ctx;
  const root = new THREE.Group(); root.name = 'clutter:cat';
  const basket = new THREE.Group(); basket.position.set(2.65, 0, -2.45); basket.rotation.y = 0.10; root.add(basket);
  const hit = [];

  // ---------- материалы ----------
  const furBody = new THREE.MeshStandardMaterial({ map: furTexture(lib, { seed: 101, mode: 'body', stripes: 9 }), roughness: 0.94, metalness: 0 });
  const furHead = new THREE.MeshStandardMaterial({ map: furTexture(lib, { seed: 211, mode: 'head', stripes: 7 }), roughness: 0.94, metalness: 0 });
  const furTail = new THREE.MeshStandardMaterial({ map: furTexture(lib, { seed: 307, mode: 'tail', stripes: 10 }), roughness: 0.94, metalness: 0 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xe6c99f, roughness: 0.96, metalness: 0 });
  const creamWarm = new THREE.MeshStandardMaterial({ color: 0xe9cfa6, roughness: 0.95, metalness: 0 });
  const earFurMat = new THREE.MeshStandardMaterial({ color: 0xbb6d35, roughness: 0.94, metalness: 0 });
  const darkFurMat = new THREE.MeshStandardMaterial({ color: 0x6d3a1c, roughness: 0.95, metalness: 0 });
  const earPinkMat = new THREE.MeshStandardMaterial({ color: 0xd48a80, roughness: 0.72, metalness: 0 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xd47d76, roughness: 0.38, metalness: 0.02 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x33200f, roughness: 0.62, metalness: 0 });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xf5ead6, roughness: 0.8, metalness: 0, emissive: 0x6b5c46, emissiveIntensity: 0.45 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xdc9c3a, roughness: 0.2, metalness: 0.1, emissive: 0xffa53a, emissiveIntensity: 0.42 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x120d09 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5a2f20, roughness: 0.62, metalness: 0.05 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xd0a04c, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.3 });

  // ---------- корзинка-лежанка ----------
  const wickMat = lib.mats.wicker.clone(); wickMat.map = lib.texRepeat(lib.textures.wicker, 3.6, 1.0); wickMat.side = THREE.DoubleSide; wickMat.color.set(0xffe1b8); wickMat.roughness = 0.88;
  const wickDark = lib.mats.wickerDark.clone(); wickDark.map = lib.texRepeat(lib.textures.wicker, 3.6, 1.0); wickDark.side = THREE.DoubleSide; wickDark.color.set(0xa07f57); wickDark.roughness = 0.9;
  const wickInner = lib.mats.wicker.clone(); wickInner.map = lib.texRepeat(lib.textures.wicker, 3.0, 0.8); wickInner.side = THREE.DoubleSide; wickInner.color.set(0xb28d61); wickInner.roughness = 0.92;
  const ropeMat = new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 5, 1), color: 0xcdb07c, roughness: 0.98 });

  const wallProfile = [[0.245, 0.022], [0.305, 0.034], [0.338, 0.085], [0.362, 0.15], [0.379, 0.205], [0.387, 0.236]].map(([r, y]) => new THREE.Vector2(r, y));
  const wall = new THREE.Mesh(new THREE.LatheGeometry(wallProfile, 48), wickMat); wall.scale.z = 0.9; wall.castShadow = false; wall.receiveShadow = true; basket.add(wall);
  const innerProfile = [[0.378, 0.238], [0.366, 0.225], [0.35, 0.16], [0.325, 0.09], [0.285, 0.05], [0.24, 0.042]].map(([r, y]) => new THREE.Vector2(r, y));
  const innerWall = new THREE.Mesh(new THREE.LatheGeometry(innerProfile, 40), wickInner); innerWall.scale.z = 0.9; innerWall.receiveShadow = true; basket.add(innerWall);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.29, 0.05, 36), wickDark); base.position.y = 0.025; base.scale.z = 0.9; base.castShadow = false; basket.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.384, 0.043, 10, 52), wickMat);
  rim.rotation.x = Math.PI / 2; rim.scale.set(1, 0.9, 1); rim.position.y = 0.24; rim.castShadow = true; rim.receiveShadow = true; basket.add(rim); hit.push(rim, wall);
  const rimBraid = new THREE.Mesh(new THREE.TorusGeometry(0.394, 0.017, 7, 52), ropeMat);
  rimBraid.rotation.x = Math.PI / 2; rimBraid.scale.set(1, 0.9, 1); rimBraid.position.y = 0.213; basket.add(rimBraid);
  const weaveRingA = new THREE.Mesh(new THREE.TorusGeometry(0.354, 0.009, 6, 48), wickDark);
  weaveRingA.rotation.x = Math.PI / 2; weaveRingA.scale.set(1, 0.9, 1); weaveRingA.position.y = 0.12; basket.add(weaveRingA);
  const weaveRingB = new THREE.Mesh(new THREE.TorusGeometry(0.376, 0.008, 6, 48), ropeMat);
  weaveRingB.rotation.x = Math.PI / 2; weaveRingB.scale.set(1, 0.9, 1); weaveRingB.position.y = 0.176; basket.add(weaveRingB);
  const ribGeo = new THREE.CylinderGeometry(0.0075, 0.0095, 0.212, 6);
  for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * Math.PI * 2 + 0.07;
    const rib = new THREE.Mesh(ribGeo, i % 2 ? wickDark : wickMat);
    rib.position.set(Math.cos(a) * 0.334, 0.128, Math.sin(a) * 0.9 * 0.328);
    rib.rotation.z = -0.31 * Math.cos(a); rib.rotation.x = 0.31 * Math.sin(a); basket.add(rib);
  }

  // Подушка (бордовая клетка) с золотистым кантом
  const cushionTex = woolTexture(lib, { seed: 5, base: '#8a3530', band: '#55201f', line: '#d6a765', accent: '#3f4a44', cells: 4 });
  const cushionMat = new THREE.MeshStandardMaterial({ map: cushionTex, roughness: 1, metalness: 0 });
  const cushion = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 20), cushionMat); cushion.scale.set(0.318, 0.086, 0.286); cushion.position.set(0, 0.158, 0.006); cushion.receiveShadow = true; basket.add(cushion); hit.push(cushion);
  const piping = new THREE.Mesh(new THREE.TorusGeometry(0.294, 0.011, 6, 52), new THREE.MeshStandardMaterial({ color: 0xc9a05c, roughness: 0.72, metalness: 0.12 }));
  piping.rotation.x = Math.PI / 2 + 0.06; piping.scale.set(1, 0.9, 1); piping.position.y = 0.168; basket.add(piping);

  // Плед (оливковая клетка), перекинут через задний борт
  const blanketTex = woolTexture(lib, { seed: 9, base: '#6b6a3c', band: '#3f4d42', line: '#d8b877', accent: '#9c5634', cells: 4, weave: 'twill' });
  const blanketMat = new THREE.MeshStandardMaterial({ map: blanketTex, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  const prof = [[-0.185, 0.262], [-0.25, 0.29], [-0.315, 0.306], [-0.365, 0.3], [-0.398, 0.27], [-0.408, 0.225], [-0.398, 0.165], [-0.372, 0.1], [-0.35, 0.05], [-0.338, 0.028]].map(([z, y]) => new THREE.Vector3(0, y, z));
  const bCurve = new THREE.CatmullRomCurve3(prof);
  {
    const NU = 20, NV = 22, pos = [], uvs = [], idx = [];
    for (let j = 0; j <= NV; j += 1) {
      const v = j / NV, p = bCurve.getPoint(v), widen = 1 + 0.12 * Math.min(1, v * 1.7);
      for (let i = 0; i <= NU; i += 1) {
        const u = i / NU, x = (u - 0.5) * 0.47 * widen;
        const fold = (Math.sin(u * Math.PI * 3.1 + 0.5) * 0.019 + Math.sin(u * Math.PI * 5.7 + 1.2) * 0.008) * (0.28 + 0.72 * v);
        pos.push(x, p.y + fold - 0.012 * v, p.z - 0.01 * v + Math.cos(u * Math.PI * 3.1 + 0.5) * 0.009 * (0.3 + 0.7 * v));
        uvs.push(u, v);
      }
    }
    for (let j = 0; j < NV; j += 1) for (let i = 0; i < NU; i += 1) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
    const blank = new THREE.Mesh(g, blanketMat); blank.castShadow = false; blank.receiveShadow = true;
    const bg = new THREE.Group(); bg.position.set(0.0, 0, 0.01); bg.rotation.y = 2.13; bg.add(blank); basket.add(bg); hit.push(blank);
    // бахрома по свисающему краю
    const frGeo = new THREE.CylinderGeometry(0.0032, 0.0048, 0.056, 5);
    const frMat = new THREE.MeshStandardMaterial({ color: 0xd9bf8a, roughness: 0.96 });
    for (let i = 0; i < 15; i += 1) {
      const u = (i + 0.5) / 15, x = (u - 0.5) * 0.47 * 1.12;
      const f = new THREE.Mesh(frGeo, frMat); f.position.set(x, 0.016 - 0.004 * Math.sin(u * 7), -0.342 + Math.cos(u * 9.7) * 0.007);
      f.rotation.z = Math.sin(u * 5.3) * 0.22; f.rotation.x = 0.16; bg.add(f);
    }
  }

  // Именная латунная табличка на борту
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture(lib), transparent: true, alphaTest: 0.3, roughness: 0.4, metalness: 0.62, side: THREE.DoubleSide, envMapIntensity: 1.25, emissive: 0x2a1c0c, emissiveIntensity: 0.3 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.0825), plateMat); plate.position.set(0.03, 0.168, 0.398); plate.rotation.x = -0.34; basket.add(plate); hit.push(plate);

  // ---------- кот ----------
  const SPH = new THREE.SphereGeometry(1, 26, 18);
  const ball = (mat, sx, sy, sz, x, y, z, parent, shadow = false) => { const m = new THREE.Mesh(SPH, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = false; parent.add(m); return m; };
  const tube = (pts, radius, mat, seg = 12, parent) => { const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))); const m = new THREE.Mesh(new THREE.TubeGeometry(cv, seg, radius, 6, false), mat); parent.add(m); return m; };

  const catRoot = new THREE.Group(); catRoot.position.set(0.012, 0.224, 0.022); catRoot.rotation.y = -0.17; basket.add(catRoot);
  const breathG = new THREE.Group(); breathG.userData.dyn = true; catRoot.add(breathG);
  const torso = ball(furBody, 0.205, 0.152, 0.215, 0.02, 0.132, -0.085, breathG, true);
  const chest = ball(furBody, 0.182, 0.148, 0.172, -0.012, 0.135, 0.062, breathG, true);
  const haunch = ball(furBody, 0.116, 0.125, 0.155, 0.158, 0.104, -0.078, breathG, false); haunch.rotation.y = -0.18;
  ball(furBody, 0.125, 0.102, 0.105, 0.0, 0.188, 0.092, breathG, false); // пушистая шея
  ball(creamMat, 0.084, 0.076, 0.062, 0.0, 0.172, 0.182, breathG, false); // светлая грудка-жабо
  ball(creamMat, 0.048, 0.046, 0.042, -0.052, 0.16, 0.168, breathG, false); ball(creamMat, 0.048, 0.046, 0.042, 0.052, 0.16, 0.168, breathG, false);
  ball(creamMat, 0.04, 0.036, 0.036, 0.0, 0.115, 0.202, breathG, false);
  // задняя лапа с белым носочком
  const hindPaw = new THREE.Group(); hindPaw.position.set(0.2, 0.045, 0.062); hindPaw.rotation.y = -0.46; breathG.add(hindPaw);
  ball(furBody, 0.054, 0.04, 0.09, 0, 0, 0, hindPaw); ball(creamMat, 0.046, 0.034, 0.034, 0, 0.0, 0.068, hindPaw);
  // передние лапки
  const pawL = new THREE.Group(); pawL.userData.dyn = true; pawL.position.set(-0.082, 0.052, 0.21); pawL.rotation.y = 0.17; catRoot.add(pawL);
  ball(furBody, 0.052, 0.04, 0.09, 0, 0, 0, pawL); ball(creamMat, 0.046, 0.035, 0.034, 0, 0.0, 0.07, pawL);
  for (const s of [-1, 1]) tube([[0.015 * s, 0.032, 0.086], [0.016 * s, 0.02, 0.1], [0.013 * s, 0.008, 0.107]], 0.0021, darkFurMat, 5, pawL);
  const pawR = new THREE.Group(); pawR.userData.dyn = true; pawR.position.set(0.086, 0.052, 0.2); pawR.rotation.y = -0.13; catRoot.add(pawR);
  ball(furBody, 0.052, 0.04, 0.09, 0, 0, 0, pawR); ball(creamMat, 0.046, 0.035, 0.034, 0, 0.0, 0.07, pawR);
  for (const s of [-1, 1]) tube([[0.015 * s, 0.032, 0.086], [0.016 * s, 0.02, 0.1], [0.013 * s, 0.008, 0.107]], 0.0021, darkFurMat, 5, pawR);
  hit.push(torso, chest, haunch, pawL.children[0], pawR.children[0]);

  // Хвост: обёрнут вокруг тела, тёмный кончик
  const tailPivot = new THREE.Group(); tailPivot.userData.dyn = true; tailPivot.position.set(0.055, 0.078, -0.268); catRoot.add(tailPivot);
  const tailCurve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.14, -0.006, 0.006], [0.24, -0.016, 0.118], [0.26, -0.022, 0.268], [0.215, -0.026, 0.413], [0.11, -0.026, 0.523], [-0.01, -0.024, 0.578], [-0.102, -0.016, 0.572]].map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
  const tailMain = new THREE.Mesh(taperedTube(tailCurve, 0, 0.79, 0.048, 0.0425, 34, 10), furTail); tailMain.castShadow = true; tailPivot.add(tailMain); hit.push(tailMain);
  const tailTip = new THREE.Mesh(taperedTube(tailCurve, 0.77, 1.0, 0.0438, 0.035, 12, 10), darkFurMat); tailPivot.add(tailTip);
  const tailEnd = tailCurve.getPoint(1); ball(darkFurMat, 0.0355, 0.0355, 0.0355, tailEnd.x, tailEnd.y, tailEnd.z, tailPivot);

  // Голова на шарнире
  const headPivot = new THREE.Group(); headPivot.userData.dyn = true; headPivot.position.set(0, 0.208, 0.108); catRoot.add(headPivot);
  const skull = ball(furHead, 0.147, 0.128, 0.136, 0, 0.058, 0.072, headPivot, true); hit.push(skull);
  ball(furHead, 0.056, 0.06, 0.052, -0.112, 0.036, 0.106, headPivot); ball(furHead, 0.056, 0.06, 0.052, 0.112, 0.036, 0.106, headPivot); // пухлые бока
  ball(creamMat, 0.058, 0.047, 0.048, -0.081, 0.022, 0.142, headPivot); ball(creamMat, 0.058, 0.047, 0.048, 0.081, 0.022, 0.142, headPivot); // кремовые щёчки
  ball(creamWarm, 0.045, 0.038, 0.038, -0.033, 0.02, 0.19, headPivot); ball(creamWarm, 0.045, 0.038, 0.038, 0.033, 0.02, 0.19, headPivot); // усы-подушечки
  ball(creamMat, 0.04, 0.028, 0.032, 0, -0.005, 0.184, headPivot); // подбородок
  ball(creamWarm, 0.031, 0.041, 0.027, 0, 0.056, 0.186, headPivot); // переносица
  // носик и ротик
  ball(noseMat, 0.027, 0.021, 0.017, 0, 0.05, 0.226, headPivot); ball(noseMat, 0.011, 0.013, 0.01, 0, 0.038, 0.224, headPivot);
  tube([[0, 0.035, 0.236], [0, 0.028, 0.238], [0, 0.021, 0.233]], 0.0022, lineMat, 6, headPivot);
  for (const s of [-1, 1]) tube([[0, 0.022, 0.233], [0.012 * s, 0.012, 0.232], [0.028 * s, 0.011, 0.224], [0.036 * s, 0.018, 0.212]], 0.0024, lineMat, 10, headPivot);
  // усики-лунки
  for (const s of [-1, 1]) for (const [x, y] of [[0.05, 0.034], [0.062, 0.026], [0.052, 0.014]]) ball(darkFurMat, 0.0042, 0.0034, 0.003, x * s, y, 0.223, headPivot);
  // усы
  for (const s of [-1, 1]) {
    const r0 = [0.052 * s, 0.03, 0.218];
    tube([r0, [0.108 * s, 0.05, 0.224], [0.176 * s, 0.058, 0.202], [0.236 * s, 0.048, 0.168]], 0.0019, whiskerMat, 14, headPivot);
    tube([r0, [0.112 * s, 0.032, 0.226], [0.187 * s, 0.03, 0.206], [0.252 * s, 0.014, 0.174]], 0.0019, whiskerMat, 14, headPivot);
    tube([r0, [0.106 * s, 0.012, 0.224], [0.172 * s, 0.0, 0.208], [0.228 * s, -0.022, 0.182]], 0.0018, whiskerMat, 14, headPivot);
    tube([[0.04 * s, 0.128, 0.166], [0.07 * s, 0.176, 0.16], [0.104 * s, 0.206, 0.142]], 0.0015, whiskerMat, 8, headPivot);
    tube([[0.03 * s, 0.134, 0.172], [0.05 * s, 0.18, 0.17], [0.072 * s, 0.214, 0.158]], 0.0014, whiskerMat, 8, headPivot);
  }
  // ушки
  const ears = [];
  for (const s of [-1, 1]) {
    const ear = new THREE.Group(); ear.userData.dyn = true; ear.position.set(0.088 * s, 0.138, 0.05); ear.rotation.z = -s * 0.27; ear.rotation.x = -0.07; ear.rotation.y = s * 0.2; headPivot.add(ear);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.152, 18, 1), earFurMat); outer.position.y = 0.068; outer.scale.z = 0.52; outer.castShadow = true; ear.add(outer);
    ball(earFurMat, 0.074, 0.052, 0.044, 0, 0.012, 0.002, ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.049, 0.086, 14, 1), earPinkMat); inner.position.set(0, 0.052, 0.02); inner.rotation.x = -0.24; inner.scale.z = 0.36; ear.add(inner);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.044, 12, 1), new THREE.MeshStandardMaterial({ color: 0x7b431f, roughness: 0.95 })); tip.position.set(0, 0.134, 0); tip.scale.z = 0.5; ear.add(tip);
    ear.userData.side = s; ears.push(ear); hit.push(outer);
  }
  // глаза: закрытые дуги + янтарные глаза для пробуждения
  const eyes = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(0.061 * s, 0.088, 0.193); eg.rotation.y = 0.4 * s; headPivot.add(eg);
    const closed = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0054, 6, 20, 2.45), lineMat); closed.rotation.z = -Math.PI / 2 - 2.45 / 2; closed.position.set(0, 0.004, 0.005); closed.scale.y = 0.72; eg.add(closed);
    const lash = new THREE.Mesh(new THREE.CylinderGeometry(0.0021, 0.0034, 0.022, 5), lineMat); lash.position.set(0.031 * s, -0.011, 0.005); lash.rotation.z = 1.05 * s; eg.add(lash);
    const openG = new THREE.Group(); openG.userData.dyn = true; eg.add(openG);
    ball(amberMat, 0.038, 0.036, 0.017, 0, 0.002, 0.004, openG);
    ball(pupilMat, 0.014, 0.03, 0.01, 0, 0.002, 0.016, openG);
    ball(glintMat, 0.0075, 0.0075, 0.006, 0.011, 0.014, 0.022, openG);
    ball(glintMat, 0.0034, 0.0034, 0.003, -0.011, -0.008, 0.023, openG);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0058, 6, 20, 2.2), lineMat); lid.rotation.z = (Math.PI - 2.2) / 2; lid.position.set(0, 0.004, 0.013); openG.add(lid);
    closed.userData.dyn = lash.userData.dyn = true;
    eyes.push({ closed, lash, openG, side: s });
  }
  // ошейник с бубенцом
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 8, 28), leatherMat); collar.rotation.x = Math.PI / 2 - 0.22; collar.position.set(0, 0.004, 0.028); collar.scale.set(1.06, 1, 0.95); headPivot.add(collar);
  const bell = ball(bellMat, 0.021, 0.022, 0.021, 0.03, -0.024, 0.132, headPivot, false);
  ball(pupilMat, 0.012, 0.0024, 0.004, 0.03, -0.033, 0.1505, headPivot); ball(pupilMat, 0.0024, 0.008, 0.004, 0.03, -0.029, 0.1508, headPivot);
  const bellRing = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0026, 5, 12), bellMat); bellRing.position.set(0.03, -0.006, 0.128); bellRing.rotation.x = 0.5; headPivot.add(bellRing);
  hit.push(ears[0].children[0], bell);

  // тёплое свечение и мурлыканье (один локальный источник без теней)
  const purrLight = new THREE.PointLight(0xffa85c, 0.35, 2.3, 2); purrLight.position.set(0.1, 0.56, 0.26); basket.add(purrLight);
  const glow = lib.glowSprite(0xffb35e, 1.0, 0.0); glow.position.set(0.07, 0.38, 0.24); basket.add(glow);

  // ---------- миска с водой ----------
  const bowlG = new THREE.Group(); bowlG.position.set(2.24, 0, -2.075); bowlG.rotation.y = 0.35; root.add(bowlG);
  const terra = new THREE.MeshStandardMaterial({ color: 0xa96545, roughness: 0.8, metalness: 0.01, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.03 });
  const bowlProfile = [[0.032, 0], [0.085, 0], [0.104, 0.012], [0.134, 0.04], [0.142, 0.064], [0.134, 0.069], [0.12, 0.048], [0.09, 0.028], [0.05, 0.022], [0, 0.021]].map(([r, y]) => new THREE.Vector2(r, y));
  const bowlMesh = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 30), terra); bowlMesh.castShadow = false; bowlMesh.receiveShadow = true; bowlG.add(bowlMesh);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.1365, 0.0045, 6, 32), lib.makeGlaze(0xb27b36, { roughness: 0.32, clearcoat: 0.65 })); band.rotation.x = Math.PI / 2; band.position.y = 0.048; bowlG.add(band);
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x2a5262, roughness: 0.05, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.3, transparent: true, opacity: 0.94 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.123, 32), waterMat); water.rotation.x = -Math.PI / 2; water.position.y = 0.054; bowlG.add(water);
  const glint = new THREE.Mesh(new THREE.RingGeometry(0.066, 0.08, 22, 1, 0.5, 1.25), new THREE.MeshBasicMaterial({ color: 0xbcd6e0, transparent: true, opacity: 0.34, depthWrite: false })); glint.rotation.x = -Math.PI / 2; glint.position.y = 0.0552; bowlG.add(glint);
  const glint2 = new THREE.Mesh(new THREE.CircleGeometry(0.014, 14), new THREE.MeshBasicMaterial({ color: 0xd7e9f2, transparent: true, opacity: 0.38, depthWrite: false })); glint2.rotation.x = -Math.PI / 2; glint2.position.set(-0.035, 0.0554, 0.04); bowlG.add(glint2);

  // ---------- анимация ----------
  let petT = 99;
  const startPet = () => { petT = 0; };
  function update(dt, elapsed) {
    petT += dt;
    const awake = smooth(0.15, 1.12, petT) * (1 - smooth(4.05, 5.2, petT));
    let eyesOpen = smooth(0.42, 1.0, petT) * (1 - smooth(3.85, 4.55, petT));
    const stretch = smooth(1.2, 2.05, petT) * (1 - smooth(2.75, 3.5, petT));
    const purrPulse = smooth(0.28, 1.1, petT) * (1 - smooth(4.0, 5.15, petT));
    const basePurr = state.catPetted && petT > 4.9 ? 0.22 : 0;
    const purr = Math.max(purrPulse, basePurr);
    if (petT > 1.72 && petT < 1.87) eyesOpen *= 0.1; else if (petT > 2.6 && petT < 2.72) eyesOpen *= 0.12;
    const breath = Math.sin(elapsed * 1.55);
    const vib = purr * Math.sin(elapsed * Math.PI * 2 * 27);
    // дыхание и потягивание
    breathG.scale.set(1 + 0.011 * breath, 1 + 0.021 * breath, 1 + 0.008 * breath + 0.026 * stretch);
    breathG.position.set(0.0016 * vib, 0.0012 * vib + 0.0014 * breath, 0.012 * stretch);
    pawL.position.z = 0.21 + 0.03 * stretch; pawR.position.z = 0.2 + 0.02 * stretch;
    pawL.position.x = -0.082 - 0.008 * stretch; pawR.position.x = 0.086 + 0.008 * stretch;
    // голова
    const nod = Math.sin(petT * 2.05 + 0.3) * 0.045 * awake;
    headPivot.position.set(0.0012 * vib, 0.208 + 0.009 * awake + 0.0016 * breath, 0.108 + 0.008 * awake - 0.01 * stretch);
    headPivot.rotation.x = 0.075 - 0.3 * awake + nod + 0.05 * stretch + 0.012 * Math.sin(elapsed * 1.55 - 0.7);
    headPivot.rotation.y = -0.09 - 0.15 * awake + 0.1 * awake * Math.sin(petT * 1.35 + 0.4) + 0.016 * Math.sin(elapsed * 0.42);
    headPivot.rotation.z = 0.115 - 0.1 * awake + 0.06 * awake * Math.sin(petT * 1.15 + 0.7) + 0.012 * Math.sin(elapsed * 0.33 + 1.1);
    // уши: подёргивание во сне, настороженность при поглаживании
    const twR = pulse((elapsed + 0.7) % 5.3, 0, 0.34), twL = pulse((elapsed + 3.2) % 7.1, 0, 0.3);
    const perk = awake * (1 - 0.35 * stretch);
    ears[0].rotation.z = 0.27 - 0.13 * perk + 0.24 * twL; ears[0].rotation.x = -0.1 - 0.06 * perk;
    ears[1].rotation.z = -0.27 + 0.13 * perk - 0.24 * twR; ears[1].rotation.x = -0.1 - 0.06 * perk;
    ears[1].rotation.y = 0.08 + 0.12 * twR;
    // хвост
    const flick = pulse((elapsed + 1.4) % 4.7, 0, 0.55);
    tailPivot.rotation.y = 0.028 * Math.sin(elapsed * 0.8) + 0.008 * Math.sin(elapsed * 2.3 + 1) - 0.09 * awake + 0.1 * awake * Math.sin(petT * 3.1 + 0.5) + 0.1 * flick * (1 - 0.6 * awake) + basePurr * 0.06 * Math.sin(elapsed * 2.1);
    tailPivot.rotation.x = 0.03 * Math.sin(elapsed * 0.9) - 0.07 * awake + 0.05 * stretch + 0.02 * Math.sin(elapsed * 0.6 + 2);
    tailPivot.rotation.z = 0.02 * Math.sin(elapsed * 0.5 + 0.7);
    // глаза
    for (const e of eyes) {
      const open = clamp01(eyesOpen * (e.side > 0 ? 0.92 : 1));
      e.closed.visible = open < 0.96; e.lash.visible = open < 0.8;
      e.closed.scale.y = 0.72 * (1 - 0.78 * open); e.closed.scale.x = 1 + 0.05 * open;
      e.closed.position.y = 0.004 - 0.004 * open; e.lash.position.y = -0.011 + 0.006 * open;
      e.openG.visible = open > 0.04; e.openG.scale.set(0.82 + 0.18 * open, Math.max(0.06, open), 1);
    }
    // мурлыканье: тёплый пульс
    const pulseWarm = 0.78 + 0.22 * Math.sin(elapsed * 6.4);
    purrLight.intensity = 0.38 + purr * 1.75 * pulseWarm;
    glow.material.opacity = purr * (0.24 + 0.09 * Math.sin(elapsed * 6.4));
    const gs = 0.92 + 0.1 * Math.sin(elapsed * 6.4); glow.scale.set(gs, gs, 1);
    waterMat.envMapIntensity = 2.2 + 0.18 * Math.sin(elapsed * 0.9); glint.rotation.z = 0.25 + 0.1 * Math.sin(elapsed * 0.4);
  }
  return { group: root, hit, update, startPet, basket, anchor: new THREE.Vector3(2.65, 0.62, -2.45), getPetT: () => petT };
}
