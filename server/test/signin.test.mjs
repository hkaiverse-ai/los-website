// "Sign in with Google / Microsoft / Apple" on the Leanova website, against local fake providers
// (no real accounts are used). Also checks the website keeps its OWN login: tokens made for another
// product (Leanova Voice, ASF, HKAIVERSE) are refused, and accounts are never joined by email.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SignJWT, exportJWK, exportPKCS8, generateKeyPair, jwtVerify } from 'jose';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'los-signin-'));
const listen = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
const OTHER_PRODUCT = 'leanova-voice-client', TENANT = 'tenant-leanova';
// the website's own registration with each fake provider
const CLIENT = { microsoft: 'leanova-website-ms', google: 'leanova-website-google', apple: 'com.leanova.website' };
const SECRET = { microsoft: 'website-ms-secret', google: 'website-google-secret' };
const APPLE_TEAM = 'TEAM123', APPLE_KEY = 'KEY123';

// ---------- fake Google / Microsoft / Apple, at /google, /ms and /apple ----------
let idpPort, idpKeys, appleKeys;
const codes = new Map();
let nextUser = {}, nextToken = {};
const PREFIX = { ms: 'microsoft', google: 'google', apple: 'apple' };
const idp = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${idpPort}`);
  const [, pre, rest = ''] = u.pathname.match(/^\/(ms|google|apple)\/?(.*)$/) || [];
  const prov = PREFIX[pre], issuer = `http://127.0.0.1:${idpPort}/${pre}`;
  let body = ''; for await (const c of req) body += c;
  const json = (s, o) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (!prov) return json(404, {});
  if (rest === '.well-known/openid-configuration') return json(200, { issuer, authorization_endpoint: issuer + '/authorize', token_endpoint: issuer + '/token', jwks_uri: issuer + '/jwks' });
  if (rest === 'jwks') return json(200, { keys: [{ ...(await exportJWK(idpKeys.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }] });
  if (rest === 'authorize') {
    const q = u.searchParams, code = crypto.randomBytes(8).toString('hex');
    codes.set(code, { prov, user: nextUser, nonce: q.get('nonce'), challenge: q.get('code_challenge'), redirect: q.get('redirect_uri'), clientId: q.get('client_id') });
    if (q.get('response_mode') === 'form_post') { // Apple: the browser POSTs the answer back
      const fields = { code, state: q.get('state') };
      if (nextUser.appleName) fields.user = JSON.stringify({ name: nextUser.appleName, email: nextUser.email });
      return json(200, { post: q.get('redirect_uri'), fields });
    }
    res.writeHead(302, { location: `${q.get('redirect_uri')}?code=${code}&state=${encodeURIComponent(q.get('state'))}` }); return res.end();
  }
  if (rest === 'token') {
    const f = new URLSearchParams(body), c = codes.get(f.get('code'));
    codes.delete(f.get('code'));
    if (!c || c.prov !== prov || f.get('redirect_uri') !== c.redirect || f.get('client_id') !== CLIENT[prov]) return json(400, { error: 'invalid_grant' });
    if (prov === 'apple') {
      try {
        const { protectedHeader } = await jwtVerify(f.get('client_secret') || '', appleKeys.publicKey, { issuer: APPLE_TEAM, subject: CLIENT.apple, audience: issuer });
        if (protectedHeader.kid !== APPLE_KEY) throw new Error('kid');
      } catch { return json(401, { error: 'invalid_client' }); }
    } else {
      if (crypto.createHash('sha256').update(f.get('code_verifier') || '').digest('base64url') !== c.challenge) return json(400, { error: 'pkce' });
      if (f.get('client_secret') !== SECRET[prov]) return json(401, { error: 'invalid_client' });
    }
    const claims = { nonce: c.nonce, email: c.user.email, tid: nextToken.tid || TENANT };
    if (prov !== 'apple') claims.name = c.user.name;
    if ('emailVerified' in c.user) claims.email_verified = c.user.emailVerified;
    const id_token = await new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setIssuer(nextToken.issuer || issuer).setAudience(nextToken.audience || c.clientId)
      .setSubject(c.user.sub).setIssuedAt().setExpirationTime('5m').sign(idpKeys.privateKey);
    return json(200, { id_token, access_token: 'x', token_type: 'Bearer' });
  }
  json(404, {});
});

// ---------- the website server ----------
let applePem;
function appEnv(port, extra = {}) {
  const at = pre => `http://127.0.0.1:${idpPort}/${pre}`;
  return {
    ...process.env, NODE_ENV: 'test', PORT: String(port), HOST: '127.0.0.1', DB_FILE: path.join(TMP, `accounts-${port}.json`),
    SITE_TEST_NO_RATE_LIMIT: '1', MAIL_OUTBOX: path.join(TMP, `mail-${port}.jsonl`), SESSION_SECRET: 'test-secret-that-is-long-enough-0123456789',
    GOOGLE_ISSUER: at('google'), GOOGLE_CLIENT_ID: CLIENT.google, GOOGLE_CLIENT_SECRET: SECRET.google, GOOGLE_BLOCKED_CLIENT_IDS: OTHER_PRODUCT,
    MICROSOFT_ISSUER: at('ms'), MICROSOFT_CLIENT_ID: CLIENT.microsoft, MICROSOFT_CLIENT_SECRET: SECRET.microsoft,
    MICROSOFT_ALLOWED_TENANTS: TENANT, MICROSOFT_BLOCKED_CLIENT_IDS: OTHER_PRODUCT, OIDC_ISSUER: '', OIDC_CLIENT_ID: '',
    APPLE_ISSUER: at('apple'), APPLE_CLIENT_ID: CLIENT.apple, APPLE_TEAM_ID: APPLE_TEAM, APPLE_KEY_ID: APPLE_KEY,
    APPLE_PRIVATE_KEY: applePem.replace(/\n/g, '\\n'), APPLE_BLOCKED_CLIENT_IDS: OTHER_PRODUCT,
    ...extra,
  };
}
async function freePort() { const p = http.createServer(); const port = await listen(p); await new Promise(r => p.close(r)); return port; }
const running = [];
async function startApp(extra = {}) {
  const port = await freePort(); let logs = '';
  const proc = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env: appEnv(port, extra) });
  running.push(proc);
  proc.stdout.on('data', b => (logs += b)); proc.stderr.on('data', b => (logs += b));
  const origin = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 200; i++) { try { if ((await fetch(origin + '/healthz')).ok) return origin; } catch {} await new Promise(r => setTimeout(r, 50)); }
  throw new Error('server did not start\n' + logs);
}
let origin;

// a tiny browser: keeps cookies, follows nothing automatically
class Browser {
  constructor(o = origin) { this.origin = o; this.jar = new Map(); }
  cookie() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '); }
  keep(r) { for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (/Max-Age=0/.test(c)) this.jar.delete(k); else this.jar.set(k, v); } return r; }
  async go(url, opts = {}) { return this.keep(await fetch(url.startsWith('http') ? url : this.origin + url, { redirect: 'manual', ...opts, headers: { ...(opts.headers || {}), cookie: this.cookie() } })); }
  async post(url, body = {}) { const r = await this.go(url, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }); return { status: r.status, data: await r.json().catch(() => ({})) }; }
  async me() { return (await this.go('/api/auth/me')).json(); }
  // press "Sign in with <provider>" and come back; returns where the website sent us
  async signIn(provider = 'google', query = '', tamper = false) {
    const start = await this.go(`/auth/${provider}/start${query}`);
    assert.equal(start.status, 302);
    if (!start.headers.get('location').startsWith('http')) return decodeURIComponent(start.headers.get('location'));
    const auth = await fetch(start.headers.get('location'), { redirect: 'manual' });
    let back;
    if (auth.status === 200) { // Apple: form POST back to the site
      const { post, fields } = await auth.json();
      if (tamper) fields.state = 'forged';
      back = await this.go(post, { method: 'POST', body: new URLSearchParams(fields), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    } else {
      let loc = auth.headers.get('location');
      if (tamper) loc = loc.replace(/state=[^&]+/, 'state=forged');
      back = await this.go(loc);
    }
    return decodeURIComponent(back.headers.get('location'));
  }
}

before(async () => {
  idpKeys = await generateKeyPair('RS256');
  appleKeys = await generateKeyPair('ES256', { extractable: true });
  applePem = await exportPKCS8(appleKeys.privateKey);
  idpPort = await listen(idp);
  origin = await startApp();
});
after(async () => {
  for (const p of running) if (p.exitCode === null) { const d = new Promise(r => p.once('exit', r)); p.kill(); await d; }
  idp.close(); fs.rmSync(TMP, { recursive: true, force: true });
});

test('the website pages are served as before; server code, data and packages are not', async () => {
  const home = await fetch(origin + '/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /LEANOVA|Leanova/);
  for (const p of ['/contact.html', '/contact', '/site.js', '/styles.css', '/account.html', '/robots.txt']) assert.equal((await fetch(origin + p)).status, 200, p);
  for (const p of ['/server/index.js', '/server/store.js', '/server/test/signin.test.mjs', '/package.json', '/package-lock.json',
    '/node_modules/express/package.json', '/data/accounts.json', '/.env', '/.env.example', '/.gitignore', '/.github/workflows/azure-deploy.yml',
    '/%73erver/index.js', '/SERVER/index.js']) {
    const r = await fetch(origin + p);
    assert.equal(r.status, 404, p);
    assert.doesNotMatch(await r.text(), /SESSION_SECRET|createProvider|"dependencies"/, p);
  }
});

test('Google, Microsoft and Apple are offered; nobody is signed in to start with', async () => {
  const me = await new Browser().me();
  assert.deepEqual(me.signIn, [{ key: 'google', label: 'Google' }, { key: 'microsoft', label: 'Microsoft' }, { key: 'apple', label: 'Apple' }]);
  assert.equal(me.user, null);
  assert.equal((await new Browser().go('/auth/facebook/start')).headers.get('location'), '/');
});

for (const [provider, label] of [['google', 'Google'], ['microsoft', 'Microsoft'], ['apple', 'Apple']]) {
  test(`a new visitor signs in with ${label} in one click and is signed in automatically next time`, async () => {
    const b = new Browser();
    nextUser = { sub: `${provider}-1`, email: `visitor.${provider}@qa.test`, name: 'First Visitor', appleName: { firstName: 'First', lastName: 'Visitor' } }; nextToken = {};
    assert.equal(await b.signIn(provider, '?next=' + encodeURIComponent('/contact.html')), '/contact.html', 'returns to the page they were on');
    const me = await b.me();
    assert.deepEqual(me.user, { name: 'First Visitor', email: `visitor.${provider}@qa.test` });
    assert.deepEqual(me.connected, [provider]);
    // the session cookie lasts 30 days, so the next visit is signed in without clicking anything
    const again = await b.go('/api/auth/me');
    assert.equal((await again.json()).user.email, `visitor.${provider}@qa.test`);
    assert.equal((await b.post('/api/auth/signout')).status, 200);
    assert.equal((await b.me()).user, null);
    nextUser = { ...nextUser, appleName: undefined };
    assert.equal(await b.signIn(provider), '/', 'a returning visitor gets the same account');
    assert.equal((await b.me()).user.email, `visitor.${provider}@qa.test`);
  });
}

test('the sign-in cookie keeps the visitor signed in for 30 days and is HttpOnly', async () => {
  const b = new Browser();
  nextUser = { sub: 'g-cookie', email: 'cookie@qa.test', name: 'C' }; nextToken = {};
  const start = await b.go('/auth/google/start');
  const auth = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await b.go(auth.headers.get('location'));
  const c = back.headers.getSetCookie().find(x => x.startsWith('leanova_session='));
  assert.match(c, /Max-Age=2592000/); assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Lax/);
});

test('the same email on another provider is never joined to the existing account', async () => {
  // visitor.google@qa.test exists from the Google test
  const b = new Browser();
  nextUser = { sub: 'ms-same-email', email: 'visitor.google@qa.test', name: 'Same' }; nextToken = {};
  const where = await b.signIn('microsoft', '?next=' + encodeURIComponent('/contact.html'));
  assert.match(where, /^\/contact\.html\?signin_error=.*already exists.*connect Microsoft from My account/, 'the problem is shown on the page they started from');
  assert.equal((await b.me()).user, null);
});

test('separate login per product: tokens made for another product, another issuer or another tenant are refused', async () => {
  const cases = [];
  for (const provider of ['google', 'microsoft', 'apple']) {
    cases.push([provider, { audience: OTHER_PRODUCT }, `${provider}: token issued to another product's app`]);
    cases.push([provider, { issuer: 'https://hkaiverse.example/v2.0' }, `${provider}: token from another issuer`]);
  }
  cases.push(['microsoft', { tid: 'tenant-hkaiverse' }, 'microsoft: person from a Microsoft tenant that is not allowed']);
  for (const [provider, token, why] of cases) {
    const b = new Browser();
    nextUser = { sub: 'other-' + crypto.randomUUID(), email: 'other.product@qa.test', name: 'Other' }; nextToken = token;
    assert.match(await b.signIn(provider), /^\/\?signin_error=/, why);
    assert.equal((await b.me()).user, null, why);
  }
  nextToken = {};
});

test('an email the provider marks as unverified is not used', async () => {
  const b = new Browser();
  nextUser = { sub: 'google-unverified', email: 'unverified@qa.test', name: 'U', emailVerified: false }; nextToken = {};
  assert.match(await b.signIn('google'), /did not share a verified email/);
  assert.equal((await b.me()).user, null);
});

test('the server refuses to start with another product\'s registration (any provider)', async () => {
  for (const extra of [{ MICROSOFT_CLIENT_ID: OTHER_PRODUCT }, { GOOGLE_CLIENT_ID: OTHER_PRODUCT }, { APPLE_CLIENT_ID: OTHER_PRODUCT }]) {
    const port = await freePort();
    const p = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env: appEnv(port, extra) });
    let out = ''; p.stderr.on('data', b => (out += b)); p.stdout.on('data', b => (out += b));
    const code = await new Promise(r => p.once('exit', r));
    assert.notEqual(code, 0, JSON.stringify(extra));
    assert.match(out, /another product's registration/);
  }
});

test('the server refuses to start in production without a session secret', async () => {
  const port = await freePort();
  const p = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env: appEnv(port, { NODE_ENV: 'production', SESSION_SECRET: '' }) });
  let out = ''; p.stderr.on('data', b => (out += b));
  assert.notEqual(await new Promise(r => p.once('exit', r)), 0);
  assert.match(out, /SESSION_SECRET/);
});

test('more sign-in buttons are connected from My account, and then each one opens the same account', async () => {
  const owner = new Browser();
  nextUser = { sub: 'g-owner', email: 'owner@qa.test', name: 'Owner' }; nextToken = {};
  assert.equal(await owner.signIn('google'), '/');
  nextUser = { sub: 'ms-owner', email: 'owner@qa.test', name: 'Owner' };
  assert.equal(await owner.signIn('microsoft', '?link=1'), '/account.html?connected=microsoft');
  nextUser = { sub: 'a-owner', email: 'relay@privaterelay.appleid.com', name: '' };
  assert.equal(await owner.signIn('apple', '?link=1'), '/account.html?connected=apple');
  assert.deepEqual((await owner.me()).connected.sort(), ['apple', 'google', 'microsoft']);
  for (const [prov, sub] of [['microsoft', 'ms-owner'], ['apple', 'a-owner']]) {
    const again = new Browser();
    nextUser = { sub, email: 'whatever@qa.test', name: '' };
    assert.equal(await again.signIn(prov), '/');
    assert.equal((await again.me()).user.email, 'owner@qa.test');
  }
  // a sign-in already used by another account cannot be connected here
  const other = new Browser();
  nextUser = { sub: 'g-someone', email: 'someone@qa.test', name: 'Someone' };
  await other.signIn('google');
  nextUser = { sub: 'ms-owner', email: 'owner@qa.test', name: '' };
  assert.match(await other.signIn('microsoft', '?link=1'), /already connected to another account/);
  // connecting needs a signed-in visitor
  assert.match(await new Browser().signIn('microsoft', '?link=1'), /sign in first/i);
  // disconnect, but never the last way in
  let r = await owner.post('/api/auth/disconnect', { provider: 'apple' });
  assert.equal(r.status, 200); assert.deepEqual(r.data.connected.sort(), ['google', 'microsoft']);
  await owner.post('/api/auth/disconnect', { provider: 'microsoft' });
  r = await owner.post('/api/auth/disconnect', { provider: 'google' });
  assert.equal(r.status, 400); assert.match(r.data.error, /only way to sign in/);
  nextUser = { sub: 'a-owner', email: 'x@qa.test', name: '' };
  const viaApple = new Browser();
  await viaApple.signIn('apple');
  assert.notEqual((await viaApple.me()).user?.email, 'owner@qa.test', 'a disconnected sign-in no longer opens the account');
});

test('deleting the account signs out and removes it', async () => {
  const b = new Browser();
  nextUser = { sub: 'g-delete', email: 'delete.me@qa.test', name: 'Del' }; nextToken = {};
  await b.signIn('google');
  assert.equal((await b.post('/api/auth/delete')).status, 200);
  assert.equal((await b.me()).user, null);
  // the same Google sign-in now starts a fresh account
  const again = new Browser();
  assert.equal(await again.signIn('google'), '/');
  assert.equal((await again.me()).user.email, 'delete.me@qa.test');
});

test('account changes only accept JSON from a signed-in visitor (no cross-site form posts)', async () => {
  const b = new Browser();
  nextUser = { sub: 'g-csrf', email: 'csrf@qa.test', name: 'X' }; nextToken = {};
  await b.signIn('google');
  for (const url of ['/api/auth/delete', '/api/auth/disconnect', '/api/auth/signout']) {
    const r = await b.go(url, { method: 'POST', body: 'provider=google', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    assert.equal(r.status, 415, url);
  }
  assert.equal((await b.me()).user.email, 'csrf@qa.test');
  assert.equal((await new Browser().post('/api/auth/delete')).status, 401);
});

test('after sign-in the visitor only ever returns to a page of this website', async () => {
  for (const next of ['//evil.example/x', 'https://evil.example/', '/\\evil.example', '/auth/google/start', '/api/auth/delete']) {
    const b = new Browser();
    nextUser = { sub: 'g-next', email: 'next@qa.test', name: 'N' }; nextToken = {};
    assert.equal(await b.signIn('google', '?next=' + encodeURIComponent(next)), '/', next);
  }
});

test('forged or expired sign-in answers are refused, and each provider answers only the way it should', async () => {
  for (const provider of ['google', 'microsoft', 'apple']) {
    const b = new Browser();
    nextUser = { sub: `${provider}-forged`, email: 'forged@qa.test', name: 'X' }; nextToken = {};
    assert.match(await b.signIn(provider, '', true), /expired/i, provider);
    assert.equal((await b.me()).user, null);
  }
  assert.match(decodeURIComponent((await new Browser().go('/auth/microsoft/callback?code=abc&state=xyz')).headers.get('location')), /expired/i);
  const post = await new Browser().go('/auth/google/callback', { method: 'POST', body: 'code=a&state=b', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(post.headers.get('location'), '/');
  assert.equal((await new Browser().go('/auth/apple/callback?code=a&state=b')).headers.get('location'), '/');
});

test('Apple\'s sign-in cookie survives its form POST (SameSite=None; Secure); the others stay Lax', async () => {
  const a = (await new Browser().go('/auth/apple/start')).headers.getSetCookie().find(x => x.startsWith('leanova_signin='));
  assert.match(a, /SameSite=None/); assert.match(a, /Secure/);
  const g = (await new Browser().go('/auth/google/start')).headers.getSetCookie().find(x => x.startsWith('leanova_signin='));
  assert.match(g, /SameSite=Lax/);
});

test('with no provider settings, sign-in is simply off and the website works as before', async () => {
  const off = await startApp({ GOOGLE_CLIENT_ID: '', MICROSOFT_ISSUER: '', MICROSOFT_CLIENT_ID: '', APPLE_CLIENT_ID: '' });
  const b = new Browser(off);
  assert.deepEqual((await b.me()).signIn, []);
  assert.equal((await b.go('/auth/google/start')).headers.get('location'), '/');
  assert.equal((await fetch(off + '/contact.html')).status, 200);
});

// ---------- email + password ----------
const outbox = (o = origin) => {
  const f = path.join(TMP, `mail-${new URL(o).port}.jsonl`);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
};
const lastMailTo = (to, o) => outbox(o).filter(m => m.to === to).pop();
const codeIn = m => (m.text.match(/\b(\d{6})\b/) || [])[1];
async function signUp(b, email, password = 'a-good-password-1', name = 'Pass Word', remember = true) {
  const r = await b.post('/api/auth/signup', { name, email, password, remember });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const code = codeIn(lastMailTo(email));
  assert.ok(code, 'a 6-digit code was emailed');
  return b.post('/api/auth/signup/verify', { email, code, remember });
}

test('email sign-up: the code is emailed, a wrong code is refused, the right one creates the account and signs in', async () => {
  assert.equal((await new Browser().me()).emailSignIn, true);
  const b = new Browser();
  const r = await b.post('/api/auth/signup', { name: 'New Person', email: 'New.Person@QA.test', password: 'a-good-password-1' });
  assert.deepEqual(r.data, { ok: true, step: 'verify' });
  const mail = lastMailTo('new.person@qa.test');
  assert.match(mail.subject, /sign-up code/);
  const code = codeIn(mail);
  const wrong = code === '000000' ? '111111' : '000000';
  assert.equal((await b.post('/api/auth/signup/verify', { email: 'new.person@qa.test', code: wrong })).status, 400);
  assert.equal((await b.me()).user, null, 'no account before the right code');
  const ok = await b.post('/api/auth/signup/verify', { email: 'new.person@qa.test', code });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  const me = await b.me();
  assert.deepEqual(me.user, { name: 'New Person', email: 'new.person@qa.test' });
  assert.equal(me.hasPassword, true);
  assert.equal((await b.post('/api/auth/signup/verify', { email: 'new.person@qa.test', code })).status, 400, 'a code works once');
});

test('a sign-up code stops working after 5 wrong tries', async () => {
  const b = new Browser(), email = 'five.tries@qa.test';
  await b.post('/api/auth/signup', { name: 'F', email, password: 'a-good-password-1' });
  const code = codeIn(lastMailTo(email)), wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await b.post('/api/auth/signup/verify', { email, code: wrong });
  assert.equal((await b.post('/api/auth/signup/verify', { email, code })).status, 400);
  assert.equal((await b.me()).user, null);
});

test('weak passwords and bad emails are refused at sign-up', async () => {
  const b = new Browser();
  for (const [body, field] of [[{ name: 'A', email: 'a@qa.test', password: 'short' }, 'password'], [{ name: 'A', email: 'a@qa.test', password: 'password123' }, 'password'],
    [{ name: 'A', email: 'not-an-email', password: 'a-good-password-1' }, 'email'], [{ name: '', email: 'a@qa.test', password: 'a-good-password-1' }, 'name']]) {
    const r = await b.post('/api/auth/signup', body);
    assert.equal(r.status, 400); assert.equal(r.data.field, field);
  }
});

test('signing in with email and password; "Remember for 30 days" decides how long it lasts', async () => {
  await signUp(new Browser(), 'login.person@qa.test', 'login-password-9');
  const bad = await new Browser().post('/api/auth/login', { email: 'login.person@qa.test', password: 'nope-nope-nope' });
  assert.equal(bad.status, 400); assert.match(bad.data.error, /Wrong email or password/);
  const unknown = await new Browser().post('/api/auth/login', { email: 'nobody@qa.test', password: 'nope-nope-nope' });
  assert.equal(unknown.data.error, bad.data.error, 'unknown emails get the same answer');
  for (const [remember, cookie] of [[true, /Max-Age=2592000/], [false, /^(?!.*Max-Age)/]]) {
    const b = new Browser();
    const r = await b.go('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'LOGIN.person@qa.test', password: 'login-password-9', remember }), headers: { 'content-type': 'application/json' } });
    assert.equal(r.status, 200);
    assert.match(r.headers.getSetCookie().find(c => c.startsWith('leanova_session=')), cookie, `remember=${remember}`);
    assert.equal((await b.me()).user.email, 'login.person@qa.test');
  }
});

test('sign-up with an email that already has an account reveals nothing and creates nothing', async () => {
  const b = new Browser();
  const r = await b.post('/api/auth/signup', { name: 'Intruder', email: 'login.person@qa.test', password: 'other-password-1' });
  assert.deepEqual(r.data, { ok: true, step: 'verify' }, 'same answer as a new email');
  const m = lastMailTo('login.person@qa.test');
  assert.match(m.subject, /already have a Leanova account/);
  assert.equal(codeIn(m), undefined, 'no code is sent');
  assert.equal((await new Browser().post('/api/auth/login', { email: 'login.person@qa.test', password: 'other-password-1' })).status, 400, 'the password did not change');
});

test('Google with the same email as a password account is refused; the owner connects Google after signing in', async () => {
  const owner = new Browser();
  await signUp(owner, 'pw.owner@qa.test', 'owner-password-1');
  const stranger = new Browser();
  nextUser = { sub: 'g-pw-owner', email: 'pw.owner@qa.test', name: 'Owner' }; nextToken = {};
  assert.match(await stranger.signIn('google'), /signin_error=.*already exists/);
  assert.equal((await stranger.me()).user, null);
  assert.equal(await owner.signIn('google', '?link=1'), '/account.html?connected=google');
  const viaGoogle = new Browser();
  assert.equal(await viaGoogle.signIn('google'), '/');
  assert.equal((await viaGoogle.me()).user.email, 'pw.owner@qa.test');
  // with a password, the only connected provider can be disconnected
  assert.equal((await owner.post('/api/auth/disconnect', { provider: 'google' })).status, 200);
});

test('forgot password: a one-time link resets the password and signs in; the old password stops working', async () => {
  await signUp(new Browser(), 'forgot.me@qa.test', 'old-password-1');
  const r = await new Browser().post('/api/auth/forgot', { email: 'forgot.me@qa.test' });
  assert.deepEqual(r.data, { ok: true });
  const m = lastMailTo('forgot.me@qa.test');
  assert.match(m.subject, /Reset your Leanova password/);
  const token = (m.text.match(/\/\?reset=([A-Za-z0-9_-]+)/) || [])[1];
  assert.ok(token);
  const b = new Browser();
  assert.equal((await b.post('/api/auth/reset', { token, password: 'short' })).status, 400);
  // a weak password does not use up the link
  const ok = await b.post('/api/auth/reset', { token, password: 'brand-new-password-2' });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.equal((await b.me()).user.email, 'forgot.me@qa.test');
  assert.equal((await new Browser().post('/api/auth/reset', { token, password: 'another-password-3' })).status, 400, 'the link works once');
  assert.equal((await new Browser().post('/api/auth/login', { email: 'forgot.me@qa.test', password: 'old-password-1' })).status, 400);
  assert.equal((await new Browser().post('/api/auth/login', { email: 'forgot.me@qa.test', password: 'brand-new-password-2' })).status, 200);
  assert.deepEqual((await new Browser().post('/api/auth/forgot', { email: 'nobody.here@qa.test' })).data, { ok: true }, 'unknown emails get the same answer');
  assert.equal(lastMailTo('nobody.here@qa.test'), undefined);
});

test('forgot password on a Google-only account sends no reset link (that would join by email)', async () => {
  // visitor.google@qa.test was created with Google only
  await new Browser().post('/api/auth/forgot', { email: 'visitor.google@qa.test' });
  const m = lastMailTo('visitor.google@qa.test');
  assert.match(m.text, /has no password/);
  assert.doesNotMatch(m.text, /reset=/);
});

test('changing a password needs the current one; a Google account can add one while signed in', async () => {
  const b = new Browser();
  await signUp(b, 'change.pw@qa.test', 'first-password-1');
  assert.equal((await b.post('/api/auth/password', { current: 'wrong-one-123', password: 'second-password-2' })).status, 400);
  assert.equal((await b.post('/api/auth/password', { current: 'first-password-1', password: 'second-password-2' })).status, 200);
  assert.equal((await new Browser().post('/api/auth/login', { email: 'change.pw@qa.test', password: 'second-password-2' })).status, 200);
  const g = new Browser();
  nextUser = { sub: 'g-add-pw', email: 'add.pw@qa.test', name: 'Add' }; nextToken = {};
  await g.signIn('google');
  assert.equal((await g.me()).hasPassword, false);
  assert.equal((await g.post('/api/auth/password', { password: 'added-password-4' })).status, 200);
  assert.equal((await new Browser().post('/api/auth/login', { email: 'add.pw@qa.test', password: 'added-password-4' })).status, 200);
  assert.equal((await new Browser().post('/api/auth/password', { password: 'x-password-5' })).status, 401, 'needs a signed-in visitor');
});

test('email + password endpoints only take JSON', async () => {
  for (const url of ['/api/auth/login', '/api/auth/signup', '/api/auth/forgot', '/api/auth/reset', '/api/auth/signup/verify']) {
    const r = await new Browser().go(url, { method: 'POST', body: 'email=a%40qa.test&password=x', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    assert.equal(r.status, 415, url);
  }
});

test('in production without the email service, email sign-up is off but Google / Microsoft still work', async () => {
  const prod = await startApp({ NODE_ENV: 'production' });
  const b = new Browser(prod);
  const me = await b.me();
  assert.equal(me.emailSignIn, false);
  assert.equal(me.signIn.length, 3);
  assert.equal((await b.post('/api/auth/signup', { name: 'A', email: 'a@qa.test', password: 'a-good-password-1' })).status, 503);
});
