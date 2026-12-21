// Mede as aberturas das alas na geometria atual e grava src/config/oclusao.json.
// Rodar depois de mudar paredes, fachadas, forros ou pisos (senão a oclusão se desliga sozinha):
//   npm run build && (cd dist && python3 -m http.server 4321 &) && URL=http://localhost:4321/ node scripts/oclusao.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await p.addInitScript(() => { try { localStorage.setItem('posto3d.qualidade', 'baixa'); } catch (e) {} });
  await p.goto(process.env.URL || 'http://localhost:4321/');
  await p.waitForFunction(() => window.__posto && window.__posto.clock, null, { timeout: 15 * 60e3, polling: 2000 });
  const t = Date.now();
  const dados = await p.evaluate(() => { const a = window.__posto; a.engine.renderer.setAnimationLoop(null); return a.calcularOclusao(); });
  const saida = path.join(__dirname, '..', 'src', 'config', 'oclusao.json');
  fs.writeFileSync(saida, JSON.stringify(dados, null, 1) + '\n');
  for (const d of dados) console.log(d.nome, 'caixa', d.caixa.join(' '), '|', d.faces.map((f) => `${f.eixo}${f.lado ? '+' : '-'}@${f.pos} aberta ${(f.fracaoAberta * 100).toFixed(1)}% (${f.aberturas.length})`).join(' | '));
  console.log('gravado', saida, 'em', ((Date.now() - t) / 1000).toFixed(0), 's');
  await b.close();
})();
