// =============================================================================
// ResolucaoAutomatica.js — no celular, desenha na maior resolução que o aparelho
// aguenta. Sobe um degrau por vez e mede: se o quadro não ficou mais lento (o peso
// estava no processador, não nos pixels) fica; se ficou, volta e só tenta de novo
// mais tarde. Se estiver lento, experimenta descer — e só fica se ajudar de fato.
// =============================================================================
export const DEGRAUS = [0.8, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

export class ResolucaoAutomatica {
  // aplicar(razao): muda a resolução; maximo: densidade da tela
  constructor({ aplicar, maximo = 3, inicial = 1.25, janela = 1200, alvoMs = 34 }) {
    this.aplicar = aplicar; this.degraus = DEGRAUS.filter((d) => d <= Math.max(0.8, maximo)); this.janela = janela; this.alvo = alvoMs;
    this.i = Math.max(0, this.degraus.findLastIndex((d) => d <= inicial)); this.teste = null; this.subirEm = 0; this.descerEm = 0; this.pausa = 30000; this.limpar(0);
  }
  get razao() { return this.degraus[this.i]; }
  limpar(agora) { this.t = []; this.ini = agora; this.pular = 4; }
  ir(i, agora) { this.i = i; this.aplicar(this.razao); this.limpar(agora); }
  // uma vez por quadro: agora e duração do quadro, em ms
  quadro(agora, ms) {
    if (ms > 1000) { this.limpar(agora); return; }            // aba parada
    if (this.pular > 0) { this.pular--; this.ini = agora; return; }
    this.t.push(ms);
    if (agora - this.ini < this.janela || this.t.length < 6) return;
    const m = this.t.sort((a, b) => a - b)[this.t.length >> 1];
    if (this.teste) {
      const { de, antes, subiu } = this.teste; this.teste = null;
      if (subiu ? m > Math.max(this.alvo * 0.8, antes * 1.08) : m > antes * 0.9) {
        // cada tentativa que não deu certo dobra a espera: a troca de resolução em si dá uma engasgada
        if (subiu) { this.subirEm = agora + this.pausa; this.pausa = Math.min(this.pausa * 2.5, 6e5); } else this.descerEm = agora + 60000;
        this.ir(de, agora); return;
      }
    } else if (m > this.alvo && this.i > 0 && agora >= this.descerEm) { this.teste = { de: this.i, antes: m, subiu: false }; this.subirEm = agora + 30000; this.ir(this.i - 1, agora); return; }
    if (this.i < this.degraus.length - 1 && agora >= this.subirEm) { this.teste = { de: this.i, antes: m, subiu: true }; this.ir(this.i + 1, agora); return; }
    this.limpar(agora); this.pular = 0;
  }
}
