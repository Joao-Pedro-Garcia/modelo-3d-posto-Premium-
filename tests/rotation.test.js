// Rotatividade: fila de modelos e trajetos de chegada/saída das vagas 2–6.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Rotation } from '../src/systems/Rotation.js';
import { ELEMENTS, SITE, ilhaPonto } from '../src/config/station.config.js';

function montar() {
  localStorage.clear();
  const base = new Map(ELEMENTS.map((d) => [d.id, structuredClone(d)]));
  const app = { ctx: { api: {} }, registry: { baseDef: (id) => base.get(id), def: (id) => base.get(id), objects: new Map() }, fueling: { findPump: () => 'BOMBA_001' } };
  return { r: new Rotation(app), base };
}
const POPULARES = [7, 8, 9, 10, 11];

describe('rotatividade — fila de modelos', () => {
  it('as 5 primeiras trocas trazem os 5 populares, sem repetir', () => {
    const { r } = montar();
    const vindos = [1, 2, 3, 4, 5].map(() => r.proximo().glb);
    expect([...vindos].sort((a, b) => a - b)).toEqual(POPULARES);
  });
  it('nunca traz um modelo que já está estacionado no pátio', () => {
    const { r, base } = montar();
    for (let k = 0; k < 40; k++) {
      const noPatio = new Set(r.vagas.map((v) => base.get(v.id).dims.glb));
      const m = r.proximo();
      expect(noPatio.has(m.glb)).toBe(false);
      // estaciona na vaga que "abriu" (gira pelas vagas)
      base.get(r.vagas[k % r.vagas.length].id).dims.glb = m.glb;
    }
  });
});

describe('rotatividade — trajetos', () => {
  const { r } = montar();
  // obstáculos: ilhas (5,0 × 1,25 m, giradas no eixo N–S) e a loja/escritório ao norte
  const ilhas = SITE.ilhas.pontos.map(([x, z]) => ({ x0: x - 0.7, x1: x + 0.7, z0: z - 2.6, z1: z + 2.6 }));
  const R_CARRO = 0.9;   // meia largura de um carro de passeio + folga
  const dentro = (p, b, m) => p.x > b.x0 - m && p.x < b.x1 + m && p.z > b.z0 - m && p.z < b.z1 + m;

  for (const v of r.vagas) for (const entrando of [true, false]) {
    it(`vaga ${v.pos} (${entrando ? 'chegada' : 'saída'}): termina/começa na vaga e na avenida, sem passar por cima das ilhas`, () => {
      const pts = r.caminho(v, entrando);
      const naVaga = entrando ? pts[pts.length - 1] : pts[0];
      const naRua = entrando ? pts[0] : pts[pts.length - 1];
      expect(naVaga.x).toBeCloseTo(v.home.x, 5); expect(naVaga.z).toBeCloseTo(v.home.y, 5);
      expect(naRua.z).toBeGreaterThan(SITE.avenida.pista1[0]);        // na pista da avenida
      const curva = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      for (let i = 0; i <= 400; i++) {
        const p = curva.getPointAt(i / 400);
        for (const b of ilhas) expect(dentro(p, b, R_CARRO), `ponto ${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBe(false);
        expect(p.z).toBeGreaterThan(SITE.alaA.zFachada + 1.0);           // não entra na loja
        if (p.x > SITE.alaB.x0 - 1) expect(p.z).toBeGreaterThan(SITE.alaB.z1 + 1.0);   // nem no escritório
      }
    });
  }
  it('a vaga de frente para o norte chega de frente para o norte (sem dar ré)', () => {
    const v = r.vagas.find((x) => x.norte);
    const c = new THREE.CatmullRomCurve3(r.caminho(v, true), false, 'centripetal', 0.5);
    expect(c.getTangentAt(1).z).toBeLessThan(-0.95);
  });
  it('a vaga de frente para o sul chega de frente para o sul', () => {
    const v = r.vagas.find((x) => !x.norte);
    const c = new THREE.CatmullRomCurve3(r.caminho(v, true), false, 'centripetal', 0.5);
    expect(c.getTangentAt(1).z).toBeGreaterThan(0.95);
  });
  // carros parados nas outras vagas (inclusive a SW4 da posição 1): 2,0 × 4,6 m
  const vagasTodas = SITE.ilhas.pontos.flatMap(([ix, iz]) => [-1, 1].map((l) => ({ x: ix + l * 2.6, z: iz - 0.2 })));
  for (const v of r.vagas) for (const entrando of [true, false]) {
    it(`vaga ${v.pos} (${entrando ? 'chegada' : 'saída'}): não atravessa os carros parados nas outras vagas`, () => {
      const outros = vagasTodas.filter((q) => Math.hypot(q.x - v.home.x, q.z - v.home.y) > 0.5).map((q) => ({ x0: q.x - 1.0, x1: q.x + 1.0, z0: q.z - 2.3, z1: q.z + 2.3 }));
      const curva = new THREE.CatmullRomCurve3(r.caminho(v, entrando), false, 'centripetal', 0.5);
      for (let i = 0; i <= 400; i++) {
        const p = curva.getPointAt(i / 400);
        for (const b of outros) expect(dentro(p, b, R_CARRO), `vaga ${v.pos} ponto ${p.x.toFixed(2)},${p.z.toFixed(2)} sobre o carro em x=${((b.x0 + b.x1) / 2).toFixed(1)}`).toBe(false);
      }
    });
  }
  for (const v of r.vagas) it(`vaga ${v.pos}: os últimos 2,5 m da chegada são retos, alinhados com a vaga`, () => {
    const c = new THREE.CatmullRomCurve3(r.caminho(v, true), false, 'centripetal', 0.5);
    const L = c.getLength();
    for (let d = 0; d <= 2.5; d += 0.25) expect(Math.abs(c.getPointAt(1 - d / L).x - v.home.x)).toBeLessThan(0.12);
  });
  void ilhaPonto;
});
