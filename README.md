# Meltem yelken simülatörü

Telefonda oynanan üç boyutlu yelkenli simülatörü. Saronik Körfezi'nde, Pire açığından başlar; Egina, Poros, Hydra, Spetses gerçek yerlerinde. 7,6 m bir sloop: mandar, ıskota, bumba baskısı, kıç ıstralya, camadan… her halat parmakla çekilir. Başında adım adım yelken eğitimi var.

## Telefona ekleme (iPhone)

Sitenin adresini Safari'de aç → Paylaş → Ana Ekrana Ekle → Ekle. Simgeden tam ekran açılır; bir kez açıldıktan sonra internetsiz de çalışır. Yeni sürümler kendiliğinden iner: açılış ekranındayken hemen geçer, seyir sırasında menüde "Şimdi yenile" düğmesi çıkar.

## Yapı

- `index.html`: sayfa, arayüz ve stil
- `js/`: oyun (fizik, tekne modeli, arma, deniz, gökyüzü, ışın izleme, arayüz, eğitim, ses)
- `js/geodata.js`, `js/geo.js`, `js/terrain.js`, `js/chart.js`: Saronik haritası (kıyı verisi, arazi, harita ekranı); ayrıntı aşağıda
- `tools/geo/`: harita verisini üreten betikler; `vendor/gshhg/`: kıyı verisinin kaynağı ve lisansı
- `vendor/three.module.min.js`: three.js r170 (MIT lisansı: `vendor/THREE-LICENSE.txt`)
- `sw.js`, `manifest.webmanifest`, `icons/`, `splash/`: ana ekran uygulaması, çevrimdışı önbellek ve güncelleme
- `tools/stamp.py`: sürüm damgası; her yayından önce çalıştırılır
- `tools/artifact.py`: Claude içindeki sürüm için dosyaları hazırlar (`index.html` içindeki `pwa:start … pwa:end` bloklarını çıkarır)
- `tools/art/`: simge çizimi (`icon.svg`) ve görsel üretimi (`make_art.py`)
- `tools/tests/`: başsız Chrome sınamaları

## Harita (Saronik Körfezi)

- Koordinat: x doğu, z güney, metre; başlangıç 37,65°K 23,50°D (enine Merkator, WGS84). Oyun alanı 112 × 112 km.
- Kıyı çizgisi gerçek veridir: GSHHG tam çözünürlük (Wessel & Smith, LGPL; `vendor/gshhg/NOTICE.txt`). Kaynak yaklaşık 250 m'lik basamaklı olduğu için yumuşatılır; küçük limanlar veride yoktur. Pire ana limanı, Zea, Mikrolimano, Poros boğazı ve Hydra limanı `tools/geo/places.py` içindeki `CUTS` ile elle açılmıştır.
- Arazi ölçülmüş yükseklik verisi değildir: `tools/geo/places.py` içindeki zirvelerin bilinen yüksekliklerinden, kıyıya uzaklıktan ve akış birikimiyle oyulan vadilerden üretilir (`js/geo.js`).
- Deniz derinliği kıyıya uzaklıktan türetilir (gerçek harita derinliği değil). Karaya oturma ve sığ su uyarısı bu türetilmiş derinliğe göredir.
- Deniz durumu rüzgârüstündeki açık su mesafesine (fetch) göre sınırlanır: kıyı altında ve limanda su düzdür, açıldıkça dalga büyür.
- Görüntü başlangıcı tekneyle birlikte 1000 m'lik adımlarla kayar (tek duyarlıklı gölgelendiricilerde ince dokular bozulmasın diye); harita, dalga fazları ve kayıt mutlak konumu kullanır.
- Konum 15 saniyede bir ve sayfa kapanırken tarayıcıya kaydedilir (`meltem.voyage`); açılışta "Seyre devam et" çıkar.

Veriyi yeniden üretmek için (`pip install numpy scipy pillow shapely pyproj contourpy basemap-data-hires`):

```
python3 tools/geo/extract.py <.../basemap_data/gshhs_f.dat> <.../basemap_data/gshhsmeta_f.dat> /tmp/saronic_raw.json
python3 tools/geo/build.py /tmp/saronic_raw.json js/geodata.js /tmp/onizleme
```

## Geliştirme

1. Dosyaları değiştir.
2. `python3 tools/stamp.py` (sürüm tarihini ve dosya özetlerini yazar; içerik değişmediyse hiçbir şey değişmez).
3. Gönder: `git push origin main main:gh-pages` (site `gh-pages` dalından yayınlanır: https://dal20020.github.io/meltem/). Telefondaki uygulama bir sonraki açılışta yeni sürümü indirir.

`sw.js` her dosyayı özetiyle doğrular: yarım ya da karışık bir yayın telefona kurulmaz, çalışan sürüm yerinde kalır.

## Sınamalar

`tools/tests/` içindeki betikler Python, Playwright ve sistemdeki Chrome ile çalışır; `/home/claude/sailtest` yolunu varsayar:

```
ln -s "$(pwd)/tools/tests" /home/claude/sailtest
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_pwa.py      # kurulum, çevrimdışı, güncelleme
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_flow.py     # eğitimin baştan sona akışı
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_ui.py       # dokunma ve menü etkileşimleri
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_touch.py    # ham dokunma hareketleri
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_chart.py     # harita ekranı, hedef, kayan merkez, kayıt ve devam
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_map.py       # Pire, Egina, Hydra, Poros görüntüleri
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_live.py     # gerçek döngüyle açılış
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_safe.py dikey   # çentik paylarıyla düzen (yatay için: yatay)
node tools/tests/trim_table.mjs                         # her ince ayar halatının hız, yatma ve dümene etkisi (tarayıcı gerekmez)
```
