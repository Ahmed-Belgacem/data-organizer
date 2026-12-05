#!/usr/bin/env python3
"""Derive fixed-width column boundaries for Feuil1 from actual data occupancy."""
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

data = [rows[r] for r in rows if r >= 30]
maxlen = max(len(x) for x in data)
occ = [0] * (maxlen + 2)
for line in data:
    for i, ch in enumerate(line):
        if ch != " ":
            occ[i] += 1

print(f"rows>=30: {len(data)}  maxlen={maxlen}")
print("\noccupied char-index blocks (indices used by >=1 row):")
blocks = []
in_run = False
for i in range(len(occ)):
    if occ[i] > 0:
        if not in_run:
            in_run = True
            start = i
    else:
        if in_run:
            in_run = False
            blocks.append((start, i - 1, max(occ[start:i])))
if in_run:
    blocks.append((start, len(occ) - 1, max(occ[start:])))

hdr27 = rows.get(27, "")
for s, e, mx in blocks:
    label = hdr27[s:e + 1].strip() if s < len(hdr27) else ""
    print(f"  chars {s:>3}..{e:<3}  max_rows={mx:>5}  header_slice={label!r}")

print("\nsample slices with these blocks (invoice line r31, amount line r32):")
for rn in [31, 32, 37, 38]:
    line = rows.get(rn, "")
    print(f"\nr{rn}: {line!r}")
    for s, e, _ in blocks:
        seg = line[s:e + 1].strip()
        if seg:
            print(f"    [{s:>3}:{e:<3}] {seg!r}")
