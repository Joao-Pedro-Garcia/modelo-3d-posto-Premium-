// =============================================================================
// fuels.config.js — combustíveis, preços e parâmetros da simulação.
// Valores de preço: os quatro primeiros foram LIDOS no painel de preços das
// fotos 06 e 09 (Gasolina Comum 6,39 · Gasolina Aditivada 6,79 · Diesel Comum
// 6,78 · Diesel S-10 Aditivado 6,78). O preço da Shell V-Power não estava legível
// e é FICTÍCIO/configurável. Em 19/12 o proprietário informou o S-10 a 6,68 (preço atual do totem).
// Ajuste livremente aqui ou no menu Configurações.
// =============================================================================
export const FUELS = [
  { id: 'vpower', nome: 'Shell V-Power Gasolina Aditivada', curto: 'V-POWER', preco: 7.19, cor: '#DD1D21', bico: '#C8102E', status: 'ficticio', tipo: 'gasolina' },
  { id: 'gasolina_comum', nome: 'Shell Gasolina Comum', curto: 'GAS. COMUM', preco: 6.39, cor: '#FBCE07', bico: '#F2B900', status: 'lido_foto06', tipo: 'gasolina' },
  { id: 'gasolina_aditivada', nome: 'Gasolina Aditivada', curto: 'GAS. ADIT.', preco: 6.79, cor: '#2E7D32', bico: '#1E7B34', status: 'lido_foto06', tipo: 'gasolina' },
  { id: 'diesel_s10', nome: 'Evolux Diesel S-10 Aditivado', curto: 'S-10 ADIT.', preco: 6.68, cor: '#1A1A1A', bico: '#202020', status: 'lido_foto06', tipo: 'diesel' },
];

export const SIM = {
  vazaoLitrosPorSegundo: 0.58,  // ≈ 35 L/min (vazão típica de bomba de pista)
  aceleracao: 4,                 // simulação acelerada (1 = tempo real)
  nomePosto: 'Posto Premium',    // lido no bloco de notas do caixa (foto 08)
  cnpj: '00.000.000/0001-00',    // FICTÍCIO
  endereco: 'Endereço fictício para simulação',
};
