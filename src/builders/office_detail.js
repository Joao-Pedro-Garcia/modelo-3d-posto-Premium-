// =============================================================================
// office_detail.js — versões DETALHADAS de peças do Escritório / Sala de apoio /
// Arquivo, modeladas pelos quadros do vídeo …1165 (t = 0–16 s) e …1166.
// Sobrepõe (mesmo nome de tipo) as versões simples de furniture.js:
//   ar_condicionado · quadro_eletrico · rack_rede · armario_aereo ·
//   bancada_trabalho · quadros_docs
// Também exporta binderAZ() (pasta AZ) usada nas estantes.
// Nenhuma marca de fabricante é reproduzida.
// =============================================================================
import * as THREE from 'three';
import { box, boxB, rbox, cyl, plane, decal, group, tube, sphere, mergeChildren } from './helpers.js';
import { M, Msized, emissiveFor } from '../core/Materials.js';
import { signTexture } from '../core/Textures.js';
import * as G from './graphics.js';
import { workstation, deskPhone, addingMachine, paperStackDetail, escPart, escMats, smallPart, pen } from './office.js';
import { assetPart } from '../core/Assets.js';

const mats = new Map();
const std = (key, o) => mats.get(key) || mats.set(key, new THREE.MeshStandardMaterial(o)).get(key);
const phys = (key, o) => mats.get(key) || mats.set(key, new THREE.MeshPhysicalMaterial(o)).get(key);
const MAT = {
  brancoSplit: () => phys('bs', { color: 0xf3f4f2, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  cinzaGrade: () => std('cg', { color: 0xd4d6d4, roughness: 0.55 }),
  fendaEscura: () => std('fe', { color: 0x2a2c2e, roughness: 0.7 }),
  aletas: () => std('al', { color: 0xe6e7e5, roughness: 0.4 }),
  isolante: () => std('is', { color: 0xeeeeea, roughness: 0.85 }),
  rackPreto: () => std('rp', { color: 0x16171a, roughness: 0.45, metalness: 0.55 }),
  rackCinza: () => std('rc', { color: 0x3a3d42, roughness: 0.4, metalness: 0.6 }),
  porta: () => std('pr', { color: 0x050505, roughness: 0.6 }),
  vidroFume: () => phys('vf', { color: 0x1a1d20, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.42, clearcoat: 1, depthWrite: false }),
  vidroQuadro: () => phys('vq', { color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false }),
  cromo: () => std('cr', { color: 0xe8eaec, roughness: 0.12, metalness: 1 }),
  aluminio: () => std('alu', { color: 0xb9bcbf, roughness: 0.3, metalness: 0.9 }),
  borracha: () => std('bo', { color: 0x0d0d0d, roughness: 0.85 }),
  caboAzul: () => std('cb', { color: 0x2c64c8, roughness: 0.5 }),
  caboCinza: () => std('cc', { color: 0x8a8d90, roughness: 0.5 }),
  caboPreto: () => std('cp', { color: 0x151515, roughness: 0.5 }),
  papelBranco: () => std('pb', { color: 0xf8f8f4, roughness: 0.9 }),
  metalBranco: () => phys('mb', { color: 0xeeeeea, roughness: 0.35, clearcoat: 0.3 }),
};

// ============================================================ PASTA AZ ====
// lombada voltada para +Z, base em y = 0: capas de papelão plastificado,
// lombada com etiqueta e furo de dedo com anel metálico.
const azLabel = () => signTexture('etiqueta_az', 64, 160, (c, W, H) => {
  c.fillStyle = '#fbfbf7'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#222'; c.lineWidth = 2; c.strokeRect(2, 2, W - 4, H - 4);
  c.fillStyle = '#333'; for (let i = 0; i < 7; i++) c.fillRect(8, 16 + i * 18, 20 + ((i * 17) % 28), 4);
});
export function binderAZ(color = 0x1d3d7a, { w = 0.075, h = 0.32, d = 0.285 } = {}) {
  const g = group('pasta_az');
  const cm = std('az' + color, { color, roughness: 0.55 });
  // Blender (blender/escritorio_c.py): capas, bloco de papel, lombada, anel e furo de dedo
  const glb = w === 0.075 && d === 0.285 && assetPart('escC', 'pasta_az', (n) => (n === 'az_cor' ? cm : escMats(n)));
  if (glb) {
    glb.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    glb.scale.y = h / 0.32; g.add(glb);
    g.add(decal(w * 0.66, h * 0.42, azLabel(), { y: h * 0.62, z: d / 2 + 0.0005, rough: 0.8 }));
    return g;
  }
  for (const s of [-1, 1]) g.add(box(0.003, h, d, cm, { x: s * (w / 2 - 0.0015), y: h / 2, shadow: false }));
  g.add(box(w - 0.006, h - 0.012, d - 0.012, MAT.papelBranco(), { y: h / 2, z: -0.004, shadow: false }));
  g.add(rbox(w, h, 0.006, 0.002, cm, { y: h / 2, z: d / 2 - 0.003 }));
  g.add(decal(w * 0.66, h * 0.42, azLabel(), { y: h * 0.62, z: d / 2 + 0.0005, rough: 0.8 }));
  g.add(cyl(0.015, 0.015, 0.002, MAT.cromo(), { y: h * 0.2, z: d / 2 + 0.0005, seg: 18, shadow: false }).rotateX(Math.PI / 2));
  g.add(cyl(0.012, 0.012, 0.002, MAT.borracha(), { y: h * 0.2, z: d / 2 + 0.0012, seg: 18, shadow: false }).rotateX(Math.PI / 2));
  return g;
}

// ============================================================== SPLIT =====
// Evaporadora de parede (~0,90 × 0,30 × 0,22 m): carcaça com frente abaulada
// (perfil extrudado), grade de admissão no topo, saída inferior com aleta
// direcionadora e palhetas verticais, visor com LEDs, tubulação isolada e dreno.
let _splitGeo = null;
function splitBodyGeo() {
  if (_splitGeo) return _splitGeo;
  const s = new THREE.Shape();
  s.moveTo(0, -0.125); s.lineTo(0, 0.15); s.lineTo(0.17, 0.15);
  s.quadraticCurveTo(0.226, 0.146, 0.226, 0.085);
  s.lineTo(0.222, -0.05); s.quadraticCurveTo(0.218, -0.098, 0.185, -0.108);
  s.lineTo(0.07, -0.15); s.lineTo(0.02, -0.15); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.86, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 10 });
  g.rotateY(-Math.PI / 2); g.translate(0.43, 0, 0);
  _splitGeo = g;
  return g;
}
const SP = { sp_branco: 'brancoSplit', sp_grade: 'cinzaGrade', sp_fenda: 'fendaEscura', sp_aleta: 'aletas', sp_isolante: 'isolante' };
export function ar_condicionado() {
  const g = group('split');
  // Blender (blender/escritorio_a.py): carcaça extrudada, grade de admissão e boca vazadas,
  // palhetas, aleta, visor, tubulação isolada com fita e dreno. LEDs continuam aqui.
  const glb = assetPart('escA', 'split', (n) => (SP[n] ? MAT[SP[n]]() : n === 'sp_dreno' ? std('dreno', { color: 0xbfc4c8, roughness: 0.4 }) : n === 'sp_visor' ? std('visor_split', { color: 0x1a1c1e, roughness: 0.15 }) : M(n)));
  if (glb) {
    g.add(glb);
    [0x7fd4ff, 0x7fd4ff, 0x9cff9c].forEach((c, i) => g.add(sphere(0.0025, emissiveFor('led_split' + i, c, 2.2), { x: 0.275 + i * 0.022, y: 0.0, z: 0.2415, seg: 6, shadow: false })));
    mergeChildren(g);
    return g;
  }
  const body = new THREE.Mesh(splitBodyGeo(), MAT.brancoSplit()); body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  // linha de partição do painel frontal e frisos
  g.add(box(0.86, 0.003, 0.004, MAT.cinzaGrade(), { y: -0.045, z: 0.224, shadow: false }));
  // grade de admissão (topo)
  for (let i = 0; i < 40; i++) g.add(box(0.012, 0.003, 0.13, MAT.fendaEscura(), { x: -0.41 + i * 0.021, y: 0.151, z: 0.09, shadow: false }));
  // boca de saída: rebaixo escuro, palhetas verticais e aleta horizontal
  const mouth = box(0.8, 0.012, 0.11, MAT.fendaEscura(), { y: -0.131, z: 0.125, shadow: false });
  mouth.rotation.x = -0.33; g.add(mouth);
  for (let i = 0; i < 18; i++) g.add(box(0.003, 0.03, 0.06, MAT.aletas(), { x: -0.38 + i * 0.045, y: -0.125, z: 0.13, shadow: false }));
  const flap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.8, 24, 1, true, Math.PI * 0.05, Math.PI * 0.32), MAT.brancoSplit());
  flap.material.side = THREE.DoubleSide; flap.rotation.z = Math.PI / 2; flap.position.set(0, -0.06, 0.12); g.add(flap);
  // visor com LEDs e receptor IR
  g.add(rbox(0.09, 0.022, 0.004, 0.006, std('visor_split', { color: 0x1a1c1e, roughness: 0.15 }), { x: 0.3, y: 0.0, z: 0.229, shadow: false }));
  [0x7fd4ff, 0x7fd4ff, 0x9cff9c].forEach((c, i) => g.add(sphere(0.0025, emissiveFor('led_split' + i, c, 2.2), { x: 0.275 + i * 0.022, y: 0.0, z: 0.232, seg: 6, shadow: false })));
  // tubulação isolada e dreno saindo pela lateral esquerda e entrando na parede
  g.add(tube([[-0.42, -0.05, 0.06], [-0.47, -0.055, 0.05], [-0.49, -0.06, 0.02], [-0.49, -0.06, -0.02]], 0.022, MAT.isolante(), { seg: 16, radial: 10 }));
  g.add(tube([[-0.42, -0.1, 0.09], [-0.46, -0.11, 0.08], [-0.47, -0.115, 0.04], [-0.47, -0.115, -0.02]], 0.008, std('dreno', { color: 0xbfc4c8, roughness: 0.4 }), { seg: 14, radial: 6 }));
  g.add(cyl(0.04, 0.04, 0.008, MAT.isolante(), { x: -0.485, y: -0.075, z: 0.002, seg: 18 }).rotateX(Math.PI / 2));
  mergeChildren(g);
  return g;
}

// ===================================================== QUADRO ELÉTRICO =====
// quadro de sobrepor em chapa pintada: caixa com cantos arredondados, porta com
// folga, 2 dobradiças, fecho de lingueta com fenda, plaqueta e avisos acima.
export function quadro_eletrico() {
  const g = group('quadro_eletrico');
  const glb = escPart('escB', 'quadro_eletrico');   // Blender: caixa, porta, dobradiças, fecho, prensa-cabos
  if (glb) g.add(glb);
  else {
    g.add(rbox(0.36, 0.46, 0.085, 0.01, MAT.metalBranco(), { z: 0.0425 }));
    g.add(rbox(0.34, 0.44, 0.012, 0.006, MAT.metalBranco(), { z: 0.091 }));
    g.add(box(0.338, 0.002, 0.002, MAT.fendaEscura(), { y: 0.221, z: 0.098, shadow: false }));
    for (const y of [-0.15, 0.15]) g.add(cyl(0.006, 0.006, 0.05, MAT.aluminio(), { x: -0.172, y, z: 0.092, seg: 10 }));
    g.add(cyl(0.016, 0.016, 0.01, MAT.cromo(), { x: 0.14, y: 0, z: 0.1, seg: 18 }).rotateX(Math.PI / 2));
    g.add(box(0.016, 0.003, 0.003, MAT.fendaEscura(), { x: 0.14, y: 0, z: 0.106, shadow: false }));
  }
  g.add(decal(0.11, 0.035, signTexture('plaqueta_qd', 128, 40, (c, W, H) => { c.fillStyle = '#fafafa'; c.fillRect(0, 0, W, H); c.strokeStyle = '#222'; c.strokeRect(1, 1, W - 2, H - 2); c.fillStyle = '#111'; c.font = '700 16px sans-serif'; c.fillText('QD-ILUM 01', 12, 26); }), { y: 0.16, z: 0.098 }));
  const shock = signTexture('raio_qd', 64, 64, (c, W) => { c.fillStyle = '#f5c400'; c.beginPath(); c.moveTo(W / 2, 4); c.lineTo(W - 4, W - 6); c.lineTo(4, W - 6); c.closePath(); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#111'; c.beginPath(); c.moveTo(36, 18); c.lineTo(24, 38); c.lineTo(33, 38); c.lineTo(27, 54); c.lineTo(42, 32); c.lineTo(33, 32); c.closePath(); c.fill(); });
  g.add(decal(0.07, 0.07, shock, { y: 0.05, z: 0.098, transparent: true }));
  // avisos na parede acima (vídeo …1165 t = 5 s)
  g.add(decal(0.2, 0.3, G.noticeTex('quadro_ilum', 'QUADRO DE', ['ILUMINAÇÃO'], { accent: '#c8102e', w: 128, h: 190 }), { y: 0.45, z: 0.0012, plate: 0.0008 }));
  g.add(decal(0.14, 0.14, shock, { y: 0.75, z: 0.002, transparent: true }));
  mergeChildren(g);
  return g;
}

// ============================================================ RACK =========
// rack de parede 6U (~0,55 × 0,50 × 0,45 m): estrutura com montantes, laterais
// com venezianas, porta de vidro fumê com moldura e fechadura; dentro: patch
// panel 24 portas, organizador de cabos, switch 24 portas com LEDs, patch cords,
// bandeja com DVR, régua de tomadas; feixe de cabos descendo em canaleta.
export function rack_rede() {
  const g = group('rack');
  const W = 0.55, H = 0.5, D = 0.45, rp = MAT.rackPreto();
  // Blender: laterais com venezianas vazadas, montantes furados, patch panel, organizador, switch,
  // patch cords, DVR, régua, porta com vidro fumê, modem com antenas, cabos e canaleta. LEDs aqui.
  const glb = escPart('escC', 'rack_rede');
  if (glb) {
    g.add(glb);
    const fz = 0.16;
    for (let p = 0; p < 24; p++) { const x = -0.19 + (p % 12) * 0.03, y = p < 12 ? 0.318 : 0.302; if (p % 3 !== 2) g.add(box(0.003, 0.003, 0.002, emissiveFor('led_sw' + (p % 2), p % 2 ? 0x39ff7a : 0xffb020, 2.6), { x: x + 0.008, y: y + 0.008, z: fz + 0.004, shadow: false })); }
    for (let i = 0; i < 5; i++) g.add(box(0.004, 0.004, 0.002, emissiveFor('led_dvr' + (i % 2), i === 0 ? 0x4aa3ff : 0x39ff7a, 2.4), { x: -0.16 + i * 0.015, y: 0.245, z: 0.141, shadow: false }));
    g.add(box(0.016, 0.014, 0.004, emissiveFor('led_regua', 0xff3030, 2.2), { x: 0.21, y: 0.06, z: 0.152, shadow: false }));
    mergeChildren(g);
    return g;
  }
  g.add(box(W, 0.02, D, rp, { y: 0.01 }), box(W, 0.02, D, rp, { y: H - 0.01 }), box(W, H, 0.015, rp, { y: H / 2, z: -D / 2 + 0.0075 }));
  for (const sx of [-1, 1]) {
    g.add(box(0.012, H - 0.04, D - 0.05, rp, { x: sx * (W / 2 - 0.006), y: H / 2, z: 0.01 }));
    for (let i = 0; i < 6; i++) g.add(box(0.004, 0.012, 0.22, MAT.fendaEscura(), { x: sx * (W / 2 + 0.001), y: 0.12 + i * 0.05, z: 0.02, shadow: false }));
    for (const sz of [-1, 1]) g.add(box(0.03, H - 0.04, 0.02, rp, { x: sx * (W / 2 - 0.04), y: H / 2, z: sz * 0.15 }));
  }
  // equipamentos (frente em z ≈ 0,16)
  const fz = 0.16;
  const eq = (y, h, m) => g.add(box(0.48, h, 0.28, m, { y, z: fz - 0.14 }));
  // patch panel
  eq(0.43, 0.044, MAT.rackCinza());
  for (let p = 0; p < 24; p++) g.add(box(0.012, 0.01, 0.004, MAT.porta(), { x: -0.18 + (p % 12) * 0.032, y: p < 12 ? 0.437 : 0.423, z: fz + 0.002, shadow: false }));
  g.add(box(0.4, 0.004, 0.002, MAT.papelBranco(), { y: 0.4485, z: fz + 0.002, shadow: false }));
  // organizador de cabos (argolas)
  eq(0.37, 0.044, MAT.rackPreto());
  for (let i = 0; i < 5; i++) g.add(new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 14, Math.PI), MAT.rackCinza()).translateX(-0.18 + i * 0.09).translateY(0.37).translateZ(fz + 0.012));
  // switch 24 portas com LEDs
  eq(0.31, 0.044, std('sw', { color: 0x2c2f34, roughness: 0.4, metalness: 0.5 }));
  for (let p = 0; p < 24; p++) {
    const x = -0.19 + (p % 12) * 0.03, y = p < 12 ? 0.318 : 0.302;
    g.add(box(0.013, 0.011, 0.004, MAT.porta(), { x, y, z: fz + 0.002, shadow: false }));
    if (p % 3 !== 2) g.add(box(0.003, 0.003, 0.002, emissiveFor('led_sw' + (p % 2), p % 2 ? 0x39ff7a : 0xffb020, 2.6), { x: x + 0.008, y: y + 0.008, z: fz + 0.003, shadow: false }));
  }
  g.add(box(0.03, 0.03, 0.003, std('sw_logo', { color: 0x666a70, roughness: 0.4 }), { x: 0.2, y: 0.31, z: fz + 0.002, shadow: false }));
  // patch cords (azuis) entre patch panel e switch
  for (let i = 0; i < 9; i++) {
    const x0 = -0.18 + i * 0.032, x1 = -0.19 + i * 0.03;
    g.add(tube([[x0, 0.423, fz + 0.006], [x0, 0.415, fz + 0.03], [(x0 + x1) / 2 + 0.01, 0.37, fz + 0.04], [x1, 0.33, fz + 0.03], [x1, 0.318, fz + 0.006]], 0.0028, i % 4 === 3 ? MAT.caboCinza() : MAT.caboAzul(), { seg: 14, radial: 5, shadow: false }));
  }
  // bandeja com DVR
  g.add(box(0.48, 0.006, 0.34, MAT.rackCinza(), { y: 0.205, z: 0.0 }));
  g.add(rbox(0.38, 0.055, 0.28, 0.006, std('dvr', { color: 0x111214, roughness: 0.35 }), { y: 0.236, z: 0.0 }));
  for (let i = 0; i < 5; i++) g.add(box(0.004, 0.004, 0.002, emissiveFor('led_dvr' + (i % 2), i === 0 ? 0x4aa3ff : 0x39ff7a, 2.4), { x: -0.16 + i * 0.015, y: 0.245, z: 0.141, shadow: false }));
  g.add(box(0.12, 0.012, 0.002, MAT.fendaEscura(), { x: 0.1, y: 0.236, z: 0.141, shadow: false }));
  // régua de tomadas
  g.add(box(0.46, 0.044, 0.06, MAT.rackPreto(), { y: 0.06, z: 0.12 }));
  for (let i = 0; i < 8; i++) g.add(cyl(0.011, 0.011, 0.003, std('tomada', { color: 0x222222, roughness: 0.5 }), { x: -0.18 + i * 0.05, y: 0.06, z: 0.151, seg: 14, shadow: false }).rotateX(Math.PI / 2));
  g.add(box(0.016, 0.014, 0.004, emissiveFor('led_regua', 0xff3030, 2.2), { x: 0.21, y: 0.06, z: 0.152, shadow: false }));
  // porta frontal: moldura + vidro fumê + fechadura
  const dz = D / 2 - 0.005;
  for (const [w, h, x, y] of [[W, 0.03, 0, 0.015], [W, 0.03, 0, H - 0.015], [0.03, H, -W / 2 + 0.015, H / 2], [0.03, H, W / 2 - 0.015, H / 2]]) g.add(box(w, h, 0.018, rp, { x, y, z: dz }));
  const glass = plane(W - 0.06, H - 0.06, MAT.vidroFume(), { y: H / 2, z: dz + 0.002 }); glass.renderOrder = 3; glass.userData.noMerge = true; g.add(glass);
  g.add(cyl(0.012, 0.012, 0.015, MAT.cromo(), { x: W / 2 - 0.015, y: H / 2, z: dz + 0.012, seg: 14 }).rotateX(Math.PI / 2));
  // modem amarelo sobre o rack (vídeo …1165 t = 15 s)
  g.add(rbox(0.16, 0.035, 0.12, 0.01, std('modem', { color: 0xf2c200, roughness: 0.4 }), { x: 0.08, y: H + 0.018, z: 0.02 }));
  for (const s of [-1, 1]) g.add(cyl(0.005, 0.006, 0.12, MAT.caboPreto(), { x: 0.08 + s * 0.06, y: H + 0.09, z: -0.03, seg: 8 }));
  // feixe de cabos descendo + canaleta
  [MAT.caboAzul(), MAT.caboCinza(), MAT.caboPreto(), MAT.caboAzul()].forEach((m, i) => g.add(tube([[0.18 + i * 0.012, 0.01, -0.12], [0.2 + i * 0.008, -0.08, -0.19], [0.21 + i * 0.006, -0.25, -0.205]], 0.004, m, { seg: 12, radial: 5, shadow: false })));
  g.add(box(0.06, 1.0, 0.03, MAT.metalBranco(), { x: 0.225, y: -0.75, z: -0.205 }));
  mergeChildren(g);
  return g;
}

// ===================================================== ARMÁRIO AÉREO =======
// Sala de apoio (vídeo …1165 t = 10–14 s): módulos com fileira superior de
// portas pretas basculantes (perfil-puxador de alumínio) e fileira inferior de
// portas de vidro jateado com moldura de alumínio; um módulo em madeira.
export function armario_aereo(d) {
  const { w, h, d: dd } = d.dims;
  const g = group('armario_aereo');
  const mdf = M('mdf_preto');
  const n = Math.max(2, Math.round(w / 0.8)), mw = w / n;
  const yUp = h * 0.42;
  const glb = w === 4.0 && h === 0.75 && dd === 0.38 && escPart('escC', 'armario_aereo');   // Blender: carcaça, basculantes, perfil com canal, molduras, vidro jateado
  if (glb) {
    g.add(glb);
    for (let i = 0; i < n; i++) { const cx = -w / 2 + (i + 0.5) * mw; for (let k = 0; k < 6; k++) { const b = binderAZ([0x1d3d7a, 0xf2f2f0, 0xc8102e, 0x2a2a2a][(i + k) % 4], { h: 0.28 }); b.position.set(cx - mw / 2 + 0.08 + k * 0.085, 0.02, -0.02); g.add(b); } }
    mergeChildren(g, { deep: true });
    return g;
  }
  g.add(boxB(w, 0.018, dd, mdf, { y: 0 }), boxB(w, 0.018, dd, mdf, { y: h - 0.018 }), box(w, h, 0.012, mdf, { y: h / 2, z: -dd / 2 + 0.006 }));
  for (let i = 0; i <= n; i++) g.add(box(0.018, h, dd, mdf, { x: -w / 2 + i * mw + (i === 0 ? 0.009 : i === n ? -0.009 : 0), y: h / 2 }));
  g.add(box(w, 0.018, dd - 0.02, mdf, { y: yUp }));
  const fz = dd / 2 + 0.01;
  const woodIdx = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + (i + 0.5) * mw;
    // porta superior basculante preta + perfil puxador
    g.add(box(mw - 0.006, h - yUp - 0.01, 0.018, Msized('mdf_preto_madeirado', mw, h - yUp, 1.2, Math.PI / 2), { x: cx, y: (yUp + h) / 2, z: fz }));
    g.add(box(mw - 0.02, 0.016, 0.022, MAT.aluminio(), { x: cx, y: yUp + 0.012, z: fz + 0.006 }));
    // fileira inferior: duas folhas por módulo
    for (const s of [-1, 1]) {
      const lx = cx + s * mw / 4, lw = mw / 2 - 0.006, lh = yUp - 0.012;
      if (i === woodIdx) {
        g.add(box(lw, lh, 0.018, Msized('madeira_mel', lw, lh, 0.9), { x: lx, y: lh / 2 + 0.006, z: fz }));
        g.add(box(0.012, 0.12, 0.014, MAT.aluminio(), { x: lx - s * (lw / 2 - 0.03), y: lh * 0.55, z: fz + 0.016 }));
      } else {
        const fr = MAT.aluminio();
        for (const [bw, bh, bx, by] of [[lw, 0.022, lx, 0.017], [lw, 0.022, lx, lh - 0.005], [0.022, lh, lx - lw / 2 + 0.011, lh / 2 + 0.006], [0.022, lh, lx + lw / 2 - 0.011, lh / 2 + 0.006]]) g.add(box(bw, bh, 0.02, fr, { x: bx, y: by, z: fz }));
        g.add(box(lw - 0.04, lh - 0.04, 0.006, M('vidro_jateado'), { x: lx, y: lh / 2 + 0.006, z: fz - 0.002, shadow: false }));
      }
      g.add(cyl(0.006, 0.006, 0.03, MAT.cromo(), { x: lx + s * (lw / 2 - 0.01), y: 0.06, z: fz + 0.012, seg: 8 }));
    }
    // conteúdo atrás do vidro (pastas e caixas, vistas desfocadas)
    for (let k = 0; k < 6; k++) {
      const b = binderAZ([0x1d3d7a, 0xf2f2f0, 0xc8102e, 0x2a2a2a][(i + k) % 4], { h: 0.28 });
      b.position.set(cx - mw / 2 + 0.08 + k * 0.085, 0.02, -0.02); g.add(b);
    }
  }
  mergeChildren(g, { deep: true });
  return g;
}

// ============================================= BANCADA DA SALA DE APOIO ===
// bancada preta corrida com 3 postos completos (monitor, teclado, mouse,
// gabinete sobre o tampo), telefone, calculadora de bobina, papéis, pastas AZ,
// caneca, porta-canetas, passa-cabos e régua de tomadas sob o tampo.
export function bancada_trabalho(d, ctx) {
  const { w, h, d: dd, pcs = 2 } = d.dims;
  const g = group('bancada');
  const mdf = M('mdf_preto');
  const glb = w === 4.0 && h === 0.75 && dd === 0.7 && pcs === 3 && escPart('escC', 'bancada');   // Blender: estrutura, gaveteiro, passa-cabos com tampa, régua de tomadas
  if (glb) g.add(glb);
  else {
  g.add(rbox(w, 0.03, dd, 0.004, mdf, { y: h - 0.015 }));
  for (const x of [-w / 2 + 0.015, w / 2 - 0.47]) g.add(boxB(0.03, h - 0.03, dd - 0.02, mdf, { x }));
  g.add(boxB(w - 0.5, 0.3, 0.018, mdf, { x: -0.25, y: h - 0.33, z: -dd / 2 + 0.08 }));
  // gaveteiro fixo na ponta, com 3 gavetas e puxadores
  g.add(boxB(0.45, h - 0.03, dd - 0.04, mdf, { x: w / 2 - 0.235 }));
  for (let k = 0; k < 3; k++) {
    g.add(box(0.43, 0.21, 0.016, Msized('mdf_preto_madeirado', 0.43, 0.21, 1.2), { x: w / 2 - 0.235, y: 0.13 + k * 0.23, z: dd / 2 - 0.012 }));
    g.add(box(0.14, 0.012, 0.02, MAT.aluminio(), { x: w / 2 - 0.235, y: 0.215 + k * 0.23, z: dd / 2 + 0.004 }));
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // passa-cabos e régua de tomadas
  for (let i = 0; i < pcs; i++) g.add(cyl(0.03, 0.03, 0.003, MAT.borracha(), { x: -w / 2 + (i + 0.6) * (w / (pcs + 0.4)), y: h + 0.001, z: -dd / 2 + 0.07, seg: 18, shadow: false }));
  g.add(box(0.4, 0.04, 0.05, MAT.metalBranco(), { x: -0.5, y: h - 0.08, z: -dd / 2 + 0.1 }));
  }
  for (let i = 0; i < pcs; i++) {
    const x = -w / 2 + (i + 0.6) * (w / (pcs + 0.4));
    const st = workstation({ tower: 'mesa', phone: i === pcs - 1, adding: i === 0, papers: 2, seed: 50 + i * 7, towerSide: 1, monitorW: 0.5 });
    st.position.set(x, h, 0.0); g.add(st);
    // cabos do monitor e do gabinete descendo pelo passa-cabos
    g.add(tube([[x, h + 0.05, -0.27], [x + 0.04, h + 0.01, -0.29], [x + 0.02, h - 0.1, -0.3]], 0.004, MAT.caboPreto(), { seg: 10, radial: 5, shadow: false }));
  }
  // pastas AZ em pé na ponta, caneca e porta-canetas
  for (let k = 0; k < 4; k++) { const b = binderAZ([0x1d3d7a, 0xc8102e, 0xf2f2f0, 0x1d3d7a][k]); b.rotation.y = Math.PI / 2; b.position.set(w / 2 - 0.4 + k * 0.078, h, -0.15); b.rotation.y = 0; g.add(b); }
  const cn = smallPart('caneca', { caneca_cor: 0xc8102e });   // caneca oca com alça
  if (cn) { cn.position.set(w / 2 - 0.12, h, 0.12); cn.rotation.y = -0.6; g.add(cn); }
  else g.add(cyl(0.04, 0.036, 0.095, std('caneca', { color: 0xc8102e, roughness: 0.3 }), { x: w / 2 - 0.12, y: h + 0.048, z: 0.12, seg: 18 }));
  const pl = smallPart('porta_lapis');
  if (pl) { pl.position.set(-w / 2 + 0.15, h, -0.2); g.add(pl); }
  else g.add(cyl(0.035, 0.035, 0.1, MAT.rackPreto(), { x: -w / 2 + 0.15, y: h + 0.05, z: -0.2, seg: 16, open: true }));
  for (let i = 0; i < 5; i++) {
    const c = [0x1d4fd0, 0x111111, 0xc8102e][i % 3], p = pen(c);
    if (p) { p.position.set(-w / 2 + 0.15 + Math.sin(i * 2.1) * 0.015, h + 0.009, -0.2 + Math.cos(i * 2.1) * 0.015); p.rotation.set(Math.cos(i * 2.1) * 0.1, 0, -Math.sin(i * 2.1) * 0.1); g.add(p); }   // apoiada no fundo
    else g.add(cyl(0.004, 0.004, 0.14, std('caneta' + (i % 3), { color: c, roughness: 0.4 }), { x: -w / 2 + 0.15 + Math.sin(i * 2.1) * 0.015, y: h + 0.1, z: -0.2 + Math.cos(i * 2.1) * 0.015, seg: 6 }));
  }
  mergeChildren(g);
  return g;
}

// ===================================================== QUADROS (ALVARÁS) ===
// molduras de alumínio com passe-partout branco, documento impresso e vidro
export function quadros_docs(d) {
  const { w, linhas, colunas } = d.dims;
  const g = group('quadros');
  const fw = w / colunas;
  let k = 3;
  const glb = w === 1.25 && linhas === 2 && colunas === 4 && escPart('escB', 'quadros_docs');   // Blender: molduras vazadas, passe-partout e fundo (com a mesma inclinação)
  if (glb) g.add(glb);
  for (let r = 0; r < linhas; r++) for (let c = 0; c < colunas; c++) {
    const x = -w / 2 + (c + 0.5) * fw, y = -r * 0.36, ww = fw * 0.88, hh = 0.32;
    const tilt = ((r * 5 + c * 3) % 7 - 3) * 0.004;
    const f = group('quadro');
    if (!glb) for (const [bw, bh, bx, by] of [[ww, 0.016, 0, hh / 2 - 0.008], [ww, 0.016, 0, -hh / 2 + 0.008], [0.016, hh, -ww / 2 + 0.008, 0], [0.016, hh, ww / 2 - 0.008, 0]]) f.add(rbox(bw, bh, 0.02, 0.004, MAT.aluminio(), { x: bx, y: by, z: 0.01 }));
    if (!glb) f.add(box(ww - 0.02, hh - 0.02, 0.004, MAT.papelBranco(), { z: 0.004, shadow: false }));
    f.add(decal(ww * 0.78, hh * 0.84, G.paperTex(k++), { z: 0.0065, rough: 0.85 }));
    const gl = plane(ww - 0.02, hh - 0.02, MAT.vidroQuadro(), { z: 0.016 }); gl.userData.noMerge = true; f.add(gl);
    f.position.set(x, y, 0); f.rotation.z = tilt;
    g.add(f);
  }
  mergeChildren(g, { deep: true });
  return g;
}
