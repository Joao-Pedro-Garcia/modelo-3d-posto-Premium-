// =============================================================================
// InstanciasRigidas.js — cópias iguais de um conjunto rígido que se move inteiro
// (os 16 bicos de cada bomba) desenhadas como instâncias: uma chamada por peça
// (geometria + material) em vez de uma por bico.
//
// Os bicos originais continuam na cena com as malhas invisíveis: clique, mão do
// frentista, mangueira e autoatendimento seguem usando-os. A cada quadro, depois
// das matrizes atualizadas e antes do desenho, a matriz de cada instância copia
// a da peça original (bico na bomba, na mão ou no tanque). Se uma original for
// mostrada, trocada ou sair da cena, tudo volta ao desenho normal.
// =============================================================================
import * as THREE from 'three';
import { substituir, restaurar, foiMexida } from './Mesclagem.js';

const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function naCena(o) {
  for (let q = o; q; q = q.parent) { if (q.visible === false && q !== o) return 0; if (!q.parent) return q.isScene ? 1 : -1; }
  return -1;
}

export class InstanciasRigidas {
  // raizes: conjuntos com a mesma estrutura; pai: onde ficam as instâncias (o elemento)
  constructor(raizes, pai) {
    this.pai = pai; this.grupos = []; this.ativo = true;
    const mapa = new Map();
    for (const r of raizes) r.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences || !o.visible) return;
      const k = [o.geometry.uuid, o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join('|');
      if (!mapa.has(k)) mapa.set(k, []);
      mapa.get(k).push(o);
    });
    for (const pecas of mapa.values()) {
      if (pecas.length < 2) continue;
      const p0 = pecas[0];
      const im = new THREE.InstancedMesh(p0.geometry, p0.material, pecas.length);
      im.name = 'instancias_' + (p0.name || 'peca');
      im.castShadow = p0.castShadow; im.receiveShadow = p0.receiveShadow; im.renderOrder = p0.renderOrder;
      im.frustumCulled = false;            // poucas instâncias pequenas que podem estar em qualquer lugar
      im.userData.noPick = true; im.raycast = () => {};
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      pai.add(im);
      pecas.forEach(substituir);
      this.grupos.push({ im, pecas, mat: pecas.map((o) => o.material), geo: pecas.map((o) => o.geometry) });
    }
  }

  // depois de updateMatrixWorld e antes de desenhar
  atualizar() {
    if (!this.ativo) return;
    this.pai.updateWorldMatrix(true, false);
    _inv.copy(this.pai.matrixWorld).invert();
    for (const g of this.grupos) {
      const arr = g.im.instanceMatrix.array;
      let mudou = false;
      for (let i = 0; i < g.pecas.length; i++) {
        const o = g.pecas[i];
        if (foiMexida(o) || o.material !== g.mat[i] || o.geometry !== g.geo[i]) { this.desfazer(); return; }
        const c = naCena(o);
        if (c < 0) { this.desfazer(); return; }
        if (c === 0) _m.copy(ZERO); else _m.multiplyMatrices(_inv, o.matrixWorld);
        const e = _m.elements, b = i * 16;
        for (let j = 0; j < 16; j++) if (arr[b + j] !== Math.fround(e[j])) { mudou = true; arr[b + j] = e[j]; }
      }
      if (mudou) g.im.instanceMatrix.needsUpdate = true;
    }
  }

  desfazer() {
    if (!this.ativo) return;
    this.ativo = false;
    for (const g of this.grupos) { g.im.removeFromParent(); g.im.dispose(); g.pecas.forEach(restaurar); }
    this.grupos = [];
  }

  chamadasEconomizadas() { return this.grupos.reduce((t, g) => t + g.pecas.length - 1, 0); }
}
