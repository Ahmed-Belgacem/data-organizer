#!/usr/bin/env python3
"""Search all shared strings in an xlsx for keywords, case-insensitive."""
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"

path = sys.argv[1]
keywords = [k.lower() for k in sys.argv[2:]] or ["rc", "paiement", "solde", "pi"]
with zipfile.ZipFile(path) as zf:
    try:
        root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
    except KeyError:
        print("no shared strings")
        sys.exit()
    seen = set()
    for si in root.findall(f"{NS}si"):
        text = "".join(t.text or "" for t in si.iter(f"{NS}t"))
        low = text.lower()
        for kw in keywords:
            if kw in low and text not in seen:
                seen.add(text)
                print(f"[{kw}] {text!r}")
                break
