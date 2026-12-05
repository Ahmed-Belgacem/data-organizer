#!/usr/bin/env node
/**
 * Standalone parser check — no database required.
 *
 * Usage:
 *   node scripts/parse-check.js "<path-to.xlsx>" [sampleClients]
 */
const fs = require('fs');
const path = require('path');
const { parseWorkbook } = require('../src/parser/feuil1');

const file = process.argv[2];
const sampleClients = Number(process.argv[3] || 2);

if (!file) {
  console.error('Usage: node scripts/parse-check.js "<path-to.xlsx>" [sampleClients]');
  process.exit(1);
}
if (!fs.existsSync(file)) {
  console.error(`File not found: ${file}`);
  process.exit(1);
}

const buffer = fs.readFileSync(file);
const t0 = Date.now();
const { rows, clients, stats } = parseWorkbook(buffer);
const ms = Date.now() - t0;

console.log(`File      : ${path.basename(file)}`);
console.log(`Parsed in : ${ms} ms`);
console.log('--- stats ---');
console.log(stats);
console.log('--- integrity ---');
console.log('rows with amount   :', rows.filter((r) => r.amount !== null).length);
console.log('rows with no piece :', rows.filter((r) => !r.pieceNumber).length);
console.log('rows with no date  :', rows.filter((r) => !r.invoiceDate).length);

console.log(`\n--- first ${sampleClients} client(s) ---`);
for (const c of clients.slice(0, sampleClients)) {
  console.log(`\n### ${c.number} - ${c.name} (${c.invoices.length} invoices)`);
  const flat = rows.filter((r) => r.clientName === c.name && r.clientNumber === c.number);
  for (const r of flat.slice(0, 6)) {
    console.log(
      `   fact=${r.invoiceNumber} montant=${r.amount} solde=${r.balance} ` +
        `dateFacture=${r.invoiceDate} paiement=${r.paymentDate} piece=${r.pieceNumber} rc=${r.rcNumber}`
    );
  }
}

// Optional: `inv 2506600722` prints every row for that invoice number.
const invArg = process.argv.indexOf('inv');
if (invArg !== -1 && process.argv[invArg + 1]) {
  const want = process.argv[invArg + 1];
  const hits = rows.filter((r) => r.invoiceNumber === want);
  console.log(`\n--- rows for invoice ${want} (${hits.length}) ---`);
  for (const r of hits) {
    console.log(
      `   ${r.clientName} | fact=${r.invoiceNumber} montant=${r.amount} solde=${r.balance} ` +
        `dateFacture=${r.invoiceDate} due=${r.dueDateRaw} paiement=${r.paymentDate} ` +
        `piece=${r.pieceNumber} rc=${r.rcNumber}`
    );
  }
}

if (process.argv.includes('nulls')) {
  console.log('\n--- rows with unknown balance (first 20) ---');
  const nulls = rows.filter((r) => r.balance === null);
  console.log('total unknown-balance rows:', nulls.length);
  for (const r of nulls.slice(0, 20)) {
    console.log(
      `   ${r.clientName} | fact=${r.invoiceNumber} montant=${r.amount} solde=${r.balance} ` +
        `due=${r.dueDateRaw} piece=${r.pieceNumber}`
    );
  }
}
