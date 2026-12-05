#!/usr/bin/env python3
"""Render a coarse ASCII color map of an image so its layout can be read.

Usage: py scripts/map_image.py "<image.png>" [block_px]
"""
import sys
from PIL import Image

path = sys.argv[1]
block = int(sys.argv[2]) if len(sys.argv) > 2 else 10
im = Image.open(path).convert("RGB")
W, H = im.size
px = im.load()


def classify(r, g, b):
    mx, mn = max(r, g, b), min(r, g, b)
    if r > 235 and g > 235 and b > 235:
        return "."
    if mx - mn < 30:
        # grayscale: dark = text
        return "#" if mx < 140 else " "
    # colorful -> hue
    import colorsys
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    deg = h * 360
    if deg < 20 or deg >= 330:
        return "R"  # red
    if deg < 45:
        return "O"  # orange
    if deg < 70:
        return "Y"  # yellow
    if deg < 165:
        return "G"  # green
    if deg < 260:
        return "B"  # blue
    if deg < 330:
        return "P"  # purple/pink
    return "?"


print(f"{path}  {W}x{H}  block={block}")
for by in range(0, H, block):
    line = []
    for bx in range(0, W, block):
        rs = gs = bs = n = 0
        for y in range(by, min(by + block, H)):
            for x in range(bx, min(bx + block, W)):
                r, g, b = px[x, y]
                rs += r
                gs += g
                bs += b
                n += 1
        line.append(classify(rs // n, gs // n, bs // n))
    print("".join(line))
