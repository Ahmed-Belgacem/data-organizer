const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const etat=XLSX.utils.sheet_to_json(wb.Sheets['Feuil2'],{header:1,raw:true,defval:''});
const f1=XLSX.utils.sheet_to_json(wb.Sheets['Feuil1'],{header:1,raw:true,defval:''});
const etatInv=new Set(), f1Inv=new Set();
for(let i=14;i<etat.length;i++){ const v=String((etat[i]||[])[5]||'').trim(); if(v) etatInv.add(v); }
for(let i=0;i<f1.length;i++){ const v=String((f1[i]||[])[0]||'').trim(); if(/^\d{9,13}$/.test(v)) f1Inv.add(v); }
console.log('etat distinct inv', etatInv.size, '| f1 distinct inv', f1Inv.size);
const e2026=[...etatInv].filter(v=>/^2606/.test(v));
const f2026=[...f1Inv].filter(v=>/^2606/.test(v));
console.log('etat 2606* distinct', e2026.length, 'e.g.', e2026.slice(0,3));
console.log('f1   2606* distinct', f2026.length, 'e.g.', f2026.slice(0,3));
console.log('etat contains 26062660042?', etatInv.has('26062660042'));
console.log('f1 contains 260626600001?', f1Inv.has('260626600001'));
// overlap of 2606 sets
let ov=0; for(const v of e2026) if(f1Inv.has(v)) ov++;
console.log('overlap of etat 2606 with f1:', ov);
// Compare client sets for 2026
function etatClients(){ const s=new Set(); for(let i=14;i<etat.length;i++){ const r=etat[i]||[]; const inv=String(r[5]||''); if(/^2606/.test(inv)) s.add(String(r[7]||'').trim()); } return s; }
function f1Clients(){ const s=new Set(); for(let i=0;i<f1.length;i++){ /* need client context */ } return s; }
console.log('etat 2026 client count', etatClients().size);
