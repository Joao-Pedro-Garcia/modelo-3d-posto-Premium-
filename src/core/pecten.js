// =============================================================================
// pecten.js — geometria vetorial do símbolo Shell (Pecten), compartilhada pela
// arte 2D (canvas) e pelo emblema 3D em relevo.
//
// Proporções LIDAS da foto 09 (totem, recorte ampliado) — não são medidas
// oficiais: largura ≈ 1,12 × altura; borda vermelha ≈ 8,5 % da altura; 8
// gomos amarelos separados por 7 ranhuras vermelhas que convergem para um
// ponto abaixo do centro e param antes da base; "orelhas" laterais a ~68 % da
// altura e base retangular com ~62 % da largura.
//
// Sistema normalizado: altura 100, origem no centro, y para BAIXO (canvas).
// =============================================================================

const TOP = -48.5, BOT = 49.5;     // limites verticais
const RX = 56, CY = -4;            // semi-elipse do leque (centro y = CY)
const RY = CY - TOP;               // 44.5
const SHOULDER_Y = 18;             // fim da lateral vertical / início da orelha
const BASE_X = 35.5, EAR_Y = 33;   // canto interno da orelha (início da base)
export const RIM = 8.5;            // espessura da borda vermelha
export const F = [0, 30];          // foco de convergência das ranhuras
export const GROOVES = [-52, -34.6, -17.3, 0, 17.3, 34.6, 52].map((d) => (d * Math.PI) / 180);
const SCALLOP = 0.75;              // amplitude dos lóbulos entre ranhuras

const angleFromF = (x, y) => Math.atan2(x - F[0], F[1] - y); // 0 = vertical p/ cima

// Lóbulo: deslocamento radial do topo entre duas ranhuras consecutivas
function scallop(x, y) {
  const b = angleFromF(x, y);
  for (let i = 0; i < GROOVES.length - 1; i++) {
    const a0 = GROOVES[i], a1 = GROOVES[i + 1];
    if (b >= a0 && b <= a1) return SCALLOP * Math.sin((Math.PI * (b - a0)) / (a1 - a0));
  }
  return 0;
}

// Linha reta offsetada para dentro: retorna ponto de interseção de duas linhas
function lineX(p1, d1, p2, d2) {
  const den = d1[0] * d2[1] - d1[1] * d2[0];
  const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den;
  return [p1[0] + d1[0] * t, p1[1] + d1[1] * t];
}
const norm = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };

// Arredonda um canto (b) entre a→b→c com curva quadrática amostrada
function fillet(out, a, b, c, r, n = 6) {
  const da = norm([a[0] - b[0], a[1] - b[1]]), dc = norm([c[0] - b[0], c[1] - b[1]]);
  const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const rr = Math.min(r, la * 0.45, lc * 0.45);
  const p0 = [b[0] + da[0] * rr, b[1] + da[1] * rr], p2 = [b[0] + dc[0] * rr, b[1] + dc[1] * rr];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p2[1]]);
  }
}

/**
 * Contorno do Pecten recuado `o` unidades para dentro (o = 0: contorno externo;
 * o = RIM: limite do campo amarelo). Polígono fechado, sentido horário em tela.
 */
export function pectenOutline(o = 0, seg = 64) {
  const rx = RX - o, ry = RY - o;
  // lado direito, de cima (x=0) para baixo; depois espelhado
  const right = [];
  for (let i = 0; i <= seg; i++) {
    const phi = Math.PI / 2 - (Math.PI / 2) * (i / seg);
    let x = Math.cos(phi) * rx, y = CY - Math.sin(phi) * ry;
    const s = scallop(x, y);
    if (s) { const nx = Math.cos(phi) / rx, ny = -Math.sin(phi) / ry, l = Math.hypot(nx, ny); x += (nx / l) * s; y += (ny / l) * s; }
    right.push([x, y]);
  }
  // linhas de controle da parte inferior (offset exato das retas)
  const side = { p: [rx, 0], d: [0, 1] };
  const earDir = norm([BASE_X - RX, EAR_Y - SHOULDER_Y]);           // diagonal da orelha
  const earN = [-earDir[1], earDir[0]];                               // normal p/ dentro (cima-esquerda)
  const ear = { p: [RX + earN[0] * o, SHOULDER_Y + earN[1] * o], d: earDir }; // earN aponta p/ dentro
  const base = { p: [BASE_X - o, 0], d: [0, 1] };
  const A = lineX(side.p, side.d, ear.p, ear.d);
  const B = lineX(ear.p, ear.d, base.p, base.d);
  const C = [BASE_X - o, BOT - o];
  const D = [0, BOT - o];
  const last = right[right.length - 1];
  fillet(right, last, A, B, 2.2);
  fillet(right, A, B, C, 3 + o * 0.6);
  fillet(right, B, C, D, Math.max(0.8, 2.6 - o * 0.3));
  right.push(D);
  const left = right.slice(1, -1).reverse().map(([x, y]) => [-x, y]);
  return [...right, ...left];
}

// Raio onde cada ranhura começa (as externas descem mais)
const r0For = (a) => 23 - 4 * (Math.abs(a) / GROOVES[GROOVES.length - 1]);

/** Polígonos (quadriláteros afunilados + ponta) das 7 ranhuras, sem recorte. */
export function pectenGrooves() {
  return GROOVES.map((a) => {
    const d = [Math.sin(a), -Math.cos(a)], p = [Math.cos(a), Math.sin(a)];
    const r0 = r0For(a), r1 = 92;
    const w = (r) => 0.8 + (2.2 * (r - r0)) / (68 - r0);
    const at = (r, s) => [F[0] + d[0] * r + p[0] * s * w(r) / 2, F[1] + d[1] * r + p[1] * s * w(r) / 2];
    return [[F[0] + d[0] * (r0 - 1.4), F[1] + d[1] * (r0 - 1.4)], at(r0, 1), at(r1, 1), at(r1, -1), at(r0, -1)];
  });
}

/** Recorte de polígono (Sutherland–Hodgman) contra um semiplano: mantém lado onde f(p) >= 0. */
export function clipHalf(poly, f) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i], Q = poly[(i + 1) % poly.length];
    const fp = f(P), fq = f(Q);
    if (fp >= 0) out.push(P);
    if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return out;
}
/** Semiplano à esquerda da linha p→q (em tela, y para baixo: "esquerda" = lado anti-horário). */
export const sideOf = (p, q) => (v) => (q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]);

/**
 * Gomos amarelos (8) recortados do campo amarelo: cada um fica entre a borda
 * direita da ranhura anterior e a borda esquerda da seguinte, a partir do raio
 * onde as ranhuras começam. Usado para o relevo 3D.
 */
export function pectenRibs(inset = 0) {
  const field = pectenOutline(RIM + inset, 48);
  const g = pectenGrooves();
  const ribs = [];
  for (let k = 0; k <= g.length; k++) {
    let poly = field;
    if (k > 0) { const q = g[k - 1]; poly = clipHalf(poly, sideOf(q[1], q[2])); }
    if (k < g.length) { const q = g[k]; const f = sideOf(q[4], q[3]); poly = clipHalf(poly, (v) => -f(v)); }
    const a = k === 0 ? GROOVES[0] - 0.35 : k === g.length ? GROOVES[g.length - 1] + 0.35 : (GROOVES[k - 1] + GROOVES[k]) / 2;
    const r0 = k === 0 || k === g.length ? r0For(GROOVES[0]) - 1 : (r0For(GROOVES[k - 1]) + r0For(GROOVES[k])) / 2;
    const d = [Math.sin(a), -Math.cos(a)];
    poly = clipHalf(poly, (v) => (v[0] - F[0]) * d[0] + (v[1] - F[1]) * d[1] - r0);
    if (poly.length >= 3) ribs.push(poly);
  }
  return ribs;
}

export const PECTEN_ASPECT = (2 * RX) / (BOT - TOP);
export const PECTEN_BOUNDS = { top: TOP, bottom: BOT, rx: RX };
