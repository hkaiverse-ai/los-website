import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createHash} from 'node:crypto';
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
const before=JSON.parse(read('tests/fixtures/pre-workspace-receptionist-public-hashes.json')),manifest=JSON.parse(read('public-manifest.json'));
const changed=['inventory.html','sales.html','store.html','product-ux.js','product-ux.css','quantity-workspace.js','quantity.css'];
const laterEnquiryCopy=['contact.html','contact.js']; // 2026-12-11 thank-you and sending copy; pinned in branded-voice-links enquiryChanges.
const panel='<aside class="receptionist-entry" aria-label="AI receptionist"><div><strong>AI receptionist</strong><p>Separate account. Not connected to these sample records.</p></div><a href="https://aireceptionist.leanovaopexsolutions.com/">Open AI receptionist <span aria-hidden="true">↗</span></a></aside>';
test('one explicit separate-account link renders in all three actual workspace renderers without transmitting',()=>{
 for(const page of ['sales','store','inventory']){
  const app={innerHTML:'',dataset:{workspacePage:page},addEventListener(){},querySelector(){return null},querySelectorAll(){return []}};
  const c=vm.createContext({document:{querySelector:()=>app,getElementById:()=>app},localStorage:{getItem:()=>null},location:{search:''},URLSearchParams,structuredClone,addEventListener(){},fetch(){assert.fail('No request permitted')}});
  vm.runInContext(read(page==='inventory'?'quantity-engine.js':'workspace-engine.js'),c);vm.runInContext(read(page==='inventory'?'quantity-workspace.js':'product-ux.js'),c);
  assert.equal(app.innerHTML.split(panel).length-1,1,page);assert.doesNotMatch(panel,/target=|data-action=|azurecontainerapps|provision|updates stock/i);
 }
});
test('entry markup is the sole renderer change; engine, roles, handlers and every unrelated public asset stay exact',()=>{
 assert.equal(Object.keys(manifest).length,93);assert.deepEqual(Object.keys(manifest),Object.keys(before));
 for(const[name,digest]of Object.entries(before)){assert.equal(hash(fs.readFileSync(new URL('../'+name,import.meta.url))),manifest[name],name);if(!changed.includes(name)&&!laterEnquiryCopy.includes(name))assert.equal(manifest[name],digest,name+' must be unchanged');}
 for(const name of ['product-ux.js','quantity-workspace.js']){const source=read(name);assert.equal(source.split(panel).length-1,1);assert.equal(hash(source.replace(panel,'')),before[name],name+' contains only additive panel markup');}
 for(const page of ['sales','store']){assert.equal(hash(read(page+'.html').replace('product-ux.css?v=7','product-ux.css?v=6').replace('product-ux.js?v=12','product-ux.js?v=11')),before[page+'.html']);}
 assert.equal(hash(read('inventory.html').replace('quantity.css?v=daily7','quantity.css?v=daily4').replace('quantity-workspace.js?v=daily7','quantity-workspace.js?v=daily6')),before['inventory.html']);
});
