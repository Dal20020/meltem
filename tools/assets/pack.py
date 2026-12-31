# Blender çıktılarını oyunun okuyacağı dosyalara paketler: assets/bitki_*.webp + bitki.json (ağaç atlası), assets/zemin_*.webp (zemin dokuları), assets/yapi_*.webp (duvar, çatı).
# Kullanım: python pack.py bitki <exr klasörü> | zemin <doku klasörü> | yapi <doku klasörü>
import sys, os, json, glob, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import preview as PV, exrsheet as ES
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')
SIRA = ['cam1', 'cam2', 'cam3', 'palmiye', 'cinar', 'selvi', 'zeytin1', 'zeytin2', 'fistik', 'limon', 'ardic', 'maki1', 'maki2', 'maki3', 'calili1', 'calili2', 'garig1', 'garig2']
def save(a, name, q=86, lossless=False):
    os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, name); Image.fromarray(np.clip(np.rint(a), 0, 255).astype(np.uint8)).save(p, 'WEBP', quality=q, method=6, lossless=lossless); print(name, a.shape, os.path.getsize(p) // 1024, 'KB')
def bitki(src, N=2048, AL=16, SC=0.24):
    # kutucuklar 16'nın katlarında başlar ve biter (en az 4 nokta boşluk): dört kademe küçültmede komşular karışmaz
    up = lambda v: (v + 4 + AL - 1) // AL * AL
    J = [json.load(open(os.path.join(src, s + '.json'))) for s in SIRA if os.path.exists(os.path.join(src, s + '.json'))]; tiles = [(j, v) for j in J for v in range(j['bakis'])]; tiles.sort(key=lambda t: (-t[0]['ph'], SIRA.index(t[0]['ad']), t[1])); x = y = rh = 0; pos = {}
    for j, v in tiles:
        if x + up(j['pw']) > N: x = 0; y += rh; rh = 0
        pos[(j['ad'], v)] = (x, y); x += up(j['pw']); rh = max(rh, up(j['ph']))
    M = (y + rh + 15) // 16 * 16; print('atlas', N, 'x', M)
    A = np.zeros((M, N, 3), np.float32); B = A.copy(); C = A.copy(); mx = 0
    for j, v in tiles:
        m = PV.load(os.path.join(src, f"{j['ad']}_{v}.exr")); x, y = pos[(j['ad'], v)]; h, w = m['A'].shape; a = np.clip(m['A'], 0, 1); kenar = max(a[:, 0].max(), a[:, -1].max(), a[0].max()); kenar > 0.1 and print('  kenara değiyor:', j['ad'], v, round(float(kenar), 2)); mx = max(mx, np.percentile(m['T'][a > 0.9] if (a > 0.9).sum() > 50 else m['T'], 99.8)); en = lambda q: np.sqrt(np.clip(q / SC, 0, 1)) * 255
        A[y:y + h, x:x + w] = np.stack([en(m['R']), en(m['L']), en(m['T'])], -1); B[y:y + h, x:x + w] = np.stack([en(m['D']), en(m['B']), en(m['F'])], -1); C[y:y + h, x:x + w] = np.stack([a * 255, np.clip(m['M'], 0, 1) * 255, np.zeros_like(a)], -1)
    print('en parlak', mx, 'ölçek', SC); save(A, 'bitki_a.webp', 84); save(B, 'bitki_b.webp', 82); save(C, 'bitki_c.webp', 90)
    json.dump({'N': N, 'M': M, 'olcek': SC, 'tur': [{'ad': j['ad'], 'w': round(j['w'], 3), 'h': round(j['h'], 3), 'pw': j['pw'], 'ph': j['ph'], 'xy': [pos[(j['ad'], v)] for v in range(j['bakis'])]} for j in J]}, open(os.path.join(OUT, 'bitki.json'), 'w'), separators=(',', ':'))

# ---------- zemin ve yapı dokuları ----------
FOTO = os.environ.get('FOTO', '/home/claude/assets/x/aframe-enviropacks-0.10.0/package/asset'); T3D = os.environ.get('T3D', '/home/claude/tokisangames/terrain3d/project/demo/assets/textures')
lin = lambda c: np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def img(p, n=None): i = Image.open(p); i = i.resize((n, n), Image.LANCZOS) if n and i.width != n else i; return np.asarray(i.convert('RGBA' if i.mode == 'RGBA' else 'RGB'), np.float32) / 255
def rs(a, n):
    """dairesel (kenarları uyan) küçültme: tam katlarda blok ortalaması"""
    k = a.shape[0] // n; return a.reshape(n, k, n, k, -1).mean((1, 3)) if k > 1 else a.reshape(n, n, -1)
def exr(d, name, n):
    D = ES.load(os.path.join(d, name + '.exr')); g = lambda k: np.asarray(ES.pick(D, k), np.float32); alb = g('Diffuse Color')[..., :3]; ao = g('Ambient')[..., 0]; nx = g('Normal.X'); ny = g('Normal.Y'); z = -g('Depth'); a = g('Combined')[..., 3]; return alb, ao, nx, ny, z, a
def norm01(z, a=None): q = z if a is None else z[a > 0.5]; lo, hi = np.percentile(q, 0.5), np.percentile(q, 99.5); return np.clip((z - lo) / max(hi - lo, 1e-6), 0, 1)
def tone(alb, mean, sat=1.0):
    """ortalama rengi hedefe getir (doğrusal), doygunluğu ayarla"""
    l = alb.mean(-1, keepdims=True); alb = l + (alb - l) * sat; return alb * (np.array(mean, np.float32) / np.maximum(alb.mean((0, 1)), 1e-4))
def stack(L, name, qa, qn, na, nn):
    # her katman: (doğrusal renk, dördüncü kanal, normal x, normal z, kapanma, pürüz) ; renk sRGB saklanır
    A = np.concatenate([rs(ES.srgb(rs(q[0], na)), na) for q in L]) * 255; Q = np.concatenate([rs(q[1][..., None], na) for q in L])[..., 0] * 255; N = np.concatenate([rs(np.stack([q[2] * .5 + .5, q[3] * .5 + .5, q[4]], -1), nn) for q in L]) * 255
    save(A, name + '_a.webp', qa); save(np.repeat(Q[..., None], 3, -1), name + '_h.webp', 80); save(N, name + '_n.webp', qn); print('ortalamalar', [[round(float(v), 3) for v in q[0].mean((0, 1))] for q in L])
def bitkiust(d, name, leaf, S, n=1024):
    """tepeden bitki örtüsü: renk (bitki bitki değişen ton), bitki sırası, bitkinin kubbe biçiminden normal"""
    from scipy.ndimage import gaussian_filter as gf
    alb, ao, nx, ny, z, a = exr(d, name, n); r = np.asarray(ES.pick(ES.load(os.path.join(d, name + '_sira.exr')), 'Combined'), np.float32)[..., 0]; w = np.clip(a, 0, 1); lum = alb.mean(-1) / max(float((alb.mean(-1) * w).sum() / w.sum()), 1e-4); r = np.clip(r / np.maximum(w, 0.05), 0, 1)
    u = np.modf(r * 57.31)[0]; v = np.modf(r * 23.77 + 0.31)[0]; ton = np.stack([0.72 + 0.62 * u + 0.26 * v, 0.76 + 0.50 * u, 0.80 + 0.40 * u - 0.24 * v], -1)
    c = np.array(leaf, np.float32) * ton * np.clip(lum, 0.45, 1.8)[..., None] * (0.25 + 0.75 * ao)[..., None]; m = (c * w[..., None]).sum((0, 1)) / w.sum(); c = c * w[..., None] + m * (1 - w[..., None]); pr = np.where(w > 0.02, (0.12 + 0.88 * (1 - r)) * w, 0)
    zz = np.where(w > 0.5, z - np.percentile(z[w > 0.5], 1), 0).clip(0); px = S / n; q = gf(zz, 0.16 / px, mode='wrap'); gx = (np.roll(q, -1, 1) - np.roll(q, 1, 1)) / (2 * px); gz = (np.roll(q, -1, 0) - np.roll(q, 1, 0)) / (2 * px); il = 1 / np.sqrt(1 + gx * gx + gz * gz); return c, pr, np.clip(-gx * il * 0.85 + nx * 0.35, -1, 1) * w, np.clip(-gz * il * 0.85 - ny * 0.35, -1, 1) * w, 0.35 + 0.65 * ao
def zemin(d, n=1024):
    a = img(T3D + '/rock023_alb_ht.png'); q = img(T3D + '/rock023_nrm_rgh.png'); alb = lin(a[..., :3]); h = a[..., 3]; L = [(tone(alb, (0.40, 0.375, 0.33), 1.35), h, q[..., 0] * 2 - 1, -(q[..., 1] * 2 - 1), np.clip(0.45 + 0.75 * h, 0, 1))]
    alb, ao, nx, ny, z, _ = exr(d, 'kayazemin', n); L.append((tone(alb * (0.45 + 0.55 * ao)[..., None], (0.30, 0.25, 0.185), 0.92), norm01(z), nx, -ny, 0.35 + 0.65 * ao))
    f = FOTO + '/forrest_ground_03_2k_jpg/forrest_ground_03_'; alb = lin(img(f + 'diff_2k.jpg', n)[..., :3]); nn = img(glob.glob(f + 'nor*')[0], n); ao = img(glob.glob(f + '[aA][oO]*')[0], n)[..., 0]; L.append((tone(alb, (0.30, 0.225, 0.14), 0.9), np.clip(ao, 0, 1), nn[..., 0] * 2 - 1, -(nn[..., 1] * 2 - 1), ao))
    alb, ao, nx, ny, z, _ = exr(d, 'cakil', n); L.append((alb * (0.40 + 0.60 * ao)[..., None], norm01(z), nx, -ny, 0.4 + 0.6 * ao))
    L.append(bitkiust(d, 'maki_ust', (0.115, 0.145, 0.060), 40)); L.append(bitkiust(d, 'cam_ust' if os.path.exists(os.path.join(d, 'cam_ust_sira.exr')) else 'maki_ust', (0.105, 0.150, 0.055), 72)); 
    f = FOTO + '/rock_05_2k_jpg/rock_05_'; alb = lin(img(f + 'diff_2k.jpg', n)[..., :3]); nn = img(glob.glob(f + 'nor*')[0], n); ao = img(glob.glob(f + '[aA][oO]*')[0], n)[..., 0]; dh = glob.glob(f + 'disp*'); L.append((tone(alb, (0.40, 0.375, 0.33), 0.35), norm01(img(dh[0], n)[..., 0]) if dh else ao, nn[..., 0] * 2 - 1, -(nn[..., 1] * 2 - 1), ao)); stack(L, 'zemin', 84, 80, n, 512)
DUV = os.environ.get('DUVAR', '/home/claude/assets/work')
def yapi(d, n=512):
    """ev dokuları: 0 kiremit çatı, 1 moloz taş duvar, 2 sıva, 3 kesme taş. Renkler ortalamaya bölünmüştür (ortalama 0,36 / 0,36 / 0,6 / 0,5): oyunda her evin kendi rengiyle çarpılır."""
    L = []; one = np.ones((n, n), np.float32)
    for ad, m in (('kiremit', 0.36), ('tasduvar', 0.36)): alb, ao, nx, ny, z, _ = exr(d, ad, 1024); L.append((tone(rs(alb * (0.45 + 0.55 * ao)[..., None], n), (m, m, m)), one, *[rs(q[..., None], n)[..., 0] for q in (nx, -ny, 0.3 + 0.7 * ao)]))
    g = lambda ad, k: img(os.path.join(DUV, '%s_%d.png' % (ad, k)), n)[..., :3]
    alb = lin(g('wall.plaster-white', 0)); k = g('wall.plaster-clay', 1); L.append((tone(alb, (0.6, 0.6, 0.6), 0.8), one, (k[..., 0] * 2 - 1) * 1.4, (k[..., 1] * 2 - 1) * 1.4, one))
    alb = lin(g('wall.stone', 0)); k = g('wall.stone', 1); L.append((tone(alb, (0.5, 0.5, 0.5), 0.9), one, k[..., 0] * 2 - 1, k[..., 1] * 2 - 1, one))
    A = np.concatenate([ES.srgb(q[0]) for q in L]) * 255; N = np.concatenate([np.stack([q[2] * .5 + .5, q[3] * .5 + .5, q[4]], -1) for q in L]) * 255
    save(A, 'yapi_a.webp', 84); save(N, 'yapi_n.webp', 84)
if __name__ == '__main__': globals()[sys.argv[1]](*sys.argv[2:])
