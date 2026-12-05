#!/usr/bin/env python3
"""Per-color x/y distribution of colored pixels, to reveal colored columns."""
import sys
from PIL import Image

path = sys.argv[1]
y_lo = int(sys.argv[2]) if len(sys.argv) > 2 else 0
im = Image.open(path).convert("RGB")
W, H = im.size
px = im.load()


def cls(r, g, b):
    mx, mn = max(r, g, b), min(r, g, b)
    if r > 235 and g > 235 and b > 235:
        return None
    if mx < 60:
        return "BLACK"
    if mx - mn < 45:
        return None
    import colorsys
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if s < 0.35 or v < 0.25:
        return None
    deg = h * 360
    if deg < 15 or deg >= 340:
        return "RED"
    if deg < 40:
        return "ORANGE"
    if deg < 67:
        return "YELLOW"
    if deg < 160:
        return "GREEN"
    if deg < 250:
        return "BLUE"
    return "PURPLE"


counts = {}
for y in range(y_lo, H):
    for x in range(W):
        c = cls(*px[x, y])
        if c:
            counts.setdefault(c, {}).setdefault(x // 8 * 8, 0)
            counts[c][x // 8 * 8] += 1

for c in sorted(counts, key=lambda k: -sum(counts[k].values())):
    total = sum(counts[c].values())
    bands = counts[c]
    # find contiguous clusters of x-bands with count>5
    xs = sorted(x for x, v in bands.items() if v > 5)
    clusters = []
    if xs:
        start = prev = xs[0]
        for x in xs[1:]:
            if x - prev <= 16:
                prev = x
            else:
                clusters.append((start, prev))
                start = prev = x
        clusters.append((start, prev))
    print(f"{c:>7} total={total:<6} clusters(x>5): " + ", ".join(f"{a}-{b}" for a, b in clusters))
