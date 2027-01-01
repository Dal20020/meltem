#!/usr/bin/env python3
"""Mürettebat: MakeHuman'ın CC0 gövde, giysi, saç, deri dokularından dört kişi, ikişer kılık (yaz, sert hava). Telefon için tek doku sayfasına basılır."""
import sys, os, json, importlib.util
import numpy as np, cv2
BU = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, BU)
from pak import oku, otur, yuzler, A, MH
_a = sys.argv; sys.argv = ['x', MH]; _s = importlib.util.spec_from_file_location('insan', os.path.join(BU, '..', 'insan.py')); I = importlib.util.module_from_spec(_s); _s.loader.exec_module(I); sys.argv = _a
ss, dikler, KEMIK, EL = I.ss, I.dikler, I.KEMIK, I.EL
DK = A + 'textures/'

# ---------- biçim ----------
def bicim(cins, yas=0.0, kilo=0.0, kas=0.0, ek=()):
    B = oku('base.pack'); V = B['positions'].reshape(-1, 3).astype(float)
    def h(ad, k):
        if k > 1e-3: I.hedef(ad + '.target', V, k)
    for y, wy in (('young', 1 - yas), ('old', yas)):
        h(f'macrodetails/caucasian-{cins}-{y}', wy)
        for m, wm in (('average', 1 - abs(kas)), ('max' if kas > 0 else 'min', abs(kas))):
            for w, ww in (('average', 1 - abs(kilo)), ('max' if kilo > 0 else 'min', abs(kilo))): h(f'macrodetails/universal-{cins}-{y}-{m}muscle-{w}weight', wy * wm * ww)
    for ad, k in ek: h(ad, k)
    y1, y2 = V[:13380, 1].min(), V[:13380, 1].max(); ol = 17.4813 / (y2 - y1); return B, (V - [0, y1, 0]) * ol + [0, -8.181, 0], ol

def agirlik(V, E, F):      # 20 kemik; omuzun iç yanı kolla dönmez, geçişler yumuşatılır
    W = json.load(open(os.path.join(MH, 'rigs/default_weights.mhw')))['weights']; G = np.zeros((len(V), len(KEMIK)))
    for ad, q in W.items():
        k = KEMIK.index(I.esle(ad))
        for i, w in q: G[int(i), k] += w
    G /= np.maximum(G.sum(1, keepdims=True), 1e-6); ke = np.array(sorted({(min(f[i], f[(i + 1) % len(f)]), max(f[i], f[(i + 1) % len(f)])) for f in F for i in range(len(f))})); der = np.maximum(np.bincount(ke.ravel(), minlength=len(V)), 1)
    def orta(X): B = np.zeros_like(X); np.add.at(B, ke[:, 0], X[ke[:, 1]]); np.add.at(B, ke[:, 1], X[ke[:, 0]]); return B / der[:, None]
    for s in 'LR':
        i1, i0 = KEMIK.index('kol' + s), KEMIK.index('gogus'); a, b = E['kol' + s]; u = (b - a) / np.linalg.norm(b - a); q = (V - a) @ u; w = G[:, i1].copy(); y2 = w * ss(-0.55, 0.45, q); G[:, i0] += w - y2; G[:, i1] = y2
    el = [KEMIK.index(k) for k in ('elL', 'elR', 'bas')]; sabit = G[:, el].sum(1) > 0.6
    for _ in range(5): G = np.where(sabit[:, None], G, 0.5 * G + 0.5 * orta(G))
    return G / G.sum(1, keepdims=True), W

# ---------- doku ----------
def ac(p, kanal=3): im = cv2.imread(p, cv2.IMREAD_UNCHANGED); im = im if im.ndim == 3 else cv2.cvtColor(im, cv2.COLOR_GRAY2BGR); im = im[:, :, :kanal]; return im[:, :, [2, 1, 0] + ([3] if im.shape[2] > 3 else [])].astype(np.float32) / 255
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4); srg = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def isik(im): return (im * [0.2126, 0.7152, 0.0722]).sum(2)
def boya(im, renk, tut=0.8, maske=None, norm=None):      # kumaşın kendi açıklık değişimini tutar, rengi değiştirir
    L = isik(im[:, :, :3]); m = np.ones(L.shape, bool) if maske is None else maske; o = norm if norm is not None else np.median(L[m]); k = 1 + (L / max(o, 1e-3) - 1) * tut; o2 = srg(np.clip(lin(hx(renk)) * np.clip(k, 0.15, 2.2)[:, :, None] ** 1.6, 0, 1)); r = im.copy(); r[:, :, :3] = np.where(m[:, :, None], o2, im[:, :, :3]); return r.astype(np.float32)
def ton(im): h = cv2.cvtColor(im[:, :, :3], cv2.COLOR_RGB2HSV); return h[:, :, 0], h[:, :, 1], h[:, :, 2]
def yama(im, maske, buyut=9): m = cv2.dilate(maske.astype(np.uint8), np.ones((buyut, buyut), np.uint8)); u = (np.clip(im[:, :, :3], 0, 1) * 255).astype(np.uint8); r = im.copy(); r[:, :, :3] = cv2.inpaint(u[:, :, ::-1], m, 7, cv2.INPAINT_TELEA)[:, :, ::-1].astype(np.float32) / 255; return r

# ---------- parça ----------
class Parca:
    def __init__(s, X, F, U, uv, G, renk, dik=None, tur=0, yog=1.0, ns=1.0): s.X, s.F, s.U, s.uv, s.G, s.renk, s.dik, s.tur, s.yog, s.ns = X, F, U, uv, G, renk, dik, tur, yog, ns
    # görüntüler bellekte sekiz bit durur
    @property
    def renk(s): return None if s._r is None else s._r.astype(np.float32) / 255
    @renk.setter
    def renk(s, v): s._r = None if v is None else (np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8)
    @property
    def dik(s): return None if s._d is None else s._d.astype(np.float32) / 255
    @dik.setter
    def dik(s, v): s._d = None if v is None else (np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8)
    def sec(s, f): ok = [f(s.X[q].mean(0)) for q in s.F]; s.F = [q for q, k in zip(s.F, ok) if k]; s.U = [q for q, k in zip(s.U, ok) if k]; return s
def giysi(ad, V, G, renk=None, dik=None, tur=0, yog=1.0): P = oku(f'proxies/{ad}.pack'); X, r, w = otur(P, V); F, U, uv = yuzler(P); g = (G[r] * w[:, :, None]).sum(1); g = np.maximum(g, 0); return Parca(X, F, U, uv, g / np.maximum(g.sum(1, keepdims=True), 1e-6), renk, dik, tur, yog), P
def alt_bol(P):      # Catmull–Clark bir kat; uv ve ağırlık doğrusal
    n = len(P.X); K = {}; fc = []; X = [*P.X]; G = [*P.G]; uv = [*P.uv]; yuzP = [P.X[f].mean(0) for f in P.F]; fi = []
    for f, c in zip(P.F, yuzP): fi.append(len(X)); X.append(c); G.append(P.G[f].mean(0))
    kom = {}
    for i, f in enumerate(P.F):
        for a, b in zip(f, f[1:] + f[:1]): kom.setdefault((min(a, b), max(a, b)), []).append(i)
    kid = {}
    for (a, b), L in kom.items(): kid[(a, b)] = len(X); X.append((P.X[a] + P.X[b] + yuzP[L[0]] + yuzP[L[1]]) / 4 if len(L) == 2 else (P.X[a] + P.X[b]) / 2); G.append((P.G[a] + P.G[b]) / 2)
    yf, ke, sn = [[] for _ in range(n)], [[] for _ in range(n)], [[] for _ in range(n)]
    for i, f in enumerate(P.F):
        for a in f: yf[a].append(i)
    for (a, b), L in kom.items():
        m = (P.X[a] + P.X[b]) / 2; ke[a].append(m); ke[b].append(m)
        if len(L) != 2: sn[a].append(m); sn[b].append(m)
    for i in range(n):
        if not yf[i]: continue
        if sn[i]: X[i] = 0.75 * P.X[i] + 0.25 * np.mean(sn[i], 0) if len(sn[i]) == 2 else P.X[i]
        else: k = len(yf[i]); X[i] = (np.mean([yuzP[q] for q in yf[i]], 0) + 2 * np.mean(ke[i], 0) + (k - 3) * P.X[i]) / k
    F2, U2, ku = [], [], {}
    for i, (f, u) in enumerate(zip(P.F, P.U)):
        cu = len(uv); uv.append(P.uv[u].mean(0)); m = len(f); e = []
        for q in range(m):
            a, b = u[q], u[(q + 1) % m]; k = (min(a, b), max(a, b))
            if k not in ku: ku[k] = len(uv); uv.append((P.uv[a] + P.uv[b]) / 2)
            e.append(ku[k])
        for q in range(m): F2.append([f[q], kid[(min(f[q], f[(q + 1) % m]), max(f[q], f[(q + 1) % m]))], fi[i], kid[(min(f[q - 1], f[q]), max(f[q - 1], f[q]))]]); U2.append([u[q], e[q], cu, e[q - 1]])
    P.X, P.G, P.uv, P.F, P.U = np.array(X), np.array(G), np.array(uv), F2, U2; return P

# ---------- doku sayfası ----------
def adalar(P):      # uv adaları: ortak uv köşesi olan yüzler; üst üste binen adalar tek kutudur
    a = list(range(len(P.uv)))
    def k(i):
        while a[i] != i: a[i] = a[a[i]]; i = a[i]
        return i
    for u in P.U:
        for q in u[1:]: a[k(q)] = k(u[0])
    D = {}
    for i, u in enumerate(P.U): D.setdefault(k(u[0]), []).append(i)
    L = []
    for r, f in D.items(): q = P.uv[np.unique([x for i in f for x in P.U[i]])]; L.append([q.min(0), q.max(0), f])
    d = True
    while d:
        d = False
        for i in range(len(L)):
            for j in range(i + 1, len(L)):
                a0, a1, b0, b1 = L[i][0], L[i][1], L[j][0], L[j][1]; o = np.minimum(a1, b1) - np.maximum(a0, b0)
                if (o > 0).all() and o.prod() > 0.35 * min((a1 - a0).prod(), (b1 - b0).prod()): L[i] = [np.minimum(a0, b0), np.maximum(a1, b1), L[i][2] + L[j][2]]; L.pop(j); d = True; break
            if d: break
    return L
def alan(P, f): t = 0; u = 0; 
def yerles(kut, W, H, k):      # kutular [w, h]; raf yöntemi (en iyi oturan köşe)
    bos = [(0, 0, W, H)]; yer = [None] * len(kut)
    for i in sorted(range(len(kut)), key=lambda i: -max(kut[i]) * k):
        w, h = int(np.ceil(kut[i][0] * k)) + 6, int(np.ceil(kut[i][1] * k)) + 6; en = None
        for (x, y, a, b) in bos:
            if w <= a and h <= b:
                s = (min(a - w, b - h), max(a - w, b - h))
                if en is None or s < en[0]: en = (s, x, y)
        if en is None: return None
        x, y = en[1], en[2]; yer[i] = (x, y); y2 = []
        for (bx, by, a, b) in bos:
            if x >= bx + a or x + w <= bx or y >= by + b or y + h <= by: y2.append((bx, by, a, b)); continue
            if x > bx: y2.append((bx, by, x - bx, b))
            if x + w < bx + a: y2.append((x + w, by, bx + a - x - w, b))
            if y > by: y2.append((bx, by, a, y - by))
            if y + h < by + b: y2.append((bx, y + h, a, by + b - y - h))
        bos = [r for n_, r in enumerate(y2) if not any(m != n_ and r[0] >= q[0] and r[1] >= q[1] and r[0] + r[2] <= q[0] + q[2] and r[1] + r[3] <= q[1] + q[3] and (r != q or n_ > m) for m, q in enumerate(y2))]
    return yer
def sayfa(kisiler, W=2048, H=2048):      # bütün parçaların adaları tek sayfaya: yoğunluk gerçek boya göre
    K = []; onb = {}
    for P in kisiler:
        for b0, b1, f in adalar(P):
            X = P.X; a3 = au = 0.0
            for i in f:
                q = P.F[i]; u = P.uv[P.U[i]]; a3 += np.linalg.norm(np.cross(X[q[1]] - X[q[0]], X[q[2]] - X[q[0]])) / 2 + (np.linalg.norm(np.cross(X[q[2]] - X[q[0]], X[q[3]] - X[q[0]])) / 2 if len(q) == 4 else 0); e1, e2 = u[1] - u[0], u[2] - u[0]; au += abs(e1[0] * e2[1] - e1[1] * e2[0]) / 2
                if len(q) == 4: e1, e2 = u[2] - u[0], u[3] - u[0]; au += abs(e1[0] * e2[1] - e1[1] * e2[0]) / 2
            o = np.sqrt(a3 / max(au, 1e-9)) * P.yog; K.append([P, b0, b1, f, (b1 - b0) * o])      # dm cinsinden kenar (uv oranı korunur)
    lo, hi = 5.0, 400.0
    for _ in range(22):
        m = (lo + hi) / 2; y = yerles([q[4] for q in K], W, H, m)
        if y: lo, yer = m, y
        else: hi = m
    R = np.zeros((H, W, 4), np.float32); D = np.zeros((H, W, 3), np.float32); D[:] = [0.5, 0.5, 1]; yeni = {}
    for (P, b0, b1, f, w), (x, y) in zip(K, yer):
        pw, ph = max(2, int(np.ceil(w[0] * lo))), max(2, int(np.ceil(w[1] * lo))); im = P.renk; h0, w0 = im.shape[:2]; p2 = 3
        # sayfa pikseli -> uv -> kaynak pikseli
        px = (np.arange(-p2, pw + p2) + 0.5) / pw * (b1[0] - b0[0]) + b0[0]; py = (1 - (np.arange(-p2, ph + p2) + 0.5) / ph) * (b1[1] - b0[1]) + b0[1]
        def al(I_, nor=False):
            hh, ww = I_.shape[:2]; k = max(1.0, (b1[0] - b0[0]) * ww / pw, (b1[1] - b0[1]) * hh / ph); J = cv2.GaussianBlur(I_, (0, 0), k * 0.42) if k > 1.3 else I_; return cv2.remap(J, np.tile((px * ww - 0.5).astype(np.float32), (len(py), 1)), np.tile(((1 - py) * hh - 0.5).astype(np.float32)[:, None], (1, len(px))), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        dk = P.dik; c = al(im); X0, Y0 = x + 3 - p2, y + 3 - p2; c = c if c.shape[2] == 4 else np.dstack([c, np.ones(c.shape[:2], np.float32)]); R[Y0:Y0 + c.shape[0], X0:X0 + c.shape[1]] = c[:H - Y0, :W - X0]
        if dk is not None: d = al(dk); D[Y0:Y0 + d.shape[0], X0:X0 + d.shape[1]] = d[:H - Y0, :W - X0]
        yn = yeni.setdefault(id(P), [P, [None] * len(P.F), []])
        m = {}
        for i in f:
            t = []
            for a in P.U[i]:
                if a not in m: u = P.uv[a]; m[a] = len(yn[2]); yn[2].append([(x + 3 + (u[0] - b0[0]) / (b1[0] - b0[0]) * pw) / W, 1 - (y + 3 + (1 - (u[1] - b0[1]) / (b1[1] - b0[1])) * ph) / H])
                t.append(m[a])
            yn[1][i] = t
    for P, U, uv in yeni.values(): P.U, P.uv = U, np.array(uv)
    print('sayfa: %.1f px/dm, %d ada' % (lo, len(K))); return R, D
