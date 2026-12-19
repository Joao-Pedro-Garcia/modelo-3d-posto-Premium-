// =============================================================================
// Player.js — navegação: 1ª pessoa, 3ª pessoa, aérea/orbital 360°, inspeção e
// câmera cinematográfica. Colisões com paredes/móveis, degraus, sentar.
// =============================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { frentista } from '../builders/people.js';

const EYE = 1.62, RADIUS = 0.26, HEIGHT = 1.75, STEP = 0.42;
const isOccluder = (e) => !e.walk && /^(PAREDE|PORTA|FACHADA|VITRINE|GUICHE|VIDRO)/.test(e.elementId || '');

export class Player {
  constructor(engine, ctx, input) {
    this.engine = engine; this.ctx = ctx; this.input = input;
    this.camera = engine.camera;
    this.pos = new THREE.Vector3(-1, 0, 7.5);
    this.yaw = 0; this.pitch = -0.05; this.vy = 0; this.grounded = true;
    this.mode = 'fp';
    this.seated = null;
    this.speedWalk = 2.2; this.speedRun = 5.0;
    this.tpDist = 3.0;
    this.orbit = new OrbitControls(this.camera, engine.renderer.domElement);
    this.orbit.enabled = false;
    this.orbit.enableDamping = true; this.orbit.dampingFactor = 0.08;
    this.orbit.maxPolarAngle = Math.PI * 0.495;
    this.orbit.minDistance = 1; this.orbit.maxDistance = 220;
    this.orbit.target.set(-2, 0, -2);
    // avatar (3ª pessoa): pessoa genérica em roupas civis
    const fake = { onUpdate: (fn) => (this._avatarUpd = fn), collider() {}, interact() {}, api: {}, services: {} };
    this.avatar = frentista({ id: 'AVATAR', dims: { variante: 3, civil: true } }, fake);
    this.avatarApi = fake.api.AVATAR;
    this.avatar.visible = false;
    this.avatar.traverse((o) => { o.userData.noPick = true; });
    engine.scene.add(this.avatar);
    this.cine = null;
    this.onModeChange = null;
  }

  setMode(mode, opts = {}) {
    const prev = this.mode;
    if (this.seated && mode !== 'fp' && mode !== 'tp') this.stand();
    this.mode = mode;
    this.cine = null;
    this.orbit.enabled = mode === 'orbit' || mode === 'inspect';
    this.avatar.visible = mode === 'tp';
    if (mode === 'orbit') {
      if (!opts.keep) { this.orbit.target.set(-2, 0, -1); this.camera.position.set(-38, 34, 42); }
      this.orbit.maxPolarAngle = Math.PI * 0.49; this.orbit.minDistance = 4;
    } else if (mode === 'inspect') {
      if (prev === 'fp' || prev === 'tp') {
        const dir = new THREE.Vector3(); this.camera.getWorldDirection(dir);
        this.orbit.target.copy(this.camera.position).addScaledVector(dir, 3);
      }
      this.orbit.minDistance = 0.3; this.orbit.maxPolarAngle = Math.PI;
    } else if (mode === 'fp' || mode === 'tp') {
      if (prev === 'orbit' || prev === 'inspect' || prev === 'cine') {
        // desce no ponto observado, se for alcançável
        if (opts.at) this.pos.copy(opts.at);
      }
    }
    this.input.setPointerLockAllowed(mode === 'fp' || mode === 'tp');
    this.onModeChange?.(mode);
  }

  teleport(p, look) {
    if (this.seated) this.stand();
    this.pos.set(p[0], 0, p[2]);
    this.pos.y = this.ctx.collision.groundAt(p[0], p[2], p[1], RADIUS, 10);
    if (look) { const dx = look[0] - p[0], dz = look[2] - p[2]; this.yaw = Math.atan2(-dx, -dz); this.pitch = Math.atan2(look[1] - p[1], Math.hypot(dx, dz)); }
    if (this.mode !== 'fp' && this.mode !== 'tp') this.setMode('fp');
  }

  sit(obj, seatH, facing = 0) {
    if (this.mode !== 'fp' && this.mode !== 'tp') return;
    const wp = obj.getWorldPosition(new THREE.Vector3());
    const q = obj.getWorldQuaternion(new THREE.Quaternion());
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q); f.y = 0; f.normalize();
    if (facing) f.applyAxisAngle(new THREE.Vector3(0, 1, 0), facing);
    this.seated = { obj, prevPos: this.pos.clone(), eyeY: wp.y + 0.72, at: wp.clone(), forward: f.clone() };
    this.yaw = Math.atan2(-f.x, -f.z); this.pitch = -0.1;
    this.engine.ui?.toast('Sentado. Pressione E (ou o botão Levantar) para se levantar.');
    this.onModeChange?.(this.mode);
  }
  stand() {
    if (!this.seated) return;
    const s = this.seated;
    const p = s.at.clone().addScaledVector(s.forward, 0.65);
    this.pos.set(p.x, this.ctx.collision.groundAt(p.x, p.z, s.at.y + 0.3, RADIUS, 1.2), p.z);
    // se o ponto à frente estiver obstruído, volta à posição anterior
    const test = this.ctx.collision.moveCylinder(this.pos, new THREE.Vector3(0.001, 0, 0), RADIUS, HEIGHT, STEP);
    if (test.distanceTo(this.pos) > 0.05) this.pos.copy(s.prevPos);
    this.seated = null;
    this.onModeChange?.(this.mode);
  }

  startCinematic(shots, onEnd) {
    this.setMode('cine');
    this.cine = { shots, i: 0, t: 0, onEnd };
  }

  update(dt) {
    if (this.driving) return; // Driving.js cuida da câmera
    const inp = this.input;
    if (this.mode === 'cine' && this.cine) return this.updateCine(dt);
    if (this.mode === 'orbit' || this.mode === 'inspect') {
      // WASD também move o alvo no modo orbital/inspeção
      const mv = inp.moveVector();
      if (mv.lengthSq() > 0) {
        const fwd = new THREE.Vector3(); this.camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
        const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
        const sp = (this.mode === 'orbit' ? 18 : 2.5) * (inp.run ? 3 : 1) * dt;
        const d = fwd.multiplyScalar(-mv.z * sp).addScaledVector(right, mv.x * sp);
        this.orbit.target.add(d); this.camera.position.add(d);
      }
      this.orbit.update();
      return;
    }
    // ---- olhar
    const look = inp.consumeLook();
    this.yaw -= look.x * 0.0022 * inp.sensitivity;
    this.pitch -= look.y * 0.0022 * inp.sensitivity;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
    if (this.seated) {
      if (inp.consumeAction('stand') || inp.moveVector().lengthSq() > 0.2) { this.stand(); }
      else {
        this.camera.position.set(this.seated.at.x, this.seated.eyeY, this.seated.at.z);
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
        return;
      }
    }
    // ---- movimento
    const mv = inp.moveVector();
    const speed = inp.run ? this.speedRun : this.speedWalk;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const delta = new THREE.Vector3((mv.x * cos + mv.z * sin) * speed * dt, 0, (-mv.x * sin + mv.z * cos) * speed * dt);
    const moving = delta.lengthSq() > 1e-8;
    if (moving) {
      const next = this.ctx.collision.moveCylinder(this.pos, delta, RADIUS, HEIGHT, STEP);
      this.pos.x = next.x; this.pos.z = next.z;
    }
    // ---- gravidade / degraus
    const g = this.ctx.collision.groundAt(this.pos.x, this.pos.z, this.pos.y, RADIUS, STEP);
    if (inp.consumeAction('jump') && this.grounded) { this.vy = 4.2; this.grounded = false; }
    this.vy -= 12 * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= g) { this.pos.y = this.pos.y < g - 0.05 && this.grounded ? g : g; if (this.vy < 0) this.vy = 0; this.grounded = true; }
    else if (this.pos.y - g > 0.05) this.grounded = false;
    if (this.grounded && this.pos.y < g + STEP && this.pos.y > g) this.pos.y += (g - this.pos.y) * Math.min(1, dt * 12);
    // limites do mundo
    this.pos.x = Math.max(-120, Math.min(120, this.pos.x)); this.pos.z = Math.max(-120, Math.min(120, this.pos.z));
    // ---- câmera
    const bob = moving && this.grounded ? Math.sin(performance.now() * 0.011 * (inp.run ? 1.4 : 1)) * 0.025 : 0;
    const eye = new THREE.Vector3(this.pos.x, this.pos.y + EYE + bob, this.pos.z);
    if (this.mode === 'fp') {
      this.camera.position.copy(eye);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      // 3ª pessoa: câmera atrás do avatar com colisão
      this.avatar.position.set(this.pos.x, this.pos.y, this.pos.z);
      if (moving) { const ty = Math.atan2(delta.x, delta.z); let dy = ty - this.avatar.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.avatar.rotation.y += dy * Math.min(1, dt * 10); }
      this.avatarApi.setWalking(moving);
      this._avatarUpd?.(dt * (inp.run ? 1.5 : 1));
      const pivot = new THREE.Vector3(this.pos.x, this.pos.y + 1.55, this.pos.z);
      const back = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(0.45);
      const want = pivot.clone().add(right).addScaledVector(back, this.tpDist);
      const hit = this.ctx.collision.segmentHit(pivot, want, (e) => !e.walk && !e.dynamic);
      const dist = Math.max(0.4, Math.min(this.tpDist, hit - 0.2));
      this.camera.position.copy(pivot).add(right.multiplyScalar(dist / this.tpDist)).addScaledVector(back, dist);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    }
  }

  updateCine(dt) {
    const c = this.cine;
    const shot = c.shots[c.i];
    c.t += dt / shot.dur;
    const k = Math.min(1, c.t), e = k * k * (3 - 2 * k);
    if (!shot._curve) {
      shot._curve = new THREE.CatmullRomCurve3(shot.pos.map((p) => new THREE.Vector3(...p)));
      shot._look = new THREE.CatmullRomCurve3(shot.look.map((p) => new THREE.Vector3(...p)));
    }
    this.camera.position.copy(shot._curve.getPoint(e));
    this.camera.lookAt(shot._look.getPoint(e));
    if (shot.fov) { this.camera.fov = shot.fov; this.camera.updateProjectionMatrix(); }
    if (k >= 1) {
      c.i++; c.t = 0;
      if (c.i >= c.shots.length) { if (c.loop) c.i = 0; else { const cb = c.onEnd; this.cine = null; this.camera.fov = 70; this.camera.updateProjectionMatrix(); cb ? cb() : this.setMode('orbit', { keep: false }); } }
    }
  }
  isOccluder(e) { return isOccluder(e); }
}

// Cenas da câmera cinematográfica (posições/alvos em metros)
export const CINEMATIC = [
  { dur: 9, pos: [[-46, 26, 52], [-20, 18, 46], [10, 14, 42]], look: [[-4, 2, 0], [-3, 2, -1], [-2, 2, -2]], fov: 55 },
  { dur: 8, pos: [[18, 2.2, 16], [15, 3.5, 12], [12, 4.0, 10]], look: [[13.6, 4.5, 9.6], [13.6, 5, 9.6], [12, 3, 4]], fov: 50 },
  { dur: 9, pos: [[-19, 1.3, 4.5], [-9, 1.5, 4.0], [5, 1.4, 4.2]], look: [[-13, 1.0, 2.6], [-5, 1.1, 2.6], [3, 1.0, 2.6]], fov: 45 },
  { dur: 7, pos: [[-3, 6.0, 3], [-3, 5.6, -2], [-3, 5.0, -8]], look: [[-3, 5.2, -4], [-3, 5.0, -9], [-3, 4.5, -14]], fov: 60 },
  { dur: 9, pos: [[-11.2, 1.6, -9.2], [-11.2, 1.65, -12.8], [-12.8, 1.7, -14.5]], look: [[-11.2, 1.5, -14], [-12, 1.4, -17], [-14, 1.2, -17.5]], fov: 60 },
  { dur: 8, pos: [[6.6, 1.6, -8.8], [8.6, 1.65, -10.6], [9.4, 1.7, -12.2]], look: [[8.6, 1.5, -11.3], [10.5, 1.3, -14.5], [11.5, 1.2, -14.2]], fov: 60 },
  { dur: 8, pos: [[7.0, 1.7, -4.2], [9.2, 1.7, -4.6], [10.2, 1.8, -7.6]], look: [[11, 1.2, -6], [12.5, 1.2, -6], [12.5, 1.3, -4.5]], fov: 60 },
  { dur: 10, pos: [[30, 9, 30], [0, 7, 34], [-30, 10, 28]], look: [[0, 3, 0], [-2, 3, -2], [-6, 3, -4]], fov: 50 },
];
