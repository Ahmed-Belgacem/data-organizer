#!/usr/bin/env python3
"""Feuil1 parser prototype v2: token-based piece/RC rule + fixed slices for amounts.

Rules:
 - client header line: 'Numéro client: <num> ... Nom du client: <name>'
 - invoice line: first token is a 9-12 digit number -> new invoice
 - any line: tokens matching ^[Vv]\\d+ are 'numéro de pièce'; the token right
   after it is 'numéro RC'; the date token just before it is the payment date
 - amount line: fixed-width columns E (montant initial) / F (solde dé)
"""
import sys
import re
import zipfile
import xml.etree.ElementTree as ET

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
RNS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

E_SL = (56, 72)
F_SL = (72, 89)
DATE_RE = re.compile(r"^\d{2}-[A-Za-z]{3}-\d{2}$")
V_RE = re.compile(r"^[Vv]\d+$")
INV_RE = re.compile(r"^\d{9,12}$")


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
    return rows


def num(s):
    if not s:
        return None
    s = s.replace(" ", "").replace(",", "")
    try:
        return float(s)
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
            numv = mnum.group(1) if mnum else ""
            key = (numv, name)
            if key not in by_key:
                obj = {"num": numv, "name": name, "invoices": []}
                by_key[key] = obj
                clients.append(obj)
            cur_client = by_key[key]
            cur_inv = None
            continue

        if any(t in line for t in ("OMMP", "Historique de la", "Mouvement", "Page :",
                                   "Date du mouvement", "Statuts de compte", "Edit",
                                   "Numéros de", "Montants de", "Soldes d", "Dates de")):
            continue
        if line.strip() == "" or set(line.strip()) <= set("-"):
            continue

        tokens = line.split()
        if not tokens:
            continue

        # invoice header?
        if INV_RE.match(tokens[0]):
            cur_inv = {
                "facture": tokens[0],
                "echeance": "",
                "montant": None,
                "solde": None,
                "pieces": [],  # {piece, rc, date}
            }
            # echeance = first date token on the invoice line
            for tk in tokens:
                if DATE_RE.match(tk):
                    cur_inv["echeance"] = tk
                    break
            if cur_client is not None:
                cur_client["invoices"].append(cur_inv)
            else:
                cur_client = by_key.setdefault(("?", ""), {"num": "?", "name": "", "invoices": []})
                if cur_client not in clients:
                    clients.append(cur_client)
                cur_client["invoices"].append(cur_inv)

        # payment tokens on ANY line
        if cur_inv is not None:
            for idx, tk in enumerate(tokens):
                if V_RE.match(tk):
                    date_before = ""
                    if idx - 1 >= 0 and DATE_RE.match(tokens[idx - 1]):
                        date_before = tokens[idx - 1]
                    rc = tokens[idx + 1] if idx + 1 < len(tokens) else ""
                    cur_inv["pieces"].append({"piece": tk, "rc": rc, "date": date_before})

        # amount line
        if cur_inv is not None:
            e = line[E_SL[0]:E_SL[1]].strip()
            f = line[F_SL[0]:F_SL[1]].strip()
            if cur_inv["montant"] is None and num(e) is not None:
                cur_inv["montant"] = num(e)
                cur_inv["solde"] = num(f)
    return clients


def main():
    path = sys.argv[1]
    if len(sys.argv) > 2 and sys.argv[2] == "dump":
        nclients = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    else:
        nclients = 0
    rows = load_rows(path)
    clients = parse(rows)

    invoices = [inv for c in clients for inv in c["invoices"]]
    total = len(invoices)
    with_montant = sum(1 for i in invoices if i["montant"] is not None)
    nonzero_solde = [i for i in invoices if i["solde"] not in (None, 0.0)]
    by_pieces = {}
    for i in invoices:
        by_pieces[len(i["pieces"])] = by_pieces.get(len(i["pieces"]), 0) + 1
    no_piece = sum(1 for i in invoices if not i["pieces"])

    print(f"clients: {len(clients)}")
    print(f"invoices: {total}")
    print(f"invoices with montant parsed: {with_montant}")
    print(f"invoices with solde != 0: {len(nonzero_solde)}")
    print(f"invoices with 0 pieces: {no_piece}")
    print(f"pieces-count distribution: {dict(sorted(by_pieces.items()))}")

    if nclients:
        print()
        for c in clients[:nclients]:
            print(f"### {c['num']} - {c['name']} ({len(c['invoices'])} invoices)")
            for inv in c["invoices"][:6]:
                pcs = ", ".join(f"{p['piece']}/{p['rc']}@{p['date']}" for p in inv["pieces"])
                print(f"   fact={inv['facture']} montant={inv['montant']} solde={inv['solde']} "
                      f"ech={inv['echeance']} pieces=[{pcs}]")


if __name__ == "__main__":
    main()
