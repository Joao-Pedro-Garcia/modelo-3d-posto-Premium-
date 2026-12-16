// =============================================================================
// Shop.js — compras simuladas na loja de conveniência: carrinho, café
// (com animação na máquina), salgados, snacks, bebidas das geladeiras e
// finalização no PDV (cupom fictício + histórico).
// =============================================================================
import { CAFE, SALGADOS, SNACKS } from '../config/shop.config.js';
import { SIM } from '../config/fuels.config.js';

const LS_HIST = 'posto3d.abastecimentos.v1';

export class Shop {
  constructor(ctx, ui, audio) {
    this.ctx = ctx; this.ui = ui; this.audio = audio;
    this.cart = [];
  }
  add(item) {
    this.cart.push({ ...item });
    this.ui.toast(`🛒 ${item.nome} adicionado — leve ao caixa da loja para pagar.`);
    this.ui.cart(this.cart);
    this.ctx.api.LOJA_CAIXA_001?.show(item.nome, this.total());
  }
  remove(i) { this.cart.splice(i, 1); this.ui.cart(this.cart); }
  total() { return this.cart.reduce((a, b) => a + b.preco, 0); }
  openMenu(cat) {
    const list = cat === 'salgados' ? SALGADOS : SNACKS;
    this.ui.menu({ titulo: cat === 'salgados' ? 'Vitrine de salgados' : 'Snacks e doces', itens: list, onPick: (it) => this.add(it) });
  }
  openCoffee(machineId) {
    const m = this.ctx.api[machineId];
    this.ui.menu({
      titulo: 'Cafés — máquina espresso', itens: CAFE,
      onPick: (it) => {
        if (m && !m.busy) {
          this.ui.toast(`☕ Preparando ${it.nome}…`);
          m.brew(it.tempo, () => this.add({ id: it.id, nome: it.nome, preco: it.preco }));
        } else if (m?.busy) this.ui.toast('A máquina está preparando outro café. Aguarde.');
        else this.add(it);
      },
    });
  }
  checkout() {
    if (!this.cart.length) { this.ui.toast('Carrinho vazio. Pegue produtos nas geladeiras, gôndola, vitrine ou peça um café.'); return; }
    this.ui.checkout({
      itens: this.cart, total: this.total(),
      onPay: (pagamento) => {
        const cupom = parseInt(localStorage.getItem('posto3d.cupom') || '1024', 10);
        localStorage.setItem('posto3d.cupom', String(cupom + 1));
        const r = { tipo: 'loja', cupom, quando: new Date().toISOString(), posto: SIM.nomePosto, cnpj: SIM.cnpj, endereco: SIM.endereco, itens: this.cart.map((i) => ({ nome: i.nome, preco: i.preco })), total: +this.total().toFixed(2), pagamento };
        const h = JSON.parse(localStorage.getItem(LS_HIST) || '[]'); h.push(r); localStorage.setItem(LS_HIST, JSON.stringify(h));
        this.audio.cash();
        this.ctx.api.LOJA_CAIXA_001?.show('OBRIGADO!', r.total);
        this.cart = []; this.ui.cart(this.cart);
        this.ui.receipt(r);
      },
    });
  }
}
