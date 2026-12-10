import {readFile,readdir,lstat,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';import path from 'node:path';import {fileURLToPath} from 'node:url';
export async function verifyPublic(root=fileURLToPath(new URL('../.public-runtime/',import.meta.url)),manifestFile=fileURLToPath(new URL('../public-manifest.json',import.meta.url))){
 const manifest=JSON.parse(await readFile(manifestFile,'utf8'));const absolute=path.resolve(root);if(await realpath(absolute)!==absolute)throw Error('PUBLIC_ROOT_NOT_CANONICAL');
 const found=[];async function walk(directory,prefix=''){for(const name of await readdir(directory)){if(name.startsWith('.'))throw Error('UNREVIEWED_PUBLIC_FILE');const relative=prefix+name,full=path.join(directory,name),info=await lstat(full);if(info.isSymbolicLink())throw Error('PUBLIC_SYMLINK_REFUSED');if(info.isDirectory())await walk(full,relative+'/');else if(info.isFile())found.push(relative);else throw Error('PUBLIC_ENTRY_REFUSED');}}await walk(absolute);
 if(JSON.stringify(found.sort())!==JSON.stringify(Object.keys(manifest).sort()))throw Error('PUBLIC_MANIFEST_MISMATCH');
 for(const name of found){if(!/^[a-f0-9]{64}$/.test(manifest[name])||createHash('sha256').update(await readFile(path.join(absolute,name))).digest('hex')!==manifest[name])throw Error('PUBLIC_ASSET_CHANGED');}
 return {root:absolute,files:found.length};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{console.log(JSON.stringify(await verifyPublic()))}catch{console.error('Reviewed public assets could not be verified.');process.exitCode=1}}
