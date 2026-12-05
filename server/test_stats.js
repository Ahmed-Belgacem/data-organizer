const p=require('./src/parser/feuil1');
const fs=require('fs');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const r=p.parseWorkbook(buf);
console.log(JSON.stringify(r.stats,null,1));
console.log('first rows:');
for(let i=0;i<5;i++){ const x=r.rows[i]; console.log(JSON.stringify({c:x.clientName,inv:x.invoiceNumber,amt:x.amount,bal:x.balance,paid:x.paid,type:x.type,pay:x.paymentDate})); }
console.log('last rows:');
for(let i=r.rows.length-5;i<r.rows.length;i++){ const x=r.rows[i]; console.log(JSON.stringify({c:x.clientName,inv:x.invoiceNumber,amt:x.amount,bal:x.balance,paid:x.paid,type:x.type,pay:x.paymentDate})); }
