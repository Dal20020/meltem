#!/usr/bin/env python3
"""Uzak tekneler: tekne_disari.py'nin aldığı ayrıntılı ağları telefon için hafifletir (Blender'ın python'u ile çalışır).

  <blender python> tools/assets/tekne_lod.py <npz klasörü> [assets/tekneler.json]

Her tekne dört parçadır: kaba (gövde, güverte, kamara, direk), ince (vardavela, çarmık, makara; yalnız yakında çizilir),
seyir (yelkenler, bumba, ekip; rüzgâr öbür yandan gelince aynalanır), bagli (bumbaya serili ana yelken, sarılı flok).
Renk köşededir; ortam örtülmesi (köşe bucak karartısı) ışın atılarak renge işlenir.
"""
import sys, os, json, base64
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

GIR = sys.argv[1]; CIKTI = sys.argv[2] if len(sys.argv) > 2 else 'assets/tekneler.json'
IDS = [i for i in ['b55', 'b65', 'b76', 'b86', 'b95', 'b104', 'b116', 'b125', 'b137', 'b152'] if os.path.exists(f'{GIR}/{i}_seyir.npz')]
INCE = {'steel', 'wire', 'demir', '?', 'rope', 'bronz', 'ropeHL'}; AT = {'sailMainB', 'inst', 'navR', 'navG', 'navW', 'navA', 'glow', 'flag'}
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-9, None) ** (1 / 2.4) - 0.055)


def parcalar(F, n):      # bağlı bileşenler
    p = np.arange(n)
    def kok(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for a, b, c in F:
        r = kok(a); s = kok(b); p[s] = r; r = kok(r); s = kok(c); p[s] = r
    return np.array([kok(i) for i in range(n)])


def kaynak(P, F, C, e=0.0015):      # aynı yerdeki köşeleri birleştir (renk ortalanır)
    k = np.c_[np.round(P / e), np.round(C[:, 5:7] * 3000)].astype(np.int64); _, ix, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); n = len(ix); P2 = np.zeros((n, 3)); C2 = np.zeros((n, C.shape[1])); w = np.bincount(inv, minlength=n)[:, None]
    np.add.at(P2, inv, P); np.add.at(C2, inv, C); F = inv[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; return P2 / w, F, C2 / w


def seyrelt(P, F, C, hedef):
    if len(F) <= hedef or len(F) < 8: return P, F, C
    me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], F.tolist()); me.update(); a = me.attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[C[:, :3], C[:, 3]].astype('f4').ravel()); b = me.attributes.new('m', 'FLOAT', 'POINT'); b.data.foreach_set('value', C[:, 4].astype('f4')); b = me.attributes.new('d', 'FLOAT2', 'POINT'); b.data.foreach_set('vector', C[:, 5:7].astype('f4').ravel())
    ob = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = hedef / len(F); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg).to_mesh(); n = len(e.vertices)
    P2 = np.zeros(n * 3, 'f4'); e.vertices.foreach_get('co', P2); e.calc_loop_triangles(); T = np.zeros(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', T); c = np.zeros(n * 4, 'f4'); e.attributes['c'].data.foreach_get('color', c); d = np.zeros(n, 'f4'); e.attributes['m'].data.foreach_get('value', d); uv = np.zeros(n * 2, 'f4'); e.attributes['d'].data.foreach_get('vector', uv); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return P2.reshape(-1, 3).astype(float), T.reshape(-1, 3), np.c_[c.reshape(-1, 4), d, uv.reshape(-1, 2)]


def ayikla(P, F, C, enaz):      # küçük parçaları at
    if not len(F): return P, F, C
    k = parcalar(F, len(P)); u, inv = np.unique(k, return_inverse=True); mn = np.full((len(u), 3), 1e9); mx = -mn; np.minimum.at(mn, inv, P); np.maximum.at(mx, inv, P); tut = np.linalg.norm(mx - mn, axis=1) > enaz; return P, F[tut[inv[F[:, 0]]]], C


# ---- ortak doku: borda, aynalık, güverte ve yelkenlerin küçültülmüş renk dokuları tek resimde ----
AW, AH = 1024, 2264; BEYAZ = ((1010.5) / AW, (980.5) / AH)
def yer(i, mat):
    if mat == 'hull': return 0, i * 64, 1024, 64
    if mat == 'hullB': return 0, 1624 + i * 64, 1024, 64      # adsız borda (limandaki tekneler)
    if mat == 'deck': return i * 102, 640, 100, 256
    if mat == 'ayna': return i * 102, 898, 100, 64
    k = 2 * i + (mat == 'sailJib'); return (k % 6) * 164 + 2, 964 + (k // 6) * 164, 160, 160


def atlas(yol):
    from PIL import Image
    S = Image.new('RGB', (AW, AH), (255, 255, 255))
    for i, ad in enumerate(IDS):
        for m in ('hull', 'hullB', 'deck', 'ayna', 'sailMain', 'sailJib'):
            p = f'{GIR}/{ad}_{m}.png'; x, y, w, h = yer(i, m)
            if not os.path.exists(p): continue
            q = Image.open(p).convert('RGB').resize((w, h)); S.paste(q.resize((w + 4, h + 4)), (x - 2, y - 2)) if m[:4] != 'hull' else None; S.paste(q, (x, y))
    S.paste((255, 255, 255), (990, 966, 1024, 1000)); S.save(yol, quality=84, method=6); print(yol, os.path.getsize(yol) // 1024, 'KB')


def birlestir(L):
    P, F, C, o = [], [], [], 0
    for p, f, c in L:
        if len(f): P.append(p); F.append(f + o); C.append(c); o += len(p)
    return (np.concatenate(P), np.concatenate(F), np.concatenate(C)) if P else (np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros((0, 7)))


def kose(P, F, C, aci=48):      # dikler: keskin kenarda köşe ayrılır
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); al = np.linalg.norm(n, axis=1, keepdims=True); iyi = al[:, 0] > 1e-8; F, n, al = F[iyi], n[iyi], al[iyi]; b = n / al; kom = [[] for _ in range(len(P))]
    for t, f in enumerate(F):
        for v in f: kom[v].append(t)
    ca = np.cos(np.radians(aci)); an = {}; V, N, K, T = [], [], [], []
    for t, f in enumerate(F):
        q = []
        for v in f:
            s = np.array(kom[v]); s = s[b[s] @ b[t] > ca]; m = n[s].sum(0); m /= np.linalg.norm(m) + 1e-12; a = (int(v), *np.round(m * 7).astype(int).tolist())
            if a not in an: an[a] = len(V); V.append(P[v]); N.append(m); K.append(C[v])
            q.append(an[a])
        T.append(q)
    return np.array(V), np.array(N), np.array(K), np.array(T)


def golge(V, N, K, bvh, guc, ray=28, uz=2.2):      # ortam örtülmesi
    r = np.random.default_rng(3); u = r.random(ray); f = 2 * np.pi * np.arange(ray) * 0.618034; z = np.sqrt(1 - u * 0.98); x, y = np.sqrt(1 - z * z) * np.cos(f), np.sqrt(1 - z * z) * np.sin(f)
    for i in range(len(V)):
        n = Vector(N[i]); t = n.orthogonal().normalized(); b = n.cross(t); o = Vector(V[i]) + n * 0.02; a = 0
        for j in range(ray):
            d = t * x[j] + b * y[j] + n * z[j]; h = bvh.ray_cast(o, d, uz)
            if h[0] is not None: a += 1 - 0.6 * h[3] / uz
        K[i, :3] *= 1 - guc * a / ray
    return K


# giysi renkleri: js/murettebat.js içindeki kuralın köşe örneklemesi
def kisi_renk(R, tur, renk, ko):
    H = lambda h: lin(np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])); K = [H(h) for h in renk]; P = R * 10 * ko[0] - [0, 8.46, 0]; ax, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; siyah = np.array([0.018, 0.019, 0.022]); c = np.tile(K[0], (len(P), 1)); A, B, D = np.array([1.88, 5.82, 0.21]), np.array([3.55, 3.90, 0.19]), np.array([4.88, 2.63, 2.07]); Q = np.c_[ax, y, z]
    t1 = (Q - A) @ (B - A) / ((B - A) @ (B - A)); t2 = (Q - B) @ (D - B) / ((D - B) @ (D - B)); d1 = np.linalg.norm(Q - A - (B - A) * np.clip(t1, 0, 1)[:, None], axis=1); d2 = np.linalg.norm(Q - B - (D - B) * np.clip(t2, 0, 1.3)[:, None], axis=1); kol = ((t1 > 0.02) & (d1 < 0.95)) | ((t2 > 0) & (d2 < 0.95)); tu = np.where((t2 > 0) & (d2 < d1), 1 + t2, t1); g = tur < 0.5
    def w(m, r): c[m] = r
    if ko[1] < 0.5:
        w(g & kol & (tu < 0.6), K[2]); w(g & kol & (tu >= 0.6), K[1]); w(g & kol & (tu > 1.8), siyah); b = g & ~kol; w(b & (y > -0.05), K[1]); w(b & (y > 5.05), K[2]); w(b & (y > 2.03) & (y < 2.4), siyah); w(b & (y <= -0.05), K[3]); w(b & (y < -7.05), K[4]); on = z > 0.35
        w(b & (y > 2.45) & ((on & (ax > 0.17) & (ax < 1.04)) | (~on & (y > 4.9) & (ax < 1.35))), K[6]); w((tur > 3.5) & (tur < 4.5), K[2])
    else:
        w(g & kol & (tu < 0.6), K[1]); b = g & ~kol; w(b & (y > 0.10), K[1]); w(b & (y <= 0.10) & (y > -2.75), K[3]); w(b & (y < -7.30), K[4]); w((tur > 3.5) & (tur < 4.5), K[1])
    b = (tur > 0.5) & (tur < 1.5); w(b & ((y > 8.64) | ((z < 0.30) & (y > 7.6) & (ax < 0.8))), K[5]); w((tur > 2.5) & (tur < 3.5), siyah); w((tur > 4.5) & (tur < 5.5), K[7]); w(tur > 5.5, K[5]); return c


def oku(yol, sec, no):
    z = np.load(yol); M = json.loads(str(z['bilgi'])); L = []
    for k, m in enumerate(M):
        if m['mat'] in AT or not sec(m): continue
        P, F, c = z[f'p{k}'].astype(float), z[f'i{k}'].astype(int), lin(z[f'c{k}'] / 255.0)
        if not len(F): continue
        uv = np.tile(BEYAZ, (len(P), 1))
        if f'u{k}' in z: x, y, w, h = yer(no, m['mat']); u = np.clip(z[f'u{k}'].astype(float), 0, 1); uv = np.c_[(x + 0.5 + u[:, 0] * (w - 1)) / AW, (y + 0.5 + (1 - u[:, 1]) * (h - 1)) / AH]; c = np.ones_like(c)
        L.append((m, P, F, np.c_[c, np.full((len(c), 2), [m['rough'] or 0.8, m['metal'] or 0]), uv]))
    return z, L


def su_alti(P, F): return F[(P[F][:, :, 1] > -0.30).any(1)]


def tekne(ad, no):
    z, L = oku(f'{GIR}/{ad}_seyir.npz', lambda m: True, no); kaba, detay, ince, sey, bag = [], [], [], [], []
    for m, P, F, C in L:
        F = su_alti(P, F); in_ = m['mat'] in INCE
        if m['arma'] and m['mat'] in ('steel', '?') and (np.ptp(P[:, 1]) > 30 or m['mat'] == '?' and len(F) > 1500): continue      # çizilmeyen örnekler, rodalar
        if m['mat'] == 'ayna' or m['mat'] == 'hull': C[:, 3] = 0.35
        P, F, C = kaynak(P, F, C)
        if m['mat'] in ('hull', 'deck', 'ayna'): kaba.append((P, F, C, m['mat']))
        elif m['arma']: (sey if not in_ else ince if False else sey).append((*ayikla(P, F, C, 0.5 if in_ else 0.3), in_, m['mat']))
        elif in_: ince.append(ayikla(P, F, C, 0.22))
        else: detay.append(ayikla(P, F, C, 0.24))
    G = {}; tum = birlestir([(p, f, c) for p, f, c, _ in kaba] + detay); bvh = BVHTree.FromPolygons(tum[0].tolist(), tum[1].tolist())
    K = []
    for p, f, c, mt in kaba: K.append(seyrelt(p, f, c, {'hull': 560, 'deck': 900, 'ayna': 40}[mt]))
    d = birlestir(detay); K.append(seyrelt(*d, 950)); v = list(kose(*birlestir(K))); v[2] = golge(v[0], v[1], v[2], bvh, 0.80); G['kaba'] = v
    i = birlestir(ince); p, f, c = i; n = np.zeros_like(p); q = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for j in range(3): np.add.at(n, f[:, j], q)
    p = p + n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9) * 0.004; G['ince'] = kose(*seyrelt(p, f, c, 1200), 100)
    S = [seyrelt(p, f, c, max(60, min(420, len(f) // 3))) if not in_ else seyrelt(p, f, c, max(12, len(f) // 5)) for p, f, c, in_, mt in sey]
    E = json.loads(str(z['ekip'])); kis = []
    for k, e in enumerate(E):
        P, R, T, F = z[f'ep{k}'].astype(float), z[f'er{k}'].astype(float), z[f'et{k}'], z[f'ei{k}'].astype(int); c = kisi_renk(R, T, e['renk'], e['ko']); kis.append(seyrelt(*kaynak(P, F, np.c_[c, np.full((len(c), 2), [0.7, 0]), np.tile(BEYAZ, (len(c), 1))], 0.0004), 620))
    a = list(kose(*birlestir(S))); b = list(kose(*birlestir(kis), 180)); b[2] = golge(b[0], b[1], b[2], BVHTree.FromPolygons(np.concatenate([tum[0], np.concatenate([k[0] for k in kis])]).tolist(), np.concatenate([tum[1], np.concatenate([k[1] + len(tum[0]) + sum(len(q[0]) for q in kis[:j]) for j, k in enumerate(kis)])]).tolist()), 0.6)
    G['seyir'] = a; G['ekip'] = b
    z2, L2 = oku(f'{GIR}/{ad}_bagli.npz', lambda m: m['arma'] and m['mat'] not in INCE and m['mat'] not in ('sailMain', 'sailJib'), no); B = [ayikla(*kaynak(P, F, C), 0.3) for m, P, F, C in L2]; b2 = seyrelt(*birlestir(B), 420); G['bagli'] = kose(*b2)
    # orta: limanda 90 m'den uzaktaki tekne; tek ağ, dörtte bir üçgen
    o = kaynak(*birlestir([*K, b2]), e=0.004); o = ayikla(*o, 0.55); v = list(kose(*seyrelt(*o, 780), 55)); v[2] = golge(v[0], v[1], v[2], bvh, 0.80); G['orta'] = v; return G


if __name__ == '__main__':
    bas, gv = {'tekne': []}, b''
    atlas(CIKTI.replace('.json', '.webp'))
    for no, ad in enumerate(IDS):
        G = tekne(ad, no); T = {'id': ad}
        for g, (V, N, K, F) in G.items():
            n = len(V); assert n < 65536; mn, mx = V.min(0), V.max(0); q = np.round((V - mn) / np.maximum(mx - mn, 1e-6) * 65535).astype('<u2'); of = []
            c = np.c_[np.round(srgb(np.clip(K[:, :3], 0, 1)) * 255), np.round((np.clip(K[:, 3], 0, 1) * 0.49 + 0.51 * (K[:, 4] > 0.5)) * 255)].astype('u1'); nn = np.round(N * 127).astype('i1'); dokulu = np.ptp(K[:, 5:7], axis=0).max() > 1e-4
            for b in (q.tobytes(), nn.tobytes(), c.tobytes(), F.astype('<u2').tobytes(), np.round(np.clip(K[:, 5:7], 0, 1) * 65535).astype('<u2').tobytes() if dokulu else b''): gv += b'\0' * (-len(gv) % 4); of.append(len(gv)); gv += b
            T[g] = {'n': n, 'u': len(F), 'mn': mn.round(4).tolist(), 'mx': mx.round(4).tolist(), 'of': of, **({} if dokulu else {'uv': np.round(K[0, 5:7] * 65535).astype(int).tolist()})}
        bas['tekne'].append(T); print(ad, {g: (T[g]['n'], T[g]['u']) for g in G}, flush=True)
    bas['veri'] = base64.b64encode(gv).decode(); open(CIKTI, 'w').write(json.dumps(bas, separators=(',', ':'))); print(CIKTI, os.path.getsize(CIKTI) // 1024, 'KB')
