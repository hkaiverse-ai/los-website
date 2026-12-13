import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,copyFile,rm,realpath} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {buildPublic} from '../scripts/build-public.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const manifest=JSON.parse(await readFile(root+'public-manifest.json','utf8'));
const lines=(await readFile(root+'.dockerignore','utf8')).trim().split(/\r?\n/);
// This repository deliberately uses a literal allowlist, not arbitrary globbing.
// Refuse unsupported syntax rather than guessing Docker pattern semantics.
assert.equal(lines[0],'**');
for(const line of lines.slice(1))assert.match(line,/^![A-Za-z0-9._/-]+$/);
function included(name,rules=lines){let allowed=false;for(const rule of rules.slice(1)){const p=rule.slice(1);if(name===p||p.endsWith('/')&&name.startsWith(p))allowed=true;}return allowed;}
async function filteredBuild(rules){const temp=await mkdtemp(path.join(await realpath(os.tmpdir()),'leanova-docker-public-'));try{const files=['public-manifest.json',...Object.keys(manifest)].filter(n=>included(n,rules));for(const name of files){await mkdir(path.dirname(path.join(temp,name)),{recursive:true});await copyFile(path.join(root,name),path.join(temp,name));}return await buildPublic(temp,temp+'/.public-runtime');}finally{await rm(temp,{recursive:true,force:true})}}
test('actual public builder accepts every exact reviewed asset from the literal Docker allowlist',async()=>{const result=await filteredBuild(lines);assert.equal(result.files,Object.keys(manifest).length);for(const name of ['.env','connection.json','secrets.json','tests/enquiry-route.test.mjs','node_modules/example.js','.git/config'])assert.equal(included(name),false,name);});
test('removing only the new routing allowance reproduces the native build refusal',async()=>{assert(lines.includes('!enquiry-route.js'));await assert.rejects(filteredBuild(lines.filter(n=>n!=='!enquiry-route.js')),/ENOENT/);});

test('removing the reviewed organic attribution script refuses the container public build',async()=>{assert(lines.includes('!organic-post.js'));await assert.rejects(filteredBuild(lines.filter(n=>n!=='!organic-post.js')),/ENOENT/);});
