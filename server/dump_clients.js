const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1'];
const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
let n=0;
for(let i=0;i<grid.length && n<20;i++){
  const row=grid[i]||[];
  const joined=(String(row[0]||'')+' '+String(row[3]||'')).toLowerCase();
  if(joined.indexOf('nom du client')>=0){
    let cells=[]; for(let j=0;j<14;j++) cells.push(j+':'+String(row[j]===undefined?'':row[j]));
    console.log(i+' >> '+cells.join(' | '));
    n++;
  }
}
