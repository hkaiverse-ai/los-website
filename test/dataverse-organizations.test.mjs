import test from 'node:test';
import assert from 'node:assert/strict';
import {DataverseEnquiryConnector,validDataverseHostname} from '../vendor/connector.mjs';
import {createRestrictedFetchTransport} from '../vendor/transport.mjs';
import {createFederatedTokenProvider} from '../federated-identity.mjs';
import {model,server,request,body,config} from './fixture.mjs';
const leanova='https://named-sales.crm8.dynamics.com';
const identity={enabled:true,trustVerified:true,billingTenantId:'11111111-1111-4111-8111-111111111111',applicationHomeTenantId:'11111111-1111-4111-8111-111111111111',companyTenantId:'22222222-2222-4222-8222-222222222222',applicationClientId:'33333333-3333-4333-8333-333333333333',managedIdentityClientId:'44444444-4444-4444-8444-444444444444',organizationOrigin:leanova};
test('generated and named Dataverse organizations use the same bounded Microsoft hostname rule',()=>{
 for(const host of ['orgexample123.crm8.dynamics.com','named-sales.crm8.dynamics.com','named-company.crm.dynamics.com'])assert.equal(validDataverseHostname(host),true,host);
 for(const host of ['named-sales.crm8.dynamics.com.evil.test','named-sales.evil.crm8.dynamics.com','leanova_sales.crm8.dynamics.com','-leanova.crm8.dynamics.com','leanova-.crm8.dynamics.com','a'.repeat(64)+'.crm8.dynamics.com','127.0.0.1','crm8.dynamics.com'])assert.equal(validDataverseHostname(host),false,host);
});
test('actual HTTP gateway supports the selected named organization with atomic synthetic lead/task/receipt handling',async()=>{
 const m=model(),s=await server(m,{connection:{config:{...config,organizationOrigin:leanova}}});
 try{assert.equal((await request(s)).json.available,true);const result=await request(s,{method:'POST',path:'/api/enquiries',value:body});assert.equal(result.status,202);assert.equal(m.rows.size,3);assert.ok(m.calls.every(call=>new URL(call.url).origin===leanova));}finally{await s.close();}
});
test('named organization identity uses only its exact scope and transport never leaves its origin',async()=>{
 let scope;class ManagedIdentityCredential{async getToken(){return{token:'synthetic-assertion'}}}class ClientAssertionCredential{async getToken(value){scope=value;return{token:'synthetic-token',expiresOnTimestamp:Date.now()+60000}}}
 const token=await createFederatedTokenProvider({...identity,sdkLoader:async()=>({ManagedIdentityCredential,ClientAssertionCredential})});await token({scope:leanova+'/.default'});assert.equal(scope,leanova+'/.default');await assert.rejects(token({scope:'https://graph.microsoft.com/.default'}),/TOKEN_SCOPE_REFUSED/);
 let calls=0;const transport=createRestrictedFetchTransport({organizationOrigin:leanova,fetchImpl:async()=>{calls++;return new Response('{}',{status:200})}});
 await transport({url:leanova+'/api/data/v9.2/WhoAmI',method:'GET',maxResponseBytes:1024});assert.equal(calls,1);
 await assert.rejects(transport({url:'https://orgother.crm8.dynamics.com/api/data/v9.2/WhoAmI',method:'GET'}),/INVALID_TRANSPORT_DESTINATION/);assert.equal(calls,1);
});
test('all three layers reject unsafe origins before credentials or transport are used',async()=>{
 let loads=0;for(const origin of ['http://named-sales.crm8.dynamics.com','https://named-sales.crm8.dynamics.com:8443','https://named-sales.crm8.dynamics.com.evil.test','https://leanova_sales.crm8.dynamics.com','https://user:password@named-sales.crm8.dynamics.com','https://named-sales.crm8.dynamics.com/other']){
  assert.throws(()=>new DataverseEnquiryConnector({config:{...config,organizationOrigin:origin},tokenProvider(){},transport(){}}),/INVALID_ORGANIZATION/);
  assert.throws(()=>createRestrictedFetchTransport({organizationOrigin:origin,fetchImpl(){throw Error('Must never fetch')}}),/INVALID_ORGANIZATION/);
  await assert.rejects(createFederatedTokenProvider({...identity,organizationOrigin:origin,sdkLoader:async()=>{loads++;}}),/INVALID_FEDERATION_CONFIGURATION/);
 }assert.equal(loads,0);
});
