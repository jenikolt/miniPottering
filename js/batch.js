// miniPottering · batch.js
// Партия мастера: кувшины, снятые с круга, стоят на доске, уходят в горн, возвращаются
// обожжёнными и получают глазурь. Партия сохраняется между визитами.
import * as THREE from 'three';

const CAPACITY = 5;
const STORE_KEY = 'minipottering.batch.v1';
const GLAZES = [0x2f7f78, 0x315f86, 0xb27b36, 0x6f7a3e, 0x9e5234];
const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const plural = (n) => {
  const a = n % 100, b = n % 10;
  if (a > 10 && a < 20) return 'кувшинов';
  return b === 1 ? 'кувшин' : (b > 1 && b < 5 ? 'кувшина' : 'кувшинов');
};

export function createBatch(ctx, wheel) {
  const { lib, state, scene } = ctx;
  const M = lib.mats;
  const group = new THREE.Group(); group.name = 'batch-board'; group.position.set(-4.35, 0, -2.05); group.rotation.y = 0.06; scene.add(group);

  // ---- доска на двух козлах ---------------------------------------------------
  const TOP = 0.42, STEP = 0.29;
  const add = (geo, mat, x, y, z, cast = false) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m;
  };
  add(new THREE.BoxGeometry(1.62, 0.036, 0.34), M.woodLight, 0, TOP - 0.018, 0, true);
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.07, 0.05, 0.4), M.woodDark, sx * 0.56, TOP - 0.061, 0);
    for (const sz of [-1, 1]) { const leg = add(new THREE.BoxGeometry(0.05, 0.35, 0.05), M.woodDark, sx * 0.56, 0.172, sz * 0.15, true); leg.rotation.x = -sz * 0.16; }
    add(new THREE.BoxGeometry(0.03, 0.03, 0.3), M.woodMid, sx * 0.56, 0.13, 0);
  }
  const tag = lib.labelPlane(['ПАРТIЯ'], { worldWidth: 0.24, width: 320, height: 110, bg: '#e6d6b4', fg: '#3a2a1a', border: '#8b6a45', weight: 700 });
  tag.position.set(0, TOP - 0.075, 0.178); group.add(tag);

  // ---- изделия ----------------------------------------------------------------
  // stage: raw (сырец) → fired (обожжён) → glazed (в глазури)
  const pots = [];
  const rawMat = lib.mats.clayRaw, firedMat = lib.mats.terracotta;
  let serial = 0, kilnWas = false, reached = false, stirs = Number(state.glazeStirs) || 0;
  const materialFor = (p) => (p.stage === 'glazed' ? lib.makeGlaze(GLAZES[p.tint % GLAZES.length]) : p.stage === 'fired' ? firedMat : rawMat);
  const paint = (p) => p.mesh.traverse((o) => { if (o.isMesh) o.material = materialFor(p); });
  const slotX = (i) => (i - (CAPACITY - 1) / 2) * STEP;

  function spawn(stage, tint) {
    const p = { stage, tint, away: false, mesh: null, pop: 1, fly: null, x: 0 };
    p.mesh = wheel.makePot(rawMat); p.mesh.userData.live = true; paint(p);
    p.turn = tint * 1.7; group.add(p.mesh); pots.push(p);
    return p;
  }
  function sync() {
    const n = (s) => pots.filter((p) => p.stage === s).length;
    state.batch = { raw: n('raw'), fired: n('fired'), glazed: n('glazed'), inKiln: pots.filter((p) => p.away).length, total: pots.length };
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ made: state.potsMade, serial, sold: state.potsSold || 0, pots: pots.map((p) => [p.stage, p.tint]) })); } catch (err) { /* приватный режим */ }
    ctx.refresh();
  }

  const _inv = new THREE.Matrix4(), _start = new THREE.Matrix4();
  ctx.onPotRemoved = (matrixWorld) => {
    if (pots.length >= CAPACITY) {
      const i = Math.max(0, pots.findIndex((p) => p.stage === 'glazed'));
      const [old] = pots.splice(i, 1); group.remove(old.mesh);
      old.mesh.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      if (old.stage === 'glazed') { state.shelfCount += 1; state.potsSold = (state.potsSold || 0) + 1; ctx.log('Готовый кувшин с доски отправлен в лавку.', 'good'); }
    }
    const p = spawn('raw', serial); serial += 1;
    group.updateWorldMatrix(true, false);
    _start.multiplyMatrices(_inv.copy(group.matrixWorld).invert(), matrixWorld);
    p.fly = { t: 0, from: new THREE.Vector3().setFromMatrixPosition(_start) };
    p.x = slotX(pots.length - 1);
  };

  function update(dt, elapsed) {
    // горн: загрузка при розжиге, выгрузка после погашения
    if (state.kilnOn && !kilnWas) {
      reached = false;
      const raw = pots.filter((p) => p.stage === 'raw' && !p.fly);
      for (const p of raw) p.away = true;
      if (raw.length) { ctx.log('В горн загружено с доски: ' + raw.length + ' ' + plural(raw.length) + '.'); sync(); }
    }
    if (state.kilnOn && state.kilnProgress >= 1) reached = true;
    if (!state.kilnOn && kilnWas) {
      const load = pots.filter((p) => p.away);
      for (const p of load) { p.away = false; if (reached) p.stage = 'fired'; paint(p); }
      if (load.length) {
        if (reached) ctx.log('Из горна вынуто: ' + load.length + ' ' + plural(load.length) + '. Черепок звенит — можно глазуровать.', 'good');
        else ctx.log('Горн погашен раньше 980 °C: кувшины вернулись на доску сырыми.', 'warn');
        sync();
      }
    }
    kilnWas = !!state.kilnOn;
    // глазурь: каждое размешивание покрывает все обожжённые кувшины
    const st = Number(state.glazeStirs) || 0;
    if (st !== stirs) {
      stirs = st;
      const ready = pots.filter((p) => p.stage === 'fired' && !p.away);
      for (const p of ready) { p.stage = 'glazed'; p.pop = 0; paint(p); }
      if (ready.length) { ctx.log('В глазурь окунули: ' + ready.length + ' ' + plural(ready.length) + '. Партия засияла.', 'good'); sync(); }
    }
    pots.forEach((p, i) => {
      const target = slotX(i), m = p.mesh;
      p.x += (target - p.x) * Math.min(1, dt * 5);
      if (p.fly) {
        p.fly.t += dt / 1.15;
        const k = smooth(p.fly.t), a = p.fly.from;
        m.position.set(a.x + (target - a.x) * k, a.y + (TOP - a.y) * k + Math.sin(Math.PI * k) * 0.55, a.z * (1 - k));
        m.rotation.set(0, p.turn * k, Math.sin(Math.PI * k) * -0.22);
        if (p.fly.t >= 1) { p.fly = null; p.x = target; m.rotation.set(0, p.turn, 0); p.pop = 0; if (ctx.sfx) ctx.sfx('pot'); sync(); }
        return;
      }
      p.pop = Math.min(1, p.pop + dt / 0.5);
      const shown = p.away ? 0 : 1;
      p.show = p.show === undefined ? shown : p.show + Math.sign(shown - p.show) * Math.min(Math.abs(shown - p.show), dt / 0.6);
      const s = smooth(p.show), wob = Math.sin(p.pop * Math.PI * 3) * (1 - p.pop) * 0.07;
      m.visible = s > 0.01; m.position.set(p.x, TOP + (1 - s) * 0.3, 0);
      m.scale.set(s * (1 + wob), s * (1 - wob), s * (1 + wob));
    });
  }

  // ---- подсказка следующего шага ремесла ----------------------------------------
  function hint() {
    const b = state.batch;
    if (state.wheelComplete) return 'Кувшин готов — снимите его с круга.';
    if (state.wheelRunning) return 'Круг поёт, глина поднимается…';
    if (b.inKiln) return state.kilnProgress >= 1 ? 'Обжиг окончен — погасите горн.' : 'Кувшины в горне: ждём 980 °C.';
    if (b.fired) return 'Черепок обожжён — размешайте глазурь.';
    if (b.raw) return 'Сырец на доске — пора разжечь горн.';
    if (b.glazed) return 'Партия сияет: ' + b.glazed + ' ' + plural(b.glazed) + '. За окном дождь.';
    return 'За окном — дождь. Начните с круга.';
  }

  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && Array.isArray(saved.pots)) {
      for (const [stage, tint] of saved.pots.slice(0, CAPACITY)) if (['raw', 'fired', 'glazed'].includes(stage)) spawn(stage, Number(tint) || 0);
      pots.forEach((p, i) => { p.x = slotX(i); p.mesh.rotation.y = p.turn; });
      state.potsMade = Math.max(0, Number(saved.made) || 0); serial = Math.max(0, Number(saved.serial) || 0);
      state.potsSold = Math.max(0, Number(saved.sold) || 0); state.shelfCount += state.potsSold;
    }
  } catch (err) { /* повреждённая запись — начинаем с пустой доски */ }
  sync();
  update(0, 0);
  return { group, update, hint, pots };
}
