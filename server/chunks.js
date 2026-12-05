const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1'];
const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
function show(i){
  const row=grid[i]||[];
  console.log('row',i);
  for(let j=4;j<=9;j++){ const v=String(row[j]===undefined?'':row[j]); console.log('  c'+j+' len='+v.length+' '+JSON.stringify(v)); }
}
// rows 40 (ALL SEAS), 123-ish, 5028500 min finances, groupement, office des cereales, tabarura
show(40);
show(19);
show(362);  // guess
// find specific
let cnt=0;
for(let i=0;i<grid.length && cnt<6;i++){
  const row=grid[i]||[];
  const joined=(String(row[0]||'')+' '+String(row[3]||'')).toLowerCase();
  if(joined.indexOf('nom du client')<0) continue;
  const c4=String(row[4]||'');
  if(/MINISTERE DES|GROUPEMENT|OFFICE DES CE|TABARURA|STE DES AGENC/.test(c4)){ show(i); cnt++; }
}
