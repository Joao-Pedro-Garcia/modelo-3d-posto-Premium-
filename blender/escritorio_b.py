# Escritório — etapa B: Sala 1 (mesa simples, mesa em L, armário alto com capacete, aparador
# com flores, painel de parede, impressora, gaveteiro, aparador da Diretoria, quadros de
# alvarás, quadro elétrico, capacho). Mesmas medidas dos construtores Three.js
# (office.js, furniture.js, office_detail.js e station.config.js). Papéis, telas, avisos e
# objetos interativos continuam no Three.js. Sufixo "__v" no material = veio vertical.
#   blender -b -P blender/escritorio_b.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'mdf_preto': (0x161616, 0, 0.45), 'mdf_preto_madeirado': (0x282624, 0, 0.5), 'mdf_preto_madeirado__v': (0x282624, 0, 0.5),
    'madeira_nogueira': (0x7b6450, 0, 0.55), 'madeira_nogueira__v': (0x7b6450, 0, 0.55), 'madeira_tabaco': (0x5b3d2a, 0, 0.5),
    'madeira_tabaco__v': (0x5b3d2a, 0, 0.5), 'aluminio': (0xd7d9dc, 1, 0.35), 'plastico_branco': (0xeeeeea, 0, 0.35),
    'of_grafite': (0x1b1c1f, 0.05, 0.55), 'of_fosco': (0x111214, 0, 0.75), 'of_cinza_medio': (0x6e7174, 0, 0.45),
    'of_roda': (0x0c0c0d, 0, 0.8), 'cap_vermelho': (0xb3121a, 0, 0.22), 'cap_preto': (0x111214, 0, 0.3),
    'cap_viseira': (0x1a1d22, 0, 0.05), 'cap_faixa': (0xf2f2f2, 0, 0.4), 'rosa': (0xa30d1c, 0, 0.55),
    'folha_rosa': (0x2a5a22, 0, 0.7), 'ouro': (0xc9a24a, 0.9, 0.3), 'qe_branco': (0xeeeeea, 0, 0.35),
    'qe_fenda': (0x2a2c2e, 0, 0.7), 'alu_quadro': (0xb9bcbf, 0.9, 0.3), 'papel_branco': (0xf8f8f4, 0, 0.9),
    'tapete_borda': (0x1b1a18, 0, 0.9), 'tapete_fibra': (0x4b3a2a, 0, 1.0), 'org_verde': (0x7bc142, 0, 0.5),
    'interior_escuro': (0x141516, 0, 0.8),
})


def moved(ob, x, y, z):
    for v in ob.data.vertices:
        v.co += t2b(x, y, z)
    return ob


def boxB(w, h, d, x, y, z, m, bevel=0.0, seg=2, name='box'):
    """Caixa com base em y (como boxB do Three.js)."""
    return box(w, h, d, x, y + h / 2, z, m, bevel, seg, name)


def puxador_barra(x, y, z, comp, horiz=True, s=1, name='puxador'):
    """Puxador de barra em alumínio com dois pés (afastado 12 mm da frente)."""
    P = []
    if horiz:
        P.append(cyl(0.006, comp, x, y, z + s * 0.014, 'aluminio', axis='x', n=12, name=name))
        for dx in (-comp / 2 + 0.012, comp / 2 - 0.012):
            P.append(cyl(0.004, 0.014, x + dx, y, z + s * 0.007, 'aluminio', axis='z', n=10, name=name))
    else:
        P.append(cyl(0.006, comp, x, y, z + s * 0.014, 'aluminio', n=12, name=name))
        for dy in (-comp / 2 + 0.012, comp / 2 - 0.012):
            P.append(cyl(0.004, 0.014, x, y + dy, z + s * 0.007, 'aluminio', axis='z', n=10, name=name))
    return P


# ============================================================ MESA SIMPLES (1,45 × 0,75 × 0,65)
w, h, dd = 1.45, 0.75, 0.65
A = [boxB(w, 0.03, dd, 0, h - 0.03, 0, 'mdf_preto', 0.003, name='tampo'),
     box(w, 0.006, dd, 0, h - 0.033, 0, 'aluminio', 0.001, name='fita'),
     boxB(0.025, h - 0.03, dd - 0.04, -w / 2 + 0.013, 0, 0, 'mdf_preto', 0.002, name='lateral'),
     boxB(w - 0.05, 0.35, 0.018, 0, h - 0.4, -dd / 2 + 0.03, 'mdf_preto', 0.002, name='saia')]
gx = w / 2 - 0.22
A.append(boxB(0.42, h - 0.03, dd - 0.04, gx, 0, 0, 'mdf_preto', 0.002, name='gaveteiro'))
for i in range(3):
    yc = 0.04 + i * 0.235 + 0.105
    A.append(box(0.4, 0.21, 0.012, gx, yc, dd / 2 - 0.014, 'mdf_preto', 0.0025, name='frente'))
    A += puxador_barra(gx, 0.04 + i * 0.235 + 0.17, dd / 2 - 0.008 - 0.012, 0.12, True, 1)
A.append(cyl(0.03, 0.003, -w / 2 + 0.25, h - 0.0005, -dd / 2 + 0.08, 'of_fosco', n=20, name='passa_cabo'))
for sx in (-w / 2 + 0.013, gx - 0.18, gx + 0.18):   # sapatas niveladoras
    A.append(cyl(0.012, 0.006, sx, 0.003, dd / 2 - 0.05, 'of_roda', n=12, name='sapata'))
join(A, 'mesa_simples')

# ============================================================ MESA EM L (1,8 × 0,75 × 0,7; retorno 0,75; lado −1; frente)
w, h, dd, ret, rs, rf = 1.8, 0.75, 0.7, 0.75, -1, -1
rw = min(0.7, dd)
rx, rz = rs * (w / 2 - rw / 2), rf * (dd / 2 + ret / 2)
B = [boxB(w, 0.035, dd, 0, h - 0.035, 0, 'mdf_preto', 0.003, name='tampo'),
     box(w, 0.006, dd, 0, h - 0.038, 0, 'aluminio', 0.001, name='fita'),
     boxB(0.035, h - 0.035, dd, -rs * (w / 2 - 0.018), 0, 0, 'mdf_preto', 0.002, name='pe'),
     boxB(w - 0.07, 0.42, 0.02, 0, h - 0.47, -dd / 2 + 0.04, 'mdf_preto', 0.002, name='saia'),
     boxB(rw, 0.035, ret + 0.02, rx, h - 0.035, rz - rf * 0.01, 'madeira_nogueira', 0.003, name='tampo_ret'),
     boxB(0.035, h - 0.035, dd + ret, rs * (w / 2 - 0.018), 0, rf * (ret / 2), 'madeira_nogueira__v', 0.002, name='painel_ret'),
     boxB(rw, h - 0.035, 0.035, rx, 0, rf * (dd / 2 + ret - 0.018), 'madeira_nogueira__v', 0.002, name='cabeceira')]
gx = rs * (w / 2 - rw - 0.25)
B.append(boxB(0.4, 0.56, 0.5, gx, 0.03, 0.04, 'mdf_preto', 0.003, name='volante'))
for i in range(3):   # frentes das gavetas com fresta e puxador cavado em alumínio
    B.append(box(0.39, 0.165, 0.008, gx, 0.03 + 0.012 + i * 0.178 + 0.0825, 0.04 + 0.25 + 0.002, 'mdf_preto', 0.0015, name='frente'))
    B.append(box(0.14, 0.01, 0.012, gx, 0.16 + i * 0.17, 0.295, 'aluminio', 0.002, name='puxador'))
for sx in (-1, 1):
    for sz in (-1, 1):
        B.append(cyl(0.014, 0.016, gx + sx * 0.17, 0.015, 0.04 + sz * 0.21, 'of_roda', axis='x', n=12, name='rodizio'))
join(B, 'mesa_l')

# ============================================================ ARMÁRIO ALTO (0,9 × 2,05 × 0,55) + capacete
w, h, dd = 0.9, 2.05, 0.55
C = [boxB(w, h, dd, 0, 0.04, 0, 'mdf_preto_madeirado__v', 0.003, name='corpo'),
     boxB(w - 0.04, 0.04, dd - 0.04, 0, 0, 0, 'metal_preto', 0.003, name='rodape')]
z = dd / 2 + 0.006
for (y0, y1) in ((0.04, 0.42), (0.46, 0.86), (0.9, h + 0.04)):
    for s in (-1, 1):
        pw = w / 2 - 0.02
        C.append(box(pw, y1 - y0 - 0.02, 0.012, s * (w / 4), (y0 + y1) / 2, z, 'mdf_preto_madeirado__v', 0.002, name='porta'))
        # perfil de alumínio em volta da folha (moldura com canto chanfrado)
        fr = box(pw, y1 - y0 - 0.02, 0.016, s * (w / 4), (y0 + y1) / 2, z + 0.002, 'aluminio', 0.002, name='perfil')
        cut(fr, [cutter_box(pw - 0.024, y1 - y0 - 0.044, 0.05, s * (w / 4), (y0 + y1) / 2, z + 0.002)], 'aluminio')
        C.append(fr)
        C += puxador_barra(s * 0.03, (y0 + y1) / 2, z + 0.004, min(0.4, y1 - y0 - 0.1), False, 1)
        for yy in (y0 + 0.06, y1 - 0.06):   # dobradiças caneco (cabeças visíveis no canto)
            C.append(cyl(0.006, 0.003, s * (w / 2 - 0.03), yy, z + 0.0095, 'aluminio', axis='z', n=10, name='dobradica'))
# capacete de moto integral — vídeo …1165 t=0 (vermelho com faixa central branca e saia preta).
# Casco com abertura dos olhos e do pescoço (cavidade escura com forro), queixeira com
# entradas de ar, viseira fumê curva com pivôs laterais e aerofólio traseiro. Mesmo volume
# do capacete anterior (≈ 0,27 × 0,25 × 0,29 m) e mesma posição/giro sobre o armário.
HPROF = [(0, -0.12), (0.09, -0.123), (0.118, -0.105), (0.132, -0.07), (0.138, -0.02), (0.135, 0.03), (0.122, 0.075), (0.095, 0.105), (0.055, 0.12), (0, 0.124)]
HZ = 1.08   # casco mais longo (frente-trás)
def hR(y):
    for (r0, y0), (r1, y1) in zip(HPROF, HPROF[1:]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return 0.0
HC = []
casco = lathe(HPROF, 'cap_vermelho', n=48, name='casco')
for v in casco.data.vertices:
    v.co.y *= HZ          # Blender y = −z do Three: alonga frente-trás
cut(casco, [cutter_box(0.17, 0.066, 0.12, 0, 0.028, 0.14),                       # abertura dos olhos (frente = +z)
            cutter_cyl(0.078, 0.07, 0, -0.125, -0.012)], 'interior_escuro')       # entrada do pescoço
cut(casco, [cutter_box(0.011, 0.028, 0.04, dx, -0.068, 0.142) for dx in (-0.022, 0.0, 0.022)], 'interior_escuro')   # respiros da queixeira
# pintura: saia preta embaixo e faixa branca central do topo (por posição da face)
mats_ = [m.name for m in casco.data.materials]
for nm_ in ('cap_preto', 'cap_faixa'):
    if nm_ not in mats_:
        casco.data.materials.append(mat(nm_))
idx = {m.name: i for i, m in enumerate(casco.data.materials)}
for poly in casco.data.polygons:
    if casco.data.materials[poly.material_index].name != 'cap_vermelho':
        continue
    c3 = poly.center   # Blender: x, y(= −z), z(= y)
    zmin = min(casco.data.vertices[i].co.z for i in poly.vertices)
    if c3.z < -0.085 or zmin < -0.092:
        poly.material_index = idx['cap_preto']
    elif abs(c3.x) < 0.02 and c3.z > -0.01:
        poly.material_index = idx['cap_faixa']
HC.append(casco)
# forro interno (visível pela abertura dos olhos e do pescoço)
forro = lathe([(r * 0.86, y * 0.9) for (r, y) in HPROF], 'cap_preto', n=32, name='forro')
for v in forro.data.vertices:
    v.co.y *= HZ
HC.append(forro)
# viseira: faixa curva da superfície do casco, 6 mm para fora, cobrindo a abertura
bm = bmesh.new()
NU, NV = 20, 6
grid = []
for j in range(NV + 1):
    y = -0.006 + 0.072 * j / NV
    row = []
    for i in range(NU + 1):
        ph = -1.05 + 2.1 * i / NU
        r = hR(y) + 0.006
        row.append(bm.verts.new(t2b(r * math.sin(ph), y, r * math.cos(ph) * HZ)))
    grid.append(row)
for j in range(NV):
    for i in range(NU):
        bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
vme = bpy.data.meshes.new('viseira'); bm.to_mesh(vme); bm.free()
vis = bpy.data.objects.new('viseira', vme); bpy.context.scene.collection.objects.link(vis)
sol = vis.modifiers.new('esp', 'SOLIDIFY'); sol.thickness = 0.003
vis = finish(vis, 'cap_viseira', 0, smooth_angle=60)
apply_all(vis)
HC.append(vis)
for s_ in (-1, 1):   # pivôs da viseira
    HC.append(cyl(0.016, 0.008, s_ * (hR(0.03) + 0.006), 0.03, 0.0, 'cap_preto', axis='x', n=20, bevel=0.002, name='pivo'))
# aerofólio traseiro
aero = box(0.09, 0.012, 0.05, 0, 0.0, 0.0, 'cap_preto', 0.004, name='aerofolio')
rot_apply(aero, rx=0.5)
for v in aero.data.vertices:
    v.co += t2b(0, 0.085, -0.115 * HZ)
HC.append(aero)
hel = join(HC, 'capacete_tmp')
rot_apply(hel, ry=0.6)
rot_apply(hel, rx=-0.25)
for v in hel.data.vertices:
    v.co += t2b(0.12, h + 0.17, 0.02)
C.append(hel)
join(C, 'armario_alto')

# ============================================================ APARADOR COM FLORES (0,9 × 0,8 × 0,42)
w, h, dd = 0.9, 0.8, 0.42
D = [boxB(w, h, dd, 0, 0, 0, 'mdf_preto_madeirado', 0.003, name='corpo')]
for s in (-1, 1):
    D.append(box(w / 2 - 0.02, h - 0.08, 0.012, s * w / 4, h / 2, dd / 2 + 0.006, 'mdf_preto_madeirado__v', 0.002, name='porta'))
    D += puxador_barra(s * 0.04, h / 2 + 0.05, dd / 2 + 0.006, 0.12, False, 1)
D.append(boxB(w - 0.02, 0.03, dd - 0.02, 0, 0, 0, 'metal_preto', 0.002, name='rodape'))
# vaso preto com rosas (botões em camadas de pétalas) e folhas
D.append(lathe([(0, 0), (0.07, 0), (0.09, 0.08), (0.08, 0.16), (0.06, 0.2), (0.055, 0.2), (0.075, 0.16), (0.085, 0.08), (0.065, 0.006), (0, 0.006)], 'of_fosco', n=28, name='vaso'))
for v in D[-1].data.vertices:
    v.co += t2b(-0.12, h, 0)
class _LCG:   # mesmo gerador de office.js (rng): mesmas posições das rosas
    def __init__(self, seed):
        self.x = seed & 0xffffffff
    def random(self):
        self.x = (self.x * 1664525 + 1013904223) & 0xffffffff
        return self.x / 4294967296
rr = _LCG(77)
for i in range(22):
    a = rr.random() * math.pi * 2
    r_ = math.sqrt(rr.random()) * 0.17
    yy = h + 0.24 + rr.random() * 0.12 - r_ * 0.35
    x, zz = -0.12 + math.cos(a) * r_, math.sin(a) * r_ * 0.8
    rs_ = 0.028 + rr.random() * 0.01
    # flor aberta em taça: pétalas externas recortadas (borda ondulada em 5 lóbulos), miolo
    # em espiral mais fechado e sépalas verdes por baixo (nada de "cogumelo")
    for k, (sc, top, lob, rot) in enumerate(((1.0, 0.75, 5, 0.0), (0.7, 0.85, 4, 0.6), (0.42, 0.95, 3, 1.2))):
        prof = [(0.0, 0.0), (0.35 * sc, 0.06), (0.75 * sc, 0.3), (0.98 * sc, 0.6), (1.02 * sc, top), (0.95 * sc, top + 0.04)]
        prof += [(prof[-1][0] * 0.9, prof[-1][1] - 0.05), (0.3 * sc, 0.12)]   # parede interna curta
        pet = lathe([(r_ * rs_, (y_ - 0.55) * rs_ * 1.2) for (r_, y_) in prof], 'rosa', n=15, name='petalas')
        for v in pet.data.vertices:
            a_ = math.atan2(v.co.y, v.co.x) + rot + i
            f = 1 + 0.16 * max(0.0, math.cos(lob * a_))
            v.co.x *= f
            v.co.y *= f
            v.co.z += 0.12 * rs_ * max(0.0, math.cos(lob * a_)) * (v.co.z > -0.1 * rs_)
        D.append(moved(pet, x, yy, zz))
    for k in range(5):   # sépalas
        sp_ = box(0.006, 0.0012, rs_ * 0.9, 0, 0, rs_ * 0.4, 'folha_rosa', name='sepala')
        rot_apply(sp_, rx=0.7)
        rot_apply(sp_, ry=k * 2 * math.pi / 5 + i)
        D.append(moved(sp_, x, yy - rs_ * 0.65, zz))
    D.append(tube([(x, yy - rs_ * 0.6, zz), ((x - 0.12) * 0.5 - 0.06, h + 0.12, zz * 0.5), (-0.12, h + 0.16, 0)], 0.003, 'folha_rosa', name='caule', sides=5))
    if i % 2 == 0:
        # folha serrilhada em ponta (contorno elíptico), com espessura de 1 mm e leve curvatura
        bm = bmesh.new()
        N_ = 12
        top, bot = [], []
        for side in (1, -1):
            for j in range(N_ + 1):
                t = j / N_ if side > 0 else 1 - j / N_
                if side < 0 and j in (0, N_):
                    continue
                ww = 0.015 * math.sin(math.pi * t) ** 0.8 * (1 + 0.08 * math.sin(t * 40))
                top.append((-0.03 + t * 0.06, side * ww))
        vt = [bm.verts.new((px, py, 0.0005 - 0.004 * (px / 0.03) ** 2)) for (px, py) in top]
        vb = [bm.verts.new((px, py, -0.0005 - 0.004 * (px / 0.03) ** 2)) for (px, py) in top]
        bm.faces.new(vt)
        bm.faces.new(list(reversed(vb)))
        for j in range(len(top)):
            bm.faces.new((vt[j], vb[j], vb[(j + 1) % len(top)], vt[(j + 1) % len(top)]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('folha')
        bm.to_mesh(me)
        lf = bpy.data.objects.new('folha', me)
        bpy.context.scene.collection.objects.link(lf)
        finish(lf, 'folha_rosa', 0, smooth_angle=70)
        rot_apply(lf, ry=a)
        D.append(moved(lf, x + 0.03, yy - 0.03, zz))
# vaso dourado alto atrás
D.append(lathe([(0, 0), (0.05, 0), (0.065, 0.12), (0.04, 0.26), (0.05, 0.3), (0.045, 0.3), (0.035, 0.26), (0, 0.26)], 'ouro', n=32, name='vaso_ouro'))
for v in D[-1].data.vertices:
    v.co += t2b(-w / 2 + 0.08, h, -0.08)
join(D, 'aparador_flores')

# ============================================================ PAINEL DE PAREDE (2,1 × 2,7 × 0,03)
join([boxB(2.1, 2.7, 0.03, 0, 0, 0, 'mdf_preto_madeirado__v', 0.003, name='painel')], 'painel_parede')

# ============================================================ IMPRESSORA (0,42 × 0,36 × 0,40)
w, h, dd = 0.42, 0.36, 0.4
I = []
corpo = box(w, h * 0.62, dd, 0, h * 0.31, 0, 'of_grafite', 0.02, name='corpo')
cut(corpo, [cutter_box(w * 0.7, 0.045, 0.2, 0, h * 0.45, dd / 2)], 'interior_escuro')   # boca de saída do papel
I.append(corpo)
I.append(box(w * 0.98, h * 0.3, dd * 0.9, 0, h * 0.78, 0, 'of_cinza_medio', 0.02, name='scanner'))
I.append(box(w * 0.96, 0.004, dd * 0.88, 0, h * 0.63 - 0.001, 0, 'interior_escuro', name='junta_tampa'))
I.append(box(w * 0.6, 0.006, 0.17, 0, h * 0.42, dd / 2 + 0.06, 'of_grafite', 0.002, name='bandeja'))
I.append(box(w * 0.4, 0.02, 0.1, w * 0.25, h * 0.75, dd / 2 - 0.02, 'of_fosco', 0.004, name='painel'))
for k in range(4):
    I.append(cyl(0.006, 0.004, w * 0.12 + k * 0.025, h * 0.762, dd / 2 + 0.02, 'of_cinza_medio', n=10, name='botao'))
join(I, 'impressora')

# ============================================================ APARADORES (gaveteiro 0,45 × 0,62 × 0,45; Diretoria 1,5 × 0,75 × 0,45)
def aparador(w, h, dd, mn, simples, name):
    P = [boxB(w, h, dd, 0, 0, 0, mn, 0.003, name='corpo')]
    n = max(1, round(w / 0.45))
    for i in range(n):
        cx = -w / 2 + (i + 0.5) * w / n
        P.append(box(w / n - 0.012, h - 0.05, 0.012, cx, h / 2, dd / 2 + 0.006, mn + '__v' if mn != 'mdf_preto' else mn, 0.002, name='porta'))
        P += puxador_barra(cx + (w / n) * 0.35, h * 0.6, dd / 2 + 0.004, 0.14, False, 1)
    if not simples:
        for i in range(3):   # caixas organizadoras com tampa e alça vazada
            bx = -w / 2 + 0.25 + i * 0.36
            cx_ = boxB(0.3, 0.2, 0.28, bx, h, 0, 'plastico_branco', 0.012, name='caixa')
            cut(cx_, [cutter_box(0.07, 0.025, 0.05, bx, h + 0.15, 0.14)], 'plastico_branco')
            P.append(cx_)
            P.append(boxB(0.3, 0.02, 0.28, bx, h + 0.2, 0, 'plastico_branco', 0.006, name='tampa'))
        P.append(boxB(0.22, 0.18, 0.2, w / 2 - 0.2, h, 0, 'org_verde', 0.02, name='organizador'))
    return join(P, name)

aparador(0.45, 0.62, 0.45, 'mdf_preto', True, 'gaveteiro')
aparador(1.5, 0.75, 0.45, 'madeira_tabaco', False, 'aparador_adm')

# ============================================================ QUADROS DE ALVARÁS (1,25 m; 2 × 4)
Q = []
wq, lin, col = 1.25, 2, 4
fw = wq / col
for r in range(lin):
    for c in range(col):
        x, y, ww, hh = -wq / 2 + (c + 0.5) * fw, -r * 0.36, fw * 0.88, 0.32
        tilt = ((r * 5 + c * 3) % 7 - 3) * 0.004
        F = []
        fr = box(ww, hh, 0.02, 0, 0, 0.01, 'alu_quadro', 0.004, name='moldura')
        cut(fr, [cutter_box(ww - 0.032, hh - 0.032, 0.05, 0, 0, 0.01)], 'alu_quadro')
        F.append(fr)
        F.append(box(ww - 0.02, hh - 0.02, 0.004, 0, 0, 0.004, 'papel_branco', name='passe'))
        F.append(box(ww - 0.03, hh - 0.03, 0.003, 0, 0, 0.0015, 'mdf_preto', name='fundo'))
        q = join(F, 'quadro')
        rot_apply(q, rz=tilt)
        for v in q.data.vertices:
            v.co += t2b(x, y, 0)
        Q.append(q)
join(Q, 'quadros_docs')

# ============================================================ QUADRO ELÉTRICO
E = [box(0.36, 0.46, 0.085, 0, 0, 0.0425, 'qe_branco', 0.01, name='caixa')]
porta = box(0.34, 0.44, 0.012, 0, 0, 0.091, 'qe_branco', 0.005, name='porta')
E.append(porta)
for y in (-0.15, 0.15):
    E.append(cyl(0.006, 0.05, -0.172, y, 0.092, 'aluminio', n=12, name='dobradica'))
E.append(cyl(0.016, 0.01, 0.14, 0, 0.1, 'cromado', axis='z', n=20, bevel=0.002, name='fecho'))
E.append(box(0.016, 0.003, 0.003, 0.14, 0, 0.1055, 'qe_fenda', name='fenda'))
for sx in (-1, 1):   # prensa-cabos embaixo
    E.append(cyl(0.012, 0.012, sx * 0.08, -0.224, 0.04, 'of_cinza_medio', n=12, bevel=0.002, name='prensa_cabo'))
join(E, 'quadro_eletrico')

# ============================================================ CAPACHO (0,85 × 0,5)
T = [box(0.85, 0.008, 0.5, 0, 0.004, 0, 'tapete_borda', 0.003, name='borda'),
     box(0.79, 0.006, 0.44, 0, 0.009, 0, 'tapete_fibra', 0.001, name='fibra')]
join(T, 'tapete')

export_uv(OUT_GLB, OUT_BLEND)
