const fs=require('fs'); const XLSX=require('xlsx');
const oldPath="C:/Users/FSOS/Desktop/web/chiffre d'affaire 2025 et historique de regelement 2025 pour teste.xlsx";
const wb=XLSX.read(fs.readFileSync(oldPath),{type:'buffer'});
// find 0000068 / 250600217 in old file's column sheets
for(const sn of wb.SheetNames){
  const grid=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:false,defval:''});
  for(let i=0;i<grid.length;i++){
    const row=grid[i]||[];
    for(let j=0;j<row.length;j++){
      const v=String(row[j]||'').trim();
      if(v==='0000068'||v==='68'&&String(row[8]||'').trim()==='250600217'){
        // print the whole row context
      }
    }
    const joined=row.join('|');
    if(/250600217/.test(joined)){
      let cells=[]; for(let k=0;k<13;k++) cells.push(k+':'+String(row[k]===undefined?'':row[k]));
      console.log(sn+' row'+i+' >> '+cells.join(' | '));
    }
  }
}
