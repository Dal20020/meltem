# Basılan altı yönlü ışık görüntülerini oyundaki formülle birleştirip önizleme çıkarır.
import OpenEXR, numpy as np, sys, glob, os, json
from PIL import Image
def load(p):
    f = OpenEXR.File(p); ch = {}
    for q in f.parts:
        for k, c in q.channels.items(): ch[k] = np.asarray(c.pixels, np.float32)
    out = {k: ch[f'ViewLayer.Combined_{k}'][..., 1] for k in ('R', 'L', 'T', 'D', 'B', 'F')}
    out['A'] = ch['ViewLayer.Combined'][..., 3]; m = [c for c in ch if 'Material Index' in c]; out['M'] = ch[m[0]] if m else np.zeros_like(out['A'])
    return out
TINT = {'cam': (0.20, 0.27, 0.085), 'zeytin': (0.27, 0.30, 0.20), 'selvi': (0.10, 0.15, 0.06), 'maki': (0.14, 0.19, 0.07), 'calili': (0.33, 0.33, 0.15), 'cinar': (0.17, 0.27, 0.07), 'palmiye': (0.17, 0.24, 0.09), 'fistik': (0.20, 0.27, 0.09), 'limon': (0.09, 0.16, 0.045), 'ardic': (0.11, 0.15, 0.065), 'garig': (0.21, 0.19, 0.11)}
def shade(m, L, tint, sun=(3.0, 2.6, 2.0), sky=(0.32, 0.42, 0.60), gnd=(0.16, 0.14, 0.10)):
    Lx, Ly, Lz = L; w = {'R': max(Lx, 0) ** 2, 'L': max(-Lx, 0) ** 2, 'T': max(Ly, 0) ** 2, 'D': max(-Ly, 0) ** 2, 'F': max(Lz, 0) ** 2, 'B': max(-Lz, 0) ** 2}
    s = sum(w[k] * m[k] for k in w); a = 0.42 * m['T'] + 0.145 * (m['R'] + m['L'] + m['F'] + m['B']); g = 0.42 * m['D'] + 0.06 * (m['R'] + m['L'] + m['F'] + m['B'])
    E = s[..., None] * np.array(sun) + a[..., None] * np.array(sky) * np.pi + g[..., None] * np.array(gnd) * np.pi
    leaf = np.array(tint) / 0.44; bark = np.array((0.34, 0.27, 0.20)) / 0.30; k = np.clip(m['M'] / np.maximum(m['A'], 1e-3), 0, 1)[..., None]
    return E * (leaf * (1 - k) + bark * k)
def tm(c): c = np.maximum(c, 0); c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return np.clip(c, 0, 1) ** (1 / 2.2)
if __name__ == '__main__':
    outs = []; bg = np.array((0.42, 0.55, 0.70)); suns = {'yandan': (0.75, 0.45, 0.48), 'karsidan': (0.25, 0.42, -0.87), 'arkamizdan': (-0.3, 0.5, 0.81), 'ogle': (0.2, 0.93, 0.3)}
    for p in sys.argv[2:]:
        m = load(p); n = os.path.basename(p); t = TINT[[k for k in TINT if n.startswith(k)][0]]; row = []
        for s in suns.values(): L = np.array(s) / np.linalg.norm(s); c = shade(m, L, t); row.append(tm((c + bg * 0.9 * (1 - m['A'][..., None])) * 1.0))
        outs.append(np.concatenate(row, 1))
    w = max(o.shape[1] for o in outs); outs = [np.pad(o, ((0, 0), (0, w - o.shape[1]), (0, 0))) for o in outs]
    Image.fromarray((np.concatenate(outs, 0) * 255).astype(np.uint8)).save(sys.argv[1])
