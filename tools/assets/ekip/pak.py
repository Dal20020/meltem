# MakeHuman varlıkları (CC0): paket okuma, gövde biçimi, giysi oturtma, alt bölme
import gzip, struct, json, os, sys
import numpy as np
A = os.environ['ARA3D_DATA']; MH = os.environ['MAKEHUMAN_DATA']      # npm ara3d-data 1.4.0 paketinin assets/ klasörü; MakeHuman deposunun makehuman/data/ klasörü (ikisi de / ile biter)
def oku(f):
    b = gzip.decompress(open(A + f, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); o = 8 + n; D = {'meta': h['meta']}; T = {'Uint32Array': '<u4', 'Uint8Array': 'u1', 'Float32Array': '<f4', 'Uint16Array': '<u2', 'Int32Array': '<i4'}
    for a in h['arrays']: D[a['name']] = np.frombuffer(b, T[a['type']], a['length'], o + a['offset']).copy()
    return D
def hedef(V, ad, k=1.0):
    for l in open(os.path.join(MH, 'targets', ad + '.target')):
        if l[0] == '#' or not l.strip(): continue
        a = l.split(); V[int(a[0])] += k * np.array([float(a[1]), float(a[2]), float(a[3])])
def govde(cins='male', yas='young', ek=()):
    B = oku('base.pack'); V = B['positions'].reshape(-1, 3).astype(float); hedef(V, f'macrodetails/caucasian-{cins}-{yas}'); hedef(V, f'macrodetails/universal-{cins}-{yas}-averagemuscle-averageweight')
    for ad, k in ek: hedef(V, ad, k)
    return B, V
def otur(P, V):
    m = P['meta']; r = P['refs'].reshape(-1, 3); w = P['weights'].reshape(-1, 3); o = P['offsets'].reshape(-1, 3); s = np.array([abs(V[a, i] - V[b, i]) / d for i, (a, b, d) in enumerate(m['scale'])]); return (V[r] * w[:, :, None]).sum(1) + o * s, r, w
def yuzler(P):
    n = P['faceSizes'] if 'faceSizes' in P else np.full(len(P['faceVerts']) // 4, 4); i = 0; F = []; U = []
    for k in n: k = int(k) if k in (3, 4) else 4; F.append(P['faceVerts'][i:i + k].tolist()); U.append(P['faceUVs'][i:i + k].tolist()); i += k
    return F, U, P['uvs'].reshape(-1, 2)
