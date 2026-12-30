# Simge ve açılış görsellerini icon.svg'den üretir:  python3 tools/art/make_art.py
# Gerekenler: rsvg-convert, Pillow. Çıktılar icons/ ve splash/ klasörlerine yazılır.
import os, subprocess, tempfile
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
INK = (6, 18, 28)
tmp = os.path.join(tempfile.mkdtemp(), 'icon.png')
subprocess.run(['rsvg-convert', '-w', '1024', '-h', '1024', os.path.join(HERE, 'icon.svg'), '-o', tmp], check=True)
icon = Image.open(tmp).convert('RGB')
os.makedirs(os.path.join(ROOT, 'icons'), exist_ok=True); os.makedirs(os.path.join(ROOT, 'splash'), exist_ok=True)
for size in (512, 192, 180):
    icon.resize((size, size), Image.LANCZOS).save(os.path.join(ROOT, 'icons', f'icon-{size}.png'), optimize=True)

def rounded(size):
    r = icon.resize((size, size), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * 0.225), fill=255)
    r.putalpha(m.resize((size, size), Image.LANCZOS)); return r

# Açılış görseli: sayfanın arka plan rengi üstünde simge. Ölçüler cihaz pikseli; index.html'deki medya sorgularıyla eşleşmeli.
SPLASH = {'iphone-390x844': (1170, 2532)}
for name, (w, h) in SPLASH.items():
    for tag, (W, H) in (('dikey', (w, h)), ('yatay', (h, w))):
        im = Image.new('RGB', (W, H), INK); t = rounded(396)
        im.paste(t, ((W - 396) // 2, (H - 396) // 2), t)
        im.save(os.path.join(ROOT, 'splash', f'{name}-{tag}.png'), optimize=True)
print('tamam')
