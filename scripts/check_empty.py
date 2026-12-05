#!/usr/bin/env python3
import sys
sys.path.insert(0, "scripts")
from parse_final import load_rows, parse, parse_date

rows = load_rows(sys.argv[1])
clients = parse(rows)
n = 0
per = {}
for c in clients:
    for inv in c["invoices"]:
        if not parse_date(inv["echeance"]):
            n += 1
            per[c["name"]] = per.get(c["name"], 0) + 1
print("invoices with no echeance:", n)
for k, v in sorted(per.items(), key=lambda x: -x[1])[:15]:
    print(f"   {v:>4}  {k}")
