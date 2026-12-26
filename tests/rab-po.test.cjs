const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{fixture}=require('./fixture.cjs');
test('legacy catalog adds PO column, fills missing tariffs idempotently and preserves fixed rates on reimport',()=>{
 const f=fixture();f.newSheet('ADM_JasaRAB',[['ID','JENIS','KELOMPOK','URAIAN','SATUAN','AKTIF','REVISI'],['legacy','PROJEK','Feeder','Test service','m',true,1]]);
 const api=p=>f.c.admRABMasterDispatch_(p,{admin:true}),record={kind:'PROJEK',group:'Feeder',description:'Test service',unit:'m',poPrice:123};
 assert.equal(api({action:'rabServicesList'}).records[0].poPrice,null);
 assert.equal(api({action:'rabServicesImport',records:[record]}).updated,1);
 assert.equal(api({action:'rabServicesImport',records:[{...record,poPrice:999}]}).updated,0);
 assert.equal(api({action:'rabServicesList'}).records[0].poPrice,123);
 assert.equal(f.c.admRABMasterDispatch_({action:'publicRABConfig'}).services[0].poPrice,123);
});
test('new project refuses altered PO rates and keeps the accepted price snapshot',()=>{
 const f=fixture(),record={kind:'PROJEK',group:'Feeder',description:'Test service',unit:'m',poPrice:123},admin={admin:true};
 f.c.admRABMasterDispatch_({action:'rabServicesImport',records:[record]},admin);
 const p={action:'publicRABCreate',requestId:crypto.randomUUID(),accessCode:'f'.repeat(64),fields:{kind:'PROJEK',uploader:'Test',applicant:'Applicant Test',project:'Test',location:'Test',purpose:'Test',date:'2026-12-26',items:[{group:'Feeder',description:'Test service',unit:'m',qty:2,price:1,costQty:2,costPrice:10}]}};
 assert.throws(()=>f.c.admRABDispatch_(p),/HARGA_PO_BERUBAH/);p.fields.items[0].price=123;const r=f.c.admRABDispatch_(p);assert.equal(r.totals.income,246);
 const row=f.c.admRABMasterDispatch_({action:'rabServicesList'},admin).records[0];
 f.c.admRABMasterDispatch_({action:'rabServiceSave',id:row.id,revision:row.revision,record:{...record,poPrice:150,active:true}},admin);
 assert.equal(f.c.admRABDispatch_(p).totals.income,246);
});
