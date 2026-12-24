// =============================================================================
// Rotation.js — rotatividade de clientes nas posições 2 a 6 (a 1 é a SW4 do
// jogador, autoatendimento). Ciclo de cada posição:
//   parado → o frentista abastece (visor da bomba ao vivo) → o carro vai embora
//   pela pista → vaga vazia alguns segundos → chega outro carro → …
// Começa com os carros de luxo já estacionados; depois entram os populares do
// Brasil (HB20, Onix, Renegade, Toro, S10) misturados aos de luxo.
// Trajetos: carro de frente para o norte entra direto pela avenida e sai pelo
// corredor norte (z ≈ −6) e por uma faixa lateral; carro de frente para o sul
// entra pela faixa lateral e pelo corredor norte e sai direto para a avenida.
// Só um carro anda por vez (sem trombadas entre eles); para se o jogador estiver
// na frente. Se o jogador dirigir um carro da rotatividade, a vaga espera.
// =============================================================================
import * as THREE from 'three';
import { FUELS } from '../config/fuels.config.js';

const LUXO = [
  { glb: 1, nome: 'BMW X5' }, { glb: 2, nome: 'Audi R8 V10 Plus' }, { glb: 3, nome: 'Mercedes SLS AMG' },
  { glb: 4, nome: 'Range Rover' }, { glb: 5, nome: 'Porsche 911 RWB' },
];
const POPULARES = [
  { glb: 7, nome: 'Hyundai HB20' }, { glb: 8, nome: 'Chevrolet Onix' }, { glb: 9, nome: 'Jeep Renegade' },
  { glb: 10, nome: 'Fiat Toro (picape)' }, { glb: 11, nome: 'Chevrolet S10 (picape)' },
];
const AV_Z = 10.8;            // faixa da avenida usada para chegar/sair
const CORREDOR_Z = -6.0;      // corredor norte, entre as ilhas e a loja
// faixa de circulação: o corredor entre as vagas 3 e 6 (x ≈ −0,9) é o único com folga para um
// carro passar entre carros parados; a faixa oeste (x ≈ −17,6) raspava no carro da vaga 2
const FAIXA = { 2: -0.9, 4: -0.9, 3: -0.9, 5: -0.9, 6: -0.9 };
const V_MAX = 4.2, ACEL = 1.6;
const pad = (n) => String(n).padStart(3, '0');
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Rotation {
  constructor(app) {
    this.app = app; this.ctx = app.ctx; this.reg = app.registry;
    this.ativo = localStorage.getItem('posto3d.rotatividade') !== 'off';
    this.fila = [...POPULARES];                  // primeiro os populares, depois tudo misturado
    this.movendo = null;                          // id do carro que está andando
    this.vagas = [];
    for (let p = 2; p <= 6; p++) {
      const id = 'VEICULO_' + pad(p), d = this.reg.baseDef(id);
      if (!d) continue;
      const ry = THREE.MathUtils.degToRad(d.rot[1]);
      const f = new THREE.Vector2(Math.cos(ry), -Math.sin(ry));   // +X do carro no mundo (x, z)
      this.vagas.push({ pos: p, id, home: new THREE.Vector2(d.pos[0], d.pos[2]), ry, norte: f.y < 0, fase: 'parado', t: rnd(8, 35), sess: null });
    }
  }
  proximo() {
    if (!this.fila.length) this.fila = [...LUXO, ...POPULARES].sort(() => Math.random() - 0.5);
    // não repete um modelo que já está no pátio
    const noPatio = new Set(this.vagas.map((v) => this.reg.baseDef(v.id).dims.glb));
    let i = this.fila.findIndex((m) => !noPatio.has(m.glb)); if (i < 0) i = 0;
    return this.fila.splice(i, 1)[0];
  }
  pumpOf(pos) { return this.app.fueling.findPump(pos); }

  // ------------------------------------------------------------- trajetos
  caminho(v, entrando) {
    const P = (x, z) => new THREE.Vector3(x, 0, z), H = v.home, L = FAIXA[v.pos];
    const lado = Math.sign(L - H.x) || 1;      // de que lado fica a faixa
    const longe = (x) => x + (x < 0 ? -22 : 22);
    if (v.norte) {
      if (entrando) return [P(H.x - 22, AV_Z), P(H.x - 6, AV_Z), P(H.x - 0.7, 7.4), P(H.x, 4.4), P(H.x, 2.2), P(H.x, H.y)];
      return [P(H.x, H.y), P(H.x, -2.5), P(H.x, -4.6), P(H.x + lado * 2.2, CORREDOR_Z), P(L - lado * 2.0, CORREDOR_Z), P(L, -4.2), P(L, -1), P(L, 4.4), P(L + (L < 0 ? 0.3 : 0.6), 8.2), P(longe(L), AV_Z)];
    }
    if (entrando) return [P(longe(L), AV_Z), P(L + (L < 0 ? 0.3 : 0.6), 8.2), P(L, 4.4), P(L, -1), P(L, -4.2), P(L - lado * 2.0, CORREDOR_Z), P(H.x + lado * 2.2, CORREDOR_Z), P(H.x, -4.6), P(H.x, -2.5), P(H.x, H.y)];
    return [P(H.x, H.y), P(H.x, 4.4), P(H.x + 0.7, 7.4), P(H.x + 6, AV_Z), P(H.x + 22, AV_Z)];
  }
  // ------------------------------------------------------------- troca do modelo (reconstrói o elemento)
  trocar(v, modelo) {
    const d = this.reg.baseDef(v.id);
    d.dims.glb = modelo.glb; d.nome = `${modelo.nome} — posição ${v.pos}`;
    this.reg.build(v.id);
    this.app.afterRebuild(v.id);
    const api = this.ctx.api[v.id];
    api?.setLights?.((this.app.time.nightLevel || 0) > 0.6);
  }
  // o próximo carro é carregado e preparado escondido; só entra na avenida quando está completo
  async prepararChegada(v) {
    if (this.preparando) return;
    this.preparando = v.id; v.fase = 'preparando';
    let modelo = this.proximo();
    try {
      if (!(await this.app.garantirCarro(modelo.glb))) {          // sem rede: usa um dos que já estão no aparelho
        modelo = [...LUXO, ...POPULARES].find((m) => this.app.carroPronto(m.glb)) || modelo;
      }
      this.trocar(v, modelo); this.mostrar(v, false);
      await this.app.prepararCarro(this.reg.objects.get(v.id));
    } catch (e) { console.warn('Preparo do carro:', e); }
    this.preparando = null; v.fase = 'pronto';
  }
  mostrar(v, on) { const o = this.reg.objects.get(v.id); if (o) o.visible = on; this.ctx.collision.entries.forEach((e) => { if (e.elementId === v.id) e.enabled = on; }); }

  iniciarMovimento(v, entrando) {
    const pts = this.caminho(v, entrando);
    v.curva = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    v.len = v.curva.getLength(); v.s = 0; v.vel = entrando ? V_MAX * 0.8 : 0; v.entrando = entrando;
    this.movendo = v.id;
    const o = this.reg.objects.get(v.id);
    o.traverse((x) => { x.matrixAutoUpdate = true; x.matrixWorldAutoUpdate = true; });
    this.posicionar(v, 0);
  }
  posicionar(v, u) {
    const o = this.reg.objects.get(v.id); if (!o) return;
    const p = v.curva.getPointAt(Math.min(1, u)), t = v.curva.getTangentAt(Math.min(1, u));
    o.position.set(p.x, 0, p.z);
    o.rotation.set(0, Math.atan2(-t.z, t.x), 0);
  }

  // ------------------------------------------------------------- quadro a quadro
  update(dt) {
    if (!this.ativo || !this.vagas.length) return;
    const fu = this.app.fueling, drv = this.app.driving;
    for (const v of this.vagas) {
      // jogador dirigindo este carro: a vaga espera; ao sair longe da vaga, o carro "vai embora"
      if (drv?.active === v.id) { if (this.movendo === v.id) this.movendo = null; v.fase = 'dirigido'; continue; }   // jogador pegou o carro (até andando)
      if (v.fase === 'dirigido') {
        const o = this.reg.objects.get(v.id);
        const longe = o && new THREE.Vector2(o.position.x, o.position.z).distanceTo(v.home) > 1.5;
        v.fase = longe ? 'abandonado' : 'parado'; v.t = longe ? 12 : rnd(6, 15);
      }
      v.t -= dt;
      const s = fu.sessions[v.pos];
      switch (v.fase) {
        case 'parado':      // esperando o frentista (ou o jogador já pediu um abastecimento)
          if (s && s.state !== 'fim') { v.fase = 'abastecendo'; break; }
          if (v.t <= 0) {
            const f = pick(FUELS.filter((x) => x.tipo === 'gasolina' || Math.random() < 0.3));
            const modo = Math.random() < 0.7 ? 'valor' : 'cheio';
            fu.start(this.pumpOf(v.pos), v.pos, { fuelId: f.id, modo, valor: pick([50, 80, 100, 120, 150, 200]), pagamento: pick(['Cartão de crédito', 'Cartão de débito', 'PIX', 'Dinheiro']), auto: true });
            v.fase = 'abastecendo';
          }
          break;
        case 'abastecendo':
          if (s?.jogador && s.state === 'fim' && !(s.litros > 0)) { v.fase = 'parado'; v.t = rnd(15, 30); break; }   // o jogador só pegou e devolveu o bico
          if (!s || s.state === 'fim') { v.fase = 'pagando'; v.t = rnd(3, 6); }
          break;
        case 'pagando':     // tempo de pagar e fechar a porta
          if (v.t <= 0 && !this.movendo && this.livreFrente(v, true)) this.iniciarMovimento(v, false), v.fase = 'saindo';
          break;
        case 'saindo': case 'chegando':
          this.andar(v, dt);
          break;
        case 'abandonado':
          if (v.t <= 0) { this.mostrar(v, false); v.fase = 'vazio'; v.t = rnd(6, 14); }
          break;
        case 'vazio':
          if (v.t <= 0 && !this.movendo) {
            if (this.app.prepararCarro) { this.prepararChegada(v); break; }
            this.trocar(v, this.proximo());
            this.iniciarMovimento(v, true); v.fase = 'chegando';
          }
          break;
        case 'pronto':      // carro novo já carregado e pronto para desenhar
          if (!this.movendo) { this.mostrar(v, true); this.iniciarMovimento(v, true); v.fase = 'chegando'; }
          break;
        default: break;
      }
    }
  }
  // jogador (a pé) na frente do carro: espera
  // jogador (a pé ou no carro que dirige) na frente: espera
  livreFrente(v, parado) {
    const o = this.reg.objects.get(v.id), drv = this.app.driving;
    if (!o) return true;
    const alvo = drv?.active ? (drv.active === v.id ? null : drv.g?.position) : this.app.player.pos;
    if (!alvo) return true;
    const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(o.quaternion);
    const rel = new THREE.Vector3(alvo.x - o.position.x, 0, alvo.z - o.position.z);
    const ahead = rel.dot(fwd), side = Math.abs(rel.cross(fwd).y);
    const largura = drv?.active ? 2.2 : 1.4;   // um carro ocupa mais que uma pessoa
    return !(ahead > 0 && ahead < (parado ? 4.5 : 5.5) + (drv?.active ? 2.3 : 0) && side < largura);
  }
  // pedido manual de abastecimento só com o cliente estacionado na vaga
  podeAbastecer(pos) {
    const v = this.vagas.find((x) => x.pos === pos);
    return !v || v.fase === 'parado' || v.fase === 'abastecendo';
  }
  andar(v, dt) {
    const api = this.ctx.api[v.id];
    const resta = v.len - v.s;
    let alvo = Math.min(V_MAX, Math.sqrt(Math.max(0, 2 * ACEL * (v.entrando ? resta : 999))) + 0.15);
    if (!this.livreFrente(v, false)) {
      alvo = 0; v.bloq = (v.bloq || 0) + dt;
      if (v.bloq > 5 && !v.buzinou) { v.buzinou = true; this.app.audio?.horn?.(); this.app.ui.toast('🚗 Bi-bi! Um cliente quer passar — saia da frente do carro.'); }
    } else { v.bloq = 0; v.buzinou = false; }
    v.vel += Math.max(-ACEL * 2.5 * dt, Math.min(ACEL * dt, alvo - v.vel));
    const ds = Math.max(0, v.vel) * dt;
    const u0 = v.s / v.len;
    v.s = Math.min(v.len, v.s + ds);
    const u = v.s / v.len;
    this.posicionar(v, u);
    // rodas: giro pela distância e esterço pela curvatura
    if (api?.wheels) {
      const t0 = v.curva.getTangentAt(Math.min(1, u0)), t1 = v.curva.getTangentAt(Math.min(1, u + 1e-4));
      const dh = Math.atan2(-t1.z, t1.x) - Math.atan2(-t0.z, t0.x);
      const k = ds > 1e-5 ? Math.atan2(Math.sin(dh), Math.cos(dh)) / ds : 0;
      const steer = THREE.MathUtils.clamp(Math.atan(2.7 * k), -0.6, 0.6);
      for (const wh of api.wheels) {
        (wh.userData.spin || wh).rotation.z -= (ds / (api.wheelR || 0.33)) * (wh.userData.side || 1);
        if (wh.userData.front) wh.rotation.y = steer;
      }
    }
    v._acc = (v._acc || 0) + dt;
    if (v._acc > 0.1) { v._acc = 0; this.ctx.elementMoved(v.id); }
    if (v.s >= v.len - 1e-3) {
      this.movendo = null;
      if (v.entrando) {   // estacionou: posição exata da vaga
        const o = this.reg.objects.get(v.id);
        this.reg.applyTransform(o, this.reg.def(v.id)); this.ctx.elementMoved(v.id);
        for (const wh of api?.wheels || []) if (wh.userData.front) wh.rotation.y = 0;
        v.fase = 'parado'; v.t = rnd(4, 10);
      } else { this.mostrar(v, false); v.fase = 'vazio'; v.t = rnd(5, 12); }
    }
  }
}
