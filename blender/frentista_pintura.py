import os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
D=os.environ.get('FR_DIR','/tmp/frentista')+'/fr/'
import json
from PIL import ImageDraw
def raster(js, mode, val):
    P=json.load(open(D+js)); S=1024; img=Image.new(mode,(S,S),0); d=ImageDraw.Draw(img)
    for p in P: d.polygon([(p[1+2*k]*S,(1-p[2+2*k])*S) for k in range((len(p)-1)//2)],fill=val(p[0]))
    return np.array(img)
np.save(D+'label.npy',raster('polys.json','L',int)); np.save(D+'z.npy',raster('polyz.json','F',float))
src=np.asarray(Image.open(D+'tex0.jpeg').convert('RGB')).astype(np.float32)/255
lab=np.load(D+'label.npy')
# preenche texels sem rótulo com o rótulo mais próximo (costuras)
idx=ndimage.distance_transform_edt(lab==0,return_distances=False,return_indices=True)
lab=lab[tuple(idx)]
hsv=np.asarray(Image.open(D+'tex0.jpeg').convert('HSV')).astype(np.float32)/255
h,s,v=hsv[...,0]*360,hsv[...,1],hsv[...,2]
skin=(h>=5)&(h<=38)&(s>=0.18)&(s<=0.66)&(v>=0.12)&(v<=0.85)
orange=(h>=8)&(h<=40)&(s>0.66)&(v>0.45)
blue=(h>=185)&(h<=260)&(s>0.12)
navy=blue&(v<0.30)&(s>0.40)
greyish=(s<0.12)
Z=np.load(D+'z.npy'); Z=Z[tuple(idx)]
HEM=1.39
cloth=(blue|orange|navy)
torso=(lab==1)&~((Z>2.30)&skin)
shirt=torso|((lab==6)&~skin)|((lab==2)&(Z>=HEM)&~skin)|((lab==5)&(navy|orange)&(Z>=HEM))
shirt|=(lab==4)&(Z<2.36)&~skin
shirt|=(lab==4)&(Z<2.45)&(navy|orange|(blue&(v<0.45)))
pants=((lab==2)&(Z<HEM)&~skin)|((lab==3)&blue&(v>0.3))|((lab==5)&(Z<HEM)&blue&~navy)
# limpeza: abre/fecha para não deixar pontinhos
shirt=ndimage.binary_closing(ndimage.binary_opening(shirt,iterations=1),iterations=2)
pants=ndimage.binary_closing(pants,iterations=2)&~shirt
lum=src@np.array([0.299,0.587,0.114],np.float32)
def shade(mask,sig):
    L=ndimage.gaussian_filter(np.where(mask,lum,0),sig); W=ndimage.gaussian_filter(mask.astype(np.float32),sig)+1e-4
    m=L/W; med=np.median(m[mask]); return np.clip(m/med,0.55,1.35)
rng=np.random.default_rng(3); noise=rng.normal(0,0.018,lab.shape).astype(np.float32)
out=src.copy()
red=np.array([0.62,0.04,0.06],np.float32)       # vermelho do uniforme (foto 03), em sRGB
khaki=np.array([0.66,0.64,0.58],np.float32)      # calça clara cinza-bege (fotos 02/03)
fine=lambda m: np.clip(lum/ (ndimage.gaussian_filter(lum,1.5)+1e-3),0.85,1.15)  # trama fina do tecido
sh=np.ones(lab.shape,np.float32)
for part in (shirt&orange, shirt&~orange):
    if part.sum()>100: sh[part]=np.clip(shade(part,14),0.86,1.12)[part]
sh=np.where(shirt,ndimage.gaussian_filter(sh,2),sh); ph=shade(pants,6)*np.clip(fine(pants),0.94,1.06)
out[pants]=np.clip(khaki*(ph[pants,None])+noise[pants,None],0,1)
# ---- logotipo Shell (pecten) projetado no peito esquerdo e nas costas, pelo mapa de posições
PM=np.load(D+'posmap.npy'); NM=np.load(D+'nmap.npy'); MM=np.load(D+'pmask.npy')
PECT=np.asarray(Image.open(D+'../pecten.png').convert('RGBA')).astype(np.float32)/255   # pecten.png: blender/pecten_png.py
def stamp(img, cx, cz, h, front):
    w=h*PECT.shape[1]/PECT.shape[0]
    x,y,z=PM[...,0],PM[...,1],PM[...,2]
    u=((x-cx) if front else (cx-x))/w+0.5; v=(cz-z)/h+0.5
    sel=MM&shirt&(u>=0)&(u<1)&(v>=0)&(v<1)&((NM[...,1]<-0.35) if front else (NM[...,1]>0.35))
    iu=np.clip((u[sel]*PECT.shape[1]).astype(int),0,PECT.shape[1]-1); iv=np.clip((v[sel]*PECT.shape[0]).astype(int),0,PECT.shape[0]-1)
    c=PECT[iv,iu]; a=c[:,3:4]
    tint=np.clip(sh[sel,None],0.9,1.08)        # mantém a sombra das dobras do tecido sobre o bordado
    img[sel]=img[sel]*(1-a)+c[:,:3]*tint*a
def variante(cor, nome):
    img=out.copy()
    img[shirt]=np.clip(cor*(sh[shirt,None])+noise[shirt,None],0,1)
    stamp(img, 0.17, 2.04, 0.12, True)     # peito esquerdo (≈ 7,5 cm)
    stamp(img, 0.0, 2.0, 0.28, False)      # costas (≈ 17 cm)
    img=np.clip(img,0,1)                   # sem estouro (amarelo × sombra > 1 virava verde no uint8)
    Image.fromarray((img*255).astype(np.uint8)).save(D+nome+'.jpg',quality=92)
    Image.fromarray((img*255).astype(np.uint8)).resize((768,768)).save(D+nome+'_p.png')
variante(red, 'tex0_uniforme')
variante(np.array([0.93,0.93,0.91],np.float32), 'tex0_branco')   # uniforme branco (um frentista)
print('camisa',shirt.mean(),'calca',pants.mean())

# relevo (normal map): camisa e calça sem os emblemas/letras do uniforme original
nrm=np.asarray(Image.open(D+'tex2.jpeg').convert('RGB')).astype(np.float32)
m=(shirt|pants)
nb=np.stack([ndimage.gaussian_filter(nrm[...,c],5) for c in range(3)],-1)
flat=np.array([128,128,255],np.float32)
nrm[m]=nb[m]*0.6+flat*0.4
Image.fromarray(nrm.astype(np.uint8)).save(D+'tex2_uniforme.jpg',quality=92)
# rugosidade/metal (G/B): tecido fosco uniforme na camisa e calça
mr=np.asarray(Image.open(D+'tex1.png').convert('RGB')).copy()
mr[...,1][m]=215; mr[...,2][m]=0
Image.fromarray(mr).save(D+'tex1_uniforme.png')
