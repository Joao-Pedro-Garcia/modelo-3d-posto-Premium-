// =============================================================================
// ArvoresLeves.js — só no celular: árvores em instâncias sem desperdício.
//
// As 80 árvores da rua eram 300 mil triângulos em TODO quadro, até de costas para
// elas ou dentro do escritório: um conjunto de instâncias só some inteiro. Aqui cada
// árvore é testada: fora do campo de visão não é desenhada; longe usa uma copa com
// menos folhas, cada uma um pouco maior (mesma sombra e mesmo volume). A sombra no
// chão continua a da árvore completa.
// =============================================================================
import * as THREE from 'three';

const PERTO = 26;       // m: dentro disso, a árvore completa
const _f = new THREE.Frustum(), _p = new THREE.Matrix4(), _s = new THREE.Sphere(), _m = new THREE.Matrix4(), _c = new THREE.Vector3(), _k = new THREE.Color();

// pedaços soltos da malha (folhas, galhos): vértices ligados por triângulos
export function componentes(g) {
  const n = g.attributes.position.count, pai = new Int32Array(n).map((_, i) => i), I = g.index, t = I ? I.count : n, ach = (i) => { while (pai[i] !== i) { pai[i] = pai[pai[i]]; i = pai[i]; } return i; }, ix = (k) => (I ? I.getX(k) : k);
  if (!I) { const v = new Map(), a = g.attributes.position; for (let i = 0; i < n; i++) { const k = [a.getX(i), a.getY(i), a.getZ(i)].map((x) => x.toFixed(4)).join(); if (v.has(k)) pai[ach(i)] = ach(v.get(k)); else v.set(k, i); } }
  for (let k = 0; k < t; k += 3) { const a = ach(ix(k)); pai[ach(ix(k + 1))] = a; pai[ach(ix(k + 2))] = a; }
  const m = new Map(); for (let k = 0; k < t; k += 3) { const r = ach(ix(k)); if (!m.has(r)) m.set(r, []); m.get(r).push(ix(k), ix(k + 1), ix(k + 2)); }
  return [...m.values()];
}
// versão de longe: folhas → uma em cada `um`, ampliada; galhos → só os maiores
export function reduzirArvore(g, folha, um = 4) {
  const comp = componentes(g), p = g.attributes.position; let fica = [];
  if (folha) fica = comp.length > um * 3 ? comp.filter((_, i) => i % um === 0) : comp;
  else { const tam = comp.map((c) => { const b = new THREE.Box3(); for (const i of c) b.expandByPoint(_c.fromBufferAttribute(p, i)); return b.getSize(new THREE.Vector3()).length(); }), ordem = comp.map((_, i) => i).sort((a, b) => tam[b] - tam[a]); let tri = 0; const tot = comp.reduce((s, c) => s + c.length, 0); for (const i of ordem) { if (tri > tot * 0.35) break; fica.push(comp[i]); tri += comp[i].length; } }
  const q = new THREE.BufferGeometry(), nov = new Map(), idx = [], at = Object.entries(g.attributes), arr = at.map(() => []), k = folha && fica.length < comp.length ? Math.sqrt(um) * 0.86 : 1;
  for (const c of fica) {
    const cen = new THREE.Vector3(), u = [...new Set(c)]; for (const i of u) cen.add(_c.fromBufferAttribute(p, i)); cen.divideScalar(u.length);
    for (const i of c) { if (!nov.has(i)) { nov.set(i, nov.size); at.forEach(([nome, a], j) => { for (let e = 0; e < a.itemSize; e++) { let v = a.getComponent(i, e); if (nome === 'position') { const o = cen.getComponent(e); v = o + (v - o) * k; } arr[j].push(v); } }); } idx.push(nov.get(i)); }
  }
  at.forEach(([nome, a], j) => q.setAttribute(nome, new THREE.BufferAttribute(new Float32Array(arr[j]), a.itemSize))); q.setIndex(idx); q.computeBoundingBox(); q.computeBoundingSphere(); return q;
}

export class ArvoresLeves {
  constructor(grupo) {
    this.itens = []; const ims = []; grupo.traverse((o) => { if (o.isInstancedMesh && (o.geometry.index || o.geometry.attributes.position).count / 3 * o.count > 4000) ims.push(o); });
    for (const o of ims) {
      const n = o.count, folha = o.material.alphaTest > 0, longe = reduzirArvore(o.geometry, folha), novo = (g) => { const m = new THREE.InstancedMesh(g, o.material, n); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.castShadow = false; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.frustumCulled = false; m.userData = { ...o.userData, detalhe: true, noPick: true }; m.raycast = () => {}; m.count = 0; if (o.instanceColor) m.setColorAt(0, _k.set(1, 1, 1)); o.parent.add(m); m.updateMatrixWorld(true); return m; };
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const cs = []; for (let i = 0; i < n; i++) { o.getMatrixAt(i, _m); const e = _s.copy(o.geometry.boundingSphere).applyMatrix4(_m.clone().premultiply(o.matrixWorld)); cs.push({ c: e.center.clone(), r: e.radius }); }
      o.layers.mask = (o.layers.mask & ~1) | (1 << 29);        // a original fica só para a sombra (parada, no mapa guardado)
      this.itens.push({ o, cs, perto: novo(o.geometry), longe: novo(longe), chave: '' });
    }
  }
  atualizar(camera) {
    _f.setFromProjectionMatrix(_p.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert())); camera.getWorldPosition(_c);
    for (const it of this.itens) {
      const A = [], B = []; it.cs.forEach((e, i) => { _s.center.copy(e.c); _s.radius = e.r; if (!_f.intersectsSphere(_s)) return; (e.c.distanceTo(_c) - e.r < PERTO ? A : B).push(i); });
      const k = A.join() + '|' + B.join(); if (k === it.chave) continue; it.chave = k;
      for (const [m, l] of [[it.perto, A], [it.longe, B]]) { l.forEach((i, j) => { it.o.getMatrixAt(i, _m); m.setMatrixAt(j, _m); if (it.o.instanceColor) { it.o.getColorAt(i, _k); m.setColorAt(j, _k); } }); m.count = l.length; m.visible = l.length > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }
}
