// =============================================================================
// Context.js — contexto compartilhado pelos construtores: colisões, objetos
// interativos, luzes de ambiente, animações por quadro. Tudo é associado ao
// elemento em construção, para que possa ser removido/reconstruído isoladamente.
// =============================================================================
import * as THREE from 'three';
import { CollisionWorld } from './Collision.js';

export class BuildContext {
  constructor(scene) {
    this.scene = scene;
    this.collision = new CollisionWorld();
    this.interactables = [];     // {obj, elementId, label, action, icon}
    this.updaters = [];          // {elementId, fn(dt,t)}
    this.depois = [];            // idem, depois dos sistemas do quadro (mãos, mangueiras: seguem o que já se moveu)
    this.roomLights = [];        // {elementId, group, light, baseIntensity}
    this.pendingColliders = [];  // malhas a registrar após posicionamento
    this.current = null;
    this.services = {};          // sistemas (fueling, shop, doors...) injetados depois
    this.api = {};               // objetos expostos (bombas, carros...) por id
  }
  beginElement(id) { this.current = id; this.pendingColliders = []; }
  endElement(obj) {
    if (obj) {
      obj.updateMatrixWorld(true);
      for (const p of this.pendingColliders) this.collision.add(p.mesh, this.current, p.opts);
    }
    this.pendingColliders = [];
    this.current = null;
  }
  // marca malha como colisor (opcional: dynamic para portas, walk=false para não servir de piso)
  collide(mesh, opts = {}) { this.pendingColliders.push({ mesh, opts }); return mesh; }
  // colisor invisível (caixa) — local ao objeto pai
  collider(parent, w, h, d, x, y, z, opts = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(x, y, z);
    m.userData.noPick = true;
    parent.add(m);
    return this.collide(m, opts);
  }
  interact(obj, spec) {
    const e = { obj, elementId: this.current, ...spec };
    obj.userData.interact = e;
    this.interactables.push(e);
    return e;
  }
  onUpdate(fn) { this.updaters.push({ elementId: this.current, fn }); }
  onDepois(fn) { this.depois.push({ elementId: this.current, fn }); }
  updateDepois(dt) { for (const u of this.depois) u.fn(dt); }
  addRoomLight(group, light) {
    this.roomLights.push({ elementId: this.current, group, light, base: light.intensity });
    return light;
  }
  removeElement(id) {
    this.collision.removeElement(id);
    this.interactables = this.interactables.filter((e) => e.elementId !== id);
    this.updaters = this.updaters.filter((u) => u.elementId !== id);
    this.depois = this.depois.filter((u) => u.elementId !== id);
    this.roomLights = this.roomLights.filter((l) => l.elementId !== id);
    delete this.api[id];
  }
  elementMoved(id) { this.collision.refreshElement(id); }
  update(dt, t) { for (const u of this.updaters) u.fn(dt, t); }
}
