// Explicit synthetic unit seams: actual service/connector, no Azure or CRM calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectService} from '../direct-service.mjs';
import {model} from './fixture.mjs';
const token=now=>({token:'synthetic-unit-only',expiresOnTimestamp:now()+3600000});
const settle=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
function delayed(t,stage,overrides={}){
 t.mock.timers.enable({apis:['setTimeout']});
 const m=model();let first=true,aborts=0;
 async function wait(signal){await new Promise((resolve,reject)=>{const timer=setTimeout(resolve,2500);signal.addEventListener('abort',()=>{aborts++;clearTimeout(timer);reject(Error('Synthetic delayed operation aborted'));},{once:true});});}
 const tokenProvider=async({signal})=>{if(stage==='auth'&&first){first=false;await wait(signal);}return token(m.now);};
 const transport=async req=>{if(stage==='network'&&first){first=false;await wait(req.signal);}return m.transport(req);};
 return {m,get aborts(){return aborts;},service:createDirectService({...m.connection({timeoutMs:undefined}),now:m.now,tokenProvider,transport,...overrides})};
}
for(const stage of ['auth','network'])test(`default production request budget admits ${stage} completing after2s and before10s`,async t=>{
 const f=delayed(t,stage);let completed=false;const pending=f.service.available().then(value=>{completed=true;return value;});
 await settle();t.mock.timers.tick(2100);await settle();assert.equal(completed,false);
 t.mock.timers.tick(400);assert.equal(await pending,true);
 assert.equal(f.m.metadataCalls.length,12);assert.equal(f.m.operationalCalls.length,2);
 assert.ok(f.m.calls.every(c=>c.method==='GET'));assert.equal(f.m.rows.size,0);
});
for(const stage of ['auth','network'])test(`explicit former2000ms budget fails closed on delayed ${stage} without writes`,async t=>{
 const f=delayed(t,stage,{timeoutMs:2000});const pending=f.service.available();await settle();t.mock.timers.tick(2001);assert.equal(await pending,false);
 assert.ok(f.aborts>=1);assert.equal(f.m.calls.length,0);assert.equal(f.m.rows.size,0);
});
test('default10s deadline aborts unresolved token, shares inflight, caches false and retries only after cache expires',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});const m=model();let tokens=0,aborts=0,ready=false;
 const tokenProvider=async({signal})=>{tokens++;if(!ready)await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{aborts++;reject(Error('Synthetic authentication deadline'));},{once:true}));return token(m.now);};
 const s=createDirectService({...m.connection(),timeoutMs:undefined,now:m.now,tokenProvider});
 const first=s.available(),joined=s.available();t.mock.timers.tick(9999);await settle();assert.equal(aborts,0);assert.equal(tokens,1);
 t.mock.timers.tick(1);assert.equal(await first,false);assert.equal(await joined,false);assert.equal(aborts,1);assert.equal(m.calls.length,0);
 ready=true;assert.equal(await s.available(),false);assert.equal(tokens,1);m.advance(60001);assert.equal(await s.available(),true);
 assert.ok(m.calls.every(c=>c.method==='GET'));assert.equal(m.rows.size,0);
});
test('unsupported request deadline is still refused by original connector bounds',()=>{
 const m=model();for(const timeoutMs of [0,9,15001,Infinity,'10000'])assert.throws(()=>createDirectService({...m.connection(),timeoutMs}),{code:'INVALID_TRANSPORT_LIMITS'});
});
