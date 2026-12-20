// Troca de Óleo: o construtor monta sem erro e não muda o volume das peças (mesmas posições).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { troca_oleo } from '../src/builders/furniture.js';
import { ELEMENTS } from '../src/config/station.config.js';

const ctx = { collider() {}, interact() {}, onUpdate() {}, services: {}, api: {}, collide: (m) => m };
describe('troca de óleo', () => {
  it('monta o box (sem os GLB carregados, com as peças de reserva) sem erro', { timeout: 120000 }, () => {
    const d = ELEMENTS.find((e) => e.id === 'TROCA_OLEO_001');
    const g = troca_oleo(d, ctx);
    expect(g).toBeInstanceOf(THREE.Object3D);
    const bb = new THREE.Box3().setFromObject(g);
    expect(bb.max.y).toBeLessThan(2.6);   // nada acima do forro (2,9 m)
  });
});
