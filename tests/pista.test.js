// Pista (2ª passada): os construtores montam (sem GLB, peças de reserva) e nada afunda no piso.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { tampas_tanque, tampa_piso } from '../src/builders/site.js';
import { cones, extintor_carreta } from '../src/builders/building.js';
import { ELEMENTS } from '../src/config/station.config.js';

const ctx = { collider() {}, interact() {}, onUpdate() {}, services: {}, api: {}, collide: (m) => m };
const el = (id) => ELEMENTS.find((e) => e.id === id);
describe('pista', () => {
  for (const [id, fn] of [['TAMPAS_TANQUE_001', tampas_tanque], ['FOSSO_001', tampa_piso], ['CONES_001', cones], ['EXTINTOR_CARRETA_001', extintor_carreta]]) {
    it(`${id} monta acima do piso`, { timeout: 120000 }, () => {
      const g = fn(el(id), ctx);
      expect(g).toBeInstanceOf(THREE.Object3D);
      const bb = new THREE.Box3().setFromObject(g);
      expect(bb.min.y).toBeGreaterThanOrEqual(-0.001);
    });
  }
});
