import {uiIsolation} from "./ui-isolation.mjs";
import assert from 'node:assert/strict';
// Exercise Svelte bindings against actual native controls and the independent host.
export async function uiComponents(clients) {
 for(const client of clients) {
  await client.run(`{window.uiSaved=null;window.uiCase=new IgnisUI.PromptDialog({target:document.body,props:{title:'Name test',value:'old'}});uiCase.$on('confirm',event=>{uiSaved=event.detail;uiCase.$destroy();});}`);
  await client.wait(`!!document.querySelector('#prompt-input')`,'prompt field');
  assert.equal(await client.run(`!!document.querySelector('#prompt-input').closest('.modal-shell') && !document.querySelector('#prompt-input').dataset.uiComponent`),true,'upstream prompt keeps its original shell and controls');
  await client.run(`{const field=document.querySelector('#prompt-input');field.value='new name';field.dispatchEvent(new Event('input',{bubbles:true}));}`);
  await client.run(`document.querySelector('#prompt-input').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))`);
  assert.equal(await client.run(`uiSaved`),'new name','Enter confirms the bound native field value');
  await client.run(`{window.uiSelectTarget=document.createElement('div');uiSelectTarget.id='ui-select-contract';document.body.append(uiSelectTarget);window.uiCase=new IgnisUI.Field({target:uiSelectTarget,props:{type:'select',value:'a',options:[{value:'a',label:'A'}]}});}`);
  await client.wait(`!!document.querySelector('#ui-select-contract select')`,'select contract');
  await client.run(`uiCase.$set({value:'b',options:[{value:'b',label:'B'},{value:'c',label:'C',disabled:true}]})`);
  await client.wait(`document.querySelector('#ui-select-contract select').value==='b'`,'reactive native choices');
  assert.deepEqual(await client.run(`[...document.querySelector('#ui-select-contract select').options].map(option=>[option.value,option.textContent,option.disabled])`),[['b','B',false],['c','C',true]]);
  await client.run(`uiCase.focus()`);
  assert.equal(await client.run(`document.activeElement===document.querySelector('#ui-select-contract select')`),true,'public field focus export survives the Svelte 5 boundary');
  await client.run(`uiCase.$destroy();uiSelectTarget.remove()`);

  await client.run(`{window.uiRuleChanges=[];window.uiRuleCloses=0;window.uiCase=new IgnisUI.IgnoreRulesEditor({target:document.body,props:{rules:[],suggestions:[]}});uiCase.$on('change',event=>uiRuleChanges.push(event.detail));uiCase.$on('close',()=>uiRuleCloses++);}`);
  await client.run(`document.querySelector('.backdrop .add-link').click()`);
  await client.wait(`!!document.querySelector('.backdrop .panel')`,'nested rule editor mounts with Svelte 5');
  await client.run(`{const panel=document.querySelector('.backdrop .panel');for(const [selector,value] of [['input:not(.mono)','Documents'],['input.mono','Documents/**']]){const field=panel.querySelector(selector);field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));}}`);
  await client.run(`[...document.querySelectorAll('.panel .footer-actions button')].find(button=>button.textContent.trim()==='Save').click()`);
  await client.wait(`!document.querySelector('.backdrop .panel')`,'nested save unmounts only its editor');
  assert.deepEqual(await client.run(`uiRuleChanges`),[[{name:'Documents',patterns:['Documents/**']}]],'nested save dispatches exactly one reactive change');
  await client.run(`document.querySelector('.backdrop .add-link').click()`);
  await client.wait(`!!document.querySelector('.backdrop .panel')`,'nested editor reopens');
  await client.run(`document.querySelector('.backdrop .panel .close').click()`);
  await client.wait(`!document.querySelector('.backdrop .panel')`,'nested cancel disposes the editor');
  assert.equal(await client.run(`uiRuleChanges.length`),1,'cancel does not publish an extra change');
  await client.run(`document.querySelector('.backdrop .add-link').click()`);
  await client.wait(`!!document.querySelector('.backdrop .panel')`,'nested editor opens before parent destruction');
  await client.run(`uiCase.$destroy()`);
  await client.wait(`!document.querySelector('.backdrop .panel')&&!document.querySelector('.backdrop .editor')`,'destroying the parent disposes both component roots');
  await client.run(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
  assert.equal(await client.run(`uiRuleCloses`),0,'destroyed editors release their global keyboard listeners');


  // Reopening the manager must not accumulate mounted roots or refresh listeners.
  for(let i=0;i<2;i++){
   await client.run(`IgnisUI.showVaultManager()`);
   await client.wait(`!!document.querySelector('.vault-manager-overlay .close-btn')`,'manager reopens');
   await client.run(`document.querySelector('.vault-manager-overlay .close-btn').click()`);
   await client.wait(`!document.querySelector('.vault-manager-overlay')`,'manager root unmounts');
  }
  assert.equal(await client.run(`(()=>{const original=window.fetch;let requests=0;window.fetch=(...args)=>{requests++;return original(...args);};try{window.dispatchEvent(new Event('ignis:vaults-changed'));return requests;}finally{window.fetch=original;}})()`),0,'closed managers remove their refresh listeners');
 }
 await uiIsolation(clients);
 console.log(JSON.stringify({uiComponents:'passed',hosts:clients.length,checks:['original upstream prompt preserved','prompt Enter binding','reactive choices for our native fields','Svelte 5 nested save/cancel and cleanup','manager root disposal']}));
}
