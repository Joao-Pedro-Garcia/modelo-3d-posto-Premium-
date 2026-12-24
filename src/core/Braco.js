// =============================================================================
// Braco.js — braço com esqueleto que alcança e SEGURA: punho no lugar exato (IK de
// dois ossos), palma virada para a peça e dedos fechados em volta dela. Serve para
// qualquer esqueleto (frentista Mixamo, braços em 1ª pessoa): os eixos da mão são
// lidos da própria pose de repouso, não supostos.
// =============================================================================
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _p = V(), _s = V(), _t = V(), _e = V(), _n = V(), _k = V(), _a = V(), _b = V(), _q1 = Q(), _q2 = Q(), _q3 = Q(), _q4 = Q(), _m = new THREE.Matrix4();
const mundoQ = (b, o) => b.getWorldQuaternion(o);

// gira o osso para que o filho (em posFilho, local) aponte para alvo (mundo)
export function apontar(osso, posFilho, alvo) {
  osso.updateWorldMatrix(true, false); osso.getWorldPosition(_p);
  _a.copy(posFilho).applyMatrix4(osso.matrixWorld).sub(_p).normalize(); _b.copy(alvo).sub(_p).normalize();
  _q1.setFromUnitVectors(_a, _b).multiply(mundoQ(osso, _q2)); osso.quaternion.copy(mundoQ(osso.parent, _q3).invert().multiply(_q1)); osso.updateWorldMatrix(false, false);
}
// põe a orientação do osso em mundo
export function orientar(osso, q) { osso.parent.updateWorldMatrix(true, false); osso.quaternion.copy(mundoQ(osso.parent, _q3).invert().multiply(q)); osso.updateWorldMatrix(false, false); }

// cadeia de dois ossos até alvo; polo: para onde o cotovelo/joelho dobra (mundo). Devolve quanto faltou (m; negativo = folga)
export function doisOssos(up, fo, fim, alvo, polo) {
  up.updateWorldMatrix(true, false); fo.updateWorldMatrix(false, false); fim.updateWorldMatrix(false, false);
  up.getWorldPosition(_s); fo.getWorldPosition(_e); fim.getWorldPosition(_t);
  const a = _s.distanceTo(_e), b = _e.distanceTo(_t); _n.copy(alvo).sub(_s); const real = _n.length(), d = Math.min(Math.max(real, Math.abs(a - b) + 1e-3), (a + b) * 0.9995); _n.normalize();
  const cos = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sen = Math.sqrt(1 - cos * cos);
  _k.copy(polo).addScaledVector(_n, -polo.dot(_n)).normalize();
  const cot = _s.clone().addScaledVector(_n, cos * a).addScaledVector(_k, sen * a), ponta = _s.clone().addScaledVector(_n, d);
  apontar(up, fo.position, cot); apontar(fo, fim.position, ponta); fim.updateWorldMatrix(false, false);
  return real - (a + b) * 0.97;      // > 0: faltou alcançar; < 0: sobrou braço
}

const CURVA = { medio: [1.15, 1.35, 0.75], anelar: [1.2, 1.4, 0.8], minimo: [1.2, 1.4, 0.8], indicador: [0.75, 1.0, 0.5], polegar: [0.35, 0.45, 0.35, 0.2] };

export class Braco {
  // dedos: { polegar, indicador, medio, anelar, minimo } = ossos da base para a ponta. Chamar com o modelo na pose de repouso.
  constructor({ up, fo, mao, dedos, lado }) {
    Object.assign(this, { up, fo, mao, dedos, lado }); mao.updateWorldMatrix(true, true);
    const inv = mao.matrixWorld.clone().invert(), pos = (b) => b.getWorldPosition(V()).applyMatrix4(inv);
    const m0 = pos(dedos.medio[0]), i0 = pos(dedos.indicador[0]), n0 = pos(dedos.minimo[0]);
    const d = m0.clone().normalize(), a = i0.clone().sub(n0); a.addScaledVector(d, -a.dot(d)).normalize();
    const c = a.clone().cross(d);                                       // = palma na direita; dorso na esquerda
    this.base = Q().setFromRotationMatrix(_m.makeBasis(a, d, c)).invert(); this.palma = lado === 'D' ? c.clone() : c.clone().negate();
    this.junta = m0.clone().add(pos(dedos.anelar[0])).multiplyScalar(0.5);   // nós dos dedos (referencial da mão)
    this.eixos = [];
    const qMao = mundoQ(mao, Q());
    const flex = d.clone().cross(this.palma).normalize();
    for (const [nome, ossos] of Object.entries(dedos)) ossos.forEach((b, k) => {
      let e = flex;
      if (nome === 'polegar') { const f = ossos[k + 1] || b.children[0]; const td = (f ? pos(f).sub(pos(b)) : a.clone()).normalize(); e = td.cross(this.palma.clone().addScaledVector(d, 0.4)).normalize(); }
      const eixo = e.clone().applyQuaternion(qMao).applyQuaternion(mundoQ(b, Q()).invert());
      this.eixos.push({ b, q0: b.quaternion.clone(), eixo, ang: (CURVA[nome][k] ?? 0.2) });
    });
    this.p0 = [up, fo, mao].map((b) => b.quaternion.clone());
  }
  fechar(quanto, peso = 1) { for (const { b, q0, eixo, ang } of this.eixos) b.quaternion.slerp(_q1.copy(q0).multiply(_q2.setFromAxisAngle(eixo, ang * quanto)), peso); }

  // mão a partir de um referencial de pega (mundo): Y = ao longo do cabo (indicador em cima), Z = para onde os dedos apontam.
  // ponto: onde ficam os nós dos dedos. Devolve { pos, q } do punho
  punho(ponto, y, z, out = { pos: V(), q: Q() }) {
    const x = _a.copy(y).cross(z).normalize(); out.q.setFromRotationMatrix(_m.makeBasis(y, z, x)).multiply(this.base);
    const esc = this.mao.getWorldScale(_s).x; out.pos.copy(ponto).sub(_b.copy(this.junta).multiplyScalar(esc).applyQuaternion(out.q)); return out;
  }
  // leva o punho até alvo com peso w sobre a pose atual (animação). Devolve quanto faltou
  alcancar(alvo, polo, w = 1, dedos = 1) {
    if (w <= 0.001) return -1;
    const antes = [this.up, this.fo, this.mao].map((b) => b.quaternion.clone());
    const falta = doisOssos(this.up, this.fo, this.mao, alvo.pos, polo); orientar(this.mao, alvo.q);
    if (w < 0.999) [this.up, this.fo, this.mao].forEach((b, i) => { b.quaternion.copy(antes[i].slerp(b.quaternion, w)); });
    this.fechar(dedos, w); this.up.updateWorldMatrix(false, true);
    return falta;
  }
}
void _q4;

// pega do bico de abastecimento (referencial do bico: punho em Y, descarga para +Z)
const PEGA = { D: new THREE.Vector3(-0.031, -0.014, 0.006), E: new THREE.Vector3(0.031, -0.014, 0.006) };
const _y = V(), _z = V(), _w = V();
export function pegaDoBico(braco, bico, out) {
  bico.updateWorldMatrix(true, false); const e = bico.matrixWorld;
  _y.set(0, 1, 0).transformDirection(e); _z.set(0, 0, 1).transformDirection(e);
  return braco.punho(_w.copy(PEGA[braco.lado]).applyMatrix4(e), _y, _z, out);
}
