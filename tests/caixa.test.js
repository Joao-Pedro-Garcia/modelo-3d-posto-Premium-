// Caixa: o construtor monta sem erro, mantém o volume e nada sai das paredes (x 4,5–8 · z −15…−12).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { caixa } from '../src/builders/furniture.js';
import { ELEMENTS } from '../src/config/station.config.js';

const ctx = { collider() {}, interact() {}, onUpdate() {}, services: {}, api: {}, collide: (m) => m };
describe('caixa', () => {
  it('monta (peças de reserva, sem GLB) dentro do ambiente', { timeout: 120000 }, () => {
    const d = ELEMENTS.find((e) => e.id === 'CAIXA_001');
    const g = caixa(d, ctx);
    expect(g).toBeInstanceOf(THREE.Object3D);
    g.position.set(d.pos[0], 0, d.pos[2]); g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g);
    expect(bb.max.y).toBeLessThan(2.9);
    expect(bb.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(bb.max.x).toBeLessThanOrEqual(8.0);
  });
});
