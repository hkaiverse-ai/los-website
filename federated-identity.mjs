import {validDataverseHostname} from './vendor/connector.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Official Azure Identity chain. No DefaultAzureCredential, CLI credential, browser session or secret fallback.
export async function createFederatedTokenProvider({enabled=false,trustVerified=false,billingTenantId,applicationHomeTenantId,companyTenantId,applicationClientId,managedIdentityClientId,organizationOrigin,sdkLoader=()=>import('@azure/identity')}={}){
 if(enabled!==true||trustVerified!==true)throw new Error('FEDERATION_NOT_VERIFIED');
 if([billingTenantId,applicationHomeTenantId,companyTenantId,applicationClientId,managedIdentityClientId].some(v=>!uuid.test(v??''))||billingTenantId.toLowerCase()!==applicationHomeTenantId.toLowerCase())throw new Error('INVALID_FEDERATION_CONFIGURATION');
 let url;try{url=new URL(organizationOrigin);}catch{throw new Error('INVALID_FEDERATION_CONFIGURATION');}
 if(url.origin!==organizationOrigin||url.protocol!=='https:'||url.port||!validDataverseHostname(url.hostname))throw new Error('INVALID_FEDERATION_CONFIGURATION');
 const {ManagedIdentityCredential,ClientAssertionCredential}=await sdkLoader();
 const managed=new ManagedIdentityCredential({clientId:managedIdentityClientId,retryOptions:{maxRetries:0}});
 const credential=new ClientAssertionCredential(companyTenantId,applicationClientId,async()=>{const assertion=await managed.getToken('api://AzureADTokenExchange/.default');if(!assertion?.token)throw new Error('MANAGED_ASSERTION_UNAVAILABLE');return assertion.token;},{retryOptions:{maxRetries:0}});
 const scope=organizationOrigin+'/.default';
 return async({scope:requested,signal}={})=>{if(requested!==scope||signal?.aborted)throw new Error('TOKEN_SCOPE_REFUSED');const access=await credential.getToken(scope,{abortSignal:signal});if(!access?.token)throw new Error('APPLICATION_TOKEN_UNAVAILABLE');return{token:access.token,expiresOnTimestamp:access.expiresOnTimestamp};};
}
