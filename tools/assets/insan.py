#!/usr/bin/env python3
"""Mürettebat modeli: MakeHuman temel gövdesinden (CC0) giyimli, 21 kemikli, telefon için hafif insan ağı üretir.

  python3 tools/assets/insan.py <makehuman/makehuman/data> [çıktı.json]

Girdi: github.com/makehumancommunity/makehuman deposunun data klasörü (3dobjs/base.obj, targets/, rigs/). Bu varlıklar CC0'dır.
Giysi temel gövdenin 'helper-tights' yüzeyinden yapılır: şişirilir, kırıştırılır; can yeleği aynı yüzeyde kabartıdır. Baş ve eller gövdeden kesilir, seyreltilir.
Çıktı: JSON; 'veri' alanı base64 (küçük uçlu): her gövde için konum (uint16), dik (int8) ve yüzey türü, kemik numaraları ve ağırlıkları, üçgenler.
"""
import sys, os, json, base64
import numpy as np
from collections import OrderedDict

D = sys.argv[1]; CIKTI = sys.argv[2] if len(sys.argv) > 2 else 'assets/insan.json'
KEMIK = ['kok', 'bel', 'sirt', 'gogus', 'boyun', 'bas', 'omuzL', 'kolL', 'onkolL', 'elL', 'omuzR', 'kolR', 'onkolR', 'elR', 'uylukL', 'baldirL', 'ayakL', 'uylukR', 'baldirR', 'ayakR']


def obj_oku(p):
    V, UV, F, g = [], [], OrderedDict(), None
    for l in open(p):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g = l.split()[1]; F.setdefault(g, [])
        elif l.startswith('f '): F[g].append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
    return np.array(V), F


def hedef(p, V, k=1.0):
    for l in open(os.path.join(D, 'targets', p)):
        if l[0] == '#' or not l.strip(): continue
        a = l.split(); V[int(a[0])] += k * np.array([float(a[1]), float(a[2]), float(a[3])])


# MakeHuman'ın 139 kemiği bu 20 kemiğe toplanır
def esle(ad):
    s = ad[-1] if ad.endswith(('.L', '.R')) else ''; a = ad.split('.')[0]
    if a.startswith(('finger', 'metacarpal', 'wrist')): return 'el' + s
    if a.startswith('lowerarm'): return 'onkol' + s
    if a.startswith('upperarm'): return 'kol' + s
    if a.startswith(('clavicle', 'shoulder')): return 'omuz' + s
    if a.startswith('upperleg'): return 'uyluk' + s
    if a.startswith('lowerleg'): return 'baldir' + s
    if a.startswith(('foot', 'toe')): return 'ayak' + s
    if a.startswith(('root', 'pelvis', 'spine05')): return 'kok'
    if a.startswith('spine04') or a.startswith('spine03'): return 'bel'
    if a.startswith('spine02') or a.startswith('breast'): return 'sirt'
    if a.startswith('spine01'): return 'gogus'
    if a.startswith('neck'): return 'boyun'
    return 'bas'


def iskelet(V):
    S = json.load(open(os.path.join(D, 'rigs/default.mhskel'))); J = {k: V[v].mean(0) for k, v in S['joints'].items()}
    B = S['bones']; h = lambda b: J[B[b]['head']]; t = lambda b: J[B[b]['tail']]
    E = {'kok': (h('spine05'), h('spine04')), 'bel': (h('spine04'), h('spine02')), 'sirt': (h('spine02'), h('spine01')), 'gogus': (h('spine01'), h('neck01')), 'boyun': (h('neck01'), h('head')), 'bas': (h('head'), t('head'))}
    for s in 'LR':
        E['omuz' + s] = (h('clavicle.' + s), h('upperarm01.' + s)); E['kol' + s] = (h('upperarm01.' + s), h('lowerarm01.' + s)); E['onkol' + s] = (h('lowerarm01.' + s), h('wrist.' + s)); E['el' + s] = (h('wrist.' + s), J[B['metacarpal2.' + s]['tail']] * 0.5 + J[B['metacarpal3.' + s]['tail']] * 0.5)
        E['uyluk' + s] = (h('upperleg01.' + s), h('lowerleg01.' + s)); E['baldir' + s] = (h('lowerleg01.' + s), h('foot.' + s)); E['ayak' + s] = (h('foot.' + s), t('foot.' + s))
    return S, J, E



# ---- parmak kıvırma: el, simit ya da halat tutar gibi yarı kapalı basılır ----
EL = {}
def yumruk(V, J, S, W, aci):
    out = V.copy(); B = S['bones']
    for s in 'LR':
        wr = J[B['wrist.' + s]['head']]; m2, m5 = J[B['metacarpal1.' + s]['tail']], J[B['metacarpal4.' + s]['tail']]; ileri = (m2 + m5) / 2 - wr; yan = m2 - m5
        avuc = np.cross(ileri, yan); avuc /= np.linalg.norm(avuc)
        if s == 'R': avuc = -avuc
        i2 = ileri / np.linalg.norm(ileri); y2 = yan - i2 * (yan @ i2); EL[s] = {'yan': (y2 / np.linalg.norm(y2)).round(4).tolist(), 'avuc': avuc.round(4).tolist()}      # serçeden işaret parmağına doğru; avuç içinin baktığı yön
        for n in range(1, 6):
            M = np.eye(4); ad = ['finger%d-%d.%s' % (n, k, s) for k in (1, 2, 3)]
            for q, a in enumerate(ad):
                h, t = J[B[a]['head']], J[B[a]['tail']]; d = t - h; d /= np.linalg.norm(d); eks = np.cross(d, avuc if n > 1 else (avuc * 0.35 + yan / np.linalg.norm(yan) * -0.9)); eks /= np.linalg.norm(eks); th = aci * (1.0 if n > 1 else 0.55) * (1.1 if q == 1 else 0.85)
                R = np.eye(4); K = np.array([[0, -eks[2], eks[1]], [eks[2], 0, -eks[0]], [-eks[1], eks[0], 0]]); R[:3, :3] = np.eye(3) + np.sin(th) * K + (1 - np.cos(th)) * K @ K; T = np.eye(4); T[:3, 3] = h; Ti = np.eye(4); Ti[:3, 3] = -h; M = M @ T @ R @ Ti
                idx = np.array([int(i) for i, _ in W[a]]); w = np.array([x for _, x in W[a]])[:, None]; P = np.c_[V[idx], np.ones(len(idx))] @ M.T; out[idx] += w * (P[:, :3] - V[idx])
    return out


# ---- Blender: alt bölme ve seyreltme (köşe ağırlıkları ve yüz parçaları korunur) ----
def bpy_isle(v, f, g, p, bol=0, oran=1.0, once=None):
    import bpy
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(x) for x in v], [], [tuple(x) for x in f]); me.update(); ob = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(ob)
    for k in range(g.shape[1]):
        vg = ob.vertex_groups.new(name=str(k)); nz = np.nonzero(g[:, k] > 1e-4)[0]
        for i in nz: vg.add([int(i)], float(g[i, k]), 'REPLACE')
    for _ in range(12): me.materials.append(bpy.data.materials.new('p'))
    me.polygons.foreach_set('material_index', np.asarray(p, dtype=np.int32))
    if bol: m = ob.modifiers.new('s', 'SUBSURF'); m.levels = bol; m.subdivision_type = 'CATMULL_CLARK'
    if once or oran < 1:
        ob2 = al(ob, bpy); bpy.data.objects.remove(ob); ob = ob2; me = ob.data
        if once: once(ob, me)
        me.update(); n0 = len(me.vertices); P0 = np.zeros(n0 * 3); me.vertices.foreach_get('co', P0); N0 = np.zeros(n0 * 3); me.vertices.foreach_get('normal', N0); global SIK; SIK = (P0.reshape(-1, 3), N0.reshape(-1, 3))      # sık ağın dikleri: seyreltilmiş köşeye aktarılır, gölgeleme yumuşak kalır
        if oran < 1: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = oran; m.use_collapse_triangulate = True
    ob2 = al(ob, bpy); me = ob2.data; me.calc_loop_triangles(); n = len(me.vertices); V = np.zeros(n * 3); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3)
    T = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3); P = np.zeros(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('material_index', P)
    Gm = np.zeros((n, g.shape[1]))
    for vt in me.vertices:
        for e in vt.groups: Gm[vt.index, e.group] = e.weight
    bpy.data.objects.remove(ob2); return V, T, Gm / np.maximum(Gm.sum(1, keepdims=True), 1e-6), P


def al(ob, bpy):
    dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o2 = bpy.data.objects.new('o2', m2); bpy.context.scene.collection.objects.link(o2)
    for k in ob.vertex_groups: 
        if k.name not in o2.vertex_groups: o2.vertex_groups.new(name=k.name)
    return o2


SIK = None
def sik_dik(V, T):
    from mathutils.kdtree import KDTree
    P, N = SIK; k = KDTree(len(P)); [k.insert(q, i) for i, q in enumerate(P)]; k.balance(); a = dikler(V, T); o = np.zeros_like(V)
    for i, q in enumerate(V):
        for c, j, d in k.find_n(q, 5):
            if N[j] @ a[i] > 0.2: o[i] += N[j] / (d + 0.02)
    l = np.linalg.norm(o, axis=1, keepdims=True); return np.where(l > 1e-6, o / np.maximum(l, 1e-6), a)


def dikler(V, T):
    n = np.zeros_like(V); a = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3): np.add.at(n, T[:, k], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


# ---- kumaş: giysi vücudun çukurlarına girmez. Gövdede her kesitin dışbükey örtüsüne gerilir, kol ve bacakta boruya döner ----
def disbukey(P):
    P = P[np.lexsort((P[:, 1], P[:, 0]))]; H = []
    for L in (P, P[::-1]):
        h = []
        for q in L:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (q[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (q[0] - h[-2][0]) <= 0: h.pop()
            h.append(q)
        H += h[:-1]
    return np.array(H)


def yumusat(A, n, dolan=False):      # satırlar boyunca (ve dolanan açıda) yumuşatma
    for _ in range(n):
        B = np.pad(A, ((1, 1), (0, 0)), 'edge') if A.ndim == 2 else np.pad(A, 1, 'edge'); A = 0.25 * B[:-2] + 0.5 * B[1:-1] + 0.25 * B[2:]
        if dolan: A = 0.25 * np.roll(A, 1, 1) + 0.5 * A + 0.25 * np.roll(A, -1, 1)
    return A


def kumas(C, N, kol, bacak, tu, dom, E, mont):
    C = C.copy(); x, y, z = C.T; gv = (~kol) & (y > -1.4); ys = np.arange(-1.2, 6.01, 0.2); nA = 72; R = np.zeros((len(ys), nA)); th = np.arange(nA) / nA * 2 * np.pi; cz = np.zeros(len(ys)); d = np.c_[np.cos(th), np.sin(th)]
    for i, yi in enumerate(ys):
        Q = C[gv & (np.abs(y - yi) < 0.24)][:, [0, 2]]; Q = np.r_[Q, Q * [-1, 1]]; cz[i] = (Q[:, 1].min() + Q[:, 1].max()) / 2
    cz = yumusat(cz, 6)
    for i, yi in enumerate(ys):
        Q = C[gv & (np.abs(y - yi) < 0.24)][:, [0, 2]] - [0, cz[i]]; H = disbukey(np.r_[Q, Q * [-1, 1]]); a, b = H, np.roll(H, -1, 0); n = np.c_[b[:, 1] - a[:, 1], a[:, 0] - b[:, 0]]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); h = (n * a).sum(1); nd = n @ d.T; R[i] = np.where(nd > 1e-3, h[:, None] / np.maximum(nd, 1e-3), 1e9).min(0)
    # ceket belden aşağı düz iner: bel oyuğu göğüsle kalça arasında gerilir
    if mont:
        i0, i1 = np.argmin(abs(ys - 0.2)), np.argmin(abs(ys - 4.4)); u = np.linspace(0, 1, i1 - i0 + 1)[:, None]; dz = R[i0] * (1 - u) + R[i1] * u; R[i0:i1 + 1] = np.maximum(R[i0:i1 + 1], R[i0:i1 + 1] * 0.45 + dz * 0.55)
    R = yumusat(R, 3, True); fy = np.clip((y - ys[0]) / 0.2, 0, len(ys) - 1.001); i0 = fy.astype(int); wy = fy - i0; zc = cz[i0] * (1 - wy) + cz[i0 + 1] * wy; r = np.hypot(x, z - zc); fa = (np.arctan2(z - zc, x) / (2 * np.pi) % 1) * nA; a0 = fa.astype(int) % nA; a1 = (a0 + 1) % nA; wa = fa - np.floor(fa)
    Rh = (R[i0, a0] * (1 - wa) + R[i0, a1] * wa) * (1 - wy) + (R[i0 + 1, a0] * (1 - wa) + R[i0 + 1, a1] * wa) * wy; ro = np.c_[x, z - zc] / np.maximum(r, 1e-6)[:, None]; yon = ss(0.05, 0.55, N[:, 0] * ro[:, 0] + N[:, 2] * ro[:, 1])
    k = gv * ss(-0.9, -0.2, y) * (1 - ss(4.6, 5.7, y)) * yon * 0.94; dr = np.clip(Rh - r, 0, 1.2) * k; C[:, 0] += ro[:, 0] * dr; C[:, 2] += ro[:, 1] * dr
    # kol ve bacak: eksen çevresinde boru
    for s in 'LR':
        for u, l, kuvvet in ((('kol' + s), ('onkol' + s), 0.72 if mont else 0.0), (('uyluk' + s), ('baldir' + s), 0.80 if mont else 0.55)):
            m0 = np.isin(dom, [KEMIK.index(u), KEMIK.index(l)]) & (kol if u[0] == 'k' else bacak)
            if not kuvvet or not m0.any(): continue
            P = C[m0]; a, b, c = E[u][0], E[u][1], E[l][1]; t1 = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), -0.1, 1); t2 = np.clip(((P - b) @ (c - b)) / ((c - b) @ (c - b)), 0, 1.1); alt = dom[m0] == KEMIK.index(l); T = np.where(alt, 1 + t2, t1); O = np.where(alt[:, None], b + (c - b) * t2[:, None], a + (b - a) * t1[:, None]); q = P - O; rr = np.linalg.norm(q, axis=1)
            bn = np.arange(-0.1, 2.11, 0.1); Rt = np.array([np.percentile(rr[abs(T - bi) < 0.11], 82) if (abs(T - bi) < 0.11).sum() > 4 else np.nan for bi in bn]); ok = ~np.isnan(Rt); Rt = yumusat(np.interp(bn, bn[ok], Rt[ok]), 3); w = kuvvet * ss(0.12, 0.42, T); hedef_ = np.interp(T, bn, Rt); yeni = rr + (hedef_ - rr) * w; C[m0] = O + q * (yeni / np.maximum(rr, 1e-6))[:, None]
    return C

# parça numaraları: 0 ten, 1 üst giysi, 2 üst giysi ikinci renk, 3 pantolon, 4 ayakkabı, 5 taban, 6 can yeleği, 7 siyah (kemer, bilek, gözlük), 8 saç, 9 şapka, 10 yansıtıcı şerit, 11 dudak
def giysi(V, F, G, E, kilik, kadin):
    """helper-tights yüzeyi: alt bölünür, kalınlaştırılır, kırıştırılır, can yeleği kabartılır"""
    ids = np.arange(15328, 18002); f = [[i - 15328 for i in q] for q in F['helper-tights']]; v, g = V[ids], G[ids]
    omuzy = E['kolL'][0][1]; bely = E['bel'][0][1]
    def boyunca(P, a, b): d = b - a; return ((P - a) @ d) / (d @ d)
    hem = -0.05 if kilik == 'mont' else 0.10
    def olc(P, g):      # her köşe için kalınlık ve parça
        dom = g.argmax(1); kol = np.isin(dom, [7, 8, 9, 11, 12, 13]); th = np.zeros(len(P)); p = np.zeros(len(P), int); y, x, z = P[:, 1], P[:, 0], P[:, 2]; ts = np.zeros(len(P)); tu = np.zeros(len(P))
        for s, (k1, k2, el) in {'L': (7, 8, 9), 'R': (11, 12, 13)}.items():
            m = np.isin(dom, [k1, k2, el]); a, b = E['kol' + s]; c = E['onkol' + s][1]; t1 = boyunca(P, a, b); t2 = boyunca(P, b, c); q = np.where(dom == k1, np.clip(t1, 0, 1), 1 + np.clip(t2, 0, 1.2)); tu[m] = q[m]
        bacak = (~kol) & (y <= hem)
        if kilik == 'mont':
            th[:] = 0.20; p[:] = 1; govde = (~kol) & (y > hem); th[govde] = 0.24 + 0.16 * ss(1.6, -0.05, y[govde]); p[govde & (y > omuzy - 0.75)] = 2; p[kol & (tu < 0.62)] = 2
            p[kol & (tu > 1.80)] = 7; th[kol] = 0.22 - 0.09 * ss(1.6, 1.95, tu[kol]); s1 = kol & (tu > 1.28) & (tu < 1.42); p[s1] = 10
            p[bacak] = 3; th[bacak] = 0.19 + 0.10 * ss(-3.6, -6.9, y[bacak]); c = bacak & (y < -7.05); p[c] = 4; th[c] = 0.13
        else:
            p[:] = 0; th[:] = -0.02; govde = (~kol) & (y > hem); p[govde] = 1; th[govde] = 0.09 + 0.15 * ss(3.0, 0.1, y[govde]); k = kol & (tu < 0.60); p[k] = 1; th[k] = 0.10 + 0.10 * ss(0.2, 0.6, tu[k])
            c = bacak & (y > -2.75); p[c] = 3; th[c] = 0.14 + 0.24 * ss(-0.6, -2.7, y[c]); c = bacak & (y < -7.30); p[c] = 4; th[c] = 0.09
        c = (~kol) & (y < -7.98); p[c] = 5
        return th, p, kol, tu, bacak
    _, p0, *_ = olc(np.array([v[q].mean(0) for q in f]), np.array([g[q].mean(0) for q in f]))
    def once(ob, me):
        n = len(me.vertices); C = np.zeros(n * 3); me.vertices.foreach_get('co', C); C = C.reshape(-1, 3); N = np.zeros(n * 3); me.vertices.foreach_get('normal', N); N = N.reshape(-1, 3); gm = np.zeros((n, g.shape[1]))
        for vt in me.vertices:
            for e in vt.groups: gm[vt.index, e.group] = e.weight
        # ağırlıklar: omuz ekleminin iç yanı kolla dönmez (kol inince omuzda diken çıkmasın); sonra ağ üzerinde yumuşatılır
        ke = np.zeros(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', ke); ke = ke.reshape(-1, 2); der = np.zeros(n); np.add.at(der, ke[:, 0], 1); np.add.at(der, ke[:, 1], 1)
        def orta(A): B = np.zeros_like(A); np.add.at(B, ke[:, 0], A[ke[:, 1]]); np.add.at(B, ke[:, 1], A[ke[:, 0]]); return B / (der[:, None] if A.ndim == 2 else der)
        for s in 'LR':
            i1, i0 = KEMIK.index('kol' + s), KEMIK.index('gogus'); a, b = E['kol' + s]; u = (b - a) / np.linalg.norm(b - a); q = (C - a) @ u; w = gm[:, i1].copy(); y2 = w * ss(-0.55, 0.45, q); gm[:, i0] += w - y2; gm[:, i1] = y2
        for _ in range(4): gm = 0.5 * gm + 0.5 * orta(gm)
        gm /= gm.sum(1, keepdims=True); gs = [ob.vertex_groups[str(k)] for k in range(g.shape[1])]
        for i in range(n):
            for k in range(g.shape[1]):
                if gm[i, k] > 0.004: gs[k].add([i], float(gm[i, k]), 'REPLACE')
                else: gs[k].remove([i])
        _, _, kol, tu, bacak = olc(C, gm); C = kumas(C, N, kol, bacak, tu, gm.argmax(1), E, kilik == 'mont'); kum0 = (kol | (C[:, 1] > (-7.0 if kilik == 'mont' else -2.7))) if kilik == 'mont' else (~kol) & (C[:, 1] > -2.7)
        for _ in range(5): C = np.where(kum0[:, None], 0.45 * C + 0.55 * orta(C), C)
        me.vertices.foreach_set('co', C.ravel()); me.update(); me.vertices.foreach_get('normal', Nv := np.zeros(n * 3)); N = Nv.reshape(-1, 3)
        th, p, kol, tu, bacak = olc(C, gm); x, y, z = C.T; aci = np.arctan2(z - 0.1, x)
        # kırışıklar: dirsek, diz, kasık ve bel çevresinde; kumaş bol yerde derin
        kr = np.zeros(n); r = np.random.default_rng(7)
        dal = lambda a, b: np.sin(a * 13.7 + 2.1 * np.sin(b * 3.1)) * 0.6 + np.sin(a * 23.1 + b * 5.3 + 1.3) * 0.4
        kr += kol * (np.exp(-((tu - 1.0) / 0.26) ** 2) * dal(tu * 2.6, aci) + 0.45 * dal(tu * 1.7 + 0.4, aci * 1.3))
        dz = np.exp(-((y + 3.1) / 0.9) ** 2); kr += bacak * (0.9 * dz * dal(y * 0.85, aci) + 0.8 * np.exp(-((y + 0.5) / 0.9) ** 2) * dal(y * 0.7 + x * 0.6, aci) + 0.6 * np.exp(-((y + 5.0) / 0.8) ** 2) * dal(y * 1.0, aci))
        gv = (~kol) & (~bacak); kr += gv * (0.9 * np.exp(-((y - 0.9) / 1.2) ** 2) * dal(y * 0.75 + 0.5 * np.abs(x), aci) + 0.35 * np.sin(aci * 9 + y * 1.2))
        k0 = 0.075 if kilik == 'mont' else 0.045; kum = np.isin(p, [1, 2, 3]); th = th + kum * k0 * kr
        # can yeleği: enseden dönüp göğüsten bele inen at nalı, ortası ayrık; altında kemer
        if kilik == 'mont' or kilik == 'polo+':
            ax = np.abs(x); on = z > 0.35; ust = omuzy + 0.55; yel = np.zeros(n)
            yel = np.maximum(yel, on * ss(0.10, 0.24, ax) * ss(1.12, 0.96, ax - 0.10 * ss(4, 6, y)) * ss(2.35, 2.55, y) * ss(ust + 1.4, ust + 1.0, y)); yel = np.maximum(yel, (~on) * ss(4.75, 5.05, y) * ss(1.45, 1.25, ax) * ss(ust + 1.5, ust + 1.1, y)); yel *= ~kol
            for _ in range(2): yel = 0.4 * yel + 0.6 * orta(yel)
            yel *= ss(6.55, 6.15, y); th = np.where(~kol, 0.08 + (th - 0.08) * ss(6.75, 6.15, y), th); th = th + 0.44 * yel * (0.88 + 0.12 * np.cos(np.clip((ax - 0.62) / 0.5, -1, 1) * 1.4)); kem = (~kol) & (y > 2.02) & (y < 2.42) & (yel < 0.3); th = th + 0.10 * kem
            ob['yel'] = 1; Y = yel
        else: Y = np.zeros(n); kem = np.zeros(n, bool)
        C2 = C + N * th[:, None]; tab = (~kol) & (C2[:, 1] < -7.95); C2[tab, 1] = np.where(C2[tab, 1] < -8.12, -8.46, C2[tab, 1]); ayk = (~kol) & (y < -7.6); C2[ayk & (z > 1.6), 1] = np.minimum(C2[ayk & (z > 1.6), 1], -7.55)
        me.vertices.foreach_set('co', C2.ravel()); mi = np.zeros(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi)
        for q in me.polygons:
            vi = list(q.vertices); c = C[vi].mean(0)[None]; gg = gm[vi].mean(0)[None]; _, pp, *_ = olc(c, gg); a = pp[0]
            if Y[vi].mean() > 0.5: a = 6
            elif kem[vi].mean() > 0.6: a = 7
            mi[q.index] = a
        me.polygons.foreach_set('material_index', mi); me.update()
    return bpy_isle(v, f, g, p0, bol=1, oran=0.32, once=once)


def kesit(V, F, G, sec, p, oran):
    f = [q for q in F['body'] if all(sec[i] for i in q)]; ids = sorted(set(i for q in f for i in q)); m = {i: k for k, i in enumerate(ids)}; f = [[m[i] for i in q] for q in f]; return bpy_isle(V[ids], f, G[ids], [p(V[[ids[i] for i in q]].mean(0)) for q in f], 0, oran)


def tek(v, f, kemik, p): g = np.zeros((len(v), len(KEMIK))); g[:, KEMIK.index(kemik)] = 1; return np.array(v, float), np.array(f, int), g, np.full(len(f), p) if np.isscalar(p) else np.array(p)


def sapka(V, bas):
    """beyzbol şapkası: başa oturan kubbe ve öne uzanan siperlik"""
    P = V[bas]; u = P[P[:, 1] > 8.45]; cz = (u[:, 2].min() + u[:, 2].max()) / 2; rx, rz = np.abs(u[:, 0]).max() + 0.09, (u[:, 2].max() - u[:, 2].min()) / 2 + 0.08; ty = P[:, 1].max() + 0.10; y0 = 8.52; v, f, p = [], [], []; nU, nV = 22, 7
    for j in range(nV + 1):
        t = j / nV; a = t * np.pi / 2; r = np.cos(a) ** 0.62
        for i in range(nU): b = i / nU * 2 * np.pi; yk = y0 + 0.10 * np.sin(b) - 0.02; v.append([rx * r * np.cos(b), yk + (ty - yk) * np.sin(a) ** 0.9, cz + rz * r * np.sin(b)])
    for j in range(nV):
        for i in range(nU): a, b = j * nU + i, j * nU + (i + 1) % nU; f += [[a, a + nU, b], [b, a + nU, b + nU]]; p += [9, 9]
    k0 = len(v); m = 12
    for r in range(4):
        for i in range(m + 1): b = np.pi * (0.5 + (i / m - 0.5) * 0.66); e = r / 3; l = 0.78 * np.sin(np.pi * (0.10 + 0.80 * i / m)) ** 0.7; v.append([rx * np.cos(b) * (0.955 + 0.095 * e), y0 + 0.10 * np.sin(b) + (0.06 if r == 0 else -0.01) - 0.16 * e * e - 0.10 * (abs(i / m - 0.5) * 2) ** 2 * e, cz + rz * np.sin(b) * (0.955 if r == 0 else 1) + l * e])
    for s in (0, 1):
        for r in range(3):
            for i in range(m): a = k0 + r * (m + 1) + i; b = a + m + 1; f += [[a, b, a + 1], [a + 1, b, b + 1]] if s == 0 else [[a, a + 1, b], [a + 1, b + 1, b]]; p += [9, 9]
    n = len(v); v2 = v[:]; f2 = []      # siperliğin alt yüzü ayrı köşelerle
    for k, q in enumerate(f):
        if k >= 2 * nV * nU + 2 * 3 * m: q = [n + i - k0 for i in q]
        f2.append(q)
    v2 += [[a, b - 0.025, c] for a, b, c in v[k0:]]; return tek(v2, f2, 'bas', p)


def gozluk(V):
    """güneş gözlüğü: yüze göre kavisli iki cam, kalınlığı olan çerçeve, köprü, şakağa yaslanıp kulağın arkasına inen ince saplar"""
    e = [V[14598:14670].mean(0), V[14670:14742].mean(0)]; v, f = [], []; y0, z0 = e[0][1], e[0][2]; G = V[:13380]
    def sak(y, z):      # başın yan yüzü (kulak dışında)
        s = G[(abs(G[:, 1] - y) < 0.10) & (abs(G[:, 2] - z) < 0.10) & (G[:, 0] > 0.3) & (G[:, 0] < 0.79)]; return s[:, 0].max() if len(s) else 0.70
    on = lambda X, Y: z0 + 0.275 - 0.46 * max(0, abs(X) - 0.20) ** 1.45 - 0.16 * (Y - y0) ** 2      # camların oturduğu kavis
    se = lambda b, w, h: (w * np.sign(np.cos(b)) * abs(np.cos(b)) ** 0.72, h * np.sign(np.sin(b)) * abs(np.sin(b)) ** 0.80)
    for c in e:
        sg = np.sign(c[0]); m = 18; cx = c[0] + sg * 0.035; cy = y0 - 0.015; k = len(v); v.append([cx, cy, on(cx, cy) + 0.035]); R = []
        for w, h, dz in ((0.275, 0.175, 0.0), (0.300, 0.200, 0.016), (0.308, 0.208, -0.045)):      # cam kenarı, çerçevenin önü, arkası
            r = []
            for i in range(m):
                b_ = i / m * 2 * np.pi; dx, dy = se(b_, w, h); dy *= 1.0 - 0.10 * (sg * dx < 0) * (dy < 0); r.append(len(v)); X, Y = cx + dx, cy + dy; v.append([X, Y, on(X, Y) + dz])
            R.append(r)
        for i in range(m):
            j = (i + 1) % m; f.append([k, R[0][i], R[0][j]])
            for q in (0, 1): f += [[R[q][i], R[q + 1][i], R[q][j]], [R[q][j], R[q + 1][i], R[q + 1][j]]]
        # sap: menteşeden şakağa, kulağın üstünden arkasına
        xk = cx + sg * 0.30; Y = [(y0 + 0.060, on(xk, y0) - 0.02, abs(xk) + 0.004, 0.040), (y0 + 0.062, 1.12, None, 0.034), (y0 + 0.066, 0.80, None, 0.027), (y0 + 0.080, 0.50, None, 0.023), (y0 + 0.045, 0.30, None, 0.022), (y0 - 0.110, 0.17, None, 0.017)]; P = []
        for y, z, x, h in Y: P.append((np.array([sg * (x if x else max(sak(y, z) + 0.016, 0.66)), y, z]), h))
        B = []
        for q, h in P: B.append([len(v) + i for i in range(4)]); v += [[q[0] - sg * 0.013, q[1] + h, q[2]], [q[0] + sg * 0.013, q[1] + h * 0.8, q[2]], [q[0] + sg * 0.013, q[1] - h * 0.8, q[2]], [q[0] - sg * 0.013, q[1] - h, q[2]]]
        for s in range(len(B) - 1):
            for i in range(4): a0, a1, b0, b1 = B[s][i], B[s][(i + 1) % 4], B[s + 1][i], B[s + 1][(i + 1) % 4]; f += [[a0, a1, b0], [a1, b1, b0]] if sg > 0 else [[a0, b0, a1], [a1, b0, b1]]
        f += [[B[-1][0], B[-1][1], B[-1][2]], [B[-1][0], B[-1][2], B[-1][3]]] if sg > 0 else [[B[-1][0], B[-1][2], B[-1][1]], [B[-1][0], B[-1][3], B[-1][2]]]
    # köprü: burnun üstünde ince kemer
    K = [(-0.066, 0.030), (-0.03, 0.062), (0.03, 0.062), (0.066, 0.030)]; B = []
    for x, dy in K: B.append([len(v) + i for i in range(4)]); z = on(0, y0) + 0.012; v += [[x, y0 + dy + 0.022, z], [x, y0 + dy - 0.022, z], [x, y0 + dy - 0.022, z - 0.05], [x, y0 + dy + 0.022, z - 0.05]]
    for s in range(3):
        for i in range(4): a0, a1, b0, b1 = B[s][i], B[s][(i + 1) % 4], B[s + 1][i], B[s + 1][(i + 1) % 4]; f += [[a0, a1, b0], [a1, b1, b0]]
    return tek(v, f, 'bas', 7)


def yaka(V, F, G, E, yuk, dis, p):
    """boyun açıklığının kenarından yükselen yaka"""
    from collections import Counter, defaultdict
    e = Counter()
    for q in F['helper-tights']:
        for i in range(len(q)): a, b = q[i], q[(i + 1) % len(q)]; e[(min(a, b), max(a, b))] += 1
    adj = defaultdict(list)
    for (a, b), c in e.items():
        if c == 1 and V[a][1] > 6.5: adj[a].append(b); adj[b].append(a)
    st = min(adj); L = [st]; pr = None
    while True:
        n = [q for q in adj[L[-1]] if q != pr]; pr = L[-1]; n = n[0]
        if n == st: break
        L.append(n)
    P = V[L]; c = P.mean(0); m = len(L); v, f, g = [], [], []
    for r, (h, d) in enumerate([(-0.35, dis + 0.10), (0.1, dis), (yuk * 0.6, dis - 0.02), (yuk, dis + 0.02), (yuk, dis - 0.10), (yuk * 0.4, dis - 0.12)]):
        for q in range(m): o = P[q] - c; o[1] = 0; o /= np.linalg.norm(o); v.append(P[q] + o * d + np.array([0, h * (1 - 0.25 * (o[2] > 0.5)), -0.02 * h])); g.append(np.eye(len(KEMIK))[4] * 0.45 + np.eye(len(KEMIK))[3] * 0.55)
    for r in range(5):
        for q in range(m): a, b = r * m + q, r * m + (q + 1) % m; f += [[a, b, a + m], [b, b + m, a + m]]
    v, f, g = np.array(v), np.array(f), np.array(g); n = dikler(v, f); 
    if ((v - c)[: 2 * m] * n[: 2 * m])[:, [0, 2]].sum() < 0: f = f[:, ::-1]
    return v, f, g, np.full(len(f), p)


def kisi(kadin, kilik, sapkali=True):
    V, F = obj_oku(os.path.join(D, '3dobjs/base.obj')); c = 'female' if kadin else 'male'; hedef('macrodetails/caucasian-%s-young.target' % c, V); hedef('macrodetails/universal-%s-young-averagemuscle-averageweight.target' % c, V)
    # kurallar erkek ölçüsündedir: kısa gövde önce o boya getirilir, sonunda geri küçültülür
    y1, y2 = V[:13380, 1].min(), V[:13380, 1].max(); olcek = 17.4813 / (y2 - y1); V = (V - [0, y1, 0]) * olcek + [0, -8.181, 0]
    W = json.load(open(os.path.join(D, 'rigs/default_weights.mhw')))['weights']; G = np.zeros((len(V), len(KEMIK)))
    for ad, q in W.items():
        k = KEMIK.index(esle(ad))
        for i, w in q: G[int(i), k] += w
    G /= np.maximum(G.sum(1, keepdims=True), 1e-6); S, J, E = iskelet(V); V = yumruk(V, J, S, W, 0.72); dom = G.argmax(1); L = []; TUR = [0, 1, 2, 3, 4, 5, 6] if sapkali else [0, 1, 2, 3, 4, 6]
    ND = {}; L.append(giysi(V, F, G, E, kilik, kadin)); ND[0] = sik_dik(L[0][0], L[0][1])
    # baş: saç alnın üstünde ve ensede; ten yüzde
    gz = V[14598:14742].mean(0)
    def bp(c):
        if c[1] > gz[1] + 0.42 or (c[2] < 0.42 and c[1] > gz[1] - 0.62 and abs(c[0]) < 0.80 and c[2] < 0.30 - 0.0) : return 8
        if kadin and c[2] < 0.15 and c[1] > gz[1] - 1.0: return 8
        if abs(c[1] - (gz[1] - 0.735)) < 0.060 and abs(c[0]) < 0.24 and c[2] > 1.45: return 11
        return 0
    sec = np.zeros(len(V), bool); sec[:13380] = (G[:13380, 5] + G[:13380, 4] > 0.45) | ((V[:13380, 1] > 6.55) & (np.abs(V[:13380, 0]) < 0.75)); L.append(kesit(V, F, G, sec, bp, 0.24)); ND[1] = sik_dik(L[1][0], L[1][1])
    sec = np.zeros(len(V), bool); sec[:13380] = (G[:13380, 9] + G[:13380, 13] > 0.35); L.append(kesit(V, F, G, sec, lambda c: 0, 0.30)); ND[2] = sik_dik(L[2][0], L[2][1])
    L.append(gozluk(V)); L.append(yaka(V, F, G, E, 0.62 if kilik == 'mont' else 0.22, 0.16 if kilik == 'mont' else 0.07, 2 if kilik == 'mont' else 1))
    if sapkali: L.append(sapka(V, [i for i in range(13380) if dom[i] == 5]))
    if kadin:      # at kuyruğu
        v, f = [], []; ek = [(0, 8.75, -0.42, 0.10), (0, 8.72, -0.72, 0.17), (0, 8.35, -0.90, 0.20), (0, 7.75, -0.88, 0.17), (0, 7.2, -0.80, 0.10), (0, 6.95, -0.76, 0.02)]
        for a, b, c2, r in ek:
            for i in range(8): t = i / 8 * 2 * np.pi; v.append([a + r * 1.2 * np.cos(t), b + r * 0.4 * np.sin(t), c2 + r * np.sin(t)])
        for r in range(len(ek) - 1):
            for i in range(8): a, b = r * 8 + i, r * 8 + (i + 1) % 8; f += [[a, b, a + 8], [b, b + 8, a + 8]]
        L.append(tek(v, f, 'bas', 8))
    # birleştir. Köşede yalnız yüzeyin türü saklanır (0 giysi yüzeyi, 1 baş, 2 el, 3 gözlük, 4 yaka, 5 şapka, 6 at kuyruğu); parça renkleri (ceket, pantolon,
    # yelek, şerit) gölgelendiricide durgun duruştaki konumdan bulunur: sınır üçgenlere bağlı kalmaz, yakından da keskindir (js/murettebat.js)
    VV, NN, GG, PP, TT = [], [], [], [], []; o = 0
    for sira, (tur, (v, t, g, p)) in enumerate(zip(TUR, L)): VV.append(v); NN.append(ND[sira] if sira in ND else dikler(v, t)); GG.append(g); PP.append(np.full(len(v), tur)); TT.append(np.asarray(t) + o); o += len(v)
    return np.concatenate(VV), np.concatenate(NN), np.concatenate(GG), np.concatenate(PP), np.concatenate(TT), E, olcek


if __name__ == '__main__':
    import bpy
    KISI = [('erkek_mont', False, 'mont', True), ('erkek_polo', False, 'polo', True), ('kadin_mont', True, 'mont', True)]
    bas, govde = {'kemik': KEMIK, 'kisi': []}, b''
    for ad, kd, kl, sp in KISI:
        V, N, G, P, T, E, ol = kisi(kd, kl, sp); y0 = -8.46; V = (V - [0, y0, 0]) * 0.1 / ol; n = len(V); mn, mx = V.min(0), V.max(0); q = np.round((V - mn) / (mx - mn) * 65535).astype('<u2'); nn = np.round(np.clip(N, -1, 1) * 127).astype('i1')
        o = np.argsort(-G, 1)[:, :4]; w = np.take_along_axis(G, o, 1); w /= w.sum(1, keepdims=True); wi = np.round(w * 255).astype(int); wi[:, 0] += 255 - wi.sum(1); assert n < 65536
        parca = [q.tobytes(), np.c_[nn, P.astype('i1')].tobytes(), o.astype('u1').tobytes(), wi.astype('u1').tobytes(), T.astype('<u2').tobytes()]; of = []
        for b in parca: govde += b'\0' * (-len(govde) % 4); of.append(len(govde)); govde += b
        bas['kisi'].append({'ad': ad, 'n': n, 'ucgen': len(T), 'mn': mn.round(5).tolist(), 'mx': mx.round(5).tolist(), 'of': of, 'olcek': round(ol, 5), 'el': dict(EL), 'eklem': {k: [((np.array(a) - [0, y0, 0]) * 0.1 / ol).round(4).tolist() for a in E[k]] for k in KEMIK}}); print(ad, n, 'köşe', len(T), 'üçgen', 'türler', np.bincount(P, minlength=7).tolist())
    bas['veri'] = base64.b64encode(govde).decode(); open(CIKTI, 'w').write(json.dumps(bas, separators=(',', ':'))); print(CIKTI, os.path.getsize(CIKTI) // 1024, 'KB')
