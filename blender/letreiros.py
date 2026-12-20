# Totem de preços e letreiros Shell (peça 4) — mesmas medidas dos construtores Three.js
# (forecourt.js → totem(), painel_precos(), placa_vpower(), testeira() / caixote do Pecten).
# Só a estrutura: gráficos, Pecten em relevo, preços em LED e luzes continuam no Three.js.
#   blender -b -P blender/letreiros.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'acm_branco': (0xf4f4f2, 0.1, 0.35), 'aluminio': (0xb9bcbf, 0.85, 0.35), 'lb_acrilico': (0xffffff, 0, 0.25),
})

# ------------------------------------------------------------------ totem (w 1,9 · h 7,2 · d 0,6; corpo a partir de y 0,45)
W, H, D, BASE = 1.9, 5.0, 0.6, 0.45   # altura refeita em 20/12: corpo ≈ 2,4 × a largura (fotos 06/09)
# layout pelas fotos 06/09 e pela foto do proprietário (19/12): caixa da concha ocupa ~45 % de cima;
# abaixo: Gasolina Comum, Diesel S-10, faixa V-Power e Shell Box (alturas = forecourt.js → TOTEM_Y)
TOTEM_LINHAS = (2.70, 2.24)
TOTEM_JUNTAS = (2.95, 2.47, 2.00, 1.47, 0.97)
T = []
corpo = box(W, H - BASE - 0.03, D, 0, BASE + (H - BASE - 0.03) / 2, 0, 'acm_branco', 0.004, name='corpo_totem')
# juntas reais entre os painéis de ACM (rasgo de 6 mm, 3 mm de fundo) nas duas faces
cs = []
for s in (-1, 1):
    for yj in TOTEM_JUNTAS:
        cs.append(cutter_box(W - 0.02, 0.006, 0.006, 0, yj, s * D / 2))
cut(corpo, cs)
T.append(corpo)
# perfis laterais de alumínio com canal frontal (envelope antigo: 0,05 × (h−0,45) × (d+0,02))
for sx in (-1, 1):
    pf = box(0.05, H - BASE - 0.03, D + 0.02, sx * W / 2, BASE + (H - BASE - 0.03) / 2, 0, 'aluminio', 0.008, name='perfil')
    cut(pf, [cutter_box(0.03, H, 0.012, sx * (W / 2 + 0.025), BASE + (H - BASE) / 2, 0)], 'aluminio')
    T.append(pf)
# tampa de alumínio no topo
T.append(box(W + 0.05, 0.03, D + 0.02, 0, H - 0.015, 0, 'aluminio', 0.006, name='tampa'))
# molduras dos visores de LED (mesmos vãos do construtor: lado + espelhado no verso)
def bezel(x, y, z, s, w, h, t=0.022):
    fr = box(w + 2 * t, h + 2 * t, 0.012, x, y, z + s * 0.004, 'plastico_preto', 0.003, name='moldura_led')
    cut(fr, [cutter_box(w, h, 0.05, x, y, z + s * 0.004)], 'plastico_preto')
    return fr
for s in (-1, 1):
    z = s * (D / 2 + 0.004)
    for yr in TOTEM_LINHAS:
        T.append(bezel(s * W * 0.23, yr, z, s, W * 0.42, 0.36))
join(T, 'totem_corpo')

# ------------------------------------------------------------------ painel de preços (w 1,45 · h 2,4 · d 0,4; y 0,45…2,85)
PW, PH, PD = 1.45, 2.4, 0.4
P = [box(PW, PH, PD, 0, 0.45 + PH / 2, 0, 'acm_branco', 0.012, name='corpo_painel')]
for s in (-1, 1):
    fw, fh, t, zf = PW * 0.94, PH * 0.94, 0.03, s * (PD / 2 + 0.0065)
    fr = box(fw, fh, 0.006, 0, 0.45 + PH / 2, zf, 'aluminio', 0.0018, name='moldura')
    cut(fr, [cutter_box(fw - 2 * t, fh - 2 * t, 0.05, 0, 0.45 + PH / 2, zf)], 'aluminio')
    P.append(fr)
    # parafusos de fixação da moldura
    for fx in (-fw / 2 + t / 2, fw / 2 - t / 2):
        for fy in (-fh / 2 + 0.2, 0, fh / 2 - 0.2):
            P.append(cyl(0.005, 0.0015, fx, 0.45 + PH / 2 + fy, zf + s * 0.0025, 'inox', axis='z', n=10, name='parafuso'))
join(P, 'painel_corpo')

# ------------------------------------------------------------------ placa suspensa V-Power (w 1,8 · h 1,05 · d 0,12)
VW, VH, VD = 1.8, 1.05, 0.12
yc = -0.25 - VH / 2
V = [box(VW, VH, VD, 0, yc, 0, 'acm_branco', 0.035, seg=4, name='caixa')]
for sx in (-0.35, 0.35):
    x = sx * VW
    V.append(cyl(0.008, 0.25, x, -0.125, 0, 'metal_cinza', n=12, name='haste'))
    V.append(cyl(0.012, 0.05, x, -0.18, 0, 'metal_cinza', n=6, bevel=0.0015, name='esticador'))
    V.append(cyl(0.035, 0.006, x, -0.003, 0, 'metal_cinza', n=20, bevel=0.0015, name='flange'))
    V.append(box(0.06, 0.02, 0.05, x, -0.25 - 0.01 + 0.0, 0, 'metal_cinza', 0.003, name='suporte'))
join(V, 'placa_vp')

# ------------------------------------------------------------------ caixote do Pecten (testeira)
FH = (5.2 + 1.1 + 0.08) - (5.2 - 0.005)
S, DEP = 1.5 * FH, 0.42
C = [box(S, S, DEP, 0, 0, 0, 'acm_branco', 0.05, seg=4, name='caixote')]
fr = box(S * 0.94, S * 0.94, 0.03, 0, 0, DEP / 2 + 0.01, 'metal_branco', 0.008, name='aro')
cut(fr, [cutter_box(S * 0.88, S * 0.88, 0.1, 0, 0, DEP / 2 + 0.01)], 'metal_branco')
C.append(fr)
C.append(box(S * 0.88, S * 0.88, 0.02, 0, 0, DEP / 2 + 0.025, 'lb_acrilico', 0.012, seg=3, name='face'))
join(C, 'pecten_caixa')

export(OUT_GLB, OUT_BLEND)
