# Meltem yelken simülatörü

Telefonda oynanan üç boyutlu yelkenli simülatörü. 7,6 m bir sloop: mandar, ıskota, bumba baskısı, kıç ıstralya, camadan… her halat parmakla çekilir. Başında adım adım yelken eğitimi var.

## Telefona ekleme (iPhone)

Sitenin adresini Safari'de aç → Paylaş → Ana Ekrana Ekle → Ekle. Simgeden tam ekran açılır; bir kez açıldıktan sonra internetsiz de çalışır. Yeni sürümler kendiliğinden iner: açılış ekranındayken hemen geçer, seyir sırasında menüde "Şimdi yenile" düğmesi çıkar.

## Yapı

- `index.html`: sayfa, arayüz ve stil
- `js/`: oyun (fizik, tekne modeli, arma, deniz, gökyüzü, ışın izleme, arayüz, eğitim, ses)
- `vendor/three.module.min.js`: three.js r170 (MIT lisansı: `vendor/THREE-LICENSE.txt`)
- `sw.js`, `manifest.webmanifest`, `icons/`, `splash/`: ana ekran uygulaması, çevrimdışı önbellek ve güncelleme
- `tools/stamp.py`: sürüm damgası; her yayından önce çalıştırılır
- `tools/artifact.py`: Claude içindeki sürüm için dosyaları hazırlar (`index.html` içindeki `pwa:start … pwa:end` bloklarını çıkarır)
- `tools/art/`: simge çizimi (`icon.svg`) ve görsel üretimi (`make_art.py`)
- `tools/tests/`: başsız Chrome sınamaları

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
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_live.py     # gerçek döngüyle açılış
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_safe.py dikey   # çentik paylarıyla düzen (yatay için: yatay)
node tools/tests/trim_table.mjs                         # her ince ayar halatının hız, yatma ve dümene etkisi (tarayıcı gerekmez)
```
