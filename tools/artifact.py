#!/usr/bin/env python3
# Claude içindeki sürüm (artifact) için dosyaları hazırlar:  python3 tools/artifact.py <çıktı klasörü>
# index.html'den bağımsız siteye özgü blokları (pwa:start … pwa:end) çıkarır, js/ ve assets/ klasörlerini kopyalar.
# three.js orada CDN'den gelir; vendor/, sw.js, manifest ve görseller kopyalanmaz.
import os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    if len(sys.argv) != 2:
        sys.exit('kullanım: python3 tools/artifact.py <çıktı klasörü>')
    out = os.path.abspath(sys.argv[1])
    os.makedirs(os.path.join(out, 'js'), exist_ok=True)
    with open(os.path.join(ROOT, 'index.html'), encoding='utf-8') as f:
        html = f.read()
    html, n = re.subn(r'<!-- pwa:start.*?<!-- pwa:end -->\n', '', html, flags=re.S)
    if n != 2:
        sys.exit('index.html içinde iki pwa bloğu bekleniyordu, bulunan: %d' % n)
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(html)
    for sub, ext in (('js', ('.js',)), ('assets', ('.webp', '.json'))):
        os.makedirs(os.path.join(out, sub), exist_ok=True)
        for name in sorted(os.listdir(os.path.join(ROOT, sub))):
            if name.endswith(ext):
                shutil.copyfile(os.path.join(ROOT, sub, name), os.path.join(out, sub, name))
    print('hazır:', out)


if __name__ == '__main__':
    main()
