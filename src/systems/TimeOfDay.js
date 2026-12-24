// =============================================================================
// TimeOfDay.js — manhã, meio-dia, tarde, pôr do sol e noite (com transição).
// Controla sol/céu/neblina/exposição, ambiente de reflexos, luzes noturnas
// (cobertura, testeira, totem, postes, faróis) e brilho dos letreiros.
// =============================================================================
import * as THREE from 'three';
import { allEmissives } from '../core/Materials.js';
import { Folga } from '../core/Preparo.js';

// elev/azim em graus. Orientação: o pátio é voltado para o SUL (+Z); fictício.
// Preenchimento do céu (hemi) calibrado pela razão física céu/sol de céu limpo
// (difusa/direta ≈ 0,14 para elevação 24–38°: luz do céu ≈ 0,37–0,38 para sol 2,6–3,0;
// a parcela restante vem do reflexo do céu e do rebote sob a cobertura).
export const PERIODOS = {
  manha:   { label: 'Manhã (8h)', hora: 8, elev: 24, azim: 80, sun: 2.6, sunColor: 0xffe2bf, hemi: 0.4, sky: 0xbcd3ea, ground: 0x8a7f70, turb: 3.5, rayl: 1.4, fog: 0xc9d7e6, exp: 0.63, env: 0.4, night: 0, cloud: 0.35 },
  meiodia: { label: 'Meio-dia (12h)', hora: 12, elev: 72, azim: 10, sun: 3.4, sunColor: 0xfff6ea, hemi: 0.48, sky: 0xd2e4f6, ground: 0x8c8478, turb: 2.5, rayl: 1.0, fog: 0xd6e2ee, exp: 0.56, env: 0.35, night: 0, cloud: 0.3 },
  tarde:   { label: 'Tarde (15h30)', hora: 15.5, elev: 38, azim: -55, sun: 3.0, sunColor: 0xfff0d6, hemi: 0.44, sky: 0xc8dcf0, ground: 0x8a7f70, turb: 3.2, rayl: 1.2, fog: 0xd2dde8, exp: 0.61, env: 0.38, night: 0, cloud: 0.4 },
  por:     { label: 'Pôr do sol (18h)', hora: 18, elev: 4, azim: -82, sun: 2.2, sunColor: 0xff9b55, hemi: 0.36, sky: 0xf0b48a, ground: 0x5a4a40, turb: 8, rayl: 2.6, fog: 0xe0a882, exp: 0.78, env: 0.6, night: 0.55, cloud: 0.45 },
  noite:   { label: 'Noite (21h)', hora: 21, elev: -18, azim: -110, sun: 0.0, sunColor: 0x8899cc, hemi: 0.12, sky: 0x1a2440, ground: 0x0e0e12, turb: 1, rayl: 0.3, fog: 0x0c1020, exp: 0.9, env: 2.5, night: 1, cloud: 0.2 },
};

export class TimeOfDay {
  constructor(engine, ctx, registry) {
    this.engine = engine; this.ctx = ctx; this.registry = registry;
    this.current = null; this.state = null;
    this.nightMats = new Set(); this.streetLenses = []; this.nightGroupMats = [];
    this.moonLight = new THREE.DirectionalLight(0x9fb4e6, 0);
    this.moonLight.position.set(-30, 60, -40);
    engine.scene.add(this.moonLight);
    this.streetPointLights = [];
  }
  collect() {
    this.nightMats.clear(); this.streetLenses = [];
    this.engine.scene.traverse((o) => {
      if (o.userData.nightMaterials) for (const m of o.userData.nightMaterials) this.nightMats.add(m);
      if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.userData?.nightGlow != null) this.nightMats.add(m);
      if (o.userData.streetLight) this.streetLenses.push(o);
    });
    // luzes pontuais de rua (poucas, para custo baixo): as 6 mais próximas do posto
    if (!this.streetPointLights.length) {
      const lenses = [...this.streetLenses].sort((a, b) => a.getWorldPosition(new THREE.Vector3()).length() - b.getWorldPosition(new THREE.Vector3()).length()).slice(0, 6);
      for (const l of lenses) {
        const p = l.getWorldPosition(new THREE.Vector3());
        const sl = new THREE.SpotLight(0xffd9a6, 0, 30, 0.9, 0.6, 1.6);
        sl.position.copy(p); sl.target.position.set(p.x, 0, p.z);
        this.engine.scene.add(sl, sl.target);
        this.streetPointLights.push(sl);
      }
    }
  }
  api() { return this.ctx.api.ILUMINACAO_001; }

  set(name, { instant = false } = {}) {
    const p = PERIODOS[name] || PERIODOS.tarde;
    this.current = name;
    const target = { ...p }, vez = this.vez = (this.vez || 0) + 1;
    this.uniao = null; this._mostradas = null;
    if (instant || !this.state) { this.anim = null; this.state = { ...p }; this.apply(this.state); this.engine.updateEnvironment(this.api()?.sky, this.current); return; }
    this.anim = null;
    // Acender/apagar luzes muda o programa de TODOS os materiais. Prepara antes, com o posto andando
    // na luz atual: durante a transição valem as luzes dos dois horários (as apagadas têm intensidade
    // 0, não mudam a imagem) e no fim só as do horário novo.
    const comecar = () => { if (vez === this.vez) { this.anim = { from: { ...this.state }, to: target, t: 0 }; } };
    if (!this.preparar) { comecar(); return; }
    const atual = this.luzes(this.state), alvo = this.luzes(target), uniao = new Map();
    for (const [l, a] of atual) { const b = alvo.get(l); uniao.set(l, { v: a.v || b.v, s: a.s || b.s }); }
    const igual = (x, y) => [...x].every(([l, a]) => a.v === y.get(l).v && a.s === y.get(l).s);
    // celular: a luz pronta do horário novo é calculada agora e entra no meio da transição
    const acesas = this._acesas, pronto = async () => { await this.engine.prepararReflexo(name); if (acesas) { const f = new Folga(6); await this.luzPronta.calcular(() => f.ceder(), acesas); } };
    if (igual(atual, alvo)) { this.preparando = pronto().then(comecar, comecar); return; }
    this.uniao = uniao; this.apply(this.state);
    const com = (m) => (f) => { this.porLuzes(m); try { return f(); } finally { if (this._mostradas) this.porLuzes(this._mostradas); else this.apply(this.state); } };
    this._mostradas = atual; this.porLuzes(atual);
    this.preparando = (async () => {
      try {
        await pronto();
        if (!igual(atual, uniao)) await this.preparar(com(uniao));
        if (vez === this.vez && !igual(alvo, uniao)) await this.preparar(com(alvo));
      } catch (e) { console.warn('Preparo do horário:', e); }
      if (vez === this.vez) { this._mostradas = null; comecar(); }
    })();
  }
  // luzes que ligam/desligam: estado (visível, com sombra) que um horário pede, sem mudar o atual
  luzes(p) {
    const guarda = this.uniao, mostr = this._mostradas; this.uniao = null; this._mostradas = null;
    this.apply(p);
    const r = new Map(); this.engine.scene.traverse((o) => { if (o.isLight && o.layers.mask && !o.isAmbientLight && !o.isHemisphereLight) r.set(o, { v: o.visible, s: o.castShadow }); });
    this._acesas = this.luzPronta?.acesas();
    this.uniao = guarda; this._mostradas = mostr;
    this.apply(this.state);
    return r;
  }
  porLuzes(m) { if (m) for (const [l, a] of m) { l.visible = a.v; l.castShadow = a.s; } }
  update(dt) {
    if (!this.anim) return;
    this.anim.t += dt / 1.6;
    const k = Math.min(1, this.anim.t), e = k * k * (3 - 2 * k);
    const s = {};
    for (const key of Object.keys(this.anim.to)) {
      const a = this.anim.from[key], b = this.anim.to[key];
      if (typeof b === 'number' && key.match(/Color|sky|ground|fog/) && key !== 'skyx') s[key] = new THREE.Color(a).lerp(new THREE.Color(b), e).getHex();
      else if (typeof b === 'number') s[key] = a + (b - a) * e;
      else s[key] = b;
    }
    this.state = s;
    this.apply(s);
    if (k >= 0.5) this.luzPronta?.trocar();
    if (k >= 1) { this.anim = null; if (this.uniao) { this.uniao = null; this.apply(s); } this.engine.updateEnvironment(this.api()?.sky, this.current); }
  }
  apply(p) {
    const L = this.api(); if (!L) return;
    const { sky, sun, hemi, stars, moon } = L;
    const phi = THREE.MathUtils.degToRad(90 - p.elev), theta = THREE.MathUtils.degToRad(p.azim);
    const dir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    sky.material.uniforms.sunPosition.value.copy(dir);
    sky.material.uniforms.turbidity.value = p.turb;
    sky.material.uniforms.rayleigh.value = p.rayl;
    if (sky.material.uniforms.cloudCoverage) sky.material.uniforms.cloudCoverage.value = p.cloud;
    sun.position.copy(dir).multiplyScalar(90).add(sun.target.position);
    sun.intensity = Math.max(0, p.sun) * Math.min(1, Math.max(0, (p.elev + 2) / 8));
    sun.color.set(p.sunColor);
    // sempre com sombra: apagado (intensidade 0) não muda a imagem, e assim ir para a noite pede UM
    // conjunto novo de programas em vez de dois (CacheSombras não redesenha sombra de luz apagada)
    sun.castShadow = true;
    hemi.intensity = p.hemi; this.hemi = hemi; this.hemiBase = p.hemi; this.nightLevel = p.night; hemi.color.set(p.sky); hemi.groundColor.set(p.ground);
    this.engine.scene.fog.color.set(p.fog); this.engine.scene.fog.near = 150 - p.night * 60; this.engine.scene.fog.far = 1200 - p.night * 700;
    this.engine.renderer.toneMappingExposure = p.exp;
    this.engine.envIntensity = p.env; this.engine.scene.environmentIntensity = p.env;
    const night = p.night;
    stars.material.opacity = Math.max(0, night - 0.4) * 1.6;
    moon.material.opacity = Math.max(0, night - 0.5) * 2;
    this.moonLight.intensity = night * 0.35;
    // emissivos noturnos (letreiros, testeira, totem)
    for (const m of this.nightMats) {
      if (m.userData._base == null) m.userData._base = m.emissiveIntensity;
      m.emissiveIntensity = m.userData._base + (m.userData.nightGlow ?? 0.8) * night;
    }
    for (const l of this.streetLenses) l.material.emissiveIntensity = night > 0.4 ? 3 : 0;
    for (const sl of this.streetPointLights) { sl.intensity = night > 0.4 ? 60 * night : 0; sl.visible = sl.intensity > 0; }   // apagada = fora do shader (não pesa em cada pixel)
    this.moonLight.visible = this.moonLight.intensity > 0.001;
    // luzes da cobertura (noturnas) — luminárias sempre acesas são emissivas
    for (const rl of this.ctx.roomLights) {
      if (rl.light.userData?.nightOnly) {
        // dayFactor: fração acesa de dia (cobertura 0,15 = rebote do piso no forro; luzes
        // práticas noturnas 0). Focos com sombra só projetam sombra quando é noite.
        const df = rl.light.userData.dayFactor ?? 0.15;
        rl.light.intensity = (rl.light.userData.intensity || 5) * Math.max(df, night);
        rl.light.visible = rl.light.intensity > 0.001;
        if (rl.light.userData.nightShadow) rl.light.castShadow = night > 0.5;
      }
    }
    const em = allEmissives();
    const cob = em.get('cobertura'); if (cob) cob.emissiveIntensity = (cob.userData.baseIntensity || 1.6) * (0.5 + night * 1.6);
    // bloom mais intenso à noite
    if (this.engine.bloom) { this.engine.bloom.enabled = night > 0.25; this.engine.bloom.strength = 0.1 + night * 0.45; this.engine.bloom.threshold = 2.2 - night * 1.2; this.engine.bloom.radius = 0.45; }
    // faróis dos veículos
    for (const id of Object.keys(this.ctx.api)) {
      const a = this.ctx.api[id];
      if (a && a.setLights && id.startsWith('VEICULO')) a.setLights(night > 0.6);
    }
    this.engine.scene.background = null;
    this.porLuzes(this._mostradas || this.uniao);   // preparo/transição de horário: conjunto fixo de luzes
  }
  clock() {
    const d = new Date(); const h = (this.state?.hora ?? 15.5);
    d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0);
    return d;
  }
}
