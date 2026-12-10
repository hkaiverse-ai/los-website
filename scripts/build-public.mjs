import {readFile,mkdir,mkdtemp,lstat,rm,rename,copyFile,realpath} from 'node:fs/promises';import {createHash} from 'node:crypto';import path from 'node:path';import {fileURLToPath} from 'node:url';import {verifyPublic} from './verify-public.mjs';
const defaultSource=fileURLToPath(new URL('../',import.meta.url));
export async function buildPublic(source=defaultSource,destination=path.join(source,'.public-runtime'),manifestFile=path.join(source,'public-manifest.json')){
 const root=await realpath(source);const target=path.resolve(destination);if(!['.public-runtime','public'].includes(path.basename(target))||target===root||root.startsWith(target+path.sep))throw Error('PUBLIC_OUTPUT_REFUSED');
 const manifest=JSON.parse(await readFile(manifestFile,'utf8'));const names=Object.keys(manifest);if(!names.length)throw Error('PUBLIC_MANIFEST_EMPTY');
 for(const name of names){if(name.startsWith('/')||name.split('/').some(x=>!x||x==='.'||x==='..'||x.startsWith('.'))||!/^([a-f0-9]{64})$/.test(manifest[name]))throw Error('PUBLIC_SOURCE_REFUSED');const file=path.join(root,name);if(await realpath(file)!==file)throw Error('PUBLIC_SOURCE_SYMLINK_REFUSED');if(!(await lstat(file)).isFile()||createHash('sha256').update(await readFile(file)).digest('hex')!==manifest[name])throw Error('PUBLIC_SOURCE_CHANGED');}
 await mkdir(path.dirname(target),{recursive:true});try{if((await lstat(target)).isSymbolicLink())throw Error('PUBLIC_OUTPUT_SYMLINK_REFUSED')}catch(error){if(error.code!=='ENOENT')throw error}
 const staging=await mkdtemp(path.join(path.dirname(target),'.leanova-public-'));
 try{for(const name of names){const to=path.join(staging,name);await mkdir(path.dirname(to),{recursive:true});await copyFile(path.join(root,name),to)}await verifyPublic(staging,manifestFile);await rm(target,{recursive:true,force:true});await rename(staging,target);return{root:target,files:names.length};}catch(error){await rm(staging,{recursive:true,force:true});throw error}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{console.log(JSON.stringify(await buildPublic()))}catch{console.error('Reviewed root assets could not be built.');process.exitCode=1}}
