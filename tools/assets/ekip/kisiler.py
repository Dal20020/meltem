# Dört kişi, iki kılık: parçaların kurulması
import os, sys; BU = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, BU)
from ekip import *

def tek(v, f, kemik, renk, tur, uvf=None, yog=0.25, dik=None):      # tek kemiğe bağlı düz renkli ya da kendi uv'si olan parça
    X = np.array(v, float); F = [list(map(int, q)) for q in f]; G = np.zeros((len(X), len(KEMIK))); G[:, KEMIK.index(kemik)] = 1; uv = np.array([uvf(p) for p in X]) if uvf else np.c_[(X[:, 0] - X[:, 0].min()) / np.ptp(X[:, 0]).clip(1e-3), (X[:, 1] - X[:, 1].min()) / np.ptp(X[:, 1]).clip(1e-3)]; im = renk if isinstance(renk, np.ndarray) and renk.ndim == 3 else np.tile(hx(renk), (8, 8, 1)).astype(np.float32); return Parca(X, F, [q[:] for q in F], uv, G, im, dik, tur, yog)
def bol5(q): return [q] if len(q) <= 4 else [q[:4], [q[0]] + q[3:]]
def kirp(P, y1, sar=(0.13, 0.10)):      # y1'in altını düz keser (şort, kısa kol), kesik kenarı içe kıvırır
    X, G, uv = [*P.X], [*P.G], [*P.uv]; kx, ku = {}, {}; F2, U2, ken = [], [], []
    def ara(a, b):
        k = (min(a, b), max(a, b))
        if k not in kx: t = (y1 - X[k[0]][1]) / (X[k[1]][1] - X[k[0]][1]); kx[k] = len(X); X.append(X[k[0]] + (X[k[1]] - X[k[0]]) * t); G.append(G[k[0]] + (G[k[1]] - G[k[0]]) * t)
        return kx[k]
    def arau(a, b, xa, xb):
        k = (min(a, b), max(a, b))
        if k not in ku: ka, kb, ya, yb = (a, b, xa, xb) if a < b else (b, a, xb, xa); t = (y1 - ya) / (yb - ya); ku[k] = len(uv); uv.append(uv[ka] + (uv[kb] - uv[ka]) * t)
        return ku[k]
    for f, u in zip(P.F, P.U):
        y = [P.X[i][1] for i in f]
        if min(y) >= y1: F2.append(f); U2.append(u); continue
        if max(y) < y1: continue
        qf, qu, kes = [], [], []
        for i in range(len(f)):
            j = (i + 1) % len(f)
            if y[i] >= y1: qf.append(f[i]); qu.append(u[i])
            if (y[i] >= y1) != (y[j] >= y1): a = ara(f[i], f[j]); b = arau(u[i], u[j], y[i], y[j]); qf.append(a); qu.append(b); kes.append((a, b, y[i] >= y1))
        if len(qf) < 3: continue
        for a, b in zip(bol5(qf), bol5(qu)): F2.append(a); U2.append(b)
        if len(kes) == 2: ken.append((kes[0], kes[1]) if kes[0][2] else (kes[1], kes[0]))
    # kenar: içe dönen şerit
    X = np.array(X); G = np.array(G); uvA = [*uv]; Xl = [*X]; Gl = [*G]; ic, icu = {}, {}
    if ken:
        kk = sorted({q[0] for e in ken for q in e}); par = {k: k for k in kk}
        def kok(i):
            while par[i] != i: i = par[i]
            return i
        for a, b in ken: par[kok(a[0])] = kok(b[0])
        for r in {kok(k) for k in kk}:
            g = [k for k in kk if kok(k) == r]; c = X[g].mean(0)
            for k in g: d = X[k] - c; d[1] = 0; d /= max(np.linalg.norm(d), 1e-6); ic[k] = len(Xl); Xl.append(X[k] - d * sar[0] + [0, sar[1], 0]); Gl.append(G[k])
        for a, b in ken:
            for q in (a, b):
                if q[1] not in icu: icu[q[1]] = len(uvA); uvA.append(uvA[q[1]] + [0, 0.004])
            F2.append([b[0], a[0], ic[a[0]], ic[b[0]]]); U2.append([b[1], a[1], icu[a[1]], icu[b[1]]])
    P.X, P.G, P.uv, P.F, P.U = np.array(Xl), np.array(Gl), np.array(uvA), F2, U2; return P
def bollas(P, E, y0, y1, k):      # paça bolluğu: bacak ekseninden dışa
    for s in 'LR':
        a, b = E['uyluk' + s]; m = (P.X[:, 0] * (1 if s == 'L' else -1) > 0) & (P.X[:, 1] < y0); t = np.clip((P.X[:, 1] - a[1]) / (b[1] - a[1]), 0, 1); c = a + (b - a) * t[:, None]; d = P.X - c; d[:, 1] = 0; P.X[m] += (d * (k * ss(y0, y1, P.X[:, 1]))[:, None])[m]
    return P

# ---------- giysi renkleri ----------
def tisort06(renk, alt, alttut=0.55):
    im = ac(DK + 'outfit_male_casualsuit06.jpg'); n = im.shape[0]; h, s, v = ton(im); ust = np.zeros((n, n), bool); ust[:int(n * 0.44)] = True; im = yama(im, ust & ((s > 0.09) | (v < 0.72)), 15); L = isik(im); L[ust] = 0.80 + (L[ust] - cv2.GaussianBlur(L, (0, 0), 60)[ust]) * 1.6; a = im.copy(); a[:, :, :3][ust] = L[ust][:, None]; a = boya(a, renk, 1.0, ust, 0.80); return pantolon(a, ~ust, alt, alttut)
def pantolon(im, m, renk, tut=0.5):      # kot dokusu: ağartma yumuşar, dikiş ve kırışık kalır
    L = isik(im); ge = cv2.GaussianBlur(L, (0, 0), 45); ince = L - ge; L2 = 0.42 + (ge - np.median(ge[m])) * tut * 0.45 + ince * 0.9; a = im.copy(); a[:, :, :3][m] = np.clip(L2, 0.02, 1)[m][:, None]; return boya(a, renk, 1.0, m, 0.42)
def gomlek01(renk, alt, kemer='#4a3526'):
    im = ac(DK + 'outfit_male_casualsuit01.jpg'); n = im.shape[0]; h, s, v = ton(im); yy, xx = np.mgrid[0:n, 0:n] / n; pan = (xx > 0.36) & (xx < 0.72); der = (yy < 0.31) & (xx < 0.33) & (yy > 0.05); a = boya(im, renk, 0.8, ~pan & ~der); a = pantolon(a, pan, alt, 0.5); L = isik(im); k = pan & (((yy > 0.02) & (yy < 0.075)) | ((yy > 0.50) & (yy < 0.555))) & (L < 0.20); a = boya(a, kemer, 0.8, k, 0.12); return a
def tisort02k(renk, kenar, alt=None):      # kadın tişörtü ve şort
    im = ac(DK + 'outfit_female_casualsuit02.jpg'); n = im.shape[0]; h, s, v = ton(im); yy, xx = np.mgrid[0:n, 0:n] / n; tu = (h > 15) & (h < 50) & (s > 0.45); amb = (yy < 0.42) & (xx > 0.68) & (xx < 0.90) & (yy > 0.05) & (yy < 0.36); im2 = yama(im, amb & ((s < 0.45) | tu | (v > 0.75)), 17); us = (yy < 0.405) | ((yy > 0.56) & (xx > 0.71)); h, s, v = ton(im2); tu = (h > 12) & (h < 52) & (s > 0.40) & ~amb; koyu = cv2.morphologyEx(((v < 0.44) & (s > 0.72) & us & (xx < 0.71)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((13, 13), np.uint8)) > 0; koyu &= ((xx > 0.40) & (xx < 0.48)) | (xx > 0.60); a = boya(im2, renk, 0.9, us & ~tu & ~koyu, 0.30); a = boya(a, kenar, 0.6, us & (tu | koyu)); dg = (yy > 0.395) & (yy < 0.48) & (xx > 0.74) & (xx < 0.86) & ~us; a[:, :, :3][dg] = hx('#3c4a68'); return a if alt is None else boya(a, alt, 0.8, ~us & (v > 0.02))
def mont05(ceket, ic, alt):
    im = ac(DK + 'outfit_male_casualsuit05.jpg'); n = im.shape[0]; h, s, v = ton(im); yy, xx = np.mgrid[0:n, 0:n] / n; pan = (yy > 0.555) & (xx < 0.60); kir = (((xx > 0.58) & (yy < 0.31) & (xx < 0.69)) | ((xx > 0.86) & (yy > 0.25) & (yy < 0.56)) | ((xx > 0.60) & (xx < 0.815) & (yy > 0.55) & (yy < 0.64)) | ((xx < 0.178) & (yy > 0.10) & (yy < 0.22))) & ~pan; m = ~pan & ~kir; L = isik(im); a = im.copy(); ge = cv2.GaussianBlur(L, (0, 0), 30); a[:, :, :3][m] = np.clip(0.30 + (L - ge)[m] * 1.5 + (ge[m] - np.median(ge[m & (v > 0.05)])) * 0.5, 0, 1)[:, None]; a = boya(a, ceket, 0.9, m, 0.30); a = boya(a, ic, 0.4, kir); return pantolon(a, pan, alt, 0.25)
def spor(ad, renk, ek=None):      # ayakkabı: yandaki şeritler silinir, düz deri kalır
    im = ac(DK + f'outfit_{ad}.jpg'); u = (np.clip(im, 0, 1) * 255).astype(np.uint8); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)); q = cv2.GaussianBlur(cv2.morphologyEx(u, cv2.MORPH_CLOSE, k), (0, 0), 14).astype(np.float32) / 255; return boya(q, renk, 0.35)
def sac(ad, renk, k=1.0): im = ac(DK + f'hair_{ad}.png', 4); a = boya(im, renk, 1.0, im[:, :, 3] > 0.5); return a

# ---------- gövde ----------
def govde_parcalari(B, V, G, F, U, uv, deri, gizle, bacak=None, yaka=False):
    g = np.ones(len(V), bool); g[13380:] = False; dom = G.argmax(1); im = ac(DK + f'skin_{deri}.jpg'); L = []
    for P in gizle: d = P['deleteVerts']; g[d[d < len(V)]] = False
    if bacak is not None: g |= (np.arange(len(V)) < 13380) & (V[:, 1] < bacak) & np.isin(dom, [KEMIK.index(k) for k in ('uylukL', 'uylukR', 'baldirL', 'baldirR')]) & (np.abs(V[:, 0]) < 3.2)
    if yaka: g |= (np.arange(len(V)) < 13380) & (V[:, 1] > 4.9) & (np.abs(V[:, 0]) < 0.62) & (V[:, 2] > 0.2) & (V[:, 1] < 7.2)      # gömleğin açık yakası
    for P in gizle:
        if P['meta']['kind'] == 'shoes': d = P['deleteVerts']; d = d[d < len(V)]; ust = otur(P, V)[0][:, 1].max(); g[d] = False; g[d[(V[d, 1] > ust - 0.30)]] = bacak is not None
    bas = np.isin(dom, [KEMIK.index('bas'), KEMIK.index('boyun')]) | ((V[:, 1] > 6.2) & (np.abs(V[:, 0]) < 1.1)); el = np.isin(dom, [KEMIK.index('elL'), KEMIK.index('elR')])
    lab = np.where(bas, 0, np.where(el, 1, 2)); K = [([], []), ([], []), ([], [])]
    for f, u in zip(F, U):
        if all(g[i] for i in f): q = K[int(np.bincount(lab[f], minlength=3).argmax())]; q[0].append(list(f)); q[1].append(list(u))
    for (FF, UU), tur, yog in zip(K, (1, 2, 2), (2.3, 1.7, 0.75)): L.append(Parca(V.copy(), FF, UU, uv.copy(), G, im, None, tur, yog))
    return L
def kas_goz(V, G, kas, renk, goz='brown'):
    a, _ = giysi(f'eyebrows_{kas}', V, G, boya(ac(DK + f'eyebrows_{kas}.png', 4), renk, 0.6), None, 6, 1.6); b, _ = giysi('eyes_low-poly', V, G, ac(DK + f'eyes_{goz}.png'), None, 7, 2.0); return [a, b]
def sac_p(ad, V, G, renk, ust=None, yog=1.1):      # şapka altında kalan saç kesilir
    a, _ = giysi(f'hair_{ad}', V, G, sac(ad, renk), None, 6, yog)
    if ust is not None: a.sec(lambda c: c[1] < ust + 0.10 * (c[2] - 0.3))
    return a
def gozluk_p(V):
    v, f, g, p = I.gozluk(V); v = np.asarray(v); f = [list(map(int, q)) for q in f]; m = 1 + 18 * 3; ilk = {0}; k = [i for i in range(len(v))]; mer = []
    for q in range(2): mer.append(q * (m + 24))
    cam = [q for q in f if any(i in mer for i in q)]; cer = [q for q in f if not any(i in mer for i in q)]
    if len(cam) != 36: mer = [i for i in k if sum(i in q for q in f) == 18]; cam = [q for q in f if any(i in mer for i in q)]; cer = [q for q in f if not any(i in mer for i in q)]
    gr = np.linspace(1, 0, 32)[:, None, None] * np.array([0.05, 0.085, 0.12]) + 0.012; cam_i = np.tile(gr, (1, 8, 1)).astype(np.float32); return [tek(v, cam, 'bas', cam_i, 3, None, 0.35), tek(v, cer, 'bas', '#141312', 8, None, 0.12)]
