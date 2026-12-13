// PillPal WhatsApp server: runs WhatsApp Web (whatsapp-web.js, headless Chrome) linked as an extra
// device of the family's number, and exposes a tiny API that only the PillPal site calls.
// Same approach as LeadsMng. It can't run on Vercel: it keeps a browser and a session on disk.
//
//   ACCESS_TOKEN   required: shared secret, sent by PillPal as "Authorization: Bearer <token>"
//   PORT / HOST    default 3002 / 127.0.0.1 (put Caddy or another HTTPS proxy in front)
//   WWEBJS_AUTH_DIR  where the WhatsApp session is kept (scan the QR once)
//   CHROME_PATH    Chrome/Chromium to use (optional)
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import express from 'express';
import QRCode from 'qrcode';
import wweb from 'whatsapp-web.js';

const { Client, LocalAuth } = wweb;
const PORT = Number(process.env.PORT) || 3002;
const HOST = process.env.HOST || '127.0.0.1';
const ACCESS_TOKEN = process.env.ACCESS_TOKEN || '';
if (!ACCESS_TOKEN) {
  console.error('[wa] ACCESS_TOKEN is required');
  process.exit(1);
}

const state = { status: 'starting', qr: null, me: null, error: null, pairingCode: null };
const set = (patch) => Object.assign(state, patch);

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

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: process.env.WWEBJS_AUTH_DIR || '.wwebjs_auth' }),
  userAgent: userAgent(),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  },
});

client.on('qr', async (qr) => set({ status: 'qr', qr: await QRCode.toDataURL(qr, { margin: 1, width: 280 }), error: null }));
client.on('code', (code) => set({ status: 'qr', qr: null, pairingCode: code }));
client.on('authenticated', () => set({ status: 'authenticated', qr: null, pairingCode: null }));
client.on('auth_failure', (m) => set({ status: 'error', error: `Authentication failed: ${m}` }));
client.on('ready', () => {
  const info = client.info;
  set({ status: 'ready', qr: null, error: null, me: { name: info?.pushname, number: info?.wid?.user } });
  console.log(`[wa] connected as ${info?.pushname} (${info?.wid?.user})`);
});
client.on('disconnected', (reason) => {
  console.warn('[wa] disconnected:', reason);
  set({ status: 'disconnected', me: null, error: String(reason) });
  setTimeout(() => restart(), 3000); // shows a new QR
});

async function start() {
  set({ status: 'starting', error: null, pairingCode: null });
  try {
    await client.initialize();
  } catch (err) {
    console.error('[wa] failed to start:', err);
    set({ status: 'error', error: err.message });
  }
}
async function restart() {
  try {
    await client.destroy();
  } catch {
    /* ignore */
  }
  start();
}

// whatsapp-web.js starts some promises without awaiting them: log instead of crashing.
process.on('unhandledRejection', (err) => console.error('[wa] unhandled:', err));

const app = express();
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true, status: state.status }));

app.use((req, res, next) => {
  const given = Buffer.from((req.headers.authorization || '').replace(/^Bearer /, ''));
  const want = Buffer.from(ACCESS_TOKEN);
  if (given.length === want.length && crypto.timingSafeEqual(given, want)) return next();
  res.status(401).json({ error: 'unauthorized' });
});

app.get('/status', (req, res) => res.json(state));

app.post('/send', async (req, res) => {
  const to = String(req.body?.to || '');
  const text = String(req.body?.text || '').trim();
  if (!/^\d{8,15}@c\.us$/.test(to) || !text) return res.status(400).json({ error: 'bad request' });
  if (state.status !== 'ready') return res.status(409).json({ error: 'WhatsApp is not connected' });
  try {
    await client.sendMessage(to, text);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Link with a phone number instead of the QR: the 8-letter code then shows in PillPal's settings.
app.post('/pair', async (req, res) => {
  const number = String(req.body?.phone || '').replace(/\D/g, '');
  if (state.status === 'ready') return res.status(409).json({ error: 'already connected' });
  client.options.pairWithPhoneNumber = { ...client.options.pairWithPhoneNumber, phoneNumber: number };
  set({ pairingCode: null });
  restart();
  res.json({ ok: true });
});

app.post('/logout', async (req, res) => {
  try {
    await client.logout();
  } catch (err) {
    console.warn('[wa] logout:', err.message);
  }
  set({ status: 'disconnected', me: null });
  restart();
  res.json({ ok: true });
});

app.post('/restart', (req, res) => {
  restart();
  res.json({ ok: true });
});

app.listen(PORT, HOST, () => console.log(`[wa] listening on http://${HOST}:${PORT}`));
start();
