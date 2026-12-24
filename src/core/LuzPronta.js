// =============================================================================
// LuzPronta.js — só no celular: a luz das luminárias já calculada.
//
// São 17 luminárias retangulares + luzes pontuais acesas de dia. Calculadas em cada
// ponto da tela a cada quadro, elas são metade do peso do pátio e dois terços do da
// loja. Elas não se mexem e não fazem sombra: a luz que chega em cada lugar do posto
// é sempre a mesma. Aqui ela é calculada uma vez, numa grade 3D, para as seis
// direções (leste, oeste, cima, baixo, sul, norte), com a mesma fórmula do material
// padrão. Cada ponto da tela só lê a grade: serve para paredes, pessoas e carros.
// O que muda: numa superfície muito polida, o desenho nítido da luminária vira um
// brilho suave no mesmo lugar. No computador nada disto é usado.
// =============================================================================
import * as THREE from 'three';

export const CAIXA = { x0: -22, x1: 20, y0: -0.25, y1: 7.25, z0: -20, z1: 14 }, PASSO = 0.45;
const NX = Math.ceil((CAIXA.x1 - CAIXA.x0) / PASSO), NY = Math.ceil((CAIXA.y1 - CAIXA.y0) / PASSO), NZ = Math.ceil((CAIXA.z1 - CAIXA.z0) / PASSO);
const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// ---------------------------------------------------------------- fórmulas --
// soma dos lados do polígono (LTC_EdgeVectorFormFactor do Three.js), em mundo
const _c = [0, 1, 2, 3].map(() => [0, 0, 0]);
export function fatorRetangulo(cantos, px, py, pz, out) {
  const [a, b, , d] = cantos, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
  if ((uy * wz - uz * wy) * (px - a[0]) + (uz * wx - ux * wz) * (py - a[1]) + (ux * wy - uy * wx) * (pz - a[2]) < 0) return false;   // atrás da luminária
  for (let i = 0; i < 4; i++) { const x = cantos[i][0] - px, y = cantos[i][1] - py, z = cantos[i][2] - pz, l = 1 / Math.max(Math.hypot(x, y, z), 1e-6), c = _c[i]; c[0] = x * l; c[1] = y * l; c[2] = z * l; }
  let fx = 0, fy = 0, fz = 0;
  for (let i = 0; i < 4; i++) {
    const p = _c[i], q = _c[(i + 1) & 3], x = p[0] * q[0] + p[1] * q[1] + p[2] * q[2], y = Math.abs(x);
    const v = (0.8543985 + (0.4965155 + 0.0145206 * y) * y) / (3.417594 + (4.1616724 + y) * y);
    const t = x > 0 ? v : 0.5 / Math.sqrt(Math.max(1 - x * x, 1e-7)) - v;
    fx += (p[1] * q[2] - p[2] * q[1]) * t; fy += (p[2] * q[0] - p[0] * q[2]) * t; fz += (p[0] * q[1] - p[1] * q[0]) * t;
  }
  out[0] = -fx; out[1] = -fy; out[2] = -fz; return true;       // aponta para a luminária
}
export const recortado = (l, fn) => Math.max((l * l + fn) / (l + 1), 0);

function descrever(l) {
  const c = l.color, k = l.intensity, m = l.matrixWorld, cor = [c.r * k, c.g * k, c.b * k];
  if (!(k > 0) || !Math.max(...cor)) return null;
  const p = new THREE.Vector3().setFromMatrixPosition(m);
  if (l.isPointLight) return { cor, p: p.toArray(), alcance: l.distance, queda: l.decay };
  const r = new THREE.Matrix4().extractRotation(m), w = new THREE.Vector3(l.width / 2, 0, 0).applyMatrix4(r), h = new THREE.Vector3(0, l.height / 2, 0).applyMatrix4(r);
  return { cor, cantos: [[1, -1], [-1, -1], [-1, 1], [1, 1]].map(([a, b]) => p.clone().addScaledVector(w, a).addScaledVector(h, b).toArray()) };
}
// luz que chega num ponto pelas 6 direções: soma em e[dir*3+cor]
export function luzNoPonto(luzes, x, y, z, e) {
  const F = [0, 0, 0];
  for (const L of luzes) {
    const [r, g, b] = L.cor;
    if (L.cantos) {
      if (!fatorRetangulo(L.cantos, x, y, z, F)) continue;
      const l = Math.hypot(F[0], F[1], F[2]);
      for (let k = 0; k < 6; k++) { const v = recortado(l, k & 1 ? -F[k >> 1] : F[k >> 1]); if (v > 0) { e[k * 3] += r * v; e[k * 3 + 1] += g * v; e[k * 3 + 2] += b * v; } }
    } else {
      const dx = L.p[0] - x, dy = L.p[1] - y, dz = L.p[2] - z, d = Math.max(Math.hypot(dx, dy, dz), 0.05); if (L.alcance > 0 && d >= L.alcance) continue;
      let a = 1 / Math.max(d ** L.queda, 0.01) / Math.PI; if (L.alcance > 0) a *= (1 - (d / L.alcance) ** 4) ** 2;
      const D = [dx / d, dy / d, dz / d];
      for (let k = 0; k < 6; k++) { const v = a * (k & 1 ? -D[k >> 1] : D[k >> 1]); if (v > 0) { e[k * 3] += r * v; e[k * 3 + 1] += g * v; e[k * 3 + 2] += b * v; } }
    }
  }
}

// ------------------------------------------------------------------- grade --
export class LuzPronta {
  constructor(cena) {
    this.cena = cena; this.luzes = new Set(); this.vez = 0; this.chave = '';
    this.uni = {
      tLuz: { value: null }, uLuzMin: { value: new THREE.Vector3(CAIXA.x0, CAIXA.y0, CAIXA.z0) }, uLuzMax: { value: new THREE.Vector3(CAIXA.x0 + NX * PASSO, CAIXA.y0 + NY * PASSO, CAIXA.z0 + NZ * PASSO) }, uLuzNz: { value: NZ },
      uLuzEsp: { value: new THREE.Vector4(0.2, 0.1, 0.45, 1) },      // brilho: mínimo, rugosidade onde começa e onde fica cheio, máximo
    };
    const t = this.uni.tLuz.value = new THREE.Data3DTexture(new Uint16Array(NX * NY * NZ * 6 * 4), NX, NY, NZ * 6);
    t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 4; t.needsUpdate = true;
  }
  // tira do cálculo ao vivo as luzes que a grade substitui (fora das camadas da câmera, o desenho não as vê)
  recolher() {
    this.luzes.clear(); this.cena.updateMatrixWorld(true);
    this.cena.traverse((o) => { if (o.isRectAreaLight || (o.isPointLight && !o.castShadow)) { o.layers.mask = 0; this.luzes.add(o); } });
  }
  acesas() {
    const v = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    return [...this.luzes].filter(v).map(descrever).filter(Boolean);
  }
  // refaz a grade em fatias; a troca é de uma vez, no fim. Não refaz se nada mudou.
  async calcular(ceder = async () => {}, luzes = this.acesas()) {
    const chave = JSON.stringify(luzes), vez = ++this.vez;
    if (chave === this.chave) return false;
    const n = NX * NY * NZ, d = new Uint16Array(n * 6 * 4), e = new Float32Array(18), H = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < NZ; k++) {
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        e.fill(0); luzNoPonto(luzes, CAIXA.x0 + (i + 0.5) * PASSO, CAIXA.y0 + (j + 0.5) * PASSO, CAIXA.z0 + (k + 0.5) * PASSO, e);
        const c = (k * NY + j) * NX + i;
        for (let q = 0; q < 6; q++) { const b = (q * n + c) * 4; d[b] = H(e[q * 3]); d[b + 1] = H(e[q * 3 + 1]); d[b + 2] = H(e[q * 3 + 2]); d[b + 3] = 0x3c00; }
      }
      await ceder(); if (vez !== this.vez) return false;
    }
    this.pronta = { d, chave }; return true;
  }
  trocar() { if (!this.pronta) return; const t = this.uni.tLuz.value; t.image.data = this.pronta.d; t.needsUpdate = true; this.chave = this.pronta.chave; this.pronta = null; }

  aplicar(cena = this.cena) {
    const uni = this.uni, vistos = new Set();
    cena.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (vistos.has(m) || !m.isMeshStandardMaterial || m.userData.luzPronta) continue;
        vistos.add(m); m.userData.luzPronta = true;
        const antes = m.onBeforeCompile, chave = m.customProgramCacheKey.bind(m);
        m.onBeforeCompile = (sh, r) => { antes.call(m, sh, r); Object.assign(sh.uniforms, uni); sh.fragmentShader = comLuzPronta(sh.fragmentShader); };
        m.customProgramCacheKey = () => chave() + '|luzpronta';
        m.needsUpdate = true;
      }
    });
  }
}

export function comLuzPronta(f) {
  return f.replace('#include <common>', `#include <common>
uniform highp sampler3D tLuz; uniform vec3 uLuzMin; uniform vec3 uLuzMax; uniform float uLuzNz; uniform vec4 uLuzEsp;
vec3 luzDaGrade( vec3 q, float lado ) { return texture( tLuz, vec3( q.xy, ( clamp( q.z * uLuzNz, 0.5, uLuzNz - 0.5 ) + lado * uLuzNz ) / ( 6.0 * uLuzNz ) ) ).rgb; }
vec3 luzPara( vec3 q, vec3 n ) { vec3 s = n * n; return s.x * luzDaGrade( q, n.x > 0.0 ? 0.0 : 1.0 ) + s.y * luzDaGrade( q, n.y > 0.0 ? 2.0 : 3.0 ) + s.z * luzDaGrade( q, n.z > 0.0 ? 4.0 : 5.0 ); }`)
    .replace('#include <lights_fragment_end>', `
	#if defined( RE_IndirectSpecular )
	{
		vec3 lpN = transformDirectionByInverseViewMatrix( geometryNormal, viewMatrix ), lpP = cameraPosition + ( vec4( geometryPosition, 0.0 ) * viewMatrix ).xyz + lpN * 0.12;
		vec3 lpF = max( max( uLuzMin - lpP, lpP - uLuzMax ), 0.0 ), lpQ = ( lpP - uLuzMin ) / ( uLuzMax - uLuzMin );
		float lpA = 1.0 / ( 1.0 + dot( lpF, lpF ) * 0.05 );      // fora da grade a luz some com a distância
		irradiance += PI * lpA * luzPara( lpQ, lpN );
		vec3 lpR = lpA * luzPara( lpQ, transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryNormal ), viewMatrix ) );
		// liso: a luminária só aparece num ponto; o brilho médio espalhado deixaria vidros e verniz esbranquiçados
		radiance += lpR * mix( uLuzEsp.x, uLuzEsp.w, smoothstep( uLuzEsp.y, uLuzEsp.z, material.roughness ) );
		#ifdef USE_CLEARCOAT
			clearcoatRadiance += lpR * mix( uLuzEsp.x, uLuzEsp.w, smoothstep( uLuzEsp.y, uLuzEsp.z, material.clearcoatRoughness ) );
		#endif
	}
	#endif
	#include <lights_fragment_end>`);
}
