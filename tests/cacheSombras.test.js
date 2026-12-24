// Cache do mapa de sombra: quem muda vira dinâmico e o cache estático é refeito sem ele.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { assinatura, VigiaSombras, CAMADA_ESTATICA, CAMADA_DINAMICA } from '../src/core/CacheSombras.js';

function cena() {
  const s = new THREE.Scene();
  const mk = (n) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); m.name = n; m.castShadow = true; s.add(m); return m; };
  const a = mk('a'), b = mk('b'), sem = mk('sem'); sem.castShadow = false;
  s.updateMatrixWorld(true);
  return { s, a, b, sem };
}
const estatica = (o) => o.layers.isEnabled(CAMADA_ESTATICA) && !o.layers.isEnabled(CAMADA_DINAMICA);
const dinamica = (o) => o.layers.isEnabled(CAMADA_DINAMICA) && !o.layers.isEnabled(CAMADA_ESTATICA);

describe('cache de sombras', () => {
  it('1º quadro assa tudo como estático; quadro parado não refaz nem redesenha', () => {
    const { s, a, b, sem } = cena(); const v = new VigiaSombras();
    expect(v.varrer(s)).toEqual({ refazer: true, mexeu: false });
    expect(estatica(a) && estatica(b)).toBe(true);
    expect(sem.layers.isEnabled(CAMADA_ESTATICA)).toBe(false);
    expect(v.varrer(s)).toEqual({ refazer: false, mexeu: false });
  });
  it('objeto que se move vira dinâmico e força refazer o cache uma vez', () => {
    const { s, a, b } = cena(); const v = new VigiaSombras(); v.varrer(s);
    a.position.x = 2; s.updateMatrixWorld(true);
    expect(v.varrer(s)).toEqual({ refazer: true, mexeu: true });
    expect(dinamica(a) && estatica(b)).toBe(true);
    a.position.x = 3; s.updateMatrixWorld(true);
    expect(v.varrer(s)).toEqual({ refazer: false, mexeu: true });
    expect(v.varrer(s)).toEqual({ refazer: false, mexeu: false });
  });
  it('estático que some (invisível, removido ou sem sombra) refaz o cache', () => {
    for (const sumir of [(o) => { o.visible = false; }, (o) => o.parent.remove(o), (o) => { o.castShadow = false; }]) {
      const { s, a } = cena(); const v = new VigiaSombras(); v.varrer(s);
      sumir(a);
      expect(v.varrer(s).refazer).toBe(true);
    }
  });
  it('pai invisível esconde o filho', () => {
    const { s, a } = cena(); const g = new THREE.Group(); s.add(g); g.attach(a); const v = new VigiaSombras(); v.varrer(s);
    g.visible = false;
    expect(v.varrer(s).refazer).toBe(true);
  });
  it('objeto novo depois do cache entra como dinâmico, sem refazer', () => {
    const { s } = cena(); const v = new VigiaSombras(); v.varrer(s);
    const n = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); n.castShadow = true; s.add(n); s.updateMatrixWorld(true);
    expect(v.varrer(s)).toEqual({ refazer: false, mexeu: true });
    expect(dinamica(n)).toBe(true);
  });
  it('troca de geometria, de material ou vértices editados contam como mudança', () => {
    const muda = [(o) => { o.geometry = new THREE.SphereGeometry(); }, (o) => { o.material = new THREE.MeshBasicMaterial(); }, (o) => { o.geometry.attributes.position.needsUpdate = true; }, (o) => { o.material.visible = false; }];
    for (const f of muda) {
      const { s, a } = cena(); const v = new VigiaSombras(); v.varrer(s);
      f(a);
      expect(v.varrer(s).refazer).toBe(true);
    }
  });
  it('malha com esqueleto é sempre dinâmica', () => {
    const { s } = cena();
    const sk = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); sk.castShadow = true; s.add(sk); s.updateMatrixWorld(true);
    const v = new VigiaSombras(); v.varrer(s);
    expect(dinamica(sk)).toBe(true);
    expect(v.varrer(s).mexeu).toBe(true);
  });
  it('mantém as camadas da câmera (camada 0) intactas', () => {
    const { s, a } = cena(); const v = new VigiaSombras(); v.varrer(s);
    expect(a.layers.isEnabled(0)).toBe(true);
  });
});

describe('assinatura da luz', () => {
  it('foco parado não parece ter mudado (antes refazia a sombra do posto inteiro à noite)', () => {
    const l = new THREE.SpotLight(0xffffff, 40, 16, 1.2), v = new Float64Array(46).fill(NaN); l.updateMatrixWorld(); l.target.updateMatrixWorld();
    expect(assinatura(l, v)).toBe(true); expect(assinatura(l, v)).toBe(false); l.position.x = 1; l.updateMatrixWorld(); expect(assinatura(l, v)).toBe(true);
  });
});
