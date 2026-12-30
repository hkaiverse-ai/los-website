import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdtemp,readdir,readFile,rm} from 'node:fs/promises';
import {mount} from './contact-fixture.mjs';

// End to end on this machine only: the actual contact.js runs against the actual production
// entry point (start.mjs), whose only enquiry destination is a temporary lead-draft directory.
// Synthetic visitor: example.com address and a 555 number. Nothing leaves 127.0.0.1.
const HOST='sales.leanovaopexsolutions.com';
function call(port,url,options={}){return new Promise((resolve,reject)=>{const body=options.body;const headers={Host:HOST,...(options.headers||{})};if(options.method==='POST')headers.Origin='https://'+HOST;if(body)headers['Content-Length']=Buffer.byteLength(body);const req=http.request({host:'127.0.0.1',port,path:url,method:options.method||'GET',headers},res=>{const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>{const text=Buffer.concat(chunks).toString();resolve({status:res.statusCode,ok:res.statusCode>=200&&res.statusCode<300,json:async()=>JSON.parse(text)});});});req.on('error',reject);req.end(body);});}
async function until(check){for(let i=0;i<300;i++){if(await check())return;await new Promise(r=>setTimeout(r,10));}assert.fail('condition not reached');}
async function startSite(env){
 const probe=net.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
 const child=spawn(process.execPath,['start.mjs'],{cwd:fileURLToPath(new URL('../',import.meta.url)),env:{...process.env,PORT:String(port),DIRECT_DYNAMICS_ENABLED:'false',...env},stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.on('data',x=>output+=x);child.stderr.on('data',x=>output+=x);const exited=new Promise(r=>child.on('exit',r));
 await until(async()=>{try{return(await call(port,'/healthz')).status===200;}catch{return false;}});
 return{port,get output(){return output;},async stop(){child.kill('SIGTERM');await exited;}};
}
function page(port){return mount({hostname:HOST,transport:(url,options)=>call(port,url,options)});}
function fillVisitor(p){p.fill();p.get('name').value='Test Visitor';p.get('email').value='visitor@example.com';p.get('phone').value='555-0100';}

test('as shipped (no destination switched on) the form stays unavailable and offers the email draft',async()=>{
 const site=await startSite({LEAD_DRAFT_SINK_ENABLED:''});
 try{const p=page(site.port);await until(()=>p.get('submit-btn').hidden===true&&p.get('email-enquiry').hidden===false);
  assert.match(p.get('contact-availability').textContent,/currently unavailable/);}
 finally{await site.stop();}
});

test('form submit reaches the server route and lands as a lead_draft.v1 file; the visitor sees the success state with that reference',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'leanova-e2e-drafts-'));
 const site=await startSite({LEAD_DRAFT_SINK_ENABLED:'true',LEAD_DRAFT_DIR:dir});
 try{
  const p=page(site.port);await until(()=>/Online enquiries are available/.test(p.get('contact-availability').textContent));
  assert.equal(p.get('submit-btn').hidden,false);assert.equal(p.get('submit-btn').disabled,false);
  assert.match(p.get('contact-availability').textContent,/Online enquiries are available/);
  fillVisitor(p);p.submit();
  await until(()=>p.get('result').hidden===false);
  const reference=p.get('enquiry-reference').textContent.replace('Request reference: ','');
  assert.equal(p.get('enq').hidden,true);assert.equal(p.get('send-err').hidden,true);
  assert.deepEqual(await readdir(dir),[reference+'.json']);
  const draft=JSON.parse(await readFile(path.join(dir,reference+'.json'),'utf8'));
  assert.equal(draft.schema,'leanova.lead_draft.v1');assert.equal(draft.source,'website');
  assert.deepEqual(draft.contact,{type:'email',value:'visitor@example.com'});assert.equal(draft.website.enquiry.phone,'555-0100');
  assert.equal(draft.consent.given,true);
  assert.doesNotMatch(site.output,/visitor@example\.com|555-0100|Test Visitor/,'logs carry no visitor details');
 }finally{await site.stop();await rm(dir,{recursive:true,force:true});}
});

test('if the destination fails after the page loaded, the visitor keeps their details and is not told it was received',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'leanova-e2e-drafts-'));
 const site=await startSite({LEAD_DRAFT_SINK_ENABLED:'true',LEAD_DRAFT_DIR:dir});
 try{
  const p=page(site.port);await until(()=>/Online enquiries are available/.test(p.get('contact-availability').textContent));
  await rm(dir,{recursive:true,force:true});
  fillVisitor(p);p.submit();
  await until(()=>p.get('send-err').hidden===false);
  assert.equal(p.get('result').hidden,true);assert.equal(p.get('enq').hidden,false);
  assert.match(p.get('send-err').textContent,/could not confirm/i);
  assert.equal(p.get('email').value,'visitor@example.com');assert.equal(p.get('name').value,'Test Visitor');
 }finally{await site.stop();await rm(dir,{recursive:true,force:true});}
});

test('the production entry point reads ENQUIRY_TRUST_PROXY_HOPS: off shares one budget behind the proxy, 1 gives each visitor their own',async()=>{
 const enquiry=JSON.stringify({type:'experts',name:'Test Visitor',email:'visitor@example.com',message:'Synthetic enquiry.',services:['Something else']});
 for(const [hops,expected] of [['',429],['1',202]]){
  const dir=await mkdtemp(path.join(os.tmpdir(),'leanova-e2e-drafts-'));
  const site=await startSite({LEAD_DRAFT_SINK_ENABLED:'true',LEAD_DRAFT_DIR:dir,ENQUIRY_TRUST_PROXY_HOPS:hops});
  const send=async from=>(await call(site.port,'/api/enquiries',{method:'POST',body:enquiry,headers:{'Content-Type':'application/json','X-Request-ID':crypto.randomUUID(),'X-Forwarded-For':from}})).status;
  try{for(let i=0;i<8;i++)assert.equal(await send('192.0.2.1'),202);assert.equal(await send('192.0.2.1'),429);assert.equal(await send('192.0.2.2'),expected,'hops '+(hops||'unset'));}
  finally{await site.stop();await rm(dir,{recursive:true,force:true});}
 }
});

test('with email on, form submit sends one email to the Leanova inbox and the visitor sees the reference',async()=>{
 const seen=[];const azure=http.createServer((req,res)=>{let body='';req.on('data',x=>body+=x);req.on('end',()=>{if(req.method==='POST')seen.push(JSON.parse(body));res.writeHead(req.method==='POST'?202:200,{'content-type':'application/json'});res.end(JSON.stringify({status:'Succeeded'}));});});
 await new Promise(r=>azure.listen(0,'127.0.0.1',r));
 const site=await startSite({ENQUIRY_EMAIL_ENABLED:'true',ENQUIRY_EMAIL_SENDER:'donotreply@example.com',ENQUIRY_EMAIL_CONNECTION:`endpoint=http://127.0.0.1:${azure.address().port}/;accesskey=a2V5`});
 try{
  const p=page(site.port);await until(()=>/Online enquiries are available/.test(p.get('contact-availability').textContent));
  fillVisitor(p);p.submit();for(let i=0;i<3&&p.get('result').hidden;i++)await until(()=>p.get('result').hidden===false).catch(()=>{});
  assert.equal(p.get('result').hidden,false);assert.equal(seen.length,1);
  assert.deepEqual(seen[0].recipients,{to:[{address:'info@leanovaopexsolutions.com'}]});
  assert.ok(seen[0].content.plainText.includes(p.get('enquiry-reference').textContent.replace('Request reference: ','')));
  assert.doesNotMatch(site.output,/visitor@example\.com|555-0100|Test Visitor|a2V5/,'logs carry no visitor details or key');
 }finally{await site.stop();azure.closeAllConnections();await new Promise(r=>azure.close(r));}
});
test('email stays off while Dynamics is still enabled, so a release must switch Dynamics off',async()=>{
 const site=await startSite({DIRECT_DYNAMICS_ENABLED:'true',ENQUIRY_EMAIL_ENABLED:'true',ENQUIRY_EMAIL_SENDER:'donotreply@example.com',ENQUIRY_EMAIL_CONNECTION:'endpoint=http://127.0.0.1:9/;accesskey=a2V5'});
 try{assert.equal((await(await call(site.port,'/api/enquiries/status')).json()).available,false);assert.match(site.output,/Enquiry email ignored because the Dynamics connector is enabled/);}finally{await site.stop();}
});
test('email switched on without usable settings leaves the form honestly unavailable',async()=>{
 const site=await startSite({ENQUIRY_EMAIL_ENABLED:'true'});
 try{assert.deepEqual(await(await call(site.port,'/api/enquiries/status')).json(),{available:false,manualEmail:'info@leanovaopexsolutions.com'});assert.match(site.output,/Enquiry email settings are not usable/);}finally{await site.stop();}
});
