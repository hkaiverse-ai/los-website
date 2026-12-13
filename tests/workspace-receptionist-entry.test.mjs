import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createHash} from 'node:crypto';
const routeScripts="<script src=\"organic-post.js?v=1\"></script><script src=\"enquiry-route.js?v=3\"></script>";
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8'),hash=s=>createHash('sha256').update(s).digest('hex');
const before=JSON.parse(read('tests/fixtures/pre-workspace-receptionist-public-hashes.json')),manifest=JSON.parse(read('public-manifest.json'));
const integrationPublicPins={"cohesive-home.js":"23b3acde4b092102a9c46bf107334d754a0ac6947a1311053aca13d7243de636","contact.html":"c80ced62736bde065d5a2d7f3f6204b69e20e2b165e9600cf0af2ea5e39004c9","contact.js":"cc35c171f6414036c514e6c844428a6d7fd3bbedd85e2db9bc914c504cf27a76","enquiry-route.js":"d5e4b583d5ee13c18e39270ec2ed80c708843bc22f03a9e1f23caa5d35bf4051","index.html":"957d5acbdbef60d2851db48383ad55132f1141899d6ffa69e38965b2e3666f85","inventory-for-distributors.html":"965342f1c832b9836dd5119c31999a33f1f6649ee48c2b70cc17ef0d5c64c6cf","order-to-delivery-demo.html":"c5d241f11c6a435867e31b24add35712d9071369622506f030fd5e7205c3e3b4","organic-post.js":"52a3adb5568ea83895d74aa40df2450d091a3ec34846415641dbf8fc28b46546","sales.html":"d074dc3a6c3b2652725e1a6cac922cadabfb67184e652f580a14985dc8bba863","store.html":"ec37d99244094e69cae97787f64a4d30e6327b3e814ad8239c7a993b02984e53","inventory.html":"d464b6ecdf9b086c70d32ace75491a05f2c908f280269052efa5b24911c694e9","product-journeys.js":"d4d9f773420fe1397cfd6f287af40ee7b6b3ce4c5d7200454e3ad3d94a8cbd55"};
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
 for(const page of ['sales','store']){assert.equal(hash(read(page+'.html').replace(routeScripts,'').replace('product-ux.css?v=7','product-ux.css?v=6').replace('product-ux.js?v=12','product-ux.js?v=11')),before[page+'.html']);}
 assert.equal(hash(read('inventory.html').replace(routeScripts,'').replace('quantity.css?v=daily7','quantity.css?v=daily4').replace('quantity-workspace.js?v=daily7','quantity-workspace.js?v=daily6')),before['inventory.html']);
});
