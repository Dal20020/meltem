# Tekneleri yalın görüntüleyicide çeker: tekne_gor.py ETİKET id,id… görünüş,görünüş… [en boy]
import sys, time
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import shot, os
from playwright.sync_api import sync_playwright
from PIL import Image
tag, ids, gs = sys.argv[1], sys.argv[2].split(','), sys.argv[3].split(',')
W = int(sys.argv[4]) if len(sys.argv) > 4 else 760; H = int(sys.argv[5]) if len(sys.argv) > 5 else 480
G = { 'kic': dict(p=[4.2, 3.6, 8.6], t=[0, 0.8, 0.6]), 'kicdik': dict(p=[1.2, 2.2, 8.5], t=[0, 0.7, 1.0]), 'yan': dict(p=[14, 1.6, 0], t=[0, 1.0, -0.2], fov=36), 'yantam': dict(p=[26, 3, 0], t=[0, 5.2, 0], fov=34), 'bas': dict(p=[6, 2.6, -8.4], t=[0, 0.8, -0.6]), 'ust': dict(p=[0.01, 15.5, 0.2], t=[0, 0, 0], fov=30, yelken=False), 'guverte': dict(p=[2.7, 3.4, 3.9], t=[0, 0.7, -0.6], fov=45), 'havuz': dict(p=[1.6, 2.5, 5.0], t=[0, 0.5, 1.6], fov=48), 'kamara': dict(p=[3.6, 2.0, 1.0], t=[0, 1.0, -0.4], fov=42), 'onden': dict(p=[2.2, 2.5, -5.4], t=[0, 0.9, -1.2], fov=46), 'tam1': dict(p=[11, 4.0, 11], t=[0, 3.6, 0], fov=48), 'lod1': dict(p=[11, 4.0, 11], t=[0, 3.6, 0], fov=48, lod='kaba+ince+seyir+ekip'), 'lod2': dict(p=[4.2, 3.6, 8.6], t=[0, 0.8, 0.6], lod='kaba+ince+seyir+ekip'), 'lod3': dict(p=[-9, 3, -8], t=[0, 2, 0], fov=48, lod='kaba+ince+bagli'), 'tam3': dict(p=[-9, 3, -8], t=[0, 2, 0], fov=48, yelken=False), 'omuz': dict(p=[0.35, 1.72, 1.15], t=[0.15, 1.45, 2.2], fov=30), 'omuzarka': dict(p=[0.9, 2.0, 3.4], t=[0.2, 1.45, 2.2], fov=30), 'yakin1': dict(p=[1.9, 1.9, 3.6], t=[0.1, 1.25, 2.0], fov=34), 'yakin2': dict(p=[-1.7, 1.7, 0.7], t=[0.2, 1.05, 1.7], fov=40), 'yuz': dict(p=[0.5, 1.75, 0.6], t=[0.15, 1.55, 2.2], fov=22), 'ekip': dict(p=[3.2, 2.6, 5.4], t=[0, 0.95, 1.3], fov=38), 'ekiparka': dict(p=[-1.2, 2.1, 6.6], t=[0, 0.95, 1.2], fov=40), 'ekipon': dict(p=[-2.6, 2.4, -0.9], t=[0, 0.8, 1.7], fov=44), 'dumenci': dict(p=[0.35, 1.5, 3.2], t=[0, 1.05, -2], fov=62), 'borda': dict(p=[5.2, 1.1, 1.2], t=[0, 0.45, -0.3], fov=30), 'bastan': dict(p=[1.4, 1.3, -7.6], t=[0, 0.7, -3.2], fov=36), 'kicyakin': dict(p=[1.9, 1.7, 6.3], t=[0, 0.6, 2.9], fov=40), 'arma': dict(p=[18, 7, 14], t=[0, 5.5, 0], fov=40) }
port = shot.serve()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server', '--disable-background-networking'])
    pg = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1).new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:500])); pg.on('console', lambda m: errs.append(m.type + ': ' + m.text[:600]) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GPU stall' not in m.text else None)
    pg.goto(f'http://127.0.0.1:{port}/tools/tekne.html')
    try: pg.wait_for_function('window.__ready===true', timeout=60000)
    except Exception as e: print('açılmadı', errs[:5]); sys.exit(1)
    ims = []
    for i in ids:
        for g in gs:
            t = time.time(); r = pg.evaluate('([i, o]) => goster(i, o)', [i, G[g]]); f = f'/tmp/tg_{i}_{g}.png'; pg.screenshot(path=f); ims.append(f); print(i, g, r, '%.1f s' % (time.time() - t))
    print('hatalar:', list(dict.fromkeys(errs))[:6]); b.close()
I = [Image.open(f).convert('RGB') for f in ims]; c = len(gs) if len(gs) > 1 else min(len(I), 3 if len(I) > 4 else 2); c = min(c, len(I)); r = (len(I) + c - 1) // c
S = Image.new('RGB', (W * c + 4 * (c - 1), H * r + 4 * (r - 1)), (20, 20, 20))
for k, im in enumerate(I): S.paste(im, ((k % c) * (W + 4), (k // c) * (H + 4)))
S.save(f'/tmp/tg_{tag}.png'); print('yazıldı', S.size)
