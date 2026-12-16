// =============================================================================
// people.js — frentistas procedurais (CRIAÇÃO AUTORIZADA) com uniforme
// inspirado na identidade Shell (camisa vermelha com recortes amarelos, calça
// cinza-grafite, boné). Esqueleto simples articulado (quadril, joelhos, ombros,
// cotovelos, pescoço) animado proceduralmente: parado, caminhando, abastecendo.
// Frente = +Z local.
// =============================================================================
import * as THREE from 'three';
import { group, sphere, cyl, box, rbox, decal } from './helpers.js';
import { signTexture, BOLD_FONT, drawPecten } from '../core/Textures.js';

const SKINS = [0xc58c64, 0x8d5a3b, 0xe0b18f, 0x6e4530, 0xd49a72, 0xa86c49];
const HAIR = [0x1b1410, 0x2a1d15, 0x0d0d0d, 0x3b2a1c, 0x161616, 0x4a3524];

function capsule(r, len, mat) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function limb(r0, r1, len, mat) {
  // membro pendente a partir da articulação (y negativo)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 12), mat);
  m.position.y = -len / 2; m.castShadow = true;
  return m;
}

export function frentista(d, ctx) {
  const v = (d.dims.variante || 1) - 1;
  const skin = new THREE.MeshStandardMaterial({ color: SKINS[v % SKINS.length], roughness: 0.65 });
  const hair = new THREE.MeshStandardMaterial({ color: HAIR[v % HAIR.length], roughness: 0.9 });
  const civil = !!d.dims.civil;
  const shirt = new THREE.MeshStandardMaterial({ color: civil ? 0x2d4f7c : 0xc8161d, roughness: 0.8 });
  const yellow = new THREE.MeshStandardMaterial({ color: civil ? 0x2d4f7c : 0xf8c80a, roughness: 0.75 });
  const pants = new THREE.MeshStandardMaterial({ color: civil ? 0x34465e : 0x2f3236, roughness: 0.9 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.5 });
  const reflect = new THREE.MeshStandardMaterial({ color: 0xd8dde0, roughness: 0.3, metalness: 0.6 });

  const root = group('frentista');
  const body = group('corpo'); root.add(body);
  const scale = 0.96 + ((v * 37) % 9) / 100; // 1,66–1,82 m
  body.scale.setScalar(scale);
  const hipY = 0.93;
  const pelvis = group('pelve'); pelvis.position.y = hipY; body.add(pelvis);
  pelvis.add(rbox(0.34, 0.2, 0.2, 0.07, pants, { y: 0.02 }));
  pelvis.add(box(0.35, 0.04, 0.21, new THREE.MeshStandardMaterial({ color: 0x111111 }), { y: 0.11 })); // cinto
  // pernas
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = group('quadril'); hip.position.set(s * 0.1, 0, 0); pelvis.add(hip);
    hip.add(limb(0.075, 0.06, 0.45, pants));
    hip.add(box(0.13, 0.03, 0.005, reflect, { y: -0.3, z: 0.068 })); // faixa refletiva
    const knee = group('joelho'); knee.position.y = -0.45; hip.add(knee);
    knee.add(limb(0.058, 0.045, 0.44, pants));
    const foot = rbox(0.1, 0.08, 0.26, 0.03, shoe, { y: -0.47, z: 0.05 }); knee.add(foot);
    legs.push({ hip, knee });
  }
  // tronco
  const spine = group('coluna'); spine.position.y = 0.1; pelvis.add(spine);
  const torso = capsule(0.17, 0.32, shirt); torso.scale.set(1.08, 1, 0.68); torso.position.y = 0.28; spine.add(torso);
  // recortes amarelos (ombros) + faixa refletiva
  const yoke = capsule(0.172, 0.06, yellow); yoke.scale.set(1.1, 0.6, 0.7); yoke.position.y = 0.5; spine.add(yoke);
  spine.add(box(0.36, 0.035, 0.24, reflect, { y: 0.16 }));
  // gola polo
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.02, 6, 16), yellow); collar.rotation.x = Math.PI / 2; collar.position.y = 0.6; spine.add(collar);
  // logotipo (concha) no peito e nome nas costas — uniforme fictício inspirado
  const badge = signTexture('crach_concha', 64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); drawPecten(c, w / 2, h / 2 + 4, h * 0.8); });
  const bm = new THREE.MeshStandardMaterial({ map: badge, transparent: true, roughness: 0.6 });
  const b1 = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), bm); b1.position.set(-0.08, 0.42, 0.122); spine.add(b1);
  const back = signTexture('costas_frentista', 128, 48, (c, w, h) => { c.fillStyle = '#c8161d'; c.fillRect(0, 0, w, h); c.fillStyle = '#f8c80a'; c.font = `800 22px ${BOLD_FONT}`; c.textAlign = 'center'; c.fillText('POSTO', w / 2, 20); c.font = `700 16px ${BOLD_FONT}`; c.fillText('PREMIUM', w / 2, 40); });
  const bk = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.075), new THREE.MeshStandardMaterial({ map: back, roughness: 0.8 })); bk.position.set(0, 0.42, -0.122); bk.rotation.y = Math.PI; spine.add(bk);
  // braços
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = group('ombro'); sh.position.set(s * 0.22, 0.5, 0); spine.add(sh);
    const sleeve = limb(0.06, 0.052, 0.2, shirt); sh.add(sleeve);
    const sleeveCuff = cyl(0.054, 0.054, 0.03, yellow, { y: -0.2 }); sh.add(sleeveCuff);
    const upper = limb(0.045, 0.04, 0.29, skin); sh.add(upper);
    const el = group('cotovelo'); el.position.y = -0.29; sh.add(el);
    el.add(limb(0.04, 0.034, 0.26, skin));
    const hand = group('mao'); hand.position.y = -0.28; el.add(hand);
    hand.add(sphere(0.045, skin, { y: -0.03, sx: 0.8, sy: 1.2, sz: 0.55, seg: 10 }));
    sh.rotation.z = s * 0.08;
    arms.push({ sh, el, hand });
  }
  // cabeça
  const neck = group('pescoco'); neck.position.y = 0.62; spine.add(neck);
  neck.add(cyl(0.05, 0.055, 0.1, skin, { y: 0.03 }));
  const head = group('cabeca'); head.position.y = 0.17; neck.add(head);
  head.add(sphere(0.105, skin, { sx: 0.88, sy: 1.08, sz: 0.98, seg: 18 }));
  head.add(sphere(0.108, hair, { y: 0.03, z: -0.01, sx: 0.9, sy: 0.95, sz: 1.0, seg: 16 }));
  for (const s of [-1, 1]) {
    head.add(sphere(0.018, skin, { x: s * 0.094, y: 0, seg: 8, sx: 0.5 }));                // orelhas
    head.add(sphere(0.012, new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.3 }), { x: s * 0.035, y: 0.02, z: 0.092, seg: 8 })); // olhos
    head.add(box(0.035, 0.007, 0.01, hair, { x: s * 0.036, y: 0.045, z: 0.094 }));         // sobrancelhas
  }
  head.add(sphere(0.02, skin, { y: -0.005, z: 0.104, sx: 0.8, sy: 1.2, seg: 8 }));          // nariz
  head.add(box(0.04, 0.006, 0.01, new THREE.MeshStandardMaterial({ color: 0x7a3e33 }), { y: -0.05, z: 0.094 }));
  // boné vermelho com aba amarela
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), shirt);
  cap.position.y = 0.035; cap.scale.set(0.92, 0.8, 1.0); if (!civil) head.add(cap);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16, 1, false, -Math.PI / 2, Math.PI), yellow);
  brim.position.set(0, 0.04, 0.085); brim.scale.set(1, 1, 0.9); if (!civil) head.add(brim);
  if (civil) { b1.visible = false; bk.visible = false; }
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
      const s = i ? 1 : -1;
      const a = Math.sin(ph + (i ? Math.PI : 0)) * amp;
      l.hip.rotation.x = -a;
      l.knee.rotation.x = walk ? Math.max(0, Math.sin(ph + (i ? Math.PI : 0) + 1.4)) * 0.8 : 0;
      void s;
    });
    pelvis.position.y = hipY + (walk ? Math.abs(Math.cos(ph)) * 0.03 - 0.015 : Math.sin(st.t * 1.6) * 0.004);
    spine.rotation.y = walk ? Math.sin(ph) * 0.06 : 0;
    // braços: balanço / segurando bico (braço direito à frente)
    arms.forEach((a, i) => {
      const swing = walk ? Math.sin(ph + (i ? 0 : Math.PI)) * 0.45 : Math.sin(st.t * 1.6 + i) * 0.02;
      const hold = i === 1 ? st.pose : 0;
      a.sh.rotation.x = swing * (1 - hold) - hold * 1.15;
      a.el.rotation.x = -0.15 - hold * 0.55 - (walk ? 0.2 : 0);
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
