#!/usr/bin/env python3
"""Draws four synthetic, clearly illustrative 'memory' images for the demo payload.
They are not photographs of real people; customers replace them with their own photos."""
import math, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

out = Path(sys.argv[1] if len(sys.argv) > 1 else "public/demo/photos")
out.mkdir(parents=True, exist_ok=True)
S = 800
random.seed(7)

def grad(top, bottom):
    im = Image.new("RGB", (S, S))
    d = ImageDraw.Draw(im)
    for y in range(S):
        k = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * k) for i in range(3)))
    return im

def sunset():
    im = grad((255, 176, 140), (126, 84, 160)); d = ImageDraw.Draw(im)
    d.ellipse([300, 330, 500, 530], fill=(255, 220, 150))
    d.rectangle([0, 470, S, S], fill=(70, 90, 150))
    for i in range(14):
        y = 490 + i * 22; d.line([(140 + i * 9, y), (660 - i * 9, y)], fill=(255, 205, 160), width=3)
    d.polygon([(0, 470), (180, 380), (330, 470)], fill=(90, 70, 120)); d.polygon([(480, 470), (680, 360), (S, 470)], fill=(80, 60, 110))
    return im

def picnic():
    im = grad((190, 230, 255), (150, 210, 150)); d = ImageDraw.Draw(im)
    d.rectangle([0, 430, S, S], fill=(132, 196, 120))
    for x in range(160, 640, 40):
        for y in range(470, 720, 40):
            if (x // 40 + y // 40) % 2: d.rectangle([x, y, x + 40, y + 40], fill=(232, 110, 130))
            else: d.rectangle([x, y, x + 40, y + 40], fill=(255, 245, 240))
    d.ellipse([250, 520, 350, 600], fill=(255, 200, 80)); d.ellipse([430, 540, 520, 610], fill=(220, 80, 90))
    d.ellipse([600, 90, 700, 190], fill=(255, 240, 170))
    for cx in (120, 300, 560): d.ellipse([cx, 150, cx + 140, 210], fill=(255, 255, 255))
    return im

def city():
    im = grad((40, 30, 80), (150, 80, 140)); d = ImageDraw.Draw(im)
    for i in range(60):
        x, y = random.randrange(S), random.randrange(330); d.ellipse([x, y, x + 3, y + 3], fill=(255, 255, 230))
    x = 0
    while x < S:
        w = random.randint(60, 120); h = random.randint(180, 420)
        d.rectangle([x, S - h, x + w, S], fill=(35, 28, 60))
        for wy in range(S - h + 20, S - 20, 34):
            for wx in range(x + 12, x + w - 14, 26):
                if random.random() < 0.55: d.rectangle([wx, wy, wx + 12, wy + 16], fill=(255, 214, 120))
        x += w + 8
    return im

def mountains():
    im = grad((255, 214, 196), (255, 240, 225)); d = ImageDraw.Draw(im)
    d.ellipse([520, 120, 640, 240], fill=(255, 170, 120))
    d.polygon([(0, 620), (260, 260), (520, 620)], fill=(170, 130, 180)); d.polygon([(300, 620), (560, 300), (S, 620)], fill=(140, 110, 170))
    d.polygon([(230, 300), (260, 260), (295, 305)], fill=(255, 255, 255)); d.polygon([(530, 335), (560, 300), (590, 340)], fill=(255, 255, 255))
    d.rectangle([0, 600, S, S], fill=(120, 170, 140))
    for i in range(30):
        x = random.randrange(S); y = random.randrange(630, S); d.ellipse([x, y, x + 10, y + 10], fill=(255, 210, 230))
    return im

for name, fn in (("01-sunset", sunset), ("02-picnic", picnic), ("03-city-lights", city), ("04-hilltop", mountains)):
    im = fn().filter(ImageFilter.GaussianBlur(1.2))
    im.save(out / f"{name}.webp", "WEBP", quality=82)
    print(name)
