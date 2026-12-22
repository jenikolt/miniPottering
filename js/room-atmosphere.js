// miniPottering · room-atmosphere.js
// Пылинки в тёплых объёмах, паутина по углам и мягкий отсвет под диорамой.
import * as THREE from 'three';

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function makeTex(w, h, draw, srgb = true) {
  const t = new THREE.CanvasTexture(makeCanvas(w, h, draw));
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function dustTexture() {
  return makeTex(64, 64, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.22, 'rgba(255,247,228,.92)');
    r.addColorStop(0.55, 'rgba(255,226,184,.34)');
    r.addColorStop(1, 'rgba(255,214,160,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }, false);
}

function cobwebTexture(rng) {
  return makeTex(256, 256, (g, w, h) => {
    const ox = -10, oy = -10;
    g.clearRect(0, 0, w, h);
    g.lineCap = 'round';
    const rays = 9; const angs = [];
    for (let i = 0; i < rays; i += 1) {
      const a = 0.05 + (i / (rays - 1)) * 1.42 + (rng() - 0.5) * 0.05;
      angs.push(a);
      g.strokeStyle = `rgba(220,230,224,${0.5 + rng() * 0.35})`;
      g.lineWidth = 0.7 + rng() * 0.7;
      g.beginPath(); g.moveTo(ox, oy);
      const len = 175 + rng() * 150;
      g.lineTo(ox + Math.cos(a) * len, oy + Math.sin(a) * len); g.stroke();
    }
    const radii = [42, 74, 102, 130, 154, 178, 200, 220];
    for (const rad of radii) {
      g.strokeStyle = `rgba(214,225,220,${0.3 + rng() * 0.25})`;
      g.lineWidth = 0.55 + rng() * 0.45;
      g.beginPath();
      for (let i = 0; i < rays; i += 1) {
        const a = angs[i]; const rr = rad * (0.84 + rng() * 0.22);
        const x = ox + Math.cos(a) * rr, y = oy + Math.sin(a) * rr;
        if (i === 0) g.moveTo(x, y);
        else {
          const pa = angs[i - 1]; const pr = rad * 0.82;
          g.quadraticCurveTo(ox + Math.cos((a + pa) / 2) * pr, oy + Math.sin((a + pa) / 2) * pr, x, y);
        }
      }
      g.stroke();
    }
    // оборванная нить и пылинки
    g.strokeStyle = 'rgba(220,230,224,.45)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(78, 128); g.quadraticCurveTo(92, 168, 80, 206); g.stroke();
    for (let i = 0; i < 10; i += 1) {
      g.fillStyle = `rgba(230,236,230,${0.25 + rng() * 0.3})`;
      g.beginPath(); g.arc(40 + rng() * 150, 40 + rng() * 140, 0.7 + rng() * 0.9, 0, Math.PI * 2); g.fill();
    }
  });
}

function spillTexture() {
  return makeTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = g.createRadialGradient(w * 0.5, h * 0.52, 8, w * 0.5, h * 0.52, w * 0.5);
    r.addColorStop(0, 'rgba(255,158,86,.42)');
    r.addColorStop(0.45, 'rgba(255,140,72,.16)');
    r.addColorStop(1, 'rgba(255,130,60,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}

// lamps: [{x,y,z}] — центры колб (y — середина стекла)
export function createAtmosphere(ctx, lamps) {
  const { lib, scene } = ctx;
  const group = new THREE.Group(); group.name = 'atmosphere';
  scene.add(group);
  const rng = lib.rng(1896118);
  const rr = (a, b) => a + (b - a) * rng();
  const TAU = Math.PI * 2;

  // --- пылинки: 250 в объёмах ламп + 56 по комнате ---
  const lampCount = 52;
  const perLamp = 52;
  const N = lamps.length * perLamp + 56;
  const base = new Float32Array(N * 3), pos = new Float32Array(N * 3);
  const phase = new Float32Array(N), amp = new Float32Array(N), spd = new Float32Array(N);
  for (let i = 0; i < N; i += 1) {
    let x, y, z;
    if (i < lamps.length * perLamp) {
      const l = lamps[Math.floor(i / perLamp)];
      const a = rng() * TAU, rad = Math.sqrt(rng()) * 1.95;
      x = l.x + Math.cos(a) * rad; z = l.z + Math.sin(a) * rad;
      y = l.y - 0.15 - Math.pow(rng(), 1.35) * 4.0;
    } else {
      x = rr(-6.35, 6.35); y = rr(0.25, 5.35); z = rr(-4.15, 4.2);
    }
    x = Math.max(-6.45, Math.min(6.45, x));
    y = Math.max(0.16, Math.min(5.35, y));
    z = Math.max(-4.25, Math.min(4.25, z));
    base[i * 3] = pos[i * 3] = x; base[i * 3 + 1] = pos[i * 3 + 1] = y; base[i * 3 + 2] = pos[i * 3 + 2] = z;
    phase[i] = rng() * TAU; amp[i] = rr(0.14, 0.5); spd[i] = rr(0.45, 1.25);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustTexture(), color: 0xffd7a3, size: 0.075, sizeAttenuation: true,
    transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false; dust.renderOrder = 14; dust.raycast = () => {}; dust.name = 'dust';
  group.add(dust);
  // крупные редкие пылинки — ближе к лампам, для «искрения»
  const M = 52;
  const mBase = new Float32Array(M * 3), mPos = new Float32Array(M * 3), mPh = new Float32Array(M), mAmp = new Float32Array(M);
  for (let i = 0; i < M; i += 1) {
    const l = lamps[i % lamps.length];
    const a = rng() * TAU, rad = 0.35 + Math.sqrt(rng()) * 1.5;
    const x = Math.max(-6.5, Math.min(6.5, l.x + Math.cos(a) * rad));
    const z = Math.max(-4.25, Math.min(4.25, l.z + Math.sin(a) * rad));
    const y = Math.max(0.4, Math.min(5.2, l.y - 0.1 - rng() * 2.7));
    mBase[i * 3] = mPos[i * 3] = x; mBase[i * 3 + 1] = mPos[i * 3 + 1] = y; mBase[i * 3 + 2] = mPos[i * 3 + 2] = z;
    mPh[i] = rng() * TAU; mAmp[i] = rr(0.18, 0.46);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: dustMat.map, color: 0xffd7a3, size: 0.125, sizeAttenuation: true,
    transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false; motes.renderOrder = 14; motes.raycast = () => {}; motes.name = 'motes';
  group.add(motes);

  // --- паутина в верхнем левом углу: на задней стене, на левой стене и диагональная в углу ---
  const webTex = cobwebTexture(lib.rng(4242));
  const webMats = [0.44, 0.38, 0.30].map((op) => new THREE.MeshBasicMaterial({
    map: webTex, color: 0xc3cdc6, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide,
  }));
  const webGeoBack = new THREE.PlaneGeometry(1.6, 1.4);
  const wb = new THREE.Mesh(webGeoBack, webMats[0]);
  wb.position.set(-6.0, 4.94, -4.57); wb.renderOrder = 2; wb.raycast = () => {}; group.add(wb);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.4), webMats[1]);
  wl.position.set(-6.775, 4.94, -3.98); wl.rotation.y = Math.PI / 2; wl.renderOrder = 2; wl.raycast = () => {}; group.add(wl);
  const wc = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.08), webMats[2]);
  wc.position.set(-6.36, 5.05, -4.16); wc.rotation.y = Math.PI / 4; wc.renderOrder = 2; wc.raycast = () => {}; group.add(wc);

  // --- тёплый отсвет на тёмной плоскости под диорамой ---
  const spillMat = new THREE.MeshBasicMaterial({
    map: spillTexture(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, color: 0xffffff,
  });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(34, 25), spillMat);
  spill.rotation.x = -Math.PI / 2; spill.position.set(0.6, -0.574, 1.6); spill.renderOrder = 1; spill.raycast = () => {};
  group.add(spill);

  // --- очень мягкие ореолы-дымка вокруг скоплений света ---
  const hazeDefs = [
    [0.2, 3.7, 0.9, 8.2, 0.052], [-3.0, 3.6, 0.35, 6.2, 0.05],
    [4.6, 3.5, 0.0, 6.4, 0.045], [-1.1, 3.3, -4.15, 3.6, 0.05],
  ];
  const hazes = hazeDefs.map(([x, y, z, size, baseOp]) => {
    const s = lib.glowSprite(0xffa565, size, baseOp); s.position.set(x, y, z); s.renderOrder = 10;
    group.add(s); return { sprite: s, baseOp };
  });

  let level = 1;
  const warm = new THREE.Color(0xffd7a3), cold = new THREE.Color(0x9cb9dc);

  function setLevel(v) { level = v; }

  function update(dt, t) {
    // дрейф пыли — синусоидальный, в пределах комнаты
    for (let i = 0; i < N; i += 1) {
      const px = phase[i], s = spd[i], a = amp[i];
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
      pos[i * 3] = bx + Math.sin(t * 0.15 * s + px) * a + Math.sin(t * 0.06 + px * 2.1) * a * 0.5;
      pos[i * 3 + 1] = by + Math.sin(t * 0.1 * s + px * 1.7) * a * 0.72;
      pos[i * 3 + 2] = bz + Math.cos(t * 0.12 * s + px * 1.3) * a + Math.cos(t * 0.05 + px) * a * 0.4;
    }
    dustGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < M; i += 1) {
      const px = mPh[i], a = mAmp[i];
      mPos[i * 3] = mBase[i * 3] + Math.sin(t * 0.21 + px) * a;
      mPos[i * 3 + 1] = mBase[i * 3 + 1] + Math.sin(t * 0.13 + px * 1.9) * a * 0.8;
      mPos[i * 3 + 2] = mBase[i * 3 + 2] + Math.cos(t * 0.17 + px * 1.4) * a;
    }
    moteGeo.attributes.position.needsUpdate = true;
    const k = Math.max(0, Math.min(1, level));
    dustMat.color.copy(cold).lerp(warm, k);
    dustMat.opacity = 0.17 + 0.36 * k;
    moteMat.color.copy(cold).lerp(warm, k);
    moteMat.opacity = 0.13 + 0.33 * k;
    spillMat.opacity = 0.08 + 0.48 * k;
    for (const h of hazes) h.sprite.material.opacity = h.baseOp * (0.18 + 0.82 * k);
  }

  function dispose() {
    scene.remove(group);
    dustGeo.dispose(); moteGeo.dispose(); webGeoBack.dispose(); webTex.dispose();
    dustMat.dispose(); moteMat.dispose(); webMats.forEach((m) => m.dispose()); spillMat.dispose();
  }

  return { group, update, setLevel, dispose };
}
