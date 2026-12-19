# Cobertura (peça 3): luminária de sobrepor e grelha de ventilação do forro.
# Mesmas medidas do construtor Three.js (forecourt.js → cobertura()). Origem = ponto no
# plano do forro (y = 0 é a face de baixo da cobertura; as peças ficam abaixo dele).
# O forro de lâminas continua com textura no Three.js (lâminas reais de 10 cm a 5 m de
# altura gerariam moiré cintilante ao mover a câmera).
#   blender -b -P blender/cobertura.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'lum_corpo': (0xbfc2c5, 0.4, 0.4),      # alumínio pintado
    'lum_difusor': (0xffffff, 0, 0.35),     # difusor leitoso (emissivo no Three.js)
    'grelha_aleta': (0x5f6266, 0.6, 0.45),
})

# ------------------------------------------------------------------ luminária (envelope 0,66 × 0,66, y −0,0335…0)
L = []
corpo = box(0.66, 0.028, 0.66, 0, -0.014, 0, 'lum_corpo', 0.008, seg=3, name='corpo')
# rebaixo do difusor com friso de sombra (6 mm) em volta
cut(corpo, [cutter_box(0.585, 0.01, 0.585, 0, -0.028, 0)])
L.append(corpo)
# moldura de alumínio do difusor (anel) e difusor leitoso levemente abaulado
aro = box(0.575, 0.004, 0.575, 0, -0.0275, 0, 'lum_corpo', 0.0015, name='aro')
cut(aro, [cutter_box(0.545, 0.02, 0.545, 0, -0.0275, 0)], 'lum_corpo')
L.append(aro)
L.append(box(0.56, 0.006, 0.56, 0, -0.0305, 0, 'lum_difusor', 0.0025, seg=2, name='difusor'))
# parafusos de fixação nos cantos e sensor de presença/fotocélula
for sx in (-1, 1):
    for sz in (-1, 1):
        L.append(cyl(0.006, 0.002, sx * 0.305, -0.029, sz * 0.305, 'metal_cinza', n=12, bevel=0.0006, name='parafuso'))
L.append(cyl(0.008, 0.003, 0.305, -0.0295, 0, 'plastico_preto', n=16, bevel=0.001, name='sensor'))
lum = join(L, 'luminaria')

# ------------------------------------------------------------------ grelha (envelope 0,90 × 0,30, y −0,038…0)
G = []
moldura = box(0.9, 0.03, 0.3, 0, -0.015, 0, 'metal_cinza', 0.006, name='moldura')
cut(moldura, [cutter_box(0.84, 0.05, 0.24, 0, -0.015, 0)], 'metal_cinza')
G.append(moldura)
G.append(box(0.84, 0.004, 0.24, 0, -0.002, 0, 'interior_escuro', name='fundo'))
for k in range(11):  # aletas inclinadas dentro do vão (não pendem abaixo da moldura)
    a = box(0.836, 0.002, 0.022, 0, -0.016, -0.11 + k * 0.022, 'grelha_aleta', name='aleta')
    a.rotation_euler = (-0.6, 0, 0)
    bpy.context.view_layer.objects.active = a
    bpy.ops.object.select_all(action='DESELECT')
    a.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    G.append(a)
gre = join(G, 'grelha')

export(OUT_GLB, OUT_BLEND)
