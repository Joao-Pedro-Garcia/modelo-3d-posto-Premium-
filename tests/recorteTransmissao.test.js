// Vidro com transmissão: o retângulo contém o vidro e só se descarta o que está fora dele.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { retanguloNaTela, matrizDoRetangulo } from '../src/core/RecorteTransmissao.js';

let st = 5; const r = () => (st = (st * 1664525 + 1013904223) >>> 0) / 4294967296;
const cam = new THREE.PerspectiveCamera(60, 2, 0.05, 500); cam.position.set(1, 2, 8); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(true);
const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

describe('recorte da transmissão', () => {
  it('todo ponto da caixa cai dentro do retângulo', () => {
    for (let k = 0; k < 200; k++) {
      const c = new THREE.Vector3(r() * 8 - 4, r() * 4, r() * 8 - 6), b = new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3(r() + 0.1, r() + 0.1, r() + 0.1));
      const q = retanguloNaTela(b, vp); if (!q) continue;
      const p = new THREE.Vector3(b.min.x + r() * (b.max.x - b.min.x), b.min.y + r() * (b.max.y - b.min.y), b.min.z + r() * (b.max.z - b.min.z)).applyMatrix4(vp);
      expect(p.x).toBeGreaterThanOrEqual(q[0] - 1e-6); expect(p.x).toBeLessThanOrEqual(q[2] + 1e-6);
      expect(p.y).toBeGreaterThanOrEqual(q[1] - 1e-6); expect(p.y).toBeLessThanOrEqual(q[3] + 1e-6);
    }
  });
  it('caixa que atravessa a câmera: sem retângulo (faz a imagem inteira)', () => {
    expect(retanguloNaTela(new THREE.Box3(new THREE.Vector3(-1, 0, 5), new THREE.Vector3(3, 3, 12)), vp)).toBe(null);
  });
  it('nunca descarta um objeto com algum ponto dentro do retângulo', () => {
    let fora = 0;
    for (let k = 0; k < 400; k++) {
      const x0 = r() * 1.6 - 1, y0 = r() * 1.6 - 1, q = [x0, y0, x0 + 0.1 + r() * 0.3, y0 + 0.1 + r() * 0.3];
      const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(matrizDoRetangulo(q), vp));
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6)); m.position.set(r() * 10 - 5, r() * 5 - 1, r() * 10 - 8); m.updateMatrixWorld(true);
      let dentro = false;
      for (let i = 0; i < 60; i++) { const p = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.6).applyMatrix4(m.matrixWorld).applyMatrix4(vp); if (p.z < 1 && p.x > q[0] && p.x < q[2] && p.y > q[1] && p.y < q[3]) dentro = true; }
      if (dentro) expect(f.intersectsObject(m)).toBe(true); else if (!f.intersectsObject(m)) fora++;
    }
    expect(fora).toBeGreaterThan(100);   // e de fato descarta o que está longe
  });
});
