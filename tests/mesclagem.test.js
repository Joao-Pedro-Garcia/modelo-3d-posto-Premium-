// Preparo para mesclagem: os triângulos, materiais e a UV final que o shader usa ficam iguais.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { subGeometria, separarMultiMaterial, texturaNaUV, aplicarUV } from '../src/core/Mesclagem.js';

// triângulos em mundo de uma malha, cada um com o material usado
function tris(root) {
  const out = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, pos = g.attributes.position, idx = g.index;
    const grupos = Array.isArray(o.material) ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
    for (const gr of grupos) {
      const mat = Array.isArray(o.material) ? o.material[gr.materialIndex] : o.material;
      const n = idx ? idx.count : pos.count;
      for (let i = gr.start; i < Math.min(n, gr.start + gr.count); i += 3) {
        const v = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i + j) : i + j).applyMatrix4(o.matrixWorld).toArray().map((x) => x.toFixed(5)).join(','));
        out.push(mat.uuid + ':' + v.join(';'));
      }
    }
  });
  return out.sort();
}

describe('mesclagem sem mudar a imagem', () => {
  it('subGeometria recorta o mesmo trecho (indexada e não indexada)', () => {
    const g = new THREE.BoxGeometry(1, 2, 3);
    const s = subGeometria(g, 6, 12);
    expect(s.index.count).toBe(12);
    expect([...s.index.array]).toEqual([...g.index.array.slice(6, 18)]);
    const n = g.toNonIndexed(), sn = subGeometria(n, 6, 12);
    expect(sn.attributes.position.count).toBe(12);
    expect(sn.attributes.position.getX(0)).toBe(n.attributes.position.getX(6));
  });
  it('malha multimaterial vira uma malha por grupo com os mesmos triângulos e materiais', () => {
    const root = new THREE.Group();
    const mats = [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: i * 40 }));
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), mats);
    caixa.position.set(3, 1, -2); caixa.rotation.y = 0.7; caixa.castShadow = true;
    root.add(caixa);
    const antes = tris(root);
    expect(separarMultiMaterial(root, () => false)).toBe(1);
    expect(root.children.length).toBe(6);
    expect(root.children.every((m) => !Array.isArray(m.material) && m.castShadow)).toBe(true);
    expect(tris(root)).toEqual(antes);
  });
  it('não separa o que deve ser pulado', () => {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]));
    expect(separarMultiMaterial(root, () => true)).toBe(0);
    expect(root.children.length).toBe(1);
  });
  it('mesma textura com repetição/rotação diferentes → um material; a UV final é a mesma do shader', () => {
    const img = { width: 4, height: 4 };
    const base = new THREE.MeshStandardMaterial({ map: new THREE.Texture(img), roughnessMap: new THREE.Texture(img) });
    base.map.wrapS = base.map.wrapT = base.roughnessMap.wrapS = base.roughnessMap.wrapT = THREE.RepeatWrapping;
    const tam = (rx, ry, rot) => { const m = base.clone(); for (const k of ['map', 'roughnessMap']) { m[k] = base[k].clone(); m[k].repeat.set(rx, ry); m[k].rotation = rot; } return m; };
    const a = tam(3, 2, 0), b = tam(5.5, 1, Math.PI / 2);
    const ta = texturaNaUV(a), tb = texturaNaUV(b);
    expect(ta.mat).toBe(tb.mat);
    expect(ta.mat.map.repeat.x).toBe(1);
    const geo = new THREE.PlaneGeometry(2, 2);
    const uvAntes = [];
    b.map.updateMatrix();
    for (let i = 0; i < geo.attributes.uv.count; i++) uvAntes.push(new THREE.Vector3(geo.attributes.uv.getX(i), geo.attributes.uv.getY(i), 1).applyMatrix3(b.map.matrix));
    aplicarUV(geo, tb.uv);
    tb.mat.map.updateMatrix();
    for (let i = 0; i < geo.attributes.uv.count; i++) {
      const d = new THREE.Vector3(geo.attributes.uv.getX(i), geo.attributes.uv.getY(i), 1).applyMatrix3(tb.mat.map.matrix);
      expect(d.x).toBeCloseTo(uvAntes[i].x, 5); expect(d.y).toBeCloseTo(uvAntes[i].y, 5);
    }
  });
  it('não mexe em material com outras texturas, transparente, emissivo ou com shader próprio', () => {
    const t = new THREE.Texture({ width: 4, height: 4 });
    expect(texturaNaUV(new THREE.MeshStandardMaterial({ map: t, aoMap: t }))).toBe(null);
    expect(texturaNaUV(new THREE.MeshStandardMaterial({ map: t, transparent: true }))).toBe(null);
    expect(texturaNaUV(new THREE.MeshStandardMaterial({ map: t, emissive: 0x111111 }))).toBe(null);
    const c = new THREE.MeshStandardMaterial({ map: t }); c.onBeforeCompile = () => {};
    expect(texturaNaUV(c)).toBe(null);
    const d = new THREE.MeshStandardMaterial({ map: t, normalMap: t.clone() }); d.normalMap.repeat.set(2, 2);
    expect(texturaNaUV(d)).toBe(null);   // mapas com transformações diferentes
  });
});

describe('conjunto rígido (bico da bomba)', () => {
  it('junta por material no referencial da raiz, com os mesmos triângulos', async () => {
    const { juntarPorMaterial } = await import('../src/core/Mesclagem.js');
    const raiz = new THREE.Group(); raiz.position.set(5, 1, 2); raiz.rotation.y = 0.4;
    const a = new THREE.MeshStandardMaterial(), b = new THREE.MeshStandardMaterial();
    const sub = new THREE.Group(); sub.position.set(0, 0.2, 0); sub.rotation.x = 0.3; raiz.add(sub);
    for (const [m, x, pai] of [[a, 0, raiz], [a, 0.1, sub], [b, 0.2, raiz], [a, 0.3, sub]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), m); o.position.x = x; pai.add(o); }
    const antes = tris(raiz).filter((t) => t.startsWith(a.uuid));
    expect(juntarPorMaterial(raiz)).toBe(3);
    let n = 0; raiz.traverse((o) => { if (o.isMesh) n++; });
    expect(n).toBe(2);   // uma de "a" + a de "b" (sozinha, intacta)
    const depois = tris(raiz).filter((t) => t.startsWith(a.uuid));
    expect(depois).toEqual(antes);
  });
});
