const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'});
const target='2506600369';
for(const sn of wb.SheetNames){
  const grid=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:false,defval:''});
  for(let i=0;i<grid.length;i++){
    const row=grid[i]||[];
    for(let j=0;j<row.length;j++){
      if(String(row[j]||'').trim()===target){
        console.log(sn+' row'+i+' col'+j+' = '+target);
      }
    }
  }
}
console.log('done searching '+target);
