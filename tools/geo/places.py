"""Saronik Körfezi: yer adları, zirve adları, yerleşimler, fenerler ve nirengi yapıları (enlem, boylam).
build.py bunları yerel metreye çevirir ve ölçülmüş yükseklik verisine (SRTM) oturtur.

Konumlar yaklaşık verilmiştir (±birkaç yüz metre); build.py zirveleri en yakın gerçek tepeye, fenerleri burnun ucuna taşır.
Fener ışık karakterleri: Russ Rowlett, The Lighthouse Directory (Lighthouses of Southern Greece), 30.12.2026'da okundu.
Kırmızı/beyaz sektörlü fenerlerin sektör sınırları kaynakta yoktur; oyunda bu fenerler her yönden beyaz görünür.
"""

# ad, enlem, boylam, tür, önem (1 en önemli), hedef olarak seçilebilir mi
PLACES = [
    ('Pire', 37.9400, 23.6240, 'liman', 1, True),
    ('Zea', 37.9335, 23.6490, 'marina', 3, True),
    ('Mikrolimano', 37.9345, 23.6615, 'marina', 4, False),
    ('Flisvos', 37.9290, 23.6840, 'marina', 4, False),
    ('Alimos', 37.9110, 23.7010, 'marina', 3, True),
    ('Glyfada', 37.8640, 23.7400, 'marina', 3, False),
    ('Vouliagmeni', 37.8060, 23.7780, 'marina', 3, True),
    ('Varkiza', 37.8170, 23.8030, 'kasaba', 5, False),
    ('Sounion Burnu', 37.6502, 24.0246, 'burun', 2, True),
    ('Lavrio', 37.7130, 24.0600, 'liman', 3, False),
    ('Atina', 37.9800, 23.7300, 'sehir', 1, False),
    ('Salamis', 37.9300, 23.4700, 'ada', 2, False),
    ('Salamina', 37.9640, 23.4950, 'kasaba', 5, False),
    ('Psyttaleia', 37.9410, 23.5880, 'adacik', 5, False),
    ('Elefsina', 38.0390, 23.5400, 'liman', 4, False),
    ('Megara', 37.9960, 23.3450, 'kasaba', 4, False),
    ('Egina', 37.7460, 23.4270, 'liman', 1, True),
    ('Agia Marina', 37.7420, 23.5390, 'kasaba', 4, True),
    ('Perdika', 37.6900, 23.4530, 'liman', 3, True),
    ('Souvala', 37.7730, 23.4860, 'kasaba', 5, False),
    ('Moni', 37.6890, 23.4290, 'adacik', 5, False),
    ('Angistri', 37.7060, 23.3640, 'liman', 2, True),
    ('Methana', 37.5780, 23.3900, 'liman', 2, True),
    ('Poros', 37.4990, 23.4560, 'liman', 1, True),
    ('Galatas', 37.4940, 23.4480, 'kasaba', 5, False),
    ('Skyli Burnu', 37.4330, 23.5350, 'burun', 3, False),
    ('Hydra', 37.3520, 23.4660, 'liman', 1, True),
    ('Mandraki', 37.3570, 23.4890, 'koy', 5, False),
    ('Dokos', 37.3400, 23.3300, 'ada', 3, False),
    ('Ermioni', 37.3850, 23.2520, 'liman', 2, True),
    ('Porto Heli', 37.3240, 23.1480, 'liman', 2, True),
    ('Spetses', 37.2640, 23.1630, 'liman', 1, True),
    ('Spetsopoula', 37.2180, 23.1650, 'adacik', 5, False),
    ('Palaia Epidavros', 37.6370, 23.1600, 'liman', 2, True),
    ('Korfos', 37.7620, 23.1280, 'liman', 3, True),
    ('Korint Kanalı', 37.9170, 23.0090, 'kanal', 2, True),
    ('Agioi Theodoroi', 37.9280, 23.1450, 'kasaba', 5, False),
    ('Makronisos', 37.7000, 24.1200, 'ada', 4, False),
    ('Ag. Georgios', 37.4700, 23.9300, 'ada', 4, False),
    ('Fleves', 37.7700, 23.7620, 'adacik', 5, False),
    ('Patroklos', 37.6520, 23.9480, 'adacik', 5, False),
]

# ad, enlem, boylam, yükseklik (m), büyük yarıçap (km), küçük yarıçap (km), büyük eksenin pusula yönü (°)
# Haritada adı ve ölçülmüş yüksekliği gösterilen zirveler: ad, enlem, boylam (yaklaşık), arama yarıçapı km (build.py bu çevredeki en yüksek noktaya taşır)
SUMMITS = [
    ('Ymittos', 37.944, 23.816, 2.0), ('Aigaleo', 38.005, 23.635, 3.0), ('Geraneia', 38.020, 23.130, 3.0),
    ('Arachnaio', 37.667, 22.955, 6.0), ('Ortholithi', 37.550, 23.215, 5.0), ('Didyma', 37.470, 23.180, 6.0), ('Aderes', 37.435, 23.360, 5.0),
    ('Mavrovuni', 37.905, 23.465, 2.0), ('Oros', 37.7045, 23.4935, 2.0), ('Helona', 37.615, 23.355, 2.5), ('Vigla', 37.523, 23.482, 2.0),
    ('Eros', 37.3275, 23.470, 2.5), ('Dokos', 37.337, 23.335, 2.5), ('Spetses', 37.252, 23.128, 3.0), ('Paneio', 37.785, 23.935, 4.0),
]

# ad, enlem, boylam, yarıçap (km), yoğunluk (0..1), biçem
TOWNS = [
    ('Pire', 37.945, 23.645, 3.0, 1.0, 'kent'),
    ('Atina', 37.985, 23.735, 8.0, 1.0, 'kent'),
    ('Faliro-Kallithea', 37.935, 23.695, 2.6, 1.0, 'kent'),
    ('Alimos-Elliniko', 37.905, 23.725, 2.6, 0.9, 'kent'),
    ('Glyfada', 37.868, 23.755, 2.6, 0.9, 'kent'),
    ('Voula-Vouliagmeni', 37.835, 23.778, 2.4, 0.7, 'kent'),
    ('Varkiza', 37.820, 23.805, 0.8, 0.6, 'kasaba'),
    ('Perama-Keratsini', 37.962, 23.590, 2.4, 0.95, 'kent'),
    ('Salamina', 37.965, 23.495, 1.5, 0.8, 'kasaba'),
    ('Selinia', 37.935, 23.535, 0.8, 0.6, 'kasaba'),
    ('Elefsina', 38.042, 23.540, 2.2, 0.8, 'kent'),
    ('Megara', 37.996, 23.345, 1.6, 0.7, 'kasaba'),
    ('Nea Peramos', 38.005, 23.420, 0.9, 0.6, 'kasaba'),
    ('Agioi Theodoroi', 37.930, 23.145, 0.9, 0.6, 'kasaba'),
    ('Kineta', 37.965, 23.205, 0.7, 0.4, 'kasaba'),
    ('Isthmia', 37.915, 23.000, 0.8, 0.5, 'kasaba'),
    ('Korfos', 37.762, 23.127, 0.35, 0.7, 'kasaba'),
    ('Nea Epidavros', 37.677, 23.148, 0.4, 0.6, 'kasaba'),
    ('Palaia Epidavros', 37.637, 23.158, 0.5, 0.7, 'kasaba'),
    ('Egina', 37.746, 23.431, 0.95, 0.9, 'ada'),
    ('Agia Marina', 37.743, 23.536, 0.45, 0.7, 'ada'),
    ('Souvala', 37.772, 23.486, 0.4, 0.6, 'ada'),
    ('Perdika', 37.690, 23.455, 0.3, 0.7, 'ada'),
    ('Skala (Angistri)', 37.706, 23.364, 0.35, 0.7, 'ada'),
    ('Megalochori (Angistri)', 37.708, 23.338, 0.3, 0.6, 'ada'),
    ('Methana', 37.578, 23.388, 0.45, 0.8, 'ada'),
    ('Poros', 37.4995, 23.4545, 0.5, 1.0, 'poros'),
    ('Galatas', 37.495, 23.446, 0.55, 0.7, 'kasaba'),
    ('Hydra', 37.3495, 23.4655, 0.62, 1.0, 'hydra'),
    ('Kamini', 37.3465, 23.4530, 0.25, 0.7, 'hydra'),
    ('Ermioni', 37.385, 23.250, 0.55, 0.8, 'kasaba'),
    ('Kranidi', 37.380, 23.160, 0.8, 0.7, 'kasaba'),
    ('Porto Heli', 37.324, 23.146, 0.7, 0.7, 'kasaba'),
    ('Kosta', 37.289, 23.146, 0.3, 0.5, 'kasaba'),
    ('Spetses', 37.262, 23.160, 1.1, 0.9, 'spetses'),
    ('Lavrio', 37.714, 24.056, 0.9, 0.8, 'kasaba'),
    ('Anavyssos', 37.725, 23.945, 0.9, 0.6, 'kasaba'),
    ('Saronida', 37.745, 23.910, 0.6, 0.6, 'kasaba'),
    ('Lagonisi', 37.780, 23.890, 0.8, 0.5, 'kasaba'),
    ('Koropi-Markopoulo', 37.890, 23.900, 3.5, 0.5, 'kasaba'),
]

# Yumuşatmanın kapattığı ya da kaynak veride hiç olmayan liman ağızları ve havuzları: elle açılır (yerel metre: x doğu, z güney).
# ('kanal', x1, z1, x2, z2, genişlik) ya da ('havuz', x, z, yarıçap). Konumlar bilinen coğrafyaya göre yaklaşık yerleştirilmiştir.
# Veride (90 m) görünmeyen ya da kapalı kalan liman havuzları: elle açılır. Yerel metre (x doğu, z güney).
#   ('havuz', x, z, yarıçap)   ('kanal', x1, z1, x2, z2, genişlik)
CUTS = [
    ('havuz', 13060, -31730, 170), ('kanal', 13060, -31730, 13200, -31380, 105),      # Zea (Paşalimanı)
    ('havuz', 14198, -31840, 140), ('kanal', 14198, -31840, 14240, -31600, 115),      # Mikrolimano
    ('havuz', -3008, 33250, 108), ('kanal', -3008, 33250, -3008, 33080, 92),           # Hydra limanı (veride çentik var; genişletilir)
]

# Fenerler. Karakter ve yapı bilgisi The Lighthouse Directory'den; konum burnun adına göre kıyı verisinde bulunur.
#   ad, enlem, boylam (yaklaşık), arama yarıçapı m, burnun baktığı yön ° (None: en yakın kıyı),
#   karakter (harita yazısı), renk, grup çakma sayısı, periyot s, uzun çakma süresi s (yoksa None), odak yüksekliği m,
#   kule ('yuvarlak' | 'kare'), kule boyu m, kule rengi, kubbe rengi, bekçi evi var mı, sınıf ('ana' | 'liman')
LIGHTS = [
    ('Psyttaleia', 37.9410, 23.5880, 1500, 105, 'Fl(2) W 15s 47m', 'W', 2, 15, None, 47, 'yuvarlak', 14, 'beyaz', 'yeşil', False, 'ana'),
    ('Zourva', 37.3660, 23.5800, 2600, 60, 'Fl(3) W 20s 36m 17M', 'W', 3, 20, None, 36, 'kare', 9, 'taş', 'yeşil', True, 'ana'),
    ('Dana', 37.5170, 23.4220, 3000, 270, 'Fl WR 4s 31m', 'W', 1, 4, None, 31, 'kare', 9, 'taş', 'kırmızı', False, 'ana'),
    ('Dokos', 37.3370, 23.3450, 2600, 80, 'Fl(2) WR 12s 23m', 'W', 2, 12, None, 23, 'yuvarlak', 9, 'taş', 'beyaz', True, 'ana'),
    ('Spetses', 37.2635, 23.1695, 700, 50, 'Fl WR 5s 27m', 'W', 1, 5, None, 27, 'yuvarlak', 10, 'beyaz', 'yeşil', False, 'ana'),
    ('Koghi', 37.8720, 23.4550, 2600, 170, 'Fl W 4s 33m', 'W', 1, 4, None, 33, 'yuvarlak', 12, 'taş', 'yeşil', False, 'ana'),
    ('Plakakia', 37.7550, 23.4200, 1500, 290, 'Fl(2) W 15s 11m', 'W', 2, 15, None, 11, 'yuvarlak', 6, 'beyaz', 'beyaz', False, 'ana'),
    ('Ag. Georgios', 37.4700, 23.9300, 5000, 135, 'Fl(2) W 15s 145m', 'W', 2, 15, None, 145, 'yuvarlak', 10, 'beyaz', 'beyaz', True, 'ana'),
    ('Pire güney mendirek', 37.9368, 23.6238, 500, None, 'LFl G 6s 14m', 'G', 1, 6, 2.0, 14, 'yuvarlak', 10, 'beyaz-yeşil', 'yeşil', False, 'liman'),
    ('Pire kuzey mendirek', 37.9432, 23.6238, 500, None, 'LFl R 6s 14m', 'R', 1, 6, 2.0, 14, 'yuvarlak', 10, 'beyaz-kırmızı', 'kırmızı', False, 'liman'),
]

# Nirengi yapıları (denizden tanınan): tür, ad, enlem, boylam, yerleştirme ('tepe': R m içindeki en yüksek nokta | 'kıyı': en yakın kıyı, içeri m), R/içeri
#   tapınak ölçüleri: uzun kenar m, kısa kenar m, sütun boyu m, uzun kenarda/kısa kenarda sütun sayısı, ayakta kalan oran, uzun eksen yönü °
LANDMARKS = [
    ('tapınak', 'Poseidon Tapınağı', 37.6502, 24.0246, 'tepe', 260, dict(L=31.1, W=13.5, H=6.1, nl=13, nw=6, ayakta=0.5, yon=110)),
    ('tapınak', 'Aphaia Tapınağı', 37.7543, 23.5330, 'tepe', 320, dict(L=28.8, W=13.8, H=5.3, nl=12, nw=6, ayakta=0.8, yon=75)),
    ('tapınak', 'Parthenon', 37.9715, 23.7267, 'tepe', 260, dict(L=69.5, W=30.9, H=10.4, nl=17, nw=8, ayakta=0.9, yon=80)),
    ('sütun', 'Kolona', 37.7505, 23.4223, 'kıyı', 70, dict(H=8.0)),
    ('saat kulesi', 'Poros saat kulesi', 37.4990, 23.4553, 'tepe', 230, dict(H=11.0)),
    ('çan kulesi', 'Hydra manastır çan kulesi', 37.3492, 23.4657, 'kıyı', 45, dict(H=19.0)),
    ('değirmen', 'Hydra değirmenleri', 37.3510, 23.4630, 'tepe', 150, dict(adet=2)),
    ('şapel', 'Ag. Nikolaos (Egina)', 37.7455, 23.4262, 'kıyı', 25, dict()),
    ('şapel', 'Ag. Georgios (Likavittos)', 37.9819, 23.7433, 'tepe', 300, dict()),
]

# Bitki örtüsü yoğunluğu (0 çıplak kaya .. 1 sık çam): enlem, boylam, etki yarıçapı (km), değer. Genel bilgiye dayanır.
VEG_BASE = 0.38
VEG = [
    (37.255, 23.130, 4.0, 0.80),   # Spetses: çam
    (37.520, 23.480, 4.0, 0.75),   # Poros: çam
    (37.470, 23.470, 5.0, 0.70),   # Galatas kıyısı: limonluk
    (37.695, 23.345, 3.0, 0.85),   # Angistri: çam
    (37.750, 23.470, 5.0, 0.50),   # Egina kuzey: fıstıklık
    (37.700, 23.500, 3.0, 0.32),   # Egina güney: kayalık
    (37.610, 23.360, 5.0, 0.42),   # Methana
    (37.335, 23.480, 9.0, 0.14),   # Hydra: çıplak kaya
    (37.337, 23.335, 3.5, 0.10),   # Dokos
    (37.380, 23.200, 9.0, 0.60),   # Ermionida: zeytinlik, çam
    (37.650, 23.120, 10.0, 0.65),  # Epidavros kıyısı
    (37.780, 23.080, 9.0, 0.60),   # Sofiko, Korfos
    (38.020, 23.130, 12.0, 0.70),  # Geraneia: çam ormanı
    (37.990, 23.350, 6.0, 0.45),   # Megara ovası
    (37.930, 23.460, 7.0, 0.22),   # Salamis
    (37.960, 23.700, 12.0, 0.18),  # Atina havzası
    (37.930, 23.810, 6.0, 0.48),   # Ymittos
    (37.750, 23.950, 10.0, 0.30),  # Güneydoğu Attika
    (37.660, 24.020, 4.0, 0.25),   # Sounion
    (37.700, 24.120, 6.0, 0.08),   # Makronisos
    (37.470, 23.930, 4.0, 0.06),   # Ag. Georgios
    (37.440, 23.380, 9.0, 0.45),   # Aderes
    (37.550, 23.000, 14.0, 0.50),  # Argolis içi
]
