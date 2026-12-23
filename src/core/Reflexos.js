// =============================================================================
// Reflexos.js — imagens de reflexo (céu de cada horário e interior) já prontas.
//
// O Three.js calcula essas imagens na placa de vídeo do aparelho. O disco do sol
// chega a 60 832 e o formato de 16 bits só vai a 65 504: em placas de celular o
// arredondamento estoura, vira "infinito" e espalha quadradinhos coloridos em tudo
// que é liso e brilhante (vidros fumê, por exemplo). Aqui vão os valores exatos,
// calculados uma vez (scripts/reflexos.cjs) e guardados sem perda; também poupa um
// cálculo pesado na abertura. Se faltar o arquivo, calcula-se como antes.
// =============================================================================
import { lerArquivo } from './Assets.js';

const URLS = import.meta.glob('../assets/reflexos/*.bin', { query: '?url', import: 'default', eager: true });
const urlDe = (nome) => URLS[`../assets/reflexos/${nome}.bin`];
export const LADO = 256, NIVEIS = 6;             // 256, 128, 64, 32, 16 e 8 pixels por face

// planos de bytes das diferenças (R, G e B em sequência) → RGBA de 16 bits
export function decodificar(bytes) {
  const n = bytes.length / 6, out = new Uint16Array(n * 4), alto = n * 3;
  for (let c = 0; c < 3; c++) {
    let v = 0; const b = c * n;
    for (let i = 0; i < n; i++) { v = (v + (bytes[b + i] | (bytes[alto + b + i] << 8))) & 0xffff; out[i * 4 + c] = v; }
  }
  for (let i = 3; i < out.length; i += 4) out[i] = 0x3c00;      // alfa = 1
  return out;
}
async function inflar(buf) {
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

// Cria o alvo no mesmo formato do gerador da biblioteca e copia os valores. null = não deu.
export async function carregarReflexo(nome, renderer, pmrem) {
  const url = urlDe(nome); if (!url || typeof DecompressionStream === 'undefined' || !pmrem._allocateTarget) return null;
  try {
    const dados = decodificar(await inflar(await lerArquivo(url)));
    pmrem._setSize(LADO); const rt = pmrem._allocateTarget();
    if (rt.width !== LADO || rt.texture.mipmaps.length !== NIVEIS) { rt.dispose(); return null; }
    renderer.initRenderTarget(rt);
    const gl = renderer.getContext(), st = renderer.state, tx = renderer.properties.get(rt.texture).__webglTexture;
    if (!tx) return null;
    st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_CUBE_MAP, tx);
    st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    let o = 0;
    for (let l = 0, q = LADO; l < NIVEIS; l++, q >>= 1) for (let f = 0; f < 6; f++) {
      gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, l, 0, 0, q, q, gl.RGBA, gl.HALF_FLOAT, dados.subarray(o, o + q * q * 4)); o += q * q * 4;
    }
    st.unbindTexture();
    return rt;
  } catch (e) { console.warn('Reflexo pronto não carregou:', nome, e); return null; }
}
