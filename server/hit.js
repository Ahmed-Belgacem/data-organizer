const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer'}); const sheet=wb.Sheets['Feuil1']; const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
let cur=null;
for(let i=0;i<grid.length;i++){
  const row=grid[i]||[]; const a0=String(row[0]||''),a1=String(row[1]||''),a3=String(row[3]||''),a4=String(row[4]||'');
  const low=(a0+a1+a3).toLowerCase();
  if(low.indexOf('client')>=0&&low.indexOf('nom du')>=0){
    let name='';
    let parts=a0.split(/nom du client\s*:/i);
    if(parts.length!==2) parts=(a0+a3).split(/nom du client\s*:/i);
    if(parts.length===2) name=parts[1].trim();
    if(!name) name=a4.trim();
    cur={name};
    continue;
  }
  if(!cur) continue;
  if(/^\d{11}$/.test(a0.trim())){
    const rowNext=grid[i+1]||[];
    const b1=toNum(rowNext[12])||toNum(rowNext[5]);
    const hnext=String(rowNext[7]||'');
    if(/^[Vv]/.test(hnext.trim())||b1===0||b1!==null){
      console.log('hit', i, b1, hnext);
      process.exit(0);
    }
  }
}
function toNum(s){if(!s)return null;var t=String(s).replace(/\s+/g,'').replace(/,/g,'');var n=parseFloat(t);return isNaN(n)?null:n;}
console.log('none');
