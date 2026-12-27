# FillHub — Ajan Notları

## Proje Özeti
MV3 Chrome uzantısı. Çalışma zamanında bağımlılık yok; eklenti dosyaları `extension/` klasöründedir ve
doğrudan "unpacked extension" olarak yüklenir (paketlenen tek klasör budur). Geliştirme araçları npm ile gelir: Tailwind CLI (`npm run build:css`),
testler (`npm test`, `npm run test:quick`) ve mağaza paketi (`npm run build` → `dist/fillhub-<sürüm>.zip`).
Doldurma mantığı sayfa bağlamında içerik betiği olarak çalışır.

## Dosya Yapısı
Tüm yollar depo köküne göredir; eklenti dosyaları `extension/` altındadır (ör. `extension/scripts/content.js`).
- `extension/manifest.json` — MV3 tanımı. İçerik betikleri manifestte tanımlı değildir; `background.js` içindeki `CONTENT_FILES` listesi,
  kullanıcı doldurmayı başlattığında `chrome.scripting` ile her çerçeveye (eksik olanlara) enjekte edilir.
  İzinler `storage`, `contextMenus`, `scripting` ve `activeTab` ile sınırlıdır; zorunlu host izni yoktur. `optional_host_permissions` yalnız ayar sayfasındaki
  "Diğer sitelerin iframe'lerini doldur" ile istenir (durum depoda tutulmaz, iznin kendisidir); captcha iframe'lerine betik enjekte edilmez (`CAPTCHA_FRAME`).
  Araç çubuğu simgesinin açılır penceresi yoktur: tıklama `chrome.action.onClicked` ile formu hemen doldurur.
  Sekme erişimi yalnızca kullanıcı eylemiyle (simge tıklaması, kısayol, sağ tık menüsü) verilir ve sekmeden ayrılınca biter.
- `extension/scripts/locale-data.js` — `FillHubLocaleData`: 15 dilin havuzları (ad, soyad, Latin karşılıklar,
  UI havuzları) ve 15 ülkenin profilleri (şehir+posta öneki, telefon, adres şablonu, kimlik/IBAN belirtimi).
- `extension/scripts/id-rules.js` — `FillHubIdRules`: kimlik/vergi algoritmaları (sağlama vs. biçim ayrımıyla).
- `extension/scripts/field-detect.js` — `FillHubDetect`: alan sınıflandırması (`classify`), jeton eşleştirme, öncelikli
  kurallar; `input.type` ve `autocomplete` sinyalleri etiketten önce gelir. Korpus: `tests/unit/field-corpus.mjs`.
- `extension/scripts/generator.js` — `FakeDataGenerator`: yerel çözümleme (`canonicalLocale`, `resolveLocale`),
  `createPerson` (doldurma başına tutarlı kişi), `generate(type, locale, context)`.
  Tarayıcıda global, Node'da `module.exports` olarak kullanılabilir. Yükleme sırası (`CONTENT_FILES`): locale-data → id-rules → field-detect → generator → site-rules → content-dates → content.
- `extension/scripts/site-rules.js` — `FillHubSiteRules`: alan adı normalizasyonu ve otomatik gönderim istisnası eşleşmesi (alt alan adları dahil).
- `extension/scripts/backup.js` — `FillHubBackup`: yedek dosyası üretimi ve içe aktarma doğrulaması (alan alan; boyut, biçim, seçici, tür, kimlik yapısı).
- `extension/scripts/diagnostics.js` — `FillHubDiagnostics`: tanılama raporu; kişisel veri (ad, değer, etiket, profil adı, site adresi) içermez.
- `extension/scripts/content-dates.js` — tarih alanlarının air-datepicker takvimiyle doldurulması (DOM sözleşmesi, gezinme, yıl atlama).
- Persona göçü (`migrateProfiles`) ve etkin kimlik (`activeIdentity`) ayar sayfası ve içerik betiğindedir.
  Ülke ve profil ayar sayfasından değiştirilir. Sayfada seçici testi yoktur; özel kurallar ayar sayfasında girilir.
- `tools/verify-data.js` — bağımlılıksız denetim (`node tools/verify-data.js`): bilinen vektörler, harita
  bütünlüğü, 15 ülkede 300'er kişi, i18n anahtar eşleşmesi.
- `extension/scripts/content.js` — doldurma motoru (captcha: yalnız vurgulama ve bildirim): alan tespiti (`identifyField`), değer yazma
  (`assignFieldValue`), dosya/select/radio/tarih-picker yolları, geri alma (`undoFill`),
  mesaj dinleyicisi.
- `extension/scripts/background.js` — servis çalışanı: sağ tık menüleri (`chrome.i18n`, Ayarlar dahil), kısayollar ve
  araç çubuğu simgesi tıklaması (`chrome.action.onClicked`). `default_popup` yoktur; simge tıklaması `runTabAction(tab, 'fill')` çağırır.
  Menüler `onInstalled` içinde `await chrome.contextMenus.removeAll()` sonrası yeniden kurulur (güncellemede çift kimlik hatası olmasın).
  `openSettings` hem sayfa menüsünde hem simgenin sağ tık menüsünde görünür (`contexts: ["all"]`) ve `chrome.runtime.openOptionsPage()` açar.
  Doldurma ve geri alma `runInTab` ile her çerçeveye gider; doldurmada çerçeveler bildirim göstermez (`deferToast`), arka plan
  sayıları toplayıp üst çerçeveye `fill_result` gönderir. Bildirimdeki Geri al `undo-all` mesajıyla her çerçeveyi geri alır.
  "Bu alanı doldur" yalnız `info.frameId` çerçevesine gider. Tüm `executeScript` çağrıları `injectImmediately: true` kullanır:
  varsayılan "boşta" beklemesi, hiç boşa geçmeyen bir çerçevede (ör. `about:blank#…` iframe) çağrıyı süresiz bekletir.
- `extension/options/` — ayar sayfası (`generator.js` betik olarak yüklenir); persona/şablon yönetimi burada.
  - `ui.src.css` — tasarım kaynağı: `@theme` tokenları (marka skalası, gölgeler), `@utility` yardımcıları,
    form taban kuralları, `@font-face`. `@source` ile `options.html` ve `options.js` taranır. Popup kaynağı yoktur.
  - `options.css` — **üretilmiş**, elle düzenlenmez: `npm run build:css` (Tailwind CLI 4.3.5, küçültülmüş).
    `ui.src.css`, `options.html` veya `options.js` sınıf içerdiğinde yeniden üretilmelidir.
  - `i18n.js` — ayar sayfası metinleri, 15 dil; her dilde aynı anahtar kümesi (`tools/verify-data.js` ve birim testi denetler).
  - `fonts/` — Geist ve Geist Mono `woff2` dosyaları (SIL OFL 1.1; lisans `fonts/OFL.txt`). Google Fonts bağlantısı yoktur.
  - Yeni bileşen eklerken mevcut sınıf sözleşmesini kullanın (`text-muted`, `text-soft`, `text-strong`, `meta`,
    `eyebrow`, `chip`, `chip-active`, `table-head`, `focus-ring`, `ui-checkbox`).
- `extension/_locales/` — 15 dilde `extName`, `extDescription` (≤132 karakter), `actionTitle`, komut ve bağlam menüsü
  başlıkları. `extension/manifest.json` bu anahtarları `__MSG_…__` ile kullanır; `background.js` menüleri `chrome.i18n` ile kurar.
- `extension/icons/` — araç çubuğu/sayfa ikonları: `logo16/48/128.png`. Vektör kaynak `extension/icons/logo.svg`;
  PNG'ler `rsvg-convert -w <boy> -h <boy> icons/logo.svg` ile üretilir (marka grafiği: pembe degrade
  `#fb7aa8 → #f74a87 → #c2185b` üstünde beyaz "F" ve merkez düğümü). Sürüm etiketi ayar sayfasında
  `extension/manifest.json` sürümünden okunur, ayrıca yazılmaz.
- `tests/unit/` — `node --test` birim testleri (alan korpusu, kimlik vektörleri, üreteç, persona göçü, statik denetimler).
- `tests/e2e/` — gerçek Chromium'da uzantı testleri. `harness.mjs` yerel form sunucusu, `fixtures/form.html` (TR) ve
  `form-en.html` (EN) sağlar; uzantının servis çalışanı üzerinden komut gönderir.
- `tools/` — `check-syntax.js`, `run-tests.js`, `verify-data.js`, `build.js` (zip), `make-store-assets.mjs`
  (mağaza görselleri), `lib/browser.mjs` (CDP istemcisi).
- `store/` — Chrome Web Store materyali: ilan metinleri (15 dil, `listing/<locale>.md`), izin gerekçeleri, görseller. Pakete girmez.
- `docs/ARCHITECTURE.md`, `docs/THIRD_PARTY_NOTICES.md`, `.github/CONTRIBUTING.md`, `.github/SECURITY.md`, `PRIVACY.md`, `CHANGELOG.md`, `LICENSE` (MIT).
- `.github/` — CI (`ci.yml`), yayın (`release.yml`), şablonlar, `FUNDING.yml`.

## Değişmez Kurallar
- Değer yazımı tek noktadan yapılır: `setNativeValue` / `assignFieldValue`. Doğrudan
  `input.value = ...` ataması yapılmaz (React/Vue senkronizasyonu ve dosya alanı hataları).
  Zengin metin alanları (`contenteditable`, `isRichEditable`) da `assignFieldValue` içinden geçer ve
  `setRichText` ile yazılır: önce editörün `execCommand('insertText')` yolu, yoksa doğrudan metin.
  Geri alma bu alanlarda `snapshotField` içindeki `text` değerini kullanır.
- Dosya alanları `DataTransfer` + `File` ile doldurulur; `webkitdirectory` alanları atlanır.
  `multiple` alanlara iki dosya yazılır (`ad.pdf`, `ad-2.pdf`).
- Dosya alanlarında görünürlük kontrolü uygulanmaz (gizli dosya alanı standarttır).
- Üretilen tarihler 2000 ile bugün arasındadır (`date`, `datetime`; dolayısıyla `month`/`week` alanları). Kişinin `birthDate`
  değeri 18-70 yaş aralığındadır ve doğum tarihi alanlarına yazılır; başlangıç/bitiş alanları (`dateRole`) sıralı bir aralık alır. Diğerlerinde yıl rastgele seçilir, ay 1-12, gün 1-28 aralığındadır; içinde bulunulan yıl seçilirse ay ve
  gün bugünü geçmez (gelecek tarih üretilmez). Sabit "bu yıl" tekrarı yapılmaz.
- Geniş yıl aralığı aylık tıklama bütçesini aşar: uzak hedeflerde takvim önce yıl görünümüne
  atlanır (v3 klavye kısayolları `Shift+Ok` ±1 yıl, `Alt+Ok` ±10 yıl; v2'de başlıkla yıl
  görünümü + on yıl gezinmesi + yıl ve ay hücresi). Atlama başarısızsa ve hedef hâlâ
  `PICKER_NAV_LIMIT` ayından uzaksa hiç tıklama yapılmaz, doğrudan yazım yedeği devralır.
- Tarih alanlarında önce picker etkileşimi denenir (air-datepicker v2/v3 DOM sözleşmesi),
  başarısız olursa değer doğrudan yazılır. Picker konteyneri ilk açılışta oluştuğu için, sayfada
  henüz konteyner yoksa yazılabilir alanda açma denemesi yapılmaz; `readonly` alanda tek yol
  takvim olduğundan deneme sürdürülür ve takvim açılmazsa alan tümüyle atlanır.
- Maskeli tarih widget'ları (`x_date_display` görünen alan + `x` gizli alan): görünen alana
  placeholder/pattern'den tespit edilen yerel biçim (ör. `gg.aa.yyyy` → `15.07.2026`), gizli alana
  ISO yazılır. Sayfa betiği kendi olay işleyicisiyle gizli alanı doldurduysa değeri ezilmez.
- Uzun süren işler `pendingTasks` kuyruğuna eklenir ve `drainTasks()` ile seri çalıştırılır;
  mesaj yanıtı yalnız iş bittikten sonra gönderilir (`return true`).
- Taze kurulum varsayılanları içerik betiğinin mesaj dinleyicisinde normalize edilir: `piiSafe`
  hiç kaydedilmemişse `true`, `preferredLocale` yoksa `navigator.language`; ayarlarda açıkça
  `false` yazılmışsa korunur. Ayar sayfasının ilk kurulumu ülke ve arayüz dilini tarayıcıdan
  tespit edip kaydeder (`detectDefaultCountry` / `detectDefaultUiLang`). Tercih, ülke seçicisiyle aynı
  kanonik biçimde (`xx-YY`) saklanır; `detectDefaultCountry` tarayıcı dilini `canonicalLocale` ile çevirir.
- HTML5 kısıtları uygulanır: `pattern` desteklenen alt kümedeyse tip mantığından önce karşılanır
  (ör. `\d{11}` → `55555555555`), `min`/`max` `date`/`datetime-local`/`time`/`month`/`week`
  alanlarında sözlüksel olarak kırpılır, `minlength` altındaki metin `x` ile doldurulur.
- Metin alanlarında önce örnek şekil uyumu denenir (`generateFromPattern` /
  `fillFromShape`, ör. `Orn: 2024/123`, `inputmode="numeric"`); desteklenmeyen kalıpta Lorem'e
  düşülür. HTML gövde yalnızca çok satırlı (`textarea`) alanlara yazılır. Metin üretimi yerel dilin
  örnek cümlelerinden yapılır (`sampleShort` tek satır, `sampleLong` çok satır); `maxlength` kelime
  sınırında kırpılır (`trimToLength`). Lorem yerine İngilizce yedek yalnızca dil havuzu yoksa kullanılır.
- Telefon alanı tespiti kelime sınırı kullanır: `tel`, `tel_no`, `tel-no` eşleşir; `hotel`,
  `total` gibi kelimeler eşleşmez.
- Devre dışı denetimler doldurulmaz: `fillField` girişindeki `isControlDisabled` denetimi kendi
  `disabled` niteliğini ve `fieldset[disabled]` ebeveynini tek noktadan dışlar (input, textarea,
  select, checkbox/radio, radio grubu seçimi).
- `readonly` alanlara doğrudan değer yazılmaz; tek istisna takvim etkileşimiyle doldurulan tarih
  alanlarıdır (yerel tipli `date`/`datetime-local`/`time`/`month`/`week` alanları atlanır).
- Onay kutuları her doldurmada hedef duruma getirilir (üst üste doldurma birikmez). Karar sırası:
  `required` / `aria-required="true"` ve radio → işaretli; `checkAllBoxes` (varsayılan kapalı) → işaretli;
  pazarlama (`classifyCheckbox`: bülten, kampanya, newsletter, marketing…) → işaretsiz; gizlilik/şart/KVKK/
  açık rıza → işaretli, yalnız `consentBoxes` ayarı açıksa (varsayılan açık); diğerleri %50 çekilişle.
  Hedef durum zaten sağlanıyorsa kutuya hiç yazılmaz. `undo` dolum öncesi durumu geri yükler. Radio'da
  rastgelelik uygulanmaz (grup başına tek seçim). Sınıflandırıcı etiket metnine bakar; "robot/human/captcha"
  etiketleri bu politikanın dışında tutulmaz, genel kurala tabidir.
- Captcha'lara otomatik müdahale edilmez: içerik betiği captcha'ya tıklamaz, çözmez ve `grecaptcha` /
  `turnstile` / `hcaptcha` API'lerini çağırmaz. Yalnızca görünür bir captcha (`CAPTCHA_SELECTORS`) varsa öğe
  vurgulanır ve "captcha'yı kendiniz tamamlayın" bildirimi gösterilir; doğrulamayı kullanıcı tamamlar.
  Vurgulama captcha'ya kaydırma ya da odaklanma yapmaz. Otomatik gönderim captcha ile ilgili düğmeleri
  (`CAPTCHA_BUTTON_TEXT`, ör. "Ben robot değilim") ve captcha kapsayıcısındaki düğmeleri hiçbir koşulda tıklamaz.
  Captcha kelimesi geçen etiketler dahil her onay kutusu genel onay kutusu politikasına tabidir; etiket
  tıklaması (`label.click()`) kutuyu geri aldığı için kullanılmaz.
- Otomatik gönderim yalnız gerçek gönderim kontrollerine basar (`button[type=submit]`,
  `input[type=submit]`, `input[type=image]`, form içi tipsiz `button`); `role="button"` gibi sahte
  butonlar ve yıkıcı/ikincil metinli kontroller (İptal, Sil, Temizle, Reset...) dışarıda kalır.
  Yıkıcı metin kelime sınırıyla eşleşir; "Reset password" ve "Geri bildirim" gibi gönderim ifadeleri (`SAFE_SUBMIT_TEXT`)
  dışlanmaz. Düğme, son doldurmada en çok alanı değişen formdan (`filledForm`) seçilir; hiçbir alan bir forma bağlı
  değilse sayfa genelinde aranır.
- Görünmez reCAPTCHA (v3 ve görünmez v2 rozeti: `.grecaptcha-badge`, `data-size="invisible"`, `size=invisible`) görünür
  captcha sayılmaz; captcha görünürlüğü `isElementVisible` ile denetlenir (CSS ile gizlenmiş rozet görünür değildir).
- Onay kutusu ve radyo görünürlüğü `isFieldVisible` ile denetlenir: asıl girdi gizli (`opacity:0`, `display:none`)
  olsa da bağlı etiketi görünüyorsa alan görünür sayılır (özel stilli kontroller).
- Radyo grubu tarayıcıdaki gibi form + ad ile belirlenir; değişen her grup bir alan sayılır (`filledCount`).
- Kullanıcıya görünen metinler ve kod yorumları Türkçe/İngilizce mevcut düzenle uyumlu tutulur.
- Yerel çözümleme (`canonicalLocale`): çıplak dil kodu dildir (`ar`→`ar-EG`, `es`→`es-MX`, `pt`→`pt-BR`,
  `vi`→`vi-VN`); bölgeli kod bölgeyi korur (`es-AR`); çıplak ülke kodu yalnız dil değilse ülkedir (`us`→`en-US`).
  `ar`, `es`, `pt` gibi kodlar hem dil hem ülke olduğu için eski kayıtlarda (seçici eski değerleri) dil olarak
  okunur; bu kayıtlar seçici yeniden seçilince düzelir. Hedef dışı ülkeler (ör. GB, ES, IT) kendi dillerinin
  varsayılan ülke profilini kullanır; ülkeye özgü veri yoktur.
- Kişi modeli: doldurma başına tek `createPerson` kaydı; ad, soyad, şehir, posta, telefon, kimlik ve IBAN
  birbiriyle tutarlıdır. Rusça soyadı cinsiyete göre çekimlenir; soyadı/baba adı `patronymicsM` ile eşlenir.
- Profil sabit değerleri (`profile.values`: firstName, lastName, email, phone, password): aktif profilde doldurulur,
  her iki modda da geçerlidir. Sabit ad/soyad `withNames` ile kişiye işlenir (tam ad ve e-posta yerel kısmı tutarlı kalır);
  e-posta, telefon ve şifre alan bazında doğrudan kullanılır. Parola alanları aynı sabit değeri alır.
- Yazı tercihi: dil Latin ise Latin; değilse etiket yazısına (`detectFieldScript`) göre yerel veya Latin,
  etiket yoksa ülkenin `defaultScript`'i. E-posta yerel kısmı her zaman Latin karşılıktan (`person.first.l`)
  üretilir; `slug` ı/đ/ß/ø/ł harflerini de açar.
- Kimlik sağlaması yalnız bilinen test vektörleriyle doğrulanan algoritmalarda iddia edilir (TCKN, CPF, CNPJ,
  CN kimliği, Aadhaar/Verhoeff, SNILS, INN-10, My Number, NIR, CURP, IBAN). VKN, INN-12 ve diğer resmi
  numaralar yalnız biçimdir (`check: 'format'`/`'algorithm'`); geçerliliği iddia edilmez.
- Adres bileşenleri şehre bağlıdır: ilçe önce şehrin kendi listesinden (`city.districts`, şimdilik TR),
  şehre özgü olmayan bir parça (ilçe/semt/mahalle) yoksa adres şablonundan çıkarılır. Yeni şehir verisi
  eklenirken ilçe ve sokak da o şehre göre girilir.
- Alan tespiti sırası: `input.type` (email/tel/url/…) → `autocomplete` jetonu (`AUTOCOMPLETE_TYPES`) →
  `FIELD_PATTERNS` (her metin kaynağı ayrı denenir; etiket için `labelOwnText` kullanılır, `select` seçenek
  metinleri alan adına karışmaz). `taxId`, `idNumber`'dan önce denenir ("Vergi Kimlik No" → vergi).
  `type="number"` alanlarda metin kuralları yine denenir; yalnız rakamla yazılabilen türler (`NUMERIC_TYPES`: telefon,
  posta kodu, kimlik, vergi) kabul edilir, gerisi `number` olur. Bu alanlara değerin yalnız rakamları yazılır; kısıtsız
  alanda rakam dizisi olduğu gibi kalır (baştaki sıfır korunur). Örnekler: `NUMBER_INPUT_CORPUS`.
- `preferredLocale` seçildiğinde `country` select'i ISO2 veya İngilizce/yerel ad ile eşleşen seçeneği seçer
  (`selectOptionMatches`); `state` ve `phoneCode` select'leri de aynı yolla.
- Ayar sayfasında tema `<html>` üzerindeki `.dark` sınıfıyla uygulanır; tercih `state.theme` olarak
  `chrome.storage.local`'de tutulur. `options.js` mantığı ve i18n tablosu HTML `id`'lerine bağlıdır:
  bir `id` değiştirilirse `options.js` ile birlikte güncellenir.
- Chrome, uzantı seçenek sayfasına katmansız bir `body { font-family: "Noto Sans"; font-size: 75% }`
  kuralı enjekte eder; bu kural `@layer` içindeki `font-sans` sınıfını geçer. Gövde yazı tipi ve
  boyutu bu yüzden `ui.src.css` içinde `html body` ile sabitlenir. Düz web sayfalarında görülmez.
- Ayar sayfasında kullanıcı girdisi (ör. CSS seçici) `innerHTML` ile yazılmaz; `textContent` kullanılır.
- Bildirim kartı (`showToast`) açık/koyu yüzeyini `settings.theme` ile seçer; sayfa stillerinden
  bağımsız, inline stil kullanır. Metinler arayüz dilindendir (`settings.uiLang`, yoksa tarayıcı dili), veri ülkesinden
  (`preferredLocale`) değil. Hiç alan doldurulmadıysa "alan bulunamadı" bildirimi gösterilir ve Geri al sunulmaz.
  Yeni bildirim önceki bildirimin zamanlayıcısını iptal eder.
- Ayar sayfası depolamaya yalnız değişen anahtarları yazar (`saveState('anahtar')`); durumun tamamı yazılmaz, çünkü
  içerik betiği aynı depoya yazar (ülke, etkin profil, `lastFillReport`). Dış değişiklikler `storage.onChanged`
  ile sayfaya yansır. Ülke yalnız ülke seçicisinin `change` olayında kaydedilir; arama süzmesi kaydı değiştirmez.
- İlk kurulum ölçütü `uiLang` kaydının yokluğudur (depoda başka anahtar olsa da): ayar sayfası açılmadan doldurulmuş
  kurulumlarda da ülke ve arayüz dili tespit edilip ayarlar yazılır.

## Doğrulama
1. `npm run check` (her JS dosyasında `node --check`) ve `node tools/verify-data.js` (vektörler, harita bütünlüğü,
   15 ülkede 300'er kişi, i18n eşleşmesi).
2. `node --test tests/unit`: alan korpusu, kimlik vektörleri ve sağlama, üreteç çeşitliliği, PII Safe değerleri,
   persona göçü, manifest/yerelleştirme/gizlilik/ayar sayfası kimlik denetimleri.
3. `node --test tests/e2e`: gerçek Chromium'da uzantı yüklenir, form doldurulur ve değerler DOM'dan okunur.
   Chromium `CHROME_BIN` ile ya da Playwright önbelleğinden bulunur; yoksa atlanır. `npm test` hepsini koşturur.
   Tarayıcı dili `--lang=en-US` ile sabittir (taze kurulum varsayılanları makinenin diline göre değişmez). Windows'ta
   Playwright Chromium'u `%LOCALAPPDATA%\ms-playwright\chromium-*\chrome-win\chrome.exe` yolundadır; `CHROME_BIN` ile verilir.
4. Alan tespiti bir etiketi yanlış tanırsa önce `tests/unit/field-corpus.mjs` içine o etiketi ekleyin, sonra kuralı düzeltin.
5. Gerçek veri havuzu karşılaştırmalarında depolamaya açıkça `piiSafe: false` yazılır; taze kurulumda PII Safe açıktır.
6. Ayar sayfası görünümü değişince `npm run build:css`, ardından `node tools/make-store-assets.mjs` ile ekran
   görüntüleri yenilenir ve görsel olarak kontrol edilir.
7. Paket: `npm run build`; zip açılıp `extension/manifest.json`'daki dosyaların hepsinin içinde olduğu doğrulanır.
8. Kimlik sağlaması yalnız bilinen vektörlerle doğrulanan algoritmalarda iddia edilir; biçim-only numaralara
   geçerlilik iddiası yazılmaz.

## Dal ve Sürüm Düzeni
- Kalıcı dal yalnızca `main`'dir. Mağaza metinleri ve README, dosyalara `main` üzerinden bağlanır (`blob/main/PRIVACY.md`); `release/*` dalı açılmaz.
- İş kısa ömürlü dallarda yapılır (`feat/…`, `fix/…`, `docs/…`); birleşince dal silinir.
- Sürüm, `main` üzerinde `vX.Y.Z` etiketidir. `v*` etiketi gönderilince `.github/workflows/release.yml` paketi derler ve GitHub Release oluşturur.
