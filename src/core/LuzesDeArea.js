// =============================================================================
// LuzesDeArea.js — luzes retangulares (17 no posto) num laço, em vez de 17 cópias.
//
// O Three.js repete no texto de CADA programa a conta inteira da luz de área, uma
// vez por luz. Com 17 luzes os programas ficam enormes: placas de celular levam
// muitos segundos para montar cada um. Além disso cada cópia lê de novo as mesmas
// texturas de tabela (LTC) e refaz a mesma base de eixos, que só dependem do ponto,
// não da luz. Aqui isso é feito uma vez e as luzes são percorridas num laço de
// verdade. As contas e a ordem das somas são as mesmas: a imagem não muda.
// =============================================================================
import * as THREE from 'three';

const BLOCO = /#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_RECT_AREA_LIGHTS; i \+\+ \) \{[\s\S]+?\}\s+#pragma unroll_loop_end/;
const PONTUAIS = /#pragma unroll_loop_start\s+(for \( int i = 0; i < )NUM_POINT_LIGHTS(; i \+\+ \) \{[\s\S]+?)#if defined\( USE_SHADOWMAP \) && \( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS \)[\s\S]+?#endif([\s\S]+?\})\s+#pragma unroll_loop_end/;
// quantidade que o compilador não consegue adivinhar (senão ele desenrola o laço por conta própria)
const N = (max) => `( cameraPosition.x > 1e30 ? 0 : ${max} )`;

const LACO = /* glsl */`
	{
		vec3 raN = geometryNormal, raV = geometryViewDir, raP = geometryPosition;
		vec2 raUv = LTC_Uv( raN, raV, material.roughness );
		vec4 raT1 = texture2D( ltc_1, raUv ), raT2 = texture2D( ltc_2, raUv );
		mat3 raInv = mat3( vec3( raT1.x, 0, raT1.y ), vec3( 0, 1, 0 ), vec3( raT1.z, 0, raT1.w ) );
		vec3 raF = ( material.specularColorBlended * raT2.x + ( material.specularF90 - material.specularColorBlended ) * raT2.y );
		vec3 raX = normalize( raV - raN * dot( raV, raN ) );
		mat3 raDif = transpose( mat3( raX, - cross( raN, raX ), raN ) );
		mat3 raEsp = raInv * raDif;
		#ifdef USE_CLEARCOAT
			vec3 raNc = geometryClearcoatNormal;
			vec2 raUvC = LTC_Uv( raNc, raV, material.clearcoatRoughness );
			vec4 raC1 = texture2D( ltc_1, raUvC ), raC2 = texture2D( ltc_2, raUvC );
			vec3 raFc = material.clearcoatF0 * raC2.x + ( material.clearcoatF90 - material.clearcoatF0 ) * raC2.y;
			vec3 raXc = normalize( raV - raNc * dot( raV, raNc ) );
			mat3 raVer = mat3( vec3( raC1.x, 0, raC1.y ), vec3( 0, 1, 0 ), vec3( raC1.z, 0, raC1.w ) ) * transpose( mat3( raXc, - cross( raNc, raXc ), raNc ) );
		#endif
		int raQtd = ${N('NUM_RECT_AREA_LIGHTS')};
		for ( int i = 0; i < raQtd; i ++ ) {
			rectAreaLight = rectAreaLights[ i ];
			vec3 raC[ 4 ];
			raC[ 0 ] = rectAreaLight.position + rectAreaLight.halfWidth - rectAreaLight.halfHeight;
			raC[ 1 ] = rectAreaLight.position - rectAreaLight.halfWidth - rectAreaLight.halfHeight;
			raC[ 2 ] = rectAreaLight.position - rectAreaLight.halfWidth + rectAreaLight.halfHeight;
			raC[ 3 ] = rectAreaLight.position + rectAreaLight.halfWidth + rectAreaLight.halfHeight;
			// atrás do plano da luz: contribuição zero (mesmo teste do original, feito uma vez só)
			if ( dot( cross( raC[ 1 ] - raC[ 0 ], raC[ 3 ] - raC[ 0 ] ), raP - raC[ 0 ] ) < 0.0 ) continue;
			raC[ 0 ] -= raP; raC[ 1 ] -= raP; raC[ 2 ] -= raP; raC[ 3 ] -= raP;
			reflectedLight.directSpecular += rectAreaLight.color * raF * LTC_Poligono( raEsp, raC );
			reflectedLight.directDiffuse += rectAreaLight.color * material.diffuseContribution * LTC_Poligono( raDif, raC );
			#ifdef USE_CLEARCOAT
				clearcoatSpecularDirect += rectAreaLight.color * raFc * LTC_Poligono( raVer, raC );
			#endif
		}
	}`;

// Troca os trechos nos textos dos programas (antes de qualquer material ser compilado).
// Devolve false se a biblioteca mudou e os trechos não foram achados: tudo segue como no original.
export function luzesEmLaco(chunks = THREE.ShaderChunk) {
  const pars = chunks.lights_physical_pars_fragment, begin = chunks.lights_fragment_begin;
  if (/LTC_Poligono/.test(pars)) return true;
  const ini = pars.indexOf('vec3 LTC_Evaluate('), fimAss = pars.indexOf('{', ini);
  const corpo = pars.indexOf('vec3 coords[ 4 ];', fimAss), fim = pars.indexOf('\n}', corpo);
  if (ini < 0 || corpo < 0 || fim < 0 || !BLOCO.test(begin)) { console.warn('Luzes de área: trecho não encontrado; mantido o original'); return false; }
  let resto = pars.slice(corpo, fim + 2);
  for (let k = 0; k < 4; k++) resto = resto.replace(`( rectCoords[ ${k} ] - P )`, `cantos[ ${k} ]`);
  if (/rectCoords|\bP\b/.test(resto)) { console.warn('Luzes de área: trecho diferente do esperado; mantido o original'); return false; }
  const poligono = `vec3 LTC_Poligono( const in mat3 mat, const in vec3 cantos[ 4 ] ) {\n\n\t${resto}\n\n`;
  chunks.lights_physical_pars_fragment = pars.slice(0, ini) + poligono + pars.slice(ini);
  chunks.lights_fragment_begin = begin.replace(BLOCO, () => LACO)
    .replace(PONTUAIS, (_, a, b, c) => `${a}${N('NUM_POINT_LIGHTS')}${b}${c}`);   // pontuais (sem sombra no posto) também em laço
  return true;
}
