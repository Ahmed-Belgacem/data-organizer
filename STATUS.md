# Project Status — Client Invoice Dashboard

> Living document. Update the **Last Steps** / **Next Steps** sections at the end of every work session to save time.

---

## 1. Project Overview

A web app with **2 pages**:

1. **Submit page** — user uploads an Excel (`.xls` / `.xlsx`) file.
2. **Dashboard page** — displays the imported data grouped by **"Nom de client"**.

Data flow: `Excel upload` → `Node backend parses file` → `MongoDB (Atlas) stores records` → `React dashboard reads & displays`.

No authentication for now.

---

## 2. Tech Stack

| Layer      | Choice                                        |
| ---------- | --------------------------------------------- |
| Frontend   | React (HTML/CSS/JS)                           |
| Backend    | Node.js                                       |
| Database   | MongoDB Atlas                                 |
| File parse | `xlsx` (SheetJS) or `exceljs` (Node side)     |

> ✅ **Node.js installed** — Node **v24.21.0** at `C:\Program Files\nodejs`. Shell PATH may be stale; prefix commands with `$env:Path = "C:\Program Files\nodejs;$env:Path"`. `npm.ps1` is blocked by execution policy — call `& "C:\Program Files\nodejs\npm.cmd"` instead.

Tooling: Vite + React (client), Express + Mongoose + Multer + `xlsx` (server).

---

## 3. Data Model (one invoice row)

Each row from the Excel file maps to a record with **9 fields**:

| # | Field (FR)          | Meaning                 | Dashboard note |
| - | ------------------- | ----------------------- | -------------- |
| 1 | Nom de client       | Client name             | Grouping key |
| 2 | Numero de client    | Client number           | |
| 3 | Numero de facture   | Invoice number          | |
| — | Type                | Feuil2 `Type`           | NAVIRE, ACCES, … |
| 4 | Montant HT          | Feuil2 `Montant HT`     | matched by invoice + client |
| 5 | Montant TTC         | Amount (TTC)            | legacy name « Montant » |
| 6 | Date de facture     | Invoice date            | Feuil2 `Date Facture` (master) |
| 7 | Solde               | Balance                 | `0` = paid, `≠ 0` = unpaid |
| 8 | Date de paiement    | Payment date            | |
| 9 | Numero de piece     | Piece number            | |
| 10 | Numero RC           | RC number               | |

### Dashboard behavior & rules (récapitulatif)

- Grouped by **Nom de client**.
- Inside each client group, a **horizontal table** with the cells above.
- **Row color rule:** `Solde == 0` → row **GREEN** (paid); `Solde != 0` → row **RED** (not paid). The tints are **always visible** (not hover-only): green `#d9efdf` / red `#ffdcd6`, deepened on hover (`#c9e7d3` / `#ffcec5`), plus a 3 px sea/ember status edge on the first cell.
- **Master source rule (Session 12):** **Feuil2 « ETAT DES FACTURES » is the master list of factures** — one row per `N° Facture`. Nom de client, N° compte (= numéro de client), N° facture, Type, Montant HT, Montant TTC and Date de facture all come from Feuil2. Feuil1 only supplies **Solde / Date de paiement / Numéro de pièce / Numéro RC** (matched by `N° Facture` + client name). Factures absent from Feuil2 are dropped. No more `échéance − 30` fallback.
- **One row per facture (Session 11):** only a facture's **first règlement** is kept; extra payment rows / a second pièce / page-break repeats are ignored.
- **`06_Avoir` rule (Session 9):** when the Feuil2 `Type` is `06_Avoir` (or the Feuil1 line carries the token), **Montant HT & Montant TTC are stored negative** (avoirs subtract by sign in every total).
- **Re-upload rule:** uploads **append**; rows identical to one already stored (client / facture / pièce / montant / date de paiement) are **skipped** — the same file can be imported twice without duplicating.
- **Exports rule:** `/api/export` is **independent of the dashboard filters** — the picker asks the year / month / client; every export groups by client with **MONTANT TOTAL** (under Montant TTC) and **SOLDE TOTAL** (under Solde) footers.
- **No authentication** (by design, for now).

---

## 4. Excel Field → Column Mapping ✅ DECODED

The sample file is **unorganized**. The user provided `Screenshot_3.png` where the first data rows have **highlight cells** in 9 colors. The colours exist **only on the screenshot**, not in the `.xlsx`. The mapping was decoded by:

1. OCR-ing the screenshot (Windows built-in OCR, `scripts/ocr.ps1`) to get text + pixel coordinates.
2. Detecting the coloured highlight cells and their bounding boxes (`scripts/detect_all_regions.py`).
3. Matching each coloured cell's x-range to the report's column (from OCR coordinates).

Result — **every field comes from the history report** (sheet `Feuil2` = same data as `Feuil1`, already split into columns):

| # | Field | Colour | Source column | Header |
| - | ----- | ------ | ------------- | ------ |
| 1 | Nom de client | RED | client header line | `Nom du client: …` |
| 2 | Numero de client | YELLOW | client header line | `Numéro client: …` |
| 3 | Numero de facture | ORANGE | A | `Numéro` |
| 4 | Montant | GREEN | E | `initial` |
| 5 | Date de facture | BLUE | D | `Echèance` → **−30 days** |
| 6 | Solde | PINK | F | `dé` |
| 7 | Date de paiement | BLACK | G | `Date` |
| 8 | Numero de piece | PURPLE | H | `Numéro` (e.g. `V8697`) |
| 9 | Numero RC | BROWN | I | `pièce` (e.g. `250600267`) |

Detected highlight cells (x-range → column):

| Colour detected | dom RGB | x-range | → column |
| --------------- | ------- | ------- | -------- |
| YELLOW | (255,249,135) | 122–200 | client number |
| RED | (199,135,145) | 337–491 | client name |
| ORANGE | (255,195,153) | 7–81 | A |
| BLUE | (135,211,244) | 223–309 | D |
| GREEN | (151,218,171) | 236–327 | E |
| PINK→PURPLE | (212,169,212) | 356–406 | F |
| BLACK→GRAY | (135,135,135) | 461–529 | G |
| PURPLE | (159,128,202) | 564–585 | H |
| BROWN→GRAY | (184,164,164) | 604–685 | I |

> Note: sheet display names are `Feuil1/2/3` in the sample; production files may differ — parser should detect by content, not name.

---

## 5. Sample File Analysis

File: `chiffre d'affaire 2025 et historique de regelement 2025 pour teste.xlsx` (~297 KB)

Contains **3 sheets**:

### Feuil1 — `A1:A3137` (single-column text)
"Historique de la facturation et des règlements" report, but every row is **one long fixed-width string crammed into column A**. User asked to read from **Feuil1**.

### Feuil2 — `A1:L3137` (real columns) — **same data already split**
Identical content to Feuil1 but in 12 real columns. Grouped per client (41 clients). This is the reference for column positions.

| Col | Header (row 27) | Example (row 31) | Field |
| --- | --------------- | ---------------- | ----- |
| A | Numéro | `2506600369` | 3 |
| B | Type | `10_06_Fact` | — |
| C | pièce | `362` | — |
| D | Echèance | `19-JUL-25` | 5 (−30) |
| E | initial | `27,050.997` | 4 |
| F | dé | `0.000` | 6 |
| G | Date | `05-AOU-25` | 7 |
| H | Numéro | `V8697` | 8 |
| I | pièce | `250600267` | 9 |
| J | crédité/ajusté/lettré | `27,050.997` | — |
| K | Montant | `27,050.997` | — |
| L | Dev | `TND` | — |

Client header row (e.g. r30): `Numéro client: 2650000   Nom du client: ALL SEAS SHIPPING`

41 distinct clients, e.g. ALL SEAS SHIPPING, BUTAGAZ, CTN, STEG, TOTAL, TUNISIE MARITIME, SNDP, ICF …

### Feuil3 — `A1:O838` "ETAT DES FACTURES" (clean table)
Headers at row 14: `Port | Source | Type | Colonne1 | Date Facture | Mois | N° Facture | Devise | Nom Client | Qualite client | N° Compte | Montant HT | Montant TVA | DT Timbre | Montant TTC`. Not used (missing Solde/paiement/pièce/RC).

### 5.1 Feuil1 parser prototype (`scripts/parse_feuil1_v2.py`)

Feuil1 is fixed-width text in column A. Parsing rules discovered:

- **Client header row** (e.g. `Numéro client: 7027900  Nom du client: BUTAGAZ`) → starts a client group. 41 clients.
- **Invoice row** → starts with a 9–12 digit number (col A). First date token on the row = **Echèance**.
- **Amount row** (following line) → fixed-width slices:
  - `E` chars 56–72 = **montant initial** (field 4)
  - `F` chars 72–89 = **solde dé** (field 6)
- **Payment tokens** → `V####` token = **numéro de pièce** (field 8); the token right after it = **numéro RC** (field 9); the date token just before it = **date de paiement** (field 7).
- **Fallback:** some clients pay with a piece that does *not* start with `V` (e.g. BUTAGAZ `0000068`) → use the column H/I value instead. Rule: *prefer a `V####` token; if none, use the fixed column H (→ pièce) / I (→ RC).*

Prototype results on the sample (Python, pre-merge): 41 clients, **794 invoices**, 1006 rows, 35 invoices with solde != 0.

> ⚠️ Some invoices are settled by **multiple pieces** (up to 7). User chose **one row per payment/piece** (see Open Questions).

---

## 6. Open Questions / Blockers

1. **Source sheet = Feuil1 only** ✅ confirmed by user (ignore Feuil2/Feuil3).
2. **Mapping** ✅ decoded (see §4). 8/9 assignment: `V…` token = pièce, next token = RC.
3. **Multiple règlements** ✅ user chose **one row per payment/piece** (invoice info repeats).
4. Are sheet names always `Feuil1/2/3`? → parser detects the report by content, falls back to first sheet.
5. **Node.js** ✅ installed (v24.21.0).
6. ✅ **MongoDB Atlas `MONGODB_URI`** — works; `server/.env` created (DB `invoice_dashboard`).
7. ✅ Re-upload behaviour → **replace all** (user-confirmed: each upload clears and re-imports).

---

## 7. Parser (final) — `server/src/parser/feuil1.js`

Mirrors the validated Python prototype, with two extra robustness rules:

- **Page-break merge:** the report repeats an invoice across page breaks (with a repeated client header in between). Invoices are merged **by invoice number within a client**, so the amount/échéance from the first occurrence is kept and all payments are collected.
- **Payment de-dup:** identical `(piece, rc, date)` payments are collapsed (avoids double-counting a repeated payment line).
- **Piece rule:** prefer a `V…` token (incl. `VH…`); otherwise fall back to fixed column H (accepts `V…`, digits like `0000068`, or a chèque-style `26/600722`). The token after it = RC; the date just before it = payment date. In practice both a `V…` voucher and a `26/…` chèque can be legitimate distinct règlements for one invoice.
- **Amounts:** `E` (montant) and `F` (solde) are only taken from the line whose `E` slice parses as a number.

Final stats on the sample (Node):
- **41 clients, 760 invoices, 965 rows**
- **932 paid** (solde == 0), **33 unpaid** (solde != 0), **0 unknown**
- every row has an amount and an invoice date; 38 rows have no piece (invoice with no règlement).

---

## 8. Last Steps Taken

- [2026-10-10] Created this STATUS file.
- Environment check: Python 3.14 (`py`), Pillow 12, internet OK, **Node.js NOT installed**.
- Built Python analysis tooling in `scripts/` (xlsx inspection, Pillow colour analysis, Windows OCR).
- **Decoded the field → column mapping** from the screenshot (§4).
- Wrote and validated the **Feuil1 parser prototype** (`scripts/parse_final.py`).
- **Scaffolded the full app**:
  - `server/` — Express + Mongoose + Multer + `xlsx` parser (`src/parser/feuil1.js` mirrors the prototype), routes `/api/upload`, `/api/invoices`, `/api/stats`, `DELETE /api/invoices`.
  - `client/` — Vite + React: tab shell (`App.jsx`), `SubmitPage`, `DashboardPage`, `ClientTable` (9 columns, green/red rows), `styles.css`.
  - Root `README.md`, `.gitignore`.
- Installed **Node.js v24.21.0** and `server/` dependencies.
- Ran the Node parser against the sample; found a paid/unpaid discrepancy (Node counted null balances as unpaid).
- **Fixed it:** merged page-break duplicate invoices + de-duped payments → `unknown` now 0, and the count reconciles. Verified edge cases (`2506600174` merged; `2506600722` correctly keeps two real règlements `V8871` + `26/600722`).
- Tightened the piece rule to also accept `VH…` voucher numbers.
- **Bug found & fixed (user reported missing "Date de facture" cells for BUTAGAZ etc.):** the report spells June as **`JUN`** (`08-JUN-25`), but the date maps in the parser (`MONTHS`) and the client (`MONTHS_NUM`) only had `JUI`. Every June date failed to convert → `invoiceDate` stored empty → cells empty. Added `JUN` (+ kept `JUI` as fallback). After re-import: **`rows with no date` = 90 → 0** (all 965 rows dated). Added `scripts/months-check.js` to audit month tokens.
- **Confirmed the Atlas URI works** (`.env.example` held a valid SRV string) → created `server/.env`, pinned DB name `invoice_dashboard`, added `scripts/db-check.js`.
- **Fixed the client build**: Vite 8 needs `@vitejs/plugin-react@^6` (was `^4`, peer-conflict). Client now installs and builds.
- **End-to-end verified**:
  - Started the API (port 4000) and uploaded the sample via `POST /api/upload`.
  - Stored in Atlas: **41 clients · 760 invoices · 965 rows · 932 paid · 33 unpaid**.
  - Aligned `/api/stats` client count (was `distinct(clientName)` = 38) with the dashboard grouping (41).
  - Dashboard renders 41 client blocks / 965 rows; unpaid rows are red with non-zero solde; "Impayées seulement" filter shows 33 rows across 12 clients.
  - Small UI fix: "Lignes affichées" card now reflects the active filter.
- **Session 2 — dashboard features**:
  - **Inline editing** of every cell (click to edit; Enter or blur saves, Esc cancels; `PATCH /api/invoices/:id`). Numbers accept `1234,56`, dates accept `jj/mm/aaaa` (payment dates stored back as `JJ-MMM-AA`). Editing `Solde` re-derives paid/unpaid; totals & stat cards update.
  - **Filter segmented control**: Toutes / **Payées** / Impayées (was a single "Impayées seulement" checkbox).
  - **Client totals**: each client header now shows **Montant total** and **Solde total** (per invoice, de-duplicated) — verified: ALL SEAS 182 708,612 / 0,000.
  - Verified end-to-end: Solde 0→100 flips row to red, unpaid 33→34, Solde total 0→100; revert restores everything.
  - Note: `GET /api/invoices` now returns `id` (+ `clientName`/`clientNumber` per row) for editing.
- **Session 3 — more dashboard features**:
  - **Collapse toggle** per client: **click anywhere on the client header** (or the ▾/▸ button) to hide the table and keep the header + totals.
  - **Second search box** for **n° de facture** (filters rows; combined with the client search and the paid filter).
  - **"Payée / Impayée" column** after Numéro RC: shows the automatic status as a green/red pill; clicking it manually overrides the status (`PATCH { status }` → sets `paid` + `paidOverride`). Editing `Solde` clears the override (back to automatic). Added `paidOverride` to the model.
  - Verified: status pill toggles row class paid↔unpaid and persists; invoice search `2506600524` → 1 client / 2 rows; collapse keeps header visible.
- **Session 4 — MongoDB organisation (append / year / manual rows / export)**:
  - **New schema field `year`** (indexed) — each row is tagged with the year of its `Date de facture` (fallback: `Date de paiement` year, then current year). Backfilled once on the existing 965 docs via `scripts/backfill-year.js` → years in data: **2024, 2025, 2026**.
  - **Upload now APPENDS** to existing data (was replace-all). Identical rows (client / invoice / pièce / montant / date de paiement) are skipped so re-importing the same file never duplicates (verified: re-upload → `added: 0, skipped: 965`, data intact).
  - **`POST /api/invoices`** — add a row manually with the 9 columns; year derived from `Date de facture` (or current year).
  - **`GET /api/export`** — downloads the currently viewed data (year + search + filters) as an organised `.xlsx` with 2 sheets: **Factures** (10 cols + Année) and **Clients** (per-client summary).
  - Dashboard: **year selector** (Toutes · 2026 · 2025 · …), **➕ Ajouter une ligne** modal (`AddRowForm.jsx`), **⬇ Exporter Excel** button; stat cards now computed from the visible view.
  - Verified end-to-end: manual row TEST MANUEL created (year 2026) → appeared under 2026 filter; export `?year=2026` contains it; cleaned up after testing (DB restored to exactly 965 rows).
- **Session 5 — month filter + 4 export options**:
  - **Month filter** on the dashboard (`Date de facture` month): dropdown **Tous les mois · Janvier … Décembre**, combines with the year selector. Verified: Juin → 24 clients / 99 lignes / 98 payées / 1 impayée.
  - **4 export options** (`GET /api/export?mode=…`):
    1. `mode=all` → sheets Factures (965 rows) + Clients.
    2. `mode=year` → sheet per year (`Factures 2024`=2 rows, `Factures 2025`=957, `Factures 2026`=6); with `&year=` → that year alone + Clients.
    3. `mode=month&month=6` → `Factures Juin` (99 rows) + Clients; `&year=` adds the year label & filename `factures_2025-06.xlsx`.
    4. `mode=client` → Clients summary + one sheet per client (41 sheets).
  - Export dropdown UI (⬇ Exporter ▾) with validation: « Par mois » without a picked month shows an inline error. Filenames come from the server's `Content-Disposition`.
  - Fixed a bug while building exports: `book_append_sheet(wb, ws, name)` argument order (had swapped → "n.indexOf is not a function").
- **Session 6 — exports rework (independent of filters) + delete row**:
  - **Exports no longer depend on the dashboard filters.** `GET /api/export` modes:
    - `mode=all` → everything, one sheet **Factures** grouped by client.
    - `mode=year` → **requires** `year` (400 otherwise); that year alone.
    - `mode=month` → **requires** `month` 1–12; `Date de facture` matched via `$regex ^\d{4}-MM-` (avoids $dateFromString errors).
    - `mode=client` → **requires** `clientName` (+ optional `clientNumber`); that client alone (404 if no data).
  - **MONTANT TOTAL / SOLDE TOTAL footer under each client in every export type.** `groupedAoa()` groups by `clientNumber|clientName` (41 blocks, same as the dashboard — discovered that 3 client names have 2 numbers, e.g. STEG 6019300/8019301, which made a naive contiguous-grouping produce 69 blocks; the Map-accumulation rewrite restored 41).
  - Removed the separate **Clients** summary sheet; filenames now `factures_toutes.xlsx` / `factures_annee_<y>.xlsx` / `factures_mois_<mois>.xlsx` / `factures_<client>.xlsx` (accent-stripped, file-safe).
  - **Client-side pickers** (`components/ExportPickers.jsx`): « Tout exporter » downloads immediately; Par année → year grid (2024, 2025, 2026); Par mois → 12-month grid; Par client → searchable client list (41, with row counts). All built on the existing modal pattern, styles added to `styles.css`.
  - **Delete a row**: `DELETE /api/invoices/:id` (404 if not found / bad ObjectId) + 🗑 button in the last cell next to the Payée/Impayée pill, with a `window.confirm` dialog (`ClientTable.jsx`).
  - Verified end-to-end via real browser downloads (all 4 modes × file content checked with SheetJS): tout = 965 rows / 41 blocks / totals under clients; année 2024 = 2 rows; mois Juin = 99 rows; client BUTAGAZ = 67 rows + totals 23 393,378 / 465,1. Delete verified with a temp row (UI + confirm + DB back to 965). DB clean state unchanged: **965 rows · 41 clients · 932 paid · 33 unpaid**.
- **Session 7 — Date de facture rule change (Feuil2 lookup) + Type column**:
  - **New rule:** « Date de facture » is no longer `échéance − 30 days`. It is taken from the **Feuil2 "ETAT DES FACTURES"** sheet, looking up the row matching `N° Facture` + `Nom Client` and reading its `Date Facture` (DD/MM/YY → ISO). The sheet is detected by its header row (N° Facture / Nom Client / Date Facture / Type), so column order doesn't matter.
  - **Each invoice now carries its Type** (NAVIRE, ACCES, FOURNITURE EAU, MARCHANDISE, …) from Feuil2's `Type` column.
  - Match coverage on the new file: **756 Feuil2 entries / 760 invoices matched (755 exact)**; 4 invoices of the old 2506 series are absent from Feuil2 → they keep the `échéance − 30` fallback date and an empty Type (`noEtatMatch: 4`). Parser stats: **41 clients · 760 invoices · 965 rows · 932 paid · 33 unpaid · 0 unknown · 961 rows with Type**.
  - Added `type` to the Invoice schema, `GET /api/invoices` rows, `PATCH` editable fields, manual `POST /api/invoices`, the dashboard table (**Type column**, editable inline), the **Ajouter une ligne** form, and all 4 export modes (HEADERS + grouped rows + column widths).
  - Re-imported the new file (cleared + uploaded the F:\ copy) → DB clean state unchanged in counts: **965 rows · 41 clients · 932 paid · 33 unpaid**, now with Feuil2 dates & Types.
  - Verified: API rows carry `type`; first table row ALL SEAS 2506600369 → date `2025-06-19`, type `NAVIRE`; 961 type cells visible in the browser; exports (`mode=all`, `mode=year&year=2025`) include the Type column with correct values.
- **Session 8 — Type filter, amounts (TTC/HT) & adaptive stat cards**:
  - **Type filter** on the dashboard: a select **Tous les types · NAVIRE · ACCES · FOURNITURE EAU · … · Sans type** (values derived from the data, plus a pseudo option for rows without a Feuil2 match). Combines with month, année, état and the two search boxes. Verified: NAVIRE → 15 clients / 586 lignes / 584 payées / 2 impayées, all rows NAVIRE; « Sans type » → 4 lignes (the 4 unmatched invoices).
  - **Stat cards:** added **Montant total** (all companies, one amount per invoice per client, follows **all** filters) and then, per request, the breakdown **Montant payé** and **Montant impayé** (payé + impayé = total). Verified on the full view: payé **15 424 919,451** + impayé **624 450,319** = total **16 049 369,770**; under « Payées » → impayé 0,000 & total = payé; under NAVIRE → 13 877 515,233 + 23 283,694 = 13 900 798,927. Independent API recomputation matches every value. (Grid switched to `repeat(auto-fit, minmax(190px,1fr))` for the 7 cards.)
  - **Column rename:** « Montant » → **« Montant TTC »** everywhere (dashboard table, export HEADERS, client header totals « Montant TTC », Ajouter une ligne).
  - **New column « Montant HT »** from Feuil2 `Montant HT` (parsed `" 37,312.445   "` → `37312.445`), matched by invoice + client like Date/Type — placed **before** Montant TTC (Feuil2 order). Added to: parser (`parseEtatNumber`, `cols.montantHT`), Invoice schema (`amountHT`), `GET /api/invoices`, `PATCH` (`NUMBER_FIELDS`), manual `POST`, dashboard table (editable inline), Ajouter une ligne, and all 4 export modes (HEADERS + rows + widths). **961 rows have an HT** (the 4 unmatched have none). PATCH round-trip verified (23 200,638 → 12 345,5 → restored).
  - **Export totals alignment fix:** `groupedAoa` footers used hard-coded positions from the old 8-cols era → with Type/HT/TTC added, MONTANT TOTAL landed at col 3 (under Type) and SOLDE TOTAL at col 5. Rewritten to compute the column index from `HEADERS` → **MONTANT TOTAL under Montant TTC (col 5), SOLDE TOTAL under Solde (col 7)** — verified on `mode=all` (41 blocks) and `mode=client&clientName=BUTAGAZ` (ALL SEAS 182 708,612 / 0; BUTAGAZ 23 393,378 / 465,1).
  - Re-imported the new file again (cleared + uploaded) to populate `amountHT` → DB clean state: **965 rows · 41 clients · 932 paid · 33 unpaid · 961 with Type · 961 with Montant HT**.
  - Note: now that dates come from Feuil2, **every row is year 2025** → the year pills are hidden (the selector only renders when > 1 year exists); month/type/état filters and the stat cards adapt as expected.
- **Session 9 — « 06_Avoir » rule (negative amounts)**:
  - **Rule:** when an invoice's Feuil2 `Type` is **`06_Avoir`** — or, as a double-check, its Feuil1 line carries the **`06_Avoir`** token — its **Montant HT and Montant TTC are always stored negative**.
  - Implementation: parser sets `inv.avoir` when the Feuil1 invoice line contains `06_Avoir` (per invoice **within its client** — so the TUNISIE MARITIME 250600001 is an avoir while the SGS 250600001 is not), and the flatten step ORs it with the Feuil2 Type check, then stores `amount = -|TTC|` and `amountHT = -|HT|`. Detection is per invoice+client, exactly like Date/Type.
  - In the current file: **6 avoir invoices** → **7 negative rows** (250600001 TUNISIE MARITIME ×2 pieces; 250600003 + 250600006 GROUPEMENT DES MANUTENTIONNAIRES GABES; 250600004 + 250600007 Ste Miniere et Sider Urgique SMST; 250600005 TUNISIE MARITIME). 3 of them have Feuil2 rows → type `06_Avoir` + negative HT (`250600003`: TTC −8 471,610 / HT −7 119,000; `250600004`: −47 552,400 / −39 960,000; `250600001` TM: −23 282,693 / −19 565,289). The 3 without Feuil2 (250600006/7/5) keep empty Type + null HT but a **negative TTC** from the Feuil1 signal.
  - Re-imported → DB clean state: **965 rows · 41 clients · 932 paid · 33 unpaid**, with 7 negative rows. New global stat cards (dedupe per client): **payé 15 266 302,045 · impayé 624 448,317 · total 15 890 750,362** (was 16 049 369,770; delta = 2 × 80 309,704 of avoir amounts). Client totals affected: GROUPEMENT 25 836,322 · SMST −44 823,087 · TUNISIE MARITIME 1 572 096,911.
  - Verified: browser TUNISIE MARITIME rows render `06_Avoir | HT −19 565,289 | TTC −23 282,693`; export `mode=all` contains 7 negative data rows + 1 negative footer (SMST MONTANT TOTAL = −44 823,087); API rows match.
- **Session 10 — design pass** (following `SKILL.md` frontend-design brief):
  - **Identity « Registre du port »** — a port authority's commercial billing ledger. Palette: **petrol-teal ink** (`#0E3642` / `#0A2A33`) + **nautical brass** (`#C08A3D`, bright `#E3B75F`) on a **cool blue-grey paper** (`#F1F5F6`), paid/unpaid as muted sea (`#1E7A50`) / ember (`#B23E2A`) signals. Deliberately avoids the generic tells: no cream+serif+terracotta, no near-black+acid, no broadsheet rules, no identical soft-shadow SaaS cards (the stat cards became a **segmented instrument strip** with hairlines + a dark hero plate), and no ALL-CAPS eyebrows / monospace labels / '→' buttons.
  - **Typography:** **Barlow** (engineered UI face, 400–700) + **Barlow Condensed** (600/700) for instrument readouts — stat numerals, client totals, table numbers. Both bundled via `@fontsource/*` (offline, no runtime CDN), French accents covered by the latin-ext subset.
  - **Icons:** all emoji replaced with **Font Awesome 6 free** (`@fortawesome/fontawesome-free`, bundled via npm): brand anchor, file/cloud-arrow-up, magnifier, circle-check/exclamation, check/xmark, trash-can, chevrons, file-export, calendar-day(s), building-user, sack-dollar, square-plus, spinner…
  - **Layout details:** sea-ink top bar with brass anchor mark + tagline; dashboard page head with subtitle; icon-in-input search fields; segmented filters; signal bar (3 px sea/ember) per client + pale row tints with inset status edges; sticky table headers; sentence-case labels; brass focus rings; modal close buttons; refined dropdown, alerts, dropzone with format hint; responsive 7→4→2→1 stat columns; `prefers-reduced-motion` respected (single hero rise-in only).
  - Verification: client build clean; DOM audit confirms Barlow/Barlow Condensed/FA fonts loaded, 7-card strip (hero = abyss plate + brass 34px numerals), active tab styling, row tints/edges, dropdown (4 icon options), add-row modal (11 fields + X), importer dropzone. **No functional change** — all filters, editing, exports and stat logic untouched (still 965 rows · 41 clients · payé 15 266 302,045 · impayé 624 448,317 · total 15 890 750,362).
- **Session 11 — always-visible row colours + pièce/RC duplication audit**:
  - **Row colours now always visible** (user: colours only showed on hover). The paid/unpaid tints were pale (`#f2f8f4` / `#fcf3f0`) so they read as white until hover; bumped to clearly visible **green `#d9efdf`** (paid) and **red `#ffdcd6`** (unpaid), retaining the 3 px sea/ember inset edge bars; hover now only deepens (`#c9e7d3` / `#ffcec5`). Verified in the browser: computed backgrounds `rgb(217,239,223)` / `rgb(255,220,214)` on all 965 rows (932 paid / 33 unpaid).
  - **Pièce/RC « duplicate » audit** (user reported duplicated Numéro de pièce / Numéro RC rows). Audited both a fresh parser run and the live Atlas DB:
    - **0 fully duplicated rows** (same client | inv | pièce | RC | montant | date de paiement | solde).
    - **0 invoices whose same (pièce, RC, date) appears twice** — no facture is shown more than once per payment.
    - The repeated pièce/RC values across *different* factures are the **source report's own batch-payment structure**, faithfully transcribed one-per-invoice: e.g. BUTAGAZ 23-MAI-25 batch (`0000068 / 250600217`) settles **12 distinct factures** (2506600026…2506600121), each line carrying the same reference; `V8697 / 250600267` settles ALL SEAS 2506600414 + 2506600457 (05-AOU-25) **and** 2506600447 (08-SEP-25) in the raw file itself.
    - **143 invoices legitimately carry multiple règlements** (several pièces or partial payments on several dates — e.g. KALLEL 2506600343 paid 5 times). These were spot-checked against the raw lines (FISHER 2506600037: two chèques 3818466/3818465 same day; ALL SEAS 2506600447: V8697 + V600447) — real data, not parser splitting.
    - **Conclusion: no parser/DB duplication → no rows deleted** (collapsing a batch reference across factures would misattribute payments and zero the batch-paid factures' payment rows). Verified live-DB invoice blocks match the raw source 1:1.
  - **Rule change (user): one row per facture.** User's new rule: "chaque facture a deux lignes — la première contient le numéro de facture et la ligne suivante; ignorer les lignes qui ne suivent pas cette règle". Implemented in the parser (`feuil1.js`):
    - **At most ONE payment per invoice.** A facture's first règlement is recorded (usually on the facture line, but also on the next line of its block when the facture line carries a `sn` = "sans numéro" pièce — e.g. SNDP where the real virement ref `V9448467` is printed one line below); every later line — extra payment rows, a second pièce/RC under the same facture, page-break repeats of an already-seen facture number (e.g. STTAT/STTS/TUNISIE MARITIME page splits) — is ignored.
    - **Result: 760 rows = exactly one per invoice** (was 965 with duplicated payment rows). `invoices with >1 row: 0`. Statuses unchanged at invoice level (**728 paid / 32 unpaid** — the old "33 unpaid" was one unpaid invoice counted twice); **38 rows without pièce** (STAM/`sn`/lettrage only — same figure as the original prototype; SNDP V-references preserved, verified against the old DB).
    - Re-imported → DB clean state: **760 rows · 41 clients · 728 paid · 32 unpaid · 756 with Type · 756 with Montant HT**. Browser verified: every previously multi-row facture now appears exactly once (2506600447, 2506600037, 2506600343, 2506600164 → 1 row). Export `mode=all`: 1 header + 760 data rows + 41 client blocks with MONTANT TOTAL footers (ALL SEAS 182 708,612 under Montant TTC). Temp analysis scripts removed.
  - **Montant payé / impayé double-check (user): TTC + negative subtraction.** Stat cards (« Montant payé / impayé / total ») were renamed **« Montant TTC payé / impayé / total »** to make explicit they sum the **Montant TTC** (field `amount`), deduped per invoice per client — not Montant HT. Independent recomputation from the Atlas DB matched the dashboard exactly: **payé 15 266 302,045 · impayé 624 448,317 · total 15 890 750,362** (HT would read 13 596 926,589). Negative avoirs subtract by sign: the 6 avoir rows (TTC −8 471,610 / −1 / −47 552,400 / −1 / −23 282,693 / −1,001) reduce the totals; without subtraction the total would wrongly read 16 049 369,770 (the pre-avoir figure). Client-header « Montant TTC » / « Solde total » and export footers (MONTANT TOTAL / SOLDE TOTAL) already summed TTC + balance with the same sign handling — verified unchanged.

- **Session 12 — Feuil2 = master list of factures (rule change, per user's step-by-step decision)**:
  - **New rule (user's words):** take *nom de client, numéro de facture, type, Montant HT, Montant TTC, Date de facture* from **Feuil2**; from **Feuil1** take *Numéro de client, solde, Date de paiement, Numéro de pièce, Numéro RC*. Confirmed choices: factures absent from Feuil2 → **« Les retirer »**; `Numéro de client` = Feuil2 **N° Compte** (same client name); **one row per facture** (N° Facture from Feuil2 + the missing details from Feuil1); avoirs → **« Garder négatif »**.
  - **Parser rewrite (`server/src/parser/feuil1.js`):**
    - `readEtatFactures()` — Feuil2 is detected by its header row (N° Facture / Nom Client / Type / Montant HT / Montant TTC / Date Facture / N° Compte — column order independent); 756 facture rows, all distinct, **0 missing** compte/date/type/HT/TTC.
    - `readFeuil1Reglements()` — Feuil1 is indexed by `${inv}|${normalized name}` (+ fallback by invoice number alone); each record keeps the facture's **first règlement only** (solde + date + pièce + RC), the amounts come from the **spacer line** that follows each facture line (col A blank but cols E/F populated — the old parser skipped those lines; and `curInv` had to survive across the two-line block).
    - The flatten step iterates **Feuil2** and attaches the Feuil1 règlement → **one row per facture**. `06_Avoir` (Feuil2 Type) stores HT/TTC negative (idempotent — Feuil2 already signs them).
    - **Dropped (Feuil1-only, absent from Feuil2):** `250600006` GDES, `250600007` SMST, `250600005` TM + the **SGS `250600001`** row (its number is shared with TUNISIE MARITIME in Feuil1; Feuil2 only carries TM's) → **760 → 756**.
  - **Parser stats:** 41 clients · **756 factures = 756 rows** · **725 paid / 31 unpaid / 0 unknown** · `noReglement 0` · `nameMismatch 0` · 756 with Type · 756 with HT · **3 avoirs** (all negative, all paid): TUNISIE MARITIME `250600001` TTC −23 282,693 / HT −19 565,289 · GDES `250600003` −8 471,610 / −7 119,000 · SMST `250600004` −47 552,400 / −39 960,000.
  - **Totals (independent Atlas recomputation = dashboard exactly):** **Montant TTC payé 15 265 879,545 · impayé 624 449,318 · total 15 890 328,863** (HT total 13 596 926,589). Avoirs subtract by sign: without subtraction the total would read 16 048 942,269. (Previous: payé 15 266 302,045 · impayé 624 448,317 · total 15 890 750,362.)
  - **Re-imported** (cleared + uploaded) → DB clean state: **756 rows · 41 clients · 725 paid · 31 unpaid · 3 negative avoirs**. Browser verified: stat cards match exactly; **`maxPerInvoice = 1`** (every previously multi-payment facture now appears once); 12-column table in the new order — first row ALL SEAS `2650000 | 2506600369 | NAVIRE | HT 23 200,638 | TTC 27 050,997 | 19/06/2025 | solde 0,000 | paiement 05/08/2025 | V8697 | 250600267 | Payée`; paid/unpaid tints `rgb(217,239,223)` / `rgb(255,220,214)` visible without hover.
  - **Export `mode=all`** verified: 1 header (13 cols, + Année) + **756 data rows + 41 MONTANT TOTAL + 41 SOLDE TOTAL** footers; TTC sum 15 890 328,863. Temp analysis scripts (`verify-feuil2*.tmp.js`) removed.
  - Note: TUNISIE MARITIME's unpaid residual is now visible gross — `2506600036` unpaid solde 23 283,694 (pairs with the −23 282,693 avoir, net 1,001, the old `250600005` amount). 3 client names still have 2 comptes (STEG 6019300/8019301, SNDP 7016700/8194200, GROUPE CHIMIQUE TUNISIEN 2024201/6656200) → 41 groups.

- **Session 13 — UI refinement (ink colour + brand icon)**:
  - **Ink colour changed (user).** The petrol-teal ink `#0E3642` / `#0A2A33` was replaced with a **deep navy**: `--ink #1C3A5E` (text/buttons/borders), `--abyss #152C49` (topbar + hero plate), `--ink-2 #27496F` (unused, kept coherent); shadows re-based on the new `--abyss`; design comment updated to « encres marine ». Brass accents and green/red row tints untouched. Verified in the browser: topbar & hero `rgb(21,44,73)`, buttons `rgb(28,58,94)`, 756 rows, paid `rgb(217,239,223)` / unpaid `rgb(255,220,214)`.
  - **Logo experiments rejected (user).** Three PNGs were tried in the topbar (`ommp.png`, `Logo_OMMP.png`, `Logo_Office_de_la_marine_marchande_et_des_ports.png`). Measurements: the office logo is soft at topbar size (gradient 19.1 / 68 % fill / fine ring text → blurry), `Logo_OMMP.png` was the sharpest (gradient 39.3) but still rejected. `client/public/` cleared; **no image asset ships** and the favicon link was removed.
  - **Brand mark = Font Awesome icon (rule reaffirmed).** The topbar brand mark is a **Font Awesome ship** (`fa-solid fa-ship`) on the brass-rimmed 34 px tile (was the anchor). Iconography stays **FA-only, no emoji, no uploaded logo images for now**.

## 9. Next Steps

1. ✅ Backend + frontend running and verified against Atlas.
2. ✅ Re-upload behaviour = **append** (was replace-all), with duplicate-skipping.
3. ✅ Inline editing + Payées/Impayées filters + Montant/Solde totals per client (done this session).
4. ✅ Client collapse toggle + n° de facture search + editable Payée/Impayée column (done this session).
5. ✅ **Year organisation** (2025 / 2026 / 2027…) + manual row addition + Excel export (done this session).
6. ✅ **Month filter** (Date de facture) + **4 export options** (toutes / par année / par mois / par client) (done this session).
7. ✅ **Exports independent of the filters** — pickers ask the year / month / client, and **MONTANT TOTAL / SOLDE TOTAL appear under each client in all export types**; **🗑 delete per row** (done this session).
8. ✅ **Date de facture from Feuil2** (matched by N° Facture + Nom Client) + **Type column** from Feuil2 in the dashboard and all exports (done this session).
9. ✅ **Type filter** (Tous les types · … · Sans type) + **Montant total / payé / impayé stat cards** (follow all filters) + **« Montant TTC » rename & « Montant HT » column from Feuil2** (done this session).
10. ✅ **« 06_Avoir » rule** — Montant HT / Montant TTC stored negative (6 avoir invoices, 7 rows) (done this session).
11. ✅ **Design pass** — « Registre du port » visual identity: sea-ink + brass palette, Barlow / Barlow Condensed, all icons via Font Awesome (free, bundled offline) (done this session).
12. ✅ **Row colours always visible** (green paid / red unpaid at all times, not only on hover) + **one row per facture rule** (only the facture's first règlement is kept; second pièce/extra payment lines/page-break repeats are ignored → 760 rows, one per invoice, 0 duplicates) (done this session).
13. ✅ **Feuil2 = master list of factures** — one row per N° Facture built from Feuil2 (client name, N° compte, Type, HT, TTC, date), Feuil1 only completes solde / paiement / pièce / RC; factures absent from Feuil2 dropped (760 → 756), avoirs negative (done this session).
14. ✅ **Session 13 — UI refinement** — deep-navy ink (`#1C3A5E` / `#152C49`) replacing petrol-teal; uploaded logos rejected; brand mark = **Font Awesome ship** icon (`fa-solid fa-ship`) (done this session).
15. Optional: address the `xlsx` (SheetJS 0.18.5) high-severity `npm audit` advisory.
16. Deployment (not started).

### Handy commands

```powershell
# Parser check (no DB needed), from server/
$env:Path = "C:\Program Files\nodejs;$env:Path"
node scripts/parse-check.js "..\chiffre d'affaire 2025 et historique de regelement 2025 pour teste.xlsx" 2
node scripts/parse-check.js "..\<file>.xlsx" 0 inv 2506600722   # inspect one invoice
```

---

## 10. Règles UI / design (récapitulatif)

Standing constraints to keep every future change consistent:

- **Icons: Font Awesome only** (`@fortawesome/fontawesome-free`, bundled via npm) — **no emoji**. The topbar brand mark is an FA **ship** (`fa-solid fa-ship`); **no uploaded logo images for now** (the provided PNGs were rejected as not good enough).
- **Fonts bundled offline** via `@fontsource` (**Barlow** + **Barlow Condensed**) — no runtime CDN / network fonts.
- **Palette « Registre du port »:** **deep-navy ink** (`--ink #1C3A5E` / `--abyss #152C49`) + **brass** (`#C08A3D`, bright `#E3B75F`) on a cool blue-grey paper (`#F1F5F6`); paid = sea green (`#1E7A50`), unpaid = ember red (`#B23E2A`).
- **Paid / unpaid row tints always visible** — green `#d9efdf` / red `#ffdcd6` (hover `#c9e7d3` / `#ffcec5`).
- **No authentication**; **exports independent of the display filters**; **re-upload appends** with de-duplication.
