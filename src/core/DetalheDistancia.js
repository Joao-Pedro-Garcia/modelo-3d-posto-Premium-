// =============================================================================
// DetalheDistancia.js — só no celular: menos triângulos no que está longe.
//
// O pátio desenhava 2,9 milhões de triângulos por quadro; só as garrafas das
// geladeiras, vistas de fora através do vidro, eram 463 mil. A maioria deles é menor
// que um ponto da tela. Para cada malha densa são preparadas versões reduzidas com o
// erro máximo conhecido em milímetros (meshoptimizer, MIT). A cada quadro usa-se a
// mais leve cujo erro, na distância em que a peça está, não chega a UM ponto da tela.
// De perto é sempre o modelo completo. As versões usam os mesmos vértices.
// =============================================================================
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

export const ERROS = [0.0015, 0.006, 0.02, 0.06];   // metros
const MIN_TRI = 400;

// vértices repetidos (malha sem índice) → índice para o primeiro igual
export function indiceSoldado(g) {
  const nomes = Object.keys(g.attributes), n = g.attributes.position.count, at = nomes.map((k) => g.attributes[k]), tot = at.reduce((s, a) => s + a.itemSize, 0);
  const v = new Float32Array(n * tot); let o = 0;
  for (const a of at) { for (let i = 0; i < n; i++) for (let c = 0; c < a.itemSize; c++) v[i * tot + o + c] = a.getComponent(i, c); o += a.itemSize; }
  const u = new Uint32Array(v.buffer); let tam = 1; while (tam < n * 2) tam <<= 1;
  const tab = new Int32Array(tam).fill(-1), out = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let h = 2166136261; for (let c = 0; c < tot; c++) h = Math.imul(h ^ u[i * tot + c], 16777619); h ^= h >>> 15;
    for (let k = h & (tam - 1); ; k = (k + 1) & (tam - 1)) {
      const j = tab[k]; if (j < 0) { tab[k] = i; out[i] = i; break; }
      let ig = true; for (let c = 0; c < tot; c++) if (u[i * tot + c] !== u[j * tot + c]) { ig = false; break; }
      if (ig) { out[i] = j; break; }
    }
  }
  return out;
}

// [{ erro (unidades da geometria), geo }] do completo ao mais leve; null se não compensa
export function reduzir(g, escala) {
  const pos = g.attributes.position, idx0 = g.index ? new Uint32Array(g.index.array) : indiceSoldado(g), n0 = idx0.length - (idx0.length % 3);
  if (!pos || g.drawRange.count !== Infinity || g.groups.length > 1 || g.morphAttributes.position) return null;
  const p = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { p[i * 3] = pos.getX(i); p[i * 3 + 1] = pos.getY(i); p[i * 3 + 2] = pos.getZ(i); }
  const niveis = [{ erro: 0, geo: g }]; let idx = idx0.subarray(0, n0), soma = 0;
  for (const e of ERROS) {
    const [novo, erro] = MeshoptSimplifier.simplify(idx, p, 3, 0, e / escala, ['ErrorAbsolute', 'Prune']);
    if (novo.length < 3 || novo.length > idx.length * 0.75) continue;
    soma += Math.max(erro, 1e-9); idx = novo;                          // cada nível parte do anterior: os erros se somam
    const q = new THREE.BufferGeometry(); q.name = g.name; q.attributes = g.attributes; q.morphAttributes = g.morphAttributes;
    q.setIndex(new THREE.BufferAttribute(pos.count > 65535 ? novo : new Uint16Array(novo), 1));
    q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; q.userData = { base: g };
    niveis.push({ erro: soma, geo: q });
  }
  return niveis.length > 1 ? niveis : null;
}

const _c = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Sphere(), _m = new THREE.Matrix4();
export class DetalheDistancia {
  // fontesDe(malha): peças originais de um lote (o detalhe vale pela mais próxima, não pela caixa do lote inteiro)
  constructor({ toleranciaPx = 0.8, minimo = 0, fontesDe = null } = {}) { this.tol = toleranciaPx; this.minimo = minimo; this.fontesDe = fontesDe; this.vez = 0; this.feitos = new Map(); this.itens = []; this.stats = { malhas: 0, geos: 0, ms: 0 }; }

  async preparar(raiz, ceder = async () => {}) {
    if (!MeshoptSimplifier.supported) return; await MeshoptSimplifier.ready; raiz.updateMatrixWorld(true);
    const lista = []; const visitar = (o) => { if (o.visible === false) return; if (o.isMesh && !Array.isArray(o.material) && !o.userData.detalhe && !o.morphTargetInfluences) lista.push(o); o.children.forEach(visitar); }; visitar(raiz);
    for (const o of lista) {
      const g = o.geometry, tri = (g.index || g.attributes.position)?.count / 3; if (!(tri >= (o.isInstancedMesh ? 60 : MIN_TRI)) || g.isInstancedBufferGeometry) continue;
      let esc = o.matrixWorld.getMaxScaleOnAxis();
      if (o.isInstancedMesh) { let k = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _m); k = Math.max(k, _m.getMaxScaleOnAxis()); } esc *= k || 1; }
      if (o.isSkinnedMesh) { o.computeBoundingSphere(); esc = o.boundingSphere.radius && g.boundingSphere?.radius ? esc * Math.max(1, o.boundingSphere.radius / g.boundingSphere.radius) : esc; }
      const ch = g.uuid + '|' + esc.toPrecision(2);
      if (!this.feitos.has(ch)) { if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingSphere) g.computeBoundingSphere(); const t = performance.now(); this.feitos.set(ch, reduzir(g, esc)); this.stats.ms += performance.now() - t; this.stats.geos++; await ceder(); }
      const niveis = this.feitos.get(ch); if (!niveis) continue;
      if (o.isInstancedMesh) o.computeBoundingSphere();
      // pessoa: a sombra usa a versão mais leve (corpo inteiro numa mancha no chão), num corpo só para ela
      if (o.isSkinnedMesh && o.castShadow) { const s = new THREE.SkinnedMesh(niveis.at(-1).geo, o.material); s.bind(o.skeleton, o.bindMatrix); s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale); s.frustumCulled = false; s.castShadow = true; s.layers.mask = 1 << 29; s.userData = { detalhe: true, noPick: true, noMerge: true }; s.raycast = () => {}; o.castShadow = false; o.parent.add(s); }
      o.userData.detalhe = true; const parado = !o.matrixWorldAutoUpdate || o.parent?.name === 'lotes_estaticos';
      // clique, volante e física acertam sempre o modelo completo, esteja ele perto ou longe
      if (!Object.hasOwn(o, 'raycast')) { const raio = o.raycast; o.raycast = function (rc, h) { const g2 = this.geometry; this.geometry = g2.userData.base || g2; try { raio.call(this, rc, h); } finally { this.geometry = g2; } }; }
      const fs = parado ? this.fontesDe?.(o) : null, caixas = fs?.length > 1 && fs.length < 400 ? fs.map((f) => { if (!f.geometry.boundingBox) f.geometry.computeBoundingBox(); return f.geometry.boundingBox.clone().applyMatrix4(f.matrixWorld); }) : null;
      this.itens.push({ o, niveis, esc, caixas, d: 0, atual: 0, folga: o.isSkinnedMesh ? 0.4 : o.isInstancedMesh && o.matrixWorldAutoUpdate ? 2 : 0, caixa: parado && !o.isInstancedMesh && !o.isSkinnedMesh ? g.boundingBox.clone().applyMatrix4(o.matrixWorld) : null });
    }
    this.stats.malhas = this.itens.length;
  }

  // antes de desenhar: altura = pontos da tela na vertical
  atualizar(camera, altura) {
    const k = altura / (2 * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2)) / this.tol; camera.getWorldPosition(_c);
    const vez = this.vez = (this.vez + 1) % 5;
    for (let i = this.itens.length - 1; i >= 0; i--) {
      const it = this.itens[i], { o, niveis } = it;
      if (!o.parent) { this.itens.splice(i, 1); continue; }
      if (o.geometry !== niveis[it.atual].geo) { this.itens.splice(i, 1); delete o.userData.detalhe; continue; }   // o jogo trocou a forma: vale a dele
      let d;
      if (it.caixas) {
        if (i % 5 !== vez && it.ja) d = it.d;                        // peças de um lote: em rodízio, uma volta a cada 5 quadros
        else { d = it.caixa.distanceToPoint(_c); if (d < 4) { let m = Infinity; for (const b of it.caixas) { const x = b.distanceToPoint(_c); if (x < m) { m = x; if (m <= 0) break; } } d = m; } it.d = d; it.ja = true; }
      } else if (it.caixa) d = it.caixa.distanceToPoint(_c);
      else { _e.copy((o.isInstancedMesh || o.isSkinnedMesh) && o.boundingSphere ? o.boundingSphere : niveis[0].geo.boundingSphere).applyMatrix4(o.matrixWorld); d = _e.center.distanceTo(_c) - _e.radius - it.folga; }
      let n = 0; for (let j = niveis.length - 1; j > 0; j--) { const e = niveis[j].erro * it.esc * k * (j > it.atual ? 1.1 : 1); if (d > e) { n = j; break; } } if (n < this.minimo && niveis[1].erro * it.esc < (o.isSkinnedMesh ? 0.008 : 0.0035)) n = Math.min(this.minimo, niveis.length - 1);   // 10% de folga para não ficar trocando
      if (n !== it.atual) { it.atual = n; o.geometry = niveis[n].geo; }
    }
  }
}
