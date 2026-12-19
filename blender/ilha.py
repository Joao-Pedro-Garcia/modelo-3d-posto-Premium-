# Ilha de abastecimento e acessórios (peça 2) — mesmas medidas dos construtores Three.js
# (forecourt.js → ilha() e acessorios_ilha()). Uso:
#   blender -b -P blender/ilha.py -- <saida.glb> <saida.blend>
# Peças exportadas, cada uma no referencial local do seu grupo no Three.js:
#   ilha          ilha de concreto (sem a faixa zebrada, que continua no Three.js)
#   totem_pare    gabinete grafite "Pare seguro" (origem = grupo 'calibrador')
#   lixeira       lixeira de polietileno com tampa basculante (origem = grupo 'lixeira')
#   banquinho     banco cilíndrico cinza onde o frentista senta (fotos 02/06)
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()


def lathe(profile, mname, n=32, name='torno', smooth=40):
    """Perfil (raio, y) girado em torno do eixo vertical (Y do Three.js)."""
    bm = bmesh.new()
    rings = []
    for (r, y) in profile:
        if r < 1e-6:
            rings.append([bm.verts.new(t2b(0, y, 0))])
            continue
        rings.append([bm.verts.new(t2b(r * math.cos(2 * math.pi * k / n), y, r * math.sin(2 * math.pi * k / n))) for k in range(n)])
    for r0, r1 in zip(rings, rings[1:]):
        if len(r0) == 1 and len(r1) == 1:
            continue
        if len(r0) == 1:
            for k in range(n):
                bm.faces.new((r0[0], r1[(k + 1) % n], r1[k]))
        elif len(r1) == 1:
            for k in range(n):
                bm.faces.new((r0[k], r0[(k + 1) % n], r1[0]))
        else:
            for k in range(n):
                bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    me = bpy.data.meshes.new(name)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    return finish(ob, mname, 0, smooth_angle=smooth)


def stadium(w, d, y0, y1, mname, bevel=0.0, seg=3, n=24, name='estadio'):
    """Prisma com pontas semicirculares (planta da ilha): comprimento w em X, largura d em Z."""
    r = d / 2
    pts = []
    for i in range(n + 1):
        a = -math.pi / 2 + math.pi * i / n
        pts.append((w / 2 - r + r * math.cos(a), r * math.sin(a)))
    for i in range(n + 1):
        a = math.pi / 2 + math.pi * i / n
        pts.append((-w / 2 + r + r * math.cos(a), r * math.sin(a)))
    bm = bmesh.new()
    bot = [bm.verts.new(t2b(x, y0, z)) for x, z in pts]
    top = [bm.verts.new(t2b(x, y1, z)) for x, z in pts]
    m = len(pts)
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    for k in range(m):
        bm.faces.new((bot[k], bot[(k + 1) % m], top[(k + 1) % m], top[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    return finish(ob, mname, bevel, seg, smooth_angle=50)


# ------------------------------------------------------------------ ilha
# Envelope do construtor antigo: planta 5,04 × 1,29 m (chanfro de 2 cm incluso), y −0,02…0,22.
IW, ID = 5.0 + 0.04, 1.25 + 0.04
ilha = stadium(IW, ID, -0.02, 0.22, 'ilha_lado', bevel=0.022, seg=3, n=32, name='ilha')
# topo com o material próprio (faces voltadas para cima)
ilha.data.materials.append(mat('ilha_topo'))
apply_all(ilha)
for p in ilha.data.polygons:
    if p.normal.z > 0.97:
        p.material_index = 1
ilha_final = join([ilha], 'ilha')

# ------------------------------------------------------------------ totem "Pare seguro"
# Envelope antigo: corpo 0,44 × 1,38 × 0,36 (y 0,02…1,40), tampa 0,48 × 0,05 × 0,40 (até 1,45),
# sapata 0,50 × 0,04 × 0,42. Fotos 02/05/06: parte de cima vazada (janela que atravessa),
# travessa no alto, gabinete fechado embaixo com porta; adesivo amarelo na lateral estreita.
T = []
T.append(box(0.5, 0.04, 0.42, 0, 0.02, 0, 'metal_preto', 0.006, name='sapata'))
low = box(0.44, 0.74, 0.36, 0, 0.04 + 0.37, 0, 'grafite', 0.012, name='gabinete')
T.append(low)
POST = 0.07
for sx in (-1, 1):
    T.append(box(POST, 0.44, 0.36, sx * (0.22 - POST / 2), 0.78 + 0.22, 0, 'grafite', 0.01, name='montante'))
T.append(box(0.44, 0.2, 0.36, 0, 1.2 + 0.1, 0, 'grafite', 0.012, name='travessa'))
# tampa com chanfro largo no topo (foto 05)
T.append(box(0.48, 0.05, 0.40, 0, 1.425, 0, 'metal_preto', 0.016, seg=1, name='tampa'))
for fz in (-1, 1):
    zf = fz * 0.18
    # porta do gabinete (chapa com junta real) + fechadura + grelha vazada
    door = box(0.38, 0.62, 0.006, 0, 0.1 + 0.31, zf + fz * 0.002, 'grafite', 0.002, name='porta')
    cut(door, [cutter_box(0.26, 0.009, 0.03, 0, 0.2 + k * 0.025, zf) for k in range(6)])
    T.append(door)
    T.append(cyl(0.012, 0.008, 0.15, 0.55, zf + fz * 0.008, 'cromado', axis='z', n=20, bevel=0.0015, name='fechadura'))
    T.append(box(0.0022, 0.01, 0.002, 0.15, 0.55, zf + fz * 0.0125, 'interior_escuro', name='chave'))
    for xx in (-0.165, 0.165):
        T.append(box(0.012, 0.05, 0.006, xx, 0.16, zf + fz * 0.005, 'metal_preto', 0.002, name='dobradica'))
        T.append(box(0.012, 0.05, 0.006, xx, 0.66, zf + fz * 0.005, 'metal_preto', 0.002, name='dobradica'))
    # moldura interna da janela vazada (perfil escuro)
    T.append(box(0.30, 0.012, 0.36, 0, 0.786, 0, 'metal_preto', 0.003, name='peitoril'))
for sx in (-1, 1):
    for sz in (-1, 1):
        T.append(cyl(0.012, 0.012, sx * 0.2, 0.046, sz * 0.17, 'cromado', n=6, bevel=0.001, name='parafuso'))
totem = join(T, 'totem_pare')

# ------------------------------------------------------------------ lixeira
# Envelope antigo: raio até 0,185 m, altura 0,69 m.
L = []
L.append(lathe([(0, 0.0), (0.148, 0.0), (0.152, 0.008), (0.155, 0.025), (0.17, 0.585), (0.176, 0.6), (0.178, 0.615), (0.17, 0.62), (0, 0.62)],
               'lixeira_cinza', n=40, name='balde'))
def rcone(y):
    return 0.155 + (y - 0.025) / (0.585 - 0.025) * 0.015


for k in range(12):  # nervuras verticais moldadas, acompanhando o cone do balde
    a = 2 * math.pi * k / 12
    ca, sa = math.cos(a), math.sin(a)
    tx, tz = -sa, ca
    bm = bmesh.new()
    vs = []
    for y in (0.07, 0.57):
        for dr in (-0.003, 0.006):
            for dt in (-0.006, 0.006):
                r = rcone(y) + dr
                vs.append(bm.verts.new(t2b(r * ca + dt * tx, y, r * sa + dt * tz)))
    bmesh.ops.convex_hull(bm, input=vs)
    me = bpy.data.meshes.new('nervura')
    bm.to_mesh(me)
    ob = bpy.data.objects.new('nervura', me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    L.append(finish(ob, 'lixeira_cinza', 0.002, 2))
# tampa: aro, domo e boca com aba basculante
L.append(lathe([(0, 0.62), (0.183, 0.62), (0.185, 0.632), (0.18, 0.648), (0.16, 0.668), (0.12, 0.678), (0, 0.68)], 'plastico_preto', n=40, name='tampa'))
L.append(box(0.2, 0.012, 0.14, 0, 0.685, 0.03, 'plastico_preto', 0.004, name='aba'))
L.append(cyl(0.006, 0.21, 0, 0.684, -0.04, 'cromado', axis='x', n=10, name='eixo_aba'))
lix = join(L, 'lixeira')

# ------------------------------------------------------------------ banquinho (cilindro cinza das fotos)
# Envelope antigo: raio 0,17 m (pés até 0,186), altura 0,495 m a partir do chão.
B = []
B.append(lathe([(0, 0.0), (0.158, 0.0), (0.162, 0.006), (0.162, 0.03), (0.156, 0.04), (0.152, 0.05), (0.152, 0.44), (0.156, 0.45),
                (0.168, 0.455), (0.17, 0.465), (0.17, 0.485), (0.166, 0.493), (0.15, 0.495), (0, 0.495)], 'concreto_banco', n=48, name='banco'))
banco = join(B, 'banquinho')

export(OUT_GLB, OUT_BLEND)
