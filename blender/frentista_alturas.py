import os
import bpy, json
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.environ.get('FR_DIR','/tmp/frentista')+'/dl/42da3640654a42c78d0fbb4b265391c9.glb')
o=bpy.data.objects['Object_7']; me=o.data; uv=me.uv_layers['UVMap'].data
json.dump([[ (o.matrix_world@p.center).z ]+[x for li in p.loop_indices for x in uv[li].uv] for p in me.polygons],open(os.environ.get('FR_DIR','/tmp/frentista')+'/fr/polyz.json','w'))
