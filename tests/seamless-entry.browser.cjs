const {chromium}=require(process.env.ADM_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../web'),origin='https://adm.test',prefix='/administrasi/';
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.ADM_CHROME?{executablePath:process.env.ADM_CHROME}:{})});try{
 for(const width of [430,1366])for(const [role,entry] of [['ADMIN','internal'],['STAF','internal'],['NONE','internal'],['ADMIN','manual'],['ADMIN','public']]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],calls=[];
  let release;const gate=new Promise(r=>release=r);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.loginFrames=0;function paint(){const el=document.getElementById('login-view');if(el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().height)window.loginFrames++;requestAnimationFrame(paint);}requestAnimationFrame(paint);});
  await page.route(origin+'/**',async route=>{
   const rel=new URL(route.request().url()).pathname.slice(prefix.length);
   if(rel==='api/admin'){
    const a=route.request().postDataJSON().action;calls.push(a);
    if(a==='authMe'){await gate;if(role==='NONE')return route.fulfill({status:401,json:{error:'AUTH_REQUIRED'}});return route.fulfill({json:{user:{id:'synthetic',name:'Simulasi',role}}});}
    const fixture={publicBootstrap:{publicVersion:1,templates:[],letters:[]},authConfig:{setupRequired:false},bootstrap:{incoming:[],outgoing:[],archives:[],categories:[]}};
    return route.fulfill({json:fixture[a]||{}});
   }
   const f=path.join(root,rel||'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404});
   return route.fulfill({body:fs.readFileSync(f),contentType:types[path.extname(f)]||'application/octet-stream'});
  });
  await page.goto(origin+prefix+(entry==='internal'?'?bci=internal':''));
  if(entry==='public'){await page.locator('#public-admin').waitFor();assert.equal(calls.includes('authMe'),false);assert.equal(await page.locator('#login-view').isVisible(),false);release();}
  else{
   if(entry==='manual'){await page.locator('#public-admin').click();}
   await page.waitForTimeout(350);assert.equal(await page.locator('#login-view').isVisible(),false);assert.equal(await page.locator('#admin-app').isVisible(),false);assert.equal(await page.evaluate(()=>window.loginFrames),0);release();
   if(role==='ADMIN'){await page.locator('#admin-app').waitFor();assert.equal(await page.evaluate(()=>window.loginFrames),0);assert.equal(calls.includes('authConfig'),false);assert.equal(await page.locator('#public-app').isVisible(),false);}
   else if(role==='STAF'){await page.locator('#public-admin').waitFor();assert.equal(await page.locator('#admin-app').isVisible(),false);assert.equal(await page.evaluate(()=>window.loginFrames),0);}
   else{await page.locator('#login-view').waitFor();assert.equal(await page.locator('#admin-app').isVisible(),false);}
  }
  assert.deepEqual(errors,[]);console.log(width,role,entry,'PASS');await page.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
