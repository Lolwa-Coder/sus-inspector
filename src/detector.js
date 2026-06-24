/*
 * detector.js — runs in the PAGE (MAIN) world at document_start, BEFORE the
 * site's own scripts, so it can instrument suspicious browser APIs. Every time
 * the page touches one, we post a finding to the content script. We always call
 * the original implementation and wrap everything in try/catch, so instrumenting
 * never breaks the page.
 */
(function () {
  if (window.__susInspector) return;
  window.__susInspector = true;

  function report(category, label, severity, detail) {
    try {
      window.postMessage(
        { source: "sus-inspector", category, label, severity, detail: detail || "" },
        "*"
      );
    } catch (e) {}
  }
  // wrap a method on an object, calling cb(args) before the original
  function wrap(obj, name, cb) {
    try {
      const orig = obj[name];
      if (typeof orig !== "function") return;
      obj[name] = function (...args) {
        try {
          cb.apply(this, args);
        } catch (e) {}
        return orig.apply(this, args);
      };
    } catch (e) {}
  }
  // --- hardware / permissions ------------------------------------------------
  try {
    const geo = navigator.geolocation;
    if (geo) {
      wrap(geo, "getCurrentPosition", () => report("hardware", "Requested your geolocation", "high"));
      wrap(geo, "watchPosition", () => report("hardware", "Watching your geolocation", "high"));
    }
  } catch (e) {}

  try {
    const md = navigator.mediaDevices;
    if (md) {
      wrap(md, "getUserMedia", (c) =>
        report("hardware", "Requested camera / microphone", "high", Object.keys(c || {}).join(","))
      );
    }
  } catch (e) {}

  try {
    if (window.Notification) {
      wrap(Notification, "requestPermission", () =>
        report("permission", "Requested notification permission", "low")
      );
    }
  } catch (e) {}

  // --- clipboard -------------------------------------------------------------
  try {
    const cb = navigator.clipboard;
    if (cb) {
      wrap(cb, "readText", () => report("clipboard", "Read your clipboard", "high"));
      wrap(cb, "read", () => report("clipboard", "Read your clipboard", "high"));
      wrap(cb, "writeText", () => report("clipboard", "Wrote to your clipboard", "medium"));
      wrap(cb, "write", () => report("clipboard", "Wrote to your clipboard", "medium"));
    }
  } catch (e) {}

  // --- fingerprinting --------------------------------------------------------
  try {
    wrap(HTMLCanvasElement.prototype, "toDataURL", function () {
      report("fingerprint", "Canvas read-back (toDataURL) — fingerprinting", "medium",
        this.width + "x" + this.height);
    });
    wrap(CanvasRenderingContext2D.prototype, "getImageData", () =>
      report("fingerprint", "Canvas pixels read (getImageData)", "medium")
    );
  } catch (e) {}

  try {
    const probe = function (p) {
      if (p === 37445 || p === 37446)
        report("fingerprint", "Read GPU model (WebGL) — fingerprinting", "medium");
    };
    if (window.WebGLRenderingContext)
      wrap(WebGLRenderingContext.prototype, "getParameter", probe);
    if (window.WebGL2RenderingContext)
      wrap(WebGL2RenderingContext.prototype, "getParameter", probe);
  } catch (e) {}

  try {
    ["OfflineAudioContext", "webkitOfflineAudioContext"].forEach((n) => {
      const C = window[n];
      if (!C) return;
      window[n] = new Proxy(C, {
        construct(t, a) {
          report("fingerprint", "Audio fingerprinting (OfflineAudioContext)", "medium");
          return new t(...a);
        },
      });
    });
  } catch (e) {}

  // --- network ---------------------------------------------------------------
  try {
    ["RTCPeerConnection", "webkitRTCPeerConnection"].forEach((n) => {
      const C = window[n];
      if (!C) return;
      window[n] = new Proxy(C, {
        construct(t, a) {
          report("network", "Opened WebRTC (can leak your local IP)", "medium");
          return new t(...a);
        },
      });
      try {
        window[n].prototype = C.prototype;
      } catch (e) {}
    });
  } catch (e) {}

  try {
    wrap(navigator, "sendBeacon", function (url) {
      try {
        const host = new URL(url, location.href).hostname;
        report("network", "Sent a tracking beacon → " + host, "medium");
      } catch (e) {}
    });
  } catch (e) {}

  // --- storage ---------------------------------------------------------------
  try {
    const d = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
    if (d && d.set) {
      Object.defineProperty(document, "cookie", {
        configurable: true,
        get() {
          return d.get.call(document);
        },
        set(v) {
          report("storage", "Set a cookie", "low", String(v).split("=")[0]);
          return d.set.call(document, v);
        },
      });
    }
  } catch (e) {}

  try {
    wrap(Storage.prototype, "setItem", (k) =>
      report("storage", "Wrote to localStorage", "low", String(k))
    );
  } catch (e) {}

  // --- dynamic code ----------------------------------------------------------
  try {
    const e0 = window.eval;
    window.eval = function (s) {
      report("code", "Used eval() to run dynamic code", "medium");
      return e0(s);
    };
  } catch (e) {}
  try {
    wrap(document, "write", () => report("code", "Used document.write()", "low"));
  } catch (e) {}

  // --- input monitoring / keylogging -----------------------------------------
  try {
    const ael = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, fn, opts) {
      try {
        if (type === "keydown" || type === "keyup" || type === "keypress") {
          if (this && this.tagName === "INPUT" && this.type === "password")
            report("input", "Key listener on a PASSWORD field — possible keylogger", "high");
          else if (this === document || this === window || this === document.body)
            report("input", "Global keystroke listener", "low");
        } else if (type === "paste" || type === "copy") {
          report("clipboard", "Listens for copy/paste events", "low");
        }
      } catch (e) {}
      return ael.call(this, type, fn, opts);
    };
  } catch (e) {}

  report("info", "Sus Inspector active on " + location.hostname, "info");
})();
