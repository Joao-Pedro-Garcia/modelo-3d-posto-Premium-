# Loja — etapa A: equipamentos (máquina de espresso, moedor, garrafa térmica, copo de café,
# porta-guardanapo, impressora de cupom, leitor de código, gaveta de dinheiro, maquininha,
# display de balas, cadeira do café e açucareiro). Mesmas medidas e referenciais de
# loja_equip.js / loja.js (frente = +Z, base em y = 0). Visores, LEDs, mostradores, papéis,
# animações e pacotinhos continuam no Three.js. Materiais "*_cor" recebem a cor de cada uso.
#   blender -b -P blender/loja_a.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'lj_inox': (0xc4c8cc, 0.92, 0.28), 'lj_cromo': (0xf2f4f6, 1, 0.06), 'lj_preto': (0x121314, 0.1, 0.5),
    'lj_preto_brilho': (0x0d0e10, 0, 0.2), 'lj_vermelho': (0xc8102e, 0, 0.3), 'lj_baquelite': (0x161616, 0, 0.35),
    'lj_acrilico': (0xffffff, 0, 0.04), 'lj_grao': (0x3a2112, 0, 0.65), 'lj_papel': (0xf7f6f1, 0, 0.92),
    'lj_kraft': (0xa7784a, 0, 0.95), 'lj_grade': (0x2a2c2f, 0.6, 0.5), 'lj_borracha': (0x0b0b0b, 0, 0.85),
    'lj_tecla': (0x2a2c30, 0, 0.55), 'louca_branca': (0xf8f8f6, 0, 0.08), 'ap_cor': (0x1a1a1a, 0.35, 0.28),
    'copo_cor': (0xffffff, 0, 0.6), 'tampa_cor': (0x3a2416, 0, 0.45), 'pos_cor': (0x1f2a36, 0, 0.42),
    'card_cor': (0x1e6ad8, 0, 0.8), 'metal_preto': (0x202224, 0.6, 0.45), 'madeira_carvalho': (0xb88d5e, 0, 0.6),
    'plastico_preto': (0x1a1a1a, 0, 0.5), 'sache_branco': (0xf2f2f2, 0, 0.6), 'sache_mostarda': (0xd8a35c, 0, 0.6),
    'lj_etiqueta': (0xf2f2f2, 0, 0.6), 'lj_amarelo': (0xf6c400, 0, 0.4), 'fk_vermelho': (0xc8102e, 0, 0.4),
    'fk_amarelo': (0xf6c400, 0, 0.4), 'fk_verde': (0x22a24a, 0, 0.4),
})


def moved(ob, x, y, z):
    for v in ob.data.vertices:
        v.co += t2b(x, y, z)
    return ob


def lathe_at(profile, m, x=0.0, y=0.0, z=0.0, n=24, name='torno'):
    return moved(lathe(profile, m, n=n, name=name), x, y, z)


# ============================================================ MÁQUINA DE ESPRESSO (2 grupos)
E = []
for sx in (-1, 1):
    for sz in (-1, 1):
        E.append(lathe_at([(0, 0), (0.024, 0), (0.024, 0.012), (0.016, 0.02), (0.016, 0.06), (0, 0.06)], 'lj_cromo', sx * 0.33, 0, sz * 0.21, n=20, name='pe'))
E.append(box(0.78, 0.05, 0.54, 0, 0.085, 0, 'lj_preto', 0.012, name='base'))
tray = box(0.72, 0.026, 0.2, 0, 0.107, 0.17, 'lj_inox', 0.006, name='bandeja')
cut(tray, [cutter_box(0.68, 0.02, 0.16, 0, 0.12, 0.17)], 'lj_grade')   # cuba da bandeja
E.append(tray)
for i in range(34):
    E.append(box(0.008, 0.002, 0.15, -0.33 + i * 0.02, 0.1205, 0.17, 'lj_grade', name='grelha'))
E.append(box(0.7, 0.25, 0.44, 0, 0.485, -0.05, 'lj_inox', 0.012, name='corpo_superior'))
for s in (-1, 1):
    E.append(box(0.035, 0.5, 0.5, s * 0.368, 0.36, -0.02, 'lj_vermelho', 0.014, seg=3, name='lateral'))
    E.append(box(0.002, 0.42, 0.002, s * 0.387, 0.36, 0.225, 'lj_cromo', name='friso'))
E.append(box(0.7, 0.035, 0.008, 0, 0.588, 0.174, 'lj_vermelho', 0.002, name='faixa'))
E.append(box(0.7, 0.012, 0.01, 0, 0.366, 0.172, 'lj_cromo', 0.002, name='friso_cromo'))
for x in (-0.11, 0.11):   # manômetros: caixa cromada com aro (mostrador e vidro no Three.js)
    ring = cyl(0.034, 0.02, x, 0.5, 0.178, 'lj_cromo', axis='z', n=32, bevel=0.003, name='manometro')
    cut(ring, [cutter_cyl(0.029, 0.02, x, 0.5, 0.19, axis='z', n=32)], 'lj_cromo')
    E.append(ring)
hz, hy = 0.28, 0.27
for hx in (-0.2, 0.2):
    E.append(box(0.09, 0.05, 0.12, hx, 0.345, 0.2, 'lj_cromo', 0.01, name='pescoco'))
    E.append(lathe_at([(0, 0.3), (0.046, 0.3), (0.05, 0.305), (0.054, 0.32), (0.06, 0.34), (0.064, 0.36), (0.03, 0.372), (0, 0.372)], 'lj_cromo', hx, 0, hz, n=32, name='sino'))
    E.append(lathe_at([(0, hy - 0.018), (0.036, hy - 0.018), (0.043, hy - 0.008), (0.047, hy + 0.012), (0.05, hy + 0.024), (0, hy + 0.024)], 'lj_cromo', hx, 0, hz, n=28, name='portafiltro'))
    for ex in (-1, 1):
        E.append(cyl(0.012, 0.008, hx + ex * 0.04, hy + 0.02, hz, 'lj_cromo', n=12, name='orelha'))
    E.append(box(0.03, 0.012, 0.018, hx, hy - 0.024, hz, 'lj_cromo', 0.003, name='bico'))
    for sx in (-1, 1):
        E.append(cyl(0.0045, 0.022, hx + sx * 0.011, hy - 0.04, hz, 'lj_cromo', n=12, r2=0.003, name='saida'))
    hd = [cyl(0.009, 0.05, 0, 0.025, 0, 'lj_cromo', n=14, r2=0.011, name='haste'),
          lathe_at([(0, 0), (0.014, 0), (0.017, 0.03), (0.018, 0.08), (0.016, 0.115), (0.012, 0.125), (0, 0.128)], 'lj_baquelite', 0, 0.05, 0, n=20, name='cabo')]
    for h_ in hd:
        rot_apply(h_, rx=math.pi / 2 - 0.18)
        moved(h_, hx, hy + 0.005, hz + 0.045)
        E.append(h_)
    E.append(box(0.12, 0.034, 0.006, hx, 0.42, 0.176, 'lj_preto', 0.004, name='teclado'))
    for k in range(4):
        E.append(box(0.022, 0.022, 0.006, hx - 0.042 + k * 0.028, 0.42, 0.18, 'lj_vermelho' if k == 3 else 'lj_tecla', 0.003, name='tecla'))
for s in (-1, 1):   # vaporizadores
    kx = s * 0.305
    kn = lathe([(0, 0), (0.022, 0), (0.024, 0.01), (0.02, 0.03), (0.012, 0.04), (0, 0.042)], 'lj_baquelite', n=20, name='manipulo')
    rot_apply(kn, rx=math.pi / 2)
    E.append(moved(kn, kx, 0.44, 0.175))
    E.append(lathe_at([(0, -0.014)] + [(0.014 * math.sin(math.pi * i / 8), -0.014 * math.cos(math.pi * i / 8)) for i in range(1, 8)] + [(0, 0.014)], 'lj_cromo', kx, 0.355, 0.2, n=16, name='junta'))
    E.append(tube([(kx, 0.355, 0.2), (kx + s * 0.01, 0.33, 0.22), (kx + s * 0.02, 0.24, 0.26), (kx + s * 0.022, 0.17, 0.275)], 0.0055, 'lj_cromo', name='vaporizador', sides=10))
    E.append(cyl(0.008, 0.02, kx + s * 0.022, 0.16, 0.275, 'lj_cromo', n=12, r2=0.006, name='ponteira'))
    gr = cyl(0.012, 0.03, 0, 0, 0, 'lj_borracha', n=14, name='luva')
    rot_apply(gr, rx=0.5)
    E.append(moved(gr, kx + s * 0.012, 0.3, 0.235))
kn = lathe([(0, 0), (0.018, 0), (0.02, 0.012), (0.012, 0.03), (0, 0.032)], 'lj_baquelite', n=18, name='manipulo_agua')
rot_apply(kn, rx=math.pi / 2)
E.append(moved(kn, 0, 0.43, 0.175))
E.append(tube([(0, 0.36, 0.19), (0, 0.33, 0.22), (0, 0.26, 0.235)], 0.006, 'lj_cromo', name='agua_quente', sides=10))
E.append(box(0.68, 0.012, 0.42, 0, 0.616, -0.05, 'lj_inox', 0.003, name='aquecedor'))
for i in range(16):
    E.append(box(0.03, 0.002, 0.36, -0.3 + i * 0.04, 0.623, -0.05, 'lj_grade', name='gradil'))
E.append(tube([(-0.34, 0.69, -0.26), (0.34, 0.69, -0.26), (0.34, 0.69, 0.16), (-0.34, 0.69, 0.16), (-0.34, 0.69, -0.26)], 0.006, 'lj_cromo', name='corrimao', res=2, sides=10, poly=True))
for sx in (-1, 1):
    for sz in (-0.26, 0.16):
        E.append(cyl(0.006, 0.07, sx * 0.34, 0.655, sz, 'lj_cromo', n=10, name='poste'))
for i in range(10):   # xícaras emborcadas sobre o aquecedor
    E.append(lathe_at([(0, 0.065), (0.024, 0.064), (0.033, 0.04), (0.036, 0.008), (0.037, 0), (0.033, 0.0), (0.03, 0.035), (0.02, 0.058), (0, 0.06)], 'louca_branca', -0.27 + (i % 5) * 0.135, 0.625, -0.17 + (i // 5) * 0.14, n=20, name='xicara'))
join(E, 'espresso')
join([box(0.7, 0.26, 0.32, 0, 0.24, -0.11, 'lj_inox', 0.01, name='corpo')], 'espresso_corpo')

# ============================================================ MOEDOR
G = [box(0.2, 0.05, 0.27, 0, 0.025, 0, 'lj_preto', 0.014, name='base'),
     box(0.12, 0.01, 0.1, 0, 0.055, 0.06, 'lj_grade', 0.004, name='grelha'),
     box(0.17, 0.3, 0.2, 0, 0.2, -0.03, 'lj_preto_brilho', 0.03, seg=4, name='corpo'),
     box(0.05, 0.01, 0.12, 0, 0.13, 0.1, 'lj_inox', 0.004, name='garfo'),
     box(0.05, 0.04, 0.06, 0, 0.3, 0.09, 'lj_inox', 0.01, name='bica'),
     cyl(0.012, 0.012, 0.086, 0.26, 0.02, 'lj_vermelho', axis='x', n=16, bevel=0.002, name='botao'),
     lathe([(0, 0.35), (0.08, 0.35), (0.082, 0.37), (0.075, 0.4), (0.06, 0.41), (0.035, 0.42), (0, 0.42)], 'lj_inox', n=32, name='colar'),
     cyl(0.04, 0.012, 0, 0.425, 0, 'lj_cromo', n=28, name='rosca'),
     lathe([(0.034, 0.43), (0.048, 0.45), (0.088, 0.58), (0.094, 0.6), (0.092, 0.6), (0.086, 0.58), (0.046, 0.45), (0.032, 0.43)], 'lj_acrilico', n=36, name='funil'),
     lathe([(0, 0.43), (0.032, 0.43), (0.044, 0.45), (0.078, 0.545), (0.04, 0.56), (0, 0.565)], 'lj_grao', n=28, name='graos'),
     lathe([(0, 0.6), (0.098, 0.598), (0.1, 0.608), (0.06, 0.62), (0.02, 0.624), (0.018, 0.636), (0, 0.638)], 'lj_preto', n=32, name='tampa')]
for s in (-1, 1):
    G.append(box(0.012, 0.035, 0.06, s * 0.045, 0.15, 0.11, 'lj_inox', 0.003, name='apoio'))
join(G, 'moedor')

# ============================================================ GARRAFA TÉRMICA (airpot)
A = [lathe([(0, 0), (0.066, 0), (0.072, 0.012), (0.074, 0.03), (0.074, 0.25), (0.07, 0.275), (0, 0.275)], 'ap_cor', n=32, name='corpo'),
     lathe([(0, 0.27), (0.068, 0.27), (0.07, 0.29), (0.06, 0.32), (0.035, 0.34), (0, 0.345)], 'lj_preto', n=28, name='cabeca'),
     box(0.06, 0.02, 0.08, 0, 0.35, -0.01, 'lj_preto', 0.008, name='bomba'),
     tube([(0, 0.31, 0.04), (0, 0.32, 0.085), (0, 0.29, 0.11)], 0.012, 'lj_preto', name='bico', sides=10),
     tube([(0, 0.29, -0.06), (0, 0.3, -0.12), (0, 0.18, -0.125), (0, 0.08, -0.09), (0, 0.06, -0.072)], 0.011, 'lj_preto', name='alca', sides=10),
     box(0.05, 0.03, 0.002, 0, 0.17, 0.075, 'lj_etiqueta', name='etiqueta')]
for k in range(3):   # anéis de pega no corpo
    A.append(cyl(0.0745, 0.004, 0, 0.06 + k * 0.085, 0, 'ap_cor', n=32, name='anel'))
join(A, 'garrafa_termica')

# ============================================================ COPO DE CAFÉ (papel + cinta + tampa)
C = [lathe([(0, 0), (0.029, 0), (0.03, 0.004), (0.042, 0.108), (0.0445, 0.11), (0.044, 0.113), (0.041, 0.111), (0.028, 0.006), (0, 0.006)], 'copo_cor', n=28, name='copo'),
     lathe([(0.0355, 0.03), (0.0395, 0.03), (0.0415, 0.085), (0.0375, 0.085)], 'lj_kraft', n=28, name='cinta'),
     lathe([(0, 0.12), (0.03, 0.121), (0.039, 0.126), (0.045, 0.124), (0.047, 0.117), (0.046, 0.111), (0.044, 0.111), (0, 0.111)], 'tampa_cor', n=28, name='tampa'),
     box(0.016, 0.004, 0.006, 0, 0.1255, 0.033, 'lj_borracha', 0.002, name='bocal')]
join(C, 'copo_cafe')

# ============================================================ PORTA-GUARDANAPO
N = []
for s in (-1, 1):
    bm = bmesh.new()
    pts = [(-0.04, 0), (0.04, 0), (0.04, 0.085)] + [((1 - t) ** 2 * 0.04 + t * t * -0.04, (1 - t) ** 2 * 0.085 + 2 * (1 - t) * t * 0.12 + t * t * 0.085) for t in [i / 10 for i in range(1, 10)]] + [(-0.04, 0.085)]
    xs = s * 0.07
    v0 = [bm.verts.new(t2b(xs - 0.0015, y, z)) for (z, y) in pts]
    v1 = [bm.verts.new(t2b(xs + 0.0015, y, z)) for (z, y) in pts]
    bm.faces.new(v0)
    bm.faces.new(list(reversed(v1)))
    for k in range(len(pts)):
        bm.faces.new((v0[k], v1[k], v1[(k + 1) % len(pts)], v0[(k + 1) % len(pts)]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('lateral')
    bm.to_mesh(me)
    ob = bpy.data.objects.new('lateral', me)
    bpy.context.scene.collection.objects.link(ob)
    N.append(finish(ob, 'lj_inox', 0.0008, 2))
N.append(box(0.15, 0.008, 0.085, 0, 0.004, 0, 'lj_inox', 0.003, name='base'))
for s in (-1, 1):
    N.append(box(0.14, 0.012, 0.002, 0, 0.06, s * 0.0405, 'lj_inox', name='trava'))
for i in range(6):
    N.append(box(0.136, 0.014, 0.074 - (i % 2) * 0.002, 0, 0.016 + i * 0.0145, 0, 'lj_papel', 0.002, seg=1, name='guardanapos'))
N.append(box(0.13, 0.002, 0.07, 0, 0.105, 0.003, 'lj_papel', name='folha'))
join(N, 'porta_guardanapo')

# ============================================================ IMPRESSORA DE CUPOM
R = [box(0.145, 0.1, 0.2, 0, 0.05, 0, 'lj_preto', 0.018, seg=3, name='corpo')]
lid = box(0.14, 0.025, 0.13, 0, 0, 0, 'lj_preto_brilho', 0.012, seg=3, name='tampa')
rot_apply(lid, rx=-0.06)
R.append(moved(lid, 0, 0.105, -0.03))
R.append(box(0.09, 0.004, 0.01, 0, 0.106, 0.04, 'lj_borracha', name='fenda'))
R.append(box(0.012, 0.008, 0.012, 0.045, 0.1, 0.08, 'lj_tecla', 0.003, name='botao'))
R.append(box(0.03, 0.03, 0.004, 0.0, 0.04, -0.1, 'lj_borracha', name='conector'))
join(R, 'impressora_cupom')

# ============================================================ LEITOR DE CÓDIGO (base + pistola + fio espiral)
L = [lathe([(0, 0), (0.05, 0), (0.052, 0.008), (0.03, 0.016), (0.012, 0.02), (0, 0.02)], 'lj_preto', n=28, name='base'),
     cyl(0.008, 0.11, 0, 0.07, 0, 'lj_preto', n=14, r2=0.01, name='haste')]
P = [box(0.07, 0.05, 0.1, 0, 0, 0, 'lj_preto_brilho', 0.018, seg=3, name='cabeca')]
grip = box(0.035, 0.11, 0.045, 0, 0, 0, 'lj_preto', 0.014, seg=3, name='empunhadura')
rot_apply(grip, rx=0.35)
P.append(moved(grip, 0, -0.06, -0.035))
P.append(box(0.015, 0.025, 0.012, 0, -0.03, -0.008, 'lj_amarelo', 0.004, name='gatilho'))
for p_ in P:
    rot_apply(p_, rx=-0.5)
    L.append(moved(p_, 0, 0.16, 0.01))
pts = []
for i in range(81):
    t = i / 80
    pts.append((0.04 + math.cos(t * 30) * 0.012, 0.012 + t * 0.002, -0.03 - t * 0.2 + math.sin(t * 30) * 0.012))
L.append(tube(pts, 0.0025, 'lj_preto', name='fio', res=2, sides=6))
join(L, 'leitor')

# ============================================================ GAVETA DE DINHEIRO
D = [box(0.41, 0.1, 0.42, 0, 0.05, 0, 'lj_preto', 0.006, name='caixa'),
     box(0.4, 0.085, 0.012, 0, 0.05, 0.214, 'lj_preto_brilho', 0.003, name='frente'),
     box(0.12, 0.012, 0.016, 0, 0.03, 0.222, 'lj_grade', 0.003, name='pega'),
     cyl(0.008, 0.006, 0.14, 0.07, 0.222, 'lj_cromo', axis='z', n=14, name='fechadura'),
     box(0.004, 0.06, 0.002, 0.14, 0.07, 0.2255, 'lj_borracha', name='chave')]
join(D, 'gaveta')

# ============================================================ MAQUININHA DE CARTÃO
T = [box(0.078, 0.026, 0.17, 0, 0.013, 0, 'pos_cor', 0.011, seg=3, name='corpo'),
     cyl(0.03, 0.078, 0, 0.026, -0.06, 'pos_cor', axis='x', n=24, name='bobina'),
     box(0.05, 0.002, 0.004, 0, 0.055, -0.075, 'lj_borracha', name='fenda'),
     box(0.045, 0.001, 0.02, 0, 0.058, -0.088, 'lj_papel', name='papel'),
     box(0.062, 0.002, 0.052, 0, 0.0262, -0.012, 'lj_borracha', 0.001, name='moldura_tela')]
for r in range(4):
    for k in range(3):
        T.append(box(0.016, 0.004, 0.01, -0.02 + k * 0.02, 0.027, 0.022 + r * 0.013, 'lj_tecla', 0.0018, seg=1, name='tecla'))
for k, m in enumerate(('fk_vermelho', 'fk_amarelo', 'fk_verde')):
    T.append(box(0.016, 0.004, 0.01, -0.02 + k * 0.02, 0.027, 0.074, m, 0.0018, seg=1, name='tecla_f'))
T.append(box(0.06, 0.004, 0.004, 0, 0.016, 0.086, 'lj_borracha', name='leitor_cartao'))
join(T, 'maquininha')

# ============================================================ DISPLAY DE BALAS (caixa de papelão)
W_, D_, H_ = 0.115, 0.1, 0.06
B = [box(W_, 0.004, D_, 0, 0.002, 0, 'card_cor', name='fundo')]
for s in (-1, 1):
    B.append(box(0.003, H_, D_, s * (W_ / 2 - 0.0015), H_ / 2, 0, 'card_cor', name='lado'))
B.append(box(W_, H_, 0.003, 0, H_ / 2, -D_ / 2 + 0.0015, 'card_cor', name='fundo_tras'))
B.append(box(W_, 0.085, 0.003, 0, H_ + 0.04, -D_ / 2 + 0.0015, 'card_cor', name='aba_alta'))
B.append(box(W_, 0.03, 0.003, 0, 0.015, D_ / 2 - 0.0015, 'card_cor', name='aba_frente'))
for s in (-1, 1):   # orelhas de dobra da aba traseira
    B.append(box(0.003, 0.02, 0.012, s * (W_ / 2 - 0.0015), H_ + 0.008, -D_ / 2 + 0.006, 'card_cor', name='orelha'))
join(B, 'display_balas')

# ============================================================ CADEIRA DO CAFÉ (tubo Ø22 + carvalho)
r_ = 0.011
F = []
for sx in (-1, 1):
    F.append(tube([(sx * 0.205, 0.012, 0.215), (sx * 0.2, 0.22, 0.205), (sx * 0.195, 0.44, 0.195)], r_, 'metal_preto', name='perna_frente', sides=10))
    F.append(tube([(sx * 0.205, 0.012, -0.225), (sx * 0.198, 0.22, -0.208), (sx * 0.195, 0.44, -0.195), (sx * 0.192, 0.62, -0.215), (sx * 0.188, 0.8, -0.25), (sx * 0.185, 0.875, -0.262)], r_, 'metal_preto', name='perna_tras', sides=10))
    F.append(tube([(sx * 0.2, 0.17, 0.205), (sx * 0.2, 0.17, -0.208)], r_, 'metal_preto', name='travessa', sides=10))
    F.append(cyl(0.0125, 0.012, sx * 0.205, 0.006, 0.215, 'plastico_preto', n=12, r2=0.011, name='sapata'))
    F.append(cyl(0.0125, 0.012, sx * 0.205, 0.006, -0.225, 'plastico_preto', n=12, r2=0.011, name='sapata'))
F.append(tube([(-0.2, 0.2, 0.205), (0.2, 0.2, 0.205)], r_, 'metal_preto', name='travessa_frente', sides=10))
F.append(tube([(-0.195, 0.435, 0.195), (0.195, 0.435, 0.195), (0.195, 0.435, -0.195), (-0.195, 0.435, -0.195), (-0.195, 0.435, 0.195)], r_, 'metal_preto', name='quadro', res=2, sides=10, poly=True))
for (yy, hh) in ((0.83, 0.075), (0.7, 0.06)):   # réguas curvas do encosto (R ≈ 0,55 m)
    sl = box(0.37, hh, 0.014, 0, yy, 0, 'madeira_carvalho', 0.003, name='regua')
    # subdivide só esta régua ao longo de X (bmesh) para poder curvá-la
    apply_all(sl)
    bm = bmesh.new()
    bm.from_mesh(sl.data)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.x - e.verts[1].co.x) > 0.05], cuts=12, use_grid_fill=True)
    bm.to_mesh(sl.data)
    bm.free()
    for v in sl.data.vertices:
        x = v.co.x
        v.co.y -= (x * x) / (2 * 0.55)   # Blender y = −z Three: curva para +z (como o Three.js)
    F.append(moved(sl, 0, 0, -0.258))
join(F, 'cadeira_cafe')
join([box(0.43, 0.022, 0.42, 0, 0.458, 0, 'madeira_carvalho', 0.009, seg=3, name='assento')], 'cadeira_cafe_assento')

# ============================================================ AÇUCAREIRO (madeira + sachês)
S = [box(0.14, 0.06, 0.08, 0, 0.03, 0, 'madeira_carvalho', 0.004, name='caixa')]
for i in range(6):
    S.append(box(0.012, 0.05, 0.035, -0.05 + i * 0.02, 0.075, 0, 'sache_branco' if i % 2 else 'sache_mostarda', 0.002, seg=1, name='sache'))
join(S, 'acucareiro')

export_uv(OUT_GLB, OUT_BLEND)
