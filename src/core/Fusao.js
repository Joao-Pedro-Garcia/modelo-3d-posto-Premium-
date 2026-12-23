// =============================================================================
// Fusao.js — peças que andam JUNTAS (carroceria, roda, folha de porta, bico) unidas
// por classe de material (TabelaMateriais.js): um carro cai de ~60 desenhos para
// poucos. A malha unida é filha do conjunto e se move com ele.
//
// As originais continuam na cena, invisíveis: clique, física e código do jogo seguem
// usando-as. A cada quadro confere-se se alguma mudou de lugar DENTRO do conjunto,
// foi mostrada, escondida, trocada ou retirada; se mudou, aquele conjunto volta na
// hora às peças originais.
// =============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { aplicarUV, substituir, restaurar, foiMexida } from './Mesclagem.js';

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();

// geometria da peça em float, com matriz aplicada e a linha da tabela em cada vértice
export function geometriaDaPeca(geo, matriz, cl) {
  const g = new THREE.BufferGeometry();
  for (const n of cl.uv ? ['position', 'normal', 'uv'] : ['position', 'normal']) {
    const a = geo.attributes[n], arr = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) arr[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize));
  }
  g.setAttribute('aMat', new THREE.BufferAttribute(cl.linhas(geo), 1));
  if (geo.index) g.setIndex(new THREE.BufferAttribute(new Uint32Array(geo.index.array), 1));
  g.applyMatrix4(matriz);
  if (cl.uv) aplicarUV(g, cl.uv);
  return g;
}

export class Fusao {
  constructor(tabela) { this.tabela = tabela; this.conjuntos = []; this.cache = new Map(); this.stats = { conjuntos: 0, pecas: 0, malhas: 0, desfeitos: [] }; }

  // raiz: elemento do posto. So: nó → fica de fora?
  async fundir(raiz, id, { ceder = async () => {}, soRigidos = true } = {}) {
    raiz.updateMatrixWorld(true);
    const girados = new Set(); raiz.traverse((o) => { if (o.userData.spin?.isObject3D) girados.add(o.userData.spin); });
    const marcado = (o) => o.userData.interact || o.userData.noMerge || o.userData.spin || girados.has(o);
    const grupos = new Map();
    const visitar = (o, conj) => {
      if (o.visible === false || o.userData.fundida || o.isSkinnedMesh || o.isBone) return;
      const c = o === raiz || marcado(o) ? o : conj;
      if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.morphTargetInfluences && o.frustumCulled && o.geometry.attributes.position && o.geometry.drawRange.count === Infinity && !o.userData.isCollider && !o.userData.streetLight && !o.userData.noAO
        && o.onBeforeRender === THREE.Object3D.prototype.onBeforeRender && (!soRigidos || c !== raiz) && c !== o && o.matrixWorld.determinant() > 0) {
        const cl = this.tabela.classe(o.material, o.geometry);
        if (cl) { if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push({ o, cl }); }
      }
      for (const f of o.children) visitar(f, c);
    };
    visitar(raiz, raiz);
    for (const [c, lista] of grupos) {
      const porClasse = new Map();
      for (const p of lista) { const k = [p.cl.chave, p.o.castShadow, p.o.receiveShadow, p.o.renderOrder, p.o.layers.mask & 1].join('|'); if (!porClasse.has(k)) porClasse.set(k, []); porClasse.get(k).push(p); }
      const pecas = [], malhas = [];
      _inv.copy(c.matrixWorld).invert();
      const inv = _inv.clone();
      for (const l of porClasse.values()) {
        if (l.length < 2) continue;
        const rel = l.map(({ o }) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        const ck = l.map(({ o }, i) => o.geometry.uuid + o.material.uuid + rel[i].elements.map((x) => x.toFixed(5)).join()).join(';');
        let g = this.cache.get(ck);
        if (!g) {
          let gs = []; for (let i = 0; i < l.length; i++) { gs.push(geometriaDaPeca(l[i].o.geometry, rel[i], l[i].cl)); await ceder(); }
          if (!(gs.every((x) => x.index) || gs.every((x) => !x.index))) gs = gs.map((x) => (x.index ? x.toNonIndexed() : x));
          g = mergeGeometries(gs, false); if (!g) continue;
          g.computeBoundingBox(); g.computeBoundingSphere(); this.cache.set(ck, g); await ceder();
        }
        const o0 = l[0].o, m = new THREE.Mesh(g, l[0].cl.mat);
        m.name = 'fundida'; m.userData = { fundida: true, noPick: true }; m.raycast = () => {};
        m.castShadow = o0.castShadow; m.receiveShadow = o0.receiveShadow; m.renderOrder = o0.renderOrder;
        malhas.push(m); pecas.push(...l.map((p) => p.o));
      }
      if (!malhas.length) continue;
      // nós entre cada peça e o conjunto: se nenhum mudar, a união continua valendo
      const nos = new Set(); for (const o of pecas) for (let q = o; q && q !== c; q = q.parent) nos.add(q);
      for (const o of pecas) substituir(o);
      for (const m of malhas) { c.add(m); m.updateMatrix(); m.updateMatrixWorld(true); if (!c.matrixWorldAutoUpdate) { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; } }
      const conj = { id, c, malhas, pecas: new Set(pecas), mats: new Map(pecas.map((o) => [o, [o.material, o.geometry]])), nos: [...nos].map((o) => ({ o, peca: !!o.userData.substituida, pai: o.parent, v: o.visible, t: [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()] })) };
      this.conjuntos.push(conj); this.stats.conjuntos++; this.stats.pecas += pecas.length; this.stats.malhas += malhas.length;
    }
  }

  checar() {
    for (let i = this.conjuntos.length - 1; i >= 0; i--) {
      const k = this.conjuntos[i];
      if (!k.c.parent) { this.conjuntos.splice(i, 1); continue; }          // conjunto retirado da cena (carro foi embora)
      let motivo = '';
      for (const n of k.nos) {
        const { o, t } = n, p = o.position, q = o.quaternion, s = o.scale;
        if (o.visible !== n.v || (n.peca && foiMexida(o))) motivo = 'visível'; else if (o.parent !== n.pai) motivo = 'pai';
        else if (p.x !== t[0] || p.y !== t[1] || p.z !== t[2] || q.x !== t[3] || q.y !== t[4] || q.z !== t[5] || q.w !== t[6] || s.x !== t[7] || s.y !== t[8] || s.z !== t[9]) motivo = 'moveu';
        if (motivo) { motivo += ' ' + (o.name || o.type); break; }
      }
      if (!motivo) for (const [o, [m, g]] of k.mats) if (o.material !== m || o.geometry !== g) { motivo = 'material/forma'; break; }
      if (motivo) this.desfazer(k, motivo);
    }
  }
  desfazer(k, motivo = '') {
    const i = this.conjuntos.indexOf(k); if (i >= 0) this.conjuntos.splice(i, 1);
    for (const m of k.malhas) m.removeFromParent();
    for (const o of k.pecas) restaurar(o);
    if (this.stats.desfeitos.length < 60) this.stats.desfeitos.push(k.id + ': ' + motivo);
  }
  desfazerElemento(id) { for (const k of [...this.conjuntos]) if (k.id === id) this.desfazer(k, 'refeito'); }
}
