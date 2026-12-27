const ADM_RAB_HEADERS_=['ID','NOMOR','JENIS','DATA_JSON','TOTAL_JSON','AKSES_HASH','REQUEST_HASH','STATUS','CATATAN','REVISI','DIBUAT_PADA','DIUBAH_PADA'];
function admRABSheet_(){const ss=admBook_();let sh=ss.getSheetByName('ADM_RAB');if(!sh)sh=ss.insertSheet('ADM_RAB');if(!sh.getLastRow()){sh.appendRow(ADM_RAB_HEADERS_);sh.setFrozenRows(1);}if(JSON.stringify(sh.getRange(1,1,1,Math.max(sh.getLastColumn(),ADM_RAB_HEADERS_.length)).getValues()[0])!==JSON.stringify(ADM_RAB_HEADERS_))throw Error('HEADER_TIDAK_SESUAI');return sh;}
function admRABNumber_(v,max=1000000000000){if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max)throw Error('ANGKA_RAB_TIDAK_VALID');return v;}
function admRABCalc_(f){
 if(!f||!['PROJEK','PERMIT'].includes(f.kind)||!Array.isArray(f.items)||!f.items.length||f.items.length>100)throw Error('RAB_TIDAK_VALID');
 const data={kind:f.kind};for(const key of ['uploader','project','location','purpose'])data[key]=admWorkflowText_(f[key]||'',key==='purpose'?1000:200,true);if(f.applicant!==undefined)data.applicant=admWorkflowText_(f.applicant,200,true);data.date=admDate_(f.date);
 if(f.kind==='PERMIT'){data.homepass=admRABNumber_(f.homepass,10000000);if(!data.homepass)throw Error('HOMEPASS_WAJIB');}
 const round=n=>Math.round(n*100)/100;let income=0,cost=0;
 data.items=f.items.map(x=>{
  const v={description:admWorkflowText_(x.description||'',300,true),unit:admWorkflowText_(x.unit||'',40,true),qty:admRABNumber_(x.qty,10000000),price:admRABNumber_(x.price)};
  v.total=round(v.qty*v.price);if(v.total>1e14)throw Error('ANGKA_RAB_TIDAK_VALID');
  if(f.kind==='PROJEK'){if(!['Feeder','Distribusi','Add-on'].includes(x.group))throw Error('RAB_TIDAK_VALID');v.group=x.group;v.costQty=admRABNumber_(x.costQty,10000000);v.costPrice=admRABNumber_(x.costPrice);v.cost=round(v.costQty*v.costPrice);if(v.cost>1e14)throw Error('ANGKA_RAB_TIDAK_VALID');income+=v.total;cost+=v.cost;v.margin=round(v.total-v.cost);}else cost+=v.total;
  return v;
 });if(income>1e14||cost>1e14)throw Error('ANGKA_RAB_TIDAK_VALID');
 return {data,totals:{income:round(income),cost:round(cost),margin:f.kind==='PROJEK'?round(income-cost):null,perHomepass:f.kind==='PERMIT'?round(cost/data.homepass):null}};
}
function admRABReceipt_(r){return {id:r.ID,number:r.NOMOR,kind:r.JENIS,data:JSON.parse(r.DATA_JSON),totals:JSON.parse(r.TOTAL_JSON),status:r.STATUS,note:r.CATATAN,revision:Number(r.REVISI)};}
function admRABDispatch_(p,who){
 const publicAction=['publicRABCreate','publicRABRead'].includes(p.action);if(!publicAction&&!who?.admin)throw Error('ADMIN_REQUIRED');
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{admRABSheet_();const rows=admRows_('ADM_RAB');
  if(p.action==='publicRABRead'){const hash=admAccess_(p),r=rows.find(r=>admAuthEqual_(r.AKSES_HASH,hash));if(!r)throw Error('KODE_TIDAK_DITEMUKAN');return admRABReceipt_(r);}
  if(p.action==='publicRABCreate'){
   if(typeof p.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(p.requestId))throw Error('REQUEST_ID_TIDAK_VALID');
   const access=admAccess_(p),calc=admRABCalc_(p.fields),fingerprint=admAuthDigest_(JSON.stringify(calc)),old=rows.find(r=>r.ID===p.requestId);
   if(old){if(!admAuthEqual_(old.AKSES_HASH,access)||!admAuthEqual_(old.REQUEST_HASH,fingerprint))throw Error('REQUEST_CONFLICT');const receipt=admRABReceipt_(old);if(receipt.data.registryOnly){calc.data.letter=receipt.data.letter;return {...receipt,registryOnly:true,data:calc.data,totals:calc.totals};}return receipt;}
   if(!calc.data.applicant)throw Error('PEMOHON_RAB_WAJIB');
   if(calc.data.items.some(x=>!admRABMasterRows_().some(s=>s.active&&s.kind===calc.data.kind&&s.description===x.description&&s.unit===x.unit&&(s.kind==='PERMIT'||s.group===x.group))))throw Error('JASA_RAB_TIDAK_VALID');
   if(calc.data.kind==='PROJEK')for(const x of calc.data.items){const service=admRABMasterRows_().find(s=>s.active&&s.kind==='PROJEK'&&s.group===x.group&&s.description===x.description&&s.unit===x.unit);if(service.poPrice===null)throw Error('HARGA_PO_BELUM_DIATUR');if(service.poPrice!==x.price)throw Error('HARGA_PO_BERUBAH');}
   const today=admJakartaDay_(new Date());if(rows.filter(r=>admJakartaDay_(r.DIBUAT_PADA)===today).length>=admPublicDailyLimit_())throw Error('BATAS_HARIAN_TERCAPAI');
   const year=calc.data.date.slice(0,4),sameYear=rows.filter(r=>String(r.NOMOR).endsWith('/'+year));
   let sequence=sameYear.length;
   for(const r of sameYear){const match=String(r.NOMOR).match(/^(\d+)\/RAB\/(?:PROJEK|PERMIT)\/BCI\/\d{4}$/);if(match){const n=Number(match[1]);if(!Number.isSafeInteger(n)||n<1)throw Error('NOMOR_RAB_TIDAK_VALID');sequence=Math.max(sequence,n);}}
   if(!Number.isSafeInteger(sequence+1))throw Error('NOMOR_RAB_TIDAK_VALID');sequence++;
   const number=String(sequence).padStart(4,'0')+'/RAB/'+calc.data.kind+'/BCI/'+year,now=new Date().toISOString();
   const settings=admBASettings_();calc.data.letter={company:settings.company,address:settings.companyAddress,director:settings.director};
   const r={ID:p.requestId,NOMOR:number,JENIS:calc.data.kind,DATA_JSON:JSON.stringify({registryOnly:true,kind:calc.data.kind,project:calc.data.project,uploader:calc.data.uploader,applicant:calc.data.applicant,date:calc.data.date,letter:calc.data.letter}),TOTAL_JSON:'{}',AKSES_HASH:access,REQUEST_HASH:fingerprint,STATUS:'Dokumen dibuat',CATATAN:'',DIBUAT_PADA:now,DIUBAH_PADA:now};admWrite_('ADM_RAB',r);return {...admRABReceipt_({...r,REVISI:1}),registryOnly:true,data:calc.data,totals:calc.totals};
  }
  if(p.action==='rabAdminList')return {records:rows.map(admRABReceipt_)};
  if(p.action==='rabUpdateStatus'){const r=rows.find(r=>r.ID===p.ID);if(!r)throw Error('DATA_TIDAK_DITEMUKAN');if(JSON.parse(r.DATA_JSON).registryOnly)throw Error('RAB_HANYA_REGISTER');if(Number(p.revision)!==Number(r.REVISI))throw Error('DATA_BERUBAH_MUAT_ULANG');if(!['Diajukan','Ditinjau','Disetujui','Ditolak'].includes(p.status))throw Error('STATUS_TIDAK_VALID');const note=admWorkflowText_(p.note||'',2000,false);admWrite_('ADM_RAB',{ID:r.ID,STATUS:p.status,CATATAN:note,DIUBAH_PADA:new Date().toISOString()},r);admAuthAudit_(who.uid||who.email,'RAB_STATUS',r.ID);return {updated:true};}
  throw Error('INVALID_ACTION');
 }finally{lock.releaseLock();}
}

function admRABRegister_(){return admRows_('ADM_RAB').map(r=>({number:r.NOMOR,date:JSON.parse(r.DATA_JSON).date,template:'Surat Permohonan RAB '+r.JENIS}));}
