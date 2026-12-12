import {DataverseEnquiryConnector,ConnectorError,createEnquiryOperation} from './vendor/connector.mjs';
// Dataverse identities are GUIDs, not restricted RFC UUID versions.
const guid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)&&value!=='00000000-0000-0000-0000-000000000000';
function json(response){if(response.status!==200||!/^application\/json(?:;|$)/i.test(response.headers['content-type']??''))throw new ConnectorError('PREFLIGHT_FAILED');try{return JSON.parse(response.body);}catch{throw new ConnectorError('PREFLIGHT_FAILED');}}
export function createDirectService({enabled=false,config,expectedApplicationUserId,expectedOrganizationId,tokenProvider,transport,now=Date.now,cacheMs=60000,timeoutMs=10000,draftSink=null}={}){
 // The optional local lead-draft sink is used only while the Dynamics connector is off: one destination per enquiry.
 if(enabled!==true&&draftSink)return{available:()=>draftSink.available(),accept:(envelope,options)=>draftSink.accept(envelope,options)};
 if(!Number.isInteger(cacheMs)||cacheMs<1000||cacheMs>300000)throw new ConnectorError('INVALID_READINESS_CACHE');
 let connector=null;
 if(enabled===true){if(!guid(expectedApplicationUserId)||!guid(expectedOrganizationId))throw new ConnectorError('PREFLIGHT_IDENTITY_REQUIRED');connector=new DataverseEnquiryConnector({config,tokenProvider,transport,now,timeoutMs});}
 let cached=null,inflight=null;
 async function check(){
  if(!connector)return false;
  if(cached&&cached.until>now())return cached.available;
  if(inflight)return inflight;
  inflight=(async()=>{
   let available=false;
   try{
    const who=json(await connector.request('GET','WhoAmI'));
    if(who.UserId?.toLowerCase()!==expectedApplicationUserId.toLowerCase()||who.OrganizationId?.toLowerCase()!==expectedOrganizationId.toLowerCase())throw new ConnectorError('PREFLIGHT_IDENTITY_MISMATCH');
    await connector.verifyMetadata();
    const m=connector.config.receipt;
    // A contradictory ID filter probes read access without selecting any row.
    const filter=encodeURIComponent(`${m.idField} eq 00000000-0000-0000-0000-000000000000 and ${m.idField} ne 00000000-0000-0000-0000-000000000000`);
    const projection=json(await connector.request('GET',`${m.entitySet}?$select=${m.idField}&$filter=${filter}&$top=1`));
    if(!projection||!Array.isArray(projection.value)||projection.value.length!==0)throw new ConnectorError('PREFLIGHT_PROJECTION_INVALID');
    available=true;
   }catch{/* Public readiness reveals only availability, never identities or raw errors. */}
   cached={available,until:now()+cacheMs};return available;
  })().finally(()=>{inflight=null;});
  return inflight;
 }
 return{
  async available(){return check();},
  async accept(envelope,{signal}={}){
   const operation=createEnquiryOperation({signal});
   try{
    if(operation.signal.aborted||operation.remaining()<=0)throw new ConnectorError('CONTACT_UNAVAILABLE',{retryable:true});
    if(!await check()||operation.signal.aborted||operation.remaining()<=0)throw new ConnectorError('CONTACT_UNAVAILABLE',{retryable:true});
    try{return await connector.accept(envelope,operation);}catch(error){if(error.code!=='REQUEST_ID_CONFLICT'&&!operation.signal.aborted&&operation.remaining()>0){cached={available:false,until:now()+cacheMs};}throw error;}
   }finally{operation.close();}
  }
 };
}
