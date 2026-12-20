// Varredura de um perfil (seção transversal) ao longo do contorno fechado da cobertura:
// usada para dar espessura real à testeira (face, retorno inferior e rufo).
import { describe, it, expect } from 'vitest';
import { sweepRing } from '../src/builders/sweep.js';

// quadrado 10 × 10 m centrado na origem, normais para fora
const quadrado = [[-5, -5, 0, -1], [5, -5, 0, -1], [5, -5, 1, 0], [5, 5, 1, 0], [5, 5, 0, 1], [-5, 5, 0, 1], [-5, 5, -1, 0], [-5, -5, -1, 0]];

describe('sweepRing', () => {
  it('face vertical do perfil: normais apontam para fora do contorno', () => {
    const g = sweepRing(quadrado, [[0, 0], [0, 1]]);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      // para fora = no mesmo sentido do vetor centro → ponto (vale também nas quinas)
      expect(p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i)).toBeGreaterThan(0);
      expect(Math.abs(n.getY(i))).toBeLessThan(1e-9);
    }
  });
  it('u da textura é o comprimento percorrido em metros (perímetro 40 m) e v vai de 0 a 1 pelo perfil', () => {
    const g = sweepRing(quadrado, [[0, 0], [0, 0.5], [0, 1]]);
    const uv = g.attributes.uv;
    let umax = 0, vmin = 1, vmax = 0;
    for (let i = 0; i < uv.count; i++) { umax = Math.max(umax, uv.getX(i)); vmin = Math.min(vmin, uv.getY(i)); vmax = Math.max(vmax, uv.getY(i)); }
    expect(umax).toBeCloseTo(40, 5); expect(vmin).toBe(0); expect(vmax).toBe(1);
  });
  it('o deslocamento n do perfil afasta a seção para fora (n = 0,2 → 5,2 m do centro)', () => {
    const g = sweepRing(quadrado, [[0.2, 0], [0.2, 1]]);
    const p = g.attributes.position;
    let xmax = 0; for (let i = 0; i < p.count; i++) xmax = Math.max(xmax, p.getX(i));
    expect(xmax).toBeCloseTo(5.2, 5);
  });
});
