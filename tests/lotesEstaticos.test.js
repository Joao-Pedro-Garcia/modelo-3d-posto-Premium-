// Lotes de peças paradas: mesmos triângulos em mundo, originais escondidas, e o lote se desfaz se algo mudar.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { LotesEstaticos } from '../src/core/LotesEstaticos.js';

function cena() {
  const s = new THREE.Scene();
  const mat = new THREE.MeshStandardMaterial({ color: 0x884422 });
  const outro = new THREE.MeshStandardMaterial({ color: 0x224488 });
  const el = (x, z, m = mat) => { const g = new THREE.Group(); g.position.set(x, 0, z); const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.5), m); c.position.y = 0.5; c.rotation.y = x; c.castShadow = true; g.add(c); s.add(g); return c; };
  const pecas = [el(1, 1), el(2, 1.5), el(3, 2), el(1.5, 3, outro), el(30, 30)];
  s.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  s.updateMatrixWorld(true);
  return { s, pecas, mat };
}
const triMundo = (o) => {
  const g = o.geometry, p = g.attributes.position, idx = g.index, out = [];
  for (let i = 0; i < (idx ? idx.count : p.count); i++) out.push(new THREE.Vector3().fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld));
  return out;
};

describe('lotes estáticos', () => {
  it('junta só o mesmo material na mesma célula; triângulos idênticos em mundo', () => {
    const { s, pecas } = cena();
    const L = new LotesEstaticos(s, { celula: 8 });
    const fontes = pecas.filter((o) => L.candidata(o)).map((o) => ({ o, id: 'x' }));
    expect(fontes.length).toBe(5);
    const st = L.montar(fontes);
    expect(st.lotes).toBe(1); expect(st.fontes).toBe(3);
    const lote = L.lotes[0].mesh; lote.updateMatrixWorld(true);
    const esperado = pecas.slice(0, 3).flatMap(triMundo), obtido = triMundo(lote);
    expect(obtido.length).toBe(esperado.length);
    for (let i = 0; i < obtido.length; i++) expect(obtido[i].distanceTo(esperado[i])).toBeLessThan(1e-5);
    expect(pecas.slice(0, 3).every((o) => o.visible === false)).toBe(true);
    expect(pecas[3].visible && pecas[4].visible).toBe(true);
    expect(lote.castShadow).toBe(true);
  });
  it('não aceita transparente (nem em uma face), sem escrita de profundidade ou espelhada', () => {
    const { s } = cena(); const L = new LotesEstaticos(s);
    const mk = (m, esc = 1) => { const o = new THREE.Mesh(new THREE.BoxGeometry(), m); o.scale.x = esc; s.add(o); o.updateMatrixWorld(true); return o; };
    expect(L.candidata(mk(new THREE.MeshStandardMaterial({ transparent: true })))).toBe(false);
    expect(L.candidata(mk(new THREE.MeshStandardMaterial({ depthWrite: false })))).toBe(false);
    expect(L.candidata(mk([new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial({ transparent: true })]))).toBe(false);
    expect(L.candidata(mk(new THREE.MeshStandardMaterial(), -1))).toBe(false);
    const inv = mk(new THREE.MeshStandardMaterial()); inv.visible = false;
    expect(L.candidata(inv)).toBe(false);
  });
  it('desfaz o lote quando uma original muda: pai escondido, removida, movida, material trocado ou mostrada', () => {
    const muda = [
      (o) => { o.parent.visible = false; },
      (o) => { o.parent.remove(o); },
      (o) => { o.parent.position.x += 1; o.parent.updateMatrix(); o.parent.updateMatrixWorld(true); },
      (o) => { o.material = new THREE.MeshBasicMaterial(); },
      (o) => { o.visible = true; },
      (o) => { o.geometry.attributes.position.needsUpdate = true; },   // vértices editados no lugar
    ];
    for (const f of muda) {
      const { s, pecas } = cena(); const L = new LotesEstaticos(s);
      L.montar(pecas.map((o) => ({ o, id: 'x' })));
      L.checar(); expect(L.lotes.length).toBe(1);   // nada mudou
      f(pecas[1]); L.checar();
      expect(L.lotes.length).toBe(0);
      expect(L.grupo.children.length).toBe(0);
      expect(pecas[0].visible && pecas[2].visible).toBe(true);   // as outras voltam a aparecer
    }
  });
  it('o lote não intercepta raios (clique e piso seguem nas originais)', () => {
    const { s, pecas } = cena(); const L = new LotesEstaticos(s);
    L.montar(pecas.map((o) => ({ o, id: 'x' })));
    const rc = new THREE.Raycaster(new THREE.Vector3(1, 5, 1), new THREE.Vector3(0, -1, 0));
    const hits = rc.intersectObject(s, true);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.object.name !== 'lote')).toBe(true);
  });
});

describe('lotes com malhas multimaterial (paredes)', () => {
  it('cada face vai para o lote do seu material; a parede original some só quando todas as faces foram para lotes', () => {
    const s = new THREE.Scene();
    const a = new THREE.MeshStandardMaterial({ color: 1 }), b = new THREE.MeshStandardMaterial({ color: 2 });
    const mk = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.2), [a, a, b, b, a, a]); m.position.x = x; s.add(m); return m; };
    const p1 = mk(0), p2 = mk(1.5);
    s.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); s.updateMatrixWorld(true);
    const L = new LotesEstaticos(s);
    expect(L.candidata(p1)).toBe(true);
    L.montar([p1, p2].map((o) => ({ o, id: 'P' })));
    expect(L.lotes.length).toBe(2);   // um lote por material
    expect(p1.visible || p2.visible).toBe(false);
    const n = L.lotes.reduce((t, r) => t + r.mesh.geometry.index.count, 0);
    expect(n).toBe(p1.geometry.index.count * 2);   // todos os triângulos das duas paredes
    // desfazer um lote desfaz o outro que divide paredes com ele (senão a face ficaria desenhada duas vezes)
    const L2 = new LotesEstaticos(s); p1.visible = p2.visible = true; L.desfazerTudo(); L2.montar([p1, p2].map((o) => ({ o, id: 'P' })));
    L2.desfazer(L2.lotes[0]);
    expect(L2.lotes.length).toBe(0); expect(L2.grupo.children.length).toBe(0);
    L2.montar([p1, p2].map((o) => ({ o, id: 'P' }))); L.lotes = L2.lotes; L.grupo = L2.grupo; L._regsDe = L2._regsDe;
    // mexer numa parede desfaz os dois lotes (ela está nos dois) e as duas voltam
    p1.position.x = 9; p1.updateMatrix(); p1.updateMatrixWorld(true); L.checar();
    expect(L.lotes.length).toBe(0);
    expect(p1.visible && p2.visible).toBe(true);
  });
  it('face sem par vira peça própria (a parede é escondida e nada some da imagem)', () => {
    const s = new THREE.Scene();
    const a = new THREE.MeshStandardMaterial(), unica = new THREE.MeshStandardMaterial({ color: 5 });
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(), [a, a, a, a, a, unica]); s.add(m1);
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(), a); m2.position.x = 2; s.add(m2);
    s.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); s.updateMatrixWorld(true);
    const L = new LotesEstaticos(s); L.montar([m1, m2].map((o) => ({ o, id: 'P' })));
    expect(m1.visible).toBe(false);
    expect(L.grupo.children.some((x) => x.material === unica)).toBe(true);
  });
});
