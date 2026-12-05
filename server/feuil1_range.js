const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const grid=XLSX.utils.sheet_to_json(wb.Sheets['Feuil1'],{header:1,raw:false,defval:''});
const MONTHS={JAN:1,FEB:2,FEV:2,MAR:3,APR:4,AVR:4,MAY:5,MAI:5,JUN:6,JUI:6,JUL:7,AUG:8,AOU:8,SEP:9,OCT:10,NOV:11,DEC:12};
function yr(s){ const m=/^(\d{1,2})-([A-Za-z]{3,4})-(\d{2,4})$/.exec(String(s||'').trim()); if(!m) return null; let y=Number(m[3]); if(y<100) y+=(y<50?2000:1900); return y; }
const perYear=new Map(); let invRows=0, minD=null,maxD=null;
for(let i=0;i<grid.length;i++){ const row=grid[i]||[]; const a0=String(row[0]||'').trim(); if(!/^\d{9,13}$/.test(a0)) continue; invRows++; const y=yr(row[6]); if(y){ perYear.set(y,(perYear.get(y)||0)+1); } }
console.log('Feuil1 invoice rows', invRows);
const keys=[...perYear.keys()].sort();
console.log('Feuil1 rows by movement-date year:');
for(const k of keys) console.log('  '+k+': '+perYear.get(k));
