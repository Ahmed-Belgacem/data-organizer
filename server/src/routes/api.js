const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const XLSX = require('xlsx');

const Invoice = require('../models/Invoice');
const { parseWorkbook } = require('../parser/feuil1');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

/** Identity key used to avoid importing duplicate rows (one row per facture). */
function rowKey(r) {
  const client = r.clientNumber || r.clientName || '';
  return [client, r.invoiceNumber].join('|');
}

/** Year for a manually entered row: invoice year -> payment year -> current year. */
function yearFromParts(invoiceDate, paymentDate) {
  const y = Number(String(invoiceDate || '').slice(0, 4));
  if (y) return y;
  const m = /^(\d{2})-([A-Za-z]{3})-(\d{2})$/.exec(String(paymentDate || ''));
  if (m) return 2000 + Number(m[3]);
  return new Date().getFullYear();
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * POST /api/upload
 * multipart/form-data, field name: "file"
 * Parses the workbook and ADDS the new rows to the existing data.
 * Rows that are identical (client / invoice / pièce / montant / date de paiement)
 * to an already stored row are skipped so re-importing a file never duplicates.
 */
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded (field "file").' });

    const { rows, stats } = parseWorkbook(req.file.buffer);
    const batch = crypto.randomUUID();

    // Append strategy: keep existing data, add only rows that don't exist yet.
    const existing = await Invoice.find()
      .select('clientNumber invoiceNumber pieceNumber amount paymentDate')
      .lean();
    const seen = new Set(existing.map((e) => rowKey(e)));
    const fresh = rows.filter((r) => !seen.has(rowKey(r)));
    const skipped = rows.length - fresh.length;

    if (fresh.length) {
      await Invoice.insertMany(fresh.map((r) => ({ ...r, uploadBatch: batch })));
    }

    res.json({
      ok: true,
      batch,
      fileName: req.file.originalname,
      added: fresh.length,
      skipped,
      stats: { ...stats, added: fresh.length, skipped },
    });
  } catch (err) {
    console.error('upload failed:', err);
    res.status(500).json({ error: 'Failed to parse/import file', detail: String(err.message || err) });
  }
});

const SORT = { clientName: 1, invoiceNumber: 1, pieceNumber: 1 };

/**
 * GET /api/invoices
 * Returns the dataset grouped by client (for the dashboard).
 */
router.get('/invoices', async (req, res) => {
  try {
    const docs = await Invoice.find({}).sort(SORT).lean();

    const map = new Map();
    for (const d of docs) {
      const key = `${d.clientNumber}|${d.clientName}`;
      if (!map.has(key)) {
        map.set(key, { clientNumber: d.clientNumber, clientName: d.clientName, rows: [] });
      }
      map.get(key).rows.push({
        id: String(d._id),
        clientName: d.clientName,
        clientNumber: d.clientNumber,
        invoiceNumber: d.invoiceNumber,
        type: d.type,
        amount: d.amount,
        amountHT: d.amountHT ?? null,
        invoiceDate: d.invoiceDate,
        balance: d.balance,
        paid: d.paid,
        paymentDate: d.paymentDate,
        pieceNumber: d.pieceNumber,
        rcNumber: d.rcNumber,
        year: d.year,
      });
    }

    res.json({ clients: Array.from(map.values()), total: docs.length });
  } catch (err) {
    console.error('GET /invoices failed:', err);
    res.status(500).json({ error: String(err.message || err) });
  }
});

/** GET /api/stats */
router.get('/stats', async (req, res) => {
  try {
    const [total, unpaid, clientGroups] = await Promise.all([
      Invoice.countDocuments({}),
      Invoice.countDocuments({ paid: false }),
      Invoice.aggregate([
        { $group: { _id: { n: '$clientNumber', name: '$clientName' } } },
        { $count: 'n' },
      ]),
    ]);
    const clients = clientGroups[0]?.n || 0;
    res.json({ total, unpaid, paid: total - unpaid, clients });
  } catch (err) {
    res.status(500).json({ error: String(err.message || err) });
  }
});

// Fields editable from the dashboard.
const STRING_FIELDS = [
  'clientName',
  'clientNumber',
  'invoiceNumber',
  'type',
  'invoiceDate',
  'dueDateRaw',
  'paymentDate',
  'pieceNumber',
  'rcNumber',
];
const NUMBER_FIELDS = ['amount', 'amountHT', 'balance'];

function coerceNumber(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(String(v).replace(/[\s\u00a0]/g, '').replace(',', '.'));
  return Number.isNaN(n) ? NaN : n;
}

/**
 * POST /api/invoices
 * Adds one row manually (the 9 columns of the dashboard).
 */
router.post('/invoices', async (req, res) => {
  try {
    const b = req.body || {};
    const doc = {
      clientName: String(b.clientName || '').trim(),
      clientNumber: String(b.clientNumber || '').trim(),
      invoiceNumber: String(b.invoiceNumber || '').trim(),
      type: String(b.type || '').trim(),
      amount: null,
      invoiceDate: String(b.invoiceDate || '').trim(),
      balance: null,
      paymentDate: String(b.paymentDate || '').trim(),
      pieceNumber: String(b.pieceNumber || '').trim(),
      rcNumber: String(b.rcNumber || '').trim(),
    };
    if (!doc.clientName && !doc.clientNumber) {
      return res.status(400).json({ error: 'Nom de client ou numéro de client requis.' });
    }
    if (!doc.invoiceNumber) {
      return res.status(400).json({ error: 'Numéro de facture requis.' });
    }
    for (const k of ['amount', 'amountHT', 'balance']) {
      const n = coerceNumber(b[k]);
      if (Number.isNaN(n)) return res.status(400).json({ error: `Valeur invalide pour « ${k} »` });
      doc[k] = n;
    }
    doc.paid = doc.balance === 0;
    doc.paidOverride = null;
    doc.year = yearFromParts(doc.invoiceDate, doc.paymentDate);

    const created = await Invoice.create(doc);
    res.json({ ok: true, id: String(created._id), year: created.year });
  } catch (err) {
    console.error('POST /invoices failed:', err);
    res.status(500).json({ error: String(err.message || err) });
  }
});

/**
 * PATCH /api/invoices/:id
 * Partial update of a single row (any subset of the editable fields).
 */
router.patch('/invoices/:id', async (req, res) => {
  try {
    const patch = {};
    for (const k of STRING_FIELDS) {
      if (k in req.body) patch[k] = req.body[k] == null ? '' : String(req.body[k]);
    }
    for (const k of NUMBER_FIELDS) {
      if (k in req.body) {
        const n = coerceNumber(req.body[k]);
        if (Number.isNaN(n)) {
          return res.status(400).json({ error: `Valeur invalide pour « ${k} »` });
        }
        patch[k] = n;
      }
    }
    if ('status' in req.body) {
      const st = String(req.body.status);
      if (st === 'paid') {
        patch.paid = true;
        patch.paidOverride = true;
      } else if (st === 'unpaid') {
        patch.paid = false;
        patch.paidOverride = false;
      } else {
        return res.status(400).json({ error: 'Statut invalide (attendu: paid | unpaid)' });
      }
    }

    if (!Object.keys(patch).length) {
      return res.status(400).json({ error: 'Aucun champ à mettre à jour' });
    }
    // `paid` is derived from the balance unless manually overridden from the dashboard.
    if ('balance' in patch) {
      patch.paid = patch.balance === 0;
      patch.paidOverride = null; // manual status resets to automatic when Solde is edited
    }

    const doc = await Invoice.findByIdAndUpdate(req.params.id, patch, {
      new: true,
      runValidators: true,
    }).lean();
    if (!doc) return res.status(404).json({ error: 'Ligne introuvable' });

    res.json({ ok: true, id: String(doc._id) });
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ error: 'Ligne introuvable' });
    console.error('PATCH /invoices failed:', err);
    res.status(500).json({ error: String(err.message || err) });
  }
});

/** DELETE /api/invoices — clear all data */
router.delete('/invoices', async (req, res) => {
  try {
    const { deletedCount } = await Invoice.deleteMany({});
    res.json({ ok: true, deletedCount });
  } catch (err) {
    res.status(500).json({ error: String(err.message || err) });
  }
});

/** DELETE /api/invoices/:id — delete a single row */
router.delete('/invoices/:id', async (req, res) => {
  try {
    const doc = await Invoice.findByIdAndDelete(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: 'Ligne introuvable' });
    res.json({ ok: true, deleted: true, id: String(doc._id) });
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ error: 'Ligne introuvable' });
    console.error('DELETE /invoices/:id failed:', err);
    res.status(500).json({ error: String(err.message || err) });
  }
});

const HEADERS = [
  'Nom de client',
  'Numéro de client',
  'Numéro de facture',
  'Type',
  'Montant HT',
  'Montant TTC',
  'Date de facture',
  'Solde',
  'Date de paiement',
  'Numéro de pièce',
  'Numéro RC',
  'Statut',
  'Année',
];

const MONTH_LABELS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

/** Excel sheet names: <= 31 chars, no [ ] : * ? / \ */
function sanitizeSheet(name) {
  return String(name).replace(/[\[\]:*?/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Sheet';
}

/** Safe name for a downloaded file (accents removed). */
function fileSafe(name) {
  return (
    String(name)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w.\-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'client'
  );
}

/**
 * Build the sheet rows: each client (grouped by number|name, same as the
 * dashboard) followed by two totals lines "MONTANT TOTAL" / "SOLDE TOTAL"
 * (each invoice counted once, like the dashboard's per-client totals).
 */
function groupedAoa(docs) {
  const groups = new Map();
  for (const d of docs) {
    const key = `${d.clientNumber}|${d.clientName}`;
    if (!groups.has(key)) {
      groups.set(key, { name: d.clientName, num: d.clientNumber, rows: [], seen: new Map(), amount: 0, balance: 0 });
    }
    const g = groups.get(key);
    g.rows.push([
      d.clientName,
      d.clientNumber,
      d.invoiceNumber,
      d.type ?? '',
      d.amountHT ?? '',
      d.amount ?? '',
      d.invoiceDate,
      d.balance ?? '',
      d.paymentDate,
      d.pieceNumber,
      d.rcNumber,
      d.paid ? 'Payée' : 'Impayée',
      d.year ?? '',
    ]);
    if (!g.seen.has(d.invoiceNumber)) {
      g.seen.set(d.invoiceNumber, true);
      if (typeof d.amount === 'number') g.amount += d.amount;
      if (typeof d.balance === 'number') g.balance += d.balance;
    }
  }
  const aoa = [HEADERS];
  const idxTTC = HEADERS.indexOf('Montant TTC');
  const idxSolde = HEADERS.indexOf('Solde');
  for (const g of groups.values()) {
    for (const row of g.rows) aoa.push(row);
    const tot = HEADERS.map(() => '');
    tot[0] = 'MONTANT TOTAL';
    tot[idxTTC] = g.amount;
    const bal = HEADERS.map(() => '');
    bal[0] = 'SOLDE TOTAL';
    bal[idxSolde] = g.balance;
    aoa.push(tot, bal);
  }
  return aoa;
}

function appendGroupedSheet(wb, name, docs) {
  const ws = XLSX.utils.aoa_to_sheet(groupedAoa(docs));
  ws['!cols'] = HEADERS.map((_, i) => ({ wch: [30, 16, 16, 14, 14, 12, 16, 12, 16, 16, 16, 12, 8][i] || 14 }));
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheet(name));
}

function sendWorkbook(res, wb, fname) {
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
  res.send(buf);
}

/**
 * GET /api/export?mode=all|year|month|client&year=&month=&clientName=&clientNumber=
 *
 * Exports are independent from the dashboard filters — the choice is made
 * here (or by the app's pickers):
 *   mode=all    -> everything, MONTANT TOTAL / SOLDE TOTAL under each client
 *   mode=year   -> year required (=2025): that year alone, totals under each client
 *   mode=month  -> month required (1-12): that month, totals under each client
 *   mode=client -> clientName (+ clientNumber) required: that client's data,
 *                  MONTANT TOTAL / SOLDE TOTAL at the bottom
 */
router.get('/export', async (req, res) => {
  try {
    const { mode = 'all', year, month, clientName, clientNumber } = req.query;
    const q = {};

    const wb = XLSX.utils.book_new();
    let fname = 'factures_toutes.xlsx';

    if (mode === 'client') {
      if (!clientName) return res.status(400).json({ error: 'Client requis (clientName).' });
      q.clientName = String(clientName);
      if (clientNumber) q.clientNumber = String(clientNumber);
      const docs = await Invoice.find(q).sort(SORT).lean();
      if (!docs.length) return res.status(404).json({ error: 'Aucune donnée pour ce client.' });
      appendGroupedSheet(wb, clientName, docs);
      fname = `factures_${fileSafe(clientName)}.xlsx`;
    } else if (mode === 'year') {
      if (!/^\d{4}$/.test(String(year || ''))) {
        return res.status(400).json({ error: 'Année requise (ex : 2025).' });
      }
      q.year = Number(year);
      const docs = await Invoice.find(q).sort(SORT).lean();
      appendGroupedSheet(wb, `Factures ${year}`, docs);
      fname = `factures_annee_${year}.xlsx`;
    } else if (mode === 'month') {
      const mo = Number(month);
      if (!Number.isInteger(mo) || mo < 1 || mo > 12) {
        return res.status(400).json({ error: 'Mois invalide (attendu 1-12).' });
      }
      // rows whose Date de facture falls in that month (regex avoids date-conversion errors)
      q.invoiceDate = { $regex: new RegExp(`^\\d{4}-${String(mo).padStart(2, '0')}-`) };
      const docs = await Invoice.find(q).sort(SORT).lean();
      appendGroupedSheet(wb, `Factures ${MONTH_LABELS[mo - 1]}`, docs);
      fname = `factures_mois_${MONTH_LABELS[mo - 1].toLowerCase()}.xlsx`;
    } else {
      // mode all — everything
      const docs = await Invoice.find({}).sort(SORT).lean();
      appendGroupedSheet(wb, 'Factures', docs);
      fname = 'factures_toutes.xlsx';
    }

    sendWorkbook(res, wb, fname);
  } catch (err) {
    console.error('GET /export failed:', err);
    res.status(500).json({ error: String(err.message || err) });
  }
});

module.exports = router;
