import {fileURLToPath} from 'node:url';
import {verifyPublic} from './scripts/verify-public.mjs';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {createPublicServer,trustProxyHopsFromEnv} from './public-server.mjs';
import {createRestrictedFetchTransport} from './vendor/transport.mjs';
import {createFederatedTokenProvider} from './federated-identity.mjs';
import {leadDraftSinkFromEnv} from './lead-draft-sink.mjs';
import {enquiryEmailSinkFromEnv} from './enquiry-email-sink.mjs';
import {createSignIn} from './signin.mjs';
const publicRoot=fileURLToPath(new URL('./.public-runtime/',import.meta.url));
await verifyPublic(publicRoot);
// The file contains reviewed metadata/IDs, not browser input or credentials. Mount it outside public/.
async function connection(){
 if(process.env.DIRECT_DYNAMICS_ENABLED!=='true')return{};
 const file=path.resolve(process.env.DYNAMICS_CONNECTION_FILE||'');
 const root=path.resolve(publicRoot);
 if(file===root||file.startsWith(root+path.sep))throw new Error('PRIVATE_CONFIGURATION_REQUIRED');
 const cfg=JSON.parse(await readFile(file,'utf8'));
 const tokenProvider=await createFederatedTokenProvider({...cfg.identity,organizationOrigin:cfg.metadata?.organizationOrigin,enabled:true});
 return{enabled:true,config:cfg.metadata,expectedApplicationUserId:cfg.expectedApplicationUserId,expectedOrganizationId:cfg.expectedOrganizationId,tokenProvider,transport:createRestrictedFetchTransport({organizationOrigin:cfg.metadata.organizationOrigin,allowNetwork:true})};
}
let directConnection={};try{directConnection=await connection();}catch{console.warn('Direct enquiry connection is not ready; online submission remains unavailable.');}
// Optional email to the Leanova inbox (off by default). One destination per enquiry: Dynamics, else email, else draft files.
const emailWanted=process.env.ENQUIRY_EMAIL_ENABLED==='true',dynamicsWanted=directConnection.enabled===true||process.env.DIRECT_DYNAMICS_ENABLED==='true';
if(emailWanted&&dynamicsWanted)console.warn('Enquiry email ignored because the Dynamics connector is enabled.');
else if(emailWanted){try{directConnection={draftSink:enquiryEmailSinkFromEnv(process.env)};console.log('Website enquiries go to the Leanova inbox.');}catch{console.warn('Enquiry email settings are not usable; online submission remains unavailable.');}}
// Optional local lead-draft files (off by default). Ignored while Dynamics or email is enabled.
if(!emailWanted&&!dynamicsWanted){try{const draftSink=leadDraftSinkFromEnv(process.env,{publicRoot});if(draftSink)directConnection={draftSink};}catch{console.warn('Lead draft directory is not usable; online submission remains unavailable.');}}
else if(process.env.LEAD_DRAFT_SINK_ENABLED==='true')console.warn('Lead draft sink ignored because '+(dynamicsWanted?'the Dynamics connector':'enquiry email')+' is enabled.');
// Optional Google / Microsoft sign-in (off unless SIGNIN_ENABLED=true with provider settings).
const signIn=createSignIn();if(signIn)console.log('Website sign-in is on.');
// Off by default: rate limits key on the socket peer unless ENQUIRY_TRUST_PROXY_HOPS names the trusted proxy count.
const trustProxyHops=trustProxyHopsFromEnv(process.env);
let server;try{server=createPublicServer({root:publicRoot,trustProxyHops,hosts:(process.env.PUBLIC_HOSTS||'').split(',').map(v=>v.trim()).filter(Boolean),directConnection,signIn});}catch{console.warn('Direct enquiry metadata is not ready; online submission remains unavailable.');server=createPublicServer({root:publicRoot,trustProxyHops,hosts:(process.env.PUBLIC_HOSTS||'').split(',').map(v=>v.trim()).filter(Boolean),signIn});}
server.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('Leanova website gateway listening.'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
