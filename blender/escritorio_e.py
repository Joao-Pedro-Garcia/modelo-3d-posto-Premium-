# Escritório — etapa E: portas (madeira envernizada com almofadas, vidro fumê, vidro com grade
# "ESCRITÓRIO") e estrutura do vidro fumê da Administração (montantes, travessas e grade
# "tijolinho" interna). Mesmas medidas de building.js → porta() / vidro_adm(). A folha fica no
# referencial do pivô (dobradiça em x = 0, folha até x = w); o giro continua no Three.js.
#   blender -b -P blender/escritorio_e.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'madeira_mel': (0x94462a, 0, 0.5), 'madeira_mel__v': (0x94462a, 0, 0.5), 'painel_mel': (0xd9c2b4, 0, 0.5),
    'cromado': (0xf4f5f6, 1, 0.1), 'metal_preto': (0x202224, 0.6, 0.45), 'vidro_fume': (0x30363a, 0.1, 0.04),
    'aluminio': (0xd7d9dc, 1, 0.35), 'grade': (0x141516, 0.5, 0.5), 'borracha': (0x151515, 0, 0.8),
})


def moved(ob, x, y, z):
    for v in ob.data.vertices:
        v.co += t2b(x, y, z)
    return ob


def macaneta(side=1):
    """Maçaneta de alavanca: espelho com cantos boleados, roseta, alavanca curva e entrada de chave."""
    P = [box(0.05, 0.2, 0.01, 0, 0, 0, 'cromado', 0.004, name='espelho'),
         cyl(0.02, 0.012, 0, 0.04, 0.01, 'cromado', axis='z', n=20, bevel=0.003, name='roseta'),
         cyl(0.009, 0.03, 0, 0.04, 0.025, 'cromado', axis='z', n=14, name='eixo'),
         tube([(0, 0.04, 0.04), (-0.05 * side, 0.042, 0.042), (-0.11 * side, 0.036, 0.034)], 0.009, 'cromado', name='alavanca', sides=10),
         cyl(0.006, 0.003, 0, -0.05, 0.0055, 'metal_preto', axis='z', n=12, name='chave')]
    return P


def porta_mel(w, h, name):
    L = [box(w - 0.02, h - 0.01, 0.038, w / 2, h / 2, 0, 'madeira_mel__v', 0.003, name='folha')]
    pw, ph, sh, lh = w * 0.66, 0.86, 0.1, 0.62
    for s in (-1, 1):
        for kind, yy in (('arco', h - 0.18 - ph / 2), ('reta', 0.2 + lh / 2)):
            hh = ph if kind == 'arco' else lh
            pts = [(-pw / 2, -hh / 2), (pw / 2, -hh / 2)]
            if kind == 'arco':
                pts.append((pw / 2, hh / 2 - sh))
                for i in range(1, 16):   # topo em arco (mesma curva quadrática do Three.js)
                    t = i / 16
                    x = (1 - t) ** 2 * (pw / 2) + 2 * (1 - t) * t * 0 + t * t * (-pw / 2)
                    y = (1 - t) ** 2 * (hh / 2 - sh) + 2 * (1 - t) * t * (hh / 2 + sh) + t * t * (hh / 2 - sh)
                    pts.append((x, y))
                pts.append((-pw / 2, hh / 2 - sh))
            else:
                pts += [(pw / 2, hh / 2), (-pw / 2, hh / 2)]
            bm = bmesh.new()
            zb, zf = 0.010, 0.032
            vb = [bm.verts.new(t2b(w / 2 + x, yy + y, s * zb)) for (x, y) in pts]
            vf = [bm.verts.new(t2b(w / 2 + x, yy + y, s * zf)) for (x, y) in pts]
            bm.faces.new(vf if s > 0 else list(reversed(vf)))
            bm.faces.new(list(reversed(vb)) if s > 0 else vb)
            n = len(pts)
            for k in range(n):
                bm.faces.new((vb[k], vb[(k + 1) % n], vf[(k + 1) % n], vf[k]))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            me = bpy.data.meshes.new('almofada')
            bm.to_mesh(me)
            ob = bpy.data.objects.new('almofada', me)
            bpy.context.scene.collection.objects.link(ob)
            L.append(finish(ob, 'painel_mel', 0.008, 3))
    for s in (-1, 1):
        for p in macaneta():
            if s < 0:
                rot_apply(p, ry=math.pi)
            L.append(moved(p, w - 0.08, 1.02, s * 0.021))
    for y in (0.2, 1.05, 1.9):   # dobradiças
        L.append(cyl(0.007, 0.1, 0.0, y, 0.0, 'cromado', n=12, name='dobradica'))
    join(L, name + '_folha')
    t = 0.04
    F = [box(0.06, h + 0.06, t + 0.12, -0.03, h / 2, 0, 'madeira_mel__v', 0.004, name='batente'),
         box(0.06, h + 0.06, t + 0.12, w + 0.03, h / 2, 0, 'madeira_mel__v', 0.004, name='batente'),
         box(w + 0.12, 0.06, t + 0.12, w / 2, h + 0.03, 0, 'madeira_mel', 0.004, name='verga')]
    for s in (-1, 1):   # frisos de guarnição (sulco) nos dois lados
        F.append(box(0.004, h, 0.002, -0.045, h / 2, s * (t / 2 + 0.06), 'metal_preto', name='friso'))
        F.append(box(0.004, h, 0.002, w + 0.045, h / 2, s * (t / 2 + 0.06), 'metal_preto', name='friso'))
    join(F, name + '_batente')


def grade(w, h, bar=0.025, rowH=0.16, z=0.0, cx=0.0, cy=0.0, name='grade'):
    """Grade decorativa "tijolinho" — mesmas barras de grilleMesh() do Three.js."""
    rows = max(1, round(h / rowH))
    G = []
    for r in range(rows + 1):
        G.append(box(w, bar, bar, cx, cy - h / 2 + r * (h / rows), z, 'grade', 0.002, seg=1, name='barra_h'))
    colW = w / 4
    for r in range(rows):
        off = (r % 2) * colW / 2
        for c in range(5):
            xx = -w / 2 + off + c * colW
            if xx < -w / 2 - 0.001 or xx > w / 2 + 0.001:
                continue
            G.append(box(bar, h / rows, bar, cx + xx, cy - h / 2 + (r + 0.5) * (h / rows), z, 'grade', 0.002, seg=1, name='barra_v'))
    G.append(box(bar, h, bar, cx - w / 2, cy, z, 'grade', 0.002, seg=1, name='barra_v'))
    G.append(box(bar, h, bar, cx + w / 2, cy, z, 'grade', 0.002, seg=1, name='barra_v'))
    return G


def porta_vidro(w, h, estilo, name):
    fw = 0.045
    L = [box(w - 0.02, h - 0.02, 0.012, w / 2, h / 2, 0, 'vidro_fume', name='vidro')]
    for (x, y, ww, hh) in ((fw / 2 + 0.005, h / 2, fw, h), (w - fw / 2 - 0.005, h / 2, fw, h), (w / 2, fw / 2, w, fw * 2), (w / 2, h - fw / 2, w, fw)):
        L.append(box(ww, hh, 0.045, x, y, 0, 'metal_preto', 0.004, name='perfil'))
    for s in (-1, 1):   # baguetes de borracha
        L.append(box(w - 2 * fw - 0.01, 0.006, 0.004, w / 2, fw * 1.5 + 0.003, s * 0.008, 'borracha', name='baguete'))
    if estilo == 'grade':
        L += grade(w - 0.12, h - 0.2, z=0.03, cx=w / 2, cy=h / 2)
        for s in (-1, 1):   # puxadores de barra com pés
            L.append(cyl(0.015, 0.5, w - 0.12, 1.05, s * 0.06, 'aluminio', n=14, name='puxador'))
            for dy in (-0.22, 0.22):
                L.append(cyl(0.008, 0.04, w - 0.12, 1.05 + dy, s * 0.04, 'aluminio', axis='z', n=10, name='pe'))
    else:
        L.append(box(0.025, 0.3, 0.025, w - 0.1, 1.05, 0.05, 'aluminio', 0.005, name='puxador'))
        L.append(cyl(0.006, 0.03, w - 0.1, 1.05, 0.03, 'aluminio', axis='z', n=10, name='pe'))
        L.append(cyl(0.01, 0.01, w - 0.06, 0.95, 0.024, 'cromado', axis='z', n=14, name='fechadura'))
    join(L, name + '_folha')


porta_mel(0.8, 2.1, 'porta_mel_080')
porta_vidro(0.9, 2.1, 'fume', 'porta_vidro_090')
porta_vidro(0.85, 2.1, 'fume', 'porta_vidro_085')
porta_vidro(0.95, 2.2, 'grade', 'porta_grade_095')

# ------------------------------------------------------------ vidro fumê da Administração (w 5,6 · h 2,3 · y0 0,35)
w, h, y0 = 5.6, 2.3, 0.35
V = []
for x in (0, w / 3, 2 * w / 3, w):
    V.append(box(0.05, h, 0.08, x, y0 + h / 2, 0, 'metal_preto', 0.004, name='montante'))
V.append(box(w, 0.05, 0.08, w / 2, y0 + h, 0, 'metal_preto', 0.004, name='travessa'))
V.append(box(w, 0.05, 0.08, w / 2, y0, 0, 'metal_preto', 0.004, name='travessa'))
V += grade(w - 0.1, h - 0.1, rowH=0.24, z=-0.07, cx=w / 2, cy=y0 + h / 2)
join(V, 'vidro_adm_estrutura')

export_uv(OUT_GLB, OUT_BLEND)
