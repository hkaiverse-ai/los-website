import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createHash} from 'node:crypto';
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
const before=JSON.parse(read('tests/fixtures/pre-workspace-receptionist-public-hashes.json')),manifest=JSON.parse(read('public-manifest.json'));
const signinChanges={"account.html": "5fd06f65f7f1fb97ad541ec774cebdcc72200a731f511cd743f7190e31c57b39", "account.js": "65a3c0b8f90cfe2a2c5e50d8548c8e01f2692586a10f95d49459450ab38f040f", "privacy.html": "b8048e1199cf71153bcfe40e7e82f4370b4779c020b2ba909ea10142f90bc0cf"}; // 22 Dec 2026: Google/Microsoft sign-in on the Container Apps site
const timeSavedChanges={"index.html": "cee2149c26966a687f508c957f8370d9cee48123707de63840fe9be726ee65fb", "cohesive-home.css": "e463c4c243b37b03ca65bbf6dff6f3eaeb800178299b8ddac624189c569b57d0"}; // 24 Dec 2026: "Time saved by automation" home section (GitHub/Azure figures)
const demoMetaChanges={"order-to-delivery-demo.html": "81fb65ca0ffd52e9c40231d0f36dc93c239a53005a3d5ea45dbe246978a778d9"}; // 28 Dec 2026: page title and meta description on the order-to-delivery demo
const assistantChanges={"assistant.js": "7a05d459e1d54d03be7f21398b30f525cb0aecd1cf6ff5efb169c9eaf5afd4e4"}; // 28 Dec 2026: readiness-review answer in the site assistant
const enquiryCopyChanges={"contact.html": "ae3569d2ac3d7f5919ffd85eba506562e9bb80b1cd8b4576339ffe843a02d91b", "contact.js": "62c6f78c510e9a671c19450d9123c4103d66ee9e285cec97882d3ac8f7e194c0"}; // 28 Dec 2026: thank-you and sending copy on the contact form
// The same release only moves two cache tokens elsewhere: undo them, so every other byte is still held to its earlier pin.
const pinned=name=>{const bytes=fs.readFileSync(new URL('../'+name,import.meta.url));return hash(name.endsWith('.html')?bytes.toString().replaceAll('site.js?v=51','site.js?v=50'):name==='site.js'?bytes.toString().replace('assistant.js?v=13','assistant.js?v=12'):bytes);};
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
 assert.equal(Object.keys(manifest).length,93);assert.deepEqual(Object.keys(manifest),Object.keys(before));
 for(const[name,digest]of Object.entries(before)){assert.equal(hash(fs.readFileSync(new URL('../'+name,import.meta.url))),manifest[name],name);if(Object.hasOwn(signinChanges,name))assert.equal(pinned(name),signinChanges[name],name+' sign-in change requires explicit review');else if(Object.hasOwn(timeSavedChanges,name))assert.equal(pinned(name),timeSavedChanges[name],name+' time-saved change requires explicit review');else if(Object.hasOwn(demoMetaChanges,name))assert.equal(pinned(name),demoMetaChanges[name],name+' demo title and description change requires explicit review');else if(Object.hasOwn(assistantChanges,name))assert.equal(pinned(name),assistantChanges[name],name+' assistant change requires explicit review');else if(Object.hasOwn(enquiryCopyChanges,name))assert.equal(pinned(name),enquiryCopyChanges[name],name+' enquiry copy change requires explicit review');else if(!changed.includes(name))assert.equal(pinned(name),digest,name+' must be unchanged');}
 for(const name of ['product-ux.js','quantity-workspace.js']){const source=read(name);assert.equal(source.split(panel).length-1,1);assert.equal(hash(source.replace(panel,'')),before[name],name+' contains only additive panel markup');}
 for(const page of ['sales','store']){assert.equal(hash(read(page+'.html').replace('product-ux.css?v=7','product-ux.css?v=6').replace('product-ux.js?v=12','product-ux.js?v=11')),before[page+'.html']);}
 assert.equal(hash(read('inventory.html').replace('quantity.css?v=daily7','quantity.css?v=daily4').replace('quantity-workspace.js?v=daily7','quantity-workspace.js?v=daily6')),before['inventory.html']);
});
