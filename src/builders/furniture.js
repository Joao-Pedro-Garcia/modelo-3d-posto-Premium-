// =============================================================================
// furniture.js — mobiliário e equipamentos dos ambientes internos
// (Escritório, Administração, Caixa, Troca de Óleo, Sanitários, WC, Depósito)
// =============================================================================
import * as THREE from 'three';
import { assetPart } from '../core/Assets.js';
import { cardTerminal } from './loja_equip.js';
import { box, boxB, rbox, cyl, plane, decal, group, tube, sphere, mat, lathe, extrude, mergeChildren } from './helpers.js';
import { M, Msized, emissiveFor } from '../core/Materials.js';
import { signTexture, dynamicTexture, BOLD_FONT, SIGN_FONT, rand } from '../core/Textures.js';
import * as G from './graphics.js';
import { extinguisher } from './forecourt.js';
import { SITE } from '../config/station.config.js';
import { officeChairDetail, deskMonitor, keyboardDetail, mouseDetail, pcTowerDetail, deskPhone, escPart, paperSheet, smallPart, pen } from './office.js';

const P = SITE.pisoEdificio, H = SITE.peDireito;

// ------------------------------------------------------- peças reutilizáveis --
// Peças compartilhadas: versões detalhadas em office.js (mantidos os nomes).
export function officeChair({ arms = true, high = false, matName = 'tecido_preto' } = {}) {
  return officeChairDetail({ arms, high, exec: matName === 'couro_preto' });
}
function sitOn(ctx, obj, seatH, facing = 0) {
  ctx.interact(obj, { label: 'Sentar', icon: '🪑', action: () => ctx.services.player?.sit(obj, seatH, facing) });
}
export function monitor(w = 0.52, h = 0.32, opts = {}) { return deskMonitor(w, h, opts); }
export function keyboard() { return keyboardDetail(); }
export function mouse() { return mouseDetail(); }
export function pcTower() { return pcTowerDetail(); }
export function cardMachine(color = 0x1f2a36) { return cardTerminal(color); }
function paperStack(n = 4, seed = 1) {
  const g = group('papeis');
  for (let i = 0; i < n; i++) {
    // folha com espessura, apoiada sobre a anterior
    const p = paperSheet(seed + i, 0.0003 + i * 0.0005);
    p.rotation.y = (i - n / 2) * 0.12 + seed * 0.3;
    p.position.x = (i % 2) * 0.06; p.position.z = (i % 3) * 0.04;
    g.add(p);
  }
  return g;
}

// ============================================================== ESCRITÓRIO ===
export function armario_alto(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('armario');
  // Blender (blender/escritorio_b.py): perfis de alumínio vazados, puxadores de barra, dobradiças e capacete
  const glb = w === 0.9 && h === 2.05 && dd === 0.55 && escPart('escB', 'armario_alto');
  if (glb) {
    g.add(glb);
    const col = ctx.collider(g, w, h, dd, 0, 0.04 + h / 2, 0);
    ctx.interact(glb, { label: 'Armário — abrir', icon: '🗄️', action: () => ctx.services.ui?.toast('Armário de documentos (pastas, manuais e EPIs).') });
    return g;
  }
  const body = boxB(w, h, dd, Msized('mdf_preto_madeirado', w, h, 1.2, Math.PI / 2), { y: 0.04 });
  g.add(ctx.collide(body));
  g.add(boxB(w - 0.04, 0.04, dd - 0.04, 'metal_preto', {}));
  // portas superiores (2) + gavetões inferiores (2x2) com perfis de alumínio (vídeo 01)
  const al = M('aluminio');
  const z = dd / 2 + 0.006;
  const rows = [[0.04, 0.42], [0.46, 0.86], [0.9, h + 0.04]];
  for (const [y0, y1] of rows) for (const s of [-1, 1]) {
    const pw = w / 2 - 0.02;
    g.add(box(pw, y1 - y0 - 0.02, 0.012, Msized('mdf_preto_madeirado', pw, 1, 1.2, Math.PI / 2), { x: s * (w / 4), y: (y0 + y1) / 2, z }));
    for (const [x, y, ww, hh] of [[s * (w / 4) - pw / 2, (y0 + y1) / 2, 0.012, y1 - y0 - 0.02], [s * (w / 4) + pw / 2, (y0 + y1) / 2, 0.012, y1 - y0 - 0.02], [s * (w / 4), y1 - 0.012, pw, 0.012], [s * (w / 4), y0 + 0.008, pw, 0.012]]) g.add(box(ww, hh, 0.016, al, { x, y, z: z + 0.002, shadow: false }));
    g.add(box(0.012, Math.min(0.4, y1 - y0 - 0.1), 0.018, al, { x: s * 0.03, y: (y0 + y1) / 2, z: z + 0.01 }));
  }
  // capacete sobre o armário (vídeo 01) — detalhe do cotidiano
  // capacete de moto (casco vermelho/preto, viseira fumê, faixa branca) — vídeo …1165 t=0
  const hel = group('capacete');
  const red = new THREE.MeshPhysicalMaterial({ color: 0xb3121a, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const blk = new THREE.MeshPhysicalMaterial({ color: 0x111214, roughness: 0.3, clearcoat: 0.8 });
  hel.add(sphere(0.135, red, { sy: 0.92, sz: 1.08, seg: 24 }));
  const lower = new THREE.Mesh(new THREE.SphereGeometry(0.138, 24, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.22), blk);
  lower.scale.set(1, 0.92, 1.08); hel.add(lower);
  const vis = new THREE.Mesh(new THREE.SphereGeometry(0.141, 20, 10, -Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.36, Math.PI * 0.2), new THREE.MeshPhysicalMaterial({ color: 0x1a1d22, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9 }));
  vis.scale.set(1, 0.92, 1.08); hel.add(vis);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.008, 6, 32, Math.PI), new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 }));
  stripe.rotation.y = Math.PI / 2; stripe.scale.set(1, 0.95, 1.1); hel.add(stripe);
  hel.position.set(0.12, h + 0.17, 0.02); hel.rotation.set(-0.25, 0.6, 0);
  g.add(hel);
  ctx.interact(body, { label: 'Armário — abrir', icon: '🗄️', action: () => ctx.services.ui?.toast('Armário de documentos (pastas, manuais e EPIs).') });
  return g;
}

export function mesa_l(d, ctx) {
  // Mesa em L (vídeo …1165 t=3,4): tampo principal PRETO; retorno e cabeceira em
  // CARVALHO. retLado: lado do retorno (+1 = +X local); retFrente: retorno para o
  // lado do visitante (−Z local). Quem trabalha fica em +Z local.
  const { w, h, d: dd, retorno, retLado = 1, retFrente = false } = d.dims;
  const rs = retLado, rf = retFrente ? -1 : 1;
  const g = group('mesa_l');
  const oak = (ww, hh) => Msized('madeira_nogueira', ww, hh, 1.2);   // nogueira acinzentada (vídeo 03)
  const rw = Math.min(0.7, dd);
  const rx = rs * (w / 2 - rw / 2), rz = rf * (dd / 2 + retorno / 2);
  // Blender: tampo com fita, saia, retorno em nogueira, gaveteiro volante com rodízios
  const glb = w === 1.8 && dd === 0.7 && retorno === 0.75 && rs === -1 && rf === -1 && escPart('escB', 'mesa_l');
  if (glb) g.add(glb);
  else {
  g.add(boxB(w, 0.035, dd, 'mdf_preto', { y: h - 0.035 }));
  g.add(box(w, 0.006, dd, M('aluminio'), { y: h - 0.038, shadow: false }));
  g.add(boxB(0.035, h - 0.035, dd, 'mdf_preto', { x: -rs * (w / 2 - 0.018) }));
  g.add(boxB(w - 0.07, 0.42, 0.02, 'mdf_preto', { y: h - 0.47, z: -dd / 2 + 0.04 }));
  // retorno em nogueira (tampo + painel até o piso)
  g.add(boxB(rw, 0.035, retorno + 0.02, oak(rw, retorno), { x: rx, y: h - 0.035, z: rz - rf * 0.01 }));
  g.add(boxB(0.035, h - 0.035, dd + retorno, oak(dd + retorno, h), { x: rs * (w / 2 - 0.018), z: rf * (retorno / 2) }));
  g.add(boxB(rw, h - 0.035, 0.035, oak(rw, h), { x: rx, z: rf * (dd / 2 + retorno - 0.018) }));
  // gaveteiro volante preto sob o tampo principal
  const gx = rs * (w / 2 - rw - 0.25);
  g.add(boxB(0.4, 0.56, 0.5, 'mdf_preto', { x: gx, y: 0.03, z: 0.04 }));
  for (let i = 0; i < 3; i++) g.add(box(0.14, 0.01, 0.012, 'aluminio', { x: gx, y: 0.16 + i * 0.17, z: 0.295 }));
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  ctx.collider(g, rw, h, retorno, rx, h / 2, rz);
  // objetos sobre a mesa
  const ps = paperStack(3, 7); ps.position.set(rs * 0.1, h, 0.12); g.add(ps);
  const tel = deskPhone(); tel.position.set(-rs * (w / 2 - 0.25), h, 0.05); tel.rotation.y = 0.3 * rs; g.add(tel);
  const cp = smallPart('copo_descartavel');   // copo de parede fina com borda enrolada
  if (cp) { cp.position.set(rs * 0.35, h, -0.15); g.add(cp); } else g.add(cyl(0.04, 0.035, 0.1, 'plastico_branco', { x: rs * 0.35, y: h + 0.05, z: -0.15 }));
  const cm = cardMachine(); cm.position.set(rx, h, rz); cm.rotation.y = 0.4; g.add(cm);
  const ps2 = paperStack(2, 13); ps2.position.set(rx + 0.05, h, rz + rf * 0.15); g.add(ps2);
  return g;
}

export function painel_parede(d) {
  const { w, h, d: dd } = d.dims;
  const g = group('painel');
  const glb = w === 2.1 && h === 2.7 && escPart('escB', 'painel_parede');
  g.add(glb || boxB(w, h, dd, Msized('mdf_preto_madeirado', w, h, 1.2, Math.PI / 2), {}));
  // avisos amarelos fixados (vídeo 02)
  g.add(decal(0.21, 0.3, G.noticeTex('aviso_amarelo1', 'ATENÇÃO', ['Procedimentos', 'de fechamento', 'de caixa'], { bg: '#ffe14a', accent: '#c8102e', w: 128, h: 180 }), { x: w * 0.25, y: 1.95, z: dd / 2 + 0.0012, plate: 0.0008, plateColor: 0xffe14a }));
  g.add(decal(0.21, 0.3, G.noticeTex('aviso_amarelo2', 'IMPORTANTE', ['Conferir notas', 'e cupons'], { bg: '#ffe14a', accent: '#c8102e', w: 128, h: 180 }), { x: w * 0.4, y: 1.95, z: dd / 2 + 0.0012, plate: 0.0008, plateColor: 0xffe14a }));
  return g;
}

export function impressora(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('impressora');
  const glb = w === 0.42 && h === 0.36 && dd === 0.4 && escPart('escB', 'impressora');   // Blender: boca de saída, tampa do scanner, bandeja, painel com botões
  if (glb) {
    g.add(glb);
    g.add(plane(w * 0.6, 0.16, new THREE.MeshStandardMaterial({ color: 0xf8f8f8 }), { y: h * 0.42 + 0.004, z: dd / 2 + 0.06, rx: -Math.PI / 2 }));
    g.add(box(0.08, 0.04, 0.004, new THREE.MeshStandardMaterial({ color: 0x113355, emissive: 0x3377cc, emissiveIntensity: 0.5 }), { x: -w * 0.3, y: h * 0.85, z: dd * 0.45 + 0.002 }));
    ctx.interact(glb, { label: 'Imprimir documento', icon: '🖨️', action: () => ctx.services.audio?.printer() || ctx.services.ui?.toast('Imprimindo relatório de caixa…') });
    return g;
  }
  g.add(rbox(w, h * 0.62, dd, 0.02, 'plastico_preto', { y: h * 0.31 }));
  g.add(rbox(w * 0.98, h * 0.3, dd * 0.9, 0.02, new THREE.MeshStandardMaterial({ color: 0x3a3c3f, roughness: 0.4 }), { y: h * 0.78 }));
  g.add(box(w * 0.4, 0.02, 0.1, new THREE.MeshStandardMaterial({ color: 0x222 }), { x: w * 0.25, y: h * 0.75, z: dd / 2 }));
  g.add(plane(w * 0.6, 0.18, new THREE.MeshStandardMaterial({ color: 0xf8f8f8 }), { y: h * 0.45, z: dd / 2 + 0.06, rx: -Math.PI / 2 + 0.2 }));
  g.add(box(0.08, 0.04, 0.004, new THREE.MeshStandardMaterial({ color: 0x113355, emissive: 0x3377cc, emissiveIntensity: 0.5 }), { x: -w * 0.3, y: h * 0.85, z: dd / 2 }));
  ctx.interact(g.children[0], { label: 'Imprimir documento', icon: '🖨️', action: () => ctx.services.audio?.printer() || ctx.services.ui?.toast('Imprimindo relatório de caixa…') });
  return g;
}

export function computador(d, ctx) {
  const g = group('computador');
  const m = monitor(0.54, 0.32); m.position.set(0, 0, -0.12); g.add(m);
  const k = keyboard(); k.position.set(0, 0, 0.15); g.add(k);
  const ms = mouse(); ms.position.set(0.32, 0, 0.16); g.add(ms);
  const t = pcTower(); t.position.set(0.55, -0.75, -0.1); g.add(t);
  let on = true;
  ctx.interact(m.userData.screen, { label: () => (on ? 'Desligar monitor' : 'Ligar monitor'), icon: '🖥️', action: () => { on = !on; m.userData.screen.material.emissiveIntensity = on ? 0.75 : 0; m.userData.screen.material.color.set(on ? 0xffffff : 0x050505); } });
  return g;
}

export function cadeira_escritorio(d, ctx) {
  const g = officeChair({});
  ctx.collider(g, 0.55, 0.9, 0.55, 0, 0.45, 0);
  sitOn(ctx, g.userData.seat, g.userData.seatH, 0);
  return g;
}
export function cadeira_presidente(d, ctx) {
  const g = officeChair({ high: true, matName: 'couro_preto' });
  ctx.collider(g, 0.6, 1.2, 0.6, 0, 0.6, 0);
  sitOn(ctx, g.userData.seat, g.userData.seatH, 0);
  return g;
}
export function cadeira_visitante(d, ctx) {
  const g = group('cadeira_visitante');
  const cg = escPart('escD', 'cadeira_visitante');   // Blender: assento e encosto estofados com costuras, trenó cromado, deslizadores
  if (cg) { g.add(cg); ctx.collider(g, 0.52, 0.9, 0.52, 0, 0.45, 0); sitOn(ctx, cg, 0.52, 0); return g; }
  // cadeira fixa com estrutura em "S" cromada e couro preto (vídeo 09)
  g.add(rbox(0.5, 0.08, 0.5, 0.03, 'couro_preto', { y: 0.47 }));
  const back = rbox(0.48, 0.52, 0.07, 0.03, 'couro_preto', { y: 0.78, z: -0.23 }); back.rotation.x = -0.12; g.add(back);
  for (const s of [-1, 1]) g.add(tube([[s * 0.22, 0.01, 0.25], [s * 0.22, 0.01, -0.2], [s * 0.22, 0.42, -0.2], [s * 0.22, 0.43, 0.2]], 0.012, 'cromado', { seg: 20, radial: 6 }));
  ctx.collider(g, 0.52, 0.9, 0.52, 0, 0.45, 0);
  sitOn(ctx, g.children[0], 0.52, 0);
  return g;
}

export function extintor(d) {
  const g = group('extintor_parede');
  const e = extinguisher(1.1); e.position.set(0, 0.25, 0.1); g.add(e);
  g.add(box(0.05, 0.04, 0.06, 'metal_preto', { y: 1.0, z: 0.03 }));
  g.add(decal(0.2, 0.27, signTexture('placa_ext_parede2', 96, 128, (c, W, Hh) => { c.fillStyle = '#d6151b'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#fff'; c.fillRect(34, 22, 28, 66); c.fillRect(40, 12, 16, 12); c.font = '800 15px sans-serif'; c.fillText('EXTINTOR', 10, 112); }), { y: 1.75, z: 0.0022, plate: 0.002, plateColor: 0xd6151b }));   // placa de PS 2 mm
  // área demarcada no piso
  g.add(plane(0.7, 0.7, new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), { y: 0.002, z: 0.35, rx: -Math.PI / 2 }));
  return g;
}

export function quadros_docs(d) {
  const { w, linhas, colunas } = d.dims;
  const g = group('quadros');
  const fw = w / colunas;
  let k = 3;
  for (let r = 0; r < linhas; r++) for (let c = 0; c < colunas; c++) {
    const x = -w / 2 + (c + 0.5) * fw, y = -r * 0.36;
    g.add(box(fw * 0.88, 0.32, 0.015, 'aluminio', { x, y }));
    g.add(decal(fw * 0.8, 0.29, G.paperTex(k++), { x, y, z: 0.009 }));
  }
  return g;
}

export function ar_condicionado() {
  const g = group('split');
  const body = rbox(0.9, 0.3, 0.22, 0.05, 'plastico_branco', { y: 0 });
  g.add(body);
  g.add(box(0.8, 0.03, 0.02, new THREE.MeshStandardMaterial({ color: 0xd9d9d6 }), { y: -0.12, z: 0.1 }));
  for (let i = 0; i < 4; i++) g.add(box(0.012, 0.012, 0.005, emissiveFor('led_split', 0xbfe0ff, 1.5), { x: -0.25 + i * 0.03, y: 0.05, z: 0.112 }));
  g.position.z = 0.11;
  const w = group('split_wrap'); w.add(g);
  return w;
}

export function quadro_eletrico() {
  const g = group('quadro_eletrico');
  g.add(box(0.35, 0.45, 0.08, 'metal_branco', { z: 0.04 }));
  g.add(box(0.33, 0.43, 0.005, 'metal_branco', { z: 0.083 }));
  g.add(box(0.02, 0.06, 0.01, 'metal_cinza', { x: 0.13, z: 0.09 }));
  g.add(decal(0.2, 0.3, G.noticeTex('quadro_ilum', 'QUADRO DE', ['ILUMINAÇÃO'], { accent: '#c8102e', w: 128, h: 190 }), { x: 0.0, y: 0.45, z: 0.002 }));
  const warn = signTexture('perigo_eletr', 96, 96, (c, W, Hh) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#f5c400'; c.beginPath(); c.moveTo(W / 2, 8); c.lineTo(W - 8, Hh - 10); c.lineTo(8, Hh - 10); c.fill(); c.fillStyle = '#111'; c.font = '900 40px sans-serif'; c.textAlign = 'center'; c.fillText('⚡', W / 2, Hh - 22); });
  g.add(decal(0.14, 0.14, warn, { x: 0.0, y: 0.75, z: 0.002 }));
  return g;
}

export function bancada_trabalho(d, ctx) {
  const { w, h, d: dd, pcs } = d.dims;
  const g = group('bancada');
  g.add(boxB(w, 0.03, dd, 'mdf_preto', { y: h - 0.03 }));
  for (const x of [-w / 2 + 0.02, 0, w / 2 - 0.02]) g.add(boxB(0.03, h - 0.03, dd, 'mdf_preto', { x }));
  g.add(boxB(0.45, h - 0.03, dd - 0.05, 'mdf_preto', { x: w / 2 - 0.27 }));
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  for (let i = 0; i < (pcs || 2); i++) {
    const x = -w / 2 + (i + 0.6) * (w / ((pcs || 2) + 0.4));
    const m = monitor(0.5, 0.3); m.position.set(x, h, -0.12); g.add(m);
    const k = keyboard(); k.position.set(x, h, 0.12); g.add(k);
    const t = pcTower(); t.position.set(x + 0.4, h, -0.12); t.scale.setScalar(0.8); g.add(t);
  }
  // calculadora, organizadores, papéis (vídeo 06)
  g.add(rbox(0.12, 0.03, 0.18, 0.01, new THREE.MeshStandardMaterial({ color: 0xd8d8d8 }), { x: 0.15, y: h + 0.015, z: 0.18 }));
  const ps = paperStack(4, 11); ps.position.set(-0.3, h, 0.15); g.add(ps);
  for (let i = 0; i < 3; i++) g.add(boxB(0.08, 0.28, 0.24, new THREE.MeshStandardMaterial({ color: [0x222222, 0x555555, 0xd0d0d0][i] }), { x: w / 2 - 0.55 + i * 0.09, y: h, z: -0.15 }));
  return g;
}

export function armario_aereo(d) {
  const { w, h, d: dd } = d.dims;
  const g = group('armario_aereo');
  g.add(box(w, h, dd, 'mdf_preto', { y: h / 2, z: 0 }));
  // 3 módulos: preto | vidro jateado | nicho madeira (vídeo 06)
  const mw = w / 3;
  g.add(box(mw - 0.02, h - 0.04, 0.012, 'mdf_preto', { x: -mw, y: h / 2, z: dd / 2 + 0.006 }));
  g.add(box(mw - 0.02, h - 0.04, 0.012, 'vidro_jateado', { x: 0, y: h / 2, z: dd / 2 + 0.006 }));
  g.add(box(mw - 0.02, 0.02, dd - 0.02, 'madeira_carvalho', { x: mw, y: h / 2, z: 0.01 }));
  for (let i = 0; i < 4; i++) g.add(boxB(0.07, 0.28, 0.22, new THREE.MeshStandardMaterial({ color: [0xc46a1c, 0x8b4a1a, 0xd9a14b, 0x5d3a1a][i] }), { x: mw - 0.25 + i * 0.09, y: h / 2 + 0.01 }));
  for (const x of [-mw, 0]) g.add(box(0.3, 0.012, 0.02, 'aluminio', { x, y: 0.06, z: dd / 2 + 0.02 }));
  return g;
}

export function rack_rede(d) {
  const g = group('rack');
  g.add(box(0.55, 0.5, 0.45, 'metal_preto', { y: 0.25 }));
  g.add(box(0.5, 0.44, 0.01, new THREE.MeshStandardMaterial({ color: 0x0b0c0d, transparent: true, opacity: 0.55, roughness: 0.1 }), { y: 0.25, z: 0.226 }));
  for (let i = 0; i < 4; i++) {
    g.add(box(0.46, 0.04, 0.3, new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.4 }), { y: 0.08 + i * 0.1 }));
    for (let p = 0; p < 12; p++) g.add(box(0.015, 0.01, 0.005, emissiveFor('led_rack', [0x2a7fff, 0x39ff7a][p % 2], 2.2), { x: -0.2 + p * 0.034, y: 0.08 + i * 0.1, z: 0.152 }));
  }
  g.add(tube([[0.2, 0.0, 0.1], [0.25, -0.3, 0.15], [0.3, -0.8, 0.05]], 0.008, new THREE.MeshStandardMaterial({ color: 0x2c64c8 }), { seg: 10, radial: 5 }));
  g.add(box(0.12, 0.16, 0.1, 'acm_amarelo', { x: 0.06, y: 0.6 }));
  return g;
}

// ========================================================== ADMINISTRAÇÃO ===
export function lambri(d) {
  const { w, h } = d.dims;
  const g = group('lambri');
  const lg = w === 2.35 && h === 2.6 && escPart('escD', 'lambri');   // Blender: réguas com junta, moldura superior e rodapé
  if (lg) { g.add(lg); return g; }
  const n = Math.round(w / 0.6);
  for (let i = 0; i < n; i++) g.add(box(w / n - 0.008, h, 0.02, Msized('madeira_tabaco', w / n, h, 1.2, Math.PI / 2), { x: -w / 2 + (i + 0.5) * (w / n), y: h / 2, z: 0.01 }));
  g.add(box(w, 0.04, 0.04, 'madeira_tabaco', { y: h + 0.02, z: 0.02 }));
  return g;
}
export function mesa_diretoria(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('mesa_diretoria');
  const key = w === 1.9 && h === 0.76 && dd === 0.85 ? 'mesa_dir_190' : w === 1.6 && h === 0.76 && dd === 0.8 ? 'mesa_dir_160' : null;
  const mg = key && escPart('escD', key);   // Blender: tampo boleado, laterais com sapata, painel frontal, gaveteiro com frentes e puxadores
  if (mg) g.add(mg);
  else {
  g.add(boxB(w, 0.05, dd, Msized('madeira_cafe', w, dd, 1.2), { y: h - 0.05 }));
  for (const s of [-1, 1]) g.add(boxB(0.05, h - 0.05, dd, 'madeira_cafe', { x: s * (w / 2 - 0.025) }));
  g.add(boxB(w - 0.1, 0.5, 0.025, 'madeira_cafe', { y: h - 0.55, z: -dd / 2 + 0.06 })); // painel frontal (lado do visitante)
  g.add(boxB(0.42, h - 0.05, dd - 0.1, 'madeira_cafe', { x: -w / 2 + 0.26 }));
  for (let i = 0; i < 3; i++) g.add(box(0.2, 0.012, 0.012, 'aluminio', { x: -w / 2 + 0.26, y: 0.15 + i * 0.2, z: (dd - 0.1) / 2 + 0.008 }));
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // papéis, calculadora, porta-lápis, garrafa d'água, monitor (vídeo 08/09)
  for (let i = 0; i < 4; i++) { const ps = paperStack(3, 20 + i * 3); ps.position.set(-0.6 + i * 0.4, h, -0.05 + (i % 2) * 0.15); g.add(ps); }
  const calc = smallPart('calculadora_mesa');   // calculadora de mesa: cunha, visor, célula solar e 20 teclas
  if (calc) { calc.position.set(0.5, h, 0.2); g.add(calc); }
  else g.add(rbox(0.1, 0.02, 0.16, 0.01, new THREE.MeshStandardMaterial({ color: 0xcccccc }), { x: 0.5, y: h + 0.01, z: 0.2 }));
  const gp = smallPart('garrafa_pet', { rotulo_cor: 0xc8102e, tampa_cor: 0xc8102e });   // PET com água, rótulo e tampa serrilhada
  if (gp) { gp.position.set(0.75, h, -0.2); g.add(gp); }
  else {
    g.add(cyl(0.035, 0.035, 0.24, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 }), { x: 0.75, y: h + 0.12, z: -0.2 }));
    g.add(cyl(0.02, 0.02, 0.03, 'acm_vermelho', { x: 0.75, y: h + 0.255, z: -0.2 }));
  }
  const pl = smallPart('porta_lapis');
  if (pl) { pl.scale.set(0.04 / 0.035, 1.1, 0.04 / 0.035); pl.position.set(-0.85, h, -0.25); g.add(pl); }
  else g.add(cyl(0.04, 0.04, 0.11, 'plastico_preto', { x: -0.85, y: h + 0.055, z: -0.25 }));
  for (let i = 0; i < 4; i++) {
    const c = [0x2244cc, 0xcc2222, 0x111111, 0x22aa44][i];
    const p = pen(c);
    if (p) { p.position.set(-0.86 + (i % 2) * 0.02, h + 0.009, -0.26 + Math.floor(i / 2) * 0.02); p.rotation.set((i % 2 ? 1 : -1) * 0.08, 0, (i < 2 ? 1 : -1) * 0.08); g.add(p); }   // apoiada no fundo
    else g.add(cyl(0.004, 0.004, 0.14, new THREE.MeshStandardMaterial({ color: c }), { x: -0.86 + (i % 2) * 0.02, y: h + 0.14, z: -0.26 + Math.floor(i / 2) * 0.02 }));
  }
  const m = monitor(0.5, 0.3); m.position.set(0.1, h, -0.3); g.add(m);
  const k = keyboard(); k.position.set(0.1, h, 0.12); g.add(k);
  return g;
}
export function aparador(d, ctx) {
  const { w, h, d: dd, simples = false } = d.dims;
  const g = group('aparador');
  const mn = d.material || 'madeira_tabaco';
  const key = w === 0.45 && h === 0.62 && simples ? 'gaveteiro' : w === 1.5 && h === 0.75 && !simples ? 'aparador_adm' : null;
  const glb = key && escPart('escB', key);   // Blender: portas, puxadores de barra, caixas com tampa e alça
  if (glb) { g.add(glb); ctx.collider(g, w, h, dd, 0, h / 2, 0); return g; }
  g.add(boxB(w, h, dd, Msized(mn, w, h, 1.2), {}));
  const n = Math.max(1, Math.round(w / 0.45));
  for (let i = 0; i < n; i++) g.add(box(w / n - 0.012, h - 0.05, 0.012, mn, { x: -w / 2 + (i + 0.5) * w / n, y: h / 2, z: dd / 2 + 0.006 }));
  for (let i = 0; i < n; i++) g.add(box(0.012, 0.14, 0.016, 'aluminio', { x: -w / 2 + (i + 0.5) * w / n + (w / n) * 0.35, y: h * 0.6, z: dd / 2 + 0.016 }));
  // caixas organizadoras / pastas / planta (vídeo …1167 t=12,5)
  if (!simples) {
    for (let i = 0; i < 3; i++) g.add(boxB(0.3, 0.22, 0.28, 'plastico_branco', { x: -w / 2 + 0.25 + i * 0.36, y: h }));
    g.add(boxB(0.22, 0.18, 0.2, new THREE.MeshStandardMaterial({ color: 0x7bc142 }), { x: w / 2 - 0.2, y: h }));
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  return g;
}
export function sofa(d, ctx) {
  const w = d.dims.w || 1.75;
  const g = group('sofa');
  const m = d.material || "couro_azul";
  const sg = w === 1.9 && m === 'couro_azul' && escPart('escD', 'sofa');   // Blender: base, almofadas, encosto com gomos, braços e pés afunilados
  if (sg) { g.add(sg); ctx.collider(g, w, 0.9, 0.8, 0, 0.45, 0); sitOn(ctx, sg, 0.5, 0); return g; }
  g.add(rbox(w, 0.22, 0.8, 0.06, m, { y: 0.25 }));
  for (const s of [-0.5, 0.5]) g.add(rbox(w / 2 - 0.12, 0.16, 0.62, 0.07, m, { x: s * (w / 2 - 0.1), y: 0.43, z: 0.05 }));
  g.add(rbox(w, 0.5, 0.2, 0.07, m, { y: 0.6, z: -0.3 }));
  for (const s of [-1, 1]) g.add(rbox(0.18, 0.55, 0.8, 0.07, m, { x: s * (w / 2 - 0.09), y: 0.42 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.02, 0.015, 0.12, 'metal_preto', { x: sx * (w / 2 - 0.1), y: 0.06, z: sz * 0.32, seg: 8 }));
  ctx.collider(g, w, 0.9, 0.8, 0, 0.45, 0);
  sitOn(ctx, g.children[0], 0.5, 0);
  return g;
}
export function tv_cftv(d, ctx) {
  const g = group('tv_cftv');
  const tg = escPart('escD', 'tv_cftv');   // Blender: painel ripado, TV com suporte, nicho, DVR com ventilação, botões e pés
  // painel de madeira (foto 16) + nicho/prateleira com DVR
  if (tg) g.add(tg);
  else g.add(box(1.05, 2.5, 0.025, Msized('madeira_tabaco', 1.05, 2.5, 1.2, Math.PI / 2), { y: 1.25 + 0.2, z: 0.012 }));
  const dt = dynamicTexture(512, 288);
  const draw = (t = 0) => {
    const c = dt.ctx; c.fillStyle = '#05070a'; c.fillRect(0, 0, 512, 288);
    const cols = 6, rows = 5, cw = 512 / cols, ch = 288 / rows;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const i = r * cols + k;
      const live = i < 17 && i !== 3 && i !== 8;
      if (live) {
        const gr = c.createLinearGradient(k * cw, r * ch, (k + 1) * cw, (r + 1) * ch); gr.addColorStop(0, '#9fb4d8'); gr.addColorStop(1, '#e6ecf7');
        c.fillStyle = gr; c.fillRect(k * cw + 1, r * ch + 1, cw - 2, ch - 2);
        c.fillStyle = 'rgba(40,50,70,0.5)';
        for (let q = 0; q < 4; q++) c.fillRect(k * cw + 6 + ((i * 13 + q * 17 + t * (q + 1) * 3) % (cw - 20)), r * ch + 10 + ((i * 7 + q * 11) % (ch - 20)), 8 + q * 3, 5 + q * 2);
      } else { c.fillStyle = '#111'; c.fillRect(k * cw + 1, r * ch + 1, cw - 2, ch - 2); c.fillStyle = '#fff'; c.font = '700 11px sans-serif'; c.fillText('intelbras', k * cw + 18, r * ch + ch / 2); }
      c.fillStyle = '#fff'; c.font = '9px sans-serif'; c.fillText('Canal' + (i + 1), k * cw + 4, (r + 1) * ch - 4);
    }
    const d2 = new Date(); c.fillStyle = '#fff'; c.font = '700 12px monospace'; c.fillText(d2.toLocaleString('pt-BR'), 512 - 150, 14);
    dt.texture.needsUpdate = true;
  };
  draw();
  if (!tg) g.add(rbox(1.0, 0.6, 0.05, 0.01, 'plastico_preto', { y: 1.75, z: 0.06 }));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.55), new THREE.MeshStandardMaterial({ map: dt.texture, emissive: 0xffffff, emissiveMap: dt.texture, emissiveIntensity: 0.9 }));
  scr.position.set(0, 1.75, 0.087); g.add(scr);
  // nicho com DVR
  if (!tg) {
    g.add(box(0.7, 0.02, 0.4, 'madeira_tabaco', { y: 1.15, z: 0.2 }), box(0.7, 0.02, 0.4, 'madeira_tabaco', { y: 0.9, z: 0.2 }));
    for (const s of [-1, 1]) g.add(box(0.02, 0.27, 0.4, 'madeira_tabaco', { x: s * 0.34, y: 1.025, z: 0.2 }));
    g.add(box(0.44, 0.06, 0.3, 'metal_preto', { y: 0.94, z: 0.2 }));
  }
  for (let i = 0; i < 8; i++) g.add(box(0.01, 0.006, 0.004, emissiveFor('led_dvr', 0x3a7bff, 2.5), { x: -0.08 + i * 0.02, y: 0.95, z: 0.352 }));
  let tt = 0, acc = 0;
  ctx.onUpdate((dts) => { acc += dts; tt += dts; if (acc > 0.5) { acc = 0; draw(tt * 3); } });
  ctx.interact(scr, { label: 'Monitoramento CFTV (25 canais)', icon: '📹', action: () => ctx.services.ui?.toast('CFTV: câmeras do pátio, caixa, loja e escritório.') });
  return g;
}
export function persiana(d, ctx) {
  const { w, h, y0 } = d.dims;
  const g = group('persiana');
  // Lâminas de 25 mm (foto 15). Em vez de ~90 caixas finas (que geram moiré à
  // distância), a persiana é um painel com textura de lâminas repetida e mipmaps:
  // a inclinação muda a proporção lâmina/fresta (aberta = vê-se através).
  const n = Math.round(h / 0.025);
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 32;
  const c2 = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, n);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const state = { tilt: 0.25, target: 0.25 };
  const draw = () => {
    const f = Math.min(1, 0.32 + 0.68 * (state.tilt / 1.1)); // fração coberta pela lâmina
    c2.clearRect(0, 0, 4, 32);
    const hpx = Math.max(2, Math.round(32 * f));
    const gr = c2.createLinearGradient(0, 0, 0, hpx);
    gr.addColorStop(0, '#e4e6e8'); gr.addColorStop(0.5, '#c9ccd0'); gr.addColorStop(1, '#a9adb2');
    c2.fillStyle = gr; c2.fillRect(0, 0, 4, hpx);
    tex.needsUpdate = true;
  };
  draw();
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.2, depthWrite: false });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  panel.position.set(w / 2, y0 + h / 2, 0);
  panel.renderOrder = 3;
  g.add(panel);
  const pg = w === 5.6 && h === 2.3 && y0 === 0.35 && escPart('escD', 'persiana');   // Blender: cabeçote com tampas, régua, cordões-escada e bastão
  if (pg) g.add(pg);
  else g.add(box(w + 0.04, 0.05, 0.05, 'aluminio', { x: w / 2, y: y0 + h + 0.03 }));
  if (!pg) g.add(box(w, 0.02, 0.03, 'aluminio', { x: w / 2, y: y0 - 0.01 })); // régua inferior
  if (!pg) for (const x of [0.4, w / 2, w - 0.4]) g.add(box(0.004, h, 0.004, new THREE.MeshStandardMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.6 }), { x, y: y0 + h / 2, z: 0.01 }));
  ctx.onUpdate((dt) => { if (Math.abs(state.target - state.tilt) > 0.005) { state.tilt += (state.target - state.tilt) * Math.min(1, dt * 4); draw(); } });
  ctx.interact(panel, { label: () => (state.target > 0.6 ? 'Abrir persiana' : 'Fechar persiana'), icon: '🪟', action: () => { state.target = state.target > 0.6 ? 0.1 : 1.1; } });
  return g;
}
export function frigobar(d, ctx) {
  const g = group('frigobar');
  g.add(ctx.collide(rbox(0.48, 0.85, 0.5, 0.02, 'plastico_branco', { y: 0.425 })));
  g.add(box(0.02, 0.3, 0.03, 'aluminio', { x: 0.19, y: 0.6, z: 0.26 }));
  g.add(box(0.46, 0.01, 0.01, 'metal_cinza', { y: 0.84, z: 0.25 }));
  ctx.interact(g.children[0], { label: 'Frigobar — pegar água', icon: '🧊', action: () => ctx.services.ui?.toast('Você pegou uma garrafa de água gelada.') });
  return g;
}
export function estante_arquivo(d, ctx) {
  const g = group('estante');
  for (const x of [-0.45, 0.45]) g.add(boxB(0.03, 2.0, 0.4, 'metal_cinza', { x }));
  for (let i = 0; i < 5; i++) {
    g.add(boxB(0.9, 0.02, 0.4, 'metal_cinza', { y: 0.1 + i * 0.45 }));
    for (let k = 0; k < 9; k++) g.add(boxB(0.075, 0.32, 0.3, new THREE.MeshStandardMaterial({ color: [0x1d3d7a, 0x7a1d1d, 0x333333, 0x2f6b2f][(k + i) % 4], roughness: 0.7 }), { x: -0.38 + k * 0.095, y: 0.12 + i * 0.45 }));
  }
  ctx.collider(g, 0.95, 2.0, 0.4, 0, 1.0, 0);
  return g;
}

// ================================================================ CAIXA =====
export function caixa(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const g = group('caixa');
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  // coordenadas locais relativas ao centro (elemento posicionado em pos)
  const L = (x, z) => [x - d.pos[0], z - d.pos[2]];
  const yTop = 0.95;
  // peças do Blender (blender/caixa.py): granito e MDF com as texturas do projeto; vidro transparente
  const vidroArm = new THREE.MeshPhysicalMaterial({ color: 0xdfe8ea, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false });
  const ledMat = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4 });
  const cp = (n) => assetPart('caixa', n, (m) => (m === 'granito_preto' || m === 'madeira_tabaco' ? Msized(m, 1, 1, 1.2)
    : m === 'vidro_armario' ? vidroArm : m === 'led_verde' ? ledMat(0x3cff6e) : m === 'led_laranja' ? ledMat(0xffa23c) : null));
  const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  // bancada de granito sob os guichês (face sul) e retorno na parede leste
  const [bx, bz] = L((x0 + x1) / 2 + 0.2, z1 - 0.38);
  const [rx, rz] = L(x1 - 0.38, z1 - 1.4);
  const banc = cp('bancada'), ret = cp('retorno');
  if (banc && ret) { at(banc, bx, 0, bz); at(ret, rx, 0, rz); } else {
    g.add(box(x1 - x0 - 0.55, 0.04, 0.62, 'granito_preto', { x: bx, y: yTop, z: bz }));
    g.add(boxB(x1 - x0 - 0.55, yTop - 0.02, 0.05, 'madeira_tabaco', { x: bx, z: bz - 0.28 }));
    g.add(box(0.62, 0.04, 1.5, 'granito_preto', { x: rx, y: yTop - 0.2, z: rz }));
    g.add(boxB(0.6, yTop - 0.24, 1.45, 'madeira_tabaco', { x: rx, z: rz }));
  }
  ctx.collider(g, x1 - x0 - 0.55, yTop, 0.62, bx, yTop / 2, bz);
  ctx.collider(g, 0.62, yTop, 1.5, rx, yTop / 2, rz);
  // mesa em madeira (parede oeste) com armário aéreo de vidro (fotos 08/11)
  const [wx, wz] = L(x0 + 0.33, cz - 0.3);
  const mesa = cp('mesa');
  if (mesa) at(mesa, wx, 0, wz); else {
    g.add(boxB(0.6, 0.03, 2.0, Msized('madeira_tabaco', 0.6, 2, 1.2), { x: wx, y: 0.74, z: wz }));
    g.add(boxB(0.58, 0.72, 1.0, 'madeira_tabaco', { x: wx, z: wz - 0.45 }));
  }
  ctx.collider(g, 0.6, 0.77, 2.0, wx, 0.38, wz);
  // armário superior com portas de vidro em moldura marrom
  const cab = group('armario_vidro');
  const armGlb = cp('armario');
  if (armGlb) cab.add(armGlb);
  else cab.add(box(0.4, 0.75, 2.4, 'madeira_tabaco', { y: 0 }));
  if (!armGlb) for (let i = 0; i < 4; i++) {
    cab.add(box(0.02, 0.68, 0.58, 'vidro', { x: 0.21, z: -0.9 + i * 0.6 }));
    for (const [y, hh, zz, dd2] of [[0.34, 0.03, 0, 0.6], [-0.34, 0.03, 0, 0.6], [0, 0.7, 0.29, 0.03], [0, 0.7, -0.29, 0.03]]) cab.add(box(0.03, hh, dd2, new THREE.MeshStandardMaterial({ color: 0xa57a45, roughness: 0.5 }), { x: 0.22, y, z: -0.9 + i * 0.6 + zz }));
    for (let k = 0; k < 3; k++) cab.add(boxB(0.25, 0.18, 0.12, 'plastico_branco', { x: 0, y: -0.33, z: -1.0 + i * 0.6 + k * 0.15 }));
  }
  cab.position.set(...L(x0 + 0.2, cz - 0.3).flatMap((v, i) => (i === 0 ? [v, 1.85] : [v])));
  g.add(cab);
  // equipamentos: impressora multifuncional, monitor CFTV pequeno, maquininhas
  const imp = group('mf');
  const mfGlb = escPart('escB', 'impressora');   // a mesma multifuncional do escritório (Blender), instância
  if (mfGlb) {
    imp.add(mfGlb);
    imp.add(box(0.42 * 0.6, 0.0015, 0.16, new THREE.MeshStandardMaterial({ color: 0xf8f8f8, roughness: 0.9 }), { y: 0.36 * 0.42 + 0.0048, z: 0.4 / 2 + 0.06 }));   // folha impressa na bandeja (mesma posição do escritório, com espessura)
  } else {
    imp.add(rbox(0.42, 0.3, 0.38, 0.02, 'plastico_preto', { y: 0.15 }));
    imp.add(box(0.4, 0.04, 0.3, new THREE.MeshStandardMaterial({ color: 0x2b2b2b }), { y: 0.32 }));
  }
  imp.position.set(...L(x0 + 0.33, cz + 0.4).flatMap((v, i) => (i === 0 ? [v, 0.77] : [v]))); imp.rotation.y = Math.PI / 2;
  g.add(imp);
  const cftv = monitor(0.3, 0.2, { screenTex: signTexture('cftv_mini', 128, 96, (c, W, Hh) => { c.fillStyle = '#111'; c.fillRect(0, 0, W, Hh); for (let i = 0; i < 4; i++) { c.fillStyle = ['#8fa3c7', '#c5d0e6', '#a5b6d6', '#d9e1ef'][i]; c.fillRect((i % 2) * 64 + 2, Math.floor(i / 2) * 48 + 2, 60, 44); } }) });
  cftv.position.set(...L(x0 + 0.25, cz - 0.6).flatMap((v, i) => (i === 0 ? [v, 1.15] : [v]))); cftv.rotation.y = Math.PI / 2;
  g.add(cftv);
  // prateleira de aço sob o monitor do CFTV (antes ele ficava no ar a 1,15 m); encosta na parede oeste
  const pcf = cp('prateleira_cftv'); if (pcf) at(pcf, L(x0 + 0.075 + 0.15, 0)[0], 1.15, L(0, cz - 0.6)[1]);
  for (let i = 0; i < 4; i++) { const cm = cardMachine([0x1f2a36, 0x2b2b2b, 0xd2691e, 0x111111][i]); cm.position.set(...L(x0 + 1.0 + i * 0.22, z1 - 0.32).flatMap((v, k) => (k === 0 ? [v, yTop + 0.02] : [v]))); cm.rotation.y = 0.3 * i; g.add(cm); }
  // PCs e monitor na bancada leste (foto 08)
  const torres = [];
  for (let i = 0; i < 2; i++) { const t = pcTower(); t.position.set(...L(x1 - 0.3, z1 - 0.95 - i * 0.25).flatMap((v, k) => (k === 0 ? [v, yTop - 0.18] : [v]))); t.rotation.y = -Math.PI / 2; g.add(t); torres.push(t); }
  // roteador Wi-Fi em cima do primeiro gabinete (foto 08)
  const rot = cp('roteador');
  if (rot) { g.updateMatrixWorld(true); const tb = new THREE.Box3().setFromObject(torres[0]); at(rot, torres[0].position.x, tb.max.y - g.position.y + 0.001, torres[0].position.z, -Math.PI / 2); }
  const mon = monitor(0.5, 0.3); mon.position.set(...L(x1 - 0.5, z1 - 1.6).flatMap((v, k) => (k === 0 ? [v, yTop - 0.18] : [v]))); mon.rotation.y = -Math.PI / 2 + 0.4; g.add(mon);
  const kb = keyboard(); kb.position.set(...L(x1 - 0.55, z1 - 1.2).flatMap((v, k) => (k === 0 ? [v, yTop - 0.18] : [v]))); kb.rotation.y = -Math.PI / 2 + 0.3; g.add(kb);
  const ms = mouse(); ms.position.set(...L(x1 - 0.55, z1 - 1.55).flatMap((v, k) => (k === 0 ? [v, yTop - 0.18] : [v]))); g.add(ms);
  // impressora térmica e bobinas
  const termG = cp('termica');
  if (termG) at(termG, ...L(x1 - 0.35, z1 - 0.5).flatMap((v, k) => (k === 0 ? [v, yTop + 0.02 + 0.0015] : [v])), Math.PI);   // frente para o operador
  else { const term = rbox(0.15, 0.13, 0.2, 0.02, 'plastico_preto', {}); term.position.set(...L(x1 - 0.35, z1 - 0.5).flatMap((v, k) => (k === 0 ? [v, yTop + 0.085] : [v]))); g.add(term); }
  // bobinas na prateleira de aço da parede leste (2 fileiras; a de cima apoiada na de baixo)
  const prB = cp('prateleira_bobinas');
  if (prB) at(prB, L(x1 - 0.075 - 0.105, 0)[0], 1.26, L(0, z0 + 0.48)[1]);
  for (let i = 0; i < 10; i++) {
    const r = cp('bobina') || cyl(0.04, 0.04, 0.08, 'plastico_branco', {});
    r.position.set(...L(x1 - 0.12, z0 + 0.3 + (i % 5) * 0.09).flatMap((v, k) => (k === 0 ? [v, 1.3 + Math.floor(i / 5) * 0.08] : [v]))); r.rotation.y = i * 0.7; g.add(r);
  }
  // bloco de notas "Posto Premium" (foto 08)
  const note = signTexture('bloco_premium', 128, 180, (c, W, Hh) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#c8102e'; c.font = '700 13px sans-serif'; c.fillText('Posto', 30, 20); c.font = '800 22px serif'; c.fillText('Premium', 20, 44); c.strokeStyle = '#e4a0a0'; for (let y = 60; y < Hh - 10; y += 10) { c.beginPath(); c.moveTo(8, y); c.lineTo(W - 8, y); c.stroke(); } });
  // bloco com espessura (50 folhas + papelão) apoiado no granito do retorno (antes: folha solta 2,5 cm no ar)
  const [nx, nz] = L(x1 - 0.5, z1 - 1.95);
  g.add(box(0.14, 0.012, 0.2, new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.9 }), { x: nx, y: yTop - 0.18 + 0.006, z: nz }));
  const notep = plane(0.14, 0.2, new THREE.MeshStandardMaterial({ map: note }), { rx: -Math.PI / 2 });
  notep.position.set(nx, yTop - 0.18 + 0.0122, nz); g.add(notep);
  // cadeira
  const ch = officeChair({ arms: false }); ch.position.set(...L(cx - 0.2, cz + 0.2).flatMap((v, k) => (k === 0 ? [v, 0] : [v]))); ch.rotation.y = Math.PI; g.add(ch);
  sitOn(ctx, ch.userData.seat, ch.userData.seatH, 0);
  // avisos colados no vidro/parede (fotos 08/11)
  for (let i = 0; i < 5; i++) g.add(decal(0.2, 0.28, G.paperTex(40 + i), { x: L(x1 - 0.0752, 0)[0], y: 1.4 + (i % 2) * 0.32, z: L(0, z0 + 0.5 + i * 0.25)[1], ry: -Math.PI / 2, plate: 0.0004, plateColor: 0xf7f6f0 }));
  // câmera dome no alto da parede leste, olhando para o caixa (fotos 08/11)
  const cam = cp('camera'); if (cam) at(cam, L(x1 - 0.075, 0)[0], 2.45, L(0, z1 - 0.45)[1], Math.PI);
  // posto de trabalho interativo: PDV
  ctx.interact(mon.userData.screen, { label: 'Sistema do caixa (histórico de vendas)', icon: '🧾', action: () => ctx.services.ui?.openHistory() });
  return g;
}

export function deposito(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const g = group('deposito');
  const L = (x, z) => [x - d.pos[0], z - d.pos[2]];
  const [sx, sz] = L(x0 + 0.3, (z0 + z1) / 2);
  const est = estante_arquivo({}, ctx); est.position.set(sx, 0, sz); est.rotation.y = Math.PI / 2; g.add(est);
  for (let i = 0; i < 5; i++) g.add(boxB(0.5, 0.35, 0.4, new THREE.MeshStandardMaterial({ color: 0xb48a5a, roughness: 0.9 }), { x: L(x1 - 0.5, 0)[0], y: (i % 3) * 0.35, z: L(0, z0 + 0.4 + Math.floor(i / 3) * 0.5)[1] }));
  return g;
}

// =========================================================== TROCA DE ÓLEO ==
export function troca_oleo(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const g = group('troca_oleo');
  const L = (x, z) => [x - d.pos[0], z - d.pos[2]];
  // armários de aço (roupeiros) — 4 colunas x 3 portas (foto 01)
  // peças do Blender (blender/troca_oleo.py): armário, tambores, galões e coletor no mesmo volume
  const tp = (n) => assetPart('troca', n, (m) => (m === 'visor' ? new THREE.MeshPhysicalMaterial({ color: 0xe8eef2, roughness: 0.05, transparent: true, opacity: 0.55 }) : null));   // demais: materiais do próprio GLB
  let lk = tp('roupeiro');
  if (!lk) {
    lk = group('roupeiro');
    const doorM = new THREE.MeshPhysicalMaterial({ color: 0x9ea3a8, metalness: 0.45, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 });
    const slitM = new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.9 });
    for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++) {
      const x = c * 0.4, y = 0.25 + r * 0.48;
      lk.add(rbox(0.38, 0.46, 0.02, 0.006, doorM, { x, y, z: 0.25 }));
      // venezianas estampadas (rasgos com aba) e porta-etiqueta
      for (let v = 0; v < 4; v++) { lk.add(box(0.12, 0.008, 0.004, slitM, { x, y: y + 0.15 - v * 0.02, z: 0.2615 })); lk.add(box(0.12, 0.004, 0.006, doorM, { x, y: y + 0.155 - v * 0.02, z: 0.264 })); }
      lk.add(box(0.07, 0.03, 0.003, 'aluminio', { x, y: y + 0.19, z: 0.2615 }));
      // puxador tipo concha + porta-cadeado
      lk.add(rbox(0.024, 0.07, 0.02, 0.006, 'metal_preto', { x: x + 0.14, y: y - 0.05, z: 0.27 }));
      lk.add(box(0.012, 0.03, 0.025, 'inox', { x: x + 0.14, y: y - 0.1, z: 0.272 }));
      // dobradiças
      for (const dy of [-0.17, 0.17]) lk.add(cyl(0.006, 0.006, 0.05, 'inox', { x: x - 0.188, y: y + dy, z: 0.262, seg: 8 }));
    }
    lk.add(box(1.22, 1.98, 0.48, new THREE.MeshStandardMaterial({ color: 0x8f949a, metalness: 0.5, roughness: 0.5 }), { x: 0.4, y: 0.99, z: 0 }));
  }
  const [lx, lz] = L(x0 + 2.1, z0 + 0.3);
  lk.position.set(lx, 0, lz); g.add(lk);
  ctx.collider(g, 1.22, 2, 0.5, lx + 0.4, 1, lz);
  // painel elétrico + eletrodutos + inversor (foto 01)
  const panel = box(0.85, 0.55, 0.25, new THREE.MeshStandardMaterial({ color: 0xb9c3c4, roughness: 0.4 }), { x: L(x0 + 0.9, 0)[0], y: 2.25, z: L(0, z1 - 0.8)[1] + 0 });
  panel.position.set(...L(x0 + 0.13, z1 - 1.9).flatMap((v, i) => (i === 0 ? [v, 2.3] : [v]))); panel.rotation.y = Math.PI / 2;
  g.add(panel);
  g.add(tube([[L(x0 + 0.08, 0)[0], 2.0, L(0, z1 - 1.6)[1]], [L(x0 + 0.08, 0)[0], 1.5, L(0, z1 - 1.2)[1]], [L(x0 + 0.08, 0)[0], 1.4, L(0, z1 - 0.3)[1]]], 0.04, 'metal_cinza', { seg: 12, radial: 8 }));
  g.add(tube([[L(x0 + 0.1, 0)[0], 2.0, L(0, z1 - 2.3)[1]], [L(x0 + 0.1, 0)[0], 1.0, L(0, z1 - 2.8)[1]], [L(x0 + 0.1, 0)[0], 0.4, L(0, z1 - 3.0)[1]]], 0.03, 'metal_cinza', { seg: 12, radial: 8 }));
  // quadro de comando das bombas (botões verdes)
  const qb = group('quadro_bombas');
  qb.add(box(0.7, 0.9, 0.25, new THREE.MeshStandardMaterial({ color: 0xc8cbcf, roughness: 0.4 }), {}));
  for (let i = 0; i < 6; i++) qb.add(cyl(0.025, 0.025, 0.02, emissiveFor('botao_verde', 0x18c24a, 0.8), { x: -0.25 + i * 0.1, y: 0.2, z: 0.13, seg: 12 }).rotateX(Math.PI / 2));
  qb.add(decal(0.3, 0.2, G.noticeTex('quadro_bombas', 'QUADRO', ['DAS BOMBAS'], { accent: '#c8102e', w: 160, h: 110 }), { y: -0.62, z: 0.13 }));
  qb.position.set(...L(x0 + 0.13, z1 - 1.2).flatMap((v, i) => (i === 0 ? [v, 1.1] : [v]))); qb.rotation.y = Math.PI / 2;
  g.add(qb);
  // tambores, galões e bombonas (foto 01)
  const drumM = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.45, metalness: 0.4 });
  for (const [x, z] of [[x1 - 1.6, z0 + 0.5], [x1 - 0.95, z0 + 0.5]]) {
    const [a, b] = L(x, z);
    const tb = tp('tambor');
    if (tb) { tb.position.set(a, 0, b); g.add(tb); ctx.collider(g, 0.6, 0.9, 0.6, a, 0.45, b); continue; }
    const dr = cyl(0.29, 0.29, 0.88, drumM, { y: 0.44 });
    dr.position.x = a; dr.position.z = b; g.add(dr);
    for (const y of [0.3, 0.6]) { const ring = cyl(0.295, 0.295, 0.02, drumM, { x: a, y, z: b }); g.add(ring); }
    // bordas enroladas (frisos toroidais) no topo e na base, tampa com dois bujões
    for (const y of [0.012, 0.872]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.284, 0.008, 6, 40), drumM); t.rotation.x = Math.PI / 2; t.position.set(a, y, b); g.add(t); }
    g.add(cyl(0.276, 0.276, 0.006, drumM, { x: a, y: 0.877, z: b, seg: 32 }));
    for (const [bx2, bz2, rr] of [[0.18, 0, 0.032], [-0.16, 0.05, 0.022]]) { g.add(cyl(rr, rr, 0.016, 'metal_cinza', { x: a + bx2, y: 0.888, z: b + bz2, seg: 8 })); g.add(cyl(rr * 0.55, rr * 0.55, 0.006, 'metal_preto', { x: a + bx2, y: 0.897, z: b + bz2, seg: 6 })); }
    ctx.collider(g, 0.6, 0.9, 0.6, a, 0.45, b);
  }
  const galM = new THREE.MeshStandardMaterial({ color: 0xe8c14a, roughness: 0.5 });
  const blueM = new THREE.MeshStandardMaterial({ color: 0x1d5fb8, roughness: 0.4 });
  for (let i = 0; i < 5; i++) {
    const m = i === 4 ? blueM : galM, [a, b] = L(x0 + 3.4 + i * 0.3, z0 + 0.22), y0 = i > 2 ? 0.4 : 0;
    const gp = tp('galao');
    if (gp) {
      if (i === 4) gp.traverse((o) => { if (o.isMesh && /amarelo/.test(o.material.name)) o.material = blueM; });
      gp.position.set(a, y0, b); g.add(gp);
      g.add(decal(0.16, 0.12, G.noticeTex('rotulo_oleo', 'ÓLEO', ['LUBRIFICANTE', '1 L'], { bg: '#ffffff', accent: '#c8102e', w: 128, h: 96 }), { x: a, y: y0 + 0.17, z: b + 0.0895 }));
      continue;
    }
    const gl = rbox(0.28, 0.34, 0.18, 0.03, m, {}); gl.position.set(a, y0 + 0.17, b); g.add(gl);
    // alça vazada no ombro + bocal com tampa rosqueada (tudo dentro dos 0,40 m de altura)
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 20, Math.PI), m); hd.position.set(a - 0.05, y0 + 0.34, b); g.add(hd);
    g.add(cyl(0.022, 0.022, 0.03, m, { x: a + 0.08, y: y0 + 0.355, z: b, seg: 14 }));
    g.add(cyl(0.026, 0.026, 0.02, 'plastico_preto', { x: a + 0.08, y: y0 + 0.38, z: b, seg: 14 }));
    g.add(decal(0.16, 0.12, G.noticeTex('rotulo_oleo', 'ÓLEO', ['LUBRIFICANTE', '1 L'], { bg: '#ffffff', accent: '#c8102e', w: 128, h: 96 }), { x: a, y: y0 + 0.17, z: b + 0.091 }));
  }
  // coletor de óleo usado (funil sobre rodas com tubo)
  const colGlb = tp('coletor');   // Blender: tanque com visor, funil com grelha, haste, alça, dreno e rodízios
  const col = colGlb || group('coletor');
  if (!colGlb) {
  col.add(cyl(0.3, 0.25, 0.7, new THREE.MeshStandardMaterial({ color: 0xd7a31a, roughness: 0.4, metalness: 0.3 }), { y: 0.55 }));
  col.add(cyl(0.45, 0.06, 0.25, new THREE.MeshStandardMaterial({ color: 0xd7a31a, roughness: 0.4, metalness: 0.3 }), { y: 1.75 }));
  col.add(cyl(0.025, 0.025, 1.0, 'metal_cinza', { y: 1.25 }));
  for (let i = 0; i < 3; i++) { const a = i * 2.1; col.add(sphere(0.05, 'borracha', { x: Math.cos(a) * 0.25, y: 0.05, z: Math.sin(a) * 0.25, seg: 10 })); }
  }
  const [cxx, czz] = L(x1 - 1.6, z1 - 2.0); col.position.set(cxx, 0, czz); g.add(col);
  ctx.collider(g, 0.6, 1.9, 0.6, cxx, 0.95, czz);
  // pôster de lubrificantes Shell Helix (foto 01)
  const pst = signTexture('poster_lubrificantes', 512, 384, (c, W, Hh) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.fillStyle = G.SHELL_YELLOW; c.fillRect(0, 0, W, 54);
    c.fillStyle = G.SHELL_RED; c.font = `800 26px ${BOLD_FONT}`; c.fillText('LUBRIFICANTES SHELL HELIX', 20, 36);
    for (let i = 0; i < 12; i++) { const x = 20 + (i % 4) * 122, y = 72 + Math.floor(i / 4) * 102; c.fillStyle = '#f2f2f2'; c.fillRect(x, y, 112, 92); c.fillStyle = ['#c8102e', '#f2b900', '#2a6ebb', '#222'][i % 4]; c.fillRect(x + 40, y + 12, 30, 60); c.fillStyle = '#333'; c.font = '600 11px sans-serif'; c.fillText('Helix ' + ['HX5', 'HX7', 'HX8', 'Ultra'][i % 4], x + 28, y + 86); }
  });
  g.add(decal(1.1, 0.82, pst, { x: L(x0 + 4.3, 0)[0], y: 1.55, z: L(0, z0 + 0.08)[1] }));
  // carrinho de compras e cone no canto (foto 01)
  const cart = group('carrinho');
  for (const [x, z] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.35], [0.25, 0.35]]) cart.add(sphere(0.05, 'borracha', { x, y: 0.05, z, seg: 10 }));
  // cesto de arame zincado: fios verticais a cada 5 cm, 5 aros horizontais, fundo em grade e
  // alça — mesmo volume 0,55 × 0,50 × 0,85 m do modelo anterior
  const wireM = new THREE.MeshStandardMaterial({ color: 0xaab0b6, metalness: 0.85, roughness: 0.32 });
  const wires = group('cesto');
  const W = 0.55, Hc = 0.5, Dc = 0.85, yb = 0.35, rw = 0.004;
  const vert = (x, z) => wires.add(cyl(rw, rw, Hc, wireM, { x, y: yb + Hc / 2, z, seg: 5, shadow: false }));
  for (let x = -W / 2; x <= W / 2 + 1e-6; x += W / 11) { vert(x, -Dc / 2); vert(x, Dc / 2); }
  for (let z = -Dc / 2 + Dc / 17; z < Dc / 2 - 1e-6; z += Dc / 17) { vert(-W / 2, z); vert(W / 2, z); }
  for (let k = 0; k <= 4; k++) {
    const y = yb + 0.02 + k * (Hc - 0.02) / 4, rr = k === 4 ? 0.007 : rw;
    for (const sz of [-1, 1]) wires.add(box(W, rr * 2, rr * 2, wireM, { y, z: sz * Dc / 2, shadow: false }));
    for (const sx of [-1, 1]) wires.add(box(rr * 2, rr * 2, Dc, wireM, { x: sx * W / 2, y, shadow: false }));
  }
  for (let x = -W / 2; x <= W / 2 + 1e-6; x += W / 11) wires.add(box(rw * 2, rw * 2, Dc, wireM, { x, y: yb, shadow: false }));
  for (let z = -Dc / 2; z <= Dc / 2 + 1e-6; z += Dc / 8) wires.add(box(W, rw * 2, rw * 2, wireM, { y: yb, z, shadow: false }));
  mergeChildren(wires);
  cart.add(wires);
  cart.add(box(0.56, 0.02, 0.86, 'metal_cinza', { y: 0.33 }));
  // alça com empunhadura plástica vermelha
  // alça: empunhadura plástica vermelha sobre o aro superior traseiro (dentro do volume do cesto)
  cart.add(cyl(0.014, 0.014, 0.4, new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.5 }), { y: 0.83, z: 0.405, seg: 10 }).rotateZ(Math.PI / 2));
  // rodízios: garfo + roda
  for (const [x, z] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.35], [0.25, 0.35]]) cart.add(box(0.03, 0.06, 0.03, 'metal_cinza', { x, y: 0.12, z }));
  cart.position.set(...L(x0 + 0.5, z1 - 0.6).flatMap((v, i) => (i === 0 ? [v, 0] : [v]))); cart.rotation.y = 0.4;
  g.add(cart);
  ctx.collider(g, 0.6, 1.0, 0.9, cart.position.x, 0.5, cart.position.z);
  return g;
}

// ============================================================ SANITÁRIOS ====
function toilet() {
  const g = group('vaso_sanitario');
  const glb = escPart('escC', 'vaso');   // Blender: bacia, assento, tampa oval, caixa, dobradiças, válvula, papeleira com rolo
  if (glb) { g.add(glb); return g; }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.12, 0.18], [0.17, 0.36], [0.19, 0.4], [0, 0.4]].map(([a, b]) => new THREE.Vector2(a, b)), 24), M('louca_branca'));
  bowl.scale.set(1, 1, 1.3); bowl.castShadow = true; g.add(bowl);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 24), M('plastico_branco'));
  seat.rotation.x = Math.PI / 2; seat.scale.set(1, 1.3, 1); seat.position.y = 0.42; g.add(seat);
  const lid = rbox(0.36, 0.03, 0.04, 0.01, 'plastico_branco', { y: 0.6, z: -0.25 }); lid.rotation.x = -0.15; g.add(lid);
  // tampa levantada: chapa oval com borda arredondada (mesma área 0,36 × 0,40 m)
  const ov = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; ov.push([Math.cos(a) * 0.18, Math.sin(a) * 0.2]); }
  const lidUp = extrude(ov, 0.017, 'plastico_branco', { bevel: 0.004, bevelSeg: 2 });
  lidUp.position.set(0, 0.62, -0.27); g.add(lidUp);
  // dobradiças cromadas da tampa
  for (const sx of [-0.12, 0.12]) g.add(cyl(0.012, 0.012, 0.04, 'cromado', { x: sx, y: 0.425, z: -0.26, seg: 12 }).rotateZ(Math.PI / 2));
  // válvula de descarga cromada na parede
  g.add(box(0.12, 0.12, 0.02, 'cromado', { y: 1.0, z: -0.33 }));
  g.add(cyl(0.025, 0.025, 0.02, 'cromado', { y: 1.0, z: -0.31, seg: 12 }).rotateX(Math.PI / 2));
  // papeleira
  g.add(cyl(0.07, 0.07, 0.1, 'plastico_branco', { x: 0.35, y: 0.7, z: -0.2, seg: 14 }).rotateZ(Math.PI / 2));
  return g;
}
function urinal() {
  const g = group('mictorio');
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), M('louca_branca'));
  body.scale.set(0.9, 1.6, 0.8); body.rotation.x = Math.PI / 2 + 0.2; body.position.set(0, 0.85, 0.05);
  body.material = M('louca_branca'); body.castShadow = true; g.add(body);
  g.add(box(0.34, 0.55, 0.06, 'louca_branca', { y: 0.82, z: -0.01 }));
  g.add(cyl(0.02, 0.02, 0.35, 'cromado', { y: 1.33, z: 0.0, seg: 10 }));
  g.add(box(0.08, 0.06, 0.06, 'cromado', { y: 1.52, z: 0.02 }));
  return g;
}
function partitionDoor(ctx, w, h, label) {
  const pivot = group('porta_cabine'); pivot.userData.noMerge = true;
  const leaf = box(w, h, 0.035, Msized('porcelanato_textura', w, h, 1.2), { x: w / 2, y: h / 2 + 0.15 });
  pivot.add(leaf);
  pivot.add(box(0.05, 0.08, 0.02, 'cromado', { x: w - 0.08, y: 1.05, z: 0.025 }));
  // dobradiças de pino (2) e indicador livre/ocupado sobre o trinco
  for (const y of [0.45, 1.85]) pivot.add(cyl(0.011, 0.011, 0.09, 'cromado', { x: 0.0, y, z: 0, seg: 10 }));
  pivot.add(cyl(0.018, 0.018, 0.01, 'cromado', { x: w - 0.08, y: 1.13, z: 0.022, seg: 14 }).rotateX(Math.PI / 2));
  pivot.add(cyl(0.012, 0.012, 0.004, new THREE.MeshStandardMaterial({ color: 0x1f9d3a, roughness: 0.4 }), { x: w - 0.08, y: 1.13, z: 0.029, seg: 12 }).rotateX(Math.PI / 2));
  const st = { open: false, a: 0 };
  ctx.collide(leaf, { dynamic: true, walk: false });
  ctx.onUpdate((dt) => { const goal = st.open ? -1.5 : 0; if (Math.abs(goal - st.a) > 1e-3) { st.a += (goal - st.a) * Math.min(1, dt * 6); pivot.rotation.y = st.a; ctx.collision.refreshElement(ctx.current || pivot.userData.elementId); } });
  ctx.interact(leaf, { label: () => (st.open ? `Fechar ${label}` : `Abrir ${label}`), icon: '🚪', action: () => { st.open = !st.open; ctx.services.audio?.door('cabine', st.open); } });
  pivot.userData.state = st;
  return pivot;
}

export function sanitario(d, ctx) {
  const { x0, x1, z0, z1, mictorios, cabines, lado } = d.dims;
  const g = group('sanitario');
  const L = (x, z) => [x - d.pos[0], z - d.pos[2]];
  const ti = 0.075; // meia espessura das paredes
  const ix0 = x0 + ti, ix1 = x1 - ti, iz0 = z0 + ti, iz1 = z1 - ti;
  const sinkOnEast = lado === 'masc';
  const counterX = sinkOnEast ? ix1 - 0.28 : ix0 + 0.28;
  const cabX0 = sinkOnEast ? ix0 : ix1 - 1.45;
  const cabX1 = sinkOnEast ? ix0 + 1.45 : ix1;
  // --- revestimento das paredes internas: porcelanato bege 120×60 (foto 13)
  {
    const HH = 2.9, e = 0.004;
    const clad = (w, h, x, y, z, ry) => g.add(plane(w, h, Msized('porcelanato_parede_wc', w, h, 1.2), { x, y, z, ry, shadow: false }));
    const [cx0] = L(ix0, 0), [cx1] = L(ix1, 0), [, cz0] = L(0, iz0), [, cz1] = L(0, iz1);
    const rw = ix1 - ix0, rd = iz1 - iz0, mz = (cz0 + cz1) / 2, mx = (cx0 + cx1) / 2;
    clad(rd, HH, cx0 + e, HH / 2, mz, Math.PI / 2);   // parede oeste
    clad(rd, HH, cx1 - e, HH / 2, mz, -Math.PI / 2);  // parede leste
    clad(rw, HH, mx, HH / 2, cz0 + e, 0);              // parede do fundo
    // parede da fachada: contorna o vão da porta (0,9 m) e a bandeira
    const dx0 = (lado === 'masc' ? -5.95 : -3.95) - d.pos[0], dx1 = dx0 + 0.9;
    if (dx0 - cx0 > 0.02) clad(dx0 - cx0, HH, (cx0 + dx0) / 2, HH / 2, cz1 - e, Math.PI);
    if (cx1 - dx1 > 0.02) clad(cx1 - dx1, HH, (dx1 + cx1) / 2, HH / 2, cz1 - e, Math.PI);
    clad(0.9, 0.1, (dx0 + dx1) / 2, 2.15, cz1 - e, Math.PI);
    clad(0.9, HH - 2.78, (dx0 + dx1) / 2, (2.78 + HH) / 2, cz1 - e, Math.PI);
  }
  // --- bancada com 2 cubas esculpidas (foto 14)
  const cz0 = iz1 - 1.5, cz1 = iz1 - 3.4;
  const [bx, bz] = L(counterX, (cz0 + cz1) / 2);
  const cl = Math.abs(cz1 - cz0);
  const counter = group('bancada_pia');
  counter.add(box(0.55, 0.06, cl, 'marmore_sintetico', { y: 0.86 }));
  counter.add(boxB(0.5, 0.83, cl - 0.04, Msized('porcelanato_textura', 0.5, cl, 1.2), { x: sinkOnEast ? 0.02 : -0.02 }));
  for (const s of [-0.45, 0.45]) {
    const sink = box(0.4, 0.02, 0.4, new THREE.MeshStandardMaterial({ color: 0xdcd2bd, roughness: 0.25 }), { y: 0.83, z: s * cl / 2.4 });
    sink.rotation.z = (sinkOnEast ? 1 : -1) * 0.12; counter.add(sink);
    counter.add(box(0.12, 0.004, 0.03, 'metal_preto', { y: 0.81, z: s * cl / 2.4 + 0.08 }));
    // torneira gourmet alta (cromada)
    const fx = sinkOnEast ? 0.2 : -0.2;
    counter.add(cyl(0.02, 0.025, 0.04, 'cromado', { x: fx, y: 0.91, z: s * cl / 2.4, seg: 10 }));
    counter.add(tube([[fx, 0.9, s * cl / 2.4], [fx, 1.18, s * cl / 2.4], [fx * 0.2, 1.22, s * cl / 2.4], [-fx * 0.2, 1.12, s * cl / 2.4]], 0.012, 'cromado', { seg: 12, radial: 6 }));
  }
  // espelho/vidro sobre a bancada
  counter.add(box(0.01, 0.9, cl, 'espelho', { x: sinkOnEast ? 0.27 : -0.27, y: 1.5 }));
  counter.position.set(bx, 0, bz);
  g.add(counter);
  ctx.collider(g, 0.55, 0.9, cl, bx, 0.45, bz);
  // dispenser de papel toalha (foto 14) + saboneteira
  const disp = group('dispenser');
  disp.add(rbox(0.12, 0.38, 0.3, 0.03, 'plastico_bege', {}));
  disp.add(cyl(0.05, 0.05, 0.02, 'plastico_branco', { y: -0.05, x: sinkOnEast ? -0.065 : 0.065, seg: 16 }).rotateZ(Math.PI / 2));
  disp.position.set(...L(sinkOnEast ? ix1 - 0.07 : ix0 + 0.07, cz0 + 0.35).flatMap((v, i) => (i === 0 ? [v, 1.35] : [v])));
  g.add(disp);
  const soap = rbox(0.08, 0.18, 0.1, 0.02, 'plastico_branco', {}); soap.position.set(...L(sinkOnEast ? ix1 - 0.05 : ix0 + 0.05, (cz0 + cz1) / 2).flatMap((v, i) => (i === 0 ? [v, 1.2] : [v]))); g.add(soap);
  // lixeira basculante grande (foto 14)
  const bin = group('lixeira_wc');
  bin.add(rbox(0.38, 0.62, 0.3, 0.04, 'plastico_bege', { y: 0.31 }));
  bin.add(rbox(0.4, 0.18, 0.32, 0.06, 'plastico_branco', { y: 0.68 }));
  bin.add(box(0.39, 0.03, 0.31, 'plastico_preto', { y: 0.6 }));
  bin.position.set(...L(sinkOnEast ? ix1 - 0.25 : ix0 + 0.25, cz0 + 0.3).flatMap((v, i) => (i === 0 ? [v, 0] : [v])));
  g.add(bin);
  // --- 3 cabines (divisórias em porcelanato texturizado, fotos 12/13)
  const cabW = 1.05, ch = 2.1;
  const czStart = iz1 - 0.95;
  for (let i = 0; i < cabines; i++) {
    const za = czStart - i * cabW, zb = za - cabW;
    const front = sinkOnEast ? cabX1 : cabX0;
    // divisória lateral (entre cabines)
    const [px, pz] = L((cabX0 + cabX1) / 2, za);
    if (i === 0) g.add(ctx.collide(boxB(1.45, ch, 0.04, Msized('porcelanato_textura', 1.45, ch, 1.2), { x: px, z: pz })));
    const [px2, pz2] = L((cabX0 + cabX1) / 2, zb);
    g.add(ctx.collide(boxB(1.45, ch, 0.04, Msized('porcelanato_textura', 1.45, ch, 1.2), { x: px2, z: pz2 })));
    // frente: montante fixo + porta
    const [fx, fz] = L(front, za - 0.08);
    g.add(ctx.collide(boxB(0.04, ch, 0.16, Msized('porcelanato_textura', 0.2, ch, 1.2), { x: fx, z: fz })));
    const door = partitionDoor(ctx, cabW - 0.2, ch - 0.25, `cabine ${i + 1}`);
    const [dx, dz] = L(front, za - 0.16);
    door.position.set(dx, 0, dz);
    door.rotation.y = Math.PI / 2;
    g.add(door);
    // vaso
    const t = toilet();
    const [tx, tz] = L(sinkOnEast ? cabX0 + 0.35 : cabX1 - 0.35, (za + zb) / 2);
    t.position.set(tx, 0, tz); t.rotation.y = sinkOnEast ? Math.PI / 2 : -Math.PI / 2;
    g.add(t);
    ctx.collider(g, 0.6, 0.45, 0.45, tx, 0.22, tz);
    // cabide
    g.add(box(0.03, 0.03, 0.06, 'cromado', { x: L(front, 0)[0] + (sinkOnEast ? -0.04 : 0.04), y: 1.75, z: L(0, (za + zb) / 2)[1] }));
  }
  // --- mictórios à frente (parede do fundo), com divisórias (apenas masculino)
  for (let i = 0; i < mictorios; i++) {
    const u = urinal();
    const span = ix1 - ix0;
    const [ux, uz] = L(ix0 + span * (i + 0.5) / mictorios, iz0 + 0.04);
    u.position.set(ux, 0, uz);
    g.add(u);
    if (i > 0) g.add(ctx.collide(boxB(0.03, 1.2, 0.45, 'vidro_jateado', { x: L(ix0 + span * i / mictorios, 0)[0], y: 0.5, z: uz + 0.25 })));
    ctx.interact(u.children[1], { label: 'Acionar descarga', icon: '🚽', action: () => ctx.services.audio?.flush() });
  }
  // ralos
  const raloTex = signTexture('ralo_grelha', 128, 128, (c, W2, H2) => { c.fillStyle = '#c9ccce'; c.fillRect(0, 0, W2, H2); c.fillStyle = '#2a2c2e'; for (let k = 0; k < 7; k++) c.fillRect(14, 14 + k * 15, W2 - 28, 7); c.strokeStyle = '#8d9093'; c.lineWidth = 4; c.strokeRect(2, 2, W2 - 4, H2 - 4); });
  for (const zz of [iz0 + 1.0, iz1 - 1.0]) {
    const ralo = decal(0.15, 0.15, raloTex, { x: L((ix0 + ix1) / 2, 0)[0], y: 0.003, z: L(0, zz)[1] });
    ralo.rotation.x = -Math.PI / 2; ralo.material.metalness = 0.8; ralo.material.roughness = 0.35; g.add(ralo);
  }
  // aviso (amarelo) na parede (foto 13)
  g.add(decal(0.22, 0.3, G.noticeTex('aviso_wc_' + lado, 'ATENÇÃO', ['Mantenha o', 'banheiro limpo', 'Não jogue papel', 'no vaso'], { bg: '#fff36b', accent: '#c8102e', w: 128, h: 180 }), { x: L(sinkOnEast ? ix0 + 0.01 : ix1 - 0.01, 0)[0], y: 1.6, z: L(0, iz1 - 0.3)[1], ry: sinkOnEast ? Math.PI / 2 : -Math.PI / 2 }));
  return g;
}

export function wc_simples(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const g = group('wc_simples');
  const L = (x, z) => [x - d.pos[0], z - d.pos[2]];
  const t = toilet(); t.position.set(...L(x0 + 0.5, z0 + 0.45).flatMap((v, i) => (i === 0 ? [v, 0] : [v]))); g.add(t);
  ctx.collider(g, 0.45, 0.45, 0.6, t.position.x, 0.22, t.position.z);
  // Blender: gabinete com portas e puxadores, tampo de granito, cuba, torneira, espelho e prateleira
  const mv = x0 === 8 && z0 === -18 && d.pos[0] === 9.9 && d.pos[2] === -16.6 && escPart('escC', 'wc_simples_moveis');
  if (mv) { g.add(mv); const [sx0, sz0] = L(x0 + 1.5, z0 + 0.3); ctx.collider(g, 0.7, 0.85, 0.45, sx0, 0.42, sz0); return g; }
  // pia com gabinete, espelho e prateleira preta (vídeos 08/11/12)
  const [sx, sz] = L(x0 + 1.5, z0 + 0.3);
  g.add(boxB(0.7, 0.8, 0.45, 'mdf_preto', { x: sx, z: sz }));
  g.add(box(0.72, 0.04, 0.47, 'granito_preto', { x: sx, y: 0.82, z: sz }));
  g.add(cyl(0.18, 0.14, 0.12, 'louca_branca', { x: sx, y: 0.9, z: sz }));
  g.add(tube([[sx, 0.84, sz - 0.2], [sx, 1.05, sz - 0.2], [sx, 1.05, sz - 0.08]], 0.012, 'cromado', { seg: 8, radial: 6 }));
  g.add(box(0.75, 0.6, 0.01, 'espelho', { x: sx, y: 1.45, z: L(0, z0 + 0.08)[1] }));
  g.add(box(0.8, 0.03, 0.2, 'mdf_preto', { x: sx, y: 1.8, z: L(0, z0 + 0.18)[1] }));
  ctx.collider(g, 0.7, 0.85, 0.45, sx, 0.42, sz);
  return g;
}
