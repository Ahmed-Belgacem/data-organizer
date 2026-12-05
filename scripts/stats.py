#!/usr/bin/env python3
"""Quick stats about an xlsx workbook's sheets, clients, and headers."""
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

path = sys.argv[1]
with zipfile.ZipFile(path) as zf:
    root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
    ss = ["".join(t.text or "" for t in si.iter(f"{NS}t")) for si in root.findall(f"{NS}si")]

    wb = ET.fromstring(zf.read("xl/workbook.xml"))
    rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
    m = {}
    for rel in rels:
        t = rel.get("Target", "")
        if not t.startswith("/"):
            t = "xl/" + t.lstrip("./").replace("../", "")
        m[rel.get("Id")] = t
    print(f"total unique shared strings: {len(ss)}")
    for sh in wb.find(f"{NS}sheets").findall(f"{NS}sheet"):
        target = m[sh.get(f"{RNS}id")]
        sheet = ET.fromstring(zf.read(target))
        dim = sheet.find(f"{NS}dimension")
        print(f"  sheet {sh.get('name')!r}: dim={dim.get('ref') if dim is not None else '?'}")

    print("\n-- counts of markers in shared strings --")
    for marker in ["Nom du client", "Num", "Solde", "Ech", "Date", "Montant", "RC", "pi"]:
        print(f"  {marker!r}: {sum(marker.lower() in s.lower() for s in ss)}")

    print("\n-- all distinct strings containing 'Nom du client' or 'client:' --")
    for s in ss:
        if "nom du client" in s.lower() or "client:" in s.lower():
            print("  ", repr(s))
