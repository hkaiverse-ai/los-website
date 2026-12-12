import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Voice wrap-up for the website assistant (assistant.js). Synthetic timings only; nothing is contacted.
const source = fs.readFileSync(new URL('../assistant.js', import.meta.url), 'utf8');
const block = source.slice(source.indexOf('  var WRAPUP = window.LEANOVA_VOICE_WRAPUP === true;'), source.indexOf('  function clearSilence() {'));
const load = flag => { const c = vm.createContext({ window: flag === undefined ? {} : { LEANOVA_VOICE_WRAPUP: flag } }); vm.runInContext(block + ';globalThis.s={get WRAPUP(){return WRAPUP},idleCheck,set:(h,v,sp,d)=>{lastHeard=h;lastVoice=v;agentSpeaking=sp;agentDone=d||0},IDLE_MS,NOISE_CAP_MS};', c); return c.s; };

test('switch ships off: only window.LEANOVA_VOICE_WRAPUP === true turns it on', () => {
  for (const flag of [undefined, 'true', 1, 'yes']) assert.equal(load(flag).WRAPUP, false, String(flag));
  assert.equal(load(true).WRAPUP, true);
});

test('call ends 20 seconds after the visitor last spoke, not before', () => {
  const s = load(true); s.set(1000, 0, false);
  assert.equal(s.idleCheck(1000 + s.IDLE_MS - 1), false);
  assert.equal(s.idleCheck(1000 + s.IDLE_MS), true);
});

test('never ends while the agent is still speaking its goodbye', () => {
  const s = load(true); s.set(1000, 0, true);
  assert.equal(s.idleCheck(1000 + 10 * s.IDLE_MS), false);
});

test('strong voice activity extends the wait, but background noise cannot keep a call open past the cap', () => {
  const s = load(true);
  s.set(1000, 1000 + 15000, false);
  assert.equal(s.idleCheck(1000 + s.IDLE_MS + 1000), false, 'recent strong voice activity: keep listening');
  s.set(1000, 1000 + s.NOISE_CAP_MS - 1000, false);
  assert.equal(s.idleCheck(1000 + s.NOISE_CAP_MS), true, 'no transcribed words for the cap: end');
});

test('a long answer from the agent does not eat the visitor\'s time to reply', () => {
  const s = load(true);
  const answered = 1000 + 30000; // the agent spoke for 30 seconds after the visitor's question
  s.set(1000, 0, false, answered);
  assert.equal(s.idleCheck(answered + 1000), false, 'just after the agent finished: keep listening');
  assert.equal(s.idleCheck(answered + s.IDLE_MS - 1), false);
  assert.equal(s.idleCheck(answered + s.IDLE_MS), true, '20 seconds after the agent finished: end');
});

test('wiring: "..." placeholders do not count as speech, and the old 10s timer is unchanged while off', () => {
  assert.match(source, /String\(m\.message\)\.trim\(\) !== '\.\.\.'\) lastHeard = Date\.now\(\)/);
  assert.match(source, /if \(v\.vadScore > 0\.5 && silenceTimer\) armSilence\(\);/);
  assert.match(source, /var SILENCE_MS = 10000/);
});
