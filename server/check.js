const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1']; const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
for(let i=0;i<50;i++){
  const row=grid[i]||[]; const a0=String(row[0]||''), a3=String(row[3]||'');
  const s=(a0+a3).toLowerCase();
  if(s.indexOf('nom du client')>=0) console.log(i+':'+s);
}
