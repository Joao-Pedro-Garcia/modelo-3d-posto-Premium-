# Bomba de combustível (dispenser) — modelada no Blender por script.
# Uso: blender -b -P blender/bomba.py -- <saida.glb> <saida.blend>
#
# Mesmas medidas e mesmos pontos de encaixe do construtor Three.js (forecourt.js → bomba()):
# largura 1,30 m, altura 2,35 m, profundidade 0,62 m. Nada sai do volume original.
# Referencial Three.js (Y para cima, faces dos bicos em ±Z) é convertido para o Blender
# (Z para cima) por t2b(); o exportador glTF (+Y up) desfaz a conversão.
# Peças dinâmicas (displays, adesivos, placa BOX, topper, mangueiras, LED) continuam no Three.js.
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT_GLB = argv[0] if argv else '/tmp/bomba.glb'
OUT_BLEND = argv[1] if len(argv) > 1 else None

W, H, D = 1.3, 2.35, 0.62
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def t2b(x, y, z):
    return Vector((x, -z, y))


def srgb(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f((c >> 16) & 255), f((c >> 8) & 255), f(c & 255), 1)


MATS = {}
# nomes = materiais do projeto (Materials.js); o Three.js troca pelos dele ao carregar
MAT_DEF = {
    'metal_branco': (0xf2f2ef, 0.15, 0.38), 'inox': (0xeceef0, 1, 0.55), 'cromado': (0xf4f5f6, 1, 0.1),
    'metal_cinza': (0x8c9096, 0.5, 0.5), 'latao': (0xc9a453, 1, 0.32), 'plastico_preto': (0x1a1a1a, 0, 0.5),
    'metal_preto': (0x202224, 0.6, 0.45), 'interior_escuro': (0x141516, 0, 0.8), 'junta': (0x9aa0a6, 0, 0.6),
    'tecla': (0xc9cdd1, 0.7, 0.3), 'alu_fundido': (0x8c9096, 0.85, 0.32), 'grip_fuel': (0xf2b900, 0, 0.55),
    'borracha': (0x151515, 0, 0.8),
}


def mat(name):
    if name in MATS:
        return MATS[name]
    c, m_, r = MAT_DEF[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = srgb(c)
    b.inputs['Metallic'].default_value = m_
    b.inputs['Roughness'].default_value = r
    MATS[name] = m
    return m


def finish(ob, mname, bevel=0.0, seg=3, smooth_angle=35):
    ob.data.materials.append(mat(mname))
    if bevel > 0:
        md = ob.modifiers.new('bevel', 'BEVEL')
        md.width = bevel
        md.segments = seg
        md.limit_method = 'ANGLE'
        md.angle_limit = math.radians(30)
        md.harden_normals = False
    for p in ob.data.polygons:
        p.use_smooth = True
    es = ob.modifiers.new('split', 'EDGE_SPLIT')
    es.split_angle = math.radians(smooth_angle)
    return ob


def apply_all(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def box(w, h, d, x, y, z, mname, bevel=0.0, seg=3, name='box'):
    bpy.ops.mesh.primitive_cube_add(size=1, location=t2b(x, y, z))
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(ob, mname, bevel, seg)


def cyl(r, h, x, y, z, mname, axis='y', n=24, bevel=0.0, r2=None, name='cyl'):
    # eixo no referencial Three.js: 'y' (vertical) ou 'z' (para a face)
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=t2b(x, y, z))
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r2, depth=h, location=t2b(x, y, z))
    ob = bpy.context.active_object
    ob.name = name
    if axis == 'z':
        ob.rotation_euler = (math.pi / 2, 0, 0)
    elif axis == 'x':
        ob.rotation_euler = (0, math.pi / 2, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return finish(ob, mname, bevel, 2)


def cut(target, cutters, mname='interior_escuro'):
    """Subtrai cortadores (rasgos, rebaixos); as faces novas recebem o material escuro."""
    for c in cutters:
        c.data.materials.clear()
        c.data.materials.append(mat(mname))
    bpy.ops.object.select_all(action='DESELECT')
    for c in cutters:
        c.select_set(True)
    bpy.context.view_layer.objects.active = cutters[0]
    if len(cutters) > 1:
        bpy.ops.object.join()
    cobj = bpy.context.active_object
    # a malha-alvo precisa ter o material escuro como slot para receber as faces do corte
    if mat(mname).name not in [m.name for m in target.data.materials]:
        target.data.materials.append(mat(mname))
    md = target.modifiers.new('cut', 'BOOLEAN')
    md.operation = 'DIFFERENCE'
    md.solver = 'EXACT'
    md.material_mode = 'TRANSFER'
    md.object = cobj
    # ordem: chanfro → corte → split de normais
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_move_to_index(modifier='cut', index=1 if 'bevel' in target.modifiers else 0)
    apply_all(target)
    bpy.data.objects.remove(cobj, do_unlink=True)
    return target


def cutter_box(w, h, d, x, y, z):
    bpy.ops.mesh.primitive_cube_add(size=1, location=t2b(x, y, z))
    ob = bpy.context.active_object
    ob.scale = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return ob


def cutter_cyl(r, h, x, y, z, axis='y', n=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=t2b(x, y, z))
    ob = bpy.context.active_object
    if axis == 'z':
        ob.rotation_euler = (math.pi / 2, 0, 0)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return ob


parts = {'corpo': [], 'gabinete': [], 'cabeca': []}


def add(group, ob):
    apply_all(ob)
    parts[group].append(ob)
    return ob


# ------------------------------------------------------------------ rodapé inox + chumbadores
add('corpo', box(W + 0.02, 0.08, D + 0.02, 0, 0.04, 0, 'inox', 0.008, name='rodape'))
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * (W / 2 - 0.04), sz * (D / 2 - 0.04)
        add('corpo', cyl(0.016, 0.003, x, 0.0815, z, 'inox', n=20, name='arruela'))
        add('corpo', cyl(0.011, 0.012, x, 0.089, z, 'metal_cinza', n=6, bevel=0.0012, name='porca'))
        add('corpo', cyl(0.0055, 0.01, x, 0.099, z, 'metal_cinza', n=12, name='rosca'))

# ------------------------------------------------------------------ gabinete hidráulico com portas
CAB_W, CAB_H, CAB_D, CAB_Y0 = W * 0.92, 0.86, D * 0.86, 0.08
core = box(CAB_W, CAB_H, CAB_D - 0.016, 0, CAB_Y0 + CAB_H / 2, 0, 'metal_branco', 0.02, name='gabinete')
add('gabinete', core)
INNER = W / 2 - 0.14  # face interna das colunas (0,51 m)
for s in (-1, 1):
    zf = s * (CAB_D / 2 - 0.004)
    for x0, x1 in ((-INNER + 0.004, -0.003), (0.003, INNER - 0.004)):
        dw = x1 - x0
        door = box(dw, 0.775, 0.008, (x0 + x1) / 2, 0.122 + 0.3875, zf, 'metal_branco', 0.0028, name='porta')
        # venezianas (6 rasgos) na metade alta da porta
        cs = [cutter_box(dw * 0.62, 0.011, 0.03, (x0 + x1) / 2, 0.745 + i * 0.024, zf) for i in range(6)]
        cut(door, cs)
        add('gabinete', door)
        # lâminas inclinadas dentro dos rasgos
        for i in range(6):
            bl = box(dw * 0.6, 0.002, 0.012, (x0 + x1) / 2, 0.745 + i * 0.024, zf - s * 0.004, 'interior_escuro', name='lamina')
            bl.rotation_euler = (s * math.radians(35), 0, 0)
            bpy.context.view_layer.objects.active = bl
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
            add('gabinete', bl)
        # fechadura com rebaixo e parafusos Allen
        lx = x1 - 0.05 if x0 < 0 else x0 + 0.05
        add('gabinete', cyl(0.013, 0.006, lx, 0.7, zf + s * 0.006, 'cromado', axis='z', n=24, bevel=0.0015, name='fechadura'))
        add('gabinete', box(0.0025, 0.012, 0.002, lx, 0.7, zf + s * 0.0095, 'interior_escuro', name='chave'))
        for xx in (x0 + 0.02, x1 - 0.02):
            for yy in (0.15, 0.875):
                add('gabinete', cyl(0.0065, 0.003, xx, yy, zf + s * 0.0055, 'inox', axis='z', n=12, bevel=0.001, name='parafuso'))
                add('gabinete', cyl(0.0024, 0.0012, xx, yy, zf + s * 0.0072, 'interior_escuro', axis='z', n=6, name='sextavado'))
    # faixa superior acima das portas (friso horizontal real)
    add('gabinete', box(2 * INNER - 0.008, 0.026, 0.008, 0, 0.92, zf, 'metal_branco', 0.0025, name='faixa'))

# ------------------------------------------------------------------ colunas do pórtico (rasgos de ventilação)
for sx in (-1, 1):
    cx = sx * (W / 2 - 0.07)
    col = box(0.14, H - 0.24, D, cx, 0.08 + (H - 0.24) / 2, 0, 'metal_branco', 0.018, name='coluna')  # termina sob a travessa
    cs = []
    # frente e verso, parte alta: 3 x 22 rasgos
    for s in (-1, 1):
        for r in range(22):
            for c in range(3):
                cs.append(cutter_box(0.026, 0.0065, 0.012, cx + (c - 1) * 0.034, H - 0.73 + r * 0.021, s * (D / 2)))
        # junta horizontal entre a chapa perfurada e a coluna
        cs.append(cutter_box(0.15, 0.004, 0.006, cx, H - 0.77, s * (D / 2)))
    # face externa: parte alta (5 x 22) e parte baixa (5 x 10)
    for r in range(22):
        for c in range(5):
            cs.append(cutter_box(0.012, 0.0065, 0.05, cx + sx * (0.07), H - 0.73 + r * 0.021, (c - 2) * 0.085))
    for r in range(10):
        for c in range(5):
            cs.append(cutter_box(0.012, 0.0065, 0.05, cx + sx * (0.07), 0.16 + r * 0.021, (c - 2) * 0.085))
    cut(col, cs)
    add('corpo', col)

# ------------------------------------------------------------------ travessa superior + friso cinza
add('corpo', box(W, 0.16, D, 0, H - 0.08, 0, 'metal_branco', 0.03, seg=4, name='travessa'))
add('corpo', box(W * 0.97, 0.03, D * 1.03, 0, H - 0.01, 0, 'metal_cinza', 0.008, name='friso'))

# saídas das mangueiras (giratório, colar e conector de segurança sextavado) — 4 por face
for s in (-1, 1):
    for i in range(4):
        x = (-0.42 + i * 0.28) * 0.9
        oy, oz = H - 0.2, s * 0.18
        add('corpo', cyl(0.034, 0.006, x, H - 0.163, oz, 'metal_cinza', n=24, bevel=0.0015, name='flange'))
        add('corpo', cyl(0.022, 0.05, x, oy + 0.03, oz, 'metal_cinza', n=24, bevel=0.002, name='giratorio'))
        add('corpo', cyl(0.028, 0.012, x, oy + 0.005, oz, 'cromado', n=24, bevel=0.002, name='colar'))
        add('corpo', cyl(0.024, 0.07, x, oy - 0.04, oz, 'latao', n=24, bevel=0.002, name='breakaway'))
        for yy in (-0.004, -0.076):
            add('corpo', cyl(0.029, 0.014, x, oy + yy, oz, 'cromado', n=6, bevel=0.0015, name='sextavado'))
        add('corpo', cyl(0.0255, 0.004, x, oy - 0.04, oz, 'interior_escuro', n=24, name='ranhura'))

# ------------------------------------------------------------------ cabeça eletrônica
HW, HH, HD, HY = W * 0.74, 0.55, D * 0.7, 1.15 + 0.275
head = box(HW, HH, HD, 0, HY, 0, 'metal_branco', 0.03, seg=4, name='cabeca')
cs = []
for s in (-1, 1):
    for k in range(5):  # grelhas laterais (rasgos horizontais) nas duas laterais
        cs.append(cutter_box(0.03, 0.007, HD * 0.4, s * (HW / 2), 1.5 + k * 0.022, 0))
cut(head, cs)
add('cabeca', head)
for s in (-1, 1):
    zf = s * (D * 0.35 + 0.002)
    # moldura do display com janela rebaixada (o LCD dinâmico fica dentro, no Three.js)
    bez = box(0.58, 0.36, 0.03, -0.1, 1.48, zf - s * 0.008, 'plastico_preto', 0.008, name='moldura')
    cut(bez, [cutter_box(0.52, 0.31, 0.03, -0.1, 1.48, zf + s * 0.0155)])  # fundo da janela logo à frente da cabeça
    add('cabeca', bez)
    # viseira anti-reflexo
    add('cabeca', box(0.6, 0.012, 0.05, -0.1, 1.675, zf + s * 0.02, 'metal_branco', 0.004, name='viseira'))
    # teclado: carcaça, 12 teclas com bisel, leitor de cartão e saída de cupom
    kp = box(0.16, 0.22, 0.03, 0.3, 1.46, zf + s * 0.008, 'plastico_preto', 0.008, name='teclado')
    cut(kp, [cutter_box(0.135, 0.15, 0.01, 0.3, 1.465, zf + s * 0.025)])
    add('cabeca', kp)
    for k in range(12):
        add('cabeca', box(0.03, 0.026, 0.009, 0.3 + ((k % 3) - 1) * 0.04, 1.52 - (k // 3) * 0.036, zf + s * 0.0245, 'tecla', 0.003, name='tecla'))
    rd = box(0.125, 0.022, 0.016, 0.3, 1.6, zf + s * 0.022, 'plastico_preto', 0.005, name='leitor')
    cut(rd, [cutter_box(0.095, 0.0035, 0.02, 0.3, 1.6, zf + s * 0.03)])
    add('cabeca', rd)
    pr = box(0.11, 0.014, 0.014, 0.3, 1.34, zf + s * 0.022, 'plastico_preto', 0.004, name='cupom')
    cut(pr, [cutter_box(0.09, 0.003, 0.02, 0.3, 1.34, zf + s * 0.029)])
    add('cabeca', pr)
    # parafusos da tampa da cabeça
    for xx in (-HW / 2 + 0.03, HW / 2 - 0.03):
        for yy in (1.19, 1.66):
            add('cabeca', cyl(0.006, 0.003, xx, yy, s * (HD / 2 + 0.0005), 'inox', axis='z', n=12, name='parafuso'))

    # coldres (receptáculos) dos bicos: bota com copo rebaixado e aba frontal
    for i in range(4):
        x = -0.42 + i * 0.28
        hz = s * (D * 0.44 + 0.045)
        bt = box(0.085, 0.1, 0.085, x, 1.02, hz, 'plastico_preto', 0.012, name='coldre')
        cut(bt, [cutter_cyl(0.026, 0.08, x, 1.07, hz + s * 0.006, n=24)])
        add('corpo', bt)
        add('corpo', box(0.07, 0.02, 0.014, x, 0.95 + 0.012, hz - s * 0.034, 'plastico_preto', 0.004, name='suporte'))

# ------------------------------------------------------------------ bico de abastecimento
# Referencial do bico (Three.js): punho no eixo Y, descarga para +Z no topo, mangueira embaixo.
def loft(sections, mname, n=20, name='loft', subd=1, e=2.6):
    """sections: (y, rx, rz, x0, z0) — anéis superelípticos ao longo de Y."""
    bm = bmesh.new()
    rings = []
    for (y, rx, rz, x0, z0) in sections:
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            ca, sa = math.cos(a), math.sin(a)
            px = rx * math.copysign(abs(ca) ** (2 / e), ca)
            pz = rz * math.copysign(abs(sa) ** (2 / e), sa)
            ring.append(bm.verts.new(t2b(x0 + px, y, z0 + pz)))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(n):
            bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    if subd:
        md = ob.modifiers.new('sub', 'SUBSURF')
        md.levels = subd
        md.render_levels = subd
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return finish(ob, mname, 0, smooth_angle=60)


def tube(pts, r, mname, name='tubo', res=4, sides=10, taper=None):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = max(1, sides // 4 - 1)
    cu.use_fill_caps = True
    cu.resolution_u = res
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = t2b(*p)
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    return finish(ob, mname, 0, smooth_angle=60)


bico = []
# corpo fundido (cabeça) e punho com capa colorida (ranhuras)
# corpo fundido achatado nas laterais e alongado para a descarga (não uma "bola")
bico.append(loft([(0.045, 0.017, 0.026, 0, 0.004), (0.062, 0.018, 0.032, 0, 0.011), (0.084, 0.018, 0.035, 0, 0.018),
                  (0.104, 0.016, 0.032, 0, 0.021), (0.117, 0.012, 0.022, 0, 0.018)], 'alu_fundido', name='cabeca_bico', e=3.4))
bico.append(loft([(-0.075, 0.019, 0.022, 0, -0.008), (-0.06, 0.02, 0.024, 0, -0.006), (-0.04, 0.021, 0.026, 0, -0.004),
                  (0.0, 0.022, 0.027, 0, 0), (0.048, 0.021, 0.026, 0, 0.004)], 'grip_fuel', name='punho'))
for i in range(5):
    y = -0.06 + i * 0.022
    bico.append(loft([(y, 0.0218, 0.0266, 0, -0.008 + (y + 0.075) * 0.1), (y + 0.003, 0.0218, 0.0266, 0, -0.008 + (y + 0.078) * 0.1)],
                     'grip_fuel', n=20, name='estria', subd=0))  # nervuras moldadas na própria capa
# bico de descarga com mola helicoidal real
bico.append(tube([(0, 0.098, 0.035), (0, 0.104, 0.1), (0, 0.088, 0.17), (0, 0.07, 0.215)], 0.0105, 'cromado', name='descarga', sides=12))
spring = []
for k in range(70):
    t = k / 69
    a = t * 2 * math.pi * 7
    zc = 0.055 + t * 0.075
    spring.append((0.0125 * math.cos(a), 0.101 - t * 0.004 + 0.0125 * math.sin(a), zc))
bico.append(tube(spring, 0.0018, 'inox', name='mola', res=2, sides=6))
bico.append(cyl(0.0085, 0.02, 0, 0.068, 0.222, 'inox', axis='z', n=16, r2=0.0105, name='ponteira'))
bico[-1].rotation_euler = (math.radians(-20), 0, 0)
# alavanca (gatilho) e guarda-mão
bico.append(tube([(0, 0.055, 0.03), (0, 0.02, 0.05), (0, -0.035, 0.052), (0, -0.06, 0.045)], 0.007, 'alu_fundido', name='gatilho', sides=8))
bico.append(tube([(0, 0.08, 0.04), (0, 0.05, 0.085), (0, -0.03, 0.09), (0, -0.075, 0.06), (0, -0.078, 0.02)], 0.0055, 'metal_preto', name='guarda', sides=8))
# pino do gatilho
bico.append(cyl(0.004, 0.03, 0, 0.055, 0.03, 'inox', axis='x', n=10, name='pino'))
# giratório e ponteira da mangueira
bico.append(cyl(0.017, 0.035, 0, -0.092, -0.008, 'alu_fundido', n=24, bevel=0.002, name='giratorio_bico'))
bico.append(cyl(0.019, 0.01, 0, -0.11, -0.008, 'metal_preto', n=6, bevel=0.0012, name='sextavado_bico'))
for ob in bico:
    apply_all(ob)

# ------------------------------------------------------------------ juntar e exportar


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    ob.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # junta vértices duplicados (sem mudar forma) e limpa
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.00005)
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob


final = [join(parts['corpo'], 'bomba_corpo'), join(parts['gabinete'], 'bomba_gabinete'),
         join(parts['cabeca'], 'bomba_cabeca'), join(bico, 'bico')]
for ob in final:
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    mn = [min(v[i] for v in bb) for i in range(3)]
    mx = [max(v[i] for v in bb) for i in range(3)]
    # imprime no referencial Three.js (x, y, z) = (bx, bz, -by)
    print(f'OBJ {ob.name}: tris={tris} x[{mn[0]:.4f},{mx[0]:.4f}] y[{mn[2]:.4f},{mx[2]:.4f}] z[{-mx[1]:.4f},{-mn[1]:.4f}]')

if OUT_BLEND:
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', use_selection=True, export_apply=True,
                          export_yup=True, export_texcoords=False, export_normals=True, export_materials='EXPORT')
print('EXPORTADO', OUT_GLB)
