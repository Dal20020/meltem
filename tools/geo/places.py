"""Saronik Körfezi: yer adları, zirveler ve yerleşimler (enlem, boylam). build.py bunları yerel metreye çevirir.

Zirve yükseklikleri bilinen değerlerdir; konumlar yaklaşık (±1 km). Arazi bu zirvelerden üretilir (ölçülmüş yükseklik verisi değil).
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
PEAKS = [
    # Attika
    ('Ymittos', 37.944, 23.816, 1026, 6.5, 2.0, 12),
    ('Güney Ymittos', 37.872, 23.805, 770, 3.5, 1.6, 12),
    ('Aigaleo', 38.005, 23.635, 468, 5.0, 1.4, 48),
    ('Likavittos', 37.982, 23.743, 277, 0.55, 0.45, 0),
    ('Akropolis', 37.9715, 23.7267, 156, 0.28, 0.2, 80),
    ('Filopappu', 37.967, 23.721, 147, 0.4, 0.3, 0),
    ('Turkovunya', 38.010, 23.760, 338, 1.5, 0.7, 20),
    ('Kastella', 37.9395, 23.6565, 87, 0.42, 0.34, 0),
    ('Pire yarımadası', 37.9330, 23.6330, 45, 1.1, 0.6, 70),
    ('Kavuri', 37.823, 23.775, 120, 1.6, 1.0, 20),
    ('Vari tepeleri', 37.835, 23.815, 330, 2.6, 1.6, 20),
    ('Paneio', 37.785, 23.935, 648, 4.0, 2.4, 20),
    ('Merenta', 37.855, 23.955, 613, 3.0, 2.0, 30),
    ('Attika Olimposu', 37.745, 23.925, 487, 2.6, 1.8, 0),
    ('Lavreotiki', 37.700, 24.010, 356, 3.5, 2.4, 10),
    ('Sounion', 37.6506, 24.0244, 65, 0.30, 0.22, 20),
    ('Makronisos', 37.705, 24.118, 281, 6.0, 1.3, 12),
    ('Patroklos', 37.652, 23.948, 240, 1.1, 0.9, 80),
    ('Fleves', 37.770, 23.762, 85, 0.6, 0.45, 30),
    ('Ag. Georgios', 37.470, 23.928, 300, 3.0, 1.0, 135),
    ('Atina havzası', 37.990, 23.720, 110, 7.0, 5.0, 30),
    ('Penteli etekleri', 38.060, 23.860, 700, 5.0, 3.5, 60),
    # Salamis ve Megaris
    ('Mavrovuni (Salamis)', 37.905, 23.465, 365, 3.8, 2.6, 60),
    ('Kuzey Salamis', 37.990, 23.425, 260, 3.2, 2.1, 70),
    ('Doğu Salamis', 37.935, 23.505, 200, 2.6, 1.7, 20),
    ('Batı Salamis', 37.935, 23.405, 250, 3.0, 1.8, 100),
    ('Psyttaleia', 37.941, 23.588, 40, 0.8, 0.35, 70),
    ('Geraneia', 38.020, 23.130, 1351, 9.0, 4.0, 82),
    ('Kakia Skala', 37.985, 23.265, 650, 4.0, 2.8, 80),
    ('Pateras etekleri', 38.090, 23.330, 900, 6.0, 3.5, 80),
    ('Megara tepeleri', 38.030, 23.400, 300, 3.5, 2.0, 80),
    # Korint ve Argolis kıyısı
    ('Oneia', 37.885, 22.985, 562, 5.5, 1.5, 85),
    ('Sofiko dağları', 37.800, 23.050, 720, 5.5, 3.5, 30),
    ('Korfos sırtı', 37.745, 23.085, 520, 3.5, 2.2, 10),
    ('Arachnaio', 37.667, 22.955, 1199, 7.5, 3.0, 85),
    ('Epidavros dağları', 37.700, 23.060, 820, 5.0, 3.2, 40),
    ('Epidavros kıyı sırtı', 37.610, 23.110, 560, 4.5, 3.0, 150),
    ('Ortholithi', 37.550, 23.215, 1107, 5.0, 2.8, 100),
    ('Didyma', 37.470, 23.180, 1121, 5.0, 3.2, 60),
    ('Aderes', 37.435, 23.360, 721, 9.0, 3.2, 82),
    ('Skyli sırtı', 37.440, 23.495, 420, 3.4, 2.2, 82),
    ('Ermioni sırtı', 37.415, 23.275, 520, 4.2, 2.6, 80),
    ('Kranidi tepeleri', 37.375, 23.165, 300, 4.5, 2.6, 30),
    ('Porto Heli', 37.315, 23.125, 110, 2.5, 1.6, 40),
    ('Argolis içi', 37.560, 22.980, 700, 8.0, 5.0, 0),
    # Adalar
    ('Oros (Egina)', 37.7045, 23.4935, 532, 3.2, 2.8, 70),
    ('Egina yaylası', 37.752, 23.505, 290, 4.5, 3.5, 80),
    ('Egina batı', 37.735, 23.455, 150, 3.0, 2.2, 0),
    ('Moni', 37.689, 23.428, 187, 0.9, 0.6, 100),
    ('Angistri', 37.690, 23.340, 275, 2.8, 2.0, 60),
    ('Methana (Helona)', 37.615, 23.355, 740, 4.2, 3.8, 0),
    ('Methana kuzey', 37.640, 23.345, 560, 2.8, 2.4, 0),
    ('Poros (Vigla)', 37.523, 23.482, 358, 4.2, 2.2, 78),
    ('Poros (Sferia)', 37.4995, 23.4545, 80, 0.6, 0.45, 60),
    ('Eros (Hydra)', 37.3275, 23.470, 588, 5.5, 2.3, 66),
    ('Hydra batı', 37.312, 23.405, 500, 4.0, 2.0, 66),
    ('Hydra doğu', 37.356, 23.545, 400, 4.0, 1.7, 72),
    ('Hydra Zourva', 37.366, 23.575, 300, 2.0, 1.2, 72),
    ('Dokos', 37.337, 23.335, 308, 3.0, 1.6, 85),
    ('Spetses', 37.252, 23.128, 245, 3.4, 2.6, 135),
    ('Spetsopoula', 37.218, 23.165, 90, 1.0, 0.7, 140),
    ('Trikeri', 37.270, 23.292, 120, 1.0, 0.7, 30),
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
CUTS = [
    ('kanal', 11380, -32270, 12080, -32450, 250),      # Pire ana liman ağzı
    ('havuz', 13099, -31690, 175), ('kanal', 13099, -31690, 13210, -31330, 115),      # Zea (Paşalimanı)
    ('havuz', 14198, -31840, 150), ('kanal', 14198, -31840, 14230, -31560, 130),      # Mikrolimano
    ('kanal', -3640, 17010, -3080, 17570, 230),        # Poros boğazı (Poros kasabası ile Galatas arası)
    ('havuz', -3012, 33080, 118), ('kanal', -3012, 33080, -3012, 32880, 105),          # Hydra limanı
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
