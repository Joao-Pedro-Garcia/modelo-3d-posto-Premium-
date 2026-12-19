// =============================================================================
// loja_equip.js — equipamentos DETALHADOS da loja de conveniência / café e PDV.
// Área de liberdade criativa do projeto (interior Shell Select): formas genéricas
// de equipamentos comerciais comuns, sem reproduzir marcas de fabricantes.
// Convenção: frente do equipamento = +Z local, base em y = 0.
// =============================================================================
import * as THREE from 'three';
import { box, rbox, cyl, plane, decal, group, tube, sphere, lathe, mergeChildren } from './helpers.js';
import { M, emissiveFor } from '../core/Materials.js';
import { signTexture } from '../core/Textures.js';
import { assetPart } from '../core/Assets.js';
import { escMats } from './office.js';

const mats = new Map();
const std = (key, o) => mats.get(key) || mats.set(key, new THREE.MeshStandardMaterial(o)).get(key);
const phys = (key, o) => mats.get(key) || mats.set(key, new THREE.MeshPhysicalMaterial(o)).get(key);
const MAT = {
  inoxEscovado: () => std('ix', { color: 0xc4c8cc, roughness: 0.28, metalness: 0.92 }),
  cromo: () => std('cr', { color: 0xf2f4f6, roughness: 0.06, metalness: 1 }),
  preto: () => std('pt', { color: 0x121314, roughness: 0.5, metalness: 0.1 }),
  pretoBrilho: () => phys('pb', { color: 0x0d0e10, roughness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.1 }),
  vermelho: () => phys('vm', { color: 0xc8102e, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.08 }),
  baquelite: () => std('bq', { color: 0x161616, roughness: 0.35 }),
  acrilico: () => phys('ac', { color: 0xffffff, roughness: 0.04, transmission: 0.85, thickness: 0.004, transparent: true, opacity: 0.45, depthWrite: false }),
  grao: () => std('gr', { color: 0x3a2112, roughness: 0.65 }),
  papel: () => std('pa', { color: 0xf7f6f1, roughness: 0.92 }),
  kraft: () => std('kr', { color: 0xa7784a, roughness: 0.95 }),
  grade: () => std('gd', { color: 0x2a2c2f, roughness: 0.5, metalness: 0.6 }),
  borracha: () => std('bo', { color: 0x0b0b0b, roughness: 0.85 }),
  tecla: () => std('tq', { color: 0x2a2c30, roughness: 0.55 }),
  tela: () => std('te', { color: 0x07090c, roughness: 0.1, emissive: 0x1d3a5c, emissiveIntensity: 0.55 }),
};

// Peças do Blender (blender/loja_a.py): lj_* = materiais acima; "*_cor" recebe a cor de cada uso
const LJ = { lj_inox: 'inoxEscovado', lj_cromo: 'cromo', lj_preto: 'preto', lj_preto_brilho: 'pretoBrilho', lj_vermelho: 'vermelho', lj_baquelite: 'baquelite',
  lj_acrilico: 'acrilico', lj_grao: 'grao', lj_papel: 'papel', lj_kraft: 'kraft', lj_grade: 'grade', lj_borracha: 'borracha', lj_tecla: 'tecla' };
export function ljMats(extra = {}) {
  return (n) => {
    if (extra[n]) return extra[n];
    if (LJ[n]) return MAT[LJ[n]]();
    if (n === 'lj_etiqueta') return std('etq_ap', { color: 0xf2f2f2, roughness: 0.6 });
    if (n === 'lj_amarelo') return std('gatilho', { color: 0xf6c400, roughness: 0.4 });
    if (n.startsWith('fk_')) return std('fk' + n, { color: { fk_vermelho: 0xc8102e, fk_amarelo: 0xf6c400, fk_verde: 0x22a24a }[n], roughness: 0.4 });
    if (n.startsWith('sache_')) return std(n, { color: n === 'sache_branco' ? 0xf2f2f2 : 0xd8a35c });
    return escMats(n);
  };
}
export const ljPart = (name, extra) => assetPart('lojaA', name, ljMats(extra));

// ------------------------------------------------------ manômetro (textura) --
const gaugeTex = (label) => signTexture('manometro_' + label, 128, 128, (c, W) => {
  c.fillStyle = '#f4f2ea'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
  c.strokeStyle = '#222'; c.lineWidth = 2;
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * 0.75 + (i / 20) * Math.PI * 1.5, r0 = i % 5 ? 48 : 42;
    c.beginPath(); c.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0); c.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.stroke();
  }
  c.strokeStyle = '#2a9d3a'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 52, Math.PI * 1.35, Math.PI * 1.75); c.stroke();
  c.strokeStyle = '#c8102e'; c.beginPath(); c.arc(64, 64, 52, Math.PI * 2.05, Math.PI * 2.25); c.stroke();
  c.fillStyle = '#222'; c.font = '700 13px sans-serif'; c.textAlign = 'center'; c.fillText(label, 64, 96);
  const a = Math.PI * (label === 'BAR' ? 1.62 : 1.5);
  c.strokeStyle = '#c8102e'; c.lineWidth = 3; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.stroke();
  c.fillStyle = '#111'; c.beginPath(); c.arc(64, 64, 6, 0, 7); c.fill();
});

// =================================================== MÁQUINA DE ESPRESSO ====
// Comercial de 2 grupos (~0,78 × 0,60 × 0,55 m): pés reguláveis, bandeja com
// grelha, área de trabalho recuada, laterais em acrílico vermelho, grupos em
// cromo com porta-filtros de bico duplo, 2 vaporizadores articulados, saída de
// água quente, 2 manômetros, teclados de dose e aquecedor de xícaras com gradil.
export const ESPRESSO = { headZ: 0.28, headY: 0.27, trayY: 0.12, heads: [-0.2, 0.2] };
export function espressoMachine() {
  const g = group('espresso');
  const ix = MAT.inoxEscovado(), cr = MAT.cromo();
  const eg = ljPart('espresso'), eb = ljPart('espresso_corpo');
  if (eg && eb) {
    // Blender: pés, base, bandeja com cuba e grelha, corpo, laterais vermelhas, manômetros, grupos com
    // portafiltros, teclados, vaporizadores com luva, água quente, aquecedor com gradil e xícaras
    g.add(eg); eb.userData.noMerge = true; g.add(eb);
    ['BAR', 'CALD'].forEach((lb, i) => { const x = i ? 0.11 : -0.11; g.add(decal(0.058, 0.058, gaugeTex(lb), { x, y: 0.5, z: 0.1885, rough: 0.15 })); g.add(cyl(0.031, 0.031, 0.003, MAT.acrilico(), { x, y: 0.5, z: 0.19, seg: 24 }).rotateX(Math.PI / 2)); });
    for (const hx of ESPRESSO.heads) g.add(sphere(0.004, emissiveFor('led_cafe', 0x7dffa0, 2.4), { x: hx, y: 0.443, z: 0.178, seg: 8, shadow: false }));
    return { g, body: eb };
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(lathe([[0, 0], [0.024, 0], [0.024, 0.012], [0.016, 0.02], [0.016, 0.06], [0, 0.06]], cr, { seg: 16, x: sx * 0.33, z: sz * 0.21 }));
  g.add(rbox(0.78, 0.05, 0.54, 0.012, MAT.preto(), { y: 0.085 }));
  // bandeja de escoamento com grelha
  g.add(rbox(0.72, 0.026, 0.2, 0.006, ix, { y: 0.107, z: 0.17 }));
  for (let i = 0; i < 34; i++) g.add(box(0.008, 0.002, 0.15, MAT.grade(), { x: -0.33 + i * 0.02, y: 0.1205, z: 0.17, shadow: false }));
  // corpo inferior (fundo da área de trabalho) e corpo superior
  const body = rbox(0.7, 0.26, 0.32, 0.01, ix, { y: 0.24, z: -0.11 });
  body.userData.noMerge = true; g.add(body);
  g.add(rbox(0.7, 0.25, 0.44, 0.012, ix, { y: 0.485, z: -0.05 }));
  // laterais em acrílico vermelho brilhante
  for (const s of [-1, 1]) {
    g.add(rbox(0.035, 0.5, 0.5, 0.014, MAT.vermelho(), { x: s * 0.368, y: 0.36, z: -0.02 }));
    g.add(box(0.002, 0.42, 0.002, cr, { x: s * 0.387, y: 0.36, z: 0.225, shadow: false }));
  }
  // faixa frontal superior (painel de comando)
  g.add(box(0.7, 0.035, 0.008, MAT.vermelho(), { y: 0.588, z: 0.174 }));
  g.add(box(0.7, 0.012, 0.01, cr, { y: 0.366, z: 0.172 }));
  // manômetros (caldeira / bomba)
  ['BAR', 'CALD'].forEach((lb, i) => {
    const x = i ? 0.11 : -0.11;
    g.add(cyl(0.034, 0.034, 0.02, cr, { x, y: 0.5, z: 0.178, seg: 28 }).rotateX(Math.PI / 2));
    g.add(decal(0.058, 0.058, gaugeTex(lb), { x, y: 0.5, z: 0.1885, rough: 0.15 }));
    g.add(cyl(0.031, 0.031, 0.003, MAT.acrilico(), { x, y: 0.5, z: 0.19, seg: 24 }).rotateX(Math.PI / 2));
  });
  // grupos: pescoço, sino cromado, chuveiro, porta-filtro com bico duplo
  const { headZ, headY } = ESPRESSO;
  for (const hx of ESPRESSO.heads) {
    g.add(rbox(0.09, 0.05, 0.12, 0.01, cr, { x: hx, y: 0.345, z: 0.2 }));
    g.add(lathe([[0, 0.3], [0.046, 0.3], [0.05, 0.305], [0.054, 0.32], [0.06, 0.34], [0.064, 0.36], [0.03, 0.372], [0, 0.372]], cr, { seg: 28, x: hx, z: headZ }));
    // portafiltro
    g.add(lathe([[0, headY - 0.018], [0.036, headY - 0.018], [0.043, headY - 0.008], [0.047, headY + 0.012], [0.05, headY + 0.024], [0, headY + 0.024]], cr, { seg: 24, x: hx, z: headZ }));
    for (const ex of [-1, 1]) g.add(cyl(0.012, 0.012, 0.008, cr, { x: hx + ex * 0.04, y: headY + 0.02, z: headZ, seg: 10 }));
    g.add(box(0.03, 0.012, 0.018, cr, { x: hx, y: headY - 0.024, z: headZ }));
    for (const sx of [-1, 1]) g.add(cyl(0.0045, 0.003, 0.022, cr, { x: hx + sx * 0.011, y: headY - 0.04, z: headZ, seg: 10 }));
    const hd = group('cabo');
    hd.add(cyl(0.009, 0.011, 0.05, cr, { y: 0.025, seg: 12 }));
    hd.add(lathe([[0, 0], [0.014, 0], [0.017, 0.03], [0.018, 0.08], [0.016, 0.115], [0.012, 0.125], [0, 0.128]], MAT.baquelite(), { seg: 16, y: 0.05 }));
    hd.rotation.x = Math.PI / 2 - 0.18; hd.position.set(hx, headY + 0.005, headZ + 0.045);
    g.add(hd);
    // teclado de doses (4 teclas + LED) acima do grupo
    g.add(rbox(0.12, 0.034, 0.006, 0.004, MAT.preto(), { x: hx, y: 0.42, z: 0.176 }));
    for (let k = 0; k < 4; k++) g.add(rbox(0.022, 0.022, 0.006, 0.003, k === 3 ? MAT.vermelho() : MAT.tecla(), { x: hx - 0.042 + k * 0.028, y: 0.42, z: 0.18 }));
    g.add(sphere(0.004, emissiveFor('led_cafe', 0x7dffa0, 2.4), { x: hx, y: 0.443, z: 0.178, seg: 8, shadow: false }));
  }
  // vaporizadores (manípulo, junta esférica, haste e ponteira) + água quente
  for (const s of [-1, 1]) {
    const kx = s * 0.305;
    g.add(lathe([[0, 0], [0.022, 0], [0.024, 0.01], [0.02, 0.03], [0.012, 0.04], [0, 0.042]], MAT.baquelite(), { seg: 16, x: kx, y: 0.44, z: 0.175 }).rotateX(0));
    g.children[g.children.length - 1].rotation.x = Math.PI / 2;
    g.add(sphere(0.014, cr, { x: kx, y: 0.355, z: 0.2, seg: 14 }));
    g.add(tube([[kx, 0.355, 0.2], [kx + s * 0.01, 0.33, 0.22], [kx + s * 0.02, 0.24, 0.26], [kx + s * 0.022, 0.17, 0.275]], 0.0055, cr, { seg: 16, radial: 8 }));
    g.add(cyl(0.008, 0.006, 0.02, cr, { x: kx + s * 0.022, y: 0.16, z: 0.275, seg: 10 }));
    g.add(cyl(0.012, 0.012, 0.03, MAT.borracha(), { x: kx + s * 0.012, y: 0.3, z: 0.235, seg: 12 }).rotateX(0.5));
  }
  g.add(lathe([[0, 0], [0.018, 0], [0.02, 0.012], [0.012, 0.03], [0, 0.032]], MAT.baquelite(), { seg: 14, x: 0, y: 0.43, z: 0.175 }));
  g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  g.add(tube([[0, 0.36, 0.19], [0, 0.33, 0.22], [0, 0.26, 0.235]], 0.006, cr, { seg: 10, radial: 8 }));
  // aquecedor de xícaras com gradil cromado
  g.add(box(0.68, 0.012, 0.42, ix, { y: 0.616, z: -0.05 }));
  for (let i = 0; i < 16; i++) g.add(box(0.03, 0.002, 0.36, MAT.grade(), { x: -0.3 + i * 0.04, y: 0.623, z: -0.05, shadow: false }));
  g.add(tube([[-0.34, 0.69, -0.26], [0.34, 0.69, -0.26], [0.34, 0.69, 0.16], [-0.34, 0.69, 0.16]], 0.006, cr, { closed: true, seg: 48, radial: 8 }));
  for (const sx of [-1, 1]) for (const sz of [-0.26, 0.16]) g.add(cyl(0.006, 0.006, 0.07, cr, { x: sx * 0.34, y: 0.655, z: sz, seg: 8 }));
  // xícaras emborcadas
  const cupM = M('louca_branca');
  for (let i = 0; i < 10; i++) {
    const c = lathe([[0, 0.065], [0.024, 0.064], [0.033, 0.04], [0.036, 0.008], [0.037, 0], [0, 0]], cupM, { seg: 16 });
    c.position.set(-0.27 + (i % 5) * 0.135, 0.625, -0.17 + Math.floor(i / 5) * 0.14);
    g.add(c);
  }
  mergeChildren(g);
  return { g, body };
}

// ============================================================== MOEDOR ====
export function grinderDetail() {
  const g = group('moedor');
  const gl = ljPart('moedor'); if (gl) { g.add(gl); return g; }
  g.add(rbox(0.2, 0.05, 0.27, 0.014, MAT.preto(), { y: 0.025 }));
  g.add(rbox(0.12, 0.01, 0.1, 0.004, MAT.grade(), { y: 0.055, z: 0.06 }));
  g.add(rbox(0.17, 0.3, 0.2, 0.03, MAT.pretoBrilho(), { y: 0.2, z: -0.03 }));
  g.add(rbox(0.05, 0.01, 0.12, 0.004, MAT.inoxEscovado(), { x: 0, y: 0.13, z: 0.1 }));
  for (const s of [-1, 1]) g.add(box(0.012, 0.035, 0.06, MAT.inoxEscovado(), { x: s * 0.045, y: 0.15, z: 0.11 }));
  g.add(rbox(0.05, 0.04, 0.06, 0.01, MAT.inoxEscovado(), { y: 0.3, z: 0.09 }));
  g.add(cyl(0.012, 0.012, 0.012, MAT.vermelho(), { x: 0.086, y: 0.26, z: 0.02, seg: 14 }).rotateZ(Math.PI / 2));
  g.add(lathe([[0, 0.35], [0.08, 0.35], [0.082, 0.37], [0.075, 0.4], [0.06, 0.41], [0.035, 0.42], [0, 0.42]], MAT.inoxEscovado(), { seg: 28 }));
  g.add(cyl(0.04, 0.04, 0.012, MAT.cromo(), { y: 0.425, seg: 24 }));
  g.add(lathe([[0.034, 0.43], [0.048, 0.45], [0.088, 0.58], [0.094, 0.6], [0.092, 0.6], [0.086, 0.58], [0.046, 0.45], [0.032, 0.43]], MAT.acrilico(), { seg: 32 }));
  g.add(lathe([[0, 0.43], [0.032, 0.43], [0.044, 0.45], [0.078, 0.545], [0.04, 0.56], [0, 0.565]], MAT.grao(), { seg: 24 }));
  g.add(lathe([[0, 0.6], [0.098, 0.598], [0.1, 0.608], [0.06, 0.62], [0.02, 0.624], [0.018, 0.636], [0, 0.638]], MAT.preto(), { seg: 28 }));
  mergeChildren(g);
  return g;
}

// ======================================================= GARRAFA TÉRMICA ====
// garrafa de pressão (airpot) com bomba, bico e alça
export function airpot(color = 0x1a1a1a) {
  const g = group('garrafa_termica');
  const body = std('ap' + color, { color, roughness: 0.28, metalness: color === 0xb0b4b8 ? 0.85 : 0.35 });
  const gl = ljPart('garrafa_termica', { ap_cor: body }); if (gl) { g.add(gl); return g; }
  g.add(lathe([[0, 0], [0.066, 0], [0.072, 0.012], [0.074, 0.03], [0.074, 0.25], [0.07, 0.275], [0, 0.275]], body, { seg: 28 }));
  g.add(lathe([[0, 0.27], [0.068, 0.27], [0.07, 0.29], [0.06, 0.32], [0.035, 0.34], [0, 0.345]], MAT.preto(), { seg: 24 }));
  g.add(rbox(0.06, 0.02, 0.08, 0.008, MAT.preto(), { y: 0.35, z: -0.01 }));
  g.add(tube([[0, 0.31, 0.04], [0, 0.32, 0.085], [0, 0.29, 0.11]], 0.012, MAT.preto(), { seg: 12, radial: 8 }));
  g.add(tube([[0, 0.29, -0.06], [0, 0.3, -0.12], [0, 0.18, -0.125], [0, 0.08, -0.09], [0, 0.06, -0.072]], 0.011, MAT.preto(), { seg: 24, radial: 8 }));
  g.add(box(0.05, 0.03, 0.002, std('etq_ap', { color: 0xf2f2f2, roughness: 0.6 }), { y: 0.17, z: 0.075, shadow: false }));
  mergeChildren(g);
  return g;
}

// ========================================================= COPO DE CAFÉ ====
// copo de papel com borda enrolada, cinta de papelão e tampa com bico
export function takeawayCup(color = 0xffffff, lidColor = 0x3a2416) {
  const g = group('copo');
  const cm = std('cup' + color, { color, roughness: 0.6 });
  const gl = ljPart('copo_cafe', { copo_cor: cm, tampa_cor: std('lid' + lidColor, { color: lidColor, roughness: 0.45 }) }); if (gl) { g.add(gl); return g; }
  g.add(lathe([[0, 0], [0.029, 0], [0.03, 0.004], [0.042, 0.108], [0.0445, 0.11], [0.044, 0.113], [0.041, 0.111], [0, 0.11]], cm, { seg: 24 }));
  g.add(lathe([[0.0355, 0.03], [0.0395, 0.03], [0.0415, 0.085], [0.0375, 0.085]], MAT.kraft(), { seg: 24 }));
  const lm = std('lid' + lidColor, { color: lidColor, roughness: 0.45 });
  g.add(lathe([[0, 0.12], [0.03, 0.121], [0.039, 0.126], [0.045, 0.124], [0.047, 0.117], [0.046, 0.111], [0.044, 0.111], [0, 0.111]], lm, { seg: 24 }));
  g.add(rbox(0.016, 0.004, 0.006, 0.002, std('sip', { color: 0x050505 }), { y: 0.1255, z: 0.033, shadow: false }));
  mergeChildren(g);
  return g;
}

// ===================================================== PORTA-GUARDANAPO ====
export function napkinDispenser() {
  const g = group('porta_guardanapo');
  const gl = ljPart('porta_guardanapo'); if (gl) { g.add(gl); return g; }
  const sh = new THREE.Shape();
  sh.moveTo(-0.04, 0); sh.lineTo(0.04, 0); sh.lineTo(0.04, 0.085); sh.quadraticCurveTo(0, 0.12, -0.04, 0.085); sh.closePath();
  const sideGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: false });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(sideGeo, MAT.inoxEscovado()); m.rotation.y = Math.PI / 2; m.position.x = s * 0.07 - 0.0015; m.castShadow = true; g.add(m); }
  g.add(rbox(0.15, 0.008, 0.085, 0.003, MAT.inoxEscovado(), { y: 0.004 }));
  for (const s of [-1, 1]) g.add(box(0.14, 0.012, 0.002, MAT.inoxEscovado(), { y: 0.06, z: s * 0.0405 }));
  for (let i = 0; i < 6; i++) g.add(box(0.136, 0.014, 0.074 - (i % 2) * 0.002, MAT.papel(), { y: 0.016 + i * 0.0145 }));
  g.add(box(0.13, 0.002, 0.07, MAT.papel(), { y: 0.105, z: 0.003 }));
  mergeChildren(g);
  return g;
}

// ================================================== IMPRESSORA DE CUPOM ====
export function receiptPrinter() {
  const g = group('impressora_cupom');
  const gl = ljPart('impressora_cupom');
  if (gl) {
    g.add(gl);
    const tx = signTexture('cupom', 64, 128, (c, W, H) => { c.fillStyle = '#fafaf6'; c.fillRect(0, 0, W, H); c.fillStyle = '#555'; for (let i = 0; i < 12; i++) c.fillRect(6, 10 + i * 9, 20 + ((i * 13) % 30), 3); });
    g.add(plane(0.08, 0.08, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, side: THREE.DoubleSide }), { y: 0.135, z: 0.055, rx: -0.6 }));
    g.add(sphere(0.003, emissiveFor('led_imp', 0x6dff9a, 2.4), { x: 0.025, y: 0.1, z: 0.085, seg: 6, shadow: false }));
    return g;
  }
  g.add(rbox(0.145, 0.1, 0.2, 0.018, MAT.preto(), { y: 0.05 }));
  const lid = rbox(0.14, 0.025, 0.13, 0.014, MAT.pretoBrilho(), { y: 0.105, z: -0.03 });
  lid.rotation.x = -0.06; g.add(lid);
  g.add(box(0.09, 0.004, 0.01, MAT.borracha(), { y: 0.106, z: 0.04, shadow: false }));
  const tex = signTexture('cupom', 64, 128, (c, W, H) => { c.fillStyle = '#fafaf6'; c.fillRect(0, 0, W, H); c.fillStyle = '#555'; for (let i = 0; i < 12; i++) c.fillRect(6, 10 + i * 9, 20 + ((i * 13) % 30), 3); });
  const paper = plane(0.08, 0.08, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }), { y: 0.135, z: 0.055, rx: -0.6 });
  g.add(paper);
  g.add(rbox(0.012, 0.008, 0.012, 0.003, MAT.tecla(), { x: 0.045, y: 0.1, z: 0.08 }));
  g.add(sphere(0.003, emissiveFor('led_imp', 0x6dff9a, 2.4), { x: 0.025, y: 0.1, z: 0.085, seg: 6, shadow: false }));
  mergeChildren(g);
  return g;
}

// ===================================================== LEITOR DE CÓDIGO ====
export function barcodeScanner() {
  const g = group('leitor_codigo');
  const gl = ljPart('leitor');
  if (gl) {
    g.add(gl);
    const sc = group('janela'); sc.add(plane(0.05, 0.03, std('janela_leitor', { color: 0x220000, emissive: 0xff2020, emissiveIntensity: 0.6, roughness: 0.1 }), { z: 0.0505 }));
    sc.rotation.x = -0.5; sc.position.set(0, 0.16, 0.01); g.add(sc);
    return g;
  }
  g.add(lathe([[0, 0], [0.05, 0], [0.052, 0.008], [0.03, 0.016], [0.012, 0.02], [0, 0.02]], MAT.preto(), { seg: 24 }));
  g.add(cyl(0.008, 0.01, 0.11, MAT.preto(), { y: 0.07, seg: 12 }));
  const sc = group('pistola');
  sc.add(rbox(0.07, 0.05, 0.1, 0.02, MAT.pretoBrilho(), { y: 0, z: 0 }));
  sc.add(plane(0.05, 0.03, std('janela_leitor', { color: 0x220000, emissive: 0xff2020, emissiveIntensity: 0.6, roughness: 0.1 }), { z: 0.0505 }));
  const grip = rbox(0.035, 0.11, 0.045, 0.015, MAT.preto(), { y: -0.06, z: -0.035 }); grip.rotation.x = 0.35; sc.add(grip);
  sc.add(rbox(0.015, 0.025, 0.012, 0.004, std('gatilho', { color: 0xf6c400, roughness: 0.4 }), { y: -0.03, z: -0.008 }));
  sc.rotation.x = -0.5; sc.position.set(0, 0.16, 0.01);
  g.add(sc);
  const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([0.04 + Math.cos(t * 30) * 0.012, 0.012 + t * 0.002, -0.03 - t * 0.2 + Math.sin(t * 30) * 0.012]); }
  g.add(tube(pts, 0.0025, MAT.preto(), { seg: 80, radial: 4, shadow: false }));
  mergeChildren(g, { deep: true });
  return g;
}

// ================================================== GAVETA DE DINHEIRO ====
export function cashDrawer() {
  const g = group('gaveta_dinheiro');
  const gl = ljPart('gaveta'); if (gl) { g.add(gl); return g; }
  g.add(rbox(0.41, 0.1, 0.42, 0.006, MAT.preto(), { y: 0.05 }));
  g.add(box(0.4, 0.085, 0.012, MAT.pretoBrilho(), { y: 0.05, z: 0.214 }));
  g.add(box(0.12, 0.012, 0.016, MAT.grade(), { y: 0.03, z: 0.222 }));
  g.add(cyl(0.008, 0.008, 0.006, MAT.cromo(), { x: 0.14, y: 0.07, z: 0.222, seg: 12 }).rotateX(Math.PI / 2));
  mergeChildren(g);
  return g;
}

// ================================================= MAQUININHA DE CARTÃO ====
// terminal POS com bobina, visor e teclado numérico (frente = +Z: teclas)
export function cardTerminal(color = 0x1f2a36) {
  const g = group('maquininha');
  const bm = std('pos' + color, { color, roughness: 0.42 });
  const gl = ljPart('maquininha', { pos_cor: bm });
  if (gl) { g.add(gl); g.add(plane(0.058, 0.048, MAT.tela(), { y: 0.0275, z: -0.012, rx: -Math.PI / 2 })); return g; }
  g.add(rbox(0.078, 0.026, 0.17, 0.012, bm, { y: 0.013 }));
  g.add(cyl(0.03, 0.03, 0.078, bm, { y: 0.026, z: -0.06, seg: 20 }).rotateZ(Math.PI / 2));
  g.add(box(0.05, 0.002, 0.004, MAT.borracha(), { y: 0.055, z: -0.075, shadow: false }));
  g.add(box(0.045, 0.001, 0.02, MAT.papel(), { y: 0.058, z: -0.088, shadow: false }));
  g.add(plane(0.058, 0.048, MAT.tela(), { y: 0.0265, z: -0.012, rx: -Math.PI / 2 }));
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) g.add(rbox(0.016, 0.004, 0.01, 0.002, MAT.tecla(), { x: -0.02 + k * 0.02, y: 0.027, z: 0.022 + r * 0.013 }));
  [0xc8102e, 0xf6c400, 0x22a24a].forEach((c, k) => g.add(rbox(0.016, 0.004, 0.01, 0.002, std('fk' + c, { color: c, roughness: 0.4 }), { x: -0.02 + k * 0.02, y: 0.027, z: 0.074 })));
  g.add(box(0.06, 0.004, 0.004, MAT.borracha(), { y: 0.016, z: 0.086, shadow: false }));
  mergeChildren(g);
  return g;
}

// ================================================ DISPLAY DE BALAS/CHICLETES ==
// caixa-display de papelão impressa (aba frontal com arte genérica, sem marca)
// com pacotinhos individuais dentro (instanciados)
const SWEETS = [
  ['MENTA', '#1e6ad8', '#bfe3ff'], ['FRUTAS', '#c8102e', '#ffd34d'], ['HORTELÃ', '#22a24a', '#e8ffe0'],
  ['LIMÃO', '#f6c400', '#3a8a1a'], ['UVA', '#8b2fc9', '#f0d8ff'], ['LARANJA', '#ff7a00', '#fff1d6'],
];
const _wrapGeo = (() => { const g2 = new THREE.BoxGeometry(0.022, 0.012, 0.05); g2.translate(0, 0.006, 0); return g2; })();
export function sweetsDisplay(kind = 0) {
  const [name, c1, c2] = SWEETS[kind % SWEETS.length];
  const g = group('display_balas');
  const card = std('card' + kind, { color: new THREE.Color(c1), roughness: 0.8 });
  const W = 0.115, D = 0.1, H = 0.06;
  const gl = ljPart('display_balas', { card_cor: card });   // Blender: caixa com abas e orelhas de dobra
  if (gl) g.add(gl);
  else {
    g.add(box(W, 0.004, D, card, { y: 0.002 }));
    for (const s of [-1, 1]) g.add(box(0.003, H, D, card, { x: s * (W / 2 - 0.0015), y: H / 2 }));
    g.add(box(W, H, 0.003, card, { y: H / 2, z: -D / 2 + 0.0015 }));
  }
  // aba traseira alta com arte
  const tex = signTexture('balas_' + kind, 128, 96, (c, Wd, Hh) => {
    c.fillStyle = c1; c.fillRect(0, 0, Wd, Hh);
    c.fillStyle = c2; c.beginPath(); c.ellipse(Wd / 2, Hh * 0.45, 52, 26, -0.15, 0, 7); c.fill();
    c.fillStyle = c1; c.font = '900 19px sans-serif'; c.textAlign = 'center'; c.fillText(name, Wd / 2, Hh * 0.52);
    c.fillStyle = '#fff'; c.font = '700 11px sans-serif'; c.fillText('sem açúcar', Wd / 2, Hh - 10);
  });
  if (!gl) g.add(box(W, 0.085, 0.003, card, { y: H + 0.04, z: -D / 2 + 0.0015 }));
  g.add(decal(W - 0.006, 0.08, tex, { y: H + 0.04, z: -D / 2 + 0.0035 }));
  // aba frontal baixa com arte
  if (!gl) g.add(box(W, 0.03, 0.003, card, { y: 0.015, z: D / 2 - 0.0015 }));
  g.add(decal(W - 0.006, 0.026, tex, { y: 0.016, z: D / 2 + 0.0002 }));
  // pacotinhos
  const wm = std('wrap' + kind, { color: new THREE.Color(c2).lerp(new THREE.Color(c1), 0.35), roughness: 0.3, metalness: 0.25 });
  const inst = new THREE.InstancedMesh(_wrapGeo, wm, 12);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 12; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    m4.compose(v.set(-0.04 + col * 0.027, 0.004 + row * 0.012, -0.01 + (row % 2) * 0.012), q.setFromEuler(e.set(-0.5, 0, (i % 3 - 1) * 0.06)), sc);
    inst.setMatrixAt(i, m4);
  }
  inst.castShadow = true;
  g.add(inst);
  return g;
}
