// =============================================================================
// site.js — terreno, pátio, ruas fictícias, entorno e vegetação
// =============================================================================
import * as THREE from 'three';
import { box, boxB, cyl, plane, group, mat, tube, sphere, lathe, decal } from './helpers.js';
import { M, Msized } from '../core/Materials.js';
import { rand, signTexture, BOLD_FONT, wornPaint } from '../core/Textures.js';
import { treesInstanced, palm, shrub } from './vegetation.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SITE } from '../config/station.config.js';
import { assetPart } from '../core/Assets.js';
const pistaPart = (n) => assetPart('pista', n, () => null);   // blender/pista.py (materiais do próprio GLB)

// ------------------------------------------------------------- PISO PÁTIO ---
export function piso_patio(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const w = x1 - x0, dd = z1 - z0;
  const g = group('piso');
  const slab = box(w, 0.3, dd, Msized(d.material, w, dd, 4), { x: (x0 + x1) / 2, y: -0.15, z: (z0 + z1) / 2, shadow: false });
  slab.userData.surface = 'concreto';
  g.add(ctx.collide(slab));
  // juntas serradas: vêm da própria textura do concreto (placas de 4 m) — a antiga grade
  // extra de linhas a 4,8 m duplicava as juntas e aparecia pontilhada à distância.
  // faixas laterais do lote (oeste da loja e leste da Ala B)
  for (const [a, b] of [[x0, SITE.alaA.x0], [SITE.alaB.x1, x1]]) {
    const ww = b - a, dz = z0 - SITE.lote.z0;
    if (ww > 0.05) g.add(ctx.collide(box(ww, 0.3, dz, Msized(d.material, ww, dz, 4), { x: (a + b) / 2, y: -0.15, z: (SITE.lote.z0 + z0) / 2, shadow: false })));
  }
  // faixas amarelas de demarcação ao redor das ilhas (fotos 05/06)
  const yel = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const [ix, cz] of SITE.ilhas.pontos) {
    const L = SITE.ilhas.comprimento + 1.0, W = SITE.ilhas.largura + 1.0, t = 0.1;
    const mk = new THREE.Group();
    mk.position.set(ix, 0, cz); mk.rotation.y = THREE.MathUtils.degToRad(SITE.ilhas.rot);
    for (const [lx, lz, lw, ld] of [[0, -W / 2, L, t], [0, W / 2, L, t], [-L / 2, 0, t, W], [L / 2, 0, t, W]]) {
      mk.add(plane(lw, ld, yel, { x: lx, y: 0.003, z: lz, rx: -Math.PI / 2 }));
    }
    // faixas diagonais de parada
    for (let k = -1; k <= 1; k += 2) {
      const p = plane(0.1, 1.4, yel, { x: k * (L / 2 + 0.4), y: 0.003, z: k * 0.6, rx: -Math.PI / 2 });
      p.rotation.z = 0.6 * k; mk.add(p);
    }
    g.add(mk);
  }
  return g;
}

export function passeio(d, ctx) {
  const { x0, x1, z0, z1, h } = d.dims;
  const w = x1 - x0, dd = z1 - z0;
  const g = group('passeio');
  const m = box(w, h, dd, Msized(d.material, w, dd, 4), { x: (x0 + x1) / 2, y: h / 2, z: (z0 + z1) / 2 });
  g.add(ctx.collide(m));
  // cantoneira/meio-fio frontal
  g.add(box(w, h + 0.005, 0.12, 'meio_fio', { x: (x0 + x1) / 2, y: h / 2, z: z1 - 0.06, texSize: 1 }));
  return g;
}

export function canaleta(d) {
  const { w, d: len } = d.dims;
  const g = group('canaleta');
  // calha de concreto em U (fundo escuro e úmido visto entre as barras)
  // (o piso é uma laje única: o vão da calha é representado por um fundo escuro rente)
  const inner = new THREE.MeshStandardMaterial({ color: 0x141515, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -3 });
  g.add(plane(w, len, inner, { y: 0.0015, rx: -Math.PI / 2 }));
  // cantoneiras de aço galvanizado chumbadas nas bordas
  const ang = new THREE.MeshStandardMaterial({ color: 0x3b3d3f, metalness: 0.75, roughness: 0.55 });
  for (const sx of [-1, 1]) {
    g.add(box(0.035, 0.008, len, ang, { x: sx * (w / 2 + 0.008), y: 0.004, shadow: false }));
  }
  // grelha em módulos de 1 m: barras portantes longitudinais + travessas soldadas
  const barM = new THREE.MeshStandardMaterial({ color: 0x4a4d50, metalness: 0.8, roughness: 0.45 });
  const nL = Math.max(3, Math.round(w / 0.035));
  const lon = new THREE.InstancedMesh(new THREE.BoxGeometry(0.005, 0.025, 0.985), barM, nL * Math.floor(len));
  const tra = new THREE.InstancedMesh(new THREE.BoxGeometry(w - 0.01, 0.006, 0.006), barM, Math.floor(len) * 10);
  const m4 = new THREE.Matrix4();
  let a = 0, b = 0;
  for (let k = 0; k < Math.floor(len); k++) {
    const zc = -len / 2 + k + 0.5 + (len - Math.floor(len)) / 2;
    for (let i = 0; i < nL; i++) { m4.makeTranslation(-w / 2 + 0.01 + i * ((w - 0.02) / (nL - 1)), 0.0125, zc); lon.setMatrixAt(a++, m4); }
    for (let j = 0; j < 10; j++) { m4.makeTranslation(0, 0.022, zc - 0.45 + j * 0.1); tra.setMatrixAt(b++, m4); }
  }
  lon.count = a; tra.count = b;
  lon.receiveShadow = tra.receiveShadow = true;
  g.add(lon, tra);
  return g;
}

// Tampas das câmaras de descarga/visita dos tanques subterrâneos (fotos 06/09):
// discos de ferro fundido com aro claro, em fileira entre a ilha 1/2 e o totem.
export function tampas_tanque(d) {
  const { n = 4, passo = 1.25, r = 0.34 } = d.dims;
  const g = group('tampas_tanque');
  const iron = new THREE.MeshStandardMaterial({ color: 0x2f3133, metalness: 0.6, roughness: 0.55 });
  const ring = new THREE.MeshStandardMaterial({ color: 0x8a8c8c, metalness: 0.3, roughness: 0.7 });
  const cores = [0xc8102e, 0xf2c200, 0x1f4fa8, 0xe8e8e8, 0x2b8a3e];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * passo;
    // Blender: ferro fundido com relevo em losangos, faixa lisa, rasgos de içamento, aro (r = 0,34)
    const tg = r === 0.34 && pistaPart('tampa_tanque');
    if (tg) {
      tg.position.x = x; tg.rotation.y = i * 0.9; g.add(tg);
      g.add(plane(0.12, 0.05, new THREE.MeshStandardMaterial({ color: cores[i % cores.length], roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), { x, y: 0.0082, z: -(r + 0.035), rx: -Math.PI / 2 }));
      continue;
    }
    g.add(cyl(r + 0.07, r + 0.07, 0.012, ring, { x, y: 0.006, seg: 32 }));
    g.add(cyl(r, r, 0.016, iron, { x, y: 0.01, seg: 32 }));
    // relevo antiderrapante (anéis concêntricos + nervuras radiais)
    for (const rr of [r * 0.45, r * 0.75]) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.006, 4, 40), iron); t.rotation.x = Math.PI / 2; t.position.set(x, 0.018, 0); g.add(t);
    }
    for (let k = 0; k < 8; k++) { const rb = box(r * 0.9, 0.006, 0.012, iron, { x, y: 0.02, shadow: false }); rb.rotation.y = k * Math.PI / 8; g.add(rb); }
    // marca colorida do produto no aro (padrão de identificação dos tanques)
    const mk = plane(0.12, 0.05, new THREE.MeshStandardMaterial({ color: cores[i % cores.length], roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), { x, y: 0.0135, z: -(r + 0.035), rx: -Math.PI / 2 });
    g.add(mk);
    // furos de içamento
    for (const sx of [-1, 1]) g.add(cyl(0.012, 0.012, 0.004, 'metal_preto', { x: x + sx * r * 0.6, y: 0.019, seg: 8 }));
  }
  return g;
}

export function tampa_piso(d) {
  const { w, d: dd } = d.dims;
  const g = group('tampa');
  const fr = w === 1.4 && dd === 3.2 && pistaPart('moldura_fosso');
  if (fr) {
    // foto 07: tampa de concreto (mesma textura do piso) em moldura de cantoneira, duas folhas
    g.add(box(w - 0.03, 0.005, dd - 0.03, Msized('concreto_patio', w, dd, 4), { y: 0.0025, shadow: false }), fr);
    return g;
  }
  const steel = new THREE.MeshStandardMaterial({ color: 0x6d6f70, metalness: 0.85, roughness: 0.45 });
  g.add(box(w, 0.012, dd, steel, { y: 0.006, shadow: false }));
  for (const [x, z, a, b] of [[0, -dd / 2, w + 0.06, 0.04], [0, dd / 2, w + 0.06, 0.04], [-w / 2, 0, 0.04, dd], [w / 2, 0, 0.04, dd]]) g.add(box(a, 0.016, b, 'metal_preto', { x, y: 0.008, z, shadow: false }));
  return g;
}

// ----------------------------------------------------------------- RUAS -----
// demarcação viária: tinta com desgaste (falhas e sujeira) em escala de mundo (1 m)
const _stripeMats = new Map();
function stripe(g, x, z, w, d, color = 0xf4f4f0, rot = 0) {
  const key = `${color}|${w.toFixed(2)}|${d.toFixed(2)}`;
  let m = _stripeMats.get(key);
  if (!m) {
    const map = wornPaint().clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(Math.max(0.2, w), Math.max(0.2, d)); map.offset.set((w * 13.7) % 1, (d * 7.3) % 1); // determinístico map.needsUpdate = true;
    m = new THREE.MeshStandardMaterial({ color, map, roughness: 0.62, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -3 });
    _stripeMats.set(key, m);
  }
  const p = plane(w, d, m, { x, y: 0.004, z, rx: -Math.PI / 2 });
  p.rotation.z = rot;
  g.add(p);
}

export function ruas(d, ctx) {
  const g = group('ruas');
  const AV = SITE.avenida, RL = SITE.ruaLeste, RO = SITE.ruaOeste, L = SITE.lote;
  const X0 = -90, X1 = 90;
  // solo geral
  const ground = box(260, 0.2, 260, Msized('grama', 260, 260, 6), { y: -0.16, z: 0, shadow: false });
  g.add(ground);
  const asphaltBox = (x0, x1, z0, z1) => {
    const w = Math.abs(x1 - x0), dd = Math.abs(z1 - z0);
    const m = box(w, 0.2, dd, Msized('asfalto', w, dd, 5), { x: (x0 + x1) / 2, y: -0.1, z: (z0 + z1) / 2, shadow: false });
    m.userData.surface = 'asfalto';
    g.add(ctx.collide(m));
  };
  const walk = (x0, x1, z0, z1, h = 0.15, matName = 'calcada') => {
    const w = Math.abs(x1 - x0), dd = Math.abs(z1 - z0);
    const m = box(w, h + 0.2, dd, Msized(matName, w, dd, 2), { x: (x0 + x1) / 2, y: h / 2 - 0.1, z: (z0 + z1) / 2, shadow: false });
    g.add(ctx.collide(m));
    return m;
  };
  // Avenida (duas pistas + canteiro central)
  asphaltBox(X0, X1, AV.pista1[0], AV.pista1[1]);
  asphaltBox(X0, X1, AV.pista2[0], AV.pista2[1]);
  const can = walk(X0, X1, AV.canteiro[0], AV.canteiro[1], 0.2, 'grama');
  can.material = Msized('grama', X1 - X0, AV.canteiro[1] - AV.canteiro[0], 4);
  // meio-fio do canteiro
  for (const z of AV.canteiro) g.add(box(X1 - X0, 0.24, 0.15, 'meio_fio', { y: 0.1, z, shadow: false, texSize: 1 }));
  walk(X0, X1, AV.calcada2[0], AV.calcada2[1]);
  // calçada do lote (rebaixada nas entradas: trecho do pátio fica no nível 0)
  const roOuter = RO.pista2 ? RO.pista2[1] : RO.pista[1];
  walk(X0, roOuter, AV.calcada[0], AV.calcada[1]);
  walk(RO.pista[0], L.x0, AV.calcada[0], AV.calcada[1]);
  walk(L.x1, RL.pista[0], AV.calcada[0], AV.calcada[1]);
  const rlOuter = RL.pista2 ? RL.pista2[1] : RL.pista[1];
  walk(rlOuter, X1, AV.calcada[0], AV.calcada[1]);
  const flush = box(L.x1 - L.x0, 0.3, AV.calcada[1] - AV.calcada[0], Msized('calcada', L.x1 - L.x0, 2.5, 2), { x: (L.x0 + L.x1) / 2, y: -0.15 + 0.03, z: (AV.calcada[0] + AV.calcada[1]) / 2, shadow: false });
  g.add(ctx.collide(flush));
  // faixas da avenida
  for (const [za, zb] of [AV.pista1, AV.pista2]) {
    const mid = (za + zb) / 2;
    for (let x = X0; x < X1; x += 9) { if ((x > roOuter - 2 && x < RO.pista[0] + 2) || (x > RL.pista[0] - 2 && x < rlOuter + 2)) continue; stripe(g, x, mid, 4, 0.12); }
    stripe(g, 0, za + 0.25, X1 - X0, 0.1, 0xf0f0ea); stripe(g, 0, zb - 0.25, X1 - X0, 0.1, 0xf0f0ea);
  }
  // Ruas laterais
  const sideStreet = (R, sign) => {
    const xa = Math.min(R.pista[0], R.pista[1]), xb = Math.max(R.pista[0], R.pista[1]);
    asphaltBox(xa, xb, -90, AV.pista1[0]);
    const ca = [Math.min(...R.calcada), Math.max(...R.calcada)], cb = [Math.min(...R.calcada2), Math.max(...R.calcada2)];
    walk(ca[0], ca[1], -90, AV.calcada[0]);
    walk(cb[0], cb[1], -90, AV.calcada[1]);
    const mid = (xa + xb) / 2;
    if (R.canteiro) {
      // pista dupla com canteiro central de grama e terra vermelha (rua oeste)
      const pa = Math.min(...R.pista2), pb = Math.max(...R.pista2), ma = Math.min(...R.canteiro), mb = Math.max(...R.canteiro);
      asphaltBox(pa, pb, -90, AV.pista1[0]);
      asphaltBox(ma, mb, AV.calcada[0] - 0.6, AV.pista1[0]); // travessia do canteiro junto à avenida
      const med = walk(ma, mb, -90, AV.calcada[0] - 0.6, 0.18, 'grama_terra');
      med.material = Msized('grama_terra', mb - ma, 90, 4);
      for (const x of [ma, mb]) g.add(box(0.15, 0.24, 90 + AV.calcada[0] - 0.6, 'meio_fio', { x, y: 0.1, z: (-90 + AV.calcada[0] - 0.6) / 2, shadow: false, texSize: 1 }));
      for (let z = -88; z < AV.calcada[0] - 3; z += 6) stripe(g, (pa + pb) / 2, z, 0.12, 3, 0xf0f0ea);
      for (let i = 0; i < 9; i++) stripe(g, pa + 0.6 + i * ((pb - pa - 1.2) / 8), AV.pista1[0] - 2.2, 0.45, 3.2);
    }
    for (let z = -88; z < AV.calcada[0] - 3; z += 6) stripe(g, mid, z, 0.12, 3, R.canteiro ? 0xf0f0ea : 0xf2c200);
    // faixa de pedestres na esquina
    for (let i = 0; i < 9; i++) stripe(g, xa + 0.6 + i * ((xb - xa - 1.2) / 8), AV.pista1[0] - 2.2, 0.45, 3.2);
    for (let i = 0; i < 8; i++) stripe(g, mid + sign * 5.5 + (i - 4) * 0.8, (AV.pista1[0] + AV.pista1[1]) / 2, 0.45, 7.0);
  };
  sideStreet(RL, 1);
  sideStreet(RO, -1);
  return g;
}

// VEGETAÇÃO: árvores, palmeiras e arbustos em ./vegetation.js

// ---------------------------------------------------- MOBILIÁRIO URBANO ------
function streetLamp(x, z, ry) {
  const g = group('poste');
  g.add(cyl(0.09, 0.13, 9, 'metal_cinza', { y: 4.5 }));
  const arm = tube([[0, 8.8, 0], [0.6, 9.3, 0], [1.8, 9.4, 0]], 0.05, 'metal_cinza', { seg: 12, radial: 6 });
  g.add(arm);
  const head = box(0.7, 0.12, 0.3, 'metal_cinza', { x: 1.9, y: 9.35 });
  g.add(head);
  const lens = box(0.6, 0.02, 0.24, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 0.0 }), { x: 1.9, y: 9.28 });
  lens.userData.streetLight = true;
  g.add(lens);
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
}

function trafficLight(x, z, ry) {
  const g = group('semaforo');
  g.add(cyl(0.08, 0.1, 5.4, 'metal_cinza', { y: 2.7 }));
  g.add(tube([[0, 5.3, 0], [2.5, 5.4, 0], [4.5, 5.4, 0]], 0.06, 'metal_cinza', { seg: 8, radial: 6 }));
  const housing = box(0.34, 0.95, 0.3, 'plastico_preto', { x: 4.2, y: 4.85 });
  g.add(housing);
  const colors = [0xff2a1a, 0xffb000, 0x2aff6a];
  const lamps = colors.map((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: c, emissiveIntensity: 0.05 });
    const s = cyl(0.1, 0.1, 0.03, m, { x: 4.2, y: 5.15 - i * 0.3, z: 0.16, seg: 16 });
    s.rotation.x = Math.PI / 2;
    g.add(s);
    return m;
  });
  g.position.set(x, 0, z); g.rotation.y = ry;
  g.userData.lamps = lamps;
  return g;
}

function speedSign(x, z, ry) {
  const tex = signTexture('placa50', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 62, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d0161b'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(w / 2, h / 2, 56, 0, 7); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 52px ${BOLD_FONT}`; ctx.fillText('50', w / 2, h / 2 + 2);
    ctx.font = `700 14px ${BOLD_FONT}`; ctx.fillText('km/h', w / 2, h / 2 + 34);
  });
  const g = group('placa50');
  g.add(cyl(0.035, 0.035, 2.6, 'metal_cinza', { y: 1.3 }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshStandardMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  disc.position.y = 2.45; disc.position.z = 0.04;
  g.add(disc);
  g.position.set(x, 0.15, z); g.rotation.y = ry;
  return g;
}

// Edificação genérica do entorno (volume com janelas) — complemento
// Poste de concreto seção duplo-T (afunilado), cruzeta, isoladores e, opcional,
// transformador. Fiação em catenária entre postes consecutivos de cada linha.
function concretePole(x, z, ry, trafo) {
  const g = group('poste_concreto');
  const H = 10.5;
  const shape = new THREE.Shape();
  const w = 0.17, t = 0.06;
  shape.moveTo(-w, -w * 0.8); shape.lineTo(w, -w * 0.8); shape.lineTo(w, -w * 0.8 + t); shape.lineTo(t / 2, -w * 0.8 + t); shape.lineTo(t / 2, w * 0.8 - t); shape.lineTo(w, w * 0.8 - t); shape.lineTo(w, w * 0.8); shape.lineTo(-w, w * 0.8); shape.lineTo(-w, w * 0.8 - t); shape.lineTo(-t / 2, w * 0.8 - t); shape.lineTo(-t / 2, -w * 0.8 + t); shape.lineTo(-w, -w * 0.8 + t); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: H, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  // afunilamento (topo ≈ 55 % da base)
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 - 0.45 * (p.getY(i) / H); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  geo.computeVertexNormals();
  const conc = new THREE.MeshStandardMaterial({ color: 0xa9a7a1, roughness: 0.95 });
  g.add(new THREE.Mesh(geo, conc));
  const arm = box(2.2, 0.1, 0.1, conc, { y: H - 0.35 });
  g.add(arm);
  const ins = new THREE.MeshStandardMaterial({ color: 0xd9dcd8, roughness: 0.3 });
  for (const ix of [-0.95, -0.1, 0.95]) {
    g.add(lathe([[0, 0], [0.04, 0], [0.05, 0.03], [0.03, 0.05], [0.055, 0.08], [0.03, 0.1], [0.045, 0.13], [0.02, 0.16], [0, 0.16]], ins, { x: ix, y: H - 0.3, seg: 10 }));
  }
  // cabos de telecom em feixe + caixas de emenda (foto rua01)
  g.add(box(0.12, 0.25, 0.14, 'plastico_preto', { x: 0.15, y: 6.4, z: 0.12 }));
  if (trafo) {
    const tg = group('transformador');
    tg.add(cyl(0.32, 0.32, 0.9, 'metal_cinza', { y: 0, seg: 18 }));
    for (let k = 0; k < 8; k++) { const fin = box(0.03, 0.75, 0.16, 'metal_cinza', { x: Math.cos(k * Math.PI / 4) * 0.34, z: Math.sin(k * Math.PI / 4) * 0.34 }); fin.rotation.y = -k * Math.PI / 4; tg.add(fin); }
    for (const ix of [-0.15, 0, 0.15]) tg.add(cyl(0.035, 0.045, 0.22, ins, { x: ix, y: 0.55, seg: 8 }));
    tg.position.set(0, H - 2.4, 0.42); g.add(tg);
  }
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
}
function powerLines(lines) {
  const g = group('rede_eletrica');
  const H = 10.5;
  const wireM = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.6 });
  const geos = [];
  lines.forEach((pts, li) => {
    const along = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1]; return Math.atan2(dz, dx); };
    pts.forEach((p, i) => {
      const dir = i < pts.length - 1 ? along(p, pts[i + 1]) : along(pts[i - 1], p);
      g.add(concretePole(p[0], p[1], -dir + Math.PI / 2, i % 2 === 1));
    });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dir = along(a, b), nx = -Math.sin(dir), nz = Math.cos(dir);
      for (const [off, y, sag, r] of [[-0.95, H - 0.18, 0.45, 0.012], [-0.1, H - 0.18, 0.45, 0.012], [0.95, H - 0.18, 0.45, 0.012], [0.12, 6.45, 0.7, 0.035], [0.05, 6.2, 0.8, 0.02], [0.2, 5.9, 0.9, 0.015]]) {
        const ctrl = [];
        for (let k = 0; k <= 10; k++) {
          const t = k / 10;
          ctrl.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t + nx * off, y - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + nz * off));
        }
        geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ctrl), 16, r, 4, false).toNonIndexed());
      }
    }
  });
  g.add(new THREE.Mesh(mergeGeometries(geos), wireM));
  return g;
}
function neighborCommercial(x, z) {
  const g = group('vizinho_comercial');
  const w = 12, d = 12.5, h = 7.6;
  const wallM = new THREE.MeshStandardMaterial({ color: 0xf1efea, roughness: 0.8 });
  g.add(boxB(w, h, d, wallM, {}));
  const fx = -w / 2 - 0.03; // fachada voltada para a rua oeste (−x)
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.5 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x23323b, roughness: 0.08, metalness: 0.5, envMapIntensity: 1.3 });
  // vitrine do térreo com caixilho
  g.add(box(0.05, 2.6, 8.5, glassM, { x: fx, y: 1.5, z: -1.2 }));
  for (const zz of [-5.45, -2.6, 0.2, 3.05]) g.add(box(0.07, 2.7, 0.06, 'aluminio', { x: fx - 0.01, y: 1.5, z: zz }));
  // painéis de letreiro escuros (genéricos), dispostos como na foto rua03
  const signs = [['CLÍNICA', 5.6, 2.4, 1.0, 2.0], ['ESCRITÓRIOS', 4.2, 2.6, 1.6, 2.6], ['SALAS', 3.1, 1.9, 4.6, 1.2]];
  for (const [txt, y, sw, zz, sh] of signs) {
    g.add(box(0.12, sh, sw, dark, { x: fx - 0.06, y, z: zz }));
    const tex = signTexture('viz_' + txt, 256, 128, (c, W2, H2) => { c.fillStyle = '#1e2226'; c.fillRect(0, 0, W2, H2); c.fillStyle = '#e8e8e8'; c.font = `700 34px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText(txt, W2 / 2, H2 / 2 + 12); });
    g.add(decal(sw * 0.9, sh * 0.5, tex, { x: fx - 0.13, y, z: zz, ry: -Math.PI / 2 }));
  }
  // totem vertical estreito junto à esquina (foto rua03)
  g.add(box(0.5, 4.2, 0.9, dark, { x: fx - 0.3, y: 4.9, z: d / 2 - 0.6 }));
  g.add(boxB(w + 0.2, 0.25, d + 0.2, 'pintura_cinza_claro', { y: h }));
  g.position.set(x, 0, z);
  return g;
}

function genericBuilding(x, z, w, d, h, color, { floors = 2, glass = true, ry = 0 } = {}) {
  const g = group('edificio_entorno');
  const wallM = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  g.add(boxB(w, h, d, wallM, {}));
  if (glass) {
    const gm = new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.1, metalness: 0.4, envMapIntensity: 1.2 });
    const fh = h / floors;
    for (let f = 0; f < floors; f++) {
      const n = Math.max(1, Math.floor(w / 3.2));
      for (let i = 0; i < n; i++) {
        const win = box((w / n) * 0.62, fh * 0.48, 0.05, gm, { x: -w / 2 + (i + 0.5) * (w / n), y: f * fh + fh * 0.55, z: d / 2 + 0.03, shadow: false });
        g.add(win);
      }
    }
  }
  g.add(boxB(w + 0.2, 0.25, d + 0.2, 'pintura_cinza_claro', { y: h }));
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
}

export function entorno(d, ctx) {
  const g = group('entorno');
  const AV = SITE.avenida, RL = SITE.ruaLeste, RO = SITE.ruaOeste;
  // Sul (do outro lado da avenida — fotos 02/06/09): academia térrea (salmão com faixa
  // grafite) e edifício cinza de 4–5 pavimentos com telão — volumes genéricos, sem marcas.
  const zs = AV.calcada2[1];
  g.add(genericBuilding(-3, zs + 8, 16, 12, 5.5, 0xe8b9a0, { floors: 1, ry: Math.PI }));
  g.add(boxB(16.2, 0.9, 0.25, 'plastico_preto', { x: -3, y: 4.1, z: zs + 1.85 }));
  g.add(genericBuilding(17, zs + 10, 15, 14, 16, 0xa9adb3, { floors: 5, ry: Math.PI }));
  g.add(genericBuilding(-24, zs + 9, 14, 12, 7, 0x2f3236, { floors: 2, ry: Math.PI }));
  g.add(genericBuilding(36, zs + 9, 14, 14, 9, 0xd8d2c4, { floors: 2, ry: Math.PI }));
  // Oeste: comércio (volumes)
  const wx = RO.calcada2[1] - 7;
  g.add(genericBuilding(wx, 2, 12, 12, 6, 0x2b3a4a, { floors: 1, ry: Math.PI / 2 }));
  g.add(genericBuilding(wx, -14, 12, 14, 7, 0xd9d4ca, { floors: 2, ry: Math.PI / 2 }));
  g.add(genericBuilding(wx - 1, -32, 14, 16, 10, 0xc7c1b5, { floors: 3, ry: Math.PI / 2 }));
  // Vizinho ao norte do posto, de frente para a rua oeste (foto rua03): prédio
  // comercial de 2 pavimentos, fachada branca com painéis escuros de letreiro e
  // vitrine no térreo. Letreiros genéricos (sem marcas reais).
  g.add(neighborCommercial(SITE.lote.x0 + 6.2, -25.6));
  // Norte (fundos do posto): muro e casas
  const wallN = boxB(SITE.lote.x1 - SITE.lote.x0, 2.6, 0.2, 'pintura_cinza_claro', { x: (SITE.lote.x0 + SITE.lote.x1) / 2, z: -18.6 });
  g.add(ctx.collide(wallN));
  g.add(genericBuilding(3, -27, 12, 14, 6.5, 0xe3ddd0, { floors: 2 }));
  g.add(genericBuilding(10, -28, 12, 14, 4.5, 0xd8c6a5, { floors: 1 }));
  // Leste (do outro lado da rua leste — foto 05): muro de gabião, faixa de capim alto e
  // casas baixas; prédio comercial claro mais ao norte (foto 06, à esquerda).
  const xg = RL.calcada2[1] + 0.6;
  g.add(boxB(0.8, 1.1, 120, Msized('gabiao', 120, 1.1, 2.2), { x: xg, z: -20 }));
  const tall = new THREE.MeshStandardMaterial({ color: 0x7c9a3c, roughness: 1 });
  g.add(boxB(6, 1.3, 120, tall, { x: xg + 4, z: -20 }));
  g.add(genericBuilding(xg + 16, 6, 12, 10, 4, 0xf0e1b8, { floors: 1, glass: false, ry: -Math.PI / 2 }));
  g.add(genericBuilding(xg + 17, -10, 12, 12, 7, 0xeae7e0, { floors: 2, ry: -Math.PI / 2 }));
  g.add(genericBuilding(xg + 18, -30, 14, 16, 9, 0xd8d8d4, { floors: 3, ry: -Math.PI / 2 }));

  // Árvores: canteiro central da avenida e calçadas (fotos 02/05/06)
  const trees = [];
  rand(4242);
  for (let x = -85; x < 85; x += 7 + rand() * 3) {
    if ((x > RL.pista[0] - 2 && x < (RL.pista2 ? RL.pista2[1] : RL.pista[1]) + 2) || (x < RO.pista[0] + 2 && x > (RO.pista2 ? RO.pista2[1] : RO.pista[1]) - 2)) continue;
    trees.push({ x, z: (AV.canteiro[0] + AV.canteiro[1]) / 2 + (rand() - 0.5) * 1.6, s: 1.0 + rand() * 0.5, rot: rand() * 6, v: Math.floor(rand() * 3) });
  }
  for (let x = -85; x < 85; x += 9 + rand() * 4) {
    if (x > -26 && x < 32) continue;
    trees.push({ x, z: AV.calcada[1] - 0.8, s: 0.9 + rand() * 0.4, rot: rand() * 6, v: Math.floor(rand() * 3) });
  }
  for (let x = -85; x < 85; x += 8 + rand() * 4) trees.push({ x, z: AV.calcada2[0] + 1.2, s: 0.95 + rand() * 0.4, rot: rand() * 6, v: Math.floor(rand() * 3) });
  for (let z = -80; z < AV.calcada[0] - 3; z += 10 + rand() * 4) {
    trees.push({ x: RL.calcada2[1] - 1.0, z, s: 0.9 + rand() * 0.3, rot: rand() * 6, v: 1 });
    trees.push({ x: RL.calcada[1] - 0.9, z: z + 5, s: 1.0 + rand() * 0.35, rot: rand() * 6, v: Math.floor(rand() * 3) });
    if (RL.canteiro) trees.push({ x: (RL.canteiro[0] + RL.canteiro[1]) / 2 + (rand() - 0.5) * 1.5, z: z + 2, s: 1.1 + rand() * 0.4, rot: rand() * 6, v: Math.floor(rand() * 3) });
    trees.push({ x: RO.calcada2[1] + 1.0, z, s: 0.9 + rand() * 0.3, rot: rand() * 6, v: 2 });
    if (RO.canteiro) trees.push({ x: (RO.canteiro[0] + RO.canteiro[1]) / 2 + (rand() - 0.5) * 1.5, z: z + 4, s: 1.1 + rand() * 0.4, rot: rand() * 6, v: Math.floor(rand() * 3) });
  }
  g.add(treesInstanced(trees));
  // palmeiras e arbustos no canteiro (fotos 05/06)
  for (const x of [-30, -8, 14, 42]) g.add(palm(x, (AV.canteiro[0] + AV.canteiro[1]) / 2 + 1, 5.5 + Math.abs(x % 3), x));
  const bushM = new THREE.MeshStandardMaterial({ color: 0x3f6b2a, roughness: 0.9 });
  for (let x = -60; x < 60; x += 6) g.add(shrub(x + 2, AV.canteiro[0] + 0.9, 0.7));

  // arbustos com flores vermelhas no canteiro da rua oeste (foto rua03)
  if (RO.canteiro) {
    const fl = new THREE.MeshStandardMaterial({ color: 0x35612a, roughness: 0.9 }), fr = new THREE.MeshStandardMaterial({ color: 0xc8321e, roughness: 0.7 });
    for (let z = -60; z < 8; z += 9) {
      const bx = (RO.canteiro[0] + RO.canteiro[1]) / 2 - 0.8;
      g.add(shrub(bx, z, 0.85, fr));
    }
  }
  // Rede elétrica: postes de concreto com cruzetas, isoladores, transformador e
  // fiação ao longo da rua oeste e da avenida (fotos rua01/rua03)
  g.add(powerLines([
    [[RO.calcada[0] - 0.5, -48], [RO.calcada[0] - 0.5, -32], [RO.calcada[0] - 0.5, -19.2], [RO.calcada[0] - 0.5, -4], [RO.calcada[0] - 0.5, AV.calcada[0] - 0.5]],
    [[-18, AV.calcada[0] + 0.45], [16.5, AV.calcada[0] + 0.45], [32, AV.calcada[0] + 0.45]],   // postes nas esquinas do lote (avenida a 1 m das ilhas)
  ]));
  // poste de iluminação alto junto à quina NO do lote (foto rua01)
  g.add(streetLamp(RO.calcada[0] - 0.6, -21.5, 0));

  // Postes, semáforos e placas
  for (let x = -80; x < 80; x += 30) g.add(streetLamp(x, AV.calcada[0] + 0.4, -Math.PI / 2));
  for (let x = -75; x < 80; x += 30) g.add(streetLamp(x, (AV.canteiro[0] + AV.canteiro[1]) / 2, Math.PI / 2));
  const tl1 = trafficLight(RL.calcada[0] + 0.5, AV.calcada[0] + 0.5, Math.PI);
  const tl2 = trafficLight(RL.calcada2[0] + 0.4, AV.calcada[0] + 0.6, 0);
  const tl3 = trafficLight(RO.calcada[0] - 0.5, AV.calcada[0] + 0.5, 0);
  g.add(tl1, tl2, tl3);
  g.add(speedSign(15.5, AV.calcada[0] + 0.4, Math.PI));   // fora da frente das ilhas
  g.add(speedSign(26, AV.canteiro[0] + 0.6, Math.PI));
  // ciclo do semáforo
  let t = 0;
  ctx.onUpdate((dt) => {
    t += dt;
    const ph = t % 30;
    for (const [tl, off] of [[tl1, 0], [tl2, 15], [tl3, 0]]) {
      const p = (ph + off) % 30;
      const state = p < 13 ? 2 : p < 16 ? 1 : 0;
      tl.userData.lamps.forEach((m, i) => { m.emissiveIntensity = i === state ? 3.5 : 0.04; });
    }
  });
  return g;
}

// ------------------------------------------------- MANCHAS E POÇAS DO PÁTIO --
// Desgaste do concreto como nas fotos 02/03/05: manchas de óleo sob as vagas e respingos de
// combustível junto aos bicos, marcas de pneu nas faixas de entrada das vagas e poças rasas da
// lavagem do piso (reflexo do céu e das bombas). Duas camadas finas sobre o piso (1 e 2 mm),
// sem colisão; gerador pseudoaleatório próprio (não altera o sorteio global do projeto).
export function piso_detalhes(d) {
  const { x0, x1, z0, z1 } = d.dims;
  const W = x1 - x0, D = z1 - z0, PX = 2048, PZ = Math.round(2048 * D / W);
  let seed = 917;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const toPx = (x, z) => [((x - x0) / W) * PX, ((z - z0) / D) * PZ];
  const s = PX / W;   // px por metro
  const blot = (c, x, z, r, a, irr = 0.35) => {   // mancha irregular (soma de discos com borda suave)
    const [px, pz] = toPx(x, z);
    for (let k = 0; k < 9; k++) {
      const ang = rnd() * 6.28, dd = rnd() * r * 0.6 * s, rr = r * s * (1 - irr + rnd() * irr);
      const cx = px + Math.cos(ang) * dd, cz = pz + Math.sin(ang) * dd;
      const gr = c.createRadialGradient(cx, cz, 0, cx, cz, rr);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(cx, cz, rr, 0, 7); c.fill();
    }
  };
  // vagas: ilhas giradas (eixo N–S); carros a ±2,6 m do eixo da ilha
  const vagas = [];
  for (const [ix, iz] of SITE.ilhas.pontos) for (const lado of [-1, 1]) vagas.push([ix + lado * 2.6, iz - 0.2]);
  const stains = signTexture(null, PX, PZ, (c) => {
    c.clearRect(0, 0, PX, PZ);
    for (const [vx, vz] of vagas) {
      // óleo sob o motor (frente e meio do carro) e gotejamento do câmbio
      for (const dz of [-1.3, 1.3]) blot(c, vx + (rnd() - 0.5) * 0.4, vz + dz + (rnd() - 0.5) * 0.3, 0.35 + rnd() * 0.3, 0.42);
      blot(c, vx + (rnd() - 0.5) * 0.3, vz + (rnd() - 0.5) * 0.5, 0.25, 0.18);
      // marcas de pneu: faixas longas e suaves na direção da vaga (N–S), passando pelas rodas
      for (const wx of [-0.78, 0.78]) {
        const [px, pz] = toPx(vx + wx, vz - 5.5);
        const [, pz2] = toPx(vx + wx, vz + 5.5);
        const gr = c.createLinearGradient(0, pz, 0, pz2);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(0,0,0,0.14)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.2)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gr; c.fillRect(px - 0.11 * s, pz, 0.22 * s, pz2 - pz);
      }
    }
    // respingos de combustível perto dos bicos (lados das ilhas)
    for (const [ix, iz] of SITE.ilhas.pontos) for (const lado of [-1, 1]) for (let k = 0; k < 4; k++) blot(c, ix + lado * (0.85 + rnd() * 0.4), iz - 1.2 + rnd() * 2.4, 0.08 + rnd() * 0.12, 0.3, 0.5);
    // manchas difusas de uso no corredor e na entrada
    for (let k = 0; k < 40; k++) blot(c, x0 + rnd() * W, z0 + rnd() * D, 0.4 + rnd() * 1.2, 0.05, 0.6);
  });
  const puddles = signTexture(null, PX / 2, Math.round(PZ / 2), (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);   // máscara em tons de cinza (alphaMap lê o verde)
    const sc = 0.5;
    const poça = (x, z, rx, rz) => {
      const [px, pz] = toPx(x, z);
      for (let k = 0; k < 7; k++) {
        const cx = (px + (rnd() - 0.5) * rx * s) * sc, cz = (pz + (rnd() - 0.5) * rz * s) * sc, r = (0.3 + rnd() * 0.5) * Math.max(rx, rz) * s * sc;
        const gr = c.createRadialGradient(cx, cz, r * 0.6, cx, cz, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.beginPath(); c.ellipse(cx, cz, r, r * (rz / rx), rnd(), 0, 7); c.fill();
      }
    };
    // água da lavagem: ao redor das bases das ilhas e escorrendo para a canaleta (sul)
    for (const [ix, iz] of SITE.ilhas.pontos) { poça(ix + 1.6, iz + 2.6, 1.2, 0.6); poça(ix - 1.4, iz - 2.2, 0.9, 0.5); poça(ix + 0.2, iz + 3.4, 1.6, 0.4); }
    for (let k = 0; k < 10; k++) poça(x0 + rnd() * W, 2.6 + rnd() * 1.6, 0.6 + rnd() * 1.0, 0.25 + rnd() * 0.3);
    // piso ainda úmido da lavagem sob a cobertura (fotos 02/05/06): grandes áreas brilhantes
    for (let k = 0; k < 26; k++) poça(-16 + rnd() * 24, -6 + rnd() * 10.5, 1.5 + rnd() * 2.5, 0.8 + rnd() * 1.6);
  });
  const g = group('piso_detalhes');
  const geo = new THREE.PlaneGeometry(W, D); geo.rotateX(-Math.PI / 2);
  const mSt = new THREE.MeshStandardMaterial({ color: 0x14120f, alphaMap: stains, transparent: true, opacity: 1, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  // canal alfa: a textura de manchas é preta com alfa; alphaMap lê o verde → usar a própria map
  mSt.alphaMap = null; mSt.map = stains;
  const st = new THREE.Mesh(geo, mSt); st.position.set((x0 + x1) / 2, 0.001, (z0 + z1) / 2); st.renderOrder = 1;
  // (sob a cobertura o reflexo é do forro branco, não do céu azul: reflexo fraco e concreto escurecido)
  const mPd = new THREE.MeshStandardMaterial({ color: 0x353638, alphaMap: puddles, transparent: true, opacity: 0.42, roughness: 0.22, metalness: 0.0, envMapIntensity: 0.12, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const pd = new THREE.Mesh(geo, mPd); pd.position.set((x0 + x1) / 2, 0.002, (z0 + z1) / 2); pd.renderOrder = 2;
  for (const m of [st, pd]) { m.receiveShadow = true; m.userData.noPick = true; m.userData.noMerge = true; }
  g.add(st, pd);
  return g;
}
