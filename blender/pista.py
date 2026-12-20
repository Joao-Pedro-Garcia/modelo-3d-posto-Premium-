# Pista (2ª passada) — peças do pátio refeitas pelo padrão de qualidade, mesmos volumes do modelo antigo.
#   cone        — cone de 75 cm (foto 07): corpo oco com espessura, 2 faixas refletivas em relevo,
#                 base quadrada de borracha com cantos arredondados e colar, argola no topo p/ corrente
#   elo         — elo oval de corrente plástica (≈ 6 × 3,4 cm, fio de 7 mm); o Three instancia
#                 amarelo/preto alternados ao longo da catenária
#   extintor    — extintor PQS 50 kg sobre carreta (foto 07): cilindro com fundos abaulados, válvula
#                 com manômetro, mangueira com esguicho no suporte, carreta tubular, eixo,
#                 rodas com pneu, aro e cubo; mesmo envelope do antigo (0,5 × 1,5 m)
#   tampa_tanque— tampa de ferro fundido Ø 0,68 m em aro Ø 0,82 m (fotos 06/09): relevo
#                 antiderrapante em losangos, faixa lisa na borda, 2 rasgos de içamento; origem no
#                 piso (y = 0), 6 mm acima do concreto
#   moldura_fosso — cantoneira de aço do fosso (1,4 × 3,2 m, foto 07) com chumbadores e
#                 furos de içamento; o recheio de concreto é do Three (mesma textura do piso)
#   blender -b -P blender/pista.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'cone_laranja': (0xf26a1b, 0, 0.45), 'refletivo': (0xf4f4f4, 0.1, 0.25), 'borracha': (0x151515, 0, 0.85),
    'elo': (0xe2b400, 0, 0.45), 'pintura_vermelha': (0xc41a1a, 0.2, 0.35), 'metal_preto': (0x202224, 0.6, 0.45),
    'latao': (0xc9a453, 1, 0.32), 'cromado': (0xf4f5f6, 1, 0.1), 'mangueira_preta': (0x121212, 0, 0.55),
    'manometro': (0xf2f2ef, 0, 0.3), 'aro_roda': (0xc41a1a, 0.3, 0.4), 'ferro_fundido': (0x2f3133, 0.6, 0.55),
    'aro_tampa': (0x6e7072, 0.5, 0.6), 'aco_cantoneira': (0x3b3d3f, 0.75, 0.55), 'interior_escuro': (0x141516, 0, 0.8),
    'rotulo_ext': (0xf6f3e8, 0, 0.5),
})

# ============================================================ CONE 75 cm (base 0,38 · topo 0,72)
K = []
base = box(0.38, 0.03, 0.38, 0, 0.015, 0, 'borracha', 0.04, seg=4, name='base')
cut(base, [cutter_cyl(0.13, 0.1, 0, 0.03, 0)], 'borracha')                       # boca do cone (oco)
K.append(base)
K.append(lathe([(0.13, 0.03), (0.155, 0.03), (0.155, 0.045), (0.145, 0.06), (0.13, 0.06)], 'borracha', n=40, name='colar'))
# corpo oco: perfil externo sobe, interno desce (5 mm de parede)
prof = [(0.142, 0.03), (0.135, 0.07), (0.03, 0.70), (0.024, 0.72), (0.018, 0.72), (0.022, 0.70), (0.13, 0.07), (0.137, 0.03)]
K.append(lathe(prof, 'cone_laranja', n=40, name='corpo'))
def raio(y):  # raio externo do corpo na altura y
    return 0.135 + (0.03 - 0.135) * (y - 0.07) / (0.70 - 0.07)
for (ya, yb) in ((0.30, 0.40), (0.48, 0.56)):                                    # faixas refletivas (1,5 mm em relevo)
    K.append(lathe([(raio(ya) - 0.001, ya), (raio(ya) + 0.0015, ya), (raio(yb) + 0.0015, yb), (raio(yb) - 0.001, yb)],
                   'refletivo', n=40, name='faixa'))
K.append(tube([(0, 0.715, -0.018), (0, 0.745, -0.012), (0, 0.755, 0), (0, 0.745, 0.012), (0, 0.715, 0.018)],
              0.004, 'borracha', name='argola'))
join(K, 'cone')

# ============================================================ ELO DA CORRENTE (eixo maior em x)
pts = []
for i in range(25):
    a = i / 24 * 2 * math.pi
    pts.append((0.022 * math.cos(a) + (0.008 if math.cos(a) > 0 else -0.008), 0.012 * math.sin(a), 0))
join([tube(pts, 0.0035, 'elo', name='elo', res=1, sides=8, poly=True)], 'elo')

# ============================================================ EXTINTOR 50 kg SOBRE CARRETA
E = []
# cilindro (Ø 0,34) com fundos abaulados: y 0,18 … 1,18
cil = [(0, 0.18), (0.1, 0.182), (0.155, 0.2), (0.17, 0.23), (0.17, 1.05), (0.155, 1.11), (0.11, 1.16), (0.05, 1.18), (0, 1.181)]
E.append(lathe(cil, 'pintura_vermelha', n=40, name='cilindro'))
E.append(lathe([(0.171, 0.22), (0.178, 0.226), (0.178, 0.236), (0.171, 0.242)], 'pintura_vermelha', n=40, name='frisos'))
E.append(lathe([(0.171, 1.03), (0.178, 1.036), (0.178, 1.046), (0.171, 1.052)], 'pintura_vermelha', n=40, name='frisos'))
# rótulo de instruções (adesivo com espessura, curvado no cilindro): tira de lathe parcial
lab = lathe([(0.1705, 0.55), (0.1715, 0.55), (0.1715, 0.82), (0.1705, 0.82)], 'rotulo_ext', n=40, name='rotulo')
E.append(lab)
# válvula, manômetro e alça de transporte no topo
E.append(cyl(0.035, 0.05, 0, 1.2, 0, 'latao', n=20, bevel=0.004, name='gargalo'))
E.append(box(0.1, 0.04, 0.05, 0, 1.24, 0, 'latao', 0.006, name='valvula'))
E.append(cyl(0.025, 0.012, 0.05, 1.255, 0.03, 'cromado', axis='z', n=24, bevel=0.002, name='manometro_aro'))
E.append(cyl(0.021, 0.002, 0.05, 1.255, 0.0365, 'manometro', axis='z', n=24, name='manometro'))
E.append(tube([(-0.05, 1.26, 0), (-0.06, 1.3, 0), (0.04, 1.3, 0), (0.05, 1.26, 0)], 0.007, 'metal_preto', name='alavanca', poly=True))
# mangueira saindo da válvula, enrolada no suporte lateral e esguicho
hose = [(-0.05, 1.24, -0.02), (-0.12, 1.22, -0.06), (-0.19, 1.05, -0.1), (-0.2, 0.75, -0.12), (-0.19, 0.55, -0.1),
        (-0.15, 0.5, -0.02), (-0.19, 0.6, 0.05), (-0.2, 0.95, 0.06), (-0.19, 1.08, 0.04)]
E.append(tube(hose, 0.012, 'mangueira_preta', name='mangueira'))
E.append(box(0.03, 0.06, 0.05, -0.19, 1.1, 0.04, 'metal_preto', 0.005, name='suporte_esguicho'))
E.append(cyl(0.016, 0.16, -0.19, 1.19, 0.04, 'metal_preto', n=16, bevel=0.003, r2=0.012, name='esguicho'))
# carreta tubular: braços laterais das rodas até a alça (envelope antigo), travessas e berço do cilindro
for s in (-1, 1):
    E.append(tube([(s * 0.16, 0.17, -0.12), (s * 0.18, 0.9, -0.2), (s * 0.15, 1.45, -0.32)], 0.014, 'pintura_vermelha', name='braco'))
E.append(tube([(-0.15, 1.45, -0.32), (-0.1, 1.49, -0.335), (0, 1.5, -0.34), (0.1, 1.49, -0.335), (0.15, 1.45, -0.32)], 0.014, 'pintura_vermelha', name='alca'))
E.append(tube([(-0.17, 0.5, -0.15), (0.17, 0.5, -0.15)], 0.012, 'pintura_vermelha', name='travessa', poly=True))
E.append(tube([(-0.165, 0.95, -0.19), (0.165, 0.95, -0.19)], 0.012, 'pintura_vermelha', name='travessa', poly=True))
E.append(box(0.36, 0.012, 0.3, 0, 0.165, -0.02, 'pintura_vermelha', 0.004, name='berco'))                 # chapa sob o cilindro
E.append(tube([(-0.16, 0.172, 0.13), (-0.16, 0.12, 0.15), (-0.16, 0.005, 0.15)], 0.012, 'pintura_vermelha', name='pe', poly=True))
E.append(tube([(0.16, 0.172, 0.13), (0.16, 0.12, 0.15), (0.16, 0.005, 0.15)], 0.012, 'pintura_vermelha', name='pe', poly=True))
for s in (-1, 1):
    E.append(cyl(0.02, 0.012, s * 0.16, 0.006, 0.15, 'borracha', n=12, bevel=0.002, name='sapata'))
    E.append(tube([(s * 0.16, 0.6, -0.16), (s * 0.172, 0.9, 0.0), (s * 0.16, 1.0, 0.0)], 0.01, 'pintura_vermelha', name='abracadeira'))
# eixo e rodas (pneu maciço Ø 0,34 com aro vermelho e cubo)
E.append(cyl(0.012, 0.5, 0, 0.17, -0.12, 'metal_preto', axis='x', n=12, name='eixo'))
for s in (-1, 1):
    pneu = lathe([(0.11, -0.03), (0.15, -0.03), (0.168, -0.018), (0.17, 0.0), (0.168, 0.018), (0.15, 0.03), (0.11, 0.03), (0.11, -0.03)],
                 'borracha', n=36, name='pneu')
    rot_apply(pneu, rz=math.pi / 2)
    pneu.location = t2b(s * 0.22, 0.17, -0.12)
    E.append(pneu)
    E.append(cyl(0.112, 0.05, s * 0.22, 0.17, -0.12, 'aro_roda', axis='x', n=28, bevel=0.004, name='aro'))
    E.append(cyl(0.035, 0.07, s * 0.22, 0.17, -0.12, 'cromado', axis='x', n=16, bevel=0.004, name='cubo'))
    for k in range(5):
        a = k * 2 * math.pi / 5
        E.append(cyl(0.006, 0.004, s * (0.22 + 0.026), 0.17 + 0.075 * math.sin(a), -0.12 + 0.075 * math.cos(a), 'metal_preto', axis='x', n=8, name='parafuso'))
join(E, 'extintor')

# ============================================================ TAMPA DO TANQUE (origem no piso)
R, RA = 0.34, 0.41
T = [lathe([(R + 0.004, 0.0), (RA, 0.0), (RA, 0.004), (RA - 0.006, 0.008), (R + 0.006, 0.008), (R + 0.004, 0.0)], 'aro_tampa', n=64, name='aro')]
tampa = lathe([(0, 0.0), (R, 0.0), (R, 0.004), (R - 0.004, 0.008), (0, 0.008)], 'ferro_fundido', n=64, name='tampa')
cut(tampa, [cutter_box(0.08, 0.01, 0.022, sx * 0.25, 0.008, 0) for sx in (-1, 1)], 'interior_escuro')   # rasgos de içamento
T.append(tampa)
# relevo em losangos (2,5 mm) dentro do círculo, sem invadir a faixa lisa da borda nem os rasgos
P = 0.045
n = int(R / P) + 1
for i in range(-n, n + 1):
    for j in range(-n, n + 1):
        x, z = i * P + (P / 2 if j % 2 else 0), j * P * 0.6
        if math.hypot(x, z) > R - 0.045 or (abs(abs(x) - 0.25) < 0.06 and abs(z) < 0.03):
            continue
        d = box(0.022, 0.0025, 0.022, x, 0.008 + 0.00125, z, 'ferro_fundido', 0, name='losango')
        d.rotation_euler = (0, 0, math.pi / 4)
        T.append(d)
T.append(lathe([(R - 0.03, 0.008), (R - 0.022, 0.0105), (R - 0.014, 0.0105), (R - 0.006, 0.008)], 'ferro_fundido', n=64, name='faixa'))
join(T, 'tampa_tanque')

# ============================================================ MOLDURA DO FOSSO 1,4 × 3,2 (origem no centro, no piso)
W, D = 1.4, 3.2
M = []
for (x, z, w, d) in ((0, -D / 2, W + 0.06, 0.03), (0, D / 2, W + 0.06, 0.03), (-W / 2, 0, 0.03, D), (W / 2, 0, 0.03, D)):
    M.append(box(w, 0.006, d, x, 0.003, z, 'aco_cantoneira', 0.0015, name='aba'))           # aba aparente (rente ao piso)
# junta da tampa em duas folhas e furos de içamento (tampões) em cada folha
M.append(box(W, 0.006, 0.012, 0, 0.003, 0, 'aco_cantoneira', 0.0015, name='junta'))
for zf in (-D / 4, D / 4):
    for sx in (-0.45, 0.45):
        M.append(cyl(0.02, 0.006, sx, 0.003, zf, 'aco_cantoneira', n=16, bevel=0.0015, name='tampao'))
        M.append(box(0.024, 0.002, 0.006, sx, 0.0065, zf, 'interior_escuro', 0, name='fenda'))
join(M, 'moldura_fosso')

for ob in bpy.data.objects:
    tris_report(ob)
export(OUT_GLB, OUT_BLEND)
