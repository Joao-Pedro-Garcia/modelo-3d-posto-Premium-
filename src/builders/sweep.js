// =============================================================================
// sweep.js — varre uma seção transversal (perfil) ao longo de um contorno fechado.
// pontos: [x, z, nx, nz] (normal horizontal para FORA do contorno, por ponto).
// perfil: [[n, y], ...] — n = afastamento para fora, y = altura; a face de cada
// trecho do perfil olha para o lado (dy, −dn): suba (dy > 0) para olhar para fora,
// ande para dentro (dn < 0) para olhar para baixo.
// UV: u = metros percorridos no contorno; v = 0…1 ao longo do perfil.
// =============================================================================
import * as THREE from 'three';

export function sweepRing(pontos, perfil) {
  const pts = [...pontos, pontos[0]];
  const us = [0];
  for (let i = 1; i < pts.length; i++) us.push(us[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const vs = [0];
  for (let j = 1; j < perfil.length; j++) vs.push(vs[j - 1] + Math.hypot(perfil[j][0] - perfil[j - 1][0], perfil[j][1] - perfil[j - 1][1]));
  const vTot = vs[vs.length - 1] || 1;
  const pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j < perfil.length - 1; j++) {
    const [n0, y0] = perfil[j], [n1, y1] = perfil[j + 1];
    const dn = n1 - n0, dy = y1 - y0, l = Math.hypot(dn, dy) || 1;
    const sn = dy / l, sy = -dn / l;              // normal no plano do perfil
    const base = pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const [x, z, nx, nz] = pts[i];
      for (const [n, y, v] of [[n0, y0, vs[j]], [n1, y1, vs[j + 1]]]) {
        pos.push(x + nx * n, y, z + nz * n);
        nor.push(nx * sn, sy, nz * sn);
        uv.push(us[i], v / vTot);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = base + i * 2, b = a + 2;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // ordem dos vértices coerente com a normal (face da frente = lado da normal)
  const p = g.attributes.position, nn = g.attributes.normal, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    A.fromBufferAttribute(p, idx[t]); B.fromBufferAttribute(p, idx[t + 1]); C.fromBufferAttribute(p, idx[t + 2]);
    const fn = B.sub(A).cross(C.sub(A));
    if (fn.lengthSq() < 1e-12) continue;
    const nv = new THREE.Vector3().fromBufferAttribute(nn, idx[t]);
    if (fn.dot(nv) < 0) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
  }
  g.setIndex(idx);
  return g;
}
