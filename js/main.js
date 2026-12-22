// miniPottering · main.js
// Точка сборки: рендерер, сцена, состояние, интерактивность, связь UI ↔ 3D.
import * as THREE from 'three';
import { createMaterialLibrary } from './materials.js';
import { createCameraRig, VIEW_PRESETS, VIEW_ORDER } from './camera.js';
import { createAudioEngine } from './audio.js';
import { createUI } from './ui.js';
import { createRoom } from './room.js';
import { createWheelStation } from './wheel.js';
import { createKilnStation } from './kiln.js';
import { createStorage } from './storage.js';
import { createProps } from './props.js';
import { createClutter } from './clutter.js';

const canvas = document.getElementById('scene-canvas');

const state = {
  gasOn: true,
  gasCount: 4,
  wheelRunning: false,
  wheelProgress: 0,
  wheelComplete: false,
  potsMade: 0,
  kilnOn: false,
  kilnTemp: 24,
  kilnProgress: 0,
  glazeStirred: false,
  clayTaken: 0,
  rackChecked: false,
  shelfFeatured: false,
  catPetted: false,
  benchInspected: false,
  shelfCount: 0,
  rackCount: 0,
  selectedId: null,
  soundOn: false,
  markersOn: true,
  view: 'overview',
};

const journal = [];
let elapsed = 0;
let readyFlag = false;
let booted = false;
let world = {};
let scene = null;
let camera = null;
let renderer = null;
let lib = null;
let rig = null;
let ui = null;
let audio = null;
let envTarget = null;
let lastTime = 0;
let lastHudRefresh = 0;
let lastInspectorRefresh = 0;
let frameCount = 0;
let soundBusy = false;
let pickTargets = [];
let pickOwners = new WeakMap();
let hoverTimer = 0;
let lastPointerX = 0;
let lastPointerY = 0;
let updateErrors = {};
let featureLights = [];
let blockedRects = [];
let blockedRectsRefresh = 0;
let shadowsDirty = true;
let shadowNext = 0;
let shadowPulseUntil = 0;
const specs = new Map();
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const _v = new THREE.Vector3();

// -----------------------------------------------------------------------------
// Время и журнал
// -----------------------------------------------------------------------------
function formatClock(seconds) {
  const total = 19 * 60 + 40 + Math.floor(seconds / 25);
  const m = total % (24 * 60);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return hh + ':' + mm;
}

function addLog(text, tone = 'info', options = {}) {
  const entry = { time: options.time || formatClock(elapsed), text: String(text), tone };
  journal.push(entry);
  if (journal.length > 90) journal.shift();
  if (ui && ui.isJournalOpen()) ui.appendJournal(entry);
  if (ui && readyFlag && options.silent !== true) ui.toast(entry.text, tone, { duration: options.duration });
  return entry;
}

// -----------------------------------------------------------------------------
// Контекст для строителей сцены
// -----------------------------------------------------------------------------
const ctx = {
  scene: null, camera: null, renderer: null, lib: null, state,
  register(spec) {
    if (!spec || !spec.id) { console.warn('[register] spec без id'); return null; }
    if (specs.has(spec.id)) console.warn('[register] дубликат id:', spec.id);
    specs.set(spec.id, spec);
    return spec;
  },
  refresh() {
    if (!ui) return;
    ui.refreshHud();
    ui.refreshInspector();
  },
  log(text, tone = 'info') { addLog(text, tone); },
  toast(text, tone = 'info') { if (ui) ui.toast(text, tone); },
  focus(x, y, z) { if (rig && typeof rig.setTargetPoint === 'function') rig.setTargetPoint(x, y, z); },
};

// -----------------------------------------------------------------------------
// Окружение и вспомогательные функции
// -----------------------------------------------------------------------------
function makeEnvironmentTarget(rendererInstance) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#15283c');
  sky.addColorStop(0.38, '#2c3c4a');
  sky.addColorStop(0.56, '#7f6a4e');
  sky.addColorStop(0.72, '#a06e42');
  sky.addColorStop(1, '#1c130d');
  g.fillStyle = sky; g.fillRect(0, 0, 512, 256);
  // холодный лунный отсвет справа и три тёплых газовых блика у горизонта
  const addGlow = (x, y, r, inner, mid) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, inner); rg.addColorStop(0.45, mid); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  addGlow(360, 54, 105, 'rgba(152,187,214,0.85)', 'rgba(152,187,214,0.30)');
  for (const x of [64, 190, 330, 452]) addGlow(x, 110, 68, 'rgba(255,190,112,0.95)', 'rgba(255,190,112,0.35)');
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const pmrem = new THREE.PMREMGenerator(rendererInstance);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return rt;
}

function rebuildPickTargets() {
  pickTargets = [];
  pickOwners = new WeakMap();
  for (const spec of specs.values()) {
    const roots = [];
    if (Array.isArray(spec.hit) && spec.hit.length) roots.push(...spec.hit);
    else if (spec.group) roots.push(spec.group);
    for (const root of roots) {
      if (!root || pickOwners.has(root)) continue;
      pickTargets.push(root);
      pickOwners.set(root, spec.id);
      if (typeof root.traverse === 'function') {
        root.traverse((obj) => { if (!pickOwners.has(obj)) pickOwners.set(obj, spec.id); });
      }
    }
  }
}

function pickAt(clientX, clientY) {
  if (!camera) return null;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  camera.updateMatrixWorld();
  raycaster.setFromCamera(pointerNdc, camera);
  let hits = [];
  try { hits = raycaster.intersectObjects(pickTargets, true); } catch (err) { console.error('[pick]', err); return null; }
  for (const hit of hits) {
    if (!hit.object || !(hit.object.isMesh || hit.object.isInstancedMesh)) continue;
    let obj = hit.object;
    while (obj) {
      const owner = pickOwners.get(obj);
      if (owner) return { id: owner, distance: hit.distance, point: hit.point };
      obj = obj.parent;
    }
  }
  return null;
}

function handleCanvasTap(clientX, clientY) {
  const hit = pickAt(clientX, clientY);
  if (hit) { selectSpec(hit.id); return; }
  if (ui.isJournalOpen()) closeJournal();
  if (state.selectedId) closeInspector();
}

function onCanvasPointerMove(ev) {
  if (ev.pointerType !== 'mouse') return;
  lastPointerX = ev.clientX; lastPointerY = ev.clientY;
  if (hoverTimer) return;
  hoverTimer = setTimeout(() => {
    hoverTimer = 0;
    if (rig && rig.isDragging && rig.isDragging()) return;
    const hit = pickAt(lastPointerX, lastPointerY);
    canvas.dataset.hover = hit ? '1' : '0';
    if (!(rig && rig.isDragging && rig.isDragging())) canvas.style.cursor = hit ? 'pointer' : 'grab';
  }, 70);
}

// -----------------------------------------------------------------------------
// Действия
// -----------------------------------------------------------------------------
function handleViewChange(name) {
  state.view = name || 'custom';
  if (ui) ui.setActiveView(name);
}

function selectSpec(id, opts = {}) {
  const spec = specs.get(id);
  if (!spec || !ui) return false;
  if (ui.isJournalOpen()) closeJournal();
  state.selectedId = id;
  ui.openInspector(spec);
  if (spec.view && VIEW_PRESETS[spec.view]) rig.setView(spec.view);
  ui.refreshHud();
  return true;
}

function closeInspector() {
  if (!ui || state.selectedId === null) return;
  state.selectedId = null;
  ui.closeInspector();
}

function goToView(name, fromUser = false) {
  if (!VIEW_PRESETS[name] || !rig) return;
  if (fromUser) {
    if (ui.isJournalOpen()) closeJournal();
    if (state.selectedId !== null) closeInspector();
  }
  rig.setView(name);
}

function triggerAction(id) {
  const spec = specs.get(id);
  if (!spec || !ui) return false;
  let action = null;
  try { action = typeof spec.getAction === 'function' ? spec.getAction() : null; } catch (err) { console.error('[action:get]', id, err); }
  if (!action || action.disabled || action.busy) return false;
  let result;
  try { result = action.run(); } catch (err) { console.error('[action:run]', id, err); ui.toast('Действие не удалось. Попробуйте ещё раз.', 'warn'); return false; }
  shadowsDirty = true; shadowPulseUntil = elapsed + 3.2;
  if (result && typeof result.then === 'function') {
    result.catch((err) => { console.error('[action:async]', id, err); ui.toast('Действие не удалось. Попробуйте ещё раз.', 'warn'); });
  }
  if (audio && state.soundOn) {
    if (id === 'cat') audio.sfx('cat');
    else if (id === 'glaze') audio.sfx('glaze');
    else if (id === 'clay') audio.sfx('clay');
    else if (id === 'lamps') audio.sfx(state.gasOn ? 'gasOn' : 'gasOff');
    else if (id === 'kiln') audio.sfx(state.kilnOn ? 'kilnOn' : 'kilnOff');
    else audio.sfx('click');
  }
  ui.refreshHud();
  ui.refreshInspector();
  return true;
}

function toggleGas() {
  const next = !state.gasOn;
  if (world.env && typeof world.env.setGas === 'function') {
    world.env.setGas(next);
  } else {
    state.gasOn = next;
    ctx.refresh();
  }
  if (audio && state.soundOn) audio.sfx(next ? 'gasOn' : 'gasOff');
  ui.refreshHud();
  ui.refreshInspector();
  return state.gasOn;
}

function toggleMarkers() {
  state.markersOn = !state.markersOn;
  ui.refreshHud();
  ui.toast(state.markersOn ? 'Золотые метки снова на месте.' : 'Метки скрыты — осматривайте предметы вручную.', 'info', { duration: 1700 });
}

async function toggleSound() {
  if (soundBusy) return state.soundOn;
  soundBusy = true;
  try {
    if (state.soundOn) {
      if (audio) audio.disable();
      state.soundOn = false;
      ui.refreshHud();
    } else {
      if (!audio || !audio.isSupported()) {
        ui.toast('Звук недоступен в этом браузере — сцена работает без него.', 'warn');
        state.soundOn = false;
      } else {
        const ok = await audio.enable();
        state.soundOn = !!ok;
        ui.refreshHud();
        if (ok) ui.toast('Звук включён: слышно, как дышит газ, потрескивает горн и поёт круг.', 'info');
        else ui.toast('Не удалось включить звук. Попробуйте ещё раз после клика по сцене.', 'warn');
      }
    }
  } finally {
    soundBusy = false;
  }
  return state.soundOn;
}

function openJournal() {
  if (!ui || ui.isHelpOpen()) return;
  if (state.selectedId !== null) {
    state.selectedId = null;
    ui.closeInspector();
  }
  ui.openJournal(journal);
}

function closeJournal() { if (ui) ui.closeJournal(); }

function toggleJournal() {
  if (!ui || ui.isHelpOpen()) return;
  if (ui.isJournalOpen()) closeJournal(); else openJournal();
}

function openHelp() { if (ui) ui.openHelp(); }
function closeHelp() { if (ui) ui.closeHelp(); }

// -----------------------------------------------------------------------------
// Клавиатура
// -----------------------------------------------------------------------------
function onKeyDown(ev) {
  if (ev.defaultPrevented) return;
  const target = ev.target;
  const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
  if (typing) return;
  const helpOpen = ui && ui.isHelpOpen();
  if (helpOpen) {
    if (ev.key === 'Escape') { ev.preventDefault(); closeHelp(); }
    return;
  }
  if (ev.key === 'Escape') {
    if (ui && ui.isJournalOpen()) { ev.preventDefault(); closeJournal(); }
    else if (state.selectedId !== null) { ev.preventDefault(); closeInspector(); }
    return;
  }
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const k = ev.key.toLowerCase();
  if (k === 'g') { ev.preventDefault(); toggleGas(); return; }
  if (k === 'm') { ev.preventDefault(); toggleMarkers(); return; }
  if (k === 's') { ev.preventDefault(); toggleSound(); return; }
  if (k === 'j') { ev.preventDefault(); toggleJournal(); return; }
  if (k === '?' || k === 'h') { ev.preventDefault(); openHelp(); return; }
  if (k >= '1' && k <= '5') { ev.preventDefault(); goToView(VIEW_ORDER[Number(k) - 1], true); return; }
  if (ev.code === 'Space' || k === ' ') {
    const tag = target && target.tagName;
    if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (state.selectedId !== null) { ev.preventDefault(); triggerAction(state.selectedId); }
  }
}

// -----------------------------------------------------------------------------
// Размер и проекция меток
// -----------------------------------------------------------------------------
function onResize() {
  if (!renderer || !camera) return;
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(360, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (rig && typeof rig.resize === 'function') rig.resize(w / h);
  blockedRectsRefresh = 0;
}

function refreshBlockedRects() {
  const rects = [];
  const add = (el, pad = 8) => {
    if (!el || !el.getClientRects || el.getClientRects().length === 0) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.12) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    rects.push({ x1: r.left - pad, y1: r.top - pad, x2: r.right + pad, y2: r.bottom + pad });
  };
  add(qEl('topbar'), 6);
  add(qEl('hero'), 8);
  add(qEl('shift-card'), 8);
  add(qEl('view-dock'), 6);
  add(qEl('controls-hint'), 6);
  add(qEl('inspector'), 8);
  add(qEl('journal-panel'), 8);
  blockedRects = rects;
}
function qEl(id) { return document.getElementById(id); }
function isHotspotBlocked(x, y) {
  for (const r of blockedRects) {
    if (x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2) return true;
  }
  return false;
}

function updateHotspotProjection() {
  if (!ui || !camera || !state.markersOn) return;
  const w = window.innerWidth, h = window.innerHeight;
  const positions = new Map();
  camera.updateMatrixWorld();
  for (const spec of specs.values()) {
    if (spec.hotspot === false || !spec.anchor) continue;
    _v.copy(spec.anchor).project(camera);
    let visible = _v.z > -1 && _v.z < 1 && _v.x > -0.97 && _v.x < 0.97 && _v.y > -0.96 && _v.y < 0.97;
    const x = (_v.x * 0.5 + 0.5) * w;
    const y = (-_v.y * 0.5 + 0.5) * h;
    if (visible && (x < 18 || x > w - 18 || y < 84 || y > h - 18 || isHotspotBlocked(x, y))) visible = false;
    positions.set(spec.id, { x, y, visible });
  }
  ui.updateHotspots(positions);
}

// -----------------------------------------------------------------------------
// Кадр
// -----------------------------------------------------------------------------
function syncFeatureLights() {
  // Локальные Point/Spot-светильники с нулевой интенсивностью не должны тратить шейдерные слоты.
  for (const l of featureLights) {
    const on = l.intensity > 0.02;
    if (l.visible !== on) l.visible = on;
  }
}

function updateWorld(dt) {
  for (const key of ['env', 'wheel', 'kiln', 'storage', 'props', 'clutter']) {
    const handle = world[key];
    if (handle && typeof handle.update === 'function') {
      try { handle.update(dt, elapsed, state); } catch (err) {
        if (!updateErrors[key]) { updateErrors[key] = true; console.error('[update:' + key + ']', err); }
      }
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!readyFlag) return;
  if (!lastTime) lastTime = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  elapsed += dt;
  frameCount += 1;

  if (rig) rig.update(dt);
  updateWorld(dt);
  syncFeatureLights();
  updateHotspotProjection();

  // Тени пересчитываются не каждый кадр: сцена в основном статична, а карты теней от ламп не зависят от мерцания.
  // При активных анимациях (круг, горн, кот, товар дня) — ~4 раза в секунду, в покое — только при изменениях.
  if (shadowsDirty) { renderer.shadowMap.needsUpdate = true; shadowsDirty = false; shadowNext = elapsed + 0.24; }
  else if ((state.wheelRunning || state.kilnOn || state.kilnTemp > 80 || elapsed < shadowPulseUntil) && elapsed >= shadowNext) { renderer.shadowMap.needsUpdate = true; shadowNext = elapsed + 0.28; }

  if (audio) audio.update(dt, state);
  if (now - blockedRectsRefresh > 240) { blockedRectsRefresh = now; refreshBlockedRects(); }
  if (now - lastHudRefresh > 170) { lastHudRefresh = now; ui.refreshHud(); }
  if (ui.isInspectorOpen() && now - lastInspectorRefresh > 110) { lastInspectorRefresh = now; ui.refreshInspector(); }
  try { renderer.render(scene, camera); } catch (err) { if (!updateErrors.render) { updateErrors.render = true; console.error('[render]', err); } }
}

// -----------------------------------------------------------------------------
// Быстрое продвижение симуляции для QA (не заменяет реальный рендер-цикл).
// Позволяет проверить 8-секундную лепку и 14-секундный обжиг без ожидания в headless.
// -----------------------------------------------------------------------------
function advanceSim(seconds) {
  let remain = Math.max(0, Math.min(120, Number(seconds) || 0));
  if (!readyFlag) return 0;
  const start = remain;
  while (remain > 0.0001) {
    const step = Math.min(0.05, remain);
    elapsed += step;
    updateWorld(step);
    syncFeatureLights();
    if (rig) rig.update(step);
    remain -= step;
  }
  shadowPulseUntil = elapsed + 1.2;
  shadowsDirty = true;
  lastTime = 0;
  if (camera) camera.updateMatrixWorld();
  updateHotspotProjection();
  if (ui) { ui.refreshHud(); ui.refreshInspector(); }
  return start;
}

function renderNow() {
  if (!readyFlag || !renderer || !scene || !camera) return false;
  camera.updateMatrixWorld();
  if (rig) rig.update(0.0001);
  updateHotspotProjection();
  if (ui) { ui.refreshHud(); ui.refreshInspector(); }
  renderer.render(scene, camera);
  return true;
}

// -----------------------------------------------------------------------------
// API для QA и отладки
// -----------------------------------------------------------------------------
const api = {
  ready: () => readyFlag,
  state, specs, journal,
  listSpecs: () => Array.from(specs.values()).map((s) => ({ id: s.id, index: s.index, title: s.title, view: s.view || null, hotspot: s.hotspot !== false })),
  select: (id) => selectSpec(id),
  action: (id) => triggerAction(id),
  getAction: (id) => { const s = specs.get(id); try { return s && s.getAction ? s.getAction() : null; } catch (err) { return { error: String(err) }; } },
  getStatus: (id) => { const s = specs.get(id); try { return s && s.getStatus ? s.getStatus() : null; } catch (err) { return { error: String(err) }; } },
  closeInspector, closeJournal, closeHelp, openJournal, openHelp,
  setView: (name) => goToView(name, false),
  setPose: (pos, target, fov = 34) => { if (rig) rig.setPose(pos, target, fov, true); },
  advanceSim, renderNow,
  toggleGas, toggleSound, toggleMarkers,
  get elapsed() { return elapsed; },
  get frameCount() { return frameCount; },
  get hotspotCount() { return ui ? ui.getHotspotCount() : 0; },
  project: (id) => {
    const s = specs.get(id);
    if (!s || !s.anchor) return null;
    _v.copy(s.anchor).project(camera);
    return { x: (_v.x * 0.5 + 0.5) * window.innerWidth, y: (-_v.y * 0.5 + 0.5) * window.innerHeight, z: _v.z };
  },
  setAnalytics: () => ({}),
};
window.__MINIPOTTERING__ = api;
window.addEventListener('keydown', onKeyDown);
window.addEventListener('resize', onResize);
if (canvas) {
  canvas.addEventListener('pointermove', onCanvasPointerMove);
  canvas.addEventListener('pointerleave', () => { if (!(rig && rig.isDragging && rig.isDragging())) { canvas.dataset.hover = '0'; canvas.style.cursor = 'grab'; } });
}

// -----------------------------------------------------------------------------
// Загрузка
// -----------------------------------------------------------------------------
function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

async function phase(progress, text) {
  if (ui) ui.setLoading(progress, text);
  await nextFrame();
}

async function boot() {
  ui = createUI({
    state,
    callbacks: {
      onSelect: (id) => selectSpec(id),
      onAction: (id) => triggerAction(id),
      onCloseInspector: () => closeInspector(),
      onToggleGas: () => toggleGas(),
      onToggleSound: () => toggleSound(),
      onToggleMarkers: () => toggleMarkers(),
      onToggleJournal: () => toggleJournal(),
      onOpenJournal: () => openJournal(),
      onCloseJournal: () => closeJournal(),
      onOpenHelp: () => openHelp(),
      onCloseHelp: () => closeHelp(),
      onView: (name) => goToView(name, true),
    },
  });

  await phase(4, 'Растапливаем газовые рожки…');
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setClearColor(0x080706, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080706);
    scene.fog = new THREE.FogExp2(0x0b0907, 0.0105);

    camera = new THREE.PerspectiveCamera(VIEW_PRESETS.overview.fov, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(...VIEW_PRESETS.overview.position);
    camera.lookAt(...VIEW_PRESETS.overview.target);
    rig = createCameraRig(camera, canvas, {
      initial: 'overview',
      onTap: handleCanvasTap,
      onViewChange: handleViewChange,
    });
    ui.setActiveView('overview');

    audio = createAudioEngine();

    await phase(12, 'Замешиваем глину и растираем краски…');
    lib = createMaterialLibrary(renderer.capabilities.getMaxAnisotropy());
    envTarget = makeEnvironmentTarget(renderer);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.48;

    ctx.scene = scene; ctx.camera = camera; ctx.renderer = renderer; ctx.lib = lib;

    await phase(24, 'Возводим стены и зажигаем газовые рожки…');
    world.env = createRoom(ctx);

    await phase(43, 'Собираем гончарный круг…');
    world.wheel = createWheelStation(ctx);

    await phase(56, 'Кладём кирпичи горна…');
    world.kiln = createKilnStation(ctx);

    await phase(69, 'Расставляем сушку и готовую посуду…');
    world.storage = createStorage(ctx);

    await phase(81, 'Раскладываем глазурь и инструменты…');
    world.props = createProps(ctx);

    await phase(90, 'Будим кота и зажигаем последний рожок…');
    world.clutter = createClutter(ctx);

    await phase(96, 'Проявляем первую сцену…');

    // Точечная корректировка якорей меток под выбранный обзорный ракурс (без наложений).
    const anchorOverrides = { rack: [-3.75, 2.05, -3.4], glaze: [-0.15, 1.68, 0.58], cat: [2.9, 0.52, -2.2] };
    for (const [id, xyz] of Object.entries(anchorOverrides)) { const sp = specs.get(id); if (sp && sp.anchor) sp.anchor.set(xyz[0], xyz[1], xyz[2]); }

    if (!state.shelfCount) state.shelfCount = 42;
    if (!state.rackCount) state.rackCount = 36;
    rebuildPickTargets();
    featureLights = [];
    scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) featureLights.push(o); });
    syncFeatureLights();
    ui.setSpecs(specs);
    ui.refreshHud();

    // Начальные записи журнала (без тостов).
    journal.length = 0;
    journal.push({ time: '19:36', text: 'Смена № 34 принята. В горне догорает вчерашняя закладка.', tone: 'info' });
    journal.push({ time: '19:38', text: 'На сушильном стеллаже — ' + state.rackCount + ' изделий. Влажность 11%, сушка идёт ровно.', tone: 'info' });
    journal.push({ time: '19:39', text: 'На полке готовой продукции — ' + state.shelfCount + ' изделий. Товар дня — кувшин «Лазурь».', tone: 'info' });
    journal.push({ time: '19:40', text: 'Газовые рожки зажжены. Мастерская открыта для осмотра.', tone: 'good' });

    onResize();
    camera.updateMatrixWorld();
    await nextFrame();
    renderer.render(scene, camera);
    if (rig) rig.update(0.016);
    refreshBlockedRects();
    blockedRectsRefresh = performance.now();
    updateHotspotProjection();

    lastTime = 0;
    readyFlag = true;
    booted = true;
    ui.setSpecs(specs);
    ui.refreshHud();
    api.scene = scene; api.camera = camera; api.renderer = renderer; api.rig = rig; api.ui = ui; api.audio = audio; api.world = world; api.lib = lib; api.envTarget = envTarget; api.pickAt = pickAt; api.refreshBlockedRects = refreshBlockedRects;
    ui.finishLoading();

    requestAnimationFrame(frame);
  } catch (err) {
    console.error('[miniPottering] Не удалось запустить сцену:', err);
    api.error = String(err && (err.stack || err.message) || err);
    if (ui) ui.failLoading('Не удалось запустить сцену. Проверьте поддержку WebGL и обновите страницу.');
  }
}

boot();
