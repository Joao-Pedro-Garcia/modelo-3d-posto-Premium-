// =============================================================================
// helpers.js — primitivas de modelagem com convenções do projeto (metros, Y para
// cima). Todas as peças recebem sombras e podem ser registradas como colisores.
// =============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M, Msized } from '../core/Materials.js';

const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

export function mat(m) { return typeof m === 'string' ? M(m) : m; }

// Caixa com UVs proporcionais ao tamanho real (texSize em metros)
export function box(w, h, d, material, { x = 0, y = 0, z = 0, texSize = null, shadow = true, receive = true, name } = {}) {
  let m = mat(material);
  if (texSize && typeof material === 'string') m = boxMaterials(material, w, h, d, texSize);
  const g = cached(`b${w.toFixed(4)}_${h.toFixed(4)}_${d.toFixed(4)}`, () => chamferBoxGeometry(w, h, d));
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow; mesh.receiveShadow = receive;
  if (name) mesh.name = name;
  return mesh;
}
// Caixa com arestas chanfradas (acabamento: nenhuma aresta fabricada "de navalha").
// O chanfro fica DENTRO das medidas — a caixa envolvente é idêntica à BoxGeometry —
// e as faces, grupos de material (ordem +x −x +y −y +z −z) e UVs seguem a convenção
// da BoxGeometry, para texturas e materiais por face continuarem iguais. Chanfro de
// 6 mm (até 15 % da menor medida); peças finas (< 1 cm) e grandes superfícies de
// piso/rua (> 6 m) continuam com caixa simples.
export function chamferBoxGeometry(w, h, d) {
  const mn = Math.min(w, h, d), mx = Math.max(w, h, d);
  if (mn < 0.01 || mx > 6) return new THREE.BoxGeometry(w, h, d);
  const r = Math.min(0.006, mn * 0.15);
  const H = [w / 2, h / 2, d / 2], D = [w, h, d];
  // convenção de UV da BoxGeometry por face: [eixo u, eixo v, udir, vdir]
  const FACES = [[0, +1, 2, 1, -1, -1], [0, -1, 2, 1, 1, -1], [1, +1, 0, 2, 1, 1], [1, -1, 0, 2, 1, -1], [2, +1, 0, 1, 1, -1], [2, -1, 0, 1, -1, -1]];
  const uvOf = (fi, p) => { const [, , u, v, ud, vd] = FACES[fi]; return [(p[u] * ud + D[u] / 2) / D[u], 1 - (p[v] * vd + D[v] / 2) / D[v]]; };
  const faceIndex = (axis, sign) => axis * 2 + (sign > 0 ? 0 : 1);
  const tris = [[], [], [], [], [], []];   // por grupo: [p0,p1,p2,n,fi]
  const pushTri = (fi, a, b, c, n) => {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) [b, c] = [c, b];
    tris[fi].push([a, b, c, n, fi]);
  };
  const quad = (fi, a, b, c, e, n) => { pushTri(fi, a, b, c, n); pushTri(fi, a, c, e, n); };
  const P = (ax, vals) => { const p = [0, 0, 0]; ax.forEach((a, i) => { p[a] = vals[i]; }); return p; };
  // 6 faces principais (encolhidas pelo chanfro)
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) {
    const [a1, a2] = [0, 1, 2].filter((k) => k !== ax);
    const e1 = H[a1] - r, e2 = H[a2] - r, n = [0, 0, 0]; n[ax] = s;
    const c = (u1, u2) => P([ax, a1, a2], [s * H[ax], u1, u2]);
    quad(faceIndex(ax, s), c(-e1, -e2), c(e1, -e2), c(e1, e2), c(-e1, e2), n);
  }
  // 12 tiras de chanfro nas arestas
  for (let ax = 0; ax < 3; ax++) {
    const [a1, a2] = [0, 1, 2].filter((k) => k !== ax);
    for (const s1 of [1, -1]) for (const s2 of [1, -1]) {
      const L = H[ax] - r, k = Math.SQRT1_2, n = [0, 0, 0]; n[a1] = s1 * k; n[a2] = s2 * k;
      const pA = (t) => P([ax, a1, a2], [t, s1 * H[a1], s2 * (H[a2] - r)]);
      const pB = (t) => P([ax, a1, a2], [t, s1 * (H[a1] - r), s2 * H[a2]]);
      quad(faceIndex(a1, s1), pA(-L), pA(L), pB(L), pB(-L), n);
    }
  }
  // 8 triângulos de canto
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    const k = 1 / Math.sqrt(3), n = [sx * k, sy * k, sz * k];
    pushTri(faceIndex(1, sy), [sx * (H[0] - r), sy * (H[1] - r), sz * H[2]], [sx * H[0], sy * (H[1] - r), sz * (H[2] - r)], [sx * (H[0] - r), sy * H[1], sz * (H[2] - r)], n);
  }
  const pos = [], nor = [], uv = [], geo = new THREE.BufferGeometry();
  let start = 0;
  tris.forEach((list, gi) => {
    for (const [a, b, c, n, fi] of list) for (const p of [a, b, c]) { pos.push(...p); nor.push(...n); uv.push(...uvOf(fi, p)); }
    if (list.length) geo.addGroup(start, list.length * 3, gi);
    start += list.length * 3;
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}
// materiais por face com repetição correta de textura
function boxMaterials(name, w, h, d, ts) {
  const sx = Msized(name, d, h, ts), sy = Msized(name, w, d, ts), sz = Msized(name, w, h, ts);
  return [sx, sx, sy, sy, sz, sz];
}

// Caixa posicionada pela BASE (y = base)
export function boxB(w, h, d, material, opts = {}) {
  const m = box(w, h, d, material, opts);
  m.position.y = (opts.y || 0) + h / 2;
  return m;
}

export function rbox(w, h, d, r, material, { x = 0, y = 0, z = 0, seg = 3, shadow = true } = {}) {
  const g = cached(`rb${w}_${h}_${d}_${r}_${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)));
  const mesh = new THREE.Mesh(g, mat(material));
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}

export function cyl(rt, rb, h, material, { x = 0, y = 0, z = 0, seg = 24, shadow = true, open = false } = {}) {
  const g = cached(`c${rt}_${rb}_${h}_${seg}_${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
  const mesh = new THREE.Mesh(g, mat(material));
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}

export function sphere(r, material, { x = 0, y = 0, z = 0, seg = 20, sx = 1, sy = 1, sz = 1, shadow = true } = {}) {
  const g = cached(`s${r}_${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.75 | 0)));
  const mesh = new THREE.Mesh(g, mat(material));
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}

// Plano (para placas/adesivos). Normal em +Z.
export function plane(w, h, material, { x = 0, y = 0, z = 0, ry = 0, rx = 0, shadow = false } = {}) {
  const g = cached(`p${w}_${h}`, () => new THREE.PlaneGeometry(w, h));
  const mesh = new THREE.Mesh(g, mat(material));
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, 0);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}

// Placa com textura de canvas
export function decal(w, h, texture, { x = 0, y = 0, z = 0, ry = 0, emissive = 0, transparent = false, rough = 0.5, plate = 0, plateColor = 0xf4f4f0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: texture, roughness: rough, transparent, emissive: emissive ? 0xffffff : 0x000000, emissiveMap: emissive ? texture : null, emissiveIntensity: emissive });
  const mesh = plane(w, h, m, { x, y, z, ry });
  mesh.receiveShadow = true;
  if (!plate) return mesh;
  // placa/folha com espessura: corpo atrás da arte (a face da frente fica no plano da arte)
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  mesh.position.set(0, 0, 0.0002); mesh.rotation.set(0, 0, 0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, plate), new THREE.MeshStandardMaterial({ color: plateColor, roughness: 0.6 }));
  body.position.z = -plate / 2; body.castShadow = true; body.receiveShadow = true;
  g.add(body, mesh);
  return g;
}

// Tubo ao longo de pontos
export function tube(points, r, material, { seg = 48, radial = 10, closed = false, shadow = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), closed, 'catmullrom', 0.5);
  const g = new THREE.TubeGeometry(curve, seg, r, radial, closed);
  const mesh = new THREE.Mesh(g, mat(material));
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}

// Sólido de revolução: perfil [[r,y],...]
export function lathe(profile, material, { seg = 32, x = 0, y = 0, z = 0, shadow = true } = {}) {
  const g = new THREE.LatheGeometry(profile.map(([r, yy]) => new THREE.Vector2(r, yy)), seg);
  const mesh = new THREE.Mesh(g, mat(material));
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}

// Loft de anéis elípticos ao longo de um eixo (formas orgânicas: corpo, membros,
// cabeça, calçados, bicos). sections: [[t, rx, rz, cx = 0, cz = 0, exp = 2], ...]
// t = posição ao longo do eixo; rx/rz = semieixos; cx/cz = deslocamento do
// centro; exp = expoente da superelipse (2 = elipse, >2 = mais "quadrado").
// Interpolação Catmull-Rom entre seções (sub anéis por trecho). axis: 'y'|'z'|'x'.
// UV: u ao redor (u = 0 no lado -X, 0,25 na frente +Z, 0,5 em +X, 0,75 atrás),
// v ao longo do eixo. Tampas fechadas nas extremidades.
export function loftGeo(sections, { radial = 16, sub = 3, axis = 'y', cap = true } = {}) {
  const S = sections.map((s) => [s[0], s[1], s[2], s[3] ?? 0, s[4] ?? 0, s[5] ?? 2]);
  const rings = [];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      rings.push(b.map((_, j) => (j === 5 ? b[5] + (c[5] - b[5]) * t : cr(a[j], b[j], c[j], d[j], t))));
    }
  }
  rings.push(S[S.length - 1]);
  const pos = [], uv = [], idx = [];
  const P = (t, x, z) => (axis === 'y' ? [x, t, z] : axis === 'z' ? [x, z, t] : [t, z, x]);
  const n = rings.length;
  rings.forEach((r, i) => {
    const [t, rx, rz, cx, cz, e] = r;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const c = -Math.cos(a), s = Math.sin(a);
      const x = cx + Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * Math.max(0, rx);
      const z = cz + Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * Math.max(0, rz);
      pos.push(...P(t, x, z)); uv.push(j / radial, i / (n - 1));
    }
  });
  const inc = rings[n - 1][0] > rings[0][0];
  const flip = axis === 'z' ? !inc : inc; // triângulos com a face para fora
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  if (cap) for (const [i, f] of [[0, flip], [n - 1, !flip]]) {
    const [t, , , cx, cz] = rings[i];
    const c0 = pos.length / 3; pos.push(...P(t, cx, cz)); uv.push(0.5, i ? 1 : 0);
    for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j; if (f) idx.push(c0, a + 1, a); else idx.push(c0, a, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function loft(sections, material, opts = {}) {
  const m = new THREE.Mesh(loftGeo(sections, opts), mat(material));
  m.castShadow = opts.shadow ?? true; m.receiveShadow = true;
  if (opts.x || opts.y || opts.z) m.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
  return m;
}

// Extrusão de perfil 2D (x,y) ao longo de Z com profundidade d
export function extrude(shapePts, depth, material, { bevel = 0, bevelSeg = 2, x = 0, y = 0, z = 0, holes = [], curveSeg = 12 } = {}) {
  const s = new THREE.Shape(shapePts.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevelSeg, curveSegments: curveSeg });
  g.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(g, mat(material));
  mesh.position.set(x, y, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

export function group(name, ...children) {
  const g = new THREE.Group();
  if (name) g.name = name;
  for (const c of children) if (c) g.add(c);
  return g;
}

// Parede com aberturas (portas/janelas) ao longo do eixo local X.
// openings: [{x0, x1, y0, y1}] em coordenadas locais (x a partir do início).
// Gera blocos de parede ao redor das aberturas (geometria real, sem "furos" falsos).
export function wallWithOpenings(len, height, thick, material, openings = [], { texSize = 1.2, materialIn = null } = {}) {
  const g = new THREE.Group();
  const ops = [...openings].sort((a, b) => a.x0 - b.x0);
  // Aberturas que se sobrepõem em x (ex.: porta + bandeira acima dela) formam uma
  // mesma "coluna": preenche-se só o que fica entre elas na vertical. Sem isso o
  // peitoril da bandeira (0 → y0) fechava a porta de baixo.
  const cols = [];
  for (const o of ops) {
    const c = cols[cols.length - 1];
    if (c && o.x0 < c.x1 - 0.001) { c.x1 = Math.max(c.x1, o.x1); c.items.push(o); }
    else cols.push({ x0: o.x0, x1: o.x1, items: [o] });
  }
  let cursor = 0;
  const add = (x0, x1, y0, y1) => {
    if (x1 - x0 < 0.001 || y1 - y0 < 0.001) return;
    const w = x1 - x0, h = y1 - y0;
    const mOut = boxMaterialsTwo(material, materialIn || material, w, h, thick, texSize);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), mOut);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    m.castShadow = true; m.receiveShadow = true;
    m.userData.wall = true;
    g.add(m);
  };
  for (const c of cols) {
    add(cursor, c.x0, 0, height);              // trecho cheio antes
    let yc = 0;
    for (const o of [...c.items].sort((a, b) => a.y0 - b.y0)) {
      add(c.x0, c.x1, yc, o.y0);               // peitoril / faixa entre aberturas
      yc = Math.max(yc, o.y1);
    }
    add(c.x0, c.x1, yc, height);               // verga
    cursor = c.x1;
  }
  add(cursor, len, 0, height);
  return g;
}
// face +Z = material externo, face -Z = material interno
function boxMaterialsTwo(outName, inName, w, h, d, ts) {
  const side = typeof outName === 'string' ? Msized(outName, d, h, ts) : outName;
  const top = typeof outName === 'string' ? Msized(outName, w, d, ts) : outName;
  const out = typeof outName === 'string' ? Msized(outName, w, h, ts) : outName;
  const inn = typeof inName === 'string' ? Msized(inName, w, h, ts) : inName;
  return [side, side, top, top, out, inn];
}

// Marca objeto (e filhos) como estático: economiza atualização de matrizes
export function freeze(obj) {
  obj.updateMatrixWorld(true);
  obj.traverse((o) => { o.matrixAutoUpdate = false; });
  return obj;
}

// Desativa sombras projetadas em peças pequenas (otimização)
export function noShadow(obj) { obj.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return obj; }

// Mescla as malhas rígidas de um grupo por material (menos chamadas de desenho).
// deep = true: achata toda a subárvore (peças sem articulação: mão, bico,
// calçado, cabeça); deep = false: só os filhos diretos (grupos articulados).
export function mergeChildren(root, { deep = false } = {}) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const by = new Map();
  const consider = (o) => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || o.userData.interact || o.userData.noMerge || Array.isArray(o.material)) return;
    (by.get(o.material) || by.set(o.material, []).get(o.material)).push(o);
  };
  if (deep) root.traverse((o) => { if (o !== root) consider(o); });
  else root.children.forEach(consider);
  for (const [m, list] of by) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {};
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      return g;
    });
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m);
    mesh.castShadow = list.some((o) => o.castShadow); mesh.receiveShadow = true;
    list.forEach((o) => o.parent.remove(o));
    root.add(mesh);
  }
  return root;
}
