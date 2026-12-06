import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {readZip,zipFile}=require('../../apps/ignis-server/server/features/vaults/adapters/import-zip');
export async function vaultExportUi(client,vault,{native,file=native?'Note.md':'Zip.md',content=native?'from folder':'from zip',emptyFolders=true}){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'ignis-export-download-'));
 const existed=await client.run(`!!document.querySelector('.vault-manager-overlay')`);
 try{
  await client.call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:directory});
  if(!existed)await client.run(`IgnisUI.showVaultManager()`);
  await client.wait(`Array.from(document.querySelectorAll('.vault-manager-overlay .list-item')).some(el=>el.innerText.includes(${JSON.stringify(vault.name)}))`,'export vault listed');
  assert.equal(await client.run(`!!document.querySelector('.vault-manager-overlay .modal-shell') && !document.querySelector('.vault-manager-overlay .modal.ignis-ui-form')`),true,'original vault manager shell is preserved');
  await client.run(`Array.from(document.querySelectorAll('.vault-manager-overlay .list-item')).find(el=>el.innerText.includes(${JSON.stringify(vault.name)})).querySelector('.popover-trigger').click()`);
  await client.run(`Array.from(document.querySelectorAll('.popover-item')).find(el=>el.textContent.trim()==='Export vault').click()`);
  await client.wait(`!!document.querySelector('.ignis-export-options')`,'export dialog');
  await client.run(`Promise.allSettled(document.getAnimations().map(animation=>animation.finished))`);
  // Obsidian 1.15.1 phone sheets also use a requestAnimationFrame spring,
  // which is not listed by getAnimations(). Measure after it reaches rest.
  if(process.argv.includes('--mobile')&&!process.argv.includes('--tablet'))
   await client.wait(`(()=>{const root=document.querySelector('.ignis-export-options').closest('.modal');return Math.abs(new DOMMatrixReadOnly(getComputedStyle(root).transform).m42)<0.1;})()`,'export phone sheet opening animation finishes');
  const layout=await client.run(`(()=>{const root=document.querySelector('.ignis-export-options').closest('.modal'),r=root.getBoundingClientRect(),buttons=[...root.querySelectorAll('.modal-button-container button')].map(b=>{const r=b.getBoundingClientRect();return {text:b.textContent,y:r.y,width:r.width};});return {width:r.width,left:r.left,top:r.top,height:r.height,viewport:innerHeight,overflow:root.scrollWidth>root.clientWidth+1,buttons};})()`);
  assert.equal(await client.run(`(()=>{const root=document.querySelector('.ignis-export-options').closest('.modal'),button=root.querySelector('.mod-cta'),r=button.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.modal')===root;})()`),true,'our export actions remain above the original manager');
  assert.equal(layout.overflow,false);assert.ok(layout.left>=0&&layout.top>=0);
  if(process.argv.includes('--mobile')){if(process.argv.includes('--tablet'))assert.ok(Math.abs(layout.top-(layout.viewport-layout.height)/2)<=2,'tablet export is centered');else assert.ok(layout.top<=2,'export sheet starts at the phone safe-area top: '+JSON.stringify({native,layout}));assert.ok(layout.buttons[1].y<layout.buttons[0].y,'mobile action precedes cancel');assert.ok(layout.buttons.every(b=>b.width>300),'mobile full width');}
  else assert.ok(layout.width<=500,'native form width');
  for(const [index,label] of ['themes','activation state'].entries()){
   await client.run(`document.querySelectorAll('.ignis-export-options .ignis-password-help')[${index}].click()`);
   await client.wait(`[...document.querySelectorAll('.tooltip')].some(el=>el.textContent.includes(${JSON.stringify(label)})&&el.getClientRects().length)`,'export option tooltip');
   assert.ok(await client.run(`(()=>{
    const tip=[...document.querySelectorAll('.tooltip')].find(el=>el.textContent.includes(${JSON.stringify(label)})&&el.getClientRects().length);
    const container=document.querySelector('.ignis-export-options').closest('.modal-container');
    return container.contains(tip) || Number(getComputedStyle(tip).zIndex)>Number(getComputedStyle(container).zIndex);
   })()`),'export option tooltip is above its modal');
  }
  const {data}=await client.call('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/ignis-export-'+(native?'native':'shell')+'-'+(process.argv.includes('--mobile')?'mobile':'desktop')+'.png',Buffer.from(data,'base64'));
  await client.run(`{const root=document.querySelector('.ignis-export-options').closest('.modal');for(const checkbox of root.querySelectorAll('input[type=checkbox]'))checkbox.checked=true;root.querySelector('.mod-cta').click();}`);
  await client.wait(`!document.querySelector('.ignis-export-options')`,'export download finished');
  const filename=path.join(directory,vault.name+'.zip');
  for(let i=0;i<100&&!fs.existsSync(filename);i++)await new Promise(r=>setTimeout(r,100));
  assert.ok(fs.existsSync(filename),'browser saved ZIP');
  const bytes=fs.readFileSync(filename),entries=readZip(bytes);const files=Object.fromEntries(await Promise.all(entries.filter(e=>e.kind==='file').map(async e=>[e.path,(await zipFile(bytes,e)).toString()])));
  assert.equal(files[file],content);
  assert.equal(files['.obsidian/community-plugins.json'],'[]');
  if(emptyFolders)assert.ok(entries.some(e=>e.kind==='directory'&&e.path==='Empty'),'empty folder is exported');
  assert.equal(Object.keys(files).some(name=>name.includes('evil')),false);
  console.log(JSON.stringify({vaultExport:'passed',native,mobile:process.argv.includes('--mobile'),checks:['owner menu','native form geometry','real browser download','own bytes','optional configuration']}));
  return files;
 }finally{
  if(!existed)await client.run(`document.querySelector('.vault-manager-overlay .close-btn')?.click()`);
  fs.rmSync(directory,{recursive:true,force:true});
 }
}
