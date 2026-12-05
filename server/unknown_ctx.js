const p=require('./src/parser/feuil1');
const fs=require('fs'); const XLSX=require('xlsx');
const file="C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx";
const buf=fs.readFileSync(file);
const r=p.parseWorkbook(buf);
const unk=r.rows.filter(x=>x.balance===null && x.year>=2021 && x.year<=2025);
console.log('unknown 2021-2025:', unk.length);
const wb=XLSX.read(buf,{type:'buffer'});
const grid=XLSX.utils.sheet_to_json(wb.Sheets['Feuil1'],{header:1,raw:true,defval:''});
let shown=0;
for(const u of unk){
  // find invoice row
  let idx=-1; for(let i=0;i<grid.length;i++){ if(String((grid[i]||[])[0]||'').trim()===u.invoiceNumber){ idx=i; break; } }
  if(idx<0){ console.log('NOT IN FEUIL1', u.invoiceNumber, u.clientName); continue; }
  if(shown>=8) continue;
  console.log('--- inv',u.invoiceNumber,'client',u.clientName,'row',idx);
  for(let i=idx;i<=idx+2;i++){ const row=grid[i]||[]; let c=[]; for(let j=0;j<13;j++) c.push(j+':'+String(row[j]===undefined?'':row[j])); console.log('  '+i+' >> '+c.join(' | ')); }
  shown++;
}
