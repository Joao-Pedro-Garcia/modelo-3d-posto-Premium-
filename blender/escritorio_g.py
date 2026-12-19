# Escritório — etapa G: detalhes do dia a dia que faltavam (vídeos …1165/…1167):
# tomadas 4×2 com dois módulos de 3 pinos (padrão brasileiro NBR 14136), interruptor
# de tecla, grampeador, régua de 30 cm com marcas, celular, caixa-arquivo de polionda
# e porta-retrato. Peças novas (não substituem nada); medidas de catálogo.
#   blender -b -P blender/escritorio_g.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'esp_placa': (0xf3f2ee, 0, 0.32), 'esp_modulo': (0xe9e8e3, 0, 0.36), 'esp_tecla': (0xf6f5f1, 0, 0.28),
    'grampeador': (0x141517, 0, 0.3), 'cromo': (0xe8eaec, 1, 0.12), 'borracha': (0x151515, 0, 0.8),
    'regua': (0xdfe9ef, 0, 0.08), 'regua_marca': (0x1a1a1a, 0, 0.5),
    'celular_corpo': (0x1c1d21, 0.4, 0.35), 'celular_tela': (0x050608, 0, 0.05),
    'caixa_polionda': (0x1f5fb0, 0, 0.55), 'etiqueta': (0xf4f1e6, 0, 0.8),
    'retrato_moldura': (0x2a1d14, 0, 0.35), 'retrato_foto': (0x8899aa, 0, 0.5),
})

# ---------------------------------------------------- TOMADA DUPLA 4×2 (frente = +z, fundo em z = 0)
def placa(name):
    return box(0.072, 0.118, 0.007, 0, 0, 0.0035, 'esp_placa', 0.0025, seg=3, name=name)

def modulo_tomada(y):
    m = cyl(0.0175, 0.006, 0, y, 0.008, 'esp_modulo', axis='z', n=32, bevel=0.0015, name='modulo')
    # cavidade de 3 mm e os 3 furos (dois de baixo + terra no alto, em triângulo)
    cut(m, [cutter_cyl(0.0145, 0.006, 0, y, 0.0115, axis='z', n=32)], 'esp_modulo')
    furos = [cutter_cyl(0.0024, 0.02, dx, y + dy, 0.008, axis='z', n=12) for dx, dy in ((-0.0095, -0.004), (0.0095, -0.004), (0, 0.007))]
    cut(m, furos, 'interior_escuro')
    return m

T = [placa('placa'), modulo_tomada(0.028), modulo_tomada(-0.028)]
T.append(box(0.06, 0.004, 0.002, 0, 0.0, 0.0075, 'esp_modulo', 0.0008, name='divisor'))
join(T, 'tomada_dupla')

# ---------------------------------------------------- INTERRUPTOR 4×2 (1 tecla)
I = [placa('placa'), box(0.036, 0.074, 0.004, 0, 0, 0.0085, 'esp_modulo', 0.0012, name='moldura')]
tecla = box(0.03, 0.066, 0.005, 0, 0, 0.011, 'esp_tecla', 0.0015, name='tecla')
rot_apply(tecla, rx=0.06)   # tecla basculante levemente inclinada (posição desligada)
I.append(tecla)
I.append(box(0.008, 0.0015, 0.0006, 0, 0.026, 0.0138, 'regua_marca', name='indicador'))
join(I, 'interruptor')

# ---------------------------------------------------- GRAMPEADOR de mesa (base 0,14 m, apoiado em y = 0)
G = [box(0.036, 0.012, 0.14, 0, 0.006, 0, 'grampeador', 0.004, name='base'),
     box(0.03, 0.003, 0.12, 0, 0.0005, 0.0, 'borracha', 0.001, name='sapata'),
     box(0.022, 0.004, 0.03, 0, 0.0135, 0.052, 'cromo', 0.001, name='bigorna')]
braco = box(0.032, 0.02, 0.128, 0, 0.0, 0.0, 'grampeador', 0.007, name='braco')
rot_apply(braco, rx=0.07)
for v in braco.data.vertices:
    v.co += t2b(0, 0.026, -0.004)
G.append(braco)
G.append(box(0.024, 0.003, 0.09, 0, 0.0365, -0.012, 'cromo', 0.0012, name='tampa_metal'))
G.append(cyl(0.004, 0.038, 0, 0.022, -0.062, 'cromo', axis='x', n=12, name='eixo'))
join(G, 'grampeador')

# ---------------------------------------------------- RÉGUA 30 cm de acrílico com marcas (deitada, y = 0)
R = [box(0.32, 0.002, 0.035, 0, 0.001, 0, 'regua', 0.0006, name='corpo')]
for i in range(61):
    x = -0.15 + i * 0.005
    ln = 0.009 if i % 2 == 0 else 0.005
    if i % 10 == 0:
        ln = 0.013
    R.append(box(0.0005, 0.0002, ln, x, 0.0021, -0.0175 + ln / 2, 'regua_marca', name='marca'))
join(R, 'regua')

# ---------------------------------------------------- CELULAR (deitado, tela para cima)
C = [box(0.072, 0.008, 0.15, 0, 0.004, 0, 'celular_corpo', 0.0035, seg=4, name='corpo'),
     box(0.068, 0.0008, 0.146, 0, 0.0081, 0, 'celular_tela', 0.002, seg=2, name='tela'),
     box(0.03, 0.0015, 0.03, -0.015, -0.0005, -0.052, 'celular_corpo', 0.004, seg=2, name='camera')]
join(C, 'celular')

# ---------------------------------------------------- CAIXA-ARQUIVO de polionda (0,13 × 0,245 × 0,35), lombada para +z
K = [box(0.13, 0.245, 0.35, 0, 0.1225, 0, 'caixa_polionda', 0.003, name='caixa')]
cut(K[0], [cutter_box(0.05, 0.02, 0.03, 0, 0.205, 0.175)], 'interior_escuro')   # pega-mão
K.append(box(0.09, 0.06, 0.001, 0, 0.12, 0.1755, 'etiqueta', name='etiqueta'))
join(K, 'caixa_arquivo')

# ---------------------------------------------------- PORTA-RETRATO 13 × 18 com pé (em pé, frente +z)
P = [box(0.13, 0.18, 0.014, 0, 0.09, 0, 'retrato_moldura', 0.002, name='moldura')]
cut(P[0], [cutter_box(0.1, 0.15, 0.01, 0, 0.09, 0.006)], 'retrato_moldura')
P.append(box(0.1, 0.15, 0.001, 0, 0.09, 0.0015, 'retrato_foto', name='foto'))
pe = box(0.04, 0.15, 0.004, 0, 0.0, 0.0, 'retrato_moldura', 0.001, name='pe')
rot_apply(pe, rx=0.38)
for v in pe.data.vertices:
    v.co += t2b(0, 0.07, -0.035)
P.append(pe)
join(P, 'porta_retrato')

export(OUT_GLB, OUT_BLEND)
