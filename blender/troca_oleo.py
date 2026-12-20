# Troca de Óleo (foto 01) — peças refeitas pelo padrão de qualidade, mesmos volumes do modelo antigo:
#   roupeiro  — armário de aço 3 colunas × 4 portas (1,22 × 1,98 × 0,48 m): corpo dobrado com
#               rodapé recuado, portas com venezianas estampadas de verdade (furos), porta-etiqueta,
#               puxador concha, porta-cadeado e dobradiças; origem como no Three (coluna 0 em x = 0)
#   tambor    — tambor de 200 L (Ø 0,58 × 0,88 m): frisos de rolamento, bordas enroladas, tampa
#               com bujões rosqueados; origem no centro da base
#   galao     — bombona de óleo 20 L (0,28 × 0,40 × 0,18 m): alça vazada moldada no corpo, bocal com
#               tampa rosqueada e lacre, rebaixo do rótulo na frente (+z)
#   coletor   — coletor de óleo usado sobre rodízios (Ø 0,60 × 1,90 m): tanque, visor de nível,
#               funil com grelha, haste telescópica, alça e mangueira de dreno
#   blender -b -P blender/troca_oleo.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'aco_cinza': (0x9ea3a8, 0.45, 0.42), 'aco_corpo': (0x8f949a, 0.5, 0.5), 'interior_escuro': (0x141516, 0, 0.8),
    'aluminio': (0xc9cdd1, 0.9, 0.35), 'inox': (0xeceef0, 1, 0.45), 'metal_preto': (0x202224, 0.6, 0.45),
    'tambor_preto': (0x161616, 0.4, 0.45), 'galao_amarelo': (0xe8c14a, 0, 0.5), 'galao_azul': (0x1d5fb8, 0, 0.4),
    'plastico_preto': (0x1a1a1a, 0, 0.5), 'coletor_amarelo': (0xd7a31a, 0.3, 0.4), 'borracha': (0x151515, 0, 0.8),
    'metal_cinza': (0x8c9096, 0.5, 0.5), 'visor': (0xe8eef2, 0, 0.05),
})

# ============================================================ ROUPEIRO (3 × 4)
R = []
corpo = box(1.22, 1.9, 0.48, 0.4, 1.03, 0, 'aco_corpo', 0.006, name='corpo')
cut(corpo, [cutter_box(1.16, 1.84, 0.1, 0.4, 1.03, 0.25)], 'interior_escuro')   # vão frontal (as portas fecham por cima)
R.append(corpo)
R.append(box(1.14, 0.08, 0.42, 0.4, 0.04, -0.02, 'aco_corpo', 0.004, name='rodape'))   # rodapé recuado
for c in range(3):
    for r in range(4):
        x, y = c * 0.4, 0.25 + r * 0.48
        porta = box(0.38, 0.46, 0.02, x, y, 0.25, 'aco_cinza', 0.006, name='porta')
        cut(porta, [cutter_box(0.11, 0.008, 0.05, x, y + 0.15 - v * 0.022, 0.25) for v in range(4)] +
                   [cutter_box(0.11, 0.008, 0.05, x, y - 0.13 - v * 0.022, 0.25) for v in range(3)], 'interior_escuro')
        R.append(porta)
        for v in range(4):   # aba estampada sobre cada rasgo (veneziana)
            R.append(box(0.112, 0.004, 0.008, x, y + 0.155 - v * 0.022, 0.263, 'aco_cinza', 0.0015, name='aba'))
        R.append(box(0.07, 0.03, 0.003, x, y + 0.19, 0.2615, 'aluminio', 0.001, name='etiqueta'))
        R.append(box(0.024, 0.07, 0.014, x + 0.14, y - 0.05, 0.267, 'metal_preto', 0.005, seg=2, name='puxador'))
        R.append(box(0.012, 0.03, 0.02, x + 0.14, y - 0.1, 0.27, 'inox', 0.002, name='cadeado'))
        for dy in (-0.17, 0.17):
            R.append(cyl(0.006, 0.05, x - 0.188, y + dy, 0.262, 'inox', n=10, name='dobradica'))
join(R, 'roupeiro')

# ============================================================ TAMBOR 200 L
TR, TH = 0.29, 0.88
prof = [(0, 0.004), (TR - 0.012, 0.004), (TR - 0.004, 0.0), (TR + 0.004, 0.006), (TR + 0.004, 0.02), (TR - 0.002, 0.03)]
for yc in (0.3, 0.6):   # frisos de rolamento
    prof += [(TR - 0.002, yc - 0.022), (TR + 0.006, yc - 0.008), (TR + 0.006, yc + 0.008), (TR - 0.002, yc + 0.022)]
prof += [(TR - 0.002, TH - 0.03), (TR + 0.004, TH - 0.02), (TR + 0.004, TH - 0.006), (TR - 0.004, TH), (TR - 0.012, TH - 0.004), (0, TH - 0.004)]
T = [lathe(prof, 'tambor_preto', n=48, name='casco')]
for bx, bz, rr in ((0.18, 0.0, 0.032), (-0.16, 0.05, 0.022)):
    T.append(cyl(rr, 0.016, bx, TH + 0.004, bz, 'metal_cinza', n=8, bevel=0.002, name='bujao'))
    T.append(cyl(rr * 0.55, 0.006, bx, TH + 0.014, bz, 'metal_preto', n=6, name='sextavado'))
join(T, 'tambor')

# ============================================================ GALÃO 20 L (bombona)
GW, GH, GD = 0.28, 0.34, 0.18
gal = box(GW, GH, GD, 0, GH / 2, 0, 'galao_amarelo', 0.03, seg=4, name='corpo')
# alça moldada: rasgo passante no ombro traseiro
cut(gal, [cutter_box(0.11, 0.045, 0.3, -0.05, GH - 0.05, 0)], 'galao_amarelo')
G = [gal]
G.append(box(0.15, 0.025, 0.05, -0.05, GH + 0.01, 0, 'galao_amarelo', 0.012, seg=3, name='alca'))
G.append(cyl(0.022, 0.03, 0.08, GH + 0.015, 0, 'galao_amarelo', n=20, bevel=0.003, name='bocal'))
G.append(cyl(0.027, 0.022, 0.08, GH + 0.04, 0, 'plastico_preto', n=24, bevel=0.003, name='tampa'))
G.append(cyl(0.029, 0.004, 0.08, GH + 0.027, 0, 'plastico_preto', n=24, name='lacre'))
# rebaixo do rótulo (1 mm) na frente
lab = cutter_box(0.18, 0.15, 0.004, 0, 0.17, GD / 2)
cut(gal, [lab], 'galao_amarelo')
join(G, 'galao')

# ============================================================ COLETOR DE ÓLEO USADO
C = []
C.append(lathe([(0, 0.2), (0.24, 0.2), (0.27, 0.24), (0.3, 0.32), (0.3, 0.8), (0.27, 0.88), (0.2, 0.92), (0.035, 0.93), (0, 0.93)], 'coletor_amarelo', n=40, name='tanque'))
C.append(box(0.03, 0.42, 0.012, 0.0, 0.56, 0.296, 'visor', 0.004, name='visor'))   # visor de nível
C.append(cyl(0.024, 0.86, 0, 1.36, 0, 'metal_cinza', n=14, name='haste'))
C.append(cyl(0.03, 0.06, 0, 0.96, 0, 'metal_preto', n=14, bevel=0.004, name='trava'))
funil = lathe([(0.035, 1.72), (0.06, 1.74), (0.44, 1.86), (0.45, 1.9), (0.43, 1.9), (0.058, 1.755), (0.035, 1.75)], 'coletor_amarelo', n=40, name='funil')
C.append(funil)
for k in range(8):   # grelha do funil
    a = math.pi * k / 8
    g = box(0.84, 0.008, 0.008, 0, 1.86, 0, 'metal_preto', name='grelha')
    rot_apply(g, ry=a)
    for v in g.data.vertices: v.co += t2b(0, 0, 0)
    C.append(g)
C.append(tube([(0.25, 0.85, 0.0), (0.35, 0.95, 0.0), (0.42, 1.05, 0.0)], 0.012, 'metal_preto', name='alca'))
C.append(tube([(-0.28, 0.25, 0.0), (-0.36, 0.2, 0.08), (-0.38, 0.1, 0.2), (-0.3, 0.04, 0.28)], 0.016, 'borracha', name='dreno'))
for k in range(4):   # rodízios giratórios
    a = math.pi / 4 + k * math.pi / 2
    x, z = math.cos(a) * 0.24, math.sin(a) * 0.24
    C.append(box(0.05, 0.04, 0.05, x, 0.18, z, 'metal_cinza', 0.004, name='garfo'))
    C.append(cyl(0.05, 0.03, x, 0.05, z, 'borracha', axis='x', n=20, bevel=0.006, name='roda'))
join(C, 'coletor')

export(OUT_GLB, OUT_BLEND)
