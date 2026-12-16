// =============================================================================
// Checklist.js — checklist de fidelidade gerado a partir do arquivo central:
// cada elemento com status (fiel / parcial / estimado / criado), fontes e obs.
// =============================================================================
import { esc } from './UI.js';
import { download } from './UI.js';

const LBL = { fiel: '🟢 Fiel à referência', parcial: '🟡 Parcialmente documentado', estimado: '🟠 Estimado (não documentado)', criado: '🟣 Criação autorizada' };

export class Checklist {
  constructor(app) { this.app = app; }
  rows() { return this.app.registry.ids().map((id) => this.app.registry.def(id)).filter((d) => d.tipo !== 'parede' || true); }
  open(filter = '') {
    const rows = this.rows();
    const count = (s) => rows.filter((r) => r.status === s).length;
    const list = rows.filter((r) => !filter || r.status === filter);
    const b = this.app.ui.openModal(`<h2>✅ Checklist de fidelidade</h2>
      <p class="muted">Gerado do arquivo central <code>src/config/station.config.js</code>. Nenhuma medida foi confirmada no local: todas são <b>estimadas por escala</b> (portas 2,10 m, bombas, pessoas, carros, peças cerâmicas).</p>
      <div class="chips"><button data-f="">Todos (${rows.length})</button>${Object.keys(LBL).map((s) => `<button data-f="${s}" class="${filter === s ? 'on' : ''}">${LBL[s]} (${count(s)})</button>`).join('')}</div>
      <div class="table-wrap"><table class="grid"><tr><th>ID</th><th>Elemento</th><th>Ambiente</th><th>Status</th><th>Fontes</th><th>Obs.</th></tr>
      ${list.map((d) => `<tr><td><a href="#" data-id="${d.id}"><code>${d.id}</code></a></td><td>${esc(d.nome)}</td><td>${esc(d.ambiente)}</td><td>${LBL[d.status] || esc(d.status)}</td><td>${(d.fonte || []).join(', ')}</td><td>${esc(d.obs || '')}</td></tr>`).join('')}</table></div>
      <div class="row end"><button id="ck-csv">Exportar CSV</button></div>`, 'm-wide');
    b.querySelectorAll('[data-f]').forEach((x) => (x.onclick = () => this.open(x.dataset.f)));
    b.querySelectorAll('[data-id]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); this.app.ui.closeModal(); this.app.setMode('inspect'); this.app.inspector.select(a.dataset.id); this.app.inspector.focus(a.dataset.id); }));
    b.querySelector('#ck-csv').onclick = () => download('checklist_fidelidade.csv', [['id', 'nome', 'ambiente', 'status', 'fontes', 'obs']].concat(rows.map((d) => [d.id, d.nome, d.ambiente, d.status, (d.fonte || []).join(' '), d.obs || ''])).map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n'));
  }
}
