import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {DataverseEnquiryConnector,createEnquiryOperation} from '../vendor/connector.mjs';
import {createDirectService} from '../direct-service.mjs';
import {model,body,requestId} from './fixture.mjs';
const envelope={schema:'leanova.enquiry.v1',requestId,enquiry:body};
const flush=async()=>{for(let i=0;i<100;i++)await Promise.resolve();};
function clock(t){t.mock.timers.enable({apis:['setTimeout','Date'],now:100000});t.mock.method(performance,'now',()=>Date.now());}
async function drive(t,promise,max=72000){let done=false,value,error;promise.then(v=>{done=true;value=v;},e=>{done=true;error=e;});for(let elapsed=0;!done&&elapsed<=max;elapsed+=500){await flush();if(!done)t.mock.timers.tick(500);}await flush();assert.equal(done,true,'operation exceeded its original bounded deadline');if(error)throw error;return value;}
function connector(m,transport=m.transport){return new DataverseEnquiryConnector({...m.connection(),now:m.now,timeoutMs:10000,transport});}
const missing={status:404,headers:{'content-type':'application/json'},body:'{}'};
test('lost acknowledgement settles exact receipt visible near end of window; one write, no customer list reads',async t=>{
 clock(t);const m=model();let visible=Infinity,postAt;
 const c=connector(m,async req=>{if(req.method==='POST'){await m.transport(req);postAt=Date.now();visible=postAt+17500;throw Error('Synthetic lost acknowledgement');}if(req.url.includes('/verified_receipts(')&&Date.now()<visible)return missing;return m.transport(req);});
 const ack=await drive(t,c.accept(envelope));assert.equal(ack.status,'accepted');assert.ok(Date.now()-postAt>=17500);assert.equal(m.rows.size,3);assert.equal(m.calls.filter(c=>c.method==='POST').length,1);
});
test('never committed reaches a finite uncertain result with exactly one write and at most ten settlement reads',async t=>{
 clock(t);const m=model();m.fault=true;let reads=0;const c=connector(m,req=>{if(req.url.includes('/verified_receipts('))reads++;return m.transport(req);});
 await assert.rejects(drive(t,c.accept(envelope)),{code:'ACCEPTANCE_UNCERTAIN',uncertain:true});assert.equal(reads,11);assert.equal(m.rows.size,0);assert.equal(m.calls.filter(c=>c.method==='POST').length,1);
});
for(const field of ['r_digest','r_lead','r_request'])test('settlement never accepts a conflicting receipt '+field,async t=>{
 clock(t);const m=model();const c=connector(m,async req=>{const res=await m.transport(req);if(req.method==='POST'){const row=[...m.rows.values()].find(x=>x.r_digest);row[field]='wrong';}return res;});await assert.rejects(drive(t,c.accept(envelope)),{code:field==='r_digest'?'REQUEST_ID_CONFLICT':'ACCEPTANCE_UNCERTAIN'});assert.equal(m.calls.filter(c=>c.method==='POST').length,1);
});
test('cancellation after sole write stops settlement and never claims cancellation rolled back commit',async t=>{
 clock(t);const m=model(),controller=new AbortController(),op=createEnquiryOperation({signal:controller.signal});const c=connector(m,async req=>{const res=await m.transport(req);if(req.method==='POST')controller.abort();return res;});try{await assert.rejects(drive(t,c.accept(envelope,op)),{code:'ACCEPTANCE_UNCERTAIN',uncertain:true});assert.equal(m.rows.size,3);assert.equal(m.calls.filter(c=>c.method==='POST').length,1);}finally{op.close();}
});
test('expired operation is checked after token await before transport even if timer callback has not run',async()=>{
 const m=model();let tick=0,io=0;const op=createEnquiryOperation({clock:()=>tick});const c=new DataverseEnquiryConnector({...m.connection(),now:m.now,tokenProvider:async()=>{tick=70001;return{token:'synthetic',expiresOnTimestamp:m.now()+3600000};},transport:async req=>{io++;return m.transport(req);}});try{await assert.rejects(c.accept(envelope,op),{code:'CONNECTION_TIMEOUT'});assert.equal(io,0);}finally{op.close();}
});
test('write reserve refuses before the sole write when read admission consumed original budget',async()=>{
 const m=model();let tick=0;const op=createEnquiryOperation({clock:()=>tick});const c=connector(m,async req=>{const res=await m.transport(req);if(req.url.includes('/verified_receipts('))tick=65000;return res;});await c.verifyMetadata();try{await assert.rejects(c.accept(envelope,op),{code:'CONNECTION_TIMEOUT'});assert.equal(m.calls.filter(c=>c.method==='POST').length,0);}finally{op.close();}
});
test('shared readiness is not aborted by one cancelled accepting caller and cannot authorize its write',async t=>{
 clock(t);const m=model();let release;const gate=new Promise(r=>release=r),controller=new AbortController();const service=createDirectService({...m.connection(),now:m.now,transport:async req=>{if(req.url.endsWith('/WhoAmI'))await gate;return m.transport(req);}});const available=service.available(),cancelled=service.accept(envelope,{signal:controller.signal});controller.abort();release();await assert.rejects(drive(t,cancelled),{code:'CONTACT_UNAVAILABLE'});assert.equal(await available,true);assert.equal(m.calls.filter(c=>c.method==='POST').length,0);
});
test('transient settlement read error may recover while permanent read refusal stays uncertain',async t=>{
 clock(t);const m=model();let post=false,reads=0;const c=connector(m,async req=>{if(req.method==='POST'){post=true;return m.transport(req);}if(post&&reads++===0)return {status:503,headers:{},body:''};return m.transport(req);});assert.equal((await drive(t,c.accept(envelope))).status,'accepted');assert.equal(m.calls.filter(c=>c.method==='POST').length,1);
});
test('permanent receipt-read refusal stops observation without retrying the write',async t=>{
 clock(t);const m=model();let post=false,reads=0;const c=connector(m,async req=>{if(req.method==='POST'){post=true;return m.transport(req);}if(post){reads++;return{status:403,headers:{},body:''};}return m.transport(req);});await assert.rejects(drive(t,c.accept(envelope)),{code:'ACCEPTANCE_UNCERTAIN'});assert.equal(reads,1);assert.equal(m.calls.filter(c=>c.method==='POST').length,1);
});
test('cold identity, metadata and projection admission plus single write compose inside one original operation',async t=>{
 clock(t);const m=model();const started=Date.now();const delay=ms=>new Promise(r=>setTimeout(r,ms));
 // Settlement intentionally retains its stricter2s read ceiling; model the post-write receipt as promptly visible.
 let post=false;const base=m.transport;const transport=async req=>{if(req.method==='POST'){await delay(9000);post=true;return base(req);}if(req.url.includes('/EntityDefinitions('))await delay(500);else if(!post)await delay(9000);return base(req);};
 const s=createDirectService({...m.connection(),now:m.now,timeoutMs:10000,transport});assert.equal((await drive(t,s.accept(envelope))).status,'accepted');assert.ok(Date.now()-started>=36000&&Date.now()-started<70000);assert.equal(m.calls.filter(c=>c.method==='POST').length,1);
});
test('a single receipt read cannot consume the20s settlement window:2s deadline aborts token before transport',async t=>{
 clock(t);const m=model();let post=false,afterPostTokens=0,afterPostIO=0;const c=new DataverseEnquiryConnector({...m.connection(),now:m.now,timeoutMs:10000,tokenProvider:async({signal})=>{if(post){afterPostTokens++;await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('Synthetic abort')),{once:true}));}return{token:'synthetic',expiresOnTimestamp:m.now()+3600000};},transport:async req=>{if(post)afterPostIO++;const res=await m.transport(req);if(req.method==='POST')post=true;return res;}});await assert.rejects(drive(t,c.accept(envelope)),{code:'ACCEPTANCE_UNCERTAIN'});assert.ok(afterPostTokens>0&&afterPostTokens<=10);assert.equal(afterPostIO,0);assert.equal(m.calls.filter(c=>c.method==='POST').length,1);
});

test('already-aborted service entry performs zero authentication, metadata, receipt or write I/O',async()=>{
 const m=model(),controller=new AbortController();let tokens=0;controller.abort();const service=createDirectService({...m.connection(),now:m.now,tokenProvider:async()=>{tokens++;return{token:'synthetic',expiresOnTimestamp:m.now()+3600000};}});await assert.rejects(service.accept(envelope,{signal:controller.signal}),{code:'CONTACT_UNAVAILABLE'});assert.equal(tokens,0);assert.equal(m.calls.length,0);assert.equal(m.rows.size,0);assert.equal(await service.available(),true);assert.ok(tokens>0);assert.ok(m.calls.every(req=>req.method==='GET'));assert.equal(m.rows.size,0);
});
