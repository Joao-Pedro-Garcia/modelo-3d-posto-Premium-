// =============================================================================
// main.js — inicialização: motor, registro de elementos, sistemas e UI.
// =============================================================================
import './style.css';
import * as THREE from 'three';
import { applySkyOcclusion } from './core/SkyOcclusion.js';
import { Engine } from './systems/Engine.js';
import { BuildContext } from './core/Context.js';
import { Registry } from './core/Registry.js';
import { initMaterials, M } from './core/Materials.js';
import { loadAssets } from './core/Assets.js';
import { ELEMENTS, SITE } from './config/station.config.js';
import { BUILDERS } from './builders/index.js';
import { Input } from './systems/Input.js';
import { Driving } from './systems/Driving.js';
import { Player, CINEMATIC } from './systems/Player.js';
import { Interaction } from './systems/Interaction.js';
import { TimeOfDay } from './systems/TimeOfDay.js';
import { Audio } from './systems/Audio.js';
import { Fueling, loadPriceOverrides } from './systems/Fueling.js';
import { Shop } from './systems/Shop.js';
import { Wallet } from './systems/Wallet.js';
import { CardTerminal } from './systems/CardTerminal.js';
import { SelfService } from './systems/SelfService.js';
import { Rotation } from './systems/Rotation.js';
import { Lanchonete } from './systems/Lanchonete.js';
import { UI } from './ui/UI.js';
import { Inspector } from './ui/Inspector.js';
import { Compare } from './ui/Compare.js';
import { Checklist } from './ui/Checklist.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { separarMultiMaterial, texturaNaUV, aplicarUV } from './core/Mesclagem.js';
import { LotesEstaticos } from './core/LotesEstaticos.js';
import { InstanciasRigidas } from './core/InstanciasRigidas.js';
import { OclusaoPortais, calcularAberturas } from './core/OclusaoPortais.js';
import dadosOclusao from './config/oclusao.json';

// tipos com partes animadas (não congelar matrizes)
const DYNAMIC = new Set(['atendente', 'balcao_atendimento', 'porta', 'porta_enrolar', 'veiculo', 'frentista', 'bomba', 'geladeira', 'maquina_cafe', 'persiana', 'sanitario', 'iluminacao', 'ruas', 'entorno']);
// tipos que não podem ter malhas mescladas (articulados/animados por inteiro)
// elementos que se deslocam pelo posto (nunca entram nos lotes estáticos)
const MOVEIS = new Set(['veiculo', 'frentista', 'atendente', 'porta', 'porta_enrolar']);
// salas (células da oclusão), pelas paredes do cadastro: [nome, x0, x1, z0, z1]. Uma sala dentro de
// outra vem antes dela (a peça fica na menor que a contém).
const SALAS = [
  ['loja', -16, -7.5, -18, -12], ['wc_masc', -7.5, -4.5, -18, -12], ['wc_fem', -4.5, -1.5, -18, -12],
  ['troca_oleo', -1.5, 4.5, -18, -12], ['caixa', 4.5, 8, -15, -12], ['deposito', 4.5, 8, -18, -15],
  ['escritorio', 8, 11.8, -15.2, -9.8], ['apoio', 11.8, 15, -15.2, -9.8], ['wc_func', 8, 11.8, -18, -15.2],
  ['arquivo', 11.8, 15, -18, -15.2], ['wc_diretoria', 12.9, 15, -9.8, -7.4], ['diretoria', 8, 15, -9.8, -3],
];
// tipos que não fecham paredes para a oclusão (mexem, abrem ou são interativos)
const TIPOS_NAO_OCLUSORES = new Set([...DYNAMIC, 'veiculo', 'frentista', 'atendente', 'porta', 'porta_enrolar', 'iluminacao']);
const NO_MERGE = new Set(['atendente', 'frentista', 'iluminacao', 'porta_enrolar']);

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
    this.wallet = new Wallet();
    this.terminal = new CardTerminal(this.ui, this.audio, this.wallet);
    this.shop.terminal = this.terminal;
    this.ctx.services = { wallet: this.wallet, terminal: this.terminal, fueling: this.fueling, shop: this.shop, ui: this.ui, audio: this.audio, player: this.player, time: this.time };
    const fov = parseFloat(localStorage.getItem('posto3d.fov')); if (fov) { this.engine.camera.fov = fov; this.engine.camera.updateProjectionMatrix(); }
    loadPriceOverrides();
    this.ui.progress(0.02, 'Gerando texturas procedurais…');
    await tick();
    initMaterials();
    // espelhos refletem um interior neutro, nunca o céu
    M('espelho').envMap = this.engine.roomEnv; M('espelho').envMapIntensity = 1.6;
    this.ui.progress(0.04, 'Carregando modelos 3D…');
    await loadAssets();
    this.registry.register(ELEMENTS);
    await this.registry.buildAll((f, id) => this.ui.progress(0.05 + f * 0.9, `Construindo ${id}…`));
    this.ui.progress(0.97, 'Iluminação e reflexos…');
    await tick();
    for (const [id, obj] of this.registry.objects) this.freeze(id, obj);
    this.registry.onChange((id) => this.afterRebuild(id));
    this.time.collect();
    // luz do céu ocluída sob a cobertura (pátio coberto não "brilha" como céu aberto)
    const cob = SITE.cobertura;
    this.skyOcc = { x0: cob.x0, x1: cob.x1, z0: cob.z0, z1: cob.z1 + cob.curvaSul * 0.5, yTop: cob.alturaLivre - 0.02 };
    this.montarLotes();   // antes da oclusão do céu: os materiais unificados dos lotes também a recebem
    applySkyOcclusion(this.engine.scene, this.skyOcc);
    this.time.set(localStorage.getItem('posto3d.periodo') || 'tarde', { instant: true });
    this.engine.applyQuality(this.engine.qualityName, false);
    this.time.set(this.time.current, { instant: true });
    this.interaction = new Interaction(this.engine, this.ctx, this.player, this.input, this.ui);
    this.inspector = new Inspector(this);
    this.compare = new Compare(this);
    this.checklist = new Checklist(this);
    this.interaction.onSelect = (id) => this.inspector.select(id);
    this.player.onModeChange = () => this.ui.refreshHud();
    this.driving = new Driving(this.engine, this.ctx, this.player, this.input, this.ui, this.audio);
    this.ctx.services.driving = this.driving;
    // autoatendimento da posição 1 (SW4 do jogador): depois da cena montada
    this.selfService = new SelfService(this);
    this.fueling.selfService = this.selfService;
    this.selfService.init();
    // rotatividade de clientes nas posições 2–6
    this.rotation = new Rotation(this);
    // lanchonete: atendente que prepara à vista e serve no balcão
    this.lanchonete = new Lanchonete(this);
    this.lanchonete.init(this.engine.scene);
    this.fueling.rotation = this.rotation;
    this.player.teleport([-1, 1.7, 7.5], [-4, 1.5, 0]);
    this.player.setMode('orbit');
    if (localStorage.getItem('posto3d.fps') !== '1') document.getElementById('fps').style.display = 'none'; else this.engine.ligarDiagnostico(true);
    // pré-compila shaders para evitar travadas na primeira visualização
    this.engine.renderer.compile(this.engine.scene, this.engine.camera);
    this.ui.progress(1, 'Pronto');
    this.ui.hideLoading();
    this.ui.showMenu();
    this.clock = new THREE.Clock();
    this.engine.renderer.setAnimationLoop(() => this.frame());
    window.__posto = this; // depuração/automação
    // scripts/oclusao.cjs: mede as aberturas das alas na geometria atual → src/config/oclusao.json
    this.calcularOclusao = (opts) => calcularAberturas(this.registry, TIPOS_NAO_OCLUSORES, SALAS.map(([nome, x0, x1, z0, z1]) => ({ nome, caixa: [x0, 0, z0, x1, SITE.pisoEdificio + SITE.peDireito, z1] })), { ...opts, lista: this.oclusao.oclusores });
  }
  // peças paradas de elementos diferentes com o mesmo material → uma malha por material e região
  montarLotes() {
    const sc = this.engine.scene;
    // oclusão das alas (o que está dentro e nenhuma abertura deixa ver não é desenhado)
    this.oclusao = new OclusaoPortais(dadosOclusao, { registry: this.registry, tiposExcluidos: TIPOS_NAO_OCLUSORES });
    this.lotes = new LotesEstaticos(sc, { celula: 8, regiao: (bb) => this.oclusao.alaDe(bb) });
    const fontes = [];
    for (const [id, obj] of this.registry.objects) {
      const tipo = this.registry.def(id)?.tipo;
      // o que anda pelo posto fica de fora; nos tipos com partes animadas entram só as peças fora das partes
      // interativas (se alguma mexer, o lote dela se desfaz antes do desenho do mesmo quadro — ver checar())
      if (MOVEIS.has(tipo) || NO_MERGE.has(tipo)) continue;
      obj.traverse((o) => {
        // colisores visíveis (paredes, pisos) entram: a colisão usa a original, que continua na cena
        if (!o.isMesh || o.userData.streetLight) return;
        for (let q = o; q && q !== sc; q = q.parent) if (q.userData.interact || q.userData.noMerge || q.userData.spin) return;
        if (this.lotes.candidata(o)) fontes.push({ o, id });
      });
    }
    const st = this.lotes.montar(fontes);
    // bicos das bombas (16 cópias do mesmo conjunto por bomba) → instâncias
    this.instancias = [];
    for (const [id, obj] of this.registry.objects) {
      if (this.registry.def(id)?.tipo !== 'bomba') continue;
      const bicos = Object.values(this.ctx.api[id]?.faces || {}).flatMap((f) => Object.values(f.nozzles || {}).map((n) => n.nozzle)).filter(Boolean);
      if (bicos.length > 1) this.instancias.push(new InstanciasRigidas(bicos, obj));
    }
    // registra as peças de dentro das alas (as que andam pelo posto ficam de fora: sempre desenhadas)
    for (const [id, obj] of this.registry.objects) {
      if (MOVEIS.has(this.registry.def(id)?.tipo)) continue;
      obj.traverse((o) => { if (o.isMesh) this.oclusao.registrar(o, !o.matrixWorldAutoUpdate && !o.isInstancedMesh, obj); });
    }
    for (const o of this.lotes.grupo.children) this.oclusao.registrar(o, true, 'lotes');   // um grupo por sala
    console.info('Oclusão:', this.oclusao.alas.map((a) => a.nome + ' ' + [...a.grupos.values()].reduce((t, g) => t + g.malhas.length, 0) + ' peças, ' + a.abs.length + ' aberturas').join('; '));
    console.info('Lotes estáticos:', st.lotes, 'lotes com', st.fontes, 'peças; instâncias poupam', this.instancias.reduce((t, i) => t + i.chamadasEconomizadas(), 0), 'chamadas');
    // confere as originais depois de atualizar as matrizes e antes de desenhar (inclusive sombras)
    const antes = sc.onBeforeRender;
    sc.onBeforeRender = (...a) => { this.lotes.checar(); for (const i of this.instancias) i.atualizar(); this.oclusao.atualizar(a[2]); antes.apply(sc, a); };
  }
  freeze(id, obj) {
    const d = this.registry.def(id);
    if (!obj) return;
    if (!obj.userData.merged && !NO_MERGE.has(d?.tipo)) { mergeStatic(obj); obj.userData.merged = true; }
    if (DYNAMIC.has(d?.tipo)) return;
    obj.updateMatrixWorld(true);
    obj.traverse((o) => { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; });
  }
  afterRebuild(id) {
    this.engine.cacheSombras?.invalidar();
    this.oclusao?.desligar();   // a geometria pode ter mudado: tudo volta a ser desenhado
    const ids = id === '*' ? [...this.registry.objects.keys()] : [id];
    for (const i of ids) {
      const obj = this.registry.objects.get(i); if (!obj) continue;
      obj.traverse((o) => { o.matrixAutoUpdate = true; o.matrixWorldAutoUpdate = true; });
      this.registry.applyTransform(obj, this.registry.def(i));
      this.ctx.collision.refreshElement(i);
      this.freeze(i, obj);
    }
    this.time.collect(); this.time.apply(this.time.state);
    if (this.skyOcc) applySkyOcclusion(this.engine.scene, this.skyOcc);
    this.inspector?.highlight();
  }
  setMode(m) {
    this.ui.closeModal?.();
    if (this.driving?.active) this.driving.exit();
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
  // Câmera dentro da edificação (Ala A: x -16..8, z -18..-12; Ala B: x 8..15,
  // z -18..-3; até o forro): reflexos de interior e céu atenuado.
  updateInterior(dt) {
    const c = this.engine.camera.position;
    const inA = c.x > -16 && c.x < 8 && c.z > -18 && c.z < -12.05;
    const inB = c.x > 8.05 && c.x < 15 && c.z > -18 && c.z < -3;
    const inside = (inA || inB) && c.y < 3.05;
    this._in = this._in ?? 0;
    this._in += ((inside ? 1 : 0) - this._in) * Math.min(1, dt * 12);
    if (dt === 0) this._in = inside ? 1 : 0;
    const night = this.time.nightLevel || 0;
    this.engine.setInterior(this._in, night);
    if (this.time.hemi) this.time.hemi.intensity = this.time.hemiBase * (1 - 0.3 * this._in);
  }
  frame() {
    const t0 = performance.now();
    const dt = Math.min(0.05, this.clock.getDelta()), t = this.clock.elapsedTime;
    this.ctx.update(dt, t);
    this.ctx.collision.refreshDynamic();
    this.player.update(dt);
    this.driving.update(dt);
    this.interaction.update(dt);
    this.fueling.update(dt);
    this.selfService.update(dt);
    this.rotation.update(dt);
    this.lanchonete.update(dt);
    this.time.update(dt);
    this.updateInterior(dt);
    this.audio.update(dt, this.time.state?.night);
    if (this.inspector.helper.visible) this.inspector.helper.update();
    const tLog = performance.now() - t0;
    this.engine.render(dt);
    this._log = (this._log || 0) + tLog; this._nLog = (this._nLog || 0) + 1;
    this._f = (this._f || 0) + dt; if (this._f > 0.5) { this._f = 0; this.ui.setFps(this.engine.stats.fps, this.engine.lerDiagnostico(), this._log / this._nLog); this._log = 0; this._nLog = 0; }
  }
}
// Otimização: mescla malhas estáticas de um elemento que compartilham o mesmo
// material (menos chamadas de desenho). Peças interativas e colisores ficam
// separados para continuar clicáveis/editáveis.
const matCache = new Map();
function canonical(m) {
  // unifica materiais idênticos criados separadamente (somente os não animados)
  if (Object.keys(m.userData || {}).length || (m.emissive && m.emissive.getHex() !== 0) || m.isShaderMaterial) return m;
  const key = [m.type, m.color?.getHex(), m.roughness, m.metalness, m.map?.uuid, m.normalMap?.uuid, m.roughnessMap?.uuid, m.transparent, m.opacity, m.side, m.depthWrite, m.transmission, m.clearcoat, m.envMapIntensity, m.wireframe, m.polygonOffset, m.polygonOffsetFactor].join('|');
  if (!matCache.has(key)) matCache.set(key, m);
  return matCache.get(key);
}
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const groups = new Map();
  const skip = (o) => { for (let p = o; p && p !== root.parent; p = p.parent) if (p.userData.interact || p.userData.noMerge || !p.visible) return true; return false; };
  // faces de materiais diferentes viram peças separadas, para cada uma entrar na mesclagem do seu material
  separarMultiMaterial(root, (o) => o.userData.isCollider || o.userData.streetLight || skip(o) || o.matrixWorld.determinant() < 0);
  const uvDe = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    if (o.userData.isCollider || o.userData.streetLight || o.material.visible === false || skip(o)) return;
    if (o.matrixWorld.determinant() < 0) return;
    o.material = canonical(o.material);
    // mesmo material com outra repetição de textura → material único, repetição na UV
    const tu = texturaNaUV(o.material);
    const mat = tu ? tu.mat : o.material;
    if (tu) uvDe.set(o, tu.uv);
    const k = mat.uuid + '|' + o.castShadow + '|' + o.receiveShadow + '|' + o.renderOrder;
    (groups.get(k) || groups.set(k, { mat, list: [] }).get(k)).list.push(o);
  });
  for (const { mat, list } of groups.values()) {
    if (list.length < 2) continue;
    const geos = [];
    for (const m of list) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (uvDe.has(m)) aplicarUV(g, uvDe.get(m));
      g.morphAttributes = {};
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.renderOrder = list[0].renderOrder;
    mesh.userData.elementId = root.userData.elementId; mesh.name = 'mesclado';
    for (const m of list) m.parent.remove(m);
    root.add(mesh);
  }
}
const tick = () => new Promise((r) => setTimeout(r, 0));
new App().start().catch((e) => { console.error(e); const m = document.getElementById('ld-msg'); if (m) m.textContent = 'Erro ao iniciar: ' + e.message; });
