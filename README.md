# Invoice Dashboard (Factures)

A 2-page web app:

1. **Importer** (Submit) — upload the Excel report.
2. **Tableau de bord** (Dashboard) — invoices grouped by **Nom de client**, as a 9-column
   horizontal table, with rows coloured **green = paid** (`Solde == 0`) and
   **red = unpaid** (`Solde != 0`).

Stack: **React (Vite)** + **Node/Express** + **MongoDB Atlas**.

---

## Design

**« Registre du port »** — a commercial billing ledger for a port authority:

- **Palette:** petrol-teal ink (`#0E3642` / `#0A2A33`) + nautical brass (`#C08A3D`, bright `#E3B75F`) on a
  cool blue-grey paper (`#F1F5F6`). Paid = muted sea green, unpaid = muted ember red.
- **Type:** **Barlow** (interface) + **Barlow Condensed** (stat / table instruments), bundled with
  `@fontsource` so the app works offline — no runtime CDN.
- **Icons:** **Font Awesome 6 free** (`@fortawesome/fontawesome-free`, bundled via npm). No emoji.
  The icon font and both typefaces ship inside the build (see `client/dist/assets`).

The one deliberately memorable element is the **Montant total** readout: brass numerals on a dark
ink plate in the stat strip. Everything else stays quiet — hairlines, sentence-case labels, a thin
paid/unpaid signal bar per client, and pale row tints with inset status edges.

## Project layout

```
web/
  STATUS.md                 project log / session tracker
  scripts/                  Python analysis + parser prototype tools
  server/                   Node + Express + Mongoose API
    src/
      index.js              app entry
      db.js                 MongoDB connection
      models/Invoice.js     Mongoose model
      parser/feuil1.js      Excel (Feuil1) parser
      routes/api.js         /api/upload, /api/invoices, /api/stats
  client/                   React (Vite) frontend
    src/
      App.jsx               tab shell
      api.js                fetch helpers
      pages/SubmitPage.jsx
      pages/DashboardPage.jsx
      components/ClientTable.jsx
      components/AddRowForm.jsx
      components/ExportPickers.jsx
      styles.css
```

---

## The 9 fields

| # | Field | Source |
| - | ----- | ------ |
| 1 | Nom de client | client header `Nom du client` (Feuil1) |
| 2 | Numero de client | client header `Numéro client` (Feuil1) |
| 3 | Numero de facture | col A (Feuil1) |
| — | **Type** | Feuil2 `Type` (matched by invoice + client) |
| 4 | **Montant HT** | Feuil2 `Montant HT` (matched by invoice + client) |
| 5 | Montant TTC | col E (Feuil1), legacy name « Montant » |
| 6 | Date de facture | Feuil2 `Date Facture` (matched by `N° Facture` + `Nom Client`) |
| 7 | Solde | col F (Feuil1) (`0` = paid) |
| 8 | Date de paiement | col G (Feuil1) |
| 9 | Numero de piece | col H / `V…` token (Feuil1) |
| 10 | Numero RC | col I (number next to the piece) (Feuil1) |

> **Date de facture rule:** the date is **no longer** computed as `échéance − 30 days`. It is taken
> directly from the **Feuil2 ("ETAT DES FACTURES")** sheet of the same workbook, looking up the row
> whose `N° Facture` and `Nom Client` match the invoice. Each invoice also gets its **Type**
> (NAVIRE, ACCES, FOURNITURE EAU, MARCHANDISE, …) and its **Montant HT** from Feuil2. Only the few
> invoices missing from Feuil2 fall back to `échéance − 30 days`, with an empty Type and no Montant HT.
>
> **Avoir rule (`06_Avoir`):** when an invoice's Feuil2 `Type` is **`06_Avoir`** (or the invoice line
> carries the `06_Avoir` token in Feuil1), its **Montant HT and Montant TTC are always stored
> negative** — e.g. `250600003` TTC `−8 471,610` / HT `−7 119,000`. (In the current file: 6 avoir
> invoices, 7 rows, 3 of which also have a Feuil2 Type/HT.)

Rows are emitted **one per payment/piece** (an invoice with 3 pieces → 3 rows).

---

## Setup

### 1. Prerequisites
- **Node.js 20.19+** (or 22.12+) — required by Vite 8 — install from https://nodejs.org
- A **MongoDB Atlas** cluster + connection string

### 2. Backend

```bash
cd server
npm install
copy .env.example .env      # Windows (or: cp on mac/linux)
# edit .env and paste your MONGODB_URI
npm run dev
```

API runs on `http://localhost:4000`.

### 3. Frontend

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` (Vite picks another port if 5173 is busy). The dev server proxies `/api` to the backend.

---

## Utility scripts (no server needed)

From `server/`:

```bash
# Parse a workbook and print stats + a sample of clients
node scripts/parse-check.js "..\<file>.xlsx" 2
# Inspect every row of one invoice
node scripts/parse-check.js "..\<file>.xlsx" 0 inv 2506600722
# Check the MongoDB Atlas connection
node scripts/db-check.js
```

---

## API

| Method | Path | Purpose |
| ------ | ---- | ------- |
| POST | `/api/upload` | multipart `file` → parse & **append** to dataset (no replace) |
| GET | `/api/invoices` | grouped-by-client dataset (dashboard) |
| POST | `/api/invoices` | add one row manually (9 columns) |
| PATCH | `/api/invoices/:id` | edit a row (partial update) |
| DELETE | `/api/invoices/:id` | delete a single row |
| GET | `/api/stats` | totals (clients / paid / unpaid) |
| GET | `/api/export` | download an organised `.xlsx` — `?mode=all\|year\|month\|client&year=&month=&clientName=&clientNumber=` |
| DELETE | `/api/invoices` | clear all data |

> Re-upload behaviour: each upload **adds** the file's rows to the existing data — nothing is
> replaced. Rows identical to one already stored (client / invoice / pièce / montant / date de
> paiement) are skipped, so importing the same file twice never duplicates.

---

## Year & month organisation

Each row is tagged with a **year** (from `Date de facture`; fallback: `Date de paiement`).
The dashboard shows a year selector (**Toutes · 2026 · 2025 · 2024 …**) as soon as more than one
year is present, so data from 2026 lives under 2026, data from 2027 under 2027, etc. (with the
current 2025 file, every row is 2025, so the pills are hidden). Manually added rows without a date
go into the current year. Existing rows that predate the feature were backfilled once via
`server/scripts/backfill-year.js`.

There is also a **month selector** (Tous les mois · Janvier … Décembre) that filters by the
month of `Date de facture` — e.g. all factures of June — and a **type selector** (Tous les types ·
NAVIRE · ACCES · FOURNITURE EAU … · Sans type) that filters by the Feuil2 `Type`. Month, type and
year combine with the état buttons and the two search boxes.

Above the tables, three amount cards show the current view (one amount per invoice per client,
like the client totals) and **follow all the filters** (year, month, type, Payées/Impayées,
client & n° facture searches): **Montant payé** + **Montant impayé** = **Montant total**.

## Exporting to Excel

Click **⬇ Exporter ▾** on the dashboard — **the exports are independent of the dashboard filters**:
for « Par année », « Par mois » and « Par client » the app asks you what to export with a small
picker (the years present in the data · the 12 months · a searchable client list). « Tout exporter »
downloads everything directly.

| Option | Workbook content |
| ------ | ---------------- |
| 📦 **Tout exporter** | everything, grouped by client — sheet **Factures** |
| 🗓 **Par année** | asks which year → that year alone (sheet `Factures 2024`…) |
| 📅 **Par mois** | asks which month → the factures of that month (sheet `Factures Juin`…) |
| 👥 **Par client** | asks which client → that client only (sheet named after the client) |

In **every export type**, each client's rows are followed by two footer lines —
**MONTANT TOTAL** under the **Montant TTC** column and **SOLDE TOTAL** under the **Solde** column
(each invoice counted once, like the dashboard's client totals).

Downloaded filenames: `factures_toutes.xlsx`, `factures_annee_<année>.xlsx`,
`factures_mois_<mois>.xlsx`, `factures_<client>.xlsx`. Exported dates are kept as ISO
(`2025-06-30`) / report (`30-JUIN-25`) formats for Excel.

## Adding rows manually

Click **➕ Ajouter une ligne** on the dashboard: a form opens with the 9 data columns + Type +
Montant HT. Fields marked `*` are required, numbers accept `1234,56`, dates accept `jj/mm/aaaa`.
A row with an empty or non-zero Solde is shown as **impayée**. The new row appears grouped under
its client.

---

## Editing data

- On the dashboard, **click any cell** to edit it inline — text fields accept raw text, numeric fields
  accept `1234,56` / `1234.56`, dates accept `jj/mm/aaaa` (payment dates are stored back as the
  report's `JJ-MMM-AA` format).
- **Enter** or **clicking away** saves the change to MongoDB; **Esc** cancels.
- Editing `Solde` to `0` marks the row paid (green); any other value marks it unpaid (red) and the
  client totals / stat cards update automatically.
- The last column **Payée / Impayée** shows the automatic status. Click the pill to **manually
  override** it (green = payée, red = impayée) — editing `Solde` afterwards switches back to
  automatic.
- Next to the pill, a **🗑 button deletes the row** (a confirmation dialog asks first; the row is
  removed from MongoDB and the totals / stat cards update).
- Each client header shows **Montant TTC** and **Solde total** (each invoice counted once). **Click anywhere on a client header** (or the ▾/▸ button) to collapse the table and keep only the header.
- Search: one box filters by **client** name/number, the other by **n° de facture**.
- Filter buttons: **Toutes · Payées · Impayées**, plus a **year selector** (Toutes · 2026 · 2025 · …), a **month selector** (mois de la date de facture) and a **type selector** (Tous les types · NAVIRE · ACCES · … · Sans type).

---

## Notes

- Only **Feuil1** of the workbook is read for the history lines (the report stored as fixed-width text in column A); the **Feuil2 ("ETAT DES FACTURES")** sheet is read as a lookup to attach the true **Date de facture** and the **Type** of each invoice (matched by `N° Facture` + `Nom Client`).
- **Parser robustness:** the report repeats an invoice across page breaks and repeats a client
  header on every page. Invoices are merged by number **within a client**, so the amount/échéance
  from the first occurrence is kept and all règlements are collected; identical
  `(piece, rc, date)` payments are de-duplicated.
- **Piece rule:** prefer a `V…` token (incl. `VH…`); otherwise use column H (accepts `V…`, digits
  like `0000068`, or a chèque-style `26/600722`). The next token is the RC.
- `scripts/` contains the Python prototypes used to reverse-engineer the format and the colour
  mapping (Pillow + Windows OCR). They are not needed to run the app.
- The API stores data in the `invoice_dashboard` database (see `server/.env`).
