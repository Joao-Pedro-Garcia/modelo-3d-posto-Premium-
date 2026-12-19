# Escritório — etapa F: objetos pequenos refeitos pelo padrão de qualidade (nada de cilindro cru):
# garrafa PET (casca transparente, água, rótulo, tampa serrilhada), caneca com alça, copo
# descartável de parede fina, porta-lápis oco e caneta (corpo, tampa com clipe, ponta).
# Medidas iguais às dos objetos antigos (furniture.js / office.js / office_detail.js).
#   blender -b -P blender/escritorio_f.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'pet': (0xf4fbff, 0, 0.04), 'agua': (0xe4f2f9, 0, 0.1), 'rotulo_cor': (0xc8102e, 0, 0.45),
    'tampa_cor': (0xc8102e, 0, 0.38), 'caneca_cor': (0xc8102e, 0, 0.3), 'louca_branca': (0xf8f8f6, 0, 0.08),
    'copo_papel': (0xf5f5f2, 0, 0.6), 'porta_lapis': (0x111214, 0, 0.75), 'caneta_cor': (0x1d4fd0, 0, 0.4),
    'caneta_tampa': (0x1d4fd0, 0, 0.35), 'cromo': (0xe8eaec, 1, 0.12), 'caneta_ponta': (0xd8d8d8, 1, 0.3),
})


def lathe_closed(outer, inner, m, n=32, name='torno'):
    """Peça oca: perfil externo de baixo para cima + perfil interno de cima para baixo."""
    return lathe(outer + inner, m, n=n, name=name)


# ============================================================ GARRAFA PET 500 mL (altura ≈ 0,27 m como a antiga)
sy, sr = 1.2, 1.077
PET = [(0, 0.006), (0.01, 0.004), (0.019, 0.001), (0.025, 0), (0.0295, 0.0025), (0.0318, 0.008), (0.0325, 0.016), (0.0325, 0.03), (0.0306, 0.0345), (0.0325, 0.039),
       (0.0325, 0.118), (0.0306, 0.1225), (0.0325, 0.127), (0.0325, 0.136), (0.0319, 0.146), (0.0302, 0.156), (0.0274, 0.165), (0.0238, 0.173), (0.0199, 0.18),
       (0.0164, 0.186), (0.0141, 0.19), (0.0136, 0.194), (0.0176, 0.1948), (0.018, 0.1975), (0.0138, 0.1985), (0.0136, 0.209), (0.0122, 0.2115)]
outer = [(r * sr, y * sy) for r, y in PET]
inner = [(max(0.0, r * sr - 0.0006), y * sy) for r, y in reversed(PET[1:-1])] + [(0, 0.006 * sy + 0.0006)]
G = [lathe(outer + [(0.0122 * sr - 0.0006, 0.2115 * sy)] + inner, 'pet', n=40, name='casca')]
# fundo petaloide: 5 pés (sulcos) moldados na base
for k in range(5):
    a = 2 * math.pi * k / 5
    G.append(cyl(0.006, 0.004, 0.018 * math.cos(a), 0.002, 0.018 * math.sin(a), 'pet', n=10, name='pe'))
agua = [(max(0, r * sr - 0.0014), max(0.009, y * sy)) for r, y in PET if y <= 0.16]
G.append(lathe(agua + [(0, 0.16 * sy)], 'agua', n=32, name='agua'))
G.append(lathe([(0.0325 * sr + 0.0004, 0.045 * sy), (0.0325 * sr + 0.0004, 0.115 * sy), (0.0325 * sr - 0.0005, 0.115 * sy), (0.0325 * sr - 0.0005, 0.045 * sy)], 'rotulo_cor', n=40, name='rotulo'))
# tampa serrilhada (48 estrias) com topo abaulado e lacre
cap = lathe([(0, 0.2115 * sy + 0.0215), (0.0128, 0.2115 * sy + 0.0212), (0.0151, 0.2115 * sy + 0.02), (0.0152, 0.2115 * sy - 0.002), (0.0, 0.2115 * sy - 0.002)], 'tampa_cor', n=48, name='tampa')
for i, v in enumerate(cap.data.vertices):   # estrias: vértices alternados recuados
    x, yb = v.co.x, v.co.y
    r = math.hypot(x, yb)
    if r > 0.0145:
        a = math.atan2(yb, x)
        k = round(a / (2 * math.pi / 48))
        if k % 2:
            v.co.x *= 0.93
            v.co.y *= 0.93
G.append(cap)
G.append(lathe([(0.0145, 0.2115 * sy - 0.002), (0.0158, 0.2115 * sy - 0.002), (0.0158, 0.2115 * sy - 0.006), (0.0145, 0.2115 * sy - 0.006)], 'tampa_cor', n=40, name='lacre'))
join(G, 'garrafa_pet')

# ============================================================ CANECA (r 0,04 · h 0,095) com alça
C = [lathe_closed([(0, 0), (0.033, 0), (0.036, 0.003), (0.0395, 0.09), (0.04, 0.095)], [(0.0365, 0.095), (0.036, 0.09), (0.032, 0.012), (0, 0.01)], 'caneca_cor', n=40, name='caneca')]
C.append(tube([(0.038, 0.075, 0), (0.06, 0.074, 0), (0.066, 0.05, 0), (0.06, 0.026, 0), (0.037, 0.022, 0)], 0.006, 'caneca_cor', name='alca', sides=10))
join(C, 'caneca')

# ============================================================ COPO DESCARTÁVEL (r 0,035–0,04 · h 0,1) parede fina e borda enrolada
P = [lathe_closed([(0, 0), (0.033, 0), (0.0345, 0.004), (0.0395, 0.097), (0.0408, 0.0985), (0.0408, 0.1), (0.0395, 0.1)],
                  [(0.0385, 0.098), (0.0335, 0.006), (0, 0.006)], 'copo_papel', n=40, name='copo')]
join(P, 'copo_descartavel')

# ============================================================ PORTA-LÁPIS (r 0,035 · h 0,1) oco com fundo
L = [lathe_closed([(0, 0), (0.034, 0), (0.035, 0.002), (0.035, 0.098), (0.0335, 0.1)], [(0.032, 0.1), (0.032, 0.008), (0, 0.008)], 'porta_lapis', n=40, name='porta_lapis')]
for k in range(4):   # frisos decorativos
    L.append(cyl(0.0353, 0.003, 0, 0.02 + k * 0.022, 0, 'porta_lapis', n=40, name='friso'))
join(L, 'porta_lapis')

# ============================================================ CANETA (comprimento 0,14; eixo Y, ponta para baixo)
K = [lathe([(0, 0.0), (0.0008, 0.002), (0.0022, 0.012), (0.0036, 0.022), (0.0038, 0.03), (0.0038, 0.1), (0.0036, 0.104), (0, 0.104)], 'caneta_cor', n=12, name='corpo'),
     cyl(0.0009, 0.004, 0, 0.0005, 0, 'caneta_ponta', n=8, name='ponta'),
     lathe([(0.0039, 0.088), (0.0042, 0.09), (0.0042, 0.136), (0.0036, 0.14), (0, 0.14), (0, 0.088)], 'caneta_tampa', n=12, name='tampa'),
     box(0.0014, 0.04, 0.003, 0, 0.115, 0.0052, 'cromo', 0.0006, name='clipe')]
join(K, 'caneta')

# ============================================================ CALCULADORA DE MESA (0,10 × 0,02 × 0,16)
comum.MAT_DEF.update({'calc_corpo': (0xcccccc, 0, 0.45), 'calc_lcd': (0x9fb39a, 0, 0.3), 'calc_tecla': (0x3a3c40, 0, 0.5), 'calc_solar': (0x2a2230, 0.3, 0.2), 'calc_laranja': (0xd86f1e, 0, 0.5)})
bm = bmesh.new()
pts = [(-0.08, 0.008), (0.08, 0.02)]   # cunha: frente baixa (z +0,08), fundo alto
vs = []
for (zz, yy) in ((0.08, 0.008), (-0.08, 0.02)):
    for xx in (-0.05, 0.05):
        vs.append(bm.verts.new(t2b(xx, yy, zz)))
        vs.append(bm.verts.new(t2b(xx, 0.0, zz)))
bmesh.ops.convex_hull(bm, input=vs)
me = bpy.data.meshes.new('calc')
bm.to_mesh(me)
ob = bpy.data.objects.new('calc', me)
bpy.context.scene.collection.objects.link(ob)
CA = [finish(ob, 'calc_corpo', 0.004, 2)]
def ytop(z):   # altura do tampo inclinado
    return 0.008 + (0.08 - z) / 0.16 * 0.012
CA.append(box(0.07, 0.002, 0.025, 0, ytop(-0.05) + 0.0005, -0.05, 'calc_lcd', name='visor'))
CA.append(box(0.03, 0.002, 0.01, 0.022, ytop(-0.072) + 0.0005, -0.072, 'calc_solar', name='solar'))
for r_ in range(5):
    for c_ in range(4):
        zk = -0.015 + r_ * 0.019
        CA.append(box(0.016, 0.004, 0.013, -0.027 + c_ * 0.018, ytop(zk) + 0.0015, zk, 'calc_laranja' if c_ == 3 else 'calc_tecla', 0.0015, seg=1, name='tecla'))
join(CA, 'calculadora_mesa')

export_uv(OUT_GLB, OUT_BLEND)
