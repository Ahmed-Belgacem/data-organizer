#!/usr/bin/env python3
"""Find bounding boxes / clusters for each color class in an image region."""
import sys
from PIL import Image

path = sys.argv[1]
x0 = int(sys.argv[2]) if len(sys.argv) > 2 else 0
y0 = int(sys.argv[3]) if len(sys.argv) > 3 else 0
x1 = int(sys.argv[4]) if len(sys.argv) > 4 else 99999
y1 = int(sys.argv[5]) if len(sys.argv) > 5 else 99999

im = Image.open(path).convert("RGB")
W, H = im.size
px = im.load()
x1 = min(x1, W)
y1 = min(y1, H)


def cls(r, g, b):
    mx, mn = max(r, g, b), min(r, g, b)
    if r > 235 and g > 235 and b > 235:
        return None
    if mx - mn < 40:
        if mx < 110:
            return "BLACK"
        return None
    import colorsys
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if s < 0.25:
        return None
    deg = h * 360
    if deg < 18 or deg >= 335:
        return "RED"
    if deg < 42:
        return "ORANGE"
    if deg < 68:
        return "YELLOW"
    if deg < 165:
        return "GREEN"
    if deg < 255:
        return "BLUE"
    return "PURPLE"


boxes = {}
for y in range(y0, y1):
    for x in range(x0, x1):
        c = cls(*px[x, y])
        if not c:
            continue
        if c not in boxes:
            boxes[c] = [x, y, x, y, 0]
        b = boxes[c]
        b[0] = min(b[0], x)
        b[1] = min(b[1], y)
        b[2] = max(b[2], x)
        b[3] = max(b[3], y)
        b[4] += 1

print("color class bounding boxes (x0,y0,x1,y1,count):")
for c, b in sorted(boxes.items()):
    print(f"  {c:>7}: x{b[0]:>4}..{b[2]:>4}  y{b[1]:>4}..{b[3]:>4}  ({b[2]-b[0]+1}x{b[3]-b[1]+1})  px={b[4]}")

# row & column projections of colored pixels to reveal grid structure
print("\ncolored pixel count per 10px column band (x):")
cols = {}
for y in range(y0, y1):
    for x in range(x0, x1):
        if cls(*px[x, y]):
            cols[x // 10 * 10] = cols.get(x // 10 * 10, 0) + 1
prev = None
run = []
for xx in sorted(cols):
    run.append(f"{xx}:{cols[xx]}")
print("  " + "  ".join(run))
