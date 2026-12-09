// Accounts for the Leanova website: people, their connected sign-ins and their sessions.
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
    const empty = { users: [], identities: [], sessions: {} };
    this.d = fs.existsSync(this.file) ? { ...empty, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) } : empty;
    const now = Date.now();
    for (const [k, s] of Object.entries(this.d.sessions)) if (s.expires < now) delete this.d.sessions[k];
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
    if (mine.every(i => i.provider === provider)) throw new Error('This is your only way to sign in, so it cannot be disconnected.');
    this.d.identities = this.d.identities.filter(i => !(i.userId === userId && i.provider === provider));
    await this.persist();
  }

  // ---------- sessions (only a hash of the cookie value is stored) ----------
  async createSession(token, userId, expires) { this.d.sessions[hashToken(token)] = { userId, expires }; await this.persist(); }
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
