#!/usr/bin/env python3
"""Prototype Feuil1 parser -> 9 fields per invoice. Validates fixed-width slices."""
import sys
import re
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

# fixed-width slices (start, end) 0-based, end exclusive
SL = {
    "A": (0, 11),     # Numéro facture
    "D": (38, 51),    # Echèance
    "E": (56, 72),    # Montant initial
    "F": (72, 89),    # Solde dé
    "G": (89, 102),   # Date (règlement)
    "H": (102, 114),  # Numéro pièce (V...)
    "I": (114, 132),  # Numéro RC
}

DATE_RE = re.compile(r"^\d{2}-[A-Za-z]{3}-\d{2}$")


def slice_field(line, key):
    s, e = SL[key]
    return line[s:e].strip() if s < len(line) else ""


def main():
    path = sys.argv[1]
    max_clients = int(sys.argv[2]) if len(sys.argv) > 2 else 2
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
                        v = shared[int(vv.text)]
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

    clients = {}
    order = []
    cur = None
    last_invoice = None
    inv_count = 0

    for rn in sorted(rows):
        if rn < 30:
            continue
        line = rows[rn]
        low = line.lower()
        if "client:" in low and "nom du" in low:
            num = ""
            name = ""
            mm = re.search(r"client:\s*(\d+)", line)
            if mm:
                num = mm.group(1)
            nn = re.search(r"client:\s*([A-Za-zÀ-ÿ].*)$", line[mm.end():] if mm else line, re.I)
            # second 'client:' (Nom du client:)
            parts = re.split(r"[Nn]om du client\s*:", line, maxsplit=1)
            if len(parts) == 2:
                name = parts[1].strip()
            key = (num, name)
            if key not in clients:
                clients[key] = []
                order.append(key)
            cur = key
            continue
        # skip report header / filter / ruler lines
        if any(t in line for t in ["OMMP", "Historique de la", "Mouvement", "Page :", "Date du mouvement",
                                    "Statuts de compte", "Client", "au ", "Edit"]):
            continue
        if set(line.strip()) <= set("-"):
            continue
        a = slice_field(line, "A")
        if re.fullmatch(r"\d{9,12}", a):
            d = slice_field(line, "D")
            h = slice_field(line, "H")
            i = slice_field(line, "I")
            g = slice_field(line, "G")
            if not DATE_RE.match(d):
                d = ""
            inv = {
                "facture": a,
                "date_facture_src": d,
                "date_paiement": g if DATE_RE.match(g) else "",
                "piece": h,
                "rc": i,
                "montant": "",
                "solde": "",
            }
            cur_list = clients.setdefault(cur or ("?", ""), [])
            if cur is None:
                clients.setdefault(("?", ""), [])
                order.append(("?", ""))
                cur = ("?", "")
            clients[cur].append(inv)
            last_invoice = inv
            inv_count += 1
        else:
            e = slice_field(line, "E")
            f = slice_field(line, "F")
            if last_invoice is not None and (e or f) and not last_invoice["montant"]:
                last_invoice["montant"] = e
                last_invoice["solde"] = f

    print(f"clients: {len(order)}  invoices: {inv_count}\n")
    for key in order[:max_clients]:
        num, name = key
        print(f"### CLIENT {num} - {name}  ({len(clients[key])} invoices)")
        for inv in clients[key][:8]:
            print(
                f"   facture={inv['facture']:<12} montant={inv['montant']:<14} "
                f"solde={inv['solde']:<10} echeance={inv['date_facture_src']:<11} "
                f"paiement={inv['date_paiement']:<11} piece={inv['piece']:<9} rc={inv['rc']}"
            )
        print()


if __name__ == "__main__":
    main()
