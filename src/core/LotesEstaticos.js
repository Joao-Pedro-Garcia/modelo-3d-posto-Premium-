// =============================================================================
// LotesEstaticos.js — junta peças PARADAS de elementos diferentes que usam o
// mesmo material, por região do terreno (células de N m), numa malha só.
//
// A mesclagem do main.js já junta as peças de UM elemento; mas cadeiras, mesas,
// paredes, gôndolas... de elementos diferentes continuavam em chamadas de
// desenho separadas (centenas por quadro com o mesmo material). Aqui elas viram
// uma chamada por material e por célula.
//
// Sem mudar a imagem: só entram peças opacas, paradas (matriz congelada),
// sem interação, e as originais continuam na cena (invisíveis): raios de clique
// e de piso seguem batendo nelas como antes. Se alguma original mudar (alguém a
// mostrou, escondeu um pai, moveu ou tirou da cena), o lote dela é desfeito na
// hora e as originais voltam a ser desenhadas.
// =============================================================================
import * as THREE from 'three';
import { geometriaDaPeca } from './Fusao.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { texturaNaUV, aplicarUV, subGeometria } from './Mesclagem.js';

const ATRIB = ['position', 'normal', 'uv', 'uv1', 'uv2', 'uv3', 'color', 'tangent'];
const _m = new THREE.Matrix4(), _c = new THREE.Vector3(), _b = new THREE.Box3();

function visivelAteRaiz(o) {
  for (let q = o; q; q = q.parent) { if (q.visible === false) return false; if (!q.parent && !q.isScene) return false; }
  return true;
}

// geometria em float (desquantiza GLB), com a matriz aplicada; mesmo conjunto de atributos
function paraFloat(geo, nomes, matriz) {
  const g = new THREE.BufferGeometry();
  for (const n of nomes) {
    const a = geo.attributes[n], arr = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) arr[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize));
  }
  if (geo.index) g.setIndex(new THREE.BufferAttribute(new Uint32Array(geo.index.array), 1));
  g.applyMatrix4(matriz);
  return g;
}

export class LotesEstaticos {
  constructor(cena, { celula = 8, regiao = null, tabela = null } = {}) {
    this.tabela = tabela;   // TabelaMateriais: materiais diferentes da mesma classe no mesmo lote
    this.cena = cena; this.celula = celula; this.regiao = regiao;   // regiao(caixa) → ala da oclusão (lote não mistura alas)
    this.grupo = new THREE.Group(); this.grupo.name = 'lotes_estaticos';
    this.grupo.matrixAutoUpdate = false;
    this.lotes = [];           // { mesh, fontes: [{ o, m: Float64Array, id }] }
    this._regsDe = new Map();  // original → lotes em que ela está
    this.stats = { lotes: 0, fontes: 0, desfeitos: 0 };
  }

  // pode entrar num lote? (o chamador já filtrou tipo do elemento e interação)
  // Malha multimaterial entra se todos os materiais dos grupos puderem.
  candidata(o) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.morphTargetInfluences) return false;
    const g = o.geometry;
    if (!g?.attributes?.position || Object.keys(g.morphAttributes || {}).length || g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return false;
    const mats = Array.isArray(o.material) ? g.groups.map((gr) => o.material[gr.materialIndex]).filter(Boolean) : [o.material];
    if (Array.isArray(o.material) && (!g.groups.length || o.children.length)) return false;
    for (const m of mats) if (!m || m.transparent || m.transmission > 0 || m.depthWrite === false || m.depthTest === false) return false;
    if (!o.frustumCulled || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender || o.onAfterRender !== THREE.Object3D.prototype.onAfterRender) return false;
    if (o.matrixWorld.determinant() <= 0) return false;
    return visivelAteRaiz(o);
  }

  // fontes: [{ o, id }] já candidatas. Monta os lotes e esconde as originais.
  montar(fontes) {
    const grupos = new Map(), multi = new Set();
    for (const f of fontes) {
      const o = f.o, g = o.geometry;
      const pedacos = Array.isArray(o.material)
        ? g.groups.filter((gr) => o.material[gr.materialIndex]).map((gr) => ({ mat: o.material[gr.materialIndex], geo: subGeometria(g, gr.start, gr.count) }))
        : [{ mat: o.material, geo: g }];
      if (Array.isArray(o.material)) multi.add(o);
      for (const pd of pedacos) {
        if (pd.mat.visible === false) continue;   // face com material invisível não é desenhada
        if (!pd.geo.boundingBox) pd.geo.computeBoundingBox();
        _b.copy(pd.geo.boundingBox).applyMatrix4(o.matrixWorld).getCenter(_c);
        const cx = Math.floor(_c.x / this.celula), cz = Math.floor(_c.z / this.celula);
        const nomes = ATRIB.filter((n) => pd.geo.attributes[n]);
        // mesmo material com outra repetição de textura (paredes, pisos, forros) → um material, repetição na UV
        const tu = pd.geo.attributes.uv ? texturaNaUV(pd.mat) : null;
        const cl = this.tabela?.classe(pd.mat, pd.geo) || null;
        const peca = { o, id: f.id, geo: pd.geo, mat: cl ? cl.mat : tu ? tu.mat : pd.mat, matOrig: pd.mat, uv: tu ? tu.uv : null, cl };
        const rg = this.regiao ? this.regiao(_b.copy(pd.geo.boundingBox).applyMatrix4(o.matrixWorld)) : 0;
        const k = [rg, peca.mat.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask, !!o.userData.noAO, cl ? 'tabela' : nomes.join(','), cx, cz].join('|');
        if (!grupos.has(k)) grupos.set(k, { cx, cz, nomes, lista: [] });
        grupos.get(k).lista.push(peca);
      }
    }
    for (const { cx, cz, nomes, lista } of grupos.values()) {
      // peça sozinha: fica na original — a não ser que venha de malha multimaterial (que será escondida)
      if (lista.length < 2 && !multi.has(lista[0].o)) continue;
      const sozinha = lista.length < 2;
      const origem = new THREE.Vector3((cx + 0.5) * this.celula, 0, (cz + 0.5) * this.celula);
      const inv = new THREE.Matrix4().makeTranslation(-origem.x, 0, -origem.z);
      let geos = lista.map(({ o, geo, uv, cl }) => { if (cl && !sozinha) return geometriaDaPeca(geo, _m.multiplyMatrices(inv, o.matrixWorld), cl); const x = paraFloat(geo, nomes, _m.multiplyMatrices(inv, o.matrixWorld)); if (uv && !sozinha) aplicarUV(x, uv); return x; });
      if (!(geos.every((x) => x.index) || geos.every((x) => !x.index))) geos = geos.map((x) => (x.index ? x.toNonIndexed() : x));
      const uniao = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      geos.forEach((x) => x !== uniao && x.dispose());
      if (!uniao) continue;
      uniao.computeBoundingBox(); uniao.computeBoundingSphere();
      const o0 = lista[0].o;
      const mesh = new THREE.Mesh(uniao, sozinha ? lista[0].matOrig : lista[0].mat);
      mesh.name = 'lote'; mesh.position.copy(origem); mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
      mesh.castShadow = o0.castShadow; mesh.receiveShadow = o0.receiveShadow; mesh.renderOrder = o0.renderOrder; mesh.layers.mask = o0.layers.mask;
      if (o0.userData.noAO) mesh.userData.noAO = true;
      mesh.userData.noPick = true;
      mesh.raycast = () => {};   // cliques e piso continuam nas originais
      this.grupo.add(mesh);
      const fontesReg = [...new Set(lista.map((x) => x.o))].map((o) => ({ o, id: lista.find((x) => x.o === o).id, mat: o.material, geo: o.geometry, ver: o.geometry.attributes.position.version, m: Float64Array.from(o.matrixWorld.elements) }));
      const reg = { mesh, fontes: fontesReg, vivo: fontesReg.some((f) => f.o.matrixAutoUpdate || f.o.matrixWorldAutoUpdate) };
      for (const { o } of fontesReg) { o.visible = false; (this._regsDe.get(o) || this._regsDe.set(o, []).get(o)).push(reg); }
      this.lotes.push(reg);
      this.stats.lotes++; this.stats.fontes += lista.length;
    }
    if (!this.grupo.parent) this.cena.add(this.grupo);
    this.grupo.updateMatrixWorld(true);
    return this.stats;
  }

  // desfaz o lote e todos os que dividem uma original com ele (malha multimaterial em vários lotes)
  desfazer(reg) {
    const fila = [reg], feitos = new Set();
    while (fila.length) {
      const r = fila.pop(); if (feitos.has(r)) continue; feitos.add(r);
      for (const { o } of r.fontes) for (const r2 of this._regsDe.get(o) || []) fila.push(r2);
    }
    for (const r of feitos) {
      const i = this.lotes.indexOf(r); if (i < 0) continue;
      this.lotes.splice(i, 1);
      this.grupo.remove(r.mesh); r.mesh.geometry.dispose();
      for (const { o } of r.fontes) { if (o.visible === false) o.visible = true; this._regsDe.delete(o); }
      this.stats.desfeitos++;
      if ((this.stats.porque ||= []).length < 40) this.stats.porque.push([...new Set(r.fontes.map((f) => f.id))].join(','));
    }
  }

  desfazerElemento(id) {
    for (const reg of [...this.lotes]) if (reg.fontes.some((f) => f.id === id)) this.desfazer(reg);
  }

  desfazerTudo() { for (const reg of [...this.lotes]) this.desfazer(reg); }

  // a cada quadro: alguma original mudou? (mostrada, pai escondido, removida, movida)
  // (as peças de elementos congelados são conferidas em rodízio: só o editor mexe nelas)
  checar() {
    const vez = this._vez = ((this._vez || 0) + 1) % 8;
    for (let i = this.lotes.length - 1; i >= 0; i--) {
      const reg = this.lotes[i];
      if (!reg || (!reg.vivo && i % 8 !== vez)) continue;   // já desfeito em cascata, ou fora da vez
      let mudou = false;
      for (const { o, m, mat, geo, ver } of reg.fontes) {
        if (o.visible !== false || o.material !== mat || o.geometry !== geo || geo.attributes.position.version !== ver) { mudou = true; break; }
        let ok = true;
        for (let q = o.parent; q; q = q.parent) { if (q.visible === false) { ok = false; break; } if (!q.parent && !q.isScene) { ok = false; break; } }
        if (!o.parent || !ok) { mudou = true; break; }
        const e = o.matrixWorld.elements;
        for (let j = 0; j < 16; j++) if (e[j] !== m[j]) { mudou = true; break; }
        if (mudou) break;
      }
      if (mudou) { this._motivo = reg.fontes.find(({ o, m, mat, geo, ver }) => o.visible !== false || o.material !== mat || o.geometry !== geo || geo.attributes.position.version !== ver || !o.parent || o.matrixWorld.elements.some((x, j) => x !== m[j])); this.desfazer(reg); }
    }
  }
}
