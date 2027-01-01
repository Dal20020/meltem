# Rıhtımdaki insanlar: ekibin dört kişisi (yaz kılığı, seyrek ağ) dört duruşta bükülür ve assets/halk.bin'e yazılır. python3 halk.py ekip_uz.bin ekip_yaz_renk.webp çıkış.bin [önizleme]
import json, struct, sys
import numpy as np
from PIL import Image
d = open(sys.argv[1], 'rb').read(); hn = struct.unpack('<I', d[:4])[0]; H = json.loads(d[4:4 + hn]); B = d[4 + hn:]; IM = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(np.float32) / 255; KEM = H['kemik']
UST = dict(bel='kok', sirt='bel', gogus='sirt', boyun='gogus', bas='boyun', omuzL='gogus', kolL='omuzL', onkolL='kolL', elL='onkolL', omuzR='gogus', kolR='omuzR', onkolR='kolR', elR='onkolR', uylukL='kok', baldirL='uylukL', ayakL='baldirL', uylukR='kok', baldirR='uylukR', ayakR='baldirR')
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def don(a, b):
    a = a / np.linalg.norm(a); b = np.array(b, float); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def eks(ax, der): a = np.radians(der); c, s = np.cos(a), np.sin(a); return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]
# duruşlar: uzuvların gittiği yön (x + sol yan, y yukarı, z ön), gövdenin dönmesi
POZ = {
    'dur': dict(kolL=(0.17, -1, -0.02), onkolL=(0.07, -1, 0.20), kolR=(-0.17, -1, 0.03), onkolR=(-0.05, -1, 0.26), uylukL=(0.05, -1, 0.0), baldirL=(0.05, -1, -0.03), uylukR=(-0.16, -1, 0.10), baldirR=(-0.06, -1, -0.10), don=dict(bas=eks('y', 14) @ eks('x', 3)), x=0.02),
    'dur2': dict(kolL=(0.52, -0.80, -0.22), onkolL=(-0.62, -0.50, 0.58), kolR=(-0.15, -1, 0.10), onkolR=(0.18, -0.10, 1.0), uylukL=(0.13, -1, 0.05), baldirL=(0.07, -1, -0.07), uylukR=(-0.06, -1, 0.0), baldirR=(-0.06, -1, -0.03), don=dict(bas=eks('y', -10) @ eks('x', 16), gogus=eks('y', -5)), x=-0.02),
    'yuru': dict(kolL=(0.15, -1, 0.06), onkolL=(0.02, -1, 0.34), kolR=(-0.15, -1, 0.06), onkolR=(-0.02, -1, 0.34), uylukL=(0.03, -1, 0.02), baldirL=(0.02, -1, -0.05), uylukR=(-0.03, -1, 0.02), baldirR=(-0.02, -1, -0.05), don=dict(gogus=eks('x', 3)), x=0.0),
    'otur': dict(kolL=(0.22, -1, 0.34), onkolL=(-0.28, -0.12, 1), kolR=(-0.22, -1, 0.30), onkolR=(0.34, 0.10, 1), uylukL=(0.20, -0.03, 1), baldirL=(0.05, -1, -0.06), uylukR=(-0.22, -0.03, 1), baldirR=(-0.03, -1, 0.06), don=dict(bel=eks('x', -5), bas=eks('y', 12)), x=0.0, otur=0.545),
}
BAS = {'kisi': [], 'poz': list(POZ)}; C = b''
def koy(a):
    global C
    C += b'\0' * (-len(C) % 4); o = len(C); C += a.tobytes(); return o
ONZ = []
for k in H['kisi']:
    q = k['kilik']['yaz']; n = q['n']; of = q['of']; ui, un = q['uz'][-1] if isinstance(q['uz'][0], list) else q['uz']
    P = np.frombuffer(B, '<u2', n * 3, of[0]).reshape(-1, 3) / 65535 * (np.array(q['mx']) - q['mn']) + q['mn']; NB = np.frombuffer(B, 'i1', n * 4, of[1]).reshape(-1, 4); UV = np.frombuffer(B, '<u2', n * 2, of[2]).reshape(-1, 2); J = np.frombuffer(B, 'u1', n * 4, of[3]).reshape(-1, 4); W = np.frombuffer(B, 'u1', n * 4, of[4]).reshape(-1, 4) / 255.0; T = np.frombuffer(B, '<u2', un * 3, ui).astype(int)
    kul = np.unique(T); yeni = np.full(n, -1); yeni[kul] = np.arange(len(kul)); T = yeni[T]; P, N, TU, UV, J, W = P[kul], NB[kul, :3] / 127.0, NB[kul, 3], UV[kul], J[kul], W[kul]; W = W / W.sum(1, keepdims=True)
    hh, ww = IM.shape[:2]; c = lin(IM[np.clip((UV[:, 1] / 65535 * hh).astype(int), 0, hh - 1), np.clip((UV[:, 0] / 65535 * ww).astype(int), 0, ww - 1)]); L = c @ [0.2126, 0.7152, 0.0722]
    # üst giysi mi alt giysi mi: dokudaki renk ve boy
    ks = TU == 0; y = P[:, 1] / k['eklem']['bas'][1][1]; r_b = c[:, 0] - c[:, 2]
    ust = {'kaptan': (L > 0.45) | (y > 0.60), 'kadin': (L > 0.30) | (y > 0.60), 'genc': (r_b > 0.03) | (y > 0.60), 'adam': (r_b < 0.02) | (y > 0.60)}[k['ad']] & (y > 0.47); mu, ma = ks & ust, ks & ~ust; oU, oA = float(np.median(L[mu])), float(np.median(L[ma]))
    gy = np.zeros(len(P), np.uint8); gy[mu] = 128; gy[ma] = 255; gy[TU == 5] = 64      # 64: şapka
    ruz = np.select([ks | (TU == 5) | (TU == 6), (TU == 1) | (TU == 2), (TU == 3) | (TU == 7)], [0.46, 0.27, 0.05], 0.30); oS = float(np.median(L[TU == 5])) if (TU == 5).any() else 0.5; lu = np.select([mu, ma, TU == 5], [oU, oA, oS], 0.0); ren = np.c_[gy, np.round(np.sqrt(lu) * 255).astype(np.uint8), np.zeros(len(P), np.uint8), np.round(ruz * 255).astype(np.uint8)].astype(np.uint8)
    kisi = {'ad': k['ad'], 'n': len(P), 'ucgen': len(T) // 3, 'lum': [round(oU, 4), round(oA, 4)], 'I': koy(T.astype('<u2')), 'U': koy(UV.astype('<u2')), 'R': koy(ren), 'poz': {}}; E = {a: [np.array(v) for v in k['eklem'][a]] for a in KEM}
    for pa, pz in POZ.items():
        R, O = {}, {}; dy = 0.0
        if 'otur' in pz: dy = pz['otur'] * k['eklem']['bas'][1][1] / 1.77 - E['uylukL'][0][1]
        for a in KEM:
            u = UST.get(a); p0 = E[a][0]
            if u is None: R[a], O[a] = np.eye(3), p0 + [pz['x'], dy, 0]
            else: O[a] = O[u] + R[u] @ (p0 - E[u][0]); R[a] = don(E[a][1] - E[a][0], pz[a]) if a in pz else np.eye(3) if a.startswith('ayak') else R[u]
            if a in pz['don']: R[a] = R[a] @ pz['don'][a]
        X = np.zeros_like(P); M = np.zeros_like(N)
        for s in range(4):
            for bi, a in enumerate(KEM):
                m = J[:, s] == bi
                if m.any(): X[m] += W[m, s:s + 1] * ((P[m] - E[a][0]) @ R[a].T + O[a]); M[m] += W[m, s:s + 1] * (N[m] @ R[a].T)
        M /= np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9); X[:, 1] -= np.percentile(X[:, 1], 0.2); mn, mx = X.min(0), X.max(0)
        kisi['poz'][pa] = {'mn': mn.round(4).tolist(), 'mx': mx.round(4).tolist(), 'P': koy(np.round((X - mn) / (mx - mn) * 65535).astype('<u2')), 'N': koy(np.c_[np.round(M * 127), np.zeros(len(M))].astype('i1'))}; ONZ.append((k['ad'] + ' ' + pa, X, M, UV / 65535, T.reshape(-1, 3)))
    BAS['kisi'].append(kisi); print(k['ad'], len(P), 'köşe', len(T) // 3, 'üçgen', 'üst/alt ortanca', round(oU, 3), round(oA, 3))
h = json.dumps(BAS, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(sys.argv[3], 'wb').write(struct.pack('<I', len(h)) + h + C); print(round((len(h) + len(C)) / 1024), 'KB')
if len(sys.argv) > 4:
    import cizdir, os, tempfile
    png = '/tmp/halk_doku.png'; Image.open(sys.argv[2]).convert('RGBA').save(png); cizdir.ciz([(a, [{'p': X, 'uv': np.c_[U[:, 0], 1 - U[:, 1]], 't': T, 'n': N, 'doku': png, 'nor': None, 'alfa': 0, 'r': 0.8}]) for a, X, N, U, T in ONZ], sys.argv[4], (0.5, 2.7), (0, 1.86), 190, 440)
