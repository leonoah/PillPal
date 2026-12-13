// PillPal WhatsApp server: runs WhatsApp Web (whatsapp-web.js, headless Chrome) linked as an extra
// device, and exposes a tiny API that only the PillPal site calls. It can't run on Vercel: it keeps
// browsers and sessions on disk.
//
// Every PillPal user links their own WhatsApp: each one is a separate session, named by the user's
// id, so reminders for a family go out from the number of the parent who connected it.
// The session "default" is the original single-number setup (kept so an existing link keeps working).
//
//   ACCESS_TOKEN     required: shared secret, sent by PillPal as "Authorization: Bearer <token>"
//   PORT / HOST      default 3002 / 127.0.0.1 (put Caddy or another HTTPS proxy in front)
//   WWEBJS_AUTH_DIR  where the WhatsApp sessions are kept
//   CHROME_PATH      Chrome/Chromium to use (optional)
//   MAX_SESSIONS     how many WhatsApp browsers may run at once (each takes ~200-300 MB of memory). Default 8.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import express from 'express';
import QRCode from 'qrcode';
import wweb from 'whatsapp-web.js';

const { Client, LocalAuth } = wweb;
const PORT = Number(process.env.PORT) || 3002;
const HOST = process.env.HOST || '127.0.0.1';
const ACCESS_TOKEN = process.env.ACCESS_TOKEN || '';
const AUTH_DIR = process.env.WWEBJS_AUTH_DIR || '.wwebjs_auth';
const MAX_SESSIONS = Number(process.env.MAX_SESSIONS) || 8;
// A QR nobody scans closes after this long, so an abandoned connect doesn't keep a browser running.
const QR_IDLE_MS = 10 * 60 * 1000;
if (!ACCESS_TOKEN) {
  console.error('[wa] ACCESS_TOKEN is required');
  process.exit(1);
}

// whatsapp-web.js pretends to be an old Chrome by default, and WhatsApp refuses to link it.
function userAgent() {
  if (process.env.WA_USER_AGENT) return process.env.WA_USER_AGENT;
  let major = 143;
  try {
    if (process.env.CHROME_PATH) {
      const v = execFileSync(process.env.CHROME_PATH, ['--version'], { encoding: 'utf8', timeout: 15000 });
      major = Number(v.match(/(\d+)\.\d+\.\d+/)?.[1]) || major;
    }
  } catch {
    /* keep the default */
  }
  return `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}
const UA = userAgent();

const validId = (id) => /^[A-Za-z0-9_-]{1,64}$/.test(id);
/** LocalAuth keeps "default" in <dir>/session (the original layout) and others in <dir>/session-<id>. */
const sessionDir = (id) => path.join(AUTH_DIR, id === 'default' ? 'session' : `session-${id}`);
const hasSavedLogin = (id) => fs.existsSync(sessionDir(id));

/** @type {Map<string, Session>} */
const sessions = new Map();

class Session {
  constructor(id) {
    this.id = id;
    this.state = { status: 'starting', qr: null, me: null, error: null, pairingCode: null };
    this.idleTimer = null;
    this.client = null;
    this.pairPhone = null;
  }

  set(patch) {
    Object.assign(this.state, patch);
    clearTimeout(this.idleTimer);
    if (this.state.status === 'qr') this.idleTimer = setTimeout(() => this.stop('qr-timeout'), QR_IDLE_MS);
  }

  build() {
    const client = new Client({
      authStrategy: new LocalAuth(this.id === 'default' ? { dataPath: AUTH_DIR } : { dataPath: AUTH_DIR, clientId: this.id }),
      userAgent: UA,
      ...(this.pairPhone ? { pairWithPhoneNumber: { phoneNumber: this.pairPhone } } : {}),
      puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
        ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
      },
    });
    client.on('qr', async (qr) => this.set({ status: 'qr', qr: await QRCode.toDataURL(qr, { margin: 1, width: 280 }), error: null }));
    client.on('code', (code) => this.set({ status: 'qr', qr: null, pairingCode: code }));
    client.on('authenticated', () => this.set({ status: 'authenticated', qr: null, pairingCode: null }));
    client.on('auth_failure', (m) => this.set({ status: 'error', error: `Authentication failed: ${m}` }));
    client.on('ready', () => {
      const info = client.info;
      this.set({ status: 'ready', qr: null, error: null, me: { name: info?.pushname, number: info?.wid?.user } });
      console.log(`[wa:${this.id}] connected (${info?.wid?.user})`);
    });
    client.on('disconnected', (reason) => {
      console.warn(`[wa:${this.id}] disconnected:`, reason);
      this.set({ status: 'disconnected', me: null, error: String(reason) });
      // Logged out from the phone: free the browser; the user reconnects from PillPal when they want.
      this.stop('disconnected', { keepState: true });
    });
    return client;
  }

  async start() {
    this.set({ status: 'starting', error: null, pairingCode: null, qr: null });
    this.client = this.build();
    try {
      await this.client.initialize();
    } catch (err) {
      console.error(`[wa:${this.id}] failed to start:`, err.message);
      this.set({ status: 'error', error: err.message });
    }
  }

  async stop(reason, { keepState = false } = {}) {
    clearTimeout(this.idleTimer);
    const c = this.client;
    this.client = null;
    if (c) {
      try {
        await c.destroy();
      } catch {
        /* ignore */
      }
    }
    if (!keepState) this.set({ status: reason === 'qr-timeout' ? 'idle' : 'disconnected', qr: null, pairingCode: null });
  }

  async restart() {
    await this.stop('restart', { keepState: true });
    await this.start();
  }
}

const running = () => [...sessions.values()].filter((s) => s.client).length;

/** The session for an id, started if it isn't running. Returns null when the server is full. */
function ensure(id) {
  let s = sessions.get(id);
  if (!s) {
    s = new Session(id);
    sessions.set(id, s);
  }
  if (!s.client) {
    if (running() >= MAX_SESSIONS) return null;
    s.start();
  }
  return s;
}

// whatsapp-web.js starts some promises without awaiting them: log instead of crashing.
process.on('unhandledRejection', (err) => console.error('[wa] unhandled:', err));

const app = express();
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true, sessions: sessions.size, running: running(), max: MAX_SESSIONS }));

app.use((req, res, next) => {
  const given = Buffer.from((req.headers.authorization || '').replace(/^Bearer /, ''));
  const want = Buffer.from(ACCESS_TOKEN);
  if (given.length === want.length && crypto.timingSafeEqual(given, want)) return next();
  res.status(401).json({ error: 'unauthorized' });
});

const router = express.Router({ mergeParams: true });
router.use((req, res, next) => (validId(req.params.id) ? next() : res.status(400).json({ error: 'bad session id' })));

// Status only; doesn't start a browser unless this user already linked WhatsApp before.
router.get('/status', (req, res) => {
  const { id } = req.params;
  const s = sessions.get(id);
  if (s) return res.json(s.state);
  if (hasSavedLogin(id)) {
    const started = ensure(id);
    return res.json(started ? started.state : { status: 'full' });
  }
  res.json({ status: 'idle' });
});

// Start linking (shows a QR) or reconnect a saved login.
router.post('/connect', (req, res) => {
  const s = ensure(req.params.id);
  if (!s) return res.status(503).json({ error: 'full', status: 'full' });
  res.json(s.state);
});

router.post('/send', async (req, res) => {
  const { id } = req.params;
  const to = String(req.body?.to || '');
  const text = String(req.body?.text || '').trim();
  if (!/^\d{8,15}@c\.us$/.test(to) || !text) return res.status(400).json({ error: 'bad request' });
  let s = sessions.get(id);
  if ((!s || !s.client) && hasSavedLogin(id)) s = ensure(id);
  if (!s || s.state.status !== 'ready') return res.status(409).json({ error: 'WhatsApp is not connected' });
  try {
    await s.client.sendMessage(to, text);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Link with a phone number instead of the QR: the 8-letter code then shows in PillPal's settings.
router.post('/pair', async (req, res) => {
  const number = String(req.body?.phone || '').replace(/\D/g, '');
  let s = sessions.get(req.params.id);
  if (s?.state.status === 'ready') return res.status(409).json({ error: 'already connected' });
  if (!s) {
    s = new Session(req.params.id);
    sessions.set(s.id, s);
  }
  if (!s.client && running() >= MAX_SESSIONS) return res.status(503).json({ error: 'full' });
  s.pairPhone = number;
  s.restart();
  res.json({ ok: true });
});

router.post('/logout', async (req, res) => {
  const s = sessions.get(req.params.id);
  if (s?.client) {
    try {
      await s.client.logout();
    } catch (err) {
      console.warn(`[wa:${s.id}] logout:`, err.message);
    }
    await s.stop('logout');
  }
  fs.rmSync(sessionDir(req.params.id), { recursive: true, force: true });
  sessions.delete(req.params.id);
  res.json({ ok: true, status: 'idle' });
});

router.post('/restart', (req, res) => {
  const s = sessions.get(req.params.id);
  if (!s) return res.json(ensure(req.params.id)?.state ?? { status: 'full' });
  if (!s.client && running() >= MAX_SESSIONS) return res.status(503).json({ error: 'full' });
  s.restart();
  res.json({ ok: true });
});

app.use('/s/:id', router);

// The original single-number API, kept for an older PillPal deploy: it means the "default" session.
app.get('/status', (req, res) => res.json(ensure('default')?.state ?? { status: 'full' }));
app.post(['/send', '/pair', '/logout', '/restart'], (req, res, next) => {
  req.url = `/s/default${req.path}`;
  next();
});
app.use('/s/:id', router);

app.listen(PORT, HOST, () => console.log(`[wa] listening on http://${HOST}:${PORT}`));

// Bring back every WhatsApp that was linked before a restart.
try {
  for (const name of fs.readdirSync(AUTH_DIR)) {
    const id = name === 'session' ? 'default' : name.startsWith('session-') ? name.slice(8) : null;
    if (id && validId(id) && running() < MAX_SESSIONS) ensure(id);
  }
} catch {
  /* no sessions yet */
}
