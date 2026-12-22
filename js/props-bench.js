// miniPottering · props-bench.js
// Верстак под окном: дубовая столешница, ящики, струбцина, 20 предметов, настенный планшет,
// запас под столом. Интерактив 'bench' без метки: осмотр инструментов (~1.5 с).
import * as THREE from 'three';
import { createVessel } from './ceramics.js';

const TAU = Math.PI * 2;
const SERIF = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';

export function createWorkbench(ctx, u) {
  const { lib } = ctx;
  const T = lib.textures, M = lib.mats;
  const rng = lib.rng(1896);
  const group = new THREE.Group(); group.name = 'props-bench'; ctx.scene.add(group);
  const hit = [];
  const H = (m) => { hit.push(m); return m; };
  const oak = M.woodMid, oakD = M.woodDark, oakL = M.woodLight.clone(); oakL.color.setHex(0xcfb28a);
  const woodPale = M.woodLight, steel = M.tin, brass = M.brass, iron = M.iron;
  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });

  // ===========================================================================
  // 1. СТОЛЯРНАЯ ОСНОВА ВЕРСТАКА (x -2.70..0.62, z -4.34..-3.46, столешница y=0.92)
  // ===========================================================================
  for (let i = 0; i < 6; i += 1) {
    const z = -4.267 + i * 0.147;
    H(u.box(group, i % 2 ? oak : oakL, 3.32, 0.07, 0.144, -1.04, 0.885 + (i % 3) * 0.001, z, { receive: true }));
  }
  // тень столешницы: один невидимый кастер вместо шести досок
  { const sh = new THREE.Mesh(new THREE.BoxGeometry(3.31, 0.07, 0.87), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sh.position.set(-1.04, 0.885, -3.9); sh.castShadow = true; group.add(sh); }
  for (const x of [-2.58, -1.04, 0.50]) for (const z of [-4.24, -3.58]) u.box(group, oakD, 0.09, 0.85, 0.09, x, 0.425, z, { cast: z === -3.58 && x !== -1.04, receive: true });
  u.box(group, oakD, 3.14, 0.15, 0.045, -1.04, 0.775, -3.51, { cast: true, receive: true });
  u.box(group, oakD, 3.14, 0.15, 0.045, -1.04, 0.775, -4.29, { receive: true });
  for (const x of [-2.60, 0.52]) u.box(group, oakD, 0.045, 0.15, 0.78, x, 0.775, -3.9, {});
  // нижняя полка и проножки
  for (const z of [-4.14, -3.95, -3.76]) u.box(group, oak, 3.08, 0.035, 0.2, -1.04, 0.283, z, { receive: true });
  u.box(group, oakD, 3.06, 0.055, 0.045, -1.04, 0.14, -3.6, {});

  // ящики: левый закрыт, правый приоткрыт
  function makeDrawer(cx, open) {
    const dg = new THREE.Group(); dg.position.set(cx, 0.775, -3.492 + open * 0.08); group.add(dg);
    H(u.box(dg, oakL, 0.62, 0.118, 0.024, 0, 0, 0.026, {}));
    u.cyl(dg, brass, 0.022, 0.022, 0.009, 14, 0, 0.012, 0.046, { rx: Math.PI / 2 });
    u.torus(dg, brass, 0.033, 0.006, 0, -0.022, 0.047, { rs: 6, ts: 20 });
    if (open) {
      for (const sx of [-1, 1]) u.box(dg, oak, 0.02, 0.1, 0.34, sx * 0.29, -0.005, -0.15, {});
      u.box(dg, oak, 0.56, 0.012, 0.34, 0, -0.055, -0.15, {});
      u.box(dg, oakD, 0.56, 0.09, 0.016, 0, -0.005, -0.32, {});
      u.box(dg, new THREE.MeshStandardMaterial({ color: 0x2a2119, roughness: 0.95 }), 0.54, 0.006, 0.32, 0, -0.044, -0.15, {});
      // в ящике — сложенная тряпица и пара пробников
      u.box(dg, M.canvas, 0.18, 0.03, 0.2, -0.12, -0.028, -0.14, { ry: 0.1 });
      u.cyl(dg, lib.makeGlaze(0x2f8b82, { roughness: 0.2, clearcoat: 0.85 }), 0.04, 0.04, 0.012, 18, 0.15, -0.03, -0.12, {});
    }
    return dg;
  }
  makeDrawer(-1.70, false); makeDrawer(-0.98, true);
  // филёнка на правой части юбки: доска с крючком и висящей тряпицей
  u.box(group, oak, 0.62, 0.105, 0.016, -0.14, 0.775, -3.488, {});
  u.cyl(group, brass, 0.01, 0.012, 0.07, 8, -0.14, 0.82, -3.475, { rx: Math.PI / 2 });
  { const tg = u.clothGeo(0.17, 0.24, 6, 5, (x, z) => 0.012 * Math.sin(x * 46) + 0.008 * Math.cos(z * 28 + x * 22)); const tm = new THREE.Mesh(tg, M.canvas); tm.material = M.canvas; tm.rotation.x = -Math.PI / 2 + 0.06; tm.position.set(-0.14, 0.73, -3.462); group.add(tm); }
  // железные уголки
  for (const sx of [-1, 1]) { const x = -1.04 + sx * 1.63; u.box(group, iron, 0.055, 0.034, 0.012, x, 0.872, -3.466, {}); }
  // деревянная струбцина на левом краю
  {
    const gx = -2.52, gy = 0.988;
    u.box(group, oakD, 0.075, 0.115, 0.042, gx, gy, -3.535, {});
    u.box(group, oakD, 0.075, 0.115, 0.042, gx, gy, -3.46, {});
    u.cyl(group, steel, 0.011, 0.011, 0.27, 8, gx, gy, -3.45, { rx: Math.PI / 2 });
    u.cyl(group, oakL, 0.012, 0.012, 0.16, 8, gx, gy, -3.335, { rz: Math.PI / 2 });
    u.cyl(group, brass, 0.016, 0.016, 0.02, 10, gx, gy, -3.45, { rx: Math.PI / 2 });
  }
  // тень от столешницы и крупных ножек уже задана; мелкие детали без теней

  // ===========================================================================
  // 2. НАСТЕННЫЙ ПЛАНШЕТ С ИНСТРУМЕНТАМИ (y 1.51..1.97)
  // ===========================================================================
  {
    const bx = -2.11, by = 1.74, bz = -4.574;
    H(u.box(group, oakD, 0.96, 0.46, 0.03, bx, by, bz, {}));
    u.box(group, oakL, 0.96, 0.028, 0.04, bx, by + 0.232, bz + 0.002, {});
    for (const [px, py] of [[-2.47, 1.9], [-1.91, 1.91], [-1.71, 1.91], [-2.33, 1.83]]) u.cyl(group, brass, 0.009, 0.011, 0.045, 8, px, py, -4.535, { rx: Math.PI / 2 });
    // ножовка
    {
      const sg = new THREE.Group(); sg.position.set(-2.535, 1.82, -4.54); group.add(sg);
      const hg = new THREE.ExtrudeGeometry(u.roundRect(0.09, 0.135, 0.03), { depth: 0.026, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2, curveSegments: 4 }); hg.translate(0, 0, -0.013); hg.clearGroups();
      const hm = new THREE.Mesh(hg, oakD); hm.position.set(0, 0.0, 0); sg.add(hm);
      const shape = new THREE.Shape(); shape.moveTo(0, 0.048); shape.lineTo(0.33, 0.048); shape.lineTo(0.33, 0.012);
      for (let x = 0.33; x > 0; x -= 0.022) { shape.lineTo(x - 0.011, -0.004); shape.lineTo(x - 0.022, 0.012); }
      shape.lineTo(0, 0.012); shape.closePath();
      const bg = new THREE.ExtrudeGeometry(shape, { depth: 0.005, bevelEnabled: false }); bg.clearGroups();
      const bm = new THREE.Mesh(bg, steel); bm.position.set(0.035, 0.012, 0.0); bm.castShadow = true; sg.add(bm);
      hit.push(hm, bm);
    }
    // клубок бечёвки
    for (const [rr, oy, ox] of [[0.064, 0, 0], [0.052, 0.008, 0.004]]) u.torus(group, M.rope, rr, 0.011, -1.9 + ox, 1.83 + oy, -4.53, { rs: 5, ts: 16 });
    // молоток
    {
      const hm = new THREE.Group(); hm.position.set(-1.72, 1.8, -4.532); group.add(hm);
      u.cyl(hm, oakL, 0.011, 0.014, 0.23, 8, 0, 0.03, 0, {});
      const hd = u.box(hm, steel, 0.12, 0.05, 0.055, 0, -0.07, 0, { cast: true }); hit.push(hd);
    }
    // деревянное ребро
    { const rg = new THREE.ExtrudeGeometry(u.roundRect(0.064, 0.26, 0.026), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 1, curveSegments: 3 }); rg.translate(0, 0, -0.006); rg.clearGroups(); const rm = new THREE.Mesh(rg, oakL); rm.position.set(-2.35, 1.66, -4.53); rm.castShadow = true; group.add(rm); hit.push(rm); }
    // кронциркуль
    {
      const cg = new THREE.Group(); cg.position.set(-2.1, 1.86, -4.535); group.add(cg);
      u.rod(cg, steel, [0, 0, 0], [-0.055, -0.29, 0], 0.0045, { seg: 5 }); u.rod(cg, steel, [0, 0, 0], [0.06, -0.28, 0], 0.0045, { seg: 5 });
      u.sph(cg, brass, 0.016, 0, 0.0, 0.008, {});
    }
  }

  // --- вспомогательные материалы и формы --------------------------------------
  const clayWet = M.clayWet;
  const corkMat = new THREE.MeshStandardMaterial({ color: 0x9c7a50, roughness: 0.95, bumpMap: T.bumpPlaster, bumpScale: 0.05 });
  const sway = [];
  function bendPlane(w, h, seg, rad) { const g = new THREE.PlaneGeometry(w, h, seg, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i); p.setZ(i, Math.sqrt(Math.max(0.0001, rad * rad - x * x)) - rad + 0.0025); } g.computeVertexNormals(); return g; }
  function brushIn(parent, px, py, pz, rx, rz, len) {
    const b = new THREE.Group(); b.userData.dyn = true; b.position.set(px, py, pz); b.rotation.set(rx, 0, rz); b.userData.rx0 = rx; b.userData.rz0 = rz; parent.add(b); sway.push(b);
    u.cyl(b, oakL, 0.005, 0.008, len, 6, 0, len * 0.5 + 0.04, 0, {});
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.062, 8), M.leather); tip.rotation.x = Math.PI; b.add(tip);
    return b;
  }
  function ribIn(parent, px, py, pz, rx, rz, h) {
    const g = new THREE.Group(); g.userData.dyn = true; g.position.set(px, py, pz); g.rotation.set(rx, 0, rz); g.userData.rx0 = rx; g.userData.rz0 = rz; parent.add(g); sway.push(g);
    const geo = new THREE.ExtrudeGeometry(u.roundRect(0.052, h, 0.022), { depth: 0.009, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 1, curveSegments: 3 });
    geo.translate(0, 0, -0.0045); geo.clearGroups(); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, oakL); m.position.y = h * 0.5 + 0.03; g.add(m); return g;
  }

  // --- левый ковш с кистями и рёбрами ---
  const CROCK = [[0, 0], [0.072, 0], [0.082, 0.016], [0.092, 0.07], [0.094, 0.13], [0.088, 0.165], [0.098, 0.183], [0.096, 0.2], [0.084, 0.197], [0.076, 0.175], [0.072, 0.12], [0.056, 0.03], [0, 0.022]];
  const crockMatA = lib.makeGlaze(0x6c7254, { roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const crockMatB = lib.makeGlaze(0xd0bd97, { roughness: 0.34, clearcoat: 0.56, clearcoatRoughness: 0.22 });
  const bandMat = lib.makeGlaze(0x2a4a6c, { roughness: 0.3, clearcoat: 0.6 });
  function toolCrock(x, z, s, mat) {
    const g = new THREE.Group(); g.position.set(x, 0.92, z); group.add(g);
    u.lathe(g, mat, CROCK.map((p) => [p[0] * s, p[1] * s]), 26, 0, 0, 0, { cast: s >= 1, receive: true });
    u.torus(g, bandMat, 0.0915 * s, 0.0055 * s, 0, 0.167 * s, 0, { rx: Math.PI / 2, rs: 6, ts: 28 });
    H(g.children[0]); return g;
  }
  const cA = toolCrock(-2.43, -4.07, 1.0, crockMatA);
  brushIn(cA, -0.025, 0.185, 0.02, 0.3, 0.28, 0.27); brushIn(cA, 0.03, 0.185, -0.025, -0.34, -0.22, 0.29);
  ribIn(cA, -0.005, 0.185, 0.035, 0.16, 0.36, 0.24); ribIn(cA, -0.04, 0.185, -0.02, -0.2, -0.32, 0.23);
  const cB = toolCrock(0.37, -4.06, 0.9, crockMatB);
  brushIn(cB, -0.02, 0.165, 0.015, 0.28, 0.22, 0.25); brushIn(cB, 0.022, 0.165, -0.02, -0.26, -0.18, 0.27); ribIn(cB, 0, 0.165, 0.02, 0.1, 0.3, 0.21);

  // --- доска с раскатанным пластом глины и вырезанными кружками ---
  {
    const bg = new THREE.Group(); bg.position.set(-2.20, 0.923, -3.71); bg.rotation.y = 0.035; group.add(bg);
    H(u.box(bg, oakL, 0.46, 0.028, 0.31, 0, 0.014, 0, { receive: true }));
    const shape = u.roundRect(0.39, 0.24, 0.034);
    for (const [hx, hy] of [[-0.11, -0.048], [0, -0.048], [0.11, -0.048], [-0.055, 0.066], [0.055, 0.066]]) { const p = new THREE.Path(); p.absarc(hx, hy, 0.034, 0, TAU, true); shape.holes.push(p); }
    const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2, curveSegments: 5 });
    sg.rotateX(-Math.PI / 2); sg.clearGroups(); sg.computeVertexNormals();
    const slab = new THREE.Mesh(sg, clayWet); slab.position.y = 0.028; slab.castShadow = true; slab.receiveShadow = true; bg.add(slab);
    for (const [dx, dz, ry] of [[0.158, 0.06, 0.3], [0.174, -0.008, -0.2], [-0.165, 0.075, 0.1]]) { const d = u.cyl(bg, clayWet, 0.034, 0.034, 0.013, 18, dx, 0.0515, dz, { ry }); d.receiveShadow = true; }
    const tt = u.sph(bg, clayWet, 0.016, -0.17, 0.035, -0.1, {}); tt.scale.y = 0.6;
    u.box(bg, oakD, 0.042, 0.018, 0.2, -0.2, 0.062, 0.01, {});
  }
  // --- глиняная заготовка чашки и свистулька-птичка ---
  {
    const cp = [[0, 0], [0.032, 0], [0.04, 0.008], [0.044, 0.045], [0.048, 0.082], [0.052, 0.088], [0.044, 0.084], [0.039, 0.045], [0.03, 0.016], [0, 0.012]];
    H(u.lathe(group, clayWet, cp, 22, -1.87, 0.923, -3.65, { cast: true }));
  }
  {
    const bd = new THREE.Group(); bd.position.set(-1.68, 0.958, -3.65); bd.rotation.y = -0.35; group.add(bd);
    const body = u.sph(bd, clayWet, 0.045, 0, 0, 0, { cast: true }); body.scale.set(1.55, 0.95, 0.9);
    const head = u.sph(bd, clayWet, 0.029, 0.058, 0.036, 0, {}); head.scale.set(1, 1.05, 0.95);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 8), clayWet); beak.rotation.z = -Math.PI / 2; beak.position.set(0.098, 0.032, 0); bd.add(beak);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.075, 6), clayWet); tail.rotation.z = Math.PI / 2 - 0.35; tail.scale.z = 0.35; tail.position.set(-0.078, 0.012, 0); bd.add(tail);
    u.sph(bd, new THREE.MeshBasicMaterial({ color: 0x1a110b }), 0.007, 0.058, 0.045, 0.026, {});
    hit.push(body, head);
  }
  // --- губка в плошке с водой ---
  {
    const sg = new THREE.Group(); sg.position.set(-1.66, 0.92, -4.09); group.add(sg);
    u.lathe(sg, lib.makeGlaze(0x8b9676, { roughness: 0.4, clearcoat: 0.45 }), [[0, 0], [0.055, 0], [0.085, 0.01], [0.108, 0.03], [0.118, 0.05], [0.12, 0.054], [0.115, 0.058], [0.108, 0.045], [0.085, 0.026], [0.05, 0.014], [0, 0.012]], 24, 0, 0, 0, { receive: true });
    u.disc(sg, new THREE.MeshPhysicalMaterial({ color: 0x6f9a92, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.72, envMapIntensity: 1.3 }), 0.102, 24, 0, 0.042, 0, {});
    const spg = new THREE.ExtrudeGeometry(u.roundRect(0.125, 0.082, 0.028), { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 4 });
    spg.rotateX(-Math.PI / 2); spg.translate(0, 0.038, 0); spg.clearGroups(); spg.computeVertexNormals();
    const sponge = new THREE.Mesh(spg, new THREE.MeshStandardMaterial({ color: 0xb08c50, roughness: 1, bumpMap: T.bumpPlaster, bumpScale: 0.14 })); sponge.position.set(0.012, 0, 0.008); sponge.rotation.y = 0.25; sg.add(sponge); hit.push(sg.children[0], sponge);
  }
  // --- струна-резак с ручками ---
  const wire = new THREE.Group(); wire.userData.dyn = true; wire.position.set(-1.74, 0.932, -3.86); wire.rotation.y = -0.05; group.add(wire);
  {
    for (const sx of [-1, 1]) {
      const h = u.cyl(wire, oakL, 0.017, 0.019, 0.1, 10, sx * 0.19, 0, 0, { rz: Math.PI / 2 }); hit.push(h);
    }
    u.rod(wire, steel, [-0.12, 0, 0], [0.12, 0, 0], 0.0022, { seg: 5 });
  }
  const wireY0 = wire.position.y;
  // --- деревянная киянка ---
  const mallet = new THREE.Group(); mallet.userData.dyn = true; mallet.position.set(-1.03, 0.92, -4.18); mallet.rotation.y = 0.04; group.add(mallet);
  {
    const mh = u.box(mallet, oakD, 0.17, 0.085, 0.09, -0.01, 0.05, 0, { ry: 0.1, cast: true }); H(mh);
    u.rod(mallet, oakL, [0, 0.05, 0.035], [0.085, 0.05, 0.25], 0.014, { seg: 8 });
  }
  const malletY0 = mallet.position.y, malletRY0 = mallet.rotation.y;
  // --- гипсовая форма из двух половинок ---
  function makeMould(cx, cz, rot, cavity) {
    const mg = new THREE.Group(); mg.position.set(cx, 0.92, cz); mg.rotation.y = rot; group.add(mg);
    const bg = new THREE.ExtrudeGeometry(u.roundRect(0.23, 0.165, 0.045), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 5 });
    bg.rotateX(-Math.PI / 2); bg.clearGroups(); bg.computeVertexNormals();
    const bm = new THREE.Mesh(bg, M.plaster); bm.receiveShadow = true; mg.add(bm);
    if (cavity) {
      const cg = new THREE.CircleGeometry(0.07, 22); cg.rotateX(-Math.PI / 2); cg.scale(1.05, 1, 0.66);
      const cm = new THREE.Mesh(cg, M.plasterDirty); cm.position.y = 0.054; mg.add(cm);
    } else {
      const bs = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 10, 0, TAU, 0, Math.PI / 2), M.plaster); bs.scale.set(0.98, 0.5, 0.68); bs.position.y = 0.048; mg.add(bs);
    }
    hit.push(bm); return mg;
  }
  makeMould(-1.37, -3.70, 0.06, false); makeMould(-1.16, -3.875, -0.12, true);
  // --- шило ---
  {
    const ag = new THREE.Group(); ag.position.set(-1.54, 0.934, -3.545); ag.rotation.y = -0.14; group.add(ag);
    u.cyl(ag, oakL, 0.011, 0.014, 0.09, 10, 0.0, 0, 0, { rz: Math.PI / 2 });
    u.rod(ag, steel, [0.04, 0, 0], [0.2, 0, 0], 0.0035, { seg: 5 });
    hit.push(ag.children[0]);
  }

  // ===========================================================================
  // 3. КНИГА СМЕНЫ, ЧЕРНИЛЬНИЦА С ПЕРОМ, ЦИРКУЛЬ, ЛИНЕЙКА
  // ===========================================================================
  // --- раскрытая книга смены ---
  {
    const book = new THREE.Group(); book.name = 'shift-book'; book.position.set(-0.80, 0.92, -3.73); book.rotation.y = 0.04; group.add(book);
    const paper = (g, w, h, seed) => { const r = lib.rng(seed); const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ebdebd'); gr.addColorStop(0.5, '#e2d2ac'); gr.addColorStop(1, '#d3bf95'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 30; i += 1) { const x = r() * w, y = r() * h, rad = 18 + r() * 88; const rg = g.createRadialGradient(x, y, 0, x, y, rad); rg.addColorStop(0, 'rgba(' + (r() > 0.5 ? '138,106,64' : '255,246,222') + ',' + (0.04 + r() * 0.09) + ')'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); } for (let i = 0; i < 160; i += 1) { g.strokeStyle = 'rgba(' + (r() > 0.5 ? '120,92,54' : '255,246,220') + ',' + (0.04 + r() * 0.07) + ')'; g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + 8 + r() * 32, y + (r() - 0.5) * 5); g.stroke(); } };
    const txt = (g, s, x, y, size, o = {}) => { g.font = (o.italic ? 'italic ' : '') + (o.weight || 500) + ' ' + size + 'px ' + SERIF; g.fillStyle = o.color || '#33261a'; g.textAlign = o.align || 'left'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = (o.ls || 0) + 'px'; g.fillText(s, x, y); };
    const mkPage = (draw) => { const t = u.canvasTexture(512, 720, draw, { name: 'shift-page' }); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.93, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.13 }); };
    const leftMat = mkPage((g, w, h) => {
      paper(g, w, h, 81);
      const sg = g.createLinearGradient(w * 0.8, 0, w, 0); sg.addColorStop(0, 'rgba(60,40,20,0)'); sg.addColorStop(1, 'rgba(60,40,20,0.42)'); g.fillStyle = sg; g.fillRect(w * 0.8, 0, w * 0.2, h);
      txt(g, 'ТИХIЙ КРУГЪ · ЗАРЯДЬЕ', w / 2, 44, 19, { weight: 600, color: '#6a5231', align: 'center', ls: 3 });
      g.strokeStyle = '#7a6039'; g.lineWidth = 2; g.beginPath(); g.moveTo(70, 70); g.lineTo(w - 70, 70); g.stroke();
      txt(g, 'Книга смены', w / 2, 120, 60, { weight: 700, align: 'center', color: '#281c11' });
      txt(g, '21 октября 1896', w / 2, 172, 31, { italic: true, align: 'center', color: '#4a3520' });
      g.strokeStyle = '#7a6039'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(60, 200); g.lineTo(w - 60, 200); g.stroke();
      txt(g, 'Партія', 44, 226, 21, { weight: 700, color: '#5b4429' }); txt(g, 'Издѣліе', 180, 226, 21, { weight: 700, color: '#5b4429' }); txt(g, 'Кол.', w - 44, 226, 21, { weight: 700, align: 'right', color: '#5b4429' });
      const tab = [['№ 13', 'Кувшинъ', '4'], ['№ 14', 'Миска', '12'], ['№ 15', 'Горшокъ', '8'], ['№ 16', 'Свистулька', '5'], ['№ 17', 'Кринка', '6'], ['№ 18', 'Плошка', '10']];
      tab.forEach(([a, b, c], i) => { const y = 268 + i * 40; txt(g, a, 44, y, 25, { italic: true }); txt(g, b, 180, y, 25, { italic: true }); txt(g, c, w - 44, y, 25, { italic: true, align: 'right' }); g.strokeStyle = 'rgba(94,72,48,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(42, y + 19); g.lineTo(w - 42, y + 19); g.stroke(); });
      g.fillStyle = 'rgba(84,64,38,0.55)'; g.fillRect(42, 526, w - 84, 2);
      txt(g, 'Глина — партія № 14, пудовая.', 44, 556, 23, { italic: true, color: '#3a2c1c' });
      txt(g, 'Глазурь — рецептъ № 7, размѣшать.', 44, 590, 23, { italic: true, color: '#3a2c1c' });
      txt(g, 'Печь — на утро, жаръ ровный.', 44, 624, 23, { italic: true, color: '#3a2c1c' });
      txt(g, 'Мастеръ Ѳ. Кузнецовъ', w - 48, 684, 23, { italic: true, align: 'right', color: '#5b4529' });
    });
    const rightMat = mkPage((g, w, h) => {
      paper(g, w, h, 82);
      const sg = g.createLinearGradient(0, 0, w * 0.2, 0); sg.addColorStop(0, 'rgba(60,40,20,0.42)'); sg.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = sg; g.fillRect(0, 0, w * 0.2, h);
      txt(g, 'Заказы и замѣтки', w / 2, 68, 40, { weight: 700, align: 'center', color: '#281c11' });
      g.strokeStyle = '#7a6039'; g.lineWidth = 2; g.beginPath(); g.moveTo(60, 100); g.lineTo(w - 60, 100); g.stroke();
      const notes = ['Купецъ Соколовъ — 6 кринокъ, къ пятницѣ.', 'Трактиръ «Заря» — 4 кувшина, расписныхъ.', 'Для лавки — плошки, 12 шт., къ Покрову.', 'Миску — въ подарокъ, обернуть бумагой.'];
      notes.forEach((s, i) => { const y = 152 + i * 52; g.strokeStyle = '#5e4830'; g.lineWidth = 2; g.strokeRect(40, y - 11, 22, 22); if (i < 3) { g.beginPath(); g.moveTo(43, y); g.lineTo(49, y + 6); g.lineTo(61, y - 9); g.stroke(); } txt(g, s, 78, y, 22.5, { italic: true, color: '#3a2c1c' }); });
      txt(g, 'Долгъ: 2 руб. 40 коп.', 44, 390, 25, { weight: 600, color: '#4a3520' });
      txt(g, 'Уголь: 3 корзины, привезти въ четвергъ.', 44, 430, 23, { italic: true, color: '#3a2c1c' });
      g.strokeStyle = 'rgba(94,72,48,0.65)'; g.lineWidth = 3; g.beginPath(); g.moveTo(320, 500); g.bezierCurveTo(290, 520, 292, 580, 330, 594); g.lineTo(400, 594); g.bezierCurveTo(438, 580, 440, 520, 410, 500); g.stroke(); g.beginPath(); g.ellipse(365, 500, 45, 12, 0, 0, TAU); g.stroke(); txt(g, 'кринка, 6 шт.', 365, 628, 21, { italic: true, align: 'center', color: '#5b4529' });
      txt(g, 'Записано 21 октября 1896 г.', 44, 684, 22, { italic: true, color: '#5b4529' });
    });
    H(u.box(book, M.leather, 0.47, 0.014, 0.32, 0, 0.007, 0, { receive: true }));
    for (const sx of [-1, 1]) {
      u.box(book, M.paperOld, 0.214, 0.018, 0.298, sx * 0.109, 0.023, 0, {});
      const pg = new THREE.PlaneGeometry(0.213, 0.297, 8, 4); pg.rotateX(-Math.PI / 2); const p = pg.attributes.position;
      for (let i = 0; i < p.count; i += 1) { const x = p.getX(i), z = p.getZ(i); const nearSpine = sx > 0 ? 1 - (x + 0.1065) / 0.213 : (x + 0.1065) / 0.213; p.setY(i, 0.033 + 0.008 * nearSpine * nearSpine + 0.0015 * Math.sin(z * 24 + sx)); }
      pg.computeVertexNormals(); const pm = new THREE.Mesh(pg, sx < 0 ? leftMat : rightMat); pm.position.x = sx * 0.109; book.add(pm);
    }
    u.box(book, M.leather, 0.015, 0.022, 0.315, 0, 0.027, 0, {});
    const rb = u.box(book, new THREE.MeshStandardMaterial({ color: 0x8a3a2c, roughness: 0.85 }), 0.012, 0.002, 0.11, 0.03, 0.034, 0.16, {}); rb.rotation.x = -0.15;
    hit.push(book.children[0], book.children[3], book.children[4], book.children[5], book.children[6]);
  }

  // --- чернильница с гусиным пером ---
  const featherTex = u.canvasTexture(128, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); const cx = w * 0.5;
    g.fillStyle = '#e7dcc3'; g.beginPath(); g.moveTo(cx, 505); g.bezierCurveTo(cx + 52, 400, cx + 58, 180, cx + 8, 26); g.bezierCurveTo(cx - 54, 180, cx - 46, 400, cx, 505); g.fill();
    g.fillStyle = 'rgba(88,74,54,0.5)'; g.beginPath(); g.moveTo(cx + 8, 26); g.bezierCurveTo(cx + 40, 110, cx + 42, 190, cx + 22, 260); g.bezierCurveTo(cx + 14, 180, cx + 12, 90, cx + 8, 26); g.fill();
    for (let y = 70; y < 480; y += 13) { g.strokeStyle = 'rgba(98,80,54,0.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + 46 * (1 - y / 560), y - 22); g.moveTo(cx, y); g.lineTo(cx - 42 * (1 - y / 560), y - 22); g.stroke(); }
    g.strokeStyle = '#8c7a56'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, 510); g.lineTo(cx + 2, 16); g.stroke();
    for (let i = 0; i < 40; i += 1) { g.fillStyle = 'rgba(' + (i % 2 ? '255,248,232' : '96,78,50') + ',0.25)'; g.beginPath(); g.arc(cx + (rng() - 0.5) * 60, 80 + rng() * 380, 1 + rng() * 2.4, 0, TAU); g.fill(); }
  }, { name: 'feather' });
  const quill = new THREE.Group(); quill.userData.dyn = true;
  {
    const ig = new THREE.Group(); ig.position.set(-0.48, 0.92, -4.085); group.add(ig);
    u.cyl(ig, new THREE.MeshPhysicalMaterial({ color: 0x191613, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12 }), 0.036, 0.045, 0.06, 16, 0, 0.03, 0, {});
    u.torus(ig, brass, 0.038, 0.006, 0, 0.061, 0, { rx: Math.PI / 2, rs: 6, ts: 22 });
    u.disc(ig, new THREE.MeshPhysicalMaterial({ color: 0x08090c, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04 }), 0.031, 20, 0, 0.059, 0, {});
    quill.position.set(0, 0.055, 0); quill.rotation.set(0.08, 0.25, -0.34); ig.add(quill);
    u.cyl(quill, new THREE.MeshStandardMaterial({ color: 0xd9cba9, roughness: 0.7 }), 0.0028, 0.004, 0.42, 6, 0, 0.21, 0, {});
    const qp = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.34), new THREE.MeshStandardMaterial({ map: featherTex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, roughness: 0.85, depthWrite: false })); qp.position.set(0.004, 0.275, 0.002); quill.add(qp);
    hit.push(ig.children[0], qp);
  }
  const quillBase = { x: quill.rotation.x, z: quill.rotation.z };

  // --- кронциркуль ---
  const dividers = new THREE.Group(); dividers.userData.dyn = true; dividers.position.set(-0.43, 0.932, -3.93); dividers.rotation.y = 0.1; group.add(dividers);
  const divLegs = [];
  for (const s of [-1, 1]) {
    const lg = new THREE.Group(); lg.userData.dyn = true; lg.rotation.y = s * 0.58; lg.userData.base = s * 0.58; lg.userData.sign = s; dividers.add(lg); divLegs.push(lg);
    u.rod(lg, steel, [0, 0, 0], [0.31, 0.003, 0], 0.0042, { seg: 5 });
  }
  u.cyl(dividers, brass, 0.013, 0.016, 0.022, 10, 0, 0, 0, {});
  const divY0 = dividers.position.y;

  // --- складной метр ---
  const rulerTex = u.canvasTexture(512, 64, (g, w, h) => {
    g.fillStyle = '#c8a66b'; g.fillRect(0, 0, w, h);
    const r = lib.rng(414); for (let i = 0; i < 26; i += 1) { g.strokeStyle = 'rgba(' + (i % 2 ? '90,62,34' : '240,220,180') + ',0.32)'; g.lineWidth = 1 + r(); g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 8, w * 0.6, y - r() * 8, w, y + r() * 5); g.stroke(); }
    g.strokeStyle = '#33261a'; g.fillStyle = '#33261a'; g.lineWidth = 2; for (let i = 0; i <= 32; i += 1) { const x = 8 + (i * (w - 16)) / 32; g.beginPath(); g.moveTo(x, 2); g.lineTo(x, i % 4 === 0 ? 28 : i % 2 === 0 ? 19 : 12); g.stroke(); if (i % 4 === 0) { g.font = '600 17px ' + SERIF; g.textAlign = 'center'; g.fillText(String(i / 2), x, 48); } }
  }, { name: 'ruler' });
  {
    const rpm = new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.7 });
    u.box(group, rpm, 0.25, 0.006, 0.034, -0.727, 0.928, -3.533, { ry: 0.025 });
    u.box(group, rpm, 0.25, 0.006, 0.034, -0.474, 0.928, -3.535, { ry: 0.06 });
    u.cyl(group, brass, 0.009, 0.009, 0.014, 10, -0.601, 0.932, -3.534, {});
  }

  // ===========================================================================
  // 4. ПРАВАЯ ЧАСТЬ: ГВОЗДИ, МАСЛЁНКА, ОЛИФА, БАНКА С КИСТЯМИ
  // ===========================================================================
  {
    const ng = new THREE.Group(); ng.position.set(0.05, 0.92, -3.95); ng.rotation.y = -0.08; group.add(ng);
    H(u.box(ng, oakD, 0.17, 0.018, 0.115, 0, 0.009, 0, {}));
    for (const sz of [-1, 1]) u.box(ng, oakL, 0.17, 0.05, 0.012, 0, 0.04, sz * 0.052, {});
    for (const sx of [-1, 1]) u.box(ng, oakL, 0.012, 0.05, 0.09, sx * 0.079, 0.04, 0, {});
    u.box(ng, new THREE.MeshStandardMaterial({ color: 0x241c14, roughness: 0.9 }), 0.15, 0.004, 0.09, 0, 0.032, 0, {});
    const nailGeo = new THREE.CylinderGeometry(0.0036, 0.0022, 0.082, 5); const im = new THREE.InstancedMesh(nailGeo, steel, 11); const dm = new THREE.Object3D();
    for (let i = 0; i < 11; i += 1) { dm.position.set(-0.05 + rng() * 0.1, 0.062, -0.03 + rng() * 0.06); dm.rotation.set((rng() - 0.5) * 0.9, rng() * 3, (rng() - 0.5) * 0.9); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }
    ng.add(im); hit.push(ng.children[0]);
  }
  {
    const og = new THREE.Group(); og.position.set(0.105, 0.92, -3.675); group.add(og);
    const pts = [[0, 0], [0.032, 0], [0.042, 0.01], [0.044, 0.045], [0.034, 0.068], [0.016, 0.078], [0.012, 0.09], [0, 0.09]];
    H(u.lathe(og, brass, pts, 20, 0, 0, 0, {}));
    u.tube(og, brass, [[0, 0.076, 0], [0.015, 0.11, 0], [0.055, 0.14, 0], [0.085, 0.145, 0]], 0.006, 14, 6);
    u.torus(og, brass, 0.028, 0.006, -0.032, 0.048, 0, { rs: 5, ts: 14, arc: Math.PI * 1.25, rz: 0.4 });
    hit.push(og.children[0]);
  }
  {
    const lg = new THREE.Group(); lg.position.set(0.46, 0.92, -3.77); group.add(lg);
    const glass = M.glassClear.clone(); glass.opacity = 0.3; glass.side = THREE.DoubleSide; glass.depthWrite = false;
    u.cyl(lg, glass, 0.052, 0.052, 0.17, 20, 0, 0.085, 0, {});
    u.cyl(lg, new THREE.MeshPhysicalMaterial({ color: 0x9c6a28, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, transparent: true, opacity: 0.86, envMapIntensity: 1.2 }), 0.044, 0.044, 0.115, 18, 0, 0.06, 0, {});
    u.cyl(lg, corkMat, 0.054, 0.054, 0.022, 18, 0, 0.181, 0, {});
    const lt = lib.labelTexture(['ОЛИФА'], { width: 300, height: 112, bg: '#dccaa4', fg: '#2b2016', border: '#7d5f37', padding: 10, fontSize: 46, weight: 700, textureWidth: 300 });
    const lm = new THREE.Mesh(bendPlane(0.082, 0.034, 8, 0.054), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.9, emissive: 0xffffff, emissiveMap: lt, emissiveIntensity: 0.14 })); lm.position.set(0, 0.095, 0.054); lg.add(lm);
    hit.push(lg.children[0]);
  }

  // ===========================================================================
  // 5. ПОД ВЕРСТАКОМ: КОРоб, ДОСКИ, МЕШКОВИНА, ЗАПАСНЫЕ ГОРШКИ, ВЕДРО
  // ===========================================================================
  {
    const crate = new THREE.Group(); crate.position.set(-2.2, 0.30, -3.98); crate.rotation.y = 0.05; group.add(crate);
    const cw = 0.5, cd = 0.34;
    for (const sz of [-1, 1]) { u.box(crate, oak, cw, 0.075, 0.022, 0, 0.062, sz * (cd / 2 - 0.011), {}); u.box(crate, oak, cw, 0.075, 0.022, 0, 0.165, sz * (cd / 2 - 0.011), {}); }
    for (const sx of [-1, 1]) u.box(crate, oak, 0.022, 0.18, cd, sx * (cw / 2 - 0.011), 0.113, 0, {});
    u.cyl(crate, M.canvas, 0.052, 0.052, 0.33, 12, -0.08, 0.235, 0, { rz: Math.PI / 2 });
    const cl0 = u.sph(crate, clayWet, 0.06, 0.05, 0.235, 0.04, {}); cl0.scale.set(1.1, 0.7, 0.9);
    for (let i = 0; i < 3; i += 1) u.box(group, i % 2 ? oak : oakL, 0.64, 0.024, 0.42, -1.15 - i * 0.015, 0.314 + i * 0.025, -3.97 + i * 0.012, { ry: (i - 1) * 0.04 });
    for (let i = 0; i < 2; i += 1) { const fg = u.clothGeo(0.38, 0.27, 7, 5, (x, z) => 0.006 + 0.012 * Math.sin(x * 30 + i) + 0.008 * Math.cos(z * 26)); const fm = new THREE.Mesh(fg, M.burlap); fm.position.set(-0.55, 0.315 + i * 0.032, -3.95); group.add(fm); }
    const jug = createVessel(lib, { kind: 'jug', height: 0.25, radius: 0.1, color: '#b27b36', seed: 31, segments: 22 }); jug.position.set(0.1, 0.30, -3.99); group.add(jug);
    const bowl = createVessel(lib, { kind: 'bowl', height: 0.09, radius: 0.15, color: '#6f7a3e', seed: 33, segments: 22 }); bowl.position.set(0.36, 0.30, -3.93); group.add(bowl); for (const v of [jug, bowl]) v.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  }
  {
    const bx = -0.35, bz = -3.56;
    u.cyl(group, oakD, 0.13, 0.105, 0.24, 18, bx, 0.12, bz, {});
    u.cyl(group, new THREE.MeshStandardMaterial({ color: 0x17120f, roughness: 0.8 }), 0.118, 0.118, 0.008, 18, bx, 0.242, bz, {});
    u.torus(group, iron, 0.124, 0.008, bx, 0.19, bz, { rx: Math.PI / 2, rs: 5, ts: 20 });
    u.tube(group, M.rope, [[bx - 0.13, 0.235, bz], [bx - 0.09, 0.32, bz + 0.015], [bx, 0.36, bz + 0.02], [bx + 0.09, 0.32, bz + 0.015], [bx + 0.13, 0.235, bz]], 0.007, 14, 5);
    const cl = u.sph(group, M.burlap, 0.1, bx, 0.25, bz, {}); cl.scale.set(1, 0.34, 0.85);
  }

  // --- прокси-зона клика --------------------------------------------------------
  { const proxy = new THREE.Mesh(new THREE.BoxGeometry(3.36, 1.5, 1.0), hitProxyMat); proxy.position.set(-1.04, 0.95, -3.9); proxy.name = 'bench-hit-proxy'; group.add(proxy); hit.push(proxy); }

  // ===========================================================================
  // 6. ОСМОТР ИНСТРУМЕНТОВ (~1.5 с)
  // ===========================================================================
  const glows = [];
  function addGlow(x, y, z) { const s = lib.glowSprite(0xffc47a, 0.4, 0); s.position.set(x, y, z); s.userData.y0 = y; group.add(s); glows.push(s); }
  addGlow(-1.03, 1.13, -4.12); addGlow(-1.74, 1.06, -3.86); addGlow(-0.43, 1.12, -3.93); addGlow(-0.46, 1.4, -4.06);
  const inspectLight = new THREE.PointLight(0xffbe7c, 0, 2.8, 2); inspectLight.position.set(-1.0, 1.5, -3.7); group.add(inspectLight);
  const INSPECT_MS = 1500;
  let inspStart = null, inspected = false, finishFlag = false;
  function resetInspect() {
    mallet.position.y = malletY0; mallet.rotation.z = 0; mallet.rotation.y = malletRY0;
    wire.position.y = wireY0; wire.rotation.z = 0; dividers.position.y = divY0;
    for (const l of divLegs) l.rotation.y = l.userData.base;
    quill.rotation.z = quillBase.z; quill.rotation.x = quillBase.x;
    for (const g of sway) { g.rotation.z = g.userData.rz0; g.rotation.x = g.userData.rx0; }
    for (const s of glows) { s.material.opacity = 0; s.position.y = s.userData.y0; }
    inspectLight.intensity = 0;
  }
  function finishInspect() { if (inspStart === null) return; inspStart = null; resetInspect(); inspected = true; finishFlag = true; }
  function inspect() {
    if (inspStart !== null) { if (performance.now() - inspStart < INSPECT_MS) return false; finishInspect(); }
    inspStart = performance.now(); return true;
  }
  function isBusy() { if (inspStart !== null && performance.now() - inspStart >= INSPECT_MS) finishInspect(); return inspStart !== null; }
  function isInspected() { return inspected; }
  function consumeFinish() { if (finishFlag) { finishFlag = false; return true; } return false; }
  function update() {
    if (inspStart === null) return;
    const t = Math.min(1, (performance.now() - inspStart) / INSPECT_MS), env = Math.sin(Math.PI * t), w1 = Math.sin(t * Math.PI * 6) * env;
    mallet.position.y = malletY0 + env * 0.032; mallet.rotation.z = w1 * 0.05; mallet.rotation.y = malletRY0 + w1 * 0.1;
    wire.position.y = wireY0 + env * 0.022; wire.rotation.z = w1 * 0.06;
    dividers.position.y = divY0 + env * 0.02;
    for (const l of divLegs) l.rotation.y = l.userData.base + l.userData.sign * 0.16 * env;
    quill.rotation.z = quillBase.z + env * 0.11 * Math.sin(t * Math.PI * 4);
    quill.rotation.x = quillBase.x + env * 0.06;
    for (let i = 0; i < sway.length; i += 1) { const g = sway[i]; g.rotation.z = g.userData.rz0 + env * 0.085 * Math.sin(t * Math.PI * 5 + i * 0.9); g.rotation.x = g.userData.rx0 + env * 0.05 * Math.cos(t * Math.PI * 4 + i); }
    for (let i = 0; i < glows.length; i += 1) { const s = glows[i]; s.material.opacity = env * 0.6 * (0.65 + 0.35 * Math.sin(t * 17 + i * 1.7)); s.position.y = s.userData.y0 + env * 0.035; }
    inspectLight.intensity = env * 2.6;
    if (t >= 1) finishInspect();
  }
  function dispose() {}
  return { group, hit, update, inspect, isBusy, isInspected, consumeFinish, dispose };
}