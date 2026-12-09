// Accounts for the Leanova website: people, their connected sign-ins, passwords (scrypt hashes only),
// sign-up codes, password-reset links and sessions.
// One JSON file (DB_FILE). On Azure App Service put it under /home (kept across restarts and
// deployments) and run ONE instance: the file is not shared safely between several instances.
// Every write is awaited and written atomically (temp file + rename).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const hashToken = t => crypto.createHash('sha256').update(String(t)).digest('hex');
const clone = v => (v == null ? v : structuredClone(v));

export class Store {
  constructor(file) { this.file = file; this.chain = Promise.resolve(); }

  async init() {
    const empty = { users: [], identities: [], sessions: {}, pending: {}, resets: {} };
    this.d = fs.existsSync(this.file) ? { ...empty, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) } : empty;
    const now = Date.now();
    for (const bag of [this.d.sessions, this.d.pending, this.d.resets])
      for (const [k, v] of Object.entries(bag)) if (v.expires < now) delete bag[k];
    await this.persist();
    return this;
  }

  persist() {
    const snapshot = JSON.stringify(this.d, null, 2);
    this.chain = this.chain.then(async () => {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.${process.pid}.tmp`;
      await fs.promises.writeFile(tmp, snapshot);
      await fs.promises.rename(tmp, this.file);
    });
    return this.chain; // callers await this, so a failed write is reported, not hidden
  }

  // ---------- people ----------
  async getUser(id) { return clone(this.d.users.find(u => u.id === id)); }
  async emailInUse(email) { return !!email && this.d.users.some(u => u.email === email); }
  async findUserByEmail(email) { return clone(this.d.users.find(u => u.email === email)); }
  async setPassword(id, pw) {
    const u = this.d.users.find(x => x.id === id);
    if (!u) return;
    u.pw = pw; u.pwChanged = Date.now();
    // a new password signs out every other device
    for (const [k, s] of Object.entries(this.d.sessions)) if (s.userId === id) delete this.d.sessions[k];
    await this.persist();
  }

  // ---------- email + password sign-up: waits for the emailed code ----------
  async savePending(email, data) { this.d.pending[email] = data; await this.persist(); }
  async getPending(email) { return clone(this.d.pending[email]); }
  async countPendingTry(email) { const p = this.d.pending[email]; if (p) { p.attempts = (p.attempts || 0) + 1; await this.persist(); } }
  async dropPending(email) { delete this.d.pending[email]; await this.persist(); }
  // the code is right: create the account (refused if the email was taken meanwhile)
  async createFromPassword({ name, email, pw }) {
    if (this.d.users.some(u => u.email === email)) throw new Error('EMAIL_TAKEN');
    const user = { id: crypto.randomUUID(), name: String(name || '').slice(0, 120), email, pw, emailVerified: true, created: Date.now() };
    this.d.users.push(user);
    delete this.d.pending[email];
    await this.persist();
    return clone(user);
  }

  // ---------- password reset links (only a hash of the link's token is stored) ----------
  async saveReset(token, userId, expires) {
    for (const [k, r] of Object.entries(this.d.resets)) if (r.userId === userId) delete this.d.resets[k]; // only the newest link works
    this.d.resets[hashToken(token)] = { userId, expires };
    await this.persist();
  }
  async takeReset(token) {
    const k = hashToken(token), r = this.d.resets[k];
    if (!r) return null;
    delete this.d.resets[k];
    await this.persist();
    return r.expires > Date.now() ? r.userId : null;
  }

  // A new person from their first verified sign-in. The check and both inserts run with no await in
  // between, so two requests cannot both pass. Refuses when the sign-in or the email is already used:
  // a sign-in is never joined to an existing account because the email matches.
  async createFromIdentity({ name, email }, { iss, sub, provider }) {
    if (this.d.identities.some(i => i.iss === iss && i.sub === sub)) throw new Error('This sign-in is already connected to an account.');
    if (email && this.d.users.some(u => u.email === email)) throw new Error('EMAIL_TAKEN');
    const user = { id: crypto.randomUUID(), name: String(name || '').slice(0, 120), email, created: Date.now() };
    this.d.users.push(user);
    this.d.identities.push({ iss, sub, provider, userId: user.id, created: Date.now() });
    await this.persist();
    return clone(user);
  }

  async deleteUser(id) {
    this.d.users = this.d.users.filter(u => u.id !== id);
    this.d.identities = this.d.identities.filter(i => i.userId !== id);
    for (const [k, s] of Object.entries(this.d.sessions)) if (s.userId === id) delete this.d.sessions[k];
    for (const [k, r] of Object.entries(this.d.resets)) if (r.userId === id) delete this.d.resets[k];
    await this.persist();
  }

  // ---------- connected sign-ins (issuer + subject, never email) ----------
  async findUserByIdentity(iss, sub) {
    const i = this.d.identities.find(x => x.iss === iss && x.sub === sub);
    return i ? this.getUser(i.userId) : null;
  }
  async linkIdentity(userId, { iss, sub, provider }) {
    const i = this.d.identities.find(x => x.iss === iss && x.sub === sub);
    if (i && i.userId !== userId) throw new Error('This sign-in is already connected to another account.');
    if (!i) {
      // one sign-in per provider per account keeps the account page simple
      if (this.d.identities.some(x => x.userId === userId && x.provider === provider))
        throw new Error('A different account from this provider is already connected. Disconnect it first.');
      this.d.identities.push({ iss, sub, provider, userId, created: Date.now() });
      await this.persist();
    }
  }
  async listProviders(userId) {
    return [...new Set(this.d.identities.filter(i => i.userId === userId).map(i => i.provider))];
  }
  async unlinkProvider(userId, provider) {
    const mine = this.d.identities.filter(i => i.userId === userId);
    if (!mine.some(i => i.provider === provider)) return;
    const hasPassword = !!this.d.users.find(u => u.id === userId)?.pw;
    if (!hasPassword && mine.every(i => i.provider === provider)) throw new Error('This is your only way to sign in, so it cannot be disconnected.');
    this.d.identities = this.d.identities.filter(i => !(i.userId === userId && i.provider === provider));
    await this.persist();
  }

  // ---------- sessions (only a hash of the cookie value is stored) ----------
  async createSession(token, userId, expires, remember = true) { this.d.sessions[hashToken(token)] = { userId, expires, remember }; await this.persist(); }
  async getSession(token) {
    const s = this.d.sessions[hashToken(token)];
    return s && s.expires > Date.now() ? clone(s) : null;
  }
  async extendSession(token, expires) {
    const s = this.d.sessions[hashToken(token)];
    if (s) { s.expires = expires; await this.persist(); }
  }
  async deleteSession(token) { delete this.d.sessions[hashToken(token)]; await this.persist(); }
}
