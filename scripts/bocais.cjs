// Mede onde recortar a portinhola do tanque em cada carro pronto → src/config/bocais.json
//   npm run build && servir dist/ && URL=http://localhost:4321/ node scripts/bocais.cjs
// modelos que já têm a tampinha desenhada: `alvo` [x, y] sobre ela e a `forma`; `x`: faixa onde procurar (fora das portas)
const AJUSTE = {
  1: { alvo: [-1.42, 1.045], forma: { hx: 0.086, hy: 0.066, r: 0.016 } }, 3: { alvo: [-1.054, 0.800], forma: { hx: 0.060, hy: 0.060, r: 0.0595 } }, 5: { alvo: [0.725, 0.768], forma: { hx: 0.052, hy: 0.052, r: 0.0515 } },
  6: { x: [-1.5, -1.32] }, 7: { x: [-1.6, -1.15] }, 9: { alvo: [-1.503, 1.007], forma: { hx: 0.0865, hy: 0.0645, r: 0.010 } }, 10: { alvo: [-1.232, 0.983], forma: { hx: 0.1005, hy: 0.0735, r: 0.032 } },
};
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 200, height: 120 }, userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile' }); p.on('pageerror', (e) => console.log(e.message));
  await p.goto(process.env.URL); await p.waitForFunction(() => window.__posto?.pronto, null, { timeout: 200e3, polling: 500 });
  const r = await p.evaluate(async (AJ) => { const a = window.__posto, o = {}; a.engine.renderer.setAnimationLoop(null); for (let g = 1; g <= 11; g++) o[g] = await a.medirBocal(g, AJ[g]); return o; }, AJUSTE);
  for (const k in r) console.log(k, JSON.stringify(r[k]));
  const out = Object.fromEntries(Object.entries(r).filter(([, v]) => v).map(([k, v]) => [k, { p: v.p, n: v.n, ...(AJUSTE[k]?.forma ? { forma: AJUSTE[k].forma } : {}) }]));
  fs.writeFileSync(path.join(__dirname, '../src/config/bocais.json'), JSON.stringify(out, null, 1) + '\n'); await b.close();
})();
