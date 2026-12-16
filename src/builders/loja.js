// =============================================================================
// loja.js — interior da loja de conveniência (Shell Select / "pralevar")
// Café, vitrine de salgados, PDV, refrigeradores com portas de vidro e produtos
// individuais, gôndola, 4 mesas centrais com cadeiras e bancada junto ao vidro
// com banquetas altas (a bancada NÃO é uma 5ª mesa).
// Convenção: frente do móvel = +Z local.
// =============================================================================
import * as THREE from 'three';
import { box, boxB, rbox, cyl, plane, decal, group, tube, sphere, lathe } from './helpers.js';
import { M, Msized, emissiveFor } from '../core/Materials.js';
import { signTexture, dynamicTexture, BOLD_FONT, SIGN_FONT } from '../core/Textures.js';
import * as G from './graphics.js';
import { PRODUTOS, GELADEIRAS, CAFE, SALGADOS, SNACKS } from '../config/shop.config.js';
import { cardMachine, monitor } from './furniture.js';

const brl = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');

// ------------------------------------------------------------- utilitários --
function stool(ctx, h = 0.76) {
  const g = group('banqueta');
  g.add(cyl(0.2, 0.22, 0.02, 'metal_preto', { y: 0.01, seg: 24 }));
  g.add(cyl(0.025, 0.025, h - 0.06, 'cromado', { y: h / 2, seg: 12 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 24), M('cromado'));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
  const seat = cyl(0.19, 0.17, 0.07, 'couro_preto', { y: h, seg: 24 });
  g.add(seat);
  ctx.collider(g, 0.4, h, 0.4, 0, h / 2, 0);
  ctx.interact(seat, { label: 'Sentar na banqueta', icon: '🪑', action: () => ctx.services.player?.sit(seat, h + 0.04, 0) });
  return g;
}
function cafeChair(ctx) {
  const g = group('cadeira_loja');
  const wood = M('madeira_carvalho');
  const seat = rbox(0.44, 0.04, 0.44, 0.015, wood, { y: 0.46 });
  g.add(seat);
  for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) g.add(cyl(0.015, 0.012, 0.46, 'metal_preto', { x, y: 0.23, z, seg: 8 }));
  for (const x of [-0.19, 0.19]) g.add(cyl(0.012, 0.012, 0.42, 'metal_preto', { x, y: 0.68, z: -0.2, seg: 8 }));
  for (let i = 0; i < 3; i++) g.add(box(0.42, 0.06, 0.018, wood, { y: 0.62 + i * 0.1, z: -0.21 }));
  ctx.collider(g, 0.45, 0.9, 0.45, 0, 0.45, 0);
  ctx.interact(seat, { label: 'Sentar à mesa', icon: '🪑', action: () => ctx.services.player?.sit(seat, 0.5, 0) });
  return g;
}
function cup(color = 0xffffff, lidColor = 0x3a2416) {
  const g = group('copo');
  g.add(lathe([[0, 0], [0.03, 0], [0.042, 0.11], [0.044, 0.112], [0, 0.112]], new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), { seg: 18 }));
  g.add(cyl(0.045, 0.045, 0.01, new THREE.MeshStandardMaterial({ color: lidColor, roughness: 0.5 }), { y: 0.116, seg: 18 }));
  g.add(cyl(0.044, 0.04, 0.04, new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.9 }), { y: 0.05, seg: 18 }));
  return g;
}
function napkinHolder() {
  const g = group('porta_guardanapo');
  g.add(box(0.12, 0.02, 0.08, 'inox', { y: 0.01 }));
  for (const s of [-1, 1]) g.add(box(0.12, 0.1, 0.004, 'inox', { y: 0.06, z: s * 0.03 }));
  g.add(box(0.11, 0.09, 0.05, 'plastico_branco', { y: 0.055 }));
  return g;
}
function sugarCaddy() {
  const g = group('acucareiro');
  g.add(box(0.14, 0.06, 0.08, 'madeira_carvalho', { y: 0.03 }));
  for (let i = 0; i < 6; i++) g.add(box(0.012, 0.05, 0.035, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf2f2f2 : 0xd8a35c }), { x: -0.05 + i * 0.02, y: 0.075 }));
  return g;
}

// ============================================================ BALCÃO CAFÉ ====
export function balcao_cafe(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('balcao_cafe');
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
  for (let i = 0; i < 3; i++) {
    const th = group('garrafa_termica');
    th.add(cyl(0.065, 0.07, 0.3, new THREE.MeshStandardMaterial({ color: [0x1a1a1a, 0xb0b4b8, 0xc8102e][i], metalness: 0.6, roughness: 0.3 }), { y: 0.15 }));
    th.add(cyl(0.04, 0.06, 0.06, 'plastico_preto', { y: 0.33 }));
    th.add(box(0.03, 0.04, 0.05, 'plastico_preto', { y: 0.3, z: 0.08 }));
    th.position.set(w / 2 - 0.35 - i * 0.18, h, 0.05); g.add(th);
  }
  const grinder = group('moedor');
  grinder.add(boxB(0.18, 0.32, 0.22, 'metal_preto', {}));
  grinder.add(cyl(0.08, 0.05, 0.18, new THREE.MeshPhysicalMaterial({ color: 0x5a3a20, transparent: true, opacity: 0.7, roughness: 0.1 }), { y: 0.41 }));
  grinder.position.set(-0.15, h, -0.05); g.add(grinder);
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
  const body = rbox(0.78, 0.46, 0.55, 0.04, 'inox', { y: 0.33 });
  g.add(body);
  g.add(box(0.8, 0.1, 0.56, 'metal_preto', { y: 0.05 }));
  g.add(box(0.76, 0.03, 0.4, 'inox', { y: 0.57, z: -0.04 }));
  // aquecedor de xícaras com xícaras no topo
  for (let i = 0; i < 8; i++) { const c = lathe([[0, 0], [0.025, 0], [0.035, 0.06], [0, 0.06]], 'louca_branca', { seg: 12 }); c.position.set(-0.3 + (i % 4) * 0.2, 0.585, -0.12 + Math.floor(i / 4) * 0.12); c.rotation.x = Math.PI; c.position.y += 0.06; g.add(c); }
  // painel frontal vermelho com display
  g.add(box(0.7, 0.14, 0.01, 'acm_vermelho', { y: 0.48, z: 0.276 }));
  const disp = dynamicTexture(128, 32);
  const drawDisp = (txt) => { const c = disp.ctx; c.fillStyle = '#04121e'; c.fillRect(0, 0, 128, 32); c.fillStyle = '#7fe0ff'; c.font = '700 14px monospace'; c.fillText(txt, 6, 21); disp.texture.needsUpdate = true; };
  drawDisp('PRONTO  93°C');
  g.add(plane(0.18, 0.045, new THREE.MeshStandardMaterial({ map: disp.texture, emissive: 0xffffff, emissiveMap: disp.texture, emissiveIntensity: 0.9 }), { y: 0.48, z: 0.283 }));
  // 2 grupos com porta-filtros
  const heads = [];
  for (const s of [-1, 1]) {
    const hx = s * 0.2;
    g.add(cyl(0.05, 0.05, 0.06, 'cromado', { x: hx, y: 0.32, z: 0.3 }));
    const pf = group('porta_filtro');
    pf.add(cyl(0.045, 0.04, 0.04, 'cromado', {}));
    const handle = cyl(0.014, 0.018, 0.16, 'plastico_preto', { z: 0.1 }); handle.rotation.x = Math.PI / 2; pf.add(handle);
    pf.position.set(hx, 0.27, 0.3); g.add(pf);
    for (const b of [-1, 1]) g.add(box(0.03, 0.03, 0.03, emissiveFor('botoes_cafe', 0xffd28a, 1.2), { x: hx + b * 0.05, y: 0.42, z: 0.285 }));
    heads.push(hx);
  }
  // vaporizadores
  for (const s of [-1, 1]) g.add(tube([[s * 0.36, 0.4, 0.26], [s * 0.38, 0.3, 0.32], [s * 0.38, 0.16, 0.34]], 0.008, 'cromado', { seg: 10, radial: 6 }));
  // bandeja com grelha
  g.add(box(0.72, 0.02, 0.18, 'inox', { y: 0.11, z: 0.2 }));
  ctx.collider(g, 0.8, 0.6, 0.56, 0, 0.3, 0);
  // animação de preparo
  const cupG = cup(0xffffff, 0x3a2416); cupG.visible = false; g.add(cupG);
  const steam = [];
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false });
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), steamMat); s.visible = false; g.add(s); steam.push(s); }
  const stream = cyl(0.004, 0.004, 0.12, new THREE.MeshStandardMaterial({ color: 0x3a1d0c, roughness: 0.2 }), { y: 0.2 }); stream.visible = false; g.add(stream);
  const state = { t: 0, dur: 0, busy: false, onDone: null, head: 0 };
  ctx.onUpdate((dt) => {
    if (!state.busy) return;
    state.t += dt;
    const k = Math.min(1, state.t / state.dur);
    drawDisp(k < 1 ? `EXTRAINDO ${Math.round(k * 100)}%` : 'PRONTO  93°C');
    stream.visible = k > 0.1 && k < 0.95;
    steam.forEach((s, i) => { s.visible = true; const ph = (state.t * 0.6 + i / 8) % 1; s.position.set(state.head + Math.sin(i * 7 + state.t) * 0.02, 0.24 + ph * 0.35, 0.3); s.scale.setScalar(0.6 + ph * 2); });
    steamMat.opacity = 0.25 * (1 - Math.abs(k - 0.5));
    if (k >= 1) { state.busy = false; stream.visible = false; steam.forEach((s) => (s.visible = false)); const cb = state.onDone; state.onDone = null; cb && cb(); setTimeout(() => (cupG.visible = false), 6000); }
  });
  ctx.api[d.id] = {
    brew(seconds, onDone) {
      if (state.busy) return false;
      state.head = heads[Math.random() < 0.5 ? 0 : 1];
      cupG.position.set(state.head, 0.12, 0.3); cupG.visible = true;
      stream.position.set(state.head, 0.2, 0.3);
      state.t = 0; state.dur = seconds; state.busy = true; state.onDone = onDone;
      ctx.services.audio?.coffee(seconds);
      return true;
    },
    get busy() { return state.busy; },
  };
  ctx.interact(body, { label: 'Máquina de café — pedir', icon: '☕', action: () => ctx.services.shop?.openCoffee(d.id) });
  return g;
}

// ======================================== BALCÃO DE ATENDIMENTO / SALGADOS ===
export function balcao_atendimento(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('balcao_atendimento');
  // corpo em madeira com faixa vermelha (frente para o cliente)
  g.add(boxB(w, h - 0.04, dd - 0.05, 'mdf_preto', { z: -0.02 }));
  const fr = Msized('madeira_balcao', w, h, 1.2, Math.PI / 2);
  for (let i = 0; i < Math.floor(w / 0.1); i++) g.add(box(0.08, h - 0.2, 0.02, fr, { x: -w / 2 + 0.05 + i * 0.1, y: (h - 0.2) / 2 + 0.1, z: dd / 2 - 0.01 }));
  g.add(box(w, 0.06, 0.03, 'acm_vermelho', { y: h - 0.1, z: dd / 2 }));
  g.add(box(w, 0.08, 0.02, 'metal_preto', { y: 0.04, z: dd / 2 - 0.04 }));
  g.add(box(w + 0.04, 0.04, dd + 0.04, 'granito_preto', { y: h - 0.02 }));
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // estufa/vitrine de salgados (vidro curvo) — ocupa 1,4 m
  const vw = 1.4;
  const vit = group('estufa');
  vit.add(box(vw, 0.04, dd - 0.06, 'inox', { y: 0.02 }));
  vit.add(box(vw, 0.02, dd - 0.06, 'inox', { y: 0.42 }));
  vit.add(box(vw - 0.04, 0.012, dd - 0.1, 'inox', { y: 0.2 }));
  for (const s of [-1, 1]) vit.add(box(0.02, 0.42, dd - 0.06, 'vidro', { x: s * vw / 2, y: 0.21 }));
  const cg = new THREE.CylinderGeometry(0.4, 0.4, vw, 24, 1, true, 0, Math.PI / 2);
  const glass = new THREE.Mesh(cg, M('vidro')); glass.rotation.z = Math.PI / 2; glass.position.set(0, 0.02, -0.12); glass.scale.set(1, 1, 1); glass.renderOrder = 3;
  vit.add(glass);
  vit.add(box(vw, 0.02, 0.02, emissiveFor('estufa', 0xffd9a0, 2.5), { y: 0.405, z: -0.05 }));
  const heat = new THREE.PointLight(0xffb070, 0.6, 1.2, 2); heat.position.set(0, 0.35, 0); vit.add(heat);
  ctx.addRoomLight(vit, heat);
  // salgados: pão de queijo (esferas achatadas), coxinhas (gotas), esfihas, croissants
  const pqGeo = new THREE.SphereGeometry(0.03, 10, 8);
  const pq = new THREE.InstancedMesh(pqGeo, new THREE.MeshStandardMaterial({ color: 0xe8b765, roughness: 0.75 }), 30);
  const m4 = new THREE.Matrix4();
  let k = 0;
  for (let i = 0; i < 30; i++) { m4.compose(new THREE.Vector3(-vw / 2 + 0.1 + (i % 6) * 0.055, 0.065 + Math.floor(i / 6 / 3) * 0.03, -0.15 + Math.floor(i / 6) % 3 * 0.06), new THREE.Quaternion(), new THREE.Vector3(1, 0.75, 1)); pq.setMatrixAt(k++, m4); }
  pq.castShadow = true; vit.add(pq);
  const cxGeo = new THREE.ConeGeometry(0.035, 0.09, 12); cxGeo.translate(0, 0.045, 0);
  const cx = new THREE.InstancedMesh(cxGeo, new THREE.MeshStandardMaterial({ color: 0xc07a2c, roughness: 0.8 }), 12);
  for (let i = 0; i < 12; i++) { m4.compose(new THREE.Vector3(0.05 + (i % 4) * 0.08, 0.04, -0.15 + Math.floor(i / 4) * 0.08), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); cx.setMatrixAt(i, m4); }
  vit.add(cx);
  const esGeo = new THREE.CylinderGeometry(0.045, 0.05, 0.02, 3);
  const es = new THREE.InstancedMesh(esGeo, new THREE.MeshStandardMaterial({ color: 0xd99a4e, roughness: 0.8 }), 8);
  for (let i = 0; i < 8; i++) { m4.compose(new THREE.Vector3(-vw / 2 + 0.12 + (i % 4) * 0.11, 0.222, -0.12 + Math.floor(i / 4) * 0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i, 0)), new THREE.Vector3(1, 1, 1)); es.setMatrixAt(i, m4); }
  vit.add(es);
  const crGeo = new THREE.TorusGeometry(0.035, 0.022, 8, 12, Math.PI);
  const cr = new THREE.InstancedMesh(crGeo, new THREE.MeshStandardMaterial({ color: 0xc98a3a, roughness: 0.6 }), 6);
  for (let i = 0; i < 6; i++) { m4.compose(new THREE.Vector3(0.12 + (i % 3) * 0.12, 0.23, -0.12 + Math.floor(i / 3) * 0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1)); cr.setMatrixAt(i, m4); }
  vit.add(cr);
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
  g.add(cyl(0.035, 0.035, 0.12, 'vidro', { x: w / 2 - 0.15, y: h + 0.06, z: -0.1 }));
  for (let i = 0; i < 8; i++) g.add(cyl(0.003, 0.003, 0.2, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0x111111 }), { x: w / 2 - 0.15 + Math.sin(i) * 0.02, y: h + 0.12, z: -0.1 + Math.cos(i) * 0.02 }));
  ctx.interact(glass, { label: 'Vitrine de salgados — escolher', icon: '🥐', action: () => ctx.services.shop?.openMenu('salgados') });
  return g;
}

// ==================================================================== PDV ====
export function caixa_loja(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('caixa_loja');
  g.add(boxB(w, h - 0.04, dd - 0.05, 'mdf_preto', { z: -0.02 }));
  const fr = Msized('madeira_balcao', w, h, 1.2, Math.PI / 2);
  for (let i = 0; i < Math.floor(w / 0.1); i++) g.add(box(0.08, h - 0.2, 0.02, fr, { x: -w / 2 + 0.05 + i * 0.1, y: (h - 0.2) / 2 + 0.1, z: dd / 2 - 0.01 }));
  g.add(box(w, 0.06, 0.03, 'acm_vermelho', { y: h - 0.1, z: dd / 2 }));
  g.add(box(w + 0.04, 0.04, dd + 0.04, 'granito_preto', { y: h - 0.02 }));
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
  cdm.add(cyl(0.015, 0.015, 0.2, 'metal_preto', { y: 0.1 }));
  cdm.add(box(0.2, 0.08, 0.03, 'plastico_preto', { y: 0.23 }));
  const cdScreen = plane(0.18, 0.065, new THREE.MeshStandardMaterial({ map: cd.texture, emissive: 0xffffff, emissiveMap: cd.texture, emissiveIntensity: 0.8 }), { y: 0.23, z: 0.016 });
  cdm.add(cdScreen);
  cdm.position.set(-0.25, h, 0.05); g.add(cdm);
  const cm = cardMachine(0x2b2b2b); cm.position.set(0.25, h, 0.18); cm.rotation.y = 0.3; g.add(cm);
  const cm2 = cardMachine(0xd2691e); cm2.position.set(0.35, h, 0.12); cm2.rotation.y = -0.2; g.add(cm2);
  // expositor de balas/chicletes (frente)
  const bal = group('expositor_balas');
  for (let r = 0; r < 3; r++) {
    bal.add(box(w - 0.1, 0.01, 0.14, 'metal_preto', { y: 0.25 + r * 0.22 }));
    for (let i = 0; i < 6; i++) bal.add(boxB(0.11, 0.14, 0.1, new THREE.MeshStandardMaterial({ color: [0xc8102e, 0x1e6ad8, 0x22a24a, 0xf6c400, 0x8b2fc9, 0xff7a00][(i + r) % 6], roughness: 0.45 }), { x: -w / 2 + 0.12 + i * 0.13, y: 0.26 + r * 0.22 }));
  }
  bal.position.set(0, 0, dd / 2 + 0.08); g.add(bal);
  ctx.collider(g, w, 0.9, 0.16, 0, 0.45, dd / 2 + 0.08);
  // sacolas e bobina
  g.add(boxB(0.25, 0.04, 0.2, 'plastico_branco', { x: -0.3, y: h, z: -0.18 }));
  ctx.api[d.id] = { show(txt, valor) { drawCD(txt, brl(valor)); } };
  ctx.interact(cdScreen, { label: 'Caixa — finalizar compra', icon: '🧾', action: () => ctx.services.shop?.checkout(d.id) });
  ctx.interact(bal.children[1], { label: 'Pegar balas/snacks', icon: '🍬', action: () => ctx.services.shop?.openMenu('snacks') });
  return g;
}

// ============================================================== CARDÁPIO =====
export function cardapio(d, ctx) {
  const { w, h } = d.dims;
  const g = group('cardapio');
  const draw = () => signTexture('cardapio_' + CAFE.map((c) => c.preco).join('_'), 1024, 280, (c, W, Hh) => {
    c.fillStyle = '#141414'; c.fillRect(0, 0, W, Hh);
    c.fillStyle = G.SHELL_YELLOW; c.fillRect(0, 0, W, 8);
    c.fillStyle = '#fff'; c.font = `800 34px ${BOLD_FONT}`; c.fillText('CAFÉS', 30, 56); c.fillText('SALGADOS', W / 2 + 20, 56);
    c.font = `500 24px ${SIGN_FONT}`;
    CAFE.forEach((p, i) => { c.fillStyle = '#eee'; c.fillText(p.nome, 30, 100 + i * 42); c.fillStyle = G.SHELL_YELLOW; c.textAlign = 'right'; c.fillText(brl(p.preco), W / 2 - 30, 100 + i * 42); c.textAlign = 'left'; });
    SALGADOS.slice(0, 4).forEach((p, i) => { c.fillStyle = '#eee'; c.fillText(p.nome.slice(0, 24), W / 2 + 20, 100 + i * 42); c.fillStyle = G.SHELL_YELLOW; c.textAlign = 'right'; c.fillText(brl(p.preco), W - 30, 100 + i * 42); c.textAlign = 'left'; });
    c.strokeStyle = '#444'; c.beginPath(); c.moveTo(W / 2, 30); c.lineTo(W / 2, Hh - 20); c.stroke();
  });
  g.add(box(w + 0.06, h + 0.06, 0.04, 'metal_preto', { y: h / 2 }));
  const t = draw();
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.3 });
  g.add(plane(w, h, m, { y: h / 2, z: 0.021 }));
  ctx.interact(g.children[1], { label: 'Cardápio', icon: '📋', action: () => ctx.services.shop?.openCoffee('CAFE_MAQUINA_001') });
  return g;
}

// ===================================================== REFRIGERADOR ==========
const bottleGeo = (() => { const g = new THREE.LatheGeometry([[0, 0], [0.032, 0], [0.034, 0.005], [0.034, 0.15], [0.03, 0.17], [0.013, 0.205], [0.013, 0.215], [0, 0.215]].map(([a, b]) => new THREE.Vector2(a, b)), 14); return g; })();
const capGeo = new THREE.CylinderGeometry(0.0145, 0.0145, 0.016, 10).translate(0, 0.222, 0);
const labelGeo = new THREE.CylinderGeometry(0.0345, 0.0345, 0.07, 14, 1, true).translate(0, 0.08, 0);
const canGeo = new THREE.CylinderGeometry(0.033, 0.033, 0.155, 16).translate(0, 0.0775, 0);
const canTopGeo = new THREE.CylinderGeometry(0.029, 0.033, 0.01, 16).translate(0, 0.16, 0);

export function geladeira(d, ctx) {
  const { w, h, d: dd, bebida } = d.dims;
  const g = group('geladeira');
  const shell = M('metal_preto');
  // gabinete
  g.add(box(w, h, 0.04, shell, { y: h / 2, z: -dd / 2 + 0.02 }));
  for (const s of [-1, 1]) g.add(box(0.04, h, dd, shell, { x: s * (w / 2 - 0.02), y: h / 2 }));
  g.add(box(w, 0.12, dd, shell, { y: 0.06 }));
  // cabeçote luminoso (genérico, sem marca de terceiros)
  const head = signTexture('cab_gel_' + bebida, 256, 64, (c, W, Hh) => { c.fillStyle = '#111'; c.fillRect(0, 0, W, Hh); c.fillStyle = G.SHELL_RED; c.fillRect(0, Hh - 8, W, 8); c.fillStyle = '#fff'; c.font = `800 26px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText({ agua: 'ÁGUAS', refri: 'REFRIGERANTES', suco: 'SUCOS & CHÁS', energetico: 'ENERGÉTICOS', mix: 'BEBIDAS' }[bebida] || 'BEBIDAS', W / 2, 38); });
  const hm = new THREE.MeshStandardMaterial({ map: head, emissive: 0xffffff, emissiveMap: head, emissiveIntensity: 0.7 });
  g.add(box(w, 0.2, dd, shell, { y: h - 0.1 }));
  g.add(plane(w - 0.02, 0.18, hm, { y: h - 0.1, z: dd / 2 + 0.002 }));
  // interior iluminado (fundo branco + fita LED vertical)
  g.add(box(w - 0.08, h - 0.34, 0.01, new THREE.MeshStandardMaterial({ color: 0xf0f3f5, emissive: 0xdbe9ff, emissiveIntensity: 0.25 }), { y: (h - 0.34) / 2 + 0.12, z: -dd / 2 + 0.045 }));
  const led = emissiveFor('geladeira_led', 0xe6f1ff, 3);
  for (const s of [-1, 1]) g.add(box(0.015, h - 0.36, 0.015, led, { x: s * (w / 2 - 0.06), y: (h - 0.36) / 2 + 0.13, z: dd / 2 - 0.06 }));
  const lt = new THREE.PointLight(0xe6f1ff, 0.5, 1.2, 2); lt.position.set(0, h * 0.6, 0.1); g.add(lt); ctx.addRoomLight(g, lt);
  // prateleiras aramadas e produtos
  const shelves = 5, sy0 = 0.16, sdy = (h - 0.4) / shelves;
  const wire = new THREE.MeshStandardMaterial({ color: 0xdadde0, metalness: 0.8, roughness: 0.35 });
  const prods = GELADEIRAS[bebida] || GELADEIRAS.mix;
  const perRow = Math.floor((w - 0.1) / 0.075), depthN = 4;
  const bottles = [], cans = [];
  for (let s = 0; s < shelves; s++) {
    const y = sy0 + s * sdy;
    g.add(box(w - 0.08, 0.012, dd - 0.12, wire, { y, z: -0.02 }));
    g.add(box(w - 0.08, 0.03, 0.005, new THREE.MeshStandardMaterial({ color: 0xffffff }), { y: y + 0.015, z: dd / 2 - 0.075 }));
    const pid = prods[(shelves - 1 - s) % prods.length];
    for (let i = 0; i < perRow; i++) for (let k = 0; k < depthN; k++) (PRODUTOS[pid].tipo === 'lata' ? cans : bottles).push({ pid, x: -w / 2 + 0.08 + i * 0.075, y: y + 0.006, z: dd / 2 - 0.15 - k * 0.11, shelf: s });
  }
  const mk = (geo, matr, list, colorOf) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, matr, list.length);
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    list.forEach((p, i) => { m4.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(colorOf(p))); });
    im.castShadow = false; im.receiveShadow = true;
    im.userData.items = list;
    g.add(im);
    return im;
  };
  const bodyMat = new THREE.MeshPhysicalMaterial({ roughness: 0.08, transparent: true, opacity: 0.85, envMapIntensity: 1.2 });
  const bIM = mk(bottleGeo, bodyMat, bottles, (p) => PRODUTOS[p.pid].cor);
  mk(capGeo, new THREE.MeshStandardMaterial({ roughness: 0.4 }), bottles, (p) => PRODUTOS[p.pid].tampa);
  mk(labelGeo, new THREE.MeshStandardMaterial({ roughness: 0.5 }), bottles, (p) => (PRODUTOS[p.pid].cor === 0x2a120a ? 0xc8102e : 0xffffff));
  const cIM = mk(canGeo, new THREE.MeshStandardMaterial({ metalness: 0.7, roughness: 0.3 }), cans, (p) => PRODUTOS[p.pid].cor);
  mk(canTopGeo, new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.25 }), cans, () => 0xd0d4d8);
  // porta de vidro com moldura (dobradiça à esquerda)
  const pivot = group('porta_geladeira'); pivot.userData.noMerge = true;
  pivot.position.set(-w / 2 + 0.02, 0, dd / 2);
  const doorW = w - 0.04, doorH = h - 0.34;
  const dg = group('folha');
  const gl = box(doorW - 0.06, doorH - 0.06, 0.02, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, roughness: 0.03, envMapIntensity: 1.5, depthWrite: false }), { x: doorW / 2, y: doorH / 2 + 0.13, shadow: false });
  gl.renderOrder = 4; dg.add(gl);
  for (const [x, y, ww, hh] of [[0.02, doorH / 2 + 0.13, 0.04, doorH], [doorW - 0.02, doorH / 2 + 0.13, 0.04, doorH], [doorW / 2, 0.15, doorW, 0.04], [doorW / 2, doorH + 0.11, doorW, 0.04]]) dg.add(box(ww, hh, 0.035, shell, { x, y }));
  dg.add(box(0.025, 0.9, 0.03, 'aluminio', { x: doorW - 0.06, y: 1.05, z: 0.04 }));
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
  for (const im of [bIM, cIM]) if (im) ctx.interact(im, {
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
export function gondola(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('gondola');
  g.add(boxB(w, h, 0.04, 'metal_branco', { z: -dd / 2 + 0.02 }));
  for (const s of [-1, 1]) g.add(boxB(0.04, h, dd, 'metal_branco', { x: s * (w / 2 - 0.02) }));
  g.add(boxB(w, 0.12, dd, 'metal_branco', {}));
  const colors = [0xc8102e, 0xf6c400, 0x1e6ad8, 0x22a24a, 0xff7a00, 0x7a2fc9, 0x2a2a2a, 0xe0e0e0];
  const n = 5;
  const geo = new THREE.BoxGeometry(0.13, 0.2, 0.05).translate(0, 0.1, 0);
  const per = Math.floor((w - 0.1) / 0.15);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }), per * n * 3);
  const m4 = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion();
  let k = 0;
  for (let s = 0; s < n; s++) {
    const y = 0.12 + s * ((h - 0.2) / n);
    g.add(box(w - 0.08, 0.02, dd - 0.05, 'metal_branco', { y, z: 0.01 }));
    g.add(box(w - 0.08, 0.035, 0.01, new THREE.MeshStandardMaterial({ color: 0xfff6cc }), { y: y + 0.01, z: dd / 2 - 0.02 }));
    for (let i = 0; i < per; i++) for (let r = 0; r < 3; r++) {
      q.setFromEuler(new THREE.Euler(-0.08, 0, 0));
      m4.compose(new THREE.Vector3(-w / 2 + 0.1 + i * 0.15, y + 0.012, dd / 2 - 0.08 - r * 0.1), q, new THREE.Vector3(1, s === 0 ? 1.3 : 1, 1));
      im.setMatrixAt(k, m4); im.setColorAt(k, c.set(colors[(i + s * 3) % colors.length])); k++;
    }
  }
  g.add(im);
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  ctx.interact(im, { label: 'Gôndola de snacks — escolher', icon: '🍫', action: () => ctx.services.shop?.openMenu('snacks') });
  return g;
}

// ============================================================= MESA LOJA =====
export function mesa_loja(d, ctx) {
  const { w, d: dd } = d.dims;
  const g = group('mesa_loja');
  const h = 0.75;
  g.add(rbox(w, 0.035, dd, 0.01, Msized('madeira_carvalho', w, dd, 1.2), { y: h - 0.018 }));
  g.add(cyl(0.035, 0.035, h - 0.05, 'metal_preto', { y: (h - 0.05) / 2 }));
  g.add(box(0.5, 0.02, 0.06, 'metal_preto', { y: 0.01 }), box(0.06, 0.02, 0.5, 'metal_preto', { y: 0.01 }));
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  // 4 cadeiras, uma de cada lado
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ch = cafeChair(ctx);
    ch.position.set(Math.sin(a) * (w / 2 + 0.22), 0, Math.cos(a) * (dd / 2 + 0.22));
    ch.rotation.y = a + Math.PI;
    g.add(ch);
  }
  // porta-guardanapo e açucareiro em cada mesa
  const nh = napkinHolder(); nh.position.set(-0.08, h, 0); g.add(nh);
  const sc = sugarCaddy(); sc.position.set(0.1, h, 0); sc.rotation.y = Math.PI / 2; g.add(sc);
  return g;
}

// ==================================================== BANCADA JUNTO AO VIDRO =
export function bancada_vidro(d, ctx) {
  const { w, h, d: dd, vaoPorta, bancos } = d.dims;
  const g = group('bancada_vidro');
  const segs = [[0, vaoPorta[0]], [vaoPorta[1], w]];
  const lens = segs.map(([a, b]) => b - a);
  const total = lens.reduce((a, b) => a + b, 0);
  let left = bancos;
  segs.forEach(([a, b], si) => {
    const len = b - a, cx = -w / 2 + (a + b) / 2;
    g.add(box(len, 0.04, dd, Msized('madeira_carvalho', len, dd, 1.2), { x: cx, y: h - 0.02 }));
    // mãos-francesas metálicas fixadas no peitoril
    for (let x = a + 0.25; x < b - 0.1; x += 1.0) g.add(box(0.03, h - 0.04, 0.03, 'metal_preto', { x: -w / 2 + x, y: (h - 0.04) / 2, z: dd / 2 - 0.05 }));
    g.add(box(len, 0.025, 0.025, 'metal_preto', { x: cx, y: 0.3, z: -dd / 2 + 0.05 })); // apoio de pés
    ctx.collider(g, len, h, dd, cx, h / 2, 0, { walk: false });
    const nb = si === segs.length - 1 ? left : Math.round((bancos * len) / total);
    left -= nb;
    for (let i = 0; i < nb; i++) {
      const s = stool(ctx, 0.76);
      s.position.set(-w / 2 + a + (i + 0.5) * (len / nb), 0, -dd / 2 - 0.32);
      g.add(s);
    }
    // itens sobre a bancada: copo de café, porta-guardanapo
    const nh = napkinHolder(); nh.position.set(cx, h, 0); g.add(nh);
    const cc = cup(); cc.position.set(cx + 0.6, h, 0.02); g.add(cc);
  });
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
  // pendentes sobre as mesas
  for (const [x, z] of [[-14.2, -15.5], [-11.8, -15.5], [-14.2, -13.95], [-11.8, -13.95]]) {
    g.add(cyl(0.004, 0.004, 0.8, 'metal_preto', { x, y: P + 2.5, z, seg: 6 }));
    g.add(cyl(0.06, 0.17, 0.2, 'metal_preto', { x, y: P + 2.03, z, seg: 24, open: true }));
    g.add(sphere(0.05, emissiveFor('loja_pendente', 0xffd9a8, 3), { x, y: P + 1.97, z, seg: 10 }));
  }
  // relógio de parede
  const clk = dynamicTexture(128, 128);
  const drawClk = () => { const c = clk.ctx; c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 4; c.stroke(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; c.fillStyle = '#111'; c.fillRect(64 + Math.sin(a) * 52 - 2, 64 - Math.cos(a) * 52 - 2, 4, 4); } const t = ctx.services.time?.clock?.() || new Date(); const hh = (t.getHours() % 12) + t.getMinutes() / 60, mm = t.getMinutes(); c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.sin(hh / 12 * Math.PI * 2) * 30, 64 - Math.cos(hh / 12 * Math.PI * 2) * 30); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.sin(mm / 60 * Math.PI * 2) * 46, 64 - Math.cos(mm / 60 * Math.PI * 2) * 46); c.stroke(); clk.texture.needsUpdate = true; };
  drawClk();
  const ck = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), new THREE.MeshStandardMaterial({ map: clk.texture, roughness: 0.3 }));
  ck.position.set(x0 + 0.09, P + 2.25, -16.6); ck.rotation.y = Math.PI / 2; g.add(ck);
  let acc = 0; ctx.onUpdate((dt) => { acc += dt; if (acc > 5) { acc = 0; drawClk(); } });
  // lixeiras de coleta seletiva
  const bins = group('lixeiras');
  [0x1e6ad8, 0xc8102e, 0x22a24a, 0xf6c400].forEach((c, i) => { bins.add(rbox(0.3, 0.62, 0.3, 0.03, new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 }), { x: i * 0.32, y: 0.31 })); bins.add(box(0.2, 0.02, 0.06, 'plastico_preto', { x: i * 0.32, y: 0.55, z: 0.15 })); });
  bins.position.set(x0 + 0.4, P, -14.2); bins.rotation.y = Math.PI / 2; g.add(bins);
  ctx.collider(g, 0.32, 0.65, 1.3, x0 + 0.4, P + 0.32, -14.7);
  // tapete na entrada
  g.add(plane(1.8, 1.0, new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 1 }), { x: -11.15, y: P + 0.004, z: -12.75, rx: -Math.PI / 2 }));
  // planta decorativa (canto)
  const pot = group('planta_loja');
  pot.add(cyl(0.2, 0.15, 0.45, 'ceramica_vaso', { y: 0.225 }));
  for (let i = 0; i < 14; i++) { const lf = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.55), M('folha')); lf.position.set(Math.sin(i * 2.4) * 0.08, 0.7, Math.cos(i * 2.4) * 0.08); lf.rotation.set(Math.cos(i) * 0.4, i * 2.4, Math.sin(i * 1.7) * 0.4); pot.add(lf); }
  pot.position.set(-8.0, P, -13.2); g.add(pot);
  return g;
}
