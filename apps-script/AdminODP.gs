function admODPSheet_(){
 const headers=['NOMOR_ODP','AKTIF','REVISI'],ss=admBook_();let sh=ss.getSheetByName('ADM_ODP');
 if(!sh)sh=ss.insertSheet('ADM_ODP');
 if(!sh.getLastRow()){sh.appendRow(headers);sh.setFrozenRows(1);}
 if(JSON.stringify(sh.getRange(1,1,1,Math.max(3,sh.getLastColumn())).getValues()[0])!==JSON.stringify(headers))throw Error('HEADER_TIDAK_SESUAI');
 return sh;
}
function admODPRows_(){const sh=admODPSheet_();return sh.getDataRange().getValues().slice(1).filter(r=>r[0]).map(r=>({number:String(r[0]),active:r[1]===true,revision:Number(r[2])}));}
function admODPNumber_(v){if(typeof v!=='string')throw Error('NOMOR_ODP_TIDAK_VALID');const n=v.trim().toUpperCase();if(n.length>100||!/^[A-Z0-9][A-Z0-9./ -]*_[A-Z0-9][A-Z0-9./ -]*$/.test(n))throw Error('NOMOR_ODP_TIDAK_VALID');return n;}
function admODPDispatch_(p,who){
 if(!who.admin)throw Error('ADMIN_REQUIRED');
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const rows=admODPRows_(),sh=admODPSheet_();
  if(p.action==='odpList')return {records:rows};
  if(p.action==='odpImport'){
   if(!Array.isArray(p.numbers)||!p.numbers.length||p.numbers.length>200)throw Error('BATAS_IMPOR_ODP');
   const numbers=[...new Set(p.numbers.map(admODPNumber_))],known=new Set(rows.map(r=>r.number.toUpperCase())),fresh=numbers.filter(n=>!known.has(n));
   if(rows.length+fresh.length>5000)throw Error('BATAS_MASTER_ODP');
   if(fresh.length)sh.getRange(sh.getLastRow()+1,1,fresh.length,3).setValues(fresh.map(n=>[n,true,1]));
   return {added:fresh.length,skipped:p.numbers.length-fresh.length};
  }
  if(p.action==='odpSetActive'){
   const index=rows.findIndex(r=>r.number===p.number);if(index<0)throw Error('DATA_TIDAK_DITEMUKAN');
   if(typeof p.active!=='boolean'||rows[index].revision!==p.revision)throw Error('DATA_BERUBAH_MUAT_ULANG');
   sh.getRange(sh.getDataRange().getValues().findIndex((r,i)=>i&&String(r[0])===p.number)+1,2,1,2).setValues([[p.active,p.revision+1]]);return {updated:true};
  }
  throw Error('INVALID_ACTION');
 }finally{lock.releaseLock();}
}
