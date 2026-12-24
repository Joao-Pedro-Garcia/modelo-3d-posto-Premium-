// =============================================================================
// vehicles.js — veículos esportivos procedurais (CRIAÇÃO AUTORIZADA).
// Modelos genéricos, sem marca. A carroceria é uma superfície paramétrica
// P(t, a): t = posição ao longo do comprimento (0 traseira → 1 frente) e a =
// ângulo ao redor da seção (superelipse com fundo plano). Sobre essa mesma
// superfície são gerados, com pequeno afastamento, os elementos que precisam
// acompanhar a lataria: faróis, DRL, lanternas, frisos de portas, saias. As
// caixas de roda são recortadas na própria malha (arco sobre cada roda).
// Rodas: pneu por revolução (banda com sulcos, flancos), aro com tambor,
// raios duplos extrudados e côncavos, porcas, calota central, disco ventilado
// e pinça. Interior: painel, volante com raios, console e bancos com abas.
// Frente = +X local. Lado da portinhola de combustível = +Z (voltado à bomba).
// =============================================================================
import * as THREE from 'three';
import { volanteParado } from '../systems/Cockpit.js';
import { CAB } from '../config/cabines.config.js';
import { montarBocal } from './bocal.js';
import { box, cyl, group, tube, rbox, plane, loft, extrude } from './helpers.js';
import { M, carPaint, emissiveFor } from '../core/Materials.js';
import { signTexture, BOLD_FONT } from '../core/Textures.js';
import { sceneAsset } from '../core/Assets.js';

// Perfis: [t, meia-largura (fração de W/2), y inferior, y superior (capô/tampa)]
const MODELS = {
  gt: {
    L: 4.62, W: 1.95, wb: 2.75, rWheel: 0.34, track: 0.81, spoiler: false,
    body: [[0, 0.86, 0.32, 0.8], [0.04, 0.93, 0.24, 0.88], [0.15, 0.97, 0.2, 0.9], [0.3, 0.97, 0.2, 0.86], [0.5, 0.95, 0.2, 0.84], [0.7, 0.96, 0.2, 0.8], [0.85, 0.94, 0.2, 0.74], [0.95, 0.86, 0.22, 0.64], [1, 0.7, 0.3, 0.5]],
    cabin: [[0.12, 0.72, 0.9], [0.24, 0.76, 1.24], [0.45, 0.78, 1.3], [0.58, 0.77, 1.24], [0.72, 0.7, 0.84]],
  },
  super: {
    L: 4.55, W: 2.03, wb: 2.7, rWheel: 0.35, track: 0.85, spoiler: true,
    body: [[0, 0.9, 0.3, 0.86], [0.05, 0.98, 0.18, 0.92], [0.2, 1.0, 0.16, 0.9], [0.35, 0.99, 0.16, 0.84], [0.55, 0.95, 0.16, 0.76], [0.72, 0.96, 0.16, 0.7], [0.88, 0.92, 0.16, 0.6], [0.96, 0.82, 0.18, 0.5], [1, 0.66, 0.26, 0.4]],
    cabin: [[0.18, 0.62, 0.88], [0.32, 0.7, 1.12], [0.48, 0.72, 1.15], [0.62, 0.68, 0.98], [0.76, 0.6, 0.72]],
  },
  hot: {
    L: 4.25, W: 1.85, wb: 2.62, rWheel: 0.32, track: 0.77, spoiler: true,
    body: [[0, 0.84, 0.32, 0.9], [0.04, 0.9, 0.24, 0.94], [0.15, 0.92, 0.22, 0.92], [0.35, 0.92, 0.22, 0.9], [0.6, 0.91, 0.22, 0.88], [0.78, 0.91, 0.22, 0.84], [0.9, 0.88, 0.24, 0.78], [0.97, 0.8, 0.26, 0.68], [1, 0.68, 0.32, 0.56]],
    cabin: [[0.06, 0.72, 1.0], [0.12, 0.76, 1.36], [0.5, 0.77, 1.42], [0.62, 0.75, 1.34], [0.78, 0.7, 0.92]],
  },
};
// Interpolação dos perfis: cúbica monótona (Fritsch–Carlson). A antiga suavização por
// trecho zerava a inclinação em cada ponto de controle e imprimia "degraus" na lataria
// sob luz rasante; esta é C1 e não ultrapassa os valores dos pontos (o envelope do
// carro — largura e alturas máximas — continua o mesmo).
const _tangents = new WeakMap();
function monoTangents(prof) {
  let T = _tangents.get(prof);
  if (T) return T;
  const n = prof.length, cols = prof[0].length - 1;
  T = [];
  for (let c = 1; c <= cols; c++) {
    const d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((prof[i + 1][c] - prof[i][c]) / (prof[i + 1][0] - prof[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
      if (h > 9) { const k = 3 / Math.sqrt(h); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
    }
    T.push(m);
  }
  _tangents.set(prof, T);
  return T;
}
function interp(prof, t) {
  if (t <= prof[0][0]) return prof[0].slice(1);
  const n = prof.length;
  if (t >= prof[n - 1][0]) return prof[n - 1].slice(1);
  const T = monoTangents(prof);
  let i = 1; while (t > prof[i][0]) i++;
  const a = prof[i - 1], b = prof[i], h = b[0] - a[0], u = (t - a[0]) / h;
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  return a.slice(1).map((v, j) => h00 * v + h10 * h * T[j][i - 1] + h01 * b[j + 1] + h11 * h * T[j][i]);
}

// ---------------------------------------------------- superfície paramétrica
// section(t) → [hw, y0, y1]; ponto da seção no ângulo a (0 = lado +Z, π/2 = topo)
function makeSurface(L, section, { exp = 3.6, expTop = exp, expLow = exp, bottomFlat = true, arches = null } = {}) {
  const v = new THREE.Vector3();
  return (t, a, off = 0, out = v) => {
    const [hw, y0, y1] = section(t);
    const cy = (y0 + y1) / 2, ry = (y1 - y0) / 2;
    const c = Math.cos(a), s = Math.sin(a);
    // quadrantes com expoentes próprios: topo com coroa suave (capô, tampa e ombro),
    // metade de baixo com flanco quase vertical — o encontro dos dois é a linha de ombro
    const e = s >= 0 ? expTop : expLow;
    let yy = Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * ry + cy;
    if (bottomFlat && s < 0) yy = cy - ry * Math.pow(Math.abs(s), 0.35);
    let zz = Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * hw;
    if (off) { const nz = zz / Math.max(hw, 1e-3), ny = (yy - cy) / Math.max(ry, 1e-3), l = Math.hypot(nz, ny) || 1; zz += (nz / l) * off; yy += (ny / l) * off; }
    const x = -L / 2 + t * L;
    // caixas de roda: rebaixa os vértices laterais para dentro do arco
    if (arches) for (const ar of arches) {
      const dx = x - ar.x;
      if (Math.abs(dx) >= ar.R) continue;
      const ya = ar.y + Math.sqrt(ar.R * ar.R - dx * dx);
      if (yy >= ya) continue;
      const az = Math.abs(zz);
      const w = THREE.MathUtils.smoothstep(az, ar.zIn, ar.zIn + 0.07);
      yy += (ya - yy) * w;
    }
    return out.set(x, yy, zz);
  };
}
// malha (grade) da superfície em [t0,t1] × [a0,a1]
function surfGeo(P, t0, t1, a0, a1, nt, na, off = 0, closeA = false, skip = null) {
  const pos = [], uv = [], idx = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= nt; i++) for (let j = 0; j <= na; j++) {
    const t = t0 + (t1 - t0) * (i / nt), a = a0 + (a1 - a0) * (j / na);
    P(t, a, off, p); pos.push(p.x, p.y, p.z); uv.push(i / nt, j / na);
  }
  for (let i = 0; i < nt; i++) for (let j = 0; j < na; j++) {
    if (skip && skip(t0 + (t1 - t0) * ((i + 0.5) / nt), a0 + (a1 - a0) * ((j + 0.5) / na))) continue;
    const a = i * (na + 1) + j, b = a + na + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  void closeA;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// tampa plana (frente/traseira) da superfície
function capGeo(P, t, n, flip) {
  const pos = [], idx = [];
  const p = new THREE.Vector3(); let cx = 0, cy = 0, cz = 0;
  for (let j = 0; j < n; j++) { P(t, (j / n) * Math.PI * 2, 0, p); pos.push(p.x, p.y, p.z); cx += p.x; cy += p.y; cz += p.z; }
  pos.push(cx / n, cy / n, cz / n);
  for (let j = 0; j < n; j++) flip ? idx.push(n, (j + 1) % n, j) : idx.push(n, j, (j + 1) % n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ----------------------------------------------------------------- rodas ---
let _tread;
function treadTex() {
  if (_tread) return _tread;
  _tread = signTexture('pneu_banda', 64, 256, (c, w, h) => {
    c.fillStyle = '#1b1b1b'; c.fillRect(0, 0, w, h);
    // u = ao redor, v = ao longo do perfil (flanco → banda → flanco)
    c.fillStyle = '#0c0c0c';
    for (const v of [0.42, 0.5, 0.58]) c.fillRect(0, v * h - 2, w, 4);               // sulcos circunferenciais
    for (let x = 0; x < w; x += 6) { c.fillRect(x, 0.36 * h, 2, 0.05 * h); c.fillRect(x + 3, 0.6 * h, 2, 0.05 * h); } // lamelas
    c.fillStyle = '#242424'; c.fillRect(0, 0.12 * h, w, 3); c.fillRect(0, 0.86 * h, w, 3); // frisos do flanco
  });
  _tread.wrapS = THREE.RepeatWrapping; _tread.repeat.set(14, 1);
  return _tread;
}
function wheel(r, width, rimColor = 0x2b2d30, caliperColor = 0xd61f1f) {
  const g = group('roda');
  const root = g;   // pinça fica fixa; o resto vai para o grupo que gira
  const spin = group('roda_gira'); root.add(spin);
  const W = width, rr = r * 0.7;
  // pneu: perfil revolvido (eixo Z após rotação)
  const prof = [[rr, -W / 2 + 0.012], [rr + 0.012, -W / 2], [r - 0.035, -W / 2 - 0.006], [r - 0.01, -W / 2 + 0.02], [r, -W / 2 + 0.05], [r, W / 2 - 0.05], [r - 0.01, W / 2 - 0.02], [r - 0.035, W / 2 + 0.006], [rr + 0.012, W / 2], [rr, W / 2 - 0.012]];
  const tg = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 40);
  tg.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: treadTex(), color: 0xffffff, roughness: 0.88, side: THREE.DoubleSide }));
  tire.castShadow = true; spin.add(tire);
  // gravação genérica no flanco externo (medida e inscrições técnicas, sem marca): texto em
  // coordenadas polares num anel, levemente em relevo sobre a borracha
  {
    const ri = r - 0.066, ro = r - 0.034;
    const tex = signTexture('flanco_pneu', 512, 512, (c, w) => {
      c.clearRect(0, 0, w, w); c.fillStyle = '#ffffff'; c.font = '700 22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const R = (w / 2) * ((ri + ro) / 2) / ro, txt = '205/55 R17 91V   TUBELESS   RADIAL   M+S   ';
      for (const off of [0, Math.PI]) {
        let a = off;
        for (const ch of txt) { c.save(); c.translate(w / 2 + Math.cos(a) * R, w / 2 - Math.sin(a) * R); c.rotate(-a + Math.PI / 2); c.fillText(ch, 0, 0); c.restore(); a -= 0.034; }
      }
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(ri, ro, 48, 1), new THREE.MeshStandardMaterial({ color: 0x3c3c3e, alphaMap: tex, transparent: true, alphaTest: 0.4, roughness: 0.85 }));
    ring.position.z = W / 2 + 0.0062; g.add(ring);
  }
  const rimM = new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.9, roughness: 0.22, side: THREE.DoubleSide });
  // tambor e aba do aro
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rr - 0.004, rr - 0.004, W * 0.92, 32, 1, true), rimM);
  barrel.rotation.x = Math.PI / 2; spin.add(barrel);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.008, 6, 40), rimM); lip.position.z = W * 0.44; spin.add(lip);
  // raios duplos (5×2), côncavos
  const spokeShape = [[0.0, -0.022], [rr - 0.09, -0.015], [rr - 0.05, -0.02], [rr - 0.05, 0.02], [rr - 0.09, 0.015], [0.0, 0.022]];
  for (let i = 0; i < 5; i++) for (const off of [-0.16, 0.16]) {
    const sp = extrude(spokeShape, 0.016, rimM, { curveSeg: 2, bevel: 0.0035, bevelSeg: 2 });   // raio com arestas boleadas
    const p = sp.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k); p.setZ(k, p.getZ(k) + 0.03 * (1 - x / rr)); }
    sp.geometry.computeVertexNormals();
    const piv = group(); piv.rotation.z = (i / 5) * Math.PI * 2 + off; piv.position.z = W * 0.34;
    sp.position.x = 0.035; piv.add(sp); spin.add(piv);
  }
  // cubo, porcas e calota
  const hub = cyl(0.065, 0.075, 0.05, rimM, { z: W * 0.38, seg: 20 }); hub.rotation.x = Math.PI / 2; spin.add(hub);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const nut = cyl(0.009, 0.009, 0.02, 'cromado', { x: Math.cos(a) * 0.048, y: Math.sin(a) * 0.048, z: W * 0.41, seg: 6, shadow: false }); nut.rotation.x = Math.PI / 2; spin.add(nut);
  }
  const capC = cyl(0.028, 0.028, 0.012, new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.5, roughness: 0.3 }), { z: W * 0.415, seg: 18, shadow: false }); capC.rotation.x = Math.PI / 2; spin.add(capC);
  // disco de freio ventilado (com furos) e pinça em arco
  const discTex = signTexture('disco_freio2', 256, 256, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    // pista de frenagem com marcas circulares de uso
    c.fillStyle = '#8f9397'; c.fillRect(0, 0, w, h);
    for (let r = 56; r < 126; r += 2) { c.strokeStyle = `rgba(${r % 6 ? '255,255,255' : '0,0,0'},${0.05 + (r % 7) * 0.006})`; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); }
    // furos escalonados e ranhuras curvas
    c.fillStyle = '#26282a';
    for (let k = 0; k < 3; k++) for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + k * 0.12, rr2 = 70 + k * 18; c.beginPath(); c.arc(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2, 3.4, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(30,30,32,0.8)'; c.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.17; c.beginPath(); c.arc(cx, cy, 98, a, a + 0.35); c.stroke(); }
    // chapéu (centro) e borda externa escurecida
    c.fillStyle = '#4b4e51'; c.beginPath(); c.arc(cx, cy, 50, 0, 7); c.fill();
    c.fillStyle = '#2c2e30'; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; c.beginPath(); c.arc(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 5, 0, 7); c.fill(); }
    c.strokeStyle = '#5e6266'; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, 125, 0, 7); c.stroke();
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(rr - 0.03, 32), new THREE.MeshStandardMaterial({ map: discTex, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide }));
  disc.position.z = W * 0.08; spin.add(disc);
  const cs = new THREE.Shape();
  const r0 = rr - 0.085, r1 = rr - 0.025, a0 = 2.2, a1 = 2.95;
  cs.absarc(0, 0, r1, a0, a1, false); cs.absarc(0, 0, r0, a1, a0, true); cs.closePath();
  const cal = new THREE.Mesh(new THREE.ExtrudeGeometry(cs, { depth: 0.07, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.35 }));
  cal.position.z = W * 0.02; root.add(cal);
  root.userData.spin = spin;
  return g;
}

export function veiculo(d, ctx) {
  const spec = MODELS[d.dims.modelo] || MODELS.gt;
  const pronto = sceneAsset('carro_' + (d.dims.glb || d.posicao || 0));
  if (pronto) return veiculoPronto(d, ctx, spec, pronto);
  const { L, W, wb, rWheel, track } = spec;
  const g = group('veiculo');
  const paint = carPaint(d.dims.cor ?? 0xc00000, { metallic: d.dims.cor !== 0xe8e9ea });
  const hwMax = W / 2;
  const wheelX = [wb / 2 + 0.02, -wb / 2 - 0.05];
  const arches = [];
  for (const x of wheelX) arches.push({ x, y: rWheel, R: rWheel + 0.06, zIn: track - 0.2 });
  // pontas arredondadas: nos últimos 7,5 % do comprimento a seção estreita em quarto de elipse
  // (para-choques com quina viva viravam uma "tampa" chapada). O comprimento não muda.
  const ROUND = 0.075;
  const endK = (t) => { const u = t < ROUND ? (ROUND - t) / ROUND : t > 1 - ROUND ? (t - 1 + ROUND) / ROUND : 0; return Math.sqrt(1 - u * u); };
  const bodySec = (t) => {
    const [hw, y0, y1] = interp(spec.body, t), k = endK(t);
    const cy = (y0 + y1) / 2, ry = (y1 - y0) / 2, kh = 0.92 + 0.08 * k, kw = 0.56 + 0.44 * k;
    return [hw * hwMax * kw, cy - ry * kh, cy + ry * kh];
  };
  const P = makeSurface(L, bodySec, { expTop: 3.1, expLow: 5.5, arches });
  const Pn = makeSurface(L, bodySec, { expTop: 3.1, expLow: 5.5 }); // sem recorte (elementos altos)
  // ---------------- carroceria
  // a tampa do casco sob a cabine é aberta (fica sob o vidro): de dentro do carro aparecem
  // painel, volante e bancos em vez de um "piso" pintado na altura da cintura
  const cab0 = spec.cabin[0][0], cab1 = spec.cabin[spec.cabin.length - 1][0];
  const holeT0 = cab0 + 0.05, holeT1 = cab1 - 0.3 / L - 0.01;
  const bodyGeo = surfGeo(P, 0, 1, 0, Math.PI * 2, 110, 48, 0, false, (t, a) => t > holeT0 && t < holeT1 && a > 1.0 && a < Math.PI - 1.0);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  g.add(new THREE.Mesh(capGeo(P, 0, 48, false), paint), new THREE.Mesh(capGeo(P, 1, 48, true), paint));
  // ---------------- cabine (vidros) + teto pintado + colunas
  const c0 = spec.cabin[0][0], c1 = spec.cabin[spec.cabin.length - 1][0];
  // vidro automotivo com película: escuro, reflexivo; interior visível só de perto
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x070b0e, metalness: 0.25, roughness: 0.02, transparent: true, opacity: 0.92, envMapIntensity: 2.2, clearcoat: 1, depthWrite: false });
  const cabSec = (t) => { const [hw, y1] = interp(spec.cabin, t); const [, , by] = interp(spec.body, t); return [hw * hwMax, by - 0.12, y1]; };
  const C = makeSurface(L, cabSec, { exp: 2.6 });
  const cab = new THREE.Mesh(surfGeo(C, c0, c1, -0.7, Math.PI + 0.7, 48, 34), glassM);
  cab.renderOrder = 2; g.add(cab);
  const rt0 = c0 + (c1 - c0) * 0.22, rt1 = c0 + (c1 - c0) * 0.72;
  // teto pintado até a linha das janelas (antes era uma faixa estreita e sobrava vidro)
  const roof = new THREE.Mesh(surfGeo(C, rt0, rt1, 0.4, Math.PI - 0.4, 24, 22, 0.006), paint);
  roof.castShadow = true; g.add(roof);
  // colunas A/B/C (preto brilhante) e moldura das janelas sobre o vidro
  const trimM = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.18, metalness: 0.3 });
  const tA0 = rt1, tA1 = c1 - 0.01, tB = c0 + (c1 - c0) * 0.5, tC0 = c0 + 0.01, tC1 = rt0;
  for (const [a0, a1] of [[0.02, 1.0], [Math.PI - 1.0, Math.PI - 0.02]]) {
    const L_ = a0 < 1;
    g.add(new THREE.Mesh(surfGeo(C, tB - 0.008, tB + 0.008, L_ ? -0.6 : Math.PI - 0.42, L_ ? 0.42 : Math.PI + 0.6, 1, 10, 0.004), trimM));
    // colunas A (laterais do para-brisa) e C (laterais do vidro traseiro), pintadas
    g.add(new THREE.Mesh(surfGeo(C, tA0, tA1, L_ ? 0.22 : Math.PI - 0.62, L_ ? 0.62 : Math.PI - 0.22, 10, 4, 0.005), paint));
    g.add(new THREE.Mesh(surfGeo(C, tC0, tC1, L_ ? 0.18 : Math.PI - 0.62, L_ ? 0.62 : Math.PI - 0.18, 10, 4, 0.005), paint));
    // linha de cintura mais alta (≈ 8 cm): a parte de baixo do vidro lateral vira
    // lataria pintada, com friso preto na nova borda — janelas com ~1/3 da altura do carro
    g.add(new THREE.Mesh(surfGeo(C, c0 + 0.004, c1 - 0.004, L_ ? -0.7 : Math.PI + 0.28, L_ ? -0.28 : Math.PI + 0.7, 40, 6, 0.0045), paint));
    g.add(new THREE.Mesh(surfGeo(C, c0 + 0.006, c1 - 0.006, L_ ? -0.295 : Math.PI + 0.265, L_ ? -0.265 : Math.PI + 0.295, 40, 1, 0.0058), trimM));
    // friso preto brilhante contornando a janela lateral (borda do teto)
    g.add(new THREE.Mesh(surfGeo(C, tC1 - 0.01, tA0 + 0.01, L_ ? 0.385 : Math.PI - 0.415, L_ ? 0.415 : Math.PI - 0.385, 16, 1, 0.0065), trimM));
  }
  // ---------------- caixas de roda (forro escuro) e rodas
  const archM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9, side: THREE.DoubleSide });
  const wheels = [];
  for (const x of wheelX) for (const sz of [-1, 1]) {
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(rWheel + 0.055, rWheel + 0.055, 0.34, 24, 1, true, Math.PI / 2, Math.PI), archM);
    liner.rotation.x = Math.PI / 2; liner.position.set(x, rWheel, sz * (track - 0.02)); g.add(liner);
    const wh = wheel(rWheel, 0.25, d.dims.cor === 0x0d0f12 ? 0x9a9da1 : 0x2b2d30, d.dims.modelo === 'super' ? 0xf2c200 : 0xd61f1f);
    wh.position.set(x, rWheel, sz * track);
    if (sz < 0) wh.rotation.y = Math.PI;
    wh.userData.noMerge = true; wh.userData.side = sz; wh.userData.front = x === Math.max(...wheelX);
    g.add(wh); wheels.push(wh);
  }
  // ---------------- faróis, DRL e lanternas (acompanham a lataria)
  const front = L / 2, rear = -L / 2;
  const hlTex = headlightTex(), tlTex = taillightTex();
  const headM = new THREE.MeshPhysicalMaterial({ map: hlTex, color: 0xffffff, emissive: 0xfff6e0, emissiveMap: hlTex, emissiveIntensity: 0.0, roughness: 0.05, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.02 });
  headM.userData.nightGlow = 3;
  const drlM = emissiveFor('drl', 0xeaf4ff, 2.5);
  const tailM = new THREE.MeshPhysicalMaterial({ map: tlTex, color: 0xffffff, emissive: 0xff1010, emissiveMap: tlTex, emissiveIntensity: 0.25, roughness: 0.1, clearcoat: 1 });
  const blackM = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.55 });
  for (const [a0, a1] of [[0.3, 0.78], [Math.PI - 0.78, Math.PI - 0.3]]) {
    g.add(new THREE.Mesh(surfGeo(Pn, 0.925, 0.985, a0, a1, 6, 8, 0.004), headM));
    const am = (a0 + a1) / 2, dA = a0 < 1 ? -0.06 : 0.06;
    g.add(new THREE.Mesh(surfGeo(Pn, 0.92, 0.975, am + dA - 0.03, am + dA + 0.03, 6, 2, 0.007), drlM));
    g.add(new THREE.Mesh(surfGeo(Pn, 0.004, 0.06, a0 + (a0 < 1 ? 0.12 : 0), a1 - (a0 < 1 ? 0 : 0.12), 5, 8, 0.004), tailM));
    // saia lateral preta (entre as rodas) e frisos de portas
    const sa0 = a0 < 1 ? -0.85 : Math.PI + 0.55, sa1 = a0 < 1 ? -0.55 : Math.PI + 0.85;
    g.add(new THREE.Mesh(surfGeo(P, 0.24, 0.76, sa0, sa1, 30, 3, 0.006), blackM));
    for (const tD of [c0 + 0.03, c1 - 0.05]) g.add(new THREE.Mesh(surfGeo(P, tD - 0.0018, tD + 0.0018, a0 < 1 ? -0.5 : Math.PI - 1.15, a0 < 1 ? 1.15 : Math.PI + 0.5, 1, 14, 0.0025), blackM));
  }
  const [rhw, , rTop] = interp(spec.body, 0.02);
  const hwAt = (t) => bodySec(t)[0];   // meia-largura real (com as pontas arredondadas)
  g.add(rbox(0.04, 0.045, hwAt(0.004) * 1.7, 0.015, tailM, { x: rear + 0.02, y: rTop - 0.13 }));
  // lentes de projetor nos faróis (anel cromado + lente bombeada) e faróis de neblina no
  // para-choque: cada peça orientada pela normal da lataria naquele ponto
  {
    const lensM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 0.6, thickness: 0.01, clearcoat: 1, emissive: 0xfff4dc, emissiveIntensity: 0 });
    lensM.userData.nightGlow = 2.5;
    const chromeM = M('cromado');
    const place = (mesh, t, a, off) => {
      const p0 = Pn(t, a, off, new THREE.Vector3()), p1 = Pn(t, a, off + 0.05, new THREE.Vector3());
      mesh.position.copy(p0); mesh.lookAt(p0.clone().add(p1.sub(p0))); g.add(mesh);
    };
    for (const [a0, a1] of [[0.3, 0.78], [Math.PI - 0.78, Math.PI - 0.3]]) {
      const am = (a0 + a1) / 2;
      for (const [t, da] of [[0.947, 0.07], [0.962, -0.07]]) {
        place(new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0035, 6, 20), chromeM), t, am + (a0 < 1 ? da : -da), 0.006);
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lensM);
        lens.rotation.x = Math.PI / 2; lens.scale.set(1, 0.45, 1);
        const holder = group(); holder.add(lens); place(holder, t, am + (a0 < 1 ? da : -da), 0.005);
      }
      // farol de neblina: aro preto + lente, na quina baixa do para-choque
      const fa = a0 < 1 ? -0.42 : Math.PI + 0.42;
      place(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 22), blackM), 0.982, fa, 0.004);
      const fl = new THREE.Mesh(new THREE.CircleGeometry(0.027, 20), lensM); place(fl, 0.982, fa, 0.005);
    }
  }
  // grade/entrada de ar dianteira (colmeia) e splitter
  const honey = signTexture('grade_colmeia', 128, 64, (c, w, h) => {
    c.fillStyle = '#050505'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2a2a'; c.lineWidth = 1.5;
    for (let y = 0; y < h + 8; y += 8) for (let x = 0; x < w + 8; x += 10) { const ox = (y / 8) % 2 ? 5 : 0; c.beginPath(); for (let k = 0; k < 6; k++) { const an = k * Math.PI / 3; c.lineTo(x + ox + Math.cos(an) * 4, y + Math.sin(an) * 4); } c.closePath(); c.stroke(); }
  });
  const [fhw, fy0, fy1] = interp(spec.body, 1);
  const grille = rbox(0.03, (fy1 - fy0) * 0.62, hwAt(0.996) * 1.5, 0.02, new THREE.MeshStandardMaterial({ map: honey, roughness: 0.6 }), { x: front - 0.005, y: fy0 + (fy1 - fy0) * 0.38 });
  g.add(grille);
  g.add(rbox(0.18, 0.025, hwAt(0.985) * 1.9, 0.01, blackM, { x: front - 0.06, y: fy0 - 0.03 }));
  // difusor e escapamentos
  const difW = hwAt(0.022) * 1.6;
  g.add(rbox(0.22, 0.1, difW, 0.02, blackM, { x: rear + 0.1, y: 0.3 }));
  for (let k = 0; k < 4; k++) {   // aletas com perfil em rampa (altas atrás, somem para a frente)
    const fin = extrude([[-0.06, -0.04], [0.06, -0.04], [0.06, -0.025], [-0.05, 0.04], [-0.06, 0.04]], 0.006, blackM, { bevel: 0.0015, bevelSeg: 1, x: rear + 0.1, y: 0.27, z: (-0.45 + k * 0.3) * Math.min(1, difW / 1.2) });
    fin.castShadow = false; g.add(fin);
  }
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfd2d6, metalness: 1, roughness: 0.15, side: THREE.DoubleSide }));
    const exZ = s * (0.35 + k * 0.11) * Math.min(1, (difW / 2 - 0.06) / 0.57);
    ex.rotation.z = Math.PI / 2; ex.position.set(rear + 0.03, 0.3, exZ); g.add(ex);
    const inner = cyl(0.04, 0.04, 0.01, blackM, { x: rear + 0.06, y: 0.3, z: exZ, seg: 14, shadow: false }); inner.rotation.z = Math.PI / 2; g.add(inner);
  }
  // placa (Mercosul genérica)
  const plateTex = signTexture('placa_' + d.id, 256, 84, (c, Wd, Hh) => { c.fillStyle = '#fff'; c.fillRect(0, 0, Wd, Hh); c.fillStyle = '#1b3f9a'; c.fillRect(0, 0, Wd, 18); c.fillStyle = '#fff'; c.font = '700 12px sans-serif'; c.fillText('BRASIL', 100, 14); c.fillStyle = '#111'; c.font = `800 44px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText(`PST${d.posicao || 0}A${10 + (d.posicao || 0) * 7}`, Wd / 2, 70); });
  for (const [x, ry] of [[front + 0.012, Math.PI / 2], [rear - 0.012, -Math.PI / 2]]) {
    g.add(plane(0.4, 0.13, new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 }), { x, y: x > 0 ? fy0 + 0.06 : 0.5, ry }));
    // moldura plástica preta da placa (rente à placa, sem avançar)
    const fx = x > 0 ? x - 0.0075 : x + 0.0075;   // atrás do plano da placa (sem disputa de profundidade)
    g.add(rbox(0.006, 0.15, 0.42, 0.002, blackM, { x: fx, y: x > 0 ? fy0 + 0.06 : 0.5 }));
  }
  // retrovisores: haste, carcaça arredondada e espelho
  const tm = c1 - 0.03, [mhw, , mTop] = interp(spec.body, tm);
  const mirM = new THREE.MeshStandardMaterial({ color: 0xbfc6cc, metalness: 1, roughness: 0.05 });
  for (const s of [-1, 1]) {
    const mz = s * (mhw * hwMax + 0.1), mx = -L / 2 + tm * L;
    // haste (eixo Z, da porta para fora)
    g.add(loft([[0, 0.03, 0.018], [s * 0.07, 0.022, 0.014]], paint, { axis: 'z', radial: 8, sub: 1, x: mx + 0.03, y: mTop + 0.07, z: s * (mhw * hwMax - 0.01) }));
    const shell = loft([[-0.075, 0.02, 0.03, 0, 0], [-0.03, 0.05, 0.045, 0, 0], [0.02, 0.06, 0.05, 0, 0], [0.05, 0.055, 0.045, 0, 0], [0.06, 0.03, 0.025, 0, 0]], paint, { axis: 'x', radial: 14, sub: 2 });
    // eixo x da seção: largura (rx) na direção Z, altura (rz) em Y
    shell.position.set(mx, mTop + 0.09, mz); g.add(shell);
    const glassMir = new THREE.Mesh(new THREE.CircleGeometry(0.048, 18), mirM); glassMir.scale.set(1, 0.8, 1); glassMir.position.set(mx - 0.077, mTop + 0.09, mz); glassMir.rotation.y = -Math.PI / 2; g.add(glassMir);
    // pisca em LED na borda externa da carcaça (âmbar)
    const led = rbox(0.07, 0.007, 0.008, 0.003, emissiveFor('pisca_espelho', 0xffa21a, 0.4), { x: mx + 0.005, y: mTop + 0.075, z: mz + s * 0.053, shadow: false }); g.add(led);
  }
  // vincos (frestas) do capô e da tampa traseira: transversais junto ao para-brisa/vidro
  // traseiro e longitudinais ao longo dos para-lamas — sobre a própria lataria
  const gapM = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.6 });
  const hoodT = Math.min(0.995, c1 + 0.018), trunkT = Math.max(0.005, c0 - 0.03);
  g.add(new THREE.Mesh(surfGeo(Pn, hoodT - 0.0016, hoodT + 0.0016, 0.42, Math.PI - 0.42, 1, 18, 0.0025), gapM));
  g.add(new THREE.Mesh(surfGeo(Pn, trunkT - 0.0016, trunkT + 0.0016, 0.42, Math.PI - 0.42, 1, 18, 0.0025), gapM));
  for (const a of [0.42, Math.PI - 0.42]) {
    g.add(new THREE.Mesh(surfGeo(Pn, hoodT, 0.975, a - 0.004, a + 0.004, 16, 1, 0.0025), gapM));
    g.add(new THREE.Mesh(surfGeo(Pn, 0.03, trunkT, a - 0.004, a + 0.004, 8, 1, 0.0025), gapM));
  }
  // palhetas do limpador sobre o para-brisa (braço + palheta de borracha)
  const wipM = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.5, metalness: 0.2 });
  for (const [aBase, aTip] of [[1.0, 1.75], [1.62, 2.3]]) {
    const pts = []; for (let k = 0; k <= 6; k++) { const a = aBase + (aTip - aBase) * (k / 6), t = c1 - 0.03 - 0.035 * Math.sin((k / 6) * Math.PI * 0.5); const q = C(t, a, 0.012, new THREE.Vector3()); pts.push([q.x, q.y, q.z]); }
    g.add(tube(pts, 0.006, wipM, { seg: 12, radial: 5, shadow: false }));
  }
  // antena tipo barbatana no fim do teto e 3ª luz de freio no alto do vidro traseiro
  { const q = C(rt0 + 0.015, Math.PI / 2, 0.006, new THREE.Vector3());
    const fin = extrude([[-0.07, 0], [0.06, 0], [0.03, 0.05], [-0.01, 0.06]], 0.035, paint, { bevel: 0.006, bevelSeg: 2, curveSeg: 3 });
    // não pode passar da altura máxima original do teto (o carro não muda de tamanho)
    const roofMax = Math.max(...spec.cabin.map((r) => r[2]));
    const room = Math.max(0.012, roofMax - (q.y - 0.006) - 0.002);
    fin.scale.y = Math.min(1, room / 0.066);
    fin.position.set(q.x, q.y - 0.006 + 0.006 * fin.scale.y, q.z); g.add(fin);
    const qb = C(c0 + (rt0 - c0) * 0.35, Math.PI / 2, 0.006, new THREE.Vector3());
    g.add(rbox(0.02, 0.018, 0.34, 0.006, tailM, { x: qb.x, y: qb.y - 0.01, z: qb.z })); }
  // maçanetas embutidas
  const tDoor = (c0 + c1) / 2;
  for (const [a0, a1] of [[0.18, 0.26], [Math.PI - 0.26, Math.PI - 0.18]]) g.add(new THREE.Mesh(surfGeo(P, tDoor - 0.09, tDoor - 0.06, a0, a1, 2, 2, 0.004), M('cromado')));
  // aerofólio
  if (spec.spoiler) {
    const sx = rear + 0.25, [, , sTop] = interp(spec.body, 0.06);
    const wingM = d.dims.modelo === 'hot' ? paint : new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.3 });
    const wing = extrude([[-0.14, 0], [0.12, 0.015], [0.14, 0.03], [-0.1, 0.035], [-0.14, 0.02]], W * 0.88, wingM, { y: sTop + 0.17, x: sx, curveSeg: 2 });
    g.add(wing);
    for (const s of [-1, 1]) {
      // suporte em pescoço de cisne (perfil afinado e boleado) e placa lateral recortada
      const post = extrude([[-0.06, 0], [0.06, 0], [0.035, 0.09], [0.02, 0.18], [-0.02, 0.18], [-0.045, 0.09]], 0.02, 'metal_preto', { bevel: 0.004, bevelSeg: 2, curveSeg: 3, x: sx, y: sTop, z: s * 0.55 });
      g.add(post);
      g.add(extrude([[-0.15, -0.035], [0.13, -0.05], [0.16, 0.02], [0.1, 0.05], [-0.14, 0.045]], 0.008, wingM, { bevel: 0.002, bevelSeg: 1, curveSeg: 3, x: sx, y: sTop + 0.2, z: s * W * 0.44 }));
    }
  }
  // ---------------- interior (visível pelos vidros)
  const intM = new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.65 });
  const seatM = new THREE.MeshStandardMaterial({ color: d.dims.modelo === 'super' ? 0x8a1d12 : 0x1f1f22, roughness: 0.55 });
  const stitchM = new THREE.MeshStandardMaterial({ color: d.dims.modelo === 'super' ? 0x1a1a1a : 0x8a1d12, roughness: 0.6 });
  const tSeat = c0 + (c1 - c0) * 0.42, sxp = -L / 2 + tSeat * L;
  for (const s of [-1, 1]) {
    const z = s * 0.38;
    g.add(rbox(0.5, 0.1, 0.44, 0.04, seatM, { x: sxp, y: 0.42, z }));                        // assento
    for (const b of [-1, 1]) g.add(rbox(0.46, 0.08, 0.07, 0.03, seatM, { x: sxp, y: 0.47, z: z + b * 0.2 })); // abas laterais
    const back = group(); back.position.set(sxp - 0.24, 0.47, z); back.rotation.z = 0.24; g.add(back);
    back.add(rbox(0.1, 0.6, 0.44, 0.04, seatM, { y: 0.3 }));
    for (const b of [-1, 1]) back.add(rbox(0.12, 0.5, 0.07, 0.03, seatM, { x: 0.03, y: 0.27, z: b * 0.2 }));
    back.add(rbox(0.09, 0.16, 0.26, 0.04, seatM, { y: 0.68 }));                             // encosto de cabeça
    back.add(box(0.005, 0.5, 0.012, stitchM, { x: 0.052, y: 0.3, shadow: false }));
  }
  // forro interno: painéis das portas e piso (vistos de dentro ao dirigir)
  const linerM = new THREE.MeshStandardMaterial({ color: 0x1c1c1f, roughness: 0.8, side: THREE.DoubleSide });
  for (const [a0, a1] of [[-1.45, 1.02], [Math.PI - 1.02, Math.PI + 1.45]]) g.add(new THREE.Mesh(surfGeo(P, holeT0 - 0.01, holeT1 + 0.01, a0, a1, 24, 10, -0.035), linerM));
  g.add(rbox((holeT1 - holeT0) * L, 0.025, W * 0.78, 0.01, M('borracha'), { x: -L / 2 + (holeT0 + holeT1) / 2 * L, y: 0.27 }));
  // parede corta-fogo sob o painel (fecha a vista das rodas dianteiras pelo vão dos pés)
  g.add(rbox(0.03, 0.56, W * 0.8, 0.012, linerM, { x: -L / 2 + holeT1 * L + 0.06, y: 0.56 }));
  // painel com contorno curvo, console central e alavanca
  const dashX = -L / 2 + c1 * L - 0.3;
  // largura do painel limitada à cabine (antes passava ~10 cm de cada lado e aparecia por fora)
  const dw = Math.min(W * 0.42, interp(spec.cabin, (dashX + L / 2) / L)[0] * hwMax * 0.9);
  g.add(loft([[-dw, 0.2, 0.08, 0, 0.8, 3], [-dw * 0.72, 0.22, 0.1, 0, 0.82, 3], [0, 0.24, 0.11, -0.02, 0.83, 3], [dw * 0.72, 0.22, 0.1, 0, 0.82, 3], [dw, 0.2, 0.08, 0, 0.8, 3]], intM, { axis: 'z', radial: 14, sub: 2, x: dashX }));
  g.add(rbox(0.6, 0.18, 0.2, 0.04, intM, { x: sxp + 0.15, y: 0.5 }));
  g.add(cyl(0.012, 0.012, 0.12, 'cromado', { x: sxp + 0.3, y: 0.64, seg: 8, shadow: false }));
  // volante (aro, 3 raios, cubo) do lado esquerdo (motorista: -Z)
  const sw = group('volante'); sw.position.set(dashX - 0.2, 0.86, -0.38); sw.rotation.z = 0.45;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.018, 8, 32), intM); rim.rotation.y = Math.PI / 2; sw.add(rim);
  for (const a of [0, Math.PI * 0.65, -Math.PI * 0.65]) { const sp = box(0.02, 0.16, 0.028, intM, { shadow: false }); const pv = group(); pv.rotation.x = a + Math.PI; sp.position.y = 0.08; pv.add(sp); sw.add(pv); }
  const hubSW = cyl(0.05, 0.05, 0.04, intM, { seg: 16, shadow: false }); hubSW.rotation.z = Math.PI / 2; sw.add(hubSW);
  sw.userData.noMerge = true;
  g.add(sw);
  // quadro digital ao vivo (velocidade/marcha/giro),
  // saídas de ar, tela central e pedais — para a vista de dentro ao dirigir
  const clCan = document.createElement('canvas'); clCan.width = 512; clCan.height = 192;
  const clTex = new THREE.CanvasTexture(clCan); clTex.colorSpace = THREE.SRGBColorSpace;
  const clM = new THREE.MeshBasicMaterial({ map: clTex, toneMapped: false });
  const cluster = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1125), clM);
  cluster.rotation.y = -Math.PI / 2; cluster.rotateX(-0.45); cluster.position.set(dashX - 0.17, 0.955, -0.38);
  cluster.userData.noMerge = true; g.add(cluster);
  const drawCluster = (kmh = 0, gear = 'N', rpm = 0.12) => {
    const c = clCan.getContext('2d');
    c.fillStyle = '#05070a'; c.fillRect(0, 0, 512, 192);
    const dial = (cx, val, max, label, col) => {
      c.lineWidth = 9; c.strokeStyle = '#1b2430'; c.beginPath(); c.arc(cx, 104, 72, Math.PI * 0.75, Math.PI * 2.25); c.stroke();
      c.strokeStyle = col; c.beginPath(); c.arc(cx, 104, 72, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * Math.min(1, val / max))); c.stroke();
      c.fillStyle = '#9fb3c8'; c.font = '600 15px sans-serif'; c.textAlign = 'center'; c.fillText(label, cx, 178);
    };
    dial(96, kmh, 160, 'km/h', '#3fb6ff'); dial(416, rpm, 1, 'x1000 rpm', rpm > 0.85 ? '#ff4040' : '#ffb020');
    c.fillStyle = '#fff'; c.font = '800 54px sans-serif'; c.textAlign = 'center'; c.fillText(String(Math.round(kmh)), 96, 120);
    c.font = '800 34px sans-serif'; c.fillText(String(Math.round(rpm * 7)), 416, 118);
    c.fillStyle = '#fbce07'; c.font = '800 76px sans-serif'; c.fillText(gear, 256, 118);
    c.fillStyle = '#7d8a99'; c.font = '600 15px sans-serif'; c.fillText('MARCHA', 256, 150);
    clTex.needsUpdate = true;
  };
  drawCluster();
  // tela central (multimídia) e duas saídas de ar redondas
  g.add(rbox(0.04, 0.13, 0.2, 0.012, 'metal_preto', { x: dashX - 0.04, y: 0.82, z: 0 }));
  const scr = plane(0.18, 0.11, emissiveFor('tela_carro', 0x1d3f66, 0.6)); scr.rotation.y = -Math.PI / 2; scr.position.set(dashX - 0.062, 0.82, 0); g.add(scr);
  for (const z of [-dw * 0.86, dw * 0.86, -0.13, 0.13]) {
    const v = cyl(0.035, 0.035, 0.03, 'metal_preto', { seg: 16, shadow: false }); v.rotation.z = Math.PI / 2; v.position.set(dashX - 0.07, 0.86, z); g.add(v);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.005, 6, 20), M('cromado')); ring.rotation.y = Math.PI / 2; ring.position.set(dashX - 0.086, 0.86, z); g.add(ring);
  }
  // pedais (embreagem, freio, acelerador) e manopla do câmbio
  for (const [z, w] of [[-0.5, 0.06], [-0.38, 0.07], [-0.27, 0.04]]) {
    const ped = rbox(0.012, 0.08, w, 0.004, 'metal_preto', { x: dashX - 0.12, y: 0.3, z }); ped.rotation.z = -0.5; g.add(ped);
    g.add(cyl(0.006, 0.006, 0.14, 'metal_preto', { x: dashX - 0.08, y: 0.38, z, seg: 6, shadow: false }));
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10), intM); knob.scale.y = 1.15; knob.position.set(sxp + 0.3, 0.72, 0); g.add(knob);
  // ---------------- portinhola de combustível (lado +Z, traseira)
  const tFlap = 0.2;
  const flapLocal = Pn(tFlap, 0.42, 0, new THREE.Vector3()).clone();
  const flapPivot = group('portinhola'); flapPivot.userData.noMerge = true;
  flapPivot.position.copy(flapLocal).add(new THREE.Vector3(0.08, 0, 0.0));
  const flap = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), paint);
  flap.position.set(-0.08, 0, 0.008); flapPivot.add(flap);
  const capRing = cyl(0.07, 0.07, 0.03, new THREE.MeshStandardMaterial({ color: 0x111111 }), { x: flapLocal.x, y: flapLocal.y, z: flapLocal.z - 0.01, seg: 18 }); capRing.rotation.x = Math.PI / 2;
  g.add(capRing, flapPivot);
  // ---------------- sombra de contato / colisão
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.08, W * 1.1), new THREE.MeshBasicMaterial({ map: aoTex(), transparent: true, depthWrite: false, opacity: 0.75 }));
  ao.rotation.x = -Math.PI / 2; ao.position.y = 0.012; ao.renderOrder = 1; g.add(ao);
  ctx.collider(g, L * 0.95, 1.25, W * 0.92, 0, 0.62, 0, { walk: false });
  // ---------------- estado / API
  const st = { lights: false, flap: 0, flapGoal: 0, engine: false, wheelSpin: 0 };
  ctx.onUpdate((dt) => {
    if (Math.abs(st.flapGoal - st.flap) > 1e-3) { st.flap += (st.flapGoal - st.flap) * Math.min(1, dt * 6); flapPivot.rotation.y = st.flap * 1.6; }
  });
  const setLights = (on) => { st.lights = on; headM.emissiveIntensity = on ? 3 : (headM.userData._night || 0); tailM.emissiveIntensity = on ? 1.6 : 0.25; };
  ctx.api[d.id] = {
    group: g,
    fuelPoint: () => g.localToWorld(flapLocal.clone().add(new THREE.Vector3(0, 0, 0.05))),
    fuelPointLocal: flapLocal.clone(),
    standPoint: () => g.localToWorld(flapLocal.clone().add(new THREE.Vector3(0.15, -flapLocal.y, 0.55))),
    openFlap: (open) => { st.flapGoal = open ? 1 : 0; },
    setLights, setEngine: (on) => { st.engine = on; },
    get lights() { return st.lights; },
    wheels, wheelR: rWheel, steeringWheel: sw, drawCluster,
    driverEye: new THREE.Vector3(sxp + 0.02, 1.12, -0.38),
  };
  ctx.interact(body, { label: () => (st.lights ? 'Desligar faróis' : 'Ligar faróis'), icon: '🚗', action: () => { setLights(!st.lights); ctx.services.audio?.click(); } });
  ctx.interact(flap, { label: 'Portinhola de combustível', icon: '⛽', action: () => { st.flapGoal = st.flapGoal ? 0 : 1; } });
  ctx.interact(cab, { label: () => (st.engine ? 'Desligar motor' : 'Ligar motor'), icon: '🔑', action: () => { st.engine = !st.engine; ctx.services.audio?.engine(d.id, st.engine, g); } });
  void tube; void wheels;
  return g;
}

// Interior do farol (visto pela lente): refletor cromado em degradê, dois projetores
// (lente escura com anel cromado) e filete de LED. u = comprimento, v = ao redor.
let _hl, _tl;
// Carro de modelo pronto (Sketchfab): já vem no comprimento exato do carro antigo (spec.L),
// frente para +X, centrado e apoiado em y = 0. Rodas são nós roda_* (D/T = dianteira/traseira,
// E/Di = esquerda/direita) e ganham um pivô no centro para girar e esterçar.
// faróis/lanternas dos modelos prontos: [altura, afastamento lateral] em m, medidos nas
// vistas ortográficas de frente e de trás de cada GLB (ver blender/carros_luzes.md)
const LUZES = {
  1: { f: [0.84, 0.65], t: [0.96, 0.62] },   // BMW X5
  2: { f: [0.585, 0.75], t: [0.75, 0.73] },  // Audi R8
  3: { f: [0.65, 0.75], t: [0.70, 0.69] },   // Mercedes SLS
  4: { f: [0.85, 0.65], t: [0.97, 0.72] },   // Range Rover
  5: { f: [0.615, 0.57], t: [0.58, 0.62] },  // Porsche 911
  6: { f: [0.96, 0.66], t: [1.07, 0.80] },   // Toyota SW4
  7: { f: [0.71, 0.575], t: [0.975, 0.60] },  // Hyundai HB20
  8: { f: [0.74, 0.64], t: [0.90, 0.65] },    // Chevrolet Onix
  9: { f: [0.975, 0.55], t: [1.10, 0.74] },   // Jeep Renegade
  10: { f: [0.83, 0.625], t: [1.00, 0.725] }, // Fiat Toro
  11: { f: [0.85, 0.60], t: [1.00, 0.785] },  // Chevrolet S10
};
let _glowTex;
function glowTex() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c); _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}
// brilho dos faróis (frente) e lanternas (trás) + mancha de luz no chão à frente
function luzesProntas(g, model, L, posicao) {
  const lz = LUZES[posicao]; if (!lz) return () => {};
  const meshes = []; model.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const rc = new THREE.Raycaster();
  const surf = (front, y, z) => {   // ponto da lataria na altura/lado do farol (raio vindo de fora)
    const o = new THREE.Vector3(front ? L : -L, y, z), dir = new THREE.Vector3(front ? -1 : 1, 0, 0);
    g.updateMatrixWorld(true);
    rc.set(g.localToWorld(o.clone()), dir.clone().transformDirection(g.matrixWorld));
    const hit = rc.intersectObjects(meshes, false)[0];
    return hit ? g.worldToLocal(hit.point.clone()).x + (front ? 0.02 : -0.02) : (front ? L / 2 : -L / 2);
  };
  const mk = (color, size) => new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ color, map: glowTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const heads = [], tails = [];
  for (const sz of [-1, 1]) {
    const h = mk(0xfff4dd, [0.34, 0.2]); h.position.set(surf(true, lz.f[0], sz * lz.f[1]), lz.f[0], sz * lz.f[1]); h.rotation.y = Math.PI / 2; g.add(h); heads.push(h);
    const t = mk(0xff1a10, [0.3, 0.16]); t.position.set(surf(false, lz.t[0], sz * lz.t[1]), lz.t[0], sz * lz.t[1]); t.rotation.y = -Math.PI / 2; g.add(t); tails.push(t);
  }
  const pool = mk(0xfff0d8, [6, 4]); pool.rotation.x = -Math.PI / 2; pool.position.set(L / 2 + 3, 0.02, 0); g.add(pool);
  return (on) => {
    for (const h of heads) h.material.opacity = on ? 1 : 0;
    for (const t of tails) t.material.opacity = on ? 0.85 : 0;
    pool.material.opacity = on ? 0.22 : 0;
  };
}
// cor da pintura escolhida pelo dono, por modelo pronto (só a lataria: material com verniz)
// O volante que vem no modelo é soldado no painel (não gira): os triângulos dentro do cilindro dele saem e o da
// cabine (que gira, com as mãos) entra no lugar quando se dirige. Fora do carro, um igual fica parado ali.
function tirarVolante(g, model, glb) {
  const c = CAB[glb]; if (!c?.mod) return;
  const C = new THREE.Vector3(...(Array.isArray(c.mod) ? c.mod : c.volante)), t = THREE.MathUtils.degToRad(c.incl), eixo = new THREE.Vector3(-Math.cos(t), Math.sin(t), 0), R = (c.rmod || 0.215) * (c.raio || 1), alt = c.hmod || 0.09, v = new THREE.Vector3(), M = new THREE.Matrix4();
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), zona = new THREE.Box3().setFromCenterAndSize(C, new THREE.Vector3(0.45, 0.5, 0.5));
  model.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return; const q = o.geometry, p = q.attributes.position; if (!q.boundingBox) q.computeBoundingBox(); M.multiplyMatrices(inv, o.matrixWorld);
    if (!q.boundingBox.clone().applyMatrix4(M).intersectsBox(zona)) return;
    const n = p.count, dentro = new Uint8Array(n); let algum = false;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).sub(C); const h = v.dot(eixo); if (h > -alt * 0.62 && h < alt && v.addScaledVector(eixo, -h).length() < R) { dentro[i] = 1; algum = true; } }
    if (!algum) return; const I = q.index, k = I ? I.count : n, fica = [];
    for (let i = 0; i < k; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d2 = I ? I.getX(i + 2) : i + 2; if (!(dentro[a] && dentro[b] && dentro[d2])) fica.push(a, b, d2); }
    if (fica.length === k) return; const u = q.clone(); u.setIndex(fica); u.userData = {}; o.geometry = u;
  });
}
// vidros que vieram pretos opacos (de dentro não se via a rua): película escura transparente
const VIDRO_PRETO = { 11: ['carroceria_19'] };
let _pelicula; const PELICULA = () => (_pelicula ||= new THREE.MeshPhysicalMaterial({ name: 'pelicula', color: 0x0b0d10, roughness: 0.06, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }));
const PNEU_BRANCO = new Set([3, 5]);
let _borracha; const BORRACHA = () => (_borracha ||= new THREE.MeshStandardMaterial({ name: 'borracha_pneu', color: 0x17181a, roughness: 0.86, metalness: 0 }));
const PINTURA = { 3: 0x0f45b0 };   // Mercedes SLS: azul
function veiculoPronto(d, ctx, spec, model) {
  const g = group('veiculo');
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    // pintura (material com verniz): metal puro virava espelho cromado (Mercedes prata)
    const m = o.material;
    // (o mapa de metal/rugosidade da paleta deixava a pintura 100 % metal e lisa: troca por valores
    // de pintura automotiva — metal 0,5, rugosidade 0,28 sob o verniz)
    // verniz espelhado (rugosidade 0) refletia o céu branco inteiro: verniz realista
    if (m && m.clearcoat > 0 && !m.userData.vernizOk) { m.clearcoat = Math.min(m.clearcoat, 0.6); m.clearcoatRoughness = Math.max(m.clearcoatRoughness, 0.12); m.envMapIntensity = Math.min(m.envMapIntensity ?? 1, 0.85); m.userData.vernizOk = true; }
    if (m && m.clearcoat > 0 && !m.userData.pinturaOk) { m.metalnessMap = null; m.roughnessMap = null; m.metalness = Math.min(m.metalness, 0.5); m.roughness = 0.28; m.needsUpdate = true; m.userData.pinturaOk = true; if (PINTURA[d.dims.glb]) m.color.setHex(PINTURA[d.dims.glb]); }
  });
  // a lataria é o material metálico com mais vértices: se vier 100 % metal e lisa (espelho cromado,
  // caso da Mercedes prata), vira pintura automotiva — metal 0,5 e rugosidade 0,3
  { const cont = new Map();
    model.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material)) cont.set(o.material, (cont.get(o.material) || 0) + o.geometry.attributes.position.count); });
    let best = null, bn = 0;
    for (const [m, n] of cont) if (m.metalness > 0.5 && n > bn && !m.transparent) { best = m; bn = n; }
    if (best && !best.userData.pinturaOk && (best.metalnessMap || best.metalness > 0.85)) { best.metalnessMap = null; best.roughnessMap = null; best.metalness = 0.5; best.roughness = 0.3; best.needsUpdate = true; best.userData.pinturaOk = true; } }
  model.userData.noMerge = true;   // geometria quantizada: não entra na mescla estática
  g.add(model); g.updateMatrixWorld(true);
  const box3 = new THREE.Box3().setFromObject(model);
  const L = box3.max.x - box3.min.x, W = box3.max.z - box3.min.z, H = box3.max.y;
  const wheels = []; let wheelR = 0.33;
  for (const n of [...model.children]) {
    if (!n.name.startsWith('roda_')) continue;
    const wb = new THREE.Box3().setFromObject(n), c = wb.getCenter(new THREE.Vector3());
    wheelR = (wb.max.y - wb.min.y) / 2;
    const piv = group(n.name); piv.position.copy(c); model.add(piv); piv.attach(n);
    const side = c.z < 0 ? -1 : 1;
    const steer = group('esterco'); steer.position.copy(piv.position); model.add(steer); steer.add(piv); piv.position.set(0, 0, 0);
    steer.userData = { spin: piv, side: 1, front: n.name.startsWith('roda_D'), noMerge: true };
    void side; wheels.push(steer);
  }
  // pneus: em alguns modelos a borracha veio branca (cor da paleta + 100 % metal); a peça de maior raio da roda é o pneu
  for (const r of model.children.filter((o) => /^(roda_|esterco)/.test(o.name))) {
    let pneu = null, alt = 0; r.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || o.material.transparent) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), h = b.max.y - b.min.y; if (h > alt + 1e-3) { alt = h; pneu = o; } });
    if (pneu && PNEU_BRANCO.has(d.dims.glb) && !pneu.userData.borracha) { pneu.userData.borracha = true; pneu.material = BORRACHA(); }
  }
  for (const n of VIDRO_PRETO[d.dims.glb] || []) model.traverse((o) => { if (o.isMesh && o.name === n) { o.material = PELICULA(); o.castShadow = false; } });
  tirarVolante(g, model, d.dims.glb);
  const volP = volanteParado(d.dims.glb); if (volP) { volP.userData.noMerge = true; g.add(volP); }
  const bocal = montarBocal(g, model, d.dims.glb || d.posicao, ctx);
  // sombra de contato e colisão (mesmas medidas do carro antigo)
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.08, W * 1.02), new THREE.MeshBasicMaterial({ map: aoTex(), transparent: true, depthWrite: false, opacity: 0.75 }));
  ao.rotation.x = -Math.PI / 2; ao.position.y = 0.012; ao.renderOrder = 1; g.add(ao);
  ctx.collider(g, L * 0.95, Math.min(H, 1.8), W * 0.92, (box3.min.x + box3.max.x) / 2, Math.min(H, 1.8) / 2, 0, { walk: false });
  const flapLocal = bocal ? bocal.no.position.clone() : new THREE.Vector3(-L * 0.3, Math.min(0.95, H * 0.56), W / 2 * 0.86);
  const st = { lights: false, engine: false };
  const luzes = luzesProntas(g, model, L, d.dims.glb || d.posicao);
  ctx.api[d.id] = {
    group: g, wheels, wheelR,
    fuelPoint: () => g.localToWorld(flapLocal.clone().add(new THREE.Vector3(0, 0, 0.05))),
    fuelPointLocal: flapLocal.clone(),
    standPoint: () => g.localToWorld(flapLocal.clone().add(new THREE.Vector3(0.15, -flapLocal.y, 0.55))),
    bocal, volanteParado: volP,
    openFlap: (on, fim) => { if (bocal) bocal.abrir(on, fim); else fim?.(); }, setLights: (on) => { st.lights = on; luzes(on); }, setEngine: (on) => { st.engine = on; },
    get lights() { return st.lights; },
    glb: d.dims.glb,
    driverEye: new THREE.Vector3(-L * 0.06, H * 0.74, -W * 0.2),
  };
  if (bocal) {      // área da tampinha: alvo próprio da mãozinha (um pouco maior que ela)
    const alvo = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.1), new THREE.MeshBasicMaterial({ visible: false })); alvo.name = 'alvo_bocal'; alvo.position.z = 0.02; alvo.userData.isCollider = true; bocal.no.add(alvo);
    ctx.interact(alvo, { label: () => ctx.services.fueling?.selfService?.bocalLabel(d.id) || 'Tampinha do tanque', icon: '⛽', prioridade: 1, action: () => ctx.services.fueling?.selfService?.bocalAction(d.id) });
  }
  ctx.interact(model, {
    label: () => ctx.services.fueling?.selfService?.carLabel(d.id) || (d.posicao === 1 ? 'Dirigir a minha SW4' : 'Dirigir este carro'),
    icon: '🚗',
    action: () => { if (ctx.services.fueling?.selfService?.carAction(d.id)) return; ctx.services.driving?.enter(d.id); },
  });
  return g;
}

function headlightTex() {
  if (_hl) return _hl;
  _hl = signTexture('farol_interno', 256, 128, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9ea4aa'); gr.addColorStop(0.5, '#eef1f4'); gr.addColorStop(1, '#7d838a');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (const cx of [w * 0.38, w * 0.68]) {
      const r = h * 0.3;
      const rg = c.createRadialGradient(cx - r * 0.3, h * 0.5 - r * 0.3, r * 0.1, cx, h * 0.5, r);
      rg.addColorStop(0, '#f6f8fa'); rg.addColorStop(0.35, '#3a4048'); rg.addColorStop(0.8, '#0d1014'); rg.addColorStop(1, '#c9ced3');
      c.fillStyle = rg; c.beginPath(); c.arc(cx, h * 0.5, r, 0, 7); c.fill();
      c.strokeStyle = '#d9dde1'; c.lineWidth = 4; c.beginPath(); c.arc(cx, h * 0.5, r + 3, 0, 7); c.stroke();
    }
    c.fillStyle = '#ffffff'; c.fillRect(w * 0.08, h * 0.12, w * 0.84, h * 0.07);       // filete de LED (DRL)
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, w, h * 0.06); c.fillRect(0, h * 0.94, w, h * 0.06);
  });
  return _hl;
}
function taillightTex() {
  if (_tl) return _tl;
  _tl = signTexture('lanterna_interna', 256, 128, (c, w, h) => {
    c.fillStyle = '#4a0006'; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#ff2a2a' : '#c2101a'; c.fillRect(w * 0.06, h * (0.18 + k * 0.18), w * 0.88, h * 0.07); }
    c.fillStyle = '#e8e8e8'; c.fillRect(w * 0.66, h * 0.36, w * 0.18, h * 0.22);          // luz de ré
    c.fillStyle = '#f08a00'; c.fillRect(w * 0.12, h * 0.36, w * 0.14, h * 0.22);          // seta
  });
  return _tl;
}

let _ao;
function aoTex() {
  if (_ao) return _ao;
  _ao = signTexture('car_ao', 128, 64, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.scale(1, 0.5); c.translate(0, h / 2); c.fillStyle = gr; c.fillRect(0, -h / 2, w, h * 2); c.restore();
    const g2 = c.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, 'rgba(0,0,0,0.6)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g2; c.fillRect(6, 0, w - 12, h);
  });
  return _ao;
}
