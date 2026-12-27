const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{fixture}=require('./fixture.cjs');
function rabFixture(){const f=fixture();f.c.admRABMasterDispatch_({action:'rabServicesImport',records:[{kind:'PROJEK',group:'Feeder',description:'Work test',unit:'m',poPrice:10}]},{admin:true});return f;}
const fields=()=>({kind:'PROJEK',uploader:'Internal Test',applicant:'Applicant Test',project:'Project Test',location:'Location Test',purpose:'Test purpose',date:'2026-12-26',items:[{group:'Feeder',description:'Work test',unit:'m',qty:100,price:10,costQty:60,costPrice:4}]});
test('RAB uses independent PO and execution quantities and computes totals on server',()=>{const f=rabFixture(),r=f.c.admRABCalc_(fields());assert.equal(r.totals.margin,760);assert.equal(r.totals.cost,240);assert.throws(()=>f.c.admRABCalc_({...fields(),items:[{...fields().items[0],price:NaN}]}),/ANGKA_RAB/);const p=f.c.admRABCalc_({...fields(),kind:'PERMIT',homepass:10});assert.equal(p.totals.cost,1000);assert.equal(p.totals.perHomepass,100);assert.throws(()=>f.c.admRABCalc_({...fields(),kind:'PERMIT',homepass:0}),/HOMEPASS/);});
test('RAB protects private contents, retries safely and restricts approval to admins',()=>{const f=rabFixture(),p={action:'publicRABCreate',requestId:crypto.randomUUID(),accessCode:'a'.repeat(64),fields:fields(),totals:{margin:999999}},api=(p,who)=>f.c.admRABDispatch_(p,who);const r=api(p);assert.equal(r.totals.margin,760);assert.equal(api(p).id,r.id);assert.equal(f.sheets.ADM_RAB.rows.length,2);assert.throws(()=>api({...p,fields:{...p.fields,project:'Changed'}}),/REQUEST_CONFLICT/);assert.throws(()=>api({action:'publicRABRead',accessCode:'b'.repeat(64)}),/KODE_TIDAK_DITEMUKAN/);assert.equal(api({action:'publicRABRead',accessCode:p.accessCode}).id,r.id);assert.throws(()=>api({action:'rabAdminList'},{admin:false}),/ADMIN_REQUIRED/);assert.throws(()=>api({action:'rabUpdateStatus',ID:r.id,status:'Disetujui',note:'Approved',revision:1},{admin:true,email:'owner@example.test'}),/RAB_HANYA_REGISTER/);const stored=api({action:'publicRABRead',accessCode:p.accessCode});assert.equal(stored.data.items,undefined);assert.equal(stored.totals.margin,undefined);assert.equal(stored.status,'Dokumen dibuat');assert(!JSON.stringify(f.c.admRows_('ADM_RAB')).includes('Work test'));});

test('new formal RAB requires applicant and freezes letter identity on retries',()=>{
 const f=rabFixture(),p={action:'publicRABCreate',requestId:crypto.randomUUID(),accessCode:'d'.repeat(64),fields:fields()};
 const missing={...p,fields:{...p.fields}};delete missing.fields.applicant;
 assert.throws(()=>f.c.admRABDispatch_(missing),/PEMOHON_RAB_WAJIB/);
 const r=f.c.admRABDispatch_(p);assert.equal(r.data.applicant,'Applicant Test');assert(r.data.letter.company);
 f.props.set('ADM_BA_CONFIG',JSON.stringify({company:'Changed',director:'Changed',companyAddress:'Changed'}));
 assert.equal(f.c.admRABDispatch_(p).data.letter.company,r.data.letter.company);
});
test('existing full RAB data stays readable and legacy review remains available',()=>{
 const f=rabFixture(),data=f.c.admRABCalc_(fields()),id=crypto.randomUUID(),accessCode='b'.repeat(64);f.c.admRABSheet_();
 f.c.admWrite_('ADM_RAB',{ID:id,NOMOR:'0001/RAB/PROJEK/BCI/2025',JENIS:'PROJEK',DATA_JSON:JSON.stringify(data.data),TOTAL_JSON:JSON.stringify(data.totals),AKSES_HASH:f.c.admAccess_({accessCode}),REQUEST_HASH:'legacy',STATUS:'Diajukan',CATATAN:'',DIBUAT_PADA:'2025-01-01',DIUBAH_PADA:'2025-01-01'});
 const read=f.c.admRABDispatch_({action:'publicRABRead',accessCode});assert.equal(read.totals.margin,760);assert.equal(read.data.items.length,1);
 assert(f.c.admRABDispatch_({action:'rabUpdateStatus',ID:id,revision:1,status:'Disetujui',note:'Reviewed'},{admin:true}).updated);
});

test('RAB numbering advances beyond highest existing sequence rather than row count; quota uses Jakarta day',()=>{
 const f=rabFixture(),p={action:'publicRABCreate',requestId:crypto.randomUUID(),accessCode:'e'.repeat(64),fields:fields()};
 f.c.admRABSheet_();
 f.c.admWrite_('ADM_RAB',{ID:crypto.randomUUID(),NOMOR:'0042/RAB/PERMIT/BCI/2026',JENIS:'PERMIT',DATA_JSON:'{}',TOTAL_JSON:'{}',AKSES_HASH:'prior',REQUEST_HASH:'prior',STATUS:'Dokumen dibuat',DIBUAT_PADA:'2026-12-04T19:00:00.000Z'});
 f.props.set('ADM_PUBLIC_DAILY_LIMIT','1');assert.throws(()=>f.c.admRABDispatch_(p),/BATAS_HARIAN_TERCAPAI/);
 f.props.set('ADM_PUBLIC_DAILY_LIMIT','-5');
 const first=f.c.admRABDispatch_(p);assert.equal(first.number,'0043/RAB/PROJEK/BCI/2026');
 assert.equal(f.c.admRABDispatch_(p).number,first.number);
});
