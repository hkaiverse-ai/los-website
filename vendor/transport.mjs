import {ConnectorError,validDataverseHostname} from './connector.mjs';
// Explicit activation only. Tests inject a fetch double; imports and default construction never fetch.
export function createRestrictedFetchTransport({organizationOrigin,fetchImpl,allowNetwork=false}={}){
 let origin;try{origin=new URL(organizationOrigin);}catch{throw new ConnectorError('INVALID_ORGANIZATION');}
 if(origin.origin!==organizationOrigin||origin.protocol!=='https:'||origin.port||!validDataverseHostname(origin.hostname))throw new ConnectorError('INVALID_ORGANIZATION');
 if(fetchImpl===undefined){if(allowNetwork!==true)throw new ConnectorError('NETWORK_DISABLED');fetchImpl=globalThis.fetch;}
 if(typeof fetchImpl!=='function')throw new ConnectorError('INVALID_TRANSPORT');
 return async request=>{
  const url=new URL(request.url);
  if(url.origin!==organizationOrigin||!url.pathname.startsWith('/api/data/v9.2/')||url.username||url.password||url.hash||!['GET','POST'].includes(request.method))throw new ConnectorError('INVALID_TRANSPORT_DESTINATION');
  const response=await fetchImpl(url.href,{method:request.method,headers:request.headers,body:request.body,signal:request.signal,credentials:'omit',cache:'no-store',redirect:'error'});
  if(response.redirected)throw new ConnectorError('INVALID_RESPONSE');
  const headers=Object.fromEntries(response.headers.entries()),length=response.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>request.maxResponseBytes)){await response.body?.cancel();throw new ConnectorError('INVALID_RESPONSE');}
  if(!response.body)return{status:response.status,headers,body:''};
  const reader=response.body.getReader(),chunks=[];let size=0;
  try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>request.maxResponseBytes){await reader.cancel();throw new ConnectorError('INVALID_RESPONSE');}chunks.push(Buffer.from(part.value));}}finally{reader.releaseLock();}
  return{status:response.status,headers,body:Buffer.concat(chunks,size).toString('utf8')};
 };
}
