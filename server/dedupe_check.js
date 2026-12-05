const p=require('./src/parser/feuil1');
const fs=require('fs');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const parsed=p.parseWorkbook(buf);
(async()=>{
  const j=await (await fetch('http://localhost:4000/api/invoices')).json();
  const dbRows=[]; for(const c of j.clients) for(const r of c.rows) dbRows.push(r);
  const dbCI=new Set(dbRows.map(r=>r.clientNumber+'|'+r.invoiceNumber));
  const parsedCI=parsed.rows.map(r=>r.clientNumber+'|'+r.invoiceNumber);
  const parsedCIset=new Set(parsedCI);
  let skip=0; for(const k of parsedCI) if(dbCI.has(k)) skip++;
  console.log('parsed rows', parsed.rows.length);
  console.log('DB rows', dbRows.length, 'dbCI', dbCI.size);
  console.log('parsed rows whose clientNumber|invoiceNumber already in DB:', skip);
  console.log('=> would add', parsed.rows.length - skip);
  // duplicate client|invoice within parsed?
  console.log('parsed distinct client|invoice', parsedCIset.size);
})();
