// =============================================================================
// CacheSombras.js — mapa de sombra do sol em cache (sem mudar um pixel).
//
// O mapa de sombra do sol era redesenhado a cada quadro com TODA a cena
// (~2 mil chamadas de desenho e milhões de triângulos), e no modo "alta" duas
// vezes por quadro (a passada do GTAO chama renderer.render de novo). Mas o sol
// só se move na transição de horário e quase tudo que lança sombra é parado.
//
// Aqui:
//  • as malhas que lançam sombra são vigiadas a cada quadro (matriz, geometria,
//    material, visibilidade); a primeira vez que uma muda de estado ela passa a
//    "dinâmica" para sempre e o cache estático é refeito sem ela;
//  • a profundidade das estáticas fica guardada numa textura; a cada quadro em
//    que algo dinâmico mexeu, copia-se o cache para o mapa (blit) e desenham-se
//    só as dinâmicas por cima; se nada mexeu, o mapa fica como está.
// O teste de profundidade guarda o mínimo de todas as superfícies, em qualquer
// ordem: o mapa resultante é idêntico ao de desenhar tudo de uma vez.
// =============================================================================
import * as THREE from 'three';

export const CAMADA_ESTATICA = 30;
export const CAMADA_DINAMICA = 31;
const BIT_E = 1 << CAMADA_ESTATICA, BIT_D = (1 << CAMADA_DINAMICA) | 0;

// Vigia as malhas que lançam sombra. Puro (sem WebGL): testável no Node.
export class VigiaSombras {
  constructor() {
    this.reg = new Map(); // objeto → registro
    this.quadro = 0;
    this.assado = false; // cache estático já foi gerado
  }

  // Percorre a cena como o WebGLShadowMap: para em objetos invisíveis, considera
  // malhas/linhas/pontos com castShadow nas camadas da câmera.
  // Devolve { refazer, mexeu }: refazer = cache estático inválido;
  // mexeu = alguma dinâmica mudou (ou sumiu/apareceu) desde o último quadro.
  varrer(cena, mascaraCamera = 1) {
    const q = ++this.quadro;
    let refazer = !this.assado, mexeu = false;
    const visita = (o) => {
      if (o.visible === false) return;
      if ((o.isMesh || o.isLine || o.isPoints) && o.castShadow && (o.layers.mask & mascaraCamera) !== 0) {
        let r = this.reg.get(o);
        const sempre = o.isSkinnedMesh || (o.morphTargetInfluences && o.morphTargetInfluences.length > 0) || !o.isMesh;
        if (!r) {
          r = { m: new Float64Array(16), geo: null, ver: -1, iver: -1, n: -1, mat: null, mv: true, dc: -1, visto: 0, din: this.assado || sempre };
          this.reg.set(o, r);
          this.marcar(o, r.din);
          if (r.din) mexeu = true;
          this.gravar(o, r);
        } else {
          const mudou = this.mudou(o, r) || r.visto !== q - 1;
          if (mudou) {
            this.gravar(o, r);
            if (r.din) mexeu = true;
            else { r.din = true; this.marcar(o, true); refazer = true; mexeu = true; }
          } else if (sempre && !r.din) { r.din = true; this.marcar(o, true); refazer = true; }
          if (sempre) mexeu = true;
        }
        r.visto = q;
      }
      const ch = o.children;
      for (let i = 0, n = ch.length; i < n; i++) visita(ch[i]);
    };
    visita(cena);
    // o que sumiu (invisível, removido ou sem castShadow) desde o último quadro
    for (const [o, r] of this.reg) {
      if (r.visto === q) continue;
      if (r.visto === q - 1) { // acabou de sumir
        if (r.din) mexeu = true;
        else { r.din = true; this.marcar(o, true); refazer = true; mexeu = true; }
      }
      if (q - r.visto > 600 && o.parent === null) this.reg.delete(o); // descartado de vez
    }
    if (refazer) this.assado = true;
    return { refazer, mexeu };
  }

  marcar(o, din) {
    o.layers.mask = (o.layers.mask & ~(BIT_E | BIT_D)) | (din ? BIT_D : BIT_E);
  }

  gravar(o, r) {
    r.m.set(o.matrixWorld.elements);
    const g = o.geometry?.userData.base || o.geometry;   // versão reduzida de longe (DetalheDistancia) conta como a mesma peça
    r.geo = g; r.ver = g?.attributes?.position?.version ?? -1; r.dc = g?.drawRange?.count ?? -1;
    r.iver = o.instanceMatrix ? o.instanceMatrix.version : -1; r.n = o.isInstancedMesh ? o.count : -1;
    r.mat = o.material; r.mv = Array.isArray(o.material) ? true : o.material?.visible !== false;
  }

  mudou(o, r) {
    const e = o.matrixWorld.elements, m = r.m;
    for (let i = 0; i < 16; i++) if (e[i] !== m[i]) return true;
    const g = o.geometry?.userData.base || o.geometry;
    if (g !== r.geo || (g?.attributes?.position?.version ?? -1) !== r.ver || (g?.drawRange?.count ?? -1) !== r.dc) return true;
    if (o.material !== r.mat || (!Array.isArray(o.material) && (o.material?.visible !== false) !== r.mv)) return true;
    if (o.instanceMatrix && (o.instanceMatrix.version !== r.iver || o.count !== r.n)) return true;
    return false;
  }

  dinamicas() { let n = 0; for (const r of this.reg.values()) if (r.din) n++; return n; }
}

// Assinatura do que define o mapa de sombra de uma luz direcional ou foco.
// grava em v (Float64Array(42)) e diz se mudou — sem criar objetos a cada quadro
export function assinatura(luz, v) {
  const s = luz.shadow, c = s.camera, a = luz.matrixWorld.elements, t = luz.target.matrixWorld.elements;
  let mudou = false, i = 0;
  const p = (x) => { if (v[i] !== x) { v[i] = x; mudou = true; } i++; };
  for (let k = 0; k < 16; k++) p(a[k]);
  for (let k = 0; k < 16; k++) p(t[k]);
  p(c.left ?? 0); p(c.right ?? 0); p(c.top ?? 0); p(c.bottom ?? 0);   // câmera de foco não tem lados: undefined viraria NaN e a luz pareceria mudar sempre
  p(c.near); p(c.far); p(c.zoom); p(c.fov ?? 0); p(c.aspect ?? 0); p(luz.angle ?? 0); p(luz.distance ?? 0); p(s.focus ?? 0); p(s.mapSize.x); p(s.mapSize.y);
  return mudou;
}

// Instala o cache no renderer (sol e focos; luzes pontuais seguem o caminho normal). Devolve um objeto com estatísticas e `ligado`
// (pode ser desligado em tempo de execução para comparação).
export function instalarCacheSombras(renderer) {
  const sm = renderer.shadowMap;
  const original = sm.render;
  const vigia = new VigiaSombras();
  const caches = new Map(); // luz → { rt, ass, map }
  const api = { ligado: true, intervalo: 1, n: 0, vigia, quadrosPulados: 0, quadrosDinamicos: 0, refeitos: 0 };

  const passada = (luz, mascara, limpar, cena, camera) => {
    const cam = luz.shadow.camera, antes = cam.layers.mask;
    cam.layers.mask = mascara;
    const clear = renderer.clear;
    if (!limpar) renderer.clear = () => {};
    try { original.call(sm, [luz], cena, camera); } finally { renderer.clear = clear; cam.layers.mask = antes; }
  };

  sm.render = function (luzes, cena, camera) {
    if (sm.autoUpdate === false && sm.needsUpdate === false) return;
    if (!api.ligado || sm.enabled === false || luzes.length === 0 || this.type === THREE.VSMShadowMap) return original.call(sm, luzes, cena, camera);
    // em aparelhos fracos: procura mudanças um quadro sim e outro não, e refaz UMA luz por quadro (à noite são 4
    // focos: refazer todos juntos dava um engasgo a cada dois quadros). Até a vez dela, vale o mapa anterior.
    const leve = api.intervalo > 1 && luzes.every((l) => l.shadow?.map && (l.intensity === 0 || caches.get(l)?.rt));
    const espera = leve ? luzes.filter((l) => l.intensity > 0 && caches.get(l)?.pend) : null;
    if (leve && !espera.length && api.n++ % api.intervalo) return;
    const cacheaveis = [], outras = [];
    for (const l of luzes) {
      if (l.intensity === 0 && l.shadow?.map) { const c = caches.get(l); if (c) c.map = null; continue; }   // apagada: a sombra não aparece; ao acender, refaz
      const ok = (l.isDirectionalLight || l.isSpotLight) && l.shadow && (l.shadow.camera.layers.mask & 0xFFFFFFFE) === 0;
      (ok ? cacheaveis : outras).push(l);
    }
    if (outras.length) original.call(sm, outras, cena, camera);
    if (!cacheaveis.length) return;

    // camada 29 = peça escondida da câmera pela oclusão (OclusaoPortais): continua lançando sombra
    const { refazer, mexeu } = espera?.length ? { refazer: false, mexeu: false } : vigia.varrer(cena, camera.layers.mask | 1 | (1 << 29));   // | 1: o preparo desenha com a câmera em outra camada
    const alvo = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
    if (leve) for (const l of cacheaveis) { const c = caches.get(l); if (c && !espera.length) { const m = assinatura(l, c.ass); if (refazer || m || c.map !== l.shadow.map) c.pend = 2; else if (mexeu) c.pend = Math.max(c.pend || 0, 1); } }
    let feitas = 0;
    for (const luz of cacheaveis) {
      const s = luz.shadow;
      if (leve) { const c0 = caches.get(luz); if (c0) { if (!c0.pend || feitas) continue; feitas = 1; } }
      let c = caches.get(luz);
      if (!c) { c = { rt: null, ass: new Float64Array(46).fill(NaN), map: null }; caches.set(luz, c); }
      const pend = c.pend; c.pend = 0;
      const luzMudou = assinatura(luz, c.ass);
      const novo = refazer || pend === 2 || luzMudou || !s.map || c.map !== s.map || !c.rt || c.rt.width !== s.map.width || c.rt.height !== s.map.height;
      if (novo) {
        // 1) só as estáticas, com limpeza → mapa; 2) guarda no cache
        passada(luz, BIT_E, true, cena, camera);
        if (!c.rt || c.rt.width !== s.map.width || c.rt.height !== s.map.height) {
          c.rt?.dispose();
          c.rt = new THREE.WebGLRenderTarget(s.map.width, s.map.height);
          c.rt.depthTexture = new THREE.DepthTexture(s.map.width, s.map.height, THREE.UnsignedIntType);
          c.rt.depthTexture.format = THREE.DepthFormat;
          renderer.initRenderTarget(c.rt);
        }
        renderer.copyTextureToTexture(s.map.depthTexture, c.rt.depthTexture);
        c.map = s.map;
        // 3) dinâmicas por cima
        passada(luz, BIT_D, false, cena, camera);
        api.refeitos++;
      } else if (mexeu || pend === 1) {
        renderer.copyTextureToTexture(c.rt.depthTexture, s.map.depthTexture);
        passada(luz, BIT_D, false, cena, camera);
        api.quadrosDinamicos++;
      } else api.quadrosPulados++;
    }
    renderer.setRenderTarget(alvo, face, mip);
  };
  api.desinstalar = () => { sm.render = original; for (const c of caches.values()) c.rt?.dispose(); caches.clear(); };
  api.invalidar = () => { vigia.assado = false; };
  return api;
}
