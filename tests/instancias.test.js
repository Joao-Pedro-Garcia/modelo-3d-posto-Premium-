// Bicos como instâncias: cada instância segue a peça original (na bomba, na mão, escondida) e tudo volta se algo mudar.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { InstanciasRigidas } from '../src/core/InstanciasRigidas.js';

function montar() {
  const s = new THREE.Scene(), bomba = new THREE.Group(); bomba.position.set(3, 0, -2); bomba.rotation.y = 0.5; s.add(bomba);
  const geo = new THREE.BoxGeometry(0.1, 0.2, 0.05), m1 = new THREE.MeshStandardMaterial(), m2 = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const bicos = [0, 1, 2].map((i) => { const b = new THREE.Group(); b.position.set(i * 0.3, 1.1, 0); const p = new THREE.Mesh(geo, m1); p.position.y = 0.05; b.add(p); b.add(new THREE.Mesh(geo, i === 2 ? m2 : m1)); bomba.add(b); return b; });
  s.updateMatrixWorld(true);
  return { s, bomba, bicos };
}
const mundoDaInstancia = (im, i) => { const m = new THREE.Matrix4(); im.getMatrixAt(i, m); return m.premultiply(im.parent.matrixWorld); };

describe('instâncias rígidas (bicos)', () => {
  it('uma InstancedMesh por geometria+material; originais escondidas; matrizes iguais às das peças', () => {
    const { s, bicos } = montar();
    const I = new InstanciasRigidas(bicos, bicos[0].parent);
    expect(I.grupos.length).toBe(1);              // m1 (5 peças); a de m2 é única → fica como está
    expect(I.chamadasEconomizadas()).toBe(4 + 0);
    I.atualizar();
    for (const g of I.grupos) g.pecas.forEach((o, i) => { expect(o.visible).toBe(false); const a = mundoDaInstancia(g.im, i).elements, b = o.matrixWorld.elements; a.forEach((x, j) => expect(x).toBeCloseTo(b[j], 5)); });
    void s;
  });
  it('bico levado para a cena (mão/tanque) e movido: a instância acompanha', () => {
    const { s, bicos } = montar(); const I = new InstanciasRigidas(bicos, bicos[0].parent);
    I.atualizar(); const v0 = I.grupos[0].im.instanceMatrix.version;
    I.atualizar(); expect(I.grupos[0].im.instanceMatrix.version).toBe(v0);   // parado: não reenvia
    s.attach(bicos[1]); bicos[1].position.set(-4, 1, 7); s.updateMatrixWorld(true); I.atualizar();
    const g = I.grupos[0], i = g.pecas.findIndex((o) => o.parent === bicos[1]);
    const a = mundoDaInstancia(g.im, i).elements, b = g.pecas[i].matrixWorld.elements;
    a.forEach((x, j) => expect(x).toBeCloseTo(b[j], 5));
    expect(g.im.instanceMatrix.version).toBeGreaterThan(v0);   // reenviada à GPU
  });
  it('bico com pai escondido: instância some (escala zero)', () => {
    const { s, bicos } = montar(); const I = new InstanciasRigidas(bicos, bicos[0].parent);
    bicos[0].visible = false; s.updateMatrixWorld(true); I.atualizar();
    const g = I.grupos[0], i = g.pecas.findIndex((o) => o.parent === bicos[0]);
    const m = new THREE.Matrix4(); g.im.getMatrixAt(i, m);
    expect(m.elements.every((x, j) => (j === 15 ? x === 1 : x === 0))).toBe(true);
  });
  it('original mostrada, trocada ou fora da cena: desfaz e as originais voltam', () => {
    for (const f of [(o) => { o.visible = true; }, (o) => { o.material = new THREE.MeshBasicMaterial(); }, (o) => { o.parent.parent.remove(o.parent); }]) {
      const { s, bicos } = montar(); const I = new InstanciasRigidas(bicos, bicos[0].parent);
      const g = I.grupos[0]; f(g.pecas[1]); s.updateMatrixWorld(true); I.atualizar();
      expect(I.ativo).toBe(false);
      expect(g.im.parent).toBe(null);
      expect(g.pecas[0].visible).toBe(true);
    }
  });
});
