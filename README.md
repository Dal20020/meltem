# Boreas yelken simülatörü

Boreas, Yunancada poyraz demek. Depo ve site adresi eski adıyla (`meltem`) kalır: adres değişirse telefondaki uygulama güncelleme alamaz.

Telefonda oynanan üç boyutlu yelkenli simülatörü. Saronik Körfezi'nde, Pire açığından başlar; Egina, Poros, Hydra, Spetses gerçek yerlerinde. 5,5 m'den 15,2 m'ye on yelkenli: mandar, iki ana ıskota, iki flok ıskotası, pupa palangası, kıç ıstralya, camadan… her halat parmakla çekilir. Başında adım adım yelken eğitimi var (7,6 m'lik eğitim teknesiyle).

## Değişmez istekler

Her sürümde önce bunlara bakılır; sahibi bir daha söylemek zorunda kalmamalı.

- İnsanlar put gibi durmaz: konuşur, bakınır, bir şeylerle uğraşır; hareketler yinelenmez. Konuşmanın sesi ve altyazısı istenmiyor.
- Kamera titremez; gren, mercek parlaması gibi süsler konmaz. "Telefonla çekilmiş gibi" sözü yalnız gerçekçilik içindir.
- Görüntü canlı çekilmiş video gibi olacak: en yüksek grafik, optik, ışık. iPhone'da hazır bulunmayan teknik (DLSS, ışın ve yol izleme) taklit edilerek kurulur, güncel tutulur. Her sürümde o an en yapay duran şey bulunup düzeltilir.
- Her şey gerçek hayattaki gibi ve mantıklı: halatların işlevi, sırası, yükü; rüzgâr, deniz, tekne fiziği; adaların kayası, bitkisi, evi, sokağı; kayalıklar ve hava.
- Ekip gerçek insandır: emri alınca kalkar, halatın başına gider, insan hızında çalışır; sayısı teknenin boyuna göredir ve iş yükü buna göre paylaşılır. Hareketleri insan hareketi olacak.
- Bir halat çekilince karşısındaki laçka olur; sırası gelmeyen halat gelmez, nedeni yazar.
- Eğitim, yelkeni hiç bilmeyen birinin anlayacağı ayrıntıda olacak.
- Tekneler, gemiler, binalar özgün tasarım; gerçek marka ve birebir kopya yok.
- Güncelleme telefona kendiliğinden gelir. iPhone 14'te akıcı çalışır.

## Telefona ekleme (iPhone)

Sitenin adresini Safari'de aç → Paylaş → Ana Ekrana Ekle → Ekle. Simgeden tam ekran açılır; bir kez açıldıktan sonra internetsiz de çalışır. Yeni sürüm her açılışta sorulur ve kendiliğinden iner; açılış ekranında kaç MB indiği görünür. Yalnız değişen dosyalar iner, bağlantı koparsa inenler durur ve kaldığı yerden sürer. İnince açılış ekranındaysa oyun kendisi yenilenir, seyirdeyse "Güncelle" düğmesi çıkar.

## Yapı

- `index.html`: sayfa, arayüz ve stil
- `js/`: oyun (fizik, tekne modeli, arma, deniz, gökyüzü, ışın izleme, arayüz, eğitim, ses)
- `js/boats.js`, `js/hull.js`, `js/guverte.js`, `js/govde.js`, `js/donanim.js`, `js/boatmodel.js`: filo (on tekne), gövde formu, güverte planları, gövde ağları, donanım, modelin kurulması; ayrıntı aşağıda
- `js/ocean.js`, `js/oceanworker.js`, `js/waves.js`, `js/water.js`: deniz; ayrıntı aşağıda
- `js/geodem.js`, `js/geodata.js`, `js/geo.js`, `js/terrain.js`, `js/chart.js`: Saronik haritası (ölçülmüş yükseklik, kıyı, arazi, harita ekranı); ayrıntı aşağıda
- `js/relief.js`, `js/jeo.js`, `js/flora.js`, `js/kiyi.js`, `js/assets.js`: adaların kabartısı, kaya türü ve bitki örtüsü, ağaçlar, kıyı kayaları, doku yükleme; ayrıntı aşağıda
- `js/kasaba.js`, `js/town.js`, `js/prims.js`, `js/anit.js`, `js/sokak.js`: kasaba planı, evler ve yüzleri, anıt yapılar, sokak eşyası ve bağlı tekneler; ayrıntı aşağıda
- `js/landmarks.js`: fenerler, tapınaklar
- `assets/`: basılmış bitki, zemin, kaya ve duvar dokuları (`tools/assets/` üretir; kaynaklar ve lisanslar `assets/NOTICE.txt`), kasaba planı `kasaba.json` (`tools/geo/kasaba.py` üretir)
- `tools/geo/`: harita verisini üreten betikler; `vendor/srtm/NOTICE.txt`: veri kaynakları ve yapılan değişiklikler
- `vendor/three.module.min.js`: three.js r170 (MIT lisansı: `vendor/THREE-LICENSE.txt`)
- `sw.js`, `manifest.webmanifest`, `icons/`, `splash/`: ana ekran uygulaması, çevrimdışı önbellek ve güncelleme
- `tools/stamp.py`: sürüm damgası; her yayından önce çalıştırılır
- `tools/artifact.py`: Claude içindeki sürüm için dosyaları hazırlar (`index.html` içindeki `pwa:start … pwa:end` bloklarını çıkarır)
- `tools/art/`: simge çizimi (`icon.svg`) ve görsel üretimi (`make_art.py`)
- `tools/tests/`: başsız Chrome sınamaları

## Deniz

- Deniz, rüzgârın ürettiği dalga tayfından kurulur (`js/ocean.js`). Tayf dört ölçeğe bölünür: 16 m ve üstü, 2-16 m, 0,3-2 m, 4-28 cm. Her ölçekte 128x128'lik kafeste yaklaşık 3200 bağımsız dalga vardır (toplam 12 bin kadar); her birinin boyu, yönü, genliği ve fazı ayrıdır ve kendi hızıyla ilerler (derin su dağılma bağıntısı, kısa çırpıntıda yüzey gerilimi).
- Tayf: tepe çevresinde JONSWAP biçimi, kısa dalgalarda doygunluk düzeyi; toplam eğim varyansı Cox-Munk ölçümlerine (0,003 + 0,00512 U10) oturtulur. Yön dağılımı tepe dalgalarında dar (uzun sırtlar), kısaldıkça geniştir. Dalga yüksekliği ve tepe dalga boyu rüzgâr hızı ile rüzgârüstündeki açık su mesafesinden gelir; ölü deniz ayrı bir dar tepedir.
- Her karede bileşenler ters Fourier dönüşümüyle toplanır: yükseklik, yatay kayma (sivri tepe, yayvan çukur), eğim ve sıkışma. Sonuç yarım duyarlıklı dokulara (bütün kademeleriyle) yazılır. Hesap iki arka plan işçisinde yapılır (`js/oceanworker.js`); işçi açılamazsa ya da sınamalarda (`?sync`, `window.__manual`) aynı kod ana iş parçacığında çalışır.
- Çizim (`js/water.js`): köşe gölgelendiricisi ilk iki ölçekle geometriyi oynatır; piksel gölgelendiricisi dört ölçeğin eğimini toplar. Uzaklaştıkça dokular kendiliğinden süzülür; süzülen eğimin varyansı (eğim karesinin ortalaması eksi ortalamanın karesi) yüzeyin pürüzüne eklenir, böylece güneş parlaması uzakta doğru genişlikte kalır. İkinci ve sonraki ölçekler hafifçe dönük iki kopya olarak, yavaş değişen ağırlıklarla örneklenir: desen kendini yinelemez.
- Tekne fiziği (`waves.height`) aynı alanlardan, aynı ara değerlemeyle su yüksekliği alır: tekne ekranda görünen dalgada yüzer.
- Köpük: yüzeyin kendi üstüne sıkıştığı yerde (dalga devrilirken) doğar. Tekne çevresindeki 160 m'lik köpük haritasında birikir, yayılır ve birkaç saniyede söner; harita dışında sıkışmanın dağılımından örneklenir. Köpük yoğunluğu hücresel dantel dokuyla eşiklenir (`makeFoamTex`).
- Sınama ve ölçüm: `node tools/tests/t_core.mjs` (doğrudan toplamla karşılaştırma, hız), `t_sea.mjs` (rüzgâra göre dalga yüksekliği ve eğim varyansı), `t_dir.mjs` (ilerleme yönü), `t_worker.py` (canlı döngüde işçiler), `t_foam.py` (köpük oranı).

## Teknenin izi

- İz dalgaları (`js/ocean.js`, `WakeField`): her tekne taşırdığı hacim kadar bir çukurla suyu iter (yüklü deplasman; gövde üç parçalı bir yayılımla temsil edilir). Yüzeyin tepkisi 128x128'lik, dünyaya sabit ve döşemeli bir kafeste (kenarı 80 K metre) her dalga bileşeni için ayrı çözülür: bileşen, çukurun kendi katsayısındaki değişimle itilir ve derin su dağılma bağıntısıyla serbestçe salınır. Pruva dalgası, V biçimli iz ve enine dalgalar bu çözümden kendiliğinden çıkar; tekne durunca yüzey düzdür.
- Doğrulama (`node tools/tests/t_wake.mjs`, `t_wakeR.mjs`): enine dalga boyu 2πU²/g ile örtüşür (5,8 knotta 5,7 m, kuram 5,8 m); izin taşıdığı enerjiden hesaplanan dalga direnci 7,6 m'lik teknede gövde hızı çevresinde deplasman ağırlığının yüzde 0,9-3'üdür (yelkenli gövde serilerindeki artık dirençle aynı aralık). Düşük hızda (Froude 0,25-0,32) model gerçekten fazla dalga üretir.
- Çizim: alan yalnız oyuncunun teknesinin çevresinde (34 K metre) kullanılır; köşe gölgelendiricisinde yükseklik, piksel gölgelendiricisinde eğim ve sıkışma deniz dalgalarına eklenir. Dik iz dalgasında köpük, deniz dalgalarındaki aynı eşikle doğar.
- Teknenin köpüğü (`js/main.js`, damgalar): kıç aynalık ve dümen ardı, omuzluklar, pruva ve rüzgâraltı borda. Şiddet Froude sayısından (0,15-0,42 arası açılır), yatma açısından ve düşmeden gelir; iz köpük haritasında yayılır ve söner.
- Başka teknelerin ve gemilerin izi (`js/gemiler.js`, `izKur`, `su`): en yakın dört gemi ve dört yelkenlinin Kelvin izi denize eklenir; yükseklik köşe, eğim piksel gölgelendiricisindedir, sırtı dikleşince köpürür. Aynı yükseklik fiziğe de girer (`waves.height`): yüz metre açıktan geçen feribotun dalgası tekneyi 5-10 saniye sonra sallar; baştan karşılanınca baş vurur, bordadan gelince yatırır.
- Sınırlar: kendi iz dalgamız bizi sallamaz; gövde biçimi ayrıntısıyla değil, hacmi ve boyutlarıyla temsil edilir; 1,7 K metreden kısa iz dalgaları çözülmez (pruvadaki kırılma köpük damgasıyla verilir).

## Görüntü

- Kare hızı iki düzendedir (`G.set.kare`, Ayarlar > Kare hızı). "En net görüntü" (varsayılan): saniyede 30 kare, telefon kamerasının video hızı; ekran kartına iki kat süre kalır ve hepsi iç çözünürlüğe gider. "Hız öncelikli": 60 kare. Ara kare üretimi yoktur: iOS Safari bir karenin ekran kartı işi bitmeden ötekini başlatmaz (WebKit, `RemoteLayerTreeDrawingArea`), araya sıkıştırılan kare asıl kareyi geciktirir.
- Göz uyumu (`js/post.js`, `G.set.gor`): pozlama ekranın parlaklık ortalamasını izler ve göz gibi gecikir (karanlığa yavaş, aydınlığa çabuk alışır); parlak gök ile gölgedeki güverte yerel ton eşlemesiyle birlikte okunur. Kamera titremesi, film greni, mercek parlaması ve kenar kayması bilerek yoktur.
- Teknenin ortam ışığı ışın izlenerek hesaplanmıştır (`assets/isik_*.webp`, `tools/assets/isik/`): on teknenin her birinin çevresindeki 48×32×128 hücreden 192'şer ışın atıldı, tekneye çarpmadan çıkanların payı ve yönü saklandı (birinci derece küresel harmonik). Oyunda gök ışığı ve yansıma ancak bu açıklık kadar girer, kapalı yönlerden teknenin kendi yüzeylerinden sekmiş ışık gelir (`isikOku`, `js/boatmodel.js`); ekip de aynı hacimden aydınlanır. Küçük parçaların dibindeki değme gölgesi güverte yükseklik haritasının ikinci kanalındadır.
- Şimşek (`js/simsek.js`): yağmurlu fırtınada (canlıda hava kodu 95 ve üstü) 10-45 saniyede bir. Üçte ikisi bulut içinde çakar, üçte biri denize iner; iki dört boşalma art arda gelir. Gök gürültüsünün kaydı, sesin yolu kadar sonra çalar (3 km için 9 saniye).
- Sahne düşük iç çözünürlükte, her karede piksel altı kaydırılarak çizilir; zamansal süper çözünürlük (`js/post.js`) önceki karelerin örnekleriyle görüntüyü ekranın çözünürlüğünde yeniden kurar. DLSS ve FSR ile aynı ilkedir (örnekler çıkış pikseline uzaklığına göre ağırlıklanır, geçmiş kübik süzgeçle okunur, hareket en yakın yüzeyin derinliğinden bulunur, geçmiş renk komşuluğun dağılımına kırpılır); yapay sinir ağı yoktur.
- Işık: ortam kapanması ve güneşe doğru kısa temas gölgesi (ekran uzayı), ışın izlemeli yelken gölgesi ve yansıması, yelkenden seken ışık (oyunda kapalı formül, fotoğraf kipinde rastgele ışın). Kamera eğrisi ortası doğrusal, parlakları yumuşak dizli bir video eğrisidir; pozlama kameranın baktığı yöne göre ayarlanır (güneşe dönünce kısılır).
- Gök: Rayleigh ve Mie saçılması, ozon soğurması, ince yüksek bulutlar; kapalı havada bulut tabanı ve gri ortam ışığı.
- Bulutlar (`js/bulut.js`): gök yarıküresi 1536² noktalık ayrı bir haritaya (kubbe) çizilir, her yönde 168'e kadar adımla yürünür, her adımda güneşe doğru altı ölçümle kendi gölgesi bulunur. Harita 72 karoda, yaklaşık 1,2 saniyede bir yenilenir; her karede gök yalnız bu haritayı okur. Haritada renk değil aydınlanma payları saklanır (doğrudan güneş, çok saçılmış güneş, gök ışığı, örtü), günün rengi okurken girer. Yumrular `assets/bulut3d.webp` içindeki iki döşenebilir hacimdendir (`tools/assets/bulut.py`). Bulut tabanda düz ve dik duvarlı, tepede yuvarlak kubbelidir: eşik yükseklikle karesel artar; küçük parça basık, dağınık ve saydam kalır. Yerdeki bulut gölgesi aynı örtü alanını kullanır. Haritanın çözemediği ince yumrular ve kenar tüyleri gök çizilirken eklenir (`clouds`, `js/sky.js`): desen bulutla birlikte kayar, iki evre ağır ağır birbirine geçer.
- Fırtına göğü: kapalı havada bulut tabanı kalın yerde koyu, ince yerde aydınlıktır; sıralar hâlinde uzar. Kırılan tepelerin oranı rüzgârla Monahan'ın ölçümlerine göre artar (20 knotta %1, 30 knotta %4 dolayı), köpük rüzgâr boyunca şeritlenir.
- Kent limanında dip çamur ve yosundur, su bulanıktır; koyda kum ve deniz çayırı görünür (kent haritası, `js/water.js`).
- Pusun ve sisin rengi bulutsuz göğün küçük haritasından okunur (`uHavaTex`). Uzaklık pusu renge göre ayrıdır: havanın kendisi maviyi kırmızıdan altı kat çok saçar, uzak ada mavileşir (`js/post.js`).
- Ekibin gölgesi (`js/golge.js`): güneşten bakan 1024² derinlik haritası yalnız insanları çizer; şapka yüze, kol gövdeye, insan güverteye gölge düşürür.
- Parlak metal çevresini görür: paslanmaz boru ve vinç altta denizi değil güverteyi yansıtır. Direk ve bumba mat eloksaldır.
- Teknenin sudaki yansıması (`tekneYansi`, `js/water.js`): yansıyan ışın gerçek gövde formuna kadar yürütülür, yansıma bordanın suya değdiği yerde başlar; rengi önceki karede o noktanın ekrandaki yerinden okunur (isim, su hattı, vardavela, ekip). Ekranda görünmüyorsa boyasıyla aydınlatılır.
- Sudan bordaya yansıyan ışık, dalga sırtlarının topladığı ince ve kıvrılan bir ağdır (`js/boatmodel.js`). Bordadaki çizikler kıl inceliğinde ve ucu silinerek biter, usturmaça izi onlarca ince izden oluşur, su hattında yosun tüyleri vardır (`makeHullTex`, `js/textures.js`).
- Gece: ay gerçek boyundadır (yarım derece), yüzünde karanlık düzlükler vardır, evresi güneşin yönünden çıkar. Yıldızlar gerçektir (`js/yildiz.js`): 6. kadire kadar 5044 yıldız, Venüs, Mars, Jüpiter ve Satürn o anın ve o enlemin göğünde durur; Kutup Yıldızı kuzeyi gösterir, gök onun çevresinde döner. Ay, kentin ışığı ve ufkun havası sönükleri örter; ay yokken açık denizde samanyolu seçilir. Pozlama güneşin yüksekliğiyle iner: gün batımında yarıya yakın, denizci tanında dörtte bire, gecede onda bire; bu yüzden ayın aydınlattığı yelken seçilir, gök koyu kalır. Güneş battıktan sonra batış yönünde kızıl bir kuşak kalır.
- Ekran Display P3 gösterebiliyorsa çizim tamponu P3 olur ve sRGB'ye sığmayan renkler kırpılmaz (`?srgb` ile kapatılır).
- İç çözünürlük kare hızına göre ayarlanır: hedef tutmuyorsa iner; tam tutuyorsa basamak basamak, ekranın kendi çözünürlüğüne kadar yükselir (`adaptQuality`). Düzey düştükçe arazi üçgeni, bitki menzili ve bulut adımı da azalır.

## Yunuslar

- Açıkta, gündüz, 3,5 knottan hızlı giderken dört ile on beş dakikada bir üç ile beş yunusluk bir sürü pruvaya gelir (`js/yunus.js`): sırayla sırt gösterip nefes alır, arada biri sıçrar, bir buçuk dakika kadar sonra ayrılır. Eğitimde, yağmurda ve gece gelmez; görevde zaman atlanınca sürü geride kalır. Ekip görünce biri eliyle gösterir, ötekiler bakar (`goster`, `js/gemici.js`).
- Gövde 2,5 m'lik şişe burunlu yunustur (kesitler `KESIT`); kendi izlediği yolun üstünde bükülür, kuyruğu dikine vurur. Suya girip çıktığı yerde su perdesi, köpük lekesi, soluk buğusu ve sesi vardır. Sınama: `t_yunus.py ETİKET b76 12`.

## Ses

- Paket `assets/ses.bin` (`tools/assets/ses.py` üretir; kaynaklar ve lisanslar `assets/NOTICE.txt`), çalan `js/audio.js`. Açılıştan sonra iner ve arka planda çözülür.
- Gerçek kayıt: bağlı teknede ve akıntıda su, kıyıda dalga, rüzgâr, yağmur, gök gürültüsü, iki dizel, martı, çan, cırcır böceği, rıhtımda kalabalık. Fizik modelinden: vinç tırnağı, direğe vuran mandar (alüminyum borunun halka kipleri), yapraklayan bez, bumba, zincir, marş, gemi düdüğü, ayak sesi, kasnakta inleyen halat, ağustos böceği korosu.
- Dinleyen kameradır: her ses dünyadaki yerinden gelir, yönüne göre sağa sola, uzaklığına göre kısılıp boğuklaşır. Kamera tekneden uzaklaşınca teknenin sesi azalır.
- Arma telinin sesi rüzgârla yükselir (Strouhal: f = 0,2 V / çap). Motorun sesi devrine göre (üç silindir: ateşleme devir/40). Her yelken çırpışı ayrı vuruştur, sıklığı rüzgâra ve yelkenin boyuna bağlıdır.
- Limanda komşu teknelerin mandarları rüzgârda direğe vurur; yazın gündüz kıyıda ağustos böceği, gece cırcır böceği; Hydra ve Poros'ta çan kulesi saat başını vurur, ses uzaklığa göre gecikir.
- Sınama: `t_ses.py` (sekiz sahnenin sesini kaydeder, düzeyini yazar).

## Adalar: kaya ve bitki örtüsü

- Yükseklik SRTM'dendir (90 m aralık); daha küçük biçimler `js/relief.js` ile eklenir: su yolları, kaya basamakları, koylar. Aynı işlev hem ekran kartında hem işlemcide aynı tam sayı karmalarıyla hesaplanır; tekne çizilen kıyıya oturur.
- Uzak dağlar (1,3 km'den ötesi): kabartma haritası orada kabadır, bu yüzden yarıkların eksik katları, çalı öbekleri ve kaya benekleri piksel büyüklüğüne kadar doğrudan gölgelendiricide kurulur (`uzA`, `js/terrain.js`; yakındaki kabartmayla aynı işlev ve aynı tohum). Gölge, kaba üçgenden değil arazinin kendi yüksekliğinden başlar.
- Kaya türü ve bitki örtüsü adadan adaya değişir (`js/jeo.js`): Hydra ve Dokos çıplak kireçtaşı ve dolomit (Hydra'nın batısı çamlık), Methana andezit ve dasit kubbeleri (kuzeyi çam ve maki, güneyi garig ve ardıç, Kameno Vouno'da genç lav), Egina'nın çoğu volkanik (batı ve kuzey ovasında fıstık, zeytin, badem bahçeleri, kuzeydoğusu çam), Poros'ta Sferia volkanik, Kalavria kireçtaşı ve çam, karşı kıyı Galatas'ta limonluklar, Spetses ve Angistri Halep çamı, Salamina'nın güneyi çam.
- Sınırlar yazılı tariflerden çizilmiştir; ölçülmüş bir jeoloji ya da bitki haritası değildir. Kaynaklar: Angiolini ve ark. 1992 ve Stow 1975 (Hydra), volcanodiscovery.com ve topoguide.gr (Methana), users.isc.tuc.gr Savva sayfası (Egina), Lykoudi 2014 (Spetses), Browicz 2001 (Hydra'nın odunsu bitkileri), visitgreece.gr.
- Ağaçlar ve çalılar Blender'da kurulup altı yönden aydınlatılmış olarak basılır (`tools/assets/trees.py`); oyunda güneşin o anki yönüne göre bu basımlar karıştırılır.

## Kasabalar: sokak, ev, rıhtım

- Plan önceden üretilir (`tools/geo/kasaba.js`, `python3 tools/geo/kasaba.py` ile çalışır, sonuç `assets/kasaba.json`). Her noktada bir ana doğrultu bulunur: kıyıda kıyı boyunca, yamaçta eş yükselti boyunca, düzlükte kasabanın ızgarası. Bu alan boyunca ve ona dik akış çizgileri çekilir: rıhtım yolu, ardında çarşı sokağı, yamacı kuşaklayan sokaklar, onları bağlayan dik ve merdivenli geçitler. Kasabalar arası yollar eğimi ve denizi pahalı sayan en kısa yoldur.
- Yapılar sokak boyunca iki yana dizilir ve sokağa bakar; eski kasabada bitişik, dışarıda bahçeli ve duvarlıdır. Hiçbiri sokağa, denize ya da başka yapıya binmez. Sokaklar gerçek sokak haritası değildir, dokuyu izleyen kurallarla üretilmiştir; evler tek tek gerçek evler değildir.
- Her yerin yapı tarzı ayrıdır (`js/town.js`, `STYLES`): Hydra gri taş kaptan konakları ve beyaz evler, araba yok; Poros tepeyi saran beyaz ve boyalı evler; Egina aşı boyası, krem, gül kurusu neoklasik cepheler; Spetses yüksek bahçe duvarlı kaptan evleri; Angistri beyaz beton pansiyonlar; Methana kaplıca kasabası, yer yer kara lav taşı; Salamina ve Galatas apartmanlı kasabalar; Pire'de semt semt dönen ızgarada balkonlu apartman adaları (`js/kasaba.js`).
- Anıt yapılar (`js/anit.js`): Hydra'nın rıhtımdaki manastırı ve mermer çan kulesi, toplu tabyaları, konakları; Poros saat kulesi; Egina'nın çift kuleli kilisesi; Spetses'in büyük oteli; Angistri'nin mavi kubbeli kilisesi; Methana kaplıcası; kasaba kiliseleri ve şapeller. Genel biçim ve yer gerçeğe göredir, ölçüler yaklaşıktır.
- Dükkânlar: dört iç mekân (fırın, market, kahve, denizci) Blender'da kurulup basılmıştır (`tools/assets/dukkan.py`, paketi `dukkan_paket.py`, `assets/dukkan.webp`); camın 1,5 m ardında durur, bakış kaydıkça içerisi de kayar. Doğrama, kapı kanadı, etek tahtası, cam yansıması, inik kepenk, dalgalı etekli tente ve Yunanca cins adlı tabela (marka değil) üstüne eklenir. Apartman zemininde mermer kaplama, garaj ve apartman girişi de vardır.
- Cephe ayrıntıları: köşe plasteri, kat ve saçak silmesi, kapı sövesi, denizlikten süzülen yağmur izi, kılcal çatlak, yağmur borusu, klima ünitesi, pencere ve balkonlarda sardunya, fesleğen tenekesi, kapı yanında saksı, kimi evde begonvil.
- Yüzler (`js/prims.js`): pencere, kapı, dükkân ve balkonlar duvarın içine doğru gerçek derinliktedir; bakış ve güneş ışını açıklığın içinde izlenir. Sokak yüzeyi araziye üstten çizilmiş bir sokak haritasından boyanır (`js/terrain.js`): asfalt, düzensiz taş döşeme, badanalı derz, basamak, iri taş rıhtım, avlu, bahçe.
- Rıhtımda bağlı yelkenliler ve kayıklar, kahve masaları, lambalar, arabalar, insanlar (`js/sokak.js`). 85 m'den yakındaki insanlar ekibin modellerinden bükülmüş dört kişi ve dört duruştur (`assets/halk.bin`, `tools/assets/ekip/halk.py`): durur, telefona bakar, yürür, oturur; giysi rengi kişiden kişiye değişir. Bağlı tekneye değince tekne geri itilir.
- Denizden görünmeyen yere hiçbir şey kurulmaz: her nokta için deniz üstündeki göze görüş çizgisi hesaplanır (109 m'lik ızgara); tepenin ardında kalan ev, yol ve ağaç yoktur.
- Suda yansıma (`js/water.js`): yansıyan ışın arazi, yapı ve tekne yükseklik haritalarında yürütülür; çarptığı noktanın rengi bir önceki kareden okunur.
- Mimari için kaynaklar: visitgreece.gr, greeka.com, poros.gr, aeginagreece.com, greeknewsagenda.gr, protothema.gr (Hydra konakları), ermioni.info ve athensattica.com (Methana), destinationpiraeus.com ve TU Delft (Pire planı).

## Harita (Saronik Körfezi)

- Koordinat: x doğu, z güney, metre; başlangıç 37,65°K 23,50°D (enine Merkator, WGS84). Oyun alanı 112 × 112 km.
- Yükseklik ölçülmüş veridir: SRTM 3″ (NASA/USGS, yaklaşık 90 m; `vendor/srtm/NOTICE.txt`). Dağlar, vadiler ve burunlar gerçek biçimindedir; zirve yükseklikleri haritada veriden okunur. Verinin altındaki ince doku (kaya, taş) görünüm içindir.
- Kıyı çizgisi aynı verinin kara/deniz ayrımından çıkar ve yumuşatılır. 100 m'den dar koylar, rıhtımlar ve mendirekler veride yoktur; Zea, Mikrolimano ve Hydra limanı bilinen yerlerine elle açılır (`tools/geo/places.py`, `CUTS`).
- Su kenarı: kıyıya uzaklık alanından keskin çizilir; yerleşimde rıhtım duvarı, başka yerde kaya basamağı (`js/terrain.js`).
- Deniz derinliği ölçüm değildir: kıyı ne kadar dikse su o kadar çabuk derinleşir, liman içleri derindir (`js/geo.js`). Karaya oturma ve sığ su uyarısı bu türetilmiş derinliğe göredir.
- Yerleşimler: yerleri ve mimari biçemleri `tools/geo/places.py` içindedir (`TOWNS`); evler arazinin eğimine oturtulur, yamaçta aşağıya, kıyıda denize bakar. Tek tek gerçek binalar değildir. Ağaçlar bitki örtüsü haritasından dikilir. Evler ve ağaçlar yere ve birbirine gölge düşürür (üstten çizilen yükseklik haritasında güneşe doğru yürüyerek; `js/town.js`, `js/prims.js`).
- Fenerler: yerleri ve ışık karakterleri gerçek (The Lighthouse Directory); gece karakterine göre çakar, haritada işaretiyle görünür. Nirengi yapıları: Sounion'da Poseidon Tapınağı, Egina'da Aphaia Tapınağı ve Kolona, Atina'da Parthenon, Poros saat kulesi, Hydra manastırının çan kulesi ve değirmenler (`js/landmarks.js`).
- Deniz durumu rüzgârüstündeki açık su mesafesine (fetch) göre sınırlanır: kıyı altında ve limanda su düzdür, açıldıkça dalga büyür.
- Görüntü başlangıcı tekneyle birlikte 1000 m'lik adımlarla kayar (tek duyarlıklı gölgelendiricilerde ince dokular bozulmasın diye); harita, dalga fazları ve kayıt mutlak konumu kullanır.
- Konum 15 saniyede bir ve sayfa kapanırken tarayıcıya kaydedilir (`meltem.voyage`); açılışta "Seyre devam et" çıkar.

Veriyi yeniden üretmek için (`pip install numpy scipy pillow shapely pyproj contourpy`; SRTM karoları `vendor/srtm/NOTICE.txt` içindeki kaynaktan):

```
python3 tools/geo/dem.py <.hgt karolarının klasörü> /tmp/saronik_dem
python3 tools/geo/build.py /tmp/saronik_dem js /tmp/onizleme
```

## Tekneler

On tekne, on ayrı tasarım (`js/boats.js`): gövde yapımı, güverte planı, kamara, kıç, arma, yelken kesimi, boya ve donanım her birinde ayrıdır.

| Tekne | Boy | Tasarım |
|---|---|---|
| İMBAT | 5,5 m | Açık kıçlı spor tekne: direğe kadar havuzluk, ayak kayışları, asma dümen, karbon baş bastonu, gri membran yelken |
| ESİNTİ | 6,5 m | Düz levhalardan köşeli gövde: bordadan bordaya yükselen kamara, açılır tavan, çift salma, takma motor, kızıl yelken |
| MELTEM | 7,6 m | Eğitim sloopu: yalın yerleşim, yeke, bulblu salma. Dersler bu teknede yapılır |
| POYRAZ | 8,6 m | Bindirme kaplama ahşap klasik: maun kamara, pirinç lumbozlar, kelebek ışıklık, ahşap direk ve cıvadra, uzun salma |
| KIBLE | 9,5 m | Modern aile teknesi: boydan cam, serpinti körüğü, katlı tente, masa, katlanan yüzme platformu, çift dümen |
| LODOS | 10,4 m | Performans gezi teknesi: kama kesitli alçak kamara, açık kıç, çift karbon simit, siyah membran yelken |
| YILDIZ | 11,6 m | Güverte salonlu gezi teknesi: çepeçevre cam, kolçaklı havuzluk, basamaklı kıç, tik güverte |
| SAMYELİ | 12,5 m | İki ucu sivri açık deniz teknesi: parampet, platformlu cıvadra, trinket, rüzgâr dümeni, damda ahşap bot |
| KARAYEL | 13,7 m | Boyasız alüminyum keşif teknesi: camlı siper, kıç kemerinde güneş panelleri, radar, rüzgâr türbini, mataforada bot |
| BORA | 15,2 m | Düz güverteli performans yatı: gömme camlar, V bumba, karbon arma, bot garajı |

- Hiçbiri gerçek bir markanın ya da modelin kopyası değildir. Ölçüler ve oranlar o boydaki teknelerde alışılmış aralıklardan seçilmiştir (yelken alanı / deplasman, deplasman / su hattı boyu, safra oranı); donanım o türden teknelerde görülen çözümlerden yola çıkılarak çizilmiştir.
- Gövde (`js/hull.js`, `js/govde.js`): form parametreleri (en geniş yer, kıç daralması, baş dolgunluğu, bodoslama dikliği, kesit köşeliliği, küpeşte hattı) ve yapım biçimi (yuvarlak kalıp, sintine köşesi, bindirme tahta, düz levha). Kıç aynası düz, eğimli, açık ya da basamaklı olabilir.
- Güverte (`js/guverte.js`): havuzluk, oturak, kolçak, kamara boy kesiti, ikinci kademe ve kıç basamakları tek bir yükseklik işlevinden gelir (`deckY`). Ağ, kaplama dokusu, vinç ve halatların oturduğu yüzey aynı işlevi okur.
- Donanım (`js/donanim.js`): parça kitaplığı (kaporta, lumboz, vinç, simit, masa, körük, kemer, bot, takma motor …) ve her teknenin kendi donatımı. Parçalar gerçek ölçüleriyle verilir; tekne büyüse de insan boyunda kalır.
- Gölge: kamara, kolçak ve donanımın güverteye düşürdüğü güneş gölgesi, tekneye özgü bir yükseklik haritasında ışın yürütülerek bulunur (`js/boatmodel.js`, `haritaCiz`).
- Fizik: tekne boy ölçeğiyle (K = boy / 7,6) 7,6 m'lik model tekneye indirgenir (Froude benzerliği: uzunluk K, hız ve süre √K, kuvvet K³). Kütle, yelken alanı, kuvvet merkezlerinin yüksekliği, salma alanı ve açıklık oranı, direnç, atalet her tekne için gerçek değerinden hesaplanır.
- Yatma: doğrultma momenti = deplasman × GZ(φ). GM gövdenin kendi hidrostatiğinden çıkar (su hattı ataleti / deplasman hacmi + hacim merkezi − ağırlık merkezi; ağırlık merkezi safra oranı, salma tipi, borda ve direk yüksekliği, mürettebattan). Geniş modern gövde biçim dengesiyle az yatar; dar klasik gövde çabuk yatar, safrasıyla durur. Küpeşte suya girince biçim dengesi artmayı keser. Tek ayar katsayısı taban teknenin dengesine oturtulmuştur.
- Dalga: aynı deniz küçük tekne için model ölçüsünde daha büyüktür (Hs / K): küçük tekne daha çok baş kıç vurur, daha sık dalar, dalgada daha çok yol kaybeder; büyük tekne yarıp geçer.
- Varsayımlar: ağırlık merkezi ve safra dağılımı tahmindir; planya (kayma) modellenmez; çift dümen ve çift salmanın etkisi katsayılarla verilir.
- Dalgadaki hareket (`js/physics.js`): gövde boyunca on iki kesit; her kesitte suya batan gerçek alan, dalganın basıncı ve suyun hızı ayrı hesaplanır. Dalıp çıkma, baş kıç vurma, savrulma, pruva çarpması ve güverteye su alma buradan doğar; serpinti (`js/particles.js`) pruvanın suya giriş hızından gelir.

## Mürettebat ve öteki tekneler
- Teknede dümenci ve ekip vardır (`js/murettebat.js`). Dört kişi MakeHuman'ın CC0 gövde, deri, giysi, saç ve ayakkabılarından kurulur (`tools/assets/ekip/uret.py`): gerçek deri dokusu, kumaş kıvrımı, şapka, gözlük, sakal. İki kılık vardır: yazın gömlek, tişört, şort; sert ve soğuk havada yelkenci ceketi, can yeleği, eldiven, çizme (`giyin`, main.js). Gözlük gece ve fırtınada çıkar. Saç telleri, derinin içinde dağılan ışık ve kumaşın tüyü gölgelendiricidedir. Üç ayrıntı düzeyi aynı köşeleri paylaşır (`tools/assets/ekip/uzak.mjs`). Eski üretici `tools/assets/insan.py` iskelet ve ağırlıkları verir. Duruş her karede ters kinematikle bulunur: eller simidi, yekeyi, uyluğu tutar, ayaklar tabana basar; ekip rüzgârüstünde oturur, tramolada karşıya geçer. Dümenci gözü bu modelin başındadır.
- Denizde seyreden dokuz tekne ve rıhtıma bağlı yelkenliler aynı on tasarımın hafif ağlarıdır (`js/yelkenliler.js`, `assets/tekneler.json`, `tekneler.webp`). Üretimi: `tools/assets/tekne_disari.py` ağları görüntüleyiciden alır, `tools/assets/tekne_lod.py` (Blender) seyreltir. Denizdekiler gece doğru dilimde doğru feneri gösterir, sert havada yelken küçültür, dalgada baş kıç vurur.

## Ekibin işi (`js/gemici.js`)
- Sayı teknenin boyuna göredir (`kisi`, `boats.js`): 5,5 ve 6,5 m'de iki, 7,6 ve 8,6 m'de üç kişi; daha büyüklerde dört-yedi kişilik ekibin dördü çizilir. İş yükü boş ellere dağılır; öncelik koyverilecek halatta, sonra emirde, sonra komuttadır.
- Hareket: güvertede 0,8 m/s, havuzlukta 0,95 m/s yürür, basamakta yavaşlar; oturan kişi önce öne eğilip kalkar. Ayakta çalışırken bel ve diz yükün altına girer. Boş zamanı `js/yasam.js` yürütür.
- Boş zaman (`js/yasam.js`): kimse put gibi oturmaz. Yakın duranlar konuşur (sırayla; konuşan elini kullanır, ağzı oynar, dinleyen ona bakar, başını sallar, arada gülerler; ses ve altyazı bilerek yoktur). Oturuş altı türlüdür, 9-32 saniyede bir değişir; tekne yatınca ya da sallanınca yalnız tutunan oturuşlar kalır. Uğraşlar: su içmek, dürbünle çevreyi taramak, telefona bakmak, gerinmek, kollarını ovmak, saatine bakmak, arkaya ve bumbanın altından rüzgâraltına bakmak, geçen yelkenliye el sallamak, gözlük, şapka, siper, ense, bir yeri göstermek. Sıra, süre, hız ve el her seferinde yeniden seçilir; kişi son beş uğraşını, ekip o an yapılanı yinelemez. Hava sakinse biri kalkıp direğin dibine gider, çevreye bakar, döner. Halat işi gelince hepsi kesilir.
- Hareketler kayıtlı değildir: hedefe yaylı süzgeçle gidilir (yavaş başlar, yavaş durur), baş açıyla döner, göğüs dönüşün bir bölümünü karşılar.
- Roller: dümenci; trimci (flok ve balon ıskotaları); başüstü (direkte mandar, gönder, balon torbası, camadan yakası, baş halatı); ana yelkenci (ana ıskotalar, araba, kıç ıstralya). Kamara üstündeki halatları o an boşta olan alır. İki kişilik teknede dümencinin dışındaki herkesin işini tek kişi yapar, ana ıskota dümencinin elindedir.
- İş listesi her karede halatların kıpırtısından çıkar (`izle`): bir halat elle ya da ekipçe oynatılınca onun yanına biri gider. Halatın yük oranı 0,34'ü geçince kuyruk elle değil vinç koluyla alınır. Ekibin sürekli ince ayarı (`INCE`) kimseyi yerinden kaldırmaz.
- Duruş: ellerin çalışacağı yer bellidir, gövde ona göre eğilir, çömelir ya da diz çöker (`govde`); durulacak nokta tekne kurulurken aranır (`durak`): erişim, oturak, simit, masa ve dümenci hesaba katılır. İş değişince eski duruşla yenisinin farkı eriyerek kapanır, el sıçramaz.
- Yürüyüş: basılan ayak güvertede sabittir, geride kalınca öne basar (`ayaklar`). Yol yan güverteden geçer; bir el kamara üstündeki tutamaktadır. Bumba geçerken baş eğilir.
- Halatın kuyruğu ellerden geçer: gemici.js noktaları `rig.tut`'a yazar, rig.js halatı oradan geçirir.
- Ağırlık: yerinden kalkan kişinin gerçek yeri yatmayı (`s.ekipM`) ve baş kıç duruşu (`s.ekipP`) değiştirir. 5,5 m'lik teknede başüstüne giden kişi başı yaklaşık bir derece bastırır.
- main.js komutları önce adamını yollar (`isle`), yerine varınca başlar (`varis`).

## Çatışma, karaya oturma, yol verme (`js/catisma.js`)
- Her fizik adımından sonra (1/120 s) çalışır; bütün büyüklükler gerçek birimdedir. Gövde su kesiminde 25 noktadır. Başka tekneye, bağlı tekneye, rıhtıma, kayaya ve şamandıraya değince etkin kütleye göre itme darbesi, artı Coulomb sürtünmesi uygulanır: tekne yavaşlar, döner, yatar, başını vurur. Öteki tekne de boyunun küpüyle orantılı kütlesiyle savrulur.
- Karaya oturma: salmanın üç noktası, dümen palası ve baş bodoslama dibi yoklar. Taban yaylı ve sönümlüdür (kaya 1,8 cm'de, kum 5 cm'de teknenin ağırlığını taşır). Tekne yükselir, sürtünmeyle durur, baş dalar, su yetmezse yana yatar.
- Yol verme: Denizde Çatışmayı Önleme Tüzüğü 12 (iskele kontra, rüzgârüstü), 13 (yetişen), 16 ve 17. kurallar (`yolHakki`, `kacis`). Öteki yelkenliler erken ve belirgin döner; yolu olan rotasını korur, son anda kaçınır. Dümen ekipteyse aynı kurallara ekip uyar, sığlıktan bir dakika önce açılır (`gozcu`, main.js).
- Öteki yelkenliler benzetimle birlikte yürür (`world.seyir`); `world.update` yalnız görüntüdür.
- Eğlendirme: rüzgârüstüne gerilen flok (faça) ana yelkenin itişini de keser; salma 8°'den büyük sapmada akımını yitirir ve direnci artar. Sonuç: 18 knotta ileri 2–2,5, yana 1,3–1,5 knot, rüzgâra 50–60°. Mürettebat komutu "Eğlen".
- Sayısal sınama: `tools/tests/t_carp.py`.

## Sürüş denetimi
- Orsa: ORC sertifikalarındaki 7–8 m'lik teknelerle aynı bantta. Örnek (7,6 m, 16 knot): 39°, rüzgâra yol 4,5 knot; Este 24 sertifikası 38,3° ve 4,58 knot.
- Tramola kaybı 1,5–2,7 boy (US Sailing: omurgalı teknede 1–2 boy, kötü tramolada fazlası). Rüzgâra dönüp durma 2,6–3,3 boy. Yalnız ana yelkenle orsaya, yalnız flokla bocaya kaçar.

## Pupa, ayı bacağı ve ana ıskotalar

- Ana yelkenin iki ıskotası vardır (`mainP` iskele, `mainS` sancak). Kural flok ıskotalarıyla aynıdır: yelken hangi yandaysa o yandaki çalışır, karşıdaki laçka durur; ana ve flok tramolada birlikte taraf değiştirir. On teknede de böyledir (raylı teknelerde araba, çekiş noktasını bumbanın altına getirir).
- Karşıdaki (rüzgârüstündeki) ıskota kasılırsa önce boşu alınır, sonra yelken ortayı geçip onun yanına gelir: ana yelken 37°'ye, flok 21°'ye kadar. Yelken faça olur, tekne yol kaybeder, pruvası döner (ana façaysa orsaya, flok façaysa rüzgâraltına); dümenci bu sürede dümeni zorlamaz. Çekiş noktası (`s.kay`) karşıdan çekilirken küpeşteye doğru kayar, yelken o yanda dolunca yerine döner. Ayı bacağında flokun çekiş noktası dışarıda kalır (`J3`).
- Tramolada ve kavançada bumba ortadan geçerken yük yeni yandaki ıskotaya geçer (`s.devir`): o eskisinin boyunu alır, eskisi laçka olur. Oyuncu ana ıskotayı elinde tutuyorsa da böyledir. Eğitimde `mainSheet` anahtarı çalışan ıskotayı gösterir.
- Yelkenler bağlı oldukları yanda akışın itişiyle durur (`itis`): rüzgâr kıçtan öbür yana ~20° kaçana kadar ana yelken dolu kalır, sonra kavança atar. Kavançanın sertliği bumbanın gideceği yola ve rüzgâra bağlıdır.
- Pupada ana yelken aynı yandaki floku örter (`s.ort`), flok söner. Ayı bacağı elle yapılır: rüzgâraltı flok ıskotası boş, rüzgârüstü flok ıskotası kas, flok karşıda dolunca boşla. Rüzgâr kıçtan ~15° ayrılınca flok söner; gönder takılıysa 45°'ye kadar dayanır.
- Flok arabası (`flokAraba`): ıskotanın geçtiği makara yan rayda öne arkaya kayar, çekiş yönünü belirler. Önde alt yaka torbalı, tepe kapalı; arkada alt düz, tepe açıktır. Doğru yer hafif havada ve apazda önde, sert havada arkada; sarılarak küçülen flokta önde. Yanlış yer kurdelelerden okunur: üstteki önce kalkıyorsa araba arkada, alttaki önce kalkıyorsa önde. İMBAT'ta (sabit halka) ve KIBLE'de (kendinden tramola atan kavisli ray) yoktur.
- Bumba önleyici (`preventer`) bumbayı bulunduğu yanda başa bağlar. Mürettebat menüsünde üç komut vardır: ayı bacağı, gönder, bumba önleyici.
- Ayı bacağı, balon basmak, indirmek ve balonla kavança komutları dümeni de alır (`getir`, `js/main.js`): dümenci tekneyi gereken rüzgâr açısına getirir, ana yelken o rotaya açılır, iş ondan sonra başlar. Oyuncu yekeye dokunursa dümen onundur, ekip açı uygun olana dek bekler.
- Halat adları ve görevleri Boğaziçi Üniversitesi Yelken Takımı eğitim belgeleriyle karşılaştırıldı (pupa palangası, alt yaka, kaningam).

## Balon

- Altı teknede simetrik (gönderli), dördünde asimetrik (bastonlu) balon vardır; ölçüleri armadan çıkar (`boats.js` balonOlcu), rengi ve deseni her teknede ayrıdır (`textures.js` makeBalonTex). Doku ilk donatılışta çizilir.
- Kuvvet ve donanım `js/balon.js`: mandar, iki ıskota (rüzgârüstündeki gönderin ucundan geçer: kasınca gönder kıça gelir), gönder üst ve alt baskısı, bastonlularda tack halatı. Trim kuralı gerçekteki gibidir: ıskota yaka kıvrılana dek boşlanır, bir tutam alınır. Fazla boş ya da fazla orsada söner; fazla kasılınca hız düşer, tekne yatar. Sert havada dar açıda broşa girer. Mandar hızlı boşlanırsa balon suya düşer.
- Kumaş `js/balonbez.js`: 13 x 17 düğüm, gerçek metre ölçüsünde, küçük adımlı konum tabanlı çözüm; rüzgâr basıncı her gözün yönüne göre etki eder. Basılırken ip gibi yükselir, dolunca patlayarak açılır, yakası kıvrılır, sönünce çırpınır, ana yelkenin içinden geçmez. `js/balonciz.js` bunu donanıma bağlar ve iki kat sık ağa çizer.
- Işın izleme iki üçgen daha taşır (`uTri` 12–17): balon güverteye gölge düşürür, denizde yansır, kendi rengini güverteye seker.
- Ekip komutları: balonu bas / indir, balonla kavança, balonu donat. Elle kullanım için bütün halatları çekmecededir; balon basılıyken ana sırada flok yerine balon ıskotaları durur.
- Sınama: `python3 tools/tests/t_balon.py ETİKET görünüşler` (`TEKNE=b104`, `ARAYUZ=1`).

## Halatların mantığı (`js/halat.js`)

- Karşı halat: aynı parçayı ters yöne çeken iki halattan yalnız biri yük taşır. Çekilen halat boşunu alıp gerilince öbürü koyverilir ve laçka olur. Çiftler: iki flok ıskotası, iki ana ıskota, bastonlu balonun iki ıskotası, pupa palangası ile balançina, gönderin üst ve alt baskısı, sarma halatı ile flok ıskotaları, ana ıskota ile bumba önleyici. Boşta duran ıskotanın boşunu almak karşıya dokunmaz.
- Ana ıskotalar: yelkeni yanındaki ıskota taşır (`s.mainKey`; karşıdaki kasılıp bumbayı kısa tutarsa o), öbürü laçkadır. `L.mainSheet` yalnız taşıyan ıskotayı okur ve yazar, öbürünü laçka eder. Rüzgâr pruvadan geçince ekip eskisini koyverir, yeni yandakini alır; kavançada bumba önce iki ıskotayla ortada kilitlenir. Komutlar ve dersler yalnız taşıyan ıskotaya dokunur, ekranda yalnız o yanar.
- Bekçi (`ciftBekci`): karşılıklı iki halat hiçbir yoldan (parmak, ekip, ders, komut) aynı anda aynı yöne gidemez; biri bekler. Simetrik balonun ıskotası ile yekesi bunun dışındadır, ikisi de yük taşır. Sınama: `node tools/tests/t_karsi.mjs` (on tekne), `python3 tools/tests/t_karsi.py b76,b55` ve `t_karsi.py ders` (gerçek ekiple).
- Sıra: bir halat, başka bir halat boşlanmadan ya da kasılmadan gelmiyorsa `kisit()` nereye kadar geleceğini, nedenini ve önce ne yapılacağını (`coz`) döndürür. Örnek: ana ıskota ya da palanga kasılıyken mandar yelkeni tepeye çıkaramaz; balançina boşken yelken indirilmez; camadan halatı, mandar işarete inmeden gelmez. Şeritte kilit görünür, önce el atılacak halat parlar.
- Yük: yelken kuvvetinden kilogram olarak hesaplanır (`yukKg`), bildirim satırında yazar. Yüklü halat vinçle ağır ağır gelir; sınırın üstünde hiç gelmez, önce yelken boşaltılır.
- Emir: şeridi kaydırmak emirdir (`emirVer`); hedef kesik çizgiyle durur. Biri halatın başına gider (`s.elde(key)`), kilidi açar, halatı insan hızıyla çeker ya da boşlar. Bir kişi aynı anda tek halatla uğraşır; eli boş olan yoksa emir sırada bekler. `s.moral` (0-1) düşükse ekip geç kalkar, ağır çeker.
- Süreler gerçek teknelerden: 10 m'lik teknede ana yelkeni elle basmak 15 saniye kadar, son karışlarla birlikte 25; floku açmak 3-5 saniye; camadan alışkın ekiple 45-90 saniye. Boş halat elle 1-1,5 m/s, vinçte yüke göre 0,17-0,05 m/s gelir.
- Camadan sırası: ıskota ve palanga boş, balançina kas, mandar işaretin biraz altına, ön köşe boyunduruğa (`s.kanca`), mandar gergin, camadan halatı, balançina boş, ıskota, palanga.
- Rüzgârda kalan tekneyi ekip kurtarır (`rkAdim`, main.js): flok faça, dümen geri giden tekneye göre ters, pruva açılınca flok yeni yanda.
- Sınama: `node tools/tests/t_halat.mjs` (tarayıcısız; on teknede rastgele hareket, her engelin çözümü), `python3 tools/tests/t_emir.py b55,b76,…` (emir, ekip komutları, süreler).

## Eğitim

Otuz altı kısa ders (`js/tutorial.js`). İlk dördü hiç yelken bilmeyen içindir: teknenin parçaları, ekran, rüzgâr ve yönler, halatların nasıl çalıştığı. Sonra her ders tek bir halatı ya da tek bir manevrayı öğretir: mandar, sarma halatı, flok ıskotaları ve ayrılış, dümen, ana ıskota, iki ana ıskota, flok trimi, tramola, kavança, pupa ve ayı bacağı, balon (basmak, trim, kavança, indirmek, bastonlu balon), ıskota arabası, flok arabası, kıç ıstralya, alt yaka, kaningam, pupa palangası, camadan vurmak, floku küçültmek, ikinci camadan, camadanı çözmek, şamandırayı almak, yelkeni indirmek, motor ve gaz kolu, demirlemek, kıçtan kara bağlanmak.

- Bir halatın dersi hep aynı sırayla gider: şekil (ne işe yarar, `js/sekil.js`), halat kartı (işi, ne zaman kasılır, ne zaman boşlanır, yanlışsa ne olur, hangi halata bağlı; `HALAT`, `js/sozluk.js`), sonra elle yapılır.
- Kartta geçen denizci kelimeleri altı çizilidir; dokununca sade açıklaması çıkar (`SOZLUK`). Liste Ayarlar › Sözlük'te de durur. Seyirde şeridin adına dokununca o halatın kartı açılır.
- Soru kartları: yanlış seçilince açıklama çıkar, doğrusu seçilince ileri gidilir. Bilgi ve soru kartlarında geri dönülebilir. Hoparlör düğmesi kartı telefonun kendi Türkçe sesiyle okur.
- Her adım tek bir iş ister ve tamamlandığını teknenin durumundan anlar. Kartta ne yapılacağı, altında neden yapıldığı ve o anki değer yazar.
- Yönlendirme: yalnız gösterilen halatın şeridi yanar, üstünde yön oku (aşağı: kas, yukarı: boşla) ve hedef çizgisi durur; öbür halatlar ve dümen kilitlidir. Teknede o halat turuncu parlar, kamera ona bakar, adı yanında yazar.
- Dümen derslerinin dışında dümeni mürettebat tutar (`G.pilot`); öbür halatlar da mürettebattadır. Öğrenci her adımda yalnız bir halatla uğraşır.
- "Göster" adımı teknenin kendisine yaptırır. Dersler listesinden istenen derse geçilir; tekne o ders için hazır gelir (`G.place`). Bitirilen dersler telefonda saklanır.
- Dersler sırayla yapılırsa tekne bir dersten ötekine yürüyerek geçer: mürettebat rotayı değiştirirken kart bekler. Kıyı yaklaşırsa tekne açık suya alınır; tekne durursa yeniden yol aldırılır.
- Eğitim hep 7,6 m'lik teknede yapılır.

## Canlı kip (`js/canli.js`, `js/takvim.js`, `js/tarife.js`)

Açılıştaki "Canlı" düğmesi oyunu Saronik Körfezi'nin o anına bağlar: Atina saati, güneşin ve ayın gerçek yeri ve evresi, o anki rüzgâr, sağanak, dalga, ölü deniz, bulut, yağmur, sis, görüş. Adaların otu da takvime uyar: ekim yağmurlarıyla yeşerir, mayısta sararır, yaz boyu kurudur (`yesil`).

- Hava ve deniz: [Open-Meteo](https://open-meteo.com) (anahtarsız, CC BY 4.0). Körfezde altı nokta; on dakikada bir yenilenir, teknenin yerine göre ağırlıklandırılır, saatler arasında yumuşak geçer. Ölçüm ile tahminin farkı iki saatte erir.
- İnternet yoksa: son indirilen 48 saatlik tahmin sürer; o da yoksa ayın olağan havası kullanılır. İkisi de ekranda yazar.
- Rüzgâr denizi oyunun kendi dalga hesabından çıkar, yüksekliği ölçülen değere oranlanır; ölü denizin yönü, boyu ve yüksekliği veriden gelir ve kıyının siperinde azalır.
- Gemi biçimleri (`js/gemibicim.js`): hidrofil, hızlı katamaran, araba vapuru, büyük yolcu gemisi, kuru yük gemisi. Gövde kesitlerden geçen yumuşak kabuktur (yatık bodoslama, yukarı açılan omuz), üst yapının önü yuvarlaktır ve camlar bu eğriyi izler; levha ekleri, pas ve tuz akıntıları gölgelendiricidedir. Yol alan geminin bodoslamasında devrilen dalga, bordasında ve ardında köpük vardır (`GEMI_GLSL`).
- Gemiler: Pire–Egina–Poros–Hydra–Spetses hatlarının yayımlanmış tarifesi (gtp.gr, 30-12-2026'da okundu; yaz tarifesi yaklaşıktır). Gemilerin anlık yerini veren parasız ve açık bir kaynak yok; bu yüzden kendi yerleri değil tarifeleri canlıdır. Sefer 7 boforda (hızlı gemiler) ve 9 boforda (hepsi) durur.
- Denizdeki yelkenlilerin sayısı güne, saate, mevsime ve havaya göredir; kendileri gerçek tekne değildir.
- Sert havada ekip yelkeni önceden küçültür (sağanak hesaba katılır); 8 boforda tekne şamandırada, yelkenler inik başlar.
- Sınama: `?simdi=2027-01-03T13:00:00Z` saati kaydırır; `t_canli.py` sahte hava yanıtıyla altı durumu denetler.

## Görev: Pire – Hydra (`js/gorev.js`, `js/kumanya.js`)

Zea'dan kıçtan kara bağlı başlar, iki uğrak (Egina, Poros), Tselevinia geçidi ve Hydra. 47 mil; oyuncu dümende durduğu kadar gerçek zamanda, "İlerlet" ile vardiyayı ekibe bırakınca harita üstünde 40–360 kat hızlı geçer. Ekip karada, taşlıkta ve karar gereken yerde durup çağırır.

- Adımlar: bağlı → motorla çıkış → yelken → seyir → (geçit kararı) → yelken indirme → liman → demirle ve bağla. Her adım kartta tek işle anlatılır. Rotanın her noktası haritadaki derinlik ve kayalara göre denetlenmiştir (`tools/tests/geo_js.py`).
- Zaman 20 Temmuz sabahı 08.45'te başlar; güneş, meltem (öğleden sonra sertleşir), dükkân saatleri ve öğünler saate bağlıdır.
- Ayrılış: karttaki "Çöz ve çık" ekibe bütün işi yaptırır (halatlar, demir, kanal boyunca ağır yol); gaza ya da yekeye dokununca oyuncu sürer. Zea'da market, fırın, manav, su ve yakıt vardır; balık ve buz Egina'dadır. Kumanya sayfası yatayda iki sütundur, "Al" ve "Kapat" hep görünür.
- Kumanya: su, yakıt, buz, ekmek, kahvaltılık, sebze, balık, içki. Depo boyları teknenin boyuna göre. Yola üçte bir su ve bir kahvaltıyla çıkılır; gerisi çarşıdan alınır, taşınır (kişi başı 11 kilo, kaç sefer gerektiği hesaplanır).
- Ekibin keyfi: susuzluk, açlık, yorgunluk düşürür; soğuk içki, yüzme molası, taverna, tertemiz yanaşma yükseltir. Keyifsiz ekip işi bırakmaz: geç kalkar, en çok üçte bir ağır çeker, söylenir.
- Alkol: kişi başı promil, saatte 0,15 düşer. Limanda keyif verir; seyirde eller ağırlaşır, 0,45'ten sonra kasılan halat elden kayabilir. Liman polisi kaptana üfletebilir (50 €).
- Küçük zorluklar: serili ağ, denize düşen şapka, karışan zincir, eski zincire takılan demir, camadan zamanı, geçit ya da dış yol. Cezalar küçüktür: hız 30 €, çizik 40–140 €, dalgıç 60 €.
- Sonunda altı maddelik karne ve seyir defteri. Her adımda kaydedilir, kapatılıp sürdürülebilir.
- Fiyat ve ücretler: Aralık 2026 Atina market fiyatları ve seyir forumlarındaki liman notları; balık, buz ve yakıt yaklaşıktır.

## Mendirekler ve limanlar (`js/mendirek.js`)

Uydu haritasının 55 m'lik ızgarasına sığmayan üç gerçek mendirek (Egina kuzey ve güney, Hydra) ve Egina'nın taranmış havuzu tek yerde tanımlıdır; deniz tabanı, dalga siperi, arazi, harita, çarpışma, gövde ağı, taş dökme ve fenerler hep oradan okur. Bağlama yerleri (`YERLER`) açılışta kabartmanın gerçek kıyı çizgisine oturtulur. Kaynak: noonsite, CruisersWiki ve yachtdigest liman notları.

## Demir ve kıçtan kara (`js/bagla.js`)

Akdeniz usulü: usturmaçalar asılır, dört beş boy açıkta demir atılır, tornistanla gerilerken zincir verilir, önce rüzgârüstü sonra rüzgâraltı kıç halatı bağlanır, zincirin boşu alınır. Ayrılırken tersi.

- Zincir gerçek zincir eğrisidir (katenar). Tutuş çapa ağırlığına, dibe, kalomanın derinliğe oranına bağlıdır; kısa kaloma tarar.
- Kıç halatları yaylı ve sönümlü çeker, itmez; rüzgâr tekneyi gerçekten savurur. On teknenin hepsi 18 knota kadar her yönden bağlanır (`node tools/tests/t_bagla.mjs`).
- İnsanlar: demir başüstünde, halatlar kıçta verilir; az kişilik teknede aynı kişi önce başa, sonra kıça yürür.
- Serbest demirleme: Mürettebat sayfasındaki "Demir at" her modda çalışır (yelkenler inikken, zincirin yettiği derinlikte).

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
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_flow.py     # eğitim: bütün derslerin bütün adımları "Göster" işleviyle oynatılır (tek ders için: t_flow.py 7)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_tut_touch.py  # eğitim: gerçek dokunuşla kelimeler, sorular, halat kartı, kilitler, oklar, Göster, Dersler listesi
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_ders.py ETİKET parca:2 mandar:1   # ders kartlarının görüntüsü (ders kimliği:adım) ve taşma ölçüsü
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_tutshot.py "1:4,5:2"   # eğitim ekranlarının görüntüleri (ders:adım; kamera açıları için t_camshot.py)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_ui.py       # dokunma ve menü etkileşimleri
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_denet.py ETİKET ogle,gurup,hydra 1.4 16   # saat, hava ve yerlere göre toplu görüntü (sahneler betiğin başında)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_insan.py ETİKET on2,k1_20_0.9_0 b76 12 gunduz   # ekibe yakından bakış
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_rihtim.py ETİKET Hydra:24:0:2.4:44         # rıhtıma yakından bakış
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_borda.py ETİKET b76,b116 altin   # bordaya ve sudaki yansımasına yakından bakış
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_yunus.py ETİKET b76 12   # yunuslar: sürüyü çağırır, art arda kareler
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_ses.py ETİKET orsa,liman   # sesi kaydeder (/tmp/ses), düzeyini yazar
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_uzak.py ETİKET 8000:24000:214:30 acik altin   # denizden uzak dağlar (x:z:yön:açı; PUS=0 pussuz)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_sinir.py     # gölgelendiriciler iPhone sınırına (aşama başına 16 doku) uyuyor mu
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_bellek.py    # ekran kartı belleği (JS yığını için: t_yigin.py ab)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_kubbe.py ETİKET '[["a",{"cloud":0.42},20,16,60]]'   # bulutlar, oyunu açmadan
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_touch.py    # ham dokunma hareketleri
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_chart.py     # harita ekranı, hedef, kayan merkez, kayıt ve devam
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_map.py       # Pire, Egina, Hydra, Poros görüntüleri (başka görünümler: mkviews.py)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_lights.py    # fenerlerin çakma düzeni ışık karakterine uyuyor mu
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_live.py     # gerçek döngüyle açılış
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_safe.py dikey   # çentik paylarıyla düzen (yatay için: yatay)
node tools/tests/trim_table.mjs                         # her ince ayar halatının hız, yatma ve dümene etkisi (tarayıcı gerekmez)
node tools/tests/t_fleet.mjs                            # on teknenin hız ve yatma tablosu (tarayıcı gerekmez)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_boats.py yan   # on teknenin görüntüleri (guverte, basust, dumen, alt; STORM=1 fırtınada, LIFT=1 susuz)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_fleet_storm.py # aynı fırtınada teknelerin savrulması
MELTEM_ROOT="$(pwd)" python3 tools/tests/tekne_gor.py ad b86,b125 kic,guverte,bas   # tekneyi oyunu açmadan, yalın ışıkta çeker (tools/tekne.html)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_start.py     # açılışta tekne seçimi, yeniden kurma, bellek
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_moor.py      # şamandırada ve seyirde tekne değişimi, kayıt
node tools/tests/t_core.mjs                             # dalga çekirdeği: doğruluk ve hız (t_sea.mjs, t_dir.mjs de tarayıcısızdır)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_worker.py    # canlı döngüde dalga işçileri
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_foam.py 18   # verilen rüzgârda köpük haritasının örtü oranı
node tools/tests/t_wake.mjs                             # iz dalgaları: Kelvin izine uyum (t_wakeR.mjs: dalga direnci)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_wakeview.py 3.0 3   # sabit hızla giden teknenin izi (üçüncü parametre '?wake=5': izi büyütüp göster)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_gorev2.py resim   # görev baştan sona, otomatik oyuncu (öbür tekne için: t_gorev2.py b116)
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_gorev3.py resim   # görevin yan yolları: kayıt ve devam, liman atlama, yakıtsız motor, içki, öbür tekneler
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_demir.py b76 12   # serbest demirleme
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_mendirek.py ETİKET egina_hava,hydra_yer   # liman görüntüleri
MELTEM_ROOT="$(pwd)" python3 tools/tests/t_denet.py ETİKET ogle,gurup,gece,hydra   # görüntü denetimi: göstergesiz, tam çözünürlük
```
