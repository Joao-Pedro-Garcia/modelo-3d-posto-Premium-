// =============================================================================
// atendente.js — atendente da lanchonete Shell Select (conveniência).
// Corpo: Sophia (Renderpeople, CC BY — ver CREDITOS.md) com avental modelado no
// Blender (blender/atendente.py), animações "parado" e "andando" (retarget).
// Por cima das animações: IK de 2 ossos nos braços (alcançar a vitrine, a
// máquina, o balcão), orientação da mão (palma), dedos fechando para segurar,
// objetos presos à palma e olhar (cabeça) para um ponto. Tudo em espaço de mundo,
// a partir das posições dos ossos (independe dos eixos locais do esqueleto).
// =============================================================================
import * as THREE from 'three';
import { group } from './helpers.js';
import { skinnedAsset } from '../core/Assets.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qp = new THREE.Quaternion();
const wpos = (o, v = new THREE.Vector3()) => o.getWorldPosition(v);

// gira o osso (em mundo) para que o ponto 'de' (filho) vá para a direção de 'para', com peso w
export function girarOsso(osso, de, para, w = 1) {
  const piv = wpos(osso, _a);
  const v1 = _b.subVectors(de, piv), v2 = _c.subVectors(para, piv);
  if (v1.lengthSq() < 1e-10 || v2.lengthSq() < 1e-10) return;
  _q.setFromUnitVectors(v1.normalize(), v2.normalize());
  if (w < 1) _q.slerp(_q2.identity(), 1 - w);
  aplicarMundo(osso, _q);
}
// aplica uma rotação em espaço de mundo ao osso (pré-multiplica a orientação de mundo)
export function aplicarMundo(osso, qMundo) {
  osso.getWorldQuaternion(_q2);
  const nova = qMundo.clone().multiply(_q2);
  osso.parent.getWorldQuaternion(_qp).invert();
  osso.quaternion.copy(_qp.multiply(nova));
  osso.updateMatrixWorld(true);
}

// IK analítico de 2 ossos: ombro → cotovelo → punho no alvo, cotovelo para o lado do polo
export function ik2(sup, inf, mao, alvo, polo, w = 1) {
  if (w <= 0.001) return;
  sup.updateWorldMatrix(true, true);
  const A = wpos(sup, new THREE.Vector3()), B = wpos(inf, new THREE.Vector3()), C = wpos(mao, new THREE.Vector3());
  const l1 = A.distanceTo(B), l2 = B.distanceTo(C);
  const dist = THREE.MathUtils.clamp(A.distanceTo(alvo), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const dir = new THREE.Vector3().subVectors(alvo, A).normalize();
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const pd = new THREE.Vector3().subVectors(polo, A);
  pd.addScaledVector(dir, -pd.dot(dir));
  if (pd.lengthSq() < 1e-8) pd.set(0, -1, 0).addScaledVector(dir, -dir.y);
  pd.normalize();
  const cot = A.clone().addScaledVector(dir, l1 * cosA).addScaledVector(pd, l1 * sinA);
  girarOsso(sup, B, cot, w);
  const C2 = wpos(mao, new THREE.Vector3());
  const alvoW = C2.clone().lerp(A.clone().addScaledVector(dir, dist), 1);
  girarOsso(inf, C2, w < 1 ? C2.clone().lerp(alvoW, w) : alvoW, 1);
}

export function atendente(d, ctx) {
  const root = group('atendente');
  const pronto = skinnedAsset('atendente');
  if (!pronto) return root;                      // sem o modelo (testes em node): só o grupo
  const { scene: model, clips } = pronto;
  const holder = group('corpo'); root.add(holder); holder.add(model);
  model.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(model);
  const k = 1.64 / (bb.max.y - bb.min.y);       // 1,64 m
  model.scale.multiplyScalar(k);
  model.position.y -= bb.min.y * k;
  model.position.x -= ((bb.min.x + bb.max.x) / 2) * k; model.position.z -= ((bb.min.z + bb.max.z) / 2) * k;
  let corpo = null;
  model.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.userData.noMerge = true; }
    if (o.isSkinnedMesh && !corpo) corpo = o;
  });
  const B = (suf) => { let b = null; model.traverse((o) => { if (!b && o.isBone && o.name.replace(/_\d+$/, '').endsWith(suf)) b = o; }); return b; };
  const lado = (s) => ({
    sup: B('upperarm_' + s), inf: B('lowerarm_' + s), mao: B('hand_' + s),
    dedos: ['index', 'middle', 'ring', 'pinky'].map((n) => [1, 2, 3].map((i) => B(`${n}_0${i}_${s}`))),
    polegar: [1, 2, 3].map((i) => B(`thumb_0${i}_${s}`)),
  });
  const R = { r: lado('r'), l: lado('l') };
  const cabeca = B('head'), pescoco = B('neck');
  const mixer = new THREE.AnimationMixer(model);
  const act = {}; for (const c of clips) act[c.name] = mixer.clipAction(c);
  act.parado?.play(); act.andando?.play(); act.andando?.setEffectiveWeight(0);
  // estado por braço: alvo da mão, polo, orientação da palma, fechamento dos dedos, objeto segurado
  const braco = {
    r: { w: 0, wAlvo: 0, alvo: new THREE.Vector3(), polo: new THREE.Vector3(), dedo: new THREE.Vector3(0, 0, 1), palma: new THREE.Vector3(0, -1, 0), garra: 0, garraAlvo: 0, objeto: null, ofs: new THREE.Matrix4() },
    l: { w: 0, wAlvo: 0, alvo: new THREE.Vector3(), polo: new THREE.Vector3(), dedo: new THREE.Vector3(0, 0, 1), palma: new THREE.Vector3(0, -1, 0), garra: 0, garraAlvo: 0, objeto: null, ofs: new THREE.Matrix4() },
  };
  const st = { andar: 0, andarAlvo: 0, olhar: null, olharW: 0, caminho: null, vel: 0.95, aoChegar: null, rumo: null };
  // referencial da palma (mundo): origem no centro da palma, Z = dedos, Y = dorso da mão
  const palma = (s, m = new THREE.Matrix4()) => {
    const L = R[s];
    const h = wpos(L.mao, new THREE.Vector3()), mid = wpos(L.dedos[1][0], new THREE.Vector3());
    const ix = wpos(L.dedos[0][0], new THREE.Vector3()), pk = wpos(L.dedos[3][0], new THREE.Vector3());
    const z = mid.clone().sub(h).normalize();
    const lat = ix.clone().sub(pk).normalize();
    let y = new THREE.Vector3().crossVectors(z, lat).normalize();       // normal do dorso
    if (s === 'l') y.negate();
    const x = new THREE.Vector3().crossVectors(y, z).normalize();
    const o = h.clone().lerp(mid, 0.6).addScaledVector(y, -0.02);
    return m.makeBasis(x, y, z).setPosition(o);
  };
  const orientarMao = (s, w) => {
    if (w <= 0.001) return;
    const L = R[s], E = braco[s];
    const h = wpos(L.mao, _d), mid = wpos(L.dedos[1][0], _e);
    girarOsso(L.mao, mid, h.clone().add(E.dedo), w);
    // rolagem: dorso da mão para o lado pedido (palma = −dorso)
    const m = palma(s), y = new THREE.Vector3().setFromMatrixColumn(m, 1), z = new THREE.Vector3().setFromMatrixColumn(m, 2);
    const quer = E.palma.clone().negate(); quer.addScaledVector(z, -quer.dot(z)); y.addScaledVector(z, -y.dot(z));
    if (quer.lengthSq() < 1e-6 || y.lengthSq() < 1e-6) return;
    const ang = Math.atan2(new THREE.Vector3().crossVectors(y.normalize(), quer.normalize()).dot(z), y.dot(quer));
    aplicarMundo(L.mao, _q.setFromAxisAngle(z, ang * w));
  };
  const fecharDedos = (s, g) => {
    if (g <= 0.001) return;
    const L = R[s];
    const m = palma(s), y = new THREE.Vector3().setFromMatrixColumn(m, 1), x = new THREE.Vector3().setFromMatrixColumn(m, 0);
    for (const cadeia of L.dedos) {
      for (let i = 0; i < 3; i++) {
        const o = cadeia[i]; if (!o) continue;
        // eixo de flexão = lateral da mão; sinal: a ponta vai para a palma (−dorso)
        const a = (i === 0 ? 0.9 : i === 1 ? 1.25 : 0.8) * g;
        const ponta = wpos(cadeia[Math.min(2, i + 1)] || o, new THREE.Vector3()), base = wpos(o, new THREE.Vector3());
        const dirp = ponta.sub(base); const teste = dirp.clone().applyAxisAngle(x, 0.1);
        aplicarMundo(o, _q.setFromAxisAngle(x, (teste.dot(y) < dirp.dot(y) ? a : -a)));
      }
    }
    for (let i = 0; i < 3; i++) { const o = L.polegar[i]; if (o) aplicarMundo(o, _q.setFromAxisAngle(new THREE.Vector3().setFromMatrixColumn(m, 2), (s === 'r' ? 1 : -1) * 0.35 * g)); }
  };
  const tmpM = new THREE.Matrix4(), tmpM2 = new THREE.Matrix4();
  ctx.onUpdate((dt) => {
    // deslocamento pelo caminho
    let andando = 0;
    if (st.caminho && st.caminho.length) {
      const alvo = st.caminho[0];
      const dx = alvo.x - root.position.x, dz = alvo.z - root.position.z, dist = Math.hypot(dx, dz);
      if (dist < 0.03) {
        st.caminho.shift();
        if (!st.caminho.length) { st.caminho = null; const cb = st.aoChegar; st.aoChegar = null; cb && cb(); }
      } else {
        const yaw = Math.atan2(dx, dz);
        let dy = yaw - root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        root.rotation.y += dy * Math.min(1, dt * 7);
        const passo = Math.min(dist, st.vel * dt * (Math.abs(dy) > 1.2 ? 0.4 : 1));
        root.position.x += (dx / dist) * passo; root.position.z += (dz / dist) * passo;
        andando = 1;
      }
    } else if (st.rumo != null) {
      let dy = st.rumo - root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      root.rotation.y += dy * Math.min(1, dt * 5);
      if (Math.abs(dy) > 0.15) andando = 0.35;        // passinhos ao girar no lugar
    }
    st.andar += (andando - st.andar) * Math.min(1, dt * 6);
    act.andando?.setEffectiveWeight(st.andar); act.parado?.setEffectiveWeight(1 - st.andar);
    mixer.update(dt);
    root.updateMatrixWorld(true);
    // olhar (cabeça) para um ponto
    // (desligado enquanto anda; limitado a ±65° para o lado e ±35° para cima/baixo, como um pescoço)
    st.olharW += ((st.olhar && !andando ? 1 : 0) - st.olharW) * Math.min(1, dt * 3);
    if (st.olharW > 0.01 && cabeca && st.olhar) {
      const hp = wpos(cabeca, new THREE.Vector3());
      const qr = root.getWorldQuaternion(new THREE.Quaternion());
      const loc = st.olhar.clone().sub(hp).applyQuaternion(qr.clone().invert());
      const az = THREE.MathUtils.clamp(Math.atan2(loc.x, loc.z), -1.13, 1.13);
      const el = THREE.MathUtils.clamp(Math.atan2(loc.y, Math.hypot(loc.x, loc.z)), -0.6, 0.45);
      const alvo = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyQuaternion(qr).multiplyScalar(0.5).add(hp);
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qr).multiplyScalar(0.5).add(hp);
      girarOsso(pescoco || cabeca, fwd, fwd.clone().lerp(alvo, 0.5), st.olharW * 0.5);
      girarOsso(cabeca, fwd, alvo, st.olharW * 0.5);
    }
    // braços: IK + mão + dedos, por cima da animação
    for (const s of ['r', 'l']) {
      const E = braco[s], L = R[s];
      E.w += (E.wAlvo - E.w) * Math.min(1, dt * 4.5);
      E.garra += (E.garraAlvo - E.garra) * Math.min(1, dt * 8);
      if (E.w > 0.001) { ik2(L.sup, L.inf, L.mao, E.alvo, E.polo, E.w); orientarMao(s, E.w); }
      fecharDedos(s, E.garra);
      if (E.objeto) {
        palma(s, tmpM).multiply(E.ofs);
        const par = E.objeto.parent; par.updateMatrixWorld(true);
        tmpM2.copy(par.matrixWorld).invert().multiply(tmpM).decompose(E.objeto.position, E.objeto.quaternion, _e);
      }
    }
  });
  const api = {
    group: root, corpo, braco,
    get andando() { return !!st.caminho; },
    andarPara(pontos, aoChegar, rumo = null) {
      const par = root.parent;
      st.caminho = pontos.map((p) => (par ? par.worldToLocal(p.clone()) : p.clone()));
      st.aoChegar = () => { if (rumo != null) st.rumo = rumo; aoChegar && aoChegar(); };
      st.rumo = null;
    },
    virar(rumo) { st.rumo = rumo; },
    olhar(p) { st.olhar = p ? p.clone() : null; },
    // alcança um ponto de mundo; dedo/palma = direção dos dedos e da palma (mundo); polo do cotovelo
    alcancar(s, alvo, { dedo = null, palma = null, polo = null, garra = null } = {}) {
      const E = braco[s];
      E.alvo.copy(alvo); E.wAlvo = 1;
      if (dedo) E.dedo.copy(dedo).normalize();
      if (palma) E.palma.copy(palma).normalize();
      if (polo) E.polo.copy(polo);
      else {
        const lateral = new THREE.Vector3(s === 'r' ? -1 : 1, 0, 0).applyQuaternion(root.getWorldQuaternion(_qp));
        E.polo.copy(alvo).addScaledVector(lateral, 0.25).add(new THREE.Vector3(0, -1.0, 0));   // cotovelo para baixo e pouco para fora
      }
      if (garra != null) E.garraAlvo = garra;
    },
    soltarBraco(s) { braco[s].wAlvo = 0; braco[s].garraAlvo = braco[s].objeto ? braco[s].garraAlvo : 0; },
    garra(s, g) { braco[s].garraAlvo = g; },
    // prende o objeto à palma mantendo a posição atual relativa à mão (ou com deslocamento dado)
    segurar(s, obj, ofs = null) {
      const E = braco[s]; E.objeto = obj;
      if (ofs) E.ofs.copy(ofs);
      else { obj.updateMatrixWorld(true); E.ofs.copy(palma(s).invert().multiply(obj.matrixWorld)); }
    },
    largar(s) { const o = braco[s].objeto; braco[s].objeto = null; return o; },
    palma: (s) => palma(s),
  };
  ctx.api[d.id] = api;
  ctx.collider(root, 0.45, 1.64, 0.35, 0, 0.82, 0, { dynamic: true, walk: false });
  ctx.interact(corpo || root, { label: 'Fazer pedido à atendente', icon: '🥐', action: () => ctx.services.lanchonete?.abrirCardapio() });
  return root;
}
