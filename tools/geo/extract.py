#!/usr/bin/env python3
"""GSHHG tam çözünürlüklü kıyı çizgisinden (Wessel & Smith; LGPL) Saronik Körfezi'ni keser.

Veri kaynağı: PyPI'daki basemap-data-hires paketinin gshhs_f.dat / gshhsmeta_f.dat dosyaları.
Kullanım: python3 -I extract.py <gshhs_f.dat> <gshhsmeta_f.dat> <çıktı.json>
Çıktı: kesilmiş kara çokgenleri (enlem/boylam). Sonraki adım (build.py) bunları yerel metreye çevirip paketler.

Anakara çokgeni (Avrasya) bir milyondan çok köşelidir; önce halkalar dikdörtgene hızlıca kırpılır
(Sutherland-Hodgman), sonra küçülmüş sonuç shapely ile temizlenir.
"""
import json, sys
import numpy as np
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from shapely.validation import make_valid

BBOX = (22.80, 37.05, 24.20, 38.15)      # batı, güney, doğu, kuzey (kesim payıyla; oyun alanı build.py'de daralır)

def clip_ring(a, bbox):
    """Kapalı halkayı (N×2) dikdörtgene kırpar; sonuç kapalı halka ya da boş."""
    w, s, e, n = bbox
    for axis, lim, keep_greater in ((0, w, True), (0, e, False), (1, s, True), (1, n, False)):
        if len(a) < 3: return a[:0]
        if not np.array_equal(a[0], a[-1]): a = np.vstack([a, a[:1]])
        v = a[:, axis]
        inside = v >= lim if keep_greater else v <= lim
        p, q = a[:-1], a[1:]
        ip, iq = inside[:-1], inside[1:]
        cross = ip != iq
        t = np.zeros(len(p)); d = (q[:, axis] - p[:, axis])
        t[cross] = (lim - p[cross, axis]) / d[cross]
        inter = p + (q - p) * t[:, None]
        inter[:, axis] = lim
        k = cross.astype(np.int64) + iq.astype(np.int64)      # her kenar için çıktı: (varsa) kesişim, (q içerideyse) q
        idx = np.cumsum(k) - k
        out = np.empty((int(k.sum()), 2))
        ci = np.nonzero(cross)[0]; out[idx[ci]] = inter[ci]
        qi = np.nonzero(iq)[0]; out[idx[qi] + cross[qi]] = q[qi]
        a = out
    if len(a) >= 3 and not np.array_equal(a[0], a[-1]): a = np.vstack([a, a[:1]])
    return a

def main(dat, meta, dst):
    raw = open(dat, 'rb')
    clip = box(*BBOX)
    land, lakes = [], []
    for line in open(meta):
        p = line.split()
        typ, npts, south, north, off, cnt = int(p[0]), int(p[2]), float(p[3]), float(p[4]), int(p[5]), int(p[6])
        if north < BBOX[1] or south > BBOX[3]: continue
        raw.seek(off)
        a = np.frombuffer(raw.read(cnt), dtype='<f4').reshape(-1, 2).astype(np.float64)
        if a[:, 0].max() < BBOX[0] or a[:, 0].min() > BBOX[2]: continue
        r = clip_ring(a, BBOX)
        if len(r) < 4: continue
        g = Polygon(r)
        if not g.is_valid: g = make_valid(g)
        g = g.intersection(clip)
        if g.is_empty: continue
        (land if typ in (1, 3) else lakes).append(g)
    u = unary_union(land)
    if lakes: u = u.difference(unary_union(lakes))
    geoms = [u] if u.geom_type == 'Polygon' else [g for g in u.geoms if g.geom_type == 'Polygon']
    out = []
    for g in geoms:
        if g.area <= 0: continue
        out.append({'outer': [[round(x, 6), round(y, 6)] for x, y in g.exterior.coords],
                    'holes': [[[round(x, 6), round(y, 6)] for x, y in h.coords] for h in g.interiors]})
    out.sort(key=lambda d: -len(d['outer']))
    with open(dst, 'w') as f:
        json.dump({'bbox': BBOX, 'source': 'GSHHG full resolution (Wessel & Smith), LGPL', 'polys': out}, f)
    print('kara çokgeni:', len(out), 'göl:', len(lakes), 'köşe:', sum(len(d['outer']) + sum(len(h) for h in d['holes']) for d in out), file=sys.stderr)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3])
