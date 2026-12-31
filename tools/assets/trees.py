# Bitki örtüsü: Blender (bpy) ile modellenen ağaç ve çalılar, altı yönden ışıklandırılmış görüntüler hâlinde basılır.
# Her tür: dal iskeleti (uzay kolonileştirme), boru biçimli dallar, binlerce iğne/yaprak. Her bakış açısı için Cycles ile
# (yol izleme) altı ayrı ışıkla (sağ, sol, üst, alt, arka, ön) ve saydam zeminle çizilir. Oyun, güneşin o anki yönüne göre
# bu altı görüntüyü karıştırır: taç içindeki gölge, arkadan vuran ışığın yapraktan süzülmesi gerçek hesaptır.
# Kullanım: python trees.py <tür> <çıktı klasörü> [örnek sayısı] [bakış sayısı] [piksel yüksekliği]
import bpy, sys, os, math, json, time
import numpy as np
from scipy.spatial import cKDTree

def rng_of(seed): return np.random.default_rng(seed)
def unit(v): v = np.asarray(v, float); n = np.linalg.norm(v, axis=-1, keepdims=True); return v / np.maximum(n, 1e-9)

# ---------- iskelet ----------
def colonize(trunk, att, step, infl, kill, tropism=(0, 0, 0), wander=0.25, rng=None, maxit=400):
    """trunk: (n,3) gövde noktaları; att: çekim noktaları. Döner: düğümler, ebeveyn dizini."""
    P = [np.array(p, float) for p in trunk]; par = [-1] + list(range(len(trunk) - 1)); alive = np.ones(len(att), bool); trop = np.array(tropism, float)
    last = {}
    for it in range(maxit):
        if not alive.any(): break
        A = att[alive]; T = cKDTree(np.array(P)); d, i = T.query(A, distance_upper_bound=infl)
        ok = np.isfinite(d)
        if not ok.any(): break
        dirs = {}
        for a, k in zip(A[ok], i[ok]): dirs.setdefault(int(k), []).append(a - P[k])
        new = 0
        for k, vs in dirs.items():
            v = unit(np.sum(unit(np.array(vs)), axis=0) + trop * len(vs) * 0.5 + rng.normal(0, wander, 3) * len(vs) ** 0.5)
            q = P[k] + v * step
            if last.get(k) is not None and np.linalg.norm(q - last[k]) < step * 0.25: continue          # aynı yere iki kez dal çıkmasın
            last[k] = q; P.append(q); par.append(k); new += 1
        if not new: break
        T = cKDTree(np.array(P)); d, _ = T.query(A); idx = np.nonzero(alive)[0]; alive[idx[d < kill]] = False
    return np.array(P), np.array(par)

def radii(P, par, tip, e=2.4, trunk_min=None):
    n = len(P); ch = [[] for _ in range(n)]
    for i in range(1, n): ch[par[i]].append(i)
    r = np.zeros(n)
    for i in range(n - 1, -1, -1): r[i] = tip if not ch[i] else sum(r[c] ** e for c in ch[i]) ** (1 / e)
    return r, ch

def tubes(P, par, r, ch, name, mat, sides=6, rmin=0.0, flare=0.0):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = max(0, sides // 2 - 2); cu.use_fill_caps = True; cu.resolution_u = 2
    stack = [0]; done = set()
    while stack:
        s = stack.pop(); path = [par[s]] if par[s] >= 0 else []; k = s
        while True:
            path.append(k)
            if not ch[k]: break
            c = sorted(ch[k], key=lambda q: -r[q]); stack += c[1:]; k = c[0]
        path = [p for p in path if r[p] >= rmin] if rmin else path
        if len(path) < 2: continue
        sp = cu.splines.new('POLY'); sp.points.add(len(path) - 1)
        rr = r[path].copy()
        if par[s] >= 0: rr[0] = min(rr[0], rr[1] * 1.25)
        co = np.ones((len(path), 4)); co[:, :3] = P[path]
        sp.points.foreach_set('co', co.ravel()); sp.points.foreach_set('radius', rr)
    ob = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(ob); ob.data.materials.append(mat); return ob

# ---------- yaprak kümeleri ----------
def frames(d, rng):
    """d: (n,3) birim yönler -> (n,3,3) dönüş: yerel z ekseni d olur, çevresinde rastgele döner"""
    d = unit(d); a = np.where(np.abs(d[:, 2:3]) < 0.9, np.array([[0, 0, 1.0]]), np.array([[1.0, 0, 0]])); x = unit(np.cross(a, d)); y = np.cross(d, x)
    t = rng.uniform(0, 2 * np.pi, len(d))[:, None]; X = x * np.cos(t) + y * np.sin(t); Y = np.cross(d, X)
    return np.stack([X, Y, d], axis=2)

def scatter(tmpl, pos, dirs, scale, tone, rng, name, mat):
    """tmpl: (V verts (v,3), F quads (f,4), ton (v,)); pos (n,3). Tek ağ hâlinde birleştirir."""
    V, F, vt = tmpl; n = len(pos); R = frames(dirs, rng); nv = len(V)
    W = np.einsum('nij,vj->nvi', R, V) * scale[:, None, None] + pos[:, None, :]
    faces = (F[None] + (np.arange(n) * nv)[:, None, None]).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.vertices.add(n * nv); me.vertices.foreach_set('co', W.astype(np.float32).ravel())
    me.loops.add(len(faces) * 4); me.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
    me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, len(faces) * 4, 4, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(faces), 4, np.int32))
    at = me.attributes.new('ton', 'FLOAT', 'POINT'); at.data.foreach_set('value', (vt[None] * tone[:, None]).astype(np.float32).ravel())
    me.update(calc_edges=True)
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); me.materials.append(mat); return ob

def blade(p0, d, L, w, nrm, taper=0.35, bend=0.0):
    """tek yaprak/iğne: iki dörtgen (ortadan kıvrık)"""
    d = unit(d); s = unit(np.cross(d, nrm)); up = np.cross(s, d); m = p0 + d * L * 0.5 + up * bend * L * 0.25; e = p0 + d * L + up * bend * L
    return [p0 - s * w * taper / 2, p0 + s * w * taper / 2, m + s * w / 2, m - s * w / 2, e + s * w * taper / 2, e - s * w * taper / 2], [[0, 1, 2, 3], [3, 2, 4, 5]]

def pack(parts, tones):
    V = []; F = []; T = []
    for (v, f), t in zip(parts, tones): o = len(V); V += list(v); F += [[a + o for a in q] for q in f]; T += [t] * len(v)
    return np.array(V, float), np.array(F, int), np.array(T, float)

def tuft_pine(rng, n=54, L=0.30, needle=0.105, w=0.0042):
    """sürgün: eksen boyunca fırça gibi iğneler, uçta yoğun"""
    parts = []; tones = []
    for k in range(n):
        t = 0.15 + 0.85 * (k / n) ** 0.8; a = rng.uniform(0, 2 * np.pi); sp = np.radians(rng.uniform(28, 62) * (1.15 - 0.6 * t))
        d = np.array([math.sin(sp) * math.cos(a), math.sin(sp) * math.sin(a), math.cos(sp)]); p = np.array([0, 0, L * t * 0.8])
        parts.append(blade(p, d, needle * rng.uniform(0.75, 1.15), w, unit(rng.normal(size=3)), 0.5)); tones.append(0.72 + 0.55 * t + rng.normal(0, 0.06))
    parts.append(blade(np.zeros(3), [0, 0, 1], L * 0.8, 0.007, np.array([1.0, 0, 0]), 0.7)); tones.append(0.45)
    return pack(parts, tones)

def twig_opposite(rng, pairs=7, L=0.24, leaf=0.055, w=0.0125, droop=0.1, spread=52, tone=(0.75, 1.2)):
    """zeytin / sakız: karşılıklı yaprak çiftleri"""
    parts = []; tones = []
    for k in range(pairs):
        t = (k + 0.6) / pairs; a = rng.uniform(0, np.pi)
        for s in (0, np.pi):
            sp = np.radians(spread + rng.uniform(-14, 14)); d = np.array([math.sin(sp) * math.cos(a + s), math.sin(sp) * math.sin(a + s), math.cos(sp) - droop])
            parts.append(blade(np.array([0, 0, L * t]), d, leaf * rng.uniform(0.7, 1.15), w * rng.uniform(0.8, 1.2), unit(np.array([0, 0, 1.0]) + rng.normal(0, 0.5, 3)), 0.35, rng.uniform(-0.2, 0.15))); tones.append(rng.uniform(*tone))
    parts.append(blade(np.zeros(3), [0, 0, 1], L, 0.004, np.array([1.0, 0, 0]), 0.6)); tones.append(0.5)
    return pack(parts, tones)

def spray_cypress(rng, n=30, L=0.22):
    """selvi: ince pul yapraklı, dallanan yassı sürgün"""
    parts = []; tones = []
    for k in range(n):
        t = k / n; a = rng.choice([0, np.pi]) + rng.normal(0, 0.55); sp = np.radians(rng.uniform(16, 42))
        d = np.array([math.sin(sp) * math.cos(a), math.sin(sp) * math.sin(a), math.cos(sp)])
        parts.append(blade(np.array([0, 0, L * t * 0.75]), d, L * rng.uniform(0.22, 0.42) * (1.15 - 0.5 * t), 0.011, unit(rng.normal(size=3)), 0.6)); tones.append(0.65 + 0.6 * t + rng.normal(0, 0.05))
    return pack(parts, tones)

def tuft_broom(rng, n=26, L=0.42):
    parts = []; tones = []
    for k in range(n):
        a = rng.uniform(0, 2 * np.pi); sp = np.radians(abs(rng.normal(0, 17))); d = np.array([math.sin(sp) * math.cos(a), math.sin(sp) * math.sin(a), math.cos(sp)])
        parts.append(blade(np.array([rng.normal(0, 0.02), rng.normal(0, 0.02), 0]), d, L * rng.uniform(0.6, 1.1), 0.0065, unit(rng.normal(size=3)), 0.6, rng.uniform(-0.15, 0.15))); tones.append(rng.uniform(0.7, 1.25))
    return pack(parts, tones)

# ---------- malzeme ----------
def mat_leaf(name, refl=0.42, trans=0.26, rough=0.45, spec=0.35):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); add = nt.nodes.new('ShaderNodeAddShader'); df = nt.nodes.new('ShaderNodeBsdfPrincipled'); tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'ton'
    def scaled(k):
        n = nt.nodes.new('ShaderNodeMath'); n.operation = 'MULTIPLY'; n.inputs[1].default_value = k; nt.links.new(at.outputs['Fac'], n.inputs[0]); c = nt.nodes.new('ShaderNodeCombineColor'); [nt.links.new(n.outputs[0], c.inputs[i]) for i in range(3)]; return c.outputs[0]
    nt.links.new(scaled(refl), df.inputs['Base Color']); nt.links.new(scaled(trans), tr.inputs['Color']); df.inputs['Roughness'].default_value = rough; df.inputs['Specular IOR Level'].default_value = spec
    nt.links.new(df.outputs[0], add.inputs[0]); nt.links.new(tr.outputs[0], add.inputs[1]); nt.links.new(add.outputs[0], out.inputs['Surface']); m.pass_index = 0; return m

def mat_bark(name, refl=0.34, scale=9.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.9; b.inputs['Specular IOR Level'].default_value = 0.1
    co = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale * 0.22); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Detail'].default_value = 6
    rp = nt.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = 0.35; rp.color_ramp.elements[1].position = 0.68; rp.color_ramp.elements[0].color = (refl * 0.45,) * 3 + (1,); rp.color_ramp.elements[1].color = (refl * 1.3,) * 3 + (1,)
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.7; bp.inputs['Distance'].default_value = 0.03
    nt.links.new(co.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs['Vector']); nt.links.new(nz.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], b.inputs['Base Color']); nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    m.pass_index = 1; return m

def in_ellipsoids(E, n, rng, shell=0.45):
    """elipsoitlerin içinde, yüzeye doğru yoğun noktalar. E: [(merkez, yarıçaplar, ağırlık)]"""
    w = np.array([e[2] for e in E], float); w /= w.sum(); out = []
    for (c, r, _), k in zip(E, rng.multinomial(n, w)):
        d = unit(rng.normal(size=(k, 3))); q = rng.uniform(0, 1, k) ** (1 / 3); q = 1 - (1 - q) * (1 - shell); out.append(np.array(c) + d * np.array(r) * q[:, None])
    return np.concatenate(out)

def foliage_nodes(P, par, r, ch, rmax, rng, keep=1.0):
    n = len(P); i = np.array([k for k in range(1, n) if r[k] <= rmax and rng.random() < keep]); d = P[i] - P[par[i]]; return i, unit(d)

# ---------- türler ----------
def bent_trunk(h, lean, rng, n=12, wob=0.12):
    z = np.linspace(0, h, n); a = rng.uniform(0, 2 * np.pi); t = z / h; x = lean * (t ** 1.6) + np.cumsum(rng.normal(0, wob, n)) * h / n * 0.4; y = np.cumsum(rng.normal(0, wob, n)) * h / n * 0.4; x -= x[0]; y -= y[0]
    return np.stack([x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z], 1)

def make_pine(seed, kind=0):
    """Halep çamı. kind 0: yaşlı, şemsiyeye yakın; 1: geniş, alçak, eğri; 2: genç, konik ve sık"""
    rng = rng_of(seed); H = [rng.uniform(10.5, 12.0), rng.uniform(7.5, 9.0), rng.uniform(6.5, 8.0)][kind]; R = [4.3, 4.6, 2.5][kind] * rng.uniform(0.92, 1.08); lean = [1.2, 2.4, 0.3][kind] * rng.uniform(0.7, 1.3)
    tr = bent_trunk(H * [0.62, 0.52, 0.80][kind], lean, rng, 16, [0.16, 0.26, 0.07][kind]); top = tr[-1]; E = []; n = [18, 17, 20][kind]; lo = [0.42, 0.26, 0.14][kind]
    for k in range(n):                                          # düzensiz, yassı yaprak bulutları
        u = k / (n - 1); a = k * 2.399 + rng.normal(0, 0.4); prof = [1.0 - 0.60 * u ** 2.2, 1.0 - 0.62 * u ** 2, 1.05 - 0.92 * u][kind]; rad = R * prof * math.sqrt(rng.uniform(0.18, 1)); z = H * (lo + (0.93 - lo) * u + rng.normal(0, 0.025)); s = rng.uniform(0.80, 1.25) * [1.0, 1.0, 0.72][kind]
        ax = np.interp(z, tr[:, 2], tr[:, 0]); ay = np.interp(z, tr[:, 2], tr[:, 1]); E.append(((ax + rad * math.cos(a), ay + rad * math.sin(a), z), (1.30 * s, 1.30 * s, 0.68 * s), s ** 2))
    E.append(((top[0], top[1], H * 0.94), (1.25 if kind < 2 else 0.6, 1.25 if kind < 2 else 0.6, 0.65), 1.5))
    att = in_ellipsoids(E, [4600, 4400, 3600][kind], rng, 0.40); P, par = colonize(tr, att, 0.20, 2.6, 0.29, (0, 0, 0.14), 0.24, rng); r, ch = radii(P, par, 0.0062, 2.12); r[:5] *= np.linspace(1.35, 1.05, 5)
    tubes(P, par, r, ch, 'dal', mat_bark('kabuk', 0.36, 7)); leaf = mat_leaf('igne', 0.44, 0.20, 0.5, 0.3)
    i, d = foliage_nodes(P, par, r, ch, 0.0135, rng); k = 5; pos = np.repeat(P[i], k, 0) + rng.normal(0, 0.085, (len(i) * k, 3)); dr = unit(np.repeat(d, k, 0) + rng.normal(0, 0.50, (len(i) * k, 3)) + np.array([0, 0, 0.55]))
    which = rng.integers(0, 3, len(pos)); zmin, zmax = pos[:, 2].min(), pos[:, 2].max(); tone = (0.82 + 0.28 * (pos[:, 2] - zmin) / (zmax - zmin)) * rng.normal(1, 0.10, len(pos))
    for q in range(3): m = which == q; scatter(tuft_pine(rng), pos[m], dr[m], rng.uniform(0.80, 1.25, m.sum()), tone[m], rng, f'igne{q}', leaf)
    return dict(n=len(pos), dal=len(P))

def make_olive(seed):
    rng = rng_of(seed); H = rng.uniform(4.0, 4.9); R = rng.uniform(2.1, 2.7); tr = bent_trunk(0.85, 0.22, rng, 6, 0.5); E = []
    for k in range(13):
        a = k * 2.399 + rng.normal(0, 0.3); rad = R * math.sqrt(rng.uniform(0.02, 0.62)); z = H * rng.uniform(0.38, 0.84) * (1.06 - 0.22 * rad / R); s = rng.uniform(0.70, 1.15); E.append(((rad * math.cos(a), rad * math.sin(a), z), (0.92 * s, 0.92 * s, 0.70 * s), s ** 2))
    att = in_ellipsoids(E, 4200, rng, 0.35); P, par = colonize(tr, att, 0.135, 2.4, 0.19, (0, 0, 0.05), 0.28, rng); r, ch = radii(P, par, 0.0048, 2.05)
    r[:6] = np.maximum(r[:6], 0.17) * np.linspace(1.55, 1.05, 6)
    tubes(P, par, r, ch, 'dal', mat_bark('kabuk', 0.30, 12)); leaf = mat_leaf('yaprak', 0.46, 0.16, 0.38, 0.5)
    i, d = foliage_nodes(P, par, r, ch, 0.0115, rng); k = 6; pos = np.repeat(P[i], k, 0) + rng.normal(0, 0.080, (len(i) * k, 3)); dr = unit(np.repeat(d, k, 0) + rng.normal(0, 0.7, (len(i) * k, 3)) + np.array([0, 0, 0.12]))
    tone = rng.normal(1, 0.12, len(pos)); which = rng.integers(0, 3, len(pos))
    for q in range(3): m = which == q; scatter(twig_opposite(rng, 8, 0.26, 0.066, 0.0165), pos[m], dr[m], rng.uniform(0.8, 1.25, m.sum()), tone[m], rng, f'yaprak{q}', leaf)
    return dict(n=len(pos), dal=len(P))

def make_cypress(seed):
    rng = rng_of(seed); H = rng.uniform(10.5, 13.0); R = rng.uniform(0.95, 1.25); n = 9000
    z = H * (0.04 + 0.96 * rng.uniform(0, 1, n) ** 0.9); t = z / H; prof = R * np.minimum(1, (t / 0.13) ** 0.6) * np.clip(1 - t, 0, 1) ** 0.62 * 1.28
    a = rng.uniform(0, 2 * np.pi, n); lump = 1 + 0.16 * np.sin(a * 3 + z * 1.7) + 0.10 * np.sin(a * 5 - z * 3.1); q = np.sqrt(rng.uniform(0.35, 1, n)); rad = prof * lump * q
    pos = np.stack([rad * np.cos(a), rad * np.sin(a), z], 1); dr = unit(np.stack([np.cos(a) * 0.42, np.sin(a) * 0.42, np.ones(n)], 1) + rng.normal(0, 0.20, (n, 3)))
    cu = np.stack([np.zeros(20), np.zeros(20), np.linspace(0, H * 0.95, 20)], 1); par = np.arange(-1, 19); r = np.linspace(0.16, 0.02, 20); ch = [[i + 1] if i < 19 else [] for i in range(20)]
    tubes(cu, par, r, ch, 'govde', mat_bark('kabuk', 0.30, 10)); leaf = mat_leaf('pul', 0.40, 0.10, 0.6, 0.2); tone = rng.normal(1, 0.10, n); which = rng.integers(0, 3, n)
    for k in range(3): m = which == k; scatter(spray_cypress(rng), pos[m], dr[m], rng.uniform(1.1, 1.75, m.sum()), tone[m], rng, f'pul{k}', leaf)
    return dict(n=n)

def make_maquis(seed):
    """sakız, kermes meşesi: yere kadar inen sık kubbe"""
    rng = rng_of(seed); W = rng.uniform(1.15, 1.6); H = W * rng.uniform(0.95, 1.3); E = []; n = 11
    for k in range(n): a = k * 2.399 + rng.normal(0, 0.4); q = math.sqrt(rng.uniform(0, 1)); rad = W * 0.62 * q; s = rng.uniform(0.72, 1.12); E.append(((rad * math.cos(a), rad * math.sin(a), H * (0.62 - 0.36 * q) * rng.uniform(0.75, 1.1)), (0.52 * s * W, 0.52 * s * W, 0.36 * s * H), s ** 2))
    att = in_ellipsoids(E, 4200, rng, 0.45); att = att[att[:, 2] > 0.03]; a = rng.uniform(0, 2 * np.pi, 5); tr = np.array([[0, 0, -0.08], [0, 0, 0.0], [0.03, 0.02, 0.05]])
    P, par = colonize(tr, att, 0.062, 1.8, 0.088, (0, 0, 0.0), 0.35, rng); r, ch = radii(P, par, 0.0028, 2.3); tubes(P, par, r, ch, 'dal', mat_bark('kabuk', 0.26, 18)); leaf = mat_leaf('yaprak', 0.42, 0.14, 0.35, 0.5)
    i, d = foliage_nodes(P, par, r, ch, 0.0062, rng); k = 4; pos = np.repeat(P[i], k, 0) + rng.normal(0, 0.035, (len(i) * k, 3)); dr = unit(np.repeat(d, k, 0) + rng.normal(0, 0.6, (len(i) * k, 3)) + np.array([0, 0, 0.35]))
    ok = pos[:, 2] > 0.0; pos, dr = pos[ok], dr[ok]; tone = (0.78 + 0.36 * np.clip(pos[:, 2] / H, 0, 1)) * rng.normal(1, 0.13, len(pos)); which = rng.integers(0, 3, len(pos))
    for q in range(3): m = which == q; scatter(twig_opposite(rng, 6, 0.105, 0.026, 0.0115, 0.0, 58), pos[m], dr[m], rng.uniform(0.8, 1.3, m.sum()), tone[m], rng, f'yaprak{q}', leaf)
    return dict(n=len(pos), dal=len(P))

def make_broom(seed):
    """katırtırnağı, geven, kekik: alçak, seyrek, sarımsı yastıklar"""
    rng = rng_of(seed); n = 420; W = rng.uniform(0.6, 0.95); a = rng.uniform(0, 2 * np.pi, n); q = np.sqrt(rng.uniform(0, 1, n)); pos = np.stack([W * q * np.cos(a) * 0.75, W * q * np.sin(a) * 0.75, np.zeros(n)], 1)
    pos[:, 2] = 0.18 * (1 - q ** 2) * rng.uniform(0, 1, n); dr = unit(np.stack([np.cos(a) * q * 0.95, np.sin(a) * q * 0.95, np.full(n, 0.95)], 1) + rng.normal(0, 0.18, (n, 3))); leaf = mat_leaf('sap', 0.44, 0.14, 0.6, 0.2)
    scatter(tuft_broom(rng), pos, dr, rng.uniform(0.75, 1.25, n) * (1.1 - 0.35 * q), rng.normal(1, 0.14, n), rng, 'sap', leaf); return dict(n=n)

def make_plane(seed):
    """geniş yapraklı köy ağacı (çınar, dut): yuvarlak sık taç"""
    rng = rng_of(seed); H = rng.uniform(8.5, 10.5); R = rng.uniform(3.2, 4.0); tr = bent_trunk(2.6, 0.2, rng, 8, 0.12); E = []
    for k in range(12): a = k * 2.399; u = k / 11; rad = R * (0.72 - 0.45 * u) * rng.uniform(0.7, 1.05); s = rng.uniform(0.85, 1.2); E.append(((rad * math.cos(a), rad * math.sin(a), H * (0.42 + 0.44 * u)), (1.5 * s, 1.5 * s, 1.15 * s), s ** 2))
    att = in_ellipsoids(E, 2600, rng, 0.35); P, par = colonize(tr, att, 0.26, 3.2, 0.40, (0, 0, 0.08), 0.22, rng); r, ch = radii(P, par, 0.0065, 1.95); tubes(P, par, r, ch, 'dal', mat_bark('kabuk', 0.40, 6)); leaf = mat_leaf('yaprak', 0.42, 0.28, 0.5, 0.3)
    i, d = foliage_nodes(P, par, r, ch, 0.0165, rng); k = 4; pos = np.repeat(P[i], k, 0) + rng.normal(0, 0.12, (len(i) * k, 3)); dr = unit(np.repeat(d, k, 0) + rng.normal(0, 0.7, (len(i) * k, 3))); tone = rng.normal(1, 0.12, len(pos)); which = rng.integers(0, 3, len(pos))
    for q in range(3): m = which == q; scatter(twig_opposite(rng, 4, 0.30, 0.13, 0.10, 0.25, 60), pos[m], dr[m], rng.uniform(0.8, 1.25, m.sum()), tone[m], rng, f'yaprak{q}', leaf)
    return dict(n=len(pos), dal=len(P))

def make_palm(seed):
    rng = rng_of(seed); H = rng.uniform(5.5, 7.5); n = 16; z = np.linspace(0, H, n); tr = np.stack([0.15 * np.sin(z * 0.6), 0.1 * np.cos(z * 0.5) - 0.1, z], 1); par = np.arange(-1, n - 1); r = np.interp(z, [0, 0.6, H * 0.8, H * 0.95, H], [0.42, 0.28, 0.27, 0.33, 0.12]); ch = [[i + 1] if i < n - 1 else [] for i in range(n)]
    tubes(tr, par, r, ch, 'govde', mat_bark('kabuk', 0.32, 14), 10); leaf = mat_leaf('palmiye', 0.40, 0.18, 0.4, 0.45); parts = []; tones = []; top = tr[-1]
    for k in range(118):
        a = k * 2.399; el = np.radians(np.interp((k / 117) ** 0.8, [0, 1], [84, -46])) + rng.normal(0, 0.06); L = rng.uniform(2.5, 3.1); s0 = np.array([math.cos(a), math.sin(a), 0]); p = top + s0 * 0.15; d = s0 * math.cos(el) + np.array([0, 0, math.sin(el)]); m = 26; ln = L / m
        for j in range(m):
            q = p + d * ln; sd = unit(np.cross(d, [0, 0, 1.0]) if abs(d[2]) < 0.98 else np.cross(d, s0)); up = np.cross(sd, d); t = j / m; lw = 0.42 * math.sin(math.pi * (0.10 + 0.86 * t)) ** 0.7
            parts.append(blade(p, d, ln * 1.15, 0.03 * (1 - 0.7 * t), up, 0.9)); tones.append(0.7)
            if j > 2:
                for sg in (-1, 1):
                    for _ in range(2): parts.append(blade(p + d * ln * rng.random(), unit(sd * sg + d * 0.75 + up * rng.uniform(-0.05, 0.4)), lw * rng.uniform(0.85, 1.1), 0.026, up, 0.4, -0.18)); tones.append(rng.uniform(0.75, 1.2) * (1.05 if el > 0 else 0.8))
            p = q; d = unit(d + np.array([0, 0, -0.045 - 0.02 * t]))
    scatter(pack(parts, tones), np.zeros((1, 3)), np.array([[0, 0, 1.0]]), np.ones(1), np.ones(1), rng, 'palmiye', leaf); return dict(n=len(parts))

def make_pistachio(seed):
    """Antep fıstığı bahçesi ağacı (Egina): kısa gövde, geniş basık taç, iri yapraklar"""
    rng = rng_of(seed); H = rng.uniform(3.7, 4.4); R = rng.uniform(2.2, 2.6); tr = bent_trunk(0.75, 0.10, rng, 6, 0.25); E = []
    for k in range(22): a = k * 2.399 + rng.normal(0, 0.3); q = math.sqrt(rng.uniform(0.02, 0.72)); s = rng.uniform(0.70, 1.1); E.append(((R * q * math.cos(a), R * q * math.sin(a), H * (0.34 + (0.50 - 0.22 * q) * rng.uniform(0.05, 1.0))), (0.80 * s, 0.80 * s, 0.66 * s), s ** 2))
    att = in_ellipsoids(E, 3000, rng, 0.35); P, par = colonize(tr, att, 0.15, 2.4, 0.22, (0, 0, 0.06), 0.26, rng); r, ch = radii(P, par, 0.0052, 2.05); r[:6] = np.maximum(r[:6], 0.11) * np.linspace(1.3, 1.0, 6)
    tubes(P, par, r, ch, 'dal', mat_bark('kabuk', 0.34, 11)); leaf = mat_leaf('yaprak', 0.42, 0.24, 0.42, 0.45); i, d = foliage_nodes(P, par, r, ch, 0.0125, rng); k = 5; pos = np.repeat(P[i], k, 0) + rng.normal(0, 0.09, (len(i) * k, 3)); dr = unit(np.repeat(d, k, 0) + rng.normal(0, 0.75, (len(i) * k, 3)))
    tone = rng.normal(1, 0.11, len(pos)); which = rng.integers(0, 3, len(pos))
    for q in range(3): m = which == q; scatter(twig_opposite(rng, 3, 0.20, 0.088, 0.052, 0.18, 62), pos[m], dr[m], rng.uniform(0.8, 1.25, m.sum()), tone[m], rng, f'yaprak{q}', leaf)
    return dict(n=len(pos), dal=len(P))

def make_citrus(seed):
    """limon ve portakal (Galatas limonluğu): yere yakın inen sık, yuvarlak, koyu taç"""
    rng = rng_of(seed); H = rng.uniform(3.2, 3.7); R = rng.uniform(1.55, 1.8); tr = bent_trunk(0.7, 0.06, rng, 5, 0.2); E = []
    for k in range(16): a = k * 2.399; u = k / 15; z = H * (0.24 + 0.60 * u); q = R * 0.62 * math.sqrt(max(0.05, 1 - ((z / H - 0.54) / 0.52) ** 2)) * rng.uniform(0.7, 1.05); s = rng.uniform(0.85, 1.1); E.append(((q * math.cos(a), q * math.sin(a), z), (0.72 * s, 0.72 * s, 0.60 * s), s ** 2))
    att = in_ellipsoids(E, 3600, rng, 0.42); P, par = colonize(tr, att, 0.115, 2.2, 0.165, (0, 0, 0.06), 0.28, rng); r, ch = radii(P, par, 0.0045, 2.1); tubes(P, par, r, ch, 'dal', mat_bark('kabuk', 0.32, 14)); leaf = mat_leaf('yaprak', 0.40, 0.14, 0.26, 0.6)
    i, d = foliage_nodes(P, par, r, ch, 0.0105, rng); k = 5; pos = np.repeat(P[i], k, 0) + rng.normal(0, 0.065, (len(i) * k, 3)); dr = unit(np.repeat(d, k, 0) + rng.normal(0, 0.7, (len(i) * k, 3)) + np.array([0, 0, 0.15])); tone = rng.normal(1, 0.12, len(pos)); which = rng.integers(0, 3, len(pos))
    for q in range(3): m = which == q; scatter(twig_opposite(rng, 4, 0.20, 0.080, 0.036, 0.10, 56), pos[m], dr[m], rng.uniform(0.8, 1.2, m.sum()), tone[m], rng, f'yaprak{q}', leaf)
    return dict(n=len(pos), dal=len(P))

def make_juniper(seed):
    """Fenike ardıcı (Hydra, Dokos, Methana yamaçları): yerden dallanan, sık, düzensiz koni"""
    rng = rng_of(seed); H = rng.uniform(2.5, 3.2); R = rng.uniform(0.95, 1.2); n = 5200; z = H * rng.uniform(0.02, 1, n) ** 0.95; t = z / H; prof = R * np.minimum(1, (t / 0.30) ** 0.5 + 0.35) * np.clip(1 - t ** 1.6, 0, 1) ** 0.62
    a = rng.uniform(0, 2 * np.pi, n); f1, f2 = rng.uniform(0, 6.28, 2); lump = 1 + 0.30 * np.sin(a * 2 + z * 2.6 + f1) + 0.22 * np.sin(a * 3 - z * 4.6 + f2); q = np.sqrt(rng.uniform(0.25, 1, n)); rad = prof * lump * q
    pos = np.stack([rad * np.cos(a), rad * np.sin(a), z], 1); dr = unit(np.stack([np.cos(a) * 0.85, np.sin(a) * 0.85, np.ones(n)], 1) + rng.normal(0, 0.28, (n, 3)))
    cu = np.stack([np.zeros(14), np.zeros(14), np.linspace(-0.05, H * 0.7, 14)], 1); par = np.arange(-1, 13); r = np.linspace(0.05, 0.010, 14); ch = [[i + 1] if i < 13 else [] for i in range(14)]; tubes(cu, par, r, ch, 'govde', mat_bark('kabuk', 0.30, 16)); leaf = mat_leaf('pul', 0.40, 0.10, 0.6, 0.2)
    tone = (0.86 + 0.24 * t) * rng.normal(1, 0.11, n); which = rng.integers(0, 3, n)
    for k in range(3): m = which == k; scatter(spray_cypress(rng), pos[m], dr[m], rng.uniform(0.75, 1.25, m.sum()), tone[m], rng, f'pul{k}', leaf)
    return dict(n=n)

def make_cushion(seed):
    """garig: abdestbozan, kekik, geven yastıkları; diz boyu, sık, dikenli kubbe"""
    rng = rng_of(seed); W = rng.uniform(0.42, 0.55); H = rng.uniform(0.34, 0.46); n = 2600; d = unit(rng.normal(size=(n, 3)) * [1, 1, 0.9]); d[:, 2] = np.abs(d[:, 2]); q = 1 - 0.38 * rng.uniform(0, 1, n) ** 1.6; lump = 1 + 0.14 * np.sin(d[:, 0] * 6 + 1) * np.sin(d[:, 1] * 7 + 2)
    pos = d * np.array([W, W, H]) * (q * lump)[:, None]; leaf = mat_leaf('sap', 0.42, 0.10, 0.7, 0.15); bark = mat_bark('kuru', 0.36, 20); tone = (0.72 + 0.42 * d[:, 2]) * rng.normal(1, 0.15, n); which = rng.integers(0, 4, n); dr = unit(d + rng.normal(0, 0.35, (n, 3)))
    for k in range(4): m = which == k; scatter(twig_opposite(rng, 5, 0.060, 0.016, 0.006, 0.0, 62), pos[m], dr[m], rng.uniform(0.8, 1.4, m.sum()), tone[m], rng, f'sap{k}', leaf if k < 3 else bark)
    return dict(n=n)

SPECIES = {'cam1': (lambda s: make_pine(s, 0), 11), 'cam2': (lambda s: make_pine(s, 1), 23), 'cam3': (lambda s: make_pine(s, 2), 37), 'zeytin1': (make_olive, 5), 'zeytin2': (make_olive, 17), 'selvi': (make_cypress, 3), 'maki1': (make_maquis, 2), 'maki2': (make_maquis, 9), 'maki3': (make_maquis, 14),
           'calili1': (make_broom, 4), 'calili2': (make_broom, 8), 'cinar': (make_plane, 6), 'palmiye': (make_palm, 1), 'fistik': (make_pistachio, 7), 'limon': (make_citrus, 12), 'ardic': (make_juniper, 21), 'garig1': (make_cushion, 3), 'garig2': (make_cushion, 8)}

# ---------- çizim ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; sc.render.film_transparent = True; c.max_bounces = 8; c.diffuse_bounces = 6; c.transmission_bounces = 6; c.glossy_bounces = 1
    c.use_adaptive_sampling = False; c.filter_width = 1.2; c.caustics_reflective = c.caustics_refractive = False; sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.name for v in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'; return sc

AXES = {'R': (1, 0, 0), 'L': (-1, 0, 0), 'T': (0, 1, 0), 'D': (0, -1, 0), 'B': (0, 0, -1), 'F': (0, 0, 1)}          # ışığın geldiği yön, kamera eksenlerinde

def bounds():
    dg = bpy.context.evaluated_depsgraph_get(); lo = np.full(3, 1e9); hi = -lo; rr = 0.0
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVE'):
            e = o.evaluated_get(dg); me = e.to_mesh(); co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); lo = np.minimum(lo, co.min(0)); hi = np.maximum(hi, co.max(0)); rr = max(rr, float(np.hypot(co[:, 0], co[:, 1]).max())); e.to_mesh_clear()
    return lo, hi, rr

def render_species(name, out, spp=96, views=8, px=256, elev=4.0):
    fn, seed = SPECIES[name]; sc = reset(); t0 = time.time(); info = fn(seed); lo, hi, rad = bounds()
    # çerçeve: gövde ekseni ortada, bütün bakışlarda aynı ölçek
    W = 2 * rad * 1.02; Hh = hi[2] * 1.02; pxw = int(math.ceil(px * W / Hh / 8) * 8); W = Hh * pxw / px
    cam = bpy.data.cameras.new('k'); cam.type = 'ORTHO'; cam.ortho_scale = max(W, Hh); co = bpy.data.objects.new('k', cam); bpy.context.collection.objects.link(co); sc.camera = co
    sc.render.resolution_x = pxw; sc.render.resolution_y = px; sc.cycles.samples = spp; vl = sc.view_layers[0]
    vl.use_pass_material_index = True; vl.use_pass_combined = True
    lights = {}
    for k in AXES:
        vl.lightgroups.add().name = k
        L = bpy.data.lights.new(k, 'SUN'); L.energy = 1.0; L.angle = math.radians(4); o = bpy.data.objects.new(k, L); bpy.context.collection.objects.link(o); o.lightgroup = k; lights[k] = o
    sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE' if hasattr(sc.render.image_settings, 'media_type') else None
    sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; sc.render.image_settings.color_depth = '16'
    from mathutils import Matrix, Vector
    for v in range(views):
        a = v / views * 2 * math.pi; el = math.radians(elev); fwd = Vector((-math.cos(a) * math.cos(el), -math.sin(a) * math.cos(el), -math.sin(el)))          # kamera -> ağaç
        z = -fwd; x = Vector((0, 0, 1)).cross(z).normalized(); y = z.cross(x); M = Matrix((x, y, z)).transposed()
        co.matrix_world = Matrix.Translation(Vector((0, 0, Hh / 2)) + z * 60) @ M.to_4x4()
        for k, ax in AXES.items():
            d = M @ Vector(ax); lights[k].matrix_world = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()                                                                 # güneş -Z yönünde ışır
        sc.render.filepath = os.path.join(out, f'{name}_{v}'); bpy.ops.render.render(write_still=True)
    json.dump(dict(ad=name, w=W, h=Hh, pw=pxw, ph=px, bakis=views, **{k: int(q) for k, q in info.items()}), open(os.path.join(out, name + '.json'), 'w'))
    print('TAMAM', name, info, 'W %.2f H %.2f' % (W, Hh), pxw, px, '%.0f s' % (time.time() - t0), flush=True)

# oyunda kullanılan takım: bakış sayısı ve piksel yüksekliği
TAKIM = {'cam1': (8, 256), 'cam2': (8, 256), 'cam3': (8, 256), 'zeytin1': (6, 192), 'zeytin2': (6, 192), 'selvi': (4, 256), 'maki1': (4, 112), 'maki2': (4, 112), 'maki3': (4, 112), 'calili1': (3, 80), 'calili2': (3, 80), 'cinar': (6, 256), 'palmiye': (4, 256), 'fistik': (5, 176), 'limon': (4, 176), 'ardic': (4, 160), 'garig1': (3, 64), 'garig2': (3, 64)}
if __name__ == '__main__':
    out = sys.argv[2]; os.makedirs(out, exist_ok=True); spp = int(sys.argv[3]) if len(sys.argv) > 3 else 96
    if sys.argv[1] == 'takim':
        for n, (v, px) in TAKIM.items():
            if not os.path.exists(os.path.join(out, n + '.json')): render_species(n, out, spp, v, px, 0.0)
    else:
        views = int(sys.argv[4]) if len(sys.argv) > 4 else 8; px = int(sys.argv[5]) if len(sys.argv) > 5 else 256
        for n in sys.argv[1].split(','): render_species(n, out, spp, views, px, 0.0)
