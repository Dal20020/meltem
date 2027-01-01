# Dükkân içleri ve saksılar: Blender'da gerçek geometriyle kurulur, Cycles ile basılır. Kapı önünden bakış; cephe gölgelendiricisi camın ardında gösterir.
# Kullanım: python dukkan.py <firin|market|kafe|deniz|saksi> <çıktı.png> [örnek]
import bpy, sys, math, random
AD, OUT = sys.argv[1], sys.argv[2]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 96
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; R = random.Random({'firin': 3, 'market': 5, 'kafe': 7, 'deniz': 11, 'saksi': 13}[AD]); W, H = 3.2, 2.5
MT = {}
def mat(c, r=0.7, e=0.0, al=1.0, s=0.3):
    k = (tuple(round(x, 3) for x in c), r, e, al)
    if k in MT: return MT[k]
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Specular IOR Level'].default_value = s
    if e: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
    if al < 1: b.inputs['Alpha'].default_value = al
    MT[k] = m; return m
def desen(c1, c2, olc, tip='CHECKER', r=0.6):
    m = bpy.data.materials.new('d'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = r; g = nt.nodes.new('ShaderNodeNewGeometry')
    if tip == 'CHECKER': t = nt.nodes.new('ShaderNodeTexChecker'); t.inputs['Scale'].default_value = olc; t.inputs['Color1'].default_value = (*c1, 1); t.inputs['Color2'].default_value = (*c2, 1); nt.links.new(g.outputs['Position'], t.inputs['Vector']); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    elif tip == 'KARO':
        t = nt.nodes.new('ShaderNodeTexBrick'); t.offset = 0; t.inputs['Scale'].default_value = olc; t.inputs['Color1'].default_value = (*c1, 1); t.inputs['Color2'].default_value = (*[x * 0.93 for x in c1], 1); t.inputs['Mortar'].default_value = (*c2, 1); t.inputs['Mortar Size'].default_value = 0.012; t.inputs['Brick Width'].default_value = 0.5; t.inputs['Row Height'].default_value = 0.5
        s = nt.nodes.new('ShaderNodeSeparateXYZ'); q = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(g.outputs['Position'], s.inputs[0]); nt.links.new(s.outputs[0], q.inputs[0]); nt.links.new(s.outputs[2], q.inputs[1]); nt.links.new(q.outputs[0], t.inputs['Vector']); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    else:      # ahşap
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = olc; n.inputs['Detail'].default_value = 8; mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.35, 1, 4); nt.links.new(g.outputs['Position'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs['Vector']); rr = nt.nodes.new('ShaderNodeValToRGB'); rr.color_ramp.elements[0].color = (*c1, 1); rr.color_ramp.elements[1].color = (*c2, 1); rr.color_ramp.elements[0].position = 0.35; rr.color_ramp.elements[1].position = 0.68; nt.links.new(n.outputs[0], rr.inputs[0]); nt.links.new(rr.outputs[0], b.inputs['Base Color'])
    return m
ME = {}
def mesh(ad, yap):
    if ad not in ME: yap(); o = bpy.context.object; ME[ad] = o.data; bpy.data.objects.remove(o)
    return ME[ad]
def koy(me, p, olc=(1, 1, 1), rot=(0, 0, 0), m=None):
    o = bpy.data.objects.new('o', me); o.location = p; o.scale = olc; o.rotation_euler = rot; bpy.context.collection.objects.link(o)
    if m:
        if not me.materials: me.materials.append(m)
        o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = m
    return o
def kub(): return mesh('kub', lambda: bpy.ops.mesh.primitive_cube_add(size=1))
def top():
    def f(): bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, segments=20, ring_count=12); bpy.ops.object.shade_smooth()
    return mesh('top', f)
def sil():
    def f(): bpy.ops.mesh.primitive_cylinder_add(radius=0.5, depth=1, vertices=20)
    return mesh('sil', f)
def halka(k=0.18):
    def f(): bpy.ops.mesh.primitive_torus_add(major_radius=0.5, minor_radius=k * 0.5, major_segments=28, minor_segments=10); bpy.ops.object.shade_smooth()
    return mesh(f'halka{k}', f)
def sise():
    def f():
        pr = [(0.0, 0), (0.5, 0), (0.5, 0.60), (0.42, 0.70), (0.19, 0.80), (0.17, 0.97), (0.21, 0.98), (0.21, 1.0), (0, 1.0)]; n = 14; V = [(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n), z) for r, z in pr for k in range(n)]; F = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(pr) - 1) for k in range(n)]
        me = bpy.data.meshes.new('s'); me.from_pydata(V, [], F); o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    return mesh('sise', f)
def K(x, y, z, a, b, c, m, rot=(0, 0, 0)): return koy(kub(), (x, y, z), (a, b, c), rot, m)
def T(x, y, z, a, b, c, m, rot=(0, 0, 0)): return koy(top(), (x, y, z), (a, b, c), rot, m)
def S(x, y, z, d, h, m, rot=(0, 0, 0)): return koy(sil(), (x, y, z), (d, d, h), rot, m)
def isik(x, y, z, e, c=(1, 0.72, 0.42), r=0.05): l = bpy.data.lights.new('l', 'POINT'); l.energy = e; l.color = c; l.shadow_soft_size = r; o = bpy.data.objects.new('l', l); o.location = (x, y, z); bpy.context.collection.objects.link(o)
def oda(duvar, zemin, tavan=(0.75, 0.74, 0.70), D=3.2, alt=None):
    K(0, D + 0.05, H / 2, W + 0.2, 0.1, H + 0.2, duvar); K(-W / 2 - 0.05, D / 2, H / 2, 0.1, D, H + 0.2, duvar); K(W / 2 + 0.05, D / 2, H / 2, 0.1, D, H + 0.2, duvar); K(0, D / 2, -0.05, W + 0.2, D + 0.4, 0.1, zemin); K(0, D / 2, H + 0.05, W + 0.2, D, 0.1, mat(tavan))
    if alt: K(0, D - 0.005, 0.6, W, 0.02, 1.2, alt); K(-W / 2 + 0.005, D / 2, 0.6, 0.02, D, 1.2, alt); K(W / 2 - 0.005, D / 2, 0.6, 0.02, D, 1.2, alt)
ahsap = desen((0.20, 0.11, 0.05), (0.42, 0.25, 0.12), 9, 'AHSAP'); koyu = desen((0.07, 0.04, 0.02), (0.17, 0.09, 0.045), 9, 'AHSAP'); beyaz = mat((0.78, 0.77, 0.74)); metal = mat((0.55, 0.56, 0.58), 0.35)
def raf(x0, x1, y, zler, der, m, dik=True):
    for z in zler: K((x0 + x1) / 2, y, z, x1 - x0, der, 0.03, m)
    if dik:
        for x in (x0, (x0 + x1) / 2, x1): K(x, y, (min(zler) + max(zler)) / 2 + 0.1, 0.03, der, max(zler) - min(zler) + 0.5, m)
def lamba(x, y, z, e, c=(1, 0.74, 0.44)): S(x, y, (z + H) / 2, 0.012, H - z, mat((0.05, 0.05, 0.05))); T(x, y, z, 0.13, 0.13, 0.13, mat((1.0, 0.80, 0.52), 0.5, 9)); koy(mesh('koni', lambda: bpy.ops.mesh.primitive_cone_add(radius1=0.5, radius2=0.12, depth=1, vertices=24)), (x, y, z + 0.09), (0.34, 0.34, 0.16), (0, 0, 0), mat((0.08, 0.16, 0.14), 0.4)); isik(x, y - 0.02, z - 0.12, e, c)
if AD == 'firin':
    oda(mat((0.80, 0.70, 0.52)), desen((0.42, 0.20, 0.11), (0.60, 0.52, 0.42), 3.3), alt=desen((0.80, 0.80, 0.78), (0.50, 0.50, 0.48), 3.4, 'KARO')); raf(-1.45, 1.45, 2.95, (1.02, 1.36, 1.70, 2.04), 0.36, ahsap)
    kab = [(0.50, 0.25, 0.08), (0.62, 0.34, 0.12), (0.40, 0.18, 0.06), (0.70, 0.43, 0.19)]
    for z in (1.02, 1.36, 1.70, 2.04):
        x = -1.38
        while x < 1.36:
            t = R.random(); m = mat(R.choice(kab), 0.8)
            if t < 0.5: d = R.uniform(0.19, 0.26); T(x + d / 2, 2.86, z + 0.075, d, d, 0.15, m); x += d * 1.02
            elif t < 0.85: T(x + 0.065, 2.84, z + 0.07, 0.12, 0.34, 0.13, m, (0, 0, R.uniform(-0.1, 0.1))); x += 0.135
            else: koy(halka(0.34), (x + 0.12, 2.80, z + 0.12), (0.22, 0.22, 0.2), (1.35, 0, 0), m); x += 0.25
    K(-0.35, 1.55, 0.50, 2.3, 0.55, 1.0, ahsap); K(-0.35, 1.27, 0.52, 2.2, 0.02, 0.72, mat((0.30, 0.22, 0.12))); K(-0.35, 1.55, 1.03, 2.36, 0.62, 0.05, mat((0.62, 0.60, 0.56), 0.25))
    for zi, z in enumerate((1.10, 1.30)):
        K(-0.35, 1.50, z - 0.03, 2.2, 0.45, 0.02, metal)
        for i in range(21): T(-1.40 + i * 0.105, 1.38 + 0.07 * (i % 2), z + 0.02, 0.085, 0.11, 0.06, mat(R.choice([(0.72, 0.42, 0.13), (0.80, 0.55, 0.25), (0.45, 0.20, 0.08), (0.85, 0.72, 0.50)]), 0.5), (0, 0, R.uniform(-0.5, 0.5)))
    for x in (-1.40, 0.70): S(x, 1.3, 1.24, 0.02, 0.42, metal)
    K(-0.35, 1.48, 1.46, 2.2, 0.5, 0.015, mat((0.8, 0.85, 0.85), 0.05)); S(1.15, 0.75, 0.32, 0.5, 0.64, mat((0.46, 0.29, 0.13), 0.9))
    for i in range(13): a = R.uniform(0, 6.28); q = R.uniform(0, 0.15); S(1.15 + q * math.cos(a), 0.75 + q * math.sin(a), 0.75, 0.065, 0.62, mat(R.choice(kab), 0.8), (R.uniform(-0.25, 0.25), R.uniform(-0.25, 0.25), 0))
    for x in (-0.9, 0.3, 1.2): lamba(x, 1.4, 2.02, 26)
elif AD == 'market':
    oda(mat((0.72, 0.74, 0.70)), desen((0.52, 0.50, 0.46), (0.36, 0.35, 0.33), 2.4)); pal = [(0.62, 0.07, 0.05), (0.05, 0.20, 0.46), (0.75, 0.52, 0.05), (0.07, 0.33, 0.13), (0.70, 0.68, 0.62), (0.55, 0.24, 0.05), (0.30, 0.08, 0.28), (0.08, 0.34, 0.40), (0.80, 0.30, 0.10)]
    for y, x0, x1 in ((2.95, -1.55, 1.05),):
        zs = (0.12, 0.50, 0.88, 1.26, 1.64, 2.0); raf(x0, x1, y, zs, 0.38, beyaz)
        for z in zs:
            x = x0 + 0.05
            while x < x1 - 0.1:
                t = R.random(); c = R.choice(pal); n = R.randint(2, 5)
                if t < 0.45: a = R.uniform(0.07, 0.13); h = R.uniform(0.16, 0.30); [K(x + a * (i + 0.5), 2.83, z + 0.015 + h / 2, a * 0.94, 0.10, h, mat(c, 0.5)) for i in range(n)]; [K(x + a * (i + 0.5), 2.775, z + 0.015 + h * 0.62, a * 0.7, 0.012, h * 0.28, mat((0.80, 0.78, 0.70), 0.5)) for i in range(n)]; x += a * n
                elif t < 0.72: d = R.uniform(0.07, 0.10); h = R.uniform(0.10, 0.15); [S(x + d * (i + 0.5), 2.82, z + 0.015 + h / 2 + h * k, d * 0.96, h * 0.97, mat(c, 0.35)) for i in range(n) for k in (0, 1)]; x += d * n
                else: d = R.uniform(0.075, 0.095); [koy(sise(), (x + d * (i + 0.5), 2.82, z + 0.015), (d, d, 0.29), (0, 0, 0), mat(R.choice([(0.05, 0.16, 0.05), (0.22, 0.10, 0.02), (0.55, 0.45, 0.10), (0.30, 0.03, 0.05)]), 0.12)) for i in range(n)]; x += d * n
    K(1.33, 2.5, 1.0, 0.52, 0.7, 2.0, mat((0.80, 0.81, 0.82), 0.3)); K(1.33, 2.14, 1.05, 0.44, 0.02, 1.70, mat((0.55, 0.70, 0.78), 0.2, 0.55))
    for z in (0.35, 0.70, 1.05, 1.40):
        for i in range(5): koy(sise(), (1.16 + i * 0.085, 2.10, z), (0.07, 0.07, 0.26), (0, 0, 0), mat(R.choice([(0.05, 0.25, 0.07), (0.5, 0.05, 0.03), (0.75, 0.55, 0.06), (0.60, 0.70, 0.75)]), 0.12))
    mey = [((0.85, 0.34, 0.02), 0.082), ((0.88, 0.70, 0.05), 0.070), ((0.66, 0.045, 0.02), 0.074), ((0.10, 0.28, 0.03), 0.080), ((0.48, 0.60, 0.10), 0.066), ((0.58, 0.10, 0.06), 0.072), ((0.10, 0.03, 0.08), 0.085), ((0.72, 0.36, 0.20), 0.070)]; kasa = desen((0.34, 0.22, 0.11), (0.58, 0.42, 0.24), 12, 'AHSAP')
    for s in (0, 1):
        for i in range(4):
            cx = -1.17 + i * 0.78; cy = 0.62 + s * 0.52; cz = 0.40 + s * 0.34; c, d = mey[(i * 2 + s * 3) % 8]; K(cx, cy, cz - 0.10, 0.72, 0.48, 0.02, kasa, (0.35, 0, 0)); K(cx, cy - 0.235, cz - 0.10, 0.73, 0.02, 0.15, kasa, (0.35, 0, 0)); K(cx - 0.36, cy, cz - 0.03, 0.02, 0.48, 0.15, kasa, (0.35, 0, 0)); K(cx + 0.36, cy, cz - 0.03, 0.02, 0.48, 0.15, kasa, (0.35, 0, 0)); K(cx, cy + 0.1, cz * 0.5 - 0.1, 0.70, 0.30, cz - 0.15, koyu)
            for a in range(int(0.68 / d)):
                for b in range(int(0.46 / d)):
                    for k in (0, 1):
                        x = cx - 0.33 + (a + 0.5 + 0.5 * k) * d; y = -0.21 + (b + 0.5 + 0.5 * k) * d
                        if abs(x - cx) < 0.33 and y < 0.22: cc = [q * R.uniform(0.8, 1.15) for q in c]; T(x, cy + y * math.cos(0.35), cz - 0.03 + y * math.sin(0.35) + k * d * 0.6, d, d * (1.5 if c[0] < 0.11 and c[2] > 0.05 else 1), d * 0.95, mat(cc, 0.35))
    for i in range(3): T(-1.25 + i * 0.36, 0.22, 0.15, 0.36, 0.30, 0.29, mat((0.05, 0.16, 0.045), 0.35))
    for x in (-0.9, 0.5): K(x, 1.6, H - 0.06, 1.1, 0.16, 0.05, mat((0.95, 0.97, 1.0), 0.5, 7)); isik(x, 1.6, H - 0.25, 34, (0.95, 0.97, 1.0), 0.2)
elif AD == 'kafe':
    oda(mat((0.80, 0.78, 0.72)), desen((0.34, 0.33, 0.31), (0.48, 0.46, 0.42), 2.2), alt=mat((0.06, 0.20, 0.36), 0.5)); K(0.2, 2.35, 0.56, 2.5, 0.5, 1.12, koyu); K(0.2, 2.30, 1.14, 2.6, 0.62, 0.05, ahsap); raf(-1.0, 1.4, 3.02, (1.35, 1.68, 2.0), 0.24, koyu); K(0.2, 3.13, 1.75, 2.4, 0.02, 1.0, mat((0.95, 0.66, 0.34), 0.6, 0.55))
    for z in (1.35, 1.68, 2.0):
        for i in range(25): koy(sise(), (-0.95 + i * 0.095, 2.98 + R.uniform(-0.03, 0.03), z + 0.015), (0.075, 0.075, R.uniform(0.20, 0.29)), (0, 0, 0), mat(R.choice([(0.05, 0.18, 0.07), (0.30, 0.13, 0.03), (0.70, 0.75, 0.75), (0.45, 0.05, 0.04), (0.65, 0.48, 0.08), (0.10, 0.25, 0.45)]), 0.1))
    K(0.75, 2.25, 1.36, 0.55, 0.42, 0.40, metal); S(0.55, 2.02, 1.24, 0.05, 0.14, beyaz); S(0.80, 2.02, 1.24, 0.05, 0.14, beyaz); [S(-0.6 + i * 0.1, 2.15, 1.21, 0.07, 0.08, beyaz) for i in range(5)]
    hasir = mat((0.62, 0.45, 0.22), 0.9); mavi = mat((0.05, 0.22, 0.42), 0.5)
    def sandalye(x, y, a):
        ca, sa = math.cos(a), math.sin(a); P = lambda u, v: (x + u * ca - v * sa, y + u * sa + v * ca)
        for u in (-0.18, 0.18):
            for v in (-0.18, 0.18): p = P(u, v); S(p[0], p[1], (0.22 if v < 0 else 0.44), 0.035, 0.44 if v < 0 else 0.88, mavi)
        K(x, y, 0.45, 0.42, 0.42, 0.035, hasir, (0, 0, a)); p = P(0, 0.18); K(p[0], p[1], 0.80, 0.38, 0.025, 0.06, mavi, (0, 0, a)); K(p[0], p[1], 0.64, 0.38, 0.025, 0.05, mavi, (0, 0, a))
    bez = desen((0.80, 0.80, 0.78), (0.10, 0.25, 0.50), 14)
    for x, y in ((-0.95, 0.95), (0.72, 0.75), (-0.2, 1.65)):
        K(x, y, 0.745, 0.74, 0.74, 0.02, bez); K(x, y - 0.37, 0.64, 0.74, 0.01, 0.22, bez); S(x, y, 0.37, 0.07, 0.74, mat((0.1, 0.1, 0.1))); koy(sise(), (x + 0.1, y, 0.755), (0.07, 0.07, 0.24), (0, 0, 0), mat((0.05, 0.2, 0.08), 0.1)); [S(x + u, y + v, 0.80, 0.06, 0.09, mat((0.75, 0.8, 0.82), 0.05)) for u, v in ((-0.18, -0.1), (0.2, -0.16))]; S(x - 0.05, y - 0.2, 0.76, 0.22, 0.015, beyaz)
        sandalye(x - 0.52, y, 1.57 + R.uniform(-0.2, 0.2)); sandalye(x + 0.52, y, -1.57 + R.uniform(-0.2, 0.2))
    for x, z, c in ((-1.3, 1.75, (0.12, 0.30, 0.46)), (-1.3, 2.15, (0.55, 0.40, 0.20))): K(x, 3.12, z, 0.36, 0.03, 0.28, koyu); K(x, 3.10, z, 0.30, 0.02, 0.22, mat(c))
    for x, y in ((-0.95, 0.95), (0.72, 0.75), (-0.2, 1.65)): lamba(x, y, 1.78, 20)
elif AD == 'deniz':
    oda(mat((0.66, 0.68, 0.68)), desen((0.30, 0.24, 0.17), (0.44, 0.35, 0.24), 5, 'AHSAP')); K(0, 3.15, 1.3, 3.1, 0.03, 2.1, desen((0.46, 0.34, 0.20), (0.62, 0.47, 0.29), 6, 'AHSAP'))
    hc = [(0.78, 0.77, 0.72), (0.05, 0.16, 0.42), (0.72, 0.22, 0.03), (0.62, 0.06, 0.05), (0.10, 0.33, 0.16), (0.75, 0.66, 0.38)]
    for j in range(3):
        for i in range(7):
            x = -1.35 + i * 0.37; z = 2.15 - j * 0.42; c = R.choice(hc); S(x, 3.08, z + 0.15, 0.02, 0.12, metal, (1.57, 0, 0))
            for k in range(4): koy(halka(0.13), (x + R.uniform(-0.01, 0.01), 3.06 - k * 0.022, z - 0.005 * k), (0.27 - 0.01 * k, 0.33, 0.27), (1.5, 0, R.uniform(-0.1, 0.1)), mat([q * R.uniform(0.85, 1.1) for q in c], 0.8))
    for i in range(5): x = 0.62 + i * 0.2; T(x, 2.3, 1.78, 0.17, 0.17, 0.52, mat([(0.80, 0.80, 0.78), (0.05, 0.12, 0.35), (0.80, 0.80, 0.78), (0.05, 0.12, 0.35), (0.72, 0.20, 0.04)][i], 0.35)); S(x, 2.3, 2.27, 0.012, 0.5, beyaz)
    for x, z in ((-1.15, 1.5), (-0.55, 1.62)): koy(halka(0.28), (x, 1.9, z), (0.62, 0.62, 0.5), (1.5, 0, 0), mat((0.80, 0.20, 0.03), 0.5)); [K(x + 0.31 * math.cos(a), 1.86, z + 0.31 * math.sin(a), 0.10, 0.09, 0.07, beyaz, (0, -a, 0)) for a in (0.78, 2.35, 3.92, 5.5)]
    K(-0.5, 1.15, 0.42, 2.0, 0.7, 0.84, ahsap); K(-0.5, 1.10, 0.86, 2.1, 0.8, 0.04, koyu)
    for i in range(7): x = -1.35 + i * 0.27; c = R.choice(hc); S(x, 1.05, 0.99, 0.20, 0.22, mat(c, 0.7)); S(x, 1.05, 1.11, 0.22, 0.015, ahsap); S(x, 1.05, 0.885, 0.22, 0.015, ahsap)
    for i in range(6): K(1.05 + 0.17 * (i % 3), 0.95, 0.35 + 0.45 * (i // 3), 0.15, 0.30, 0.40, mat((0.82, 0.26, 0.03) if i % 2 else (0.80, 0.60, 0.05), 0.8))
    for i in range(4): S(1.42 - i * 0.07, 2.9, 1.15, 0.035, 2.3, ahsap, (0.05, 0.02 * i, 0))
    for i in range(3): T(0.35 + i * 0.36, 0.45, 0.17, 0.33, 0.33, 0.34, mat([(0.80, 0.22, 0.03), (0.78, 0.60, 0.04), (0.80, 0.22, 0.03)][i], 0.35))
    for x in (-0.8, 0.8): lamba(x, 1.5, 2.05, 30, (1, 0.86, 0.66))
if AD == 'saksi':
    # dört sprite (2×2 m alan, her biri 1×1 m): sardunyalı uzun saksı, fesleğen tenekeleri, tek toprak saksı, begonvil çalısı
    yap = mesh('yap', lambda: bpy.ops.mesh.primitive_circle_add(vertices=7, radius=0.5, fill_type='NGON')); toprak = mat((0.50, 0.19, 0.08), 0.85); cic = mesh('cic', lambda: bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.5))
    def cali(cx, cz, rx, rz, n, c, b, ck=None, nc=0, ry=0.16):
        for i in range(n):
            a, q, e = R.uniform(0, 6.28), R.random() ** 0.45, R.uniform(-1, 1); x = cx + rx * q * math.cos(a) * math.sqrt(1 - e * e * 0.6); z = cz + rz * e * math.sqrt(1 - (q * math.cos(a)) ** 2 * 0.6); y = ry * q * math.sin(a); g = R.uniform(0.65, 1.35); d = b * R.uniform(0.7, 1.3); koy(yap, (x, y, z), (d, d * 0.8, 1), (1.2 + R.uniform(-0.8, 0.8), R.uniform(-0.7, 0.7), R.uniform(0, 6.28)), mat([round(k * g * 20) / 20 * 1.0 if False else k * (0.75 if g < 0.9 else 1.0 if g < 1.15 else 1.25) for k in c], 0.6))
        for i in range(nc):
            a, q, e = R.uniform(0, 6.28), R.uniform(0.55, 1.05), R.uniform(-0.3, 1.0); x = cx + rx * q * math.cos(a); z = cz + rz * e; y = -ry * R.uniform(0.5, 1.15); cc = R.choice(ck)
            for k in range(7): koy(cic, (x + R.gauss(0, 0.016), y + R.gauss(0, 0.012), z + R.gauss(0, 0.014)), (0.032, 0.03, 0.03), (0, 0, 0), mat(cc, 0.6))
    K(-0.5, 0, 1.10, 0.86, 0.20, 0.18, toprak); K(-0.5, 0, 1.195, 0.90, 0.24, 0.03, toprak); [cali(-0.5 + u, 1.36, 0.17, 0.16, 300, (0.07, 0.17, 0.035), 0.055, [(0.72, 0.03, 0.03), (0.80, 0.10, 0.14)], 9) for u in (-0.28, 0.0, 0.28)]
    for u, c in ((0.22, (0.06, 0.20, 0.45)), (0.50, (0.72, 0.55, 0.08)), (0.78, (0.10, 0.32, 0.16))): K(u, 0, 1.13, 0.20, 0.20, 0.26, mat(c, 0.4)); K(u, -0.101, 1.13, 0.12, 0.004, 0.12, mat((0.78, 0.74, 0.62), 0.5)); cali(u, 1.40, 0.14, 0.14, 520, (0.09, 0.24, 0.03), 0.034)
    koy(mesh('sak', lambda: bpy.ops.mesh.primitive_cone_add(radius1=0.34, radius2=0.5, depth=1, vertices=28)), (-0.5, 0, 0.17), (0.38, 0.38, 0.32), (0, 0, 0), toprak); S(-0.5, 0, 0.33, 0.41, 0.045, toprak); cali(-0.5, 0.62, 0.34, 0.30, 900, (0.06, 0.16, 0.04), 0.07, [(0.80, 0.50, 0.55), (0.80, 0.78, 0.74)], 14, 0.28)
    cali(0.5, 0.46, 0.46, 0.44, 1500, (0.07, 0.15, 0.035), 0.06, [(0.62, 0.03, 0.26), (0.72, 0.06, 0.34), (0.50, 0.02, 0.22)], 170, 0.3)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
if AD == 'saksi': cam.type = 'ORTHO'; cam.ortho_scale = 2.0; co.location = (0, -5, 1.0); co.rotation_euler = (math.pi / 2, 0, 0); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.0; sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 512; l = bpy.data.lights.new('g', 'SUN'); l.energy = 0.9; l.angle = 0.6; o = bpy.data.objects.new('g', l); o.rotation_euler = (0.9, 0.3, 0); bpy.context.collection.objects.link(o)
else:
    cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36; d = 7.5; cam.lens = 36 * d / W; co.location = (0, -d, H / 2); co.rotation_euler = (math.pi / 2, 0, 0); cam.clip_start = 0.1; bg.inputs[1].default_value = 0.0; sc.render.resolution_x = 640; sc.render.resolution_y = 500; l = bpy.data.lights.new('g', 'AREA'); l.shape = 'RECTANGLE'; l.size = W; l.size_y = H; l.energy = 46; l.color = (0.86, 0.93, 1.0); o = bpy.data.objects.new('g', l); o.location = (0, -0.35, H / 2); o.rotation_euler = (math.pi / 2, 0, 0); o.visible_camera = False; bpy.context.collection.objects.link(o)
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)
