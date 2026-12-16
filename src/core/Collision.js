// =============================================================================
// Collision.js — mundo de colisão simples e robusto baseado em caixas (AABB)
// calculadas a partir das malhas marcadas como colisoras. Suporta degraus,
// gravidade, portas (caixas dinâmicas) e superfícies caminháveis.
// =============================================================================
import * as THREE from 'three';

const tmpBox = new THREE.Box3();

export class CollisionWorld {
  constructor() {
    this.entries = []; // {mesh, box, elementId, dynamic}
  }
  add(mesh, elementId, { dynamic = false, walk = true } = {}) {
    const e = { mesh, box: new THREE.Box3(), elementId, dynamic, walk, enabled: true };
    mesh.userData.isCollider = true;
    this.entries.push(e);
    this.updateEntry(e);
    return e;
  }
  updateEntry(e) {
    e.mesh.updateWorldMatrix(true, false);
    if (!e.mesh.geometry.boundingBox) e.mesh.geometry.computeBoundingBox();
    e.box.copy(e.mesh.geometry.boundingBox).applyMatrix4(e.mesh.matrixWorld);
  }
  refreshElement(elementId) { for (const e of this.entries) if (e.elementId === elementId) this.updateEntry(e); }
  refreshDynamic() { for (const e of this.entries) if (e.dynamic) this.updateEntry(e); }
  removeElement(elementId) { this.entries = this.entries.filter((e) => e.elementId !== elementId); }

  // altura do chão sob (x,z) considerando degrau máximo a partir de y
  groundAt(x, z, y, radius = 0.25, step = 0.42) {
    let g = -Infinity;
    for (const e of this.entries) {
      if (!e.enabled || !e.walk) continue;
      const b = e.box;
      if (x < b.min.x - radius * 0.5 || x > b.max.x + radius * 0.5 || z < b.min.z - radius * 0.5 || z > b.max.z + radius * 0.5) continue;
      if (b.max.y <= y + step && b.max.y > g) g = b.max.y;
    }
    return g === -Infinity ? 0 : g;
  }

  // resolve movimento horizontal de um cilindro (pos = pés)
  moveCylinder(pos, delta, radius, height, step = 0.42) {
    const out = pos.clone();
    // separa eixos para deslizar em paredes
    for (const axis of ['x', 'z']) {
      out[axis] += delta[axis];
      for (const e of this.entries) {
        if (!e.enabled) continue;
        const b = e.box;
        if (b.max.y <= out.y + step || b.min.y >= out.y + height) continue; // abaixo do degrau ou acima da cabeça
        if (out.x + radius <= b.min.x || out.x - radius >= b.max.x || out.z + radius <= b.min.z || out.z - radius >= b.max.z) continue;
        // empurra para fora no eixo atual
        if (axis === 'x') {
          if (delta.x > 0) out.x = b.min.x - radius - 1e-4; else if (delta.x < 0) out.x = b.max.x + radius + 1e-4;
          else { const c = (b.min.x + b.max.x) / 2; out.x = out.x < c ? b.min.x - radius : b.max.x + radius; }
        } else {
          if (delta.z > 0) out.z = b.min.z - radius - 1e-4; else if (delta.z < 0) out.z = b.max.z + radius + 1e-4;
          else { const c = (b.min.z + b.max.z) / 2; out.z = out.z < c ? b.min.z - radius : b.max.z + radius; }
        }
      }
    }
    return out;
  }

  // teste de sobreposição (para câmera em 3ª pessoa)
  segmentHit(a, b, filter = null) {
    const ray = new THREE.Ray(a, b.clone().sub(a).normalize());
    const len = a.distanceTo(b);
    let best = len;
    const p = new THREE.Vector3();
    for (const e of this.entries) {
      if (!e.enabled) continue;
      if (filter && !filter(e)) continue;
      if (e.box.containsPoint(a)) continue;
      if (ray.intersectBox(e.box, p)) { const d = p.distanceTo(a); if (d < best) best = d; }
    }
    return best;
  }
}
export { tmpBox };
