// =============================================================================
// shop.config.js — produtos da loja de conveniência (DADOS FICTÍCIOS, editáveis)
// Marcas reais de terceiros NÃO são usadas: rótulos genéricos.
// =============================================================================
export const PRODUTOS = {
  agua:        { nome: 'Água mineral 500 ml', preco: 4.0, cor: 0x9fd3f0, tampa: 0x1e5fb4, tipo: 'garrafa' },
  agua_gas:    { nome: 'Água com gás 500 ml', preco: 4.5, cor: 0xbfe6d0, tampa: 0x1b8a3a, tipo: 'garrafa' },
  refri_cola:  { nome: 'Refrigerante cola 600 ml', preco: 8.5, cor: 0x2a120a, tampa: 0xc8102e, tipo: 'garrafa' },
  refri_guar:  { nome: 'Refrigerante guaraná 600 ml', preco: 7.9, cor: 0x1a7a2c, tampa: 0x1a7a2c, tipo: 'garrafa' },
  refri_lata:  { nome: 'Refrigerante lata 350 ml', preco: 6.0, cor: 0xc8102e, tampa: 0xcfcfcf, tipo: 'lata' },
  suco:        { nome: 'Suco integral 300 ml', preco: 9.9, cor: 0xf29a1d, tampa: 0xffffff, tipo: 'garrafa' },
  cha:         { nome: 'Chá gelado 450 ml', preco: 7.5, cor: 0xc9a227, tampa: 0x222222, tipo: 'garrafa' },
  energetico:  { nome: 'Energético 473 ml', preco: 12.9, cor: 0x1d3f8a, tampa: 0xd0d0d0, tipo: 'lata' },
  energetico2: { nome: 'Energético tropical 473 ml', preco: 12.9, cor: 0xf2c200, tampa: 0xd0d0d0, tipo: 'lata' },
  isotonico:   { nome: 'Isotônico 500 ml', preco: 8.9, cor: 0x3aa0e8, tampa: 0x0b3d91, tipo: 'garrafa' },
  cerveja_zero:{ nome: 'Cerveja sem álcool lata', preco: 7.0, cor: 0x0e5a2b, tampa: 0xd0d0d0, tipo: 'lata' },
  leite:       { nome: 'Bebida láctea 280 ml', preco: 6.5, cor: 0xf6efe3, tampa: 0x7a3a1a, tipo: 'garrafa' },
};
export const GELADEIRAS = {
  agua: ['agua', 'agua', 'agua_gas', 'agua', 'agua_gas'],
  refri: ['refri_cola', 'refri_guar', 'refri_lata', 'refri_cola', 'refri_lata'],
  suco: ['suco', 'cha', 'suco', 'leite', 'cha'],
  energetico: ['energetico', 'energetico2', 'energetico', 'energetico2', 'energetico'],
  mix: ['isotonico', 'cerveja_zero', 'isotonico', 'refri_lata', 'agua'],
};
// Lanchonete: pedidos feitos à atendente, preparados à vista e servidos no balcão.
// modelo = peça de blender/lanchonete.py; mordidas = estados até acabar (último = some)
export const CAFE = [
  { id: 'espresso', nome: 'Café espresso', preco: 6.5, tempo: 7, recipiente: 'xicara_espresso', pires: 'pires_p', liquido: 'liq_espresso', leite: false, nivel: 0.042, raio: 0.026 },
  { id: 'cappuccino', nome: 'Cappuccino', preco: 9.9, tempo: 7, recipiente: 'xicara_cappuccino', pires: 'pires_g', liquido: 'liq_cappuccino', leite: true, nivel: 0.064, raio: 0.041 },
  { id: 'cafe_leite', nome: 'Café com leite (copo americano)', preco: 7.5, tempo: 6, recipiente: 'copo_americano', pires: null, liquido: 'liq_cafe_leite', leite: true, nivel: 0.078, raio: 0.033 },
];
export const SALGADOS = [
  { id: 'pao_queijo', nome: 'Pão de queijo (porção 4 un.)', preco: 9.0, modelo: 'pao_queijo', qtd: 4, mordidas: ['_m1', null] },
  { id: 'coxinha', nome: 'Coxinha de frango com requeijão', preco: 8.5, modelo: 'coxinha', qtd: 1, mordidas: ['_m1', '_m2', null] },
  { id: 'pastel', nome: 'Pastel de carne', preco: 9.5, modelo: 'pastel', qtd: 1, mordidas: ['_m1', '_m2', null] },
  { id: 'esfiha', nome: 'Esfiha aberta de carne', preco: 8.0, modelo: 'esfiha', qtd: 1, mordidas: ['_m1', '_m2', null] },
  { id: 'croissant', nome: 'Croissant', preco: 12.9, modelo: 'croissant', qtd: 1, mordidas: ['_m1', '_m2', null] },
];
export const SNACKS = [
  { id: 'chips', nome: 'Batata chips 80 g', preco: 9.9 },
  { id: 'chocolate', nome: 'Chocolate 90 g', preco: 7.9 },
  { id: 'bala', nome: 'Balas/chicletes', preco: 3.5 },
  { id: 'biscoito', nome: 'Biscoito recheado', preco: 4.9 },
  { id: 'amendoim', nome: 'Amendoim japonês', preco: 6.9 },
];
