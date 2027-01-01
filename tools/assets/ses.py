# Oyunun ses paketi: assets/ses.bin. Gerçek kayıtlar (CC0, CC BY, kamu malı) ve fizik modelinden üretilen vuruş sesleri.
#   python3 ses.py KAYNAK_KLASÖRÜ ÇIKTI.bin [dinle]      (KAYNAK: blanket/, klip/, ambience/ alt klasörleri; adresler assets/NOTICE.txt)
# Paket: u32 başlık uzunluğu · JSON başlık { ad: [konum, uzunluk, süre, döngü süresi, döngü başı] } · mp3 dosyaları
# Döngüler iki yanından 0,12 s taşar: çözücünün başa ve sona eklediği sessizlik döngünün dışında kalır.
import sys, os, json, struct, subprocess, tempfile, numpy as np
from scipy import signal
SR = 44100; R = np.random.default_rng(7); PAY = 0.12
def oku(f, ss=None, t=None):
    a = ['ffmpeg', '-v', 'error'] + (['-ss', str(ss)] if ss else []) + (['-t', str(t)] if t else []) + ['-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, np.float32).astype(np.float64)
def suz(x, tip, f, d=2): return signal.sosfiltfilt(signal.butter(d, f, tip, fs=SR, output='sos'), x)
def duzey(x, db): return x * 10 ** (db / 20) / max(np.sqrt(np.mean(x ** 2)), 1e-9)
def tepe(x, db): return x * 10 ** (db / 20) / max(np.abs(x).max(), 1e-9)
def sinir(x, e=0.89): return np.where(np.abs(x) > e * 0.7, np.sign(x) * (e * 0.7 + (e * 0.3) * np.tanh((np.abs(x) - e * 0.7) / (e * 0.3))), x)
def zarf(n, atak, t60): t = np.arange(n) / SR; return np.minimum(1, t / max(atak, 1e-5)) * 10 ** (-3 * np.maximum(0, t - atak) / t60)
def dongu(x, P, xf=0.8):      # P saniyelik kesintisiz döngü: sonu başına eş güçle karışır, iki yanı taşar
    n, k = int(P * SR), int(xf * SR); assert len(x) >= n + k, (len(x) / SR, P + xf); y = x[:n].copy(); r = np.linspace(0, np.pi / 2, k); y[:k] = x[:k] * np.sin(r) + x[n:n + k] * np.cos(r); p = int(PAY * SR); return np.concatenate([y[-p:], y, y[:p]])
def dengele(x, sn=1.5):       # yavaş düzey oynamasını yarıya indir (döngüde göze batmasın)
    e = np.sqrt(signal.sosfiltfilt(signal.butter(1, 1 / sn, 'low', fs=SR, output='sos'), x ** 2).clip(1e-9)); return x * (e.mean() / e) ** 0.5
def kip(f, t60, g, n, faz=None):      # sönen kipler (vurulan metalin, gövdenin sesi)
    t = np.arange(n) / SR; y = np.zeros(n)
    for a, b, c in zip(f, t60, g): y += c * np.sin(2 * np.pi * a * t + (R.uniform(0, 6.28) if faz is None else faz)) * 10 ** (-3 * t / b)
    return y
def acikhava(n=2.2, t60=1.6, bas=0.06, yog=70):      # açık havada yamaçlardan dönen seyrek yankı
    N = int(n * SR); h = np.zeros(N); h[0] = 1.0
    for _ in range(int(yog * n)): i = int(R.uniform(bas, n) * SR); h[min(i, N - 1)] += R.normal() * 10 ** (-3 * (i / SR) / t60) * 0.12
    return suz(h, 'low', 4200, 1)
def yanki(x, h): y = signal.fftconvolve(x, h); return y / max(np.abs(y).max(), 1e-9) * np.abs(x).max()
PK = {}
def ekle(ad, x, kbps=64, dg=None): PK[ad] = (np.clip(x, -0.98, 0.98), kbps, dg)

def kur(K):
    B = K + '/blanket/data/resources/sounds/'; C = K + '/klip/'; A = K + '/ambience/sounds/'
    # ---- döngüler: gerçek kayıt ----
    x = suz(oku(B + 'boat.ogg', 0.4, 36), 'high', 70); ekle('su', sinir(duzey(dengele(x), -23)), 72, None); PK['su'] = (dongu(PK['su'][0], 33.0, 1.6), 72, 33.0)
    x = suz(oku(B + 'stream.ogg', 20, 22), 'high', 160); ekle('akis', dongu(sinir(duzey(dengele(x), -22)), 19.0, 1.5), 80, 19.0)
    x = suz(oku(B + 'waves.ogg', 12, 34), 'high', 60); ekle('kiyi', dongu(sinir(duzey(x, -22)), 31.0, 2.0), 80, 31.0)
    x = suz(oku(B + 'wind.ogg'), 'high', 45); ekle('ruzgar', dongu(sinir(duzey(dengele(x), -21)), 12.6, 1.8), 64, 12.6)
    x = suz(oku(B + 'rain.ogg', 60, 20), 'high', 110); ekle('yagmur', dongu(sinir(duzey(dengele(x), -22)), 17.0, 1.5), 80, 17.0)
    x = suz(oku(B + 'summer-night.ogg', 5, 18), 'high', 900, 4); ekle('gece', dongu(sinir(duzey(x, -25)), 15.0, 1.2), 64, 15.0)
    x = suz(suz(oku(B + 'coffee-shop.ogg'), 'high', 150), 'low', 5200); ekle('kahve', dongu(sinir(duzey(dengele(x), -23)), 14.2, 1.8), 56, 14.2)
    x = suz(oku(C + '5-243783-A-44.wav'), 'high', 28); ekle('rolanti', dongu(sinir(duzey(dengele(x, 0.8), -20)), 4.0, 0.6), 80, 4.0)
    x = suz(oku(C + '3-128160-A-44.wav'), 'high', 28); ekle('seyirdizel', dongu(sinir(duzey(dengele(x, 0.8), -20)), 4.1, 0.6), 80, 4.1)
    agustos()
    # ---- tek vuruşlar: gerçek kayıt ----
    x = suz(oku(A + 'seagull.ogg'), 'high', 750, 4); n = np.sqrt(signal.sosfiltfilt(signal.butter(1, 12, 'low', fs=SR, output='sos'), x ** 2).clip(1e-12)); g = np.clip((20 * np.log10(n / n.max()) + 30) / 12, 0, 1); ekle('marti', tepe(yanki(x * g, acikhava(1.4, 1.0, 0.05, 50)), -3), 64)
    x = suz(oku(A + 'big_splash.ogg'), 'high', 60); ekle('carpinti', tepe(x[:int(1.9 * SR)] * np.minimum(1, np.linspace(6, 0, int(1.9 * SR))), -3), 64)
    x = suz(oku(B + 'storm.ogg'), 'high', 32); ekle('gok', tepe(x[int(1.2 * SR):int(9.0 * SR)] * np.minimum(1, np.minimum(np.linspace(0, 20, int(7.8 * SR)), np.linspace(5, 0, int(7.8 * SR)))), -2), 72)
    can(C); vinc(); direk(); yelken(); bumba(); zincir(); mars(C); duduk(); adim(); makara(); nefes()
def agustos():      # ağustos böceği korosu (Cicada orni): hece hece, her hece onlarca timbal tıkırtısı
    P, n = 12.0, int(13.2 * SR); y = np.zeros(n)
    for b in range(16):
        uz = R.uniform(0.15, 1.0) ** 1.5; f0 = R.uniform(4700, 5700); hiz = R.uniform(4.4, 6.2); t = R.uniform(0, 0.3); m = int(0.0032 * SR); tt = np.arange(m) / SR; sus = R.uniform(2, 9)
        while t < n / SR - 0.2:
            K = R.integers(13, 19); pr = R.uniform(185, 215); gg = R.uniform(0.75, 1.0)
            for k in range(K):
                i = int((t + k / pr + R.normal() * 0.00025) * SR)
                if i + m < n: f = f0 * (1 + 0.02 * np.sin(k / K * 3.14)) * (1 + R.normal() * 0.006); y[i:i + m] += uz * gg * np.sin(np.pi * (k + 0.5) / K) ** 0.6 * np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.0009)
            t += 1 / hiz * R.uniform(0.94, 1.06)
            if t > sus: t += R.uniform(0.4, 1.6); sus = t + R.uniform(3, 9)
    y = suz(y, 'high', 2400, 3); y += suz(R.normal(size=n), 'band', [3800, 7200]) * y.std() * 0.25; ekle('agustos', dongu(sinir(duzey(y, -25)), P, 1.0), 64, P)
def can(C):      # çan kulesi: gerçek vuruşun kipleri ölçülür, kuyruğu uzatılır
    x = suz(oku(C + '3-87936-A-46.wav'), 'high', 180); e = np.abs(signal.hilbert(x)); e = suz(e, 'low', 30, 1); i = int(1.2 * SR) + np.argmax(np.diff(e[int(1.2 * SR):int(2.4 * SR)])); v = x[i - int(0.02 * SR):i + int(1.35 * SR)]; n = len(v); w = np.hanning(n); S = np.abs(np.fft.rfft(v * w, 4 * n)); fr = np.fft.rfftfreq(4 * n, 1 / SR)
    tp, _ = signal.find_peaks(S, height=S.max() * 0.012, distance=int(18 / fr[1])); tp = tp[np.argsort(-S[tp])][:26]; N = int(5.5 * SR); y = np.zeros(N); t = np.arange(N) / SR; h = n // 2; w2 = np.hanning(h)
    for p in tp:
        f = fr[p]; c = np.exp(-2j * np.pi * f * np.arange(h) / SR) * w2; a1, a2 = abs((v[:h] * c).sum()), abs((v[h:2 * h] * c).sum()); t60 = np.clip(3 * (h / SR) / max(np.log10(max(a1, 1e-9) / max(a2, 1e-9)), 0.02), 0.5, 9.0) * (0.8 if f > 1500 else 1); y += a1 * 2 / w2.sum() * np.sin(2 * np.pi * f * t + R.uniform(0, 6.28)) * 10 ** (-3 * t / t60)
    k = len(v); r = np.linspace(1, 0, k) ** 0.5; y = y * np.minimum(1, t / 0.004); y = y / np.abs(y).max(); v = v / np.abs(v).max(); z = y * 0.8; z[:k] = z[:k] * (1 - r * 0.55) + v * r * 0.7; z *= np.minimum(1, np.linspace(8, 0, N)); ekle('can', tepe(yanki(z, acikhava(2.0, 1.5, 0.07, 40))[:N], -3), 72)
def vinc():      # vinç tırnağı: tunç dişliye küçük çelik tırnak, kasnağın kısa çınlaması, güverteden tok ses
    for k in range(8):
        n = int(0.11 * SR); s = R.uniform(0.94, 1.06); y = kip(np.array([1720, 2480, 3350, 4620, 6100, 7900]) * s * R.uniform(0.985, 1.015, 6), R.uniform(0.018, 0.045, 6), np.array([1.0, 0.8, 0.9, 0.6, 0.45, 0.25]) * R.uniform(0.5, 1.2, 6), n); y += kip(np.array([265, 410, 640]) * R.uniform(0.95, 1.05), [0.06, 0.05, 0.035], np.array([0.9, 0.7, 0.5]) * R.uniform(0.6, 1.1), n)
        c = R.normal(size=n) * zarf(n, 0.0002, 0.006); y += suz(c, 'high', 1200) * 1.6; j = int(R.uniform(0.007, 0.013) * SR); y[j:] += y[:-j] * R.uniform(0.15, 0.35); y *= zarf(n, 0.0003, 0.16); ekle(f'vinc{k}', tepe(y, -4), 64)
def direk():      # mandarın direğe vurması: alüminyum boru halka kipleri (122 mm, 3 mm et) ve boyuna açılımları
    for k in range(6):
        D, et = R.uniform(0.105, 0.175), R.uniform(0.0026, 0.0038); r = D / 2; n = int(0.9 * SR); F, T, Gg = [], [], []
        for m in (2, 3, 4, 5):
            f = 5090 / np.sqrt(12) * et / r ** 2 / (2 * np.pi) * m * (m * m - 1) / np.sqrt(m * m + 1)
            for q in range(4): F.append(f * np.sqrt(1 + (q * R.uniform(0.10, 0.24)) ** 2) * (1 + q * 0.03)); T.append({2: 0.42, 3: 0.27, 4: 0.16, 5: 0.10}[m] * R.uniform(0.7, 1.2)); Gg.append({2: 0.9, 3: 1.0, 4: 0.6, 5: 0.3}[m] * R.uniform(0.3, 1.0) / (1 + q * 0.5))
        y = kip(F, T, Gg, n) * np.minimum(1, np.arange(n) / SR / 0.0006); c = suz(R.normal(size=n) * zarf(n, 0.0004, 0.012), 'band', [700, 5200]); y = y / np.abs(y).max() + 0.5 * c / np.abs(c).max() + kip([118, 171], [0.10, 0.07], [0.35, 0.25], n); ekle(f'direk{k}', tepe(yanki(y, acikhava(0.8, 0.6, 0.02, 90))[:n] * np.minimum(1, np.linspace(6, 0, n)), -4), 64)
def yelken():      # yapraklayan bez: alçak itme, yırtıcı şaklama, sert dakronun hışırtısı
    for k in range(8):
        ir = k >= 4; n = int((0.34 if ir else 0.24) * SR); t = np.arange(n) / SR; f0 = R.uniform(46, 70) if ir else R.uniform(75, 120); y = 0.9 * np.sin(2 * np.pi * f0 * t * (1 - 0.35 * np.minimum(1, t / 0.12))) * zarf(n, 0.012, 0.16 if ir else 0.11)
        a = suz(R.normal(size=n), 'band', [240 if ir else 380, 2600]); y += 1.1 * a / a.std() * 0.33 * zarf(n, R.uniform(0.004, 0.011), R.uniform(0.11, 0.19)); i = np.zeros(n); m = R.integers(150, 330); i[(R.beta(1.0, 3.2, m) * (n - 10)).astype(int)] += R.normal(size=m) * R.exponential(1, m); h = suz(i, 'band', [1700, 8200]); y += 0.75 * h / np.abs(h).max() * (1 - t / t[-1]); y *= np.minimum(1, np.linspace(7, 0, n)); ekle(f'yelken{k}', tepe(y, -4), 64)
def bumba():      # bumbanın karşıya çarpması: makara ve ray vuruşu, gövdede gümbürtü, borunun çınlaması
    n = int(1.1 * SR); t = np.arange(n) / SR; y = np.sin(2 * np.pi * (52 + 46 * np.exp(-t / 0.05)) * t) * zarf(n, 0.003, 0.5) * 1.2 + kip([148, 236, 391], [0.28, 0.20, 0.14], [0.6, 0.5, 0.35], n) + kip([742, 1180, 2105, 3350, 4480], [0.30, 0.22, 0.14, 0.09, 0.06], [0.28, 0.30, 0.26, 0.2, 0.12], n); c = R.normal(size=n) * zarf(n, 0.0005, 0.03); y += suz(c, 'band', [500, 6500]) * 0.9
    j = int(0.085 * SR); y[j:] += 0.35 * (kip([912, 1630, 2790, 4100], [0.16, 0.12, 0.08, 0.05], [0.5, 0.5, 0.4, 0.3], n))[:-j]; ekle('bumba', tepe(y * np.minimum(1, np.linspace(6, 0, n)), -2), 72)
def zincir():      # 8 mm zincir baş makaradan akarken: baklalar art arda vurur, gövde uğuldar
    n = int(3.6 * SR); y = np.zeros(n); t = 0.02; m = int(0.05 * SR)
    while t < 3.2:
        hz = 62 * (1 - 0.55 * (t / 3.3) ** 2); g = R.uniform(0.35, 1.0) * (1 - 0.35 * t / 3.3); F = np.array([1950, 2700, 3600, 4900, 6400]) * R.uniform(0.86, 1.14, 5); v = kip(F, R.uniform(0.012, 0.045, 5), R.uniform(0.2, 1, 5), m) * np.minimum(1, np.arange(m) / 12); v += suz(R.normal(size=m) * zarf(m, 0.0003, 0.008), 'high', 900) * 0.9; i = int(t * SR); y[i:i + m] += v[:n - i] * g; t += 1 / hz * R.uniform(0.6, 1.4)
    e = np.abs(y); b = suz(R.normal(size=n) * suz(e, 'low', 14, 1), 'band', [85, 330]); y = y / y.std() + 0.9 * b / b.std(); ekle('zincir', tepe(sinir(y / np.abs(y).max() * 1.5) * np.minimum(1, np.minimum(np.linspace(0, 60, n), np.linspace(7, 0, n))), -3), 72)
def mars(C):      # marş: dişlinin vınlaması her sıkıştırmada yavaşlar; sonra motor tutar
    n = int(1.25 * SR); t = np.arange(n) / SR; kom = 7.5; w = 1 - 0.20 * (0.5 + 0.5 * np.cos(2 * np.pi * kom * t)); f = 46 * w * np.minimum(1, 0.5 + t / 0.25); ph = 2 * np.pi * np.cumsum(f) / SR; y = sum(a * np.sin(ph * k + k) for k, a in ((1, 0.3), (2, 0.25), (7, 0.25), (11, 0.35), (14, 0.22), (22, 0.18), (33, 0.10))) * (0.65 + 0.35 * w); y += suz(R.normal(size=n), 'band', [160, 2400]) * 0.8 * (0.4 + 0.6 * (0.5 - 0.5 * np.cos(2 * np.pi * kom * t)) ** 2)
    y *= np.minimum(1, np.minimum(t / 0.015, np.linspace(9, 0, n))); ekle('mars', tepe(y, -4), 64)
def duduk():      # gemi düdüğü: boyuna göre perde (COLREG Ek III), kalın doğuşkanlar, kıyıdan dönen yankı
    for ad, F, sn in (('duduk0', (196.0, 246.5), 3.4), ('duduk1', (118.0, 148.0, 177.5), 4.2)):
        n = int(sn * SR); t = np.arange(n) / SR; y = np.zeros(n)
        for f in F:
            vib = 1 + 0.0016 * np.sin(2 * np.pi * 5.1 * t + R.uniform(0, 6)) - 0.05 * np.exp(-t / 0.05); ph = 2 * np.pi * np.cumsum(f * vib) / SR
            for k in range(1, 26): y += np.sin(ph * k + R.uniform(0, 6)) * (1 / k ** 0.75) / (1 + (k * f / 1250) ** 2.2) * (1 + 0.15 * np.sin(2 * np.pi * (1.3 + 0.17 * k) * t + k))
        y += suz(R.normal(size=n), 'band', [300, 2600]) * y.std() * 0.16; y *= np.minimum(1, t / 0.09) ** 1.3 * np.minimum(1, (sn - t) / 0.16); z = yanki(np.concatenate([y, np.zeros(int(1.8 * SR))]), acikhava(1.9, 2.0, 0.12, 60)); z = z[:n + int(1.7 * SR)]; ekle(ad, tepe(z * np.minimum(1, np.linspace(9, 0, len(z))), -3), 64)
def adim():      # güvertede ayak: sandviç gövdenin tok sesi, tabanın hışırtısı
    for k in range(5):
        n = int(0.20 * SR); y = kip(np.array([92, 138, 214, 305]) * R.uniform(0.9, 1.1), [0.10, 0.085, 0.06, 0.04], [1, 0.8, 0.45, 0.25], n, 0) * np.minimum(1, np.arange(n) / SR / 0.004); c = suz(R.normal(size=n) * zarf(n, 0.012, 0.09), 'band', [600, 3800]); y = y / np.abs(y).max() + 0.16 * c / np.abs(c).max(); ekle(f'adim{k}', tepe(y * np.minimum(1, np.linspace(6, 0, n)), -5), 56)
def makara():      # yük altındaki halat vinç kasnağında kayarken inler (tutun bırak), boşta akarken vızıldar
    n = int(1.6 * SR); t = np.arange(n) / SR; f = 88 + 26 * np.sin(2 * np.pi * 0.7 * t) + suz(R.normal(size=n), 'low', 4, 1) * 900; ph = np.cumsum(np.clip(f, 50, 170)) / SR; tes = (ph % 1.0); y = np.diff(np.concatenate([[0], tes])); y = suz(y, 'band', [260, 3200]) + 0.0; r = signal.lfilter([1], [1, -2 * 0.972 * np.cos(2 * np.pi * 540 / SR), 0.972 ** 2], y); y = r / r.std() + 0.5 * suz(R.normal(size=n), 'band', [900, 5200]); ekle('inleme', dongu(duzey(y, -21), 1.3, 0.25), 56, 1.3)
    x = suz(R.normal(size=int(1.9 * SR)), 'band', [700, 6500]); m = 1 + 0.5 * np.sin(2 * np.pi * 31 * np.arange(len(x)) / SR) * suz(R.normal(size=len(x)), 'low', 9, 1) * 60; ekle('kosan', dongu(duzey(x * np.clip(m, 0.2, 2.2), -22), 1.5, 0.3), 56, 1.5)

def nefes():      # yunusun soluğu: patlar gibi verilen nefes, ardından kısa alış
    for k in range(3):
        n = int(0.72 * SR); t = np.arange(n) / SR; e = np.minimum(1, t / 0.016) * 10 ** (-3 * np.maximum(0, t - 0.05) / R.uniform(0.26, 0.36)); y = suz(R.normal(size=n), 'band', [240, 2500]) * e; y = y / y.std() + 0.35 * suz(R.normal(size=n), 'high', 2600) * e / 0.25
        t0 = R.uniform(0.27, 0.33); u = np.clip((t - t0) / 0.22, 0, 1); b = suz(R.normal(size=n), 'band', [750, 3600]) * np.sin(np.pi * u) ** 1.5; y += b / max(b.std(), 1e-9) * 0.16; ekle(f'nefes{k}', tepe(y * np.minimum(1, np.linspace(8, 0, n)), -4), 64)

def yaz(cik):
    bas, blok, o = {}, [], 0
    with tempfile.TemporaryDirectory() as td:
        for ad, (x, kb, dg) in PK.items():
            w = td + '/a.f32'; m = td + '/a.mp3'; x.astype(np.float32).tofile(w); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', w, '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-map_metadata', '-1', '-id3v2_version', '0', m], check=True); b = open(m, 'rb').read(); bas[ad] = [o, len(b), round(len(x) / SR, 4)] + ([dg, PAY / 2] if dg else []); blok.append(b); o += len(b)
    j = json.dumps(bas, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(cik, 'wb').write(struct.pack('<I', len(j)) + j + b''.join(blok)); print(cik, round(os.path.getsize(cik) / 1024), 'KB', len(PK), 'ses'); return bas
if __name__ == '__main__':
    kur(sys.argv[1]); b = yaz(sys.argv[2])
    for ad in b: print(f'{ad:12s} {b[ad][2]:6.2f} s {b[ad][1] / 1024:7.1f} KB', 'döngü' if len(b[ad]) > 3 else '')
    if len(sys.argv) > 3:
        os.makedirs(sys.argv[3], exist_ok=True)
        for ad, (x, _, _) in PK.items(): x.astype(np.float32).tofile('/tmp/_s.f32'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '/tmp/_s.f32', f'{sys.argv[3]}/{ad}.wav'], check=True)
