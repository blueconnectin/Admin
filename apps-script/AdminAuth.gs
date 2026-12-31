/** Independent Administrasi accounts. Password PBKDF2 is computed by the edge, then peppered here. */
const ADM_AUTH_HEADERS_=['ID','EMAIL','NAMA','ROLE','AKTIF','SALT','VERIFIER','VERSI_SESI','GAGAL_LOGIN','DIBLOKIR_SAMPAI','DIBUAT_PADA','DIUBAH_PADA'];
function admAuthSheets_(){
 const ss=admBook_();let users=ss.getSheetByName('ADM_Akun'),sessions=ss.getSheetByName('ADM_Sesi');
 if(!users){users=ss.insertSheet('ADM_Akun');users.appendRow(ADM_AUTH_HEADERS_);users.setFrozenRows(1);}
 if(!sessions){sessions=ss.insertSheet('ADM_Sesi');sessions.appendRow(['TOKEN_HASH','USER_ID','VERSI_SESI','BERAKHIR_PADA','DIBUAT_PADA']);sessions.setFrozenRows(1);}
 return {users,sessions};
}
function admAuthSecret_(){const props=PropertiesService.getScriptProperties();let value=props.getProperty('ADM_PASSWORD_PEPPER');if(!value){value=Utilities.getUuid()+Utilities.getUuid();props.setProperty('ADM_PASSWORD_PEPPER',value);}return value;}
function admAuthDigest_(value){return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(value),admAuthSecret_())).replace(/=+$/,'');}
function admAuthRandom_(){return (Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');}
function admAuthEqual_(a,b){a=String(a);b=String(b);let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0;}
function admAuthEmail_(v){if(typeof v!=='string'||v.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(v.trim()))throw Error('INVALID_EMAIL');const email=v.trim().toLowerCase();if(/^[=+@-]/.test(email))throw Error('INVALID_EMAIL');return email;}
function admAuthProof_(v){if(typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v))throw Error('INVALID_PASSWORD_PROOF');return v;}
function admAuthPublic_(r){return {id:r[0],email:r[1],name:String(r[2]).replace(/^'/,''),role:r[3],active:r[4]===true||r[4]===1};}
// BCI SSO links are explicit, one-to-one and separate from the administration records
// and native accounts. No identity or role is inferred from email similarity.
const ADM_PORTAL_HEADERS_=['LINK_ID','PORTAL_UID','ADM_USER_ID','ACTIVE','CREATED_AT'];
function admPortalIdentity_(token){
 if(typeof token!=='string'||token.length>16000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))throw Error('PORTAL_ACCESS_DENIED');
 let response;try{response=UrlFetchApp.fetch('https://mobile.blueconnect.id/api/administrasi/identity',{method:'get',headers:{Authorization:'Bearer '+token,'X-BCI-Policy-Version':'1','X-BCI-Profile-Version':'1'},muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true});}catch{throw Error('PORTAL_UNAVAILABLE');}
 if(response.getResponseCode()>=500)throw Error('PORTAL_UNAVAILABLE');
 if(response.getResponseCode()!==200)throw Error('PORTAL_ACCESS_DENIED');
 let d;try{d=JSON.parse(response.getContentText());}catch{throw Error('PORTAL_ACCESS_DENIED');}
 if(!d||d.audience!=='blueconnect-administrasi'||typeof d.uid!=='string'||!/^[-\w]{1,128}$/.test(d.uid)||/^[-=+@]/.test(d.uid)||typeof d.portalAdmin!=='boolean'||!Number.isInteger(d.expiresAt)||d.expiresAt<=Math.floor(Date.now()/1000))throw Error('PORTAL_ACCESS_DENIED');
 return d;
}
function admPortalLinks_(create=false){
 const ss=admBook_();let sheet=ss.getSheetByName('Portal_Administrasi_Links');
 if(!sheet){if(!create)return {sheet:null,rows:[]};sheet=ss.insertSheet('Portal_Administrasi_Links');sheet.appendRow(ADM_PORTAL_HEADERS_);sheet.setFrozenRows(1);}
 const values=sheet.getDataRange().getValues(),headers=values[0]||[];
 if(JSON.stringify(headers)!==JSON.stringify(ADM_PORTAL_HEADERS_))throw Error('SCHEMA_CONFLICT');
 return {sheet,rows:values.slice(1)};
}
function admPortalRole_(u,identity){
 if(!u||!admAuthPublic_(u).active||!['ADMIN','STAF'].includes(u[3])||(u[3]==='ADMIN'&&!identity.portalAdmin)||(identity.requiredRole!==undefined&&identity.requiredRole!==u[3]))throw Error('PORTAL_ACCESS_DENIED');
}
function admAuthPasswordUser_(sh,rows,x,now){
 const email=admAuthEmail_(x.email),u=rows.find(r=>r[1]===email),cache=CacheService.getScriptCache(),key='adm-login-'+admAuthDigest_(email),attempts=Number(cache.get(key)||0);
 if(attempts>=10||u&&Number(u[9])>now)throw Error('TOO_MANY_ATTEMPTS');
 const proof=admAuthProof_(x.proof),valid=u&&admAuthPublic_(u).active&&admAuthEqual_(u[6],admAuthDigest_('password:'+proof));
 if(!valid){cache.put(key,String(attempts+1),900);if(u){u[8]=Number(u[8]||0)+1;if(u[8]>=10){u[9]=now+900000;u[8]=0;}sh.users.getRange(rows.indexOf(u)+2,9,1,2).setValues([[u[8],u[9]]]);}throw Error('INVALID_CREDENTIALS');}
 sh.users.getRange(rows.indexOf(u)+2,9,1,2).setValues([[0,0]]);cache.remove(key);return u;
}
function admAuthIssue_(sh,u,now,linkId=''){
 const token=admAuthRandom_(),row=[admAuthDigest_('session:'+token),u[0],u[7],now+28800000,new Date()];
 if(linkId){
  const headers=sh.sessions.getDataRange().getValues()[0]||[];
  if(headers.length>6||headers[5]&&headers[5]!=='PORTAL_LINK_ID')throw Error('SCHEMA_CONFLICT');
  if(!headers[5])sh.sessions.getRange(1,6,1,1).setValues([['PORTAL_LINK_ID']]);
  row.push(linkId);
 }
 sh.sessions.appendRow(row);
 const all=sh.sessions.getDataRange().getValues();for(let i=all.length-1;i>=1;i--)if(Number(all[i][3])<=now)sh.sessions.deleteRow(i+1);
 admAuthAudit_(u[0],linkId?'LOGIN_ADM_BCI':'LOGIN_ADM',u[0]);
 return {user:admAuthPublic_(u),sessionToken:token};
}
// Explicit new-profile intent comes only from the verified BCI identity response.
function admProvisionProfile_(sh,rows,identity,now){
 const grant=identity.profileProvision;
 if(!grant||typeof grant.grantId!=='string'||!/^[-a-f0-9]{36}$/.test(grant.grantId)||!["STAF"].includes(grant.role)||grant.role!==identity.requiredRole||identity.expiresAt<=Math.floor(now/1000))throw Error('PORTAL_LINK_REQUIRED');
 const email=admAuthEmail_(grant.email),name=String(grant.name||'').trim(),id='ADMU-BCI-'+grant.grantId;
 if(!name||name.length>100||/^[=+@-]/.test(email)||/[\r\n\x00-\x1f]/.test(name))throw Error('PORTAL_LINK_REQUIRED');
 const marker=admAuthDigest_('portal-provision:'+grant.grantId+':'+identity.uid);
 const links=admPortalLinks_();
 // Do not resurrect revoked links or silently take over an existing native record.
 if(links.rows.some(r=>r[1]===identity.uid||r[2]===id))throw Error('PORTAL_LINK_REQUIRED');
 const matches=rows.filter(r=>r[0]===id||String(r[1]||'').trim().toLowerCase()===email);
 if(matches.length>1)throw Error('PORTAL_LINK_CONFLICT');
 const existing=matches[0];
 if(existing&&(existing[0]!==id||existing[1]!==email||existing[3]!==grant.role||!admAuthPublic_(existing).active||!admAuthEqual_(existing[6],marker)))throw Error('PORTAL_LINK_REQUIRED');
 if(grant.nip)throw Error('PORTAL_LINK_REQUIRED');
 const header=sh.users.getDataRange().getValues()[0]||[];
 if(ADM_AUTH_HEADERS_.some((h,i)=>header[i]!==h))throw Error('PORTAL_LINK_CONFLICT');
 let u=existing;
 if(!u){u=[id,email,"'"+name,grant.role,true,admAuthRandom_(),marker,1,0,0,new Date(),new Date()];sh.users.appendRow(u);rows.push(u);}
 admPortalRole_(u,identity);
 
 const binding=['LINK-'+Utilities.getUuid(),identity.uid,id,true,new Date()];
 admPortalLinks_(true).sheet.appendRow(binding);
 admAuthAudit_(id,'PROVISION_BCI_PROFILE',id);
 return {u,binding};
}
function admPortalExchange_(sh,rows,x,identity,now,link){
 if(identity.expiresAt<=Math.floor(now/1000))throw Error('PORTAL_ACCESS_DENIED');
 let active=admPortalLinks_().rows.filter(r=>r[3]===true);
 let uidMatches=active.filter(r=>r[1]===identity.uid),u,binding;
 if(uidMatches.length>1)throw Error('PORTAL_LINK_CONFLICT');
 if(link){
  if(x.confirmed!==true)throw Error('PORTAL_CONFIRM_REQUIRED');
  u=admAuthPasswordUser_(sh,rows,x,now);admPortalRole_(u,identity);
  if(rows.filter(r=>r[0]===u[0]).length!==1||rows.filter(r=>r[1]===u[1]).length!==1)throw Error('PORTAL_LINK_CONFLICT');
  const nativeMatches=active.filter(r=>r[2]===u[0]);
  if(nativeMatches.length>1||uidMatches.length&&uidMatches[0][2]!==u[0]||nativeMatches.length&&nativeMatches[0][1]!==identity.uid)throw Error('PORTAL_LINK_CONFLICT');
  binding=uidMatches[0];
  if(!binding){binding=['LINK-'+Utilities.getUuid(),identity.uid,u[0],true,new Date()];admPortalLinks_(true).sheet.appendRow(binding);admAuthAudit_(u[0],'LINK_ADM_BCI',u[0]);}
 }else{
  binding=uidMatches[0];if(!binding){const prepared=admProvisionProfile_(sh,rows,identity,now);u=prepared.u;binding=prepared.binding;active.push(binding);}
  const sameNative=active.filter(r=>r[2]===binding[2]);if(sameNative.length!==1)throw Error('PORTAL_LINK_CONFLICT');
  const matches=rows.filter(r=>r[0]===binding[2]);if(matches.length!==1)throw Error('PORTAL_ACCESS_DENIED');u=matches[0];admPortalRole_(u,identity);
 }
 return admAuthIssue_(sh,u,now,binding[0]);
}
function admAuthSession_(token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw Error('AUTH_REQUIRED');
 const sh=admAuthSheets_(),hash=admAuthDigest_('session:'+token),now=Date.now();
 const sessions=sh.sessions.getDataRange().getValues().slice(1).filter(r=>admAuthEqual_(r[0],hash)&&Number(r[3])>now);if(sessions.length!==1)throw Error('AUTH_REQUIRED');const s=sessions[0];
 const users=sh.users.getDataRange().getValues().slice(1).filter(r=>r[0]===s[1]);if(users.length!==1)throw Error('AUTH_REQUIRED');const u=users[0];if(!u||!admAuthPublic_(u).active||Number(u[7])!==Number(s[2]))throw Error('AUTH_REQUIRED');
 if(s[5]){const matches=admPortalLinks_().rows.filter(r=>r[0]===s[5]&&r[2]===u[0]&&r[3]===true);if(matches.length!==1)throw Error('AUTH_REQUIRED');}
 return {...admAuthPublic_(u),uid:u[0],admin:u[3]==='ADMIN'};
}
function admPortalRevoke_(id){const links=admPortalLinks_();let changed=false;for(let i=0;i<links.rows.length;i++)if(links.rows[i][2]===id&&links.rows[i][3]===true){links.sheet.getRange(i+2,4,1,1).setValues([[false]]);changed=true;}return changed;}
function admAuthAudit_(who,action,target){const audit=admBook_().getSheetByName('ADM_Audit');if(audit)audit.appendRow([new Date(),who,action,target]);}
function admAuthDispatch_(p){
 const portalAction=['authPortalLogin','authPortalLink'].includes(p.action);
 const identity=portalAction?admPortalIdentity_(p.record?.portalToken):null;
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const sh=admAuthSheets_(),rows=sh.users.getDataRange().getValues().slice(1),x=p.record||{},action=p.action,now=Date.now();admAuthSecret_();
  if(action==='authConfig')return {method:'password',setupRequired:rows.length===0};
  if(action==='authChallenge'){
   const email=admAuthEmail_(x.email),u=rows.find(r=>r[1]===email);
   return {salt:u?u[5]:admAuthRandom_(),iterations:100000};
  }
  if(action==='authSetup'){
   if(rows.length)throw Error('ADMIN_ALREADY_CONFIGURED');
   const props=PropertiesService.getScriptProperties(),code=props.getProperty('ADM_SETUP_HASH'),expiry=Number(props.getProperty('ADM_SETUP_EXPIRES'));
   const cache=CacheService.getScriptCache(),key='adm-setup-attempts',attempts=Number(cache.get(key)||0);if(attempts>=10)throw Error('TOO_MANY_ATTEMPTS');cache.put(key,String(attempts+1),900);
   if(!code||expiry<now||typeof x.code!=='string'||!admAuthEqual_(code,admAuthDigest_('setup:'+x.code.trim())))throw Error('SETUP_CODE_INVALID');
   const email=admAuthEmail_(x.email),salt=String(x.salt||'');if(!/^[a-f0-9]{64}$/.test(salt))throw Error('INVALID_PASSWORD_PROOF');
   const id='ADMU-'+Utilities.getUuid(),name=String(x.name||'Admin Administrasi').trim().slice(0,100);
   sh.users.appendRow([id,email,"'"+name,'ADMIN',true,salt,admAuthDigest_('password:'+admAuthProof_(x.proof)),1,0,0,new Date(),new Date()]);
   props.deleteProperty('ADM_SETUP_HASH');props.deleteProperty('ADM_SETUP_EXPIRES');admAuthAudit_(id,'SETUP_ADM_ADMIN',id);return {configured:true};
  }
  if(action==='authLogin')return admAuthIssue_(sh,admAuthPasswordUser_(sh,rows,x,now),now);
  if(portalAction)return admPortalExchange_(sh,rows,x,identity,now,action==='authPortalLink');
  if(action==='authPortalLogout'){
   if(typeof p.sessionToken!=='string'||!/^[a-f0-9]{64}$/.test(p.sessionToken))return {signedOut:false};
   const values=sh.sessions.getDataRange().getValues(),hash=admAuthDigest_('session:'+p.sessionToken);let closed=false;
   for(let i=values.length-1;i>=1;i--)if(values[i][5]&&admAuthEqual_(values[i][0],hash)){sh.sessions.deleteRow(i+1);closed=true;}
   return {signedOut:closed};
  }
  if(action==='authResetPassword'){
   const email=admAuthEmail_(x.email),key='ADM_RESET_'+admAuthDigest_(email),props=PropertiesService.getScriptProperties(),cache=CacheService.getScriptCache(),attemptKey='adm-reset-'+admAuthDigest_(email),attempts=Number(cache.get(attemptKey)||0);
   if(attempts>=10)throw Error('TOO_MANY_ATTEMPTS');
   cache.put(attemptKey,String(attempts+1),900);
   let recovery;try{recovery=JSON.parse(props.getProperty(key)||'null');}catch(_){}
   const user=rows.find(r=>r[1]===email);
   if(!recovery||recovery.expires<now||!user||!admAuthPublic_(user).active||typeof x.code!=='string'||!admAuthEqual_(recovery.hash,admAuthDigest_('reset:'+x.code.trim())))throw Error('RESET_CODE_INVALID');
   if(!/^[a-f0-9]{64}$/.test(String(x.salt||'')))throw Error('INVALID_PASSWORD_PROOF');
   const verifier=admAuthDigest_('password:'+admAuthProof_(x.proof));
   props.deleteProperty(key);
   user[5]=x.salt;user[6]=verifier;user[7]=Number(user[7])+1;user[8]=0;user[9]=0;user[11]=new Date();
   sh.users.getRange(rows.indexOf(user)+2,6,1,7).setValues([user.slice(5,12)]);
   cache.remove('adm-login-'+admAuthDigest_(email));cache.remove(attemptKey);
   admPortalRevoke_(user[0]);admAuthAudit_(user[0],'RECOVER_ADM_PASSWORD',user[0]);return {updated:true};
  }
  const who=admAuthSession_(p.sessionToken);
  if(action==='authMe')return {user:who};
  if(action==='authLogout'){
   const values=sh.sessions.getDataRange().getValues(),hash=admAuthDigest_('session:'+p.sessionToken);for(let i=values.length-1;i>=1;i--)if(admAuthEqual_(values[i][0],hash))sh.sessions.deleteRow(i+1);return {signedOut:true};
  }
  if(who.role!=='ADMIN')throw Error('ADMIN_REQUIRED');
  if(action==='authUsers'){const links=admPortalLinks_().rows;return {users:rows.map(r=>({...admAuthPublic_(r),portalLinked:links.some(l=>l[2]===r[0]&&l[3]===true)}))};}
  if(action==='authPortalRevoke'){
   if(x.confirmed!==true)throw Error('PORTAL_CONFIRM_REQUIRED');
   if(!rows.some(r=>r[0]===x.id))throw Error('ACCOUNT_NOT_FOUND');
   const changed=admPortalRevoke_(x.id);if(changed)admAuthAudit_(who.uid,'UNLINK_ADM_BCI',x.id);return {updated:changed};
  }
  if(action==='authCreateUser'){
   const email=admAuthEmail_(x.email),name=String(x.name||'').trim(),salt=String(x.salt||'');if(!name||name.length>100||!['ADMIN','STAF'].includes(x.role)||!/^[a-f0-9]{64}$/.test(salt))throw Error('INVALID_ACCOUNT');
   if(rows.some(r=>r[1]===email))throw Error('EMAIL_EXISTS');const id='ADMU-'+Utilities.getUuid();
   sh.users.appendRow([id,email,"'"+name,x.role,true,salt,admAuthDigest_('password:'+admAuthProof_(x.proof)),1,0,0,new Date(),new Date()]);admAuthAudit_(who.uid,'CREATE_ADM_ACCOUNT',id);return {id};
  }
  const user=rows.find(r=>r[0]===x.id);if(!user)throw Error('ACCOUNT_NOT_FOUND');const index=rows.indexOf(user)+2;
  if(action==='authPassword'){
   if(!/^[a-f0-9]{64}$/.test(String(x.salt||'')))throw Error('INVALID_PASSWORD_PROOF');
   user[5]=x.salt;user[6]=admAuthDigest_('password:'+admAuthProof_(x.proof));user[7]=Number(user[7])+1;user[8]=0;user[9]=0;user[11]=new Date();sh.users.getRange(index,6,1,7).setValues([user.slice(5,12)]);admPortalRevoke_(user[0]);admAuthAudit_(who.uid,'RESET_ADM_PASSWORD',user[0]);return {updated:true};
  }
  if(action==='authSetActive'){
   if(typeof x.active!=='boolean')throw Error('INVALID_ACCOUNT');if(user[0]===who.uid&&!x.active)throw Error('CANNOT_DISABLE_SELF');
   if(!x.active&&user[3]==='ADMIN'&&rows.filter(r=>r[3]==='ADMIN'&&admAuthPublic_(r).active).length<=1)throw Error('LAST_ADMIN_REQUIRED');
   user[4]=x.active;user[7]=Number(user[7])+1;user[11]=new Date();sh.users.getRange(index,5,1,8).setValues([user.slice(4,12)]);if(!x.active)admPortalRevoke_(user[0]);admAuthAudit_(who.uid,x.active?'ENABLE_ADM_ACCOUNT':'DISABLE_ADM_ACCOUNT',user[0]);return {updated:true};
  }
  throw Error('INVALID_ACTION');
 }finally{lock.releaseLock();}
}
/** Run once in the Apps Script editor as the owner; never exposes credentials publicly. */
function prepareAdminSetup(){
 admOwner_();setupAdmin();
 const lock=LockService.getScriptLock();lock.waitLock(20000);try{
  if(admAuthSheets_().users.getLastRow()>1)throw Error('ADMIN_ALREADY_CONFIGURED');
  const code=admAuthRandom_(),props=PropertiesService.getScriptProperties();props.setProperty('ADM_SETUP_HASH',admAuthDigest_('setup:'+code));props.setProperty('ADM_SETUP_EXPIRES',String(Date.now()+900000));
  console.log('Kode penyiapan admin Administrasi (berlaku 15 menit): '+code);
 }finally{lock.releaseLock();}
}


/** Run only by the project owner in the Apps Script editor. */
function prepareAdminPasswordReset(){
 admOwner_();const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const users=admAuthSheets_().users.getDataRange().getValues().slice(1).filter(r=>r[3]==='ADMIN'&&admAuthPublic_(r).active);
  if(!users.length)throw Error('ACCOUNT_NOT_FOUND');
  const props=PropertiesService.getScriptProperties();
  users.forEach(u=>{const code=admAuthRandom_();props.setProperty('ADM_RESET_'+admAuthDigest_(u[1]),JSON.stringify({hash:admAuthDigest_('reset:'+code),expires:Date.now()+900000}));console.log('Reset password '+u[1]+' — kode sekali pakai (15 menit): '+code);});
 }finally{lock.releaseLock();}
}

/** Owner-only, read-only diagnostic for the deployed central identity callback.
 * Sends only a synthetic invalid token; no account or employee data. */
function testAdministrasiPortalConnection(){
 admOwner_();
 ScriptApp.requireScopes(ScriptApp.AuthMode.FULL,['https://www.googleapis.com/auth/script.external_request']);
 try{
  const response=UrlFetchApp.fetch('https://mobile.blueconnect.id/api/administrasi/identity',{method:'get',headers:{Authorization:'Bearer a.b.c'},muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true});
  const status=response.getResponseCode();
  console.log('Administrasi portal callback HTTP '+status+'; expected anonymous denial 401/403.');
  if(![401,403].includes(status))throw Error('ADM_PORTAL_CALLBACK_UNEXPECTED');
 }catch(err){
  const detail=String(err.message||err);
  if(/permission|authorization|scope|izin|otorisasi/i.test(detail))throw Error('ADM_PORTAL_EXTERNAL_REQUEST_PERMISSION_REQUIRED');
  if(detail==='ADM_PORTAL_CALLBACK_UNEXPECTED')throw err;
  throw Error('ADM_PORTAL_CALLBACK_NETWORK_ERROR');
 }
}
