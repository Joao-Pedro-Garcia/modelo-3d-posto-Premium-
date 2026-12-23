import { describe, it, expect } from 'vitest';
import { ResolucaoAutomatica } from '../src/core/ResolucaoAutomatica.js';
import { decodificar } from '../src/core/Reflexos.js';
// aparelho de mentira: ms(razao) por quadro
function rodar(ms, segundos = 40, op = {}) { const a = new ResolucaoAutomatica({ aplicar: () => {}, ...op }); let t = 0; while (t < segundos * 1000) { const d = ms(a.razao); t += d; a.quadro(t, d); } return a; }
describe('resolução automática', () => {
  it('peso no processador: sobe até o máximo da tela', () => { expect(rodar(() => 50, 40, { maximo: 2.75 }).razao).toBe(2.5); });
  it('peso nos pixels: para onde ainda cabe em ~30 quadros/s', () => { const r = rodar((x) => 8 + 9 * x * x).razao; expect(r).toBeGreaterThanOrEqual(1.25); expect(r).toBeLessThanOrEqual(1.75); });
  it('muito lento por causa dos pixels: desce', () => { expect(rodar((x) => 10 + 60 * x * x, 60).razao).toBe(0.8); });
  it('não fica trocando sem parar', () => { let n = 0; rodar((x) => 8 + 9 * x * x, 60, { aplicar: () => n++ }); expect(n).toBeLessThan(12); });
});
describe('reflexo pronto', () => {
  it('desfaz as diferenças de cada cor, com alfa 1', () => {
    const v = [[5, 300, 65000, 2], [1, 1, 1, 0], [9, 8, 7, 6]], n = 4, b = new Uint8Array(n * 6);
    v.forEach((p, c) => { let a = 0; p.forEach((x, i) => { const d = (x - a) & 0xffff; a = x; b[c * n + i] = d & 255; b[n * 3 + c * n + i] = d >> 8; }); });
    const o = decodificar(b); for (let i = 0; i < n; i++) expect([...o.slice(i * 4, i * 4 + 4)]).toEqual([v[0][i], v[1][i], v[2][i], 0x3c00]);
  });
});
