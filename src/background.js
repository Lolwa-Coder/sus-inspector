/*
 * background.js — service worker. Observes ALL network requests per tab via the
 * (read-only) webRequest API, so we also catch non-JS requests: tracking pixels,
 * <script>/<img> tags, fonts, beacons. It flags third-party domains and known
 * trackers, pushes them to the page's content script, and drives the toolbar
 * icon badge (the least-intrusive place to show a count).
 */
const KNOWN_TRACKERS = [
  "google-analytics.com", "googletagmanager.com", "doubleclick.net",
  "googlesyndication.com", "googleadservices.com", "google.com",
  "facebook.com", "facebook.net", "fbcdn.net", "scorecardresearch.com",
  "hotjar.com", "mixpanel.com", "segment.com", "segment.io", "amplitude.com",
  "criteo.com", "criteo.net", "taboola.com", "outbrain.com", "adnxs.com",
  "adsrvr.org", "quantserve.com", "clarity.ms", "newrelic.com", "nr-data.net",
  "branch.io", "appsflyer.com", "demdex.net", "omtrdc.net", "pinterest.com",
  "snapchat.com", "tiktok.com", "yandex.ru", "bat.bing.com", "ads-twitter.com",
];

const etld1 = (h) => {
  const p = (h || "").split(".");
  return p.length <= 2 ? h : p.slice(-2).join(".");
};
const isTracker = (host) => {
  const d = etld1(host);
  return KNOWN_TRACKERS.some((t) => host === t || host.endsWith("." + t) || d === t);
};

const tabs = {}; // tabId -> { top, hosts:Set, net:[] }
const stState = {}; // tabId -> { count, worst } reported by the content script
const ensure = (id) => (tabs[id] = tabs[id] || { top: null, hosts: new Set(), net: [] });

function setBadge(tabId) {
  const s = stState[tabId] || { count: 0, worst: 0 };
  try {
    chrome.action.setBadgeText({ tabId, text: s.count ? String(s.count) : "" });
    const color =
      s.worst >= 3 ? "#c8372d" : s.worst === 2 ? "#d98324" : s.worst === 1 ? "#4f74c4" : "#2f8f4e";
    chrome.action.setBadgeBackgroundColor({ tabId, color });
  } catch (e) {}
}

chrome.webRequest.onBeforeRequest.addListener(
  (d) => {
    if (d.tabId < 0) return;
    const st = ensure(d.tabId);
    let host;
    try {
      host = new URL(d.url).hostname;
    } catch (e) {
      return;
    }
    if (d.type === "main_frame") {
      // new page in this tab — reset its network state
      st.top = etld1(host);
      st.hosts.clear();
      st.net = [];
      return;
    }
    if (!st.top && d.initiator) {
      try {
        st.top = etld1(new URL(d.initiator).hostname);
      } catch (e) {}
    }
    if (!host || (st.top && etld1(host) === st.top)) return; // first-party
    if (st.hosts.has(host)) return; // already reported this domain
    st.hosts.add(host);

    const tracker = isTracker(host);
    const finding = {
      category: "network",
      kind: tracker ? "tracker" : "thirdparty",
      host,
      label: (tracker ? "Known tracker: " : "Third-party: ") + host,
      severity: tracker ? "medium" : "low",
      detail: d.type,
    };
    st.net.push(finding);
    chrome.tabs.sendMessage(d.tabId, { type: "netFinding", finding }, () => chrome.runtime.lastError);
  },
  { urls: ["<all_urls>"] }
);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab && sender.tab.id;
  if (!msg) return;
  if (msg.type === "getNet") {
    sendResponse({ findings: tabId != null ? ensure(tabId).net : [] });
  } else if (msg.type === "stats" && tabId != null) {
    stState[tabId] = { count: msg.count || 0, worst: msg.worst || 0 };
    setBadge(tabId);
    sendResponse({ ok: true });
  }
  return true;
});

chrome.tabs.onRemoved.addListener((id) => {
  delete tabs[id];
  delete stState[id];
});
