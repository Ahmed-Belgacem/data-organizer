const fs=require('fs');
const p=require('./src/parser/feuil1');
const buf=fs.readFileSync('C:/Users/FSOS/Pictures/test ai/chiffre d\'affaire et regement du 1981 au 12oct 2026.xlsx');
const r=p.parseWorkbook(buf);
console.log(r.rows.length, r.stats.clients, r.stats.paid, r.stats.unpaid, r.stats.unknown, r.stats.nameMismatch, r.stats.noReglement);
