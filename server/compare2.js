const p=require('./src/parser/feuil1');
const fs=require('fs');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const parsed=p.parseWorkbook(buf);
(async()=>{
  const res=await fetch('http://localhost:4000/api/invoices');
  const j=await res.json();
  const dbRows=[]; for(const c of j.clients) for(const r of c.rows) dbRows.push(r);
  const byInv=new Map(); for(const r of parsed.rows){ if(!byInv.has(r.invoiceNumber)) byInv.set(r.invoiceNumber,[]); byInv.get(r.invoiceNumber).push(r); }
  let sameY=0, diffY=0, shown=0;
  for(const r of dbRows){
    const cands=byInv.get(r.invoiceNumber)||[];
    const pr=cands.find(x=>x.clientNumber===r.clientNumber)||cands[0];
    if(!pr) continue;
    if(pr.invoiceDate===r.invoiceDate && pr.year===r.year){ sameY++; }
    else {
      diffY++;
      if(shown<15){ console.log('DIFFY inv',r.invoiceNumber,'DB',r.invoiceDate,'/',r.year,' PARSED',pr.invoiceDate,'/',pr.year); shown++; }
    }
  }
  console.log('sameYear',sameY,'diffYear',diffY);
})();
