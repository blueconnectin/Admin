const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{fixture}=require('./fixture.cjs');
function payload(){return {action:'publicAssignmentCreate',requestId:crypto.randomUUID(),accessCode:'e'.repeat(64),fields:{assigner:'Issuer Test',assignerRole:'Manager',project:'Project Test',location:'Location Test',leader:'Leader Test',tasks:'Example tasks',city:'City Test',start:'2026-12-28',end:'2026-12-29',team:[{name:'Employee Test',id:'ID-01',role:'Technician'}]}};}
test('assignment is available by default and stored privately with stable numbering, capabilities and immutable snapshots',()=>{
 const f=fixture(),p=payload(),post=p=>JSON.parse(f.c.doPost({postData:{contents:JSON.stringify(p)}}).text);
 assert(f.c.admPublicDispatch_({action:'publicBootstrap'}).templates.some(t=>t.TYPE==='ASSIGNMENT'));
 const r=post(p);assert(r.ok);assert.equal(r.result.assignment.team.length,1);assert.match(r.result.number,/\/ST\/BCI\//);
 assert.equal(post(p).result.number,r.result.number);
 f.props.set('ADM_BA_CONFIG',JSON.stringify({company:'Changed'}));assert.equal(post(p).result.assignment.company,r.result.assignment.company);
 assert.equal(post({...p,fields:{...p.fields,project:'Changed'}}).error,'REQUEST_CONFLICT');
 assert.equal(f.c.admPublicDispatch_({action:'publicLookupLetter',accessCode:p.accessCode}).assignment.team[0].name,'Employee Test');
 const register=JSON.stringify(f.c.admPublicDispatch_({action:'publicBootstrap'}));assert(!register.includes('Employee Test'));assert(!register.includes(p.accessCode));
 assert.equal(post({...payload(),fields:{...p.fields,end:'2026-12-20'}}).error,'RENTANG_TANGGAL_TIDAK_VALID');
});
