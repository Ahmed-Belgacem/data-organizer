const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const raw=XLSX.utils.sheet_to_json(wb.Sheets['Feuil2'],{header:1,raw:true,defval:''});
const fmt=XLSX.utils.sheet_to_json(wb.Sheets['Feuil2'],{header:1,raw:false,defval:''});
console.log('raw etat inv sample row4301:', JSON.stringify(String(raw[4301][5])), 'fmt:', JSON.stringify(fmt[4301][5]));
console.log('raw date sample:', JSON.stringify(String(raw[4301][4])), 'amt:', JSON.stringify(String(raw[4301][13])));
// Feuil1 raw
const r1=XLSX.utils.sheet_to_json(wb.Sheets['Feuil1'],{header:1,raw:true,defval:''});
// find 260626600001 anywhere
let found=0; const colA2026=[];
for(let i=0;i<r1.length;i++){ const a=String(r1[i][0]||'').trim(); if(a==='260626600001') found++; if(/^2606\d+$/.test(a)&&a.length>=11){ if(colA2026.length<8) colA2026.push(a); } }
console.log('Feuil1 contains 260626600001:', found);
console.log('Feuil1 2606* invoice samples:', colA2026.join(', '));
// distinguish: count Feuil1 colA 11 vs 12 digit
let c10=0,c11=0,c12=0,cOther=0;
for(let i=0;i<r1.length;i++){ const a=String(r1[i][0]||'').trim(); if(!/^\d+$/.test(a)) continue; if(a.length===10)c10++; else if(a.length===11)c11++; else if(a.length===12)c12++; else if(a.length>=9)cOther++; }
console.log('Feuil1 numeric colA lengths: 10d',c10,'11d',c11,'12d',c12,'other',cOther);
