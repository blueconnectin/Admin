// Public creation is separate from the existing private administration register.
const ADM_WORKFLOW_SCHEMA_={
 ADM_Template:['ID','NAMA','KODE','ISI','AKTIF','REVISI','DIBUAT_PADA','DIUBAH_PADA'],
 ADM_SuratTemplate:['ID','NOMOR_SURAT','TEMPLATE_ID','TEMPLATE_NAMA','KODE','TAHUN','URUTAN','TANGGAL_SURAT','ISI','DATA_JSON','AKSES_HASH','REQUEST_HASH','REVISI','DIBUAT_PADA','DIUBAH_PADA'],
 ADM_Pengajuan:['ID','JENIS','NAMA','TELEPON','LOKASI','KETERANGAN','STATUS','CATATAN','AKSES_HASH','REQUEST_HASH','REVISI','DIBUAT_PADA','DIUBAH_PADA']
};
function admWorkflowSheets_(){const ss=admBook_();Object.keys(ADM_WORKFLOW_SCHEMA_).forEach(name=>{const sh=ss.getSheetByName(name);if(sh&&sh.getLastRow()&&JSON.stringify(sh.getRange(1,1,1,Math.max(sh.getLastColumn(),ADM_WORKFLOW_SCHEMA_[name].length)).getValues()[0])!==JSON.stringify(ADM_WORKFLOW_SCHEMA_[name]))throw Error('HEADER_TIDAK_SESUAI');});Object.keys(ADM_WORKFLOW_SCHEMA_).forEach(name=>{let sh=ss.getSheetByName(name);if(!sh)sh=ss.insertSheet(name);if(!sh.getLastRow())sh.appendRow(ADM_WORKFLOW_SCHEMA_[name]);sh.setFrozenRows(1);});}
function admWorkflowText_(v,max,required){if(typeof v!=='string'||v.trim().length>max)throw Error('TEKS_TIDAK_VALID');const s=v.trim();if(required&&!s)throw Error('LENGKAPI_FORMULIR');if(/^[=+@-]/.test(s)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))throw Error('AWAL_TEKS_TIDAK_VALID');return s;}
function admTemplateFields_(body){const fields=[...new Set((body.match(/\{\{[A-Z_]+\}\}/g)||[]).map(x=>x.slice(2,-2)))];const valid=['NOMOR_SURAT','TANGGAL_SURAT','NAMA','PIHAK','ALAMAT','LOKASI','KEPERLUAN','ISI_TAMBAHAN'];if(fields.some(x=>!valid.includes(x))||body.replace(/\{\{[A-Z_]+\}\}/g,'').includes('{{')||body.replace(/\{\{[A-Z_]+\}\}/g,'').includes('}}'))throw Error('VARIABEL_TEMPLATE_TIDAK_VALID');return fields.filter(x=>!['NOMOR_SURAT','TANGGAL_SURAT'].includes(x));}
function admPublicTemplate_(r){return {ID:r.ID,NAMA:r.NAMA,KODE:r.KODE,FIELDS:admTemplateFields_(String(r.ISI)),REVISI:r.REVISI};}
function admAccess_(p){if(typeof p.accessCode!=='string'||!/^[a-f0-9]{64}$/.test(p.accessCode))throw Error('KODE_AKSES_TIDAK_VALID');return admAuthDigest_('document:'+p.accessCode);}
function admPublicReceipt_(r,letter){return letter?{id:r.ID,number:r.NOMOR_SURAT,date:r.TANGGAL_SURAT,template:r.TEMPLATE_NAMA,body:r.ISI,...(r.TEMPLATE_ID===ADM_ASSIGNMENT_ID_?{assignment:JSON.parse(r.DATA_JSON)}:{})}:{id:r.ID,kind:r.JENIS,status:r.STATUS,note:r.CATATAN||'',created:r.DIBUAT_PADA,updated:r.DIUBAH_PADA};}
// Each creation workflow retains its existing daily quota; interpret the configured value consistently.
function admPublicDailyLimit_(){const raw=Number(PropertiesService.getScriptProperties().getProperty('ADM_PUBLIC_DAILY_LIMIT'));return Number.isSafeInteger(raw)&&raw>0?raw:200;}
function admJakartaDay_(value){const d=new Date(value);return Number.isFinite(d.getTime())?Utilities.formatDate(d,'Asia/Jakarta','yyyy-MM-dd'):'';}
function admPublicDispatch_(p){
 const actions=['publicBootstrap','publicCreateLetter','publicCreateRequest','publicLookupRequest','publicLookupLetter'];if(!actions.includes(p.action))throw Error('INVALID_ACTION');
 const lock=LockService.getScriptLock();lock.waitLock(30000);try{
 admWorkflowSheets_();
 if(p.action==='publicBootstrap')return {publicVersion:1,templates:admRows_('ADM_Template').filter(r=>r.AKTIF===true).map(admPublicTemplate_).concat([admAssignmentTemplate_()]),letters:admRows_('ADM_SuratTemplate').map(r=>({number:r.NOMOR_SURAT,date:r.TANGGAL_SURAT,template:r.TEMPLATE_NAMA})).concat(admBAPublicRegister_(),admRABRegister_()).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.number).localeCompare(String(a.number))).slice(0,100)};
 const accessHash=admAccess_(p),letter=p.action==='publicCreateLetter'||p.action==='publicLookupLetter',table=letter?'ADM_SuratTemplate':'ADM_Pengajuan';
 const rows=admRows_(table);
 if(p.action.startsWith('publicLookup')){const row=rows.find(r=>admAuthEqual_(String(r.AKSES_HASH),accessHash));if(!row)throw Error('KODE_TIDAK_DITEMUKAN');return admPublicReceipt_(row,letter);}
 if(typeof p.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(p.requestId))throw Error('REQUEST_ID_TIDAK_VALID');
 let record,fingerprint;
 if(letter){
  const fields=p.fields;if(!fields||typeof fields!=='object'||Array.isArray(fields))throw Error('LENGKAPI_FORMULIR');
  const values={};for(const k of ['NAMA','PIHAK','ALAMAT','LOKASI','KEPERLUAN','ISI_TAMBAHAN']){if(fields[k]!==undefined)values[k]=admWorkflowText_(fields[k],k==='ISI_TAMBAHAN'?3000:500,false);}
  fingerprint=admAuthDigest_(JSON.stringify({templateId:p.templateId,revision:p.templateRevision,values}));
  record={TEMPLATE_ID:p.templateId,DATA_JSON:JSON.stringify(values)};
 }else{
  if(!['WIFI_FASUM','ODP_TEMPEL'].includes(p.kind))throw Error('JENIS_PENGAJUAN_TIDAK_VALID');
  record={JENIS:p.kind,NAMA:admWorkflowText_(p.name,160,true),TELEPON:admWorkflowText_(p.phone,30,true),LOKASI:admWorkflowText_(p.location,1000,true),KETERANGAN:admWorkflowText_(p.description||'',3000,false)};
  if(!/^[0-9 ()]{8,30}$/.test(record.TELEPON))throw Error('TELEPON_TIDAK_VALID');
  fingerprint=admAuthDigest_(JSON.stringify(record));
 }
 const old=rows.find(r=>r.ID===p.requestId);if(old){if(!admAuthEqual_(old.AKSES_HASH,accessHash)||!admAuthEqual_(old.REQUEST_HASH,fingerprint))throw Error('REQUEST_CONFLICT');return admPublicReceipt_(old,letter);}
 if(!letter&&admRows_('ADM_BA').some(r=>r.ID===p.requestId))throw Error('REQUEST_CONFLICT');
 const now=new Date().toISOString(),date=Utilities.formatDate(new Date(),'Asia/Jakarta','yyyy-MM-dd');
 const count=[...admRows_('ADM_SuratTemplate'),...admRows_('ADM_Pengajuan')].filter(r=>Utilities.formatDate(new Date(r.DIBUAT_PADA),'Asia/Jakarta','yyyy-MM-dd')===date).length;
 const limit=admPublicDailyLimit_();if(count>=limit)throw Error('BATAS_HARIAN_TERCAPAI');
 if(letter){
  const template=admRows_('ADM_Template').find(r=>r.ID===p.templateId&&r.AKTIF===true);if(!template)throw Error('TEMPLATE_TIDAK_TERSEDIA');if(Number(p.templateRevision)!==Number(template.REVISI))throw Error('TEMPLATE_BERUBAH_MUAT_ULANG');
  const values=JSON.parse(record.DATA_JSON);for(const k of admTemplateFields_(template.ISI)){if(k!=='ISI_TAMBAHAN'&&!values[k])throw Error('LENGKAPI_FORMULIR');}
  const year=date.slice(0,4),sequence=rows.filter(r=>r.KODE===template.KODE&&String(r.TAHUN)===year).reduce((n,r)=>Math.max(n,Number(r.URUTAN)||0),0)+1;
  const number=String(sequence).padStart(4,'0')+'/'+template.KODE+'/BCI/'+date.slice(5,7)+'/'+year;
  record={...record,NOMOR_SURAT:number,TEMPLATE_NAMA:template.NAMA,KODE:template.KODE,TAHUN:year,URUTAN:sequence,TANGGAL_SURAT:date,ISI:template.ISI.replace(/\{\{([A-Z_]+)\}\}/g,(_,k)=>k==='NOMOR_SURAT'?number:k==='TANGGAL_SURAT'?date:values[k]||'')};
  if(record.ISI.length>40000)throw Error('ISI_SURAT_TERLALU_PANJANG');
 }else record={...record,STATUS:'Diajukan',CATATAN:''};
 const row={...record,ID:p.requestId,AKSES_HASH:accessHash,REQUEST_HASH:fingerprint,DIBUAT_PADA:now,DIUBAH_PADA:now};admWrite_(table,row);admBook_().getSheetByName('ADM_Audit').appendRow([now,'PUBLIK',p.action,p.requestId]);return admPublicReceipt_(row,letter);
 }finally{lock.releaseLock();}
}
function admWorkflowAdmin_(p,who){
 if(!who.admin)throw Error('ADMIN_REQUIRED');const lock=LockService.getScriptLock();lock.waitLock(30000);try{admWorkflowSheets_();
 if(p.action==='workflowBootstrap'){const clean=r=>{const {AKSES_HASH,REQUEST_HASH,...value}=r;return value;};return {templates:admRows_('ADM_Template'),requests:admRows_('ADM_Pengajuan').map(clean),generated:admRows_('ADM_SuratTemplate').map(clean)};}
 const id=p.ID||p.requestId;if(typeof id!=='string'||!/^[\w-]{16,80}$/.test(id))throw Error('REQUEST_ID_TIDAK_VALID');const table=p.action==='saveTemplate'?'ADM_Template':p.action==='updateRequest'?'ADM_Pengajuan':'';if(!table)throw Error('INVALID_ACTION');
 const old=admRows_(table).find(r=>r.ID===id);if(p.ID&&!old)throw Error('DATA_TIDAK_DITEMUKAN');
 let record;
 if(p.action==='saveTemplate'){
  const name=admWorkflowText_(p.NAMA,120,true),code=admWorkflowText_(p.KODE,24,true),body=admWorkflowText_(p.ISI,15000,true);if(!/^[A-Z0-9_]{1,24}$/.test(code)||typeof p.AKTIF!=='boolean')throw Error('TEMPLATE_TIDAK_VALID');admTemplateFields_(body);
  if(admRows_('ADM_Template').some(r=>r.ID!==id&&r.KODE===code))throw Error('KODE_TEMPLATE_SUDAH_ADA');
  if(old&&old.KODE!==code&&admRows_('ADM_SuratTemplate').some(r=>r.TEMPLATE_ID===id))throw Error('KODE_TEMPLATE_SUDAH_DIPAKAI');record={NAMA:name,KODE:code,ISI:body,AKTIF:p.AKTIF};
 }else{if(!old)throw Error('DATA_TIDAK_DITEMUKAN');if(!['Diajukan','Diproses','Disetujui','Ditolak','Selesai'].includes(p.STATUS))throw Error('STATUS_TIDAK_VALID');record={STATUS:p.STATUS,CATATAN:admWorkflowText_(p.CATATAN||'',2000,false)};}
 if(old){const same=Object.keys(record).every(k=>String(record[k])===String(old[k]));if(same&&(!p.ID||Number(old.REVISI)===Number(p.REVISI)+1))return {ok:true,id,duplicate:true};if(!p.ID)throw Error('REQUEST_CONFLICT');if(Number(p.REVISI)!==Number(old.REVISI))throw Error('DATA_BERUBAH_MUAT_ULANG');}
 const now=new Date().toISOString();admWrite_(table,{...record,ID:id,DIBUAT_PADA:old?old.DIBUAT_PADA:now,DIUBAH_PADA:now},old);admBook_().getSheetByName('ADM_Audit').appendRow([now,who.email,p.action,id]);return {ok:true,id};
 }finally{lock.releaseLock();}
}
