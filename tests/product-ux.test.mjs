import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8');
function mount(page,storage=new Map(),search=''){const handlers={},events={};let fieldsHtml=null,fields=[],focused=null;const notice={textContent:'',classList:{toggle(){}}};
function cartFields(){if(fieldsHtml!==app.innerHTML){fieldsHtml=app.innerHTML;fields=[...app.innerHTML.matchAll(/<form class="ux-cart-edit" data-form="cartQuantity" data-id="([^"]+)"[^>]*>[\s\S]*?<input[^>]*value="([^"]*)"/g)].map(m=>{const input={value:m[2],attributes:{},setAttribute(k,v){this.attributes[k]=v},removeAttribute(k){delete this.attributes[k]},focus(){focused=m[1]}};const error={textContent:'',hidden:true};return{dataset:{id:m[1]},querySelector:s=>s==='[data-quantity-error]'?error:input}})}return fields;}
const app={dataset:{workspacePage:page},innerHTML:'',addEventListener:(n,f)=>handlers[n]=f,focus(){},querySelector:s=>s==='.ux-notice'?notice:null,querySelectorAll:s=>{assert.equal(s,'[data-form="cartQuantity"]');return cartFields()}};const c=vm.createContext({addEventListener:(n,f)=>events[n]=f,document:{querySelector:()=>app},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},URLSearchParams,location:{search},FormData:class{constructor(f){return Object.entries(f.values)[Symbol.iterator]();}}});vm.runInContext(read('workspace-engine.js'),c);vm.runInContext(read('product-ux.js'),c);return{app,c,storage,notice,get focused(){return focused},editQuantity(id,value){const f=cartFields().find(f=>f.dataset.id===id);assert.ok(f);f.querySelector().value=value;},emit(name,event){events[name]?.(event)},click(a,id='',extra={}){handlers.click({target:{closest:()=>({dataset:{action:a,id},...extra})}});},submit(type,id,values){handlers.submit({preventDefault(){},target:{closest:()=>({dataset:{form:type,id},values})}});},state(){return JSON.parse(storage.get('leanova-product-ux-v2'));}};}
test('sales worklist includes named-owner form, due time and next action without corporate header',()=>{const u=mount('sales');assert.match(u.app.innerHTML,/Enquiry worklist/);assert.match(u.app.innerHTML,/Follow-up owner/);assert.match(u.app.innerHTML,/datetime-local/);assert.match(u.app.innerHTML,/Next action/);assert.doesNotMatch(u.app.innerHTML,/Every enquiry\. A clear next step\./);});
test('unassigned lead cannot advance and internal approval is distinct from acceptance',()=>{const u=mount('sales');u.click('progress','ENQ-102');assert.match(u.app.innerHTML,/Choose a named follow-up owner/);u.submit('assignment','ENQ-102',{owner:'Priya Shah',due:'2026-12-10T10:00',next:'Confirm thickness'});assert.equal(u.state().state.leads[0].stage,'Assigned follow-up');assert.match(u.app.innerHTML,/>Prepare quote<\/button>/);for(let i=0;i<2;i++)u.click('progress','ENQ-102');assert.equal(u.state().meta['ENQ-102'].quote,'Approved internally');assert.equal(u.state().state.orders.length,0);u.click('progress','ENQ-102');assert.equal(u.state().meta['ENQ-102'].quote,'Issued · awaiting customer');u.click('progress','ENQ-102');assert.equal(u.state().state.orders.length,0);assert.match(u.app.innerHTML,/Customer acceptance is required/);});
test('customer acceptance precedes sample reservation and dispatch preserves inventory arithmetic',()=>{const staff=mount('sales');staff.submit('assignment','ENQ-102',{owner:'Arjun Rao',due:'2026-12-10T10:00',next:'Review specs'});for(let i=0;i<3;i++)staff.click('progress','ENQ-102');const customer=mount('store',staff.storage,'?request=ENQ-102');assert.match(customer.app.innerHTML,/Accept sample quotation v1/);customer.click('accept','ENQ-102');assert.equal(customer.state().state.orders.length,0);const resumed=mount('sales',staff.storage);resumed.click('progress','ENQ-102');const o=resumed.state().state.orders[0];assert.equal(o.status,'Reserved');assert.equal(resumed.state().state.stock[0].reserved,20);resumed.click('orderDispatch',o.id);assert.equal(resumed.state().state.stock[0].onHand,100);assert.equal(resumed.state().state.stock[0].reserved,0);});
test('store customer navigation excludes staff modules and requests have no fabricated send success',()=>{const u=mount('store');const nav=u.app.innerHTML.match(/<nav aria-label="Customer shop">([\s\S]*?)<\/nav>/)[1];assert.match(nav,/Shop/);assert.match(nav,/My requests/);assert.doesNotMatch(nav,/Sales|Inventory|Voice/);u.click('cart','ply',{closest:()=>({querySelector:()=>({value:'20'})})});u.click('tab','list');u.submit('enquiry','',{postcode:'110001'});assert.match(u.app.innerHTML,/Freight quotation required/);assert.match(u.app.innerHTML,/No team notification has been sent/);assert.equal(u.state().own.length,1);});
test('public entry pages use isolated renderer and existing company mark',()=>{for(const n of ['sales','store']){const h=read(n+'.html');assert.match(h,/product-ux.js/);assert.doesNotMatch(h,/id="site-header"|id="site-footer"|src="site.js/);}assert.match(read('product-ux.js'),/img\/logo-mark.png/);assert.equal(createHash('sha256').update(read('workspace-engine.js')).digest('hex'),'14202161733d5a3835dd1426beac9cfc6dd98f890930d8c50a40a41dc34b2c1f');});

test('Store catalogue and toolbar are direct work-area children rather than flex-header descendants',()=>{const u=mount('store');const script=`from html.parser import HTMLParser
import sys
class Check(HTMLParser):
 def __init__(self):
  super().__init__(); self.stack=[]; self.seen=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs); cls=a.get('class','').split()
  if 'ux-product-grid' in cls or 'ux-shop-toolbar' in cls:
   assert self.stack[-1][1].get('id')=='work', self.stack
   self.seen.append(cls)
  if tag not in {'input','img','meta','link','br','hr'}: self.stack.append((tag,a))
 def handle_endtag(self,tag):
  assert self.stack and self.stack[-1][0]==tag, (tag,self.stack)
  self.stack.pop()
p=Check();p.feed(sys.stdin.read());assert len(p.seen)==2;assert not p.stack
`;const r=spawnSync('python3',['-c',script],{input:u.app.innerHTML,encoding:'utf8'});assert.equal(r.status,0,r.stderr);});

test('mobile branding stays named and document has one primary main landmark',()=>{for(const page of ['sales','store']){const h=read(page+'.html');assert.doesNotMatch(h,/<main[ >]/);assert.match(h,/<div id="main" data-page=/);const u=mount(page);assert.equal((u.app.innerHTML.match(/<main[ >]/g)||[]).length,1);assert.match(u.app.innerHTML,/class="ux-brand"[^>]*aria-label="Leanova home"/);}assert.match(read('product-ux.css'),/min-height:44px/);});

test('preview labels use customer language and keep quantity versus expanded fulfilment destinations distinct',()=>{const u=mount('sales');assert.match(u.app.innerHTML,/Interactive workflow preview · browser-only records/);assert.doesNotMatch(u.app.innerHTML,/Design candidate|Access controls require a real backend|Initial quantity inventory is separate/);const nav=u.app.innerHTML.match(/<nav aria-label="Staff modules">([\s\S]*?)<\/nav>/)[1];assert.match(nav,/href="inventory.html">Quantity inventory/);u.submit('assignment','ENQ-102',{owner:'Arjun Rao',due:'2026-12-10T10:00',next:'Review specs'});for(let i=0;i<3;i++)u.click('progress','ENQ-102');const customer=mount('store',u.storage,'?request=ENQ-102');customer.click('accept','ENQ-102');const resumed=mount('sales',u.storage);resumed.click('progress','ENQ-102');resumed.click('tab','orders');assert.match(resumed.app.innerHTML,/href="inventory-expanded.html">Expanded fulfilment example/);assert.match(resumed.app.innerHTML,/Sample stock reserved/);});


test('BFcache return refreshes externally saved acceptance without creating an order or rewriting storage',()=>{const staff=mount('sales');staff.submit('assignment','ENQ-102',{owner:'Priya Shah',due:'2026-12-10T10:00',next:'Review specs'});for(let i=0;i<3;i++)staff.click('progress','ENQ-102');const customer=mount('store',staff.storage,'?request=ENQ-102');customer.click('accept','ENQ-102');const accepted=staff.storage.get('leanova-product-ux-v2');assert.match(staff.app.innerHTML,/Issued · awaiting customer/);staff.emit('pageshow',{persisted:true});assert.match(staff.app.innerHTML,/Accepted by customer/);assert.match(staff.app.innerHTML,/Capture accepted order/);assert.equal(staff.storage.get('leanova-product-ux-v2'),accepted);assert.equal(staff.state().state.orders.length,0);staff.click('progress','ENQ-102');assert.equal(staff.state().state.orders.length,1);});
test('ordinary or unchanged pageshow leaves the existing screen intact; malformed storage is not overwritten',()=>{const u=mount('sales');const first=u.app.innerHTML;u.emit('pageshow',{persisted:false});assert.equal(u.app.innerHTML,first);u.emit('pageshow',{persisted:true});assert.equal(u.app.innerHTML,first);u.storage.set('leanova-product-ux-v2','{invalid');u.emit('pageshow',{persisted:true});assert.match(u.app.innerHTML,/could not refresh the saved example/);assert.equal(u.storage.get('leanova-product-ux-v2'),'{invalid');assert.match(u.app.innerHTML,/Sample interiors team/);u.storage.delete('leanova-product-ux-v2');u.emit('pageshow',{persisted:true});assert.match(u.app.innerHTML,/fresh fictional example/);assert.equal(u.storage.has('leanova-product-ux-v2'),false);});

test('basket updates a quantity without losing other items or resetting their order',()=>{
  const u=mount('store');
  for(const id of ['ply','lam'])u.click('cart',id,{closest:()=>({querySelector:()=>({value:'2'})})});
  u.click('tab','list');
  assert.match(u.app.innerHTML,/data-form="cartQuantity"/);
  u.submit('cartQuantity','ply',{quantity:'7'});
  assert.deepEqual(u.state().state.cart.map(i=>[i.productId,i.qty]),[['ply',7],['lam',2]]);
  u.submit('cartQuantity','ply',{quantity:'2.5'});
  assert.match(u.app.innerHTML,/Enter a whole quantity/);
  assert.equal(u.state().state.cart[0].qty,7);
});
test('the saved sample opens the exact browser-local Sales enquiry',()=>{
  const u=mount('store');
  u.click('cart','ply',{closest:()=>({querySelector:()=>({value:'3'})})});
  u.click('tab','list');
  u.submit('enquiry','',{postcode:'500049'});
  const id=u.state().own[0];
  assert.match(u.app.innerHTML,new RegExp('sales.html\\?sample='+id));
  const staff=mount('sales',u.storage,'?sample='+id);
  assert.match(staff.app.innerHTML,new RegExp('data-form="assignment" data-id="'+id+'"'));
  const fresh=mount('sales',new Map(),'?sample='+id);
  assert.doesNotMatch(fresh.app.innerHTML,new RegExp(id));
});

test('work comes before extra guidance without changing Store or Sales actions',()=>{
 const shop=mount('store').app.innerHTML;
 assert.ok(shop.indexOf('class="ux-product-grid"')<shop.indexOf('class="ux-panel ux-store-guide"'));
 const sales=mount('sales').app.innerHTML;
 assert.ok(sales.indexOf('aria-label="Enquiry worklist"')<sales.indexOf('aria-label="Guided sample quote follow-up"'));
 assert.match(sales,/data-action="assignmentFocus"/);
});

test('accepted and delivered samples retain their Sales link and show the actual state',()=>{
 const staff=mount('sales');
 staff.submit('assignment','ENQ-102',{owner:'Priya Shah',due:'2026-12-10T10:00',next:'Review material'});
 for(let i=0;i<3;i++)staff.click('progress','ENQ-102');
 const customer=mount('store',staff.storage,'?request=ENQ-102');
 customer.click('accept','ENQ-102');
 assert.match(customer.app.innerHTML,/Quotation accepted/);
 assert.match(customer.app.innerHTML,/sales.html\?sample=ENQ-102/);
 const ops=mount('sales',staff.storage,'?sample=ENQ-102');
 ops.click('progress','ENQ-102');
 const order=ops.state().state.orders[0].id;
 ops.click('orderDispatch',order);ops.click('deliver',order);
 const delivered=mount('store',staff.storage,'?request=ENQ-102');
 assert.match(delivered.app.innerHTML,/Sample delivery marked complete/);
 assert.doesNotMatch(delivered.app.innerHTML,/team must check stock and capture the order separately/);
 assert.match(delivered.app.innerHTML,/sales.html\?sample=ENQ-102/);
});


test('saving a sample request snapshots all visible quantities without a separate Update',()=>{
 const u=mount('store');for(const id of ['ply','lam'])u.click('cart',id,{closest:()=>({querySelector:()=>({value:'2'})})});u.click('tab','list');u.editQuantity('ply','7');u.editQuantity('lam','9');u.submit('enquiry','',{postcode:'500049'});
 assert.deepEqual(u.state().state.leads[0].items.map(i=>[i.productId,i.qty]),[['ply',7],['lam',9]]);assert.equal(u.state().state.leads[0].postcode,'500049');assert.deepEqual(u.state().state.cart,[]);assert.equal(u.state().own.length,1);assert.equal(u.state().state.orders.length,0);
});
for(const value of ['', '0','2.5','1001','Infinity'])test('invalid visible quantity '+JSON.stringify(value)+' blocks whole request without partial save or draft rerender',()=>{
 const u=mount('store');for(const id of ['ply','lam'])u.click('cart',id,{closest:()=>({querySelector:()=>({value:'2'})})});u.click('tab','list');const saved=u.storage.get('leanova-product-ux-v2'),html=u.app.innerHTML;u.editQuantity('ply','7');u.editQuantity('lam',value);u.submit('enquiry','',{postcode:'500049'});assert.equal(u.storage.get('leanova-product-ux-v2'),saved);assert.equal(u.app.innerHTML,html);assert.equal(u.focused,'lam');assert.match(u.notice.textContent,/Walnut laminate: Enter a whole quantity/);u.editQuantity('lam','9');u.submit('enquiry','',{postcode:'500049'});assert.deepEqual(u.state().state.leads[0].items.map(i=>i.qty),[7,9]);assert.equal(u.state().own.length,1);
});
test('a missing rendered material refuses instead of silently using saved state',()=>{const u=mount('store');u.click('cart','ply',{closest:()=>({querySelector:()=>({value:'2'})})});const before=u.storage.get('leanova-product-ux-v2');u.submit('enquiry','',{postcode:'500049'});assert.equal(u.storage.get('leanova-product-ux-v2'),before);assert.match(u.notice.textContent,/Review the material list again/)});
