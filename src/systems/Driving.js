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

const GEARS = ['R', 'N', '1', '2', '3', '4', '5'];
const VMAX = { R: 15, N: 0, 1: 25, 2: 45, 3: 70, 4: 100, 5: 140 };      // km/h por marcha
const ACC = { R: 2.2, N: 0, 1: 3.6, 2: 2.9, 3: 2.1, 4: 1.5, 5: 1.1 };     // m/s² de aceleração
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
#drivebox .dash{position:absolute;left:50%;bottom:74px;transform:translateX(-50%);background:#000a;border-radius:16px;padding:8px 18px;display:flex;gap:18px;align-items:center}
#drivebox .spd{font:800 34px system-ui;min-width:96px;text-align:right}#drivebox .spd small{font:600 12px system-ui;opacity:.8}
#drivebox .gear{font:800 30px system-ui;background:#fbce07;color:#111;border-radius:10px;padding:2px 14px}
#drivebox .fm{font:800 22px system-ui;color:#ff3b30;border:3px solid #ff3b30;border-radius:50%;width:44px;height:44px;display:grid;place-items:center;opacity:.15}#drivebox .fm.on{opacity:1}
#drivebox .pad{position:absolute;bottom:18px;display:flex;gap:10px;pointer-events:auto}
#drivebox .pad button{width:68px;height:68px;border-radius:50%;border:0;background:#fff3;color:#fff;font:800 22px system-ui;backdrop-filter:blur(4px);touch-action:none}
#drivebox .pad button.on{background:#fbce07aa}
@media (pointer:coarse){#drivebox .dv-help{display:none}}
#drivebox .l{left:16px}#drivebox .r{right:16px}
#drivebox .top{position:absolute;top:118px;right:14px;display:flex;flex-direction:column;gap:8px;pointer-events:auto}
#drivebox .top button{padding:10px 14px;border-radius:10px;border:0;background:#000b;color:#fff;font:700 14px system-ui}
#drivebox .dv-help{position:absolute;top:118px;left:14px;background:#0008;border-radius:10px;padding:8px 10px;font:12px system-ui;line-height:1.5}`;
    document.head.appendChild(css);
    const b = document.createElement('button'); b.id = 'b-drive'; b.textContent = '🚗 Dirigir'; b.className = 'hidden';
    b.onclick = () => this.enterNearest();
    (document.getElementById('hud') || document.body).appendChild(b); this.btn = b; b.classList.remove('hidden');
    const d = document.createElement('div'); d.id = 'drivebox'; d.className = 'hidden';
    d.innerHTML = `
      <div class="dv-help"><b>W/↑</b> acelerar · <b>S/↓</b> frear · <b>A D</b> virar<br><b>E</b> marcha + · <b>Q</b> marcha − · <b>R</b> ré · <b>Espaço/H</b> freio de mão<br><b>C</b> câmera · <b>F</b> sair</div>
      <div class="top"><button data-a="exit">⏏ Sair do carro</button><button data-a="cam">🎥 Câmera</button><button data-a="up">Marcha ▲</button><button data-a="down">Marcha ▼</button><button data-a="re">Ré (R)</button><button data-a="fm">🅿️ Freio de mão</button></div>
      <div class="dash"><div class="spd"><span>0</span><small> km/h</small></div><div class="gear">N</div><div class="fm" title="Freio de mão">(P)</div></div>
      <div class="pad l"><button data-t="left">◀</button><button data-t="right">▶</button></div>
      <div class="pad r"><button data-t="brake">⏹</button><button data-t="gas">⏫</button></div>`;
    document.body.appendChild(d); this.box = d;
    this.spdEl = d.querySelector('.spd span'); this.gearEl = d.querySelector('.gear');
    d.querySelectorAll('[data-a]').forEach((el) => el.addEventListener('click', () => {
      const a = el.dataset.a;
      if (a === 'exit') this.exit(); else if (a === 'cam') this.camMode = (this.camMode + 1) % 2; else if (a === 're') this.shiftTo(0); else if (a === 'fm') this.toggleHandbrake(); else this.shift(a === 'up' ? 1 : -1);
    }));
    d.querySelectorAll('[data-t]').forEach((el) => {
      const k = el.dataset.t;
      const on = (e) => { e.preventDefault(); this.touch[k] = true; el.classList.add('on'); };
      const off = (e) => { e.preventDefault(); this.touch[k] = false; el.classList.remove('on'); };
      el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
    });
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
    this.box.classList.remove('hidden'); this.showButton(false);
    this.ui.toast?.('Você está no banco do motorista. Freio de mão puxado: solte com Espaço (ou H). Engate a 1ª com E e acelere com W. Ré: R. Câmera de fora: C.', 7000);
  }
  exit() {
    if (!this.active) return;
    const id = this.active, g = this.g;
    this.v = 0; for (const k in this.touch) this.touch[k] = false;
    this.api.setEngine?.(false); this.audio?.engine?.(id, false, g);
    // o motorista sai pela porta esquerda (lado −Z local)
    const out = g.localToWorld(new THREE.Vector3(0.2, 0, -1.7));
    const look = g.localToWorld(new THREE.Vector3(0.2, 1.0, 0));
    this.player.driving = false;
    this.input.showTouch?.(true);
    this.active = null; this.api = null; this.g = null;
    this.cockpit.detach();
    this.box.classList.add('hidden'); this.showButton(true);
    this.player.setMode(this.prevMode === 'tp' ? 'tp' : 'fp');
    this.player.teleport([out.x, 1.7, out.z], [look.x, look.y, look.z]);
    this.ui.refreshHud?.();
  }
  shift(d) { this.shiftTo(Math.max(0, Math.min(GEARS.length - 1, this.gear + d))); }
  // troca de marcha com a mão: o motor só volta a puxar quando a alavanca chega na posição
  shiftTo(n) {
    if (this.shifting || n === this.gear) return;
    if ((n === 0 || this.gear === 0) && Math.abs(this.v) > 0.6) { this.ui.toast?.('Pare o carro antes de engatar ou tirar a ré.'); return; }
    const from = GEARS[this.gear], to = GEARS[n];
    this.shifting = true; this.gear = 1;   // passa pelo neutro
    this.audio?.click?.();
    this.cockpit.shift(from, to, () => { this.gear = n; this.shifting = false; this.audio?.gearShift?.(); });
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
    const target = (left ? 1 : 0) - (right ? 1 : 0);
    this.steer += (target * STEER_MAX * (1 / (1 + Math.abs(this.v) * 0.05)) - this.steer) * Math.min(1, dt * 5);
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
    // painel
    this.spdEl.textContent = Math.round(Math.abs(this.v) * 3.6);
    this.gearEl.textContent = gName;
    this.box.querySelector('.fm').classList.toggle('on', this.handbrake);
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
      const back = g.localToWorld(new THREE.Vector3(-6.2, 2.4, 0)), look = g.localToWorld(new THREE.Vector3(3, 0.9, 0));
      cam.position.lerp(back, Math.min(1, dt * 4)); cam.lookAt(look);
    } else {
      const eye = this.api.driverEye || new THREE.Vector3(-0.25, 1.1, -0.38);
      cam.position.copy(g.localToWorld(eye.clone()));
      const ahead = g.localToWorld(new THREE.Vector3(eye.x + 4, eye.y - 0.3, eye.z));
      // olhada rápida para a mão na alavanca / freio de mão (como um motorista de verdade)
      const gl = this.cockpit.glance();
      if (gl) ahead.lerp(cam.position.clone().add(gl.p.sub(cam.position).normalize().multiplyScalar(4)), gl.w);
      cam.lookAt(ahead);
    }
  }
}
