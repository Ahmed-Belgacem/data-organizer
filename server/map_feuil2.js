const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
console.log('SHEETS:', wb.SheetNames.join(', '));
const sheet=wb.Sheets['Feuil2']||wb.Sheets[wb.SheetNames[0]];
const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
for(let i=0;i<25;i++){
  const row=grid[i]||[];
  let cells=[]; for(let j=0;j<10;j++) cells.push(j+':'+String(row[j]===undefined?'':row[j]));
  console.log(i+' >> '+cells.join(' | '));
}
