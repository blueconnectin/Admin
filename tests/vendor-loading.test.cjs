const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../apps-script/AdminBAClient.html','utf8');
const code=source.slice(source.indexOf('window.admLoadVendor='),source.indexOf('window.admBA='));
function fixture(baseURI='https://admin.test/administrasi/'){
 const scripts=[],timers=new Map(),window={},document={currentScript:{src:new URL('ba.js?v=20261231-perf1',baseURI).href},baseURI,createElement(name){assert.equal(name,'script');return {remove(){this.removed=true;}};},head:{append(tag){scripts.push(tag);}}};
 let n=0;vm.runInNewContext(code,{window,document,URL,Map,setTimeout(fn){const key=++n;timers.set(key,fn);return key;},clearTimeout(id){timers.delete(id);}});
 return {window,scripts,timers,load:window.admLoadVendor};
}
test('no eager vendors; prefixed paths load only requested scripts and share concurrent loads',async()=>{
 const f=fixture();assert.equal(f.scripts.length,0);assert.equal(f.timers.size,0);
 const first=f.load('sheet'),second=f.load('sheet');assert.equal(first,second);
 assert.equal(f.scripts.length,1);assert.equal(f.scripts[0].src,'https://admin.test/administrasi/vendor/xlsx.mini.min.js');
 f.window.XLSX={read(){}};f.scripts[0].onload();await Promise.all([first,second]);await f.load('sheet');assert.equal(f.scripts.length,1);assert.equal(f.timers.size,0);
 const pdf=f.load('pdf');assert.equal(f.scripts.length,2);assert.equal(f.scripts[1].src,'https://admin.test/administrasi/vendor/jspdf.umd.min.js');
 f.window.jspdf={jsPDF(){}};f.scripts[1].onload();await pdf;
});
test('failed, invalid and timed out vendor loads reject and failure is retryable',async()=>{
 const f=fixture('https://admin.test/');let task=f.load('pdf');
 assert.equal(f.scripts[0].src,'https://admin.test/vendor/jspdf.umd.min.js');f.scripts[0].onerror();await assert.rejects(task,/Coba lagi/);assert.equal(f.scripts[0].removed,true);assert.equal(f.timers.size,0);
 task=f.load('pdf');f.scripts[1].onload();await assert.rejects(task,/Coba lagi/);
 task=f.load('pdf');[...f.timers.values()][0]();await assert.rejects(task,/Coba lagi/);
 task=f.load('pdf');f.window.jspdf={jsPDF(){}};f.scripts[3].onload();await task;
 await assert.rejects(f.load('constructor'),/tidak dikenal/);assert.equal(f.scripts.length,4);
});
