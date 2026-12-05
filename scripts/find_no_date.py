#!/usr/bin/env python3
import sys
sys.path.insert(0, "scripts")
from parse_final import load_rows, parse, DATE_RE, INV_RE

rows = load_rows(sys.argv[1])
shown = 0
for rn in sorted(rows):
    if rn < 30:
        continue
    line = rows[rn]
    toks = line.split()
    if toks and INV_RE.match(toks[0]) and not any(DATE_RE.match(t) for t in toks):
        print(f"r{rn}: {line!r}")
        for k in range(rn, rn + 3):
            if k in rows and k != rn:
                print(f"   r{k}: {rows[k]!r}")
        shown += 1
        if shown >= 6:
            break
