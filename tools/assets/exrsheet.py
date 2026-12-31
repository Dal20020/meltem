# Çok katmanlı EXR katmanlarını yan yana gösterir (denetim için). Kullanım: python exrsheet.py çıktı.png a.exr b.exr …
import sys, numpy as np, OpenEXR
from PIL import Image, ImageDraw
def load(p):
    f = OpenEXR.File(p); D = {}
    for part in f.parts:
        nm = part.header.get('name', '')
        for k, c in part.channels.items(): D[(nm + '.' + k) if nm and not k.startswith(nm) else k] = c.pixels
    return D
def srgb(x): x = np.clip(x, 0, 1); return np.where(x < .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def pick(D, key):
    for k, v in D.items():
        if key in k: return v
if __name__ == '__main__':
    rows = []
    for p in sys.argv[2:]:
        D = load(p); print(p, {k: v.shape for k, v in D.items()})
        im = []
        for key, fn in (('Combined', srgb), ('Diffuse Color', srgb), ('Normal', lambda x: x * .5 + .5), ('Ambient', lambda x: x), ('Depth', None)):
            v = pick(D, key)
            if v is None: continue
            v = v.astype(np.float32); v = v[..., None].repeat(3, 2) if v.ndim == 2 else v[..., :3]
            if fn is None: ok = v < 1e3; a, b = v[ok].min(), v[ok].max(); print('   derinlik', a, b); v = 1 - (np.clip(v, a, b) - a) / max(b - a, 1e-6)
            else: v = fn(v)
            im.append(Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8)).resize((400, 400), Image.LANCZOS))
        r = Image.new('RGB', (400 * len(im), 400)); [r.paste(i, (400 * k, 0)) for k, i in enumerate(im)]; rows.append(r)
    S = Image.new('RGB', (max(r.width for r in rows), 400 * len(rows))); [S.paste(r, (0, 400 * k)) for k, r in enumerate(rows)]; S.save(sys.argv[1])
