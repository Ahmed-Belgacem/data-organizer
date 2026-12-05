const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const grid=XLSX.utils.sheet_to_json(wb.Sheets['Feuil1'],{header:1,raw:false,defval:''});
function locate(inv){
  for(let i=0;i<grid.length;i++){ const row=grid[i]||[]; if(String(row[0]||'').trim()===inv) return i; }
  return -1;
}
function dumpAround(inv){
  const idx=locate(inv);
  console.log('===== '+inv+' at row '+idx+' =====');
  for(let i=Math.max(0,idx-3);i<=idx+4;i++){
    const row=grid[i]||[];
    let cells=[]; for(let j=0;j<14;j++) cells.push(j+':'+String(row[j]===undefined?'':row[j]));
    console.log(i+' >> '+cells.join(' | '));
  }
}
dumpAround('2506600026');
dumpAround('2506600722');
dumpAround('2506600369');
