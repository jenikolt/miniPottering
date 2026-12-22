// miniPottering · props.js
// Глина, глазурь и верстак: сборка трёх зон, регистрация интерактивов и общий update.
import * as THREE from 'three';
import { createClayPallet } from './props-clay.js';
import { createGlazeTable } from './props-glaze.js';
import { createWorkbench } from './props-bench.js';

const TAU = Math.PI * 2;
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t) => { const k = clamp01(t); return k * k * (3 - 2 * k); };
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);

// -----------------------------------------------------------------------------
// Кит примитивов: геометрии кэшируются, тени включаются только явно.
// -----------------------------------------------------------------------------
function makeKit(ctx) {
  const { lib } = ctx;
  const cache = new Map();
  const memo = (key, make) => { let g = cache.get(key); if (!g) { g = make(); cache.set(key, g); } return g; };
  const boxGeo = (w, h, d) => memo('b|' + w + '|' + h + '|' + d, () => new THREE.BoxGeometry(w, h, d));
  const cylGeo = (rt, rb, h, seg = 12, open = false) => memo('c|' + rt + '|' + rb + '|' + h + '|' + seg + '|' + (open ? 1 : 0), () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
  const sphGeo = (r, ws = 12, hs = 8) => memo('s|' + r + '|' + ws + '|' + hs, () => new THREE.SphereGeometry(r, ws, hs));
  const torGeo = (r, t, rs = 6, ts = 18, arc = TAU) => memo('t|' + r + '|' + t + '|' + rs + '|' + ts + '|' + arc, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
  const latheGeo = (pts, seg = 24, phiStart = 0, phiLength = TAU) => memo('l|' + JSON.stringify(pts) + '|' + seg + '|' + phiStart + '|' + phiLength, () => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg, phiStart, phiLength));
  const circleGeo = (r, seg = 40) => memo('o|' + r + '|' + seg, () => { const g = new THREE.CircleGeometry(r, seg); g.rotateX(-Math.PI / 2); return g; });

  function place(m, x = 0, y = 0, z = 0, o = {}) {
    m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
    if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
    if (o.cast) m.castShadow = true; if (o.receive) m.receiveShadow = true;
    if (o.name) m.name = o.name;
    return m;
  }
  function add(parent, geo, mat, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Mesh(geo, mat); place(m, x, y, z, o); parent.add(m); return m;
  }
  const box = (parent, mat, w, h, d, x, y, z, o) => add(parent, boxGeo(w, h, d), mat, x, y, z, o);
  const cyl = (parent, mat, rt, rb, h, seg, x, y, z, o) => add(parent, cylGeo(rt, rb, h, seg), mat, x, y, z, o);
  const sph = (parent, mat, r, x, y, z, o) => add(parent, sphGeo(r), mat, x, y, z, o);
  const torus = (parent, mat, r, t, x, y, z, o = {}) => add(parent, torGeo(r, t, o.rs || 6, o.ts || 18, o.arc ?? TAU), mat, x, y, z, o);
  const lathe = (parent, mat, pts, seg, x, y, z, o) => add(parent, latheGeo(pts, seg, o?.phiStart || 0, o?.phiLength ?? TAU), mat, x, y, z, o);
  const disc = (parent, mat, r, seg, x, y, z, o) => add(parent, circleGeo(r, seg), mat, x, y, z, o);

  // Тонкий стержень между двумя точками [x,y,z].
  function rod(parent, mat, a, b, r = 0.008, o = {}) {
    const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
    const m = new THREE.Mesh(cylGeo(r, r, 1, o.seg || 6), mat);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.scale.y = Math.max(0.0001, A.distanceTo(B));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    if (o.cast) m.castShadow = true; if (o.receive) m.receiveShadow = true;
    parent.add(m); return m;
  }
  // Трубка по Catmull-Rom — ручки, верёвки, дуги.
  function tube(parent, mat, pts, r = 0.012, tubular = 18, radial = 6, closed = false, o = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, tubular, r, radial, closed), mat);
    if (o.cast) m.castShadow = true; if (o.receive) m.receiveShadow = true;
    parent.add(m); return m;
  }

  // Текстура из canvas (всегда процедурная, детерминированная).
  function canvasTexture(w, h, draw, o = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = o.clamp === false ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
    t.anisotropy = 8; t.needsUpdate = true; t.name = o.name || 'props-canvas';
    return t;
  }

  // Плоская этикетка/страница: lib.labelPlane + позиция; o.worldWidth, o.bg, o.fg ...
  function label(parent, lines, opts, x, y, z, o = {}) {
    const { worldWidth = 0.3, ...rest } = opts || {};
    const m = lib.labelPlane(lines, { worldWidth, ...rest });
    m.position.set(x, y, z);
    if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
    if (o.order) m.rotation.order = o.order;
    parent.add(m); return m;
  }

  // Мягкая ткань из плоскости с рельефом высоты fn(x,z) (после rotateX(-PI/2)).
  function clothGeo(w, d, sw, sd, fn) {
    const g = new THREE.PlaneGeometry(w, d, sw, sd); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const x = p.getX(i), z = p.getZ(i); p.setY(i, fn(x, z)); }
    p.needsUpdate = true; g.computeVertexNormals(); return g;
  }
  function cloth(parent, mat, w, d, sw, sd, fn, x, y, z, o = {}) {
    return add(parent, clothGeo(w, d, sw, sd, fn), mat, x, y, z, o);
  }

  // Прямоугольник со скруглёнными углами (для экструзии).
  function roundRect(w, h, r) {
    const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  function extrude(parent, mat, shape, depth, bevel, x, y, z, o = {}) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5, steps: 1 });
    g.translate(0, 0, -depth / 2);
    return add(parent, g, mat, x, y, z, o);
  }

  return { add, box, cyl, sph, torus, lathe, disc, rod, tube, label, canvasTexture, cloth, clothGeo, roundRect, extrude, place, boxGeo, cylGeo, sphGeo, torGeo, latheGeo, circleGeo, smooth, easeOut, clamp01 };
}

// -----------------------------------------------------------------------------
// createProps — единственная публичная функция модуля.
// -----------------------------------------------------------------------------
export function createProps(ctx) {
  const state = ctx.state;
  if (typeof state.clayTaken !== 'number') state.clayTaken = 0;
  if (typeof state.glazeStirred !== 'boolean') state.glazeStirred = false;
  const u = makeKit(ctx);
  u.TAU = TAU;

  const clay = createClayPallet(ctx, u);
  const glaze = createGlazeTable(ctx, u);
  const bench = createWorkbench(ctx, u);

  // --- 04 · Глина -----------------------------------------------------------
  const claySpec = ctx.register({
    id: 'clay', index: '04', eyebrow: 'МАТЕРИАЛ', title: 'Блоки глины',
    lead: 'Сырая земля, которой предстоит стать светом и формой.',
    body: 'Красную глину привозят с берегов Москвы-реки и вылёживают во влажной мешковине, чтобы она стала пластичной. Один блок весит около пуда — хватит на большой кувшин или три крынки. Возьмите блок с паллеты: с каждым взятием штабель становится ниже.',
    icon: 'clay', accent: '#c98e62', view: 'overview',
    anchor: new THREE.Vector3(-5.45, 1.32, 2.62),
    group: clay.group, hit: clay.hit,
    getStatus: () => {
      const left = 3 - state.clayTaken;
      return { label: left > 0 ? 'На паллете · ' + left + (left === 1 ? ' блок' : ' блока') : 'Паллета пуста — пора замешивать новую партию', tone: left > 0 ? 'idle' : 'good', progress: null };
    },
    getMeta: () => [['Глина', 'красная, местная'], ['Блок', 'пуд · 16 кг'], ['Партия', '№ 14 · октябрь']],
    getAction: () => {
      if (state.clayTaken < 3) {
        return {
          label: 'Взять блок глины', hint: 'Пробел', disabled: clay.isBusy(),
          run: () => {
            if (!clay.take()) return;
            const left = 3 - state.clayTaken;
            ctx.log(left > 0
              ? 'Блок глины взят: пуд мягкой красной глины. Штабель стал ниже.'
              : 'Последний блок взят. Паллета опустела — пора замешивать новую партию.');
            ctx.refresh();
          },
        };
      }
      return {
        label: 'Привезти новую глину', hint: 'Пробел', disabled: clay.isBusy(),
        run: () => { if (!clay.restock()) return; ctx.log('Подвезли свежую глину: на паллете снова три блока.', 'good'); ctx.refresh(); },
      };
    },
  });

  // --- 03 · Глазурь ---------------------------------------------------------
  const glazeSpec = ctx.register({
    id: 'glaze', index: '03', eyebrow: 'ГЛАЗУРЬ', title: 'Ёмкость с глазурью',
    lead: 'Мутная бирюза, в которой глина обретает блеск.',
    body: 'В большом гончарном горшке хранят свинцово-оловянную глазурь собственного рецепта. Тяжёлые крупицы оседают на дно, поэтому перед работой глазурь размешивают деревянной лопаткой. Загляните внутрь: под бликами — густая бирюза, готовая превратить простой черепок в самоцвет.',
    icon: 'glaze', accent: '#68b9ac', view: 'glaze',
    anchor: new THREE.Vector3(0.55, 1.68, 0.58),
    group: glaze.group, hit: glaze.hit,
    getStatus: () => {
      return state.glazeStirred
        ? { label: 'Глазурь размешана · готова', tone: 'good', progress: null }
        : { label: 'Глазурь отстоялась', tone: 'idle', progress: null };
    },
    getMeta: () => [['Состав', 'свинец, олово, охра'], ['Рецепт', '№ 7 · тёмная бирюза'], ['Объём', 'два ведра']],
    getAction: () => {
      const stirring = glaze.isStirring();
      return {
        label: state.glazeStirred ? 'Размешать ещё раз' : 'Размешать глазурь', hint: 'Пробел', disabled: stirring,
        run: () => { if (!glaze.stir()) return; ctx.refresh(); },
      };
    },
  });

  // --- Верстак (без метки) ---------------------------------------------------
  const benchSpec = ctx.register({
    id: 'bench', index: '', eyebrow: 'ИНСТРУМЕНТЫ', title: 'Верстак мастера',
    lead: 'Здесь глина встречается с деревом, металлом и точным глазом.',
    body: 'На верстаке — всё, что нужно до и после круга: деревянные рёбра, струна-резак, циркуль, губка, гипсовые формы и книга смены, куда записывают партии и заказы. Осмотрите инструменты: у каждого своя привычка и свой след на глине.',
    icon: 'bench', accent: '#d9ae76', view: 'glaze', hotspot: false,
    anchor: new THREE.Vector3(-1.05, 1.55, -3.6),
    group: bench.group, hit: bench.hit,
    getStatus: () => ({ label: bench.isInspected() ? 'Всё под рукой' : 'Инструменты разложены', tone: 'good', progress: null }),
    getMeta: () => [['Инструментов', 'два десятка'], ['Формы', 'гипс, литьё'], ['Книга смены', 'заполняется']],
    getAction: () => ({
      label: 'Осмотреть инструменты', hint: 'Пробел', disabled: bench.isBusy(),
      run: () => { bench.inspect(); ctx.refresh(); },
    }),
  });

  function update(dt, elapsed) {
    clay.update(dt, elapsed);
    glaze.update(dt, elapsed);
    bench.update(dt, elapsed);
    const g = glaze.consumeFinish();
    if (g) {
      state.glazeStirred = true;
      state.glazeStirs = (Number(state.glazeStirs) || 0) + 1;
      ctx.log(g === 'first'
        ? 'Глазурь перемешана. Осевшие крупицы снова поднялись со дна — можно окунать пробники.'
        : 'Глазурь снова размешана — крупицы поднялись со дна.');
      ctx.refresh();
    }
    if (bench.consumeFinish()) {
      ctx.log('Инструменты осмотрены: рёбра, струна, циркуль и губка — всё под рукой.');
      ctx.refresh();
    }
  }

  function dispose() {
    for (const part of [clay, glaze, bench]) {
      if (part.group && part.group.parent) part.group.parent.remove(part.group);
      if (part.dispose) part.dispose();
    }
  }

  return { update, dispose, specs: { clay: claySpec, glaze: glazeSpec, bench: benchSpec } };
}
