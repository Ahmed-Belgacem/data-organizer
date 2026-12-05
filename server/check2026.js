const p=require('./src/parser/feuil1');
const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const r=p.parseWorkbook(buf);
const y2026=r.rows.filter(x=>x.year===2026);
console.log('2026 rows', y2026.length, 'sample:');
for(let i=0;i<8;i++){ const x=y2026[i]; console.log(' ', x.clientNumber, x.clientName, x.invoiceNumber, x.invoiceDate, x.amount, x.balance, x.paymentDate, x.pieceNumber); }
// search a 2026 invoice in Feuil1
const wb=XLSX.read(buf,{type:'buffer'});
const grid=XLSX.utils.sheet_to_json(wb.Sheets['Feuil1'],{header:1,raw:false,defval:''});
const inv=y2026[0].invoiceNumber;
let found=[];
for(let i=0;i<grid.length;i++){ const row=grid[i]||[]; for(let j=0;j<10;j++){ if(String(row[j]||'').trim()===inv) found.push('r'+i+'c'+j); } }
console.log('Feuil1 occurrences of', inv, '=>', found.join(',')||'NONE');
// how many 2026 factures appear anywhere in Feuil1
const invSet=new Set(y2026.map(x=>x.invoiceNumber));
const colA=new Set(); for(let i=0;i<grid.length;i++){ const a=String((grid[i]||[])[0]||'').trim(); if(a) colA.add(a); }
let inF=0; for(const iv of invSet) if(colA.has(iv)) inF++;
console.log('2026 factures present in Feuil1 colA:', inF, '/', invSet.size);
