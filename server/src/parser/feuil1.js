const XLSX = require('xlsx');

const MONTHS = {JAN:1,JANV:1,FEB:2,FEV:2,FEVR:2,MAR:3,MARS:3,APR:4,AVR:4,AVRI:4,MAY:5,MAI:5,JUN:6,JUI:6,JUIN:6,JUL:7,JUIL:7,AUG:8,AOU:8,AOUT:8,SEP:9,SEPT:9,OCT:10,OCTO:10,NOV:11,NOVEM:11,DEC:12,DECE:12,DECEM:12};
const FR_MONTH = ['JAN','FEV','MAR','AVR','MAI','JUN','JUI','AOU','SEP','OCT','NOV','DEC'];
const DATE_RE = /^(\d{1,2})-([A-Za-z]{3,4})-(\d{2,4})$/;
const INV_RE = /^\d{9,13}$/;
// Pre-2021 invoices carry a "_year" suffix (e.g. 0003833_1981) and the report may
// wrap the number onto the next row; INV_UND_RE accepts the suffixed form.
const INV_UND_RE = /^\d{3,}_\d{1,4}$/;
/** Digits before the "_year" suffix — used to link Feuil2 factures to Feuil1 règlements. */
function invBase(num){ var s=String(num||'').trim(); var i=s.indexOf('_'); return i>=0?s.slice(0,i):s; }
const EXCEL_EPOCH = new Date(Date.UTC(1899,11,30));

function toNumber(s){ if(!s) return null; var t=String(s).replace(/\s+/g,'').replace(/,/g,''); var n=parseFloat(t); return Number.isNaN(n)?null:n; }
/** Null-safe string: keeps the numeric 0 (a falsy value that `v || ''` would drop). */
function str(v){ return v===null||v===undefined ? '' : String(v); }
function normName(s){ 
  return String(s||'')
    .replace(/\s+/g,' ')
    .trim()
    .toLowerCase()
    .replace(/[^\w\s]/g,'')
    .replace(/\b(sarl|sa|sas|eurl|snc|sc|sca|sci|gmbh|ltd|inc|llc)\b/g,'')
    .replace(/\s+/g,' ')
    .trim();
}
function parseExcelDateSerial(v){ var n=Number(v); if(!Number.isFinite(n)||n<1)return null; var d=new Date(EXCEL_EPOCH.getTime()+n*86400000); return isNaN(d.getTime())?null:d; }
function parseDate(str){ var s=String(str||'').trim(); if(!s)return null; if(/^\d{5,6}(\.\d+)?$/.test(s)) return parseExcelDateSerial(s); var m=DATE_RE.exec(s); if(m){ var mon=MONTHS[m[2].toUpperCase().slice(0,4)]; if(mon){ var y=Number(m[3]); if(y<100)y+= (y<50?2000:1900); return new Date(y,mon-1,Number(m[1])); }} var m2=/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s); if(m2){ var y2=Number(m2[3]); if(y2<100)y2+=(y2<50?2000:1900); return new Date(y2,Number(m2[2])-1,Number(m2[1])); } return null; }
function dateToIso(d){ if(!d)return ''; var y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),dd=String(d.getDate()).padStart(2,'0'); return y+'-'+m+'-'+dd; }
function formatFrDate(str){ var d=parseDate(str); if(!d) return String(str||'').trim(); var dd=String(d.getDate()).padStart(2,'0'); var yy=String(d.getFullYear()%100).padStart(2,'0'); return dd+'-'+FR_MONTH[d.getMonth()]+'-'+yy; }
function yearFromRaw(r){ var d=parseDate(r); return d?d.getFullYear():null; }
function parseEtatDate(s){ var d=parseDate(s); return d?dateToIso(d):''; }
function parseEtatNumber(s){ return toNumber(s); }

function readEtatFactures(buffer){
  var wb=XLSX.read(buffer,{type:'buffer'});
  for(var si=0;si<wb.SheetNames.length;si++){
    var name=wb.SheetNames[si];
    var rows=XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,raw:true,defval:''});
    var cols=null,hi=-1;
    for(var i=0;i<rows.length&&i<80&&!cols;i++){
      var m={}; var r=rows[i]||[];
      for(var j=0;j<r.length;j++){
        var k=normName(r[j]);
        if(k==='n° facture' || k==='n facture' || k==='facture') m.inv=j;
        if(k==='nom client' || k==='client' || k==='intitule') m.name=j;
        if(k==='date facture') m.date=j;
        if(k==='type') m.type=j;
        if(k==='montant ht') m.ht=j;
        if(k==='montant ttc' || k==='ttc' || k==='montant') m.ttc=j;
        if(k==='n° compte' || k==='n compte' || k==='compte' || k==='n client' || k==='numero client') m.compte=j;
      }
      if(m.inv!==undefined&&m.name!==undefined){ cols=m; hi=i; }
    }
    if(!cols) continue;
    var facts=[]; var miss={compte:0,date:0,type:0,ttc:0,ht:0};
    for(var i2=hi+1;i2<rows.length;i2++){
      var rr=rows[i2]||[];
      var inv=String(rr[cols.inv]||'').trim();
      var nm=String(rr[cols.name]||'').trim();
      if(!inv||!nm) continue;
      var c=cols.compte!==undefined?String(rr[cols.compte]||'').trim():'';
      var t=cols.type!==undefined?String(rr[cols.type]||'').trim():'';
      var ttcv=cols.ttc!==undefined?parseEtatNumber(rr[cols.ttc]):null;
      var htv=cols.ht!==undefined?parseEtatNumber(rr[cols.ht]):null;
      if(!c) miss.compte++; if(!cols.date||!String(rr[cols.date]||'').trim()) miss.date++; if(!t) miss.type++; if(ttcv===null) miss.ttc++; if(htv===null) miss.ht++;
      facts.push({inv:inv,name:nm,compte:c,type:t,ttc:ttcv,ht:htv,dateISO:cols.date!==undefined?parseEtatDate(rr[cols.date]):''});
    }
    return {factures:facts,stats:{sheet:name,entries:facts.length,missing:miss}};
  }
  return {factures:[],stats:{sheet:'',entries:0,missing:{}}};
}

function deaccent(s){ return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
function findReglementSheet(wb){
  // Detect the "Historique de la facturation et des règlements" sheet by content,
  // not by name (production files may name it differently, e.g. Feuil1 or Feuil2).
  for(var si=0;si<wb.SheetNames.length;si++){
    var nm=wb.SheetNames[si];
    var rows=XLSX.utils.sheet_to_json(wb.Sheets[nm],{header:1,raw:true,defval:''});
    for(var i=0;i<rows.length && i<40;i++){
      var keys=(rows[i]||[]).map(function(x){ return deaccent(x).toLowerCase().replace(/[^\w\s]/g,'').replace(/\s+/g,' ').trim(); });
      var hasEch=keys.indexOf('echeance')>=0;
      var hasAmt=keys.indexOf('initial')>=0 || keys.indexOf('initiales')>=0 || keys.indexOf('initiale')>=0;
      if(hasEch && hasAmt) return wb.Sheets[nm];
    }
  }
  return wb.Sheets['Feuil1'] || null;
}

function readFeuil1Reglements(buffer){
  var wb=XLSX.read(buffer,{type:'buffer'});
  var sheet=findReglementSheet(wb);
  if(!sheet) return {byKey:new Map(),byInv:new Map(),byName:new Map(),byBase:new Map(),byClientAmt:new Map()};
  var grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:true,defval:''});
  var byKey=new Map(), byInv=new Map(), byName=new Map();
  var curClient=null;
  for(var i=0;i<grid.length;i++){
    var row=grid[i]||[];
    var a0=str(row[0]), a3=str(row[3]), a4=str(row[4]);
    var s=a0+a3; var sl=s.toLowerCase();
    if(sl.indexOf('nom du client')>=0){
      // The client name is often spread over several cells, e.g.
      // "MINISTERE DES" | "FINANCES" | '"Receveur de' | 'Douane"'.
      // Join everything that follows the "Nom du client:" marker.
      var name='';
      for(var ci=0;ci<row.length;ci++){
        var mm=str(row[ci]).match(/nom du client\s*:?\s*(.*)/i);
        if(mm){
          var parts=[];
          if(mm[1] && mm[1].trim()) parts.push(mm[1].trim());
          for(var cj=ci+1;cj<row.length;cj++){ var tt=str(row[cj]).trim(); if(tt) parts.push(tt); }
          name=parts.join(' ').replace(/\s+/g,' ').trim();
          break;
        }
      }
      var cnum=str(row[2]).trim();
      var nkey=normName(name);
      if(name){
        if(!byName.has(nkey)){ curClient={name:name,nkey:nkey,num:cnum,invoices:new Map()}; byName.set(nkey,curClient); }
        else curClient=byName.get(nkey);
        if(cnum) curClient.num=cnum;
      } else {
        curClient=null;
      }
      continue;
    }
    if(!curClient) continue;
    if(/^-+$/.test(a0.trim())) continue;
    if(a0.trim()&&a0.trim().indexOf('OMMP')>=0) continue;
    var token=a0.trim();
    var rowNext=grid[i+1]||[];
    var nextTok=str(rowNext[0]).trim();
    // The report wraps a too-long invoice number onto the next row's first cell
    // (e.g. "0003833_198" + "1" -> "0003833_1981"). Re-assemble it before matching.
    var wrapped = /_\d{1,3}$/.test(token) && /^\d{1,3}$/.test(nextTok);
    if(INV_RE.test(token) || INV_UND_RE.test(token) || wrapped){
      var invNum=wrapped ? token+nextTok : token;
      // "Montant initial" (col 4) / "Solde dû" (col 5) normally sit on the row AFTER
      // the invoice number, but right after a page-break header they sit on the SAME
      // row. The two never both carry data, so read both and keep whatever is filled.
      var a1=toNumber(row[4]); if(a1===null) a1=toNumber(rowNext[4]);
      var b1=toNumber(row[5]); if(b1===null) b1=toNumber(rowNext[5]);
      var p1=null;
      var pc=str(row[7]).trim(), pdate=str(row[6]).trim(), prc=str(row[8]).trim();
      if(!pc){ pc=str(rowNext[7]).trim(); if(!pdate) pdate=str(rowNext[6]).trim(); if(!prc) prc=str(rowNext[8]).trim(); }
      if(pc) p1={piece:pc, rc:prc, paymentDateRaw:formatFrDate(pdate)};
      var cur=curClient.invoices.get(invNum);
      if(!cur){
        curClient.invoices.set(invNum,{invoiceNumber:invNum,dueDateRaw:str(row[3]).trim(),amount:a1,balance:b1,payment:p1});
      } else {
        // The same invoice can be listed twice in the same client section when the
        // report breaks it across pages (first occurrence empty, second complete).
        // Merge the two, always preferring a non-null / complete value.
        if(cur.amount===null && a1!==null) cur.amount=a1;
        if(cur.balance===null && b1!==null) cur.balance=b1;
        if(!cur.payment && p1) cur.payment=p1;
        if(!cur.dueDateRaw && str(row[3]).trim()) cur.dueDateRaw=str(row[3]).trim();
      }
      continue;
    }
  }
  var byBase=new Map(), byClientAmt=new Map();
  for(var cn of byName.values()){
    if(!cn||!cn.invoices) continue;
    for(var ivv of cn.invoices.values()){
      var rec={dueDateRaw:ivv.dueDateRaw,amount:ivv.amount,balance:ivv.balance,payment:ivv.payment,clientName:cn.name,clientKey:cn.nkey,clientNum:cn.num};
      var kg=ivv.invoiceNumber+'|'+cn.nkey;
      if(!byKey.has(kg)) byKey.set(kg,rec);
      if(!byInv.has(ivv.invoiceNumber)){ byInv.set(ivv.invoiceNumber, [rec]); }
      else { byInv.get(ivv.invoiceNumber).push(rec); }
      var bk=invBase(ivv.invoiceNumber)+'|'+cn.nkey;
      if(!byBase.has(bk)) byBase.set(bk,rec);
      // Fallback link used when the invoice numbering between the two sheets differs
      // (e.g. 2026): match by client + amount. Only unambiguous candidates are used.
      if(ivv.amount!==null && ivv.amount!==undefined){
        var ak=cn.nkey+'|'+Math.abs(ivv.amount).toFixed(3);
        if(!byClientAmt.has(ak)) byClientAmt.set(ak,[]);
        byClientAmt.get(ak).push(rec);
      }
    }
  }
  return {byKey:byKey,byInv:byInv,byName:byName,byBase:byBase,byClientAmt:byClientAmt};
}

function parseWorkbook(buffer){
  var etat=readEtatFactures(buffer);
  var facts=etat.factures, estats=etat.stats;
  var reg=readFeuil1Reglements(buffer);
  var byKey=reg.byKey, byInv=reg.byInv, byBase=reg.byBase, byClientAmt=reg.byClientAmt;
  var groupBy=new Map(), rows=[];
  var noReg=0,nameMismatch=0,avoir=0;
  for(var i=0;i<facts.length;i++){
    var f=facts[i];
    var fnKey=normName(f.name);
    var rec=null;
    var k1=f.inv+'|'+fnKey;
    if(byKey.has(k1)){ 
      rec=byKey.get(k1); 
    } else if(byInv.has(f.inv)){ 
      var candidates=byInv.get(f.inv);
      if(candidates.length===1){ 
        rec=candidates[0]; 
      } else {
        for(var ci=0;ci<candidates.length;ci++){
          if(candidates[ci].clientNum && f.compte && candidates[ci].clientNum===f.compte){ rec=candidates[ci]; break; }
        }
        if(!rec){
          for(var ci2=0;ci2<candidates.length;ci2++){
            if(candidates[ci2].clientKey===fnKey){ rec=candidates[ci2]; break; }
          }
        }
        if(!rec) rec=candidates[0];
      }
      // Count a mismatch only when the linked client clearly differs (prefer client number).
      if(rec){
        if(rec.clientNum && f.compte){ if(rec.clientNum!==f.compte) nameMismatch++; }
        else if(rec.clientKey!==fnKey){ nameMismatch++; }
      }
    }
    // Fallback 1: same invoice "base" (digits before a "_year" suffix) + client.
    // Resolves the pre-2021 "Reprise" rows whose number is suffixed/wrapped.
    if(!rec && byBase){
      var bk2=invBase(f.inv)+'|'+fnKey;
      if(byBase.has(bk2)) rec=byBase.get(bk2);
    }
    // Fallback 2: same client + amount. Resolves factures whose numbering differs
    // between the two sheets (e.g. 2026); only an unambiguous amount is accepted.
    if(!rec && byClientAmt && f.ttc!==null && f.ttc!==undefined){
      var amts=byClientAmt.get(fnKey+'|'+Math.abs(f.ttc).toFixed(3));
      if(amts && amts.length===1) rec=amts[0];
    }
    if(!rec) noReg++;
    var bal=rec?rec.balance:null;
    var p=rec&&rec.payment?rec.payment:{piece:'',rc:'',paymentDateRaw:''};
    var isA=/06_Avoir/i.test(f.type);
    var ttc=isA?(f.ttc===null?null:-Math.abs(f.ttc)):f.ttc;
    var ht=isA?(f.ht===null?null:-Math.abs(f.ht)):f.ht;
    if(isA) avoir++;
    var iy=f.dateISO?Number(f.dateISO.slice(0,4)):null;
    var yr=iy||yearFromRaw(p.paymentDateRaw)||new Date().getFullYear();
    rows.push({clientName:f.name,clientNumber:f.compte,invoiceNumber:f.inv,amount:ttc,amountHT:ht,invoiceDate:f.dateISO,dueDateRaw:rec?rec.dueDateRaw:'',type:f.type,balance:bal,paid:bal===0,balanceKnown:bal!==null,paymentDate:p.paymentDateRaw,pieceNumber:p.piece,rcNumber:p.rc,year:yr});
    var gk=f.compte+'|'+f.name;
    if(!groupBy.has(gk)){ groupBy.set(gk,{number:f.compte,name:f.name,invoices:[]}); }
    groupBy.get(gk).invoices.push({invoiceNumber:f.inv});
  }
  var paid=0,unpaid=0,unknown=0,withType=0,withHT=0,neg=0;
  for(var r=0;r<rows.length;r++){
    var rr=rows[r];
    if(rr.balance===0) paid++; if(rr.balance!==null&&rr.balance!==0) unpaid++; if(rr.balance===null) unknown++;
    if(rr.type) withType++; if(rr.amountHT!==null&&rr.amountHT!==undefined) withHT++; if(typeof rr.amount==='number'&&rr.amount<0) neg++;
  }
  var stats={sheet:'Feuil2',etatSheet:estats.sheet,etatEntries:estats.entries,missingEtat:estats.missing,noReglement:noReg,nameMismatch:nameMismatch,clients:groupBy.size,invoices:facts.length,rows:rows.length,paid:paid,unpaid:unpaid,unknown:unknown,withType:withType,withHT:withHT,avoirInvoices:avoir,negativeAmounts:neg};
  return {rows:rows,clients:Array.from(groupBy.values()),stats:stats};
}

module.exports = {parseWorkbook:parseWorkbook, readFeuil1Reglements:readFeuil1Reglements};
