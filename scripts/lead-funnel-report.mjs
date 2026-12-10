import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const channels = new Set(['google','bing','linkedin','meta','facebook','instagram','website']);
const keys = new Set(['id','received','source','qualified','held','paid','test']);
const date = /^\d{4}-\d{2}-\d{2}$/;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
function time(value, pattern) {
  if (typeof value !== 'string' || !pattern.test(value)) throw new Error('Use UTC dates and timestamps.');
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== value.slice(0,10)) throw new Error('Invalid UTC date.');
  return ms;
}
const counts = () => ({ received:0, qualified:0, walkthroughsHeld:0, paidPilots:0 });
export function leadFunnel(rows,start,end) {
  const from=time(start,date), until=time(end,date);
  if (from>=until || !Array.isArray(rows)) throw new Error('Expected a date range and a JSON array.');
  const total=counts(), bySource={}, seen=new Set();
  for (const row of rows) {
    if (!row || typeof row!=='object' || Object.keys(row).some(k=>!keys.has(k)) ||
        typeof row.id!=='string' || !/^[a-z0-9_-]{1,64}$/i.test(row.id) ||
        (row.test!==undefined && typeof row.test!=='boolean')) throw new Error('Use only the approved export columns and a pseudonymous identifier.');
    if (seen.has(row.id)) throw new Error('Deduplicate the canonical reference before scoring.');
    seen.add(row.id);
    const received=time(row.received,timestamp);
    const milestones=[row.qualified,row.held,row.paid].map(v=>v==null?null:time(v,timestamp));
    let previous=received;
    for (const milestone of milestones) {
      if (milestone!==null && (previous===null || milestone<previous)) throw new Error('Milestones must follow the verified sequence.');
      previous=milestone;
    }
    if (row.test || received<from || received>=until) continue;
    const source=channels.has(row.source)?row.source:'unknown';
    bySource[source]??=counts();
    for (const group of [total,bySource[source]]) {
      group.received++;
      for (const [i,label] of ['qualified','walkthroughsHeld','paidPilots'].entries()) {
        if (milestones[i]!==null && milestones[i]<until) group[label]++;
      }
    }
  }
  return {cohort:{start,end,timeZone:'UTC',endExclusive:true},total,bySource};
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    console.log(JSON.stringify(leadFunnel(JSON.parse(readFileSync(0,'utf8')),process.argv[2],process.argv[3]),null,2));
  } catch (e) {
    console.error(e instanceof SyntaxError?'Invalid JSON export.':e.message);
    process.exitCode=1;
  }
}
