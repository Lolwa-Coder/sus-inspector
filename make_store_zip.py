"""Build the Chrome Web Store upload package: only the runtime files."""
import zipfile, os

FILES = [
    "manifest.json",
    "popup.html",
    "popup.js",
    "src/detector.js",
    "src/background.js",
    "src/content.js",
    "src/panel.css",
    "icons/icon16.png",
    "icons/icon32.png",
    "icons/icon48.png",
    "icons/icon128.png",
]

out = "sus-inspector.zip"
if os.path.exists(out):
    os.remove(out)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in FILES:
        if not os.path.exists(f):
            raise SystemExit("missing: " + f)
        z.write(f)
print("wrote", out, "with", len(FILES), "files")
