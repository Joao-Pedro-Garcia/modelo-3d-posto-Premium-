// =============================================================================
// Mesclagem.js — preparo das peças paradas para a mesclagem por material
// (main.js → mergeStatic), sem mudar a imagem:
//
//  • separarMultiMaterial: malha com vários materiais (caixa com uma face de
//    cada material) vira uma malha por grupo, com os mesmos triângulos — assim
//    cada face entra na mesclagem do seu material em vez de ficar sozinha.
//  • texturaNaUV: materiais iguais que só diferem na repetição/rotação da
//    textura (Msized: piso de 3 m e piso de 5 m) viram UM material com textura
//    sem transformação, e a transformação vai para a UV de cada vértice. O
//    shader faria a mesma conta (matriz da textura × UV) no vértice; aqui ela
//    é feita uma vez na carga.
// =============================================================================
import * as THREE from 'three';

// Triângulos [início, início+qtd) de uma geometria, como geometria própria.
export function subGeometria(geo, inicio, qtd) {
  const g = new THREE.BufferGeometry();
  if (geo.index) {
    const fim = Math.min(geo.index.count, inicio + qtd);
    for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, a);
    g.setIndex(new THREE.BufferAttribute(geo.index.array.slice(inicio, fim), 1));
  } else {
    const fim = Math.min(geo.attributes.position.count, inicio + qtd);
    for (const [n, a] of Object.entries(geo.attributes)) {
      const arr = new a.array.constructor((fim - inicio) * a.itemSize);
      for (let i = inicio; i < fim; i++) for (let c = 0; c < a.itemSize; c++) arr[(i - inicio) * a.itemSize + c] = a.getComponent(i, c);
      g.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
  }
  return g;
}

// Troca cada malha multimaterial (não pulada) por uma malha por grupo.
export function separarMultiMaterial(root, pular) {
  const alvos = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !Array.isArray(o.material) || o.morphTargetInfluences) return;
    if (o.children.length || !o.geometry.groups.length || o.geometry.drawRange.count !== Infinity || o.geometry.drawRange.start !== 0 || pular(o)) return;
    alvos.push(o);
  });
  for (const o of alvos) {
    const pai = o.parent, idx = pai.children.indexOf(o);
    const novas = [];
    for (const gr of o.geometry.groups) {
      const mat = o.material[gr.materialIndex];
      if (!mat) continue;   // grupo sem material não é desenhado
      const m = new THREE.Mesh(subGeometria(o.geometry, gr.start, gr.count), mat);
      m.name = o.name; m.matrixAutoUpdate = o.matrixAutoUpdate;
      m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.matrix.copy(o.matrix);
      m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder;
      m.visible = o.visible; m.frustumCulled = o.frustumCulled; m.layers.mask = o.layers.mask;
      m.userData = { ...o.userData };
      novas.push(m);
    }
    pai.children.splice(idx, 1, ...novas);
    for (const m of novas) { m.parent = pai; }
    o.parent = null;
    for (const m of novas) m.updateMatrixWorld(true);
  }
  return alvos.length;
}

const MAPAS = ['map', 'roughnessMap', 'normalMap'];
const OUTROS = ['alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'iridescenceMap', 'iridescenceThicknessMap', 'sheenColorMap', 'sheenRoughnessMap', 'specularColorMap', 'specularIntensityMap', 'thicknessMap', 'transmissionMap', 'anisotropyMap', 'specularMap', 'gradientMap', 'matcap'];
const chaveTex = (t) => t ? [t.source.uuid, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.anisotropy, t.colorSpace, t.flipY, t.generateMipmaps, t.format, t.type, t.premultiplyAlpha, t.unpackAlignment].join(',') : '-';
const chaveMat = (m) => [m.type, m.color?.getHex(), m.roughness, m.metalness, m.side, m.depthWrite, m.depthTest, m.transmission, m.clearcoat, m.clearcoatRoughness, m.sheen, m.envMapIntensity, m.wireframe, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits, m.flatShading, m.vertexColors, m.fog, m.alphaTest, m.normalScale?.x, m.normalScale?.y, m.normalMapType, m.ior, m.specularIntensity, m.toneMapped, m.colorWrite, m.blending, m.dithering, m.forceSinglePass, m.shadowSide, m.lightMapIntensity, m.aoMapIntensity].join('|');
const _unit = new Map();

// Se o material puder ir para a forma "textura sem transformação", devolve
// { mat, uv: Matrix3 } (material único compartilhado e a matriz a aplicar na UV);
// senão null (o material fica como está).
export function texturaNaUV(m) {
  if (!m || !m.isMeshStandardMaterial || m.transparent || m.isShaderMaterial) return null;
  if (Object.keys(m.userData || {}).length || (m.emissive && m.emissive.getHex() !== 0) || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return null;
  if (OUTROS.some((k) => m[k])) return null;
  const ts = MAPAS.map((k) => m[k]).filter(Boolean);
  if (!ts.length || ts.some((t) => t.channel !== 0 || t.matrixAutoUpdate === false || t.isRenderTargetTexture || t.isVideoTexture || t.isCanvasTexture)) return null;
  for (const t of ts) t.updateMatrix();
  const M = ts[0].matrix;
  if (ts.some((t) => !t.matrix.equals(M))) return null;
  const chave = chaveMat(m) + '#' + MAPAS.map((k) => chaveTex(m[k])).join('#');
  let u = _unit.get(chave);
  if (!u) {
    u = m.clone(); u.name = m.name;
    for (const k of MAPAS) if (m[k]) { const t = m[k].clone(); t.offset.set(0, 0); t.repeat.set(1, 1); t.rotation = 0; t.center.set(0, 0); t.updateMatrix(); t.needsUpdate = true; u[k] = t; }
    _unit.set(chave, u);
  }
  return { mat: u, uv: M.clone() };
}

// Aplica a matriz da textura na UV (geometria já copiada, não compartilhada).
export function aplicarUV(geo, M) {
  const uv = geo.attributes.uv; if (!uv) return;
  const e = M.elements, arr = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i), y = uv.getY(i);   // já desnormalizada se a UV for inteira (GLB quantizado)
    arr[i * 2] = e[0] * x + e[3] * y + e[6]; arr[i * 2 + 1] = e[1] * x + e[4] * y + e[7];
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(arr, 2));
}
