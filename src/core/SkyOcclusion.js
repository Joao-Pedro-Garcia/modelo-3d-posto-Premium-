// =============================================================================
// SkyOcclusion.js — oclusão da luz do CÉU sob a cobertura (luz indireta).
// A luz hemisférica e o reflexo do ambiente (céu) não têm sombra no Three.js: sem
// isto, o pátio coberto fica tão claro quanto a céu aberto ("teto que brilha").
// Aqui a parcela indireta do céu é multiplicada por um fator de visibilidade do
// céu calculado pela posição no mundo: ≈ MIN no miolo coberto, subindo
// suavemente até 1 nas bordas abertas e acima da cobertura. Sol, luminárias e
// focos (luz direta) não são afetados. Equivale a uma "sonda de irradiância"
// analítica para um único volume coberto.
// =============================================================================
import * as THREE from 'three';

export function applySkyOcclusion(scene, { x0, x1, z0, z1, yTop, min = 0.45, ramp = 6 }) {
  const uni = { uSkyBox: { value: new THREE.Vector4(x0, x1, z0, z1) }, uSkyTop: { value: yTop }, uSkyMin: { value: min }, uSkyRamp: { value: ramp } };
  const seen = new Set();
  scene.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (seen.has(m) || !(m.isMeshStandardMaterial) || m.userData.noSkyOcc || m.userData.skyOcc) continue;
      seen.add(m); m.userData.skyOcc = true;
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        prev?.call(m, sh, r);
        Object.assign(sh.uniforms, uni);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vSkyWP;')
          .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 skyWP = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    skyWP = instanceMatrix * skyWP;
  #endif
  vSkyWP = ( modelMatrix * skyWP ).xyz;`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vSkyWP;\nuniform vec4 uSkyBox; uniform float uSkyTop; uniform float uSkyMin; uniform float uSkyRamp;')
          .replace('#include <lights_fragment_end>', `
  {
    // distância às bordas abertas (oeste, leste e sul); o lado norte encosta na edificação
    float dEdge = min( min( vSkyWP.x - uSkyBox.x, uSkyBox.y - vSkyWP.x ), uSkyBox.w - vSkyWP.z );
    float inside = step( uSkyBox.z - 3.0, vSkyWP.z ) * step( vSkyWP.y, uSkyTop );
    float vis = mix( 1.0, uSkyMin, smoothstep( 0.0, uSkyRamp, dEdge ) * inside );
    irradiance *= vis;
    #if defined( RE_IndirectSpecular )
      iblIrradiance *= vis;
      radiance *= mix( 1.0, vis, 0.6 );
    #endif
  }
  #include <lights_fragment_end>`);
      };
      const prevKey = m.customProgramCacheKey?.bind(m);
      m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|skyocc';
      m.needsUpdate = true;
    }
  });
  return uni;
}
