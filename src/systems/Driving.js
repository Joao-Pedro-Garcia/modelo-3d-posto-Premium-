// =============================================================================
// Driving.js — dirigir os carros do pátio. Botão "Dirigir" entra no carro mais
// próximo; teclado (W/↑ acelerar, S/↓ frear, A/D ou ←/→ virar, E marcha +,
// Q marcha −, C câmera, F sair) e botões de toque no celular. Câmbio manual
// R · N · 1–5, velocímetro e marcha no painel, colisão simples com bombas, ilhas,
// colunas, paredes e outros carros. Ao sair, o carro fica onde parou (a posição
// do modelo não é gravada: ao recarregar a página ele volta ao lugar aprovado).
// =============================================================================
import * as THREE from 'three';
import { Cockpit } from './Cockpit.js';
import { botao } from './Input.js';

const GEARS = ['R', 'N', '1', '2', '3', '4', '5'];
const VMAX = { R: 15, N: 0, 1: 25, 2: 45, 3: 70, 4: 100, 5: 140 };      // km/h por marcha
const ACC = { R: 2.2, N: 0, 1: 3.6, 2: 2.9, 3: 2.1, 4: 1.5, 5: 1.1 };     // m/s² de aceleração
const gName0 = (g) => GEARS[g];
const WHEELBASE = 2.62, STEER_MAX = 0.55, BODY_R = 0.95, BODY_OFF = 1.15;

export class Driving {
  constructor(engine, ctx, player, input, ui, audio) {
    Object.assign(this, { engine, ctx, player, input, ui, audio });
    this.active = null;
    this.v = 0; this.gear = 1; this.steer = 0; this.camMode = 0;
    this.touch = { gas: false, brake: false, left: false, right: false };
    this.cockpit = new Cockpit();
    this.handbrake = true; this.shifting = false;
    this.buildUi();
    input.on('key', (e) => {
      if (!this.active) return;
      if (e.code === 'KeyE' || e.code === 'PageUp') this.shift(1);
      else if (e.code === 'KeyQ' || e.code === 'PageDown') this.shift(-1);
      else if (e.code === 'KeyR') this.shiftTo(0);
      else if (e.code === 'Space' || e.code === 'KeyH') { e.preventDefault?.(); this.toggleHandbrake(); }
      else if (e.code === 'KeyC') this.camMode = (this.camMode + 1) % 2;
      else if (e.code === 'KeyF' || e.code === 'Escape') this.exit();
    });
  }

  // ------------------------------------------------------------------ interface
  buildUi() {
    const css = document.createElement('style');
    css.textContent = `
#b-drive{position:fixed;left:12px;bottom:150px;z-index:30;padding:10px 14px;border-radius:12px;border:0;background:#c8102e;color:#fff;font:700 15px system-ui;box-shadow:0 2px 8px #0006}
#drivebox{position:fixed;inset:0;z-index:31;pointer-events:none;font-family:system-ui;color:#fff}
#drivebox.hidden,#b-drive.hidden{display:none}
#drivebox .dash{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);background:#000a;border-radius:16px;padding:8px 18px 12px;display:flex;gap:16px;align-items:center;overflow:hidden}
#drivebox .spd{font:800 34px system-ui;min-width:88px;text-align:right}#drivebox .spd small{font:600 12px system-ui;opacity:.8}
#drivebox .gear{font:800 30px system-ui;background:#fbce07;color:#111;border-radius:10px;padding:2px 14px;min-width:46px;text-align:center;transition:transform .12s}
#drivebox .gear.troca{transform:scale(1.18)}
#drivebox .rpm{position:absolute;left:0;bottom:0;height:5px;width:100%;background:linear-gradient(90deg,#3ddc84 0 60%,#fbce07 80%,#ff3b30);transform-origin:left;transform:scaleX(.1)}
#drivebox .fm{font:800 20px system-ui;color:#ff3b30;border:3px solid #ff3b30;border-radius:50%;width:40px;height:40px;display:grid;place-items:center;opacity:.15}#drivebox .fm.on{opacity:1}
#drivebox .pad,#drivebox .top{position:absolute;pointer-events:auto}
#drivebox button,#drivebox .alav,#drivebox .vol{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;border:0;color:#fff}
#drivebox button{transition:transform .05s ease-out,background .08s}
#drivebox button.ap{transform:scale(.9);background:#fbce07cc;color:#111}
#drivebox .pad.r{right:14px;bottom:16px;display:flex;gap:10px;align-items:flex-end}
#drivebox .ped{border-radius:16px;background:#0009;border:2px solid #fff5!important;font:700 13px system-ui;width:66px;height:84px}
#drivebox .ped.gas{height:108px;width:62px}
#drivebox .vol{position:absolute;left:14px;bottom:18px;width:172px;height:84px;border-radius:42px;background:#0008;border:2px solid #fff4!important;pointer-events:auto;display:flex;align-items:center;justify-content:space-between;padding:0 14px;font:800 22px system-ui}
#drivebox .vol i{position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:7px solid #fff;box-shadow:inset 0 0 0 3px #0008;background:linear-gradient(#fff,#fff) center/100% 6px no-repeat}
#drivebox .alav{position:absolute;right:14px;bottom:140px;width:138px;height:138px;border-radius:20px;background:#000a;border:2px solid #fff4!important;pointer-events:auto}
#drivebox .alav svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#drivebox .alav b{position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#6b6f76,#1b1c1f 70%);border:2px solid #fbce07;box-shadow:0 4px 10px #000a;display:grid;place-items:center;font:800 20px system-ui;pointer-events:none}
#drivebox .alav.ap{background:#000c;border-color:#fbce07!important}
#drivebox .top{top:64px;right:12px;display:flex;flex-direction:column;gap:8px}
#drivebox .top button{padding:10px 13px;border-radius:12px;background:#000b;font:700 14px system-ui}
#drivebox .dv-help{position:absolute;top:118px;left:14px;background:#0008;border-radius:10px;padding:8px 10px;font:12px system-ui;line-height:1.5}
@media (pointer:coarse){#drivebox .dv-help{display:none}}
@media (max-width:760px) and (orientation:portrait){#drivebox .dash{top:14px;bottom:auto;left:12px;transform:none}#drivebox .top{top:14px}}
@media (max-height:480px){#drivebox .top{top:10px;flex-direction:row}#drivebox .alav{bottom:128px}#drivebox .dash{bottom:10px}}
body.dirigindo .hud-top,body.dirigindo #crosshair,body.dirigindo #prompt{display:none}
body.dirigindo #toasts{top:auto;bottom:300px}
@media (max-height:480px){body.dirigindo #toasts{bottom:auto;top:58px}}`;
    document.head.appendChild(css);
    const b = document.createElement('button'); b.id = 'b-drive'; b.textContent = '🚗 Dirigir'; b.className = 'hidden';
    b.onclick = () => this.enterNearest();
    (document.getElementById('hud') || document.body).appendChild(b); this.btn = b; b.classList.remove('hidden');
    const d = document.createElement('div'); d.id = 'drivebox'; d.className = 'hidden';
    d.innerHTML = `
      <div class="dv-help"><b>W/↑</b> acelerar · <b>S/↓</b> frear · <b>A D</b> virar<br><b>E</b> marcha + · <b>Q</b> marcha − · <b>R</b> ré · <b>Espaço/H</b> freio de mão<br>ou arraste a alavanca · <b>C</b> câmera · <b>F</b> sair</div>
      <div class="top"><button data-a="exit">⏏ Sair</button><button data-a="cam">🎥 Câmera</button><button data-a="fm">🅿️ Freio de mão</button></div>
      <div class="dash"><div class="spd"><span>0</span><small> km/h</small></div><div class="gear">N</div><div class="fm" title="Freio de mão">P</div><div class="rpm"></div></div>
      <div class="vol" aria-label="Volante"><span>◀</span><span>▶</span><i></i></div>
      <div class="alav" aria-label="Câmbio"><svg viewBox="0 0 138 138"><g stroke="#fff9" stroke-width="7" stroke-linecap="round" fill="none"><path d="M30 34V104M69 34V104M108 34V104M30 69H108"/></g><g fill="#fff" font-family="system-ui" font-weight="800" font-size="15" text-anchor="middle"><text x="30" y="20">1</text><text x="69" y="20">3</text><text x="108" y="20">5</text><text x="30" y="130">2</text><text x="69" y="130">4</text><text x="108" y="130" fill="#ff6b60">R</text></g></svg><b>N</b></div>
      <div class="pad r"><button class="ped" data-t="brake">FREIO</button><button class="ped gas" data-t="gas">GÁS</button></div>`;
    document.body.appendChild(d); this.box = d;
    this.spdEl = d.querySelector('.spd span'); this.gearEl = d.querySelector('.gear');
    this.rpmEl = d.querySelector('.rpm'); this.manEl = d.querySelector('.alav b'); this.volEl = d.querySelector('.vol i'); this.fmEl = d.querySelector('.fm');
    d.querySelectorAll('[data-a]').forEach((el) => botao(el, () => { const a = el.dataset.a; this.vibrar(10); if (a === 'exit') this.exit(); else if (a === 'cam') this.camMode = (this.camMode + 1) % 2; else this.toggleHandbrake(); }));
    d.querySelectorAll('[data-t]').forEach((el) => { const k = el.dataset.t; botao(el, () => { this.touch[k] = true; this.vibrar(6); }, () => { this.touch[k] = false; }); });
    // volante: arrasta para os lados, na medida (quanto mais longe, mais vira); soltou, volta ao centro
    const vol = d.querySelector('.vol'); let vx = 0;
    botao(vol, (e) => { const r = vol.getBoundingClientRect(); vx = r.left + r.width / 2; if (Math.abs(e.clientX - vx) < 34) vx = e.clientX; this.touch.dir = this.curvaVol((e.clientX - vx) / 66); }, () => { this.touch.dir = null; });
    vol.addEventListener('pointermove', (e) => { if (vol.classList.contains('ap')) this.touch.dir = this.curvaVol((e.clientX - vx) / 66); });
    // alavanca em H: arrastar leva a alavanca e a mão; ao entrar numa marcha ela engata na hora
    const al = d.querySelector('.alav'); let ax = 0, ay = 0; const PX = 39 / 0.055;
    const leva = (e) => this.moverAlavanca((e.clientX - ax) / PX, -(e.clientY - ay) / (35 / 0.05));
    botao(al, (e) => {
      if (!this.pegarAlavanca()) return; const r = al.getBoundingClientRect(), p = this.cockpit.gearPos, k = r.width / 138, mx = r.left + (69 + p.x * PX) * k, my = r.top + (69 - p.y * 35 / 0.05) * k;
      if (Math.hypot(e.clientX - mx, e.clientY - my) < 34) { ax = e.clientX - p.x * PX; ay = e.clientY + p.y * 35 / 0.05; } else { ax = r.left + 69 * k; ay = r.top + 69 * k; }   // pegou na manopla ou tocou direto na marcha
      leva(e);
    }, () => this.soltarAlavanca());
    al.addEventListener('pointermove', (e) => { if (al.classList.contains('ap')) leva(e); });
  }
  campo(f) { const c = this.engine.camera; if (f == null) { if (this._fov0 != null) { c.fov = this._fov0; this._fov0 = null; c.updateProjectionMatrix(); } return; } this._fov0 ??= c.fov; if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } }
  curvaVol(x) { x = Math.max(-1, Math.min(1, x)); return Math.sign(x) * Math.abs(x) ** 1.35; }
  vibrar(ms) { try { navigator.vibrate?.(ms); } catch { /* sem vibração */ } }
  // ------------------------------------------------------------------ alavanca na mão
  pegarAlavanca() { if (!this.active || (this.shifting && !this.naAlavanca) || !this.cockpit.segurarCambio()) return false; this.naAlavanca = true; this.shifting = true; this.vibrar(8); this.audio?.embreagem?.(); return true; }
  moverAlavanca(x, y) {
    if (!this.naAlavanca) return; const semRe = Math.abs(this.v) > 0.6 && GEARS[this.gear] !== 'R';
    const m = this.cockpit.moverCambio(x, y, semRe);
    if (semRe && x > 0.035 && y < -0.02 && !this._arranhou) { this._arranhou = true; this.audio?.arranhar?.(); this.vibrar([15, 30, 15]); this.ui.toast?.('Pare o carro antes de engatar a ré.'); }
    if (m) this.engatar(m); else if (this.gear !== 1) { this.gear = 1; this.vibrar(6); }        // saiu da marcha: ponto morto
  }
  soltarAlavanca() { if (!this.naAlavanca) return; this.naAlavanca = false; this._arranhou = false; const m = this.cockpit.soltarCambio(); this.engatar(m); this.shifting = false; }
  engatar(m) {
    const n = GEARS.indexOf(m); if (n < 0 || n === this.gear) return; const era = this.gear; this.gear = n;
    if (n !== 1) { this.vibrar(28); this.audio?.gearShift?.(); this.tranco = (this.tranco || 0) + (Math.abs(this.v) > 1 ? 1 : 0.5); } else if (era !== 1) this.vibrar(6);
  }
  showButton(v) { this.btn.classList.toggle('hidden', !v || !!this.active); }

  // ------------------------------------------------------------------ entrar / sair
  cars() { return Object.keys(this.ctx.api).filter((k) => k.startsWith('VEICULO_') && this.ctx.api[k].group); }
  enterNearest() {
    const p = ['fp', 'tp'].includes(this.player.mode) ? this.player.pos : this.engine.camera.position;
    let best = null, bd = Infinity;
    for (const id of this.cars()) {
      const w = this.ctx.api[id].group.getWorldPosition(new THREE.Vector3());
      const dd = Math.hypot(w.x - p.x, w.z - p.z);
      if (dd < bd) { bd = dd; best = id; }
    }
    if (best) this.enter(best);
  }
  enter(id) {
    const api = this.ctx.api[id];
    const busy = Object.values(this.ctx.services?.fueling?.sessions || {}).some((s) => s.car === api);
    if (busy) { this.ui.toast?.('Este carro está abastecendo: espere terminar para dirigir.'); return; }
    if (this.ctx.services?.fueling?.selfService && !this.ctx.services.fueling.selfService.podeDirigir(id)) return;
    this.ui.closeModal?.();
    if (this.player.mode === 'cine') this.player.setMode('orbit');
    this.active = id; this.api = api; this.g = api.group;
    this.v = 0; this.gear = 1; this.steer = 0; this.camMode = 1; this.handbrake = true; this.shifting = false;
    this.cockpit.attach(api, api.glb);
    this.cockpit.setGearInstant('N'); this.cockpit.setBrakeInstant(true);
    this.prevMode = this.player.mode;
    this.player.driving = true; this.player.orbit.enabled = false;
    this.input.exitLock?.(); this.input.showTouch?.(false);
    this.g.traverse((o) => { o.matrixAutoUpdate = true; o.matrixWorldAutoUpdate = true; });
    if (api.steeringWheel) { api.steeringWheel.rotation.order = 'ZYX'; this.swBase = this.swBase ?? api.steeringWheel.rotation.x; }
    this.yaw = this.g.rotation.y;
    // câmera já começa atrás do carro
    this.engine.camera.position.copy(this.g.localToWorld(new THREE.Vector3(-6.2, 2.4, 0)));
    api.setEngine?.(true); this.audio?.engine?.(id, true, this.g);
    this.box.classList.remove('hidden'); this.showButton(false); document.body.classList.add('dirigindo');
    this.ui.toast?.('Solte o freio de mão 🅿️, leve a alavanca até a 1ª e acelere.', 5000);
  }
  exit() {
    if (!this.active) return;
    const id = this.active, g = this.g;
    this.v = 0; for (const k in this.touch) this.touch[k] = false;
    this.naAlavanca = false; this.shifting = false; this.touch.dir = null; this.api.setEngine?.(false); this.audio?.engine?.(id, false, g);
    // o motorista sai pela porta esquerda (lado −Z local)
    const out = g.localToWorld(new THREE.Vector3(0.2, 0, -1.7));
    const look = g.localToWorld(new THREE.Vector3(0.2, 1.0, 0));
    this.player.driving = false;
    this.input.showTouch?.(true);
    this.active = null; this.api = null; this.g = null;
    this.cockpit.detach(); this.campo(null);
    this.box.classList.add('hidden'); this.showButton(true); document.body.classList.remove('dirigindo');
    this.player.setMode(this.prevMode === 'tp' ? 'tp' : 'fp');
    this.player.teleport([out.x, 1.7, out.z], [look.x, look.y, look.z]);
    this.ui.refreshHud?.();
  }
  shift(d) { this.shiftTo(Math.max(0, Math.min(GEARS.length - 1, this.gear + d))); }
  // troca de marcha com a mão: o motor só volta a puxar quando a alavanca chega na posição
  shiftTo(n) {
    if (this.shifting || this.naAlavanca || n === this.gear) return;
    if ((n === 0 || this.gear === 0) && Math.abs(this.v) > 0.6) { this.ui.toast?.('Pare o carro antes de engatar ou tirar a ré.'); return; }
    const from = GEARS[this.gear], to = GEARS[n];
    this.shifting = true; this.gear = 1;   // passa pelo neutro
    this.audio?.click?.();
    this.audio?.embreagem?.();
    this.cockpit.shift(from, to, () => { this.shifting = false; this.engatar(to); });
  }
  toggleHandbrake() {
    if (this.shifting) return;
    const on = !this.handbrake;
    this.shifting = true;
    this.audio?.handbrakeRatchet?.(on);
    this.cockpit.handbrake(on, () => { this.handbrake = on; this.shifting = false; });
  }

  // ------------------------------------------------------------------ física e colisão
  // quanto a carroceria (dois círculos ao longo do eixo) invade bombas, ilhas, colunas e paredes
  penetration(x, z, yaw) {
    const c = Math.cos(yaw), s = -Math.sin(yaw);
    let pen = 0;
    for (const off of [BODY_OFF, -BODY_OFF]) {
      const px = x + c * off, pz = z + s * off;
      for (const e of this.ctx.collision.entries) {
        if (!e.enabled || e.elementId === this.active) continue;
        const b = e.box;
        if (b.max.y < 0.16 || b.min.y > 1.4) continue;   // piso e faixas não barram; marquise e forro ficam acima
        const qx = Math.max(b.min.x, Math.min(px, b.max.x)), qz = Math.max(b.min.z, Math.min(pz, b.max.z));
        const d = Math.hypot(qx - px, qz - pz);
        if (d < BODY_R) pen = Math.max(pen, BODY_R - d);
      }
    }
    return pen;
  }
  update(dt) {
    if (!this.active) return;
    this.input.clearActions();   // E/F não acionam objetos enquanto dirige
    const k = this.input.keys, t = this.touch;
    const gas = k.has('KeyW') || k.has('ArrowUp') || t.gas;
    const brake = k.has('KeyS') || k.has('ArrowDown') || t.brake;
    const left = k.has('KeyA') || k.has('ArrowLeft') || t.left;
    const right = k.has('KeyD') || k.has('ArrowRight') || t.right;
    if (gas && this.handbrake && !this.shifting) { this._presa = (this._presa || 0) + dt; if (this._presa > 0.7 && !this._avisoFm) { this._avisoFm = true; this.ui.toast?.('O freio de mão está puxado: toque em 🅿️ para soltar.'); } } else { this._presa = 0; if (!this.handbrake) this._avisoFm = false; }
    if (gas && gName0(this.gear) === 'N' && !this.handbrake && !this.shifting) { this._neutro = (this._neutro || 0) + dt; if (this._neutro > 1.2 && !this._avisoN) { this._avisoN = true; this.ui.toast?.('Está em ponto morto: arraste a alavanca até a 1ª.'); } } else this._neutro = 0;
    const gName = GEARS[this.gear], vmax = VMAX[gName] / 3.6, dir = gName === 'R' ? -1 : 1;
    // aceleração: só engatado; acima do limite da marcha, o motor segura (freio-motor)
    if (gas && gName !== 'N' && !this.handbrake && !this.shifting) {
      if (Math.sign(this.v) === -dir && Math.abs(this.v) > 0.3) this.v += dir * 6 * dt;   // engatou contra o movimento: freia
      else if (Math.abs(this.v) < vmax) this.v += dir * ACC[gName] * (1 - Math.abs(this.v) / (vmax * 1.05)) * dt * 1.6;
    }
    if (gName !== 'N' && Math.abs(this.v) > vmax + 0.2) this.v -= Math.sign(this.v) * 3 * dt;
    if (this.handbrake) { const dv = 9 * dt; this.v = Math.abs(this.v) <= dv ? 0 : this.v - Math.sign(this.v) * dv; }
    if (brake) { const dv = 8 * dt; this.v = Math.abs(this.v) <= dv ? 0 : this.v - Math.sign(this.v) * dv; }
    const drag = 0.25 + 0.0016 * this.v * this.v;
    if (!gas || gName === 'N') { const dv = drag * dt; this.v = Math.abs(this.v) <= dv ? 0 : this.v - Math.sign(this.v) * dv; }
    // direção (mais leve em baixa velocidade)
    const target = t.dir != null ? -t.dir : (left ? 1 : 0) - (right ? 1 : 0);
    this.steer += (target * STEER_MAX * (1 / (1 + Math.abs(this.v) * 0.05)) - this.steer) * Math.min(1, dt * (t.dir != null ? 9 : 5));
    const yawRate = (this.v * Math.tan(this.steer)) / WHEELBASE;
    const ny = this.yaw + yawRate * dt;
    const nx = this.g.position.x + Math.cos(ny) * this.v * dt, nz = this.g.position.z - Math.sin(ny) * this.v * dt;
    const p0 = this.penetration(this.g.position.x, this.g.position.z, this.yaw), p1 = this.penetration(nx, nz, ny);
    // bloqueia se entrar em algo; se já estiver muito dentro (ex.: nasceu sobre outro objeto), deixa sair
    const fora = Math.abs(nx) > 115 || Math.abs(nz) > 115;   // limite do mapa (o mesmo do pedestre)
    if (fora || (p1 > 0.01 && p1 > p0 - 1e-4 && p0 < 0.5)) {
      if (Math.abs(this.v) > 1.5) this.audio?.click?.();
      this.v = -this.v * 0.15;   // batida: recua um pouco e para
    } else {
      const ds = Math.hypot(nx - this.g.position.x, nz - this.g.position.z);
      this.yaw = ny; this.g.position.x = nx; this.g.position.z = nz; this.g.rotation.y = ny;
      if (this.active === 'VEICULO_001') this.ctx.services?.fueling?.selfService?.consumir?.(ds);   // a SW4 gasta o tanque dela
      this.g.updateMatrixWorld(true);
      this.ctx.collision.refreshElement(this.active);
    }
    // rodas girando e dianteiras esterçando
    const w = this.api.wheels || [];
    for (const wh of w) {
      (wh.userData.spin || wh).rotation.z -= (this.v * dt / (this.api.wheelR || 0.33)) * (wh.userData.side || 1);
      if (wh.userData.front) wh.rotation.y = (wh.userData.side < 0 ? Math.PI : 0) + this.steer;
    }
    if (this.api.steeringWheel) this.api.steeringWheel.rotation.x = this.swBase - this.steer * 4.5;
    // giro do motor: sobe com o acelerador, cai na embreagem e acompanha a velocidade na marcha
    const embreado = this.shifting || gName === 'N', alvoRpm = embreado ? (gas && !this.shifting ? 0.72 : 0.13) : Math.max(0.13, Math.min(1, 0.14 + 0.82 * Math.abs(this.v) / Math.max(1, vmax)) + (gas ? 0.04 : 0));
    this.rpm = (this.rpm ?? 0.13) + (alvoRpm - (this.rpm ?? 0.13)) * Math.min(1, dt * (embreado ? 5 : 9)); this.audio?.rotacao?.(this.active, this.rpm, gas ? 1 : 0);
    // painel (só mexe na página quando muda)
    const kmh = Math.round(Math.abs(this.v) * 3.6), pr = (el, k, v, f) => { if (this['_' + k] !== v) { this['_' + k] = v; if (el) f(el, v); } };
    pr(this.spdEl, 'kmh', kmh, (e, v) => { e.textContent = v; }); pr(this.gearEl, 'gn', gName, (e, v) => { e.textContent = v; e.classList?.add('troca'); setTimeout(() => e.classList?.remove('troca'), 130); });
    pr(this.fmEl, 'fmv', this.handbrake, (e, v) => e.classList.toggle('on', v)); pr(this.rpmEl, 'rp', Math.round(this.rpm * 40), (e, v) => { e.style.transform = `scaleX(${v / 40})`; });
    if (this.manEl) { const g = this.cockpit.gearPos; pr(this.manEl, 'man', `translate(${(g.x * 709).toFixed(0)}px,${(-g.y * 700).toFixed(0)}px)`, (e, v) => { e.style.transform = v; }); pr(this.manEl, 'mant', gName, (e, v) => { e.textContent = v; }); }
    pr(this.volEl, 'vols', Math.round(-this.steer * 210), (e, v) => { e.style.transform = `rotate(${v}deg)`; });
    this.cockpit.update(dt, this.steer, this.camMode === 1);
    this.clAcc = (this.clAcc || 0) + dt;
    if (this.clAcc > 0.1 && this.api.drawCluster) {
      this.clAcc = 0;
      const rpm = gName === 'N' ? (gas ? 0.6 : 0.12) : Math.min(1, 0.12 + 0.85 * Math.abs(this.v) / Math.max(1, vmax));
      this.api.drawCluster(Math.abs(this.v) * 3.6, gName, rpm);
    }
    // câmera: atrás do carro ou no banco do motorista
    const cam = this.engine.camera, g = this.g;
    if (this.camMode === 0) {
      this.campo(null);
      const back = g.localToWorld(new THREE.Vector3(-6.2, 2.4, 0)), look = g.localToWorld(new THREE.Vector3(3, 0.9, 0));
      cam.position.lerp(back, Math.min(1, dt * 4)); cam.lookAt(look);
    } else {
      const eye = this.api.driverEye || new THREE.Vector3(-0.25, 1.1, -0.38);
      cam.position.copy(g.localToWorld(eye.clone()));
      const ret = (cam.aspect || 1) < 0.9;      // em pé no celular: campo mais aberto e olhar um pouco mais baixo (aparecem volante, painel e câmbio)
      this.campo(ret ? 84 : 66); const ahead = g.localToWorld(new THREE.Vector3(eye.x + 4, eye.y - (ret ? 0.95 : 0.5), eye.z + (ret ? 0.35 : 0.15)));
      // olhada rápida para a mão na alavanca / freio de mão (como um motorista de verdade)
      const gl = this.cockpit.glance();
      if (gl) ahead.lerp(cam.position.clone().add(gl.p.sub(cam.position).normalize().multiplyScalar(4)), gl.w);
      cam.lookAt(ahead);
      // corpo do motorista: tranco ao engatar, recuo ao acelerar e mergulho ao frear
      const ac = (this.v - (this._va ?? this.v)) / Math.max(dt, 1e-3); this._va = this.v; this._inc = (this._inc || 0) + ((Math.max(-9, Math.min(5, ac * (gName === 'R' ? -1 : 1))) * 0.0032) - (this._inc || 0)) * Math.min(1, dt * 7);
      if (this.tranco > 0) { this._tr = 1; this._trf = this.tranco; this.tranco = 0; } this._tr = Math.max(0, (this._tr || 0) - dt * 3.4); cam.rotateX(this._inc + Math.sin(this._tr * Math.PI * 2.5) * this._tr * 0.011 * (this._trf || 1));
    }
  }
}
