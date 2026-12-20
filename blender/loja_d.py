# Loja — etapa D (fachada, foto 10). Mesmas medidas e origens dos construtores (building.js).
#   letreiro_caixa — caixa luminosa 2,30 × 1,15 × 0,30 (centro y 3,55, z 0,16): casco de ACM com cantos
#                    arredondados, frente rebaixada com acrílico difusor (a arte fica no Three), moldura
#                    de alumínio de 25 mm, 4 espaçadores de fixação na parede
#   letreiro_base  — base vermelha (mesmo contorno do antigo: canto inferior direito curvo), 0,36 de
#                    fundo, frente rebaixada com acrílico vermelho, quina chanfrada
#   perfil_montante— montante de alumínio 60 × 100 mm, 1 m de comprimento em y (o Three estica):
#                    núcleo com friso de sombra, aletas que prendem o vidro (canal de 16 mm), baguete
#                    e guarnições de EPDM nas duas faces
#   perfil_travessa— o mesmo perfil deitado (1 m em x), para travessas, peitoril e topo
#   blender -b -P blender/loja_d.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'acm_branco': (0xf4f4f2, 0.1, 0.35), 'aluminio': (0xc9cdd1, 0.9, 0.35), 'acrilico_difusor': (0xfafaf8, 0, 0.25),
    'acm_vermelho': (0xd52b1e, 0.1, 0.35), 'acrilico_vermelho': (0xc8102e, 0, 0.25), 'metal_preto': (0x202224, 0.6, 0.45),
    'interior_escuro': (0x141516, 0, 0.8), 'epdm': (0x111213, 0, 0.85),
})

# ============================================================ CAIXA LUMINOSA
L = []
casco = box(2.3, 1.15, 0.3, 0, 3.55, 0.16, 'acm_branco', 0.025, seg=4, name='casco')
cut(casco, [cutter_box(2.25, 1.1, 0.04, 0, 3.55, 0.31)], 'acm_branco')                 # frente rebaixada 2 cm
L.append(casco)
L.append(box(2.25, 1.1, 0.005, 0, 3.55, 0.2975, 'acrilico_difusor', 0, name='acrilico'))
for (x, y, w, h) in ((0, 3.55 + 0.5625, 2.3, 0.025), (0, 3.55 - 0.5625, 2.3, 0.025), (-1.1375, 3.55, 0.025, 1.1), (1.1375, 3.55, 0.025, 1.1)):
    L.append(box(w, h, 0.012, x, y, 0.314, 'aluminio', 0.003, name='moldura'))
for x in (-0.8, 0.8):
    for y in (3.25, 3.85):
        L.append(box(0.05, 0.05, 0.022, x, y, 0.0, 'metal_preto', 0.003, name='espacador'))
join(L, 'letreiro_caixa')

# ============================================================ BASE VERMELHA (contorno do antigo)
pts = [(-1.18, 0.0), (1.18, 0.0), (1.18, -0.45)]
for k in range(1, 13):                                  # curva quadrática (1,18,−0,45)→(1,18,−0,62)→(0,95,−0,62)
    t = k / 12
    x = (1 - t) ** 2 * 1.18 + 2 * (1 - t) * t * 1.18 + t * t * 0.95
    y = (1 - t) ** 2 * -0.45 + 2 * (1 - t) * t * -0.62 + t * t * -0.62
    pts.append((x, y))
pts.append((-1.18, -0.62))
Y0, Z0, DZ = 2.975, -0.02, 0.36   # encosta na caixa (antes 5 mm de fresta)


def placa(contorno, z0, dz, y0, nome):
    """prisma do contorno (x, y) de z0 a z0+dz; a frente ganha borda de 3 cm e rebaixo de 1 cm (acrílico)."""
    bm = bmesh.new()
    vs = [bm.verts.new(t2b(x, y0 + y, z0)) for (x, y) in contorno]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    topo = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
    for v in topo:
        v.co.y -= dz                                   # +z do Three = −y do Blender
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    frente = max(bm.faces, key=lambda q: -q.calc_center_median().y)
    ins = bmesh.ops.inset_region(bm, faces=[frente], thickness=0.03, depth=0)
    for v in frente.verts:
        v.co.y += 0.01                                 # rebaixo de 1 cm
    frente.material_index = 1
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat('acm_vermelho')); ob.data.materials.append(mat('acrilico_vermelho'))
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.shade_flat()
    return ob


join([placa(pts, Z0, DZ, Y0, 'base')], 'letreiro_base')

# ============================================================ PERFIS DA VITRINE (60 × 100 mm)
def perfil(vertical):
    P = []
    # em coordenadas do montante: largura em x (±0,03), fundo em z (±0,05), comprimento em y (0…1)
    def b(w, d, x, z, m, bev=0.0, nm='p'):
        if vertical:
            return box(w, 1.0, d, x, 0.5, z, m, bev, name=nm)
        return box(1.0, w, d, 0.5, x, z, m, bev, name=nm)
    nucleo = b(0.04, 0.1, 0, 0, 'aluminio', 0.002, 'nucleo')
    P.append(nucleo)
    for s in (-1, 1):
        for zs in (-1, 1):
            P.append(b(0.01, 0.042, s * 0.025, zs * 0.029, 'aluminio', 0.0015, 'aleta'))      # paredes do canal do vidro
            P.append(b(0.006, 0.0015, s * 0.025, zs * 0.00725, 'epdm', 0, 'guarnicao'))      # borracha contra o vidro
    for zs in (-1, 1):                                                                       # friso de sombra no meio da face
        P.append(b(0.006, 0.002, 0, zs * 0.0505, 'interior_escuro', 0, 'friso'))
    return join(P, 'perfil_montante' if vertical else 'perfil_travessa')


perfil(True)
perfil(False)

for ob in bpy.data.objects:
    tris_report(ob)
export_uv(OUT_GLB, OUT_BLEND)
