// =============================================================================
// main.js — inicialização: motor, registro de elementos, sistemas e UI.
// =============================================================================
import './style.css';
import * as THREE from 'three';
import { ArvoresLeves } from './core/ArvoresLeves.js';
import { DetalheDistancia } from './core/DetalheDistancia.js';
import { prepararMira } from './core/MiraRapida.js';
import { LuzPronta } from './core/LuzPronta.js';
import { applySkyOcclusion } from './core/SkyOcclusion.js';
import { Engine } from './systems/Engine.js';
import { BuildContext } from './core/Context.js';
import { Registry } from './core/Registry.js';
import { initMaterialsAosPoucos, M } from './core/Materials.js';
import { loadAssets, garantirCena, cenaPronta } from './core/Assets.js';
import { prepararProgramas, enviarTexturas, aquecer, cerca, pausa, Folga } from './core/Preparo.js';
import { Diario } from './core/Diario.js';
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
import { MaosJogador } from './systems/MaosJogador.js';
import { SelfService } from './systems/SelfService.js';
import { Rotation } from './systems/Rotation.js';
import { Lanchonete } from './systems/Lanchonete.js';
import { UI } from './ui/UI.js';
import { Inspector } from './ui/Inspector.js';
import { Compare } from './ui/Compare.js';
import { Checklist } from './ui/Checklist.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { separarMultiMaterial, texturaNaUV, aplicarUV } from './core/Mesclagem.js';
import { TabelaMateriais } from './core/TabelaMateriais.js';
import { Fusao } from './core/Fusao.js';
import { LotesEstaticos } from './core/LotesEstaticos.js';
import { InstanciasRigidas } from './core/InstanciasRigidas.js';
import { OclusaoPortais, calcularAberturas } from './core/OclusaoPortais.js';
import dadosOclusao from './config/oclusao.json';

// tipos com partes animadas (não congelar matrizes)
const DYNAMIC = new Set(['atendente', 'balcao_atendimento', 'porta', 'porta_enrolar', 'veiculo', 'frentista', 'bomba', 'geladeira', 'maquina_cafe', 'persiana', 'sanitario', 'iluminacao', 'ruas', 'entorno']);
// tipos que não podem ter malhas mescladas (articulados/animados por inteiro)
// elementos que se deslocam pelo posto (nunca entram nos lotes estáticos)
const LEVE = ((q) => (q.has('leve') ? true : q.has('completo') ? false : null))(new URLSearchParams(globalThis.location?.search || ''));   // null: conforme o aparelho
const SEM_DETALHE = new URLSearchParams(globalThis.location?.search || '').has('semDetalhe');
const SEM_FUSAO = new URLSearchParams(globalThis.location?.search || '').has('semFusao');   // só para comparar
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
    const diario = this.diario = new Diario();
    this.engine = new Engine(container);
    diario.gpu(this.engine.nomeDaPlaca());
    this.engine.renderer.domElement.addEventListener('webglcontextlost', () => {
      diario.falha('a placa de vídeo parou de responder');
      diario.cartao('A placa de vídeo parou — mande um print desta caixa', diario.texto(diario.atual), true);
    });
    this.ctx = new BuildContext(this.engine.scene);
    this.input = new Input(this.engine.renderer.domElement);
    // a tela de carga e as texturas vêm antes de tudo: o boneco do jogador já usa os materiais
    this.ui = new UI(this);
    this.engine.ui = this.ui;
    diario.cartao('Da última vez o posto não terminou de abrir — mande um print desta caixa', diario.texto());
    const folga = new Folga();
    const etapa = (f, msg, nome = msg) => { this.ui.progress(f, msg); diario.etapa(nome); };
    etapa(0.02, 'Gerando texturas procedurais…');
    await tick();
    let nMat = 0;
    await initMaterialsAosPoucos(async () => { this.ui.progress(0.02 + 0.1 * Math.min(1, ++nMat / 28)); await folga.ceder(); });
    this.audio = new Audio(this.engine.camera);
    this.registry = new Registry(this.engine.scene, this.ctx, BUILDERS);
    this.player = new Player(this.engine, this.ctx, this.input);
    this.time = new TimeOfDay(this.engine, this.ctx, this.registry);
    this.fueling = new Fueling(this.engine, this.ctx, this.ui, this.audio);
    this.shop = new Shop(this.ctx, this.ui, this.audio);
    this.wallet = new Wallet();
    this.terminal = new CardTerminal(this.ui, this.audio, this.wallet);
    this.shop.terminal = this.terminal;
    this.ctx.services = { wallet: this.wallet, terminal: this.terminal, fueling: this.fueling, shop: this.shop, ui: this.ui, audio: this.audio, player: this.player, time: this.time };
    const fov = parseFloat(localStorage.getItem('posto3d.fov')); if (fov) { this.engine.camera.fov = fov; this.engine.camera.updateProjectionMatrix(); }
    loadPriceOverrides();
    await this.engine.prepararReflexo('sala'); await this.engine.prepararReflexo(localStorage.getItem('posto3d.periodo') || 'tarde');
    // espelhos refletem um interior neutro, nunca o céu
    M('espelho').envMap = this.engine.roomEnv; M('espelho').envMapIntensity = 1.6;
    etapa(0.12, 'Carregando modelos 3D…');
    this.registry.register(ELEMENTS);
    // só os carros que estão no pátio; os dos próximos clientes vêm quando chegar a vez deles
    const carros = new Set(this.registry.ids().map((id) => this.registry.def(id)).filter((d) => d.tipo === 'veiculo').map((d) => d.dims?.glb || d.posicao || 0));
    await loadAssets({ carros, aoProgresso: (f) => this.ui.progress(0.12 + 0.2 * f) });
    await this.registry.buildAll((f, id) => etapa(0.32 + f * 0.18, `Construindo ${id}…`, 'Construindo o posto'));
    etapa(0.5, 'Montando o posto…');
    await tick();
    for (const [id, obj] of this.registry.objects) { this.freeze(id, obj); await folga.ceder(); }
    this.registry.onChange((id) => this.afterRebuild(id));
    this.time.collect();
    // luz do céu ocluída sob a cobertura (pátio coberto não "brilha" como céu aberto)
    const cob = SITE.cobertura;
    this.skyOcc = { x0: cob.x0, x1: cob.x1, z0: cob.z0, z1: cob.z1 + cob.curvaSul * 0.5, yTop: cob.alturaLivre - 0.02 };
    await tick();
    await this.montarLotes(() => folga.ceder());   // antes da oclusão do céu: os materiais unificados dos lotes também a recebem
    applySkyOcclusion(this.engine.scene, this.skyOcc);
    this.time.set(localStorage.getItem('posto3d.periodo') || 'tarde', { instant: true });
    this.engine.applyQuality(this.engine.qualityName, false);
    this.time.set(this.time.current, { instant: true });
    if (LEVE ?? this.engine.isMobile) {              // celular: luminárias já calculadas numa grade (LuzPronta.js)
      etapa(0.51, 'Calculando a luz…');
      const lp = this.luzPronta = this.time.luzPronta = new LuzPronta(this.engine.scene);
      lp.recolher(); await lp.calcular(() => folga.ceder()); lp.trocar(); lp.aplicar();
      // relevo e rugosidade: menos leituras por ponto (a cor continua com 4, que é o que se vê no piso ao longe)
      this.engine.scene.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const [k, n] of [['map', 4], ['normalMap', 2], ['roughnessMap', 2]]) if (m[k]?.anisotropy > n) { m[k].anisotropy = n; if (m[k].version) m[k].needsUpdate = true; } });
    }
    if (this.luzPronta && !SEM_DETALHE) {            // e menos triângulos no que está longe (DetalheDistancia.js)
      etapa(0.515, 'Preparando o que está longe…');
      this.detalhe = new DetalheDistancia({ minimo: 1, fontesDe: (m) => this.lotes.lotes.find((l) => l.mesh === m)?.fontes.map((f) => f.o) });
      const mata = this.registry.objects.get('ENTORNO_001'); if (mata) this.arvores = new ArvoresLeves(mata); await this.detalhe.preparar(this.engine.scene, () => folga.ceder());
      console.info('Detalhe:', JSON.stringify(this.detalhe.stats));
    }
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
    this.maos = new MaosJogador(this.engine.scene, this.engine.camera); this.maos.montar();
    // rotatividade de clientes nas posições 2–6
    this.rotation = new Rotation(this);
    // lanchonete: atendente que prepara à vista e serve no balcão
    this.lanchonete = new Lanchonete(this);
    this.lanchonete.init(this.engine.scene);
    this.fueling.rotation = this.rotation;
    this.player.teleport([-1, 1.7, 7.5], [-4, 1.5, 0]);
    this.player.setMode('orbit');
    if (localStorage.getItem('posto3d.fps') !== '1') document.getElementById('fps').style.display = 'none'; else this.engine.ligarDiagnostico(true);
    // mãos e cabine entram no preparo: pegar o bico ou entrar no carro não trava na primeira vez
    const cab = this.driving.cockpit; cab.build(); cab.g.position.set(0, -40, 0); this.engine.scene.add(cab.g); if (this.maos.g) this.maos.g.visible = true;
    this.luzPronta?.aplicar();
    // programas de luz e texturas prontos ANTES do primeiro quadro, sem travar a página
    etapa(0.52, 'Preparando luzes e materiais…');
    await tick();
    // demorando? mostra quanto já foi, há quanto tempo e qual é a placa (um print basta para saber o que houve)
    let desde = performance.now(), qual = '';
    const placa = this.engine.nomeDaPlaca().replace(/^ANGLE \(|\)$/g, '').slice(0, 60);
    const contar = (msg, quanto) => {
      if (qual !== msg) { qual = msg; desde = performance.now(); }
      const s = Math.round((performance.now() - desde) / 1000); diario.quanto(`${quanto}, ${s} s nesta etapa`);
      if (s >= 5) this.ui.progress(null, `${msg} ${quanto} · ${s} s${s >= 20 ? ` · ${placa}` : ''}`);
    };
    await prepararProgramas({ ...this.basePreparo(), ...this.engine.alvosDePrograma(), aoProgresso: (f, n) => { this.ui.progress(0.52 + 0.18 * f); contar('Preparando luzes e materiais…', `${n} prontos`); } });
    etapa(0.7, 'Enviando texturas…');
    await enviarTexturas({ renderer: this.engine.renderer, raiz: this.engine.scene, aoProgresso: (f) => this.ui.progress(0.7 + 0.05 * f) });
    etapa(0.75, 'Acendendo as luzes…');
    await aquecer({ ...this.basePreparo(), alvos: this.engine.alvosDePrograma().alvos, aoProgresso: (f) => { this.ui.progress(0.75 + 0.22 * f); contar('Acendendo as luzes…', `${Math.round(f * 100)}%`); } });
    etapa(0.97, 'Primeiro quadro…');
    await pausa(30);
    window.__posto = this; // depuração/automação
    this.clock = new THREE.Clock();
    cab.g.position.set(0, 0, 0); cab.detach();
    await this.primeiroQuadro();                    // ainda por trás da tela de carga
    this.ui.progress(1, 'Pronto');
    this.ui.hideLoading();
    this.ui.showMenu();
    diario.etapa('andando pelo posto');
    this.time.preparar = (comEstado) => prepararProgramas({ ...this.basePreparo(), ...this.engine.alvosDePrograma(), comEstado });
    for (const { obj } of this.ctx.interactables) await prepararMira(obj, () => folga.ceder());
    this.congelarNos();
    this.engine.ligarResolucaoAutomatica();
    this.engine.renderer.setAnimationLoop(() => this.frame());
    this.pronto = true;
    // scripts/oclusao.cjs: mede as aberturas das alas na geometria atual → src/config/oclusao.json
    this.medirBocal = async (glb, op) => { const { acharBocal } = await import('./builders/bocal.js'), v = this.registry.baseDef('VEICULO_002'); await this.garantirCarro(glb); v.dims.glb = glb; this.registry.build('VEICULO_002'); const o = this.registry.objects.get('VEICULO_002'); await prepararMira(o); return acharBocal(o, o.children[0], this.ctx.api.VEICULO_002.wheels, op); };   // scripts/bocais.cjs
    this.calcularOclusao = (opts) => calcularAberturas(this.registry, TIPOS_NAO_OCLUSORES, SALAS.map(([nome, x0, x1, z0, z1]) => ({ nome, caixa: [x0, 0, z0, x1, SITE.pisoEdificio + SITE.peDireito, z1] })), { ...opts, lista: this.oclusao.oclusores });
  }
  // o 1º quadro em pedaços: só sombras, só a cena, cada passada de pós-processamento, e por fim o quadro inteiro
  async primeiroQuadro() {
    const e = this.engine, r = e.renderer, gl = r.getContext(), cam = e.camera, camadas = cam.layers.mask;
    const passo = async (f) => { f(); await cerca(gl); };
    // camada só com as luzes: o desenho atualiza o mapa de sombra e mais nada
    const bit = 1 << 28, luzes = []; e.scene.traverse((o) => { if (o.isLight && o.layers.mask) luzes.push(o); });
    await passo(() => {
      luzes.forEach((l) => { l.layers.mask |= bit; }); cam.layers.mask = bit; r.setRenderTarget(e._alvoLinear);
      try { r.render(e.scene, cam); } finally { r.setRenderTarget(null); cam.layers.mask = camadas; luzes.forEach((l) => { l.layers.mask &= ~bit; }); }
    });
    if (e.composer) {
      e.composer.renderToScreen = false;            // na tela os materiais teriam outros programas
      const todas = e.composer.passes, lig = todas.map((x) => x.enabled);
      for (let i = 0; i < todas.length; i++) await passo(() => { todas.forEach((x, k) => { x.enabled = lig[k] && k <= i; }); e.composer.render(0); });
      todas.forEach((x, k) => { x.enabled = lig[k]; }); e.composer.renderToScreen = true;
    }
    for (let i = 0; i < 2; i++) await passo(() => this.frame());
  }
  // partes que nunca se mexem: o Three.js não precisa percorrê-las a cada quadro para atualizar matrizes
  congelarNos() {
    const nada = () => {};
    const parado = (o) => !(o.matrixAutoUpdate || o.matrixWorldAutoUpdate || o.userData.interact || o.userData.noMerge || o.userData.spin || o.isSkinnedMesh || o.isBone || o.isLight || o.isCamera) && o.children.every(parado);
    const marcar = (o) => { if (parado(o)) o.updateMatrixWorld = nada; else o.children.forEach(marcar); };
    for (const [id, obj] of this.registry.objects) if (!DYNAMIC.has(this.registry.def(id)?.tipo)) marcar(obj);
    marcar(this.lotes.grupo);
  }
  basePreparo() { return { renderer: this.engine.renderer, cena: this.engine.scene, camera: this.engine.camera }; }
  // carros dos próximos clientes (Rotation.js): carregados e preparados fora de cena
  carroPronto(n) { return cenaPronta('carro_' + n); }
  garantirCarro(n) { return garantirCena('carro_' + n); }
  async prepararCarro(obj) {
    if (!obj) return;
    if (this.fusao) { const f = new Folga(8); await this.fusao.fundir(obj, 'carro', { ceder: () => f.ceder(), soRigidos: false }); applySkyOcclusion(this.engine.scene, this.skyOcc); }
    this.luzPronta?.aplicar(obj);
    { const f = new Folga(8); await prepararMira(obj, () => f.ceder()); }
    if (this.detalhe) { const f = new Folga(8); await this.detalhe.preparar(obj, () => f.ceder()); }
    await prepararProgramas({ ...this.basePreparo(), ...this.engine.alvosDePrograma(), raiz: obj });
    await enviarTexturas({ renderer: this.engine.renderer, raiz: obj });
    await cerca(this.engine.renderer.getContext());
  }
  // troca de qualidade: prepara os programas da nova com o posto andando na atual e só então troca
  async trocarQualidade(nome) {
    this.ui.toast('Preparando a qualidade escolhida…');
    try { await prepararProgramas({ ...this.basePreparo(), ...this.engine.alvosDePrograma(nome) }); } catch (e) { console.warn(e); }
    this.engine.applyQuality(nome);
    this.time.set(this.time.current, { instant: true });
  }
  // peças paradas de elementos diferentes com o mesmo material → uma malha por material e região
  async montarLotes(ceder) {
    const sc = this.engine.scene;
    // oclusão das alas (o que está dentro e nenhuma abertura deixa ver não é desenhado)
    this.oclusao = new OclusaoPortais(dadosOclusao, { registry: this.registry, tiposExcluidos: TIPOS_NAO_OCLUSORES });
    this.tabela = SEM_FUSAO ? null : new TabelaMateriais();
    this.fusao = this.tabela && new Fusao(this.tabela);
    this.lotes = new LotesEstaticos(sc, { celula: 8, tabela: this.tabela, regiao: (bb) => this.oclusao.alaDe(bb) });
    const fontes = [], leve = LEVE ?? this.engine.isMobile;
    for (const [id, obj] of this.registry.objects) {
      const tipo = this.registry.def(id)?.tipo;
      // celular: o que é clicável mas nunca sai do lugar (mesas, caixa, banheiro…) também entra; o clique usa a original
      const clicavel = leve && (tipo === 'sanitario' || !DYNAMIC.has(tipo));
      // o que anda pelo posto fica de fora; nos tipos com partes animadas entram só as peças fora das partes
      // interativas (se alguma mexer, o lote dela se desfaz antes do desenho do mesmo quadro — ver checar())
      if (MOVEIS.has(tipo) || NO_MERGE.has(tipo)) continue;
      obj.traverse((o) => {
        // colisores visíveis (paredes, pisos) entram: a colisão usa a original, que continua na cena
        if (!o.isMesh || o.userData.streetLight) return;
        for (let q = o; q && q !== sc; q = q.parent) if ((q.userData.interact && !clicavel) || q.userData.noMerge || q.userData.spin) return;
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
    // conjuntos rígidos (carroceria, rodas, folhas de porta, bicos…): poucas malhas por conjunto
    if (this.fusao) for (const [id, obj] of this.registry.objects) {
      const tipo = this.registry.def(id)?.tipo;
      if (tipo !== 'frentista' && tipo !== 'atendente') await this.fusao.fundir(obj, id, { ceder, soRigidos: !MOVEIS.has(tipo) });
    }
    this.tabela?.montarTexturas();
    // registra as peças de dentro das alas (as que andam pelo posto ficam de fora: sempre desenhadas)
    for (const [id, obj] of this.registry.objects) {
      if (MOVEIS.has(this.registry.def(id)?.tipo)) continue;
      obj.traverse((o) => { if (o.isMesh) this.oclusao.registrar(o, !o.matrixWorldAutoUpdate && !o.isInstancedMesh, obj); });
    }
    for (const o of this.lotes.grupo.children) this.oclusao.registrar(o, true, 'lotes');   // um grupo por sala
    if (this.fusao) console.info('Fusão:', JSON.stringify({ ...this.fusao.stats, desfeitos: undefined }), 'linhas', this.tabela.linhas.length, 'classes', this.tabela.classes.size, 'texturas', [...this.tabela.conjuntos].map(([k, c]) => k + ':' + c.imagens.length).join());
    console.info('Oclusão:', this.oclusao.alas.map((a) => a.nome + ' ' + [...a.grupos.values()].reduce((t, g) => t + g.malhas.length, 0) + ' peças, ' + a.abs.length + ' aberturas').join('; '));
    console.info('Lotes estáticos:', st.lotes, 'lotes com', st.fontes, 'peças; instâncias poupam', this.instancias.reduce((t, i) => t + i.chamadasEconomizadas(), 0), 'chamadas');
    // confere as originais depois de atualizar as matrizes e antes de desenhar (inclusive sombras)
    const antes = sc.onBeforeRender;
    sc.onBeforeRender = (...a) => { this.lotes.checar(); this.tabela?.sincronizar(); for (const i of this.instancias) i.atualizar(); this.oclusao.atualizar(a[2]); antes.apply(sc, a); };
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
    // paredes podem ter mudado: tudo volta a ser desenhado (trocar um carro não mexe em parede nenhuma)
    if (id === '*' || !TIPOS_NAO_OCLUSORES.has(this.registry.def(id)?.tipo)) this.oclusao?.desligar();
    const ids = id === '*' ? [...this.registry.objects.keys()] : [id];
    for (const i of ids) {
      const obj = this.registry.objects.get(i); if (!obj) continue;
      obj.traverse((o) => { delete o.updateMatrixWorld; o.matrixAutoUpdate = true; o.matrixWorldAutoUpdate = true; });
      this.registry.applyTransform(obj, this.registry.def(i));
      this.ctx.collision.refreshElement(i);
      this.freeze(i, obj);
    }
    this.time.collect(); this.time.apply(this.time.state);
    if (this.skyOcc) applySkyOcclusion(this.engine.scene, this.skyOcc);
    if (this.luzPronta) { this.luzPronta.recolher(); this.luzPronta.aplicar(); this.luzPronta.calcular(() => pausa(0)).then((ok) => ok && this.luzPronta.trocar()); }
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
    this.ctx.updateDepois(dt);
    this.maos?.update(dt, this.player.mode === 'fp' && !this.player.driving);
    this.time.update(dt);
    this.updateInterior(dt);
    this.audio.update(dt, this.time.state?.night);
    if (this.inspector.helper.visible) this.inspector.helper.update();
    this.fusao?.checar();
    this.engine.camera.updateMatrixWorld(); this.arvores?.atualizar(this.engine.camera);
    this.detalhe?.atualizar(this.engine.camera, this.engine.renderer.domElement.height);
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
const app = new App();
app.start().catch((e) => { console.error(e); app.diario?.falha(e.message); const m = document.getElementById('ld-msg'); if (m) m.textContent = 'Erro ao iniciar: ' + e.message; });
