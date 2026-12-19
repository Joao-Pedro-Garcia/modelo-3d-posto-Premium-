import bpy, sys, math, mathutils
argv=sys.argv[sys.argv.index('--')+1:]; src,out=argv
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc=bpy.context.scene
sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.cycles.use_denoising=False
sc.render.resolution_x=960; sc.render.resolution_y=960
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=1.2
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=2.4
mn=mathutils.Vector((1e9,)*3); mx=-mn
for o in sc.objects:
    if o.type=='MESH':
        for c in o.bound_box:
            p=o.matrix_world@mathutils.Vector(c); mn=mathutils.Vector(map(min,mn,p)); mx=mathutils.Vector(map(max,mx,p))
print('BOX',[round(x,3) for x in mn],[round(x,3) for x in mx])
for nm,x,rz in [('frente',6,math.pi/2),('tras',-6,-math.pi/2)]:
    cam.location=(x,0,1.0); cam.rotation_euler=(math.pi/2,0,rz)
    sc.render.filepath=f'{out}_{nm}.png'; bpy.ops.render.render(write_still=True)
