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
  get: (t, p) => (p in t ? t[p]
    : p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createPattern' ? () => ({ addColorStop() {} })
      : p === 'measureText' ? () => ({ width: 10 })
        : p === 'createImageData' || p === 'getImageData' ? (...a) => { const w = a.length >= 4 ? a[2] : a[0]?.width ?? a[0], h = a.length >= 4 ? a[3] : a[0]?.height ?? a[1]; return { width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }; }
          : () => {}),
  set: (t, p, v) => { t[p] = v; return true; },
});
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }),
};
// eventos de janela de verdade (os testes disparam teclas com globalThis.__tecla)
const ouvintes = [];
globalThis.addEventListener = (tipo, fn, opt) => ouvintes.push({ tipo, fn, cap: !!(opt === true || opt?.capture) });
globalThis.removeEventListener = (tipo, fn, opt) => { const cap = !!(opt === true || opt?.capture); const i = ouvintes.findIndex((o) => o.tipo === tipo && o.fn === fn && o.cap === cap); if (i >= 0) ouvintes.splice(i, 1); };
globalThis.__ouvintes = ouvintes;
globalThis.__tecla = (key, target = {}) => { const e = { key, code: key, target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} }; for (const o of [...ouvintes]) if (o.tipo === 'keydown') o.fn(e); return e; };
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} };
