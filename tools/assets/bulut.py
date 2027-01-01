# Bulut gürültüsü: döşenebilir iki hacim (96³ taban: Perlin-Worley yumruları; 48³ ayrıntı: karnabahar kıvrımı) tek gri WebP atlasına basılır.
# Kullanım: python3 bulut.py ÇIKTI.webp [önizleme.png]
import sys
import numpy as np
from scipy.spatial import cKDTree
from PIL import Image


def izgara(S):
    a = (np.arange(S, dtype=np.float32) + 0.5) / S
    z, y, x = np.meshgrid(a, a, a, indexing='ij')
    return np.stack([x, y, z], -1).reshape(-1, 3)


def worley(P, n, tohum):
    r = np.random.default_rng(tohum); g = np.stack(np.meshgrid(*[np.arange(n)] * 3, indexing='ij'), -1).reshape(-1, 3)
    pts = (g + r.random((n ** 3, 3))) / n
    d, _ = cKDTree(pts % 1.0, boxsize=1.0).query(P, k=1)
    return (1.0 - np.clip(d * n / 1.05, 0, 1)).astype(np.float32)


def perlin(P, n, tohum):
    r = np.random.default_rng(tohum); v = r.normal(size=(n, n, n, 3)); v /= np.linalg.norm(v, axis=-1, keepdims=True)
    q = P * n; i = np.floor(q).astype(int); f = q - i; u = f * f * f * (f * (f * 6 - 15) + 10); out = np.zeros(len(P), np.float32)
    for c in range(8):
        o = np.array([c & 1, (c >> 1) & 1, (c >> 2) & 1]); k = (i + o) % n; g = v[k[:, 2], k[:, 1], k[:, 0]]
        w = np.prod(np.where(o, u, 1 - u), axis=1); out += (w * np.sum(g * (f - o), axis=1)).astype(np.float32)
    return out


def olcek(a, lo=0.5, hi=99.5):
    p, q = np.percentile(a, [lo, hi]); return np.clip((a - p) / (q - p), 0, 1)


def taban(S=96):
    P = izgara(S)
    pf = sum(w * perlin(P, n, 11 + n) for n, w in ((4, 1.0), (8, 0.5), (16, 0.25))); pf = olcek(pf)
    wf = 0.625 * worley(P, 5, 3) + 0.25 * worley(P, 10, 4) + 0.125 * worley(P, 20, 5); wf = olcek(wf)
    pw = wf + pf * (1.0 - wf)                       # Perlin, Worley'in üstüne taşınır: bağlantılı ama yumrulu
    ince = olcek(0.625 * worley(P, 8, 6) + 0.25 * worley(P, 16, 7) + 0.125 * worley(P, 28, 8))
    b = (pw - (1.0 - ince) * 0.62) / (1.0 - (1.0 - ince) * 0.62)
    return olcek(b).reshape(S, S, S)


def ayrinti(S=48):
    P = izgara(S); return olcek(0.55 * worley(P, 4, 21) + 0.30 * worley(P, 8, 22) + 0.15 * worley(P, 15, 23)).reshape(S, S, S)


if __name__ == '__main__':
    a, b = taban(), ayrinti(); W = 12 * 96; im = np.zeros((8 * 96 + 2 * 48, W), np.uint8)
    for k in range(96): y, x = divmod(k, 12); im[y * 96:y * 96 + 96, x * 96:x * 96 + 96] = np.round(a[k] * 255)
    for k in range(48): y, x = divmod(k, 24); im[768 + y * 48:768 + y * 48 + 48, x * 48:x * 48 + 48] = np.round(b[k] * 255)
    Image.fromarray(im).convert('RGB').save(sys.argv[1], quality=82, method=6)
    print('taban ort %.3f  ayrıntı ort %.3f' % (a.mean(), b.mean()))
    if len(sys.argv) > 2: Image.fromarray(im).save(sys.argv[2])
