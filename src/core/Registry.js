// =============================================================================
// Registry.js — gerenciador de ELEMENTOS modulares.
// • Cada elemento do arquivo de configuração vira um Object3D independente.
// • Ajustes (painel de inspeção) são gravados como "overrides" por ID, sem
//   alterar o arquivo-base. Mover um elemento não afeta nenhum outro.
// • Alterar dimensões/material reconstrói SOMENTE aquele elemento.
// • Versionamento: snapshots nomeados (localStorage), histórico de alterações,
//   exportação/importação em JSON e restauração de versões anteriores.
// =============================================================================
import * as THREE from 'three';

const LS_OVR = 'posto3d.overrides.v1';
const LS_VER = 'posto3d.versoes.v1';
const LS_LOG = 'posto3d.historico.v1';

const deg = THREE.MathUtils.degToRad;
const clone = (o) => JSON.parse(JSON.stringify(o));

function deepMerge(a, b) {
  const out = Array.isArray(a) ? [...a] : { ...a };
  for (const k of Object.keys(b || {})) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) out[k] = deepMerge(a[k], b[k]);
    else out[k] = b[k];
  }
  return out;
}

export class Registry {
  constructor(scene, ctx, builders) {
    this.scene = scene;
    this.ctx = ctx;
    this.builders = builders;
    this.base = new Map();
    this.objects = new Map();
    this.overrides = this.loadJSON(LS_OVR, {});
    this.listeners = [];
  }
  loadJSON(k, def) { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } }
  saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } }

  register(defs) { for (const d of defs) this.base.set(d.id, clone(d)); }
  ids() { return [...this.base.keys()]; }
  def(id) { const b = this.base.get(id); return b ? deepMerge(b, this.overrides[id] || {}) : null; }
  baseDef(id) { return this.base.get(id); }
  isModified(id) { return !!this.overrides[id]; }

  async buildAll(onProgress) {
    const ids = this.ids();
    for (let i = 0; i < ids.length; i++) {
      this.build(ids[i]);
      if (onProgress && i % 6 === 0) { onProgress(i / ids.length, ids[i]); await new Promise((r) => setTimeout(r, 0)); }
    }
  }

  build(id) {
    const d = this.def(id);
    if (!d) return null;
    this.dispose(id);
    const fn = this.builders[d.tipo];
    if (!fn) { console.warn('Sem construtor para tipo', d.tipo, id); return null; }
    this.ctx.beginElement(id);
    let obj;
    try { obj = fn(d, this.ctx); } catch (e) { console.error('Erro construindo', id, e); this.ctx.endElement(); return null; }
    if (!obj) { this.ctx.endElement(); return null; }
    obj.name = id;
    obj.userData.elementId = id;
    obj.traverse((o) => { o.userData.elementId = id; });
    this.applyTransform(obj, d);
    this.scene.add(obj);
    this.objects.set(id, obj);
    this.ctx.endElement(obj);
    return obj;
  }

  applyTransform(obj, d) {
    const [x, y, z] = d.pos || [0, 0, 0];
    const [rx, ry, rz] = d.rot || [0, 0, 0];
    const [sx, sy, sz] = d.escala || [1, 1, 1];
    obj.position.set(x, y, z);
    obj.rotation.set(deg(rx), deg(ry), deg(rz));
    obj.scale.set(sx, sy, sz);
    obj.updateMatrixWorld(true);
  }

  dispose(id) {
    const old = this.objects.get(id);
    if (old) {
      this.scene.remove(old);
      old.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData?.shared) { /* geometria em cache é compartilhada */ } });
    }
    this.ctx.removeElement(id);
    this.objects.delete(id);
  }

  // Atualiza um elemento. Transformações são aplicadas sem reconstrução.
  update(id, patch, { log = true, label } = {}) {
    const before = clone(this.overrides[id] || {});
    this.overrides[id] = deepMerge(this.overrides[id] || {}, patch);
    this.saveJSON(LS_OVR, this.overrides);
    const onlyTransform = Object.keys(patch).every((k) => ['pos', 'rot', 'escala'].includes(k));
    const obj = this.objects.get(id);
    if (onlyTransform && obj) {
      this.applyTransform(obj, this.def(id));
      this.ctx.elementMoved(id, obj);
    } else this.build(id);
    if (log) this.log({ id, acao: label || 'ajuste', antes: before, depois: clone(this.overrides[id]) });
    this.emit(id);
  }

  reset(id) {
    delete this.overrides[id];
    this.saveJSON(LS_OVR, this.overrides);
    this.build(id);
    this.log({ id, acao: 'restaurado ao original' });
    this.emit(id);
  }

  // --------------------------------------------------------- histórico ----
  log(entry) {
    const h = this.loadJSON(LS_LOG, []);
    h.push({ quando: new Date().toISOString(), ...entry });
    while (h.length > 500) h.shift();
    this.saveJSON(LS_LOG, h);
  }
  history() { return this.loadJSON(LS_LOG, []); }

  // ---------------------------------------------------------- versões ----
  versions() { return this.loadJSON(LS_VER, []); }
  saveVersion(label) {
    const v = this.versions();
    const modificados = Object.keys(this.overrides);
    v.push({ id: Date.now(), label: label || `Versão ${v.length + 1}`, quando: new Date().toISOString(), modificados, overrides: clone(this.overrides) });
    this.saveJSON(LS_VER, v);
    this.log({ id: '*', acao: `versão salva: ${label || ''}`, modificados });
    return v[v.length - 1];
  }
  restoreVersion(vid) {
    const v = this.versions().find((x) => x.id === vid);
    if (!v) return;
    // backup automático antes de restaurar (não destrutivo)
    this.saveVersion(`Backup automático antes de restaurar “${v.label}”`);
    const changed = new Set([...Object.keys(this.overrides), ...Object.keys(v.overrides)]);
    this.overrides = clone(v.overrides);
    this.saveJSON(LS_OVR, this.overrides);
    for (const id of changed) this.build(id);
    this.log({ id: '*', acao: `versão restaurada: ${v.label}` });
    this.emit('*');
  }
  deleteVersion(vid) { this.saveJSON(LS_VER, this.versions().filter((x) => x.id !== vid)); }
  exportJSON() {
    return JSON.stringify({ formato: 'posto3d-ajustes', versao: 1, exportadoEm: new Date().toISOString(), overrides: this.overrides, historico: this.history() }, null, 2);
  }
  importJSON(text) {
    const data = JSON.parse(text);
    if (!data.overrides) throw new Error('Arquivo sem "overrides"');
    this.saveVersion('Backup automático antes de importar');
    const changed = new Set([...Object.keys(this.overrides), ...Object.keys(data.overrides)]);
    this.overrides = data.overrides;
    this.saveJSON(LS_OVR, this.overrides);
    for (const id of changed) if (this.base.has(id)) this.build(id);
    this.log({ id: '*', acao: 'ajustes importados' });
    this.emit('*');
  }
  // Config efetiva completa (base + ajustes) para exportar como novo arquivo-base
  exportEffectiveConfig() { return JSON.stringify(this.ids().map((id) => this.def(id)), null, 2); }

  onChange(fn) { this.listeners.push(fn); }
  emit(id) { for (const fn of this.listeners) fn(id); }
}
