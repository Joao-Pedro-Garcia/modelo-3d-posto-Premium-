import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { luzesEmLaco } from '../src/core/LuzesDeArea.js';
describe('luzes de área em laço', () => {
  const c = { ...THREE.ShaderChunk };
  it('acha e troca os trechos desta versão da biblioteca', () => {
    expect(luzesEmLaco(c)).toBe(true);
    expect(c.lights_fragment_begin).not.toMatch(/unroll_loop_start\s+for \( int i = 0; i < NUM_RECT_AREA_LIGHTS/);
    expect(c.lights_fragment_begin).not.toMatch(/NUM_POINT_LIGHTS; i \+\+/);
    expect(c.lights_physical_pars_fragment).toMatch(/LTC_Poligono/);
    expect((c.lights_fragment_begin.match(/#if/g) || []).length).toBe((c.lights_fragment_begin.match(/#endif/g) || []).length);
  });
  it('sombra dos focos e do sol continua como estava; 2ª chamada não mexe de novo', () => {
    expect(c.lights_fragment_begin).toMatch(/spotShadowMap\[ i \]/); expect(c.lights_fragment_begin).toMatch(/directionalShadowMap\[ i \]/);
    const a = c.lights_fragment_begin; luzesEmLaco(c); expect(c.lights_fragment_begin).toBe(a);
  });
  it('trecho desconhecido: mantém o original', () => {
    const v = { lights_physical_pars_fragment: 'x', lights_fragment_begin: 'y' };
    expect(luzesEmLaco(v)).toBe(false); expect(v).toEqual({ lights_physical_pars_fragment: 'x', lights_fragment_begin: 'y' });
  });
});
