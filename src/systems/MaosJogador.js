// =============================================================================
// MaosJogador.js — as mãos do jogador em 1ª pessoa: a direita fecha no cabo do bico
// e o acompanha até o tanque; a esquerda abre a tampinha. Mesmos braços da cabine
// (Sketchfab, CC BY). Aparecem só quando estão fazendo alguma coisa.
// =============================================================================
import * as THREE from 'three';
import { skinnedAsset } from '../core/Assets.js';
import { Braco, pegaDoBico } from '../core/Braco.js';

const LARGURA = 0.40;
export class MaosJogador {
  constructor(cena, camera) { this.cena = cena; this.camera = camera; this.wD = 0; this.wE = 0; this.bico = null; this.esq = null; }
  // chamar na abertura (materiais preparados junto com o resto)
  montar() {
    if (this.g) return this.g;
    const a = skinnedAsset('bracos'); if (!a) return null;
    const g = this.g = new THREE.Group(); g.name = 'maos_jogador'; this.m = a.scene; g.add(this.m);
    this.m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; } o.userData.noPick = true; o.userData.noMerge = true; });
    const norm = (t) => t.replace(/_\d+$/, '').replace(/[^A-Za-z0-9_]/g, ''), B = (n) => { let r = null; this.m.traverse((o) => { if (!r && o.isBone && norm(o.name) === norm(n)) r = o; }); return r; };
    const lado = (l) => ({ up: B(`Arm_1.${l}`), fo: B(`Arm_2.${l}`), mao: B(`Hand_1.${l}`), dedos: { polegar: [1, 2, 3, 4].map((i) => B(`Finger_1_${i}.${l}`)), ...Object.fromEntries([['indicador', 2], ['medio', 3], ['anelar', 4], ['minimo', 5]].map(([n, k]) => [n, [1, 2, 3].map((i) => B(`Finger_${k}_${i}.${l}`))])) }, lado: l === 'R' ? 'D' : 'E' });
    g.updateMatrixWorld(true); this.D = new Braco(lado('R')); this.E = new Braco(lado('L'));
    // tamanho pela distância entre os ombros; raiz no meio deles
    const r = this.D.up.getWorldPosition(new THREE.Vector3()), l = this.E.up.getWorldPosition(new THREE.Vector3()); this.m.scale.multiplyScalar(LARGURA / r.distanceTo(l)); g.updateMatrixWorld(true);
    this.D.up.getWorldPosition(r); this.E.up.getWorldPosition(l); this.m.position.sub(r.clone().add(l).multiplyScalar(0.5)); g.updateMatrixWorld(true);
    // frente do modelo: do ombro para a mão
    const f = this.D.mao.getWorldPosition(new THREE.Vector3()).sub(this.D.up.getWorldPosition(new THREE.Vector3())).setY(0).normalize(); this.giro0 = Math.atan2(f.x, f.z);
    // manga da camiseta (o modelo termina aberto no ombro)
    const manga = new THREE.MeshPhysicalMaterial({ color: 0x2b3e5c, roughness: 0.85, sheen: 0.4, sheenColor: 0x556677 }), mg = new THREE.CylinderGeometry(0.076, 0.066, 0.25, 24, 1, false); mg.translate(0, 0.08, 0);
    for (const s of [this.D, this.E]) { const x = new THREE.Mesh(mg, manga); x.frustumCulled = false; x.userData.noPick = true; s.up.add(x); }
    g.visible = false; this.cena.add(g); this.pgD = { pos: new THREE.Vector3(), q: new THREE.Quaternion() }; this.pgE = { pos: new THREE.Vector3(), q: new THREE.Quaternion() }; return g;
  }
  segurar(bico) { this.bico = bico; if (bico) this.ultimo = bico; }
  maoEsquerda(fn) { this.esq = fn; }
  update(dt, primeiraPessoa) {
    if (!this.g) return;
    this.wD += Math.max(-dt * 4, Math.min(dt * 5, (this.bico ? 1 : 0) - this.wD)); this.wE += Math.max(-dt * 4, Math.min(dt * 4.5, (this.esq ? 1 : 0) - this.wE));
    const on = primeiraPessoa && (this.wD > 0.01 || this.wE > 0.01); this.g.visible = on; if (!on) return;
    // ombros: abaixo e um pouco atrás dos olhos, girando com o corpo (não com a inclinação da cabeça)
    const c = this.camera, yaw = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ').y, f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), dir = new THREE.Vector3(-f.z, 0, f.x);
    this.g.rotation.set(0, Math.atan2(f.x, f.z) - this.giro0, 0);
    // o corpo se inclina para a frente quando o alvo está longe
    const alvo = this.ultimo && this.bico ? this.ultimo.getWorldPosition(new THREE.Vector3()) : this.esq?.()?.ponto; let lean = 0; if (alvo) { const h = Math.hypot(alvo.x - c.position.x, alvo.z - c.position.z); lean = THREE.MathUtils.clamp(h - 0.45, 0, 0.42); } this.lean = (this.lean || 0) + (lean - (this.lean || 0)) * Math.min(1, dt * 9);
    this.g.position.copy(c.position).addScaledVector(f, -0.1 + this.lean * 0.62); this.g.position.y -= 0.33 + this.lean * 0.82; this.g.scale.setScalar(1 + this.lean * 0.62); this.g.updateMatrixWorld(true);
    const polo = new THREE.Vector3(), descanso = (s) => ({ pos: new THREE.Vector3().copy(this.g.position).addScaledVector(dir, s * 0.3).addScaledVector(f, -0.15).add(new THREE.Vector3(0, -0.55, 0)), q: this.g.getWorldQuaternion(new THREE.Quaternion()) });
    // parte sempre da posição de repouso (braço abaixado, fora da vista)
    for (const [b, s] of [[this.D, 1], [this.E, -1]]) { [b.up, b.fo, b.mao].forEach((o, i) => o.quaternion.copy(b.p0[i])); polo.set(0, -1, 0).addScaledVector(dir, s * 0.8); const d = descanso(s); b.up.updateWorldMatrix(true, true); d.q = b.mao.getWorldQuaternion(d.q); b.alcancar(d, polo, 1, 0.4); }
    const sv = (k) => THREE.MathUtils.smootherstep(k, 0, 1); this.falta = 0;
    if (this.wD > 0.01 && this.ultimo) { pegaDoBico(this.D, this.ultimo, this.pgD); polo.set(0, -1, 0).addScaledVector(dir, 0.55); this.falta = this.D.alcancar(this.pgD, polo, sv(this.wD)); }
    if (this.wE > 0.01) { const a = this.esq?.() || this.ultE; if (a) { this.ultE = a; const z = a.normal.clone().negate().add(new THREE.Vector3(0, 0.4, 0)).normalize(); this.E.punho(a.ponto.clone().addScaledVector(z, -0.075), new THREE.Vector3().crossVectors(z, a.normal).normalize(), z, this.pgE); polo.set(0, -1, 0).addScaledVector(dir, -0.7); this.E.alcancar(this.pgE, polo, sv(this.wE), 0.45); } }
  }
}
