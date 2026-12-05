#!/usr/bin/env python3
"""Inspect an .xlsx file using only the Python standard library.

Usage:
    python scripts/inspect_xlsx.py "<path-to-file.xlsx>" [max_rows]
"""
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def localname(tag: str) -> str:
    return tag.split("}", 1)[-1]


def col_to_index(ref: str) -> int:
    """A1 -> 0, B2 -> 1, AA1 -> 26"""
    letters = "".join(ch for ch in ref if ch.isalpha())
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch.upper()) - ord("A") + 1)
    return idx - 1


def load_shared_strings(zf):
    try:
        data = zf.read("xl/sharedStrings.xml")
    except KeyError:
        return []
    root = ET.fromstring(data)
    strings = []
    for si in root.findall(f"{NS}si"):
        # concatenate all <t> descendants (handles rich text runs)
        text = "".join(t.text or "" for t in si.iter(f"{NS}t"))
        strings.append(text)
    return strings


def sheet_targets(zf):
    """Return list of (name, zip_path) preserving workbook order."""
    wb = ET.fromstring(zf.read("xl/workbook.xml"))
    rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
    rid_to_target = {}
    for rel in rels:
        rid = rel.get("Id")
        target = rel.get("Target")
        if target and not target.startswith("/"):
            target = "xl/" + target.lstrip("./").replace("../", "")
        rid_to_target[rid] = target
    result = []
    sheets = wb.find(f"{NS}sheets")
    for sh in sheets.findall(f"{NS}sheet"):
        name = sh.get("name")
        rid = sh.get(f"{RNS}id")
        result.append((name, rid_to_target.get(rid)))
    return result


def read_sheet(zf, path, shared, max_rows):
    root = ET.fromstring(zf.read(path))
    sheet_data = root.find(f"{NS}sheetData")
    rows_out = []
    if sheet_data is None:
        return rows_out
    for row in sheet_data.findall(f"{NS}row"):
        row_num = int(row.get("r", "0"))
        if row_num > max_rows:
            break
        cells = {}
        for c in row.findall(f"{NS}c"):
            ref = c.get("r", "")
            ctype = c.get("t")
            value = None
            if ctype == "s":
                v = c.find(f"{NS}v")
                if v is not None and v.text is not None:
                    i = int(v.text)
                    value = shared[i] if i < len(shared) else f"<bad sst {i}>"
            elif ctype == "inlineStr":
                is_el = c.find(f"{NS}is")
                if is_el is not None:
                    value = "".join(t.text or "" for t in is_el.iter(f"{NS}t"))
            else:
                v = c.find(f"{NS}v")
                if v is not None:
                    value = v.text
            if value not in (None, ""):
                cells[col_to_index(ref)] = value
        if cells:
            width = max(cells) + 1
            grid = [cells.get(i, "") for i in range(width)]
            rows_out.append((row_num, grid))
    return rows_out


def main():
    path = sys.argv[1]
    max_rows = int(sys.argv[2]) if len(sys.argv) > 2 else 40
    with zipfile.ZipFile(path) as zf:
        shared = load_shared_strings(zf)
        sheets = sheet_targets(zf)
        print(f"FILE: {path}")
        print(f"SHEETS: {[s for s, _ in sheets]}")
        print("=" * 100)
        for name, target in sheets:
            print(f"\n### SHEET: {name}  ({target})")
            rows = read_sheet(zf, target, shared, max_rows)
            print(f"rows shown: {len(rows)} (max {max_rows})")
            for row_num, grid in rows:
                pretty = " | ".join(str(x) for x in grid)
                print(f"  r{row_num:>3}: {pretty}")
            if len(rows) >= max_rows:
                print("  ... (truncated)")


if __name__ == "__main__":
    main()
