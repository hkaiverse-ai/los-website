import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {model,request,body} from '../test/fixture.mjs';
import {createPublicServer,trustProxyHopsFromEnv} from '../public-server.mjs';

// Synthetic documentation-range addresses only (RFC 5737); no real client data.
async function withServer(options,fn){const m=model(),s=createPublicServer({contactNow:m.now,directConnection:m.connection({enabled:true}),...options});await new Promise(r=>s.listen(0,'127.0.0.1',r));try{await fn({port:s.address().port})}finally{s.closeAllConnections();await new Promise(r=>s.close(r))}}
const post=(s,xff)=>request(s,{method:'POST',path:'/api/enquiries',value:body,id:randomUUID(),headers:xff?{'X-Forwarded-For':xff}:{}});
async function spend(s,xff){for(let i=0;i<8;i++)assert.equal((await post(s,xff)).status,202,'valid enquiry '+(i+1));}

test('ENQUIRY_TRUST_PROXY_HOPS defaults off and accepts only a small positive integer',()=>{
 for(const env of [{},{ENQUIRY_TRUST_PROXY_HOPS:''},{ENQUIRY_TRUST_PROXY_HOPS:'0'},{ENQUIRY_TRUST_PROXY_HOPS:'true'},{ENQUIRY_TRUST_PROXY_HOPS:'-1'},{ENQUIRY_TRUST_PROXY_HOPS:'1.5'},{ENQUIRY_TRUST_PROXY_HOPS:'10'}])assert.equal(trustProxyHopsFromEnv(env),0,JSON.stringify(env));
 assert.equal(trustProxyHopsFromEnv({ENQUIRY_TRUST_PROXY_HOPS:'1'}),1);assert.equal(trustProxyHopsFromEnv({ENQUIRY_TRUST_PROXY_HOPS:' 2 '}),2);
});
test('switch off (default): X-Forwarded-For is ignored and all requests from one peer share a bucket',()=>withServer({},async s=>{
 await spend(s,'192.0.2.1');assert.equal((await post(s,'192.0.2.2')).status,429);assert.equal((await post(s)).status,429);
}));
test('switch on: distinct proxy-appended client addresses get independent buckets',()=>withServer({trustProxyHops:1},async s=>{
 await spend(s,'192.0.2.1');assert.equal((await post(s,'192.0.2.1')).status,429);assert.equal((await post(s,'192.0.2.2')).status,202);
}));
test('switch on: spoofed left-most X-Forwarded-For entries are ignored; only the right-most trusted hop counts',()=>withServer({trustProxyHops:1},async s=>{
 for(let i=0;i<8;i++)assert.equal((await post(s,`198.51.100.${i+1}, 192.0.2.1`)).status,202);
 assert.equal((await post(s,'203.0.113.9, 192.0.2.1')).status,429);
}));
test('switch on: missing X-Forwarded-For falls back to the socket peer',()=>withServer({trustProxyHops:2},async s=>{
 await spend(s);assert.equal((await post(s,'192.0.2.1')).status,429,'one entry is fewer than the trusted hop count, so the peer bucket is used');
}));
test('switch on: an entry that is not a plain IP address (port appended, free text) shares the peer bucket instead of minting new ones',()=>withServer({trustProxyHops:1},async s=>{
 for(let i=0;i<8;i++)assert.equal((await post(s,i%2?`192.0.2.1:${50000+i}`:`made-up-${i}`)).status,202);
 assert.equal((await post(s,'192.0.2.1:60000')).status,429);assert.equal((await post(s,'2001:db8::7')).status,202,'a real IPv6 client still has its own bucket');
}));
