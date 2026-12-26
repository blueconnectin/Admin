const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture}=require('./fixture.cjs');
test('owner recovery requires a valid expiring code, invalidates sessions and cannot be replayed',()=>{
 const f=fixture(),c=f.c;c.admAuthSheets_();c.admAuthSecret_();
 f.sheets.ADM_Akun.appendRow(['user','admin@example.test','Admin','ADMIN',true,'a'.repeat(64),'old',1,0,0,'','']);
 f.setUser('other@example.test','owner@example.test');assert.throws(()=>c.prepareAdminPasswordReset(),/OWNER_REQUIRED/);
 f.setUser('owner@example.test');c.prepareAdminPasswordReset();
 const code=f.logs.at(-1).split(': ').at(-1),record={email:'admin@example.test',salt:'b'.repeat(64),proof:'c'.repeat(64),code};
 assert.throws(()=>c.admAuthDispatch_({action:'authResetPassword',record:{...record,code:'invalid'}}),/RESET_CODE_INVALID/);
 c.admAuthDispatch_({action:'authResetPassword',record});
 assert.equal(f.sheets.ADM_Akun.rows[1][7],2);
 assert.throws(()=>c.admAuthDispatch_({action:'authResetPassword',record}),/RESET_CODE_INVALID/);
 c.prepareAdminPasswordReset();const expired=f.logs.at(-1).split(': ').at(-1);f.advance(900001);
 assert.throws(()=>c.admAuthDispatch_({action:'authResetPassword',record:{...record,code:expired}}),/RESET_CODE_INVALID/);
});
