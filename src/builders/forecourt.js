// =============================================================================
// forecourt.js — cobertura, testeira, claraboia, ilhas, colunas, bombas,
// placas, totem e painel de preços.
// =============================================================================
import * as THREE from 'three';
import { box, boxB, rbox, cyl, plane, decal, group, tube, extrude, sphere, mat } from './helpers.js';
import { M, Msized, emissiveFor } from '../core/Materials.js';
import { dynamicTexture, signTexture, drawPecten, fitText, slatCeiling, withRepeat, SIGN_FONT, BOLD_FONT } from '../core/Textures.js';
import * as G from './graphics.js';
import { FUELS } from '../config/fuels.config.js';

// =============================================================== COBERTURA ==
// Contorno em planta (x,z), sentido NO → NE → SE → SO. Fotos da rua (rua01–03):
// quina NO viva (com o caixote do Pecten), quina SO em curva de raio grande; borda
// sul levemente convexa (fotos 02/05/06). Raio da quina SE sem foto: estimado igual.
export function canopyOutline(c, n = 40) {
  const pts = [];
  const rSE = c.raioSE || 0, rSO = c.raioSO || 0;
  const arc = (cx, cz, r, a0, a1, k) => { for (let i = 1; i < k; i++) { const a = a0 + (a1 - a0) * (i / k); pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  pts.push([c.x0, c.z0], [c.x1, c.z0]);
  pts.push([c.x1, c.z1 - rSE]);
  if (rSE > 0) arc(c.x1 - rSE, c.z1 - rSE, rSE, 0, Math.PI / 2, Math.max(6, Math.round(n / 2)));
  const xa = c.x1 - rSE, xb = c.x0 + rSO;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 2 * t - 1;
    pts.push([xa + (xb - xa) * t, c.z1 + c.curvaSul * (1 - u * u) * (1 - u * u)]);
  }
  if (rSO > 0) arc(c.x0 + rSO, c.z1 - rSO, rSO, Math.PI / 2, Math.PI, Math.max(6, Math.round(n / 2)));
  pts.push([c.x0, c.z1 - rSO]);
  return pts;
}
export function insideOutline(pts, x, z) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function cobertura(d, ctx) {
  const c = d.dims;
  const g = group('cobertura');
  const pts = canopyOutline(c);
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const thick = c.testeira - 0.05;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, c.alturaLivre, 0);
  const slat = slatCeiling();
  const ceilM = new THREE.MeshStandardMaterial({ ...withRepeat(slat, 1, 1), color: 0xffffff, roughness: 1, envMapIntensity: 0.5 });
  ceilM.map.rotation = Math.PI / 2; ceilM.roughnessMap.rotation = Math.PI / 2; ceilM.normalMap.rotation = Math.PI / 2;
  const body = new THREE.Mesh(geo, [ceilM, M('acm_branco')]);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  // painéis de forro levemente diferentes (faixas visíveis nas fotos 02/06)
  const bandM = new THREE.MeshStandardMaterial({ color: 0xdcdcec, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1 });
  for (const z of [-4.4, 5.2]) g.add(plane(c.x1 - c.x0 - 1, 1.2, bandM, { x: (c.x0 + c.x1) / 2, y: c.alturaLivre - 0.002, z, rx: Math.PI / 2 }));
  // Luminárias embutidas quadradas (grade) — instanciadas
  const lightM = emissiveFor('cobertura', 0xffffff, 0.25);
  const frameM = new THREE.MeshStandardMaterial({ color: 0xbfc2c5, metalness: 0.4, roughness: 0.4 });
  const positions = [];
  for (let x = c.x0 + 2; x < c.x1 - 1; x += 3.2) for (let z = c.z0 + 1.6; z < c.z1 + 0.5; z += 3.1) {
    if (Math.abs(z) < 0.9) continue; // sobre as ilhas
    if (!insideOutline(pts, x - 0.6, z) || !insideOutline(pts, x + 0.6, z) || !insideOutline(pts, x, z + 0.6)) continue; // quinas curvas
    positions.push([x, z]);
  }
  const lg = new THREE.PlaneGeometry(0.55, 0.55), fg = new THREE.PlaneGeometry(0.66, 0.66);
  const li = new THREE.InstancedMesh(lg, lightM, positions.length), fi = new THREE.InstancedMesh(fg, frameM, positions.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  positions.forEach(([x, z], i) => {
    m4.compose(new THREE.Vector3(x, c.alturaLivre - 0.012, z), q, new THREE.Vector3(1, 1, 1)); li.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, c.alturaLivre - 0.008, z), q, new THREE.Vector3(1, 1, 1)); fi.setMatrixAt(i, m4);
  });
  g.add(fi, li);
  // grelhas de ventilação/câmeras (detalhes do forro)
  for (const [x, z] of [[-9, -6], [1, -6], [-15, 6], [5, 6.5]]) g.add(box(0.9, 0.03, 0.3, 'metal_cinza', { x, y: c.alturaLivre - 0.015, z, shadow: false }));
  // Luzes de área (noite) sob a cobertura
  for (const x of [-13, -5, 3]) for (const z of [-3.5, 3.5]) {
    const rl = new THREE.RectAreaLight(0xfff4e6, 0, 6, 3);
    rl.position.set(x, c.alturaLivre - 0.05, z);
    rl.lookAt(x, 0, z);
    g.add(rl);
    ctx.addRoomLight('cobertura', rl).userData = { nightOnly: true, intensity: 5 };
  }
  return g;
}

// ============================================================== TESTEIRA ====
export function testeira(d) {
  const c = d.dims;
  const g = group('testeira');
  // Faixa contínua nas quatro faces (fotos rua01–03 mostram a face oeste e o trecho
  // norte junto à quina NO). Face externa: branco/amarelo/vermelho/branco (proporções
  // medidas na foto rua02); face interna: ACM branco (é o que se vê de baixo).
  const raw = canopyOutline(c, 60);
  const N = raw.length;
  const y0 = c.alturaLivre - 0.005, y1 = c.alturaLivre + c.testeira + 0.08, off = 0.035;
  // normal externa por vértice (média das normais dos segmentos vizinhos)
  const segN = raw.map(([x, z], i) => {
    const [x2, z2] = raw[(i + 1) % N]; const dx = x2 - x, dz = z2 - z, l = Math.hypot(dx, dz) || 1;
    let nx = dz / l, nz = -dx / l;
    if (insideOutline(raw, (x + x2) / 2 + nx * 0.05, (z + z2) / 2 + nz * 0.05)) { nx = -nx; nz = -nz; } // aponta para fora
    return [nx, nz];
  });
  const P = raw.map(([x, z], i) => { const a = segN[(i - 1 + N) % N], b = segN[i]; let nx = a[0] + b[0], nz = a[1] + b[1]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; return [x + nx * off, z + nz * off, nx, nz]; });
  P.push(P[0]);
  const pos = [], uv = [], idx = [];
  let u = 0;
  for (let i = 0; i < P.length; i++) {
    if (i > 0) u += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    pos.push(P[i][0], y0, P[i][1], P[i][0], y1, P[i][1]);
    uv.push(u, 0, u, 1);
    if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  // garante normais para fora (face frontal = externa)
  const nrm = geo.attributes.normal;
  if (nrm.getX(0) * P[0][2] + nrm.getZ(0) * P[0][3] < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    geo.setIndex(idx); geo.computeVertexNormals();
  }
  const tex = G.canopyFasciaTex(); tex.wrapS = THREE.RepeatWrapping;
  const fasciaM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.05, side: THREE.FrontSide, envMapIntensity: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
  fasciaM.userData.nightGlow = 0.35;
  fasciaM.name = 'acm_testeira';
  const band = new THREE.Mesh(geo, fasciaM);
  band.castShadow = true; band.receiveShadow = true;
  band.userData.nightMaterial = fasciaM;
  g.add(band);
  const innerM = new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.5, side: THREE.BackSide });
  g.add(new THREE.Mesh(geo, innerM));
  // rufo superior
  const capShape = new THREE.Shape(P.slice(0, -1).map(([x, z]) => new THREE.Vector2(x, -z)));
  const cap = new THREE.Mesh(new THREE.ShapeGeometry(capShape, 24).rotateX(-Math.PI / 2).translate(0, y1, 0), M('metal_branco'));
  cap.receiveShadow = true; g.add(cap);
  // Caixote do Pecten: apoiado sobre a faixa, na quina NO, voltado para a diagonal
  // (fotos rua01/rua03). Altura ≈ 1,5 × altura da faixa; base no nível do filete
  // vermelho e topo acima da faixa — proporções lidas nas fotos, não medidas.
  const FH = y1 - y0, s = 1.5 * FH, dep = 0.42;
  const pt = G.pectenTex('#ffffff', 512);
  const lbM = new THREE.MeshStandardMaterial({ map: pt, emissive: 0xffffff, emissiveMap: pt, emissiveIntensity: 0.15, roughness: 0.3 });
  lbM.userData.nightGlow = 1.3;
  const lb = group('pecten_box');
  // caixa em ACM com cantos levemente arredondados e moldura/rebaixo da face
  lb.add(rbox(s, s, dep, 0.05, 'acm_branco', {}));
  lb.add(rbox(s * 0.94, s * 0.94, 0.03, 0.02, 'metal_branco', { z: dep / 2 + 0.01 }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.86, s * 0.86), lbM);
  face.position.z = dep / 2 + 0.027; lb.add(face);
  const [nx0, nz0] = [P[0][2], P[0][3]];
  lb.position.set(P[0][0] + nx0 * (dep / 2 + 0.02), y0 + 0.04 * FH + s / 2, P[0][1] + nz0 * (dep / 2 + 0.02));
  lb.rotation.y = Math.atan2(nx0, nz0);
  lb.userData.nightMaterial = lbM;
  g.add(lb);
  g.userData.nightMaterials = [fasciaM, lbM];
  // friso LED inferior (só acende à noite)
  const ledM = emissiveFor('testeira_led', 0xffffff, 0.0);
  const ledGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, y0 + 0.02, z)), true), 240, 0.015, 4, true);
  g.add(new THREE.Mesh(ledGeo, ledM));
  return g;
}

// ============================================================= CLARABOIA ====
export function claraboia(d) {
  const { x0, x1, z0, z1, yBase, yTopo, vaos } = d.dims;
  const g = group('claraboia');
  // perfil (z,y): nasce na platibanda (z0,yBase) e sobe em arco até a cobertura (z1, ~yTopo-0.6)
  const curve = new THREE.QuadraticBezierCurve(new THREE.Vector2(z0, yBase), new THREE.Vector2(z0 + (z1 - z0) * 0.25, yTopo + 0.45), new THREE.Vector2(z1, yTopo - 0.55));
  const prof = curve.getPoints(16);
  const len = x1 - x0;
  // superfície de policarbonato
  const pos = [], idx = [], uv = [];
  const nx = Math.ceil(len / 0.5);
  for (let i = 0; i <= nx; i++) for (let j = 0; j < prof.length; j++) {
    pos.push(x0 + (len * i) / nx, prof[j].y, prof[j].x);
    uv.push(i / nx * len, j / (prof.length - 1));
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < prof.length - 1; j++) {
    const a = i * prof.length + j, b = (i + 1) * prof.length + j;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const sheet = new THREE.Mesh(geo, M('policarbonato'));
  sheet.renderOrder = 2;
  g.add(sheet);
  // arcos (nervuras brancas) + terças longitudinais
  const ribM = M('metal_branco');
  for (let x = x0; x <= x1 + 0.01; x += vaos) {
    const pts3 = prof.map((p) => new THREE.Vector3(x, p.y - 0.03, p.x));
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts3), 24, 0.035, 6), ribM);
    rib.castShadow = true;
    g.add(rib);
  }
  for (const j of [0, 5, 10, 16]) {
    const p = prof[j];
    g.add(box(len, 0.06, 0.06, ribM, { x: (x0 + x1) / 2, y: p.y - 0.04, z: p.x, shadow: false }));
  }
  // calha junto à platibanda
  g.add(box(len, 0.15, 0.25, 'metal_branco', { x: (x0 + x1) / 2, y: yBase + 0.05, z: z0 + 0.1 }));
  return g;
}

// ================================================================== ILHA ====
export function ilha(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('ilha');
  const r = dd / 2;
  const s = [];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; s.push([w / 2 - r + Math.cos(a) * r, Math.sin(a) * r]); }
  for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + (i / 12) * Math.PI; s.push([-w / 2 + r + Math.cos(a) * r, Math.sin(a) * r]); }
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(s.map(([a, b]) => new THREE.Vector2(a, b))), { depth: h, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0xcac7bf, roughness: 0.8 })]);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  // faixa de proteção amarela/preta nas pontas
  const zeb = G.zebraTex();
  const zm = new THREE.MeshStandardMaterial({ map: zeb, roughness: 0.6 });
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.025, r + 0.025, h * 0.9, 20, 1, true, sx > 0 ? 0 : Math.PI, Math.PI), zm);
    p.position.set(sx * (w / 2 - r), h / 2, 0);
    g.add(p);
  }
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  return g;
}

// ================================================================ COLUNA ====
function numberPlateTex(n) {
  return signTexture('num_' + n, 128, 128, (c, w, h) => {
    c.fillStyle = G.SHELL_YELLOW; c.fillRect(0, 0, w, h);
    c.fillStyle = '#9a1b1e'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `600 92px ${SIGN_FONT}`; c.fillText(String(n), w / 2, h / 2 + 4);
  });
}
export function coluna(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('coluna');
  const col = boxB(w, h, dd, d.material, {});
  g.add(ctx.collide(col));
  g.add(boxB(w + 0.02, 0.25, dd + 0.02, 'inox', {}));            // rodapé inox
  const [nN, nS] = d.numeros || [1, 2];
  // placas numéricas: norte/sul e laterais (foto 05)
  const yP = h - 0.75;
  for (const [n, rz, x, z] of [[nN, Math.PI, 0, -dd / 2 - 0.06], [nS, 0, 0, dd / 2 + 0.06]]) {
    const plate = rbox(0.42, 0.42, 0.1, 0.02, 'acm_amarelo', { x, y: yP, z });
    g.add(plate);
    g.add(decal(0.38, 0.38, numberPlateTex(n), { x, y: yP, z: z + (z > 0 ? 0.051 : -0.051), ry: rz }));
  }
  for (const sx of [-1, 1]) {
    const pl = rbox(0.1, 0.42, 0.84, 0.02, 'acm_amarelo', { x: sx * (w / 2 + 0.05), y: yP });
    g.add(pl);
    g.add(decal(0.38, 0.38, numberPlateTex(nN), { x: sx * (w / 2 + 0.101), y: yP, z: -0.2, ry: sx * Math.PI / 2 }));
    g.add(decal(0.38, 0.38, numberPlateTex(nS), { x: sx * (w / 2 + 0.101), y: yP, z: 0.2, ry: sx * Math.PI / 2 }));
  }
  return g;
}

// ================================================================= BOMBA ====
function pumpLowerTex() {
  return signTexture('bomba_inferior', 512, 256, (c, w, h) => {
    c.fillStyle = G.SHELL_YELLOW; c.fillRect(0, 0, w, h);
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,140,0,0.0)'); gr.addColorStop(1, 'rgba(255,140,0,0.35)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = G.SHELL_RED; c.fillRect(0, h * 0.86, w, h * 0.14);
    drawPecten(c, w * 0.14, h * 0.45, h * 0.5);
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = `600 34px ${SIGN_FONT}`; c.textAlign = 'left'; c.fillText('Shell', w * 0.26, h * 0.55);
  });
}
function pumpStickersTex() {
  return signTexture('bomba_adesivos', 512, 192, (c, w, h) => {
    c.fillStyle = '#f2f2ee'; c.fillRect(0, 0, w, h);
    const cols = FUELS.map((f) => f.cor);
    FUELS.forEach((f, i) => {
      const x = (i + 0.5) * (w / FUELS.length);
      c.fillStyle = cols[i]; c.fillRect(x - 52, 18, 104, 56);
      c.fillStyle = i === 1 ? '#5b1a00' : '#fff'; c.textAlign = 'center'; c.font = `800 17px ${BOLD_FONT}`;
      fitText(c, f.curto, x, 52, 96, 17, BOLD_FONT, '800');
      c.fillStyle = '#333'; c.font = `600 13px ${BOLD_FONT}`; c.fillText('R$/L', x, 100);
      c.font = `800 22px ${BOLD_FONT}`; c.fillText(f.preco.toFixed(2).replace('.', ','), x, 126);
    });
    c.fillStyle = '#c00'; c.font = `700 14px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('PROIBIDO FUMAR • DESLIGUE O MOTOR • NÃO USE CELULAR', w / 2, 170);
  });
}

// desenho do display (LCD) da bomba
export function drawPumpDisplay(c, w, h, { total = 0, litros = 0, preco = 0, combustivel = '', estado = 'livre', pos = 1 }) {
  c.fillStyle = '#1b1d1f'; c.fillRect(0, 0, w, h);
  const lcd = (x, y, ww, hh, label, value, big) => {
    c.fillStyle = '#c9d6a3'; c.fillRect(x, y, ww, hh);
    c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(x, y + hh * 0.55, ww, hh * 0.45);
    c.fillStyle = '#2b3320'; c.textAlign = 'left'; c.textBaseline = 'top';
    c.font = `700 ${hh * 0.2}px ${BOLD_FONT}`; c.fillText(label, x + 8, y + 5);
    c.textAlign = 'right'; c.textBaseline = 'bottom';
    c.font = `${big ? 700 : 600} ${hh * 0.62}px "DSEG7 Classic", "JetBrains Mono", "Liberation Mono", monospace`;
    c.fillText(value, x + ww - 10, y + hh - 4);
  };
  const fmt = (v, dec) => v.toFixed(dec).replace('.', ',');
  lcd(12, 12, w - 24, h * 0.36, 'TOTAL A PAGAR  R$', fmt(total, 2), true);
  lcd(12, h * 0.36 + 22, (w - 36) / 2, h * 0.26, 'LITROS', fmt(litros, 3), false);
  lcd(w / 2 + 6, h * 0.36 + 22, (w - 36) / 2, h * 0.26, 'PREÇO/L R$', fmt(preco, 3), false);
  c.fillStyle = estado === 'abastecendo' ? '#38d36b' : estado === 'finalizado' ? '#ffd23d' : '#8a8f94';
  c.beginPath(); c.arc(26, h - 26, 9, 0, 7); c.fill();
  c.fillStyle = '#e8e8e8'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `700 ${h * 0.075}px ${BOLD_FONT}`;
  c.fillText(`POS. ${pos}  ${combustivel}`.slice(0, 34), 44, h - 26);
}

function nozzleModel(color) {
  const g = group('bico');
  const body = rbox(0.06, 0.16, 0.05, 0.015, new THREE.MeshStandardMaterial({ color: 0x7c8086, metalness: 0.85, roughness: 0.35 }), { y: 0 });
  g.add(body);
  const grip = rbox(0.05, 0.14, 0.045, 0.02, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }), { y: -0.04, z: -0.005 });
  grip.rotation.x = 0.15; g.add(grip);
  const spout = cyl(0.011, 0.011, 0.2, M('inox'), { y: 0.06, z: 0.09, seg: 10 });
  spout.rotation.x = Math.PI / 2 - 0.35; g.add(spout);
  const guard = tube([[0, -0.07, 0.03], [0, -0.1, 0.07], [0, -0.04, 0.1]], 0.006, 'metal_preto', { seg: 8, radial: 5 });
  g.add(guard);
  // ponto de engate da mangueira (local)
  g.userData.hoseLocal = new THREE.Vector3(0, -0.1, -0.02);
  g.userData.tipLocal = new THREE.Vector3(0, 0.12, 0.19);
  return g;
}

export function bomba(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('bomba');
  const white = M('metal_branco');
  // base e gabinete hidráulico
  g.add(boxB(w, 0.08, dd, 'inox', {}));
  const cab = boxB(w * 0.92, 0.88, dd * 0.88, white, { y: 0.08 });
  g.add(ctx.collide(cab));
  const lowTex = pumpLowerTex();
  for (const s of [-1, 1]) {
    g.add(decal(w * 0.86, 0.5, lowTex, { y: 0.4, z: s * (dd * 0.44 + 0.002), ry: s > 0 ? 0 : Math.PI }));
    // grelhas de ventilação
    for (let i = 0; i < 6; i++) g.add(box(w * 0.5, 0.012, 0.01, 'metal_cinza', { y: 0.74 + i * 0.025, z: s * (dd * 0.44 + 0.004), shadow: false }));
  }
  // montantes laterais (pórtico) e topo
  for (const sx of [-1, 1]) g.add(boxB(0.12, h - 0.08, dd, white, { x: sx * (w / 2 - 0.06), y: 0.08 }));
  g.add(boxB(w, 0.16, dd, white, { y: h - 0.16 }));
  g.add(boxB(w * 0.96, 0.04, dd * 1.04, 'metal_cinza', { y: h - 0.04 }));
  // cabeça eletrônica (displays nas duas faces)
  const head = boxB(w * 0.74, 0.55, dd * 0.7, white, { y: 1.15 });
  g.add(head);
  const api = { id: d.id, faces: {}, group: g, codigoBox: d.codigoBox };
  const [posN, posS] = d.posicoes || [1, 2];
  const stTex = pumpStickersTex();
  for (const s of [-1, 1]) {
    const posNum = s < 0 ? posN : posS;
    const zf = s * (dd * 0.35 + 0.002), ry = s > 0 ? 0 : Math.PI;
    const dt = dynamicTexture(512, 300);
    drawPumpDisplay(dt.ctx, 512, 300, { pos: posNum });
    dt.texture.needsUpdate = true;
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.3), new THREE.MeshStandardMaterial({ map: dt.texture, emissive: 0xffffff, emissiveMap: dt.texture, emissiveIntensity: 0.55, roughness: 0.25 }));
    disp.position.set(-0.1, 1.48, zf + s * 0.001); disp.rotation.y = ry;
    g.add(disp);
    // moldura do display
    const fr = box(0.58, 0.36, 0.02, 'plastico_preto', { x: -0.1, y: 1.48, z: zf - s * 0.005, shadow: false });
    g.add(fr);
    // teclado + leitor de cartão
    const kp = box(0.16, 0.2, 0.03, 'plastico_preto', { x: 0.3, y: 1.45, z: zf + s * 0.012, shadow: false });
    g.add(kp);
    const keysTex = signTexture('teclado', 64, 80, (c, W, H) => { c.fillStyle = '#222'; c.fillRect(0, 0, W, H); c.fillStyle = '#bbb'; for (let i = 0; i < 12; i++) c.fillRect(6 + (i % 3) * 19, 8 + Math.floor(i / 3) * 18, 14, 12); });
    g.add(decal(0.13, 0.16, keysTex, { x: 0.3, y: 1.44, z: zf + s * 0.028, ry }));
    // adesivos de produtos/preços
    g.add(decal(w * 0.7, 0.26, stTex, { y: 1.26, z: zf + s * 0.002, ry }));
    // coldres e bicos (4 por face)
    const nozzles = {};
    FUELS.forEach((f, i) => {
      const x = -0.42 + i * 0.28;
      const holster = box(0.09, 0.07, 0.08, 'plastico_preto', { x, y: 1.02, z: s * (dd * 0.44 + 0.04), shadow: false });
      g.add(holster);
      const nz = nozzleModel(f.bico);
      nz.position.set(x, 1.1, s * (dd * 0.44 + 0.07));
      nz.rotation.y = s > 0 ? 0 : Math.PI;
      g.add(nz);
      const outlet = new THREE.Vector3(x * 0.9, h - 0.18, s * 0.18);
      const hose = new THREE.Mesh(new THREE.BufferGeometry(), M('mangueira_preta')); hose.userData.noMerge = true;
      hose.castShadow = true;
      g.add(hose);
      const n = { fuel: f, nozzle: nz, home: { pos: nz.position.clone(), rot: nz.rotation.clone() }, outlet, hose, side: s };
      n.updateHose = () => updateHose(g, n);
      n.updateHose();
      nozzles[f.id] = n;
      ctx.interact(nz, { label: `Bico ${f.curto} — posição ${posNum}`, icon: '⛽', action: () => ctx.services.fueling?.open(d.id, posNum, f.id) });
    });
    // BOX (aplicativo) — placa roxa com código (foto 03)
    const boxTex = signTexture('box_' + d.codigoBox, 128, 192, (c, W, H) => {
      c.fillStyle = '#5b2d82'; c.fillRect(0, 0, W, H);
      c.fillStyle = G.SHELL_YELLOW; c.fillRect(W * 0.3, 10, W * 0.4, 34);
      c.fillStyle = '#5b2d82'; c.font = `800 16px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('BOX', W / 2, 34);
      c.fillStyle = '#fff'; c.font = `600 11px ${BOLD_FONT}`; c.fillText('Antes de abastecer,', W / 2, 78); c.fillText('digite este código:', W / 2, 94);
      c.fillStyle = G.SHELL_YELLOW; c.font = `800 26px ${BOLD_FONT}`; c.fillText(d.codigoBox || '833 601', W / 2, 140);
    });
    g.add(box(0.2, 0.3, 0.02, 'plastico_preto', { x: w / 2 + 0.05, y: 1.75, z: s * 0.2, shadow: false }));
    g.add(decal(0.19, 0.28, boxTex, { x: w / 2 + 0.05, y: 1.75, z: s * 0.212, ry }));
    api.faces[posNum] = { side: s, display: dt, nozzles };
    ctx.interact(disp, { label: `Bomba ${d.id.slice(-1)} — posição ${posNum}: abastecer`, icon: '⛽', action: () => ctx.services.fueling?.open(d.id, posNum) });
    ctx.interact(head, { label: `Bomba — posição ${posNum}`, icon: '⛽', action: () => ctx.services.fueling?.open(d.id, posNum) });
  }
  // etiqueta "INMETRO"/lacre (detalhe) nas laterais
  for (const sx of [-1, 1]) g.add(box(0.005, 0.06, 0.1, 'acm_vermelho', { x: sx * (w / 2 + 0.001), y: 0.7, shadow: false }));
  api.setDisplay = (posNum, data) => {
    const f = api.faces[posNum]; if (!f) return;
    drawPumpDisplay(f.display.ctx, 512, 300, { pos: posNum, ...data });
    f.display.texture.needsUpdate = true;
  };
  ctx.api[d.id] = api;
  ctx.collider(g, w, h, dd * 0.75, 0, h / 2, 0);
  return g;
}

// recalcula a mangueira entre a saída superior e o bico (coordenadas da bomba)
const _v = new THREE.Vector3();
function updateHose(pumpGroup, n) {
  const nz = n.nozzle;
  nz.updateMatrix();
  const end = n.nozzle.userData.hoseLocal.clone().applyMatrix4(nz.matrix);
  if (nz.parent !== pumpGroup) {
    nz.updateWorldMatrix(true, false);
    end.copy(nz.userData.hoseLocal).applyMatrix4(nz.matrixWorld);
    pumpGroup.updateWorldMatrix(true, false);
    pumpGroup.worldToLocal(end);
  }
  const a = n.outlet;
  const dist = a.distanceTo(end);
  const sag = Math.max(0.15, 1.6 - dist * 0.55);
  const mid1 = new THREE.Vector3(a.x, a.y - 0.25, a.z + n.side * 0.08);
  const low = new THREE.Vector3((a.x + end.x) / 2, Math.max(0.35, Math.min(a.y, end.y) - sag), (a.z + end.z) / 2 + n.side * 0.25);
  const mid2 = new THREE.Vector3(end.x, end.y - 0.18, end.z - n.side * 0.02);
  const curve = new THREE.CatmullRomCurve3([a, mid1, low, mid2, end], false, 'centripetal');
  const old = n.hose.geometry;
  n.hose.geometry = new THREE.TubeGeometry(curve, 40, 0.017, 8, false);
  old.dispose();
}

// ============================================================ PLACA V-POWER =
export function placa_vpower(d) {
  const { w, h, d: dd } = d.dims;
  const g = group('placa_vpower');
  const tex = G.vpowerTex();
  const y = -0.25 - h / 2;
  g.add(box(w, h, dd, 'acm_branco', { y }));
  const fm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.0 });
  fm.userData.nightGlow = 0.5;
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w * 0.98, h * 0.98), fm).translateY(y).translateZ(dd / 2 + 0.002));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.98, h * 0.98), fm);
  back.position.set(0, y, -dd / 2 - 0.002); back.rotation.y = Math.PI; g.add(back);
  for (const sx of [-0.35, 0.35]) g.add(cyl(0.012, 0.012, 0.25, 'metal_cinza', { x: sx * w, y: -0.125 }));
  g.userData.nightMaterials = [fm];
  return g;
}

// ===================================================== ACESSÓRIOS DA ILHA ===
function extinguisher(scale = 1) {
  const g = group('extintor');
  g.add(lathe([[0, 0], [0.075, 0], [0.08, 0.02], [0.08, 0.42], [0.06, 0.47], [0.025, 0.5], [0, 0.5]], 'pintura_vermelha', { seg: 18 }));
  g.add(cyl(0.022, 0.022, 0.06, 'cromado', { y: 0.53, seg: 10 }));
  g.add(box(0.1, 0.02, 0.03, 'metal_preto', { y: 0.56, x: 0.02 }));
  const hose = tube([[0.02, 0.52, 0.02], [0.08, 0.45, 0.06], [0.1, 0.25, 0.05], [0.09, 0.15, 0.04]], 0.008, 'borracha', { seg: 10, radial: 5 });
  g.add(hose);
  const label = signTexture('rotulo_extintor', 64, 96, (c, W, H) => { c.fillStyle = '#eee'; c.fillRect(0, 0, W, H); c.fillStyle = '#c00'; c.fillRect(0, 0, W, 18); c.fillStyle = '#111'; c.font = '700 10px sans-serif'; c.fillText('PQS BC', 10, 40); c.fillText('4 kg', 18, 60); });
  g.add(decal(0.09, 0.14, label, { y: 0.25, z: 0.081 }));
  g.scale.setScalar(scale);
  return g;
}
export { extinguisher };
function lathe(profile, material, opts) {
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), opts.seg || 24);
  const m = new THREE.Mesh(geo, mat(material)); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function safetyPanelTex() {
  return signTexture('para_sua_seguranca', 256, 512, (c, W, H) => {
    c.fillStyle = '#f7f7f4'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#111'; c.font = `800 22px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('Para sua segurança', W / 2, 30);
    c.fillStyle = G.SHELL_YELLOW; c.fillRect(10, 44, W - 20, 56);
    for (let i = 0; i < 5; i++) { c.strokeStyle = '#c00'; c.lineWidth = 3; c.beginPath(); c.arc(32 + i * 48, 72, 17, 0, 7); c.stroke(); c.beginPath(); c.moveTo(20 + i * 48, 60); c.lineTo(44 + i * 48, 84); c.stroke(); }
    const g2 = c.createLinearGradient(0, 110, 0, H - 40); g2.addColorStop(0, '#e8562a'); g2.addColorStop(1, '#c43c1c');
    c.fillStyle = g2; c.fillRect(10, 110, W - 20, H - 170);
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = `700 20px ${SIGN_FONT}`; c.fillText('Shell V-Power', 22, 145);
    c.font = `700 28px ${SIGN_FONT}`; c.fillText('Performance', 22, 200); c.font = `500 22px ${SIGN_FONT}`; c.fillText('que v-ocê sente', 22, 228);
    c.font = `500 15px ${BOLD_FONT}`;
    ['Restaura o desempenho', 'do seu motor', '', 'Sensação de carro novo'].forEach((t, i) => c.fillText(t, 22, 290 + i * 24));
    c.fillStyle = G.SHELL_YELLOW; c.fillRect(22, H - 100, W - 44, 34);
    c.fillStyle = '#b42a12'; c.font = `700 16px ${BOLD_FONT}`; c.fillText('Vai de Shell V-Power', 34, H - 77);
  });
}
function prohibitionTex(key, text) {
  return signTexture('proib_' + key, 128, 160, (c, W, H) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(2, 2, W - 4, H - 4);
    c.strokeStyle = '#d0161b'; c.lineWidth = 8; c.beginPath(); c.arc(W / 2, 64, 40, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(W / 2 - 28, 36); c.lineTo(W / 2 + 28, 92); c.stroke();
    c.fillStyle = '#111'; c.fillRect(W / 2 - 22, 60, 36, 8);
    c.font = `800 13px ${BOLD_FONT}`; c.textAlign = 'center'; fitText(c, text, W / 2, 132, W - 10, 13, BOLD_FONT, '800');
  });
}
function fireSignTex() {
  return signTexture('placa_extintor', 96, 128, (c, W, H) => {
    c.fillStyle = '#d6151b'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff'; c.fillRect(30, 20, 30, 64); c.fillRect(38, 10, 14, 12);
    c.font = `800 16px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('PÓ BC', W / 2, 112);
  });
}

export function acessorios_ilha(d, ctx) {
  const g = group('acessorios');
  const colX = 1.45, cw = 0.25;
  // extintor + placa (face leste da coluna)
  const ex = extinguisher(1.15); ex.position.set(colX + cw + 0.09, 0.15, 0); ex.rotation.y = Math.PI / 2; g.add(ex);
  g.add(box(0.03, 0.02, 0.2, 'metal_preto', { x: colX + cw + 0.01, y: 0.78 }));
  g.add(decal(0.24, 0.32, fireSignTex(), { x: colX + cw + 0.003, y: 2.35, ry: Math.PI / 2 }));
  // painéis de segurança e proibições nas faces norte/sul da coluna (foto 03)
  for (const s of [-1, 1]) {
    const z = s * (cw + 0.004), ry = s > 0 ? 0 : Math.PI;
    g.add(box(0.44, 0.66, 0.02, 'acm_branco', { x: colX, y: 1.6, z: s * (cw + 0.01) }));
    g.add(decal(0.42, 0.62, safetyPanelTex(), { x: colX, y: 1.6, z: s * (cw + 0.022), ry }));
    g.add(decal(0.2, 0.25, prohibitionTex('chama', 'PROIBIDO PRODUZIR CHAMAS'), { x: colX, y: 1.1, z, ry }));
    g.add(decal(0.2, 0.25, prohibitionTex('fumar', 'PROIBIDO FUMAR'), { x: colX, y: 0.82, z, ry }));
    g.add(decal(0.2, 0.25, prohibitionTex('incendio', 'CUIDADO RISCO DE INCÊNDIO'), { x: colX, y: 0.54, z, ry }));
  }
  // torneira + mangueira laranja enrolada no chão (fotos 03/05/06)
  g.add(cyl(0.02, 0.02, 0.12, 'cromado', { x: colX + 0.1, y: 0.55, z: cw + 0.05 }).rotateX(Math.PI / 2));
  const coil = [];
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 6; const r = 0.32 + i * 0.002; coil.push([colX + 0.9 + Math.cos(a) * r, -0.17 + 0.02 + i * 0.0008, 0.95 + Math.sin(a) * r]); }
  coil.unshift([colX + 0.1, 0.5, cw + 0.1], [colX + 0.35, 0.05, 0.6]);
  g.add(tube(coil, 0.016, 'mangueira_laranja', { seg: 160, radial: 6 }));
  // rodo apoiado na coluna
  const rodo = group('rodo');
  rodo.add(cyl(0.012, 0.012, 1.5, 'metal_cinza', { y: 0.75, seg: 8 }));
  rodo.add(box(0.35, 0.06, 0.05, new THREE.MeshStandardMaterial({ color: 0xd8b21c }), { y: 0.03 }));
  rodo.position.set(colX + 0.35, -0.17, cw + 0.25); rodo.rotation.z = 0.18; g.add(rodo);
  // totem de calibragem/informações (cinza grafite) na ponta oeste (foto 02)
  const cal = group('calibrador');
  cal.add(boxB(0.42, 1.45, 0.34, 'lixeira_cinza', {}));
  cal.add(box(0.36, 0.5, 0.01, new THREE.MeshStandardMaterial({ map: safetyPanelTex(), roughness: 0.5 }), { y: 1.05, z: 0.176 }));
  cal.add(boxB(0.46, 0.06, 0.38, 'metal_preto', { y: 1.45 }));
  cal.position.set(-2.05, 0, 0.15); g.add(cal);
  ctx.collider(g, 0.42, 1.5, 0.34, -2.05, 0.75, 0.15);
  // lixeira
  const bin = group('lixeira');
  bin.add(cyl(0.17, 0.15, 0.62, 'lixeira_cinza', { y: 0.31 }));
  bin.add(cyl(0.18, 0.18, 0.05, 'plastico_preto', { y: 0.64 }));
  bin.position.set(-1.45, 0, -0.32); g.add(bin);
  // banco/marco de concreto (foto 02: frentista sentado)
  g.add(cyl(0.18, 0.2, 0.45, new THREE.MeshStandardMaterial({ color: 0xbdb8ad, roughness: 0.85 }), { x: -2.55, y: 0.05, z: -0.35 }));
  // suporte de papel toalha/flanelas (poste fino)
  g.add(boxB(0.06, 1.65, 0.06, 'metal_cinza', { x: 0.75, z: 0.5 }));
  g.add(boxB(0.24, 0.5, 0.12, 'metal_branco', { x: 0.75, y: 1.05, z: 0.5 }));
  return g;
}

// ====================================================== PLACA DE PRODUTOS ===
export function placa_produtos(d) {
  const { w, h } = d.dims;
  const g = group('placa_produtos');
  g.add(cyl(0.25, 0.28, 0.04, 'metal_cinza', { y: 0.02 }));
  g.add(cyl(0.025, 0.025, 1.0, 'aluminio', { y: 0.5 }));
  g.add(box(w + 0.04, h + 0.04, 0.05, 'acm_branco', { y: 1.0 + h / 2 }));
  const tex = G.productsBoardTex();
  g.add(decal(w, h, tex, { y: 1.0 + h / 2, z: 0.026 }));
  g.add(decal(w, h, tex, { y: 1.0 + h / 2, z: -0.026, ry: Math.PI }));
  return g;
}

// ================================================================ TOTEM =====
function ledPriceTex(dt, value) {
  const c = dt.ctx, W = dt.canvas.width, H = dt.canvas.height;
  c.fillStyle = '#0c0d0e'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ff2a1a'; c.shadowColor = '#ff3a20'; c.shadowBlur = 12;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `700 ${H * 0.72}px "DSEG7 Classic", "JetBrains Mono", "Liberation Mono", monospace`;
  c.fillText(value.toFixed(2).replace('.', ','), W / 2, H / 2 + 4);
  c.shadowBlur = 0;
  dt.texture.needsUpdate = true;
}
function totemLabelTex(lines, color = G.SHELL_RED, bg = '#ffffff') {
  return signTexture('totem_' + lines.join('_'), 512, 256, (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'middle';
    lines.forEach((t, i) => { c.font = `600 ${H * 0.3}px ${SIGN_FONT}`; fitText(c, t, 26, H * (lines.length === 1 ? 0.5 : 0.32 + i * 0.38), W - 40, H * 0.3, SIGN_FONT, '600'); });
  });
}
export function totem(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('totem');
  const base = 0.45;
  const body = boxB(w, h - base, dd, 'acm_branco', { y: base });
  g.add(ctx.collide(body));
  // concha no topo (caixa luminosa)
  const pt = G.pectenTex('#ffffff', 512);
  const pm = new THREE.MeshStandardMaterial({ map: pt, emissive: 0xffffff, emissiveMap: pt, emissiveIntensity: 0.12, roughness: 0.3 });
  pm.userData.nightGlow = 1.2;
  const top = h - 1.0;
  for (const s of [-1, 1]) { const p = plane(w * 0.92, w * 0.85, pm, { y: top, z: s * (dd / 2 + 0.003), ry: s > 0 ? 0 : Math.PI }); g.add(p); }
  // painel com nome (desbotado na foto — estimado)
  const nameT = totemLabelTex(['Posto Premium'], '#b7b7b7');
  const rows = [
    { y: h - 2.25, label: ['Diesel S-10', 'Aditivado'], fuel: 'diesel_s10' },
    { y: h - 3.05, label: ['Gasolina', 'Comum'], fuel: 'gasolina_comum' },
  ];
  const leds = [];
  for (const s of [-1, 1]) {
    const z = s * (dd / 2 + 0.004), ry = s > 0 ? 0 : Math.PI, sx = s;
    g.add(decal(w * 0.9, 0.42, nameT, { y: h - 1.75, z, ry }));
    for (const r of rows) {
      g.add(decal(w * 0.46, 0.62, totemLabelTex(r.label), { x: -sx * w * 0.24, y: r.y, z, ry }));
      const dt = dynamicTexture(256, 128);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.42, 0.5), new THREE.MeshStandardMaterial({ map: dt.texture, emissive: 0xffffff, emissiveMap: dt.texture, emissiveIntensity: 0.9 }));
      led.position.set(sx * w * 0.23, r.y, z); led.rotation.y = ry;
      g.add(led);
      leds.push({ dt, fuel: r.fuel });
    }
    // faixa vermelha Shell V-Power
    const vp = signTexture('totem_vp', 512, 160, (c, W, H) => { c.fillStyle = G.SHELL_RED; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${H * 0.28}px ${SIGN_FONT}`; c.fillText('Shell', W * 0.42, H * 0.32); c.font = `700 ${H * 0.42}px ${SIGN_FONT}`; c.fillText('V-Power', W * 0.48, H * 0.7); });
    g.add(decal(w * 0.92, 0.55, vp, { y: h - 3.75, z, ry }));
    const vpl = totemLabelTex(['Shell V-Power'], '#2b3e83');
    g.add(decal(w * 0.92, 0.5, vpl, { y: h - 4.4, z, ry }));
    const dt = dynamicTexture(256, 128);
    const led = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.42, 0.42), new THREE.MeshStandardMaterial({ map: dt.texture, emissive: 0xffffff, emissiveMap: dt.texture, emissiveIntensity: 0.9 }));
    led.position.set(sx * w * 0.24, h - 5.0, z); led.rotation.y = ry; g.add(led);
    leds.push({ dt, fuel: 'vpower' });
  }
  // frisos laterais cinza
  for (const sx of [-1, 1]) g.add(boxB(0.05, h - base, dd + 0.02, 'aluminio', { x: sx * (w / 2), y: base }));
  const refresh = () => { for (const l of leds) ledPriceTex(l.dt, (FUELS.find((f) => f.id === l.fuel) || FUELS[0]).preco); };
  refresh();
  g.userData.nightMaterials = [pm];
  ctx.api[d.id] = { refresh };
  ctx.interact(body, { label: 'Totem — ver/editar preços', icon: '💲', action: () => ctx.services.ui?.openPrices() });
  return g;
}

export function painel_precos(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('painel_precos');
  const body = boxB(w, h, dd, 'acm_branco', { y: 0.45 });
  g.add(ctx.collide(body));
  const dt = dynamicTexture(512, 860);
  const draw = () => {
    const c = dt.ctx, W = 512, H = 860;
    c.fillStyle = '#fbfbf9'; c.fillRect(0, 0, W, H);
    const items = [['gasolina_comum', 'Gasolina', 'Comum'], ['gasolina_aditivada', 'Gasolina', 'Aditivada'], ['diesel_s10', 'Diesel', 'Comum'], ['diesel_s10', 'Diesel S-10', 'Aditivado']];
    // Valores LIDOS na foto 06: 6,39 · 6,79 · 6,78 · 6,78 (Diesel Comum = 6,78)
    items.forEach(([id, a, b], i) => {
      const y = 30 + i * 165;
      c.fillStyle = '#e9e9e6'; c.fillRect(14, y, W - 28, 150);
      c.fillStyle = '#c1272d'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `600 34px ${SIGN_FONT}`;
      c.fillText(a, 28, y + 52); c.fillText(b, 28, y + 100);
      const f = FUELS.find((x) => x.id === id);
      c.font = `700 92px ${SIGN_FONT}`; c.textAlign = 'right';
      c.fillText((i === 2 ? (f?.preco ?? 0) : (f?.preco ?? 0)).toFixed(2).replace('.', ','), W - 26, y + 80);
    });
    c.fillStyle = '#fff'; c.fillRect(14, 700, W - 28, 140);
    const cols = ['#1a3c8f', '#e87722', '#0d7a3e', '#c8102e', '#00a19a', '#444'];
    for (let i = 0; i < 6; i++) { c.fillStyle = cols[i]; c.fillRect(40 + (i % 3) * 150, 720 + Math.floor(i / 3) * 60, 120, 40); }
    dt.texture.needsUpdate = true;
  };
  draw();
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.94), new THREE.MeshStandardMaterial({ map: dt.texture, roughness: 0.4, emissive: 0xffffff, emissiveMap: dt.texture, emissiveIntensity: 0.05 }));
    p.material.userData.nightGlow = 0.6;
    p.position.set(0, 0.45 + h / 2, s * (dd / 2 + 0.003)); p.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(p);
    g.userData.nightMaterials = [...(g.userData.nightMaterials || []), p.material];
  }
  ctx.api[d.id] = { refresh: draw };
  ctx.interact(body, { label: 'Painel de preços — editar', icon: '💲', action: () => ctx.services.ui?.openPrices() });
  return g;
}

export function base_zebrada(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('base_zebrada');
  const tex = G.zebraTex();
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(w / 1.2, 1);
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  const top = new THREE.MeshStandardMaterial({ color: 0x6f6f6a, roughness: 0.8 });
  const b = boxB(w, h, dd, [m, m, top, top, m, m], {});
  g.add(ctx.collide(b));
  return g;
}

export function placa_pedestal(d) {
  const { w, h } = d.dims;
  const g = group('placa_pedestal');
  g.add(cyl(0.025, 0.025, 0.9, 'metal_cinza', { y: 0.45 }));
  g.add(box(w, h, 0.02, 'acm_branco', { y: 0.9 + h / 2 - 0.1 }));
  g.add(decal(w * 0.96, h * 0.96, G.exitSignTex(), { y: 0.9 + h / 2 - 0.1, z: 0.011 }));
  return g;
}
