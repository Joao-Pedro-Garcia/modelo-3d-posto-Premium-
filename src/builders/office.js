// =============================================================================
// office.js — equipamentos e móveis DETALHADOS do Escritório / Sala de apoio /
// Diretoria (Administração), modelados pelos 3 vídeos do escritório
// (percurso contínuo: …1165 → …1166 → …1167).
//
// Peças compartilhadas (monitor, teclado com teclas, mouse, gabinete, telefone,
// calculadora de bobina, cadeiras) são usadas também pelo Caixa e pela loja.
// Nenhuma marca é reproduzida nos equipamentos (só formas genéricas).
// =============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, boxB, rbox, cyl, plane, decal, group, tube, sphere, loft, lathe, mergeChildren, extrude } from './helpers.js';
import { M, Msized, emissiveFor } from '../core/Materials.js';
import { signTexture } from '../core/Textures.js';

// gerador pseudoaleatório local e determinístico
const rng = (seed) => { let x = seed >>> 0; return () => (x = (x * 1664525 + 1013904223) >>> 0) / 4294967296; };
import * as G from './graphics.js';
import { binderAZ } from './office_detail.js';
import { assetPart } from '../core/Assets.js';

// ------------------------------------------------------------ materiais ----
const mats = new Map();
const std = (key, o) => mats.get(key) || mats.set(key, new THREE.MeshStandardMaterial(o)).get(key);
const phys = (key, o) => mats.get(key) || mats.set(key, new THREE.MeshPhysicalMaterial(o)).get(key);
const MAT = {
  plasticoGrafite: () => std('pg', { color: 0x1b1c1f, roughness: 0.55, metalness: 0.05 }),
  plasticoFosco: () => std('pf', { color: 0x111214, roughness: 0.75 }),
  metalEscuro: () => std('me', { color: 0x2b2d31, roughness: 0.32, metalness: 0.65 }),
  tecla: () => std('tk', { color: 0x16171a, roughness: 0.62 }),
  cinzaClaro: () => std('cc', { color: 0xc9cbcc, roughness: 0.5 }),
  cinzaMedio: () => std('cm', { color: 0x6e7174, roughness: 0.45 }),
  tela: () => std('tl', { color: 0x050607, roughness: 0.12, metalness: 0.1 }),
  borrachaRoda: () => std('br', { color: 0x0c0c0d, roughness: 0.8 }),
  couro: () => phys('cp', { color: 0x141518, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: 0x333333 }),
  tecido: () => std('tc', { color: 0x1a1b1e, roughness: 0.95 }),
  madeiraLaca: () => phys('ml', { color: 0x3a261a, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
  louçaPreta: () => phys('lp', { color: 0x0a0a0b, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, metalness: 0 }),
  louçaBranca: () => phys('lb', { color: 0xf4f4f2, roughness: 0.12, clearcoat: 0.8 }),
  bancadaBranca: () => phys('bb', { color: 0xefeeea, roughness: 0.25, clearcoat: 0.4 }),
  papel: () => std('pp', { color: 0xf6f6f2, roughness: 0.9 }),
  verdeCopo: () => phys('vc', { color: 0x8ed43a, roughness: 0.25, clearcoat: 0.6 }),
};

// Materiais das peças do Blender (blender/escritorio_a.py): of_* = materiais locais acima.
const OF = { of_grafite: 'plasticoGrafite', of_fosco: 'plasticoFosco', of_metal_escuro: 'metalEscuro', of_tecla: 'tecla', of_cinza_claro: 'cinzaClaro',
  of_cinza_medio: 'cinzaMedio', of_roda: 'borrachaRoda', of_couro: 'couro', of_tecido: 'tecido', of_papel: 'papel' };
export function ofMats(n) {
  if (OF[n]) return MAT[OF[n]]();
  if (n === 'of_laranja') return std('k_or', { color: 0xd86f1e, roughness: 0.5 });
  if (n === 'of_usb') return std('usb', { color: 0x1d55c4, roughness: 0.4 });
  return M(n);
}
const part = (name) => assetPart('escA', name, ofMats);
// Materiais das etapas B–D: "__v" = veio vertical; com textura → UV em metros (repetição a cada 1,2 m)
const EXTRA = {
  cap_vermelho: () => phys('capv', { color: 0xb3121a, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }),
  cap_preto: () => phys('capp', { color: 0x111214, roughness: 0.3, clearcoat: 0.8 }),
  cap_viseira: () => phys('capvis', { color: 0x1a1d22, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9 }),
  cap_faixa: () => std('capf', { color: 0xf2f2f2, roughness: 0.4 }),
  rosa: () => phys('rosa', { color: 0xa30d1c, roughness: 0.55, sheen: 0.6, sheenColor: 0xff4060 }),
  folha_rosa: () => std('folha_rosa', { color: 0x2a5a22, roughness: 0.7, side: THREE.DoubleSide }),
  ouro: () => phys('ouro', { color: 0xc9a24a, roughness: 0.3, metalness: 0.9 }),
  qe_branco: () => phys('mb', { color: 0xeeeeea, roughness: 0.35, clearcoat: 0.3 }),
  qe_fenda: () => std('fe', { color: 0x2a2c2e, roughness: 0.7 }),
  alu_quadro: () => std('alu', { color: 0xb9bcbf, roughness: 0.3, metalness: 0.9 }),
  papel_branco: () => std('pb', { color: 0xf8f8f4, roughness: 0.9 }),
  tapete_borda: () => std('tap_b', { color: 0x1b1a18, roughness: 0.95 }),
  tapete_fibra: () => {
    // UV em metros: a textura do capacho repete a cada 0,4 m × 0,2 m
    const t = signTexture('capacho_uv', 128, 64, (c, W, Hh) => { c.fillStyle = '#4b3a2a'; c.fillRect(0, 0, W, Hh); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${90 + (i % 40)},${70 + (i % 30)},${50 + (i % 20)},0.6)`; c.fillRect((i * 37) % W, (i * 17) % Hh, 1, 2); } }).clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 5); t.needsUpdate = true;
    return std('tap_f', { map: t, roughness: 1 });
  },
  org_verde: () => std('org_verde', { color: 0x7bc142, roughness: 0.5 }),
  interior_escuro: () => std('int_esc', { color: 0x141516, roughness: 0.8 }),
  rk_preto: () => std('rp', { color: 0x16171a, roughness: 0.45, metalness: 0.55 }),
  rk_cinza: () => std('rc', { color: 0x3a3d42, roughness: 0.4, metalness: 0.6 }),
  rk_porta: () => std('pr', { color: 0x050505, roughness: 0.6 }),
  rk_vidro: () => phys('vf', { color: 0x1a1d20, roughness: 0.05, transparent: true, opacity: 0.42, clearcoat: 1, depthWrite: false }),
  rk_switch: () => std('sw', { color: 0x2c2f34, roughness: 0.4, metalness: 0.5 }),
  rk_dvr: () => std('dvr', { color: 0x111214, roughness: 0.35 }),
  cabo_azul: () => std('cb', { color: 0x2c64c8, roughness: 0.5 }),
  cabo_cinza: () => std('ccz', { color: 0x8a8d90, roughness: 0.5 }),
  cabo_preto: () => std('cpt', { color: 0x151515, roughness: 0.5 }),
  modem: () => std('modem', { color: 0xf2c200, roughness: 0.4 }),
  fenda: () => std('fe', { color: 0x2a2c2e, roughness: 0.7 }),
  cromo: () => std('cr', { color: 0xe8eaec, roughness: 0.12, metalness: 1 }),
  az_cor: () => std('az_base', { color: 0x1d3d7a, roughness: 0.55 }),
  verde_copo: () => MAT.verdeCopo(),
  papel_livro: () => std('papel_livro', { color: 0xefe8d6, roughness: 0.9 }),
  controle: () => std('controle_tv', { color: 0x111214, roughness: 0.45 }),
  botao_cinza: () => std('botao_cinza', { color: 0x6e7174, roughness: 0.5 }),
  fk_vermelho: () => std('fk_verm', { color: 0xc8102e, roughness: 0.4 }),
  grade: () => std('grade_tij', { color: 0x141516, metalness: 0.5, roughness: 0.5 }),
  painel_mel: () => { const m = Msized('madeira_mel', 1, 1, 0.9).clone(); m.color = new THREE.Color(0xd9c2b4); return m; },
  madeira_laca: () => MAT.madeiraLaca(),
  louca_preta: () => MAT.louçaPreta(),
  bancada_branca: () => MAT.bancadaBranca(),
  folha_planta: () => std('folha_dracena', { color: 0x3f7f2e, roughness: 0.6, side: THREE.DoubleSide }),
  folha_wc: () => std('folha_wc', { color: 0x2f5d2a, roughness: 0.8 }),
  cordao: () => std('cordao', { color: 0xeeeeee, roughness: 0.6 }),
  dec1: () => phys('dec1', { color: 0xd8d4cc, roughness: 0.3, clearcoat: 0.6 }),
  dec2: () => phys('dec2', { color: 0x6a4b33, roughness: 0.35, clearcoat: 0.5 }),
  ...Object.fromEntries([0x7a2b1d, 0x22303f, 0xc9b98f, 0x2d5131, 0x8a8478].map((c, i) => ['livro' + i, () => std('livro' + i, { color: c, roughness: 0.7 })])),
};
export function escMats(n) {
  if (n.endsWith('__v')) return Msized(n.slice(0, -3), 1, 1, 1.2, Math.PI / 2);
  if (n.startsWith('of_')) return ofMats(n);
  if (EXTRA[n]) return EXTRA[n]();
  return Msized(n, 1, 1, 1.2);
}
export const escPart = (file, name) => assetPart(file, name, escMats);

// =========================================================== MONITOR ======
// Monitor de bordas finas: base em "pá", haste inclinada, carcaça com
// abaulamento traseiro, tela recuada 2 mm, LED de energia. Tela voltada p/ +Z.
export function deskMonitor(w = 0.54, h = 0.32, { screenTex = null, on = true } = {}) {
  const g = group('monitor');
  const me = MAT.metalEscuro();
  const yc = 0.1 + h / 2;
  const pb = part('monitor_base'), pc = part('monitor_corpo');
  if (pb && pc) {
    // Blender: base com borracha, haste e passa-cabo; corpo com painel, traseira abaulada,
    // encaixe VESA, botões e entradas (corpo de referência 0,54 × 0,32 ajustado ao tamanho)
    g.add(pb);
    pc.scale.set(w / 0.54, h / 0.32, 1); pc.position.y = yc; g.add(pc);
  } else {
  g.add(rbox(0.25, 0.012, 0.18, 0.006, me, { y: 0.006, z: -0.03 }));
  const neck = rbox(0.055, 0.2, 0.022, 0.008, me, { y: 0.1, z: -0.085 });
  neck.rotation.x = 0.12; g.add(neck);
  g.add(rbox(0.08, 0.06, 0.03, 0.01, me, { y: 0.12 + h * 0.45, z: -0.052 }));
  // carcaça + traseira abaulada
  g.add(rbox(w, h, 0.016, 0.004, MAT.plasticoGrafite(), { y: yc, z: -0.008 }));
  g.add(loft([[-0.05, w * 0.36, h * 0.38, 0, 0, 3], [-0.035, w * 0.42, h * 0.43, 0, 0, 3.5], [-0.016, w * 0.48, h * 0.47, 0, 0, 5]], MAT.plasticoFosco(), { axis: 'z', radial: 24, sub: 2, y: yc }));
  }
  // tela (moldura 7 mm laterais/topo, queixo 16 mm)
  const tex = screenTex || signTexture('tela_sistema2', 512, 300, (c, W, Hh) => {
    c.fillStyle = '#eef2f7'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#1f4e8c'; c.fillRect(0, 0, W, 28);
    c.fillStyle = '#fff'; c.font = '700 15px sans-serif'; c.fillText('Sistema de Gestão — Posto', 10, 19);
    c.fillStyle = '#dbe3ee'; c.fillRect(0, 28, 92, Hh - 28);
    for (let i = 0; i < 8; i++) { c.fillStyle = i === 2 ? '#1f4e8c' : '#7a8899'; c.fillRect(10, 44 + i * 26, 70, 10); }
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#e6ecf3' : '#fff'; c.fillRect(102, 40 + i * 20, W - 112, 19); c.fillStyle = '#556'; c.fillRect(110, 47 + i * 20, 90, 5); c.fillRect(240, 47 + i * 20, 60, 5); c.fillRect(W - 80, 47 + i * 20, 54, 5); }
  });
  const sw = w - 0.014, sh = h - 0.023;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: on ? 0.75 : 0, roughness: 0.18 }));
  scr.position.set(0, yc + 0.0045, 0.0016);   // 1,1 mm à frente do painel do Blender (z = +0,45 mm): antes 0,05 mm e a tela piscava
  g.add(scr);
  g.add(box(0.006, 0.003, 0.002, emissiveFor('led_monitor', 0xffffff, 1.6), { x: w / 2 - 0.03, y: yc - h / 2 + 0.006, z: 0.0005, shadow: false }));
  mergeChildren(g);
  g.userData.screen = scr;
  return g;
}

// ============================================================ TECLADO =====
// Teclado ABNT2 completo (104 teclas): teclas reais com topo afunilado,
// bloco de navegação, setas e teclado numérico. Geometria única em cache.
let _keysGeo = null;
function keysGeometry() {
  if (_keysGeo) return _keysGeo;
  const u = 0.0186, gap = 0.0026, kh = 0.0085;
  const geos = [];
  const key = (x, z, wu, hu = 1) => {
    const kg = new THREE.BoxGeometry(wu * u - gap, kh, hu * u - gap);
    const p = kg.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * 0.0018); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * 0.0018); }
    kg.computeVertexNormals();
    kg.translate(x + (wu * u) / 2, kh / 2, z + (hu * u) / 2);
    geos.push(kg);
  };
  const rowZ = (r) => (r === 0 ? 0 : (r + 0.35) * u);
  const main = [
    [1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
    [1.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75],
    [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
  ];
  main.forEach((row, r) => { let x = 0; for (const wu of row) { if (wu < 0) { x += -wu * u; continue; } key(x, rowZ(r), wu); x += wu * u; } });
  const nx = 15.25 * u;
  for (const r of [0, 1, 2]) for (let k = 0; k < 3; k++) key(nx + k * u, rowZ(r), 1);
  key(nx + u, rowZ(4), 1); for (let k = 0; k < 3; k++) key(nx + k * u, rowZ(5), 1);
  const px = 18.5 * u;
  for (let k = 0; k < 4; k++) key(px + k * u, rowZ(1), 1);
  for (const r of [2, 3]) for (let k = 0; k < 3; k++) key(px + k * u, rowZ(r), 1);
  key(px + 3 * u, rowZ(2), 1, 2);
  for (let k = 0; k < 3; k++) key(px + k * u, rowZ(4), 1);
  key(px + 3 * u, rowZ(4), 1, 2);
  key(px, rowZ(5), 2); key(px + 2 * u, rowZ(5), 1);
  const merged = mergeGeometries(geos.map((q) => q.toNonIndexed()));
  merged.computeBoundingBox();
  const bb = merged.boundingBox;
  merged.translate(-(bb.min.x + bb.max.x) / 2, 0, -(bb.min.z + bb.max.z) / 2);
  _keysGeo = merged;
  return merged;
}
export function keyboardDetail() {
  const g = group('teclado');
  // inclinação típica (pés traseiros)
  g.rotation.x = 0.045;
  const wrap = group('teclado_wrap'); wrap.add(g); wrap.position.y = 0.004;
  const glb = part('teclado');   // Blender: caixa com bacia rebaixada, 104 teclas afuniladas, pés (já inclinado)
  if (glb) {
    wrap.add(glb);
  } else {
    const keys = keysGeometry();
    g.add(rbox(0.448, 0.016, 0.148, 0.005, MAT.plasticoGrafite(), { y: 0.009 }));
    const k = new THREE.Mesh(keys, MAT.tecla()); k.position.y = 0.0155; k.castShadow = true; g.add(k);
  }
  // LEDs de status
  for (let i = 0; i < 3; i++) g.add(box(0.003, 0.001, 0.003, emissiveFor('led_kbd', 0x9fe0ff, 1.2), { x: 0.16 + i * 0.012, y: 0.0175, z: -0.055, shadow: false }));
  mergeChildren(g);
  return wrap;
}

// ============================================================== MOUSE =====
export function mouseDetail() {
  const g = group('mouse');
  const glb = part('mouse');   // Blender: casco esculpido, divisão dos botões, roda e cabo
  if (glb) { g.add(glb); return g; }
  g.add(loft([
    [-0.058, 0.012, 0.006, 0, 0.007, 2.4], [-0.05, 0.026, 0.015, 0, 0.014, 2.4], [-0.025, 0.031, 0.02, 0, 0.019, 2.6],
    [0.008, 0.03, 0.018, 0, 0.017, 2.6], [0.04, 0.026, 0.012, 0, 0.011, 2.6], [0.056, 0.013, 0.005, 0, 0.006, 2.2],
  ], MAT.plasticoGrafite(), { axis: 'z', radial: 20, sub: 3 }));
  g.add(cyl(0.008, 0.008, 0.005, MAT.borrachaRoda(), { y: 0.031, z: 0.022, seg: 14 }).rotateZ(Math.PI / 2));
  g.add(box(0.0012, 0.003, 0.03, MAT.plasticoFosco(), { y: 0.0315, z: 0.035, shadow: false }));
  g.add(tube([[0, 0.012, 0.056], [0, 0.008, 0.09], [0.02, 0.004, 0.14], [0.05, 0.003, 0.2]], 0.0018, MAT.plasticoFosco(), { seg: 10, radial: 4, shadow: false }));
  mergeChildren(g);
  return g;
}

// ============================================================ GABINETE ====
export function pcTowerDetail() {
  const g = group('gabinete');
  const fx = 0.101;
  const glb = part('gabinete');   // Blender: sulcos e ventilação recortados, botão, USB, P2, pés
  if (glb) {
    g.add(glb);
    g.add(cyl(0.015, 0.015, 0.002, emissiveFor('led_pc', 0x5ac8ff, 2.2), { x: fx + 0.003, y: 0.4, z: 0.14, seg: 18, shadow: false }).rotateZ(Math.PI / 2));
    return g;
  }
  g.add(rbox(0.2, 0.43, 0.42, 0.008, MAT.plasticoFosco(), { y: 0.225 }));
  // frente (+X): painel com sulcos verticais, botão com anel LED, USB
  g.add(rbox(0.012, 0.41, 0.4, 0.004, MAT.plasticoGrafite(), { x: fx - 0.004, y: 0.225 }));
  for (let i = 0; i < 9; i++) g.add(box(0.004, 0.3, 0.006, MAT.plasticoFosco(), { x: fx + 0.002, y: 0.2, z: -0.12 + i * 0.03, shadow: false }));
  g.add(cyl(0.013, 0.013, 0.004, MAT.metalEscuro(), { x: fx + 0.002, y: 0.4, z: 0.14, seg: 18 }).rotateZ(Math.PI / 2));
  g.add(cyl(0.015, 0.015, 0.002, emissiveFor('led_pc', 0x5ac8ff, 2.2), { x: fx + 0.001, y: 0.4, z: 0.14, seg: 18, shadow: false }).rotateZ(Math.PI / 2));
  for (let k = 0; k < 2; k++) g.add(box(0.003, 0.006, 0.014, std('usb', { color: 0x1d55c4, roughness: 0.4 }), { x: fx + 0.002, y: 0.4, z: 0.07 - k * 0.022, shadow: false }));
  // pés
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.015, 0.015, 0.012, MAT.borrachaRoda(), { x: sx * 0.07, y: 0.006, z: sz * 0.17, seg: 10 }));
  // lateral com grade de ventilação
  for (let i = 0; i < 6; i++) g.add(box(0.002, 0.008, 0.16, MAT.metalEscuro(), { x: -0.101, y: 0.3 + i * 0.016, z: -0.08, shadow: false }));
  mergeChildren(g);
  return g;
}

// =========================================================== TELEFONE =====
export function deskPhone() {
  const g = group('telefone');
  const glb = part('telefone');   // Blender: corpo, fone no gancho, teclas e fio espiralado
  if (glb) {
    g.add(glb);
    g.add(plane(0.07, 0.03, std('lcd', { color: 0x8fa58a, emissive: 0x3a5a3a, emissiveIntensity: 0.4, roughness: 0.3 }), { x: 0.045, y: 0.044, z: -0.065, rx: -Math.PI / 2 + 0.25 }));
    return g;
  }
  g.add(loft([[-0.09, 0.09, 0.012, 0, 0.012, 5], [0.0, 0.095, 0.022, 0, 0.022, 5], [0.09, 0.09, 0.032, 0, 0.032, 5]], MAT.plasticoGrafite(), { axis: 'z', radial: 20, sub: 2 }));
  // fone no gancho
  const hs = group('fone');
  hs.add(loft([[-0.105, 0.022, 0.016, 0, 0, 3], [-0.08, 0.026, 0.018, 0, 0.004, 3], [-0.04, 0.016, 0.012, 0, 0.012, 3], [0.04, 0.016, 0.012, 0, 0.012, 3], [0.08, 0.026, 0.018, 0, 0.004, 3], [0.105, 0.022, 0.016, 0, 0, 3]], MAT.plasticoGrafite(), { axis: 'z', radial: 16, sub: 2 }));
  hs.rotation.y = Math.PI / 2; hs.position.set(-0.05, 0.05, 0.0); hs.rotation.z = 0.08;
  g.add(hs);
  // teclas + visor
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) g.add(rbox(0.02, 0.006, 0.014, 0.002, MAT.cinzaClaro(), { x: 0.02 + k * 0.024, y: 0.026 + (3 - r) * 0.003, z: -0.04 + r * 0.02 }));
  const scr = plane(0.07, 0.03, std('lcd', { color: 0x8fa58a, emissive: 0x3a5a3a, emissiveIntensity: 0.4, roughness: 0.3 }), { x: 0.045, y: 0.044, z: -0.065, rx: -Math.PI / 2 + 0.25 });
  g.add(scr);
  g.add(tube([[-0.05, 0.04, 0.09], [-0.09, 0.02, 0.12], [-0.06, 0.005, 0.16], [-0.1, 0.003, 0.2]], 0.003, MAT.plasticoFosco(), { seg: 12, radial: 4, shadow: false }));
  mergeChildren(g, { deep: true });
  return g;
}

// ============================================== CALCULADORA COM BOBINA ====
// (vídeo …1165 t=0 s e …1167 t=0,5 s: calculadora de mesa com bobina de papel)
export function addingMachine() {
  const g = group('calculadora_bobina');
  const glb = part('calculadora');   // Blender: corpo inclinado, 25 teclas, bobina com eixo e suportes
  if (glb) {
    g.add(glb);
    { const st = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.0003), new THREE.MeshStandardMaterial({ map: G.paperTex(41), roughness: 0.9 })); st.position.set(0, 0.08, -0.04); st.rotation.x = -1.0; g.add(st); }   // fita de papel com espessura
    g.add(plane(0.09, 0.02, std('lcd2', { color: 0x9fb39a, emissive: 0x2f4a2f, emissiveIntensity: 0.3 }), { y: 0.062, z: -0.035, rx: -Math.PI / 2 + 0.35 }));
    return g;
  }
  const body = loft([[-0.11, 0.1, 0.014, 0, 0.014, 6], [0.03, 0.1, 0.03, 0, 0.03, 6], [0.11, 0.1, 0.05, 0, 0.05, 6]], MAT.cinzaClaro(), { axis: 'z', radial: 24, sub: 2 });
  body.rotation.y = Math.PI; g.add(body);
  for (let r = 0; r < 5; r++) for (let k = 0; k < 5; k++) {
    const big = k === 4 && r > 2;
    g.add(rbox(0.026, 0.008, big ? 0.04 : 0.018, 0.003, k === 4 ? std('k_or', { color: 0xd86f1e, roughness: 0.5 }) : MAT.cinzaMedio(), { x: -0.06 + k * 0.03, y: 0.03 + r * 0.004, z: 0.06 - r * 0.026 - (big ? 0.01 : 0) }));
  }
  // bobina e fita de papel
  g.add(cyl(0.03, 0.03, 0.06, MAT.papel(), { y: 0.075, z: -0.09, seg: 20 }).rotateZ(Math.PI / 2));
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.0003), new THREE.MeshStandardMaterial({ map: G.paperTex(41), roughness: 0.9 })); strip.position.set(0, 0.08, -0.04); strip.rotation.x = -1.0;   // fita com espessura
  g.add(strip);
  g.add(plane(0.09, 0.02, std('lcd2', { color: 0x9fb39a, emissive: 0x2f4a2f, emissiveIntensity: 0.3 }), { y: 0.062, z: -0.035, rx: -Math.PI / 2 + 0.35 }));
  mergeChildren(g);
  return g;
}

// ============================================================ CADEIRAS ====
// Cadeira giratória: base estrela de 5 hastes afuniladas, rodízios duplos,
// pistão cromado com capa, mecanismo, assento estofado (loft), encosto com
// curvatura lombar, braços em "T". `exec` = presidente em couro com gomos.
export function officeChairDetail({ high = false, exec = false, arms = true } = {}) {
  const g = group('cadeira');
  // Blender (blender/escritorio_a.py): patas arqueadas, rodízios duplos com cubo, pistão com
  // sanfona, mecanismo com botão de tensão, concha + almofada, encosto com capa traseira
  const key = exec && high ? 'cadeira_exec' : (!exec && !high ? 'cadeira' : null);
  const gb = key && part(key + '_base'), ga = key && part(key + '_assento');
  if (gb && ga) {
    g.add(gb);
    if (arms) { const br = part(key + '_bracos'); if (br) g.add(br); }
    ga.userData.noMerge = true; g.add(ga);
    g.userData.seatH = 0.46 + 0.06;
    g.userData.seat = ga;
    return g;
  }
  const pm = MAT.plasticoFosco();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const leg = loft([[0.03, 0.022, 0.018, 0, 0, 3], [0.17, 0.016, 0.014, 0, -0.004, 3], [0.3, 0.012, 0.012, 0, -0.012, 3]], exec ? M('cromado') : pm, { axis: 'x', radial: 10, sub: 2 });
    leg.position.y = 0.085; leg.rotation.y = -a; g.add(leg);
    const cx = Math.cos(a) * 0.3, cz = Math.sin(a) * 0.3;
    g.add(box(0.02, 0.03, 0.03, pm, { x: cx, y: 0.06, z: cz }));
    for (const s of [-1, 1]) g.add(cyl(0.025, 0.025, 0.014, MAT.borrachaRoda(), { x: cx + Math.sin(a) * s * 0.012, y: 0.025, z: cz - Math.cos(a) * s * 0.012, seg: 14 }).rotateZ(Math.PI / 2).rotateY(0));
  }
  g.add(cyl(0.045, 0.06, 0.04, pm, { y: 0.09, seg: 18 }));
  g.add(cyl(0.022, 0.022, 0.2, M('cromado'), { y: 0.21, seg: 14 }));
  g.add(cyl(0.032, 0.03, 0.14, pm, { y: 0.17, seg: 14 }));
  const seatH = 0.46;
  g.add(rbox(0.2, 0.05, 0.24, 0.01, MAT.metalEscuro(), { y: seatH - 0.07 }));
  const up = exec ? MAT.couro() : MAT.tecido();
  const seat = loft([[0, 0.245, 0.235, 0, 0, 4], [0.035, 0.258, 0.25, 0, 0, 4.5], [0.065, 0.25, 0.24, 0, 0.005, 4.5], [0.082, 0.21, 0.2, 0, 0.005, 3]], up, { axis: 'y', radial: 28, sub: 2 });
  seat.position.y = seatH - 0.045; seat.userData.noMerge = true;
  g.add(seat);
  g.add(lever(seatH));
  // encosto
  const bh = high ? 0.78 : 0.52;
  const back = group('encosto');
  const prof = [[0, 0.2, 0.03, 0, 0, 4], [bh * 0.18, 0.225, 0.04, 0, 0.012, 4], [bh * 0.45, 0.235, 0.042, 0, 0, 4], [bh * 0.82, 0.225, 0.04, 0, -0.015, 4], [bh, exec ? 0.2 : 0.18, 0.032, 0, -0.025, 3.5]];
  back.add(loft(prof, up, { axis: 'y', radial: 28, sub: 3 }));
  if (exec) for (let i = 1; i < 5; i++) back.add(loft([[-0.2, 0.012, 0.012, 0, 0, 2], [0.2, 0.012, 0.012, 0, 0, 2]], up, { axis: 'x', radial: 8, sub: 1, y: bh * (i / 5), z: 0.036 }));
  back.position.set(0, seatH + 0.06, -0.235);
  back.rotation.x = -0.12;
  g.add(back);
  // haste do encosto
  g.add(tube([[0, seatH - 0.07, -0.08], [0, seatH - 0.07, -0.25], [0, seatH + 0.05, -0.29], [0, seatH + 0.2, -0.3]], 0.022, MAT.metalEscuro(), { seg: 14, radial: 8 }));
  if (arms) for (const s of [-1, 1]) {
    if (exec) {
      g.add(tube([[s * 0.24, seatH - 0.04, 0.12], [s * 0.27, seatH + 0.14, 0.1], [s * 0.27, seatH + 0.2, -0.05], [s * 0.24, seatH + 0.06, -0.2]], 0.014, M('cromado'), { seg: 20, radial: 8 }));
      g.add(rbox(0.06, 0.03, 0.26, 0.012, up, { x: s * 0.27, y: seatH + 0.21, z: -0.01 }));
    } else {
      g.add(rbox(0.035, 0.22, 0.05, 0.01, pm, { x: s * 0.25, y: seatH + 0.07, z: -0.04 }));
      g.add(rbox(0.07, 0.028, 0.25, 0.012, pm, { x: s * 0.25, y: seatH + 0.19, z: -0.01 }));
    }
  }
  if (high && !exec) g.add(rbox(0.3, 0.13, 0.07, 0.035, up, { y: seatH + 0.06 + bh + 0.1, z: -0.33 }));
  mergeChildren(back);
  mergeChildren(g);
  g.userData.seatH = seatH + 0.06;
  g.userData.seat = seat;
  return g;
}
function lever(seatH) { return tube([[0.12, seatH - 0.07, 0.05], [0.2, seatH - 0.08, 0.06], [0.24, seatH - 0.1, 0.06]], 0.006, MAT.plasticoFosco(), { seg: 6, radial: 5 }); }

// =================================================== OBJETOS DE MESA ======
// Folha A4 com espessura (0,4 mm): face de cima impressa, bordas e verso brancos.
// Empilhadas uma sobre a outra a partir do tampo (nada atravessa nem flutua).
const _sheetGeo = new THREE.BoxGeometry(0.21, 0.0004, 0.297);
export function paperSheet(seed, y = 0.0002) {
  const white = std('folha_branca', { color: 0xf6f6f2, roughness: 0.9 });
  const top = new THREE.MeshStandardMaterial({ map: G.paperTex(seed), roughness: 0.9 });
  const m = new THREE.Mesh(_sheetGeo, [white, white, top, white, white, white]);
  m.position.y = y; m.castShadow = true; m.receiveShadow = true;
  return m;
}
export function paperStackDetail(n = 4, seed = 1) {
  const g = group('papeis');
  const r = rng(seed * 17 + 3);
  for (let i = 0; i < n; i++) {
    const p = paperSheet(seed + i, 0.0003 + i * 0.0005);
    p.rotation.y = (r() - 0.5) * 0.5;
    p.position.x = (r() - 0.5) * 0.08; p.position.z = (r() - 0.5) * 0.06;
    g.add(p);
  }
  return g;
}
// Objetos pequenos do Blender (blender/escritorio_f.py)
const SMALL = {
  pet: () => phys('pet', { color: 0xf4fbff, roughness: 0.04, transparent: true, opacity: 0.32, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 }),
  agua: () => std('agua_garrafa', { color: 0xe4f2f9, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }),
  copo_papel: () => std('copo_papel', { color: 0xf5f5f2, roughness: 0.6 }),
  porta_lapis: () => MAT.plasticoFosco(),
  cromo: () => std('cr', { color: 0xe8eaec, roughness: 0.12, metalness: 1 }),
  caneta_ponta: () => std('ponta', { color: 0xd8d8d8, metalness: 1, roughness: 0.3 }),
  calc_corpo: () => std('calc_corpo', { color: 0xcccccc, roughness: 0.45 }),
  calc_lcd: () => std('calc_lcd', { color: 0x9fb39a, roughness: 0.3, emissive: 0x2f4a2f, emissiveIntensity: 0.2 }),
  calc_tecla: () => std('calc_tecla', { color: 0x3a3c40, roughness: 0.5 }),
  calc_solar: () => std('calc_solar', { color: 0x2a2230, metalness: 0.3, roughness: 0.2 }),
  calc_laranja: () => std('k_or', { color: 0xd86f1e, roughness: 0.5 }),
};
export function smallPart(name, colors = {}) {
  return assetPart('escF', name, (n) => {
    if (colors[n] !== undefined) return std(n + colors[n], { color: colors[n], roughness: n === 'caneca_cor' ? 0.3 : 0.4 });
    if (SMALL[n]) return SMALL[n]();
    return escMats(n);
  });
}
// caneta (base em y = 0, comprimento 0,14) com a cor do corpo e da tampa
export function pen(color) { return smallPart('caneta', { caneta_cor: color, caneta_tampa: color }); }
function penHolder() {
  const g = group('porta_lapis');
  const cols = [0x1f4fb3, 0xc81e1e, 0x111111, 0x1d8a3d, 0xf3c300];
  const ph = smallPart('porta_lapis');
  if (ph) {   // porta-lápis oco com frisos + canetas modeladas (mesmas posições e inclinações)
    g.add(ph);
    for (let i = 0; i < 5; i++) { const p = pen(cols[i]); if (!p) break; const t = group('t'); p.position.y = -0.07; t.add(p); t.position.set(Math.cos(i * 1.3) * 0.018, 0.009 + 0.07, Math.sin(i * 1.3) * 0.018); t.rotation.set(Math.sin(i) * 0.15, 0, Math.cos(i) * 0.15); g.add(t); }   // apoiadas no fundo do copo
    return g;
  }
  g.add(cyl(0.035, 0.035, 0.1, MAT.plasticoFosco(), { y: 0.05, seg: 16 }));
  for (let i = 0; i < 5; i++) {
    const p = cyl(0.004, 0.004, 0.15, std('pen' + i, { color: cols[i], roughness: 0.4 }), { x: Math.cos(i * 1.3) * 0.018, y: 0.1, z: Math.sin(i * 1.3) * 0.018, seg: 6 });
    p.rotation.set(Math.sin(i) * 0.15, 0, Math.cos(i) * 0.15); g.add(p);
  }
  return g;
}
function waterBottle(color = 0x2a8fd6) {
  return lathe([[0, 0], [0.034, 0], [0.036, 0.01], [0.036, 0.19], [0.03, 0.215], [0.018, 0.23], [0.018, 0.255], [0, 0.255]], phys('gar' + color, { color, roughness: 0.25, clearcoat: 0.6, metalness: 0.2 }), { seg: 20 });
}
function cupDesk(color) { return lathe([[0, 0], [0.03, 0], [0.04, 0.1], [0.037, 0.1], [0.027, 0.004], [0, 0.004]], color ? std('cup' + color, { color, roughness: 0.4 }) : MAT.louçaBranca(), { seg: 18 }); }

// Cria uma estação de trabalho completa sobre um tampo (origem = tampo)
export function workstation({ tower = 'chao', phone = false, adding = false, papers = 2, seed = 1, towerSide = 1, monitorW = 0.54 } = {}) {
  const g = group('estacao');
  const m = deskMonitor(monitorW, monitorW * 0.59); m.position.set(0, 0, -0.16); g.add(m);
  const k = keyboardDetail(); k.position.set(0, 0, 0.12); g.add(k);
  const ms = mouseDetail(); ms.position.set(0.3, 0, 0.14); g.add(ms);
  g.add(rbox(0.24, 0.003, 0.2, 0.01, MAT.plasticoFosco(), { x: 0.3, y: 0.0015, z: 0.14, shadow: false }));
  if (tower === 'mesa') { const t = pcTowerDetail(); t.position.set(towerSide * 0.5, 0, -0.12); t.rotation.y = towerSide > 0 ? 0 : Math.PI; g.add(t); }
  if (phone) { const p = deskPhone(); p.position.set(-0.42 * towerSide, 0, 0.05); p.rotation.y = 0.3 * towerSide; g.add(p); }
  if (adding) { const a = addingMachine(); a.position.set(-0.35 * towerSide, 0, 0.17); a.rotation.y = -0.2; g.add(a); }
  for (let i = 0; i < papers; i++) { const p = paperStackDetail(3, seed + i * 5); p.position.set((i % 2 ? 0.55 : -0.6) * towerSide, 0, 0.08 + i * 0.05); g.add(p); }
  g.userData.screen = m.userData.screen;
  return g;
}

// ============================================================= BUILDERS ===
const sitOn = (ctx, obj, seatH) => ctx.interact(obj, { label: 'Sentar', icon: '🪑', action: () => ctx.services.player?.sit(obj, seatH, 0) });

// Mesa simples preta com gaveteiro (Sala 1, parede oeste — vídeo …1165 t=0)
export function mesa_simples(d, ctx) {
  const { w = 1.5, h = 0.75, d: dd = 0.65 } = d.dims;
  const g = group('mesa_simples');
  const mdf = M('mdf_preto');
  const glb = w === 1.45 && h === 0.75 && dd === 0.65 && escPart('escB', 'mesa_simples');   // Blender: gaveteiro, puxadores de barra, passa-cabo, sapatas
  if (glb) g.add(glb);
  else {
  g.add(boxB(w, 0.03, dd, mdf, { y: h - 0.03 }));
  g.add(box(w, 0.006, dd, M('aluminio'), { y: h - 0.033, shadow: false }));
  g.add(boxB(0.025, h - 0.03, dd - 0.04, mdf, { x: -w / 2 + 0.013 }));
  g.add(boxB(w - 0.05, 0.35, 0.018, mdf, { y: h - 0.4, z: -dd / 2 + 0.03 }));
  // gaveteiro de 3 gavetas
  const gx = w / 2 - 0.22;
  g.add(boxB(0.42, h - 0.03, dd - 0.04, mdf, { x: gx }));
  for (let i = 0; i < 3; i++) {
    g.add(box(0.4, 0.21, 0.012, mdf, { x: gx, y: 0.04 + i * 0.235 + 0.105, z: dd / 2 - 0.014 }));
    g.add(box(0.12, 0.012, 0.016, M('aluminio'), { x: gx, y: 0.04 + i * 0.235 + 0.17, z: dd / 2 - 0.002 }));
  }
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  const ws = workstation({ tower: 'mesa', phone: d.dims.telefone ?? true, adding: d.dims.calculadora ?? true, papers: 2, seed: d.dims.seed ?? 31, towerSide: 1 });
  ws.position.set(-0.1, h, 0); g.add(ws);
  const ph = penHolder(); ph.position.set(-w / 2 + 0.12, h, -0.2); g.add(ph);
  let on = true;
  ctx.interact(ws.userData.screen, { label: () => (on ? 'Desligar monitor' : 'Ligar monitor'), icon: '🖥️', action: () => { on = !on; ws.userData.screen.material.emissiveIntensity = on ? 0.75 : 0; } });
  return g;
}

// Aparador escuro com vaso de rosas vermelhas e vaso dourado (canto NO, …1165 t=0)
export function aparador_flores(d, ctx) {
  const { w = 0.9, h = 0.8, d: dd = 0.42 } = d.dims;
  const g = group('aparador_flores');
  const mdf = M('mdf_preto_madeirado');
  const glb = w === 0.9 && h === 0.8 && dd === 0.42 && escPart('escB', 'aparador_flores');   // Blender: portas, puxadores, rodapé, rosas em camadas, caules, vasos
  if (glb) { g.add(glb); ctx.collider(g, w, h, dd, 0, h / 2, 0); return g; }
  g.add(boxB(w, h, dd, Msized('mdf_preto_madeirado', w, h, 1.2), {}));
  for (const s of [-1, 1]) {
    g.add(box(w / 2 - 0.02, h - 0.08, 0.012, mdf, { x: s * w / 4, y: h / 2, z: dd / 2 + 0.006 }));
    g.add(box(0.01, 0.12, 0.014, M('aluminio'), { x: s * 0.04, y: h / 2 + 0.05, z: dd / 2 + 0.015 }));
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // vaso com rosas vermelhas
  const vase = lathe([[0, 0], [0.07, 0], [0.09, 0.08], [0.08, 0.16], [0.06, 0.2], [0, 0.2]], MAT.plasticoFosco(), { seg: 20 });
  vase.position.set(-0.12, h, 0); g.add(vase);
  const red = phys('rosa', { color: 0xa30d1c, roughness: 0.55, sheen: 0.6, sheenColor: 0xff4060 });
  const leaf = std('folha_rosa', { color: 0x2a5a22, roughness: 0.7, side: THREE.DoubleSide });
  const r = rng(77);
  for (let i = 0; i < 22; i++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 0.17, y = h + 0.24 + r() * 0.12 - rr * 0.35;
    const x = -0.12 + Math.cos(a) * rr, z = Math.sin(a) * rr * 0.8;
    const fl = sphere(0.028 + r() * 0.01, red, { x, y, z, seg: 8, sy: 0.75 });
    g.add(fl);
    if (i % 2 === 0) { const lf = plane(0.06, 0.03, leaf, { x: x + 0.03, y: y - 0.03, z, rx: -1.1, ry: a }); g.add(lf); }
  }
  // vaso dourado alto atrás
  const gold = lathe([[0, 0], [0.05, 0], [0.065, 0.12], [0.04, 0.26], [0.05, 0.3], [0, 0.3]], phys('ouro', { color: 0xc9a24a, roughness: 0.3, metalness: 0.9 }), { seg: 20 });
  gold.position.set(-w / 2 + 0.08, h, -0.08); g.add(gold);
  mergeChildren(g);
  return g;
}

// Multifuncional laser corporativa de chão (Sala de apoio — …1165 t=11,5–12,5)
export function multifuncional(d, ctx) {
  const g = group('multifuncional');
  const gw = 0.6, gd = 0.62;
  const dark = MAT.plasticoGrafite(), light = MAT.cinzaMedio();
  const glb = escPart('escC', 'multifuncional');   // Blender: bandejas com pega cavada, rodízios, vão de saída, ADF com guias, painel com botões
  if (glb) {
    g.add(glb);
    const tela = plane(0.16, 0.085, new THREE.MeshStandardMaterial({ map: signTexture('mfp_tela', 256, 136, (c, W, Hh) => { const gr = c.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#2b5fa8'); gr.addColorStop(1, '#173a6b'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh); c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { c.fillRect(16 + (i % 3) * 78, 24 + Math.floor(i / 3) * 56, 54, 40); } }), emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.2 }), { x: -0.06, y: 0.0155, rx: -Math.PI / 2 });
    tela.material.emissiveMap = tela.material.map;
    const pn = group('painel'); pn.add(tela); pn.position.set(0.12, 1.04, gd / 2 + 0.02); pn.rotation.x = 0.5; g.add(pn);
    ctx.collider(g, gw, 1.15, gd, 0, 0.575, 0);
    ctx.interact(glb, { label: 'Multifuncional — imprimir/copiar', icon: '🖨️', action: () => ctx.services.audio?.printer() || ctx.services.ui?.toast('Copiando documento…') });
    return g;
  }
  // gabinete com 2 bandejas extras
  g.add(rbox(gw, 0.5, gd, 0.01, dark, { y: 0.27 }));
  for (let i = 0; i < 3; i++) {
    g.add(box(gw - 0.03, 0.14, 0.01, light, { y: 0.1 + i * 0.155, z: gd / 2 + 0.002 }));
    g.add(box(0.16, 0.02, 0.02, dark, { y: 0.15 + i * 0.155, z: gd / 2 + 0.012 }));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.025, 0.025, 0.03, MAT.borrachaRoda(), { x: sx * 0.25, y: 0.015, z: sz * 0.25, seg: 10 }));
  // corpo da impressora
  g.add(rbox(gw, 0.42, gd, 0.015, dark, { y: 0.73 }));
  g.add(box(gw - 0.04, 0.1, 0.012, light, { y: 0.6, z: gd / 2 + 0.002 }));
  // bandeja de saída (vão)
  g.add(box(gw - 0.1, 0.012, 0.38, MAT.plasticoFosco(), { y: 0.86, z: 0.0 }));
  g.add(box(0.21, 0.004, 0.3, MAT.papel(), { y: 0.868, z: 0.02 }));
  // scanner + alimentador (ADF)
  g.add(rbox(gw + 0.02, 0.07, gd + 0.02, 0.012, light, { y: 1.0 }));
  g.add(rbox(gw * 0.8, 0.09, gd * 0.55, 0.02, dark, { y: 1.08, z: -0.05 }));
  g.add(box(0.3, 0.008, 0.2, MAT.papel(), { y: 1.13, z: -0.05 }));
  // painel de controle inclinado com tela touch
  const panel = group('painel');
  panel.add(rbox(0.32, 0.03, 0.12, 0.01, dark, {}));
  const tela = plane(0.16, 0.085, new THREE.MeshStandardMaterial({ map: signTexture('mfp_tela', 256, 136, (c, W, Hh) => { const gr = c.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#2b5fa8'); gr.addColorStop(1, '#173a6b'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh); c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { c.fillRect(16 + (i % 3) * 78, 24 + Math.floor(i / 3) * 56, 54, 40); } }), emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.2 }), { y: 0.016, rx: -Math.PI / 2 });
  tela.material.emissiveMap = tela.material.map; panel.add(tela);
  panel.position.set(0.12, 1.04, gd / 2 + 0.02); panel.rotation.x = 0.5;
  g.add(panel);
  ctx.collider(g, gw, 1.15, gd, 0, 0.575, 0);
  mergeChildren(g, { deep: true });
  ctx.interact(g.children[0], { label: 'Multifuncional — imprimir/copiar', icon: '🖨️', action: () => ctx.services.audio?.printer() || ctx.services.ui?.toast('Copiando documento…') });
  return g;
}

// Armário alto com porta espelhada e painel de madeira (Diretoria — …1167 t=7,5)
export function armario_espelho(d, ctx) {
  const { w = 0.9, h = 2.4, d: dd = 0.5 } = d.dims;
  const g = group('armario_espelho');
  const ag = w === 0.9 && h === 2.4 && dd === 0.5 && escPart('escD', 'armario_espelho');   // Blender: porta laqueada, porta com espelho emoldurado, puxadores, rodapé
  if (ag) { g.add(ag); ctx.collider(g, w, h, dd, 0, h / 2, 0); return g; }
  const wood = Msized('madeira_cafe', w, h, 1.2, Math.PI / 2);
  g.add(ctx.collide(boxB(w, h, dd, wood, {})));
  g.add(box(w * 0.48, h - 0.1, 0.012, MAT.madeiraLaca(), { x: -w * 0.25, y: h / 2, z: dd / 2 + 0.006 }));
  const mir = box(w * 0.48, h - 0.1, 0.012, M('espelho'), { x: w * 0.25, y: h / 2, z: dd / 2 + 0.006 });
  g.add(mir);
  for (const s of [-1, 1]) g.add(box(0.012, 0.5, 0.02, M('aluminio'), { x: s * 0.03, y: h * 0.48, z: dd / 2 + 0.02 }));
  return g;
}

// Frigobar com copos verdes em cima (Diretoria — …1167 t=7,5/8,5)
export function frigobar_copos(d, ctx) {
  const g = group('frigobar');
  const glb = escPart('escD', 'frigobar');   // Blender: porta com junta, puxador, dobradiças, pés, tampo, copos e bandeja
  if (glb) {
    g.add(glb); ctx.collider(g, 0.5, 0.85, 0.52, 0, 0.425, 0);
    ctx.interact(glb, { label: 'Frigobar — pegar água', icon: '🧊', action: () => ctx.services.ui?.toast('Você pegou uma garrafa de água gelada.') });
    return g;
  }
  const body = rbox(0.5, 0.85, 0.52, 0.025, M('plastico_branco'), { y: 0.425 });
  g.add(ctx.collide(body));
  g.add(box(0.48, 0.004, 0.004, MAT.cinzaMedio(), { y: 0.62, z: 0.262, shadow: false }));
  g.add(rbox(0.025, 0.22, 0.03, 0.008, MAT.cinzaMedio(), { x: 0.2, y: 0.5, z: 0.27 }));
  g.add(box(0.46, 0.02, 0.46, MAT.cinzaClaro(), { y: 0.86 }));
  for (let i = 0; i < 2; i++) { const c = cupDesk(0x8ed43a); c.scale.set(1.3, 1.1, 1.3); c.position.set(-0.12 + i * 0.13, 0.87, 0.05); g.add(c); }
  const tray = rbox(0.18, 0.02, 0.12, 0.01, MAT.plasticoFosco(), { x: 0.12, y: 0.88, z: -0.08 }); g.add(tray);
  ctx.interact(body, { label: 'Frigobar — pegar água', icon: '🧊', action: () => ctx.services.ui?.toast('Você pegou uma garrafa de água gelada.') });
  return g;
}

// Estante de parede com nichos + TV (Diretoria — …1167 t=9,5/10,5)
export function estante_tv(d, ctx) {
  const { w = 2.6, h = 1.2 } = d.dims;
  const g = group('estante_tv');
  const wood = M('madeira_cafe');
  const y0 = 1.15;
  const eg = w === 2.8 && escPart('escD', 'estante_tv');   // Blender: TV, nichos, os mesmos livros, decoração, armário baixo com portas
  if (eg) {
    // janela no meio da parede: TV, nichos e armário baixo se afastam (deslocamentos em `vao`), sem mudar de tamanho
    const v = d.dims.vao; if (!v) { g.add(eg); return g; }
    eg.updateMatrixWorld(true);
    eg.traverse((o) => {
      if (!o.isMesh) return; const q = o.geometry, p = q.attributes.position, I = q.index, n = I ? I.count : p.count, sep = { base: [], tv: [], nichos: [] }, c = new THREE.Vector3();
      for (let i = 0; i < n; i += 3) { const id = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k)); c.set(0, 0, 0); for (const k of id) c.add(new THREE.Vector3().fromBufferAttribute(p, k)); c.divideScalar(3).applyMatrix4(o.matrixWorld); sep[c.y < 1.1 ? 'base' : c.x < -0.275 ? 'tv' : 'nichos'].push(...id); }
      for (const [k, idx] of Object.entries(sep)) { if (!idx.length) continue; const gg = new THREE.BufferGeometry(); for (const [a, b] of Object.entries(q.attributes)) gg.setAttribute(a, b.clone()); gg.setIndex(idx); const m = new THREE.Mesh(gg.toNonIndexed(), o.material); m.applyMatrix4(o.matrixWorld); m.position.x += v[k]; m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.name = k; g.add(m); }
    });
    return g;
  }
  // TV à esquerda
  const tv = group('tv');
  tv.add(rbox(1.0, 0.58, 0.05, 0.008, MAT.plasticoGrafite(), {}));
  tv.add(plane(0.97, 0.55, MAT.tela(), { z: 0.026 }));
  tv.position.set(-w / 2 + 0.55, y0 + 0.45, 0.06); g.add(tv);
  // nichos à direita
  const sx = -w / 2 + 1.2, sw = w - 1.2;
  for (let r = 0; r < 3; r++) g.add(box(sw, 0.025, 0.3, wood, { x: sx + sw / 2, y: y0 + r * 0.42, z: 0.15 }));
  for (let c = 0; c <= 2; c++) g.add(box(0.025, 0.84, 0.3, wood, { x: sx + c * (sw / 2), y: y0 + 0.42, z: 0.15 }));
  const r = rng(5);
  for (let rr = 0; rr < 2; rr++) for (let k = 0; k < 7; k++) {
    if (r() < 0.3) continue;
    const bw = 0.03 + r() * 0.03, bh = 0.2 + r() * 0.1;
    g.add(boxB(bw, bh, 0.2, std('livro' + ((k + rr) % 5), { color: [0x7a2b1d, 0x22303f, 0xc9b98f, 0x2d5131, 0x8a8478][(k + rr) % 5], roughness: 0.7 }), { x: sx + 0.06 + k * 0.07 + (rr ? sw / 2 : 0), y: y0 + 0.013 + rr * 0.42, z: 0.16 }));
  }
  // objetos decorativos
  g.add(sphere(0.06, phys('dec1', { color: 0xd8d4cc, roughness: 0.3, clearcoat: 0.6 }), { x: sx + sw - 0.25, y: y0 + 0.07, z: 0.15 }));
  const vs = lathe([[0, 0], [0.05, 0], [0.06, 0.1], [0.03, 0.2], [0, 0.2]], phys('dec2', { color: 0x6a4b33, roughness: 0.35, clearcoat: 0.5 }), { seg: 14 });
  vs.position.set(sx + sw - 0.3, y0 + 0.43, 0.15); g.add(vs);
  // armário aéreo baixo (madeira) sob a estante
  g.add(boxB(w, 0.4, 0.35, wood, { y: y0 - 0.5, z: 0.175 }));
  mergeChildren(g, { deep: true });
  return g;
}

// Tapete capacho (porta da Diretoria — …1167 t=3,5)
export function tapete(d) {
  const { w = 0.9, d: dd = 0.55 } = d.dims;
  const t = signTexture('capacho', 128, 64, (c, W, Hh) => { c.fillStyle = '#4b3a2a'; c.fillRect(0, 0, W, Hh); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${90 + (i % 40)},${70 + (i % 30)},${50 + (i % 20)},0.6)`; c.fillRect((i * 37) % W, (i * 17) % Hh, 1, 2); } });
  const g = group('tapete');
  const glb = w === 0.85 && dd === 0.5 && escPart('escB', 'tapete');   // Blender: borda de borracha + área de fibra
  if (glb) { g.add(glb); return g; }
  g.add(rbox(w, 0.012, dd, 0.005, new THREE.MeshStandardMaterial({ map: t, roughness: 1 }), { y: 0.006 }));
  return g;
}

// Janela alta de alumínio preto (parede externa — …1167 t=11,5)
export function janela_alta(d) {
  const { w = 1.0, h = 0.9, y0 = 1.5 } = d.dims;
  const g = group('janela');
  const jg = w === 1.0 && h === 0.9 && y0 === 1.45 && escPart('escD', 'janela_alta');   // Blender: perfis, baguetes, vidro fumê, peitoril, fecho
  if (jg) { g.add(jg); return g; }
  const fr = M('metal_preto'), t = 0.04;
  for (const [x, y, ww, hh] of [[0, y0, w, t], [0, y0 + h, w, t], [-w / 2, y0 + h / 2, t, h], [w / 2, y0 + h / 2, t, h], [0, y0 + h / 2, t * 0.6, h]]) g.add(box(ww, hh, 0.06, fr, { x, y }));
  g.add(box(w, h, 0.008, M('vidro_fume'), { y: y0 + h / 2 }));
  g.add(box(w + 0.1, 0.03, 0.2, M('granito_preto'), { y: y0 - 0.02, z: 0.06 }));
  return g;
}

// Banheiro da Diretoria: vaso preto, bancada branca com cuba de apoio preta,
// torneira alta, espelho, vasos decorativos (vídeo …1167 t=13,5–16)
export function wc_diretoria(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const g = group('wc_diretoria');
  const L = (x, z) => [x - d.pos[0], z - d.pos[2]];
  // vaso sanitário preto com caixa acoplada
  const vaso = group('vaso_preto');
  const lp = MAT.louçaPreta();
  const glbOk = x0 === 12.9 && x1 === 15 && z0 === -9.8 && z1 === -7.4 && d.pos[0] === 13.95 && d.pos[2] === -8.6;
  const vg = glbOk && escPart('escD', 'wc_dir_vaso');   // Blender: bacia, assento, caixa acoplada e botão
  if (vg) vaso.add(vg);
  else {
  vaso.add(loft([[0, 0.12, 0.17, 0, 0.02, 2.6], [0.18, 0.15, 0.2, 0, 0.0, 2.4], [0.36, 0.19, 0.25, 0, 0.0, 2.2], [0.4, 0.185, 0.245, 0, 0, 2.2]], lp, { axis: 'y', radial: 28, sub: 3 }));
  vaso.add(loft([[0.405, 0.18, 0.24, 0, 0, 2.2], [0.425, 0.18, 0.24, 0, 0, 2.2]], lp, { axis: 'y', radial: 28, sub: 1 }));
  vaso.add(rbox(0.38, 0.38, 0.17, 0.03, lp, { y: 0.6, z: -0.27 }));
  vaso.add(cyl(0.025, 0.025, 0.012, M('cromado'), { y: 0.795, z: -0.27, seg: 14 }));
  }
  const [vx, vz] = L(x0 + 0.5, z0 + 0.42);
  vaso.position.set(vx, 0, vz);
  g.add(vaso);
  ctx.collider(g, 0.42, 0.8, 0.7, vx, 0.4, vz);
  // bancada branca suspensa ao longo da parede leste com cuba preta de apoio
  const bw = Math.min(1.4, z1 - z0 - 0.3);
  const [bx, bz] = L(x1 - 0.33, (z0 + z1) / 2 + 0.2);
  const banc = group('bancada');
  const bg = glbOk && escPart('escD', 'wc_dir_bancada');   // Blender: bancada, cuba preta, torneira alta, espelho emoldurado, rolos, bandeja, plantinha
  if (bg) {
    banc.add(bg);
    const glass = phys('vidro_dec', { color: 0xe8efe6, roughness: 0.05, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.55 });
    for (let i = 0; i < 2; i++) { const vv = lathe([[0, 0], [0.035, 0], [0.04, 0.05], [0.015, 0.18 + i * 0.06], [0.02, 0.22 + i * 0.06], [0, 0.22 + i * 0.06]], glass, { seg: 14 }); vv.position.set(0.02 + i * 0.07, 0.88, bw / 2 - 0.22); banc.add(vv); }
  } else {
  banc.add(boxB(0.5, 0.12, bw, MAT.bancadaBranca(), { y: 0.8 }));
  banc.add(lathe([[0, 0.002], [0.17, 0.0], [0.2, 0.12], [0.19, 0.125], [0.16, 0.012], [0, 0.012]], lp, { seg: 28, y: 0.92 }));
  banc.add(tube([[0.2, 0.92, 0], [0.2, 1.2, 0], [0.12, 1.22, 0], [0.08, 1.15, 0]], 0.012, M('cromado'), { seg: 16, radial: 8 }));
  banc.add(box(0.012, 0.9, bw - 0.1, M('espelho'), { x: 0.245, y: 1.55 }));
  banc.add(box(0.03, 0.95, bw - 0.05, MAT.madeiraLaca(), { x: 0.255, y: 1.55 }));
  // rolos de papel, bandeja com vasos de vidro e plantinha
  for (let i = 0; i < 2; i++) banc.add(cyl(0.055, 0.055, 0.1, MAT.papel(), { x: 0.05, y: 0.91, z: -bw / 2 + 0.1 + i * 0.13, seg: 16 }));
  banc.add(rbox(0.28, 0.02, 0.18, 0.01, MAT.plasticoFosco(), { x: 0.05, y: 0.87, z: bw / 2 - 0.2 }));
  const glass = phys('vidro_dec', { color: 0xe8efe6, roughness: 0.05, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 2; i++) { const vv = lathe([[0, 0], [0.035, 0], [0.04, 0.05], [0.015, 0.18 + i * 0.06], [0.02, 0.22 + i * 0.06], [0, 0.22 + i * 0.06]], glass, { seg: 14 }); vv.position.set(0.02 + i * 0.07, 0.88, bw / 2 - 0.22); banc.add(vv); }
  const pv = cyl(0.07, 0.06, 0.12, MAT.louçaBranca(), { x: 0.0, y: 0.32, z: 0, seg: 16 }); banc.add(pv);
  for (let i = 0; i < 14; i++) banc.add(sphere(0.05, std('folha_wc', { color: 0x2f5d2a, roughness: 0.8 }), { x: Math.cos(i) * 0.08, y: 0.42 + (i % 3) * 0.04, z: Math.sin(i * 1.7) * 0.08, seg: 6, sy: 0.6 }));
  }
  banc.position.set(bx, 0, bz);
  g.add(banc);
  ctx.collider(g, 0.5, 0.9, bw, bx, 0.45, bz);
  // tapete vermelho (…1167 t=15,5) e lixeira inox
  const [tx, tz] = L(x0 + 0.95, z0 + 0.7);
  g.add(rbox(0.6, 0.01, 0.4, 0.04, std('tapete_vermelho', { color: 0xa0141c, roughness: 1 }), { x: tx, y: 0.005, z: tz }));
  g.add(cyl(0.11, 0.1, 0.3, M('inox'), { x: L(x0 + 0.95, 0)[0], y: 0.15, z: L(0, z0 + 0.2)[1], seg: 18 }));
  mergeChildren(banc, { deep: true });
  return g;
}

// Sala do arquivo (atrás da porta marrom da Sala de apoio — …1166 t=9,5–16):
// estantes com pastas AZ, mesa com monitor em braço articulado.
export function arquivo_sala(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const g = group('arquivo_sala');
  const L = (x, z) => [x - d.pos[0], z - d.pos[2]];
  const mdf = M('mdf_preto');
  // estantes pretas na parede de fundo (norte), com pastas AZ
  const sw = x1 - x0 - 0.3;
  const [ex, ez] = L((x0 + x1) / 2, z0 + 0.28);
  const est = group('estantes');
  const estG = Math.abs(sw - 2.9) < 1e-6 && escPart('escC', 'arquivo_estantes');   // Blender: prateleiras e montantes com chanfro
  if (estG) est.add(estG);
  else {
    for (let s = 0; s < 4; s++) est.add(boxB(sw, 0.025, 0.36, mdf, { y: 0.05 + s * 0.5 }));
    for (let c = 0; c <= 4; c++) est.add(boxB(0.025, 1.6, 0.36, mdf, { x: -sw / 2 + c * (sw / 4) }));
  }
  const r = rng(19);
  const pastaCols = [0xf2f2f0, 0xc8102e, 0x1d3d7a];
  for (let s = 0; s < 3; s++) for (let k = 0; k < Math.floor(sw / 0.08) - 2; k++) {
    if (r() < 0.12) continue;
    const b = binderAZ(pastaCols[(k + s) % 3 === 0 ? 0 : (k % 5 === 0 ? 1 : (k + s) % 3)]);
    b.position.set(-sw / 2 + 0.07 + k * 0.08, 0.063 + s * 0.5, 0.02);
    if (r() < 0.15) { b.rotation.z = 0.12; b.position.y += 0.005; }
    est.add(b);
  }
  est.position.set(ex, 0, ez);
  mergeChildren(est, { deep: true });
  g.add(est);
  ctx.collider(g, sw, 1.6, 0.36, ex, 0.8, ez);
  // mesa de canto com monitor em braço articulado
  const [mx, mz] = L(x1 - 0.45, (z0 + z1) / 2 + 0.25);
  const mesa = group('mesa_arquivo');
  const mesaG = escPart('escC', 'mesa_arquivo');   // Blender: tampo, painéis, braço articulado com grampo e articulações
  if (mesaG) mesa.add(mesaG);
  else {
    mesa.add(boxB(0.7, 0.03, 1.2, M('madeira_carvalho'), { y: 0.72 }));
    for (const s of [-1, 1]) mesa.add(boxB(0.66, 0.72, 0.025, mdf, { z: s * 0.58 }));
    const arm = group('braco');
    arm.add(cyl(0.012, 0.012, 0.35, MAT.metalEscuro(), { x: 0.3, y: 0.92, z: 0, seg: 10 }));
    arm.add(tube([[0.3, 1.08, 0], [0.15, 1.1, 0.05], [0.05, 1.05, 0.05]], 0.012, MAT.metalEscuro(), { seg: 10, radial: 6 }));
    mesa.add(arm);
  }
  const mon = deskMonitor(0.48, 0.28); mon.rotation.y = -Math.PI / 2; mon.position.set(0.0, 0.85, 0.05); mesa.add(mon);
  const kb = keyboardDetail(); kb.rotation.y = -Math.PI / 2; kb.position.set(-0.15, 0.75, 0.05); mesa.add(kb);
  mesa.position.set(mx, 0, mz);
  g.add(mesa);
  ctx.collider(g, 0.7, 0.75, 1.2, mx, 0.375, mz);
  const ch = officeChairDetail({}); ch.rotation.y = Math.PI / 2; ch.position.set(mx - 0.6, 0, mz); g.add(ch);
  return g;
}
