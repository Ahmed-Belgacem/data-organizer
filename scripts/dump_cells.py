#!/usr/bin/env python3
"""Detailed cell-coordinate dump for a sheet range.

Usage:
    python scripts/dump_cells.py "<file.xlsx>" <sheet_index> <row_start> <row_end>
"""
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def col_letter(idx: int) -> str:
    s = ""
    idx += 1
    while idx:
        idx, r = divmod(idx - 1, 26)
        s = chr(65 + r) + s
    return s


def col_index(ref: str) -> int:
    letters = "".join(ch for ch in ref if ch.isalpha())
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch.upper()) - ord("A") + 1)
    return idx - 1


def load_shared(zf):
    try:
        root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
    except KeyError:
        return []
    return ["".join(t.text or "" for t in si.iter(f"{NS}t")) for si in root.findall(f"{NS}si")]


def sheet_paths(zf):
    wb = ET.fromstring(zf.read("xl/workbook.xml"))
    rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
    m = {}
    for rel in rels:
        t = rel.get("Target", "")
        if not t.startswith("/"):
            t = "xl/" + t.lstrip("./").replace("../", "")
        m[rel.get("Id")] = t
    out = []
    for sh in wb.find(f"{NS}sheets").findall(f"{NS}sheet"):
        out.append((sh.get("name"), m.get(sh.get(f"{RNS}id"))))
    return out


def main():
    path, sheet_idx, r0, r1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
    with zipfile.ZipFile(path) as zf:
        shared = load_shared(zf)
        sheets = sheet_paths(zf)
        name, target = sheets[sheet_idx]
        root = ET.fromstring(zf.read(target))
        dim = root.find(f"{NS}dimension")
        print(f"SHEET {sheet_idx} = {name} | dimension={dim.get('ref') if dim is not None else '?'}")
        sd = root.find(f"{NS}sheetData")
        for row in sd.findall(f"{NS}row"):
            rn = int(row.get("r", "0"))
            if rn < r0 or rn > r1:
                continue
            parts = []
            for c in row.findall(f"{NS}c"):
                ref = c.get("r", "")
                t = c.get("t")
                val = None
                if t == "s":
                    v = c.find(f"{NS}v")
                    if v is not None and v.text is not None:
                        val = shared[int(v.text)]
                elif t == "inlineStr":
                    is_el = c.find(f"{NS}is")
                    if is_el is not None:
                        val = "".join(x.text or "" for x in is_el.iter(f"{NS}t"))
                else:
                    v = c.find(f"{NS}v")
                    if v is not None:
                        val = v.text
                if val not in (None, ""):
                    parts.append(f"{ref}={val!r}")
            if parts:
                print(f"r{rn}: " + "  ".join(parts))


if __name__ == "__main__":
    main()
