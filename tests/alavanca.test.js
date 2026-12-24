import { describe, it, expect } from 'vitest';
import { trilho, marchaEm, Cockpit } from '../src/systems/Cockpit.js';
import * as THREE from 'three';
const levar = (de, para, semRe) => { let p = de; for (let i = 0; i < 12; i++) p = trilho(p, para, semRe); return p; };
describe('alavanca em H arrastada', () => {
  it('chega em cada marcha saindo do ponto morto', () => { for (const [m, x, y] of [['1', -0.055, 0.05], ['2', -0.055, -0.05], ['3', 0, 0.05], ['4', 0, -0.05], ['5', 0.055, 0.05], ['R', 0.055, -0.05]]) expect(marchaEm(...levar([0, 0], [x, y]))).toBe(m); });
  it('de lado não sai da marcha: precisa passar pelo meio', () => { const p = levar([-0.055, 0.05], [0.055, 0.05]); expect(marchaEm(...p)).toBe('1'); expect(marchaEm(...levar(levar(p, [-0.055, 0]), [0.055, 0.05]))).toBe('5'); });
  it('andando, a ré não entra', () => { expect(marchaEm(...levar([0, 0], [0.055, -0.05], true))).toBe('N'); });
  it('soltar no meio do caminho completa ou volta ao ponto morto', () => {
    const c = new Cockpit(); c.attach({ group: new THREE.Group() }, 6); c.segurarCambio(); c.moverCambio(-0.055, 0); c.moverCambio(-0.055, 0.034); expect(c.soltarCambio()).toBe('1');
    for (let i = 0; i < 60; i++) c.update(1 / 30, 0, false); expect(c.gearPos.y).toBeCloseTo(0.05, 3); expect(c.livre).toBe(null);
    c.segurarCambio(); c.moverCambio(-0.055, 0.02); expect(c.soltarCambio()).toBe('N');
  });
});
