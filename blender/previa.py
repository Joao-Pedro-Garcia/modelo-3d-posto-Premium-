# Prévia rápida (Cycles CPU) do .blend aberto: blender -b X.blend -P blender/previa.py -- saida_prefixo
import bpy, sys, math
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1]
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 900, 1100
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.75, 0.82, 0.9, 1); bg.inputs[1].default_value = 0.9
sun = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), 0, math.radians(30))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
def shot(name, loc, look, lens=35, hide_bico=True):
    for o in bpy.data.objects:
        if o.name == 'bico': o.hide_render = hide_bico
    cam.location = Vector(loc); d = Vector(look) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
    sc.render.filepath = f'{out}_{name}.png'; bpy.ops.render.render(write_still=True)
shot('frente', (1.6, -2.6, 1.6), (0, 0, 1.15), 30)
shot('cabeca', (0.35, -0.95, 1.5), (0.05, 0, 1.42), 40)
sc.render.resolution_x, sc.render.resolution_y = 700, 700
for o in bpy.data.objects:
    if o.name.startswith('bomba'): o.hide_render = True
shot('bico', (0.35, -0.12, 0.05), (0, -0.07, 0.0), 50, hide_bico=False)
