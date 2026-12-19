# Cabine para dirigir em 1ª pessoa: volante de 3 raios (aro de couro com costura, cubo do
# airbag, botões), alavanca de câmbio manual com coifa sanfonada e manopla com o desenho das
# marchas (R · 1–5), freio de mão com coifa, botão de destrava e punho.
# Cada peça tem a origem no ponto onde gira:
#   volante        → centro do cubo; o eixo da coluna é +z (o Three.js gira em z)
#   alavanca       → articulação na base da coifa; haste para +y
#   freio_alavanca → dobradiça traseira; alavanca para +x (frente do carro) levemente inclinada
#   *_fixo         → base/coifas (não se mexem)
#   blender -b -P blender/cabine.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'vol_couro': (0x1b1c1e, 0, 0.62), 'vol_costura': (0x5a5c60, 0, 0.7), 'vol_plastico': (0x141517, 0, 0.45),
    'vol_cromo': (0xd9dce0, 1, 0.18), 'vol_botao': (0x2a2c30, 0, 0.4),
    'cambio_couro': (0x161718, 0, 0.7), 'cambio_manopla': (0x1d1e20, 0.2, 0.35), 'cambio_topo': (0x1d1e20, 0, 0.35),
    'console': (0x1a1b1d, 0, 0.55), 'freio_couro': (0x161718, 0, 0.7), 'freio_metal': (0xaab0b6, 0.9, 0.3),
})

# ============================================================ VOLANTE (Ø 0,37 m)
R, r = 0.185, 0.016
bm = bmesh.new()
NU, NV = 64, 14
rings = []
for i in range(NU):
    a = 2 * math.pi * i / NU
    # pegada mais grossa nas posições 9 e 3 horas (onde as mãos seguram)
    rr = r * (1.0 + 0.18 * max(0.0, math.cos(2 * a)) ** 3)
    ring = []
    for j in range(NV):
        b = 2 * math.pi * j / NV
        x = (R + rr * 1.05 * math.cos(b)) * math.cos(a)
        y = (R + rr * 1.05 * math.cos(b)) * math.sin(a)
        z = rr * 0.92 * math.sin(b)
        ring.append(bm.verts.new((x, -z, y)))   # plano do volante = xy do Three; eixo = z do Three
    rings.append(ring)
for i in range(NU):
    for j in range(NV):
        bm.faces.new((rings[i][j], rings[(i + 1) % NU][j], rings[(i + 1) % NU][(j + 1) % NV], rings[i][(j + 1) % NV]))
me = bpy.data.meshes.new('aro'); bm.to_mesh(me); bm.free()
aro = bpy.data.objects.new('aro', me); bpy.context.scene.collection.objects.link(aro)
aro = finish(aro, 'vol_couro', 0, smooth_angle=80)
V = [aro]
# costura na face interna do aro
V.append(tube([((R - r * 0.98) * math.cos(2 * math.pi * k / 48), (R - r * 0.98) * math.sin(2 * math.pi * k / 48), 0.0) for k in range(49)],
              0.0012, 'vol_costura', name='costura', sides=5))
# cubo do airbag (almofada arredondada) e capa traseira
cubo = lathe([(0, -0.03), (0.06, -0.03), (0.075, -0.01), (0.072, 0.012), (0.055, 0.03), (0, 0.034)], 'vol_plastico', n=40, name='cubo')
rot_apply(cubo, rx=math.pi / 2)
for v in cubo.data.vertices: v.co.x *= 1.25   # mais largo que alto
V.append(cubo)
V.append(cyl(0.035, 0.08, 0, 0, -0.05, 'vol_plastico', axis='z', n=24, name='capa'))
# 3 raios (9 h, 3 h e 6 h) com acabamento cromado
for ang, w in ((0, 0.05), (math.pi, 0.05), (-math.pi / 2, 0.07)):
    L = R - 0.075
    ray = box(L, 0.012, w, 0, 0, 0, 'vol_plastico', 0.004, name='raio')
    rot_apply(ray, rx=math.pi / 2)
    rot_apply(ray, rz=ang)
    c = Vector((math.cos(ang) * (0.075 + L / 2), math.sin(ang) * (0.075 + L / 2), -0.006))
    for v in ray.data.vertices: v.co += t2b(c.x, c.y, c.z)
    V.append(ray)
    if ang != -math.pi / 2:
        fr = box(0.05, 0.003, 0.006, 0, 0, 0, 'vol_cromo', 0.001, name='friso')
        rot_apply(fr, rz=ang)
        cc = Vector((math.cos(ang) * 0.11, math.sin(ang) * 0.11, 0.0))
        for v in fr.data.vertices: v.co += t2b(cc.x, cc.y, cc.z + 0.004)
        V.append(fr)
        # botões multimídia nos raios laterais
        for k in range(3):
            bt = cyl(0.006, 0.004, math.cos(ang) * 0.1 + (k - 1) * 0.0, math.sin(ang) * 0.1 + (k - 1) * 0.016, 0.004, 'vol_botao', axis='z', n=12, bevel=0.001, name='botao')
            V.append(bt)
join(V, 'volante')

# coluna de direção com capa (fixa; aponta para −z a partir do cubo)
C = [cyl(0.05, 0.22, 0, 0, -0.2, 'vol_plastico', axis='z', n=24, bevel=0.01, name='coluna')]
C.append(box(0.04, 0.012, 0.06, -0.075, 0.0, -0.13, 'vol_plastico', 0.003, name='alavanca_seta'))
C.append(box(0.04, 0.012, 0.06, 0.075, 0.0, -0.13, 'vol_plastico', 0.003, name='alavanca_limpador'))
join(C, 'coluna_fixo')

# ============================================================ CÂMBIO MANUAL
B = [box(0.16, 0.02, 0.22, 0, -0.01, 0, 'console', 0.006, name='base')]
coifa = lathe([(0.065, 0.0), (0.06, 0.01), (0.052, 0.02), (0.058, 0.03), (0.046, 0.042), (0.05, 0.052), (0.036, 0.066),
               (0.04, 0.076), (0.026, 0.09), (0.028, 0.098), (0.016, 0.11), (0.0, 0.112)], 'cambio_couro', n=28, name='coifa')
B.append(coifa)
join(B, 'cambio_fixo')
A = [cyl(0.007, 0.2, 0, 0.1, 0, 'freio_metal', n=12, name='haste')]
man = lathe([(0, 0.17), (0.018, 0.172), (0.024, 0.185), (0.026, 0.2), (0.024, 0.212), (0.018, 0.221), (0, 0.223)], 'cambio_manopla', n=32, name='manopla')
A.append(man)
A.append(cyl(0.0205, 0.0015, 0, 0.2235, 0, 'cambio_topo', n=32, name='topo'))   # recebe o desenho das marchas
join(A, 'alavanca')

# ============================================================ FREIO DE MÃO (dobradiça na origem; alavanca para +x)
F = [box(0.07, 0.03, 0.24, 0.08, 0.015, 0, 'console', 0.006, name='base_freio')]
cf = lathe([(0.03, 0.0), (0.028, 0.012), (0.024, 0.02), (0.026, 0.03), (0.018, 0.04), (0.0, 0.042)], 'freio_couro', n=20, name='coifa_freio')
for v in cf.data.vertices: v.co.x *= 1.6   # coifa alongada
F.append(cf)
join(F, 'freio_fixo')
FL = [box(0.27, 0.03, 0.032, 0.135, 0.02, 0, 'freio_couro', 0.012, seg=3, name='punho_freio'),
      cyl(0.008, 0.012, 0.272, 0.02, 0, 'freio_metal', axis='x', n=12, bevel=0.002, name='botao_freio'),
      box(0.06, 0.012, 0.012, 0.02, 0.012, 0, 'freio_metal', 0.002, name='braco')]
fla = join(FL, 'freio_alavanca')

export(OUT_GLB, OUT_BLEND)
