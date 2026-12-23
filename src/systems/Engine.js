// =============================================================================
// Engine.js — renderizador, cena, câmera, pós-processamento e presets gráficos.
// =============================================================================
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { carregarReflexo } from '../core/Reflexos.js';
import { ResolucaoAutomatica } from '../core/ResolucaoAutomatica.js';
import { instalarOrdemPorMaterial } from '../core/OrdemPorMaterial.js';
import { luzesEmLaco } from '../core/LuzesDeArea.js';
import { instalarRecorteTransmissao } from '../core/RecorteTransmissao.js';
import { instalarCacheSombras } from '../core/CacheSombras.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const PARAM = new URLSearchParams(globalThis.location?.search || '');   // só para medir/comparar
export const QUALITY = {
  baixa: { label: 'Baixa (celulares)', pixelRatio: 0.8, shadows: true, shadowMap: 1024, ao: false, bloom: false, smaa: false, antialias: false, tex: 0.5 },
  media: { label: 'Média', pixelRatio: 1, shadows: true, shadowMap: 2048, ao: false, bloom: true, smaa: true, antialias: false, tex: 0.75 },
  alta: { label: 'Alta', pixelRatio: 1.25, shadows: true, shadowMap: 4096, ao: true, bloom: true, smaa: true, antialias: false, tex: 1 },
  ultra: { label: 'Ultra (AAA)', pixelRatio: 2, shadows: true, shadowMap: 4096, ao: true, bloom: true, smaa: true, antialias: false, tex: 1 },
};

export class Engine {
  constructor(container) {
    this.container = container;
    const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
    this.isMobile = isMobile;
    // celular: suavização de bordas da própria placa (quase de graça nelas); no computador quem faz é o SMAA
    this.renderer = new THREE.WebGLRenderer({ antialias: isMobile, powerPreference: 'high-performance', preserveDrawingBuffer: false, stencil: false });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    // PCF direto: a biblioteca aposentou o PCFSoft e o trocava por este no 1º quadro — e com isso jogava
    // fora todos os programas já preparados e recompilava tudo com a página travada
    r.shadowMap.type = THREE.PCFShadowMap;
    // mapa de sombra do sol em cache: só redesenha o que se move (resultado idêntico)
    this.cacheSombras = instalarCacheSombras(r);
    if (isMobile) this.cacheSombras.intervalo = 2;   // sombra de quem anda: quadro sim, quadro não
    // vidro com transmissão: só redesenha a parte da tela atrás dele
    this.recorte = instalarRecorteTransmissao(r);
    if (isMobile || PARAM.has('ordem')) instalarOrdemPorMaterial(r);
    container.appendChild(r.domElement);
    RectAreaLightUniformsLib.init();
    if (!PARAM.has('luzesOriginais')) luzesEmLaco();   // (parâmetro só para comparar)
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xcfd8e2, 120, 900);
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 5000);
    this.camera.position.set(-1, 1.7, 8);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.reflexos = new Map();   // nome do horário (ou 'sala') → imagem de reflexo pronta (Reflexos.js)
    this.roomEnv = null;
    this.envScene = null;
    this.qualityName = localStorage.getItem('posto3d.qualidade') || (isMobile ? 'baixa' : 'alta');
    this.settings = { ...QUALITY[this.qualityName] };
    this.composer = null;
    this.size = { w: 1, h: 1 };
    this.onResize = this.onResize.bind(this);
    addEventListener('resize', this.onResize);
    this.applyQuality(this.qualityName, false);
    this.onResize();
    this.stats = { fps: 60, frames: 0, acc: 0 };
  }

  applyQuality(name, persist = true) {
    if (!QUALITY[name]) name = 'alta';
    this.qualityName = name;
    this.settings = { ...QUALITY[name] };
    if (persist) localStorage.setItem('posto3d.qualidade', name);
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, this.auto && name === 'baixa' ? this.auto.razao : this.settings.pixelRatio));
    r.shadowMap.enabled = this.settings.shadows;
    this.scene.traverse((o) => {
      if (o.isDirectionalLight && o.castShadow) {
        o.shadow.mapSize.set(this.settings.shadowMap, this.settings.shadowMap);
        if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
      }
      if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
    });
    this.buildComposer();
  }

  // destinos em que a cena é desenhada na qualidade dada (ver prepararProgramas): com pós-processamento,
  // num alvo linear; sem, na tela — e os opacos também na passada de transmissão dos vidros
  alvosDePrograma(nome = this.qualityName) {
    const s = QUALITY[nome] || this.settings;
    this._alvoLinear ||= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    return (s.ao || s.bloom || s.smaa) ? { alvos: [this._alvoLinear] } : { alvos: [null], soOpacosEm: this._alvoLinear };
  }
  nomeDaPlaca() {
    const gl = this.renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  }

  buildComposer() {
    const { w, h } = this.size;
    if (this.composer) this.composer.dispose?.();
    const s = this.settings;
    const usePost = s.ao || s.bloom || s.smaa;
    if (!usePost) { this.composer = null; return; }
    const pr = this.renderer.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 0 });
    const comp = new EffectComposer(this.renderer, rt);
    comp.setPixelRatio(pr);
    comp.setSize(w, h);
    comp.addPass(new RenderPass(this.scene, this.camera));
    if (s.ao) {
      const ao = new GTAOPass(this.scene, this.camera, w, h);
      ao.output = GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.85;
      ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 12 });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      // O GTAO desenha normais/profundidade com material único, que ignora o
      // recorte alfa das folhas: os cartões de folhagem apareceriam como
      // retângulos escuros contra o céu. Eles ficam fora do buffer do AO.
      const renderAO = ao.render.bind(ao);
      // a lista dos "sem AO" é refeita a cada 120 quadros (antes: varredura da cena inteira a cada quadro)
      let semAO = null, idade = 0;
      ao.render = (...args) => {
        if (!semAO || ++idade > 120) { semAO = []; idade = 0; this.scene.traverse((o) => { if (o.userData.noAO) semAO.push(o); }); }
        const hidden = [];
        for (const o of semAO) if (o.visible) { o.visible = false; hidden.push(o); }
        // a passada de normais do AO não usa sombra: não redesenha o mapa de sombra (o da passada
        // principal deste quadro continua valendo)
        const sm = this.renderer.shadowMap, au = sm.autoUpdate; sm.autoUpdate = false;
        try { renderAO(...args); } finally { sm.autoUpdate = au; hidden.forEach((o) => { o.visible = true; }); }
      };
      comp.addPass(ao);
      this.aoPass = ao;
    } else this.aoPass = null;
    if (s.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.18, 0.5, 0.92);
      comp.addPass(this.bloom);
    } else this.bloom = null;
    comp.addPass(new OutputPass());
    if (s.smaa) comp.addPass(new SMAAPass());
    this.composer = comp;
  }

  // Reflexo pronto de um horário, ou 'sala': ambiente neutro de interior, usado nos espelhos e quando a
  // câmera está dentro da edificação (evita que o céu ilumine/reflita dentro das salas).
  async prepararReflexo(nome) {
    if (this.reflexos.has(nome)) return;
    let rt = PARAM.has('reflexoOriginal') ? null : await carregarReflexo(nome, this.renderer, this.pmrem);
    if (!rt && nome === 'sala') {
      const room = new RoomEnvironment(); rt = this.pmrem.fromScene(room, 0.04);
      room.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    }
    if (rt) this.reflexos.set(nome, rt);
    if (nome === 'sala') this.roomEnv = rt.texture;
  }

  // Ambiente de reflexos (PMREM) gerado a partir do céu atual
  updateEnvironment(sky, nome = null) {
    if (!sky) return;
    if (!this.envScene) { this.envScene = new THREE.Scene(); }
    const clone = sky.clone();
    clone.material = sky.material;
    this.envScene.children.length = 0;
    this.envScene.add(clone);
    const old = this.envRT, pronto = this.reflexos.get(nome);
    this.envRT = pronto || this.pmrem.fromScene(this.envScene, 0, 0.1, 3000);
    if (!this.inside) {
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = this.envIntensity ?? 0.35;
    }
    if (old && ![...this.reflexos.values()].includes(old)) old.dispose();
  }

  // Chamado a cada quadro: troca o ambiente de reflexão conforme a câmera está
  // dentro (sala) ou fora (pátio). f = 0..1 já suavizado.
  setInterior(f, night = 0) {
    this.inside = f > 0.5;
    if (this.inside) {
      this.scene.environment = this.roomEnv;
      this.scene.environmentIntensity = 0.42 + 0.1 * (1 - night);
    } else if (this.envRT) {
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = this.envIntensity ?? 0.35;
    }
  }

  onResize() {
    const w = this.container.clientWidth || innerWidth, h = this.container.clientHeight || innerHeight;
    this.size = { w, h };
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) { this.composer.setSize(w, h); this.aoPass?.setSize?.(w, h); }
  }

  render(dt) {
    const now = performance.now(); const real = this._last ? (now - this._last) / 1000 : dt; this._last = now;
    this.stats.frames++; this.stats.acc += real;
    const st = this.stats;
    if (this.auto && this.qualityName === 'baixa' && this._rodando) this.auto.quadro(now, real * 1000);
    st.pior = Math.max(st.pior || 0, real * 1000);
    if (st.acc > 0.5) { st.fps = Math.round(st.frames / st.acc); st.piorMs = Math.round(st.pior); st.pior = 0; st.frames = 0; st.acc = 0; }
    if (!this.diag) { if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera); return; }
    // diagnóstico (só com "Mostrar FPS" ligado): tempo de CPU do desenho, tempo de GPU, chamadas e triângulos
    const r = this.renderer, gl = r.getContext(), d = this.diag, info = r.info;
    info.autoReset = false; info.reset();
    let q = null;
    if (d.ext && !d.pendente) { q = gl.createQuery(); gl.beginQuery(d.ext.TIME_ELAPSED_EXT, q); }
    const t0 = performance.now();
    if (this.composer) this.composer.render(dt); else r.render(this.scene, this.camera);
    d.cpuRender += performance.now() - t0; d.n++;
    if (q) { gl.endQuery(d.ext.TIME_ELAPSED_EXT); d.pendente = q; }
    if (d.pendente && gl.getQueryParameter(d.pendente, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(d.ext.GPU_DISJOINT_EXT)) { d.gpu += gl.getQueryParameter(d.pendente, gl.QUERY_RESULT) / 1e6; d.ng++; }
      gl.deleteQuery(d.pendente); d.pendente = null;
    }
    d.calls = info.render.calls; d.tri = info.render.triangles;
    info.autoReset = true;
  }

  // celular na qualidade baixa: a resolução sobe até onde o aparelho aguenta (chamar com o posto já aberto)
  ligarResolucaoAutomatica() {
    this._rodando = true;
    if (!this.isMobile || this.auto || PARAM.has('fixa')) return;
    this.auto = new ResolucaoAutomatica({ maximo: Math.min(devicePixelRatio || 1, 3), aplicar: (x) => { if (this.qualityName === 'baixa') { this.renderer.setPixelRatio(x); this.onResize(); } } });
    if (this.qualityName === 'baixa') this.auto.aplicar(this.auto.razao);
  }

  // liga/desliga o diagnóstico (texto do FPS); não muda nada na imagem
  ligarDiagnostico(on) {
    if (!on) { this.diag = null; return; }
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.diag = { ext: gl.getExtension('EXT_disjoint_timer_query_webgl2'), pendente: null, cpuRender: 0, n: 0, gpu: 0, ng: 0, calls: 0, tri: 0,
      gpuNome: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
  }
  // médias desde a última leitura
  lerDiagnostico() {
    const d = this.diag; if (!d) return null;
    const c = this.renderer.domElement;
    const o = { cpuRender: d.n ? d.cpuRender / d.n : 0, gpu: d.ng ? d.gpu / d.ng : null, calls: d.calls, tri: d.tri, gpuNome: d.gpuNome, w: c.width, h: c.height, pr: this.renderer.getPixelRatio() };
    d.cpuRender = 0; d.n = 0; d.gpu = 0; d.ng = 0;
    return o;
  }

  screenshot() {
    this.render(0);
    return this.renderer.domElement.toDataURL('image/png');
  }
}
