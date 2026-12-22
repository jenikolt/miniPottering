// miniPottering · clutter-props.js
// Напольный реквизит: ковёр с бахромой и потёртостями, бочки и жбан, ящик с соломой и обёрнутыми бутылями,
// корзина с лоскутами, веник с совком, стремянка, корзина «БРАКЪ», мешки у верстака, брызги глины и черепки.
import * as THREE from 'three';
import { createVessel } from './ceramics.js';

const lerp = (a, b, t) => a + (b - a) * t;
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; }
function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = opts.anisotropy || 8;
  t.wrapS = opts.wrapS ?? THREE.ClampToEdgeWrapping; t.wrapT = opts.wrapT ?? THREE.ClampToEdgeWrapping;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.needsUpdate = true; return t;
}
function tube(parent, pts, radius, mat, seg = 12, radial = 6) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const m = new THREE.Mesh(new THREE.TubeGeometry(cv, seg, radius, radial, false), mat); parent.add(m); return m;
}

// Клёпки бочки: вертикальные дубовые дощечки с волокнами, сучками и тёмными швами.
function staveTexture(lib, seed = 7) {
  const rng = lib.rng(seed);
  return canvasTex(512, 512, (c, W, H) => {
    c.fillStyle = '#6a4829'; c.fillRect(0, 0, W, H);
    const n = 15, sw = W / n, tones = ['#704d2d', '#7c5734', '#624126', '#76512f', '#5d3d24', '#825c38', '#6b4729'];
    for (let i = 0; i < n; i += 1) {
      const x = i * sw;
      c.fillStyle = tones[Math.floor(rng() * tones.length)]; c.fillRect(x, 0, sw + 1, H);
      for (let k = 0; k < 13; k += 1) {
        c.strokeStyle = hexA(rng() < 0.5 ? '#3a2615' : '#a57d4f', 0.1 + rng() * 0.22); c.lineWidth = 0.8 + rng() * 1.8;
        const gx = x + 3 + rng() * (sw - 6); c.beginPath(); c.moveTo(gx, -5); c.bezierCurveTo(gx + (rng() - 0.5) * 6, H * 0.33, gx + (rng() - 0.5) * 6, H * 0.66, gx + (rng() - 0.5) * 4, H + 5); c.stroke();
      }
      if (rng() < 0.45) {
        const kx = x + sw * 0.5 + (rng() - 0.5) * 7, ky = 60 + rng() * 390;
        c.fillStyle = 'rgba(38,24,12,.6)'; c.beginPath(); c.ellipse(kx, ky, 3.4, 7 + rng() * 6, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(38,24,12,.4)'; c.lineWidth = 1.1; c.beginPath(); c.ellipse(kx, ky, 7.5, 13 + rng() * 6, 0, 0, Math.PI * 2); c.stroke();
      }
      c.fillStyle = 'rgba(20,12,6,.85)'; c.fillRect(x - 1.6, 0, 3.2, H);
      c.fillStyle = 'rgba(206,164,110,.2)'; c.fillRect(x + 2, 0, 1.6, H);
    }
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(18,11,6,.55)'); g.addColorStop(0.12, 'rgba(18,11,6,0)'); g.addColorStop(0.88, 'rgba(18,11,6,0)'); g.addColorStop(1, 'rgba(18,11,6,.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i += 1) { const x = rng() * W, y = 150 + rng() * 200; c.strokeStyle = hexA('#4c3019', 0.16); c.lineWidth = 1 + rng() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rng() - 0.5) * 4, y + 18 + rng() * 52); c.stroke(); }
    for (let i = 0; i < 420; i += 1) { c.fillStyle = hexA(rng() < 0.5 ? '#2c1c0f' : '#d0a878', 0.12 + rng() * 0.18); c.beginPath(); c.arc(rng() * W, rng() * H, 0.6 + rng() * 1.6, 0, Math.PI * 2); c.fill(); }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

function splatTexture(lib, seed = 9) {
  const rng = lib.rng(seed);
  return canvasTex(256, 256, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const blob = (x, y, r, col, a) => {
      c.fillStyle = hexA(col, a); c.beginPath();
      for (let i = 0; i <= 20; i += 1) { const ang = (i / 20) * Math.PI * 2, rr = r * (0.72 + 0.28 * Math.sin(ang * 3 + rng() * 0.7) + 0.16 * rng()); const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr; if (i === 0) c.moveTo(px, py); else c.lineTo(px, py); }
      c.closePath(); c.fill();
    };
    const cx = W / 2, cy = H / 2;
    blob(cx, cy, 44, '#614834', 0.6); blob(cx + 12, cy - 8, 28, '#4a3525', 0.52); blob(cx - 26, cy + 13, 20, '#705540', 0.55); blob(cx + 32, cy + 20, 15, '#57402d', 0.5);
    for (let i = 0; i < 24; i += 1) { const a = rng() * 6.28, d = 42 + rng() * 66; blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.5 + rng() * 8, rng() < 0.5 ? '#5d4430' : '#6c5139', 0.32 + rng() * 0.32); }
    for (let i = 0; i < 44; i += 1) { const a = rng() * 6.28, d = 30 + rng() * 92; c.fillStyle = hexA('#483424', 0.24 + rng() * 0.36); c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.8 + rng() * 2.3, 0, Math.PI * 2); c.fill(); }
  });
}

function fabricTexture(lib, base, light, dark, seed = 1) {
  const rng = lib.rng(seed);
  return canvasTex(128, 128, (c, W, H) => {
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) { c.fillStyle = hexA(rng() < 0.5 ? light : dark, 0.16); c.fillRect(0, y, W, 1.3); }
    for (let x = 0; x < W; x += 3) { c.fillStyle = hexA(rng() < 0.5 ? dark : light, 0.14); c.fillRect(x, 0, 1.2, H); }
    for (let i = 0; i < 8; i += 1) { c.fillStyle = hexA(i % 2 ? light : dark, 0.2); c.fillRect(0, rng() * H, W, 1.5 + rng() * 3); }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, repeat: [2, 2] });
}

// Бочка/жбан: латhe-профиль с выпуклостью, утопленная крышка, железные обручи и заклёпки.
function makeBarrel(lib, { R, H, bulge = 0.12, woodMat, hoopMat, bands = [0.1, 0.28, 0.66, 0.84], hoopH = 0.05, hoopTube = 0.012, seed = 1 }) {
  const g = new THREE.Group();
  const rAt = (y) => R * (1 - bulge * Math.pow(((y / H) - 0.5) * 2, 2));
  const pts = [new THREE.Vector2(0.0, 0.008), new THREE.Vector2(rAt(0) * 0.86, 0.0)];
  for (let i = 0; i <= 16; i += 1) { const y = (i / 16) * (H - 0.035); pts.push(new THREE.Vector2(rAt(y), 0.004 + y)); }
  const rTop = rAt(H);
  pts.push(new THREE.Vector2(rTop + 0.004, H), new THREE.Vector2(rTop - 0.028, H + 0.002), new THREE.Vector2(rTop - 0.048, H - 0.026), new THREE.Vector2(rTop * 0.5, H - 0.032), new THREE.Vector2(0, H - 0.032));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), woodMat); body.castShadow = true; body.receiveShadow = true; g.add(body);
  // крышка-вкладыш
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(rTop - 0.052, rTop - 0.052, 0.03, 32), lib.mats.woodMid); lid.position.y = H - 0.02; lid.receiveShadow = true; g.add(lid);
  for (const [bi, t] of bands.entries()) {
    const y = t * H, r = rAt(y) + 0.012;
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.003, r - 0.004, hoopH, 40, 1, true), hoopMat); hoop.position.y = y; g.add(hoop);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r + 0.004, hoopTube, 6, 40), hoopMat); lip.rotation.x = Math.PI / 2; lip.position.y = y + hoopH * 0.46; g.add(lip);
    for (const a of [1.95 + bi * 0.07, 2.42 - bi * 0.05]) {
      const riv = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), lib.mats.ironDark); riv.position.set(Math.cos(a) * (r + 0.006), y, Math.sin(a) * (r + 0.006)); riv.scale.set(1, 1, 0.5); riv.rotation.y = -a + Math.PI / 2; g.add(riv);
    }
  }
  g.userData = { H, rAt };
  return g;
}

function wickerBasket(lib, { rBot = 0.18, rTop = 0.24, h = 0.34, mats, reps = 3 }) {
  const g = new THREE.Group();
  const wick = mats.wicker.clone(); wick.map = lib.texRepeat(lib.textures.wicker, reps, 1.0); wick.side = THREE.DoubleSide; wick.color.set(0xf5d8ae);
  const wickD = mats.wickerDark.clone(); wickD.map = lib.texRepeat(lib.textures.wicker, reps, 1.0); wickD.side = THREE.DoubleSide; wickD.color.set(0xa48560);
  const prof = [[rBot * 0.78, 0.03], [rBot * 0.94, 0.02], [rBot * 1.03, 0.05], [lerp(rBot, rTop, 0.45) * 1.02, h * 0.45], [rTop * 0.99, h * 0.82], [rTop, h], [rTop - 0.02, h + 0.012], [rTop - 0.032, h - 0.01], [rTop * 0.9, h * 0.55], [rBot * 0.85, 0.075], [0, 0.06]].map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 30), wick); body.castShadow = true; body.receiveShadow = true; g.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.026, 8, 32), wick); rim.rotation.x = Math.PI / 2; rim.position.y = h; rim.castShadow = false; g.add(rim);
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(lerp(rBot, rTop, 0.35) * 1.02, 0.008, 5, 30), wickD); r1.rotation.x = Math.PI / 2; r1.position.y = h * 0.34; g.add(r1);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(lerp(rBot, rTop, 0.7) * 1.0, 0.008, 5, 30), wickD); r2.rotation.x = Math.PI / 2; r2.position.y = h * 0.68; g.add(r2);
  g.userData = { rTop, h };
  return g;
}

export function buildProps(ctx) {
  const { lib } = ctx;
  const group = new THREE.Group(); group.name = 'clutter:props';
  const woodDark = lib.mats.woodDark, woodMid = lib.mats.woodMid, woodLight = lib.mats.woodLight, ironDark = lib.mats.ironDark;

  // ================= КОВЁР (0.2, 0.016, 2.5), 3.2 × 1.9 =================
  const rugG = new THREE.Group(); rugG.position.set(0.2, 0, 2.5); group.add(rugG);
  const under = new THREE.Mesh(new THREE.BoxGeometry(3.23, 0.012, 1.93), new THREE.MeshStandardMaterial({ color: 0x231711, roughness: 1 })); under.position.y = 0.007; under.receiveShadow = true; rugG.add(under);
  const rugMat = lib.mats.rug.clone(); rugMat.polygonOffset = true; rugMat.polygonOffsetFactor = -2; rugMat.polygonOffsetUnits = -2; rugMat.roughness = 1; rugMat.metalness = 0;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.9), rugMat); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.016; rug.receiveShadow = true; rugG.add(rug);
  // бахрома по коротким сторонам (объёмные кисточки, собранные в 2 инстанса)
  const fringeGeo = new THREE.CylinderGeometry(0.006, 0.008, 0.085, 4); fringeGeo.rotateX(Math.PI / 2);
  const fringeMat = new THREE.MeshStandardMaterial({ color: 0xd9c7a2, roughness: 0.98 });
  const NF = 26, fringe = new THREE.InstancedMesh(fringeGeo, fringeMat, NF * 2); const dummy = new THREE.Object3D(); const frng = lib.rng(404);
  for (let side = 0; side < 2; side += 1) for (let i = 0; i < NF; i += 1) {
    dummy.position.set((side ? 1 : -1) * (1.6 + 0.024 + frng() * 0.012), 0.008, -0.84 + (i / (NF - 1)) * 1.68 + (frng() - 0.5) * 0.02);
    dummy.rotation.set(0, Math.PI / 2 + (frng() - 0.5) * 0.5, (frng() - 0.5) * 0.16); dummy.scale.set(0.8 + frng() * 0.5, 1, 1); dummy.updateMatrix(); fringe.setMatrixAt(side * NF + i, dummy.matrix);
  }
  fringe.receiveShadow = true; rugG.add(fringe);

  // Брызги глины и потёртости
  const splatTex = splatTexture(lib, 9), splatTex2 = splatTexture(lib, 23);
  const splatMat = new THREE.MeshStandardMaterial({ map: splatTex, transparent: true, opacity: 0.8, depthWrite: false, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const splatMat2 = new THREE.MeshStandardMaterial({ map: splatTex2, transparent: true, opacity: 0.8, depthWrite: false, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const splatGeo = new THREE.PlaneGeometry(1, 1);
  const addSplat = (mat, x, z, s, rot, y = 0.009, stretch = 1, opacity = 1) => {
    const m = new THREE.Mesh(splatGeo, mat); m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.scale.set(s, s * stretch, 1); m.position.set(x, y, z); m.renderOrder = 2; if (opacity !== 1) { m.material = mat.clone(); m.material.opacity = opacity; } group.add(m); return m;
  };
  addSplat(splatMat, 1.12, -3.14, 0.62, 0.6); addSplat(splatMat2, 1.58, -2.72, 0.4, 1.9);
  addSplat(splatMat, 0.8, -2.78, 0.32, 2.6); addSplat(splatMat2, 2.36, -3.8, 0.66, 0.3);
  addSplat(splatMat, 3.18, -1.86, 0.42, 1.2); addSplat(splatMat2, 3.3, -2.64, 0.36, 2.2);
  addSplat(splatMat, -0.98, -3.12, 0.44, 0.9, 0.007); addSplat(splatMat2, -1.58, -3.0, 0.3, 1.6, 0.007);
  // пятнышки на ковре (полупрозрачные, чуть темнее)
  addSplat(splatMat2, 0.86, 2.24, 0.52, 0.7, 0.0182, 1.25, 0.72); addSplat(splatMat, -0.54, 2.86, 0.42, 1.5, 0.0182, 1.3, 0.62); addSplat(splatMat2, 0.12, 3.12, 0.26, 2.4, 0.0182, 1.2, 0.5);
  // сухие комочки глины у верстака и горна
  const crumbGeo = new THREE.SphereGeometry(1, 8, 6);
  for (const [x, z, r] of [[1.3, -2.62, 0.024], [1.42, -2.72, 0.016], [2.1, -3.72, 0.022], [2.02, -3.62, 0.013], [-0.95, -2.95, 0.02], [3.02, -1.72, 0.018], [2.9, -3.95, 0.02]]) {
    const m = new THREE.Mesh(crumbGeo, lib.mats.clayDry); m.scale.set(r, r * 0.55, r * 0.9); m.position.set(x, r * 0.45, z); m.rotation.y = x * 3.1; m.castShadow = false; group.add(m);
  }

  // ================= ПРАВЫЙ ПЕРЕДНИЙ УГОЛ: БОЧКИ, ЯЩИК, КОРЗИНА =================
  const oakTex = staveTexture(lib, 7);
  const oakMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.72, metalness: 0.02, bumpMap: lib.textures.bumpWood, bumpScale: 0.035 });
  const oakMat2 = new THREE.MeshStandardMaterial({ map: staveTexture(lib, 13), roughness: 0.74, metalness: 0.02, bumpMap: lib.textures.bumpWood, bumpScale: 0.03 });
  const hoopMat = new THREE.MeshStandardMaterial({ color: 0x2a2927, roughness: 0.55, metalness: 0.72, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const hoopRust = new THREE.MeshStandardMaterial({ color: 0x4d3527, roughness: 0.74, metalness: 0.5, envMapIntensity: 0.7, side: THREE.DoubleSide });
  const ropeMat = new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 4, 1), color: 0xc2a370, roughness: 0.98 });

  // Большая дубовая бочка (6.07, 0, 3.78)
  const bigBarrel = makeBarrel(lib, { R: 0.4, H: 0.92, bulge: 0.13, woodMat: oakMat, hoopMat, bands: [0.1, 0.27, 0.67, 0.85] });
  bigBarrel.position.set(6.07, 0, 3.78); bigBarrel.rotation.y = 0.35; group.add(bigBarrel);
  // поднос-крышка, кружка и верёвка на бочке
  const trayTop = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.225, 0.028, 28), lib.mats.woodLight); trayTop.position.set(-0.055, 0.945, 0.03); trayTop.castShadow = false; bigBarrel.add(trayTop);
  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.012, 6, 28), lib.mats.woodDark); trayRim.rotation.x = Math.PI / 2; trayRim.position.set(-0.055, 0.958, 0.03); bigBarrel.add(trayRim);
  const mugOnBarrel = createVessel(lib, { kind: 'mug', color: '#b27b36', pattern: 'bands', seed: 401, height: 0.135, radius: 0.064 }); mugOnBarrel.traverse((o) => { o.castShadow = false; }); mugOnBarrel.position.set(-0.105, 0.959, 0.035); mugOnBarrel.rotation.y = 0.9; bigBarrel.add(mugOnBarrel);
  const coil = new THREE.Group(); coil.position.set(0.045, 0.973, -0.05); bigBarrel.add(coil);
  for (let i = 0; i < 3; i += 1) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.072 - i * 0.014, 0.0125, 7, 24), ropeMat); t.rotation.x = Math.PI / 2; t.position.y = i * 0.021; t.rotation.z = i * 0.5; coil.add(t); }
  coil.children[2].position.x = 0.01;

  // Меньший жбан с краном (5.38, 0, 4.03)
  const keg = makeBarrel(lib, { R: 0.262, H: 0.64, bulge: 0.13, woodMat: oakMat2, hoopMat: hoopRust, bands: [0.14, 0.36, 0.64, 0.86], hoopH: 0.04 });
  keg.position.set(5.38, 0, 4.03); keg.rotation.y = 0.55; group.add(keg);
  const spigot = new THREE.Group(); spigot.position.set(0, 0.175, 0.248); spigot.rotation.x = 0.12; keg.add(spigot);
  const spBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.11, 10), woodMid); spBody.rotation.x = Math.PI / 2; spBody.position.z = 0.045; spigot.add(spBody);
  const spRing = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.007, 6, 14), lib.mats.brass); spRing.position.z = 0.05; spigot.add(spRing);
  const spHandle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, 0.024), woodLight); spHandle.position.set(0, 0.045, 0.085); spHandle.rotation.x = -0.3; spigot.add(spHandle);
  const kegCup = createVessel(lib, { kind: 'cup', color: '#2f7f78', seed: 402, height: 0.1, radius: 0.06 }); kegCup.traverse((o) => { o.castShadow = false; }); kegCup.position.set(-0.05, 0.638, 0.02); kegCup.rotation.y = -0.5; keg.add(kegCup);

  // Ящик с соломой и обёрнутыми бутылями (5.02, 0, 3.40)
  const crate = new THREE.Group(); crate.position.set(5.02, 0, 3.4); crate.rotation.y = 0.2; group.add(crate);
  const CW = 0.46, CD = 0.44, CH = 0.34, pale = lib.mats.woodPale || woodLight;
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(CW - 0.03, 0.022, CD - 0.03), woodMid); cBase.position.y = 0.055; cBase.castShadow = true; crate.add(cBase);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.042, CH, 0.042), woodMid); post.position.set(sx * (CW / 2 - 0.028), CH / 2 + 0.03, sz * (CD / 2 - 0.028)); post.castShadow = false; crate.add(post); }
  for (const sz of [-1, 1]) for (let i = 0; i < 3; i += 1) { const sl = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.078, 0.018), pale); sl.position.set(0, 0.085 + i * 0.108, sz * (CD / 2 - 0.008)); sl.castShadow = false; crate.add(sl); }
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i += 1) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.078, CD), pale); sl.position.set(sx * (CW / 2 - 0.008), 0.085 + i * 0.108, 0); sl.castShadow = false; crate.add(sl); }
  // солома
  const strawMat = new THREE.MeshStandardMaterial({ color: 0xd2b06a, roughness: 0.96 });
  const strawMat2 = new THREE.MeshStandardMaterial({ color: 0xb08f4f, roughness: 0.97 });
  const hayGeo = new THREE.ConeGeometry(0.012, 0.16, 5); hayGeo.translate(0, 0.08, 0);
  const hr = lib.rng(808);
  for (let i = 0; i < 34; i += 1) {
    const h = new THREE.Mesh(hayGeo, i % 3 ? strawMat : strawMat2); const a = hr() * 6.28, rad = Math.sqrt(hr()) * 0.19;
    h.position.set(Math.cos(a) * rad, 0.19 + hr() * 0.05, Math.sin(a) * rad * 0.9); h.rotation.set((hr() - 0.5) * 1.9, hr() * 6.28, (hr() - 0.5) * 1.9); h.scale.setScalar(0.6 + hr() * 0.7); crate.add(h);
  }
  // две бутыли, обёрнутые соломой
  function wrappedBottle(kind, color, h, r, x, z, rz, seed) {
    const wg = new THREE.Group(); wg.position.set(x, 0.205, z); wg.rotation.z = rz; crate.add(wg);
    const v = createVessel(lib, { kind, color, seed, height: h, radius: r }); v.traverse((o) => { o.castShadow = false; }); wg.add(v);
    const wr = lib.rng(seed + 5);
    for (let i = 0; i < 4; i += 1) { const t = new THREE.Mesh(new THREE.TorusGeometry(r * (0.86 + 0.24 * Math.sin((i + 0.9) / 5.2 * Math.PI)), 0.013, 6, 18), i % 2 ? strawMat : strawMat2); t.rotation.x = Math.PI / 2 + (wr() - 0.5) * 0.22; t.position.y = 0.05 + i * (h * 0.16); wg.add(t); }
    for (let i = 0; i < 5; i += 1) { const h2 = new THREE.Mesh(hayGeo, i % 2 ? strawMat : strawMat2); const a = (i / 5) * 6.28 + wr(); h2.position.set(Math.cos(a) * r * 0.85, 0.06, Math.sin(a) * r * 0.85); h2.rotation.set(Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1); h2.scale.setScalar(0.55); wg.add(h2); }
    return wg;
  }
  wrappedBottle('bottle', '#6f7a3e', 0.31, 0.066, -0.075, 0.02, 0.1, 411);
  wrappedBottle('jug', '#b27b36', 0.245, 0.07, 0.092, -0.02, -0.12, 412);
  const crateTag = lib.labelPlane(['35 к.', 'оливка'], { worldWidth: 0.12, width: 220, height: 140, bg: '#e6d6b4', fg: '#3a2a1a', border: '#8b6a45', weight: 600, fontSize: 34 }); crateTag.position.set(0.105, 0.34, 0.24); crateTag.rotation.set(-0.28, 0.18, -0.06); crate.add(crateTag);
  tube(crate, [[0.092, 0.378, 0.212], [0.1, 0.42, 0.2], [0.084, 0.46, 0.18]], 0.003, ropeMat, 6, 4);

  // Корзина с лоскутами (4.86, 0, 4.08)
  const ragB = wickerBasket(lib, { rBot: 0.17, rTop: 0.215, h: 0.25, mats: lib.mats, reps: 3 }); ragB.position.set(4.86, 0, 4.08); ragB.rotation.y = 0.4; group.add(ragB);
  const rags = [
    ['#8a3a30', '#b65a48', '#4e1d19', 0.13, 0.215, 0.06, 0.06, 0.09, 0.5, 0.2],
    ['#2e4058', '#4d6485', '#182331', -0.08, 0.225, -0.05, 0.11, 0.065, 0.1, 0.3],
    ['#cdb994', '#eadcc0', '#988563', 0.03, 0.235, 0.02, 0.1, 0.07, 0.085, 0.2],
    ['#a07a35', '#c7a257', '#664a1e', 0.1, 0.245, -0.11, 0.085, 0.055, 0.075, 0.4],
  ];
  const ragSph = new THREE.SphereGeometry(1, 12, 9);
  for (const [base, light, dark, rx, ry, rz, sx, sy, sz, sxr, szr] of rags) {
    const m = new THREE.Mesh(ragSph, new THREE.MeshStandardMaterial({ map: fabricTexture(lib, base, light, dark, Math.floor(rx * 100 + 50)), roughness: 0.98 }));
    m.position.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.rotation.set(sxr, ry * 9, szr); m.castShadow = false; ragB.add(m);
  }
  // лоскут, свисающий через борт
  const ragStrip = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshStandardMaterial({ map: fabricTexture(lib, '#8a3a30', '#b65a48', '#4e1d19', 77), roughness: 0.98 }));
  ragStrip.position.set(0.185, 0.205, 0.06); ragStrip.scale.set(0.06, 0.034, 0.115); ragStrip.rotation.set(0.3, 0.4, -0.85); ragB.add(ragStrip);
  // ================= ВЕНИК И СОВОК У ПРАВОЙ СТЕНЫ =================
  const broomStraw = new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 2.4, 2.4), color: 0xd8b878, roughness: 0.98, side: THREE.DoubleSide });
  const broomStraw2 = new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 2.0, 2.0), color: 0xb09054, roughness: 0.99, side: THREE.DoubleSide });
  const twineMat = new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 5, 1), color: 0xcdb182, roughness: 0.98 });
  const broom = new THREE.Group(); broom.position.set(5.79, 0, 4.2); broom.rotation.set(-0.129, 0, -0.106); group.add(broom);
  const broomStick = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 1.35, 10), woodMid); broomStick.position.y = 0.9; broomStick.castShadow = true; broom.add(broomStick);
  const broomCap = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), woodDark); broomCap.position.y = 1.575; broom.add(broomCap);
  const broomCore = new THREE.Mesh(new THREE.ConeGeometry(0.098, 0.27, 14, 1, true), broomStraw2); broomCore.position.y = 0.145; broomCore.rotation.y = 0.4; broomCore.castShadow = true; broom.add(broomCore);
  const twigGeo = new THREE.CylinderGeometry(0.0045, 0.0075, 0.275, 4);
  for (let i = 0; i < 30; i += 1) {
    const a = i * 2.39996, rb = 0.032 + ((i * 37) % 100) / 100 * 0.082;
    const tilt = Math.atan2(rb - 0.02, 0.26);
    const tw = new THREE.Mesh(twigGeo, i % 3 === 0 ? broomStraw2 : broomStraw);
    tw.position.set(Math.cos(a) * (rb + 0.02) * 0.5, 0.268 - 0.137, Math.sin(a) * (rb + 0.02) * 0.5);
    tw.rotation.set(tilt * Math.sin(a), 0, -tilt * Math.cos(a)); tw.castShadow = false; broom.add(tw);
  }
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.075, 14, 1, true), broomStraw2); cuff.position.y = 0.228; broom.add(cuff);
  for (const [y, r] of [[0.268, 0.038], [0.242, 0.046], [0.213, 0.053], [0.19, 0.058]]) { const w = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0085, 6, 16), twineMat); w.rotation.x = Math.PI / 2; w.position.y = y; broom.add(w); }

  const pan = new THREE.Group(); pan.position.set(6.55, 0, 2.88); pan.rotation.set(-0.15, -Math.PI / 2 + 0.3, 0); group.add(pan);
  const tinMat = lib.mats.tin.clone(); tinMat.roughness = 0.46; tinMat.metalness = 0.78; tinMat.side = THREE.DoubleSide; tinMat.color.set(0x8f9188);
  const panBase = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.012, 0.3), tinMat); panBase.position.set(0, 0.045, 0.12); panBase.castShadow = false; pan.add(panBase);
  const panBack = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.085, 0.012), tinMat); panBack.position.set(0, 0.088, -0.03); pan.add(panBack);
  for (const sx of [-1, 1]) { const side = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.078, 0.3), tinMat); side.position.set(sx * 0.131, 0.084, 0.12); pan.add(side); }
  const panLip = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.006, 5, 16, Math.PI), tinMat); panLip.rotation.set(Math.PI / 2, 0, Math.PI); panLip.position.set(0, 0.05, 0.27); pan.add(panLip);
  const panDirt = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), lib.mats.clayDry); panDirt.scale.set(0.085, 0.01, 0.075); panDirt.position.set(0.02, 0.057, 0.15); pan.add(panDirt);
  const panHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.36, 8), lib.mats.ironDark); panHandle.position.set(0, 0.235, -0.125); panHandle.rotation.x = -0.62; panHandle.castShadow = false; pan.add(panHandle);
  const panGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.15, 10), woodMid); panGrip.position.set(0, 0.415, -0.262); panGrip.rotation.x = -0.62; pan.add(panGrip);

  // ================= ЛЕСТНИЦА-СТРЕМЯНКА У ЛЕВОЙ СТЕНЫ (z ≈ -1.55) =================
  const ladder = new THREE.Group(); ladder.position.set(-6.27, 0.02, -1.55); ladder.rotation.z = 0.15; group.add(ladder);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.062, 3.16, 0.085), woodMid); rail.position.set(0, 1.58, s * 0.21); rail.rotation.x = -s * 0.0255; rail.castShadow = true; rail.receiveShadow = true; ladder.add(rail);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.1), woodDark); foot.position.set(0, 0.025, s * 0.253); ladder.add(foot);
  }
  for (const y of [0.52, 1.06, 1.6, 2.14, 2.68]) {
    const hz = 0.25 - 0.08 * (y / 3.14);
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, hz * 2 + 0.09, 12), woodLight); rung.rotation.x = Math.PI / 2; rung.position.set(0, y, 0); rung.castShadow = y < 1.2; rung.receiveShadow = true; ladder.add(rung);
    for (const s of [-1, 1]) { const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 6), woodDark); pin.rotation.x = Math.PI / 2; pin.position.set(0.016 * s, y, s * (hz + 0.04)); ladder.add(pin); }
  }
  // моток верёвки на второй перекладине
  const ropeCoil = new THREE.Group(); ropeCoil.position.set(0.068, 0.948, 0.06); ladder.add(ropeCoil);
  for (let i = 0; i < 3; i += 1) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.108 - i * 0.008, 0.016, 7, 22), twineMat); t.position.z = i * 0.028 - 0.02; t.rotation.y = 0.1 * i; t.castShadow = false; ropeCoil.add(t); }
  const ropeTail = tube(ladder, [[0.06, 0.85, 0.12], [0.09, 0.74, 0.135], [0.075, 0.62, 0.125]], 0.012, twineMat, 10, 6); ropeTail.castShadow = false;

  // ================= КОРЗИНА «БРАКЪ» У ГОРНА (2.08, 0, -3.42) =================
  const brak = new THREE.Group(); brak.position.set(2.08, 0, -3.42); brak.rotation.y = 0.28; group.add(brak);
  const brakBasket = wickerBasket(lib, { rBot: 0.18, rTop: 0.25, h: 0.37, mats: lib.mats, reps: 3 }); brak.add(brakBasket);
  const dbl = (m, col) => { const c = m.clone(); c.side = THREE.DoubleSide; if (col) c.color = new THREE.Color(col); return c; };
  const mTerra = dbl(lib.mats.terracotta), mTerraD = dbl(lib.mats.terracottaDark), mTeal = dbl(lib.makeGlaze(0x2f7f78)), mCobalt = dbl(lib.makeGlaze(0x214a70)), mHoney = dbl(lib.makeGlaze(0xb27b36)), mCream = dbl(lib.makeGlaze(0xd8c8a1));
  const potOuter = [[0.5, 0], [0.58, 0.03], [0.74, 0.16], [0.9, 0.38], [0.98, 0.62], [0.97, 0.82], [0.9, 0.96], [0.84, 1.0]];
  function potShard(mat, R, H, phi0, phiL, x, y, z, rx, ry, rz, seg = 14) {
    const pts = potOuter.map(([r, t]) => new THREE.Vector2(r * R, t * H));
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, seg, phi0, phiL), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.receiveShadow = true; m.castShadow = false; brak.add(m); return m;
  }
  potShard(mTerra, 0.152, 0.3, 0.3, 3.85, 0.03, 0.12, 0.03, 0.12, 0.22, -0.34); // половина горшка, открытая к зрителю
  potShard(mTerraD, 0.12, 0.22, 2.4, 2.3, -0.075, 0.19, -0.02, -0.25, 0.5, 0.55);
  potShard(mTeal, 0.112, 0.2, 0.9, 1.45, 0.06, 0.28, -0.055, 0.95, 2.4, 0.38, 10);
  potShard(mHoney, 0.1, 0.17, 4.3, 1.3, -0.075, 0.3, 0.055, -0.7, 0.3, 0.35, 10);
  potShard(mCobalt, 0.095, 0.16, 0.2, 1.35, 0.1, 0.33, 0.03, 0.55, 2.9, -0.4, 10);
  potShard(mCream, 0.09, 0.15, 3.0, 1.5, 0.0, 0.32, 0.09, 0.5, 1.1, 0.25, 10);
  // плоские черепки, лежащие на осколках у борта
  const flatShards = [
    [mTerra, 0.075, 2.3, 0.02, 0.34, 2.6, -1.42, 0.9, 0.3],
    [mHoney, 0.055, 1.9, 0.08, 0.36, 1.3, -1.25, 0.7, 0.2],
  ];
  for (const [mat, r, th, x, y, z, rx, rz] of flatShards) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 10, 0.3, th), mat); m.position.set(x, y, z); m.rotation.set(rx, 0.25, rz); m.castShadow = false; brak.add(m); }
  // бирка «БРАКЪ»
  const brakTex = canvasTex(320, 160, (c, W, H) => {
    c.fillStyle = '#d9c49b'; c.fillRect(0, 0, W, H);
    const rng = lib.rng(612);
    for (let i = 0; i < 14; i += 1) { const x = rng() * W, y = rng() * H, r = 12 + rng() * 40, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(rng() < 0.5 ? '#a8895c' : '#f4e8cc', 0.28)); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.strokeStyle = '#6d2a20'; c.lineWidth = 5; c.strokeRect(9, 9, W - 18, H - 18); c.lineWidth = 1.6; c.strokeRect(17, 17, W - 34, H - 34);
    c.fillStyle = '#7c2a20'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 68px "Palatino Linotype", Georgia, serif'; c.fillText('БРАКЪ', W / 2, H / 2 - 12);
    c.fillStyle = '#3d2a1a'; c.font = 'italic 500 22px Georgia, serif'; c.fillText('на перемолъ · не продавать', W / 2, H / 2 + 40);
    for (const [x, y] of [[30, 30], [W - 30, 30], [30, H - 30], [W - 30, H - 30]]) { c.fillStyle = '#5a3c22'; c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill(); }
  });
  const brakTag = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.115), new THREE.MeshStandardMaterial({ map: brakTex, roughness: 0.92, side: THREE.DoubleSide })); brakTag.position.set(0.035, 0.44, 0.18); brakTag.rotation.set(-0.62, 0.05, 0.06); brak.add(brakTag);
  tube(brak, [[0.035, 0.485, 0.16], [0.06, 0.46, 0.235], [0.04, 0.375, 0.26]], 0.0035, twineMat, 8, 4);

  // ================= МЕШКИ У ВЕРСТАКА =================
  const sackRope = new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 5, 1), color: 0xc3a573, roughness: 0.98 });
  function makeSack({ w, h, d, seed, label, sub }) {
    const rng = lib.rng(seed), g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ map: lib.texRepeat(lib.textures.burlap, 2, 2), color: 0xe9dcc2, roughness: 0.99, bumpMap: lib.textures.burlap, bumpScale: 0.05 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), mat); body.scale.set(w / 2, h * 0.42, d / 2); body.position.y = h * 0.41; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14), mat); belly.scale.set(w / 2 * 1.04, h * 0.215, d / 2 * 1.06); belly.position.set(-0.01, h * 0.2, 0.012); belly.castShadow = false; g.add(belly);
    const fold = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mat); fold.scale.set(w * 0.3, h * 0.12, d * 0.42); fold.position.set(0.03, h * 0.72, 0.02); fold.rotation.z = -0.25; g.add(fold);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.15, w * 0.245, h * 0.17, 12), mat); neck.position.set(0.012, h * 0.81, 0.01); neck.rotation.z = -0.16; neck.castShadow = false; g.add(neck);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mat); ear.scale.set(w * 0.15, h * 0.1, w * 0.07); ear.position.set(0.02 + s * w * 0.16, h * 0.935, 0.012); ear.rotation.z = s * 0.62; g.add(ear); }
    const tie = new THREE.Mesh(new THREE.TorusGeometry(w * 0.17, 0.015, 6, 16), sackRope); tie.position.set(0.017, h * 0.845, 0.01); tie.rotation.set(Math.PI / 2, 0, 0.2); g.add(tie);
    const tail = tube(g, [[w * 0.15, h * 0.85, 0.06], [w * 0.22, h * 0.83, 0.1], [w * 0.2, h * 0.74, 0.13]], 0.011, sackRope, 8, 5); tail.castShadow = false;
    if (label) {
      const lp = lib.labelPlane([label, sub || 'ТИХIЙ КРУГЪ · МОСКВА'], { worldWidth: w * 0.55, width: 320, height: 168, bg: 'rgba(0,0,0,0)', fg: '#3a2a19', border: 'rgba(58,42,25,.8)', weight: 700, fontSize: 62, subSize: 20, letterSpacing: 2 });
      lp.position.set(0, h * 0.47, d / 2 * 0.93); lp.rotation.x = -0.05; g.add(lp);
    }
    return g;
  }
  const sackA = makeSack({ w: 0.47, h: 0.66, d: 0.39, seed: 51, label: 'ГЛИНА', sub: 'КРАСНАЯ · ТИХIЙ КРУГЪ' }); sackA.position.set(-0.64, 0, -3.13); sackA.rotation.y = 0.24; group.add(sackA);
  const sackB = makeSack({ w: 0.38, h: 0.52, d: 0.32, seed: 57, label: 'ШАМОТЪ', sub: 'ДЛЯ ПОДСЫПКИ' }); sackB.position.set(-0.19, 0, -3.27); sackB.rotation.y = -0.38; group.add(sackB);

  // ================= РАССЫПАННЫЕ ЧЕРЕПКИ НА ПОЛУ =================
  const floorShards = [
    [mTerra, 0.1, 2.5, 2.42, -3.08, 0.6, 0.05, 0.01], [mTerraD, 0.08, 2.3, 1.74, -3.02, -0.5, 0.16, 0.02], [mTerra, 0.078, 2.1, 1.66, -3.34, 1.9, 0.04, 0.008], [mCream, 0.07, 2.0, 2.48, -3.72, 2.6, 0.3, 0.03], [mHoney, 0.072, 2.4, 1.7, -2.84, -1.2, 0.05, 0.008],
  ];
  for (const [mat, r, th, x, z, ry, tilt, y] of floorShards) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 12, 0.25, th), mat); m.position.set(x, 0.006 + y, z); m.rotation.set(-Math.PI / 2 + tilt, 0, ry); m.castShadow = false; group.add(m); }

  // Живой декор: ничего тяжёлого, только мягкая пыль на соломе/бочке (лёгкое покачивание верёвочной бирки не нужно)
  function update(dt, elapsed) {}

  return { group, update };
}
