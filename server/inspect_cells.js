const fs=require('fs'); const XLSX=require('xlsx');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const wb=XLSX.read(buf,{type:'buffer',cellNF:true,cellText:true});
// Feuil2 etat: invoice col index 5 -> column F
const sheet=wb.Sheets['Feuil2'];
const grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
// find a 2026 invoice row
for(let i=14;i<grid.length;i++){
  const row=grid[i]||[];
  const dt=String(row[4]||''); const inv=String(row[5]||'');
  if(/-26$/.test(dt) && inv){
    const addr='F'+(i+1);
    const cell=sheet[addr];
    console.log('row',i,'dt',dt,'invF(w)=',inv,'cell.v=',cell&&cell.v,'cell.w=',cell&&cell.w,'cell.t=',cell&&cell.t,'cell.z=',cell&&cell.z);
    // also raw:true
    break;
  }
}
// Compare a 2025 vs 2026 cell
function probe(i,colLetter){ const cell=wb.Sheets['Feuil2'][colLetter+(i+1)]; return cell?{v:cell.v,w:cell.w,t:cell.t,z:cell.z}:null; }
// scan for first rows where col5 w matches scientific
let sci=0, norm=0;
for(let i=14;i<grid.length;i++){ const w=String((grid[i]||[])[5]||''); if(!w) continue; if(/E\+?\d/.test(w)) sci++; else if(/^\d{9,13}$/.test(w)) norm++; }
console.log('etat invoice cells: scientific',sci,'plain',norm);
// print a scientific one raw
for(let i=14;i<grid.length;i++){ const w=String((grid[i]||[])[5]||''); if(/E\+?\d/.test(w)){ console.log('sample sci row',i, probe(i,'F')); break; } }
