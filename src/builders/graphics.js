// =============================================================================
// graphics.js — artes gráficas (canvas) de placas, letreiros, adesivos e telas.
// Textos e logotipos são DESENHADOS (vetoriais) para evitar letras deformadas.
// =============================================================================
import * as THREE from 'three';
import { signTexture, drawPecten, fitText, SIGN_FONT, BOLD_FONT } from '../core/Textures.js';

export const SHELL_YELLOW = '#FBCE07';
export const SHELL_RED = '#DD1D21';

export function pectenTex(bg = null, size = 512) {
  return signTexture('pecten_' + (bg || 'none') + size, size, size, (ctx, w, h) => {
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); } else ctx.clearRect(0, 0, w, h);
    drawPecten(ctx, w / 2, h / 2 + h * 0.02, h * 0.82);
  });
}

// Letreiro da fachada: painel branco com texto vermelho (Futura-like)
export function facadeTextTex(text, wPx = 1024, hPx = 256, { icons = false } = {}) {
  return signTexture('fachada_' + text + wPx, wPx, hPx, (ctx, w, h) => {
    ctx.fillStyle = '#f7f5ef'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.05)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d9353f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fitText(ctx, text, w / 2, h * (icons ? 0.42 : 0.52), w * 0.86, h * 0.48, SIGN_FONT, '500');
    if (icons) { // pictogramas masculino/feminino (foto 04)
      const drawPerson = (x, fem) => {
        ctx.fillStyle = '#222'; ctx.fillRect(x - 13, h * 0.7, 26, 40);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, h * 0.74, 4, 0, 7); ctx.fill();
        if (fem) { ctx.beginPath(); ctx.moveTo(x - 6, h * 0.94); ctx.lineTo(x, h * 0.78); ctx.lineTo(x + 6, h * 0.94); ctx.fill(); }
        else ctx.fillRect(x - 4, h * 0.78, 8, h * 0.15);
      };
      drawPerson(w * 0.18, false); drawPerson(w * 0.82, true);
    }
  });
}

// Faixa amarela/vermelha (testeiras da fachada): amarelo em cima, vermelho embaixo
export function bandTex(redFrac = 0.3) {
  return signTexture('band_' + redFrac, 64, 256, (ctx, w, h) => {
    ctx.fillStyle = SHELL_YELLOW; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = SHELL_RED; ctx.fillRect(0, h * (1 - redFrac), w, h * redFrac);
  });
}

// Textura da testeira da cobertura (projeto): amarelo + faixa vermelha + filete branco
export function canopyFasciaTex() {
  return signTexture('testeira_cob', 128, 512, (ctx, w, h) => {
    // proporções medidas na foto rua02 (de cima para baixo): branco 32 %,
    // amarelo 47 %, vermelho 17 %, filete branco 4 %
    ctx.fillStyle = '#f4f4f2'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = SHELL_YELLOW; ctx.fillRect(0, h * 0.32, w, h * 0.47);
    ctx.fillStyle = SHELL_RED; ctx.fillRect(0, h * 0.79, w, h * 0.17);
    ctx.fillStyle = '#f0f0ee'; ctx.fillRect(0, h * 0.96, w, h * 0.04);
    // junta entre painéis de ACM (a textura cobre um painel de 1,25 m): sombra + filete claro
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(0, 0, 1.4, h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(1.4, 0, 1, h);
    // leve sujeira escorrida sob a pingadeira, no branco de cima
    const gr = ctx.createLinearGradient(0, 0, 0, h * 0.06); gr.addColorStop(0, 'rgba(90,85,75,0.18)'); gr.addColorStop(1, 'rgba(90,85,75,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h * 0.06);
  });
}

export function vpowerTex() {
  return signTexture('vpower_sign', 768, 448, (ctx, w, h) => {
    ctx.fillStyle = '#f5f5f2'; ctx.fillRect(0, 0, w, h);
    const m = 26; ctx.fillStyle = SHELL_RED; ctx.fillRect(m, m, w - 2 * m, h - 2 * m * 2.2);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `600 ${h * 0.16}px ${SIGN_FONT}`; ctx.fillText('Shell', w * 0.1, h * 0.38);
    ctx.font = `700 ${h * 0.25}px ${SIGN_FONT}`; ctx.fillText('V-Power', w * 0.1, h * 0.64);
    // ícone circular (estrela) no canto
    const cx = w * 0.86, cy = h * 0.2, r = h * 0.09;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = SHELL_RED; ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2); ctx.lineTo(cx + Math.cos(a) * r * 0.75, cy + Math.sin(a) * r * 0.75); ctx.stroke(); }
    drawPecten(ctx, w * 0.1, h * 0.9, h * 0.11);
  });
}

// Placa suspensa azul "Shell V-Power Diesel" (fotos rua01/rua02, ilha 5/6): moldura
// vermelha, painel azul com filete amarelo, Pecten à esquerda e texto branco.
export function vpowerDieselTex() {
  return signTexture('vpower_diesel_sign', 768, 448, (ctx, w, h) => {
    ctx.fillStyle = SHELL_RED; ctx.fillRect(0, 0, w, h);
    const m = 34;
    ctx.fillStyle = SHELL_YELLOW; ctx.fillRect(m - 6, m - 6, w - 2 * m + 12, h - 2 * m + 12);
    const grd = ctx.createLinearGradient(0, m, 0, h - m);
    grd.addColorStop(0, '#1d4f9c'); grd.addColorStop(1, '#123a78');
    ctx.fillStyle = grd; ctx.fillRect(m, m, w - 2 * m, h - 2 * m);
    drawPecten(ctx, w * 0.19, h * 0.5, h * 0.52);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `600 ${h * 0.12}px ${SIGN_FONT}`; ctx.fillText('Shell', w * 0.36, h * 0.36);
    ctx.font = `700 ${h * 0.19}px ${SIGN_FONT}`; ctx.fillText('V-Power', w * 0.36, h * 0.57);
    ctx.font = `600 ${h * 0.12}px ${SIGN_FONT}`; ctx.fillText('Diesel', w * 0.36, h * 0.74);
  });
}

export function productsBoardTex() {
  return signTexture('placa_produtos', 384, 704, (ctx, w, h) => {
    ctx.fillStyle = '#f2f2ef'; ctx.fillRect(0, 0, w, h);
    const rows = 4, m = 18, rh = (h - m * (rows + 1)) / rows;
    for (let i = 0; i < rows; i++) {
      const y = m + i * (rh + m);
      ctx.fillStyle = SHELL_YELLOW; ctx.fillRect(m, y, w - 2 * m, rh);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if (i === 0) {
        ctx.fillStyle = SHELL_RED; ctx.font = `600 22px ${SIGN_FONT}`; ctx.fillText('Shell', m + 18, y + 40);
        ctx.font = `700 46px ${SIGN_FONT}`; ctx.fillText('V-Power', m + 16, y + 86);
        ctx.font = `600 22px ${SIGN_FONT}`; ctx.fillText('Gasolina Aditivada', m + 18, y + 116);
      } else if (i === 1) {
        ctx.fillStyle = SHELL_RED; ctx.font = `600 26px ${SIGN_FONT}`; ctx.fillText('Shell', m + 18, y + 58);
        ctx.font = `600 32px ${SIGN_FONT}`; ctx.fillText('Gasolina Comum', m + 18, y + 98);
      } else if (i === 2) {
        ctx.fillStyle = '#1f6fd1'; ctx.font = `800 40px ${BOLD_FONT}`; ctx.fillText('Evolux', m + 18, y + 62);
        ctx.font = `600 24px ${SIGN_FONT}`; ctx.fillText('Diesel S-10 Aditivado', m + 18, y + 100);
      }
    }
  });
}

// Placa de piso/pedestal "Proibido estacionar — área saída de veículos"
export function exitSignTex() {
  return signTexture('placa_saida', 256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#111'; ctx.textAlign = 'center';
    ctx.font = `800 34px ${BOLD_FONT}`; ctx.fillText('PROIBIDO', w / 2, 60); ctx.fillText('ESTACIONAR', w / 2, 98);
    for (const [x, lab] of [[w * 0.3, 'MOTO'], [w * 0.7, 'CARRO']]) {
      ctx.strokeStyle = SHELL_RED; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(x, 175, 46, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 32, 142); ctx.lineTo(x + 32, 208); ctx.stroke();
      ctx.fillStyle = '#111'; ctx.font = `700 26px ${BOLD_FONT}`; ctx.fillText('E', x, 185);
      ctx.font = `700 22px ${BOLD_FONT}`; ctx.fillText(lab, x, 250);
    }
    ctx.font = `800 30px ${BOLD_FONT}`; ctx.fillText('ÁREA SAÍDA DE', w / 2, 305); ctx.fillText('VEÍCULOS', w / 2, 343);
  });
}

// Faixa zebrada amarelo/preto
export function zebraTex() {
  return signTexture('zebra', 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f5c400'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#141414';
    for (let x = -h; x < w + h; x += 64) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + 32, h); ctx.lineTo(x + 32 + h, 0); ctx.lineTo(x + h, 0); ctx.fill(); }
  });
}

// Textura "lettering" simples (texto colorido sobre fundo transparente)
export function letteringTex(key, text, color, { w = 1024, h = 256, font = SIGN_FONT, weight = '700', size = 0.6, bg = null, align = 'center', italic = false } = {}) {
  return signTexture('let_' + key, w, h, (ctx) => {
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); } else ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.font = `${italic ? 'italic ' : ''}${weight} ${h * size}px ${font}`;
    fitText(ctx, text, align === 'center' ? w / 2 : w * 0.04, h / 2, w * 0.92, h * size, font, (italic ? 'italic ' : '') + weight);
  });
}

// Pôster/adesivo genérico com blocos de texto (informativos)
export function noticeTex(key, title, lines, { bg = '#ffffff', fg = '#111', accent = SHELL_RED, w = 256, h = 340 } = {}) {
  return signTexture('aviso_' + key, w, h, (ctx) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent; ctx.fillRect(0, 0, w, h * 0.17);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fitText(ctx, title, w / 2, h * 0.085, w * 0.9, h * 0.09, BOLD_FONT, '800');
    ctx.fillStyle = fg; ctx.textAlign = 'left';
    let y = h * 0.26;
    for (const l of lines) {
      if (l === '---') { ctx.fillStyle = '#bbb'; ctx.fillRect(w * 0.08, y - 4, w * 0.84, 2); ctx.fillStyle = fg; y += h * 0.04; continue; }
      fitText(ctx, l, w * 0.08, y, w * 0.84, h * 0.055, BOLD_FONT, '500');
      y += h * 0.075;
    }
  });
}

// Textura de "documento" (papéis sobre a mesa, quadros de alvarás)
export function paperTex(seed = 1) {
  return signTexture('papel_' + seed, 128, 180, (ctx, w, h) => {
    ctx.fillStyle = '#fbfbf8'; ctx.fillRect(0, 0, w, h);
    let s = seed * 9301;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    ctx.fillStyle = '#333'; ctx.fillRect(12, 12, 60 + r() * 40, 6);
    for (let y = 30; y < h - 14; y += 7) {
      if (r() < 0.12) { y += 4; continue; }
      ctx.fillStyle = r() < 0.08 ? '#2b5aa8' : '#8a8a8a';
      ctx.fillRect(12, y, (w - 24) * (0.5 + r() * 0.5), 2);
    }
    if (seed % 3 === 0) { ctx.strokeStyle = '#999'; ctx.strokeRect(12, h * 0.55, w - 24, h * 0.3); }
  });
}

// Bandeiras de cartões aceitos (sem logotipos de terceiros: apenas nomes)
export function cardsTex() {
  return signTexture('cartoes', 256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = SHELL_RED; ctx.fillRect(0, 0, w, 44);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `800 21px ${BOLD_FONT}`; ctx.fillText('ACEITAMOS OS CARTÕES', w / 2, 29);
    const names = ['DÉBITO', 'CRÉDITO', 'FROTA', 'VALE', 'PIX', 'VOUCHER', 'TICKET', 'CONVÊNIO', 'CHEQUE*', 'APP'];
    ctx.font = `700 19px ${BOLD_FONT}`;
    names.forEach((n, i) => {
      const x = i % 2 ? w * 0.73 : w * 0.27, y = 80 + Math.floor(i / 2) * 58;
      ctx.fillStyle = ['#1a3c8f', '#c8102e', '#0d7a3e', '#e87722', '#00a19a'][i % 5];
      ctx.fillRect(x - 52, y - 20, 104, 34);
      ctx.fillStyle = '#fff'; ctx.fillText(n, x, y + 4);
    });
  });
}

export function shellSelectTex() {
  return signTexture('shell_select', 1024, 320, (ctx, w, h) => {
    ctx.fillStyle = '#2b201a'; ctx.fillRect(0, 0, w, h);
    drawPecten(ctx, h * 0.55, h / 2, h * 0.62);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = `500 ${h * 0.2}px ${SIGN_FONT}`; ctx.fillText('Shell', h * 1.05, h * 0.42);
    ctx.font = `600 ${h * 0.36}px ${SIGN_FONT}`; ctx.fillText('Select', h * 1.02, h * 0.8);
  });
}

// Letreiro da fachada da loja conforme foto 10 (marca da loja de conveniência)
export function pralevarTex() {
  return signTexture('pralevar', 1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#f8f8f6'; ctx.fillRect(0, 0, w, h);
    // símbolo "V" em degradê (amarelo → laranja → azul)
    const g = ctx.createLinearGradient(80, 0, 330, 0);
    g.addColorStop(0, '#f6b51b'); g.addColorStop(0.5, '#f27a2a'); g.addColorStop(1, '#3a9ad9');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(90, 170); ctx.lineTo(190, 170); ctx.lineTo(230, 280); ctx.lineTo(300, 160); ctx.lineTo(360, 160); ctx.lineTo(250, 350); ctx.lineTo(200, 350); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const tg = ctx.createLinearGradient(300, 0, 960, 0);
    tg.addColorStop(0, '#f39a1e'); tg.addColorStop(0.45, '#e9714b'); tg.addColorStop(1, '#4aa3d8');
    ctx.fillStyle = tg; ctx.font = `600 150px ${SIGN_FONT}`; ctx.fillText('pralevar', 300, 330);
  });
}

export function bemVindoTex() {
  return signTexture('bemvindo', 1024, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e02a2e'); g.addColorStop(1, '#b71519');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${h * 0.42}px ${SIGN_FONT}`; ctx.fillText('Bem-vindo', w / 2, h * 0.52);
  });
}

// Letras "CAIXA" (amarelas) e "ESCRITÓRIO" para os vidros
export function glassLettersTex(text, color = '#f5b800') {
  return letteringTex('vidro_' + text, text, color, { w: 1024, h: 220, font: BOLD_FONT, weight: '900', size: 0.75 });
}

export { THREE };
