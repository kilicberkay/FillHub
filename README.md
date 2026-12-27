<p align="center">
  <img src="docs/images/banner.png" alt="FillHub banner: realistic fake form data in 15 languages" width="100%">
</p>

<p align="center">
  <b>Realistic, consistent fake data for web forms, in 15 languages.</b><br>
  A Chrome extension for developers and testers. Privacy-safe by default. No data collection.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/fillhub/chkkiamcnmilalgbokfofnhhlckmaihi"><img src="https://img.shields.io/badge/Chrome%20Web%20Store-install-4285F4?logo=googlechrome&logoColor=white" alt="Get FillHub on the Chrome Web Store"></a>
  <a href="https://github.com/kilicberkay/FillHub/releases/latest"><img src="https://img.shields.io/github/v/release/kilicberkay/FillHub" alt="Latest release"></a>
  <a href="https://github.com/kilicberkay/FillHub/actions/workflows/ci.yml"><img src="https://github.com/kilicberkay/FillHub/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <a href="https://github.com/sponsors/kilicberkay"><img src="https://img.shields.io/badge/sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white" alt="GitHub Sponsors"></a>
</p>

<p align="center">
  English · <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <a href="#install">Install</a> · <a href="#features">Features</a> · <a href="#screenshots">Screenshots</a> · <a href="docs/FAQ.md">FAQ</a> · <a href="#development">Development</a>
</p>

<p align="center">
  <a href="docs/videos/demo-en.mp4"><img src="docs/images/demo.gif" alt="FillHub fills a sign-up form in four countries, then undo restores it" width="90%"></a><br>
  <sub><a href="docs/videos/demo-en.mp4">▶ Watch the full-quality video (MP4, 1280×800)</a></sub>
</p>

| Languages | Consistency | Shortcuts | Data |
|---|---|---|---|
| 15 languages, 15 country profiles | One consistent person per fill | `Ctrl+Shift+F` fills, `Ctrl+Shift+U` undoes | None collected |

---

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Features](#features)
- [Install](#install)
- [Use](#use)
- [How the data is made](#how-the-data-is-made)
- [Privacy and safety](#privacy-and-safety)
- [How it works](#how-it-works)
- [Development](#development)
- [Contributing and security](#contributing-and-security)
- [Support](#support)
- [License](#license)

## What it does

FillHub fills the fields of a web form in one action. It reads each field's label, name, and type, then writes a value that fits: a name for a name field, a phone number in the right country format for a phone field, a checksum-valid test number for an ID field.

Every fill creates **one consistent person**. The first name, last name, e-mail, the "confirm e-mail" field, the username, and the phone number all belong to the same person, so flows that compare values (a sign-up that checks the e-mail twice, for example) behave the way they would with a real user.

<p align="center">
  <img src="docs/images/fill-form.png" alt="A sign-up form filled by FillHub" width="90%">
</p>

## Screenshots

<table align="center" width="100%">
  <tr>
    <td align="center" width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark/settings-profiles.png">
        <img src="docs/images/light/settings-profiles.png" alt="Identity profiles page with a fixed test account" width="100%">
      </picture><br>
      <sub>Identity profiles</sub>
    </td>
    <td align="center" width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark/settings-rules.png">
        <img src="docs/images/light/settings-rules.png" alt="Custom rules page mapping CSS selectors to data types" width="100%">
      </picture><br>
      <sub>Custom rules</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/dark/settings-general.png">
        <img src="docs/images/light/settings-general.png" alt="General settings page with default country and smart features" width="100%">
      </picture><br>
      <sub>General settings</sub>
    </td>
  </tr>
</table>

## Features

### One-action form filling

Press `Ctrl+Shift+F` (`Command+Shift+F` on macOS), click the FillHub icon in the toolbar, or choose **Fill form with fake data** from the right-click menu. Change the default country and profile on the settings page, which opens with **Settings** in the right-click menu (or by right-clicking the toolbar icon). A single field can be filled with **Fill this field**, and **Undo** restores the form to the state it had before the last fill.

### Fifteen languages, fifteen countries

Names, cities, postal codes, phone numbers, companies, and identity numbers follow the format of the country profile you choose.

| Language | Country profile | Language | Country profile |
|---|---|---|---|
| English | United States | Hindi | India |
| Turkish | Türkiye | Bengali | Bangladesh |
| Spanish | Mexico | Urdu | Pakistan |
| French | France | Indonesian | Indonesia |
| German | Germany | Vietnamese | Vietnam |
| Portuguese | Brazil | Arabic | Egypt |
| Russian | Russia | Chinese | China |
| Japanese | Japan | | |

Other countries can be selected too, but they have no data set of their own: FillHub uses the country profile of their language (for example, the United States for the United Kingdom), and the settings page says so.

Russian surnames are declined by gender. Names in non-Latin scripts come with Latin spellings that are used for e-mail addresses.

### PII Safe mode

PII Safe is **on by default**. It replaces personal identifiers with values that are obviously test data. The examples below are for Türkiye (`tr-TR`):

| Field | PII Safe on | PII Safe off |
|---|---|---|
| Name | Mixed names from the language pools | Same pools |
| E-mail | `ayse.demir47@example.com` (test domains only) | Same: reserved test domains only |
| Phone | `5320000000` (operator prefix followed by zeros) | `5320478545` (realistic) |
| National ID | `11111111110` (checksum-valid test number) | A random checksum-valid number |
| Company and website | `Test Şirketi 4821`, `https://www.example.org` | Company names from the country's list; the website stays `https://www.example.org` |

### Smart field detection

Each field is classified from its `type`, its `autocomplete` value, and its texts: `name`, `id`, placeholder, `title`, `aria-label`, `aria-labelledby`, and the attached `<label>`. Number inputs (`type="number"`) can still be recognized as phone, postal code, or ID fields, and receive digits only. The detection corpus covers more than 100 labels across the 15 languages, including tricky ones such as `Soyadınız` (surname), which must not be read as a first name. Select boxes are matched to the country, state, phone-code, and gender options they contain; country names are also matched in the language of the page. Payment card fields always receive the public test card `4242 4242 4242 4242`, never a random number.

### Identity profiles

A profile decides who is used for a fill:

- **Random on every fill** (the default): a new, consistent person each time.
- **Fixed person**: the same person every time, with a button to generate another one.

A profile can also pin values: first name, last name, e-mail, phone, and password. Pinned values are used on every fill while the profile is active, so a profile can hold a fixed test account. The e-mail stays consistent with pinned names. Pinned values are stored unencrypted in the browser, so do not enter a real password.

Create, edit, and switch profiles on the **Profiles** page. The active profile is always shown at the top.

### Custom rules

When built-in detection misses a field, map a CSS selector to a data type on the **Custom Rules** page. Rules are checked in order and the first match wins.

### Smart form behavior

- **Smart e-mail linking**: e-mail fields follow the generated name.
- **Match passwords**: "confirm password" fields receive the same value.
- **Consent checkboxes** (terms, privacy, KVKK) are checked, and **marketing checkboxes** (newsletter, campaigns) stay unchecked. Required boxes are always checked. Other boxes are set at random, unless **Check all checkboxes** is on. Turn off **Check consent boxes** to use the random policy for consent boxes too.
- **Radio groups** receive exactly one choice. Custom-styled checkboxes and radios that hide the native input behind a visible label are filled too.
- **HTML constraints** are respected: `pattern`, `minlength`, the `min` and `max` limits of date and time fields, and `min`, `max` and `step` of number fields.
- **Date fields** receive dates between 2000 and today. Birth date fields get the birth date of the person, who is always 18 to 70 years old, and an end date is never before its start date.
- **Text fields** receive sample sentences in the language of the country profile. Long sentences go into multi-line fields, and values are cut to the field's `maxlength`.
- **URL fields** receive links to reserved example domains, never to real sites.
- **File inputs** receive a generated file.
- **Auto-submit** (off by default) clicks the real submit button of the form that was filled, not another form on the page (a search box, for example). Fake buttons and destructive controls such as Cancel or Delete are never clicked. Sites can be excluded from auto-submit on the **General** page; fields are still filled there.
- **Works inside same-origin iframes**, skips disabled and read-only fields, and keeps framework state (React, Vue) in sync with the values it writes. Iframes from other sites (many payment forms, for example) and sandboxed iframes need more access: turn on **Fill iframes from other sites** on the **General** page and accept Chrome's question. It is off by default, and turning it off removes the permission. Captcha iframes are never touched.

### Captchas are never clicked

FillHub does not click, solve, or call captcha APIs. When a visible reCAPTCHA, hCaptcha, or Turnstile widget is on the page, FillHub outlines it, shows a notice, leaves the verification to you, and does not auto-submit. It never scrolls the page to the captcha or moves focus there. Invisible reCAPTCHA (v3 and the invisible v2 badge) asks nothing of the user, so it does not count as a visible captcha.

### Settings

- **General**: default country, smart features, PII Safe mode, auto-submit and its site exceptions, settings backup (export to and import from a JSON file), and a diagnostics report. The report holds counts and setting flags only, never values, labels, profile names, or addresses.
- **Profiles**: identity profiles and pinned values (see above).
- **Custom Rules**: selector-to-type rules.
- **About**: version, project information, and the interface language (15 languages).
- **Support**: how to support the project.

The header switches between the light and dark theme. The on-page notices use the same interface language and theme.

## Install

### Chrome Web Store (recommended)

**[Add FillHub to Chrome](https://chromewebstore.google.com/detail/fillhub/chkkiamcnmilalgbokfofnhhlckmaihi)**

Store updates go through Google's review, so the store version can be behind the [latest release](https://github.com/kilicberkay/FillHub/releases/latest). The release page always has the newest package.

### From source (developer mode)

1. Clone the repository, or download the latest `fillhub-*.zip` from the [Releases page](https://github.com/kilicberkay/FillHub/releases) and unpack it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder (the one that contains `manifest.json`).
4. Open any page with a form and press `Ctrl+Shift+F`, or click the FillHub icon in the toolbar.

Requires Chrome 116 or newer, or another Chromium-based browser that supports Manifest V3.

## Use

| Action | Shortcut | Menu or toolbar |
|---|---|---|
| Fill the whole form | `Ctrl+Shift+F` (macOS: `Command+Shift+F`) | Click the FillHub icon, or right-click → *Fill form with fake data* |
| Fill the focused field | none | Right-click a field → *Fill this field* |
| Open settings | none | Right-click → *Settings* (also when you right-click the toolbar icon) |
| Chaos mode (unusual values for fuzz tests) | `Ctrl+Shift+Y` | none |
| Undo the last fill | `Ctrl+Shift+U` | Right-click → *Undo fake fill* |

Shortcuts can be changed at `chrome://extensions/shortcuts`.

Earlier versions opened a toolbar popup for the country and profile. Since 1.4.1 the icon fills the page directly; the same choices are on the settings page.

## How the data is made

Each fill goes through four steps:

1. **Locale.** The default country and language select the pools for names, cities, companies, and street names.
2. **Person.** One person is created for the fill, or taken from the fixed profile. It holds the names, city, postal code, phone, identity numbers, company, and e-mail local part.
3. **Field.** Each field is classified and receives a value of the right type. Format rules such as `pattern` and `minlength` are applied first.
4. **Consistency.** Values that refer to the same thing, such as the e-mail and its confirmation field, come from the same person.

### Identity numbers and how they are verified

FillHub can produce identity numbers that pass the public checksum of their country. A passing checksum does not mean the number belongs to anyone.

| Identity | Country | Verification |
|---|---|---|
| TC Kimlik No (TCKN) | Türkiye | Checksum, checked against known test vectors |
| CPF | Brazil | Checksum |
| CNPJ | Brazil | Checksum |
| Resident identity number | China | Checksum |
| SNILS | Russia | Checksum |
| INN (10 digits) | Russia | Checksum |
| My Number | Japan | Checksum |
| NIR | France | Checksum |
| CURP | Mexico | Checksum |
| Aadhaar | India | Checksum (Verhoeff) |
| IBAN | Many countries | Checksum (mod 97) |
| INN (12 digits) | Russia | Algorithm only; not checked against a known vector |
| VKN, SSN, EIN, and other official numbers | Various | Format only; validity is not claimed |

## Privacy and safety

- **No data collection.** FillHub has no analytics, telemetry, accounts, or servers. Nothing leaves your browser.
- **Settings stay local**, in `chrome.storage.local`.
- **Minimal permissions**: `storage` (settings), `contextMenus` (right-click items, including Settings), `scripting` (injects the fill scripts only when you start a fill), and `activeTab` (the tab you are looking at, only after you click the toolbar icon, press a shortcut, or use a menu item). There is no access to all sites, and nothing runs on pages you do not fill.
- **Generated data is for testing.** PII Safe mode is on by default. Do not use generated data for real applications, purchases, or identity claims.

Full policy: [PRIVACY.md](PRIVACY.md).

## How it works

```mermaid
flowchart LR
    A["Toolbar icon, shortcut<br/>or context menu"] --> B["Service worker<br/>scripts/background.js"]
    B -->|"fill · fill_field · undo"| C["Content script, injected on demand<br/>scripts/content.js"]
    S[("chrome.storage.local<br/>settings and profiles")] --> C
    C --> D["Field detection<br/>scripts/field-detect.js"]
    D --> E["Generator<br/>generator.js · locale-data.js · id-rules.js"]
    E --> F["setNativeValue<br/>writes the value and fires events"]
```

The design is described in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Development

**Requirements:** Node.js 20 or newer. The extension itself has no build step and no runtime dependencies. npm is used only for development tools: the Tailwind CLI that builds the settings page CSS, and the test runner.

```bash
npm ci
npm test              # every check, including the browser tests (needs Chromium)
npm run test:quick    # every check except the browser tests
npm run check         # syntax check of every JavaScript file
npm run verify        # data checks: ID vectors, map integrity, 300 people per country, translations
npm run build         # dist/fillhub-<version>.zip for the Chrome Web Store
npm run build:css     # regenerate options/options.css after UI changes
```

The browser tests use Chromium from `CHROME_BIN`, from `PLAYWRIGHT_BROWSERS_PATH`, or from the default Playwright cache. Without a browser they are skipped.

<details>
<summary><b>Project layout</b></summary>

```
FillHub/
├── extension/           The extension itself; this folder is what gets packaged
│   ├── manifest.json    Manifest V3: name, permissions, shortcuts
│   ├── _locales/        Localized name, description, shortcut and menu texts (15 languages)
│   ├── scripts/         Service worker, content scripts, generator, detection, data
│   ├── options/         Settings page: HTML, JavaScript, translations, Tailwind source and output
│   └── icons/           Toolbar and store icons (vector source: logo.svg)
├── tests/               Unit tests (tests/unit) and browser tests (tests/e2e)
├── tools/               Syntax check, data verification, zip build, store image generator
├── store/               Chrome Web Store listing text, privacy text, and store images
├── docs/                Architecture, FAQ, translation guide, third-party notices, README images
├── .github/             CI and release workflows, templates, contributing guide, code of conduct, security policy
├── README.md            English README (README.tr.md is the Turkish one)
├── CHANGELOG.md         Release history
├── PRIVACY.md           Privacy policy
├── LICENSE              MIT license
├── AGENTS.md            Notes for AI coding agents working on this repository
└── package.json         Development tools (npm); the extension itself has no dependencies
```

</details>

## Documentation

- [FAQ](docs/FAQ.md): common questions, including captchas, PII Safe, and consent boxes.
- [Architecture](docs/ARCHITECTURE.md): how the pieces fit together.
- [Translating](docs/TRANSLATING.md): how to improve or add translations.

## Contributing and security

- Contributions are welcome. Start with [CONTRIBUTING.md](.github/CONTRIBUTING.md) and follow the [Code of Conduct](.github/CODE_OF_CONDUCT.md).
- Report security problems privately, through the **Security** tab (*Report a vulnerability*). See [SECURITY.md](.github/SECURITY.md).

## Support

FillHub is free and open source. If it saves you time, you can support its development on [GitHub Sponsors](https://github.com/sponsors/kilicberkay). Support is never required.

## License

[MIT](LICENSE) © 2025-2026 Berkay Kılıç. Third-party notices, including the Geist font (SIL OFL 1.1), are in [THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md).
