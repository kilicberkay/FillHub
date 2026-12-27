// Uçtan uca: gerçek Chromium'da uzantıyı yükler, form doldurur ve değerleri DOM'dan okur.
// Çalıştırma: node --test tests/e2e/   (Chromium yoksa atlanır; CHROME_BIN ile yol verilebilir)
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { PageSession, wait } from '../../tools/lib/browser.mjs';
import { chromeAvailable, startEnv, setStorage, openForm, send, readForm, closeForm, pressShortcut, EXT } from './harness.mjs';

const require = createRequire(import.meta.url);
const FakeDataGenerator = require(`${EXT}/scripts/generator.js`);

const SKIP = chromeAvailable() ? false : 'Chromium bulunamadı (CHROME_BIN ayarlayın)';
const PII_EMAIL = /@(example\.com|example\.org|test\.example\.com)$/;
const TR_PII_PHONE = /^5\d{2}0{7}$/;
const TR_REAL_PHONE = /^5\d{9}$/;
const TR_PII_TC = /^(\d)\1{9}0$/;

// Ad/e-posta karşılaştırması için: küçük harf, aksan kaldırma, yalnızca harf-rakam
const fold = (s) => String(s).toLowerCase().replace(/ı/g, 'i').normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const distinct = (list) => new Set(list).size;

describe('FillHub uçtan uca', { skip: SKIP, timeout: 300000 }, () => {
    let env;

    before(async () => {
        env = await startEnv();
    });

    after(async () => {
        if (env) await env.close();
    });

    // Her doldurma taze bir form sekmesinde yapılır; değerler sıfırdan okunur
    async function fillTimes(storage, n) {
        await setStorage(env, storage);
        const values = [];
        for (let i = 0; i < n; i++) {
            const form = await openForm(env);
            try {
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success', 'doldurma başarılı dönmeli');
                assert.ok(r.filled > 0, 'en az bir alan doldurulmalı');
                values.push(await readForm(form.page));
            } finally {
                await closeForm(form);
            }
        }
        return values;
    }

    describe('rastgelelik ve PII Safe (Madde 1)', () => {
        it('PII Safe açık: her doldurmada farklı kişi, güvenli değerler', async () => {
            const v = await fillTimes({ preferredLocale: 'tr-TR', piiSafe: true }, 8);
            assert.ok(distinct(v.map((x) => x.ad)) >= 4, `ad çeşitliliği: ${v.map((x) => x.ad)}`);
            assert.ok(distinct(v.map((x) => x.eposta)) >= 7, 'e-postalar birbirinden farklı olmalı');
            for (const x of v) {
                assert.notEqual(fold(x.ad), fold(x.soyad), 'ad ve soyad aynı olmamalı');
                assert.match(x.eposta, PII_EMAIL, `güvenli e-posta alan adı: ${x.eposta}`);
                assert.ok(fold(x.eposta).startsWith(fold(x.ad)), `e-posta ada bağlı olmalı: ${x.ad} / ${x.eposta}`);
                assert.equal(x.eposta2, x.eposta, 'e-posta tekrar alanı aynı değeri almalı');
                assert.match(x.tel, TR_PII_PHONE, `güvenli telefon: ${x.tel}`);
                assert.match(x.tc, TR_PII_TC, `güvenli TCKN: ${x.tc}`);
                assert.ok(x.sirket.startsWith('Test Şirketi '), `güvenli şirket: ${x.sirket}`);
                assert.equal(x.kvkk, true, 'zorunlu onay kutusu işaretlenmeli');
            }
        });

        it('PII Safe kapalı: gerçekçi telefon ve kimlik, yine rastgele', async () => {
            const v = await fillTimes({ preferredLocale: 'tr-TR', piiSafe: false }, 8);
            assert.ok(distinct(v.map((x) => x.ad)) >= 4, `ad çeşitliliği: ${v.map((x) => x.ad)}`);
            assert.equal(v.filter((x) => TR_REAL_PHONE.test(x.tel)).length, 8, `10 haneli TR telefonu: ${v.map((x) => x.tel)}`);
            assert.ok(v.filter((x) => !TR_PII_PHONE.test(x.tel)).length >= 7, 'gerçekçi telefonlar sıfır dizisi taşımamalı');
            assert.ok(v.filter((x) => !TR_PII_TC.test(x.tc)).length >= 7, 'gerçekçi TCKN sentinel olmamalı');
        });

        it('Taze kurulumda PII Safe varsayılan olarak açıktır', async () => {
            const v = await fillTimes({}, 1);
            assert.match(v[0].eposta, PII_EMAIL, `varsayılan güvenli e-posta: ${v[0].eposta}`);
        });

        it('Eski "Murat" şablonu tek değer dayatmaz (R1)', async () => {
            const legacy = {
                preferredLocale: 'tr-TR',
                piiSafe: false,
                activeProfileId: 'default',
                profiles: [{
                    id: 'default', name: 'Standard Persona', firstName: 'Murat', lastName: 'Murat.',
                    email: 'murat.kara2@example.com', phone: '5320478545',
                }],
            };
            const v = await fillTimes(legacy, 8);
            assert.ok(distinct(v.map((x) => x.ad)) >= 4, `eski şablon sabitlenmemeli: ${v.map((x) => x.ad)}`);
            assert.ok(v.every((x) => x.tel !== '5320478545'), 'eski sabit telefon tekrar etmemeli');
            assert.ok(v.every((x) => x.soyad !== 'Murat.'), 'eski sabit soyad tekrar etmemeli');
        });

        it('Eski dolu özel şablon içerik betiğinde sabit kimlik olarak taşınır (migrasyon)', async () => {
            const legacyCustom = {
                preferredLocale: 'tr-TR',
                piiSafe: false,
                activeProfileId: 'x1',
                profiles: [
                    { id: 'default', name: 'Standard Persona', firstName: 'Murat', lastName: 'Murat.' },
                    { id: 'x1', name: 'Benim', firstName: 'Ayşe', lastName: 'Demir' },
                ],
            };
            const v = await fillTimes(legacyCustom, 3);
            assert.ok(v.every((x) => x.ad === 'Ayşe'), `eski özel şablon sabit kalmalı: ${v.map((x) => x.ad)}`);
            assert.ok(v.every((x) => x.soyad === 'Demir'), 'eski özel şablonun soyadı sabit kalmalı');
        });

        it('Sabit kimlik modu aynı kişiyi verir; PII alanları yine güvenli kalır', async () => {
            const identity = FakeDataGenerator.createPerson('tr-TR', {});
            identity.first = { n: 'Ayşe', l: 'Ayse' };
            identity.last = { n: 'Demir', l: 'Demir' };
            identity.fullNative = 'Ayşe Demir';
            identity.fullLatin = 'Ayse Demir';
            identity.emailLocal = 'ayse.demir';
            const storage = {
                preferredLocale: 'tr-TR',
                piiSafe: true,
                activeProfileId: 'p1',
                profiles: [
                    { id: 'default', name: 'Standard Persona', mode: 'random' },
                    { id: 'p1', name: 'Sabit', mode: 'fixed', identity },
                ],
            };
            const v = await fillTimes(storage, 4);
            assert.ok(v.every((x) => ['Ayşe', 'Ayse'].includes(x.ad)), `sabit ad: ${v.map((x) => x.ad)}`);
            assert.ok(v.every((x) => x.soyad === 'Demir'), 'sabit soyad');
            assert.ok(v.every((x) => x.eposta.startsWith('ayse.demir@')), `sabit e-posta yerel kısmı: ${v.map((x) => x.eposta)}`);
            assert.ok(v.every((x) => TR_PII_PHONE.test(x.tel)), 'sabit kimlikte telefon yine güvenli');
        });

        it('fill_field her çağrıda yeni kişi üretir (R4)', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: false });
            const form = await openForm(env);
            try {
                const values = [];
                for (let i = 0; i < 3; i++) {
                    await form.page.eval('document.getElementById("ad").focus()');
                    const r = await send(env, form.tabId, { action: 'fill_field' });
                    assert.equal(r.status, 'success');
                    values.push(await form.page.eval('document.getElementById("ad").value'));
                }
                assert.ok(distinct(values) >= 2, `tek alan doldurma aynı kişiyi tekrarlamamalı: ${values}`);
            } finally {
                await closeForm(form);
            }
        });

        it('Geri al alanları doldurma öncesi haline döndürür', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await send(env, form.tabId, { action: 'fill' });
                const filled = await readForm(form.page);
                assert.ok(filled.ad && filled.eposta, 'doldurma yapılmış olmalı');
                const r = await send(env, form.tabId, { action: 'undo' });
                assert.equal(r.status, 'success');
                const after = await readForm(form.page);
                assert.equal(after.ad, '');
                assert.equal(after.eposta, '');
                assert.equal(after.kvkk, false, 'onay kutusu da geri alınmalı');
            } finally {
                await closeForm(form);
            }
        });
    });

    describe('onay kutuları ve yerel metin', () => {
        // Her doldurma taze bir onay formunda yapılır; değerler DOM'dan okunur
        async function fillConsentForm(n) {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const out = [];
            for (let i = 0; i < n; i++) {
                const form = await openForm(env, { fixture: 'consent' });
                try {
                    const r = await send(env, form.tabId, { action: 'fill' });
                    assert.equal(r.status, 'success');
                    out.push(await form.page.eval(`JSON.stringify({
                        kvkk: document.getElementById('kvkk').checked,
                        sartlar: document.getElementById('sartlar').checked,
                        bulten: document.getElementById('bulten').checked,
                        aciklama: document.getElementById('aciklama').value,
                        faaliyet: document.getElementById('faaliyet').value,
                        bitis: document.getElementById('bitis').value,
                    })`).then(JSON.parse));
                } finally {
                    await closeForm(form);
                }
            }
            return out;
        }

        it('gizlilik ve şart kutuları her doldurmada işaretli, bülten kutusu hiç işaretlenmez', async () => {
            const v = await fillConsentForm(6);
            assert.ok(v.every((x) => x.kvkk === true), `KVKK kutusu: ${v.map((x) => x.kvkk)}`);
            assert.ok(v.every((x) => x.sartlar === true), 'şart kutusu işaretli olmalı');
            assert.ok(v.every((x) => x.bulten === false), 'bülten kutusu işaretlenmemeli');
        });

        it('metin alanları yerel dilde ve Lorem içermeden dolar; maxlength aşılmaz', async () => {
            const v = await fillConsentForm(4);
            for (const x of v) {
                assert.ok(x.aciklama.length > 0, 'açıklama dolmalı');
                assert.ok(!/lorem/i.test(x.aciklama + x.faaliyet), `Lorem kalmamalı: ${x.aciklama}`);
                assert.ok(x.faaliyet.length > 0 && x.faaliyet.length <= 30, `maxlength 30: ${x.faaliyet.length}`);
            }
        });

        it('devre dışı tarih alanına dokunulmaz', async () => {
            const v = await fillConsentForm(3);
            assert.ok(v.every((x) => x.bitis === ''), `devre dışı alan dolmamalı: ${v.map((x) => x.bitis)}`);
        });
    });

    describe('otomatik gönder ve özel kurallar', () => {
        // Gönderimi sayar ve engeller; fixture formunun action="#" olduğu için sayfa yeniden yüklenmez
        async function countSubmits(page) {
            await page.eval(`(() => {
                window.__submits = 0;
                document.getElementById('kayit').addEventListener('submit', (e) => { e.preventDefault(); window.__submits++; });
            })()`);
        }

        const storedRules = async () => JSON.parse(await env.swEval(
            `chrome.storage.local.get('customRules').then((r) => JSON.stringify(r.customRules || []))`,
        ));

        const storedSites = async () => JSON.parse(await env.swEval(
            `chrome.storage.local.get('noAutoSubmitSites').then((r) => JSON.stringify(r))`,
        ));

        it('captcha bulunduğunda sayfa kaydırılmaz ve odak captcha’ya geçmez', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                // Captcha sayfanın altında: eskiden burada sayfa captcha'ya kaydırılıyordu
                await form.page.eval(`(() => {
                    const d = document.createElement('div');
                    d.id = 'uzak-captcha';
                    d.className = 'g-recaptcha';
                    d.style.cssText = 'width:304px;height:78px;background:#eee;position:relative;top:3000px';
                    document.body.appendChild(d);
                    window.scrollTo(0, 0);
                })()`);
                const before = await form.page.eval('window.scrollY');
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                await wait(900);
                assert.equal(await form.page.eval('window.scrollY'), before, 'sayfa captcha’ya kaydırılmamalı');
                assert.notEqual(await form.page.eval('document.activeElement?.id'), 'uzak-captcha', 'captcha odaklanmamalı');
            } finally {
                await closeForm(form);
            }
        });

        it('captcha ile ilgili gönder benzeri düğme otomatik tıklanmaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                // Tek gönder düğmesi bir captcha düğmesi: otomatik gönderim onu da tıklamamalı
                await form.page.eval(`(() => {
                    document.querySelectorAll('#kayit button').forEach((b) => b.remove());
                    const b = document.createElement('button');
                    b.textContent = 'Ben robot değilim';
                    window.__captchaClicks = 0;
                    b.addEventListener('click', (e) => { e.preventDefault(); window.__captchaClicks++; });
                    document.getElementById('kayit').appendChild(b);
                })()`);
                await send(env, form.tabId, { action: 'fill' });
                await wait(900);
                assert.equal(await form.page.eval('window.__captchaClicks'), 0, 'captcha düğmesi tıklanmamalı');
            } finally {
                await closeForm(form);
            }
        });

        it('alan doldurulunca gönder düğmesine bir kez tıklanır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                await countSubmits(form.page);
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                await wait(900);
                assert.equal(await form.page.eval('window.__submits'), 1, 'gönder bir kez tetiklenmeli');
            } finally {
                await closeForm(form);
            }
        });

        it('görünür captcha varken form gönderilmez', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                await countSubmits(form.page);
                await form.page.eval(`(() => {
                    const d = document.createElement('div');
                    d.className = 'g-recaptcha';
                    d.style.cssText = 'width:304px;height:78px;background:#eee';
                    document.body.appendChild(d);
                })()`);
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                await wait(900);
                assert.equal(await form.page.eval('window.__submits'), 0, 'captcha varken gönderilmemeli');
            } finally {
                await closeForm(form);
            }
        });

        it('hiç alan doldurulmadıysa gönder düğmesine tıklanmaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                await countSubmits(form.page);
                // Doldurulacak alan kalmaz; sayfada yalnızca gönder düğmesi görünür
                await form.page.eval(`document.querySelectorAll('input, textarea, select').forEach((e) => e.remove())`);
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                assert.equal(r.filled, 0, 'doldurulacak alan olmamalı');
                await wait(900);
                assert.equal(await form.page.eval('window.__submits'), 0, 'doldurulmayan çerçevede gönderilmemeli');
            } finally {
                await closeForm(form);
            }
        });

        it('site istisnasındaki sayfada gönder yapılmaz, diğer sayfalarda yapılır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true, noAutoSubmitSites: ['example.com'] });
            const excluded = await openForm(env);
            try {
                await countSubmits(excluded.page);
                // Sayfa alan adı arka plandan gelir; alt alan adı da istisnanın kapsamındadır
                const r = await send(env, excluded.tabId, { action: 'fill', pageHost: 'pay.example.com' });
                assert.equal(r.status, 'success');
                await wait(900);
                assert.equal(await excluded.page.eval('window.__submits'), 0, 'istisna listesindeki sitede gönderilmemeli');
            } finally {
                await closeForm(excluded);
            }

            const open = await openForm(env);
            try {
                await countSubmits(open.page);
                await send(env, open.tabId, { action: 'fill', pageHost: 'other.org' });
                await wait(900);
                assert.equal(await open.page.eval('window.__submits'), 1, 'listede olmayan sitede gönderilmeli');
            } finally {
                await closeForm(open);
            }
        });

        it('ayar sayfasında alan adı eklenir, geçersiz giriş reddedilir', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('!!document.getElementById("siteAddBtn")', 10000);
                await wait(300);
                const add = (text) => page.eval(`(() => {
                    const input = document.getElementById('siteInput');
                    input.value = ${JSON.stringify(text)};
                    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
                })()`);

                await add('bu olmaz');
                assert.equal(await page.eval(`!document.getElementById('siteError').hidden`), true, 'geçersiz alan adı için hata gösterilmeli');
                await wait(200);
                assert.deepEqual((await storedSites()).noAutoSubmitSites ?? [], [], 'geçersiz alan adı kaydedilmemeli');

                await add('https://www.Bank.com/giris');
                await wait(200);
                assert.deepEqual((await storedSites()).noAutoSubmitSites, ['bank.com'], 'URL alan adına çevrilip kaydedilmeli');
                assert.equal(await page.eval(`document.getElementById('siteList').textContent.includes('bank.com')`), true, 'liste güncellenmeli');
            } finally {
                await page.close();
            }
        });

        // Satırdaki düğmeyi metnine göre bulur (↑, ↓ ya da düzenleme metni)
        const rowButton = (page, rowIndex, text) => page.eval(`(() => {
            const row = document.querySelectorAll('#rulesList > div')[${rowIndex}];
            const btn = [...row.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(text)});
            btn.click();
        })()`);

        it('kurallar yukarı ve aşağı taşınır, sıra kaydedilir', async () => {
            await setStorage(env, {
                preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true,
                customRules: [{ selector: '#ad', type: 'firstName' }, { selector: '#eposta', type: 'email' }],
            });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('document.querySelectorAll("#rulesList > div").length === 2', 10000);
                await rowButton(page, 1, '↑');
                await wait(300);
                assert.deepEqual((await storedRules()).map((r) => r.selector), ['#eposta', '#ad'], 'ikinci kural yukarı taşınmalı');
            } finally {
                await page.close();
            }
        });

        it('kural düzenlenir, güncellenir ve iptal edilebilir', async () => {
            await setStorage(env, {
                preferredLocale: 'tr-TR', uiLang: 'en', piiSafe: true, onboardingComplete: true,
                customRules: [{ selector: '#ad', type: 'firstName' }],
            });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('document.querySelectorAll("#rulesList > div").length === 1', 10000);
                await rowButton(page, 0, 'Edit');
                assert.equal(await page.eval(`document.getElementById('ruleSelector').value`), '#ad', 'düzenleme seçiciyi forma yüklemeli');
                await page.eval(`document.getElementById('ruleSelector').value = '#soyad'`);
                await page.eval(`document.getElementById('addRuleBtn').click()`);
                await wait(300);
                assert.deepEqual((await storedRules()).map((r) => r.selector), ['#soyad'], 'kural güncellenmeli, çoğaltılmamalı');
                assert.equal(await page.eval(`document.getElementById('ruleCancelBtn').hidden`), true, 'güncellemeden sonra düzenleme modu kapanmalı');

                await rowButton(page, 0, 'Edit');
                await page.eval(`document.getElementById('ruleSelector').value = '#eposta'`);
                await page.eval(`document.getElementById('ruleCancelBtn').click()`);
                assert.equal(await page.eval(`document.getElementById('ruleSelector').value`), '', 'iptal girişi temizlemeli');
                await wait(200);
                assert.deepEqual((await storedRules()).map((r) => r.selector), ['#soyad'], 'iptal kaydı değiştirmemeli');
            } finally {
                await page.close();
            }
        });

        it('seçici geçersizse reddedilir, geçerliyse kaydedilir', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('!!document.getElementById("addRuleBtn")', 10000);
                await wait(300);
                const addRule = (selector) => page.eval(`(() => {
                    document.getElementById('ruleSelector').value = ${JSON.stringify(selector)};
                    document.getElementById('addRuleBtn').click();
                })()`);

                await addRule('div[');
                assert.equal(await page.eval(`!document.getElementById('ruleSelectorError').hidden`), true, 'geçersiz seçici için hata gösterilmeli');
                await wait(200);
                assert.deepEqual(await storedRules(), [], 'geçersiz seçici kaydedilmemeli');

                await addRule('#ad');
                assert.equal(await page.eval(`document.getElementById('ruleSelectorError').hidden`), true, 'geçerli seçicide hata gizlenmeli');
                await wait(200);
                assert.deepEqual((await storedRules()).map((r) => r.selector), ['#ad'], 'geçerli seçici kaydedilmeli');
            } finally {
                await page.close();
            }
        });
    });

    describe('çok dilli formlar', () => {
        const CJK = /[぀-ヿ一-鿿]/;
        const ARABIC = /[؀-ۿ]/;

        // Yerel yazılı etiketler; gerçek veri havuzu için piiSafe kapalı
        async function fillFixture(fixture, locale) {
            await setStorage(env, { preferredLocale: locale, piiSafe: false });
            const form = await openForm(env, { fixture });
            try {
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                assert.ok(r.filled >= 3, `en az üç alan doldurulmalı (${r.filled})`);
                return await readForm(form.page);
            } finally {
                await closeForm(form);
            }
        }

        it('Japonca etiketli form: ad ve soyad Japonca yazılır, e-posta ve telefon biçimi doğrudur', async () => {
            const v = await fillFixture('ja', 'ja-JP');
            assert.match(v.ad, CJK, `ad Japonca olmalı: "${v.ad}"`);
            assert.match(v.soyad, CJK, `soyad Japonca olmalı: "${v.soyad}"`);
            assert.match(v.eposta, /^[^\s@]+@[^\s@]+\.[a-z]+$/i, `e-posta biçimi: "${v.eposta}"`);
            assert.match(v.tel, /\d{6,}/, `telefon rakam içermeli: "${v.tel}"`);
            assert.ok(v.sehir.length > 0 && v.adres.length > 0, 'adres alanları dolu olmalı');
        });

        it('Çince etiketli form: ad ve soyad Çince yazılır, telefon rakamlardan oluşur', async () => {
            const v = await fillFixture('zh', 'zh-CN');
            assert.match(v.ad, CJK, `ad Çince olmalı: "${v.ad}"`);
            assert.match(v.soyad, CJK, `soyad Çince olmalı: "${v.soyad}"`);
            assert.match(v.eposta, /@/, `e-posta içermeli: "${v.eposta}"`);
            assert.match(v.tel, /^\d{8,}$/, `telefon rakamlardan oluşmalı: "${v.tel}"`);
        });

        it('Arapça etiketli form (RTL): ad Arapça yazılır, e-posta yerel kısmı Latin harfle', async () => {
            const v = await fillFixture('ar', 'ar-EG');
            assert.match(v.ad, ARABIC, `ad Arapça olmalı: "${v.ad}"`);
            assert.match(v.eposta, /^[a-z0-9._-]+@/i, `e-posta yerel kısmı Latin olmalı: "${v.eposta}"`);
        });
    });

    describe('zengin metin alanları (contenteditable)', () => {
        const editorText = (page) => page.eval(`document.getElementById('aciklama').textContent`);

        it('düzenlenebilir alan doldurulur, salt okunur alana dokunulmaz, geri alma eski metni döndürür', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env, { fixture: 'rich' });
            try {
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                const filled = await editorText(form.page);
                assert.notEqual(filled, 'Eski metin', 'düzenlenebilir alan doldurulmalı');
                assert.ok(filled.trim().length > 3, `anlamlı metin beklenir: "${filled}"`);
                assert.equal(await form.page.eval(`document.getElementById('salt').textContent`), 'Dokunma', 'salt okunur alan değişmemeli');

                const u = await send(env, form.tabId, { action: 'undo' });
                assert.equal(u.status, 'success');
                assert.equal(await editorText(form.page), 'Eski metin', 'geri alma eski metni döndürmeli');
            } finally {
                await closeForm(form);
            }
        });

        it('tek alan doldurma (fill_field) odaklanan düzenlenebilir alanda çalışır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env, { fixture: 'rich' });
            try {
                await form.page.eval(`document.getElementById('aciklama').focus()`);
                const r = await send(env, form.tabId, { action: 'fill_field' });
                assert.equal(r.status, 'success');
                assert.notEqual(await editorText(form.page), 'Eski metin', 'odaklanan alan doldurulmalı');
            } finally {
                await closeForm(form);
            }
        });
    });

    describe('tarih seçici', () => {
        const DATE_RE = /^\d{2}\.\d{2}\.\d{4}$/;
        const thisYear = new Date().getFullYear();
        const yearOf = (v) => +v.slice(6);

        it('yazılabilir tarih alanı takvimden seçilerek doldurulur', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env, { fixture: 'picker' });
            try {
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                const v = await form.page.eval(`({ dogum: document.getElementById('dogum').value, secim: window.__pickerSelections })`);
                assert.match(v.dogum, DATE_RE, `gg.aa.yyyy biçiminde olmalı: "${v.dogum}"`);
                assert.ok(yearOf(v.dogum) >= thisYear - 70 && yearOf(v.dogum) <= thisYear - 19, `yetişkin doğum yılı: ${v.dogum}`);
                assert.ok(v.secim >= 1, 'takvim seçimi kullanılmalı');
            } finally {
                await closeForm(form);
            }
        });

        it('salt okunur tarih alanı yalnızca takvimle doldurulur (birkaç doldurmada)', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            for (let i = 0; i < 3; i++) {
                const form = await openForm(env, { fixture: 'picker' });
                try {
                    await send(env, form.tabId, { action: 'fill' });
                    const vade = await form.page.eval(`document.getElementById('vade').value`);
                    assert.match(vade, DATE_RE, `salt okunur alan takvimle dolmalı: "${vade}"`);
                    assert.ok(yearOf(vade) >= thisYear - 70 && yearOf(vade) <= thisYear - 19, `yetişkin doğum yılı: ${vade}`);
                } finally {
                    await closeForm(form);
                }
            }
        });

        it('takvim yoksa yazılabilir alan doğrudan yazılır, takvim seçimi yapılmaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env, { fixture: 'picker' });
            try {
                await form.page.eval(`document.getElementById('takvim').remove()`);
                await send(env, form.tabId, { action: 'fill' });
                await wait(300);
                const v = await form.page.eval(`({ dogum: document.getElementById('dogum').value, secim: window.__pickerSelections })`);
                assert.match(v.dogum, DATE_RE, `doğrudan yazım yedeği çalışmalı: "${v.dogum}"`);
                assert.equal(v.secim, 0, 'takvim olmadığında seçim yapılmamalı');
            } finally {
                await closeForm(form);
            }
        });

        it('takvim yoksa salt okunur tarih alanı atlanır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env, { fixture: 'picker' });
            try {
                await form.page.eval(`document.getElementById('takvim').remove()`);
                await send(env, form.tabId, { action: 'fill' });
                await wait(300);
                assert.equal(await form.page.eval(`document.getElementById('vade').value`), '', 'salt okunur alan doğrudan yazılmamalı');
            } finally {
                await closeForm(form);
            }
        });
    });

    describe('bildirim', () => {
        it('bildirimdeki Geri al düğmesi doldurmayı geri alır, odak almaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                const buttons = await form.page.eval(`document.querySelectorAll('#fillhub-toast [data-role="action"]').length`);
                assert.equal(buttons, 1, 'bildirimde Geri al düğmesi olmalı');
                assert.equal(await form.page.eval(`!!document.activeElement?.closest('#fillhub-toast')`), false, 'bildirim odak almamalı');

                await form.page.eval(`document.querySelector('#fillhub-toast [data-role="action"]').click()`);
                await wait(300);
                const restored = await readForm(form.page);
                assert.ok(Object.values(restored).every((v) => v === '' || v === false), 'alanlar önceki haline dönmeli');
                assert.equal(await form.page.eval(`document.querySelectorAll('#fillhub-toast [data-role="action"]').length`), 0, 'geri alındıktan sonra düğme kalkmalı');
            } finally {
                await closeForm(form);
            }
        });

        it('otomatik gönderim istenen doldurmada Geri al düğmesi sunulmaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                // Gönderim sayfayı yeniden yüklememeli; olayı engellemek yeterli
                await form.page.eval(`document.getElementById('kayit').addEventListener('submit', (e) => e.preventDefault())`);
                await send(env, form.tabId, { action: 'fill' });
                await wait(900);
                const buttons = await form.page.eval(`document.querySelectorAll('#fillhub-toast [data-role="action"]').length`);
                assert.equal(buttons, 0, 'gönderilmiş bir formu geri almak sunulmamalı');
            } finally {
                await closeForm(form);
            }
        });
    });

    describe('tanılama', () => {
        it('son doldurma özeti sayı ve tür içerir, alan değeri içermez', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                const values = await readForm(form.page);
                // Depolama yazımı yanıttan sonra tamamlanır; okumadan önce kısa bir bekleme
                await wait(300);
                const report = JSON.parse(await env.swEval(
                    `chrome.storage.local.get('lastFillReport').then((r) => JSON.stringify(r.lastFillReport))`,
                ));
                assert.equal(report.filled, r.filled);
                assert.ok(Object.values(report.detected).some((n) => n > 0), 'tespit edilen alan türleri sayılmalı');
                assert.equal(report.submitRequested, false, 'otomatik gönder kapalıyken istenmemeli');
                const text = JSON.stringify(report);
                for (const v of [values.ad, values.soyad, values.eposta, values.tel]) {
                    if (typeof v === 'string' && v.length > 2) assert.equal(text.includes(v), false, `rapor alan değeri içermemeli: ${v}`);
                }
            } finally {
                await closeForm(form);
            }
        });

        it('ayar sayfası kısayol kartında varsayılan tuşları ve değiştirme yolunu gösterir', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('!!document.getElementById("shortcutFill")', 10000);
                const keys = await page.eval(`[...document.querySelectorAll('dl kbd')].map((k) => k.textContent)`);
                assert.deepEqual(keys, ['Ctrl+Shift+F', 'Ctrl+Shift+Y', 'Ctrl+Shift+U'], 'kısayol tuşları manifest ile eşleşmeli');
                const desc = await page.eval(`document.getElementById('shortcutDesc').innerText`);
                assert.match(desc, /chrome:\/\/extensions\/shortcuts/, 'değiştirme yolu açıklamada olmalı');
            } finally {
                await page.close();
            }
        });

        it('ayar sayfasındaki tanılama düğmesi raporu indirir ve durum gösterir', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('!!document.getElementById("diagBtn")', 10000);
                await wait(300);
                await page.eval(`document.getElementById('diagBtn').click()`);
                await page.waitFor(`!document.getElementById('diagStatus').hidden`, 10000);
                assert.ok((await page.eval(`document.getElementById('diagStatus').textContent`)).trim().length > 0, 'durum metni boş olmamalı');
            } finally {
                await page.close();
            }
        });
    });

    describe('performans', () => {
        it('500 alanlı formu bütçe içinde doldurur', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                // Büyük formu simüle eder: 500 etiketli metin alanı form içine eklenir
                await form.page.eval(`(() => {
                    const kayit = document.getElementById('kayit');
                    for (let i = 0; i < 500; i++) {
                        const label = document.createElement('label');
                        label.htmlFor = 'ek' + i;
                        label.textContent = 'Ek alan ' + i;
                        const input = document.createElement('input');
                        input.id = 'ek' + i;
                        input.name = 'ek' + i;
                        input.type = 'text';
                        kayit.append(label, input);
                    }
                })()`);
                const started = Date.now();
                const r = await send(env, form.tabId, { action: 'fill' });
                const ms = Date.now() - started;
                assert.equal(r.status, 'success');
                assert.ok(r.filled >= 500, `500 eklenen alan doldurulmalı: ${r.filled}`);
                // Bütçe geniş tutulur: yalnızca belirgin bir yavaşlama (ör. alan başına gecikme) yakalanır
                assert.ok(ms < 20000, `doldurma bütçeyi aştı: ${ms} ms`);
            } finally {
                await closeForm(form);
            }
        });
    });

    describe('profil sabit değerleri', () => {
        it('aktif profilin sabit ad, soyad, e-posta ve telefonu her doldurmada kullanılır', async () => {
            await setStorage(env, {
                preferredLocale: 'tr-TR', piiSafe: true, activeProfileId: 'qa',
                profiles: [
                    { id: 'default', name: 'Standard Persona', mode: 'random' },
                    { id: 'qa', name: 'QA hesabı', mode: 'random', values: { firstName: 'Ayşe', lastName: 'Demir', email: 'qa@test.example.com', phone: '5551112233' } },
                ],
            });
            const form = await openForm(env);
            try {
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                const v = await readForm(form.page);
                assert.equal(v.ad, 'Ayşe');
                assert.equal(v.soyad, 'Demir');
                assert.equal(v.eposta, 'qa@test.example.com', 'e-posta sabit olmalı');
                assert.equal(v.eposta2, 'qa@test.example.com', 'onay alanı aynı e-postayı almalı');
                assert.equal(v.tel, '5551112233', 'telefon sabit olmalı');
            } finally {
                await closeForm(form);
            }
        });

        it('diyalogda girilen sabit değerler profile kaydedilir ve kartta görünür', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, uiLang: 'tr', onboardingComplete: true });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('!!document.getElementById("newProfileBtn")', 10000);
                await page.eval(`document.getElementById('nav-profiles').click()`);
                await wait(300);
                await page.eval(`document.getElementById('newProfileBtn').click()`);
                await wait(300);
                await page.eval(`(() => {
                    document.getElementById('profileName').value = 'Test kullanıcı';
                    document.getElementById('profileValueEmailInput').value = 'kullanici@test.example.com';
                    document.getElementById('profileValuePasswordInput').value = 'Gizli123!';
                    document.getElementById('profileForm').requestSubmit();
                })()`);
                await wait(500);
                const all = JSON.parse(await env.swEval(`chrome.storage.local.get('profiles').then((r) => JSON.stringify(r))`));
                const saved = all.profiles.find((p) => p.name === 'Test kullanıcı');
                assert.ok(saved, 'profil kaydedilmeli');
                assert.deepEqual(saved.values, { email: 'kullanici@test.example.com', password: 'Gizli123!' }, 'boş alanlar kaydedilmez');
                const cards = await page.eval(`document.getElementById('profilesList').textContent`);
                assert.match(cards, /Sabit:.*E-posta/, 'kartta sabit alanların adları görünmeli');
            } finally {
                await page.close();
            }
        });
    });

    // Kısayol ve araç çubuğu simgesi arka plan üzerinden çalışır: komut dinleyicisi, hedef sekme,
    // captcha yoklaması ve site istisnası. Diğer testler içerik betiğine doğrudan mesaj gönderdiği için bu yol ayrıca sınanır.
    describe('arka plan yolu (kısayol ve simge)', () => {
        const filled = (page) => page.eval(`[...document.querySelectorAll('#kayit input[type=text],#kayit input[type=email],#kayit input[type=tel]')].filter((i) => i.value).length`);

        async function press(form, letter, ms = 1600) {
            await env.swEval(`chrome.tabs.update(${form.tabId}, { active: true })`);
            await pressShortcut(env, form.page, letter);
            await wait(ms);
        }

        async function countSubmits(page) {
            await page.eval(`(() => {
                window.__submits = 0;
                document.getElementById('kayit').addEventListener('submit', (e) => { e.preventDefault(); window.__submits++; });
            })()`);
        }

        const toastText = (page) => page.eval(`document.querySelector('#fillhub-toast [data-role="message"]')?.textContent || ''`);

        // iframe'deki formun gönderim sayacı; frames fixture'ında iframe aynı kökenden form.html'i yükler
        async function armFrameSubmits(form) {
            await form.page.waitFor(`!!document.getElementById('cerceve').contentDocument?.getElementById('kayit')`, 10000);
            await form.page.eval(`(() => {
                const d = document.getElementById('cerceve').contentDocument;
                d.defaultView.__frameSubmits = 0;
                d.getElementById('kayit').addEventListener('submit', (e) => { e.preventDefault(); d.defaultView.__frameSubmits++; });
            })()`);
        }
        const frameSubmitCount = (form) => form.page.eval(`document.getElementById('cerceve').contentDocument.defaultView.__frameSubmits`);

        // Araç çubuğu simgesi popup açmaz: tıklama, kısayolla aynı arka plan yolunu kullanır.
        // Gerçek araç çubuğu tıklaması CDP'den üretilemez; burada tıklamanın çağırdığı işlev sınanır.
        it('araç çubuğu simgesinin tıklaması formu doldurur ve bildirim gösterir', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, uiLang: 'tr', onboardingComplete: true });
            const form = await openForm(env);
            try {
                await env.swEval(`chrome.tabs.update(${form.tabId}, { active: true })`);
                const replies = await env.swEval(`(async () => runTabAction(await chrome.tabs.get(${form.tabId}), 'fill'))()`);
                assert.ok(Array.isArray(replies) && replies.some((r) => r && r.filled > 0),
                    `simge yolu doldurmayı bildirmeli: ${JSON.stringify(replies)}`);
                await wait(1200);
                assert.ok((await readForm(form.page)).ad.length > 0, 'form doldurulmalı');
                assert.match(await toastText(form.page), /dolduruldu/i, 'doldurma bildirimi gösterilmeli');
            } finally {
                await closeForm(form);
            }
        });

        it('aynı kökenli iframe içindeki alanlar da doldurulur; sonuç tüm çerçevelerin toplamıdır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const form = await openForm(env, { fixture: 'frames' });
            try {
                await env.swEval(`chrome.tabs.update(${form.tabId}, { active: true })`);
                const replies = await env.swEval(`(async () => runTabAction(await chrome.tabs.get(${form.tabId}), 'fill'))()`);
                const total = replies.reduce((sum, r) => sum + (Number.isFinite(r.filled) ? r.filled : 0), 0);
                const filledIn = (doc) => `[...${doc}.querySelectorAll('#kayit input')].filter((i) => (i.type === 'checkbox' ? i.checked : i.value)).length`;
                const topFilled = await form.page.eval(filledIn('document'));
                const frameFilled = await form.page.eval(`(() => { const d = document.getElementById('cerceve').contentDocument; return ${filledIn('d')}; })()`);
                assert.ok(frameFilled > 0, 'iframe içindeki alanlar dolmalı');
                assert.ok(total >= topFilled + frameFilled, `sonuç tüm çerçevelerin toplamı olmalı (üst ${topFilled}, iframe ${frameFilled}): ${total}`);
            } finally {
                await closeForm(form);
            }
        });

        it('çapraz kökenli iframe activeTab kapsamı dışında kalır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const form = await openForm(env, { fixture: 'frames-cross-origin', host: 'fillhub.test' });
            try {
                await form.page.waitFor('window.__crossValues !== null', 10000);
                await press(form, 'F');
                const topFilled = await form.page.eval(`[...document.querySelectorAll('#kayit input')].filter((i) => i.value).length`);
                const crossValues = await form.page.eval('window.__crossValues');
                assert.ok(topFilled > 0, 'üst çerçeve dolmalı');
                assert.deepEqual(crossValues.filter(Boolean), [], 'çapraz kökenli iframe doldurulmamalı');
            } finally {
                await closeForm(form);
            }
        });

        // Chrome'un izin sorusu testte onaylanamaz: izin verilmiş durum, aynı erişimi zorunlu isteyen geçici bir kopyayla sınanır
        it('site erişimi varken diğer sitelerin ve sandbox iframe\'leri dolar ve geri alınır; captcha iframe\'ine dokunulmaz', async () => {
            const source = process.env.FILLHUB_EXT_DIR;
            const copy = mkdtempSync(join(tmpdir(), 'fillhub-izin-'));
            let granted;
            try {
                cpSync(source || EXT, copy, { recursive: true });
                const manifest = JSON.parse(readFileSync(join(copy, 'manifest.json'), 'utf8'));
                manifest.host_permissions = manifest.optional_host_permissions;
                writeFileSync(join(copy, 'manifest.json'), JSON.stringify(manifest));
                process.env.FILLHUB_EXT_DIR = copy;
                granted = await startEnv();
                await setStorage(granted, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
                const form = await openForm(granted, { fixture: 'frames-cross-origin', host: 'fillhub.test' });
                await form.page.eval(`(() => {
                    window.__byPath = {};
                    addEventListener('message', (e) => { if (e.data?.fillhubCross) window.__byPath[[...document.querySelectorAll('iframe')].find((f) => f.contentWindow === e.source)?.id] = e.data.fillhubCross; });
                    for (const [id, path, sandbox] of [['captcha', '/recaptcha/api2/bframe'], ['kum', '/', 'allow-scripts allow-forms']]) {
                        const f = document.createElement('iframe');
                        f.id = id;
                        f.style.cssText = 'width:600px;height:300px';
                        if (sandbox) f.setAttribute('sandbox', sandbox);
                        f.src = 'http://cross.test:' + location.port + path + '?page=cross-frame';
                        document.body.appendChild(f);
                    }
                })()`);
                const filled = (id) => form.page.eval(`(window.__byPath[${JSON.stringify(id)}] || []).filter(Boolean).length`);
                await form.page.waitFor('window.__byPath.captcha && window.__byPath.kum && window.__byPath.cerceve', 10000);
                await granted.swEval(`runTabAction({ id: ${form.tabId} }, 'fill')`);
                await wait(700);
                assert.deepEqual([await filled('cerceve'), await filled('kum'), await filled('captcha')], [2, 2, 0]);
                await granted.swEval(`runTabAction({ id: ${form.tabId} }, 'undo')`);
                await wait(700);
                assert.deepEqual([await filled('cerceve'), await filled('kum')], [0, 0], 'geri alma iframe\'leri de kapsamalı');
            } finally {
                if (source === undefined) delete process.env.FILLHUB_EXT_DIR;
                else process.env.FILLHUB_EXT_DIR = source;
                if (granted) await granted.close();
                rmSync(copy, { recursive: true, force: true });
            }
        });

        it('üst sayfadaki görünür captcha, iframe içindeki formun otomatik gönderilmesini engeller', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true, autoSubmit: true });
            const form = await openForm(env, { fixture: 'frames' });
            try {
                await armFrameSubmits(form);
                // Captcha yalnızca üst belgede; iframe'in kendi içinde captcha yok
                await form.page.eval(`(() => {
                    const d = document.createElement('div');
                    d.className = 'g-recaptcha';
                    d.style.cssText = 'width:304px;height:78px;background:#eee';
                    document.body.appendChild(d);
                })()`);
                await press(form, 'F');
                await wait(400);
                assert.equal(await frameSubmitCount(form), 0, 'üst sayfada captcha varken iframe formu gönderilmemeli');
            } finally {
                await closeForm(form);
            }
        });

        it('captcha yokken iframe içindeki form bir kez gönderilir (karşılaştırma)', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true, autoSubmit: true });
            const form = await openForm(env, { fixture: 'frames' });
            try {
                await armFrameSubmits(form);
                await press(form, 'F');
                await wait(400);
                // Bu karşılaştırma, yukarıdaki "0" sonucunun gönderimin hiç çalışmamasından gelmediğini gösterir
                assert.equal(await frameSubmitCount(form), 1, 'captcha yokken iframe formu gönderilmeli');
            } finally {
                await closeForm(form);
            }
        });

        it('fill_form kısayolu formu doldurur', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const form = await openForm(env);
            try {
                await press(form, 'F');
                const count = await filled(form.page);
                assert.ok(count >= 5, `kısayol en az 5 alan doldurmalı: ${count}`);
            } finally {
                await closeForm(form);
            }
        });

        it('undo_fill kısayolu doldurmayı geri alır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const form = await openForm(env);
            try {
                await press(form, 'F');
                assert.ok(await filled(form.page) > 0, 'önce doldurulmalı');
                await press(form, 'U');
                assert.equal(await filled(form.page), 0, 'geri alma tüm alanları boşaltmalı');
            } finally {
                await closeForm(form);
            }
        });

        it('fill_chaos kısayolu doldurur ve CHAOS MODE bildirimi gösterir', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const form = await openForm(env);
            try {
                await press(form, 'Y');
                assert.ok(await filled(form.page) > 0, 'chaos modu alanları doldurmalı');
                const toast = await form.page.eval(`document.querySelector('#fillhub-toast [data-role="message"]')?.textContent || ''`);
                assert.match(toast, /CHAOS/i, `bildirim chaos olmalı: "${toast}"`);
            } finally {
                await closeForm(form);
            }
        });

        it('site istisnası arka plan yolunda da uygulanır (kısayol)', async () => {
            // İstisna listesi alan adıyla eşleşir; form bu yüzden alan adı üzerinden açılır
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true, autoSubmit: true, noAutoSubmitSites: ['fillhub.test'] });
            const form = await openForm(env, { host: 'fillhub.test' });
            try {
                await countSubmits(form.page);
                await press(form, 'F');
                assert.equal(await form.page.eval('window.__submits'), 0, 'istisna listesindeki sitede gönderilmemeli');
            } finally {
                await closeForm(form);
            }
        });

        it('istisna yokken kısayol formu bir kez gönderir (karşılaştırma)', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                await countSubmits(form.page);
                await press(form, 'F');
                assert.equal(await form.page.eval('window.__submits'), 1, 'istisna yokken form gönderilmeli');
            } finally {
                await closeForm(form);
            }
        });
    });

    describe('yedekleme', () => {
        const openOptions = async () => {
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            await page.waitFor('!!document.getElementById("importFile")', 10000);
            await wait(300);
            return page;
        };

        // Dosya seçici yerine girişe dosya bırakır ve değişiklik olayını tetikler; onay penceresi otomatik kabul edilir
        const uploadFile = (page, text) => page.eval(`(() => {
            window.confirm = () => true;
            const dt = new DataTransfer();
            dt.items.add(new File([${JSON.stringify(text)}], 'yedek.json', { type: 'application/json' }));
            const input = document.getElementById('importFile');
            input.files = dt.files;
            input.dispatchEvent(new Event('change'));
        })()`);

        const stored = async (key) => JSON.parse(await env.swEval(
            `chrome.storage.local.get(${JSON.stringify(key)}).then((r) => JSON.stringify(r))`,
        ));

        it('geçerli yedek içe aktarılır: ayarlar ve kurallar yazılır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const page = await openOptions();
            try {
                const backup = {
                    format: 'fillhub-backup', version: 1, exportedAt: '2026-10-16T00:00:00.000Z',
                    data: { theme: 'light', preferredLocale: 'en-US', autoSubmit: true, customRules: [{ selector: '#ad', type: 'firstName' }] },
                };
                await uploadFile(page, JSON.stringify(backup));
                await wait(1500);
                const r = await env.swEval(`chrome.storage.local.get(null).then((r) => JSON.stringify(r))`);
                const all = JSON.parse(r);
                assert.equal(all.preferredLocale, 'en-US');
                assert.equal(all.autoSubmit, true);
                assert.deepEqual(all.customRules, [{ selector: '#ad', type: 'firstName' }]);
            } finally {
                await page.close();
            }
        });

        it('bozuk dosya reddedilir ve mevcut ayarlar değişmez', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const page = await openOptions();
            try {
                await uploadFile(page, JSON.stringify({ format: 'baska', version: 1, data: {} }));
                await wait(300);
                assert.equal(await page.eval(`!document.getElementById('backupStatus').hidden`), true, 'hata durumu gösterilmeli');
                assert.equal((await stored('preferredLocale')).preferredLocale, 'tr-TR', 'ayar değişmemeli');
            } finally {
                await page.close();
            }
        });
    });

    describe('captcha ve profil yönetimi', () => {
        it('görünür captcha bildirilir ve vurgulanır, otomatik tıklanmaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await form.page.eval(`(() => {
                    const d = document.createElement('div');
                    d.id = 'captcha-test';
                    d.className = 'g-recaptcha';
                    d.setAttribute('data-sitekey', 'test-anahtar');
                    d.style.cssText = 'width:304px;height:78px;background:#eee';
                    window.__clicks = 0;
                    d.addEventListener('click', () => window.__clicks++);
                    document.body.appendChild(d);
                })()`);
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.status, 'success');
                const toast = await form.page.eval(`document.getElementById('fillhub-toast')?.textContent || ''`);
                assert.ok(/captcha/i.test(toast), `captcha bildirimi gösterilmeli: "${toast}"`);
                const outline = await form.page.eval(`document.getElementById('captcha-test').style.outline`);
                assert.ok(outline.length > 0, 'captcha vurgulanmalı');
                assert.equal(await form.page.eval('window.__clicks'), 0, 'captcha otomatik tıklanmamalı');
            } finally {
                await closeForm(form);
            }
        });

        it('yeni sabit profil diyalogla oluşur, kaydedilince aktif olur', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('!!document.getElementById("newProfileBtn")', 10000);
                await wait(300);
                await page.eval('document.getElementById("newProfileBtn").click()');
                await page.waitFor('!document.getElementById("profileDialog").hidden', 5000);
                await page.eval(`(() => {
                    document.getElementById('profileName').value = 'Test Müşteri';
                    document.getElementById('profileModeFixed').click();
                })()`);
                await page.eval('document.getElementById("profileSaveBtn").click()');
                await page.waitFor('document.getElementById("profileDialog").hidden', 5000);

                const stored = await env.swEval("chrome.storage.local.get(['profiles', 'activeProfileId']).then(r => JSON.stringify(r))")
                    .then(JSON.parse);
                const created = (stored.profiles || []).find((p) => p.name === 'Test Müşteri');
                assert.ok(created, 'profil kaydedilmeli');
                assert.equal(created.mode, 'fixed');
                assert.ok(created.identity && created.identity.first && created.identity.piiEmailDomain, 'sabit kimlik kaydedilmeli');
                assert.equal(stored.activeProfileId, created.id, 'yeni profil aktif olmalı');
                assert.deepEqual(page.errors, [], `sayfa hatası: ${page.errors.join(' | ')}`);
            } finally {
                await page.close();
            }
        });

        it('vazgeçilen yeni profil kaydedilmez', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true });
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            try {
                await page.waitFor('!!document.getElementById("newProfileBtn")', 10000);
                await wait(300);
                await page.eval('document.getElementById("newProfileBtn").click()');
                await page.waitFor('!document.getElementById("profileDialog").hidden', 5000);
                await page.eval(`(() => { document.getElementById('profileName').value = 'Vazgeçilen'; })()`);
                await page.eval('document.getElementById("profileCancelBtn").click()');
                await page.waitFor('document.getElementById("profileDialog").hidden', 5000);
                const stored = await env.swEval("chrome.storage.local.get(['profiles']).then(r => JSON.stringify(r))").then(JSON.parse);
                const extra = (stored.profiles || []).filter((p) => p.name === 'Vazgeçilen');
                assert.equal(extra.length, 0, 'vazgeçilen profil oluşmamalı');
            } finally {
                await page.close();
            }
        });
    });

    describe('ayarlar sayfası', () => {
        it('destek bölümü ve GitHub Sponsors bağlantısı çalışır', async () => {
            const url = `chrome-extension://${env.extId}/options/options.html`;
            const page = await PageSession.open(env.cdp, url);
            try {
                await page.waitFor('!!document.getElementById("nav-support")', 10000);
                await wait(300);
                const links = await page.eval(`JSON.stringify([...document.querySelectorAll('a[href="https://github.com/sponsors/kilicberkay"]')]
                    .map(a => ({ target: a.target, rel: a.rel })))`).then(JSON.parse);
                assert.ok(links.length >= 2, `sponsor bağlantısı en az iki yerde olmalı: ${links.length}`);
                assert.ok(links.every((l) => l.target === '_blank' && l.rel.includes('noopener')), 'harici bağlantı güvenli açılmalı');

                await page.eval('document.getElementById("nav-support").click()');
                await page.waitFor('document.getElementById("support").classList.contains("active")', 5000);

                assert.ok(await page.eval('!!document.getElementById("profileModeRandom") && !!document.getElementById("profileModeFixed")'),
                    'profil kipi seçicileri bulunmalı');
                assert.deepEqual(page.errors, [], `sayfa hatası olmamalı: ${page.errors.join(' | ')}`);
            } finally {
                await page.close();
            }
        });

        const openSettings = async () => {
            const page = await PageSession.open(env.cdp, `chrome-extension://${env.extId}/options/options.html`);
            await page.waitFor('document.getElementById("defaultLocale").options.length > 0', 10000);
            await wait(300);
            return page;
        };
        const stored = async () => JSON.parse(await env.swEval(`chrome.storage.local.get(null).then((r) => JSON.stringify(r))`));
        const toggle = (page, id) => page.eval(`document.getElementById(${JSON.stringify(id)}).click()`);

        it('açık ayar sayfası, başka bir yerden yazılan ülke ve profili eski değerle ezmez', async () => {
            await setStorage(env, {
                preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true, uiLang: 'tr', activeProfileId: 'default',
                profiles: [{ id: 'default', name: 'Standard Persona', mode: 'random' }, { id: 'p2', name: 'İkinci', mode: 'random' }],
            });
            const page = await openSettings();
            try {
                await env.swEval(`chrome.storage.local.set({ preferredLocale: 'en-US', activeProfileId: 'p2' })`);
                await wait(200);
                await toggle(page, 'matchPasswords');
                await wait(200);
                const all = await stored();
                assert.equal(all.preferredLocale, 'en-US', 'dışarıdan yazılan ülke korunmalı');
                assert.equal(all.activeProfileId, 'p2', 'dışarıdan yazılan profil korunmalı');
                assert.equal(await page.eval(`document.getElementById('defaultLocale').value`), 'en-US', 'ayar sayfası yeni ülkeyi göstermeli');
            } finally {
                await page.close();
            }
        });

        it('ülke araması seçili ülkeyi gizlese de kayıtlı ülke değişmez', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, onboardingComplete: true, uiLang: 'tr' });
            const page = await openSettings();
            try {
                await page.eval(`(() => { const s = document.getElementById('countrySearch'); s.value = 'zzz'; s.dispatchEvent(new Event('input')); })()`);
                await toggle(page, 'smartEmail');
                await wait(200);
                assert.equal((await stored()).preferredLocale, 'tr-TR');
            } finally {
                await page.close();
            }
        });

        it('diğer sitelerin iframe\'leri: varsayılan kapalı, açınca izin istenir, reddedilirse kapalı kalır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', uiLang: 'en', onboardingComplete: true });
            const page = await openSettings();
            const box = (prop) => page.eval(`document.getElementById('crossFrames').${prop}`);
            try {
                await wait(200);
                assert.equal(await box('checked'), false, 'izin varsayılan olarak yok');
                await page.eval(`chrome.permissions.request = async (p) => { window.__asked = p; return false; }`);
                await box('click()');
                await wait(200);
                assert.deepEqual(await page.eval('window.__asked'), { origins: ['http://*/*', 'https://*/*'] });
                assert.equal(await box('checked'), false, 'reddedilince kutu kapalı görünmeli');
            } finally {
                await page.close();
            }
        });

        it('verisi olmayan ülkede not gösterilir, verisi olanda gizlenir', async () => {
            await setStorage(env, { preferredLocale: 'en-GB', uiLang: 'en', onboardingComplete: true });
            const page = await openSettings();
            try {
                await wait(200);
                assert.match(await page.eval(`document.getElementById('countryNote').textContent`), /United States/);
                await page.eval(`(() => { const s = document.getElementById('defaultLocale'); s.value = 'tr-TR'; s.dispatchEvent(new Event('change')); })()`);
                assert.equal(await page.eval(`document.getElementById('countryNote').hidden`), true);
            } finally {
                await page.close();
            }
        });

        it('diyalogda Tab odağı içeride kalır; karşılama penceresi odağı alır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', uiLang: 'en' });
            const page = await openSettings();
            const tab = (shiftKey) => page.eval(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: ${shiftKey}, bubbles: true, cancelable: true }))`);
            const focused = () => page.eval('document.activeElement.id');
            try {
                await wait(200);
                assert.equal(await focused(), 'closeOnboarding');
                await page.eval(`document.getElementById('closeOnboarding').click(); document.querySelector('.nav-link[href="#profiles"]').click(); document.getElementById('newProfileBtn').click()`);
                assert.equal(await focused(), 'profileName');
                await tab(true);
                assert.equal(await page.eval(`document.getElementById('profileDialog').contains(document.activeElement)`), true);
                assert.notEqual(await focused(), 'profileName', 'ilk öğeden geri gidince son öğeye geçmeli');
                await tab(false);
                assert.equal(await focused(), 'profileName', 'son öğeden sonra başa dönmeli');
            } finally {
                await page.close();
            }
        });

        it('ayar sayfası açılmadan doldurulmuş kurulumda ilk kurulum yine yapılır', async () => {
            await setStorage(env, { lastFillReport: { at: new Date().toISOString(), filled: 3, detected: {} } });
            const page = await openSettings();
            try {
                await wait(200);
                const all = await stored();
                assert.ok(all.uiLang, 'arayüz dili tespit edilip kaydedilmeli');
                assert.ok(all.preferredLocale, 'ülke tespit edilip kaydedilmeli');
                assert.ok(Array.isArray(all.profiles) && all.profiles.length > 0, 'varsayılan profil kaydedilmeli');
                assert.equal(all.lastFillReport.filled, 3, 'son doldurma özeti korunmalı');
            } finally {
                await page.close();
            }
        });
    });

    describe('doldurma davranışı (denetim düzeltmeleri)', () => {
        const submitCounter = (page, formId = 'kayit', counter = '__submits') => page.eval(`(() => {
            window.${counter} = 0;
            document.getElementById(${JSON.stringify(formId)}).addEventListener('submit', (e) => { e.preventDefault(); window.${counter}++; });
        })()`);
        const toastText = (page) => page.eval(`document.querySelector('#fillhub-toast [data-role="message"]')?.textContent || ''`);

        async function press(form, letter, ms = 1600) {
            await env.swEval(`chrome.tabs.update(${form.tabId}, { active: true })`);
            await pressShortcut(env, form.page, letter);
            await wait(ms);
        }

        // Chromium, "about:blank#…" adresli bir çerçevede betik enjeksiyonunu "boşta" durumuna kadar süresiz bekletir
        it('"about:blank#…" adresli iframe varken kısayol yine doldurur', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await form.page.eval(`(() => { const f = document.createElement('iframe'); f.src = 'about:blank#reklam'; document.body.appendChild(f); })()`);
                await press(form, 'F');
                assert.ok((await form.page.eval(`document.getElementById('ad').value`)).length > 0, 'form dolmalı');
            } finally {
                await closeForm(form);
            }
        });

        it('görünmez reCAPTCHA rozeti otomatik gönderimi engellemez', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                await submitCounter(form.page);
                // v3 rozeti: sabit konumlu, boyutlu ve çoğu sitede CSS ile gizlenmiş
                await form.page.eval(`(() => {
                    const badge = document.createElement('div');
                    badge.className = 'grecaptcha-badge';
                    badge.style.cssText = 'position:fixed;right:0;bottom:14px;width:256px;height:60px;visibility:hidden';
                    const frame = document.createElement('iframe');
                    frame.src = 'about:blank#recaptcha/api2/anchor?size=invisible';
                    frame.style.cssText = 'width:256px;height:60px;border:0';
                    badge.appendChild(frame);
                    document.body.appendChild(badge);
                    const hidden = document.createElement('div');
                    hidden.className = 'g-recaptcha';
                    hidden.style.cssText = 'width:304px;height:78px;visibility:hidden';
                    document.body.appendChild(hidden);
                })()`);
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.captcha, false, 'görünmez captcha görünür sayılmamalı');
                await wait(900);
                assert.equal(await form.page.eval('window.__submits'), 1, 'form bir kez gönderilmeli');
            } finally {
                await closeForm(form);
            }
        });

        it('otomatik gönderim doldurulan formu gönderir, sayfadaki başka formu göndermez', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                // Üst bilgideki arama formu belgede kayıt formundan önce gelir; alanı yoktur
                await form.page.eval(`(() => {
                    const search = document.createElement('form');
                    search.id = 'arama';
                    search.action = '#';
                    search.innerHTML = '<button type="submit">Ara</button>';
                    document.body.prepend(search);
                })()`);
                await submitCounter(form.page);
                await submitCounter(form.page, 'arama', '__searchSubmits');
                await send(env, form.tabId, { action: 'fill' });
                await wait(900);
                assert.equal(await form.page.eval('window.__submits'), 1, 'kayıt formu gönderilmeli');
                assert.equal(await form.page.eval('window.__searchSubmits'), 0, 'arama formu gönderilmemeli');
            } finally {
                await closeForm(form);
            }
        });

        it('"Reset password" gibi gönderim düğmeleri yıkıcı sayılmaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, autoSubmit: true });
            const form = await openForm(env);
            try {
                await form.page.eval(`document.querySelector('#kayit button[type=submit]').textContent = 'Reset password'`);
                await submitCounter(form.page);
                await send(env, form.tabId, { action: 'fill' });
                await wait(900);
                assert.equal(await form.page.eval('window.__submits'), 1, 'parola sıfırlama formu gönderilmeli');
            } finally {
                await closeForm(form);
            }
        });

        it('opaklığı sıfır olan özel onay kutusu, görünen etiketi sayesinde işaretlenir', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await form.page.eval(`document.getElementById('kvkk').style.cssText = 'opacity:0;position:absolute;width:1px;height:1px'`);
                await send(env, form.tabId, { action: 'fill' });
                assert.equal(await form.page.eval(`document.getElementById('kvkk').checked`), true, 'zorunlu KVKK kutusu işaretlenmeli');
            } finally {
                await closeForm(form);
            }
        });

        it('radyo grupları sayılır; aynı adlı radyolar farklı formlarda ayrı gruptur', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env, { fixture: 'no-fields' });
            try {
                await form.page.eval(`(() => {
                    const radios = '<label><input type="radio" name="plan" value="a"> A</label><label><input type="radio" name="plan" value="b"> B</label>';
                    document.getElementById('kayit').insertAdjacentHTML('beforeend', radios);
                    const other = document.createElement('form');
                    other.id = 'ikinci';
                    other.innerHTML = radios;
                    document.body.appendChild(other);
                })()`);
                const r = await send(env, form.tabId, { action: 'fill' });
                assert.equal(r.filled, 2, 'her form için bir radyo grubu sayılmalı');
                const checked = await form.page.eval(`['kayit', 'ikinci'].map((id) => document.querySelectorAll('#' + id + ' input:checked').length)`);
                assert.deepEqual(checked, [1, 1], 'her formda tam bir seçim olmalı');
            } finally {
                await closeForm(form);
            }
        });

        it('çoklu seçim kutusu geri alınınca önceki seçimlerin tümü döner', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await form.page.eval(`(() => {
                    const s = document.createElement('select');
                    s.id = 'diller';
                    s.multiple = true;
                    s.innerHTML = '<option value="a" selected>A</option><option value="b">B</option><option value="c" selected>C</option><option value="d">D</option>';
                    document.getElementById('kayit').appendChild(s);
                })()`);
                await send(env, form.tabId, { action: 'fill' });
                await send(env, form.tabId, { action: 'undo' });
                const selected = await form.page.eval(`[...document.getElementById('diller').selectedOptions].map((o) => o.value)`);
                assert.deepEqual(selected, ['a', 'c']);
            } finally {
                await closeForm(form);
            }
        });

        it('gölge DOM içindeki odaklı alan tek alan doldurmayla dolar', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await form.page.eval(`(() => {
                    const host = document.createElement('div');
                    host.id = 'golge';
                    document.getElementById('kayit').appendChild(host);
                    const root = host.attachShadow({ mode: 'open' });
                    root.innerHTML = '<label for="g">E-posta</label><input id="g" name="email" type="email">';
                    root.getElementById('g').focus();
                })()`);
                const r = await send(env, form.tabId, { action: 'fill_field' });
                assert.equal(r.filled, 1);
                const value = await form.page.eval(`document.getElementById('golge').shadowRoot.getElementById('g').value`);
                assert.match(value, /@/, `gölge alana e-posta yazılmalı: "${value}"`);
            } finally {
                await closeForm(form);
            }
        });

        it('alan yoksa bildirim "doldurulamadı" der ve Geri al sunmaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, uiLang: 'en' });
            const form = await openForm(env, { fixture: 'no-fields' });
            try {
                await press(form, 'F');
                assert.match(await toastText(form.page), /No fillable fields/);
                assert.equal(await form.page.eval(`document.querySelectorAll('#fillhub-toast [data-role="action"]').length`), 0);
            } finally {
                await closeForm(form);
            }
        });

        it('bildirim arayüz dilinde gösterilir (veri ülkesinden bağımsız)', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, uiLang: 'de' });
            const form = await openForm(env);
            try {
                await press(form, 'F');
                assert.match(await toastText(form.page), /Alle Felder/);
                assert.equal(await form.page.eval(`document.querySelector('#fillhub-toast [data-role="action"]').textContent`), 'Testdaten-Füllung rückgängig machen');
            } finally {
                await closeForm(form);
            }
        });

        it('sayı tipindeki telefon alanı rakamlardan oluşan bir telefon numarası alır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: false });
            const form = await openForm(env);
            try {
                await form.page.eval(`document.getElementById('kayit').insertAdjacentHTML('beforeend', '<label for="ceptel">Cep telefonu</label><input id="ceptel" name="ceptel" type="number">')`);
                await send(env, form.tabId, { action: 'fill' });
                const value = await form.page.eval(`document.getElementById('ceptel').value`);
                assert.match(value, /^\d{10,}$/, `telefon numarası yazılmalı: "${value}"`);
            } finally {
                await closeForm(form);
            }
        });

        it('ülke ve cinsiyet listesinde kişiye uyan seçenek seçilir (yerel adla da)', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await form.page.eval(`document.getElementById('kayit').insertAdjacentHTML('beforeend',
                    '<select id="ulke" name="ulke"><option value="1">Almanya</option><option value="2">Fransa</option><option value="3">İtalya</option><option value="90">Türkiye</option></select>')`);
                for (let i = 0; i < 6; i++) {
                    await send(env, form.tabId, { action: 'fill' });
                    assert.equal(await form.page.eval(`document.getElementById('ulke').value`), '90');
                }
            } finally {
                await closeForm(form);
            }
        });

        it('sayı alanı üst sınırda da adım kuralına uyar', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await form.page.eval(`document.getElementById('kayit').insertAdjacentHTML('beforeend', '<input id="adet" name="adet" type="number" min="0" max="10" step="4">')`);
                for (let i = 0; i < 6; i++) {
                    await send(env, form.tabId, { action: 'fill' });
                    assert.equal(await form.page.eval(`document.getElementById('adet').validity.valid`), true);
                }
            } finally {
                await closeForm(form);
            }
        });

        it('bitiş başlangıçtan önce olmaz; doğum tarihi yetişkin bir kişiye aittir', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                // Bitiş alanı bilerek önce gelir: sonuç alanların sırasına bağlı olmamalı
                await form.page.eval(`document.getElementById('kayit').insertAdjacentHTML('beforeend',
                    '<input type="date" id="bitis" name="bitis_tarihi"><input type="date" id="bas" name="baslangic_tarihi">'
                    + '<input type="time" id="saat2" name="end_time"><input type="time" id="saat1" name="start_time">'
                    + '<input type="date" id="dt" name="dogum_tarihi"><input id="dy" name="dogum_yili">')`);
                for (let i = 0; i < 8; i++) {
                    await send(env, form.tabId, { action: 'fill' });
                    const v = await form.page.eval(`Object.fromEntries(['bas', 'bitis', 'saat1', 'saat2', 'dt', 'dy'].map((id) => [id, document.getElementById(id).value]))`);
                    assert.ok(v.bas && v.bas <= v.bitis, `tarih sırası: ${v.bas} / ${v.bitis}`);
                    assert.ok(v.saat1 && v.saat1 <= v.saat2, `saat sırası: ${v.saat1} / ${v.saat2}`);
                    assert.equal(v.dt.slice(0, 4), v.dy, 'doğum tarihi ve yılı aynı kişiye ait olmalı');
                    assert.ok(new Date().getFullYear() - Number(v.dy) >= 19, `yetişkin olmalı: ${v.dt}`);
                }
            } finally {
                await closeForm(form);
            }
        });

        it('uzantıların çalışamadığı sayfada simgede kısa süre "!" görünür', async () => {
            const page = await PageSession.open(env.cdp, 'chrome://version');
            try {
                await env.cdp.send('Target.activateTarget', { targetId: page.targetId });
                await wait(300);
                const tabId = await env.swEval('chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => t.id)');
                const badge = () => env.swEval(`chrome.action.getBadgeText({ tabId: ${tabId} })`);
                await env.swEval(`runTabAction({ id: ${tabId} }, 'fill')`);
                await wait(200);
                assert.equal(await badge(), '!');
                await wait(3300);
                assert.equal(await badge(), '');
            } finally {
                await page.close();
            }
        });

        it('geri aldıktan sonra yeniden çizilen alan tekrar dolmaz', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await send(env, form.tabId, { action: 'fill' });
                await send(env, form.tabId, { action: 'undo' });
                await form.page.eval(`document.getElementById('ad').outerHTML = '<input id="ad" name="ad">'`);
                await wait(400);
                assert.equal(await form.page.eval(`document.getElementById('ad').value`), '');
            } finally {
                await closeForm(form);
            }
        });

        it('bildirim ekran okuyucuya duyurulur ve Geri al düğmesi 3 saniyeden uzun kalır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true });
            const form = await openForm(env);
            try {
                await press(form, 'F', 4500);
                assert.deepEqual(await form.page.eval(`(() => { const t = document.getElementById('fillhub-toast'); return [t.getAttribute('role'), t.style.visibility]; })()`), ['status', 'visible']);
            } finally {
                await closeForm(form);
            }
        });

        it('bildirimdeki Geri al iframe içindeki alanları da geri alır', async () => {
            await setStorage(env, { preferredLocale: 'tr-TR', piiSafe: true, uiLang: 'en' });
            const form = await openForm(env, { fixture: 'frames' });
            try {
                await form.page.waitFor(`!!document.getElementById('cerceve').contentDocument?.getElementById('kayit')`, 10000);
                const frameValue = `document.getElementById('cerceve').contentDocument.getElementById('ad').value`;
                await press(form, 'F');
                assert.ok((await form.page.eval(frameValue)).length > 0, 'iframe alanı dolmalı');
                await form.page.eval(`document.querySelector('#fillhub-toast [data-role="action"]').click()`);
                await wait(800);
                assert.equal(await form.page.eval(frameValue), '', 'iframe alanı geri alınmalı');
                assert.equal(await form.page.eval(`document.getElementById('ad').value`), '', 'üst çerçeve geri alınmalı');
            } finally {
                await closeForm(form);
            }
        });
    });
});
