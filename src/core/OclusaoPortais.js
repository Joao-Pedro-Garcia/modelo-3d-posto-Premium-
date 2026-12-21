// =============================================================================
// OclusaoPortais.js — não desenha o que está DENTRO de uma ala da edificação
// quando a câmera está fora dela e nenhuma abertura da ala deixa ver a peça.
//
// Cada ala é uma caixa cujas faces passam por dentro das paredes, da laje e do
// piso. As "aberturas" de cada face (vitrine, portas, janelas, claraboia…) são
// medidas na geometria real por amostragem (calcularAberturas, rodada uma vez
// por scripts/oclusao.cjs e gravada em src/config/oclusao.json): um ponto da
// face só conta como fechado se estiver DENTRO de um sólido opaco ou SOBRE uma
// superfície opaca — e uma célula de 5 cm só é fechada se os 4 cantos e o centro
// forem fechados. Vidro, portas (que abrem), peças interativas e tudo que se
// move NÃO contam como fechamento: viram abertura.
//
// Regra (exata): toda linha de visão de fora até um ponto dentro da caixa cruza
// a fronteira da caixa num ponto aberto. Então uma peça inteiramente dentro da
// ala só pode aparecer se a caixa envolvente dela tocar a pirâmide "câmera →
// retângulo de abertura" de alguma abertura voltada para a câmera. Se não tocar
// nenhuma, ela não tem um pixel na tela: sai da passada de imagem (camada 0) mas
// continua lançando sombra e sendo clicável/colidível como antes.
//
// Segurança: se a geometria de fechamento mudar (editor, outro construtor), a
// impressão digital não confere e a ala fica sem oclusão (tudo desenhado).
// =============================================================================
import * as THREE from 'three';

export const CAMADA_OCULTA = 29;
const BIT_OCULTO = 1 << CAMADA_OCULTA;
const FACES = [
  { eixo: 'x', lado: 0, n: [-1, 0, 0] }, { eixo: 'x', lado: 1, n: [1, 0, 0] },
  { eixo: 'y', lado: 0, n: [0, -1, 0] }, { eixo: 'y', lado: 1, n: [0, 1, 0] },
  { eixo: 'z', lado: 0, n: [0, 0, -1] }, { eixo: 'z', lado: 1, n: [0, 0, 1] },
];
const EIXOS = { x: 0, y: 1, z: 2 };
// eixos do plano de cada face (u, v)
const PLANO = { x: ['z', 'y'], y: ['x', 'z'], z: ['x', 'y'] };

// --------------------------------------------------------------- geometria --
// retângulo de abertura → 4 cantos em mundo (face, posição do plano, u0,u1,v0,v1)
export function cantosDoRetangulo(eixo, pos, r) {
  const [eu, ev] = PLANO[eixo];
  const p = (u, v) => { const o = { x: 0, y: 0, z: 0 }; o[eixo] = pos; o[eu] = u; o[ev] = v; return new THREE.Vector3(o.x, o.y, o.z); };
  return [p(r[0], r[2]), p(r[1], r[2]), p(r[1], r[3]), p(r[0], r[3])];
}

// planos (normal para DENTRO) da pirâmide infinita câmera → retângulo, cortada no plano da abertura
// (só o que está além da abertura, visto da câmera)
const _ce = new THREE.Vector3(), _a = new THREE.Vector3(), _b2 = new THREE.Vector3(), _n = new THREE.Vector3();
export function piramide(c, cantos, out = []) {
  // reaproveita os 5 planos de out (sem criar objetos a cada quadro)
  while (out.length < 5) out.push(new THREE.Plane());
  out.length = 5;
  _ce.set(0, 0, 0); for (const k of cantos) _ce.add(k); _ce.multiplyScalar(0.25);
  for (let i = 0; i < 4; i++) {
    _a.subVectors(cantos[i], c); _b2.subVectors(cantos[(i + 1) % 4], c);
    _n.crossVectors(_a, _b2).normalize();
    const pl = out[i].setFromNormalAndCoplanarPoint(_n, c);
    if (pl.distanceToPoint(_ce) < 0) pl.negate();
  }
  const np = out[4].setFromCoplanarPoints(cantos[0], cantos[1], cantos[2]);
  if (np.distanceToPoint(c) > 0) np.negate();   // lado de dentro = oposto à câmera
  return out;
}

// a caixa toca o volume dos planos? (falso só quando está inteira do lado de fora de algum plano)
export function caixaTocaPlanos(box, planos, folga = 0) {
  for (const pl of planos) {
    const n = pl.normal;
    const x = n.x > 0 ? box.max.x : box.min.x, y = n.y > 0 ? box.max.y : box.min.y, z = n.z > 0 ? box.max.z : box.min.z;
    if (n.x * x + n.y * y + n.z * z + pl.constant < -folga) return false;
  }
  return true;
}

// cobre as células abertas de uma grade (bool[nu][nv]) com retângulos que as CONTÊM (nunca menos):
// cobertura exata gulosa e, se passar de maxRet, une os pares que menos aumentam a área
export function retangulosDaGrade(aberta, nu, nv, u0, v0, passo, maxRet = 16) {
  const usado = new Uint8Array(nu * nv), rets = [];
  const livre = (i, j) => aberta[i * nv + j] && !usado[i * nv + j];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    if (!livre(i, j)) continue;
    let j1 = j; while (j1 + 1 < nv && livre(i, j1 + 1)) j1++;
    let i1 = i;
    while (i1 + 1 < nu) { let ok = true; for (let y = j; y <= j1; y++) if (!livre(i1 + 1, y)) { ok = false; break; } if (!ok) break; i1++; }
    for (let x = i; x <= i1; x++) for (let y = j; y <= j1; y++) usado[x * nv + y] = 1;
    rets.push([u0 + i * passo, u0 + (i1 + 1) * passo, v0 + j * passo, v0 + (j1 + 1) * passo]);
  }
  const area = (r) => (r[1] - r[0]) * (r[3] - r[2]);
  const uniao = (r, s) => [Math.min(r[0], s[0]), Math.max(r[1], s[1]), Math.min(r[2], s[2]), Math.max(r[3], s[3])];
  while (rets.length > maxRet) {
    let bi = 0, bj = 1, best = Infinity;
    for (let x = 0; x < rets.length; x++) for (let y = x + 1; y < rets.length; y++) {
      const ganho = area(uniao(rets[x], rets[y])) - area(rets[x]) - area(rets[y]);
      if (ganho < best) { best = ganho; bi = x; bj = y; }
    }
    rets[bi] = uniao(rets[bi], rets[bj]); rets.splice(bj, 1);
  }
  return rets;
}

// ------------------------------------------------------ fechamento (oclusor) --
// malhas que podem FECHAR uma face: opacas, paradas, sem interação, de tipos que não se mexem
export function oclusores(registry, tiposExcluidos, maxTri = 20000) {
  const lista = [];
  for (const [id, obj] of registry.objects) {
    if (tiposExcluidos.has(registry.def(id)?.tipo)) continue;
    obj.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.morphTargetInfluences || o.name === 'lote') return;
      for (let q = o; q; q = q.parent) if (q.userData.interact || q.userData.noMerge || q.userData.spin) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.some((m) => !m || m.visible === false || m.transparent || m.opacity < 1 || m.alphaTest > 0 || m.transmission > 0 || m.colorWrite === false || m.depthWrite === false || m.alphaMap)) return;
      if (o.userData.isCollider && mats.every((m) => m.visible === false)) return;
      const g = o.geometry, n = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      if (n > maxTri || o.matrixWorld.determinant() <= 0) return;
      lista.push(o);
    });
  }
  return lista;
}

const _bb = new THREE.Box3();
function caixaMundo(o, out) {
  const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
  return out.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
}
// a peça (não parada) mudou de lugar desde a última vez? (matriz ou instâncias)
function mexeu(m) {
  const e = m.o.matrixWorld.elements; let x = false;
  for (let i = 0; i < 16; i++) if (e[i] !== m.mw[i]) { x = true; m.mw[i] = e[i]; }
  if (m.o.instanceMatrix && m.o.instanceMatrix.version !== m.iv) { m.iv = m.o.instanceMatrix.version; x = true; }
  return x;
}
// caixa em mundo de uma malha comum ou instanciada (todas as instâncias)
function caixaDe(o, out) {
  if (o.isInstancedMesh) { o.computeBoundingBox(); return out.copy(o.boundingBox).applyMatrix4(o.matrixWorld); }
  return caixaMundo(o, out);
}
// impressão digital dos oclusores perto da caixa (conta + soma das caixas em mm)
export function impressao(lista, caixa, margem = 0.6) {
  const ex = caixa.clone().expandByScalar(margem);
  let n = 0, s = 0;
  for (const o of lista) {
    caixaMundo(o, _bb); if (!_bb.intersectsBox(ex)) continue;
    n++; s += Math.round(_bb.min.x * 1000) + Math.round(_bb.min.y * 1000) * 3 + Math.round(_bb.min.z * 1000) * 7 + Math.round(_bb.max.x * 1000) * 11 + Math.round(_bb.max.y * 1000) * 13 + Math.round(_bb.max.z * 1000) * 17;
  }
  return n + ':' + s;
}

// ---------------------------------------------------- cálculo das aberturas --
// Roda no navegador (scripts/oclusao.cjs). celulas: [{ nome, caixa: [x0,y0,z0,x1,y1,z1] }]
export function calcularAberturas(registry, tiposExcluidos, celulas, { passo = 0.05, grosso = 0.25, busca = 0.45, lista = null } = {}) {
  const todos = lista || oclusores(registry, tiposExcluidos);
  const ray = new THREE.Raycaster();
  const lados = new Map();
  for (const o of todos) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { lados.set(m, m.side); m.side = THREE.DoubleSide; }
  const dir = new THREE.Vector3(), orig = new THREE.Vector3(), nrm = new THREE.Vector3();
  const resultado = [];
  try {
    for (const cel of celulas) {
      const caixa = new THREE.Box3(new THREE.Vector3(...cel.caixa.slice(0, 3)), new THREE.Vector3(...cel.caixa.slice(3)));
      const faces = [];
      for (const F of FACES) {
        const ax = EIXOS[F.eixo], [eu, ev] = PLANO[F.eixo];
        const base = F.lado ? caixa.max.getComponent(ax) : caixa.min.getComponent(ax);
        const U0 = caixa.min.getComponent(EIXOS[eu]), U1 = caixa.max.getComponent(EIXOS[eu]);
        const V0 = caixa.min.getComponent(EIXOS[ev]), V1 = caixa.max.getComponent(EIXOS[ev]);
        // candidatos perto da laje da face
        const laje = new THREE.Box3().copy(caixa); laje.min.setComponent(ax, base - busca - 0.1); laje.max.setComponent(ax, base + busca + 0.1);
        const cand = todos.filter((o) => caixaMundo(o, _bb).intersectsBox(laje));
        const fechado = (pos, u, v) => {
          const pt = { x: 0, y: 0, z: 0 }; pt[F.eixo] = pos; pt[eu] = u; pt[ev] = v;
          nrm.set(0, 0, 0).setComponent(ax, 1);
          // sobre uma superfície opaca (±2 mm)
          orig.set(pt.x, pt.y, pt.z).addScaledVector(nrm, -0.002); dir.copy(nrm); ray.set(orig, dir); ray.near = 0; ray.far = 0.004;
          if (ray.intersectObjects(cand, false).length) return true;
          // dentro de um sólido fechado: nos dois sentidos, o 1º acerto é a face de SAÍDA do mesmo objeto
          for (const s of [1, -1]) {
            orig.set(pt.x, pt.y, pt.z); dir.copy(nrm).multiplyScalar(s); ray.set(orig, dir); ray.far = 1.0;
            const h = ray.intersectObjects(cand, false)[0];
            if (!h || !h.face) return false;
            const fn = h.face.normal.clone().transformDirection(h.object.matrixWorld);
            if (fn.dot(dir) <= 0) return false;
            if (s === 1) { var obj1 = h.object; } else if (h.object !== obj1) return false;
          }
          return true;
        };
        // posições candidatas do plano: acertos dos raios na espessura + pontos médios
        const freq = new Map(); const cands = { add: (x) => freq.set(x, (freq.get(x) || 0) + 1) };
        for (let u = U0 + grosso / 2; u < U1; u += grosso) for (let v = V0 + grosso / 2; v < V1; v += grosso) {
          const pt = { x: 0, y: 0, z: 0 }; pt[F.eixo] = base - busca; pt[eu] = u; pt[ev] = v;
          nrm.set(0, 0, 0).setComponent(ax, 1); orig.set(pt.x, pt.y, pt.z); ray.set(orig, nrm); ray.near = 0; ray.far = 2 * busca;
          const hs = ray.intersectObjects(cand, false).map((h) => h.point.getComponent(ax));
          hs.forEach((x, i) => { cands.add(Math.round(x * 1000) / 1000); if (i) cands.add(Math.round((x + hs[i - 1]) * 500) / 1000); });
        }
        // as 16 posições mais frequentes (paredes, faces de laje/forro e meios das espessuras)
        const topo = [...freq.entries()].sort((x, y) => y[1] - x[1]).slice(0, 16).map(([x]) => x);
        let melhor = base, melhorN = -1;
        for (const pos of topo) {
          let n = 0;
          for (let u = U0 + grosso / 2; u < U1; u += grosso) for (let v = V0 + grosso / 2; v < V1; v += grosso) if (fechado(pos, u, v)) n++;
          if (n > melhorN) { melhorN = n; melhor = pos; }
        }
        // grade fina no plano escolhido: célula fechada só com 4 cantos + centro fechados
        const nu = Math.ceil((U1 - U0) / passo), nv = Math.ceil((V1 - V0) / passo);
        const canto = new Uint8Array((nu + 1) * (nv + 1));
        // na borda da face (encontro com o piso, o forro ou a parede vizinha) amostra 3 mm para dentro:
        // exatamente na aresta os raios correm rentes às superfícies e o teste fica indefinido
        const E = 0.003, cu = (u) => Math.min(U1 - E, Math.max(U0 + E, u)), cv = (v) => Math.min(V1 - E, Math.max(V0 + E, v));
        for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) canto[i * (nv + 1) + j] = fechado(melhor, cu(U0 + i * passo), cv(V0 + j * passo)) ? 1 : 0;
        const aberta = new Uint8Array(nu * nv); let nAb = 0;
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
          const ok = canto[i * (nv + 1) + j] && canto[(i + 1) * (nv + 1) + j] && canto[i * (nv + 1) + j + 1] && canto[(i + 1) * (nv + 1) + j + 1] &&
            fechado(melhor, cu(U0 + (i + 0.5) * passo), cv(V0 + (j + 0.5) * passo));
          if (!ok) { aberta[i * nv + j] = 1; nAb++; }
        }
        const rets = retangulosDaGrade(aberta, nu, nv, U0, V0, passo).map((r) => [r[0] - 0.01, r[1] + 0.01, r[2] - 0.01, r[3] + 0.01].map((x) => +x.toFixed(3)));
        faces.push({ eixo: F.eixo, lado: F.lado, pos: melhor, fracaoAberta: +(nAb / (nu * nv)).toFixed(4), aberturas: rets });
      }
      // caixa calibrada (faces nos planos escolhidos)
      const cx = [0, 0, 0, 0, 0, 0];
      for (const f of faces) cx[EIXOS[f.eixo] + (f.lado ? 3 : 0)] = f.pos;
      const cb = new THREE.Box3(new THREE.Vector3(cx[0], cx[1], cx[2]), new THREE.Vector3(cx[3], cx[4], cx[5]));
      resultado.push({ nome: cel.nome, caixa: cx, faces, impressao: impressao(todos, cb) });
    }
  } finally {
    for (const [m, s] of lados) m.side = s;
  }
  return resultado;
}

// ---------------------------------------------------------------- execução --
export class OclusaoPortais {
  // dados: saída de calcularAberturas; candidatas: malhas a testar (não as que se movem pela cena)
  // margemCamera: câmera a menos disso da caixa conta como dentro — o plano de corte perto (5 cm) pode
  // atravessar a face externa de uma parede de até ~45 cm e deixar ver o outro lado
  constructor(dados, { registry, tiposExcluidos, margemCamera = 0.6 } = {}) {
    this.margem = margemCamera; this.ligada = true;
    this.stats = { ocultas: 0, testadas: 0 };
    // oclusores na montagem (antes dos sistemas acrescentarem peças): o cálculo usa a mesma lista
    const todos = this.oclusores = registry ? oclusores(registry, tiposExcluidos) : null;
    this.alas = [];
    for (const d of dados) {
      const caixa = new THREE.Box3(new THREE.Vector3(d.caixa[0], d.caixa[1], d.caixa[2]), new THREE.Vector3(d.caixa[3], d.caixa[4], d.caixa[5]));
      if (todos) {
        const imp = impressao(todos, caixa);
        if (imp !== d.impressao) { console.warn('Oclusão: geometria da', d.nome, 'mudou (', imp, '≠', d.impressao, ') — sem oclusão nela'); continue; }
      }
      const abs = [];
      for (const f of d.faces) {
        const n = new THREE.Vector3(); n.setComponent(EIXOS[f.eixo], f.lado ? 1 : -1);
        for (const r of f.aberturas) abs.push({ n, pos: f.pos, eixo: f.eixo, cantos: cantosDoRetangulo(f.eixo, f.pos, r), planos: [] });
      }
      this.alas.push({ nome: d.nome, caixa, abs, grupos: new Map(), usar: [] });
    }
    this._c = new THREE.Vector3(); this._cAnt = new THREE.Vector3(Infinity, 0, 0);
  }

  // ala (índice) que contém a caixa, ou -1
  alaDe(bb) { for (let i = 0; i < this.alas.length; i++) if (this.alas[i].caixa.containsBox(bb)) return i; return -1; }

  // registra uma malha (num grupo: o elemento) se a caixa dela estiver inteira dentro de uma ala
  registrar(o, parada, grupo = o) {
    if (!o.geometry || o.isSkinnedMesh) return false;
    const bb = caixaDe(o, new THREE.Box3());
    const i = this.alaDe(bb); if (i < 0) return false;
    if (o.layers.mask & BIT_OCULTO) o.layers.mask = (o.layers.mask & ~BIT_OCULTO) | 1;   // começa visível
    const a = this.alas[i];
    let g = a.grupos.get(grupo);
    if (!g) { g = { bb: new THREE.Box3(), malhas: [], parada: true }; a.grupos.set(grupo, g); }
    g.malhas.push({ o, bb, parada, oculta: false, mw: Float64Array.from(o.matrixWorld.elements), iv: o.instanceMatrix ? o.instanceMatrix.version : -1 });
    g.bb.union(bb); if (!parada) g.parada = false;
    return true;
  }

  // antes de cada desenho (matrizes e câmera já atualizadas). A visibilidade só depende da POSIÇÃO
  // da câmera: parada a câmera e paradas as peças, nada é recalculado.
  atualizar(camera) {
    const c = this._c.setFromMatrixPosition(camera.matrixWorld);
    const mesmaPos = c.equals(this._cAnt); this._cAnt.copy(c);
    let ocultas = 0, testadas = 0;
    for (const a of this.alas) {
      const dentro = !this.ligada || a.caixa.distanceToPoint(c) <= this.margem;
      if (!mesmaPos) {
        a.usar.length = 0;
        if (!dentro) for (const ab of a.abs) {
          // aberturas voltadas para a câmera (câmera do lado de fora do plano da face)
          if ((c.getComponent(EIXOS[ab.eixo]) - ab.pos) * ab.n.getComponent(EIXOS[ab.eixo]) <= 0) continue;
          piramide(c, ab.cantos, ab.planos); a.usar.push(ab.planos);
        }
      }
      const toca = (bb) => { testadas++; for (const pl of a.usar) if (caixaTocaPlanos(bb, pl, 1e-4)) return true; return false; };
      // sala inteira fora de todas as pirâmides: tudo nela fica escondido sem testar peça por peça
      const salaVista = dentro || toca(a.caixa);
      if (!salaVista && !mesmaPos) {
        for (const g of a.grupos.values()) for (const m of g.malhas) {
          if (!m.parada && mexeu(m)) caixaDe(m.o, m.bb);
          const ver = !a.caixa.containsBox(m.bb);
          if (!ver !== m.oculta) { m.oculta = !ver; m.o.layers.mask = ver ? ((m.o.layers.mask & ~BIT_OCULTO) | 1) : ((m.o.layers.mask & ~1) | BIT_OCULTO); }
          if (m.oculta) ocultas++;
        }
        continue;
      }
      for (const g of a.grupos.values()) {
        let mudou = false;
        if (!g.parada) for (const m of g.malhas) if (!m.parada && mexeu(m)) { caixaDe(m.o, m.bb); mudou = true; }
        if (mesmaPos && !mudou) { for (const m of g.malhas) if (m.oculta) ocultas++; continue; }
        if (mudou) { g.bb.makeEmpty(); for (const m of g.malhas) g.bb.union(m.bb); }
        const grupoVisto = dentro || toca(g.bb);
        for (const m of g.malhas) {
          // peça que saiu da ala (foi movida para fora): volta a ser sempre desenhada
          const ver = grupoVisto && (dentro || g.malhas.length === 1 || toca(m.bb)) || !a.caixa.containsBox(m.bb);
          if (!ver !== m.oculta) {
            m.oculta = !ver;
            m.o.layers.mask = ver ? ((m.o.layers.mask & ~BIT_OCULTO) | 1) : ((m.o.layers.mask & ~1) | BIT_OCULTO);
          }
          if (m.oculta) ocultas++;
        }
      }
    }
    this.stats.ocultas = ocultas; this.stats.testadas = testadas;
  }

  desligar() {
    this.ligada = false;
    for (const a of this.alas) for (const g of a.grupos.values()) for (const m of g.malhas) if (m.oculta) { m.oculta = false; m.o.layers.mask = (m.o.layers.mask & ~BIT_OCULTO) | 1; }
    this.alas = [];
  }
}
