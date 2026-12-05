const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1']; const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
// Print columns 0..14 for rows 15..45
for(let i=15;i<45;i++){
  const row=grid[i]||[];
  let cells=[];
  for(let j=0;j<15;j++){ cells.push(j+':'+String(row[j]===undefined?'':row[j])); }
  console.log(i+' >> '+cells.join(' | '));
}
console.log('--- find rows with V in col7 ---');
let n=0;
for(let i=0;i<grid.length && n<15;i++){
  const row=grid[i]||[];
  const h=String(row[7]||'');
  if(/^[Vv]/.test(h.trim())){ 
    console.log(i+' H='+JSON.stringify(h)+' G='+JSON.stringify(String(row[6]||''))+' I='+JSON.stringify(String(row[8]||'')));
    n++;
  }
}
