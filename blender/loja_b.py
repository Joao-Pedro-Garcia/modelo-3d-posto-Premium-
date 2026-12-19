# Loja — etapa B: móveis (balcão do café com ripado, balcão de atendimento com estrutura da
# estufa, PDV com expositor e display do cliente, moldura do cardápio, refrigerador e sua porta,
# gôndola, mesa do café, pendentes, relógio e lixeiras de coleta seletiva).
# Mesmas medidas de loja.js. Vidros clicáveis, telas, LEDs, produtos, salgados, gráficos e
# animações continuam no Three.js.
#   blender -b -P blender/loja_b.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'mdf_preto': (0x161616, 0, 0.45), 'granito_preto': (0x222222, 0, 0.2), 'madeira_balcao': (0xa77b52, 0, 0.5),
    'madeira_balcao__v': (0xa77b52, 0, 0.5), 'madeira_carvalho': (0xb88d5e, 0, 0.6), 'madeira_carvalho__v': (0xb88d5e, 0, 0.6),
    'inox': (0xeceef0, 1, 0.55), 'cromado': (0xf4f5f6, 1, 0.1), 'metal_preto': (0x202224, 0.6, 0.45),
    'acm_vermelho': (0xc8102e, 0.1, 0.35), 'acm_amarelo': (0xf6c400, 0.1, 0.35), 'vidro': (0xffffff, 0, 0.02),
    'louca_branca': (0xf8f8f6, 0, 0.08), 'copo_branco': (0xffffff, 0, 0.6), 'copo_vermelho': (0xc8102e, 0, 0.6),
    'copo_amarelo': (0xf6c400, 0, 0.6), 'plastico_preto': (0x1a1a1a, 0, 0.5), 'plastico_branco': (0xeeeeea, 0, 0.35),
    'metal_branco': (0xf2f2ef, 0.15, 0.38), 'gel_fundo': (0xf0f3f5, 0, 0.5), 'gel_arame': (0xdadde0, 0.8, 0.35),
    'gel_etiqueta': (0xffffff, 0, 0.5), 'aluminio': (0xd7d9dc, 1, 0.35), 'interior_escuro': (0x141516, 0, 0.8),
    'lx_azul': (0x1e6ad8, 0, 0.45), 'lx_vermelho': (0xc8102e, 0, 0.45), 'lx_verde': (0x22a24a, 0, 0.45),
    'lx_amarelo': (0xf6c400, 0, 0.45), 'pendente_interno': (0xf4f1ea, 0, 0.6),
})


def boxB(w, h, d, x, y, z, m, bevel=0.0, seg=2, name='box'):
    return box(w, h, d, x, y + h / 2, z, m, bevel, seg, name)


def moved(ob, x, y, z):
    for v in ob.data.vertices:
        v.co += t2b(x, y, z)
    return ob


def lathe_at(profile, m, x=0.0, y=0.0, z=0.0, n=24, name='torno'):
    return moved(lathe(profile, m, n=n, name=name), x, y, z)


def puxador_inox(x, y, z, comp):
    return [cyl(0.006, comp, x, y, z + 0.014, 'inox', axis='x', n=12, name='puxador'),
            cyl(0.004, 0.014, x - comp / 2 + 0.012, y, z + 0.007, 'inox', axis='z', n=10, name='pe'),
            cyl(0.004, 0.014, x + comp / 2 - 0.012, y, z + 0.007, 'inox', axis='z', n=10, name='pe')]


# ============================================================ BALCÃO DO CAFÉ (3,2 × 0,92 × 0,6)
w, h, dd = 3.2, 0.92, 0.6
B = [boxB(w, h - 0.04, dd - 0.04, 0, 0, -0.02, 'mdf_preto', 0.003, name='corpo'),
     box(w + 0.02, 0.04, dd, 0, h - 0.02, 0, 'granito_preto', 0.004, name='tampo')]
for i in range(5):
    pw = w / 5
    cx = -w / 2 + (i + 0.5) * pw
    B.append(box(pw - 0.01, h - 0.16, 0.018, cx, (h - 0.04) / 2 + 0.04, dd / 2 - 0.03, 'madeira_balcao__v', 0.002, name='porta'))
    B += puxador_inox(cx, h - 0.14, dd / 2 - 0.021 - 0.012, 0.12)
B.append(box(w, 0.08, 0.02, 0, 0.04, dd / 2 - 0.06, 'metal_preto', 0.002, name='rodape'))
for i in range(int(w // 0.06)):   # ripado de carvalho
    B.append(box(0.04, 1.1, 0.025, -w / 2 + 0.03 + i * 0.06, h + 0.6, -dd / 2 + 0.015, 'madeira_carvalho__v', 0.002, seg=1, name='ripa'))
B.append(box(w, 0.03, 0.26, 0, h + 0.75, -dd / 2 + 0.14, 'madeira_carvalho', 0.003, name='prateleira'))
for x in (-w / 2 + 0.2, 0, w / 2 - 0.2):   # mãos-francesas da prateleira
    B.append(box(0.02, 0.12, 0.02, x, h + 0.68, -dd / 2 + 0.035, 'metal_preto', 0.003, name='suporte'))
for i in range(12):   # xícaras na prateleira
    B.append(lathe_at([(0, 0), (0.028, 0), (0.04, 0.07), (0.041, 0.072), (0.038, 0.072), (0.026, 0.006), (0, 0.006)], 'louca_branca', -w / 2 + 0.25 + (i % 6) * 0.09, h + 0.765 + (i // 6) * 0.075, -dd / 2 + 0.12, n=18, name='xicara'))
for i, m in enumerate(('copo_branco', 'copo_vermelho', 'copo_branco', 'copo_amarelo')):   # pilhas de copos
    for k in range(6):
        B.append(lathe_at([(0, 0), (0.03, 0), (0.042, 0.1), (0.04, 0.1), (0.028, 0.004), (0, 0.004)], m, w / 2 - 0.6 + i * 0.11, h + 0.765 + k * 0.018, -dd / 2 + 0.14, n=18, name='copo'))
# pia: cuba inox embutida + torneira de bica alta com alavanca
cuba = box(0.36, 0.02, 0.34, -w / 2 + 0.3, h + 0.001, 0, 'inox', 0.003, name='aro_cuba')
cut(cuba, [cutter_box(0.32, 0.04, 0.3, -w / 2 + 0.3, h + 0.01, 0)], 'inox')
B.append(cuba)
B.append(box(0.32, 0.004, 0.3, -w / 2 + 0.3, h - 0.06, 0, 'inox', name='fundo_cuba'))
B.append(cyl(0.02, 0.003, -w / 2 + 0.3, h - 0.057, 0.0, 'interior_escuro', n=16, name='ralo'))
B.append(tube([(-w / 2 + 0.3, h, -0.2), (-w / 2 + 0.3, h + 0.3, -0.2), (-w / 2 + 0.3, h + 0.3, -0.05)], 0.012, 'cromado', name='torneira', sides=10))
B.append(cyl(0.022, 0.04, -w / 2 + 0.3, h + 0.02, -0.2, 'cromado', n=16, name='base_torneira'))
B.append(box(0.012, 0.01, 0.09, -w / 2 + 0.3 + 0.03, h + 0.12, -0.2, 'cromado', 0.003, name='alavanca'))
join(B, 'balcao_cafe')

# ============================================================ BALCÃO DE ATENDIMENTO (2,4 × 1,0 × 0,62) + estrutura da estufa
w, h, dd = 2.4, 1.0, 0.62
A = [boxB(w, h - 0.04, dd - 0.05, 0, 0, -0.02, 'mdf_preto', 0.003, name='corpo')]
for i in range(int(w // 0.1)):
    A.append(box(0.08, h - 0.2, 0.02, -w / 2 + 0.05 + i * 0.1, (h - 0.2) / 2 + 0.1, dd / 2 - 0.01, 'madeira_balcao__v', 0.002, seg=1, name='ripa'))
A.append(box(w, 0.06, 0.03, 0, h - 0.1, dd / 2, 'acm_vermelho', 0.004, name='faixa'))
A.append(box(w, 0.08, 0.02, 0, 0.04, dd / 2 - 0.04, 'metal_preto', 0.002, name='rodape'))
A.append(box(w + 0.04, 0.04, dd + 0.04, 0, h - 0.02, 0, 'granito_preto', 0.004, name='tampo'))
vw = 1.4
ex = -w / 2 + vw / 2 + 0.05
A.append(box(vw, 0.04, dd - 0.06, ex, h + 0.02, 0, 'inox', 0.004, name='estufa_base'))
A.append(box(vw, 0.02, dd - 0.06, ex, h + 0.42, 0, 'inox', 0.004, name='estufa_teto'))
A.append(box(vw - 0.04, 0.012, dd - 0.1, ex, h + 0.2, 0, 'inox', 0.003, name='estufa_prateleira'))
for s in (-1, 1):
    A.append(box(0.02, 0.42, dd - 0.06, ex + s * vw / 2, h + 0.21, 0, 'vidro', name='estufa_lateral'))
    A.append(box(0.024, 0.42, 0.02, ex + s * vw / 2, h + 0.21, -(dd - 0.06) / 2 + 0.01, 'inox', 0.003, name='estufa_coluna'))
A.append(box(vw, 0.03, 0.02, ex, h + 0.395, -(dd - 0.06) / 2 + 0.01, 'inox', 0.003, name='estufa_travessa'))
# porta-canudos de vidro
A.append(lathe_at([(0, 0), (0.035, 0), (0.035, 0.12), (0.032, 0.12), (0.032, 0.004), (0, 0.004)], 'vidro', w / 2 - 0.15, h, -0.1, n=20, name='porta_canudos'))
join(A, 'balcao_atendimento')

# ============================================================ PDV (0,9 × 1,0 × 0,62) + expositor de balas + display do cliente
w, h, dd = 0.9, 1.0, 0.62
P = [boxB(w, h - 0.04, dd - 0.05, 0, 0, -0.02, 'mdf_preto', 0.003, name='corpo')]
for i in range(int(w // 0.1)):
    P.append(box(0.08, h - 0.2, 0.02, -w / 2 + 0.05 + i * 0.1, (h - 0.2) / 2 + 0.1, dd / 2 - 0.01, 'madeira_balcao__v', 0.002, seg=1, name='ripa'))
P.append(box(w, 0.06, 0.03, 0, h - 0.1, dd / 2, 'acm_vermelho', 0.004, name='faixa'))
P.append(box(w + 0.04, 0.04, dd + 0.04, 0, h - 0.02, 0, 'granito_preto', 0.004, name='tampo'))
for r in range(3):   # expositor de balas: prateleiras com testeira e mãos-francesas
    y = 0.25 + r * 0.22
    P.append(box(w - 0.1, 0.01, 0.14, 0, y, dd / 2 + 0.08, 'metal_preto', 0.002, name='prateleira'))
    P.append(box(w - 0.1, 0.025, 0.004, 0, y + 0.012, dd / 2 + 0.15, 'metal_preto', name='testeira'))
    for s in (-1, 1):
        P.append(box(0.01, 0.06, 0.12, s * (w / 2 - 0.06), y - 0.03, dd / 2 + 0.07, 'metal_preto', 0.002, name='mao_francesa'))
P.append(cyl(0.015, 0.2, -0.25, h + 0.1, 0.05, 'metal_preto', n=14, name='haste_display'))
P.append(cyl(0.05, 0.008, -0.25, h + 0.004, 0.05, 'metal_preto', n=20, bevel=0.002, name='base_display'))
P.append(box(0.2, 0.08, 0.03, -0.25, h + 0.23, 0.05, 'plastico_preto', 0.008, name='display'))
for k in range(4):   # sacolas dobradas
    P.append(box(0.25, 0.008, 0.2, -0.28, h + 0.004 + k * 0.009, -0.2, 'plastico_branco', 0.002, seg=1, name='sacola'))
join(P, 'pdv')

# ============================================================ MOLDURA DO CARDÁPIO (2,6 × 0,7)
w, h = 2.6, 0.7
fr = box(w + 0.06, h + 0.06, 0.04, 0, h / 2, 0, 'metal_preto', 0.006, name='moldura')
cut(fr, [cutter_box(w, h, 0.02, 0, h / 2, 0.02)], 'interior_escuro')   # rebaixo da tela
join([fr], 'cardapio')

# ============================================================ REFRIGERADOR (0,78 × 2,05 × 0,75)
w, h, dd = 0.78, 2.05, 0.75
G = [box(w, h, 0.04, 0, h / 2, -dd / 2 + 0.02, 'metal_preto', 0.004, name='costas')]
for s in (-1, 1):
    G.append(box(0.04, h, dd, s * (w / 2 - 0.02), h / 2, 0, 'metal_preto', 0.004, name='lateral'))
G.append(box(w, 0.12, dd, 0, 0.06, 0, 'metal_preto', 0.004, name='base'))
grill = box(w - 0.1, 0.06, 0.01, 0, 0.06, dd / 2, 'metal_preto', 0.002, name='grelha_motor')
cut(grill, [cutter_box(0.02, 0.04, 0.03, -w / 2 + 0.09 + i * 0.04, 0.06, dd / 2) for i in range(16)], 'interior_escuro')
G.append(grill)
G.append(box(w, 0.2, dd, 0, h - 0.1, 0, 'metal_preto', 0.004, name='cabecote'))
G.append(box(w - 0.08, h - 0.34, 0.01, 0, (h - 0.34) / 2 + 0.12, -dd / 2 + 0.045, 'gel_fundo', name='fundo'))
shelves, sy0 = 5, 0.16
sdy = (h - 0.4) / shelves
for s in range(shelves):
    y = sy0 + s * sdy
    for i in range(9):
        G.append(cyl(0.0025, w - 0.09, 0, y, -dd / 2 + 0.08 + i * ((dd - 0.18) / 8), 'gel_arame', axis='x', n=6, name='arame'))
    for xx in (-w / 2 + 0.06, 0, w / 2 - 0.06):
        G.append(box(0.008, 0.008, dd - 0.12, xx, y - 0.004, -0.02, 'gel_arame', name='travessa'))
    G.append(box(w - 0.08, 0.03, 0.005, 0, y + 0.015, dd / 2 - 0.075, 'gel_etiqueta', name='porta_etiqueta'))
    for s2 in (-1, 1):   # suportes da prateleira nas cremalheiras
        G.append(box(0.012, 0.03, 0.03, s2 * (w / 2 - 0.045), y - 0.01, -dd / 2 + 0.08, 'gel_arame', 0.002, name='suporte'))
for s in (-1, 1):   # cremalheiras
    G.append(box(0.012, h - 0.36, 0.012, s * (w / 2 - 0.045), (h - 0.36) / 2 + 0.12, -dd / 2 + 0.07, 'aluminio', name='cremalheira'))
join(G, 'geladeira')
# porta (referencial do pivô: dobradiça em x = 0, z = 0)
doorW, doorH = w - 0.04, h - 0.34
D = []
for (x, y, ww, hh) in ((0.02, doorH / 2 + 0.13, 0.04, doorH), (doorW - 0.02, doorH / 2 + 0.13, 0.04, doorH), (doorW / 2, 0.15, doorW, 0.04), (doorW / 2, doorH + 0.11, doorW, 0.04)):
    D.append(box(ww, hh, 0.035, x, y, 0, 'metal_preto', 0.005, name='perfil'))
D.append(box(0.025, 0.9, 0.03, doorW - 0.06, 1.05, 0.04, 'aluminio', 0.006, name='puxador'))
for y in (0.4, 1.7):
    D.append(cyl(0.006, 0.03, doorW - 0.06, y - 0.4 + 0.65 if y < 1 else 1.47, 0.02, 'aluminio', axis='z', n=10, name='pe_puxador'))
for y in (0.2, doorH):   # dobradiças
    D.append(box(0.03, 0.05, 0.04, 0.0, y, -0.005, 'metal_preto', 0.004, name='dobradica'))
D.append(box(doorW - 0.08, 0.006, 0.006, doorW / 2, 0.17, 0.018, 'plastico_preto', name='vedacao'))
join(D, 'geladeira_porta')

# ============================================================ GÔNDOLA (2,0 × 1,8 × 0,45)
w, h, dd = 2.0, 1.8, 0.45
N = [boxB(w, h, 0.04, 0, 0, -dd / 2 + 0.02, 'metal_branco', 0.003, name='costas')]
for s in (-1, 1):
    lat = boxB(0.04, h, dd, s * (w / 2 - 0.02), 0, 0, 'metal_branco', 0.003, name='lateral')
    cut(lat, [cutter_box(0.05, 0.02, 0.006, s * (w / 2 - 0.02), 0.2 + i * 0.05, -dd / 2 + 0.06) for i in range(30)], 'interior_escuro')   # cremalheira furada
    N.append(lat)
N.append(boxB(w, 0.12, dd, 0, 0, 0, 'metal_branco', 0.003, name='base'))
N.append(box(w - 0.02, 0.1, 0.01, 0, 0.06, dd / 2 - 0.006, 'metal_preto', 0.002, name='rodape'))
n = 5
for s in range(n):
    y = 0.12 + s * ((h - 0.2) / n)
    N.append(box(w - 0.08, 0.02, dd - 0.05, 0, y, 0.01, 'metal_branco', 0.003, name='prateleira'))
    N.append(box(w - 0.08, 0.04, 0.008, 0, y + 0.01, dd / 2 - 0.028, 'metal_branco', 0.002, name='aba'))
    for s2 in (-1, 1):
        N.append(box(0.01, 0.05, dd - 0.1, s2 * (w / 2 - 0.045), y - 0.03, -0.01, 'metal_branco', 0.002, name='mao_francesa'))
join(N, 'gondola')

# ============================================================ MESA DO CAFÉ (0,7 × 0,75 × 0,7)
w, dd, h = 0.7, 0.7, 0.75
T = [box(w, 0.03, dd, 0, h - 0.015, 0, 'madeira_carvalho', 0.009, seg=3, name='tampo')]
for a in (math.pi / 4, -math.pi / 4):
    arm = box(0.52, 0.018, 0.035, 0, h - 0.04, 0, 'metal_preto', 0.004, name='aranha')
    rot_apply(arm, ry=a)
    T.append(arm)
T.append(cyl(0.07, 0.012, 0, h - 0.052, 0, 'metal_preto', n=28, bevel=0.002, name='flange'))
T.append(lathe([(0, 0.06), (0.05, 0.06), (0.05, 0.075), (0.038, 0.085), (0.038, h - 0.09), (0.046, h - 0.08), (0.046, h - 0.058), (0, h - 0.058)], 'metal_preto', n=32, name='coluna'))
for i in range(4):
    bm = bmesh.new()
    pts = [(0, -0.045), (0.3, -0.018)] + [((1 - t) ** 2 * 0.3 + 2 * (1 - t) * t * 0.318 + t * t * 0.3, (1 - t) ** 2 * -0.018 + t * t * 0.018) for t in [k / 8 for k in range(1, 8)]] + [(0.3, 0.018), (0, 0.045)]
    vb = [bm.verts.new(t2b(x, 0.022, z)) for (x, z) in pts]
    vt = [bm.verts.new(t2b(x, 0.052, z)) for (x, z) in pts]
    bm.faces.new(list(reversed(vb)))
    bm.faces.new(vt)
    for k in range(len(pts)):
        bm.faces.new((vb[k], vb[(k + 1) % len(pts)], vt[(k + 1) % len(pts)], vt[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('braco')
    bm.to_mesh(me)
    ob = bpy.data.objects.new('braco', me)
    bpy.context.scene.collection.objects.link(ob)
    finish(ob, 'metal_preto', 0.006, 2)
    rot_apply(ob, ry=i * math.pi / 2 + math.pi / 4)
    T.append(ob)
    a = i * math.pi / 2 + math.pi / 4
    T.append(cyl(0.02, 0.016, math.cos(a) * 0.3, 0.008, -math.sin(a) * 0.3, 'plastico_preto', n=14, r2=0.018, name='sapata'))
T.append(cyl(0.07, 0.05, 0, 0.05, 0, 'metal_preto', n=28, bevel=0.004, name='cubo'))
join(T, 'mesa_loja')

# ============================================================ PENDENTE (cúpula, canopla, cabo)
yP = 0.15
PD = [cyl(0.004, 0.8, 0, yP + 2.5, 0, 'metal_preto', n=8, name='cabo'),
      cyl(0.04, 0.02, 0, yP + 2.9 - 0.01, 0, 'metal_preto', n=20, bevel=0.003, name='canopla'),
      lathe([(0.06, yP + 2.13), (0.062, yP + 2.13), (0.17, yP + 1.93), (0.172, yP + 1.932), (0.168, yP + 1.934), (0.058, yP + 2.128)], 'metal_preto', n=40, name='cupula'),
      lathe([(0.059, yP + 2.125), (0.166, yP + 1.935), (0.164, yP + 1.937), (0.057, yP + 2.124)], 'pendente_interno', n=40, name='interior'),
      cyl(0.02, 0.04, 0, yP + 2.11, 0, 'metal_preto', n=16, name='soquete')]
join(PD, 'pendente')

# ============================================================ RELÓGIO (moldura)
rk = cyl(0.185, 0.025, 0, 0, -0.0025, 'metal_preto', axis='z', n=48, bevel=0.005, name='aro')   # não entra na parede
cut(rk, [cutter_cyl(0.17, 0.02, 0, 0, 0.01, axis='z', n=48)], 'interior_escuro')
join([rk, cyl(0.004, 0.004, 0, 0, 0.012, 'metal_preto', axis='z', n=12, name='eixo')], 'relogio')

# ============================================================ LIXEIRAS DE COLETA SELETIVA (4 × 0,3 × 0,62 × 0,3)
L = []
for i, m in enumerate(('lx_azul', 'lx_vermelho', 'lx_verde', 'lx_amarelo')):
    x = i * 0.32
    body = box(0.3, 0.62, 0.3, x, 0.31, 0, m, 0.03, seg=3, name='corpo')
    cut(body, [cutter_box(0.2, 0.025, 0.08, x, 0.55, 0.15)], 'interior_escuro')   # boca basculante vazada
    L.append(body)
    L.append(box(0.2, 0.02, 0.06, x, 0.55, 0.15, 'plastico_preto', 0.004, name='aba'))
    L.append(box(0.3, 0.012, 0.3, x, 0.616, 0, m, 0.005, name='tampa'))
join(L, 'lixeiras')

export_uv(OUT_GLB, OUT_BLEND)
