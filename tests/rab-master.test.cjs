const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./fixture.cjs');
test('service catalog requires admin writes, deduplicates and retains inactive service history',()=>{
 const f=fixture(),api=p=>f.c.admRABMasterDispatch_(p,{admin:true}),record={kind:'PROJEK',group:'Feeder',description:'Example work',unit:'m'};
 assert.throws(()=>f.c.admRABMasterDispatch_({action:'rabServicesImport',records:[record]},{admin:false}),/ADMIN_REQUIRED/);
 assert.throws(()=>api({action:'rabServicesImport',records:[record,{...record,description:'=invalid'}]}),/AWAL_TEKS/);
 assert.equal(api({action:'rabServicesList'}).records.length,0);
 assert.equal(api({action:'rabServicesImport',records:[record,record]}).added,1);
 assert.equal(api({action:'rabServicesImport',records:[record]}).skipped,1);
 const row=api({action:'rabServicesList'}).records[0];
 api({action:'rabServiceSave',id:row.id,revision:1,record:{...record,active:false}});
 assert.equal(f.c.admRABMasterDispatch_({action:'publicRABConfig'}).services.length,0);
 assert.equal(api({action:'rabServicesList'}).records.length,1);
 assert.throws(()=>api({action:'rabServiceSave',id:row.id,revision:1,record:{...record,active:true}}),/DATA_BERUBAH/);
});
