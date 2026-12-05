#!/usr/bin/env python3
"""Print Feuil1 rows containing a token, plus neighbours."""
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

path, token = sys.argv[1], sys.argv[2]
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

for rn in sorted(rows):
    if token in rows[rn]:
        for k in range(rn - 3, rn + 4):
            if k in rows:
                mark = ">>" if k == rn else "  "
                print(f"{mark} r{k}: {rows[k]!r}")
        print()
