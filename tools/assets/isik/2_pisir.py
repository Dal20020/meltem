# 2/3: teknenin ışık hacmi: her noktadan her yöne ışın atılır; göğü ve denizi ne kadar gördüğü (ortalama + yön) 3B ızgaraya yazılır.
import os, sys, time, numpy as np      # pip install embreex trimesh
CIK = os.environ.get('ISIK_ARA', '/tmp/isik')
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
NX, NY, NZ = 48, 32, 128; X0, Y0, Z0, SX, SY, SZ = -1.4, -0.16, -4.1, 2.8, 1.76, 7.7
def fib(n):
    i = np.arange(n) + 0.5; ph = np.pi * (1 + 5 ** 0.5) * i; y = 1 - 2 * i / n; r = np.sqrt(1 - y * y); return np.stack([np.cos(ph) * r, y, np.sin(ph) * r], 1).astype(np.float32)
def pisir(id, N=192):
    t0 = time.time(); d = np.load(f'{CIK}/{id}.npz'); T, A, k = d['T'].astype(np.float32), d['A'], d['k'].astype(np.float32)
    ok = (T[:, :, 1].max(1) < 1.75) & (np.abs(T[:, :, 0]).max(1) < 1.45); T, A, C = T[ok], A[ok], d['C'][ok] > 0.5; M = (T * k).astype(np.float32); A = A[~C]
    hep = rtcs.EmbreeScene(); TriangleMesh(hep, M); sc = rtcs.EmbreeScene(); TriangleMesh(sc, M[~C])
    gx = X0 + (np.arange(NX) + 0.5) / NX * SX; gy = Y0 + (np.arange(NY) + 0.5) / NY * SY; gz = Z0 + (np.arange(NZ) + 0.5) / NZ * SZ
    P = np.stack(np.meshgrid(gz, gy, gx, indexing='ij'), -1)[..., ::-1].reshape(-1, 3).astype(np.float32); Pm = (P * k).astype(np.float32)      # sıra: z, y, x
    # dışarıdan ulaşılabilen hücreler (katı cismin içi elenir)
    acik = {}
    idx = np.arange(NX * NY * NZ).reshape(NZ, NY, NX)
    for ax, (a, b) in enumerate([(idx[:-1], idx[1:]), (idx[:, :-1], idx[:, 1:]), (idx[:, :, :-1], idx[:, :, 1:])]):
        a, b = a.ravel(), b.ravel(); D = Pm[b] - Pm[a]; L = np.linalg.norm(D, axis=1); r = hep.run(Pm[a].copy(), (D / L[:, None]).astype(np.float32), (L * 1.0).astype(np.float32), query='OCCLUDED'); acik[ax] = (np.asarray(r) < 0).reshape([(NZ - 1, NY, NX), (NZ, NY - 1, NX), (NZ, NY, NX - 1)][ax])
    g = np.zeros((NZ, NY, NX), bool); g[:, -1] = True; g[0] = g[-1] = True; g[:, :, 0] = g[:, :, -1] = True
    while True:
        h = g.copy(); h[1:] |= h[:-1] & acik[0]; h[:-1] |= h[1:] & acik[0]; h[:, 1:] |= h[:, :-1] & acik[1]; h[:, :-1] |= h[:, 1:] & acik[1]; h[:, :, 1:] |= h[:, :, :-1] & acik[2]; h[:, :, :-1] |= h[:, :, 1:] & acik[2]
        if (h == g).all(): break
        g = h
    val = np.where(g.ravel())[0]; F = fib(N); c0 = np.zeros(len(val), np.float32); c1 = np.zeros((len(val), 3), np.float32); ren = np.zeros(3); rn = 0
    rng = np.random.default_rng(3); B = 6000
    for s in range(0, len(val), B):
        v = val[s:s + B]; n = len(v); a = rng.random(n) * 2 * np.pi; ca, sa = np.cos(a), np.sin(a); D = np.empty((n, N, 3), np.float32); D[..., 0] = F[None, :, 0] * ca[:, None] + F[None, :, 2] * sa[:, None]; D[..., 1] = F[None, :, 1]; D[..., 2] = -F[None, :, 0] * sa[:, None] + F[None, :, 2] * ca[:, None]
        O = np.repeat(Pm[v], N, 0); r = np.asarray(sc.run(O, D.reshape(-1, 3).copy(), query='INTERSECT')).reshape(n, N); V = (r < 0).astype(np.float32); c0[s:s + n] = V.mean(1); c1[s:s + n] = 3 * (V[..., None] * D).mean(1); q = r[r >= 0]; ren += A[q].sum(0); rn += len(q)
    # kapalı iç hacim: camlar da kapalı sayılınca dışarıyı neredeyse hiç görmeyen hücre (oraya dışarıdan karanlık ya da aydınlık sızmasın)
    F6 = fib(96); ch = np.zeros(len(val), np.float32)
    for s in range(0, len(val), B):
        v = val[s:s + B]; n = len(v); O = np.repeat(Pm[v], 96, 0); ch[s:s + n] = (np.asarray(hep.run(O, np.tile(F6, (n, 1)).copy(), query='OCCLUDED')).reshape(n, 96) < 0).mean(1)
    # taban düzeltme: 192 yönün kendi ortalaması sıfır sayılır
    out = np.full((NX * NY * NZ, 4), np.nan, np.float32); out[val, 0] = c0; out[val, 1:] = c1; out[val[(c0 < 0.085) | (ch < 0.10)]] = np.nan      # kapalı iç hacim: dışarıya karanlık sızmasın
    # katının içi: en yakın dolu hücrelerden taşır
    bos = np.isnan(out[:, 0]).mean(); gec = (~np.isnan(out[:, 0])).reshape(NZ, NY, NX); V = out.reshape(NZ, NY, NX, 4); dolu = ~np.isnan(V[..., 0]); V[~dolu] = 0
    for it in range(40):
        if dolu.all(): break
        S = np.zeros_like(V); W = np.zeros(V.shape[:3], np.float32)
        for ax in range(3):
            for sg in (1, -1):
                Vr = np.roll(V, sg, ax); dr = np.roll(dolu, sg, ax).copy(); sl = [slice(None)] * 3; sl[ax] = 0 if sg == 1 else -1; dr[tuple(sl)] = False; S += Vr * dr[..., None]; W += dr
        yeni = (~dolu) & (W > 0); V[yeni] = S[yeni] / W[yeni][:, None]; dolu |= yeni
    print(id, 'üçgen', len(T), 'dolu %.2f' % (1 - bos), 'ort renk', (ren / max(rn, 1)).round(2), 'süre %.0f' % (time.time() - t0), flush=True); return V, ren / max(rn, 1), gec
if __name__ == '__main__':
    for id in sys.argv[1].split(','):
        V, r, g = pisir(id); np.savez(f'{CIK}/{id}_isik.npz', V=V, renk=r, g=g)
