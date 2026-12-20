# Caixa (fotos 08 e 11) — peças refeitas pelo padrão de qualidade, mesmos volumes do modelo antigo.
# Origem de cada peça = o ponto onde o Three.js já posicionava o bloco antigo (base no piso, y = 0).
#   bancada      — tampo de granito 2,95 × 0,62 com saia de 4 cm e passa-cabo, frente de MDF com juntas
#                  e rodapé recuado (a frente termina onde começa o retorno: nada atravessa)
#   retorno      — tampo de granito 0,62 × 1,50 a 0,77 m com saia; gabinete de MDF com 3 portas,
#                  puxadores de alumínio e rodapé
#   mesa         — tampo de MDF 0,60 × 2,00 com fita de borda; gabinete com 3 gavetas + porta,
#                  painel lateral de apoio e painel de fundo (antes o tampo ficava em balanço)
#   armario      — armário aéreo 0,40 × 0,75 × 2,40: caixa aberta em MDF, divisória e prateleira,
#                  4 portas de vidro de correr em 2 trilhos, perfis bronze, caixas e resmas dentro
#   termica      — impressora térmica de cupom (≈ 0,15 × 0,13 × 0,20): tampa do papel com fenda e
#                  serrilha, botão de abrir, liga/desliga, LEDs, cupom saindo; frente em +z
#   bobina       — bobina térmica 80 × Ø 80 mm (papel, tubete de papelão, furo); origem no centro
#   prateleira_bobinas — prateleira de aço com mãos-francesas para as bobinas (parede leste)
#   prateleira_cftv    — prateleira de aço sob o monitor do CFTV (o monitor ficava no ar)
#   roteador     — roteador Wi-Fi preto com 2 antenas e LEDs (em cima do gabinete, foto 08)
#   camera       — câmera dome branca de parede (fotos 08/11); costas em −x, olhando para +x... girada no JS
#   blender -b -P blender/caixa.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'granito_preto': (0x141414, 0, 0.2), 'madeira_tabaco': (0x5b3d2a, 0, 0.6), 'interior_escuro': (0x141516, 0, 0.8),
    'mdf_interno': (0x3b281c, 0, 0.8), 'rodape_preto': (0x1b1b1b, 0, 0.7), 'aluminio': (0xc9cdd1, 0.9, 0.35),
    'perfil_bronze': (0x8a6a43, 0.7, 0.4), 'vidro_armario': (0xdfe8ea, 0, 0.05), 'plastico_preto': (0x1a1a1a, 0, 0.5),
    'plastico_grafite': (0x2a2c2e, 0, 0.45), 'papel_branco': (0xf4f3ee, 0, 0.85), 'papelao': (0xa88660, 0, 0.9),
    'caixa_branca': (0xf0efe8, 0, 0.75), 'metal_cinza': (0x8c9096, 0.5, 0.5), 'aco_branco': (0xe9e9e4, 0.3, 0.45),
    'led_verde': (0x3cff6e, 0, 0.3), 'led_laranja': (0xffa23c, 0, 0.3), 'borracha': (0x151515, 0, 0.8),
    'plastico_branco': (0xf2f2ef, 0, 0.35), 'cupula': (0x202428, 0, 0.05), 'metal_preto': (0x202224, 0.6, 0.45),
})
YT = 0.95                     # topo do granito da bancada (yTop no Three)

# ============================================================ BANCADA (sob os guichês)
W, D = 2.95, 0.62
P = []
gr = box(W, 0.04, D, 0, YT, 0, 'granito_preto', 0.003, name='tampo')
cut(gr, [cutter_cyl(0.03, 0.1, -0.62, YT, -0.17)], 'granito_preto')              # furo do passa-cabo
P.append(gr)
P.append(box(W, 0.04, 0.02, 0, YT - 0.04, -0.30, 'granito_preto', 0.002, name='saia'))
P.append(lathe([(0.0225, YT + 0.0205), (0.034, YT + 0.0205), (0.036, YT + 0.0225), (0.033, YT + 0.024),
                (0.0225, YT + 0.024), (0.0225, YT - 0.01), (0.026, YT - 0.01)], 'plastico_preto', n=28, name='passa_cabo'))
P.append(box(0.04, 0.003, 0.004, -0.62, YT + 0.023, -0.17, 'plastico_grafite', 0, name='tampa_pc'))
# frente de MDF: termina em x = 0,855 (início do retorno) — antes atravessava o gabinete
FX0, FX1 = -W / 2, 0.855
fw, fcx = FX1 - FX0, (FX0 + FX1) / 2
fr = box(fw, 0.81, 0.05, fcx, 0.08 + 0.405, -0.28, 'madeira_tabaco', 0.002, name='frente')
cut(fr, [cutter_box(0.004, 0.83, 0.006, FX0 + fw * k / 3, 0.485, -0.305) for k in (1, 2)], 'mdf_interno')   # juntas das chapas
P.append(fr)
P.append(box(fw - 0.02, 0.08, 0.03, fcx, 0.04, -0.27, 'rodape_preto', 0.002, name='rodape'))
join(P, 'bancada')

# ============================================================ RETORNO (parede leste, PDV)
R = []
R.append(box(0.62, 0.04, 1.5, 0, 0.75, 0, 'granito_preto', 0.003, name='tampo'))
R.append(box(0.02, 0.04, 1.5, -0.30, 0.71, 0, 'granito_preto', 0.002, name='saia'))
cx_ = box(0.58, 0.65, 1.45, 0.01, 0.08 + 0.325, 0, 'madeira_tabaco', 0.002, name='gabinete')   # 0,08 → 0,73 (encosta no tampo)
R.append(cx_)
R.append(box(0.54, 0.08, 1.41, 0.03, 0.04, 0, 'rodape_preto', 0.002, name='rodape'))
for k in range(3):                       # portas na face −x (lado do operador)
    z = -0.725 + 0.2417 + k * 0.4833
    R.append(box(0.018, 0.63, 0.475, -0.289, 0.405, z, 'madeira_tabaco', 0.003, name='porta'))
    hz = z + (0.19 if k < 2 else -0.19)
    R.append(box(0.012, 0.16, 0.012, -0.306, 0.6, hz, 'aluminio', 0.003, name='puxador'))
    for dy in (-0.06, 0.06):
        R.append(box(0.016, 0.012, 0.012, -0.302, 0.6 + dy, hz, 'aluminio', 0.002, name='pe_puxador'))
join(R, 'retorno')

# ============================================================ MESA (parede oeste)
M = []
M.append(box(0.6, 0.03, 2.0, 0, 0.755, 0, 'madeira_tabaco', 0.003, name='tampo'))
M.append(box(0.56, 0.66, 1.0, 0.0, 0.08 + 0.33, -0.45, 'madeira_tabaco', 0.002, name='gabinete'))   # 0,08 → 0,74
M.append(box(0.52, 0.08, 0.96, -0.01, 0.04, -0.45, 'rodape_preto', 0.002, name='rodape'))
for k in range(3):                       # gavetas (frente +x)
    y = 0.08 + 0.11 + k * 0.22
    M.append(box(0.018, 0.21, 0.49, 0.289, 0.74 - 0.115 - k * 0.22, -0.7, 'madeira_tabaco', 0.003, name='gaveta'))
    M.append(box(0.012, 0.012, 0.14, 0.305, 0.74 - 0.07 - k * 0.22, -0.7, 'aluminio', 0.003, name='puxador'))
    for dz in (-0.055, 0.055):
        M.append(box(0.012, 0.012, 0.012, 0.299, 0.74 - 0.07 - k * 0.22, -0.7 + dz, 'aluminio', 0.002, name='pe_puxador'))
M.append(box(0.018, 0.65, 0.49, 0.289, 0.08 + 0.33, -0.2, 'madeira_tabaco', 0.003, name='porta'))
M.append(box(0.012, 0.16, 0.012, 0.305, 0.6, -0.4, 'aluminio', 0.003, name='puxador'))
M.append(box(0.56, 0.74, 0.025, 0.0, 0.37, 0.9675, 'madeira_tabaco', 0.002, name='painel_lateral'))   # apoio da ponta
M.append(box(0.018, 0.42, 0.905, -0.271, 0.53, 0.5025, 'madeira_tabaco', 0.002, name='painel_fundo'))
join(M, 'mesa')

# ============================================================ ARMÁRIO AÉREO COM VIDRO (centro na origem)
A = []
car = box(0.4, 0.75, 2.4, 0, 0, 0, 'madeira_tabaco', 0.002, name='caixa')
cut(car, [cutter_box(0.42, 0.714, 1.173, 0.009, 0, -0.6045), cutter_box(0.42, 0.714, 1.173, 0.009, 0, 0.6045)], 'mdf_interno')
A.append(car)
for zc in (-0.6045, 0.6045):             # prateleira em cada vão (foto 11)
    A.append(box(0.36, 0.018, 1.17, -0.01, 0.02, zc, 'madeira_tabaco', 0.001, name='prateleira'))
# trilhos de alumínio (inferior e superior) e 4 portas de vidro de correr em 2 trilhos
for y in (-0.357 + 0.006, 0.357 - 0.006):
    A.append(box(0.04, 0.012, 2.36, 0.18, y, 0, 'perfil_bronze', 0.001, name='trilho'))
DW = 0.6
for i in range(4):
    zc = -1.2 + 0.018 + 0.3 + i * 0.5865 + (0.01 if i % 2 else -0.01)
    xd = 0.192 if i % 2 == 0 else 0.172
    hgt = 0.69
    A.append(box(0.005, hgt - 0.03, DW - 0.03, xd, 0, zc, 'vidro_armario', 0, name='vidro'))
    for yy in (-hgt / 2 + 0.01, hgt / 2 - 0.01):
        A.append(box(0.012, 0.02, DW, xd, yy, zc, 'perfil_bronze', 0.002, name='perfil_h'))
    for zz in (-DW / 2 + 0.01, DW / 2 - 0.01):
        A.append(box(0.012, hgt, 0.02, xd, 0, zc + zz, 'perfil_bronze', 0.002, name='perfil_v'))
    hz = zc + (DW / 2 - 0.04) * (1 if i % 2 == 0 else -1)
    A.append(box(0.01, 0.12, 0.016, xd + 0.011, -0.02, hz, 'aluminio', 0.002, name='puxador'))
# conteúdo: caixas brancas com tampa e resmas (assentadas no fundo interno: y = −0,357)
YB = -0.357
for i in range(4):
    zb = -1.0 + i * 0.6
    for k in range(3):
        hb = 0.18 - 0.03 * (k % 2)
        z0 = zb + k * 0.15 - 0.04 * (i % 2)
        A.append(box(0.25, hb, 0.12, -0.03, YB + hb / 2, z0, 'caixa_branca', 0.004, name='caixa_arq'))
        A.append(box(0.254, 0.03, 0.124, -0.03, YB + hb - 0.013, z0, 'caixa_branca', 0.003, name='tampa_arq'))
    for r_ in range(3):                  # resmas sobre a prateleira
        A.append(box(0.21, 0.05, 0.297, -0.05, 0.029 + 0.025 + r_ * 0.0505, zb + 0.1, 'papel_branco', 0.002, name='resma'))
join(A, 'armario')

# ============================================================ IMPRESSORA TÉRMICA (frente +z, base y = 0)
T = []
tb = box(0.145, 0.085, 0.2, 0, 0.0425, 0, 'plastico_grafite', 0.012, seg=4, name='corpo')
T.append(tb)
tampa = box(0.139, 0.05, 0.125, 0, 0.11, -0.035, 'plastico_preto', 0.016, seg=4, name='tampa')
cut(tampa, [cutter_box(0.1, 0.004, 0.02, 0, 0.11, 0.028)], 'interior_escuro')     # nada; a fenda é a junta abaixo
T.append(tampa)
T.append(box(0.139, 0.03, 0.06, 0, 0.1, 0.065, 'plastico_preto', 0.01, seg=3, name='frente_alta'))
T.append(box(0.1, 0.004, 0.012, 0, 0.1345, 0.026, 'metal_cinza', 0.001, name='serrilha'))
# cupom saindo pela fenda (papel com espessura, levemente curvado para a frente)
T.append(box(0.08, 0.06, 0.0012, 0, 0.162, 0.03, 'papel_branco', 0, name='cupom'))
T.append(box(0.03, 0.012, 0.03, 0.045, 0.084, 0.09, 'plastico_cinza' if False else 'metal_cinza', 0.004, name='botao_abrir'))
T.append(cyl(0.007, 0.004, -0.05, 0.0865, 0.09, 'plastico_preto', n=16, bevel=0.001, name='liga'))
T.append(cyl(0.0025, 0.002, -0.035, 0.0855, 0.094, 'led_verde', n=10, name='led'))
T.append(cyl(0.0025, 0.002, -0.025, 0.0855, 0.094, 'led_laranja', n=10, name='led'))
for sx in (-0.06, 0.06):
    for sz in (-0.08, 0.08):
        T.append(cyl(0.008, 0.003, sx, -0.0015 + 0.0015, sz, 'borracha', n=10, name='pe'))
join(T, 'termica')

# ============================================================ BOBINA 80 × Ø 80 (centro na origem)
H2 = 0.04
B = [lathe([(0.009, -H2), (0.0375, -H2), (0.04, -H2 + 0.003), (0.04, H2 - 0.003), (0.0375, H2), (0.009, H2)],
           'papel_branco', n=36, name='papel'),
     lathe([(0.0062, -H2 + 0.001), (0.009, -H2 + 0.001), (0.009, H2 - 0.001), (0.0062, H2 - 0.001),
            (0.0062, -H2 + 0.001)], 'papelao', n=20, name='tubete')]
join(B, 'bobina')

# ============================================================ PRATELEIRA DAS BOBINAS (encosta na parede em x = +0,105)
S = []
S.append(box(0.21, 0.015, 0.62, 0, -0.0075, 0, 'aco_branco', 0.002, name='bandeja'))
S.append(box(0.012, 0.03, 0.62, -0.099, 0.007, 0, 'aco_branco', 0.002, name='aba'))
for zz in (-0.25, 0.25):
    S.append(box(0.012, 0.16, 0.025, 0.099, -0.095, zz, 'aco_branco', 0.002, name='trilho_parede'))
    S.append(tube([(0.093, -0.17, zz), (0.0, -0.06, zz), (-0.085, -0.016, zz)], 0.006, 'aco_branco', name='mao_francesa', poly=True))
join(S, 'prateleira_bobinas')

# ============================================================ PRATELEIRA DO CFTV (encosta na parede oeste em x = −0,155)
C = []
C.append(box(0.3, 0.018, 0.42, 0, -0.009, 0, 'metal_preto', 0.002, name='bandeja'))
for zz in (-0.17, 0.17):
    C.append(box(0.012, 0.18, 0.025, -0.144, -0.1, zz, 'metal_preto', 0.002, name='trilho_parede'))
    C.append(tube([(-0.138, -0.18, zz), (0.0, -0.07, zz), (0.13, -0.018, zz)], 0.006, 'metal_preto', name='mao_francesa', poly=True))
join(C, 'prateleira_cftv')

# ============================================================ ROTEADOR (base y = 0, frente +z)
Q = []
Q.append(box(0.2, 0.032, 0.14, 0, 0.016, 0, 'plastico_preto', 0.008, seg=3, name='corpo'))
for k in range(5):
    Q.append(box(0.006, 0.002, 0.003, -0.06 + k * 0.02, 0.026, 0.0705, 'led_verde', 0, name='led'))
for sx in (-0.075, 0.075):
    Q.append(cyl(0.008, 0.012, sx, 0.038, -0.062, 'plastico_preto', n=12, bevel=0.002, name='articulacao'))
    Q.append(box(0.016, 0.17, 0.008, sx, 0.13, -0.062, 'plastico_preto', 0.004, name='antena'))
for sx in (-0.08, 0.08):
    for sz in (-0.055, 0.055):
        Q.append(cyl(0.006, 0.002, sx, -0.0, sz, 'borracha', n=8, name='pe'))
join(Q, 'roteador')

# ============================================================ CÂMERA DOME (base em x = 0, olha para +x)
K = []
base = lathe([(0, 0), (0.055, 0), (0.058, 0.006), (0.056, 0.022), (0.05, 0.026), (0, 0.026)], 'plastico_branco', n=40, name='base')
rot_apply(base, rz=-math.pi / 2)
K.append(base)
dome = lathe([(0.044, 0), (0.044, 0.008)] + [(0.044 * math.cos(a), 0.008 + 0.044 * math.sin(a)) for a in [k * math.pi / 16 for k in range(1, 9)]],
             'cupula', n=40, name='cupula')
dome.location = t2b(0, 0, 0)
rot_apply(dome, rz=-math.pi / 2)
dome.location = t2b(0.026, 0, 0)
bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
K.append(dome)
K.append(cyl(0.012, 0.01, 0.06, 0.0, 0.0, 'metal_preto', axis='x', n=20, name='lente'))
join(K, 'camera')

for ob in bpy.data.objects:
    tris_report(ob)
export_uv(OUT_GLB, OUT_BLEND)
