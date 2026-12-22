// miniPottering · camera.js
// Лёгкий орбитальный контроллер без внешних зависимостей: вращение, зум, pinch, плавные переходы.
import * as THREE from 'three';

export const VIEW_ORDER = ['overview', 'wheel', 'kiln', 'glaze', 'shelves'];

// Пресеты подобраны под диораму 13.6 × 9.2 и UI-оверлеи. При необходимости правятся здесь.
export const VIEW_PRESETS = {
  // tall — во сколько раз отъезжать и расширять угол на вертикальном экране (телефон).
  overview: { target: [0.7, 2.5, -1.0], position: [-1.0, 6.5, 18.2], fov: 33, tall: 1.3 },
  wheel:    { target: [-3.4, 1.02, 0.2], position: [-0.85, 3.15, 6.55], fov: 34 },
  kiln:     { target: [4.55, 1.55, -2.9], position: [3.6, 3.0, 5.6], fov: 36 },
  glaze:    { target: [0.45, 1.1, 0.55], position: [2.45, 3.15, 6.25], fov: 34 },
  shelves:  { target: [5.45, 1.85, 0.95], position: [0.65, 3.05, 7.35], fov: 34 },
  tea:      { target: [2.35, 0.95, 0.75], position: [3.35, 2.15, 5.1], fov: 32 }, // без кнопки в доке
};

const LIMITS = {
  radiusMin: 3.2,
  radiusMax: 27,
  phiMin: 0.8,
  phiMax: 1.45,
  thetaMin: -0.78,
  thetaMax: 0.78,
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function toSpherical(targetArr, posArr) {
  const target = new THREE.Vector3(targetArr[0], targetArr[1], targetArr[2]);
  const off = new THREE.Vector3(posArr[0], posArr[1], posArr[2]).sub(target);
  const radius = off.length();
  return {
    target,
    radius,
    phi: Math.acos(clamp(off.y / radius, -1, 1)),
    theta: Math.atan2(off.x, off.z),
    fov: 34,
  };
}

export function createCameraRig(camera, dom, opts = {}) {
  const { onTap = null, onViewChange = null, initial = 'overview', onUserOrbit = null } = opts;
  let currentView = null;
  let tween = null;
  const sph = { radius: 19, theta: 0.14, phi: 1.2 };
  const goal = { radius: 19, theta: 0.14, phi: 1.2 };
  const target = new THREE.Vector3(0, 2.2, -0.8);
  const goalTarget = new THREE.Vector3(0, 2.2, -0.8);
  const pointers = new Map();
  // Сдвиг кадра (доли экрана): предмет остаётся в свободной части, когда открыта карточка.
  const frame = { x: 0, y: 0, toX: 0, toY: 0 };
  let pinchX = 0, pinchY = 0;
  let dragMoved = 0;
  let pinchDist = 0;
  let downTime = 0;
  let downX = 0;
  let downY = 0;
  let pinchActive = false;
  let dragging = false;

  dom.style.touchAction = 'none';
  dom.style.cursor = 'grab';

  function apply() {
    const sinPhi = Math.sin(sph.phi);
    camera.position.set(
      target.x + sph.radius * sinPhi * Math.sin(sph.theta),
      target.y + sph.radius * Math.cos(sph.phi),
      target.z + sph.radius * sinPhi * Math.cos(sph.theta)
    );
    camera.lookAt(target);
  }

  function setPreset(name, { immediate = false, duration = 1050 } = {}) {
    const preset = VIEW_PRESETS[name] || VIEW_PRESETS.overview;
    const next = toSpherical(preset.target, preset.position);
    const k = 1 + ((preset.tall || 1.16) - 1) * clamp((1.25 - camera.aspect) / 0.75, 0, 1);
    next.fov = (preset.fov || 34) * k;
    next.radius *= k;
    next.radius = clamp(next.radius, LIMITS.radiusMin, LIMITS.radiusMax);
    next.phi = clamp(next.phi, LIMITS.phiMin, LIMITS.phiMax);
    next.theta = clamp(next.theta, LIMITS.thetaMin, LIMITS.thetaMax);
    currentView = VIEW_PRESETS[name] ? name : 'overview';
    if (immediate) {
      tween = null;
      target.copy(next.target); goalTarget.copy(next.target);
      sph.radius = goal.radius = next.radius;
      sph.theta = goal.theta = next.theta;
      sph.phi = goal.phi = next.phi;
      camera.fov = next.fov;
      camera.updateProjectionMatrix();
      apply();
      if (onViewChange) onViewChange(currentView);
      return;
    }
    tween = {
      time: 0,
      duration: Math.max(0.2, duration / 1000),
      from: { radius: sph.radius, theta: sph.theta, phi: sph.phi, target: target.clone(), fov: camera.fov },
      to: next,
    };
    goal.radius = next.radius; goal.theta = next.theta; goal.phi = next.phi;
    goalTarget.copy(next.target);
    if (onViewChange) onViewChange(currentView);
  }

  function stopTweenForUser() {
    if (tween) {
      tween = null;
      goal.radius = sph.radius; goal.theta = sph.theta; goal.phi = sph.phi;
      goalTarget.copy(target);
    }
  }

  function orbitBy(dx, dy) {
    stopTweenForUser();
    goal.theta = clamp(goal.theta - dx * 0.0042, LIMITS.thetaMin, LIMITS.thetaMax);
    goal.phi = clamp(goal.phi - dy * 0.0038, LIMITS.phiMin, LIMITS.phiMax);
    if (currentView !== null) {
      currentView = null;
      if (onViewChange) onViewChange(null);
    }
    if (onUserOrbit) onUserOrbit();
  }

  function zoomBy(factor) {
    stopTweenForUser();
    goal.radius = clamp(goal.radius * factor, LIMITS.radiusMin, LIMITS.radiusMax);
  }

  // Сдвиг точки взгляда в плоскости экрана (два пальца или правая кнопка), в пределах комнаты.
  const _r = new THREE.Vector3(), _u = new THREE.Vector3();
  function panBy(dx, dy) {
    stopTweenForUser();
    const s = 2 * sph.radius * Math.tan((camera.fov * Math.PI) / 360) / Math.max(1, dom.clientHeight);
    _r.setFromMatrixColumn(camera.matrixWorld, 0); _u.setFromMatrixColumn(camera.matrixWorld, 1);
    goalTarget.addScaledVector(_r, -dx * s).addScaledVector(_u, dy * s);
    goalTarget.set(clamp(goalTarget.x, -5.6, 5.6), clamp(goalTarget.y, 0.6, 4), clamp(goalTarget.z, -3.6, 2.6));
    if (currentView !== null) { currentView = null; if (onViewChange) onViewChange(null); }
  }

  function localPoint(ev) {
    const r = dom.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  let mousePan = false;
  function onPointerDown(ev) {
    if (ev.pointerType === 'mouse' && ev.button !== 0 && ev.button !== 2) return;
    mousePan = ev.pointerType === 'mouse' && ev.button === 2;
    // Не перехватываем клики, если событие пришло не из canvas.
    const p = localPoint(ev);
    pointers.set(ev.pointerId, p);
    try { dom.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
    if (pointers.size === 1) {
      pinchActive = false;
      dragMoved = 0;
      downTime = performance.now();
      downX = ev.clientX; downY = ev.clientY;
      dragging = true;
      dom.style.cursor = 'grabbing';
    } else if (pointers.size === 2) {
      const arr = Array.from(pointers.values());
      pinchDist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      pinchX = (arr[0].x + arr[1].x) / 2; pinchY = (arr[0].y + arr[1].y) / 2;
      pinchActive = true;
      dragMoved = 99;
    }
  }

  function onPointerMove(ev) {
    const p = pointers.get(ev.pointerId);
    if (!p) return;
    const prev = { x: p.x, y: p.y };
    p.x = localPoint(ev).x; p.y = localPoint(ev).y;
    if (pointers.size === 1) {
      const dx = p.x - prev.x;
      const dy = p.y - prev.y;
      dragMoved += Math.abs(dx) + Math.abs(dy);
      if (dragMoved > 4) { if (mousePan) panBy(dx, dy); else orbitBy(dx, dy); }
    } else if (pointers.size === 2) {
      const arr = Array.from(pointers.values());
      const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      if (pinchDist > 0 && d > 0) zoomBy(pinchDist / d);
      pinchDist = d;
      const cx = (arr[0].x + arr[1].x) / 2, cy = (arr[0].y + arr[1].y) / 2;
      panBy(cx - pinchX, cy - pinchY);
      pinchX = cx; pinchY = cy;
    }
  }

  function finishPointer(ev, cancelled = false) {
    const p = pointers.get(ev.pointerId);
    if (!p) return;
    pointers.delete(ev.pointerId);
    try { dom.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
    const wasSingle = pointers.size === 0;
    if (wasSingle) {
      dragging = false;
      dom.style.cursor = dom.dataset.hover === '1' ? 'pointer' : 'grab';
      const elapsed = performance.now() - downTime;
      const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      if (!cancelled && !pinchActive && !mousePan && dragMoved < 7 && dist < 7 && elapsed < 650) {
        if (onTap) onTap(ev.clientX, ev.clientY, ev);
      }
      pinchActive = false;
    }
  }

  function onWheel(ev) {
    ev.preventDefault();
    // Нормализуем разные режимы колеса.
    let dy = ev.deltaY;
    if (ev.deltaMode === 1) dy *= 16;
    if (ev.deltaMode === 2) dy *= 400;
    zoomBy(Math.exp(clamp(dy, -240, 240) * 0.00135));
  }

  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', (ev) => finishPointer(ev, false));
  dom.addEventListener('pointercancel', (ev) => finishPointer(ev, true));
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.addEventListener('contextmenu', (ev) => ev.preventDefault());

  function update(dt) {
    if (tween) {
      tween.time = Math.min(tween.duration, tween.time + dt);
      const k = easeInOut(tween.time / tween.duration);
      const f = tween.from, t = tween.to;
      sph.radius = f.radius + (t.radius - f.radius) * k;
      sph.theta = f.theta + (t.theta - f.theta) * k;
      sph.phi = f.phi + (t.phi - f.phi) * k;
      target.lerpVectors(f.target, t.target, k);
      camera.fov = f.fov + (t.fov - f.fov) * k;
      camera.updateProjectionMatrix();
      if (tween.time >= tween.duration) {
        sph.radius = goal.radius = t.radius;
        sph.theta = goal.theta = t.theta;
        sph.phi = goal.phi = t.phi;
        target.copy(t.target); goalTarget.copy(t.target);
        tween = null;
      }
    } else {
      const k = 1 - Math.exp(-dt * 11);
      sph.radius += (goal.radius - sph.radius) * k;
      sph.theta += (goal.theta - sph.theta) * k;
      sph.phi += (goal.phi - sph.phi) * k;
      target.lerp(goalTarget, k);
    }
    applyFrame(dt);
    apply();
  }

  function applyFrame(dt) {
    const k = 1 - Math.exp(-dt * 5);
    frame.x += (frame.toX - frame.x) * k; frame.y += (frame.toY - frame.y) * k;
    if (Math.abs(frame.x) + Math.abs(frame.y) < 0.0005 && !frame.toX && !frame.toY) {
      frame.x = frame.y = 0;
      if (camera.view && camera.view.enabled) camera.clearViewOffset();
      return;
    }
    const h = 1000, w = h * camera.aspect;
    camera.setViewOffset(w, h, frame.x * w, frame.y * h, w, h);
  }
  function setFraming(x, y) { frame.toX = x; frame.toY = y; }

  function resize(aspect) {
    const changed = Math.abs(camera.aspect - aspect) > 0.001 || !resize.done;
    camera.aspect = aspect; resize.done = true;
    if (camera.view && camera.view.enabled) camera.clearViewOffset();
    camera.updateProjectionMatrix();
    // Поворот телефона: пересобираем пресет под новую пропорцию.
    if (changed && currentView && !tween) setPreset(currentView, { immediate: true });
  }

  // Вступление: плавный наезд на мастерскую после загрузки.
  function intro() {
    setPreset('overview', { immediate: true });
    const to = { radius: sph.radius, theta: sph.theta, phi: sph.phi, target: target.clone(), fov: camera.fov };
    sph.radius = to.radius * 1.22; sph.theta = to.theta + 0.3; sph.phi = to.phi - 0.12;
    tween = { time: 0, duration: 3.2, from: { ...to, radius: sph.radius, theta: sph.theta, phi: sph.phi, target: target.clone() }, to };
    apply();
  }

  function setTargetPoint(x, y, z) {
    goalTarget.set(x, y, z);
  }

  // Произвольная поза (для отладки/QA и тонкой настройки ракурсов).
  function setPose(position, targetArr, fov = 34, immediate = true) {
    const next = toSpherical(targetArr, position);
    next.fov = fov;
    next.radius = clamp(next.radius, LIMITS.radiusMin, LIMITS.radiusMax);
    next.phi = clamp(next.phi, LIMITS.phiMin, LIMITS.phiMax);
    next.theta = clamp(next.theta, LIMITS.thetaMin, LIMITS.thetaMax);
    currentView = null;
    if (immediate) {
      tween = null;
      target.copy(next.target); goalTarget.copy(next.target);
      sph.radius = goal.radius = next.radius; sph.theta = goal.theta = next.theta; sph.phi = goal.phi = next.phi;
      camera.fov = next.fov; camera.updateProjectionMatrix(); apply();
      if (onViewChange) onViewChange(null);
    } else {
      tween = { time: 0, duration: 0.8, from: { radius: sph.radius, theta: sph.theta, phi: sph.phi, target: target.clone(), fov: camera.fov }, to: next };
      goal.radius = next.radius; goal.theta = next.theta; goal.phi = next.phi; goalTarget.copy(next.target);
      if (onViewChange) onViewChange(null);
    }
  }

  function dispose() {
    dom.removeEventListener('pointerdown', onPointerDown);
    dom.removeEventListener('pointermove', onPointerMove);
    dom.removeEventListener('wheel', onWheel);
  }

  // Начальная установка без анимации.
  setPreset(initial, { immediate: true });

  return {
    update, resize, setView: setPreset, setFraming, intro, setTargetPoint, setPose, dispose,
    getView: () => currentView,
    getSpherical: () => ({ radius: sph.radius, theta: sph.theta, phi: sph.phi }),
    isDragging: () => dragging,
    interrupts: () => { stopTweenForUser(); },
  };
}
