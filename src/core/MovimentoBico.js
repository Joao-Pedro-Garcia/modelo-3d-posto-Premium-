// =============================================================================
// MovimentoBico.js — o caminho do bico: passos em fila (ir até uma pose, esperar,
// fazer algo). Cada pose é uma função que devolve a matriz em mundo NAQUELE instante:
// se a mão, a câmera ou o carro se mexerem, o bico acompanha.
// =============================================================================
import * as THREE from 'three';

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Vector3(), _m = new THREE.Matrix4();
export class MovimentoBico {
  constructor(cena, bico) { this.cena = cena; this.bico = bico; this.fila = []; this.pose = null; this.de = null; }
  limpar() { this.fila.length = 0; this.de = null; return this; }
  ir(pose, dur, { arco = 0 } = {}) { this.fila.push({ pose, dur, arco }); return this; }
  esperar(cond) { this.fila.push({ cond }); return this; }
  fazer(fn) { this.fila.push({ fn }); return this; }
  get livre() { return !this.fila.length; }
  passo(dt) {
    let voltas = 0;
    while (this.fila.length && voltas++ < 12) {
      const a = this.fila[0];
      if (a.fn) { this.fila.shift(); a.fn(); continue; }
      if (a.cond) { if (!a.cond()) break; this.fila.shift(); continue; }
      if (!this.de) { if (this.bico.parent !== this.cena) this.cena.attach(this.bico); this.de = { p: this.bico.position.clone(), q: this.bico.quaternion.clone(), t: 0 }; this.pose = a.pose; }
      this.de.t += dt; const k = a.dur > 0 ? Math.min(1, this.de.t / a.dur) : 1, s = THREE.MathUtils.smootherstep(k, 0, 1);
      a.pose(_m).decompose(_p, _q, _e); this.bico.position.lerpVectors(this.de.p, _p, s); this.bico.position.y += a.arco * Math.sin(Math.PI * s); this.bico.quaternion.slerpQuaternions(this.de.q, _q, s);
      if (k < 1) return; this.fila.shift(); this.de = null; dt = 0;
    }
    if (this.pose && !this.de) { this.pose(_m).decompose(_p, _q, _e); this.bico.position.copy(_p); this.bico.quaternion.copy(_q); }
  }
}
// bico carregado por uma pessoa em pé (grupo com frente em +Z e direita em −X), ponta um pouco para cima
const LEVAR = new THREE.Matrix4().compose(new THREE.Vector3(-0.2, 1.03, 0.36), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.42), new THREE.Vector3(1, 1, 1));
export const poseLevar = (pessoa) => (out) => { pessoa.updateWorldMatrix(true, false); return out.multiplyMatrices(pessoa.matrixWorld, LEVAR); };
// pose no coldre da bomba (recuo: à frente do coldre, antes de encaixar)
export const poseColdre = (bomba, n, recuo = 0, sobe = 0) => { const l = new THREE.Matrix4().compose(n.home.pos.clone().add(new THREE.Vector3(0, sobe, recuo * (n.side || 1))), new THREE.Quaternion().setFromEuler(n.home.rot), new THREE.Vector3(1, 1, 1)); return (out) => { bomba.updateWorldMatrix(true, false); return out.multiplyMatrices(bomba.matrixWorld, l); }; };
// pose no bocal do carro; carros sem bocal modelado: ponta encostada no ponto de abastecimento
export function poseBocal(car, recuo = 0) {
  if (car.bocal) return (out) => car.bocal.bico(recuo, out);
  return (out) => { const p = car.fuelPoint(), q = car.group.getWorldQuaternion(new THREE.Quaternion()), n = new THREE.Vector3(0, 0, 1).applyQuaternion(q); return out.compose(p.clone().addScaledVector(n, 0.2 + recuo).add(new THREE.Vector3(0, 0.03, 0)), q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)), new THREE.Vector3(1, 1, 1)); };
}
// onde alguém para em pé para alcançar um ponto com a mão direita: { pos, olhar }
export function ficarDiante(ponto, normal, dist = 0.64) {
  const n = normal.clone().setY(0).normalize(), f = n.clone().negate(), dir = f.clone().cross(new THREE.Vector3(0, 1, 0));
  const pos = ponto.clone().addScaledVector(n, dist).addScaledVector(dir, -0.17); pos.y = 0; return { pos, olhar: Math.atan2(f.x, f.z) };
}
