const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const sheet=wb.Sheets['Feuil2'];
const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
console.log('total rows', grid.length);
for(let i=4960;i<4986;i++){
  const row=grid[i]||[];
  let cells=[]; for(const j of [2,4,5,7,9,13]) cells.push(j+':'+String(row[j]===undefined?'':row[j]));
  console.log(i+' >> '+cells.join(' | '));
}
// count invoice formats
let old=0, recent=0, other=0;
for(let i=14;i<grid.length;i++){ const row=grid[i]||[]; const inv=String(row[5]||'').trim(); if(!inv) continue; if(/_/.test(inv)) old++; else if(/^\d{9,13}$/.test(inv)) recent++; else other++; }
console.log('old',old,'recent',recent,'other',other);
