const p=require('./src/parser/feuil1');
const fs=require('fs');
const buf=fs.readFileSync("C:/Users/FSOS/Pictures/test ai/chiffre d'affaire et regement du 1981 au 12oct 2026.xlsx");
const reg=p.readFeuil1Reglements(buf);
console.log(reg.byKey.size, reg.byInv.size);
console.log(reg.byKey.keys().next());
console.log(reg.byInv.keys().next());
