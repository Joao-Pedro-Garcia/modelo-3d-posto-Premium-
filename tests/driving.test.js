// Direção: câmbio com a mão (a marcha só entra quando a alavanca chega), ré e freio de mão.
import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { Driving } from '../src/systems/Driving.js';

function montar() {
  const d = Object.create(Driving.prototype);   // sem montar a interface (não há DOM no Node)
  const g = new THREE.Group();
  const pend = [];
  Object.assign(d, {
    engine: { camera: new THREE.PerspectiveCamera() }, ctx: { collision: { entries: [], refreshElement() {} } },
    player: {}, input: { keys: new Set(), clearActions() {} }, audio: {}, ui: { toast: (m) => d.toasts.push(m) }, toasts: [],
    touch: { gas: false, brake: false, left: false, right: false },
    // a cabine guarda o "fim do movimento da mão"; o teste decide quando a mão chega
    cockpit: { shift: (a, b, done) => pend.push(done), handbrake: (on, done) => pend.push(done), update() {}, glance: () => null },
    active: 'VEICULO_001', api: { group: g, wheels: [] }, g, yaw: 0, v: 0, gear: 1, steer: 0, camMode: 0, handbrake: false, shifting: false,
    spdEl: {}, gearEl: {}, box: { querySelector: () => ({ classList: { toggle() {} } }) },
  });
  d.maoChega = () => { while (pend.length) pend.shift()(); };
  return d;
}
const G = { R: 0, N: 1, 1: 2, 2: 3 };
const acelera = (d, seg) => { d.input.keys.add('KeyW'); for (let i = 0; i < seg / 0.05; i++) d.update(0.05); d.input.keys.delete('KeyW'); };

describe('direção — câmbio e freio de mão', () => {
  let d;
  beforeEach(() => { d = montar(); });

  it('a 1ª só entra quando a mão termina o movimento; antes disso o carro não anda', () => {
    d.shiftTo(G[1]);
    expect(d.gear).toBe(G.N);
    acelera(d, 1);
    expect(d.v).toBe(0);
    d.maoChega();
    expect(d.gear).toBe(G[1]);
    acelera(d, 1);
    expect(d.v).toBeGreaterThan(1);
  });
  it('não engata a ré com o carro andando', () => {
    d.shiftTo(G[1]); d.maoChega(); acelera(d, 2);
    d.shiftTo(G.R);
    expect(d.gear).toBe(G[1]);
    expect(d.toasts.length).toBe(1);
  });
  it('em ré o carro anda para trás', () => {
    d.shiftTo(G.R); d.maoChega(); acelera(d, 1.5);
    expect(d.v).toBeLessThan(-0.5);
  });
  it('com o freio de mão puxado o acelerador não move o carro', () => {
    d.shiftTo(G[1]); d.maoChega();
    d.toggleHandbrake(); d.maoChega();
    expect(d.handbrake).toBe(true);
    acelera(d, 2);
    expect(d.v).toBe(0);
    d.toggleHandbrake(); d.maoChega();
    acelera(d, 1);
    expect(d.v).toBeGreaterThan(1);
  });
  it('dirigir a SW4 gasta o combustível dela pelo caminho percorrido', () => {
    let gasto = 0;
    d.ctx.services = { fueling: { selfService: { consumir: (m) => (gasto += m) } } };
    d.shiftTo(G[1]); d.maoChega(); acelera(d, 3);
    const andou = Math.hypot(d.g.position.x, d.g.position.z);
    expect(andou).toBeGreaterThan(1);
    expect(gasto).toBeCloseTo(andou, 1);
  });
});
