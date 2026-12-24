// Modelos GLB feitos no Blender (pasta blender/). Carregados uma vez antes da
// construção da cena; os construtores pegam as peças pelo nome, de forma síncrona.
// Se um arquivo não carregar, o construtor usa o modelo procedural antigo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import bombaUrl from '../assets/modelos/bomba.glb?url';
import ilhaUrl from '../assets/modelos/ilha.glb?url';
import coberturaUrl from '../assets/modelos/cobertura.glb?url';
import letreirosUrl from '../assets/modelos/letreiros.glb?url';
import escAUrl from '../assets/modelos/escritorio_a.glb?url';
import escBUrl from '../assets/modelos/escritorio_b.glb?url';
import escCUrl from '../assets/modelos/escritorio_c.glb?url';
import escDUrl from '../assets/modelos/escritorio_d.glb?url';
import escEUrl from '../assets/modelos/escritorio_e.glb?url';
import lojaAUrl from '../assets/modelos/loja_a.glb?url';
import escFUrl from '../assets/modelos/escritorio_f.glb?url';
import lojaBUrl from '../assets/modelos/loja_b.glb?url';
import escGUrl from '../assets/modelos/escritorio_g.glb?url';
import autoUrl from '../assets/modelos/autoatendimento.glb?url';
import bocalUrl from '../assets/modelos/bocal.glb?url';
import cabineUrl from '../assets/modelos/cabine.glb?url';
import lojaCUrl from '../assets/modelos/loja_c.glb?url';
import trocaUrl from '../assets/modelos/troca_oleo.glb?url';
import calibUrl from '../assets/modelos/calibrador.glb?url';
import caixaUrl from '../assets/modelos/caixa.glb?url';
import pistaUrl from '../assets/modelos/pista.glb?url';
import lanchUrl from '../assets/modelos/lanchonete.glb?url';
import lojaDUrl from '../assets/modelos/loja_d.glb?url';

const FILES = { bomba: bombaUrl, ilha: ilhaUrl, cobertura: coberturaUrl, letreiros: letreirosUrl, escA: escAUrl, escB: escBUrl, escC: escCUrl, escD: escDUrl, escE: escEUrl, lojaA: lojaAUrl, lojaB: lojaBUrl, escF: escFUrl, escG: escGUrl, auto: autoUrl, cabine: cabineUrl, bocal: bocalUrl, lojaC: lojaCUrl, troca: trocaUrl, calib: calibUrl, caixa: caixaUrl, pista: pistaUrl, lanch: lanchUrl, lojaD: lojaDUrl };
// Modelos prontos (Sketchfab, ver CREDITOS.md): cena inteira com materiais e texturas originais.
// carro_N.glb substitui o carro da posição N; frentista.glb, os frentistas.
const SCENE_FILES = import.meta.glob('../assets/sketchfab/*.glb', { query: '?url', import: 'default', eager: true });
const scenes = new Map();
const clips = new Map();   // animações dos modelos prontos (frentista)
const parts = new Map(); // 'arquivo/peça' → Object3D (geometria em float, transformações aplicadas)

// Geometria quantizada (KHR_mesh_quantization) → float32, com a transformação do nó
// aplicada. Assim a peça pode ser mesclada (mergeStatic) e transformada sem perdas.
function bake(mesh, rootInv) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(mesh.geometry.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') continue;   // uv em metros (madeira, escovado); cor por vértice (comidas)
    const arr = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) arr[i * a.itemSize + c] = a.getComponent(i, c);
    g.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize));
  }
  if (mesh.geometry.index) g.setIndex(Array.from(mesh.geometry.index.array));
  mesh.updateWorldMatrix(true, false);
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return new THREE.Mesh(g, mesh.material);
}

// Modelo empacotado como módulo JavaScript (texto: `export default "<base64 do .glb>"`), usado na versão
// publicada como artefato, onde arquivos binários .glb não podem ser revisados para compartilhamento.
export async function lerArquivo(url) {
  if (!/\.js($|\?)/.test(url)) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); }
  // lido como texto (e não importado): um módulo importado fica na memória para sempre
  let b64;
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    const t = await r.text(); b64 = t.slice(t.indexOf('"') + 1, t.lastIndexOf('"'));
  } catch { b64 = (await import(/* @vite-ignore */ url)).default; }
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64).buffer;
  const bin = atob(b64), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}
const carregarGLB = async (loader, url) => (/\.glb\.js($|\?)/.test(url) ? loader.parseAsync(await lerArquivo(url), '') : loader.loadAsync(url));
const novoLoader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// poucos arquivos por vez: a memória de pico da abertura cai bastante no celular
async function emFila(itens, f, n = 4) { const fila = [...itens]; await Promise.all(Array.from({ length: n }, async () => { while (fila.length) await f(fila.shift()); })); }

const urlDaCena = new Map(Object.entries(SCENE_FILES).map(([p, u]) => [p.split('/').pop().replace('.glb', ''), u]));
const carregando = new Map();
export const cenaPronta = (key) => scenes.has(key);
// carrega um modelo pronto que ficou fora da abertura (carros dos próximos clientes); false = não deu
export function garantirCena(key) {
  if (scenes.has(key)) return Promise.resolve(true);
  if (!urlDaCena.has(key)) return Promise.resolve(false);
  if (!carregando.has(key)) carregando.set(key, carregarGLB(novoLoader(), urlDaCena.get(key))
    .then((g) => { scenes.set(key, g.scene); clips.set(key, g.animations || []); return true; })
    .catch((e) => { console.warn('Modelo pronto não carregou:', key, e); return false; })
    .finally(() => carregando.delete(key)));
  return carregando.get(key);
}

// carros: Set dos números de carro_N usados na abertura (os outros só quando o cliente chegar)
export async function loadAssets({ carros = null, aoProgresso = () => {} } = {}) {
  const loader = novoLoader();
  const cenas = [...urlDaCena.keys()].filter((k) => !carros || !/^carro_\d+$/.test(k) || carros.has(+k.slice(6)));
  const total = cenas.length + Object.keys(FILES).length; let feitos = 0;
  await emFila(cenas, async (k) => { await garantirCena(k); aoProgresso(++feitos / total); });
  await emFila(Object.entries(FILES), async ([file, url]) => {
    try {
      const gltf = await carregarGLB(loader, url);
      gltf.scene.updateMatrixWorld(true);
      for (const node of gltf.scene.children) {
        const root = new THREE.Group(); root.name = node.name;
        const inv = new THREE.Matrix4(); // peças exportadas na origem do modelo
        node.traverse((o) => { if (o.isMesh) root.add(bake(o, inv)); });
        parts.set(`${file}/${node.name}`, root);
      }
    } catch (e) { console.warn('Modelo GLB não carregou:', file, e); }
    aoProgresso(++feitos / total);
  });
}
// cópia de um modelo pronto (geometria e materiais compartilhados entre cópias)
export const sceneAsset = (key) => (scenes.has(key) ? scenes.get(key).clone(true) : null);
// cópia de um modelo com esqueleto (cada cópia tem os próprios ossos) + suas animações
export const skinnedAsset = (key) => (scenes.has(key) ? { scene: cloneSkinned(scenes.get(key)), clips: clips.get(key) } : null);

// Cópia da peça com os materiais trocados: mats(nome do material no Blender) → material Three.
export function assetPart(file, name, mats) {
  const src = parts.get(`${file}/${name}`);
  if (!src) return null;
  const g = new THREE.Group(); g.name = name;
  for (const m of src.children) {
    const mesh = new THREE.Mesh(m.geometry, mats(m.material.name) || m.material);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}
export const hasAsset = (file, name) => parts.has(`${file}/${name}`);
