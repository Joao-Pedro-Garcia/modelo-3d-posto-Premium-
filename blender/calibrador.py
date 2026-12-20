# Calibrador de pneus de coluna ao lado do totem (foto do proprietário de 19/12 + fotos 06/09).
# Coluna branca de chapa com cabeçote envidraçado: visor LCD, teclas − / OK / +, porta de
# inspeção com fechadura, venezianas, sapata chumbada, gancho lateral com mangueira espiral e
# bico de calibrar de latão. Medidas ESTIMADAS pela foto (≈ 0,46 × 2,0 × 0,32 m).
# Origem: centro da sapata, no topo da base zebrada (y = 0). Frente em +z (face da pista).
#   blender -b -P blender/calibrador.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'cal_branco': (0xeeeeea, 0.2, 0.38), 'cal_cinza': (0x9a9ea2, 0.5, 0.45), 'interior_escuro': (0x141516, 0, 0.8),
    'cal_vidro': (0x20262b, 0, 0.05), 'cal_lcd': (0x0d1a10, 0, 0.3), 'tecla_verm': (0xc8102e, 0, 0.4),
    'tecla_verde': (0x1e8a3a, 0, 0.4), 'tecla_amar': (0xf2b900, 0, 0.4), 'plastico_preto': (0x1a1a1a, 0, 0.5),
    'mangueira_preta': (0x121212, 0, 0.55), 'latao': (0xc9a453, 1, 0.32), 'inox': (0xeceef0, 1, 0.45),
    'borracha': (0x151515, 0, 0.8), 'painel_cinza': (0x3a3d40, 0.2, 0.5),
})
C = []
# sapata e chumbadores
C.append(box(0.44, 0.012, 0.34, 0, 0.006, 0, 'cal_cinza', 0.003, name='sapata'))
for sx in (-0.18, 0.18):
    for sz in (-0.13, 0.13):
        C.append(cyl(0.011, 0.012, sx, 0.018, sz, 'inox', n=6, bevel=0.002, name='porca'))
        C.append(cyl(0.006, 0.02, sx, 0.026, sz, 'inox', n=8, name='chumbador'))
# coluna (gabinete) com porta de inspeção recortada e venezianas
col = box(0.38, 1.5, 0.26, 0, 0.012 + 0.75, 0, 'cal_branco', 0.012, seg=3, name='coluna')
# cortes em lotes sem sobreposição entre cortadores (o booleano exato some com a malha se eles se cruzam)
cut(col, [cutter_box(0.296, 0.003, 0.01, 0, y, 0.13) for y in (0.16, 1.32)], 'interior_escuro')          # fresta da porta
cut(col, [cutter_box(0.003, 1.15, 0.01, sx, 0.74, 0.13) for sx in (-0.15, 0.15)], 'interior_escuro')
cut(col, [cutter_box(0.2, 0.007, 0.03, 0, 0.26 + k * 0.022, 0.13) for k in range(6)], 'interior_escuro')   # venezianas
for sx in (-1, 1):
    cut(col, [cutter_box(0.03, 0.007, 0.2, sx * 0.19, 0.3 + k * 0.022, 0) for k in range(5)], 'interior_escuro')
C.append(col)
C.append(cyl(0.011, 0.012, 0.11, 1.05, 0.134, 'inox', axis='z', n=16, bevel=0.002, name='fechadura'))
C.append(box(0.004, 0.008, 0.002, 0.11, 1.05, 0.1405, 'interior_escuro', 0, name='fenda_chave'))
for y in (0.3, 1.2):
    C.append(cyl(0.007, 0.06, -0.152, y, 0.133, 'inox', n=10, name='dobradica'))
# cabeçote: caixa arredondada, mais larga, com visor envidraçado na frente
YH = 1.512
cab = box(0.46, 0.46, 0.32, 0, YH + 0.23, 0, 'cal_branco', 0.03, seg=4, name='cabecote')
cut(cab, [cutter_box(0.36, 0.3, 0.04, 0, YH + 0.25, 0.16)], 'painel_cinza')                # nicho do painel
C.append(cab)
C.append(box(0.37, 0.31, 0.006, 0, YH + 0.25, 0.152, 'cal_vidro', 0.002, name='vidro'))      # acrílico fumê
C.append(box(0.2, 0.08, 0.004, 0, YH + 0.33, 0.144, 'cal_lcd', 0.001, name='lcd'))
for k, m in enumerate(('tecla_verm', 'tecla_amar', 'tecla_verde')):
    C.append(cyl(0.022, 0.012, -0.08 + k * 0.08, YH + 0.18, 0.144, m, axis='z', n=24, bevel=0.003, name='tecla'))
# pingadeira no topo do cabeçote
C.append(box(0.48, 0.012, 0.34, 0, YH + 0.466, 0, 'cal_cinza', 0.004, name='tampa'))
# gancho lateral e mangueira espiral pendurada: no lado −x (no totem, o lado de fora; o +x encosta no totem)
SX = -1
hx = SX * 0.19
C.append(box(0.012, 0.06, 0.06, hx + SX * 0.006, 1.32, 0, 'cal_cinza', 0.003, name='base_gancho'))
C.append(tube([(hx + SX * 0.01, 1.32, 0), (hx + SX * 0.06, 1.33, 0), (hx + SX * 0.07, 1.37, 0)], 0.007, 'inox', name='gancho', poly=True))
C.append(tube([(SX * 0.2, YH + 0.06, -0.08), (SX * 0.245, YH + 0.04, -0.08), (SX * 0.262, YH - 0.03, -0.07), (SX * 0.258, 1.38, -0.03), (SX * 0.25, 1.34, 0.0)],
              0.009, 'mangueira_preta', name='mangueira_saida'))
pts = []
turns, R = 6, 0.07
for i in range(turns * 16 + 1):
    a = i / 16 * 2 * math.pi
    pts.append((hx + SX * 0.06 + 0.012 * math.sin(a), 1.33 - i * 0.0062, 0.0 + R * math.cos(a) - R))
C.append(tube(pts, 0.0075, 'mangueira_preta', name='espiral', res=1, sides=8, poly=True))
end = pts[-1]
C.append(tube([end, (end[0], end[1] - 0.06, end[2] + 0.02)], 0.0075, 'mangueira_preta', name='ponta', poly=True))
by = end[1] - 0.06
C.append(cyl(0.011, 0.05, end[0], by - 0.025, end[2] + 0.02, 'latao', n=16, bevel=0.002, name='bico'))
C.append(cyl(0.015, 0.03, end[0], by - 0.065, end[2] + 0.02, 'borracha', n=16, bevel=0.003, name='ponteira'))
join(C, 'calibrador')

for ob in bpy.data.objects:
    tris_report(ob)
export(OUT_GLB, OUT_BLEND)
