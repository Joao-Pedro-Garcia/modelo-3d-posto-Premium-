# Prepara um carro baixado do Sketchfab (CC BY) para o posto:
#   - remove peças soltas gigantes (chão, fundo de estúdio) e esqueleto (aplica a pose);
#   - gira para a frente apontar para +X, apoia no chão (y = 0), centraliza e escala para o
#     comprimento real informado;
#   - acha as 4 rodas pelos pneus (ilhas de malha redondas, encostadas no chão, nos cantos) e
#     separa cada roda (pneu + aro + parafusos + disco) em roda_DE / roda_DDi / roda_TE / roda_TDi;
#   - o resto vira "carroceria"; reduz faces se passar de MAX_FACES.
# blender -b -P blender/carro_pronto.py -- entrada.glb saida.glb <frente: +y|-y|+x|-x> <comprimento_m>
import bpy, bmesh, sys, math, mathutils
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, FRENTE, COMP = argv[0], argv[1], argv[2], float(argv[3])
MAX_FACES = 160000

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc = bpy.context.scene

# --- aplica esqueleto na pose de REPOUSO (portas fechadas) e transforma tudo em malhas no mundo
for o in sc.objects:
    if o.type == 'ARMATURE': o.data.pose_position = 'REST'
    if o.animation_data: o.animation_data_clear()
bpy.context.view_layer.update()
for o in list(sc.objects):
    if o.type == 'MESH':
        for m in list(o.modifiers):
            if m.type == 'ARMATURE':
                bpy.context.view_layer.objects.active = o
                try: bpy.ops.object.modifier_apply(modifier=m.name)
                except Exception: o.modifiers.remove(m)
meshes = [o for o in sc.objects if o.type == 'MESH']
for o in meshes:
    mw = o.matrix_world.copy()
    o.parent = None
    o.matrix_world = mw
for o in list(sc.objects):
    if o.type != 'MESH':
        bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
for o in sc.objects:
    o.select_set(True)
    if o.data.users > 1: o.data = o.data.copy()
bpy.context.view_layer.objects.active = sc.objects[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def bbox(objs):
    mn = Vector((1e9,) * 3); mx = -mn
    for o in objs:
        for v in o.data.vertices:
            mn = Vector(map(min, mn, v.co)); mx = Vector(map(max, mx, v.co))
    return mn, mx

# --- mantém só o conjunto do carro: objetos que tocam a caixa da peça com mais faces (ampliada 30 %)
objs = list(sc.objects)
# 1º: peças gigantes (chão/fundo de estúdio) — muito maiores que a peça com mais faces
main = max(objs, key=lambda o: len(o.data.polygons))
dmain = (bbox([main])[1] - bbox([main])[0]).length
for o in objs:
    a_, b_ = bbox([o])
    if (b_ - a_).length > 2.2 * dmain:
        print('descartado (gigante)', o.name, [round(x, 2) for x in (b_ - a_)]); bpy.data.objects.remove(o)
objs = list(sc.objects)
# caixa robusta: percentis 3–97 % dos centros dos objetos (ponderados pelas faces), ampliada
pts = []
for o in objs:
    a_, b_ = bbox([o]); c_ = (a_ + b_) / 2
    pts += [c_] * max(1, len(o.data.polygons) // 500)
def pct(vals, q): vals = sorted(vals); return vals[min(len(vals) - 1, int(q * len(vals)))]
mn = Vector([pct([p[i] for p in pts], 0.03) for i in range(3)]); mx = Vector([pct([p[i] for p in pts], 0.97) for i in range(3)])
ext = mx - mn
lo, hi = mn - Vector((max(ext.x, 1e-3),) * 3) * 0.6, mx + Vector((max(ext.x, 1e-3),) * 3) * 0.6
for o in objs:
    a, b = bbox([o])
    if o.name.startswith('Icosphere') or any(b[i] < lo[i] or a[i] > hi[i] for i in range(3)) or (b - a).length > 3 * ext.length:
        print('descartado', o.name, [round(x, 2) for x in (b - a)])
        bpy.data.objects.remove(o)
# --- orientação: frente → +X ; escala para o comprimento real ; chão em z = 0 ; centro em x/y
rot = {'+x': 0, '-x': math.pi, '+y': -math.pi / 2, '-y': math.pi / 2}[FRENTE]
M = mathutils.Matrix.Rotation(rot, 4, 'Z')
for o in sc.objects:
    o.data.transform(M)
mn, mx = bbox(sc.objects)
k = COMP / (mx.x - mn.x)
ctr = (mn + mx) / 2
T = mathutils.Matrix.Scale(k, 4) @ mathutils.Matrix.Translation(Vector((-ctr.x, -ctr.y, -mn.z)))
for o in sc.objects:
    o.data.transform(T)
mn, mx = bbox(sc.objects)
print('DIM', [round(v, 3) for v in (mx - mn)], 'escala', round(k, 4))
L, W = mx.x - mn.x, mx.y - mn.y

# --- ilhas de malha (partes conectadas) de cada objeto
def ilhas(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    seen, out = set(), []
    for f in bm.faces:
        if f.index in seen: continue
        stack, comp = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop(); comp.append(g.index)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen: seen.add(h.index); stack.append(h)
        vs = {v for i in comp for v in bm.faces[i].verts}
        a = Vector((min(v.co.x for v in vs), min(v.co.y for v in vs), min(v.co.z for v in vs)))
        b = Vector((max(v.co.x for v in vs), max(v.co.y for v in vs), max(v.co.z for v in vs)))
        out.append((comp, a, b))
    bm.free()
    return out

ISL = {o.name: ilhas(o) for o in sc.objects}
# pneus: ilhas redondas (altura ≈ comprimento) perto do chão, nos 4 cantos. Alguns modelos têm o
# pneu inteiro numa ilha; outros só os dois flancos (discos finos): junta os redondos de mesmo centro.
cand = []
for name, lst in ISL.items():
    for comp, a, b in lst:
        e = b - a
        if not (0.4 < e.z < 0.95): continue
        if abs(e.x - e.z) > 0.2 * e.z: continue
        if e.y > 0.5 or a.z > 0.12: continue
        c = (a + b) / 2
        if abs(c.y) < W * 0.2 or abs(c.x) < L * 0.2: continue
        cand.append((name, comp, a, b, c, len(comp)))
rodas = {}
for (fx, sy, nome) in ((1, 1, 'roda_DE'), (1, -1, 'roda_DDi'), (-1, 1, 'roda_TE'), (-1, -1, 'roda_TDi')):
    q = [c for c in cand if c[4].x * fx > 0 and c[4].y * sy > 0]
    if not q: print('SEM PNEU', nome); continue
    big = max(q, key=lambda c: ((c[3] - c[2]).z, abs(c[4].y)))
    cx, cz = big[4].x, big[4].z
    mesmo = [c for c in q if abs(c[4].x - cx) < 0.04 and abs(c[4].z - cz) < 0.04 and (c[3] - c[2]).z > (big[3] - big[2]).z * 0.8]
    a = Vector((min(c[2].x for c in mesmo), min(c[2].y for c in mesmo), min(c[2].z for c in mesmo)))
    b = Vector((max(c[3].x for c in mesmo), max(c[3].y for c in mesmo), max(c[3].z for c in mesmo)))
    rodas[nome] = (big[0], big[1], a, b, (a + b) / 2, 0)
print('PNEUS', {k: [round(v, 3) for v in (r[2] + r[3]) / 2] + ['larg', round((r[3] - r[2]).y, 3)] for k, r in rodas.items()})

# junta em cada roda as ilhas que ficam dentro do cilindro do pneu (aro, parafusos, disco)
sel = {}   # nome do objeto → {índice da face: roda}
for nome, (oname, comp, a, b, c, _) in rodas.items():
    r = (b - a).z / 2
    y0, y1 = (a.y, b.y)
    inner = 0.16   # até 16 cm para dentro (disco/cubo)
    ylo, yhi = (y0 - inner, y1 + 0.01) if c.y > 0 else (y0 - 0.01, y1 + inner)
    for on, lst in ISL.items():
        for comp2, a2, b2 in lst:
            c2 = (a2 + b2) / 2
            if (Vector((c2.x, c2.z)) - Vector((c.x, c.z))).length > r * 0.98: continue
            # a ilha inteira dentro do quadrado do pneu (para-lama e forro de caixa de roda ficam fora)
            if a2.x < c.x - r * 1.03 or b2.x > c.x + r * 1.03 or a2.z < c.z - r * 1.03 or b2.z > c.z + r * 1.03: continue
            if a2.y < ylo or b2.y > yhi: continue
            if (b2 - a2).y > 0.5: continue
            for i in comp2: sel.setdefault(on, {})[i] = nome

def separa(o, faces, novo):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bm.faces.ensure_lookup_table()
    keep = bmesh.new(); bm2 = bm.copy()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in faces], context='FACES')
    bm2.faces.ensure_lookup_table()
    fs = set(faces)
    bmesh.ops.delete(bm2, geom=[f for f in bm2.faces if f.index not in fs], context='FACES')
    me = bpy.data.meshes.new(novo); bm2.to_mesh(me)
    for m in o.data.materials: me.materials.append(m)
    nob = bpy.data.objects.new(novo, me); sc.collection.objects.link(nob)
    bm.to_mesh(o.data); bm.free(); bm2.free(); keep.free()
    return nob

pedacos = {n: [] for n in rodas}
for on, fmap in sel.items():
    o = bpy.data.objects[on]
    by = {}
    for i, n in fmap.items(): by.setdefault(n, []).append(i)
    # separa uma roda de cada vez (índices mudam depois de apagar: refaz o mapa por posição)
    for n, faces in by.items():
        pass
    # mais simples: separa todas as faces de rodas num objeto e depois divide por posição
    allf = list(fmap.keys())
    tmp = separa(o, allf, on + '_rodas')
    for n, (oname, comp, a, b, c, _) in rodas.items():
        bm = bmesh.new(); bm.from_mesh(tmp.data); bm.faces.ensure_lookup_table()
        dead = [f for f in bm.faces if not ((f.calc_center_median().x > 0) == (c.x > 0) and (f.calc_center_median().y > 0) == (c.y > 0))]
        bmesh.ops.delete(bm, geom=dead, context='FACES')
        me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free()
        for m in tmp.data.materials: me.materials.append(m)
        part = bpy.data.objects.new(n + '_p', me); sc.collection.objects.link(part)
        pedacos[n].append(part)
    bpy.data.objects.remove(tmp)

def juntar(objs, nome):
    objs = [o for o in objs if o and len(o.data.polygons)]
    if not objs: return None
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    ob = bpy.context.active_object; ob.name = nome; ob.data.name = nome
    return ob

for n, parts in pedacos.items():
    r = juntar(parts, n)
    if r:
        # origem no centro da roda (o Three gira em torno da origem do nó)
        c = (rodas[n][2] + rodas[n][3]) / 2   # centro do PNEU (eixo de giro), não da caixa do conjunto
        r.data.transform(mathutils.Matrix.Translation(-c)); r.location = c
        print('RODA', n, 'faces', len(r.data.polygons), 'centro', [round(v, 3) for v in c])
corpo = juntar([o for o in sc.objects if not o.name.startswith('roda_')], 'carroceria')
# remove material/UV extras sem uso e reduz faces se preciso
def reduz(o, alvo):
    if len(o.data.polygons) <= alvo: return
    d = o.modifiers.new('reduz', 'DECIMATE'); d.ratio = alvo / len(o.data.polygons)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='reduz')
for o in sc.objects:
    if o.name.startswith('roda_'): reduz(o, 6000)
reduz(corpo, MAX_FACES - sum(len(o.data.polygons) for o in sc.objects if o.name.startswith('roda_')))
for o in list(sc.objects):
    if not len(o.data.polygons): bpy.data.objects.remove(o)
print('FACES', {o.name: len(o.data.polygons) for o in sc.objects})
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                          export_image_format='AUTO')
print('EXPORTADO', OUT)
