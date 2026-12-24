import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { DetalheDistancia, indiceSoldado } from '../src/core/DetalheDistancia.js';
describe('detalhe conforme a distância', () => {
  const montar = async (geo) => { const c = new THREE.Scene(), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial()); c.add(m); const d = new DetalheDistancia(); await d.preparar(c); const cam = new THREE.PerspectiveCamera(60, 1); c.add(cam); const em = (z) => { cam.position.z = z; c.updateMatrixWorld(true); d.atualizar(cam, 1000); return m.geometry.index?.count ?? m.geometry.attributes.position.count; }; return { d, m, em }; };
  it('de perto completo, longe menos; volta ao completo ao chegar perto', async () => {
    const g = new THREE.SphereGeometry(0.5, 64, 48), { m, em } = await montar(g); const n = g.index.count;
    expect(em(0.6)).toBe(n); expect(m.geometry).toBe(g); const a = em(8), b = em(60); expect(a).toBeLessThan(n * 0.7); expect(b).toBeLessThan(a); expect(em(0.6)).toBe(n);
  });
  it('o erro prometido é menor que um ponto da tela', async () => { const { d } = await montar(new THREE.SphereGeometry(0.5, 64, 48)); const { niveis } = d.itens[0]; for (const l of niveis.slice(1)) { const p = l.geo.attributes.position, i = l.geo.index, v = [0, 1, 2].map(() => new THREE.Vector3()); let pior = 0; for (let t = 0; t < i.count; t += 3) { v.forEach((x, k) => x.fromBufferAttribute(p, i.getX(t + k))); pior = Math.max(pior, 0.5 - v[0].add(v[1]).add(v[2]).divideScalar(3).length()); } expect(pior).toBeLessThan(l.erro * 2.5 + 0.0015); } });
  it('clique acerta o modelo completo mesmo de longe', async () => { const g = new THREE.SphereGeometry(0.5, 64, 48), { m, em } = await montar(g); const tiro = () => new THREE.Raycaster(new THREE.Vector3(0.21, 0.13, 5), new THREE.Vector3(0, 0, -1)).intersectObject(m)[0].distance; em(0.6); const a = tiro(); em(60); expect(m.geometry).not.toBe(g); expect(tiro()).toBe(a); expect(m.geometry).not.toBe(g); });
  it('malha sem índice é soldada pelos vértices iguais', () => { const g = new THREE.BoxGeometry().toNonIndexed(), i = indiceSoldado(g); expect(new Set(i).size).toBe(24); });
  it('jogo trocou a forma: respeita', async () => { const { d, m, em } = await montar(new THREE.SphereGeometry(0.5, 64, 48)); em(60); const nova = new THREE.BoxGeometry(); m.geometry = nova; em(60); expect(m.geometry).toBe(nova); expect(d.itens.length).toBe(0); });
});
