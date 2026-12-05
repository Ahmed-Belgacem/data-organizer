const mongoose = require('mongoose');

const InvoiceSchema = new mongoose.Schema(
  {
    clientName: { type: String, index: true },
    clientNumber: String,
    invoiceNumber: { type: String, index: true },
    type: String,             // Feuil2 "Type" (NAVIRE, ACCES, FOURNITURE EAU, …)
    amount: Number,           // field 4 Montant (TTC) — col E
    amountHT: Number,         // Feuil2 "Montant HT" (matched by invoice + client)
    invoiceDate: String,      // field 5 (ISO yyyy-mm-dd, = due date - 30 days)
    dueDateRaw: String,       // raw échéance from the report (DD-MMM-YY)
    balance: Number,          // field 6 Solde (0 => paid)
    paid: Boolean,            // effective status; mirrors balance at import
    paidOverride: { type: Boolean, default: null }, // manual Payée/Impayée set from the dashboard
    paymentDate: String,      // field 7
    pieceNumber: String,      // field 8 (starts with V usually)
    rcNumber: String,         // field 9
    year: { type: Number, index: true }, // organisation year (2025 / 2026 / 2027 …)
    uploadBatch: { type: String, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Invoice', InvoiceSchema);
