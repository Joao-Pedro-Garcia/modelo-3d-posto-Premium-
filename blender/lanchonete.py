# Lanchonete Shell Select — comidas e utensílios para o pedido com preparo à vista e para comer.
# Salgados com 3 estados (inteiro, _m1 = 1 mordida, _m2 = 2 mordidas): a mordida é um corte de
# arcada (elipsoide + marcas de dentes) que expõe miolo/recheio com cor própria. Cores da casca e do
# miolo em cor por vértice (COLOR_0), materiais base brancos.
#   pao_queijo  — bola de 5 cm, base achatada, casca irregular com rachaduras claras e tostado no topo
#   coxinha     — gota de 9 cm empanada (farinha grossa), massa + recheio de frango com requeijão
#   pastel      — pastel de carne 15 × 9 cm, borda com marcas de garfo, bolhas de fritura
#   esfiha      — esfiha aberta Ø 10 cm, borda levantada, carne com tomate e salsinha
#   croissant   — meia-lua de 7 segmentos, brilho de ovo, camadas no corte
#   prato, guardanapo, pegador (inox), jarra_leite (inox), xicara_espresso, xicara_cappuccino,
#   pires_p, pires_g, colher, copo_americano; superfícies dos líquidos: liq_espresso (crema),
#   liq_cappuccino (espuma com coração e cacau), liq_cafe_leite
# Origem de cada peça na base (y = 0), frente em +z.
#   blender -b -P blender/lanchonete.py -- <saida.glb> <saida.blend>
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, noise
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'louca_branca': (0xf6f5f0, 0, 0.18), 'inox': (0xeceef0, 1, 0.35), 'papel_guardanapo': (0xfbfbf7, 0, 0.9),
    'vidro_copo': (0xe8f0f2, 0, 0.05), 'interior_escuro': (0x141516, 0, 0.8), 'plastico_preto': (0x1a1a1a, 0, 0.5),
    'casca': (0xffffff, 0, 0.62), 'miolo': (0xffffff, 0, 0.9), 'liquido': (0xffffff, 0, 0.25),
})
for n in ('casca', 'miolo', 'liquido'):
    m = mat(n)
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    ca = m.node_tree.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'
    m.node_tree.links.new(ca.outputs['Color'], b.inputs['Base Color'])


def lerp3(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def fbm(p, f, o=4):
    return noise.fractal(Vector(p) * f, 0.6, 2.0, o)


def deslocar(ob, fn):
    """fn(x, y, z) em metros (Three) → deslocamento ao longo da normal (m)."""
    me = ob.data
    me.update()
    for v in me.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y
        v.co += v.normal * fn(x, y, z)


def colorir(ob, casca_fn, miolo_fn):
    me = ob.data
    ca = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    me.color_attributes.active_color = ca
    nomes = [m.name for m in me.materials]
    for p in me.polygons:
        fn = miolo_fn if nomes[p.material_index].startswith('miolo') else casca_fn
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            r, g, b = fn(c.x, c.z, -c.y)
            ca.data[li].color_srgb = (r, g, b, 1.0)   # valores pensados em sRGB (cor de foto)


def malha(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    return ob


def corte(ob, cutter):
    """subtrai o cortador; tenta o solver rápido (FLOAT) e, se a malha sair quebrada, refaz com o
    EXACT tolerante (autointerseção da casca com relevo)."""
    cutter.data.materials.clear(); cutter.data.materials.append(mat('miolo'))
    if 'miolo' not in [m.name for m in ob.data.materials]:
        ob.data.materials.append(mat('miolo'))
    backup = ob.data.copy()
    n0 = len(ob.data.polygons)
    def caixa(me):
        xs = [v.co for v in me.vertices]
        return [min(c[i] for c in xs) for i in range(3)], [max(c[i] for c in xs) for i in range(3)]
    b0 = caixa(ob.data)
    for solver in ('FLOAT', 'EXACT'):
        md = ob.modifiers.new('cut', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.solver = solver
        if solver == 'EXACT':
            md.use_self = True; md.use_hole_tolerant = True
        md.material_mode = 'TRANSFER'; md.object = cutter
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier='cut')
        me = ob.data
        ok = len(me.polygons) > n0 * 0.5 and any(me.materials[p.material_index].name == 'miolo' for p in me.polygons)
        if ok:   # nada pode sair da caixa do salgado original (sobras do cortador = erro do solver)
            b1 = caixa(me)
            ok = all(b1[0][i] >= b0[0][i] - 0.0005 and b1[1][i] <= b0[1][i] + 0.0005 for i in range(3))
        if ok:
            break
        ob.data = backup.copy()
    bpy.data.objects.remove(cutter, do_unlink=True)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    im = [i for i, m in enumerate(ob.data.materials) if m.name == 'miolo']
    vistas = set()
    for f in bm.faces:
        if f.index in vistas:
            continue
        ilha, pilha = [], [f]
        while pilha:
            g = pilha.pop()
            if g.index in vistas:
                continue
            vistas.add(g.index); ilha.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in vistas:
                        pilha.append(h)
        if all(g.material_index in im for g in ilha):
            bmesh.ops.delete(bm, geom=ilha, context='FACES')
    bm.to_mesh(ob.data); bm.free()
    assert len(ob.data.polygons) > 50, 'corte apagou a malha de ' + ob.name


def mordida(ob, centro, direcao, r=0.026, n_dentes=5):
    """corte de arcada: elipsoide achatado no plano da mordida + marcas de dentes no contorno.
    centro/direcao no referencial Three; direcao = de onde vem a boca (horizontal)."""
    d = Vector(direcao).normalized()
    lado = Vector((-d.z, 0, d.x))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1, location=t2b(*centro))
    s = bpy.context.active_object
    s.scale = (r * 1.15, r * 1.15, r * 0.95)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    corte(ob, s)
    for k in range(n_dentes):                    # dentes: pequenos sulcos na borda da arcada
        a = math.pi * (k / (n_dentes - 1) - 0.5) * 0.9
        p = Vector(centro) + (-d * math.cos(a) + lado * math.sin(a)) * (r * 1.12)
        for dy in (0.0,):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.0042, location=t2b(p.x, p.y + dy, p.z))
            corte(ob, bpy.context.active_object)
    return ob


def tres_estados(construir, mord1, mord2, nome, casca_fn, miolo_fn):
    """constrói o inteiro e as versões mordidas (cada uma do zero, mesmo sorteio)."""
    for suf, ms in (('', []), ('_m1', [mord1]), ('_m2', [mord1, mord2])):
        ob = construir()
        ob.name = nome + suf + '_tmp'
        if 'miolo' not in [m.name for m in ob.data.materials]:
            ob.data.materials.append(mat('miolo'))
        for (c, dr, r) in ms:
            mordida(ob, c, dr, r)
        colorir(ob, casca_fn, miolo_fn)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.shade_smooth()
        ob.name = nome + suf


# ============================================================ PÃO DE QUEIJO
def pq_build():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=0.026, location=(0, 0, 0))
    ob = bpy.context.active_object
    ob.data.materials.append(mat('casca'))
    me = ob.data
    for v in me.vertices:
        x, y, z = v.co.x, v.co.z, -v.co.y
        k = 1 + 0.10 * fbm((x, y, z), 38, 3) + 0.035 * fbm((x, y, z), 140, 2)
        yy = y * 0.86 * k
        if yy < -0.011:
            yy = -0.011 - (yy + 0.011) * 0.12            # base achatada no tabuleiro
        # rachaduras (sulcos estreitos onde o ruído cruza zero, só na metade de cima)
        rach = math.exp(-(fbm((x, y, z), 60, 2) ** 2) / 0.0012) if y > 0.002 else 0
        kk = k * (1 - 0.06 * rach)
        v.co = Vector((x * kk, -z * kk, yy + 0.0125))
    return ob


def pq_casca(x, y, z):
    tost = max(0, (y - 0.012) / 0.014)
    rach = math.exp(-(fbm((x, y - 0.0125, z), 60, 2) ** 2) / 0.0012) if y > 0.014 else 0
    c = lerp3((0.88, 0.66, 0.33), (0.70, 0.43, 0.16), tost * 0.8 + 0.25 * fbm((x, y, z), 90, 2))
    return lerp3(c, (0.97, 0.88, 0.58), rach * 0.9)


def pq_miolo(x, y, z):
    v = 0.04 * fbm((x, y, z), 300, 2)
    return (0.97 + v, 0.92 + v, 0.66 + v)


tres_estados(pq_build, ((0.0, 0.017, 0.03), (0, 0, 1), 0.02), ((0.0, 0.013, 0.012), (0, 0, 1), 0.024), 'pao_queijo', pq_casca, pq_miolo)

# ============================================================ COXINHA
CX = [(0, 0), (0.022, 0.001), (0.033, 0.008), (0.037, 0.02), (0.035, 0.036), (0.028, 0.053), (0.018, 0.068), (0.009, 0.08), (0.003, 0.088), (0, 0.09)]


def cx_build():
    ob = lathe(CX, 'casca', n=48, name='coxinha')
    bpy.context.view_layer.objects.active = ob
    sd = ob.modifiers.new('sub', 'SUBSURF'); sd.levels = 2
    malha(ob)
    deslocar(ob, lambda x, y, z: 0.0012 * fbm((x, y, z), 260, 2) + 0.0009 * max(0, fbm((x, y, z), 700, 1)))
    return ob


def cx_casca(x, y, z):
    t = 0.5 + 0.5 * fbm((x, y, z), 500, 1)
    c = lerp3((0.62, 0.32, 0.10), (0.90, 0.58, 0.24), t)
    return lerp3(c, (0.78, 0.45, 0.16), 0.3)


def cx_miolo(x, y, z):
    r = math.hypot(x, z)
    R = max(0.004, dict(CX).get(0, 0) if False else 0.035 * math.sin(math.pi * min(1, y / 0.09)) + 0.004)
    if r > R * 0.72:                                   # massa (camada de 6–8 mm)
        return (0.95, 0.86, 0.60)
    f = fbm((x, y, z), 400, 2)                         # frango desfiado com requeijão
    return lerp3((0.97, 0.90, 0.68), (0.88, 0.62, 0.30), max(0, f) * 1.6)


tres_estados(cx_build, ((0.0, 0.082, 0.0), (0, 0, 1), 0.022), ((0.0, 0.066, 0.006), (0, 0, 1), 0.027), 'coxinha', cx_casca, cx_miolo)

# ============================================================ PASTEL DE CARNE (15 × 9 cm)
PA, PB = 0.075, 0.045


def pa_build():
    bm = bmesh.new()
    N, M = 60, 36
    top, bot = [], []
    for i in range(N + 1):
        for j in range(M + 1):
            u, v = -1 + 2 * i / N, -1 + 2 * j / M
            x, z = u * PA, v * PB
            s = max(abs(u) ** 4 + abs(v) ** 4, 0) ** 0.25          # superelipse
            borda = 0.12
            if s <= 1 - borda:
                h = 0.0125 * (1 - (s / (1 - borda)) ** 3) ** 0.5 + 0.0012
                h += 0.0012 * max(0, fbm((x, 0, z), 160, 2)) ** 2 * 3   # bolhas de fritura
            else:
                h = 0.0012 + 0.0007 * math.sin((math.atan2(v, u)) * 70) ** 2   # marcas do garfo
            top.append(bm.verts.new(t2b(x, 0.0145 + h, z)))
            bot.append(bm.verts.new(t2b(x, 0.0145 - h * 0.92, z)))
    for i in range(N):
        for j in range(M):
            a, b, c, d = i * (M + 1) + j, (i + 1) * (M + 1) + j, (i + 1) * (M + 1) + j + 1, i * (M + 1) + j + 1
            bm.faces.new((top[a], top[d], top[c], top[b]))
            bm.faces.new((bot[a], bot[b], bot[c], bot[d]))
    ring = [(i, 0) for i in range(N)] + [(N, j) for j in range(M)] + [(i, M) for i in range(N, 0, -1)] + [(0, j) for j in range(M, 0, -1)]
    for k in range(len(ring)):
        i0, j0 = ring[k]; i1, j1 = ring[(k + 1) % len(ring)]
        a, b = i0 * (M + 1) + j0, i1 * (M + 1) + j1
        bm.faces.new((top[a], top[b], bot[b], bot[a]))
    # arredonda os cantos (superelipse): projeta os vértices de fora para o contorno
    for v in bm.verts:
        x, z = v.co.x, -v.co.y
        u, w = x / PA, z / PB
        s = (abs(u) ** 4 + abs(w) ** 4) ** 0.25
        if s > 1:
            v.co.x, v.co.y = x / s, -z / s
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('pastel'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('pastel', me); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat('casca'))
    return ob


def pa_casca(x, y, z):
    b = max(0, fbm((x, 0, z), 160, 2))
    return lerp3((0.93, 0.74, 0.42), (0.76, 0.50, 0.20), 0.15 + b * 2.0 + 0.12 * fbm((x, y, z), 400, 1))


def pa_miolo(x, y, z):
    u, w = x / PA, z / PB
    s = (abs(u) ** 4 + abs(w) ** 4) ** 0.25
    if s > 0.8 or abs(y - 0.0145) > 0.0085:
        return (0.96, 0.88, 0.62)                        # massa
    f = fbm((x, y, z), 500, 2)
    return lerp3((0.42, 0.25, 0.13), (0.60, 0.38, 0.20), 0.5 + f)   # carne moída


tres_estados(pa_build, ((PA + 0.004, 0.0147, 0.0), (1, 0, 0), 0.026), ((PA - 0.018, 0.0147, 0.004), (1, 0, 0), 0.03), 'pastel', pa_casca, pa_miolo)

# ============================================================ ESFIHA ABERTA (Ø 10 cm)
def es_build():
    ob = lathe([(0, 0), (0.042, 0), (0.05, 0.006), (0.051, 0.013), (0.047, 0.018), (0.041, 0.0145)] + [(0.041 - k * 0.0034, 0.0148 + k * 0.00014) for k in range(1, 12)] + [(0, 0.0165)], 'casca', n=48, name='esfiha')
    bpy.context.view_layer.objects.active = ob
    sd = ob.modifiers.new('sub', 'SUBSURF'); sd.levels = 1
    malha(ob)
    deslocar(ob, lambda x, y, z: (0.0022 * max(0, fbm((x, y, z), 220, 2)) if math.hypot(x, z) < 0.04 and y > 0.012 else 0.0005 * fbm((x, y, z), 120, 2)))
    return ob


def es_casca(x, y, z):
    if math.hypot(x, z) < 0.041 and y > 0.012:           # cobertura: carne, tomate e salsinha
        f = fbm((x, y, z), 140, 2)
        if f > 0.5:
            return (0.78, 0.16, 0.10)
        if f < -0.55:
            return (0.22, 0.45, 0.14)
        return lerp3((0.36, 0.20, 0.10), (0.55, 0.30, 0.15), 0.5 + f)
    return lerp3((0.90, 0.68, 0.36), (0.72, 0.46, 0.20), max(0, (y - 0.006) / 0.012))


def es_miolo(x, y, z):
    return (0.95, 0.88, 0.66) if y < 0.0135 else (0.45, 0.25, 0.12)


tres_estados(es_build, ((0.0, 0.01, 0.052), (0, 0, 1), 0.024), ((0.006, 0.01, 0.032), (0, 0, 1), 0.028), 'esfiha', es_casca, es_miolo)

# ============================================================ CROISSANT
def cr_build():
    bm = bmesh.new()
    TS, RS, R = 48, 20, 0.045
    an = []
    for i in range(TS + 1):
        u = i / TS
        a = math.pi * 0.12 + u * math.pi * 0.76
        cx_, cz_ = math.cos(a) * R, math.sin(a) * R - 0.022
        seg = abs(math.cos(u * math.pi * 7))                 # 7 gomos
        rad = (0.006 + 0.021 * math.sin(math.pi * u) ** 0.8) * (0.9 + 0.12 * seg)
        anel = []
        for j in range(RS):
            b = 2 * math.pi * j / RS
            nx, ny, nz = math.cos(a) * math.cos(b), math.sin(b) * 0.78, math.sin(a) * math.cos(b)
            yy = max(-0.004, ny * rad)
            anel.append(bm.verts.new(t2b(cx_ + nx * rad, yy + 0.0165, cz_ + nz * rad)))
        an.append(anel)
    for i in range(TS):
        for j in range(RS):
            bm.faces.new((an[i][j], an[i][(j + 1) % RS], an[i + 1][(j + 1) % RS], an[i + 1][j]))
    bm.faces.new(an[0][::-1]); bm.faces.new(an[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('croissant'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('croissant', me); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat('casca'))
    return ob


def cr_casca(x, y, z):
    a = math.atan2(z + 0.022, x)
    u = (a - math.pi * 0.12) / (math.pi * 0.76)
    lin = abs(math.cos(u * math.pi * 7))
    return lerp3((0.62, 0.36, 0.12), (0.86, 0.58, 0.26), lin * 0.8 + 0.2 * fbm((x, y, z), 200, 1) + max(0, (0.012 - y) / 0.02))


def cr_miolo(x, y, z):
    return (0.97, 0.90, 0.68) if int(y * 900) % 2 else (0.90, 0.78, 0.52)   # camadas folhadas


tres_estados(cr_build, ((0.044, 0.016, -0.004), (1, 0, 0.3), 0.022), ((0.03, 0.016, 0.01), (1, 0, 0.3), 0.026), 'croissant', cr_casca, cr_miolo)

# ============================================================ UTENSÍLIOS
lathe([(0, 0), (0.05, 0), (0.052, 0.002), (0.05, 0.004), (0.06, 0.006), (0.088, 0.012), (0.095, 0.016), (0.097, 0.0175),
       (0.094, 0.017), (0.086, 0.0135), (0.058, 0.0085), (0, 0.0085)], 'louca_branca', n=64, name='prato')
# guardanapo de papel dobrado em triângulo, com vincos (0,8 mm)
gb = bmesh.new()
pts = [(-0.075, -0.075), (0.075, -0.075), (-0.075, 0.075)]
NN = 14
grid = {}
for i in range(NN + 1):
    for j in range(NN + 1 - i):
        x = -0.075 + 0.15 * i / NN; z = -0.075 + 0.15 * j / NN
        h = 0.0004 + 0.0012 * abs(fbm((x, 0, z), 30, 2)) + (0.0008 if abs(x - z) < 0.004 else 0)
        grid[i, j] = gb.verts.new(t2b(x, h, z))
for i in range(NN):
    for j in range(NN - i):
        gb.faces.new((grid[i, j], grid[i + 1, j], grid[i, j + 1]))
        if j < NN - i - 1:
            gb.faces.new((grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]))
gme = bpy.data.meshes.new('guardanapo'); gb.to_mesh(gme); gb.free()
gob = bpy.data.objects.new('guardanapo', gme); bpy.context.scene.collection.objects.link(gob)
gob.data.materials.append(mat('papel_guardanapo'))
so = gob.modifiers.new('e', 'SOLIDIFY'); so.thickness = 0.0008; malha(gob)
# xícaras (parede de 3–4 mm, alça) e pires
def xicara(nome, R, H):
    prof = [(0, 0), (R * 0.55, 0), (R * 0.62, 0.006), (R * 0.85, H * 0.25), (R, H * 0.8), (R * 1.02, H), (R * 0.95, H),
            (R * 0.92, H * 0.8), (R * 0.78, H * 0.28), (R * 0.5, H * 0.12), (0, H * 0.12)]
    c = lathe(prof, 'louca_branca', n=48, name=nome)
    a = tube([(R * 0.98, H * 0.78, 0), (R * 1.45, H * 0.74, 0), (R * 1.5, H * 0.45, 0), (R * 1.25, H * 0.3, 0), (R * 0.88, H * 0.3, 0)],
             0.0045 * R / 0.035, 'louca_branca', name='alca')
    return join([c, a], nome)


xicara('xicara_espresso', 0.031, 0.058)
xicara('xicara_cappuccino', 0.045, 0.072)
for nome, R in (('pires_p', 0.062), ('pires_g', 0.078)):
    lathe([(0, 0), (R * 0.45, 0), (R * 0.47, 0.003), (R * 0.42, 0.006), (R * 0.47, 0.0075), (R * 0.9, 0.012), (R, 0.016),
           (R * 0.98, 0.0172), (R * 0.88, 0.0135), (R * 0.47, 0.0095), (0, 0.0095)], 'louca_branca', n=48, name=nome)
# colher de café inox
cb = tube([(0.0, 0.002, -0.055), (0.0, 0.003, -0.02), (0.0, 0.004, 0.01), (0.0, 0.006, 0.035)], 0.0022, 'inox', name='cabo')
bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1, location=t2b(0, 0.007, 0.05))
co = bpy.context.active_object; co.scale = (0.012, 0.018, 0.004)
bpy.ops.object.transform_apply(scale=True)
cut(co, [cutter_box(0.03, 0.01, 0.04, 0, 0.0115, 0.05)], 'inox')
finish(co, 'inox')
join([cb, co], 'colher')
# copo americano (190 ml, facetado) para o café com leite
copo = lathe([(0, 0), (0.028, 0), (0.0285, 0.002), (0.03, 0.03), (0.036, 0.09), (0.0362, 0.092), (0.0335, 0.092), (0.0275, 0.032),
              (0.026, 0.006), (0, 0.006)], 'vidro_copo', n=24, name='copo_americano')   # 24 faces = facetas
# pegador de salgado (inox, 25 cm) e jarra de leite (350 ml)
pg = []
for s in (-1, 1):
    pg.append(tube([(0, 0.012, -0.12), (s * 0.006, 0.012, -0.05), (s * 0.016, 0.01, 0.06), (s * 0.012, 0.004, 0.115)], 0.0035, 'inox', name='braco', sides=6))
    pg.append(box(0.016, 0.004, 0.022, s * 0.012, 0.004, 0.118, 'inox', 0.001, name='garra'))
pg.append(cyl(0.008, 0.016, 0, 0.012, -0.122, 'inox', axis='x', n=16, name='mola'))
join(pg, 'pegador')
jar = lathe([(0, 0), (0.036, 0), (0.038, 0.004), (0.04, 0.05), (0.035, 0.095), (0.036, 0.1), (0.0335, 0.1), (0.032, 0.095),
             (0.037, 0.05), (0.035, 0.006), (0, 0.006)], 'inox', n=40, name='jarra')
bico = tube([(0, 0.095, 0.03), (0, 0.1, 0.045), (0, 0.103, 0.052)], 0.009, 'inox', name='bico')
ab = tube([(0, 0.088, -0.036), (0, 0.09, -0.06), (0, 0.04, -0.062), (0, 0.025, -0.04)], 0.005, 'inox', name='alca')
join([jar, bico, ab], 'jarra_leite')


# superfícies dos líquidos (disco Ø 1 com cor por vértice; o Three escala pelo raio interno)
def disco(nome, fn):
    bpy.ops.mesh.primitive_circle_add(vertices=64, radius=1, fill_type='TRIFAN', location=(0, 0, 0))
    ob = bpy.context.active_object; ob.name = nome
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.subdivide(number_cuts=10); bpy.ops.object.mode_set(mode='OBJECT')
    ob.data.materials.append(mat('liquido'))
    colorir(ob, fn, fn)
    return ob


def crema(x, y, z):
    r = math.hypot(x, z)
    t = 0.5 + 0.5 * fbm((x, 0, z), 6, 2)
    return lerp3((0.55, 0.33, 0.15), (0.78, 0.55, 0.30), t * (1 - r * 0.5))


def coracao(x, y, z):
    # espuma clara com coração no centro e borda de café; pó de cacau salpicado
    xx, zz = x / 0.62, -z / 0.62 + 0.15
    h = (xx * xx + zz * zz - 0.3) ** 3 - xx * xx * zz ** 3
    r = math.hypot(x, z)
    if r > 0.9:
        c = (0.62, 0.40, 0.22)
    elif h < 0:
        c = (0.98, 0.95, 0.88)
    else:
        c = lerp3((0.78, 0.58, 0.38), (0.93, 0.86, 0.74), 0.6 + 0.3 * fbm((x, 0, z), 5, 2))
    if fbm((x, 0, z), 40, 1) > 0.45:
        c = lerp3(c, (0.35, 0.2, 0.1), 0.6)
    return c


def leite(x, y, z):
    return lerp3((0.76, 0.58, 0.38), (0.86, 0.72, 0.52), 0.5 + 0.4 * fbm((x, 0, z), 4, 2))


disco('liq_espresso', crema); disco('liq_cappuccino', coracao); disco('liq_cafe_leite', leite)

for ob in bpy.data.objects:
    if ob.type == 'MESH':
        tris_report(ob)
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                          export_texcoords=False, export_normals=True, export_materials='EXPORT', export_vertex_color='ACTIVE')
print('EXPORTADO', OUT_GLB)
