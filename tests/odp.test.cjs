const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./fixture.cjs');
test('ODP imports validate atomically, deduplicate retries, restrict admins and retain inactive records',()=>{
 const f=fixture(),api=p=>f.c.admODPDispatch_(p,{admin:true});
 assert.throws(()=>f.c.admODPDispatch_({action:'odpImport',numbers:['ODC_01']},{admin:false}),/ADMIN_REQUIRED/);
 assert.throws(()=>api({action:'odpImport',numbers:['ODC_01','=bad']}),/NOMOR_ODP_TIDAK_VALID/);
 assert.equal(api({action:'odpList'}).records.length,0);
 assert.equal(api({action:'odpImport',numbers:['odc_01','ODC_01','ODC_02']}).added,2);
 assert.equal(api({action:'odpImport',numbers:['ODC_01']}).added,0);
 api({action:'odpSetActive',number:'ODC_01',active:false,revision:1});
 assert.throws(()=>api({action:'odpSetActive',number:'ODC_01',active:true,revision:1}),/DATA_BERUBAH_MUAT_ULANG/);
 assert.equal(f.c.admBAConfig_().odpNumbers.join(','),'ODC_02');
 assert.equal(api({action:'odpList'}).records.length,2);
});
