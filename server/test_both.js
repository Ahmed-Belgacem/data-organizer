const p=require('./src/parser/feuil1');
const fs=require('fs');
const files=[
  ["C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx",'NEW hist'],
  ["C:/Users/FSOS/Desktop/web/chiffre d'affaire 2025 et historique de regelement 2025 pour teste.xlsx",'OLD 2025'],
];
for(const [f,label] of files){
  try{
    const r=p.parseWorkbook(fs.readFileSync(f));
    console.log('==== '+label+' ====');
    console.log('etatSheet',r.stats.etatSheet,'entries',r.stats.etatEntries,'rows',r.stats.rows,'clients',r.stats.clients);
    console.log('paid',r.stats.paid,'unpaid',r.stats.unpaid,'unknown',r.stats.unknown,'noReg',r.stats.noReglement,'nameMismatch',r.stats.nameMismatch);
    const s=r.rows.find(x=>x.invoiceNumber==='2506600369');
    console.log('sample 2506600369:', s?JSON.stringify({c:s.clientNumber,n:s.clientName,amt:s.amount,inv:s.invoiceDate,bal:s.balance,pay:s.paymentDate,pc:s.pieceNumber,rc:s.rcNumber,type:s.type}):'not found');
  }catch(e){ console.log('==== '+label+' ERROR '+e.message); }
}
