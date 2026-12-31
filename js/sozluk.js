// Denizci sözlüğü: eğitimde ve menüde altı çizili kelimeye dokununca çıkan sade açıklamalar. [ad, kök (eklerle birlikte aranır), açıklama]
export const SOZLUK = [
  ['Pruva', 'pruva', 'Teknenin ön ucu ve baktığı yön. "Baş" da denir.'],
  ['Kıç', 'kıç(?!ta|ından|tan|a al)', 'Teknenin arka tarafı.'],
  ['Kıçtan kara', 'kıçtan kara', 'Tekneyi önden demirle, arkadan halatla rıhtıma bağlamak.'],
  ['İskele', 'iskele', 'Teknenin içinde başa doğru bakınca sol taraf. Rengi kırmızıdır.'],
  ['Sancak', 'sancak|sancağ', 'Teknenin içinde başa doğru bakınca sağ taraf. Rengi yeşildir.'],
  ['Direk', 'direk|direğ', 'Yelkenleri taşıyan uzun dikey boru.'],
  ['Bumba', 'bumba', 'Ana yelkenin altındaki yatay boru. Rüzgârla bir yandan öbür yana savrulur: ayaktayken başına dikkat et.'],
  ['Ana yelken', 'ana yelken', 'Direğin arkasındaki büyük yelken. Alt kenarı bumbaya bağlıdır.'],
  ['Flok', 'flok', 'Direğin önündeki üçgen yelken.'],
  ['Balon', 'balon(?!lu balon)', 'Rüzgâr arkadan gelirken açılan, ince naylondan çok büyük ve bombeli yelken.'],
  ['Salma', 'salma(?!z|dan|nız)', 'Teknenin altındaki ağır yüzgeç. Teknenin devrilmesini ve yana kaymasını önler.'],
  ['Yeke', 'yeke(?!n)', 'Dümeni çeviren kol. Simitli teknede bunun yerine direksiyon vardır.'],
  ['Dümen', 'dümen', 'Teknenin arkasında, suyun içindeki pala. Tekne yürürken onu çevirir; tekne duruyorsa işe yaramaz.'],
  ['Havuzluk', 'havuzlu', 'Teknenin arkasındaki, içinde oturulan çukur bölüm. Dümen ve halatların çoğu buradadır.'],
  ['Başüstü', 'başüst', 'Teknenin ön güvertesi. Orada çalışan kişiye de başüstü denir.'],
  ['Kamara', 'kamara', 'Teknenin içindeki kapalı bölüm. Üstüne kamara üstü denir.'],
  ['Halat', 'halat(?! kilit)', 'Teknedeki ip. Denizde "ip" denmez.'],
  ['Iskota', 'ıskota(?! yaka| araba)', 'Yelkenin açısını ayarlayan halat. Kasınca yelken içeri gelir, boşlayınca açılır. Teknenin gaz pedalı gibidir.'],
  ['Mandar', 'mandar', 'Yelkeni direğe çekip açan halat.'],
  ['Pupa palangası', 'pupa palanga|palanga', 'Bumbayı aşağı çeken halat. Yelkenin arka kenarının ne kadar açık duracağını belirler.'],
  ['Balançina', 'balançina', 'Direğin tepesinden bumbanın ucuna inen halat. Yelken inikken bumbayı havada tutar.'],
  ['Sarma halatı', 'sarma halat', 'Floku baş ıstralyanın çevresine perde gibi saran halat.'],
  ['Camadan', 'camadan', 'Sert rüzgârda yelkeni bir kat indirip bağlayarak küçültmek.'],
  ['Boyunduruk', 'boyundur', 'Bumbanın direğe bağlandığı yer. Camadanda yelkenin yeni ön köşesi buradaki kancaya takılır.'],
  ['Kaningam', 'kaningam', 'Ana yelkenin ön kenarını aşağı çekip geren halat.'],
  ['Alt yaka', 'alt yaka', 'Ana yelkenin alt kenarını bumbanın ucuna doğru geren halat.'],
  ['Baş ıstralya', 'baş ıstralya', 'Direği öne bağlayan çelik tel. Flok bunun üstünde açılır.'],
  ['Kıç ıstralya', 'kıç ıstralya', 'Direği arkaya bağlayan çelik tel. Gerilince direk eğilir, yelken düzleşir.'],
  ['Çarmıh', 'çarmıh', 'Direği iki yandan tutan çelik teller.'],
  ['Bumba önleyici', 'önleyici', 'Bumbayı bulunduğu yanda tutan halat. Rüzgâr arkadayken birden karşıya savrulmasını önler.'],
  ['Kasmak', 'kas(?:ar|ıl|ın|mak|ıyor|ıp|ma|ınca|ılı|tın|tı)?(?![a-zçğıöşü])', 'Halatı çekip germek.'],
  ['Laşka etmek', 'laşka|boşla(?:r|n|mak|yınca|dıkça|rsan|)?(?![a-zçğıöşü])', 'Gergin halatı azar azar salmak. "Boşlamak" ile aynı şeydir.'],
  ['Laçka', 'laçka', 'Üstünde yük olmayan, boş sarkan halat.'],
  ['Koyvermek', 'koyver', 'Halatı bir anda bırakmak.'],
  ['Mola etmek', 'mola et|mola!', 'Bağlı halatı çözüp bırakmak.'],
  ['Mayna', 'mayna', 'İndirmek. "Yelken mayna": yelkeni indir.'],
  ['Vira', 'vira(?![a-zçğıöşü])', '"Çekmeye başla" komutu.'],
  ['Toka', 'toka(?![a-zçğıöşü])', 'Yelken tepeye kadar çıktı, daha çekme.'],
  ['Alesta', 'alesta', '"Hazır ol" komutu. Manevradan önce söylenir.'],
  ['Vinç', 'vin[çc]', 'Yüklü halatı kol çevirerek çekmeye yarayan makara. Halat çevresine iki üç tur sarılır.'],
  ['Halat kilidi', 'halat kilit', 'Halatı çekildiği yerde tutan mandal. Açılmadan halat boşalmaz.'],
  ['Koçboynuzu', 'koçboynuz', 'Halatın dolanıp bağlandığı iki kulaklı metal parça.'],
  ['Şamandıra', 'şamandıra', 'Dibe zincirle bağlı, suda yüzen top. Tekne ona halatla bağlanır.'],
  ['Rüzgârüstü', 'rüzgârüst', 'Rüzgârın geldiği taraf.'],
  ['Rüzgâraltı', 'rüzgâralt', 'Rüzgârın gittiği taraf. Yelkenler bu yana açılır, tekne bu yana yatar.'],
  ['Ölü bölge', 'ölü bölge', 'Rüzgârın tam geldiği yöne yakın, hiçbir yelkenlinin gidemediği alan. İki yana 40 derece kadardır.'],
  ['Orsa', 'orsa(?!la|ya boğ| yaka| et)', 'Rüzgâra gidilebilen en yakın seyir, 45 derece kadar. Yelkenler iyice kasılıdır.'],
  ['Orsa etmek', 'orsa et|orsala', 'Pruvayı rüzgâra doğru döndürmek.'],
  ['Boca etmek', 'boca', 'Pruvayı rüzgârdan uzağa döndürmek.'],
  ['Geniş apaz', 'geniş apaz', 'Rüzgârın arka omuzdan geldiği seyir, 135 derece kadar.'],
  ['Dar apaz', 'dar apaz', 'Rüzgârın yandan biraz önce geldiği seyir, 60 derece kadar.'],
  ['Apaz', 'apaz', 'Rüzgârın tam yandan geldiği seyir. En hızlı ve en rahatıdır.'],
  ['Pupa', 'pupa(?! palanga)', 'Rüzgârın tam arkadan geldiği seyir.'],
  ['Tramola', 'tramola', 'Pruvayı rüzgârın içinden geçirerek yön değiştirmek. Yelkenler öbür yana geçer.'],
  ['Kavança', 'kavança', 'Kıçı rüzgârdan geçirerek yön değiştirmek. Bumba hızla karşıya geçer, dikkat ister.'],
  ['Kontra', 'kontra', 'Rüzgârın geldiği yan. Rüzgâr sancaktan geliyorsa "sancak kontra" seyrediyorsun.'],
  ['Yapraklamak', 'yaprakl', 'Yelkenin rüzgârla dolmayıp bayrak gibi çırpması. Güç kesilmiştir.'],
  ['Faça', 'faça', 'Yelkenin ters yüzünden dolması. Tekneyi ileri çekmez, pruvasını döndürür.'],
  ['Trim', 'trim', 'Yelkeni o anki rüzgâra göre en iyi açıya getirmek.'],
  ['Torba', 'torba(?!s|y|da)', 'Yelkenin bombeliği. Çoksa güçlü, azsa hızlıdır.'],
  ['Burkulma', 'burkulma', 'Yelkenin tepesinin altına göre daha açık durması.'],
  ['Sağanak', 'sağana', 'Rüzgârın birkaç saniyelik ani sertleşmesi. Suda koyu bir leke gibi yaklaşır.'],
  ['Eğlenmek', 'eğlen', 'Yelkenleri ve dümeni birbirine karşı ayarlayıp tekneyi denizde durdurmak.'],
  ['Ayı bacağı', 'ayı bacağı', 'Rüzgâr arkadan gelirken ana yelkeni bir yana, floku öbür yana açmak.'],
  ['Gönder', 'gönder(?!m|i)|gönderi', 'Bir ucu direkte duran çubuk. Balonun ya da flokun köşesini dışarıda tutar.'],
  ['Tack köşesi', 'tack', 'Balonun öndeki alt köşesi. Baş bastonunun ucuna bağlanır.'],
  ['Güngörmez', 'güngörmez', 'Yelkenin arka kenarı.'],
  ['Knot', 'knot', 'Denizde hız birimi. 1 knot saatte 1,85 kilometredir.'],
  ['Mil', 'deniz mil|(?<![a-zçğıöşü])mil(?![a-zçğıöşü])', 'Deniz mili: 1852 metre.'],
];
const RE = SOZLUK.map(([, k]) => new RegExp('(^|[^\\p{L}])((?:' + k + ')[\\p{L}\']*)', 'iu'));
const kacis = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Metindeki her terimin ilk geçtiği yer dokunulabilir olur. Uzun terimler (ana yelken, pupa palangası) önce yakalanır, iç içe geçmez.
const SIRA = SOZLUK.map((_, i) => i).sort((a, b) => SOZLUK[b][0].length - SOZLUK[a][0].length);
export function isaretle(metin) {
  const M = []; for (const i of SIRA) { const m = RE[i].exec(metin); if (!m) continue; const a = m.index + m[1].length, b = a + m[2].length; if (M.some((q) => a < q.b && b > q.a)) continue; M.push({ a, b, i }); }
  M.sort((p, q) => p.a - q.a); let o = '', son = 0; for (const q of M) { o += kacis(metin.slice(son, q.a)) + `<button class="tr" data-t="${q.i}">${kacis(metin.slice(q.a, q.b))}</button>`; son = q.b; } return o + kacis(metin.slice(son));
}

// Halat kartları: her halat için işi, ne zaman kasılır, ne zaman boşlanır, yanlış olursa ne olur, hangi halata bağlı. ders: anlatıldığı ders
const ANA = { ad: 'Ana ıskotalar', sek: ['donanim', 'mainSheet'], ders: 'anaiskota', is: 'Ana yelkenin açısını ayarlar: teknenin gaz pedalı. İki tanedir; biri bumbayı iskeleye, öbürü sancağa çeker.', kas: 'Yelken çırptığında; tekne rüzgâra doğru döndükçe.', bos: 'Tekne fazla yattığında, sağanakta, rüzgâr arkaya geçtikçe.', yan: 'Fazla kasılırsa tekne yatar ve yavaşlar. Fazla boşsa yelken çırpar, güç gider.', bag: 'Biri gerilince öbürü laçka olur. Yelkeni, rüzgârın geldiği yandaki taşır.' };
const FLOK = { ad: 'Flok ıskotaları', sek: ['flok2'], ders: 'floktrim', is: 'Öndeki yelkenin (flokun) açısını ayarlar. İki tanedir; o an yelkenin açıldığı yandaki çalışır.', kas: 'Flok çırptığında; orsada neredeyse sonuna kadar.', bos: 'Rüzgâr arkaya geçtikçe. Tramolada eski yandaki bırakılır.', yan: 'Fazla kasılırsa ana yelkenin önündeki hava bozulur, tekne yavaşlar.', bag: 'İkisi aynı köşeyi çeker: biri gerilince öbürü laçka olur. Flok sarılıyken gelmez.' };
const BALI = { ad: 'Balon ıskotaları', sek: ['donanim', 'balIs'], ders: 'balontrim', is: 'Balonun iki alt köşesini tutar. Rüzgâraltındaki balonu ayarlar; rüzgârüstündeki gönderi kıça çeker.', kas: 'Balonun kenarı içe kıvrıldığında ya da balon söndüğünde.', bos: 'Kenar kıvrılana kadar, azar azar. Sağanakta önce bu boşlanır.', yan: 'Fazla kasılırsa balon dolu görünür ama tekne yavaşlar ve yatar.', bag: 'Balon mandarı tepeye varmadan kasılmaz: balon yarı yolda dolar.' };
const CAM = (n, kn) => ({ ad: n + '. camadan halatı', sek: ['donanim', 'reef' + n], ders: n === 1 ? 'camadan1' : 'camadan2', is: 'Sert rüzgârda ana yelkeni küçültür: yelkenin arka kenarındaki yeni köşeyi bumbaya indirir.', kas: `Rüzgâr ${kn} knotu geçince, mandar işarete indirildikten sonra.`, bos: 'Rüzgâr hafifleyip yelken yeniden büyütülürken.', yan: 'Yarım kalırsa yelken torbalanır, dikişleri zorlanır.', bag: 'Mandar tepedeyken gelmez. Kasılıyken de mandar işaretin üstüne çıkmaz.' });
export const HALAT = {
  mainP: ANA, mainS: ANA, jibP: FLOK, jibS: FLOK, balP: BALI, balS: BALI, reef1: CAM(1, 18), reef2: CAM(2, 25),
  halyard: { ad: 'Mandar', sek: ['donanim', 'halyard'], ders: 'mandar', is: 'Ana yelkeni direğe çekip açar. Boşlanınca yelken iner.', kas: 'Yelkeni basarken (açarken); camadandan sonra yelkeni yeniden germek için.', bos: 'Yelkeni indirirken ve camadan vururken.', yan: 'Gevşek kalırsa yelkenin ön kenarı kırışır, tekne rüzgâra yaklaşamaz.', bag: 'Ana ıskota ve pupa palangası kasılıyken yukarı gelmez. İndirmeden önce balançina kasılır, yoksa bumba düşer.' },
  furl: { ad: 'Sarma halatı', sek: ['donanim', 'furl'], ders: 'sarma', is: 'Floku öndeki telin çevresine perde gibi sarar. Boşlanınca flok açılır.', kas: 'Floku kapatırken ya da sert havada küçültürken.', bos: 'Floku açarken.', yan: 'Flok rüzgârla doluyken çekilirse çok ağırdır; birden bırakılırsa flok bir anda açılıp çarpar.', bag: 'Sararken flok ıskotaları boşlanır.' },
  vang: { ad: 'Pupa palangası', sek: ['donanim', 'vang'], ders: 'baski', is: 'Bumbayı aşağı çeker. Yelkenin arka kenarının ne kadar açık duracağını belirler.', kas: 'Rüzgâr yandan ya da arkadan gelirken: ıskota boşken bumba havaya kalkmasın.', bos: 'Yelken basarken, indirirken, camadan vururken; hafif havada.', yan: 'Boş kalırsa yelkenin tepesi açılır, güç kaçar. Fazlası yelkeni boğar.', bag: 'Balançina ile ters çalışır: biri kasılınca öbürü laçka olur.' },
  balanc: { ad: 'Balançina', sek: ['donanim', 'balanc'], ders: 'mandar', is: 'Direğin tepesinden bumbanın ucuna iner. Yelken inikken bumbayı havada tutar.', kas: 'Yelkeni indirmeden ve camadan vurmadan önce.', bos: 'Yelken tepeye çıkınca: bumbayı artık yelken taşır.', yan: 'Boşken yelken indirilirse bumba havuzluktakilerin üstüne düşer. Kasılı unutulursa yelken biçimini bulmaz.', bag: 'Pupa palangası ile ters çalışır. Ana ıskota kasılıyken bumbayı kaldıramaz.' },
  preventer: { ad: 'Bumba önleyici', sek: ['donanim', 'preventer'], ders: 'ayibacagi', is: 'Bumbayı bulunduğu yanda başa doğru bağlar.', kas: 'Rüzgâr tam arkadan gelirken.', bos: 'Kavança atmadan ve orsaya dönmeden önce.', yan: 'Yoksa dümen kaçınca bumba bir anda karşıya savrulur. Çözmeyi unutursan yelken geçemez.', bag: 'Bumba açıkken bağlanır. Ana ıskota kasılınca laçka olur.' },
  backstay: { ad: 'Kıç ıstralya gergisi', sek: ['donanim', 'backstay'], ders: 'kicistralya', is: 'Direğin tepesini arkaya çeker. Direk yay gibi eğilir, iki yelken birden düzleşir.', kas: 'Sert havada: düz yelken az güç üretir, tekne az yatar.', bos: 'Hafif havada ve rüzgâr arkadayken: bombeli yelken güçlüdür.', yan: 'Sert havada boşsa tekne çok yatar; hafif havada kasılıysa tekne yürümez.', bag: 'Öbür halatlara bağlı değildir.' },
  outhaul: { ad: 'Alt yaka gergisi', sek: ['donanim', 'outhaul'], ders: 'altabaso', is: 'Ana yelkenin alt kenarını bumbanın ucuna doğru gerer.', kas: 'Orsada ve sert havada: yelkenin altı düzleşir.', bos: 'Hafif havada ve geniş seyirde: yelkenin altı kepçe gibi açılır.', yan: 'Sert havada boşsa tekne gereksiz yatar.', bag: 'Yelken çok yüklüyken ağır gelir: ıskotayı biraz boşla.' },
  cunningham: { ad: 'Kaningam', sek: ['donanim', 'cunningham'], ders: 'kaningam', is: 'Ana yelkenin ön kenarını aşağı çekip gerer.', kas: 'Rüzgâr sertleşince: yelkenin karnı arkaya kaymasın.', bos: 'Hafif havada ve yelken basarken.', yan: 'Sert havada boşsa dümen ağırlaşır, tekne rüzgâra kaçmak ister.', bag: 'Kasılıyken mandar son karışları çıkaramaz.' },
  traveler: { ad: 'Iskota arabası', sek: ['araba'], ders: 'araba', is: 'Ana ıskotanın bağlı olduğu arabayı rayda sağa sola kaydırır: yelkenin biçimi bozulmadan açısı değişir.', kas: 'Rüzgâr hafifken: araba ortada, bumba ortada.', bos: 'Sağanakta: araba rüzgâraltına iner, tekne doğrulur.', yan: 'Sert havada ortada kalırsa tekne yatar, dümen ağırlaşır.', bag: 'Ana ıskotayla birlikte çalışır.' },
  balMandar: { ad: 'Balon mandarı', sek: ['donanim', 'balMandar'], ders: 'balonbas', is: 'Balonu direğin tepesine çeker.', kas: 'Balonu basarken: ara vermeden, tepeye kadar.', bos: 'Balonu indirirken: ekibin topladığı hızda.', yan: 'Yarı yolda durursa balon dolar, gelmez olur. Birden bırakılırsa balon suya düşer.', bag: 'Çekilirken balon ıskotaları boş durur.' },
  gonUst: { ad: 'Gönder üst baskısı', sek: ['donanim', 'gonUst'], ders: 'balonbas', is: 'Gönderin (balonun köşesini tutan çubuğun) ucunu yukarı kaldırır.', kas: 'Gönder aşağı sarkınca.', bos: 'Gönder fazla havadaysa; balonu indirirken.', yan: 'Gönder denize koşut durmazsa balon çarpık dolar.', bag: 'Alt baskı ile ters çalışır.' },
  gonAlt: { ad: 'Gönder alt baskısı', sek: ['donanim', 'gonAlt'], ders: 'balonbas', is: 'Gönderin ucunu aşağıda tutar.', kas: 'Gönder havaya kalkınca; sert havada.', bos: 'Gönder yükseltilirken.', yan: 'Boş kalırsa gönder havaya fırlar, balon sallanır.', bag: 'Üst baskı ile ters çalışır.' },
  tack: { ad: 'Tack halatı', sek: ['donanim', 'tack'], ders: 'bastonlu', is: 'Bastonlu balonun ön alt köşesini bastona çeker.', kas: 'Rüzgâr yandan gelirken: köşe bastonda dursun.', bos: 'Rüzgâr arkaya geçince: köşe yükselir, balon rüzgâra açılır.', yan: 'Dar açıda boşsa balonun önü çırpar.', bag: 'Bastonu olan teknelerde vardır.' },
};
export const SATIR = [['İŞİ', 'is'], ['KAS', 'kas'], ['BOŞLA', 'bos'], ['YANLIŞSA', 'yan'], ['BAĞLI', 'bag']];
