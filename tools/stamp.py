#!/usr/bin/env python3
# Sürüm damgası. Her yayından (gönderimden) önce çalıştır:  python3 tools/stamp.py
# - Önbelleğe alınacak dosyaların listesini ve SHA-256 özetlerini sw.js'e yazar.
# - Menüde görünen sürüm tarihini index.html'e yazar.
# İçerik değişmediyse hiçbir şey değişmez (telefonlar boşuna güncelleme indirmez). Yine de yeni sürüm için: --force
import datetime, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
META = re.compile(rb'(<meta name="meltem-version" content=")[^"]*(" data-build=")[^"]*(">)')


def read(path):
    with open(os.path.join(ROOT, path), 'rb') as f:
        return f.read()


def cached_files():
    out = ['index.html', 'manifest.webmanifest', 'vendor/three.module.min.js']
    out += sorted('js/' + f for f in os.listdir(os.path.join(ROOT, 'js')) if f.endswith('.js'))
    out += sorted('icons/' + f for f in os.listdir(os.path.join(ROOT, 'icons')) if f.endswith('.png'))
    out += sorted('assets/' + f for f in os.listdir(os.path.join(ROOT, 'assets')) if f.endswith(('.webp', '.json', '.bin')))
    return out


def now_text():
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo('Europe/Istanbul')).strftime('%d.%m.%Y %H:%M')
    except Exception:
        return datetime.datetime.now().strftime('%d.%m.%Y %H:%M')


def main():
    index = read('index.html')
    if len(META.findall(index)) != 1:
        sys.exit('index.html içinde tek bir meltem-version satırı olmalı')
    names = cached_files()
    # İçerik kimliği: sürüm satırı boşken bütün dosyaların özeti.
    neutral = META.sub(rb'\1\2\3', index)
    h = hashlib.sha256()
    for n in names:
        h.update(n.encode() + b'\0' + hashlib.sha256(neutral if n == 'index.html' else read(n)).digest())
    content = h.hexdigest()[:16]

    sw = read('sw.js').decode('utf-8')
    old_version = re.search(r"const VERSION = '([^']*)';", sw).group(1)
    old_content = re.search(r"const CONTENT = '([^']*)';", sw).group(1)
    same = content == old_content and old_version and '--force' not in sys.argv
    version = old_version if same else now_text()

    build = content + '-' + re.sub(r'\D', '', version)          # sw.js içindeki BUILD ile aynı kural
    index = META.sub(lambda m: m.group(1) + version.encode() + m.group(2) + build.encode() + m.group(3), index)
    with open(os.path.join(ROOT, 'index.html'), 'wb') as f:
        f.write(index)
    listing = [[n, hashlib.sha256(index if n == 'index.html' else read(n)).hexdigest(), len(index if n == 'index.html' else read(n))] for n in names]
    sw = re.sub(r"const VERSION = '[^']*';", lambda m: "const VERSION = '%s';" % version, sw, count=1)
    sw = re.sub(r"const CONTENT = '[^']*';", lambda m: "const CONTENT = '%s';" % content, sw, count=1)
    sw, n = re.subn(r"const FILES = \[.*?\];\n", lambda m: 'const FILES = ' + json.dumps(listing, separators=(',', ':')) + ';\n', sw, count=1, flags=re.S)
    if n != 1:
        sys.exit('sw.js içinde FILES satırı bulunamadı')
    with open(os.path.join(ROOT, 'sw.js'), 'w', encoding='utf-8') as f:
        f.write(sw)
    size = sum(len(read(n)) for n in names)
    print('sürüm %s · içerik %s · %d dosya, %.0f KB · %s' % (version, content, len(names), size / 1024, 'değişmedi' if same else 'yeni sürüm'))


if __name__ == '__main__':
    main()
