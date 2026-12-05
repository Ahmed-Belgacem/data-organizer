const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const grid=XLSX.utils.sheet_to_json(wb.Sheets['Feuil2'],{header:1,raw:false,defval:''});
const targets=['2506600213','2506600216','2506600221','2506600235'];
for(let i=13;i<grid.length;i++){
  const row=grid[i]||[];
  const inv=String(row[5]||'').trim();
  if(targets.includes(inv)){
    let cells=[]; for(let j=0;j<15;j++) cells.push(j+':'+JSON.stringify(String(row[j]===undefined?'':row[j])));
    console.log('row'+i+' >> '+cells.join(' | '));
  }
}
console.log('--- distinct date-format samples from col4 ---');
const seen=new Set();
for(let i=14;i<grid.length;i++){ const v=String((grid[i]||[])[4]||'').trim(); if(v){ seen.add(v); if(seen.size>=25) break; } }
console.log([...seen].join(' , '));
