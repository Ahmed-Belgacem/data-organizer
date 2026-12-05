const fs=require('fs'); const XLSX=require('xlsx');
const wb=XLSX.read(fs.readFileSync("C:/Users/FSOS/Desktop/web/chiffre d'affaire 2025 et historique de regelement 2025 pour teste.xlsx"),{type:'buffer'});
for(const sn of ['Feuil1','Feuil2','Feuil3']){
  const rows=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:''});
  console.log('==== '+sn+' rows='+rows.length);
  let found=-1;
  for(let i=0;i<Math.min(60,rows.length);i++){
    const norm=(rows[i]||[]).map(x=>String(x||'').toLowerCase().replace(/[^\w\s]/g,'').replace(/\s+/g,' ').trim());
    if(norm.indexOf('echeance')>=0 && (norm.indexOf('initial')>=0||norm.indexOf('initiales')>=0)){ found=i; }
    if(norm.indexOf('n facture')>=0 && norm.indexOf('nom client')>=0){ console.log('  header(n facture/nom client) at',i); }
  }
  console.log('  reglement-header(echeance+initial) at', found);
  if(found>=0){ let cells=[]; for(let j=0;j<12;j++) cells.push(j+':'+String((rows[found]||[])[j])); console.log('   ',cells.join(' | ')); }
}
