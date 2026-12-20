// Carteira: cartão fictício de crédito/débito, pré-autorização e cobrança direta.
import { describe, it, expect, beforeEach } from 'vitest';
import { Wallet } from '../src/systems/Wallet.js';

describe('carteira', () => {
  let w;
  beforeEach(() => { localStorage.clear(); w = new Wallet(); });

  it('começa com R$ 1.500 no débito e R$ 3.000 de limite no crédito', () => {
    expect(w.disponivel('debito')).toBe(1500);
    expect(w.disponivel('credito')).toBe(3000);
  });
  it('só aceita a senha 1234', () => {
    expect(w.confereSenha('1234')).toBe(true);
    expect(w.confereSenha('4321')).toBe(false);
    expect(w.confereSenha('')).toBe(false);
  });
  it('reserva no crédito consome limite; capturar menos devolve a diferença', () => {
    const r = w.reservar(400, 'credito');
    expect(w.disponivel('credito')).toBe(2600);
    w.capturar(r.id, 123.45, 'Abastecimento');
    expect(w.disponivel('credito')).toBeCloseTo(2876.55, 2);
    expect(w.cartao.extrato[0]).toMatchObject({ valor: 123.45, modo: 'credito', descricao: 'Abastecimento' });
  });
  it('reserva maior que o saldo do débito é negada sem mexer no saldo', () => {
    expect(w.reservar(1500.01, 'debito')).toEqual({ erro: 'SALDO INSUFICIENTE' });
    expect(w.disponivel('debito')).toBe(1500);
  });
  it('cancelar a reserva devolve tudo e não lança no extrato', () => {
    const r = w.reservar(200, 'debito');
    w.cancelar(r.id);
    expect(w.disponivel('debito')).toBe(1500);
    expect(w.cartao.extrato).toHaveLength(0);
  });
  it('capturar duas vezes a mesma reserva não cobra duas vezes', () => {
    const r = w.reservar(100, 'debito');
    w.capturar(r.id, 60, 'a'); w.capturar(r.id, 60, 'b');
    expect(w.disponivel('debito')).toBe(1440);
  });
  it('cobrança direta (loja) acima do limite é negada', () => {
    expect(w.cobrar(3000.5, 'credito', 'Loja')).toEqual({ erro: 'LIMITE INSUFICIENTE' });
    expect(w.cobrar(25.9, 'credito', 'Loja')).toEqual({ ok: true });
    expect(w.disponivel('credito')).toBeCloseTo(2974.1, 2);
  });
  it('o saldo fica guardado entre visitas (localStorage)', () => {
    w.cobrar(10, 'debito', 'Café');
    expect(new Wallet().disponivel('debito')).toBe(1490);
  });
  it('o número aparece mascarado com os 4 últimos dígitos', () => {
    expect(w.mascarado).toBe('•••• •••• •••• 4821');
  });
  it('recarregar a página com a bomba liberada não perde o dinheiro reservado', () => {
    w.reservar(400, 'debito');
    expect(new Wallet().disponivel('debito')).toBe(1500);
  });
  it('cobrança de valor zero ou negativo é recusada', () => {
    expect(w.cobrar(0, 'debito', 'x').erro).toBeTruthy();
    expect(w.cobrar(-5, 'debito', 'x').erro).toBeTruthy();
    expect(w.disponivel('debito')).toBe(1500);
  });
  it('centavos exatos: três cobranças de R$ 0,10 deixam R$ 1.499,70', () => {
    for (let k = 0; k < 3; k++) w.cobrar(0.1, 'debito', 'bala');
    expect(w.disponivel('debito')).toBe(1499.7);
  });
});
