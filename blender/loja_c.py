# Loja de conveniência — etapa C (revisão pelo padrão de qualidade):
#   pacote_snack  — embalagem "travesseiro" de salgadinho (0,13 × 0,20 × 0,05 m): corpo inflado,
#                   selagens serrilhadas em cima e embaixo, vincos de dobra; UV da frente e do
#                   verso em 0–1 para a arte de cada sabor (aplicada no Three.js)
#   painel_select — testeira de ripas de madeira sobre as geladeiras (4,0 × 0,70 m), com fundo
#                   escuro e a caixa da placa "Shell Select" (a arte vai como textura no Three.js)
#   blender -b -P blender/loja_c.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, noise
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'snack_arte': (0xffffff, 0.3, 0.3), 'madeira_ripas': (0x8a5a34, 0, 0.55), 'painel_fundo': (0x1b1714, 0, 0.7),
    'placa_select': (0x1a1a1a, 0, 0.4), 'placa_select_face': (0x1a1a1a, 0, 0.35),
})

# ============================================================ PACOTE DE SALGADINHO
W, Hh, D = 0.13, 0.20, 0.05
NX, NY = 18, 28
bm = bmesh.new()
uvl = bm.loops.layers.uv.new('UVMap')
grid = {}
for side in (1, -1):
    for j in range(NY + 1):
        for i in range(NX + 1):
            u, v = i / NX, j / NY
            x = (u - 0.5) * W
            y = v * Hh
            ay = abs(v - 0.5) / 0.5
            seal = ay > 0.86
            # inflado: máximo no meio, achatado nas selagens e nas bordas laterais
            inf = 0.0 if seal else max(0.0, (1 - (ay / 0.86) ** 4)) ** 0.6 * (1 - 0.55 * (2 * u - 1) ** 2)
            z = side * (0.0012 + D / 2 * inf)
            # vincos: ruído suave na face (embalagem amassada) e serrilha nas selagens
            if not seal:
                z += side * 0.0022 * noise.noise(Vector((x * 30, y * 30, side * 3))) * inf
            else:
                z += side * 0.0007 * (1 if (i % 2) else -1)
            grid[(side, i, j)] = bm.verts.new(t2b(x, y, z))
for side in (1, -1):
    for j in range(NY):
        for i in range(NX):
            vs = [grid[(side, i, j)], grid[(side, i + 1, j)], grid[(side, i + 1, j + 1)], grid[(side, i, j + 1)]]
            if side < 0: vs.reverse()
            f = bm.faces.new(vs)
            uvs = [(i / NX, j / NY), ((i + 1) / NX, j / NY), ((i + 1) / NX, (j + 1) / NY), (i / NX, (j + 1) / NY)]
            if side < 0: uvs.reverse(); uvs = [(1 - a, b) for a, b in uvs]   # verso espelhado (lido de fora)
            for l, uv in zip(f.loops, uvs): l[uvl].uv = uv
# costura lateral (fecha as duas faces nas bordas esquerda/direita, em cima e embaixo)
for j in range(NY):
    for i in (0, NX):
        a, b = grid[(1, i, j)], grid[(1, i, j + 1)]
        c, d = grid[(-1, i, j + 1)], grid[(-1, i, j)]
        f = bm.faces.new((a, b, c, d) if i == 0 else (d, c, b, a))
        for l in f.loops: l[uvl].uv = (0.0 if i == 0 else 1.0, 0.5)
for j in (0, NY):
    for i in range(NX):
        a, b = grid[(1, i, j)], grid[(1, i + 1, j)]
        c, d = grid[(-1, i + 1, j)], grid[(-1, i, j)]
        f = bm.faces.new((d, c, b, a) if j == 0 else (a, b, c, d))
        for l in f.loops: l[uvl].uv = (0.5, 0.0 if j == 0 else 1.0)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('pacote_snack'); bm.to_mesh(me); bm.free()
ob = bpy.data.objects.new('pacote_snack', me); bpy.context.scene.collection.objects.link(ob)
finish(ob, 'snack_arte', 0, smooth_angle=60)
apply_all(ob)

# ============================================================ TESTEIRA DE RIPAS "SHELL SELECT"
PW, PH = 4.0, 0.70
P = [box(PW, PH, 0.02, 0, PH / 2, 0.01, 'painel_fundo', 0.003, name='fundo')]
n = int(PW / 0.06)
for k in range(n):
    x = -PW / 2 + 0.03 + k * (PW / n)
    if abs(x) < 0.95:   # vão das ripas atrás da placa
        continue
    P.append(box(0.04, PH - 0.04, 0.025, x, PH / 2, 0.0325, 'madeira_ripas', 0.004, seg=2, name='ripa'))
P.append(box(PW, 0.025, 0.05, 0, PH - 0.0125, 0.025, 'madeira_ripas', 0.004, name='arremate_sup'))
P.append(box(PW, 0.025, 0.05, 0, 0.0125, 0.025, 'madeira_ripas', 0.004, name='arremate_inf'))
# caixa da placa (bordas arredondadas) — a face recebe a arte
P.append(box(1.8, 0.5, 0.06, 0, PH / 2, 0.05, 'placa_select', 0.012, seg=3, name='caixa_placa'))
join(P, 'painel_select')
face = box(1.74, 0.44, 0.001, 0, PH / 2, 0.0835, 'placa_select_face', name='face_placa')   # 3 mm à frente da caixa
face.name = 'painel_select_face'
# UV: ripas em metros (veio da madeira); face da placa 0–1
box_uv(bpy.data.objects['painel_select'])
me = face.data
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])   # tira a UV padrão do cubo (viraria TEXCOORD_0)
uvl = me.uv_layers.new(name='UVMap')
xs = [v.co.x for v in me.vertices]; zs = [v.co.z for v in me.vertices]
for li, l in enumerate(me.loops):
    co = me.vertices[l.vertex_index].co
    uvl.data[li].uv = ((co.x - min(xs)) / (max(xs) - min(xs)), (co.z - min(zs)) / (max(zs) - min(zs)))
if OUT_BLEND: bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                          export_texcoords=True, export_normals=True, export_materials='EXPORT')
print('EXPORTADO', OUT_GLB)
