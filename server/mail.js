// Sends the website's own emails (sign-up codes, password resets) with Azure Communication Services Email.
// The Web App signs in to it with its managed identity, so there is no email key or password to keep:
//   ACS_ENDPOINT  https://<name>.<region>.communication.azure.com
//   MAIL_SENDER   DoNotReply@<domain>  (a sender address of the email domain linked to that resource)
// Without these, email sign-up is switched off in production; in development the email is printed instead.
import fs from 'node:fs';

export function createMailer(env = process.env) {
  const endpoint = String(env.ACS_ENDPOINT || '').replace(/\/$/, '');
  const sender = env.MAIL_SENDER || '';
  const testOutbox = env.NODE_ENV === 'test' ? env.MAIL_OUTBOX : '';
  const devPrint = env.NODE_ENV !== 'production' && !testOutbox;
  const configured = !!(endpoint && sender) || !!testOutbox || devPrint;

  // a token for Azure Communication Services from the App Service managed identity
  let cached = { token: '', exp: 0 };
  async function token() {
    if (cached.token && cached.exp - Date.now() > 5 * 60e3) return cached.token;
    if (!env.IDENTITY_ENDPOINT || !env.IDENTITY_HEADER) throw new Error('No managed identity on this Web App.');
    const u = new URL(env.IDENTITY_ENDPOINT);
    u.searchParams.set('resource', 'https://communication.azure.com');
    u.searchParams.set('api-version', '2019-08-01');
    const r = await fetch(u, { headers: { 'X-IDENTITY-HEADER': env.IDENTITY_HEADER }, signal: AbortSignal.timeout(8000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error('Could not get a token for the email service.');
    cached = { token: j.access_token, exp: Number(j.expires_on) * 1000 || Date.now() + 30 * 60e3 };
    return cached.token;
  }

  async function send({ to, subject, text, html }) {
    if (testOutbox) { fs.appendFileSync(testOutbox, JSON.stringify({ to, subject, text }) + '\n'); return; }
    if (!(endpoint && sender)) {
      if (devPrint) { console.log(`[mail to ${to}] ${subject}\n${text}`); return; }
      throw new Error('Email is not set up.');
    }
    const r = await fetch(`${endpoint}/emails:send?api-version=2023-03-31`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderAddress: sender,
        recipients: { to: [{ address: to }] },
        content: { subject, plainText: text, html },
        userEngagementTrackingDisabled: true,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (r.status !== 202) throw new Error(`Email service answered ${r.status}.`);
  }
  return { configured, send };
}
