import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createHash} from 'node:crypto';
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
const before=JSON.parse(read('tests/fixtures/pre-workspace-receptionist-public-hashes.json')),manifest=JSON.parse(read('public-manifest.json'));
const integrationPublicPins={"cohesive-home.js":"23b3acde4b092102a9c46bf107334d754a0ac6947a1311053aca13d7243de636","contact.html":"a237f31c58b46b55543d19d0bd1318b07ca3e32b6fdeae1d6b8568af13409990","contact.js":"8d3f1a2e146d81b12e4362d5a47f0207ba3aeb8e28f3857d895ecf5a39651383","enquiry-route.js":"0856ce580c44c88546a3e6c80ef1b25ea01074a2f9683c0ab1614c75630ae0f6","index.html":"d6fb4c1bd3c8432e539326a87e11491413c7b7f0b07cb0d884a26b9aa794c242","inventory-for-distributors.html":"0f37a02f822984e56276f1e380bf93fd881d388755bdd4bd107a84aee1bb4b82","order-to-delivery-demo.html":"c5d241f11c6a435867e31b24add35712d9071369622506f030fd5e7205c3e3b4","organic-post.js":"52a3adb5568ea83895d74aa40df2450d091a3ec34846415641dbf8fc28b46546"};
const changed=['inventory.html','sales.html','store.html','product-ux.js','product-ux.css','quantity-workspace.js','quantity.css'];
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
 assert.equal(Object.keys(manifest).length,94);assert.deepEqual(Object.keys(manifest).sort(),[...Object.keys(before),'organic-post.js'].sort());
 for(const[name,digest]of Object.entries(integrationPublicPins)){assert.equal(hash(fs.readFileSync(new URL('../'+name,import.meta.url))),digest,name);assert.equal(manifest[name],digest,name+' exact integration pin');}
 for(const[name,digest]of Object.entries(before)){assert.equal(hash(fs.readFileSync(new URL('../'+name,import.meta.url))),manifest[name],name);if(!changed.includes(name)&&!Object.hasOwn(integrationPublicPins,name))assert.equal(manifest[name],digest,name+' must be unchanged');}
 for(const name of ['product-ux.js','quantity-workspace.js']){const source=read(name);assert.equal(source.split(panel).length-1,1);assert.equal(hash(source.replace(panel,'')),before[name],name+' contains only additive panel markup');}
 for(const page of ['sales','store']){assert.equal(hash(read(page+'.html').replace('product-ux.css?v=7','product-ux.css?v=6').replace('product-ux.js?v=12','product-ux.js?v=11')),before[page+'.html']);}
 assert.equal(hash(read('inventory.html').replace('quantity.css?v=daily7','quantity.css?v=daily4').replace('quantity-workspace.js?v=daily7','quantity-workspace.js?v=daily6')),before['inventory.html']);
});
