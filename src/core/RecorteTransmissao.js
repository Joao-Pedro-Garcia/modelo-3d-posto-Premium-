// =============================================================================
// RecorteTransmissao.js — vidro com transmissão sem desenhar o posto duas vezes.
//
// Para mostrar o que está atrás de um vidro com transmissão, o Three.js desenha
// antes TODOS os objetos opacos numa imagem à parte (com 4 amostras por pixel) e o
// vidro lê essa imagem. Bastava o para-brisa de um carro no campo de visão para o
// quadro inteiro custar mais que o dobro. O vidro só lê a parte da imagem que está
// atrás dele: aqui só esse retângulo (com folga para o desfoque da rugosidade) é
// redesenhado, e só com os objetos que caem nele.
// Fora do retângulo fica a imagem da última vez que ela foi feita inteira; ela só
// entra, muito borrada, em pixels de quina do vidro.
// =============================================================================
import * as THREE from 'three';

const _v = new THREE.Vector4(), _b = new THREE.Box3(), _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _s = new THREE.Vector3();

// retângulo (em -1..1) que contém a caixa em mundo vista por viewProj; null = passa por trás da câmera
export function retanguloNaTela(caixa, viewProj, out = [1, 1, -1, -1]) {
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? caixa.max.x : caixa.min.x, i & 2 ? caixa.max.y : caixa.min.y, i & 4 ? caixa.max.z : caixa.min.z, 1).applyMatrix4(viewProj);
    if (_v.w <= 1e-4) return null;
    const x = _v.x / _v.w, y = _v.y / _v.w;
    out[0] = Math.min(out[0], x); out[1] = Math.min(out[1], y); out[2] = Math.max(out[2], x); out[3] = Math.max(out[3], y);
  }
  return out;
}
// projeção que só enxerga o retângulo (para descartar os objetos fora dele)
export function matrizDoRetangulo(r, out = new THREE.Matrix4()) {
  const sx = 2 / (r[2] - r[0]), sy = 2 / (r[3] - r[1]);
  return out.set(sx, 0, 0, -(r[2] + r[0]) / (r[2] - r[0]), 0, sy, 0, -(r[3] + r[1]) / (r[3] - r[1]), 0, 0, 1, 0, 0, 0, 0, 1);
}

const ehAlvoDeTransmissao = (t) => !!t && t.isWebGLRenderTarget && t.texture.generateMipmaps && t.samples >= 4 && t.texture.minFilter === THREE.LinearMipmapLinearFilter && !t.isWebGLCubeRenderTarget;

export function instalarRecorteTransmissao(renderer, { folga = 24 } = {}) {
  const render = renderer.render, trocarAlvo = renderer.setRenderTarget;
  const api = { ligado: true, inteiras: 0, recortadas: 0, poupadas: 0, retangulo: null };
  let cena = null, cam = null, feito = null, lado = '';
  // durante a passada do vidro a lista de opacos fica só com os que caem no retângulo; depois volta inteira
  // (a lista já ordenada é a mesma que a passada principal percorre em seguida)
  let lista = null; const guardada = [];
  const devolver = () => { if (!lista) return; lista.length = guardada.length; for (let i = 0; i < guardada.length; i++) lista[i] = guardada[i]; guardada.length = 0; lista = null; };
  const corte = new THREE.Frustum();

  renderer.render = function (s, c) {
    const cs = cena, cc = cam; cena = s; cam = c;
    try { return render.call(renderer, s, c); } finally { devolver(); cena = cs; cam = cc; }
  };
  renderer.setRenderTarget = function (alvo, face, mip) {
    devolver();
    if (api.ligado && cena && ehAlvoDeTransmissao(alvo)) {
      const tam = alvo.width + 'x' + alvo.height;
      if (feito !== alvo || lado !== tam) { feito = alvo; lado = tam; api.inteiras++; }   // 1ª vez neste tamanho: inteira
      else if (recortar(alvo)) api.recortadas++;
    }
    return trocarAlvo.call(renderer, alvo, face, mip);
  };
  function recortar(alvo) {
    const rl = renderer.renderLists.get(cena, 0), itens = rl.transmissive, r = [1, 1, -1, -1];
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    for (const { object: o, geometry: g, material: m } of itens) {
      if (!g.boundingBox) g.computeBoundingBox();
      _b.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
      if (m.thickness > 0) _b.expandByScalar(m.thickness * _s.setFromMatrixScale(o.matrixWorld).length());
      if (!retanguloNaTela(_b, _m, r)) return false;        // vidro atravessa a câmera: imagem inteira
    }
    const w = alvo.width, h = alvo.height;
    const x0 = Math.max(0, Math.floor((r[0] * 0.5 + 0.5) * w) - folga), y0 = Math.max(0, Math.floor((r[1] * 0.5 + 0.5) * h) - folga);
    const x1 = Math.min(w, Math.ceil((r[2] * 0.5 + 0.5) * w) + folga), y1 = Math.min(h, Math.ceil((r[3] * 0.5 + 0.5) * h) + folga);
    if (x1 <= x0 || y1 <= y0) { alvo.scissor.set(0, 0, 1, 1); } else alvo.scissor.set(x0, y0, x1 - x0, y1 - y0);
    alvo.scissorTest = true;
    api.retangulo = [x0, y0, x1 - x0, y1 - y0, w, h];
    const n = [x0 / w * 2 - 1, y0 / h * 2 - 1, Math.max(x1, x0 + 1) / w * 2 - 1, Math.max(y1, y0 + 1) / h * 2 - 1];
    corte.setFromProjectionMatrix(_r.multiplyMatrices(matrizDoRetangulo(n, _r), _m));
    lista = rl.opaque; let k = 0;
    for (let i = 0, l = lista.length; i < l; i++) { const it = lista[i]; guardada.push(it); if (!it.object.frustumCulled || corte.intersectsObject(it.object)) lista[k++] = it; }
    api.poupadas += lista.length - k; lista.length = k;
    return true;
  }
  return api;
}
