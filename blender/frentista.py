import os
# Ordem: modelo do Sketchfab (42da3640654a42c78d0fbb4b265391c9, CC BY) em $FR_DIR/dl/; pecten.png em $FR_DIR;
# blender -b -P frentista_rotulos.py; blender -b -P frentista_alturas.py; blender -b -P frentista_posicoes.py;
# python3 frentista_pintura.py; blender -b -P frentista.py -- saida.glb saida.blend; gltf-transform optimize (meshopt, webp 1024).
# frentista: modelo "Mapontes v2" (Marcelo-Apontes, CC BY) com uniforme repintado,
# boné vermelho modelado aqui, malha reduzida e só as animações usadas.
import bpy, bmesh, math, sys, mathutils
argv=sys.argv[sys.argv.index('--')+1:]; OUT_GLB, OUT_BLEND = argv[0], argv[1]
D=os.environ.get('FR_DIR','/tmp/frentista')+'/'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=D+'dl/42da3640654a42c78d0fbb4b265391c9.glb')
bpy.data.objects.remove(bpy.data.objects['Icosphere'])
body=bpy.data.objects['Object_7']; arm=bpy.data.objects['GLTF_created_0']
body.name='frentista_corpo'
# só a UV principal
me=body.data
while len(me.uv_layers)>1: me.uv_layers.remove(me.uv_layers[-1])
# textura repintada
mat=body.active_material; mat.name='frentista_pele_uniforme'
for n in mat.node_tree.nodes:
    if n.type=='TEX_IMAGE' and n.image and n.image.colorspace_settings.name=='sRGB':
        n.image=bpy.data.images.load(D+'fr/tex0_uniforme.jpg'); n.image.pack()
    elif n.type=='TEX_IMAGE' and n.image and n.outputs[0].links and n.outputs[0].links[0].to_node.type=='SEPARATE_COLOR':
        im=bpy.data.images.load(D+'fr/tex1_uniforme.png'); im.colorspace_settings.name='Non-Color'; n.image=im; im.pack()
    elif n.type=='TEX_IMAGE' and n.image and 'tex2' not in n.image.name and n.outputs[0].links and n.outputs[0].links[0].to_node.type=='NORMAL_MAP':
        im=bpy.data.images.load(D+'fr/tex2_uniforme.jpg'); im.colorspace_settings.name='Non-Color'; n.image=im; im.pack()
# malha mais leve (89k → ~30k faces), antes do esqueleto
dec=body.modifiers.new('reduz','DECIMATE'); dec.ratio=0.34
bpy.context.view_layer.objects.active=body
bpy.ops.object.modifier_move_to_index(modifier='reduz',index=0)
bpy.ops.object.modifier_apply(modifier='reduz')
print('faces',len(body.data.polygons))
# animações: só parado / andando / olhando em volta
keep={'wait.001':'parado','walk.001':'andando','look_around.001':'olhando'}
for a in list(bpy.data.actions):
    if a.name in keep: a.name=keep[a.name]; a.use_fake_user=True
    else: bpy.data.actions.remove(a)
# NLA: uma faixa por animação para o exportador
ad=arm.animation_data or arm.animation_data_create(); ad.action=None
for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
for nm in ['parado','andando','olhando']:
    tr=ad.nla_tracks.new(); tr.name=nm; tr.strips.new(nm,1,bpy.data.actions[nm]); tr.mute=True
# boné: medidas pela cabeça (pose de repouso)
for t in ad.nla_tracks: t.mute=(t.name!='parado')
bpy.context.scene.frame_set(1); bpy.context.view_layer.update()
mw=arm.matrix_world
hb=arm.data.bones['mixamorig:Head_35']; tb=arm.data.bones['mixamorig:HeadTop_End_34']
head=mw@hb.head_local; top=mw@tb.head_local
# vértices da cabeça para achar o raio e a frente
inv=body.matrix_world
dg=bpy.context.evaluated_depsgraph_get(); ev=body.evaluated_get(dg).to_mesh()
pb=arm.pose.bones['mixamorig:Head_35']; hm=mw@pb.matrix   # cabeça na pose
hinv=hm.inverted()
loc=[hinv@(body.matrix_world@v.co) for v in ev.vertices]
hl=(hinv@(mw@arm.pose.bones['mixamorig:HeadTop_End_34'].head))
print('topo no espaço do osso',tuple(round(x,3) for x in hl))
up=hl.normalized()
H=hl.length
band=[p for p in loc if 0.25*H < p.dot(up) < 0.45*H]
# frente = direção do nariz (ponto mais afastado do eixo da cabeça na altura dos olhos/nariz)
def radial(p): return p-up*p.dot(up)
nose=max(band,key=lambda p: radial(p).length)
fr=radial(nose).normalized(); rt=fr.cross(up).normalized()
B=mathutils.Matrix(((rt.x,-fr.x,up.x,0),(rt.y,-fr.y,up.y,0),(rt.z,-fr.z,up.z,0),(0,0,0,1)))   # local do boné → osso
Binv=B.inverted()
cl=[Binv@p for p in loc]
pts=[p for p in cl if p.z > 0.35*H]
top=[p for p in pts if p.z>0.6*H]
cx=sum(p.x for p in top)/len(top); cy=sum(p.y for p in top)/len(top)
rx=max(abs(p.x-cx) for p in pts if p.z>0.55*H); ry=max(abs(p.y-cy) for p in pts if p.z>0.55*H); zt=max(p.z for p in pts)
print('cabeça local',round(cx,3),round(cy,3),round(rx,3),round(ry,3),'topo',round(zt,3),'H',round(H,3))
CAPM=hm@B
# ---- boné (frente = -Y)
K=1/2.869
zb=zt-0.055
cap_mat=bpy.data.materials.new('bone_vermelho'); cap_mat.use_nodes=True
bs=cap_mat.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value=(0.33,0.006,0.009,1); bs.inputs['Roughness'].default_value=0.75
bs.inputs['Sheen Weight'].default_value=0.4
bm=bmesh.new()
bmesh.ops.create_uvsphere(bm,u_segments=40,v_segments=20,radius=1)
bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z< -1e-4],context='VERTS')
for v in bm.verts:
    ang=math.atan2(v.co.y,v.co.x); seam=1-0.035*max(0,math.cos(6*ang))**40*(1-abs(v.co.z))
    v.co.x*=rx*1.07*seam; v.co.y*=ry*1.03*seam; v.co.z*=(zt-zb)*1.14*(1-0.012*(1-max(0,math.cos(6*ang))**40))
    v.co.x+=cx; v.co.y+=cy+0.004*0; v.co.z+=zb
crown=bpy.data.meshes.new('bone_copa'); bm.to_mesh(crown); bm.free()
oc=bpy.data.objects.new('bone_copa',crown); bpy.context.collection.objects.link(oc)
s=oc.modifiers.new('esp','SOLIDIFY'); s.thickness=0.0045; s.offset=1
# aba: faixa curva na frente, inclinada para baixo
bm=bmesh.new(); N=24; L=0.05
ring=[];out=[]
for i in range(N+1):
    a=math.radians(-90-75+150*i/N)    # -165..-15 graus → frente (-Y)
    x=cx+math.cos(a)*rx*1.07; y=cy+0.004*0+math.sin(a)*ry*1.03
    f=math.sin(math.pi*i/N)            # mais comprida no meio
    ex=math.cos(a)*L*f*0.55; ey=math.sin(a)*L*(0.25+0.75*f)
    ring.append(bm.verts.new((x,y,zb+0.002)))
    out.append(bm.verts.new((x+ex,y+ey,zb-0.012*f-0.004*(1-f))))
for i in range(N): bm.faces.new((ring[i],ring[i+1],out[i+1],out[i]))
# curvatura lateral da aba (pontas descem)
for i,v in enumerate(out):
    t=abs(i/N-0.5)*2; v.co.z-=0.008*t*t
brim=bpy.data.meshes.new('bone_aba'); bm.to_mesh(brim); bm.free()
ob=bpy.data.objects.new('bone_aba',brim); bpy.context.collection.objects.link(ob)
s=ob.modifiers.new('esp','SOLIDIFY'); s.thickness=0.005; s.offset=0
sub=ob.modifiers.new('suave','SUBSURF'); sub.levels=1; sub.render_levels=1
# botão no topo
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.008,segments=16,ring_count=8,location=(cx,cy+0.004*0,zt+(zt-zb)*0.06+0.002))
btn=bpy.context.active_object; btn.name='bone_botao'; btn.scale.z=0.5
for o in (oc,ob,btn):
    o.matrix_world=CAPM@o.matrix_world
    o.data.materials.append(cap_mat)
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_smooth()
# logotipo Shell na frente da copa: faixa que acompanha a curvatura, 0,8 mm acima do tecido
logo_mat=bpy.data.materials.new('bone_logo'); logo_mat.use_nodes=True
nt=logo_mat.node_tree; bsdf=nt.nodes['Principled BSDF']
ti=nt.nodes.new('ShaderNodeTexImage'); ti.image=bpy.data.images.load(D+'pecten.png'); ti.image.pack()
nt.links.new(ti.outputs['Color'],bsdf.inputs['Base Color']); nt.links.new(ti.outputs['Alpha'],bsdf.inputs['Alpha'])
bsdf.inputs['Roughness'].default_value=0.6
logo_mat.blend_method='BLEND' if hasattr(logo_mat,'blend_method') else None
RX,RY,RZ=rx*1.07,ry*1.03,(zt-zb)*1.14
LH=0.031; LW=LH*1.13            # ≈ 5,5 × 6,2 cm reais
bm=bmesh.new(); uvl=bm.loops.layers.uv.new('UVMap')
NU,NV=10,8; G=[]
for j in range(NV+1):
    zz=zb+0.012+LH*j/NV; el=math.asin(min(0.999,(zz-zb)/RZ))
    row=[]
    for i in range(NU+1):
        a=(i/NU-0.5)*LW/(RX*math.cos(el))      # azimute a partir de −Y
        k=1.0+(0.0045+0.0008)/min(RX,RY)   # casca do boné tem 4,5 mm para fora
        row.append(bm.verts.new((cx+RX*math.cos(el)*math.sin(a)*k, cy-RY*math.cos(el)*math.cos(a)*k, zb+RZ*math.sin(el)*k)))
    G.append(row)
for j in range(NV):
    for i in range(NU):
        f=bm.faces.new((G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i]))
        for l,(ii,jj) in zip(f.loops,((i,j),(i+1,j),(i+1,j+1),(i,j+1))): l[uvl].uv=(ii/NU, jj/NV)
lm=bpy.data.meshes.new('bone_logo'); bm.to_mesh(lm); bm.free()
lo=bpy.data.objects.new('bone_logo',lm); bpy.context.collection.objects.link(lo); lo.data.materials.append(logo_mat)
lo.matrix_world=CAPM@lo.matrix_world
bpy.context.view_layer.objects.active=lo; lo.select_set(True); bpy.ops.object.shade_smooth()
# assenta o logotipo na casca do boné: raio de fora para dentro até a superfície, +1 mm
from mathutils.bvhtree import BVHTree
dg=bpy.context.evaluated_depsgraph_get()
bvh=BVHTree.FromObject(oc, dg)   # copa já com espessura (coords do objeto = mundo, matriz aplicada abaixo)
inv=oc.matrix_world.inverted(); ctr_l=sum((v.co for v in oc.data.vertices), mathutils.Vector())/len(oc.data.vertices)
for v in lo.data.vertices:
    pw=inv@(lo.matrix_world@v.co); d=(pw-ctr_l).normalized()
    hit=bvh.ray_cast(pw+d*0.05, -d, 0.2)
    if hit[0] is not None: v.co=lo.matrix_world.inverted()@(oc.matrix_world@(hit[0]+d*0.0012))
# une as 3 peças e prende ao osso da cabeça
bpy.ops.object.select_all(action='DESELECT')
for o in (oc,ob,btn,lo): o.select_set(True)
for o in (oc,ob,btn):
    if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
bpy.context.view_layer.objects.active=oc; bpy.ops.object.join(); oc.name='frentista_bone'
uvl_=oc.data.uv_layers['UVMap']; uvl_.active=True; uvl_.active_render=True
mwo=oc.matrix_world.copy()
oc.parent=arm; oc.parent_type='BONE'; oc.parent_bone='mixamorig:Head_35'
bpy.context.view_layer.update(); oc.matrix_world=mwo
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS', export_image_format='JPEG', export_jpeg_quality=85, export_apply=False)
print('exportado')
