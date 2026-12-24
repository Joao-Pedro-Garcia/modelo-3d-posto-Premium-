// =============================================================================
// MiraRapida.js — saber no que o jogador está mirando sem travar.
//
// Mirar num carro testava os 300 mil triângulos dele, 10 vezes por segundo (17 a 41 ms
// cada vez num computador). Aqui cada malha clicável densa ganha uma árvore de caixas
// (three-mesh-bvh, MIT): o raio só testa os poucos triângulos do caminho e o ponto
// acertado é o mesmo. Pessoas (esqueleto) usam uma cápsula do tamanho do corpo.
// =============================================================================
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';

const original = THREE.Mesh.prototype.raycast;
THREE.Mesh.prototype.raycast = function (rc, h) { if (this.isMesh && !this.isSkinnedMesh && !this.isInstancedMesh && this.geometry?.boundsTree) acceleratedRaycast.call(this, rc, h); else original.call(this, rc, h); };

const MIN_TRI = 300;
// árvores para as malhas de raiz; em fatias (ceder), uma vez por geometria
export async function prepararMira(raiz, ceder = async () => {}) {
  const lista = []; let n = 0;
  raiz.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) lista.push(o); });
  for (const o of lista) {
    const g = o.geometry?.userData.base || o.geometry; if (!g?.attributes.position || g.boundsTree || g.drawRange.count !== Infinity) continue;
    if ((g.index || g.attributes.position).count / 3 < MIN_TRI) continue;
    try { g.boundsTree = new MeshBVH(g, { indirect: true, maxLeafSize: 12 }); n++; } catch { /* sem árvore: teste normal */ }
    await ceder();
  }
  return n;
}

// pessoa: cápsula em pé no referencial de `corpo` (o grupo que anda)
const _inv = new THREE.Matrix4(), _r = new THREE.Ray(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function capsula(malha, corpo, { raio = 0.27, altura = 1.72 } = {}) {
  malha.raycast = function (rc, hits) {
    _inv.copy(corpo.matrixWorld).invert(); _r.copy(rc.ray).applyMatrix4(_inv);
    _a.set(0, raio, 0); _b.set(0, altura - raio, 0);
    if (_r.distanceSqToSegment(_a, _b, _p, _s) > raio * raio) return;
    _p.applyMatrix4(corpo.matrixWorld); const d = Math.max(0, rc.ray.origin.distanceTo(_p) - raio);
    if (d < rc.near || d > rc.far) return;
    hits.push({ distance: d, point: rc.ray.at(d, new THREE.Vector3()), object: malha, face: null, faceIndex: -1 });
  };
}
