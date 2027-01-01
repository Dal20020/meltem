# 3/3: 48×32×128 ışık hacmi → gri webp (1024×768): 2×2 kanal bloğu (ortalama, x, y, z), blok içinde 4×8 yatay dilim (128×48)
import numpy as np, os
CIK = os.environ.get('ISIK_ARA', '/tmp/isik'); KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
from PIL import Image
NX, NY, NZ = 48, 32, 128; top = 0
for id in ['b55','b65','b76','b86','b95','b104','b116','b125','b137','b152']:
    V = np.load(f'{CIK}/{id}_isik.npz')['V']; im = np.zeros((768, 1024), np.uint8)
    for c in range(4):
        a = V[..., c]; a = a if c == 0 else a / 3 + 0.5; a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
        for y in range(NY): X, Y = (c % 2) * 512 + (y % 4) * 128, (c // 2) * 384 + (y // 4) * 48; im[Y:Y + 48, X:X + 128] = a[:, y, :].T
    f = f'{KOK}/assets/isik_{id}.webp'; Image.fromarray(im).convert('RGB').save(f, quality=86, method=6); b = np.asarray(Image.open(f).convert('RGB'))[..., 0].astype(int); top += os.path.getsize(f); print(id, os.path.getsize(f), 'ort hata %.2f en çok %d' % (abs(b - im).mean(), abs(b - im).max()))
print(top)
