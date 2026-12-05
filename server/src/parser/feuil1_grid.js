const XLSX = require('xlsx');

const DATE_RE = /^(\\d{1,2})-([A-Za-z]{3,4})-(\\d{2,4})$/;
const INV_RE = /^\\d{9,12}$/;
const V_RE = /^[Vv][A-Za-z]{0,2}\\d+$/;
const EXCEL_EPOCH = new Date(Date.UTC(1899,11,30));
const MONTHS = {JAN:1,JANV:1,FEV:2,FEVR:2,MAR:3,MARS:3,AVR:4,AVRI:4,MAI:5,JUN:6,JUI:6,JUIN:6,JUL:7,JUIL:7,AOU:8,AOUT:8,SEP:9,SEPT:9,OCT:10,OCTO:10,NOV:11,NOVEM:11,DEC:12,DECE:12,DECEM:12};

function normName(s){return String(s||'').replace(/\\s+/g,' ').trim().toLowerCase();}
function toNumber(s){if(!s)return null;var t=String(s).replace(/\\s+/g,'').replace(/,/g,'');var n=parseFloat(t);return Number.isNaN(n)?null:n;}
function parseDate(str){var s=String(str||'').trim();if(!s)return null;if(/^\\d{5,6}(\\.\\d+)?$/.test(s)){var n=Number(s);var d=new Date(EXCEL_EPOCH.getTime()+n*86400000);return isNaN(d.getTime())?null:d;}var m=DATE_RE.exec(s);if(m){var mon=MONTHS[m[2].toUpperCase().slice(0,4)];if(mon){var y=Number(m[3]);if(y<100)y+=2000;return new Date(y,mon-1,Number(m[1]));}}var m2=/^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{2,4})$/.exec(s);if(m2){var y2=Number(m2[3]);if(y2<100)y2+=2000;return new Date(y2,Number(m2[2])-1,Number(m2[1]));}return null;}
function dateToIso(d){if(!d)return '';var y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),dd=String(d.getDate()).padStart(2,'0');return y+'-'+m+'-'+dd;}
function yearFromRaw(r){var d=parseDate(r);return d?d.getFullYear():null;}

function readFeuil1Grid(buffer){
  var wb=XLSX.read(buffer,{type:'buffer'});
  var sheet=wb.Sheets['Feuil1'];
  if(!sheet) return {byKey:new Map(), byInv:new Map()};
  var grid=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,defval:''});
  var byKey=new Map(), byInv=new Map(), byName=new Map();
  var curClient=null;
  for(var i=0;i<grid.length;i++){
    var row=grid[i]||[];
    var a0=String(row[0]??''), a1=String(row[1]??''), a2=String(row[2]??''), a3=String(row[3]??''), a4=String(row[4]??'');
    var low=(a0+' '+a1+' '+a3).toLowerCase();
    var isClient=(low.indexOf('client:')>=0&&low.indexOf('nom du')>=0)||low.indexOf('numero clien')>=0||(a1.toLowerCase().indexOf('t:')>=0&&a3.toLowerCase().indexOf('nom du')>=0);
    if(isClient){
      var name=''; var parts=a0.split(/nom du client\s*:/i);
      if(parts.length!==2) parts=(a0+' '+a3).split(/nom du client\s*:/i);
      if(parts.length===2) name=parts[1].trim();
      if(!name) name=a4.trim();
      var numMatch=/client:\s*(\d+)/i.exec(a0+' '+a3)||/(\d{7,9})/.exec(a2);
      var nkey=normName(name);
      if(name){
        if(!byName.has(nkey)){
          curClient={name:name, number:numMatch?numMatch[1]:a2.trim(), invoices:new Map()};
          byName.set(nkey,curClient);
        }else curClient=byName.get(nkey);
      }
      continue;
    }
    if(!curClient) continue;
    if(/^[-]+$/.test(a0.trim())) continue;
    if(a0.trim() && a0.trim().indexOf('OMMP')>=0) continue;
    if(INV_RE.test(a0.trim())){
      var invNum=a0.trim();
      if(!curClient.invoices.has(invNum)){
        curClient.invoices.set(invNum,{invoiceNumber:invNum, dueDateRaw:row[3]?String(row[3]).trim():'', amount:null, balance:null, payment:null});
      }
      var inv=curClient.invoices.get(invNum);
      // amount/balance might be on next row
      if(inv.amount===null){
        var next=row[4]||''; // but amount usually on row below in col E/F or balance cols? from data: invoice row has empty E,F, next row has E amount, F 0, balance M
        // look ahead
      }
    }
    if(!a0.trim() && curClient.invoices.size>0){
      // check this row for amount/balance/payment
    }
  }
  return {byKey,byInv};
}

module.exports={readFeuil1Grid};