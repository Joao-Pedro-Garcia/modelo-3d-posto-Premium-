// =============================================================================
// building.js — edificação: paredes, pisos, forros, fachadas, portas, vidros,
// guichês do caixa, letreiros e comunicação visual da fachada.
// =============================================================================
import * as THREE from 'three';
import { box, boxB, rbox, cyl, plane, decal, group, tube, wallWithOpenings, mat, sphere, mergeChildren } from './helpers.js';
import { M, Msized, emissiveFor } from '../core/Materials.js';
import { signTexture, BOLD_FONT, SIGN_FONT, fitText } from '../core/Textures.js';
import * as G from './graphics.js';
import { SITE } from '../config/station.config.js';
import { extinguisher } from './forecourt.js';
import { escPart, escMats } from './office.js';
import { assetPart } from '../core/Assets.js';

const P = SITE.pisoEdificio, H = SITE.peDireito, A = SITE.alaA, B = SITE.alaB, TOP = SITE.alturaFachada;

// ================================================================= PAREDE ====
export function parede(d, ctx) {
  const { w, h, d: t } = d.dims;
  const ops = (d.aberturas || []).map((o) => ({ x0: o.em, x1: o.em + o.larg, y0: o.y0, y1: o.y1 }));
  const g = wallWithOpenings(w, h, t, d.material, ops, { materialIn: d.materialInterno, texSize: 1.2 });
  g.traverse((o) => { if (o.isMesh) ctx.collide(o, { walk: false }); });
  // bandeiras (vidro fixo acima das portas): vidro jateado com moldura de alumínio
  for (const o of (d.aberturas || []).filter((o) => String(o.ref || '').startsWith('BANDEIRA'))) {
    const bw = o.larg, bh = o.y1 - o.y0, bx = o.em + bw / 2, by = (o.y0 + o.y1) / 2;
    g.add(box(bw - 0.04, bh - 0.04, 0.008, 'vidro_jateado', { x: bx, y: by, shadow: false }));
    for (const [fw, fh, fx, fy] of [[bw, 0.03, bx, o.y0 + 0.015], [bw, 0.03, bx, o.y1 - 0.015], [0.03, bh, o.em + 0.015, by], [0.03, bh, o.em + bw - 0.015, by]])
      g.add(box(fw, fh, 0.05, 'aluminio', { x: fx, y: fy, shadow: false }));
  }
  // rodapé interno (onde há pintura)
  if (String(d.materialInterno || '').startsWith('pintura')) {
    let cursor = 0;
    const segs = [];
    for (const o of [...ops].filter((o) => o.y0 < 0.1).sort((a, b) => a.x0 - b.x0)) { segs.push([cursor, o.x0]); cursor = o.x1; }
    segs.push([cursor, w]);
    for (const [a, b] of segs) if (b - a > 0.05) g.add(box(b - a, 0.08, 0.012, 'porcelanato_claro', { x: (a + b) / 2, y: 0.04, z: -t / 2 - 0.006, shadow: false }));
  }
  return g;
}

// ==================================================== PISOS INTERNOS ========
export function pisos_internos(d, ctx) {
  const g = group('pisos');
  const slab = (x0, x1, z0, z1, matName, ts = 1.2) => {
    const w = x1 - x0, dd = z1 - z0;
    const m = box(w, P + 0.2, dd, Msized(matName, w, dd, ts), { x: (x0 + x1) / 2, y: (P - 0.2) / 2, z: (z0 + z1) / 2, shadow: false });
    g.add(ctx.collide(m));
  };
  slab(A.x0, -7.5, A.zFundo, A.zFachada, 'porcelanato_bege');
  slab(-7.5, -1.5, A.zFundo, A.zFachada, 'porcelanato_claro');
  // Troca de Óleo: piso cerâmico cinza
  const w = 6, dd = 6;
  const tm = new THREE.MeshStandardMaterial({ color: 0x9a9a96, roughness: 0.55 });
  g.add(ctx.collide(box(w, P + 0.2, dd, tm, { x: 1.5, y: (P - 0.2) / 2, z: -15, shadow: false })));
  slab(4.5, B.x0, A.zFundo, A.zFachada, 'porcelanato_claro');
  slab(B.x0, B.x1, B.z0, B.z1, 'porcelanato_claro');
  // soleira/rampa da Ala B (sem passeio elevado em frente)
  g.add(ctx.collide(box(0.5, P, 9, 'granito_preto', { x: B.x0 - 0.25, y: P / 2, z: -7.5 })));
  return g;
}

// ========================================================== FORROS/LUZES ====
const ROOMS = [
  // [nome, grupo luz, x0,x1,z0,z1, material forro, lumináriasX, lumináriasZ, rectLight]
  ['Loja', 'loja', A.x0, -7.5, A.zFundo, A.zFachada, 'gesso_forro', 4, 3, true],
  ['WC Masculino', 'wc', -7.5, -4.5, A.zFundo, A.zFachada, 'gesso_forro', 1, 3, true],
  ['WC Feminino', 'wc', -4.5, -1.5, A.zFundo, A.zFachada, 'gesso_forro', 1, 3, true],
  ['Troca de Óleo', 'troca', -1.5, 4.5, A.zFundo, A.zFachada, 'metal_branco', 2, 2, true],
  ['Caixa', 'caixa', 4.5, B.x0, -15, A.zFachada, 'gesso_forro', 1, 1, true],
  ['Depósito', 'deposito', 4.5, B.x0, A.zFundo, -15, 'gesso_forro', 1, 1, false],
  ['Escritório', 'escritorio', B.x0, 11.8, -15.2, -9.8, 'gesso_forro', 1, 2, true],
  ['Sala de apoio', 'apoio', 11.8, B.x1, -15.2, -9.8, 'gesso_forro', 1, 2, true],
  ['WC funcionários', 'wc_esc', B.x0, 11.8, A.zFundo, -15.2, 'gesso_forro', 1, 1, false],
  ['Arquivo', 'deposito', 11.8, B.x1, A.zFundo, -15.2, 'gesso_forro', 2, 1, false],
  ['Administração', 'adm', B.x0, 12.9, -9.8, B.z1, 'gesso_forro', 2, 2, true],
  ['Administração (leste)', 'adm', 12.9, B.x1, -7.4, B.z1, 'gesso_forro', 1, 2, false],
  ['WC Diretoria', 'wc_dir', 12.9, B.x1, -9.8, -7.4, 'gesso_forro', 1, 1, false],
];
let _officeCeil = null;
function officeCeilM() {
  if (!_officeCeil) { _officeCeil = M('gesso_forro').clone(); _officeCeil.emissiveIntensity = 0.04; _officeCeil.name = 'gesso_forro_escritorio'; }
  return _officeCeil;
}
export function forros(d, ctx) {
  const g = group('forros');
  const panelGeo = new THREE.PlaneGeometry(0.6, 0.6);
  for (const [nome, grp, x0, x1, z0, z1, matName, nx, nz, rect] of ROOMS) {
    const w = x1 - x0, dd = z1 - z0, y = P + H;
    // Escritório, sala de apoio e administração: forro sem brilho próprio (o gesso
    // geral tem um leve emissivo de preenchimento); a claridade do forro vem do
    // rebote do piso (luz de área voltada para cima, abaixo).
    const office = grp === 'escritorio' || grp === 'adm' || grp === 'apoio';
    const ceilMat = office ? officeCeilM() : matName;
    const ceil = box(w, 0.04, dd, ceilMat, { x: (x0 + x1) / 2, y: y + 0.02, z: (z0 + z1) / 2, shadow: true });
    g.add(ceil);
    // sanca (rebaixo perimetral) no escritório/administração (vídeo 01) com tabica:
    // friso de sombra de 1,5 cm na aresta interna, onde o rebaixo encontra o forro
    if (grp === 'escritorio' || grp === 'adm') {
      for (const [sx, sz, sw, sd] of [[(x0 + x1) / 2, z0 + 0.25, w, 0.5], [(x0 + x1) / 2, z1 - 0.25, w, 0.5], [x0 + 0.25, (z0 + z1) / 2, 0.5, dd], [x1 - 0.25, (z0 + z1) / 2, 0.5, dd]]) g.add(box(sw, 0.12, sd, ceilMat, { x: sx, y: y - 0.06, z: sz, shadow: false }));
      const tabM = new THREE.MeshStandardMaterial({ color: 0x8c8a85, roughness: 0.9 });
      const iw = w - 1.0, id = dd - 1.0;
      for (const [tx, tz, tw, td] of [[(x0 + x1) / 2, z0 + 0.5 + 0.0075, iw, 0.015], [(x0 + x1) / 2, z1 - 0.5 - 0.0075, iw, 0.015], [x0 + 0.5 + 0.0075, (z0 + z1) / 2, 0.015, id], [x1 - 0.5 - 0.0075, (z0 + z1) / 2, 0.015, id]]) g.add(box(tw, 0.01, td, tabM, { x: tx, y: y - 0.005, z: tz, shadow: false }));
    }
    if (office && rect) {
      const up = new THREE.RectAreaLight(0xfff6e8, 0.9, Math.min(w * 0.8, 4.5), Math.min(dd * 0.8, 4));
      up.position.set((x0 + x1) / 2, P + 0.2, (z0 + z1) / 2); up.lookAt((x0 + x1) / 2, P + 5, (z0 + z1) / 2);
      g.add(up); ctx.addRoomLight(grp, up);
    }
    const em = emissiveFor(grp, 0xfffaf0, 2.2);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const px = x0 + (i + 0.5) * (w / nx), pz = z0 + (k + 0.5) * (dd / nz);
      const p = new THREE.Mesh(grp === 'loja' ? new THREE.CircleGeometry(0.11, 20) : panelGeo, em);
      // difusor rente à face inferior da moldura (antes ficava 1 cm DENTRO dela e a
      // luminária aparecia como um quadrado cinza apagado)
      p.position.set(px, grp === 'loja' ? y - 0.002 : y - 0.0125, pz); p.rotation.x = Math.PI / 2;
      g.add(p);
      if (grp !== 'loja') g.add(box(0.64, 0.015, 0.64, 'metal_branco', { x: px, y: y - 0.004, z: pz, shadow: false }));
    }
    if (rect) {
      const rl = new THREE.RectAreaLight(0xfff6e8, 3.2, Math.min(w * 0.75, 4), Math.min(dd * 0.75, 3.5));
      rl.position.set((x0 + x1) / 2, y - 0.05, (z0 + z1) / 2);
      rl.lookAt((x0 + x1) / 2, 0, (z0 + z1) / 2);
      g.add(rl);
      ctx.addRoomLight(grp, rl);
    }
    // interruptor (interativo) junto à porta principal de cada ambiente
  }
  // laje/telhado plano da edificação (visto do alto) com platibanda
  const roofM = new THREE.MeshStandardMaterial({ color: 0x8d8f8f, roughness: 0.9 });
  g.add(box(A.x1 - A.x0, 0.2, A.zFachada - A.zFundo, roofM, { x: (A.x0 + A.x1) / 2, y: TOP - 0.6, z: (A.zFundo + A.zFachada) / 2 }));
  g.add(box(B.x1 - B.x0, 0.2, B.z1 - A.zFachada, roofM, { x: (B.x0 + B.x1) / 2, y: TOP - 0.6, z: (A.zFachada + B.z1) / 2 }));
  // caixas d'água e condensadoras no telhado (detalhe genérico)
  g.add(cyl(0.7, 0.6, 1.1, 'plastico_branco', { x: -12, y: TOP - 0.5 + 0.55, z: -16.5 }));
  for (const x of [10, 11.4, 13.6]) g.add(boxB(0.85, 0.6, 0.35, 'plastico_branco', { x, y: TOP - 0.5, z: -16.8 }));
  return g;
}

// ============================================================== FACHADAS ====
function band(g, x0, x1, z, { y0 = 2.95, y1 = 3.85, axis = 'x', out = 1 } = {}) {
  const tex = G.bandTex(0.28);
  const len = Math.abs(x1 - x0);
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, envMapIntensity: 0.7 });
  const b = axis === 'x'
    ? box(len, y1 - y0, 0.08, [M('acm_branco'), M('acm_branco'), M('acm_branco'), M('acm_branco'), m, m], { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: z + out * 0.04 })
    : box(0.08, y1 - y0, len, [m, m, M('acm_branco'), M('acm_branco'), M('acm_branco'), M('acm_branco')], { x: z + out * 0.04, y: (y0 + y1) / 2, z: (x0 + x1) / 2 });
  g.add(b);
}
function signPanel(g, text, cx, z, w, { y0 = 2.82, y1 = 3.95, axis = 'x', out = 1, icons = false } = {}) {
  const tex = G.facadeTextTex(text, 1024, Math.round(1024 * (y1 - y0) / w), { icons });
  const fm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.0 });
  fm.userData.nightGlow = 0.25;
  const white = M('acm_branco');
  const mats = axis === 'x' ? [white, white, white, white, fm, fm] : [fm, fm, white, white, white, white];
  const b = axis === 'x' ? box(w, y1 - y0, 0.12, mats, { x: cx, y: (y0 + y1) / 2, z: z + out * 0.06 }) : box(0.12, y1 - y0, w, mats, { x: z + out * 0.06, y: (y0 + y1) / 2, z: cx });
  g.add(b);
  return fm;
}
function pilaster(g, x, z, { w = 0.5, dd = 0.18, axis = 'x' } = {}) {
  const b = axis === 'x' ? boxB(w, TOP, dd, 'ceramica_branca', { x, z: z + dd / 2 - 0.02, texSize: 1.2 }) : boxB(dd, TOP, w, 'ceramica_branca', { x: z - dd / 2 + 0.02, z: x, texSize: 1.2 });
  g.add(b);
}
function domeCamera(x, y, z) {
  const g = group('camera');
  g.add(cyl(0.07, 0.07, 0.04, 'plastico_branco', { y: 0 }));
  g.add(sphere(0.06, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 }), { y: -0.03, sy: 0.8 }));
  g.position.set(x, y, z);
  return g;
}

// Lateral oeste da loja, voltada para a rua oeste (fotos rua01/rua03): letreiro
// branco com "Posto Premium" em vermelho, faixa amarelo/vermelho, vitrine coberta
// por adesivos promocionais (opaca) e pilar de canto revestido em pastilha branca.
export function fachada_lateral_loja(d, ctx) {
  const g = group('fachada_lateral_loja');
  const xw = A.x0 - 0.075, z0 = A.zFundo + 0.2, z1 = A.zFachada;
  const ry = -Math.PI / 2; // decalques voltados para −x
  // letreiro superior
  const sw = z1 - z0 - 1.1, sh = 0.85, sy = 3.42 + sh / 2;
  g.add(box(0.1, sh, sw, 'acm_branco', { x: xw - 0.05, y: sy, z: z0 + sw / 2 }));
  const st = signTexture('posto_premium_lateral', 1024, Math.round(1024 * sh / sw), (c, W, Hh) => {
    c.fillStyle = '#f6f6f4'; c.fillRect(0, 0, W, Hh);
    c.fillStyle = G.SHELL_RED; c.font = `800 ${Math.round(Hh * 0.62)}px ${BOLD_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Posto Premium', W / 2, Hh * 0.54);
  });
  const sm = new THREE.MeshStandardMaterial({ map: st, roughness: 0.4, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0 });
  sm.userData.nightGlow = 0.3;
  g.add(plane(sw - 0.04, sh - 0.04, sm, { x: xw - 0.101, y: sy, z: z0 + sw / 2, ry }));
  // faixa amarelo/vermelho (mesma da fachada)
  band(g, z0, z1 - 1.1, xw, { y0: 2.86, y1: 3.38, axis: 'z', out: -1 });
  // vitrine adesivada: caixilho de alumínio + vidro + adesivos promocionais genéricos
  const gz0 = z0 + 0.15, gz1 = z1 - 1.2, gw = gz1 - gz0, gh = 2.55, gy = P + 0.08 + gh / 2;
  g.add(box(0.06, gh + 0.08, gw + 0.08, 'aluminio', { x: xw - 0.03, y: gy, z: (gz0 + gz1) / 2 }));
  const adv = signTexture('adesivo_lateral', 1024, 512, (c, W, Hh) => {
    const gr = c.createLinearGradient(0, 0, W, Hh); gr.addColorStop(0, '#e7eef2'); gr.addColorStop(1, '#cfdbe2');
    c.fillStyle = gr; c.fillRect(0, 0, W, Hh);
    c.fillStyle = '#1d2c3a'; c.font = `800 52px ${BOLD_FONT}`; c.fillText('ENTRE PARA O TIME', 40, 90);
    c.font = `600 30px ${BOLD_FONT}`; c.fillText('promoção válida na loja', 42, 132);
    c.fillStyle = '#ffffff'; c.fillRect(W * 0.6, Hh * 0.12, W * 0.16, Hh * 0.8);
    c.fillStyle = G.SHELL_YELLOW; c.fillRect(W * 0.6, Hh * 0.12, W * 0.16, Hh * 0.1);
    c.fillStyle = G.SHELL_RED; c.font = `800 34px ${BOLD_FONT}`; c.fillText('Shell', W * 0.62, Hh * 0.38);
    c.fillStyle = '#2b2b2b'; c.font = `700 28px ${BOLD_FONT}`; c.fillText('HELIX', W * 0.62, Hh * 0.46);
    c.fillStyle = 'rgba(29,44,58,0.85)'; c.fillRect(40, Hh * 0.62, W * 0.5, Hh * 0.26);
    c.fillStyle = '#fff'; c.font = `700 30px ${BOLD_FONT}`; c.fillText('OFERTAS DA SEMANA', 60, Hh * 0.78);
  });
  const am = new THREE.MeshPhysicalMaterial({ map: adv, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 });
  g.add(plane(gw, gh, am, { x: xw - 0.065, y: gy, z: (gz0 + gz1) / 2, ry }));
  for (const zz of [gz0 + gw / 3, gz0 + 2 * gw / 3]) g.add(box(0.07, gh, 0.05, 'aluminio', { x: xw - 0.07, y: gy, z: zz }));
  // pilar de canto (SO) em pastilha cerâmica branca 10×10 com comunicado afixado
  const pz = z1 - 0.55;
  g.add(boxB(0.22, 3.4, 1.1, Msized('pastilha_branca', 1.1, 3.4, 0.6), { x: xw - 0.11, y: 1.7, z: pz }));
  const com = signTexture('comunicado_lateral', 256, 340, (c, W, Hh) => { c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#222'; c.font = `800 26px ${BOLD_FONT}`; c.fillText('COMUNICADO', 30, 42); c.fillStyle = '#666'; for (let i = 0; i < 12; i++) c.fillRect(24, 70 + i * 20, 200 - (i % 3) * 30, 6); });
  g.add(decal(0.42, 0.56, com, { x: xw - 0.225, y: 1.6, z: pz, ry }));
  ctx.collider(g, 0.25, 3.4, 1.1, xw - 0.11, 1.7, pz);
  return g;
}

export function fachada_a(d, ctx) {
  const g = group('fachada_a');
  const z = A.zFachada + 0.075; // face externa da parede
  const night = [];
  // pilastras entre módulos (foto 04)
  for (const x of [A.x0 + 0.1, -7.5, -1.5, 4.5]) pilaster(g, x, z);
  // Loja: faixa contínua (letreiro em elemento próprio)
  band(g, A.x0, -7.75, z);
  // Sanitários: faixas + painel branco central com pictogramas
  band(g, -7.25, -1.75, z, { y0: 2.95, y1: 3.85 });
  night.push(signPanel(g, 'Sanitários', -4.5, z + 0.04, 2.6, { icons: true }));
  // Troca de Óleo: faixa + painel
  band(g, -1.25, 4.25, z);
  night.push(signPanel(g, 'Troca de Óleo', 1.2, z + 0.04, 3.7, { y0: 2.95, y1: 3.92 }));
  // Caixa: faixa
  band(g, 4.75, B.x0 + 0.08, z);
  // rufo/pingadeira no topo da platibanda
  g.add(box(A.x1 - A.x0 + 0.3, 0.06, 0.35, 'metal_branco', { x: (A.x0 + A.x1) / 2, y: TOP + 0.03, z: A.zFachada }));
  // câmeras dome (fotos 01/07)
  g.add(domeCamera(-0.95, 3.0, z + 0.1), domeCamera(8.4, 3.0, -11.5), domeCamera(-7.2, 2.9, z + 0.1));
  // balcões de granito dos guichês (externos)
  for (const cx of [5.475, 7.075]) {
    g.add(box(1.55, 0.04, 0.38, 'granito_preto', { x: cx, y: P + 0.95, z: z + 0.17 }));
  }
  g.userData.nightMaterials = night;
  return g;
}

export function fachada_b(d, ctx) {
  const g = group('fachada_b');
  const x = B.x0 - 0.075;
  for (const zz of [A.zFachada, -9.8, B.z1]) pilaster(g, zz, x, { axis: 'z' });
  // faixa sobre a porta do Escritório
  band(g, -11.9, -9.95, x, { axis: 'z', out: -1 });
  // Administração: faixas laterais + painel branco
  band(g, -9.65, -3.15, x, { axis: 'z', out: -1 });
  const fm = signPanel(g, 'Administração', -6.4, x - 0.04, 4.9, { axis: 'z', out: -1, y0: 2.9, y1: 3.9 });
  // faixa lateral sul (parede z=-3) e rufo
  g.add(box(0.35, 0.06, B.z1 - A.zFachada + 0.3, 'metal_branco', { x: B.x0, y: TOP + 0.03, z: (A.zFachada + B.z1) / 2 }));
  g.add(box(B.x1 - B.x0 + 0.3, 0.06, 0.35, 'metal_branco', { x: (B.x0 + B.x1) / 2, y: TOP + 0.03, z: B.z1 }));
  band(g, B.x0 + 0.2, B.x1 - 0.2, B.z1 + 0.075, {});
  g.add(domeCamera(x - 0.1, 3.0, -2.9));
  g.userData.nightMaterials = [fm];
  return g;
}

// ================================================================= PORTAS ===
function grilleMesh(w, h, { bar = 0.025, rowH = 0.16, color = 0x141516 } = {}) {
  // grade decorativa “tijolinho” (fotos 08, 11, 15, vídeo 04)
  const rows = Math.max(1, Math.round(h / rowH));
  const items = [];
  for (let r = 0; r <= rows; r++) items.push([0, -h / 2 + r * (h / rows), w, bar]);
  const colW = w / 4;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * colW / 2;
    for (let c = 0; c <= 4; c++) {
      const xx = -w / 2 + off + c * colW;
      if (xx < -w / 2 - 0.001 || xx > w / 2 + 0.001) continue;
      items.push([xx, -h / 2 + (r + 0.5) * (h / rows), bar, h / rows]);
    }
  }
  items.push([-w / 2, 0, bar, h], [w / 2, 0, bar, h]);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, bar), new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.5 }), items.length);
  const m4 = new THREE.Matrix4();
  items.forEach(([x, y, ww, hh], i) => { m4.makeScale(ww, hh, 1); m4.setPosition(x, y, 0); im.setMatrixAt(i, m4); });
  im.castShadow = true;
  return im;
}

function leverHandle(side = 1) {
  const g = group('macaneta');
  g.add(box(0.05, 0.2, 0.01, 'cromado', { z: 0 }));
  const lever = box(0.13, 0.02, 0.02, 'cromado', { x: -0.05 * side, y: 0.04, z: 0.04 });
  g.add(lever);
  g.add(cyl(0.012, 0.012, 0.04, 'cromado', { y: 0.04, z: 0.02, seg: 8 }).rotateX(Math.PI / 2));
  return g;
}

export function porta(d, ctx) {
  const { w, h, d: t } = d.dims;
  const g = group('porta');
  const pivot = group('folha_pivot'); pivot.userData.noMerge = true;
  g.add(pivot);
  const leaf = group('folha');
  pivot.add(leaf);
  let leafMesh;
  const st = d.estilo;
  // Portas do escritório modeladas no Blender (blender/escritorio_e.py): folha no referencial do pivô
  const key = st === 'mel' && w === 0.8 && h === 2.1 ? 'porta_mel_080'
    : st === 'vidro_preto' && h === 2.1 && (w === 0.9 || w === 0.85) ? (w === 0.9 ? 'porta_vidro_090' : 'porta_vidro_085')
    : st === 'vidro_grade' && w === 0.95 && h === 2.2 ? 'porta_grade_095' : null;
  const folha = key && escPart('escE', key + '_folha');
  if (folha) {
    leaf.add(folha);
    if (st === 'mel') { const bt = escPart('escE', key + '_batente'); if (bt) g.add(bt); }
    if (st === 'vidro_grade') {
      const lt = G.glassLettersTex('ESCRITÓRIO');
      const lm = new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.4, depthWrite: false });
      for (const s of [-1, 1]) { const p = plane(w * 0.9, w * 0.2, lm, { x: w / 2, y: 1.72, z: s * 0.008, ry: s < 0 ? Math.PI : 0 }); p.renderOrder = 4; leaf.add(p); }   // depois do vidro (renderOrder 3)
    }
    folha.traverse((o) => { if (o.isMesh && o.material.transparent) o.renderOrder = 3; });
  } else if (st === 'mel') {
    leafMesh = box(w - 0.02, h - 0.01, 0.038, Msized('madeira_mel', w, h, 0.9), { x: w / 2, y: h / 2 });
    leaf.add(leafMesh);
    // almofadas em relevo (vídeos 02/06/07): bandeira alta com topo em arco + almofada inferior
    const pw = w * 0.66;
    const ar = new THREE.Shape();
    const ph = 0.86, sh = 0.1;
    ar.moveTo(-pw / 2, -ph / 2); ar.lineTo(pw / 2, -ph / 2); ar.lineTo(pw / 2, ph / 2 - sh); ar.quadraticCurveTo(0, ph / 2 + sh, -pw / 2, ph / 2 - sh); ar.closePath();
    const lo = new THREE.Shape();
    const lh = 0.62; lo.moveTo(-pw / 2, -lh / 2); lo.lineTo(pw / 2, -lh / 2); lo.lineTo(pw / 2, lh / 2); lo.lineTo(-pw / 2, lh / 2); lo.closePath();
    const panelM = Msized('madeira_mel', pw, ph, 0.9).clone(); panelM.color = new THREE.Color(0xd9c2b4);
    for (const s of [-1, 1]) {
      for (const [shape, yy] of [[ar, h - 0.18 - ph / 2], [lo, 0.2 + lh / 2]]) {
        const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.009, bevelSegments: 2 }), panelM);
        m.position.set(w / 2, yy, s * 0.019); if (s < 0) m.rotation.y = Math.PI;
        leaf.add(m);
      }
    }
    for (const s of [-1, 1]) { const hd = leverHandle(); hd.position.set(w - 0.08, 1.02, s * 0.021); if (s < 0) hd.rotation.y = Math.PI; leaf.add(hd); }
    // batente/guarnição
    const frameM = M('madeira_mel');
    g.add(box(0.06, h + 0.06, t + 0.12, frameM, { x: -0.03, y: h / 2 }), box(0.06, h + 0.06, t + 0.12, frameM, { x: w + 0.03, y: h / 2 }), box(w + 0.12, 0.06, t + 0.12, frameM, { x: w / 2, y: h + 0.03 }));
  } else if (st === 'texturizada') {
    leafMesh = box(w - 0.01, h, 0.04, Msized('porcelanato_textura', w, h, 1.2), { x: w / 2, y: h / 2 });
    leaf.add(leafMesh);
    // fechadura tipo ferrolho cromado (foto 12)
    leaf.add(box(0.05, 0.09, 0.012, 'cromado', { x: w - 0.06, y: 1.05, z: 0.026 }));
    leaf.add(cyl(0.012, 0.012, 0.1, 'cromado', { x: w - 0.08, y: 0.78, z: 0.03, seg: 10 }).rotateZ(Math.PI / 2));
    leaf.add(cyl(0.012, 0.012, 0.1, 'cromado', { x: w - 0.08, y: 0.78, z: -0.03, seg: 10 }).rotateZ(Math.PI / 2));
    // placa "MASCULINO"/"FEMININO" + aviso da chave
    const fem = d.id.includes('WCF');
    const tex = signTexture('placa_wc_' + (fem ? 'f' : 'm'), 256, 300, (c, W, Hh) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh);
      c.fillStyle = '#111'; c.fillRect(8, 8, W - 16, Hh - 16);
      c.fillStyle = '#fff'; c.fillRect(16, 16, W - 32, Hh - 80);
      c.fillStyle = '#111'; c.beginPath(); c.arc(W / 2, 52, 18, 0, 7); c.fill();
      if (fem) { c.beginPath(); c.moveTo(W / 2 - 40, 190); c.lineTo(W / 2, 76); c.lineTo(W / 2 + 40, 190); c.fill(); c.fillRect(W / 2 - 18, 190, 12, 30); c.fillRect(W / 2 + 6, 190, 12, 30); }
      else { c.fillRect(W / 2 - 26, 76, 52, 90); c.fillRect(W / 2 - 24, 166, 18, 56); c.fillRect(W / 2 + 6, 166, 18, 56); c.fillRect(W / 2 - 40, 78, 12, 80); c.fillRect(W / 2 + 28, 78, 12, 80); }
      c.fillStyle = '#fff'; c.font = `800 34px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText(fem ? 'FEMININO' : 'MASCULINO', W / 2, Hh - 28);
    });
    leaf.add(decal(0.28, 0.33, tex, { x: w * 0.35, y: 1.6, z: 0.022 }));
    const tex2 = G.noticeTex('chave_wc', 'SENHORES CLIENTES', ['Favor solicitar a', 'chave do WC no caixa', '', '      A DIREÇÃO'], { accent: '#111', w: 256, h: 200 });
    leaf.add(decal(0.3, 0.22, tex2, { x: w * 0.35, y: 1.92, z: 0.022 }));
  } else {
    // portas de vidro
    const glassMat = st === 'vidro_loja' ? M('vidro') : M('vidro_fume');
    const frameMat = st === 'vidro_loja' ? M('aluminio') : M('metal_preto');
    const fw = st === 'vidro_loja' ? 0.05 : 0.045;
    leafMesh = box(w - 0.02, h - 0.02, 0.012, glassMat, { x: w / 2, y: h / 2, shadow: false });
    leafMesh.renderOrder = 3;
    leaf.add(leafMesh);
    for (const [x, y, ww, hh] of [[fw / 2 + 0.005, h / 2, fw, h], [w - fw / 2 - 0.005, h / 2, fw, h], [w / 2, fw / 2, w, fw * 2], [w / 2, h - fw / 2, w, fw]]) leaf.add(box(ww, hh, 0.045, frameMat, { x, y }));
    if (st === 'vidro_grade') {
      const gr = grilleMesh(w - 0.12, h - 0.2); gr.position.set(w / 2, h / 2, 0.03); leaf.add(gr);
      const lt = G.glassLettersTex('ESCRITÓRIO');
      const lm = new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.4, depthWrite: false });
      for (const s of [-1, 1]) { const p = plane(w * 0.9, w * 0.2, lm, { x: w / 2, y: 1.72, z: s * 0.008, ry: s < 0 ? Math.PI : 0 }); leaf.add(p); }
      leaf.add(box(0.03, 0.5, 0.03, 'aluminio', { x: w - 0.12, y: 1.05, z: 0.06 }), box(0.03, 0.5, 0.03, 'aluminio', { x: w - 0.12, y: 1.05, z: -0.06 }));
    } else if (st === 'vidro_loja') {
      // puxador tubular inox vertical
      for (const s of [-1, 1]) leaf.add(cyl(0.016, 0.016, 0.9, 'inox', { x: w - 0.14, y: 1.05, z: s * 0.06, seg: 10 }));
      const sticker = signTexture('adesivo_porta_loja', 256, 128, (c, W, Hh) => { c.fillStyle = 'rgba(255,255,255,0.0)'; c.clearRect(0, 0, W, Hh); c.fillStyle = '#c8102e'; c.fillRect(0, 50, W, 8); c.fillStyle = '#fff'; c.font = `700 22px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('ABERTO 24H', W / 2, 98); });
      leaf.add(plane(0.5, 0.25, new THREE.MeshBasicMaterial({ map: sticker, transparent: true, depthWrite: false }), { x: w / 2, y: 1.1, z: 0.009 }));
    } else {
      leaf.add(box(0.025, 0.3, 0.025, 'aluminio', { x: w - 0.1, y: 1.05, z: 0.05 }));
    }
  }
  // colisor dinâmico da folha
  const col = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), new THREE.MeshBasicMaterial({ visible: false }));
  col.position.set(w / 2, h / 2, 0); col.userData.noPick = true;
  leaf.add(col);
  const entry = ctx.collision ? null : null;
  ctx.collide(col, { dynamic: true, walk: false });
  // estado e animação
  const target = { open: false, angle: 0 };
  const openAngle = THREE.MathUtils.degToRad(d.abre ?? 90);
  ctx.onUpdate((dt) => {
    const goal = target.open ? openAngle : 0;
    const diff = goal - target.angle;
    if (Math.abs(diff) > 1e-4) {
      target.angle += diff * Math.min(1, dt * 5);
      if (Math.abs(goal - target.angle) < 0.002) target.angle = goal;
      pivot.rotation.y = target.angle;
      ctx.collision.refreshElement(d.id);
    }
  });
  const toggle = () => { target.open = !target.open; ctx.services.audio?.door(st, target.open); };
  leaf.traverse((o) => { if (o.isMesh && !o.userData.noPick) ctx.interact(o, { label: () => (target.open ? 'Fechar porta' : 'Abrir porta'), icon: '🚪', action: toggle }); });
  ctx.api[d.id] = { toggle, isOpen: () => target.open, setOpen: (v) => { target.open = v; } };
  return g;
}

// porta de aço de enrolar
export function porta_enrolar(d, ctx) {
  const { w, h } = d.dims;
  const g = group('porta_enrolar');
  // caixa do rolo e guias
  g.add(box(w + 0.3, 0.42, 0.42, 'metal_cinza', { y: h + 0.21, z: 0.05 }));
  for (const s of [-1, 1]) g.add(box(0.08, h, 0.12, 'metal_cinza', { x: s * (w / 2 + 0.02), y: h / 2, z: 0.02 }));
  // painel de lâminas (textura ondulada)
  const tex = signTexture('laminas', 64, 256, (c, W, Hh) => { for (let y = 0; y < Hh; y += 16) { const gr = c.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#c6c9cc'); gr.addColorStop(0.5, '#eef0f2'); gr.addColorStop(1, '#8d9196'); c.fillStyle = gr; c.fillRect(0, y, W, 16); } });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(w, h / 1.0);
  const pm = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.7, roughness: 0.4 });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pm);
  panel.position.set(0, h / 2, 0.06);
  panel.castShadow = true;
  g.add(panel);
  const col = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), new THREE.MeshBasicMaterial({ visible: false }));
  col.position.set(0, h / 2, 0.06); col.userData.noPick = true; g.add(col);
  const colEntry = { mesh: col };
  ctx.collide(col, { dynamic: true, walk: false });
  const st = { open: d.aberta !== false, k: d.aberta !== false ? 1 : 0 };
  const apply = () => {
    const vis = 1 - st.k;
    panel.scale.y = Math.max(0.001, vis);
    panel.position.y = h - (h * vis) / 2;
    col.scale.y = Math.max(0.001, vis);
    col.position.y = h - (h * vis) / 2 + (vis < 0.05 ? 50 : 0);
  };
  apply();
  ctx.onUpdate((dt) => {
    const goal = st.open ? 1 : 0;
    if (Math.abs(goal - st.k) > 1e-3) { st.k += Math.sign(goal - st.k) * Math.min(Math.abs(goal - st.k), dt * 0.35); apply(); ctx.collision.refreshElement(d.id); }
  });
  ctx.interact(panel, { label: () => (st.open ? 'Fechar porta de enrolar' : 'Abrir porta de enrolar'), icon: '🔧', action: () => { st.open = !st.open; ctx.services.audio?.rollDoor(); } });
  ctx.interact(g.children[0], { label: () => (st.open ? 'Fechar porta de enrolar' : 'Abrir porta de enrolar'), icon: '🔧', action: () => { st.open = !st.open; ctx.services.audio?.rollDoor(); } });
  return g;
}

// ================================================================= VIDROS ===
export function vitrine(d, ctx) {
  const { w, h, montantes, porta } = d.dims;
  const g = group('vitrine');
  const al = M('aluminio');
  const prof = 0.06;
  // montantes verticais, travessas e vidros fixos — perfis de alumínio do Blender (blender/loja_d.py:
  // núcleo com friso, canal do vidro de 16 mm com guarnições), esticados no comprimento de cada peça
  const pv = assetPart('lojaD', 'perfil_montante', () => null), ph = assetPart('lojaD', 'perfil_travessa', () => null);
  const transom = 2.3;
  if (pv && ph) {
    for (const m of montantes) { const p = pv.clone(); p.position.set(m, 0, 0); p.scale.y = h; g.add(p); }
    for (const [y, a, b, sy] of [[prof / 2, 0, w, 1], [h - prof / 2, 0, w, 1]]) { const p = ph.clone(); p.position.set(a, y, 0); p.scale.set(b - a, sy, 1); g.add(p); }
    for (let i = 0; i < montantes.length - 1; i++) { const p = ph.clone(); p.position.set(montantes[i] + 0.03, transom, 0); p.scale.set(montantes[i + 1] - montantes[i] - 0.06, 0.05 / 0.06, 1); g.add(p); }
  } else {
    for (const m of montantes) g.add(box(prof, h, 0.1, al, { x: m, y: h / 2 }));
    g.add(box(w, prof, 0.1, al, { x: w / 2, y: h - prof / 2 }));
    g.add(box(w, prof, 0.1, al, { x: w / 2, y: prof / 2 }));
  }
  const vg = pv && ph ? 0.04 : prof;   // com os perfis, o vidro entra 1 cm no canal de cada lado
  // guarnição de borracha EPDM preta nas bordas de cada vidro (as duas faces)
  const gasM = new THREE.MeshStandardMaterial({ color: 0x111213, roughness: 0.85 });
  const gaskets = group('guarnicoes');
  const gasket = (cx, cy, gw, gh) => {
    for (const sz of [-1, 1]) {
      const z = sz * 0.009;
      gaskets.add(box(gw, 0.008, 0.006, gasM, { x: cx, y: cy - gh / 2 + 0.004, z, shadow: false }));
      gaskets.add(box(gw, 0.008, 0.006, gasM, { x: cx, y: cy + gh / 2 - 0.004, z, shadow: false }));
      gaskets.add(box(0.008, gh, 0.006, gasM, { x: cx - gw / 2 + 0.004, y: cy, z, shadow: false }));
      gaskets.add(box(0.008, gh, 0.006, gasM, { x: cx + gw / 2 - 0.004, y: cy, z, shadow: false }));
    }
  };
  for (let i = 0; i < montantes.length - 1; i++) {
    const a = montantes[i], b = montantes[i + 1];
    const isDoor = porta && Math.abs(a - porta[0]) < 0.01 && Math.abs(b - porta[1]) < 0.01;
    if (!(pv && ph)) g.add(box(b - a, 0.05, 0.1, al, { x: (a + b) / 2, y: transom, z: 0 }));
    if (!isDoor) {
      const gl = box(b - a - vg, transom - prof, 0.012, 'vidro', { x: (a + b) / 2, y: (transom + prof) / 2, shadow: false });
      gl.renderOrder = 3; g.add(gl);
      ctx.collide(gl, { walk: false });
      if (!(pv && ph)) gasket((a + b) / 2, (transom + prof) / 2, b - a - prof, transom - prof);
    }
    const top = box(b - a - vg, h - transom - prof, 0.012, 'vidro', { x: (a + b) / 2, y: (transom + h - prof) / 2, shadow: false });
    top.renderOrder = 3; g.add(top);
    if (!(pv && ph)) gasket((a + b) / 2, (transom + h - prof) / 2, b - a - prof, h - transom - prof);
  }
  mergeChildren(gaskets); g.add(gaskets);
  // vitrine acesa à noite: luz quente (≈3200 K) do salão derramando na calçada
  // inclinada para baixo: o plano da luz deixa o letreiro acima da vitrine "atrás" dela
  const spill = new THREE.RectAreaLight(0xffd8aa, 0, w - 0.6, 1.8);
  spill.position.set(w / 2, 1.0, 0.08); spill.rotation.y = Math.PI; spill.rotateX(-0.65);
  g.add(spill);
  ctx.addRoomLight('vitrine', spill).userData = { nightOnly: true, intensity: 2.4, dayFactor: 0 };
  // adesivos/painéis de parceiros vistos na vitrine (foto 10) — sem marcas de terceiros
  const ad = signTexture('vitrine_cerveja', 256, 300, (c, W, Hh) => { c.fillStyle = '#1b140f'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#c9a44c'; c.lineWidth = 6; c.strokeRect(12, 12, W - 24, Hh - 24); c.fillStyle = '#c9a44c'; c.font = `700 40px serif`; c.textAlign = 'center'; c.fillText('CERVEJARIA', W / 2, Hh / 2 + 10); c.font = `400 20px serif`; c.fillText('artesanal', W / 2, Hh / 2 + 44); });
  // placa de PVC 5 mm encostada no vidro (frente) e o mesmo painel por dentro
  g.add(decal(1.05, 1.25, ad, { x: 6.0, y: 1.6, z: -0.03, ry: Math.PI, plate: 0.005, plateColor: 0x1b140f }));
  g.add(decal(1.05, 1.25, ad, { x: 6.0, y: 1.6, z: 0.012, plate: 0.005, plateColor: 0x1b140f }));
  const pq = signTexture('vitrine_paoqueijo', 300, 420, (c, W, Hh) => {
    c.fillStyle = '#1c8a3c'; c.fillRect(0, 0, W, Hh);
    // tigela de barro com pães de queijo (sombreados), vapor — arte genérica, sem marca de terceiros
    c.fillStyle = 'rgba(255,255,255,0.10)'; c.beginPath(); c.arc(W / 2, Hh * 0.4, 128, 0, 7); c.fill();
    const by = Hh * 0.46;
    c.fillStyle = '#6b3a1e'; c.beginPath(); c.ellipse(W / 2, by, 118, 34, 0, 0, Math.PI); c.lineTo(W / 2 - 118, by); c.fill();
    c.fillStyle = '#8a4d27'; c.beginPath(); c.ellipse(W / 2, by, 118, 22, 0, 0, 7); c.fill();
    const bolas = [[-70, -8], [-30, -14], [12, -12], [52, -8], [-50, -40], [-8, -44], [34, -40], [-28, -70], [16, -72]];
    for (const [dx, dy] of bolas) {
      const x = W / 2 + dx, y = by + dy, r = 27;
      const gr = c.createRadialGradient(x - 9, y - 10, 3, x, y, r);
      gr.addColorStop(0, '#ffe7a8'); gr.addColorStop(0.55, '#e8b45c'); gr.addColorStop(1, '#a8682a');
      c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,240,200,0.5)'; c.lineWidth = 2; c.beginPath(); c.arc(x - 4, y - 6, r * 0.55, 3.6, 4.8); c.stroke();
    }
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 4;
    for (const dx of [-30, 0, 30]) { c.beginPath(); c.moveTo(W / 2 + dx, by - 110); c.bezierCurveTo(W / 2 + dx - 14, by - 125, W / 2 + dx + 14, by - 140, W / 2 + dx, by - 158); c.stroke(); }
    c.fillStyle = '#fff'; c.font = `700 40px ${SIGN_FONT}`; c.textAlign = 'center'; c.fillText('Pão de Queijo', W / 2, Hh * 0.78); c.font = `500 26px ${SIGN_FONT}`; c.fillText('quentinho', W / 2, Hh * 0.88);
  });
  // placa rígida em pé na calçada, 6 cm à frente do vidro (foto 10), com dois pés de apoio — antes era
  // um adesivo no mesmo plano do painel da cervejaria e os dois piscavam onde se sobrepunham
  g.add(decal(1.0, 1.4, pq, { x: 4.4 + 1.4, y: 0.75 + 0.02, z: 0.066, plate: 0.006, plateColor: 0x1c8a3c }));
  for (const sx of [-0.38, 0.38]) g.add(box(0.05, 0.02, 0.22, 'metal_preto', { x: 4.4 + 1.4 + sx, y: 0.01, z: 0.1 }), box(0.03, 0.12, 0.012, 'metal_preto', { x: 4.4 + 1.4 + sx, y: 0.08, z: 0.069 }));
  return g;
}

export function guiche(d, ctx) {
  const { w, h } = d.dims;
  const y0 = d.dims.y0;
  const g = group('guiche');
  const glass = box(w - 0.04, h - 0.04, 0.012, 'vidro_fume', { y: y0 + h / 2 + 0.08, z: 0.02, shadow: false });
  glass.scale.y = 0.9;
  glass.renderOrder = 3;
  g.add(glass);
  g.add(ctx.collide(box(w, h, 0.05, new THREE.MeshBasicMaterial({ visible: false }), { y: y0 + h / 2 })));
  // passa-valor (abertura inferior com bandeja)
  g.add(box(0.45, 0.02, 0.3, 'inox', { y: y0 + 0.01, z: 0 }));
  // grade interna (foto 08)
  const gr = grilleMesh(w - 0.06, h - 0.06, { rowH: 0.13 }); gr.position.set(0, y0 + h / 2, -0.06); g.add(gr);
  // moldura
  for (const [x, y, ww, hh] of [[-w / 2, y0 + h / 2, 0.04, h], [w / 2, y0 + h / 2, 0.04, h], [0, y0 + h, w, 0.04], [0, y0, w, 0.04]]) g.add(box(ww, hh, 0.07, 'metal_preto', { x, y }));
  // letreiro "CAIXA" amarelo no vidro
  const lt = G.glassLettersTex('CAIXA');
  g.add(plane(w * 0.86, w * 0.2, new THREE.MeshStandardMaterial({ map: lt, transparent: true, depthWrite: false, roughness: 0.4 }), { y: y0 + h * 0.62, z: 0.03 }));
  // adesivos (foto 01)
  if (d.id === 'GUICHE_001') {
    const t1 = signTexture('teste_qualidade', 256, 320, (c, W, Hh) => { c.fillStyle = '#f6d10a'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#c8102e'; c.font = `900 38px ${BOLD_FONT}`; c.textAlign = 'center'; ['AQUI TEM', 'TESTE DE', 'QUALIDADE'].forEach((t, i) => c.fillText(t, W / 2, 56 + i * 48)); c.fillStyle = '#111'; c.font = `700 19px ${BOLD_FONT}`; c.fillText('COMPROMISSO', W / 2, 220); c.fillText('COM O CLIENTE', W / 2, 246); c.fillStyle = '#c8102e'; c.fillRect(20, 266, W - 40, 40); });
    g.add(decal(0.38, 0.48, t1, { x: -w / 2 + 0.25, y: y0 + 0.32, z: 0.03 }));
    g.add(decal(0.2, 0.26, G.noticeTex('filmado', 'ATENÇÃO', ['VOCÊ ESTÁ', 'SENDO FILMADO'], { accent: '#111', w: 160, h: 200 }), { x: 0.1, y: y0 + h - 0.25, z: 0.03 }));
  } else {
    g.add(decal(0.4, 0.6, G.cardsTex(), { x: w / 2 - 0.25, y: y0 + 0.4, z: 0.03 }));
  }
  ctx.interact(glass, { label: 'Guichê do Caixa — pagar / pedir chave do WC', icon: '💳', action: () => ctx.services.ui?.caixaGuiche() });
  return g;
}

export function vidro_adm(d, ctx) {
  const { w, h, y0 } = d.dims;
  const g = group('vidro_adm');
  const gl = box(w, h, 0.012, 'vidro_fume', { x: w / 2, y: y0 + h / 2, shadow: false });
  gl.renderOrder = 3;
  g.add(ctx.collide(gl, { walk: false }));
  // Blender: montantes, travessas e grade "tijolinho" interna com barras chanfradas
  const est = w === 5.6 && h === 2.3 && y0 === 0.35 && escPart('escE', 'vidro_adm_estrutura');
  if (est) { g.add(est); return g; }
  for (const x of [0, w / 3, (2 * w) / 3, w]) g.add(box(0.05, h, 0.08, 'metal_preto', { x, y: y0 + h / 2 }));
  g.add(box(w, 0.05, 0.08, 'metal_preto', { x: w / 2, y: y0 + h }), box(w, 0.05, 0.08, 'metal_preto', { x: w / 2, y: y0 }));
  // grade interna (foto 15)
  const gr = grilleMesh(w - 0.1, h - 0.1, { rowH: 0.24 }); gr.position.set(w / 2, y0 + h / 2, -0.07); g.add(gr);
  return g;
}

// ================================================ COMUNICAÇÃO DA FACHADA ====
export function placas_fachada(d) {
  const g = group('placas_fachada');
  const z = A.zFachada + 0.08;
  // ANP — "Combustível de qualidade é direito seu" (foto 04)
  const anp = signTexture('anp_denuncie', 320, 220, (c, W, Hh) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#2a7d3c'; c.lineWidth = 4; c.strokeRect(3, 3, W - 6, Hh - 6);
    c.fillStyle = '#1e5aa8'; c.beginPath(); c.moveTo(60, 40); c.quadraticCurveTo(95, 95, 60, 140); c.quadraticCurveTo(25, 95, 60, 40); c.fill();
    c.fillStyle = '#2a7d3c'; c.font = `800 22px ${BOLD_FONT}`; c.fillText('anp', 38, 172);
    c.fillStyle = '#111'; c.font = `800 21px ${BOLD_FONT}`; ['Combustível', 'de qualidade', 'é direito seu.'].forEach((t, i) => c.fillText(t, 130, 52 + i * 28));
    c.fillStyle = '#c8102e'; c.font = `900 24px ${BOLD_FONT}`; c.fillText('DENUNCIE', 140, 150); c.fillStyle = '#111'; c.font = `800 20px ${BOLD_FONT}`; c.fillText('0800 970 0267', 132, 182);
  });
  g.add(decal(0.6, 0.41, anp, { x: -2.4, y: P + 1.75, z }));
  g.add(decal(0.45, 0.2, G.noticeTex('cdc', 'CÓDIGO DE DEFESA', ['Este estabelecimento possui', 'exemplar do CDC disponível', 'para consulta.'], { accent: '#555', w: 320, h: 150 }), { x: -2.4, y: P + 1.2, z }));
  g.add(decal(0.32, 0.4, G.noticeTex('beneficios', 'BENEFÍCIOS', ['Valores e tributos', 'sobre a produção', '---', 'Gasolina   R$ —', 'Diesel       R$ —'], { accent: '#2a2a2a', w: 256, h: 320 }), { x: -3.05, y: P + 1.62, z }));
  // pôsteres Helix / Diesel (foto 04)
  const poster = (key, title, color) => signTexture('poster_' + key, 256, 380, (c, W, Hh) => { const gr = c.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, color); gr.addColorStop(1, '#111'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh); c.fillStyle = G.SHELL_YELLOW; c.font = `800 30px ${SIGN_FONT}`; c.textAlign = 'center'; c.fillText(title, W / 2, 60); c.fillStyle = '#fff'; c.font = `500 18px ${BOLD_FONT}`; c.fillText('Lubrificante recomendado', W / 2, 300); c.fillText('para o seu motor', W / 2, 324); c.fillStyle = '#ddd'; c.fillRect(W * 0.35, 120, W * 0.3, 140); });
  g.add(decal(0.4, 0.6, poster('helix', 'HELIX', '#a51e22'), { x: -2.05, y: P + 0.85, z }));
  g.add(decal(0.4, 0.6, poster('rimula', 'RIMULA', '#1c3d6e'), { x: -2.55, y: P + 0.85, z }));
  g.add(decal(0.3, 0.22, G.noticeTex('diesel_treat', 'DIESEL FUEL TREATMENT', ['Tratamento para', 'combustível diesel'], { accent: '#1a77c9', w: 256, h: 180 }), { x: -2.3, y: P + 0.38, z }));
  // Administração: "Este posto é certificado pela ANP" (foto 07)
  const cert = signTexture('anp_cert', 256, 300, (c, W, Hh) => { c.fillStyle = '#fff8d6'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#333'; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, Hh - 4); c.fillStyle = '#111'; c.font = `800 24px ${BOLD_FONT}`; c.textAlign = 'center'; ['ESTE POSTO', 'É CERTIFICADO', 'PELA ANP'].forEach((t, i) => c.fillText(t, W / 2, 50 + i * 32)); c.fillStyle = '#2a7d3c'; c.font = `800 40px ${BOLD_FONT}`; c.fillText('anp', W / 2, 240); });
  g.add(decal(0.4, 0.47, cert, { x: B.x0 - 0.085, y: P + 1.95, z: -3.45, ry: -Math.PI / 2 }));
  // placa de informações ao lado do Escritório (foto 07)
  g.add(decal(0.36, 0.5, G.noticeTex('info_posto', 'POSTO PREMIUM', ['Informações ao consumidor', 'ANP / Procon', 'Horário: 24 horas', '---', 'Responsável técnico', 'Telefones úteis'], { accent: '#444', w: 256, h: 360 }), { x: B.x0 - 0.085, y: P + 1.55, z: -10.05, ry: -Math.PI / 2 }));
  // placa de saída de emergência/extintor (Administração)
  g.add(decal(0.18, 0.24, signTexture('placa_ext_parede', 96, 128, (c, W, Hh) => { c.fillStyle = '#d6151b'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#fff'; c.fillRect(34, 24, 28, 64); c.fillRect(40, 14, 16, 12); }), { x: B.x0 - 0.085, y: P + 1.7, z: -3.65, ry: -Math.PI / 2 }));
  // relógio/placa "Quadro das bombas" (foto 01) na troca de óleo
  return g;
}

// expositor refrigerado Shell Helix (foto 04)
export function expositor_helix(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('expositor_helix');
  g.add(ctx.collide(boxB(w, h, dd, 'plastico_branco', {})));
  const topTex = signTexture('helix_topo', 256, 200, (c, W, Hh) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#222'; c.font = `700 22px ${BOLD_FONT}`; c.fillText('Já checou o óleo?', 10, 120); c.fillStyle = G.SHELL_RED; c.font = `800 26px ${SIGN_FONT}`; c.fillText('Shell', 150, 60); c.font = `900 34px ${BOLD_FONT}`; c.fillText('HELIX', 150, 96); c.fillStyle = '#555'; c.font = `500 14px ${BOLD_FONT}`; c.fillText('Motor oils', 160, 118); });
  g.add(decal(w * 0.95, 0.5, topTex, { y: h - 0.28, z: dd / 2 + 0.002 }));
  const glass = box(w * 0.86, h * 0.58, 0.01, 'vidro', { y: h * 0.38, z: dd / 2 + 0.005, shadow: false });
  g.add(glass);
  // frascos de óleo nas prateleiras
  const cols = [0xc8102e, 0xf2b900, 0x2a6ebb, 0x1e1e1e, 0xe0e0e0, 0x2e8b57];
  for (let s = 0; s < 4; s++) {
    g.add(box(w * 0.82, 0.015, dd * 0.8, 'metal_cinza', { y: 0.16 + s * 0.27, shadow: false }));
    for (let i = 0; i < 5; i++) {
      const bottle = rbox(0.1, 0.22, 0.07, 0.02, new THREE.MeshStandardMaterial({ color: cols[(i + s) % cols.length], roughness: 0.35 }), { x: -w * 0.33 + i * w * 0.165, y: 0.28 + s * 0.27, z: 0.05, shadow: false });
      g.add(bottle);
    }
  }
  const lm = emissiveFor('helix', 0xffffff, 1.2);
  g.add(box(w * 0.8, 0.02, 0.02, lm, { y: h * 0.67, z: dd / 2 - 0.05, shadow: false }));
  ctx.interact(glass, { label: 'Expositor Shell Helix — ver óleos', icon: '🛢️', action: () => ctx.services.ui?.toast('Óleos lubrificantes Shell Helix — solicite a troca no box ao lado.') });
  return g;
}

// vasos com plantas (dracena / palmeira ráfia)
export function vaso_planta(d, ctx) {
  const h = d.dims.h || 0.9;
  const g = group('vaso');
  const potM = mat(d.material);
  // palmeira da Diretoria modelada no Blender (mesmo sorteio de hastes e folhas): folhas com nervura e anéis no tronco
  const pg = d.dims.alto && h === 0.75 && !d.dims.grande && d.material === 'ceramica_vaso' && assetPart('escD', 'vaso_planta', (n) => (n === 'ceramica_vaso' ? potM : escMats(n)));
  if (pg) { g.add(pg); ctx.collider(g, 0.45, h, 0.45, 0, h / 2, 0); return g; }
  if (d.dims.alto) g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.24, 0.25], [0.25, h * 0.7], [0.19, h], [0.17, h], [0, h]].map(([a, b]) => new THREE.Vector2(a, b)), 24), potM));
  else g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.22, h * 0.9], [0.24, h], [0.22, h], [0, h * 0.95]].map(([a, b]) => new THREE.Vector2(a, b)), 28), potM));
  g.children[0].castShadow = true;
  ctx.collider(g, 0.45, h, 0.45, 0, h / 2, 0);
  g.add(cyl(0.2, 0.2, 0.02, 'terra', { y: h - 0.03 }));
  // dracena: hastes com tufos de folhas lanceoladas
  const leafM = new THREE.MeshStandardMaterial({ color: 0x3f7f2e, roughness: 0.6, side: THREE.DoubleSide });
  const leafG = new THREE.PlaneGeometry(0.06, 0.55, 1, 4);
  leafG.translate(0, 0.27, 0);
  const lp = leafG.attributes.position;
  for (let i = 0; i < lp.count; i++) { const y = lp.getY(i); lp.setX(i, lp.getX(i) * Math.sin(Math.PI * y / 0.55 + 0.1)); lp.setZ(i, -Math.pow(y / 0.55, 2) * 0.18); }
  leafG.computeVertexNormals();
  const stems = d.dims.grande ? 5 : 3;
  let seed = 1;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let s = 0; s < stems; s++) {
    const sh = (d.dims.grande ? 1.2 : 0.7) + r() * 0.8;
    const sx = (r() - 0.5) * 0.18, sz = (r() - 0.5) * 0.18;
    g.add(cyl(0.015, 0.02, sh, 'tronco', { x: sx, y: h + sh / 2, z: sz, seg: 6 }));
    const leaves = 14;
    for (let i = 0; i < leaves; i++) {
      const l = new THREE.Mesh(leafG, leafM);
      l.position.set(sx, h + sh, sz);
      l.rotation.set(-0.4 - r() * 1.0, (i / leaves) * Math.PI * 2 + r(), 0, 'YXZ');
      l.castShadow = true;
      g.add(l);
    }
  }
  return g;
}

export function extintor_carreta(d, ctx) {
  const g = group('extintor_carreta');
  const eg = assetPart('pista', 'extintor', () => null);   // Blender: cilindro, válvula, manômetro, mangueira, carreta, rodas
  if (eg) {
    g.add(eg, box(0.5, 0.01, 0.5, 'pintura_amarela', { y: 0.005 }));
    eg.position.y = 0.01;   // apoiado sobre a demarcação pintada
    ctx.collider(g, 0.5, 1.4, 0.5, 0, 0.7, -0.1);
    return g;
  }
  g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.17, 0.03], [0.17, 0.85], [0.12, 0.95], [0.04, 1.0], [0, 1.0]].map(([a, b]) => new THREE.Vector2(a, b)), 24), M('pintura_vermelha')));
  g.children[0].position.y = 0.18; g.children[0].castShadow = true;
  g.add(tube([[0, 1.2, -0.05], [0, 1.25, -0.2], [0, 1.0, -0.28]], 0.012, 'metal_preto', { seg: 10, radial: 5 }));
  for (const s of [-1, 1]) {
    const wheel = cyl(0.17, 0.17, 0.06, 'borracha', { x: s * 0.22, y: 0.17, z: -0.12, seg: 20 }); wheel.rotation.z = Math.PI / 2; g.add(wheel);
    g.add(tube([[s * 0.16, 0.17, -0.12], [s * 0.18, 0.9, -0.2], [s * 0.15, 1.45, -0.32]], 0.014, 'pintura_vermelha', { seg: 8, radial: 5 }));
  }
  g.add(tube([[-0.15, 1.45, -0.32], [0, 1.5, -0.34], [0.15, 1.45, -0.32]], 0.014, 'pintura_vermelha', { seg: 8, radial: 5 }));
  g.add(box(0.5, 0.01, 0.5, 'pintura_amarela', { y: 0.005 }));
  ctx.collider(g, 0.5, 1.4, 0.5, 0, 0.7, -0.1);
  return g;
}

export function cones(d, ctx) {
  const g = group('cones');
  const cone = (x, z) => {
    const c = group('cone');
    c.add(box(0.38, 0.03, 0.38, 'plastico_preto', { y: 0.015 }));
    c.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0.72], [0.025, 0.72], [0.14, 0.03], [0, 0.03]].map(([a, b]) => new THREE.Vector2(a, b)), 20), M('cone_laranja')));
    for (const y of [0.32, 0.52]) c.add(cyl(0.122 - (y - 0.3) * 0.17, 0.135 - (y - 0.3) * 0.17, 0.07, new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.3 }), { y, seg: 20 }));
    c.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    c.position.set(x, 0, z);
    return c;
  };
  const pts = [[0, 0.4], [1.1, 0.4], [2.2, 0.35]];
  const coneGlb = assetPart('pista', 'cone', () => null);
  if (coneGlb) {
    // Blender: corpo oco, faixas refletivas em relevo, base de borracha, argola no topo
    pts.forEach(([x, z], i) => { const c = i ? coneGlb.clone() : coneGlb; c.position.set(x, 0, z); g.add(c); });
    // corrente plástica de elos amarelos/pretos alternados, em catenária entre as argolas (y 0,755)
    const elo = assetPart('pista', 'elo', () => null);
    if (elo) {
      const geo = elo.children[0].geometry;
      const cores = [new THREE.MeshStandardMaterial({ color: 0xe2b400, roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 })];
      const inst = cores.map((m) => new THREE.InstancedMesh(geo, m, 80));
      const cnt = [0, 0], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), e = new THREE.Vector3(1, 1, 1);
      let k = 0;
      for (let s = 0; s < pts.length - 1; s++) {
        const a = new THREE.Vector3(pts[s][0], 0.75, pts[s][1]), b = new THREE.Vector3(pts[s + 1][0], 0.75, pts[s + 1][1]);
        const L = a.distanceTo(b), n = Math.round(L / 0.046);
        for (let j = 0; j < n; j++) {
          const t0 = (j + 0.5) / n, t1 = (j + 0.6) / n;
          const p0 = a.clone().lerp(b, t0); p0.y -= Math.sin(t0 * Math.PI) * 0.17;
          const p1 = a.clone().lerp(b, t1); p1.y -= Math.sin(t1 * Math.PI) * 0.17;
          q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), p1.sub(p0).normalize());
          qa.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (k % 2) * Math.PI / 2);   // elos cruzados
          m4.compose(p0, q.clone().multiply(qa), e);
          const c = k % 2; inst[c].setMatrixAt(cnt[c]++, m4); k++;
        }
      }
      inst.forEach((im, i) => { im.count = cnt[i]; im.castShadow = true; g.add(im); });
      return g;
    }
  }
  pts.forEach(([x, z]) => g.add(cone(x, z)));
  // corrente amarela/preta entre os cones (foto 07)
  const chainPts = [];
  for (let i = 0; i <= 30; i++) { const t = i / 30; const x = t * 2.2; chainPts.push([x, 0.62 - Math.sin(t * Math.PI * 2) ** 2 * 0.12, 0.4 - t * 0.05]); }
  g.add(tube(chainPts, 0.012, new THREE.MeshStandardMaterial({ color: 0xe2b400, roughness: 0.5 }), { seg: 60, radial: 5 }));
  return g;
}

// Letreiro da loja (foto 10): caixa branca com marca + base vermelha curva "Bem-vindo"
export function letreiro_loja(d, ctx) {
  const g = group('letreiro_loja');
  const marca = d.dims.marca || 'pralevar';
  const z = 0.16;
  const tex = marca === 'shellselect' ? G.shellSelectTex() : G.pralevarTex();
  const fm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 });
  fm.userData.nightGlow = 0.8;
  // Blender (blender/loja_d.py): caixa luminosa com moldura de alumínio, acrílico recuado e espaçadores;
  // base vermelha com rebaixo — a arte fica 1,5 mm à frente de cada acrílico
  const cx = assetPart('lojaD', 'letreiro_caixa', () => null), bx = assetPart('lojaD', 'letreiro_base', () => null);
  if (cx && bx) g.add(cx, bx); else g.add(box(2.3, 1.15, 0.3, 'acm_branco', { y: 3.55, z }));
  g.add(plane(2.25, 1.1, fm, { y: 3.55, z: cx ? 0.3015 : z + 0.151 }));
  // base curva vermelha
  const shape = new THREE.Shape();
  shape.moveTo(-1.18, 0); shape.lineTo(1.18, 0); shape.lineTo(1.18, -0.45); shape.quadraticCurveTo(1.18, -0.62, 0.95, -0.62); shape.lineTo(-1.18, -0.62); shape.closePath();
  const bm = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.36, bevelEnabled: false }), M('acm_vermelho'));
  bm.position.set(0, 2.97, z - 0.18); if (!bx) g.add(bm);
  const bv = G.bemVindoTex();
  const bvm = new THREE.MeshStandardMaterial({ map: bv, roughness: 0.4, emissive: 0xffffff, emissiveMap: bv, emissiveIntensity: 0.05 });
  bvm.userData.nightGlow = 0.6;
  g.add(plane(2.2, 0.55, bvm, { y: bx ? 2.685 : 2.68, z: bx ? 0.3315 : z + 0.185 }));
  g.userData.nightMaterials = [fm, bvm];
  ctx.interact(g.children[cx && bx ? 2 : 1], { label: 'Letreiro da loja (marca configurável)', icon: '🏪', action: () => ctx.services.ui?.toast('Letreiro conforme foto 10. Altere a marca no painel de inspeção (dims.marca: "pralevar" ou "shellselect").') });
  return g;
}
