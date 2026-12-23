// =============================================================================
// OrdemPorMaterial.js — objetos opacos desenhados agrupados por programa e material.
//
// O padrão do Three.js é do mais perto para o mais longe: vizinhos quase nunca têm
// o mesmo material, e a cada troca de programa o processador reenvia todas as luzes
// (17 de área + pontuais + sol) e os parâmetros. No celular isso era metade do
// tempo do quadro. Para opacos a ordem não muda a imagem (o teste de profundidade
// decide), e as placas de celular já descartam sozinhas o que fica escondido.
// =============================================================================
const SEM = 1e9;
export function instalarOrdemPorMaterial(renderer) {
  const ordem = new WeakMap();
  const de = (m) => {
    const o = ordem.get(m); if (o !== undefined) return o;
    const p = renderer.properties.get(m).currentProgram;
    if (!p) return SEM;                       // ainda sem programa: no fim, neste quadro
    ordem.set(m, p.id); return p.id;
  };
  const chave = (it) => (it._mat === it.material ? it._ord : ((it._mat = it.material), (it._ord = de(it.material))));
  const comparar = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a._ord - b._ord || a.material.id - b.material.id || a.geometry.id - b.geometry.id || a.z - b.z || a.id - b.id;
  renderer.setOpaqueSort((a, b) => { chave(a); chave(b); return comparar(a, b); });
}
