import os
# mapa de posição/normal (repouso) de cada texel: usado para projetar o logotipo no peito e nas costas
import bpy, numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.environ.get('FR_DIR','/tmp/frentista')+'/dl/42da3640654a42c78d0fbb4b265391c9.glb')
o=bpy.data.objects['Object_7']; me=o.data; me.calc_loop_triangles()
uv=me.uv_layers['UVMap'].data; mw=o.matrix_world
T=len(me.loop_triangles); A=np.zeros((T,3,8),np.float32)
for i,t in enumerate(me.loop_triangles):
    for k in range(3):
        li=t.loops[k]; v=me.vertices[me.loops[li].vertex_index]; p=mw@v.co; n=(mw.to_3x3()@v.normal).normalized()
        A[i,k]=[uv[li].uv[0],uv[li].uv[1],p.x,p.y,p.z,n.x,n.y,n.z]
np.save(os.environ.get('FR_DIR','/tmp/frentista')+'/fr/tris.npy',A); print('tris',T)
