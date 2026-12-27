<p align="center">
  <img src="docs/images/banner.png" alt="FillHub afişi: 15 dilde gerçekçi sahte form verisi" width="100%">
</p>

<p align="center">
  <b>Web formları için 15 dilde gerçekçi ve tutarlı sahte veri.</b><br>
  Geliştiriciler ve test uzmanları için bir Chrome eklentisi. Varsayılan olarak gizlilik odaklı. Veri toplamaz.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/fillhub/chkkiamcnmilalgbokfofnhhlckmaihi"><img src="https://img.shields.io/badge/Chrome%20Web%20Store-y%C3%BCkle-4285F4?logo=googlechrome&logoColor=white" alt="FillHub Chrome Web Store'da"></a>
  <a href="https://github.com/kilicberkay/FillHub/releases/latest"><img src="https://img.shields.io/github/v/release/kilicberkay/FillHub" alt="Son sürüm"></a>
  <a href="https://github.com/kilicberkay/FillHub/actions/workflows/ci.yml"><img src="https://github.com/kilicberkay/FillHub/actions/workflows/ci.yml/badge.svg" alt="CI durumu"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/lisans-MIT-blue.svg" alt="MIT lisansı"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <a href="https://github.com/sponsors/kilicberkay"><img src="https://img.shields.io/badge/sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white" alt="GitHub Sponsors"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · Türkçe
</p>

<p align="center">
  <a href="#kurulum">Kurulum</a> · <a href="#özellikler">Özellikler</a> · <a href="#ekran-görüntüleri">Ekran görüntüleri</a> · <a href="docs/FAQ.md">SSS</a> · <a href="#geliştirme">Geliştirme</a>
</p>

<p align="center">
  <a href="docs/videos/demo-tr.mp4"><img src="docs/images/tr/demo.gif" alt="FillHub dört ülkede form doldurur, geri al ile eski hâline döner" width="90%"></a><br>
  <sub><a href="docs/videos/demo-tr.mp4">▶ Tam kaliteli videoyu izle (MP4, 1280×800)</a></sub>
</p>

| Diller | Tutarlılık | Kısayollar | Veri |
|---|---|---|---|
| 15 dil, 15 ülke profili | Her doldurmada tek ve tutarlı bir kişi | `Ctrl+Shift+F` doldurur, `Ctrl+Shift+U` geri alır | Toplanmaz |

---

## İçindekiler

- [Ne yapar](#ne-yapar)
- [Ekran görüntüleri](#ekran-görüntüleri)
- [Özellikler](#özellikler)
- [Kurulum](#kurulum)
- [Kullanım](#kullanım)
- [Veri nasıl üretilir](#veri-nasıl-üretilir)
- [Gizlilik ve güvenlik](#gizlilik-ve-güvenlik)
- [Nasıl çalışır](#nasıl-çalışır)
- [Geliştirme](#geliştirme)
- [Katkı ve güvenlik](#katkı-ve-güvenlik)
- [Destek](#destek)
- [Lisans](#lisans)

## Ne yapar

FillHub, bir web formunun alanlarını tek işlemle doldurur. Her alanın etiketini, adını ve türünü okur, ona uygun bir değer yazar: ad alanına bir ad, telefon alanına seçilen ülkenin biçimine uygun bir telefon numarası, kimlik alanına sağlaması geçerli bir test numarası.

Her doldurma **tutarlı tek bir kişi** üretir. Ad, soyad, e-posta, "e-postayı tekrar yazın" alanı, kullanıcı adı ve telefon aynı kişiye aittir. Değerleri karşılaştıran akışlar (örneğin e-postayı iki kez isteyen bir kayıt) gerçek bir kullanıcıyla olduğu gibi davranır.

<p align="center">
  <img src="docs/images/tr/fill-form.png" alt="FillHub'ın doldurduğu bir kayıt formu" width="90%">
</p>

## Ekran görüntüleri

<table align="center" width="100%">
  <tr>
    <td align="center" width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/tr/dark/settings-profiles.png">
        <img src="docs/images/tr/light/settings-profiles.png" alt="Sabit test hesabının bulunduğu kimlik profilleri sayfası" width="100%">
      </picture><br>
      <sub>Kimlik profilleri</sub>
    </td>
    <td align="center" width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/tr/dark/settings-rules.png">
        <img src="docs/images/tr/light/settings-rules.png" alt="CSS seçicilerini veri türlerine eşleyen özel kurallar sayfası" width="100%">
      </picture><br>
      <sub>Özel kurallar</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/tr/dark/settings-general.png">
        <img src="docs/images/tr/light/settings-general.png" alt="Varsayılan ülke ve akıllı özelliklerin bulunduğu genel ayarlar" width="100%">
      </picture><br>
      <sub>Genel ayarlar</sub>
    </td>
  </tr>
</table>

## Özellikler

### Tek işlemle form doldurma

`Ctrl+Shift+F` (macOS'ta `Command+Shift+F`) tuşlarına basın, araç çubuğundaki FillHub simgesine tıklayın ya da sağ tık menüsünden **Formu sahte verilerle doldur** seçeneğini kullanın. Varsayılan ülke ve profili ayar sayfasından değiştirin; sayfa, sağ tık menüsündeki **Ayarlar** ile (simgeye sağ tıklayarak da) açılır. Tek bir alan için **Bu alanı doldur** seçeneği vardır. **Geri al**, son doldurmadan önceki hâli geri yükler.

### 15 dil, 15 ülke

Ad, şehir, posta kodu, telefon, şirket ve kimlik numaraları seçilen ülke profilinin biçimini izler.

| Dil | Ülke profili | Dil | Ülke profili |
|---|---|---|---|
| İngilizce | Amerika Birleşik Devletleri | Hintçe | Hindistan |
| Türkçe | Türkiye | Bengalce | Bangladeş |
| İspanyolca | Meksika | Urduca | Pakistan |
| Fransızca | Fransa | Endonezyaca | Endonezya |
| Almanca | Almanya | Vietnamca | Vietnam |
| Portekizce | Brezilya | Arapça | Mısır |
| Rusça | Rusya | Çince | Çin |
| Japonca | Japonya | | |

Diğer ülkeler de seçilebilir, ancak kendi verileri yoktur: dillerinin ülke profili kullanılır (ör. Birleşik Krallık için Amerika Birleşik Devletleri) ve ayar sayfası bunu belirtir.

Rusça soyadları cinsiyete göre çekimlenir. Latin alfabesi dışındaki adlar, e-posta adreslerinde kullanılan Latin karşılıklarıyla birlikte gelir.

### Güvenli mod (PII Safe)

Güvenli mod **varsayılan olarak açıktır**. Kişisel tanımlayıcıları, test verisi olduğu açıkça belli olan değerlerle değiştirir. Aşağıdaki örnekler Türkiye (`tr-TR`) içindir:

| Alan | Güvenli mod açık | Güvenli mod kapalı |
|---|---|---|
| Ad | Dil havuzlarından karışık adlar | Aynı havuzlar |
| E-posta | `ayse.demir47@example.com` (yalnızca test alan adları) | Aynı: yalnızca ayrılmış test alan adları |
| Telefon | `5320000000` (operatör öneki ve sıfırlar) | `5320478545` (gerçekçi) |
| TC Kimlik No | `11111111110` (sağlaması geçerli test numarası) | Rastgele, sağlaması geçerli bir numara |
| Şirket ve web sitesi | `Test Şirketi 4821`, `https://www.example.org` | Ülkenin şirket listesinden adlar; web sitesi `https://www.example.org` olarak kalır |

### Akıllı alan tanıma

Her alan; `type`, `autocomplete` değeri ve metinlerinden sınıflandırılır: `name`, `id`, placeholder, `title`, `aria-label`, `aria-labelledby` ve bağlı `<label>`. Sayı alanları (`type="number"`) da telefon, posta kodu veya kimlik alanı olarak tanınabilir ve yalnızca rakam alır. Tanıma korpusu 15 dildeki 100'den fazla etiketi kapsar; bunların arasında `Soyadınız` (soyad) gibi, ad olarak okunmaması gereken zor etiketler de vardır. Açılır listeler, içerdikleri ülke, il, telefon kodu ve cinsiyet seçenekleriyle eşleştirilir; ülke adları sayfanın dilinde de aranır. Kart alanlarına her zaman herkese açık test kartı `4242 4242 4242 4242` yazılır, rastgele numara yazılmaz.

### Kimlik profilleri

Bir profil, doldurmada kimin kullanılacağını belirler:

- **Her doldurmada rastgele** (varsayılan): her seferinde yeni ve tutarlı bir kişi.
- **Sabit kişi**: her seferinde aynı kişi; isterseniz "başka kişi üret" ile yenisini oluşturabilirsiniz.

Bir profil değerleri de sabitleyebilir: ad, soyad, e-posta, telefon ve şifre. Sabit değerler profil aktifken her doldurmada kullanılır; böylece bir profil sabit bir test hesabını tutabilir. E-posta, sabit adlarla tutarlı kalır. Sabit değerler tarayıcıda şifrelenmeden saklanır; gerçek bir şifre girmeyin.

Profilleri **Profiller** sayfasında oluşturun, düzenleyin ve değiştirin. Aktif profil her zaman en üstte gösterilir.

### Özel kurallar

Yerleşik tanıma bir alanı kaçırırsa, **Özel Kurallar** sayfasında bir CSS seçicisini bir veri türüne eşleyebilirsiniz. Kurallar sırayla denenir ve ilk eşleşen kazanır.

### Akıllı form davranışı

- **Akıllı e-posta bağlantısı**: e-posta alanları üretilen ada uyar.
- **Şifreleri eşleştir**: "şifreyi tekrar yazın" alanları aynı değeri alır.
- **Onay kutuları** (şartlar, gizlilik, KVKK) işaretlenir; **pazarlama kutuları** (bülten, kampanya) işaretsiz kalır. Zorunlu kutular her zaman işaretlenir. Diğer kutular rastgele ayarlanır; **Tüm onay kutularını işaretle** açıksa hepsi işaretlenir. **Onay kutularını işaretle** ayarını kapatırsanız onay kutuları da rastgele politikaya girer.
- **Radyo grupları** yalnızca bir seçenek alır. Asıl girdiyi görünen bir etiketin arkasına gizleyen özel stilli onay kutuları ve radyolar da doldurulur.
- **HTML kısıtları** uygulanır: `pattern`, `minlength`, tarih ve saat alanlarının `min` ve `max` sınırları.
- **Tarih alanları** 2000 ile bugün arasında tarihler alır. Doğum tarihi alanlarına kişinin doğum tarihi yazılır (kişi her zaman 18-70 yaşındadır); bitiş tarihi başlangıçtan önce olmaz.
- **Metin alanları**, seçilen ülke profilinin dilinde örnek cümleler alır. Uzun cümleler çok satırlı alanlara, değerler alanın `maxlength` sınırına kırpılarak yazılır.
- **URL alanları** gerçek sitelere değil, ayrılmış örnek alan adlarına bağlantılar alır.
- **Dosya alanları** üretilmiş bir dosya alır.
- **Otomatik gönderim** (varsayılan olarak kapalı) doldurmadan sonra, doldurulan formun gerçek gönderim düğmesine basar; sayfadaki başka bir forma (ör. arama kutusu) basmaz. İptal, Sil gibi sahte veya yıkıcı düğmelere hiçbir zaman basılmaz. **Genel** sayfasında siteler otomatik gönderimin dışında tutulabilir; bu sitelerde alanlar yine doldurulur.
- **Aynı kökenli iframe içinde çalışır**, devre dışı ve salt okunur alanları atlar, yazdığı değerleri React ve Vue gibi çerçevelerin durumuyla senkron tutar. Başka sitelerden gelen (ör. çoğu ödeme formu) ve `sandbox` ile kısıtlanmış iframe'ler ek erişim ister: **Genel** sayfasında **Diğer sitelerin iframe'lerini doldur** seçeneğini açıp Chrome'un sorusunu onaylayın. Varsayılan olarak kapalıdır; kapatınca izin kaldırılır. Captcha iframe'lerine hiçbir zaman dokunulmaz.

### Captcha'lara asla tıklanmaz

FillHub captcha'ya tıklamaz, çözmez ve captcha API'lerini çağırmaz. Sayfada görünür bir reCAPTCHA, hCaptcha veya Turnstile varsa FillHub onu çerçeveler, bir bildirim gösterir, doğrulamayı sizin tamamlamanızı bekler ve otomatik gönderim yapmaz. Sayfayı captcha'ya kaydırmaz ve odağı oraya taşımaz. Görünmez reCAPTCHA (v3 ve görünmez v2 rozeti) kullanıcıdan bir şey istemediği için görünür captcha sayılmaz.

### Ayarlar

- **Genel**: varsayılan ülke, akıllı özellikler, güvenli mod, otomatik gönderim ve site istisnaları, ayar yedeği (JSON dosyasına dışa aktarma ve dosyadan içe aktarma) ve tanılama raporu. Rapor yalnızca sayıları ve ayar bayraklarını içerir; değer, etiket, profil adı veya adres içermez.
- **Profiller**: kimlik profilleri ve sabit değerler (yukarıya bakın).
- **Özel Kurallar**: seçici-tür kuralları.
- **Hakkında**: sürüm, proje bilgileri ve arayüz dili (15 dil).
- **Destek ol**: projeyi nasıl destekleyebileceğiniz.

Üst bilgideki düğme açık ve koyu tema arasında geçiş yapar. Sayfadaki bildirimler aynı arayüz dilini ve temayı kullanır.
## Kurulum

### Chrome Web Store (önerilen)

**[FillHub'ı Chrome'a ekleyin](https://chromewebstore.google.com/detail/fillhub/chkkiamcnmilalgbokfofnhhlckmaihi)**

Mağaza güncellemeleri Google incelemesinden geçtiği için mağazadaki sürüm [son sürümün](https://github.com/kilicberkay/FillHub/releases/latest) gerisinde kalabilir. En yeni paket her zaman sürüm sayfasındadır.

### Kaynaktan (geliştirici modu)

1. Depoyu klonlayın ya da [Sürümler sayfası](https://github.com/kilicberkay/FillHub/releases) üzerinden en son `fillhub-*.zip` dosyasını indirip açın.
2. `chrome://extensions` adresini açın ve **Geliştirici modu**nu etkinleştirin.
3. **Paketlenmemiş öğe yükle** düğmesine tıklayın ve `extension/` klasörünü (içinde `manifest.json` bulunan klasör) seçin.
4. Herhangi bir form içeren sayfayı açın ve `Ctrl+Shift+F` tuşlarına basın ya da araç çubuğundaki FillHub simgesine tıklayın.

Chrome 116 veya üzeri, ya da Manifest V3 destekleyen Chromium tabanlı bir tarayıcı gerekir.

## Kullanım

| İşlem | Kısayol | Menü veya araç çubuğu |
|---|---|---|
| Tüm formu doldur | `Ctrl+Shift+F` (macOS: `Command+Shift+F`) | FillHub simgesine tıkla veya sağ tık → *Formu sahte verilerle doldur* |
| Odaklanılan alanı doldur | yok | Alana sağ tık → *Bu alanı doldur* |
| Ayarları aç | yok | Sağ tık → *Ayarlar* (araç çubuğu simgesine sağ tıklandığında da) |
| Kaos modu (fuzz testleri için olağandışı değerler) | `Ctrl+Shift+Y` | yok |
| Son doldurmayı geri al | `Ctrl+Shift+U` | Sağ tık → *Sahte doldurmayı geri al* |

Kısayollar `chrome://extensions/shortcuts` adresinden değiştirilebilir.

Önceki sürümlerde ülke ve profil için araç çubuğu açılır penceresi vardı. 1.4.1'den itibaren simge sayfayı doğrudan doldurur; aynı seçenekler ayar sayfasındadır.

## Veri nasıl üretilir

Her doldurma dört adımdan geçer:

1. **Yerel ayar.** Varsayılan ülke ve dil; ad, şehir, şirket ve sokak havuzlarını seçer.
2. **Kişi.** Doldurma için bir kişi üretilir ya da sabit profilden alınır. Ad, şehir, posta kodu, telefon, kimlik numaraları, şirket ve e-posta yerel kısmını içerir.
3. **Alan.** Her alan sınıflandırılır ve doğru türde bir değer alır. `pattern` ve `minlength` gibi biçim kuralları önce uygulanır.
4. **Tutarlılık.** Aynı şeyi ifade eden değerler, örneğin e-posta ve onu doğrulayan alan, aynı kişiden üretilir.

### Kimlik numaraları ve doğrulama düzeyi

FillHub, ülkesinin genel sağlama algoritmasını geçen kimlik numaraları üretebilir. Sağlamanın geçmesi, numaranın kimseye ait olduğu anlamına gelmez.

| Kimlik | Ülke | Doğrulama düzeyi |
|---|---|---|
| TC Kimlik No (TCKN) | Türkiye | Sağlama; bilinen test vektörleriyle doğrulanmış |
| CPF | Brezilya | Sağlama |
| CNPJ | Brezilya | Sağlama |
| Çin kimlik numarası | Çin | Sağlama |
| SNILS | Rusya | Sağlama |
| INN (10 hane) | Rusya | Sağlama |
| My Number | Japonya | Sağlama |
| NIR | Fransa | Sağlama |
| CURP | Meksika | Sağlama |
| Aadhaar | Hindistan | Sağlama (Verhoeff) |
| IBAN | Birçok ülke | Sağlama (mod 97) |
| INN (12 hane) | Rusya | Yalnızca algoritma; bilinen bir vektörle doğrulanmadı |
| VKN, SSN, EIN ve diğer resmî numaralar | Çeşitli | Yalnızca biçim; geçerlilik iddia edilmez |

## Gizlilik ve güvenlik

- **Veri toplanmaz.** FillHub'da analitik, telemetri, hesap veya sunucu yoktur. Hiçbir şey tarayıcınızdan çıkmaz.
- **Ayarlar yerel kalır**, `chrome.storage.local` içinde saklanır.
- **İzinler minimumda tutulur**: `storage` (ayarlar), `contextMenus` (Ayarlar dahil sağ tık öğeleri), `scripting` (doldurma betiklerini yalnızca siz başlattığınızda enjekte eder) ve `activeTab` (yalnızca araç çubuğu simgesine tıkladığınızda, kısayola bastığınızda veya menü öğesini kullandığınızda, yalnızca o sekme için). Tüm sitelere erişim yoktur; kullanmadığınız sayfalarda hiçbir betik çalışmaz.
- **Üretilen veriler test içindir.** Güvenli mod varsayılan olarak açıktır. Üretilen verileri gerçek uygulamalarda, satın almalarda veya kimlik beyanlarında kullanmayın.

Tam politika: [PRIVACY.md](PRIVACY.md).

## Nasıl çalışır

```mermaid
flowchart LR
    A["Araç çubuğu simgesi, kısayol<br/>veya sağ tık menüsü"] --> B["Servis çalışanı<br/>scripts/background.js"]
    B -->|"fill · fill_field · undo"| C["Kullanıldığında enjekte edilen içerik betiği<br/>scripts/content.js"]
    S[("chrome.storage.local<br/>ayarlar ve profiller")] --> C
    C --> D["Alan tanıma<br/>scripts/field-detect.js"]
    D --> E["Üreteç<br/>generator.js · locale-data.js · id-rules.js"]
    E --> F["setNativeValue<br/>değeri yazar, olayları tetikler"]
```

Tasarım ayrıntıları [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) dosyasında.

## Geliştirme

**Gereksinimler:** Node.js 20 veya üzeri. Eklentinin kendisinde derleme adımı ve çalışma zamanı bağımlılığı yoktur. npm yalnızca geliştirme araçları için kullanılır: ayar sayfası CSS'ini üreten Tailwind CLI ve test çalıştırıcısı.

```bash
npm ci
npm test              # tüm denetimler, tarayıcı testleri dahil (Chromium gerekir)
npm run test:quick    # tarayıcı testleri hariç tüm denetimler
npm run check         # her JavaScript dosyasında sözdizimi denetimi
npm run verify        # veri denetimi: kimlik vektörleri, harita bütünlüğü, ülke başına 300 kişi, çeviriler
npm run build         # Chrome Web Store için dist/fillhub-<sürüm>.zip
npm run build:css     # arayüz değişince options/options.css dosyasını yeniden üretir
```

Tarayıcı testleri `CHROME_BIN`, `PLAYWRIGHT_BROWSERS_PATH` ya da varsayılan Playwright önbelleğindeki Chromium'u kullanır. Tarayıcı yoksa atlanırlar.

<details>
<summary><b>Proje yapısı</b></summary>

```
FillHub/
├── extension/           Eklentinin kendisi; paketlenen klasör budur
│   ├── manifest.json    Manifest V3: ad, izinler, kısayollar
│   ├── _locales/        Yerelleştirilmiş ad, açıklama, kısayol ve menü metinleri (15 dil)
│   ├── scripts/         Servis çalışanı, içerik betikleri, üreteç, tanıma, veri
│   ├── options/         Ayar sayfası: HTML, JavaScript, çeviriler, Tailwind kaynağı ve çıktısı
│   └── icons/           Araç çubuğu ve mağaza simgeleri (vektör kaynak: logo.svg)
├── tests/               Birim testleri (tests/unit) ve tarayıcı testleri (tests/e2e)
├── tools/               Sözdizimi denetimi, veri doğrulama, zip derleme, mağaza görseli üreteci
├── store/               Chrome Web Store ilan metinleri, gizlilik metni ve mağaza görselleri
├── docs/                Mimari, SSS, çeviri rehberi, üçüncü taraf bildirimleri ve README görselleri
├── .github/             CI ve yayın iş akışları, şablonlar, katkı rehberi, davranış kuralları, güvenlik politikası
├── README.md            İngilizce README (Türkçesi README.tr.md)
├── CHANGELOG.md         Sürüm geçmişi
├── PRIVACY.md           Gizlilik politikası
├── LICENSE              MIT lisansı
├── AGENTS.md            Bu depoda çalışan yapay zekâ kodlama ajanları için notlar
└── package.json         Geliştirme araçları (npm); eklentinin kendisinin bağımlılığı yoktur
```

</details>

## Belgeler

- [SSS](docs/FAQ.md): captcha, güvenli mod ve onay kutuları dahil sık sorulan sorular (İngilizce).
- [Mimari](docs/ARCHITECTURE.md): parçaların nasıl bir araya geldiği (İngilizce).
- [Çeviri](docs/TRANSLATING.md): çevirileri nasıl iyileştireceğiniz veya yeni dil ekleyeceğiniz (İngilizce).

## Katkı ve güvenlik

- Katkılar memnuniyetle karşılanır. Önce [CONTRIBUTING.md](.github/CONTRIBUTING.md) dosyasını okuyun ve [Davranış Kuralları](.github/CODE_OF_CONDUCT.md)'na uyun.
- Güvenlik sorunlarını **Security** sekmesinden (*Report a vulnerability*) özel olarak bildirin. Bkz. [SECURITY.md](.github/SECURITY.md).

## Destek

FillHub ücretsiz ve açık kaynaktır. Zamanınızı kazandırdıysa geliştirmeyi [GitHub Sponsors](https://github.com/sponsors/kilicberkay) üzerinden destekleyebilirsiniz. Destek hiçbir zaman zorunlu değildir.

## Lisans

[MIT](LICENSE) © 2025-2026 Berkay Kılıç. Geist yazı tipi (SIL OFL 1.1) dahil üçüncü taraf bildirimleri [THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md) dosyasındadır.
