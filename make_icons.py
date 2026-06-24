"""Generate Sus Inspector icons: a shield (indigo gradient) + magnifying glass.
Renders a 512px master, then downscales (LANCZOS) to the Chrome icon sizes."""
from PIL import Image, ImageDraw
import os

W = 512
TOP = (124, 104, 255)   # indigo
BOT = (67, 56, 202)     # deep violet

# vertical gradient
grad = Image.new("RGB", (W, W))
gd = ImageDraw.Draw(grad)
for y in range(W):
    t = y / (W - 1)
    gd.line([(0, y), (W, y)], fill=tuple(int(TOP[i] + (BOT[i] - TOP[i]) * t) for i in range(3)))

# shield silhouette
shield = [(256, 50), (430, 116), (430, 252), (344, 400), (256, 462),
          (168, 400), (82, 252), (82, 116)]
mask = Image.new("L", (W, W), 0)
ImageDraw.Draw(mask).polygon(shield, fill=255)

icon = Image.new("RGBA", (W, W), (0, 0, 0, 0))
icon.paste(grad, (0, 0), mask)

d = ImageDraw.Draw(icon)
# subtle inner border
d.line(shield + [shield[0]], fill=(255, 255, 255, 60), width=8, joint="curve")

# magnifying glass (white)
cx, cy, r, ring = 232, 214, 92, 44
d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255, 255), width=ring)
# handle
hx1, hy1, hx2, hy2 = cx + 60, cy + 60, cx + 132, cy + 132
d.line([(hx1, hy1), (hx2, hy2)], fill=(255, 255, 255, 255), width=46)
for (px, py) in [(hx1, hy1), (hx2, hy2)]:
    d.ellipse([px - 23, py - 23, px + 23, py + 23], fill=(255, 255, 255, 255))

os.makedirs("icons", exist_ok=True)
icon.save("icons/icon512.png")
for s in (128, 48, 32, 16):
    icon.resize((s, s), Image.LANCZOS).save(f"icons/icon{s}.png")
print("wrote", os.listdir("icons"))
