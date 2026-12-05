#!/usr/bin/env node
/** Print the distinct 3-letter month tokens found in date cells of the report. */
const fs = require('fs');
const XLSX = require('xlsx');

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/months-check.js "<file.xlsx>"');
  process.exit(1);
}
const wb = XLSX.readFile(file);
const ws = wb.Sheets['Feuil1'];
const cells = Object.keys(ws).filter((k) => /^A\d+$/.test(k));
const months = new Set();
const samples = new Map();
const DATE_RE = /(\d{2})-([A-Za-z]{3})-(\d{2})/g;
for (const k of cells) {
  const line = String(ws[k].v || '');
  let m;
  while ((m = DATE_RE.exec(line))) {
    const mon = m[2].toUpperCase();
    months.add(mon);
    if (!samples.has(mon)) samples.set(mon, m[0]);
  }
}
console.log('months:', [...months].sort().join(', '));
for (const [mon, ex] of samples) console.log(`  ${mon}  e.g. ${ex}`);