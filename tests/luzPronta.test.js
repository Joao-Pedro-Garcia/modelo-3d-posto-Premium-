import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { luzNoPonto, fatorRetangulo, recortado, comLuzPronta, LuzPronta } from '../src/core/LuzPronta.js';
const teto = { cor: [1, 1, 1], cantos: [[1, 3, 1], [-1, 3, 1], [-1, 3, -1], [1, 3, -1]] };
const orientado = (L, p) => { const e = new Float32Array(18); luzNoPonto([L], ...p, e); return e; };
describe('luz pronta', () => {
  // luminária 2×2 m a 2 m de altura: fator de forma exato de um ponto sob o centro ≈ 0,2395 × 4 quadrantes... conferido por integração
  it('bate com a integração numérica da luminária', () => {
    let s = 0; const n = 200, da = (2 / n) ** 2; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = -1 + (i + 0.5) * 2 / n, z = -1 + (j + 0.5) * 2 / n, d2 = x * x + z * z + 4; s += (2 * 2) / (d2 * d2) * da / Math.PI; }
    const a = orientado(teto, [0, 1, 0]), b = orientado({ ...teto, cantos: [...teto.cantos].reverse() }, [0, 1, 0]), e = a[6] ? a : b;
    expect(e[6]).toBeGreaterThan(s * 0.9); expect(e[6]).toBeLessThan(s * 1.1);        // para cima
    expect(e[9]).toBeLessThan(e[6] * 0.15);                                           // para baixo: quase nada
    expect(e[0]).toBeCloseTo(e[3], 5); expect(a[6] > 0 !== b[6] > 0).toBe(true);     // simétrico; só um lado ilumina
  });
  it('atrás da luminária não chega luz', () => { const F = [0, 0, 0]; const x = fatorRetangulo(teto.cantos, 0, 1, 0, F), y = fatorRetangulo(teto.cantos, 0, 5, 0, F); expect(x).toBe(!y); expect(recortado(0.1, -1)).toBe(0); });
  it('recolher tira só luminárias e pontuais do cálculo ao vivo; aplicar entra no programa', () => {
    const c = new THREE.Scene(), r = new THREE.RectAreaLight(), p = new THREE.PointLight(), s = new THREE.DirectionalLight(), m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); c.add(r, p, s, m);
    const l = new LuzPronta(c); l.recolher(); expect([r, p, s].map((o) => o.layers.mask)).toEqual([0, 0, 1]); expect(l.acesas().length).toBe(2);
    l.aplicar(); const sh = { uniforms: {}, fragmentShader: THREE.ShaderLib.physical.fragmentShader, vertexShader: '' }; m.material.onBeforeCompile(sh); expect(sh.uniforms.tLuz).toBe(l.uni.tLuz); expect(sh.fragmentShader).toContain('irradiance += PI'); expect(m.material.customProgramCacheKey()).toContain('|luzpronta');
    expect(comLuzPronta('x')).toBe('x');
  });
});
