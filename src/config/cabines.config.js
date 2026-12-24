// Posto do motorista de cada carro pronto (número = carro_N.glb), medido em cortes laterais e de topo do próprio
// modelo. Coordenadas do carro: x para a frente, y para cima, z para a direita (motorista em −z), em metros.
//   olho · centro do volante · incl = inclinação do aro (graus) · raio (escala do volante; 1 = Ø 0,37 m)
//   câmbio e freio de mão: x e z (a altura é achada no console do carro) · mod = centro do volante que veio no modelo
export const CAB = {
  default: { olho: [0.1, 1.2, -0.36], volante: [0.55, 0.9, -0.36], incl: 24, cambio: [0.42, 0.55, 0.0], freio: [0.12, 0.55, 0.0] },
  1: { olho: [0.0, 1.29, -0.38], volante: [0.4, 1.09, -0.38], incl: 24, cambio: [0.3, 0.7, -0.01], freio: [0.02, 0.7, 0.0], mod: 1 },          // BMW X5
  2: { olho: [-0.1, 1.05, -0.36], volante: [0.4, 0.8, -0.36], incl: 18, cambio: [0.15, 0.6, 0.0], freio: [-0.1, 0.6, 0.0], mod: 1 },           // Audi R8
  3: { olho: [-0.56, 1.02, -0.41], volante: [-0.11, 0.755, -0.41], incl: 22, cambio: [-0.27, 0.6, 0.0], freio: [-0.5, 0.6, 0.0], mod: 1 },     // Mercedes SLS
  4: { olho: [-0.1, 1.38, -0.38], volante: [0.33, 1.13, -0.38], incl: 20, cambio: [0.24, 0.75, 0.0], freio: [-0.02, 0.75, 0.0], mod: 1 },      // Range Rover
  5: { olho: [-0.17, 1.03, -0.26], volante: [0.25, 0.74, -0.25], incl: 19, cambio: [0.22, 0.5, 0.0], freio: [-0.02, 0.5, 0.0], mod: 1 },       // Porsche 911
  6: { olho: [0.12, 1.36, -0.37], volante: [0.56, 1.03, -0.37], incl: 24, cambio: [0.3, 0.72, 0.0], freio: [-0.04, 0.7, 0.0], mod: [0.53, 1.03, -0.36], rmod: 0.25, hmod: 0.13 },   // Toyota SW4
  7: { olho: [0.03, 1.2, -0.41], volante: [0.45, 0.91, -0.415], incl: 24, raio: 1.08, cambio: [0.3, 0.6, 0.0], freio: [0.04, 0.6, 0.0], mod: 1 },      // HB20
  8: { olho: [-0.03, 1.16, -0.4], volante: [0.455, 0.85, -0.405], incl: 17, raio: 1.05, cambio: [0.26, 0.6, 0.0], freio: [0.0, 0.6, 0.0], mod: 1 },
  9: { olho: [0.0, 1.45, -0.41], volante: [0.45, 1.2, -0.41], incl: 22, cambio: [0.24, 0.78, 0.0], freio: [0.0, 0.76, 0.0], console: true, mod: 1 },   // Renegade (o modelo não tem console: entra um)
  10: { olho: [0.36, 1.31, -0.37], volante: [0.8, 0.99, -0.37], incl: 26, cambio: [0.57, 0.7, 0.02], freio: [0.32, 0.7, 0.0], mod: 1 },        // Toro
  11: { olho: [0.22, 1.42, -0.4], volante: [0.7, 1.05, -0.405], incl: 17, raio: 1.05, cambio: [0.44, 0.7, 0.0], freio: [0.16, 0.7, 0.0], mod: 1 },
};
