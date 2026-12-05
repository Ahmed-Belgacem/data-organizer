const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const sheet=wb.Sheets['Feuil2'];
const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
console.log('range', sheet['!ref']);
for(let i=13;i<17;i++){
  const row=grid[i]||[];
  let cells=[]; for(let j=0;j<25;j++) cells.push(j+':'+String(row[j]===undefined?'':row[j]));
  console.log(i+' >> '+cells.join(' | '));
}
