import http from 'node:http';
import {createReadStream} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DEFAULT_HOSTS=['leanovaopexsolutions.com','www.leanovaopexsolutions.com','sales.leanovaopexsolutions.com','inventory.leanovaopexsolutions.com','store.leanovaopexsolutions.com'];
const LANDINGS={'sales.leanovaopexsolutions.com':'sales.html','inventory.leanovaopexsolutions.com':'inventory.html','store.leanovaopexsolutions.com':'store.html'};
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.pdf':'application/pdf'};
const ASSET_EXT=new Set(Object.keys(MIME).filter(e=>!['.html','.js','.css','.txt','.xml'].includes(e)));
const STATIC_EXT=new Set(['.html','.js','.css']);
function normalHost(header){if(typeof header!=='string'||!header||/[\s,/@\\]/.test(header))return null;let host=header.toLowerCase().replace(/:\d+$/,'').replace(/\.$/,'');return /^[a-z0-9.-]+$/.test(host)?host:null;}
function allowedFile(relative){const parts=relative.split('/');if(parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.')))return false;const ext=path.extname(relative).toLowerCase();if(parts.length===1)return STATIC_EXT.has(ext)||['robots.txt','sitemap.xml'].includes(relative);if(!['assets','img','media','fonts'].includes(parts[0]))return false;return ASSET_EXT.has(ext)||['.css','.js'].includes(ext);}
function reply(res,status,message,head=false){const text=message+'\n';res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Content-Length':Buffer.byteLength(text),'Cache-Control':'no-store'});res.end(head?undefined:text);}
/** Static website only: no application sessions, authentication routes, or mutation endpoints. */
export function createPublicServer({root=path.dirname(fileURLToPath(import.meta.url)),hosts=[]}={}){
 const allowed=new Set([...DEFAULT_HOSTS,...hosts].map(normalHost).filter(Boolean));const base=path.resolve(root);
 return http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','SAMEORIGIN');
  const head=req.method==='HEAD';if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');reply(res,405,'Method not allowed');return;}
  const raw=(req.url||'/').split('?')[0];
  // Health probes carry platform-specific Host values; this endpoint exposes no site or state.
  if(raw==='/healthz'){reply(res,200,'ok',head);return;}
  const host=normalHost(req.headers.host);if(!host||!allowed.has(host)){reply(res,400,'Unknown host',head);return;}
  let decoded;try{decoded=decodeURIComponent(raw);}catch{reply(res,400,'Invalid path',head);return;}
  if(!decoded.startsWith('/')||/[\\\0]/.test(decoded)||decoded.includes('%')||decoded.split('/').some(s=>s==='.'||s==='..'||s.startsWith('.'))){reply(res,400,'Invalid path',head);return;}
  let relative=decoded==='/'?(LANDINGS[host]||'index.html'):decoded.slice(1);
  if(!allowedFile(relative)){reply(res,404,'Not found',head);return;}
  const full=path.resolve(base,relative);if(!full.startsWith(base+path.sep)){reply(res,404,'Not found',head);return;}
  let info;try{const real=await realpath(full);if(!real.startsWith(base+path.sep)){reply(res,404,'Not found',head);return;}info=await stat(real);if(!info.isFile()){reply(res,404,'Not found',head);return;}}catch{reply(res,404,'Not found',head);return;}
  const ext=path.extname(relative).toLowerCase();const etag=`W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
  res.setHeader('Content-Type',MIME[ext]||'application/octet-stream');res.setHeader('ETag',etag);res.setHeader('Cache-Control',ext==='.html'?'no-cache, max-age=0, must-revalidate':'public, max-age=300');res.setHeader('Accept-Ranges','bytes');
  if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return;}
  let start=0,end=info.size-1,status=200;const range=req.headers.range;
  if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match||(!match[1]&&!match[2])){res.setHeader('Content-Range',`bytes */${info.size}`);reply(res,416,'Invalid range',head);return;}if(match[1]){start=Number(match[1]);end=match[2]?Number(match[2]):end;}else{start=Math.max(0,info.size-Number(match[2]));}if(start>=info.size||start>end||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)){res.setHeader('Content-Range',`bytes */${info.size}`);reply(res,416,'Invalid range',head);return;}end=Math.min(end,info.size-1);status=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${info.size}`);}
  res.setHeader('Content-Length',end-start+1);res.writeHead(status);if(head){res.end();return;}const stream=createReadStream(full,{start,end});stream.on('error',()=>res.destroy());stream.pipe(res);
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||8080);const hosts=(process.env.PUBLIC_HOSTS||'').split(',').map(v=>v.trim()).filter(Boolean);const server=createPublicServer({hosts});server.listen(port,'0.0.0.0',()=>console.log(`Leanova public website listening on ${port}`));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
}
