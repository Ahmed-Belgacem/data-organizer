#!/usr/bin/env python3
"""Analyze a screenshot: find distinct fill colors and their regions.

Usage: py scripts/analyze_image.py "<image.png>"
"""
import sys
from collections import Counter
from PIL import Image

path = sys.argv[1]
im = Image.open(path).convert("RGB")
W, H = im.size
print(f"image: {path}")
print(f"size: {W} x {H}")

px = im.load()


def is_grayish(r, g, b, tol=25):
    return abs(r - g) < tol and abs(g - b) < tol and abs(r - b) < tol


# histogram of "colorful" pixels (exclude near-white and near-gray/black)
buckets = Counter()
for y in range(H):
    for x in range(W):
        r, g, b = px[x, y]
        if r > 235 and g > 235 and b > 235:
            continue
        if is_grayish(r, g, b):
            continue
        # quantize to reduce noise
        buckets[(r // 24 * 24, g // 24 * 24, b // 24 * 24)] += 1

print("\ntop colorful buckets (r,g,b) -> count:")
for (r, g, b), c in buckets.most_common(30):
    # crude name
    name = ""
    mx, mn = max(r, g, b), min(r, g, b)
    if r > 180 and g < 120 and b < 120:
        name = "RED"
    elif r > 200 and g > 200 and b < 140:
        name = "YELLOW"
    elif r > 200 and 100 < g < 200 and b < 120:
        name = "ORANGE"
    elif g > 150 and r < 160 and b < 160:
        name = "GREEN"
    elif b > 150 and r < 160:
        name = "BLUE"
    elif r > 200 and g < 190 and b > 150:
        name = "PINK"
    elif r > 120 and b > 150 and g < 130:
        name = "PURPLE"
    elif 100 < r < 190 and 60 < g < 150 and b < 110:
        name = "BROWN"
    print(f"  ({r:>3},{g:>3},{b:>3}) {c:>8}  {name}")
