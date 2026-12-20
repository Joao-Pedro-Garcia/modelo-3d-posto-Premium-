// Cabine: a mão termina a troca de marcha / freio de mão mesmo com a câmera de fora.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Cockpit } from '../src/systems/Cockpit.js';

function montar() {
  const c = new Cockpit();
  const api = { group: new THREE.Group(), glb: 6 };
  c.attach(api, 6);
  return c;
}
describe('cabine', () => {
  it('com a câmera de fora (cabine escondida), a troca de marcha termina', () => {
    const c = montar(); let ok = false;
    c.shift('N', '1', () => (ok = true));
    for (let i = 0; i < 60; i++) c.update(1 / 30, 0, false);
    expect(ok).toBe(true);
  });
  it('com a câmera de fora, o freio de mão é puxado e fica puxado', () => {
    const c = montar(); let ok = false;
    c.handbrake(true, () => (ok = true));
    for (let i = 0; i < 60; i++) c.update(1 / 30, 0, false);
    expect(ok).toBe(true);
    expect(c.freioAng).toBeCloseTo(0.42, 3);
  });
  it('a alavanca termina na posição da marcha engatada (1ª: esquerda e para a frente)', () => {
    const c = montar();
    c.shift('N', '1', () => {});
    for (let i = 0; i < 60; i++) c.update(1 / 30, 0, true);
    expect(c.gearPos.x).toBeLessThan(-0.04); expect(c.gearPos.y).toBeGreaterThan(0.04);
  });
});
