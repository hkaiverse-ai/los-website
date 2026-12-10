import {createPublicServer} from '../public-server.mjs';
import http from 'node:http';
export const origin='https://org45012d7e.crm8.dynamics.com';
export const userId='aeab0277-7996-446d-87f0-f14892d859f6',organizationId='92a7e75f-cced-478c-bbfa-f40d73f62fcb';
export const config={storageSchema:'leanova.receipt.v2',metadataVerified:true,organizationOrigin:origin,namespaceId:'e202dc75-f875-4073-a591-65593f6c35dd',followupMinutes:120,owner:{entitySet:'verified_owners',id:userId,verifiedActive:true},receipt:{logicalName:'verified_receipt',entitySet:'verified_receipts',idField:'verified_receiptid',fields:{name:'r_name',requestId:'r_request',payloadSha256:'r_digest',leadId:'r_lead',taskId:'r_task',ownerId:'r_owner',acceptedAt:'r_accepted',dueAt:'r_due',schema:'r_schema',storageSchema:'r_storage_schema',projectionPolicy:'r_projection',payloadLength:'r_length',fullPayloadJson:'r_full_payload'}},lead:{logicalName:'verified_lead',entitySet:'verified_leads',idField:'verified_leadid',ownerNavigation:'verified_lead_owner',fields:{name:'l_name',topic:'l_topic',email:'l_email',company:'l_company',phone:'l_phone',description:'l_description'}},task:{logicalName:'verified_task',entitySet:'verified_tasks',idField:'verified_taskid',ownerNavigation:'verified_task_owner',regardingLeadNavigation:'verified_regarding_lead',fields:{subject:'t_subject',description:'t_description',dueAt:'t_due'}}};
export const body={type:'project',name:'Synthetic HTTP QA',email:'synthetic@example.test',org:'Synthetic Co',message:'No actual lead or email. Synthetic fixture.',services:['CRM systems & integrations']};
export const requestId='189642b0-d22a-4af1-89a5-675a67df7b08';
const json=(status,data)=>({status,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
export function model(){
 const rows=new Map(),calls=[];let now=1796860000000,postGate=null,postFault=false,whoMismatch=false,projectionFault=false;
 const transport=async request=>{calls.push(request);if(request.url.includes('/EntityDefinitions('))return json(200,metadata(request.url));if(request.url.endsWith('/WhoAmI'))return json(200,{UserId:whoMismatch?organizationId:userId,OrganizationId:organizationId});if(request.url.includes('$top=0'))return projectionFault?json(403,{error:'Synthetic sensitive upstream error'}):json(200,{value:[]});
  if(request.method==='GET'){const id=/\(([a-f0-9-]+)\)/.exec(request.url)[1];return rows.has(id)?json(200,rows.get(id)):json(404,{});}
  if(postGate)await postGate;
  if(postFault)throw new Error('Synthetic sensitive token/error that must never reach public response');
  const operations=[...request.body.matchAll(/PATCH \/api\/data\/v9\.2\/([A-Za-z_]+)\(([a-f0-9-]+)\) HTTP\/1\.1\r\nContent-Type: application\/json\r\nIf-None-Match: \*\r\n\r\n([^\r]+)\r\n/g)].map(m=>({set:m[1],id:m[2],value:JSON.parse(m[3])}));
  if(operations.length!==3)throw Error('Fixture expected one changeset of exactly3');
  if(operations.some(op=>rows.has(op.id)))return json(412,{});
  // Metadata-enforcing atomic mock: reject all operations before inserting any.
  const lead=operations.find(op=>op.set===config.lead.entitySet).value;const task=operations.find(op=>op.set===config.task.entitySet).value;const receipt=operations.find(op=>op.set===config.receipt.entitySet).value;
  const limits={l_name:50,l_topic:300,l_email:100,l_company:100,l_phone:50,l_description:2000};
  if(Object.entries(limits).some(([key,max])=>typeof lead[key]!=='string'||lead[key].length>max)||task.t_subject.length>200||task.t_description.length>2000||typeof receipt.r_full_payload!=='string'||receipt.r_full_payload.length>65536||receipt.r_length!==receipt.r_full_payload.length||receipt.r_storage_schema!=='leanova.receipt.v2')return json(400,{error:{code:'SYNTHETIC_METADATA_CONSTRAINT'}});
  // Same event-loop turn inserts all3, or none on primary-key conflict.
  for(const op of operations){const fields=Object.values(config).find(c=>c?.entitySet===op.set);rows.set(op.id,{...op.value,[fields.idField]:op.id});}
  return{status:200,headers:{'Content-Type':'text/plain'},body:'Deliberately not a trusted batch acknowledgement; committed receipt must reconcile.'};
 };
 return{rows,calls,get operationalCalls(){return calls.filter(c=>!c.url.includes('/EntityDefinitions('));},get metadataCalls(){return calls.filter(c=>c.url.includes('/EntityDefinitions('));},transport,advance(ms){now+=ms;},set gate(value){postGate=value;},set fault(value){postFault=value;},set mismatch(value){whoMismatch=value;},set projectionFault(value){projectionFault=value;},connection(overrides={}){return{enabled:true,config,expectedApplicationUserId:userId,expectedOrganizationId:organizationId,tokenProvider:async()=>({token:'synthetic-only',expiresOnTimestamp:now+3600000}),transport,timeoutMs:30,...overrides};},now:()=>now};
}
export async function server(m,{enabled=true,root,connection={}}={}){const s=createPublicServer({root,contactNow:m.now,directConnection:m.connection({enabled,...connection})});await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));return{server:s,port:s.address().port,async close(){s.closeAllConnections();await new Promise(resolve=>s.close(resolve));}};}
export async function request(s,{method='GET',path='/api/enquiries/status',host='leanovaopexsolutions.com',originHeader='https://leanovaopexsolutions.com',value,id=requestId,headers={}}={}){return new Promise((resolve,reject)=>{const text=typeof value==='string'?value:value===undefined?undefined:JSON.stringify(value);const req=http.request({host:'127.0.0.1',port:s.port,path,method,headers:{Host:host,Origin:originHeader,'X-Request-ID':id,...(text!==undefined?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(text)}:{}),...headers}},res=>{const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>{const text=Buffer.concat(chunks).toString();let json;try{json=JSON.parse(text);}catch{}resolve({status:res.statusCode,headers:res.headers,text,json});});});req.on('error',reject);req.end(text);});}

// Independent typed fixture: description is Memo in Dataverse, never inferred from
// the verifier's requested cast or LEAD_LIMITS. No organization/schema mutation.
export function metadata(url){
 const logical=/EntityDefinitions\(LogicalName='([^']+)'\)/.exec(url)?.[1];const group=['receipt','lead','task'].find(key=>config[key].logicalName===logical);if(!group)throw Error('Unknown synthetic metadata table');const table=config[group];
 if(!url.includes('/Attributes/'))return {LogicalName:logical,EntitySetName:table.entitySet,PrimaryIdAttribute:table.idField};
 const type=/Microsoft\.Dynamics\.CRM\.(String|Memo|Integer|DateTime)AttributeMetadata/.exec(url)[1];const filter=decodeURIComponent(new URL(url).searchParams.get('$filter'));const names=[...filter.matchAll(/LogicalName eq '([^']+)'/g)].map(m=>m[1]);
 const max={r_name:100,r_request:36,r_digest:64,r_lead:36,r_task:36,r_owner:36,r_schema:40,r_storage_schema:40,r_projection:40,r_full_payload:65536,l_name:50,l_topic:300,l_email:100,l_company:100,l_phone:50,l_description:2000,t_subject:200,t_description:2000};
 const actualTypes={r_name:'String',r_request:'String',r_digest:'String',r_lead:'String',r_task:'String',r_owner:'String',r_schema:'String',r_storage_schema:'String',r_projection:'String',r_full_payload:'Memo',r_length:'Integer',r_accepted:'DateTime',r_due:'DateTime',l_name:'String',l_topic:'String',l_email:'String',l_company:'String',l_phone:'String',l_description:'Memo',t_subject:'String',t_description:'Memo',t_due:'DateTime'};
 return {value:names.filter(name=>actualTypes[name]===type).map(name=>({LogicalName:name,AttributeType:actualTypes[name],IsValidForCreate:true,RequiredLevel:{Value:'None'},...(type==='String'||type==='Memo'?{MaxLength:max[name]}:type==='Integer'?{MinValue:1,MaxValue:65536}:{DateTimeBehavior:{Value:'UserLocal'},Format:'DateAndTime'})}))};
}
