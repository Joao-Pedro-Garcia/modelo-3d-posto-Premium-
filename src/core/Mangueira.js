// =============================================================================
// Mangueira.js — mangueira da bomba com peso: corda simulada (Verlet) presa no
// giratório da bomba e no bico. Cai, balança, arrasta no piso e não atravessa a
// bomba nem o carro. No coldre ela para exatamente na curva de sempre e deixa de
// ser calculada. Referencial: o da bomba (x ao longo da ilha, z para as posições).
// =============================================================================
import * as THREE from 'three';

const N = 18, LADOS = 8, SUB = 3, ANEIS = (N - 1) * SUB + 1, RAIO = 0.0185, G = 9.8, MAX = 4.7;
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion();

export class Mangueira {
  // n: { outlet, nozzle, side, hose }; caixa: { w, h, z } da bomba; piso: altura do pátio e da ilha no referencial da bomba
  constructor(bomba, n, caixa, piso = { patio: -0.2, ilhaX: 2.5, ilhaZ: 0.62 }) {
    this.bomba = bomba; this.n = n; this.caixa = caixa; this.piso = piso; this.ativa = false; this.volta = 0;
    this.p = Array.from({ length: N }, () => new THREE.Vector3()); this.a = this.p.map((v) => v.clone()); this.comp = 2.3; this.carro = null;
    const g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ANEIS * (LADOS + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(ANEIS * (LADOS + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(ANEIS * (LADOS + 1) * 2); for (let i = 0; i < ANEIS; i++) for (let j = 0; j <= LADOS; j++) { uv[(i * (LADOS + 1) + j) * 2] = i / (ANEIS - 1); uv[(i * (LADOS + 1) + j) * 2 + 1] = j / LADOS; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (let i = 0; i < ANEIS - 1; i++) for (let j = 0; j < LADOS; j++) { const a = i * (LADOS + 1) + j, b = a + LADOS + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(idx); g.boundingSphere = new THREE.Sphere(); this.geo = g; n.hose.geometry.dispose?.(); n.hose.geometry = g; n.hose.userData.detalhe = true;   // já é leve: fica fora do DetalheDistancia
    this.repouso();
  }
  ponta(out) { const z = this.n.nozzle; z.updateWorldMatrix(true, false); this.bomba.updateWorldMatrix(true, false); return this.bomba.worldToLocal(out.copy(z.userData.hoseLocal).applyMatrix4(z.matrixWorld)); }
  saida(out) { const z = this.n.nozzle; out.copy(z.userData.hoseLocal); out.y -= 0.12; return this.bomba.worldToLocal(out.applyMatrix4(z.matrixWorld)); }
  // curva de sempre, com o bico no coldre
  curva() {
    const a = this.n.outlet, e = this.ponta(new THREE.Vector3()), s = this.n.side, sag = Math.max(0.15, 1.6 - a.distanceTo(e) * 0.55);
    return new THREE.CatmullRomCurve3([a, new THREE.Vector3(a.x, a.y - 0.25, a.z + s * 0.08), new THREE.Vector3((a.x + e.x) / 2, Math.max(0.2, Math.min(a.y, e.y) - sag), (a.z + e.z) / 2 + s * 0.25), new THREE.Vector3(e.x, e.y - 0.18, e.z - s * 0.02), e], false, 'centripetal');
  }
  noColdre() { const { nozzle: z, home: h } = this.n; return z.parent === this.bomba && z.position.distanceToSquared(h.pos) < 1e-8; }
  repouso() { const c = this.curva(), ps = c.getSpacedPoints(N - 1); this.p.forEach((v, i) => { v.copy(ps[i]); this.a[i].copy(v); }); this.comp = c.getLength(); this.desenhar(); }

  // a cada quadro; barato quando parada
  passo(dt) {
    const parado = this.noColdre();
    if (parado && !this.ativa) return;
    if (!this.ativa) { this.ativa = true; this.volta = 0; }
    if (parado) {      // devolvido: assenta na curva de sempre
      if (!this.volta) { this.volta = 1e-4; this.fimPs = this.curva().getSpacedPoints(N - 1); this.iniPs = this.p.map((v) => v.clone()); }
      this.volta = Math.min(1, this.volta + dt / 0.6); const k = THREE.MathUtils.smoothstep(this.volta, 0, 1); this.p.forEach((v, i) => v.lerpVectors(this.iniPs[i], this.fimPs[i], k)); this.desenhar();
      if (this.volta >= 1) { this.ativa = false; this.volta = 0; this.repouso(); } return;
    }
    this.volta = 0; const fim = this.ponta(_v).clone(), pen = this.saida(new THREE.Vector3()), ini = this.n.outlet;
    const alvo = Math.min(MAX, Math.max(2.1, ini.distanceTo(fim) * 1.08 + 0.45)); this.comp += THREE.MathUtils.clamp(alvo - this.comp, -1.2 * dt, 3 * dt);   // carretel recolhe a sobra
    const L = this.comp / (N - 1), n = Math.min(5, Math.max(1, Math.ceil(dt / 0.012))), h = Math.min(dt, 0.06) / n;
    for (let s = 0; s < n; s++) {
      for (let i = 1; i < N - 1; i++) { const p = this.p[i], a = this.a[i]; _d.copy(p).sub(a).multiplyScalar(0.985); a.copy(p); p.add(_d); p.y -= G * h * h; }
      for (let k = 0; k < 14; k++) {
        this.p[0].copy(ini); this.p[N - 1].copy(fim); this.p[1].lerp(_t.set(ini.x, ini.y - L, ini.z), 0.6); this.p[N - 2].lerp(_t.copy(pen).sub(fim).normalize().multiplyScalar(L).add(fim), 0.5);
        for (let i = 0; i < N - 1; i++) { const p = this.p[i], q = this.p[i + 1]; _d.copy(q).sub(p); const l = _d.length() || 1e-6, e = (l - L) / l * 0.5; const fp = i === 0 ? 0 : i === N - 2 ? 2 : 1; if (i !== 0) p.addScaledVector(_d, e * (fp === 2 ? 2 : 1)); if (i !== N - 2) q.addScaledVector(_d, -e * (i === 0 ? 2 : 1)); }
        // borracha: não dobra em quina
        if (k % 3 === 0) for (let i = 1; i < N - 1; i++) { _t.copy(this.p[i - 1]).add(this.p[i + 1]).multiplyScalar(0.5); this.p[i].lerp(_t, 0.06); }
        if (k % 2) for (let i = 1; i < N - 1; i++) this.bater(i);
      }
    }
    this.desenhar();
  }
  bater(i) {
    const p = this.p[i], a = this.a[i], c = this.caixa, s = this.n.side, r = RAIO;
    const chao = (Math.abs(p.x) < this.piso.ilhaX && Math.abs(p.z) < this.piso.ilhaZ ? 0 : this.piso.patio) + r;
    if (p.y < chao) { p.y = chao; a.x += (p.x - a.x) * 0.5; a.z += (p.z - a.z) * 0.5; a.y = p.y; }      // atrito
    if (Math.abs(p.x) < c.w / 2 + r && p.y < c.h - 0.3 && p.z * s < c.z + r) p.z = s * (c.z + r);        // gabinete
    if (this.carro && i < N - 3 && p.y < this.carro.y && p.z * s > this.carro.z - r) p.z = s * (this.carro.z - r);
  }
  desenhar() {
    const P = this.geo.attributes.position, Nn = this.geo.attributes.normal, pa = P.array, na = Nn.array, p = this.p; let o = 0; _n.set(1, 0, 0);
    const pt = (i, f, out) => { const a = p[Math.max(0, i - 1)], b = p[i], c = p[Math.min(N - 1, i + 1)], d = p[Math.min(N - 1, i + 2)], f2 = f * f, f3 = f2 * f; for (const k of ['x', 'y', 'z']) out[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f3); return out; };
    const cen = this._cen || (this._cen = Array.from({ length: ANEIS }, () => new THREE.Vector3())); for (let i = 0; i < ANEIS; i++) { const s = Math.min(N - 2, Math.floor(i / SUB)); pt(s, i / SUB - s, cen[i]); }
    const bb = this._bb || (this._bb = new THREE.Box3()); bb.makeEmpty();
    for (let i = 0; i < ANEIS; i++) {
      _t.copy(cen[Math.min(ANEIS - 1, i + 1)]).sub(cen[Math.max(0, i - 1)]).normalize();
      if (i === 0 && Math.abs(_t.dot(_n)) > 0.9) _n.set(0, 0, 1);
      _n.addScaledVector(_t, -_n.dot(_t)).normalize(); _b.crossVectors(_t, _n); bb.expandByPoint(cen[i]);
      for (let j = 0; j <= LADOS; j++) { const a = j / LADOS * Math.PI * 2, c = Math.cos(a), s = -Math.sin(a), x = _n.x * c + _b.x * s, y = _n.y * c + _b.y * s, z = _n.z * c + _b.z * s; na[o] = x; na[o + 1] = y; na[o + 2] = z; pa[o] = cen[i].x + x * RAIO; pa[o + 1] = cen[i].y + y * RAIO; pa[o + 2] = cen[i].z + z * RAIO; o += 3; }
    }
    P.needsUpdate = true; Nn.needsUpdate = true; bb.getBoundingSphere(this.geo.boundingSphere); this.geo.boundingSphere.radius += RAIO; this.geo.boundingBox = null; void _q;
  }
}
