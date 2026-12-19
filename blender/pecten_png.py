# pecten.png a partir do contorno do projeto: node exporta pectenOutline/pectenGrooves em JSON;
# python3 pecten_png.py pecten.json pecten.png
import json, sys
from PIL import Image, ImageDraw, ImageChops
D=json.load(open(__import__('sys').argv[1]))
def render(H, out, bg=(0,0,0,0), red=(221,29,33,255), yel=(251,206,7,255)):
    SS=4; W=int(H*1.2); S=H*SS/105
    def pts(p): return [((x)*S+W*SS/2,(y)*S+H*SS/2) for x,y in p]
    img=Image.new('RGBA',(W*SS,H*SS),bg)
    d=ImageDraw.Draw(img); d.polygon(pts(D['outer']),fill=red)
    field=Image.new('L',img.size,0); ImageDraw.Draw(field).polygon(pts(D['field']),fill=255)
    gm=Image.new('L',img.size,0); g=ImageDraw.Draw(gm)
    for gr in D['grooves']: g.polygon(pts(gr),fill=255)
    yl=ImageChops.subtract(field,gm)
    img.paste(Image.new('RGBA',img.size,yel),(0,0),yl)
    img.resize((W,H),Image.LANCZOS).save(out)
render(256,__import__('sys').argv[2])
