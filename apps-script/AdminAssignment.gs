const ADM_ASSIGNMENT_ID_='BCI_BUILTIN_SURAT_TUGAS';
function admAssignmentTemplate_(){return {ID:ADM_ASSIGNMENT_ID_,NAMA:'Surat Tugas Karyawan / Tim Lapangan',KODE:'ST',FIELDS:[],REVISI:1,TYPE:'ASSIGNMENT'};}
function admAssignmentCreate_(p){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{admWorkflowSheets_();if(typeof p.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(p.requestId))throw Error('REQUEST_ID_TIDAK_VALID');const access=admAccess_(p),f=p.fields||{},v={};
 for(const key of ['assigner','assignerRole','project','location','leader','tasks','city'])v[key]=admWorkflowText_(f[key]||'',key==='tasks'?2000:200,true);
 v.start=admDate_(f.start);v.end=admDate_(f.end);if(v.end<v.start)throw Error('RENTANG_TANGGAL_TIDAK_VALID');
 if(!Array.isArray(f.team)||!f.team.length||f.team.length>20)throw Error('TIM_SURAT_TUGAS_TIDAK_VALID');
 v.team=f.team.map(x=>({name:admWorkflowText_(x.name||'',160,true),id:admWorkflowText_(x.id||'',80,false),role:admWorkflowText_(x.role||'',120,true)}));
 const hash=admAuthDigest_(JSON.stringify(v)),rows=admRows_('ADM_SuratTemplate'),old=rows.find(r=>r.ID===p.requestId);
 if(old){if(old.TEMPLATE_ID!==ADM_ASSIGNMENT_ID_||!admAuthEqual_(old.AKSES_HASH,access)||!admAuthEqual_(old.REQUEST_HASH,hash))throw Error('REQUEST_CONFLICT');return admPublicReceipt_(old,true);}
 const date=Utilities.formatDate(new Date(),'Asia/Jakarta','yyyy-MM-dd'),year=date.slice(0,4);
 if(rows.filter(r=>String(r.TANGGAL_SURAT)===date).length>=admPublicDailyLimit_())throw Error('BATAS_HARIAN_TERCAPAI');
 let sequence=rows.filter(r=>r.KODE==='ST'&&String(r.TAHUN)===year).reduce((n,r)=>Math.max(n,Number(r.URUTAN)||0),0)+1,number;
 do{number=String(sequence).padStart(4,'0')+'/ST/BCI/'+date.slice(5,7)+'/'+year;if(rows.some(r=>r.NOMOR_SURAT===number))sequence++;else break;}while(true);
 v.company=admBASettings_().company;const body='SURAT TUGAS\nNomor: '+number+'\n\nYang bertanda tangan di bawah ini:\nNama: '+v.assigner+'\nJabatan: '+v.assignerRole+'\nPerusahaan: '+v.company+'\n\nDengan ini menugaskan:\n'+v.team.map((x,i)=>(i+1)+'. '+x.name+' | '+(x.id||'-')+' | '+x.role).join('\n')+'\n\nProyek / kegiatan: '+v.project+'\nLokasi: '+v.location+'\nWaktu: '+v.start+' s.d. '+v.end+'\nPenanggung jawab: '+v.leader+'\nUraian tugas: '+v.tasks+'\n\nDalam melaksanakan tugas, karyawan / tim wajib berkoordinasi dengan penanggung jawab, menjaga ketertiban dan keselamatan kerja, serta menyampaikan laporan hasil pekerjaan kepada perusahaan.\n\nDemikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab dan digunakan sebagaimana mestinya.\n\n'+v.city+', '+date+'\n'+v.company+'\n'+v.assignerRole+'\n\n\n'+v.assigner;
 const now=new Date().toISOString(),r={ID:p.requestId,NOMOR_SURAT:number,TEMPLATE_ID:ADM_ASSIGNMENT_ID_,TEMPLATE_NAMA:'Surat Tugas Karyawan / Tim Lapangan',KODE:'ST',TAHUN:year,URUTAN:sequence,TANGGAL_SURAT:date,ISI:body,DATA_JSON:JSON.stringify(v),AKSES_HASH:access,REQUEST_HASH:hash,DIBUAT_PADA:now,DIUBAH_PADA:now};admWrite_('ADM_SuratTemplate',r);return admPublicReceipt_(r,true);
 }finally{lock.releaseLock();}
}
