// Autoatendimento da bomba 1 (SW4 do jogador): estados e dinheiro reservado no cartão.
import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { SelfService } from '../src/systems/SelfService.js';
import { Wallet } from '../src/systems/Wallet.js';

// bomba e carro mínimos: só o que o autoatendimento usa
function montar({ tanque } = {}) {
  localStorage.clear();
  if (tanque != null) localStorage.setItem('posto3d.sw4.tanque', String(tanque));
  const scene = new THREE.Scene();
  const pumpGroup = new THREE.Group(); scene.add(pumpGroup);
  const nozzle = new THREE.Object3D(); pumpGroup.add(nozzle);
  const fuel = { id: 'gasolina_comum', curto: 'GAS. COMUM', preco: 6.39 };
  const n = { fuel, nozzle, home: { pos: new THREE.Vector3(), rot: new THREE.Euler() }, outlet: new THREE.Vector3(), updateHose() {} };
  const displays = [];
  const pump = { group: pumpGroup, faces: { 1: { side: 1, nozzles: { gasolina_comum: n } } }, setDisplay: (p, d) => displays.push(d) };
  const carGroup = new THREE.Group(); scene.add(carGroup);
  const car = { group: carGroup, fuelPoint: () => new THREE.Vector3(0, 0.9, 0), openFlap() {} };
  const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 1.6, 1);
  const wallet = new Wallet();
  const toasts = [], recibos = [];
  const app = {
    engine: { scene, camera }, ctx: { api: { BOMBA_001: pump, VEICULO_001: car } },
    ui: { toast: (m) => toasts.push(m), fuelStatus() {} }, audio: { beep() {}, pumpStart() {}, pumpStop() {}, noiseBurst() {} },
    wallet, terminal: {}, player: { pos: new THREE.Vector3() },
    fueling: { findPump: () => 'BOMBA_001', record: (s) => recibos.push(s) },
  };
  const ss = new SelfService(app);
  ss.pumpId = 'BOMBA_001';
  return { ss, wallet, toasts, recibos, displays };
}
// pagamento aprovado na maquininha (débito, R$ 50,00): reserva no cartão
function liberar(ss, wallet, valor = 50) {
  const r = wallet.reservar(valor, 'debito');
  ss.aut = { valor, modo: 'debito', reserva: r.id, pagamento: 'Cartão de débito (chip)' };
  ss.state = 'autorizado'; ss.litros = 0; ss.total = 0;
}

describe('autoatendimento — pré-autorização', () => {
  let t;
  beforeEach(() => { t = montar(); });

  it('sair com a SW4 com a bomba liberada e sem abastecer devolve a reserva ao cartão', () => {
    liberar(t.ss, t.wallet, 50);
    expect(t.wallet.disponivel('debito')).toBe(1450);
    expect(t.ss.podeDirigir('VEICULO_001')).toBe(true);
    expect(t.wallet.disponivel('debito')).toBe(1500);
    expect(t.ss.state).toBe('livre');
  });

  it('devolver o bico sem ter abastecido também devolve a reserva', () => {
    liberar(t.ss, t.wallet, 80);
    t.ss.pegarBico('gasolina_comum');
    t.ss.devolver();
    expect(t.wallet.disponivel('debito')).toBe(1500);
    expect(t.recibos).toHaveLength(0);
  });
});

describe('autoatendimento — abastecer', () => {
  let t;
  beforeEach(() => { t = montar(); });
  const encher = (ss) => { for (let i = 0; i < 5000 && ss.state === 'abastecendo'; i++) ss.update(0.05); };

  it('a trava automática para no valor pago (R$ 50 a R$ 6,39 → 7,825 L)', () => {
    liberar(t.ss, t.wallet, 50);
    t.ss.pegarBico('gasolina_comum'); t.ss.encaixar(); t.ss.gatilho();
    expect(t.ss.state).toBe('abastecendo');
    encher(t.ss);
    expect(t.ss.state).toBe('no_tanque');
    expect(t.ss.total).toBe(50);
    expect(t.ss.litros).toBeCloseTo(7.8247, 3);
  });

  it('com o tanque quase cheio, para quando enche (80 L) e cobra só o que entrou', () => {
    t = montar({ tanque: 77 });
    liberar(t.ss, t.wallet, 100);
    t.ss.pegarBico('gasolina_comum'); t.ss.encaixar(); t.ss.gatilho(); encher(t.ss);
    expect(t.ss.litros).toBeCloseTo(3, 5);
    expect(t.toasts.some((m) => /tanque cheio/i.test(m))).toBe(true);
    t.ss.carAction('VEICULO_001'); t.ss.devolver();
    expect(t.wallet.disponivel('debito')).toBeCloseTo(1500 - 19.17, 2);   // 3 L × 6,39
    expect(t.recibos[0].total).toBeCloseTo(19.17, 2);
  });

  it('soltar o gatilho no meio e devolver cobra o valor abastecido e devolve o resto', () => {
    liberar(t.ss, t.wallet, 100);
    t.ss.pegarBico('gasolina_comum'); t.ss.encaixar(); t.ss.gatilho();
    for (let i = 0; i < 2000 && t.ss.total < 30; i++) t.ss.update(0.05);
    t.ss.gatilho();                       // solta
    const pago = t.ss.total;
    expect(pago).toBeGreaterThanOrEqual(30); expect(pago).toBeLessThan(35);
    t.ss.carAction('VEICULO_001'); t.ss.devolver();
    expect(t.wallet.disponivel('debito')).toBeCloseTo(1500 - pago, 2);
    expect(t.ss.state).toBe('livre');
  });

  it('não deixa dirigir com o bico no tanque', () => {
    liberar(t.ss, t.wallet, 50);
    t.ss.pegarBico('gasolina_comum'); t.ss.encaixar();
    expect(t.ss.podeDirigir('VEICULO_001')).toBe(false);
    t.ss.gatilho();
    expect(t.ss.podeDirigir('VEICULO_001')).toBe(false);
  });
});


describe('autoatendimento — tanque da SW4', () => {
  it('rodar com a SW4 gasta combustível (≈ 10 km/L) e fica guardado', () => {
    const t = montar({ tanque: 40 });
    t.ss.consumir(20000);                 // 20 km
    expect(t.ss.litrosTanque).toBeCloseTo(38, 5);
    expect(parseFloat(localStorage.getItem('posto3d.sw4.tanque'))).toBeCloseTo(38, 5);
  });
  it('o tanque não fica negativo', () => {
    const t = montar({ tanque: 1 });
    t.ss.consumir(50000);
    expect(t.ss.litrosTanque).toBe(0);
  });
  it('tanque cheio: apertar o gatilho avisa que o tanque está cheio (não "valor já abastecido")', () => {
    const t = montar({ tanque: 80 });
    liberar(t.ss, t.wallet, 50);
    t.ss.pegarBico('gasolina_comum'); t.ss.encaixar(); t.ss.gatilho();
    expect(t.toasts.at(-1)).toMatch(/tanque.*cheio/i);
  });
});
