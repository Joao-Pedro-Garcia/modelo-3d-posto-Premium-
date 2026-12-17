// =============================================================================
// Compare.js — sistema de comparação com as referências (fotos e quadros dos
// vídeos): presets de câmera aproximando o ponto de vista de cada foto,
// visualização lado a lado ou sobreposta (opacidade ajustável).
// Os presets são estimativas e podem ser refinados e salvos pelo usuário.
// =============================================================================
import * as THREE from 'three';
import { esc, h, $ } from './UI.js';

const imgs = import.meta.glob('../assets/referencias/*.jpg', { eager: true, query: '?url', import: 'default' });
const URLS = Object.fromEntries(Object.entries(imgs).map(([k, v]) => [k.split('/').pop().replace('.jpg', ''), v]));

// [descrição, posição câmera, alvo, fov]
export const PRESETS = {
  foto01: ['Fachada: Troca de Óleo e Caixa', [1.0, 1.55, -5.6], [2.2, 2.6, -12], 72],
  foto02: ['Pátio: ilhas e totem (lado oeste)', [2.0, 1.55, -6.0], [-19.0, 2.0, 4.0], 70],
  foto03: ['Ilha 3/4 (BOX 833 601) vista do oeste', [-10.0, 1.55, -0.6], [-5.8, 2.6, 1.8], 66],
  foto04: ['Fachada: Sanitários e loja', [2.2, 1.55, -9.2], [-10, 2.4, -12.2], 72],
  foto05: ['Ilha 3/4 vista do oeste', [-10.4, 1.5, 2.2], [-5.8, 1.9, 1.3], 66],
  foto06: ['Ilha e totem', [-1.0, 1.5, -3.0], [-19.4, 2.6, 3.0], 68],
  foto07: ['Troca de Óleo, Caixa e Administração', [-4.2, 1.55, -4.8], [8.5, 2.2, -9.5], 74],
  foto08: ['Caixa por dentro (bancada e PCs)', [5.2, 1.45, -14.7], [7.6, 1.15, -12.2], 76],
  foto09: ['Totem (lado oeste, junto à rua)', [-9.5, 1.5, -1.5], [-19.4, 3.0, 3.0], 68],
  foto10: ['Fachada da loja (pralevar / Bem-vindo)', [-11.3, 1.6, -3.2], [-11.6, 2.6, -12], 70],
  foto11: ['Caixa por dentro (armário de vidro)', [6.9, 1.5, -12.8], [4.9, 1.5, -14.8], 76],
  foto12: ['Porta do WC masculino', [-5.5, 1.55, -10.9], [-5.5, 1.35, -12.2], 70],
  foto13: ['WC: divisórias das cabines', [-3.2, 1.55, -13.0], [-3.8, 0.9, -16.5], 70],
  foto14: ['WC masculino: bancada e lixeira', [-5.3, 1.7, -12.5], [-4.75, 0.95, -15.4], 70],
  foto15: ['Administração: persiana', [11.3, 1.45, -6.4], [8.1, 1.5, -7.2], 66],
  foto16: ['Administração: TV CFTV', [10.4, 1.45, -7.6], [9.0, 1.8, -9.7], 66],
  rua01: ['Rua oeste: testeira, quina NO com o Pecten e lateral da loja', [-36.5, 1.5, -21.0], [-15.5, 5.2, -6.0], 64],
  rua02: ['Rua oeste: face oeste da testeira e quina SO curva', [-31.0, 1.35, 4.5], [-12.0, 4.6, -3.5], 66],
  rua03: ['Rua oeste: vizinho comercial, lateral da loja e testeira', [-36.0, 1.5, -27.5], [-15.0, 4.4, -8.0], 64],
  ia_select: ['Referência de estilo (IA) — interior da loja', [-11.2, 1.65, -12.7], [-12.6, 1.3, -17.4], 72],
  // Quadros dos 3 vídeos do escritório (percurso contínuo …1165 → …1166 → …1167).
  // Pessoas desfocadas nos quadros. Celular na vertical: FOV vertical ≈ 69°.
  video01: ['Escritório (…1165 0,0 s): aparador com flores, mesa, extintor, armário', [10.6, 1.5, -11.2], [8.4, 1.2, -14.8], 69],
  video02: ['Escritório (…1165 2,0 s): armário, porta marrom do banheiro, split', [10.4, 1.5, -11.0], [9.9, 1.5, -15.2], 69],
  video03: ['Escritório (…1165 3,4 s): painel preto e mesa em L, logo em frente à porta de entrada', [8.9, 1.5, -10.9], [11.8, 1.25, -11.9], 69],
  video04: ['Escritório (…1165 4,5 s): quadros e porta preta dos funcionários', [9.3, 1.5, -11.6], [11.8, 1.7, -10.6], 69],
  video05: ['Escritório (…1165 6,6 s): porta de vidro com grade', [10.4, 1.5, -11.9], [8.0, 1.5, -10.6], 69],
  video06: ['Sala de apoio (…1165 12,5 s): multifuncional e porta marrom do Arquivo', [12.6, 1.5, -10.4], [13.4, 1.3, -15.2], 69],
  video07: ['Diretoria (…1167 7,5 s): mesa, frigobar, armário espelhado', [10.0, 1.4, -8.4], [12.7, 1.1, -7.6], 69],
  video08: ['Diretoria (…1167 9,5 s): segunda mesa e estante', [11.8, 1.5, -7.2], [11.0, 1.0, -3.2], 69],
  video09: ['Diretoria (…1167 11,2 s): sofá sob a janela alta', [13.0, 1.4, -6.2], [15.0, 1.1, -5.0], 69],
  video10: ['Banheiro da Diretoria (…1167 15,9 s): cuba preta e bancada branca', [13.65, 1.5, -7.75], [14.7, 1.0, -8.8], 69],
};
const LS = 'posto3d.presets.v1';

export class Compare {
  constructor(app) {
    this.app = app;
    this.custom = JSON.parse(localStorage.getItem(LS) || '{}');
    this.el = h(`<aside id="compare" class="hidden">
      <div class="cmp-h"><b>🖼️ Comparar com referências</b><button id="cmp-x">✕</button></div>
      <div class="cmp-ctl"><div class="seg"><button data-v="lado" class="on">Lado a lado</button><button data-v="sobre">Sobreposição</button></div>
      <label>Opacidade <input type="range" id="cmp-op" min="0" max="1" step="0.05" value="0.5"></label></div>
      <div class="cmp-list"></div>
      <div class="cmp-cur"></div></aside>`);
    document.body.appendChild(this.el);
    this.overlay = h('<div id="cmp-overlay" class="hidden"><img alt=""></div>');
    document.body.appendChild(this.overlay);
    this.view = 'lado';
    $('#cmp-x', this.el).onclick = () => this.toggle(false);
    this.el.querySelector('.seg').onclick = (e) => { const v = e.target.dataset.v; if (!v) return; this.view = v; this.el.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); this.render(); };
    $('#cmp-op', this.el).oninput = () => this.render();
    const list = $('.cmp-list', this.el);
    list.innerHTML = Object.keys(PRESETS).filter((k) => URLS[k]).map((k) => `<button data-k="${k}"><img src="${URLS[k]}" alt=""><span>${k}</span></button>`).join('');
    list.onclick = (e) => { const k = e.target.closest('button')?.dataset.k; if (k) this.go(k); };
  }
  preset(k) { return this.custom[k] || PRESETS[k]; }
  toggle(v = this.el.classList.contains('hidden'), key) {
    this.el.classList.toggle('hidden', !v);
    if (!v) { this.cur = null; this.render(); this.app.engine.camera.fov = 70; this.app.engine.camera.updateProjectionMatrix(); return; }
    if (key) this.go(key);
  }
  go(k) {
    this.cur = k;
    const [, pos, look, fov] = this.preset(k);
    const p = this.app.player;
    p.setMode('inspect');
    const cam = this.app.engine.camera;
    cam.position.set(...pos); p.orbit.target.set(...look); cam.fov = fov; cam.updateProjectionMatrix(); p.orbit.update();
    this.render();
  }
  render() {
    const k = this.cur, cur = $('.cmp-cur', this.el);
    this.el.querySelectorAll('.cmp-list button').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    const img = $('img', this.overlay);
    if (!k) { this.overlay.classList.add('hidden'); cur.innerHTML = ''; document.body.classList.remove('cmp-side'); return; }
    const [desc] = this.preset(k);
    img.src = URLS[k];
    const op = +$('#cmp-op', this.el).value;
    if (this.view === 'sobre') { this.overlay.className = 'over'; img.style.opacity = op; document.body.classList.remove('cmp-side'); }
    else { this.overlay.className = 'side'; img.style.opacity = 1; document.body.classList.add('cmp-side'); }
    this.app.engine.onResize();
    cur.innerHTML = `<b>${esc(k)}</b> — ${esc(desc)}<br><small>Ponto de vista ESTIMADO. Ajuste a câmera (arrastar/roda) e salve para refinar.</small>
      <div class="row"><button id="cmp-save">Salvar ponto de vista</button>${this.custom[k] ? '<button id="cmp-reset">Restaurar preset</button>' : ''}</div>`;
    $('#cmp-save', cur).onclick = () => {
      const cam = this.app.engine.camera, t = this.app.player.orbit.target;
      this.custom[k] = [desc, cam.position.toArray().map((v) => +v.toFixed(2)), t.toArray().map((v) => +v.toFixed(2)), Math.round(cam.fov)];
      localStorage.setItem(LS, JSON.stringify(this.custom)); this.app.ui.toast('Ponto de vista salvo.'); this.render();
    };
    $('#cmp-reset', cur)?.addEventListener('click', () => { delete this.custom[k]; localStorage.setItem(LS, JSON.stringify(this.custom)); this.go(k); });
  }
}
export { URLS };
void THREE;
