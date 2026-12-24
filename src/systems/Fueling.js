// =============================================================================
// Fueling.js — simulação de abastecimento:
// escolha da bomba/posição e do combustível → frentista retira o bico →
// abre a portinhola e insere no veículo → display conta litros e R$ em tempo
// real → bico retorna ao coldre → comprovante + histórico (localStorage).
// Todos os dados de cupom são FICTÍCIOS e configuráveis.
// =============================================================================
import * as THREE from 'three';
import { FUELS, SIM } from '../config/fuels.config.js';
import { MovimentoBico, poseLevar, poseColdre, poseBocal, ficarDiante } from '../core/MovimentoBico.js';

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
    if (this.selfService?.owns(posNum)) { this.ui.toast('Na posição 1 é você quem abastece a sua SW4 (autoatendimento): mire no bico e toque na mãozinha.', 5200); return; }
    const pid = this.findPump(posNum); if (pid) this.open(pid, posNum);
  }

  open(pumpId, posNum, fuelId) {
    const ss = this.selfService; if (ss && (fuelId || ss.owns(posNum) || ss.segurando)) { ss.onPump(pumpId, fuelId, posNum); return; }   // mão do jogador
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
    const nzWorld = n.nozzle.getWorldPosition(new THREE.Vector3()); this.audio.beep(nzWorld);
    // lado da bomba no referencial DA BOMBA (as ilhas podem estar giradas)
    const fora = new THREE.Vector3(0, 0, n.side || face.side).applyQuaternion(pump.group.getWorldQuaternion(new THREE.Quaternion()));
    const naBomba = ficarDiante(nzWorld, fora, 0.62); s.naBomba = naBomba;
    const b = car?.bocal, mv = s.mv = new MovimentoBico(this.engine.scene, n.nozzle), levar = att ? poseLevar(att.group) : poseColdre(pump.group, n, 0.3);
    if (n.mangueira) n.mangueira.carro = null;
    const pontoCarro = car ? (b ? b.ponto() : car.fuelPoint()) : naBomba.pos.clone().addScaledVector(fora, 1.2), normalCarro = car ? (b ? b.normal() : new THREE.Vector3(0, 0, 1).applyQuaternion(car.group.getWorldQuaternion(new THREE.Quaternion()))) : fora.clone().negate();
    const noCarro = ficarDiante(pontoCarro, normalCarro, 0.62); s.levar = levar; s.normalCarro = normalCarro;
    const ruido = (f, v, d = 0.12) => { if (!auto) this.audio.noiseBurst?.(d, { freq: f, vol: v }); };
    const andar = (pts, fim, olhar) => { if (att) att.walkTo(pts, fim, olhar); else fim(); };
    andar([naBomba.pos], () => {
      // mão fecha no bico, tira do coldre e só então anda
      att?.segurar?.(n.nozzle);
      mv.esperar(() => !att?.segurar || att.segurou).fazer(() => { ruido(800, 0.15, 0.15); }).ir(poseColdre(pump.group, n, 0.05, 0.09), 0.3).ir(levar, 0.5).fazer(() => {
        s.state = 'levando';
        andar([naBomba.pos.clone().addScaledVector(fora, 0.2), noCarro.pos], () => {
          if (n.mangueira && car) this.barreira(n, pump, pontoCarro);
          // mão esquerda abre a portinhola e tira a tampa
          this.maoNaTampa(att, car, true);
          mv.esperar(() => !att?.maoEsquerda || !b || att.alcancou).fazer(() => { ruido(420, 0.12); car?.openFlap(true); }).esperar(() => !b || b.aberta).fazer(() => att?.maoEsquerda?.(null))
            .ir(poseBocal(car || { fuelPoint: () => pontoCarro, group: pump.group }, 0.17), 0.6).ir(poseBocal(car || { fuelPoint: () => pontoCarro, group: pump.group }, 0), 0.4)
            .fazer(() => { ruido(300, 0.2, 0.1); s.state = 'abastecendo'; if (!auto) { this.audio.pumpStart(nzWorld); this.ui.fuelStatus(s); } });
        }, noCarro.olhar);
      });
    }, naBomba.olhar);
  }
  // mão esquerda do frentista na portinhola/tampa enquanto ela se move
  maoNaTampa(att, car, on) { const b = car?.bocal; if (!b || !att?.maoEsquerda) return; att.maoEsquerda(on ? () => ({ ponto: b.pega(), normal: b.normal() }) : null); }
  // a mangueira não atravessa a lataria: plano da lateral do carro no referencial da bomba
  barreira(n, pump, ponto) { if (!n.mangueira) return; const l = pump.group.worldToLocal(ponto.clone()); n.mangueira.carro = { z: Math.abs(l.z), y: 1.2 - pump.group.position.y }; }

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
    const n = s.n, att = s.att, car = s.car, b = car?.bocal, mv = s.mv, ruido = (f, v, d = 0.12) => { if (!s.auto) this.audio.noiseBurst?.(d, { freq: f, vol: v }); };
    const fimDevolver = () => {
      pump.group.attach(n.nozzle); n.nozzle.position.copy(n.home.pos); n.nozzle.rotation.copy(n.home.rot);
      att?.segurar?.(null); ruido(500, 0.12); if (n.mangueira) n.mangueira.carro = null;
      mv.limpar(); mv.pose = null; s.mv = null; att?.goHome(); s.state = 'fim'; this.record(s);
    };
    const voltar = () => { const pts = [s.naBomba.pos]; const guardar = () => mv.ir(poseColdre(pump.group, n, 0.05, 0.09), 0.5).ir(poseColdre(pump.group, n), 0.3).fazer(fimDevolver); if (att) att.walkTo(pts, guardar, s.naBomba.olhar); else guardar(); };
    mv.esperar(() => (s.pausa = (s.pausa || 0) + 1) > 8);
    if (car) mv.ir(poseBocal(car, 0.17), 0.4);
    mv.ir(s.levar, 0.5).fazer(() => this.maoNaTampa(att, car, true)).esperar(() => !att?.maoEsquerda || !b || att.alcancou).fazer(() => { car?.openFlap(false); }).esperar(() => !b || b.fechada).fazer(() => { ruido(260, 0.15, 0.08); att?.maoEsquerda?.(null); voltar(); });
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
      s.mv?.passo(dt);
      if (s.state === 'jogador') continue;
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
