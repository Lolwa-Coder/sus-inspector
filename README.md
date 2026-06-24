<p align="center"><img src="logo.svg" width="96" alt="Sus Inspector logo" /></p>

<h1 align="center">Sus Inspector</h1>

<p align="center">See what a website is really doing — fingerprinting, trackers, clipboard &amp;
hardware access — live, in one click.</p>

<p align="center">
  <img alt="MIT" src="https://img.shields.io/badge/license-MIT-blue" />
  <img alt="Manifest V3" src="https://img.shields.io/badge/Chrome-MV3-5b6ee1" />
  <img alt="no data collected" src="https://img.shields.io/badge/data%20collected-none-2f8f4e" />
</p>

Shows what suspicious things the current website is doing — fingerprinting, tracking,
clipboard/keylogging, hardware access, and third-party calls — as a live, severity-ranked list.

Everything runs **locally in your browser**. Nothing is sent anywhere — see [PRIVACY.md](PRIVACY.md).

## Load it

1. `chrome://extensions` → enable **Developer mode**
2. **Load unpacked** → select the `sus-inspector` folder
3. Open any site (or `test.html` in this folder) → the 🛡 badge appears bottom-left
4. Click the badge (or the toolbar icon) for the full report

## How it works

```
detector.js   (page/MAIN world, document_start)  instruments suspicious JS APIs
background.js (service worker, webRequest)        logs ALL network requests:
                                                  third-party domains, trackers, pixels
content.js    (isolated world)                    merges both, scores, draws UI,
                                                  drives the toolbar-icon badge
popup.js                                          same report from the toolbar icon
```

The detector wraps each API and **always calls the original**, wrapped in try/catch, so it
never breaks the page. The network logger uses the read-only `webRequest` API (it only
observes — it never blocks or modifies requests).

## Unobtrusive by design
- The primary surface is the **toolbar icon badge** (count + colour) — it never covers the page.
- The on-page 🛡 badge is faded until hover, only appears **when there's something to report**,
  and can be hidden per the popup toggle or the panel's "hide badge" button.
- Tracker-heavy pages don't spam the list: third-party domains collapse into one
  "Contacted N third-party domains" line (full list in its detail).

## What it flags

| Category | Examples | Severity |
|----------|----------|----------|
| Fingerprinting | canvas read-back, WebGL GPU probe, audio fingerprint | medium |
| Hardware | geolocation, camera/mic | high |
| Clipboard | read/write, copy-paste listeners | high / low |
| Input monitoring | key listener on password field, global keystroke listener | high / low |
| Network | third-party domains, tracking beacons, WebRTC IP leak | low / medium |
| Storage | cookies, localStorage writes | low |
| Dynamic code | eval(), document.write() | medium / low |

## Limitations (honest)

- A flag means "this happened," not "this is malicious." Canvas reads, eval, cookies, and
  third-party CDNs have legitimate uses; severity is a heuristic to help you judge.
- The known-tracker list is short and hand-maintained, so some trackers show as plain
  "third-party" rather than "known tracker."
- Findings are per page-load and reset on navigation/reload.

## Roadmap
- [ ] Per-site history + allow/ignore list
- [ ] Export a report
- [ ] Bigger tracker list (e.g. bundled from a public blocklist)
