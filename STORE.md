# Chrome Web Store listing — Sus Inspector

Copy/paste fields for the Developer Dashboard, plus the submission checklist.

## Name
Sus Inspector

## Summary (max 132 chars)
See what a website is really doing — fingerprinting, trackers, clipboard & hardware access — live, in one click. 100% local.

## Category
Developer Tools  (alt: Privacy & Security)

## Description
Ever wonder what a website is doing behind your back? Sus Inspector watches the page
in real time and shows you the suspicious stuff:

• Fingerprinting — canvas read-back, WebGL GPU probes, audio fingerprinting
• Hardware access — geolocation, camera & microphone requests
• Clipboard — reads/writes and copy-paste snooping
• Input monitoring — key listeners, flagged hard when on password fields
• Network & trackers — third-party domains, known trackers, tracking beacons, WebRTC IP leaks
• Storage & dynamic code — cookies, localStorage, eval()

Findings are grouped and ranked by severity. The count shows right on the toolbar icon,
and an optional on-page badge gives you the full breakdown in one click.

100% local — Sus Inspector never collects, stores, or sends your data anywhere. It only
*observes*; it never blocks or changes what a site does.

## Single purpose
Inform the user about potentially privacy-invasive behaviours performed by the website
they are currently viewing.

## Permission justifications
- webRequest: to observe (read-only) the network requests the current page makes, so it
  can report third-party domains, known trackers, and tracking pixels. It never blocks or
  modifies requests.
- host permission <all_urls>: the tool must work on whatever site the user is viewing.
- activeTab / tabs: to associate findings with, and display the report for, the current tab.
- storage: to remember a single UI preference (on-page badge on/off).

## Data usage declaration
- Does it collect user data? No.
- Sold to third parties? No.  Used for unrelated purposes? No.
- All processing is local and ephemeral (per page-load, in memory).

## Privacy policy URL
https://github.com/Lolwa-Coder/sus-inspector/blob/main/PRIVACY.md

---

## Submission checklist (manual — needs your developer account)
1. One-time: register a Chrome Web Store developer account ($5) at
   https://chrome.google.com/webstore/devconsole
2. Build the upload package:  `python ../make_store_zip.py`  → `sus-inspector.zip`
   (or zip the folder excluding make_icons.py / test.html / *.md / .git)
3. Dashboard → New item → upload `sus-inspector.zip`
4. Paste the fields above; set category and language.
5. Upload screenshots: 1280×800 PNG (use the panel on test.html / a news site). Min 1, up to 5.
6. Add the 128px icon (icons/icon128.png) — auto-read from manifest, but a 440×280 promo
   tile helps.
7. Privacy tab: declare "no data collected", paste the privacy policy URL.
8. Submit for review (typically a few days).
