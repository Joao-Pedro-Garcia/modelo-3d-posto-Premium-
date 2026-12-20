# Atendente da conveniência (lanchonete Shell Select).
# Corpo: "Sophia Animated 003" (Renderpeople, Sketchfab, CC BY 4.0 — ver CREDITOS.md), escaneada,
# esqueleto completo (dedos) e animação própria de espera ("parado").
# Aqui: (1) avental de sarja preta com debrum vermelho, Pecten e "Shell Select" bordados, bolso,
#           alça de pescoço e amarração na cintura com laço — moldado sobre o corpo na pose de
#           repouso (raios a partir da frente; a saia "ponteia" as coxas como pano) e com pesos de
#           pele copiados do corpo e espalhados na lateral (a saia acompanha as duas pernas);
#       (2) caminhada "andando" retargetada da animação Mixamo do frentista (mesma licença) pela
#           diferença de rotação em espaço de mundo em relação à T-pose de cada esqueleto,
#           quadril escalado pela altura das pernas, sem deslocamento (o Three move a personagem);
#           dedos e ossos sem par seguem a pose de espera.
#   blender -b -P blender/atendente.py -- <sophia.glb> <frentista.glb> <avental.png> <saida.glb> <saida.blend>
import sys, math, re
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:]
SOPHIA, FRENT, TEX, OUT, OUTB = argv[:5]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def imp(path):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in antes]


# ---------------------------------------------------------------- personagem
novos = imp(SOPHIA)
for o in novos:
    if o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm)
arm.name, body.name = 'atendente_esqueleto', 'atendente_corpo'
parado = arm.animation_data.action
parado.name = 'parado'
PFX = 'rp_sophia_animated_003_idling_'
def curto(n): return re.sub(r'_\d+$', '', n.replace(PFX, ''))
TB = {curto(b.name): b.name for b in arm.data.bones}
U = 100.0                                              # unidades do arquivo por metro (cm)

# pose de repouso para moldar o avental
arm.data.pose_position = 'REST'
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
be = body.evaluated_get(dg)
me = be.to_mesh()
mw = body.matrix_world
verts = [mw @ v.co for v in me.vertices]
polys = [tuple(p.vertices) for p in me.polygons]
bvh = BVHTree.FromPolygons(verts, polys)
be.to_mesh_clear()
xc = (arm.matrix_world @ arm.data.bones[TB['hip']].head_local).x / U


def hit(x, z):
    """y (m) da superfície da frente do corpo em (x, z); None se o raio não pega."""
    loc, nrm, idx, dist = bvh.ray_cast(Vector((x * U, -60.0, z * U)), Vector((0, 1, 0)), 200.0)
    return None if loc is None else loc.y / U


def largura(z):
    return 0.36 + (0.26 - 0.36) * (z - 1.0) / 0.30 if z > 1.0 else 0.36 + (0.48 - 0.36) * (1.0 - z) / 0.50


Z0, Z1, WMAX, NX, NZ, OFF = 0.50, 1.30, 0.48, 28, 48, 0.012
grid = []
for j in range(NZ + 1):
    z = Z0 + (Z1 - Z0) * j / NZ
    w = largura(z)
    linha = []
    for i in range(NX + 1):
        x = xc + (i / NX - 0.5) * w
        linha.append([x, hit(x, z), z])
    # pano: em cada ponto vale a superfície mais à frente numa janela lateral (atravessa o vão das
    # pernas e o colo); pontos fora do corpo (bordas) herdam o vizinho
    jan = 0.10 if z < 0.86 else 0.06
    ys = [p[1] for p in linha]
    for i, p in enumerate(linha):
        viz = [ys[k] for k in range(NX + 1) if ys[k] is not None and abs(linha[k][0] - p[0]) <= jan]
        p[1] = (min(viz) if viz else None)
    validos = [p[1] for p in linha if p[1] is not None]
    for p in linha:
        if p[1] is None:
            p[1] = min(validos)
        p[1] -= OFF if z > 1.0 else OFF + 0.012 * min(1.0, (1.0 - z) / 0.1)   # saia mais solta (blusa por baixo)
    grid.append(linha)
# saia: o pano cai reto da cintura, à frente do ponto mais saliente de cada altura e de tudo o que
# está acima dela (blusa, barriga, coxas na pose de pernas cruzadas)
frente = None
for j in range(NZ, -1, -1):
    if grid[j][0][2] >= 1.0:
        continue
    yr = min(p[1] for p in grid[j]) - 0.012
    frente = yr if frente is None else min(frente, yr)
    for p in grid[j]:
        p[1] = frente
# suaviza na vertical (sem dobras) e curva as bordas da saia para trás (o pano contorna a coxa)
for _ in range(6):
    for j in range(1, NZ):
        for i in range(NX + 1):
            grid[j][i][1] = 0.25 * grid[j - 1][i][1] + 0.5 * grid[j][i][1] + 0.25 * grid[j + 1][i][1]
for j in range(NZ + 1):
    for i in range(NX + 1):
        e = abs(i / NX - 0.5) * 2
        if grid[j][i][2] < 1.0:
            grid[j][i][1] += 0.035 * e ** 3

bm = bmesh.new()
uv_l = bm.loops.layers.uv.new('UVMap')
V = [[bm.verts.new(Vector((p[0] * U, p[1] * U, p[2] * U))) for p in linha] for linha in grid]
for j in range(NZ):
    for i in range(NX):
        f = bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
        for lp in f.loops:
            co = lp.vert.co
            lp[uv_l].uv = ((co.x / U - xc) / WMAX + 0.5, (co.z / U - Z0) / (Z1 - Z0))
bm.normal_update()
mesh = bpy.data.meshes.new('avental'); bm.to_mesh(mesh); bm.free()
av = bpy.data.objects.new('atendente_avental', mesh); sc.collection.objects.link(av)
img = bpy.data.images.load(TEX); img.name = 'avental_sarja'
mat = bpy.data.materials.new('avental'); mat.use_nodes = True
bs = mat.node_tree.nodes['Principled BSDF']
tx = mat.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = img
mat.node_tree.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
bs.inputs['Roughness'].default_value = 0.85
av.data.materials.append(mat)
# espessura do tecido (2 mm, para dentro) e normais para fora (−Y)
sol = av.modifiers.new('esp', 'SOLIDIFY'); sol.thickness = 0.2; sol.offset = 1.0
bpy.context.view_layer.objects.active = av; av.select_set(True)
bpy.ops.object.modifier_apply(modifier='esp')
bpy.ops.object.shade_smooth()


def tira(pts, larg, esp, nome):
    """fita de tecido (larg × esp, em m) ao longo de pts (m), com a face larga voltada para fora."""
    bm = bmesh.new()
    uv_l = bm.loops.layers.uv.new('UVMap')
    P = [Vector(p) * U for p in pts]
    sec = []
    for k, p in enumerate(P):
        t = (P[min(k + 1, len(P) - 1)] - P[max(k - 1, 0)]).normalized()
        out = Vector((p.x - xc * U, p.y - 6.0, 0)).normalized()          # do eixo do corpo para fora
        lado = t.cross(out).normalized()
        out = lado.cross(t).normalized()
        a, b = lado * (larg * U / 2), out * (esp * U / 2)
        sec.append([bm.verts.new(p + a + b), bm.verts.new(p - a + b), bm.verts.new(p - a - b), bm.verts.new(p + a - b)])
    for k in range(len(sec) - 1):
        for q in range(4):
            f = bm.faces.new((sec[k][q], sec[k][(q + 1) % 4], sec[k + 1][(q + 1) % 4], sec[k + 1][q]))
            for lp in f.loops:
                lp[uv_l].uv = (0.02, 0.02)                                   # canto preto da sarja
    bm.faces.new(sec[0][::-1]); bm.faces.new(sec[-1])
    m = bpy.data.meshes.new(nome); bm.normal_update(); bm.to_mesh(m); bm.free()
    o = bpy.data.objects.new(nome, m); sc.collection.objects.link(o); o.data.materials.append(mat)
    return o


def anel(z, folga):
    """contorno do corpo na altura z (raios de fora para o centro), afastado 'folga' m."""
    c = Vector((xc * U, 6.0, z * U))
    pts = []
    for k in range(48):
        a = 2 * math.pi * k / 48
        d = Vector((math.sin(a), -math.cos(a), 0))
        loc, *_ = bvh.ray_cast(c + d * 60.0, -d, 60.0)
        r = (loc - c).length if loc else 15.0
        pts.append(((c + d * (r + folga * U)) / U)[:])
    return pts


extras = []
# cinta na cintura (por cima do avental na frente) e laço atrás
cinta = anel(1.0, OFF + 0.006)
extras.append(tira(cinta + [cinta[0]], 0.025, 0.003, 'cinta'))
bz = 1.0
c_atras = Vector(cinta[24])
for s in (-1, 1):
    pts = [c_atras + Vector((s * 0.015, 0.004, 0))]
    for k in range(1, 13):                                               # alça do laço
        a = k / 12 * 2 * math.pi
        pts.append(c_atras + Vector((s * (0.015 + 0.035 * (1 - math.cos(a)) / 2 * 2), 0.006 + 0.008 * math.sin(a / 2), 0.022 * math.sin(a))))
    extras.append(tira(pts, 0.022, 0.003, 'laco'))
    extras.append(tira([c_atras + Vector((s * 0.01, 0.006, -0.005)), c_atras + Vector((s * 0.03, 0.012, -0.12)),
                        c_atras + Vector((s * 0.04, 0.014, -0.25))], 0.022, 0.003, 'ponta'))
extras.append(tira([c_atras + Vector((-0.012, 0.004, 0)), c_atras + Vector((0.012, 0.004, 0))], 0.03, 0.012, 'no'))
# alça de pescoço: dos cantos do peitilho, por cima dos ombros junto ao pescoço, por trás da nuca
topo = grid[-1]
nk = arm.matrix_world @ arm.data.bones[TB['neck']].head_local / U
for s, i in ((-1, 0), (1, NX)):
    p0 = Vector(topo[i])
    lateral = Vector((nk.x + s * 0.065, nk.y - 0.01, nk.z - 0.03))
    pts = [p0, p0.lerp(lateral, 0.5) + Vector((0, -0.01, 0)), lateral, Vector((nk.x + s * 0.06, nk.y + 0.05, nk.z - 0.01)),
           Vector((nk.x + s * 0.02, nk.y + 0.075, nk.z - 0.02)), Vector((nk.x, nk.y + 0.078, nk.z - 0.02))]
    extras.append(tira(pts, 0.02, 0.003, 'alca'))
bpy.ops.object.select_all(action='DESELECT')
av.select_set(True)
for o in extras:
    o.select_set(True)
bpy.context.view_layer.objects.active = av
bpy.ops.object.join()
bpy.ops.object.shade_smooth()

# ---------------------------------------------------------------- pesos de pele
av.parent = arm
mod = av.modifiers.new('esqueleto', 'ARMATURE'); mod.object = arm
for vg in body.vertex_groups:
    av.vertex_groups.new(name=vg.name)
dt = av.modifiers.new('pesos', 'DATA_TRANSFER')
dt.object = body; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
dt.vert_mapping = 'POLYINTERP_NEAREST'; dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.context.view_layer.objects.active = av
bpy.ops.object.modifier_move_to_index(modifier='pesos', index=0)
bpy.ops.object.modifier_apply(modifier='pesos')
# saia: espalha os pesos na lateral (média de ±12 cm na mesma altura) para o pano acompanhar as duas pernas
idx = {g.index: g.name for g in av.vertex_groups}
W = [{idx[g.group]: g.weight for g in v.groups if g.weight > 1e-4} for v in av.data.vertices]
co = [v.co.copy() for v in av.data.vertices]
novo = []
for k, c in enumerate(co):
    if c.z / U > 0.92:
        novo.append(W[k]); continue
    acc, n = {}, 0
    for q, c2 in enumerate(co):
        if abs(c2.z - c.z) < 1.0 and abs(c2.x - c.x) < 18.0:
            for g, w in W[q].items():
                acc[g] = acc.get(g, 0) + w
            n += 1
    s = sum(acc.values()) or 1
    ws = {g: w / s for g, w in acc.items()}
    # pano solto: as pernas só empurram (35 %); o resto acompanha o quadril
    k_perna = 0.35 * min(1.0, (0.92 - c.z / U) / 0.25)
    pernas = {g: w for g, w in ws.items() if 'leg' in g}
    resto = 1 - sum(pernas.values())
    ws = {g: (w * k_perna if g in pernas else w) for g, w in ws.items()}
    ws[TB['hip']] = ws.get(TB['hip'], 0) + sum(pernas.values()) * (1 - k_perna)
    novo.append({g: w for g, w in ws.items() if w > 0.02})
for k, ws in enumerate(novo):
    for vg in av.vertex_groups:
        vg.remove([k])
    for g, w in ws.items():
        av.vertex_groups[g].add([k], w, 'REPLACE')

# ---------------------------------------------------------------- caminhada retargetada
arm.data.pose_position = 'POSE'
fr = imp(FRENT)
src = next(o for o in fr if o.type == 'ARMATURE')
andar_src = bpy.data.actions['andando']; andar_src.name = 'src_andando'
for a in list(bpy.data.actions):
    if a not in (parado, andar_src):
        bpy.data.actions.remove(a)
src.animation_data_create(); src.animation_data.action = andar_src
SB = {}
for b in src.data.bones:
    m = re.match(r'mixamorig:(\w+?)_\d+$', b.name)
    if m:
        SB[m.group(1)] = b.name
MAPA = [('Hips', 'hip'), ('Spine', 'spine_01'), ('Spine1', 'spine_02'), ('Spine2', 'spine_03'), ('Neck', 'neck'), ('Head', 'head')]
for s, t in (('Left', 'l'), ('Right', 'r')):
    MAPA += [(s + 'Shoulder', 'shoulder_' + t), (s + 'Arm', 'upperarm_' + t), (s + 'ForeArm', 'lowerarm_' + t), (s + 'Hand', 'hand_' + t),
             (s + 'UpLeg', 'upperleg_' + t), (s + 'Leg', 'lowerleg_' + t), (s + 'Foot', 'foot_' + t), (s + 'ToeBase', 'ball_' + t)]
MAPA = [(SB[a], TB[b]) for a, b in MAPA if a in SB and b in TB]
print('MAPA', len(MAPA))


def rest_q(o, bn):
    return (o.matrix_world @ o.data.bones[bn].matrix_local).to_quaternion()


# poses de repouso diferentes (frentista em A-pose, Sophia em T-pose): alinha a direção de cada osso
# até a articulação filha antes de aplicar a variação do frentista:
#   q_t = q_s · q_s_rest⁻¹ · A · q_t_rest,  A leva a direção de repouso da Sophia à do frentista
FILHO = {'Hips': ('Spine', 'spine_01'), 'Spine': ('Spine1', 'spine_02'), 'Spine1': ('Spine2', 'spine_03'),
         'Spine2': ('Neck', 'neck'), 'Neck': ('Head', 'head')}
for s_, t_ in (('Left', 'l'), ('Right', 'r')):
    FILHO.update({s_ + 'Shoulder': (s_ + 'Arm', 'upperarm_' + t_), s_ + 'Arm': (s_ + 'ForeArm', 'lowerarm_' + t_),
                  s_ + 'ForeArm': (s_ + 'Hand', 'hand_' + t_), s_ + 'Hand': (s_ + 'HandMiddle1', 'middle_01_' + t_),
                  s_ + 'UpLeg': (s_ + 'Leg', 'lowerleg_' + t_), s_ + 'Leg': (s_ + 'Foot', 'foot_' + t_),
                  s_ + 'Foot': (s_ + 'ToeBase', 'ball_' + t_)})
INV_SB = {v: k for k, v in SB.items()}


def head_w(o, bn):
    return o.matrix_world @ o.data.bones[bn].head_local


RQ = {}
for s, t in MAPA:
    A = Quaternion()
    f = FILHO.get(INV_SB[s])
    if f and f[0] in SB and f[1] in TB:
        ds = (head_w(src, SB[f[0]]) - head_w(src, s)).normalized()
        dt_ = (head_w(arm, TB[f[1]]) - head_w(arm, t)).normalized()
        A = dt_.rotation_difference(ds)
    RQ[s] = rest_q(src, s).inverted() @ A @ rest_q(arm, t)
hs_rest = (src.matrix_world @ src.data.bones[MAPA[0][0]].head_local)
ht_rest = (arm.matrix_world @ arm.data.bones[MAPA[0][1]].head_local)
k_alt = (ht_rest.z - (arm.matrix_world @ arm.data.bones[TB['foot_l']].head_local).z) / \
        (hs_rest.z - (src.matrix_world @ src.data.bones[SB['LeftFoot']].head_local).z)
f0, f1 = int(andar_src.frame_range[0]), int(andar_src.frame_range[1])
# média do quadril no ciclo (tira a deriva; a personagem anda no lugar)
media = Vector()
for f in range(f0, f1 + 1):
    sc.frame_set(f); media += (src.matrix_world @ src.pose.bones[MAPA[0][0]].matrix).translation
media /= (f1 - f0 + 1)
# pose de espera (quadro 0) para dedos/ossos sem par
arm.animation_data.action = parado
sc.frame_set(0)
espera = {pb.name: pb.rotation_quaternion.copy() for pb in arm.pose.bones}
andar = bpy.data.actions.new('andando')
arm.animation_data.action = andar
for pb in arm.pose.bones:
    pb.rotation_mode = 'QUATERNION'
    pb.location = (0, 0, 0); pb.rotation_quaternion = espera[pb.name]; pb.scale = (1, 1, 1)
mapeados = {t for _, t in MAPA}
for f in range(f0, f1 + 1):
    sc.frame_set(f)
    for pb in arm.pose.bones:
        if pb.name not in mapeados:
            pb.rotation_quaternion = espera[pb.name]
    for s, t in MAPA:
        ms = src.matrix_world @ src.pose.bones[s].matrix
        q = ms.to_quaternion() @ RQ[s]
        pbt = arm.pose.bones[t]
        cur = arm.matrix_world @ pbt.matrix
        pos = cur.translation
        if t == MAPA[0][1]:
            d = (ms.translation - media) * k_alt
            pos = ht_rest + Vector((d.x, d.y, (ms.translation.z - hs_rest.z) * k_alt))
        mwt = Matrix.LocRotScale(pos, q, cur.to_scale())
        pbt.matrix = arm.matrix_world.inverted() @ mwt
        bpy.context.view_layer.update()
    for pb in arm.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=f - f0)
        if pb.name == MAPA[0][1]:
            pb.keyframe_insert('location', frame=f - f0)
print('ANDANDO', f1 - f0 + 1, 'quadros, k_alt', round(k_alt, 3))
# remove o frentista
for o in fr:
    bpy.data.objects.remove(o, do_unlink=True)
bpy.data.actions.remove(andar_src)
for a in (parado, andar):
    a.use_fake_user = True
arm.animation_data.action = parado
# trilhas NLA: cada ação vira um clipe com o nome da trilha (remove a trilha 'Take 001' da importação)
for tr in list(arm.animation_data.nla_tracks):
    arm.animation_data.nla_tracks.remove(tr)
for a in (parado, andar):
    tr = arm.animation_data.nla_tracks.new(); tr.name = a.name
    tr.strips.new(a.name, 0, a)
arm.animation_data.action = None

bpy.ops.wm.save_as_mainfile(filepath=OUTB)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_skins=True, export_yup=True)
print('EXPORTADO', OUT)
