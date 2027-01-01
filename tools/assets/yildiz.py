# Yıldız kataloğu → assets/yildiz.bin. Kaynak: d3-celestial (BSD-3, Olaf Frohn), data/stars.6.json: Hipparcos'tan 6. kadire kadar yıldızlar.
# yildiz.py stars.6.json yildiz.bin      kayıt (6 bayt): sağ açıklık u16 (360°), dik açıklık i16 (90°), kadir u8 ((m + 2) · 30), renk u8 ((B−V + 0,5) · 80)
import sys, json, struct
F = json.load(open(sys.argv[1], encoding='utf-8'))['features']; Y = []
for f in F:
    ra, dec = f['geometry']['coordinates']; m = float(f['properties']['mag']); bv = float(f['properties'].get('bv') or 0.5)
    Y.append((m, ra % 360, dec, bv))
Y.sort(); B = b''.join(struct.pack('<HhBB', min(65535, round(ra / 360 * 65535)), round(dec / 90 * 32767), max(0, min(255, round((m + 2) * 30))), max(0, min(255, round((bv + 0.5) * 80)))) for m, ra, dec, bv in Y)
open(sys.argv[2], 'wb').write(B); print(len(Y), 'yıldız', len(B), 'bayt', 'en parlak', Y[:3])
