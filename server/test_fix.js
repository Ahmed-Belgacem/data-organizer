const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1']; const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
let byName=new Map(); let cur=null;
function normName(s){ return String(s||'').replace(/\s+/g,' ').trim().toLowerCase().replace(/[^\w\s]/g,'').replace(/\b(sarl|sa|sas|eurl|snc|sc|sca|sci|gmbh|ltd|inc|llc)\b/g,'').replace(/\s+/g,' ').trim(); }
for(let i=0;i<grid.length;i++){
  const row=grid[i]||[]; const a0=String(row[0]||''), a1=String(row[1]||''), a3=String(row[3]||'');
  const low=(a0+' '+a1+' '+a3).toLowerCase();
  const isClient=(low.indexOf('client:')>=0&&low.indexOf('nom du')>=0)||low.indexOf('numero clien')>=0||(a1.toLowerCase().indexOf('t:')>=0&&a3.toLowerCase().indexOf('nom du')>=0)||(low.indexOf('numeros de')>=0&&low.indexOf('client')>=0&&low.indexOf('nom du')>=0)||(a3.toLowerCase().indexOf('nom du client')>=0);
  if(isClient){
    let name='';
    const p1=a0.split(/nom du client\s*:/i); const p2=a3.split(/nom du client\s*:/i);
    if(p1.length===2) name=p1[1].trim(); else if(p2.length===2) name=p2[1].trim();
    else name=String(row[4]||'').trim();
    const nkey=normName(name);
    if(name){ if(!byName.has(nkey)){ cur={name,nkey,invoices:new Map()}; byName.set(nkey,cur);} else cur=byName.get(nkey); }
    continue;
  }
  if(!cur) continue;
  if(/^\d{11}$/.test(a0.trim())){
    const invNum=a0.trim();
    if(!cur.invoices.has(invNum)){ cur.invoices.set(invNum,{invoiceNumber:invNum,balance:null,payment:null}); }
    const inv=cur.invoices.get(invNum);
    const rowNext=grid[i+1]||[];
    if(inv.balance===null){ let b1=parseFloat(String(rowNext[12]||'').replace(/\s+/g,'').replace(/,/g,''))||parseFloat(String(rowNext[5]||'').replace(/\s+/g,'').replace(/,/g,'')); if(!isNaN(b1)) inv.balance=b1; }
    const hnext=String(rowNext[7]||''); if(hnext && /^[Vv]/.test(hnext.trim())) inv.payment={piece:hnext.trim()};
    continue;
  }
}
console.log(byName.size);
let total=0; for(let v of byName.values()) total+=v.invoices.size;
console.log(total);
