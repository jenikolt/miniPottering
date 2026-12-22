// miniPottering · life.js
// Тихая жизнь вокруг ремесла: дождь на стекле, пролётка за окном, дым из трубы горна,
// мотыльки у газового рожка и мышь, которая шмыгает вдоль верстака.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- дождь: косые струи за окном и капли, сползающие по стеклу ------------------
function createRain() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uWarm: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      precision highp float;
      varying vec2 vUv; uniform float uTime; uniform float uWarm;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float streaks(vec2 uv, float cols, float speed, float len){
        uv.x += uv.y * 0.09;
        float c = floor(uv.x * cols), r = h(vec2(c, cols));
        float y = fract(uv.y * 1.3 + uTime * speed * (0.8 + r * 0.5) + r * 7.0);
        float x = abs(fract(uv.x * cols) - 0.5);
        return smoothstep(0.16, 0.0, x) * smoothstep(0.0, len, y) * smoothstep(len + 0.03, len, y) * step(0.45, r);
      }
      float beads(vec2 uv, float n){
        vec2 g = uv * vec2(n * 1.43, n); float c = floor(g.x), r = h(vec2(c, 3.7));
        g.y += uTime * (0.03 + 0.16 * r * r) + r * 9.0;
        vec2 id = vec2(c, floor(g.y)), p = fract(g) - 0.5; float k = h(id);
        p.x += (k - 0.5) * 0.5; p.y += (h(id + 4.1) - 0.5) * 0.4;
        float s = 0.05 + 0.13 * h(id + 9.3), d = length(p * vec2(1.0, 0.8));
        float rim = smoothstep(s, s * 0.7, d) * (0.25 + 0.75 * smoothstep(-s, s, p.y + p.x * 0.4));
        float trail = smoothstep(s * 0.35, 0.0, abs(p.x)) * smoothstep(0.0, 0.45, p.y) * 0.22 * step(0.6, r);
        return (rim + trail) * step(0.52, k);
      }
      void main(){
        float a = streaks(vUv, 46.0, 1.5, 0.16) * 0.22 + streaks(vUv + 0.37, 82.0, 1.15, 0.1) * 0.14;
        float b = beads(vUv, 13.0) * 0.30 + beads(vUv + 0.21, 24.0) * 0.17;
        vec3 col = vec3(0.55, 0.70, 0.86) * a + mix(vec3(0.5, 0.66, 0.84), vec3(0.95, 0.72, 0.46), uWarm * 0.45) * b;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.16, 2.21), mat);
  m.position.set(-1.15, 3.375, -4.6 - 0.158); m.renderOrder = 3; m.raycast = () => {};
  return { mesh: m, mat };
}

// ---- пролётка: силуэт лошади, кучера и экипажа -----------------------------------
function cabTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 224;
  const g = c.getContext('2d'); g.fillStyle = '#050a10'; g.strokeStyle = '#050a10'; g.lineCap = 'round'; g.lineJoin = 'round';
  // экипаж слева, лошадь справа (движение вправо)
  g.beginPath(); g.moveTo(40, 150); g.quadraticCurveTo(34, 60, 96, 52); g.lineTo(140, 58); g.quadraticCurveTo(118, 92, 128, 118); g.lineTo(196, 122); g.lineTo(200, 152); g.closePath(); g.fill();
  g.fillRect(176, 96, 40, 34);
  g.beginPath(); g.ellipse(200, 82, 19, 30, 0.12, 0, TAU); g.fill(); g.beginPath(); g.arc(206, 44, 12, 0, TAU); g.fill();
  g.fillRect(196, 18, 21, 20); g.fillRect(188, 36, 38, 5);
  g.lineWidth = 7; g.beginPath(); g.moveTo(208, 74); g.lineTo(240, 84); g.stroke();
  g.lineWidth = 2.5; g.beginPath(); g.moveTo(240, 84); g.lineTo(438, 78); g.moveTo(238, 82); g.quadraticCurveTo(262, 34, 300, 30); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(190, 146); g.lineTo(390, 128); g.stroke();
  // корпус, шея, голова
  g.beginPath(); g.ellipse(352, 110, 62, 29, -0.04, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(386, 112); g.quadraticCurveTo(402, 60, 436, 44); g.lineTo(446, 32); g.lineTo(451, 48); g.lineTo(482, 74); g.lineTo(474, 86); g.lineTo(444, 80); g.quadraticCurveTo(428, 100, 414, 128); g.closePath(); g.fill();
  g.lineWidth = 9; g.beginPath(); g.moveTo(294, 100); g.quadraticCurveTo(272, 118, 278, 152); g.stroke();
  g.lineWidth = 8;
  for (const [a, b, d] of [[306, 296, 304], [322, 338, 326], [390, 380, 392], [404, 424, 416]]) { g.beginPath(); g.moveTo(a, 122); g.lineTo(b, 164); g.lineTo(d, 206); g.stroke(); }
  for (const [x, r] of [[80, 40], [186, 30]]) {
    g.lineWidth = 6; g.beginPath(); g.arc(x, 208 - r, r, 0, TAU); g.stroke();
    g.lineWidth = 2.5; for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI; g.beginPath(); g.moveTo(x - Math.cos(a) * r, 208 - r - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, 208 - r + Math.sin(a) * r); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createLife(ctx) {
  const { lib, scene, state } = ctx;
  const group = new THREE.Group(); group.name = 'life'; scene.add(group);
  const rain = createRain(); group.add(rain.mesh);

  // Толща стены (z −4.6…−4.94) сама обрезает пролётку краями оконного проёма.
  const cab = new THREE.Group(); cab.visible = false; group.add(cab);
  const cabMat = new THREE.MeshBasicMaterial({ map: cabTexture(), transparent: true, depthWrite: false, fog: false });
  const cabMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.58), cabMat); cabMesh.raycast = () => {}; cabMesh.renderOrder = 1; cab.add(cabMesh);
  const lantern = lib.glowSprite(0xffb356, 0.42, 0.9); lantern.position.set(-0.02, 0.03, 0.02); lantern.renderOrder = 2; cab.add(lantern);
  const lanternCore = lib.glowSprite(0xfff0c8, 0.1, 1); lanternCore.position.set(-0.02, 0.03, 0.021); lanternCore.renderOrder = 2; cab.add(lanternCore);
  const CAB_EVERY = 46, CAB_TIME = 15;

  // Дым над трубой горна
  const smoke = [];
  for (let i = 0; i < 12; i += 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lib.textures.radialGlow, color: 0x6e665e, transparent: true, opacity: 0, depthWrite: false }));
    s.raycast = () => {}; s.renderOrder = 11; group.add(s); smoke.push({ s, ph: i / 12, r: (i * 0.618) % 1 });
  }

  // Мотыльки
  const wingGeo = new THREE.CircleGeometry(0.026, 8); wingGeo.scale(1, 0.72, 1); wingGeo.translate(0.022, 0, 0); wingGeo.rotateX(-Math.PI / 2);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xd9c39a, emissive: 0x7a5a30, emissiveIntensity: 0.6, roughness: 1, side: THREE.DoubleSide });
  const moths = [[0.2, 4.28, 0.9, 0], [-3.0, 4.28, 0.35, 2.1], [0.2, 4.28, 0.9, 4.4]].map(([x, y, z, ph]) => {
    const g = new THREE.Group(), l = new THREE.Mesh(wingGeo, wingMat), r = new THREE.Mesh(wingGeo, wingMat);
    r.scale.x = -1; l.raycast = r.raycast = () => {}; g.add(l, r); group.add(g);
    return { g, l, r, home: new THREE.Vector3(x, y, z), ph };
  });
  const candleAt = new THREE.Vector3(2.62, 1.05, 0.62);
  const mothPos = new THREE.Vector3(); let away = 0;

  // Мышь: бежит от корзины «БРАКЪ» к мешкам, замирая посередине
  const mouse = new THREE.Group(); mouse.visible = false; group.add(mouse);
  const fur = new THREE.MeshStandardMaterial({ color: 0x6d5f55, roughness: 0.95 }), pink = new THREE.MeshStandardMaterial({ color: 0xb98578, roughness: 0.8 });
  const blob = (mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.raycast = () => {}; mouse.add(m); return m; };
  blob(fur, 0, 0.04, 0, 0.062, 0.04, 0.036); const mHead = blob(fur, 0.068, 0.046, 0, 0.035, 0.026, 0.025);
  blob(pink, 0.103, 0.044, 0, 0.007, 0.006, 0.006);
  for (const s of [-1, 1]) { blob(pink, 0.05, 0.073, s * 0.02, 0.005, 0.016, 0.015); blob(new THREE.MeshBasicMaterial({ color: 0x080606 }), 0.085, 0.054, s * 0.017, 0.0045, 0.0045, 0.0045); }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.05, 0.035, 0], [-0.1, 0.016, 0.018], [-0.15, 0.012, -0.012], [-0.2, 0.014, 0.012]].map((p) => new THREE.Vector3(...p))), 14, 0.0042, 5), pink); tail.raycast = () => {}; mouse.add(tail);
  const PATH = new THREE.CatmullRomCurve3([[2.0, -3.62], [1.72, -3.12], [1.1, -2.98], [0.5, -3.06], [-0.1, -2.95], [-0.42, -3.2], [-0.45, -3.62]].map(([x, z]) => new THREE.Vector3(x, 0.004, z)));
  const MOUSE_EVERY = 34, MOUSE_TIME = 6.4;

  function update(dt, t) {
    rain.mat.uniforms.uTime.value = t % 3600;
    rain.mat.uniforms.uWarm.value += ((state.gasOn ? 1 : 0.15) - rain.mat.uniforms.uWarm.value) * Math.min(1, dt * 2);

    const ct = (t + CAB_EVERY - 12) % CAB_EVERY;
    cab.visible = ct < CAB_TIME;
    if (cab.visible) {
      cab.position.set(-3.65 + (ct / CAB_TIME) * 5.1, 2.5 + Math.abs(Math.sin(t * 7)) * 0.012, -4.6 - 0.2);
      cab.rotation.z = Math.sin(t * 7) * 0.006;
      lantern.material.opacity = 0.75 + 0.15 * Math.sin(t * 9); lantern.position.y = 0.03 + Math.sin(t * 7 + 1) * 0.006;
    }

    const heat = clamp01((state.kilnTemp - 60) / 700);
    for (const p of smoke) {
      const k = (t * 0.13 + p.ph) % 1;
      p.s.visible = heat > 0.01;
      p.s.position.set(5.25 + k * 0.75 + Math.sin(t * 0.6 + p.r * 9) * 0.14 * k, 5.58 + k * 1.75, -3.4 + (p.r - 0.5) * 0.4 * k);
      p.s.scale.setScalar(0.28 + k * 1.15); p.s.material.opacity = heat * 0.26 * smooth(0, 0.14, k) * (1 - k);
    }

    away += ((state.gasOn ? 0 : 1) - away) * Math.min(1, dt * 0.8);
    moths.forEach((m, i) => {
      const a = t * (1.9 + i * 0.37) + m.ph, r = 0.27 + 0.1 * Math.sin(t * 1.3 + m.ph * 2);
      mothPos.copy(m.home).lerp(candleAt, away);
      const rr = r * (1 - 0.35 * away);
      m.g.position.set(mothPos.x + Math.cos(a) * rr, mothPos.y + Math.sin(t * 2.7 + m.ph) * 0.13 + Math.sin(t * 7.1 + m.ph) * 0.025, mothPos.z + Math.sin(a) * rr);
      m.g.rotation.y = -a; const flap = Math.sin(t * 34 + m.ph) * 0.95;
      m.l.rotation.z = flap; m.r.rotation.z = -flap;
    });

    const mt = (t + MOUSE_EVERY - 20) % MOUSE_EVERY;
    mouse.visible = mt < MOUSE_TIME;
    if (mouse.visible) {
      const k = clamp01(0.5 * smooth(0, 2, mt) + 0.5 * smooth(4.3, MOUSE_TIME, mt)), still = smooth(1.8, 2.1, mt) * (1 - smooth(4.2, 4.4, mt));
      const p = PATH.getPointAt(k), d = PATH.getTangentAt(k);
      mouse.position.copy(p); mouse.position.y += (1 - still) * Math.abs(Math.sin(t * 24)) * 0.008;
      mouse.rotation.y = Math.atan2(-d.z, d.x) + still * Math.sin(t * 1.9) * 0.45;
      mouse.rotation.z = still * 0.3; mHead.position.y = 0.046 + still * Math.sin(t * 19) * 0.0022;
      tail.rotation.y = Math.sin(t * (still ? 3 : 17)) * 0.22;
    }
  }
  return { group, update };
}
