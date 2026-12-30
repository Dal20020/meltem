# Görünüm listesi üretir: ad, tekne konumu (ax, az), bakılan nokta (tx, tz) → pruva açısı hesaplanır.
import json, math, sys
def V(name, ax, az, tx, tz, mode='takip', pitch=0.08, time='gunduz', weather='acik', wdir=25, wkn=11, yaw=0, dist=16):
    hdg = math.degrees(math.atan2(tx - ax, -(tz - az))) % 360
    return [name, ax, az, round(hdg, 1), mode, yaw, pitch, dist, time, weather, wdir, wkn]
SETS = {
  'yapi': [
    V('zourva', 7250, 31250, 6990, 31530), V('sounion', 45900, 150, 46330, -190, time='altin', pitch=0.04), V('aphaia', 4300, -11500, 2650, -11430, pitch=0.03),
    V('hydra_ic', -3008, 33160, -3030, 33410, mode='dumenci', pitch=0.12), V('poros', -4150, 17120, -3800, 16700, pitch=0.05), V('psyttaleia', 8800, -32300, 8430, -32470, pitch=0.05),
  ],
  'gece': [
    V('zourva_gece', 7600, 30700, 6990, 31530, time='gece'), V('pire_gece', 10500, -31900, 10990, -32200, time='gece'), V('hydra_gece', -3050, 32850, -3030, 33410, time='gece'),
    V('poros_gece', -4150, 17120, -3800, 16700, time='gece'), V('dana_gece', -7600, 14200, -6850, 14710, time='gece'), V('egina_gece', -7000, -10700, -6390, -10650, time='gece'),
  ],
  'kiyi': [
    V('hydra_rihtim', -3008, 33290, -3030, 33410, mode='dumenci', pitch=0.05), V('hydra_kaya', -1900, 32600, -1700, 32900, pitch=0.05), V('zea_ic', 13060, -31700, 13060, -31900, mode='dumenci', pitch=0.05),
    V('poros_rihtim', -4320, 16900, -3900, 16760, pitch=0.04), V('hydra_ust', -3008, 33200, -3030, 33410, mode='kusbakisi', pitch=0.6, dist=60), V('egina_rihtim', -6640, -10640, -6390, -10650, pitch=0.04),
  ],
  'agac': [
    V('poros_kiyi', -7700, 14900, -7200, 15300, pitch=0.05), V('angistri_kiyi', -12700, -7500, -12300, -7000, pitch=0.05), V('hydra_kaya', -1900, 32600, -1700, 32900, pitch=0.05),
    V('spetses_kiyi', -31300, 43500, -31100, 44100, pitch=0.05), V('egina_kiyi', -1500, -14300, -1300, -13700, pitch=0.05), V('poros_bogaz', -4320, 16900, -3900, 16760, pitch=0.04),
  ],
  'kiyi2': [
    V('poros_gece', -4189, 17075, -3800, 16700, time='gece'), V('hydra_rihtim', -3008, 33290, -3030, 33410, mode='dumenci', pitch=0.05), V('poros_kiyi_yakin', -6552, 13859, -6200, 14200, pitch=0.12),
    V('pire_gece', 10500, -31900, 10990, -32200, time='gece'), V('hydra_kaya', -1750, 32720, -1650, 32900, pitch=0.08), V('hydra_ust', -3008, 33250, -3008, 33300, mode='kusbakisi', pitch=0.9, dist=45),
  ],
  'pire': [
    V('baslangic', 13400, -30800, 13100, -31700, pitch=0.08), V('dumenci', 13400, -30800, 13100, -31700, mode='dumenci', pitch=0.1), V('altin', 13400, -30800, 14200, -31800, time='altin', pitch=0.06),
    V('zea_agiz', 13230, -31250, 13060, -31730, mode='dumenci', pitch=0.08), V('liman_agzi', 10700, -32200, 11800, -32300, pitch=0.06), V('gece', 13400, -30800, 13100, -31700, time='gece', pitch=0.08),
  ],
  'doga': [
    V('hydra_kuzey', -3070, 30500, -3030, 33410, pitch=0.05), V('poros_cam', -6500, 13800, -4500, 15200, pitch=0.05), V('egina_kuzey', -3000, -15500, -2000, -12500, pitch=0.05),
    V('methana', -13500, 6500, -10500, 6000, pitch=0.05), V('spetses', -29300, 42200, -29893, 42900, pitch=0.05), V('angistri', -10500, -7500, -12000, -6200, pitch=0.05),
  ],
}
print(json.dumps(SETS[sys.argv[1]]))
