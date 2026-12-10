import test from 'node:test';
import assert from 'node:assert/strict';
import {leadFunnel} from '../scripts/lead-funnel-report.mjs';

const received='2026-12-10T11:00:00Z';
const qualified='2026-12-11T11:00:00Z';
const held='2026-12-12T11:00:00Z';
const paid='2026-12-14T00:00:00Z';
const run=rows=>leadFunnel(rows,'2026-12-10','2026-12-14');

test('scorecard counts canonical receipt cohorts, excludes tests, and does not count later milestones',()=>{
 const report=run([{id:'one',source:'linkedin',received,qualified,held,paid},
 {id:'two',source:'unknown-source',received},{id:'test',test:true,received,qualified},
 {id:'outside',received:'2026-12-09T23:59:59Z'}]);
 assert.deepEqual(report.total,{received:2,qualified:1,walkthroughsHeld:1,paidPilots:0});
 assert.deepEqual(Object.keys(report.bySource),['linkedin','unknown']);
 assert.equal(leadFunnel([{id:'one',received,qualified,held,paid}],'2026-12-10','2026-12-15').total.paidPilots,1);
});

test('report rejects duplicates, identifiers with email addresses, and missing prerequisite stages',()=>{
 for(const rows of [
  [{id:'one',received},{id:'one',received}],
  [{id:'test@example.invalid',received}],
  [{id:'one',received,email:'no-copy@example.invalid'}],
  [{id:'one',received,held}],
  [{id:'one',received,qualified:'2026-12-09T09:00:00Z'}],
 ]) assert.throws(()=>run(rows));
});
