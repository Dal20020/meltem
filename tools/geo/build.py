#!/usr/bin/env python3
"""Saronik haritasını oyun için paketler: js/geodata.js

Kullanım: python3 -I build.py <saronic_raw.json> <çıktı js/geodata.js> [önizleme klasörü]

Adımlar
  1. Kıyı çokgenlerini (enlem/boylam) yerel enine Merkator metresine çevirir (x doğu, z güney; merkez 37.65°K 23.50°D).
  2. Kaynak veri yaklaşık 250 m'lik basamaklı bir ızgaradan gelir; 20 m'lik rasterde yumuşatılıp
     yeniden çevrelenir. Yumuşatmada küçük ölçekli girinti çıkıntı (±25 m) eklenir; bunlar ölçüm değil, görünüm içindir.
  3. Yer adlarını, zirveleri ve yerleşimleri yerel metreye çevirir; limanlar için denizde yaklaşma noktası bulur.
"""
import base64, json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage
import contourpy
from shapely.geometry import Polygon
from places import PLACES, PEAKS, TOWNS, CUTS, VEG, VEG_BASE

LAT0, LON0 = 37.65, 23.50
HALF = 56000.0            # oyun alanı yarı kenarı (m)
CN = -4000.0              # alan merkezinin kuzey koordinatı (m)
X0, Z0, SIZE = -HALF, -(CN + HALF), 2 * HALF      # oyun koordinatı: x doğu, z güney
RES = 20.0                # çalışma rasteri (m)
Q = 2.0                   # köşe nicemleme adımı (m)
TM = Transformer.from_crs('EPSG:4326', f'+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=WGS84', always_xy=True)

def to_local(lon, lat):
    e, n = TM.transform(np.asarray(lon, dtype=np.float64), np.asarray(lat, dtype=np.float64))
    return e, -n

def fbm(shape, rng, scales, gains):
    out = np.zeros(shape, dtype=np.float32)
    for sc, g in zip(scales, gains):
        n = max(4, int(math.ceil(shape[0] * RES / sc)) + 3)
        a = rng.standard_normal((n, n)).astype(np.float32)
        z = ndimage.zoom(a, (shape[0] / (n - 3), shape[1] / (n - 3)), order=3)[:shape[0], :shape[1]]
        out += g * z / max(1e-6, float(z.std()))
    return out

def main(src, dst, prev=None):
    raw = json.load(open(src))
    W = int(round(SIZE / RES))
    big = Image.new('L', (W, W), 0); small = Image.new('L', (W, W), 0)
    db, ds = ImageDraw.Draw(big), ImageDraw.Draw(small)
    for p in raw['polys']:
        o = np.asarray(p['outer']); x, z = to_local(o[:, 0], o[:, 1])
        pts = list(zip(((x - X0) / RES).tolist(), ((z - Z0) / RES).tolist()))
        area = Polygon(list(zip(x, z))).area
        d = db if area > 0.6e6 else ds
        d.polygon(pts, fill=255)
        for h in p['holes']:
            hh = np.asarray(h); hx, hz = to_local(hh[:, 0], hh[:, 1])
            d.polygon(list(zip(((hx - X0) / RES).tolist(), ((hz - Z0) / RES).tolist())), fill=0)
    fb = ndimage.gaussian_filter(np.asarray(big, dtype=np.float32) / 255, 105 / RES)
    fs = ndimage.gaussian_filter(np.asarray(small, dtype=np.float32) / 255, 50 / RES)
    rng = np.random.default_rng(20261230)
    f = np.maximum(fb, fs * 1.12) + 0.10 * fbm((W, W), rng, (1100, 520, 240, 120), (0.55, 0.45, 0.32, 0.2))
    del fb, fs
    # elle açılan liman ağızları ve havuzları
    cut = Image.new('L', (W, W), 0); dc = ImageDraw.Draw(cut)
    P = lambda x, z: ((x - X0) / RES, (z - Z0) / RES)
    for c in CUTS:
        if c[0] == 'kanal':
            (ax_, az_), (bx_, bz_), w = P(c[1], c[2]), P(c[3], c[4]), c[5] / RES
            dc.line([(ax_, az_), (bx_, bz_)], fill=255, width=max(1, int(round(w))))
            for q in ((ax_, az_), (bx_, bz_)): dc.ellipse([q[0] - w / 2, q[1] - w / 2, q[0] + w / 2, q[1] + w / 2], fill=255)
        else:
            (cx_, cz_), r = P(c[1], c[2]), c[3] / RES
            dc.ellipse([cx_ - r, cz_ - r, cx_ + r, cz_ + r], fill=255)
    cm = ndimage.gaussian_filter(np.asarray(cut, dtype=np.float32) / 255, 18 / RES)
    f = f * (1 - cm) + 0.02 * cm
    del cm
    land = f >= 0.5
    print('kara oranı: %.1f%%' % (100 * land.mean()), file=sys.stderr)

    # çevreleme
    ax = X0 + (np.arange(W) + 0.5) * RES
    az = Z0 + (np.arange(W) + 0.5) * RES
    cg = contourpy.contour_generator(x=ax, y=az, z=f, fill_type=contourpy.FillType.OuterOffset)
    polys, offs = cg.filled(0.5, 99.0)
    rings, counts = [], []
    nv = 0
    out_polys = []
    for pts, off in zip(polys, offs):
        parts = [pts[off[i]:off[i + 1]] for i in range(len(off) - 1)]
        pg = Polygon(parts[0], [h for h in parts[1:] if len(h) >= 4])
        if not pg.is_valid: pg = pg.buffer(0)
        if pg.is_empty or pg.area < 2500: continue
        pg = pg.simplify(5.0, preserve_topology=True)
        gs = [pg] if pg.geom_type == 'Polygon' else list(pg.geoms)
        for g in gs:
            if g.area < 2500: continue
            holes = [h for h in g.interiors if Polygon(h).area >= 20000]
            out_polys.append(Polygon(g.exterior, holes))
    out_polys.sort(key=lambda g: -g.area)
    data = []
    for g in out_polys:
        for k, ring in enumerate([g.exterior] + list(g.interiors)):
            c = np.asarray(ring.coords)[:-1]
            q = np.round(c / Q).astype(np.int32)
            keep = np.ones(len(q), dtype=bool); keep[1:] = np.any(q[1:] != q[:-1], axis=1)      # nicemlemede çakışan ardışık köşeler
            q = q[keep]
            if len(q) < 3: continue
            assert np.abs(q).max() < 32767
            counts.append(len(q) if k == 0 else -len(q)); data.append(q.astype('<i2')); nv += len(q)
    blob = np.concatenate(data).tobytes()
    print('çokgen: %d, halka: %d, köşe: %d, veri: %.0f KB' % (len(out_polys), len(counts), nv, len(blob) / 1024), file=sys.stderr)

    # kıyıya işaretli uzaklık (m): denizde +, karada −
    dsea = ndimage.distance_transform_edt(~land) * RES
    dland = ndimage.distance_transform_edt(land) * RES
    sd = (dsea - dland).astype(np.float32)
    def cell(x, z): return int(np.clip((z - Z0) / RES, 0, W - 1)), int(np.clip((x - X0) / RES, 0, W - 1))

    places = []
    for name, lat, lon, kind, rank, dest in PLACES:
        x, z = to_local(lon, lat); x, z = float(x), float(z)
        j, i = cell(x, z)
        rec = {'ad': name, 'x': round(x), 'z': round(z), 'tur': kind, 'onem': rank, 'lat': lat, 'lon': lon}
        if dest:
            # yaklaşma noktası: kıyıdan en az 220 m açıkta, yere en yakın deniz hücresi
            R = int(3500 / RES)
            j0, j1, i0, i1 = max(0, j - R), min(W, j + R + 1), max(0, i - R), min(W, i + R + 1)
            sub = sd[j0:j1, i0:i1]
            jj, ii = np.mgrid[j0:j1, i0:i1]
            d2 = ((jj - j) ** 2 + (ii - i) ** 2).astype(np.float64)
            d2[sub < 220] = 1e18
            k = int(np.argmin(d2)); bj, bi = np.unravel_index(k, d2.shape)
            if d2[bj, bi] < 1e17:
                rec['hx'] = round(X0 + (i0 + bi + 0.5) * RES); rec['hz'] = round(Z0 + (j0 + bj + 0.5) * RES)
            else: print('  yaklaşma noktası yok:', name, file=sys.stderr)
        places.append(rec)
        print('  %-18s x=%7.0f z=%7.0f kıyıya %6.0f m%s' % (name, x, z, sd[j, i], ('  → yaklaşma %d,%d (%.0f m)' % (rec['hx'], rec['hz'], math.hypot(rec['hx'] - x, rec['hz'] - z))) if 'hx' in rec else ''), file=sys.stderr)
    peaks = []
    for name, lat, lon, h, ra, rb, az_deg in PEAKS:
        x, z = to_local(lon, lat); j, i = cell(float(x), float(z))
        x, z = float(x), float(z)
        need = min(250.0, 0.35 * rb * 1000)
        if sd[j, i] > -need:
            # konum yaklaşık verildiği için zirve denize ya da kıyıya düştü: yeterince içerideki en yakın kara noktasına taşı
            R = int(2500 / RES)
            j0, j1, i0, i1 = max(0, j - R), min(W, j + R + 1), max(0, i - R), min(W, i + R + 1)
            sub = sd[j0:j1, i0:i1]; jj, ii = np.mgrid[j0:j1, i0:i1]
            dist = np.hypot(jj - j, ii - i) * RES
            ok = sub <= -need
            if not ok.any():
                near = dist <= 1200; best = float(sub[near].min()); ok = near & (sub <= best * 0.8)
            cost = np.where(ok, dist, 1e18)
            bj, bi = np.unravel_index(int(np.argmin(cost)), cost.shape)
            nx, nz = X0 + (i0 + bi + 0.5) * RES, Z0 + (j0 + bj + 0.5) * RES
            print('  zirve taşındı: %-22s %5.0f m (kıyıya %.0f → %.0f)' % (name, math.hypot(nx - x, nz - z), sd[j, i], sub[bj, bi]), file=sys.stderr)
            x, z = nx, nz
        peaks.append([round(x), round(z), h, round(ra * 1000), round(rb * 1000), az_deg])
    towns = []
    for name, lat, lon, r, dens, style in TOWNS:
        x, z = to_local(lon, lat)
        towns.append({'ad': name, 'x': round(float(x)), 'z': round(float(z)), 'r': round(r * 1000), 'yog': dens, 'bicem': style})

    veg = []
    for lat, lon, r, v in VEG:
        x, z = to_local(lon, lat); veg.append([round(float(x)), round(float(z)), round(r * 1000), v])

    # izdüşüm doğrulama noktaları (js tarafındaki dönüşüm bunlarla sınanır)
    chk = []
    for lat, lon in ((37.94, 23.624), (37.3505, 23.466), (37.2, 22.9), (38.1, 24.13), (37.65, 23.5)):
        x, z = to_local(lon, lat); chk.append([lat, lon, round(float(x), 3), round(float(z), 3)])

    geo = {'lat0': LAT0, 'lon0': LON0, 'x0': X0, 'z0': Z0, 'size': SIZE, 'q': Q,
           'kaynak': 'Kıyı çizgisi: GSHHG tam çözünürlük (Wessel & Smith, LGPL), yumuşatılmış; arazi bilinen zirvelerden üretilir',
           'halkalar': counts, 'yerler': places, 'zirveler': peaks, 'yerlesimler': towns, 'bitki': veg, 'bitkiTaban': VEG_BASE, 'kontrol': chk}
    with open(dst, 'w') as fo:
        fo.write('// Saronik Körfezi harita verisi. tools/geo/build.py üretir; elle düzenleme.\n')
        fo.write('// Kıyı çizgisi: GSHHG (A Global Self-consistent, Hierarchical, High-resolution Geography Database), Wessel & Smith; LGPL.\n')
        fo.write('// Köşeler: Int16 çiftleri (x doğu, z güney), birim ' + str(Q) + ' m; halka köşe sayıları "halkalar" içinde (eksi: iç boşluk).\n')
        fo.write('export const GEO = ' + json.dumps(geo, ensure_ascii=False, separators=(',', ':')) + ';\n')
        fo.write("export const GEO_KIYI = '" + base64.b64encode(blob).decode() + "';\n")
    print('yazıldı:', dst, os.path.getsize(dst) // 1024, 'KB', file=sys.stderr)

    if prev:
        os.makedirs(prev, exist_ok=True)
        def view(name, cx, cz, half, px=1400):
            im = Image.new('RGB', (px, px), (24, 58, 92)); dr = ImageDraw.Draw(im)
            k = px / (2 * half); X = lambda x: (x - cx + half) * k; Z = lambda z: (z - cz + half) * k
            for g in out_polys:
                b = g.bounds
                if b[2] < cx - half or b[0] > cx + half or b[3] < cz - half or b[1] > cz + half: continue
                dr.polygon([(X(x), Z(z)) for x, z in g.exterior.coords], fill=(212, 198, 158), outline=(70, 60, 40))
                for h in g.interiors: dr.polygon([(X(x), Z(z)) for x, z in h.coords], fill=(24, 58, 92))
            for pk in peaks:
                if abs(pk[0] - cx) < half and abs(pk[1] - cz) < half:
                    a = math.radians(pk[5]); ux, uz = math.sin(a), -math.cos(a)
                    dr.line([(X(pk[0] - ux * pk[3]), Z(pk[1] - uz * pk[3])), (X(pk[0] + ux * pk[3]), Z(pk[1] + uz * pk[3]))], fill=(150, 90, 40), width=2)
                    dr.text((X(pk[0]) + 4, Z(pk[1]) - 6), str(pk[2]), fill=(110, 50, 20))
            for t in towns:
                if abs(t['x'] - cx) < half and abs(t['z'] - cz) < half:
                    r = t['r'] * k; dr.ellipse([X(t['x']) - r, Z(t['z']) - r, X(t['x']) + r, Z(t['z']) + r], outline=(200, 60, 160))
            for p in places:
                if abs(p['x'] - cx) < half and abs(p['z'] - cz) < half:
                    dr.ellipse([X(p['x']) - 3, Z(p['z']) - 3, X(p['x']) + 3, Z(p['z']) + 3], fill=(255, 40, 40)); dr.text((X(p['x']) + 5, Z(p['z']) - 6), p['ad'], fill=(255, 255, 255))
                    if 'hx' in p: dr.ellipse([X(p['hx']) - 3, Z(p['hz']) - 3, X(p['hx']) + 3, Z(p['hz']) + 3], outline=(80, 255, 120), width=2)
            im.save(os.path.join(prev, name + '.png'))
        view('genel', 0, 4000, 56000)
        for p in places:
            if p['ad'] in ('Pire', 'Hydra', 'Poros', 'Egina', 'Spetses', 'Methana', 'Salamis', 'Dokos'): view('yakin_' + p['ad'], p['x'], p['z'], 3000 if p['ad'] in ('Pire', 'Hydra', 'Poros') else 7000)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
