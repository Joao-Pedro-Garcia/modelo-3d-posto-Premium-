// Refaz src/assets/reflexos/*.bin (imagens de reflexo prontas, ver src/core/Reflexos.js). Rodar se mudar o céu
// ou os horários (TimeOfDay.js, lighting.js): npm run build, servir dist/ e
//   URL="http://localhost:4321/?reflexoOriginal&semFusao" node scripts/reflexos.cjs [pasta]
const { chromium } = require('playwright'); const fs = require('fs'), zlib = require('zlib');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
  const p = await b.newPage({ viewport: { width: 200, height: 120 } });
  await p.addInitScript(() => { try { localStorage.setItem('posto3d.qualidade', 'baixa'); } catch (e) {} });
  await p.goto(process.env.URL); await p.waitForFunction(() => window.__posto?.pronto, null, { timeout: 280e3, polling: 500 });
  const PASTA = process.argv[2] || require('path').join(__dirname, '../src/assets/reflexos'); fs.mkdirSync(PASTA, { recursive: true });
  // diferenças de cada cor em sequência, byte baixo e byte alto separados (comprime melhor), sem perda
  const codificar = (buf) => { const a = new Uint16Array(buf.buffer, buf.byteOffset, buf.length / 2), n = a.length / 4, o = Buffer.alloc(n * 6); for (let c = 0; c < 3; c++) { let v = 0; for (let i = 0; i < n; i++) { const d = (a[i * 4 + c] - v) & 0xffff; v = a[i * 4 + c]; o[c * n + i] = d & 255; o[(3 + c) * n + i] = d >> 8; } } return zlib.deflateSync(o, { level: 9 }); };
  for (const nome of ['sala', 'manha', 'meiodia', 'tarde', 'por', 'noite']) {
    const r = await p.evaluate((nome) => {
      const a = window.__posto, e = a.engine, R = e.renderer; R.setAnimationLoop(null); let rt;
      if (nome === 'sala') rt = e.reflexos.get('sala'); else { a.time.set(nome, { instant: true }); rt = e.envRT; }
      const gl = R.getContext(), tx = R.properties.get(rt.texture).__webglTexture, fb = gl.createFramebuffer(), N = [], w = rt.width; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      let inf = 0; for (let l = 0, q = w; q >= 1; l++, q >>= 1) for (let f = 0; f < 6; f++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, tx, l); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { N.push('x' + l); continue; } const px = new Uint16Array(q * q * 4); gl.readPixels(0, 0, q, q, gl.RGBA, gl.HALF_FLOAT, px); for (const v of px) if ((v & 0x7c00) === 0x7c00) inf++; N.push(px); }
      const er = gl.getError(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); R.resetState(); const ok = N.filter((x) => typeof x !== 'string'); let tot = 0; ok.forEach((x) => { tot += x.length; }); const px = new Uint16Array(tot); let o = 0; ok.forEach((x) => { px.set(x, o); o += x.length; });
      let s = ''; const u = new Uint8Array(px.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
      return { w, h: N.length / 6 + ' níveis, falhas ' + N.filter((x) => typeof x === 'string').length + ' erro ' + er, inf, tipo: rt.texture.type, d: btoa(s) };
    }, nome);
    if (r.erro) { console.log(nome, r); continue; }
    fs.writeFileSync(`${PASTA}/${nome}.bin`, codificar(Buffer.from(new Uint8Array(Buffer.from(r.d, 'base64'))))); console.log(nome, r.w, r.h, 'infinitos/NaN', r.inf, 'tipo', r.tipo);
  }
  await b.close();
})();
