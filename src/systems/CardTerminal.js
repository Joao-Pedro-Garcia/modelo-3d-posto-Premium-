// =============================================================================
// CardTerminal.js — maquininha de cartão USÁVEL (autoatendimento da bomba 1 e
// caixa da loja). Modelo 3D do Blender (blender/autoatendimento.py) num suporte
// na lateral da bomba; a tela é um canvas que aparece ao mesmo tempo no 3D e na
// janela da maquininha. Fluxo real: modo (crédito/débito) → valor → inserir ou
// aproximar o cartão da carteira → senha → processando → aprovada → comprovante.
// Teclado: números, Backspace = CORRIGE, Esc = CANCELA, Enter = ENTRA.
// =============================================================================
import * as THREE from 'three';
import { assetPart } from '../core/Assets.js';
import { drawPecten } from '../core/Textures.js';
import { drawCard } from './Wallet.js';

const brl = (v) => 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const SW = 288, SH = 236;   // canvas da tela (proporção da tela de 56 × 46 mm)

const MATS = {
  pos_corpo: () => new THREE.MeshPhysicalMaterial({ color: 0x1d2430, roughness: 0.45, clearcoat: 0.3 }),
  pos_tecla: () => new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.5 }),
  pos_tecla_vermelha: () => new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.45 }),
  pos_tecla_amarela: () => new THREE.MeshStandardMaterial({ color: 0xf2b900, roughness: 0.45 }),
  pos_tecla_verde: () => new THREE.MeshStandardMaterial({ color: 0x1f9a45, roughness: 0.45 }),
  pos_borracha: () => new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.85 }),
  pos_papel: () => new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.8 }),
  pos_serrilha: () => new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 1, roughness: 0.3 }),
  suporte_metal: () => new THREE.MeshStandardMaterial({ color: 0x2b2e31, metalness: 0.7, roughness: 0.4 }),
  cromo: () => new THREE.MeshStandardMaterial({ color: 0xe8eaec, metalness: 1, roughness: 0.12 }),
  cartao_chip: () => new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.25 }),
};
const cache = new Map();
const mat = (n) => (MATS[n] ? (cache.get(n) || cache.set(n, MATS[n]()).get(n)) : null);

// UV plana pela caixa envolvente (eixos a, b) — tela, legendas das teclas e cartão
function planarUV(geo, a = 'x', b = 'z', flipB = true) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  const ga = { x: 'getX', y: 'getY', z: 'getZ' };
  for (let i = 0; i < p.count; i++) {
    const u = (p[ga[a]](i) - bb.min[a]) / (bb.max[a] - bb.min[a] || 1);
    const v = (p[ga[b]](i) - bb.min[b]) / (bb.max[b] - bb.min[b] || 1);
    uv[2 * i] = u; uv[2 * i + 1] = flipB ? 1 - v : v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// legendas das 15 teclas (4 × 3 + funções), na mesma grade da peça do Blender
function keysTexture() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 384;
  const x = c.getContext('2d');
  x.fillStyle = '#2a2f36'; x.fillRect(0, 0, 384, 384);
  const L = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['*', '0', '#'], ['X', '<', 'O']];
  const fills = ['#c8102e', '#f2b900', '#1f9a45'];
  // grade: colunas em x = −0,022/0/0,022 (de 0,06 m); linhas em z = 0,026 + r·0,0125 e 0,0765 (de 0,058 m)
  const zs = [0.026, 0.0385, 0.051, 0.0635, 0.0765], z0 = 0.026 - 0.004, z1 = 0.0765 + 0.004;
  L.forEach((row, r) => row.forEach((t, k) => {
    const cx = ((k * 0.022) + 0.00825) / 0.06 * 384, cy = (zs[r] - z0) / (z1 - z0) * 384;
    if (r === 4) { x.fillStyle = fills[k]; x.fillRect(cx - 52, cy - 25, 104, 50); }
    x.fillStyle = r === 4 && k === 1 ? '#222' : '#f2f2f2';
    x.font = `700 ${r === 4 ? 30 : 38}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(r === 4 ? ['✕', '◀', '●'][k] : t, cx, cy + 2);
  }));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class CardTerminal {
  constructor(ui, audio, wallet) {
    this.ui = ui; this.audio = audio; this.wallet = wallet;
    this.canvas = document.createElement('canvas'); this.canvas.width = SW; this.canvas.height = SH;
    this.cx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.st = { tela: 'ocioso' };
    this.tx = 0;   // número da transação (os temporizadores só valem para a transação em que nasceram)
    this.draw();
    // um único ouvinte de teclado, para sempre: só age com a janela da maquininha aberta e
    // uma operação em curso; nunca rouba teclas de campos de texto nem de outras janelas
    this._kb = (e) => {
      if (!this.op || !this.ui.isModalOpen?.() || !String(this.ui.modal?.className || '').includes('m-pos')) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
      const m = { Backspace: '<', Escape: 'X', Enter: 'O', NumpadEnter: 'O', Delete: '<' }[e.key] || (/^[0-9]$/.test(e.key) ? e.key : null);
      if (m) { e.preventDefault(); e.stopPropagation(); this.key(m); }
    };
    addEventListener('keydown', this._kb, true);
  }

  // ----------------------------------------------------------------- 3D
  // monta suporte + maquininha + cartão; devolve o grupo (frente da placa = +z)
  build() {
    const g = new THREE.Group(); g.name = 'maquininha_autoatendimento';
    const sup = assetPart('auto', 'suporte_pos', mat); if (sup) g.add(sup);
    // a maquininha deitada na bandeja (bandeja girada 55° em x, centro em y 0,1 / z 0,06)
    const pivot = new THREE.Group(); pivot.position.set(0, 0.1, 0.06); pivot.rotation.x = THREE.MathUtils.degToRad(55); g.add(pivot);
    const term = assetPart('auto', 'maquininha_pos', mat);
    const topos = assetPart('auto', 'pos_teclas_topo', () => new THREE.MeshStandardMaterial({ map: keysTexture(), roughness: 0.5 }));
    const dev = new THREE.Group(); dev.position.y = 0.0015; pivot.add(dev);
    if (term) dev.add(term);
    if (topos) { for (const m of topos.children) planarUV(m.geometry, 'x', 'z', true); dev.add(topos); }
    // tela: plano com o canvas, 0,4 mm acima do vidro da peça
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.054, 0.044), new THREE.MeshStandardMaterial({ map: this.tex, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.85, roughness: 0.2 }));
    scr.rotation.x = -Math.PI / 2; scr.position.set(0, 0.0236 + 0.0004, -0.012);
    scr.userData.noMerge = true; dev.add(scr);
    // cartão (aparece na fenda do chip, ou sobre a tela ao aproximar)
    const cart = assetPart('auto', 'cartao', (n) => (n === 'cartao_frente' ? this.cardMaterial() : mat(n)));
    if (cart) { cart.visible = false; for (const m of cart.children) if (m.material === this._cardMat) planarUV(m.geometry, 'x', 'z', true); dev.add(cart); }
    this.dev = dev; this.card3d = cart; this.screen3d = scr;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noMerge = true; } });
    this.group = g;
    return g;
  }
  cardMaterial() {
    if (this._cardMat) return this._cardMat;
    const c = document.createElement('canvas'); c.width = 512; c.height = 323;
    drawCard(c.getContext('2d'), 512, 323, this.wallet.cartao);
    // o cartão é modelado de pé no comprimento (z): a arte é girada 90° para casar com a UV
    const r = document.createElement('canvas'); r.width = 323; r.height = 512;
    const rx = r.getContext('2d'); rx.translate(323, 0); rx.rotate(Math.PI / 2); rx.drawImage(c, 0, 0);
    const t = new THREE.CanvasTexture(r); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    this._cardMat = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.35, clearcoat: 0.6 });
    return this._cardMat;
  }
  showCard(modo) {
    if (!this.card3d) return;
    this.card3d.visible = !!modo;
    if (modo === 'chip') { this.card3d.position.set(0, 0.0085 - 0.0004, 0.085 + 0.0428 - 0.022); this.card3d.rotation.set(0, 0, 0); }   // 22 mm dentro da fenda, chip para dentro
    if (modo === 'nfc') { this.card3d.position.set(0, 0.06, -0.012); this.card3d.rotation.set(0.15, Math.PI, 0); }
  }

  // ----------------------------------------------------------------- tela
  draw() {
    const c = this.cx, s = this.st, W = SW, H = SH;
    c.fillStyle = '#e9efe4'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#123b6b'; c.fillRect(0, 0, W, 30);
    c.fillStyle = '#fff'; c.font = '700 15px Arial, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillText(s.titulo ? s.titulo.slice(0, 24) : 'POSTO PREMIUM', 8, 15);
    c.textAlign = 'right'; c.fillText(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), W - 8, 15);
    c.textAlign = 'center'; c.fillStyle = '#1a2b1a';
    const lines = (arr, y0 = 70, gap = 30, size = 19) => arr.forEach((t, i) => { c.font = `700 ${size}px Arial, sans-serif`; c.fillText(t, W / 2, y0 + i * gap); });
    switch (s.tela) {
      case 'ocioso':
        drawPecten(c, W / 2, 98, 70);
        lines(['AUTOATENDIMENTO', 'Aperte ENTRA para pagar'], 160, 28, 17); break;
      case 'modo': lines(['FORMA DE PAGAMENTO', '1 - CRÉDITO', '2 - DÉBITO']); break;
      case 'valor':
        lines(['DIGITE O VALOR'], 62);
        c.font = '700 34px "DSEG7 Classic", "Courier New", monospace'; c.fillText(brl((s.cent || 0) / 100), W / 2, 118);
        if (s.completar) lines(['ENTRA sem valor = COMPLETAR', `(reserva de ${brl(s.completar)})`], 170, 24, 14);
        break;
      case 'cartao':
        lines([brl(s.valor), s.modo === 'debito' ? 'DÉBITO' : 'CRÉDITO', 'INSIRA OU APROXIME', 'O CARTÃO'], 58, 30, 18);
        c.strokeStyle = '#1a2b1a'; c.lineWidth = 3;
        for (let i = 1; i <= 3; i++) { c.beginPath(); c.arc(W / 2 + 70, 198, 8 * i, -0.7, 0.7); c.stroke(); }
        break;
      case 'senha':
        lines([brl(s.valor), 'DIGITE A SENHA'], 66);
        c.font = '700 36px Arial'; c.fillText('●'.repeat(s.pin.length) + '_'.repeat(Math.max(0, 4 - s.pin.length)), W / 2, 140);
        if (s.erros) lines([`SENHA INCORRETA (${s.erros}/3)`], 190, 22, 14);
        break;
      case 'processando': {
        lines(['PROCESSANDO...', 'NÃO RETIRE O CARTÃO'], 80);
        const k = Math.floor(performance.now() / 200) % 8;
        for (let i = 0; i < 8; i++) { c.fillStyle = i === k ? '#123b6b' : '#b9c4b0'; c.beginPath(); c.arc(W / 2 - 70 + i * 20, 170, 6, 0, 7); c.fill(); }
        break;
      }
      case 'aprovado':
        c.fillStyle = '#1f9a45'; c.beginPath(); c.arc(W / 2, 92, 30, 0, 7); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.moveTo(W / 2 - 14, 92); c.lineTo(W / 2 - 3, 104); c.lineTo(W / 2 + 16, 80); c.stroke();
        c.fillStyle = '#1a2b1a'; lines(['TRANSAÇÃO APROVADA', s.inserido ? 'RETIRE O CARTÃO' : 'IMPRIMINDO...'], 150, 30, 18);
        break;
      case 'negado':
        c.fillStyle = '#c8102e'; lines(['TRANSAÇÃO NEGADA', s.msg || ''], 90, 34, 18); c.fillStyle = '#1a2b1a';
        lines(['ENTRA = tentar de novo'], 180, 24, 14); break;
      case 'cancelado': lines(['OPERAÇÃO CANCELADA'], 110); break;
      default: break;
    }
    this.tex.needsUpdate = true;
  }

  // ----------------------------------------------------------------- fluxo
  // pagar({ titulo, valor?, completar?, onAprovado({valor, modo, reserva, forma}), onCancelar })
  // valor fixo (loja) ou digitado (combustível; reserva/pré-autorização)
  pagar(opts) {
    this.op = opts;
    this.st = { tela: 'modo', titulo: opts.titulo, valor: opts.valor || 0, cent: 0, completar: opts.completar, pin: '', erros: 0 };
    this.draw();
    this.openUI();
  }
  key(k) {
    const s = this.st; this.audio?.click?.();
    // depois de enviada ao banco, a transação não se cancela pela tecla (como na maquininha real)
    if (k === 'X') { if (s.tela !== 'processando' && s.tela !== 'aprovado') this.cancelar(); return; }
    switch (s.tela) {
      case 'ocioso': if (k === 'O' && this.op) { s.tela = 'modo'; } break;
      case 'modo':
        if (k === '1' || k === '2') { s.modo = k === '1' ? 'credito' : 'debito'; s.tela = this.op?.valor ? 'cartao' : 'valor'; }
        break;
      case 'valor':
        if (/^[0-9]$/.test(k) && s.cent < 99999999) s.cent = s.cent * 10 + +k;
        else if (k === '<') s.cent = Math.floor(s.cent / 10);
        else if (k === 'O') {
          if (s.cent > 0) { s.valor = s.cent / 100; s.tela = 'cartao'; }
          else if (s.completar) { s.valor = s.completar; s.cheio = true; s.tela = 'cartao'; }
        }
        break;
      case 'senha':
        if (/^[0-9]$/.test(k) && s.pin.length < 6) s.pin += k;
        else if (k === '<') s.pin = s.pin.slice(0, -1);
        else if (k === 'O' && s.pin.length >= 4) this.autorizar();
        break;
      case 'negado': if (k === 'O') { s.tela = 'cartao'; s.pin = ''; this.showCard(null); } break;
      default: break;
    }
    this.draw(); this.refreshUI();
  }
  usarCartao(forma) {   // 'chip' | 'nfc'
    const s = this.st; if (s.tela !== 'cartao') return;
    s.forma = forma; s.inserido = forma === 'chip';
    this.showCard(forma);
    this.audio?.beep?.();
    // aproximação até R$ 200 sem senha (como no Brasil); acima disso ou no chip, pede senha
    if (forma === 'nfc' && s.valor <= 200) { this.autorizar(); return; }
    s.tela = 'senha'; s.pin = ''; this.draw(); this.refreshUI();
    if (forma === 'nfc') setTimeout(() => this.showCard(null), 900);
  }
  autorizar() {
    const s = this.st;
    if (s.forma === 'chip' || s.pin) {
      if (!this.wallet.confereSenha(s.pin)) {
        s.erros++; s.pin = '';
        if (s.erros >= 3) { s.tela = 'negado'; s.msg = 'SENHA BLOQUEADA'; s.erros = 0; }
        this.draw(); this.refreshUI(); return;
      }
    }
    s.tela = 'processando'; this.draw(); this.refreshUI();
    const anim = setInterval(() => this.draw(), 200);
    const tx = ++this.tx, op0 = this.op;
    setTimeout(() => {
      clearInterval(anim);
      if (tx !== this.tx || this.op !== op0 || !op0) return;   // operação trocada/cancelada no meio
      const r = this.op?.reserva === false ? this.wallet.cobrar(s.valor, s.modo, this.op.titulo) : this.wallet.reservar(s.valor, s.modo);
      if (r.erro) { s.tela = 'negado'; s.msg = r.erro; this.audio?.beep?.(); this.draw(); this.refreshUI(); return; }
      s.tela = 'aprovado'; s.reservaId = r.id; this.draw(); this.refreshUI();
      this.audio?.printer?.();
      const fim = () => {
        if (tx !== this.tx || this.op !== op0) return;
        this.showCard(null);
        const info = { valor: s.valor, modo: s.modo, forma: s.forma, reserva: s.reservaId, cheio: !!s.cheio, pagamento: (s.modo === 'debito' ? 'Cartão de débito' : 'Cartão de crédito') + (s.forma === 'nfc' ? ' (aproximação)' : ' (chip)') };
        const op = this.op; this.op = null;
        this.st = { tela: 'ocioso' }; this.draw();
        this.slip = { ...info, titulo: op.titulo, quando: new Date() };
        this.refreshUI(true);
        op.onAprovado?.(info);
      };
      setTimeout(fim, s.inserido ? 1600 : 1100);
    }, 1600);
  }
  cancelar() {
    const op = this.op; this.op = null;
    this.showCard(null);
    this.st = { tela: 'cancelado' }; this.draw();
    setTimeout(() => { if (this.st.tela === 'cancelado') { this.st = { tela: 'ocioso' }; this.draw(); } }, 1500);
    this.tx++;   // invalida temporizadores pendentes
    if (String(this.ui.modal?.className || '').includes('m-pos')) this.ui.closeModal();
    op?.onCancelar?.();
  }

  // ----------------------------------------------------------------- janela
  openUI() {
    const b = this.ui.openModal(`<div class="pos-wrap">
      <div class="pos-dev">
        <div class="pos-paper"></div>
        <div class="pos-screen"></div>
        <div class="pos-keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => `<button data-k="${k}">${k}</button>`).join('')}
          <button data-k="X" class="kx">✕<small>CANCELA</small></button><button data-k="<" class="kc">◀<small>CORRIGE</small></button><button data-k="O" class="ko">●<small>ENTRA</small></button></div>
        <div class="pos-slot"></div>
      </div>
      <div class="pos-side">
        <h3>👛 Sua carteira</h3>
        <canvas class="pos-card" width="340" height="214" title="Clique para virar"></canvas>
        <div class="pos-acts"><button id="pc-chip">💳 Inserir o cartão (chip)</button><button id="pc-nfc">📶 Aproximar o cartão</button></div>
        <p class="muted pos-hint"></p>
      </div></div>`, 'm-pos');
    this.modalEl = b;
    b.querySelector('.pos-screen').appendChild(this.canvas);
    b.querySelectorAll('.pos-keys button').forEach((bt) => (bt.onclick = () => this.key(bt.dataset.k)));
    let verso = false;
    const cv = b.querySelector('.pos-card');
    const drawC = () => drawCard(cv.getContext('2d'), 340, 214, this.wallet.cartao, { verso });
    cv.onclick = () => { verso = !verso; drawC(); }; drawC();
    b.querySelector('#pc-chip').onclick = () => this.usarCartao('chip');
    b.querySelector('#pc-nfc').onclick = () => this.usarCartao('nfc');
    this.refreshUI();
  }
  refreshUI(printSlip = false) {
    const b = this.modalEl; if (!b || !b.isConnected) return;
    const s = this.st, w = this.wallet;
    const hint = s.tela === 'cartao' ? 'Escolha como usar o cartão: inserir (chip, pede senha) ou aproximar (sem senha até R$ 200).'
      : s.tela === 'senha' ? `Digite a senha de 4 dígitos (está no verso do cartão: ${w.cartao.senha}).`
        : s.tela === 'modo' ? 'Tecle 1 para crédito ou 2 para débito.'
          : s.tela === 'valor' ? 'Digite o valor e ENTRA.' : '';
    b.querySelector('.pos-hint').innerHTML = `${hint}<br>Disponível: crédito ${brl(w.disponivel('credito'))} · débito ${brl(w.disponivel('debito'))}`;
    const on = s.tela === 'cartao';
    b.querySelector('#pc-chip').disabled = !on; b.querySelector('#pc-nfc').disabled = !on;
    b.querySelector('.pos-slot').classList.toggle('in', !!s.inserido && ['senha', 'processando', 'aprovado'].includes(s.tela));
    if (printSlip && this.slip) {
      const p = this.slip;
      const paper = b.querySelector('.pos-paper');
      paper.innerHTML = `<b>POSTO PREMIUM</b><br>VIA DO CLIENTE<br>${p.quando.toLocaleString('pt-BR')}<br>${p.modo === 'debito' ? 'DÉBITO' : 'CRÉDITO'} ${p.forma === 'nfc' ? 'APROX.' : 'CHIP'}<br>${w.mascarado}<br><b>${p.cheio ? 'PRÉ-AUT. ' : ''}${brl(p.valor)}</b><br>AUT ${String(Math.floor(Math.random() * 1e6)).padStart(6, '0')}<br>TRANSAÇÃO APROVADA`;
      paper.classList.add('out');
      clearTimeout(this._fecha);
      // fecha só a janela da própria maquininha (o cupom ou outra janela pode ter aberto depois)
      this._fecha = setTimeout(() => { if (String(this.ui.modal?.className || '').includes('m-pos')) this.ui.closeModal(); }, 2600);
    }
  }
}
