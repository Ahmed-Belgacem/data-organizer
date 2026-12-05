const fs=require('fs'); const XLSX=require('xlsx');
function scan(path,label){
  const buf=fs.readFileSync(path);
  const wb=XLSX.read(buf,{type:'buffer'});
  console.log('==== '+label+' ====');
  console.log('SHEETS:', wb.SheetNames.join(', '));
  for(const sn of wb.SheetNames){
    const sheet=wb.Sheets[sn];
    const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
    console.log('-- sheet '+sn+' rows='+grid.length+' range='+sheet['!ref']);
    // print first 20 rows, cols 0..13
    for(let i=0;i<Math.min(20,grid.length);i++){
      const row=grid[i]||[];
      let cells=[]; for(let j=0;j<14;j++) cells.push(j+':'+String(row[j]===undefined?'':row[j]));
      console.log(i+' >> '+cells.join(' | '));
    }
  }
}
scan("C:/Users/FSOS/Desktop/web/chiffre d'affaire 2025 et historique de regelement 2025 pour teste.xlsx",'OLD TEST FILE');
