# Autoatendimento da bomba 1: maquininha de cartão (POS) detalhada, suporte de parede
# para a lateral da bomba e o cartão do cliente (ISO/IEC 7810 ID-1: 85,60 × 53,98 × 0,76 mm).
# Maquininha: comprimento 0,17 m (frente = +z, onde ficam o teclado e a fenda do chip;
# a impressora fica em −z), largura 0,078 m. A tela e as legendas das teclas recebem textura
# no Three.js (UV plana calculada ao carregar): aqui só a forma.
#   blender -b -P blender/autoatendimento.py -- <saida.glb> <saida.blend>
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from comum import *  # noqa
import comum

OUT_GLB, OUT_BLEND = args()
reset()
comum.MAT_DEF.update({
    'pos_corpo': (0x1d2430, 0, 0.45), 'pos_tela': (0x05080a, 0, 0.05), 'pos_tecla': (0x2a2f36, 0, 0.5), 'pos_tecla_topo': (0x2a2f36, 0, 0.5),
    'pos_tecla_vermelha': (0xc8102e, 0, 0.45), 'pos_tecla_amarela': (0xf2b900, 0, 0.45), 'pos_tecla_verde': (0x1f9a45, 0, 0.45),
    'pos_borracha': (0x0c0d0e, 0, 0.85), 'pos_papel': (0xf4f2ea, 0, 0.8), 'pos_serrilha': (0xb8bcc0, 1, 0.3),
    'suporte_metal': (0x2b2e31, 0.7, 0.4), 'cromo': (0xe8eaec, 1, 0.12),
    'cartao_frente': (0x163a6b, 0, 0.35), 'cartao_chip': (0xd4af37, 1, 0.25), 'cartao_borda': (0xdde2e6, 0, 0.4),
})

# ============================================================ MAQUININHA
def perfil(z):
    """altura do corpo ao longo do comprimento: 22 mm no teclado, sobe na impressora."""
    if z > -0.035:
        return 0.022 + (0.085 - z) * 0.03
    t = (-0.035 - z) / 0.05
    return 0.0256 + 0.026 * math.sin(min(1.0, t) * math.pi / 2)

# corpo: loft de seções retangulares arredondadas ao longo de z (frente +z → fundo −z)
bm = bmesh.new()
NZ, NA = 28, 24
rings = []
for i in range(NZ + 1):
    z = 0.085 - 0.17 * i / NZ
    H = perfil(z)
    k = 1.0 - 0.06 * (abs(z) / 0.085) ** 6          # pontas levemente afinadas
    hw, r = 0.039 * k, 0.009
    ring = []
    for a in range(NA):
        ang = 2 * math.pi * a / NA
        # superelipse: cantos arredondados de seção retangular
        cx, cy = math.cos(ang), math.sin(ang)
        px = hw * math.copysign(abs(cx) ** 0.35, cx)
        py = (H / 2) * math.copysign(abs(cy) ** 0.35, cy)
        ring.append(bm.verts.new(t2b(px, py + H / 2, z)))
    rings.append(ring)
for i in range(NZ):
    for a in range(NA):
        bm.faces.new((rings[i][a], rings[i][(a + 1) % NA], rings[i + 1][(a + 1) % NA], rings[i + 1][a]))
bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('corpo'); bm.to_mesh(me); bm.free()
corpo = bpy.data.objects.new('corpo', me); bpy.context.scene.collection.objects.link(corpo)
corpo = finish(corpo, 'pos_corpo', 0, smooth_angle=50)
ytop = lambda z: perfil(z)   # topo do corpo em z
# rebaixo da tela, fenda do chip (frente), fenda da tarja (lateral) e saída do papel
cut(corpo, [cutter_box(0.06, 0.006, 0.05, 0, ytop(-0.012) + 0.0005, -0.012),
            cutter_box(0.062, 0.0022, 0.03, 0, 0.0085, 0.08),
            cutter_box(0.006, 0.0035, 0.12, 0.039, 0.012, 0.0),
            cutter_box(0.058, 0.004, 0.003, 0, ytop(-0.082) - 0.001, -0.07)], 'pos_borracha')
P = [corpo]
P.append(box(0.056, 0.0015, 0.046, 0, ytop(-0.012) - 0.0021, -0.012, 'pos_tela', 0.0008, name='tela'))
# teclado 4 × 3 + 3 teclas de função; topo das teclas separado (recebe as legendas)
TOPS = []
for r in range(4):
    for k in range(3):
        x, z = -0.022 + k * 0.022, 0.026 + r * 0.0125
        y0 = ytop(z)
        P.append(box(0.018, 0.003, 0.0095, x, y0 + 0.0008, z, 'pos_tecla', 0.0012, seg=2, name='tecla'))
        TOPS.append(box(0.0165, 0.0002, 0.008, x, y0 + 0.0024, z, 'pos_tecla', name='topo'))
for k, m in enumerate(('pos_tecla_vermelha', 'pos_tecla_amarela', 'pos_tecla_verde')):
    x, z = -0.022 + k * 0.022, 0.0765
    y0 = ytop(z)
    P.append(box(0.018, 0.003, 0.0095, x, y0 + 0.0008, z, m, 0.0012, seg=2, name='tecla_f'))
    TOPS.append(box(0.0165, 0.0002, 0.008, x, y0 + 0.0024, z, 'pos_tecla', name='topo'))
topos = join(TOPS, 'pos_teclas_topo')
topos.data.materials.clear(); topos.data.materials.append(mat('pos_tecla_topo'))
# papel saindo da impressora + serrilha de corte
P.append(box(0.054, 0.0003, 0.022, 0, ytop(-0.082) + 0.004, -0.082, 'pos_papel', name='papel'))
P.append(box(0.062, 0.0012, 0.004, 0, ytop(-0.075) + 0.0006, -0.075, 'pos_serrilha', 0.0003, name='serrilha'))
# pés de borracha
for sx in (-0.026, 0.026):
    for sz in (-0.065, 0.065):
        P.append(cyl(0.005, 0.0015, sx, 0.0, sz, 'pos_borracha', n=12, name='pe'))
join(P, 'maquininha_pos')

# ============================================================ SUPORTE DE PAREDE (lateral da bomba)
# placa de fixação vertical em z = 0 (encosta na bomba), bandeja inclinada 55° para a frente (+z)
S = [box(0.11, 0.21, 0.004, 0, 0.105, 0.002, 'suporte_metal', 0.0015, name='placa')]
for sx in (-0.042, 0.042):
    for sy in (0.02, 0.19):
        S.append(cyl(0.0045, 0.003, sx, sy, 0.0055, 'cromo', axis='z', n=12, bevel=0.001, name='parafuso'))
band = [box(0.09, 0.003, 0.19, 0, 0, 0, 'suporte_metal', 0.001, name='bandeja')]
for sx in (-0.0465, 0.0465):
    band.append(box(0.003, 0.014, 0.19, sx, 0.0055, 0, 'suporte_metal', 0.001, name='aba'))
band.append(box(0.09, 0.016, 0.003, 0, 0.0065, 0.0955, 'suporte_metal', 0.001, name='batente'))
bandeja = join(band, 'bandeja_tmp')
rot_apply(bandeja, rx=math.radians(55))   # ponta baixa (+z, com batente) para fora; impressora da maquininha para cima
for v in bandeja.data.vertices:
    v.co += t2b(0, 0.1, 0.06)
S.append(bandeja)
join(S, 'suporte_pos')

# ============================================================ CARTÃO (deitado no plano xz; inserção pelo lado −z)
bm = bmesh.new()
W, L, T, R = 0.05398, 0.0856, 0.00076, 0.00318
pts = []
for cxs, czs, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
    for k in range(7):
        a = math.radians(a0 + 90 * k / 6)
        pts.append((cxs * (W / 2 - R) + R * math.cos(a), czs * (L / 2 - R) + R * math.sin(a)))
bot = [bm.verts.new(t2b(x, 0, z)) for x, z in pts]
top = [bm.verts.new(t2b(x, T, z)) for x, z in pts]
bm.faces.new(list(reversed(bot))); bm.faces.new(top)
n = len(pts)
for i in range(n):
    bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('cartao'); bm.to_mesh(me); bm.free()
c_ob = bpy.data.objects.new('cartao_corpo', me); bpy.context.scene.collection.objects.link(c_ob)
c_ob = finish(c_ob, 'cartao_frente', 0, smooth_angle=30)
# chip de contato (dourado) perto da borda que entra na fenda (−z)
C = [c_ob, box(0.0118, 0.00006, 0.0094, -0.012, T + 0.00003, -0.024, 'cartao_chip', 0.0006, seg=2, name='chip')]
join(C, 'cartao')

export(OUT_GLB, OUT_BLEND)
