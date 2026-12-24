// =============================================================================
// Audio.js — sons sintetizados (WebAudio, sem arquivos externos): ambiente de
// trânsito, pássaros (dia), grilos (noite), bomba de combustível, bipes,
// portas, geladeira, máquina de café, motor, descarga, impressora.
// Sons espaciais via PannerNode (posição 3D) com o ouvinte na câmera.
// =============================================================================
import * as THREE from 'three';

export class Audio {
  constructor(camera) {
    this.camera = camera;
    this.enabled = localStorage.getItem('posto3d.som') !== '0';
    this.ctx = null; this.master = null; this.loops = {};
    this.volume = parseFloat(localStorage.getItem('posto3d.volume') || '0.7');
    this.night = 0;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? this.volume : 0; this.master.connect(this.ctx.destination);
    this.noiseBuf = this.makeNoise(4);
    this.startAmbient();
    return true;
  }
  setEnabled(v) { this.enabled = v; localStorage.setItem('posto3d.som', v ? '1' : '0'); if (v) this.ensure(); if (this.master) this.master.gain.setTargetAtTime(v ? this.volume : 0, this.ctx.currentTime, 0.1); }
  setVolume(v) { this.volume = v; localStorage.setItem('posto3d.volume', String(v)); if (this.master && this.enabled) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  makeNoise(sec, brown = false) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  panner(pos) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2; p.maxDistance = 80; p.rolloffFactor = 1.2;
    if (pos) this.setPos(p, pos);
    p.connect(this.master);
    return p;
  }
  setPos(p, v) { if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); }
  noiseSrc(loop = true, brown = false) { const s = this.ctx.createBufferSource(); s.buffer = brown ? (this.brownBuf ||= this.makeNoise(6, true)) : this.noiseBuf; s.loop = loop; return s; }

  startAmbient() {
    const c = this.ctx;
    // ruído de trânsito distante (avenida ao sul)
    const tr = this.noiseSrc(true, true), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = c.createGain(); g.gain.value = 0.25;
    tr.connect(f).connect(g).connect(this.panner(new THREE.Vector3(0, 1, 24)));
    tr.start();
    this.loops.traffic = { g };
    // carros passando (whoosh) periodicamente
    const pass = () => {
      if (!this.ctx) return;
      if (this.enabled) this.carPass();
      setTimeout(pass, 2500 + Math.random() * 7000);
    };
    setTimeout(pass, 3000);
    // pássaros/grilos
    const nature = () => {
      if (!this.ctx) return;
      if (this.enabled) (this.night > 0.6 ? this.cricket() : this.bird());
      setTimeout(nature, this.night > 0.6 ? 400 + Math.random() * 900 : 1800 + Math.random() * 5000);
    };
    setTimeout(nature, 2000);
  }
  carPass() {
    const c = this.ctx, t = c.currentTime, dir = Math.random() < 0.5 ? -1 : 1, lane = Math.random() < 0.5 ? 17.5 : 30;
    const s = this.noiseSrc(true, true), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 300 + Math.random() * 300; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.value = 0;
    const p = this.panner(new THREE.Vector3(-80 * dir, 0.6, lane));
    s.connect(f).connect(g).connect(p);
    const dur = 5;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.2, t + dur / 2); g.gain.linearRampToValueAtTime(0, t + dur);
    if (p.positionX) { p.positionX.setValueAtTime(-80 * dir, t); p.positionX.linearRampToValueAtTime(80 * dir, t + dur); }
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70 + Math.random() * 30, t); o.frequency.linearRampToValueAtTime(55, t + dur);
    const og = c.createGain(); og.gain.value = 0; og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(0.05, t + dur / 2); og.gain.linearRampToValueAtTime(0, t + dur);
    const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 300;
    o.connect(of).connect(og).connect(p);
    s.start(t); s.stop(t + dur); o.start(t); o.stop(t + dur);
  }
  bird() {
    const c = this.ctx, t = c.currentTime, p = this.panner(new THREE.Vector3((Math.random() - 0.5) * 60, 8, 26 + Math.random() * 10));
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), t0 = t + i * 0.16;
      o.type = 'sine'; const f0 = 2600 + Math.random() * 1600;
      o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * (0.7 + Math.random() * 0.6), t0 + 0.1);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.05, t0 + 0.02); g.gain.linearRampToValueAtTime(0, t0 + 0.11);
      o.connect(g).connect(p); o.start(t0); o.stop(t0 + 0.12);
    }
  }
  cricket() {
    const c = this.ctx, t = c.currentTime, p = this.panner(new THREE.Vector3((Math.random() - 0.5) * 50, 0.3, -25 + Math.random() * 60));
    for (let i = 0; i < 3; i++) { const o = c.createOscillator(), g = c.createGain(), t0 = t + i * 0.05; o.frequency.value = 4500; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.02, t0 + 0.01); g.gain.linearRampToValueAtTime(0, t0 + 0.035); o.connect(g).connect(p); o.start(t0); o.stop(t0 + 0.04); }
  }
  tone(freq, dur, { type = 'sine', vol = 0.15, pos = null, at = 0, slide = null } = {}) {
    if (!this.ensure()) return;
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(pos ? this.panner(pos) : this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noiseBurst(dur, { freq = 1000, q = 1, vol = 0.2, pos = null, type = 'bandpass', at = 0, brown = false } = {}) {
    if (!this.ensure()) return;
    const c = this.ctx, t = c.currentTime + at, s = this.noiseSrc(false, brown), f = c.createBiquadFilter(), g = c.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(pos ? this.panner(pos) : this.master); s.start(t); s.stop(t + dur + 0.05);
  }
  // ---------------------------------------------------------------- eventos
  click() { this.tone(1800, 0.04, { type: 'square', vol: 0.03 }); }
  beep(pos) { this.tone(2200, 0.12, { type: 'square', vol: 0.06, pos }); }
  door(id, open, pos) { this.noiseBurst(0.25, { freq: open ? 500 : 300, q: 2, vol: 0.25, pos }); this.tone(open ? 180 : 120, 0.12, { type: 'triangle', vol: 0.08, pos, at: open ? 0 : 0.2 }); }
  rollDoor(open) { this.noiseBurst(2.2, { freq: 900, q: 0.6, vol: 0.18, brown: false }); }
  fridge(open) { this.noiseBurst(open ? 0.18 : 0.1, { freq: open ? 260 : 180, q: 1.5, vol: 0.25 }); if (!open) this.tone(90, 0.12, { type: 'sine', vol: 0.1 }); }
  coffee(sec) { this.noiseBurst(1.8, { freq: 2600, q: 0.8, vol: 0.12 }); this.noiseBurst(Math.max(1, sec - 2), { freq: 5200, q: 0.5, vol: 0.06, at: 2 }); this.tone(120, sec, { type: 'sawtooth', vol: 0.02, at: 0.3 }); }
  flush() { this.noiseBurst(3, { freq: 600, q: 0.5, vol: 0.25, brown: true }); }
  printer() { for (let i = 0; i < 14; i++) this.tone(900 + (i % 2) * 300, 0.06, { type: 'square', vol: 0.025, at: i * 0.08 }); return true; }
  horn(pos) { for (const [f, at] of [[420, 0], [520, 0], [420, 0.42], [520, 0.42]]) this.tone(f, 0.32, { type: 'sawtooth', vol: 0.05, pos, at }); }
  embreagem() { this.noiseBurst(0.06, { freq: 320, q: 2, vol: 0.1 }); }
  arranhar() { for (let i = 0; i < 5; i++) this.noiseBurst(0.05, { freq: 2100 + i * 90, q: 5, vol: 0.13, at: i * 0.055 }); }
  // motor acompanha o giro (0–1) e a carga
  rotacao(id, rpm, carga) { const l = this.loops['eng_' + id]; if (!l || !this.ctx) return; const t = this.ctx.currentTime, f = 34 + rpm * 118; l.o.frequency.setTargetAtTime(f, t, 0.05); l.o2.frequency.setTargetAtTime(f * 2.01, t, 0.05); l.f?.frequency.setTargetAtTime(300 + rpm * 900 + carga * 260, t, 0.08); l.g.gain.setTargetAtTime(0.085 + rpm * 0.05 + carga * 0.035, t, 0.08); }
  gearShift() { this.noiseBurst(0.08, { freq: 1400, q: 3, vol: 0.12 }); this.tone(220, 0.05, { type: 'square', vol: 0.03, at: 0.05 }); }
  handbrakeRatchet(up) { for (let i = 0; i < (up ? 6 : 2); i++) this.tone(2600, 0.025, { type: 'square', vol: 0.03, at: i * 0.07 }); this.noiseBurst(0.15, { freq: 900, q: 2, vol: 0.1, at: up ? 0.4 : 0 }); }
  cash() { this.tone(2400, 0.08, { type: 'square', vol: 0.05 }); this.tone(3200, 0.12, { type: 'square', vol: 0.05, at: 0.09 }); this.noiseBurst(0.3, { freq: 3000, vol: 0.08, at: 0.2 }); }
  pumpStart(pos) {
    if (!this.ensure()) return;
    this.pumpStop();
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), s = this.noiseSrc(true), ng = c.createGain(), p = this.panner(pos);
    o.type = 'sawtooth'; o.frequency.value = 95; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0.0; g.gain.linearRampToValueAtTime(0.06, c.currentTime + 0.6);
    ng.gain.value = 0.04; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1400; nf.Q.value = 0.8;
    o.connect(f).connect(g).connect(p); s.connect(nf).connect(ng).connect(p);
    o.start(); s.start();
    this.loops.pump = { o, s, g, ng };
  }
  pumpStop() { const l = this.loops.pump; if (!l) return; const t = this.ctx.currentTime; l.g.gain.setTargetAtTime(0, t, 0.1); l.ng.gain.setTargetAtTime(0, t, 0.1); l.o.stop(t + 0.5); l.s.stop(t + 0.5); this.loops.pump = null; }
  engine(id, on, obj) {
    if (!this.ensure()) return;
    const k = 'eng_' + id;
    if (!on) { const l = this.loops[k]; if (l) { l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); l.o.stop(this.ctx.currentTime + 1); l.o2.stop(this.ctx.currentTime + 1); delete this.loops[k]; } return; }
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    const pos = obj ? obj.getWorldPosition(new THREE.Vector3()) : null;
    o.type = 'sawtooth'; o.frequency.value = 42; o2.type = 'square'; o2.frequency.value = 84.5; f.type = 'lowpass'; f.frequency.value = 380;
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(0.12, c.currentTime + 0.4);
    // partida
    this.noiseBurst(0.6, { freq: 300, q: 1, vol: 0.2, pos, brown: true });
    o.connect(f); o2.connect(f); f.connect(g).connect(pos ? this.panner(pos) : this.master);
    o.start(); o2.start();
    this.loops[k] = { o, o2, g, f };
  }
  update(dt, timeOfDayNight) {
    if (!this.ctx) return;
    this.night = timeOfDayNight || 0;
    const l = this.ctx.listener, cam = this.camera;
    const p = cam.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; }
    else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }
}
