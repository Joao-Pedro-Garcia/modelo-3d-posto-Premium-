// =============================================================================
// main.js — inicialização: motor, registro de elementos, sistemas e UI.
// =============================================================================
import './style.css';
import * as THREE from 'three';
import { Engine } from './systems/Engine.js';
import { BuildContext } from './core/Context.js';
import { Registry } from './core/Registry.js';
import { initMaterials } from './core/Materials.js';
import { ELEMENTS } from './config/station.config.js';
import { BUILDERS } from './builders/index.js';
import { Input } from './systems/Input.js';
import { Player, CINEMATIC } from './systems/Player.js';
import { Interaction } from './systems/Interaction.js';
import { TimeOfDay } from './systems/TimeOfDay.js';
import { Audio } from './systems/Audio.js';
import { Fueling, loadPriceOverrides } from './systems/Fueling.js';
import { Shop } from './systems/Shop.js';
import { UI } from './ui/UI.js';
import { Inspector } from './ui/Inspector.js';
import { Compare } from './ui/Compare.js';
import { Checklist } from './ui/Checklist.js';

// tipos com partes animadas (não congelar matrizes)
const DYNAMIC = new Set(['porta', 'porta_enrolar', 'veiculo', 'frentista', 'bomba', 'geladeira', 'maquina_cafe', 'persiana', 'sanitario', 'iluminacao', 'ruas', 'entorno']);

class App {
  async start() {
    const container = document.getElementById('app');
    this.engine = new Engine(container);
    this.ctx = new BuildContext(this.engine.scene);
    this.input = new Input(this.engine.renderer.domElement);
    this.audio = new Audio(this.engine.camera);
    this.registry = new Registry(this.engine.scene, this.ctx, BUILDERS);
    this.player = new Player(this.engine, this.ctx, this.input);
    this.ui = new UI(this);
    this.engine.ui = this.ui;
    this.time = new TimeOfDay(this.engine, this.ctx, this.registry);
    this.fueling = new Fueling(this.engine, this.ctx, this.ui, this.audio);
    this.shop = new Shop(this.ctx, this.ui, this.audio);
    this.ctx.services = { fueling: this.fueling, shop: this.shop, ui: this.ui, audio: this.audio, player: this.player, time: this.time };
    const fov = parseFloat(localStorage.getItem('posto3d.fov')); if (fov) { this.engine.camera.fov = fov; this.engine.camera.updateProjectionMatrix(); }
    loadPriceOverrides();
    this.ui.progress(0.02, 'Gerando texturas procedurais…');
    await tick();
    initMaterials();
    this.registry.register(ELEMENTS);
    await this.registry.buildAll((f, id) => this.ui.progress(0.05 + f * 0.9, `Construindo ${id}…`));
    this.ui.progress(0.97, 'Iluminação e reflexos…');
    await tick();
    for (const [id, obj] of this.registry.objects) this.freeze(id, obj);
    this.registry.onChange((id) => this.afterRebuild(id));
    this.time.collect();
    this.time.set(localStorage.getItem('posto3d.periodo') || 'tarde', { instant: true });
    this.engine.applyQuality(this.engine.qualityName, false);
    this.time.set(this.time.current, { instant: true });
    this.interaction = new Interaction(this.engine, this.ctx, this.player, this.input, this.ui);
    this.inspector = new Inspector(this);
    this.compare = new Compare(this);
    this.checklist = new Checklist(this);
    this.interaction.onSelect = (id) => this.inspector.select(id);
    this.player.onModeChange = () => this.ui.refreshHud();
    this.player.teleport([-1, 1.7, 7.5], [-4, 1.5, 0]);
    this.player.setMode('orbit');
    if (localStorage.getItem('posto3d.fps') !== '1') document.getElementById('fps').style.display = 'none';
    // pré-compila shaders para evitar travadas na primeira visualização
    this.engine.renderer.compile(this.engine.scene, this.engine.camera);
    this.ui.progress(1, 'Pronto');
    this.ui.hideLoading();
    this.ui.showMenu();
    this.clock = new THREE.Clock();
    this.engine.renderer.setAnimationLoop(() => this.frame());
    window.__posto = this; // depuração/automação
  }
  freeze(id, obj) {
    const d = this.registry.def(id);
    if (!obj || DYNAMIC.has(d?.tipo)) return;
    obj.updateMatrixWorld(true);
    obj.traverse((o) => { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; });
  }
  afterRebuild(id) {
    const ids = id === '*' ? [...this.registry.objects.keys()] : [id];
    for (const i of ids) {
      const obj = this.registry.objects.get(i); if (!obj) continue;
      obj.traverse((o) => { o.matrixAutoUpdate = true; o.matrixWorldAutoUpdate = true; });
      this.registry.applyTransform(obj, this.registry.def(i));
      this.ctx.collision.refreshElement(i);
      this.freeze(i, obj);
    }
    this.time.collect(); this.time.apply(this.time.state);
    this.inspector?.highlight();
  }
  setMode(m) {
    this.ui.closeModal?.();
    if (m === 'cine') this.player.startCinematic(CINEMATIC, () => { this.player.setMode('orbit'); this.ui.refreshHud(); });
    else {
      // ao entrar em 1ª/3ª pessoa a partir da vista aérea, desce no pátio
      if ((m === 'fp' || m === 'tp') && !['fp', 'tp'].includes(this.player.mode) && this.player.mode !== 'cine') this.player.setMode(m);
      else this.player.setMode(m);
    }
    this.inspector.show(m === 'inspect');
    if (m !== 'inspect' && this.compare && !this.compare.el.classList.contains('hidden')) this.compare.toggle(false);
    this.ui.refreshHud();
  }
  setTime(t) { this.time.set(t); localStorage.setItem('posto3d.periodo', t); this.ui.refreshHud(); }
  refreshPrices() {
    for (const k of ['TOTEM_001', 'PAINEL_PRECOS_001']) this.ctx.api[k]?.refresh?.();
    this.ui.toast?.('Preços atualizados');
  }
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta()), t = this.clock.elapsedTime;
    this.ctx.update(dt, t);
    this.ctx.collision.refreshDynamic();
    this.player.update(dt);
    this.interaction.update(dt);
    this.fueling.update(dt);
    this.time.update(dt);
    this.audio.update(dt, this.time.state?.night);
    if (this.inspector.helper.visible) this.inspector.helper.update();
    this.engine.render(dt);
    this._f = (this._f || 0) + dt; if (this._f > 0.5) { this._f = 0; this.ui.setFps(this.engine.stats.fps); }
  }
}
const tick = () => new Promise((r) => setTimeout(r, 0));
new App().start().catch((e) => { console.error(e); const m = document.getElementById('ld-msg'); if (m) m.textContent = 'Erro ao iniciar: ' + e.message; });
