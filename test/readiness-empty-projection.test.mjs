import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectService} from '../direct-service.mjs';
import {model,config,userId,organizationId} from './fixture.mjs';
const zero='00000000-0000-0000-0000-000000000000';
function setup(projection={status:200,headers:{'Content-Type':'application/json'},body:JSON.stringify({value:[]})}){
 const m=model(),seen=[];const transport=async req=>{const u=new URL(req.url);if(u.pathname.endsWith('/'+config.receipt.entitySet)){
 seen.push(req);if(u.searchParams.get('$top')==='0')return{status:400,headers:{'Content-Type':'application/json'},body:JSON.stringify({error:{code:'0x80060888',message:'Invalid value for $top query option.'}})};
 assert.equal(req.method,'GET');assert.equal(u.searchParams.get('$select'),config.receipt.idField);assert.equal(u.searchParams.get('$top'),'1');assert.equal(u.searchParams.get('$filter'),`${config.receipt.idField} eq ${zero} and ${config.receipt.idField} ne ${zero}`);assert.deepEqual([...u.searchParams.keys()].sort(),['$filter','$select','$top']);return projection;
 }return m.transport(req)};return{m,seen,service:createDirectService({...m.connection({transport}),now:m.now})};
}
test('Dataverse-style top-zero refusal does not break contradictory top-one readiness',async()=>{const f=setup();assert.equal(await f.service.available(),true);assert.equal(f.seen.length,1);assert.equal(f.m.metadataCalls.length,12);assert.equal(f.m.calls.filter(c=>c.method!=='GET').length,0);assert.equal(await f.service.available(),true);assert.equal(f.seen.length,1)});
test('contradictory ID predicate is false even for the zero ID and ordinary IDs',()=>{for(const id of [zero,userId,organizationId])assert.equal(id===zero&&id!==zero,false)});
for(const projection of [{status:403,headers:{'Content-Type':'application/json'},body:'{"error":"sensitive upstream"}'},{status:200,headers:{'Content-Type':'application/json'},body:'{"value":[{"id":"must-not-return-records"}]}'},{status:200,headers:{'Content-Type':'application/json'},body:'{"unexpected":[]}'},{status:200,headers:{'Content-Type':'text/plain'},body:'{"value":[]}'}])test('readiness still fails closed for invalid empty-query response '+projection.body,async()=>{const f=setup(projection);assert.equal(await f.service.available(),false);assert.equal(f.seen.length,1);assert.equal(f.m.calls.filter(c=>c.method!=='GET').length,0)});
