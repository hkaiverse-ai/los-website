import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createHash}from'node:crypto';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
function harness(){const events={},focus=[],values={role:'owner',godown:'g1'};let html='';const feedback={textContent:'',classList:{add(){}},focus(){focus.push('feedback')},scrollIntoView(){}};const unit={textContent:''},summary={textContent:''},input={step:'any',min:'0.000001'};const form={dataset:{form:'inward'},entries:[['godownId','g1'],['productId','p1'],['quantity','3'],['supplier','Synthetic supplier'],['bill','SYNTHETIC-UX-1']],querySelector:s=>s==='[data-selected-sku]'?summary:s==='[data-quantity-unit]'?unit:s==='input[name="quantity"]'?input:null};const select={value:'p1',id:'',closest:()=>form,matches:s=>s==='[data-entry-product]',focus(){focus.push('product')}};const role={get value(){return values.role},focus(){focus.push('role')}},assigned={get value(){return values.godown},focus(){focus.push('assigned')}};
 const app={get innerHTML(){return html},set innerHTML(v){html=v},addEventListener:(event,fn)=>events[event]=fn,querySelector:s=>s==='#role'?role:s==='#assigned'?assigned:s==='[data-form="inward"] [name="productId"]'?select:s==='[data-action="newReceipt"]'?{focus(){focus.push('newReceipt')}}:s==='#work'?{focus(){focus.push('main')}}:s.startsWith('.notice')?feedback:null,querySelectorAll:()=>html.includes('data-form="inward"')?[select]:[]};class FormDataFixture{constructor(f){this.entries=f.entries}*[Symbol.iterator](){yield*this.entries}}
 const c=vm.createContext({structuredClone,document:{getElementById:()=>app},FormData:FormDataFixture,crypto});vm.runInContext(read('quantity-engine.js'),c);vm.runInContext(read('quantity-workspace.js'),c);const click=(action,id)=>events.click({target:{closest:()=>({dataset:{action,id}})}});const changeRole=(role)=>{values.role=role;events.change({target:{id:'role'}})};return {app,events,focus,values,select,summary,unit,input,form,feedback,click,changeRole,E:c.LeanovaQuantity}}
test('New inward focuses Product and closing returns focus to the originating action',()=>{const h=harness();h.changeRole('godown');assert.equal(h.focus.at(-1),'role');h.click('newReceipt');assert.equal(h.focus.at(-1),'product');assert.match(h.app.innerHTML,/data-form="inward"/);h.click('toggleReceipt');assert.equal(h.focus.at(-1),'newReceipt');assert.doesNotMatch(h.app.innerHTML,/data-form="inward"/)});
test('selected SKU context and quantity unit update together without depending on select truncation',()=>{const h=harness();h.changeRole('godown');h.click('newReceipt');assert.match(h.summary.textContent,/PLY-18.*18 mm.*Unit: sheets/);assert.equal(h.unit.textContent,'(sheets)');assert.equal(h.input.step,'1');h.select.value='p3';h.events.change({target:h.select});assert.match(h.summary.textContent,/ADH-01.*General purpose.*Unit: kg/);assert.equal(h.unit.textContent,'(kg)');assert.equal(h.input.step,'0.000001')});
test('valid receipt submission preserves the approval boundary and focuses its actual success feedback',()=>{const h=harness();h.changeRole('godown');h.click('newReceipt');h.events.submit({preventDefault(){},target:{closest:()=>h.form}});assert.equal(h.focus.at(-1),'feedback');assert.match(h.app.innerHTML,/Receipt submitted\. Stock stays unchanged until branch approval\./);assert.doesNotMatch(h.feedback.textContent,/not defined|ReferenceError/);assert.match(h.app.innerHTML,/48/)});
test('error feedback keeps the receipt draft and never marks an invalid whole-unit entry saved',()=>{const h=harness();h.changeRole('godown');h.click('newReceipt');h.form.entries[2][1]='0.5';h.events.submit({preventDefault(){},target:{closest:()=>h.form}});assert.match(h.feedback.textContent,/Use whole sheets/);assert.equal(h.focus.at(-1),'feedback');assert.match(h.app.innerHTML,/data-form="inward"/);assert.equal(h.form.entries[2][1],'0.5')});
test('daily report retains all SKU variants and is explicitly named for horizontal keyboard navigation',()=>{const h=harness();h.click('view','report');assert.match(h.app.innerHTML,/class="table-wrap report-scroll" tabindex="0" role="region" aria-label="Daily quantity statement/);const labels=[...h.app.innerHTML.matchAll(/<tr><th>([\s\S]*?)<\/th>/g)].map(m=>m[1].replace(/<[^>]+>/g,' ')).filter(s=>!s.includes('Product / godown'));assert.equal(labels.length,12);assert.equal(new Set(labels).size,12);assert.equal(labels.filter(s=>s.includes('PLY-18')).length,3);assert.equal(labels.filter(s=>s.includes('PLY-12')).length,3)});
test('no permissions or quantity engine changed with presentation fixes',()=>{assert.equal(createHash('sha256').update(read('quantity-engine.js')).digest('hex'),'cbb6e302bdeba4514f42e4d74e865c0596774365e77e0278e1043d8a986a7f13');const h=harness();assert.throws(()=>h.E.apply(h.E.initial(),{role:'owner',godownId:'g1'},'approveInward',{id:'IN-101',version:1}));});

test('guided receipt opens the accessible branch view without adding pending stock',()=>{
  const h=harness();
  assert.match(h.app.innerHTML,/48 sheets on hand.*8 more are waiting for approval/);
  h.click('receiptGuide','IN-101');
  assert.match(h.app.innerHTML,/value="branch" selected/);
  assert.match(h.app.innerHTML,/48 sheets on hand.*8 more are waiting for approval/);
  assert.match(h.app.innerHTML,/id="receipt-IN-101"/);
  h.click('approveInward','IN-101');
  assert.match(h.app.innerHTML,/56 sheets on hand/);
  assert.doesNotMatch(h.app.innerHTML,/8 more are waiting for approval/);
});

test('branch reviews receipts but the Godown manager creates them in the demo',()=>{
 const h=harness();
 h.changeRole('branch');
 assert.doesNotMatch(h.app.innerHTML,/data-action="newReceipt"/);
 assert.match(h.app.innerHTML,/data-action="approveInward" data-id="IN-101"/);
 h.click('newReceipt');
 assert.doesNotMatch(h.app.innerHTML,/data-form="inward"/);
 h.changeRole('godown');
 assert.match(h.app.innerHTML,/data-action="newReceipt"/);
 assert.doesNotMatch(h.app.innerHTML,/data-action="approveInward"/);
});
