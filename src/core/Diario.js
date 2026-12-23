// =============================================================================
// Diario.js — diz em que etapa a página parou quando ela trava ou é fechada pelo
// navegador. A etapa atual fica gravada no aparelho; se a visita anterior não
// terminou bem, a próxima mostra um cartão com a etapa e a placa de vídeo, para
// o dono mandar um print. Nada é enviado para lugar nenhum.
// =============================================================================
const CHAVE = 'posto3d.diario.v1';
const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };
const gravar = (o) => { try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch { /* sem armazenamento */ } };

export class Diario {
  constructor() {
    const a = ler();
    this.anterior = a && !a.bem ? a : null;      // a visita passada terminou mal?
    this.t0 = Date.now();
    this.atual = { etapa: 'abrindo', s: 0, gpu: '', bem: false };
    // sair da página ou trocar de aplicativo não é falha
    addEventListener('pagehide', () => this.marcar(true));
    document.addEventListener('visibilitychange', () => this.marcar(document.hidden));
    gravar(this.atual);
  }
  marcar(bem) { if (this.falhou) return; this.atual.bem = bem; gravar(this.atual); }
  etapa(nome) {
    if (nome === this.atual.etapa) return;
    this.atual.etapa = nome; this.atual.quanto = ''; this.atual.s = Math.round((Date.now() - this.t0) / 1000);
    this.atual.bem = document.hidden; gravar(this.atual);
  }
  quanto(txt) { if (Date.now() - (this.tq || 0) < 2000) return; this.tq = Date.now(); this.atual.quanto = txt; this.atual.s = Math.round((Date.now() - this.t0) / 1000); gravar(this.atual); }
  gpu(nome) { this.atual.gpu = String(nome || ''); gravar(this.atual); }
  falha(motivo) { this.falhou = true; this.atual.motivo = String(motivo || '').slice(0, 200); this.atual.bem = false; gravar(this.atual); }

  // texto do cartão (null = nada a mostrar)
  texto(a = this.anterior) {
    if (!a) return null;
    return [`Etapa em que parou: ${a.etapa} (${a.s} s depois de abrir)`, a.quanto && `Andamento: ${a.quanto}`, a.motivo && `Motivo: ${a.motivo}`, `Placa de vídeo: ${a.gpu || 'não informada'}`, `Aparelho: ${navigator.userAgent}`].filter(Boolean).join('\n');
  }
  // cartão com botão de fechar; titulo diferente para falha de agora
  cartao(titulo, texto, recarregar = false) {
    if (!texto) return;
    document.getElementById('diario')?.remove();
    const d = document.createElement('div'); d.id = 'diario'; d.setAttribute('role', 'alert');
    const h = document.createElement('b'); h.textContent = titulo;
    const p = document.createElement('pre'); p.textContent = texto;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = recarregar ? 'Abrir de novo' : 'Fechar';
    b.onclick = () => (recarregar ? location.reload() : d.remove());
    d.append(h, p, b); document.body.append(d);
  }
}
