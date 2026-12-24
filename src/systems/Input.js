// =============================================================================
// Input.js — teclado, mouse (pointer lock) e controles de toque (joystick
// virtual + arrastar para olhar + botões) para desktop e celular.
// =============================================================================
import * as THREE from 'three';

// Botão de toque sem atraso: age no instante em que o dedo encosta (não ao soltar), afunda na hora e
// segue o dedo mesmo se ele escorregar para fora. aoSoltar: para botões de segurar.
export function botao(el, aoTocar, aoSoltar = null) {
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ } el.classList.add('ap'); aoTocar(e); });
  const fim = (e) => { if (!el.classList.contains('ap')) return; el.classList.remove('ap'); aoSoltar?.(e); };
  el.addEventListener('pointerup', fim); el.addEventListener('pointercancel', fim); el.addEventListener('lostpointercapture', fim);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

export class Input {
  constructor(dom) {
    this.dom = dom;
    this.keys = new Set();
    this.look = { x: 0, y: 0 };
    this.actions = new Set();
    this.joy = { x: 0, z: 0 };
    this.sensitivity = parseFloat(localStorage.getItem('posto3d.sens') || '1');
    this.locked = false; this.lockAllowed = true;
    this.enabled = true;
    this.touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.listeners = {};
    addEventListener('keydown', (e) => {
      if (!this.enabled || e.target.closest?.('input,textarea,select')) return;
      this.keys.add(e.code);
      if (e.code === 'Space') { this.actions.add('jump'); e.preventDefault(); }
      if (e.code === 'KeyE' || e.code === 'KeyF') { this.actions.add('interact'); this.actions.add('stand'); }
      this.emit('key', e);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    dom.addEventListener('mousemove', (e) => { if (this.locked) { this.look.x += e.movementX; this.look.y += e.movementY; } else if (this.dragging) { this.look.x += e.movementX * 1.2; this.look.y += e.movementY * 1.2; } });
    dom.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0 && this.lockAllowed && !this.touch) {
        if (!this.locked) { this.requestLock(); this.suppressClick = true; return; }
        this.actions.add('interact');
      }
      if (e.button === 2 && this.lockAllowed) this.dragging = true;
    });
    addEventListener('mouseup', () => (this.dragging = false));
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === dom; this.emit('lock', this.locked); });
    if (this.touch) this.setupTouch();
  }
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, a) { for (const fn of this.listeners[ev] || []) fn(a); }
  requestLock() { try { const p = this.dom.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ } }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }
  setPointerLockAllowed(v) { this.lockAllowed = v; if (!v) this.exitLock(); }
  get run() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.joyRun; }
  moveVector() {
    const v = new THREE.Vector3();
    if (!this.enabled) return v;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) v.z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) v.z += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) v.x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) v.x += 1;
    v.x += this.joy.x; v.z += this.joy.z;
    if (v.lengthSq() > 1) v.normalize();
    return v;
  }
  consumeLook() { const l = { ...this.look }; this.look.x = 0; this.look.y = 0; return l; }
  consumeAction(a) { if (this.actions.has(a)) { this.actions.delete(a); return true; } return false; }
  clearActions() { this.actions.clear(); }

  setupTouch() {
    const wrap = document.createElement('div');
    wrap.className = 'touch-ui';
    wrap.innerHTML = `<div class="joy"><div class="joy-knob"></div></div>
      <div class="touch-btns"><button data-a="interact">✋</button><button data-a="jump">⤒</button><button data-a="run">🏃</button></div>`;
    document.body.appendChild(wrap);
    this.touchUI = wrap;
    const joy = wrap.querySelector('.joy'), knob = wrap.querySelector('.joy-knob');
    let joyId = null, cx = 0, cy = 0;
    joy.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; joyId = t.identifier; const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; e.preventDefault(); }, { passive: false });
    joy.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) if (t.identifier === joyId) {
        let dx = (t.clientX - cx) / 50, dy = (t.clientY - cy) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
        this.joy.x = dx; this.joy.z = dy; knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; this.joy.x = 0; this.joy.z = 0; knob.style.transform = ''; } };
    joy.addEventListener('touchend', end); joy.addEventListener('touchcancel', end);
    // olhar arrastando na tela (somente em 1ª/3ª pessoa)
    let lookId = null, lx = 0, ly = 0, moved = 0;
    this.dom.addEventListener('touchstart', (e) => { if (!this.lockAllowed) return; const t = e.changedTouches[0]; lookId = t.identifier; lx = t.clientX; ly = t.clientY; moved = 0; }, { passive: true });
    this.dom.addEventListener('touchmove', (e) => { if (!this.lockAllowed) return; for (const t of e.changedTouches) if (t.identifier === lookId) { this.look.x += (t.clientX - lx) * 2.2; this.look.y += (t.clientY - ly) * 2.2; moved += Math.abs(t.clientX - lx) + Math.abs(t.clientY - ly); lx = t.clientX; ly = t.clientY; } }, { passive: true });
    this.dom.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === lookId) { lookId = null; if (moved < 8 && this.lockAllowed) { this.tapPoint = { x: t.clientX, y: t.clientY }; this.actions.add('tap'); } } });
    wrap.querySelectorAll('button').forEach((b) => botao(b, () => {
      const a = b.dataset.a; try { navigator.vibrate?.(10); } catch { /* sem vibração */ }
      if (a === 'run') { this.joyRun = !this.joyRun; b.classList.toggle('on', this.joyRun); } else { this.actions.add(a); if (a === 'interact') this.actions.add('stand'); }
    }));
    this.btnAcao = wrap.querySelector('[data-a=interact]');
  }
  // a mãozinha acende e mostra o que vai fazer quando há algo na mira
  mostrarAcao(icone) { const b = this.btnAcao; if (!b || b._ic === icone) return; b._ic = icone; b.classList.toggle('alvo', !!icone); b.dataset.ic = icone || ''; }
  showTouch(v) { if (this.touchUI) this.touchUI.style.display = v ? '' : 'none'; }
}
