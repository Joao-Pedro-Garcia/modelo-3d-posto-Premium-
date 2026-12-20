// Maquininha: fluxo de telas e regras de senha/aproximação.
import { describe, it, expect, beforeEach } from 'vitest';
import { CardTerminal } from '../src/systems/CardTerminal.js';
import { Wallet } from '../src/systems/Wallet.js';

// interface mínima: um "modal" com classe, aberto/fechado, como o da UI real
// elemento de página genérico: aceita qualquer propriedade/método usado pela janela
const el = () => new Proxy({ classList: { toggle() {}, add() {} }, isConnected: true }, { get: (t, p) => (p in t ? t[p] : p === 'querySelector' ? () => el() : p === 'querySelectorAll' ? () => [] : p === 'getContext' ? () => document.createElement('canvas').getContext('2d') : () => {}), set: (t, p, v) => { t[p] = v; return true; } });
const ui = { modal: { className: '' }, aberto: false, openModal(html, cls) { this.modal.className = cls; this.aberto = true; return el(); }, closeModal() { this.aberto = false; this.modal.className = ''; }, isModalOpen() { return this.aberto; }, toast() {} };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function aprovar(t) { await espera(1700); }   // "processando" dura 1,6 s

describe('maquininha', () => {
  let w, t, aprovado;
  beforeEach(() => {
    for (const o of [...globalThis.__ouvintes]) globalThis.removeEventListener(o.tipo, o.fn, o.cap);   // maquininhas de testes anteriores
    ui.closeModal();
    localStorage.clear(); w = new Wallet(); t = new CardTerminal(ui, null, w); aprovado = null;
    t.refreshUI = () => {};   // sem desenhar a janela no Node
  });
  const teclas = (...ks) => ks.forEach((k) => t.key(k));

  it('débito com chip: valor digitado, senha certa → aprovado e reserva no cartão', async () => {
    t.pagar({ titulo: 'BOMBA 1', completar: 400, onAprovado: (i) => (aprovado = i) });
    teclas('2', '5', '0', '0', '0', 'O');
    expect(t.st.tela).toBe('cartao'); expect(t.st.valor).toBe(50);
    t.usarCartao('chip'); expect(t.st.tela).toBe('senha');
    teclas('1', '2', '3', '4', 'O');
    await aprovar(t);
    expect(t.st.tela).toBe('aprovado');
    expect(w.disponivel('debito')).toBe(1450);
  });
  it('ENTRA sem valor com "completar" reserva o valor de completar', () => {
    t.pagar({ titulo: 'BOMBA 1', completar: 400 });
    teclas('1', 'O');
    expect(t.st.valor).toBe(400); expect(t.st.cheio).toBe(true);
  });
  it('CORRIGE apaga o último dígito do valor', () => {
    t.pagar({ titulo: 'X', completar: 400 });
    teclas('1', '1', '2', '3', '<');
    expect(t.st.cent).toBe(12);
  });
  it('aproximação até R$ 200 não pede senha', () => {
    t.pagar({ titulo: 'LOJA', valor: 25.9, reserva: false });
    teclas('1'); t.usarCartao('nfc');
    expect(t.st.tela).toBe('processando');
  });
  it('aproximação acima de R$ 200 pede senha', () => {
    t.pagar({ titulo: 'LOJA', valor: 250, reserva: false });
    teclas('1'); t.usarCartao('nfc');
    expect(t.st.tela).toBe('senha');
  });
  it('senha errada 3 vezes nega a transação e não cobra', () => {
    t.pagar({ titulo: 'BOMBA 1', valor: 50 });
    teclas('2'); t.usarCartao('chip');
    for (let k = 0; k < 3; k++) teclas('0', '0', '0', '0', 'O');
    expect(t.st.tela).toBe('negado');
    expect(w.disponivel('debito')).toBe(1500);
  });
  it('saldo insuficiente nega a transação', async () => {
    t.pagar({ titulo: 'LOJA', valor: 2000, reserva: false });
    teclas('2'); t.usarCartao('chip'); teclas('1', '2', '3', '4', 'O');
    await aprovar(t);
    expect(t.st.tela).toBe('negado'); expect(t.st.msg).toBe('SALDO INSUFICIENTE');
  });
  it('CANCELA no meio chama onCancelar e não cobra nada', () => {
    let cancelou = false;
    t.pagar({ titulo: 'BOMBA 1', completar: 400, onCancelar: () => (cancelou = true) });
    teclas('2', '5', '0', 'X');
    expect(cancelou).toBe(true);
    expect(w.disponivel('debito')).toBe(1500);
  });

  it('teclado: depois de dois pagamentos, cada tecla conta uma vez só', async () => {
    t.pagar({ titulo: 'LOJA', valor: 10, reserva: false }); t.key('X');
    t.pagar({ titulo: 'BOMBA 1', completar: 400 });
    globalThis.__tecla('2'); globalThis.__tecla('5'); globalThis.__tecla('0'); globalThis.__tecla('0'); globalThis.__tecla('Enter');
    expect(t.st.valor).toBe(5);   // R$ 5,00, e não "22 55 00…"
  });
  it('teclado: fora da maquininha as teclas ficam livres (não são capturadas)', () => {
    t.pagar({ titulo: 'LOJA', valor: 10, reserva: false }); t.key('X');
    const e = globalThis.__tecla('Escape');
    expect(e.defaultPrevented).toBe(false);
    const e2 = globalThis.__tecla('5', { tagName: 'INPUT' });
    expect(e2.defaultPrevented).toBe(false);
  });
  it('CANCELA durante o "processando" não cancela no meio (como a maquininha real): aprova e cobra uma vez', { timeout: 12000 }, async () => {
    let n = 0;
    t.pagar({ titulo: 'LOJA', valor: 30, reserva: false, onAprovado: () => n++ });
    teclas('2'); t.usarCartao('chip'); teclas('1', '2', '3', '4', 'O');
    expect(t.st.tela).toBe('processando');
    teclas('X');
    await espera(1700 + 1700);
    expect(n).toBe(1);
    expect(w.disponivel('debito')).toBe(1470);
    expect(w.reservas.size).toBe(0);
  });
  it('o fechamento automático depois da aprovação não fecha outra janela aberta pelo usuário', { timeout: 12000 }, async () => {
    t.pagar({ titulo: 'LOJA', valor: 10, reserva: false });
    teclas('1'); t.usarCartao('nfc');
    await espera(1700 + 1200);
    ui.openModal('', 'm-receipt');          // o cupom (ou outra janela) abre em seguida
    await espera(2800);
    expect(ui.isModalOpen()).toBe(true);
  });
});
