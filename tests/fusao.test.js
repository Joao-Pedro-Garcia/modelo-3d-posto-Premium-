import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TabelaMateriais } from '../src/core/TabelaMateriais.js';
import { Fusao } from '../src/core/Fusao.js';
import { aparece } from '../src/core/Mesclagem.js';

async function carro() {
  const cena = new THREE.Scene(), g = new THREE.Group(), roda = new THREE.Group(); cena.add(g); g.userData.interact = {};
  const caixa = new THREE.BoxGeometry(1, 1, 1), M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 });
  const p = [0xff0000, 0x00ff00, 0x0000ff].map((c, i) => { const m = new THREE.Mesh(caixa, M(c)); m.position.x = i * 2; (i === 2 ? roda : g).add(m); return m; }); g.add(roda);
  const tab = new TabelaMateriais(), f = new Fusao(tab); await f.fundir(g, 'carro', { soRigidos: false });
  return { cena, g, roda, p, tab, f };
}
describe('fusão de conjuntos', () => {
  it('três materiais viram uma malha, com os mesmos vértices no lugar certo e a cor de cada um', async () => {
    const { p, f, tab } = await carro(); expect(f.conjuntos.length).toBe(1);
    const m = f.conjuntos[0].malhas; expect(m.length).toBe(1); expect(p.every((o) => o.visible === false && aparece(o))).toBe(true);
    const a = m[0].geometry.attributes; expect(a.position.count).toBe(72); m[0].geometry.computeBoundingBox(); expect(m[0].geometry.boundingBox.max.x).toBeCloseTo(4.5);
    const linhas = [0, 24, 48].map((i) => a.aMat.getX(i)); expect(new Set(linhas).size).toBe(3);
    linhas.forEach((l, i) => expect([...tab.dados.slice(l * 16, l * 16 + 3)].map(Math.round)).toEqual([+(i === 0), +(i === 1), +(i === 2)]));
  });
  it('andar com o carro inteiro não desfaz', async () => { const { g, f } = await carro(); g.position.x = 9; f.checar(); expect(f.conjuntos.length).toBe(1); });
  it('peça que se move dentro do carro desfaz', async () => { const { roda, p, f } = await carro(); roda.rotation.z = 1; f.checar(); expect(f.conjuntos.length).toBe(0); expect(p.every((o) => o.visible)).toBe(true); });
  it('jogo esconde uma peça: ela some e as outras voltam', async () => { const { p, f, g } = await carro(); p[1].visible = false; f.checar(); expect(p.map((o) => o.visible)).toEqual([true, false, true]); expect(g.children.some((o) => o.userData.fundida)).toBe(false); });
  it('jogo mostra uma peça: conjunto desfeito, tudo visível', async () => { const { p, f } = await carro(); p[0].visible = true; f.checar(); expect(p.every((o) => o.visible)).toBe(true); expect(f.conjuntos.length).toBe(0); });
  it('cor mudada depois aparece na tabela', async () => { const { p, tab } = await carro(); p[0].material.color.setRGB(0.5, 0.25, 1); for (let i = 0; i < 3; i++) tab.sincronizar(); const l = tab.linha(p[0].material); expect([...tab.dados.slice(l * 16, l * 16 + 3)]).toEqual([0.5, 0.25, 1]); });
});
