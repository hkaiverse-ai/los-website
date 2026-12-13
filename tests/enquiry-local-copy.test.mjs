import test from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './contact-fixture.mjs';

test('copying an unavailable enquiry keeps the full input local without navigating or submitting',async()=>{
  const m=mount({hostname:'leanovaopexsolutions.com',search:'?solution=inventory',hash:'#project'});
  await m.ready(false); m.fill();
  m.get('phone').value='+1 555 0100';
  const original=('Complete fictional request. ').repeat(120);
  m.get('msg').value=original;
  assert.equal(m.get('copy-enquiry').hidden,false);
  m.click('copy-enquiry');
  assert.equal(m.get('msg').value,original);
  assert.equal(m.get('email-draft-copy').hidden,false);
  assert.ok(m.get('email-draft-text').value.endsWith(original.trim()));
  assert.match(m.get('email-draft-text').value,/synthetic@example.invalid/);
  assert.match(m.get('email-draft-note').textContent,/Nothing has been sent/);
  assert.equal(m.active,m.get('email-draft-text'));
  assert.equal(m.location.href,undefined);
  assert.doesNotMatch(m.get('hosted-enquiry-link').href,/555|synthetic|request/i);
  assert.equal(m.resets,0);
  assert.equal(m.posts().length,0);
});

test('an online enquiry does not display the copy-only fallback',async()=>{
  const m=mount({hostname:'sales.leanovaopexsolutions.com'});
  await m.ready();
  assert.equal(m.get('copy-enquiry').hidden,true);
  assert.equal(m.get('email-draft-copy').hidden,true);
});
