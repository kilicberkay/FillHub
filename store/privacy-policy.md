# FillHub privacy policy

Last updated: 2026-10-21

FillHub is an open-source Chrome extension that fills web forms with fake data. FillHub does not
collect, transmit, sell, or share any personal data.

- **No data collection.** No analytics, telemetry, crash reports, accounts, or advertising.
- **Local settings only.** Preferences, custom rules, auto-submit exceptions and profiles are stored in
  `chrome.storage.local` in your browser profile. Fixed profile values you enter (first name, last name,
  e-mail, phone and password) are stored there too, without encryption, so do not enter a real password.
  A summary of the last fill (counts of detected field types and flags, never values) is stored the same way. Backup files you export or import are saved
  to and read from your computer only when you choose. None of this leaves your device.
- **Form values.** FillHub reads field labels and names on the page where you start a fill, and writes
  fake values into those fields. It keeps only the previous values needed for Undo, in memory for the
  current page.
- **No network requests.** The extension contains no remote code and makes no requests to any server.
- **Fake data.** Generated personal details are test values. PII Safe mode (on by default) uses
  obvious test values. Generated identity numbers may pass public checksum rules; do not use them for
  any real purpose.

Permissions: `storage` (local settings), `contextMenus` (right-click menu, including Settings), `scripting` (injects the fill scripts only when you start a fill), and `activeTab` (access to the tab you are looking at, granted only when you click the toolbar icon, press a shortcut, or use the context menu, and only for that tab). Optional access to all sites is off by default; it is requested only if you turn on "Fill iframes from other sites", is used only to fill iframes in the tab where you start a fill, and is removed when you turn the setting off.

Full policy with contact information: https://github.com/kilicberkay/FillHub/blob/main/PRIVACY.md
