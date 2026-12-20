// =============================================================================
// Wallet.js — carteira do jogador com um cartão FICTÍCIO (crédito e débito),
// usado na maquininha da bomba 1 (autoatendimento) e no caixa da loja.
// Saldo, limite, senha e extrato ficam no localStorage (dados de simulação).
// =============================================================================
const LS = 'posto3d.carteira.v1';
const PADRAO = {
  titular: 'CLIENTE POSTO PREMIUM',
  numero: '9999 0412 7730 4821',        // fictício (não é um número de cartão válido)
  validade: '12/31',
  banco: 'Banco Simulado',
  senha: '1234',
  saldoDebito: 1500.0,
  limiteCredito: 3000.0,
  usadoCredito: 0,
  extrato: [],
};

export class Wallet {
  constructor() {
    this.cartao = { ...PADRAO, extrato: [] };   // extrato próprio (não o array do PADRAO)
    try { Object.assign(this.cartao, JSON.parse(localStorage.getItem(LS) || '{}')); } catch { /* ignore */ }
    this.reservas = new Map();   // pré-autorizações (abastecimento): id → { valor, modo }
    // pré-autorizações que ficaram abertas (página recarregada com a bomba liberada): o banco desfaz
    for (const [, r] of Object.entries(this.cartao.pendentes || {})) this.devolver(r.valor, r.modo);
    this.cartao.pendentes = {};
    this.save();
  }
  save() {
    this.cartao.pendentes = Object.fromEntries(this.reservas);
    localStorage.setItem(LS, JSON.stringify(this.cartao));
  }
  // dinheiro sempre em centavos exatos
  static cent(v) { return Math.round(v * 100) / 100; }
  debitar(valor, modo) { if (modo === 'debito') this.cartao.saldoDebito = Wallet.cent(this.cartao.saldoDebito - valor); else this.cartao.usadoCredito = Wallet.cent(this.cartao.usadoCredito + valor); }
  devolver(valor, modo) { this.debitar(-valor, modo); }
  get mascarado() { return '•••• •••• •••• ' + this.cartao.numero.slice(-4); }
  disponivel(modo) { return Wallet.cent(modo === 'debito' ? this.cartao.saldoDebito : this.cartao.limiteCredito - this.cartao.usadoCredito); }
  confereSenha(pin) { return pin === this.cartao.senha; }
  // reserva (pré-autorização) — devolve um id ou um erro
  reservar(valor, modo) {
    if (!(valor > 0)) return { erro: 'VALOR INVÁLIDO' };
    if (valor > this.disponivel(modo) + 1e-6) return { erro: modo === 'debito' ? 'SALDO INSUFICIENTE' : 'LIMITE INSUFICIENTE' };
    const id = 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    this.reservas.set(id, { valor, modo });
    this.debitar(valor, modo);
    this.save();
    return { id };
  }
  // confirma a reserva pelo valor final (o que não foi usado volta para o saldo/limite)
  capturar(id, valorFinal, descricao) {
    const r = this.reservas.get(id); if (!r) return;
    this.reservas.delete(id);
    const devolve = Math.max(0, r.valor - valorFinal);
    this.devolver(devolve, r.modo);
    this.lancar(valorFinal, r.modo, descricao);
  }
  cancelar(id) { const r = this.reservas.get(id); if (r) this.capturar(id, 0, null); }
  // cobrança direta (loja)
  cobrar(valor, modo, descricao) {
    if (!(valor > 0)) return { erro: 'VALOR INVÁLIDO' };
    if (valor > this.disponivel(modo) + 1e-6) return { erro: modo === 'debito' ? 'SALDO INSUFICIENTE' : 'LIMITE INSUFICIENTE' };
    this.debitar(valor, modo);
    this.lancar(valor, modo, descricao);
    return { ok: true };
  }
  lancar(valor, modo, descricao) {
    if (descricao && valor > 0) this.cartao.extrato.unshift({ quando: new Date().toISOString(), valor: +valor.toFixed(2), modo, descricao });
    this.cartao.extrato.length = Math.min(this.cartao.extrato.length, 40);
    this.save();
  }
  // pagar a fatura / depositar (para o jogador continuar usando)
  recarregar() { this.cartao.saldoDebito = PADRAO.saldoDebito; this.cartao.usadoCredito = 0; this.save(); }
}

// arte do cartão (frente) para o canvas 3D e para a interface
export function drawCard(c, w, h, cartao, { verso = false } = {}) {
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#0d2a52'); g.addColorStop(0.55, '#163a6b'); g.addColorStop(1, '#0a1f3d');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // ondas decorativas
  c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = h * 0.02;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-10, h * (0.3 + i * 0.12)); c.bezierCurveTo(w * 0.3, h * (0.1 + i * 0.12), w * 0.6, h * (0.6 + i * 0.1), w + 10, h * (0.35 + i * 0.12)); c.stroke(); }
  const f = (px) => `${Math.round(h * px)}px "Inter", "Segoe UI", Arial, sans-serif`;
  if (verso) {
    c.fillStyle = '#111'; c.fillRect(0, h * 0.12, w, h * 0.17);                 // tarja magnética
    c.fillStyle = '#f1efe6'; c.fillRect(w * 0.06, h * 0.4, w * 0.62, h * 0.13);  // painel de assinatura
    c.fillStyle = '#333'; c.font = `italic 600 ${f(0.07)}`; c.textBaseline = 'middle'; c.fillText('Cliente', w * 0.1, h * 0.465);
    c.fillStyle = '#fff'; c.font = `700 ${f(0.06)}`; c.fillText('CVV 000', w * 0.72, h * 0.465);
    c.font = `500 ${f(0.045)}`; c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fillText('Cartão de simulação — sem valor real. Senha: ' + cartao.senha, w * 0.06, h * 0.72);
    return;
  }
  c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
  c.font = `800 ${f(0.09)}`; c.fillText(cartao.banco.toUpperCase(), w * 0.06, h * 0.16);
  c.font = `600 ${f(0.055)}`; c.fillStyle = '#9fc3ff'; c.textAlign = 'right'; c.fillText('CRÉDITO • DÉBITO', w * 0.94, h * 0.15); c.textAlign = 'left';
  // chip
  const cx = w * 0.08, cy = h * 0.32, cw = w * 0.14, ch = h * 0.17;
  const cg = c.createLinearGradient(cx, cy, cx + cw, cy + ch); cg.addColorStop(0, '#f5d98a'); cg.addColorStop(1, '#b8902e');
  c.fillStyle = cg; c.beginPath(); c.roundRect(cx, cy, cw, ch, h * 0.025); c.fill();
  c.strokeStyle = 'rgba(90,60,10,0.55)'; c.lineWidth = 1.2;
  for (const t of [0.33, 0.66]) { c.beginPath(); c.moveTo(cx, cy + ch * t); c.lineTo(cx + cw, cy + ch * t); c.stroke(); }
  c.beginPath(); c.moveTo(cx + cw / 2, cy); c.lineTo(cx + cw / 2, cy + ch); c.stroke();
  // símbolo de aproximação (ondas)
  c.strokeStyle = '#fff'; c.lineWidth = h * 0.015;
  for (let i = 1; i <= 3; i++) { c.beginPath(); c.arc(w * 0.27, cy + ch / 2, h * 0.035 * i, -0.7, 0.7); c.stroke(); }
  c.fillStyle = '#fff'; c.font = `600 ${f(0.095)}`; c.fillText(cartao.numero, w * 0.06, h * 0.66);
  c.font = `500 ${f(0.045)}`; c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText('VÁLIDO ATÉ', w * 0.42, h * 0.76);
  c.font = `600 ${f(0.06)}`; c.fillStyle = '#fff'; c.fillText(cartao.validade, w * 0.42, h * 0.83);
  c.font = `600 ${f(0.06)}`; c.fillText(cartao.titular, w * 0.06, h * 0.93);
  // "bandeira" genérica (dois círculos) — sem marca real
  c.globalAlpha = 0.9; c.fillStyle = '#f2b900'; c.beginPath(); c.arc(w * 0.82, h * 0.86, h * 0.08, 0, 7); c.fill();
  c.fillStyle = '#dd1d21'; c.beginPath(); c.arc(w * 0.89, h * 0.86, h * 0.08, 0, 7); c.fill(); c.globalAlpha = 1;
}
