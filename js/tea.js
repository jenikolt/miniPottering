// miniPottering · tea.js
// Чайный уголок: столик, латунный самовар с заварочным чайником, чашка, баранки и свеча.
// Свеча загорается, когда гасят газ, — в комнате остаётся тёплая точка света.
import * as THREE from 'three';
import { createVessel } from './ceramics.js';

const TAU = Math.PI * 2;
const BOIL_S = 7;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createTeaCorner(ctx) {
  const { lib, state } = ctx, M = lib.mats;
  state.tea = 'cold'; // cold → heating → hot → poured → cold
  state.cupsDrunk = 0;
  const group = new THREE.Group(); group.name = 'tea-corner'; group.position.set(2.4, 0, 0.8); group.rotation.y = 0.25; ctx.scene.add(group);
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = group, cast = false) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  };
  const lathe = (pts, mat, x, y, z, parent = group, cast = false, seg = 28) => mesh(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), mat, x, y, z, parent, cast);

  // ---- столик на точёной ноге --------------------------------------------------
  const T = 0.7;
  lathe([[0, 0], [0.4, 0], [0.425, 0.012], [0.42, 0.034], [0.4, 0.042], [0, 0.042]], M.woodRed, 0, T - 0.042, 0, group, true, 40);
  lathe([[0.05, 0.08], [0.075, 0.14], [0.05, 0.22], [0.035, 0.34], [0.06, 0.42], [0.04, 0.5], [0.09, 0.62], [0.13, 0.66]], M.woodDark, 0, 0, 0, group, true, 18);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.4;
    const c = new THREE.CatmullRomCurve3([[0.04, 0.17], [0.16, 0.16], [0.26, 0.06], [0.34, 0.025]].map(([r, y]) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)));
    mesh(new THREE.TubeGeometry(c, 12, 0.026, 7), M.woodDark, 0, 0, 0, group, true);
  }
  // салфетка с каймой
  const napkin = document.createElement('canvas'); napkin.width = napkin.height = 256;
  { const g = napkin.getContext('2d');
    g.fillStyle = '#cdbf9f'; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill();
    g.strokeStyle = '#8f2f26'; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke();
    for (let i = 0; i < 28; i += 1) { const a = (i / 28) * TAU; g.fillStyle = i % 2 ? '#8f2f26' : '#33557a'; g.save(); g.translate(128 + Math.cos(a) * 95, 128 + Math.sin(a) * 95); g.rotate(a + Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore(); } }
  const napTex = new THREE.CanvasTexture(napkin); napTex.colorSpace = THREE.SRGBColorSpace;
  const nap = mesh(new THREE.CircleGeometry(0.35, 40), new THREE.MeshStandardMaterial({ map: napTex, roughness: 1 }), 0, T + 0.002, 0); nap.rotation.x = -Math.PI / 2;

  // ---- самовар -----------------------------------------------------------------
  const sam = new THREE.Group(); sam.position.set(-0.08, T, -0.08); group.add(sam);
  const samBrass = M.brass.clone(); samBrass.color.setHex(0xd9a24a); samBrass.roughness = 0.24; samBrass.envMapIntensity = 1.5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(new THREE.SphereGeometry(0.017, 10, 8), M.brassDark, sx * 0.062, 0.016, sz * 0.062, sam);
  mesh(new THREE.BoxGeometry(0.16, 0.018, 0.16), samBrass, 0, 0.037, 0, sam);
  lathe([[0.07, 0.046], [0.045, 0.062], [0.04, 0.08], [0.066, 0.1], [0.108, 0.14], [0.128, 0.2], [0.132, 0.27], [0.12, 0.32], [0.126, 0.33], [0.126, 0.342], [0.09, 0.356], [0.05, 0.372], [0.044, 0.4], [0.062, 0.408], [0.062, 0.418], [0, 0.418]], samBrass, 0, 0, 0, sam, true, 32);
  for (const y of [0.155, 0.3]) { const r = mesh(new THREE.TorusGeometry(y < 0.2 ? 0.116 : 0.129, 0.004, 6, 36), M.brassDark, 0, y, 0, sam); r.rotation.x = Math.PI / 2; }
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[0.122, 0.3], [0.17, 0.31], [0.182, 0.27], [0.15, 0.235], [0.128, 0.24]].map(([x, y]) => new THREE.Vector3(x * s, y, 0)));
    mesh(new THREE.TubeGeometry(c, 16, 0.007, 7), samBrass, 0, 0, 0, sam);
    const grip = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.04, 10), M.woodDark, 0.181 * s, 0.277, 0, sam); grip.rotation.z = 0.2 * s;
  }
  // кран с ключом-барашком
  const tap = mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.075, 10), samBrass, 0, 0.13, 0.13, sam); tap.rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.032, 10), samBrass, 0, 0.117, 0.166, sam);
  const key = mesh(new THREE.TorusGeometry(0.015, 0.004, 6, 14), samBrass, 0, 0.162, 0.156, sam);  key.userData.dyn = true;
  mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 6), samBrass, 0, 0.143, 0.156, sam);
  const ember = new THREE.MeshBasicMaterial({ color: 0x1a0a05 });
  for (let i = 0; i < 5; i += 1) { const a = (i / 5) * TAU + 0.3; mesh(new THREE.SphereGeometry(0.0065, 6, 5), ember, Math.sin(a) * 0.046, 0.073, Math.cos(a) * 0.046, sam).receiveShadow = false; }
  const teapot = createVessel(lib, { kind: 'teapot', color: '#d8c8a1', pattern: 'floral', accent: '#8f2f26', height: 0.115, radius: 0.066, seed: 91 });
  teapot.userData.dyn = true; teapot.position.y = 0.418; teapot.rotation.y = 0.7; sam.add(teapot);

  // ---- чашка, сахарница, баранки -------------------------------------------------
  const cupG = new THREE.Group(); cupG.position.set(0.17, T + 0.003, 0.14); group.add(cupG);
  const china = lib.makeGlaze(0xdbd6c5);
  lathe([[0, 0.004], [0.045, 0.004], [0.075, 0.016], [0.076, 0.02], [0.044, 0.01], [0, 0.009]], china, 0, 0, 0, cupG);
  const cup = createVessel(lib, { kind: 'cup', color: '#315f86', height: 0.062, radius: 0.04, seed: 17 }); cup.position.y = 0.01; cup.rotation.y = 0.9; cupG.add(cup);
  const teaMat = new THREE.MeshStandardMaterial({ color: 0x6b2a0c, roughness: 0.08, envMapIntensity: 1.6 });
  const tea = mesh(new THREE.CircleGeometry(0.034, 24), teaMat, 0, 0.02, 0, cupG); tea.rotation.x = -Math.PI / 2; tea.userData.dyn = true; tea.visible = false;
  const plate = createVessel(lib, { kind: 'plate', color: '#d8c8a1', height: 0.02, radius: 0.095, seed: 5 }); plate.position.set(-0.13, T + 0.003, 0.24); group.add(plate);
  const dough = new THREE.MeshStandardMaterial({ color: 0xb87a3a, roughness: 0.55, bumpMap: lib.textures.bumpPlaster, bumpScale: 0.01 });
  for (const [x, y, z, rx, ry] of [[-0.16, 0.022, 0.23, 1.57, 0], [-0.1, 0.022, 0.25, 1.57, 0], [-0.13, 0.036, 0.215, 1.4, 0.2], [-0.125, 0.045, 0.255, 1.25, -0.4]]) {
    const b = mesh(new THREE.TorusGeometry(0.026, 0.011, 9, 20), dough, x, T + y, z); b.rotation.set(rx, 0, ry);
  }
  for (const [x, z, r] of [[0.03, 0.27, 0.3], [0.055, 0.285, 1.1], [0.04, 0.3, 0.8]]) { const s = mesh(new THREE.BoxGeometry(0.017, 0.014, 0.017), china, x, T + 0.01, z); s.rotation.y = r; }

  // ---- свеча --------------------------------------------------------------------
  const candle = new THREE.Group(); candle.position.set(0.24, T, -0.13); group.add(candle);
  lathe([[0, 0.002], [0.05, 0.002], [0.058, 0.012], [0.05, 0.01], [0.018, 0.012], [0.018, 0.04], [0.022, 0.044], [0, 0.044]], M.brassDark, 0, 0, 0, candle);
  mesh(new THREE.CylinderGeometry(0.012, 0.0135, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xe6d8b4, roughness: 0.6, emissive: 0x5a3410, emissiveIntensity: 0.3 }), 0, 0.1, 0, candle);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, toneMapped: false });
  const flame = mesh(new THREE.SphereGeometry(0.0085, 10, 10), flameMat, 0, 0.182, 0, candle); flame.userData.dyn = true;
  const halo = lib.glowSprite(0xffa850, 0.7, 0); halo.position.set(0, 0.185, 0); candle.add(halo);
  const light = new THREE.PointLight(0xff9d4a, 0, 5.5, 2); light.position.set(0, 0.3, 0.02); candle.add(light);

  // ---- пар ------------------------------------------------------------------------
  const puffs = [];
  for (let i = 0; i < 12; i += 1) {
    const fromCup = i >= 8;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lib.textures.radialGlow, color: 0xc9d2d6, transparent: true, opacity: 0, depthWrite: false }));
    s.raycast = () => {}; s.renderOrder = 13; group.add(s);
    puffs.push({ s, fromCup, ph: fromCup ? (i - 8) / 4 : i / 8, sway: i * 2.4 });
  }

  let heat = 0, boil = 0, cupLevel = 0, candleLevel = 0, keyTurn = 0, steamCup = 0;
  function update(dt, t) {
    if (state.tea === 'heating') {
      boil = Math.min(1, boil + dt / BOIL_S);
      if (boil >= 1) { state.tea = 'hot'; ctx.log('Самовар закипел и запел. Можно наливать чай.', 'good'); if (ctx.sfx) ctx.sfx('boil'); ctx.refresh(); }
    }
    const heatTarget = state.tea === 'cold' ? 0 : (state.tea === 'heating' ? boil * 0.6 : 1);
    heat += (heatTarget - heat) * Math.min(1, dt * 0.9);
    cupLevel += ((state.tea === 'poured' ? 1 : 0) - cupLevel) * Math.min(1, dt * 1.6);
    steamCup += ((state.tea === 'poured' ? 1 : 0) - steamCup) * Math.min(1, dt * 0.7);
    tea.visible = cupLevel > 0.03; tea.position.y = 0.022 + 0.036 * cupLevel;
    keyTurn = Math.max(0, keyTurn - dt / 1.4); key.rotation.y = Math.sin(Math.min(1, keyTurn) * Math.PI) * 1.4;
    ember.color.setRGB(0.1 + heat * (1.1 + 0.2 * Math.sin(t * 6)), 0.04 + heat * 0.32, 0.02);
    teapot.position.y = 0.418 + (state.tea === 'hot' ? Math.abs(Math.sin(t * 21)) * 0.0022 : 0);
    for (const p of puffs) {
      const k = (t * (p.fromCup ? 0.3 : 0.36) + p.ph) % 1, power = p.fromCup ? steamCup * 0.13 : smooth(0.35, 1, heat) * 0.2;
      const x0 = p.fromCup ? 0.17 : -0.08, y0 = p.fromCup ? T + 0.07 : T + 0.5, z0 = p.fromCup ? 0.14 : -0.08;
      p.s.visible = power > 0.004;
      p.s.position.set(x0 + Math.sin(t * 0.9 + p.sway + k * 3) * 0.05 * k, y0 + k * (p.fromCup ? 0.3 : 0.62), z0 + Math.cos(t * 0.7 + p.sway) * 0.03 * k);
      p.s.scale.setScalar((p.fromCup ? 0.05 : 0.09) + k * (p.fromCup ? 0.13 : 0.3));
      p.s.material.opacity = Math.sin(Math.PI * k) * power;
    }
    candleLevel += ((state.gasOn ? 0 : 1) - candleLevel) * Math.min(1, dt * 2.2);
    if (candleLevel < 0.004) candleLevel = 0;
    const f = 0.9 + 0.07 * Math.sin(t * 11.3) + 0.05 * Math.sin(t * 17.9 + 1);
    light.intensity = 3.4 * candleLevel * f;
    halo.material.opacity = 0.55 * candleLevel * f;
    flame.visible = candleLevel > 0.02; flame.scale.set(0.85 * f, 2.1 * f * Math.max(0.2, candleLevel), 0.85 * f); flame.position.x = Math.sin(t * 5.3) * 0.0016;
  }

  ctx.register({
    id: 'tea', index: '09', eyebrow: 'ЧАЕПИТIЕ', title: 'Тульский самовар',
    lead: 'Пока глина сохнет, мастер пьёт чай.',
    body: 'Латунный самовар греют сосновыми шишками и берёзовым углём. Сверху томится заварочный чайник, рядом — баранки и колотый сахар вприкуску. Гончары говорят: торопливый кувшин трескается, а чай учит ждать. Когда гасят газ, на столике загорается свеча.',
    icon: 'tea', accent: '#e0ad58', view: 'tea',
    anchor: new THREE.Vector3(2.78, 0.94, 0.9), group, hit: [group],
    getStatus: () => ({
      cold: { label: 'Самовар остыл', tone: 'idle', progress: null },
      heating: { label: 'Греется · ' + Math.round(20 + boil * 80) + ' °C', tone: 'working', progress: boil },
      hot: { label: 'Кипит · чай заварен', tone: 'hot', progress: 1 },
      poured: { label: 'Чай налит', tone: 'good', progress: null },
    }[state.tea]),
    getMeta: () => [['Работа', 'Тула · 1889'], ['Чай', 'кяхтинский, байховый'], ['Выпито чашек', String(state.cupsDrunk)]],
    getAction: () => {
      if (state.tea === 'heating') return { label: 'Самовар греется…', hint: '', disabled: true, run: () => {} };
      if (state.tea === 'hot') return { label: 'Налить чаю', hint: 'Пробел', run: () => { state.tea = 'poured'; keyTurn = 1; ctx.log('Чай налит: крепкий, с дымком. Баранки — на тарелке.'); ctx.refresh(); } };
      if (state.tea === 'poured') return { label: 'Выпить чай', hint: 'Пробел', run: () => { state.tea = 'cold'; boil = 0; state.cupsDrunk += 1; ctx.log('Чай выпит. Можно возвращаться к глине.', 'good'); ctx.refresh(); } };
      return { label: 'Поставить самовар', hint: 'Пробел', run: () => { state.tea = 'heating'; boil = 0; ctx.log('В самовар подбросили шишек — вода начинает шуметь.'); ctx.refresh(); } };
    },
  });
  update(0, 0);
  return { group, update };
}
