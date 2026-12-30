#!/usr/bin/env python3
"""SRTM 3″ (yaklaşık 90 m) yükseklik karolarını oyun alanına hazırlar.

Kullanım: python3 -I dem.py <.hgt klasörü> <çıktı klasörü>

Çıktı (çıktı klasörüne):
  kara20.npy  20 m'lik çalışma rasterinde kara oranı (0..1): kıyı çizgisi bundan çıkarılır (build.py)
  dem.npy     DEMN×DEMN yükseklik (m, float32), oyun alanının izdüşüm ızgarasında
  on_*.png    denetim görüntüleri

Karolar: N37E022 N37E023 N37E024 N38E022 N38E023 N38E024 (SRTM, NASA/USGS; kamu malı).
Veride deniz 0 m'dir. Açık denize bağlı 0 (ya da eksi) hücreler deniz sayılır; karada kalan 0'lar (göl, tuzla) kara sayılır.
Ölçüm boşlukları (−32768) en yakın geçerli değerle doldurulup yumuşatılır.
"""
import os, sys
import numpy as np
from scipy import ndimage
from pyproj import Transformer
from PIL import Image

LAT0, LON0 = 37.65, 23.50
HALF, CN = 56000.0, -4000.0
X0, Z0, SIZE = -HALF, -(CN + HALF), 2 * HALF
RES = 20.0
DEMN = 1536
TM = Transformer.from_crs('EPSG:4326', f'+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=WGS84', always_xy=True)
LATN, LONW, NLAT, NLON = 39, 22, 2, 3          # mozaik: 37–39°K, 22–25°D


def mosaic(d):
    m = np.full((NLAT * 1200 + 1, NLON * 1200 + 1), -32768, dtype=np.int32)
    for la in range(LATN - NLAT, LATN):
        for lo in range(LONW, LONW + NLON):
            p = os.path.join(d, 'N%02dE%03d.hgt' % (la, lo))
            if not os.path.exists(p): raise SystemExit('eksik karo: ' + p)
            a = np.fromfile(p, dtype='>i2')
            if a.size != 1201 * 1201: raise SystemExit('beklenmeyen boyut: ' + p)
            r0, c0 = (LATN - 1 - la) * 1200, (lo - LONW) * 1200
            m[r0:r0 + 1201, c0:c0 + 1201] = a.reshape(1201, 1201)
    return m


def main(src, out):
    os.makedirs(out, exist_ok=True)
    m = mosaic(src)
    void = m <= -32000
    print('boşluk: %d hücre' % int(void.sum()), file=sys.stderr)
    # boşlukları en yakın geçerli değerle doldur, sonra yalnız boşluk bölgesini yumuşat
    idx = ndimage.distance_transform_edt(void, return_distances=False, return_indices=True)
    h = m[tuple(idx)].astype(np.float32)
    sm = ndimage.gaussian_filter(h, 2.0)
    near = ndimage.binary_dilation(void, iterations=2)
    h = np.where(near, sm, h)
    # deniz: 0 ya da altı ve açık denize bağlı
    cand = h <= 0.0
    lab, n = ndimage.label(cand, structure=np.ones((3, 3)))
    sizes = ndimage.sum(cand, lab, index=np.arange(1, n + 1))
    # açık deniz: en büyük bileşen(ler). Kıyıdaki dar ağızlı koylar 8 komşulukla bağlı kalır.
    big = 1 + int(np.argmax(sizes))
    sea = lab == big
    # harita kenarına değen diğer büyük su bileşenleri de deniz (ör. kuzeyde Evia körfezi)
    for k in np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])):
        if k > 0 and sizes[k - 1] > 400: sea |= lab == k
    inland0 = cand & ~sea
    print('deniz: %.1f%%, karada 0/eksi kalan: %d hücre, eksi (deniz dışı): %d' % (100 * sea.mean(), int(inland0.sum()), int(((h < 0) & ~sea).sum())), file=sys.stderr)
    h = np.where(sea, 0.0, np.maximum(h, 1.0)).astype(np.float32)
    land = (~sea).astype(np.float32)

    def sample(arr, xs, zs, order):
        lon, lat = TM.transform(xs, -zs, direction='INVERSE')
        r = (LATN - lat) * 1200.0; c = (lon - LONW) * 1200.0
        return ndimage.map_coordinates(arr, [r, c], order=order, mode='nearest')

    # 20 m'lik kara oranı (şeritler hâlinde: bellek)
    W = int(round(SIZE / RES))
    xs = X0 + (np.arange(W) + 0.5) * RES
    kara = np.empty((W, W), dtype=np.float32)
    for j0 in range(0, W, 400):
        zz = Z0 + (np.arange(j0, min(W, j0 + 400)) + 0.5) * RES
        X, Z = np.meshgrid(xs, zz)
        kara[j0:j0 + 400] = sample(land, X, Z, 1)
    np.save(os.path.join(out, 'kara20.npy'), kara)
    # oyun ızgarasında yükseklik (kübik)
    c = SIZE / DEMN
    xd = X0 + (np.arange(DEMN) + 0.5) * c
    X, Z = np.meshgrid(xd, Z0 + (np.arange(DEMN) + 0.5) * c)
    dem = sample(h, X, Z, 3).astype(np.float32)
    lf = sample(land, X, Z, 1)
    dem = np.where(lf < 0.02, 0.0, np.maximum(dem, 0.0))
    np.save(os.path.join(out, 'dem.npy'), dem)
    print('dem: %dx%d, hücre %.1f m, en yüksek %.0f m, kara %.1f%%' % (DEMN, DEMN, c, dem.max(), 100 * (dem > 0).mean()), file=sys.stderr)

    # denetim görüntüleri
    def shade(a, cell):
        gy, gx = np.gradient(a, cell)
        nrm = np.sqrt(gx * gx + gy * gy + 1)
        l = np.clip((-gx * -0.55 + -gy * -0.55 + 0.63) / nrm, 0, 1)
        col = np.stack([0.35 + 0.5 * l, 0.36 + 0.48 * l, 0.30 + 0.42 * l], -1)
        col[a <= 0] = (0.10, 0.22, 0.36)
        return Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8))
    shade(dem, c).save(os.path.join(out, 'on_dem.png'))
    def crop(name, lat, lon, half_m):
        e, n = TM.transform(lon, lat); x, z = e, -n
        i0, i1 = int((x - half_m - X0) / c), int((x + half_m - X0) / c); j0, j1 = int((z - half_m - Z0) / c), int((z + half_m - Z0) / c)
        im = shade(dem[max(0, j0):j1, max(0, i0):i1], c)
        im.resize((im.width * 6, im.height * 6), Image.BICUBIC).save(os.path.join(out, 'on_%s.png' % name))
    crop('hydra', 37.335, 23.47, 9000); crop('pire', 37.935, 23.64, 6000); crop('egina', 37.735, 23.49, 9000); crop('poros', 37.51, 23.47, 6000)


if __name__ == '__main__':
    if len(sys.argv) < 3: raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
