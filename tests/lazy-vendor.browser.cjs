const {chromium}=require(process.env.ADM_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const assets=path.resolve(__dirname,'../web'),prefix='/administrasi/',origin='https://adm.test',base=origin+prefix,types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'};
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.ADM_CHROME?{executablePath:process.env.ADM_CHROME}:{})});try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[],requests=[];let failXlsx=true;
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'/**',r=>{const url=new URL(r.request().url());assert(url.pathname.startsWith(prefix));const rel=url.pathname.slice(prefix.length);requests.push(rel);
 if(rel==='api/admin'){const {action}=r.request().postDataJSON(),responses={publicBootstrap:{publicVersion:1,templates:[],letters:[]},authConfig:{setupRequired:false},authMe:{user:{id:'sim',name:'Admin simulasi',role:'ADMIN'}},bootstrap:{incoming:[],outgoing:[],archives:[],categories:[]},workflowBootstrap:{templates:[],requests:[],generated:[]},odpList:{records:[]},rabServicesList:{records:[]}};return responses[action]?r.fulfill({json:responses[action]}):r.fulfill({status:400,json:{error:'UNEXPECTED_MOCK_ACTION'}});}
 if(rel==='vendor/xlsx.mini.min.js'&&failXlsx){failXlsx=false;return r.fulfill({status:503,body:''});}
 const f=path.join(assets,rel||'index.html');return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({contentType:types[path.extname(f)]||'text/plain',body:fs.readFileSync(f)}):r.fulfill({status:404,body:''});});
 await page.goto(base);await page.locator('#public-admin').waitFor();
 assert.deepEqual(requests.filter(x=>x.startsWith('vendor/')),[],'anonymous startup loads no document vendor');
 await page.locator('#public-admin').click();await page.locator('#overview .stats').waitFor();
 assert.deepEqual(requests.filter(x=>x.startsWith('vendor/')),[],'admin login loads no document vendor');
 await page.locator('#mobile-nav a[href="#masters"]').click();await page.locator('[data-workflow-tab="odp"]').click();await page.locator('#odp-show-import').waitFor();await page.locator('#odp-show-import').click();
 const file={name:'odp.csv',mimeType:'text/csv',buffer:Buffer.from('NOMOR_ODP\nSIM1_ODP1\nSIM2_ODP2\n')};
 await page.locator('#odp-file').setInputFiles(file);
 await page.locator('#odp-feedback').getByText(/Coba lagi/).waitFor();
 await page.locator('#odp-file').setInputFiles([]);await page.locator('#odp-file').setInputFiles(file);
 await page.locator('#odp-import:not([disabled])').waitFor();
 assert.match(await page.locator('#odp-preview').innerText(),/2 nomor baru/);
 await page.locator('#mobile-nav a[href="#masters"]').click();await page.locator('[data-workflow-tab="rabMaster"]').click();
 await page.locator('#service-show-import').waitFor();await page.locator('#service-show-import').click();
 await page.locator('#service-file').setInputFiles({name:'jasa.csv',mimeType:'text/csv',buffer:Buffer.from('JENIS,KELOMPOK,URAIAN,SATUAN,HARGA_PO\nPROJEK,Feeder,Jasa Uji,m,1000\n')});
 await page.locator('#service-import:not([disabled])').waitFor();assert.match(await page.locator('#service-preview').innerText(),/1 jasa siap diperiksa/);
 assert.equal(requests.filter(x=>x==='vendor/xlsx.mini.min.js').length,2,'one failed load, one shared success for both imports');
 assert.equal(requests.filter(x=>x==='vendor/jspdf.umd.min.js').length,0,'PDF not loaded until requested');
 const pdf=await page.evaluate(async()=>{const blob=await window.admAssignment.pdf({number:'SIM-001',date:'2026-12-31',assignment:{assigner:'Penguji',assignerRole:'Admin',company:'Perusahaan Simulasi',team:[{name:'Tim Uji',id:'U-1',role:'Teknisi'}],project:'Project Simulasi',location:'Lokasi Uji',start:'2026-12-31',end:'2026-12-31',leader:'Ketua Simulasi',tasks:'Tugas uji',city:'Kota Uji'}});return {type:blob.type,bytes:blob.size,magic:new TextDecoder().decode(await blob.slice(0,4).arrayBuffer())};});
 assert.equal(pdf.type,'application/pdf');assert.equal(pdf.magic,'%PDF');assert.ok(pdf.bytes>1000);
 assert.equal(requests.filter(x=>x==='vendor/jspdf.umd.min.js').length,1);
 assert.deepEqual(errors,[]);console.log('Lazy vendor browser test passed: embedded prefix, initial zero vendor requests, retry + two import previews, valid generated PDF.');await page.close();
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
