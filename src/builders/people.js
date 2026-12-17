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
import { group, sphere, loft, loftGeo, tube, extrude, mergeChildren } from './helpers.js';
import { signTexture, BOLD_FONT, drawPecten, rand } from '../core/Textures.js';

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

// --------------------------------------------------------- partes do corpo --
function headParts(skin, hair, irisColor, civil, capM, brimM) {
  const head = group('cabeca');
  // crânio + rosto (y = 0 logo abaixo dos olhos; chin -0,115; topo 0,155)
  const skull = loft([
    [-0.128, 0.022, 0.02, 0, 0.04], [-0.118, 0.045, 0.04, 0, 0.034], [-0.095, 0.06, 0.07, 0, 0.016],
    [-0.06, 0.068, 0.088, 0, 0.006], [-0.02, 0.073, 0.095, 0, 0], [0.025, 0.076, 0.098, 0, -0.003],
    [0.07, 0.075, 0.097, 0, -0.008], [0.11, 0.065, 0.086, 0, -0.012], [0.14, 0.042, 0.058, 0, -0.015], [0.156, 0.006, 0.008, 0, -0.015],
  ], skin, { radial: 24, sub: 3 });
  head.add(skull);
  // nariz
  head.add(loft([[0.03, 0.007, 0.005, 0, 0.094], [0.005, 0.01, 0.012, 0, 0.1], [-0.022, 0.016, 0.014, 0, 0.103], [-0.032, 0.012, 0.008, 0, 0.098]], skin, { radial: 10, sub: 2 }));
  // olhos: esclera, íris, pupila; pálpebra superior
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf2efe8, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });   // olho úmido
  const irisM = new THREE.MeshPhysicalMaterial({ color: irisColor, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
  const pupilM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1 });
  for (const s of [-1, 1]) {
    head.add(sphere(0.0125, white, { x: s * 0.032, y: 0.024, z: 0.083, sx: 1.15, sy: 0.75, sz: 0.7, seg: 12, shadow: false }));
    const ir = new THREE.Mesh(new THREE.CircleGeometry(0.0062, 14), irisM); ir.position.set(s * 0.032, 0.024, 0.0918); head.add(ir);
    const pu = new THREE.Mesh(new THREE.CircleGeometry(0.0028, 10), pupilM); pu.position.set(s * 0.032, 0.024, 0.0921); head.add(pu);
    head.add(sphere(0.014, skin, { x: s * 0.032, y: 0.031, z: 0.08, sx: 1.15, sy: 0.45, sz: 0.75, seg: 10, shadow: false })); // pálpebra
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
  // palma (largura no eixo Z, espessura no eixo X — palma voltada para o corpo)
  hand.add(loft([[0.01, 0.017, 0.024], [-0.02, 0.019, 0.036], [-0.06, 0.017, 0.041], [-0.085, 0.014, 0.039]], skin, { radial: 12, sub: 2 }));
  // dedos (indicador → mínimo) levemente flexionados em direção à palma
  const fingers = [[0.028, 0.08], [0.01, 0.088], [-0.009, 0.083], [-0.026, 0.068]];
  fingers.forEach(([z, L]) => {
    const f = group('dedo'); f.position.set(0, -0.083, z); f.rotation.z = -s * 0.28;
    f.add(loft([[0, 0.0095, 0.0095], [-L * 0.45, 0.0088, 0.009], [-L * 0.8, 0.0078, 0.008], [-L, 0.004, 0.004]], skin, { radial: 8, sub: 2, shadow: false }));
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
  // pele: base acetinada + sheen (penugem/oleosidade) tingido pela própria cor
  const skinC = new THREE.Color(SKINS[v % SKINS.length]);
  const skin = new THREE.MeshPhysicalMaterial({ color: skinC, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.45, sheenColor: skinC.clone().lerp(new THREE.Color(0xffd9c4), 0.5), clearcoat: 0.06, clearcoatRoughness: 0.5 });
  const hair = new THREE.MeshStandardMaterial({ color: HAIR[v % HAIR.length], roughness: 0.85 });
  const knit = fabricNormal();
  const cloth = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.85, sheen: 0.7, sheenRoughness: 0.75, sheenColor: 0xffffff, normalMap: knit, normalScale: new THREE.Vector2(0.35, 0.35), ...o });
  const shirt = cloth({ map: shirtTex(civil) });
  const sleeveM = cloth({ color: civil ? 0x2d4f7c : 0xc8161d });
  const yellow = cloth({ color: civil ? 0x2d4f7c : 0xf8c80a, roughness: 0.78 });
  const ptx = pantsTex(civil); ptx.wrapS = ptx.wrapT = THREE.RepeatWrapping; ptx.repeat.set(3, 3);
  const pants = cloth({ map: ptx, roughness: 0.9, sheen: 0.45 });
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
    hip.add(loft([[0.05, 0.086, 0.094, s * 0.006], [-0.04, 0.088, 0.094], [-0.2, 0.078, 0.084], [-0.36, 0.064, 0.07, 0, 0.004], [-0.43, 0.06, 0.066, 0, 0.006]], pants, { radial: 16, sub: 3 }));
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
  const head = headParts(skin, hair, IRIS[v % IRIS.length], civil, capM, brimM);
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
