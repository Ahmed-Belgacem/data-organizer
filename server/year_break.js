const p=require('./src/parser/feuil1');
const fs=require('fs');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const r=p.parseWorkbook(buf);
const byYear=new Map();
for(const row of r.rows){
  const y=row.year||'?';
  if(!byYear.has(y)) byYear.set(y,{n:0,paid:0,unpaid:0,unknown:0,noPay:0});
  const o=byYear.get(y); o.n++;
  if(row.balance===0) o.paid++; else if(row.balance===null) o.unknown++; else o.unpaid++;
  if(!row.paymentDate) o.noPay++;
}
const keys=[...byYear.keys()].sort();
console.log('year | rows | paid | unpaid | unknown | noPay');
for(const k of keys){ const o=byYear.get(k); console.log(k+' | '+o.n+' | '+o.paid+' | '+o.unpaid+' | '+o.unknown+' | '+o.noPay); }
// payment date format sample
const paySamples=new Set();
for(const row of r.rows){ if(row.paymentDate){ paySamples.add(row.paymentDate); if(paySamples.size>=15) break; } }
console.log('paymentDate samples:', [...paySamples].join(' , '));
