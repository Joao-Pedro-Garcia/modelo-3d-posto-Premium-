# Bocal de abastecimento dos carros: copo de plástico atrás da lataria com o gargalo metálico,
# tampa rosqueada com serrilha e pegador, forro interno da portinhola e braço da dobradiça.
# A lataria da portinhola é recortada do próprio carro no Three.js (src/builders/bocal.js).
# Referencial (Three.js): origem no centro da portinhola, sobre a lataria; +Z para fora do carro,
# +Y para cima, +X para a frente do carro (lado da dobradiça). Metros. Medidas ESTIMADAS (≈ carro comum).
#   blender -b -P blender/bocal.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'boc_plastico': (0x17181a, 0, 0.62), 'boc_metal': (0xb9bdc2, 1, 0.34), 'boc_furo': (0x050505, 0, 0.9),
    'boc_tampa': (0x1b1c1f, 0, 0.42), 'boc_borracha': (0x0f0f10, 0, 0.85), 'boc_forro': (0x202225, 0, 0.55),
    'boc_amarelo': (0xf2b900, 0, 0.5),
})
INCL = math.radians(22)      # o gargalo desce para dentro do carro (mesmo ângulo da ponta do bico)


def anel(hx, hy, r, z, n=7):
    """retângulo de cantos arredondados (meias medidas hx, hy), anti-horário visto de fora"""
    p = []
    for cx, cy, a0 in ((hx - r, hy - r, 0), (-hx + r, hy - r, 90), (-hx + r, -hy + r, 180), (hx - r, -hy + r, 270)):
        for k in range(n):
            a = math.radians(a0 + 90 * k / (n - 1))
            p.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    # pontos também nas bordas retas (nos carros de tampinha redonda o contorno vira círculo)
    q = []
    for i, c in enumerate(p):
        d = p[(i + 1) % len(p)]
        q.append(c)
        if (i + 1) % n == 0:
            q += [tuple(c[k] + (d[k] - c[k]) * j / 6 for k in range(3)) for j in range(1, 6)]
    return q


def casca(aneis, mname, name, fechar=False, virar=False):
    bm = bmesh.new()
    if virar:      # visto de dentro do carro para fora (forro da portinhola)
        aneis = [a[::-1] for a in aneis]
    vs = [[bm.verts.new(t2b(*c)) for c in a] for a in aneis]
    n = len(vs[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if fechar:
        bm.faces.new(vs[-1])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return finish(ob, mname, 0, smooth_angle=38)


def inclinar(ob, centro):
    """peça feita com o eixo em +Z do Three.js → gargalo inclinado, no centro dado"""
    m = Matrix.Translation(t2b(*centro)) @ Matrix.Rotation(INCL * -1, 4, 'X')
    # no Blender, +Z(three) = −Y; girar em X leva −Y para −Y·cos + Z·sin (para cima)
    ob.data.transform(ob.matrix_basis)
    ob.matrix_basis = Matrix.Identity(4)
    ob.data.transform(m)
    return ob


BOCA = (-0.004, -0.004, -0.030)     # centro da boca do gargalo (Three.js); o mesmo em bocal.js

# ------------------------------------------------------------------ copo + gargalo
C = [casca([anel(0.0775, 0.0715, 0.022, -0.0035), anel(0.0765, 0.0705, 0.021, -0.0065), anel(0.0725, 0.0665, 0.02, -0.0085),
            anel(0.0700, 0.0640, 0.02, -0.030), anel(0.0660, 0.0600, 0.02, -0.060), anel(0.0600, 0.0540, 0.02, -0.0665)],
           'boc_plastico', 'copo', fechar=True)]
# nervuras do copo e dreno
for sx in (-1, 1):
    C.append(box(0.004, 0.06, 0.03, sx * 0.0655, 0.0, -0.047, 'boc_plastico', 0.0015, name='nervura'))
C.append(cyl(0.006, 0.004, 0.045, -0.047, -0.064, 'boc_furo', axis='z', n=16, name='dreno'))


def torno_z(perfil, mname, name, n=40):
    """perfil (raio, z) girado em torno de +Z do Three.js"""
    bm = bmesh.new()
    an = []
    for r, z in perfil:
        an.append([bm.verts.new(t2b(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z)) for k in range(n)])
    for a, b in zip(an, an[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    finish(ob, mname, 0, smooth_angle=40)
    return ob


# colar de borracha, gargalo com boca virada, rosca, funil interno e lingueta do restritor
C.append(inclinar(torno_z([(0.040, -0.034), (0.040, -0.026), (0.037, -0.022), (0.0325, -0.021)], 'boc_borracha', 'colar'), BOCA))
C.append(inclinar(torno_z([(0.0300, -0.036), (0.0300, -0.004), (0.0292, -0.0012), (0.0275, 0.0), (0.0255, -0.0008), (0.0248, -0.003),
                           (0.0248, -0.020), (0.0200, -0.026), (0.0135, -0.030)], 'boc_metal', 'gargalo'), BOCA))
for k in range(3):
    zz = -0.006 - k * 0.0042
    C.append(inclinar(torno_z([(0.0299, zz), (0.0311, zz - 0.0009), (0.0311, zz - 0.0016), (0.0299, zz - 0.0025)], 'boc_metal', 'rosca'), BOCA))
C.append(inclinar(torno_z([(0.0135, -0.030), (0.0130, -0.036), (0.0115, -0.062), (0.0001, -0.0621)], 'boc_furo', 'furo'), BOCA))
join(C, 'copo')

# ------------------------------------------------------------------ tampa rosqueada (eixo +Z; origem na boca do gargalo)
n, T = 120, []
bm = bmesh.new()
an = []
for r, z, s in ((0.0315, -0.012, 0), (0.0345, -0.0115, 1), (0.0362, -0.009, 1), (0.0362, 0.006, 1), (0.0350, 0.0095, 1), (0.0325, 0.0115, 0), (0.027, 0.0120, 0)):
    an.append([bm.verts.new(t2b((r + s * 0.0011 * math.cos(24 * 2 * math.pi * k / n)) * math.cos(2 * math.pi * k / n),
                                (r + s * 0.0011 * math.cos(24 * 2 * math.pi * k / n)) * math.sin(2 * math.pi * k / n), z)) for k in range(n)])
for a, b in zip(an, an[1:]):
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
bm.faces.new(an[-1])
me = bpy.data.meshes.new('corpo_tampa')
bm.to_mesh(me)
bm.free()
ob = bpy.data.objects.new('corpo_tampa', me)
bpy.context.collection.objects.link(ob)
T.append(finish(ob, 'boc_tampa', 0, smooth_angle=30))
# pegador: lâmina arredondada atravessando a tampa, com ombros
T.append(casca([anel(0.0275, 0.0085, 0.0082, 0.0115, 6), anel(0.0262, 0.0066, 0.0064, 0.0145, 6), anel(0.0252, 0.0052, 0.005, 0.0215, 6),
                anel(0.0236, 0.0044, 0.0042, 0.0248, 6), anel(0.0205, 0.0030, 0.0028, 0.0260, 6)], 'boc_tampa', 'pegador', fechar=True))
# interior: tubo que entra no gargalo + anel de vedação
T.append(torno_z([(0.0315, -0.012), (0.0318, -0.002), (0.0230, -0.002), (0.0230, -0.017), (0.0215, -0.0185), (0.0001, -0.0186)], 'boc_tampa', 'miolo'))
T.append(torno_z([(0.0318, -0.0035), (0.0318, -0.0052), (0.0262, -0.0052), (0.0262, -0.0035)], 'boc_borracha', 'vedacao'))
join(T, 'tampa')

# ------------------------------------------------------------------ forro interno da portinhola (origem no centro da porta; face interna para −Z)
F = [casca([anel(0.0712, 0.0652, 0.0195, -0.0022), anel(0.0712, 0.0652, 0.0195, -0.0044), anel(0.0692, 0.0632, 0.0185, -0.0062),
            anel(0.0585, 0.0525, 0.016, -0.0062), anel(0.0560, 0.0500, 0.015, -0.0045)], 'boc_forro', 'forro', fechar=True, virar=True)]
F.append(box(0.026, 0.012, 0.006, -0.057, 0.0, -0.0085, 'boc_plastico', 0.002, name='trava'))         # lingueta da trava
F.append(tube([(0.016, -0.012, -0.004), (0.016, -0.012, -0.014), (0.016, 0.0, -0.0175), (0.016, 0.012, -0.0165)], 0.0026, 'boc_plastico', name='gancho', sides=8))   # apoio da tampa
join(F, 'forro')

# ------------------------------------------------------------------ braço da dobradiça ("pescoço de ganso"; origem no eixo de giro)
# eixo de giro (Three.js) em (0.066, 0, -0.020) a partir do centro da porta
B = []
for sy in (-1, 1):
    B.append(tube([(0.0, sy * 0.026, 0.0), (0.004, sy * 0.026, 0.0075), (-0.004, sy * 0.026, 0.0135), (-0.022, sy * 0.026, 0.0148)], 0.0034, 'boc_metal', name='braco', sides=8))
B.append(cyl(0.0042, 0.064, 0, 0, 0, 'boc_metal', axis='y', n=16, bevel=0.0008, name='eixo'))
join(B, 'braco')

export(OUT_GLB, OUT_BLEND)
