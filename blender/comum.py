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
