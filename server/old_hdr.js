const fs=require('fs'); const XLSX=require('xlsx');
const wb=XLSX.read(fs.readFileSync("C:/Users/FSOS/Desktop/web/chiffre d'affaire 2025 et historique de regelement 2025 pour teste.xlsx"),{type:'buffer'});
const rows=XLSX.utils.sheet_to_json(wb.Sheets['Feuil2'],{header:1,raw:true,defval:''});
for(let i=20;i<40;i++){ const r=rows[i]||[]; let c=[]; for(let j=0;j<12;j++) c.push(j+':'+JSON.stringify(String(r[j]===undefined?'':r[j]))); console.log(i+' >> '+c.join(' | ')); }
