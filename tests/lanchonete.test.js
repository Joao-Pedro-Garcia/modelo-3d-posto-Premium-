// Lanchonete: pedido → preparo à vista (passos da atendente) → servido no balcão → comer/beber.
import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { Lanchonete, LUGARES, noMundo } from '../src/systems/Lanchonete.js';
import { SALGADOS, CAFE } from '../src/config/shop.config.js';

function falsaAtendente(log) {
  const group = new THREE.Group();
  const braco = { r: { alvo: new THREE.Vector3() }, l: { alvo: new THREE.Vector3() } };
  return {
    group, braco,
    andarPara(p, cb, rumo) { log.push(['andar', p[0].clone(), rumo]); group.position.copy(p[0]); if (rumo != null) group.rotation.y = rumo; cb(); },
    virar() {}, olhar(p) { log.push(['olhar', p && p.clone()]); },
    alcancar(s, alvo) { braco[s].alvo.copy(alvo); log.push(['mao', s, alvo.clone()]); },
    segurar(s, o) { log.push(['segurar', s, o.name]); braco[s].obj = o; }, largar(s) { const o = braco[s].obj; braco[s].obj = null; log.push(['largar', s]); return o; },
    garra() {}, soltarBraco() {},
  };
}
function montar() {
  const log = [];
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(); cam.position.set(-10.2, 1.77, -15); scene.add(cam); cam.updateMatrixWorld(true);
  const tirados = [], porta = [], brews = [], carrinho = [], toasts = [];
  const ctx = {
    services: {}, interactables: [],
    api: {
      ATENDENTE_001: falsaAtendente(log),
      CAFE_ATEND_001: { porta: (a) => porta.push(a), portaMundo: () => new THREE.Vector3(-9.2, 1.2, -16), tirar: (m) => { tirados.push(m); return new THREE.Vector3(-9.3, 1.2, -16); } },
      CAFE_MAQUINA_001: { brew: (s, cb, o) => { brews.push(o); cb(); return true; } },
    },
  };
  const app = { ctx, ui: { toast: (t) => toasts.push(t), menu: () => {} }, audio: {}, shop: { add: (i) => carrinho.push(i) }, engine: { camera: cam } };
  const l = new Lanchonete(app); l.init(scene);
  const rodar = (seg) => { for (let t = 0; t < seg; t += 1 / 30) { l.update(1 / 30); cam.updateMatrixWorld(true); } };
  return { l, log, tirados, porta, brews, carrinho, toasts, ctx, rodar };
}

describe('lanchonete', () => {
  let M;
  beforeEach(() => { M = montar(); });

  it('lugares de trabalho ficam no corredor entre o balcão e a bancada da máquina', () => {
    const L = LUGARES();
    for (const k of ['vitrine', 'balcao', 'maquina', 'apoio']) {
      expect(L[k].x).toBeGreaterThan(-9.14);     // atrás do balcão de atendimento (face traseira x −9,14)
      expect(L[k].x).toBeLessThan(-8.2);         // à frente da bancada de apoio (face x −8,2)
    }
    expect(L.servirA.y).toBeCloseTo(0.15 + 1.0, 3);   // tampo do balcão
    expect(noMundo('CAFE_ATEND_001', 0, 0, 0).z).toBeCloseTo(-15.6, 5);
  });

  it('pão de queijo: entra no carrinho, abre a estufa, tira 4 unidades, fecha e serve no balcão', () => {
    const pq = SALGADOS.find((s) => s.id === 'pao_queijo');
    M.l.pedir({ ...pq, tipo: 'salgado' });
    expect(M.carrinho.map((c) => c.id)).toEqual(['pao_queijo']);
    M.rodar(60);
    expect(M.tirados).toEqual(['pao_queijo', 'pao_queijo', 'pao_queijo', 'pao_queijo']);
    expect(M.porta).toEqual([true, false]);
    const s = M.l.servidos[0];
    expect(s).toBeTruthy();
    expect(s.obj.children.filter((c) => c.name === 'pao_queijo').length).toBe(4);
    const pos = s.obj.getWorldPosition(new THREE.Vector3());
    expect(pos.distanceTo(LUGARES().servirA)).toBeLessThan(0.01);
    expect(M.ctx.interactables.some((e) => e.obj === s.obj && /Comer/.test(e.label()))).toBe(true);
  });

  it('comer: cada unidade passa pelas mordidas e some; a louça vai para a pia', () => {
    const cx = SALGADOS.find((s) => s.id === 'coxinha');
    M.l.pedir({ ...cx, tipo: 'salgado' });
    M.rodar(60);
    const s = M.l.servidos[0];
    M.l.consumir(s);
    M.rodar(12);
    expect(M.l.comendo).toBe(null);
    expect(s.obj.children.filter((c) => c.name === 'coxinha').length).toBe(0);
    expect(M.ctx.interactables.some((e) => e.obj === s.obj)).toBe(false);
    M.rodar(40);                      // recolhe depois de 8 s
    expect(s.obj.parent).toBe(null);
  });

  it('cappuccino: extração sem a xícara da máquina, leite vaporizado, servido com pires; beber esvazia', () => {
    const cp = CAFE.find((c) => c.id === 'cappuccino');
    M.l.pedir({ ...cp, tipo: 'cafe' });
    M.rodar(60);
    expect(M.brews[0]).toMatchObject({ semXicara: true });
    expect(M.log.some((x) => x[0] === 'segurar' && x[2] === 'jarra_leite')).toBe(true);
    const s = M.l.servidos[0];
    expect(s.obj.name).toBe('pires_g');
    expect(s.liquido).toBeTruthy();
    expect(M.ctx.interactables.some((e) => e.obj === s.obj && /Beber/.test(e.label()))).toBe(true);
    M.l.consumir(s);
    M.rodar(12);
    expect(M.l.comendo).toBe(null);
    expect(s.liquido.visible).toBe(false);
  });

  it('fila: dois pedidos são feitos um depois do outro', () => {
    M.l.pedir({ ...SALGADOS.find((s) => s.id === 'esfiha'), tipo: 'salgado' });
    M.l.pedir({ ...CAFE.find((c) => c.id === 'espresso'), tipo: 'cafe' });
    M.rodar(5);
    expect(M.l.fila.length).toBe(1);
    M.rodar(80);
    expect(M.l.servidos.length).toBe(2);
    expect(M.l.servidos.map((s) => s.it.id).sort()).toEqual(['esfiha', 'espresso']);
  });
});

describe('lanchonete — café com leite no copo de vidro', () => {
  it('a coluna de café dentro do copo fica na altura do nível (não cresce depois de servido)', () => {
    const M = montar();
    const cl = CAFE.find((c) => c.id === 'cafe_leite');
    M.l.pedir({ ...cl, tipo: 'cafe' });
    M.rodar(70);
    const s = M.l.servidos[0];
    const corpo = s.recipiente.children.find((c) => c.geometry?.type === 'CylinderGeometry');
    expect(corpo).toBeTruthy();
    expect(corpo.scale.y).toBeGreaterThan(cl.nivel * 0.8);
    expect(corpo.scale.y).toBeLessThan(cl.nivel * 1.1);
  });
});
