// =============================================================================
// Preparo.js — deixa programas de luz/material e texturas prontos na placa de
// vídeo SEM travar a página.
//
// O primeiro desenho de um material espera o programa dele terminar de compilar.
// Com ~130 programas (17 luzes de área em cada um) a página ficava minutos
// parada em "97%": o navegador dizia que ela não respondia ou a fechava. Aqui os
// programas são pedidos aos poucos, a página consulta se ficaram prontos
// (KHR_parallel_shader_compile) e só então desenha — a barra anda o tempo todo.
// Nada muda na imagem: são exatamente os mesmos programas.
// =============================================================================
import * as THREE from 'three';

export const pausa = (ms = 0) => new Promise((r) => setTimeout(r, ms));

// cede a vez ao navegador quando o trabalho seguido passa de `ms`
export class Folga {
  constructor(ms = 24) { this.ms = ms; this.t = performance.now(); }
  async ceder() { if (performance.now() - this.t > this.ms) { await pausa(); this.t = performance.now(); } }
}

// Pares (objeto, material) que podem gerar programas diferentes: um representante de cada.
export function combinacoes(raiz) {
  const vistos = new Set(), lista = [];
  raiz.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
    const g = o.geometry;
    const forma = [o.type, !!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh, o.morphTargetInfluences?.length || 0, o.receiveShadow, g ? Object.keys(g.attributes).sort().join() + (g.attributes.color?.itemSize || '') : ''].join('|');
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m) continue;
      const k = m.uuid + '|' + forma;
      if (!vistos.has(k)) { vistos.add(k); lista.push({ o, m }); }
    }
  });
  return lista;
}

const ehTransmissivo = (m) => m.transmission > 0;
// objeto que renderer.compile() percorre no lugar de uma cena (sem luzes próprias)
const lote = (itens) => ({ traverse: (f) => itens.forEach((x) => f(x)), traverseVisible: () => {} });
// o mesmo objeto visto com UM dos seus materiais (malhas multimaterial)
const comMaterial = (o, m) => (o.material === m ? o : new Proxy(o, { get: (t, k) => (k === 'material' ? m : Reflect.get(t, k, t)) }));

// Pede os programas de `raiz` e espera ficarem prontos.
//  alvos: destinos em que a cena é desenhada — null (tela) e/ou um WebGLRenderTarget;
//         o programa muda com o destino (tom e espaço de cor são aplicados na tela)
//  soOpacosEm: alvo usado só pela passada de transmissão (desenha apenas os opacos)
//  comEstado(f): executa f com o estado de luzes desejado (padrão: o atual)
export async function prepararProgramas({ renderer, cena, camera, raiz = cena, alvos = [null], soOpacosEm = null, comEstado = (f) => f(), aoProgresso = () => {}, porLote = 6, emVoo = 12, esperaMax = 15000 }) {
  const itens = combinacoes(raiz), trabalho = [];
  for (const alvo of alvos) for (const x of itens) trabalho.push({ ...x, alvo });
  if (soOpacosEm && itens.some((x) => ehTransmissivo(x.m))) {
    for (const x of itens) {
      if (!ehTransmissivo(x.m) && !x.m.transparent) trabalho.push({ ...x, alvo: soOpacosEm });
    }
  }
  // vidro com transmissão e dois lados: o avesso é desenhado antes, na passada de transmissão
  const alvoTransm = soOpacosEm || alvos.find((a) => a) || null;
  for (const x of itens) if (ehTransmissivo(x.m) && x.m.side === THREE.DoubleSide) trabalho.push({ ...x, alvo: alvoTransm, avesso: true });

  const prontos = new Set(), esperando = new Set(), gl = renderer.getContext(), folga = new Folga();
  const colher = () => { for (const p of renderer.info.programs) if (!prontos.has(p) && !esperando.has(p)) esperando.add(p); };
  // programas que já existiam (outra preparação) não são esperados de novo
  let feitos = 0;
  const recolher = async (limite) => {
    let parado = performance.now();
    while (esperando.size > limite) {
      if (gl.isContextLost()) throw new Error('a placa de vídeo reiniciou durante o preparo');
      let algum = false;
      for (const p of [...esperando]) {
        if (!p.program) { esperando.delete(p); continue; }        // descartado
        if (!p.isReady()) continue;
        p.getUniforms(); p.getAttributes();                        // 1º uso: rápido, pois já terminou
        esperando.delete(p); prontos.add(p); algum = true;
        await folga.ceder();
      }
      if (algum) parado = performance.now();
      aoProgresso(Math.min(1, feitos / Math.max(1, trabalho.length)), prontos.size);
      if (esperando.size > limite) await pausa(8);
      // há placas que nunca respondem "pronto" até alguém usar o programa: usa um (a página espera só ele)
      if (performance.now() - parado > esperaMax) {
        const p = esperando.values().next().value; if (p?.program) { p.getUniforms(); p.getAttributes(); }
        esperando.delete(p); prontos.add(p); parado = performance.now(); esperaMax = 1500;
      }
    }
  };
  for (let i = 0; i < trabalho.length;) {
    const alvo = trabalho[i].alvo, av = !!trabalho[i].avesso, parte = [];
    while (i < trabalho.length && parte.length < porLote && trabalho[i].alvo === alvo && !!trabalho[i].avesso === av) parte.push(trabalho[i++]);
    comEstado(() => {
      const antes = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), tom = renderer.toneMapping;
      const lados = av ? parte.map((x) => x.m.side) : null;
      if (av) for (const x of parte) x.m.side = THREE.BackSide;
      renderer.setRenderTarget(alvo);
      if (alvo) renderer.toneMapping = THREE.NoToneMapping;
      try { renderer.compile(lote(parte.map((x) => comMaterial(x.o, x.m))), camera, cena); } finally {
        renderer.toneMapping = tom; renderer.setRenderTarget(antes, face, mip);
        if (av) parte.forEach((x, k) => { x.m.side = lados[k]; });
      }
    });
    feitos += parte.length;
    colher();
    await cerca(gl);            // navegadores sem aviso de 'pronto': a espera acontece aqui, não na página
    await recolher(emVoo);
    await folga.ceder();
  }
  await recolher(0);
  aoProgresso(1, prontos.size);
  return prontos.size;
}

// Espera a placa de vídeo terminar o que já foi pedido, sem bloquear a página.
export async function cerca(gl, maxMs = 60000) {
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return;
  gl.flush(); const t = performance.now();
  do { await pausa(4); } while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() - t < maxMs);
  gl.deleteSync(f);
  if (gl.isContextLost()) throw new Error('a placa de vídeo reiniciou durante o preparo');
}

const CAMADA_AQUECER = 28;
// Desenha cada malha visível uma vez, em fatias pequenas e num quadradinho de 64 pixels escondido
// atrás da tela de carga. Muitas placas só terminam de montar o programa no primeiro desenho; sem
// isto o primeiro quadro faz tudo de uma vez e trava. Também envia geometria e texturas aos poucos.
export async function aquecer({ renderer, cena, camera, raiz = cena, alvos = [null], aoProgresso = () => {} }) {
  const gl = renderer.getContext(), bit = 1 << CAMADA_AQUECER;
  const malhas = [], luzes = [];
  raiz.traverseVisible((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material) malhas.push(o); });
  cena.traverseVisible((o) => { if (o.isLight && o.layers.mask) luzes.push(o); });
  // junta as que usam o mesmo material: cada fatia traz poucos programas novos
  const ordem = new Map(); malhas.forEach((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; const k = m.type + (m.transmission > 0) + m.transparent + m.side + !!m.map + !!m.normalMap + !!m.roughnessMap + !!m.metalnessMap + m.uuid; ordem.set(o, k); });
  malhas.sort((a, b) => (ordem.get(a) < ordem.get(b) ? -1 : 1));
  const vistos = new Set(), total = malhas.length * alvos.length; let feitos = 0;
  for (const alvo of alvos) {
    vistos.clear();
    for (let i = 0; i < malhas.length;) {
      const parte = [], guarda = []; let novos = 0;
      while (i < malhas.length && parte.length < 40) {
        const o = malhas[i], ms = (Array.isArray(o.material) ? o.material : [o.material]).filter((m) => m && !vistos.has(m.uuid));
        if (novos && novos + ms.length > 3) break;
        ms.forEach((m) => vistos.add(m.uuid)); novos += ms.length; parte.push(o); i++;
      }
      const antes = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), sm = renderer.shadowMap, au = sm.autoUpdate, lay = camera.layers.mask, vp = renderer.getViewport(new THREE.Vector4());
      for (const o of parte) { guarda.push(o.frustumCulled); o.layers.mask |= bit; o.frustumCulled = false; }
      for (const l of luzes) l.layers.mask |= bit;
      camera.layers.mask = bit; sm.autoUpdate = false;
      try { renderer.setRenderTarget(alvo); if (!alvo) renderer.setViewport(0, 0, 64, 64); renderer.render(cena, camera); } finally {
        renderer.setRenderTarget(antes, face, mip); renderer.setViewport(vp); camera.layers.mask = lay; sm.autoUpdate = au;
        parte.forEach((o, k) => { o.layers.mask &= ~bit; o.frustumCulled = guarda[k]; });
        for (const l of luzes) l.layers.mask &= ~bit;
      }
      feitos += parte.length;
      await cerca(gl);
      aoProgresso(feitos / total);
    }
  }
  return malhas.length;
}

// Envia as texturas dos materiais de `raiz` à placa de vídeo aos poucos.
export async function enviarTexturas({ renderer, raiz, aoProgresso = () => {} }) {
  const texs = new Set();
  raiz.traverse((o) => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const k in m) {
      const t = m[k];
      if (t && t.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture && !t.isVideoTexture && t.version > 0 && t.image) texs.add(t);
    }
  });
  const folga = new Folga(); let n = 0;
  for (const t of texs) { renderer.initTexture(t); aoProgresso(++n / texs.size); if (n % 12 === 0) await cerca(renderer.getContext()); else await folga.ceder(); }
  return texs.size;
}
