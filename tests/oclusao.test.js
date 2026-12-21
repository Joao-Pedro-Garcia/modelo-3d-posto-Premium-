// Oclusão por aberturas: só some o que nenhuma linha de visão pela abertura alcança.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { calcularAberturas, OclusaoPortais, piramide, caixaTocaPlanos, retangulosDaGrade, CAMADA_OCULTA } from '../src/core/OclusaoPortais.js';

// sala 0..6 (x) × 0..4 (z) × 0..3 (y), paredes de 0,2 m (sólidos fechados), laje e piso;
// janela na parede sul (z = 4): x 2..4, y 1..2
function sala() {
  const s = new THREE.Scene(), mat = new THREE.MeshStandardMaterial();
  const objects = new Map(), defs = new Map();
  const add = (id, w, h, d, x, y, z, tipo = 'parede') => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); s.add(m); objects.set(id, m); defs.set(id, { tipo }); return m; };
  add('N', 6.4, 3.4, 0.2, 3, 1.5, 0);           // norte
  add('O', 0.2, 3.4, 4.4, 0, 1.5, 2);           // oeste
  add('L', 0.2, 3.4, 4.4, 6, 1.5, 2);           // leste
  add('S1', 2.2, 3.4, 0.2, 0.9, 1.5, 4);        // sul, até x = 2
  add('S2', 2.2, 3.4, 0.2, 5.1, 1.5, 4);        // sul, de x = 4
  add('S3', 2, 1, 0.2, 3, 0.5, 4);              // peitoril y 0..1
  add('S4', 2, 1.2, 0.2, 3, 2.6, 4);            // verga y 2..3.2
  add('T', 6.4, 0.2, 4.4, 3, 3.1, 2);           // laje
  add('P', 6.4, 0.2, 4.4, 3, -0.1, 2);          // piso
  const dentro = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mat); dentro.position.set(1, 1, 1); s.add(dentro);
  s.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); s.updateMatrixWorld(true);
  const registry = { objects, def: (id) => defs.get(id) };
  return { s, registry, dentro };
}

describe('oclusão por aberturas', () => {
  const { registry } = sala();
  const dados = calcularAberturas(registry, new Set(), [{ nome: 'sala', caixa: [0, 0, 0, 6, 3, 4] }], { passo: 0.1, grosso: 0.25 });
  const sul = dados[0].faces.find((f) => f.eixo === 'z' && f.lado === 1);

  it('acha a janela (e só ela) na parede sul; as outras faces ficam fechadas', () => {
    expect(sul.aberturas.length).toBe(1);
    const [u0, u1, v0, v1] = sul.aberturas[0];
    expect(u0).toBeLessThanOrEqual(2); expect(u1).toBeGreaterThanOrEqual(4);
    expect(v0).toBeLessThanOrEqual(1); expect(v1).toBeGreaterThanOrEqual(2);
    expect(u1 - u0).toBeLessThan(2.4); expect(v1 - v0).toBeLessThan(1.4);
    for (const f of dados[0].faces) if (f !== sul) expect(f.aberturas.length).toBe(0);
  });

  const montar = () => {
    const sc = sala(); const oc = new OclusaoPortais(dados, { registry: sc.registry, tiposExcluidos: new Set() });
    expect(oc.registrar(sc.dentro, true)).toBe(true);
    return { ...sc, oc };
  };
  const cam = (x, y, z) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, y, z); c.updateMatrixWorld(true); return c; };
  const oculto = (o) => o.layers.isEnabled(CAMADA_OCULTA) && !o.layers.isEnabled(0);

  it('câmera de fora sem linha pela janela: some; com linha pela janela: aparece; de dentro: aparece', () => {
    const { oc, dentro } = montar();
    oc.atualizar(cam(-3, 1.5, 1)); expect(oculto(dentro)).toBe(true);     // a oeste: parede cheia
    oc.atualizar(cam(6, 2.25, 8.5)); expect(oculto(dentro)).toBe(false);  // ao sul, na reta que passa pelo meio da janela
    oc.atualizar(cam(3, 1.5, 2)); expect(oculto(dentro)).toBe(false);     // dentro da sala
    oc.atualizar(cam(1, 1.5, 4.12)); expect(oculto(dentro)).toBe(false);  // a 2 cm da parede cheia: o plano de corte perto atravessa a parede
    oc.atualizar(cam(1, 1.5, 4.45)); expect(oculto(dentro)).toBe(false);  // a 35 cm da parede (55 cm da caixa): ainda conta como colada
    oc.atualizar(cam(1, 1.5, 6)); expect(oculto(dentro)).toBe(true);     // longe e sem linha pela janela
  });

  it('nunca esconde o que uma linha pela janela alcança (amostragem aleatória)', () => {
    const { oc, s } = montar();
    let st = 9; const r = () => (st = (st * 1664525 + 1013904223) >>> 0) / 4294967296;
    const peca = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial()); s.add(peca);
    let vistos = 0, escondidos = 0;
    for (let k = 0; k < 1500; k++) {
      // ponto dentro e câmera fora, ao sul
      const p = new THREE.Vector3(0.3 + r() * 5.4, 0.2 + r() * 2.6, 0.3 + r() * 3.4);
      const c = new THREE.Vector3(-5 + r() * 16, 0.2 + r() * 6, -5 + r() * 18);
      if (c.x > -0.4 && c.x < 6.4 && c.y < 3.4 && c.z > -0.4 && c.z < 4.4) continue;   // só câmeras fora da sala
      peca.position.copy(p); peca.updateMatrix(); peca.updateMatrixWorld(true);
      const oc2 = new OclusaoPortais(dados, { registry: undefined }); oc2.registrar(peca, true);
      oc2.atualizar(cam(c.x, c.y, c.z));
      // a reta c→p cruza o plano z = 4 dentro da janela (2..4, 1..2)?
      // de verdade visível: dentro da janela nas duas faces da parede (z 3,9 e 4,1)
      const naJanela = (z) => { const t = (z - c.z) / (p.z - c.z), x = c.x + t * (p.x - c.x), y = c.y + t * (p.y - c.y); return x > 2 && x < 4 && y > 1 && y < 2; };
      if (c.z > 4.1 && naJanela(3.9) && naJanela(4.1)) { vistos++; expect(oculto(peca)).toBe(false); } else if (oculto(peca)) escondidos++;
    }
    expect(vistos).toBeGreaterThan(10); expect(escondidos).toBeGreaterThan(300);   // e a oclusão de fato acontece
    void oc;
  });

  it('geometria mudou (impressão não confere): a ala fica sem oclusão', () => {
    const sc = sala(); sc.registry.objects.get('N').position.x += 0.5; sc.registry.objects.get('N').updateMatrix(); sc.s.updateMatrixWorld(true);
    const oc = new OclusaoPortais(dados, { registry: sc.registry, tiposExcluidos: new Set() });
    expect(oc.alas.length).toBe(0);
    expect(oc.registrar(sc.dentro, true)).toBe(false);
  });

  it('pirâmide e retângulos: casos básicos', () => {
    const cantos = [new THREE.Vector3(-1, -1, 0), new THREE.Vector3(1, -1, 0), new THREE.Vector3(1, 1, 0), new THREE.Vector3(-1, 1, 0)];
    const pl = piramide(new THREE.Vector3(0, 0, 5), cantos);
    expect(caixaTocaPlanos(new THREE.Box3(new THREE.Vector3(-0.1, -0.1, -3), new THREE.Vector3(0.1, 0.1, -2.9)), pl)).toBe(true);
    expect(caixaTocaPlanos(new THREE.Box3(new THREE.Vector3(5, 5, -3), new THREE.Vector3(5.1, 5.1, -2.9)), pl)).toBe(false);
    expect(caixaTocaPlanos(new THREE.Box3(new THREE.Vector3(-0.1, -0.1, 1), new THREE.Vector3(0.1, 0.1, 2)), pl)).toBe(false);   // antes da abertura
    const g = new Uint8Array(10 * 10); g[11] = g[12] = g[88] = 1;
    const rs = retangulosDaGrade(g, 10, 10, 0, 0, 1, 1);
    expect(rs.length).toBe(1); expect(rs[0]).toEqual([1, 9, 1, 9]);   // a união contém as duas
    // faixa em L ao longo de duas bordas: com folga de retângulos, NÃO vira a face inteira
    const L = new Uint8Array(10 * 10); for (let k = 0; k < 10; k++) { L[k] = 1; L[k * 10] = 1; }
    const rl = retangulosDaGrade(L, 10, 10, 0, 0, 1, 16);
    expect(rl.reduce((t, r) => t + (r[1] - r[0]) * (r[3] - r[2]), 0)).toBe(19);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) if (L[i * 10 + j]) expect(rl.some((r) => i + 0.5 > r[0] && i + 0.5 < r[1] && j + 0.5 > r[2] && j + 0.5 < r[3])).toBe(true);
  });
});

describe('oclusão: peças que se movem', () => {
  it('peça não parada que sai da sala volta a aparecer; que entra na vista também', () => {
    const { registry } = (() => { const s = new THREE.Scene(); return { registry: { objects: new Map(), def: () => ({}) }, s }; })();
    void registry;
    const dados = [{ nome: 'sala', caixa: [0, 0, 0, 6, 3, 4], faces: [{ eixo: 'z', lado: 1, pos: 4, aberturas: [[2, 4, 1, 2]] }] }];
    const oc = new OclusaoPortais(dados, {});
    const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial()); s.add(m);
    m.position.set(0.5, 0.5, 0.5); m.updateMatrixWorld(true);
    expect(oc.registrar(m, false)).toBe(true);
    const c = new THREE.PerspectiveCamera(); c.position.set(-5, 1.5, 2); c.updateMatrixWorld(true);
    oc.atualizar(c); expect(m.layers.isEnabled(0)).toBe(false);          // escondida (sem abertura voltada para a câmera)
    m.position.set(-2, 0.5, 0.5); m.updateMatrixWorld(true);             // saiu da sala (câmera parada)
    oc.atualizar(c); expect(m.layers.isEnabled(0)).toBe(true);
    m.position.set(0.5, 0.5, 0.5); m.updateMatrixWorld(true);
    oc.atualizar(c); expect(m.layers.isEnabled(0)).toBe(false);
    c.position.set(3, 1.5, 9); c.updateMatrixWorld(true); m.position.set(3, 1.5, 1); m.updateMatrixWorld(true);
    oc.atualizar(c); expect(m.layers.isEnabled(0)).toBe(true);           // na reta da janela
  });
});
