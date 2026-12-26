function admRABMasterRows_(){
 const ss=admBook_(),headers=['ID','JENIS','KELOMPOK','URAIAN','SATUAN','AKTIF','REVISI','HARGA_PO'];let sh=ss.getSheetByName('ADM_JasaRAB');
 if(!sh)sh=ss.insertSheet('ADM_JasaRAB');if(!sh.getLastRow()){sh.appendRow(headers);sh.setFrozenRows(1);}
 if(sh.getLastColumn()===7&&JSON.stringify(sh.getRange(1,1,1,7).getValues()[0])===JSON.stringify(headers.slice(0,7)))sh.getRange(1,8).setValues([['HARGA_PO']]);
 if(JSON.stringify(sh.getRange(1,1,1,Math.max(8,sh.getLastColumn())).getValues()[0])!==JSON.stringify(headers))throw Error('HEADER_TIDAK_SESUAI');
 return sh.getDataRange().getValues().slice(1).filter(r=>r[0]).map(r=>({id:String(r[0]),kind:r[1],group:r[2],description:r[3],unit:r[4],active:r[5]===true,revision:Number(r[6]),poPrice:typeof r[7]==='number'?r[7]:null}));
}
function admRABMasterClean_(x){if(!x||!['PROJEK','PERMIT'].includes(x.kind)||x.kind==='PROJEK'&&!['Feeder','Distribusi','Add-on'].includes(x.group))throw Error('JASA_RAB_TIDAK_VALID');return {kind:x.kind,group:x.kind==='PERMIT'?'':x.group,description:admWorkflowText_(x.description||'',300,true),unit:admWorkflowText_(x.unit||'',40,true),poPrice:x.kind==='PROJEK'&&x.poPrice!==null&&x.poPrice!==undefined&&x.poPrice!==''?admRABNumber_(x.poPrice):null};}
function admRABMasterDispatch_(p,who){
 if(p.action==='publicRABConfig')return {services:admRABMasterRows_().filter(r=>r.active).map(({kind,group,description,unit,poPrice})=>({kind,group,description,unit,poPrice}))};
 if(!who?.admin)throw Error('ADMIN_REQUIRED');const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{const rows=admRABMasterRows_(),sh=admBook_().getSheetByName('ADM_JasaRAB'),key=x=>JSON.stringify([x.kind,x.group,x.description.toLowerCase(),x.unit.toLowerCase()]);
 if(p.action==='rabServicesList')return {records:rows};
 if(p.action==='rabServicesImport'){
  if(!Array.isArray(p.records)||!p.records.length||p.records.length>100)throw Error('BATAS_IMPOR_JASA');const clean=p.records.map(admRABMasterClean_),keys=new Set(rows.map(key)),fresh=[],fill=[];
  for(const x of clean){const k=key(x),old=rows.find(r=>key(r)===k);if(old&&old.poPrice===null&&x.poPrice!==null&&!fill.some(y=>y.old.id===old.id))fill.push({old,x});if(!keys.has(k)){keys.add(k);fresh.push(x);}}
  if(rows.length+fresh.length>2000)throw Error('BATAS_MASTER_JASA');
  if(fresh.length)sh.getRange(sh.getLastRow()+1,1,fresh.length,8).setValues(fresh.map(x=>[Utilities.getUuid(),x.kind,x.group,x.description,x.unit,true,1,x.poPrice===null?'':x.poPrice]));
  for(const {old,x}of fill){const physical=sh.getDataRange().getValues().findIndex((r,i)=>i&&r[0]===old.id)+1;sh.getRange(physical,7,1,2).setValues([[old.revision+1,x.poPrice]]);}
  return {added:fresh.length,updated:fill.length,skipped:p.records.length-fresh.length-fill.length};
 }
 if(p.action==='rabServiceSave'){
  const index=rows.findIndex(r=>r.id===p.id);if(index<0)throw Error('DATA_TIDAK_DITEMUKAN');const old=rows[index];if(old.revision!==p.revision)throw Error('DATA_BERUBAH_MUAT_ULANG');
  const x=admRABMasterClean_(p.record);if(typeof p.record.active!=='boolean')throw Error('JASA_RAB_TIDAK_VALID');if(rows.some(r=>r.id!==old.id&&key(r)===key(x)))throw Error('JASA_SUDAH_ADA');
  const physical=sh.getDataRange().getValues().findIndex((r,i)=>i&&r[0]===p.id)+1;sh.getRange(physical,1,1,8).setValues([[old.id,x.kind,x.group,x.description,x.unit,p.record.active,old.revision+1,x.poPrice===null?'':x.poPrice]]);return {updated:true};
 }
 throw Error('INVALID_ACTION');
 }finally{lock.releaseLock();}
}
