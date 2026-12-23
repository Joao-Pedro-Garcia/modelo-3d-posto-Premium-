# Monta a versão do site para publicar como artefato do claude.ai, a partir de dist/ (npm run build):
#  - cada modelo .glb vira um módulo JavaScript de texto (export default "<base64>") com o nome .glb.js,
#    porque arquivos binários .glb não podem ser revisados para compartilhamento; o carregador
#    (src/core/Assets.js → carregarGLB) lê esse formato;
#  - as fotos de referência (.jpg) ficam de fora (mostram pessoas e placas; só servem ao "comparar");
#  - index.html ganha a etiqueta de busca e um armazenamento local em memória (o quadro do artefato
#    pode bloquear o localStorage).
#   python3 scripts/artefato.py <pasta_saida>
import base64, os, re, shutil, sys

SAIDA = sys.argv[1]
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(RAIZ, 'dist')
if os.path.exists(SAIDA):
    shutil.rmtree(SAIDA)
shutil.copytree(DIST, SAIDA)
A = os.path.join(SAIDA, 'assets')
bundle = next(f for f in os.listdir(A) if re.match(r'index-.*\.js$', f))
js = open(os.path.join(A, bundle), encoding='utf-8').read()
for f in sorted(os.listdir(A)):
    p = os.path.join(A, f)
    if f.endswith(('.glb', '.bin')):
        b64 = base64.b64encode(open(p, 'rb').read()).decode('ascii')
        open(p + '.js', 'w').write('export default "' + b64 + '";\n')
        os.remove(p)
        n = js.count('`' + f + '`')
        assert n >= 1, f
        js = js.replace('`' + f + '`', '`' + f + '.js`')
    elif f.endswith('.jpg'):
        os.remove(p)
open(os.path.join(A, bundle), 'w', encoding='utf-8').write(js)
idx = os.path.join(SAIDA, 'index.html')
h = open(idx, encoding='utf-8').read().replace(', viewport-fit=cover', '')
h = h.replace('</title>', '''</title>
    <meta name="claude:search" content="Modelo 3D navegável de um posto de combustível com pista, bombas, loja de conveniência, lanchonete, caixa, troca de óleo e escritório. Ande em primeira pessoa, dirija carros, abasteça, peça salgados e cafés à atendente e veja o preparo, coma e beba. Visual realista em WebGL, com vistas aérea e orbital.">
    <script>try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); } catch (e) {
      const m = new Map(); const s = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
      try { Object.defineProperty(window, 'localStorage', { value: s, configurable: true }); } catch (_) {}
    }</script>''', 1)
open(idx, 'w', encoding='utf-8').write(h)
tot = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(SAIDA) for f in fs)
print('ok', SAIDA, len(os.listdir(A)), 'arquivos em assets,', round(tot / 2**20, 1), 'MB')
