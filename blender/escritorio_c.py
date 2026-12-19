# Escritório — etapa C: Sala de apoio, Arquivo e banheiro (bancada de trabalho, armário
# aéreo, multifuncional, rack de rede, pasta AZ, estantes e mesa do Arquivo, banheiro simples
# e vaso sanitário compartilhado). Mesmas medidas dos construtores Three.js
# (office.js, office_detail.js, furniture.js). LEDs, telas, etiquetas e papéis seguem no Three.js.
#   blender -b -P blender/escritorio_c.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'mdf_preto': (0x161616, 0, 0.45), 'mdf_preto_madeirado__v': (0x282624, 0, 0.5), 'madeira_mel': (0x94462a, 0, 0.5),
    'madeira_carvalho': (0xb88d5e, 0, 0.6), 'aluminio': (0xd7d9dc, 1, 0.35), 'vidro_jateado': (0xf2f4f4, 0, 0.6),
    'alu_quadro': (0xb9bcbf, 0.9, 0.3), 'cromo': (0xe8eaec, 1, 0.12), 'qe_branco': (0xeeeeea, 0, 0.35),
    'of_grafite': (0x1b1c1f, 0.05, 0.55), 'of_fosco': (0x111214, 0, 0.75), 'of_cinza_medio': (0x6e7174, 0, 0.45),
    'of_roda': (0x0c0c0d, 0, 0.8), 'of_metal_escuro': (0x2b2d31, 0.65, 0.32), 'papel_branco': (0xf8f8f4, 0, 0.9),
    'rk_preto': (0x16171a, 0.55, 0.45), 'rk_cinza': (0x3a3d42, 0.6, 0.4), 'rk_porta': (0x050505, 0, 0.6),
    'rk_vidro': (0x1a1d20, 0, 0.05), 'rk_switch': (0x2c2f34, 0.5, 0.4), 'rk_dvr': (0x111214, 0, 0.35),
    'cabo_azul': (0x2c64c8, 0, 0.5), 'cabo_cinza': (0x8a8d90, 0, 0.5), 'cabo_preto': (0x151515, 0, 0.5),
    'modem': (0xf2c200, 0, 0.4), 'fenda': (0x2a2c2e, 0, 0.7), 'az_cor': (0x1d3d7a, 0, 0.55),
    'louca_branca': (0xf8f8f6, 0, 0.08), 'plastico_branco': (0xeeeeea, 0, 0.35), 'granito_preto': (0x222222, 0, 0.2),
    'espelho': (0xdfe5e8, 1, 0.02), 'interior_escuro': (0x141516, 0, 0.8),
})


def boxB(w, h, d, x, y, z, m, bevel=0.0, seg=2, name='box'):
    return box(w, h, d, x, y + h / 2, z, m, bevel, seg, name)


def puxador(x, y, z, comp, vertical=False):
    P = [cyl(0.006, comp, x, y, z + 0.014, 'aluminio', axis='y' if vertical else 'x', n=12, name='puxador')]
    for d in (-comp / 2 + 0.012, comp / 2 - 0.012):
        P.append(cyl(0.004, 0.014, x + (0 if vertical else d), y + (d if vertical else 0), z + 0.007, 'aluminio', axis='z', n=10, name='pe_puxador'))
    return P


# ============================================================ BANCADA (4,0 × 0,75 × 0,7; 3 postos)
w, h, dd, pcs = 4.0, 0.75, 0.7, 3
B = [box(w, 0.03, dd, 0, h - 0.015, 0, 'mdf_preto', 0.004, name='tampo')]
for x in (-w / 2 + 0.015, w / 2 - 0.47):
    B.append(boxB(0.03, h - 0.03, dd - 0.02, x, 0, 0, 'mdf_preto', 0.002, name='lateral'))
B.append(boxB(w - 0.5, 0.3, 0.018, -0.25, h - 0.33, -dd / 2 + 0.08, 'mdf_preto', 0.002, name='saia'))
B.append(boxB(0.45, h - 0.03, dd - 0.04, w / 2 - 0.235, 0, 0, 'mdf_preto', 0.002, name='gaveteiro'))
for k in range(3):
    B.append(box(0.43, 0.21, 0.016, w / 2 - 0.235, 0.13 + k * 0.23, dd / 2 - 0.012, 'mdf_preto_madeirado__v', 0.002, name='frente'))
    B += puxador(w / 2 - 0.235, 0.215 + k * 0.23, dd / 2 - 0.012 - 0.002, 0.14)
for i in range(pcs):   # passa-cabos (anel com tampa)
    x = -w / 2 + (i + 0.6) * (w / (pcs + 0.4))
    B.append(cyl(0.03, 0.003, x, h + 0.001 - 0.0015, -dd / 2 + 0.07, 'of_fosco', n=24, bevel=0.001, name='passa_cabo'))
    B.append(cyl(0.022, 0.002, x, h + 0.0005, -dd / 2 + 0.07, 'of_roda', n=20, name='tampa_passa'))
# régua de tomadas sob o tampo
B.append(box(0.4, 0.04, 0.05, -0.5, h - 0.08, -dd / 2 + 0.1, 'qe_branco', 0.004, name='regua'))
for i in range(5):
    B.append(cyl(0.011, 0.003, -0.66 + i * 0.08, h - 0.08, -dd / 2 + 0.1 + 0.026, 'of_fosco', axis='z', n=14, name='tomada'))
join(B, 'bancada')

# ============================================================ ARMÁRIO AÉREO (4,0 × 0,75 × 0,38; 5 módulos)
w, h, dd = 4.0, 0.75, 0.38
n = max(2, round(w / 0.8))
mw, yUp = w / n, h * 0.42
C = [boxB(w, 0.018, dd, 0, 0, 0, 'mdf_preto', 0.002, name='fundo'), boxB(w, 0.018, dd, 0, h - 0.018, 0, 'mdf_preto', 0.002, name='topo'),
     box(w, h, 0.012, 0, h / 2, -dd / 2 + 0.006, 'mdf_preto', name='costas')]
for i in range(n + 1):
    C.append(box(0.018, h, dd, -w / 2 + i * mw + (0.009 if i == 0 else -0.009 if i == n else 0), h / 2, 0, 'mdf_preto', 0.002, name='divisoria'))
C.append(box(w, 0.018, dd - 0.02, 0, yUp, 0, 'mdf_preto', name='prateleira'))
fz = dd / 2 + 0.01
woodIdx = n // 2
for i in range(n):
    cx = -w / 2 + (i + 0.5) * mw
    C.append(box(mw - 0.006, h - yUp - 0.01, 0.018, cx, (yUp + h) / 2, fz, 'mdf_preto_madeirado__v', 0.002, name='basculante'))
    pf = box(mw - 0.02, 0.016, 0.022, cx, yUp + 0.012, fz + 0.006, 'aluminio', 0.003, name='perfil_puxador')
    cut(pf, [cutter_box(mw, 0.008, 0.012, cx, yUp + 0.012 - 0.004, fz + 0.012)], 'aluminio')   # canal de pega
    C.append(pf)
    for s in (-1, 1):
        lx, lw, lh = cx + s * mw / 4, mw / 2 - 0.006, yUp - 0.012
        if i == woodIdx:
            C.append(box(lw, lh, 0.018, lx, lh / 2 + 0.006, fz, 'madeira_mel', 0.002, name='folha_madeira'))
            C += puxador(lx - s * (lw / 2 - 0.03), lh * 0.55, fz + 0.002, 0.12, True)
        else:
            fr = box(lw, lh, 0.02, lx, lh / 2 + 0.006, fz, 'alu_quadro', 0.003, name='moldura')
            cut(fr, [cutter_box(lw - 0.044, lh - 0.044, 0.05, lx, lh / 2 + 0.006, fz)], 'alu_quadro')
            C.append(fr)
            C.append(box(lw - 0.04, lh - 0.04, 0.006, lx, lh / 2 + 0.006, fz - 0.002, 'vidro_jateado', name='vidro'))
        C.append(cyl(0.006, 0.03, lx + s * (lw / 2 - 0.01), 0.06, fz + 0.012, 'cromo', n=10, name='puxador_botao'))
join(C, 'armario_aereo')

# ============================================================ MULTIFUNCIONAL (0,60 × 1,15 × 0,62)
gw, gd = 0.6, 0.62
Mf = [box(gw, 0.5, gd, 0, 0.27, 0, 'of_grafite', 0.01, name='gabinete')]
for i in range(3):
    Mf.append(box(gw - 0.03, 0.14, 0.01, 0, 0.1 + i * 0.155, gd / 2 + 0.002, 'of_cinza_medio', 0.003, name='bandeja'))
    pg = box(0.16, 0.02, 0.02, 0, 0.15 + i * 0.155, gd / 2 + 0.012, 'of_grafite', 0.004, name='pega')
    cut(pg, [cutter_box(0.13, 0.01, 0.03, 0, 0.145 + i * 0.155, gd / 2 + 0.016)], 'of_fosco')
    Mf.append(pg)
    Mf.append(box(0.05, 0.014, 0.002, 0.2, 0.13 + i * 0.155, gd / 2 + 0.008, 'of_fosco', name='indicador'))
for sx in (-1, 1):
    for sz in (-1, 1):
        Mf.append(cyl(0.025, 0.02, sx * 0.25, 0.025, sz * 0.25, 'of_roda', axis='x', n=16, bevel=0.003, name='rodizio'))
        Mf.append(box(0.03, 0.012, 0.03, sx * 0.25, 0.04, sz * 0.25, 'of_metal_escuro', 0.003, name='garfo'))
corpo = box(gw, 0.42, gd, 0, 0.73, 0, 'of_grafite', 0.015, name='corpo')
cut(corpo, [cutter_box(gw - 0.1, 0.08, gd * 0.7, 0, 0.885, 0.05)], 'interior_escuro')   # vão da bandeja de saída
Mf.append(corpo)
Mf.append(box(gw - 0.04, 0.1, 0.012, 0, 0.6, gd / 2 + 0.002, 'of_cinza_medio', 0.003, name='porta_frontal'))
Mf.append(box(gw - 0.1, 0.012, 0.38, 0, 0.86, 0.0, 'of_fosco', 0.002, name='bandeja_saida'))
Mf.append(box(0.21, 0.004, 0.3, 0, 0.868, 0.02, 'papel_branco', name='papel'))
Mf.append(box(gw + 0.02, 0.07, gd + 0.02, 0, 1.0, 0, 'of_cinza_medio', 0.012, name='scanner'))
Mf.append(box(gw * 0.8, 0.09, gd * 0.55, 0, 1.08, -0.05, 'of_grafite', 0.02, name='adf'))
Mf.append(box(0.3, 0.008, 0.2, 0, 1.13, -0.05, 'papel_branco', name='papel_adf'))
for s in (-1, 1):
    Mf.append(box(0.006, 0.012, 0.16, s * 0.16, 1.135, -0.05, 'of_cinza_medio', name='guia'))
pnl = box(0.32, 0.03, 0.12, 0, 0, 0, 'of_grafite', 0.01, name='painel')
for k in range(6):
    b_ = cyl(0.006, 0.006, 0.11 + (k % 2) * 0.02, 0.016, -0.03 + (k // 2) * 0.025, 'of_cinza_medio', n=10, name='botao')
    pnl = join([pnl, b_], 'painel')
rot_apply(pnl, rx=0.5)
for v in pnl.data.vertices:
    v.co += t2b(0.12, 1.04, gd / 2 + 0.02)
Mf.append(pnl)
join(Mf, 'multifuncional')

# ============================================================ RACK DE PAREDE 6U (0,55 × 0,50 × 0,45)
W, H, D = 0.55, 0.5, 0.45
R = [box(W, 0.02, D, 0, 0.01, 0, 'rk_preto', 0.003, name='base'), box(W, 0.02, D, 0, H - 0.01, 0, 'rk_preto', 0.003, name='teto'),
     box(W, H, 0.015, 0, H / 2, -D / 2 + 0.0075, 'rk_preto', name='fundo')]
for sx in (-1, 1):
    lat = box(0.012, H - 0.04, D - 0.05, sx * (W / 2 - 0.006), H / 2, 0.01, 'rk_preto', 0.002, name='lateral')
    cut(lat, [cutter_box(0.03, 0.012, 0.22, sx * (W / 2 - 0.006), 0.12 + i * 0.05, 0.02) for i in range(6)], 'fenda')   # venezianas vazadas
    R.append(lat)
    for sz in (-1, 1):
        mt = box(0.03, H - 0.04, 0.02, sx * (W / 2 - 0.04), H / 2, sz * 0.15, 'rk_preto', 0.002, name='montante')
        cut(mt, [cutter_box(0.01, 0.01, 0.03, sx * (W / 2 - 0.04), 0.05 + k * 0.0445, sz * 0.15) for k in range(9)], 'fenda')   # furação 19"
        R.append(mt)
fz = 0.16
def eq(y, hh, m, name):
    R.append(box(0.48, hh, 0.28, 0, y, fz - 0.14, m, 0.002, name=name))
eq(0.43, 0.044, 'rk_cinza', 'patch_panel')
for p in range(24):
    R.append(box(0.012, 0.01, 0.004, -0.18 + (p % 12) * 0.032, 0.437 if p < 12 else 0.423, fz + 0.002, 'rk_porta', name='porta'))
R.append(box(0.4, 0.004, 0.002, 0, 0.4485, fz + 0.002, 'papel_branco', name='etiquetas'))
eq(0.37, 0.044, 'rk_preto', 'organizador')
for i in range(5):
    R.append(tube([(-0.18 + i * 0.09 + 0.014 * math.cos(a), 0.37 + 0.014 * math.sin(a), fz + 0.012) for a in [math.pi * k / 8 for k in range(9)]], 0.003, 'rk_cinza', name='argola', sides=6))
eq(0.31, 0.044, 'rk_switch', 'switch')
for p in range(24):
    R.append(box(0.013, 0.011, 0.004, -0.19 + (p % 12) * 0.03, 0.318 if p < 12 else 0.302, fz + 0.002, 'rk_porta', name='porta_sw'))
for i in range(9):   # patch cords
    x0, x1 = -0.18 + i * 0.032, -0.19 + i * 0.03
    R.append(tube([(x0, 0.423, fz + 0.006), (x0, 0.415, fz + 0.03), ((x0 + x1) / 2 + 0.01, 0.37, fz + 0.04), (x1, 0.33, fz + 0.03), (x1, 0.318, fz + 0.006)],
                  0.0028, 'cabo_cinza' if i % 4 == 3 else 'cabo_azul', name='patch_cord', sides=6))
R.append(box(0.48, 0.006, 0.34, 0, 0.205, 0.0, 'rk_cinza', name='bandeja'))
R.append(box(0.38, 0.055, 0.28, 0, 0.236, 0.0, 'rk_dvr', 0.006, name='dvr'))
R.append(box(0.12, 0.012, 0.002, 0.1, 0.236, 0.141, 'fenda', name='hd'))
R.append(box(0.46, 0.044, 0.06, 0, 0.06, 0.12, 'rk_preto', 0.003, name='regua'))
for i in range(8):
    R.append(cyl(0.011, 0.003, -0.18 + i * 0.05, 0.06, 0.151, 'of_fosco', axis='z', n=16, name='tomada'))
dz = D / 2 - 0.005
for (bw, bh, x, y) in ((W, 0.03, 0, 0.015), (W, 0.03, 0, H - 0.015), (0.03, H, -W / 2 + 0.015, H / 2), (0.03, H, W / 2 - 0.015, H / 2)):
    R.append(box(bw, bh, 0.018, x, y, dz, 'rk_preto', 0.002, name='porta_moldura'))
R.append(box(W - 0.06, H - 0.06, 0.004, 0, H / 2, dz + 0.002, 'rk_vidro', name='vidro'))
R.append(cyl(0.012, 0.015, W / 2 - 0.015, H / 2, dz + 0.012, 'cromo', axis='z', n=16, bevel=0.002, name='fechadura'))
R.append(box(0.16, 0.035, 0.12, 0.08, H + 0.018, 0.02, 'modem', 0.01, name='modem'))
for s in (-1, 1):
    R.append(cyl(0.006, 0.12, 0.08 + s * 0.06, H + 0.09, -0.03, 'cabo_preto', n=10, r2=0.005, name='antena'))
for i, m in enumerate(('cabo_azul', 'cabo_cinza', 'cabo_preto', 'cabo_azul')):
    R.append(tube([(0.18 + i * 0.012, 0.01, -0.12), (0.2 + i * 0.008, -0.08, -0.19), (0.21 + i * 0.006, -0.25, -0.205)], 0.004, m, name='cabo', sides=6))
R.append(box(0.06, 1.0, 0.03, 0.225, -0.75, -0.205, 'qe_branco', 0.004, name='canaleta'))
join(R, 'rack_rede')

# ============================================================ PASTA AZ (0,075 × 0,32 × 0,285; lombada +Z)
Z = []
w, h, d = 0.075, 0.32, 0.285
# leve (≈100 triângulos): há cerca de 150 pastas no escritório
for s in (-1, 1):
    Z.append(box(0.003, h, d, s * (w / 2 - 0.0015), h / 2, 0, 'az_cor', name='capa'))
Z.append(box(w - 0.006, h - 0.012, d - 0.012, 0, h / 2, -0.004, 'papel_branco', name='papel'))
Z.append(box(w, h, 0.006, 0, h / 2, d / 2 - 0.003, 'az_cor', 0.002, seg=1, name='lombada'))
Z.append(cyl(0.015, 0.002, 0, h * 0.2, d / 2 + 0.0005, 'cromo', axis='z', n=12, name='anel'))
Z.append(cyl(0.012, 0.003, 0, h * 0.2, d / 2 + 0.001, 'interior_escuro', axis='z', n=12, name='furo'))
join(Z, 'pasta_az')

# ============================================================ VASO SANITÁRIO (compartilhado)
V = []
bowl = lathe([(0, 0), (0.13, 0), (0.125, 0.06), (0.12, 0.18), (0.15, 0.3), (0.17, 0.36), (0.19, 0.4), (0.175, 0.405), (0.12, 0.35), (0.05, 0.25), (0, 0.24)], 'louca_branca', n=36, name='bacia')
for v in bowl.data.vertices:
    v.co.y *= 1.3   # Blender y = −z Three: alonga na profundidade como o Three.js (scale z 1,3)
V.append(bowl)
seat = lathe([(0.12, 0.405), (0.165, 0.405), (0.175, 0.415), (0.17, 0.425), (0.13, 0.428), (0.115, 0.418)], 'plastico_branco', n=36, name='assento')
for v in seat.data.vertices:
    v.co.y *= 1.3
V.append(seat)
ov = box(0.36, 0.017, 0.4, 0, 0, 0, 'plastico_branco', 0.006, name='tampa')
for v in ov.data.vertices:   # tampa oval
    x, zz = v.co.x, -v.co.y
    k = math.sqrt(max(0.0, 1 - (zz / 0.2) ** 2))
    v.co.x = x * k
rot_apply(ov, rx=-math.pi / 2)
for v in ov.data.vertices:
    v.co += t2b(0, 0.62, -0.27)
V.append(ov)
V.append(box(0.36, 0.03, 0.04, 0, 0.6, -0.25, 'plastico_branco', 0.01, name='caixa'))
for sx in (-0.12, 0.12):
    V.append(cyl(0.012, 0.04, sx, 0.425, -0.26, 'cromo', axis='x', n=14, name='dobradica'))
V.append(box(0.12, 0.12, 0.02, 0, 1.0, -0.33, 'cromo', 0.004, name='valvula'))
V.append(cyl(0.025, 0.02, 0, 1.0, -0.31, 'cromo', axis='z', n=20, bevel=0.003, name='botao'))
V.append(cyl(0.07, 0.1, 0.35, 0.7, -0.2, 'plastico_branco', axis='x', n=24, bevel=0.004, name='papeleira'))
V.append(cyl(0.05, 0.096, 0.35, 0.69, -0.2, 'papel_branco', axis='x', n=24, name='rolo'))
join(V, 'vaso')

# ============================================================ BANHEIRO SIMPLES (pia com gabinete, espelho, prateleira)
# referencial: L(x, z) = (x − 9,9 ; z + 16,6), x0 = 8, z0 = −18
sx, sz = 8 + 1.5 - 9.9, -18 + 0.3 + 16.6
W_ = [boxB(0.7, 0.8, 0.45, sx, 0, sz, 'mdf_preto', 0.003, name='gabinete')]
for s in (-1, 1):
    W_.append(box(0.34, 0.74, 0.012, sx + s * 0.175, 0.41, sz + 0.231, 'mdf_preto', 0.002, name='porta'))
    W_ += puxador(sx + s * 0.03, 0.6, sz + 0.231, 0.12, True)
W_.append(box(0.72, 0.04, 0.47, sx, 0.82, sz, 'granito_preto', 0.004, name='tampo'))
W_.append(lathe([(0, 0.84), (0.14, 0.84), (0.16, 0.88), (0.18, 0.96), (0.17, 0.962), (0.15, 0.9), (0.03, 0.86), (0, 0.86)], 'louca_branca', n=32, name='cuba'))
for v in W_[-1].data.vertices:
    v.co += t2b(sx, 0, sz)
W_.append(tube([(sx, 0.84, sz - 0.2), (sx, 1.05, sz - 0.2), (sx, 1.05, sz - 0.08)], 0.012, 'cromo', name='torneira', sides=10))
W_.append(cyl(0.02, 0.03, sx, 0.855, sz - 0.2, 'cromo', n=16, name='base_torneira'))
W_.append(box(0.75, 0.6, 0.01, sx, 1.45, -18 + 0.08 + 16.6, 'espelho', name='espelho'))
W_.append(box(0.8, 0.03, 0.2, sx, 1.8, -18 + 0.18 + 16.6, 'mdf_preto', 0.003, name='prateleira'))
join(W_, 'wc_simples_moveis')

# ============================================================ ARQUIVO: estantes (2,9 m) e mesa com braço
sw = (15 - 11.8) - 0.3
E = []
for s in range(4):
    E.append(boxB(sw, 0.025, 0.36, 0, 0.05 + s * 0.5, 0, 'mdf_preto', 0.002, name='prateleira'))
for c in range(5):
    E.append(boxB(0.025, 1.6, 0.36, -sw / 2 + c * (sw / 4), 0, 0, 'mdf_preto', 0.002, name='montante'))
join(E, 'arquivo_estantes')
Ms = [boxB(0.7, 0.03, 1.2, 0, 0.72, 0, 'madeira_carvalho', 0.003, name='tampo')]
for s in (-1, 1):
    Ms.append(boxB(0.66, 0.72, 0.025, 0, 0, s * 0.58, 'mdf_preto', 0.002, name='painel'))
Ms.append(cyl(0.012, 0.35, 0.3, 0.92, 0, 'of_metal_escuro', n=14, name='coluna_braco'))
Ms.append(cyl(0.03, 0.03, 0.3, 0.765, 0, 'of_metal_escuro', n=16, bevel=0.004, name='grampo'))
Ms.append(tube([(0.3, 1.08, 0), (0.15, 1.1, 0.05), (0.05, 1.05, 0.05)], 0.012, 'of_metal_escuro', name='braco', sides=10))
for p_ in ((0.225, 1.095, 0.025), (0.1, 1.08, 0.05)):
    Ms.append(cyl(0.016, 0.03, p_[0], p_[1], p_[2], 'of_fosco', n=14, name='articulacao'))
join(Ms, 'mesa_arquivo')

export_uv(OUT_GLB, OUT_BLEND)
