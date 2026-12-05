const p=require('./src/parser/feuil1');
const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const reg=p.readFeuil1Reglements(buf);
let multi=0, single=0, maxc=0;
for(const [inv,arr] of reg.byInv){ if(arr.length>1){ multi++; if(arr.length>maxc) maxc=arr.length; } else single++; }
console.log('byInv unique', single, 'multi', multi, 'maxCand', maxc);
console.log('byKey', reg.byKey.size, 'byName', reg.byName.size);

// Now replicate Feuil2 extraction minimally to sample mismatches
const XLSXb=XLSX.read(buf,{type:'buffer'});
const sheet=XLSXb.Sheets['Feuil2'];
const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
function normName(s){ return String(s||'').replace(/\s+/g,' ').trim().toLowerCase().replace(/[^\w\s]/g,'').replace(/\b(sarl|sa|sas|eurl|snc|sc|sca|sci|gmbh|ltd|inc|llc)\b/g,'').replace(/\s+/g,' ').trim(); }
let shown=0;
for(let i=14;i<grid.length && shown<12;i++){
  const row=grid[i]||[]; const inv=String(row[5]||'').trim(); const nm=String(row[7]||'').trim();
  if(!inv||!nm) continue;
  const k=normName(nm);
  const k1=inv+'|'+k;
  if(reg.byKey.has(k1)) continue;
  if(reg.byInv.has(inv)){
    const arr=reg.byInv.get(inv);
    console.log('MISMATCH inv='+inv+' | feuil2="'+nm+'" ('+k+') | feuil1='+JSON.stringify(arr.map(a=>a.clientName)));
    shown++;
  }
}
