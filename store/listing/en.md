# Chrome Web Store listing: FillHub (English)

**Name:** FillHub

**Summary (132 characters max):**
Fill web forms with realistic, consistent fake data in 15 languages. Privacy-safe mode, undo, and no data collection.

**Category:** Developer Tools

**Language:** English (default); localized name, summary, and description in 14 more languages

**Single purpose:** Fill the form fields on the current web page with fake test data.

## Description

FillHub fills web forms with realistic, consistent fake test data. Developers and testers can check
sign-up, checkout, and data-entry flows without typing test values by hand and without using real
people's details. Use it as a form filler and fake data generator for QA, demos, and local
development.

Highlights

- 15 languages and 15 country profiles. Names, addresses, phone numbers, company names, and identity
  numbers follow each country's format.
- Consistent person data. One fill creates one person, so the first name, last name, e-mail, the
  "repeat e-mail" field, the username, and the phone number match each other.
- Smart field detection. FillHub combines the label, the field name, autocomplete hints, and the input
  type to identify each field. Labels in other languages are recognised too. For example, a Turkish
  field labelled "Cep telefonu" (mobile phone) receives a phone number, and a field labelled
  "Soyadınız" (your surname) receives a surname.
- PII Safe mode (on by default). Personal identifiers use obvious test values: example.com e-mail
  addresses, placeholder phone numbers, and test identity numbers that are not intended for real use.
- Identity profiles. Use a new random person for every fill, or keep a fixed person. A profile can pin a
  first name, last name, e-mail, phone number, and password, so the same test account can be used on
  every fill.
- Custom rules. Map a CSS selector to a data type when the built-in detection does not recognise a
  field. Rules are edited on the settings page.
- Payment and personal fields. Card number, expiry date, CVV, one-time code, gender, age, and date
  of birth are recognised. Card fields always receive the public test card 4242 4242 4242 4242.
  Generated people are 18 to 70 years old, and an end date is never before its start date.
- Consent checkboxes (terms of use, privacy policy, and KVKK consent under Turkish data protection
  law) are checked. Marketing checkboxes stay unchecked.
- Text fields receive sample sentences in the country's language, shortened to the field's maximum
  length.
- File inputs receive a small generated file that matches the accepted file type.
- Auto-submit (optional, off by default) clicks the actual submit button of the filled form.
  Destructive buttons such as Cancel or Delete are never clicked. Individual sites can be excluded
  from auto-submit.
- Captchas are never clicked or solved. A visible captcha is outlined so that you can complete it
  yourself. In that case, the form is not submitted automatically.
- Chaos mode fills fields with unusual values for fuzz-style testing.
- Undo restores the form to the state it had before the last fill.
- Settings can be backed up to a local JSON file. The diagnostics report for bug reports contains
  counts and basic settings, but no names, field values, or site addresses.
- Works in same-origin iframes and keeps values in sync with JavaScript frameworks. Iframes
  from other sites are filled if you turn on the optional access in the settings.

How to use

1. Open a page with a form.
2. Press Ctrl+Shift+F (Command+Shift+F on macOS), or click the FillHub icon in the toolbar. The form is filled immediately.
3. Press Ctrl+Shift+U (Command+Shift+U on macOS) to undo the fill.
4. Press Ctrl+Shift+Y (Command+Shift+Y on macOS) to fill the form in chaos mode, with unusual values for fuzz tests.

Shortcuts can be changed at chrome://extensions/shortcuts.
To fill a single field, right-click the field and choose "Fill this field".

Privacy

FillHub collects no data and makes no network requests. Settings are stored only in your browser. The
extension sends nothing to the author or to any third party. Privacy policy:
https://github.com/kilicberkay/FillHub/blob/main/PRIVACY.md

Open source

FillHub is free and open source under the MIT license. Source code, issues, and contributions:
https://github.com/kilicberkay/FillHub

Support

FillHub is free. If FillHub is useful in your work, you can support its development on GitHub Sponsors:
https://github.com/sponsors/kilicberkay

Responsible use

FillHub is intended for testing and development. Generated identity numbers can pass public checksum
validation. Do not use generated data for real applications, purchases, or identity verification.

## Permission justifications

- **storage:** saves the user's settings (country, language, PII Safe mode, custom rules, identity
  presets) locally in the browser. Nothing is synced or sent out.
- **contextMenus:** adds "Fill form with fake data", "Fill this field", "Undo fake fill", and "Settings" to the right-click menu. The same items appear when the toolbar icon is right-clicked.
- **scripting:** injects the fill scripts into the page you are filling, only after you start a fill (shortcut, toolbar icon, or menu). No FillHub code runs on pages you do not fill.
- **activeTab:** FillHub reads and fills only the tab the user is looking at, and only after the user
  clicks the toolbar icon, presses a shortcut, or uses the context menu. The permission is
  granted for that tab only, and it ends when the user leaves the tab. FillHub has no host access to
  all sites by default and does not read pages in the background. Content scripts inject into the frames of that tab
  (including forms inside same-origin iframes) only after the user's action.
- **Optional host access (http://*/*, https://*/*):** off by default and never requested at install. Payment and
  sign-up forms are often embedded from another site, and `activeTab` does not cover those iframes. The user can
  turn on "Fill iframes from other sites" in the settings; Chrome then asks for the permission, and turning it off
  removes it. It is used only to fill iframes in the current tab after the user starts a fill.

Remote code: none. The extension ships all its code in the package and makes no network requests.
Data collection: none.

## Screenshots

Captions (in order):

1. A sample sign-up form filled by FillHub in one click.
2. General settings: default country, smart features, PII Safe mode.
3. Profiles: random or fixed identity modes.
4. Custom rules: map CSS selectors to data types.
5. Support section with the GitHub Sponsors link.

## Assets

- Icon: `store/assets/store-icon-128.png`
- Small promo tile: `store/assets/promo/<locale>/promo-small-440x280.png`
- Marquee: `store/assets/promo/<locale>/promo-marquee-1400x560.png`
- GitHub social preview: `store/assets/social-preview-1280x640.png`
- Screenshots (1280×800): `store/assets/screenshots/en/`
