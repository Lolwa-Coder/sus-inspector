# Privacy Policy — Sus Inspector

**Last updated: 2026-06-11**

Sus Inspector is built to *protect* your privacy, so it collects none of it.

## What data we collect
**None.** Sus Inspector does not collect, store, transmit, or sell any personal
data or browsing activity.

## How it works
- All analysis happens **locally in your browser**. The extension observes which
  browser APIs and network requests the page you are viewing uses, and shows you a
  summary.
- This information is held **in memory for the current tab only** and is discarded
  when you navigate away or close the tab.
- The only thing saved to disk is a single setting — whether the on-page badge is
  shown — stored via `chrome.storage.local` on your own device.
- **Nothing is ever sent to any server.** The extension makes no network requests
  of its own.

## Permissions
- `webRequest` + host access (`<all_urls>`) — to *observe* (never block or modify)
  the requests a page makes, so it can report third-party domains and trackers.
- `tabs` / `activeTab` — to show the report for the current tab.
- `storage` — to remember the on-page-badge on/off setting.

## Contact
Questions: open an issue at the project's GitHub repository.
