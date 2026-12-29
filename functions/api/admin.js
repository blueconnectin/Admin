const COOKIE='__Host-admin_session';
const PUBLIC=new Set(['authConfig','authChallenge','authLogin','authSetup','authResetPassword','authPortalLogin','authPortalLink','publicAssignmentCreate','publicRABConfig','publicRABCreate','publicRABRead','publicBootstrap','publicCreateLetter','publicCreateRequest','publicLookupRequest','publicLookupLetter','publicBAConfig','publicBACheck','publicBAStart','publicBAUpload','publicBAFinalize','publicBARead','publicBAFile']);
const AUTH_ACTIONS=new Set([...PUBLIC,'authMe','authLogout','authUsers','authCreateUser','authPassword','authSetActive','authPortalLogout','authPortalRevoke']);
const encoder=new TextEncoder();
const json=(value,status=200,cookie)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(cookie?{'Set-Cookie':cookie}:{})}});
export function adminCookie(token,age=28800){return COOKIE+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;}
export function adminSession(request){const parts=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));if(parts.length!==1)return '';const token=parts[0].slice(COOKIE.length+1);return /^[a-f0-9]{64}$/.test(token)?token:'';}
export async function adminPassword(password,salt){
 if(typeof password!=='string'||password.length<8||password.length>128)throw Error('PASSWORD_LENGTH');
 if(typeof salt!=='string'||!/^[a-f0-9]{64}$/.test(salt))throw Error('INVALID_SALT');
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:100000},key,256);
 return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('');
}
const randomSalt=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
async function limitedJson(request){if(Number(request.headers.get('Content-Length'))>15*1024*1024)throw Error('BODY_TOO_LARGE');const reader=request.body?.getReader();if(!reader)throw Error('INVALID_JSON');let text='',size=0;const decoder=new TextDecoder();try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>15*1024*1024){await reader.cancel();throw Error('BODY_TOO_LARGE')}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();try{return JSON.parse(text)}catch{throw Error('INVALID_JSON')}}finally{reader.releaseLock()}}
export async function handleAdmin({request,env},fetchUpstream=fetch){
 if(request.method!=='POST')return json({error:'METHOD_NOT_ALLOWED'},405);
 const origin=new URL(request.url).origin;
 if(request.headers.get('Origin')!==origin||request.headers.get('Sec-Fetch-Site')==='cross-site')return json({error:'ORIGIN_DENIED'},403);
 if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return json({error:'JSON_REQUIRED'},415);
 let target;try{target=new URL(env.ADMIN_APPS_SCRIPT_URL);if(target.origin!=='https://script.google.com'||!/^\/macros\/(?:u\/\d+\/)?s\/[A-Za-z0-9_-]+\/exec$/.test(target.pathname))throw Error();target.pathname=target.pathname.replace(/\/macros\/u\/\d+\/s\//,'/macros/s/');target.search='';target.hash='';}catch{return json({error:'ADMIN_API_NOT_CONFIGURED'},503)}
 let body;try{body=await limitedJson(request);if(!body||typeof body!=='object'||Array.isArray(body))throw Error('INVALID_JSON')}catch(e){return json({error:e.message},e.message==='BODY_TOO_LARGE'?413:400)}
 if(encoder.encode(JSON.stringify(body)).length>65536&&body.action!=='publicBAUpload')return json({error:'BODY_TOO_LARGE'},413);
 const action=body.action;if(typeof action!=='string'||action.startsWith('auth')&&!AUTH_ACTIONS.has(action))return json({error:'INVALID_ACTION'},400);
 const sessionToken=adminSession(request);
 if(!PUBLIC.has(action)&&!sessionToken)return json({error:'AUTH_REQUIRED'},401);
 async function bridge(payload){
  const r=await fetchUpstream(target.href,{method:'POST',redirect:'follow',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(90000)});
  if(r.status===404)throw Error('ADMIN_BACKEND_URL_INVALID');if(!r.ok)throw Error('ADMIN_API_UNAVAILABLE');if(!(r.headers.get('Content-Type')||'').includes('application/json'))throw Error('ADMIN_BACKEND_NOT_JSON');const d=await r.json();if(!d.ok)throw Error(d.error||'ADMIN_API_FAILED');return d.result;
 }
 try{
  // Client-supplied identity and derived proofs are never trusted at this boundary.
  let payload={action,...(sessionToken?{sessionToken}:{})};
  if(['authPortalLogin','authPortalLink'].includes(action)){
   const token=body.record?.portalToken;
   if(typeof token!=='string'||token.length>16000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return json({error:'PORTAL_ACCESS_DENIED'},403);
   if(action==='authPortalLink'&&body.record?.confirmed!==true)return json({error:'PORTAL_CONFIRM_REQUIRED'},400);
  }
  if(action==='authLogin'||action==='authPortalLink'){
   const email=String(body.record?.email||'').trim().toLowerCase();const challenge=await bridge({action:'authChallenge',record:{email}});
   payload.record={email,proof:await adminPassword(body.record?.password,challenge.salt)};
   if(action==='authPortalLink'){payload.record.portalToken=body.record?.portalToken;payload.record.confirmed=true;}
  }else if(action==='authPortalLogin'){payload.record={portalToken:body.record?.portalToken};
  }else if(['authSetup','authResetPassword','authCreateUser','authPassword'].includes(action)){
   if(!['authSetup','authResetPassword'].includes(action))await bridge({action:'authUsers',sessionToken});
   const r=body.record||{},salt=randomSalt();payload.record={id:r.id,email:r.email,name:r.name,role:r.role,code:r.code,salt,proof:await adminPassword(r.password,salt)};
  }else if(action==='authChallenge'){return json({error:'INVALID_ACTION'},400);
  }else {const {idToken,sessionToken:ignored,actor,uid,admin,...safe}=body;payload={...safe,...payload};}
  const result=await bridge(payload);
  if(['authLogin','authPortalLogin','authPortalLink'].includes(action)){
   if(!/^[a-f0-9]{64}$/.test(result.sessionToken))throw Error('ADMIN_API_UNAVAILABLE');return json({user:result.user},200,adminCookie(result.sessionToken));
  }
  if(action==='authLogout'||action==='authPortalLogout'&&result.signedOut===true)return json({signedOut:true},200,adminCookie('',0));
  return json(result);
 }catch(e){const code=/^[A-Z_]{1,60}$/.test(e.message)?e.message:'ADMIN_API_UNAVAILABLE';const status=['AUTH_REQUIRED','INVALID_CREDENTIALS'].includes(code)?401:['ADMIN_REQUIRED','PORTAL_ACCESS_DENIED'].includes(code)?403:['PORTAL_LINK_REQUIRED','PORTAL_LINK_CONFLICT'].includes(code)?409:code==='PORTAL_UNAVAILABLE'?503:code==='TOO_MANY_ATTEMPTS'?429:code.startsWith('ADMIN_')?502:400;return json({error:code},status,code==='AUTH_REQUIRED'?adminCookie('',0):undefined);}
}
export const onRequestPost=context=>handleAdmin(context);
export const onRequestGet=()=>json({error:'METHOD_NOT_ALLOWED'},405);

