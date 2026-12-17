// =============================================================================
// emblem.js — Pecten Shell em RELEVO (geometria real, não textura em plano).
// Camadas (de trás para frente), todas com a silhueta vetorial de core/pecten.js:
//   1. corpo vermelho extrudado com chanfro (borda vermelha visível em volta)
//   2. campo amarelo levemente acima da borda
//   3. 7 ranhuras vermelhas embutidas no campo (vales)
//   4. 8 gomos amarelos elevados e chanfrados (as "costelas" da concha)
// Material acrílico (clearcoat) com emissivo que acende à noite (nightGlow).
// =============================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pectenOutline, pectenGrooves, pectenRibs, clipHalf, sideOf, RIM } from '../core/pecten.js';

const RED = 0xdd1d21, YELLOW = 0xfbce07;
const matCache = new Map();
function acrylic(hex, glow) {
  const k = hex + ':' + glow;
  if (matCache.has(k)) return matCache.get(k);
  const m = new THREE.MeshPhysicalMaterial({
    color: hex, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18,
    emissive: hex, emissiveIntensity: 0.06,
  });
  m.userData.nightGlow = glow;
  matCache.set(k, m);
  return m;
}

const toShape = (pts, s) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * s, -y * s)));

function extr(pts, s, depth, z, bevel = 0, bevelSeg = 2) {
  const geo = new THREE.ExtrudeGeometry(toShape(pts, s), {
    depth, steps: 1, curveSegments: 4,
    bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: bevelSeg,
  });
  geo.translate(0, 0, z + (bevel > 0 ? bevel : 0));
  return geo;
}

// Interseção do campo amarelo com uma ranhura (polígono convexo)
function clipToConvex(subject, clip) {
  const cx = clip.reduce((a, p) => a + p[0], 0) / clip.length, cy = clip.reduce((a, p) => a + p[1], 0) / clip.length;
  let poly = subject;
  for (let i = 0; i < clip.length && poly.length; i++) {
    const f = sideOf(clip[i], clip[(i + 1) % clip.length]);
    const sgn = f([cx, cy]) >= 0 ? 1 : -1;
    poly = clipHalf(poly, (v) => sgn * f(v));
  }
  return poly;
}

/**
 * Emblema Pecten 3D. `height` em metros (altura total do símbolo).
 * A frente fica voltada para +Z, base apoiada em z = 0, centrado em x/y.
 * Retorna um Group com 2 malhas (vermelho, amarelo) — 2 draw calls.
 */
export function pectenEmblem(height, { depth = null, glow = 1.1 } = {}) {
  const s = height / 100;
  const d0 = depth ?? height * 0.045;            // espessura do corpo vermelho
  const bv = height * 0.009;                     // chanfro do corpo
  const zRim = d0 + 2 * bv;                      // face frontal da borda
  const zField = zRim + height * 0.004;          // face do campo amarelo
  const ribH = height * 0.011, ribBv = height * 0.0055;

  const field = pectenOutline(RIM, 56);
  const red = [extr(pectenOutline(0, 72), s, d0, 0, bv, 3)];
  const yellow = [extr(field, s, height * 0.006, zField - height * 0.006)];
  for (const g of pectenGrooves()) {
    const poly = clipToConvex(field, g);
    if (poly.length >= 3) red.push(extr(poly, s, height * 0.0015, zField));
  }
  for (const r of pectenRibs(0.15)) yellow.push(extr(r, s, ribH - 2 * ribBv, zField, ribBv, 3));

  const grp = new THREE.Group();
  grp.name = 'pecten_emblema';
  for (const [geos, hex] of [[red, RED], [yellow, YELLOW]]) {
    const geo = mergeGeometries(geos.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
    geos.forEach((g) => g.dispose());
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, acrylic(hex, glow));
    m.castShadow = true; m.receiveShadow = true;
    grp.add(m);
  }
  grp.userData.depth = zField + ribH;
  return grp;
}
