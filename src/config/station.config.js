// =============================================================================
// station.config.js — ARQUIVO CENTRAL DE CONFIGURAÇÃO ARQUITETÔNICA
// -----------------------------------------------------------------------------
// Unidade: METROS. Sistema de coordenadas (vista de cima):
//   +X = leste (lado da rua lateral leste / totem)
//   +Z = sul   (lado da avenida principal)
//   +Y = altura. Y=0 é o piso do pátio de abastecimento.
//   rot em GRAUS (rotação em torno de Y = rot[1]).
//
// Cada elemento possui:
//   id        identificador único e PERMANENTE (não renomear)
//   nome      descrição legível
//   tipo      construtor (src/builders/index.js)
//   ambiente  ambiente ao qual pertence
//   pos/rot/escala   transformação no mundo
//   dims      dimensões próprias do objeto (w = largura X local, h = altura,
//             d = profundidade Z local) — alterá-las reconstrói SÓ este elemento
//   material  nome do material (src/core/Materials.js)
//   medida    'confirmada' | 'estimada'  (nenhuma medida foi feita no local:
//             todas as dimensões vêm de estimativas por escala nas fotos)
//   status    'fiel' (reproduzido conforme referência), 'parcial' (parte
//             documentada, parte estimada), 'estimado' (não documentado,
//             completado de forma coerente) ou 'criado' (liberdade criativa
//             autorizada: testeira, rua, veículos, frentistas, interior da loja)
//   fonte     referências fotográficas/vídeos usados
//   relacao   elemento do qual depende (informativo)
//
// Referências de escala usadas nas estimativas: portas (2,10 m), bombas
// (≈2,3 m), pessoas (≈1,75 m), carros (Ford Ranger ≈ 5,37 m), cones (0,75 m),
// motos, peças cerâmicas (30×60 e 60×60), caixas de extintor.
// =============================================================================

// ------------------------------------------------------------ CONSTANTES ----
export const SITE = {
  pisoEdificio: 0.15,         // degrau entre pátio e edificação (estimado)
  peDireito: 2.9,             // altura interna até o forro (estimado)
  alturaFachada: 4.4,         // topo da platibanda (estimado)
  // Ala A (fachada voltada para o pátio/sul): Loja · Sanitários · Troca de Óleo · Caixa
  alaA: { x0: -16, x1: 8, zFachada: -12, zFundo: -18 },
  // Ala B (fachada voltada para oeste): Escritório · Administração
  alaB: { x0: 8, x1: 15, z0: -18, z1: -3 },
  cobertura: { x0: -18, x1: 7.6, z0: -9.6, z1: 9.0, alturaLivre: 5.2, testeira: 1.1, curvaSul: 1.2, raioSO: 6.0, raioSE: 6.0 }, // raios estimados (foto rua02); SE sem foto
  // Ilhas: posições marcadas pelo proprietário sobre a planta (bombas 1/2 e 3/4 nas duas
  // marcações vermelhas, alinhadas com a 5/6 na faixa indicada; 1/2 do lado da loja, 5/6
  // do lado do escritório), GIRADAS na vertical — eixo longo norte–sul, perpendicular à
  // avenida da frente. Centro da ilha = bomba + 0,5 m (a bomba fica no ponto marcado). Em cada ilha, de norte para sul: calibrador cinza/banco/lixeira,
  // bomba e coluna; bicos voltados para leste e oeste. Distâncias estimadas.
  ilhas: { pontos: [[-13.3, 1.0], [-5.8, 1.0], [4.0, 1.0]], rot: -90, comprimento: 5.0, largura: 1.25, altura: 0.2 },
  // Limites do terreno e ruas (ruas = criação autorizada)
  lote: { x0: -18.5, x1: 17, z0: -18, z1: 4.5 },   // calçada da avenida ≈ 1 m após o fim das ilhas (proprietário)
  avenida: { calcada: [4.5, 7], pista1: [7, 14.5], canteiro: [14.5, 19], pista2: [19, 26.5], calcada2: [26.5, 29] },
  // Rua leste (atrás da fileira de ilhas — fotos 02/05/06): pista, canteiro de grama com
  // árvores, segunda pista; do outro lado, muro de gabião e casas baixas. Larguras estimadas.
  ruaLeste: { calcada: [17, 19.5], pista: [19.5, 26.5], canteiro: [26.5, 30.5], pista2: [30.5, 37.5], calcada2: [37.5, 40] },
  // Rua oeste (fotos rua01–03): pista junto ao lote + canteiro de grama com terra vermelha
  // + segunda pista. Larguras estimadas (não medidas).
  ruaOeste: { calcada: [-18.5, -21], pista: [-21, -28], canteiro: [-28, -32], pista2: [-32, -39], calcada2: [-39, -41.5] },
};

const E = [];
const add = (o) => { E.push({ rot: [0, 0, 0], escala: [1, 1, 1], medida: 'estimada', status: 'fiel', fonte: [], ...o }); return o; };

// Parede reta entre dois pontos (planta). Aberturas: {em (m a partir do início), larg, y0, y1, ref}
function parede(id, nome, ambiente, [x0, z0], [x1, z1], { h = SITE.peDireito, t = 0.15, ext = 'pintura_branca', int = 'pintura_branca', aberturas = [], y = SITE.pisoEdificio, status = 'parcial', fonte = [] } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ang = Math.atan2(-(z1 - z0), x1 - x0) * 180 / Math.PI;
  return add({ id, nome, tipo: 'parede', ambiente, pos: [x0, y, z0], rot: [0, ang, 0], dims: { w: len, h, d: t }, material: ext, materialInterno: int, aberturas, status, fonte });
}

const A = SITE.alaA, B = SITE.alaB, P = SITE.pisoEdificio, H = SITE.peDireito;

// =============================================================== TERRENO ====
add({ id: 'TERRENO_001', nome: 'Piso do pátio (concreto)', tipo: 'piso_patio', ambiente: 'Pátio', pos: [0, 0, 0], dims: { x0: SITE.lote.x0, x1: SITE.lote.x1, z0: -10.6, z1: SITE.lote.z1 }, material: 'concreto_patio', status: 'parcial', fonte: ['foto02', 'foto06', 'foto09'] });
add({ id: 'PISO_DETALHES_001', nome: 'Manchas de óleo, marcas de pneu e poças da lavagem (pátio)', tipo: 'piso_detalhes', ambiente: 'Pátio', pos: [0, 0, 0], dims: { x0: SITE.lote.x0, x1: SITE.lote.x1, z0: -10.6, z1: SITE.lote.z1 }, material: 'concreto_patio', status: 'estimado', fonte: ['foto02', 'foto03', 'foto05'] });
add({ id: 'CALCADA_FACHADA_001', nome: 'Passeio elevado em frente à Ala A', tipo: 'passeio', ambiente: 'Pátio', pos: [0, 0, 0], dims: { x0: A.x0, x1: A.x1, z0: A.zFachada, z1: -10.6, h: P }, material: 'concreto_patio', status: 'parcial', fonte: ['foto04', 'foto07'] });
add({ id: 'CANALETA_001', nome: 'Canaleta de drenagem com grelha', tipo: 'canaleta', ambiente: 'Pátio', pos: [9.2, 0, 0.15], dims: { w: 0.25, d: 8.3 }, material: 'metal_cinza', status: 'parcial', fonte: ['foto02', 'foto09'] });
add({ id: 'CANALETA_002', nome: 'Canaleta de drenagem frontal', tipo: 'canaleta', ambiente: 'Pátio', pos: [-4, 0, -9.9], rot: [0, 90, 0], dims: { w: 0.25, d: 26 }, material: 'metal_cinza', status: 'estimado', fonte: ['foto07'] });
add({ id: 'FOSSO_001', nome: 'Tampa metálica de caixa/fosso (frente da Troca de Óleo)', tipo: 'tampa_piso', ambiente: 'Pátio', pos: [3.6, 0, -8.6], dims: { w: 1.4, d: 3.2 }, material: 'metal_cinza', status: 'parcial', fonte: ['foto07'] });
add({ id: 'TAMPAS_TANQUE_001', nome: 'Tampas das câmaras de descarga dos tanques (fileira junto ao totem)', tipo: 'tampas_tanque', ambiente: 'Pátio', pos: [-17.6, 0, 1.9], rot: [0, 90, 0], dims: { n: 4, passo: 1.25, r: 0.34 }, material: 'metal_preto', status: 'parcial', fonte: ['foto06', 'foto09'], obs: 'Quantidade e espaçamento lidos nas fotos (aprox.); diâmetro estimado.' });
add({ id: 'RUAS_001', nome: 'Avenida, ruas laterais, calçadas e canteiro (fictício)', tipo: 'ruas', ambiente: 'Externo', pos: [0, 0, 0], dims: {}, material: 'asfalto', status: 'criado', fonte: [] });
add({ id: 'ENTORNO_001', nome: 'Edificações e vegetação do entorno (complemento)', tipo: 'entorno', ambiente: 'Externo', pos: [0, 0, 0], dims: {}, material: 'pintura_branca', status: 'criado', fonte: ['foto02', 'foto05', 'foto06'], obs: 'Volumes genéricos inspirados no entorno visível; sem marcas de terceiros.' });

// ============================================================= COBERTURA ====
add({ id: 'COBERTURA_001', nome: 'Cobertura principal (forro de lâminas brancas)', tipo: 'cobertura', ambiente: 'Pátio', pos: [0, 0, 0], dims: { ...SITE.cobertura }, material: 'acm_branco', status: 'parcial', fonte: ['foto02', 'foto05', 'foto06', 'foto09'], obs: 'Borda sul levemente curva conforme fotos 02/06. Planta exata estimada.' });
add({ id: 'TESTEIRA_001', nome: 'Testeira Shell (faixas branco/amarelo/vermelho/branco + caixote do Pecten na quina NO)', tipo: 'testeira', ambiente: 'Pátio', pos: [0, 0, 0], dims: { ...SITE.cobertura }, material: 'acm_amarelo', status: 'parcial', fonte: ['rua01', 'rua02', 'rua03'], relacao: 'COBERTURA_001', obs: 'Refeita pelas fotos da rua enviadas pelo cliente: proporções das faixas medidas na foto rua02; caixote do Pecten sobre a faixa na quina NO; quina SO arredondada. Raios das quinas estimados; quina SE sem foto.' });
add({ id: 'CLARABOIA_001', nome: 'Claraboia em arcos de policarbonato', tipo: 'claraboia', ambiente: 'Pátio', pos: [0, 0, 0], dims: { x0: A.x0, x1: SITE.cobertura.x1, z0: A.zFachada, z1: SITE.cobertura.z0, yBase: SITE.alturaFachada, yTopo: 5.9, vaos: 1.6 }, material: 'policarbonato', status: 'parcial', fonte: ['foto01', 'foto04', 'foto07'] });

// ===================================================== ILHAS / BOMBAS =======
// local da ilha → mundo: eixo longo local +x aponta para o sul (rot −90°)
const IL = SITE.ilhas;
export const ilhaPonto = (i, lx, lz) => [IL.pontos[i][0] - lz, IL.pontos[i][1] + lx];
IL.pontos.forEach((_, i) => {
  const n = i + 1, id3 = String(n).padStart(3, '0');
  const posNorte = i * 2 + 1, posSul = i * 2 + 2;   // ímpar = lado leste, par = lado oeste
  const at = (lx, y = 0) => { const [x, z] = ilhaPonto(i, lx, 0); return [x, y, z]; };
  add({ id: `ILHA_${id3}`, nome: `Ilha de abastecimento ${n} (posições ${posNorte}/${posSul})`, tipo: 'ilha', ambiente: 'Pátio', pos: at(0), rot: [0, IL.rot, 0], dims: { w: IL.comprimento, h: IL.altura, d: IL.largura }, material: 'concreto_patio', status: 'parcial', fonte: ['foto02', 'foto05', 'foto06', 'proprietário'] });
  add({ id: `COLUNA_${id3}`, nome: `Coluna da cobertura ${n} (placas ${posNorte}|${posSul})`, tipo: 'coluna', ambiente: 'Pátio', pos: at(1.45, IL.altura), dims: { w: 0.5, h: SITE.cobertura.alturaLivre - IL.altura, d: 0.5 }, material: 'metal_branco', numeros: [posNorte, posSul], status: 'fiel', relacao: `ILHA_${id3}`, fonte: ['foto05'] });
  add({ id: `BOMBA_${id3}`, nome: `Bomba (dispenser) ${n} — atende posições ${posNorte} e ${posSul}`, tipo: 'bomba', ambiente: 'Pátio', pos: at(-0.5, IL.altura), rot: [0, IL.rot, 0], dims: { w: 1.3, h: 2.35, d: 0.62 }, material: 'metal_branco', posicoes: [posNorte, posSul], codigoBox: ['833 603', '833 601', '833 605'][i], topo: i === 1, status: 'parcial', relacao: `ILHA_${id3}`, fonte: ['foto02', 'foto03', 'foto05', 'foto06'], obs: 'Pórtico com colunas de chapa perfurada, travessa com saídas giratórias, cabeça eletrônica (display, teclado, leitor), gabinete hidráulico com portas; bicos detalhados; topper rosa V-Power na bomba da ilha 3/4 (foto 03, BOX 833 601 — único código legível; os outros dois são marcadores). Faces com bicos voltadas para leste e oeste. Medidas estimadas.' });
  add({ id: `PLACA_VP_${id3}`, nome: n === 3 ? 'Placa suspensa Shell V-Power Diesel (azul) — ilha 5/6' : `Placa suspensa Shell V-Power ${n}`, tipo: 'placa_vpower', ambiente: 'Pátio', pos: at(0.3, SITE.cobertura.alturaLivre), rot: [0, -20, 0], dims: { w: 1.8, h: 1.05, d: 0.12, variante: n === 3 ? 'diesel' : 'vpower' }, material: 'acm_vermelho', status: n === 3 ? 'parcial' : 'fiel', fonte: n === 3 ? ['rua01', 'rua02'] : ['foto02', 'foto03', 'foto05'] });
  add({ id: `ACESS_ILHA_${id3}`, nome: `Acessórios da ilha ${n} (extintor, sinalização, BOX, mangueira, lixeira, calibrador, banco)`, tipo: 'acessorios_ilha', ambiente: 'Pátio', pos: at(0, IL.altura), rot: [0, IL.rot, 0], dims: {}, material: 'metal_branco', codigoBox: ['833 603', '833 601', '833 605'][i], status: 'parcial', relacao: `ILHA_${id3}`, fonte: ['foto02', 'foto03', 'foto05', 'foto06'] });
});
add({ id: 'PLACA_PROD_001', nome: 'Placa de produtos (V-Power · Gasolina Comum · Evolux Diesel S-10)', tipo: 'placa_produtos', ambiente: 'Pátio', pos: [-7.1, 0, 3.6], rot: [0, -75, 0], dims: { w: 0.85, h: 1.55, d: 0.05 }, material: 'acm_amarelo', status: 'fiel', fonte: ['foto05'] });

// ============================================================ TOTEM ==========
add({ id: 'TOTEM_001', nome: 'Totem Shell (lado oeste, junto à rua — posição marcada pelo proprietário)', tipo: 'totem', ambiente: 'Pátio', pos: [-19.4, 0, 3.2], rot: [0, 90, 0], dims: { w: 1.9, h: 5.0, d: 0.6 }, material: 'acm_branco', status: 'parcial', fonte: ['foto02', 'foto06', 'foto09'], obs: 'Layout pelas fotos 06/09 e pela foto do proprietário (19/12): caixa da concha no alto; Gasolina Comum 6,39 em cima, Diesel S-10 6,68 embaixo (ordem e preços informados pelo proprietário), faixa Shell V-Power e painel Shell Box. Altura 5,0 m (antes 7,2): nas fotos 06/09 o corpo mede ≈ 2,4 × a largura.' });
add({ id: 'CALIBRADOR_TOTEM_001', nome: 'Calibrador de pneus de coluna colado ao totem', tipo: 'calibrador_coluna', ambiente: 'Pátio', pos: [-19.8, 0.45, 4.43], rot: [0, 90, 0], dims: { w: 0.46, h: 1.98, d: 0.32 }, material: 'metal_branco', status: 'estimado', fonte: ['foto_totem2', 'foto06', 'foto09'], obs: 'Posição informada pelo proprietário (bem ao lado do totem, praticamente colado: 3 cm de folga). Forma e medidas estimadas pela foto; recuado 0,4 m para trás da placa de saída já aprovada.' });
add({ id: 'PAINEL_PRECOS_001', nome: 'Painel de preços (Gasolina Comum, Aditivada, Diesel)', tipo: 'painel_precos', ambiente: 'Pátio', pos: [-19.4, 0, 0.7], rot: [0, 90, 0], dims: { w: 1.45, h: 2.4, d: 0.4 }, material: 'acm_branco', status: 'fiel', fonte: ['foto06', 'foto09'] });
add({ id: 'BASE_TOTEM_001', nome: 'Base zebrada (amarelo/preto) do totem', tipo: 'base_zebrada', ambiente: 'Pátio', pos: [-19.4, 0, 2.3], rot: [0, 90, 0], dims: { w: 5.2, h: 0.45, d: 1.3 }, material: 'pintura_amarela', status: 'fiel', fonte: ['foto06', 'foto09'] });
add({ id: 'PLACA_SAIDA_001', nome: 'Placa “Proibido estacionar — área saída de veículos”', tipo: 'placa_pedestal', ambiente: 'Pátio', pos: [-19.4, 0.45, 4.5], rot: [0, 90, 0], dims: { w: 0.55, h: 0.8 }, texto: 'saida', status: 'fiel', fonte: ['foto06', 'foto09'] });

// ============================================== EDIFICAÇÃO — ALA A ==========
// Fachada da Ala A dividida em módulos: Loja | Sanitários | Troca de Óleo | Caixa
add({ id: 'PISO_INTERNO_001', nome: 'Pisos internos (porcelanato)', tipo: 'pisos_internos', ambiente: 'Edificação', pos: [0, 0, 0], dims: {}, material: 'porcelanato_bege', status: 'parcial', fonte: ['foto13', 'video01'] });
add({ id: 'FORROS_001', nome: 'Forros e lajes de cobertura da edificação', tipo: 'forros', ambiente: 'Edificação', pos: [0, 0, 0], dims: {}, material: 'gesso_forro', status: 'estimado' });
add({ id: 'FACHADA_A_001', nome: 'Fachada Ala A — testeiras amarelo/vermelho, pilastras e platibanda', tipo: 'fachada_a', ambiente: 'Fachada', pos: [0, 0, 0], dims: {}, material: 'ceramica_branca', status: 'parcial', fonte: ['foto01', 'foto04', 'foto07', 'foto10'] });
add({ id: 'FACHADA_OESTE_LOJA_001', nome: 'Lateral oeste da loja (letreiro Posto Premium, faixa, vitrine adesivada, pilar em pastilha)', tipo: 'fachada_lateral_loja', ambiente: 'Fachada', pos: [0, 0, 0], dims: {}, material: 'acm_branco', status: 'parcial', fonte: ['rua01', 'rua03'], obs: 'Composição lida nas fotos da rua; alturas e larguras estimadas. Adesivos com textos genéricos (sem pessoas reais).' });
add({ id: 'FACHADA_B_001', nome: 'Fachada Ala B — Escritório e Administração', tipo: 'fachada_b', ambiente: 'Fachada', pos: [0, 0, 0], dims: {}, material: 'ceramica_branca', status: 'parcial', fonte: ['foto07'] });

// Paredes externas
parede('PAREDE_001', 'Fachada Loja (vitrine — estrutura)', 'Shell Select', [A.x0, A.zFachada], [-7.5, A.zFachada], { h: SITE.alturaFachada - P, ext: 'ceramica_branca', aberturas: [{ em: 0.35, larg: 8.0, y0: 0.0, y1: 2.95, ref: 'VITRINE_LOJA_001' }], fonte: ['foto10'] });
parede('PAREDE_002', 'Fachada Sanitários', 'Sanitários', [-7.5, A.zFachada], [-1.5, A.zFachada], { h: SITE.alturaFachada - P, ext: 'ceramica_branca', aberturas: [{ em: 1.55, larg: 0.9, y0: 0, y1: 2.1, ref: 'PORTA_WCM_001' }, { em: 1.55, larg: 0.9, y0: 2.2, y1: 2.75, ref: 'BANDEIRA_WCM' }, { em: 3.55, larg: 0.9, y0: 0, y1: 2.1, ref: 'PORTA_WCF_001' }, { em: 3.55, larg: 0.9, y0: 2.2, y1: 2.75, ref: 'BANDEIRA_WCF' }], fonte: ['foto04', 'foto12'] });
parede('PAREDE_003', 'Fachada Troca de Óleo', 'Troca de Óleo', [-1.5, A.zFachada], [4.5, A.zFachada], { h: SITE.alturaFachada - P, ext: 'ceramica_branca', int: 'ceramica_branca', aberturas: [{ em: 0.6, larg: 4.8, y0: 0, y1: 2.85, ref: 'PORTA_ENROLAR_001' }], fonte: ['foto01', 'foto04'] });
parede('PAREDE_004', 'Fachada Caixa (dois guichês)', 'Caixa', [4.5, A.zFachada], [B.x0, A.zFachada], { h: SITE.alturaFachada - P, ext: 'ceramica_branca', aberturas: [{ em: 0.25, larg: 1.45, y0: 0.95, y1: 2.55, ref: 'GUICHE_001' }, { em: 1.85, larg: 1.45, y0: 0.95, y1: 2.55, ref: 'GUICHE_002' }], fonte: ['foto01', 'foto07', 'foto08'] });
parede('PAREDE_005', 'Parede lateral oeste (Loja)', 'Shell Select', [A.x0, A.zFundo], [A.x0, A.zFachada], { h: SITE.alturaFachada - P, ext: 'ceramica_branca', status: 'estimado' });
parede('PAREDE_006', 'Parede de fundos Ala A', 'Edificação', [B.x0, A.zFundo], [A.x0, A.zFundo], { h: SITE.alturaFachada - P, ext: 'pintura_branca', status: 'estimado' });
// Paredes internas Ala A
parede('PAREDE_007', 'Divisa Loja | Sanitário masculino', 'Sanitários', [-7.5, A.zFachada], [-7.5, A.zFundo], { int: 'ceramica_branca', ext: 'pintura_branca', status: 'estimado' });
parede('PAREDE_008', 'Divisa Sanitário masc. | fem.', 'Sanitários', [-4.5, A.zFachada], [-4.5, A.zFundo], { ext: 'ceramica_branca', int: 'ceramica_branca', status: 'estimado' });
parede('PAREDE_009', 'Divisa Sanitário fem. | Troca de Óleo', 'Troca de Óleo', [-1.5, A.zFundo], [-1.5, A.zFachada], { ext: 'ceramica_branca', int: 'ceramica_branca', status: 'estimado' });
parede('PAREDE_010', 'Divisa Troca de Óleo | Caixa (acesso ao caixa pela troca de óleo)', 'Caixa', [4.5, A.zFundo], [4.5, A.zFachada], { ext: 'ceramica_branca', int: 'pintura_bege', status: 'parcial', aberturas: [{ em: 2.05, larg: 0.8, y0: 0, y1: 2.1, ref: 'PORTA_OLEO_CX' }], fonte: ['informação do proprietário'] });
parede('PAREDE_024', 'Divisa Depósito do Caixa | Banheiro do escritório (faltava: o banheiro dava no caixa)', 'Caixa', [B.x0, A.zFundo], [B.x0, -15.2], { ext: 'pintura_branca', int: 'pintura_branca', status: 'estimado', fonte: ['informação do proprietário'] });
parede('PAREDE_011', 'Fundo do Caixa', 'Caixa', [4.5, -15], [B.x0, -15], { ext: 'pintura_bege', int: 'pintura_branca', status: 'estimado', aberturas: [{ em: 2.3, larg: 0.8, y0: 0, y1: 2.1, ref: 'PORTA_CX_DEP' }] });

// ============================================== EDIFICAÇÃO — ALA B ==========
parede('PAREDE_012', 'Fachada Escritório (porta de vidro)', 'Escritório', [B.x0, -12], [B.x0, -9.8], { h: SITE.alturaFachada - P, ext: 'ceramica_branca', aberturas: [{ em: 0.7, larg: 0.95, y0: 0, y1: 2.2, ref: 'PORTA_ESC_001' }], fonte: ['foto07', 'video01'] });
parede('PAREDE_013', 'Fachada Administração (vidro fumê)', 'Administração', [B.x0, -9.8], [B.x0, B.z1], { h: SITE.alturaFachada - P, ext: 'ceramica_branca', int: 'pintura_bege', aberturas: [{ em: 0.4, larg: 5.6, y0: 0.35, y1: 2.65, ref: 'VIDRO_ADM_001' }], fonte: ['foto07', 'foto15'] });
parede('PAREDE_014', 'Parede sul Ala B', 'Administração', [B.x0, B.z1], [B.x1, B.z1], { h: SITE.alturaFachada - P, ext: 'ceramica_branca', int: 'pintura_bege', status: 'estimado' });
parede('PAREDE_015', 'Parede leste Ala B — Diretoria (janela alta)', 'Administração', [B.x1, B.z1], [B.x1, -9.8], { h: SITE.alturaFachada - P, ext: 'pintura_branca', int: 'pintura_bege', status: 'estimado', aberturas: [{ em: 1.7, larg: 1.0, y0: 1.45, y1: 2.35, ref: 'JANELA_DIR_001' }], fonte: ['video07'] });
parede('PAREDE_015B', 'Parede leste Ala B — Sala de apoio e Arquivo (pintura branca, vídeo …1165 t = 10–14 s)', 'Escritório', [B.x1, -9.8], [B.x1, B.z0], { h: SITE.alturaFachada - P, ext: 'pintura_branca', int: 'pintura_branca', status: 'parcial', fonte: ['video06'] });
parede('PAREDE_016', 'Divisa Caixa | Escritório (sem porta: aparador e mesa encostados — vídeo …1165)', 'Escritório', [B.x0, -15.2], [B.x0, -12], { ext: 'pintura_branca', int: 'pintura_branca', status: 'parcial', fonte: ['video01'] });
parede('PAREDE_017', 'Divisa Escritório/Sala de apoio | Diretoria', 'Administração', [B.x0, -9.8], [B.x1, -9.8], { ext: 'pintura_bege', int: 'pintura_branca', aberturas: [{ em: 1.75, larg: 0.85, y0: 0, y1: 2.1, ref: 'PORTA_ADM_001' }], fonte: ['video01', 'video07', 'foto16'] });
parede('PAREDE_018', 'Divisa Escritório | Sala de apoio (porta de vidro fumê com quadros acima)', 'Escritório', [11.8, -9.8], [11.8, -15.2], { aberturas: [{ em: 0.45, larg: 0.9, y0: 0, y1: 2.1, ref: 'PORTA_ESC_002' }], fonte: ['video01', 'video06'] });
parede('PAREDE_019', 'Corredor de fundos — Escritório | WC / Rack', 'Escritório', [B.x1, -15.2], [B.x0, -15.2], { aberturas: [{ em: 3.6, larg: 0.8, y0: 0, y1: 2.1, ref: 'PORTA_WCESC_001' }, { em: 1.2, larg: 0.8, y0: 0, y1: 2.1, ref: 'PORTA_RACK_001' }], fonte: ['video01', 'video06'] });
parede('PAREDE_020', 'Divisa WC funcionários | Arquivo', 'Escritório', [11.8, -15.2], [11.8, A.zFundo], { status: 'estimado' });
parede('PAREDE_023', 'Parede de fundos Ala B — WC funcionários e Arquivo (faltava: via-se o muro e a grama por baixo)', 'Escritório', [B.x1, B.z0], [B.x0, B.z0], { h: SITE.alturaFachada - P, ext: 'pintura_branca', int: 'pintura_branca', status: 'estimado' });
parede('PAREDE_021', 'WC da Diretoria (parede oeste — armário, frigobar e planta encostados)', 'Administração', [12.9, -9.8], [12.9, -7.4], { int: 'pintura_bege', ext: 'pintura_bege', status: 'parcial', fonte: ['video07'] });
parede('PAREDE_022', 'WC da Diretoria (frente, porta marrom ao lado do sofá)', 'Administração', [12.9, -7.4], [B.x1, -7.4], { int: 'pintura_bege', ext: 'pintura_bege', status: 'parcial', aberturas: [{ em: 0.5, larg: 0.8, y0: 0, y1: 2.1, ref: 'PORTA_WCDIR_001' }], fonte: ['video07'] });

// ================================================================ PORTAS ====
// pos = dobradiça; rot[1] = direção da folha fechada; abre = ângulo de abertura
const porta = (id, nome, ambiente, pos, rotY, { w = 0.8, h = 2.1, estilo = 'mel', abre = 95, fonte = [], status = 'parcial' } = {}) =>
  add({ id, nome, tipo: 'porta', ambiente, pos, rot: [0, rotY, 0], dims: { w, h, d: 0.04 }, estilo, abre, material: estilo === 'mel' ? 'madeira_mel' : estilo === 'texturizada' ? 'porcelanato_textura' : 'vidro_fume', fonte, status });

porta('PORTA_LOJA_001', 'Porta de vidro da loja (folha esquerda)', 'Shell Select', [-12.1, P, A.zFachada], 0, { w: 0.95, h: 2.25, estilo: 'vidro_loja', abre: -90, fonte: ['foto10'] });
porta('PORTA_LOJA_002', 'Porta de vidro da loja (folha direita)', 'Shell Select', [-10.2, P, A.zFachada], 180, { w: 0.95, h: 2.25, estilo: 'vidro_loja', abre: 90, fonte: ['foto10'] });
porta('PORTA_WCM_001', 'Porta Sanitário Masculino', 'Sanitários', [-5.95, P, A.zFachada], 0, { w: 0.9, estilo: 'texturizada', abre: 100, fonte: ['foto04', 'foto12'], status: 'fiel' });
porta('PORTA_WCF_001', 'Porta Sanitário Feminino', 'Sanitários', [-3.95, P, A.zFachada], 0, { w: 0.9, estilo: 'texturizada', abre: 100, fonte: ['foto04'] });
porta('PORTA_ESC_001', 'Porta de vidro com grade “ESCRITÓRIO”', 'Escritório', [B.x0, P, -11.3], -90, { w: 0.95, h: 2.2, estilo: 'vidro_grade', abre: 95, fonte: ['foto07', 'video05'], status: 'fiel' });
porta('PORTA_ESC_002', 'Porta preta (vidro fumê) dos funcionários — atrás da mesa, um pouco à direita', 'Escritório', [11.8, P, -10.25], 90, { w: 0.9, estilo: 'vidro_preto', abre: -95, fonte: ['video01', 'video06'], status: 'fiel' });
porta('PORTA_ADM_001', 'Porta de vidro fumê — Escritório/Diretoria (ao lado do painel do CFTV)', 'Administração', [9.75, P, -9.8], 0, { w: 0.85, estilo: 'vidro_preto', abre: 95, fonte: ['video01', 'video07'], status: 'fiel' });
porta('PORTA_WCESC_001', 'Porta marrom (madeira envernizada) — banheiro, ao lado do armário preto', 'Escritório', [11.4, P, -15.2], 180, { w: 0.8, estilo: 'mel', abre: -95, fonte: ['video01', 'informação do proprietário'], status: 'fiel' });
porta('PORTA_RACK_001', 'Porta marrom (madeira envernizada) — Arquivo, fundo da Sala de apoio', 'Escritório', [13.8, P, -15.2], 180, { w: 0.8, estilo: 'mel', abre: -95, fonte: ['video01', 'video06'], status: 'fiel' });
porta('PORTA_WCDIR_001', 'Porta marrom (madeira envernizada) — banheiro da Diretoria', 'Administração', [13.4, P, -7.4], 0, { w: 0.8, estilo: 'mel', abre: -95, fonte: ['video07'], status: 'fiel' });
porta('PORTA_OLEO_CX', 'Porta Troca de Óleo/Caixa (pelo depósito)', 'Troca de Óleo', [4.5, P, -15.95], -90, { w: 0.8, estilo: 'mel', abre: 95, fonte: ['informação do proprietário'], status: 'parcial' });
porta('PORTA_CX_DEP', 'Porta Caixa/Depósito', 'Caixa', [6.8, P, -15], 0, { w: 0.8, estilo: 'mel', abre: -95, status: 'estimado' });
add({ id: 'PORTA_ENROLAR_001', nome: 'Porta de aço de enrolar — Troca de Óleo', tipo: 'porta_enrolar', ambiente: 'Troca de Óleo', pos: [1.5, P, A.zFachada], dims: { w: 4.8, h: 2.85 }, material: 'metal_cinza', aberta: true, status: 'fiel', fonte: ['foto01'] });

// ============================================== VIDROS / CAIXILHOS ==========
add({ id: 'VITRINE_LOJA_001', nome: 'Vitrine de vidro da loja (caixilhos de alumínio)', tipo: 'vitrine', ambiente: 'Shell Select', pos: [A.x0 + 0.35, P, A.zFachada], dims: { w: 8.0, h: 2.95, montantes: [0, 1.9, 3.55, 5.45, 6.6, 8.0], porta: [3.55, 5.45] }, material: 'vidro', status: 'fiel', fonte: ['foto10'] });
add({ id: 'GUICHE_001', nome: 'Guichê do caixa 1 (vidro fumê, grade, letreiro CAIXA)', tipo: 'guiche', ambiente: 'Caixa', pos: [5.475, P, A.zFachada], dims: { w: 1.45, h: 1.6, y0: 0.95 }, material: 'vidro_fume', status: 'fiel', fonte: ['foto01', 'foto07', 'foto08'] });
add({ id: 'GUICHE_002', nome: 'Guichê do caixa 2', tipo: 'guiche', ambiente: 'Caixa', pos: [7.075, P, A.zFachada], dims: { w: 1.45, h: 1.6, y0: 0.95 }, material: 'vidro_fume', status: 'fiel', fonte: ['foto07'] });
add({ id: 'VIDRO_ADM_001', nome: 'Vidro fumê da Administração com grade interna', tipo: 'vidro_adm', ambiente: 'Administração', pos: [B.x0, P, -9.4], rot: [0, -90, 0], dims: { w: 5.6, h: 2.3, y0: 0.35 }, material: 'vidro_fume', status: 'fiel', fonte: ['foto07', 'foto15'] });

// ======================================================== COMUNICAÇÃO ====
add({ id: 'PLACAS_FACHADA_001', nome: 'Placas de informação da fachada (ANP, CDC, avisos)', tipo: 'placas_fachada', ambiente: 'Fachada', pos: [0, 0, 0], dims: {}, material: 'acm_branco', status: 'parcial', fonte: ['foto01', 'foto04', 'foto07'] });
add({ id: 'EXPOSITOR_HELIX_001', nome: 'Expositor refrigerado Shell Helix (“Já checou o óleo?”)', tipo: 'expositor_helix', ambiente: 'Fachada', pos: [-1.05, P, -11.0], rot: [0, 0, 0], dims: { w: 0.7, h: 1.75, d: 0.6 }, material: 'plastico_branco', status: 'fiel', fonte: ['foto04', 'foto07'] });
add({ id: 'VASOS_ADM_001', nome: 'Vasos vermelhos com dracenas (Administração)', tipo: 'vaso_planta', ambiente: 'Fachada', pos: [7.35, P, -8.9], dims: { h: 0.95 }, material: 'vaso_vermelho', status: 'fiel', fonte: ['foto07'] });
add({ id: 'VASOS_ADM_002', nome: 'Vaso vermelho com dracena 2', tipo: 'vaso_planta', ambiente: 'Fachada', pos: [7.35, P, -4.6], dims: { h: 1.15 }, material: 'vaso_vermelho', status: 'fiel', fonte: ['foto07'] });
add({ id: 'EXTINTOR_CARRETA_001', nome: 'Extintor sobre carreta', tipo: 'extintor_carreta', ambiente: 'Pátio', pos: [7.3, 0, -3.6], rot: [0, -90, 0], dims: {}, material: 'pintura_vermelha', status: 'fiel', fonte: ['foto07'] });
add({ id: 'CONES_001', nome: 'Cones e corrente (frente da Troca de Óleo)', tipo: 'cones', ambiente: 'Pátio', pos: [-0.6, 0, -9.4], dims: {}, material: 'cone_laranja', status: 'fiel', fonte: ['foto07'] });
add({ id: 'PLANTA_FACHADA_001', nome: 'Palmeira ráfia em vaso (junto ao Caixa)', tipo: 'vaso_planta', ambiente: 'Fachada', pos: [7.6, 0, -11.62], dims: { h: 1.0, grande: true }, material: 'ceramica_vaso', status: 'parcial', fonte: ['foto01'] });

// =========================================================== SANITÁRIOS ====
add({ id: 'WC_MASC_001', nome: 'Sanitário Masculino (bancada lateral, mictórios à frente, 3 cabines na lateral)', tipo: 'sanitario', ambiente: 'Sanitários', pos: [-6.0, P, -15], dims: { x0: -7.5, x1: -4.5, z0: A.zFundo, z1: A.zFachada, mictorios: 3, cabines: 3, lado: 'masc' }, material: 'porcelanato_textura', status: 'parcial', fonte: ['foto12', 'foto13', 'foto14'], obs: 'Bancada/pia e divisórias conforme fotos. Mictórios e cabines conforme descrição do proprietário.' });
add({ id: 'WC_FEM_001', nome: 'Sanitário Feminino (bancada lateral, 3 cabines, sem mictórios)', tipo: 'sanitario', ambiente: 'Sanitários', pos: [-3.0, P, -15], dims: { x0: -4.5, x1: -1.5, z0: A.zFundo, z1: A.zFachada, mictorios: 0, cabines: 3, lado: 'fem' }, material: 'porcelanato_textura', status: 'estimado', obs: 'Conforme descrição do proprietário (sem fotos internas).' });

// ========================================================= TROCA DE ÓLEO ====
add({ id: 'TROCA_OLEO_001', nome: 'Box da Troca de Óleo (armários, quadros, inversores, tambores)', tipo: 'troca_oleo', ambiente: 'Troca de Óleo', pos: [1.5, P, -15], dims: { x0: -1.5, x1: 4.5, z0: A.zFundo, z1: A.zFachada }, material: 'ceramica_branca', status: 'parcial', fonte: ['foto01'] });

// ================================================================ CAIXA ====
add({ id: 'CAIXA_001', nome: 'Caixa — bancada em L de granito, armários com vidro, PDV', tipo: 'caixa', ambiente: 'Caixa', pos: [6.25, P, -13.5], dims: { x0: 4.5, x1: B.x0, z0: -15, z1: A.zFachada }, material: 'granito_preto', status: 'fiel', fonte: ['foto08', 'foto11'] });
add({ id: 'DEPOSITO_001', nome: 'Depósito atrás do Caixa', tipo: 'deposito', ambiente: 'Caixa', pos: [6.25, P, -16.5], dims: { x0: 4.5, x1: B.x0, z0: A.zFundo, z1: -15 }, material: 'pintura_branca', status: 'estimado' });

// ============================================================ ESCRITÓRIO ====
// Planta refeita pelos 3 vídeos do escritório, que formam UM percurso contínuo:
//   …1165: Sala 1 girando no sentido horário (aparador com flores → extintor →
//          armário preto → porta marrom → painel preto + mesa em L → porta de
//          vidro fumê com quadros → avisos → porta da Diretoria → porta de vidro
//          com grade “ESCRITÓRIO”) e entrada na Sala de apoio;
//   …1166: Sala de apoio até a porta marrom do fundo (Arquivo, sala escura);
//   …1167: volta pela Sala 1 (mesa com calculadora) → capacho → Diretoria.
// Porta marrom ao lado do armário = banheiro (informado pelo proprietário).
// Descrição do proprietário (confirmada no vídeo …1165, t = 0–7 s): quem entra
// pela porta preta ESCRITÓRIO dá de frente com a mesa do computador; logo atrás
// da mesa, um pouco à direita, a porta preta dos funcionários (Sala de apoio,
// com várias cadeiras e PCs) e, dentro dela, a porta da salinha reservada
// (Arquivo); à esquerda da mesa, a porta marrom do banheiro; à direita, a porta
// preta do escritório principal (Diretoria, com o sofá).
// Medidas: estimadas por escala (portas 2,10 m, pé-direito, piso 60×60).
const esc = (o) => add({ ambiente: 'Escritório', status: 'fiel', fonte: ['video01'], ...o });
// --- Sala 1 (Escritório): x 8–11,8 · z −15,2…−9,8
esc({ id: 'APARADOR_ESC_001', nome: 'Aparador escuro com rosas vermelhas e vaso dourado (canto noroeste)', tipo: 'aparador_flores', pos: [8.3, P, -14.65], rot: [0, 90, 0], dims: { w: 0.9, h: 0.8, d: 0.42 }, material: 'mdf_preto_madeirado' });
esc({ id: 'MESA_ESC_002', nome: 'Mesa preta com gaveteiro, PC, telefone e calculadora de bobina (parede oeste)', tipo: 'mesa_simples', pos: [8.36, P, -13.35], rot: [0, 90, 0], dims: { w: 1.45, h: 0.75, d: 0.65, seed: 31 }, material: 'mdf_preto', fonte: ['video01', 'video07'] });
esc({ id: 'CADEIRA_ESC_003', nome: 'Cadeira giratória (mesa oeste)', tipo: 'cadeira_escritorio', pos: [9.1, P, -13.25], rot: [0, -90, 0], dims: {}, material: 'tecido_preto' });
esc({ id: 'EXTINTOR_ESC_001', nome: 'Extintor (parede norte, entre o aparador e o armário)', tipo: 'extintor', pos: [8.95, P, -15.1], rot: [0, 0, 0], dims: {}, material: 'pintura_vermelha' });
esc({ id: 'ARMARIO_ESC_001', nome: 'Armário alto preto (2 portas + gavetões, puxadores de alumínio) com capacete em cima', tipo: 'armario_alto', pos: [9.95, P, -14.85], rot: [0, 0, 0], dims: { w: 0.9, h: 2.05, d: 0.55 }, material: 'mdf_preto_madeirado' });
esc({ id: 'AC_ESC_001', nome: 'Ar-condicionado split (sobre o armário/porta do banheiro)', tipo: 'ar_condicionado', pos: [10.2, P + 2.45, -15.12], rot: [0, 0, 0], dims: {}, material: 'plastico_branco' });
esc({ id: 'PAINEL_ESC_001', nome: 'Painel preto de parede até o forro (atrás da mesa em L) com avisos amarelos', tipo: 'painel_parede', pos: [11.71, P, -12.2], rot: [0, -90, 0], dims: { w: 2.1, h: 2.7, d: 0.03 }, material: 'mdf_preto' });
esc({ id: 'MESA_ESC_001', nome: 'Mesa em L (tampo preto + retorno nogueira) diante do painel preto — logo em frente à porta de entrada ESCRITÓRIO', tipo: 'mesa_l', pos: [10.95, P, -11.75], rot: [0, 90, 0], dims: { w: 1.8, h: 0.75, d: 0.7, retorno: 0.75, retLado: -1, retFrente: true }, material: 'madeira_carvalho' });
esc({ id: 'PC_ESC_001', nome: 'Computador da mesa em L (monitor, teclado, mouse)', tipo: 'computador', pos: [10.85, P + 0.75, -11.95], rot: [0, 90, 0], dims: {}, material: 'plastico_preto' });
esc({ id: 'CADEIRA_ESC_001', nome: 'Cadeira giratória (mesa em L)', tipo: 'cadeira_escritorio', pos: [11.45, P, -11.85], rot: [0, -90, 0], dims: {}, material: 'tecido_preto' });
esc({ id: 'CADEIRA_ESC_002', nome: 'Cadeira de visitante', tipo: 'cadeira_escritorio', pos: [9.85, P, -11.9], rot: [0, 80, 0], dims: {}, material: 'tecido_preto' });
esc({ id: 'IMPRESSORA_ESC_001', nome: 'Impressora/scanner sobre gaveteiro, à esquerda da mesa em L (junto à porta marrom)', tipo: 'impressora', pos: [11.52, P + 0.62, -13.6], rot: [0, -90, 0], dims: { w: 0.42, h: 0.36, d: 0.4 }, material: 'plastico_preto' });
esc({ id: 'GAVETEIRO_ESC_001', nome: 'Gaveteiro preto (apoio da impressora)', tipo: 'aparador', pos: [11.55, P, -13.6], rot: [0, -90, 0], dims: { w: 0.45, h: 0.62, d: 0.45, simples: true }, material: 'mdf_preto' });
esc({ id: 'QUADROS_ESC_001', nome: 'Quadros de alvarás/certificados acima da porta de vidro fumê', tipo: 'quadros_docs', pos: [11.715, P + 2.55, -10.5], rot: [0, -90, 0], dims: { w: 1.25, linhas: 2, colunas: 4 }, material: 'aluminio' });
esc({ id: 'QUADRO_LUZ_ESC_001', nome: 'Avisos (perigo/quadro de iluminação) entre as portas de vidro', tipo: 'quadro_eletrico', pos: [11.3, P + 1.2, -9.88], rot: [0, 180, 0], dims: {}, material: 'metal_branco' });
esc({ id: 'TAPETE_ESC_001', nome: 'Capacho diante da porta da Diretoria', tipo: 'tapete', pos: [10.18, P, -10.2], dims: { w: 0.85, d: 0.5 }, material: 'tecido_preto', fonte: ['video07'] });
esc({ id: 'DETALHES_ESC_001', nome: 'Detalhes do dia a dia: tomadas 3 pinos, interruptores, grampeador, régua, celular, folhas soltas, caixas-arquivo e porta-retratos', tipo: 'detalhes_escritorio', pos: [0, P, 0], dims: {}, material: 'plastico_branco', status: 'estimado', fonte: ['video01', 'video07', 'video08'], obs: 'Peças novas; posições das tomadas estimadas pelos vídeos' });
// --- Sala de apoio: x 11,8–15 · z −15,2…−9,8
esc({ id: 'MESA_ESC2_001', nome: 'Bancada preta com computadores (parede leste)', tipo: 'bancada_trabalho', pos: [14.57, P, -12.4], rot: [0, -90, 0], dims: { w: 4.0, h: 0.75, d: 0.7, pcs: 3 }, material: 'mdf_preto', fonte: ['video01', 'video06'] });
esc({ id: 'ARMARIO_ESC2_001', nome: 'Armário aéreo (preto + vidro jateado + nicho) sobre a bancada', tipo: 'armario_aereo', pos: [14.73, P + 1.75, -12.4], rot: [0, -90, 0], dims: { w: 4.0, h: 0.75, d: 0.38 }, material: 'mdf_preto', fonte: ['video01'] });
esc({ id: 'CADEIRA_ESC2_001', nome: 'Cadeira giratória', tipo: 'cadeira_escritorio', pos: [13.8, P, -13.6], rot: [0, 95, 0], dims: {}, material: 'tecido_preto' });
esc({ id: 'CADEIRA_ESC2_002', nome: 'Cadeira giratória 2', tipo: 'cadeira_escritorio', pos: [13.85, P, -12.2], rot: [0, 80, 0], dims: {}, material: 'tecido_preto' });
esc({ id: 'CADEIRA_ESC2_003', nome: 'Cadeira giratória 3', tipo: 'cadeira_escritorio', pos: [13.75, P, -10.85], rot: [0, 110, 0], dims: {}, material: 'tecido_preto' });
esc({ id: 'MFP_ESC2_001', nome: 'Multifuncional laser de chão (junto à porta de vidro)', tipo: 'multifuncional', pos: [12.22, P, -11.85], rot: [0, 90, 0], dims: {}, material: 'plastico_preto', fonte: ['video01'] });
esc({ id: 'AC_ESC2_001', nome: 'Ar-condicionado split sobre a porta marrom do fundo (câmera dome ao lado)', tipo: 'ar_condicionado', pos: [13.4, P + 2.45, -15.12], rot: [0, 0, 0], dims: {}, material: 'plastico_branco', fonte: ['video01', 'video06'] });
esc({ id: 'RACK_001', nome: 'Rack de rede/DVR de parede (canto nordeste da Sala de apoio)', tipo: 'rack_rede', pos: [14.55, P + 1.95, -14.9], dims: {}, material: 'metal_preto', fonte: ['video01'] });
// --- Banheiro (porta marrom da Sala 1) e Arquivo (porta marrom da Sala de apoio)
esc({ id: 'WC_ESC_001', nome: 'Banheiro (porta marrom ao lado do armário): vaso, pia com gabinete, espelho', tipo: 'wc_simples', pos: [9.9, P, -16.6], dims: { x0: B.x0, x1: 11.8, z0: A.zFundo, z1: -15.2 }, material: 'louca_branca', status: 'estimado', fonte: ['informação do proprietário'], obs: 'Interior não filmado: louças e layout estimados.' });
esc({ id: 'ARQUIVO_ESC_001', nome: 'Arquivo (sala escura): estantes com pastas AZ e mesa com monitor em braço', tipo: 'arquivo_sala', pos: [13.4, P, -16.6], dims: { x0: 11.8, x1: B.x1, z0: A.zFundo, z1: -15.2 }, material: 'mdf_preto', status: 'parcial', fonte: ['video06'] });

// ========================================================= ADMINISTRAÇÃO ====
// Diretoria atrás da vitrine “Administração”: x 8–15 · z −9,8…−3 (vídeo …1167 + fotos 15/16)
// Disposição corrigida pelo proprietário em 24/12 (5 prints): mesa principal junto à persiana; sofá na parede
// entre a porta e o frigobar; segunda mesa + estante na parede leste (onde estava o sofá), em volta da janela.
const adm = (o) => add({ ambiente: 'Administração', status: 'fiel', fonte: ['video07', 'foto15', 'foto16'], ...o });
adm({ id: 'TV_ADM_001', nome: 'TV com monitoramento (CFTV 25 canais) em painel de madeira + DVR (ao lado da porta)', tipo: 'tv_cftv', pos: [8.95, P, -9.72], rot: [0, 0, 0], dims: {}, material: 'madeira_tabaco', fonte: ['foto16', 'video07'] });
adm({ id: 'PERSIANA_ADM_001', nome: 'Persiana horizontal de alumínio', tipo: 'persiana', pos: [B.x0 + 0.12, P, -9.4], rot: [0, -90, 0], dims: { w: 5.6, h: 2.3, y0: 0.35 }, material: 'aluminio', fonte: ['foto15', 'foto16'] });
adm({ id: 'MESA_ADM_001', nome: 'Mesa do diretor (madeira café envernizada) com papéis, garrafa e calculadora', tipo: 'mesa_diretoria', pos: [9.95, P, -4.9], rot: [0, 90, 0], dims: { w: 1.9, h: 0.76, d: 0.85 }, material: 'madeira_cafe' });
adm({ id: 'CADEIRA_ADM_001', nome: 'Cadeira presidente (couro preto)', tipo: 'cadeira_presidente', pos: [10.85, P, -4.9], rot: [0, -90, 0], dims: {}, material: 'couro_preto' });
adm({ id: 'CADEIRA_ADM_002', nome: 'Cadeira de visitante (couro preto)', tipo: 'cadeira_visitante', pos: [8.9, P, -5.35], rot: [0, 90, 0], dims: {}, material: 'couro_preto' });
adm({ id: 'CADEIRA_ADM_003', nome: 'Cadeira de visitante 2', tipo: 'cadeira_visitante', pos: [8.9, P, -4.45], rot: [0, 90, 0], dims: {}, material: 'couro_preto' });
adm({ id: 'PLANTA_ADM_001', nome: 'Palmeira em vaso alto marrom (parede sul, ao lado do aparador)', tipo: 'vaso_planta', pos: [12.2, P, -3.66], dims: { h: 0.75, alto: true }, material: 'ceramica_vaso' });
adm({ id: 'FRIGOBAR_ADM_001', nome: 'Frigobar com copos verdes', tipo: 'frigobar_copos', pos: [12.6, P, -8.64], rot: [0, -90, 0], dims: {}, material: 'plastico_branco' });
adm({ id: 'ARMARIO_ADM_001', nome: 'Armário alto de madeira com porta espelhada', tipo: 'armario_espelho', pos: [12.57, P, -7.95], rot: [0, -90, 0], dims: { w: 0.9, h: 2.4, d: 0.5 }, material: 'madeira_cafe' });
adm({ id: 'MESA_ADM_002', nome: 'Segunda mesa (madeira escura envernizada) com duas cadeiras', tipo: 'mesa_diretoria', pos: [13.55, P, -5.4], rot: [0, 90, 0], dims: { w: 1.6, h: 0.76, d: 0.8 }, material: 'madeira_cafe' });
adm({ id: 'CADEIRA_ADM_004', nome: 'Cadeira giratória (segunda mesa)', tipo: 'cadeira_escritorio', pos: [14.3, P, -5.0], rot: [0, -90, 0], dims: {}, material: 'tecido_preto' });
adm({ id: 'CADEIRA_ADM_005', nome: 'Cadeira giratória 2 (segunda mesa)', tipo: 'cadeira_escritorio', pos: [14.3, P, -5.8], rot: [0, -90, 0], dims: {}, material: 'tecido_preto' });
adm({ id: 'ESTANTE_ADM_001', nome: 'Estante de nichos com TV e armário baixo (parede leste, em volta da janela alta)', tipo: 'estante_tv', pos: [14.92, P, -5.2], rot: [0, -90, 0], dims: { w: 2.8, vao: { tv: -0.23, nichos: 0.72, base: 0.27 } }, material: 'madeira_cafe' });
adm({ id: 'APARADOR_ADM_001', nome: 'Aparador baixo de madeira (parede sul, canto leste)', tipo: 'aparador', pos: [13.6, P, -3.3], rot: [0, 180, 0], dims: { w: 1.5, h: 0.75, d: 0.45 }, material: 'madeira_tabaco' });
adm({ id: 'LAMBRI_ADM_001', nome: 'Painel de madeira tabaco atrás do diretor (parede do banheiro)', tipo: 'lambri', pos: [12.81, P, -8.6], rot: [0, -90, 0], dims: { w: 2.35, h: 2.6 }, material: 'madeira_tabaco' });
adm({ id: 'SOFA_ADM_001', nome: 'Sofá azul-marinho de couro (parede norte, entre a porta e o frigobar)', tipo: 'sofa', pos: [11.61, P, -9.3], rot: [0, 0, 0], dims: { w: 1.9 }, material: 'couro_azul' });
adm({ id: 'JANELA_DIR_001', nome: 'Janela alta de alumínio preto (entre a TV e os nichos da estante)', tipo: 'janela_alta', pos: [B.x1, P, -5.2], rot: [0, -90, 0], dims: { w: 1.0, h: 0.9, y0: 1.45 }, material: 'metal_preto' });
adm({ id: 'AC_ADM_001', nome: 'Ar-condicionado split', tipo: 'ar_condicionado', pos: [B.x1 - 0.08, P + 2.45, -3.75], rot: [0, -90, 0], dims: {}, material: 'plastico_branco', status: 'estimado' });
adm({ id: 'WC_DIR_001', nome: 'Banheiro da Diretoria: vaso preto, bancada branca com cuba preta de apoio, espelho', tipo: 'wc_diretoria', pos: [13.95, P, -8.6], dims: { x0: 12.9, x1: B.x1, z0: -9.8, z1: -7.4 }, material: 'louca_branca', status: 'parcial', fonte: ['video07'] });

// ============================================================ SHELL SELECT ====
// Interior: liberdade criativa autorizada (~50 m²), fachada preservada.
const loja = (o) => add({ ambiente: 'Shell Select', status: 'criado', fonte: ['ia_select'], ...o });
loja({ id: 'LOJA_SINAL_001', nome: 'Letreiro da fachada da loja (conforme foto: pralevar / Bem-vindo)', tipo: 'letreiro_loja', pos: [-12.1, 0, A.zFachada], dims: { marca: 'pralevar' }, material: 'acm_branco', status: 'fiel', fonte: ['foto10'], obs: 'Marca configurável: "pralevar" (foto) ou "shellselect".' });
loja({ id: 'CAFE_BALCAO_001', nome: 'Balcão de apoio do café (parede, com máquina e utensílios)', tipo: 'balcao_cafe', pos: [-7.9, P, -15.6], rot: [0, -90, 0], dims: { w: 3.2, h: 0.92, d: 0.6 }, material: 'madeira_balcao' });
loja({ id: 'CAFE_MAQUINA_001', nome: 'Máquina de café espresso profissional (2 grupos)', tipo: 'maquina_cafe', pos: [-7.95, P + 0.92, -16.3], rot: [0, -90, 0], dims: {}, material: 'inox' });
loja({ id: 'CAFE_ATEND_001', nome: 'Balcão de atendimento com vitrine de salgados e pão de queijo', tipo: 'balcao_atendimento', pos: [-9.45, P, -15.6], rot: [0, -90, 0], dims: { w: 2.4, h: 1.0, d: 0.62 }, material: 'madeira_balcao' });
loja({ id: 'ATENDENTE_001', nome: 'Atendente da lanchonete (prepara os pedidos à vista)', tipo: 'atendente', pos: [-8.70, P, -16.05], rot: [0, -90, 0], dims: {}, material: 'tecido_preto', status: 'criado', fonte: ['proprietário'] });
loja({ id: 'LOJA_CAIXA_001', nome: 'Caixa da loja (PDV) com expositor de balas', tipo: 'caixa_loja', pos: [-9.45, P, -13.95], rot: [0, -90, 0], dims: { w: 0.9, h: 1.0, d: 0.62 }, material: 'madeira_balcao' });
loja({ id: 'CAFE_CARDAPIO_001', nome: 'Cardápio luminoso', tipo: 'cardapio', pos: [-7.6, P + 2.05, -15.6], rot: [0, -90, 0], dims: { w: 2.6, h: 0.7 }, material: 'mdf_preto' });
loja({ id: 'GELADEIRA_001', nome: 'Refrigerador comercial 1 (águas)', tipo: 'geladeira', pos: [-14.2, P, -17.55], dims: { w: 0.78, h: 2.05, d: 0.75, bebida: 'agua' }, material: 'metal_preto' });
loja({ id: 'GELADEIRA_002', nome: 'Refrigerador comercial 2 (refrigerantes)', tipo: 'geladeira', pos: [-13.4, P, -17.55], dims: { w: 0.78, h: 2.05, d: 0.75, bebida: 'refri' }, material: 'metal_preto' });
loja({ id: 'GELADEIRA_003', nome: 'Refrigerador comercial 3 (sucos e chás gelados)', tipo: 'geladeira', pos: [-12.6, P, -17.55], dims: { w: 0.78, h: 2.05, d: 0.75, bebida: 'suco' }, material: 'metal_preto' });
loja({ id: 'GELADEIRA_004', nome: 'Refrigerador comercial 4 (energéticos)', tipo: 'geladeira', pos: [-11.8, P, -17.55], dims: { w: 0.78, h: 2.05, d: 0.75, bebida: 'energetico' }, material: 'metal_preto' });
loja({ id: 'GELADEIRA_005', nome: 'Refrigerador comercial 5 (isotônicos e diversos)', tipo: 'geladeira', pos: [-11.0, P, -17.55], dims: { w: 0.78, h: 2.05, d: 0.75, bebida: 'mix' }, material: 'metal_preto' });
loja({ id: 'GONDOLA_001', nome: 'Gôndola de snacks (parede oeste)', tipo: 'gondola', pos: [-15.68, P, -16.75], rot: [0, 90, 0], dims: { w: 2.0, h: 1.8, d: 0.45 }, material: 'mdf_preto' });
[[-14.2, -15.5], [-11.8, -15.5], [-14.2, -13.95], [-11.8, -13.95]].forEach(([x, z], i) =>
  loja({ id: `MESA_LOJA_00${i + 1}`, nome: `Mesa ${i + 1} (4 lugares)`, tipo: 'mesa_loja', pos: [x, P, z], dims: { w: 0.7, d: 0.7 }, material: 'madeira_carvalho' }));
// BANCADA_VIDRO_001 (bancada de apoio junto ao vidro + banquetas) REMOVIDA por decisão do cliente.
// Não recolocar, não substituir por objeto semelhante, não mover para outra posição.
loja({ id: 'LOJA_DECOR_001', nome: 'Acabamentos internos da loja (faixas, painéis, iluminação)', tipo: 'loja_decor', pos: [0, 0, 0], dims: { x0: A.x0, x1: -7.5, z0: A.zFundo, z1: A.zFachada }, material: 'acm_amarelo' });

// ============================================== VEÍCULOS E FRENTISTAS ======
// Criação autorizada: 1 veículo esportivo + 1 frentista por posição.
// nomes = modelos prontos do Sketchfab (CREDITOS.md); sem o GLB, entra o carro procedural `modelo`/`cor`
const carModels = [
  { modelo: 'gt', cor: 0x2a4a33, nome: 'Minha Toyota SW4 (dirigível · autoatendimento)', glb: 6, dono: 'jogador' },
  { modelo: 'super', cor: 0xf2c200, nome: 'Audi R8 V10 Plus', glb: 2 },
  { modelo: 'super', cor: 0x0d0f12, nome: 'Mercedes SLS AMG', glb: 3 },
  { modelo: 'gt', cor: 0xe8e9ea, nome: 'Range Rover', glb: 4 },
  { modelo: 'hot', cor: 0x0f3a8a, nome: 'Porsche 911 RWB', glb: 5 },
  { modelo: 'gt', cor: 0xc8101a, nome: 'BMW X5', glb: 1 },
];
SITE.ilhas.pontos.forEach((_, i) => {
  [-1, 1].forEach((lado, k) => {
    const posNum = i * 2 + 1 + k, id3 = String(posNum).padStart(3, '0');
    const m = carModels[posNum - 1];
    add({ id: `VEICULO_${id3}`, nome: `${m.nome} — posição ${posNum}`, tipo: 'veiculo', ambiente: 'Pátio', pos: (([x, z]) => [x, 0, z])(ilhaPonto(i, -0.2, lado * 2.6)), rot: [0, (lado < 0 ? 0 : 180) + IL.rot, 0], dims: { modelo: m.modelo, cor: m.cor, glb: m.glb, dono: m.dono }, material: 'pintura_carro', posicao: posNum, bomba: `BOMBA_${String(i + 1).padStart(3, '0')}`, status: 'criado' });
    add({ id: `FRENTISTA_${id3}`, nome: `Frentista da posição ${posNum}`, tipo: 'frentista', ambiente: 'Pátio', pos: (([x, z]) => [x, 0, z])(ilhaPonto(i, 0.75, lado * 1.25)), rot: [0, (lado < 0 ? 200 : -20) + IL.rot, 0], dims: { variante: posNum, ...(posNum === 1 ? { uniforme: 'branco' } : {}) }, material: 'tecido_preto', posicao: posNum, status: 'criado' });
  });
});

// ============================================================== ILUMINAÇÃO ====
add({ id: 'ILUMINACAO_001', nome: 'Sistema de iluminação (sol, céu, luminárias por ambiente)', tipo: 'iluminacao', ambiente: 'Geral', pos: [0, 0, 0], dims: {}, material: 'emissivo_branco', status: 'parcial' });

export const ELEMENTS = E;

// Ambientes (para navegação rápida / teletransporte)
export const AMBIENTES = [
  { nome: 'Pátio de abastecimento', pos: [-1, 1.7, 3.6], olhar: [-1, 1.6, -2] },
  { nome: 'Shell Select (loja)', pos: [-11.5, 1.85, -10.8], olhar: [-11.5, 1.7, -16] },
  { nome: 'Sanitários', pos: [-4.5, 1.85, -10.3], olhar: [-4.5, 1.6, -12] },
  { nome: 'Troca de Óleo', pos: [1.5, 1.85, -10.0], olhar: [1.5, 1.4, -16] },
  { nome: 'Caixa', pos: [6.3, 1.85, -14.2], olhar: [6.3, 1.5, -12] },
  { nome: 'Escritório', pos: [8.6, 1.75, -10.9], olhar: [10.5, 1.5, -14.5] },
  { nome: 'Sala de apoio', pos: [12.3, 1.75, -10.4], olhar: [14.2, 1.4, -14.5] },
  { nome: 'Administração (Diretoria)', pos: [10.2, 1.75, -9.3], olhar: [12.5, 1.3, -7.0] },
  { nome: 'Totem', pos: [-12, 1.7, 6], olhar: [-19.4, 3, 2.5] },
];
