// =============================================================================
// Interaction.js — detecção do objeto apontado (centro da tela em 1ª/3ª
// pessoa, ponteiro do mouse/toque nos demais modos), aviso "E — ação" e
// seleção de elementos no modo inspeção.
// =============================================================================
import * as THREE from 'three';
import { aparece } from '../core/Mesclagem.js';

const _sp = new THREE.Sphere();
const isOccluder = (e) => !e.walk && /^(PAREDE|PORTA|FACHADA|VITRINE|GUICHE|VIDRO)/.test(e.elementId || '');

export class Interaction {
  constructor(engine, ctx, player, input, ui) {
    this.engine = engine; this.ctx = ctx; this.player = player; this.input = input; this.ui = ui;
    this.ray = new THREE.Raycaster();
    this.ray.layers.enable(29);   // peças escondidas pela oclusão (OclusaoPortais) continuam clicáveis
    this.mouse = new THREE.Vector2();
    this.hover = null; this.acc = 0;
    this.onSelect = null;
    const dom = engine.renderer.domElement;
    let down = null;
    dom.addEventListener('pointermove', (e) => { const r = dom.getBoundingClientRect(); this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); });
    dom.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    dom.addEventListener('pointerup', (e) => {
      if (!down) return; const moved = Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y); down = null;
      if (moved > 6 || e.button !== 0) return;
      const m = this.player.mode;
      if (m === 'inspect') this.selectAt(e);
      else if (m === 'orbit') { this.updateHover(true); this.trigger(); }
    });
  }
  // o bico que está na mão não entra na mira
  interactables() { const mao = this.ctx.services?.fueling?.selfService; const b = mao?.state === 'na_mao' ? mao.n?.nozzle : null; return this.ctx.interactables.filter((e) => e.obj !== b && aparece(e.obj)).map((e) => e.obj); }

  // Esfera em mundo que contém as esferas que o próprio raycast de cada malha usa para descartar
  // (esfera da geometria × matrixWorld atual). Não atualiza matrizes nem calcula poses: só lê.
  // null = sem filtro (personagens com esqueleto, linhas, pontos e sprites têm teste próprio).
  esfera(obj) {
    const c = obj.userData.__esf || (obj.userData.__esf = new THREE.Sphere());
    c.makeEmpty();
    let livre = false;
    obj.traverse((m) => {
      if (livre || !(m.isMesh || m.isLine || m.isPoints || m.isSprite)) return;
      if (!m.isMesh || m.isSkinnedMesh) { livre = true; return; }
      if (m.isInstancedMesh) { if (m.boundingSphere === null) m.computeBoundingSphere(); _sp.copy(m.boundingSphere); }
      else { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); _sp.copy(m.geometry.boundingSphere); }
      _sp.applyMatrix4(m.matrixWorld);
      if (c.isEmpty()) c.copy(_sp); else c.union(_sp);
    });
    return livre ? null : c;
  }
  pick(ndc, maxDist) {
    this.ray.setFromCamera(ndc, this.engine.camera);
    this.ray.far = maxDist;
    // pré-filtro exato (o mesmo descarte que o raycast faria, peça por peça): só entram os interativos cuja esfera o raio cruza dentro do alcance
    // (evita percorrer os triângulos de carros e móveis distantes a cada 0,1 s)
    const o = this.ray.ray.origin, cand = [];
    for (const obj of this.interactables()) {
      const sp = this.esfera(obj);
      if (!sp) { cand.push(obj); continue; }            // sem filtro
      if (sp.isEmpty()) continue;                        // nada que o raio possa acertar
      if (o.distanceTo(sp.center) - sp.radius > maxDist) continue;
      if (!this.ray.ray.intersectsSphere(sp)) continue;
      cand.push(obj);
    }
    const hits = this.ray.intersectObjects(cand, true);
    for (const h of hits) {
      let o = h.object, spec = null;
      while (o && !spec) { spec = o.userData.interact; o = o.parent; }
      if (!spec) continue;
      // oclusão por paredes/portas (AABB)
      const a = this.ray.ray.origin, dir = this.ray.ray.direction;
      const end = a.clone().addScaledVector(dir, Math.max(0, h.distance - 0.25));
      if (this.ctx.collision.segmentHit(a, end, isOccluder) < a.distanceTo(end) - 0.01) return null;
      return { spec, hit: h };
    }
    return null;
  }
  updateHover(force = false) {
    const m = this.player.mode;
    if (m === 'cine' || m === 'inspect') { this.setHover(null); return; }
    let ndc, maxDist;
    if (m === 'fp' || m === 'tp') {
      if (this.input.touch && this.input.tapPoint && force) { const r = this.engine.renderer.domElement.getBoundingClientRect(); ndc = new THREE.Vector2(((this.input.tapPoint.x - r.left) / r.width) * 2 - 1, -((this.input.tapPoint.y - r.top) / r.height) * 2 + 1); }
      else ndc = new THREE.Vector2(0, 0);
      maxDist = m === 'fp' ? 3.2 : 3.2 + this.player.tpDist;
    } else { ndc = this.mouse; maxDist = 400; }
    this.setHover(m === 'fp' || m === 'tp' ? this.mirar(ndc, maxDist) : this.pick(ndc, maxDist));
  }
  // Mira com ajuda: o que está no centro vale; mas bico e tampinha (pequenos) ganham se estiverem
  // bem perto do centro, e, sem nada no centro, vale o que estiver em volta. Um alvo só.
  mirar(ndc, maxDist) {
    const h = this.pick(ndc, maxDist); if (h?.spec.prioridade) return h;
    const asp = this.engine.camera.aspect || 1, r1 = this.input.touch ? 0.05 : 0.02, volta = new THREE.Vector2(); let reserva = null;
    for (const r of this.input.touch ? [r1, r1 * 2.1] : [r1]) for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + (r > r1 ? 0.39 : 0); volta.set(ndc.x + Math.cos(a) * r * (asp < 1 ? 1 / asp : 1) * 0.8, ndc.y + Math.sin(a) * r * (asp < 1 ? 1 : asp) * 0.8);
      const q = this.pick(volta, maxDist); if (q?.spec.prioridade) return q; if (!h && !reserva && r === r1) reserva = q;
    }
    return h || reserva;
  }
  setHover(h) {
    this.hover = h;
    if (!h) { this.ui.prompt(null); this.input.mostrarAcao?.(null); return; }
    const label = typeof h.spec.label === 'function' ? h.spec.label(h.hit) : h.spec.label;
    this.ui.prompt({ label, icon: h.spec.icon }); this.input.mostrarAcao?.(h.spec.icon);
  }
  trigger() {
    if (!this.hover) return false;
    try { this.hover.spec.action(this.hover.hit); } catch (e) { console.error(e); }
    this.ctx.services.audio?.click();
    this.acc = 1; // força atualização
    return true;
  }
  update(dt) {
    this.acc += dt;
    if (this.acc > 0.1) { this.acc = 0; this.updateHover(); }
    // em 1ª/3ª pessoa quem age é a mãozinha, no que está na mira; o toque na tela só olha em volta
    if (this.input.consumeAction('tap')) { const m = this.player.mode; if (m !== 'fp' && m !== 'tp') { this.updateHover(true); this.trigger(); } this.input.tapPoint = null; }
    if (this.input.actions.has('interact')) {
      this.input.actions.delete('interact');
      if (!this.player.seated) { this.updateHover(); if (this.trigger()) this.input.actions.delete('stand'); }
    }
  }
  selectAt(e) {
    const dom = this.engine.renderer.domElement, r = dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.engine.camera); this.ray.far = 1000;
    const hits = this.ray.intersectObjects(this.engine.scene.children, true);
    for (const h of hits) {
      if (h.object.userData.noPick || !aparece(h.object)) continue;
      if (h.object.material && h.object.material.visible === false) continue;
      const id = h.object.userData.elementId;
      if (id && id !== 'ILUMINACAO_001') { this.onSelect?.(id, h); return; }
    }
    this.onSelect?.(null);
  }
}
