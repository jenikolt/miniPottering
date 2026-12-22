// miniPottering · storage-shelf.js
// Стеллаж готовой продукции «ГОТОВАЯ ПОСУДА»: высокая тёмная дубовая горка
// у правой стены, 44 изделия, ценники, вывеска и товар дня — кувшин «Лазурь».
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createVessel, createPlate, createPaintedGlaze, GLAZE_PALETTE } from './ceramics.js';

const LEVELS = [0.42, 0.98, 1.54, 2.10, 2.66];
const BACK_FACE = -0.312;
const TAU = Math.PI * 2;
const PAL = GLAZE_PALETTE;

function easeInOut(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  for (const o of [...root.children]) {
    if (!o.isMesh || o.isInstancedMesh) continue;
    const m = o.material;
    if (Array.isArray(m) || m.transparent || m.alphaTest > 0 || m.depthWrite === false) continue;
    const key = m.uuid + '|' + (o.castShadow ? 1 : 0) + '|' + (o.receiveShadow ? 1 : 0);
    let b = buckets.get(key);
    if (!b) { b = { mat: m, cast: o.castShadow, recv: o.receiveShadow, list: [] }; buckets.set(key, b); }
    b.list.push(o);
  }
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const geos = [];
    for (const o of b.list) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const mtx = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(mtx);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.name = 'merged:' + (b.mat.name || b.mat.type);
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    for (const o of b.list) root.remove(o);
    root.add(mesh);
  }
}

export function createShelf(ctx) {
  const { lib } = ctx;
  const tex = lib.textures;
  const rng = lib.rng(189621);
  const group = new THREE.Group();
  group.name = 'shop-shelf';
  group.position.set(6.238, 0, 0.95);
  group.rotation.y = -Math.PI / 2;
  ctx.scene.add(group);

  // ---- материалы: клоны дерева из общей библиотеки с подходящим масштабом ----
  const mapped = (base, rx, ry, rot, tint) => {
    const m = base.clone();
    if (tint !== undefined) m.color = new THREE.Color(tint);
    m.map = lib.texRepeat(base.map, rx, ry);
    if (base.bumpMap) m.bumpMap = lib.texRepeat(base.bumpMap, rx, ry);
    if (rot) { m.map.center.set(0.5, 0.5); m.map.rotation = rot; m.map.needsUpdate = true; }
    return m;
  };
  const frameMat = mapped(lib.mats.woodDark, 1.25, 1.35, Math.PI / 2, 0xf0e4d6);
  const frameHMat = mapped(lib.mats.woodDark, 1.7, 0.8, 0, 0xf2e6d8);
  const shelfMat = mapped(lib.mats.woodMid, 2.6, 0.55, 0, 0xf0dcc2);
  const trimMat = mapped(lib.mats.woodMid, 2.3, 0.45, 0, 0xe8d2b4);
  const paleMat = mapped(lib.mats.woodLight, 1.7, 0.6, 0, 0xf3e2c6);
  const backMat = mapped(lib.mats.woodDark, 0.48, 1.8, Math.PI / 2, 0xdccdbb);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x15110d, roughness: 0.9, metalness: 0.02 });
  const brass = lib.mats.brass;
  const brassDark = lib.mats.brassDark;

  // ---- помощники ----
  const box = (mat, w, h, d, x, y, z, cast = false, parent = group) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
    parent.add(m); return m;
  };
  const cyl = (mat, rTop, rBot, h, x, y, z, seg = 18, cast = false, parent = group) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
    parent.add(m); return m;
  };
  const cord = (ax, ay, az, bx, by, bz, r = 0.0028, mat = lib.mats.rope) => {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 5), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(m); return m;
  };

  // ===========================================================================
  // 1. Цоколь, ножки, боковины, задняя стенка из досок, три пролёта
  // ===========================================================================
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(frameMat, 0.17, 0.10, 0.17, sx * 1.54, 0.05, sz * 0.255 + 0.01, true);
    box(frameMat, 0.14, 0.09, 0.14, sx * 0.54, 0.045, 0.26, true);
  }
  // плинтус-цоколь
  box(frameHMat, 3.40, 0.16, 0.675, 0, 0.18, 0.01, true);
  box(trimMat, 3.455, 0.04, 0.705, 0, 0.272, 0.012, true);
  box(darkMat, 3.38, 0.022, 0.02, 0, 0.10, 0.352);
  // три филёнки на цоколе + латунные жучки
  for (const px of [-1.08, 0, 1.08]) {
    box(darkMat, 0.56, 0.072, 0.012, px, 0.185, 0.348, false);
    box(mapped(lib.mats.woodDark, 1.0, 0.4, 0, 0xcdb9a4), 0.50, 0.045, 0.014, px, 0.185, 0.352, false);
    box(brass, 0.19, 0.016, 0.02, px, 0.289, 0.353, false);
  }
  const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.013, 8, 6), brass, 8);
  { const d = new THREE.Object3D(); let k = 0;
    for (const px of [-1.39, -0.77, -0.33, 0.33, 0.77, 1.39]) { d.position.set(px, 0.19, 0.356); d.updateMatrix(); studs.setMatrixAt(k++, d.matrix); }
    for (const px of [-0.30, 0.30]) { d.position.set(px, 0.19, 0.356); d.updateMatrix(); studs.setMatrixAt(k++, d.matrix); } }
  studs.instanceMatrix.needsUpdate = true; group.add(studs);

  // боковины
  for (const sx of [-1, 1]) {
    box(frameMat, 0.078, 3.02, 0.69, sx * 1.70, 1.67, 0.008, true);
    box(trimMat, 0.052, 2.94, 0.028, sx * 1.694, 1.68, 0.352, true);
    box(paleMat, 0.10, 0.075, 0.72, sx * 1.70, 0.295, 0.008, true);
    box(paleMat, 0.105, 0.08, 0.72, sx * 1.70, 3.155, 0.008, true);
    box(brass, 0.011, 2.80, 0.008, sx * 1.672, 1.68, 0.367, false);
    // филёнка на наружной боковине
    const fx = sx * 1.747;
    box(trimMat, 0.014, 2.80, 0.07, fx, 1.70, -0.255, true);
    box(trimMat, 0.014, 2.80, 0.07, fx, 1.70, 0.268, true);
    box(trimMat, 0.014, 0.07, 0.46, fx, 3.06, 0.006, true);
    box(trimMat, 0.014, 0.07, 0.46, fx, 0.40, 0.006, true);
    box(paleMat, 0.010, 2.32, 0.026, fx - sx * 0.002, 1.73, -0.183, false);
    box(paleMat, 0.010, 2.32, 0.026, fx - sx * 0.002, 1.73, 0.195, false);
    box(paleMat, 0.010, 0.026, 0.38, fx - sx * 0.002, 2.89, 0.006, false);
    box(paleMat, 0.010, 0.026, 0.38, fx - sx * 0.002, 0.57, 0.006, false);
  }
  // задняя стенка из вертикальных досок
  for (let i = 0; i < 6; i += 1) {
    box(backMat, 0.538, 2.955, 0.024, -1.375 + i * 0.55, 1.70, -0.327, false);
  }
  box(frameHMat, 3.30, 0.06, 0.03, 0, 0.30, -0.325, true);
  box(frameHMat, 3.30, 0.06, 0.03, 0, 3.12, -0.325, true);

  // внутренние стойки-разделители (3 пролёта)
  for (const sx of [-1, 1]) {
    box(frameMat, 0.055, 2.92, 0.585, sx * 0.54, 1.68, -0.018, true);
    box(trimMat, 0.026, 2.90, 0.03, sx * 0.54, 1.68, 0.285, true);
    box(paleMat, 0.085, 0.050, 0.10, sx * 0.54, 3.135, 0.26, true);
    box(paleMat, 0.085, 0.050, 0.10, sx * 0.54, 0.30, 0.26, true);
    const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 6, 14, Math.PI * 1.35), paleMat);
    scroll.position.set(sx * 0.515, 3.05, 0.30); scroll.rotation.z = sx > 0 ? Math.PI * 0.15 : Math.PI * 0.5;
    group.add(scroll);
  }

  // ===========================================================================
  // 2. Пять полок, передние губки, латунные уголки, кронштейны
  // ===========================================================================
  for (const y of LEVELS) {
    box(shelfMat, 3.34, 0.045, 0.66, 0, y - 0.0225, 0.015, true);
    box(trimMat, 3.365, 0.036, 0.03, 0, y - 0.021, 0.356, true);
    box(brass, 3.24, 0.008, 0.006, 0, y - 0.020, 0.373, false);
    box(darkMat, 3.31, 0.016, 0.012, 0, y - 0.052, 0.336, false);
    // нижняя обвязка-полочка (для чтения тени)
    box(mapped(lib.mats.woodDark, 2.4, 0.3), 3.28, 0.022, 0.05, 0, y - 0.061, 0.318, false);
  }
  // кронштейны под полками (instanced)
  const corbels = new THREE.InstancedMesh(new THREE.BoxGeometry(0.036, 0.075, 0.075), paleMat, 30);
  { const d = new THREE.Object3D(); let k = 0;
    const xs = [-1.64, -0.60, -0.48, 0.48, 0.60, 1.64];
    for (const y of LEVELS) for (const x of xs) {
      d.position.set(x, y - 0.083, 0.30); d.rotation.set(0.0, 0, 0); d.updateMatrix(); corbels.setMatrixAt(k++, d.matrix);
    } }
  corbels.instanceMatrix.needsUpdate = true; corbels.castShadow = true; group.add(corbels);
  // латунные накладки на губках у стоек (instanced)
  const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.048, 0.011), brass, 20);
  { const d = new THREE.Object3D(); let k = 0;
    for (const y of LEVELS) for (const x of [-1.655, -0.567, 0.567, 1.655]) {
      d.position.set(x, y - 0.023, 0.376); d.rotation.set(0, 0, 0); d.updateMatrix(); caps.setMatrixAt(k++, d.matrix);
    } }
  caps.instanceMatrix.needsUpdate = true; group.add(caps);

  // ===========================================================================
  // 3. Верх: фриз, дентикулы, карниз, волюты, латунная бляха «1896»
  // ===========================================================================
  box(frameHMat, 3.42, 0.125, 0.66, 0, 3.215, 0.012, true);
  box(trimMat, 3.36, 0.022, 0.035, 0, 3.16, 0.345, true);
  // дентикулы
  const dent = new THREE.InstancedMesh(new THREE.BoxGeometry(0.062, 0.058, 0.045), paleMat, 25);
  { const d = new THREE.Object3D();
    for (let i = 0; i < 25; i += 1) { d.position.set(-1.56 + i * 0.13, 3.278, 0.342); d.updateMatrix(); dent.setMatrixAt(i, d.matrix); } }
  dent.instanceMatrix.needsUpdate = true; dent.castShadow = true; group.add(dent);
  // ступенчатый карниз
  box(trimMat, 3.47, 0.05, 0.73, 0, 3.322, 0.012, true);
  box(frameHMat, 3.50, 0.06, 0.735, 0, 3.375, 0.012, true);
  box(frameHMat, 3.44, 0.032, 0.70, 0, 3.42, 0.012, true);
  // волюты по углам карниза
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.019, 7, 20, Math.PI * 1.55), paleMat);
    s.position.set(sx * 1.60, 3.205, 0.345); s.rotation.z = sx > 0 ? -0.55 : Math.PI + 0.55; group.add(s);
    const s2 = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 6, 16, Math.PI * 1.4), trimMat);
    s2.position.set(sx * 1.49, 3.19, 0.345); s2.rotation.z = sx > 0 ? 2.35 : -0.8; group.add(s2);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 9), brass);
    fin.position.set(sx * 1.70, 3.455, 0.34); group.add(fin);
  }
  // бляха «1896» в центре фриза
  const med = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.018, 28), brassDark);
  med.rotation.x = Math.PI / 2; med.position.set(0, 3.235, 0.345); group.add(med);
  const medRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.009, 6, 28), brass);
  medRing.position.set(0, 3.235, 0.356); group.add(medRing);
  const medLabel = lib.labelPlane(['1896'], { worldWidth: 0.115, width: 256, height: 128, bg: '#b98f4f', fg: '#2a1c0c', border: null, padding: 8, weight: 700, selfLit: 0.08 });
  medLabel.position.set(0, 3.235, 0.359); group.add(medLabel);
  for (const sx of [-1, 1]) {
    for (const dx of [0.62, 1.02]) {
      const r = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), brass);
      r.position.set(sx * dx, 3.235, 0.346); r.scale.z = 0.55; group.add(r);
    }
  }

  // ===========================================================================
  // 4. Изделия: 44 сосуда. Сначала — фабрика и правила укладки.
  // ===========================================================================
  const items = [];
  const clusters = [];
  let count = 0;

  const build = (spec, plate = false) => {
    const opts = {
      kind: spec.kind, height: spec.h, radius: spec.r, seed: spec.seed,
      segments: spec.hero ? 36 : 22, color: spec.color,
      pattern: spec.pattern, accent: spec.accent, accent2: spec.accent2,
      handles: spec.handles, lid: spec.lid, finish: spec.finish,
    };
    const v = plate ? createPlate(lib, { ...opts, kind: 'plate' }) : createVessel(lib, opts);
    v.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    const bodyMesh = v.children.find((c) => c.isMesh);
    if (bodyMesh && spec.cast) bodyMesh.castShadow = true; // тень — только корпус ключевых сосудов
    return v;
  };

  // одиночный сосуд на полке
  const put = (level, spec, isPlate = false) => {
    const v = build(spec, isPlate);
    v.position.set(spec.x, LEVELS[level], spec.z);
    v.rotation.y = spec.ry ?? 0;
    if (spec.sc) v.scale.setScalar(spec.sc);
    group.add(v); items.push(v); count += 1;
    clusters.push({ objs: [v], level, featured: !!spec.featured });
    return v;
  };
  // стопка одинаковых сосудов (клонов): миски, кружки, стопки
  const pile = (level, spec) => {
    const dy = spec.dy ?? 0.055;
    const proto = build(spec);
    proto.position.set(spec.x, LEVELS[level], spec.z); proto.rotation.y = spec.ry ?? 0;
    if (spec.sc) proto.scale.setScalar(spec.sc);
    group.add(proto); items.push(proto); count += 1;
    const objs = [proto];
    for (let i = 1; i < spec.n; i += 1) {
      const c = proto.clone(true);
      c.position.set(spec.x + (spec.jx ?? 0) * (i % 2 ? 1 : -1), LEVELS[level] + i * dy, spec.z + (spec.jz ?? 0) * (i % 2 ? 1 : -1));
      c.rotation.y = (spec.ry ?? 0) + i * (spec.step ?? 0.6);
      if (c.children[0] && c.children[0].isMesh) c.children[0].castShadow = false;
      group.add(c); objs.push(c); items.push(c); count += 1;
    }
    clusters.push({ objs, level });
    return objs;
  };
  // тарелка, прислонённая к задней стенке
  const leanPlate = (level, spec) => {
    const sc = spec.sc ?? 0.9;
    const theta = 1.24;
    const v = createPlate(lib, { height: spec.h, radius: spec.r, seed: spec.seed, segments: 32, color: spec.color });
    v.scale.setScalar(sc);
    v.traverse((o) => { if (o.isMesh) { o.castShadow = !!spec.cast; o.receiveShadow = true; } });
    // роспись — напрямую через createPaintedGlaze (пластина = один меш)
    if (spec.style) {
      const mat = createPaintedGlaze(lib, { base: spec.color, accent: spec.accent, accent2: spec.accent2, style: spec.style, seed: spec.seed * 13 + 7 });
      v.traverse((o) => { if (o.isMesh) o.material = mat; });
    }
    const R = (v.userData.radius || spec.r) * sc;
    const H = (v.userData.height || 0.048) * sc;
    v.rotation.x = theta;
    v.position.set(spec.x, LEVELS[level] + R * Math.sin(theta) - H * Math.cos(theta) + 0.014, BACK_FACE + R * Math.cos(theta) - H * Math.sin(theta) + 0.046);
    group.add(v); items.push(v); count += 1;
    clusters.push({ objs: [v], level, leaning: true });
    return v;
  };

  // ---- ПОЛКА 0 (y=0.42): крупная терракота, корзина с мелочью ---------------
  put(0, { kind: 'crock', h: 0.40, r: 0.14, x: -1.485, z: -0.02, ry: 0.28, finish: 'terracotta', seed: 301, cast: true });
  put(0, { kind: 'jug', h: 0.35, r: 0.10, x: -1.165, z: -0.02, ry: -0.34, finish: 'terracotta', seed: 302, cast: true });
  pile(0, { kind: 'bowl', n: 2, h: 0.11, r: 0.135, x: -0.80, z: 0.02, dy: 0.05, finish: 'terracotta', ry: 0.25, step: 0.7, seed: 303, cast: true });
  put(0, { kind: 'pot', h: 0.30, r: 0.16, x: -0.285, z: -0.01, ry: 0.2, finish: 'terracotta', seed: 304, cast: true });
  put(0, { kind: 'jug', h: 0.38, r: 0.135, x: 0.80, z: -0.02, ry: 0.28, finish: 'terracotta', seed: 306, cast: true });
  put(0, { kind: 'urn', h: 0.42, r: 0.142, x: 1.32, z: -0.02, ry: 0.2, finish: 'terracottaDark', seed: 307, cast: true });

  // корзина с мини-чашками (центр нижней полки)
  const basketX = 0.24, basketZ = 0.025, basketY = LEVELS[0];
  const basketPts = [[0.55, 0.0], [0.7, 0.012], [0.84, 0.03], [0.94, 0.25], [1.0, 0.62], [1.02, 0.9], [1.02, 1.0], [0.94, 1.0], [0.92, 0.86], [0.87, 0.55], [0.8, 0.25], [0.64, 0.075], [0.42, 0.04], [0, 0.035]].map(([r, y]) => new THREE.Vector2(r * 0.2, y * 0.14));
  const basket = new THREE.Mesh(new THREE.LatheGeometry(basketPts, 26), lib.mats.wicker);
  basket.position.set(basketX, basketY, basketZ); basket.castShadow = false; basket.receiveShadow = true; group.add(basket);
  const bRim = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.014, 6, 28), lib.mats.rope);
  bRim.rotation.x = Math.PI / 2; bRim.position.set(basketX, basketY + 0.14, basketZ); bRim.castShadow = false; group.add(bRim);
  const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.16, 0.02, 24), lib.mats.rope);
  bBase.position.set(basketX, basketY + 0.028, basketZ); group.add(bBase);
  // liner
  const liner = new THREE.Mesh(new THREE.CircleGeometry(0.175, 24), new THREE.MeshStandardMaterial({ color: 0xcabda1, roughness: 0.98 }));
  liner.rotation.x = -Math.PI / 2; liner.position.set(basketX, basketY + 0.062, basketZ); group.add(liner);
  // две бечёвочные ручки корзины
  for (const sx of [-1, 1]) {
    const handleArc = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.009, 5, 16, Math.PI), lib.mats.rope);
    handleArc.position.set(basketX + sx * 0.17, basketY + 0.14, basketZ); handleArc.rotation.z = 0; handleArc.rotation.y = Math.PI / 2; group.add(handleArc);
  }
  // три мини-чашки внутри (без ручек, чтобы стояли плотно)
  const miniCups = [
    { x: 0.0, z: 0.10, h: 0.118, r: 0.056, color: PAL[15], seed: 311, ry: 0.5 },
    { x: -0.087, z: -0.05, h: 0.112, r: 0.053, color: PAL[1], seed: 312, ry: -0.4 },
    { x: 0.087, z: -0.05, h: 0.115, r: 0.055, color: PAL[3], seed: 313, ry: 0.1 },
  ];
  for (const c of miniCups) {
    const v = createVessel(lib, { kind: 'cup', height: c.h, radius: c.r, color: c.color, handles: 'none', segments: 24, seed: c.seed });
    v.position.set(basketX + c.x, basketY + 0.065, basketZ + c.z); v.rotation.y = c.ry;
    v.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    group.add(v); items.push(v); count += 1;
    clusters.push({ objs: [v], level: 0, basket: true });
  }

  // ---- ПОЛКА 1 (y=0.98): нарядная глазурь, Чайникъ «Олива», тарелка ---------
  put(1, { kind: 'ewer', h: 0.37, r: 0.112, x: -1.45, z: -0.03, ry: -0.2, color: PAL[1], pattern: 'bands', accent: PAL[15], accent2: PAL[13], hero: true, seed: 321, cast: true });
  pile(1, { kind: 'bowl', n: 2, h: 0.115, r: 0.18, x: -0.84, z: 0.01, dy: 0.056, color: PAL[7], ry: 0.25, step: 0.7, seed: 322 });
  put(1, { kind: 'teapot', h: 0.25, r: 0.14, x: -0.26, z: -0.02, ry: -0.15, color: PAL[2], pattern: 'bands', accent: PAL[15], accent2: PAL[13], hero: true, seed: 323, cast: true });
  put(1, { kind: 'vase', h: 0.33, r: 0.10, x: 0.135, z: 0.0, ry: 0.1, color: PAL[5], seed: 324 });
  put(1, { kind: 'tankard', h: 0.18, r: 0.068, x: 0.39, z: 0.03, ry: -0.45, color: PAL[3], seed: 325 });
  put(1, { kind: 'jug', h: 0.35, r: 0.115, x: 0.77, z: 0.065, ry: 0.25, color: PAL[9], seed: 326, cast: true });
  leanPlate(1, { x: 1.17, sc: 0.9, seed: 327, color: PAL[4], style: 'floral', accent: PAL[0], accent2: PAL[13] });
  put(1, { kind: 'crock', h: 0.36, r: 0.15, x: 1.47, z: 0.09, ry: -0.2, color: PAL[8], seed: 328, cast: true });

  // ---- ПОЛКА 2 (y=1.54): герои, «Лазурь» и карточка товара дня --------------
  put(2, { kind: 'vase', h: 0.42, r: 0.12, x: -1.47, z: -0.03, ry: 0.05, color: PAL[15], pattern: 'floral', accent: PAL[0], accent2: PAL[13], hero: true, seed: 331, cast: true });
  put(2, { kind: 'jar', h: 0.30, r: 0.118, x: -1.184, z: -0.02, ry: 0.25, color: PAL[3], seed: 332 });
  pile(2, { kind: 'bowl', n: 2, h: 0.11, r: 0.145, x: -0.818, z: 0.02, dy: 0.05, color: PAL[5], ry: 0.2, step: 0.7, seed: 333 });
  put(2, { kind: 'ewer', h: 0.36, r: 0.105, x: -0.36, z: -0.02, ry: -0.25, color: PAL[1], pattern: 'dots', accent: PAL[15], accent2: PAL[13], hero: true, seed: 334, cast: true });
  put(2, { kind: 'teapot', h: 0.26, r: 0.14, x: 0.85, z: -0.02, ry: 0.12, color: PAL[2], pattern: 'lozenge', accent: PAL[15], accent2: PAL[5], hero: true, seed: 336, cast: true });
  put(2, { kind: 'amphora', h: 0.40, r: 0.135, x: 1.42, z: -0.03, ry: -0.2, color: PAL[9], pattern: 'bands', accent: PAL[15], accent2: PAL[13], hero: true, seed: 337, cast: true });

  // ---- ПОЛКА 3 (y=2.10): кружки, чайник, миски, бутылка, ткань --------------
  pile(3, { kind: 'mug', n: 2, h: 0.15, r: 0.075, x: -1.44, z: 0.02, dy: 0.067, color: PAL[0], ry: -0.5, step: 0.9, seed: 341 });
  put(3, { kind: 'vase', h: 0.34, r: 0.10, x: -1.09, z: 0.01, ry: 0.1, color: PAL[12], seed: 342 });
  leanPlate(3, { x: -0.82, sc: 0.82, seed: 343, color: PAL[15], style: 'dots', accent: PAL[1], accent2: PAL[13] });
  put(3, { kind: 'teapot', h: 0.24, r: 0.13, x: -0.265, z: -0.02, ry: -0.12, color: PAL[13], seed: 344, cast: true });
  put(3, { kind: 'cup', h: 0.105, r: 0.062, x: 0.10, z: 0.02, ry: -0.4, color: PAL[15], seed: 345 });
  put(3, { kind: 'jar', h: 0.28, r: 0.125, x: 0.375, z: -0.02, ry: 0.2, color: PAL[10], seed: 346 });
  pile(3, { kind: 'bowl', n: 2, h: 0.115, r: 0.18, x: 0.84, z: 0.0, dy: 0.056, color: PAL[1], ry: 0.25, step: 0.7, seed: 347 });
  put(3, { kind: 'bottle', h: 0.35, r: 0.075, x: 1.30, z: -0.02, ry: 0.15, color: PAL[2], seed: 348 });

  // ---- ПОЛКА 4 (y=2.66): верх — ваза с сухоцветом, мелочь ------------------
  pile(4, { kind: 'bowl', n: 2, h: 0.105, r: 0.165, x: -1.42, z: 0.01, dy: 0.052, color: PAL[0], ry: 0.2, step: 0.7, seed: 351 });
  put(4, { kind: 'cup', h: 0.11, r: 0.06, x: -0.98, z: 0.04, ry: -0.3, color: PAL[3], seed: 352 });
  put(4, { kind: 'vaseHigh', h: 0.34, r: 0.085, x: -0.22, z: -0.03, ry: 0.1, color: PAL[0], pattern: 'lozenge', accent: PAL[15], accent2: PAL[13], hero: true, seed: 353, cast: true });
  put(4, { kind: 'mug', h: 0.15, r: 0.075, x: 0.16, z: 0.02, ry: -0.42, color: PAL[8], seed: 354 });
  put(4, { kind: 'jar', h: 0.27, r: 0.11, x: 0.86, z: -0.02, ry: 0.2, color: PAL[1], seed: 356 });
  put(4, { kind: 'cup', h: 0.11, r: 0.06, x: 1.18, z: 0.04, ry: -0.3, color: PAL[15], seed: 357 });

  // ---- ТОВАР ДНЯ: кувшин «Лазурь» -------------------------------------------
  const feat = createVessel(lib, {
    kind: 'jug', height: 0.455, radius: 0.143, segments: 44, hero: true, seed: 777,
    color: PAL[0], pattern: 'floral', accent: PAL[15], accent2: PAL[13],
  });
  feat.name = 'featured-lazur';
  feat.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  if (feat.children[0] && feat.children[0].isMesh) feat.children[0].castShadow = true;
  const FEAT_BASE = { x: 0.01, y: LEVELS[2], z: -0.045, ry: -0.38 };
  feat.position.set(FEAT_BASE.x, FEAT_BASE.y, FEAT_BASE.z); feat.rotation.y = FEAT_BASE.ry;
  group.add(feat); items.push(feat); count += 1;
  clusters.push({ objs: [feat], level: 2, featured: true });

  // ===========================================================================
  // 5. Детали: корзина уже стоит; ткань, колокольчик, сухоцвет, карточка
  // ===========================================================================
  // сложенная ткань на полке 3 (правый край)
  const linenA = mapped(lib.mats.canvas, 2.2, 1.2, 0, 0xd9c9a9);
  const linenB = mapped(lib.mats.canvas, 2.2, 1.2, 0, 0x9aa792);
  const cl1 = box(linenA, 0.155, 0.030, 0.125, 1.52, LEVELS[3] + 0.016, 0.115, false); cl1.rotation.y = 0.08;
  const cl2 = box(linenB, 0.148, 0.028, 0.118, 1.52, LEVELS[3] + 0.045, 0.118, false); cl2.rotation.y = -0.05;
  const cl3 = box(linenA, 0.135, 0.024, 0.105, 1.52, LEVELS[3] + 0.071, 0.122, false); cl3.rotation.y = 0.04;
  // бечёвка вокруг ткани
  const clTie = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 5, 10), lib.mats.rope);
  clTie.position.set(1.52, LEVELS[3] + 0.058, 0.118); clTie.rotation.y = 0.07; clTie.scale.set(1.0, 2.0, 1.0); group.add(clTie);

  // латунный колокольчик на полке 4
  const bellX = 0.40, bellZ = 0.135, bellY = LEVELS[4];
  const bellPts = [[0.008, 0.0], [0.035, 0.004], [0.05, 0.02], [0.056, 0.055], [0.046, 0.10], [0.035, 0.118], [0.02, 0.124], [0.0, 0.124]].map(([r, y]) => new THREE.Vector2(r * 0.72, y * 0.72));
  const bell = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 20), brass);
  bell.position.set(bellX, bellY + 0.014, bellZ); bell.castShadow = false; group.add(bell);
  const bellHandle = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12, Math.PI), brass);
  bellHandle.position.set(bellX, bellY + 0.104, bellZ); bellHandle.rotation.z = 0; group.add(bellHandle);
  cyl(brassDark, 0.036, 0.038, 0.01, bellX, bellY + 0.010, bellZ, 18);

  // сухоцвет в вазе vaseHigh на полке 4
  const sprig = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x6b573a, roughness: 0.95 });
  const seedMat = new THREE.MeshStandardMaterial({ color: 0xc9a56c, roughness: 0.95 });
  const seedMat2 = new THREE.MeshStandardMaterial({ color: 0x9a7750, roughness: 0.95 });
  const stemProto = new THREE.CylinderGeometry(0.004, 0.005, 0.24, 5);
  const sprigs = [
    [-0.07, 0.31, 0.02, 0.22, 0.42, 0.10, seedMat], [0.06, 0.30, 0.05, 0.24, 0.40, 0.30, seedMat2],
    [0.0, 0.32, -0.03, 0.04, 0.40, -0.12, seedMat], [0.09, 0.28, -0.02, 0.28, 0.36, 0.06, seedMat2],
    [-0.04, 0.29, 0.06, -0.16, 0.37, 0.20, seedMat],
  ];
  for (const [x0, y0, z0, x1, y1, z1, sm] of sprigs) {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
    const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
    const s = new THREE.Mesh(stemProto, stemMat); s.scale.y = len / 0.24;
    s.position.copy(a).add(b).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    sprig.add(s);
    for (let k = 0; k < 3; k += 1) {
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03 - k * 0.004, 0), sm);
      head.position.set(x1 + (k - 1) * 0.022, y1 + 0.012 + k * 0.018, z1 + (k - 1) * 0.012);
      head.scale.set(0.85, 1.25, 0.85); head.castShadow = false; sprig.add(head);
    }
  }
  mergeStatic(sprig);
  sprig.position.set(-0.22, LEVELS[4], -0.03); group.add(sprig);

  // ---- карточка «ТОВАРЪ ДНЯ» на латунной подставке --------------------------
  const promo = lib.labelPlane(['ТОВАРЪ ДНЯ', 'Кувшинъ «Лазурь»', '3 р. 50 к.'], {
    worldWidth: 0.26, width: 512, height: 520, bg: '#e2cfa8', fg: '#1f150d', border: '#7c5e36',
    padding: 34, lineHeight: 1.16, weight: 600, selfLit: 0.045,
  });
  promo.position.set(0.375, LEVELS[2] + 0.142, 0.205); promo.rotation.x = -0.16; promo.rotation.y = -0.05;
  group.add(promo);
  // латунная подставка-пюпитр
  box(brassDark, 0.21, 0.012, 0.045, 0.375, LEVELS[2] + 0.006, 0.235, false);
  cyl(brass, 0.03, 0.036, 0.012, 0.275, LEVELS[2] + 0.012, 0.232, 14);
  cyl(brass, 0.03, 0.036, 0.012, 0.475, LEVELS[2] + 0.012, 0.232, 14);
  box(brassDark, 0.022, 0.014, 0.055, 0.375, LEVELS[2] + 0.012, 0.204, false);

  // ===========================================================================
  // 6. Ценники на бечёвке и маленькие номерки
  // ===========================================================================
  const priceTags = [];
  const hangPrice = (x, level, lines, w, opt = {}) => {
    const h = w * (240 / 512);
    const tag = lib.labelPlane(lines, {
      worldWidth: w, width: 512, height: 240, bg: '#e8d8b6', fg: '#2b2117', border: '#8a704c',
      padding: 22, lineHeight: 1.15, weight: 600, selfLit: 0.10,
    });
    const topY = LEVELS[level] - 0.048;
    tag.position.set(x, topY - h / 2, 0.383); tag.rotation.y = opt.ry ?? 0; tag.rotation.x = -0.028;
    group.add(tag); priceTags.push(tag);
    // крючок и бечёвка
    const hook = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), brassDark);
    hook.position.set(x, LEVELS[level] - 0.006, 0.372); group.add(hook);
    for (const s of [-1, 1]) {
      cord(x + s * w * 0.09, LEVELS[level] - 0.008, 0.371, x + s * w * 0.34, topY - 0.008, 0.382, 0.0026);
    }
    // номерок-бирочка рядом (чуть ниже и левее)
    if (opt.num) {
      const num = lib.labelPlane([opt.num], { worldWidth: 0.125, width: 256, height: 128, bg: '#c8a25c', fg: '#2a1d0f', border: '#6b4c24', padding: 16, weight: 700, selfLit: 0.08 });
      num.position.set(x + (opt.numDx ?? w * 0.5 + 0.085), topY - 0.04, 0.384); num.rotation.y = opt.ry ?? 0;
      group.add(num);
      cord(x + w * 0.42, LEVELS[level] - 0.008, 0.371, x + w * 0.42 + 0.065, topY - 0.004, 0.382, 0.0022);
    }
    return tag;
  };
  hangPrice(-0.02, 2, ['Кувшинъ «Лазурь»', '3 р. 50 к.'], 0.46, { num: '№ 12', numDx: 0.30 });
  hangPrice(-1.16, 2, ['Ваза', '1 р. 80 к.'], 0.29, { num: '№ 07', numDx: -0.22 });
  hangPrice(-0.20, 1, ['Чайникъ «Олива»', '2 р. 10 к.'], 0.44, { num: '№ 19', numDx: 0.295 });
  hangPrice(0.82, 3, ['Миска', '35 к.'], 0.26, { num: '№ 23', numDx: 0.20, ry: -0.02 });

  // номера полок на латунных бирках (правый край губки)
  for (let i = 0; i < LEVELS.length; i += 1) {
    const n = lib.labelPlane(['№ ' + (i + 1)], { worldWidth: 0.115, width: 256, height: 128, bg: '#be9955', fg: '#241809', border: '#6b4c24', padding: 14, weight: 700, selfLit: 0.07 });
    n.position.set(1.535, LEVELS[i] - 0.024, 0.381); group.add(n);
  }

  // ===========================================================================
  // 7. Вывеска «ГОТОВАЯ ПОСУДА» на правой стене (лицом в комнату)
  // ===========================================================================
  const SY = 4.07;
  const signBoard = box(frameHMat, 2.44, 0.70, 0.032, 0, SY, -0.538, true);
  const sign = lib.makeSign(['ГОТОВАЯ ПОСУДА'], {
    width: 1024, height: 300, textureWidth: 1024, bg: '#1c150f', fg: '#f0dfc0', border: null,
    sub: 'ЛАВКА · ТИХIЙ КРУГЪ', subSize: 52, subColor: '#c9a56c', padding: 62, weight: 700, letterSpacing: 3,
    emissive: '#ffffff', emissiveIntensity: 0.10,
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 2.26 / sign.aspect), sign.material);
  signMesh.position.set(0, SY, -0.519); group.add(signMesh);
  // рама
  for (const sy of [-1, 1]) {
    box(paleMat, 2.50, 0.052, 0.075, 0, SY + sy * 0.345, -0.512, true);
    box(brass, 2.34, 0.011, 0.012, 0, SY + sy * 0.298, -0.478);
  }
  for (const sx of [-1, 1]) {
    box(paleMat, 0.052, 0.74, 0.075, sx * 1.225, SY, -0.512, true);
    box(brass, 0.011, 0.60, 0.012, sx * 1.172, SY, -0.478);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 9), brass);
    knob.position.set(sx * 1.218, SY + sy * 0.338, -0.47); group.add(knob);
  }
  // латунные подвесы к стене
  for (const sx of [-1, 1]) {
    cord(sx * 0.72, SY + 0.37, -0.52, sx * 0.72, SY + 0.48, -0.543, 0.008, brassDark);
    const hook = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), brassDark);
    hook.position.set(sx * 0.72, SY + 0.48, -0.543); group.add(hook);
  }
  // маленькая корона-навершие над вывеской
  const crest = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.020, 7, 20, Math.PI), paleMat);
  crest.position.set(0, SY + 0.40, -0.53); group.add(crest);
  const crestGem = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 9), brass);
  crestGem.position.set(0, SY + 0.502, -0.53); group.add(crestGem);

  // ===========================================================================
  // 8. Товар дня: тёплый свет, ореол, анимация 0.6 с
  // ===========================================================================
  feat.userData.dyn = true;
  const glow = lib.glowSprite(0xffc78a, 0.86, 0);
  glow.position.set(0.0, 1.84, -0.16); group.add(glow);
  const glow2 = lib.glowSprite(0xffd6a0, 0.30, 0);
  glow2.position.set(0.375, 1.72, 0.18); group.add(glow2);
  const spot = new THREE.PointLight(0xffc27a, 0, 1.7, 2);
  spot.position.set(0.0, 2.0, 0.46); group.add(spot);

  const anim = { t: ctx.state.shelfFeatured ? 1 : 0, target: ctx.state.shelfFeatured ? 1 : 0 };
  const setTarget = (v) => { anim.target = v ? 1 : 0; };
  const update = (dt) => {
    if (anim.t !== anim.target) {
      const step = Math.min(Math.abs(anim.target - anim.t), dt / 0.62);
      anim.t += Math.sign(anim.target - anim.t) * step;
    }
    const e = easeInOut(anim.t);
    feat.position.z = FEAT_BASE.z + 0.18 * e;
    feat.position.x = FEAT_BASE.x + 0.012 * e;
    feat.rotation.y = FEAT_BASE.ry + 0.30 * e;
    const s = 1 + 0.04 * e;
    feat.scale.setScalar(s);
    spot.intensity = 0.95 * e;
    glow.material.opacity = 0.24 * e;
    glow2.material.opacity = 0.10 * e;
    promo.material.emissiveIntensity = 0.045 + 0.03 * e;
  };
  update(0);

  // статичные детали (каркас, рама, плетение, ткань, сухоцвет) склеены по материалам
  mergeStatic(group);
  const hit = [group, signMesh, feat];
  return {
    group, hit, update, setTarget, items, clusters, count, levels: LEVELS, featured: feat, promo,
    get animT() { return anim.t; },
    get glowOpacity() { return glow.material.opacity; },
    get lightIntensity() { return spot.intensity; },
  };
}
