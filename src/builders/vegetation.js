// =============================================================================
// vegetation.js — árvores, palmeiras e arbustos com geometria real.
// • Tronco e galhos: tubos afunilados gerados por ramificação recursiva
//   (tronco → 3-5 pernadas → galhos → ramos), com base alargada (raízes).
// • Copa: cachos de folhas em "cartões" com recorte alfa (textura procedural de
//   ramos com folhas individuais, nervura central e variação de tom) presos às
//   pontas dos ramos. Normais das folhas orientadas para fora da copa e cor por
//   vértice (oclusão interna), para a copa ter volume e não parecer um sólido.
// • Palmeira: estipe anelado, bainhas e folhas pinadas (folíolos recortados).
// Espécies inspiradas nas fotos 02/05/06 e rua01-03 (oitis/ipês de copa larga,
// tronco esguio e liso; palmeiras no canteiro da avenida).
// =============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rand, signTexture } from '../core/Textures.js';
import { M } from '../core/Materials.js';
import { group } from './helpers.js';

// --------------------------------------------------------------- texturas --
// Ramo com folhas: fundo transparente, folhas elípticas pontudas com nervura.
function leafClusterTex(key, { hue = [72, 118, 42], leafLen = 30, count = 70, broad = 0.42, seed = 5 } = {}) {
  return signTexture(key, 256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    rand(seed);
    // ramos finos que saem da base do cartão
    const twigs = [];
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (rand() - 0.5) * 2.1;
      const L = 90 + rand() * 70;
      twigs.push({ x0: w / 2 + (rand() - 0.5) * 20, y0: h - 6, a, L });
    }
    c.lineCap = 'round';
    for (const t of twigs) {
      c.strokeStyle = 'rgb(88,70,48)'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(t.x0, t.y0);
      c.quadraticCurveTo(t.x0 + Math.cos(t.a) * t.L * 0.5 + 8, t.y0 + Math.sin(t.a) * t.L * 0.5, t.x0 + Math.cos(t.a) * t.L, t.y0 + Math.sin(t.a) * t.L);
      c.stroke();
    }
    const leaf = (x, y, ang, len, shade) => {
      const wd = len * broad;
      c.save(); c.translate(x, y); c.rotate(ang);
      const g = c.createLinearGradient(-wd, 0, wd, 0);
      const [r, gg, b] = hue.map((v) => Math.max(0, Math.min(255, v * shade)));
      g.addColorStop(0, `rgb(${r * 0.8 | 0},${gg * 0.82 | 0},${b * 0.8 | 0})`);
      g.addColorStop(0.5, `rgb(${r | 0},${gg | 0},${b | 0})`);
      g.addColorStop(1, `rgb(${r * 0.7 | 0},${gg * 0.74 | 0},${b * 0.7 | 0})`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(wd, len * 0.2, wd * 0.8, len * 0.75, 0, len);
      c.bezierCurveTo(-wd * 0.8, len * 0.75, -wd, len * 0.2, 0, 0);
      c.fill();
      c.strokeStyle = `rgba(210,230,160,${0.35 * shade})`; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(0, 1); c.lineTo(0, len * 0.92); c.stroke();
      c.restore();
    };
    // folhas: primeiro as de trás (mais escuras), depois as da frente
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < count / 2; i++) {
        const t = twigs[Math.floor(rand() * twigs.length)];
        const k = 0.25 + rand() * 0.75;
        const x = t.x0 + Math.cos(t.a) * t.L * k + (rand() - 0.5) * 10;
        const y = t.y0 + Math.sin(t.a) * t.L * k + (rand() - 0.5) * 10;
        const ang = t.a - Math.PI / 2 + (rand() - 0.5) * 2.4;
        const len = leafLen * (0.7 + rand() * 0.55);
        const shade = pass ? 0.92 + rand() * 0.35 : 0.6 + rand() * 0.2;
        if (x < len || x > w - len || y < len || y > h - 4) continue;
        leaf(x, y, ang, len, shade);
      }
    }
  });
}

function frondTex() {
  return signTexture('folha_palmeira', 128, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgb(150,140,70)'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, 6); c.stroke();
    rand(31);
    for (let y = h - 40; y > 10; y -= 7) {
      const k = 1 - y / h; // 0 base .. 1 ponta
      const L = (w / 2 - 4) * Math.sin(Math.min(1, (1 - k) * 1.15) * Math.PI * 0.5) * (0.85 + rand() * 0.15);
      for (const s of [-1, 1]) {
        const g = 0.85 + rand() * 0.3;
        c.strokeStyle = `rgb(${62 * g | 0},${112 * g | 0},${40 * g | 0})`;
        c.lineWidth = 4.2 - k * 2;
        c.beginPath(); c.moveTo(w / 2, y);
        c.quadraticCurveTo(w / 2 + s * L * 0.5, y - 10, w / 2 + s * L, y - 26 - rand() * 6);
        c.stroke();
      }
    }
  });
}

// ----------------------------------------------------------- geometria ----
// Tubo afunilado ao longo de uma curva: raio r(t) (t de 0 a 1).
function taperTube(points, r0, r1, { seg = 8, radial = 7, flare = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, seg, 1, radial, false);
  const p = g.attributes.position;
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / (radial + 1));
    const t = ring / seg;
    curve.getPointAt(t, c);
    let r = r0 + (r1 - r0) * Math.pow(t, 0.8);
    if (flare) r *= 1 + flare * Math.exp(-t * 18); // base alargada (colo das raízes)
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(r).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

// Cartão de folhas (2 faces, normais apontando para fora da copa) → arrays.
function pushCard(out, center, size, rot, canopyC, canopyR, colorK) {
  const q = new THREE.Quaternion().setFromEuler(rot);
  const hw = size / 2;
  const corners = [[-hw, -hw * 0.15], [hw, -hw * 0.15], [hw, size * 0.85], [-hw, size * 0.85]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyQuaternion(q).add(center));
  const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const tri = [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]];
  for (const t of tri) for (const k of t) {
    const v = corners[k];
    out.pos.push(v.x, v.y, v.z);
    out.uv.push(uvs[k][0], uvs[k][1]);
    const n = new THREE.Vector3((v.x - canopyC.x) / canopyR.x, (v.y - canopyC.y) / canopyR.y, (v.z - canopyC.z) / canopyR.z);
    const outward = Math.min(1, n.length());
    n.normalize();
    out.nor.push(n.x, n.y, n.z);
    // oclusão: folhas internas e de baixo mais escuras
    const hgt = THREE.MathUtils.clamp((v.y - (canopyC.y - canopyR.y)) / (2 * canopyR.y), 0, 1);
    const ao = (0.5 + 0.5 * outward) * (0.72 + 0.28 * hgt) * colorK;
    // variação de tom por cacho: folhas expostas puxam para o verde-amarelado, internas
    // para o verde-azulado escuro (tint vem do cartão; 0 = neutro)
    const tw = out.tint || 0;
    out.col.push(ao * (0.95 + 0.08 * tw), ao * (1 + 0.03 * tw), ao * (0.9 - 0.1 * tw));
  }
}
function cardsGeometry(out) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  return g;
}

// Espécies (fotos): 0 = copa larga em guarda-chuva; 1 = copa arredondada alta;
// 2 = copa mais rala com galhos aparentes.
const SPECIES = [
  { trunkH: 2.6, r0: 0.17, limbs: 4, limbLen: 2.6, limbRise: 0.55, spread: 1.0, cardSize: 1.7, cardsPerTip: 8, fill: 2.6, tex: 0 },
  { trunkH: 3.1, r0: 0.15, limbs: 4, limbLen: 2.3, limbRise: 0.85, spread: 0.75, cardSize: 1.55, cardsPerTip: 8, fill: 2.8, tex: 1 },
  { trunkH: 2.9, r0: 0.14, limbs: 5, limbLen: 2.3, limbRise: 0.7, spread: 0.9, cardSize: 1.45, cardsPerTip: 6, fill: 2.0, tex: 0 },
];

function buildTree(sp, seed) {
  rand(seed);
  const wood = [];
  const tips = []; // pontas de ramos {p, dir}
  // tronco levemente sinuoso
  const H = sp.trunkH;
  const lean = new THREE.Vector3((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3);
  const top = new THREE.Vector3(lean.x, H, lean.z);
  wood.push(taperTube([new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(lean.x * 0.2 + 0.04, H * 0.35, lean.z * 0.2), new THREE.Vector3(lean.x * 0.6, H * 0.7, lean.z * 0.6 - 0.03), top], sp.r0, sp.r0 * 0.7, { seg: 10, radial: 9, flare: 0.9 }));
  const branch = (from, dir, len, r, depth) => {
    const pts = [from.clone()];
    const d = dir.clone();
    const n = 3;
    for (let i = 1; i <= n; i++) {
      d.x += (rand() - 0.5) * 0.35; d.z += (rand() - 0.5) * 0.35; d.y += (rand() - 0.35) * 0.2;
      d.normalize();
      pts.push(pts[i - 1].clone().addScaledVector(d, len / n));
    }
    wood.push(taperTube(pts, r, r * 0.55, { seg: depth === 0 ? 6 : 3, radial: depth === 0 ? 6 : depth === 1 ? 5 : 3 }));
    const end = pts[n];
    if (depth >= 2 || r < 0.025) { tips.push({ p: end, dir: d.clone() }); return; }
    const kids = depth === 0 ? 3 : 2 + (rand() < 0.5 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const a = Math.atan2(d.z, d.x) + (k - (kids - 1) / 2) * 0.9 + (rand() - 0.5) * 0.5;
      const nd = new THREE.Vector3(Math.cos(a) * sp.spread, sp.limbRise * 0.8 + rand() * 0.4, Math.sin(a) * sp.spread).normalize();
      const at = pts[n - (k === 0 ? 0 : 1)].clone();
      branch(at, nd, len * (0.6 + rand() * 0.15), r * 0.6, depth + 1);
    }
    // ramos intermediários também com folhas
    if (depth >= 1) tips.push({ p: pts[2].clone(), dir: d.clone() });
  };
  for (let i = 0; i < sp.limbs; i++) {
    const a = (i / sp.limbs) * Math.PI * 2 + rand() * 0.8;
    const dir = new THREE.Vector3(Math.cos(a) * sp.spread, sp.limbRise + rand() * 0.3, Math.sin(a) * sp.spread).normalize();
    const at = top.clone().add(new THREE.Vector3(0, -rand() * 0.5, 0));
    branch(at, dir, sp.limbLen * (0.8 + rand() * 0.35), sp.r0 * 0.62, 0);
  }
  // copa: elipsoide envolvendo as pontas
  const bb = new THREE.Box3();
  tips.forEach((t) => bb.expandByPoint(t.p));
  const cc = bb.getCenter(new THREE.Vector3()); cc.y += 0.35;
  const cr = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5).addScalar(0.9);
  const cards = { pos: [], nor: [], uv: [], col: [] };
  const cmin = new THREE.Vector3(Infinity, Infinity, Infinity), cmax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const t of tips) {
    for (let k = 0; k < sp.cardsPerTip; k++) {
      const c = t.p.clone().add(new THREE.Vector3((rand() - 0.5) * 0.9, (rand() - 0.3) * 0.7, (rand() - 0.5) * 0.9));
      const yaw = rand() * Math.PI * 2;
      const tilt = (rand() - 0.5) * 1.4;
      cards.tint = (c.y - cc.y) / cr.y + (((k * 7919) % 13) / 13 - 0.5) * 0.8;   // sem consumir o gerador
      cmin.min(c); cmax.max(c);
      pushCard(cards, c, sp.cardSize * (0.8 + rand() * 0.45), new THREE.Euler(tilt, yaw, (rand() - 0.5) * 0.8, 'YXZ'), cc, cr, 0.85 + rand() * 0.3);
    }
  }
  // preenchimento do interior da copa (folhas mais escuras), evita "buracos"
  const fill = Math.round(tips.length * sp.fill);
  for (let k = 0; k < fill; k++) {
    const u = rand() * Math.PI * 2, v = Math.acos(2 * rand() - 1), rr = Math.cbrt(rand()) * 0.75;
    const c = new THREE.Vector3(cc.x + Math.sin(v) * Math.cos(u) * cr.x * rr, cc.y + Math.cos(v) * cr.y * rr * 0.8, cc.z + Math.sin(v) * Math.sin(u) * cr.z * rr);
    cards.tint = -0.6;
    pushCard(cards, c, sp.cardSize * 1.15, new THREE.Euler((rand() - 0.5) * 1.2, rand() * 6.28, 0, 'YXZ'), cc, cr, 0.85);
  }
  // Adensamento (acabamento): cachos extras com gerador PRÓPRIO, depois da copa original
  // (que fica idêntica). Centros limitados à caixa dos cachos originais, encolhida, e
  // tamanho menor — a copa ganha massa sem crescer. Na metade de cima, cachos deitados
  // fecham a copa vista do alto.
  rand(seed + 7777);
  const shrink = new THREE.Vector3().subVectors(cmax, cmin).multiplyScalar(0.15);
  const lo = cmin.clone().add(shrink), hi = cmax.clone().sub(shrink);
  const extra = Math.round(tips.length * sp.cardsPerTip * 0.45);
  for (let k = 0; k < extra; k++) {
    const t = tips[Math.floor(rand() * tips.length)];
    const c = t.p.clone().add(new THREE.Vector3((rand() - 0.5) * 0.9, (rand() - 0.1) * 0.6, (rand() - 0.5) * 0.9)).clamp(lo, hi);
    const up = c.y > cc.y;
    const tilt = up ? -Math.PI / 2 + (rand() - 0.5) * 0.8 : (rand() - 0.5) * 1.2;
    cards.tint = up ? 0.6 + rand() * 0.5 : -0.3;
    pushCard(cards, c, sp.cardSize * (0.6 + rand() * 0.2), new THREE.Euler(tilt, rand() * 6.28, (rand() - 0.5) * 0.6, 'YXZ'), cc, cr, 0.9 + rand() * 0.2);
  }
  return { trunk: mergeGeometries(wood), leaves: cardsGeometry(cards) };
}

// relevo da casca: fissuras verticais irregulares (mapa de normais a partir de altura)
function barkNormal() {
  const W = 64, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), im = x.createImageData(W, H), h = new Float32Array(W * H);
  rand(9);
  const cols = Array.from({ length: 7 }, () => ({ x: rand() * W, w: 1.5 + rand() * 2.5, f: rand() * 6 }));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let v = 1;
    for (const k of cols) { const cx = k.x + Math.sin(j * 0.05 + k.f) * 3; let dx = Math.abs(i - cx); dx = Math.min(dx, W - dx); v = Math.min(v, dx / k.w); }
    h[j * W + i] = Math.min(1, v) * (0.85 + 0.15 * Math.sin(j * 0.31 + i));
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const hx = h[j * W + ((i + 1) % W)] - h[j * W + ((i - 1 + W) % W)], hy = h[((j + 1) % H) * W + i] - h[((j - 1 + H) % H) * W + i];
    const n = new THREE.Vector3(-hx * 2, -hy * 2, 1).normalize(), o = (j * W + i) * 4;
    im.data[o] = (n.x * 0.5 + 0.5) * 255; im.data[o + 1] = (n.y * 0.5 + 0.5) * 255; im.data[o + 2] = (n.z * 0.5 + 0.5) * 255; im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
}

let PROTO = null;
function protos() {
  if (PROTO) return PROTO;
  const texA = leafClusterTex('folhas_oiti', { hue: [70, 122, 40], leafLen: 24, count: 230, broad: 0.42, seed: 7 });
  const texB = leafClusterTex('folhas_copa2', { hue: [84, 128, 46], leafLen: 19, count: 280, broad: 0.46, seed: 13 });
  const mk = (map) => new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.3, side: THREE.FrontSide, color: 0xffffff });
  const mats = [mk(texA), mk(texB)];
  const barkTex = signTexture('casca_arvore', 64, 256, (c, w, h) => {
    c.fillStyle = '#6a5a48'; c.fillRect(0, 0, w, h);
    rand(3);
    for (let i = 0; i < 260; i++) { const g = 70 + rand() * 60; c.fillStyle = `rgba(${g | 0},${g * 0.85 | 0},${g * 0.7 | 0},0.5)`; c.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 6 + rand() * 18); }
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(160,160,140,0.25)'; c.beginPath(); c.ellipse(rand() * w, rand() * h, 3 + rand() * 6, 2 + rand() * 4, 0, 0, 7); c.fill(); }
  });
  barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping; barkTex.repeat.set(2, 3);
  const barkN = barkNormal(); barkN.repeat.set(2, 3);
  const bark = new THREE.MeshStandardMaterial({ map: barkTex, normalMap: barkN, normalScale: new THREE.Vector2(1.4, 1.4), color: 0xd8d0c4, roughness: 0.95 });
  const list = [];
  SPECIES.forEach((sp, i) => list.push({ ...buildTree(sp, 1000 + i * 77), mat: mats[sp.tex] }));
  PROTO = { list, bark, mats, texA };
  return PROTO;
}

// Árvores instanciadas: list = [{x, z, s, rot, v, y}]
export function treesInstanced(list) {
  const P = protos();
  const g = group('arvores');
  P.list.forEach((pr, v) => {
    const items = list.filter((t) => (t.v ?? 0) % P.list.length === v);
    if (!items.length) return;
    const tm = new THREE.InstancedMesh(pr.trunk, P.bark, items.length);
    const lm = new THREE.InstancedMesh(pr.leaves, pr.mat, items.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    items.forEach((t, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot ?? 0);
      const k = t.s ?? 1;
      s.set(k, k * (0.92 + ((i * 37) % 17) / 100), k);
      p.set(t.x, t.y ?? 0, t.z);
      m4.compose(p, q, s);
      tm.setMatrixAt(i, m4); lm.setMatrixAt(i, m4);
    });
    tm.castShadow = lm.castShadow = true; tm.receiveShadow = lm.receiveShadow = true;
    lm.userData.noAO = true;
    tm.computeBoundingSphere(); lm.computeBoundingSphere();
    g.add(tm, lm);
  });
  return g;
}

// Palmeira: estipe anelado (afunilado), bainhas e folhas pinadas arqueadas.
let PALM = null;
function palmProto() {
  if (PALM) return PALM;
  const ring = signTexture('estipe_palmeira', 64, 128, (c, w, h) => {
    c.fillStyle = '#8b8170'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { c.fillStyle = 'rgba(60,50,40,0.55)'; c.fillRect(0, y, w, 3); c.fillStyle = 'rgba(200,190,170,0.25)'; c.fillRect(0, y + 3, w, 2); }
  });
  ring.wrapS = ring.wrapT = THREE.RepeatWrapping; ring.repeat.set(2, 6);
  PALM = {
    trunkM: new THREE.MeshStandardMaterial({ map: ring, roughness: 0.9 }),
    leafM: new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.3, color: 0xe8f0d0 }),
  };
  return PALM;
}
export function palm(x, z, h = 5, seed = 1) {
  const P = palmProto();
  rand(500 + seed * 13);
  const g = group('palmeira');
  const topP = new THREE.Vector3(0.25 + (rand() - 0.5) * 0.3, h, (rand() - 0.5) * 0.3);
  const trunk = new THREE.Mesh(taperTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, h * 0.5, 0), topP], 0.2, 0.15, { seg: 12, radial: 10, flare: 0.35 }), P.trunkM);
  trunk.castShadow = true; g.add(trunk);
  // capitel (bainhas verdes)
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0x5e7d3a, roughness: 0.8 }));
  crown.position.copy(topP).add(new THREE.Vector3(0, 0.3, 0)); g.add(crown);
  const fronds = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const L = 2.4 + rand() * 0.6, W = 1.0;
    const geo = new THREE.PlaneGeometry(W, L, 4, 10);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const yy = THREE.MathUtils.clamp((p.getY(k) + L / 2) / L, 0, 1); // 0 base → 1 ponta
      const xx = p.getX(k);
      // arco descendente e dobra em V ao longo da nervura
      p.setXYZ(k, xx * (1 - yy * 0.35), yy * L, -Math.pow(yy, 1.8) * L * 0.55 - Math.abs(xx) * 0.35);
    }
    geo.computeVertexNormals();
    const a = (i / n) * Math.PI * 2 + rand() * 0.3;
    const up = i % 3 === 0 ? 0.25 : -0.35 - rand() * 0.4;
    geo.rotateX(-Math.PI / 2 + 0.6 + up);
    geo.rotateY(a);
    geo.translate(topP.x, topP.y + 0.55, topP.z);
    fronds.push(geo);
  }
  const fm = new THREE.Mesh(mergeGeometries(fronds), P.leafM); fm.castShadow = true; fm.userData.noAO = true; g.add(fm);
  g.userData.noMerge = true;
  g.position.set(x, 0, z);
  return g;
}

// Arbusto: domo de cartões de folhas (mesma textura das árvores) + galhos.
export function shrub(x, z, r = 0.8, flowerM = null) {
  const P = protos();
  rand(Math.floor(x * 13 + z * 7) + 991);
  const g = group('arbusto');
  const cards = { pos: [], nor: [], uv: [], col: [] };
  const cmin = new THREE.Vector3(Infinity, Infinity, Infinity), cmax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const cc = new THREE.Vector3(0, r * 0.55, 0), cr = new THREE.Vector3(r, r * 0.6, r);
  const n = Math.round(18 + r * 26);
  for (let k = 0; k < n; k++) {
    const u = rand() * Math.PI * 2, v = Math.acos(rand()), rr = 0.45 + rand() * 0.55;
    const c = new THREE.Vector3(Math.sin(v) * Math.cos(u) * r * rr, Math.cos(v) * r * 0.75 * rr + 0.02, Math.sin(v) * Math.sin(u) * r * rr);
    pushCard(cards, c, r * (0.65 + rand() * 0.35), new THREE.Euler((rand() - 0.5) * 1.4, rand() * 6.28, (rand() - 0.5) * 0.6, 'YXZ'), cc, cr, 0.95 + rand() * 0.3);
  }
  const m = new THREE.Mesh(cardsGeometry(cards), P.mats[1]); m.castShadow = true; m.receiveShadow = true; m.userData.noAO = true; g.add(m);
  if (flowerM) {
    const fl = [];
    for (let k = 0; k < 22; k++) {
      const a = rand() * 6.28, hh = 0.45 + rand() * 0.5;
      const s = new THREE.IcosahedronGeometry(0.045, 0); s.translate(Math.cos(a) * r * 0.82, r * hh * 0.95 + 0.1, Math.sin(a) * r * 0.78);
      fl.push(s);
    }
    g.add(new THREE.Mesh(mergeGeometries(fl), flowerM));
  }
  g.userData.noMerge = true; // mantém a cor por vértice (oclusão) das folhas
  g.position.set(x, 0.18, z);
  return g;
}

// expõe o material de folhas para outros usos (vasos/jardineiras)
export function leafMaterial() { return protos().mats[1]; }
void M;
