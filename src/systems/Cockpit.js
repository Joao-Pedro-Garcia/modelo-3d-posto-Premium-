// =============================================================================
// Cockpit.js — dirigir "de verdade" na vista de dentro: volante que gira com a
// direção, mãos no volante (braços com esqueleto, IK de dois ossos), troca de
// marcha com a mão direita indo até a manopla e levando a alavanca pelo desenho
// do H (R · 1–5, passando pelo neutro), freio de mão puxado/abaixado com a mão.
// Peças: blender/cabine.py (volante, coluna, câmbio, freio de mão) e braços do
// Sketchfab (CC BY, ver CREDITOS.md). A posição de cada peça é calibrada por
// carro (tabela CAB): olho do motorista, centro do volante e inclinação da coluna.
// =============================================================================
import * as THREE from 'three';
import { aparece } from '../core/Mesclagem.js';
import { assetPart, skinnedAsset } from '../core/Assets.js';
import { Braco } from '../core/Braco.js';
import { CAB } from '../config/cabines.config.js';

// desenho do H visto de cima: [lateral (+ = direita), frente (+ = para a frente)] em metros na manopla
const H = { N: [0, 0], 1: [-0.055, 0.05], 2: [-0.055, -0.05], 3: [0, 0.05], 4: [0, -0.05], 5: [0.055, 0.05], R: [0.055, -0.05] };
// Trilho da alavanca: fora do ponto morto ela só anda para a frente/para trás; de lado, só no meio.
// cur e alvo em metros na manopla; semRe: a entrada da ré está bloqueada (carro andando).
const COL = 0.055, FIM = 0.05, CANAL = 0.010;
export function trilho(cur, alvo, semRe = false) {
  const c = Math.max(-1, Math.min(1, Math.round(alvo[0] / COL))) * COL, ax = Math.max(-COL, Math.min(COL, alvo[0])), ay = Math.max(-FIM, Math.min(FIM, alvo[1]));
  if (Math.abs(cur[1]) > CANAL) { const col = Math.round(cur[0] / COL) * COL; return [col, semRe && col > 0.01 ? Math.max(ay, -CANAL) : ay]; }        // dentro de uma marcha
  if (Math.abs(ay) > CANAL && Math.abs(ax - c) < COL * 0.45) { if (Math.abs(cur[0] - c) < 0.012) return [c, semRe && c > 0.01 ? Math.max(ay, -CANAL) : ay]; return [c, Math.sign(ay) * CANAL * 0.6]; }
  return [ax, Math.max(-CANAL, Math.min(CANAL, ay))];
}
// marcha da posição: null no meio do caminho
export function marchaEm(x, y) {
  if (Math.abs(y) < 0.016) return 'N'; if (Math.abs(y) < FIM * 0.8) return null;
  return y > 0 ? ['1', '3', '5'][Math.round(x / COL) + 1] : ['2', '4', 'R'][Math.round(x / COL) + 1];
}
const RATIO = 13;            // relação de direção (volante ÷ rodas)

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

function knobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#1d1e20'; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#e8e8e8'; x.lineWidth = 3; x.lineCap = 'round';
  x.beginPath(); x.moveTo(34, 40); x.lineTo(34, 88); x.moveTo(64, 40); x.lineTo(64, 88); x.moveTo(94, 40); x.lineTo(94, 88); x.moveTo(34, 64); x.lineTo(94, 64); x.stroke();
  x.fillStyle = '#e8e8e8'; x.font = '700 15px Arial'; x.textAlign = 'center';
  [['1', 34, 34], ['2', 34, 104], ['3', 64, 34], ['4', 64, 104], ['5', 94, 34], ['R', 94, 104]].forEach(([t, a, b]) => x.fillText(t, a, b));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const MATS = {
  vol_couro: () => new THREE.MeshPhysicalMaterial({ color: 0x1b1c1e, roughness: 0.62, sheen: 0.3, sheenColor: 0x444444 }),
  vol_costura: () => new THREE.MeshStandardMaterial({ color: 0x5a5c60, roughness: 0.7 }),
  vol_plastico: () => new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.45 }),
  vol_cromo: () => new THREE.MeshStandardMaterial({ color: 0xd9dce0, metalness: 1, roughness: 0.18 }),
  vol_botao: () => new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.4 }),
  cambio_couro: () => new THREE.MeshPhysicalMaterial({ color: 0x161718, roughness: 0.7, sheen: 0.3, sheenColor: 0x333333 }),
  cambio_manopla: () => new THREE.MeshPhysicalMaterial({ color: 0x1d1e20, roughness: 0.35, clearcoat: 0.5 }),
  cambio_topo: () => new THREE.MeshStandardMaterial({ map: knobTexture(), roughness: 0.35 }),
  console: () => new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.55 }),
  freio_couro: () => new THREE.MeshPhysicalMaterial({ color: 0x161718, roughness: 0.7, sheen: 0.3, sheenColor: 0x333333 }),
  freio_metal: () => new THREE.MeshStandardMaterial({ color: 0xaab0b6, metalness: 0.9, roughness: 0.3 }),
};
const cache = new Map();
// volante parado dos carros estacionados (o mesmo da cabine)
export function volanteParado(glb) {
  const c = CAB[glb]; if (!c?.mod) return null; const p = assetPart('cabine', 'volante', mat); if (!p) return null;
  p.position.set(...c.volante); p.scale.setScalar(c.raio || 1); p.rotation.set(0, -Math.PI / 2, 0); p.rotateX(-THREE.MathUtils.degToRad(c.incl)); p.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return p;
}
const mat = (n) => (MATS[n] ? (cache.get(n) || cache.set(n, MATS[n]()).get(n)) : null);

export class Cockpit {
  constructor() { this.cab = null; this.t = 0; }

  // monta (uma vez por carro) e devolve o grupo preso ao carro
  attach(api, glb) {
    const c = { ...CAB.default, ...(CAB[glb] || {}) };
    this.c = c;
    if (!this.g) this.build();
    this.parado = api.volanteParado || null; if (this.parado) this.parado.visible = false;
    api.group.add(this.g);
    const [vx, vy, vz] = c.volante;
    this.vol.position.set(vx, vy, vz); this.vol.scale.setScalar(c.raio || 1);
    // coluna inclinada: eixo do volante (z local da peça) aponta para o motorista e para cima
    this.vol.rotation.set(0, -Math.PI / 2, 0); this.vol.rotateX(-THREE.MathUtils.degToRad(c.incl));
    this.volBase = this.vol.quaternion.clone();
    this.col.position.copy(this.vol.position); this.col.quaternion.copy(this.vol.quaternion);
    // câmbio e freio de mão assentados no console do próprio carro (raio de cima para baixo)
    const assenta = (xyz) => {
      const [x, y, z] = xyz, meshes = [];
      api.group.traverse((o) => { if (o.isMesh && aparece(o) && !o.userData.noPick && !this.g?.getObjectById(o.id)) meshes.push(o); });
      api.group.updateMatrixWorld(true);
      const rc = new THREE.Raycaster(api.group.localToWorld(new THREE.Vector3(x, c.olho[1] - 0.15, z)), new THREE.Vector3(0, -1, 0).transformDirection(api.group.matrixWorld), 0, 1.2);
      const h = rc.intersectObjects(meshes, false)[0];
      return h ? [x, api.group.worldToLocal(h.point.clone()).y + 0.004, z] : xyz;
    };
    // carro sem console: o câmbio e o freio de mão ficam num console próprio, do piso até a altura dada
    if (this.tunel) { this.tunel.removeFromParent(); this.tunel.geometry.dispose(); this.tunel = null; }
    if (c.console) { const piso = Math.min(assenta(c.cambio)[1], assenta(c.freio)[1]), h = c.cambio[1] - piso; if (h > 0.05) { const f = new THREE.Shape(), r = 0.03, w = 0.1; f.moveTo(-w, 0); f.lineTo(-w * 0.86, h - r); f.quadraticCurveTo(-w * 0.84, h, -w * 0.84 + r, h); f.lineTo(w * 0.84 - r, h); f.quadraticCurveTo(w * 0.84, h, w * 0.86, h - r); f.lineTo(w, 0); const comp = c.cambio[0] - c.freio[0] + 0.42, g = new THREE.ExtrudeGeometry(f, { depth: comp, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 6 }); this.tunel = new THREE.Mesh(g, mat('console')); this.tunel.receiveShadow = true; this.tunel.rotation.y = Math.PI / 2; this.tunel.position.set(c.freio[0] - 0.2, piso, 0); this.g.add(this.tunel); } }
    const real = assenta; const noConsole = (p) => (c.console ? [p[0], c.cambio[1] + 0.01, p[2]] : real(p));
    this.cambio.position.set(...noConsole(c.cambio)); this.cambioBase.position.copy(this.cambio.position);
    this.freio.position.set(...noConsole(c.freio)); this.freioBase.position.copy(this.freio.position);
    api.driverEye = new THREE.Vector3(...c.olho);
    this.api = api;
    this.steerVis = 0; this.gearPos = new THREE.Vector2(); this.hand = null; this.livre = null; this.handT = 0; this.freioAng = 0; this.armsPlaced = false;
    this.freioBase.rotation.set(0, Math.PI, 0);
    this.g.visible = true;
    return this.g;
  }
  detach() { if (this.parado) { this.parado.visible = true; this.parado = null; } if (this.g) { this.g.removeFromParent(); this.g.visible = false; } }

  build() {
    const g = new THREE.Group(); g.name = 'cabine';
    const part = (n) => assetPart('cabine', n, mat) || new THREE.Group();
    this.vol = new THREE.Group(); this.vol.add(part('volante')); g.add(this.vol);
    this.col = part('coluna_fixo'); g.add(this.col);
    this.cambioBase = part('cambio_fixo'); g.add(this.cambioBase);
    this.cambio = new THREE.Group(); this.lever = part('alavanca'); this.cambio.add(this.lever); g.add(this.cambio);
    this.freioBase = part('freio_fixo'); g.add(this.freioBase);
    this.freio = new THREE.Group(); this.freioLever = part('freio_alavanca'); this.freio.add(this.freioLever); g.add(this.freio);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.userData.noMerge = true; } });
    // braços (esqueleto): raiz girada para os braços apontarem para a frente do carro (+x)
    const arms = skinnedAsset('bracos');
    if (arms) {
      this.arms = arms.scene; this.arms.rotation.y = -Math.PI / 2; g.add(this.arms);
      this.arms.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
      const norm = (t) => t.replace(/_\d+$/, '').replace(/[^A-Za-z0-9_]/g, '');   // o GLTFLoader tira os pontos dos nomes
      const B = (n) => { let r = null; this.arms.traverse((o) => { if (!r && o.isBone && norm(o.name) === norm(n)) r = o; }); return r; };
      this.L = { up: B('Arm_1.L'), fo: B('Arm_2.L'), hand: B('Hand_1.L'), fingers: [] };
      this.R = { up: B('Arm_1.R'), fo: B('Arm_2.R'), hand: B('Hand_1.R'), fingers: [] };
      this.arms.traverse((o) => { if (o.isBone && /^Finger_/.test(o.name) && !/end/.test(o.name)) (/L_?\d*$/.test(o.name.replace(/_\d+$/, '')) ? this.L : this.R).fingers.push({ b: o, q0: o.quaternion.clone() }); });
      // manga de camiseta (o modelo de braços termina aberto no ombro): tubo fechado no osso do braço
      const manga = new THREE.MeshPhysicalMaterial({ color: 0x2b3e5c, roughness: 0.85, sheen: 0.4, sheenColor: 0x556677 });
      const mg = new THREE.CylinderGeometry(0.068, 0.058, 0.24, 20, 1, false); mg.translate(0, 0.08, 0);
      for (const s of [this.L, this.R]) { const m = new THREE.Mesh(mg, manga); m.frustumCulled = false; s.up.add(m); }
      // mão direita que segura de verdade (manopla e freio de mão)
      g.updateMatrixWorld(true);
      const mao = (s, l, lado) => { const D = (k, n) => Array.from({ length: n }, (_, i) => B(`Finger_${k}_${i + 1}.${l}`)); return new Braco({ up: s.up, fo: s.fo, mao: s.hand, dedos: { polegar: D(1, 4), indicador: D(2, 3), medio: D(3, 3), anelar: D(4, 3), minimo: D(5, 3) }, lado }); };
      try { this.pega = mao(this.R, 'R', 'D'); this.pegaE = mao(this.L, 'L', 'E'); } catch (e) { this.pega = this.pegaE = null; console.warn('Mãos da cabine:', e); }
      for (const s of [this.L, this.R]) {
        s.la = s.fo.position.length(); s.lb = s.hand.position.length();
        s.q0 = { up: s.up.quaternion.clone(), fo: s.fo.quaternion.clone(), hand: s.hand.quaternion.clone() };
      }
    }
    this.g = g;
  }

  // ---------------------------------------------------------------- ações (chamadas pelo Driving)
  setGearInstant(g) { const p = H[g] || H.N; this.gearPos.set(p[0], p[1]); }
  setBrakeInstant(on) { this.freioAng = on ? 0.42 : 0; }
  shift(from, to, done) {      // leva a mão até a manopla e faz o caminho do H
    if (this.hand) { done?.(); return; }
    this.livre = null;
    const a = H[from] || H.N, b = H[to] || H.N;
    const path = [[a[0], a[1]], [a[0], 0], [b[0], 0], [b[0], b[1]]];
    this.hand = { kind: 'cambio', t: 0, path, done, dur: 0.62 };
  }
  // alavanca na mão do jogador (arrastar): segura, leva e solta
  segurarCambio() { if (this.hand?.kind === 'freio') return false; this.hand = null; this.livre = { x: this.gearPos.x, y: this.gearPos.y, w: this.livre?.w ?? this.rBlend ?? 0, on: true }; return true; }
  moverCambio(x, y, semRe) { const l = this.livre; if (!l?.on) return null; for (let i = 0; i < 6; i++) { const p = trilho([l.x, l.y], [x, y], semRe); l.x = p[0]; l.y = p[1]; } return marchaEm(l.x, l.y); }
  soltarCambio() { const l = this.livre; if (!l) return 'N'; l.on = false; const m = marchaEm(l.x, l.y) || (Math.abs(l.y) > 0.026 ? marchaEm(l.x, Math.sign(l.y) * FIM) : 'N'); const p = H[m]; l.x = p[0]; l.y = p[1]; return m; }
  handbrake(on, done) {
    if (this.hand) { done?.(); return; }
    this.hand = { kind: 'freio', t: 0, on, done, dur: 0.7, a0: this.freioAng };
  }

  // ---------------------------------------------------------------- quadro a quadro
  update(dt, steer, visivel) {
    if (!this.g) return;
    this.g.visible = visivel;   // escondida (câmera de fora): a mão continua o movimento, senão o câmbio trava
    // volante: segue a direção com um pouco de atraso (inércia das mãos)
    this.steerVis += (steer - this.steerVis) * Math.min(1, dt * 10);
    const ang = this.steerVis * RATIO;
    this.vol.quaternion.copy(this.volBase).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), ang));
    // animação da mão direita (câmbio / freio de mão)
    let rTarget = null, rGrip = 'volante';
    if (this.hand) {
      const h = this.hand; h.t += dt / h.dur;
      // 0–0,25: mão vai do volante até a peça; 0,25–0,8: movimento; 0,8–1: volta ao volante
      const ida = THREE.MathUtils.smoothstep(h.t, 0, 0.25), volta = THREE.MathUtils.smoothstep(h.t, 0.8, 1);
      const m = THREE.MathUtils.clamp((h.t - 0.25) / 0.55, 0, 1);
      if (h.kind === 'cambio') {
        const seg = m * (h.path.length - 1), i = Math.min(h.path.length - 2, Math.floor(seg)), f = THREE.MathUtils.smoothstep(seg - i, 0, 1);
        const p = h.path[i], q = h.path[i + 1];
        this.gearPos.set(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f);
        rTarget = this.knobWorld(_w); rGrip = 'manopla';
      } else {
        const alvo = h.on ? 0.42 : 0;
        this.freioAng = h.a0 + (alvo - h.a0) * m;
        rTarget = this.freioLever.localToWorld(_w.set(0.22, 0.05, 0)); rGrip = 'freio';
      }
      this.rBlend = h.t < 0.5 ? ida : 1 - volta;
      if (h.t >= 1) { const d = h.done; this.hand = null; this.rBlend = 0; d?.(); }
    }
    // alavanca arrastada: segue o dedo com mola curta (peso da alavanca) e a mão fica nela
    if (this.livre) {
      const l = this.livre, k = 1 - Math.exp(-dt * 34); l.w += Math.max(-dt * 4.5, Math.min(dt * 9, (l.on ? 1 : 0) - l.w)); this.gearPos.x += (l.x - this.gearPos.x) * k; this.gearPos.y += (l.y - this.gearPos.y) * k;
      rTarget = this.knobWorld(_w); rGrip = 'manopla'; this.rBlend = THREE.MathUtils.smoothstep(l.w, 0, 1); if (!l.on && l.w <= 0 && Math.hypot(l.x - this.gearPos.x, l.y - this.gearPos.y) < 4e-4) { this.gearPos.set(l.x, l.y); this.livre = null; this.rBlend = 0; rTarget = null; }
    }
    // alavanca: inclina conforme a posição no H (articulação na base da coifa)
    this.cambio.rotation.set(this.gearPos.x * 5, 0, -this.gearPos.y * 5);
    this.freio.rotation.set(0, Math.PI, this.freioAng);   // alavanca para trás (punho perto do motorista)
    this.g.updateMatrixWorld(true);
    if (this.arms && visivel) this.solveArms(rTarget, rGrip);
  }
  // para onde e quanto a câmera olha durante a troca de marcha / freio de mão
  glance() {
    if (this.livre) return { p: this.knobWorld(new THREE.Vector3()), w: 0.34 * this.livre.w };
    const h = this.hand; if (!h) return null;
    const w = Math.sin(Math.PI * THREE.MathUtils.clamp(h.t, 0, 1)) * 0.38;
    const p = h.kind === 'cambio' ? this.knobWorld(new THREE.Vector3()) : this.freioLever.localToWorld(new THREE.Vector3(0.15, 0.03, 0));
    return { p, w };
  }
  knobWorld(out) { return this.lever.localToWorld(out.set(0, 0.2, 0)); }
  // pontos de pega no aro (9 h e 3 h, girando junto, mas limitados a ±110°)
  rimPoint(side, out) {
    const lim = THREE.MathUtils.degToRad(110), ang = THREE.MathUtils.clamp(this.steerVis * RATIO, -lim, lim);
    const a = (side < 0 ? Math.PI : 0) + ang + (side < 0 ? -0.35 : 0.35);   // 10 h e 2 h
    return this.vol.localToWorld(out.set(Math.cos(a) * 0.185, Math.sin(a) * 0.185, 0.02));
  }

  // ---------------------------------------------------------------- IK de dois ossos + pegada
  aim(bone, childPos, target) {
    bone.updateWorldMatrix(true, false);
    const p = bone.getWorldPosition(new THREE.Vector3());
    const cur = childPos.clone().applyMatrix4(bone.matrixWorld).sub(p).normalize();
    const want = target.clone().sub(p).normalize();
    const delta = _q.setFromUnitVectors(cur, want);
    const wq = bone.getWorldQuaternion(new THREE.Quaternion());
    const nq = delta.multiply(wq);
    const pq = bone.parent.getWorldQuaternion(_q2).invert();
    bone.quaternion.copy(pq.multiply(nq));
    bone.updateWorldMatrix(false, true);
  }
  solveArm(s, side, target, grip) {
    s.up.quaternion.copy(s.q0.up); s.fo.quaternion.copy(s.q0.fo); s.hand.quaternion.copy(s.q0.hand);
    this.arms.updateMatrixWorld(true);
    const S = s.up.getWorldPosition(new THREE.Vector3());
    const T = target.clone();
    const a = s.la * this.armScale, b = s.lb * this.armScale;
    let d = S.distanceTo(T); const n = T.clone().sub(S).normalize();
    if (d > a + b - 1e-3) { T.copy(S).addScaledVector(n, a + b - 1e-3); d = a + b - 1e-3; }
    const cosA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    // cotovelo para baixo e para fora
    const out = new THREE.Vector3(0, 0, side).applyQuaternion(this.g.getWorldQuaternion(_q2));
    const pole = new THREE.Vector3(0, -1, 0).addScaledVector(out, 0.7);
    pole.addScaledVector(n, -pole.dot(n)).normalize();
    const E = S.clone().addScaledVector(n, cosA * a).addScaledVector(pole, sinA * a);
    this.aim(s.up, s.fo.position, E);
    this.aim(s.fo, s.hand.position, T);
    // dedos fechados na pegada
    const curl = grip === 'volante' ? 0.95 : grip === 'manopla' ? 1.05 : 0.9;
    for (const f of s.fingers) { f.b.quaternion.copy(f.q0).multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), curl * (f.b.name.includes('_1_') ? 0.5 : 1))); }
  }
  solveArms(rTarget, rGrip) {
    // ombros do motorista: 0,22 m abaixo e 0,08 m atrás do olho, 0,19 m para cada lado
    const [ox, oy, oz] = this.c.olho;
    if (!this.armsPlaced) {
      this.arms.position.set(0, 0, 0); this.arms.updateMatrixWorld(true);
      const l = this.L.up.getWorldPosition(new THREE.Vector3()), r = this.R.up.getWorldPosition(new THREE.Vector3());
      this.g.worldToLocal(l); this.g.worldToLocal(r);
      const mid = l.clone().add(r).multiplyScalar(0.5), span = l.distanceTo(r);
      this.armScale = 0.38 / span; this.arms.scale.setScalar(this.armScale);
      this.arms.updateMatrixWorld(true);
      const l2 = this.g.worldToLocal(this.L.up.getWorldPosition(new THREE.Vector3())), r2 = this.g.worldToLocal(this.R.up.getWorldPosition(new THREE.Vector3()));
      const mid2 = l2.add(r2).multiplyScalar(0.5);
      this.arms.position.set(ox - 0.14 - mid2.x, oy - 0.3 - mid2.y, oz - mid2.z);   // ombros abaixo e atrás do olho (o corte do braço fica fora da vista)
      this.armsPlaced = true; void mid;
    }
    if (!this.pega) {
      this.solveArm(this.L, -1, this.rimPoint(-1, new THREE.Vector3()), 'volante'); const wheelR = this.rimPoint(1, new THREE.Vector3());
      const tR = rTarget ? wheelR.clone().lerp(rTarget, this.rBlend ?? 1) : wheelR; this.solveArm(this.R, 1, tR, rTarget ? rGrip : 'volante'); return;
    }
    // mãos fechadas no aro: cabo da pega = tangente do aro, palma para o centro, dedos dando a volta pela frente
    const gq = this.g.getWorldQuaternion(new THREE.Quaternion()), lat = new THREE.Vector3(0, 0, 1).applyQuaternion(gq), eixo = new THREE.Vector3(0, 0, 1).transformDirection(this.vol.matrixWorld).negate(), cen = this.vol.getWorldPosition(new THREE.Vector3());
    for (const [b, s] of [[this.pegaE, -1], [this.pega, 1]]) {
      [b.up, b.fo, b.mao].forEach((o, i) => o.quaternion.copy(b.p0[i])); b.up.updateWorldMatrix(true, true);
      const pt = this.rimPoint(s, new THREE.Vector3()), rad = pt.clone().sub(cen); rad.addScaledVector(eixo, -rad.dot(eixo)).normalize(); const tan = new THREE.Vector3().crossVectors(eixo, rad).multiplyScalar(-1); if (tan.dot(rad.clone().cross(eixo).multiplyScalar(s)) < 0) tan.negate();
      const y = new THREE.Vector3().crossVectors(eixo, rad.clone().negate()).multiplyScalar(s > 0 ? 1 : -1).normalize();   // indicador para cima nos dois lados
      const z = eixo.clone().addScaledVector(rad, -0.25).normalize(), y2 = y.addScaledVector(z, -y.dot(z)).normalize();
      const pg = b.punho(pt.clone().addScaledVector(rad, 0.026).addScaledVector(eixo, 0.004), y2, z, b._pg || (b._pg = { pos: new THREE.Vector3(), q: new THREE.Quaternion() })); void tan;
      b.alcancar(pg, new THREE.Vector3(0, -1, 0).addScaledVector(lat, s * 0.7), 1, 0.92);
    }
    if (rTarget && (this.rBlend ?? 1) > 0.001) {      // palma sobre a manopla / em volta do punho do freio, por cima da pose no volante
      const q = this.g.getWorldQuaternion(new THREE.Quaternion()), X = new THREE.Vector3(1, 0, 0).applyQuaternion(q), Y = new THREE.Vector3(0, 1, 0).applyQuaternion(q), Z = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const freio = rGrip === 'freio', fr = freio ? Z.clone().addScaledVector(Y, -0.25).normalize() : X.clone().addScaledVector(Y, -0.42).addScaledVector(Z, 0.1).normalize();
      const y = freio ? X.clone().addScaledVector(fr, -X.dot(fr)).normalize() : Z.clone().negate().addScaledVector(fr, Z.dot(fr)).normalize();
      const pt = rTarget.clone().addScaledVector(Y, freio ? 0.024 : 0.03).addScaledVector(fr, freio ? -0.004 : 0.012);
      const pg = this.pega.punho(pt, y, fr, this._pg || (this._pg = { pos: new THREE.Vector3(), q: new THREE.Quaternion() }));
      this.pega.alcancar(pg, new THREE.Vector3(0, -1, 0).addScaledVector(Z, 0.6).addScaledVector(X, -0.3), this.rBlend ?? 1, freio ? 1 : 0.62);
    }
  }
}
