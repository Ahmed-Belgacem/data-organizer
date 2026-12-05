const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1']; const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
function normName(s){ return String(s||'').replace(/\s+/g,' ').trim().toLowerCase().replace(/[^\w\s]/g,'').replace(/\b(sarl|sa|sas|eurl|snc|sc|sca|sci|gmbh|ltd|inc|llc)\b/g,'').replace(/\s+/g,' ').trim(); }
let byName=new Map(); let cur=null;
for(let i=0;i<grid.length;i++){
  const row=grid[i]||[]; const a0=String(row[0]||''), a3=String(row[3]||'');
  const s=(a0+a3).toLowerCase();
  if(s.indexOf('nom du client')>=0){
    let name='';
    const p1=a0.split(/nom du client\s*:/i);
    const p2=a3.split(/nom du client\s*:/i);
    if(p1.length===2) name=p1[1].trim();
    else if(p2.length===2) name=p2[1].trim();
    else name=String(row[4]||'').trim();
    const nkey=normName(name);
    if(name && nkey){
      if(!byName.has(nkey)){ cur={name:nkey,invoices:new Map()}; byName.set(nkey,cur);} else cur=byName.get(nkey);
    } else {
      cur=null;
    }
    continue;
  }
  if(!cur) continue;
  if(/^\d{11}$/.test(String(a0).trim())){
    const inv=String(a0).trim();
    if(!cur.invoices.has(inv)) cur.invoices.set(inv,{});
  }
}
console.log(byName.size);
let t=0; for(let v of byName.values()) t+=v.invoices.size; console.log(t);
