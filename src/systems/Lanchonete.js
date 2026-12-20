// =============================================================================
// Lanchonete.js — pedido à atendente da conveniência, com o preparo à vista:
//   salgado: pega prato e guardanapo, pega o pegador, abre a porta traseira da
//            estufa, tira cada unidade com o pegador, monta o prato, fecha a
//            estufa e serve no balcão;
//   café:    pega a xícara no aquecedor da máquina, põe sob o grupo, aciona,
//            o café cai (nível sobe); com leite: vaporiza o leite na jarra e
//            despeja (espuma/arte); põe no pires com colher e serve.
// O jogador come (mordidas com miolo/recheio à mostra e farelos) e bebe (goles,
// nível baixando). Cada pedido entra no carrinho e é pago no PDV.
// Os roteiros são geradores avançados pelo relógio do jogo (testáveis em node).
// =============================================================================
import * as THREE from 'three';
import { CAFE, SALGADOS } from '../config/shop.config.js';
import { ELEMENTS } from '../config/station.config.js';
import { assetPart } from '../core/Assets.js';

// ponto local de um elemento → mundo (pos + giro em Y, graus)
export function noMundo(id, lx, ly, lz) {
  const d = ELEMENTS.find((e) => e.id === id);
  const a = THREE.MathUtils.degToRad(d.rot?.[1] || 0);
  return new THREE.Vector3(d.pos[0] + lx * Math.cos(a) + lz * Math.sin(a), d.pos[1] + ly, d.pos[2] - lx * Math.sin(a) + lz * Math.cos(a));
}
export const LUGARES = () => ({
  vitrine: noMundo('CAFE_ATEND_001', -0.45, 0, -0.75),            // atendente atrás da estufa
  balcao: noMundo('CAFE_ATEND_001', 0.6, 0, -0.72),               // atrás do trecho livre do balcão
  maquina: noMundo('CAFE_MAQUINA_001', 0.05, -0.92, 0.62),        // de frente para a máquina
  apoio: noMundo('CAFE_BALCAO_001', 0.35, 0, 0.62),               // bancada de apoio (jarra, pires)
  montagem: noMundo('CAFE_ATEND_001', 0.62, 1.0, -0.16),          // onde ela monta o prato
  servirA: noMundo('CAFE_ATEND_001', 0.66, 1.0, 0.02),            // prato servido (frente do cliente)
  servirB: noMundo('CAFE_ATEND_001', 0.92, 1.0, 0.02),            // bebida servida
  pratos: noMundo('CAFE_ATEND_001', 0.98, 1.0, -0.2),             // pilha de pratos + guardanapos
  pegador: noMundo('CAFE_ATEND_001', 0.22, 1.0, -0.22),           // pegador em repouso
  grupo: noMundo('CAFE_MAQUINA_001', -0.2, 0.12, 0.28),           // sob o grupo esquerdo (bandeja)
  aquecedor: noMundo('CAFE_MAQUINA_001', 0.12, 0.6, 0.02),        // xícaras no aquecedor (topo)
  botao: noMundo('CAFE_MAQUINA_001', -0.2, 0.42, 0.3),            // teclado de dose
  vapor: noMundo('CAFE_MAQUINA_001', -0.36, 0.2, 0.3),            // bico do vaporizador
  jarra: noMundo('CAFE_BALCAO_001', 0.3, 0.92, 0.12),
  piresPilha: noMundo('CAFE_BALCAO_001', 0.52, 0.92, 0.12),
  copos: noMundo('CAFE_BALCAO_001', 0.72, 0.92, 0.12),
});
const RUMO_OESTE = -Math.PI / 2, RUMO_LESTE = Math.PI / 2;   // para o cliente / para a máquina
export const espera = function* (s) { let t = 0; while (t < s) t += yield; };

export class Lanchonete {
  constructor(app) {
    this.app = app; this.ctx = app.ctx; this.ui = app.ui; this.audio = app.audio; this.shop = app.shop;
    this.fila = []; this.roteiro = null; this.servidos = []; this.comendo = null; this.efeitos = [];
    this.L = LUGARES();
  }
  init(scene) {
    this.at = this.ctx.api.ATENDENTE_001; this.maquina = this.ctx.api.CAFE_MAQUINA_001; this.estufa = this.ctx.api.CAFE_ATEND_001;
    this.props = new THREE.Group(); this.props.name = 'lanchonete_objetos'; scene.add(this.props);
    // utensílios fixos (pegador, jarra de leite, pilhas de pratos/guardanapos/pires/copos)
    this.pegador = this.peca('pegador', this.L.pegador, RUMO_OESTE);
    this.jarra = this.peca('jarra_leite', this.L.jarra, Math.PI);
    for (let i = 0; i < 5; i++) this.peca('prato', this.L.pratos.clone().add(new THREE.Vector3(0, i * 0.0095, 0)));
    for (let i = 0; i < 4; i++) this.peca('pires_g', this.L.piresPilha.clone().add(new THREE.Vector3(0, i * 0.0098, 0)));
    for (let i = 0; i < 3; i++) this.peca('copo_americano', this.L.copos.clone().add(new THREE.Vector3(0, i * 0.012, 0)));
    if (this.at) { this.at.group.position.copy(this.L.vitrine); this.at.group.rotation.y = RUMO_OESTE; this.at.virar(RUMO_OESTE); }
    this.ctx.services.lanchonete = this;
  }
  peca(nome, pos, rumo = 0, pai = this.props) {
    this.vidro ||= new THREE.MeshPhysicalMaterial({ color: 0xeef4f5, roughness: 0.04, metalness: 0, transmission: 0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
    const p = assetPart('lanch', nome, (m) => (m === 'vidro_copo' ? this.vidro : null)) || new THREE.Group();
    p.name = nome; p.position.copy(pos); p.rotation.y = rumo;
    p.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    pai.add(p);
    return p;
  }
  // ----------------------------------------------------------------- pedido
  abrirCardapio() {
    const itens = [...SALGADOS.map((s) => ({ ...s, tipo: 'salgado' })), ...CAFE.map((c) => ({ ...c, tipo: 'cafe' }))];
    this.ui.menu({ titulo: 'Lanchonete Shell Select — faça seu pedido', itens, onPick: (it) => this.pedir(it) });
  }
  pedir(item) {
    this.fila.push(item);
    this.shop?.add({ id: item.id, nome: item.nome, preco: item.preco });
    const n = this.fila.length + (this.roteiro ? 1 : 0);
    this.ui.toast(n > 1 ? `📝 ${item.nome} anotado (${n}º da fila).` : `📝 ${item.nome}: já vou preparar, acompanhe!`);
  }
  update(dt) {
    if (!this.roteiro && this.fila.length && this.at) {
      const it = this.fila.shift();
      this.roteiro = it.tipo === 'recolher' ? this.recolher(it.alvo) : it.tipo === 'cafe' ? this.prepararCafe(it) : this.prepararSalgado(it);
      this.roteiro.next();
    }
    if (this.roteiro) { const r = this.roteiro.next(dt); if (r.done) this.roteiro = null; }
    for (const e of this.efeitos) e.t += dt, e.fn(dt, e);
    this.efeitos = this.efeitos.filter((e) => !e.fim);
    if (this.comendo) { const r = this.comendo.next(dt); if (r.done) this.comendo = null; }
  }
  // ----------------------------------------------------------------- passos da atendente
  *andar(p, rumo) {
    let ok = false;
    this.at.andarPara([p], () => (ok = true), rumo);
    while (!ok) yield;
    yield* espera(0.35);                                    // termina de virar
  }
  *mao(s, alvo, opts = {}, dur = 0.55) { this.at.alcancar(s, alvo, opts); yield* espera(dur); }
  // move o objeto segurado em linha reta até 'para' (mão acompanha), em 'dur' s
  *levar(s, para, opts = {}, dur = 0.7) {
    const de = this.at.braco[s].alvo.clone();
    let t = 0;
    while (t < dur) { t += yield; const k = Math.min(1, t / dur), e = k * k * (3 - 2 * k); this.at.alcancar(s, de.clone().lerp(para, e).add(new THREE.Vector3(0, Math.sin(Math.PI * e) * 0.06, 0)), opts); }
  }
  pousar(s, obj, ondeMundo, rumo = null) {
    this.at.largar(s);
    obj.position.copy(this.props.worldToLocal(ondeMundo.clone()));
    if (rumo != null) obj.rotation.set(0, rumo, 0);
    else { const e = new THREE.Euler().setFromQuaternion(obj.quaternion, 'YXZ'); obj.rotation.set(0, e.y, 0); }
  }
  // ----------------------------------------------------------------- SALGADO
  *prepararSalgado(it) {
    const A = this.at, L = this.L, baixo = new THREE.Vector3(0, -1, 0), oeste = new THREE.Vector3(-1, 0, 0);
    yield* this.andar(L.balcao, RUMO_OESTE);
    A.olhar(L.pratos);
    // prato da pilha → área de montagem; guardanapo por cima
    yield* this.mao('l', L.pratos.clone().add(new THREE.Vector3(0, 0.06, 0)), { dedo: oeste, palma: baixo, garra: 0.6 });
    const prato = this.peca('prato', L.pratos.clone().add(new THREE.Vector3(0, 0.05, 0)));
    A.segurar('l', prato);
    yield* this.levar('l', L.montagem.clone().add(new THREE.Vector3(0, 0.05, 0)), { dedo: oeste, palma: baixo });
    this.pousar('l', prato, L.montagem); A.garra('l', 0); A.soltarBraco('l');
    this.audio?.tone?.(420, 0.05, { type: 'triangle', vol: 0.05 });
    const gd = this.peca('guardanapo', L.montagem.clone().add(new THREE.Vector3(0, 0.0085, 0)), 0.3);
    // pegador
    yield* this.andar(L.vitrine, RUMO_OESTE);
    A.olhar(L.pegador);
    yield* this.mao('r', L.pegador.clone().add(new THREE.Vector3(0, 0.03, 0.1)), { dedo: oeste, palma: baixo, garra: 0.8 });
    A.segurar('r', this.pegador);
    // abre a porta traseira da estufa (mão esquerda arrasta)
    const porta = this.estufa?.portaMundo?.() || L.vitrine.clone().add(new THREE.Vector3(-0.3, 1.1, 0.1));
    A.olhar(porta);
    yield* this.mao('l', porta, { dedo: oeste, palma: new THREE.Vector3(1, 0, 0), garra: 0.5 });
    this.estufa?.porta?.(true); this.audio?.noiseBurst?.(0.3, { freq: 1800, q: 2, vol: 0.06 });
    yield* this.levar('l', porta.clone().add(new THREE.Vector3(0, 0, 0.32)), { dedo: oeste }, 0.6);
    A.soltarBraco('l'); A.garra('l', 0);
    // unidade por unidade, com o pegador
    for (let i = 0; i < it.qtd; i++) {
      const onde = this.estufa?.tirar?.(it.modelo) || L.vitrine.clone().add(new THREE.Vector3(-0.45, 1.05, 0));
      A.olhar(onde);
      yield* this.levar('r', onde.clone().add(new THREE.Vector3(0.1, 0.06, 0)), { dedo: oeste, palma: baixo }, 0.6);
      A.garra('r', 1); yield* espera(0.25);
      const sg = this.peca(it.modelo, onde);
      A.segurar('r', this.pegador);                                    // pegador segue a mão; salgado segue o pegador
      this.pegador.attach(sg);
      A.olhar(L.montagem);
      const off = it.qtd > 1 ? new THREE.Vector3((i % 2 - 0.5) * 0.06, 0, (Math.floor(i / 2) - 0.5) * 0.06) : new THREE.Vector3();
      const destino = L.montagem.clone().add(off).add(new THREE.Vector3(0, 0.012, 0));
      yield* this.levar('r', destino.clone().add(new THREE.Vector3(0.1, 0.07, 0)), { dedo: oeste, palma: baixo }, 0.9);
      A.garra('r', 0.8); yield* espera(0.2);
      this.props.attach(sg); sg.position.copy(this.props.worldToLocal(destino.clone())); sg.rotation.set(0, i * 1.3 + 0.4, 0);
      prato.attach(sg);
    }
    // fecha a estufa e devolve o pegador
    A.olhar(porta);
    yield* this.mao('l', porta.clone().add(new THREE.Vector3(0, 0, 0.32)), { dedo: oeste, garra: 0.5 }, 0.5);
    this.estufa?.porta?.(false);
    yield* this.levar('l', porta, { dedo: oeste }, 0.5);
    A.soltarBraco('l'); A.garra('l', 0);
    yield* this.levar('r', L.pegador.clone().add(new THREE.Vector3(0, 0.03, 0.1)), { dedo: oeste, palma: baixo }, 0.6);
    this.pousar('r', this.pegador, L.pegador, RUMO_OESTE); A.garra('r', 0); A.soltarBraco('r');
    // leva o prato ao cliente
    yield* this.andar(L.balcao, RUMO_OESTE);
    prato.attach(gd);
    A.olhar(L.montagem);
    yield* this.mao('r', L.montagem.clone().add(new THREE.Vector3(0.09, 0.03, 0)), { dedo: oeste, palma: new THREE.Vector3(0, 1, 0), garra: 0.5 });
    A.segurar('r', prato);
    A.olhar(L.servirA);
    yield* this.levar('r', L.servirA.clone().add(new THREE.Vector3(0.09, 0.03, 0)), { dedo: oeste, palma: new THREE.Vector3(0, 1, 0) }, 0.9);
    this.pousar('r', prato, L.servirA); A.garra('r', 0); A.soltarBraco('r');
    A.olhar(null);
    this.servir(prato, it);
    this.ui.toast(`😊 ${it.nome} servido no balcão — bom apetite! (clique no prato para comer)`);
    yield* espera(0.6);
    yield* this.andar(L.vitrine, RUMO_OESTE);
  }
  // ----------------------------------------------------------------- CAFÉ
  *prepararCafe(it) {
    const A = this.at, L = this.L, leste = new THREE.Vector3(1, 0, 0), baixo = new THREE.Vector3(0, -1, 0), cima = new THREE.Vector3(0, 1, 0);
    yield* this.andar(L.maquina, RUMO_LESTE);
    let rec;
    if (it.pires) {
      // xícara do aquecedor de xícaras (topo da máquina)
      A.olhar(L.aquecedor);
      yield* this.mao('r', L.aquecedor.clone().add(new THREE.Vector3(-0.05, 0.05, 0)), { dedo: leste, palma: baixo, garra: 0.7 });
      rec = this.peca(it.recipiente, L.aquecedor, Math.PI);
      A.segurar('r', rec);
    } else {
      yield* this.andar(L.apoio, RUMO_LESTE);
      A.olhar(L.copos);
      yield* this.mao('r', L.copos.clone().add(new THREE.Vector3(-0.04, 0.1, 0)), { dedo: leste, palma: new THREE.Vector3(0, 0, 1), garra: 0.75 });
      rec = this.peca(it.recipiente, L.copos.clone().add(new THREE.Vector3(0, 0.03, 0)));
      A.segurar('r', rec);
      yield* this.andar(L.maquina, RUMO_LESTE);
    }
    // sob o grupo, na bandeja
    A.olhar(L.grupo);
    yield* this.levar('r', L.grupo.clone().add(new THREE.Vector3(-0.05, 0.05, 0)), { dedo: leste, palma: baixo }, 0.9);
    this.pousar('r', rec, L.grupo, Math.PI); A.garra('r', 0);
    // aciona a dose
    yield* this.mao('r', L.botao, { dedo: leste, palma: baixo, garra: 0.3 }, 0.5);
    this.audio?.click?.();
    A.soltarBraco('r');
    const liq = this.peca(it.liquido, L.grupo.clone().add(new THREE.Vector3(0, 0.008, 0)));
    liq.scale.set(it.raio * 0.6, 1, it.raio * 0.6);
    let corpo = null;
    if (!it.pires) {    // copo americano: a coluna de café aparece através do vidro
      corpo = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.86, 1, 24).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x3b2112, roughness: 0.3 }));
      corpo.position.copy(this.props.worldToLocal(L.grupo.clone().add(new THREE.Vector3(0, 0.0062, 0))));
      corpo.scale.set(it.raio * 0.97, 0.001, it.raio * 0.97); this.props.add(corpo);
      this.efeitos.push({ t: 0, fn: (dt, e) => {
        if (!corpo.parent || corpo.parent === rec || liq.parent !== this.props) { e.fim = true; return; }   // já no copo: nível fixo
        const topo = liq.position.y - corpo.position.y;
        corpo.scale.y = Math.max(0.001, topo);
        corpo.material.color.setHex(topo > nivelCafe - 0.004 ? 0x8a5a36 : 0x3b2112);    // clareia com o leite
      } });
    }
    let pronto = false;
    if (this.maquina?.brew) this.maquina.brew(it.tempo, () => (pronto = true), { semXicara: true, cabeca: 0 });
    else this.efeitos.push({ t: 0, fn: (dt, e) => { if (e.t > it.tempo) { pronto = true; e.fim = true; } } });
    const nivelCafe = it.leite ? it.nivel * 0.45 : it.nivel;
    this.efeitos.push({ t: 0, fn: (dt, e) => {          // nível do café subindo durante a extração
      const k = Math.min(1, e.t / it.tempo);
      liq.position.y = this.props.worldToLocal(L.grupo.clone()).y + 0.008 + (nivelCafe - 0.008) * k;
      const r = it.raio * (0.6 + 0.4 * Math.min(1, k * 1.6)); liq.scale.set(r, 1, r);
      if (k >= 1) e.fim = true;
    } });
    if (it.leite) {
      // vaporiza o leite na jarra enquanto o café cai
      yield* this.mao('l', L.jarra.clone().add(new THREE.Vector3(-0.06, 0.07, 0)), { dedo: leste, palma: new THREE.Vector3(0, 0, -1), garra: 0.8 }, 0.6);
      A.segurar('l', this.jarra);
      A.olhar(L.vapor);
      yield* this.levar('l', L.vapor.clone().add(new THREE.Vector3(-0.06, -0.06, 0)), { dedo: leste, palma: new THREE.Vector3(0, 0, -1) }, 0.8);
      this.vapor(L.vapor, 4.5);
      yield* espera(4.5);
      yield* this.levar('l', L.grupo.clone().add(new THREE.Vector3(-0.12, 0.16, 0.08)), { dedo: leste, palma: new THREE.Vector3(0, 0, -1) }, 0.6);
    }
    while (!pronto) yield;
    if (it.leite) {
      // despeja o leite vaporizado (espuma por cima, arte no cappuccino)
      A.olhar(L.grupo);
      const jq = this.jarra.quaternion.clone();
      let t = 0;
      const jato = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 1, 8), new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.3 }));
      this.props.add(jato);
      while (t < 2.6) {
        const dt = yield; t += dt;
        const k = Math.min(1, t / 0.5);
        this.jarra.rotateZ(-0.9 * dt * (t < 0.5 ? 2 : 0));
        const bico = new THREE.Vector3(0, 0.1, 0.05).applyMatrix4(this.jarra.matrixWorld);
        const topo = L.grupo.clone().add(new THREE.Vector3(0, it.nivel, 0));
        jato.visible = k > 0.6 && t < 2.4;
        jato.position.copy(this.props.worldToLocal(bico.clone().lerp(topo, 0.5))); jato.scale.set(1, Math.max(0.01, bico.distanceTo(topo)), 1);
        const nv = nivelCafe + (it.nivel - nivelCafe) * Math.min(1, t / 2.4);
        liq.position.y = this.props.worldToLocal(L.grupo.clone()).y + nv;
      }
      this.props.remove(jato);
      const novo = this.peca(it.liquido, L.grupo.clone().add(new THREE.Vector3(0, it.nivel, 0)), Math.PI);
      novo.scale.copy(liq.scale); this.props.remove(liq);
      this.jarra.quaternion.copy(jq);
      yield* this.levar('l', L.jarra.clone().add(new THREE.Vector3(-0.06, 0.07, 0)), { dedo: leste }, 0.7);
      this.pousar('l', this.jarra, L.jarra, Math.PI); A.garra('l', 0); A.soltarBraco('l');
      var liquido = novo;
    } else var liquido = liq;
    rec.attach(liquido);
    if (corpo) rec.attach(corpo);
    // pires com colher na bancada de apoio (xícara) → serve
    yield* this.mao('r', L.grupo.clone().add(new THREE.Vector3(-0.05, 0.05, 0)), { dedo: leste, palma: baixo, garra: 0.7 }, 0.6);
    A.segurar('r', rec);
    let base = rec;
    if (it.pires) {
      yield* this.andar(L.apoio, RUMO_LESTE);
      A.olhar(L.piresPilha);
      const pires = this.peca(it.pires, L.piresPilha.clone().add(new THREE.Vector3(0.1, 0, -0.18)));
      const col = this.peca('colher', L.piresPilha.clone().add(new THREE.Vector3(0.1, 0.0175, -0.18 + 0.055)), Math.PI / 2 + 0.3);
      pires.attach(col);
      yield* this.levar('r', pires.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-0.05, 0.065, 0)), { dedo: leste, palma: baixo }, 0.7);
      this.pousar('r', rec, pires.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.0095, 0)), Math.PI);
      pires.attach(rec); base = pires;
      yield* this.mao('r', pires.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-0.06, 0.03, 0)), { dedo: leste, palma: cima, garra: 0.6 }, 0.5);
      A.segurar('r', pires);
    }
    // vira para o cliente e serve
    yield* this.andar(L.balcao, RUMO_OESTE);
    A.olhar(L.servirB);
    const oeste = new THREE.Vector3(-1, 0, 0);
    yield* this.levar('r', L.servirB.clone().add(new THREE.Vector3(0.07, 0.05, 0)), { dedo: oeste, palma: it.pires ? cima : baixo }, 1.0);
    this.pousar('r', base, L.servirB, RUMO_OESTE); A.garra('r', 0); A.soltarBraco('r');
    A.olhar(null);
    this.servir(base, it, rec, liquido);
    this.ui.toast(`☕ ${it.nome} servido — cuidado, está quente! (clique para beber)`);
    yield* espera(0.6);
    yield* this.andar(L.vitrine, RUMO_OESTE);
  }
  // recolhe a louça usada no balcão e leva para a pia da bancada de apoio
  *recolher(obj) {
    const A = this.at, L = this.L, oeste = new THREE.Vector3(-1, 0, 0);
    const onde = obj.getWorldPosition(new THREE.Vector3());
    yield* this.andar(onde.z < L.balcao.z - 0.15 ? L.balcao : L.balcao.clone().add(new THREE.Vector3(0, 0, 0.25)), RUMO_OESTE);
    A.olhar(onde);
    yield* this.mao('r', onde.clone().add(new THREE.Vector3(0.08, 0.03, 0)), { dedo: oeste, palma: new THREE.Vector3(0, 1, 0), garra: 0.6 });
    A.segurar('r', obj);
    yield* this.levar('r', A.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-0.25, 1.0, 0.1)), { dedo: oeste }, 0.7);
    yield* this.andar(L.apoio, RUMO_LESTE);
    yield* this.levar('r', L.apoio.clone().add(new THREE.Vector3(0.35, 0.95, -0.4)), { dedo: new THREE.Vector3(1, 0, 0) }, 0.7);
    this.at.largar('r'); this.props.remove(obj); A.garra('r', 0); A.soltarBraco('r'); A.olhar(null);
    this.audio?.tone?.(380, 0.06, { type: 'triangle', vol: 0.05 });
    yield* this.andar(L.vitrine, RUMO_OESTE);
  }
  // nuvem de vapor (esferas translúcidas subindo) por 'dur' s
  vapor(onde, dur) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
    const bolas = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), mat); this.props.add(m); return m; });
    this.audio?.noiseBurst?.(dur, { freq: 4200, q: 0.7, vol: 0.09 });
    this.efeitos.push({ t: 0, fn: (dt, e) => {
      bolas.forEach((b, i) => { const ph = (e.t * 0.8 + i / 10) % 1; b.position.copy(this.props.worldToLocal(onde.clone().add(new THREE.Vector3(Math.sin(i * 5 + e.t) * 0.03, ph * 0.35, Math.cos(i * 3) * 0.03)))); b.scale.setScalar(0.6 + ph * 2.2); });
      mat.opacity = 0.3 * Math.min(1, (dur - e.t) / 0.6);
      if (e.t > dur) { bolas.forEach((b) => this.props.remove(b)); e.fim = true; }
    } });
  }
  // ----------------------------------------------------------------- servido → comer/beber
  servir(obj, it, recipiente = null, liquido = null) {
    const s = { obj, it, recipiente, liquido, goles: 0 };
    this.servidos.push(s);
    const e = { obj, elementId: 'ATENDENTE_001', icon: it.tipo === 'cafe' ? '☕' : '🥐', label: () => (it.tipo === 'cafe' ? `Beber ${it.nome}` : `Comer ${it.nome}`), action: () => this.consumir(s) };
    obj.userData.interact = e; this.ctx.interactables.push(e); s.inter = e;
    // vapor leve saindo da bebida quente
    if (it.tipo === 'cafe') s.quente = 60;
  }
  consumir(s) {
    if (this.comendo) return;
    this.comendo = s.it.tipo === 'cafe' ? this.beber(s) : this.comer(s);
    this.comendo.next();
  }
  segura(cam) {     // posição "na mão" diante da câmera
    return new THREE.Vector3(0.13, -0.16, -0.42).applyMatrix4(cam.matrixWorld);
  }
  boca(cam) { return new THREE.Vector3(0, -0.06, -0.16).applyMatrix4(cam.matrixWorld); }
  *aproximar(obj, para, dur, cam, giro = null) {
    const de = obj.getWorldPosition(new THREE.Vector3());
    let t = 0;
    while (t < dur) {
      t += yield; const k = Math.min(1, t / dur), e = k * k * (3 - 2 * k);
      const alvo = typeof para === 'function' ? para() : para;
      obj.position.copy(this.props.worldToLocal(de.clone().lerp(alvo, e)));
      if (cam) { const q = cam.getWorldQuaternion(new THREE.Quaternion()); if (giro) q.multiply(giro); obj.quaternion.copy(this.props.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)); }
    }
  }
  *comer(s) {
    const cam = this.app.engine?.camera, it = s.it;
    const unidades = s.obj.children.filter((c) => c.name === it.modelo);
    // lado mordido virado para a boca (+z da câmera): coxinha pela ponta (+y), pastel/croissant pela
    // ponta (+x), pão de queijo/esfiha pela frente (+z); inclinado para mostrar o miolo
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
    const giro = it.modelo === 'coxinha' ? new THREE.Quaternion().setFromAxisAngle(X, 1.15)
      : (it.modelo === 'pastel' || it.modelo === 'croissant') ? new THREE.Quaternion().setFromAxisAngle(X, 0.55).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -Math.PI / 2))
        : new THREE.Quaternion().setFromAxisAngle(X, 0.55);
    for (const u of unidades) {
      this.props.attach(u);
      yield* this.aproximar(u, () => this.segura(cam), 0.45, cam, giro);
      for (const suf of it.mordidas) {
        yield* this.aproximar(u, () => this.boca(cam), 0.28, cam, giro);
        this.audio?.noiseBurst?.(0.12, { freq: 2600, q: 1.2, vol: 0.12 });
        this.audio?.noiseBurst?.(0.18, { freq: 900, q: 0.8, vol: 0.08, at: 0.1 });
        if (suf) { const nova = assetPart('lanch', it.modelo + suf, () => null); if (nova) { u.clear(); for (const c of [...nova.children]) u.add(c); } }
        else u.visible = false;
        this.farelos(u.getWorldPosition(new THREE.Vector3()));
        if (!suf) break;
        yield* this.aproximar(u, () => this.segura(cam), 0.35, cam, giro);
        let t = 0; while (t < 0.9) { t += yield; u.position.copy(this.props.worldToLocal(this.segura(cam))); }
      }
      this.props.remove(u);
    }
    // prato vazio fica no balcão (com farelos); a atendente recolhe depois
    this.retirar(s);
    this.ui.toast('😋 Hmm! Estava ótimo.');
  }
  *beber(s) {
    const cam = this.app.engine?.camera, rec = s.recipiente || s.obj, liq = s.liquido;
    const base = s.obj, volta = rec.parent, posVolta = rec.position.clone();
    this.props.attach(rec);
    const em = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
    yield* this.aproximar(rec, () => this.segura(cam), 0.5, cam, em);
    for (let g = 0; g < 3; g++) {
      yield* this.aproximar(rec, () => this.boca(cam).add(new THREE.Vector3(0, -0.03, 0)), 0.4, cam, em.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.9, 0, 0))));
      this.audio?.noiseBurst?.(0.35, { freq: 500, q: 1.5, vol: 0.08 });
      if (liq) { liq.position.y -= s.it.nivel * 0.28; const r = liq.scale.x * 0.92; liq.scale.set(r, 1, r); }
      const cp = rec.children.find((c) => c.geometry?.type === 'CylinderGeometry');
      if (cp) cp.scale.y = Math.max(0.001, cp.scale.y - s.it.nivel * 0.28);
      let t = 0; while (t < 0.5) { t += yield; rec.position.copy(this.props.worldToLocal(this.boca(cam).add(new THREE.Vector3(0, -0.03, 0)))); }
      yield* this.aproximar(rec, () => this.segura(cam), 0.4, cam, em);
      t = 0; while (t < 0.9) { t += yield; rec.position.copy(this.props.worldToLocal(this.segura(cam))); }
    }
    if (liq) liq.visible = false;
    for (const c of rec.children) if (c.geometry?.type === 'CylinderGeometry') c.visible = false;
    // devolve ao pires / balcão
    const dest = volta === this.props ? this.L.servirB.clone() : volta.localToWorld(posVolta.clone());
    yield* this.aproximar(rec, dest, 0.5, null);
    volta.attach(rec); rec.position.copy(posVolta); rec.rotation.set(0, volta === this.props ? RUMO_OESTE : Math.PI, 0);
    this.retirar(s);
    void base;
    this.ui.toast('☕ Que café bom!');
  }
  farelos(onde) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xd9a256, roughness: 0.9 });
    const ps = Array.from({ length: 9 }, () => {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.0025 + Math.random() * 0.002), mat);
      m.position.copy(this.props.worldToLocal(onde.clone())); m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.3, (Math.random() - 0.5) * 0.4);
      this.props.add(m); return m;
    });
    this.efeitos.push({ t: 0, fn: (dt, e) => {
      for (const p of ps) { p.userData.v.y -= 9.8 * dt; p.position.addScaledVector(p.userData.v, dt); p.rotation.x += dt * 9; }
      if (e.t > 0.6) { ps.forEach((p) => this.props.remove(p)); e.fim = true; }
    } });
  }
  // depois de comer/beber: a louça fica 8 s no balcão e a atendente recolhe (vai até o balcão e leva embora)
  retirar(s) {
    this.ctx.interactables = this.ctx.interactables.filter((e) => e !== s.inter);
    delete s.obj.userData.interact;
    this.servidos = this.servidos.filter((x) => x !== s);
    this.efeitos.push({ t: 0, fn: (dt, e) => {
      if (e.t < 8 || this.roteiro || !this.at) return;
      e.fim = true;
      this.fila.unshift({ tipo: 'recolher', alvo: s.obj });
    } });
  }
}
