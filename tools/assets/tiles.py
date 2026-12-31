# Döşenen dokular: Blender'da gerçek geometriyle kurulan kiremit çatı, moloz taş duvar, çakıl ve tepeden görünen maki / çam örtüsü.
# Tepeden dik (ortografik) bakışla renk, normal, ortam kapanması ve yükseklik katmanları basılır; kenarları birbirine uyar.
# Kullanım: python tiles.py <ad> <çıktı klasörü> [örnek] [piksel]
import bpy, sys, os, math, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trees as T
KAYNAK = os.environ.get('FOTO', '/home/claude/assets/x/aframe-enviropacks-0.10.0/package/asset')

def mesh(name, V, F, mat=None, attrs=None, smooth=False):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); F = [list(f) for f in F]; tot = np.array([len(f) for f in F], np.int32)
    me.loops.add(int(tot.sum())); me.loops.foreach_set('vertex_index', np.concatenate([np.array(f, np.int32) for f in F])); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(tot)[:-1]]).astype(np.int32)); me.polygons.foreach_set('loop_total', tot)
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    for k, v in (attrs or {}).items():
        v = np.asarray(v, np.float32); a = me.attributes.new(k, 'FLOAT_COLOR' if v.ndim == 2 else 'FLOAT', 'POINT'); a.data.foreach_set('color' if v.ndim == 2 else 'value', v.ravel())
    me.update(calc_edges=True); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    return ob

def nodes(name, rough=0.9):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = 0.0; return m, nt, b

def attr(nt, name): n = nt.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; return n
def noise(nt, scale, detail=8, rough=0.6, vec=None):
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    if vec is None: g = nt.nodes.new('ShaderNodeNewGeometry'); vec = g.outputs['Position']
    nt.links.new(vec, n.inputs['Vector']); return n
def ramp(nt, src, stops):
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1) if len(c) == 3 else c
    nt.links.new(src, r.inputs[0]); return r
def mixc(nt, a, b, fac, mode='MULTIPLY'):
    m = nt.nodes.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = mode
    if isinstance(fac, float): m.inputs[0].default_value = fac
    else: nt.links.new(fac, m.inputs[0])
    nt.links.new(a, m.inputs[6]); nt.links.new(b, m.inputs[7]); return m.outputs[2]

def tiled(ob, S, reach):
    """nesneyi ±S kaydırarak çoğalt: kenardan taşanlar karşı kenardan girsin"""
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if i or j: o = ob.copy(); o.location = (ob.location[0] + i * S, ob.location[1] + j * S, ob.location[2]); bpy.context.collection.objects.link(o)

# ---------- kiremit ----------
def kiremit(S=3.2, seed=4):
    """oluklu (alaturka) kiremit: alt sıra çukur, üst sıra kapak; her biri biraz kaymış, dönmüş, farklı pişmiş"""
    rng = np.random.default_rng(seed); nx, ny = 16, 9; w = S / nx; ln = S / ny; V = []; F = []; C = []; K = []; ns = 10; nl = 5
    for j in range(-1, ny + 2):
        for i in range(-1, nx + 2):
            r = np.random.default_rng((seed * 7919 + ((i % nx) * 131 + (j % ny) * 17)) % (2 ** 31))
            for kapak in (0, 1):
                cx = (i + (0.5 if kapak else 0)) * w; y0 = j * ln; rad0 = w * (0.40 if kapak else 0.43) * r.uniform(0.95, 1.05); L = ln * 1.28; rot = r.normal(0, 0.022); dx = r.normal(0, 0.006); dz = r.normal(0, 0.0045); tilt = r.normal(0, 0.006)
                col = r.random(4); o = len(V); th = 0.013
                for a in range(nl + 1):
                    t = a / nl; y = t * L; rad = rad0 * (1.08 - 0.16 * t if kapak else 0.92 + 0.16 * t); zz = 0.052 * (1 - t) + 0.004 if kapak else 0.030 * (1 - t)
                    for lay in (0, 1):
                        rr = rad - (th if lay else 0)
                        for b in range(ns + 1):
                            ph = math.pi * b / ns; X = -math.cos(ph) * rr; Z = (math.sin(ph) * rr * 0.92 if kapak else -math.sin(ph) * rr * 0.55 + rr * 0.55)
                            if not kapak: Z -= (th if lay else 0)
                            x = cx + dx + X * math.cos(rot) - (y - L / 2) * math.sin(rot); yy = y0 + X * math.sin(rot) + y * math.cos(rot); V.append((x - S / 2, yy - S / 2, zz + dz + Z + tilt * X / w + (0.022 if kapak else 0))); C.append((*col[:3], 1)); K.append(col[3])
                n1 = ns + 1
                for a in range(nl):
                    for b in range(ns):
                        for lay in (0, 1): p = o + (a * 2 + lay) * n1 + b; q = p + 2 * n1; F.append((p, p + 1, q + 1, q) if lay == 0 else (p, q, q + 1, p + 1))
                for b in range(ns):
                    p = o + b; q = o + n1 + b; F.append((p, q, q + 1, p + 1)); p = o + nl * 2 * n1 + b; q = p + n1; F.append((p, p + 1, q + 1, q))
    m, nt, bs = nodes('kiremit'); a = attr(nt, 'renk'); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(a.outputs['Color'], sp.inputs[0])
    base = ramp(nt, sp.outputs[0], [(0.0, (0.42, 0.175, 0.095)), (0.35, (0.50, 0.225, 0.125)), (0.65, (0.56, 0.285, 0.165)), (0.86, (0.40, 0.21, 0.14)), (1.0, (0.60, 0.38, 0.25))])
    n1 = noise(nt, 26, 8, 0.65); n2 = noise(nt, 3.1, 6, 0.6); n3 = noise(nt, 110, 4, 0.6)
    c = mixc(nt, base.outputs[0], ramp(nt, n1.outputs[0], [(0.30, (0.58, 0.55, 0.52)), (0.62, (1.12, 1.10, 1.08))]).outputs[0], 0.85)
    c = mixc(nt, c, ramp(nt, n2.outputs[0], [(0.40, (0.50, 0.50, 0.46)), (0.58, (1, 1, 1))]).outputs[0], 0.75)                    # is, yosun
    li = nt.nodes.new('ShaderNodeRGB'); li.outputs[0].default_value = (0.62, 0.58, 0.44, 1); c = mixc(nt, c, li.outputs[0], ramp(nt, noise(nt, 15, 10, 0.72).outputs[0], [(0.66, (0, 0, 0)), (0.74, (0.75, 0.75, 0.75))]).outputs[0], 'MIX')   # liken
    nt.links.new(c, bs.inputs['Base Color']); bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.004; nt.links.new(n3.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], bs.inputs['Normal'])
    mesh('kiremit', V, F, m, {'renk': C}, True); m2, _, b2 = nodes('alt'); b2.inputs['Base Color'].default_value = (0.05, 0.035, 0.025, 1); mesh('alt', [(-S, -S, -0.02), (S, -S, -0.02), (S, S, -0.02), (-S, S, -0.02)], [(0, 1, 2, 3)], m2); return S

# ---------- moloz taş duvar ----------
KAYA = os.environ.get('KAYA', '/home/claude/tokisangames/terrain3d/project/demo/assets/textures/rock023_alb_ht.png')
def rockmat(name, scale, sat=0.5, val=1.35, duz=0.40):
    """fotoğraftan kireçtaşı: her taş dokunun başka yerinden, kendi tonuyla"""
    m, nt, bs = nodes(name); im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(KAYA, check_existing=True); im.projection = 'BOX'; im.projection_blend = 0.3
    a = attr(nt, 'renk'); tc = nt.nodes.new('ShaderNodeTexCoord'); ad = nt.nodes.new('ShaderNodeVectorMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = (9, 7, 5); nt.links.new(a.outputs['Color'], ad.inputs[0]); nt.links.new(tc.outputs['Object'], ad.inputs[2]); mp = nt.nodes.new('ShaderNodeVectorMath'); mp.operation = 'SCALE'; mp.inputs['Scale'].default_value = scale; nt.links.new(ad.outputs[0], mp.inputs[0]); nt.links.new(mp.outputs[0], im.inputs[0])
    hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat; hs.inputs['Value'].default_value = val; mn_ = nt.nodes.new('ShaderNodeRGB'); mn_.outputs[0].default_value = (0.30, 0.30, 0.30, 1); nt.links.new(mixc(nt, im.outputs[0], mn_.outputs[0], duz, 'LIGHTEN' if duz > 0.9 else 'MIX'), hs.inputs['Color']); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(a.outputs['Color'], sp.inputs[0])
    tint = ramp(nt, sp.outputs[0], [(0.0, (1.10, 1.02, 0.88)), (0.3, (1.14, 1.10, 1.02)), (0.55, (0.86, 0.83, 0.78)), (0.75, (1.18, 1.00, 0.76)), (0.9, (1.0, 0.80, 0.62)), (1.0, (1.22, 1.17, 1.06))]); c = mixc(nt, hs.outputs[0], tint.outputs[0], 1.0); n1 = noise(nt, 14, 8, 0.7)
    nt.links.new(mixc(nt, c, ramp(nt, n1.outputs[0], [(0.32, (0.80, 0.78, 0.75)), (0.62, (1.05, 1.05, 1.05))]).outputs[0], 0.8), bs.inputs['Base Color']); return m
def clip(poly, n, d):
    out = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]; da = a[0] * n[0] + a[1] * n[1] - d; db = b[0] * n[0] + b[1] * n[1] - d
        if da <= 0: out.append(a)
        if da * db < 0: t = da / (da - db); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out
def tasduvar(S=3.6, seed=9):
    """Hydra konaklarının kireçtaşı moloz duvarı: köşeli, düzensiz taşlar (kabaca sıralı), aralarında kireç harcı"""
    from mathutils import noise as mn, Vector
    rng = np.random.default_rng(seed); P = []; y = 0.0; rows = []
    while y < S - 0.08: h = rng.uniform(0.15, 0.30); h = S - y if S - y - h < 0.12 else h; rows.append((y, h)); y += h
    for y, h in rows:
        x = 0.0; off = rng.uniform(0, 0.3)
        while x < S - 0.06: w = float(np.clip(rng.lognormal(math.log(0.29), 0.45), 0.10, 0.62)); w = S - x if S - x - w < 0.10 else w; P.append(((x + w / 2 + off) % S, (y + h * rng.uniform(0.30, 0.70)) % S, (min(w, h * 1.7) ** 2) * 0.22 + rng.uniform(-0.002, 0.004))); x += w
    ax = 0.72; m = rockmat('tas', 0.42)                                      # ax: yatık taşlar (yatay uzaklık küçültülür)
    for k, (x, y, r) in enumerate(P):
        poly = [(-0.7, -0.45), (0.7, -0.45), (0.7, 0.45), (-0.7, 0.45)]
        for j, (u, v, q) in enumerate(P):
            for i1 in (-1, 0, 1):
                for i2 in (-1, 0, 1):
                    dx = (u + i1 * S - x); dy = (v + i2 * S - y)
                    if (j == k and not i1 and not i2) or abs(dx) > 1.3 or abs(dy) > 0.9: continue
                    nx, ny = dx * ax * ax, dy; poly = clip(poly, (nx, ny), (dx * dx * ax * ax + dy * dy + r - q) / 2)
                    if len(poly) < 3: break
        if len(poly) < 3: continue
        gap = rng.uniform(0.006, 0.013); Q = np.array(poly); c = Q.mean(0); A = np.roll(Q, -1, 0) - Q; L = np.linalg.norm(A, axis=1)
        if min(Q.max(0) - Q.min(0)) < 0.05: continue
        # kenar boyunca eşit aralıklı noktalar, köşeler kırık
        n = 56; cum = np.concatenate([[0], np.cumsum(L)]); s = np.linspace(0, cum[-1], n, endpoint=False); idx = np.clip(np.searchsorted(cum, s, 'right') - 1, 0, len(Q) - 1); B = Q[idx] + A[idx] * ((s - cum[idx]) / np.maximum(L[idx], 1e-6))[:, None]
        for _ in range(3): B = B * 0.5 + (np.roll(B, 1, 0) + np.roll(B, -1, 0)) * 0.25
        nrm = np.roll(B, -1, 0) - np.roll(B, 1, 0); nrm = np.stack([-nrm[:, 1], nrm[:, 0]], 1); nrm /= np.maximum(np.linalg.norm(nrm, axis=1)[:, None], 1e-6); nrm *= np.sign(((c - B) * nrm).sum(1))[:, None]; B = B + nrm * gap
        dep = rng.uniform(0.035, 0.080); V = []; F = []; col = rng.random(3); tl = rng.normal(0, 0.10, 2); s0 = Vector(rng.uniform(0, 50, 3)); R = [(0, 1.0), (0.35, 0.985), (0.75, 0.95), (0.95, 0.90), (1.0, 0.82), (1, 0.66), (1, 0.48), (1, 0.30), (1, 0.13)]
        for e, sc in R:
            for bx, by in B:
                px, py = c[0] + (bx - c[0]) * sc, c[1] + (by - c[1]) * sc; q = Vector((px * 8, py * 8, 0)) + s0; V.append((px, py, dep * e + (0.013 * mn.noise(q) + 0.006 * mn.noise(q * 3.3) + 0.020 * mn.noise(q * 0.55) + (tl[0] * px + tl[1] * py) * 0.5) * e))
        V.append((c[0], c[1], V[-1][2])); nr = len(R)
        for a_ in range(nr - 1):
            for b_ in range(n): i0 = a_ * n + b_; i1 = a_ * n + (b_ + 1) % n; F.append((i0, i1, i1 + n, i0 + n))
        F += [((nr - 1) * n + b_, (nr - 1) * n + (b_ + 1) % n, len(V) - 1) for b_ in range(n)]
        o = mesh(f't{k}', V, F, m, {'renk': np.tile([*col, 1], (len(V), 1))}, True); o.location = (x - S / 2, y - S / 2, 0); tiled(o, S, 0.8)
    m2, nt2, b2 = nodes('harc'); n = noise(nt2, 24, 10, 0.7); nt2.links.new(ramp(nt2, n.outputs[0], [(0.3, (0.40, 0.37, 0.32)), (0.65, (0.60, 0.565, 0.50))]).outputs[0], b2.inputs['Base Color']); bp = nt2.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.8; bp.inputs['Distance'].default_value = 0.012; nt2.links.new(n.outputs[0], bp.inputs['Height']); nt2.links.new(bp.outputs[0], b2.inputs['Normal'])
    mesh('harc', [(-S, -S, 0.024), (S, -S, 0.024), (S, S, 0.024), (-S, S, 0.024)], [(0, 1, 2, 3)], m2); return S

# ---------- kayalık zemin ----------
def boulder(seed, cuts=16, sub=4):
    """düzlemlerle kesilmiş köşeli kaya (birim boy)"""
    from mathutils import noise as mn, Vector
    rng = np.random.default_rng(seed); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1); o = bpy.context.object; me = o.data; B = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', B); B = B.reshape(-1, 3).astype(np.float64); Fi = [tuple(p.vertices) for p in me.polygons]; bpy.data.objects.remove(o)
    for _ in range(cuts):
        n = rng.normal(0, 1, 3) * [1, 1, 1.4]; n /= np.linalg.norm(n); d = rng.uniform(0.52, 0.86); e = B @ n - d; B -= np.maximum(e, 0)[:, None] * n * 0.97
    s0 = rng.uniform(0, 50, 3)
    for i in range(len(B)): q = Vector(B[i] * 1.7 + s0); r = np.linalg.norm(B[i]); B[i] *= 1 + (0.09 * mn.noise(q) + 0.045 * mn.noise(q * 2.7) + 0.022 * mn.noise(q * 6.5)) / max(r, 0.3)
    return B, Fi
def kayazemin(S=11.0, seed=17):
    """Saronik adalarının yamacı: toprağa gömülü kireçtaşı kayalar, araları kuru toprak, taş kırığı ve kuru ot öbekleri"""
    rng = np.random.default_rng(seed); m = rockmat('kaya', 0.26, 0.55, 1.75, 0.22); meshes = []
    for k in range(9):
        B, Fi = boulder(100 + k, sub=4 if k < 5 else 3); me = mesh(f'b{k}', B, Fi, m, {'renk': np.tile([*rng.random(3), 1], (len(B), 1))}, False); meshes.append(me.data); bpy.data.objects.remove(me)
    Pq = []
    for n, s0, s1, bury in [(95, 0.40, 1.25, (0.30, 0.66)), (330, 0.16, 0.45, (0.2, 0.6)), (1500, 0.05, 0.16, (0.0, 0.5)), (4200, 0.014, 0.05, (0.0, 0.4))]:
        for _ in range(n):
            s = rng.uniform(s0, s1); x, y = rng.uniform(-S / 2, S / 2, 2)
            if n < 400:
                if any((abs((x - q[0] + S / 2) % S - S / 2)) ** 2 + (abs((y - q[1] + S / 2) % S - S / 2)) ** 2 < (0.62 * (s + q[2])) ** 2 for q in Pq): continue
                Pq.append((x, y, s))
            me = meshes[rng.integers(0, 5) if s > 0.18 else rng.integers(5, 9)]; sc = (s, s * rng.uniform(0.6, 1), s * rng.uniform(0.4, 0.8)); rot = (rng.normal(0, 0.25), rng.normal(0, 0.25), rng.uniform(0, 6.28)); z = -sc[2] * rng.uniform(*bury)
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    X = x + i * S; Y = y + j * S
                    if abs(X) < S / 2 + s and abs(Y) < S / 2 + s: o = bpy.data.objects.new('k', me); o.location = (X, Y, z); o.scale = sc; o.rotation_euler = rot; bpy.context.collection.objects.link(o)
    # toprak: hafif engebeli, fotoğraf dokulu; tekrar eden gürültü için S'e göre dolanan sinüsler
    N = 200; g = np.linspace(-S / 2 - 0.2, S / 2 + 0.2, N); gx, gy = np.meshgrid(g, g); z = np.zeros_like(gx)
    for q in range(1, 7): 
        for _ in range(3): a, b = rng.integers(-q, q + 1, 2); z += 0.05 / q * np.sin(2 * np.pi * (a * gx + b * gy) / S + rng.uniform(0, 6.28))
    V = np.stack([gx, gy, z * 0.6], -1).reshape(-1, 3); F = [(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(N - 1) for i in range(N - 1)]
    m2, nt, bs = nodes('toprak'); im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(KAYNAK + '/forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg'); gm = nt.nodes.new('ShaderNodeNewGeometry'); sc = nt.nodes.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = 4 / S; nt.links.new(gm.outputs['Position'], sc.inputs[0]); nt.links.new(sc.outputs[0], im.inputs[0])
    hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 0.85; hs.inputs['Value'].default_value = 0.95; nt.links.new(im.outputs[0], hs.inputs['Color']); nt.links.new(hs.outputs[0], bs.inputs['Base Color']); mesh('toprak', V, F, m2, None, True)
    # kuru ot öbekleri
    mo, no, bo = nodes('ot'); at = attr(no, 'renk'); no.links.new(at.outputs['Color'], bo.inputs['Base Color']); V = []; F = []; C = []
    for _ in range(1100):
        x, y = rng.uniform(-S / 2, S / 2, 2); nb = rng.integers(7, 18); hh = rng.uniform(0.05, 0.17); base = np.array([[0.46, 0.38, 0.20], [0.40, 0.36, 0.17], [0.28, 0.30, 0.13], [0.52, 0.44, 0.26]][rng.integers(0, 4)]) * rng.uniform(0.7, 1.15)
        T_ = []
        for _ in range(nb): a = rng.uniform(0, 6.28); r = hh * rng.uniform(0.3, 1.1); d = np.array([math.cos(a), math.sin(a)]); s = np.array([-d[1], d[0]]) * rng.uniform(0.007, 0.013); p0 = rng.normal(0, hh * 0.22, 2); T_.append(((p0[0] - s[0], p0[1] - s[1], 0), (p0[0] + s[0], p0[1] + s[1], 0), (p0[0] + d[0] * r * 0.55, p0[1] + d[1] * r * 0.55, hh * 0.85), (p0[0] + d[0] * r, p0[1] + d[1] * r, hh * 0.75)))
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                X = x + i * S; Y = y + j * S
                if abs(X) < S / 2 + 0.2 and abs(Y) < S / 2 + 0.2:
                    for t in T_: o = len(V); V += [(X + q[0], Y + q[1], q[2]) for q in t]; F += [(o, o + 1, o + 2), (o + 1, o + 3, o + 2)]; C += [(*base, 1)] * 4
    mesh('ot', V, F, mo, {'renk': C}); return S

# ---------- çakıl ----------
def cakil(S=2.4, seed=3):
    """kıyı çakılı: yuvarlanmış kireçtaşı ve koyu taşlar, her boyda"""
    rng = np.random.default_rng(seed); m, nt, bs = nodes('cakil', 0.8); a = attr(nt, 'renk'); n1 = noise(nt, 40, 8, 0.65); nt.links.new(mixc(nt, a.outputs['Color'], ramp(nt, n1.outputs[0], [(0.3, (0.75, 0.75, 0.75)), (0.65, (1.12, 1.12, 1.12))]).outputs[0], 0.8), bs.inputs['Base Color'])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1); ico = bpy.context.object; B = np.empty(len(ico.data.vertices) * 3, np.float32); ico.data.vertices.foreach_get('co', B); B = B.reshape(-1, 3); Fi = [tuple(p.vertices) for p in ico.data.polygons]; bpy.data.objects.remove(ico)
    pal = np.array([[0.60, 0.58, 0.53], [0.52, 0.49, 0.44], [0.70, 0.68, 0.63], [0.36, 0.34, 0.31], [0.47, 0.41, 0.34], [0.58, 0.50, 0.42], [0.30, 0.30, 0.30], [0.55, 0.42, 0.35]]); V = []; F = []; C = []; P = []
    for lay, (n, s0, s1) in enumerate([(700, 0.035, 0.085), (2400, 0.018, 0.040), (5200, 0.009, 0.020)]):
        for _ in range(n):
            s = rng.uniform(s0, s1); x, y = rng.uniform(-S / 2, S / 2, 2)
            if lay == 0 and any((abs((x - q[0] + S / 2) % S - S / 2)) ** 2 + (abs((y - q[1] + S / 2) % S - S / 2)) ** 2 < (0.80 * (s + q[2])) ** 2 for q in P): continue
            if lay == 0: P.append((x, y, s))
            ax = np.array([1, rng.uniform(0.65, 1.0), rng.uniform(0.42, 0.72)]) * s; w = B * ax * (1 + 0.10 * np.sin(B[:, 0:1] * 2.3 + rng.uniform(0, 6)) + 0.07 * np.sin(B[:, 1:2] * 3.7 + rng.uniform(0, 6))); th = rng.uniform(0, 2 * np.pi); c_, s_ = math.cos(th), math.sin(th); w = w @ np.array([[c_, s_, 0], [-s_, c_, 0], [0, 0, 1]]); tl = rng.normal(0, 0.25); w = w @ np.array([[1, 0, 0], [0, math.cos(tl), math.sin(tl)], [0, -math.sin(tl), math.cos(tl)]]); col = pal[rng.choice(len(pal), p=[0.24, 0.18, 0.14, 0.12, 0.10, 0.10, 0.06, 0.06])] * rng.uniform(0.8, 1.2)
            z = s * 0.25 + (0.012 if lay == 0 else 0.004 if lay == 1 else 0)
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    X = x + i * S; Y = y + j * S
                    if abs(X) < S / 2 + s and abs(Y) < S / 2 + s: o = len(V) and sum(len(q) for q in V); V.append(w + np.array([X, Y, z])); F += [tuple(q + (o or 0) for q in f) for f in Fi]; C.append(np.tile([*col, 1], (len(B), 1)))
    mesh('cakil', np.concatenate(V), F, m, {'renk': np.concatenate(C)}, True); m2, nt2, b2 = nodes('kum'); nt2.links.new(ramp(nt2, noise(nt2, 60, 6).outputs[0], [(0.3, (0.30, 0.27, 0.22)), (0.7, (0.46, 0.42, 0.35))]).outputs[0], b2.inputs['Base Color']); mesh('kum', [(-S, -S, 0.006), (S, -S, 0.006), (S, S, 0.006), (-S, S, 0.006)], [(0, 1, 2, 3)], m2); return S

# ---------- tepeden bitki örtüsü ----------
def bake_parts(fn, seed):
    before = set(bpy.data.objects); fn(seed); new = [o for o in bpy.data.objects if o not in before]; col = bpy.data.collections.new(f'k{seed}')
    for o in new: bpy.context.scene.collection.objects.unlink(o) if o.name in bpy.context.scene.collection.objects else None; [c.objects.unlink(o) for c in list(o.users_collection)]; col.objects.link(o)
    return col
def inst(col, x, y, rot, s, S, reach):
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            X = x + i * S; Y = y + j * S
            if abs(X) < S / 2 + reach and abs(Y) < S / 2 + reach: e = bpy.data.objects.new('i', None); e.instance_type = 'COLLECTION'; e.instance_collection = col; e.location = (X, Y, 0); e.rotation_euler = (0, 0, rot); e.scale = (s, s, s); bpy.context.scene.collection.objects.link(e)
def scatter_top(S, items, n, rmin, seed, reach):
    """Poisson benzeri dağılım: items [(koleksiyon, yarıçap, ağırlık)]"""
    rng = np.random.default_rng(seed); P = []; w = np.array([i[2] for i in items], float); w /= w.sum()
    for _ in range(n * 30):
        if len(P) >= n: break
        k = rng.choice(len(items), p=w); s = rng.uniform(0.65, 1.3); r = items[k][1] * s; x, y = rng.uniform(-S / 2, S / 2, 2)
        if any((abs((x - q[0] + S / 2) % S - S / 2)) ** 2 + (abs((y - q[1] + S / 2) % S - S / 2)) ** 2 < (rmin * (r + q[2])) ** 2 for q in P): continue
        P.append((x, y, r)); inst(items[k][0], x, y, rng.uniform(0, 6.28), s, S, reach)
    return len(P)
def maki_ust(S=40, seed=21):
    cs = [(bake_parts(T.make_maquis, 2), 1.45, 3), (bake_parts(T.make_maquis, 9), 1.6, 3), (bake_parts(T.make_maquis, 14), 1.5, 2), (bake_parts(T.make_broom, 4), 0.9, 2.2), (bake_parts(T.make_broom, 8), 0.8, 2.2)]; print('öbek', scatter_top(S, cs, 330, 0.62, seed, 3)); return S
def cam_ust(S=72, seed=5):
    cs = [(bake_parts(lambda s: T.make_pine(s, 0), 11), 4.4, 2), (bake_parts(lambda s: T.make_pine(s, 1), 23), 4.6, 2), (bake_parts(lambda s: T.make_pine(s, 2), 37), 2.6, 1.4)]; print('ağaç', scatter_top(S, cs, 170, 0.50, seed, 8)); return S

ADLAR = {'kiremit': kiremit, 'tasduvar': tasduvar, 'cakil': cakil, 'kayazemin': kayazemin, 'maki_ust': maki_ust, 'cam_ust': cam_ust}
def run(name, out, spp, px):
    t0 = time.time(); sc = T.reset(); S = ADLAR[name](); veg = name.endswith('_ust'); sc.render.film_transparent = veg; cam = bpy.data.cameras.new('k'); cam.type = 'ORTHO'; cam.ortho_scale = S; cam.clip_end = 200; co = bpy.data.objects.new('k', cam); co.location = (0, 0, 60); sc.collection.objects.link(co); sc.camera = co
    sc.render.resolution_x = sc.render.resolution_y = px; sc.cycles.samples = spp; vl = sc.view_layers[0]; vl.use_pass_diffuse_color = True; vl.use_pass_normal = True; vl.use_pass_ambient_occlusion = True; vl.use_pass_z = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0; w.light_settings.distance = {'kiremit': 0.25, 'tasduvar': 0.25, 'cakil': 0.12, 'kayazemin': 0.7}.get(name, 4.0)
    s = sc.render.image_settings; s.media_type = 'MULTI_LAYER_IMAGE'; s.file_format = 'OPEN_EXR_MULTILAYER'; s.color_depth = '16'; sc.render.filepath = os.path.join(out, name); bpy.ops.render.render(write_still=True)
    if veg:
        m = bpy.data.materials.new('sira'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); oi = nt.nodes.new('ShaderNodeObjectInfo'); em = nt.nodes.new('ShaderNodeEmission'); ou = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(oi.outputs['Random'], em.inputs['Color']); nt.links.new(em.outputs[0], ou.inputs[0]); vl.material_override = m; sc.cycles.samples = 8; sc.cycles.use_denoising = False; sc.render.filepath = os.path.join(out, name + '_sira'); bpy.ops.render.render(write_still=True)
    print('TAMAM', name, 'S', S, '%.0f s' % (time.time() - t0), flush=True)
if __name__ == '__main__':
    out = sys.argv[2]; os.makedirs(out, exist_ok=True)
    for n in sys.argv[1].split(','): run(n, out, int(sys.argv[3]) if len(sys.argv) > 3 else 64, int(sys.argv[4]) if len(sys.argv) > 4 else 1024)
