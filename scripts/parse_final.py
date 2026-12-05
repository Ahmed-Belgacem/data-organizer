#!/usr/bin/env python3
"""Final Feuil1 -> rows prototype (one row per payment/piece)."""
import sys
import re
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

SL = {"A": (0, 11), "D": (38, 51), "E": (56, 72), "F": (72, 89), "G": (89, 102), "H": (102, 114), "I": (114, 132)}
MONTHS = {"JAN": 1, "FEV": 2, "MAR": 3, "AVR": 4, "MAI": 5, "JUI": 6, "JUL": 7, "AOU": 8,
          "SEP": 9, "OCT": 10, "NOV": 11, "DEC": 12}
DATE_RE = re.compile(r"^(\d{2})-([A-Za-z]{3})-(\d{2})$")
V_RE = re.compile(r"^[Vv]\d+$")
INV_RE = re.compile(r"^\d{9,12}$")


def sl(line, k):
    s, e = SL[k]
    return line[s:e].strip() if s < len(line) else ""


def parse_date(s):
    m = DATE_RE.match(s)
    if not m:
        return None
    d, mon, y = int(m.group(1)), m.group(2).upper(), int(m.group(3))
    if mon not in MONTHS:
        return None
    return (2000 + y, MONTHS[mon], d)


def minus_days(ymd, days):
    import datetime
    return datetime.date(*ymd) - datetime.timedelta(days=days)


def load_rows(path):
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
        first = sheets[0]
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
    return rows


def number(s):
    if not s:
        return None
    try:
        return float(s.replace(",", ""))
    except ValueError:
        return None


def parse(rows):
    clients = []
    by_key = {}
    cur_client = None
    cur_inv = None

    for rn in sorted(rows):
        if rn < 30:
            continue
        line = rows[rn]
        low = line.lower()
        if "client:" in low and "nom du" in low:
            mnum = re.search(r"client:\s*(\d+)", line)
            parts = re.split(r"nom du client\s*:", line, maxsplit=1, flags=re.I)
            name = parts[1].strip() if len(parts) == 2 else ""
            num = mnum.group(1) if mnum else ""
            key = (num, name)
            if key not in by_key:
                cur_client = {"num": num, "name": name, "invoices": []}
                by_key[key] = cur_client
                clients.append(cur_client)
            else:
                cur_client = by_key[key]
            cur_inv = None
            continue
        if any(t in line for t in ("OMMP", "Historique de la", "Mouvement", "Page :", "Date du mouvement",
                                    "Statuts", "Edit", "Num\u00e9ros de", "Montants de", "Soldes d", "Dates de",
                                    "Indique un lettrage")):
            continue
        if not line.strip() or set(line.strip()) <= set("-"):
            continue
        tokens = line.split()
        if not tokens:
            continue

        if INV_RE.match(tokens[0]):
            cur_inv = {"facture": tokens[0], "echeance": "", "montant": None, "solde": None, "payments": []}
            for tk in tokens:
                if DATE_RE.match(tk):
                    cur_inv["echeance"] = tk
                    break
            cur_client["invoices"].append(cur_inv)

        if cur_inv is None:
            continue

        # amounts
        if cur_inv["montant"] is None:
            e, f = sl(line, "E"), sl(line, "F")
            if number(e) is not None:
                cur_inv["montant"] = number(e)
                cur_inv["solde"] = number(f)

        # payments: V tokens first
        vtok = [(i, tk) for i, tk in enumerate(tokens) if V_RE.match(tk)]
        if vtok:
            for i, tk in vtok:
                date = tokens[i - 1] if i - 1 >= 0 and DATE_RE.match(tokens[i - 1]) else sl(line, "G")
                rc = tokens[i + 1] if i + 1 < len(tokens) else sl(line, "I")
                cur_inv["payments"].append({"piece": tk, "rc": rc, "date": date})
        else:
            h, i_ = sl(line, "H"), sl(line, "I")
            if h and (h.upper().startswith("V") or "/" in h or h.isdigit()):
                cur_inv["payments"].append({"piece": h, "rc": i_, "date": sl(line, "G")})
    return clients


def main():
    path = sys.argv[1]
    dump = len(sys.argv) > 2 and sys.argv[2] == "dump"
    nclients = int(sys.argv[3]) if len(sys.argv) > 3 else 2
    clients = parse(load_rows(path))

    rows = []
    for c in clients:
        for inv in c["invoices"]:
            eche = parse_date(inv["echeance"])
            dfact = (minus_days(eche, 30)).isoformat() if eche else ""
            pays = inv["payments"] or [{"piece": "", "rc": "", "date": ""}]
            for p in pays:
                rows.append({
                    "client": c["name"], "client_num": c["num"],
                    "facture": inv["facture"], "montant": inv["montant"],
                    "date_facture": dfact, "solde": inv["solde"],
                    "date_paiement": p["date"], "piece": p["piece"], "rc": p["rc"],
                })

    unpaid = [r for r in rows if r["solde"] not in (None, 0.0)]
    nopiece = [r for r in rows if not r["piece"]]
    print(f"clients: {len(clients)}")
    print(f"invoices: {sum(len(c['invoices']) for c in clients)}")
    print(f"ROWS (one per payment): {len(rows)}")
    print(f"rows with solde != 0 (RED): {len(unpaid)}")
    print(f"rows with empty piece: {len(nopiece)}")
    print(f"rows with empty montant: {sum(1 for r in rows if r['montant'] is None)}")
    print(f"rows with empty date_facture: {sum(1 for r in rows if not r['date_facture'])}")

    if dump:
        print()
        for c in clients[:nclients]:
            print(f"### {c['num']} - {c['name']} ({len(c['invoices'])} inv)")
            for inv in c["invoices"][:5]:
                eche = parse_date(inv["echeance"])
                dfact = (minus_days(eche, 30)).isoformat() if eche else "-"
                for p in (inv["payments"] or [{"piece": "(none)", "rc": "", "date": ""}]):
                    print(f"   fact={inv['facture']} montant={inv['montant']} solde={inv['solde']} "
                          f"dfact={dfact} {p['date']} piece={p['piece']} rc={p['rc']}")
            print()


if __name__ == "__main__":
    main()
