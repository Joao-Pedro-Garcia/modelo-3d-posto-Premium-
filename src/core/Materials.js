// =============================================================================
// Materials.js — biblioteca central de materiais PBR, referenciados por NOME
// no arquivo de configuração. Alterar um material aqui altera todos os objetos
// que o utilizam; o painel de inspeção também pode trocar o material por nome.
// =============================================================================
import * as THREE from 'three';
import * as T from './Textures.js';

const lib = new Map();
const descr = new Map();

function std(name, params, desc) {
  const m = new THREE.MeshStandardMaterial(params);
  m.name = name;
  lib.set(name, m);
  descr.set(name, desc || name);
  return m;
}
function phys(name, params, desc) {
  const m = new THREE.MeshPhysicalMaterial(params);
  m.name = name;
  lib.set(name, m);
  descr.set(name, desc || name);
  return m;
}

// Gera a biblioteca inteira de uma vez, ou aos poucos: `ceder` (assíncrono) é chamado entre um material
// e outro para a página não travar enquanto as texturas são desenhadas.
export function initMaterials() { if (!lib.size) for (const _ of gerarMateriais()) { /* tudo de uma vez */ } }
export async function initMaterialsAosPoucos(ceder) { if (!lib.size) for (const _ of gerarMateriais()) await ceder(); }
function* gerarMateriais() {
  const conc = T.concreteSlab(); yield;
  std('concreto_patio', { ...T.withRepeat(conc, 1, 1), color: 0xffffff, roughness: 1, normalScale: new THREE.Vector2(0.6, 0.6) }, 'Concreto polido do pátio (placas 4×4 m)'); yield;
  std('asfalto', { ...T.withRepeat(T.asphalt(), 1, 1), roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8) }, 'Asfalto (CBUQ)'); yield;
  std('calcada', { ...T.withRepeat(T.sidewalk(), 1, 1), roughness: 1 }, 'Calçada de concreto'); yield;
  std('meio_fio', { ...T.withRepeat(T.curbStone(), 1, 1), roughness: 1 }, 'Meio-fio de concreto pré-moldado (peças de 1 m)'); yield;
  std('grama', { ...T.withRepeat(T.grass(), 1, 1), roughness: 1 }, 'Grama'); yield;
  std('pastilha_branca', { ...T.withRepeat(T.mosaicWhite(), 1, 1), roughness: 1, envMapIntensity: 0.8 }, 'Pastilha cerâmica branca 10×10'); yield;
  std('grama_terra', { ...T.withRepeat(T.grassSoil(), 1, 1), roughness: 1 }, 'Canteiro: grama com terra vermelha'); yield;
  std('terra', { color: 0x6b5641, roughness: 1 }, 'Terra');
  std('gabiao', { ...T.withRepeat(T.gabion(), 1, 1), roughness: 1 }, 'Muro de gabião'); yield;

  std('porcelanato_bege', { ...T.withRepeat(T.porcelainFloor(), 1, 1), roughness: 1, envMapIntensity: 0.6 }, 'Porcelanato bege 60×60 polido'); yield;
  phys('porcelanato_claro', { ...T.withRepeat(T.porcelainFloor('porc2', '#ece6db'), 1, 1), roughness: 1, envMapIntensity: 0.6 , clearcoat: 0.55, clearcoatRoughness: 0.06 }, 'Porcelanato claro 60×60 — polido (reflete as luminárias, vídeo 08)'); yield;
  std('porcelanato_parede_wc', { ...T.withRepeat(T.wallTileBeige(), 1, 1), roughness: 1, envMapIntensity: 0.6 }, 'Porcelanato de parede bege 120×60 (sanitários, foto 13)'); yield;
  std('ceramica_branca', { ...T.withRepeat(T.wallTileWhite(), 1, 1), roughness: 1, envMapIntensity: 0.7 }, 'Revestimento cerâmico branco 30×60'); yield;
  std('pintura_branca', { ...T.withRepeat(T.paintedWall('br', '#eceae4'), 1, 1), roughness: 1, envMapIntensity: 0.3 }, 'Pintura acrílica branco gelo'); yield;
  std('pintura_cinza_claro', { ...T.withRepeat(T.paintedWall('cz', '#dcdcd8'), 1, 1), roughness: 1, envMapIntensity: 0.3 }, 'Pintura acrílica cinza claro'); yield;
  std('pintura_bege', { ...T.withRepeat(T.paintedWall('bg', '#d9cbb7'), 1, 1), roughness: 1, envMapIntensity: 0.3 }, 'Pintura acrílica bege (Administração)'); yield;
  // leve emissão = luz rebatida pelo piso (o motor em tempo real não calcula a
  // iluminação indireta; sem isso o forro dos ambientes fica cinza-escuro)
  std('gesso_forro', { color: 0xf3f2ee, roughness: 0.95, envMapIntensity: 0.35, emissive: 0xfff8ee, emissiveIntensity: 0.3 }, 'Forro de gesso');
  std('porcelanato_textura', { ...T.withRepeat(T.textileTile(), 1, 1), roughness: 1, envMapIntensity: 0.5 }, 'Porcelanato bege texturizado (divisórias WC)'); yield;

  std('madeira_carvalho', { ...T.withRepeat(T.wood('oak3', '#b88d5e', '#9c7047', { scale: 0.5, warpAmt: 0.6 }), 1, 1), roughness: 1, envMapIntensity: 0.5 }, 'MDF carvalho claro'); yield;
  std('madeira_tabaco', { ...T.withRepeat(T.wood('tab3', '#5b3d2a', '#40291c', { gloss: 0.35, scale: 0.6, warpAmt: 0.5 }), 1, 1), roughness: 1, envMapIntensity: 0.6 }, 'MDF tabaco (marrom escuro)'); yield;
  std('madeira_mel', { ...T.withRepeat(T.wood('mogno3', '#94462a', '#6e2c15', { gloss: 0.3, scale: 0.5, vertical: true, warpAmt: 0.5 }), 1, 1), roughness: 1, envMapIntensity: 0.8 }, 'Madeira maciça envernizada marrom-avermelhada (portas — vídeos 02/06/07)'); yield;
  std('madeira_nogueira', { ...T.withRepeat(T.wood('nog3', '#7b6450', '#5b4636', { gloss: 0.3, scale: 0.6, warpAmt: 0.5 }), 1, 1), roughness: 1, envMapIntensity: 0.6 }, 'Madeira nogueira acinzentada (retorno da mesa em L, vídeo 03)'); yield;
  phys('madeira_cafe', { ...T.withRepeat(T.wood('cafe3', '#4a3022', '#33201a', { gloss: 0.2, scale: 0.6, warpAmt: 0.5 }), 1, 1), roughness: 1, envMapIntensity: 0.55 , clearcoat: 0.4, clearcoatRoughness: 0.22 }, 'MDF café brilhante (mesa diretoria) — verniz acetinado-brilhante (vídeo 08)'); yield;
  std('madeira_balcao', { ...T.withRepeat(T.wood('balc', '#a77b52', '#7d5534'), 1, 1), roughness: 1, envMapIntensity: 0.5 }, 'Madeira do balcão da loja'); yield;
  std('mdf_preto', { color: 0x161616, roughness: 0.45, envMapIntensity: 0.5 }, 'MDF preto');
  phys('mdf_preto_madeirado', { ...T.withRepeat(T.wood('pret4', '#282624', '#1c1b19', { gloss: 0.35, scale: 0.7, warpAmt: 0.35 }), 1, 1), roughness: 1, envMapIntensity: 0.5 , clearcoat: 0.25, clearcoatRoughness: 0.35 }, 'MDF preto madeirado (armário) — acetinado'); yield;
  std('granito_preto', { ...T.withRepeat(T.graniteBlack(), 1, 1), roughness: 1, envMapIntensity: 1.0 }, 'Granito preto polido'); yield;

  const brushed = T.brushedMetal(); yield;
  std('aluminio', { ...T.withRepeat(brushed, 1, 1), color: 0xd7d9dc, metalness: 1, roughness: 1 }, 'Alumínio escovado'); yield;
  std('inox', { ...T.withRepeat(brushed, 1, 1), color: 0xeceef0, metalness: 1, roughness: 0.55, envMapIntensity: 1.2 }, 'Aço inox escovado'); yield;
  std('cromado', { color: 0xf4f5f6, metalness: 1, roughness: 0.1, envMapIntensity: 1.3 }, 'Cromado');
  std('metal_preto', { color: 0x202224, metalness: 0.6, roughness: 0.45 }, 'Metalon pintado preto');
  phys('metal_branco', { color: 0xf2f2ef, metalness: 0.15, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.22 }, 'Chapa pintada branca (pintura eletrostática com verniz)');
  std('latao', { color: 0xc9a453, metalness: 1, roughness: 0.32 }, 'Latão usinado (conectores)');
  std('metal_cinza', { color: 0x8c9096, metalness: 0.5, roughness: 0.5 }, 'Chapa galvanizada');
  phys('acm_branco', { color: 0xf6f6f3, metalness: 0.08, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.18 }, 'ACM branco (painel laqueado)');
  std('acm_amarelo', { color: 0xfbce07, metalness: 0.05, roughness: 0.38 }, 'ACM amarelo Shell (Pantone 116C)');
  std('acm_vermelho', { color: 0xdd1d21, metalness: 0.05, roughness: 0.38 }, 'ACM vermelho Shell (Pantone 485C)');
  std('pintura_amarela', { color: 0xf6c400, roughness: 0.6 }, 'Pintura amarela de demarcação');
  std('pintura_vermelha', { color: 0xc81a1e, roughness: 0.5 }, 'Pintura vermelha');
  std('borracha', { color: 0x151515, roughness: 0.9 }, 'Borracha');
  phys('plastico_preto', { color: 0x1a1a1a, roughness: 0.5, sheen: 0.25, sheenRoughness: 0.6, sheenColor: 0x404040 }, 'Plástico preto texturizado (acetinado)');
  std('plastico_branco', { color: 0xeeeeea, roughness: 0.35 }, 'Plástico branco');
  std('plastico_bege', { color: 0xe8dcc0, roughness: 0.4 }, 'Plástico bege (dispensers)');
  std('couro_preto', { color: 0x141416, roughness: 0.55, envMapIntensity: 0.6 }, 'Couro sintético preto');
  std('couro_azul', { color: 0x1a2234, roughness: 0.5, envMapIntensity: 0.6 }, 'Couro sintético azul-marinho (sofá)');
  std('tecido_preto', { color: 0x1c1c1e, roughness: 0.95 }, 'Tecido/mesh preto (cadeiras)');
  std('louca_branca', { color: 0xf8f8f6, roughness: 0.08, envMapIntensity: 1.0 }, 'Louça sanitária branca');
  std('marmore_sintetico', { color: 0xe9e1cf, roughness: 0.2 }, 'Mármore sintético bege (bancada WC)');
  std('ceramica_vaso', { color: 0x4a3426, roughness: 0.6 }, 'Vaso cerâmico marrom');
  std('vaso_vermelho', { color: 0xb3171a, roughness: 0.25 }, 'Vaso vermelho brilhante');
  std('folha', { color: 0x2f6b25, roughness: 0.6, side: THREE.DoubleSide }, 'Folhagem');
  std('tronco', { color: 0x5a4636, roughness: 0.95 }, 'Tronco de árvore');
  std('cone_laranja', { color: 0xf05a1a, roughness: 0.5 }, 'Plástico laranja (cone)');
  std('mangueira_laranja', { color: 0xe8601c, roughness: 0.5 }, 'Mangueira de lavagem laranja');
  phys('mangueira_preta', { color: 0x111111, roughness: 0.62, sheen: 0.4, sheenRoughness: 0.5, sheenColor: 0x3a3a3a }, 'Mangueira de combustível (borracha com reforço têxtil)');
  std('emissivo_branco', { color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.5 }, 'Luminária LED');
  std('tela_preta', { color: 0x050607, roughness: 0.1, metalness: 0.2 }, 'Tela desligada');
  std('lixeira_cinza', { color: 0x3a3d40, roughness: 0.5 }, 'Lixeira cinza grafite');

  phys('vidro', { color: 0xffffff, metalness: 0, roughness: 0.02, transmission: 0, transparent: true, opacity: 0.18, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide }, 'Vidro temperado incolor 10 mm');
  phys('vidro_fume', { color: 0x30363a, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.78, envMapIntensity: 1.6, depthWrite: true, side: THREE.DoubleSide }, 'Vidro fumê escuro (Administração/Caixa)');
  phys('vidro_jateado', { color: 0xf2f4f4, roughness: 0.6, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }, 'Vidro jateado/espelho fosco');
  phys('espelho', { color: 0xdfe5e8, metalness: 1, roughness: 0.02, envMapIntensity: 1.5 }, 'Espelho');
  phys('policarbonato', { color: 0xfaf9f2, roughness: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, emissive: 0xfffff4, emissiveIntensity: 0.35 }, 'Policarbonato alveolar leitoso (claraboia)');
  phys('pintura_carro', { color: 0xc00000, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03 }, 'Pintura automotiva metálica com verniz');
}

export function M(name) {
  if (!lib.size) initMaterials();
  const m = lib.get(name);
  if (!m) { console.warn('Material desconhecido:', name); return lib.get('pintura_branca'); }
  return m;
}
export function materialNames() { return [...lib.keys()]; }
export function materialDescription(name) { return descr.get(name) || name; }
export function registerMaterial(name, mat, desc) { mat.name = name; lib.set(name, mat); descr.set(name, desc || name); return mat; }

// Material com textura UV ajustada ao tamanho real do objeto (metros).
// texSize = tamanho em metros coberto por uma repetição da textura.
const sized = new Map();
export function Msized(name, w, h, texSize = 1, rot = 0) {
  const base = M(name);
  if (!base.map) return base;
  const rx = Math.max(0.01, w / texSize), ry = Math.max(0.01, h / texSize);
  const key = `${name}|${rx.toFixed(2)}|${ry.toFixed(2)}|${rot}`;
  if (sized.has(key)) return sized.get(key);
  const m = base.clone();
  m.name = name;
  for (const k of ['map', 'roughnessMap', 'normalMap']) {
    if (base[k]) { m[k] = base[k].clone(); m[k].repeat.set(rx, ry); m[k].rotation = rot; m[k].needsUpdate = true; }
  }
  sized.set(key, m);
  return m;
}

// Material de pintura automotiva com cor específica
const paints = new Map();
let _flake = null;
function flakeNormal() {
  if (_flake) return _flake;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), im = x.createImageData(S, S);
  let st = 7; const r = () => (st = (st * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < S * S; i++) { const nx = (r() - 0.5) * 1.6, ny = (r() - 0.5) * 1.6, l = Math.hypot(nx, ny, 1); im.data[i * 4] = (nx / l * 0.5 + 0.5) * 255; im.data[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; im.data[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0);
  _flake = new THREE.CanvasTexture(c); _flake.wrapS = _flake.wrapT = THREE.RepeatWrapping; _flake.repeat.set(60, 30); _flake.colorSpace = THREE.NoColorSpace;
  return _flake;
}
export function carPaint(color, { metallic = true, matte = false } = {}) {
  const key = `${color}|${metallic}|${matte}`;
  if (paints.has(key)) return paints.get(key);
  const m = new THREE.MeshPhysicalMaterial({
    color, metalness: metallic ? 0.6 : 0.05, roughness: matte ? 0.55 : metallic ? 0.3 : 0.18,
    clearcoat: matte ? 0.2 : 1, clearcoatRoughness: matte ? 0.4 : 0.03, envMapIntensity: 1.3,
  });
  // pintura metálica: micropartículas (flocos) sob o verniz — normal map de ruído fino
  if (metallic && !matte) { m.normalMap = flakeNormal(); m.normalScale = new THREE.Vector2(0.06, 0.06); }
  m.name = 'pintura_carro';
  paints.set(key, m);
  return m;
}

// Materiais emissivos controláveis (luzes de ambientes)
const emissives = new Map();
export function emissiveFor(group, color = 0xffffff, intensity = 1.6) {
  if (emissives.has(group)) return emissives.get(group);
  const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.5 });
  m.name = 'luminaria_' + group;
  m.userData.baseIntensity = intensity;
  emissives.set(group, m);
  return m;
}
export function allEmissives() { return emissives; }
