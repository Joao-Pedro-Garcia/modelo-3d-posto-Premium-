// =============================================================================
// site.js — terreno, pátio, ruas fictícias, entorno e vegetação
// =============================================================================
import * as THREE from 'three';
import { box, boxB, cyl, plane, group, mat, tube, sphere } from './helpers.js';
import { M, Msized } from '../core/Materials.js';
import { foliage, rand, signTexture, BOLD_FONT } from '../core/Textures.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SITE } from '../config/station.config.js';

// ------------------------------------------------------------- PISO PÁTIO ---
export function piso_patio(d, ctx) {
  const { x0, x1, z0, z1 } = d.dims;
  const w = x1 - x0, dd = z1 - z0;
  const g = group('piso');
  const slab = box(w, 0.3, dd, Msized(d.material, w, dd, 4), { x: (x0 + x1) / 2, y: -0.15, z: (z0 + z1) / 2, shadow: false });
  slab.userData.surface = 'concreto';
  g.add(ctx.collide(slab));
  // faixas laterais do lote (oeste da loja e leste da Ala B)
  for (const [a, b] of [[x0, SITE.alaA.x0], [SITE.alaB.x1, x1]]) {
    const ww = b - a, dz = z0 - SITE.lote.z0;
    if (ww > 0.05) g.add(ctx.collide(box(ww, 0.3, dz, Msized(d.material, ww, dz, 4), { x: (a + b) / 2, y: -0.15, z: (SITE.lote.z0 + z0) / 2, shadow: false })));
  }
  // faixas amarelas de demarcação ao redor das ilhas (fotos 05/06)
  const yel = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const cx of SITE.ilhas.centros) {
    const L = SITE.ilhas.comprimento + 1.0, W = SITE.ilhas.largura + 1.0, t = 0.1;
    for (const [lx, lz, lw, ld] of [[0, -W / 2, L, t], [0, W / 2, L, t], [-L / 2, 0, t, W], [L / 2, 0, t, W]]) {
      const p = plane(lw, ld, yel, { x: cx + lx, y: 0.003, z: lz, rx: -Math.PI / 2 });
      g.add(p);
    }
    // faixas diagonais de parada
    for (let k = -1; k <= 1; k += 2) {
      const p = plane(0.1, 1.4, yel, { x: cx + k * (L / 2 + 0.4), y: 0.003, z: k * 0.6, rx: -Math.PI / 2 });
      p.rotation.z = 0.6 * k; g.add(p);
    }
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
  g.add(box(w, h + 0.005, 0.12, 'meio_fio', { x: (x0 + x1) / 2, y: h / 2, z: z1 - 0.06 }));
  return g;
}

export function canaleta(d) {
  const { w, d: len } = d.dims;
  const g = group('canaleta');
  // grelha: barras transversais
  const frame = box(w + 0.06, 0.02, len, 'metal_cinza', { y: 0.006, shadow: false });
  frame.material = new THREE.MeshStandardMaterial({ color: 0x2a2b2c, metalness: 0.7, roughness: 0.6 });
  g.add(frame);
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(w, 0.012, 0.012), new THREE.MeshStandardMaterial({ color: 0x5c5f63, metalness: 0.8, roughness: 0.4 }), Math.floor(len / 0.05));
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < bars.count; i++) { m4.makeTranslation(0, 0.018, -len / 2 + i * 0.05 + 0.025); bars.setMatrixAt(i, m4); }
  g.add(bars);
  return g;
}

export function tampa_piso(d) {
  const { w, d: dd } = d.dims;
  const g = group('tampa');
  const steel = new THREE.MeshStandardMaterial({ color: 0x6d6f70, metalness: 0.85, roughness: 0.45 });
  g.add(box(w, 0.012, dd, steel, { y: 0.006, shadow: false }));
  for (const [x, z, a, b] of [[0, -dd / 2, w + 0.06, 0.04], [0, dd / 2, w + 0.06, 0.04], [-w / 2, 0, 0.04, dd], [w / 2, 0, 0.04, dd]]) g.add(box(a, 0.016, b, 'metal_preto', { x, y: 0.008, z, shadow: false }));
  return g;
}

// ----------------------------------------------------------------- RUAS -----
function stripe(g, x, z, w, d, color = 0xf4f4f0, rot = 0) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3 });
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
  for (const z of AV.canteiro) g.add(box(X1 - X0, 0.24, 0.15, 'meio_fio', { y: 0.1, z, shadow: false }));
  walk(X0, X1, AV.calcada2[0], AV.calcada2[1]);
  // calçada do lote (rebaixada nas entradas: trecho do pátio fica no nível 0)
  walk(X0, RO.pista[1], AV.calcada[0], AV.calcada[1]);
  walk(RO.pista[0], L.x0, AV.calcada[0], AV.calcada[1]);
  walk(L.x1, RL.pista[0], AV.calcada[0], AV.calcada[1]);
  walk(RL.pista[1], X1, AV.calcada[0], AV.calcada[1]);
  const flush = box(L.x1 - L.x0, 0.3, AV.calcada[1] - AV.calcada[0], Msized('calcada', L.x1 - L.x0, 2.5, 2), { x: (L.x0 + L.x1) / 2, y: -0.15 + 0.03, z: (AV.calcada[0] + AV.calcada[1]) / 2, shadow: false });
  g.add(ctx.collide(flush));
  // faixas da avenida
  for (const [za, zb] of [AV.pista1, AV.pista2]) {
    const mid = (za + zb) / 2;
    for (let x = X0; x < X1; x += 9) { if ((x > RO.pista[1] - 2 && x < RO.pista[0] + 2) || (x > RL.pista[0] - 2 && x < RL.pista[1] + 2)) continue; stripe(g, x, mid, 4, 0.12); }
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
    for (let z = -88; z < AV.calcada[0] - 3; z += 6) stripe(g, mid, z, 0.12, 3, 0xf2c200);
    // faixa de pedestres na esquina
    for (let i = 0; i < 9; i++) stripe(g, xa + 0.6 + i * ((xb - xa - 1.2) / 8), AV.pista1[0] - 2.2, 0.45, 3.2);
    for (let i = 0; i < 8; i++) stripe(g, mid + sign * 5.5 + (i - 4) * 0.8, (AV.pista1[0] + AV.pista1[1]) / 2, 0.45, 7.0);
  };
  sideStreet(RL, 1);
  sideStreet(RO, -1);
  return g;
}

// ------------------------------------------------------------- VEGETAÇÃO ----
// Protótipos de árvores (geometria mesclada) instanciados — desempenho.
let treeProto = null;
function makeTreeProto() {
  if (treeProto) return treeProto;
  const protos = [];
  for (let v = 0; v < 3; v++) {
    rand(100 + v * 17);
    const trunkG = [];
    const h = 3.2 + v * 0.8;
    const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, h * 0.4, 0.05), new THREE.Vector3(-0.05, h * 0.75, 0.1), new THREE.Vector3(0.05, h, 0)];
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.14, 7, false);
    trunkG.push(tg);
    // galhos
    for (let b = 0; b < 4; b++) {
      const a = b * Math.PI / 2 + rand();
      const bp = [new THREE.Vector3(0, h * 0.7, 0), new THREE.Vector3(Math.cos(a) * 0.8, h * 0.95, Math.sin(a) * 0.8), new THREE.Vector3(Math.cos(a) * 1.4, h * 1.15, Math.sin(a) * 1.4)];
      trunkG.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bp), 5, 0.06, 5, false));
    }
    const leafG = [];
    const clumps = 9 + v * 3;
    for (let c = 0; c < clumps; c++) {
      const r = 0.9 + rand() * 0.9;
      const ico = new THREE.IcosahedronGeometry(r, 2);
      const pos = ico.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const n = 0.75 + rand() * 0.45;
        pos.setXYZ(i, pos.getX(i) * n, pos.getY(i) * n * 0.75, pos.getZ(i) * n);
      }
      const a = rand() * Math.PI * 2, rr = rand() * 1.8;
      ico.translate(Math.cos(a) * rr, h + 0.4 + rand() * 1.6, Math.sin(a) * rr);
      ico.computeVertexNormals();
      // cor por vértice (variação de tons)
      const col = new Float32Array(pos.count * 3);
      const base = 0.75 + rand() * 0.35;
      for (let i = 0; i < pos.count; i++) { const k = base * (0.8 + rand() * 0.3); col[i * 3] = 0.42 * k; col[i * 3 + 1] = 0.72 * k; col[i * 3 + 2] = 0.30 * k; }
      ico.setAttribute('color', new THREE.BufferAttribute(col, 3));
      leafG.push(ico.toNonIndexed());
    }
    protos.push({ trunk: mergeGeometries(trunkG.map((x) => x.toNonIndexed())), leaves: mergeGeometries(leafG) });
  }
  const leafMat = new THREE.MeshStandardMaterial({ map: foliage(), vertexColors: true, roughness: 0.85, color: 0xcfe6b8 });
  treeProto = { protos, leafMat, trunkMat: M('tronco') };
  return treeProto;
}

export function treesInstanced(list) {
  // list: [{x,z,s,rot,v}]
  const P = makeTreeProto();
  const g = group('arvores');
  for (let v = 0; v < P.protos.length; v++) {
    const items = list.filter((t) => (t.v ?? 0) % P.protos.length === v);
    if (!items.length) continue;
    const tm = new THREE.InstancedMesh(P.protos[v].trunk, P.trunkMat, items.length);
    const lm = new THREE.InstancedMesh(P.protos[v].leaves, P.leafMat, items.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    items.forEach((t, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot ?? 0);
      s.setScalar(t.s ?? 1);
      p.set(t.x, t.y ?? 0, t.z);
      m4.compose(p, q, s);
      tm.setMatrixAt(i, m4); lm.setMatrixAt(i, m4);
    });
    tm.castShadow = lm.castShadow = true; tm.receiveShadow = lm.receiveShadow = true;
    g.add(tm, lm);
  }
  return g;
}

function palm(x, z, h = 5) {
  const g = group('palmeira');
  const pts = [[0, 0, 0], [0.1, h * 0.5, 0], [0.25, h, 0.05]];
  g.add(tube(pts, 0.14, 'tronco', { seg: 10, radial: 8 }));
  const leafM = new THREE.MeshStandardMaterial({ color: 0x4f7d2d, roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.6, 1, 6), leafM);
    const pos = leaf.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k); pos.setZ(k, -Math.pow((y + 1.3) / 2.6, 2) * 1.2); pos.setX(k, pos.getX(k) * (1 - (y + 1.3) / 3)); }
    leaf.geometry.computeVertexNormals();
    leaf.position.set(0.25, h, 0.05);
    leaf.rotation.set(-0.9, a, 0, 'YXZ');
    leaf.geometry.translate(0, 1.3, 0);
    leaf.castShadow = true;
    g.add(leaf);
  }
  g.position.set(x, 0, z);
  return g;
}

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
  // Leste (do outro lado da rua): academia (rosa salmão/cinza) e hotel (cinza) — volumes genéricos
  g.add(genericBuilding(33.5, 4, 9, 14, 7, 0xe8b9a0, { floors: 1, ry: -Math.PI / 2 }));
  g.add(genericBuilding(33.5, -9, 10, 12, 8, 0x2f3236, { floors: 2, ry: -Math.PI / 2 }));
  g.add(genericBuilding(35, -24, 14, 14, 15, 0xa9adb3, { floors: 4, ry: -Math.PI / 2 }));
  g.add(genericBuilding(36, -42, 14, 16, 9, 0xd8d2c4, { floors: 2, ry: -Math.PI / 2 }));
  // Oeste: comércio (volumes)
  g.add(genericBuilding(-37, 2, 12, 12, 6, 0x2b3a4a, { floors: 1, ry: Math.PI / 2 }));
  g.add(genericBuilding(-37, -14, 12, 14, 7, 0xd9d4ca, { floors: 2, ry: Math.PI / 2 }));
  g.add(genericBuilding(-38, -32, 14, 16, 10, 0xc7c1b5, { floors: 3, ry: Math.PI / 2 }));
  // Norte (fundos do posto): muro e casas
  const wallN = boxB(SITE.lote.x1 - SITE.lote.x0, 2.6, 0.2, 'pintura_cinza_claro', { x: (SITE.lote.x0 + SITE.lote.x1) / 2, z: -18.6 });
  g.add(ctx.collide(wallN));
  g.add(genericBuilding(-6, -27, 22, 14, 6.5, 0xe3ddd0, { floors: 2 }));
  g.add(genericBuilding(10, -28, 12, 14, 4.5, 0xd8c6a5, { floors: 1 }));
  // Sul (outro lado da avenida): muro de gabião, terreno com capim e casas baixas (fotos 05/06)
  const gab = boxB(120, 1.1, 0.8, Msized('gabiao', 120, 1.1, 2.2), { z: AV.calcada2[1] + 0.6 });
  g.add(gab);
  const tall = new THREE.MeshStandardMaterial({ color: 0x7c9a3c, roughness: 1 });
  g.add(boxB(120, 1.3, 6, tall, { z: AV.calcada2[1] + 4.5 }));
  g.add(genericBuilding(-30, 52, 14, 9, 4, 0xf0e1b8, { floors: 1, glass: false }));
  g.add(genericBuilding(-14, 54, 12, 10, 7, 0xeae7e0, { floors: 2 }));
  g.add(genericBuilding(18, 55, 22, 12, 9, 0xd8d8d4, { floors: 3 }));
  g.add(genericBuilding(44, 50, 14, 12, 5, 0xc9b69a, { floors: 1 }));

  // Árvores: canteiro central da avenida e calçadas (fotos 02/05/06)
  const trees = [];
  rand(4242);
  for (let x = -85; x < 85; x += 7 + rand() * 3) {
    if (Math.abs(x - 23) < 5 || Math.abs(x + 24.5) < 5) continue;
    trees.push({ x, z: (AV.canteiro[0] + AV.canteiro[1]) / 2 + (rand() - 0.5) * 1.6, s: 1.0 + rand() * 0.5, rot: rand() * 6, v: Math.floor(rand() * 3) });
  }
  for (let x = -85; x < 85; x += 9 + rand() * 4) {
    if (x > -26 && x < 32) continue;
    trees.push({ x, z: AV.calcada[1] - 0.8, s: 0.9 + rand() * 0.4, rot: rand() * 6, v: Math.floor(rand() * 3) });
  }
  for (let x = -85; x < 85; x += 8 + rand() * 4) trees.push({ x, z: AV.calcada2[0] + 1.2, s: 0.95 + rand() * 0.4, rot: rand() * 6, v: Math.floor(rand() * 3) });
  for (let z = -80; z < 8; z += 10 + rand() * 4) {
    trees.push({ x: RL.calcada2[1] - 1.0, z, s: 0.9 + rand() * 0.3, rot: rand() * 6, v: 1 });
    trees.push({ x: RO.calcada2[1] + 1.0, z, s: 0.9 + rand() * 0.3, rot: rand() * 6, v: 2 });
  }
  g.add(treesInstanced(trees));
  // palmeiras e arbustos no canteiro (fotos 05/06)
  for (const x of [-30, -8, 14, 42]) g.add(palm(x, (AV.canteiro[0] + AV.canteiro[1]) / 2 + 1, 5 + (x % 3)));
  const bushM = new THREE.MeshStandardMaterial({ color: 0x3f6b2a, roughness: 0.9 });
  for (let x = -60; x < 60; x += 6) g.add(sphere(0.7, bushM, { x: x + 2, y: 0.45, z: AV.canteiro[0] + 0.9, sx: 1.2, sy: 0.8, sz: 1, seg: 10 }));

  // Postes, semáforos e placas
  for (let x = -80; x < 80; x += 30) g.add(streetLamp(x, AV.calcada[0] + 0.4, -Math.PI / 2));
  for (let x = -75; x < 80; x += 30) g.add(streetLamp(x, (AV.canteiro[0] + AV.canteiro[1]) / 2, Math.PI / 2));
  const tl1 = trafficLight(RL.calcada[0] + 0.5, AV.calcada[0] + 0.5, Math.PI);
  const tl2 = trafficLight(RL.calcada2[0] + 0.4, AV.calcada[0] + 0.6, 0);
  const tl3 = trafficLight(RO.calcada[0] - 0.5, AV.calcada[0] + 0.5, 0);
  g.add(tl1, tl2, tl3);
  g.add(speedSign(-8, AV.calcada[0] + 0.4, Math.PI));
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
