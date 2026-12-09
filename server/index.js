// The Leanova website (leanovaopexsolutions.com) on Azure App Service: serves the same static pages as
// before, plus an optional account: email + password, or "Sign in with Google / Microsoft / Apple".
//
// The website has its OWN login, separate from ASF, Leanova Voice, HKAIVERSE and every other product:
// its own app registration with each provider, its own accounts file. A visitor never needs to sign in;
// every page works the same without an account. Each provider stays off until its settings exist.
import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { providerConfigs, createProvider, signer } from './oidc.js';
import { Store } from './store.js';
import { createMailer } from './mail.js';

const env = process.env;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROD = env.NODE_ENV === 'production';
const SESSION_DAYS = 30;           // "stay signed in": the visitor is signed in automatically for 30 days
const RENEW_BELOW_DAYS = 15;       // ...and each visit in the second half of that pushes it out again
const DAY = 864e5;

const SESSION_SECRET = env.SESSION_SECRET || (PROD ? '' : crypto.randomBytes(32).toString('hex'));
if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  console.error('SESSION_SECRET must be set to a long random value (at least 32 characters).');
  process.exit(1);
}

let PROVIDERS;
try { PROVIDERS = new Map(providerConfigs(env).map(c => [c.key, createProvider(c)])); }
catch (e) { console.error(e.message); process.exit(1); }
const providerList = () => [...PROVIDERS.values()].map(p => ({ key: p.key, label: p.label }));
const signed = signer(SESSION_SECRET);
const store = await new Store(env.DB_FILE || path.join(ROOT, 'data', 'accounts.json')).init();
const mailer = createMailer(env);

// ---------- small helpers ----------
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
function getCookie(req, name) {
  const m = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  if (!m) return null;
  try { return decodeURIComponent(m.slice(name.length + 1)); } catch { return null; }
}
function setCookie(req, res, name, value, maxAgeSec, { sameSite = 'Lax', secure = false } = {}) {
  const prev = res.getHeader('Set-Cookie'); const list = prev ? [].concat(prev) : [];
  const sec = secure || PROD || req.secure ? '; Secure' : '';
  // maxAgeSec null = a browser-session cookie (gone when the browser closes)
  list.push(`${name}=${encodeURIComponent(value)}; HttpOnly; Path=/; SameSite=${sameSite}${maxAgeSec == null ? '' : `; Max-Age=${maxAgeSec}`}${sec}`);
  res.setHeader('Set-Cookie', list);
}
const SESSION = 'leanova_session', SIGNIN = 'leanova_signin';
const SHORT_SESSION_HOURS = 12; // without "Remember for 30 days"
async function startSession(req, res, userId, remember = true) {
  const token = crypto.randomBytes(32).toString('hex');
  await store.createSession(token, userId, Date.now() + (remember ? SESSION_DAYS * DAY : SHORT_SESSION_HOURS * 3600e3), remember);
  setCookie(req, res, SESSION, token, remember ? SESSION_DAYS * 86400 : null);
}
async function currentUser(req, res) {
  const token = getCookie(req, SESSION);
  if (!token) return null;
  const s = await store.getSession(token);
  if (!s) return null;
  if (res && s.remember !== false && s.expires - Date.now() < RENEW_BELOW_DAYS * DAY) {
    await store.extendSession(token, Date.now() + SESSION_DAYS * DAY);
    setCookie(req, res, SESSION, token, SESSION_DAYS * 86400);
  }
  return store.getUser(s.userId);
}

// simple per-instance rate limit
const hits = new Map();
const NO_LIMITS = env.NODE_ENV === 'test' && env.SITE_TEST_NO_RATE_LIMIT === '1';
function limited(key, max, windowMs) {
  const now = Date.now(), h = (hits.get(key) || []).filter(t => t > now - windowMs);
  h.push(now); hits.set(key, h);
  return h.length > max;
}
setInterval(() => { const cut = Date.now() - 3600e3; for (const [k, v] of hits) if (!v.some(t => t > cut)) hits.delete(k); }, 600e3).unref();
// Azure App Service passes the client address with its port: drop it
const ip = req => String(req.ip || req.socket.remoteAddress || '').replace(/^\[([^\]]+)\]:\d+$/, '$1').replace(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/, '$1');
const rate = (name, max, windowMs) => (req, res, next) =>
  NO_LIMITS || !limited(`${name}:${ip(req)}`, max, windowMs) ? next() : res.status(429).json({ error: 'Too many attempts. Please wait a few minutes and try again.' });

// Where to go after signing in: a page of this site only.
function safeNext(v) {
  const s = String(v || '');
  if (!/^\/([^/\\]|$)/.test(s) || /[\r\n]/.test(s) || s.startsWith('/auth/') || s.startsWith('/api/')) return '/';
  return s.slice(0, 300);
}

// ---------- app ----------
const app = express();
if (PROD || env.TRUST_PROXY) app.set('trust proxy', 1); // Azure App Service sits behind one proxy
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (PROD) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.get('/healthz', (req, res) => res.type('text').send('ok'));

// Who is signed in (or nobody), and which sign-in buttons are switched on.
app.get('/api/auth/me', wrap(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const user = await currentUser(req, res);
  res.json({
    signIn: providerList(),
    emailSignIn: mailer.configured, // email + password sign-up needs email for codes and resets
    user: user ? { name: user.name, email: user.email } : null,
    connected: user ? await store.listProviders(user.id) : [],
    hasPassword: !!user?.pw,
  });
}));

// The account endpoints only take JSON, which another site's page cannot send without asking first
// (CORS preflight). Together with SameSite=Lax cookies this blocks cross-site requests.
const json = express.json({ limit: '10kb' });
const needUser = wrap(async (req, res, next) => {
  if (!req.is('application/json')) return res.status(415).json({ error: 'Unsupported request.' });
  req.user = await currentUser(req);
  if (!req.user) return res.status(401).json({ error: 'Please sign in.' });
  next();
});
app.post('/api/auth/signout', json, wrap(async (req, res) => {
  if (!req.is('application/json')) return res.status(415).json({ error: 'Unsupported request.' });
  const t = getCookie(req, SESSION);
  if (t) await store.deleteSession(t);
  setCookie(req, res, SESSION, '', 0);
  res.json({ ok: true });
}));
app.post('/api/auth/disconnect', json, needUser, wrap(async (req, res) => {
  try { await store.unlinkProvider(req.user.id, String(req.body?.provider || '')); }
  catch (e) { return res.status(400).json({ error: e.message }); }
  res.json({ ok: true, connected: await store.listProviders(req.user.id) });
}));
app.post('/api/auth/delete', json, needUser, wrap(async (req, res) => {
  await store.deleteUser(req.user.id);
  setCookie(req, res, SESSION, '', 0);
  res.json({ ok: true });
}));

// ---------- email + password ----------
// Sign-up proves the email with a 6-digit code before the account exists, so nobody can take someone
// else's address. A Google / Microsoft / Apple sign-in is still never joined to a password account
// because the email matches: the owner signs in with the password, then connects the button.
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(k.toString('hex')))));
async function hashPassword(pw) { const salt = crypto.randomBytes(16).toString('hex'); return { salt, hash: await scrypt(pw, salt) }; }
const DUMMY_PW = { salt: '0'.repeat(32), hash: '0'.repeat(128) };
async function passwordMatches(pw, stored) {
  const s = stored || DUMMY_PW; // same work for unknown emails, so timing does not reveal accounts
  const h = await scrypt(String(pw || ''), s.salt);
  return !!stored && crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(s.hash, 'hex'));
}
const COMMON = new Set(['password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwerty123', 'iloveyou', '11111111', 'abc12345', 'leanova123', 'welcome123']);
function passwordProblem(pw) {
  pw = String(pw || '');
  if (pw.length < 8) return 'Use at least 8 characters for your password.';
  if (pw.length > 200) return 'That password is too long.';
  if (COMMON.has(pw.toLowerCase())) return 'That password is too easy to guess. Please choose another.';
  return null;
}
const cleanEmail = e => String(e || '').trim().toLowerCase().slice(0, 254);
const emailOk = e => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e);
const codeHash = (email, code) => crypto.createHmac('sha256', SESSION_SECRET).update(`${email}:${code}`).digest('hex');
const CODE_MINUTES = 15, CODE_TRIES = 5, RESEND_SECONDS = 45, RESET_MINUTES = 30;
const jsonOnly = (req, res, next) => (req.is('application/json') ? next() : res.status(415).json({ error: 'Unsupported request.' }));
const perEmail = (name, max, windowMs, email) => !NO_LIMITS && limited(`${name}:${email}`, max, windowMs);
const mailOff = res => res.status(503).json({ error: 'Email sign-up is not available yet. Please use Google or Microsoft.' });
const noticeSent = new Map(); // "you already have an account" emails, at most one per address per 15 minutes

async function sendMail(to, subject, lines) {
  const text = lines.join('\n\n') + '\n\nLeanova Opex Solutions\nhttps://leanovaopexsolutions.com';
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b1b1b">${lines.map(l =>
    `<p>${String(l).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`).replace(/(https:\/\/\S+)/g, '<a href="$1">$1</a>')}</p>`).join('')}<p style="color:#666">Leanova Opex Solutions</p></div>`;
  await mailer.send({ to, subject, text, html });
}

app.post('/api/auth/signup', json, jsonOnly, rate('signup', 10, 3600e3), wrap(async (req, res) => {
  if (!mailer.configured) return mailOff(res);
  const name = String(req.body?.name || '').trim().slice(0, 120), email = cleanEmail(req.body?.email), pw = String(req.body?.password || '');
  if (!name) return res.status(400).json({ error: 'Please enter your name.', field: 'name' });
  if (!emailOk(email)) return res.status(400).json({ error: 'Please enter a valid email address.', field: 'email' });
  const bad = passwordProblem(pw);
  if (bad) return res.status(400).json({ error: bad, field: 'password' });
  if (perEmail('signup-email', 5, 3600e3, email)) return res.status(429).json({ error: 'Too many codes for this email. Please wait an hour and try again.' });
  // the same answer whether or not the email already has an account, so the form does not reveal who has one
  const existing = await store.findUserByEmail(email);
  if (existing) {
    if (!(noticeSent.get(email) > Date.now() - 15 * 60e3)) {
      noticeSent.set(email, Date.now());
      await sendMail(email, 'You already have a Leanova account', [
        'Someone (hopefully you) tried to create a Leanova website account with this email address, but you already have one.',
        existing.pw ? 'Sign in with your password, or use "Forgot password" if you need a new one.'
                    : 'You signed up with Google, Microsoft or Apple. Please use that button to sign in.',
        'If this was not you, you can ignore this email.',
      ]);
    }
    return res.json({ ok: true, step: 'verify' });
  }
  const prev = await store.getPending(email);
  if (prev && prev.sent > Date.now() - RESEND_SECONDS * 1000) return res.json({ ok: true, step: 'verify' });
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0');
  await store.savePending(email, { name, pw: await hashPassword(pw), code: codeHash(email, code), attempts: 0, sent: Date.now(), expires: Date.now() + CODE_MINUTES * 60e3 });
  await sendMail(email, `${code} is your Leanova sign-up code`, [
    `Your code to finish creating your Leanova website account is: ${code}`,
    `It works for ${CODE_MINUTES} minutes. If you did not ask for it, you can ignore this email.`,
  ]);
  res.json({ ok: true, step: 'verify' });
}));

app.post('/api/auth/signup/verify', json, jsonOnly, rate('verify', 30, 15 * 60e3), wrap(async (req, res) => {
  const email = cleanEmail(req.body?.email), code = String(req.body?.code || '').replace(/\s/g, '');
  const p = await store.getPending(email);
  const wrong = () => res.status(400).json({ error: 'That code is not right or has expired. Check the email or ask for a new code.', field: 'code' });
  if (!p || p.expires < Date.now() || p.attempts >= CODE_TRIES || !/^\d{6}$/.test(code)) return wrong();
  if (!crypto.timingSafeEqual(Buffer.from(p.code, 'hex'), Buffer.from(codeHash(email, code), 'hex'))) { await store.countPendingTry(email); return wrong(); }
  let user;
  try { user = await store.createFromPassword({ name: p.name, email, pw: p.pw }); }
  catch { await store.dropPending(email); return res.status(400).json({ error: 'An account with this email already exists. Please sign in.' }); }
  await startSession(req, res, user.id, req.body?.remember !== false);
  res.json({ ok: true });
}));

app.post('/api/auth/login', json, jsonOnly, rate('login-ip', 60, 15 * 60e3), wrap(async (req, res) => {
  const email = cleanEmail(req.body?.email);
  if (perEmail('login', 10, 15 * 60e3, email)) return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes, or use "Forgot password".' });
  const user = email ? await store.findUserByEmail(email) : null;
  if (!(await passwordMatches(req.body?.password, user?.pw)))
    return res.status(400).json({ error: 'Wrong email or password. If you signed up with Google or Microsoft, use that button below.' });
  await startSession(req, res, user.id, req.body?.remember === true);
  res.json({ ok: true });
}));

app.post('/api/auth/forgot', json, jsonOnly, rate('forgot', 10, 3600e3), wrap(async (req, res) => {
  if (!mailer.configured) return mailOff(res);
  const email = cleanEmail(req.body?.email);
  if (!emailOk(email)) return res.status(400).json({ error: 'Please enter a valid email address.', field: 'email' });
  const user = await store.findUserByEmail(email);
  // the same answer either way; at most 3 emails per address an hour
  if (user && !perEmail('forgot-email', 3, 3600e3, email)) {
    if (user.pw) {
      const token = crypto.randomBytes(32).toString('base64url');
      await store.saveReset(token, user.id, Date.now() + RESET_MINUTES * 60e3);
      await sendMail(email, 'Reset your Leanova password', [
        'Open this link to choose a new password for your Leanova website account:',
        `${baseUrl(req)}/?reset=${token}`,
        `The link works once, for ${RESET_MINUTES} minutes. If you did not ask for it, you can ignore this email; your password stays the same.`,
      ]);
    } else {
      // a Google / Microsoft / Apple account gets no password this way: that would join by email
      await sendMail(email, 'Signing in to your Leanova account', [
        'You asked to reset your Leanova website password, but your account has no password: you signed up with Google, Microsoft or Apple.',
        'Please use that button to sign in. Once signed in you can add a password on My account.',
      ]);
    }
  }
  res.json({ ok: true });
}));

app.post('/api/auth/reset', json, jsonOnly, rate('reset', 20, 15 * 60e3), wrap(async (req, res) => {
  const bad = passwordProblem(req.body?.password);
  if (bad) return res.status(400).json({ error: bad, field: 'password' });
  const userId = await store.takeReset(String(req.body?.token || ''));
  if (!userId || !(await store.getUser(userId))) return res.status(400).json({ error: 'This reset link has expired or was already used. Please ask for a new one.' });
  await store.setPassword(userId, await hashPassword(String(req.body.password)));
  await startSession(req, res, userId, true);
  res.json({ ok: true });
}));

// set a password (signed in with Google / Microsoft) or change it (needs the current one)
app.post('/api/auth/password', json, needUser, wrap(async (req, res) => {
  if (req.user.pw && !(await passwordMatches(req.body?.current, req.user.pw)))
    return res.status(400).json({ error: 'Your current password is not right.', field: 'current' });
  const bad = passwordProblem(req.body?.password);
  if (bad) return res.status(400).json({ error: bad, field: 'password' });
  await store.setPassword(req.user.id, await hashPassword(String(req.body.password)));
  await startSession(req, res, req.user.id, true);
  res.json({ ok: true });
}));

// ---------- sign in with Google / Microsoft / Apple ----------
const baseUrl = req => (env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
const callbackUrl = (req, p) => p.configuredRedirect || `${baseUrl(req)}/auth/${p.key}/callback`;
// A sign-in that did not work goes back to the page it started from; the header panel shows the message.
const fail = (res, msg, to = '/') => {
  const [page, hash] = String(to).split('#');
  res.redirect(page + (page.includes('?') ? '&' : '?') + 'signin_error=' + encodeURIComponent(msg) + (hash ? '#' + hash : ''));
};

// /auth/google/start, /auth/microsoft/start, /auth/apple/start
//   ?next=/contact.html  where to return afterwards
//   ?link=1              connect this provider to the account that is signed in
app.get('/auth/:provider/start', rate('signin', 20, 15 * 60e3), wrap(async (req, res) => {
  const p = PROVIDERS.get(req.params.provider);
  if (!p) return res.redirect('/');
  const me = req.query.link ? await currentUser(req) : null;
  if (req.query.link && !me) return fail(res, 'Please sign in first.');
  const redirectUri = callbackUrl(req, p);
  let b;
  try { b = await p.begin(redirectUri); } catch (e) { return fail(res, e.message, me ? '/account.html' : safeNext(req.query.next)); }
  const value = signed.sign({ provider: p.key, state: b.state, nonce: b.nonce, verifier: b.verifier, redirectUri,
    link: me?.id || null, next: safeNext(req.query.next), exp: Date.now() + 10 * 60e3 });
  // Apple answers with a POST from its own site, which only carries SameSite=None cookies
  setCookie(req, res, SIGNIN, value, 600, p.formPost ? { sameSite: 'None', secure: true } : {});
  res.redirect(b.url);
}));

const finishSignIn = wrap(async (req, res) => {
  const p = PROVIDERS.get(req.params.provider);
  if (!p) return res.redirect('/');
  // only Apple answers with a POST; Google and Microsoft must use GET
  if ((req.method === 'POST') !== p.formPost) return res.redirect('/');
  const t = signed.unsign(getCookie(req, SIGNIN));
  setCookie(req, res, SIGNIN, '', 0, p.formPost ? { sameSite: 'None', secure: true } : {});
  const back = t?.link ? '/account.html' : safeNext(t?.next); // where to show a problem
  let who;
  try { who = await p.finish(req.method === 'POST' ? req.body || {} : req.query, t); }
  catch (e) { console.warn(`${p.label} sign-in failed:`, e.message); return fail(res, e.message, back); }
  const identity = { iss: who.iss, sub: who.sub, provider: p.key };

  if (t.link) { // connecting another sign-in button to the account that is signed in
    // t.link comes from the signed cookie set when this signed-in browser pressed "Connect". (Apple's
    // form POST does not carry the SameSite=Lax session cookie, so the session is not re-read here.)
    const me = await store.getUser(t.link);
    if (!me) return fail(res, 'Please sign in first.');
    try { await store.linkIdentity(me.id, identity); } catch (e) { return fail(res, e.message, '/account.html'); }
    return res.redirect('/account.html?connected=' + p.key);
  }

  const known = await store.findUserByIdentity(who.iss, who.sub);
  if (known) { await startSession(req, res, known.id); return res.redirect(t.next); }
  if (!who.email) return fail(res, `${p.label} did not share a verified email address. Please allow email access and try again.`, back);
  let user;
  try { user = await store.createFromIdentity({ name: who.name, email: who.email }, identity); }
  catch (e) {
    // never join a sign-in to an existing account because the email matches
    if (e.message === 'EMAIL_TAKEN') return fail(res, `An account with ${who.email} already exists. Sign in with the button you used before, then connect ${p.label} from My account.`, back);
    return fail(res, e.message, back);
  }
  await startSession(req, res, user.id);
  res.redirect(t.next);
});
app.get('/auth/:provider/callback', finishSignIn);
app.post('/auth/:provider/callback', express.urlencoded({ extended: false, limit: '20kb' }), finishSignIn);

// ---------- the website's own files ----------
// Only public page files are served; the server code, its data and packages never are.
const PUBLIC_EXT = new Set(['.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.mp3', '.mp4', '.webm', '.woff', '.woff2', '.txt', '.xml', '.pdf']);
const PRIVATE = /^\/(server|data|node_modules|\.github|\.git|leanova-voice)(\/|$)|^\/package(-lock)?\.json$/i;
app.use((req, res, next) => {
  let p; try { p = decodeURIComponent(req.path); } catch { return res.status(400).end(); }
  const ext = path.extname(p).toLowerCase();
  if (PRIVATE.test(p) || (ext && !PUBLIC_EXT.has(ext))) return res.status(404).sendFile(path.join(ROOT, 'index.html'));
  next();
});
app.use(express.static(ROOT, { extensions: ['html'], dotfiles: 'deny', index: 'index.html' }));
app.use((req, res) => res.status(404).sendFile(path.join(ROOT, 'index.html')));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Something went wrong. Please try again.' }); });

const port = Number(env.PORT || 8080);
app.listen(port, env.HOST || '0.0.0.0', () => console.log(`Leanova website on port ${port}; sign-in: ${providerList().map(p => p.label).join(', ') || 'off'}`));
