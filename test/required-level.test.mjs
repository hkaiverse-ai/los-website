import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {verifyV2Metadata} from '../vendor/schema-v2.mjs';
import {config,metadata,origin} from './fixture.mjs';

// Minimized native admin schema response: no CRM record/customer values.
// companyname is officially Recommended; the other four rows are retained.
const native=JSON.parse(await readFile(new URL('./fixtures/lead-required-level.native.json',import.meta.url)));
const names={l_name:'lastname',l_topic:'subject',l_email:'emailaddress1',l_company:'companyname',l_phone:'telephone1',l_description:'description'};
const actual=structuredClone(config);actual.lead={...actual.lead,logicalName:'lead',entitySet:'leads',idField:'leadid',fields:Object.fromEntries(Object.entries(config.lead.fields).map(([k,v])=>[k,names[v]]))};
function reader(mutate=()=>{}){
 return async(method,path)=>{
  assert.equal(method,'GET');let data;
  if(path.startsWith("EntityDefinitions(LogicalName='lead')/Attributes/Microsoft.Dynamics.CRM.StringAttributeMetadata")){
   data=structuredClone(native);mutate(data.value.find(r=>r.LogicalName==='companyname'));
  }else{
   let synthetic=path.replace("LogicalName='lead'","LogicalName='verified_lead'");
   for(const [fixtureName,actualName]of Object.entries(names))synthetic=synthetic.replaceAll(`'${actualName}'`,`'${fixtureName}'`);
   data=metadata(origin+'/api/data/v9.2/'+synthetic);
   if(path.startsWith("EntityDefinitions(LogicalName='lead')")){
    if(data.value)for(const row of data.value)row.LogicalName=names[row.LogicalName];
    else data={LogicalName:'lead',EntitySetName:'leads',PrimaryIdAttribute:'leadid'};
   }
  }
  return{status:200,headers:{'content-type':'application/json'},body:JSON.stringify(data)};
 };
}
test('captured native Recommended metadata reproduces prior failure and passes official enum fix',async()=>{
 const source=await readFile(new URL('../vendor/schema-v2.mjs',import.meta.url),'utf8');
 const fixed="['None','ApplicationRequired','SystemRequired','Recommended']";
 assert.equal(source.split(fixed).length,2);
 // Reconstruct the exact prior single-line guard, keeping all other checks.
 const previous=source.replace(fixed,"['None','ApplicationRequired','SystemRequired']").replace("'./connector.mjs'",JSON.stringify(new URL('../vendor/connector.mjs',import.meta.url).href));
 const old=await import('data:text/javascript;base64,'+Buffer.from(previous).toString('base64'));
 await assert.rejects(old.verifyV2Metadata(actual,reader()),{code:'SCHEMA_V2_NOT_VERIFIED'});
 const proof=await verifyV2Metadata(actual,reader());assert.equal(proof.requests,12);
 assert.equal(native.value.find(r=>r.LogicalName==='companyname').RequiredLevel.Value,'Recommended');
});
for(const value of ['Unknown','recommended','',null,3,{},undefined])test('unknown/nonstring/missing required-level '+String(value)+' still refused',async()=>{
 await assert.rejects(verifyV2Metadata(actual,reader(row=>{if(value===undefined)delete row.RequiredLevel;else row.RequiredLevel={Value:value};})),{code:'SCHEMA_V2_NOT_VERIFIED'});
});
for(const value of ['None','ApplicationRequired','SystemRequired','Recommended'])test('official enum '+value+' accepted',async()=>{await verifyV2Metadata(actual,reader(row=>{row.RequiredLevel={Value:value};}));});
for(const [name,mutate]of [['not-creatable',r=>{r.IsValidForCreate=false;}],['wrong-type',r=>{r.AttributeType='Memo';}],['short-length',r=>{r.MaxLength=99;}],['missing-required-column',r=>{r.LogicalName='other';}]])test('Recommended does not bypass '+name,async()=>{await assert.rejects(verifyV2Metadata(actual,reader(mutate)),{code:'SCHEMA_V2_NOT_VERIFIED'});});
