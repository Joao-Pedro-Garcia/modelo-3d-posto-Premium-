# Funções comuns aos scripts das peças (bpy headless).
# Referencial Three.js (Y para cima) → Blender (Z para cima) por t2b(); o glTF (+Y up) desfaz.
import bpy, bmesh, math, sys
from mathutils import Vector

scene = None


def reset():
    global scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    MATS.clear()


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return (argv[0] if argv else '/tmp/peca.glb'), (argv[1] if len(argv) > 1 else None)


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
    'grafite': (0x3a3d40, 0.35, 0.5), 'lixeira_cinza': (0x6f7376, 0, 0.6), 'concreto_banco': (0x8a8c8b, 0, 0.88),
    'ilha_topo': (0xd8d6d0, 0, 0.7), 'ilha_lado': (0xcac7bf, 0, 0.8),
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
    # deslocamento mínimo e único por nome: o otimizador (dedup) não funde materiais de nomes diferentes
    import zlib
    b.inputs['Roughness'].default_value = min(1.0, r + (zlib.crc32(name.encode()) % 97) * 1e-5)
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




def tris_report(ob):
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    mn = [min(v[i] for v in bb) for i in range(3)]
    mx = [max(v[i] for v in bb) for i in range(3)]
    print(f'OBJ {ob.name}: tris={tris} x[{mn[0]:.4f},{mx[0]:.4f}] y[{mn[2]:.4f},{mx[2]:.4f}] z[{-mx[1]:.4f},{-mn[1]:.4f}]')


def join(objs, name):
    for o in objs:
        if o.modifiers:
            apply_all(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    ob.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.00005)
    bpy.ops.object.mode_set(mode='OBJECT')
    tris_report(ob)
    return ob


def export(out_glb, out_blend):
    if out_blend:
        bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_texcoords=False, export_normals=True, export_materials='EXPORT')
    print('EXPORTADO', out_glb)


# ----------------------------------------------------------------- loft / tubo / torno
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
    bpy.context.scene.collection.objects.link(ob)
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


def tube(pts, r, mname, name='tubo', res=4, sides=10, taper=None, poly=False):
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
        bp.handle_left_type = bp.handle_right_type = ('VECTOR' if poly else 'AUTO')   # poly: cantos retos, sem estufar
    ob = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.active_object
    return finish(ob, mname, 0, smooth_angle=60)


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




def box_uv(ob):
    """UV em metros por projeção em caixa (eixo dominante da normal), no referencial Three.js:
    topo/fundo → (x, z); frentes (±z) → (x, y); laterais (±x) → (z, y)."""
    me = ob.data
    uvl = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    mw = ob.matrix_world
    for p in me.polygons:
        n = (mw.to_3x3() @ p.normal)
        nx, ny, nz = abs(n.x), abs(n.y), abs(n.z)   # Blender: x, y(= −z Three), z(= y Three)
        for li in p.loop_indices:
            v = mw @ me.vertices[me.loops[li].vertex_index].co
            X, Y, Z = v.x, v.z, -v.y   # Three.js
            if nz >= nx and nz >= ny:
                uv = (X, Z)
            elif ny >= nx:
                uv = (X, Y)
            else:
                uv = (Z, Y)
            uvl.data[li].uv = uv


def rot_apply(ob, rx=0.0, ry=0.0, rz=0.0):
    """Gira a peça em torno da própria origem (ângulos no referencial Three.js) e aplica."""
    ob.rotation_mode = 'XYZ'
    ob.rotation_euler = (rx, -rz, ry)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return ob


def export_uv(out_glb, out_blend):
    """Exporta com UV em metros (materiais com textura de madeira/escovado)."""
    # UV só nas peças com material de textura (madeira, MDF madeirado, escovados, granito, fibra);
    # nas demais a UV não é usada e só aumentaria o arquivo
    TEX = ('madeira_', 'mdf_preto_madeirado', 'aluminio', 'inox', 'granito_', 'tapete_fibra', 'painel_mel')
    for ob in bpy.data.objects:
        if ob.type != 'MESH':
            continue
        if any(m and m.name.startswith(TEX) for m in ob.data.materials):
            box_uv(ob)
        else:
            while ob.data.uv_layers:
                ob.data.uv_layers.remove(ob.data.uv_layers[0])
    if out_blend:
        bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT')
    print('EXPORTADO', out_glb)
