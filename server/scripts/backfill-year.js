#!/usr/bin/env node
/**
 * One-time migration: set `year` on documents stored before the year
 * organisation feature existed. Year = invoiceDate year, else paymentDate
 * year (DD-MMM-YY), else the current year.
 *
 * Usage: node scripts/backfill-year.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Invoice = require('../src/models/Invoice');

function yearFrom(d) {
  const y = Number(String(d.invoiceDate || '').slice(0, 4));
  if (y) return y;
  const m = /^(\d{2})-([A-Za-z]{3})-(\d{2})$/.exec(String(d.paymentDate || ''));
  if (m) return 2000 + Number(m[3]);
  return new Date().getFullYear();
}

(async () => {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const docs = await Invoice.find().lean();
  let updated = 0;
  for (const d of docs) {
    const y = yearFrom(d);
    if (d.year !== y) {
      await Invoice.updateOne({ _id: d._id }, { $set: { year: y } });
      updated += 1;
    }
  }
  console.log(`backfilled year on ${updated}/${docs.length} documents`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});