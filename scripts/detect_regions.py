#!/usr/bin/env python3
"""Detect solid color regions (connected components) in an image."""
import sys
from collections import deque
from PIL import Image

path = sys.argv[1]
min_area = int(sys.argv[2]) if len(sys.argv) > 2 else 60
im = Image.open(path).convert("RGB")
W, H = im.size
px = im.load()


def cls(r, g, b):
    mx, mn = max(r, g, b), min(r, g, b)
    if r > 235 and g > 235 and b > 235:
        return None
    if mx - mn < 45:
        return None
    import colorsys
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if s < 0.3 or v < 0.25:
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


label = [[cls(*px[x, y]) for x in range(W)] for y in range(H)]
seen = [[False] * W for _ in range(H)]
regions = []
for y in range(H):
    for x in range(W):
        if label[y][x] is None or seen[y][x]:
            continue
        c = label[y][x]
        q = deque([(x, y)])
        seen[y][x] = True
        xs = [x]
        ys = [y]
        n = 0
        while q:
            cx, cy = q.popleft()
            n += 1
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < W and 0 <= ny < H and not seen[ny][nx] and label[ny][nx] == c:
                    seen[ny][nx] = True
                    q.append((nx, ny))
                    xs.append(nx)
                    ys.append(ny)
        if n >= min_area:
            regions.append((c, min(xs), min(ys), max(xs), max(ys), n))

regions.sort(key=lambda r: (r[2], r[1]))
print(f"{len(regions)} regions (min_area={min_area}):")
for c, x0, y0, x1, y1, n in regions:
    print(f"  {c:>7}  x{x0:>4}..{x1:<4} y{y0:>3}..{y1:<3}  {x1-x0+1:>4}x{y1-y0+1:<4} area={n}")
