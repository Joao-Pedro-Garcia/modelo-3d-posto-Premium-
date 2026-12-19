# Escritório — etapa D: Diretoria / Administração (TV do CFTV com painel e DVR, persiana,
# mesas do diretor, cadeira de visitante, palmeira em vaso alto, frigobar com copos, armário
# espelhado, estante com TV e livros, lambri, sofá, janela alta, banheiro da Diretoria).
# Mesmas medidas e mesmos sorteios (geradores) dos construtores Three.js. Telas, LEDs, lâminas
# da persiana e decorações transparentes continuam no Three.js.
#   blender -b -P blender/escritorio_d.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'madeira_tabaco': (0x5b3d2a, 0, 0.5), 'madeira_tabaco__v': (0x5b3d2a, 0, 0.5), 'madeira_cafe': (0x4a3022, 0, 0.4),
    'madeira_cafe__v': (0x4a3022, 0, 0.4), 'aluminio': (0xd7d9dc, 1, 0.35), 'of_grafite': (0x1b1c1f, 0.05, 0.55),
    'of_fosco': (0x111214, 0, 0.75), 'of_metal_escuro': (0x2b2d31, 0.65, 0.32), 'of_roda': (0x0c0c0d, 0, 0.8),
    'of_cinza_medio': (0x6e7174, 0, 0.45), 'of_cinza_claro': (0xc9cbcc, 0, 0.5), 'of_papel': (0xf6f6f2, 0, 0.9),
    'cromo': (0xe8eaec, 1, 0.12), 'couro_preto': (0x141416, 0, 0.55), 'couro_azul': (0x1a2234, 0, 0.5),
    'plastico_branco': (0xeeeeea, 0, 0.35), 'verde_copo': (0x8ed43a, 0, 0.25), 'madeira_laca': (0x3a261a, 0, 0.22),
    'espelho': (0xdfe5e8, 1, 0.02), 'vidro_fume': (0x30363a, 0.1, 0.04), 'granito_preto': (0x222222, 0, 0.2),
    'ceramica_vaso': (0x7a4a2a, 0, 0.6), 'terra': (0x3a2a1c, 0, 1.0), 'tronco': (0x6a5236, 0, 0.9),
    'folha_planta': (0x3f7f2e, 0, 0.6), 'louca_preta': (0x0a0a0b, 0, 0.08), 'bancada_branca': (0xefeeea, 0, 0.25),
    'louca_branca': (0xf8f8f6, 0, 0.08), 'tapete_vermelho': (0xa0141c, 0, 1.0), 'inox': (0xeceef0, 1, 0.55),
    'livro0': (0x7a2b1d, 0, 0.7), 'livro1': (0x22303f, 0, 0.7), 'livro2': (0xc9b98f, 0, 0.7), 'livro3': (0x2d5131, 0, 0.7),
    'livro4': (0x8a8478, 0, 0.7), 'papel_livro': (0xefe8d6, 0, 0.9), 'controle': (0x111214, 0, 0.45), 'fk_vermelho': (0xc8102e, 0, 0.4), 'botao_cinza': (0x6e7174, 0, 0.5), 'dec1': (0xd8d4cc, 0, 0.3), 'dec2': (0x6a4b33, 0, 0.35), 'cordao': (0xeeeeee, 0, 0.6),
    'metal_preto': (0x202224, 0.6, 0.45), 'interior_escuro': (0x141516, 0, 0.8), 'folha_wc': (0x2f5d2a, 0, 0.8),
})


def boxB(w, h, d, x, y, z, m, bevel=0.0, seg=2, name='box'):
    return box(w, h, d, x, y + h / 2, z, m, bevel, seg, name)


def puxador(x, y, z, comp, vertical=False):
    P = [cyl(0.006, comp, x, y, z + 0.014, 'aluminio', axis='y' if vertical else 'x', n=12, name='puxador')]
    for d in (-comp / 2 + 0.012, comp / 2 - 0.012):
        P.append(cyl(0.004, 0.014, x + (0 if vertical else d), y + (d if vertical else 0), z + 0.007, 'aluminio', axis='z', n=10, name='pe_puxador'))
    return P


def moved(ob, x, y, z):
    for v in ob.data.vertices:
        v.co += t2b(x, y, z)
    return ob


class LCG:   # rng(seed) de office.js
    def __init__(self, seed):
        self.x = seed & 0xffffffff
    def __call__(self):
        self.x = (self.x * 1664525 + 1013904223) & 0xffffffff
        return self.x / 4294967296


# ============================================================ TV DO CFTV (painel de madeira + nicho com DVR)
T = [box(1.05, 2.5, 0.025, 0, 1.45, 0.012, 'madeira_tabaco__v', 0.003, name='painel')]
for i in range(1, 5):   # juntas verticais do painel ripado
    T.append(box(0.004, 2.48, 0.002, -0.525 + i * 0.21, 1.45, 0.0245, 'interior_escuro', name='junta'))
T.append(box(1.0, 0.6, 0.05, 0, 1.75, 0.06, 'of_grafite', 0.01, name='tv'))
T.append(box(0.98, 0.57, 0.002, 0, 1.752, 0.0845, 'of_fosco', name='moldura_tela'))   # frente em 0,0855: atrás da tela (0,087)
T.append(box(0.4, 0.3, 0.035, 0, 1.75, 0.02, 'of_metal_escuro', 0.004, name='suporte'))
for y in (1.15, 0.9):
    T.append(box(0.7, 0.02, 0.4, 0, y, 0.2, 'madeira_tabaco', 0.003, name='prateleira'))
for s in (-1, 1):
    T.append(box(0.02, 0.27, 0.4, s * 0.34, 1.025, 0.2, 'madeira_tabaco__v', 0.003, name='lateral'))
dvr = box(0.44, 0.06, 0.3, 0, 0.94, 0.2, 'of_fosco', 0.004, name='dvr')
cut(dvr, [cutter_box(0.02, 0.004, 0.2, -0.22 + i * 0.03, 0.97, 0.2) for i in range(6)], 'interior_escuro')   # ventilação do topo
T.append(dvr)
T.append(box(0.12, 0.012, 0.002, 0.12, 0.94, 0.351, 'interior_escuro', name='gaveta_hd'))
for i in range(3):
    T.append(cyl(0.005, 0.003, 0.16 + i * 0.015, 0.93, 0.351, 'of_cinza_medio', axis='z', n=10, name='botao'))
for s in (-1, 1):
    T.append(cyl(0.012, 0.01, s * 0.18, 0.913, 0.3, 'of_roda', n=12, name='pe_dvr'))
join(T, 'tv_cftv')

# ============================================================ PERSIANA (5,6 × 2,3; y0 0,35) — cabeçote, régua, cordões, bastão
w, h, y0 = 5.6, 2.3, 0.35
P_ = [box(w + 0.04, 0.05, 0.05, w / 2, y0 + h + 0.03, 0, 'aluminio', 0.006, name='cabecote')]
for x in (-0.014, w + 0.014):
    P_.append(box(0.012, 0.05, 0.05, x, y0 + h + 0.03, 0, 'of_cinza_claro', 0.004, name='tampa_ponta'))
P_.append(box(w, 0.02, 0.03, w / 2, y0 - 0.01, 0, 'aluminio', 0.005, name='regua'))
for x in (0.4, w / 2, w - 0.4):
    P_.append(cyl(0.0018, h, x, y0 + h / 2, 0.01, 'cordao', n=6, name='escada'))
    P_.append(cyl(0.0018, h, x, y0 + h / 2, -0.01, 'cordao', n=6, name='escada'))
P_.append(cyl(0.005, 1.2, w - 0.15, y0 + h - 0.6, 0.018, 'cordao', n=8, name='bastao'))
P_.append(cyl(0.007, 0.04, w - 0.15, y0 + h - 1.22, 0.018, 'of_cinza_claro', n=10, name='ponteira'))
join(P_, 'persiana')

# ============================================================ MESAS DO DIRETOR (1,9 × 0,76 × 0,85 e 1,6 × 0,76 × 0,80)
def mesa_dir(w, h, dd, name):
    M_ = [boxB(w, 0.05, dd, 0, h - 0.05, 0, 'madeira_cafe', 0.006, seg=3, name='tampo')]
    for s in (-1, 1):
        M_.append(boxB(0.05, h - 0.05, dd, s * (w / 2 - 0.025), 0, 0, 'madeira_cafe__v', 0.004, name='lateral'))
        M_.append(boxB(0.05, 0.012, dd - 0.02, s * (w / 2 - 0.025), 0, 0, 'of_roda', 0.002, name='sapata'))
    M_.append(boxB(w - 0.1, 0.5, 0.025, 0, h - 0.55, -dd / 2 + 0.06, 'madeira_cafe__v', 0.003, name='painel_frontal'))
    M_.append(boxB(0.42, h - 0.05, dd - 0.1, -w / 2 + 0.26, 0, 0, 'madeira_cafe', 0.003, name='gaveteiro'))
    for i in range(3):
        M_.append(box(0.4, 0.19, 0.008, -w / 2 + 0.26, 0.05 + i * 0.2 + 0.095, (dd - 0.1) / 2 + 0.004, 'madeira_cafe__v', 0.0015, name='frente'))
        M_ += puxador(-w / 2 + 0.26, 0.15 + i * 0.2, (dd - 0.1) / 2 + 0.008 - 0.012, 0.2)
    M_.append(cyl(0.03, 0.003, w / 2 - 0.25, h - 0.0005, -dd / 2 + 0.08, 'of_fosco', n=20, name='passa_cabo'))
    return join(M_, name)

mesa_dir(1.9, 0.76, 0.85, 'mesa_dir_190')
md160 = mesa_dir(1.6, 0.76, 0.8, 'mesa_dir_160')
# controle remoto da TV (estimado: não aparece nas fotos) sobre a mesa 1,6 m
R_ = [box(0.045, 0.016, 0.17, 0.55, 0.76 + 0.008, 0.15, 'controle', 0.006, seg=3, name='controle')]
for r_ in range(6):
    for c_ in range(3):
        R_.append(cyl(0.004, 0.003, 0.55 + (c_ - 1) * 0.012, 0.76 + 0.0165, 0.15 - 0.05 + r_ * 0.014, 'botao_cinza', n=8, name='tecla'))
R_.append(cyl(0.006, 0.003, 0.55, 0.76 + 0.0165, 0.15 - 0.068, 'fk_vermelho', n=10, name='liga'))
join([md160] + R_, 'mesa_dir_160')

# ============================================================ CADEIRA DE VISITANTE (estrutura em S cromada + couro)
C = []
seat = box(0.5, 0.08, 0.5, 0, 0.47, 0, 'couro_preto', 0.03, seg=4, name='assento')
C.append(seat)
back = box(0.48, 0.52, 0.07, 0, 0, 0, 'couro_preto', 0.03, seg=4, name='encosto')
rot_apply(back, rx=-0.12)
moved(back, 0, 0.78, -0.23)
C.append(back)
for k in range(1, 4):
    st = box(0.44, 0.003, 0.004, 0, -0.26 + k * 0.13, 0.036, 'of_fosco', name='costura')
    rot_apply(st, rx=-0.12)
    moved(st, 0, 0.78, -0.23)
    C.append(st)
for s in (-1, 1):
    C.append(tube([(s * 0.22, 0.012, 0.25), (s * 0.22, 0.012, 0.0), (s * 0.22, 0.012, -0.2), (s * 0.22, 0.2, -0.205), (s * 0.22, 0.42, -0.2), (s * 0.22, 0.43, 0.0), (s * 0.22, 0.43, 0.2)], 0.012, 'cromo', name='trenó', res=6, sides=12))
    sled = C[-1]
    for v in sled.data.vertices:   # a curva Bézier passa um pouco abaixo do piso nas dobras: apoia no chão
        if v.co.z < 0.0:
            v.co.z = 0.0
    for z in (0.2, -0.15):
        C.append(box(0.03, 0.006, 0.05, s * 0.22, 0.003, z, 'of_roda', 0.002, name='deslizador'))
    C.append(box(0.04, 0.01, 0.3, s * 0.2, 0.43, 0.02, 'of_metal_escuro', 0.002, name='fixacao'))
join(C, 'cadeira_visitante')

# ============================================================ PALMEIRA (dracena) EM VASO ALTO (h 0,75)
h = 0.75
V = [lathe([(0, 0), (0.16, 0), (0.24, 0.25), (0.25, h * 0.7), (0.19, h), (0.17, h), (0.16, h - 0.04), (0, h - 0.04)], 'ceramica_vaso', n=40, name='vaso')]
V.append(cyl(0.2, 0.02, 0, h - 0.03, 0, 'terra', n=32, name='terra'))
seed = [1]
def r():
    seed[0] = (seed[0] * 9301 + 49297) % 233280
    return seed[0] / 233280
for s in range(3):
    sh = 0.7 + r() * 0.8
    sx, sz = (r() - 0.5) * 0.18, (r() - 0.5) * 0.18
    V.append(cyl(0.015, sh, sx, h + sh / 2, sz, 'tronco', n=8, r2=0.012, name='haste'))
    for k in range(3):   # anéis do tronco
        V.append(cyl(0.017, 0.006, sx, h + sh * (0.25 + k * 0.25), sz, 'tronco', n=8, name='anel'))
    for i in range(14):
        rx_, ry_ = -0.4 - r() * 1.0, (i / 14) * math.pi * 2 + r()
        # folha lanceolada com nervura: 8 segmentos, largura em seno, curvatura para baixo
        bm = bmesh.new()
        rows = []
        for j in range(9):
            t = j / 8
            yy = t * 0.55
            half = 0.03 * math.sin(math.pi * yy / 0.55 + 0.1)
            zz = -(yy / 0.55) ** 2 * 0.18
            rows.append([bm.verts.new((-half, -zz, yy)), bm.verts.new((0, -zz - 0.004, yy)), bm.verts.new((half, -zz, yy))])
        for a_, b_ in zip(rows, rows[1:]):
            bm.faces.new((a_[0], a_[1], b_[1], b_[0]))
            bm.faces.new((a_[1], a_[2], b_[2], b_[1]))
        me = bpy.data.meshes.new('folha')
        bm.to_mesh(me)
        lf = bpy.data.objects.new('folha', me)
        bpy.context.scene.collection.objects.link(lf)
        finish(lf, 'folha_planta', 0, smooth_angle=80)
        # orientação YXZ como no Three.js: primeiro gira em Y, depois em X
        lf.rotation_mode = 'XYZ'
        rot_apply(lf, rx=rx_)
        rot_apply(lf, ry=ry_)
        moved(lf, sx, h + sh, sz)
        V.append(lf)
join(V, 'vaso_planta')

# ============================================================ FRIGOBAR COM COPOS
F = [box(0.5, 0.85, 0.52, 0, 0.425, 0, 'plastico_branco', 0.025, seg=3, name='corpo')]
F.append(box(0.48, 0.004, 0.004, 0, 0.62, 0.262, 'of_cinza_medio', name='junta_porta'))
F.append(box(0.025, 0.22, 0.03, 0.2, 0.5, 0.27, 'of_cinza_medio', 0.008, name='puxador'))
F.append(box(0.46, 0.02, 0.46, 0, 0.86, 0, 'of_cinza_claro', 0.004, name='tampo'))
for s in (-1, 1):
    F.append(box(0.03, 0.02, 0.03, s * 0.2, 0.01, 0.2, 'of_roda', 0.004, name='pe'))
    F.append(cyl(0.008, 0.04, -0.235, 0.62 + s * 0.15, 0.255, 'of_cinza_medio', n=10, name='dobradica'))
for i in range(2):
    cup = lathe([(0, 0), (0.039, 0), (0.052, 0.11), (0.048, 0.11), (0.035, 0.0044), (0, 0.0044)], 'verde_copo', n=28, name='copo')
    moved(cup, -0.12 + i * 0.13, 0.87, 0.05)
    F.append(cup)
F.append(box(0.18, 0.02, 0.12, 0.12, 0.88, -0.08, 'of_fosco', 0.01, name='bandeja'))
join(F, 'frigobar')

# ============================================================ ARMÁRIO ESPELHADO (0,9 × 2,4 × 0,5)
w, h, dd = 0.9, 2.4, 0.5
A = [boxB(w, h, dd, 0, 0, 0, 'madeira_cafe__v', 0.004, name='corpo')]
A.append(box(w * 0.48, h - 0.1, 0.012, -w * 0.25, h / 2, dd / 2 + 0.006, 'madeira_laca', 0.003, name='porta_laca'))
fr = box(w * 0.48, h - 0.1, 0.012, w * 0.25, h / 2, dd / 2 + 0.006, 'madeira_laca', 0.003, name='porta_espelho')
cut(fr, [cutter_box(w * 0.48 - 0.04, h - 0.14, 0.004, w * 0.25, h / 2, dd / 2 + 0.011)], 'madeira_laca')
A.append(fr)
A.append(box(w * 0.48 - 0.04, h - 0.14, 0.003, w * 0.25, h / 2, dd / 2 + 0.0105, 'espelho', name='espelho'))
for s in (-1, 1):
    A += puxador(s * 0.03, h * 0.48, dd / 2 + 0.006, 0.5, True)
A.append(boxB(w - 0.04, 0.05, dd - 0.04, 0, 0, 0, 'of_fosco', 0.003, name='rodape'))
join(A, 'armario_espelho')

def livro(bw, bh, bd, x, y, z, capa):
    """Livro em pé (lombada para +Z): capas, miolo de papel recuado e lombada arredondada."""
    t = 0.0025
    B = [box(t, bh, bd - 0.004, x - bw / 2 + t / 2, y + bh / 2, z - 0.002, capa, 0.0008, seg=1, name='capa'),
         box(t, bh, bd - 0.004, x + bw / 2 - t / 2, y + bh / 2, z - 0.002, capa, 0.0008, seg=1, name='capa'),
         box(bw - 2 * t, bh - 0.006, bd - 0.01, x, y + bh / 2, z - 0.006, 'papel_livro', name='miolo')]
    lb = cyl(bw / 2, bh, x, y + bh / 2, z + bd / 2 - bw / 2, capa, n=12, name='lombada')
    B.append(lb)
    return B


# ============================================================ ESTANTE COM TV (w 2,8; nichos, livros, decoração, armário baixo)
w, y0 = 2.8, 1.15
E = []
tv = box(1.0, 0.58, 0.05, -w / 2 + 0.55, y0 + 0.45, 0.06, 'of_grafite', 0.008, name='tv')
E.append(tv)
E.append(box(0.97, 0.55, 0.002, -w / 2 + 0.55, y0 + 0.45, 0.0855, 'of_fosco', name='tela'))
sx, sw = -w / 2 + 1.2, w - 1.2
for rr in range(3):
    E.append(box(sw, 0.025, 0.3, sx + sw / 2, y0 + rr * 0.42, 0.15, 'madeira_cafe', 0.003, name='prateleira'))
for c in range(3):
    E.append(box(0.025, 0.84, 0.3, sx + c * (sw / 2), y0 + 0.42, 0.15, 'madeira_cafe__v', 0.003, name='montante'))
R = LCG(5)
for rr in range(2):
    for k in range(7):
        if R() < 0.3:
            continue
        bw, bh = 0.03 + R() * 0.03, 0.2 + R() * 0.1
        E += livro(bw, bh, 0.2, sx + 0.06 + k * 0.07 + (sw / 2 if rr else 0), y0 + 0.013 + rr * 0.42, 0.16, 'livro%d' % ((k + rr) % 5))
E.append(moved(lathe([(0, -0.06)] + [(0.06 * math.sin(math.pi * i / 10), -0.06 * math.cos(math.pi * i / 10)) for i in range(1, 10)] + [(0, 0.06)], 'dec1', n=24, name='esfera'), sx + sw - 0.25, y0 + 0.07, 0.15))
E.append(moved(lathe([(0, 0), (0.05, 0), (0.06, 0.1), (0.03, 0.2), (0.025, 0.2), (0, 0.19)], 'dec2', n=24, name='vaso'), sx + sw - 0.3, y0 + 0.43, 0.15))
E.append(boxB(w, 0.4, 0.35, 0, y0 - 0.5, 0.175, 'madeira_cafe', 0.004, name='armario_baixo'))
for i in range(4):   # portas do armário baixo com fresta e puxador cava (embutido, sem avançar)
    E.append(box(w / 4 - 0.006, 0.38, 0.008, -w / 2 + (i + 0.5) * w / 4, y0 - 0.3, 0.346, 'madeira_cafe__v', 0.0015, name='porta'))
    E.append(box(0.12, 0.01, 0.004, -w / 2 + (i + 0.5) * w / 4, y0 - 0.12, 0.348, 'aluminio', name='puxador_cava'))
join(E, 'estante_tv')

# ============================================================ LAMBRI (2,35 × 2,6)
w, h = 2.35, 2.6
n = round(w / 0.6)
L = []
for i in range(n):
    L.append(box(w / n - 0.008, h, 0.02, -w / 2 + (i + 0.5) * (w / n), h / 2, 0.01, 'madeira_tabaco__v', 0.003, name='regua'))
L.append(box(w, 0.04, 0.04, 0, h + 0.02, 0.02, 'madeira_tabaco', 0.008, seg=3, name='moldura'))
L.append(box(w, 0.08, 0.012, 0, 0.04, 0.026, 'madeira_tabaco', 0.003, name='rodape'))
join(L, 'lambri')

# ============================================================ SOFÁ (w 1,9; couro azul-marinho)
w = 1.9
S = [box(w, 0.22, 0.8, 0, 0.25, 0, 'couro_azul', 0.06, seg=4, name='base')]
for s in (-0.5, 0.5):
    S.append(box(w / 2 - 0.12, 0.16, 0.62, s * (w / 2 - 0.1), 0.43, 0.05, 'couro_azul', 0.07, seg=5, name='almofada'))
S.append(box(w, 0.5, 0.2, 0, 0.6, -0.3, 'couro_azul', 0.07, seg=5, name='encosto'))
for s in (-0.5, 0.5):   # gomos do encosto
    S.append(box(0.004, 0.4, 0.004, s * 0.32, 0.62, -0.199, 'interior_escuro', name='costura'))
for s in (-1, 1):
    S.append(box(0.18, 0.55, 0.8, s * (w / 2 - 0.09), 0.42, 0, 'couro_azul', 0.07, seg=5, name='braco'))
for sx in (-1, 1):
    for sz in (-1, 1):
        S.append(cyl(0.02, 0.12, sx * (w / 2 - 0.1), 0.06, sz * 0.32, 'metal_preto', n=14, r2=0.015, name='pe'))
join(S, 'sofa')

# ============================================================ JANELA ALTA (1,0 × 0,9; y0 1,45)
w, h, y0, t = 1.0, 0.9, 1.45, 0.04
J = []
for (x, y, ww, hh) in ((0, y0, w, t), (0, y0 + h, w, t), (-w / 2, y0 + h / 2, t, h), (w / 2, y0 + h / 2, t, h), (0, y0 + h / 2, t * 0.6, h)):
    J.append(box(ww, hh, 0.06, x, y, 0, 'metal_preto', 0.004, name='perfil'))
for s in (-1, 1):   # baguetes de vedação junto ao vidro
    J.append(box(w / 2 - t, 0.008, 0.012, s * w / 4, y0 + t / 2 + 0.004, 0.012, 'of_fosco', name='baguete'))
J.append(box(w, h, 0.008, 0, y0 + h / 2, 0, 'vidro_fume', name='vidro'))
J.append(box(w + 0.1, 0.03, 0.2, 0, y0 - 0.02, 0.06, 'granito_preto', 0.004, name='peitoril'))
J.append(box(0.012, 0.06, 0.012, 0.0, y0 + h / 2, 0.035, 'of_fosco', 0.002, name='fecho'))
join(J, 'janela_alta')

# ============================================================ BANHEIRO DA DIRETORIA (pos 13,95 / −8,6; x0 12,9 · x1 15 · z0 −9,8 · z1 −7,4)
lp = 'louca_preta'
def lofty(sections, mname, n=32, name='lofty'):
    bm = bmesh.new()
    rings = []
    for (yy, rx, rz, x0, z0, e) in sections:
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            ca, sa = math.cos(a), math.sin(a)
            ring.append(bm.verts.new(t2b(x0 + rx * math.copysign(abs(ca) ** (2 / e), ca), yy, z0 + rz * math.copysign(abs(sa) ** (2 / e), sa))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(n):
            bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return finish(ob, mname, 0, smooth_angle=60)
VS = [lofty([(0, 0.12, 0.17, 0, 0.02, 2.6), (0.18, 0.15, 0.2, 0, 0.0, 2.4), (0.36, 0.19, 0.25, 0, 0.0, 2.2), (0.4, 0.185, 0.245, 0, 0, 2.2)], lp, n=36, name='bacia'),
      lofty([(0.405, 0.18, 0.24, 0, 0, 2.2), (0.425, 0.18, 0.24, 0, 0, 2.2)], lp, n=36, name='assento'),
      box(0.38, 0.38, 0.17, 0, 0.6, -0.27, lp, 0.03, seg=3, name='caixa'),
      cyl(0.025, 0.012, 0, 0.795, -0.27, 'cromo', n=20, bevel=0.002, name='botao')]
join(VS, 'wc_dir_vaso')
bw = min(1.4, -7.4 - -9.8 - 0.3)
BC = [boxB(0.5, 0.12, bw, 0, 0.8, 0, 'bancada_branca', 0.006, seg=3, name='bancada')]
BC.append(lathe([(0, 0.922), (0.17, 0.92), (0.2, 1.04), (0.19, 1.045), (0.16, 0.932), (0, 0.932)], lp, n=40, name='cuba'))
BC.append(tube([(0.2, 0.92, 0), (0.2, 1.2, 0), (0.12, 1.22, 0), (0.08, 1.15, 0)], 0.012, 'cromo', name='torneira', sides=12))
BC.append(cyl(0.022, 0.02, 0.2, 0.93, 0, 'cromo', n=18, name='base_torneira'))
BC.append(box(0.012, 0.9, bw - 0.1, 0.245, 1.55, 0, 'espelho', name='espelho'))
BC.append(box(0.03, 0.95, bw - 0.05, 0.255, 1.55, 0, 'madeira_laca', 0.004, name='moldura'))
for i in range(2):
    BC.append(cyl(0.055, 0.1, 0.05, 0.91, -bw / 2 + 0.1 + i * 0.13, 'of_papel', n=24, name='rolo'))
    BC.append(cyl(0.02, 0.102, 0.05, 0.91, -bw / 2 + 0.1 + i * 0.13, 'of_cinza_claro', n=12, name='tubete'))
BC.append(box(0.28, 0.02, 0.18, 0.05, 0.87, bw / 2 - 0.2, 'of_fosco', 0.008, name='bandeja'))
BC.append(lathe([(0, 0.26), (0.07, 0.26), (0.06, 0.38), (0.055, 0.38), (0.065, 0.27), (0, 0.27)], 'louca_branca', n=28, name='vaso_planta'))
for i in range(14):
    lf = box(0.09, 0.004, 0.035, math.cos(i) * 0.06, 0.42 + (i % 3) * 0.04, math.sin(i * 1.7) * 0.06, 'folha_wc', 0.002, name='folha')
    rot_apply(lf, rz=0.4 + (i % 4) * 0.2)
    rot_apply(lf, ry=i * 0.9)
    BC.append(lf)
join(BC, 'wc_dir_bancada')

export_uv(OUT_GLB, OUT_BLEND)
