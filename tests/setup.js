// Ambiente mínimo de navegador para a lógica rodar no Node: localStorage em memória e um
// canvas cujo contexto 2D aceita qualquer chamada de desenho (não desenhamos nada de verdade).
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
};
const ctx2d = new Proxy({}, {
  get: (t, p) => (p in t ? t[p] : (p === 'createLinearGradient' || p === 'createRadialGradient' ? () => ({ addColorStop() {} }) : p === 'measureText' ? () => ({ width: 10 }) : () => {})),
  set: (t, p, v) => { t[p] = v; return true; },
});
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }),
};
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} };
