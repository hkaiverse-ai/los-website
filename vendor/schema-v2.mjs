// Metadata-only schema proof. No customer rows, credentials or schema mutations.
import {ConnectorError} from './connector.mjs';
export const STORAGE_SCHEMA='leanova.receipt.v2';
export const PROJECTION_POLICY='lead-summary/v2';
export const PAYLOAD_LIMIT=65536;
export const LEAD_LIMITS=Object.freeze({name:50,topic:300,email:100,company:100,phone:50,description:2000});
const fail=()=>{throw new ConnectorError('SCHEMA_V2_NOT_VERIFIED');};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const identifier=v=>typeof v==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,100}$/.test(v);
const fields={receipt:{String:{name:44,requestId:36,payloadSha256:64,leadId:36,taskId:36,ownerId:36,schema:18,storageSchema:STORAGE_SCHEMA.length,projectionPolicy:PROJECTION_POLICY.length},Memo:{fullPayloadJson:PAYLOAD_LIMIT},Integer:{payloadLength:PAYLOAD_LIMIT},DateTime:{acceptedAt:0,dueAt:0}},lead:{String:{name:LEAD_LIMITS.name,topic:LEAD_LIMITS.topic,email:LEAD_LIMITS.email,company:LEAD_LIMITS.company,phone:LEAD_LIMITS.phone},Memo:{description:LEAD_LIMITS.description}},task:{String:{subject:'Follow up website enquiry'.length},Memo:{description:2000},DateTime:{dueAt:0}}};
export function validateV2Config(c){
 if(c.storageSchema!==STORAGE_SCHEMA)fail();
 for(const group of Object.keys(fields)){
  if(!identifier(c[group].logicalName))fail();
  const expected=Object.values(fields[group]).flatMap(keys=>Object.keys(keys)).sort();
  if(JSON.stringify(Object.keys(c[group].fields).sort())!==JSON.stringify(expected))fail();
  for(const keys of Object.values(fields[group]))for(const key of Object.keys(keys))if(!identifier(c[group].fields[key]))fail();
 }
}
function decode(response){
 if(response.status!==200||!/^application\/json(?:;|$)/i.test(response.headers['content-type']??''))fail();
 try{return JSON.parse(response.body);}catch{fail();}
}
export async function verifyV2Metadata(c,request){
 validateV2Config(c);
 const jobs=[];
 for(const[group,types]of Object.entries(fields)){
  const table=c[group];const base=`EntityDefinitions(LogicalName='${table.logicalName}')`;
  jobs.push(async()=>{const row=decode(await request('GET',base+'?$select=LogicalName,EntitySetName,PrimaryIdAttribute'));if(!object(row)||row.LogicalName!==table.logicalName||row.EntitySetName!==table.entitySet||row.PrimaryIdAttribute!==table.idField)fail();});
  for(const[type,keys]of Object.entries(types))jobs.push(async()=>{
   const names=Object.keys(keys).map(key=>table.fields[key]);
   const select=['LogicalName','AttributeType','IsValidForCreate','RequiredLevel',...(type==='String'||type==='Memo'?['MaxLength']:type==='Integer'?['MinValue','MaxValue']:['DateTimeBehavior','Format'])].join(',');
   const filter=encodeURIComponent(names.map(name=>`LogicalName eq '${name}'`).join(' or '));
   const response=decode(await request('GET',base+`/Attributes/Microsoft.Dynamics.CRM.${type}AttributeMetadata?$select=${select}&$filter=${filter}`));
   if(!object(response)||!Array.isArray(response.value)||response.value.length!==names.length)fail();
   const seen=new Set();
   for(const row of response.value){
    if(!object(row)||!names.includes(row.LogicalName)||seen.has(row.LogicalName)||row.AttributeType!==type||row.IsValidForCreate!==true||!['None','ApplicationRequired','SystemRequired','Recommended'].includes(row.RequiredLevel?.Value))fail();seen.add(row.LogicalName);
    const key=Object.keys(keys).find(key=>table.fields[key]===row.LogicalName),minimum=keys[key];
    if(type==='String'||type==='Memo'){if(!Number.isSafeInteger(row.MaxLength)||row.MaxLength<minimum||row.MaxLength>1048576)fail();}
    else if(type==='Integer'){if(!Number.isSafeInteger(row.MinValue)||!Number.isSafeInteger(row.MaxValue)||row.MinValue>1||row.MaxValue<PAYLOAD_LIMIT)fail();}
    else if(row.DateTimeBehavior?.Value!=='UserLocal'||row.Format!=='DateAndTime')fail();
   }
  });
 }
 // At most four in flight; caller provides a shared overall deadline.
 let index=0,failed=false,firstError;
 await Promise.allSettled(Array.from({length:Math.min(4,jobs.length)},async()=>{while(!failed&&index<jobs.length){const job=jobs[index++];try{await job();}catch(error){if(!failed){failed=true;firstError=error;}throw error;}}}));
 if(failed)throw firstError;
 return {storageSchema:STORAGE_SCHEMA,projectionPolicy:PROJECTION_POLICY,requests:jobs.length};
}
export function acceptedPayload(input){
 const canonical=v=>Array.isArray(v)?v.map(canonical):object(v)?Object.fromEntries(Object.keys(v).sort().map(key=>[key,canonical(v[key])])):v;
 const text=JSON.stringify(canonical(input));
 if(text.length>PAYLOAD_LIMIT||Buffer.byteLength(text)>PAYLOAD_LIMIT)throw new ConnectorError('ENQUIRY_STORAGE_LIMIT');
 return text;
}
function prefix(text,size){let out='';for(const symbol of text){if(out.length+symbol.length>size)break;out+=symbol;}return out;}
function display(text,limit){const marker=' [see full enquiry]';return text.length<=limit?text:prefix(text,limit-marker.length)+marker;}
export function projection(input,ids,c){
 const e=input.enquiry;
 if([...Object.values(e).filter(value=>typeof value==='string'),...e.services].some(value=>!value.isWellFormed()))throw new ConnectorError('INVALID_ENQUIRY');
 if(e.email.length>100)throw new ConnectorError('EMAIL_TOO_LONG');
 const target=new URL('/main.aspx',c.organizationOrigin);
 if(c.receipt.appId)target.searchParams.set('appid',c.receipt.appId);
 target.searchParams.set('pagetype','entityrecord');target.searchParams.set('etn',c.receipt.logicalName);target.searchParams.set('id',ids.receipt);
 // Documented nested formid; URLSearchParams encodes exactly one outer layer.
 if(c.receipt.formId)target.searchParams.set('extraqs','formid='+c.receipt.formId);
 const link=target.href;
 const suffix='\n\nSummary only. Full enquiry: '+link;
 // Do not clip the approved post hint out of the salesperson's summary when
 // the free-form enquiry is long. The immutable receipt always has the full Page.
 const tagged=(e.source==='instagram'&&/(?:[?&])social_ref=ig-20\d{6}-\d{2}$/.test(e.page))||
   (e.source==='facebook'&&/(?:[?&])social_ref=fb-20\d{6}-\d{2}$/.test(e.page));
 const attribution=tagged?['Source: '+e.source,'Page: '+e.page]:[];
 const summary=[...attribution,e.message,'Services: '+e.services.join(', '),'Enquiry type: '+e.type,'Country: '+e.country,...(tagged?[]:['Source: '+e.source,'Page: '+e.page]),'Timeline: '+e.timeline,'Business size: '+e.size].join('\n');
 return {lead:{name:display(e.name,50),topic:'Website enquiry '+input.requestId,email:e.email,company:display(e.org,100),phone:e.phone,description:prefix(summary,2000-suffix.length)+suffix},task:{subject:'Follow up website enquiry',description:'Review the complete enquiry and contact the prospect using their provided details.\nFull enquiry: '+link}};
}
