// miniPottering · optimize.js
// Склейка неподвижных мешей по материалам: вместо ~1700 вызовов отрисовки остаётся несколько сотен.
// Разметка в узлах сцены:
//   userData.dyn  — узел двигается сам: меш не трогаем, а содержимое группы склеиваем внутри неё;
//   userData.live — поддерево меняет геометрию на лету, не трогаем совсем.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function mergeable(o) {
  const m = o.material;
  return o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && o.children.length === 0
    && !Array.isArray(m) && m.visible !== false && !m.transparent && m.depthWrite !== false
    && o.geometry.attributes.position && !o.geometry.morphAttributes.position;
}

function indexed(geometry) {
  const g = geometry.clone();
  if (!g.index) {
    const n = g.attributes.position.count, idx = new Uint32Array(n);
    for (let i = 0; i < n; i += 1) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  g.clearGroups();
  return g;
}

function mergeScope(scope) {
  const inv = scope.matrixWorld.clone().invert();
  const buckets = new Map(), nested = [];
  const rel = new THREE.Matrix4();
  const visit = (node) => {
    for (const o of node.children) {
      if (o.userData.live) continue;
      if (o.userData.dyn) { if (!o.isMesh) nested.push(o); continue; }
      if (!o.visible) continue;
      if (mergeable(o)) {
        rel.multiplyMatrices(inv, o.matrixWorld);
        if (rel.determinant() > 0) { // зеркальные масштабы вывернули бы грани
          const attrs = Object.entries(o.geometry.attributes).map(([k, a]) => k + a.itemSize + a.array.constructor.name + a.normalized).sort().join();
          const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, attrs].join('|');
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push([o, rel.clone()]);
        }
      } else visit(o);
    }
  };
  visit(scope);
  let saved = 0;
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(([o, m]) => indexed(o.geometry).applyMatrix4(m));
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const [first] = list[0];
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.name = 'merged'; mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
    for (const [o] of list) o.parent.remove(o);
    scope.add(mesh);
    saved += list.length - 1;
  }
  for (const g of nested) saved += mergeScope(g);
  return saved;
}

export function optimizeScene(roots) {
  let saved = 0;
  for (const root of roots) {
    if (!root) continue;
    root.updateWorldMatrix(true, true);
    saved += mergeScope(root);
  }
  return saved;
}
