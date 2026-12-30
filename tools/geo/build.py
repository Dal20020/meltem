#!/usr/bin/env python3
"""Saronik haritasını oyun için paketler: js/geodata.js (kıyı, yerler) ve js/geodem.js (yükseklik).

Kullanım: python3 -I build.py <dem.py çıktı klasörü> <js klasörü> [önizleme klasörü]

Adımlar
  1. Kıyı: SRTM'den gelen 20 m'lik kara oranı rasteri hafifçe yumuşatılır (veri 73×92 m'lik hücrelerden gelir, basamaklıdır),
     0,5 eşiğinden çevrelenir. Küçük adacıklar kaybolmasın diye ayrı ve daha az yumuşatılır. Kıyıya ±6 m'lik
     girinti çıkıntı eklenir; bu ölçüm değil, görünüm içindir. Veride görünmeyen üç liman havuzu elle açılır (places.CUTS).
  2. Yükseklik: 1536×1536 ızgara (72,9 m), tam metreye yuvarlanır, sıkıştırılıp js/geodem.js'e yazılır.
  3. Yer adları, zirveler, yerleşimler, fenerler ve nirengi yapıları yerel metreye çevrilir; zirveler gerçek tepeye,
     fenerler burnun ucuna taşınır; limanlar için denizde yaklaşma noktası bulunur.
"""
import base64, json, math, os, sys, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage
import contourpy
from shapely.geometry import Polygon
from places import PLACES, SUMMITS, TOWNS, CUTS, VEG, VEG_BASE, LIGHTS, LANDMARKS

LAT0, LON0 = 37.65, 23.50
HALF = 56000.0            # oyun alanı yarı kenarı (m)
CN = -4000.0              # alan merkezinin kuzey koordinatı (m)
X0, Z0, SIZE = -HALF, -(CN + HALF), 2 * HALF      # oyun koordinatı: x doğu, z güney
RES = 20.0                # çalışma rasteri (m)
Q = 2.0                   # köşe nicemleme adımı (m)
SIGMA = 36.0              # kıyı yumuşatma (m)
TM = Transformer.from_crs('EPSG:4326', f'+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=WGS84', always_xy=True)
KAYNAK = 'Yükseklik ve kıyı çizgisi: SRTM 3″ (NASA/USGS), yaklaşık 90 m. Fener karakterleri: The Lighthouse Directory'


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


def encode_dem(q):
    """Tam sayı yükseklik ızgarası → bayt dizisi. Her hücre, sol + üst − sol üst kestiriminden farkıyla yazılır (zikzak, 7 bitlik parçalar);
    0 farkın ardından kaç tane daha 0 geldiği yazılır (deniz ve düzlükler birkaç bayta iner). Çözücü: js/geo.js decodeDem."""
    p = np.zeros_like(q)
    p[1:, 1:] = q[1:, :-1] + q[:-1, 1:] - q[:-1, :-1]; p[0, 1:] = q[0, :-1]; p[1:, 0] = q[:-1, 0]
    r = (q - p).ravel().astype(np.int64)
    z = np.where(r >= 0, r * 2, -r * 2 - 1)
    out = bytearray(); N = z.size
    def var(v):
        while v >= 128: out.append((v & 127) | 128); v >>= 7
        out.append(v)
    prev = 0
    for k in np.flatnonzero(z).tolist():          # sıfır olmayanların yerleri: aralar sıfır koşuları
        if k > prev: out.append(0); var(k - prev - 1)
        var(int(z[k])); prev = k + 1
    if prev < N: out.append(0); var(N - prev - 1)
    return bytes(out)


def decode_dem(b, n):
    """encode_dem'in tersi (denetim için; oyundaki çözücü js/geo.js içinde)."""
    i = 0; k = 0; res = np.zeros(n * n, dtype=np.int64)
    def var():
        nonlocal i
        v = 0; s = 0
        while True:
            c = b[i]; i += 1; v |= (c & 127) << s; s += 7
            if c < 128: return v
    while k < n * n:
        v = var()
        if v == 0: k += var() + 1
        else: res[k] = (v >> 1) if (v & 1) == 0 else -((v + 1) >> 1); k += 1
    res = res.reshape(n, n); q = np.zeros((n, n), dtype=np.int64)
    q[0] = np.cumsum(res[0])
    for j in range(1, n):
        up = q[j - 1]          # q[j,i] − q[j,i−1] = fark + üst[i] − üst[i−1];  q[j,0] = fark + üst[0]
        q[j] = np.cumsum(res[j] + np.concatenate([[up[0]], np.diff(up)]))
    return q


def main(demdir, jsdir, prev=None):
    kara = np.load(os.path.join(demdir, 'kara20.npy'))
    dem = np.load(os.path.join(demdir, 'dem.npy'))
    W = kara.shape[0]; DEMN = dem.shape[0]; dc = SIZE / DEMN
    assert W == int(round(SIZE / RES))
    rng = np.random.default_rng(20261230)
    # küçük adacıklar (0,06 km² altı) ayrı: az yumuşat, biraz güçlendir
    lab, _ = ndimage.label(kara >= 0.5)
    sizes = np.bincount(lab.ravel())
    small = (sizes < 150)[lab] & (lab > 0)
    del lab
    f = ndimage.gaussian_filter(kara, SIGMA / RES)
    fs = ndimage.gaussian_filter(np.where(small, kara, 0).astype(np.float32), 20 / RES) * 1.3
    f = np.maximum(f, fs) + 0.065 * fbm((W, W), rng, (420, 190, 90), (0.5, 0.4, 0.3))
    del fs, small, kara
    # elle açılan liman havuzları
    cut = Image.new('L', (W, W), 0); dcut = ImageDraw.Draw(cut)
    P = lambda x, z: ((x - X0) / RES, (z - Z0) / RES)
    for c in CUTS:
        if c[0] == 'kanal':
            (ax_, az_), (bx_, bz_), w = P(c[1], c[2]), P(c[3], c[4]), c[5] / RES
            dcut.line([(ax_, az_), (bx_, bz_)], fill=255, width=max(1, int(round(w))))
            for q in ((ax_, az_), (bx_, bz_)): dcut.ellipse([q[0] - w / 2, q[1] - w / 2, q[0] + w / 2, q[1] + w / 2], fill=255)
        else:
            (cx_, cz_), r = P(c[1], c[2]), c[3] / RES
            dcut.ellipse([cx_ - r, cz_ - r, cx_ + r, cz_ + r], fill=255)
    cm = ndimage.gaussian_filter(np.asarray(cut, dtype=np.float32) / 255, 14 / RES)
    f = f * (1 - cm) + 0.02 * cm
    del cm
    land = f >= 0.5
    print('kara oranı: %.1f%%' % (100 * land.mean()), file=sys.stderr)

    # çevreleme
    ax = X0 + (np.arange(W) + 0.5) * RES
    az = Z0 + (np.arange(W) + 0.5) * RES
    cg = contourpy.contour_generator(x=ax, y=az, z=f, fill_type=contourpy.FillType.OuterOffset)
    polys, offs = cg.filled(0.5, 99.0)
    counts = []
    nv = 0
    out_polys = []
    for pts, off in zip(polys, offs):
        parts = [pts[off[i]:off[i + 1]] for i in range(len(off) - 1)]
        pg = Polygon(parts[0], [h for h in parts[1:] if len(h) >= 4])
        if not pg.is_valid: pg = pg.buffer(0)
        if pg.is_empty or pg.area < 1500: continue
        pg = pg.simplify(4.0, preserve_topology=True)
        gs = [pg] if pg.geom_type == 'Polygon' else list(pg.geoms)
        for g in gs:
            if g.area < 1500: continue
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
    del dsea, dland, f
    def cell(x, z): return int(np.clip((z - Z0) / RES, 0, W - 1)), int(np.clip((x - X0) / RES, 0, W - 1))
    def win(x, z, R):
        j, i = cell(x, z); r = int(R / RES)
        j0, j1, i0, i1 = max(0, j - r), min(W, j + r + 1), max(0, i - r), min(W, i + r + 1)
        jj, ii = np.mgrid[j0:j1, i0:i1]
        return sd[j0:j1, i0:i1], X0 + (ii + 0.5) * RES, Z0 + (jj + 0.5) * RES

    # ---- yükseklik: kıyı ile tutarlı hâle getir, yaz ----
    lf = ndimage.zoom(ndimage.gaussian_filter(land.astype(np.float32), 1.6), DEMN / W, order=1)
    demq = np.where(lf < 0.04, 0, np.maximum(np.rint(dem), 1)).astype(np.int32)
    enc = encode_dem(demq)
    assert np.array_equal(decode_dem(enc, DEMN), demq), 'yükseklik kodlaması geri çözülemedi'
    b64 = base64.b64encode(enc).decode()
    dpath = os.path.join(jsdir, 'geodem.js')
    with open(dpath, 'w') as fo:
        fo.write('// Saronik Körfezi yükseklik verisi. tools/geo/build.py üretir; elle düzenleme.\n')
        fo.write('// Kaynak: SRTM 3″ (Shuttle Radar Topography Mission, NASA/USGS; kamu malı), oyun ızgarasına yeniden örneklenmiş, tam metre.\n')
        fo.write('// Kodlama: tools/geo/build.py encode_dem; çözücü: js/geo.js decodeDem.\n')
        fo.write('export const DEM_N = %d;\n' % DEMN)
        fo.write("export const DEM_B64 = '" + b64 + "';\n")
    print('yükseklik: %dx%d, %d bayt kodlu, js %d KB, gzip ile yaklaşık %d KB; en yüksek %d m' % (DEMN, DEMN, len(enc), os.path.getsize(dpath) // 1024, len(zlib.compress(b64.encode(), 6)) // 1024, demq.max()), file=sys.stderr)
    def dwin(x, z, R):
        i, j = int((x - X0) / dc), int((z - Z0) / dc); r = max(1, int(R / dc))
        j0, j1, i0, i1 = max(0, j - r), min(DEMN, j + r + 1), max(0, i - r), min(DEMN, i + r + 1)
        sub = demq[j0:j1, i0:i1]; bj, bi = np.unravel_index(int(np.argmax(sub)), sub.shape)
        return X0 + (i0 + bi + 0.5) * dc, Z0 + (j0 + bj + 0.5) * dc, int(sub[bj, bi])

    places = []
    for name, lat, lon, kind, rank, dest in PLACES:
        x, z = to_local(lon, lat); x, z = float(x), float(z)
        j, i = cell(x, z)
        rec = {'ad': name, 'x': round(x), 'z': round(z), 'tur': kind, 'onem': rank, 'lat': lat, 'lon': lon}
        if dest:
            # yaklaşma noktası: kıyıdan en az 220 m açıkta, yere en yakın deniz hücresi
            sub, xx, zz = win(x, z, 3500)
            d2 = (xx - x) ** 2 + (zz - z) ** 2
            d2[sub < 220] = 1e18
            k = int(np.argmin(d2)); bj, bi = np.unravel_index(k, d2.shape)
            if d2[bj, bi] < 1e17: rec['hx'] = round(float(xx[bj, bi])); rec['hz'] = round(float(zz[bj, bi]))
            else: print('  yaklaşma noktası yok:', name, file=sys.stderr)
        places.append(rec)
        print('  %-18s x=%7.0f z=%7.0f kıyıya %6.0f m%s' % (name, x, z, sd[j, i], ('  → yaklaşma %d,%d (%.0f m)' % (rec['hx'], rec['hz'], math.hypot(rec['hx'] - x, rec['hz'] - z))) if 'hx' in rec else ''), file=sys.stderr)

    peaks = []
    for name, lat, lon, rk in SUMMITS:
        x, z = to_local(lon, lat); px, pz, ph = dwin(float(x), float(z), rk * 1000)
        peaks.append({'ad': name, 'x': round(px), 'z': round(pz), 'h': ph})
        print('  zirve %-12s %4d m (verilen konuma %4.0f m)' % (name, ph, math.hypot(px - x, pz - z)), file=sys.stderr)

    towns = []
    for name, lat, lon, r, dens, style in TOWNS:
        x, z = to_local(lon, lat)
        towns.append({'ad': name, 'x': round(float(x)), 'z': round(float(z)), 'r': round(r * 1000), 'yog': dens, 'bicem': style})

    lights = []
    for (name, lat, lon, R, brg, kar, renk, grup, per, uzun, odak, kule, boy, krenk, kubbe, ev, sinif) in LIGHTS:
        x, z = to_local(lon, lat); x, z = float(x), float(z)
        sub, xx, zz = win(x, z, R)
        # yalnız verilen noktaya en yakın kara parçası (aynı ada): komşu adaya ya da karşı kıyıya atlamasın
        d2 = (xx - x) ** 2 + (zz - z) ** 2; lab2, _ = ndimage.label(sub <= 0)
        b0 = np.unravel_index(int(np.argmin(np.where(sub <= 0, d2, 1e18))), d2.shape)
        ok = (sub <= -28) & (lab2 == lab2[b0]) & (d2 <= R * R)
        if not ok.any(): print('  FENER YERLEŞMEDİ:', name, file=sys.stderr); continue
        if brg is None: score = -((xx - x) ** 2 + (zz - z) ** 2)
        else:
            a = math.radians(brg); score = (xx - x) * math.sin(a) - (zz - z) * math.cos(a)
        score = np.where(ok, score, -1e18); bj, bi = np.unravel_index(int(np.argmax(score)), score.shape)
        fx, fz = float(xx[bj, bi]), float(zz[bj, bi])
        lights.append({'ad': name, 'x': round(fx), 'z': round(fz), 'kar': kar, 'renk': renk, 'grup': grup, 'per': per, 'uzun': uzun, 'odak': odak,
                       'kule': kule, 'boy': boy, 'krenk': krenk, 'kubbe': kubbe, 'ev': ev, 'sinif': sinif})
        print('  fener %-20s x=%7.0f z=%7.0f (verilen konuma %5.0f m, kıyıya %4.0f m)  %s' % (name, fx, fz, math.hypot(fx - x, fz - z), -sub[bj, bi], kar), file=sys.stderr)

    marks = []
    for tur, name, lat, lon, yer, R, par in LANDMARKS:
        x, z = to_local(lon, lat); x, z = float(x), float(z)
        if yer == 'tepe':
            # R içindeki en yüksek nokta: 20 m'lik ızgarada aranır, yükseklik veri ızgarasından çift doğrusal okunur
            sub, xx, zz = win(x, z, R)
            fi = np.clip((xx - X0) / dc - 0.5, 0, DEMN - 1.001); fj = np.clip((zz - Z0) / dc - 0.5, 0, DEMN - 1.001)
            hh = ndimage.map_coordinates(demq.astype(np.float32), [fj, fi], order=1)
            hh = np.where(((xx - x) ** 2 + (zz - z) ** 2 <= R * R) & (sub < -15), hh, -1)
            bj, bi = np.unravel_index(int(np.argmax(hh)), hh.shape); mx, mz = float(xx[bj, bi]), float(zz[bj, bi]); note = '%d m' % hh[bj, bi]
        else:
            sub, xx, zz = win(x, z, 900)
            d2 = (xx - x) ** 2 + (zz - z) ** 2; d2 = np.where(sub <= -R, d2, 1e18)
            bj, bi = np.unravel_index(int(np.argmin(d2)), d2.shape); mx, mz = float(xx[bj, bi]), float(zz[bj, bi]); note = 'kıyıya %.0f m' % -sub[bj, bi]
        rec = {'tur': tur, 'ad': name, 'x': round(mx), 'z': round(mz)}; rec.update(par); marks.append(rec)
        print('  nirengi %-26s x=%7.0f z=%7.0f (verilen konuma %4.0f m, %s)' % (name, mx, mz, math.hypot(mx - x, mz - z), note), file=sys.stderr)

    veg = []
    for lat, lon, r, v in VEG:
        x, z = to_local(lon, lat); veg.append([round(float(x)), round(float(z)), round(r * 1000), v])

    # izdüşüm doğrulama noktaları (js tarafındaki dönüşüm bunlarla sınanır)
    chk = []
    for lat, lon in ((37.94, 23.624), (37.3505, 23.466), (37.2, 22.9), (38.1, 24.13), (37.65, 23.5)):
        x, z = to_local(lon, lat); chk.append([lat, lon, round(float(x), 3), round(float(z), 3)])

    geo = {'lat0': LAT0, 'lon0': LON0, 'x0': X0, 'z0': Z0, 'size': SIZE, 'q': Q, 'kaynak': KAYNAK,
           'halkalar': counts, 'yerler': places, 'zirveler': peaks, 'yerlesimler': towns, 'fenerler': lights, 'nirengiler': marks,
           'bitki': veg, 'bitkiTaban': VEG_BASE, 'kontrol': chk}
    dst = os.path.join(jsdir, 'geodata.js')
    with open(dst, 'w') as fo:
        fo.write('// Saronik Körfezi harita verisi. tools/geo/build.py üretir; elle düzenleme.\n')
        fo.write('// Kıyı çizgisi: SRTM 3″ (NASA/USGS) kara/deniz ayrımından, yumuşatılmış. Fener karakterleri: The Lighthouse Directory (Russ Rowlett).\n')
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
                if abs(pk['x'] - cx) < half and abs(pk['z'] - cz) < half:
                    dr.polygon([(X(pk['x']), Z(pk['z']) - 6), (X(pk['x']) - 5, Z(pk['z']) + 4), (X(pk['x']) + 5, Z(pk['z']) + 4)], outline=(110, 50, 20)); dr.text((X(pk['x']) + 7, Z(pk['z']) - 6), '%s %d' % (pk['ad'], pk['h']), fill=(110, 50, 20))
            for t in towns:
                if abs(t['x'] - cx) < half and abs(t['z'] - cz) < half:
                    r = t['r'] * k; dr.ellipse([X(t['x']) - r, Z(t['z']) - r, X(t['x']) + r, Z(t['z']) + r], outline=(200, 60, 160))
            for p in places:
                if abs(p['x'] - cx) < half and abs(p['z'] - cz) < half:
                    dr.ellipse([X(p['x']) - 3, Z(p['z']) - 3, X(p['x']) + 3, Z(p['z']) + 3], fill=(255, 40, 40)); dr.text((X(p['x']) + 5, Z(p['z']) - 6), p['ad'], fill=(255, 255, 255))
                    if 'hx' in p: dr.ellipse([X(p['hx']) - 3, Z(p['hz']) - 3, X(p['hx']) + 3, Z(p['hz']) + 3], outline=(80, 255, 120), width=2)
            for l in lights:
                if abs(l['x'] - cx) < half and abs(l['z'] - cz) < half:
                    dr.regular_polygon((X(l['x']), Z(l['z']), 6), 5, fill=(255, 230, 60)); dr.text((X(l['x']) + 8, Z(l['z']) + 2), l['ad'] + ' ' + l['kar'], fill=(255, 230, 60))
            for m in marks:
                if abs(m['x'] - cx) < half and abs(m['z'] - cz) < half:
                    dr.rectangle([X(m['x']) - 4, Z(m['z']) - 4, X(m['x']) + 4, Z(m['z']) + 4], outline=(60, 255, 255), width=2); dr.text((X(m['x']) + 7, Z(m['z']) - 14), m['ad'], fill=(60, 255, 255))
            im.save(os.path.join(prev, name + '.png'))
        view('genel', 0, 4000, 56000)
        for p in places:
            if p['ad'] in ('Pire', 'Hydra', 'Poros', 'Egina', 'Spetses', 'Methana', 'Salamis', 'Dokos', 'Sounion Burnu'): view('yakin_' + p['ad'].split()[0], p['x'], p['z'], 2200 if p['ad'] in ('Pire', 'Hydra', 'Poros') else 6000)


if __name__ == '__main__':
    if len(sys.argv) < 3: raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
