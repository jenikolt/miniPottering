// miniPottering · props-clay.js
// Паллета с блоками красной глины: поддон, два штабеля, влажная мешковина, мешок и ярлык.
// Три верхних блока можно взять по очереди (state.clayTaken 0..3).
import * as THREE from 'three';

export function createClayPallet(ctx, u) {
  const { lib, state } = ctx;
  const T = lib.textures, M = lib.mats;
  const rng = lib.rng(1404);
  const group = new THREE.Group(); group.name = 'props-clay'; ctx.scene.add(group);
  const hit = [];

  // --- материалы зоны --------------------------------------------------------
  // пятнистая фактура сырой глины: затирка, потёки, крупинки
  const clayMap = u.canvasTexture(256, 256, (g, w, h) => {
    const r = lib.rng(612); g.fillStyle = '#7d5b41'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i += 1) { const x = r() * w, y = r() * h, rad = 12 + r() * 52; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const cc = r() > 0.48 ? '55,36,23' : '166,128,92'; gr.addColorStop(0, 'rgba(' + cc + ',' + (0.08 + r() * 0.15) + ')'); gr.addColorStop(1, 'rgba(' + cc + ',0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    for (let i = 0; i < 22; i += 1) { g.strokeStyle = 'rgba(48,31,19,' + (0.07 + r() * 0.12) + ')'; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.bezierCurveTo(x + (r() - 0.5) * 46, y + (r() - 0.5) * 26, x + (r() - 0.5) * 70, y + (r() - 0.5) * 40, x + (r() - 0.5) * 96, y + (r() - 0.5) * 46); g.stroke(); }
    for (let i = 0; i < 1000; i += 1) { g.fillStyle = 'rgba(' + (r() > 0.55 ? '42,28,18' : '205,170,132') + ',' + (0.05 + r() * 0.12) + ')'; g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 2.3, 0, 6.283); g.fill(); }
  }, { clamp: false, repeat: [1.7, 1.7], name: 'raw-clay' });
  const clayMats = [
    new THREE.MeshPhysicalMaterial({ map: clayMap, color: 0xffffff, roughness: 0.86, clearcoat: 0.14, clearcoatRoughness: 0.55, bumpMap: T.bumpPlaster, bumpScale: 0.07 }),
    new THREE.MeshPhysicalMaterial({ map: clayMap, color: 0xd8c5b2, roughness: 0.9, clearcoat: 0.1, clearcoatRoughness: 0.6, bumpMap: T.bumpPlaster, bumpScale: 0.06 }),
    new THREE.MeshPhysicalMaterial({ map: clayMap, color: 0xc9b199, roughness: 0.82, clearcoat: 0.18, clearcoatRoughness: 0.5, bumpMap: T.bumpPlaster, bumpScale: 0.075 }),
  ];
  const clayWet = new THREE.MeshPhysicalMaterial({ map: clayMap, color: 0xcdb49d, roughness: 0.55, clearcoat: 0.24, clearcoatRoughness: 0.42, bumpMap: T.bumpPlaster, bumpScale: 0.055 });
  const clothMap = lib.texRepeat(T.burlap, 2.4, 2.4);
  const clothMat = new THREE.MeshStandardMaterial({ map: clothMap, color: 0xc4b8a4, roughness: 1, metalness: 0, side: THREE.DoubleSide, bumpMap: clothMap, bumpScale: 0.045 });
  const sackMap = lib.texRepeat(T.burlap, 1.8, 1.8);
  const sackMat = new THREE.MeshStandardMaterial({ map: sackMap, color: 0xd6c9b2, roughness: 1, metalness: 0, side: THREE.DoubleSide, bumpMap: sackMap, bumpScale: 0.05 });
  const deckB = M.woodLight.clone(); deckB.color.setHex(0xc4a87d);
  const woodDeck = M.woodMid, woodDark = M.woodDark, woodPale = M.woodLight, iron = M.iron, brass = M.brass;
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x1d140d });

  // --- поддон -----------------------------------------------------------------
  const pallet = new THREE.Group(); pallet.name = 'pallet'; group.add(pallet);
  for (const x of [-6.0, -5.45, -4.9]) u.box(pallet, woodDark, 1.04, 0.045, 0.12, x, 0.0225, 2.65, { ry: Math.PI / 2, receive: true });
  for (const x of [-6.0, -5.45, -4.9]) for (const z of [2.25, 2.65, 3.05]) u.box(pallet, woodDark, 0.13, 0.07, 0.13, x, 0.08, z, { ry: (rng() - 0.5) * 0.08 });
  for (const z of [2.25, 2.65, 3.05]) u.box(pallet, woodDeck, 1.44, 0.04, 0.11, -5.45, 0.135, z, { receive: true });
  const deckZ = [2.188, 2.343, 2.498, 2.654, 2.808, 2.962, 3.118];
  const deckMeshes = [];
  deckZ.forEach((z, i) => {
    const m = u.box(pallet, i % 3 === 1 ? deckB : woodDeck, 1.46, 0.04, 0.142, -5.45 + (i % 2 ? 0.008 : -0.006), 0.175 + (i % 3) * 0.0012, z, { ry: (i % 2 ? 1 : -1) * 0.004, receive: true });
    deckMeshes.push(m); hit.push(m);
  });
  // гвозди на настиле
  {
    const nailGeo = new THREE.CylinderGeometry(0.0085, 0.0095, 0.006, 6);
    const nails = new THREE.InstancedMesh(nailGeo, M.ironRust, 14);
    const dummy = new THREE.Object3D(); let n = 0;
    for (let i = 0; i < 7; i += 1) for (const x of [-6.12, -4.8]) {
      dummy.position.set(x, 0.1975, deckZ[i]); dummy.rotation.y = i * 0.7; dummy.updateMatrix(); nails.setMatrixAt(n, dummy.matrix); n += 1;
    }
    nails.castShadow = false; nails.receiveShadow = true; pallet.add(nails);
  }
  // железные уголки и скобы по передним углам настила
  for (const sx of [-1, 1]) {
    const x = -5.45 + sx * 0.655;
    u.box(pallet, iron, 0.085, 0.006, 0.13, x, 0.199, 3.118, { cast: false });
    u.box(pallet, iron, 0.085, 0.075, 0.007, x, 0.175, 3.193, {});
  }

  // --- блоки глины ------------------------------------------------------------
  function blockGeometry(seed) {
    const bevel = 0.021;
    const shape = u.roundRect(0.424 - bevel * 2, 0.204 - bevel * 2, 0.04);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.28 - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4, steps: 1 });
    geo.translate(0, 0, -(0.28 - bevel * 2) / 2); geo.computeBoundingBox();
    const bb = geo.boundingBox; geo.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = Math.sin(y * 41 + z * 27 + seed) * 0.006 + Math.sin(x * 23 + seed * 1.7) * 0.005;
      p.setXYZ(i, x + n, y + n * 0.55, z + Math.sin(x * 33 + y * 19 + seed * 0.7) * 0.007);
    }
    geo.computeVertexNormals(); geo.computeBoundingBox(); geo.clearGroups();
    return geo;
  }
  const blockGeos = [blockGeometry(3), blockGeometry(11), blockGeometry(27)];
  const blockSlots = [];
  function putBlock(wx, wz, layer, yaw, sx = 1, sy = 1, sz = 1) {
    const idx = blockSlots.length;
    const mesh = new THREE.Mesh(blockGeos[idx % 3], clayMats[(idx * 2 + 1) % 3]);
    mesh.position.set(wx, 0.195 + 0.1 + layer * 0.2, wz);
    mesh.rotation.y = yaw; mesh.scale.set(sx, sy, sz);
    mesh.castShadow = layer >= 2; mesh.receiveShadow = true; mesh.name = 'clay-block-' + idx; mesh.userData.dyn = true;
    group.add(mesh); hit.push(mesh);
    const slot = { mesh, layer, base: { x: wx, y: mesh.position.y, z: wz, ry: yaw, sx, sy, sz }, taken: false };
    blockSlots.push(slot); return slot;
  }
  const leftLayers = [[], [], [], []];
  for (let layer = 0; layer < 4; layer += 1) {
    for (let col = 0; col < 2; col += 1) {
      const wz = (col === 0 ? 2.50 : 2.80) + (rng() - 0.5) * 0.024;
      const wx = -5.85 + (rng() - 0.5) * 0.034 + (layer % 2 ? -0.012 : 0.01);
      leftLayers[layer][col] = putBlock(wx, wz, layer, (rng() - 0.5) * 0.1 + (col ? -0.015 : 0.012) + layer * 0.012, 1 + (rng() - 0.5) * 0.035, 1, 1 + (rng() - 0.5) * 0.04);
    }
  }
  const rightSlots = [];
  for (let layer = 0; layer < 3; layer += 1) {
    rightSlots.push(putBlock(-5.02 + (layer === 1 ? 0.025 : layer === 2 ? -0.02 : 0) + (rng() - 0.5) * 0.02, 2.63 + (rng() - 0.5) * 0.03, layer, (rng() - 0.5) * 0.14 + 0.04 * layer, 1 + (rng() - 0.5) * 0.03, 1, 1 + (rng() - 0.5) * 0.03));
  }
  // три блока, которые можно взять: левый верхний передний, правый верхний, левый верхний задний (под тканью)
  const queue = [leftLayers[3][1], rightSlots[2], leftLayers[3][0]];

  // --- влажная мешковина на верхнем заднем блоке -------------------------------
  const clothGroup = new THREE.Group(); clothGroup.name = 'wet-burlap'; clothGroup.userData.dyn = true; group.add(clothGroup);
  {
    const topGeo = u.clothGeo(0.52, 0.39, 14, 10, (x, z) => 0.009 * Math.sin(x * 22 + 0.6) + 0.007 * Math.cos(z * 31 + 1.2) + 0.006 * Math.sin((x + z) * 17) + 0.004 * Math.sin(z * 9));
    const top = new THREE.Mesh(topGeo, clothMat); top.position.set(-5.87, 1.006, 2.50); top.castShadow = true; top.receiveShadow = true; clothGroup.add(top);
    // свисает сзади
    const bg = new THREE.PlaneGeometry(0.52, 0.31, 14, 7);
    { const p = bg.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.02 - 0.055 * ((0.155 - y) / 0.31) - 0.012 * Math.sin(x * 25) + 0.012 * Math.sin(y * 21 + x * 8)); p.setX(i, x + 0.012 * Math.sin(y * 12 + 0.5)); } bg.computeVertexNormals(); }
    const back = new THREE.Mesh(bg, clothMat); back.position.set(-5.87, 0.862, 2.315); back.receiveShadow = true; clothGroup.add(back);
    // свисает слева
    const lg = new THREE.PlaneGeometry(0.38, 0.3, 11, 7);
    { const p = lg.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.012 - 0.05 * ((0.15 - y) / 0.3) - 0.011 * Math.sin(x * 27 + 1.1) + 0.012 * Math.sin(y * 22 + x * 9)); p.setX(i, x + 0.01 * Math.sin(y * 13)); } lg.computeVertexNormals(); }
    const left = new THREE.Mesh(lg, clothMat); left.rotation.y = Math.PI / 2; left.position.set(-6.115, 0.862, 2.50); left.receiveShadow = true; clothGroup.add(left);
  }

  // --- табличка «ГЛИНА · партiя № 14» -----------------------------------------
  const plaque = new THREE.Group(); plaque.name = 'clay-label'; group.add(plaque);
  {
    const tex = u.canvasTexture(768, 360, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ddc9a2'); gr.addColorStop(0.55, '#d4bf97'); gr.addColorStop(1, '#c2a97e');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const r2 = lib.rng(771); for (let i = 0; i < 260; i += 1) { g.fillStyle = 'rgba(' + (r2() > 0.5 ? '90,66,38' : '255,240,210') + ',' + (0.02 + r2() * 0.06) + ')'; g.beginPath(); g.arc(r2() * w, r2() * h, 1 + r2() * 8, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = '#6f5431'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 2; g.strokeRect(26, 26, w - 52, h - 52);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6b5230';
      if ('letterSpacing' in g) g.letterSpacing = '4px';
      g.font = '600 24px "Palatino Linotype", Georgia, serif'; g.fillText('ТИХIЙ КРУГЪ · ЗАРЯДЬЕ', w / 2, 62);
      if ('letterSpacing' in g) g.letterSpacing = '10px';
      g.fillStyle = '#2a1d12'; g.font = '700 118px "Palatino Linotype", Georgia, serif'; g.fillText('ГЛИНА', w / 2 + 5, 166);
      g.strokeStyle = '#7a5c36'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2 - 150, 228); g.lineTo(w / 2 + 150, 228); g.stroke();
      g.fillStyle = '#3a2a19'; if ('letterSpacing' in g) g.letterSpacing = '2px'; g.font = 'italic 500 58px "Palatino Linotype", Georgia, serif'; g.fillText('партiя № 14', w / 2, 274);
      g.fillStyle = '#6b5230'; if ('letterSpacing' in g) g.letterSpacing = '3px'; g.font = '500 21px "Palatino Linotype", Georgia, serif'; g.fillText('октябрь 1896 · пудовые блоки', w / 2, 324);
    }, { name: 'clay-plaque' });
    const board = u.box(plaque, woodDark, 0.49, 0.292, 0.024, 0, 0, 0, { cast: true }); hit.push(board);
    u.box(plaque, woodPale, 0.5, 0.022, 0.032, 0, 0.149, 0, {}); u.box(plaque, woodPale, 0.5, 0.022, 0.032, 0, -0.149, 0, {});
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.202), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 }));
    paper.position.set(0, 0, 0.0135); plaque.add(paper);
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) u.sph(plaque, brass, 0.008, sx * 0.222, sy * 0.132, 0.016, {});
    plaque.position.set(-5.93, 0.325, 3.045); plaque.rotation.x = -0.58;
  }

  // --- мешок «ГЛИНА» -----------------------------------------------------------
  const sack = new THREE.Group(); sack.name = 'clay-sack'; group.add(sack);
  {
    const pts = [[0.0, 0.0], [0.15, 0.0], [0.215, 0.03], [0.255, 0.1], [0.27, 0.2], [0.262, 0.29], [0.228, 0.38], [0.175, 0.45], [0.115, 0.5], [0.082, 0.535], [0.09, 0.57], [0.12, 0.598], [0.11, 0.625], [0.07, 0.64], [0.0, 0.642]];
    const body = u.lathe(sack, sackMat, pts, 26, 0, 0, 0, { cast: true, receive: true }); hit.push(body);
    u.torus(sack, M.rope, 0.087, 0.012, 0, 0.548, 0, { rx: Math.PI / 2, rs: 6, ts: 16 });
    u.sph(sack, M.rope, 0.021, 0.088, 0.545, 0.03, {});
    u.tube(sack, M.rope, [[0.088, 0.545, 0.03], [0.13, 0.5, 0.06], [0.15, 0.47, 0.05]], 0.007, 8, 5);
    // штамп «ГЛИНА» повторяет округлость мешка
    const stampTex = u.canvasTexture(512, 200, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(42,29,18,0.86)'; if ('letterSpacing' in g) g.letterSpacing = '14px';
      g.font = '800 114px "Palatino Linotype", Georgia, serif'; g.fillText('ГЛИНА', w / 2 + 7, 84);
      g.strokeStyle = 'rgba(42,29,18,0.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(120, 142); g.lineTo(w - 120, 142); g.stroke();
      g.fillStyle = 'rgba(42,29,18,0.8)'; if ('letterSpacing' in g) g.letterSpacing = '5px'; g.font = '600 25px "Palatino Linotype", Georgia, serif'; g.fillText('МОСКВА-РѢКА · ПАРТIЯ 14', w / 2 + 3, 170);
    }, { name: 'sack-stamp' });
    const sg = new THREE.PlaneGeometry(0.285, 0.111, 14, 2);
    { const p = sg.attributes.position; for (let i = 0; i < p.count; i += 1) { const x = p.getX(i); p.setZ(i, Math.sqrt(Math.max(0.012, 0.268 * 0.268 - x * x)) + 0.006); } sg.computeVertexNormals(); }
    const stamp = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: stampTex, transparent: true, alphaTest: 0.02, roughness: 0.95, side: THREE.DoubleSide, depthWrite: false, emissive: 0xffffff, emissiveMap: stampTex, emissiveIntensity: 0.07 }));
    stamp.position.set(0, 0.345, 0); sack.add(stamp);
    sack.scale.set(0.92, 0.92, 0.6); sack.position.set(-4.82, 0, 3.31); sack.rotation.set(-0.22, 0.14, 0.02);
  }

  // --- комок глины, проволока-резак, лопатка, мятaя мешковина -------------------
  // глиняный комок
  const lump = u.sph(group, clayWet, 0.083, -5.59, 0.262, 3.06, { cast: true, receive: true }); lump.scale.set(1.14, 0.7, 0.96); lump.rotation.y = 0.4; hit.push(lump);
  const lump2 = u.sph(group, clayWet, 0.04, -5.44, 0.229, 3.015, {}); lump2.scale.set(1.2, 0.68, 0.9);
  for (let i = 0; i < 2; i += 1) { const c = u.sph(group, clayMats[i % 3], 0.012 + rng() * 0.008, -5.66 + rng() * 0.26, 0.206, 2.99 + rng() * 0.13, {}); c.scale.y = 0.6; }
  // мятaя мешковина на настиле + проволока для резки
  {
    const g = u.clothGeo(0.36, 0.25, 10, 8, (x, z) => 0.016 + 0.016 * Math.sin(x * 30 + 0.8) * Math.cos(z * 24) + 0.012 * Math.sin((x - z) * 19) + 0.008 * Math.cos(z * 42));
    const m = new THREE.Mesh(g, clothMat); m.position.set(-5.25, 0.208, 3.045); m.castShadow = false; m.receiveShadow = true; group.add(m); hit.push(m);
  }
  const cutter = new THREE.Group(); cutter.name = 'wire-cutter'; cutter.position.set(-5.25, 0.258, 3.035); cutter.rotation.y = 0.07; group.add(cutter);
  {
    for (const sx of [-1, 1]) {
      const h = u.cyl(cutter, woodPale, 0.018, 0.02, 0.11, 10, sx * 0.195, 0, 0, { rz: Math.PI / 2 }); hit.push(h);
      u.cyl(cutter, woodPale, 0.024, 0.024, 0.018, 10, sx * 0.143, 0, 0, { rz: Math.PI / 2 });
      u.cyl(cutter, brass, 0.02, 0.02, 0.025, 10, sx * 0.129, 0, 0, { rz: Math.PI / 2 });
    }
    u.rod(cutter, M.tin, [-0.12, 0, 0], [0.12, 0, 0], 0.0026, { seg: 5 });
  }
  // деревянная лопатка прислонена к левому штабелю
  {
    const sp = new THREE.Group(); sp.position.set(-6.14, 0.2, 2.99); sp.rotation.set(-0.12, 0.1, -0.15); group.add(sp);
    u.cyl(sp, woodPale, 0.012, 0.016, 0.27, 8, 0, 0.135, 0, {});
    const blade = u.extrude(sp, woodPale, u.roundRect(0.068, 0.18, 0.032), 0.012, 0, 0, 0.365, 0, {}); blade.geometry.clearGroups();
    u.torus(sp, brass, 0.012, 0.003, 0, 0.325, 0.007, { rs: 5, ts: 12 });
    hit.push(blade);
  }

  // --- прокси-зона клика --------------------------------------------------------
  {
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.4, 1.42), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.set(-5.43, 0.68, 2.75); proxy.name = 'clay-hit-proxy'; group.add(proxy); hit.push(proxy);
  }

  // --- анимация взятия (по часам, чтобы не зависеть от FPS) ---------------------
  const TAKE_MS = 700, DROP_MS = 600;
  let anim = null;
  let clothDrop = null;
  let restockStart = null;
  const isBusy = () => !!anim || restockStart !== null;
  // Новая партия: три блока опускаются на прежние места, мешковина ложится сверху.
  function restock() {
    if (state.clayTaken < 3) return false;
    if (anim && performance.now() - anim.start >= TAKE_MS) finishTake();
    if (isBusy()) return false;
    clothDrop = null; restockStart = performance.now(); state.clayTaken = 0;
    for (const slot of queue) {
      const m = slot.mesh, b = slot.base;
      slot.taken = false; m.visible = true; m.rotation.set(0, b.ry, 0); m.scale.set(b.sx, b.sy, b.sz); delete m.raycast;
    }
    return true;
  }
  function finishTake() {
    if (!anim) return;
    const m = anim.slot.mesh; m.visible = false; m.raycast = () => {}; anim = null;
  }
  function take() {
    const now = performance.now();
    if (anim && now - anim.start >= TAKE_MS) finishTake();
    if (state.clayTaken >= 3 || anim) return false;
    const slot = queue[state.clayTaken];
    if (!slot || slot.taken) return false;
    slot.taken = true; state.clayTaken += 1; anim = { slot, start: now };
    if (state.clayTaken === 3) clothDrop = now;
    return true;
  }
  function update() {
    const now = performance.now();
    if (restockStart !== null) {
      const t = (now - restockStart) / 900;
      queue.forEach((slot, i) => { slot.mesh.position.set(slot.base.x, slot.base.y + 0.9 * (1 - u.smooth(t * 1.5 - (2 - i) * 0.22)), slot.base.z); });
      clothGroup.position.y = -0.2 + 0.2 * u.smooth(t * 1.5 - 0.5);
      if (t >= 1) restockStart = null;
    }
    if (anim) {
      const k = u.clamp01((now - anim.start) / TAKE_MS); const e = u.smooth(k); const m = anim.slot.mesh, b = anim.slot.base;
      m.position.set(b.x + e * 0.05, b.y + e * 0.46, b.z + e * 0.2);
      m.rotation.z = e * 0.55; m.rotation.x = e * 0.22;
      const s = k < 0.5 ? 1 : 1 - u.smooth((k - 0.5) / 0.5) * 0.94;
      m.scale.set(b.sx * s, b.sy * s, b.sz * s);
      if (k >= 1) finishTake();
    }
    if (clothDrop !== null) {
      const k = u.clamp01((now - clothDrop - 100) / DROP_MS);
      clothGroup.position.y = -0.2 * u.smooth(k);
      if (k >= 1) clothDrop = null;
    }
  }
  function dispose() {}

  return { group, hit, update, take, restock, isBusy, dispose };
}