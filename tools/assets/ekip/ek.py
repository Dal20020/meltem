# şapka, bere, can yeleği, konum haritası, sakal, seyreltme
import os, sys; BU = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, BU)
from kisiler import *; import subprocess, tempfile
from scipy.spatial import cKDTree
rng = np.random.default_rng(5)
def gur(h, w, s, tek=1): g = rng.standard_normal((h, w)).astype(np.float32); g = cv2.GaussianBlur(g, (0, 0), s) if np.isscalar(s) else cv2.GaussianBlur(g, (0, 0), s[0], sigmaY=s[1]); return g / g.std()
def dik_yap(H, k=1.0): gx = cv2.Sobel(H, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(H, cv2.CV_32F, 0, 1, ksize=3) / 8; n = np.dstack([-gx * k, gy * k, np.ones_like(H)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n * 0.5 + 0.5      # yükseklikten dik (yeşil yukarı)
def konum_haritasi(P, W, H):      # uv düzleminde her pikselin gövdedeki yeri
    M = np.zeros((H, W, 3), np.float32); D = np.zeros((H, W), bool)
    for f, u in zip(P.F, P.U):
        for q in ((0, 1, 2), (0, 2, 3))[:len(f) - 2]:
            t = P.uv[[u[i] for i in q]] * [W, -H] + [0, H]; x0, y0 = np.floor(t.min(0) - 1).astype(int); x1, y1 = np.ceil(t.max(0) + 1).astype(int); x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, W), min(y1, H)
            if x1 <= x0 or y1 <= y0: continue
            a, b, c = t; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(d) < 1e-9: continue
            X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5); l1 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; l2 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; l3 = 1 - l1 - l2; m = (l1 > -0.02) & (l2 > -0.02) & (l3 > -0.02); v = P.X[[f[i] for i in q]]; K = l1[..., None] * v[0] + l2[..., None] * v[1] + l3[..., None] * v[2]; M[y0:y1, x0:x1][m] = K[m]; D[y0:y1, x0:x1][m] = True
    return M, D
def yuz_isle(P, gz, sakal=0.0, renk='#2a1c14', yanik=0.5):      # sakal ve güneş yanığı: deri dokusunun üstüne
    im = P.renk.copy(); H, W = im.shape[:2]; M, D = konum_haritasi(P, W, H); x, y, z = np.abs(M[..., 0]), M[..., 1], M[..., 2]; c = lin(im)
    bu = np.exp(-(((x * 1.9) ** 2 + ((y - gz + 0.30) * 1.5) ** 2) * 5.0)) * ss(1.0, 1.4, z); el = np.exp(-(((x - 0.45) ** 2 + (y - gz + 0.36) ** 2) * 11.0)); al = ss(gz + 0.15, gz + 0.45, y) * ss(0.7, 0.2, x); k = D * yanik * np.clip(0.42 * bu + 0.34 * el + 0.22 * al, 0, 1); c = c * (1 - k[..., None] * np.array([0.05, 0.22, 0.28]))
    if sakal > 0:
        ym = gz - 0.735; dud = np.exp(-(((x / 0.27) ** 2 + ((y - ym) / 0.085) ** 2) ** 2)); br = ss(gz - 0.40, gz - 0.56, y) * ss(gz - 1.55, gz - 1.25, y) * ss(0.30, 0.55, z) * (1 - dud) * (1 - ss(0.0, 0.08, np.exp(-(((x / 0.20) ** 2 + ((y - gz + 0.40) / 0.10) ** 2) ** 2)) - 0.5)); yan = ss(0.62, 0.70, x) * ss(0.30, 0.42, z) * ss(gz + 0.05, gz - 0.25, y) * ss(0.85, 0.65, z); br = np.clip(br + yan * 0.8, 0, 1) * D; kil = 0.62 + 0.38 * np.clip(gur(H, W, (0.7, 1.6)) * 0.7 + 0.3, -1, 1); k = np.clip(br * sakal * kil, 0, 0.94); c = c * (1 - k[..., None]) + lin(hx(renk)) * k[..., None]
    P.renk = srg(np.clip(c, 0, 1)).astype(np.float32); return P
def bronz(P, t): c = lin(P.renk[:, :, :3]); c = c * (1 - t * np.array([0.22, 0.40, 0.52])); P.renk = srg(np.clip(c, 0, 1)).astype(np.float32); return P      # güneşte esmerleşen ten
def eldiven(P, renk='#16181b'):      # denizci eldiveni: bilekten parmak ortasına; uçlar açık
    im = P.renk.copy(); H, W = im.shape[:2]; M, D = konum_haritasi(P, W, H); s = np.zeros((H, W), np.float32)
    for sg, k in ((1, 'L'), (-1, 'R')): a = P.E_['el' + k][0]; d = P.E_['onkol' + k][1] - P.E_['onkol' + k][0]; d = d / np.linalg.norm(d); t = (M - a) @ d; s = np.where(M[..., 0] * sg > 0, t, s)
    m = D & (s < 0.92); g = np.clip(0.9 + 0.12 * gur(H, W, 1.2) + 0.10 * gur(H, W, 5), 0.5, 1.4); c = lin(hx(renk)) * g[..., None]; dk = np.abs(s - 0.90) < 0.02; c = np.where(dk[..., None], c * 2.4, c); im[m] = srg(np.clip(c, 0, 1)).astype(np.float32)[m]; P.renk = im; return P

# ---------- şapka: altı dilimli kep; yazısı kendi adımız ----------
def kep_doku(renk, yazi='#1c2f52', W=900, H=256):
    c = lin(hx(renk)); g = 1 + 0.035 * gur(H, W, 0.8) + 0.03 * gur(H, W, 9); im = c * g[..., None]; h = 0.10 * gur(H, W, 0.7); xx = np.arange(W) / W
    for i in range(6):
        u = ((xx - (i + 0.5) / 6 + 0.5) % 1 - 0.5) * W; d = np.abs(u); im *= (1 - 0.40 * np.exp(-(d / 1.3) ** 2))[None, :, None]; h += (-1.6 * np.exp(-(d / 1.6) ** 2) + 0.7 * np.exp(-((d - 5) / 2.0) ** 2))[None, :]; dik_ = (np.abs(d - 6) < 1.1)[None, :] & ((np.arange(H) % 7) < 4)[:, None]; im = np.where(dik_[..., None], im * 1.18 + 0.012, im)
    for i in range(6):      # havalandırma delikleri
        cx, cy = int(((i / 6 + 0.0) % 1) * W) % W, int(H * 0.36); yy, xq = np.mgrid[0:H, 0:W]; dx = np.minimum(np.abs(xq - cx), W - np.abs(xq - cx)); r = np.hypot(dx * 0.62, yy - cy); im = np.where((r < 3.0)[..., None], im * 0.10, im); h += 1.2 * np.exp(-((r - 5) / 1.8) ** 2)
    P = np.zeros((H, W), np.uint8); cv2.putText(P, 'BOREAS', (int(W * 0.25) - 74, int(H * 0.80)), cv2.FONT_HERSHEY_DUPLEX, 1.25, 255, 3, cv2.LINE_AA); P = P[:, int(W * 0.25) - 90:int(W * 0.25) + 90]; T = np.zeros((H, W), np.float32); T[:, int(W * 0.75) - 90:int(W * 0.75) + 90] = P / 255.0; T = T * (0.85 + 0.15 * np.sin(np.arange(W) * 2.2)[None, :]); im = im * (1 - T[..., None]) + lin(hx(yazi)) * T[..., None]; h += 1.5 * cv2.GaussianBlur(T, (0, 0), 1.0); al = np.arange(H) > H - 10; im = np.where((np.abs(np.arange(H) - (H - 12)) < 1.2)[:, None, None], im * 0.6, im); return srg(np.clip(im, 0, 1)).astype(np.float32), dik_yap(h, 1.3)
def siper_doku(renk, W=420, H=220):
    c = lin(hx(renk)); im = c * (1 + 0.03 * gur(H, W, 0.8) + 0.03 * gur(H, W, 9))[..., None]; h = 0.08 * gur(H, W, 0.7); yy = np.arange(H) / H
    for i in range(7): d = np.abs(yy - (0.12 + i * 0.125)) * H; dik_ = (d < 1.1)[:, None] & ((np.arange(W) % 7) < 4)[None, :]; im = np.where(dik_[..., None], im * 1.22 + 0.012, im); h += (-0.9 * np.exp(-(d / 1.8) ** 2))[:, None]
    return srg(np.clip(im, 0, 1)).astype(np.float32), dik_yap(h, 1.3)
def kep(V, dom, renk, yazi='#1c2f52', bere=False):
    P = V[np.isin(np.arange(len(V)), np.arange(13380)) & (dom == KEMIK.index('bas'))]; u = P[P[:, 1] > 8.50]; cz = (u[:, 2].min() + u[:, 2].max()) / 2; rx, rz = np.abs(u[:, 0]).max() + 0.075, (u[:, 2].max() - u[:, 2].min()) / 2 + 0.075; ty = P[:, 1].max() + 0.085; y0 = 8.58 if not bere else 8.40; nU, nV = 40, 12; L = []
    def taban(b): return y0 + (0.13 * np.sin(b) - 0.05 if not bere else 0.10 * np.sin(b))
    v, f, uv = [], [], []
    for j in range(nV + 1):
        t = j / nV; a = t * np.pi / 2; r = np.cos(a) ** (0.70 if not bere else 0.78)
        for i in range(nU + 1):
            b = i / nU * 2 * np.pi; on = max(0, np.sin(b)); e = 1 + (0.030 * on * np.sin(a * 2) if not bere else 0.012 * np.sin(b * 9 + t * 5)); yk = taban(b); v.append([rx * r * e * np.cos(b), yk + (ty - yk) * np.sin(a) ** 0.92, cz + rz * r * e * np.sin(b)]); uv.append([1 - i / nU, t])
    for j in range(nV):
        for i in range(nU): a, c = j * (nU + 1) + i, (j + 1) * (nU + 1) + i; f.append([a, c, c + 1, a + 1])
    if bere:
        H, W = 256, 700; xx = np.arange(W); ip = 0.5 + 0.5 * np.sin(xx / W * 2 * np.pi * 70); sr = 0.5 + 0.5 * np.sin(np.arange(H) * 1.15); im = lin(hx(renk)) * (0.62 + 0.45 * ip[None, :] * (0.7 + 0.3 * sr[:, None]) + 0.05 * gur(H, W, 1.2))[..., None]; hh = 2.6 * ip[None, :] * np.ones((H, 1)) + 0.5 * sr[:, None]; dk, dn = srg(np.clip(im, 0, 1)).astype(np.float32), dik_yap(hh.astype(np.float32), 0.9)
    else: dk, dn = kep_doku(renk, yazi)
    k = tek(v, f, 'bas', dk, 5, None, 1.9, dn); k.uv = np.array(uv, float); L.append(k)
    if bere:      # kıvrık kenar
        v, f, uv = [], [], []; R = [(-0.16, 0.02), (-0.18, 0.075), (-0.02, 0.095), (0.13, 0.085), (0.15, 0.03)]
        for j, (dy, dr) in enumerate(R):
            for i in range(nU + 1): b = i / nU * 2 * np.pi; v.append([(rx + dr) * np.cos(b), taban(b) + dy + 0.12, cz + (rz + dr) * np.sin(b)]); uv.append([1 - i / nU, j / 4 * 0.35])
        for j in range(len(R) - 1):
            for i in range(nU): a, c = j * (nU + 1) + i, (j + 1) * (nU + 1) + i; f.append([a, c, c + 1, a + 1])
        k = tek(v, f, 'bas', dk, 5, None, 1.0, dn); k.uv = np.array(uv, float); L.append(k); return L
    # siperlik: önde kubbenin eteğinden doğar, öne ve aşağı kavisli
    sd, sn = siper_doku(renk); m, nr = 18, 5
    for yuz in (0, 1):
        v, f, uv = [], [], []
        for r in range(nr + 1):
            e = r / nr
            for i in range(m + 1): q = i / m; b = np.pi * (0.5 + (q - 0.5) * 0.74); l = 0.80 * np.sin(np.pi * (0.06 + 0.88 * q)) ** 0.62; kv = (abs(q - 0.5) * 2) ** 2; y = taban(b) + 0.035 - 0.13 * e * e - 0.17 * kv * (0.35 + 0.65 * e) - 0.022 * yuz; v.append([rx * np.cos(b) * (0.985 + 0.05 * e), y, cz + rz * np.sin(b) * 0.985 + l * e]); uv.append([q, 1 - e])
        for r in range(nr):
            for i in range(m): a = r * (m + 1) + i; c = a + m + 1; f.append([a, a + 1, c + 1, c] if yuz == 0 else [a, c, c + 1, a + 1])
        k = tek(v, f, 'bas', sd if yuz == 0 else (sd * 0.72).astype(np.float32), 5, None, 1.1, sn); k.uv = np.array(uv, float); L.append(k)
    v, f = [], []; m = 10      # tepe düğmesi
    for j in range(4):
        for i in range(m): b = i / m * 2 * np.pi; a = j / 3 * np.pi / 2; v.append([0.055 * np.cos(a) * np.cos(b), ty - 0.012 + 0.035 * np.sin(a), cz + 0.055 * np.cos(a) * np.sin(b)])
    for j in range(3):
        for i in range(m): a, c = j * m + i, j * m + (i + 1) % m; f.append([a, a + m, c + m, c])
    L.append(tek(v, f, 'bas', renk, 5, None, 0.2)); return L

# ---------- can yeleği: enseden dönüp göğüsten bele inen at nalı; ceketin üstüne oturur ----------
def yelek(V, G, F0, E, ceket, renk, serit=True):
    ids = np.arange(15328, 18002); P = Parca(V[ids], [[i - 15328 for i in q] for q in F0['helper-tights']], [[i - 15328 for i in q] for q in F0['helper-tights']], np.zeros((len(ids), 2)), G[ids], None, None, 0); P = P.sec(lambda c: c[1] > 1.6 and abs(c[0]) < 2.3); alt_bol(P); alt_bol(P); X = P.X; T = np.array([[f[0], f[1], f[2]] for f in P.F] + [[f[0], f[2], f[3]] for f in P.F]); N = dikler(X, T); omuzy = E['kolL'][0][1]; ust = omuzy + 0.55; x, y, z = X.T; ax = np.abs(x)
    # üst sınır boyna göre: göğüste yakanın altında, omuzda askı boynun iki yanından arkaya geçer
    by = E['boyun'][0][1]; tp = lambda ax: by - 0.40 + 0.62 * ss(0.35, 0.95, ax); om = lambda y: ss(by - 0.75, by - 0.15, y)
    def yb(ax, y, z): on = z > 0.30; return np.where(on, ss(0.12, 0.20, ax) * ss(1.10, 1.02, ax - 0.10 * ss(4, 6, y) - 0.20 * om(y)) * ss(2.42, 2.52, y), ss(4.80, 4.95, y) * ss(1.42, 1.32, ax + 0.02 * om(y))) * ss(tp(ax) + 0.14, tp(ax) - 0.10, y)
    yel = yb(ax, y, z); kem = (y > 2.02) & (y < 2.40)
    # yüzeyi ceketin dışına it
    CT = np.array([[f[0], f[1], f[2]] for f in ceket.F] + [[f[0], f[2], f[3]] for f in ceket.F if len(f) == 4]); CN = dikler(ceket.X, CT); m = (ceket.X[:, 1] > 1.2) & (np.abs(ceket.X[:, 0]) < 2.6); C = np.r_[ceket.X[m], ceket.X[CT[:, :3]].mean(1)]; CNn = np.r_[CN[m], np.cross(ceket.X[CT[:, 1]] - ceket.X[CT[:, 0]], ceket.X[CT[:, 2]] - ceket.X[CT[:, 0]])]; CNn /= np.maximum(np.linalg.norm(CNn, axis=1, keepdims=True), 1e-9); kd = cKDTree(C); Y = X + N * 0.12
    kom = {}
    for f in P.F:
        for a, b in zip(f, f[1:] + f[:1]): kom.setdefault(a, set()).add(b); kom.setdefault(b, set()).add(a)
    ia = np.array([(a, b) for a in kom for b in kom[a]]); der = np.maximum(np.bincount(ia[:, 0], minlength=len(X)), 1); ort = lambda q: np.bincount(ia[:, 0], q[ia[:, 1]], minlength=len(X)) / der
    # her noktada ceketi aşmak için gereken kalınlık: gövde dikine izdüşüm, komşuların en büyüğü, sonra yumuşatma. Kabuk pürüzsüz kalır
    gk = np.zeros(len(X))
    for i, L in enumerate(kd.query_ball_point(X + N * 0.25, 0.55)):
        if L: q = C[L] - X[i]; h = q @ N[i]; yn = np.linalg.norm(q - h[:, None] * N[i], axis=1); m = (yn < 0.26) & (h > -0.1) & (h < 1.1); gk[i] = h[m].max() if m.any() else 0
    for _ in range(3): gm = gk.copy(); np.maximum.at(gm, ia[:, 0], gk[ia[:, 1]]); gk = gm
    for _ in range(16): gk = 0.4 * gk + 0.6 * ort(gk)
    Y = X + N * (gk + 0.03)[:, None]
    for _ in range(3): Y = np.c_[tuple(0.5 * Y[:, k] + 0.5 * ort(Y[:, k]) for k in range(3))]
    yg = np.where(z > 0.30, ss(0.02, 0.26, ax) * ss(1.20, 0.94, ax - 0.10 * ss(4, 6, y) - 0.20 * om(y)) * ss(2.30, 2.62, y), ss(4.66, 5.02, y) * ss(1.52, 1.24, ax + 0.02 * om(y))) * ss(tp(ax) + 0.22, tp(ax) - 0.20, y)
    for _ in range(5): yg = 0.4 * yg + 0.6 * ort(yg)
    kg = ss(1.92, 2.06, y) * ss(2.50, 2.36, y)
    for _ in range(2): kg = 0.5 * kg + 0.5 * ort(kg)
    N2 = dikler(Y, T); sis = np.clip((yg - 0.10) / 0.80, 0, 1); kab = 0.36 * np.sqrt(sis * (2 - sis)) * (0.88 + 0.12 * np.cos(np.clip((ax - 0.62) / 0.5, -1, 1) * 1.4)) * (1 - 0.45 * om(y)); dis = np.maximum(kab - 0.14 * (1 - ss(0.0, 0.22, yg)), 0.10 * kg - 0.05); mk = np.maximum(ss(0.0, 0.30, yg), ss(0.05, 0.45, kg)); Z = Y + N2 * dis[:, None] - N * ((gk + 0.10) * (1 - mk))[:, None]; P.X = Z; tut = (yg > 0.012) | (kg > 0.05); yel = yg; P0 = P.F; P.F = [f for f in P0 if any(tut[i] for i in f)]; P.G = np.tile(0.0, P.G.shape) + P.G
    # doku: önden ve arkadan izdüşüm, iki yan yana kare
    W, H = 640, 420; yl = (1.9, ust + 1.4); xl = (-1.75, 1.75); uv = np.zeros((len(Z) * 2, 2)); uv[:len(Z)] = np.c_[(x - xl[0]) / (xl[1] - xl[0]) * 0.5, (y - yl[0]) / (yl[1] - yl[0])]; uv[len(Z):] = np.c_[(x - xl[0]) / (xl[1] - xl[0]) * 0.5 + 0.5, (y - yl[0]) / (yl[1] - yl[0])]; P.uv = uv; P.U = [[i + (0 if np.mean(X[f, 2]) > 0.30 else len(Z)) for i in f] for f in P.F]
    XX = (np.arange(W) + 0.5) / W * 2 % 1 * (xl[1] - xl[0]) + xl[0]; YY = (1 - (np.arange(H) + 0.5) / H) * (yl[1] - yl[0]) + yl[0]; gx, gy = np.meshgrid(XX, YY); on = (np.arange(W) < W / 2)[None, :]; agx = np.abs(gx); m = np.where(on, ss(0.10, 0.20, agx) * ss(1.13, 1.03, agx - 0.10 * ss(4, 6, gy)) * ss(2.36, 2.48, gy), ss(4.74, 4.90, gy) * ss(1.45, 1.33, agx)); c = lin(hx(renk)) * (1 + 0.05 * gur(H, W, 0.8) + 0.05 * gur(H, W, 12))[..., None]; hh = 0.12 * gur(H, W, 0.8) + 0.5 * gur(H, W, 7)
    kd1 = np.minimum(np.minimum(agx - 0.16, 1.06 + 0.10 * ss(4, 6, gy) - agx), gy - 2.46); dk = np.exp(-((kd1 - 0.10) / 0.022) ** 2) * on; c = c * (1 - 0.45 * dk[..., None]); hh -= 2.2 * dk; bant = (gy > 4.55) & (gy < 4.85) & on & (m > 0.5); pet = 0.80 + 0.10 * ((np.arange(W)[None, :] // 4 + np.arange(H)[:, None] // 4) % 2); c = np.where(bant[..., None], (np.array([0.62, 0.66, 0.68]) * pet[..., None]), c); siy = np.array([0.012, 0.013, 0.015]); c = np.where((m < 0.35)[..., None], siy * (1 + 0.25 * np.sin(np.arange(H) * 1.6))[:, None, None], c); tk = on & (agx < 0.24) & (np.abs(gy - 2.21) < 0.13); c = np.where(tk[..., None], np.array([0.05, 0.052, 0.056]), c); hh += 3 * tk; du = on & (np.abs(gx - 0.62) < 0.035) & (gy < 3.0) & (gy > 2.5); c = np.where(du[..., None], lin(hx('#e8c21a')), c)
    P.renk = srg(np.clip(c, 0, 1)).astype(np.float32); P.dik = dik_yap(hh.astype(np.float32), 0.8); P.tur = 9; P.yog = 1.0; return P

def sadelestir(P, hedef, uvli=True):      # üçgen sayısını indirir; uv dikişlerini korur. Sonuç: köşe başına tek uv
    import cizdir
    a, b, t = cizdir.acil(P.X, P.F, P.U, P.uv); T3 = np.array([[f[0], f[1], f[2]] for f in P.F] + [[f[0], f[2], f[3]] for f in P.F if len(f) == 4]); N = dikler(P.X, T3)[a]; X = P.X[a]; uv = P.uv[b]; G = P.G[a]
    if len(t) > hedef * 1.12:
        with tempfile.TemporaryDirectory() as d:
            olc = max(np.ptp(X, axis=0)); A5 = np.c_[uv, N].astype('<f4'); open(d + '/a', 'wb').write(np.array([len(X), len(t), hedef, 5], '<u4').tobytes() + (X / olc).astype('<f4').tobytes() + A5.tobytes() + t.astype('<u4').tobytes() + bytes(len(X))); r = subprocess.run(['node', os.path.join(BU, 'sade.mjs'), d + '/a', d + '/b'], capture_output=True, text=True); assert r.returncode == 0, r.stderr[-400:]; t = np.frombuffer(open(d + '/b', 'rb').read(), '<u4').reshape(-1, 3)
        k = np.unique(t); m = np.zeros(len(X), int); m[k] = np.arange(len(k)); t = m[t]; X, N, uv, G = X[k], N[k], uv[k], G[k]
    P.X, P.N, P.uv, P.G, P.T = X, N, uv, G, t; P.F = [list(q) for q in t]; P.U = [list(q) for q in t]; return P
