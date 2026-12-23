// =============================================================================
// TabelaMateriais.js — centenas de materiais num desenho só.
//
// Cada material do Three.js é um desenho separado, mesmo quando só a cor muda (o
// pátio tinha 777). Aqui os valores de cada material (cor, rugosidade, metal,
// verniz, emissão, relevo e qual textura) vão para uma linha de uma tabela na placa
// de vídeo; cada vértice só guarda o número da linha. Peças de materiais
// diferentes da mesma CLASSE (mesmos recursos de shader) podem então ser unidas.
//
// A imagem não muda: a tabela guarda os números em 32 bits, os valores chegam ao
// pixel sem interpolação (flat) e as contas são as do próprio material padrão.
// Mudou a emissão de um letreiro à noite? A linha é atualizada no mesmo quadro.
// =============================================================================
import * as THREE from 'three';

const COLUNAS = 64, TEXELS = 4;                 // 64 materiais por linha da textura, 4 texels cada
const SLOTS = ['map', 'roughnessMap', 'normalMap'];
const OUTROS = ['alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'envMap', 'lightMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'iridescenceMap', 'iridescenceThicknessMap', 'sheenColorMap', 'sheenRoughnessMap', 'specularColorMap', 'specularIntensityMap', 'thicknessMap', 'transmissionMap', 'anisotropyMap'];
// o que NÃO vai para a tabela tem de ser igual entre os materiais da classe
const FIXOS = ['side', 'shadowSide', 'flatShading', 'fog', 'toneMapped', 'dithering', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'blending', 'colorWrite', 'wireframe', 'sheen', 'sheenRoughness', 'ior', 'specularIntensity', 'reflectivity', 'forceSinglePass', 'premultipliedAlpha'];
const hexDe = (c) => (c ? c.r + ',' + c.g + ',' + c.b : '');
const semCompilacao = (m) => m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile || m.userData.skyOcc;

// ------------------------------------------------------------------- paleta --
// Texturas minúsculas que só guardam cores chapadas (carros): lê os pixels uma vez.
const _px = new WeakMap();
function pixels(img) {
  if (_px.has(img)) return _px.get(img);
  let r = null;
  try {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); r = x.getImageData(0, 0, img.width, img.height).data;
  } catch { /* sem canvas: não funde */ }
  _px.set(img, r); return r;
}
export const linear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
export const ehPaleta = (t) => !!t?.image && t.image.height <= 8 && t.image.width <= 256 && t.repeat.x === 1 && t.repeat.y === 1 && !t.offset.x && !t.offset.y && !t.rotation;
const uvDoCanal = (g, t) => g.attributes[t.channel ? 'uv' + t.channel : 'uv'];
// texel de cada vértice (u,v no centro de um bloco da paleta); -1 se cair na borda entre blocos
function texel(t, u, v) {
  const w = t.image.width, h = t.image.height, x = u * w, y = (t.flipY ? 1 - v : v) * h;
  if (x < 0 || y < 0 || x > w || y > h) return -1;
  return Math.min(h - 1, Math.floor(y)) * w + Math.min(w - 1, Math.floor(x));
}

export class TabelaMateriais {
  constructor() {
    this.linhas = []; this.indice = new Map(); this.classes = new Map(); this.conjuntos = new Map();   // tamanho → { ordem: Map, mapas }
    this.dados = new Float32Array(COLUNAS * TEXELS * 4 * 16); this.altura = 16;
    this.tex = { value: this.criarTextura() }; this.vivas = []; this.vez = 0;
  }
  criarTextura() {
    const t = new THREE.DataTexture(this.dados, COLUNAS * TEXELS, this.altura, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
  }

  // -------------------------------------------------------------- linhas --
  // cor/rug/metal: valores vindos da paleta (multiplicam os do material)
  linha(m, camada = 0, pal = null) {
    const k = m.uuid + '|' + camada + (pal ? '|' + pal.k : '');
    let i = this.indice.get(k);
    if (i !== undefined) return i;
    i = this.linhas.length; this.indice.set(k, i);
    const l = { m, camada, pal, v: new Float32Array(TEXELS * 4).fill(NaN) }; this.linhas.push(l);
    if (i >= COLUNAS * this.altura) {
      this.altura *= 2; const n = new Float32Array(COLUNAS * TEXELS * 4 * this.altura); n.set(this.dados); this.dados = n;
      this.tex.value.dispose(); this.tex.value = this.criarTextura();
    }
    this.atualizarLinha(i);
    if (m.userData.nightGlow != null || m.userData.baseIntensity != null || (m.emissive && m.emissive.getHex())) this.vivas.push(i);
    return i;
  }
  atualizarLinha(i) {
    const { m, camada, pal, v } = this.linhas[i], e = m.emissiveIntensity ?? 1, n = m.normalScale, b = i * TEXELS * 4; let mudou = false, j = 0;
    const p = (x) => { x = Math.fround(x); if (v[j] !== x) { v[j] = x; this.dados[b + j] = x; mudou = true; } j++; };
    p(m.color.r * (pal ? pal.r : 1)); p(m.color.g * (pal ? pal.g : 1)); p(m.color.b * (pal ? pal.b : 1)); p(m.roughness * (pal ? pal.rug : 1));
    p(m.metalness * (pal ? pal.met : 1)); p(m.clearcoat || 0); p(m.clearcoatRoughness || 0); p(camada);
    p(m.emissive.r * e); p(m.emissive.g * e); p(m.emissive.b * e); p(n ? n.x : 1); p(n ? n.y : 1);
    if (mudou) this.tex.value.needsUpdate = true;
    return mudou;
  }
  // a cada quadro: as que brilham sempre; as outras em rodízio
  sincronizar() {
    for (const i of this.vivas) this.atualizarLinha(i);
    const n = this.linhas.length; for (let k = 0; k < 24 && k < n; k++) this.atualizarLinha(this.vez = (this.vez + 1) % n);
  }

  // ------------------------------------------------------------- classes --
  // Devolve como fundir a peça, ou null: { chave, mat, linhas(geo) → Float32Array, uv: Matrix3 | null }
  classe(m, g) {
    if (!m || !(m.isMeshStandardMaterial) || m.transparent || m.opacity < 1 || m.alphaTest > 0 || m.transmission > 0 || m.depthWrite === false || m.depthTest === false || m.visible === false || m.vertexColors || m.clippingPlanes || m.alphaHash) return null;
    if (m.iridescence > 0 || m.anisotropy > 0 || m.dispersion > 0 || m.diffuseRoughness > 0 || m.retroreflectivity > 0 || !semCompilacao(m) || Object.keys(m.defines || {}).some((d) => d !== 'STANDARD' && d !== 'PHYSICAL')) return null;
    if (OUTROS.some((k) => m[k]) || g.attributes.tangent || !g.attributes.normal) return null;
    const base = [m.type, m.clearcoat > 0, hexDe(m.sheen > 0 ? m.sheenColor : null), hexDe(m.specularColor), !!m.userData.noSkyOcc, ...FIXOS.map((k) => m[k])].join('|');
    const tem = [...SLOTS, 'metalnessMap'].filter((k) => m[k]);
    if (!tem.length) return { chave: base, mat: this.material(base, m, null), uv: null, linhas: (geo) => new Float32Array(geo.attributes.position.count).fill(this.linha(m)) };
    // cores chapadas numa paleta: viram valores da tabela
    if (!m.normalMap && tem.every((k) => ehPaleta(m[k]))) {
      const linhas = this.linhasDaPaleta(m, g, tem);
      return linhas ? { chave: base, mat: this.material(base, m, null), uv: null, linhas: () => linhas } : null;
    }
    // conjunto procedural (cor + rugosidade + relevo do mesmo tamanho) → camadas de uma textura em pilha
    if (m.metalnessMap || tem.length !== 3) return null;
    const ts = SLOTS.map((k) => m[k]), w = ts[0].image?.width;
    if (![256, 512, 1024].includes(w) || ts.some((t) => !t.isCanvasTexture && !(t.image?.getContext) || t.image.width !== w || t.image.height !== w || t.channel || t.matrixAutoUpdate === false || t.wrapS !== THREE.RepeatWrapping || t.wrapT !== THREE.RepeatWrapping || t.minFilter !== THREE.LinearMipmapLinearFilter || t.anisotropy !== ts[0].anisotropy)) return null;
    ts.forEach((t) => t.updateMatrix());
    if (ts.some((t) => !t.matrix.equals(ts[0].matrix)) || !g.attributes.uv || m.normalMapType !== THREE.TangentSpaceNormalMap) return null;
    const conj = this.conjunto(w, ts[0].anisotropy), camada = conj.camada(ts), chave = base + '|t' + w + 'a' + ts[0].anisotropy;
    return { chave, mat: this.material(chave, m, conj), uv: ts[0].matrix.clone(), linhas: (geo) => new Float32Array(geo.attributes.position.count).fill(this.linha(m, camada)) };
  }
  linhasDaPaleta(m, g, tem) {
    const n = g.attributes.position.count, out = new Float32Array(n), cor = m.map, mr = m.roughnessMap || m.metalnessMap;
    if (m.roughnessMap && m.metalnessMap && m.roughnessMap.source !== m.metalnessMap.source) return null;
    const pc = cor && pixels(cor.image), pm = mr && pixels(mr.image), uc = cor && uvDoCanal(g, cor), um = mr && uvDoCanal(g, mr);
    if ((cor && (!pc || !uc)) || (mr && (!pm || !um))) return null;
    const idx = g.index, tri = idx ? idx.count : n, tc = new Int32Array(n), tm = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      tc[i] = cor ? texel(cor, uc.getX(i), uc.getY(i)) : 0; tm[i] = mr ? texel(mr, um.getX(i), um.getY(i)) : 0;
      if (tc[i] < 0 || tm[i] < 0 || (cor && pc[tc[i] * 4 + 3] < 255)) return null;
    }
    const igual = (a, b) => (!cor || [0, 1, 2].every((k) => pc[tc[a] * 4 + k] === pc[tc[b] * 4 + k])) && (!mr || [1, 2].every((k) => pm[tm[a] * 4 + k] === pm[tm[b] * 4 + k]));
    for (let i = 0; i < tri; i += 3) { const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2; if (!igual(a, b) || !igual(a, c)) return null; }   // triângulo com degradê: fica como está
    const jaFeita = new Map();
    for (let i = 0; i < n; i++) {
      const c = tc[i] * 4, r = tm[i] * 4, k = (cor ? [pc[c], pc[c + 1], pc[c + 2]].join() : '') + ';' + (m.roughnessMap ? pm[r + 1] : '') + ';' + (m.metalnessMap ? pm[r + 2] : '');
      let l = jaFeita.get(k);
      if (l === undefined) { l = this.linha(m, 0, { k, r: cor ? linear(pc[c]) : 1, g: cor ? linear(pc[c + 1]) : 1, b: cor ? linear(pc[c + 2]) : 1, rug: m.roughnessMap ? pm[r + 1] / 255 : 1, met: m.metalnessMap ? pm[r + 2] / 255 : 1 }); jaFeita.set(k, l); }
      out[i] = l;
    }
    return out;
  }

  // pilha de texturas de um tamanho: as imagens entram no primeiro uso e sobem juntas à placa
  conjunto(w, aniso) {
    const k = w + 'a' + aniso;
    if (this.conjuntos.has(k)) return this.conjuntos.get(k);
    const c = { w, ordem: new Map(), imagens: [], fechado: false, mapas: SLOTS.map((s) => {
      const t = new THREE.DataArrayTexture(null, w, w, 1); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = s === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.flipY = false; t.unpackAlignment = 4; return t;
    }) };
    c.camada = (ts) => { const q = ts.map((t) => t.source.uuid).join(); if (!c.ordem.has(q)) { c.ordem.set(q, c.imagens.length); c.imagens.push(ts.map((t) => [t.image, t.flipY])); c.fechado = false; } return c.ordem.get(q); };
    this.conjuntos.set(k, c); return c;
  }
  // copia as imagens para as pilhas (chamar depois de classificar as peças); devolve quantas texturas subiram
  montarTexturas() {
    let n = 0;
    for (const c of this.conjuntos.values()) {
      if (c.fechado) continue; c.fechado = true;
      const w = c.w, passo = w * 4;
      c.mapas.forEach((t, s) => {
        const d = new Uint8Array(w * w * 4 * c.imagens.length);
        c.imagens.forEach((im, i) => {
          const [cv, vira] = im[s], px = cv.getContext('2d').getImageData(0, 0, w, w).data;
          for (let y = 0; y < w; y++) d.set(px.subarray(y * passo, (y + 1) * passo), i * w * passo + (vira ? w - 1 - y : y) * passo);
          n++;
        });
        t.dispose(); t.image = { data: d, width: w, height: w, depth: c.imagens.length }; t.needsUpdate = true;
        t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };       // já está na placa: libera a memória do aparelho
      });
    }
    return n;
  }

  material(chave, m, conj) {
    if (this.classes.has(chave)) return this.classes.get(chave);
    const u = m.clone(); u.name = 'fundido'; u.userData = m.userData.noSkyOcc ? { noSkyOcc: true } : {};
    for (const k of [...SLOTS, 'metalnessMap']) u[k] = null;
    if (conj) SLOTS.forEach((k, i) => { u[k] = conj.mapas[i]; });
    // valores que a tabela substitui ficam neutros (só decidem quais recursos o programa liga)
    u.color.set(0xffffff); u.emissive.set(0xffffff); u.emissiveIntensity = 1; u.roughness = 1; u.metalness = 1; if (u.clearcoat > 0) u.clearcoat = 1;
    u.onBeforeCompile = (sh) => adaptar(sh, this.tex, !!conj);
    u.customProgramCacheKey = () => 'fundido' + (conj ? 'T' : 'L');
    this.classes.set(chave, u); return u;
  }
}

const C = THREE.ShaderChunk;
const troca = (s, a, b) => { if (!s.includes(a)) throw new Error('Tabela de materiais: trecho não encontrado: ' + a.slice(0, 50)); return s.replace(a, b); };
export function adaptar(sh, tex, comTextura) {
  sh.uniforms.tMat = tex;
  let v = sh.vertexShader, f = sh.fragmentShader;
  v = troca(v, '#include <common>', '#include <common>\nattribute float aMat;\nuniform highp sampler2D tMat;\nflat varying vec4 vM0;\nflat varying vec4 vM1;\nflat varying vec4 vM2;\nflat varying vec4 vM3;');
  v = troca(v, '#include <begin_vertex>', `#include <begin_vertex>
	{ int im = int( aMat + 0.5 ); ivec2 b = ivec2( ( im % ${COLUNAS} ) * ${TEXELS}, im / ${COLUNAS} );
	vM0 = texelFetch( tMat, b, 0 ); vM1 = texelFetch( tMat, b + ivec2( 1, 0 ), 0 ); vM2 = texelFetch( tMat, b + ivec2( 2, 0 ), 0 ); vM3 = texelFetch( tMat, b + ivec2( 3, 0 ), 0 ); }`);
  f = troca(f, '#include <common>', '#include <common>\nflat varying vec4 vM0;\nflat varying vec4 vM1;\nflat varying vec4 vM2;\nflat varying vec4 vM3;');
  f = troca(f, 'vec4( diffuse, opacity )', 'vec4( vM0.rgb, opacity )');
  f = troca(f, 'vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vM2.rgb;');
  let rug = troca(C.roughnessmap_fragment, 'float roughnessFactor = roughness;', 'float roughnessFactor = vM0.a;');
  let nor = troca(C.normal_fragment_maps, '*= normalScale', '*= vec2( vM2.w, vM3.x )'), cor = C.map_fragment;
  f = troca(f, '#include <metalnessmap_fragment>', troca(C.metalnessmap_fragment, 'float metalnessFactor = metalness;', 'float metalnessFactor = vM1.x;'));
  f = troca(f, '#include <lights_physical_fragment>', troca(troca(C.lights_physical_fragment, 'material.clearcoat = clearcoat;', 'material.clearcoat = vM1.y;'), 'material.clearcoatRoughness = clearcoatRoughness;', 'material.clearcoatRoughness = vM1.z;'));
  if (comTextura) {
    cor = troca(cor, 'texture2D( map, vMapUv )', 'texture( map, vec3( vMapUv, vM1.w ) )');
    rug = troca(rug, 'texture2D( roughnessMap, vRoughnessMapUv )', 'texture( roughnessMap, vec3( vRoughnessMapUv, vM1.w ) )');
    nor = nor.split('texture2D( normalMap, vNormalMapUv )').join('texture( normalMap, vec3( vNormalMapUv, vM1.w ) )');
    for (const [inc, nome] of [['map_pars_fragment', 'map'], ['roughnessmap_pars_fragment', 'roughnessMap'], ['normalmap_pars_fragment', 'normalMap']]) f = troca(f, `#include <${inc}>`, troca(C[inc], `uniform sampler2D ${nome};`, `uniform sampler2DArray ${nome};`));
  }
  f = troca(f, '#include <map_fragment>', cor); f = troca(f, '#include <roughnessmap_fragment>', rug); f = troca(f, '#include <normal_fragment_maps>', nor);
  sh.vertexShader = v; sh.fragmentShader = f;
}
