import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
function product(page, setup, mobile=false){
 const events={},focus=[],nodes=new Map(),storage=new Map();let now='2026-12-10T12:00:00';
 class Clock extends Date{constructor(...args){super(...(args.length?args:[now]))}static now(){return new Date(now).getTime()}}
 const app={dataset:{workspacePage:page},innerHTML:'',addEventListener:(n,f)=>events[n]=f,querySelector(selector){if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',textContent:'',focus(){focus.push(selector)}});return nodes.get(selector)}};
 const context=vm.createContext({Date:Clock,document:{querySelector:()=>app},matchMedia:()=>({matches:mobile}),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},URLSearchParams,location:{search:''}});
 vm.runInContext(read('workspace-engine.js'),context);
 if(setup){const state=context.LeanovaWorkspaceDemo.initial(),meta={},own=[];setup(state,meta,own);storage.set('leanova-product-ux-v2',JSON.stringify({state,meta,own}))}
 vm.runInContext(read('product-ux.js'),context);
 return{app,nodes,focus,storage,click(action,id=''){events.click({target:{closest:()=>({dataset:{action,id}})}})},search(value){events.input({target:{matches:selector=>selector==='[data-search]',value}})}};
}
function priority(html,id){return Number(html.match(new RegExp('data-action="queue" data-id="'+id+'"[^>]*><strong>(\\d+)'))[1])}
function leadMeta(owner,due,quote='Draft'){return{owner,due,quote,next:'Review specifications',timeline:[]}}
test('sales priority counts and filters derive from open records; completed orders never become due work',()=>{
 const u=product('sales',(s,m)=>{const base=s.leads[0];s.leads=[base,{...base,id:'ENQ-DUE',customer:'Due team'},{...base,id:'ENQ-LATER',customer:'Later team'},{...base,id:'ENQ-DONE',customer:'Completed team',stage:'Sample order captured'},{...base,id:'ENQ-CUSTOMER',customer:'Customer team',stage:'Reviewed quotation'}];m['ENQ-DUE']=leadMeta('Priya Shah','2026-12-10T11:00');m['ENQ-LATER']=leadMeta('Arjun Rao','2026-12-11T10:00');m['ENQ-DONE']=leadMeta('Unassigned','2026-12-01T10:00');m['ENQ-CUSTOMER']=leadMeta('Arjun Rao','2026-12-11T10:00','Issued · awaiting customer')});
 assert.equal(priority(u.app.innerHTML,'all'),5);assert.equal(priority(u.app.innerHTML,'unassigned'),1);assert.equal(priority(u.app.innerHTML,'due'),1);assert.equal(priority(u.app.innerHTML,'customer'),1);
 u.click('queue','due');assert.match(u.app.innerHTML,/Due team/);assert.doesNotMatch(u.app.innerHTML,/Later team|Completed team|Customer team/);assert.equal(u.focus.at(-1),'[data-action="queue"][data-id="due"]');
 u.click('queue','unassigned');assert.match(u.app.innerHTML,/Sample interiors team/);assert.doesNotMatch(u.app.innerHTML,/Due team|Completed team/);
 u.click('queue','customer');assert.match(u.app.innerHTML,/Customer team/);assert.match(u.app.innerHTML,/Open customer review/);assert.doesNotMatch(u.app.innerHTML,/Due team|Completed team/);
 assert.equal(u.storage.size,1,'Viewing priorities must not rewrite browser records');
});
test('sales selected record puts one primary next action ahead of assignment and keeps mobile return focus',()=>{
 const u=product('sales',undefined,true);const html=u.app.innerHTML;assert.ok(html.indexOf('ux-next-action')<html.indexOf('data-form="assignment"'));assert.equal((html.match(/data-action="assignmentFocus"/g)||[]).length,1);u.click('assignmentFocus','ENQ-102');assert.equal(u.focus.at(-1),'select[name="owner"]');u.click('select','ENQ-102');assert.equal(u.focus.at(-1),'.ux-detail');u.click('worklist');assert.equal(u.focus.at(-1),'.ux-worklist');
 u.click('queue','due');assert.match(u.app.innerHTML,/No enquiry in this view/);assert.doesNotMatch(u.app.innerHTML,/data-action="progress"/);
});
test('store category and specification search intersect without changing the material list or exposing staff navigation',()=>{
 const u=product('store');u.click('category','Boards');assert.match(u.app.innerHTML,/Marine plywood/);assert.doesNotMatch(u.app.innerHTML,/data-product="hinge"|data-product="lam"|data-product="glue"/);assert.equal(u.focus.at(-1),'[data-action="category"][data-id="Boards"]');
 u.search('19 mm');assert.match(u.nodes.get('[data-products]').innerHTML,/Marine plywood/);assert.equal(u.nodes.get('[data-result-count]').textContent,'1 material');u.search('110°');assert.match(u.nodes.get('[data-products]').innerHTML,/No matching materials/);assert.equal(u.nodes.get('[data-result-count]').textContent,'0 materials');assert.equal(u.storage.size,0);
 const nav=u.app.innerHTML.match(/<nav aria-label="Customer shop">([\s\S]*?)<\/nav>/)[1];assert.doesNotMatch(nav,/Sales|Inventory|Voice/);
});
function inventory(){const events={},values={role:'owner',godown:'g1'};let now='2026-12-10T12:00:00Z';class Clock extends Date{constructor(...a){super(...(a.length?a:[now]))}}
 const app={innerHTML:'',addEventListener:(n,f)=>events[n]=f,querySelector:s=>s==='#role'?{value:values.role,focus(){}}:s==='#assigned'?{value:values.godown,focus(){}}:s==='[data-stock-select]'||s==='[data-stock-hint]'?null:{focus(){}},querySelectorAll:()=>[]};
 const c=vm.createContext({Date:Clock,structuredClone,document:{getElementById:()=>app},crypto});vm.runInContext(read('quantity-engine.js'),c);vm.runInContext(read('quantity-workspace.js'),c);
 return {app,role(role,godown='g1'){values.role=role;values.godown=godown;events.change({target:{id:'role'}})},click(action,id){events.click({target:{closest:()=>({dataset:{action,id}})}})},time(value){now=value}}}
function summary(html){const section=html.match(/<div class="inventory-priorities"([\s\S]*?)<\/div><\/div>/)[1];return [...section.matchAll(/<strong>(\d+)<small>/g)].map(m=>Number(m[1]))}
test('inventory priority counts follow role and location; no mixed-unit quantity total is invented',()=>{const u=inventory();assert.deepEqual(summary(u.app.innerHTML),[1,0,2]);u.role('godown','g3');assert.deepEqual(summary(u.app.innerHTML),[0,0,0]);u.role('branch','g2');assert.deepEqual(summary(u.app.innerHTML),[0,0,2],'branch stock visibility remains cross-godown');assert.doesNotMatch(u.app.innerHTML,/data-action="approveInward"/);u.click('approveTransfer','TR-101');u.role('godown','g2');u.click('dispatchTransfer','TR-101');assert.deepEqual(summary(u.app.innerHTML),[0,1,1]);u.role('godown','g3');assert.deepEqual(summary(u.app.innerHTML),[0,1,0]);assert.match(u.app.innerHTML,/Current on-hand quantities\. Each product keeps its own unit/)});
test('inventory as-of describes actual local snapshot; role navigation does not pretend to refresh stock',()=>{const u=inventory();const stamp=html=>html.match(/Browser snapshot as of <time datetime="([^"]+)"/)[1];assert.equal(stamp(u.app.innerHTML),'2026-12-10T12:00:00.000Z');u.time('2026-12-10T13:00:00Z');u.role('branch','g1');assert.equal(stamp(u.app.innerHTML),'2026-12-10T12:00:00.000Z');u.click('approveInward','IN-101');assert.equal(stamp(u.app.innerHTML),'2026-12-10T13:00:00.000Z');assert.deepEqual(summary(u.app.innerHTML),[0,0,2]);assert.match(u.app.innerHTML,/Receipt approved/)});

test('customer request screen leads with actual reference and the correct review handoff',()=>{
 const u=product('store',(s,m,own)=>{own.push(s.leads[0].id);m[s.leads[0].id]=leadMeta('Priya Shah','2026-12-11T10:00','Issued · awaiting customer')});u.click('tab','requests');assert.match(u.app.innerHTML,/Request reference<\/span><h2>ENQ-102<\/h2>/);assert.match(u.app.innerHTML,/Your review is needed/);assert.match(u.app.innerHTML,/Review the materials and quotation before accepting/);assert.match(u.app.innerHTML,/Accept sample quotation v1/);assert.doesNotMatch(u.app.innerHTML,/Appointment confirmed|Payment received|Notification sent/);
});

test('sales search keeps visible count and selected detail consistent without changing records',()=>{const u=product('sales');u.search('no such enquiry');assert.equal(u.nodes.get('[data-lead-count]').textContent,'0');assert.match(u.nodes.get('.ux-detail').innerHTML,/No enquiry in this view/);assert.doesNotMatch(u.nodes.get('.ux-detail').innerHTML,/data-action="progress"/);u.search('interiors');assert.equal(u.nodes.get('[data-lead-count]').textContent,'1');assert.match(u.nodes.get('.ux-detail').innerHTML,/Sample interiors team/);assert.equal(u.storage.size,0);});
