// Totem (pedido de 19/12): Gasolina Comum 6,39 em cima, Diesel S-10 6,68 embaixo, e o
// calibrador de coluna "praticamente colado" ao lado do totem, sem atravessar nada.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { totem, calibrador_coluna } from '../src/builders/forecourt.js';
import { ELEMENTS } from '../src/config/station.config.js';
import { FUELS } from '../src/config/fuels.config.js';

const ctx = { collider() {}, interact() {}, onUpdate() {}, services: {}, api: {}, collide: (m) => m, addRoomLight: (_n, l) => l };
const el = (id) => ELEMENTS.find((e) => e.id === id);
const preco = (id) => FUELS.find((f) => f.id === id).preco;
// caixa no plano (x, z) de um elemento girado 90° (largura w ao longo de z, profundidade d ao longo de x)
const caixa90 = (e, w = e.dims.w, d = e.dims.d) => ({ x0: e.pos[0] - d / 2, x1: e.pos[0] + d / 2, z0: e.pos[2] - w / 2, z1: e.pos[2] + w / 2 });
const cruza = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;

describe('totem', () => {
  it('altura pelas fotos 06/09: corpo ≈ 2,4 × a largura (antes 7,2 m, alto demais)', () => {
    const t = el('TOTEM_001');
    const corpo = t.dims.h - 0.45;
    expect(corpo / t.dims.w).toBeGreaterThan(2.2);
    expect(corpo / t.dims.w).toBeLessThan(2.6);
  });

  it('só dois preços no totem (sem o LED da V-Power)', { timeout: 120000 }, () => {
    const g = totem(el('TOTEM_001'), { ...ctx, api: {} });
    let n = 0;
    g.traverse((o) => { if (o.isMesh && o.material?.emissiveMap && o.geometry?.type === 'PlaneGeometry' && o.geometry.parameters.width < 1) n++; });
    expect(n).toBe(4);   // 2 linhas × 2 faces
  });

  it('preços informados pelo proprietário', () => {
    expect(preco('gasolina_comum')).toBe(6.39);
    expect(preco('diesel_s10')).toBe(6.68);
  });

  it('Gasolina Comum em cima e Diesel S-10 embaixo', { timeout: 120000 }, () => {
    const c = { ...ctx, api: {} };
    const g = totem(el('TOTEM_001'), c);
    expect(g).toBeInstanceOf(THREE.Object3D);
    // os LEDs de preço são planos 0,42·w × 0,5 com textura dinâmica; ordem pela altura
    const leds = [];
    g.traverse((o) => { if (o.isMesh && o.material?.emissiveMap && o.geometry?.parameters?.height === 0.36) leds.push(o); });
    const alturas = [...new Set(leds.map((o) => o.position.y))].sort((a, b) => b - a);
    expect(alturas.length).toBe(2);
    // a 1ª linha (mais alta) desenha 6,39 e a 2ª 6,68: o construtor associa por combustível
    const fonte = String(totem);
    expect(fonte.indexOf("fuel: 'gasolina_comum'")).toBeLessThan(fonte.indexOf("fuel: 'diesel_s10'"));
    expect(fonte).toMatch(/linhas: \[2\.70, 2\.24\]/);
  });
});

describe('calibrador ao lado do totem', () => {
  const t = el('TOTEM_001'), cal = el('CALIBRADOR_TOTEM_001'), placa = el('PLACA_SAIDA_001'), base = el('BASE_TOTEM_001');

  it('existe e fica a no máximo 5 cm do totem, sem encostar dentro dele', () => {
    expect(cal).toBeTruthy();
    const T = caixa90(t, t.dims.w + 0.05, t.dims.d + 0.02);   // com os perfis de alumínio
    const C = caixa90(cal);
    expect(cruza(T, C)).toBe(false);
    const folga = C.z0 - T.z1;
    expect(folga).toBeGreaterThan(0);
    expect(folga).toBeLessThan(0.05);
  });

  it('não atravessa a placa de saída e fica em cima da base zebrada', () => {
    const C = caixa90(cal);
    const P = caixa90(placa, placa.dims.w, 0.06);
    expect(cruza(C, P)).toBe(false);
    const B = caixa90(base);
    expect(C.x0).toBeGreaterThanOrEqual(B.x0); expect(C.x1).toBeLessThanOrEqual(B.x1);
    expect(C.z0).toBeGreaterThanOrEqual(B.z0); expect(C.z1).toBeLessThanOrEqual(B.z1);
    expect(cal.pos[1]).toBe(base.dims.h);   // apoiado no topo da base (0,45 m)
  });

  it('o construtor monta e publica o LCD', { timeout: 120000 }, () => {
    const c = { ...ctx, api: {} };
    const g = calibrador_coluna(cal, c);
    expect(g).toBeInstanceOf(THREE.Object3D);
    expect(typeof c.api.CALIBRADOR_TOTEM_001.mostrar).toBe('function');
    const bb = new THREE.Box3().setFromObject(g);
    expect(bb.min.y).toBeGreaterThanOrEqual(-0.001);
  });
});
