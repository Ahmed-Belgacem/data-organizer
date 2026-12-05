const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1']; const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
for(let i=19;i<22;i++){
  const row=grid[i]||[];
  console.log(i + ':' + row[0] + '|' + row[1] + '|' + row[2] + '|' + row[3] + '|' + row[4] + '|' + row[5] + '|' + row[6] + '|' + row[7] + '|' + row[8] + '|' + row[12]);
}
