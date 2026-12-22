// miniPottering · props-glaze.js
// Стол с большой ёмкостью глазури: крок, глазурь, лопатка, крышка, пигменты, пробники,
// книга рецептов, чашка с кистью, тряпка. Анимация размешивания 2 с (state.glazeStirred).
import * as THREE from 'three';
import { createVessel } from './ceramics.js';

const TAU = Math.PI * 2;
const SERIF = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';

export function createGlazeTable(ctx, u) {
  const { lib, state } = ctx;
  const T = lib.textures, M = lib.mats;
  const group = new THREE.Group(); group.name = 'props-glaze'; ctx.scene.add(group);
  const hit = [];
  const H = (m) => { hit.push(m); return m; };
  const rng = lib.rng(707);
  const sm = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

  // ===========================================================================
  // 1. СТОЛ
  // ===========================================================================
  const oak = M.woodMid, oakDark = M.woodDark;
  const oakLight = M.woodLight.clone(); oakLight.color.setHex(0xcdb58f);
  const TX = 0.55, TZ = 0.60;
  for (let i = 0; i < 4; i += 1) {
    const z = 0.2225 + i * 0.2512;
    H(u.box(group, i % 2 ? oak : oakLight, 1.46, 0.06, 0.246, TX, 0.82 + (i % 2 ? 0.0015 : 0), z, { cast: true, receive: true }));
  }
  for (const x of [-0.195, 1.295]) u.box(group, oakDark, 0.05, 0.062, 1.0, x, 0.82, TZ, { receive: true });
  // ножки, царги, нижняя полка
  for (const x of [-0.145, 1.245]) for (const z of [0.2, 1.0]) {
    H(u.box(group, oakDark, 0.068, 0.79, 0.068, x, 0.395, z, { cast: z === 1.0, receive: true }));
  }
  for (const z of [0.236, 0.964]) u.box(group, oakDark, 1.26, 0.125, 0.04, TX, 0.72, z, { cast: z === 0.236, receive: true });
  for (const x of [-0.145, 1.245]) u.box(group, oakDark, 0.04, 0.125, 0.8, x, 0.72, TZ, {});
  for (const z of [0.33, 0.56, 0.79]) u.box(group, oak, 1.2, 0.03, 0.215, TX, 0.2, z, { receive: true });
  for (const x of [-0.145, 1.245]) u.box(group, oakDark, 0.045, 0.055, 0.8, x, 0.16, TZ, {});
  // ящик с латунной ручкой-кольцом и филёнка
  {
    const dy = 0.72;
    u.box(group, oakDark, 0.60, 0.155, 0.026, TX, dy, 0.992, {});
    H(u.box(group, oakLight, 0.49, 0.112, 0.026, TX, dy, 1.004, {}));
    u.cyl(group, M.brass, 0.024, 0.024, 0.01, 14, TX, dy + 0.012, 1.021, { rx: Math.PI / 2 });
    u.sph(group, M.brass, 0.013, TX, dy + 0.004, 1.026, {});
    u.torus(group, M.brass, 0.037, 0.0065, TX, dy - 0.036, 1.021, { rs: 6, ts: 22 });
  }

  // ===========================================================================
  // 2. КРОК С ГЛАЗУРЬЮ
  // ===========================================================================
  const PX = 0.24, PZ = 0.56, PY = 0.85;
  const pot = new THREE.Group(); pot.name = 'glaze-pot'; pot.position.set(PX, PY, PZ); group.add(pot);
  const PROFILE = [
    [0, 0], [0.2, 0], [0.235, 0.012], [0.26, 0.05], [0.3, 0.12], [0.338, 0.24], [0.358, 0.36], [0.36, 0.4],
    [0.352, 0.48], [0.334, 0.55], [0.31, 0.62], [0.298, 0.665], [0.303, 0.69], [0.318, 0.706], [0.326, 0.718],
    [0.312, 0.727], [0.292, 0.718], [0.28, 0.695], [0.28, 0.66], [0.288, 0.61], [0.3, 0.55], [0.295, 0.48],
    [0.284, 0.42], [0.262, 0.32], [0.22, 0.22], [0.15, 0.13], [0.07, 0.085], [0, 0.075],
  ];
  const OUTER_N = 18, OUTER_FRAC = (OUTER_N - 1) / (PROFILE.length - 1);
  const LIQ_Y = 0.55, LIQ_R = 0.297;
  function radiusAt(y) { for (let i = 1; i < OUTER_N; i += 1) { const a = PROFILE[i - 1], b = PROFILE[i]; if (y <= b[1]) return a[0] + (b[0] - a[0]) * ((y - a[1]) / Math.max(0.0001, b[1] - a[1])); } return 0.32; }

  // --- роспись крока: светлый черепок, тёмный венчик, кобальтовая полоса
  const potTex = u.canvasTexture(1024, 512, (g, w, h) => {
    const r = lib.rng(707);
    const rimY = Math.round((1 - OUTER_FRAC) * h);
    // внутренность: тёмная бирюзовая полива, подтёки
    const ig = g.createLinearGradient(0, 0, 0, rimY); ig.addColorStop(0, '#143b37'); ig.addColorStop(0.55, '#1c504a'); ig.addColorStop(0.86, '#2a665d'); ig.addColorStop(1, '#1f514a');
    g.fillStyle = ig; g.fillRect(0, 0, w, rimY + 2);
    for (let i = 0; i < 42; i += 1) { const x = r() * w, len = 16 + r() * 120; const gr = g.createLinearGradient(0, rimY, 0, rimY - len); gr.addColorStop(0, 'rgba(' + (r() > 0.5 ? '96,168,152' : '8,32,29') + ',' + (0.08 + r() * 0.18) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, rimY - len, 4 + r() * 22, len); }
    for (let i = 0; i < 14; i += 1) { const x = r() * w, len = 12 + r() * 46; g.fillStyle = 'rgba(7,28,26,' + (0.25 + r() * 0.35) + ')'; g.beginPath(); g.ellipse(x, rimY + len * 0.35, 3 + r() * 6, len * 0.5, 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 420; i += 1) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '200,238,226' : '5,24,22') + ',' + (0.04 + r() * 0.12) + ')'; g.beginPath(); g.arc(r() * w, r() * rimY, 0.7 + r() * 2.2, 0, TAU); g.fill(); }
    // внешняя поверхность
    g.fillStyle = '#ceb994'; g.fillRect(0, rimY, w, h - rimY);
    for (let i = 0; i < 40; i += 1) { const x = r() * w, y = rimY + r() * (h - rimY), rad = 20 + r() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(' + (r() > 0.5 ? '150,118,72' : '245,231,200') + ',' + (0.05 + r() * 0.1) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    const band = (y0, y1, col, amp) => { g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= w; x += 14) g.lineTo(x, y0 + Math.sin(x * 0.017 + y0 * 0.3) * amp); for (let x = w; x >= 0; x -= 14) g.lineTo(x, y1 + Math.sin(x * 0.021 + y1 * 0.4) * amp); g.closePath(); g.fillStyle = col; g.fill(); };
    band(rimY - 2, rimY + 30, '#2f231c', 3);
    band(rimY + 34, rimY + 42, '#b89a63', 2);
    band(rimY + 48, rimY + 66, '#2c4d70', 3);
    band(rimY + 70, rimY + 75, '#7f633a', 1.5);
    // свободный кобальтовый мазок и капли под ним
    g.strokeStyle = '#2c4d70'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); for (let x = 0; x <= w; x += 10) { const y = rimY + 108 + Math.sin(x * 0.028) * 11 + Math.sin(x * 0.011 + 1.2) * 6; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
    for (let k = 0; k < 16; k += 1) { const x = k * 64 + 28; g.fillStyle = '#2c4d70'; g.beginPath(); g.ellipse(x, rimY + 132 + Math.sin(k * 1.7) * 5, 6, 10 + Math.sin(k) * 3, 0.1, 0, TAU); g.fill(); }
    // ряд «тюльпанов»: три лепестка и охра в сердцевине
    for (let k = 0; k < 8; k += 1) {
      const cx = k * 128 + 56, cy = rimY + 186;
      g.fillStyle = '#2c4d70'; for (const a of [-0.62, 0, 0.62]) { g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); g.ellipse(0, -18, 9, 24, 0, 0, TAU); g.fill(); g.restore(); }
      g.fillStyle = '#b68a49'; g.beginPath(); g.arc(cx, cy + 2, 7, 0, TAU); g.fill();
      g.strokeStyle = '#2c4d70'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy + 12); g.quadraticCurveTo(cx + 10, cy + 30, cx + 2, cy + 44); g.stroke();
      g.fillStyle = '#2c4d70'; g.beginPath(); g.ellipse(cx - 16, cy + 36, 5, 11, -0.6, 0, TAU); g.fill(); g.beginPath(); g.ellipse(cx + 19, cy + 38, 5, 11, 0.6, 0, TAU); g.fill();
    }
    g.strokeStyle = '#2c4d70'; g.lineWidth = 4; g.beginPath(); for (let x = 0; x <= w; x += 10) { const y = rimY + 252 + Math.sin(x * 0.03 + 0.7) * 5; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
    band(h - 78, h - 68, '#b89a63', 2); band(h - 66, h, '#33261f', 3);
    for (let i = 0; i < 6; i += 1) { const x = 60 + r() * (w - 120); g.fillStyle = 'rgba(44,77,112,' + (0.3 + r() * 0.3) + ')'; g.beginPath(); g.ellipse(x, rimY + 78, 2 + r() * 2, 8 + r() * 14, 0, 0, TAU); g.fill(); }
    // ручная неровность и крапины
    for (let i = 0; i < 90; i += 1) { g.fillStyle = 'rgba(' + (r() > 0.55 ? '60,40,24' : '245,232,205') + ',' + (0.025 + r() * 0.06) + ')'; g.fillRect(r() * w, rimY + r() * (h - rimY), 2 + r() * 16, 8 + r() * 60); }
    for (let i = 0; i < 1300; i += 1) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '52,34,20' : '250,240,220') + ',' + (0.04 + r() * 0.12) + ')'; g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 2.0, 0, TAU); g.fill(); }
    const vg = g.createLinearGradient(0, rimY, 0, h); vg.addColorStop(0, 'rgba(30,18,10,0.18)'); vg.addColorStop(0.35, 'rgba(255,240,210,0.05)'); vg.addColorStop(1, 'rgba(30,18,10,0.3)'); g.fillStyle = vg; g.fillRect(0, rimY, w, h - rimY);
  }, { name: 'glaze-pot-paint' });
  const potMat = new THREE.MeshPhysicalMaterial({ map: potTex, roughness: 0.3, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.17, envMapIntensity: 0.95, side: THREE.DoubleSide });
  const potBody = u.lathe(pot, potMat, PROFILE, 44, 0, 0, 0, { cast: true, receive: true, name: 'glaze-pot-body' });
  potBody.rotation.y = Math.PI; H(potBody);
  // валик по венчику — матовый черепок
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x92704f, roughness: 0.96, metalness: 0, bumpMap: T.bumpPlaster, bumpScale: 0.05 });
  H(u.torus(pot, rimMat, 0.315, 0.028, 0, 0.72, 0, { rx: Math.PI / 2, rs: 8, ts: 40, cast: true }));
  // ручки-ухваты
  const handleMat = lib.makeGlaze(0x2a4a6c, { roughness: 0.3, clearcoat: 0.64 });
  for (const s of [-1, 1]) {
    u.tube(pot, handleMat, [[s * 0.335, 0.545, 0], [s * 0.432, 0.585, 0], [s * 0.478, 0.512, 0], [s * 0.432, 0.43, 0], [s * 0.33, 0.452, 0]], 0.026, 18, 7, false, { cast: true });
  }

  // --- этикетка «ГЛАЗУРЬ · ОЛОВО · СВИНЕЦЪ» по дуге крока ---------------------
  {
    const tex = u.canvasTexture(512, 360, (g, w, h) => {
      const r = lib.rng(71); g.fillStyle = '#d8c49c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 34; i += 1) { const x = r() * w, y = r() * h, rad = 16 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(120,92,54,' + (0.05 + r() * 0.1) + ')'); gr.addColorStop(1, 'rgba(120,92,54,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      g.strokeStyle = '#674f30'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 1.6; g.strokeRect(22, 22, w - 44, h - 44);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#6a5233'; if ('letterSpacing' in g) g.letterSpacing = '4px'; g.font = '600 22px ' + SERIF; g.fillText('ТИХIЙ КРУГЪ · ЗАРЯДЬЕ', w / 2, 54);
      g.fillStyle = '#261b11'; if ('letterSpacing' in g) g.letterSpacing = '8px'; g.font = '700 92px ' + SERIF; g.fillText('ГЛАЗУРЬ', w / 2 + 4, 134);
      g.strokeStyle = '#6c5232'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(78, 188); g.lineTo(w - 78, 188); g.stroke();
      g.fillStyle = '#2e2317'; if ('letterSpacing' in g) g.letterSpacing = '3px'; g.font = '600 38px ' + SERIF; g.fillText('ОЛОВО · СВИНЕЦЪ', w / 2, 226);
      g.fillStyle = '#5c4629'; if ('letterSpacing' in g) g.letterSpacing = '2px'; g.font = 'italic 500 27px ' + SERIF; g.fillText('рецептъ № 7 · тёмная бирюза', w / 2, 278);
      g.fillStyle = '#4a3821'; if ('letterSpacing' in g) g.letterSpacing = '3px'; g.font = '600 20px ' + SERIF; g.fillText('ДВА ВЕДРА · ОКТЯБРЬ 1896', w / 2, 322);
    }, { name: 'glaze-pot-label' });
    const segT = 20, segY = 4, a0 = 0.17 - 0.44, a1 = 0.17 + 0.44, y0 = 0.30, y1 = 0.525;
    const pos = [], uv = [], idx = [];
    for (let iy = 0; iy <= segY; iy += 1) for (let it = 0; it <= segT; it += 1) { const tt = it / segT, ang = a0 + (a1 - a0) * tt, yy = y0 + (y1 - y0) * (iy / segY), rr = radiusAt(yy) + 0.006; pos.push(Math.sin(ang) * rr, yy, Math.cos(ang) * rr); uv.push(tt, iy / segY); }
    for (let iy = 0; iy < segY; iy += 1) for (let it = 0; it < segT; it += 1) { const a = iy * (segT + 1) + it, b = a + 1, c = a + segT + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); lg.setIndex(idx); lg.computeVertexNormals();
    const lm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 });
    pot.add(new THREE.Mesh(lg, lm));
  }

  // --- поверхность глазури: вращающаяся текстура разводов ----------------------
  const swirlTex = u.canvasTexture(512, 512, (g, w, h) => {
    const r = lib.rng(909); const cx = w / 2, cy = h / 2, R = w / 2;
    const bg = g.createRadialGradient(cx, cy, 8, cx, cy, R); bg.addColorStop(0, '#4ba89b'); bg.addColorStop(0.55, '#3b9288'); bg.addColorStop(0.86, '#2b7b73'); bg.addColorStop(1, '#1c5d58');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let a = 0; a < 5; a += 1) for (let pass = 0; pass < 3; pass += 1) {
      g.beginPath(); for (let rr = 8; rr < R * 0.97; rr += 6) { const ang = a * 1.2566 + pass * 0.14 + rr * 0.021 + Math.sin(rr * 0.05 + a) * 0.16; const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr; if (rr === 8) g.moveTo(x, y); else g.lineTo(x, y); }
      g.strokeStyle = pass === 0 ? 'rgba(176,236,224,0.25)' : pass === 1 ? 'rgba(15,66,62,0.3)' : 'rgba(228,251,241,0.12)'; g.lineWidth = pass === 0 ? 12 + r() * 9 : pass === 1 ? 9 + r() * 7 : 4 + r() * 4; g.stroke();
    }
    for (let i = 0; i < 170; i += 1) { const rad = 20 + r() * 210, ang = r() * TAU; g.strokeStyle = 'rgba(' + (r() > 0.5 ? '190,240,228' : '16,64,60') + ',' + (0.06 + r() * 0.13) + ')'; g.lineWidth = 1 + r() * 3; g.beginPath(); g.arc(cx, cy, rad, ang, ang + 0.12 + r() * 0.35); g.stroke(); }
    for (let i = 0; i < 46; i += 1) { const rad = r() * R * 0.84, ang = r() * TAU; g.fillStyle = 'rgba(214,246,238,' + (0.16 + r() * 0.28) + ')'; g.beginPath(); g.arc(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 1.5 + r() * 4, 0, TAU); g.fill(); }
    const cg = g.createRadialGradient(cx, cy, 0, cx, cy, 82); cg.addColorStop(0, 'rgba(13,54,51,0.5)'); cg.addColorStop(1, 'rgba(13,54,51,0)'); g.fillStyle = cg; g.fillRect(0, 0, w, h);
    const eg = g.createRadialGradient(cx, cy, R * 0.74, cx, cy, R); eg.addColorStop(0, 'rgba(8,40,38,0)'); eg.addColorStop(1, 'rgba(8,40,38,0.58)'); g.fillStyle = eg; g.fillRect(0, 0, w, h);
  }, { name: 'glaze-swirl' });
  const liquidMat = new THREE.MeshPhysicalMaterial({ map: swirlTex, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.65, emissive: 0x0c312d, emissiveIntensity: 0.4 });
  const liquid = u.disc(pot, liquidMat, LIQ_R, 56, 0, LIQ_Y, 0, { name: 'glaze-surface' }); liquid.userData.dyn = true; H(liquid);
  const liquidBaseRot = 0.6; liquid.rotation.y = liquidBaseRot;
  H(u.torus(pot, lib.makeGlaze(0x1d5650, { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 }), 0.298, 0.007, 0, LIQ_Y + 0.001, 0, { rx: Math.PI / 2, rs: 6, ts: 56 }));
  // кольца-рябь
  const ringGeo = new THREE.RingGeometry(0.88, 1.0, 56); ringGeo.rotateX(-Math.PI / 2);
  const ripples = [];
  for (const delay of [0.04, 0.25, 0.47]) {
    const rm = new THREE.MeshBasicMaterial({ color: 0xb6ebe0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(ringGeo, rm); mesh.position.set(0, LIQ_Y + 0.006, 0); mesh.visible = false; mesh.renderOrder = 3; mesh.userData.dyn = true; pot.add(mesh); ripples.push({ mesh, delay, dur: 0.5 });
  }
  // пузырьки
  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xcdf3e9, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.62, depthWrite: false, envMapIntensity: 1.4, emissive: 0x4e9d8f, emissiveIntensity: 0.22 });
  const bubbles = [];
  for (let i = 0; i < 6; i += 1) {
    const mesh = new THREE.Mesh(u.sphGeo(1, 10, 8), bubbleMat); const ang = rng() * TAU, rad = 0.05 + rng() * 0.19, size = 0.011 + rng() * 0.013;
    mesh.position.set(Math.cos(ang) * rad, LIQ_Y + 0.004, Math.sin(ang) * rad); mesh.scale.setScalar(0.0001); mesh.visible = false; mesh.renderOrder = 4; pot.add(mesh);
    mesh.userData.dyn = true; bubbles.push({ mesh, start: 0.05 + i * 0.13, dur: 0.34, size });
  }
  // капли, слетающие с лопатки
  const dropMat = new THREE.MeshPhysicalMaterial({ color: 0x8ed8c9, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.86, envMapIntensity: 1.3 });
  const drops = [];
  for (let i = 0; i < 4; i += 1) {
    const mesh = new THREE.Mesh(u.sphGeo(1, 8, 6), dropMat); mesh.visible = false; mesh.renderOrder = 4; pot.add(mesh);
    mesh.userData.dyn = true; drops.push({ mesh, start: 0.18 + i * 0.165, dur: 0.26, ax: (rng() - 0.5) * 0.24, az: (rng() - 0.5) * 0.16, size: 0.009 + rng() * 0.006 });
  }

  // --- деревянная лопатка/весло, воткнутая в глазурь ---------------------------
  const PAD_Z = -0.2, PAD_X = 0.05;
  const paddle = new THREE.Group(); paddle.userData.dyn = true; paddle.position.set(0, 0.72, 0); paddle.rotation.set(PAD_X, 0.2, PAD_Z); pot.add(paddle);
  {
    const wood = oakLight;
    u.cyl(paddle, wood, 0.015, 0.018, 0.52, 10, 0, 0.14, 0, {});
    u.cyl(paddle, wood, 0.023, 0.017, 0.2, 10, 0, 0.47, 0, {});
    u.sph(paddle, wood, 0.027, 0, 0.585, 0, {});
    const bg = new THREE.ExtrudeGeometry(u.roundRect(0.105, 0.25, 0.035), { depth: 0.016, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 2, curveSegments: 4, steps: 1 });
    bg.translate(0, 0, -0.008); bg.computeVertexNormals(); bg.clearGroups();
    const blade = new THREE.Mesh(bg, wood); blade.position.set(0, -0.225, 0); paddle.add(blade);
    // мокрое пятно глазури на лопатке
    const stainMat = lib.makeGlaze(0x2e7f76, { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
    u.box(paddle, stainMat, 0.092, 0.15, 0.002, 0, -0.27, 0.0095, {});
    H(blade); hit.push(paddle.children[0]); hit.push(paddle.children[1]);
  }

  // --- крышка с латунным кольцом (прислонена к кроку) --------------------------
  const lid = new THREE.Group(); lid.name = 'glaze-lid'; group.add(lid);
  {
    const cream = lib.makeGlaze(0xceba95, { roughness: 0.3, clearcoat: 0.62, clearcoatRoughness: 0.2 });
    const pts = [[0.318, 0.0], [0.322, 0.012], [0.315, 0.026], [0.30, 0.032], [0.26, 0.041], [0.20, 0.053], [0.12, 0.066], [0.05, 0.074], [0.0, 0.077]];
    const dome = u.lathe(lid, cream, pts, 34, 0, 0, 0, { cast: true, receive: true }); dome.material.side = THREE.DoubleSide;
    u.cyl(lid, M.clayFired, 0.318, 0.318, 0.014, 34, 0, 0.004, 0, {});
    u.torus(lid, handleMat, 0.278, 0.006, 0, 0.0355, 0, { rx: Math.PI / 2, rs: 6, ts: 40 });
    // латунная ручка-кольцо
    u.cyl(lid, M.brass, 0.04, 0.048, 0.012, 16, 0, 0.083, 0, {});
    u.cyl(lid, M.brass, 0.014, 0.018, 0.024, 10, 0, 0.098, 0, {});
    u.torus(lid, M.brass, 0.058, 0.0105, 0, 0.124, 0.0, { rx: Math.PI / 2, rs: 8, ts: 24 });
    u.sph(lid, M.brass, 0.015, 0, 0.112, 0.055, {});
    lid.scale.setScalar(0.92); lid.position.set(0.74, 1.1, 0.42); lid.rotation.set(0.1, 0.16, 0.53);
    H(dome); hit.push(lid.children[0]);
  }

  // ===========================================================================
  // 3. ПРЕДМЕТЫ НА СТОЛЕ: банки пигментов, лоток пробников, книга, чашка, тряпка
  // ===========================================================================
  function bendPlane(w, h, seg, rad) {
    const g = new THREE.PlaneGeometry(w, h, seg, 1); const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const x = p.getX(i); p.setZ(i, Math.sqrt(Math.max(0.0001, rad * rad - x * x)) - rad + 0.0025); }
    g.computeVertexNormals(); return g;
  }
  // --- четыре стеклянные банки с пигментами ---
  const glassJar = M.glassClear.clone(); glassJar.opacity = 0.3; glassJar.side = THREE.DoubleSide; glassJar.depthWrite = false;
  const corkMat = new THREE.MeshStandardMaterial({ color: 0x9c7a50, roughness: 0.95, bumpMap: T.bumpPlaster, bumpScale: 0.05 });
  const PIGS = [['КОБАЛЬТ', 0x2c4d84], ['МАРГАНЕЦ', 0x543844], ['ОХРА', 0xc0903f], ['ОЛОВО', 0xd6cfbc]];
  PIGS.forEach(([name, col], i) => {
    const jar = new THREE.Group(); jar.position.set(0.70 + i * 0.16, PY, 0.965); jar.rotation.y = (i - 1.5) * 0.05; group.add(jar);
    u.cyl(jar, glassJar, 0.052, 0.052, 0.15, 22, 0, 0.075, 0, {});
    const pm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, metalness: 0.01 });
    u.lathe(jar, pm, [[0, 0], [0.044, 0], [0.044, 0.07], [0.038, 0.082], [0.02, 0.089], [0, 0.091]], 18, 0, 0, 0, {});
    u.cyl(jar, i % 2 ? corkMat : M.tin, 0.056, 0.056, 0.024, 18, 0, 0.162, 0, {});
    const lt = lib.labelTexture([name], { width: 300, height: 112, bg: '#dccaa4', fg: '#2b2016', border: '#7d5f37', padding: 10, fontSize: 44, weight: 700, letterSpacing: 0.5, textureWidth: 300 });
    const lm = new THREE.Mesh(bendPlane(0.082, 0.032, 8, 0.054), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.9, emissive: 0xffffff, emissiveMap: lt, emissiveIntensity: 0.14 }));
    lm.position.set(0, 0.083, 0.054); jar.add(lm);
    hit.push(jar.children[0], jar.children[3]);
  });
  // --- лоток с шестью глазурными пробниками ---
  {
    const tx = 1.215, tz = 0.445;
    u.box(group, oakDark, 0.21, 0.014, 0.57, tx, 0.857, tz, { receive: true });
    for (const zz of [tz - 0.285, tz + 0.285]) u.box(group, oak, 0.21, 0.028, 0.02, tx, 0.866, zz, {});
    const glazes = [0x2b4d77, 0x2f8b82, 0x7c8844, 0xc39a46, 0x55343b, 0xe0d3b4];
    let k = 0;
    for (const xx of [tx - 0.048, tx + 0.048]) for (const zz of [tz - 0.19, tz, tz + 0.19]) {
      const gm = lib.makeGlaze(glazes[k], { roughness: 0.18, clearcoat: 0.88, clearcoatRoughness: 0.08 });
      const med = u.cyl(group, gm, 0.043, 0.043, 0.013, 22, xx, 0.871, zz, {}); med.rotation.y = k * 1.1; H(med);
      k += 1;
    }
  }

  // --- раскрытая книга рецептов «Рецептъ № 7» ---
  const book = new THREE.Group(); book.name = 'recipe-book'; book.position.set(-0.07, 0.852, 0.985); book.rotation.y = -0.06; group.add(book);
  {
    const paperBase = (g, w, h, seed) => {
      const r = lib.rng(seed); const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ebdebd'); gr.addColorStop(0.5, '#e2d2ac'); gr.addColorStop(1, '#d3bf95'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 36; i += 1) { const x = r() * w, y = r() * h, rad = 18 + r() * 88; const rg = g.createRadialGradient(x, y, 0, x, y, rad); rg.addColorStop(0, 'rgba(' + (r() > 0.5 ? '138,106,64' : '255,246,222') + ',' + (0.04 + r() * 0.09) + ')'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (let i = 0; i < 210; i += 1) { g.strokeStyle = 'rgba(' + (r() > 0.5 ? '120,92,54' : '255,246,220') + ',' + (0.04 + r() * 0.07) + ')'; g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + 8 + r() * 32, y + (r() - 0.5) * 5); g.stroke(); }
      return r;
    };
    const txt = (g, s, x, y, size, o = {}) => { g.font = (o.italic ? 'italic ' : '') + (o.weight || 500) + ' ' + size + 'px ' + SERIF; g.fillStyle = o.color || '#33261a'; g.textAlign = o.align || 'left'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = (o.ls || 0) + 'px'; g.fillText(s, x, y); };
    const mkPage = (draw) => { const t = u.canvasTexture(512, 760, draw, { name: 'book-page' }); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.93, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 }); };
    const leftMat = mkPage((g, w, h) => {
      paperBase(g, w, h, 71);
      const sg = g.createLinearGradient(w * 0.8, 0, w, 0); sg.addColorStop(0, 'rgba(60,40,20,0)'); sg.addColorStop(1, 'rgba(60,40,20,0.4)'); g.fillStyle = sg; g.fillRect(w * 0.8, 0, w * 0.2, h);
      txt(g, 'ТИХIЙ КРУГЪ · ЗАРЯДЬЕ', w / 2, 52, 20, { weight: 600, color: '#6a5231', align: 'center', ls: 3 });
      g.strokeStyle = '#7a6039'; g.lineWidth = 2; g.beginPath(); g.moveTo(80, 82); g.lineTo(w - 80, 82); g.stroke();
      txt(g, 'Рецептъ № 7', w / 2, 146, 68, { weight: 700, align: 'center', color: '#281c11' });
      txt(g, 'Глазурь тёмная бирюза', w / 2, 206, 31, { italic: true, align: 'center', color: '#4a3520' });
      g.strokeStyle = '#7a6039'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(70, 240); g.lineTo(w - 70, 240); g.stroke();
      const rows = [['Свинецъ (глетъ)', '4 ф.'], ['Олово (пережж.)', '2 ф.'], ['Охра', '1 ф.'], ['Кобальтъ', '2 зол.'], ['Песокъ бѣлый', '3 ф.'], ['Вода дождевая', 'по мѣрѣ']];
      rows.forEach(([a, b], i) => { const y = 290 + i * 49; txt(g, a, 54, y, 30, { italic: true, color: '#33261a' }); txt(g, b, w - 54, y, 30, { italic: true, align: 'right', color: '#33261a' }); g.fillStyle = 'rgba(84,64,38,0.55)'; for (let x = 54 + 16 + 7 * a.length; x < w - 54 - 16 - 7 * b.length; x += 13) { g.beginPath(); g.arc(x, y + 6, 1.6, 0, TAU); g.fill(); } });
      txt(g, 'Замесъ:', 54, 610, 28, { weight: 700, color: '#3d2c19' });
      txt(g, 'Растереть въ порошокъ, развести водою', 54, 652, 25, { italic: true, color: '#3a2c1c' });
      txt(g, 'и держать въ закрытомъ горшкѣ.', 54, 686, 25, { italic: true, color: '#3a2c1c' });
      txt(g, 'Мастеръ Ѳ. Кузнецовъ', w - 64, 728, 24, { italic: true, align: 'right', color: '#5b4529' });
    });
    const rightMat = mkPage((g, w, h) => {
      paperBase(g, w, h, 72);
      const sg = g.createLinearGradient(0, 0, w * 0.2, 0); sg.addColorStop(0, 'rgba(60,40,20,0.4)'); sg.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = sg; g.fillRect(0, 0, w * 0.2, h);
      txt(g, 'Правила обжига', w / 2, 70, 42, { weight: 700, align: 'center', color: '#2a1d12' });
      g.strokeStyle = '#7a6039'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(64, 100); g.lineTo(w - 64, 100); g.stroke();
      const notes = ['Ставить горшки въ горнъ на утро,', 'слѣдить за жаромъ до 980°.', 'Глазурь окунать дважды, дать', 'обсохнуть и лишь потомъ — въ горнъ.', 'Пробники класть въ книгу партіи.'];
      notes.forEach((s, i) => txt(g, s, 54, 150 + i * 40, 25, { italic: true, color: '#3a2c1c' }));
      txt(g, 'Смѣна · 21 октября 1896', 54, 386, 27, { weight: 700, color: '#3d2c19' });
      g.strokeStyle = '#5e4830'; g.lineWidth = 2; g.beginPath(); g.moveTo(54, 412); g.lineTo(w - 54, 412); g.stroke();
      txt(g, 'Партія', 56, 442, 23, { weight: 700, color: '#5b4429', ls: 1 }); txt(g, 'Издѣліе', 230, 442, 23, { weight: 700, color: '#5b4429', ls: 1 }); txt(g, 'Число', w - 56, 442, 23, { weight: 700, align: 'right', color: '#5b4429', ls: 1 });
      const tab = [['№ 12', 'Кринка', '6'], ['№ 13', 'Кувшинъ', '4'], ['№ 14', 'Миска', '12'], ['№ 15', 'Горшокъ', '8'], ['№ 16', 'Свистулька', '5']];
      tab.forEach(([a, b, c], i) => { const y = 486 + i * 42; txt(g, a, 56, y, 26, { italic: true }); txt(g, b, 230, y, 26, { italic: true }); txt(g, c, w - 56, y, 26, { italic: true, align: 'right' }); g.strokeStyle = 'rgba(94,72,48,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(54, y + 20); g.lineTo(w - 54, y + 20); g.stroke(); });
      // круглая печать
      g.save(); g.translate(w - 104, h - 105); g.rotate(-0.16); g.strokeStyle = 'rgba(112,58,40,0.62)'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 56, 0, TAU); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.stroke(); g.fillStyle = 'rgba(112,58,40,0.64)'; g.textAlign = 'center'; g.font = '600 17px ' + SERIF; g.fillText('ТИХIЙ', 0, -9); g.fillText('КРУГЪ', 0, 11); g.font = '500 13px ' + SERIF; g.fillText('1896', 0, 31); g.restore();
      txt(g, 'Провѣрено', 54, h - 72, 24, { italic: true, color: '#5b4529' }); txt(g, 'по книгѣ № 7', 54, h - 40, 22, { italic: true, color: '#5b4529' });
    });
    const leather = M.leather.clone(); leather.color.setHex(0x4a2e1e);
    u.box(book, leather, 0.292, 0.012, 0.225, 0, 0.006, 0, { cast: true, receive: true });
    for (const sx of [-1, 1]) {
      u.box(book, M.paperOld, 0.137, 0.017, 0.206, sx * 0.0685, 0.021, 0, {});
      const pg = new THREE.PlaneGeometry(0.136, 0.205, 8, 4); pg.rotateX(-Math.PI / 2);
      const p = pg.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i), z = p.getZ(i); const nearSpine = sx > 0 ? 1 - (x + 0.068) / 0.136 : (x + 0.068) / 0.136; p.setY(i, 0.0335 + 0.007 * nearSpine * nearSpine + 0.0022 * Math.sin(z * 26 + sx)); }
      pg.computeVertexNormals();
      const page = new THREE.Mesh(pg, sx < 0 ? leftMat : rightMat); page.position.x = sx * 0.0685; book.add(page);
    }
    u.box(book, leather, 0.014, 0.02, 0.222, 0, 0.027, 0, {});
    const ribbon = u.box(book, new THREE.MeshStandardMaterial({ color: 0x7c2d25, roughness: 0.85 }), 0.013, 0.002, 0.1, 0.028, 0.033, 0.135, { rx: -0.22 });
    ribbon.rotation.x = -0.18;
    hit.push(book.children[0], book.children[3], book.children[4], book.children[5], book.children[6]);
  }

  // --- чашка с водою и кистью + тряпка ---
  {
    const cup = new THREE.Group(); cup.position.set(-0.155, PY, 0.255); group.add(cup);
    const cpts = [[0, 0], [0.036, 0], [0.045, 0.006], [0.052, 0.04], [0.055, 0.08], [0.058, 0.086], [0.053, 0.09], [0.048, 0.082], [0.045, 0.04], [0.034, 0.014], [0, 0.011]];
    const cupMat = lib.makeGlaze(0x9e5737, { roughness: 0.36, clearcoat: 0.5 });
    u.lathe(cup, cupMat, cpts, 22, 0, 0, 0, { receive: true });
    const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x6b9d96, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.78, envMapIntensity: 1.3 });
    u.disc(cup, waterMat, 0.045, 24, 0, 0.068, 0, {});
    // кисть, опущенная в чашку
    const brush = new THREE.Group(); brush.position.set(-0.01, 0.055, 0.005); brush.rotation.set(0.1, 0.2, -0.42); cup.add(brush);
    u.cyl(brush, oakLight, 0.008, 0.011, 0.26, 8, 0, 0.135, 0, {});
    const br = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.045, 8), new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 0.9 })); br.position.set(0, -0.048, 0); br.rotation.x = Math.PI; brush.add(br);
    hit.push(cup.children[0], brush.children[0]);
  }
  // тряпка
  {
    const ragTex = u.canvasTexture(256, 256, (g, w, h) => { const r = lib.rng(55); g.fillStyle = '#b9a98c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i += 1) { g.fillStyle = i % 3 === 0 ? 'rgba(72,92,108,0.28)' : 'rgba(120,92,58,0.26)'; g.fillRect(0, i * 16 + 4, w, 5); } for (let i = 0; i < 14; i += 1) { const x = r() * w, y = r() * h, rad = 12 + r() * 38; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(122,86,52,' + (0.15 + r() * 0.25) + ')'); gr.addColorStop(1, 'rgba(122,86,52,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } for (let i = 0; i < 300; i += 1) { g.fillStyle = 'rgba(' + (r() > 0.5 ? '70,55,38' : '240,226,200') + ',' + (0.06 + r() * 0.12) + ')'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } }, { name: 'rag' });
    const ragMat = new THREE.MeshStandardMaterial({ map: ragTex, color: 0xc8b89c, roughness: 1, side: THREE.DoubleSide });
    const rg = u.clothGeo(0.155, 0.115, 9, 7, (x, z) => 0.006 + 0.011 * Math.sin(x * 48 + 0.4) * Math.cos(z * 36) + 0.007 * Math.sin((x + z) * 42));
    const rag = new THREE.Mesh(rg, ragMat); rag.position.set(-0.15, PY + 0.006, 0.705); rag.rotation.y = 0.25; rag.receiveShadow = true; group.add(rag); hit.push(rag);
  }

  // ===========================================================================
  // 4. ПОД СТОЛОМ: ведро, полка, запасные сосуды
  // ===========================================================================
  {
    const bx = 0.51, bz = 0.96;
    u.cyl(group, oakDark, 0.145, 0.115, 0.27, 18, bx, 0.135, bz, { cast: true });
    u.cyl(group, new THREE.MeshStandardMaterial({ color: 0x181310, roughness: 0.8 }), 0.132, 0.132, 0.008, 18, bx, 0.272, bz, {});
    u.torus(group, M.iron, 0.139, 0.009, bx, 0.215, bz, { rx: Math.PI / 2 });
    u.tube(group, M.rope, [[bx - 0.145, 0.26, bz], [bx - 0.1, 0.36, bz + 0.015], [bx, 0.405, bz + 0.02], [bx + 0.1, 0.36, bz + 0.015], [bx + 0.145, 0.26, bz]], 0.008, 14, 5);
    const ragM = M.burlap; const cl = u.sph(group, ragM, 0.11, bx, 0.28, bz, {}); cl.scale.set(1, 0.35, 0.85);
    // запасные сосуды на нижней полке
    const bowl = createVessel(lib, { kind: 'bowl', height: 0.11, radius: 0.19, color: '#2f7f78', seed: 17, segments: 24 }); bowl.position.set(1.02, 0.218, 0.7); group.add(bowl);
    const jug = createVessel(lib, { kind: 'jug', height: 0.26, radius: 0.108, color: '#6f7a3e', seed: 23, segments: 24 }); jug.position.set(1.09, 0.218, 0.46); group.add(jug); for (const v of [bowl, jug]) v.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    const clothStack = u.clothGeo(0.28, 0.19, 6, 4, (x, z) => 0.012 + 0.008 * Math.sin(x * 26)); const cs = new THREE.Mesh(clothStack, M.burlap); cs.position.set(0.2, 0.234, 0.66); group.add(cs);
  }

  // --- прокси-зона клика -------------------------------------------------------
  {
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.45, 1.16), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.set(0.55, 1.02, 0.6); proxy.name = 'glaze-hit-proxy'; group.add(proxy); hit.push(proxy);
  }

  // ===========================================================================
  // 5. АНИМАЦИЯ РАЗМЕШИВАНИЯ (~2 с)
  // ===========================================================================
  const STIR_MS = 2000;
  let stirStart = null; let timesStirred = 0; let finishFlag = null;
  function finishStir() {
    if (stirStart === null) return;
    stirStart = null; paddle.rotation.set(PAD_X, 0.2, PAD_Z);
    for (const rp of ripples) rp.mesh.visible = false;
    for (const b of bubbles) { b.mesh.visible = false; b.mesh.scale.setScalar(0.0001); }
    for (const d of drops) d.mesh.visible = false;
    timesStirred += 1; finishFlag = timesStirred === 1 ? 'first' : 'again';
    liquid.rotation.y = liquidBaseRot + 9.0;
  }
  function stir() {
    if (stirStart !== null) { if (performance.now() - stirStart < STIR_MS) return false; finishStir(); }
    stirStart = performance.now(); return true;
  }
  function isStirring() { if (stirStart !== null && performance.now() - stirStart >= STIR_MS) finishStir(); return stirStart !== null; }
  function consumeFinish() { const f = finishFlag; finishFlag = null; return f; }

  function update() {
    if (stirStart === null) return;
    const t = Math.min(1, (performance.now() - stirStart) / STIR_MS);
    const env = Math.sin(Math.PI * t);
    // поверхность закручивается и в конце затихает (угол задан от времени, а не от числа кадров)
    liquid.rotation.y = liquidBaseRot + 9.0 * Math.pow(0.5 - 0.5 * Math.cos(Math.PI * t), 0.9);
    // лопатка описывает небольшой круг
    const ph = t * Math.PI * 2 * 1.3;
    paddle.rotation.z = PAD_Z + 0.125 * Math.cos(ph) * env;
    paddle.rotation.x = PAD_X + 0.105 * Math.sin(ph) * env;
    paddle.rotation.y = 0.2 + 0.34 * Math.sin(ph) * env;
    // кольца ряби
    for (const rp of ripples) {
      const rt = (t - rp.delay) / rp.dur;
      if (rt > 0 && rt < 1) { const s = 0.07 + rt * 0.245; rp.mesh.visible = true; rp.mesh.scale.set(s, 1, s); rp.mesh.material.opacity = Math.min(1, rt * 6) * (1 - rt) * 0.52; }
      else rp.mesh.visible = false;
    }
    // пузырьки
    for (const b of bubbles) {
      const bt = (t - b.start) / b.dur;
      if (bt > 0 && bt < 1) { b.mesh.visible = true; const s = b.size * Math.sin(Math.PI * bt); b.mesh.scale.setScalar(Math.max(0.0001, s)); b.mesh.position.y = LIQ_Y + 0.004 + 0.008 * bt; }
      else { b.mesh.visible = false; b.mesh.scale.setScalar(0.0001); }
    }
    // капли
    for (const d of drops) {
      const pt = (t - d.start) / d.dur;
      if (pt > 0 && pt < 1) { d.mesh.visible = true; d.mesh.scale.setScalar(Math.max(0.0001, d.size * Math.sin(Math.PI * pt))); d.mesh.position.set(d.ax * (0.5 + pt * 0.7), LIQ_Y + 0.045 + 0.19 * Math.sin(Math.PI * pt), d.az * (0.6 + pt * 0.5)); }
      else d.mesh.visible = false;
    }
    if (t >= 1) finishStir();
  }

  function dispose() {}

  return { group, hit, update, stir, isStirring, consumeFinish, dispose };
}