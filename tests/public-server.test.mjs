import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createPublicServer} from '../public-server.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const server=createPublicServer({root,hosts:['leanova-example.centralindia.azurecontainerapps.io']});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
function request(url='/',host='leanovaopexsolutions.com',method='GET',headers={}){return new Promise((resolve,reject)=>{const q=http.request({hostname:'127.0.0.1',port,path:url,method,headers:{Host:host,...headers}},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}));});q.on('error',reject);q.end();});}
test.after(()=>new Promise(r=>server.close(r)));
test('apex and www route to the existing homepage',async()=>{for(const host of ['leanovaopexsolutions.com','www.leanovaopexsolutions.com']){const r=await request('/',host);assert.equal(r.status,200);assert.match(r.body,/Lean consulting/);}});
test('service host roots serve their named examples and preserve expanded Inventory separately',async()=>{for(const [host,title] of [['sales','Every enquiry.'],['store','A website that helps']]){const r=await request('/',host+'.leanovaopexsolutions.com');assert.equal(r.status,200);assert.ok(r.body.includes(title));assert.match(r.body,/data-workspace-page=/);assert.match(r.body,/fictional browser example/);}const quantity=await request('/','inventory.leanovaopexsolutions.com');assert.equal(quantity.status,200);assert.match(quantity.body,/Quantity Inventory Workflow Example/);assert.match(quantity.body,/fictional quantity-only inventory workflow/);assert.match(quantity.body,/quantity-engine\.js/);assert.match(quantity.body,/inventory-expanded\.html/);const expanded=await request('/inventory-expanded.html','inventory.leanovaopexsolutions.com');assert.equal(expanded.status,200);assert.ok(expanded.body.includes('Know your stock.'));assert.match(expanded.body,/data-workspace-page=/);assert.match(expanded.body,/fictional browser example/);});
test('ACA default hostname is explicitly allowed through configuration',async()=>assert.equal((await request('/','leanova-example.centralindia.azurecontainerapps.io')).status,200));
test('unknown hosts are rejected',async()=>assert.equal((await request('/','untrusted.example')).status,400));
test('shared assets and explicit pages work on service hosts',async()=>{for(const url of ['/styles.css','/site.js','/img/logo-mark.png','/contact.html'])assert.equal((await request(url,'inventory.leanovaopexsolutions.com')).status,200);});
test('HEAD returns headers without response body',async()=>{const r=await request('/sales.html','leanovaopexsolutions.com','HEAD');assert.equal(r.status,200);assert.equal(r.body,'');assert.ok(Number(r.headers['content-length'])>0);});
test('HTML is revalidated; conditional requests work',async()=>{const a=await request('/');assert.match(a.headers['cache-control'],/no-cache/);const b=await request('/','leanovaopexsolutions.com','GET',{'If-None-Match':a.headers.etag});assert.equal(b.status,304);});
test('static media supports byte ranges',async()=>{const r=await request('/img/logo-mark.png','leanovaopexsolutions.com','GET',{Range:'bytes=0-7'});assert.equal(r.status,206);assert.match(r.headers['content-range'],/^bytes 0-7\//);assert.equal(Number(r.headers['content-length']),8);});
test('health is safe for platform probes',async()=>{const r=await request('/healthz','127.0.0.1:'+port);assert.equal(r.status,200);assert.equal(r.body,'ok\n');});
test('application APIs and writes are not enabled',async()=>{assert.equal((await request('/api/auth/me')).status,404);assert.equal((await request('/api/auth/login','leanovaopexsolutions.com','POST')).status,405);});
test('private files and backend sources are not served',async()=>{for(const url of ['/package.json','/package-lock.json','/server/index.js','/public-server.mjs','/Dockerfile','/.env','/.git/config','/tests/public-server.test.mjs']){const r=await request(url);assert.ok([400,404].includes(r.status),url);}});
test('traversal, encoded separators and malformed paths do not escape the static root',async()=>{for(const url of ['/../package.json','/%2e%2e/package.json','/img/%2e%2e/package.json','/img%5c..%5cpackage.json','/%252e%252e/package.json','/%00','/%zz']){const r=await request(url);assert.equal(r.status,400,url);}});

async function accountPage(account,search='') {
  const elements=new Map(['acct-who','acct-body','acct-error','acct-ok'].map(id=>[id,{hidden:id==='acct-body',textContent:'',innerHTML:''}]));
  let redirect=null;
  const context={window:{leanovaAccount:Promise.resolve(account)},location:{search,replace:value=>{redirect=value;}},document:{querySelector:()=>({dataset:{page:'account'}}),getElementById:id=>elements.get(id)||null}};
  vm.runInNewContext(await fs.readFile(path.join(root,'account.js'),'utf8'),context);
  await Promise.resolve();
  return {elements,redirect};
}
test('static account page explains unavailable accounts without a false connected success',async()=>{
  const {elements,redirect}=await accountPage(null,'?connected=google');
  assert.equal(redirect,null);
  assert.match(elements.get('acct-who').innerHTML,/Website accounts are not enabled/);
  assert.match(elements.get('acct-who').innerHTML,/leanova-voiceai\.purplebeach-a3c08250\.centralindia\.azurecontainerapps\.io/);
  assert.equal(elements.get('acct-body').hidden,true);
  assert.equal(elements.get('acct-ok').textContent,'');
});
test('optional configured account service retains its unauthenticated sign-in flow',async()=>{
  const {redirect}=await accountPage({user:null});
  assert.equal(redirect,'./?signin=1');
});
