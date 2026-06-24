/*
 * content.js — isolated world. Merges findings from two sources:
 *   - detector.js  (page JS behaviours, via window.postMessage)
 *   - background.js (network requests, via chrome runtime messages)
 * Dedupes + scores them, drives the toolbar badge (least intrusive), and draws a
 * subtle, opt-out on-page badge + panel. Third-party domains are collapsed into
 * one line so tracker-heavy sites don't spam the panel.
 */
(function () {
  const SEV = { high: 3, medium: 2, low: 1, info: 0 };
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

  const findings = new Map(); // key -> {category,label,severity,count,detail}
  const thirdparty = new Map(); // host -> finding (collapsed at render)
  let open = false;
  let showBadge = true;

  chrome.storage.local.get("si_showBadge", (r) => {
    if (r && r.si_showBadge === false) showBadge = false;
    render();
  });

  // page-JS behaviours
  window.addEventListener("message", (ev) => {
    const m = ev.data;
    if (!m || m.source !== "sus-inspector") return;
    add(m);
    render();
  });

  // network findings (live + backfill for requests before we attached)
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg) return;
    if (msg.type === "netFinding") {
      add(msg.finding);
      render();
    } else if (msg.type === "getReport") {
      sendResponse({ ok: true, host: location.hostname, summary: summary(), items: items() });
    } else if (msg.type === "togglePanel") {
      open = !open;
      render();
      sendResponse({ ok: true, open });
    } else if (msg.type === "setShowBadge") {
      showBadge = !!msg.value;
      chrome.storage.local.set({ si_showBadge: showBadge });
      render();
      sendResponse({ ok: true, showBadge });
    }
    return true;
  });
  chrome.runtime.sendMessage({ type: "getNet" }, (resp) => {
    if (chrome.runtime.lastError || !resp) return;
    (resp.findings || []).forEach(add);
    render();
  });

  function add(m) {
    if (m.kind === "thirdparty") {
      if (!thirdparty.has(m.host)) thirdparty.set(m.host, m);
      return;
    }
    const key = m.category + "|" + m.label;
    const f = findings.get(key);
    if (f) {
      f.count++;
      if (m.detail && f.detail.indexOf(m.detail) === -1)
        f.detail = (f.detail ? f.detail + ", " : "") + m.detail;
    } else if (m.category !== "info") {
      findings.set(key, {
        category: m.category,
        label: m.label,
        severity: m.severity,
        count: 1,
        detail: m.detail || "",
      });
    }
  }

  // all displayable findings, with third-parties collapsed into one summary line
  function items() {
    const arr = [...findings.values()];
    if (thirdparty.size) {
      const hosts = [...thirdparty.keys()];
      arr.push({
        category: "network",
        label: "Contacted " + hosts.length + " third-party domain" + (hosts.length > 1 ? "s" : ""),
        severity: "low",
        count: hosts.length,
        detail: hosts.slice(0, 14).join(", ") + (hosts.length > 14 ? " …" : ""),
      });
    }
    return arr;
  }

  function summary() {
    let worst = 0, high = 0, medium = 0, low = 0;
    items().forEach((f) => {
      const s = SEV[f.severity] || 0;
      worst = Math.max(worst, s);
      if (s === 3) high++;
      else if (s === 2) medium++;
      else if (s === 1) low++;
    });
    return { worst, high, medium, low, total: high + medium + low };
  }

  // --- UI ---------------------------------------------------------------------
  let lastStats = "";
  function render() {
    const s = summary();
    // drive the toolbar badge (always, even when the on-page badge is hidden)
    const stat = s.total + "/" + s.worst;
    if (stat !== lastStats) {
      lastStats = stat;
      chrome.runtime.sendMessage({ type: "stats", count: s.total, worst: s.worst }, () =>
        chrome.runtime.lastError
      );
    }

    if (!document.body) return setTimeout(render, 200);
    let root = document.getElementById("sus-inspector-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "sus-inspector-root";
      document.body.appendChild(root);
    }

    // unobtrusive: no on-page badge unless enabled AND there's something to show
    if (!showBadge || s.total === 0) {
      root.innerHTML = "";
      return;
    }

    const sevClass = s.worst === 3 ? "si-high" : s.worst === 2 ? "si-med" : "si-low";
    let html =
      `<button id="si-badge" class="si-badge ${sevClass}" title="Sus Inspector — click for details">` +
      `🛡 <span class="si-count">${s.total}</span></button>`;

    if (open) {
      const cats = {};
      items().forEach((f) => (cats[f.category] = cats[f.category] || []).push(f));
      const order = Object.keys(cats).sort(
        (a, b) =>
          Math.max(...cats[b].map((f) => SEV[f.severity])) -
          Math.max(...cats[a].map((f) => SEV[f.severity]))
      );
      let body = order
        .map((cat) => {
          const list = cats[cat]
            .sort((a, b) => SEV[b.severity] - SEV[a.severity])
            .map(
              (f) =>
                `<div class="si-item si-${f.severity}"><span class="si-dot"></span>` +
                `<span class="si-label">${esc(f.label)}` +
                (f.count > 1 ? ` <b class="si-x">×${f.count}</b>` : "") +
                (f.detail ? `<span class="si-detail">${esc(f.detail)}</span>` : "") +
                `</span></div>`
            )
            .join("");
          return `<div class="si-cat">${CAT_LABEL[cat] || cat}</div>${list}`;
        })
        .join("");
      html +=
        `<div class="si-panel ${sevClass}">` +
        `<div class="si-head">🛡 Sus Inspector <span class="si-host">${esc(location.hostname)}</span>` +
        `<button id="si-close" class="si-close" title="close">×</button></div>` +
        `<div class="si-tally">${s.high} high · ${s.medium} medium · ${s.low} low` +
        `<button id="si-hide" class="si-hide" title="Hide on-page badge (use the toolbar icon)">hide badge</button></div>` +
        `<div class="si-body">${body}</div></div>`;
    }
    root.innerHTML = html;

    const badge = root.querySelector("#si-badge");
    if (badge) badge.onclick = () => ((open = !open), render());
    const close = root.querySelector("#si-close");
    if (close) close.onclick = () => ((open = false), render());
    const hide = root.querySelector("#si-hide");
    if (hide)
      hide.onclick = () => {
        showBadge = false;
        open = false;
        chrome.storage.local.set({ si_showBadge: false });
        render();
      };
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  render();
})();
