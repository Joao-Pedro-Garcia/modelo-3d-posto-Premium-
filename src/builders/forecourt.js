// =============================================================================
// forecourt.js — cobertura, testeira, claraboia, ilhas, colunas, bombas,
// placas, totem e painel de preços.
// =============================================================================
import * as THREE from 'three';
import { sweepRing } from './sweep.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { box, boxB, rbox, cyl, plane, decal, group, tube, extrude, sphere, mat, loft, mergeChildren } from './helpers.js';
import { M, Msized, emissiveFor } from '../core/Materials.js';
import { pectenEmblem } from './emblem.js';
import { dynamicTexture, signTexture, drawPecten, fitText, slatCeiling, withRepeat, SIGN_FONT, BOLD_FONT } from '../core/Textures.js';
import * as G from './graphics.js';
import { FUELS } from '../config/fuels.config.js';
import { assetPart } from '../core/Assets.js';
import { juntarPorMaterial } from '../core/Mesclagem.js';
import { SITE } from '../config/station.config.js';

// =============================================================== COBERTURA ==
// Contorno em planta (x,z), sentido NO → NE → SE → SO. Fotos da rua (rua01–03):
// quina NO viva (com o caixote do Pecten), quina SO em curva de raio grande; borda
// sul levemente convexa (fotos 02/05/06). Raio da quina SE sem foto: estimado igual.
export function canopyOutline(c, n = 40) {
  const pts = [];
  const rSE = c.raioSE || 0, rSO = c.raioSO || 0;
  const arc = (cx, cz, r, a0, a1, k) => { for (let i = 1; i < k; i++) { const a = a0 + (a1 - a0) * (i / k); pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  pts.push([c.x0, c.z0], [c.x1, c.z0]);
  if (rSE > 0) pts.push([c.x1, c.z1 - rSE]); // com rSE = 0 a quina SE é o 1º ponto da borda sul
  if (rSE > 0) arc(c.x1 - rSE, c.z1 - rSE, rSE, 0, Math.PI / 2, Math.max(6, Math.round(n / 2)));
  const xa = c.x1 - rSE, xb = c.x0 + rSO;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 2 * t - 1;
    pts.push([xa + (xb - xa) * t, c.z1 + c.curvaSul * (1 - u * u) * (1 - u * u)]);
  }
  if (rSO > 0) arc(c.x0 + rSO, c.z1 - rSO, rSO, Math.PI / 2, Math.PI, Math.max(6, Math.round(n / 2)));
  if (rSO > 0) pts.push([c.x0, c.z1 - rSO]);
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
    if (SITE.ilhas.pontos.some(([ix, iz]) => Math.abs(x - ix) < 0.9 && Math.abs(z - iz) < SITE.ilhas.comprimento / 2 + 0.3)) continue; // sobre as ilhas
    if (!insideOutline(pts, x - 0.6, z) || !insideOutline(pts, x + 0.6, z) || !insideOutline(pts, x, z + 0.6)) continue; // quinas curvas
    positions.push([x, z]);
  }
  // Luminárias de sobrepor: corpo em alumínio pintado com cantos arredondados (mesma
  // projeção 0,66 × 0,66 m de antes), friso escuro de sombra e difusor leitoso recuado.
  const n = positions.length;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const gapM = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.8 });
  // Luminária modelada no Blender (blender/cobertura.py): corpo com rebaixo e friso de
  // sombra, aro do difusor, difusor leitoso, parafusos e sensor — mesma projeção 0,66 m.
  const aletaM = new THREE.MeshStandardMaterial({ color: 0x5f6266, metalness: 0.6, roughness: 0.45 });
  const cobMats = (nm) => ({ lum_corpo: frameM, lum_difusor: lightM, interior_escuro: gapM, grelha_aleta: aletaM }[nm] || pumpMats()(nm));
  const lumGlb = assetPart('cobertura', 'luminaria', cobMats);
  if (lumGlb) {
    for (const part of lumGlb.children) {
      const im = new THREE.InstancedMesh(part.geometry, part.material, n);
      positions.forEach(([x, z], i) => { m4.compose(new THREE.Vector3(x, c.alturaLivre, z), q, one); im.setMatrixAt(i, m4); });
      im.castShadow = false; im.receiveShadow = part.material !== lightM;
      g.add(im);
    }
  } else {
    const housing = new THREE.InstancedMesh(new RoundedBoxGeometry(0.66, 0.028, 0.66, 2, 0.008), frameM, n);
    const gap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.585, 0.002, 0.585), gapM, n);
    const li = new THREE.InstancedMesh(new RoundedBoxGeometry(0.56, 0.006, 0.56, 1, 0.002), lightM, n);
    positions.forEach(([x, z], i) => {
      m4.compose(new THREE.Vector3(x, c.alturaLivre - 0.014, z), q, one); housing.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(x, c.alturaLivre - 0.0285, z), q, one); gap.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(x, c.alturaLivre - 0.0305, z), q, one); li.setMatrixAt(i, m4);
    });
    housing.castShadow = false; housing.receiveShadow = true;
    g.add(housing, gap, li);
  }
  // grelhas de ventilação do forro: moldura em alumínio + aletas inclinadas
  const grilles = [[-9, -6], [1, -6], [-15, 6], [6.2, 6.5], [-9, 5.5], [-1, 5.5]];
  const finM = new THREE.MeshStandardMaterial({ color: 0x5f6266, metalness: 0.6, roughness: 0.45 });
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.84, 0.002, 0.018), finM, grilles.length * 11);
  const qf = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0, 0));
  let fk = 0;
  const greGlb = assetPart('cobertura', 'grelha', cobMats);
  if (greGlb) {
    // grelha do Blender: moldura com vão, fundo escuro e aletas inclinadas dentro do vão
    for (const [x, z] of grilles) { const gg = greGlb.clone(); gg.position.set(x, c.alturaLivre, z); gg.traverse((o) => { if (o.isMesh) o.castShadow = false; }); g.add(gg); }
  } else {
    for (const [x, z] of grilles) {
      g.add(rbox(0.9, 0.03, 0.3, 0.006, 'metal_cinza', { x, y: c.alturaLivre - 0.015, z, shadow: false }));
      g.add(box(0.84, 0.004, 0.24, gapM, { x, y: c.alturaLivre - 0.0305, z, shadow: false }));
      for (let k = 0; k < 11; k++) { m4.compose(new THREE.Vector3(x, c.alturaLivre - 0.033, z - 0.11 + k * 0.022), qf, one); fins.setMatrixAt(fk++, m4); }
    }
    g.add(fins);
  }
  // Luzes de área (noite) sob a cobertura
  for (const x of [-13, -5, 3]) for (const z of [-3.5, 3.5]) {
    const rl = new THREE.RectAreaLight(0xfff4e6, 0, 6, 3);
    rl.position.set(x, c.alturaLivre - 0.05, z);
    rl.lookAt(x, 0, z);
    g.add(rl);
    ctx.addRoomLight('cobertura', rl).userData = { nightOnly: true, intensity: 3.8 };
  }
  // Rebote do piso no forro à noite: o concreto claro iluminado devolve luz para cima
  // (sem isto o forro fica preto entre as luminárias). Área voltada para cima, rente
  // ao piso, com ≈ albedo × iluminância do piso; não projeta sombra.
  for (const x of [-12.5, -3.5, 4.5]) {
    const up = new THREE.RectAreaLight(0xf2efe8, 0, 8.5, 17);
    up.position.set(x, 0.25, 0.2); up.lookAt(x, 10, 0.2);
    g.add(up);
    ctx.addRoomLight('cobertura', up).userData = { nightOnly: true, intensity: 0.35, dayFactor: 0 };
  }
  // Focos de LED (5000 K) sobre cada ilha, com SOMBRA: à noite bombas, carros e
  // frentistas projetam sombra no piso (as luzes de área do Three.js não projetam).
  for (const [ix, iz] of SITE.ilhas.pontos) {
    const sp = new THREE.SpotLight(0xf3f6ff, 0, 16, 1.2, 0.85, 2);
    sp.position.set(ix + 1.8, c.alturaLivre - 0.06, iz - 1.2);   // afastado da coluna (sem estourar o topo dela)
    sp.target.position.set(ix + 0.6, 0, iz + 0.2);
    sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0004; sp.shadow.normalBias = 0.03; sp.shadow.camera.near = 0.5; sp.shadow.camera.far = 16;
    g.add(sp, sp.target);
    ctx.addRoomLight('cobertura', sp).userData = { nightOnly: true, intensity: 40, dayFactor: 0, nightShadow: true };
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
  // Testeira em ACM com espessura real (seção varrida ao longo do contorno, src/builders/sweep.js):
  // face externa com as faixas (painéis de 1,25 m com juntas), retorno inferior de 14 cm, face
  // interna, e no topo um rufo com pingadeira (aba de 2,5 cm que avança sobre a face).
  const tex = G.canopyFasciaTex(); tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = 1 / 1.25;   // u em metros → painel de 1,25 m
  const fasciaM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.05, side: THREE.FrontSide, envMapIntensity: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
  fasciaM.userData.nightGlow = 0.35;
  fasciaM.name = 'acm_testeira';
  const R = 0.14;   // profundidade do caixote de ACM
  const band = new THREE.Mesh(sweepRing(P, [[off, y0], [off, y1]]), fasciaM);
  band.castShadow = true; band.receiveShadow = true;
  band.userData.nightMaterial = fasciaM;
  g.add(band);
  const innerM = new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.5 });
  const fundo = new THREE.Mesh(sweepRing(P, [[off, y0], [off - R, y0]]), innerM);            // retorno inferior (olha para baixo)
  const interna = new THREE.Mesh(sweepRing(P, [[off - R, y1], [off - R, y0]]), innerM);     // face interna (olha para dentro)
  const rufoM = new THREE.MeshStandardMaterial({ color: 0xe6e7e8, roughness: 0.42, metalness: 0.35 });
  const rufo = new THREE.Mesh(sweepRing(P, [[off + 0.025, y1 - 0.04], [off + 0.025, y1 + 0.015], [off - R - 0.05, y1 + 0.045]]), rufoM);
  const pingadeira = new THREE.Mesh(sweepRing(P, [[off + 0.025, y1 - 0.04], [off + 0.004, y1 - 0.04]]), rufoM);   // aba (olha para baixo)
  for (const m of [fundo, interna, rufo, pingadeira]) { m.castShadow = true; m.receiveShadow = true; g.add(m); }
  P.push(P[0]);
  // rufo superior
  const capShape = new THREE.Shape(P.slice(0, -1).map(([x, z]) => new THREE.Vector2(x, -z)));
  const cap = new THREE.Mesh(new THREE.ShapeGeometry(capShape, 24).rotateX(-Math.PI / 2).translate(0, y1 + 0.03, 0), M('metal_branco'));
  cap.receiveShadow = true; g.add(cap);
  // Caixote do Pecten: apoiado sobre a faixa, na quina NO, voltado para a diagonal
  // (fotos rua01/rua03). Altura ≈ 1,5 × altura da faixa; base no nível do filete
  // vermelho e topo acima da faixa — proporções lidas nas fotos, não medidas.
  const FH = y1 - y0, s = 1.5 * FH, dep = 0.42;
  // face em acrílico branco translúcido (luminosa) + Pecten em RELEVO real
  const lbM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.5, emissive: 0xffffff, emissiveIntensity: 0.12 });
  lbM.userData.nightGlow = 0.9;
  const pectenBox = (k) => {
    const lb = group('pecten_box');
    // caixa em ACM com cantos levemente arredondados e moldura/rebaixo da face
    const cx = assetPart('letreiros', 'pecten_caixa', (n) => (n === 'lb_acrilico' ? lbM : M(n)));   // Blender: caixote, aro e face
    if (cx) lb.add(cx);
    else {
      lb.add(rbox(s, s, dep, 0.05, 'acm_branco', {}));
      lb.add(rbox(s * 0.94, s * 0.94, 0.03, 0.02, 'metal_branco', { z: dep / 2 + 0.01 }));
      lb.add(rbox(s * 0.88, s * 0.88, 0.02, 0.03, lbM, { z: dep / 2 + 0.025 }));
    }
    const emb = pectenEmblem(s * 0.72);
    emb.position.set(0, -s * 0.01, dep / 2 + 0.035);
    lb.add(emb);
    const [nx0, nz0] = [P[k][2], P[k][3]];
    lb.position.set(P[k][0] + nx0 * (dep / 2 + 0.02), y0 + 0.04 * FH + s / 2, P[k][1] + nz0 * (dep / 2 + 0.02));
    lb.rotation.y = Math.atan2(nx0, nz0);
    lb.userData.nightMaterial = lbM;
    g.add(lb);
  };
  // 1º: quina NO (fotos rua01/rua03). 2º: na quina SO (curva), na diagonal da ilha
  // 1/2 e à frente dela (descrição do proprietário: "siga a foto") — mesmo caixote.
  pectenBox(0);
  const rSO = c.raioSO || 0, k45 = Math.SQRT1_2;
  const tx = c.x0 + rSO - rSO * k45, tz = c.z1 - rSO + rSO * k45;
  let kSO = 0, best = Infinity;
  raw.forEach(([x, z], i) => { const dd = Math.hypot(x - tx, z - tz); if (dd < best) { best = dd; kSO = i; } });
  if (best < 1.0) pectenBox(kSO);
  g.userData.nightMaterials = [fasciaM, lbM];
  // friso LED inferior (só acende à noite)
  const ledM = emissiveFor('testeira_led', 0xffffff, 0.0);
  // embutido no retorno inferior, 4 cm para dentro da face
  const ledGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(([x, z, nx, nz]) => new THREE.Vector3(x - nx * 0.04, y0 - 0.008, z - nz * 0.04)), true), 240, 0.012, 4, true);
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
  // concreto modelado no Blender (blender/ilha.py), mesmo contorno e altura
  const glb = assetPart('ilha', 'ilha', pumpMats());
  if (glb) g.add(glb);
  else {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(s.map(([a, b]) => new THREE.Vector2(a, b))), { depth: h, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0xcac7bf, roughness: 0.8 })]);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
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
  g.add(rbox(w + 0.02, 0.25, dd + 0.02, 0.006, 'inox', { y: 0.125 }));   // rodapé inox (cantos boleados)
  // juntas do revestimento em chapa (linhas de sombra a 2,6 m e no meio da altura restante)
  const jM = new THREE.MeshStandardMaterial({ color: 0x9a9d9f, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const yj of [2.6, (2.6 + h) / 2]) for (const [rx, rz, ry] of [[0, dd / 2 + 0.0015, 0], [0, -dd / 2 - 0.0015, Math.PI], [w / 2 + 0.0015, 0, Math.PI / 2], [-w / 2 - 0.0015, 0, -Math.PI / 2]]) {
    const pj = plane(Math.max(w, dd) - 0.012, 0.006, jM, { x: rx, y: yj, z: rz }); pj.rotation.y = ry; g.add(pj);
  }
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
  // estados: livre · autorizado (pago na maquininha, autoatendimento) · abastecendo · finalizado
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
  c.fillStyle = estado === 'abastecendo' ? '#38d36b' : estado === 'finalizado' ? '#ffd23d' : estado === 'autorizado' ? '#3aa0ff' : '#8a8f94';
  c.beginPath(); c.arc(26, h - 26, 9, 0, 7); c.fill();
  c.fillStyle = '#e8e8e8'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `700 ${h * 0.075}px ${BOLD_FONT}`;
  c.fillText(`POS. ${pos}  ${estado === 'autorizado' ? 'LIBERADA · ' : ''}${combustivel}`.slice(0, 34), 44, h - 26);
}

// Materiais das peças modeladas no Blender (blender/bomba.py): mesmos nomes de Materials.js,
// mais alguns próprios da bomba. grip = cor da capa do punho (combustível).
const pumpMatCache = new Map();
function pumpMats(grip = 0x1a1a1a) {
  const c = (k, f) => pumpMatCache.get(k) || pumpMatCache.set(k, f()).get(k);
  return (n) => {
    if (n === 'grip_fuel') return c('grip' + grip, () => new THREE.MeshStandardMaterial({ color: grip, roughness: 0.55 }));
    if (n === 'interior_escuro') return c(n, () => new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 0.8 }));
    if (n === 'tecla') return c(n, () => new THREE.MeshStandardMaterial({ color: 0xc9cdd1, metalness: 0.7, roughness: 0.3 }));
    if (n === 'alu_fundido') return c(n, () => new THREE.MeshStandardMaterial({ color: 0x8c9096, metalness: 0.85, roughness: 0.32 }));
    if (n === 'junta') return c(n, () => new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.6 }));
    if (n === 'ilha_topo') return c(n, () => new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.7 }));
    if (n === 'ilha_lado') return c(n, () => new THREE.MeshStandardMaterial({ color: 0xcac7bf, roughness: 0.8 }));
    if (n === 'grafite') return c(n, () => new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.35, roughness: 0.5 }));
    if (n === 'concreto_banco') return c(n, () => new THREE.MeshStandardMaterial({ color: 0x8a8c8b, roughness: 0.88 }));
    return M(n);
  };
}

// Bico de abastecimento: corpo fundido (cabeça), punho com capa colorida
// (cor do combustível), alavanca de acionamento, guarda-mão em arco, bico de
// descarga afunilado com mola, giratório e ponteira da mangueira.
// Referencial: punho no eixo Y, bico de descarga para +Z no topo, mangueira embaixo.
function nozzleModel(color) {
  const glb = assetPart('bomba', 'bico', pumpMats(new THREE.Color(color).getHex()));
  if (glb) {
    glb.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    juntarPorMaterial(glb);   // conjunto rígido (só se move inteiro): uma malha por material
    glb.userData.hoseLocal = new THREE.Vector3(0, -0.115, -0.008);
    glb.userData.tipLocal = new THREE.Vector3(0, 0.065, 0.23);
    return glb;
  }
  const g = group('bico');
  const alu = new THREE.MeshStandardMaterial({ color: 0x8c9096, metalness: 0.85, roughness: 0.32 });
  const grip = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  // cabeça (fundido) e punho
  g.add(loft([[0.045, 0.02, 0.028, 0, 0.004], [0.075, 0.024, 0.038, 0, 0.012], [0.1, 0.022, 0.036, 0, 0.014], [0.118, 0.016, 0.026, 0, 0.01]], alu, { radial: 12, sub: 2, shadow: false }));
  g.add(loft([[-0.075, 0.019, 0.022, 0, -0.008], [-0.04, 0.021, 0.026, 0, -0.004], [0.0, 0.022, 0.027], [0.048, 0.021, 0.026, 0, 0.004]], grip, { radial: 12, sub: 2, shadow: false }));
  // estrias da capa do punho
  for (let i = 0; i < 5; i++) g.add(loft([[-0.06 + i * 0.022, 0.0225, 0.0275], [-0.054 + i * 0.022, 0.0225, 0.0275]], M('plastico_preto'), { radial: 12, sub: 1, cap: false, shadow: false }));
  // bico de descarga com mola
  const spout = tube([[0, 0.098, 0.035], [0, 0.104, 0.1], [0, 0.088, 0.17], [0, 0.07, 0.215]], 0.0105, M('inox'), { seg: 16, radial: 10, shadow: false });
  g.add(spout);
  for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0022, 5, 14), M('inox')); r.position.set(0, 0.101 - i * 0.0008, 0.06 + i * 0.012); r.rotation.y = 0; r.rotation.x = 0.05; g.add(r); }
  const tip = cyl(0.0085, 0.0105, 0.02, 'inox', { y: 0.068, z: 0.222, seg: 10, shadow: false }); tip.rotation.x = Math.PI / 2 + 0.35; g.add(tip);
  // alavanca e guarda-mão
  g.add(tube([[0, 0.055, 0.03], [0, 0.02, 0.05], [0, -0.035, 0.052], [0, -0.06, 0.045]], 0.007, alu, { seg: 10, radial: 6, shadow: false }));
  g.add(tube([[0, 0.08, 0.04], [0, 0.05, 0.085], [0, -0.03, 0.09], [0, -0.075, 0.06], [0, -0.078, 0.02]], 0.0055, M('metal_preto'), { seg: 16, radial: 6, shadow: false }));
  // giratório e ponteira da mangueira (base)
  g.add(cyl(0.017, 0.017, 0.035, alu, { y: -0.092, z: -0.008, seg: 14, shadow: false }));
  g.add(cyl(0.019, 0.019, 0.01, M('metal_preto'), { y: -0.11, z: -0.008, seg: 14, shadow: false }));
  // ponto de engate da mangueira (local)
  g.userData.hoseLocal = new THREE.Vector3(0, -0.115, -0.008);
  g.userData.tipLocal = new THREE.Vector3(0, 0.065, 0.23);
  return mergeChildren(g, { deep: true });
}

// textura de chapa perfurada (ventilação das colunas da bomba — fotos 03/05)
function perforatedTex() {
  return signTexture('chapa_perfurada', 64, 128, (c, w, h) => {
    c.fillStyle = '#f2f3f3'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#9aa0a5';
    for (let y = 4; y < h; y += 6) for (let x = 3 + ((y / 6) % 2) * 3; x < w; x += 6) { c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); }
  });
}
function speedSignTex() {
  return signTexture('placa_5kmh', 128, 128, (c, w, h) => {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h / 2, 62, 0, 7); c.fill();
    c.strokeStyle = '#d0161b'; c.lineWidth = 11; c.beginPath(); c.arc(w / 2, h / 2, 55, 0, 7); c.stroke();
    c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 56px ${BOLD_FONT}`; c.fillText('5', w / 2, h / 2 - 6);
    c.font = `700 16px ${BOLD_FONT}`; c.fillText('km/h', w / 2, h / 2 + 30);
  });
}

export function bomba(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('bomba');
  const white = M('metal_branco');
  const seamM = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.6 });
  // Corpo modelado no Blender (blender/bomba.py → assets/modelos/bomba.glb), nas mesmas
  // medidas: rodapé, gabinete com portas e venezianas, colunas com rasgos, travessa,
  // saídas das mangueiras, cabeça com moldura, teclado, leitor e coldres.
  const mats = pumpMats();
  const glbBody = assetPart('bomba', 'bomba_corpo', mats);
  const glbCab = glbBody && assetPart('bomba', 'bomba_gabinete', mats);
  const glbHead = glbCab && assetPart('bomba', 'bomba_cabeca', mats);
  const glb = !!glbHead;
  const lowTex = pumpLowerTex();
  let head;
  if (glb) {
    g.add(glbBody, glbCab, glbHead);
    head = glbHead;
    ctx.collider(g, w * 0.92, 0.86, dd * 0.86, 0, 0.08 + 0.43, 0);
    for (const s of [-1, 1]) g.add(decal(w * 0.84, 0.5, lowTex, { y: 0.38, z: s * (dd * 0.43 + 0.002), ry: s > 0 ? 0 : Math.PI }));
    g.add(decal(0.11, 0.11, speedSignTex(), { x: w / 2 - 0.07, y: h - 0.95, z: dd / 2 + 0.004, transparent: true }));
    g.add(decal(0.11, 0.11, speedSignTex(), { x: w / 2 - 0.07, y: h - 0.95, z: -dd / 2 - 0.004, ry: Math.PI, transparent: true }));
  } else {
    // rodapé inox e gabinete hidráulico (portas com frisos, fechaduras e venezianas)
    g.add(rbox(w + 0.02, 0.08, dd + 0.02, 0.012, 'inox', { y: 0.04 }));
    // chumbadores (porca sextavada + arruela) nos cantos do rodapé
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.add(cyl(0.016, 0.016, 0.003, 'inox', { x: sx * (w / 2 - 0.04), y: 0.0815, z: sz * (dd / 2 - 0.04), seg: 14, shadow: false }));
      g.add(cyl(0.011, 0.011, 0.012, 'metal_cinza', { x: sx * (w / 2 - 0.04), y: 0.088, z: sz * (dd / 2 - 0.04), seg: 6, shadow: false }));
    }
    const cab = rbox(w * 0.92, 0.86, dd * 0.86, 0.025, white, { y: 0.08 + 0.43 });
    g.add(ctx.collide(cab));
    for (const s of [-1, 1]) {
      const zf = s * (dd * 0.43 + 0.002);
      g.add(decal(w * 0.84, 0.5, lowTex, { y: 0.38, z: zf, ry: s > 0 ? 0 : Math.PI }));
      // frisos das duas portas
      for (const x of [-w * 0.43, 0, w * 0.43]) g.add(box(0.006, 0.78, 0.004, seamM, { x, y: 0.12, z: zf + s * 0.002, shadow: false }));
      g.add(box(w * 0.86, 0.006, 0.004, seamM, { y: 0.9, z: zf + s * 0.002, shadow: false }));
      for (const x of [-w * 0.05, w * 0.05]) { const lk = cyl(0.012, 0.012, 0.01, 'cromado', { x, y: 0.7, z: zf + s * 0.006, seg: 12, shadow: false }); lk.rotation.x = Math.PI / 2; g.add(lk); }
      // parafusos Allen nos cantos das duas portas do gabinete
      for (const x of [-w * 0.4, -w * 0.03, w * 0.03, w * 0.4]) for (const y of [0.16, 0.86]) {
        const sc = cyl(0.007, 0.007, 0.004, 'inox', { x, y, z: zf + s * 0.004, seg: 10, shadow: false }); sc.rotation.x = Math.PI / 2; g.add(sc);
      }
      // venezianas
      for (let i = 0; i < 6; i++) g.add(box(w * 0.5, 0.012, 0.012, 'metal_cinza', { y: 0.74 + i * 0.024, z: zf + s * 0.004, shadow: false }));
    }
    // colunas laterais (pórtico) com chapa perfurada no topo e placa de 5 km/h
    const perf = perforatedTex();
    for (const sx of [-1, 1]) {
      const cx = sx * (w / 2 - 0.07);
      g.add(rbox(0.14, h - 0.08, dd, 0.02, white, { x: cx, y: 0.08 + (h - 0.08) / 2 }));
      for (const s of [-1, 1]) {
        g.add(decal(0.11, 0.5, perf, { x: cx, y: h - 0.5, z: s * (dd / 2 + 0.002), ry: s > 0 ? 0 : Math.PI }));
        g.add(box(0.12, 0.004, 0.004, seamM, { x: cx, y: h - 0.77, z: s * (dd / 2 + 0.003), shadow: false }));
      }
      g.add(decal(0.4, 0.5, perf, { x: cx + sx * 0.071, y: h - 0.5, ry: sx * Math.PI / 2 }));
    }
    g.add(decal(0.11, 0.11, speedSignTex(), { x: w / 2 - 0.07, y: h - 0.95, z: dd / 2 + 0.004, transparent: true }));
    g.add(decal(0.11, 0.11, speedSignTex(), { x: w / 2 - 0.07, y: h - 0.95, z: -dd / 2 - 0.004, ry: Math.PI, transparent: true }));
    // travessa superior arredondada + friso cinza
    g.add(rbox(w, 0.16, dd, 0.03, white, { y: h - 0.08 }));
    g.add(rbox(w * 0.97, 0.03, dd * 1.03, 0.01, 'metal_cinza', { y: h - 0.01 }));
    // cabeça eletrônica (displays nas duas faces)
    head = rbox(w * 0.74, 0.55, dd * 0.7, 0.03, white, { y: 1.15 + 0.275 });
    g.add(head);
  }
  if (d.topo) {
    // topper promocional sobre a cabeça (foto 03): caixa rosa com V-Power
    const topTex = signTexture('topper_vpower', 256, 160, (c, W, H) => {
      const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#f6a1a6'); gr.addColorStop(1, '#e97c86'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `800 30px ${BOLD_FONT}`; c.fillText('V-Power', W / 2, H * 0.55);
      c.font = `600 15px ${BOLD_FONT}`; c.fillText('Shell', W / 2, H * 0.3);
    });
    g.add(rbox(0.46, 0.32, 0.22, 0.02, new THREE.MeshStandardMaterial({ color: 0xee8a93, roughness: 0.5 }), { y: 1.7 + 0.16 }));
    for (const s of [-1, 1]) g.add(decal(0.43, 0.29, topTex, { y: 1.86, z: s * 0.111, ry: s > 0 ? 0 : Math.PI }));
  }
  const api = { id: d.id, faces: {}, group: g, codigoBox: d.codigoBox };
  const [posN, posS] = d.posicoes || [1, 2];
  const stTex = pumpStickersTex();
  const keyM = new THREE.MeshStandardMaterial({ color: 0xc9cdd1, metalness: 0.7, roughness: 0.3 });
  const glassDisp = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1, depthWrite: false });
  for (const s of [-1, 1]) {
    const posNum = s < 0 ? posN : posS;
    const zf = s * (dd * 0.35 + 0.002), ry = s > 0 ? 0 : Math.PI;
    const dt = dynamicTexture(512, 300);
    drawPumpDisplay(dt.ctx, 512, 300, { pos: posNum });
    dt.texture.needsUpdate = true;
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.29), new THREE.MeshStandardMaterial({ map: dt.texture, emissive: 0xffffff, emissiveMap: dt.texture, emissiveIntensity: 0.55, roughness: 0.25 }));
    disp.position.set(-0.1, 1.48, zf + s * 0.004); disp.rotation.y = ry;
    g.add(disp);
    // moldura (bisel) e vidro do display (no GLB: moldura, viseira, grelha, teclado, leitor, cupom)
    // (a frente da moldura fica 1 mm atrás do LCD — antes ela cobria o visor e ele aparecia preto)
    if (!glb) g.add(rbox(0.58, 0.36, 0.03, 0.012, 'plastico_preto', { x: -0.1, y: 1.48, z: zf - s * 0.012, shadow: false }));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.31), glassDisp); gl.position.set(-0.1, 1.48, zf + s * 0.008); gl.rotation.y = ry; gl.renderOrder = 2; g.add(gl);
    if (!glb) {
      // viseira anti-reflexo sobre o display
      g.add(rbox(0.6, 0.012, 0.05, 0.004, white, { x: -0.1, y: 1.675, z: zf + s * 0.02, shadow: false }));
      // grelha de ventilação lateral da cabeça (rasgos horizontais)
      for (let k = 0; k < 5; k++) g.add(box(0.012, 0.006, dd * 0.4, new THREE.MeshStandardMaterial({ color: 0x1b1c1d }), { x: s * (w * 0.37 + 0.002), y: 1.5 + k * 0.022, shadow: false }));
      // teclado (12 teclas em relevo), leitor de cartão com LED e saída de cupom
      g.add(rbox(0.16, 0.22, 0.03, 0.01, 'plastico_preto', { x: 0.3, y: 1.46, z: zf + s * 0.008, shadow: false }));
      for (let k = 0; k < 12; k++) g.add(rbox(0.03, 0.026, 0.012, 0.004, keyM, { x: 0.3 + ((k % 3) - 1) * 0.04, y: 1.52 - Math.floor(k / 3) * 0.036, z: zf + s * 0.027, shadow: false }));
      g.add(box(0.11, 0.008, 0.012, new THREE.MeshStandardMaterial({ color: 0x050505 }), { x: 0.3, y: 1.6, z: zf + s * 0.026, shadow: false }));
      g.add(box(0.1, 0.006, 0.01, new THREE.MeshStandardMaterial({ color: 0x050505 }), { x: 0.3, y: 1.34, z: zf + s * 0.022, shadow: false }));
    }
    g.add(box(0.012, 0.006, 0.006, emissiveFor('led_bomba', 0x37ff6a, 2), { x: 0.37, y: 1.6, z: zf + s * 0.03, shadow: false }));
    // adesivos de produtos/preços
    g.add(decal(w * 0.7, 0.26, stTex, { y: 1.26, z: zf + s * 0.002, ry }));
    // coldres (receptáculos) e bicos (4 por face)
    const nozzles = {};
    FUELS.forEach((f, i) => {
      const x = -0.42 + i * 0.28;
      const hz = s * (dd * 0.44 + 0.045);
      if (!glb) {
        g.add(rbox(0.085, 0.1, 0.085, 0.015, 'plastico_preto', { x, y: 1.02, z: hz, shadow: false }));
        g.add(box(0.05, 0.004, 0.05, new THREE.MeshStandardMaterial({ color: 0x020202 }), { x, y: 1.072, z: hz, shadow: false }));
      }
      g.add(box(0.07, 0.03, 0.01, new THREE.MeshStandardMaterial({ color: new THREE.Color(f.bico), roughness: 0.5 }), { x, y: 0.985, z: hz + s * 0.043, shadow: false }));
      const nz = nozzleModel(f.bico);
      nz.position.set(x, 1.1, s * (dd * 0.44 + 0.07));
      nz.rotation.y = s > 0 ? 0 : Math.PI;
      g.add(nz);
      // saída da mangueira sob a travessa: giratório com colar
      const outlet = new THREE.Vector3(x * 0.9, h - 0.2, s * 0.18);
      if (!glb) {
        g.add(cyl(0.022, 0.022, 0.05, 'metal_cinza', { x: outlet.x, y: outlet.y + 0.03, z: outlet.z, seg: 12, shadow: false }));
        g.add(cyl(0.028, 0.028, 0.012, 'cromado', { x: outlet.x, y: outlet.y + 0.005, z: outlet.z, seg: 12, shadow: false }));
        // conector de segurança (breakaway): corpo em latão com colares cromados sextavados
        g.add(cyl(0.024, 0.024, 0.07, 'latao', { x: outlet.x, y: outlet.y - 0.04, z: outlet.z, seg: 16, shadow: false }));
        for (const yy of [-0.004, -0.076]) g.add(cyl(0.029, 0.029, 0.014, 'cromado', { x: outlet.x, y: outlet.y + yy, z: outlet.z, seg: 6, shadow: false }));
      }
      const hose = new THREE.Mesh(new THREE.BufferGeometry(), M('mangueira_preta')); hose.userData.noMerge = true;
      hose.castShadow = true;
      g.add(hose);
      const n = { fuel: f, nozzle: nz, home: { pos: nz.position.clone(), rot: nz.rotation.clone() }, outlet, hose, side: s };
      n.updateHose = () => updateHose(g, n);
      n.updateHose();
      nozzles[f.id] = n;
      ctx.interact(nz, { label: () => { const b = `Bico ${f.curto} — posição ${posNum}`; const ss = ctx.services.fueling?.selfService; return ss?.owns(posNum) ? ss.labelNozzle(f.id, b) : b; }, icon: '⛽', action: () => ctx.services.fueling?.open(d.id, posNum, f.id) });
    });
    // BOX (aplicativo) — placa roxa com código (foto 03)
    const boxTex = signTexture('box_' + d.codigoBox, 128, 192, (c, W, H) => {
      c.fillStyle = '#5b2d82'; c.fillRect(0, 0, W, H);
      c.fillStyle = G.SHELL_YELLOW; c.fillRect(W * 0.3, 10, W * 0.4, 34);
      c.fillStyle = '#5b2d82'; c.font = `800 16px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('BOX', W / 2, 34);
      c.fillStyle = '#fff'; c.font = `600 11px ${BOLD_FONT}`; c.fillText('Antes de abastecer,', W / 2, 78); c.fillText('digite este código:', W / 2, 94);
      c.fillStyle = G.SHELL_YELLOW; c.font = `800 26px ${BOLD_FONT}`; c.fillText(d.codigoBox || '833 601', W / 2, 140);
    });
    g.add(rbox(0.2, 0.3, 0.02, 0.006, 'plastico_preto', { x: w / 2 + 0.05, y: 1.75, z: s * 0.2, shadow: false }));
    g.add(decal(0.19, 0.28, boxTex, { x: w / 2 + 0.05, y: 1.75, z: s * 0.212, ry }));
    api.faces[posNum] = { side: s, display: dt, nozzles };
    ctx.interact(disp, { label: () => { const ss = ctx.services.fueling?.selfService; return ss?.owns(posNum) ? (ss.state === 'na_mao' ? 'Devolver o bico à bomba' : `Bomba ${d.id.slice(-1)} — posição ${posNum}: autoatendimento`) : `Bomba ${d.id.slice(-1)} — posição ${posNum}: abastecer`; }, icon: '⛽', action: () => ctx.services.fueling?.open(d.id, posNum) });
    ctx.interact(head, { label: () => (ctx.services.fueling?.selfService?.owns(posNum) && ctx.services.fueling.selfService.state === 'na_mao' ? 'Devolver o bico à bomba' : `Bomba — posição ${posNum}`), icon: '⛽', action: () => ctx.services.fueling?.open(d.id, posNum) });
  }
  // etiqueta de lacre (detalhe) nas laterais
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
  const low = new THREE.Vector3((a.x + end.x) / 2, Math.max(0.2, Math.min(a.y, end.y) - sag), (a.z + end.z) / 2 + n.side * 0.25);
  const mid2 = new THREE.Vector3(end.x, end.y - 0.18, end.z - n.side * 0.02);
  const curve = new THREE.CatmullRomCurve3([a, mid1, low, mid2, end], false, 'centripetal');
  const old = n.hose.geometry;
  n.hose.geometry = new THREE.TubeGeometry(curve, 48, 0.0185, 10, false);
  old.dispose();
}

// ============================================================ PLACA V-POWER =
export function placa_vpower(d) {
  const { w, h, d: dd } = d.dims;
  const g = group('placa_vpower');
  const tex = d.dims.variante === 'diesel' ? G.vpowerDieselTex() : G.vpowerTex();
  const y = -0.25 - h / 2;
  const glb = assetPart('letreiros', 'placa_vp', pumpMats());   // Blender: caixa com bordas arredondadas, hastes, esticadores e flanges
  if (glb) g.add(glb); else g.add(box(w, h, dd, 'acm_branco', { y }));
  const fm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.0 });
  fm.userData.nightGlow = 0.5;
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w * 0.98, h * 0.98), fm).translateY(y).translateZ(dd / 2 + 0.002));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.98, h * 0.98), fm);
  back.position.set(0, y, -dd / 2 - 0.002); back.rotation.y = Math.PI; g.add(back);
  if (!glb) for (const sx of [-0.35, 0.35]) g.add(cyl(0.012, 0.012, 0.25, 'metal_cinza', { x: sx * w, y: -0.125 }));
  g.userData.nightMaterials = [fm];
  return g;
}

// ===================================================== ACESSÓRIOS DA ILHA ===
function extinguisher(scale = 1) {
  const g = group('extintor');
  // Blender (blender/escritorio_a.py): cilindro, base, válvula, alavanca e punho, manômetro, pino, mangueira e difusor
  const glb = assetPart('escA', 'extintor', (n) => (n === 'of_fosco' ? M('plastico_preto') : n === 'of_papel' ? M('plastico_branco') : pumpMats()(n)));
  if (glb) {
    g.add(glb);
    const lb = signTexture('rotulo_extintor', 64, 96, (c, W, H) => { c.fillStyle = '#eee'; c.fillRect(0, 0, W, H); c.fillStyle = '#c00'; c.fillRect(0, 0, W, 18); c.fillStyle = '#111'; c.font = '700 10px sans-serif'; c.fillText('PQS BC', 10, 40); c.fillText('4 kg', 18, 60); });
    g.add(decal(0.09, 0.14, lb, { y: 0.25, z: 0.081 }));
    g.scale.setScalar(scale);
    return g;
  }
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
function pareSeguroTex() {
  return signTexture('pare_seguro', 256, 142, (c, w, h) => {
    c.fillStyle = G.SHELL_YELLOW; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1b1b1b'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 40px ${BOLD_FONT}`; c.fillText('Pare', w / 2, h * 0.33);
    c.font = `700 40px ${BOLD_FONT}`; c.fillText('seguro', w / 2, h * 0.68);
    c.strokeStyle = '#1b1b1b'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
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
  // totem cinza-grafite "Pare seguro" na ponta norte da ilha (fotos 02/05): gabinete
  // de chapa com cantos arredondados, topo chanfrado, adesivo amarelo no alto,
  // porta frontal com fechadura e grelha de ventilação, sapata de fixação.
  const cal = group('calibrador');
  const calGlb = assetPart('ilha', 'totem_pare', pumpMats());
  if (calGlb) {
    // Blender (blender/ilha.py): parte de cima vazada, travessa, porta com grelha e dobradiças.
    // Adesivos na lateral estreita, como nas fotos 02/05/06.
    cal.add(calGlb);
    for (const sx of [1, -1]) {
      const xf = sx * 0.225, ry = sx * Math.PI / 2;
      cal.add(decal(0.3, 0.17, pareSeguroTex(), { x: xf, y: 1.3, ry }));
      cal.add(decal(0.13, 0.13, prohibitionTex('celular', 'PROIBIDO USAR CELULAR'), { x: xf, y: 1.0, z: sx * 0.075, ry }));
      cal.add(decal(0.13, 0.13, prohibitionTex('motor', 'DESLIGUE O MOTOR'), { x: xf, y: 1.0, z: -sx * 0.075, ry }));
    }
  } else {
    const grafite = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.35, roughness: 0.5 });
    cal.add(rbox(0.44, 1.38, 0.36, 0.025, grafite, { y: 0.71 }));
    cal.add(rbox(0.48, 0.05, 0.4, 0.015, 'metal_preto', { y: 1.425 }));
    cal.add(rbox(0.5, 0.04, 0.42, 0.01, 'metal_preto', { y: 0.02 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.012, 0.012, 0.012, 'cromado', { x: -2.05 + sx * 0.2, y: 0.046, z: 0.15 + sz * 0.17, seg: 6 }));
    // porta frontal (face voltada para a pista) + fechadura + grelha
    for (const fz of [1, -1]) {
      const zf = fz * 0.182, ry = fz > 0 ? 0 : Math.PI;
      cal.add(box(0.38, 0.86, 0.006, grafite, { y: 0.6, z: zf }));
      cal.add(cyl(0.012, 0.012, 0.012, 'cromado', { x: 0.15, y: 0.75, z: zf + fz * 0.006, seg: 10 }).rotateX(Math.PI / 2));
      for (let k = 0; k < 6; k++) cal.add(box(0.26, 0.008, 0.004, 'metal_preto', { y: 0.22 + k * 0.025, z: zf + fz * 0.004 }));
      cal.add(decal(0.36, 0.2, pareSeguroTex(), { y: 1.22, z: zf + fz * 0.005, ry }));
      cal.add(decal(0.16, 0.16, prohibitionTex('celular', 'PROIBIDO USAR CELULAR'), { x: -0.08, y: 0.95, z: zf + fz * 0.005, ry }));
      cal.add(decal(0.16, 0.16, prohibitionTex('motor', 'DESLIGUE O MOTOR'), { x: 0.1, y: 0.95, z: zf + fz * 0.005, ry }));
    }
  }
  cal.position.set(-2.05, 0, 0.15); g.add(cal);
  ctx.collider(g, 0.44, 1.5, 0.36, -2.05, 0.75, 0.15);
  // lixeira de polietileno com tampa basculante
  const bin = group('lixeira');
  const binGlb = assetPart('ilha', 'lixeira', (n) => (n === 'lixeira_cinza' ? M('lixeira_cinza') : pumpMats()(n)));
  if (binGlb) bin.add(binGlb);
  else bin.add(lathe([[0, 0], [0.15, 0], [0.155, 0.02], [0.17, 0.6], [0.175, 0.62], [0, 0.62]], M('lixeira_cinza'), { seg: 24 }));
  if (!binGlb) {
    bin.add(cyl(0.185, 0.18, 0.06, 'plastico_preto', { y: 0.65 }));
    bin.add(box(0.2, 0.012, 0.14, 'plastico_preto', { y: 0.685, z: 0.03 }));
  }
  bin.position.set(-1.45, 0, -0.32); g.add(bin);
  // banquinho do frentista
  const st = group('banquinho');
  // fotos 02/06: o frentista senta num cilindro cinza (Blender: blender/ilha.py)
  const stGlb = assetPart('ilha', 'banquinho', pumpMats());
  if (stGlb) st.add(stGlb);
  else {
    st.add(cyl(0.17, 0.165, 0.05, new THREE.MeshStandardMaterial({ color: 0x1f2022, roughness: 0.55 }), { y: 0.47, seg: 24 }));
    st.add(cyl(0.155, 0.155, 0.02, 'metal_preto', { y: 0.435, seg: 24 }));
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      st.add(tube([[Math.cos(a) * 0.12, 0.43, Math.sin(a) * 0.12], [Math.cos(a) * 0.17, 0.0, Math.sin(a) * 0.17]], 0.011, 'cromado', { seg: 2, radial: 8 }));
      st.add(cyl(0.016, 0.016, 0.015, 'plastico_preto', { x: Math.cos(a) * 0.17, y: 0.007, z: Math.sin(a) * 0.17, seg: 8 }));
    }
    const ringT = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.008, 6, 28), M('cromado')); ringT.rotation.x = Math.PI / 2; ringT.position.y = 0.17; st.add(ringT);
  }
  st.position.set(-2.5, -0.2, -0.45); g.add(st);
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
  // matriz de LEDs: grade escura fina sobre os dígitos (pixels do módulo)
  c.fillStyle = 'rgba(0,0,0,0.1)';
  for (let x = 0; x < W; x += 4) c.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
  dt.texture.needsUpdate = true;
}
function totemLabelTex(lines, color = G.SHELL_RED, bg = '#ffffff') {
  return signTexture('totem_' + lines.join('_'), 512, 256, (c, W, H) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'middle';
    lines.forEach((t, i) => { c.font = `600 ${H * 0.3}px ${SIGN_FONT}`; fitText(c, t, 26, H * (lines.length === 1 ? 0.5 : 0.32 + i * 0.38), W - 40, H * 0.3, SIGN_FONT, '600'); });
  });
}
// moldura de módulo LED: aro preto boleado rente à face (sem vidro: mantém a legibilidade)
function ledFrame(g, x, y, z, s, w, h) {
  const t = 0.022;
  const fm = M('plastico_preto');
  for (const [fx, fy, fw, fh] of [[0, h / 2 + t / 2, w + 2 * t, t], [0, -h / 2 - t / 2, w + 2 * t, t], [-w / 2 - t / 2, 0, t, h], [w / 2 + t / 2, 0, t, h]]) g.add(rbox(fw, fh, 0.012, 0.003, fm, { x: x + fx, y: y + fy, z: z + s * 0.004, shadow: false }));
}
export function totem(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('totem');
  const base = 0.45;
  // estrutura modelada no Blender (blender/letreiros.py): ACM com juntas reais, perfis de
  // alumínio com canal, tampa e molduras dos visores de LED. Gráficos e LEDs seguem aqui.
  const glb = assetPart('letreiros', 'totem_corpo', pumpMats());
  let body;
  if (glb) {
    g.add(glb);
    body = ctx.collider(g, w, h - base, dd, 0, base + (h - base) / 2, 0);
    ctx.interact(glb, { label: 'Totem — ver/editar preços', icon: '💲', action: () => ctx.services.ui?.openPrices() });
  } else {
    body = boxB(w, h - base, dd, 'acm_branco', { y: base });
    g.add(ctx.collide(body));
  }
  // Layout pelas fotos 06/09 e pela foto do proprietário (19/12): a caixa da concha ocupa ~45 %
  // de cima; abaixo, Gasolina Comum (em cima) e Diesel S-10 (embaixo) — ordem e preços informados
  // pelo proprietário —, faixa vermelha Shell V-Power e painel Shell Box. Alturas = blender/letreiros.py.
  const Y = { concha: 4.1, nome: 3.16, linhas: [2.70, 2.24], vpower: 1.74, box: 1.23, juntas: [2.95, 2.47, 2.00, 1.47, 0.97] };
  // concha no topo (caixa luminosa): face branca + Pecten em RELEVO nos dois lados
  const pm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 0.5, emissive: 0xffffff, emissiveIntensity: 0.1 });
  pm.userData.nightGlow = 0.8;
  for (const s of [-1, 1]) {
    const p = plane(w * 0.92, 1.6, pm, { y: 4.15, z: s * (dd / 2 + 0.003), ry: s > 0 ? 0 : Math.PI }); g.add(p);
    const emb = pectenEmblem(w * 0.66);
    emb.position.set(0, Y.concha, s * (dd / 2 + 0.004)); emb.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(emb);
  }
  // painel com nome (desbotado na foto — estimado)
  const nameT = totemLabelTex(['Posto Premium'], '#b7b7b7');
  const rows = [
    { y: Y.linhas[0], label: ['Gasolina', 'Comum'], fuel: 'gasolina_comum' },
    { y: Y.linhas[1], label: ['Diesel S-10', 'Aditivado'], fuel: 'diesel_s10' },
  ];
  const leds = [];
  for (const s of [-1, 1]) {
    const z = s * (dd / 2 + 0.004), ry = s > 0 ? 0 : Math.PI, sx = s;
    g.add(decal(w * 0.9, 0.3, nameT, { y: Y.nome, z, ry }));
    for (const r of rows) {
      g.add(decal(w * 0.46, 0.4, totemLabelTex(r.label), { x: -sx * w * 0.24, y: r.y, z, ry }));
      const dt = dynamicTexture(256, 128);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.42, 0.36), new THREE.MeshStandardMaterial({ map: dt.texture, emissive: 0xffffff, emissiveMap: dt.texture, emissiveIntensity: 0.9 }));
      led.position.set(sx * w * 0.23, r.y, z); led.rotation.y = ry;
      g.add(led);
      if (!glb) ledFrame(g, sx * w * 0.23, r.y, z, s, w * 0.42, 0.36);
      leds.push({ dt, fuel: r.fuel });
    }
    // faixa vermelha Shell V-Power
    const vp = signTexture('totem_vp', 512, 160, (c, W, H) => { c.fillStyle = G.SHELL_RED; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${H * 0.28}px ${SIGN_FONT}`; c.fillText('Shell', W * 0.42, H * 0.32); c.font = `700 ${H * 0.42}px ${SIGN_FONT}`; c.fillText('V-Power', W * 0.48, H * 0.7); });
    g.add(decal(w * 0.92, 0.46, vp, { y: Y.vpower, z, ry }));
    // painel Shell Box (app de pagamento): fundo branco, letras azul-escuras
    const sb = signTexture('totem_shellbox', 512, 160, (c, W, H) => {
      c.fillStyle = '#fbfbf9'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#1b2f6b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${H * 0.46}px ${SIGN_FONT}`;
      c.fillText('Shell Box', W * 0.47, H * 0.55);
      c.fillStyle = G.SHELL_RED; c.beginPath(); c.arc(W * 0.88, H * 0.3, H * 0.1, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff'; c.font = `700 ${H * 0.13}px ${SIGN_FONT}`; c.fillText('P', W * 0.88, H * 0.31);
    });
    g.add(decal(w * 0.92, 0.46, sb, { y: Y.box, z, ry }));
    // juntas de sombra entre os painéis de ACM (faixas horizontais escuras)
    if (!glb) for (const yj of Y.juntas) g.add(box(w - 0.02, 0.008, 0.004, new THREE.MeshStandardMaterial({ color: 0x8b8e90, roughness: 0.7 }), { y: yj, z: z - s * 0.0015, shadow: false }));
  }
  // frisos laterais cinza
  if (!glb) for (const sx of [-1, 1]) g.add(boxB(0.05, h - base, dd + 0.02, 'aluminio', { x: sx * (w / 2), y: base }));
  const refresh = () => { for (const l of leds) ledPriceTex(l.dt, (FUELS.find((f) => f.id === l.fuel) || FUELS[0]).preco); };
  refresh();
  g.userData.nightMaterials = [pm];
  // as faces luminosas iluminam o entorno (área do tamanho da face, só à noite)
  for (const s of [-1, 1]) {
    const al = new THREE.RectAreaLight(0xf4f6ff, 0, w * 0.9, 3.6);
    al.position.set(0, 2.9, s * (dd / 2 + 0.05)); al.rotation.y = s > 0 ? Math.PI : 0; al.rotateX(-0.25);
    g.add(al);
    ctx.addRoomLight('totem', al).userData = { nightOnly: true, intensity: 1.6, dayFactor: 0 };
  }
  ctx.api[d.id] = { refresh };
  if (!glb) ctx.interact(body, { label: 'Totem — ver/editar preços', icon: '💲', action: () => ctx.services.ui?.openPrices() });
  return g;
}

// Calibrador de pneus de coluna colado ao totem (foto do proprietário de 19/12). Blender:
// blender/calibrador.py (coluna, porta, venezianas, cabeçote envidraçado, teclas, mangueira espiral).
// Aqui: acrílico fumê transparente, LCD aceso com a pressão e adesivo "CALIBRADOR".
export function calibrador_coluna(d, ctx) {
  const g = group('calibrador_coluna');
  const lcd = dynamicTexture(256, 96);
  const drawLcd = (psi = 32) => {
    const c = lcd.ctx; c.fillStyle = '#0b1f10'; c.fillRect(0, 0, 256, 96);
    c.fillStyle = '#7dff9a'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.font = `700 64px ${SIGN_FONT}`;
    c.fillText(String(psi), 170, 52); c.font = `600 26px ${SIGN_FONT}`; c.textAlign = 'left'; c.fillText('PSI', 180, 62);
    lcd.texture.needsUpdate = true;
  };
  drawLcd();
  const mats = (n) => {
    if (n === 'cal_vidro') return new THREE.MeshPhysicalMaterial({ color: 0x3a4650, roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false });
    if (n === 'cal_lcd') return new THREE.MeshStandardMaterial({ map: lcd.texture, emissive: 0xffffff, emissiveMap: lcd.texture, emissiveIntensity: 0.8 });
    return null;   // demais: materiais do próprio GLB
  };
  const glb = assetPart('calib', 'calibrador', mats);
  const { w, h, d: dd } = d.dims;
  if (glb) g.add(glb);
  else {
    g.add(rbox(0.38, 1.5, 0.26, 0.012, 'metal_branco', { y: 0.762 }));
    g.add(rbox(w, 0.46, dd, 0.03, 'metal_branco', { y: 1.742 }));
  }
  const tex = signTexture('calibrador_adesivo', 256, 72, (c, W, H) => {
    c.fillStyle = '#fbce07'; c.fillRect(0, 0, W, H); c.fillStyle = G.SHELL_RED; c.fillRect(0, H - 10, W, 10);
    c.fillStyle = '#1a1a1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${H * 0.42}px ${SIGN_FONT}`; c.fillText('CALIBRADOR', W / 2, H * 0.45);
  });
  // adesivo na porta da coluna (acima da fechadura), com espessura de vinil
  g.add(decal(0.26, 0.073, tex, { y: 1.22, z: 0.1309, plate: 0.0008, plateColor: 0xfbce07 }));
  ctx.collider(g, w, h, dd, 0, h / 2, 0);
  ctx.interact(glb || g.children[0], { label: 'Calibrador de pneus', icon: '🛞', action: () => ctx.services.ui?.toast('Calibrador: pressão ajustada para 32 PSI.') });
  ctx.api[d.id] = { mostrar: drawLcd };
  return g;
}

export function painel_precos(d, ctx) {
  const { w, h, d: dd } = d.dims;
  const g = group('painel_precos');
  const glb = assetPart('letreiros', 'painel_corpo', pumpMats());   // Blender: corpo, moldura e parafusos
  let body;
  if (glb) { g.add(glb); body = glb; ctx.collider(g, w, h, dd, 0, 0.45 + h / 2, 0); } else { body = boxB(w, h, dd, 'acm_branco', { y: 0.45 }); g.add(ctx.collide(body)); }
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
    // moldura em perfil de alumínio (dentro da face) + vidro de proteção
    const fw = w * 0.94, fh = h * 0.94, t = 0.03, zf = s * (dd / 2 + 0.0065), yc = 0.45 + h / 2;
    if (!glb) for (const [fx, fy, a, b] of [[0, fh / 2 - t / 2, fw, t], [0, -fh / 2 + t / 2, fw, t], [-fw / 2 + t / 2, 0, t, fh], [fw / 2 - t / 2, 0, t, fh]]) g.add(rbox(a, b, 0.006, 0.002, 'aluminio', { x: fx, y: yc + fy, z: zf, shadow: false }));
    g.userData.nightMaterials = [...(g.userData.nightMaterials || []), p.material];
  }
  for (const s of [-1, 1]) {
    const al = new THREE.RectAreaLight(0xf8f8ff, 0, w * 0.9, h * 0.9);
    al.position.set(0, 0.45 + h / 2, s * (dd / 2 + 0.05)); al.rotation.y = s > 0 ? Math.PI : 0; al.rotateX(-0.2);
    g.add(al);
    ctx.addRoomLight('painel_precos', al).userData = { nightOnly: true, intensity: 1.3, dayFactor: 0 };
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
