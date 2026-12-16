// =============================================================================
// Inspector.js — painel de inspeção/administração: lista de elementos por
// ambiente, propriedades (ID permanente, tipo, status, fonte), edição numérica
// de posição/rotação/escala/dimensões, troca de material, versões, histórico
// de alterações e exportação/importação. Regra NÃO DESTRUTIVA: ajustes são
// gravados como overrides por ID; o arquivo-base nunca é alterado.
// =============================================================================
import * as THREE from 'three';
import { materialNames, materialDescription } from '../core/Materials.js';
import { esc, h, $, download } from './UI.js';

const STATUS = { fiel: '🟢 Fiel', parcial: '🟡 Parcial', estimado: '🟠 Estimado', criado: '🟣 Criado (autorizado)' };

export class Inspector {
  constructor(app) {
    this.app = app; this.reg = app.registry;
    this.sel = null;
    this.el = h(`<aside id="inspector" class="hidden"><div class="ins-h"><b>🔍 Inspeção</b><input id="ins-q" placeholder="buscar ID, nome, tipo…"><button id="ins-x">✕</button></div>
      <div class="ins-tabs"><button data-t="lista" class="on">Elementos</button><button data-t="props">Propriedades</button><button data-t="versoes">Versões</button><button data-t="log">Alterações</button></div>
      <div class="ins-body"></div></aside>`);
    document.body.appendChild(this.el);
    this.body = $('.ins-body', this.el);
    $('#ins-x', this.el).onclick = () => this.app.setMode('orbit');
    $('#ins-q', this.el).oninput = () => this.tab('lista');
    this.el.querySelector('.ins-tabs').onclick = (e) => { const t = e.target.dataset.t; if (t) this.tab(t); };
    this.helper = new THREE.BoxHelper(undefined, 0xffd400);
    this.helper.visible = false; this.helper.userData.noPick = true; this.helper.material.depthTest = false; this.helper.renderOrder = 999;
    app.engine.scene.add(this.helper);
    this.reg.onChange((id) => { if (this.sel && (id === this.sel || id === '*')) { this.highlight(); if (this.cur === 'props') this.tab('props'); } if (this.cur === 'log' || this.cur === 'versoes') this.tab(this.cur); });
  }
  show(v) { this.el.classList.toggle('hidden', !v); if (v) this.tab(this.sel ? 'props' : 'lista'); else this.helper.visible = false; }
  select(id) {
    this.sel = id; this.highlight();
    if (id) { this.show(true); this.tab('props'); }
  }
  highlight() {
    const o = this.sel && this.reg.objects.get(this.sel);
    if (o) { this.helper.setFromObject(o); this.helper.visible = true; } else this.helper.visible = false;
  }
  focus(id) {
    const o = this.reg.objects.get(id); if (!o) return;
    const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()).length();
    const cam = this.app.engine.camera, ctl = this.app.player.orbit;
    const dir = cam.position.clone().sub(ctl.target).normalize();
    ctl.target.copy(c); cam.position.copy(c).addScaledVector(dir, Math.max(1.2, s * 1.1));
  }
  tab(t) {
    this.cur = t;
    this.el.querySelectorAll('.ins-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
    this[t]();
  }
  lista() {
    const q = $('#ins-q', this.el).value.toLowerCase();
    const groups = {};
    for (const id of this.reg.ids()) {
      const d = this.reg.def(id);
      if (q && !`${id} ${d.nome} ${d.tipo} ${d.ambiente}`.toLowerCase().includes(q)) continue;
      (groups[d.ambiente || 'Outros'] ||= []).push(d);
    }
    this.body.innerHTML = Object.entries(groups).map(([amb, list]) => `<details ${q ? 'open' : ''}><summary>${esc(amb)} <small>(${list.length})</small></summary>${list.map((d) => `<div class="ins-item ${d.id === this.sel ? 'on' : ''}" data-id="${d.id}"><code>${d.id}</code> ${esc(d.nome)} <span class="st st-${d.status}">${(STATUS[d.status] || d.status).split(' ')[0]}</span>${this.reg.isModified(d.id) ? ' <span title="ajustado">✎</span>' : ''}</div>`).join('')}</details>`).join('');
    this.body.querySelectorAll('.ins-item').forEach((it) => (it.onclick = () => { this.select(it.dataset.id); this.focus(it.dataset.id); }));
  }
  props() {
    const id = this.sel;
    if (!id) { this.body.innerHTML = '<p class="muted">Clique em um elemento na cena (modo inspeção) ou escolha na lista.</p>'; return; }
    const d = this.reg.def(id), base = this.reg.baseDef(id);
    const num = (path, v, step = 0.01) => `<input type="number" step="${step}" data-p="${path}" value="${+(+v).toFixed(4)}">`;
    const vec = (k, step) => `<div class="vec"><b>${k}</b>${[0, 1, 2].map((i) => num(`${k}.${i}`, d[k]?.[i] ?? (k === 'escala' ? 1 : 0), step)).join('')}</div>`;
    const dims = Object.entries(d.dims || {}).filter(([, v]) => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean');
    const mats = materialNames();
    this.body.innerHTML = `<div class="props">
      <h3><code>${id}</code></h3><p>${esc(d.nome)}</p>
      <table class="kv"><tr><td>Tipo</td><td>${esc(d.tipo)}</td></tr><tr><td>Ambiente</td><td>${esc(d.ambiente)}</td></tr>
      <tr><td>Status</td><td>${STATUS[d.status] || esc(d.status)}</td></tr><tr><td>Medidas</td><td>${d.medida === 'confirmada' ? 'confirmadas' : 'estimadas (escala nas fotos)'}</td></tr>
      <tr><td>Fontes</td><td>${(d.fonte || []).map((f) => `<a href="#" data-ref="${f}">${f}</a>`).join(', ') || '—'}</td></tr>
      ${d.relacao ? `<tr><td>Relação</td><td>${esc(d.relacao)}</td></tr>` : ''}${d.obs ? `<tr><td>Obs.</td><td>${esc(d.obs)}</td></tr>` : ''}</table>
      <h4>Transformação</h4>${vec('pos', 0.01)}${vec('rot', 1)}${vec('escala', 0.01)}
      <div class="nudge">Mover: <button data-n="0,-0.1">X−</button><button data-n="0,0.1">X+</button><button data-n="2,-0.1">Z−</button><button data-n="2,0.1">Z+</button><button data-n="1,0.05">Y+</button><button data-n="1,-0.05">Y−</button><button data-r="15">⟲15°</button></div>
      ${dims.length ? `<h4>Dimensões / parâmetros</h4><div class="dims">${dims.map(([k, v]) => `<label>${esc(k)} ${typeof v === 'number' ? num('dims.' + k, v) : typeof v === 'boolean' ? `<input type="checkbox" data-p="dims.${k}" ${v ? 'checked' : ''}>` : `<input data-p="dims.${k}" value="${esc(v)}">`}</label>`).join('')}</div>` : ''}
      <h4>Material</h4><select data-p="material">${mats.map((m) => `<option value="${m}" ${m === d.material ? 'selected' : ''}>${esc(m)} — ${esc(materialDescription(m))}</option>`).join('')}${mats.includes(d.material) ? '' : `<option selected>${esc(d.material)}</option>`}</select>
      <div class="row"><button id="i-apply" class="primary">Aplicar</button><button id="i-focus">Enquadrar</button><button id="i-reset" ${this.reg.isModified(id) ? '' : 'disabled'}>Restaurar original</button></div>
      ${this.reg.isModified(id) ? `<details><summary>Original (arquivo-base)</summary><pre>${esc(JSON.stringify({ pos: base.pos, rot: base.rot, escala: base.escala, dims: base.dims, material: base.material }, null, 1))}</pre></details>` : ''}
    </div>`;
    const b = this.body;
    const collect = () => {
      const patch = {};
      b.querySelectorAll('[data-p]').forEach((inp) => {
        const parts = inp.dataset.p.split('.');
        let v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? parseFloat(inp.value) : inp.value;
        if (inp.type === 'number' && !Number.isFinite(v)) return;
        if (parts[0] === 'pos' || parts[0] === 'rot' || parts[0] === 'escala') { patch[parts[0]] ||= [...(d[parts[0]] || (parts[0] === 'escala' ? [1, 1, 1] : [0, 0, 0]))]; patch[parts[0]][+parts[1]] = v; }
        else if (parts[0] === 'dims') { patch.dims ||= {}; if (d.dims[parts[1]] !== v) patch.dims[parts[1]] = v; }
        else if (parts[0] === 'material' && v !== d.material) patch.material = v;
      });
      for (const k of ['pos', 'rot', 'escala']) if (patch[k] && JSON.stringify(patch[k]) === JSON.stringify(d[k])) delete patch[k];
      if (patch.dims && !Object.keys(patch.dims).length) delete patch.dims;
      return patch;
    };
    // transformações aplicam em tempo real; demais ao clicar Aplicar
    b.querySelectorAll('.vec input').forEach((inp) => (inp.onchange = () => { const p = collect(); const t = {}; for (const k of ['pos', 'rot', 'escala']) if (p[k]) t[k] = p[k]; if (Object.keys(t).length) this.reg.update(id, t, { label: 'transformação' }); }));
    $('#i-apply', b).onclick = () => { const p = collect(); if (Object.keys(p).length) { this.reg.update(id, p, { label: 'edição no painel' }); this.app.afterRebuild(id); this.app.ui.toast(`${id} atualizado (somente este elemento foi reconstruído).`); } };
    $('#i-focus', b).onclick = () => this.focus(id);
    $('#i-reset', b).onclick = () => { if (confirm(`Restaurar ${id} ao arquivo-base?`)) { this.reg.reset(id); this.app.afterRebuild(id); } };
    b.querySelectorAll('[data-n]').forEach((bt) => (bt.onclick = () => { const [ax, dv] = bt.dataset.n.split(',').map(Number); const p = [...d.pos]; p[ax] = +(p[ax] + dv).toFixed(4); this.reg.update(id, { pos: p }, { label: 'mover' }); }));
    b.querySelectorAll('[data-r]').forEach((bt) => (bt.onclick = () => { const r = [...(d.rot || [0, 0, 0])]; r[1] = (r[1] + 15) % 360; this.reg.update(id, { rot: r }, { label: 'girar' }); }));
    b.querySelectorAll('[data-ref]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); this.app.compare.toggle(true, a.dataset.ref); }));
  }
  versoes() {
    const v = this.reg.versions().slice().reverse();
    this.body.innerHTML = `<div class="row"><input id="v-name" placeholder="Nome da versão"><button id="v-save" class="primary">Salvar versão</button></div>
      <p class="muted">${Object.keys(this.reg.overrides).length} elemento(s) ajustado(s) em relação ao arquivo-base.</p>
      ${v.map((x) => `<div class="ver"><b>${esc(x.label)}</b><small>${new Date(x.quando).toLocaleString('pt-BR')} · ${x.modificados.length} elem.</small><button data-r="${x.id}">Restaurar</button><button data-d="${x.id}" class="mini">✕</button></div>`).join('') || '<p class="muted">Nenhuma versão salva.</p>'}
      <h4>Backup / troca de arquivos</h4><div class="row"><button id="v-exp">Exportar ajustes (JSON)</button><label class="btn">Importar ajustes<input type="file" id="v-imp" accept=".json" hidden></label></div>
      <div class="row"><button id="v-full">Exportar configuração efetiva completa</button></div>`;
    const b = this.body;
    $('#v-save', b).onclick = () => { this.reg.saveVersion($('#v-name', b).value); this.tab('versoes'); };
    b.querySelectorAll('[data-r]').forEach((bt) => (bt.onclick = () => { if (confirm('Restaurar esta versão? Um backup automático do estado atual será criado.')) { this.reg.restoreVersion(+bt.dataset.r); this.app.afterRebuild('*'); } }));
    b.querySelectorAll('[data-d]').forEach((bt) => (bt.onclick = () => { if (confirm('Excluir esta versão?')) { this.reg.deleteVersion(+bt.dataset.d); this.tab('versoes'); } }));
    $('#v-exp', b).onclick = () => download(`posto3d_ajustes_${Date.now()}.json`, this.reg.exportJSON(), 'application/json');
    $('#v-full', b).onclick = () => download('posto3d_config_efetiva.json', this.reg.exportEffectiveConfig(), 'application/json');
    $('#v-imp', b).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { this.reg.importJSON(await f.text()); this.app.afterRebuild('*'); this.app.ui.toast('Ajustes importados (backup automático criado).'); } catch (err) { alert('Arquivo inválido: ' + err.message); } };
  }
  log() {
    const l = this.reg.history().slice().reverse().slice(0, 200);
    this.body.innerHTML = l.map((e) => `<div class="log"><small>${new Date(e.quando).toLocaleString('pt-BR')}</small> <code>${esc(e.id)}</code> ${esc(e.acao)}${e.depois ? `<pre>${esc(JSON.stringify(e.depois))}</pre>` : ''}</div>`).join('') || '<p class="muted">Nenhuma alteração registrada.</p>';
  }
}
