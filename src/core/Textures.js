// =============================================================================
// Textures.js — geração procedural de texturas PBR (cor, rugosidade, normal)
// Tudo é gerado em canvas no carregamento: não depende de arquivos externos.
// Cada textura é gerada uma única vez e reaproveitada (cache por chave).
// =============================================================================
import { pectenOutline, pectenGrooves, RIM as PECTEN_RIM, PECTEN_ASPECT } from './pecten.js';
import * as THREE from 'three';

const cache = new Map();
let QUALITY = 1; // 0.5 = baixa, 1 = alta (resolução das texturas)
export function setTextureQuality(q) { QUALITY = q; }

// ---------------------------------------------------------------- ruído ----
function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function smooth(t) { return t * t * (3 - 2 * t); }
// ruído de valor periódico (tileable) com período p
function vnoise(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p;
  const x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  const u = smooth(xf), v = smooth(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fbm periódico: u,v em [0,1)
export function fbm(u, v, base = 4, oct = 5, seed = 1) {
  let amp = 0.5, f = base, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vnoise(u * f, v * f, f, seed + i * 17);
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}
let rngState = 12345;
export function rand(seed) { if (seed !== undefined) rngState = seed; rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; }

// ---------------------------------------------------------- utilitários ----
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function sizeQ(n) { return Math.max(64, Math.round(n * QUALITY)); }

// converte mapa de altura (Float32Array) em normal map (canvas)
function heightToNormal(heights, w, h, strength = 2) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = heights[y * w + ((x - 1 + w) % w)], r = heights[y * w + ((x + 1) % w)];
    const t = heights[((y - 1 + h) % h) * w + x], b = heights[((y + 1) % h) * w + x];
    let nx = (l - r) * strength, ny = (t - b) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * w + x) * 4;
    img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
    img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function toTex(c, { srgb = true, repeat = [1, 1], aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// gera conjunto {map, roughnessMap, normalMap} a partir de uma função por pixel
// fn(u,v) => { c:[r,g,b] (0..1), r: rugosidade 0..1, h: altura 0..1 }
function proceduralSet(key, w, h, fn, normalStrength = 2) {
  if (cache.has(key)) return cache.get(key);
  const cc = canvas(w, h), rc = canvas(w, h);
  const cctx = cc.getContext('2d'), rctx = rc.getContext('2d');
  const ci = cctx.createImageData(w, h), ri = rctx.createImageData(w, h);
  const heights = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = fn(x / w, y / h, x, y);
    const i = (y * w + x) * 4;
    ci.data[i] = Math.min(255, Math.max(0, o.c[0] * 255));
    ci.data[i + 1] = Math.min(255, Math.max(0, o.c[1] * 255));
    ci.data[i + 2] = Math.min(255, Math.max(0, o.c[2] * 255));
    ci.data[i + 3] = 255;
    const r = Math.min(255, Math.max(0, (o.r ?? 0.5) * 255));
    ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = r; ri.data[i + 3] = 255;
    heights[y * w + x] = o.h ?? 0;
  }
  cctx.putImageData(ci, 0, 0); rctx.putImageData(ri, 0, 0);
  const set = {
    map: toTex(cc),
    roughnessMap: toTex(rc, { srgb: false }),
    normalMap: toTex(heightToNormal(heights, w, h, normalStrength), { srgb: false }),
  };
  cache.set(key, set);
  return set;
}

// clona o conjunto com repetição própria (texturas compartilham a imagem)
export function withRepeat(set, rx, ry, rot = 0) {
  const out = {};
  for (const k of Object.keys(set)) {
    const t = set[k].clone();
    t.repeat.set(rx, ry); t.rotation = rot; t.needsUpdate = true;
    out[k] = t;
  }
  return out;
}

const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b].map((v) => Math.pow(v, 1 / 2.2)); };

// ============================================================ BIBLIOTECA ====

// Piso de concreto do pátio (placa 4x4 m com junta serrada na borda)
// Inclui manchas, marcas de pneu e áreas mais úmidas (menor rugosidade),
// como nas fotos (piso lavado).
export function concreteSlab() {
  const s = sizeQ(1024);
  return proceduralSet('concreteSlab', s, s, (u, v) => {
    const n = fbm(u, v, 8, 6, 3), n2 = fbm(u, v, 3, 4, 9), fine = hash(u * s | 0, v * s | 0, 5);
    let g = 0.62 + (n - 0.5) * 0.12 + (n2 - 0.5) * 0.10 + (fine - 0.5) * 0.06;
    // manchas escuras (óleo/umidade)
    const stain = Math.max(0, fbm(u, v, 2, 4, 21) - 0.58) * 2.2;
    g -= stain * 0.22;
    // junta serrada
    const j = Math.min(u, 1 - u, v, 1 - v);
    let h = n * 0.3 + fine * 0.15;
    if (j < 0.0035) { g *= 0.45; h = -1; }
    const wet = Math.max(0, fbm(u, v, 2, 3, 41) - 0.55) * 2.5;
    return { c: [g * 0.98, g * 0.98, g * 0.96], r: Math.max(0.12, 0.85 - wet * 0.6 - stain * 0.2), h };
  }, 1.5);
}

// Asfalto
export function asphalt() {
  // CBUQ: matriz escura + agregado graúdo (pedriscos claros e escuros), poros, remendos
  // levemente mais escuros e trincas seladas com piche (linhas finas sinuosas).
  const s = sizeQ(1024);
  return proceduralSet('asphalt2', s, s, (u, v, x, y) => {
    const g = hash(x, y, 7), g2 = hash(x >> 1, y >> 1, 17), n = fbm(u, v, 6, 5, 11), patch = fbm(u, v, 2, 3, 13);
    let c = 0.165 + (n - 0.5) * 0.05 + (patch - 0.5) * 0.04;
    let r = 0.9, h = n * 0.35;
    if (g2 > 0.86) { c += 0.07 + (g - 0.5) * 0.06; r = 0.7; h += 0.6; }       // agregado claro
    else if (g2 < 0.1) { c -= 0.04; h -= 0.3; }                            // poro
    if (g > 0.985) c += 0.12;                                               // brilho de quartzo
    const rep = fbm(u + 0.3, v + 0.7, 1.5, 2, 61);
    if (rep > 0.66) { c *= 0.82; h *= 0.6; }                                // remendo (recapeamento)
    const crack = Math.abs(fbm(u, v, 3, 3, 71) - 0.5);
    if (crack < 0.006 && fbm(u, v, 1, 2, 73) > 0.55) { c = 0.07; r = 0.45; h = -0.4; } // trinca selada
    return { c: [c, c, c * 1.03], r, h };
  }, 3);
}

// Tinta de demarcação viária desgastada (alfa = presença de tinta), 1 m × 1 m
export function wornPaint() {
  if (cache.has('wornPaint')) return cache.get('wornPaint');
  const S = sizeQ(256), cc = canvas(S, S), cx = cc.getContext('2d'), im = cx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, n = fbm(u, v, 14, 4, 81), g = hash(x, y, 83);
    const a = n > 0.26 ? 1 : n > 0.22 ? 0.6 : 0.0;                 // falhas da tinta: finas e raras
    const tone = 0.9 + (n - 0.5) * 0.12 - (g > 0.95 ? 0.18 : 0);    // sujeira/agregado aparente
    const i = (y * S + x) * 4;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.max(0, Math.min(255, tone * 255));
    im.data[i + 3] = Math.max(0, Math.min(255, (a * (g > 0.97 ? 0.3 : 1)) * 255));
  }
  cx.putImageData(im, 0, 0);
  const t = toTex(cc); cache.set('wornPaint', t); return t;
}

// Meio-fio de concreto pré-moldado: peças de 1 m com junta de argamassa
export function curbStone() {
  const s = sizeQ(256);
  return proceduralSet('curbStone', s, s, (u, v, x, y) => {
    const n = fbm(u, v, 5, 4, 91), g = hash(x, y, 93);
    let c = 0.68 + (n - 0.5) * 0.12 + (g - 0.5) * 0.05;
    const dirt = Math.max(0, 0.35 - v) * 0.0 + Math.max(0, v - 0.75) * 0.35;  // sujeira junto ao pavimento
    c -= dirt;
    let h = n * 0.5;
    if (u < 0.008 || u > 0.992) { c *= 0.55; h = -0.6; }
    return { c: [c * 0.98, c * 0.97, c * 0.93], r: 0.92, h };
  }, 1.5);
}

// Calçada de concreto (placas 1x1m com juntas)
export function sidewalk() {
  const s = sizeQ(512);
  return proceduralSet('sidewalk', s, s, (u, v, x, y) => {
    const n = fbm(u, v, 6, 5, 31), g = hash(x, y, 3);
    let c = 0.70 + (n - 0.5) * 0.12 + (g - 0.5) * 0.05;
    const j = Math.min(u % 0.5, 0.5 - (u % 0.5), v % 0.5, 0.5 - (v % 0.5));
    let h = n * 0.5;
    if (j < 0.006) { c *= 0.6; h = -0.5; }
    return { c: [c * 0.97, c * 0.95, c * 0.92], r: 0.9, h };
  }, 1.5);
}

// Porcelanato bege claro 60x60 (piso interno) — textura cobre 1,2 m (2x2 peças)
export function porcelainFloor(key = 'porcelain', base = '#e6dccd') {
  const s = sizeQ(1024);
  const b = hex(base);
  return proceduralSet(key, s, s, (u, v) => {
    const n = fbm(u, v, 6, 5, 51), cloud = fbm(u, v, 2, 4, 53);
    const tu = (u * 2) % 1, tv = (v * 2) % 1;
    const tileId = (Math.floor(u * 2) + Math.floor(v * 2) * 2);
    const vary = (hash(tileId, 1, 77) - 0.5) * 0.03;
    let c = mix3(b, [b[0] * 0.92, b[1] * 0.9, b[2] * 0.86], cloud * 0.8);
    c = c.map((k) => k + (n - 0.5) * 0.04 + vary);
    const j = Math.min(tu, 1 - tu, tv, 1 - tv);
    let h = 0.5, r = 0.22 + n * 0.1;
    if (j < 0.004) { c = c.map((k) => k * 0.72); h = 0; r = 0.8; }
    return { c, r, h };
  }, 2);
}

// Revestimento cerâmico branco das paredes externas (peças 30x60, horizontais)
export function wallTileWhite() {
  const s = sizeQ(512);
  return proceduralSet('wallTileWhite', s, s, (u, v) => {
    const n = fbm(u, v, 4, 4, 61);
    // textura cobre 1,2 × 1,2 m: peças 60×60 (2×2)
    const tu = (u * 2) % 1, tv = (v * 2) % 1;
    const tid = Math.floor(u * 2) + Math.floor(v * 2) * 2;
    let c = 0.93 + (n - 0.5) * 0.03 + (hash(tid, 3, 5) - 0.5) * 0.015;
    const j = Math.min(tu, 1 - tu, tv, 1 - tv);
    let h = 0.5, r = 0.18;
    if (j < 0.006) { c = 0.78; h = 0; r = 0.7; }
    return { c: [c, c * 0.995, c * 0.98], r, h };
  }, 1.5);
}

// Porcelanato de parede bege-acinzentado (sanitários, foto 13) — textura cobre
// 1,2 × 1,2 m: peças 120×60 deitadas (1 × 2), rejunte fino, leve variação por peça.
export function wallTileBeige() {
  const s = sizeQ(512);
  return proceduralSet('wallTileBeige', s, s, (u, v) => {
    const n = fbm(u, v, 3, 3, 83), f = fbm(u, v, 24, 3, 84);
    const tv = (v * 2) % 1, tu = u % 1;
    const tid = Math.floor(v * 2);
    let k = 0.80 + (n - 0.5) * 0.05 + (f - 0.5) * 0.02 + (hash(tid, 7, 9) - 0.5) * 0.03;
    const j = Math.min(tu, 1 - tu, tv, 1 - tv);
    let h = 0.5, r = 0.22;
    if (j < 0.004) { k = 0.62; h = 0; r = 0.75; }
    return { c: [k * 1.0, k * 0.955, k * 0.88], r, h };
  }, 1.2);
}

// Pintura acrílica (paredes internas) — leve irregularidade de rolo
export function paintedWall(key, color) {
  const s = sizeQ(256), b = hex(color);
  return proceduralSet('paint_' + key, s, s, (u, v) => {
    const n = fbm(u, v, 8, 5, 71);
    return { c: b.map((k) => k + (n - 0.5) * 0.025), r: 0.82 + n * 0.1, h: n };
  }, 0.6);
}

// Madeira (MDF/laminado) — veios horizontais
export function wood(key, light, dark, { gloss = 0.45, scale = 1, vertical = false, warpAmt = 2.2 } = {}) {
  const s = sizeQ(512), a = hex(light), d = hex(dark);
  return proceduralSet('wood_' + key, s, s, (u0, v0) => {
    const u = vertical ? v0 : u0, v = vertical ? u0 : v0;
    const warp = fbm(u * 3, v * 0.6, 2, 3, 81);
    const ring = Math.sin((v * 46 * scale + warp * warpAmt) * Math.PI) * 0.5 + 0.5;
    const fiber = fbm(u * 0.15, v * 9, 8, 4, 83);
    const fine = fbm(u * 0.05, v * 40, 8, 2, 85);
    const t = Math.pow(ring, 3) * 0.32 + fiber * 0.45 + fine * 0.23;
    const c = mix3(a, d, t);
    return { c, r: gloss + fiber * 0.12, h: t };
  }, 1.0);
}

// Granito preto (São Gabriel / Absoluto) — balcões
export function graniteBlack() {
  const s = sizeQ(512);
  return proceduralSet('graniteBlack', s, s, (u, v, x, y) => {
    const g = hash(x, y, 91), n = fbm(u, v, 10, 4, 93);
    let c = 0.045 + n * 0.03;
    if (g > 0.965) c += 0.20; else if (g > 0.92) c += 0.07;
    return { c: [c, c, c * 1.05], r: 0.12 + (g > 0.96 ? 0.2 : 0), h: g * 0.2 };
  }, 0.5);
}

// Porcelanato bege texturizado (divisórias dos sanitários — foto 12)
export function textileTile() {
  const s = sizeQ(512);
  return proceduralSet('textileTile', s, s, (u, v, x, y) => {
    // padrão "tecido" de traços verticais em ziguezague
    const col = Math.floor(u * 64);
    const off = (col % 2) * 0.5;
    const z = ((v * 26 + off) % 1);
    const stroke = Math.abs(((u * 64) % 1) - 0.5 - (z - 0.5) * 0.35) < 0.18 ? 1 : 0;
    const n = fbm(u, v, 6, 4, 101);
    const base = [0.80, 0.73, 0.63];
    const dark = [0.58, 0.50, 0.42];
    const c = mix3(base, dark, stroke * 0.55 + (n - 0.5) * 0.2);
    // junta das placas (peças grandes de 0,6 x 1,2 — textura cobre uma peça)
    const j = Math.min(u, 1 - u, v, 1 - v);
    if (j < 0.004) return { c: c.map((k) => k * 0.7), r: 0.8, h: 0 };
    return { c, r: 0.55, h: stroke * 0.5 + n * 0.2 };
  }, 1.2);
}

// Forro de lâminas (cobertura) — réguas brancas de 10 cm
export function slatCeiling() {
  const s = sizeQ(256);
  return proceduralSet('slatCeiling', s, s, (u, v) => {
    const t = (v * 10) % 1;
    const n = fbm(u, v, 4, 3, 111);
    let c = 0.90 + (n - 0.5) * 0.04, h = 0.5;
    if (t < 0.06) { c *= 0.62; h = 0; }
    else if (t < 0.12) { c *= 0.84; h = 0.3; }
    return { c: [c, c, c * 1.01], r: 0.55, h };
  }, 2.5);
}

// Metal escovado
export function brushedMetal() {
  const s = sizeQ(256);
  return proceduralSet('brushed', s, s, (u, v, x, y) => {
    const n = fbm(u * 0.02, v, 32, 4, 121), g = hash(x, y, 9);
    const c = 0.62 + (n - 0.5) * 0.15 + (g - 0.5) * 0.04;
    return { c: [c, c, c * 1.02], r: 0.3 + n * 0.15, h: n };
  }, 0.4);
}

// Grama
export function grass() {
  const s = sizeQ(512);
  return proceduralSet('grass', s, s, (u, v, x, y) => {
    const n = fbm(u, v, 8, 5, 131), g = hash(x, y, 11), p = fbm(u, v, 2, 3, 133);
    const c = mix3([0.20, 0.38, 0.10], [0.42, 0.52, 0.18], n * 0.7 + p * 0.3).map((k) => k + (g - 0.5) * 0.08);
    return { c, r: 0.95, h: g };
  }, 2);
}

// Pastilha cerâmica branca 10×10 cm (pilar da lateral oeste, foto rua01) — textura 0,6 m
export function mosaicWhite() {
  const s = sizeQ(512);
  return proceduralSet('mosaicWhite', s, s, (u, v) => {
    const tu = (u * 6) % 1, tv = (v * 6) % 1, id = Math.floor(u * 6) + Math.floor(v * 6) * 6;
    let c = 0.92 + (hash(id, 5, 1) - 0.5) * 0.04;
    const j = Math.min(tu, 1 - tu, tv, 1 - tv);
    let h = 0.55, r = 0.15;
    if (j < 0.035) { c = 0.74; h = 0.1; r = 0.8; }
    return { c: [c, c, c * 0.985], r, h };
  }, 1.5);
}

// Canteiro: grama rala com manchas de terra vermelha (fotos rua01–03)
export function grassSoil() {
  const s = sizeQ(512);
  return proceduralSet('grassSoil', s, s, (u, v, x, y) => {
    const n = fbm(u, v, 8, 5, 141), g = hash(x, y, 19), p = fbm(u, v, 3, 4, 143);
    const grassC = mix3([0.24, 0.36, 0.11], [0.50, 0.52, 0.20], n * 0.7 + p * 0.3);
    const soilC = mix3([0.42, 0.20, 0.10], [0.58, 0.32, 0.18], n);
    const k = Math.min(1, Math.max(0, (p - 0.52) * 6));
    const c = grassC.map((v2, i) => v2 * (1 - k) + soilC[i] * k + (g - 0.5) * 0.07);
    return { c, r: 0.97, h: g * (1 - k * 0.6) };
  }, 2);
}

// Muro de gabião (pedras) — visto do outro lado da avenida (fotos 5 e 6)
export function gabion() {
  const s = sizeQ(512);
  return proceduralSet('gabion', s, s, (u, v) => {
    // células de Voronoi simples
    let best = 9, second = 9, id = 0;
    const cx = u * 12, cy = v * 6;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = Math.floor(cx) + i, gy = Math.floor(cy) + j;
      const px = gx + hash(((gx % 12) + 12) % 12, ((gy % 6) + 6) % 6, 3);
      const py = gy + hash(((gx % 12) + 12) % 12, ((gy % 6) + 6) % 6, 4);
      const d = Math.hypot(px - cx, py - cy);
      if (d < best) { second = best; best = d; id = hash(gx, gy, 8); } else if (d < second) second = d;
    }
    const edge = second - best;
    const g = 0.35 + id * 0.25;
    const c = edge < 0.08 ? [0.08, 0.08, 0.08] : [g, g * 0.95, g * 0.88];
    // tela
    const mesh = (Math.abs(((u * 24) % 1) - 0.5) < 0.04 || Math.abs(((v * 12) % 1) - 0.5) < 0.04) ? 0.75 : null;
    return { c: mesh ? [mesh, mesh, mesh] : c, r: 0.9, h: edge * 3 };
  }, 3);
}

// Folhagem (para as copas das árvores) — usada como alphaMap+map
export function foliage() {
  if (cache.has('foliage')) return cache.get('foliage');
  const s = sizeQ(512), c = canvas(s, s), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);
  rand(77);
  for (let i = 0; i < 1400; i++) {
    const x = rand() * s, y = rand() * s, r = (4 + rand() * 7) * s / 512, a = rand() * Math.PI;
    const g = 70 + rand() * 80;
    ctx.fillStyle = `rgb(${g * 0.45 | 0},${g | 0},${g * 0.3 | 0})`;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, a, 0, Math.PI * 2); ctx.fill();
  }
  const t = toTex(c);
  cache.set('foliage', t);
  return t;
}

// ===================================================== GRÁFICOS / PLACAS ====
// Fonte geométrica semelhante às letras das placas do posto.
export const SIGN_FONT = '"Futura", "Century Gothic", "Trebuchet MS", "Inter", "Liberation Sans", Arial, sans-serif';
export const BOLD_FONT = '"Inter", "Liberation Sans", "Arial Black", Arial, sans-serif';

// Desenha o símbolo (concha) em um contexto 2D, centrado em (cx, cy) com altura h.
// Geometria vetorial única em core/pecten.js (a mesma do emblema 3D).
const pathOf = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
let _pectenPaths = null;
export function drawPecten(ctx, cx, cy, h, { red = '#DD1D21', yellow = '#FBCE07' } = {}) {
  if (!_pectenPaths) {
    _pectenPaths = {
      outer: pathOf(pectenOutline(0)),
      field: pathOf(pectenOutline(PECTEN_RIM)),
      grooves: pectenGrooves().map(pathOf),
    };
  }
  const P = _pectenPaths, s = h / 100;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.fillStyle = red; ctx.fill(P.outer);
  ctx.fillStyle = yellow; ctx.fill(P.field);
  ctx.save(); ctx.clip(P.field);
  ctx.fillStyle = red; for (const g of P.grooves) ctx.fill(g);
  ctx.restore();
  ctx.restore();
  return h * PECTEN_ASPECT;
}

// Cria textura de placa: draw(ctx, w, h)
export function signTexture(key, w, h, draw, { srgb = true } = {}) {
  if (key && cache.has(key)) return cache.get(key);
  const c = canvas(w, h), ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = toTex(c, { srgb });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  if (key) cache.set(key, t);
  return t;
}

// textura dinâmica (displays) — devolve {texture, canvas, ctx}
export function dynamicTexture(w, h) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { texture: t, canvas: c, ctx };
}

// Texto centralizado ajustado à largura
export function fitText(ctx, text, x, y, maxW, sizePx, font = SIGN_FONT, weight = '600') {
  let s = sizePx;
  ctx.font = `${weight} ${s}px ${font}`;
  while (ctx.measureText(text).width > maxW && s > 6) { s -= 1; ctx.font = `${weight} ${s}px ${font}`; }
  ctx.fillText(text, x, y);
}

export function clearTextureCache() { cache.clear(); }
