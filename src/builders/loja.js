// =============================================================================
// loja.js — interior da loja de conveniência (Shell Select / "pralevar")
// Café, vitrine de salgados, PDV, refrigeradores com portas de vidro e produtos
// individuais, gôndola e 4 mesas centrais com cadeiras.
// A antiga bancada de apoio junto ao vidro com banquetas foi REMOVIDA por decisão
// do cliente e não deve ser recolocada nem substituída por objeto semelhante.
// Convenção: frente do móvel = +Z local.
// =============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, boxB, rbox, cyl, plane, decal, group, tube, sphere, lathe } from './helpers.js';
import { M, Msized, emissiveFor } from '../core/Materials.js';
import { signTexture, dynamicTexture, BOLD_FONT, SIGN_FONT, rand, drawPecten } from '../core/Textures.js';
import * as G from './graphics.js';
import { PRODUTOS, GELADEIRAS, CAFE, SALGADOS, SNACKS } from '../config/shop.config.js';
import { monitor } from './furniture.js';
import { keyboardDetail } from './office.js';
import { espressoMachine, ESPRESSO, grinderDetail, airpot, takeawayCup, napkinDispenser, receiptPrinter, barcodeScanner, cashDrawer, cardTerminal, sweetsDisplay } from './loja_equip.js';
import { vaso_planta } from './building.js';
import { assetPart } from '../core/Assets.js';
import { escMats } from './office.js';
import { ljPart } from './loja_equip.js';
// Móveis modelados no Blender (blender/loja_b.py); "gel_fundo" = fundo iluminado do refrigerador
const lbMats = (extra = {}) => (n) => extra[n] || (n.startsWith('lx_') ? new THREE.MeshStandardMaterial({ color: { lx_azul: 0x1e6ad8, lx_vermelho: 0xc8102e, lx_verde: 0x22a24a, lx_amarelo: 0xf6c400 }[n], roughness: 0.45 })
  : n.startsWith('copo_') ? new THREE.MeshStandardMaterial({ color: { copo_branco: 0xffffff, copo_vermelho: 0xc8102e, copo_amarelo: 0xf6c400 }[n], roughness: 0.6 })
  : n === 'pendente_interno' ? new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6 }) : n === 'gel_arame' ? new THREE.MeshStandardMaterial({ color: 0xdadde0, metalness: 0.8, roughness: 0.35 })
  : n === 'gel_etiqueta' ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }) : escMats(n));
const lbPart = (name, extra) => assetPart('lojaB', name, lbMats(extra));
const cardMachine = cardTerminal;

const brl = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');

// ------------------------------------------------------------- utilitários --
// Cadeira de café: estrutura em tubo de aço preto Ø22 mm dobrado (pernas traseiras
// sobem e formam o encosto), quadro do assento, travessas, assento de carvalho com
// bordas arredondadas, duas réguas curvas no encosto e sapatas plásticas.
let chairParts = null;
function chairGeometries() {
  if (chairParts) return chairParts;
  const r = 0.011, T = (pts, closed = false, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.1), seg, r, 8, closed);
  const frame = [];
  for (const sx of [-1, 1]) {
    frame.push(T([[sx * 0.205, 0.012, 0.215], [sx * 0.2, 0.22, 0.205], [sx * 0.195, 0.44, 0.195]], false, 10)); // perna dianteira
    frame.push(T([[sx * 0.205, 0.012, -0.225], [sx * 0.198, 0.22, -0.208], [sx * 0.195, 0.44, -0.195], [sx * 0.192, 0.62, -0.215], [sx * 0.188, 0.8, -0.25], [sx * 0.185, 0.875, -0.262]], false, 28)); // perna traseira + montante do encosto
    frame.push(T([[sx * 0.2, 0.17, 0.205], [sx * 0.2, 0.17, -0.208]], false, 4)); // travessa lateral
  }
  frame.push(T([[-0.2, 0.2, 0.205], [0.2, 0.2, 0.205]], false, 4)); // travessa frontal
  frame.push(T([[-0.195, 0.435, 0.195], [0.195, 0.435, 0.195], [0.195, 0.435, -0.195], [-0.195, 0.435, -0.195]], true, 40)); // quadro do assento
  const frameGeo = mergeGeometries(frame.map((g) => g.toNonIndexed()));
  // régua curva do encosto (madeira) — caixa segmentada dobrada em arco R≈0,55 m
  const slat = (y, h) => {
    const g = new THREE.BoxGeometry(0.37, h, 0.014, 16, 1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) + (x * x) / (2 * 0.55)); }
    g.computeVertexNormals();
    return g.translate(0, y, 0);
  };
  const backGeo = mergeGeometries([slat(0.83, 0.075), slat(0.7, 0.06)].map((g) => g.toNonIndexed()));
  chairParts = { frameGeo, backGeo };
  return chairParts;
}
function cafeChair(ctx) {
  const g = group('cadeira_loja');
  const cf = ljPart('cadeira_cafe'), cs = ljPart('cadeira_cafe_assento');   // Blender: tubo dobrado, quadro, réguas curvas, sapatas
  if (cf && cs) {
    g.add(cf, cs);
    ctx.collider(g, 0.45, 0.9, 0.47, 0, 0.45, -0.01);
    ctx.interact(cs, { label: 'Sentar à mesa', icon: '🪑', action: () => ctx.services.player?.sit(cs, 0.5, 0) });
    return g;
  }
  const { frameGeo, backGeo } = chairGeometries();
  const steel = M('metal_preto');
  const fr = new THREE.Mesh(frameGeo, steel); fr.castShadow = true; fr.receiveShadow = true; g.add(fr);
  const seat = rbox(0.43, 0.022, 0.42, 0.01, Msized('madeira_carvalho', 0.43, 0.42, 0.8), { y: 0.458 });
  g.add(seat);
  const back = new THREE.Mesh(backGeo, Msized('madeira_carvalho', 0.37, 0.1, 0.6)); back.position.z = -0.258; back.castShadow = true; g.add(back);
  for (const [x, z] of [[-0.205, 0.215], [0.205, 0.215], [-0.205, -0.225], [0.205, -0.225]]) g.add(cyl(0.012, 0.011, 0.012, 'plastico_preto', { x, y: 0.006, z, seg: 10 }));
  ctx.collider(g, 0.45, 0.9, 0.47, 0, 0.45, -0.01);
  ctx.interact(seat, { label: 'Sentar à mesa', icon: '🪑', action: () => ctx.services.player?.sit(seat, 0.5, 0) });
  return g;
}
const cup = (color = 0xffffff, lidColor = 0x3a2416) => takeawayCup(color, lidColor);
const napkinHolder = () => napkinDispenser();
function sugarCaddy() {
  const g = group('acucareiro');
  const ac = ljPart('acucareiro'); if (ac) { g.add(ac); return g; }
  g.add(box(0.14, 0.06, 0.08, 'madeira_carvalho', { y: 0.03 }));
  for (let i = 0; i < 6; i++) g.add(box(0.012, 0.05, 0.035, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf2f2f2 : 0xd8a35c }), { x: -0.05 + i * 0.02, y: 0.075 }));
  return g;
}

// ============================================================ BALCÃO CAFÉ ====
export function balcao_cafe(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('balcao_cafe');
  const bg = w === 3.2 && h === 0.92 && dd === 0.6 && lbPart('balcao_cafe');   // Blender: portas com puxador, ripado, mãos-francesas, xícaras, copos, cuba e torneira
  if (bg) {
    g.add(bg);
    ctx.collider(g, w, h, dd, 0, h / 2, 0);
    for (let i = 0; i < 3; i++) { const th = airpot([0x1a1a1a, 0xb0b4b8, 0xc8102e][i]); th.position.set(w / 2 - 0.35 - i * 0.18, h, 0.05); g.add(th); }
    const grinder = grinderDetail(); grinder.position.set(-0.15, h, -0.05); g.add(grinder);
    const nh = napkinHolder(); nh.position.set(w / 2 - 0.2, h, 0.15); g.add(nh);
    const sc = sugarCaddy(); sc.position.set(w / 2 - 0.45, h, 0.18); g.add(sc);
    return g;
  }
  g.add(boxB(w, h - 0.04, dd - 0.04, Msized('mdf_preto', w, h, 1), { z: -0.02 }));
  g.add(box(w + 0.02, 0.04, dd, 'granito_preto', { y: h - 0.02 }));
  // portas inferiores com puxador
  for (let i = 0; i < 5; i++) {
    const pw = w / 5;
    g.add(box(pw - 0.01, h - 0.16, 0.018, Msized('madeira_balcao', pw, h, 1.2, Math.PI / 2), { x: -w / 2 + (i + 0.5) * pw, y: (h - 0.04) / 2 + 0.04, z: dd / 2 - 0.03 }));
    g.add(box(0.12, 0.012, 0.02, 'inox', { x: -w / 2 + (i + 0.5) * pw, y: h - 0.14, z: dd / 2 - 0.01 }));
  }
  g.add(box(w, 0.08, 0.02, 'metal_preto', { y: 0.04, z: dd / 2 - 0.06 }));
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // painel de fundo (meia parede em ripado de madeira, acima do balcão)
  const back = group('ripado');
  for (let i = 0; i < Math.floor(w / 0.06); i++) back.add(box(0.04, 1.1, 0.025, 'madeira_carvalho', { x: -w / 2 + 0.03 + i * 0.06, y: h + 0.6, z: -dd / 2 + 0.015 }));
  back.add(box(w, 0.03, 0.26, 'madeira_carvalho', { y: h + 0.75, z: -dd / 2 + 0.14 }));
  g.add(back);
  // xícaras, copos, garrafas térmicas, moedor, leiteira (sobre a prateleira e bancada)
  for (let i = 0; i < 12; i++) {
    const c = lathe([[0, 0], [0.028, 0], [0.04, 0.07], [0.041, 0.072], [0, 0.072]], 'louca_branca', { seg: 14 });
    c.position.set(-w / 2 + 0.25 + (i % 6) * 0.09, h + 0.765 + Math.floor(i / 6) * 0.075, -dd / 2 + 0.12);
    g.add(c);
  }
  for (let i = 0; i < 4; i++) {
    const st = group('pilha_copos');
    for (let k = 0; k < 6; k++) st.add(lathe([[0, 0], [0.03, 0], [0.042, 0.1], [0, 0.1]], new THREE.MeshStandardMaterial({ color: [0xffffff, 0xc8102e, 0xffffff, 0xf6c400][i], roughness: 0.6 }), { seg: 14, y: k * 0.018 }));
    st.position.set(w / 2 - 0.6 + i * 0.11, h + 0.765, -dd / 2 + 0.14); g.add(st);
  }
  for (let i = 0; i < 3; i++) { const th = airpot([0x1a1a1a, 0xb0b4b8, 0xc8102e][i]); th.position.set(w / 2 - 0.35 - i * 0.18, h, 0.05); g.add(th); }
  const grinder = grinderDetail(); grinder.position.set(-0.15, h, -0.05); g.add(grinder);
  const nh = napkinHolder(); nh.position.set(w / 2 - 0.2, h, 0.15); g.add(nh);
  const sc = sugarCaddy(); sc.position.set(w / 2 - 0.45, h, 0.18); g.add(sc);
  // lixeira e pia com torneira (fim do balcão)
  g.add(box(0.36, 0.02, 0.34, 'inox', { x: -w / 2 + 0.3, y: h + 0.001, z: 0 }));
  g.add(tube([[-w / 2 + 0.3, h, -0.2], [-w / 2 + 0.3, h + 0.3, -0.2], [-w / 2 + 0.3, h + 0.3, -0.05]], 0.012, 'cromado', { seg: 10, radial: 6 }));
  return g;
}

// ===================================================== MÁQUINA DE CAFÉ =======
export function maquina_cafe(d, ctx) {
  const g = group('maquina_cafe');
  const { g: em, body } = espressoMachine();
  g.add(em);
  const disp = dynamicTexture(128, 32);
  const drawDisp = (txt) => { const c = disp.ctx; c.fillStyle = '#04121e'; c.fillRect(0, 0, 128, 32); c.fillStyle = '#7fe0ff'; c.font = '700 14px monospace'; c.fillText(txt, 6, 21); disp.texture.needsUpdate = true; };
  drawDisp('PRONTO  93°C');
  g.add(box(0.15, 0.05, 0.006, 'plastico_preto', { y: 0.5, z: 0.176 }));
  g.add(plane(0.13, 0.034, new THREE.MeshStandardMaterial({ map: disp.texture, emissive: 0xffffff, emissiveMap: disp.texture, emissiveIntensity: 0.9 }), { y: 0.5, z: 0.18 }));
  const heads = ESPRESSO.heads;
  ctx.collider(g, 0.8, 0.6, 0.56, 0, 0.3, 0);
  // animação de preparo
  const cupG = group('xicara_expresso');
  cupG.add(lathe([[0, 0], [0.05, 0], [0.058, 0.008], [0.06, 0.011], [0.03, 0.006], [0, 0.006]], 'louca_branca', { seg: 24 }));
  cupG.add(lathe([[0, 0.008], [0.02, 0.008], [0.03, 0.02], [0.034, 0.045], [0.035, 0.062], [0.032, 0.062], [0.03, 0.03], [0, 0.03]], 'louca_branca', { seg: 24 }));
  cupG.add(cyl(0.031, 0.031, 0.002, new THREE.MeshStandardMaterial({ color: 0x5a3315, roughness: 0.35 }), { y: 0.05, seg: 20 }));
  cupG.add(tube([[0.032, 0.05, 0], [0.048, 0.046, 0], [0.047, 0.026, 0], [0.032, 0.022, 0]], 0.0045, 'louca_branca', { seg: 12, radial: 6 }));
  cupG.visible = false; g.add(cupG);
  const steam = [];
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false });
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), steamMat); s.visible = false; g.add(s); steam.push(s); }
  const stream = cyl(0.0025, 0.0025, 0.05, new THREE.MeshStandardMaterial({ color: 0x3a1d0c, roughness: 0.2 }), { y: 0.2 }); stream.visible = false; g.add(stream);
  const state = { t: 0, dur: 0, busy: false, onDone: null, head: 0 };
  ctx.onUpdate((dt) => {
    if (!state.busy) return;
    state.t += dt;
    const k = Math.min(1, state.t / state.dur);
    drawDisp(k < 1 ? `EXTRAINDO ${Math.round(k * 100)}%` : 'PRONTO  93°C');
    stream.visible = k > 0.1 && k < 0.95;
    steam.forEach((s, i) => { s.visible = true; const ph = (state.t * 0.6 + i / 8) % 1; s.position.set(state.head + Math.sin(i * 7 + state.t) * 0.02, 0.24 + ph * 0.35, ESPRESSO.headZ + 0.04); s.scale.setScalar(0.6 + ph * 2); });
    steamMat.opacity = 0.25 * (1 - Math.abs(k - 0.5));
    if (k >= 1) { state.busy = false; stream.visible = false; steam.forEach((s) => (s.visible = false)); const cb = state.onDone; state.onDone = null; cb && cb(); if (cupG.visible) setTimeout(() => (cupG.visible = false), 6000); }
  });
  ctx.api[d.id] = {
    brew(seconds, onDone, opts = {}) {
      if (state.busy) return false;
      state.head = heads[opts.cabeca ?? (Math.random() < 0.5 ? 0 : 1)];
      cupG.position.set(state.head, ESPRESSO.trayY, ESPRESSO.headZ); cupG.visible = !opts.semXicara;
      stream.position.set(state.head, 0.205, ESPRESSO.headZ);
      state.t = 0; state.dur = seconds; state.busy = true; state.onDone = onDone;
      ctx.services.audio?.coffee(seconds);
      return true;
    },
    get busy() { return state.busy; },
  };
  ctx.interact(body, { label: 'Máquina de café — pedir à atendente', icon: '☕', action: () => (ctx.services.lanchonete ? ctx.services.lanchonete.abrirCardapio() : ctx.services.shop?.openCoffee(d.id)) });
  return g;
}

// ======================================== BALCÃO DE ATENDIMENTO / SALGADOS ===
export function balcao_atendimento(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('balcao_atendimento');
  const ag = w === 2.4 && h === 1.0 && dd === 0.62 && lbPart('balcao_atendimento');   // Blender: corpo ripado, faixa, tampo, estrutura da estufa, porta-canudos
  // corpo em madeira com faixa vermelha (frente para o cliente)
  if (ag) g.add(ag);
  else {
  g.add(boxB(w, h - 0.04, dd - 0.05, 'mdf_preto', { z: -0.02 }));
  const fr = Msized('madeira_balcao', w, h, 1.2, Math.PI / 2);
  for (let i = 0; i < Math.floor(w / 0.1); i++) g.add(box(0.08, h - 0.2, 0.02, fr, { x: -w / 2 + 0.05 + i * 0.1, y: (h - 0.2) / 2 + 0.1, z: dd / 2 - 0.01 }));
  g.add(box(w, 0.06, 0.03, 'acm_vermelho', { y: h - 0.1, z: dd / 2 }));
  g.add(box(w, 0.08, 0.02, 'metal_preto', { y: 0.04, z: dd / 2 - 0.04 }));
  g.add(box(w + 0.04, 0.04, dd + 0.04, 'granito_preto', { y: h - 0.02 }));
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // estufa/vitrine de salgados (vidro curvo) — ocupa 1,4 m
  const vw = 1.4;
  const vit = group('estufa');
  if (!ag) {
    vit.add(box(vw, 0.04, dd - 0.06, 'inox', { y: 0.02 }));
    vit.add(box(vw, 0.02, dd - 0.06, 'inox', { y: 0.42 }));
    vit.add(box(vw - 0.04, 0.012, dd - 0.1, 'inox', { y: 0.2 }));
    for (const s of [-1, 1]) vit.add(box(0.02, 0.42, dd - 0.06, 'vidro', { x: s * vw / 2, y: 0.21 }));
  }
  const cg = new THREE.CylinderGeometry(0.4, 0.4, vw, 24, 1, true, 0, Math.PI / 2);
  const glass = new THREE.Mesh(cg, M('vidro')); glass.rotation.z = Math.PI / 2; glass.position.set(0, 0.02, -0.12); glass.scale.set(1, 1, 1); glass.renderOrder = 3;
  vit.add(glass);
  vit.add(box(vw, 0.02, 0.02, emissiveFor('estufa', 0xffd9a0, 2.5), { y: 0.405, z: -0.05 }));
  const heat = new THREE.PointLight(0xffb070, 0.6, 1.2, 2); heat.position.set(0, 0.35, 0); vit.add(heat);
  ctx.addRoomLight(vit, heat);
  // salgados modelados no Blender (blender/lanchonete.py), em instâncias; a atendente tira um a um
  const unidades = {};   // modelo → [{ meshes, i, pos(local da estufa) }]
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), vv = new THREE.Vector3(), ss = new THREE.Vector3();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const SALG = [
    ['pao_queijo', 24, (i) => [-vw / 2 + 0.09 + (i % 6) * 0.06 + ((i * 13) % 7) * 0.002, 0.04, -0.16 + Math.floor(i / 6) * 0.065, i * 1.7]],
    ['coxinha', 12, (i) => [0.06 + (i % 4) * 0.08, 0.04, -0.15 + Math.floor(i / 4) * 0.08, i]],
    ['esfiha', 8, (i) => [-vw / 2 + 0.12 + (i % 4) * 0.11, 0.206, -0.12 + Math.floor(i / 4) * 0.1, i]],
    ['pastel', 2, (i) => [-0.14 + i * 0.105, 0.206, -0.07, Math.PI / 2]],
    ['croissant', 6, (i) => [0.12 + (i % 3) * 0.12, 0.206, -0.11 + Math.floor(i / 3) * 0.1, i * 0.6]],
  ];
  let glbOk = true;
  for (const [nome, n, f] of SALG) {
    const pc = assetPart('lanch', nome, () => null);
    if (!pc) { glbOk = false; break; }
    const ims = pc.children.map((c) => { const im = new THREE.InstancedMesh(c.geometry, c.material, n); im.castShadow = true; im.receiveShadow = true; vit.add(im); return im; });
    unidades[nome] = [];
    for (let i = 0; i < n; i++) {
      const [x, y, z, r] = f(i);
      m4.compose(vv.set(x, y, z), qq.setFromEuler(ee.set(0, r, 0)), ss.set(1, 1, 1));
      ims.forEach((im) => im.setMatrixAt(i, m4));
      unidades[nome].push({ ims, i, m: m4.clone(), pos: new THREE.Vector3(x, y, z), fora: false });
    }
  }
  if (!glbOk) {
  // (reserva, sem o GLB) pão de queijo: bola estufada irregular, base achatada, crosta com variação de cor
  const pqGeo = (() => {
    const g2 = new THREE.IcosahedronGeometry(0.027, 3); const p = g2.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + 0.07 * Math.sin(x * 260 + z * 170) * Math.cos(y * 210); let yy = y * n * 0.88; if (yy < -0.012) yy = -0.012 - (yy + 0.012) * 0.15; p.setXYZ(i, x * n, yy, z * n); }
    g2.computeVertexNormals(); return g2.translate(0, 0.013, 0);
  })();
  const pqM = new THREE.MeshStandardMaterial({ color: 0xe6b05c, roughness: 0.72 });
  const pq = new THREE.InstancedMesh(pqGeo, pqM, 24);
  for (let i = 0; i < 24; i++) { const k2 = 0.9 + ((i * 37) % 10) / 45; m4.compose(vv.set(-vw / 2 + 0.09 + (i % 6) * 0.06 + ((i * 13) % 7) * 0.002, 0.042, -0.16 + Math.floor(i / 6) * 0.065), qq.setFromEuler(ee.set(0, i * 1.7, 0)), ss.set(k2, k2, k2)); pq.setMatrixAt(i, m4); pq.setColorAt(i, new THREE.Color().setHSL(0.1, 0.62, 0.55 + ((i * 7) % 5) * 0.02)); }
  pq.castShadow = true; vit.add(pq);
  // coxinha: gota com base plana (perfil torneado) e empanado irregular
  const cxGeo = (() => { const g2 = new THREE.LatheGeometry([[0, 0], [0.022, 0.001], [0.033, 0.008], [0.037, 0.02], [0.035, 0.036], [0.028, 0.053], [0.018, 0.068], [0.009, 0.08], [0.003, 0.088], [0, 0.09]].map(([r, y]) => new THREE.Vector2(r, y)), 20); const p = g2.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + 0.05 * Math.sin(p.getX(i) * 400) * Math.cos(p.getZ(i) * 330 + p.getY(i) * 250); p.setX(i, p.getX(i) * n); p.setZ(i, p.getZ(i) * n); } g2.computeVertexNormals(); return g2; })();
  const cx = new THREE.InstancedMesh(cxGeo, new THREE.MeshStandardMaterial({ color: 0xc07a2c, roughness: 0.85 }), 12);
  for (let i = 0; i < 12; i++) { m4.compose(vv.set(0.06 + (i % 4) * 0.08, 0.04, -0.15 + Math.floor(i / 4) * 0.08), qq.setFromEuler(ee.set(0.08 * ((i % 3) - 1), i, 0)), ss.set(1, 1, 1)); cx.setMatrixAt(i, m4); }
  cx.castShadow = true; vit.add(cx);
  // esfiha aberta: disco de massa com borda levantada + recheio
  const esGeo = new THREE.LatheGeometry([[0, 0], [0.042, 0], [0.05, 0.006], [0.051, 0.013], [0.047, 0.018], [0.041, 0.014], [0, 0.013]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const es = new THREE.InstancedMesh(esGeo, new THREE.MeshStandardMaterial({ color: 0xd9a35a, roughness: 0.8 }), 8);
  const topGeo = (() => { const g2 = new THREE.CircleGeometry(0.041, 24).rotateX(-Math.PI / 2); const p = g2.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.0145 + 0.003 * Math.sin(p.getX(i) * 300) * Math.cos(p.getZ(i) * 280)); g2.computeVertexNormals(); return g2; })();
  const top = new THREE.InstancedMesh(topGeo, new THREE.MeshStandardMaterial({ color: 0x8a3b1e, roughness: 0.7 }), 8);
  for (let i = 0; i < 8; i++) { m4.compose(vv.set(-vw / 2 + 0.12 + (i % 4) * 0.11, 0.222, -0.12 + Math.floor(i / 4) * 0.1), qq.setFromEuler(ee.set(0, i, 0)), ss.set(1, 1, 1)); es.setMatrixAt(i, m4); top.setMatrixAt(i, m4); }
  vit.add(es, top);
  // croissant: meia-lua com corpo afunilado nas pontas e camadas (anéis)
  const crGeo = (() => {
    const TS = 24, RS = 10, R = 0.04, g2 = new THREE.BufferGeometry(); const pos = [], idx = [];
    for (let i = 0; i <= TS; i++) {
      const u = i / TS, a = Math.PI * 0.15 + u * Math.PI * 0.7, cxp = Math.cos(a) * R, czp = Math.sin(a) * R;
      const rad = 0.006 + 0.019 * Math.pow(Math.sin(Math.PI * u), 0.7) * (1 + 0.12 * Math.cos(u * Math.PI * 10));
      for (let j = 0; j <= RS; j++) { const b = (j / RS) * Math.PI * 2; const nx = Math.cos(a) * Math.cos(b), ny = Math.sin(b) * 0.8, nz = Math.sin(a) * Math.cos(b); pos.push(cxp + nx * rad, Math.max(-0.004, ny * rad), czp + nz * rad); }
    }
    for (let i = 0; i < TS; i++) for (let j = 0; j < RS; j++) { const a2 = i * (RS + 1) + j, b2 = a2 + RS + 1; idx.push(a2, b2, a2 + 1, a2 + 1, b2, b2 + 1); }
    g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setIndex(idx); g2.computeVertexNormals(); return g2.translate(0, 0.016, -0.02);
  })();
  const cr = new THREE.InstancedMesh(crGeo, new THREE.MeshStandardMaterial({ color: 0xc98a3a, roughness: 0.55 }), 6);
  for (let i = 0; i < 6; i++) { m4.compose(vv.set(0.12 + (i % 3) * 0.12, 0.222, -0.11 + Math.floor(i / 3) * 0.1), qq.setFromEuler(ee.set(0, i * 0.6, 0)), ss.set(1, 1, 1)); cr.setMatrixAt(i, m4); }
  cr.castShadow = true; vit.add(cr);
  }
  // porta traseira de correr (lado da atendente): 2 folhas de vidro temperado em perfis de alumínio
  const ptz = -(dd - 0.06) / 2, ph = 0.36, pw = vw / 2 + 0.01;
  const folhas = [0, 1].map((k) => {
    const f = group('folha_' + k);
    f.add(box(pw - 0.02, ph - 0.02, 0.005, 'vidro', { y: ph / 2 + 0.03 }));
    for (const [x, y, w2, h2] of [[0, 0.04, pw, 0.02], [0, ph + 0.02, pw, 0.02], [-pw / 2 + 0.01, ph / 2 + 0.03, 0.02, ph], [pw / 2 - 0.01, ph / 2 + 0.03, 0.02, ph]]) f.add(box(w2, h2, 0.012, 'aluminio', { x, y }));
    f.add(box(0.012, 0.1, 0.02, 'aluminio', { x: (k ? 1 : -1) * (pw / 2 - 0.05), y: ph / 2 + 0.03, z: -0.012 }));   // puxador
    f.position.set((k ? 1 : -1) * (pw / 2 - 0.005), 0, ptz - 0.004 - k * 0.016);
    f.traverse((o) => { o.userData.noMerge = true; });
    vit.add(f); return f;
  });
  vit.add(box(vw, 0.012, 0.04, 'aluminio', { y: 0.034, z: ptz - 0.012 }), box(vw, 0.012, 0.04, 'aluminio', { y: ph + 0.042, z: ptz - 0.012 }));   // trilhos
  const portaSt = { aberta: 0, alvo: 0 };
  const xFolha0 = folhas[0].position.x;
  ctx.onUpdate((dt) => { portaSt.aberta += (portaSt.alvo - portaSt.aberta) * Math.min(1, dt * 3.5); folhas[0].position.x = xFolha0 + portaSt.aberta * (pw - 0.06); });
  ctx.api[d.id] = {
    porta(abrir) { portaSt.alvo = abrir ? 1 : 0; },
    portaMundo() { vit.updateMatrixWorld(true); return vit.localToWorld(new THREE.Vector3(folhas[0].position.x - pw / 2 + 0.05, ph / 2 + 0.03, ptz - 0.03)); },
    // tira uma unidade (some da estufa) e devolve a posição dela no mundo; repõe em 90 s
    tirar(nome) {
      const l = unidades[nome]; if (!l) return null;
      const u = [...l].reverse().find((x) => !x.fora) || l[l.length - 1];
      u.fora = true; u.ims.forEach((im) => { im.setMatrixAt(u.i, zero); im.instanceMatrix.needsUpdate = true; });
      setTimeout(() => { u.fora = false; u.ims.forEach((im) => { im.setMatrixAt(u.i, u.m); im.instanceMatrix.needsUpdate = true; }); }, 90000);
      vit.updateMatrixWorld(true);
      return vit.localToWorld(u.pos.clone());
    },
  };
  // etiquetas de preço
  SALGADOS.slice(0, 4).forEach((s, i) => {
    const t = signTexture('etq_' + s.id, 128, 48, (c, W, Hh) => { c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#c8102e'; c.fillRect(0, 0, 6, Hh); c.fillStyle = '#111'; c.font = '600 13px sans-serif'; c.fillText(s.nome.slice(0, 16), 10, 18); c.font = '800 16px sans-serif'; c.fillText(brl(s.preco), 10, 40); });
    vit.add(decal(0.11, 0.04, t, { x: -vw / 2 + 0.17 + i * 0.35, y: 0.05, z: dd / 2 - 0.02 }));
  });
  vit.position.set(-w / 2 + vw / 2 + 0.05, h, 0);
  g.add(vit);
  // pegador, papel, porta-guardanapo e copos no balcão
  const nh = napkinHolder(); nh.position.set(w / 2 - 0.2, h, 0.15); g.add(nh);
  const sc = sugarCaddy(); sc.position.set(w / 2 - 0.4, h, 0.18); g.add(sc);
  for (let i = 0; i < 3; i++) { const cc = cup(); cc.position.set(w / 2 - 0.65 - i * 0.1, h, 0.15); g.add(cc); }
  // canudos e mexedores
  if (!ag) g.add(cyl(0.035, 0.035, 0.12, 'vidro', { x: w / 2 - 0.15, y: h + 0.06, z: -0.1 }));
  for (let i = 0; i < 8; i++) g.add(cyl(0.003, 0.003, 0.2, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0x111111 }), { x: w / 2 - 0.15 + Math.sin(i) * 0.02, y: h + 0.12, z: -0.1 + Math.cos(i) * 0.02 }));
  ctx.interact(glass, { label: 'Vitrine de salgados — pedir à atendente', icon: '🥐', action: () => (ctx.services.lanchonete ? ctx.services.lanchonete.abrirCardapio() : ctx.services.shop?.openMenu('salgados')) });
  return g;
}

// ==================================================================== PDV ====
export function caixa_loja(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('caixa_loja');
  const pg = w === 0.9 && h === 1.0 && dd === 0.62 && lbPart('pdv');   // Blender: corpo ripado, tampo, expositor com testeiras e mãos-francesas, display, sacolas
  if (pg) g.add(pg);
  else {
    g.add(boxB(w, h - 0.04, dd - 0.05, 'mdf_preto', { z: -0.02 }));
    const fr = Msized('madeira_balcao', w, h, 1.2, Math.PI / 2);
    for (let i = 0; i < Math.floor(w / 0.1); i++) g.add(box(0.08, h - 0.2, 0.02, fr, { x: -w / 2 + 0.05 + i * 0.1, y: (h - 0.2) / 2 + 0.1, z: dd / 2 - 0.01 }));
    g.add(box(w, 0.06, 0.03, 'acm_vermelho', { y: h - 0.1, z: dd / 2 }));
    g.add(box(w + 0.04, 0.04, dd + 0.04, 'granito_preto', { y: h - 0.02 }));
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // monitor do PDV (voltado ao operador) e display ao cliente
  const mon = monitor(0.36, 0.24, {
    screenTex: signTexture('pdv_tela', 256, 170, (c, W, Hh) => { c.fillStyle = '#f6f7f9'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#c8102e'; c.fillRect(0, 0, W, 22); c.fillStyle = '#fff'; c.font = '700 12px sans-serif'; c.fillText('PDV · Loja de Conveniência', 8, 15); c.fillStyle = '#222'; for (let i = 0; i < 6; i++) { c.fillRect(10, 34 + i * 18, 120, 6); c.fillRect(W - 60, 34 + i * 18, 40, 6); } c.font = '800 16px sans-serif'; c.fillText('TOTAL', 10, Hh - 12); }),
  });
  mon.position.set(0.1, h, -0.12); mon.rotation.y = Math.PI; g.add(mon);
  const cd = dynamicTexture(256, 96);
  const drawCD = (txt, val) => { const c = cd.ctx; c.fillStyle = '#071a10'; c.fillRect(0, 0, 256, 96); c.fillStyle = '#6dffa8'; c.font = '700 22px monospace'; c.fillText(txt.slice(0, 18), 10, 36); c.font = '700 30px monospace'; c.fillText(val, 10, 80); cd.texture.needsUpdate = true; };
  drawCD('BEM-VINDO!', 'R$ 0,00');
  const cdm = group('display_cliente');
  if (!pg) cdm.add(cyl(0.015, 0.015, 0.2, 'metal_preto', { y: 0.1 }));
  if (!pg) cdm.add(box(0.2, 0.08, 0.03, 'plastico_preto', { y: 0.23 }));
  const cdScreen = plane(0.18, 0.065, new THREE.MeshStandardMaterial({ map: cd.texture, emissive: 0xffffff, emissiveMap: cd.texture, emissiveIntensity: 0.8 }), { y: 0.23, z: 0.016 });
  cdm.add(cdScreen);
  cdm.position.set(-0.25, h, 0.05); g.add(cdm);
  const cm = cardMachine(0x2b2b2b); cm.position.set(0.25, h, 0.18); cm.rotation.y = 0.3; g.add(cm);
  const cm2 = cardMachine(0xd2691e); cm2.position.set(0.35, h, 0.12); cm2.rotation.y = -0.2; g.add(cm2);
  // expositor de balas/chicletes (frente)
  const bal = group('expositor_balas');
  for (let r = 0; r < 3; r++) {
    if (!pg) bal.add(box(w - 0.1, 0.01, 0.14, 'metal_preto', { y: 0.25 + r * 0.22 }));
    for (let i = 0; i < 6; i++) { const sd = sweetsDisplay(i + r * 2); sd.position.set(-w / 2 + 0.12 + i * 0.13, 0.255 + r * 0.22, 0); bal.add(sd); }
  }
  bal.position.set(0, 0, dd / 2 + 0.08); g.add(bal);
  ctx.collider(g, w, 0.9, 0.16, 0, 0.45, dd / 2 + 0.08);
  // periféricos do PDV (lado do operador = -Z): teclado, leitor, impressora, gaveta
  const kb = keyboardDetail(); kb.position.set(0.1, h, -0.24); kb.rotation.y = Math.PI; g.add(kb);
  const sc2 = barcodeScanner(); sc2.position.set(-0.12, h, -0.02); sc2.rotation.y = Math.PI * 0.85; g.add(sc2);
  const rp = receiptPrinter(); rp.position.set(0.32, h, -0.2); rp.rotation.y = Math.PI * 1.15; g.add(rp);
  const dr = cashDrawer(); dr.position.set(0.05, h - 0.17, -dd / 2 + 0.2); dr.rotation.y = Math.PI; g.add(dr);
  // sacolas
  if (!pg) g.add(boxB(0.25, 0.04, 0.2, 'plastico_branco', { x: -0.28, y: h, z: -0.2 }));
  ctx.api[d.id] = { show(txt, valor) { drawCD(txt, brl(valor)); } };
  ctx.interact(cdScreen, { label: 'Caixa — finalizar compra', icon: '🧾', action: () => ctx.services.shop?.checkout(d.id) });
  const balPick = bal.children.find((o) => o.name === 'display_balas') || bal.children[1];
  ctx.interact(balPick.children?.length ? balPick.children[0] : balPick, { label: 'Pegar balas/snacks', icon: '🍬', action: () => ctx.services.shop?.openMenu('snacks') });
  return g;
}

// ============================================================== CARDÁPIO =====
export function cardapio(d, ctx) {
  const { w, h } = d.dims;
  const g = group('cardapio');
  const draw = () => signTexture('cardapio_' + [...CAFE, ...SALGADOS].map((c) => c.preco).join('_'), 1024, 280, (c, W, Hh) => {
    c.fillStyle = '#141414'; c.fillRect(0, 0, W, Hh);
    c.fillStyle = G.SHELL_YELLOW; c.fillRect(0, 0, W, 8);
    c.fillStyle = '#fff'; c.font = `800 34px ${BOLD_FONT}`; c.fillText('CAFÉS', 30, 56); c.fillText('SALGADOS', W / 2 + 20, 56);
    c.font = `500 24px ${SIGN_FONT}`;
    CAFE.forEach((p, i) => { c.fillStyle = '#eee'; c.fillText(p.nome, 30, 100 + i * 42); c.fillStyle = G.SHELL_YELLOW; c.textAlign = 'right'; c.fillText(brl(p.preco), W / 2 - 30, 100 + i * 42); c.textAlign = 'left'; });
    SALGADOS.forEach((p, i) => { c.fillStyle = '#eee'; c.fillText(p.nome.replace(/ \(.*\)| de frango com requeijão/, '').slice(0, 24), W / 2 + 20, 96 + i * 38); c.fillStyle = G.SHELL_YELLOW; c.textAlign = 'right'; c.fillText(brl(p.preco), W - 30, 96 + i * 38); c.textAlign = 'left'; });
    c.strokeStyle = '#444'; c.beginPath(); c.moveTo(W / 2, 30); c.lineTo(W / 2, Hh - 20); c.stroke();
  });
  const fg = w === 2.6 && h === 0.7 && lbPart('cardapio');   // Blender: moldura com rebaixo da tela
  g.add(fg || box(w + 0.06, h + 0.06, 0.04, 'metal_preto', { y: h / 2 }));
  const t = draw();
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.3 });
  g.add(plane(w, h, m, { y: h / 2, z: 0.021 }));
  ctx.interact(g.children[1], { label: 'Cardápio — fazer pedido à atendente', icon: '📋', action: () => (ctx.services.lanchonete ? ctx.services.lanchonete.abrirCardapio() : ctx.services.shop?.openCoffee('CAFE_MAQUINA_001')) });
  return g;
}

// ===================================================== REFRIGERADOR ==========
// Geometrias dos produtos. Detalhe completo na fileira da frente; fileiras de trás
// (pouco visíveis) usam versão leve. Medidas de embalagens comuns de mercado
// (PET 500 mL ≈ Ø65 × 215 mm; lata 473 mL ≈ Ø66 × 157 mm).
const V2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
// PET: fundo com rebaixo e anel de apoio, dois frisos de pega, faixa do rótulo,
// ombro em curva, gargalo com anel de suporte e rosca (coberta pela tampa)
const PET_PROFILE = [[0, 0.006], [0.01, 0.004], [0.019, 0.001], [0.025, 0], [0.0295, 0.0025], [0.0318, 0.008], [0.0325, 0.016], [0.0325, 0.03], [0.0306, 0.0345], [0.0325, 0.039],
  [0.0325, 0.118], [0.0306, 0.1225], [0.0325, 0.127], [0.0325, 0.136], [0.0319, 0.146], [0.0302, 0.156], [0.0274, 0.165], [0.0238, 0.173], [0.0199, 0.18], [0.0164, 0.186], [0.0141, 0.19],
  [0.0136, 0.194], [0.0176, 0.1948], [0.018, 0.1975], [0.0138, 0.1985], [0.0136, 0.209], [0.0122, 0.2115], [0, 0.2115]];
const bottleGeo = new THREE.LatheGeometry(V2(PET_PROFILE), 22);
const liquidGeo = new THREE.LatheGeometry(V2(PET_PROFILE.filter(([, y]) => y <= 0.16).map(([r, y]) => [Math.max(0, r - 0.0012), Math.max(0.007, y)]).concat([[0, 0.158]])), 18);
const labelGeo = new THREE.CylinderGeometry(0.0329, 0.0329, 0.072, 22, 1, true).translate(0, 0.0785, 0);
// tampa com serrilhado (48 estrias) e topo levemente abaulado
const capGeo = (() => {
  const g = new THREE.CylinderGeometry(0.0149, 0.0152, 0.0185, 48, 1, false);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (r > 0.014) { const a = Math.atan2(z, x), k = Math.round(a / (Math.PI * 2 / 48)); if (Math.abs(k) % 2 === 1) { p.setX(i, x * 0.93); p.setZ(i, z * 0.93); } }
    if (p.getY(i) > 0 && r < 0.012) p.setY(i, p.getY(i) + 0.0008 * (1 - r / 0.012));
  }
  g.computeVertexNormals();
  return g.translate(0, 0.2055, 0);
})();
const bottleGeoLow = new THREE.LatheGeometry(V2([[0, 0], [0.031, 0], [0.0325, 0.008], [0.0325, 0.136], [0.028, 0.163], [0.0145, 0.19], [0.0145, 0.215], [0, 0.215]]), 10);
// lata: fundo em domo com pé, corpo, estrangulamento do pescoço, borda recravada,
// tampa rebaixada; anel de abertura (lacre) só na fileira da frente
const CAN_METAL = [[0, 0.009], [0.014, 0.006], [0.022, 0.002], [0.026, 0], [0.0295, 0.0012], [0.032, 0.006], [0.033, 0.014], [0.033, 0.139], [0.0318, 0.1465], [0.0292, 0.152], [0.0276, 0.1545],
  [0.0284, 0.1555], [0.0286, 0.1575], [0.0272, 0.1578], [0.0262, 0.1545], [0, 0.1545]];
const canMetalGeo = new THREE.LatheGeometry(V2(CAN_METAL), 24);
const canPrintGeo = new THREE.CylinderGeometry(0.03315, 0.03315, 0.123, 24, 1, true).translate(0, 0.0765, 0);
const canTabGeo = (() => {
  const sh = new THREE.Shape(); sh.moveTo(-0.006, -0.009); sh.lineTo(0.006, -0.009); sh.quadraticCurveTo(0.0085, 0.0, 0.006, 0.011); sh.lineTo(-0.006, 0.011); sh.quadraticCurveTo(-0.0085, 0.0, -0.006, -0.009);
  const hole = new THREE.Path(); hole.absellipse(0, 0.004, 0.0035, 0.004, 0, Math.PI * 2, true); sh.holes.push(hole);
  return new THREE.ExtrudeGeometry(sh, { depth: 0.0008, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0.006, 0.1556, 0);
})();
const canGeoLow = new THREE.LatheGeometry(V2([[0, 0], [0.031, 0], [0.033, 0.01], [0.033, 0.139], [0.028, 0.155], [0, 0.155]]), 12);

export function geladeira(d, ctx) {
  const { w, h, d: dd, bebida } = d.dims;
  const g = group('geladeira');
  const shell = M('metal_preto');
  const fundoM = new THREE.MeshStandardMaterial({ color: 0xf0f3f5, emissive: 0xdbe9ff, emissiveIntensity: 0.25 });
  // Blender: gabinete, grelha do motor, cremalheiras, prateleiras aramadas com suportes e porta-etiquetas
  const gg = w === 0.78 && h === 2.05 && dd === 0.75 && lbPart('geladeira', { gel_fundo: fundoM });
  if (gg) g.add(gg);
  // gabinete
  if (!gg) {
    g.add(box(w, h, 0.04, shell, { y: h / 2, z: -dd / 2 + 0.02 }));
    for (const s of [-1, 1]) g.add(box(0.04, h, dd, shell, { x: s * (w / 2 - 0.02), y: h / 2 }));
    g.add(box(w, 0.12, dd, shell, { y: 0.06 }));
  }
  // cabeçote luminoso (genérico, sem marca de terceiros)
  const head = signTexture('cab_gel_' + bebida, 256, 64, (c, W, Hh) => { c.fillStyle = '#111'; c.fillRect(0, 0, W, Hh); c.fillStyle = G.SHELL_RED; c.fillRect(0, Hh - 8, W, 8); c.fillStyle = '#fff'; c.font = `800 26px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText({ agua: 'ÁGUAS', refri: 'REFRIGERANTES', suco: 'SUCOS & CHÁS', energetico: 'ENERGÉTICOS', mix: 'BEBIDAS' }[bebida] || 'BEBIDAS', W / 2, 38); });
  const hm = new THREE.MeshStandardMaterial({ map: head, emissive: 0xffffff, emissiveMap: head, emissiveIntensity: 0.7 });
  if (!gg) g.add(box(w, 0.2, dd, shell, { y: h - 0.1 }));
  g.add(plane(w - 0.02, 0.18, hm, { y: h - 0.1, z: dd / 2 + 0.002 }));
  // interior iluminado (fundo branco + fita LED vertical)
  if (!gg) g.add(box(w - 0.08, h - 0.34, 0.01, fundoM, { y: (h - 0.34) / 2 + 0.12, z: -dd / 2 + 0.045 }));
  const led = emissiveFor('geladeira_led', 0xe6f1ff, 3);
  for (const s of [-1, 1]) g.add(box(0.015, h - 0.36, 0.015, led, { x: s * (w / 2 - 0.06), y: (h - 0.36) / 2 + 0.13, z: dd / 2 - 0.06 }));
  const lt = new THREE.PointLight(0xe6f1ff, 0.5, 1.2, 2); lt.position.set(0, h * 0.6, 0.1); g.add(lt); ctx.addRoomLight(g, lt);
  // prateleiras aramadas e produtos
  const shelves = 5, sy0 = 0.16, sdy = (h - 0.4) / shelves;
  const wire = new THREE.MeshStandardMaterial({ color: 0xdadde0, metalness: 0.8, roughness: 0.35 });
  const prods = GELADEIRAS[bebida] || GELADEIRAS.mix;
  const perRow = Math.floor((w - 0.1) / 0.075), depthN = 4;
  const lists = { bF: [], bB: [], cF: [], cB: [] };
  for (let s = 0; s < shelves; s++) {
    const y = sy0 + s * sdy;
    // prateleira aramada: arames longitudinais + travessas + testeira de preço
    if (!gg) {
      for (let i = 0; i < 9; i++) g.add(cyl(0.0025, 0.0025, w - 0.09, wire, { x: 0, y, z: -dd / 2 + 0.08 + i * ((dd - 0.18) / 8), seg: 5 }).rotateZ(Math.PI / 2));
      for (const xx of [-w / 2 + 0.06, 0, w / 2 - 0.06]) g.add(box(0.008, 0.008, dd - 0.12, wire, { x: xx, y: y - 0.004, z: -0.02 }));
      g.add(box(w - 0.08, 0.03, 0.005, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), { y: y + 0.015, z: dd / 2 - 0.075 }));
    }
    const pid = prods[(shelves - 1 - s) % prods.length];
    const lata = PRODUTOS[pid].tipo === 'lata';
    for (let i = 0; i < perRow; i++) for (let k = 0; k < depthN; k++) lists[(lata ? 'c' : 'b') + (k === 0 ? 'F' : 'B')].push({ pid, x: -w / 2 + 0.08 + i * 0.075, y: y + 0.006, z: dd / 2 - 0.15 - k * 0.11, shelf: s, rot: ((i * 7 + s * 3) % 5) * 0.31 });
  }
  const mk = (geo, matr, list, colorOf) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, matr, list.length);
    const m4 = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    list.forEach((p, i) => { m4.compose(v.set(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.rot, 0)), one); im.setMatrixAt(i, m4); if (colorOf) im.setColorAt(i, c.set(colorOf(p))); });
    im.castShadow = false; im.receiveShadow = true;
    im.userData.items = list;
    g.add(im);
    return im;
  };
  // PET transparente (casca) + líquido colorido + rótulo + tampa serrilhada
  const petM = new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0.04, transparent: true, opacity: 0.32, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, ior: 1.57 });
  const liqM = new THREE.MeshStandardMaterial({ roughness: 0.15, transparent: true, opacity: 0.88 });
  const labM = new THREE.MeshStandardMaterial({ roughness: 0.45 });
  const capM = new THREE.MeshStandardMaterial({ roughness: 0.38 });
  const liqColor = (p) => (p.pid.startsWith('agua') ? 0xe4f2f9 : PRODUTOS[p.pid].cor); // água: líquido incolor
  const labColor = (p) => PRODUTOS[p.pid].rotulo ?? (PRODUTOS[p.pid].tampa === 0xffffff ? PRODUTOS[p.pid].cor : PRODUTOS[p.pid].tampa);
  const bIM = mk(liquidGeo, liqM, lists.bF, liqColor);
  mk(labelGeo, labM, lists.bF, labColor);
  mk(capGeo, capM, lists.bF, (p) => PRODUTOS[p.pid].tampa);
  const bShell = mk(bottleGeo, petM, lists.bF, null); if (bShell) bShell.renderOrder = 3;
  const bIMb = mk(bottleGeoLow, new THREE.MeshStandardMaterial({ roughness: 0.2 }), lists.bB, liqColor);
  // latas: metal (alumínio escovado) + impressão do corpo (cor do produto) + lacre
  const alu = new THREE.MeshStandardMaterial({ color: 0xd3d7db, metalness: 1, roughness: 0.28 });
  const printM = new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.3 });
  const cIM = mk(canPrintGeo, printM, lists.cF, (p) => PRODUTOS[p.pid].cor);
  mk(canMetalGeo, alu, lists.cF, null);
  mk(canTabGeo, alu, lists.cF, null);
  const cIMb = mk(canGeoLow, new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.32 }), lists.cB, (p) => PRODUTOS[p.pid].cor);
  // porta de vidro com moldura (dobradiça à esquerda)
  const pivot = group('porta_geladeira'); pivot.userData.noMerge = true;
  pivot.position.set(-w / 2 + 0.02, 0, dd / 2);
  const doorW = w - 0.04, doorH = h - 0.34;
  const dg = group('folha');
  const gl = box(doorW - 0.06, doorH - 0.06, 0.02, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, roughness: 0.03, envMapIntensity: 1.5, depthWrite: false }), { x: doorW / 2, y: doorH / 2 + 0.13, shadow: false });
  gl.renderOrder = 4; dg.add(gl);
  const pd = gg && lbPart('geladeira_porta');   // Blender: perfis, puxador com pés, dobradiças, vedação
  if (pd) dg.add(pd);
  else {
    for (const [x, y, ww, hh] of [[0.02, doorH / 2 + 0.13, 0.04, doorH], [doorW - 0.02, doorH / 2 + 0.13, 0.04, doorH], [doorW / 2, 0.15, doorW, 0.04], [doorW / 2, doorH + 0.11, doorW, 0.04]]) dg.add(box(ww, hh, 0.035, shell, { x, y }));
    dg.add(box(0.025, 0.9, 0.03, 'aluminio', { x: doorW - 0.06, y: 1.05, z: 0.04 }));
  }
  pivot.add(dg);
  g.add(pivot);
  ctx.collide(gl, { dynamic: true, walk: false });
  ctx.collider(g, w, h, dd, 0, h / 2, -0.03);
  const st = { open: false, a: 0 };
  ctx.onUpdate((dt) => {
    const goal = st.open ? -1.75 : 0;
    if (Math.abs(goal - st.a) > 1e-3) { st.a += (goal - st.a) * Math.min(1, dt * 5); pivot.rotation.y = st.a; ctx.collision.refreshElement(pivot.userData.elementId); }
  });
  ctx.interact(gl, { label: () => (st.open ? 'Fechar refrigerador' : 'Abrir refrigerador'), icon: '🧊', action: () => { st.open = !st.open; ctx.services.audio?.fridge(st.open); } });
  for (const im of [bIM, cIM, bIMb, cIMb]) if (im) ctx.interact(im, {
    label: (hit) => { const it = hit && im.userData.items[hit.instanceId]; return it ? `Pegar ${PRODUTOS[it.pid].nome} — ${brl(PRODUTOS[it.pid].preco)}` : 'Pegar produto'; },
    icon: '🥤',
    action: (hit) => {
      if (!st.open) { st.open = true; ctx.services.audio?.fridge(true); return; }
      const it = hit && im.userData.items[hit.instanceId]; if (!it) return;
      // retira a unidade (esconde a instância) e adiciona ao carrinho
      const m4 = new THREE.Matrix4().makeScale(0, 0, 0);
      for (const child of g.children) if (child.isInstancedMesh && child.userData.items === im.userData.items) { child.setMatrixAt(hit.instanceId, m4); child.instanceMatrix.needsUpdate = true; }
      ctx.services.shop?.add({ id: it.pid, nome: PRODUTOS[it.pid].nome, preco: PRODUTOS[it.pid].preco });
    },
  });
  return g;
}

// ================================================================ GÔNDOLA ====
// régua de preços: etiquetas brancas com preço e código de barras sobre perfil amarelo
const _strips = new Map();
function priceStripM(len) {
  const key = len.toFixed(2);
  if (_strips.has(key)) return _strips.get(key);
  const W = Math.max(256, Math.round(len * 400)), tex = signTexture('regua_' + key, W, 16 * 2, (c, w, h) => {
    c.fillStyle = '#f5d000'; c.fillRect(0, 0, w, h);
    rand(Math.round(len * 100));
    for (let x = 10; x < w - 60; x += 60) {
      c.fillStyle = '#ffffff'; c.fillRect(x, 3, 50, h - 6);
      c.fillStyle = '#c8102e'; c.font = `800 13px ${BOLD_FONT}`; c.textAlign = 'left';
      c.fillText((4 + Math.floor(rand() * 9)) + ',' + ['49', '90', '99', '79'][Math.floor(rand() * 4)], x + 3, h - 10);
      c.fillStyle = '#111'; for (let b = 0; b < 12; b++) c.fillRect(x + 30 + b * 1.6, 6, rand() < 0.5 ? 1 : 0.6, h - 14);
    }
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
  _strips.set(key, m); return m;
}
function pegboardTex(w, h) {
  const tex = signTexture('pegboard', 128, 128, (c, W, H) => {
    c.fillStyle = '#efefec'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#9a9b98'; for (let y = 8; y < H; y += 16) for (let x = 8; x < W; x += 16) { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
  });
  const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 0.4, h / 0.4); t.needsUpdate = true;
  return t;
}

export function gondola(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('gondola');
  const gd = w === 2.0 && h === 1.8 && dd === 0.45 && lbPart('gondola');   // Blender: laterais com cremalheira furada, rodapé, prateleiras com aba e mãos-francesas
  if (gd) g.add(gd);
  else g.add(boxB(w, h, 0.04, 'metal_branco', { z: -dd / 2 + 0.02 }));
  // fundo perfurado (pegboard) na face interna do painel traseiro
  g.add(decal(w - 0.08, h - 0.14, pegboardTex(w - 0.08, h - 0.14), { y: 0.12 + (h - 0.14) / 2, z: -dd / 2 + 0.041, rough: 0.4 }));
  if (!gd) for (const s of [-1, 1]) g.add(boxB(0.04, h, dd, 'metal_branco', { x: s * (w / 2 - 0.02) }));
  if (!gd) g.add(boxB(w, 0.12, dd, 'metal_branco', {}));
  const colors = [0xc8102e, 0xf6c400, 0x1e6ad8, 0x22a24a, 0xff7a00, 0x7a2fc9, 0x2a2a2a, 0xe0e0e0];
  const n = 5;
  // pacote de salgadinho: "travesseiro" com selagens planas em cima e embaixo
  const geo = (() => {
    const g2 = new THREE.BoxGeometry(0.13, 0.2, 0.05, 8, 12, 2);
    const p = g2.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / 0.065, y = p.getY(i) / 0.1;
      const ay = Math.abs(y);
      const f = ay > 0.86 ? 0.08 : Math.max(0.08, Math.pow(1 - Math.pow(ay / 0.86, 4), 0.6)) * (1 - 0.35 * x * x);
      p.setZ(i, p.getZ(i) * f);
      if (ay > 0.86) p.setX(i, p.getX(i) * 1.02);
    }
    g2.computeVertexNormals();
    return g2.translate(0, 0.1, 0);
  })();
  const per = Math.floor((w - 0.1) / 0.15);
  // impressão genérica da embalagem (multiplicada pela cor de cada instância):
  // selagens serrilhadas, faixa clara com "logo", janela com o produto e selo
  const bagTex = signTexture('snack_print', 128, 196, (c, W, Hh) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, Hh);
    c.fillStyle = '#9a9a9a'; for (let x = 0; x < W; x += 6) { c.fillRect(x, 0, 3, 14); c.fillRect(x, Hh - 14, 3, 14); }
    c.fillStyle = '#c9c9c9'; c.fillRect(0, 34, W, 36);
    c.fillStyle = '#ffffff'; c.font = `800 24px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('CROC', W / 2, 61);
    c.fillStyle = '#f2d9a0'; c.beginPath(); c.ellipse(W / 2, 120, 38, 30, 0, 0, 7); c.fill();
    c.fillStyle = '#d9a650'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(W / 2 - 22 + (i % 4) * 14, 110 + Math.floor(i / 4) * 18, 9, 6, i, 0, 7); c.fill(); }
    c.fillStyle = '#ffd84d'; c.beginPath(); c.arc(W - 22, Hh - 40, 14, 0, 7); c.fill();
  });
  // embalagens modeladas no Blender (blender/loja_c.py: corpo inflado, selagens serrilhadas,
  // vincos) com 6 artes diferentes de marcas inventadas — uma malha instanciada por arte
  const glbBag = assetPart('lojaC', 'pacote_snack', () => null);
  const bagGeo = glbBag ? glbBag.children[0].geometry : geo;
  const designs = glbBag ? SNACK_ARTES.map((a, i) => { const t = snackArt(a, i); t.flipY = false; t.needsUpdate = true; return t; }) : null;   // UV de GLB: origem no alto (flipY falso)
  const ims = designs
    ? designs.map((tex) => new THREE.InstancedMesh(bagGeo, new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.32, metalness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 }), per * n * 3))
    : [new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: bagTex, roughness: 0.3, metalness: 0.35 }), per * n * 3)];
  const cnt = ims.map(() => 0);
  const m4 = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion();
  for (let s = 0; s < n; s++) {
    const y = 0.12 + s * ((h - 0.2) / n);
    if (!gd) g.add(box(w - 0.08, 0.02, dd - 0.05, 'metal_branco', { y, z: 0.01 }));
    // régua de preços: no modelo do Blender vai colada na frente da aba
    g.add(box(w - 0.08, 0.035, gd ? 0.002 : 0.01, priceStripM(w - 0.08), { y: y + 0.01, z: gd ? dd / 2 - 0.0225 : dd / 2 - 0.02 }));
    for (let i = 0; i < per; i++) for (let r = 0; r < 3; r++) {
      // cada coluna de uma arte (como no mercado); pacotes de trás um pouco mais inclinados
      const k = designs ? Math.floor((i + s * 2) % ims.length) : 0;
      q.setFromEuler(new THREE.Euler(-0.08 - r * 0.04, (r - 1) * 0.04, 0));
      m4.compose(new THREE.Vector3(-w / 2 + 0.1 + i * 0.15, y + 0.012, dd / 2 - 0.08 - r * 0.1), q, new THREE.Vector3(1, s === 0 ? 1.3 : 1, 1));
      ims[k].setMatrixAt(cnt[k], m4);
      if (!designs) ims[k].setColorAt(cnt[k], c.set(colors[(i + s * 3) % colors.length]));
      cnt[k]++;
    }
  }
  ims.forEach((m, i) => { m.count = cnt[i]; m.castShadow = true; m.instanceMatrix.needsUpdate = true; g.add(m); });
  const im = ims[0];
  for (const m of ims.slice(1)) ctx.interact(m, { label: 'Gôndola de snacks — escolher', icon: '🍫', action: () => ctx.services.shop?.openMenu('snacks') });
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  ctx.interact(im, { label: 'Gôndola de snacks — escolher', icon: '🍫', action: () => ctx.services.shop?.openMenu('snacks') });
  return g;
}

// artes das embalagens de snack (marcas e produtos INVENTADOS, sem marca real)
const SNACK_ARTES = [
  { marca: 'ONDULÊ', prod: 'Batata ondulada', sabor: 'Churrasco', c1: '#c8102e', c2: '#ffd34d', item: 'batata' },
  { marca: 'CROC', prod: 'Amendoim', sabor: 'Japonês', c1: '#7a3b12', c2: '#ffb347', item: 'amendoim' },
  { marca: 'MILHÃO', prod: 'Salgadinho de milho', sabor: 'Queijo', c1: '#ff7a00', c2: '#fff1d6', item: 'milho' },
  { marca: 'POP+', prod: 'Pipoca doce', sabor: 'Caramelo', c1: '#e0387a', c2: '#ffe3f0', item: 'pipoca' },
  { marca: 'COOKITO', prod: 'Cookies', sabor: 'Chocolate', c1: '#16336b', c2: '#9ec5ff', item: 'cookie' },
  { marca: 'PALHITA', prod: 'Batata palha', sabor: 'Tradicional', c1: '#1d7a3a', c2: '#e8ffe0', item: 'palha' },
];
function snackArt(a, i) {
  return signTexture('snack_' + i, 256, 394, (c, W, Hh) => {
    const g = c.createLinearGradient(0, 0, W, Hh); g.addColorStop(0, a.c1); g.addColorStop(1, shade(a.c1, -0.25));
    c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    // selagens serrilhadas (prata) em cima e embaixo
    c.fillStyle = '#c9ccd0'; c.fillRect(0, 0, W, 26); c.fillRect(0, Hh - 26, W, 26);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 0; x < W; x += 8) { c.fillRect(x, 0, 3, 26); c.fillRect(x, Hh - 26, 3, 26); }
    // faixa diagonal e logotipo
    c.save(); c.translate(W / 2, 92); c.rotate(-0.12);
    c.fillStyle = a.c2; c.beginPath(); c.ellipse(0, 0, 118, 40, 0, 0, 7); c.fill();
    c.fillStyle = a.c1; c.font = `900 ${a.marca.length > 6 ? 38 : 46}px ${BOLD_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(a.marca, 0, 3);
    c.restore();
    c.fillStyle = '#fff'; c.font = `700 19px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText(a.prod, W / 2, 158);
    // ilustração do produto
    const cx = W / 2, cy = 250;
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.arc(cx, cy, 78, 0, 7); c.fill();
    const tone = { batata: '#f2c14e', amendoim: '#c98a4b', milho: '#ffb21e', pipoca: '#fff4dc', cookie: '#8a5a2b', palha: '#f6d36b' }[a.item];
    for (let k = 0; k < 9; k++) {
      const ang = k * 0.7, rr = 18 + (k % 3) * 20, x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr * 0.7;
      c.fillStyle = tone; c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2;
      c.beginPath();
      if (a.item === 'palha') c.rect(x - 22, y - 3, 44, 6);
      else if (a.item === 'cookie') { c.arc(x, y, 18, 0, 7); }
      else c.ellipse(x, y, 22, 15, ang, 0, 7);
      c.fill(); c.stroke();
      if (a.item === 'cookie') { c.fillStyle = '#3b2210'; for (let d = 0; d < 4; d++) c.fillRect(x - 8 + d * 5, y - 6 + (d % 2) * 8, 4, 4); }
    }
    // selo de sabor e peso
    c.fillStyle = '#ffd400'; c.beginPath(); c.arc(W - 46, 210, 32, 0, 7); c.fill();
    c.fillStyle = '#111'; c.font = `800 13px ${BOLD_FONT}`; c.fillText('SABOR', W - 46, 204); c.font = `800 11px ${BOLD_FONT}`; c.fillText(a.sabor.toUpperCase().slice(0, 11), W - 46, 220);
    c.fillStyle = '#fff'; c.font = `700 16px ${BOLD_FONT}`; c.textAlign = 'left'; c.fillText('PESO LÍQ. 45 g', 18, Hh - 40);
  });
}
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); const ch = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + f)))); return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`; }

// ============================================================= MESA LOJA =====
export function mesa_loja(d, ctx) {
  const { w, d: dd } = d.dims;
  const g = group('mesa_loja');
  const h = 0.75;
  const mg = w === 0.7 && dd === 0.7 && lbPart('mesa_loja');   // Blender: tampo, aranha, flange, coluna torneada, base em cruz com sapatas
  // tampo de carvalho 30 mm com bordas boleadas
  if (!mg) g.add(rbox(w, 0.03, dd, 0.009, Msized('madeira_carvalho', w, dd, 1.2), { y: h - 0.015 }));
  // aranha de fixação sob o tampo (4 braços) e flange
  const steel = M('metal_preto');
  if (mg) g.add(mg);
  else {
  for (const a of [Math.PI / 4, -Math.PI / 4]) { const arm = box(0.52, 0.018, 0.035, steel, { y: h - 0.04 }); arm.rotation.y = a; g.add(arm); }
  g.add(cyl(0.07, 0.07, 0.012, steel, { y: h - 0.052, seg: 24 }));
  // coluna torneada (tubo Ø76 com colarinhos)
  g.add(lathe([[0, 0.06], [0.05, 0.06], [0.05, 0.075], [0.038, 0.085], [0.038, h - 0.09], [0.046, h - 0.08], [0.046, h - 0.058], [0, h - 0.058]], steel, { seg: 28 }));
  // base em cruz com braços afunilados e sapatas niveladoras
  const arm = new THREE.Shape(); arm.moveTo(0, -0.045); arm.lineTo(0.3, -0.018); arm.quadraticCurveTo(0.318, 0, 0.3, 0.018); arm.lineTo(0, 0.045); arm.closePath();
  const armGeo = new THREE.ExtrudeGeometry(arm, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }).rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(armGeo, steel); m.position.y = 0.022; m.rotation.y = i * Math.PI / 2 + Math.PI / 4; m.castShadow = true; g.add(m);
    const fx = Math.cos(i * Math.PI / 2 + Math.PI / 4) * 0.3, fz = -Math.sin(i * Math.PI / 2 + Math.PI / 4) * 0.3;
    g.add(cyl(0.018, 0.02, 0.016, 'plastico_preto', { x: fx, y: 0.008, z: fz, seg: 12 }));
  }
  g.add(cyl(0.07, 0.07, 0.05, steel, { y: 0.05, seg: 24 }));
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // 4 cadeiras, uma de cada lado
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ch = cafeChair(ctx);
    // cadeira encostada (assento avança ≈9 cm sob o tampo): entre as fileiras de
    // mesas (1,55 m entre centros) os encostos ficam com ≈9 cm de folga, sem se tocar
    ch.position.set(Math.sin(a) * (w / 2 + 0.12), 0, Math.cos(a) * (dd / 2 + 0.12));
    ch.rotation.y = a + Math.PI;
    g.add(ch);
  }
  // porta-guardanapo e açucareiro em cada mesa
  const nh = napkinHolder(); nh.position.set(-0.08, h, 0); g.add(nh);
  const sc = sugarCaddy(); sc.position.set(0.1, h, 0); sc.rotation.y = Math.PI / 2; g.add(sc);
  return g;
}

// ================================================= ACABAMENTOS DA LOJA =======
export function loja_decor(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const P = 0.15;
  const g = group('loja_decor');
  // faixa amarela/vermelha no alto das paredes internas (identidade sem exagero)
  const yb = P + 2.55;
  g.add(box(x1 - x0 - 0.2, 0.12, 0.01, 'acm_amarelo', { x: (x0 + x1) / 2, y: yb, z: z0 + 0.085 }));
  g.add(box(x1 - x0 - 0.2, 0.04, 0.01, 'acm_vermelho', { x: (x0 + x1) / 2, y: yb - 0.08, z: z0 + 0.085 }));
  // grafismo de parede (oeste) — "café · conveniência"
  const art = signTexture('arte_loja', 512, 256, (c, W, Hh) => {
    c.fillStyle = '#f4efe6'; c.fillRect(0, 0, W, Hh);
    c.fillStyle = '#2b2b2b'; c.font = `300 54px ${SIGN_FONT}`; c.fillText('café', 40, 110);
    c.fillStyle = G.SHELL_RED; c.font = `800 44px ${BOLD_FONT}`; c.fillText('& conveniência', 40, 170);
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 3; c.beginPath(); c.arc(420, 90, 40, 0, Math.PI); c.stroke(); c.beginPath(); c.moveTo(400, 40); c.bezierCurveTo(390, 20, 415, 15, 405, -5); c.stroke();
  });
  g.add(decal(2.0, 1.0, art, { x: x0 + 0.085, y: P + 1.8, z: -13.6, ry: Math.PI / 2 }));
  // testeira de ripas de madeira com a placa "Shell Select" sobre as geladeiras (blender/loja_c.py)
  const ps = assetPart('lojaC', 'painel_select', (n) => (n === 'madeira_ripas' ? Msized('madeira_carvalho', 1, 1, 1.0, Math.PI / 2) : null));
  if (ps) {
    const face = assetPart('lojaC', 'painel_select_face', () => {
      const t = signTexture('placa_shell_select', 1024, 256, (c, W, Hh) => {
        c.fillStyle = '#151515'; c.fillRect(0, 0, W, Hh);
        G.drawPectenSign ? G.drawPectenSign(c, 150, Hh / 2, 170) : drawPecten(c, 150, Hh / 2, 170);
        c.fillStyle = '#ffffff'; c.font = `800 118px ${BOLD_FONT}`; c.textBaseline = 'middle'; c.fillText('Shell Select', 290, Hh / 2 + 6);
      });
      t.flipY = false; t.needsUpdate = true;   // UV de GLB
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 });
      m.userData.nightGlow = 0.9;
      return m;
    });
    const hp = group('testeira_select'); hp.add(ps); if (face) hp.add(face);
    hp.position.set(-12.6, P + 2.12, z0 + 0.09);
    g.add(hp);
  }
  // pendentes sobre as mesas
  for (const [x, z] of [[-14.2, -15.5], [-11.8, -15.5], [-14.2, -13.95], [-11.8, -13.95]]) {
    const pe = lbPart('pendente');   // Blender: cabo, canopla, cúpula com interior claro, soquete
    if (pe) { pe.position.set(x, 0, z); g.add(pe); }
    else {
      g.add(cyl(0.004, 0.004, 0.8, 'metal_preto', { x, y: P + 2.5, z, seg: 6 }));
      g.add(cyl(0.06, 0.17, 0.2, 'metal_preto', { x, y: P + 2.03, z, seg: 24, open: true }));
    }
    g.add(sphere(0.05, emissiveFor('loja_pendente', 0xffd9a8, 3), { x, y: P + 1.97, z, seg: 10 }));
  }
  // relógio de parede: aro do Blender (loja_b, com cavidade escura), mostrador com números 2 mm à frente
  // do fundo da cavidade (antes ficava no mesmo plano e piscava preto), ponteiros 3D e vidro
  const clk = dynamicTexture(256, 256);
  {
    const c = clk.ctx; c.fillStyle = '#fbfbf8'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill();
    c.fillStyle = '#151515';
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, r0 = i % 5 ? 112 : 104; c.save(); c.translate(128, 128); c.rotate(a); c.fillRect(-(i % 5 ? 1 : 2.5), -118, i % 5 ? 2 : 5, 118 - r0); c.restore(); }
    c.font = `700 26px ${SIGN_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let h = 1; h <= 12; h++) { const a = (h / 12) * Math.PI * 2; c.fillText(String(h), 128 + Math.sin(a) * 84, 128 - Math.cos(a) * 84); }
    c.font = `600 11px ${SIGN_FONT}`; c.fillStyle = '#c8102e'; c.fillText('Shell Select', 128, 170);
    clk.texture.needsUpdate = true;
  }
  const relogio = group('relogio_parede');
  relogio.position.set(x0 + 0.09, P + 2.25, -16.6); relogio.rotation.y = Math.PI / 2;
  const rk = lbPart('relogio'); if (rk) relogio.add(rk);
  relogio.add(plane(0.34, 0.34, new THREE.MeshStandardMaterial({ map: clk.texture, roughness: 0.35, transparent: true, alphaTest: 0.5 }), { z: 0.002 }));
  const ponteiro = (comp, larg, esp, cor, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(larg, comp, esp).translate(0, comp / 2 - 0.018, 0), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.4, metalness: 0.3 }));
    m.position.z = z; m.userData.noMerge = true; relogio.add(m); return m;
  };
  const pH = ponteiro(0.1, 0.009, 0.0015, 0x151515, 0.0045), pM = ponteiro(0.145, 0.006, 0.0015, 0x151515, 0.0062), pS = ponteiro(0.15, 0.002, 0.001, 0xc8102e, 0.0078);
  relogio.add(cyl(0.007, 0.007, 0.006, 'metal_preto', { z: 0.006, seg: 16 }).rotateX(Math.PI / 2));
  const vidroRel = new THREE.Mesh(new THREE.CircleGeometry(0.17, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.12, depthWrite: false }));
  vidroRel.position.z = 0.0095; relogio.add(vidroRel);
  g.add(relogio);
  ctx.onUpdate(() => {
    const t = ctx.services.time?.clock?.() || new Date();
    const sec = t.getSeconds(), min = t.getMinutes() + sec / 60, hr = (t.getHours() % 12) + min / 60;
    pH.rotation.z = -hr / 12 * Math.PI * 2; pM.rotation.z = -min / 60 * Math.PI * 2; pS.rotation.z = -sec / 60 * Math.PI * 2;
    for (const p of [pH, pM, pS]) { p.matrixAutoUpdate = true; p.matrixWorldAutoUpdate = true; }   // o loja_decor é congelado; só os ponteiros andam
  });
  // lixeiras de coleta seletiva
  const bins = group('lixeiras');
  const lx = lbPart('lixeiras');   // Blender: corpo com boca basculante vazada, aba e tampa
  if (lx) bins.add(lx);
  else [0x1e6ad8, 0xc8102e, 0x22a24a, 0xf6c400].forEach((c, i) => { bins.add(rbox(0.3, 0.62, 0.3, 0.03, new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 }), { x: i * 0.32, y: 0.31 })); bins.add(box(0.2, 0.02, 0.06, 'plastico_preto', { x: i * 0.32, y: 0.55, z: 0.15 })); });
  bins.position.set(x0 + 0.4, P, -14.2); bins.rotation.y = Math.PI / 2; g.add(bins);
  ctx.collider(g, 0.32, 0.65, 1.3, x0 + 0.4, P + 0.32, -14.7);
  // tapete na entrada
  g.add(plane(1.8, 1.0, new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 1 }), { x: -11.15, y: P + 0.004, z: -12.75, rx: -Math.PI / 2 }));
  // planta decorativa (canto)
  const pot = vaso_planta({ dims: { h: 0.5 }, material: 'ceramica_vaso' }, { ...ctx, collider: () => {} });
  pot.position.set(-8.0, P, -13.2); g.add(pot);
  return g;
}
