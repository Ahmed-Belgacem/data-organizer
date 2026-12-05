#!/usr/bin/env python3
"""Analyze Feuil1 fixed-width layout: derive column boundaries from the dash ruler row."""
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

path = sys.argv[1]
with zipfile.ZipFile(path) as zf:
    ss = []
    try:
        root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
        ss = ["".join(t.text or "" for t in si.iter(f"{NS}t")) for si in root.findall(f"{NS}si")]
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
    first = wb.find(f"{NS}sheets").findall(f"{NS}sheet")[0]
    sheet = ET.fromstring(zf.read(m[first.get(f"{RNS}id")]))
    rows = {}
    for row in sheet.find(f"{NS}sheetData").findall(f"{NS}row"):
        for c in row.findall(f"{NS}c"):
            ref = c.get("r", "")
            if not ref.startswith("A") or not ref[1:].isdigit():
                continue
            t = c.get("t")
            v = None
            if t == "s":
                vv = c.find(f"{NS}v")
                if vv is not None and vv.text is not None:
                    v = ss[int(vv.text)]
            elif t == "inlineStr":
                is_el = c.find(f"{NS}is")
                if is_el is not None:
                    v = "".join(x.text or "" for x in is_el.iter(f"{NS}t"))
            else:
                vv = c.find(f"{NS}v")
                if vv is not None:
                    v = vv.text
            if v is not None:
                rows[int(ref[1:])] = v

print("=== ROW 27 (header) ===")
print(repr(rows.get(27, "")))
print("=== ROW 28 (dash ruler) ===")
ruler = rows.get(28, "")
print(repr(ruler))

# derive column groups from the dash ruler
groups = []
in_run = False
start = 0
for i, ch in enumerate(ruler):
    if ch == "-":
        if not in_run:
            in_run = True
            start = i
    else:
        if in_run:
            in_run = False
            groups.append((start, i - 1))
if in_run:
    groups.append((start, len(ruler) - 1))

print(f"\n{len(groups)} column groups (0-based start..end inclusive):")
for idx, (s, e) in enumerate(groups):
    print(f"  col{idx + 1:>2}: chars {s:>3}..{e:<3} (len {e - s + 1:>2})")

# show slices for some data rows using these groups
print("\n=== DATA SLICES (using ruler groups) ===")
for rn in [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40]:
    if rn not in rows:
        continue
    line = rows[rn]
    print(f"\nr{rn}: {line!r}")
    for idx, (s, e) in enumerate(groups):
        seg = line[s:e + 1] if s < len(line) else ""
        if seg.strip():
            print(f"    col{idx + 1:>2} [{s}:{e}]: {seg.strip()!r}")

# client header rows
print("\n=== CLIENT HEADER ROWS (contain 'client:') ===")
cnt = 0
for rn in sorted(rows):
    if "client:" in rows[rn].lower():
        cnt += 1
        if cnt <= 3:
            print(f"  r{rn}: {rows[rn]!r}")
print(f"  ... total client header rows: {cnt}")
print(f"  total rows with data in col A: {len(rows)}")
