const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const etat=XLSX.utils.sheet_to_json(wb.Sheets['Feuil2'],{header:1,raw:true,defval:''});
const f1=XLSX.utils.sheet_to_json(wb.Sheets['Feuil1'],{header:1,raw:true,defval:''});
console.log('--- etat 2026 series samples (12-digit inv) ---');
let n=0;
for(let i=14;i<etat.length && n<8;i++){ const row=etat[i]; const inv=String(row[5]||''); if(/^\d{11,13}$/.test(inv) && inv.length>=11 && /^2606/.test(inv)){ console.log('etat r'+i, {inv, client:String(row[7]), compte:String(row[9]), date:String(row[4]), ttc:String(row[13])}); n++; } }
console.log('--- Feuil1 2026 series samples (2606* inv) ---');
n=0;
for(let i=0;i<f1.length && n<8;i++){ const row=f1[i]; const inv=String(row[0]||'').trim(); if(/^2606\d+$/.test(inv)){ console.log('f1 r'+i, {inv, type:String(row[1]), piece:String(row[2]), ech:row[3], date:row[6], num:row[7], piece2:row[8]}); n++; } }
