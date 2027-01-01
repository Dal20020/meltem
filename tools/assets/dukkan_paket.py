# Dükkân içleri (4), tabelalar ve saksılar: 512×512 altı katman alt alta; cephe dokusunun 4–9. katmanları (js/prims.js).
# Tabela yazıları cins adıdır (fırın, bakkal, kahve, denizci...), marka değildir. Kullanım: python3 dukkan_paket.py <kaynak klasör> <çıktı.webp>
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
K, OUT = sys.argv[1], sys.argv[2]; N = 512; S = Image.new('RGB', (N, N * 7)); rng = np.random.default_rng(5)
for i, a in enumerate(('firin', 'market', 'kafe', 'deniz')): S.paste(Image.open(f'{K}/{a}.png').convert('RGB').resize((N, N), Image.LANCZOS), (0, N * i))
# --- tabelalar: 8 sıra, her biri 512×64 (3,2 × 0,4 m) ---
F = {'s': '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 'n': '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf', 'd': '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'}
T = [('ΦΟΥΡΝΟΣ', 's', (62, 36, 18), (236, 214, 168), 'ahsap'), ('ΖΑΧΑΡΟΠΛΑΣΤΕΙΟ', 's', (222, 212, 190), (120, 34, 30), 'duz'), ('ΠΑΝΤΟΠΩΛΕΙΟ', 'n', (30, 74, 50), (238, 232, 208), 'duz'), ('ΟΠΩΡΟΠΩΛΕΙΟ', 'n', (226, 220, 200), (34, 92, 44), 'ahsap'), ('ΚΑΦΕΝΕΙΟ', 's', (24, 52, 98), (240, 238, 226), 'duz'), ('ΤΑΒΕΡΝΑ', 's', (92, 54, 26), (244, 226, 180), 'ahsap'), ('ΝΑΥΤΙΛΙΑΚΑ', 'd', (232, 232, 226), (22, 48, 96), 'duz'), ('ΨΑΡΙΑ', 'd', (26, 86, 124), (244, 246, 240), 'ahsap')]
def gurultu(w, h, olc):
    a = np.zeros((h, w)); 
    for o, k in ((1, 1.0), (2, 0.5), (4, 0.25)): g = Image.fromarray((rng.random((max(2, h * o // olc[1]), max(2, w * o // olc[0]))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); a += np.asarray(g) / 255.0 * k
    return a / 1.75
for i, (yazi, f, zem, renk, tip) in enumerate(T):
    w, h, B = 512, 64, 4; im = Image.new('RGB', (w * B, h * B), zem); d = ImageDraw.Draw(im); p = 6 * B; d.rectangle((0, 0, w * B - 1, h * B - 1), outline=tuple(int(c * 0.55) for c in zem), width=3 * B); d.rectangle((p, p, w * B - p, h * B - p), outline=renk, width=B)
    bo = 40 * B; ft = ImageFont.truetype(F[f], bo); ar = (6 if len(yazi) < 10 else 2) * B; gen = lambda t: sum(t.getlength(c) + ar for c in yazi) - ar
    while gen(ft) > w * B * 0.84: bo -= 2; ft = ImageFont.truetype(F[f], bo)
    x = (w * B - gen(ft)) / 2; y = h * B / 2
    for c in yazi: d.text((x + B, y + B * 1.3), c, font=ft, fill=tuple(int(q * 0.45) for q in zem), anchor='lm'); d.text((x, y), c, font=ft, fill=renk, anchor='lm'); x += ft.getlength(c) + ar
    a = np.asarray(im.resize((w, h), Image.LANCZOS)).astype(np.float32); g = gurultu(w, h, (120, 4) if tip == 'ahsap' else (60, 40)); a *= (0.80 + 0.36 * g)[..., None]; yip = np.clip((gurultu(w, h, (26, 16)) - 0.66) * 7, 0, 1)[..., None]; a = a * (1 - 0.5 * yip) + np.array([120, 104, 84]) * 0.5 * yip; a *= np.linspace(1.06, 0.90, h)[:, None, None]
    S.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, N * 4 + 64 * i))
# --- saksılar: saydam; kenar rengi dışarı taşırılır (küçülürken koyu hâle olmasın) ---
s = np.asarray(Image.open(f'{K}/saksi.png').convert('RGBA').resize((N, N), Image.LANCZOS)).astype(np.float32); al = s[..., 3:] / 255; c = s[..., :3].copy(); bl = np.asarray(Image.fromarray((c * al).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32); ba = np.asarray(Image.fromarray((al[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32)[..., None] / 255; do = bl / np.maximum(ba, 0.02); ort = (c * al).sum((0, 1)) / al.sum(); do = np.where(ba > 0.02, do, ort); c = np.where(al > 0.85, c, do * (1 - al) + c * al)
S.paste(Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)), (0, N * 5)); S.paste(Image.fromarray(np.repeat(np.clip(al * 255, 0, 255).astype(np.uint8), 3, -1)), (0, N * 6))      # 7. blok: saksıların örtüsü
S.save(OUT, quality=82, method=6); S.save('/tmp/dk/paket.png'); import os; print(S.size, os.path.getsize(OUT))
