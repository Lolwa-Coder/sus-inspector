const CAT_LABEL = {
  fingerprint: "Fingerprinting",
  hardware: "Hardware access",
  permission: "Permissions",
  clipboard: "Clipboard",
  input: "Input monitoring",
  network: "Network & trackers",
  storage: "Storage",
  code: "Dynamic code",
};
const SEV = { high: 3, medium: 2, low: 1, info: 0 };

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

// on-page badge toggle (persisted)
const showBadge = document.getElementById("showBadge");
chrome.storage.local.get("si_showBadge", (r) => {
  showBadge.checked = !(r && r.si_showBadge === false);
});
showBadge.onchange = () => {
  chrome.storage.local.set({ si_showBadge: showBadge.checked });
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs && tabs[0])
      chrome.tabs.sendMessage(
        tabs[0].id,
        { type: "setShowBadge", value: showBadge.checked },
        () => chrome.runtime.lastError
      );
  });
};

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs && tabs[0];
  if (!tab || !/^https?:/.test(tab.url || "")) {
    document.getElementById("list").innerHTML =
      '<div class="empty">Open a normal web page to inspect it.</div>';
    return;
  }
  chrome.tabs.sendMessage(tab.id, { type: "getReport" }, (r) => {
    if (chrome.runtime.lastError || !r || !r.ok) {
      document.getElementById("list").innerHTML =
        '<div class="empty">Reload this tab after installing, then reopen.</div>';
      return;
    }
    document.getElementById("host").textContent = r.host;
    const s = r.summary;
    document.getElementById("tally").innerHTML =
      `<b class="h">${s.high} high</b> · <b class="m">${s.medium} medium</b> · <b class="l">${s.low} low</b>`;

    const cats = {};
    r.items.forEach((f) => (cats[f.category] = cats[f.category] || []).push(f));
    const order = Object.keys(cats).sort(
      (a, b) =>
        Math.max(...cats[b].map((f) => SEV[f.severity])) -
        Math.max(...cats[a].map((f) => SEV[f.severity]))
    );
    let html = "";
    if (!order.length) {
      html = '<div class="empty">Nothing suspicious detected yet.</div>';
    } else {
      order.forEach((cat) => {
        html += `<div class="cat">${CAT_LABEL[cat] || cat}</div>`;
        cats[cat]
          .sort((a, b) => SEV[b.severity] - SEV[a.severity])
          .forEach((f) => {
            html +=
              `<div class="item ${f.severity}"><span class="dot"></span><span>` +
              esc(f.label) +
              (f.count > 1 ? ` <b class="x">×${f.count}</b>` : "") +
              (f.detail ? `<span class="detail">${esc(f.detail)}</span>` : "") +
              `</span></div>`;
          });
      });
    }
    document.getElementById("list").innerHTML = html;
  });
});
