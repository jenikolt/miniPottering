// miniPottering · kiln.js — «Печь для обжига» (горнъ № 1)
// Кирпичный горн в правом заднем углу: кладка, арка, чугунная дверца, пирометр,
// дымоход, дрова и уголь. Всё процедурное и детерминированное.
import * as THREE from "three";

const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

const PYR = { x: 5.5, y: 1.47 };
const PIVOT = { x: 4.13, z: -2.265 };
const ARCH_C = { x: 4.65, y: 1.25 };

function canvasOf(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function textureOf(w, h, draw, aniso = 8) {
  const c = canvasOf(w, h); draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

// Арочный контур: ширина w, центр арки (x0 + w/2, springY), низ на bottomY.
function archShape(w, springY, bottomY, inset = 0, x0 = 0) {
  const s = new THREE.Shape();
  s.moveTo(x0 + inset, bottomY);
  s.lineTo(x0 + w - inset, bottomY);
  s.lineTo(x0 + w - inset, springY);
  s.absarc(x0 + w / 2, springY, w / 2 - inset, 0, Math.PI, false);
  s.lineTo(x0 + inset, bottomY);
  s.closePath();
  return s;
}

// --- копоть на стене за горном и вокруг арки --------------------------------
function drawSootWall(g, w, h, rng) {
  g.clearRect(0, 0, w, h);
  const blob = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(8,6,5," + a + ")");
    gr.addColorStop(0.6, "rgba(8,6,5," + a * 0.45 + ")");
    gr.addColorStop(1, "rgba(8,6,5,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 26; i += 1) blob(w * (0.5 + (rng() - 0.5) * 0.9), h * (0.62 + rng() * 0.32), h * (0.07 + rng() * 0.2), 0.10 + rng() * 0.15);
  for (let i = 0; i < 36; i += 1) {
    const v = rng(); const spread = 0.09 + v * 0.34;
    blob(w * (0.62 + (rng() - 0.5) * spread * 2), h * (0.04 + v * 0.58), h * (0.03 + rng() * 0.075) * (0.5 + v), 0.12 + rng() * 0.18);
  }
  for (let i = 0; i < 10; i += 1) {
    const x = w * (0.5 + (rng() - 0.5) * 0.7), y = h * (0.6 + rng() * 0.35), r = 40 + rng() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(74,44,24,.1)"); gr.addColorStop(1, "rgba(74,44,24,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function drawSootFront(g, w, h, rng) {
  g.clearRect(0, 0, w, h);
  const blob = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(9,7,6," + a + ")"); gr.addColorStop(0.55, "rgba(9,7,6," + a * 0.42 + ")"); gr.addColorStop(1, "rgba(9,7,6,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 22; i += 1) {
    const a = Math.PI * (0.03 + rng() * 0.94); const r = 0.18 + rng() * 0.2;
    blob(w * (0.5 + Math.cos(a) * r), h * (0.68 - Math.sin(a) * r), w * (0.045 + rng() * 0.085), 0.14 + rng() * 0.16);
  }
  for (let i = 0; i < 28; i += 1) blob(w * (0.5 + (rng() - 0.5) * 0.5), h * (0.44 - rng() * 0.36), w * (0.03 + rng() * 0.07), 0.09 + rng() * 0.12);
  for (let i = 0; i < 14; i += 1) { const s = rng() < 0.5 ? -1 : 1; blob(w * (0.5 + s * (0.03 + rng() * 0.17)), h * (0.66 + rng() * 0.24), w * (0.03 + rng() * 0.05), 0.12 + rng() * 0.12); }
}

// --- внутренняя стенка топки (тёмный огнеупор + карта свечения) -------------
function drawFirebackMap(g, w, h, rng) {
  g.fillStyle = "#150e0b"; g.fillRect(0, 0, w, h);
  const rows = 14, cols = 4, rh = h / rows, cw = w / cols;
  const pal = ["#33231c", "#2c1e18", "#3b2820", "#281a15", "#3f2a20", "#241813"];
  for (let r = 0; r < rows; r += 1) {
    const off = r % 2 ? -0.5 : 0;
    for (let c = -1; c <= cols; c += 1) {
      const x = (c + off) * cw + 2, y = r * rh + 2;
      g.fillStyle = pal[Math.floor(rng() * pal.length)]; g.fillRect(x, y, cw - 4, rh - 4);
      g.fillStyle = "rgba(0,0,0," + (0.1 + rng() * 0.25) + ")"; g.fillRect(x, y, cw - 4, rh - 4);
      g.fillStyle = "rgba(8,5,4,.55)"; g.fillRect(x, y + rh - 6, cw - 4, 2);
    }
  }
  for (let i = 0; i < 12; i += 1) {
    const x = rng() * w, y = rng() * h, r = 20 + rng() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(5,3,3,.55)"); gr.addColorStop(1, "rgba(5,3,3,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
function drawFirebackGlow(g, w, h, rng) {
  g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  const gr = g.createRadialGradient(w * 0.5, h * 0.72, 4, w * 0.5, h * 0.66, w * 0.82);
  gr.addColorStop(0, "rgba(255,224,156,1)"); gr.addColorStop(0.24, "rgba(255,150,60,.9)"); gr.addColorStop(0.58, "rgba(186,66,18,.45)"); gr.addColorStop(1, "rgba(36,10,4,0)");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i += 1) {
    const x = rng() * w, y = rng() * h, r = 10 + rng() * 34;
    const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, "rgba(0,0,0,.5)"); rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// --- языки пламени (3 слоя: оранжевый, янтарный, светлое ядро) --------------
function drawFlame(g, w, h, rng, kind) {
  g.clearRect(0, 0, w, h);
  const pal = [
    [[0, "rgba(255,232,180,1)"], [0.22, "rgba(255,184,84,1)"], [0.55, "rgba(255,116,28,0.95)"], [0.82, "rgba(214,64,14,0.42)"], [1, "rgba(160,40,8,0)"]],
    [[0, "rgba(255,246,214,1)"], [0.3, "rgba(255,212,124,1)"], [0.62, "rgba(255,154,48,0.95)"], [0.86, "rgba(255,110,26,0.4)"], [1, "rgba(200,60,10,0)"]],
    [[0, "rgba(255,252,236,1)"], [0.45, "rgba(255,236,170,0.98)"], [0.78, "rgba(255,196,96,0.7)"], [0.93, "rgba(255,150,50,0.25)"], [1, "rgba(255,120,30,0)"]],
  ][kind];
  const shapes = kind === 0 ? [[0.5, 0.56, 0.9, 0.9, 0], [0.36, 0.69, 0.36, 0.5, -0.26], [0.65, 0.67, 0.32, 0.46, 0.24]] : kind === 1 ? [[0.5, 0.57, 0.7, 0.82, 0.02], [0.41, 0.71, 0.26, 0.36, -0.22]] : [[0.5, 0.58, 0.62, 0.8, 0]];
  for (const [cx, cy, sx, sy, rot] of shapes) {
    g.save(); g.translate(w * cx, h * cy); g.rotate(rot); g.scale(w * sx, h * sy);
    const gr = g.createLinearGradient(0, 0.5, 0, -0.5);
    for (const [p, c] of pal) gr.addColorStop(p, c);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 0.5);
    g.bezierCurveTo(-0.5, 0.48, -0.52, 0.12, -0.28, -0.04);
    g.bezierCurveTo(-0.42, -0.2, -0.2, -0.36, 0.04, -0.5);
    g.bezierCurveTo(0.04, -0.34, 0.34, -0.3, 0.31, -0.02);
    g.bezierCurveTo(0.52, 0.14, 0.48, 0.46, 0, 0.5);
    g.closePath(); g.fill(); g.restore();
  }
  const cx = w * 0.5, cy = h * 0.72, r = w * (kind === 2 ? 0.36 : 0.3);
  const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  rg.addColorStop(0, kind === 2 ? "rgba(255,250,225,.85)" : "rgba(255,214,130,.42)");
  rg.addColorStop(1, "rgba(255,150,40,0)");
  g.fillStyle = rg; g.fillRect(0, 0, w, h);
}

// --- циферблат пирометра -----------------------------------------------------
function drawDial(g, w, h, rng) {
  const cx = w / 2, cy = h / 2, R = w / 2;
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#1c1410"; g.beginPath(); g.arc(cx, cy, R - 1, 0, Math.PI * 2); g.fill();
  const face = g.createRadialGradient(cx - 34, cy - 46, 16, cx, cy, R * 0.9);
  face.addColorStop(0, "#f1e5c9"); face.addColorStop(0.55, "#e2d2af"); face.addColorStop(1, "#bda57c");
  g.fillStyle = face; g.beginPath(); g.arc(cx, cy, R * 0.91, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 30; i += 1) {
    const x = cx + (rng() - 0.5) * w * 0.72, y = cy + (rng() - 0.5) * h * 0.72, r = 6 + rng() * 44;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, "rgba(" + (rng() < 0.5 ? "86,64,38" : "255,248,228") + "," + (0.04 + rng() * 0.09) + ")"); rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = "#3a2a1b"; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, R * 0.885, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = "#93713f"; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, R * 0.845, 0, Math.PI * 2); g.stroke();
  const ang = (v) => (-210 + 240 * v / 1000) * DEG;
  const RA = R * 0.77;
  g.lineCap = "butt";
  g.strokeStyle = "#2b1f16"; g.lineWidth = 13; g.beginPath(); g.arc(cx, cy, RA, ang(0), ang(1000)); g.stroke();
  g.strokeStyle = "#8e2a1c"; g.lineWidth = 13; g.beginPath(); g.arc(cx, cy, RA, ang(800), ang(1000)); g.stroke();
  for (let v = 0; v <= 1000; v += 20) {
    const a = ang(v), major = v % 100 === 0, mid = v % 50 === 0;
    const r0 = RA - 8, r1 = RA - (major ? 60 : mid ? 44 : 30);
    g.strokeStyle = v > 800 ? "#7c2417" : "#2b1f16";
    g.lineWidth = major ? 6.5 : mid ? 4 : 2.4;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
  }
  g.textAlign = "center"; g.textBaseline = "middle";
  for (let v = 0; v <= 1000; v += 200) {
    const a = ang(v), rr = R * 0.49;
    g.fillStyle = v >= 800 ? "#7a2416" : "#241910";
    g.font = "700 40px \"Palatino Linotype\", \"Book Antiqua\", Georgia, serif";
    g.fillText(String(v), cx + Math.cos(a) * rr, cy + Math.sin(a) * rr + 2);
  }
  g.fillStyle = "#2c2017";
  g.font = "700 27px \"Palatino Linotype\", \"Book Antiqua\", Georgia, serif";
  if ("letterSpacing" in g) g.letterSpacing = "1px";
  g.fillText("ПИРОМЕТРЪ", cx, cy - 62);
  if ("letterSpacing" in g) g.letterSpacing = "0px";
  g.font = "700 42px \"Palatino Linotype\", Georgia, serif";
  g.fillText("°C", cx, cy + 96);
  g.fillStyle = "#6b5034"; g.font = "600 16px \"Palatino Linotype\", Georgia, serif";
  if ("letterSpacing" in g) g.letterSpacing = "3px";
  g.fillText("МОСКВА · 1896", cx, cy + 158);
  if ("letterSpacing" in g) g.letterSpacing = "0px";
  g.strokeStyle = "rgba(60,42,24,.5)"; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 24, 0, Math.PI * 2); g.stroke();
}

// --- береста, торец полена, блик стекла ---------------------------------------
function drawBark(g, w, h, rng) {
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, "#b9ad96"); gr.addColorStop(0.25, "#d9d0bc"); gr.addColorStop(0.55, "#c3b8a1"); gr.addColorStop(0.8, "#ded5c1"); gr.addColorStop(1, "#b0a38c");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 36; i += 1) {
    const y = rng() * h, hh = 2 + rng() * 8;
    g.fillStyle = "rgba(" + (rng() < 0.5 ? "86,72,56" : "236,228,210") + "," + (0.1 + rng() * 0.25) + ")";
    g.beginPath(); g.ellipse(rng() * w, y, 20 + rng() * 50, hh, 0, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 46; i += 1) {
    const x = rng() * w, y = rng() * h, len = 6 + rng() * 34, th = 1.2 + rng() * 3.2;
    g.fillStyle = "rgba(" + (rng() < 0.7 ? "40,31,25" : "92,72,54") + "," + (0.5 + rng() * 0.45) + ")";
    g.beginPath(); g.ellipse(x, y, len, th, 0, 0, Math.PI * 2); g.fill();
    if (rng() < 0.35) { g.fillStyle = "rgba(235,227,210,.5)"; g.beginPath(); g.ellipse(x + len * 0.3, y - th - 2, len * 0.6, 1.2, 0, 0, Math.PI * 2); g.fill(); }
  }
  for (let i = 0; i < 500; i += 1) { g.fillStyle = "rgba(" + (rng() < 0.5 ? "74,61,48" : "244,237,220") + "," + (0.04 + rng() * 0.12) + ")"; g.fillRect(rng() * w, rng() * h, 1 + rng() * 4, 1 + rng() * 2); }
}
function drawLogEnd(g, w, h, rng) {
  g.fillStyle = "#35281c"; g.fillRect(0, 0, w, h);
  const cx = w * 0.5, cy = h * 0.5, R = w * 0.46;
  const gr = g.createRadialGradient(cx, cy, 2, cx, cy, R);
  gr.addColorStop(0, "#b48e5d"); gr.addColorStop(0.55, "#d6b783"); gr.addColorStop(0.9, "#e2c896"); gr.addColorStop(1, "#8f6d45");
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  for (let r = 8; r < R - 2; r += 5 + rng() * 6) {
    g.strokeStyle = "rgba(88,62,34," + (0.25 + rng() * 0.3) + ")"; g.lineWidth = 0.8 + rng() * 1.8;
    g.beginPath(); g.ellipse(cx + (rng() - 0.5) * 4, cy + (rng() - 0.5) * 4, r * (0.93 + rng() * 0.08), r, 0, 0, Math.PI * 2); g.stroke();
  }
  for (let i = 0; i < 5; i += 1) {
    let a = rng() * Math.PI * 2, r = rng() * R * 0.3;
    g.strokeStyle = "rgba(56,38,22,.55)"; g.lineWidth = 1 + rng() * 1.4; g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    for (let k = 0; k < 5; k += 1) { a += (rng() - 0.5) * 0.35; r += R * (0.08 + rng() * 0.1); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.stroke();
  }
  g.strokeStyle = "rgba(30,20,12,.85)"; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 70; i += 1) { const a = rng() * Math.PI * 2, r = R + 2 + rng() * 9; g.fillStyle = "rgba(30,22,15,.45)"; g.fillRect(cx + Math.cos(a) * r - 2, cy + Math.sin(a) * r - 2, 4, 4); }
}
function drawGlint(g, w, h) {
  g.clearRect(0, 0, w, h);
  g.save(); g.beginPath(); g.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2); g.clip();
  g.translate(w / 2, h / 2); g.rotate(-0.62);
  const bands = [[-78, 44, 0.2], [-22, 16, 0.11], [40, 8, 0.07]];
  for (const [y0, hh, a] of bands) {
    const gr = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.35, "rgba(255,250,238," + a + ")"); gr.addColorStop(0.65, "rgba(255,250,238," + a * 0.8 + ")"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(-w / 2, y0, w, hh);
  }
  g.restore();
}

// ============================================================================
// Станция «Печь для обжига»
// ============================================================================
export function createKilnStation(ctx) {
  const { scene, lib } = ctx;
  const state = ctx.state || (ctx.state = {});
  if (state.kilnOn === undefined) state.kilnOn = false;
  if (typeof state.kilnTemp !== "number") state.kilnTemp = 24;
  if (typeof state.kilnProgress !== "number") state.kilnProgress = 0;
  const M = lib.mats, T = lib.textures;
  const rep = (t, x, y) => lib.texRepeat(t, x, y);
  const rng = lib.rng(1896);

  const group = new THREE.Group(); group.name = "kiln"; scene.add(group);
  function put(geo, mat, x = 0, y = 0, z = 0, cast = false, recv = false, parent = group) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv; parent.add(m); return m;
  }

  // -------- материалы кладки -------------------------------------------------
  const brickFrontMat = new THREE.MeshStandardMaterial({ map: rep(T.brickWarm, 0.48, 0.84), bumpMap: rep(T.bumpBrick, 0.48, 0.84), bumpScale: 0.07, color: 0xfff0dd, roughness: 0.9, metalness: 0 });
  const brickBodyMat = new THREE.MeshStandardMaterial({ map: rep(T.brickWarm, 1.15, 2.2), bumpMap: rep(T.bumpBrick, 1.15, 2.2), bumpScale: 0.07, color: 0xfff0dd, roughness: 0.9, metalness: 0 });
  const brickTrimMat = new THREE.MeshStandardMaterial({ map: rep(T.brickWarm, 1.3, 0.14), bumpMap: rep(T.bumpBrick, 1.3, 0.14), bumpScale: 0.05, color: 0xe6cebb, roughness: 0.9, metalness: 0 });
  const chimneyMat = new THREE.MeshStandardMaterial({ map: rep(T.brickWarm, 0.25, 1.9), bumpMap: rep(T.bumpBrick, 0.25, 1.9), bumpScale: 0.06, color: 0xcfb8a4, roughness: 0.92, metalness: 0 });
  const shoulderMat = new THREE.MeshStandardMaterial({ map: rep(T.brickWarm, 2.0, 0.5), bumpMap: rep(T.bumpBrick, 2.0, 0.5), bumpScale: 0.06, color: 0xc4aa95, roughness: 0.92, metalness: 0 });
  const fireMat = new THREE.MeshStandardMaterial({ map: rep(T.brick, 0.6, 1.0), bumpMap: rep(T.bumpBrick, 0.6, 1.0), bumpScale: 0.05, color: 0x6a5548, roughness: 1, metalness: 0 });
  const stonePlinthMat = new THREE.MeshStandardMaterial({ map: rep(T.stone, 1.4, 1.1), bumpMap: rep(T.bumpPlaster, 1.4, 1.1), bumpScale: 0.04, color: 0xd8d2c5, roughness: 0.86, metalness: 0.02 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({ map: rep(T.stoneDark, 2.0, 0.5), bumpMap: rep(T.bumpPlaster, 2.0, 0.5), bumpScale: 0.035, color: 0xf2ede2, roughness: 0.9, metalness: 0.02 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.48, metalness: 0.78, side: THREE.DoubleSide, envMapIntensity: 1.0 });
  const doubleIron = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.5, metalness: 0.78, side: THREE.DoubleSide, envMapIntensity: 1.0 });

  // -------- текстуры ----------------------------------------------------------
  const wallSootTex = textureOf(1024, 768, (g, w, h) => drawSootWall(g, w, h, rng));
  const frontSootTex = textureOf(512, 512, (g, w, h) => drawSootFront(g, w, h, rng));
  const firebackMap = textureOf(256, 320, (g, w, h) => drawFirebackMap(g, w, h, rng));
  const firebackGlow = textureOf(128, 160, (g, w, h) => drawFirebackGlow(g, w, h, rng));
  const dialTex = textureOf(512, 512, (g, w, h) => drawDial(g, w, h, rng));
  const flameTex = [0, 1, 2].map((k) => textureOf(256, 384, (g, w, h) => drawFlame(g, w, h, rng, k)));
  const barkTex = textureOf(256, 256, (g, w, h) => drawBark(g, w, h, rng));
  barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping;
  const endTex = textureOf(256, 256, (g, w, h) => drawLogEnd(g, w, h, rng));
  const glintTex = textureOf(256, 256, drawGlint);

  // -------- подиум, корпус, карниз, дымоход -----------------------------------
  const plinthLo = put(new THREE.BoxGeometry(2.94, 0.14, 2.34), stonePlinthMat, 4.75, 0.07, -3.25, false, true);
  const plinthHi = put(new THREE.BoxGeometry(2.8, 0.13, 2.2), stonePlinthMat, 4.75, 0.195, -3.25, true, true);
  const rearBody = put(new THREE.BoxGeometry(2.4, 2.64, 1.18), brickBodyMat, 4.75, 1.58, -3.56, true, true);
  const wallShape = new THREE.Shape();
  wallShape.moveTo(0, 0); wallShape.lineTo(2.4, 0); wallShape.lineTo(2.4, 2.64); wallShape.lineTo(0, 2.64); wallShape.closePath();
  wallShape.holes.push(archShape(0.95, 0.99, 0.32, 0, 0.625));
  const frontGeo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.62, bevelEnabled: false, curveSegments: 24 });
  const frontWall = put(frontGeo, [brickFrontMat, fireMat], 3.55, 0.26, -2.97, true, true);
  const corniceA = put(new THREE.BoxGeometry(2.58, 0.10, 1.98), brickTrimMat, 4.75, 2.95, -3.25, true, true);
  const corniceB = put(new THREE.BoxGeometry(2.74, 0.10, 2.14), stoneTrimMat, 4.75, 3.05, -3.25, false, true);
  const shoulder = put(new THREE.CylinderGeometry(0.36, 0.68, 0.58, 4, 1, false, Math.PI / 4), shoulderMat, 5.25, 3.39, -3.4, true, true);
  const shaft = put(new THREE.BoxGeometry(0.5, 1.7, 0.5), chimneyMat, 5.25, 4.47, -3.4, true, true);
  put(new THREE.ConeGeometry(0.46, 0.14, 4, 1, true, Math.PI / 4), capMat, 5.25, 5.52, -3.4, false, false);
  put(new THREE.CylinderGeometry(0.022, 0.03, 0.06, 10), M.ironDark, 5.25, 5.615, -3.4);
  put(new THREE.SphereGeometry(0.038, 12, 8), M.ironDark, 5.25, 5.65, -3.4);

  // -------- клинкерная кладка: углы, архивольты, обрамление, рельеф -----------
  const bricks = [];
  const CLINK = [0xa85a3b, 0x944f35, 0x854631, 0x9c553a, 0x733d2e, 0xb16b46, 0x67392b, 0x8d4b35];
  function brick(x, y, z, sx, sy, sz, rz = 0, ci = -1) {
    bricks.push({ x, y, z, sx, sy, sz, rz, c: CLINK[ci >= 0 ? ci % CLINK.length : Math.floor(rng() * CLINK.length)] });
  }
  for (let r = 0; r < 18; r += 1) {
    const y = 0.30 + (r + 0.5) * (2.56 / 18);
    const wide = r % 2 === 0, h = 2.56 / 18 - 0.017;
    for (const s of [-1, 1]) {
      const cx = s < 0 ? 3.55 : 5.95;
      const W = wide ? 0.24 : 0.15, D = wide ? 0.17 : 0.30;
      brick(cx - s * (W / 2 + 0.008), y + (rng() - 0.5) * 0.008, -2.32 + (rng() - 0.5) * 0.007, W - 0.014, h, 0.095, (rng() - 0.5) * 0.035);
      brick(cx + s * 0.04, y + (rng() - 0.5) * 0.008, -2.35 - D / 2 + 0.008, 0.085, h, D - 0.014, 0);
    }
  }
  const N1 = 9;
  for (let i = 0; i < N1; i += 1) {
    const a = Math.PI * (0.03 + 0.94 * (i + 0.5) / N1);
    brick(ARCH_C.x + Math.cos(a) * 0.60, ARCH_C.y + Math.sin(a) * 0.60, -2.32, 0.218, 0.164 + (rng() - 0.5) * 0.012, 0.09, a + (rng() - 0.5) * 0.03);
  }
  const N2 = 11;
  for (let i = 0; i < N2; i += 1) {
    const a = Math.PI * (0.055 + 0.89 * (i + 0.5) / N2);
    brick(ARCH_C.x + Math.cos(a) * 0.795, ARCH_C.y + Math.sin(a) * 0.795, -2.332, 0.15, 0.15 + (rng() - 0.5) * 0.012, 0.068, a + (rng() - 0.5) * 0.04, 2 + Math.floor(rng() * 5));
  }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k += 1) {
    brick(ARCH_C.x + s * 0.58 + (rng() - 0.5) * 0.008, 0.385 + k * 0.165, -2.32, 0.20, 0.148, 0.09, (rng() - 0.5) * 0.025);
  }
  const relief = [
    [3.90, 2.63, 0.24, 0.10, 0.03], [3.86, 2.30, 0.18, 0.10, -0.04], [3.92, 1.94, 0.20, 0.10, 0.02], [3.74, 1.55, 0.16, 0.09, -0.03],
    [5.33, 2.67, 0.26, 0.09, 0.02], [5.57, 2.62, 0.19, 0.10, -0.035], [5.56, 0.49, 0.20, 0.09, 0.04],
  ];
  for (const [x, y, sx, sy, rz] of relief) brick(x, y, -2.318, sx, sy, 0.082, rz);
  brick(3.525, 2.3, -3.0, 0.08, 0.2, 0.24, 0.02);
  brick(3.525, 1.35, -3.15, 0.08, 0.2, 0.22, -0.025);
  brick(3.525, 0.75, -2.98, 0.08, 0.17, 0.2, 0.02);
  const clinkerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.01, bumpMap: rep(T.bumpPlaster, 2, 2), bumpScale: 0.035 });
  const brickInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), clinkerMat, bricks.length);
  const dummy = new THREE.Object3D(); const cTmp = new THREE.Color();
  bricks.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(0, 0, b.rz); dummy.scale.set(b.sx, b.sy, b.sz); dummy.updateMatrix();
    brickInst.setMatrixAt(i, dummy.matrix); brickInst.setColorAt(i, cTmp.setHex(b.c));
  });
  brickInst.instanceMatrix.needsUpdate = true; if (brickInst.instanceColor) brickInst.instanceColor.needsUpdate = true;
  brickInst.receiveShadow = true; group.add(brickInst);
  put(new THREE.BoxGeometry(0.17, 0.24, 0.13), stonePlinthMat, 4.65, 2.03, -2.30);
  put(new THREE.BoxGeometry(0.23, 0.13, 0.10), stonePlinthMat, 4.06, 1.21, -2.32);
  put(new THREE.BoxGeometry(0.23, 0.13, 0.10), stonePlinthMat, 5.24, 1.21, -2.32);

  // -------- железное обрамление арки -------------------------------------------
  const hoopMat = new THREE.MeshStandardMaterial({ color: 0x37322d, roughness: 0.42, metalness: 0.82, envMapIntensity: 1.25 });
  const frameShape = archShape(1.12, 1.25, 0.52, 0, 4.09);
  frameShape.holes.push(archShape(1.12, 1.25, 0.58, 0.085, 4.09));
  const archFrame = put(new THREE.ExtrudeGeometry(frameShape, { depth: 0.065, bevelEnabled: false, curveSegments: 24 }), hoopMat, 0, 0, -2.35);

  // -------- кованые обручи, бандажи и заклёпки --------------------------------
  const bars = [];
  function bar(x, y, z, sx, sy, sz) { bars.push({ x, y, z, sx, sy, sz }); }
  for (const y of [0.40, 2.52]) {
    bar(4.75, y, -2.333, 2.44, 0.07, 0.034);
    bar(4.75, y, -4.167, 2.44, 0.07, 0.034);
    bar(3.534, y, -3.25, 0.034, 0.07, 1.86);
    bar(5.966, y, -3.25, 0.034, 0.07, 1.86);
  }
  bar(3.515, 1.56, -2.62, 0.026, 2.5, 0.055); bar(3.515, 1.56, -3.62, 0.026, 2.5, 0.055);
  bar(5.985, 1.56, -2.7, 0.026, 2.5, 0.055); bar(5.985, 1.56, -3.72, 0.026, 2.5, 0.055);
  for (const y of [3.84, 4.30, 4.76, 5.22]) {
    bar(5.25, y, -3.134, 0.56, 0.062, 0.026); bar(5.25, y, -3.666, 0.56, 0.062, 0.026);
    bar(4.988, y, -3.4, 0.026, 0.062, 0.56); bar(5.512, y, -3.4, 0.026, 0.062, 0.56);
  }
  bar(5.25, 3.67, -3.4, 0.60, 0.075, 0.60); bar(5.25, 5.325, -3.4, 0.62, 0.085, 0.62);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bar(5.25 + sx * 0.17, 5.36, -3.4 + sz * 0.17, 0.03, 0.14, 0.03);
  bar(5.25, 4.04, -3.131, 0.30, 0.22, 0.028); bar(5.45, 4.04, -3.12, 0.16, 0.028, 0.028);
  const barsInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), hoopMat, bars.length);
  bars.forEach((b, i) => { dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(b.sx, b.sy, b.sz); dummy.updateMatrix(); barsInst.setMatrixAt(i, dummy.matrix); });
  barsInst.instanceMatrix.needsUpdate = true; group.add(barsInst);
  put(new THREE.SphereGeometry(0.03, 10, 8), M.brassDark, 5.545, 4.04, -3.1);

  const rivets = [];
  function rivet(x, y, z, r = 0.015) { rivets.push([x, y, z, r]); }
  for (const x of [3.72, 4.12, 4.65, 5.1, 5.55, 5.86]) rivet(x, 2.52, -2.313, 0.016);
  for (const x of [3.68, 4.05, 4.45, 4.85, 5.25, 5.65, 5.88]) rivet(x, 0.40, -2.313, 0.016);
  for (const s of [-1, 1]) for (const y of [0.40, 2.52]) for (const z of [-2.72, -3.25, -3.78, -4.05]) rivet(s < 0 ? 3.513 : 5.987, y, z, 0.015);
  for (const [x, z] of [[3.497, -2.62], [3.497, -3.62], [6.003, -2.7], [6.003, -3.72]]) for (const y of [0.72, 1.3, 1.88, 2.52]) rivet(x, y, z, 0.015);
  for (const y of [3.84, 4.30, 4.76, 5.22]) for (const x of [5.06, 5.44]) rivet(x, y, -3.118, 0.014);
  for (const x of [5.08, 5.42]) rivet(x, 5.325, -3.081, 0.016);
  for (const x of [5.06, 5.44]) rivet(x, 3.67, -3.092, 0.014);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) rivet(5.25 + sx * 0.115, 4.04 + sy * 0.078, -3.108, 0.012);
  for (let k = 0; k < 8; k += 1) { const a = (20 + k * 20) * DEG; rivet(4.65 + Math.cos(a) * 0.55, 1.25 + Math.sin(a) * 0.55, -2.278, 0.012); }
  for (const x of [4.13, 5.17]) for (const y of [0.68, 0.86, 1.04]) rivet(x, y, -2.278, 0.012);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) rivet(4.65 + sx * 0.432, 2.29 + sy * 0.108, -2.317, 0.011);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) rivet(5.48 + sx * 0.235, 0.93 + sy * 0.108, -2.322, 0.009);
  const rivetInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0x4a443d, roughness: 0.4, metalness: 0.85, envMapIntensity: 1.1 }), rivets.length);
  rivets.forEach(([x, y, z, r], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(r, r, r); dummy.updateMatrix(); rivetInst.setMatrixAt(i, dummy.matrix); });
  rivetInst.instanceMatrix.needsUpdate = true; group.add(rivetInst);

  // -------- топка: огнеупорная стенка, под, угли, обжигаемые сосуды ------------
  const fireBackMat = new THREE.MeshStandardMaterial({ map: firebackMap, emissiveMap: firebackGlow, emissive: 0xff5a1e, emissiveIntensity: 0, color: 0xffffff, roughness: 0.95, metalness: 0 });
  put(new THREE.PlaneGeometry(0.98, 1.2), fireBackMat, 4.65, 1.16, -2.94);
  const ashBedMat = new THREE.MeshStandardMaterial({ map: rep(T.stone, 2.2, 1.0), bumpMap: rep(T.bumpPlaster, 2, 1), bumpScale: 0.05, color: 0x4d463e, roughness: 1, metalness: 0 });
  put(new THREE.BoxGeometry(0.94, 0.06, 0.6), ashBedMat, 4.65, 0.60, -2.65);
  const coalGeo = new THREE.DodecahedronGeometry(1, 0);
  const coalA = new THREE.MeshStandardMaterial({ color: 0x181210, roughness: 0.92, metalness: 0.05, emissive: 0xff4a12, emissiveIntensity: 0.2 });
  const coalB = new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.9, metalness: 0.05, emissive: 0xff8228, emissiveIntensity: 0.18 });
  const coalInstA = new THREE.InstancedMesh(coalGeo, coalA, 8); const coalInstB = new THREE.InstancedMesh(coalGeo, coalB, 8);
  for (let i = 0; i < 16; i += 1) {
    const sx = 0.045 + rng() * 0.045, sy = 0.032 + rng() * 0.03, sz = 0.045 + rng() * 0.045;
    dummy.position.set(4.22 + rng() * 0.86, 0.655 + rng() * 0.03, -2.92 + rng() * 0.48);
    dummy.rotation.set(0, rng() * 6.28, (rng() - 0.5) * 0.6); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    (i < 8 ? coalInstA : coalInstB).setMatrixAt(i < 8 ? i : i - 8, dummy.matrix);
  }
  coalInstA.instanceMatrix.needsUpdate = true; coalInstB.instanceMatrix.needsUpdate = true; group.add(coalInstA, coalInstB);
  const hotClayA = new THREE.MeshStandardMaterial({ color: 0x6a4a3a, roughness: 0.86, metalness: 0, emissive: 0xff5218, emissiveIntensity: 0, bumpMap: T.bumpPlaster, bumpScale: 0.03 });
  const hotClayB = new THREE.MeshStandardMaterial({ color: 0x5d4032, roughness: 0.88, metalness: 0, emissive: 0xff5f1e, emissiveIntensity: 0, bumpMap: T.bumpPlaster, bumpScale: 0.03 });
  const VP = [
    [[0, 0], [0.5, 0.02], [0.72, 0.1], [0.95, 0.3], [1, 0.5], [0.82, 0.7], [0.55, 0.82], [0.45, 0.92], [0.52, 1], [0.46, 0.985], [0.38, 0.94], [0.3, 0.9], [0.18, 0.86], [0, 0.84]],
    [[0, 0], [0.6, 0.02], [0.88, 0.12], [1, 0.35], [0.97, 0.58], [0.78, 0.78], [0.62, 0.9], [0.62, 1], [0.56, 0.98], [0.5, 0.9], [0.4, 0.8], [0.2, 0.74], [0, 0.72]],
    [[0, 0], [0.5, 0.03], [0.8, 0.1], [0.9, 0.2], [0.7, 0.34], [0.4, 0.42], [0.3, 0.6], [0.32, 0.82], [0.42, 1], [0.35, 0.98], [0.3, 0.92], [0.28, 0.82], [0, 0.8]],
    [[0, 0], [0.55, 0.04], [0.85, 0.15], [1, 0.38], [0.95, 0.55], [0.7, 0.64], [0.72, 0.72], [0.9, 0.74], [0.82, 0.72], [0.66, 0.64], [0.42, 0.45], [0.22, 0.25], [0, 0.16]],
  ];
  const vesselDefs = [[0, 4.36, -2.74, 0.105, 0.43, hotClayA], [1, 4.67, -2.79, 0.13, 0.29, hotClayB], [2, 4.95, -2.73, 0.08, 0.4, hotClayA], [3, 4.6, -2.55, 0.115, 0.21, hotClayB]];
  for (const [pi, x, z, rr, hh, mat] of vesselDefs) {
    const pts = VP[pi].map(([r0, t0]) => new THREE.Vector2(Math.max(0.001, r0 * rr), t0 * hh));
    const vm = put(new THREE.LatheGeometry(pts, 20), mat, x, 0.632, z); vm.rotation.y = rng() * 6.28;
  }

  // -------- пламя, ореолы ------------------------------------------------------
  const flameMats = [0, 1, 2].map((k) => new THREE.MeshBasicMaterial({ map: flameTex[k], color: [0xb85424, 0xa85c2c, 0x8a6a48][k], transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const flameDefs = [
    [0, 4.64, 1.11, -2.89, 0.74, 1.02, 0.0], [0, 4.40, 0.97, -2.80, 0.40, 0.68, 1.3], [0, 4.90, 0.96, -2.78, 0.40, 0.66, 2.4],
    [1, 4.65, 1.00, -2.665, 0.52, 0.84, 0.7], [1, 4.43, 0.91, -2.60, 0.28, 0.46, 2.0], [1, 4.88, 0.89, -2.585, 0.26, 0.44, 3.1],
    [2, 4.66, 0.93, -2.575, 0.32, 0.6, 1.1], [2, 4.86, 0.86, -2.50, 0.19, 0.32, 2.7], [0, 4.64, 0.81, -2.46, 0.34, 0.36, 4.0],
  ];
  const flames = [], flameGeo = new THREE.PlaneGeometry(1, 1);
  for (const [k, x, y, z, w, h, ph] of flameDefs) {
    const fm = new THREE.Mesh(flameGeo, flameMats[k]); fm.position.set(x, y, z); fm.scale.set(w, h, 1); fm.renderOrder = 6; fm.userData = { k, x, y, z, w, h, ph }; group.add(fm); flames.push(fm);
  }
  const halo = lib.glowSprite(0xff6a22, 2.5, 0); halo.position.set(4.64, 1.12, -2.02); group.add(halo);
  const innerHalo = lib.glowSprite(0xff8a3d, 1.5, 0); innerHalo.position.set(4.65, 0.95, -2.7); innerHalo.renderOrder = 5; group.add(innerHalo);

  // -------- чугунная дверца ----------------------------------------------------
  const doorPivot = new THREE.Group(); doorPivot.userData.dyn = true; doorPivot.position.set(PIVOT.x, 0, PIVOT.z); group.add(doorPivot);
  const doorShape = archShape(1.07, 1.245, 0.555, 0);
  doorShape.holes.push(archShape(1.07, 1.245, 0.60, 0.045));
  const doorRing = put(new THREE.ExtrudeGeometry(doorShape, { depth: 0.05, bevelEnabled: false, curveSegments: 24 }), M.ironDark, 0, 0, 0, true, false, doorPivot);
  put(new THREE.ExtrudeGeometry(archShape(1.07, 1.245, 0.60, 0.052), { depth: 0.03, bevelEnabled: false, curveSegments: 20 }), M.iron, 0, 0, 0.008, false, true, doorPivot);
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x4e3a2e, roughness: 0.55, metalness: 0.62, envMapIntensity: 1.0 });
  put(new THREE.BoxGeometry(0.88, 0.06, 0.026), strapMat, 0.535, 1.02, 0.052, false, false, doorPivot);
  put(new THREE.BoxGeometry(0.058, 0.42, 0.026), strapMat, 0.535, 0.85, 0.052, false, false, doorPivot);
  put(new THREE.BoxGeometry(0.84, 0.11, 0.016), M.ironRust, 0.535, 0.71, 0.05, false, false, doorPivot);
  put(new THREE.BoxGeometry(0.18, 0.26, 0.014), M.ironDark, 0.32, 1.36, 0.046, false, false, doorPivot);
  put(new THREE.BoxGeometry(0.18, 0.26, 0.014), M.ironDark, 0.75, 1.36, 0.046, false, false, doorPivot);
  const ppPlate = put(new THREE.CylinderGeometry(0.078, 0.084, 0.02, 24), M.brassDark, 0.535, 1.16, 0.068, false, false, doorPivot); ppPlate.rotation.x = Math.PI / 2;
  put(new THREE.TorusGeometry(0.058, 0.011, 8, 28), M.brass, 0.535, 1.16, 0.084, false, false, doorPivot);
  const peepMat = new THREE.MeshBasicMaterial({ color: 0x1a0d06, toneMapped: false });
  put(new THREE.CircleGeometry(0.046, 24), peepMat, 0.535, 1.16, 0.085, false, false, doorPivot);
  const peepGlow = lib.glowSprite(0xff8a3d, 0.6, 0); peepGlow.position.set(0.535, 1.16, 0.16); doorPivot.add(peepGlow);
  for (const y of [0.76, 0.96]) put(new THREE.BoxGeometry(0.05, 0.045, 0.055), M.brassDark, 0.93, y, 0.068, false, false, doorPivot);
  const hCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.93, 0.775, 0.085), new THREE.Vector3(0.93, 0.79, 0.15), new THREE.Vector3(0.93, 0.86, 0.175), new THREE.Vector3(0.93, 0.94, 0.15), new THREE.Vector3(0.93, 0.955, 0.085)]);
  put(new THREE.TubeGeometry(hCurve, 18, 0.014, 7, false), M.brassDark, 0, 0, 0, false, false, doorPivot);
  put(new THREE.BoxGeometry(0.13, 0.04, 0.024), strapMat, 0.965, 1.27, 0.06, false, false, doorPivot);
  const latchKnob = put(new THREE.CylinderGeometry(0.024, 0.024, 0.028, 14), M.brassDark, 1.0, 1.27, 0.085, false, false, doorPivot); latchKnob.rotation.x = Math.PI / 2;
  for (const y of [0.80, 1.24, 1.62]) {
    put(new THREE.CylinderGeometry(0.028, 0.028, 0.12, 12), hoopMat, 0.012, y, 0.024, false, false, doorPivot);
    put(new THREE.BoxGeometry(0.22, 0.062, 0.028), strapMat, 0.118, y, 0.06, false, false, doorPivot);
  }
  put(new THREE.CylinderGeometry(0.014, 0.014, 1.12, 8), hoopMat, PIVOT.x, 1.2, -2.245);
  put(new THREE.SphereGeometry(0.027, 10, 8), hoopMat, PIVOT.x, 0.645, -2.245);
  put(new THREE.SphereGeometry(0.027, 10, 8), hoopMat, PIVOT.x, 1.755, -2.245);
  put(new THREE.BoxGeometry(0.86, 0.06, 0.012), strapMat, 0.535, 0.78, -0.006, false, false, doorPivot);
  put(new THREE.BoxGeometry(0.86, 0.06, 0.012), strapMat, 0.535, 1.34, -0.006, false, false, doorPivot);
  put(new THREE.BoxGeometry(0.06, 0.92, 0.012), strapMat, 0.535, 1.06, -0.006, false, false, doorPivot);
  const dRivets = [];
  const dr = (x, y, z, r = 0.0105) => dRivets.push([x, y, z, r]);
  for (let k = 0; k < 11; k += 1) { const a = (15 + k * 15) * DEG; dr(0.535 + Math.cos(a) * 0.493, 1.245 + Math.sin(a) * 0.493, 0.054, 0.011); }
  for (const y of [0.70, 0.86, 1.02, 1.18]) { dr(0.026, y, 0.054); dr(1.044, y, 0.054); }
  for (const x of [0.22, 0.40, 0.64, 0.84]) { dr(x, 0.578, 0.054); dr(x, 1.02, 0.068); }
  for (const y of [0.74, 0.88, 0.98]) dr(0.535, y, 0.068);
  for (const y of [0.80, 1.24, 1.62]) { dr(0.06, y, 0.076); dr(0.16, y, 0.076); }
  for (const [x, y] of [[0.24, 1.26], [0.40, 1.26], [0.24, 1.46], [0.40, 1.46], [0.67, 1.26], [0.83, 1.26], [0.67, 1.46], [0.83, 1.46]]) dr(x, y, 0.056, 0.0085);
  const doorRivetMat = new THREE.MeshStandardMaterial({ color: 0x453f39, roughness: 0.42, metalness: 0.85, envMapIntensity: 1.1 });
  const drInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), doorRivetMat, dRivets.length);
  dRivets.forEach(([x, y, z, r], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(r, r, r); dummy.updateMatrix(); drInst.setMatrixAt(i, dummy.matrix); });
  drInst.instanceMatrix.needsUpdate = true; doorPivot.add(drInst);

  // -------- пирометр ----------------------------------------------------------
  put(new THREE.BoxGeometry(0.10, 0.44, 0.07), M.ironDark, PYR.x, PYR.y, -2.315);
  const pyCup = put(new THREE.CylinderGeometry(0.198, 0.212, 0.10, 32), M.ironDark, PYR.x, PYR.y, -2.25); pyCup.rotation.x = Math.PI / 2;
  const dialMat = new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.42, metalness: 0.04, emissive: 0xffffff, emissiveMap: dialTex, emissiveIntensity: 0.24 });
  put(new THREE.CircleGeometry(0.18, 48), dialMat, PYR.x, PYR.y, -2.195);
  put(new THREE.TorusGeometry(0.192, 0.021, 12, 48), M.brass, PYR.x, PYR.y, -2.184);
  put(new THREE.TorusGeometry(0.174, 0.006, 6, 40), M.ironDark, PYR.x, PYR.y, -2.19);
  const needleShape = new THREE.Shape();
  needleShape.moveTo(-0.008, -0.05); needleShape.lineTo(-0.014, 0.02); needleShape.lineTo(-0.003, 0.143); needleShape.lineTo(0.003, 0.143); needleShape.lineTo(0.014, 0.02); needleShape.lineTo(0.008, -0.05); needleShape.closePath();
  const needle = new THREE.Mesh(new THREE.ShapeGeometry(needleShape), new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.45, metalness: 0.55 }));
  needle.userData.dyn = true; needle.position.set(PYR.x, PYR.y, -2.185); group.add(needle);
  const hub = put(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 16), M.brass, PYR.x, PYR.y, -2.176); hub.rotation.x = Math.PI / 2;
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
  const glass = put(new THREE.CircleGeometry(0.178, 40), glassMat, PYR.x, PYR.y, -2.172); glass.renderOrder = 3;
  const glint = put(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: glintTex, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), PYR.x, PYR.y, -2.168); glint.renderOrder = 4;
  const pipeCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(5.5, 1.3, -2.255), new THREE.Vector3(5.5, 1.2, -2.3), new THREE.Vector3(5.45, 1.1, -2.335), new THREE.Vector3(5.3, 1.06, -2.34)]);
  put(new THREE.TubeGeometry(pipeCurve, 16, 0.013, 7, false), M.brassDark, 0, 0, 0);
  put(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 12), M.brassDark, 5.5, 1.295, -2.25);

  // -------- таблички ----------------------------------------------------------
  const plaque = lib.makeSign(["ГОРНЪ № 1"], { width: 640, height: 170, textureWidth: 768, textureHeight: 204, bg: "#ab8b52", fg: "#1a130c", border: "#5b4527", fontSize: 82, weight: 700, letterSpacing: 5, sub: "ОБЖИГЪ · МОСКВА · 1896", subSize: 32, subColor: "#3a2a17", padding: 22, roughness: 0.5, metalness: 0.45 });
  put(new THREE.BoxGeometry(0.92, 0.27, 0.03), M.brassDark, 4.65, 2.29, -2.337);
  put(new THREE.PlaneGeometry(0.86, 0.86 / plaque.aspect), plaque.material, 4.65, 2.29, -2.32);
  const warn = lib.makeSign(["ОСТОРОЖНО", "— ЖАРЪ! —"], { width: 512, height: 224, textureWidth: 640, textureHeight: 280, bg: "#e3d4b1", fg: "#651c12", border: "#7a2217", fontSize: 66, lineHeight: 1.0, weight: 700, letterSpacing: 1.5, padding: 26, roughness: 0.55, metalness: 0.12 });
  put(new THREE.BoxGeometry(0.50, 0.245, 0.022), M.ironDark, 5.48, 0.93, -2.339);
  put(new THREE.PlaneGeometry(0.46, 0.46 / warn.aspect), warn.material, 5.48, 0.93, -2.326);

  // -------- копоть на стене и вокруг арки --------------------------------------
  put(new THREE.PlaneGeometry(4.3, 5.4), new THREE.MeshBasicMaterial({ map: wallSootTex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), 4.65, 2.84, -4.575);
  put(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: frontSootTex, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide }), 4.65, 1.78, -2.343);
  put(new THREE.PlaneGeometry(0.5, 0.64), new THREE.MeshBasicMaterial({ map: T.soot, transparent: true, opacity: 0.82, depthWrite: false, color: 0xffffff }), 5.25, 4.97, -3.143);

  // -------- берёзовые дрова ----------------------------------------------------
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.92, metalness: 0, color: 0xffffff });
  const endMat = new THREE.MeshStandardMaterial({ map: endTex, roughness: 0.82, metalness: 0, color: 0xffffff });
  const logGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
  const QA = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const YAXIS = new THREE.Vector3(0, 1, 0);
  function addLog(x, y, z, r, len, spin, tilt = 0) {
    const m = new THREE.Mesh(logGeo, [barkMat, endMat, endMat]);
    m.position.set(x, y, z);
    m.quaternion.copy(QA).multiply(new THREE.Quaternion().setFromAxisAngle(YAXIS, spin));
    if (tilt) m.rotateX(tilt);
    m.scale.set(r, len, r); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  }
  const logRows = [[[2.79, 0.068], [2.935, 0.072], [3.085, 0.066], [3.222, 0.07]], [[2.865, 0.062], [3.01, 0.064], [3.155, 0.06]], [[2.94, 0.058], [3.08, 0.056]], [[3.005, 0.055]]];
  const rowBase = [0.012, 0.128, 0.245, 0.352];
  logRows.forEach((row, ri) => { for (const [x, r] of row) addLog(x, rowBase[ri] + r, -3.97 + (rng() - 0.5) * 0.05, r, 0.58 + rng() * 0.06, rng() * 6.28, (rng() - 0.5) * 0.04); });
  for (const [x, z, ry, s] of [[3.14, -3.58, 0.4, 0.09], [2.86, -3.58, -0.5, 0.07], [3.02, -3.61, 1.1, 0.06]]) { const ch = put(new THREE.BoxGeometry(s, 0.014, s * 0.55), M.woodMid, x, 0.008, z, false, true); ch.rotation.y = ry; }

  // -------- ведро с углём, кочерга, щипцы, зола ---------------------------------
  const bk = new THREE.Group(); bk.position.set(6.3, 0, -1.86); group.add(bk);
  const bkBody = put(new THREE.CylinderGeometry(0.19, 0.145, 0.3, 24, 1, true), doubleIron, 0, 0.16, 0, false, false, bk);
  put(new THREE.CylinderGeometry(0.146, 0.146, 0.018, 24), M.ironDark, 0, 0.012, 0, false, false, bk);
  for (const [y, rr] of [[0.06, 0.152], [0.27, 0.184]]) { const tb = put(new THREE.TorusGeometry(rr, 0.011, 6, 28), M.iron, 0, y, 0, false, false, bk); tb.rotation.x = Math.PI / 2; }
  const bkHandle = put(new THREE.TorusGeometry(0.185, 0.011, 6, 24, Math.PI), M.iron, 0, 0.3, 0, false, false, bk); bkHandle.rotation.y = 0.5; bkHandle.rotation.z = 0.08;
  const coldCoalMat = new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.92, metalness: 0.06, emissive: 0x2a0e05, emissiveIntensity: 0.25 });
  for (let i = 0; i < 9; i += 1) { const a = rng() * 6.28, rr = rng() * 0.12; const c = put(coalGeo, coldCoalMat, Math.cos(a) * rr, 0.255 + rng() * 0.05, Math.sin(a) * rr, false, false, bk); c.scale.set(0.045 + rng() * 0.025, 0.035 + rng() * 0.02, 0.045 + rng() * 0.025); c.rotation.set(rng(), rng() * 6.28, rng()); }
  for (const [x, z, s] of [[6.08, -1.72, 0.045], [6.3, -1.66, 0.038], [6.16, -1.66, 0.03]]) { const c = put(coalGeo, coldCoalMat, x, s * 0.7, z); c.scale.set(s, s * 0.72, s); c.rotation.set(rng(), rng() * 6.28, rng()); }
  function rod(ax, ay, az, bx, by, bz, r, mat) {
    const dv = new THREE.Vector3(bx - ax, by - ay, bz - az), len = dv.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); m.quaternion.setFromUnitVectors(YAXIS, dv.normalize()); group.add(m); return m;
  }
  rod(5.965, 0.02, -1.7, 5.965, 0.94, -2.325, 0.013, hoopMat);
  put(new THREE.TorusGeometry(0.042, 0.011, 6, 18), hoopMat, 5.965, 0.985, -2.335);
  rod(6.17, 0.03, -1.78, 5.96, 0.73, -2.32, 0.011, hoopMat); rod(6.0, 0.03, -1.74, 6.1, 0.74, -2.33, 0.011, hoopMat);
  put(new THREE.SphereGeometry(0.024, 10, 8), M.iron, 6.06, 0.39, -2.04);
  const ashPileMat = new THREE.MeshStandardMaterial({ map: rep(T.stone, 0.8, 0.6), color: 0x8b8479, roughness: 1, metalness: 0, bumpMap: T.bumpPlaster, bumpScale: 0.06 });
  const ash1 = put(new THREE.IcosahedronGeometry(0.17, 1), ashPileMat, 3.66, 0.022, -1.97, false, true); ash1.scale.set(1.1, 0.22, 0.82);
  const ash2 = put(new THREE.IcosahedronGeometry(0.06, 1), ashPileMat, 3.85, 0.014, -1.89, false, true); ash2.scale.set(1, 0.42, 0.8);
  const ash3 = put(new THREE.IcosahedronGeometry(0.045, 1), ashPileMat, 3.47, 0.012, -1.86, false, true); ash3.scale.set(1, 0.42, 1);

  // -------- свет топки и искры ------------------------------------------------
  const frontLight = new THREE.PointLight(0xff6b24, 0, 9.5, 2); frontLight.position.set(4.64, 1.14, -1.94); group.add(frontLight);
  const innerLight = new THREE.PointLight(0xff8a3d, 0, 5, 2); innerLight.position.set(4.65, 1.0, -2.62); group.add(innerLight);
  const cWarm = new THREE.Color(0xff6b24), cHot = new THREE.Color(0xff8a3d);
  const NSP = 22;
  const spPos = new Float32Array(NSP * 3), spCol = new Float32Array(NSP * 3);
  const spData = [];
  function resetSpark(s, prewarm) {
    s.x = 4.42 + rng() * 0.46; s.y = 0.76 + rng() * 0.3; s.z = -2.78 + rng() * 0.34;
    s.vx = (rng() - 0.5) * 0.22; s.vy = 0.34 + rng() * 0.55; s.vz = (rng() - 0.1) * 0.3;
    s.max = 0.7 + rng() * 0.95; s.life = prewarm ? rng() * s.max : 0; s.ph = rng() * 6.28;
  }
  for (let i = 0; i < NSP; i += 1) { const s = {}; resetSpark(s, true); spData.push(s); }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute("color", new THREE.BufferAttribute(spCol, 3));
  const spMat = new THREE.PointsMaterial({ size: 0.075, map: T.radialGlow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false });
  const sparks = new THREE.Points(spGeo, spMat); sparks.frustumCulled = false; sparks.renderOrder = 7; group.add(sparks);

  // -------- состояние, действия, регистрация ----------------------------------
  let doorOpen = 0, burn = 0, announced = false, tAcc = 0;
  function ignite() {
    state.kilnOn = true;
    // Продолжаем с текущего жара: кривая нагрева обращается, чтобы стрелка пирометра не прыгала.
    state.kilnProgress = clamp(1 - Math.cbrt(1 - clamp((state.kilnTemp - 24) / 956, 0, 1)), 0, 0.98);
    announced = false;
    ctx.log("Горн разожжён. Пламя лижет кирпичный свод, пирометр оживает.");
    ctx.refresh();
  }
  function extinguish() { state.kilnOn = false; ctx.log("Горн погашен. Кирпич медленно остывает, потрескивая."); ctx.refresh(); }
  function getAction() {
    if (state.kilnOn) return { label: "Погасить горн", hint: "Пробел", run: extinguish };
    if (state.kilnTemp > 180) return { label: "Печь остывает…", hint: "", disabled: true, run: () => {} };
    return { label: "Разжечь горн", hint: "Пробел", run: ignite };
  }
  function getStatus() {
    const t = Math.round(state.kilnTemp);
    if (state.kilnOn && state.kilnProgress < 1) return { label: "Обжиг идёт · " + t + " °C", tone: "hot", progress: state.kilnProgress };
    if (state.kilnOn) return { label: "Обжиг завершён · 980 °C", tone: "hot", progress: 1 };
    if (state.kilnTemp > 80) return { label: "Остывает · " + t + " °C", tone: "idle", progress: state.kilnProgress };
    return { label: "Горн холодный · 24 °C", tone: "idle", progress: null };
  }
  function getMeta() { return [["Топливо", "берёза и уголь"], ["Загрузка", "18 изделий"], ["Пирометр", "до 1000 °C"]]; }
  ctx.register({
    id: "kiln", index: "02", eyebrow: "ОГОНЬ", title: "Печь для обжига",
    lead: "Здесь глина проходит через огонь и становится камнем.",
    body: "Кирпичный горн сложен на известковом растворе и стянут коваными обручами. Мастер ведёт жар до 980 °C и смотрит на стрелку пирометра: недожжённая глазурь тускнеет, пережжённая — трескается. Разожгите горн и проследите, как дверца открывается, а пирометр оживает.",
    icon: "kiln", accent: "#ef8246", view: "kiln", anchor: new THREE.Vector3(4.55, 2.95, -2.35), group,
    hit: [group],
    getStatus, getMeta, getAction,
  });

  function update(dt, elapsed) {
    const d = clamp(typeof dt === "number" ? dt : 0.016, 0, 0.05);
    tAcc += d; const t = typeof elapsed === "number" ? elapsed : tAcc;
    // 1. обжиг и остывание
    if (state.kilnOn) {
      if (state.kilnProgress < 1) {
        state.kilnProgress = Math.min(1, state.kilnProgress + d / 14);
        if (state.kilnProgress >= 1) {
          state.kilnProgress = 1; state.kilnTemp = 980;
          if (!announced) { announced = true; ctx.log("Обжиг завершён: пирометр показывает 980 °C. Пора гасить горн."); ctx.refresh(); }
        } else state.kilnTemp = 24 + 956 * (1 - Math.pow(1 - state.kilnProgress, 3));
      } else {
        state.kilnTemp = 980 + Math.sin(t * 1.9) * 4.5;
        if (!announced) { announced = true; ctx.log("Обжиг завершён: пирометр показывает 980 °C. Пора гасить горн."); ctx.refresh(); }
      }
    } else if (state.kilnTemp > 24) {
      state.kilnTemp = Math.max(24, state.kilnTemp - d * 105);
      state.kilnProgress = Math.max(0, state.kilnProgress - d / 9.4);
      if (state.kilnTemp < 30) state.kilnProgress = 0;
      if (state.kilnTemp <= 24) { state.kilnTemp = 24; state.kilnProgress = 0; }
      if (state.kilnProgress < 0.5) announced = false;
    } else { state.kilnProgress = 0; announced = false; }
    const heat = clamp((state.kilnTemp - 24) / 956, 0, 1);
    // 2. дверца и пламя
    if (state.kilnOn) doorOpen = Math.min(1, doorOpen + d / 1.2); else doorOpen = Math.max(0, doorOpen - d / 1.8);
    const de = smooth(doorOpen);
    doorPivot.rotation.y = -110 * DEG * de;
    burn = clamp(burn + clamp((state.kilnOn ? 1 : 0) - burn, -d / 0.55, d / 0.35), 0, 1);
    const flick = 0.86 + 0.08 * Math.sin(t * 10.7) + 0.06 * Math.sin(t * 23.3 + 1.3);
    const flamePower = burn * smooth(clamp((heat - 0.015) / 0.5, 0, 1));
    for (const fm of flames) {
      const u = fm.userData, n1 = Math.sin(t * (7.3 + u.k * 1.7) + u.ph), n2 = Math.sin(t * (12.1 + u.k) + u.ph * 2.3);
      fm.scale.set(u.w * (0.93 + 0.09 * n2), u.h * (0.86 + 0.15 * n1 + 0.06 * n2), 1);
      fm.position.x = u.x + 0.022 * n2; fm.position.y = u.y - 0.02 + 0.025 * n1; fm.rotation.z = 0.05 * n2;
    }
    flameMats[0].opacity = flamePower * 0.82 * (0.9 + 0.1 * Math.sin(t * 9.1));
    flameMats[1].opacity = flamePower * 0.78 * (0.88 + 0.12 * Math.sin(t * 11.7 + 0.8));
    flameMats[2].opacity = flamePower * 0.55 * (0.86 + 0.14 * Math.sin(t * 13.9 + 1.6));
    // 3. угли, стенка, сосуды, свет
    coalA.emissiveIntensity = 0.18 + heat * (1.15 + 0.1 * Math.sin(t * 7.1));
    coalB.emissiveIntensity = 0.16 + heat * (1.45 + 0.14 * Math.sin(t * 9.3 + 1));
    fireBackMat.emissiveIntensity = 0.02 + heat * (0.8 + 0.08 * Math.sin(t * 6.7));
    hotClayA.emissiveIntensity = 0.01 + heat * 0.55;
    hotClayB.emissiveIntensity = 0.01 + heat * 0.42;
    frontLight.intensity = (4 + 52 * heat) * burn * flick;
    innerLight.intensity = (1.5 + 9 * heat) * burn * (0.9 + 0.1 * Math.sin(t * 17.3 + 0.7));
    frontLight.color.copy(cWarm).lerp(cHot, heat);
    halo.material.opacity = flamePower * 0.17 + 0.02 * burn; halo.scale.set(2.35 + 0.22 * Math.sin(t * 8.3), 2.35 + 0.22 * Math.sin(t * 8.3), 1);
    innerHalo.material.opacity = flamePower * 0.22; innerHalo.scale.set(1.35 + 0.15 * Math.sin(t * 10.1 + 0.5), 1.35 + 0.15 * Math.sin(t * 10.1 + 0.5), 1);
    // 4. глазок и стрелка пирометра
    const peep = (0.06 + 0.94 * heat) * (0.45 + 0.55 * (1 - de));
    const pk = peep * (0.9 + 0.1 * Math.sin(t * 15.3));
    peepMat.color.setRGB(0.05 + 1.7 * pk, 0.02 + 0.7 * pk, 0.008 + 0.22 * pk);
    peepGlow.material.opacity = 0.06 + 0.62 * pk; peepGlow.scale.set(0.32 + 0.36 * pk, 0.32 + 0.36 * pk, 1);
    needle.rotation.z = (120 - 240 * heat) * DEG;
    // 5. искры
    for (let i = 0; i < NSP; i += 1) {
      const s = spData[i]; s.life += d;
      if (s.life >= s.max) resetSpark(s, false);
      const u = s.life / s.max;
      const fade = Math.pow(Math.sin(Math.PI * u), 0.8) * (burn > 0.1 ? (0.35 + 0.65 * heat) * burn : 0);
      spPos[i * 3] = s.x + s.vx * s.life + Math.sin(t * 4 + s.ph) * 0.025;
      spPos[i * 3 + 1] = s.y + s.vy * s.life + 0.06 * s.life * s.life;
      spPos[i * 3 + 2] = s.z + s.vz * s.life * (0.35 + 0.65 * de);
      spCol[i * 3] = 2.0 * fade; spCol[i * 3 + 1] = (0.8 + 0.2 * ((i % 3) / 2)) * fade; spCol[i * 3 + 2] = 0.22 * fade;
    }
    spGeo.attributes.position.needsUpdate = true; spGeo.attributes.color.needsUpdate = true;
  }

  return { update };
}
