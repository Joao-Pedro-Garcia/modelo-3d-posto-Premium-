// =============================================================================
// helpers.js — primitivas de modelagem com convenções do projeto (metros, Y para
// cima). Todas as peças recebem sombras e podem ser registradas como colisores.
// =============================================================================
import * as THREE from 'three';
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
  const g = cached(`b${w.toFixed(4)}_${h.toFixed(4)}_${d.toFixed(4)}`, () => new THREE.BoxGeometry(w, h, d));
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow; mesh.receiveShadow = receive;
  if (name) mesh.name = name;
  return mesh;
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
export function decal(w, h, texture, { x = 0, y = 0, z = 0, ry = 0, emissive = 0, transparent = false, rough = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: texture, roughness: rough, transparent, emissive: emissive ? 0xffffff : 0x000000, emissiveMap: emissive ? texture : null, emissiveIntensity: emissive });
  const mesh = plane(w, h, m, { x, y, z, ry });
  mesh.receiveShadow = true;
  return mesh;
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
