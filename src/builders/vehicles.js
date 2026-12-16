// =============================================================================
// vehicles.js — veículos esportivos procedurais (CRIAÇÃO AUTORIZADA).
// Modelos genéricos, sem marca: carroceria gerada por "loft" de seções
// transversais (superelipses) ao longo do comprimento. Frente = +X local.
// Lado da portinhola de combustível = +Z local (voltado para a bomba).
// =============================================================================
import * as THREE from 'three';
import { box, cyl, group, sphere, tube, rbox, plane } from './helpers.js';
import { M, carPaint, emissiveFor } from '../core/Materials.js';
import { signTexture, BOLD_FONT } from '../core/Textures.js';

// Perfis: [t (0=traseira..1=frente), meia-largura, y inferior, y superior (capô/teto)]
const MODELS = {
  gt: {
    L: 4.62, W: 1.95, wb: 2.75, rWheel: 0.34, track: 0.83, spoiler: false,
    body: [[0, 0.86, 0.32, 0.8], [0.04, 0.93, 0.24, 0.88], [0.15, 0.97, 0.2, 0.9], [0.3, 0.97, 0.2, 0.86], [0.5, 0.95, 0.2, 0.84], [0.7, 0.96, 0.2, 0.8], [0.85, 0.94, 0.2, 0.74], [0.95, 0.86, 0.22, 0.64], [1, 0.7, 0.3, 0.5]],
    cabin: [[0.12, 0.72, 0.9], [0.24, 0.76, 1.24], [0.45, 0.78, 1.3], [0.58, 0.77, 1.24], [0.72, 0.7, 0.84]],
  },
  super: {
    L: 4.55, W: 2.03, wb: 2.7, rWheel: 0.35, track: 0.87, spoiler: true,
    body: [[0, 0.9, 0.3, 0.86], [0.05, 0.98, 0.18, 0.92], [0.2, 1.0, 0.16, 0.9], [0.35, 0.99, 0.16, 0.84], [0.55, 0.95, 0.16, 0.76], [0.72, 0.96, 0.16, 0.7], [0.88, 0.92, 0.16, 0.6], [0.96, 0.82, 0.18, 0.5], [1, 0.66, 0.26, 0.4]],
    cabin: [[0.18, 0.62, 0.88], [0.32, 0.7, 1.12], [0.48, 0.72, 1.15], [0.62, 0.68, 0.98], [0.76, 0.6, 0.72]],
  },
  hot: {
    L: 4.25, W: 1.85, wb: 2.62, rWheel: 0.32, track: 0.79, spoiler: true,
    body: [[0, 0.84, 0.32, 0.9], [0.04, 0.9, 0.24, 0.94], [0.15, 0.92, 0.22, 0.92], [0.35, 0.92, 0.22, 0.9], [0.6, 0.91, 0.22, 0.88], [0.78, 0.91, 0.22, 0.84], [0.9, 0.88, 0.24, 0.78], [0.97, 0.8, 0.26, 0.68], [1, 0.68, 0.32, 0.56]],
    cabin: [[0.06, 0.72, 1.0], [0.12, 0.76, 1.36], [0.5, 0.77, 1.42], [0.62, 0.75, 1.34], [0.78, 0.7, 0.92]],
  },
};
function interp(prof, t) {
  if (t <= prof[0][0]) return prof[0].slice(1);
  for (let i = 1; i < prof.length; i++) {
    if (t <= prof[i][0]) {
      const a = prof[i - 1], b = prof[i], k = (t - a[0]) / (b[0] - a[0]);
      const s = k * k * (3 - 2 * k);
      return a.slice(1).map((v, j) => v + (b[j + 1] - v) * s);
    }
  }
  return prof[prof.length - 1].slice(1);
}
// loft de superelipses: section(t) -> [hw, y0, y1]; retorna BufferGeometry
function loft(L, t0, t1, section, { nS = 48, nR = 28, exp = 3.2, bottomFlat = true, xOff = 0 } = {}) {
  const pos = [], idx = [], uv = [];
  for (let i = 0; i <= nS; i++) {
    const t = t0 + (t1 - t0) * (i / nS);
    const [hw, y0, y1] = section(t);
    const x = -L / 2 + t * L + xOff;
    const cy = (y0 + y1) / 2, ry = (y1 - y0) / 2;
    for (let j = 0; j <= nR; j++) {
      const a = (j / nR) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      let yy = Math.sign(s) * Math.pow(Math.abs(s), 2 / exp) * ry + cy;
      if (bottomFlat && s < 0) yy = cy - ry * Math.pow(Math.abs(s), 0.35);
      const zz = Math.sign(c) * Math.pow(Math.abs(c), 2 / exp) * hw;
      pos.push(x, yy, zz); uv.push(i / nS, j / nR);
    }
  }
  for (let i = 0; i < nS; i++) for (let j = 0; j < nR; j++) {
    const a = i * (nR + 1) + j, b = a + nR + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  // tampas
  const capStart = pos.length / 3;
  for (const [i, flip] of [[0, true], [nS, false]]) {
    const c0 = pos.length / 3;
    let sx = 0, sy = 0, sz = 0;
    for (let j = 0; j <= nR; j++) { const k = (i * (nR + 1) + j) * 3; sx += pos[k]; sy += pos[k + 1]; sz += pos[k + 2]; }
    pos.push(sx / (nR + 1), sy / (nR + 1), sz / (nR + 1)); uv.push(0.5, 0.5);
    for (let j = 0; j < nR; j++) { const a = i * (nR + 1) + j; flip ? idx.push(c0, a, a + 1) : idx.push(c0, a + 1, a); }
  }
  void capStart;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const tireMat = () => M('borracha');
function wheel(r, width, rimColor = 0x2b2d30, caliperColor = 0xd61f1f) {
  const g = group('roda');
  const tire = new THREE.Mesh(new THREE.TorusGeometry(r - 0.075, 0.085, 14, 32), tireMat());
  tire.scale.set(1, 1, width / 0.17); tire.castShadow = true; g.add(tire);
  const rimM = new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.9, roughness: 0.25 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.1, r - 0.1, width * 0.9, 28, 1, true), rimM);
  barrel.rotation.x = Math.PI / 2; g.add(barrel);
  // raios (5 duplos)
  for (let i = 0; i < 10; i++) {
    const sp = box(0.03, r - 0.13, 0.025, rimM, { y: 0 });
    sp.geometry = sp.geometry; sp.position.set(0, 0, width * 0.38);
    const piv = group(); piv.rotation.z = (i / 10) * Math.PI * 2 + (i % 2) * 0.12; sp.position.y = (r - 0.13) / 2; piv.add(sp); g.add(piv);
  }
  g.add(cyl(0.06, 0.06, 0.04, rimM, { z: width * 0.38 }).rotateX(Math.PI / 2));
  // disco de freio ventilado e pinça
  const disc = cyl(r - 0.14, r - 0.14, 0.03, new THREE.MeshStandardMaterial({ color: 0x8a8d90, metalness: 0.9, roughness: 0.45 }), { z: width * 0.05 }); disc.rotation.x = Math.PI / 2; g.add(disc);
  const cal = rbox(0.1, 0.16, 0.06, 0.02, new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.35 }), { x: -(r - 0.2), y: 0.04, z: width * 0.15 }); g.add(cal);
  return g;
}

export function veiculo(d, ctx) {
  const spec = MODELS[d.dims.modelo] || MODELS.gt;
  const { L, W, wb, rWheel, track } = spec;
  const g = group('veiculo');
  const paint = carPaint(d.dims.cor ?? 0xc00000, { metallic: d.dims.cor !== 0xe8e9ea });
  const hwMax = W / 2;
  // ---------------- carroceria
  const bodyGeo = loft(L, 0, 1, (t) => { const [hw, y0, y1] = interp(spec.body, t); return [hw * hwMax, y0, y1]; }, { nS: 64, nR: 32, exp: 3.6 });
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  // ---------------- cabine (vidros) + teto pintado
  const c0 = spec.cabin[0][0], c1 = spec.cabin[spec.cabin.length - 1][0];
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x06080b, metalness: 0.3, roughness: 0.04, transparent: true, opacity: 0.9, envMapIntensity: 2.2, clearcoat: 1 });
  const cabSec = (t) => { const [hw, y1] = interp(spec.cabin, t); const [, , by] = interp(spec.body, t); return [hw * hwMax, by - 0.12, y1]; };
  const cab = new THREE.Mesh(loft(L, c0, c1, cabSec, { nS: 40, nR: 28, exp: 2.6, bottomFlat: true }), glassM);
  cab.castShadow = true; g.add(cab);
  const roofSec = (t) => { const [hw, y1, y0b] = cabSec(t); void y0b; return [hw * 0.82, y1 - 0.02 - 0.0, y1 + 0.012]; };
  const rt0 = c0 + (c1 - c0) * 0.22, rt1 = c0 + (c1 - c0) * 0.72;
  const roof = new THREE.Mesh(loft(L, rt0, rt1, (t) => { const [hw, , y1] = cabSec(t); return [hw * 0.86, y1 - 0.05, y1 + 0.006]; }, { nS: 24, nR: 20, exp: 3 }), paint);
  roof.castShadow = true; g.add(roof);
  void roofSec;
  // colunas A (pintadas)
  for (const s of [-1, 1]) {
    const tA = c0 + (c1 - c0) * 0.86, [hwA, yA] = interp(spec.cabin, tA);
    const [, , by] = interp(spec.body, c1);
    g.add(tube([[-L / 2 + c1 * L, by, s * interp(spec.cabin, c1)[0] * hwMax], [-L / 2 + tA * L, yA, s * hwA * hwMax * 0.98], [-L / 2 + rt1 * L, interp(spec.cabin, rt1)[1], s * interp(spec.cabin, rt1)[0] * hwMax * 0.9]], 0.025, paint, { seg: 12, radial: 6 }));
  }
  // ---------------- caixas de roda (escuras) e rodas
  const archM = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9, side: THREE.DoubleSide });
  const wheels = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * wb / 2 + (sx > 0 ? 0.02 : -0.05);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(rWheel + 0.05, rWheel + 0.05, 0.34, 24, 1, true, 0, Math.PI), archM);
    arch.rotation.set(Math.PI / 2, 0, Math.PI / 2); arch.rotation.order = 'YXZ'; arch.rotation.set(-Math.PI / 2, 0, 0); arch.rotateY(0);
    arch.position.set(x, rWheel, sz * (hwMax - 0.16));
    const archG = group('caixa_roda'); archG.add(arch); g.add(archG);
    const wh = wheel(rWheel, 0.25, d.dims.cor === 0x0d0f12 ? 0x9a9da1 : 0x2b2d30, d.dims.modelo === 'super' ? 0xf2c200 : 0xd61f1f);
    wh.position.set(x, rWheel, sz * track);
    if (sz < 0) wh.rotation.y = Math.PI;
    g.add(wh); wheels.push(wh);
  }
  // ---------------- faróis, lanternas, grade, retrovisores, escapamentos
  const front = L / 2, rear = -L / 2;
  const [fhw, , fTop] = interp(spec.body, 0.97);
  const headM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 0.0, roughness: 0.1, metalness: 0.4 });
  headM.userData.nightGlow = 3;
  const tailM = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 0.25, roughness: 0.2 });
  for (const s of [-1, 1]) {
    const hl = rbox(0.16, 0.06, 0.32, 0.02, headM, { x: front - 0.16, y: fTop - 0.1, z: s * fhw * hwMax * 0.72 });
    hl.rotation.y = s * 0.35; g.add(hl);
    g.add(box(0.06, 0.012, 0.28, emissiveFor('drl', 0xeaf4ff, 2.5), { x: front - 0.14, y: fTop - 0.15, z: s * fhw * hwMax * 0.72 }));
  }
  const [rhw, , rTop] = interp(spec.body, 0.02);
  g.add(box(0.05, 0.05, rhw * hwMax * 1.8, tailM, { x: rear + 0.06, y: rTop - 0.12 }));
  for (const s of [-1, 1]) g.add(rbox(0.06, 0.08, 0.36, 0.02, tailM, { x: rear + 0.07, y: rTop - 0.12, z: s * rhw * hwMax * 0.68 }));
  // grade/entrada de ar
  g.add(rbox(0.06, 0.16, fhw * hwMax * 1.1, 0.03, new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.6 }), { x: front - 0.02, y: 0.36 }));
  // difusor e escapamentos
  g.add(box(0.2, 0.1, rhw * hwMax * 1.5, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 }), { x: rear + 0.12, y: 0.3 }));
  for (const s of [-1, 1]) for (const k of [0, 1]) { const ex = cyl(0.045, 0.045, 0.12, 'cromado', { x: rear + 0.03, y: 0.3, z: s * (0.35 + k * 0.11), seg: 14 }); ex.rotation.z = Math.PI / 2; g.add(ex); }
  // placa (Mercosul genérica)
  const plateTex = signTexture('placa_' + d.id, 256, 84, (c, Wd, Hh) => { c.fillStyle = '#fff'; c.fillRect(0, 0, Wd, Hh); c.fillStyle = '#1b3f9a'; c.fillRect(0, 0, Wd, 18); c.fillStyle = '#fff'; c.font = '700 12px sans-serif'; c.fillText('BRASIL', 100, 14); c.fillStyle = '#111'; c.font = `800 44px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText(`PST${d.posicao || 0}A${10 + (d.posicao || 0) * 7}`, Wd / 2, 70); });
  for (const [x, ry] of [[front + 0.005, Math.PI / 2], [rear - 0.005, -Math.PI / 2]]) g.add(plane(0.4, 0.13, new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4 }), { x, y: x > 0 ? 0.33 : 0.5, ry }));
  // retrovisores
  const [mhw, , mTop] = interp(spec.body, c1 - 0.04);
  for (const s of [-1, 1]) {
    g.add(rbox(0.16, 0.08, 0.14, 0.03, paint, { x: -L / 2 + (c1 - 0.04) * L, y: mTop + 0.08, z: s * (mhw * hwMax + 0.08) }));
    g.add(box(0.06, 0.03, 0.08, paint, { x: -L / 2 + (c1 - 0.03) * L, y: mTop + 0.04, z: s * (mhw * hwMax) }));
  }
  // maçanetas e friso de portas
  const tDoor = (c0 + c1) / 2;
  const [dhw, , dTop] = interp(spec.body, tDoor);
  for (const s of [-1, 1]) {
    g.add(box(0.14, 0.02, 0.02, 'cromado', { x: -L / 2 + (tDoor - 0.08) * L, y: dTop - 0.1, z: s * (dhw * hwMax + 0.005) }));
    g.add(box(0.005, 0.55, 0.005, new THREE.MeshStandardMaterial({ color: 0x050505 }), { x: -L / 2 + (c0 + 0.02) * L, y: dTop - 0.35, z: s * (dhw * hwMax + 0.002) }));
    g.add(box(0.005, 0.55, 0.005, new THREE.MeshStandardMaterial({ color: 0x050505 }), { x: -L / 2 + (c1 - 0.06) * L, y: dTop - 0.35, z: s * (dhw * hwMax + 0.002) }));
  }
  // aerofólio
  if (spec.spoiler) {
    const sx = rear + 0.25, [, , sTop] = interp(spec.body, 0.06);
    g.add(rbox(0.28, 0.03, W * 0.88, 0.012, d.dims.modelo === 'hot' ? paint : new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.3 }), { x: sx, y: sTop + 0.18 }));
    for (const s of [-1, 1]) g.add(box(0.12, 0.18, 0.02, 'metal_preto', { x: sx, y: sTop + 0.09, z: s * 0.55 }));
  }
  // ---------------- interior (visível pelos vidros)
  const intM = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.7 });
  const seatM = new THREE.MeshStandardMaterial({ color: d.dims.modelo === 'super' ? 0x8a1d12 : 0x1c1c1c, roughness: 0.6 });
  const tSeat = c0 + (c1 - c0) * 0.42;
  for (const s of [-1, 1]) {
    g.add(rbox(0.5, 0.12, 0.48, 0.04, seatM, { x: -L / 2 + tSeat * L, y: 0.42, z: s * 0.4 }));
    const bk = rbox(0.12, 0.62, 0.46, 0.04, seatM, { x: -L / 2 + tSeat * L - 0.26, y: 0.75, z: s * 0.4 }); bk.rotation.z = 0.25; g.add(bk);
  }
  g.add(box(0.4, 0.22, W * 0.8, intM, { x: -L / 2 + c1 * L - 0.25, y: 0.78 }));
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 8, 24), intM);
  sw.position.set(-L / 2 + c1 * L - 0.5, 0.86, -0.4); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0.4; g.add(sw);
  g.add(box(0.5, 0.2, 0.22, intM, { x: -L / 2 + tSeat * L + 0.1, y: 0.45 }));
  // ---------------- portinhola de combustível (lado +Z, traseira)
  const tFlap = 0.2;
  const [fhw2, , fTop2] = interp(spec.body, tFlap);
  const flapLocal = new THREE.Vector3(-L / 2 + tFlap * L, fTop2 - 0.16, fhw2 * hwMax);
  const flapPivot = group('portinhola');
  flapPivot.position.copy(flapLocal).add(new THREE.Vector3(0.08, 0, 0.0));
  const flap = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), paint);
  flap.position.set(-0.08, 0, 0.006); flapPivot.add(flap);
  const capRing = cyl(0.07, 0.07, 0.03, new THREE.MeshStandardMaterial({ color: 0x111111 }), { x: flapLocal.x, y: flapLocal.y, z: flapLocal.z - 0.01, seg: 18 }); capRing.rotation.x = Math.PI / 2;
  g.add(capRing, flapPivot);
  // ---------------- sombra de contato / colisão
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.08, W * 1.1), new THREE.MeshBasicMaterial({ map: aoTex(), transparent: true, depthWrite: false, opacity: 0.75 }));
  ao.rotation.x = -Math.PI / 2; ao.position.y = 0.012; ao.renderOrder = 1; g.add(ao);
  ctx.collider(g, L * 0.95, 1.25, W * 0.92, 0, 0.62, 0, { walk: false });
  // ---------------- estado / API
  const st = { lights: false, flap: 0, flapGoal: 0, engine: false, wheelSpin: 0 };
  ctx.onUpdate((dt) => {
    if (Math.abs(st.flapGoal - st.flap) > 1e-3) { st.flap += (st.flapGoal - st.flap) * Math.min(1, dt * 6); flapPivot.rotation.y = st.flap * 1.6; }
    if (st.engine) { body.position.y = Math.sin(performance.now() * 0.09) * 0.0015; }
  });
  const setLights = (on) => { st.lights = on; headM.emissiveIntensity = on ? 3 : (headM.userData._night || 0); tailM.emissiveIntensity = on ? 1.6 : 0.25; };
  ctx.api[d.id] = {
    group: g,
    fuelPoint: () => g.localToWorld(flapLocal.clone().add(new THREE.Vector3(0, 0, 0.05))),
    fuelPointLocal: flapLocal.clone(),
    standPoint: () => g.localToWorld(flapLocal.clone().add(new THREE.Vector3(0.15, -flapLocal.y, 0.55))),
    openFlap: (open) => { st.flapGoal = open ? 1 : 0; },
    setLights, setEngine: (on) => { st.engine = on; },
    get lights() { return st.lights; },
  };
  ctx.interact(body, { label: () => (st.lights ? 'Desligar faróis' : 'Ligar faróis'), icon: '🚗', action: () => { setLights(!st.lights); ctx.services.audio?.click(); } });
  ctx.interact(flap, { label: 'Portinhola de combustível', icon: '⛽', action: () => { st.flapGoal = st.flapGoal ? 0 : 1; } });
  ctx.interact(cab, { label: () => (st.engine ? 'Desligar motor' : 'Ligar motor'), icon: '🔑', action: () => { st.engine = !st.engine; ctx.services.audio?.engine(d.id, st.engine, g); } });
  return g;
}

let _ao;
function aoTex() {
  if (_ao) return _ao;
  _ao = signTexture('car_ao', 128, 64, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.scale(1, 0.5); c.translate(0, h / 2); c.fillStyle = gr; c.fillRect(0, -h / 2, w, h * 2); c.restore();
    const g2 = c.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, 'rgba(0,0,0,0.6)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g2; c.fillRect(6, 0, w - 12, h);
  });
  return _ao;
}
