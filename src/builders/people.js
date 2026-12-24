// =============================================================================
// people.js — frentistas procedurais (CRIAÇÃO AUTORIZADA) com anatomia real.
// Corpo modelado por "loft" de seções elípticas (tronco com peito, cintura e
// ombros; coxas, pernas, braços e antebraços afunilados), cabeça com crânio,
// mandíbula, nariz, olhos (esclera e íris), sobrancelhas, lábios e orelhas;
// mãos com palma, quatro dedos e polegar; calçados com sola e biqueira.
// Uniforme (foto 03: camisa vermelha e boné vermelho): camisa polo vermelha
// com gola e punhos amarelos, faixa refletiva e símbolo no peito; calça
// cinza-grafite com faixas refletivas; boné com aba curva. Pessoas genéricas,
// sem semelhança com ninguém real. Esqueleto articulado (quadril, joelhos,
// ombros, cotovelos, pescoço) animado proceduralmente. Frente = +Z local.
// =============================================================================
import * as THREE from 'three';
import { capsula } from '../core/MiraRapida.js';
import { Braco, pegaDoBico, doisOssos, orientar } from '../core/Braco.js';
import { group, sphere, loft, loftGeo, tube, extrude, mergeChildren, rbox, box, decal } from './helpers.js';
import { signTexture, BOLD_FONT, drawPecten, rand } from '../core/Textures.js';
import { skinnedAsset } from '../core/Assets.js';
import brancoUrl from '../assets/sketchfab/frentista_branco.webp?url';
// uniforme branco (um frentista): mesma textura repintada com a camisa branca e o logotipo
let _branco = null;
function uniformeBranco() {
  if (!_branco) { _branco = new THREE.TextureLoader().load(brancoUrl); _branco.flipY = false; _branco.colorSpace = THREE.SRGBColorSpace; }
  return _branco;
}

const SKINS = [0xc58c64, 0x8d5a3b, 0xe0b18f, 0x6e4530, 0xd49a72, 0xa86c49];
const HAIR = [0x1b1410, 0x2a1d15, 0x0d0d0d, 0x3b2a1c, 0x161616, 0x4a3524];
const IRIS = [0x3b2414, 0x2a1a10, 0x4a3420, 0x241610, 0x3d2a18, 0x30200f];

// --------------------------------------------------------------- texturas --
// Camisa: u ao redor do tronco (0,25 = frente, 0,75 = costas), v de 0 (barra)
// a 1 (gola). Tronco: t de -0,12 a 0,5 m.
function shirtTex(civil) {
  return signTexture(civil ? 'camisa_civil' : 'camisa_frentista', 512, 320, (c, w, h) => {
    const base = civil ? '#2d4f7c' : '#c8161d';
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    rand(civil ? 21 : 11);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${rand() < 0.5 ? '0,0,0' : '255,255,255'},0.035)`; c.fillRect(rand() * w, rand() * h, 1, 1); }
    const V = (t) => h * (1 - (t + 0.12) / 0.62); // posição vertical no canvas
    const U = (u) => u * w;
    // dobras/vincos suaves
    for (let i = 0; i < 14; i++) { const x = rand() * w; const g = c.createLinearGradient(x - 8, 0, x + 8, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 8, V(0.1), 16, V(-0.12) - V(0.1)); }
    // barra com costura
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, V(-0.1), w, 2);
    if (civil) return;
    const yel = '#f8c80a';
    // recortes amarelos nos ombros (pala) e gola
    c.fillStyle = yel; c.fillRect(0, V(0.5), w, V(0.455) - V(0.5));
    c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, V(0.455), w, 1.5);
    // faixa refletiva (cinza prateado com bordas amarelas)
    const ys = V(0.06), ye = V(0.03);
    c.fillStyle = yel; c.fillRect(0, ys - 3, w, ye - ys + 6);
    const rg = c.createLinearGradient(0, ys, 0, ye); rg.addColorStop(0, '#c9cdd0'); rg.addColorStop(0.5, '#eef1f3'); rg.addColorStop(1, '#b8bcc0');
    c.fillStyle = rg; c.fillRect(0, ys, w, ye - ys);
    // vista (carcela) da polo com 2 botões
    c.fillStyle = '#a5121a'; c.fillRect(U(0.25) - 9, V(0.5), 18, V(0.36) - V(0.5));
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1; c.strokeRect(U(0.25) - 9, V(0.5), 18, V(0.36) - V(0.5));
    c.fillStyle = '#f0f0f0';
    for (const t of [0.44, 0.39]) { c.beginPath(); c.arc(U(0.25), V(t), 3.2, 0, 7); c.fill(); }
    // símbolo (concha) no peito esquerdo do usuário (+X → u > 0,25)
    drawPecten(c, U(0.315), V(0.33), 30);
    // costas: identificação do posto
    c.fillStyle = yel; c.textAlign = 'center'; c.font = `800 26px ${BOLD_FONT}`; c.fillText('POSTO', U(0.75), V(0.36));
    c.font = `800 20px ${BOLD_FONT}`; c.fillText('PREMIUM', U(0.75), V(0.31));
  });
}
function pantsTex(civil) {
  return signTexture(civil ? 'calca_jeans' : 'calca_frentista', 128, 128, (c, w, h) => {
    c.fillStyle = civil ? '#34465e' : '#34373b'; c.fillRect(0, 0, w, h);
    rand(civil ? 5 : 6);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${civil ? '200,210,230' : '255,255,255'},${civil ? 0.07 : 0.035})`; c.fillRect(rand() * w, rand() * h, 1, 2); }
  });
}
function capTex() {
  return signTexture('bone_frentista', 256, 128, (c, w, h) => {
    c.fillStyle = '#c8161d'; c.fillRect(0, 0, w, h);
    // costuras dos gomos
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { const x = (i / 6) * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    // painel frontal: símbolo (frente = u 0,25)
    drawPecten(c, w * 0.25, h * 0.62, 40);
  });
}

// malha piquet da camisa polo: relevo fino em grade (normal map), compartilhado
let _knit = null;
function fabricNormal() {
  if (_knit) return _knit;
  const W = 64, c = document.createElement('canvas'); c.width = c.height = W;
  const x = c.getContext('2d'), im = x.createImageData(W, W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const a = Math.sin((i / W) * Math.PI * 32), b = Math.sin((j / W) * Math.PI * 32 + (i % 4 < 2 ? 0.8 : 0));
    const nx = Math.cos((i / W) * Math.PI * 32) * 0.35, ny = Math.cos((j / W) * Math.PI * 32) * 0.35 * (0.6 + 0.4 * a * b);
    const n = new THREE.Vector3(nx, ny, 1).normalize(), o = (j * W + i) * 4;
    im.data[o] = (n.x * 0.5 + 0.5) * 255; im.data[o + 1] = (n.y * 0.5 + 0.5) * 255; im.data[o + 2] = (n.z * 0.5 + 0.5) * 255; im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  _knit = new THREE.CanvasTexture(c); _knit.wrapS = _knit.wrapT = THREE.RepeatWrapping; _knit.repeat.set(6, 6); _knit.colorSpace = THREE.NoColorSpace;
  return _knit;
}

// íris: fibras radiais em dois tons, anel limbal escuro e pupila
const _iris = new Map();
function irisTex(color) {
  if (_iris.has(color)) return _iris.get(color);
  const t = signTexture('iris_' + color, 64, 64, (c, w, h) => {
    const base = new THREE.Color(color), light = base.clone().lerp(new THREE.Color(0xc79a5a), 0.35);
    c.fillStyle = '#' + base.getHexString(); c.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) { const a = (k / 90) * Math.PI * 2; c.strokeStyle = k % 2 ? '#' + light.getHexString() : 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 9, h / 2 + Math.sin(a) * 9); c.lineTo(w / 2 + Math.cos(a) * 30, h / 2 + Math.sin(a) * 30); c.stroke(); }
    c.strokeStyle = 'rgba(0,0,0,0.75)'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h / 2, 30, 0, 7); c.stroke();
  });
  _iris.set(color, t); return t;
}
// cabelo: fios (estrias claras/escuras ao longo da direção de penteado)
let _hairT = null;
function hairTex() {
  if (_hairT) return _hairT;
  _hairT = signTexture('cabelo_fios', 128, 128, (c, w, h) => {
    c.fillStyle = '#9a9a9a'; c.fillRect(0, 0, w, h);
    rand(77);
    for (let i = 0; i < 700; i++) { const x = rand() * w, g = 90 + rand() * 120; c.strokeStyle = `rgb(${g | 0},${g | 0},${g | 0})`; c.lineWidth = 0.6 + rand(); c.beginPath(); c.moveTo(x, rand() * h); c.lineTo(x + (rand() - 0.5) * 4, rand() * h); c.stroke(); }
  });
  _hairT.wrapS = _hairT.wrapT = THREE.RepeatWrapping; _hairT.repeat.set(6, 2);
  return _hairT;
}
// crachá genérico
let _badge = null;
function badgeTex() {
  if (_badge) return _badge;
  _badge = signTexture('cracha_frentista', 128, 80, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c8161d'; c.fillRect(0, 0, w, 18);
    c.fillStyle = '#f8c80a'; c.fillRect(0, 18, w, 4);
    c.fillStyle = '#fff'; c.font = `800 12px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('POSTO PREMIUM', w / 2, 13);
    c.fillStyle = '#c9cdd1'; c.fillRect(8, 28, 32, 42);
    c.fillStyle = '#9aa0a6'; c.beginPath(); c.arc(24, 42, 8, 0, 7); c.fill(); c.fillRect(13, 53, 22, 14);
    c.fillStyle = '#222'; c.textAlign = 'left'; c.font = `800 13px ${BOLD_FONT}`; c.fillText('FRENTISTA', 46, 46);
    c.fillStyle = '#666'; c.font = `600 9px ${BOLD_FONT}`; c.fillText('Atendimento', 46, 60);
  });
  return _badge;
}

// --------------------------------------------------------- partes do corpo --
function headParts(skin, hair, irisColor, civil, capM, brimM, beard = false) {
  const head = group('cabeca');
  // crânio + rosto (y = 0 logo abaixo dos olhos; chin -0,115; topo 0,155)
  const skull = loft([
    [-0.128, 0.022, 0.02, 0, 0.04], [-0.118, 0.045, 0.04, 0, 0.034], [-0.095, 0.06, 0.07, 0, 0.016],
    [-0.06, 0.068, 0.088, 0, 0.006], [-0.02, 0.073, 0.095, 0, 0], [0.025, 0.076, 0.098, 0, -0.003],
    [0.07, 0.075, 0.097, 0, -0.008], [0.11, 0.065, 0.086, 0, -0.012], [0.14, 0.042, 0.058, 0, -0.015], [0.156, 0.006, 0.008, 0, -0.015],
  ], skin, { radial: 24, sub: 3 });
  // tom de pele por região (cor por vértice): órbitas mais escuras, bochechas e nariz
  // levemente corados, sombra sob o queixo e — em parte dos frentistas — barba rala
  {
    const pa = skull.geometry.attributes.position, col = [];
    const g = (x, y, z, cx, cy, cz, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r));
    // escultura leve do rosto (milímetros): arcada supraciliar, órbitas, maçãs do rosto,
    // mandíbula e queixo — o contorno geral da cabeça não muda
    for (let i = 0; i < pa.count; i++) {
      let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      if (z < 0.02) continue;
      const brow = Math.max(g(x, y, z, 0.03, 0.046, 0.09, 0.02), g(x, y, z, -0.03, 0.046, 0.09, 0.02));
      const sock = Math.max(g(x, y, z, 0.032, 0.022, 0.088, 0.014), g(x, y, z, -0.032, 0.022, 0.088, 0.014));
      const cheek = Math.max(g(x, y, z, 0.05, -0.004, 0.075, 0.02), g(x, y, z, -0.05, -0.004, 0.075, 0.02));
      const jaw = THREE.MathUtils.smoothstep(-y, 0.06, 0.095) * THREE.MathUtils.smoothstep(Math.abs(x), 0.03, 0.06);
      const chin = g(x, y, z, 0, -0.105, 0.08, 0.02);
      z += brow * 0.0035 - sock * 0.003 + cheek * 0.0025 + chin * 0.004;
      x += Math.sign(x) * (cheek * 0.0025 + jaw * 0.003);
      pa.setXYZ(i, x, y, z);
    }
    skull.geometry.computeVertexNormals();
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      let r = 1, gg = 1, b = 1;
      const sock = Math.max(g(x, y, z, 0.032, 0.024, 0.08, 0.022), g(x, y, z, -0.032, 0.024, 0.08, 0.022));
      r -= sock * 0.16; gg -= sock * 0.19; b -= sock * 0.15;
      const cheek = Math.max(g(x, y, z, 0.048, -0.012, 0.08, 0.028), g(x, y, z, -0.048, -0.012, 0.08, 0.028));
      gg -= cheek * 0.06; b -= cheek * 0.07;
      const chin = THREE.MathUtils.smoothstep(-y, 0.09, 0.125);
      r -= chin * 0.14; gg -= chin * 0.15; b -= chin * 0.14;
      if (beard && y < -0.03 && z > -0.02) { const k = THREE.MathUtils.smoothstep(-y, 0.03, 0.06) * 0.22; r -= k; gg -= k * 1.02; b -= k * 0.95; }
      col.push(r, gg, b);
    }
    skull.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const faceM = skin.clone(); faceM.vertexColors = true; skull.material = faceM;
  }
  head.add(skull);
  // nariz
  head.add(loft([[0.03, 0.007, 0.005, 0, 0.094], [0.005, 0.01, 0.012, 0, 0.1], [-0.022, 0.016, 0.014, 0, 0.103], [-0.032, 0.012, 0.008, 0, 0.098]], skin, { radial: 10, sub: 2 }));
  const nostrilM = new THREE.MeshStandardMaterial({ color: new THREE.Color(skin.color).multiplyScalar(0.35), roughness: 0.8 });
  for (const s2 of [-1, 1]) head.add(sphere(0.0042, nostrilM, { x: s2 * 0.0085, y: -0.03, z: 0.097, sx: 1.2, sy: 0.55, sz: 1, seg: 8, shadow: false }));
  // olhos: esclera, íris, pupila; pálpebra superior
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf2efe8, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });   // olho úmido
  const irisM = new THREE.MeshPhysicalMaterial({ map: irisTex(irisColor), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  const pupilM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1 });
  for (const s of [-1, 1]) {
    head.add(sphere(0.0125, white, { x: s * 0.032, y: 0.024, z: 0.083, sx: 1.15, sy: 0.75, sz: 0.7, seg: 12, shadow: false }));
    const ir = new THREE.Mesh(new THREE.CircleGeometry(0.0062, 14), irisM); ir.position.set(s * 0.032, 0.024, 0.0918); head.add(ir);
    const pu = new THREE.Mesh(new THREE.CircleGeometry(0.0028, 10), pupilM); pu.position.set(s * 0.032, 0.024, 0.0921); head.add(pu);
    head.add(sphere(0.014, skin, { x: s * 0.032, y: 0.031, z: 0.08, sx: 1.15, sy: 0.45, sz: 0.75, seg: 10, shadow: false })); // pálpebra
    head.add(sphere(0.013, skin, { x: s * 0.032, y: 0.0165, z: 0.08, sx: 1.12, sy: 0.3, sz: 0.72, seg: 10, shadow: false })); // pálpebra inferior
    head.add(tube([[s * 0.0185, 0.0285, 0.0905], [s * 0.032, 0.0315, 0.0935], [s * 0.046, 0.0285, 0.0885]], 0.0012, hair, { seg: 6, radial: 3, shadow: false })); // linha dos cílios
    head.add(tube([[s * 0.014, 0.043, 0.094], [s * 0.032, 0.048, 0.095], [s * 0.05, 0.044, 0.088]], 0.0035, hair, { seg: 6, radial: 4, shadow: false })); // sobrancelha
    // orelha (concha achatada com hélice)
    const ear = sphere(0.028, skin, { x: s * 0.075, y: 0.012, z: -0.006, sx: 0.32, sy: 1, sz: 0.62, seg: 12 });
    ear.rotation.y = s * 0.25; head.add(ear);
    head.add(sphere(0.008, skin, { x: s * 0.072, y: -0.012, z: 0.004, seg: 8, shadow: false })); // lóbulo
  }
  // lábios
  const lipM = new THREE.MeshStandardMaterial({ color: new THREE.Color(skin.color).multiplyScalar(0.72), roughness: 0.45 });
  head.add(sphere(0.02, lipM, { y: -0.05, z: 0.087, sx: 1, sy: 0.22, sz: 0.4, seg: 12, shadow: false }));
  head.add(sphere(0.019, lipM, { y: -0.059, z: 0.085, sx: 1, sy: 0.26, sz: 0.4, seg: 12, shadow: false }));
  // cabelo: casca sobre o crânio com linha frontal (franja recuada)
  const hg = loftGeo([[-0.07, 0.07, 0.092, 0, -0.012], [-0.02, 0.078, 0.1, 0, -0.004], [0.03, 0.081, 0.103, 0, -0.004], [0.075, 0.08, 0.102, 0, -0.009], [0.115, 0.07, 0.091, 0, -0.013], [0.145, 0.046, 0.062, 0, -0.016], [0.163, 0.006, 0.008, 0, -0.016]], { radial: 24, sub: 3 });
  const hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const lim = z > 0.02 ? 0.082 - Math.abs(x) * 0.25 : (Math.abs(x) > 0.06 && z > -0.03 ? 0.02 : -0.07);
    if (y < lim) hp.setY(i, lim);
  }
  hg.computeVertexNormals();
  const hairMesh = new THREE.Mesh(hg, hair); hairMesh.castShadow = true; head.add(hairMesh);
  if (!civil) {
    // boné: copa em gomos + botão + aba curva
    const crown = loft([[0.06, 0.082, 0.104, 0, -0.008], [0.1, 0.08, 0.1, 0, -0.01], [0.135, 0.066, 0.082, 0, -0.012], [0.165, 0.035, 0.044, 0, -0.012], [0.176, 0.004, 0.005, 0, -0.012]], capM, { radial: 24, sub: 3 });
    head.add(crown);
    head.add(sphere(0.008, capM, { y: 0.176, z: -0.012, sy: 0.5, seg: 8, shadow: false }));
    const brimPts = []; for (let i = 0; i <= 16; i++) { const a = Math.PI * (i / 16); brimPts.push([Math.cos(a) * 0.085, Math.sin(a) * 0.075]); }
    const brim = extrude(brimPts, 0.006, brimM, { curveSeg: 4 });
    const bp = brim.geometry.attributes.position;
    for (let i = 0; i < bp.count; i++) { const x = bp.getX(i); bp.setZ(i, bp.getZ(i) + (x * x) * 3.2); } // laterais da aba curvadas para baixo
    brim.geometry.computeVertexNormals();
    brim.rotation.x = Math.PI / 2 - 0.12; brim.position.set(0, 0.07, 0.07);
    head.add(brim);
  }
  return mergeChildren(head, { deep: true });
}

function handParts(skin, s) {
  const hand = group('mao');
  const nailM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(skin.color).lerp(new THREE.Color(0xf3d6cc), 0.55), roughness: 0.3, clearcoat: 0.6 });
  // palma (largura no eixo Z, espessura no eixo X — palma voltada para o corpo)
  hand.add(loft([[0.01, 0.017, 0.024], [-0.02, 0.019, 0.036], [-0.06, 0.017, 0.041], [-0.085, 0.014, 0.039]], skin, { radial: 12, sub: 2 }));
  // dedos (indicador → mínimo) levemente flexionados em direção à palma
  const fingers = [[0.028, 0.08], [0.01, 0.088], [-0.009, 0.083], [-0.026, 0.068]];
  // cada dedo com abertura (leque) e curvatura próprias — separa a silhueta dos dedos
  const splay = [0.07, 0.02, -0.03, -0.08], curl = [0.22, 0.3, 0.36, 0.42];
  fingers.forEach(([z, L], fi) => {
    const f = group('dedo'); f.position.set(0, -0.083, z * 1.06); f.rotation.set(splay[fi], 0, -s * curl[fi]);
    f.add(loft([[0, 0.0095, 0.0095], [-L * 0.45, 0.0088, 0.009], [-L * 0.8, 0.0078, 0.008], [-L, 0.004, 0.004]], skin, { radial: 8, sub: 2, shadow: false }));
    f.add(sphere(0.0062, nailM, { x: s * 0.0062, y: -L * 0.84, sx: 0.28, sy: 1.25, sz: 0.95, seg: 8, shadow: false })); // unha (dorso do dedo)
    hand.add(f);
  });
  // polegar (frente, apontando para baixo e para dentro)
  const th = group('polegar'); th.position.set(-s * 0.006, -0.03, 0.036); th.rotation.set(0.5, 0, -s * 0.35);
  th.add(loft([[0, 0.012, 0.012], [-0.03, 0.011, 0.011], [-0.055, 0.0085, 0.009], [-0.066, 0.004, 0.004]], skin, { radial: 8, sub: 2, shadow: false }));
  hand.add(th);
  return mergeChildren(hand, { deep: true });
}

function shoe(shoeM, soleM) {
  const g = group('calcado');
  // cabedal (eixo Z do calcanhar à ponta); seção: [z, meia largura, meia altura, 0, centro Y]
  g.add(loft([[-0.078, 0.03, 0.035, 0, 0.055, 2.5], [-0.065, 0.041, 0.045, 0, 0.058, 2.8], [-0.01, 0.045, 0.05, 0, 0.058, 3], [0.06, 0.047, 0.04, 0, 0.047, 3], [0.13, 0.043, 0.03, 0, 0.038, 2.8], [0.175, 0.032, 0.021, 0, 0.031, 2.4], [0.19, 0.01, 0.01, 0, 0.028]], shoeM, { axis: 'z', radial: 16, sub: 3 }));
  // sola com salto
  g.add(loft([[-0.082, 0.034, 0.014, 0, 0.014, 4], [-0.02, 0.043, 0.014, 0, 0.014, 4], [0.08, 0.05, 0.011, 0, 0.011, 4], [0.17, 0.038, 0.011, 0, 0.011, 3.5], [0.195, 0.015, 0.011, 0, 0.012]], soleM, { axis: 'z', radial: 16, sub: 2 }));
  // cadarços
  const lace = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  for (let i = 0; i < 4; i++) g.add(sphere(0.012, lace, { y: 0.094 - i * 0.008, z: 0.0 + i * 0.022, sx: 2.2, sy: 0.3, sz: 0.5, seg: 6, shadow: false }));
  return mergeChildren(g, { deep: true });
}

export function frentista(d, ctx) {
  const v = (d.dims.variante || 1) - 1;
  const civil = !!d.dims.civil;
  const pronto = civil ? null : skinnedAsset('frentista');
  if (pronto) return frentistaPronto(d, ctx, pronto, v);
  // pele: base acetinada + sheen (penugem/oleosidade) tingido pela própria cor
  const skinC = new THREE.Color(SKINS[v % SKINS.length]);
  const skin = new THREE.MeshPhysicalMaterial({ color: skinC, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.45, sheenColor: skinC.clone().lerp(new THREE.Color(0xffd9c4), 0.5), clearcoat: 0.06, clearcoatRoughness: 0.5 });
  const hair = new THREE.MeshStandardMaterial({ color: HAIR[v % HAIR.length], map: hairTex(), bumpMap: hairTex(), bumpScale: 0.6, roughness: 0.75 });
  const knit = fabricNormal();
  const cloth = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.85, sheen: 0.25, sheenRoughness: 0.8, sheenColor: 0x3a3a3a, normalMap: knit, normalScale: new THREE.Vector2(0.35, 0.35), ...o });
  const shirt = cloth({ map: shirtTex(civil) });
  const sleeveM = cloth({ color: civil ? 0x2d4f7c : 0xc8161d });
  const yellow = cloth({ color: civil ? 0x2d4f7c : 0xf8c80a, roughness: 0.78 });
  const ptx = pantsTex(civil); ptx.wrapS = ptx.wrapT = THREE.RepeatWrapping; ptx.repeat.set(3, 3);
  const pants = cloth({ map: ptx, roughness: 0.9, sheen: 0.2 });
  const shoeM = new THREE.MeshStandardMaterial({ color: civil ? 0xe8e8e8 : 0x111111, roughness: civil ? 0.6 : 0.35 });
  const soleM = new THREE.MeshStandardMaterial({ color: civil ? 0xf4f4f4 : 0x2a2a2a, roughness: 0.8 });
  const reflect = new THREE.MeshStandardMaterial({ color: 0xdde1e4, roughness: 0.25, metalness: 0.55 });
  const capM = cloth({ map: capTex(), roughness: 0.8 });
  const brimM = cloth({ color: 0xc8161d, roughness: 0.72 });
  const beltM = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.45 });

  const root = group('frentista');
  const body = group('corpo'); root.add(body);
  const scale = 0.94 + ((v * 37) % 9) / 100; // ≈ 1,68–1,82 m
  body.scale.setScalar(scale);
  const hipY = 0.9;
  const pelvis = group('pelve'); pelvis.position.y = hipY; body.add(pelvis);
  // quadril/calça (cintura até o gancho)
  pelvis.add(loft([[0.09, 0.146, 0.096, 0, 0.002], [0.02, 0.155, 0.1, 0, 0], [-0.06, 0.17, 0.11, 0, -0.006], [-0.12, 0.16, 0.104, 0, -0.004], [-0.16, 0.11, 0.08]], pants, { radial: 20, sub: 3 }));
  // cinto com fivela
  pelvis.add(loft([[0.075, 0.15, 0.1], [0.045, 0.153, 0.101]], beltM, { radial: 20, sub: 1, shadow: false }));
  pelvis.add(extrude([[-0.022, -0.016], [0.022, -0.016], [0.022, 0.016], [-0.022, 0.016]], 0.006, 'cromado', { y: 0.06, z: 0.102 }));
  // pernas
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = group('quadril'); hip.position.set(s * 0.088, -0.02, 0); pelvis.add(hip);
    hip.add(loft([[0.05, 0.074, 0.088, s * 0.004], [-0.04, 0.088, 0.094], [-0.2, 0.078, 0.084], [-0.36, 0.064, 0.07, 0, 0.004], [-0.43, 0.06, 0.066, 0, 0.006]], pants, { radial: 16, sub: 3 }));
    const knee = group('joelho'); knee.position.y = -0.41; hip.add(knee);
    knee.add(loft([[0.03, 0.06, 0.066, 0, 0.006], [-0.06, 0.058, 0.063], [-0.2, 0.057, 0.061], [-0.36, 0.058, 0.062, 0, -0.004], [-0.43, 0.06, 0.064, 0, -0.004]], pants, { radial: 16, sub: 3 }));
    if (!civil) for (const y of [-0.24, -0.31]) knee.add(loft([[y + 0.012, 0.0595, 0.0635], [y - 0.012, 0.0595, 0.0635]], reflect, { radial: 16, sub: 1, cap: false, shadow: false }));
    const foot = shoe(shoeM, soleM); foot.position.y = -(hipY - 0.02 - 0.41); foot.position.z = -0.03; knee.add(foot);
    legs.push({ hip, knee });
  }
  // tronco (camisa polo)
  const spine = group('coluna'); spine.position.y = 0.1; pelvis.add(spine);
  const torso = loft([
    [-0.13, 0.178, 0.122, 0, 0, 2.2], [-0.05, 0.168, 0.112, 0, 0.002, 2.2], [0.08, 0.164, 0.106, 0, 0.008, 2.25],
    [0.2, 0.175, 0.114, 0, 0.014, 2.35], [0.3, 0.182, 0.112, 0, 0.01, 2.45], [0.38, 0.172, 0.1, 0, 0, 2.5],
    [0.43, 0.13, 0.084, 0, -0.008, 2.3], [0.465, 0.078, 0.064, 0, -0.004], [0.5, 0.06, 0.055, 0, -0.002],
  ], shirt, { radial: 28, sub: 3 });
  torso.userData.noMerge = true; // alvo de interação (falar com o frentista)
  spine.add(torso);
  if (!civil) {
    // crachá no peito direito do usuário (o símbolo fica no esquerdo): cartão em porta-crachá
    // rígido com presilha cromada — identificação genérica, sem nome real
    const badge = group('cracha');
    badge.add(rbox(0.062, 0.04, 0.004, 0.003, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05, clearcoat: 1 })));
    badge.add(decal(0.058, 0.036, badgeTex(), { z: -0.0005 }));
    badge.add(box(0.016, 0.01, 0.006, 'cromado', { y: 0.024 }));
    badge.position.set(-0.075, 0.3, 0.1196); badge.rotation.y = -0.28;
    spine.add(badge);
  }
  // gola polo (colarinho dobrado)
  spine.add(loft([[0.505, 0.064, 0.06, 0, -0.002], [0.475, 0.074, 0.068, 0, -0.002], [0.455, 0.084, 0.076, 0, -0.004]], yellow, { radial: 20, sub: 2, cap: false }));
  // braços
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = group('ombro'); sh.position.set(s * 0.172, 0.395, -0.005); spine.add(sh);
    // manga curta + punho amarelo
    sh.add(loft([[0.03, 0.03, 0.036, -s * 0.022], [0.0, 0.056, 0.056, -s * 0.006], [-0.08, 0.058, 0.056], [-0.17, 0.056, 0.054], [-0.19, 0.055, 0.053]], sleeveM, { radial: 16, sub: 2 }));
    sh.add(loft([[-0.17, 0.0575, 0.0555], [-0.195, 0.0565, 0.0545]], yellow, { radial: 16, sub: 1, shadow: false }));
    // braço (pele)
    sh.add(loft([[-0.15, 0.047, 0.05], [-0.22, 0.043, 0.045], [-0.29, 0.037, 0.041]], skin, { radial: 12, sub: 2 }));
    const el = group('cotovelo'); el.position.y = -0.29; sh.add(el);
    el.add(loft([[0.015, 0.038, 0.041], [-0.06, 0.041, 0.043], [-0.16, 0.033, 0.035], [-0.255, 0.024, 0.029]], skin, { radial: 12, sub: 2 }));
    const hand = handParts(skin, s); hand.position.y = -0.255; el.add(hand);
    mergeChildren(sh);
    sh.rotation.z = s * 0.06;
    arms.push({ sh, el, hand });
  }
  mergeChildren(spine); mergeChildren(pelvis);
  // pescoço e cabeça
  const neck = group('pescoco'); neck.position.y = 0.47; spine.add(neck);
  neck.add(loft([[-0.02, 0.053, 0.056, 0, -0.004], [0.06, 0.047, 0.05, 0, 0.002], [0.12, 0.046, 0.05, 0, 0.004]], skin, { radial: 14, sub: 2 }));
  const head = headParts(skin, hair, IRIS[v % IRIS.length], civil, capM, brimM, v % 3 === 1);
  // proporção do rosto: crânio ≈ 23 cm (queixo → topo) × 15,5 cm de largura
  head.scale.set(1.04, 0.86, 0.96);
  head.position.set(0, 0.15, 0.012); neck.add(head);

  // ------------------------------------------------------------------ estado
  const st = { mode: 'idle', t: Math.random() * 10, path: null, onArrive: null, speed: 1.25, look: null, holding: null, pose: 0, poseGoal: 0 };
  const homePos = root.position.clone();
  const homeRot = { y: 0 };
  const tmp = new THREE.Vector3();
  ctx.onUpdate((dt) => {
    st.t += dt;
    st.pose += (st.poseGoal - st.pose) * Math.min(1, dt * 4);
    let walk = st.manualWalk || 0;
    if (st.mode === 'walk' && st.path) {
      const target = st.path[0];
      tmp.set(target.x - root.position.x, 0, target.z - root.position.z);
      const dist = tmp.length();
      if (dist < 0.05) {
        st.path.shift();
        if (!st.path.length) { st.mode = 'idle'; const cb = st.onArrive; st.onArrive = null; if (st.look != null) root.rotation.y = st.look; cb && cb(); }
      } else {
        const yaw = Math.atan2(tmp.x, tmp.z);
        let dy = yaw - root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        root.rotation.y += dy * Math.min(1, dt * 8);
        const step = Math.min(dist, st.speed * dt);
        root.position.x += (tmp.x / dist) * step; root.position.z += (tmp.z / dist) * step;
        walk = 1;
      }
    }
    // ciclo de caminhada
    const ph = st.t * 7.5;
    const amp = walk ? 0.5 : 0;
    legs.forEach((l, i) => {
      const a = Math.sin(ph + (i ? Math.PI : 0)) * amp;
      l.hip.rotation.x = -a;
      l.knee.rotation.x = walk ? Math.max(0, Math.sin(ph + (i ? Math.PI : 0) + 1.4)) * 0.8 : 0;
    });
    pelvis.position.y = hipY + (walk ? Math.abs(Math.cos(ph)) * 0.03 - 0.015 : Math.sin(st.t * 1.6) * 0.004);
    spine.rotation.y = walk ? Math.sin(ph) * 0.06 : 0;
    spine.rotation.x = walk ? 0.04 : 0;
    // braços: balanço / segurando o bico (braço esquerdo do usuário à frente)
    arms.forEach((a, i) => {
      const swing = walk ? Math.sin(ph + (i ? 0 : Math.PI)) * 0.45 : Math.sin(st.t * 1.6 + i) * 0.02;
      const hold = i === 1 ? st.pose : 0;
      a.sh.rotation.x = swing * (1 - hold) - hold * 0.8;
      a.el.rotation.x = -0.15 - hold * 0.4 - (walk ? 0.2 : 0);
    });
    head.rotation.y = st.mode === 'idle' && !st.holding ? Math.sin(st.t * 0.35 + v) * 0.35 : 0;
  });
  const api = {
    group: root,
    hand: arms[1].hand,
    get busy() { return st.mode === 'walk'; },
    setWalking(on) { st.manualWalk = on ? 1 : 0; },
    walkTo(points, onArrive, lookYaw = null) {
      // points: array de Vector3 em coordenadas do MUNDO (convertidas para o pai)
      const par = root.parent;
      st.path = points.map((p) => (par ? par.worldToLocal(p.clone()) : p.clone()));
      st.onArrive = onArrive; st.look = lookYaw; st.mode = 'walk';
    },
    holdPose(on) { st.poseGoal = on ? 1 : 0; },
    goHome(onArrive) { const par = root.parent; const w = homePos.clone(); if (par) par.localToWorld(w); api.walkTo([w], () => { root.rotation.y = homeRot.y; onArrive && onArrive(); }); },
    setHome() { homePos.copy(root.position); homeRot.y = root.rotation.y; },
  };
  ctx.api[d.id] = api;
  if (civil) return root;
  ctx.collider(root, 0.5, 1.75, 0.4, 0, 0.88, 0, { dynamic: true, walk: false });
  ctx.interact(torso, { label: 'Falar com o frentista', icon: '🧑‍🔧', action: () => ctx.services.fueling?.talk(d.posicao, d.id) });
  // registra posição inicial após o posicionamento pelo registro
  queueMicrotask(() => api.setHome());
  return root;
}

// ---------------------------------------------------------------------------
// Frentista a partir do modelo pronto (Sketchfab, CC BY — ver CREDITOS.md):
// corpo escaneado com esqueleto Mixamo e animações (parado, andando, olhando),
// uniforme repintado como nas fotos 02/03 (camisa e boné vermelhos, calça clara)
// e boné modelado no Blender (blender/frentista_*.py). Mesma API do procedural.
const suave = (k) => THREE.MathUtils.smootherstep(k, 0, 1);
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _v = new THREE.Vector3();
function frentistaPronto(d, ctx, { scene: model, clips }, v) {
  const root = group('frentista');
  const holder = group('corpo'); root.add(holder);
  holder.add(model);
  model.updateMatrixWorld(true);
  // altura ≈ 1,68–1,82 m (variação por posição), pés no chão
  const bb = new THREE.Box3().setFromObject(model);
  const alt = 1.68 + ((v * 37) % 9) / 60;
  const k = alt / (bb.max.y - bb.min.y);
  model.scale.multiplyScalar(k);
  model.position.y -= bb.min.y * k;
  model.position.x -= ((bb.min.x + bb.max.x) / 2) * k; model.position.z -= ((bb.min.z + bb.max.z) / 2) * k;
  let body = null;
  const branco = d.dims.uniforme === 'branco';
  model.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.userData.noMerge = true; }
    if (o.isSkinnedMesh) body = o;
    if (branco && o.isMesh) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const novo = ms.map((m) => {
        if (m.name === 'frentista_pele_uniforme') { const c = m.clone(); c.map = uniformeBranco(); return c; }
        if (m.name === 'bone_vermelho') { const c = m.clone(); c.color.set(0xeeeeea); return c; }
        return m;
      });
      o.material = Array.isArray(o.material) ? novo : novo[0];
    }
  });
  const bone = (n) => { let b = null; model.traverse((o) => { if (!b && o.isBone && o.name.replace(/[^A-Za-z]/g, '').endsWith(n)) b = o; }); return b; };
  const handB = bone('mixamorigLeftHand'), headB = bone('mixamorigHead');
  // mão: ponto de fixação do bico com escala 1 e -Y ao longo dos dedos (como o procedural)
  const hand = group('mao'); handB.add(hand);
  model.updateMatrixWorld(true);
  const ws = handB.getWorldScale(new THREE.Vector3());
  hand.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z); hand.rotation.x = Math.PI; hand.position.y = 0.06 / ws.y;
  const dedo = (n) => { let b = null; model.traverse((o) => { if (!b && o.isBone && o.name.startsWith(n + '_')) b = o; }); return b; };
  const O = (l, n) => bone(`mixamorig${l}${n}`), dedosDe = (l) => Object.fromEntries([['polegar', 'Thumb'], ['indicador', 'Index'], ['medio', 'Middle'], ['anelar', 'Ring'], ['minimo', 'Pinky']].map(([k, n]) => [k, [1, 2, 3].map((i) => dedo(`mixamorig${l}Hand${n}${i}`))]));
  const maos = { D: new Braco({ up: O('Right', 'Arm'), fo: O('Right', 'ForeArm'), mao: O('Right', 'Hand'), dedos: dedosDe('Right'), lado: 'D' }), E: new Braco({ up: O('Left', 'Arm'), fo: O('Left', 'ForeArm'), mao: O('Left', 'Hand'), dedos: dedosDe('Left'), lado: 'E' }) };
  const pernas = ['Left', 'Right'].map((l) => ({ up: O(l, 'UpLeg'), fo: O(l, 'Leg'), pe: O(l, 'Foot'), p: new THREE.Vector3(), q: new THREE.Quaternion() }));
  // animações
  const mixer = new THREE.AnimationMixer(model);
  const act = {};
  for (const c of clips) act[c.name] = mixer.clipAction(c);
  const idle = act.parado, walkA = act.andando, look = act.olhando;
  idle.play(); walkA.play(); walkA.setEffectiveWeight(0);
  if (look) { look.play(); look.setEffectiveWeight(0); }
  mixer.setTime(v * 1.7);
  const st = { mode: 'idle', t: Math.random() * 10, path: null, onArrive: null, speed: 1.25, look: null, pose: 0, poseGoal: 0, w: 0, lw: 0, lookT: 6 + v * 3 };
  const homePos = new THREE.Vector3(); const homeRot = { y: 0 };
  const tmp = new THREE.Vector3();
  ctx.onUpdate((dt) => {
    st.t += dt;
    let walking = st.manualWalk || 0;
    if (st.mode === 'walk' && st.path) {
      const target = st.path[0];
      tmp.set(target.x - root.position.x, 0, target.z - root.position.z);
      const dist = tmp.length();
      if (dist < 0.05) {
        st.path.shift();
        if (!st.path.length) { st.mode = 'idle'; const cb = st.onArrive; st.onArrive = null; if (st.look != null) root.rotation.y = st.look; cb && cb(); }
      } else {
        const yaw = Math.atan2(tmp.x, tmp.z);
        let dy = yaw - root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        root.rotation.y += dy * Math.min(1, dt * 8);
        const step = Math.min(dist, st.speed * dt);
        root.position.x += (tmp.x / dist) * step; root.position.z += (tmp.z / dist) * step;
        walking = 1;
      }
    }
    // mistura parado ↔ andando; de vez em quando olha em volta (parado e sem o bico)
    st.w += ((walking ? 1 : 0) - st.w) * Math.min(1, dt * 6);
    st.lookT -= dt;
    if (st.lookT < 0) st.lookT = 14 + Math.random() * 12;
    const wantLook = look && !walking && !st.bico && !st.esq && st.lookT < look.getClip().duration;
    st.lw += ((wantLook ? 1 : 0) - st.lw) * Math.min(1, dt * 2);
    walkA.setEffectiveWeight(st.w);
    if (look) look.setEffectiveWeight((1 - st.w) * st.lw);
    idle.setEffectiveWeight((1 - st.w) * (1 - st.lw));
    walkA.timeScale = 1;
    mixer.update(dt);
  });
  // mãos: a direita segura o bico onde ele estiver; a esquerda abre e fecha a tampinha. O corpo
  // se inclina e dobra os joelhos o quanto faltar para alcançar (carros baixos).
  const coluna = ['mixamorigSpine_', 'mixamorigSpine1_', 'mixamorigSpine2_'].map((n) => dedo(n.slice(0, -1))).filter(Boolean);
  const pg = { D: { pos: new THREE.Vector3(), q: new THREE.Quaternion() }, E: { pos: new THREE.Vector3(), q: new THREE.Quaternion() } }, eixoX = new THREE.Vector3(), frente = new THREE.Vector3(), polo = new THREE.Vector3(), qg = new THREE.Quaternion();
  st.wD = 0; st.wE = 0; st.dobra = 0; st.agacha = 0; st.bico = null; st.esq = null;
  (ctx.onDepois || ctx.onUpdate).call(ctx, (dt) => {
    if (st.bico) st.ultimo = st.bico;
    st.wD += Math.max(-dt * 3, Math.min(dt * 2.6, (st.bico ? 1 : 0) - st.wD)); st.wE += Math.max(-dt * 3.2, Math.min(dt * 3.2, (st.esq ? 1 : 0) - st.wE));
    if (st.wD <= 0 && st.wE <= 0 && st.dobra < 0.002 && st.agacha < 0.002) { st.dobra = st.agacha = 0; if (holder.position.y) holder.position.y = 0; return; }
    root.updateWorldMatrix(true, false); eixoX.set(1, 0, 0).transformDirection(root.matrixWorld); frente.set(0, 0, 1).transformDirection(root.matrixWorld);
    holder.position.y = 0; root.updateMatrixWorld(true);
    if (st.dobra > 0.002 || st.agacha > 0.002) {
      const u = st.dobra, j = st.agacha; for (const l of pernas) { l.pe.getWorldPosition(l.p); l.pe.getWorldQuaternion(l.q); }
      holder.position.y = -j; holder.position.z = -0.35 * j - 0.08 * u; root.updateMatrixWorld(true);
      for (const l of pernas) { doisOssos(l.up, l.fo, l.pe, l.p, frente); orientar(l.pe, l.q); }
      for (const b of coluna) { b.parent.getWorldQuaternion(_qp); b.getWorldQuaternion(_q).premultiply(qg.setFromAxisAngle(eixoX, 0.62 * u / coluna.length)); b.quaternion.copy(_qp.invert().multiply(_q)); b.updateWorldMatrix(false, false); }
      root.updateMatrixWorld(true);
    } else holder.position.z = 0;
    let falta = -1, alt = 9; const pisoY = root.getWorldPosition(_v).y;
    if (st.wD > 0 && st.ultimo) { pegaDoBico(maos.D, st.ultimo, pg.D); if (st.bico) alt = pg.D.pos.y - pisoY; polo.set(0, -1, 0).addScaledVector(eixoX, -0.75).addScaledVector(frente, -0.35); falta = Math.max(falta, maos.D.alcancar(pg.D, polo, suave(st.wD))); }
    if (st.wE > 0) { const a = st.esq?.() || st.ultEsq; if (a) { st.ultEsq = a; const y = _v.set(0, 1, 0).addScaledVector(a.normal, 0.5).normalize().clone(), z = a.normal.clone().multiplyScalar(-1).add(new THREE.Vector3(0, 0.45, 0)).normalize(); maos.E.punho(a.ponto.clone().addScaledVector(z, -0.075), new THREE.Vector3().crossVectors(z, a.normal).normalize().multiplyScalar(1), z, pg.E); if (st.esq) alt = Math.min(alt, pg.E.pos.y - pisoY); void y; polo.set(0, -1, 0).addScaledVector(eixoX, 0.75).addScaledVector(frente, -0.35); falta = Math.max(falta, maos.E.alcancar(pg.E, polo, suave(st.wE), 0.45)); } }
    // agacha conforme a altura do alvo (tanque baixo); inclina o tronco pelo que faltar de alcance
    const baixo = (st.bico || st.esq) && st.w < 0.4 ? THREE.MathUtils.clamp((0.98 - alt) * 0.75, 0, 0.32) : 0; st.agacha += Math.max(-dt * 0.45, Math.min(dt * 0.5, baixo - st.agacha));
    const quer = (st.bico || st.esq) && st.w < 0.4 ? THREE.MathUtils.clamp(st.dobra + falta * 2.2, 0, 1) : 0; st.dobra += Math.max(-dt * 1.4, Math.min(dt * 1.8, quer - st.dobra));
  });
  const api = {
    group: root,
    hand,
    get busy() { return st.mode === 'walk'; },
    setWalking(on) { st.manualWalk = on ? 1 : 0; },
    walkTo(points, onArrive, lookYaw = null) {
      const par = root.parent;
      st.path = points.map((p) => (par ? par.worldToLocal(p.clone()) : p.clone()));
      st.onArrive = onArrive; st.look = lookYaw; st.mode = 'walk';
    },
    holdPose() {},
    segurar(bico) { st.bico = bico; }, get segurou() { return st.wD > 0.97; },
    maoEsquerda(fn) { st.esq = fn; }, get alcancou() { return st.wE > 0.9; },
    goHome(onArrive) { const par = root.parent; const w = homePos.clone(); if (par) par.localToWorld(w); api.walkTo([w], () => { root.rotation.y = homeRot.y; onArrive && onArrive(); }); },
    setHome() { homePos.copy(root.position); homeRot.y = root.rotation.y; },
  };
  ctx.api[d.id] = api;
  ctx.collider(root, 0.5, 1.75, 0.4, 0, 0.88, 0, { dynamic: true, walk: false });
  capsula(body, root, { altura: alt });
  ctx.interact(body, { label: 'Falar com o frentista', icon: '🧑‍🔧', action: () => ctx.services.fueling?.talk(d.posicao, d.id) });
  void headB;
  queueMicrotask(() => api.setHome());
  return root;
}
