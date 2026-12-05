const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1'];
const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
let n=0, seen=new Set();
for(let i=0;i<grid.length;i++){
  const row=grid[i]||[];
  const joined=(String(row[0]||'')+' '+String(row[3]||'')).toLowerCase();
  if(joined.indexOf('nom du client')>=0){
    const num=String(row[2]||'').trim();
    const c4=String(row[4]||''), c5=String(row[5]||''), c6=String(row[6]||''), c7=String(row[7]||'');
    const key=num+'|'+c4+'|'+c5+'|'+c6;
    if(seen.has(key)) continue; seen.add(key);
    console.log('num='+num+' c4=['+c4+'] c5=['+c5+'] c6=['+c6+'] c7=['+c7+']');
    n++;
    if(n>=60) break;
  }
}
console.log('distinct client headers shown', n);
