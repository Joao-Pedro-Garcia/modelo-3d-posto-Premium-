// =============================================================================
// bocal.js — tampinha do tanque de verdade nos carros prontos.
//
// Os modelos vêm com a lataria lisa. Aqui um contorno de cantos arredondados é
// recortado da própria malha (furo real): o pedaço recortado vira a portinhola, com a
// mesma pintura e a mesma curva do carro, 1,7 mm de folga em volta e dobradiça na
// frente. Por trás entram o copo, o gargalo e a tampa rosqueada (blender/bocal.py).
// Onde recortar em cada modelo: src/config/bocais.json (medido por scripts/bocais.cjs
// procurando o trecho mais plano da pintura perto da roda traseira).
// Referencial do bocal: +Z para fora do carro, +Y para cima, +X para a frente.
// =============================================================================
import * as THREE from 'three';
import { group } from './helpers.js';
import { assetPart } from '../core/Assets.js';
import POSICOES from '../config/bocais.json';

const INCL = THREE.MathUtils.degToRad(22);
export const BOCA = new THREE.Vector3(-0.004, -0.004, -0.030);            // centro da boca do gargalo (= blender/bocal.py)
const EIXO = new THREE.Vector3(0, Math.sin(INCL), Math.cos(INCL));        // eixo do gargalo, para fora
const PONTA = new THREE.Vector3(0, 0.063, 0.233), DENTRO = 0.055;         // ponta do bico (referencial dele) e quanto entra
const ABERTA = THREE.MathUtils.degToRad(108);
const MATS = {
  boc_plastico: () => new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.62 }), boc_metal: () => new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 1, roughness: 0.34 }),
  boc_furo: () => new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }), boc_tampa: () => new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.42 }),
  boc_borracha: () => new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.85 }), boc_forro: () => new THREE.MeshStandardMaterial({ color: 0x202225, roughness: 0.55 }),
};
const cache = new Map(), mat = (n) => (MATS[n] ? cache.get(n) || cache.set(n, MATS[n]()).get(n) : null);

// contorno convexo, anti-horário visto de fora
export function contorno(hx, hy, r, n = 6) {
  const p = [];
  for (const [cx, cy, a0] of [[hx - r, hy - r, 0], [-hx + r, hy - r, 90], [-hx + r, -hy + r, 180], [hx - r, -hy + r, 270]]) for (let k = 0; k < n; k++) { const a = THREE.MathUtils.degToRad(a0 + 90 * k / (n - 1)); p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return p;
}
// forma da portinhola: { hx, hy, r } (meias medidas e raio do canto); alguns modelos já têm a deles desenhada
const PADRAO = { hx: 0.0735, hy: 0.0675, r: 0.0205 }, FOLGA = 0.0017;
const contornos = (f) => [contorno(f.hx, f.hy, f.r, f.r > 0.045 ? 12 : 6), contorno(f.hx - FOLGA, f.hy - FOLGA, Math.max(0.003, f.r - FOLGA), f.r > 0.045 ? 12 : 6)];

// divide um polígono convexo pelo contorno: { dentro: polígono | null, fora: [polígonos] }. Vértice = [x, y, z, pesoA, pesoB, pesoC]
export function dividir(pol, cont) {
  const fora = []; let cur = pol;
  for (let e = 0; e < cont.length; e++) {
    const [ax, ay] = cont[e], [bx, by] = cont[(e + 1) % cont.length], lado = (v) => (bx - ax) * (v[1] - ay) - (by - ay) * (v[0] - ax);
    if (Math.hypot(bx - ax, by - ay) < 1e-7) continue;
    const d = [], f = [];
    for (let i = 0; i < cur.length; i++) {
      const p = cur[i], q = cur[(i + 1) % cur.length], sp = lado(p), sq = lado(q);
      (sp >= 0 ? d : f).push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq), m = p.map((x, k) => x + (q[k] - x) * t); d.push(m); f.push(m); }
    }
    if (f.length >= 3) fora.push(f);
    if (d.length < 3) return { dentro: null, fora };
    cur = d;
  }
  return { dentro: cur, fora };
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
// recorta a geometria. M: vértice da malha → referencial do bocal. Devolve { geo, porta } (porta = pedaço da pele) ou null se não toca
export function recortar(geo, M, { fundo = -0.105, frente = 0.05, pele = -0.02, forma = PADRAO } = {}) {
  const pos = geo.attributes.position, n0 = pos.count, tri = geo.index ? geo.index.count : n0, L = new Float32Array(n0 * 3);
  for (let i = 0; i < n0; i++) { _v.fromBufferAttribute(pos, i).applyMatrix4(M); _v.toArray(L, i * 3); }
  const [FURO, PORTA] = contornos(forma), mx = forma.hx + 0.004, my = forma.hy + 0.004;
  const ix = (k) => (geo.index ? geo.index.getX(k) : k), ficam = [], novos = [], porta = []; let tocou = false;
  for (let t = 0; t < tri; t += 3) {
    const id = [ix(t), ix(t + 1), ix(t + 2)], P = id.map((i) => [L[i * 3], L[i * 3 + 1], L[i * 3 + 2]]);
    const lo = (k) => Math.min(P[0][k], P[1][k], P[2][k]), hi = (k) => Math.max(P[0][k], P[1][k], P[2][k]);
    if (hi(0) < -mx || lo(0) > mx || hi(1) < -my || lo(1) > my || hi(2) < fundo || lo(2) > frente) { ficam.push(...id); continue; }
    const pol = P.map((p, k) => [...p, +(k === 0), +(k === 1), +(k === 2)]);
    const area = (pol[1][0] - pol[0][0]) * (pol[2][1] - pol[0][1]) - (pol[1][1] - pol[0][1]) * (pol[2][0] - pol[0][0]); void area;
    const r = dividir(pol, FURO);
    if (!r.dentro) { ficam.push(...id); continue; }
    const z = r.dentro.reduce((s, v) => s + v[2], 0) / r.dentro.length;
    if (z < fundo || z > frente) { ficam.push(...id); continue; }
    tocou = true; for (const f of r.fora) novos.push([id, f]);
    if (z > pele) { const q = dividir(pol, PORTA); if (q.dentro) porta.push([id, q.dentro]); }
  }
  if (!tocou) return null;
  const montar = (idx, frags, deslocar) => {
    const g = new THREE.BufferGeometry(), extra = frags.reduce((s, [, f]) => s + f.length, 0), base = idx ? n0 : 0;
    for (const [nome, a] of Object.entries(geo.attributes)) {
      const c = a.itemSize, float = a.isInterleavedBufferAttribute || !idx, T = float ? Float32Array : a.array.constructor, b = new THREE.BufferAttribute(new T((base + extra) * c), c, float ? false : a.normalized);
      if (idx) { if (float) for (let i = 0; i < n0; i++) for (let k = 0; k < c; k++) b.setComponent(i, k, a.getComponent(i, k)); else b.array.set(a.array.subarray(0, n0 * c)); }
      let j = base; for (const [id, f] of frags) for (const v of f) { for (let k = 0; k < c; k++) b.setComponent(j, k, a.getComponent(id[0], k) * v[3] + a.getComponent(id[1], k) * v[4] + a.getComponent(id[2], k) * v[5]); j++; }
      g.setAttribute(nome, b);
    }
    const i2 = idx ? idx.slice() : []; let j = base; for (const [, f] of frags) { for (let k = 1; k + 1 < f.length; k++) i2.push(j, j + k, j + k + 1); j += f.length; }
    g.setIndex(new THREE.BufferAttribute(base + extra > 65535 ? new Uint32Array(i2) : new Uint16Array(i2), 1)); g.name = geo.name; void deslocar;
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  };
  return { geo: montar(ficam, novos), porta: porta.length ? montar(null, porta) : null };
}

// superfície z(x, y) ≈ quadrática pelos vértices da portinhola
function ajustar(pts) {
  const n = 6, A = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (const [x, y, z] of pts) { const b = [1, x, y, x * x, x * y, y * y]; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += b[i] * b[j]; A[i][n] += b[i] * z; } }
  for (let i = 0; i < n; i++) A[i][i] += 1e-9;
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; } }
  const k = A.map((l, i) => l[n] / l[i]);
  return (x, y) => k[0] + k[1] * x + k[2] * y + k[3] * x * x + k[4] * x * y + k[5] * y * y;
}

// monta o bocal no carro. g: grupo do carro; model: modelo dentro dele. Devolve a api ou null
export function montarBocal(g, model, glb, ctx) {
  const c = POSICOES[glb]; if (!c) return null;
  const forma = { ...PADRAO, ...(c.forma || {}) }, sx = forma.hx / PADRAO.hx, sy = forma.hy / PADRAO.hy, redonda = forma.r > 0.045, GIRO = new THREE.Vector3(forma.hx - 0.0075, 0, -0.020);   // eixo da dobradiça
  const N = new THREE.Vector3(...c.n).normalize(), U = new THREE.Vector3(0, 1, 0).addScaledVector(N, -N.y).normalize(), R = new THREE.Vector3().crossVectors(U, N);
  const b = group('bocal'); b.matrixAutoUpdate = true; b.position.set(...c.p); b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, N));
  g.add(b); g.updateMatrixWorld(true);
  const inv = b.matrixWorld.clone().invert(), M = new THREE.Matrix4(), peles = [], malhas = [];
  model.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) malhas.push(o); });
  for (const o of malhas) {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    M.multiplyMatrices(inv, o.matrixWorld);
    const bb = o.geometry.boundingBox.clone().applyMatrix4(M); if (bb.max.x < -0.1 || bb.min.x > 0.1 || bb.max.y < -0.1 || bb.min.y > 0.1 || bb.max.z < -0.105 || bb.min.z > 0.05) continue;
    const r = recortar(o.geometry, M, { forma }); if (!r) continue;
    o.geometry = r.geo; if (r.porta) peles.push({ geo: r.porta, M: M.clone(), mat: o.material });
  }
  if (!peles.length) { b.removeFromParent(); return null; }
  // portinhola: pele do carro + forro acompanhando a curva + braço
  const porta = group('portinhola'); porta.position.copy(GIRO); porta.userData.noMerge = true; b.add(porta);
  const pts = [];
  for (const { geo, M: m, mat: mt } of peles) {
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).applyMatrix4(m); pts.push(_v.toArray()); }
    geo.applyMatrix4(new THREE.Matrix4().makeTranslation(-GIRO.x, -GIRO.y, -GIRO.z).multiply(m)); geo.computeBoundingSphere();
    const s = new THREE.Mesh(geo, mt); s.castShadow = s.receiveShadow = true; s.name = 'pele'; porta.add(s);
  }
  const quad = ajustar(pts), tris = [];
  for (const { geo } of peles) { const q = geo.attributes.position, I = geo.index; for (let i = 0; i < I.count; i += 3) tris.push([0, 1, 2].map((k) => [q.getX(I.getX(i + k)) + GIRO.x, q.getY(I.getX(i + k)), q.getZ(I.getX(i + k)) + GIRO.z])); }
  const z = (x, y) => {
    const h = Math.hypot(x / (forma.hx - 0.003), y / (forma.hy - 0.003)); if (redonda && h > 1) { x /= h; y /= h; }
    let m = Infinity;
    for (const [A, B, C] of tris) { const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(d) < 1e-12) continue; const u = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / d, v = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / d; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue; m = Math.min(m, u * A[2] + v * B[2] + (1 - u - v) * C[2]); }
    return m < Infinity ? m : quad(x, y);
  };
  const curvar = (peca, encaixar = false) => { peca?.traverse((o) => { if (!o.isMesh) return; const q = o.geometry.clone(), a = q.attributes.position, f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { _v.fromBufferAttribute(a, i); const re = THREE.MathUtils.smoothstep(Math.max(Math.abs(_v.x), Math.abs(_v.y)), 0.044, 0.054); _v.x *= 1 + (sx - 1) * re; _v.y *= 1 + (sy - 1) * re; if (redonda && encaixar) { const m = Math.max(Math.abs(_v.x) / forma.hx, Math.abs(_v.y) / forma.hy), h = Math.hypot(_v.x / forma.hx, _v.y / forma.hy); if (h > 0.6) { const k = 1 + (m / h - 1) * re; _v.x *= k; _v.y *= k; } } const w = THREE.MathUtils.clamp((_v.z + 0.05) / 0.03, 0, 1); f[i * 3] = _v.x; f[i * 3 + 1] = _v.y; f[i * 3 + 2] = _v.z - 0.0012 * w + z(THREE.MathUtils.clamp(_v.x, -0.078, 0.078), THREE.MathUtils.clamp(_v.y, -0.072, 0.072)) * w; } q.setAttribute('position', new THREE.BufferAttribute(f, 3)); q.computeBoundingBox(); q.computeBoundingSphere(); o.geometry = q; o.castShadow = false; }); return peca; };
  const peca = (n) => assetPart('bocal', n, mat) || new THREE.Group();
  const copo = curvar(peca('copo'), true); copo.userData.noMerge = true; b.add(copo);
  const forro = curvar(peca('forro'), true); forro.position.copy(GIRO).negate(); porta.add(forro);
  porta.add(peca('braco'));
  const tampa = group('tampa'); tampa.userData.noMerge = true; tampa.add(peca('tampa')); tampa.traverse((o) => { if (o.isMesh) o.castShadow = false; }); b.add(tampa);

  // ----------------------------------------------------------- movimento --
  const st = { p: 0, alvo: 0 };
  const qFechada = new THREE.Quaternion().setFromAxisAngle(_v.set(1, 0, 0), -INCL), qPorta = new THREE.Quaternion(), giro = new THREE.Quaternion(), eY = new THREE.Vector3(0, 1, 0), eZ = new THREE.Vector3(0, 0, 1);
  const naPorta = new THREE.Vector3(-GIRO.x, 0, -GIRO.z - 0.030), virada = new THREE.Quaternion().setFromAxisAngle(eY, Math.PI);
  const s = THREE.MathUtils.smootherstep;
  const pose = () => {
    // 0–0,4 abre a portinhola · 0,35–0,65 desenrosca · 0,65–1 a tampa vai para o apoio da portinhola
    porta.rotation.y = ABERTA * s(st.p, 0, 0.42);
    const gira = s(st.p, 0.35, 0.66), vai = s(st.p, 0.64, 1);
    tampa.position.copy(BOCA).addScaledVector(EIXO, 0.014 * gira + 0.05 * Math.sin(Math.PI * vai));
    tampa.quaternion.copy(qFechada).multiply(giro.setFromAxisAngle(eZ, gira * 2.4));
    if (vai > 0) { porta.updateMatrix(); _w.copy(naPorta).applyMatrix4(porta.matrix); tampa.position.lerp(_w, vai).addScaledVector(eZ, 0.03 * Math.sin(Math.PI * vai)); qPorta.copy(porta.quaternion).multiply(virada).multiply(giro); tampa.quaternion.slerp(qPorta, vai); }
  };
  pose();
  ctx.onUpdate((dt) => { if (st.p === st.alvo) return; st.p = st.alvo > st.p ? Math.min(st.alvo, st.p + dt / 1.15) : Math.max(st.alvo, st.p - dt / 1.0); pose(); if (st.p === st.alvo) { const f = st.fim; st.fim = null; f?.(); } });

  // bico: ponta DENTRO do gargalo no eixo dele; recuo = quanto ainda falta entrar (m)
  const rel = new THREE.Matrix4(), sai = new THREE.Vector3();
  const base = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1));
  return {
    no: b, porta, tampa,
    abrir(on, fim) { st.alvo = on ? 1 : 0; st.fim = fim || null; if (st.p === st.alvo) { st.fim = null; fim?.(); } },
    get aberta() { return st.p > 0.98; }, get fechada() { return st.p < 0.02; }, get p() { return st.p; },
    // onde a mão pega: borda livre da portinhola e, depois, a tampa
    pega(out = new THREE.Vector3()) { return st.p < 0.36 ? porta.localToWorld(out.set(-GIRO.x - forma.hx + 0.004, 0, -GIRO.z + 0.004)) : tampa.localToWorld(out.set(0, 0, 0.026)); },
    ponto: (out = new THREE.Vector3()) => b.localToWorld(out.set(0, 0, 0.02)),
    normal: (out = new THREE.Vector3()) => out.set(0, 0, 1).transformDirection(b.matrixWorld),
    bico(recuo = 0, out = new THREE.Matrix4()) {
      sai.copy(BOCA).addScaledVector(EIXO, recuo - DENTRO).sub(_v.copy(PONTA).applyMatrix4(base));
      b.updateWorldMatrix(true, false); return out.copy(b.matrixWorld).multiply(rel.copy(base).setPosition(sai));
    },
  };
}

// ------------------------------------------------- medição (scripts/bocais.cjs) --
// procura, na lateral +z, o trecho de pintura mais plano perto da roda traseira
export function acharBocal(g, model, rodas, { alvo = null, x: fx = null, forma = PADRAO } = {}) {
  g.updateMatrixWorld(true);
  const malhas = []; model.traverse((o) => { if (o.isMesh) malhas.push(o); });
  const cx = rodas.map((r) => r.getWorldPosition(new THREE.Vector3())).map((p) => g.worldToLocal(p)), xr = Math.min(...cx.map((p) => p.x)), yr = cx[0]?.y ?? 0.35;
  const bb = new THREE.Box3().setFromObject(model), H = bb.max.y - bb.min.y, rc = new THREE.Raycaster(); rc.firstHitOnly = true;
  const tiro = (x, y) => { rc.set(g.localToWorld(new THREE.Vector3(x, y, 2)), new THREE.Vector3(0, 0, -1).transformDirection(g.matrixWorld)); const h = rc.intersectObjects(malhas, false)[0]; return h ? { p: g.worldToLocal(h.point.clone()), m: h.object.material, n: h.face.normal.clone().transformDirection(h.object.matrixWorld).transformDirection(g.matrixWorld.clone().invert()) } : null; };
  const conta = new Map(), cand = [], [x0, x1] = fx || [xr - 0.7, xr + 0.75], [ax, ay] = alvo || [fx ? (x0 + x1) / 2 : xr + 0.02, Math.min(0.92, yr + 0.55)];
  const xs = [], ys = []; if (alvo) { xs.push(ax); ys.push(ay); } else { for (let x = x0; x <= x1; x += 0.03) xs.push(x); for (let y = Math.max(0.5, yr + 0.2); y <= H * 0.78; y += 0.03) ys.push(y); }
  for (const x of xs) for (const y of ys) {
    const c = tiro(x, y); if (!c) continue; conta.set(c.m, (conta.get(c.m) || 0) + 1);
    const am = []; let ok = true; for (let i = -2; i <= 2 && ok; i++) for (let j = -2; j <= 2; j++) { const q = tiro(x + i * forma.hx * 0.56, y + j * forma.hy * 0.56); if (!q || (!alvo && q.m !== c.m)) { ok = false; break; } am.push(q.p); } if (!ok) continue; if (alvo && forma.r > 0.045) for (let k = am.length - 1; k >= 0; k--) if (Math.hypot(am[k].x - x, am[k].y - y) > forma.r * 0.95) am.splice(k, 1);
    // plano por mínimos quadrados: z = a + b x + c y
    let sx = 0, sy = 0, sz = 0; am.forEach((p) => { sx += p.x; sy += p.y; sz += p.z; }); sx /= am.length; sy /= am.length; sz /= am.length; let xx = 0, yy = 0, xz = 0, yz = 0; am.forEach((p) => { xx += (p.x - sx) ** 2; yy += (p.y - sy) ** 2; xz += (p.x - sx) * (p.z - sz); yz += (p.y - sy) * (p.z - sz); });
    const B = xz / xx, C = yz / yy; let dev = 0; am.forEach((p) => { dev = Math.max(dev, Math.abs(p.z - sz - B * (p.x - sx) - C * (p.y - sy))); });
    if (!alvo && (dev > 0.012 || Math.hypot(B, C) > 0.7)) continue;
    cand.push({ p: [x, y, sz + B * (x - sx) + C * (y - sy)], n: [-B, -C, 1], dev, m: c.m, nota: dev * 60 + Math.abs(x - ax) * 0.35 + Math.abs(y - ay) * 0.6 + Math.hypot(B, C) * 0.4 });
  }
  const pint = [...conta].sort((a, b) => b[1] - a[1])[0]?.[0];
  const r = cand.filter((c) => alvo || c.m === pint).sort((a, b) => a.nota - b.nota)[0] || cand.sort((a, b) => a.nota - b.nota)[0];
  return r ? { p: r.p.map((v) => +v.toFixed(4)), n: r.n.map((v) => +v.toFixed(4)), desvioMm: +(r.dev * 1000).toFixed(1), pintura: r.m.name, candidatos: cand.length } : null;
}
