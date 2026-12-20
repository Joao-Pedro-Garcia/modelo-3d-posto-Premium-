# Textura do avental da atendente (sarja preta, debrum vermelho, Pecten + "Shell Select" bordados,
# bolso com pesponto). Mesmo contorno de blender/atendente.py (largura w(z)).
#   python3 blender/avental_tex.py <pecten.json> <saida.png>
import sys, json, math, random
from PIL import Image, ImageDraw, ImageChops, ImageFont, ImageFilter

PJ, OUT = sys.argv[1], sys.argv[2]
N = 1024
Z0, Z1, WMAX = 0.50, 1.30, 0.48            # faixa de altura e largura máxima do avental (m)


def largura(z):
    return 0.36 + (0.26 - 0.36) * (z - 1.0) / 0.30 if z > 1.0 else 0.36 + (0.48 - 0.36) * (1.0 - z) / 0.50


def uv2px(u, v):
    return u * N, (1 - v) * N


img = Image.new('RGB', (N, N), (24, 24, 26))
px = img.load()
rnd = random.Random(7)
for y in range(N):                          # sarja: diagonais finas + ruído de fibra
    for x in range(N):
        t = ((x + y) % 6 < 3) * 5 + rnd.randint(-4, 4)
        c = 24 + t
        px[x, y] = (c, c, c + 2)
img = img.filter(ImageFilter.GaussianBlur(0.4))
d = ImageDraw.Draw(img)
# debrum vermelho no contorno (1,2 cm) e na barra
pts_l, pts_r = [], []
for k in range(201):
    z = Z0 + (Z1 - Z0) * k / 200
    h = largura(z) / WMAX / 2
    pts_l.append(uv2px(0.5 - h, (z - Z0) / (Z1 - Z0)))
    pts_r.append(uv2px(0.5 + h, (z - Z0) / (Z1 - Z0)))
red = (190, 22, 30)
lw = int(0.012 / WMAX * N)
d.line(pts_l, fill=red, width=lw); d.line(pts_r, fill=red, width=lw)
d.line([pts_l[0], pts_r[0]], fill=red, width=lw); d.line([pts_l[-1], pts_r[-1]], fill=red, width=lw)
# pesponto branco acinzentado rente ao debrum (tracejado)
def tracejado(pts, off):
    for i in range(0, len(pts) - 1, 2):
        (x0, y0), (x1, y1) = pts[i], pts[i + 1]
        d.line([(x0 + off, y0), (x1 + off, y1)], fill=(150, 150, 150), width=2)
tracejado(pts_l, lw), tracejado(pts_r, -lw)
# bolso frontal (z 0,70–0,84; 0,26 m) com pesponto e divisão central
bz0, bz1, bw = 0.70, 0.84, 0.26
x0, y1 = uv2px(0.5 - bw / WMAX / 2, (bz0 - Z0) / (Z1 - Z0)); x1, y0 = uv2px(0.5 + bw / WMAX / 2, (bz1 - Z0) / (Z1 - Z0))
d.rectangle([x0, y0, x1, y1], outline=(12, 12, 12), width=3)
d.line([(x0, y0 + 6), (x1, y0 + 6)], fill=red, width=8)          # debrum da boca do bolso
for xx in range(int(x0) + 6, int(x1) - 6, 10):
    d.line([(xx, y1 - 6), (xx + 5, y1 - 6)], fill=(140, 140, 140), width=2)
cx = (x0 + x1) / 2
for yy in range(int(y0) + 14, int(y1), 10):
    d.line([(cx, yy), (cx, yy + 5)], fill=(140, 140, 140), width=2)
# Pecten bordado no peito (≈ 9 cm) e "Shell Select"
D = json.load(open(PJ))
H = int(0.09 / WMAX * N)
SS = 4; W = int(H * 1.2); S = H * SS / 105
def pts(p): return [(x * S + W * SS / 2, y * S + H * SS / 2) for x, y in p]
pe = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
ImageDraw.Draw(pe).polygon(pts(D['outer']), fill=(221, 29, 33, 255))
field = Image.new('L', pe.size, 0); ImageDraw.Draw(field).polygon(pts(D['field']), fill=255)
gm = Image.new('L', pe.size, 0); g = ImageDraw.Draw(gm)
for gr in D['grooves']: g.polygon(pts(gr), fill=255)
pe.paste(Image.new('RGBA', pe.size, (251, 206, 7, 255)), (0, 0), ImageChops.subtract(field, gm))
pe = pe.resize((W, H), Image.LANCZOS)
lx, ly = uv2px(0.5, (1.19 - Z0) / (Z1 - Z0))
img.paste(pe, (int(lx - W / 2), int(ly - H / 2)), pe)
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(0.022 / WMAX * N))
tx, ty = uv2px(0.5, (1.115 - Z0) / (Z1 - Z0))
d.text((tx, ty), 'Shell Select', fill=(236, 236, 230), font=f, anchor='mm')
img.save(OUT)
print('OK', OUT)
