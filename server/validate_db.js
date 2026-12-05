const p=require('./src/parser/feuil1');
const fs=require('fs');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const parsed=p.parseWorkbook(buf);
function rowKey(r){ return [r.clientNumber,r.invoiceNumber,r.pieceNumber,r.amount,r.paymentDate].join('|'); }

(async()=>{
  const res=await fetch('http://localhost:4000/api/invoices');
  const j=await res.json();
  const dbRows=[];
  for(const c of j.clients) for(const r of c.rows) dbRows.push(r);
  console.log('DB rows', dbRows.length, 'parsed rows', parsed.rows.length);

  const dbByInv=new Map();
  for(const r of dbRows){ if(!dbByInv.has(r.invoiceNumber)) dbByInv.set(r.invoiceNumber,[]); dbByInv.get(r.invoiceNumber).push(r); }
  const parsedByInv=new Set(parsed.rows.map(r=>r.invoiceNumber));

  // overlap by invoice number
  let overlap=0; for(const inv of dbByInv.keys()) if(parsedByInv.has(inv)) overlap++;
  console.log('DB invoice numbers', dbByInv.size, 'overlap with parsed', overlap);

  // full key dedupe
  const dbKeys=new Set(dbRows.map(rowKey));
  const parsedKeys=parsed.rows.map(rowKey);
  let dupKeys=0; for(const k of parsedKeys) if(dbKeys.has(k)) dupKeys++;
  console.log('parsed rows whose full key already in DB:', dupKeys);

  // Show a few DB rows that are NOT found by invoice in parsed, and difference samples
  let shown=0;
  for(const r of dbRows){
    if(!parsedByInv.has(r.invoiceNumber)){
      console.log('DB-only inv', r.invoiceNumber, r.clientName, r.pieceNumber, r.amount, r.paymentDate);
      if(++shown>=10) break;
    }
  }

  // Compare fields for 10 overlapping invoices
  console.log('--- field comparison (db vs parsed) ---');
  let n=0;
  for(const r of dbRows){
    if(!parsedByInv.has(r.invoiceNumber)) continue;
    const pr=parsed.rows.find(x=>x.invoiceNumber===r.invoiceNumber);
    if(!pr) continue;
    const same = (r.clientNumber==pr.clientNumber)&&(r.clientName==pr.clientName)&&(r.amount==pr.amount)&&(r.balance==pr.balance)&&(r.paymentDate==pr.paymentDate)&&(r.pieceNumber==pr.pieceNumber)&&(r.rcNumber==pr.rcNumber);
    if(!same){
      console.log('DIFF inv',r.invoiceNumber);
      console.log('  DB     ',JSON.stringify({c:r.clientNumber,n:r.clientName,amt:r.amount,bal:r.balance,pay:r.paymentDate,pc:r.pieceNumber,rc:r.rcNumber,type:r.type}));
      console.log('  PARSED ',JSON.stringify({c:pr.clientNumber,n:pr.clientName,amt:pr.amount,bal:pr.balance,pay:pr.paymentDate,pc:pr.pieceNumber,rc:pr.rcNumber,type:pr.type}));
      if(++n>=12) break;
    }
  }
  if(n===0) console.log('all overlapping rows identical on compared fields');
})();
