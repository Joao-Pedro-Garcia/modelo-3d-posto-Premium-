// =============================================================================
// Fueling.js — simulação de abastecimento:
// escolha da bomba/posição e do combustível → frentista retira o bico →
// abre a portinhola e insere no veículo → display conta litros e R$ em tempo
// real → bico retorna ao coldre → comprovante + histórico (localStorage).
// Todos os dados de cupom são FICTÍCIOS e configuráveis.
// =============================================================================
import * as THREE from 'three';
import { FUELS, SIM } from '../config/fuels.config.js';

const LS_HIST = 'posto3d.abastecimentos.v1';
const LS_PRICES = 'posto3d.precos.v1';
const LS_SIM = 'posto3d.sim.v1';
const pad = (n) => String(n).padStart(3, '0');
export const brl = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');

// aplica preços/dados salvos pelo usuário
export function loadPriceOverrides() {
  try {
    const p = JSON.parse(localStorage.getItem(LS_PRICES) || '{}');
    for (const f of FUELS) if (p[f.id] != null) f.preco = p[f.id];
    const s = JSON.parse(localStorage.getItem(LS_SIM) || '{}');
    Object.assign(SIM, s);
  } catch { /* ignore */ }
}
export function savePrices(map, sim) {
  for (const f of FUELS) if (map[f.id] != null) f.preco = map[f.id];
  localStorage.setItem(LS_PRICES, JSON.stringify(Object.fromEntries(FUELS.map((f) => [f.id, f.preco]))));
  if (sim) { Object.assign(SIM, sim); localStorage.setItem(LS_SIM, JSON.stringify(sim)); }
}

export class Fueling {
  constructor(engine, ctx, ui, audio) {
    this.engine = engine; this.ctx = ctx; this.ui = ui; this.audio = audio;
    this.sessions = {}; // por posição
    this.nextCupom = parseInt(localStorage.getItem('posto3d.cupom') || '1024', 10);
  }
  history() { try { return JSON.parse(localStorage.getItem(LS_HIST) || '[]'); } catch { return []; } }
  clearHistory() { localStorage.removeItem(LS_HIST); }

  findPump(posNum) {
    for (const id of Object.keys(this.ctx.api)) if (id.startsWith('BOMBA_') && this.ctx.api[id].faces?.[posNum]) return id;
    return null;
  }
  talk(posNum) {
    if (this.selfService?.owns(posNum)) { this.ui.toast('Na posição 1 é você quem abastece a sua SW4 (autoatendimento): pague na maquininha presa na lateral da bomba.', 5200); return; }
    const pid = this.findPump(posNum); if (pid) this.open(pid, posNum);
  }

  open(pumpId, posNum, fuelId) {
    if (this.selfService?.owns(posNum)) { this.selfService.onPump(pumpId, fuelId); return; }
    if (this.rotation && !this.rotation.podeAbastecer(posNum)) { this.ui.toast('Esta vaga está sem cliente agora: o carro foi embora ou está chegando.'); return; }
    const s = this.sessions[posNum];
    if (s && s.state !== 'fim') { this.ui.fuelStatus(s); return; }
    this.ui.fuelDialog({
      pumpId, posNum, fuelId, fuels: FUELS, sim: SIM,
      onConfirm: (opts) => this.start(pumpId, posNum, opts),
    });
  }

  // auto = cliente da rotatividade (sem janelas: só o visor da bomba e o histórico)
  start(pumpId, posNum, { fuelId, modo, valor, pagamento, auto = false }) {
    const pump = this.ctx.api[pumpId];
    const fuel = FUELS.find((f) => f.id === fuelId);
    const face = pump?.faces[posNum];
    const n = face?.nozzles[fuelId];
    if (!n) return;
    const car = this.ctx.api['VEICULO_' + pad(posNum)];
    const att = this.ctx.api['FRENTISTA_' + pad(posNum)];
    let alvo;
    if (modo === 'valor') alvo = valor / fuel.preco;
    else if (modo === 'litros') alvo = valor;
    else alvo = 32 + Math.random() * 24; // completar tanque (estimativa)
    const s = { pumpId, posNum, fuel, n, car, att, alvo, litros: 0, total: 0, modo, pagamento, auto, state: 'indo', t0: Date.now() };
    this.sessions[posNum] = s;
    pump.setDisplay(posNum, { pos: posNum, preco: fuel.preco, combustivel: fuel.curto, estado: 'livre' });
    if (!auto) this.ui.fuelStatus(s);
    this.audio.beep(n.nozzle.getWorldPosition(new THREE.Vector3()));
    const nzWorld = n.nozzle.getWorldPosition(new THREE.Vector3());
    // lado da bomba no referencial DA BOMBA (as ilhas podem estar giradas)
    const pq = pump.group.getWorldQuaternion(new THREE.Quaternion());
    const ldir = (x, z) => new THREE.Vector3(x, 0, z).applyQuaternion(pq);
    const nzLocal = pump.group.worldToLocal(nzWorld.clone());
    const side = Math.sign(nzLocal.z) || face.side;
    const atPump = pump.group.localToWorld(new THREE.Vector3(nzLocal.x, 0, side * 0.98)); atPump.y = 0;
    const toCar = car ? car.standPoint() : atPump.clone().add(ldir(0, side * 1.2));
    toCar.y = 0;
    const faceYaw = (p) => Math.atan2(p.x, p.z);
    const goNozzle = (after) => {
      if (!att) { after(); return; }
      att.walkTo([atPump], after, faceYaw(ldir(0, -side)));
    };
    car?.openFlap(true);
    goNozzle(() => {
      // retira o bico do coldre
      if (att) { att.holdPose(true); att.hand.attach(n.nozzle); n.nozzle.position.set(0, -0.06, 0.03); n.nozzle.rotation.set(-0.4, 0, 0); }
      this.audio.noiseBurst?.(0.15, { freq: 800, vol: 0.15 });
      s.state = 'levando';
      const proceed = () => {
        // insere no bocal do tanque
        if (car) {
          const flap = car.fuelPoint();
          const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(car.group.getWorldQuaternion(new THREE.Quaternion()));
          this.engine.scene.attach(n.nozzle);
          n.nozzle.position.copy(flap).addScaledVector(normal, 0.2).add(new THREE.Vector3(0, 0.05, 0));
          n.nozzle.lookAt(flap.clone().addScaledVector(normal, -0.5).add(new THREE.Vector3(0, -0.15, 0)));
        }
        s.state = 'abastecendo';
        if (!auto) this.audio.pumpStart(nzWorld);
        if (!auto) this.ui.fuelStatus(s);
      };
      if (att) att.walkTo([atPump.clone().add(ldir(0, side * 0.2)), toCar], proceed, car ? faceYaw(car.fuelPoint().sub(toCar)) : null);
      else proceed();
    });
  }

  stop(posNum) {
    if (this.selfService?.owns(posNum)) { this.selfService.soltar(); return; }
    const s = this.sessions[posNum];
    if (s && s.state === 'abastecendo') this.finish(s);
  }

  finish(s) {
    s.state = 'devolvendo';
    if (!s.auto) { this.audio.pumpStop(); this.audio.beep(); }
    const pump = this.ctx.api[s.pumpId];
    pump.setDisplay(s.posNum, { pos: s.posNum, preco: s.fuel.preco, combustivel: s.fuel.curto, litros: s.litros, total: s.total, estado: 'finalizado' });
    const n = s.n, att = s.att;
    const putBack = () => {
      pump.group.attach(n.nozzle);
      n.nozzle.position.copy(n.home.pos); n.nozzle.rotation.copy(n.home.rot);
      n.updateHose();
      att?.holdPose(false);
      s.car?.openFlap(false);
      att?.goHome();
      s.state = 'fim';
      this.record(s);
    };
    if (att) {
      att.hand.attach(n.nozzle); n.nozzle.position.set(0, -0.06, 0.03); n.nozzle.rotation.set(-0.4, 0, 0);
      const pq = pump.group.getWorldQuaternion(new THREE.Quaternion());
      const side = Math.sign(n.home.pos.z) || 1;
      const back = pump.group.localToWorld(new THREE.Vector3(n.home.pos.x, 0, side * 0.98)); back.y = 0;
      const dir = new THREE.Vector3(0, 0, -side).applyQuaternion(pq);
      att.walkTo([back], putBack, Math.atan2(dir.x, dir.z));
    } else putBack();
  }

  record(s) {
    const cupom = this.nextCupom++;
    localStorage.setItem('posto3d.cupom', String(this.nextCupom));
    const r = {
      tipo: 'abastecimento', cupom, quando: new Date().toISOString(), posto: SIM.nomePosto, cnpj: SIM.cnpj, endereco: SIM.endereco,
      bomba: s.pumpId, posicao: s.posNum, combustivel: s.fuel.nome, preco: s.fuel.preco,
      litros: +s.litros.toFixed(3), total: +s.total.toFixed(2), pagamento: s.pagamento, duracaoSimulada: Math.round(s.litros / SIM.vazaoLitrosPorSegundo),
    };
    const h = this.history(); h.push(r); while (h.length > 300) h.shift();
    localStorage.setItem(LS_HIST, JSON.stringify(h));
    if (!s.auto) { this.ui.receipt(r); this.ui.fuelStatus(s); }
  }

  update(dt) {
    for (const s of Object.values(this.sessions)) {
      if (s.state === 'levando' || s.state === 'devolvendo' || s.state === 'abastecendo') s.n.updateHose();
      if (s.state !== 'abastecendo') continue;
      const rate = SIM.vazaoLitrosPorSegundo * SIM.aceleracao * (s.litros < 0.4 ? 0.4 : 1);
      s.litros = Math.min(s.alvo, s.litros + rate * dt);
      s.total = Math.round(s.litros * s.fuel.preco * 100) / 100;
      s._acc = (s._acc || 0) + dt;
      if (s._acc > 0.08) {
        s._acc = 0;
        this.ctx.api[s.pumpId].setDisplay(s.posNum, { pos: s.posNum, preco: s.fuel.preco, combustivel: s.fuel.curto, litros: s.litros, total: s.total, estado: 'abastecendo' });
        if (!s.auto) this.ui.fuelStatus(s);
      }
      if (s.litros >= s.alvo - 1e-6) this.finish(s);
    }
  }
}
