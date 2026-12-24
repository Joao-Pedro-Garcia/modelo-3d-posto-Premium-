// =============================================================================
// UI.js — interface: tela de carregamento, menu inicial, HUD, avisos,
// diálogos (abastecimento, cupom, loja, preços, histórico, configurações).
// =============================================================================
import { FUELS, SIM } from '../config/fuels.config.js';
import { PERIODOS } from '../systems/TimeOfDay.js';
import { QUALITY } from '../systems/Engine.js';
import { AMBIENTES } from '../config/station.config.js';
import { savePrices, brl } from '../systems/Fueling.js';
import { drawCard } from '../systems/Wallet.js';

const $ = (sel, el = document) => el.querySelector(sel);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtData = (iso) => new Date(iso).toLocaleString('pt-BR');

export class UI {
  constructor(app) {
    this.app = app;
    this.root = h(`<div id="ui">
      <div id="loading"><div class="ld-box"><div class="ld-logo"></div><h1>Posto Premium</h1><p>Reconstrução 3D interativa</p><div class="ld-bar"><i></i></div><small id="ld-msg">Preparando materiais…</small></div></div>
      <div id="menu" class="hidden"></div>
      <div id="hud" class="hidden">
        <div class="hud-top">
          <div class="seg" id="modes">
            <button data-m="fp" title="Primeira pessoa (1)">👁️ 1ª pessoa</button>
            <button data-m="tp" title="Terceira pessoa (2)">🧍 3ª pessoa</button>
            <button data-m="orbit" title="Aérea / orbital 360° (3)">🛰️ Aérea 360°</button>
            <button data-m="inspect" title="Inspeção (4)">🔍 Inspeção</button>
            <button data-m="cine" title="Câmera cinematográfica (5)">🎬 Cinema</button>
          </div>
          <div class="seg" id="tod"></div>
          <select id="goto" title="Ir para ambiente"><option value="">📍 Ir para…</option></select>
          <div class="seg right">
            <button id="b-compare" title="Comparar com fotos de referência">🖼️ Comparar</button>
            <button id="b-check" title="Checklist de fidelidade">✅ Fidelidade</button>
            <button id="b-prices" title="Preços dos combustíveis">💲 Preços</button>
            <button id="b-hist" title="Histórico de abastecimentos e compras">🧾 Histórico</button>
            <button id="b-wallet" title="Sua carteira: cartão de crédito/débito">👛 Carteira</button>
            <button id="b-sound" title="Som ligado/desligado">🔊</button>
            <button id="b-settings" title="Configurações gráficas">⚙️</button>
            <button id="b-help" title="Ajuda">❔</button>
            <button id="b-menu" title="Menu inicial">☰</button>
          </div>
        </div>
        <div id="crosshair"></div>
        <div id="prompt" class="hidden"></div>
        <div id="fuelbox" class="hidden"></div>
        <div id="cartbox" class="hidden"></div>
        <div id="seatbtn" class="hidden"><button>Levantar (E)</button></div>
        <div id="fps"></div>
        <div id="locktip" class="hidden">Clique na cena para controlar a câmera · <b>WASD</b> mover · <b>Shift</b> correr · <b>E</b> interagir · <b>Esc</b> liberar o mouse</div>
      </div>
      <div id="toasts"></div>
      <div id="modal" class="hidden"><div class="modal-card"><button class="x">✕</button><div class="modal-body"></div></div></div>
    </div>`);
    document.body.appendChild(this.root);
    this.modal = $('#modal'); this.modalBody = $('.modal-body', this.modal);
    $('.x', this.modal).onclick = () => this.closeModal();
    this.modal.addEventListener('mousedown', (e) => { if (e.target === this.modal) this.closeModal(); });
    // HUD
    $('#modes').addEventListener('click', (e) => { const m = e.target.closest('button')?.dataset.m; if (m) app.setMode(m); });
    const tod = $('#tod');
    for (const [k, p] of Object.entries(PERIODOS)) tod.appendChild(h(`<button data-t="${k}" title="${esc(p.label)}">${{ manha: '🌅', meiodia: '☀️', tarde: '🌤️', por: '🌇', noite: '🌙' }[k]} <span>${esc(p.label.split(' ')[0])}</span></button>`));
    tod.addEventListener('click', (e) => { const t = e.target.closest('button')?.dataset.t; if (t) app.setTime(t); });
    const go = $('#goto');
    AMBIENTES.forEach((a, i) => go.appendChild(h(`<option value="${i}">${esc(a.nome)}</option>`)));
    go.onchange = () => { if (go.value !== '') { const a = AMBIENTES[+go.value]; app.player.teleport(a.pos, a.olhar); app.setMode('fp'); } go.value = ''; };
    $('#b-sound').onclick = () => { app.audio.setEnabled(!app.audio.enabled); this.refreshHud(); };
    $('#b-settings').onclick = () => this.openSettings();
    $('#b-help').onclick = () => this.openHelp();
    $('#b-menu').onclick = () => this.showMenu();
    $('#b-prices').onclick = () => this.openPrices();
    $('#b-hist').onclick = () => this.openHistory();
    $('#b-wallet').onclick = () => this.openWallet();
    $('#b-compare').onclick = () => app.compare.toggle();
    $('#b-check').onclick = () => app.checklist.open();
    $('#seatbtn button').onclick = () => app.player.stand();
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input,textarea,select')) return;
      const map = { Digit1: 'fp', Digit2: 'tp', Digit3: 'orbit', Digit4: 'inspect', Digit5: 'cine' };
      if (map[e.code] && !this.isModalOpen()) app.setMode(map[e.code]);
      if (e.code === 'Escape' && this.isModalOpen()) this.closeModal();
      if (e.code === 'KeyM' && !this.isModalOpen()) this.showMenu();
      if (e.code === 'KeyT' && !this.isModalOpen()) { const ks = Object.keys(PERIODOS); app.setTime(ks[(ks.indexOf(app.time.current) + 1) % ks.length]); }
    });
    app.input.on('lock', (l) => { $('#locktip').classList.toggle('hidden', l || !['fp', 'tp'].includes(app.player.mode) || app.input.touch); });
  }

  // ------------------------------------------------------------ carregamento
  progress(f, msg) { if (f != null) $('#loading .ld-bar i').style.width = `${Math.round(f * 100)}%`; if (msg) $('#ld-msg').textContent = msg; }
  hideLoading() { $('#loading').classList.add('fade'); setTimeout(() => $('#loading').remove(), 700); }

  // ------------------------------------------------------------ menu inicial
  showMenu() {
    const m = $('#menu');
    this.app.input.exitLock();
    m.innerHTML = `<div class="menu-card">
      <div class="menu-brand"><div class="pecten"></div><div><h1>Posto Premium</h1><p>Modelo 3D navegável e interativo · reconstrução a partir de fotos e vídeos</p></div></div>
      <div class="menu-grid">
        <button data-a="entrar" class="primary">⛽ Entrar no posto</button>
        <button data-a="fp">👁️ Primeira pessoa</button>
        <button data-a="orbit">🛰️ Visão aérea 360°</button>
        <button data-a="inspect">🔍 Modo inspeção</button>
        <button data-a="cine">🎬 Tour cinematográfico</button>
        <button data-a="settings">⚙️ Configurações gráficas</button>
      </div>
      <div class="menu-foot">
        <button data-a="compare" class="link">🖼️ Comparar com as fotos</button>
        <button data-a="check" class="link">✅ Checklist de fidelidade</button>
        <button data-a="help" class="link">❔ Controles</button>
      </div>
      <p class="menu-note">Medidas estimadas por escala a partir das fotos (nenhuma medição no local). Testeira, ruas, veículos, frentistas e interior da loja são criações autorizadas.</p>
    </div>`;
    m.classList.remove('hidden');
    $('#hud').classList.add('hidden');
    this.app.input.enabled = false;
    m.onclick = (e) => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return;
      if (a === 'settings') return this.openSettings();
      if (a === 'help') return this.openHelp();
      this.hideMenu();
      this.app.audio.ensure();
      if (a === 'entrar') { this.app.player.teleport([-1, 1.7, 7.5], [-4, 1.5, 0]); this.app.setMode('fp'); }
      else if (a === 'compare') { this.app.setMode('orbit'); this.app.compare.toggle(true); }
      else if (a === 'check') { this.app.setMode('orbit'); this.app.checklist.open(); }
      else this.app.setMode(a);
    };
  }
  hideMenu() { $('#menu').classList.add('hidden'); $('#hud').classList.remove('hidden'); this.app.input.enabled = true; this.refreshHud(); }
  refreshHud() {
    const m = this.app.player.mode;
    document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
    document.querySelectorAll('#tod button').forEach((b) => b.classList.toggle('on', b.dataset.t === this.app.time.current));
    $('#b-sound').textContent = this.app.audio.enabled ? '🔊' : '🔇';
    $('#crosshair').classList.toggle('hidden', !(m === 'fp' || m === 'tp'));
    $('#seatbtn').classList.toggle('hidden', !this.app.player.seated);
    $('#locktip').classList.toggle('hidden', this.app.input.locked || !['fp', 'tp'].includes(m) || this.app.input.touch);
    this.app.input.showTouch?.(['fp', 'tp'].includes(m));
  }
  setFps(v, d, logica) {
    const e = this.app.engine, el = $('#fps');
    if (!d) { el.textContent = `${v} FPS · ${QUALITY[e.qualityName].label}`; return; }
    // diagnóstico para achar o gargalo no aparelho (mande um print desta caixa)
    const f = (x) => (x == null ? '—' : x.toFixed(1));
    el.style.whiteSpace = 'pre';
    el.textContent = `${v} FPS (pior quadro ${e.stats.piorMs ?? '—'} ms) · ${QUALITY[e.qualityName].label}\n` +
      `CPU: lógica ${f(logica)} ms + desenho ${f(d.cpuRender)} ms · GPU ${f(d.gpu)} ms\n` +
      `${d.calls} chamadas · ${(d.tri / 1e6).toFixed(2)} M triângulos · ${d.w}×${d.h} (×${d.pr})\n` +
      `${d.gpuNome}`;
  }

  // --------------------------------------------------------------- avisos
  prompt(p) {
    const el = $('#prompt');
    if (!p) { el.classList.add('hidden'); return; }
    const key = this.app.input.touch ? 'Toque' : ['orbit'].includes(this.app.player.mode) ? 'Clique' : 'E';
    el.innerHTML = `<span class="k">${key}</span> ${esc(p.icon || '')} ${esc(p.label)}`;
    el.classList.remove('hidden');
  }
  toast(msg, ms = 3800) {
    const t = h(`<div class="toast">${esc(msg)}</div>`);
    $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 500);
  }

  // ---------------------------------------------------------------- modal
  openModal(html, cls = '') {
    this.app.input.exitLock();
    this.modalBody.innerHTML = html;
    this.modal.className = cls;
    this.modal.classList.remove('hidden');
    this.app.input.enabled = false;
    return this.modalBody;
  }
  closeModal() { this.modal.classList.add('hidden'); this.app.input.enabled = !$('#menu') || $('#menu').classList.contains('hidden'); this.app.input.keys.clear(); }
  isModalOpen() { return !this.modal.classList.contains('hidden'); }

  // ----------------------------------------------------------- abastecimento
  fuelDialog({ pumpId, posNum, fuelId, fuels, onConfirm }) {
    const b = this.openModal(`<h2>⛽ Abastecer — Posição ${posNum} <small>(${esc(pumpId)})</small></h2>
      <p class="muted">Escolha o combustível. O frentista retira o bico, abre a portinhola e abastece o veículo.</p>
      <div class="fuel-list">${fuels.map((f) => `<label class="fuel ${f.id === fuelId ? 'sel' : ''}" style="--c:${f.cor}"><input type="radio" name="fuel" value="${f.id}" ${f.id === (fuelId || fuels[1].id) ? 'checked' : ''}><b>${esc(f.nome)}</b><span>${brl(f.preco).replace('R$ ', 'R$ ')}/L</span>${f.status === 'ficticio' ? '<em>preço fictício</em>' : ''}</label>`).join('')}</div>
      <div class="row">
        <label>Modo <select id="f-modo"><option value="valor">Por valor (R$)</option><option value="litros">Por litros</option><option value="cheio">Completar o tanque</option></select></label>
        <label id="f-vwrap">Valor <input id="f-valor" type="number" min="1" step="1" value="100"></label>
        <label>Pagamento <select id="f-pag"><option>Cartão de crédito</option><option>Cartão de débito</option><option>PIX</option><option>Dinheiro</option></select></label>
      </div>
      <div class="row end"><span id="f-prev" class="muted"></span><button class="primary" id="f-go">Iniciar abastecimento</button></div>`, 'm-fuel');
    const prev = () => {
      const f = fuels.find((x) => x.id === $('input[name=fuel]:checked', b).value);
      const modo = $('#f-modo', b).value, v = parseFloat($('#f-valor', b).value) || 0;
      $('#f-vwrap', b).style.display = modo === 'cheio' ? 'none' : '';
      $('#f-vwrap', b).firstChild.textContent = modo === 'litros' ? 'Litros ' : 'Valor R$ ';
      $('#f-prev', b).textContent = modo === 'valor' ? `≈ ${(v / f.preco).toFixed(2).replace('.', ',')} L` : modo === 'litros' ? `≈ ${brl(v * f.preco)}` : 'até completar';
      b.querySelectorAll('.fuel').forEach((l) => l.classList.toggle('sel', $('input', l).checked));
    };
    b.addEventListener('input', prev); prev();
    $('#f-go', b).onclick = () => {
      const opts = { fuelId: $('input[name=fuel]:checked', b).value, modo: $('#f-modo', b).value, valor: parseFloat($('#f-valor', b).value) || 50, pagamento: $('#f-pag', b).value };
      this.closeModal(); onConfirm(opts);
    };
  }
  fuelStatus(s) {
    const el = $('#fuelbox');
    const st = s.msg || { indo: 'Frentista indo até a bomba…', levando: 'Levando o bico até o veículo…', abastecendo: 'Abastecendo', devolvendo: 'Devolvendo o bico…', fim: 'Finalizado' }[s.state];
    const num = [s.total.toFixed(2), s.litros.toFixed(3), s.fuel.preco.toFixed(3)].map((x) => x.replace('.', ',')), chave = [s.posNum, s.fuel.id || s.fuel.curto, s.state, st].join('|');
    if (chave === this._fbChave && !el.classList.contains('hidden')) { el.querySelectorAll('.fb-lcd b').forEach((b, i) => { if (b.textContent !== num[i]) b.textContent = num[i]; }); return; }   // só os números: o botão Parar não some debaixo do dedo
    this._fbChave = chave; clearTimeout(this._fbT);
    el.innerHTML = `<div class="fb-h">⛽ Posição ${s.posNum} · ${esc(s.fuel.curto)}</div>
      <div class="fb-lcd"><div><small>TOTAL R$</small><b>${s.total.toFixed(2).replace('.', ',')}</b></div><div><small>LITROS</small><b>${s.litros.toFixed(3).replace('.', ',')}</b></div><div><small>PREÇO/L</small><b>${s.fuel.preco.toFixed(3).replace('.', ',')}</b></div></div>
      <div class="fb-st">${esc(st)}${s.state === 'abastecendo' ? `${Number.isFinite(s.alvo) ? ` · alvo ${s.alvo.toFixed(1).replace('.', ',')} L` : ''}` : ''}</div>
      ${s.state === 'abastecendo' ? '<button class="danger" id="fb-stop">Parar</button>' : ''}${s.state === 'fim' ? '<button id="fb-close">Fechar</button>' : ''}`;
    el.classList.remove('hidden');
    $('#fb-stop', el)?.addEventListener('click', () => this.app.fueling.stop(s.posNum));
    $('#fb-close', el)?.addEventListener('click', () => el.classList.add('hidden'));
    if (s.state === 'fim') this._fbT = setTimeout(() => { el.classList.add('hidden'); this._fbChave = ''; }, 5000);
  }
  // ------------------------------------------------------------ carteira
  openWallet() {
    const w = this.app.wallet, c = w.cartao;
    const b = this.openModal(`<h2>👛 Carteira</h2>
      <div class="pos-wrap"><div class="pos-side"><canvas class="pos-card" width="340" height="214" title="Clique para virar"></canvas>
        <p class="muted">Clique no cartão para ver o verso. Cartão FICTÍCIO de simulação: ${esc(c.banco)} · ${esc(w.mascarado)} · senha <b>${esc(c.senha)}</b>.</p></div>
      <div class="pos-side"><table><tr><td>Crédito disponível</td><td><b>${brl(w.disponivel('credito'))}</b> de ${brl(c.limiteCredito)}</td></tr>
        <tr><td>Saldo do débito</td><td><b>${brl(w.disponivel('debito'))}</b></td></tr></table>
        <h3 style="margin:12px 0 4px">Extrato</h3><div class="w-ext">${c.extrato.length ? c.extrato.map((e) => `<div><span>${esc(new Date(e.quando).toLocaleString('pt-BR'))} · ${esc(e.descricao)} <small class="muted">(${e.modo === 'debito' ? 'débito' : 'crédito'})</small></span><b>${brl(e.valor)}</b></div>`).join('') : '<p class="muted">Nenhuma compra ainda.</p>'}</div>
        <p class="muted">Use o cartão na maquininha presa na lateral da bomba 1 (autoatendimento da sua SW4) ou no caixa da loja.</p>
        <div class="row end"><button id="w-rec">Pagar fatura / repor saldo</button><button class="primary" id="w-ok">Fechar</button></div></div></div>`, 'm-wallet');
    let verso = false; const cv = $('.pos-card', b);
    const draw = () => drawCard(cv.getContext('2d'), 340, 214, c, { verso });
    cv.onclick = () => { verso = !verso; draw(); }; draw();
    $('#w-ok', b).onclick = () => this.closeModal();
    $('#w-rec', b).onclick = () => { w.recarregar(); this.toast('Fatura paga e saldo do débito reposto.'); this.openWallet(); };
  }
  receipt(r) {
    const linhas = r.tipo === 'abastecimento'
      ? `<tr><td>${esc(r.combustivel)}</td><td></td></tr><tr><td>${r.litros.toFixed(3).replace('.', ',')} L × ${brl(r.preco)}</td><td>${brl(r.total)}</td></tr><tr><td>Bomba ${esc(r.bomba)} · Bico/Posição ${r.posicao}</td><td></td></tr>`
      : r.itens.map((i) => `<tr><td>${esc(i.nome)}</td><td>${brl(i.preco)}</td></tr>`).join('');
    this.openModal(`<div class="receipt"><h3>${esc(r.posto)}</h3><small>CNPJ ${esc(r.cnpj)}<br>${esc(r.endereco)}</small><hr>
      <small>CUPOM Nº ${String(r.cupom).padStart(6, '0')} · ${fmtData(r.quando)}</small><hr>
      <table>${linhas}</table><hr><table><tr><td><b>TOTAL</b></td><td><b>${brl(r.total)}</b></td></tr><tr><td>Pagamento</td><td>${esc(r.pagamento)}</td></tr></table><hr>
      <small>DOCUMENTO FICTÍCIO — SIMULAÇÃO<br>Obrigado e volte sempre!</small></div>
      <div class="row end"><button id="r-hist">Ver histórico</button><button class="primary" id="r-ok">OK</button></div>`, 'm-receipt');
    $('#r-ok').onclick = () => this.closeModal();
    $('#r-hist').onclick = () => this.openHistory();
    this.app.audio.printer();
  }
  openHistory() {
    const hst = this.app.fueling.history().slice().reverse();
    const tot = hst.reduce((a, b) => a + b.total, 0), lit = hst.filter((x) => x.tipo === 'abastecimento').reduce((a, b) => a + b.litros, 0);
    const b = this.openModal(`<h2>🧾 Histórico (dados fictícios)</h2>
      <p class="muted">${hst.length} registros · ${lit.toFixed(1).replace('.', ',')} L · ${brl(tot)}</p>
      <div class="table-wrap"><table class="grid"><tr><th>Cupom</th><th>Data</th><th>Tipo</th><th>Descrição</th><th>Total</th></tr>
      ${hst.map((r) => `<tr><td>${String(r.cupom).padStart(6, '0')}</td><td>${fmtData(r.quando)}</td><td>${r.tipo === 'loja' ? '🛒 Loja' : '⛽ Pos. ' + r.posicao}</td><td>${r.tipo === 'loja' ? esc(r.itens.map((i) => i.nome).join(', ')) : esc(r.combustivel) + ' · ' + r.litros.toFixed(2).replace('.', ',') + ' L'}</td><td>${brl(r.total)}</td></tr>`).join('') || '<tr><td colspan=5>Nenhum registro ainda.</td></tr>'}</table></div>
      <div class="row end"><button id="h-csv">Exportar CSV</button><button class="danger" id="h-clear">Limpar histórico</button></div>`, 'm-wide');
    $('#h-clear', b).onclick = () => { if (confirm('Apagar todo o histórico simulado?')) { this.app.fueling.clearHistory(); this.openHistory(); } };
    $('#h-csv', b).onclick = () => {
      const rows = [['cupom', 'data', 'tipo', 'descricao', 'litros', 'preco', 'total', 'pagamento']].concat(hst.map((r) => [r.cupom, r.quando, r.tipo, r.tipo === 'loja' ? r.itens.map((i) => i.nome).join(' + ') : r.combustivel, r.litros ?? '', r.preco ?? '', r.total, r.pagamento]));
      download('historico_posto.csv', rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n'));
    };
  }
  caixaGuiche() { this.openHistory(); }

  // ----------------------------------------------------------------- loja
  menu({ titulo, itens, onPick }) {
    const b = this.openModal(`<h2>${esc(titulo)}</h2><div class="shop-grid">${itens.map((i, k) => `<button data-k="${k}"><b>${esc(i.nome)}</b><span>${brl(i.preco)}</span></button>`).join('')}</div><p class="muted">Produtos e preços fictícios (editáveis em src/config/shop.config.js).</p>`, 'm-shop');
    b.querySelectorAll('.shop-grid button').forEach((bt) => (bt.onclick = () => { this.closeModal(); onPick(itens[+bt.dataset.k]); }));
  }
  cart(items) {
    const el = $('#cartbox');
    if (!items.length) { el.classList.add('hidden'); return; }
    const tot = items.reduce((a, b) => a + b.preco, 0);
    el.innerHTML = `<div class="fb-h">🛒 Carrinho (${items.length})</div>${items.slice(-6).map((i) => `<div class="ci">${esc(i.nome)} <b>${brl(i.preco)}</b></div>`).join('')}<div class="ci tot">Total <b>${brl(tot)}</b></div><small>Pague no caixa da loja (PDV)</small><button id="c-pay">Pagar agora</button>`;
    el.classList.remove('hidden');
    $('#c-pay', el).onclick = () => this.app.shop.checkout();
  }
  checkout({ itens, total, onPay }) {
    const b = this.openModal(`<h2>🧾 Caixa da loja</h2><div class="table-wrap"><table class="grid">${itens.map((i, k) => `<tr><td>${esc(i.nome)}</td><td>${brl(i.preco)}</td><td><button class="mini" data-k="${k}">remover</button></td></tr>`).join('')}<tr><th>Total</th><th>${brl(total)}</th><th></th></tr></table></div>
      <div class="row"><label>Pagamento <select id="p-pag"><option>Cartão de crédito</option><option>Cartão de débito</option><option>PIX</option><option>Dinheiro</option></select></label></div>
      <div class="row end"><button class="primary" id="p-ok">Pagar ${brl(total)}</button></div>`, 'm-shop');
    b.querySelectorAll('button.mini').forEach((bt) => (bt.onclick = () => { this.app.shop.remove(+bt.dataset.k); this.closeModal(); this.app.shop.checkout(); }));
    $('#p-ok', b).onclick = () => {
      const p = $('#p-pag', b).value; this.closeModal();
      // cartão: paga de verdade na maquininha (cartão da carteira); PIX/dinheiro: direto
      if (p.startsWith('Cartão') && this.app.terminal) this.app.terminal.pagar({ titulo: 'LOJA · CAIXA', valor: total, reserva: false, onAprovado: (info) => onPay(info.pagamento) });
      else onPay(p);
    };
  }

  // --------------------------------------------------------------- preços
  openPrices() {
    const b = this.openModal(`<h2>💲 Preços e dados da simulação</h2>
      <p class="muted">Os preços de Gasolina Comum (6,39) e Aditivada (6,79) foram lidos no painel das fotos 06/09; o Diesel S-10 (6,68) foi informado pelo proprietário em 19/12. O preço do V-Power é fictício. Alterações atualizam totem, painel e bombas.</p>
      <table class="grid">${FUELS.map((f) => `<tr><td><i class="dot" style="background:${f.cor}"></i>${esc(f.nome)}</td><td>R$ <input type="number" step="0.01" min="0" data-f="${f.id}" value="${f.preco.toFixed(2)}"></td><td><small>${f.status === 'ficticio' ? 'fictício' : 'lido na foto'}</small></td></tr>`).join('')}</table>
      <h3>Simulação</h3>
      <div class="row"><label>Vazão (L/s) <input type="number" step="0.01" id="s-vaz" value="${SIM.vazaoLitrosPorSegundo}"></label><label>Aceleração × <input type="number" step="1" min="1" id="s-ac" value="${SIM.aceleracao}"></label></div>
      <div class="row"><label>Nome do posto <input id="s-nome" value="${esc(SIM.nomePosto)}"></label><label>CNPJ (fictício) <input id="s-cnpj" value="${esc(SIM.cnpj)}"></label></div>
      <div class="row"><label class="grow">Endereço (fictício) <input id="s-end" value="${esc(SIM.endereco)}"></label></div>
      <div class="row end"><button class="primary" id="pr-ok">Salvar</button></div>`, 'm-wide');
    $('#pr-ok', b).onclick = () => {
      const map = {}; b.querySelectorAll('input[data-f]').forEach((i) => (map[i.dataset.f] = Math.max(0, parseFloat(i.value) || 0)));
      savePrices(map, { vazaoLitrosPorSegundo: parseFloat($('#s-vaz', b).value) || 0.58, aceleracao: Math.max(1, parseFloat($('#s-ac', b).value) || 1), nomePosto: $('#s-nome', b).value, cnpj: $('#s-cnpj', b).value, endereco: $('#s-end', b).value });
      this.app.refreshPrices();
      this.closeModal(); this.toast('Preços atualizados no totem, painel e bombas.');
    };
  }

  // ---------------------------------------------------------- configurações
  openSettings() {
    const e = this.app.engine;
    const b = this.openModal(`<h2>⚙️ Configurações gráficas</h2>
      <div class="q-grid">${Object.entries(QUALITY).map(([k, q]) => `<button data-q="${k}" class="${k === e.qualityName ? 'on' : ''}"><b>${esc(q.label)}</b><small>${q.shadowMap}px sombras · ${q.ao ? 'AO' : 'sem AO'} · ${q.bloom ? 'bloom' : ''} ${q.smaa ? '· SMAA' : ''}</small></button>`).join('')}</div>
      <div class="row"><label>Campo de visão <input type="range" min="50" max="95" id="c-fov" value="${e.camera.fov}"></label><label>Sensibilidade <input type="range" min="0.3" max="2.5" step="0.1" id="c-sens" value="${this.app.input.sensitivity}"></label><label>Volume <input type="range" min="0" max="1" step="0.05" id="c-vol" value="${this.app.audio.volume}"></label></div>
      <div class="row"><label><input type="checkbox" id="c-fps" ${localStorage.getItem('posto3d.fps') === '1' ? 'checked' : ''}> Mostrar FPS</label><label><input type="checkbox" id="c-snd" ${this.app.audio.enabled ? 'checked' : ''}> Som</label></div>
      <div class="row end"><button id="c-shot">📷 Capturar imagem</button><button class="primary" id="c-ok">OK</button></div>`, 'm-wide');
    b.querySelectorAll('[data-q]').forEach((bt) => (bt.onclick = async () => { await this.app.trocarQualidade(bt.dataset.q); b.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('on', x === bt)); }));
    $('#c-fov', b).oninput = (ev) => { e.camera.fov = +ev.target.value; e.camera.updateProjectionMatrix(); localStorage.setItem('posto3d.fov', ev.target.value); };
    $('#c-sens', b).oninput = (ev) => { this.app.input.sensitivity = +ev.target.value; localStorage.setItem('posto3d.sens', ev.target.value); };
    $('#c-vol', b).oninput = (ev) => this.app.audio.setVolume(+ev.target.value);
    $('#c-fps', b).onchange = (ev) => { localStorage.setItem('posto3d.fps', ev.target.checked ? '1' : '0'); $('#fps').style.display = ev.target.checked ? '' : 'none'; this.app.engine.ligarDiagnostico(ev.target.checked); };
    $('#c-snd', b).onchange = (ev) => { this.app.audio.setEnabled(ev.target.checked); this.refreshHud(); };
    $('#c-shot', b).onclick = () => { this.closeModal(); requestAnimationFrame(() => { const url = e.screenshot(); const a = document.createElement('a'); a.href = url; a.download = `posto_premium_${Date.now()}.png`; a.click(); }); };
    $('#c-ok', b).onclick = () => this.closeModal();
  }
  openHelp() {
    this.openModal(`<h2>❔ Controles</h2><div class="help">
      <div><h3>Computador</h3><ul><li><b>W A S D</b> / setas — mover</li><li><b>Mouse</b> — olhar (clique na cena para capturar)</li><li><b>Shift</b> — correr · <b>Espaço</b> — pular</li><li><b>E</b> ou clique — interagir (portas, bombas, geladeiras, café, cadeiras…)</li><li><b>1–5</b> — modos de câmera · <b>T</b> — horário · <b>M</b> — menu</li><li>Aérea/Inspeção: arrastar = girar · botão direito = deslocar · roda = zoom</li></ul></div>
      <div><h3>Celular / tablet</h3><ul><li>Joystick à esquerda — mover</li><li>Arrastar na tela — olhar</li><li>✋ — interagir · ⤒ — pular · 🏃 — correr</li><li>Toque direto em um objeto também interage</li></ul></div>
      <div><h3>Abastecer</h3><ul><li>Aproxime-se de uma bomba e interaja com o display ou um bico</li><li>Escolha combustível, modo e pagamento</li><li>O frentista leva o bico ao veículo; acompanhe litros e R$ em tempo real</li><li>Ao final: cupom e histórico</li></ul></div>
      <div><h3>Inspeção / administração</h3><ul><li>No modo 🔍 clique em qualquer elemento para ver ID, medidas, material e status</li><li>Edite posição, rotação, escala e dimensões numericamente</li><li>Salve versões, restaure, exporte/importe ajustes (JSON)</li></ul></div></div>`, 'm-wide');
  }
}

export function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export { esc, h, $ };
