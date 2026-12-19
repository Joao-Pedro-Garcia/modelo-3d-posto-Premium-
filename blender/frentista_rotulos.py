import os
# rotula cada texel da textura: 0 nada, 1 camisa, 2 calça, 3 sapato, 4 cabeça/pescoço, 5 antebraço/mão
import bpy, numpy as np, json
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.environ.get('FR_DIR','/tmp/frentista')+'/dl/42da3640654a42c78d0fbb4b265391c9.glb')
o=bpy.data.objects['Object_7']; me=o.data
uv=me.uv_layers.active.data
print('uv layers',[l.name for l in me.uv_layers], me.uv_layers.active.name)
gname={g.index:g.name.split(':')[-1].rsplit('_',1)[0] for g in o.vertex_groups}
def cls(n):
    if n in ('Spine','Spine1','Spine2','LeftShoulder','RightShoulder'): return 1
    if n in ('LeftArm','RightArm'): return 6
    if n in ('Hips','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg'): return 2
    if 'Foot' in n or 'Toe' in n: return 3
    if n in ('Neck','Head','HeadTop_End'): return 4
    return 5
vc=np.zeros(len(me.vertices),dtype=np.int8); vz=np.zeros(len(me.vertices))
for v in me.vertices:
    best=max(v.groups,key=lambda g:g.weight,default=None)
    vc[v.index]=cls(gname[best.group]) if best else 0; vz[v.index]=v.co.z
out=[]
for p in me.polygons:
    c=int(np.bincount(vc[list(p.vertices)],minlength=7).argmax())
    out.append([c]+[x for li in p.loop_indices for x in uv[li].uv])
json.dump(out,open(os.environ.get('FR_DIR','/tmp/frentista')+'/fr/polys.json','w')); print('ok',len(out))
