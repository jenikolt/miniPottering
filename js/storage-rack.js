// miniPottering · storage-rack.js
// Сушильный стеллаж «СУШКА СЫРЦА»: открытый дубовый стеллаж-решётка,
// 36 изделий из сырой глины на баттах, гигрометр, таз с водой и губкой.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createVessel } from './ceramics.js';

const LEVELS = [0.56, 1.16, 1.76, 2.36];
const HALF_W = 1.29;
const HALF_D = 0.29;
const TAU = Math.PI * 2;

function easeInOut(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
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

export function createRack(ctx) {
  const { lib } = ctx;
  const tex = lib.textures;
  const rng = lib.rng(189614);
  const group = new THREE.Group();
  group.name = 'drying-rack';
  group.position.set(-4.85, 0, -3.92);
  ctx.scene.add(group);

  // ---- материалы из общей библиотеки (только клоны текстур, без новых загрузок) ----
  const mapped = (base, rx, ry, rot, tint) => {
    const m = base.clone();
    if (tint !== undefined) m.color = new THREE.Color(tint);
    m.map = lib.texRepeat(base.map, rx, ry);
    if (base.bumpMap) m.bumpMap = lib.texRepeat(base.bumpMap, rx, ry);
    if (rot) { m.map.center.set(0.5, 0.5); m.map.rotation = rot; }
    return m;
  };
  const darkOak = mapped(lib.mats.woodDark, 1.5, 1.4);
  const oak = mapped(lib.mats.woodMid, 2.2, 0.55);
  const slat = mapped(lib.mats.woodMid, 0.5, 1.8, Math.PI / 2, 0xf3dfc4);
  const paleOak = mapped(lib.mats.woodLight, 0.55, 1.4, Math.PI / 2);
  const slatMat = lib.mats.woodLight;
  const iron = lib.mats.iron;
  const ironDark = lib.mats.ironDark;
  const brass = lib.mats.brass;
  const brassDark = lib.mats.brassDark;

  // ---- строительные помощники ----
  const box = (mat, w, h, d, x, y, z, cast = false, parent = group) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const cyl = (mat, rTop, rBot, h, x, y, z, seg = 16, cast = false, parent = group) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const bar = (mat, ax, ay, az, bx, by, bz, thick, depth) => {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
    const m = new THREE.Mesh(new THREE.BoxGeometry(thick, len, depth), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const cord = (ax, ay, az, bx, by, bz, r = 0.0035, mat = lib.mats.rope) => {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const dir = new THREE.Vector3().subVectors(b, a); const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 5), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    group.add(m);
    return m;
  };

  // ===========================================================================
  // 1. Деревянный остов: стойки, полки-решётки, раскосы, карниз
  // ===========================================================================
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(darkOak, 0.085, 2.74, 0.085, sx * HALF_W, 1.43, sz * HALF_D, true);
      box(darkOak, 0.125, 0.09, 0.125, sx * HALF_W, 0.045, sz * HALF_D, true);
      box(paleOak, 0.104, 0.022, 0.104, sx * HALF_W, 0.104, sz * HALF_D);
      box(paleOak, 0.112, 0.05, 0.112, sx * HALF_W, 2.775, sz * HALF_D);
    }
  }

  // полки-решётки: продольные планки с зазорами (instanced — один draw call на все)
  const slatCount = 17;
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.026, 0.60), slatMat, slatCount * LEVELS.length);
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let ii = 0;
  for (const y of LEVELS) {
    for (let i = 0; i < slatCount; i += 1) {
      dummy.position.set(-1.12 + i * 0.14, y - 0.013, -0.02);
      dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      inst.setMatrixAt(ii, dummy.matrix); ii += 1;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.name = 'slats';
  group.add(inst);

  // продольные и боковые обвязки под решётками
  const longRails = new THREE.InstancedMesh(new THREE.BoxGeometry(2.62, 0.052, 0.045), oak, 8);
  const sideRails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.052, 0.58), oak, 8);
  longRails.receiveShadow = true; sideRails.receiveShadow = true;
  let ri2 = 0;
  for (const y of LEVELS) {
    for (const z of [-0.295, 0.295]) {
      dummy.position.set(0, y - 0.05, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      longRails.setMatrixAt(ri2, dummy.matrix); ri2 += 1;
    }
  }
  let si2 = 0;
  for (const y of LEVELS) {
    for (const x of [-1.205, 1.205]) {
      dummy.position.set(x, y - 0.05, 0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      sideRails.setMatrixAt(si2, dummy.matrix); si2 += 1;
    }
  }
  longRails.instanceMatrix.needsUpdate = true; sideRails.instanceMatrix.needsUpdate = true;
  group.add(longRails, sideRails);

  // раскосы на боках (в плоскости YZ) — по два на сторону
  for (const sx of [-1, 1]) {
    bar(oak, sx * 1.298, 0.16, 0.30, sx * 1.298, 1.02, -0.30, 0.032, 0.05);
    bar(oak, sx * 1.298, 1.26, 0.30, sx * 1.298, 2.30, -0.30, 0.032, 0.05);
  }
  // задняя верхняя царга и нижняя стяжка
  box(darkOak, 2.62, 0.06, 0.04, 0, 2.56, -0.30, true);
  box(darkOak, 2.62, 0.05, 0.04, 0, 0.26, -0.30, true);

  // верхний карниз
  box(darkOak, 2.76, 0.058, 0.72, 0, 2.835, 0, true);
  box(oak, 2.80, 0.04, 0.745, 0, 2.884, 0, true);
  box(oak, 2.66, 0.105, 0.035, 0, 2.792, 0.342, true);
  const dent = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.048, 0.03), paleOak, 13);
  for (let i = 0; i < 13; i += 1) {
    dummy.position.set(-1.2 + i * 0.2, 2.724, 0.338); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    dent.setMatrixAt(i, dummy.matrix);
  }
  dent.instanceMatrix.needsUpdate = true; group.add(dent);
  // резные капители-кронштейны под карнизом
  for (const sx of [-1, 1]) {
    box(paleOak, 0.16, 0.05, 0.10, sx * 1.17, 2.742, 0.31, true);
    box(oak, 0.07, 0.16, 0.07, sx * 1.245, 2.685, 0.31, true).rotation.z = sx * 0.22;
    const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 6, 16, Math.PI * 1.45), paleOak);
    scroll.position.set(sx * 1.29, 2.665, 0.335); scroll.rotation.z = sx > 0 ? -0.4 : Math.PI + 0.4;
    scroll.castShadow = true; group.add(scroll);
  }

  // железные уголки под полками и гвозди (instanced)
  const angleV = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.075, 0.05), iron, 8);
  const angleH = new THREE.InstancedMesh(new THREE.BoxGeometry(0.065, 0.012, 0.05), iron, 8);
  const nails = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 5), ironDark, 16);
  let ai = 0, ni = 0;
  for (const y of LEVELS) {
    for (const sx of [-1, 1]) {
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(sx * 1.243, y - 0.055, 0.285); dummy.updateMatrix(); angleV.setMatrixAt(ai, dummy.matrix);
      dummy.position.set(sx * 1.222, y - 0.048, 0.285); dummy.updateMatrix(); angleH.setMatrixAt(ai, dummy.matrix);
      ai += 1;
      for (const z of [0.333, 0.0, -0.333]) {
        dummy.position.set(sx * (HALF_W - (z === 0.333 || z === -0.333 ? 0 : 0)), y - 0.075, z);
        dummy.position.x = sx * HALF_W; dummy.position.z = z > 0 ? 0.336 : z < 0 ? -0.336 : sx * 0;
        dummy.rotation.set(0, 0, 0);
        if (z === 0) { dummy.position.x = sx * 1.336; dummy.position.z = -0.02; }
        dummy.updateMatrix(); nails.setMatrixAt(ni, dummy.matrix); ni += 1;
      }
    }
  }
  angleV.instanceMatrix.needsUpdate = true; angleH.instanceMatrix.needsUpdate = true; nails.instanceMatrix.needsUpdate = true;
  group.add(angleV, angleH, nails);

  // ===========================================================================
  // 2. Под нижней полкой: кирпичи, поддон с баттами, таз с водой и губкой
  // ===========================================================================
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x89573e, roughness: 0.96, metalness: 0.0 });
  const brickDark = new THREE.MeshStandardMaterial({ color: 0x6f4532, roughness: 0.98, metalness: 0.0 });
  const brick = (x, y, z, rot = 0, mat = brickMat) => {
    const b = box(mat, 0.21, 0.095, 0.125, x, y, z, false);
    b.rotation.y = rot; return b;
  };
  brick(-1.02, 0.0475, 0.06, 0.05);
  brick(-0.80, 0.0475, 0.015, -0.07, brickDark);
  brick(-0.93, 0.1425, 0.035, 0.11);
  // доска-поддон на кирпичах
  box(oak, 0.60, 0.032, 0.34, -0.92, 0.208, 0.02, true);
  box(darkOak, 0.60, 0.022, 0.035, -0.92, 0.185, 0.17);
  box(darkOak, 0.60, 0.022, 0.035, -0.92, 0.185, -0.13);
  const battMat = mapped(lib.mats.woodLight, 2.0, 1.3, 0, 0xe8d2ae);
  const battGeo = new THREE.CylinderGeometry(1, 1, 0.016, 22);
  const addBatt = (x, y, z, r, h = 0.014) => {
    const m = new THREE.Mesh(battGeo, battMat);
    m.scale.set(r, h / 0.016, r); m.position.set(x, y + h / 2, z);
    m.castShadow = false; m.receiveShadow = true; group.add(m);
    return m;
  };
  addBatt(-0.99, 0.224, 0.02, 0.105);
  addBatt(-0.99, 0.238, 0.02, 0.105, 0.012);
  addBatt(-0.80, 0.224, 0.04, 0.086);
  // ещё пара кирпичей в центре
  brick(-0.35, 0.0475, -0.10, 0.04, brickDark);
  brick(-0.12, 0.0475, -0.13, -0.05);
  brick(-0.23, 0.1425, -0.11, 0.02);

  // таз (латунно-медный) с водой, губкой и тряпкой
  const basinX = 0.83, basinZ = 0.02;
  const basinPts = [[0.48, 0.0], [0.63, 0.012], [0.8, 0.035], [0.93, 0.085], [1.0, 0.14], [0.985, 0.155], [0.94, 0.15], [0.86, 0.09], [0.66, 0.03], [0.46, 0.018]].map(([r, y]) => new THREE.Vector2(r * 0.225, y));
  const basin = new THREE.Mesh(new THREE.LatheGeometry(basinPts, 28), lib.mats.copper);
  basin.position.set(basinX, 0.005, basinZ); basin.castShadow = false; basin.receiveShadow = true; group.add(basin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.009, 6, 28), lib.mats.brassDark);
  rim.rotation.x = Math.PI / 2; rim.position.set(basinX, 0.142, basinZ); group.add(rim);
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x2e4a47, roughness: 0.05, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.5 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.205, 28), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(basinX, 0.118, basinZ); group.add(water);
  // блик-рябь на воде
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.056, 20), new THREE.MeshBasicMaterial({ color: 0xbfd2c4, transparent: true, opacity: 0.18, depthWrite: false }));
  ripple.rotation.x = -Math.PI / 2; ripple.position.set(basinX - 0.04, 0.119, basinZ + 0.03); group.add(ripple);
  // губка
  const spongeMat = new THREE.MeshStandardMaterial({ color: 0xb79a55, roughness: 0.98, metalness: 0.0 });
  const sponge = box(spongeMat, 0.13, 0.052, 0.085, basinX - 0.02, 0.146, basinZ + 0.035, false);
  sponge.rotation.y = 0.32; sponge.rotation.z = -0.06;
  const holeMat = new THREE.MeshStandardMaterial({ color: 0x8f793f, roughness: 1 });
  for (let i = 0; i < 5; i += 1) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.011 + rng() * 0.007, 6, 4), holeMat);
    p.position.set(basinX - 0.07 + rng() * 0.11, 0.172, basinZ + rng() * 0.055 - 0.005);
    p.scale.y = 0.35; group.add(p);
  }
  // тряпка на краю таза
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xc7b693, roughness: 0.99, metalness: 0.0, map: lib.texRepeat(tex.burlap, 2, 1) });
  const rag = box(clothMat, 0.19, 0.028, 0.11, basinX + 0.215, 0.152, basinZ - 0.12, false);
  rag.rotation.y = -0.28; rag.rotation.z = 0.07;
  const rag2 = box(clothMat, 0.12, 0.028, 0.09, basinX + 0.20, 0.128, basinZ - 0.19, false);
  rag2.rotation.y = 0.2;

  // ===========================================================================
  // 3. Глиняные изделия: 36 штук, от крупных внизу к мелочи наверху
  // ===========================================================================
  const clayMats = {
    lower: [0x6c5140, 0x775a45, 0x82634c, 0x8a6a52].map((c, i) => lib.makeClay(c, i === 0)),
    upper: [0x9a7f63, 0xa88a6c, 0xb39676, 0x9d8266].map((c) => lib.makeClay(c, false)),
  };
  const upperFrom = clayMats.upper.map((m) => m.color.clone());
  const upperTo = [0xb09677, 0xbaa183, 0xc3aa8c, 0xb2987b].map((c) => new THREE.Color(c));
  for (const m of clayMats.upper) { m.emissive = new THREE.Color(0x6b4318); m.emissiveIntensity = 0; }

  const items = [];
  const clusters = [];
  let count = 0;

  const buildVessel = (spec) => {
    const upper = spec.level >= 2;
    const terracotta = spec.tone === 'terracotta' || spec.tone === 'terracottaDark';
    const v = createVessel(lib, {
      kind: spec.kind, height: spec.h, radius: spec.r,
      segments: spec.hero ? 34 : 21,
      seed: spec.seed,
      finish: terracotta ? spec.tone : 'clay',
      handles: spec.handles, lid: spec.lid,
    });
    if (!terracotta) {
      const mats = upper ? clayMats.upper : clayMats.lower;
      const mat = mats[(spec.matIdx ?? 0) % mats.length];
      v.traverse((o) => { if (o.isMesh && o.material === lib.mats.clayRaw) o.material = mat; });
    }
    const cast = !!spec.cast;
    let firstMesh = true;
    v.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = firstMesh && cast; // тень бросает только корпус выбранных сосудов
      o.receiveShadow = true;
      firstMesh = false;
    });
    return v;
  };

  // cluster: { objs, level } — для проверки пересечений в probe
  const addCluster = (objs, level) => { clusters.push({ objs, level }); return objs; };
  const placeOne = (spec, parent = group) => {
    const v = buildVessel(spec);
    v.position.set(spec.x, spec.y, spec.z);
    v.rotation.y = spec.ry ?? 0;
    parent.add(v);
    items.push(v); count += 1;
    return v;
  };
  // одиночное изделие на полке уровня level (y задаётся автоматически, опционально батта)
  const single = (level, spec) => {
    const y = LEVELS[level] + (spec.bat ? 0.015 + (spec.batStack ?? 0) * 0.012 : 0);
    const objs = [];
    if (spec.bat) {
      addBatt(spec.x, LEVELS[level], spec.z, spec.batR ?? Math.max(0.065, spec.r * 1.02));
      if (spec.batStack) for (let k = 0; k < spec.batStack; k += 1) addBatt(spec.x, LEVELS[level] + 0.014 + k * 0.012, spec.z, (spec.batR ?? Math.max(0.065, spec.r * 1.02)) * (1 - k * 0.02), 0.012);
    }
    objs.push(placeOne({ ...spec, level, y }));
    addCluster(objs, level);
    return objs;
  };
  // стопка одинаковых сосудов (клонов): kind 'bowl'|'mug'|'cup'|'plate'
  const stack = (level, spec) => {
    const dy = spec.dy ?? 0.052;
    const baseY = LEVELS[level];
    const objs = [];
    let y0 = baseY;
    if (spec.bat) { addBatt(spec.x, baseY, spec.z, spec.batR ?? Math.max(0.07, spec.r * 1.05)); y0 += 0.014; }
    const proto = buildVessel({ ...spec, level, y: y0, ry: spec.ry ?? 0, h: spec.h, r: spec.r });
    proto.position.set(spec.x, y0, spec.z); proto.rotation.y = spec.ry ?? 0;
    group.add(proto); objs.push(proto); items.push(proto); count += 1;
    for (let i = 1; i < spec.n; i += 1) {
      const c = proto.clone(true);
      c.position.set(spec.x + (spec.jitterX ?? 0) * (i % 2 ? 1 : -1) * 0.6, y0 + i * dy, spec.z + (spec.jitterZ ?? 0) * (i % 2 ? 1 : -1));
      c.rotation.y = (spec.ry ?? 0) + i * (spec.rotStep ?? 0.5);
      group.add(c); objs.push(c); items.push(c); count += 1;
    }
    // при пересборке материала клонов верхнего яруса они уже используют тот же материал
    addCluster(objs, level);
    return objs;
  };

  // --- уровень 0 (низ): крупные сосуды, влажная глина -------------------------
  single(0, { kind: 'jug', h: 0.40, r: 0.125, x: -1.045, z: -0.01, ry: 0.28, matIdx: 0, seed: 201, cast: true });
  single(0, { kind: 'crock', h: 0.40, r: 0.16, x: -0.65, z: -0.02, ry: 0.3, tone: 'terracotta', bat: true, batR: 0.15, seed: 202, cast: true });
  stack(0, { kind: 'bowl', n: 2, h: 0.118, r: 0.18, x: -0.155, z: 0.0, dy: 0.056, matIdx: 1, bat: true, batR: 0.17, seed: 203, ry: 0.2, rotStep: 0.7 });
  single(0, { kind: 'jar', h: 0.35, r: 0.13, x: 0.265, z: -0.02, ry: -0.2, matIdx: 2, bat: true, batR: 0.115, seed: 204 });
  single(0, { kind: 'ewer', h: 0.36, r: 0.112, x: 0.57, z: 0.0, ry: -0.12, matIdx: 1, seed: 205, cast: true });
  single(0, { kind: 'amphora', h: 0.40, r: 0.124, x: 0.945, z: -0.015, ry: 0.22, matIdx: 0, seed: 206, cast: true });

  // --- уровень 1: средние сосуды, часть на баттах -----------------------------
  single(1, { kind: 'amphora', h: 0.42, r: 0.124, x: -1.055, z: -0.02, ry: -0.14, matIdx: 1, seed: 211, cast: true });
  single(1, { kind: 'crock', h: 0.37, r: 0.142, x: -0.655, z: -0.02, ry: -0.25, matIdx: 0, bat: true, batR: 0.13, seed: 212, cast: true });
  stack(1, { kind: 'bowl', n: 2, h: 0.115, r: 0.172, x: -0.225, z: 0.0, dy: 0.058, matIdx: 2, bat: true, batR: 0.16, seed: 213, ry: 0.35, rotStep: 0.8 });
  single(1, { kind: 'jug', h: 0.33, r: 0.105, x: 0.17, z: -0.01, ry: -0.28, matIdx: 3, bat: true, batR: 0.095, seed: 214, cast: true });
  single(1, { kind: 'jar', h: 0.32, r: 0.122, x: 0.48, z: -0.02, ry: 0.25, matIdx: 2, seed: 215 });
  single(1, { kind: 'vaseHigh', h: 0.40, r: 0.065, x: 0.715, z: -0.03, ry: 0.1, matIdx: 1, seed: 216, cast: true });
  single(1, { kind: 'jug', h: 0.30, r: 0.095, x: 0.93, z: 0.0, ry: -0.34, matIdx: 0, seed: 217, cast: true });

  // --- уровень 2: выше — суше и светлее, стопки, крынки ----------------------
  single(2, { kind: 'jug', h: 0.32, r: 0.095, x: -1.065, z: -0.02, ry: 0.2, matIdx: 0, seed: 221, cast: true });
  stack(2, { kind: 'bowl', n: 3, h: 0.115, r: 0.162, x: -0.69, z: 0.0, dy: 0.056, matIdx: 1, bat: true, batR: 0.15, seed: 222, ry: 0.2, rotStep: 0.7 });
  stack(2, { kind: 'mug', n: 2, h: 0.15, r: 0.072, x: -0.315, z: 0.02, dy: 0.066, matIdx: 2, seed: 223, ry: -0.65, rotStep: 0.9 });
  single(2, { kind: 'jar', h: 0.29, r: 0.115, x: 0.045, z: -0.02, ry: 0.3, matIdx: 3, bat: true, batR: 0.10, seed: 224 });
  single(2, { kind: 'jug', h: 0.28, r: 0.09, x: 0.335, z: -0.01, ry: -0.36, matIdx: 1, tone: 'terracotta', bat: true, batR: 0.085, seed: 225, cast: true });
  single(2, { kind: 'crock', h: 0.29, r: 0.12, x: 0.64, z: -0.02, ry: 0.2, matIdx: 0, seed: 226, cast: true });
  single(2, { kind: 'vaseHigh', h: 0.36, r: 0.063, x: 0.875, z: -0.02, ry: 0.15, matIdx: 2, seed: 227, cast: true });
  single(2, { kind: 'bowl', h: 0.085, r: 0.10, x: 1.10, z: 0.03, ry: 0.6, matIdx: 1, bat: true, batR: 0.085, seed: 228 });

  // --- уровень 3 (верх): мелочь, готовая к горну ------------------------------
  stack(3, { kind: 'mug', n: 2, h: 0.15, r: 0.072, x: -1.055, z: 0.0, dy: 0.064, matIdx: 0, seed: 231, ry: -0.55, rotStep: 0.9 });
  stack(3, { kind: 'bowl', n: 2, h: 0.105, r: 0.16, x: -0.68, z: 0.0, dy: 0.052, matIdx: 2, bat: true, batR: 0.145, seed: 232, ry: 0.3, rotStep: 0.8 });
  single(3, { kind: 'jug', h: 0.27, r: 0.085, x: -0.305, z: -0.01, ry: -0.3, matIdx: 1, seed: 233, cast: true });
  single(3, { kind: 'vaseHigh', h: 0.32, r: 0.065, x: -0.015, z: -0.03, ry: 0.12, matIdx: 3, seed: 234, cast: true });
  single(3, { kind: 'jar', h: 0.26, r: 0.105, x: 0.225, z: -0.02, ry: 0.2, matIdx: 0, seed: 235 });
  single(3, { kind: 'cup', h: 0.11, r: 0.06, x: 0.445, z: 0.04, ry: -0.45, matIdx: 1, seed: 236 });
  single(3, { kind: 'jug', h: 0.25, r: 0.085, x: 0.70, z: -0.01, ry: 0.22, matIdx: 2, seed: 237 });
  single(3, { kind: 'bowl', h: 0.085, r: 0.125, x: 1.01, z: 0.02, ry: 0.5, matIdx: 3, bat: true, batR: 0.095, seed: 238 });

  // ===========================================================================
  // 4. Гигрометр на латунной подставке, лоток с губкой (полка 1, правый край)
  // ===========================================================================
  const hygX = 1.085, hygZ = -0.105, hygY = LEVELS[1];
  cyl(brassDark, 0.052, 0.062, 0.018, hygX, hygY + 0.009, hygZ, 20);
  cyl(brass, 0.012, 0.016, 0.085, hygX, hygY + 0.06, hygZ, 10);
  // циферблат
  const dia = document.createElement('canvas'); dia.width = 256; dia.height = 256;
  const dc = dia.getContext('2d');
  const faceGrad = dc.createRadialGradient(112, 104, 8, 128, 128, 126);
  faceGrad.addColorStop(0, '#f6ecd6'); faceGrad.addColorStop(0.72, '#e9dabd'); faceGrad.addColorStop(1, '#b6a07a');
  dc.fillStyle = faceGrad; dc.beginPath(); dc.arc(128, 128, 125, 0, TAU); dc.fill();
  dc.strokeStyle = 'rgba(95,72,42,.6)'; dc.lineWidth = 3; dc.beginPath(); dc.arc(128, 128, 122, 0, TAU); dc.stroke();
  const dialAngle = (v) => (-110 + 220 * (v / 20)) * Math.PI / 180;
  // влажная и сухая зоны
  dc.lineWidth = 9; dc.lineCap = 'round';
  dc.strokeStyle = 'rgba(72,108,110,.85)'; dc.beginPath(); dc.arc(128, 128, 99, -Math.PI / 2 + dialAngle(9), -Math.PI / 2 + dialAngle(20)); dc.stroke();
  dc.strokeStyle = 'rgba(158,88,52,.8)'; dc.beginPath(); dc.arc(128, 128, 99, -Math.PI / 2 + dialAngle(0), -Math.PI / 2 + dialAngle(6)); dc.stroke();
  for (let v = 0; v <= 20; v += 1) {
    const a = dialAngle(v); const major = v % 5 === 0;
    const r0 = major ? 76 : 85, r1 = 93;
    dc.strokeStyle = 'rgba(52,38,22,.92)'; dc.lineWidth = major ? 4 : 2;
    dc.beginPath(); dc.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); dc.lineTo(128 + Math.sin(a) * r1, 128 - Math.cos(a) * r1); dc.stroke();
  }
  dc.fillStyle = '#33261a'; dc.textAlign = 'center'; dc.textBaseline = 'middle';
  for (let v = 0; v <= 20; v += 5) {
    const a = dialAngle(v);
    dc.font = '700 25px Georgia, serif';
    dc.fillText(String(v), 128 + Math.sin(a) * 58, 128 - Math.cos(a) * 58 + 1);
  }
  dc.font = 'italic 600 19px Georgia, serif'; dc.fillStyle = 'rgba(58,42,26,.92)';
  dc.fillText('ГИГРОМЕТРЪ', 128, 203);
  dc.font = '600 13px Georgia, serif'; dc.fillStyle = 'rgba(92,70,42,.85)';
  dc.fillText('ТИХIЙ КРУГЪ · МОСКВА', 128, 222);
  dc.fillStyle = 'rgba(120,86,44,.8)'; dc.font = '600 14px Georgia, serif'; dc.fillText('%', 128, 44);
  // мелкие крапинки старой бумаги
  for (let i = 0; i < 220; i += 1) { dc.fillStyle = 'rgba(70,52,30,' + (0.03 + rng() * 0.09) + ')'; dc.beginPath(); dc.arc(rng() * 256, rng() * 256, 0.6 + rng() * 1.6, 0, TAU); dc.fill(); }
  const diaTex = new THREE.CanvasTexture(dia); diaTex.colorSpace = THREE.SRGBColorSpace; diaTex.anisotropy = 8; diaTex.name = 'hygrometer';
  const dialGroup = new THREE.Group(); dialGroup.position.set(hygX, hygY + 0.165, hygZ); dialGroup.rotation.x = -0.1; group.add(dialGroup);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.026, 28), brassDark);
  back.rotation.x = Math.PI / 2; back.position.z = -0.012; back.castShadow = true; dialGroup.add(back);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.012, 8, 32), brass);
  ring.position.z = 0.012; ring.castShadow = false; dialGroup.add(ring);
  const faceMat = new THREE.MeshStandardMaterial({ map: diaTex, roughness: 0.58, metalness: 0.0, emissive: 0xffffff, emissiveMap: diaTex, emissiveIntensity: 0.13 });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.086, 36), faceMat);
  face.position.z = 0.013; dialGroup.add(face);
  const needlePivot = new THREE.Group(); needlePivot.position.z = 0.019; dialGroup.add(needlePivot);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.064, 0.0035), new THREE.MeshStandardMaterial({ color: 0x2a2119, roughness: 0.5, metalness: 0.4 }));
  needle.position.y = 0.024; needlePivot.add(needle);
  const needleTail = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.0035), new THREE.MeshStandardMaterial({ color: 0x7a2f22, roughness: 0.6 }));
  needleTail.position.y = -0.012; needlePivot.add(needleTail);
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 8), brass);
  pin.position.z = 0.004; pin.scale.z = 0.6; needlePivot.add(pin);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.085, 32), new THREE.MeshPhysicalMaterial({ color: 0xcfe0d8, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false }));
  glass.position.z = 0.026; dialGroup.add(glass);

  // лоток с мокрой губкой и тряпочкой (перед гигрометром, правее)
  const trayX = 1.085, trayZ = 0.155;
  box(lib.mats.tin, 0.235, 0.012, 0.145, trayX, hygY + 0.006, trayZ, false);
  box(lib.mats.tin, 0.235, 0.022, 0.008, trayX, hygY + 0.017, trayZ + 0.07);
  box(lib.mats.tin, 0.235, 0.022, 0.008, trayX, hygY + 0.017, trayZ - 0.07);
  box(lib.mats.tin, 0.008, 0.022, 0.145, trayX - 0.115, hygY + 0.017, trayZ);
  box(lib.mats.tin, 0.008, 0.022, 0.145, trayX + 0.115, hygY + 0.017, trayZ);
  const traySponge = box(spongeMat, 0.125, 0.045, 0.075, trayX - 0.035, hygY + 0.04, trayZ + 0.002, false);
  traySponge.rotation.y = 0.18;
  const trayCloth = box(clothMat, 0.085, 0.028, 0.085, trayX + 0.062, hygY + 0.032, trayZ - 0.005, false);
  trayCloth.rotation.y = -0.22;


  // ===========================================================================
  // 5. Табличка «СУШКА СЫРЦА», меловая пометка, ярлычки на бечёвке
  // ===========================================================================
  // тёмная дубовая доска на стене (за стеллажом)
  box(darkOak, 1.66, 0.60, 0.035, 0, 3.47, -0.645, true);
  const signX = 0, signY = 3.47, signZ = -0.622;
  const sign = lib.makeSign(['СУШКА'], {
    width: 1024, height: 330, textureWidth: 1024, bg: '#1e1711', fg: '#eedcb7', border: null,
    sub: 'СЫРЦА · ПАРТIЯ № 14', subSize: 60, subColor: '#c8a46b', padding: 66, weight: 700, letterSpacing: 5,
  });
  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.48 / sign.aspect), sign.material);
  signPlane.position.set(signX, signY, signZ); group.add(signPlane);
  // рама: тонкие дубовые и латунные планки
  box(paleOak, 1.68, 0.034, 0.05, 0, signY + 0.275, -0.607, true);
  box(paleOak, 1.68, 0.034, 0.05, 0, signY - 0.275, -0.607, true);
  box(paleOak, 0.034, 0.58, 0.05, -0.823, signY, -0.607, true);
  box(paleOak, 0.034, 0.58, 0.05, 0.823, signY, -0.607, true);
  box(brass, 1.60, 0.010, 0.012, 0, signY + 0.238, -0.586);
  box(brass, 1.60, 0.010, 0.012, 0, signY - 0.238, -0.586);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), brass);
    knob.position.set(sx * 0.812, signY + sy * 0.268, -0.585); knob.castShadow = false; group.add(knob);
  }
  // подвесы к стене
  for (const sx of [-1, 1]) {
    cord(sx * 0.62, signY + 0.30, -0.64, sx * 0.62, signY + 0.42, -0.652, 0.006, brassDark);
    const hook = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), brassDark);
    hook.position.set(sx * 0.62, signY + 0.42, -0.652); group.add(hook);
  }

  // меловая дощечка под вывеской
  box(new THREE.MeshStandardMaterial({ color: 0x1d1e1b, roughness: 0.95 }), 0.82, 0.205, 0.026, 0, 3.045, -0.655, true);
  box(paleOak, 0.86, 0.024, 0.035, 0, 3.153, -0.644, true);
  box(paleOak, 0.86, 0.024, 0.035, 0, 2.937, -0.644, true);
  box(paleOak, 0.024, 0.24, 0.035, -0.418, 3.045, -0.644, true);
  box(paleOak, 0.024, 0.24, 0.035, 0.418, 3.045, -0.644, true);
  const chalkCanvas = document.createElement('canvas'); chalkCanvas.width = 512; chalkCanvas.height = 128;
  const ck = chalkCanvas.getContext('2d');
  ck.clearRect(0, 0, 512, 128);
  ck.textAlign = 'center'; ck.textBaseline = 'middle';
  ck.font = 'italic 600 48px "Palatino Linotype", Georgia, serif';
  ck.fillStyle = 'rgba(236,229,212,.93)'; ck.fillText('Партiя № 14 · 21 окт.', 256, 62);
  for (let i = 0; i < 260; i += 1) { ck.fillStyle = 'rgba(30,30,27,' + (0.25 + rng() * 0.5) + ')'; ck.beginPath(); ck.arc(rng() * 512, rng() * 128, 0.5 + rng() * 1.5, 0, TAU); ck.fill(); }
  ck.strokeStyle = 'rgba(230,222,204,.55)'; ck.lineWidth = 3; ck.beginPath(); ck.moveTo(90, 98); ck.bezierCurveTo(180, 93, 330, 101, 424, 96); ck.stroke();
  const chalkTex = new THREE.CanvasTexture(chalkCanvas); chalkTex.colorSpace = THREE.SRGBColorSpace; chalkTex.anisotropy = 8;
  const chalkMat = new THREE.MeshStandardMaterial({ map: chalkTex, transparent: true, depthWrite: false, roughness: 0.95, emissive: 0xffffff, emissiveMap: chalkTex, emissiveIntensity: 0.1 });
  const chalkPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.19), chalkMat);
  chalkPlane.position.set(0, 3.045, -0.639); chalkPlane.renderOrder = 2; group.add(chalkPlane);

  // бумажные ярлычки на бечёвке
  const litTags = [];
  const makeHangTag = (postX, y, lines, opt = {}) => {
    const w = opt.w ?? 0.20;
    const h = w * (300 / 512);
    const tag = lib.labelPlane(lines, {
      worldWidth: w, width: 512, height: 300, bg: '#e7d7b5', fg: '#2e2318', border: '#8a704c',
      padding: 24, lineHeight: 1.14, weight: 600, sub: null, selfLit: 0, font: '"Palatino Linotype", Georgia, serif',
    });
    tag.position.set(postX + (opt.dx ?? 0), y, 0.369);
    tag.rotation.y = opt.ry ?? 0;
    group.add(tag);
    if (opt.lit) litTags.push(tag);
    // бечёвка: от гвоздика на стойке к двум верхним уголкам
    const topY = y + h / 2;
    const nailY = y + h / 2 + 0.10;
    const nailX = postX + (opt.dx ?? 0) * 0.4;
    const nail = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), brassDark);
    nail.position.set(nailX, nailY, 0.34); group.add(nail);
    const two = [[postX + (opt.dx ?? 0) - w * 0.34, topY - 0.01, 0.366], [postX + (opt.dx ?? 0) + w * 0.34, topY - 0.01, 0.366]];
    for (const [tx, ty, tz] of two) cord(nailX, nailY, 0.342, tx, ty, tz, 0.0032);
    return tag;
  };
  makeHangTag(-HALF_W, 2.06, ['ПАРТIЯ № 14', '21 окт. 1896'], { w: 0.205, dx: 0.114, ry: 0.16, lit: true });
  makeHangTag(HALF_W, 2.15, ['ВЕРХ · СУХО', 'К ГОРНУ'], { w: 0.19, dx: -0.12, ry: -0.16, lit: true });
  makeHangTag(-HALF_W, 1.40, ['НЕ ТРОГАТЬ', 'СЫРЕЦ'], { w: 0.185, dx: 0.108, ry: 0.13 });
  makeHangTag(HALF_W, 0.88, ['ОБРАЗЦЫ', '№ 4–7'], { w: 0.175, dx: -0.106, ry: -0.12 });

  // тёплый ореол и мягкая подсветка «проверенных» верхних полок
  const glows = [];
  for (const [gx, gy, gz, gs] of [[-0.68, 2.57, -0.06, 0.62], [-0.01, 2.60, -0.02, 0.56], [0.69, 2.55, -0.04, 0.6]]) {
    const s = lib.glowSprite(0xffc27a, gs, 0);
    s.position.set(gx, gy, gz); group.add(s); glows.push(s);
  }
  const checkLight = new THREE.PointLight(0xffc382, 0, 2.4, 2);
  checkLight.position.set(0.1, 2.86, 0.56); group.add(checkLight);

  // ===========================================================================
  // 6. Анимация «Проверить сушку»
  // ===========================================================================
  const anim = { t: ctx.state.rackChecked ? 1 : 0, target: ctx.state.rackChecked ? 1 : 0 };
  const NEEDLE_WET = -0.19, NEEDLE_DRY = 0.77;
  const setTarget = (v) => { anim.target = v ? 1 : 0; };
  const update = (dt) => {
    if (anim.t !== anim.target) {
      const step = Math.min(Math.abs(anim.target - anim.t), dt * 0.72);
      anim.t += Math.sign(anim.target - anim.t) * step;
    }
    const e = easeInOut(anim.t);
    const flash = Math.sin(Math.PI * Math.max(0, Math.min(1, anim.t * 1.35)));
    needlePivot.userData.dyn = true;
    needlePivot.rotation.z = THREE.MathUtils.lerp(NEEDLE_WET, NEEDLE_DRY, e);
    for (let i = 0; i < clayMats.upper.length; i += 1) {
      const m = clayMats.upper[i];
      m.color.copy(upperFrom[i]).lerp(upperTo[i], e);
      m.emissiveIntensity = 0.03 * e + 0.12 * flash;
    }
    for (const tag of litTags) tag.material.emissiveIntensity = 0.52 * e;
    for (const s of glows) s.material.opacity = 0.24 * e;
    checkLight.intensity = 0.85 * e;
    chalkMat.emissiveIntensity = 0.1 + 0.18 * e;
    faceMat.emissiveIntensity = 0.13 + 0.1 * e;
  };
  update(0);

  // статичные детали каркаса склеены по материалам (меньше draw calls / shadow-пассов)
  mergeStatic(group);

  // подсветка для hit-теста: группа + инстансированные решётки
  const hit = [group, inst, longRails, sideRails];
  return {
    group, hit, update, setTarget, items, clusters, count, levels: LEVELS,
    get needleAngle() { return needlePivot.rotation.z; },
    get animT() { return anim.t; },
  };
}
