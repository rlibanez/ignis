import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Real native TextFileView + authenticated transport. Only the outbound fetch
// is paused so a concurrent disk writer can deterministically win the race.
export async function editorSaveRuntime(client, vaultDirectory) {
 // A real disk change inside the echo suppression window must reach the vault.
 const probe = 'External update.md';
 const probeDisk = path.join(vaultDirectory, probe);
 const external = 'external change immediately after save';
 await client.run(`app.vault.create(${JSON.stringify(probe)}, 'initial').then(() => true)`);
 assert.equal(fs.readFileSync(probeDisk, 'utf8'), 'initial');
 fs.writeFileSync(probeDisk, external);
 const file = `app.vault.getAbstractFileByPath(${JSON.stringify(probe)})`;
 await client.wait(`${file}?.stat.size === ${Buffer.byteLength(external)}`, 'immediate external edit reaches Obsidian');
 assert.equal(await client.run(`app.vault.cachedRead(${file})`), external, 'cached reads reflect the external edit');

 const note='Save contract.md',disk=path.join(vaultDirectory,note);
 await client.run(`(async()=>{
  const file=await app.vault.create(${JSON.stringify(note)},'baseline');
  await app.workspace.getLeaf().openFile(file);
  window.ignisSaveTest={view:app.workspace.getActiveViewOfType(require('obsidian').MarkdownView),requests:0};
 })()`);
 await client.run(`(()=>{
  const test=window.ignisSaveTest,request=window.fetch;
  window.fetch=async(input,init)=>{
   const url=new URL(typeof input==='string'?input:input.url,location.href);
   if(url.pathname==='/api/fs/writeFile' && init?.body && JSON.parse(init.body).path===${JSON.stringify(note)}){
    test.requests++;
    if(test.hold){test.waiting=true;await new Promise(resolve=>test.release=resolve);test.hold=false;test.waiting=false;}
   }
   return request(input,init);
  };
  test.hold=true;test.view.editor.setValue('first edit');
  test.first=test.view.save().then(()=>true,error=>error.code);
 })()`);
 await client.wait(`ignisSaveTest.waiting`,'native save reaches the authenticated write');
 assert.equal(await client.run(`ignisSaveTest.view.saving && !!ignisSaveTest.view.savePromise`),true,'1.15.1 exposes savePromise while awaiting acknowledgement');
 await client.run(`{const test=ignisSaveTest;test.view.editor.setValue('second edit');test.second=test.view.save().then(()=>true,error=>error.code);test.release();}`);
 assert.deepEqual(await client.run(`Promise.all([ignisSaveTest.first,ignisSaveTest.second])`),[true,true],'serialized saves both receive acknowledgement');
 assert.equal(fs.readFileSync(disk,'utf8'),'second edit','the newer draft is not lost during an in-flight save');
 assert.equal(await client.run(`ignisSaveTest.view.savePromise===null && !ignisSaveTest.view.saving`),true,'native save lifecycle returns to idle');
 await client.wait(`window.__ignis.writes.snapshotPending().length===0`,'serialized saves leave no pending data');
 await client.run(`{const test=ignisSaveTest;test.hold=true;test.view.editor.setValue('retained conflicting draft');test.conflict=test.view.save().then(()=>true,error=>error.code);void 0;}`);
 await client.wait(`ignisSaveTest.waiting`,'conflicting save paused before the server');
 fs.writeFileSync(disk,'newer external content');
 await client.run(`ignisSaveTest.release()`);
 assert.equal(await client.run(`ignisSaveTest.conflict`),'CONTENT_CONFLICT','stale native baseline is rejected');
 assert.equal(fs.readFileSync(disk,'utf8'),'newer external content','conflict does not overwrite the concurrent writer');
 assert.equal(await client.run(`window.__ignis.writes.snapshotPending().some(item=>item.path===${JSON.stringify(note)} && item.data==='retained conflicting draft')`),true,'exact conflicting draft remains recoverable');
 const count=await client.run('ignisSaveTest.requests');
 await client.run(`ignisSaveTest.view.save().catch(()=>{})`);
 assert.equal(await client.run('ignisSaveTest.requests'),count,'conflicted views do not retry an uncertain baseline');
 await client.run(`window.__ignisAuth.logout()`);
 assert.equal(await client.run(`!window.__ignisAuth.blocked && location.pathname==='/'`),true,'unconfirmed native changes still block sign-out');
 assert.equal(await client.run(`[...document.querySelectorAll('.notice')].some(item=>item.textContent.includes(${JSON.stringify(note)}))`),true,'blocked sign-out identifies the retained note');
 await client.run(`window.__ignisAuth.lock()`);
 await client.wait(`!!document.querySelector('.ignis-lock-panel')`,'terminal lock keeps recovery available');
 assert.equal(await client.run(`[...document.querySelectorAll('.ignis-lock-panel button')].some(item=>item.textContent==='Download unconfirmed writes')`),true,'session lock offers retained drafts for download');
 assert.equal(fs.readFileSync(disk,'utf8'),'newer external content','locking does not replay the failed save');
}
