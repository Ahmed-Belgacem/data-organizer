#!/usr/bin/env python3
"""Calibrate Feuil1 fixed-width boundaries by aligning with Feuil2 cells (same rows)."""
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

path = sys.argv[1]


def load(zf, target, shared, cols):
    sheet = ET.fromstring(zf.read(target))
    out = {}
    for row in sheet.find(f"{NS}sheetData").findall(f"{NS}row"):
        rn = int(row.get("r", "0"))
        cells = {}
        for c in row.findall(f"{NS}c"):
            ref = c.get("r", "")
            letters = "".join(ch for ch in ref if ch.isalpha())
            if letters not in cols:
                continue
            t = c.get("t")
            v = None
            if t == "s":
                vv = c.find(f"{NS}v")
                if vv is not None and vv.text is not None:
                    v = shared[int(vv.text)]
            elif t == "inlineStr":
                is_el = c.find(f"{NS}is")
                if is_el is not None:
                    v = "".join(x.text or "" for x in is_el.iter(f"{NS}t"))
            else:
                vv = c.find(f"{NS}v")
                if vv is not None:
                    v = vv.text
            if v:
                cells[letters] = v
        if cells:
            out[rn] = cells
    return out


with zipfile.ZipFile(path) as zf:
    shared = []
    try:
        root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
        shared = ["".join(t.text or "" for t in si.iter(f"{NS}t")) for si in root.findall(f"{NS}si")]
    except KeyError:
        pass
    wb = ET.fromstring(zf.read("xl/workbook.xml"))
    rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
    m = {}
    for rel in rels:
        t = rel.get("Target", "")
        if not t.startswith("/"):
            t = "xl/" + t.lstrip("./").replace("../", "")
        m[rel.get("Id")] = t
    sheets = wb.find(f"{NS}sheets").findall(f"{NS}sheet")
    f1 = m[sheets[0].get(f"{RNS}id")]
    f2 = m[sheets[1].get(f"{RNS}id")]
    feuil1 = load(zf, f1, shared, {"A"})          # only col A
    feuil2 = load(zf, f2, shared, list("ABCDEFGHIJKL"))

cols = list("ABCDEFGHIJKL")
bounds = {c: [10**9, -1, 0] for c in cols}  # min_start, max_end, count

for rn, cells in feuil2.items():
    line = feuil1.get(rn, {}).get("A")
    if not line:
        continue
    cursor = 0
    for c in cols:
        val = cells.get(c)
        if not val:
            continue
        idx = line.find(val, cursor)
        if idx < 0:
            continue
        start, end = idx, idx + len(val) - 1
        b = bounds[c]
        b[0] = min(b[0], start)
        b[1] = max(b[1], end)
        b[2] += 1
        cursor = end + 1

print("column alignment in Feuil1 (char positions):")
for c in cols:
    s, e, n = bounds[c]
    if n:
        print(f"  {c}: chars {s:>3}..{e:<3}  (width {e - s + 1:>2})  matched_rows={n}")
    else:
        print(f"  {c}: no matches")
