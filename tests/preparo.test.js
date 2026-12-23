// Preparo sem travar: tudo que vai ser desenhado é pedido antes, no destino certo, e a página respira.
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { combinacoes, prepararProgramas } from '../src/core/Preparo.js';

function falso({ demora = 0 } = {}) {
  let alvo = null; const programas = [], pedidos = []; let vivos = 0, pico = 0;
  const r = {
    info: { programs: programas }, toneMapping: THREE.ACESFilmicToneMapping, pedidos, get pico() { return pico; },
    getContext: () => ({ isContextLost: () => false, fenceSync: () => ({}), flush() {}, deleteSync() {}, getSyncParameter: () => 1, SIGNALED: 1 }),
    getRenderTarget: () => alvo, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, setRenderTarget: (a) => { alvo = a; },
    compile(raiz) {
      raiz.traverse((o) => {
        pedidos.push({ m: o.material, alvo, tom: r.toneMapping, lado: o.material.side });
        let n = 0; vivos++; pico = Math.max(pico, vivos);
        programas.push({ program: {}, isReady: () => { if (++n > demora) { if (n === demora + 1) vivos--; return true; } return false; }, getUniforms: vi.fn(), getAttributes: vi.fn() });
      });
    },
  };
  return r;
}
const malha = (m, g = new THREE.BoxGeometry()) => new THREE.Mesh(g, m);

describe('preparo dos programas', () => {
  it('um representante por material e formato (cor por vértice, instâncias, sombra recebida)', () => {
    const s = new THREE.Scene(), m = new THREE.MeshStandardMaterial();
    s.add(malha(m), malha(m));                       // iguais → 1
    const cor = new THREE.BoxGeometry(); cor.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72), 3)); s.add(malha(m, cor));
    s.add(new THREE.InstancedMesh(new THREE.BoxGeometry(), m, 2));
    const som = malha(m); som.receiveShadow = true; s.add(som);
    s.add(malha([m, new THREE.MeshBasicMaterial()]));   // multimaterial: só o básico é novo
    expect(combinacoes(s).length).toBe(5);
  });
  it('inclui objetos invisíveis (aparecem depois sem travar)', () => {
    const s = new THREE.Scene(), o = malha(new THREE.MeshStandardMaterial()); o.visible = false; s.add(o);
    expect(combinacoes(s).length).toBe(1);
  });
  it('espera todos ficarem prontos, com poucos em voo, e devolve o destino e o tom como estavam', async () => {
    const s = new THREE.Scene(); for (let i = 0; i < 40; i++) s.add(malha(new THREE.MeshStandardMaterial()));
    const r = falso({ demora: 2 });
    await prepararProgramas({ renderer: r, cena: s, camera: new THREE.Camera(), porLote: 4, emVoo: 8 });
    expect(r.info.programs.length).toBe(40);
    expect(r.info.programs.every((p) => p.getUniforms.mock.calls.length === 1)).toBe(true);
    expect(r.pico).toBeLessThanOrEqual(12);
    expect(r.getRenderTarget()).toBe(null); expect(r.toneMapping).toBe(THREE.ACESFilmicToneMapping);
  });
  it('sem pós-processamento: opacos também no alvo da transmissão, e o avesso do vidro de dois lados', async () => {
    const s = new THREE.Scene(), opaco = new THREE.MeshStandardMaterial(), vidro = new THREE.MeshPhysicalMaterial({ transmission: 0.9, side: THREE.DoubleSide }), transp = new THREE.MeshStandardMaterial({ transparent: true });
    s.add(malha(opaco), malha(vidro), malha(transp));
    const r = falso(), lin = new THREE.WebGLRenderTarget(1, 1);
    await prepararProgramas({ renderer: r, cena: s, camera: new THREE.Camera(), alvos: [null], soOpacosEm: lin });
    const em = (a) => r.pedidos.filter((p) => p.alvo === a);
    expect(em(null).map((p) => p.m)).toEqual([opaco, vidro, transp]);
    expect(em(lin).map((p) => [p.m, p.lado])).toEqual([[opaco, THREE.FrontSide], [vidro, THREE.BackSide]]);
    expect(em(lin).every((p) => p.tom === THREE.NoToneMapping)).toBe(true);
    expect(vidro.side).toBe(THREE.DoubleSide);
  });
  it('sem vidro com transmissão não prepara a passada extra', async () => {
    const s = new THREE.Scene(); s.add(malha(new THREE.MeshStandardMaterial()));
    const r = falso(); await prepararProgramas({ renderer: r, cena: s, camera: new THREE.Camera(), soOpacosEm: new THREE.WebGLRenderTarget(1, 1) });
    expect(r.pedidos.length).toBe(1);
  });
  it('usa o tipo de sombra que a biblioteca mantém (trocar no 1º quadro joga os programas fora)', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('src/systems/Engine.js', 'utf8')).toMatch(/shadowMap\.type = THREE\.PCFShadowMap;/);
  });
});
describe('placa que nunca avisa que terminou', () => {
  it('não fica esperando para sempre: usa os programas e segue', async () => {
    const s = new THREE.Scene(); for (let i = 0; i < 3; i++) s.add(malha(new THREE.MeshStandardMaterial()));
    const r = falso({ demora: Infinity });
    await prepararProgramas({ renderer: r, cena: s, camera: new THREE.Camera(), esperaMax: 30 });
    expect(r.info.programs.every((p) => p.getUniforms.mock.calls.length === 1)).toBe(true);
  }, 12000);
});
