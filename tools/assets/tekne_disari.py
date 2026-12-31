#!/usr/bin/env python3
"""On teknenin ayrıntılı ağlarını görüntüleyiciden (tools/tekne.html) dosyaya alır; tekne_lod.py bunları seyreltir.

  python3 tools/assets/tekne_disari.py <çıktı klasörü> [id,id…]

Her tekne iki durumda alınır: 'seyir' (yelkenler basılı, rüzgâr iskeleden, ekip rüzgârüstünde) ve 'bagli' (ana yelken bumbada, flok sarılı).
"""
import sys, os, base64, json, threading, functools, http.server
import numpy as np
from playwright.sync_api import sync_playwright
KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); CIK = sys.argv[1]; os.makedirs(CIK, exist_ok=True)
IDS = sys.argv[2].split(',') if len(sys.argv) > 2 else ['b55', 'b65', 'b76', 'b86', 'b95', 'b104', 'b116', 'b125', 'b137', 'b152']
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=KOK)); threading.Thread(target=srv.serve_forever, daemon=True).start()
d = lambda s, t: np.frombuffer(base64.b64decode(s), t)
SEYIR = {'boom': 0.78, 'jib': 0.62, 'camber': 1, 'jibCamber': 1, 'twist': 14, 'depthMain': 0.13, 'depthLow': 0.13, 'depthUp': 0.13, 'depthJib': 0.14}; BAGLI = {'boom': 0.0, 'jib': 0.0, 'camber': 0, 'jibCamber': 0, 'twist': 0}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--no-proxy-server']); pg = b.new_page(viewport={'width': 320, 'height': 240}); hata = []
    pg.on('pageerror', lambda e: hata.append(str(e)[:300])); pg.goto(f'http://127.0.0.1:{srv.server_port}/tools/tekne.html'); pg.wait_for_function('window.__ready===true', timeout=90000)
    for i in IDS:
        for durum, S, yel in (('seyir', SEYIR, True), ('bagli', BAGLI, False)):
            Q = pg.evaluate('([i, o]) => disari(i, o)', [i, {'s': S, 'yelken': yel}]); R = Q['ag']; D = {}; M = []
            if yel: [open(f'{CIK}/{i}_{k}.png', 'wb').write(base64.b64decode(v.split(',')[1])) for k, v in Q['resim'].items()]
            for k, r in enumerate(R):
                M.append({q: r[q] for q in ('mat', 'ad', 'arma', 'n', 'rough', 'metal', 'tul')}); D[f'p{k}'] = d(r['p'], '<f4').reshape(-1, 3); D[f'q{k}'] = d(r['q'], '<f4').reshape(-1, 3); D[f'c{k}'] = d(r['c'], 'u1').reshape(-1, 3); D[f'i{k}'] = d(r['i'], '<u4').reshape(-1, 3)
                if r['uv']: D[f'u{k}'] = d(r['uv'], '<f4').reshape(-1, 2)
            if yel:
                E = pg.evaluate('([i, o]) => ekipDisari(i, o)', [i, {'s': S, 'crew': -1}])
                for k, r in enumerate(E): D[f'ep{k}'] = d(r['p'], '<f4').reshape(-1, 3); D[f'er{k}'] = d(r['r'], '<f4').reshape(-1, 3); D[f'et{k}'] = d(r['tur'], '<f4'); D[f'ei{k}'] = d(r['i'], '<u4').reshape(-1, 3)
                D['ekip'] = json.dumps([{'renk': r['renk'], 'ko': r['ko']} for r in E])
            D['bilgi'] = json.dumps(M); np.savez(f'{CIK}/{i}_{durum}.npz', **D); print(i, durum, len(M), 'ağ', sum(m['n'] for m in M), 'köşe', sum(len(D[f'i{k}']) for k in range(len(M))), 'üçgen', flush=True)
    print('hatalar', hata[:4]); b.close()
