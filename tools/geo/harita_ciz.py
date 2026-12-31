# Üretilen kasaba planını kuşbakışı resme döker (denetim için). Kullanım: python3 harita_ciz.py kasaba_ham.json çıktı.png merkez_x merkez_z yarıçap_m [genişlik]
import json, math, sys
from PIL import Image, ImageDraw
d = json.load(open(sys.argv[1])); out = sys.argv[2]; cx, cz, R = map(float, sys.argv[3:6]); W = int(sys.argv[6]) if len(sys.argv) > 6 else 1400
im = Image.new('RGB', (W, W), (150, 178, 120)); g = ImageDraw.Draw(im); s = W / (2 * R); f = lambda x, z: ((x - cx + R) * s, (z - cz + R) * s)
kiyi = d.get('kiyi')
RENK = {1: (205, 198, 182), 2: (92, 94, 98), 3: (226, 214, 190)}
for y in d['yollar']:
    P = [f(*p) for p in y['p']]
    if not any(-50 < p[0] < W + 50 and -50 < p[1] < W + 50 for p in P): continue
    w = max(1, y['w'] * s); g.line(P, fill=RENK[y['tip']], width=int(round(w)), joint='curve')
for k in d['kasabalar']:
    for b in k['yap']:
        x, z, w, h, a = b[:5]; c, si = math.cos(a), math.sin(a); Q = [f(x + px * c + pz * si, z - px * si + pz * c) for px, pz in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
        if not (-40 < Q[0][0] < W + 40 and -40 < Q[0][1] < W + 40): continue
        g.polygon(Q, fill=(196, 92, 60) if b[8] & 4 else (222, 128, 88) if b[5] < 3 else (238, 238, 232), outline=(90, 50, 40)); m = f(x + si * h / 2 * 0.9, z + c * h / 2 * 0.9); g.ellipse([m[0] - 1.5, m[1] - 1.5, m[0] + 1.5, m[1] + 1.5], fill=(40, 60, 160))
for k in d['kasabalar']:
    for a in k.get('duvar', []):
        c, si = math.cos(a[3]), math.sin(a[3]); P = [f(a[0] - c * a[2] / 2, a[1] + si * a[2] / 2), f(a[0] + c * a[2] / 2, a[1] - si * a[2] / 2)]; g.line(P, fill=(120, 105, 88), width=2)
    for b in k.get('anit', []):
        x, z, w, h, a = b['x'], b['z'], b['w'], b['d'], b['a']; c, si = math.cos(a), math.sin(a); g.polygon([f(x + px * c + pz * si, z - px * si + pz * c) for px, pz in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))], fill=(60, 90, 200), outline=(0, 0, 60))
im.save(out)
