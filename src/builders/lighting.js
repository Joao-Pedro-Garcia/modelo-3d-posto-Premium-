// =============================================================================
// lighting.js — luz do sol (sombras), céu físico (Preetham), luz hemisférica,
// estrelas/lua para a noite. O sistema TimeOfDay controla estes objetos.
// =============================================================================
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { group } from './helpers.js';

export function iluminacao(d, ctx) {
  const g = group('iluminacao');
  const sky = new Sky();
  sky.scale.setScalar(2400);
  sky.material.uniforms.turbidity.value = 4;
  sky.material.uniforms.rayleigh.value = 1.6;
  sky.material.uniforms.mieCoefficient.value = 0.004;
  sky.material.uniforms.mieDirectionalG.value = 0.82;
  sky.userData.noPick = true;
  g.add(sky);
  // sol com sombras cobrindo o terreno
  const sun = new THREE.DirectionalLight(0xfff3e0, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const cam = sun.shadow.camera;
  cam.left = -42; cam.right = 42; cam.top = 42; cam.bottom = -42; cam.near = 1; cam.far = 180;
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 3;
  sun.target.position.set(0, 0, -2);
  g.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x8a7f70, 0.9);
  g.add(hemi);
  // estrelas (noite)
  const n = 1500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), v = Math.random() * 0.48 + 0.02;
    const th = u * Math.PI * 2, ph = Math.acos(1 - v);
    pos.set([Math.sin(ph) * Math.cos(th) * 1500, Math.cos(ph) * 1500, Math.sin(ph) * Math.sin(th) * 1500], i * 3);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  stars.userData.noPick = true;
  g.add(stars);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf4f1e6, transparent: true, opacity: 0, fog: false }));
  moon.position.set(-600, 700, -900); moon.userData.noPick = true;
  g.add(moon);
  ctx.api[d.id] = { sky, sun, hemi, stars, moon };
  return g;
}
