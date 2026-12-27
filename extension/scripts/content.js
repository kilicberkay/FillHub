window.__fillhubInjected = true;
// Etiketin yalnızca kendi metni: içindeki select/option metinleri (ör. ülke listesi) alan adına karışmaz
function labelOwnText(label) {
    const clone = label.cloneNode(true);
    clone.querySelectorAll('select, input, textarea, option, button, script, style').forEach(n => n.remove());
    return clone.textContent || '';
}

// Alanın metin kaynakları (küçük harf, Türkçe noktasız i dahil sadeleştirilmiş)
function fieldTexts(input) {
    const doc = input.ownerDocument || document;
    const raw = [input.name, input.id, input.placeholder, input.title, input.getAttribute("aria-label"), input.getAttribute("data-placeholder")];
    if (input.labels) for (const label of input.labels) raw.push(labelOwnText(label));
    const labelledby = input.getAttribute("aria-labelledby");
    if (labelledby) {
        for (const id of labelledby.split(/\s+/)) {
            const el = doc.getElementById(id);
            if (el) raw.push(el.textContent);
        }
    }
    const pair = findPairedHiddenInput(input);
    if (pair) raw.push(pair.name, pair.id);
    return raw.map(v => String(v || "").trim()).filter(Boolean);
}

// Etiket/placeholder yazısı: Latin dışı harf varsa yerel yazı, yalnız Latin harf varsa Latin tercih edilir
function detectFieldScript(input) {
    const texts = fieldTexts(input).join(' ');
    if (/[^\u0000-ɏḀ-ỿ\s\d\p{P}\p{S}]/u.test(texts)) return 'native';
    if (/[a-z]/i.test(texts)) return 'latin';
    return undefined;
}

// State for the current fill session
let sessionData = {
    firstName: null,
    lastName: null,
    password: null,
    person: null
};

// Snapshot of every field touched by the last fill, used by the undo action
let fillSnapshot = new Map();
let filledCount = 0;
// Son doldurmanın özeti (tanılama için): yalnızca tespit edilen alan türlerinin sayısı; değer, etiket ya da adres tutulmaz
let fillStats = { detected: {} };

// Async work queue (date-picker interaction); drained serially so fills stay deterministic
let pendingTasks = [];
let taskRunning = false;

async function drainTasks() {
    if (taskRunning) return;
    taskRunning = true;
    try {
        while (pendingTasks.length) {
            const task = pendingTasks.shift();
            try {
                await task();
            } catch (e) {
                console.debug('[FillHub] görev atlandı:', e);
            }
        }
    } finally {
        taskRunning = false;
    }
}

const NATIVE_EVENTS = ['input', 'change', 'blur'];
const NATIVE_DATE_TYPES = new Set(['date', 'datetime-local', 'time', 'month', 'week']);
const NATIVE_TYPED_INPUTS = new Set([...NATIVE_DATE_TYPES, 'color', 'range']);
const TEXT_INPUT_TYPES = new Set(['text', 'search', 'email', 'tel', 'url', 'password']);
const FIELD_SELECTOR = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select, [contenteditable]:not([contenteditable="false"])';

// Zengin metin alanı: düzenlenebilir kök öğe (içindeki düzenlenebilir çocuklar ayrı alan sayılmaz)
function isRichEditable(el) {
    return el.hasAttribute?.('contenteditable') === true && el.isContentEditable === true && !el.parentElement?.isContentEditable;
}

// Editörün kendi giriş yoluyla yazar (iç durumu güncellenir); bu yol yoksa metin doğrudan yazılır ve olay gönderilir
function setRichText(el, text) {
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    if (!document.execCommand('insertText', false, text)) {
        el.textContent = text;
        el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
    }
}

function setNativeValue(el, value) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
        : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype
            : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, value); else el.value = value;
}

function setNativeChecked(el, checked) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set;
    if (setter) setter.call(el, checked); else el.checked = checked;
}

function dispatchFieldEvents(el, events = NATIVE_EVENTS) {
    events.forEach(name => el.dispatchEvent(new Event(name, { bubbles: true, composed: true })));
}

function snapshotField(el) {
    if (fillSnapshot.has(el)) return;
    fillSnapshot.set(el, {
        value: el.value,
        checked: el.checked,
        selectedIndex: el.selectedIndex,
        selected: el.tagName === 'SELECT' ? [...el.options].map(o => o.selected) : undefined,
        files: el.files ? Array.from(el.files) : null,
        text: isRichEditable(el) ? el.textContent : undefined
    });
}

function clampTextValue(input, value) {
    const isTextLike = input.tagName === 'TEXTAREA' || (input.tagName === 'INPUT' && TEXT_INPUT_TYPES.has(input.type));
    if (!isTextLike) return value;
    let out = String(value);
    const max = input.maxLength;
    if (typeof max === 'number' && max > 0) out = out.slice(0, max);
    if (input.minLength > 0 && out.length < input.minLength) out = out.padEnd(input.minLength, 'x');
    return out;
}

function clampNumberValue(input, value) {
    // Kısıtsız alana rakam dizisi olduğu gibi yazılır: telefon gibi uzun numaralar ve baştaki sıfır korunur
    if (/^\d+$/.test(String(value)) && input.min === '' && input.max === '' && ['', 'any', '1'].includes(input.getAttribute('step') || '')) {
        return String(value);
    }
    let num = Number(value);
    if (!Number.isFinite(num)) num = 0;
    const min = input.min === '' ? null : Number(input.min);
    const max = input.max === '' ? null : Number(input.max);
    const stepAttr = Number(input.step);
    const step = Number.isFinite(stepAttr) && stepAttr > 0 ? stepAttr : 1;
    const base = Number.isFinite(min) ? min : 0;
    num = base + Math.round((num - base) / step) * step;
    if (Number.isFinite(min)) num = Math.max(num, min);
    // Üst sınır aşılırsa sınırın altındaki son geçerli adıma inilir (min=0 max=10 step=4 → 8)
    if (Number.isFinite(max) && num > max) num = base + Math.floor((max - base) / step) * step;
    return String(Math.round(num * 1e6) / 1e6);
}

function clampIsoValue(input, value) {
    let out = String(value);
    if (input.min && out < input.min) out = input.min;
    if (input.max && out > input.max) out = input.max;
    return out;
}

function isoWeekParts(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
    const week = Math.ceil((((d.getTime() - yearStart) / 86400000) + 1) / 7);
    return { year: d.getUTCFullYear(), week };
}

// Single write path for value-bearing fields: snapshot, clamp, assign natively, notify, count
function assignFieldValue(input, value) {
    try {
        snapshotField(input);
        let out = value;
        if (input.tagName === 'INPUT' && (input.type === 'number' || input.type === 'range')) {
            out = clampNumberValue(input, out);
        } else if (input.tagName === 'INPUT' && (input.type === 'date' || input.type === 'datetime-local'
            || input.type === 'time' || input.type === 'month' || input.type === 'week')) {
            out = clampIsoValue(input, out);
        } else {
            out = clampTextValue(input, out);
        }
        if (isRichEditable(input)) setRichText(input, out);
        else setNativeValue(input, out);
        dispatchFieldEvents(input);
        filledCount++;
        return true;
    } catch (e) {
        console.debug('[FillHub] alan atlandı:', input, e);
        return false;
    }
}

// Alanın "YYYY-MM-DDTHH:MM" değeri. Doğum tarihi kişiden gelir; başlangıç ve bitiş alanları aynı doldurmada
// tek bir sıralı aralığı paylaşır (bitiş başlangıçtan önce olmaz).
function dateTimeFor(input, settings) {
    const make = () => FakeDataGenerator.generate('datetime', settings.preferredLocale, {});
    if (settings.chaosMode) return `${FakeDataGenerator.generate('date', settings.preferredLocale, { chaosMode: true })}T99:99`;
    const role = FillHubDetect.dateRole(fieldTexts(input), input.getAttribute('autocomplete'));
    if (role === 'birth') return `${sessionData.person.birthDate}T08:00`;
    if (!role) return make();
    if (!sessionData.range) sessionData.range = [make(), make()].sort();
    // Yalnız saat isteyen alanlarda gün bilinmez: aralığın saatleri kendi içinde sıralanır
    const range = input.type === 'time' ? sessionData.range.map(v => `T${v.slice(11)}`).sort() : sessionData.range;
    return range[role === 'start' ? 0 : 1];
}

function fillNativeTypedInput(input, settings) {
    switch (input.type) {
        case 'date':
            return assignFieldValue(input, dateTimeFor(input, settings).slice(0, 10));
        case 'datetime-local':
            return assignFieldValue(input, dateTimeFor(input, settings));
        case 'time':
            return assignFieldValue(input, dateTimeFor(input, settings).split('T')[1]);
        case 'month':
            return assignFieldValue(input, dateTimeFor(input, settings).slice(0, 7));
        case 'week': {
            const [y, m, d] = dateTimeFor(input, settings).slice(0, 10).split('-').map(Number);
            const parts = isoWeekParts(new Date(y, m - 1, d));
            return assignFieldValue(input, `${parts.year}-W${String(parts.week).padStart(2, '0')}`);
        }
        case 'color': {
            const value = settings.chaosMode
                ? '#000000'
                : '#' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
            return assignFieldValue(input, value);
        }
        case 'range': {
            const min = input.min === '' ? 0 : Number(input.min);
            const max = input.max === '' ? 100 : Number(input.max);
            const stepAttr = Number(input.step);
            const step = Number.isFinite(stepAttr) && stepAttr > 0 ? stepAttr : 1;
            const steps = Math.max(1, Math.floor((max - min) / step) + 1);
            return assignFieldValue(input, String(min + Math.floor(Math.random() * steps) * step));
        }
        default:
            return false;
    }
}

// Fake payloads used to satisfy client-side accept/MIME/size checks on file inputs
const FILE_TYPES = {
    pdf: { mime: 'application/pdf', text: '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n' },
    docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', text: 'FillHub test belgesi.' },
    doc: { mime: 'application/msword', text: 'FillHub test belgesi.' },
    xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', text: 'FillHub test tablosu.' },
    txt: { mime: 'text/plain', text: 'FillHub test metni.' },
    csv: { mime: 'text/csv', text: 'ad,soyad\nTest,Kullanici\n' },
    zip: { mime: 'application/zip', text: 'FillHub test arsivi.' },
    png: { mime: 'image/png', base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=' },
    jpg: { mime: 'image/jpeg', base64: '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==' }
};
const MIME_TO_EXT = {
    'application/pdf': 'pdf', 'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx', 'application/vnd.ms-excel': 'xlsx',
    'text/plain': 'txt', 'text/csv': 'csv', 'application/zip': 'zip', 'application/x-zip-compressed': 'zip',
    'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg'
};
const GENERIC_MIME_EXT = { text: 'txt', image: 'png', application: 'pdf' };
const FILE_KEYWORD_EXT = [[/photo|image|avatar|resim|foto/i, 'png']];

function pickFileType(input) {
    const tokens = (input.getAttribute('accept') || '').split(',').map(t => t.trim()).filter(Boolean);
    for (const token of tokens) {
        if (token.startsWith('.')) {
            const ext = token.slice(1).toLowerCase().replace('jpeg', 'jpg');
            if (FILE_TYPES[ext]) return ext;
            continue;
        }
        if (token === '*/*') return 'pdf';
        if (token.endsWith('/*')) {
            const generic = GENERIC_MIME_EXT[token.slice(0, -2)];
            if (generic) return generic;
            continue;
        }
        const ext = MIME_TO_EXT[token.toLowerCase()];
        if (ext) return ext;
    }
    const haystack = `${input.name || ''} ${input.id || ''} ${input.placeholder || ''}`;
    for (const [pattern, ext] of FILE_KEYWORD_EXT) {
        if (pattern.test(haystack)) return ext;
    }
    return 'pdf';
}

function slugifyName(value) {
    return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

function buildFileName(ext, sessionData) {
    const person = sessionData.person;
    const first = slugifyName(person ? person.first.l : sessionData.firstName);
    const last = slugifyName(person ? person.last.l : sessionData.lastName);
    return first && last ? `${first}.${last}.${ext}` : `fake-file.${ext}`;
}

function base64ToBytes(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

// File inputs cannot take a `value`; the only supported path is a DataTransfer-backed FileList
function fillFileInput(input, sessionData) {
    if (input.webkitdirectory === true) return false;
    try {
        const ext = pickFileType(input);
        const spec = FILE_TYPES[ext] || FILE_TYPES.pdf;
        const bytes = spec.base64 ? base64ToBytes(spec.base64) : new TextEncoder().encode(spec.text);
        const fileName = buildFileName(ext, sessionData);
        snapshotField(input);
        const transfer = new DataTransfer();
        const count = input.multiple ? 2 : 1;
        for (let i = 0; i < count; i++) {
            const name = i === 0 ? fileName : fileName.replace(/(\.[^.]+)$/, `-${i + 1}$1`);
            transfer.items.add(new File([bytes], name, { type: spec.mime, lastModified: Date.now() }));
        }
        input.files = transfer.files;
        dispatchFieldEvents(input, ['input', 'change']);
        filledCount++;
        return true;
    } catch (e) {
        console.debug('[FillHub] alan atlandı:', input, e);
        return false;
    }
}

// Date text formats from placeholders/patterns, e.g. "gg.aa.yyyy" (Turkish day/month tokens)
function detectDateFormat(input) {
    const hints = [
        input.placeholder,
        input.getAttribute('data-format'),
        input.getAttribute('data-date-format'),
        input.getAttribute('pattern')
    ].filter(Boolean).join(' ');
    if (!hints) return null;
    // Yerel jetonlar: yıl (yyyy/aaaa/jjjj/гггг), gün (gg/dd/jj/дд), ay (aa/mm/мм); Latin dışı harfler için \p{L} sınırı
    const normalized = hints
        .replace(/(?<!\p{L})(yyyy|aaaa|jjjj|гггг|yy)(?!\p{L})/giu, 'yyyy')
        .replace(/(?<!\p{L})(gg|dd|jj|дд)(?!\p{L})/giu, 'dd')
        .replace(/(?<!\p{L})(aa|mm|мм)(?!\p{L})/giu, 'mm')
        .toLowerCase();
    const match = /(yyyy|dd|mm)([.\-/\s])(yyyy|dd|mm)\2(yyyy|dd|mm)/.exec(normalized);
    if (!match) return null;
    const order = [match[1], match[3], match[4]];
    if (new Set(order).size !== 3 || !order.includes('yyyy')) return null;
    return { order, separator: match[2] };
}

function formatDateValue(iso, format) {
    if (!format) return iso;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return iso;
    const parts = { yyyy: m[1], mm: m[2], dd: m[3] };
    return format.order.map(token => parts[token]).join(format.separator);
}

// Placeholder'lar genelde örnek değer gösterir ("Orn: 2024/123"): aynı şekilde değer üretilir
function detectValueShape(input) {
    if ((input.getAttribute('inputmode') || '').toLowerCase() === 'numeric') return '####';
    const match = /[0-9][0-9\s/,.()\-]*$/.exec(input.placeholder || '');
    if (!match) return null;
    const shape = match[0].trim();
    return shape.length >= 2 && shape.length <= 24 ? shape : null;
}

// Hidden input paired with a visible display field ("x_date_display" <-> "x")
const HIDDEN_PAIR_SUFFIXES = ['_date_display', '_display', '_hidden'];

function findPairedHiddenInput(input) {
    if (!input.id) return null;
    const doc = input.ownerDocument;
    for (const suffix of HIDDEN_PAIR_SUFFIXES) {
        if (!input.id.endsWith(suffix)) continue;
        const paired = doc.getElementById(input.id.slice(0, -suffix.length));
        if (paired && paired !== input && paired.tagName === 'INPUT' && paired.type === 'hidden') return paired;
    }
    return null;
}

// The hidden input is what the form submits; the visible field only carries the localized text
function fillPairedHiddenInput(hidden, value) {
    try {
        snapshotField(hidden);
        setNativeValue(hidden, value);
        dispatchFieldEvents(hidden, ['input', 'change']);
        filledCount++;
        return true;
    } catch (e) {
        console.debug('[FillHub] alan atlandı:', hidden, e);
        return false;
    }
}

function identifyField(input, customRules = []) {
    // 1. Check Custom Rules first
    for (const rule of customRules) {
        try {
            if (input.matches?.(rule.selector)) return rule.type;
        } catch (e) { }
    }

    // 2. Standard identification: tür sinyali, autocomplete ve metin kaynakları (field-detect.js)
    const texts = fieldTexts(input);
    const detected = FillHubDetect.classify(texts, {
        inputType: input.type,
        autocomplete: input.getAttribute("autocomplete")
    });
    if (detected) return detected;

    // A date-shaped placeholder (e.g. "gg.aa.yyyy") is itself a reliable date signal
    if (detectDateFormat(input)) return 'date';

    // 3. Tanınmayan alanlar: sayı ve url girdileri kendi türünü alır, seçimler 'select', geri kalanı metindir
    if (input.tagName === 'INPUT') {
        if (input.type === 'number') return 'number';
        if (input.type === 'url') return 'url';
    }
    if (input.tagName === 'SELECT') return 'select';
    return 'text';
}

function queryFields(root, selector) {
    const own = root.nodeType === 1 && root.matches?.(selector) ? [root] : [];
    return [...own, ...root.querySelectorAll(selector)];
}

function collectFields(container, settings) {
    const inputs = queryFields(container, FIELD_SELECTOR).filter(el => !el.hasAttribute?.('contenteditable') || isRichEditable(el));

    // Pre-scan for names to support Smart Email Linking
    const handledNames = new Set();
    inputs.forEach(input => {
        const type = identifyField(input, settings.customRules);
        if (type !== 'firstName' && type !== 'lastName') return;
        if (!isFieldVisible(input)) return;
        handledNames.add(input);
        fillField(input, settings);
    });

    // Radio groups are resolved as a whole: exactly one enabled radio per group.
    // Grup, tarayıcıdaki gibi form + ad ile belirlenir: farklı formlarda aynı adı taşıyan radyolar ayrı gruptur.
    const radioGroups = new Map(); // form (ya da null) → ad → radyolar
    queryFields(container, 'input[type="radio"][name]').forEach(r => {
        const byName = radioGroups.get(r.form) || new Map();
        radioGroups.set(r.form, byName);
        if (!byName.has(r.name)) byName.set(r.name, []);
        byName.get(r.name).push(r);
    });
    radioGroups.forEach(byName => byName.forEach(list => {
        const enabled = list.filter(r => !isControlDisabled(r) && isFieldVisible(r));
        if (!enabled.length) return;
        const pick = enabled[Math.floor(Math.random() * enabled.length)];
        let changed = false;
        list.forEach(r => {
            if (r.checked !== (r === pick)) {
                snapshotField(r);
                setNativeChecked(r, r === pick);
                dispatchFieldEvents(r);
                changed = true;
            }
        });
        // Grup tek alan sayılır (sonuç sayısı, otomatik gönderim ve tanılama)
        if (changed) {
            filledCount++;
            fillStats.detected.radio = (fillStats.detected.radio || 0) + 1;
        }
    }));

    inputs.forEach(input => {
        // Names were filled by the pre-scan pass so e-mails can link to them
        if (handledNames.has(input)) return;
        // Radio groups are resolved as a whole group, not per input
        if (input.type === 'radio') return;
        fillField(input, settings);
    });

    // Handle Shadow DOM Recursively
    const allElements = container.querySelectorAll('*');
    allElements.forEach(el => {
        if (el.shadowRoot) {
            collectFields(el.shadowRoot, settings);
        }
    });
}

// Kişinin ülkesi (ISO kodu, İngilizce ad, sayfa dilindeki ve kişinin dilindeki ad) ya da cinsiyeti için seçenek metinleri
function selectNames(type, person) {
    if (!person) return [];
    const langs = [document.documentElement.lang, person.lang, 'en'];
    const names = [];
    if (type === 'country') {
        names.push(person.country, FakeDataGenerator.getCountries().find(c => c.code === person.country)?.name);
        for (const lang of langs) {
            // Sayfanın lang niteliği geçersiz olabilir; o dil atlanır
            try { names.push(new Intl.DisplayNames([lang], { type: 'region' }).of(person.country)); } catch (e) { }
        }
    }
    if (type === 'gender') names.push(...langs.map(lang => FakeDataGenerator.genderWord(person, lang.split('-')[0])));
    return names.filter(Boolean).map(s => s.toLowerCase());
}

// Seçenek, kişinin ülke/cinsiyet/il/telefon kodu ile eşleşiyor mu?
function selectOptionMatches(option, type, person, names) {
    if (!person) return false;
    const text = (option.textContent || '').trim().toLowerCase();
    const value = (option.value || '').trim().toLowerCase();
    if (type === 'country' || type === 'gender') return names.includes(value) || names.includes(text);
    if (type === 'state') {
        const region = String(person.city.region).toLowerCase();
        return text === region || value === region;
    }
    if (type === 'phoneCode') {
        const cc = FakeDataGenerator.profileOf(person).phone.cc;
        return value === `+${cc}` || value === cc || text.includes(`+${cc}`);
    }
    return false;
}

// Selects valid options only: no disabled, hidden or empty placeholder options
function fillSelect(input, type, person) {
    try {
        const candidates = [...input.options].filter(o => !o.disabled && !o.hidden && o.value !== '');
        if (!candidates.length) return false;
        snapshotField(input);
        const names = selectNames(type, person);
        const matched = ['country', 'gender', 'state', 'phoneCode'].includes(type) ? candidates.filter(o => selectOptionMatches(o, type, person, names)) : [];
        if (input.multiple) {
            const count = Math.min(candidates.length, Math.random() > 0.5 ? 2 : 1);
            const picks = [...candidates].sort(() => Math.random() - 0.5).slice(0, count);
            for (const option of input.options) option.selected = picks.includes(option);
        } else {
            const pool = matched.length ? matched : candidates;
            const pick = pool[Math.floor(Math.random() * pool.length)];
            setNativeValue(input, pick.value);
        }
        dispatchFieldEvents(input);
        filledCount++;
        return true;
    } catch (e) {
        console.debug('[FillHub] alan atlandı:', input, e);
        return false;
    }
}

// Active persona from settings; only used when it actually carries persona data
// Yeni oturum: sabit kimlik modundaki şablonun kişisi ya da her çağrıda taze bir kişi (rastgele mod)
function startSession(settings) {
    let person = FakeDataGenerator.activeIdentity(settings) || FakeDataGenerator.createPerson(settings.preferredLocale);
    // Profilde sabit ad ya da soyad varsa kişi onunla tutarlı kılınır (e-posta ve tam ad dahil)
    const pinned = FakeDataGenerator.activeValues(settings);
    if (pinned.firstName || pinned.lastName) {
        person = FakeDataGenerator.withNames(person, pinned.firstName || person.first.n, pinned.lastName || person.last.n);
    }
    sessionData = {
        firstName: '',
        lastName: '',
        password: null,
        pinned,
        person
    };
}

// Fills a single field; returns true when a value was written (async picker work included)
function fillField(input, settings, checkVisibility = true) {
    if (isControlDisabled(input)) return false;

    if (input.type === 'file') {
        return fillFileInput(input, sessionData);
    }

    if (checkVisibility && !isFieldVisible(input)) return false;

    if (input.type === 'radio' || input.type === 'checkbox') {
        // Her doldurma temiz sayfa: kutu hedef duruma getirilir (birikme yok). Karar sırası:
        // radio ve required → checkAllBoxes → pazarlama (işaretsiz) → gizlilik/şart/KVKK onayı (işaretli) → rastgele
        const kind = input.type === 'checkbox' ? FillHubDetect.classifyCheckbox(fieldTexts(input)) : 'other';
        const shouldCheck = input.type === 'radio' || input.required || input.getAttribute('aria-required') === 'true'
            || settings.checkAllBoxes ? true
            : kind === 'marketing' ? false
            : kind === 'consent' && settings.consentBoxes !== false ? true
            : Math.random() >= 0.5;
        if (input.checked === shouldCheck) return false;
        snapshotField(input);
        setNativeChecked(input, shouldCheck);
        dispatchFieldEvents(input);
        filledCount++;
        return true;
    }

    const type = identifyField(input, settings.customRules);
    if (!type) return false;
    fillStats.detected[type] = (fillStats.detected[type] || 0) + 1;

    if (input.tagName === 'SELECT') {
        return fillSelect(input, type, sessionData.person);
    }

    if (input.tagName === 'INPUT' && NATIVE_TYPED_INPUTS.has(input.type)) {
        if (input.readOnly) return false; // readonly native tarih/saat/renk alanlarına yazılmaz
        fillNativeTypedInput(input, settings);
        return true;
    }

    // Tarih alanları (yerel veya maskeli) takvim etkileşimiyle doldurulur
    if (input.tagName === 'INPUT' && !NATIVE_TYPED_INPUTS.has(input.type)
        && (type === 'date' || type === 'datetime')) {
        const isoDate = dateTimeFor(input, settings).slice(0, 10);
        // Masked text fields (e.g. "gg.aa.yyyy") need the localized shape, not ISO
        const displayValue = formatDateValue(isoDate, detectDateFormat(input));
        snapshotField(input);
        pendingTasks.push(async () => {
            const hidden = findPairedHiddenInput(input);
            const hiddenBefore = hidden ? hidden.value : null;
            if (await tryFillViaDatePicker(input, isoDate)) {
                filledCount++;
            } else if (input.readOnly) {
                return; // readonly: yalnız takvim etkileşimi kabul edilir
            } else {
                assignFieldValue(input, displayValue); // safe fallback: write the value directly
            }
            if (hidden && hidden.value === hiddenBefore) fillPairedHiddenInput(hidden, isoDate);
        });
        return true;
    }

    // Readonly alanlara doğrudan değer yazılmaz
    if (input.readOnly) return false;

    // Sabit değer (aktif profil) varsa önceliklidir; eşleşen parola alanları aynı değeri alır;
    // diğer değerler oturumdaki kişiden üretilir
    let val;
    const pinnedValue = sessionData.pinned && sessionData.pinned[type];
    if (pinnedValue) {
        val = pinnedValue;
    } else if (type === 'password' && settings.matchPasswords && sessionData.password) {
        val = sessionData.password;
    } else {
        val = FakeDataGenerator.generate(type, settings.preferredLocale, {
            ...sessionData,
            fieldName: input.name || input.id || '',
            pattern: input.getAttribute('pattern') || '',
            valueShape: detectValueShape(input),
            multiline: input.tagName === 'TEXTAREA' || isRichEditable(input),
            maxLength: input.maxLength > 0 ? input.maxLength : 0,
            placeholder: input.placeholder || '',
            script: detectFieldScript(input),
            chaosMode: settings.chaosMode,
            piiSafe: settings.piiSafe,
            smartEmail: settings.smartEmail !== false
        });
    }

    // Parola, eşleşen onay alanı için oturumda tutulur
    if (type === 'password') sessionData.password = val;

    // Sayı alanına yalnız rakam yazılabilir: telefon, posta kodu gibi değerlerin biçim işaretleri atılır
    if (input.type === 'number' && type !== 'number') {
        val = String(val).replace(/\D/g, '') || FakeDataGenerator.generate('number', settings.preferredLocale, {});
    }

    assignFieldValue(input, val);
    return true;
}

// Fills fields that frameworks render shortly after the initial fill pass
const DYNAMIC_SCAN_WINDOW_MS = 3000;

let dynamicObserver = null;

function observeDynamicFields(settings) {
    // Art arda doldurmada önceki doldurmanın gözlemcisi kapatılır; alanlar yalnız son doldurmanın ayarlarıyla dolar
    if (dynamicObserver) dynamicObserver.disconnect();
    if (!document.body) return;
    const observer = new MutationObserver(records => {
        records.forEach(record => record.addedNodes.forEach(node => {
            if (node.nodeType === 1) collectFields(node, settings);
        }));
        drainTasks();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    dynamicObserver = observer;
    setTimeout(() => observer.disconnect(), DYNAMIC_SCAN_WINDOW_MS);
}

// Fill entry point: resets per-run state, collects fields, then drains async picker work
async function fillPage(settings) {
    pendingTasks = [];
    filledCount = 0;
    fillSnapshot = new Map();
    startSession(settings);
    fillStats = { detected: {} };
    // Watch for fields rendered while this fill is still running (async picker work included)
    observeDynamicFields(settings);
    collectFields(document, settings);
    await drainTasks();
}

// Restores every field touched by the last fill; returns the number of restored fields
function undoFill() {
    // Geri alma olayları sayfayı yeniden çizebilir; gözlemci açık kalırsa alanlar tekrar dolar
    if (dynamicObserver) dynamicObserver.disconnect();
    let restored = 0;
    fillSnapshot.forEach((snap, el) => {
        try {
            if (el.tagName === 'INPUT' && el.type === 'file') {
                const transfer = new DataTransfer();
                (snap.files || []).forEach(file => transfer.items.add(file));
                el.files = transfer.files;
            } else if (el.tagName === 'SELECT' && snap.selected) {
                [...el.options].forEach((o, i) => { o.selected = !!snap.selected[i]; });
            } else if (el.tagName === 'SELECT') {
                el.selectedIndex = typeof snap.selectedIndex === 'number' ? snap.selectedIndex : -1;
            } else if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) {
                setNativeChecked(el, !!snap.checked);
            } else if (snap.text !== undefined) {
                setRichText(el, snap.text);
            } else {
                setNativeValue(el, snap.value);
            }
            dispatchFieldEvents(el);
            restored++;
        } catch (e) {
            console.debug('[FillHub] alan atlandı:', el, e);
        }
    });
    fillSnapshot = new Map();
    return restored;
}

// Devre dışı denetim: kendi disabled niteliği ya da disabled fieldset ebeveyni
function isControlDisabled(el) {
    return el.disabled === true || !!el.closest('fieldset[disabled]');
}

function isElementVisible(el) {
    if (!el) return false;

    let node = el;
    while (node && node.nodeType === 1) {
        if (node.hasAttribute('hidden') || node.getAttribute('aria-hidden') === 'true' || node.hasAttribute('inert')) {
            return false;
        }
        const style = window.getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
            return false;
        }
        // Walk across shadow boundaries as well as up the light DOM
        node = node.parentElement || node.getRootNode()?.host || null;
    }

    // Check dimensions
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
}

// Özel stilli onay kutuları ve radyolar asıl girdiyi gizler (opacity:0, display:none, boyutsuz);
// kullanıcı görünen etikete tıklar. Bu yüzden bağlı etiketi görünen kutu da görünür sayılır.
function isFieldVisible(el) {
    if (isElementVisible(el)) return true;
    if (el.type !== 'checkbox' && el.type !== 'radio') return false;
    return [...(el.labels || [])].some(isElementVisible);
}

// Otomatik gönderim yalnız gerçek gönderim kontrollerine basar: rol tabanlı sahte butonlar ve
// yıkıcı/ikincil eylemler (İptal, Sil, Temizle...) dışarıda kalır
const SUBMIT_BUTTON_SELECTOR = 'button[type="submit"], input[type="submit"], input[type="image"], form button:not([type])';
// Kelime olarak eşleşir: "Disclose", "Preset", "Basil" gibi kelimelerin içindeki parçalar düğmeyi dışlamaz
const DESTRUCTIVE_BUTTON_TEXT = /(?<![\p{L}\p{N}])(cancel|iptal|delete|remove|discard|reset|sil|temizle|vazgeç|vazgec|abort|kapat|geri|close)(?![\p{L}\p{N}])/iu;
// Yıkıcı bir kelime içerse de gönderim olan ifadeler: parola sıfırlama ve geri bildirim formları
const SAFE_SUBMIT_TEXT = /reset\s+(my\s+|your\s+)?password|password\s+reset|geri\s+bildirim/iu;

function autoSubmitLabel(control) {
    const text = control.tagName === 'INPUT'
        ? (control.value || '')
        : (control.innerText || control.textContent || '');
    return `${text} ${control.getAttribute('aria-label') || ''} ${control.getAttribute('title') || ''}`;
}

// Captcha ile ilgili düğmeler ("Ben robot değilim" gibi) hiçbir koşulda otomatik tıklanmaz
const CAPTCHA_BUTTON_TEXT = /captcha|recaptcha|hcaptcha|turnstile|robot|not a human|insan değil/i;

function isDestructiveLabel(label) {
    return DESTRUCTIVE_BUTTON_TEXT.test(label) && !SAFE_SUBMIT_TEXT.test(label);
}

// Gönderilecek form: son doldurmada en çok alanı değişen form. Alanların hiçbiri bir forma bağlı değilse
// (form öğesi kullanmayan sayfalar) null döner ve gönderim düğmesi sayfa genelinde aranır.
function filledForm() {
    const counts = new Map();
    fillSnapshot.forEach((snap, el) => {
        if (el.form) counts.set(el.form, (counts.get(el.form) || 0) + 1);
    });
    let best = null;
    counts.forEach((count, form) => { if (!best || count > counts.get(best)) best = form; });
    return best;
}

// Formun gönderim kontrolleri: form="…" niteliğiyle dışarıda duranlar dahil (input[type=image] form.elements'te yer almaz)
function submitControlsOf(form) {
    const own = [...form.elements].filter(el => el.matches('button[type="submit"], input[type="submit"], button:not([type])'));
    return [...own, ...form.querySelectorAll('input[type="image"]')];
}

function autoSubmitForm(form) {
    const controls = form ? submitControlsOf(form) : [...document.querySelectorAll(SUBMIT_BUTTON_SELECTOR)];
    const usable = controls
        .filter(el => !el.disabled
            && !isDestructiveLabel(autoSubmitLabel(el))
            && !CAPTCHA_BUTTON_TEXT.test(autoSubmitLabel(el))
            && !CAPTCHA_SELECTORS.some(selector => el.closest(selector)));
    const submitBtn = usable.find(el => (el.getAttribute('type') || 'submit').toLowerCase() === 'submit') || usable[0];
    if (submitBtn) {
        setTimeout(() => {
            submitBtn.click();
        }, 500);
    }
}

// Bildirim kartı (toast) açık/koyu yüzeyi: sayfa stillerinden bağımsız, inline
const TOAST_THEMES = {
    dark: { background: 'rgba(24, 24, 27, 0.9)', color: '#f4f4f5', border: '1px solid rgba(255, 255, 255, 0.1)', shadow: '0 24px 48px -32px rgba(0, 0, 0, 0.9)' },
    light: { background: 'rgba(255, 255, 255, 0.95)', color: '#18181b', border: '1px solid #e4e4e7', shadow: '0 18px 40px -24px rgba(24, 24, 27, 0.35)' }
};

let toastTimer = null;

// action: isteğe bağlı { label, onClick } düğmesi. Odak almaz; yalnızca kullanıcı tıklarsa çalışır.
function showToast(message, theme, action) {
    let toast = document.getElementById('fillhub-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'fillhub-toast';
        toast.setAttribute('role', 'status');
        Object.assign(toast.style, {
            position: 'fixed', right: '20px', bottom: '20px', zIndex: '2147483647',
            display: 'flex', alignItems: 'center', gap: '10px', maxWidth: '360px',
            padding: '14px 18px', borderRadius: '16px', boxSizing: 'border-box',
            fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif", fontSize: '13px', fontWeight: '500',
            transition: 'transform 0.4s cubic-bezier(0.2, 0.7, 0.2, 1), opacity 0.4s cubic-bezier(0.2, 0.7, 0.2, 1), visibility 0.4s',
            transform: 'translateY(100px)', opacity: '0'
        });
        toast.innerHTML = '<span aria-hidden="true" style="flex-shrink: 0; width: 8px; height: 8px; border-radius: 999px; background: #f74a87; box-shadow: 0 0 0 3px rgba(247, 74, 135, 0.22);"></span><span data-role="message" style="flex: 1; min-width: 0;"></span>';
        document.body.appendChild(toast);
    }
    const palette = TOAST_THEMES[theme === 'light' ? 'light' : 'dark'];
    Object.assign(toast.style, { background: palette.background, color: palette.color, border: palette.border, boxShadow: palette.shadow });
    toast.style.maxWidth = action ? '440px' : '360px';
    toast.querySelector('[data-role="message"]').textContent = message;
    let actionBtn = toast.querySelector('[data-role="action"]');
    if (action) {
        if (!actionBtn) {
            actionBtn = document.createElement('button');
            actionBtn.type = 'button';
            actionBtn.setAttribute('data-role', 'action');
            Object.assign(actionBtn.style, {
                flexShrink: '0', whiteSpace: 'nowrap', background: 'transparent', border: 'none', color: '#f74a87',
                font: 'inherit', fontWeight: '600', cursor: 'pointer', padding: '2px 4px'
            });
            toast.appendChild(actionBtn);
        }
        actionBtn.textContent = action.label;
        actionBtn.onclick = action.onClick;
    } else if (actionBtn) {
        actionBtn.remove();
    }
    toast.style.transform = 'translateY(0)';
    toast.style.opacity = '1';
    toast.style.visibility = 'visible';
    // Yeni bildirim kendi süresini alır; önceki bildirimin zamanlayıcısı onu erken kapatmaz
    clearTimeout(toastTimer);
    // Düğmeli bildirim daha uzun kalır; fare ya da klavye odağı üzerindeyken kapanmaz
    const hide = () => {
        if (toast.matches(':hover, :focus-within')) {
            toastTimer = setTimeout(hide, 1000);
            return;
        }
        toast.style.transform = 'translateY(100px)';
        toast.style.opacity = '0';
        toast.style.visibility = 'hidden';
    };
    toastTimer = setTimeout(hide, action ? 8000 : 3000);
}

// Captcha yalnızca gösterilir: içerik betiği captcha'ya tıklamaz, çözmez ve API'lerini çağırmaz.
// Görünür bir captcha bulunursa kullanıcı doğrulamayı kendisi tamamlar.
const CAPTCHA_SELECTORS = [
    '.g-recaptcha', '.h-captcha', '.cf-turnstile',
    'iframe[src*="recaptcha"]', 'iframe[src*="hcaptcha"]', 'iframe[src*="challenges.cloudflare.com"]'
];

// Görünmez reCAPTCHA (v3 ve "invisible" v2) kullanıcıdan bir şey istemez: rozeti captcha sayılmaz
function isInvisibleCaptcha(el) {
    return el.closest('.grecaptcha-badge, [data-size="invisible"]') !== null
        || /[?&]size=invisible(&|$)/.test(el.getAttribute('src') || '');
}

function findVisibleCaptcha() {
    for (const selector of CAPTCHA_SELECTORS) {
        for (const el of document.querySelectorAll(selector)) {
            if (!isInvisibleCaptcha(el) && isElementVisible(el)) return el;
        }
    }
    return null;
}

// Bildirimler arayüz dilinde gösterilir (ayar sayfası ile aynı); dil seçilmemişse tarayıcı dili
function toastLanguage(settings) {
    return settings.uiLang || navigator.language || 'en';
}

// Doldurma sonucu bildirimi. Sayılar arka plandan geldiğinde tüm çerçevelerin toplamıdır.
// Görünür captcha varsa doğrulamayı kullanıcı tamamlar: yalnız uyarı gösterilir.
function showFillToast(settings, { filled, submitted, captcha, chaos }) {
    const lang = toastLanguage(settings);
    if (captcha) {
        showToast(getLocalizedMessage(lang, 'captcha'), settings.theme);
        return;
    }
    if (!filled) {
        showToast(getLocalizedMessage(lang, 'noFields'), settings.theme);
        return;
    }
    // Gönderim istenmediyse bildirimde "Geri al" sunulur; gönderilmiş bir formu geri almak mümkün değildir
    const undoAction = submitted ? undefined : {
        label: getLocalizedMessage(lang, 'undoLabel'),
        onClick: async () => {
            // Arka plan geri almayı her çerçeveye iletir; ulaşılamazsa en azından bu çerçeve geri alınır
            const reply = await chrome.runtime.sendMessage({ type: 'undo-all' }).catch(() => null);
            if (!reply || reply.status !== 'success') undoFill();
            showToast(getLocalizedMessage(lang, 'undo'), settings.theme);
        }
    };
    showToast(getLocalizedMessage(lang, chaos ? 'chaos' : 'filled'), settings.theme, undoAction);
}

// Gölge DOM içindeki odaklı alan: belgenin activeElement'i gölge kökün sahibidir, asıl alan kökün içindedir
function deepActiveElement() {
    let el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    return el;
}

// Captcha'ya kaydırma ya da odaklanma yapılmaz; yalnızca öğe işaretlenir (sayfada zaten görünüyorsa fark edilir)
function highlightCaptcha(el) {
    const previous = el.style.outline;
    const previousOffset = el.style.outlineOffset;
    el.style.outline = '3px solid #f74a87';
    el.style.outlineOffset = '4px';
    setTimeout(() => {
        el.style.outline = previous;
        el.style.outlineOffset = previousOffset;
    }, 8000);
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (!['fill', 'fill_chaos', 'fill_field', 'undo', 'fill_result'].includes(request.action)) return;

    let responded = false;
    const respond = (payload) => {
        if (responded) return;
        responded = true;
        sendResponse(payload);
    };

    (async () => {
        const startedAt = Date.now();
        const settings = await chrome.storage.local.get(null);
        // Arka plan tüm çerçevelerin sonucunu topladıktan sonra bildirimi üst çerçeveye gösterir
        if (request.action === 'fill_result') {
            if (window.top === window) showFillToast(settings, request);
            respond({ status: 'success' });
            return;
        }
        // Yeni kurulum varsayılanları: gizlilik öncelikli + tarayıcı dili
        if (settings.piiSafe === undefined) settings.piiSafe = true;
        if (!settings.preferredLocale) settings.preferredLocale = FakeDataGenerator.canonicalLocale(navigator.language);
        if (request.locale) settings.preferredLocale = request.locale;
        // Eski şablon kayıtları ayar sayfası açılmadan da yeni modele taşınır (dolu eski şablon sabit kimlik olur)
        settings.profiles = FakeDataGenerator.migrateProfiles(settings.profiles, settings.preferredLocale).profiles;

        if (request.action === 'fill_chaos') settings.chaosMode = true;

        if (request.action === 'undo') {
            respond({ status: 'success', restored: undoFill() });
            return;
        }

        if (request.action === 'fill_field') {
            const target = deepActiveElement();
            if (!target || (!['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) && !isRichEditable(target))) {
                respond({ status: 'skipped' });
                return;
            }
            pendingTasks = [];
            filledCount = 0;
            fillSnapshot = new Map();
            startSession(settings);
            fillField(target, settings, false);
            await drainTasks();
            respond({ status: 'success', filled: filledCount });
            return;
        }

        await fillPage(settings);
        // Görünür captcha varsa doğrulamayı kullanıcı tamamlar: öğe işaretlenir, otomatik işlem yapılmaz.
        // Captcha bu çerçevede ya da sayfanın başka bir çerçevesinde olabilir; arka plan tüm çerçeveleri yoklayıp tabCaptcha ile bildirir.
        const captchaHere = findVisibleCaptcha();
        const captchaOnPage = captchaHere !== null || request.tabCaptcha === true;
        if (captchaHere) highlightCaptcha(captchaHere);
        // Gönderim yalnız bu çerçevede alan doldurulduysa, sayfada captcha yoksa ve sayfa site istisnası listesinde değilse
        // (sayfa alan adı arka plandan gelir; iframe'ler üst sayfanın kuralına tabidir)
        const siteExcluded = FillHubSiteRules.matchesSite(request.pageHost || location.hostname, settings.noAutoSubmitSites);
        const submitRequested = !!(settings.autoSubmit && request.action === 'fill' && filledCount > 0 && !captchaOnPage && !siteExcluded);
        // Arka plan üzerinden gelen isteklerde (deferToast) bildirim, tüm çerçevelerin toplamıyla sonradan gösterilir
        if (window.top === window && !request.deferToast) {
            showFillToast(settings, { filled: filledCount, submitted: submitRequested, captcha: captchaOnPage, chaos: request.action === 'fill_chaos' });
        }
        if (submitRequested) autoSubmitForm(filledForm());
        // Tanılama özeti yalnızca üst çerçeveden yazılır; sayılar ve bayraklar içerir, değer ya da adres içermez
        if (window.top === window && request.action === 'fill') {
            chrome.storage.local.set({
                lastFillReport: {
                    at: new Date().toISOString(),
                    filled: filledCount,
                    detected: fillStats.detected,
                    captchaVisible: captchaOnPage,
                    siteExcluded,
                    submitRequested,
                    durationMs: Date.now() - startedAt
                }
            });
        }
        respond({ status: 'success', filled: filledCount, submitted: submitRequested, captcha: captchaOnPage });
    })().catch((e) => {
        console.debug('[FillHub] doldurma hatası:', e);
        respond({ status: 'error' });
    });

    return true; // keep the message channel open until the async fill resolves
});

function getLocalizedMessage(localeLiteral, key = 'filled') {
    const locale = localeLiteral || navigator.language || 'en';
    const messages = {
        filled: {
            'tr': 'Tüm alanlar hassasiyetle dolduruldu.',
            'en': 'All fields filled with precision.',
            'es': 'Todos los campos llenados con precisión.',
            'fr': 'Tous les champs remplis avec précision.',
            'de': 'Alle Felder präzise ausgefüllt.',
            'pt': 'Todos os campos preenchidos com precisão.',
            'ru': 'Все поля заполнены с точностью.',
            'zh': '所有字段均已精确填写。',
            'ja': 'すべてのフィールドが正確に入力されました。',
            'ar': 'تم ملء جميع الحقول بدقة.',
            'hi': 'सभी फ़ील्ड सटीकता से भर दिए गए।',
            'bn': 'সব ঘর সঠিকভাবে পূরণ করা হয়েছে।',
            'ur': 'تمام فیلڈز درستگی سے بھر دیے گئے۔',
            'id': 'Semua kolom diisi dengan tepat.',
            'vi': 'Đã điền tất cả các trường một cách chính xác.'
        },
        noFields: {
            'tr': 'Bu sayfada doldurulabilir alan bulunamadı.',
            'en': 'No fillable fields found on this page.',
            'es': 'No se encontraron campos para rellenar en esta página.',
            'fr': 'Aucun champ à remplir sur cette page.',
            'de': 'Auf dieser Seite wurden keine ausfüllbaren Felder gefunden.',
            'pt': 'Nenhum campo para preencher nesta página.',
            'ru': 'На этой странице не найдено полей для заполнения.',
            'zh': '此页面上未找到可填充的字段。',
            'ja': 'このページに入力できるフィールドが見つかりません。',
            'ar': 'لم يُعثر على حقول قابلة للملء في هذه الصفحة.',
            'hi': 'इस पेज पर भरने योग्य कोई फ़ील्ड नहीं मिला।',
            'bn': 'এই পৃষ্ঠায় পূরণযোগ্য কোনো ক্ষেত্র পাওয়া যায়নি।',
            'ur': 'اس صفحے پر بھرنے کے قابل کوئی فیلڈ نہیں ملا۔',
            'id': 'Tidak ada kolom yang dapat diisi di halaman ini.',
            'vi': 'Không tìm thấy trường nào có thể điền trên trang này.'
        },
        chaos: {
            'tr': 'CHAOS MODE',
            'en': 'CHAOS MODE'
        },
        undo: {
            'tr': 'Form eski haline getirildi.',
            'en': 'Form restored.',
            'es': 'Formulario restaurado.',
            'fr': 'Formulaire restauré.',
            'de': 'Formular wiederhergestellt.',
            'pt': 'Formulário restaurado.',
            'ru': 'Форма восстановлена.',
            'zh': '表单已恢复。',
            'ja': 'フォームを元に戻しました。',
            'ar': 'تمت استعادة النموذج.',
            'hi': 'फ़ॉर्म पहले जैसा कर दिया गया।',
            'bn': 'ফর্ম আগের অবস্থায় ফিরিয়ে আনা হয়েছে।',
            'ur': 'فارم پہلے جیسا کر دیا گیا۔',
            'id': 'Formulir dikembalikan ke keadaan semula.',
            'vi': 'Đã khôi phục biểu mẫu.'
        },
        // Bildirimdeki geri al düğmesi; metin _locales/*/messages.json içindeki menuUndo ile aynıdır (static.test.mjs denetler)
        undoLabel: {
            'ar': 'التراجع عن الملء الوهمي',
            'bn': 'নকল পূরণ পূর্বাবস্থায় ফেরান',
            'de': 'Testdaten-Füllung rückgängig machen',
            'en': 'Undo fake fill',
            'es': 'Deshacer relleno falso',
            'fr': 'Annuler le remplissage fictif',
            'hi': 'नकली भराई पूर्ववत करें',
            'id': 'Batalkan pengisian data palsu',
            'ja': '架空データの入力を元に戻す',
            'pt': 'Desfazer preenchimento fictício',
            'ru': 'Отменить заполнение тестовыми данными',
            'tr': 'Sahte doldurmayı geri al',
            'ur': 'جعلی بھرائی واپس کریں',
            'vi': 'Hoàn tác điền dữ liệu giả',
            'zh': '撤销虚构数据填写'
        },
        captcha: {
            "tr": "Doğrulama gerekiyor: captcha'yı kendiniz tamamlayın.",
            "en": "Verification needed: please complete the captcha yourself.",
            "es": "Se requiere verificación: complete el captcha usted mismo.",
            "fr": "Vérification requise : résolvez le captcha vous-même.",
            "de": "Bestätigung erforderlich: Bitte lösen Sie das Captcha selbst.",
            "pt": "Verificação necessária: conclua o captcha você mesmo.",
            "ru": "Нужна проверка: пройдите капчу самостоятельно.",
            "zh": "需要验证：请自行完成验证码。",
            "ja": "認証が必要です。キャプチャはご自身で完了してください。",
            "ar": "مطلوب التحقق: يرجى إكمال الكابتشا بنفسك.",
            "hi": "सत्यापन आवश्यक है: कैप्चा स्वयं पूरा करें।",
            "bn": "যাচাই প্রয়োজন: ক্যাপচা নিজে সম্পন্ন করুন।",
            "ur": "تصدیق درکار ہے: کیپچا خود مکمل کریں۔",
            "id": "Verifikasi diperlukan: selesaikan captcha sendiri.",
            "vi": "Cần xác minh: vui lòng tự hoàn thành captcha."
        }
    };
    const table = messages[key] || messages.filled;
    return table[locale.split('-')[0]] || table.en;
}
