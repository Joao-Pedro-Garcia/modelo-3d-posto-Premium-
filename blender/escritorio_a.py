# Escritório — etapa A: peças compartilhadas (cadeiras, monitor, teclado, mouse, gabinete,
# telefone, calculadora de bobina, ar-condicionado split e extintor).
# Mesmas medidas e mesmo referencial das funções Three.js (office.js, office_detail.js,
# forecourt.js → extinguisher). Telas, LEDs, visores e etiquetas continuam no Three.js.
#   blender -b -P blender/escritorio_a.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'of_grafite': (0x1b1c1f, 0.05, 0.55), 'of_fosco': (0x111214, 0, 0.75), 'of_metal_escuro': (0x2b2d31, 0.65, 0.32),
    'of_tecla': (0x16171a, 0, 0.62), 'of_cinza_claro': (0xc9cbcc, 0, 0.5), 'of_cinza_medio': (0x6e7174, 0, 0.45),
    'of_roda': (0x0c0c0d, 0, 0.8), 'of_couro': (0x141518, 0, 0.42), 'of_tecido': (0x1a1b1e, 0, 0.95),
    'of_papel': (0xf6f6f2, 0, 0.9), 'of_laranja': (0xd86f1e, 0, 0.5), 'of_usb': (0x1d55c4, 0, 0.4),
    'sp_branco': (0xf3f4f2, 0, 0.32), 'sp_grade': (0xd4d6d4, 0, 0.55), 'sp_fenda': (0x2a2c2e, 0, 0.7),
    'sp_aleta': (0xe6e7e5, 0, 0.4), 'sp_isolante': (0xeeeeea, 0, 0.85), 'sp_dreno': (0xbfc4c8, 0, 0.4),
    'sp_visor': (0x1a1c1e, 0, 0.15),
    'pintura_vermelha': (0xc8102e, 0.1, 0.35), 'borracha': (0x151515, 0, 0.8),
})


def ring_mesh(pts_fn, n_rings, n, mname, name, caps=True, smooth=60):
    """Malha a partir de anéis: pts_fn(i) → lista de n pontos (x, y, z) no referencial Three.js."""
    bm = bmesh.new()
    rings = [[bm.verts.new(t2b(*p)) for p in pts_fn(i)] for i in range(n_rings)]
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(n):
            bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    if caps:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    return finish(ob, mname, 0, smooth_angle=smooth)


def se(rx, rz, e, n, k):
    a = 2 * math.pi * k / n
    ca, sa = math.cos(a), math.sin(a)
    return rx * math.copysign(abs(ca) ** (2 / e), ca), rz * math.copysign(abs(sa) ** (2 / e), sa)


def loftz(sections, mname, n=24, name='loftz', y=0.0):
    """Loft ao longo de Z (Three): seções (z, rx, ry, x0, y0, e)."""
    def pts(i):
        z, rx, ry, x0, y0, e = sections[i]
        return [(x0 + se(rx, ry, e, n, k)[0], y + y0 + se(rx, ry, e, n, k)[1], z) for k in range(n)]
    return ring_mesh(pts, len(sections), n, mname, name)


def loftx(sections, mname, n=16, name='loftx'):
    """Loft ao longo de X (Three): seções (x, ry, rz, y0, z0, e)."""
    def pts(i):
        x, ry, rz, y0, z0, e = sections[i]
        return [(x, y0 + se(ry, rz, e, n, k)[0], z0 + se(ry, rz, e, n, k)[1]) for k in range(n)]
    return ring_mesh(pts, len(sections), n, mname, name)


def lofty(sections, mname, n=32, name='lofty', y=0.0):
    """Loft ao longo de Y (Three): seções (y, rx, rz, x0, z0, e)."""
    def pts(i):
        yy, rx, rz, x0, z0, e = sections[i]
        return [(x0 + se(rx, rz, e, n, k)[0], y + yy, z0 + se(rx, rz, e, n, k)[1]) for k in range(n)]
    return ring_mesh(pts, len(sections), n, mname, name)


def subd(ob, lv=1):
    md = ob.modifiers.new('sub', 'SUBSURF')
    md.levels = lv
    md.render_levels = lv
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_move_to_index(modifier='sub', index=0)
    return ob


# ======================================================================= CADEIRAS
def cadeira(exec_=False, high=False):
    base, bracos = [], []
    pm = 'cromado' if exec_ else 'of_fosco'
    for i in range(5):
        a = (i / 5) * math.pi * 2 + 0.3
        # pata afunilada e arqueada (sobe levemente para o centro)
        leg = loftx([(0.03, 0.022, 0.018, 0, 0, 3), (0.1, 0.019, 0.016, -0.001, 0, 3), (0.17, 0.016, 0.014, -0.004, 0, 3),
                     (0.24, 0.014, 0.013, -0.008, 0, 3), (0.3, 0.012, 0.012, -0.012, 0, 3)], pm, name='pata')
        for v in leg.data.vertices:
            v.co.z += 0.085
        rot_apply(leg, ry=-a)
        base.append(leg)
        cx, cz = math.cos(a) * 0.3, math.sin(a) * 0.3
        # rodízio: garfo arredondado, eixo e duas rodas com cubo
        fork = box(0.026, 0.034, 0.03, cx, 0.058, cz, 'of_fosco', 0.006, name='garfo')
        base.append(fork)
        for s in (-1, 1):
            wx, wz = cx + math.sin(a) * s * 0.012, cz - math.cos(a) * s * 0.012
            # roda com eixo em X, como no modelo Three.js (mesma pegada no piso)
            base.append(cyl(0.025, 0.012, wx, 0.025, wz, 'of_roda', axis='x', n=20, bevel=0.003, name='roda'))
            base.append(cyl(0.01, 0.014, wx, 0.025, wz, 'cromado' if exec_ else 'of_metal_escuro', axis='x', n=12, name='cubo'))
    base.append(cyl(0.06, 0.04, 0, 0.09, 0, pm, n=24, r2=0.045, bevel=0.004, name='cubo_central'))
    base.append(cyl(0.022, 0.2, 0, 0.21, 0, 'cromado', n=20, name='pistao'))
    # capa sanfonada do pistão (anéis)
    for k in range(7):
        base.append(cyl(0.032 - k * 0.0003, 0.016, 0, 0.11 + k * 0.019, 0, 'of_fosco', n=20, bevel=0.004, name='sanfona'))
    seatH = 0.46
    # mecanismo: placa, alavanca e botão de tensão
    base.append(box(0.2, 0.05, 0.24, 0, seatH - 0.07, 0, 'of_metal_escuro', 0.01, name='mecanismo'))
    base.append(cyl(0.022, 0.03, 0, seatH - 0.1, 0.07, 'of_fosco', n=16, bevel=0.003, name='botao_tensao'))
    base.append(tube([(0.12, seatH - 0.07, 0.05), (0.2, seatH - 0.08, 0.06), (0.24, seatH - 0.1, 0.06)], 0.006, 'of_fosco', name='alavanca', sides=8))
    base.append(cyl(0.011, 0.02, 0.245, seatH - 0.1, 0.06, 'of_fosco', axis='x', n=12, bevel=0.003, name='ponteira'))
    up = 'of_couro' if exec_ else 'of_tecido'
    # assento: concha plástica + almofada estofada com borda de cascata
    seat = lofty([(0, 0.245, 0.235, 0, 0, 4), (0.02, 0.255, 0.245, 0, 0, 4.4), (0.045, 0.258, 0.25, 0, 0, 4.5),
                  (0.065, 0.25, 0.24, 0, 0.005, 4.5), (0.078, 0.228, 0.218, 0, 0.005, 3.6), (0.082, 0.205, 0.195, 0, 0.005, 3)],
                 up, n=56, name='assento', y=seatH - 0.045)
    concha = lofty([(-0.012, 0.23, 0.22, 0, 0, 4), (0.004, 0.245, 0.235, 0, 0, 4)], 'of_fosco', n=40, name='concha', y=seatH - 0.045)
    base.append(concha)
    # encosto: almofada com curvatura lombar + capa plástica traseira
    bh = 0.78 if high else 0.52
    prof = [(0, 0.2, 0.03, 0, 0, 4), (bh * 0.18, 0.225, 0.04, 0, 0.012, 4), (bh * 0.45, 0.235, 0.042, 0, 0, 4),
            (bh * 0.82, 0.225, 0.04, 0, -0.015, 4), (bh, 0.2 if exec_ else 0.18, 0.032, 0, -0.025, 3.5)]
    back = lofty(prof, up, n=56, name='encosto')
    capa = lofty([(p[0], p[1] - 0.006, 0.012, 0, p[4] - 0.03, 3.5) for p in prof], 'of_fosco', n=32, name='capa_encosto')
    parts_back = [back, capa]
    if exec_:  # gomos horizontais do couro
        for i in range(1, 6):
            g = loftx([(-0.2, 0.011, 0.011, bh * (i / 6), 0.04, 2), (0.2, 0.011, 0.011, bh * (i / 6), 0.04, 2)], up, n=10, name='gomo')
            parts_back.append(g)
    for ob in parts_back:
        apply_all(ob)
        rot_apply(ob, rx=-0.12)
        for v in ob.data.vertices:
            v.co += t2b(0, seatH + 0.06, -0.235)
    base += parts_back
    base.append(tube([(0, seatH - 0.07, -0.08), (0, seatH - 0.07, -0.25), (0, seatH + 0.05, -0.29), (0, seatH + 0.2, -0.3)], 0.022, 'of_metal_escuro', name='haste', sides=12))
    for s in (-1, 1):
        if exec_:
            bracos.append(tube([(s * 0.24, seatH - 0.04, 0.12), (s * 0.27, seatH + 0.14, 0.1), (s * 0.27, seatH + 0.2, -0.05), (s * 0.24, seatH + 0.06, -0.2)], 0.014, 'cromado', name='braco', sides=12))
            bracos.append(box(0.06, 0.03, 0.26, s * 0.27, seatH + 0.21, -0.01, up, 0.012, name='apoio'))
        else:
            bracos.append(box(0.035, 0.22, 0.05, s * 0.25, seatH + 0.07, -0.04, 'of_fosco', 0.01, name='braco'))
            bracos.append(box(0.07, 0.028, 0.25, s * 0.25, seatH + 0.19, -0.01, 'of_fosco', 0.012, name='apoio'))
            bracos.append(box(0.06, 0.006, 0.22, s * 0.25, seatH + 0.2035, -0.01, 'of_tecido', 0.002, name='apoio_macio'))
    nm = 'cadeira_exec' if exec_ else 'cadeira'
    join(base, nm + '_base')
    join([seat], nm + '_assento')
    join(bracos, nm + '_bracos')


cadeira(False, False)
cadeira(True, True)

# ======================================================================= MONITOR (referência 0,54 × 0,32)
MW, MH = 0.54, 0.32
pe = [box(0.25, 0.012, 0.18, 0, 0.006, -0.03, 'of_metal_escuro', 0.005, name='base'),
      box(0.05, 0.003, 0.14, 0, 0.0005, -0.03, 'of_roda', name='borracha')]
neck = box(0.055, 0.2, 0.022, 0, 0, 0, 'of_metal_escuro', 0.008, name='haste')
rot_apply(neck, rx=0.12)
for v in neck.data.vertices:
    v.co += t2b(0, 0.1, -0.085)
pe.append(neck)
pe.append(cyl(0.012, 0.006, 0, 0.17, -0.072, 'of_fosco', axis='z', n=14, name='passa_cabo'))
join(pe, 'monitor_base')
# corpo centrado em (0, 0): tela para +Z, frente em z = 0
corpo = [box(MW, MH, 0.016, 0, 0, -0.008, 'of_grafite', 0.004, name='carcaca')]
corpo.append(box(MW - 0.012, MH - 0.021, 0.0015, 0, 0.0045, -0.0003, 'of_fosco', name='painel'))
corpo.append(loftz([(-0.05, MW * 0.36, MH * 0.38, 0, 0, 3), (-0.035, MW * 0.42, MH * 0.43, 0, 0, 3.5), (-0.016, MW * 0.48, MH * 0.47, 0, 0, 5)], 'of_fosco', n=32, name='traseira'))
corpo.append(box(0.08, 0.06, 0.03, 0, 0.12 + MH * 0.45 - (0.1 + MH / 2), -0.052, 'of_metal_escuro', 0.008, name='encaixe'))
for i in range(4):   # botões no queixo, por baixo
    corpo.append(box(0.008, 0.003, 0.006, MW / 2 - 0.06 + i * 0.012, -MH / 2 - 0.0005, -0.006, 'of_fosco', name='botao'))
for i in range(3):   # entradas traseiras
    corpo.append(box(0.016, 0.006, 0.003, -0.03 + i * 0.025, -MH * 0.3, -0.0495, 'of_roda', name='porta'))
join(corpo, 'monitor_corpo')

# ======================================================================= TECLADO
u, gap, kh = 0.0186, 0.0026, 0.0085
keys = []
def key(x, z, wu, hu=1):
    bm = bmesh.new()
    w0, d0 = wu * u - gap, hu * u - gap
    vs = []
    for (yy, sh) in ((0, 0), (kh, 0.0018)):
        for (sx, sz) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vs.append(bm.verts.new(t2b(x + wu * u / 2 + sx * (w0 / 2 - sh), yy, z + hu * u / 2 + sz * (d0 / 2 - sh))))
    bmesh.ops.convex_hull(bm, input=vs)
    me = bpy.data.meshes.new('tecla')
    bm.to_mesh(me)
    ob = bpy.data.objects.new('tecla', me)
    bpy.context.scene.collection.objects.link(ob)
    keys.append(finish(ob, 'of_tecla'))   # topo afunilado, sem chanfro (leve: 12 triângulos por tecla)
rowZ = lambda r: 0 if r == 0 else (r + 0.35) * u
main = [[1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1, -0.5, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
        [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5], [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
        [1.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75], [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]]
for r, row in enumerate(main):
    x = 0
    for wu in row:
        if wu < 0:
            x += -wu * u
            continue
        key(x, rowZ(r), wu)
        x += wu * u
nx = 15.25 * u
for r in (0, 1, 2):
    for k in range(3):
        key(nx + k * u, rowZ(r), 1)
key(nx + u, rowZ(4), 1)
for k in range(3):
    key(nx + k * u, rowZ(5), 1)
px = 18.5 * u
for k in range(4):
    key(px + k * u, rowZ(1), 1)
for r in (2, 3):
    for k in range(3):
        key(px + k * u, rowZ(r), 1)
key(px + 3 * u, rowZ(2), 1, 2)
for k in range(3):
    key(px + k * u, rowZ(4), 1)
key(px + 3 * u, rowZ(4), 1, 2)
key(px, rowZ(5), 2)
key(px + 2 * u, rowZ(5), 1)
kb = join(keys, 'teclas_tmp')
# centraliza as teclas (como no Three.js) e põe na altura y = 0,0155
xs = [v.co.x for v in kb.data.vertices]
ys = [v.co.y for v in kb.data.vertices]
cxk, czk = (min(xs) + max(xs)) / 2, -(min(ys) + max(ys)) / 2
for v in kb.data.vertices:
    v.co.x -= cxk
    v.co.y += czk
    v.co.z += 0.0155
caixa = box(0.448, 0.016, 0.148, 0, 0.009, 0, 'of_grafite', 0.005, name='caixa')
cut(caixa, [cutter_box(0.43, 0.01, 0.124, 0, 0.0175, 0.004)], 'of_fosco')   # bacia rebaixada das teclas
pes = [box(0.03, 0.006, 0.012, s * 0.18, 0.001, -0.06, 'of_roda', 0.002, name='pe') for s in (-1, 1)]
tk = join([caixa, kb] + pes, 'teclado')
rot_apply(tk, rx=0.045)
for v in tk.data.vertices:
    v.co.z += 0.004

# ======================================================================= MOUSE
ms = loftz([(-0.058, 0.012, 0.006, 0, 0.007, 2.4), (-0.05, 0.026, 0.015, 0, 0.014, 2.4), (-0.025, 0.031, 0.02, 0, 0.019, 2.6),
            (0.008, 0.03, 0.018, 0, 0.017, 2.6), (0.04, 0.026, 0.012, 0, 0.011, 2.6), (0.056, 0.013, 0.005, 0, 0.006, 2.2)],
           'of_grafite', n=28, name='mouse')
subd(ms, 1)
M_ = [ms, box(0.0014, 0.004, 0.032, 0, 0.0305, 0.036, 'of_fosco', name='divisao'),   # divisão dos botões
      box(0.034, 0.003, 0.0014, 0, 0.0275, 0.0195, 'of_fosco', name='divisao2'), cyl(0.008, 0.005, 0, 0.031, 0.022, 'of_roda', axis='x', n=18, bevel=0.0015, name='roda'),
      tube([(0, 0.012, 0.056), (0, 0.008, 0.09), (0.02, 0.004, 0.14), (0.05, 0.003, 0.2)], 0.0018, 'of_fosco', name='cabo', sides=6)]
join(M_, 'mouse')

# ======================================================================= GABINETE
gb = box(0.2, 0.43, 0.42, 0, 0.225, 0, 'of_fosco', 0.008, name='gabinete')
cut(gb, [cutter_box(0.01, 0.008, 0.16, -0.1, 0.3 + i * 0.016, -0.08) for i in range(6)])   # ventilação lateral
G_ = [gb]
fr = box(0.012, 0.41, 0.4, 0.097, 0.225, 0, 'of_grafite', 0.004, name='frente')
cut(fr, [cutter_box(0.01, 0.3, 0.005, 0.104, 0.2, -0.12 + i * 0.03) for i in range(9)])   # sulcos verticais
G_.append(fr)
G_.append(cyl(0.013, 0.004, 0.103, 0.4, 0.14, 'of_metal_escuro', axis='x', n=24, bevel=0.001, name='botao'))
for k in range(2):
    G_.append(box(0.003, 0.006, 0.014, 0.104, 0.4, 0.07 - k * 0.022, 'of_usb', name='usb'))
G_.append(cyl(0.0035, 0.003, 0.104, 0.4, 0.02, 'of_roda', axis='x', n=10, name='p2'))
for sx in (-1, 1):
    for sz in (-1, 1):
        G_.append(cyl(0.015, 0.012, sx * 0.07, 0.006, sz * 0.17, 'of_roda', n=14, bevel=0.002, name='pe'))
join(G_, 'gabinete')

# ======================================================================= TELEFONE
T_ = [loftz([(-0.09, 0.09, 0.012, 0, 0.012, 5), (0.0, 0.095, 0.022, 0, 0.022, 5), (0.09, 0.09, 0.032, 0, 0.032, 5)], 'of_grafite', n=28, name='corpo')]
hs = loftz([(-0.105, 0.022, 0.016, 0, 0, 3), (-0.08, 0.026, 0.018, 0, 0.004, 3), (-0.04, 0.016, 0.012, 0, 0.012, 3),
            (0.04, 0.016, 0.012, 0, 0.012, 3), (0.08, 0.026, 0.018, 0, 0.004, 3), (0.105, 0.022, 0.016, 0, 0, 3)], 'of_grafite', n=20, name='fone')
subd(hs, 1)
apply_all(hs)
rot_apply(hs, ry=math.pi / 2)
rot_apply(hs, rz=0.08)
for v in hs.data.vertices:
    v.co += t2b(-0.05, 0.05, 0)
T_.append(hs)
for r in range(4):
    for k in range(3):
        T_.append(box(0.02, 0.006, 0.014, 0.02 + k * 0.024, 0.026 + (3 - r) * 0.003, -0.04 + r * 0.02, 'of_cinza_claro', 0.0018, name='tecla'))
# fio espiralado do fone
esp = []
for i in range(120):
    t = i / 119
    a = t * math.pi * 2 * 14
    cx_, cy_, cz_ = -0.05 - t * 0.05, 0.04 - t * 0.035, 0.09 + t * 0.1
    esp.append((cx_ + 0.006 * math.cos(a), cy_ + 0.006 * math.sin(a), cz_))
T_.append(tube(esp, 0.0016, 'of_fosco', name='fio', res=2, sides=6))
join(T_, 'telefone')

# ======================================================================= CALCULADORA DE BOBINA
body = loftz([(-0.11, 0.1, 0.014, 0, 0.014, 6), (0.03, 0.1, 0.03, 0, 0.03, 6), (0.11, 0.1, 0.05, 0, 0.05, 6)], 'of_cinza_claro', n=32, name='corpo')
rot_apply(body, ry=math.pi)
C_ = [body]
for r in range(5):
    for k in range(5):
        big = k == 4 and r > 2
        C_.append(box(0.026, 0.008, 0.04 if big else 0.018, -0.06 + k * 0.03, 0.03 + r * 0.004, 0.06 - r * 0.026 - (0.01 if big else 0),
                      'of_laranja' if k == 4 else 'of_cinza_medio', 0.002, seg=1, name='tecla'))
C_.append(cyl(0.03, 0.06, 0, 0.075, -0.09, 'of_papel', axis='x', n=24, name='bobina'))
C_.append(cyl(0.006, 0.07, 0, 0.075, -0.09, 'of_cinza_medio', axis='x', n=10, name='eixo'))
for s in (-1, 1):
    C_.append(box(0.004, 0.05, 0.03, s * 0.036, 0.07, -0.09, 'of_cinza_medio', 0.0015, name='suporte'))
join(C_, 'calculadora')

# ======================================================================= AR-CONDICIONADO SPLIT
# perfil extrudado (mesma forma do Three.js), 0,86 m + chanfros
prof = [(0, -0.125), (0, 0.15), (0.17, 0.15)]
for t in [i / 8 for i in range(1, 9)]:
    x = (1 - t) ** 2 * 0.17 + 2 * (1 - t) * t * 0.226 + t * t * 0.226
    y = (1 - t) ** 2 * 0.15 + 2 * (1 - t) * t * 0.146 + t * t * 0.085
    prof.append((x, y))
prof.append((0.222, -0.05))
for t in [i / 8 for i in range(1, 9)]:
    x = (1 - t) ** 2 * 0.222 + 2 * (1 - t) * t * 0.218 + t * t * 0.185
    y = (1 - t) ** 2 * -0.05 + 2 * (1 - t) * t * -0.098 + t * t * -0.108
    prof.append((x, y))
prof += [(0.07, -0.15), (0.02, -0.15)]
# desloca o contorno 12 mm para fora (o ExtrudeGeometry antigo tinha bevelSize 0,012)
def _off(P, d):
    n = len(P)
    area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n))
    sg = 1 if area < 0 else -1
    out = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        def nrm(p, q):
            dx, dy = q[0] - p[0], q[1] - p[1]
            l = math.hypot(dx, dy) or 1
            return (sg * dy / l, -sg * dx / l)
        n1, n2 = nrm(a, b), nrm(b, c)
        nx, ny = n1[0] + n2[0], n1[1] + n2[1]
        l = math.hypot(nx, ny) or 1
        out.append((b[0] + nx / l * d, b[1] + ny / l * d))
    return out
prof = _off(prof, -0.012)
bm = bmesh.new()
L0 = [bm.verts.new(t2b(-0.45, y, z)) for (z, y) in prof]
L1 = [bm.verts.new(t2b(0.45, y, z)) for (z, y) in prof]
bm.faces.new(L0)
bm.faces.new(list(reversed(L1)))
for k in range(len(prof)):
    bm.faces.new((L0[k], L1[k], L1[(k + 1) % len(prof)], L0[(k + 1) % len(prof)]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('split')
bm.to_mesh(me)
sp = bpy.data.objects.new('split', me)
bpy.context.scene.collection.objects.link(sp)
finish(sp, 'sp_branco', 0.01, 3, smooth_angle=40)
cs = [cutter_box(0.012, 0.012, 0.13, -0.41 + i * 0.021, 0.163, 0.09) for i in range(40)]   # grade de admissão vazada
cs.append(cutter_box(0.8, 0.036, 0.12, 0, -0.152, 0.13))                                   # boca de saída
cs.append(cutter_box(0.86, 0.003, 0.006, 0, -0.045, 0.237))                               # partição do painel
cut(sp, cs, 'sp_fenda')
S_ = [sp]
for i in range(18):
    S_.append(box(0.003, 0.03, 0.06, -0.38 + i * 0.045, -0.125, 0.13, 'sp_aleta', name='palheta'))
flap = box(0.8, 0.004, 0.07, 0, -0.142, 0.17, 'sp_branco', 0.0015, name='aleta')
rot_apply(flap, rx=0.35)
S_.append(flap)
S_.append(box(0.09, 0.022, 0.004, 0.3, 0.0, 0.2385, 'sp_visor', 0.006, name='visor'))
S_.append(tube([(-0.42, -0.05, 0.06), (-0.47, -0.055, 0.05), (-0.49, -0.06, 0.02), (-0.49, -0.06, -0.02)], 0.022, 'sp_isolante', name='tubo', sides=12))
S_.append(tube([(-0.42, -0.1, 0.09), (-0.46, -0.11, 0.08), (-0.47, -0.115, 0.04), (-0.47, -0.115, -0.02)], 0.008, 'sp_dreno', name='dreno', sides=8))
S_.append(cyl(0.04, 0.008, -0.485, -0.075, 0.002, 'sp_isolante', axis='z', n=24, name='espelho_tubo'))
for i in range(2):   # fita de acabamento na tubulação
    S_.append(cyl(0.0235, 0.012, -0.46 - i * 0.02, -0.053 - i * 0.004, 0.045 - i * 0.02, 'sp_grade', axis='x', n=16, name='fita'))
join(S_, 'split')

# ======================================================================= EXTINTOR (escala 1; Three.js aplica 1,1/1,15)
E_ = [lathe([(0, 0), (0.075, 0), (0.08, 0.02), (0.08, 0.42), (0.072, 0.455), (0.06, 0.47), (0.04, 0.49), (0.025, 0.5), (0, 0.5)], 'pintura_vermelha', n=40, name='cilindro'),
      cyl(0.081, 0.012, 0, 0.006, 0, 'of_fosco', n=40, bevel=0.002, name='base'),
      cyl(0.022, 0.06, 0, 0.53, 0, 'cromado', n=20, bevel=0.002, name='valvula'),
      box(0.1, 0.012, 0.03, 0.02, 0.565, 0, 'metal_preto', 0.003, name='alavanca'),
      box(0.09, 0.01, 0.028, 0.015, 0.548, 0, 'metal_preto', 0.003, name='punho'),
      cyl(0.016, 0.01, -0.03, 0.545, 0.0, 'cromado', axis='x', n=18, bevel=0.002, name='manometro'),
      cyl(0.013, 0.002, -0.036, 0.545, 0.0, 'of_papel', axis='x', n=18, name='mostrador'),
      cyl(0.003, 0.05, 0.0, 0.555, 0.018, 'cromado', axis='z', n=8, name='pino'),
      tube([(0.02, 0.52, 0.02), (0.08, 0.45, 0.06), (0.1, 0.25, 0.05), (0.09, 0.15, 0.04)], 0.008, 'borracha', name='mangueira', sides=8),
      cyl(0.012, 0.06, 0.09, 0.12, 0.04, 'borracha', n=14, r2=0.008, name='difusor')]
join(E_, 'extintor')

export_uv(OUT_GLB, OUT_BLEND)
