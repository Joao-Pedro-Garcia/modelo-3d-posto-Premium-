// =============================================================================
// SelfService.js — o jogador abastece com as próprias mãos, em qualquer bomba. Cada
// toque na mãozinha faz UMA coisa: a do que está na mira.
//   bico no coldre  → pega o bico (fica na mão, com a mangueira)
//   tampinha        → com o bico na mão: abre, encaixa e abastece; sem o bico: abre/fecha
//   abastecendo     → para; parado → tira o bico
//   bomba           → devolve o bico
// Na posição 1 (a SW4 é do jogador) dá para pagar antes na maquininha (a bomba trava
// no valor) ou depois, ao devolver o bico. Nas outras posições quem paga é o cliente.
// =============================================================================
import * as THREE from 'three';
import { FUELS, SIM } from '../config/fuels.config.js';
import { MovimentoBico, poseColdre, poseBocal, poseLevar } from '../core/MovimentoBico.js';

const POS = 1, CAR = 'VEICULO_001';
const TANQUE = 80;                 // L (Toyota SW4)
const LS_TANQUE = 'posto3d.sw4.tanque';
const ALCANCE = 4.3;               // m da saída da mangueira até o jogador
const _MAO = new THREE.Matrix4(), _P = new THREE.Vector3(), _QM = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, Math.PI - 0.1, 0, 'YXZ')), _UM = new THREE.Vector3(1, 1, 1);
const brl = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');

export class SelfService {
  constructor(app) {
    this.app = app; this.engine = app.engine; this.ctx = app.ctx; this.ui = app.ui; this.audio = app.audio;
    this.wallet = app.wallet; this.terminal = app.terminal;
    this.state = 'livre';
    this.litrosTanque = parseFloat(localStorage.getItem(LS_TANQUE) || '17.5');
    this._q = new THREE.Quaternion(); this._v = new THREE.Vector3();
    this.pos = POS; this.carId = CAR; this.divida = null;
  }
  owns(posNum) { return posNum === POS || (posNum === this.pos && this.segurando); }
  get segurando() { return this.state === 'na_mao' || this.state === 'no_tanque' || this.state === 'abastecendo'; }
  get meu() { return this.carId === CAR; }
  // consumo ao dirigir a SW4 (≈ 10 km/L, cidade): metros rodados → litros a menos no tanque
  consumir(metros) {
    this.litrosTanque = Math.max(0, this.litrosTanque - metros / 10000);
    localStorage.setItem(LS_TANQUE, String(this.litrosTanque));
  }
  get pump() { return this.ctx.api[this.pumpId]; }
  get car() { return this.ctx.api[this.carId]; }

  // monta a maquininha no suporte, na lateral da bomba (lado −x da cabeça), virada para a posição 1
  init() {
    this.pumpId = this.app.fueling.findPump(POS);
    const pump = this.pump; if (!pump) return;
    const g = this.terminal.build();
    const bb = new THREE.Box3();
    pump.group.updateMatrixWorld(true);
    const inv = pump.group.matrixWorld.clone().invert();
    pump.group.traverse((o) => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); } });
    const side = pump.faces[POS].side;
    g.rotation.y = -Math.PI / 2;                                  // placa encostada na lateral −x
    g.position.set(bb.min.x - 0.001, 1.02, side * 0.16);
    pump.group.add(g);
    this.ctx.interact(g, { label: () => this.labelTerminal(), icon: '💳', action: () => this.pagar() });
    this.display({ estado: 'livre' });
    this.flap = null;
  }
  labelTerminal() {
    if (this.divida) return `Maquininha — pagar ${brl(this.divida.total)}`;
    return this.state === 'livre' ? 'Maquininha — pagar o abastecimento (autoatendimento)' : 'Maquininha — pagamento já aprovado';
  }

  display(extra) {
    const f = this.fuel || FUELS[1];
    this.pump?.setDisplay(this.pos, { pos: this.pos, preco: f.preco, combustivel: this.fuel || this.pos !== POS ? f.curto : 'AUTOATENDIMENTO', litros: this.litros || 0, total: this.total || 0, ...extra });
  }
  // compatível com UI.fuelStatus (mesma caixinha usada pelos frentistas)
  status() {
    const st = { autorizado: 'indo', na_mao: 'levando', no_tanque: 'levando', abastecendo: 'abastecendo', livre: 'fim' }[this.state] || 'fim';
    const msg = { autorizado: 'Bomba liberada — retire o bico', na_mao: 'Bico na mão — mire na tampinha do tanque', no_tanque: this.litros > 0.001 ? 'Parado — tire o bico e devolva à bomba' : 'Bico no tanque', abastecendo: 'Abastecendo (você)', livre: 'Finalizado' }[this.state];
    return { posNum: this.pos, fuel: this.fuel || FUELS[1], total: this.total || 0, litros: this.litros || 0, alvo: this.alvo || 0, state: st, msg };
  }
  dica(msg) { this.ui.toast(msg, 5200); }

  // ------------------------------------------------------------ pagamento
  pagar() {
    if (this.divida) { this.cobrarDivida(); return; }
    if (this.state !== 'livre') { this.dica('O pagamento já foi aprovado: retire o bico e abasteça a sua SW4.'); return; }
    this.terminal.pagar({
      titulo: 'BOMBA 1 · POS 1', completar: 400,
      onAprovado: (info) => {
        this.aut = info; this.state = 'autorizado'; this.litros = 0; this.total = 0; this.fuel = null;
        this.display({ estado: 'autorizado', valorAutorizado: info.valor });
        this.audio.beep();
        this.dica(`Bomba 1 liberada (${info.cheio ? 'completar, até ' : ''}${brl(info.valor)}). Retire o bico do combustível que quiser.`);
      },
    });
  }

  // ------------------------------------------------------------ bomba (bicos, visor)
  onPump(pumpId, fuelId, posNum = POS) {
    if (this.segurando) {
      if (this.state === 'na_mao') { if (pumpId === this.pumpId) this.devolver(); else this.dica('Este bico é da outra bomba.'); }
      else if (fuelId === this.fuel?.id && pumpId === this.pumpId) this.bocalAction(this.carId);
      else this.dica('O bico está no tanque. Mire na tampinha para tirar.');
      return;
    }
    if (fuelId) { this.pegarBico(fuelId, posNum, pumpId); return; }
    this.dica(this.divida ? `Falta pagar ${brl(this.divida.total)} na maquininha.` : 'Mire num bico e toque na mãozinha para pegar. Pague antes na maquininha ou depois de abastecer.');
  }
  labelNozzle(fuelId, base, posNum = POS) {
    const f = FUELS.find((x) => x.id === fuelId);
    if (this.state === 'na_mao') return 'Devolver o bico';
    if (this.segurando) return fuelId === this.fuel?.id && posNum === this.pos ? this.bocalLabel(this.carId) : base;
    return `Pegar o bico — ${f?.curto || base}`;
  }
  pegarBico(fuelId, posNum = POS, pumpId = null) {
    if (this.segurando) return;
    if (this.divida && posNum === POS) { this.dica(`Pague antes os ${brl(this.divida.total)} na maquininha.`); return; }
    const s = this.app.fueling.sessions?.[posNum];
    if (s && s.state !== 'fim') { this.dica('O frentista está atendendo este carro. Escolha outra bomba ou espere ele terminar.'); return; }
    const pid = pumpId || this.app.fueling.findPump(posNum), n = this.ctx.api[pid]?.faces[posNum]?.nozzles[fuelId]; if (!n) return;
    if (posNum !== POS && this.state === 'autorizado') this.finalizar();          // desistiu da posição 1: devolve a reserva
    this.pos = posNum; this.pumpId = pid; this.carId = 'VEICULO_' + String(posNum).padStart(3, '0');
    this.n = n; this.fuel = n.fuel; this.state = 'na_mao'; this.litros = 0; this.total = 0; this.alvo = 0;
    if (posNum !== POS && this.app.fueling.sessions) this.sess = this.app.fueling.sessions[posNum] = { state: 'jogador', jogador: true, posNum, fuel: n.fuel, litros: 0, total: 0, alvo: 0 };
    if (n.mangueira) n.mangueira.carro = null;
    const mv = this.mv = new MovimentoBico(this.engine.scene, n.nozzle), g = this.pump.group;
    this.app.maos?.segurar(n.nozzle); this.darLugar(true);
    mv.ir(poseColdre(g, n, 0.05, 0.08), 0.18).ir((o) => this.poseMao(o), 0.32);
    if (!this.app.maos) this.engine.scene.attach(n.nozzle);
    this.display({ estado: 'autorizado' }); this.vibrar(18);
    this.audio.noiseBurst?.(0.15, { freq: 800, vol: 0.15 });
    this.dica(`Bico de ${n.fuel.curto} na mão. Mire na tampinha do tanque e toque na mãozinha.`);
  }
  // o frentista desta posição sai da frente da tampinha enquanto o jogador abastece, e depois volta
  darLugar(on) {
    const at = this.ctx.api['FRENTISTA_' + String(this.pos).padStart(3, '0')], c = this.car; if (!at?.walkTo || !at.group) return;
    if (!on) { if (this._saiu) { this._saiu = false; at.goHome?.(); } return; }
    if (!c?.fuelPoint || at.busy) return;
    const p = at.group.getWorldPosition(new THREE.Vector3()), b = c.fuelPoint(), d = p.clone().sub(b).setY(0); if (d.length() > 1.7) return;
    const eixo = new THREE.Vector3(1, 0, 0).applyQuaternion(c.group.getWorldQuaternion(this._q)).setY(0).normalize(), s = Math.sign(d.dot(eixo)) || 1;
    const alvo = b.clone().addScaledVector(eixo, s * 1.9).add(d.addScaledVector(eixo, -d.dot(eixo))); alvo.y = p.y; this._saiu = true; at.walkTo([alvo], () => {}, null);
  }
  vibrar(ms) { try { navigator.vibrate?.(ms); } catch { /* sem vibração */ } }
  // bico na mão: 1ª pessoa → à direita e abaixo dos olhos; 3ª pessoa → na mão do boneco
  poseMao(out) {
    const p = this.app.player; if (p.mode === 'tp' && p.avatar) return poseLevar(p.avatar)(out);
    const c = this.engine.camera, t = performance.now() * 0.001, anda = Math.min(1, (this._vel || 0) / 2.2);
    c.updateMatrixWorld(); return out.multiplyMatrices(c.matrixWorld, _MAO.compose(_P.set(0.19 * Math.min(1, 0.58 + 0.34 * (c.aspect || 1)) + Math.sin(t * 5.5) * 0.006 * anda, -0.225 + Math.abs(Math.sin(t * 5.5)) * 0.01 * anda + Math.sin(t * 1.4) * 0.002, -0.55), _QM, _UM));
  }
  devolver() {
    const n = this.n; if (!n) return;
    const mv = this.mv || new MovimentoBico(this.engine.scene, n.nozzle);
    const g = this.pump.group, fim = () => { mv.limpar(); mv.pose = null; g.attach(n.nozzle); n.nozzle.position.copy(n.home.pos); n.nozzle.rotation.copy(n.home.rot); this.app.maos?.segurar(null); this.mvFim = null; if (n.mangueira) n.mangueira.carro = null; };
    if (this.app.maos) { this.mvFim = mv.limpar().ir(poseColdre(g, n, 0.05, 0.08), 0.3).ir(poseColdre(g, n), 0.18).fazer(fim); } else fim();
    this.mv = null; this.vibrar(18);
    this.audio.noiseBurst?.(0.12, { freq: 500, vol: 0.12 });
    this.car?.openFlap(false); this.darLugar(false);
    this.finalizar();
  }

  // ------------------------------------------------------------ carro
  // na lataria (fora da tampinha): só ajuda se o jogador está com o bico
  carLabel(id) {
    if (id === this.carId && this.segurando && this.pertoDoBocal(id, 1.5)) return this.bocalLabel(id);
    if (this.state === 'na_mao') return 'Mire na tampinha do tanque para abastecer';
    return null;
  }
  carAction(id) {
    if (this.state === 'na_mao' || (this.segurando && id === this.carId)) { if (this.state !== 'na_mao' || this.pertoDoBocal(id, 1.5)) this.bocalAction(id); else this.dica('Mire na tampinha do tanque, na lateral do carro.'); return true; }
    return false;
  }
  pertoDoBocal(id, d) { const c = this.ctx.api[id]; return !!c?.fuelPoint && c.fuelPoint().distanceTo(this.engine.camera.position) < d; }
  bocalLabel(id) {
    const c = this.ctx.api[id];
    if (this.state === 'na_mao') return 'Encaixar o bico e abastecer';
    if (this.segurando && id === this.carId) return this.state === 'abastecendo' ? 'Parar de abastecer' : 'Tirar o bico do tanque';
    return c?.bocal && !c.bocal.fechada ? 'Fechar a tampinha' : 'Abrir a tampinha';
  }
  bocalAction(id) {
    const c = this.ctx.api[id]; if (!c) return;
    if (this.state === 'na_mao') {
      if (!this.pertoDoBocal(id, 2.6)) { this.dica('Chegue mais perto da tampinha do tanque.'); return; }
      if (this.ocupado(id)) { this.dica('O frentista está abastecendo este carro.'); return; }
      this.encaixar(id); this.aoEncaixar = () => this.gatilho(); if (!this.mv) { this.aoEncaixar(); this.aoEncaixar = null; } return;
    }
    if (this.segurando && id === this.carId) {
      if (this.state === 'abastecendo') { this.soltar(); return; }
      this.aoEncaixar = null; this.state = 'na_mao'; this.vibrar(18); this.audio.noiseBurst?.(0.1, { freq: 420, vol: 0.14 });
      if (this.mv) this.mv.limpar().ir(poseBocal(c, 0.17), 0.28).ir((o) => this.poseMao(o), 0.35); else this.engine.scene.attach(this.n.nozzle);
      if (this.app.maos) this.app.maos.segurar(this.n.nozzle);
      this.dica('Bico na mão. Mire na bomba e toque na mãozinha para devolver.'); return;
    }
    if (this.ocupado(id)) { this.dica('O frentista está abastecendo este carro.'); return; }
    if (!c.bocal) { c.openFlap?.(true); return; }
    this.abrirTampinha(c, c.bocal.fechada);
  }
  ocupado(id) { return Object.values(this.app.fueling.sessions || {}).some((s) => s.car && s.car === this.ctx.api[id] && s.state !== 'fim' && s.state !== 'jogador'); }
  abrirTampinha(c, on) {
    const b = c.bocal, m = this.app.maos; this.vibrar(12); this.audio.noiseBurst?.(0.1, { freq: on ? 420 : 260, vol: 0.14 });
    m?.maoEsquerda(() => ({ ponto: b.pega(), normal: b.normal() })); c.openFlap(on, () => m?.maoEsquerda(null));
  }
  // bloqueia dirigir com o bico no tanque; com o bico na mão, devolve antes
  podeDirigir(id) {
    if (this.segurando && id === this.carId && this.state !== 'na_mao') { this.dica('Tire o bico do tanque antes de sair com o carro.'); return false; }
    this.ctx.api[id]?.bocal?.abrir(false);
    if (id !== CAR) { if (this.state === 'na_mao') this.devolver(); return true; }
    if (this.divida) { this.dica(`Falta pagar ${brl(this.divida.total)} na maquininha da bomba 1.`); return false; }
    if (this.state === 'no_tanque' || this.state === 'abastecendo') { this.dica('Retire o bico do tanque e devolva à bomba antes de sair com a SW4.'); return false; }
    if (this.state === 'na_mao') this.devolver();
    else if (this.state === 'autorizado') this.finalizar();   // foi embora sem abastecer: libera a reserva
    return true;
  }
  encaixar(id = this.carId) {
    this.carId = id; const car = this.car, n = this.n, b = car.bocal;
    this.state = 'no_tanque'; this.vibrar(12);
    const cabe = this.meu ? TANQUE - this.litrosTanque : (this.falta ??= 18 + Math.random() * 24);
    this.alvo = Math.min(cabe, this.aut && this.pos === POS ? this.aut.valor / this.fuel.preco : Infinity);
    if (!this.mv) { car.openFlap(true); }
    else {
      if (n.mangueira && b) this.app.fueling.barreira?.(n, this.pump, b.ponto());
      const chegou = () => { this.audio.noiseBurst?.(0.1, { freq: 300, vol: 0.2 }); this.vibrar(25); const f = this.aoEncaixar; this.aoEncaixar = null; f?.(); };
      this.mv.limpar();
      if (b && !b.aberta) { this.abrirTampinha(car, true); this.mv.esperar(() => b.aberta); } else car.openFlap(true);
      this.mv.ir(poseBocal(car, 0.17), 0.35).ir(poseBocal(car, 0), 0.25).fazer(chegou);
    }
    this.ui.fuelStatus(this.status());
  }
  gatilho() {
    if (this.state === 'no_tanque') {
      if (this.litros >= this.alvo - 1e-3) {
        const cheio = this.litrosTanque + this.litros >= TANQUE - 0.05;
        this.dica(cheio ? 'O tanque está cheio. Tire o bico e devolva à bomba.' : 'O valor autorizado já foi abastecido. Tire o bico e devolva à bomba.');
        return;
      }
      this.state = 'abastecendo'; this.audio.pumpStart(this.n.nozzle.getWorldPosition(this._v));
    } else if (this.state === 'abastecendo') { this.soltar(); return; }
    this.ui.fuelStatus(this.status());
  }
  soltar(motivo) {
    if (this.state !== 'abastecendo') return;
    this.state = 'no_tanque'; this.audio.pumpStop();
    this.display({ estado: 'autorizado' });
    if (motivo) { this.audio.beep(); this.dica(motivo); }
    this.ui.fuelStatus(this.status());
  }

  // ------------------------------------------------------------ fechamento
  finalizar() {
    const aut = this.aut, litros = this.litros || 0, total = this.total || 0, meu = this.meu;
    this.state = 'livre'; this.falta = undefined;
    if (this.sess) { this.sess.litros = litros; this.sess.state = 'fim'; this.sess = null; }
    if (meu && litros > 0.001) { this.litrosTanque = Math.min(TANQUE, this.litrosTanque + litros); localStorage.setItem(LS_TANQUE, String(this.litrosTanque)); }
    const recibo = (pagamento, auto = false) => this.app.fueling.record({ pumpId: this.pumpId, posNum: this.pos, fuel: this.fuel, litros, total, pagamento, auto });
    if (aut && this.pos === POS) {
      if (litros < 0.001) { this.wallet.cancelar(aut.reserva); this.display({ estado: 'livre' }); this.dica('Nada foi abastecido: a pré-autorização foi cancelada e o valor voltou ao cartão.'); }
      else {
        this.wallet.capturar(aut.reserva, total, `Abastecimento ${this.fuel.curto} · bomba 1`); this.display({ estado: 'finalizado' }); recibo(aut.pagamento);
        const sobra = aut.valor - total; if (sobra > 0.009) this.dica(`Cobrado ${brl(total)}. ${brl(sobra)} da pré-autorização voltaram ao cartão.`);
      }
      this.aut = null;
    } else if (litros < 0.001) { this.display({ estado: 'livre' }); }
    else {
      this.display({ estado: 'finalizado' });
      if (this.pos === POS) { this.divida = { total, litros, fuel: this.fuel, pumpId: this.pumpId, recibo }; this.cobrarDivida(); }
      else { recibo('Pago pelo cliente', true); this.dica(`Prontinho: ${litros.toFixed(1).replace('.', ',')} L (${brl(total)}). O cliente pagou e agradeceu!`); }
    }
    this.n = null;
    this.ui.fuelStatus({ ...this.status(), state: 'fim', msg: undefined });
    if (this.pos !== POS) { this.pos = POS; this.carId = CAR; this.pumpId = this.app.fueling.findPump(POS); this.fuel = null; this.litros = 0; this.total = 0; }
  }
  cobrarDivida() {
    const d = this.divida; if (!d) return;
    this.dica(`Agora pague ${brl(d.total)} na maquininha.`);
    this.terminal.pagar?.({ titulo: 'BOMBA 1 · POS 1', valor: d.total, reserva: false, onAprovado: (info) => { this.divida = null; this.audio.beep(); d.recibo(info.pagamento); this.display({ estado: 'livre' }); }, onCancelar: () => this.dica('Quando quiser, pague na maquininha presa na lateral da bomba 1.') });
  }

  // ------------------------------------------------------------ quadro a quadro
  update(dt) {
    const n = this.n, pj = this.app.player.pos;
    if (this._pj) this._vel = (this._vel || 0) * 0.85 + 0.15 * Math.hypot(pj.x - this._pj.x, pj.z - this._pj.z) / Math.max(dt, 1e-3); this._pj = { x: pj.x, z: pj.z };
    this.mv?.passo(dt); this.mvFim?.passo(dt);
    // a mão larga o bico quando ele já está no tanque e o jogador se afasta
    if (this.app.maos && n && this.state !== 'na_mao' && this.mv) this.app.maos.segurar(n.nozzle.getWorldPosition(this._v).distanceTo(this.engine.camera.position) < 1.25 ? n.nozzle : null);
    if (this.state === 'na_mao' && n) {
      // a mangueira tem comprimento: o jogador não passa do alcance
      const out = this.pump.group.localToWorld(n.outlet.clone());
      const p = this.app.player.pos, dx = p.x - out.x, dz = p.z - out.z, d = Math.hypot(dx, dz);
      if (d > ALCANCE) {
        p.x = out.x + (dx / d) * ALCANCE; p.z = out.z + (dz / d) * ALCANCE;
        if (!this._avisoMang || performance.now() - this._avisoMang > 4000) { this._avisoMang = performance.now(); this.dica('A mangueira não alcança mais longe.'); }
      }
    }
    if (this.state !== 'abastecendo') return;
    const rate = SIM.vazaoLitrosPorSegundo * SIM.aceleracao * (this.litros < 0.4 ? 0.4 : 1);
    this.litros = Math.min(this.alvo, this.litros + rate * dt);
    this.total = Math.round(this.litros * this.fuel.preco * 100) / 100;
    this._acc = (this._acc || 0) + dt;
    if (this._acc > 0.08) { this._acc = 0; this.display({ estado: 'abastecendo' }); this.ui.fuelStatus(this.status()); }
    if (this.litros >= this.alvo - 1e-6) {
      const cheio = this.litrosTanque + this.litros >= TANQUE - 0.05;
      this.soltar(cheio ? 'Clique! Trava automática: tanque cheio.' : 'Clique! Valor autorizado atingido.');
    }
  }
}
