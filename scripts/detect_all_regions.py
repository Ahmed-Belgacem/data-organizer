#!/usr/bin/env python3
"""Find uniform 'fill' rectangles in a region, including dark/pink/brown, with mean RGB."""
import sys
import colorsys
from collections import deque, Counter
from PIL import Image

path = sys.argv[1]
y_lo = int(sys.argv[2]) if len(sys.argv) > 2 else 0
y_hi = int(sys.argv[3]) if len(sys.argv) > 3 else 200
min_area = int(sys.argv[4]) if len(sys.argv) > 4 else 200

im = Image.open(path).convert("RGB")
W, H = im.size
px = im.load()
y_hi = min(y_hi, H)


def is_white(r, g, b, t=210):
    return r > t and g > t and b > t


def fillish(x, y):
    r, g, b = px[x, y]
    if is_white(r, g, b):
        return False
    # require 3x3 neighbourhood to be similar (suppress thin text strokes)
    for dy in (-2, 0, 2):
        for dx in (-2, 0, 2):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H:
                r2, g2, b2 = px[nx, ny]
                if abs(r - r2) + abs(g - g2) + abs(b - b2) > 90:
                    return False
    return True


mask = [[False] * W for _ in range(H)]
for y in range(y_lo, y_hi):
    for x in range(W):
        mask[y][x] = fillish(x, y)

seen = [[False] * W for _ in range(H)]
regions = []
for y in range(y_lo, y_hi):
    for x in range(W):
        if not mask[y][x] or seen[y][x]:
            continue
        q = deque([(x, y)])
        seen[y][x] = True
        xs = [x]
        ys = [y]
        mode = Counter()
        while q:
            cx, cy = q.popleft()
            mode[px[cx, cy]] += 1
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < W and y_lo <= ny < y_hi and not seen[ny][nx] and mask[ny][nx]:
                    seen[ny][nx] = True
                    q.append((nx, ny))
                    xs.append(nx)
                    ys.append(ny)
        if sum(mode.values()) >= min_area:
            dom = mode.most_common(1)[0][0]
            regions.append((min(xs), min(ys), max(xs), max(ys), dom, sum(mode.values())))

regions.sort(key=lambda r: (r[1], r[0]))


def name(r, g, b):
    mx, mn = max(r, g, b), min(r, g, b)
    if mx < 90:
        return "BLACK"
    if mx - mn < 30:
        return "GRAY"
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    deg = h * 360
    if deg < 18 or deg >= 340:
        return "RED" if (r > 150 and b < 150) else "PINK"
    if deg < 42:
        return "BROWN" if v < 0.8 else "ORANGE"
    if deg < 70:
        return "YELLOW"
    if deg < 165:
        return "GREEN"
    if deg < 255:
        return "BLUE"
    return "PURPLE"


print(f"regions in y[{y_lo},{y_hi}) min_area={min_area}  (dominant color):")
for x0, y0, x1, y1, (r, g, b), n in regions:
    print(f"  {name(r,g,b):>7} dom_rgb({r:>3},{g:>3},{b:>3})  x{x0:>4}..{x1:<4} y{y0:>3}..{y1:<3}  {x1-x0+1:>4}x{y1-y0+1:<4} area={n}")
