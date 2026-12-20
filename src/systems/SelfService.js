// =============================================================================
// SelfService.js — autoatendimento na posição 1 (bomba 1): a SW4 é do jogador e
// ninguém a abastece por ele. Passo a passo, como num posto real:
//   1. paga na maquininha presa na lateral da bomba (cartão da carteira) →
//      a bomba fica LIBERADA para o valor aprovado (pré-autorização);
//   2. retira o bico do combustível escolhido (fica na mão, com a mangueira);
//   3. encaixa o bico no bocal da SW4 (portinhola abre);
//   4. aperta / solta o gatilho — o visor da bomba conta litros e R$ ao vivo
//      (o mesmo visor que os frentistas usam nas outras posições);
//   5. a trava automática para no valor pago ou com o tanque cheio;
//   6. retira o bico e devolve ao coldre → cobrança do valor final, o que
//      sobrou da reserva volta ao cartão, cupom e histórico.
// =============================================================================
import * as THREE from 'three';
import { FUELS, SIM } from '../config/fuels.config.js';

const POS = 1, CAR = 'VEICULO_001';
const TANQUE = 80;                 // L (Toyota SW4)
const LS_TANQUE = 'posto3d.sw4.tanque';
const ALCANCE = 4.3;               // m da saída da mangueira até o jogador
const brl = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');

export class SelfService {
  constructor(app) {
    this.app = app; this.engine = app.engine; this.ctx = app.ctx; this.ui = app.ui; this.audio = app.audio;
    this.wallet = app.wallet; this.terminal = app.terminal;
    this.state = 'livre';
    this.litrosTanque = parseFloat(localStorage.getItem(LS_TANQUE) || '17.5');
    this._q = new THREE.Quaternion(); this._v = new THREE.Vector3();
  }
  owns(posNum) { return posNum === POS; }
  // consumo ao dirigir a SW4 (≈ 10 km/L, cidade): metros rodados → litros a menos no tanque
  consumir(metros) {
    this.litrosTanque = Math.max(0, this.litrosTanque - metros / 10000);
    localStorage.setItem(LS_TANQUE, String(this.litrosTanque));
  }
  get pump() { return this.ctx.api[this.pumpId]; }
  get car() { return this.ctx.api[CAR]; }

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
    return this.state === 'livre' ? 'Maquininha — pagar o abastecimento (autoatendimento)' : 'Maquininha — pagamento já aprovado';
  }

  display(extra) {
    const f = this.fuel || FUELS[1];
    this.pump?.setDisplay(POS, { pos: POS, preco: f.preco, combustivel: this.fuel ? f.curto : 'AUTOATENDIMENTO', litros: this.litros || 0, total: this.total || 0, ...extra });
  }
  // compatível com UI.fuelStatus (mesma caixinha usada pelos frentistas)
  status() {
    const st = { autorizado: 'indo', na_mao: 'levando', no_tanque: 'levando', abastecendo: 'abastecendo', livre: 'fim' }[this.state] || 'fim';
    const msg = { autorizado: 'Bomba liberada — retire o bico', na_mao: 'Bico na mão — encaixe no tanque da SW4', no_tanque: 'Bico no tanque — clique no bico para apertar o gatilho', abastecendo: 'Abastecendo (você)', livre: 'Finalizado' }[this.state];
    return { posNum: POS, fuel: this.fuel || FUELS[1], total: this.total || 0, litros: this.litros || 0, alvo: this.alvo || 0, state: st, msg };
  }
  dica(msg) { this.ui.toast(msg, 5200); }

  // ------------------------------------------------------------ pagamento
  pagar() {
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
  onPump(pumpId, fuelId) {
    switch (this.state) {
      case 'livre':
        this.dica('Autoatendimento: pague primeiro na maquininha presa na lateral da bomba (o cartão está na sua carteira 👛).'); break;
      case 'autorizado':
        if (fuelId) this.pegarBico(fuelId); else this.dica('Bomba liberada: clique no bico do combustível para retirá-lo.'); break;
      case 'na_mao': this.devolver(); break;
      case 'no_tanque': case 'abastecendo':
        if (fuelId === this.fuel?.id) this.gatilho(); else this.dica('O bico está no tanque da SW4.'); break;
      default: break;
    }
  }
  labelNozzle(fuelId, base) {
    if (this.state === 'autorizado') return `Retirar o bico — ${FUELS.find((f) => f.id === fuelId)?.curto}`;
    if ((this.state === 'no_tanque' || this.state === 'abastecendo') && fuelId === this.fuel?.id) return this.state === 'abastecendo' ? 'Soltar o gatilho' : 'Apertar o gatilho (abastecer)';
    if (this.state === 'na_mao') return 'Devolver o bico à bomba';
    if (this.state === 'livre') return `${base} — pague antes na maquininha`;
    return base;
  }
  pegarBico(fuelId) {
    const n = this.pump.faces[POS].nozzles[fuelId]; if (!n) return;
    this.n = n; this.fuel = n.fuel; this.state = 'na_mao';
    this.engine.scene.attach(n.nozzle);
    this.display({ estado: 'autorizado' });
    this.audio.noiseBurst?.(0.15, { freq: 800, vol: 0.15 });
    this.dica(`Bico de ${n.fuel.curto} na mão. Leve até a portinhola da SW4 e clique no carro para encaixar.`);
  }
  devolver() {
    const n = this.n; if (!n) return;
    this.pump.group.attach(n.nozzle);
    n.nozzle.position.copy(n.home.pos); n.nozzle.rotation.copy(n.home.rot);
    n.updateHose();
    this.audio.noiseBurst?.(0.12, { freq: 500, vol: 0.12 });
    this.car?.openFlap(false);
    this.finalizar();
  }

  // ------------------------------------------------------------ carro (bocal)
  carLabel(id) {
    if (id !== CAR) return null;
    if (this.state === 'na_mao') return 'Encaixar o bico no tanque da SW4';
    if (this.state === 'no_tanque') return 'Retirar o bico do tanque';
    if (this.state === 'abastecendo') return 'Abastecendo… (solte o gatilho no bico)';
    return null;
  }
  carAction(id) {
    if (id !== CAR) return false;
    if (this.state === 'na_mao') {
      const fp = this.car.fuelPoint();
      if (fp.distanceTo(this.engine.camera.position) > 2.4) { this.dica('Chegue mais perto da portinhola de combustível.'); return true; }
      this.encaixar(); return true;
    }
    if (this.state === 'no_tanque') { this.state = 'na_mao'; this.engine.scene.attach(this.n.nozzle); this.car?.openFlap(false); this.dica('Bico retirado. Devolva-o à bomba (clique na bomba).'); return true; }
    if (this.state === 'abastecendo') { this.dica('Solte o gatilho antes de retirar o bico.'); return true; }
    return false;
  }
  // bloqueia dirigir com o bico no tanque; com o bico na mão, devolve antes
  podeDirigir(id) {
    if (id !== CAR) return true;
    if (this.state === 'no_tanque' || this.state === 'abastecendo') { this.dica('Retire o bico do tanque e devolva à bomba antes de sair com a SW4.'); return false; }
    if (this.state === 'na_mao') this.devolver();
    else if (this.state === 'autorizado') this.finalizar();   // foi embora sem abastecer: libera a reserva
    return true;
  }
  encaixar() {
    const car = this.car, n = this.n;
    car.openFlap(true);
    const flap = car.fuelPoint();
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(car.group.getWorldQuaternion(this._q));
    this.engine.scene.attach(n.nozzle);
    n.nozzle.position.copy(flap).addScaledVector(normal, 0.2).add(new THREE.Vector3(0, 0.05, 0));
    n.nozzle.lookAt(flap.clone().addScaledVector(normal, -0.5).add(new THREE.Vector3(0, -0.15, 0)));
    n.updateHose();
    this.state = 'no_tanque';
    this.alvo = Math.min(TANQUE - this.litrosTanque, this.aut.valor / this.fuel.preco);
    this.audio.noiseBurst?.(0.1, { freq: 300, vol: 0.2 });
    this.dica(`Encaixado. Tanque com ${this.litrosTanque.toFixed(1).replace('.', ',')} de ${TANQUE} L. Clique no bico para apertar o gatilho.`);
    this.ui.fuelStatus(this.status());
  }
  gatilho() {
    if (this.state === 'no_tanque') {
      if (this.litros >= this.alvo - 1e-3) {
        const cheio = this.litrosTanque + this.litros >= TANQUE - 0.05;
        this.dica(cheio ? 'O tanque está cheio. Retire o bico e devolva à bomba.' : 'O valor autorizado já foi abastecido. Retire o bico e devolva à bomba.');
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
    const aut = this.aut, litros = this.litros || 0;
    this.state = 'livre';
    if (!aut) return;
    if (litros < 0.001) {
      this.wallet.cancelar(aut.reserva);
      this.display({ estado: 'livre' });
      this.dica('Nada foi abastecido: a pré-autorização foi cancelada e o valor voltou ao cartão.');
    } else {
      this.litrosTanque = Math.min(TANQUE, this.litrosTanque + litros);
      localStorage.setItem(LS_TANQUE, String(this.litrosTanque));
      this.wallet.capturar(aut.reserva, this.total, `Abastecimento ${this.fuel.curto} · bomba 1`);
      this.display({ estado: 'finalizado' });
      const s = { pumpId: this.pumpId, posNum: POS, fuel: this.fuel, litros, total: this.total, pagamento: aut.pagamento };
      this.app.fueling.record(s);
      const sobra = aut.valor - this.total;
      if (sobra > 0.009) this.dica(`Cobrado ${brl(this.total)}. ${brl(sobra)} da pré-autorização voltaram ao cartão.`);
    }
    this.aut = null; this.n = null;
    this.ui.fuelStatus({ ...this.status(), state: 'fim' });
  }

  // ------------------------------------------------------------ quadro a quadro
  update(dt) {
    const n = this.n;
    if (this.state === 'na_mao' && n) {
      // bico na mão: à direita e abaixo da câmera, bico apontando para a frente
      const cam = this.engine.camera;
      n.nozzle.position.copy(cam.localToWorld(this._v.set(0.2, -0.26, -0.5)));
      n.nozzle.quaternion.copy(cam.quaternion).multiply(this._q.setFromEuler(new THREE.Euler(0.35, Math.PI, 0)));
      n.updateHose();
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
