#!/usr/bin/env python3
"""Builds listing assets from REAL captures: 5:3 card thumbnail (three genuine phone screens on a
warm backdrop), WebP gallery conversions and the demo poster from an actual video frame."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

cap, dest = Path(sys.argv[1]), Path(sys.argv[2])
(dest / "gallery").mkdir(parents=True, exist_ok=True)

ORDER = ["01-opening", "02-builder-memories", "03-lights-on", "04-banner", "05-cake-cut", "06-wish", "07-memories", "08-letter", "09-finale"]
for name in ORDER:
    Image.open(cap / "gallery" / f"{name}.png").convert("RGB").save(dest / "gallery" / f"{name}.webp", "WEBP", quality=86, method=6)

# Thumbnail 1500x900
W, H = 1500, 900
bg = Image.new("RGB", (W, H))
d = ImageDraw.Draw(bg)
for y in range(H):
    k = y / H
    d.line([(0, y), (W, y)], fill=(int(255 - 6 * k), int(236 - 20 * k), int(228 + 6 * k)))
glow = Image.new("L", (W, H), 0)
ImageDraw.Draw(glow).ellipse([380, 80, 1120, 820], fill=150)
glow = glow.filter(ImageFilter.GaussianBlur(120))
bg = Image.composite(Image.new("RGB", (W, H), (255, 214, 226)), bg, glow)

def phone(name, h, angle):
    shot = Image.open(cap / "gallery" / f"{name}.png").convert("RGB")
    w = int(h * shot.width / shot.height)
    shot = shot.resize((w, h), Image.LANCZOS)
    pad = 14
    frame = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    m = Image.new("L", frame.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, frame.width - 1, frame.height - 1], radius=46, fill=255)
    frame.paste(Image.new("RGBA", frame.size, (255, 255, 255, 255)), (0, 0), m)
    sm = Image.new("L", (w, h), 0)
    ImageDraw.Draw(sm).rounded_rectangle([0, 0, w - 1, h - 1], radius=34, fill=255)
    frame.paste(shot, (pad, pad), sm)
    return frame.rotate(angle, resample=Image.BICUBIC, expand=True)

def place(img, cx, cy):
    M = 60
    alpha = Image.new("L", (img.width + 2 * M, img.height + 2 * M), 0)
    alpha.paste(img.split()[3].point(lambda a: int(a * 0.30)), (M, M))
    alpha = alpha.filter(ImageFilter.GaussianBlur(24))
    shadow = Image.new("RGBA", alpha.size, (120, 40, 80, 0))
    shadow.putalpha(alpha)
    x, y = int(cx - img.width / 2), int(cy - img.height / 2)
    bg.paste(shadow, (x - M + 6, y - M + 24), shadow)
    bg.paste(img, (x, y), img)

place(phone("03-lights-on", 640, 8), 400, 480)
place(phone("05-cake-cut", 640, -8), 1100, 480)
place(phone("04-banner", 720, 0), 750, 440)
bg.save(dest / "thumbnail.webp", "WEBP", quality=88, method=6)

poster = Image.open(cap / "video" / "poster.png").convert("RGB")
poster.save(dest / "demo-poster.webp", "WEBP", quality=88, method=6)
print("ok", bg.size, poster.size)
