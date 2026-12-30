import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Load public Firebase Web API key from applet config to verify caller ID tokens
let firebaseApiKey = process.env.FIREBASE_API_KEY || '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!firebaseApiKey && fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
    firebaseApiKey = parsed.apiKey || '';
  }
} catch {
  // Ignore config read failure
}

interface VerifiedUser {
  uid: string;
  email: string;
}

interface AuthedRequest extends Request {
  authUser?: VerifiedUser;
}

interface OtpRecord {
  uid: string;
  refNo: string;
  targetType: string;
  salt: string;
  hash: string;
  expiresAt: number;
  attempts: number;
}

const otpStore = new Map<string, OtpRecord>();
const otpSendHistory = new Map<string, number[]>();
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const RATE_WINDOW_MS = 5 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 6;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseRecipientEmails(raw: unknown, fallback?: string): string[] {
  const input = typeof raw === 'string' && raw.trim() ? raw : fallback || '';
  const list = input
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => EMAIL_RE.test(e));
  return Array.from(new Set(list)).slice(0, 5);
}

function hashWithSalt(code: string, salt: string): string {
  return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

function cleanupExpiredOtps() {
  const now = Date.now();
  for (const [id, rec] of otpStore.entries()) {
    if (rec.expiresAt <= now) otpStore.delete(id);
  }
  for (const [uid, timestamps] of otpSendHistory.entries()) {
    const fresh = timestamps.filter((t) => now - t < RATE_WINDOW_MS);
    if (fresh.length === 0) otpSendHistory.delete(uid);
    else otpSendHistory.set(uid, fresh);
  }
}

setInterval(cleanupExpiredOtps, 60_000).unref();

function getEmailProvider(): { provider: 'gmail' | 'resend' | 'none'; senderHint: string } {
  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (gmailUser && gmailPass) {
    const [u, d] = gmailUser.split('@');
    const masked = u && d ? `${u.slice(0, 2)}***@${d}` : 'Gmail SMTP';
    return { provider: 'gmail', senderHint: masked };
  }
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const from = (process.env.EMAIL_FROM || 'onboarding@resend.dev').trim();
    return { provider: 'resend', senderHint: from };
  }
  return { provider: 'none', senderHint: '' };
}

async function sendEmail(params: {
  to: string[];
  subject: string;
  text: string;
  html: string;
}): Promise<{ provider: 'gmail' | 'resend' }> {
  const { provider } = getEmailProvider();
  if (provider === 'gmail') {
    const gmailUser = (process.env.GMAIL_USER || '').trim();
    const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: gmailUser, pass: gmailPass },
    });
    await transporter.sendMail({
      from: `"FASHION & FABRIC" <${gmailUser}>`,
      to: params.to.join(', '),
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return { provider: 'gmail' };
  }

  if (provider === 'resend') {
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const from = (process.env.EMAIL_FROM || 'FASHION & FABRIC <onboarding@resend.dev>').trim();
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      }),
    });
    if (!resp.ok) {
      const errBody = await resp.text();
      throw new Error(`Resend API error (${resp.status}): ${errBody.slice(0, 200)}`);
    }
    return { provider: 'resend' };
  }

  throw new Error('EMAIL_NOT_CONFIGURED');
}

async function requireFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match) {
    res.status(401).json({ ok: false, error: 'Sign in required to send OTP or alerts.' });
    return;
  }
  if (!firebaseApiKey) {
    res.status(500).json({ ok: false, error: 'Auth verification is not configured on the server.' });
    return;
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: match[1] }),
      }
    );
    if (!resp.ok) {
      res.status(401).json({ ok: false, error: 'Invalid or expired session. Please sign in again.' });
      return;
    }
    const data = (await resp.json()) as { users?: { localId?: string; email?: string }[] };
    const u = data.users?.[0];
    if (!u?.localId) {
      res.status(401).json({ ok: false, error: 'Invalid user token.' });
      return;
    }
    req.authUser = { uid: u.localId, email: u.email || '' };
    next();
  } catch {
    res.status(502).json({ ok: false, error: 'Unable to verify authentication right now.' });
  }
}

function buildBrandedEmailHtml(title: string, badge: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#EEF2F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E2E8F0;">
    <div style="background:#071525;padding:20px 24px;border-bottom:3px solid #D4A94B;">
      <div style="font-size:11px;letter-spacing:2px;color:#E6C36B;font-weight:700;text-transform:uppercase;">${escapeHtml(badge)}</div>
      <div style="font-size:20px;font-weight:800;color:#FFFFFF;margin-top:4px;">FASHION &amp; FABRIC</div>
      <div style="font-size:11px;color:#CBD5E1;margin-top:2px;">A Multi Brand Store · Lohawat</div>
    </div>
    <div style="padding:24px;">
      <h2 style="margin:0 0 12px 0;font-size:16px;font-weight:800;color:#0B1E36;">${escapeHtml(title)}</h2>
      ${bodyHtml}
    </div>
    <div style="padding:14px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;">
      Automated security message from Fashion &amp; Fabric showroom system. Do not share OTP codes with anyone unauthorized.
    </div>
  </div>
</body>
</html>`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/email/status', requireFirebaseAuth, (_req: AuthedRequest, res: Response) => {
    const { provider, senderHint } = getEmailProvider();
    res.json({
      ok: true,
      configured: provider !== 'none',
      provider,
      senderHint,
    });
  });

  app.post('/api/email/send-otp', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
    cleanupExpiredOtps();
    const user = req.authUser!;
    const { provider } = getEmailProvider();
    if (provider === 'none') {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'Auto email is not configured yet. Add GMAIL_USER & GMAIL_APP_PASSWORD (or RESEND_API_KEY) in AI Studio Secrets.',
      });
      return;
    }

    const recentSends = (otpSendHistory.get(user.uid) || []).filter((t) => Date.now() - t < RATE_WINDOW_MS);
    if (recentSends.length >= MAX_SENDS_PER_WINDOW) {
      res.status(429).json({
        ok: false,
        configured: true,
        error: 'Too many OTP requests. Please wait a few minutes and try again.',
      });
      return;
    }

    const targetType = String(req.body?.targetType || 'BILL').slice(0, 20).toUpperCase();
    const refNo = String(req.body?.refNo || '').trim().slice(0, 60);
    const targetLabel = String(req.body?.targetLabel || '').trim().slice(0, 260);
    const requestedBy = String(req.body?.requestedBy || user.email || 'Staff').trim().slice(0, 100);
    const requestedRole = String(req.body?.requestedRole || 'STAFF').trim().slice(0, 40);
    const recipients = parseRecipientEmails(req.body?.to, user.email);

    if (!refNo || recipients.length === 0) {
      res.status(400).json({ ok: false, configured: true, error: 'Missing reference number or valid admin email address.' });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashWithSalt(code, salt);
    const requestId = `otp_${crypto.randomBytes(12).toString('hex')}`;
    const expiresAt = Date.now() + OTP_TTL_MS;

    const subject = `[OTP ${code}] Delete Authorization — ${targetType} ${refNo}`;
    const text = [
      'FASHION & FABRIC — DELETE OTP AUTHORIZATION',
      '',
      `Action: Permanently Delete ${targetType}`,
      `Reference: ${refNo}`,
      `Details: ${targetLabel || '-'}`,
      `Requested By: ${requestedBy} (${requestedRole})`,
      '',
      `6-Digit Admin OTP: ${code}`,
      'Valid for: 5 minutes',
      '',
      'Share this OTP only if you approve this permanent deletion.',
    ].join('\n');

    const html = buildBrandedEmailHtml(
      `Delete Authorization Required — ${targetType} ${refNo}`,
      'SECURITY OTP',
      `
      <p style="margin:0 0 16px 0;font-size:13px;line-height:1.5;color:#334155;">
        Someone requested to <strong>permanently delete</strong> a record in your showroom ERP. Use the one-time password below to authorize it:
      </p>
      <div style="text-align:center;margin:20px 0;padding:18px;background:#FFFBEB;border:2px dashed #D4A94B;border-radius:10px;">
        <div style="font-size:10px;font-weight:700;letter-spacing:1.5px;color:#92400E;text-transform:uppercase;">6-Digit Admin OTP</div>
        <div style="font-family:'Courier New',monospace;font-size:34px;font-weight:900;letter-spacing:8px;color:#0B1E36;margin-top:6px;">${code}</div>
        <div style="font-size:11px;color:#78350F;margin-top:6px;">Expires in 5 minutes</div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:12px;">
        <tr><td style="padding:6px 0;color:#64748B;width:120px;">Action</td><td style="padding:6px 0;font-weight:700;color:#0F172A;">Delete ${escapeHtml(targetType)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748B;">Reference</td><td style="padding:6px 0;font-family:monospace;font-weight:700;color:#0284C7;">${escapeHtml(refNo)}</td></tr>
        <tr><td style="padding:6px 0;color:#64748B;">Details</td><td style="padding:6px 0;color:#0F172A;">${escapeHtml(targetLabel || '-')}</td></tr>
        <tr><td style="padding:6px 0;color:#64748B;">Requested By</td><td style="padding:6px 0;color:#0F172A;">${escapeHtml(requestedBy)} (${escapeHtml(requestedRole)})</td></tr>
      </table>
      `
    );

    try {
      const sent = await sendEmail({ to: recipients, subject, text, html });
      otpStore.set(requestId, {
        uid: user.uid,
        refNo,
        targetType,
        salt,
        hash,
        expiresAt,
        attempts: 0,
      });
      recentSends.push(Date.now());
      otpSendHistory.set(user.uid, recentSends);

      res.json({
        ok: true,
        configured: true,
        requestId,
        expiresAt,
        sentTo: recipients,
        provider: sent.provider,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Email delivery failed';
      console.error('OTP Email Error:', msg);
      res.status(502).json({
        ok: false,
        configured: true,
        error: 'Could not deliver OTP email. Please verify your Gmail App Password or Resend API key in Secrets.',
      });
    }
  });

  app.post('/api/email/verify-otp', requireFirebaseAuth, (req: AuthedRequest, res: Response) => {
    cleanupExpiredOtps();
    const user = req.authUser!;
    const requestId = String(req.body?.requestId || '').trim();
    const code = String(req.body?.code || '').replace(/\D/g, '');

    if (!requestId || code.length !== 6) {
      res.status(400).json({ ok: false, error: 'Enter the 6-digit OTP sent to admin email.' });
      return;
    }

    const rec = otpStore.get(requestId);
    if (!rec) {
      res.status(404).json({ ok: false, error: 'OTP expired or not found. Click "Send OTP Again".' });
      return;
    }
    if (rec.uid !== user.uid) {
      res.status(403).json({ ok: false, error: 'OTP request does not belong to this session.' });
      return;
    }
    if (Date.now() > rec.expiresAt) {
      otpStore.delete(requestId);
      res.status(410).json({ ok: false, error: 'OTP expired. Click "Send OTP Again".' });
      return;
    }

    const expectedBuf = Buffer.from(rec.hash, 'hex');
    const actualBuf = Buffer.from(hashWithSalt(code, rec.salt), 'hex');
    const matched = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!matched) {
      rec.attempts += 1;
      if (rec.attempts >= MAX_OTP_ATTEMPTS) {
        otpStore.delete(requestId);
        res.status(429).json({ ok: false, error: 'Too many wrong attempts. Please generate a new OTP.' });
        return;
      }
      res.status(400).json({
        ok: false,
        error: `Incorrect OTP. ${MAX_OTP_ATTEMPTS - rec.attempts} attempts left.`,
      });
      return;
    }

    otpStore.delete(requestId);
    res.json({ ok: true });
  });

  app.post('/api/email/send-alert', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const { provider } = getEmailProvider();
    if (provider === 'none') {
      res.status(503).json({ ok: false, configured: false, error: 'Auto email is not configured.' });
      return;
    }

    const subject = String(req.body?.subject || 'Showroom Alert').trim().slice(0, 140);
    const refNo = String(req.body?.refNo || '').trim().slice(0, 60);
    const summary = String(req.body?.summary || '').trim().slice(0, 500);
    const actor = String(req.body?.actor || user.email || 'Staff').trim().slice(0, 120);
    const recipients = parseRecipientEmails(req.body?.to, user.email);

    if (!summary || recipients.length === 0) {
      res.status(400).json({ ok: false, error: 'Missing alert message or valid email.' });
      return;
    }

    const text = [
      'FASHION & FABRIC — ADMIN ALERT',
      '',
      `Reference: ${refNo || '-'}`,
      `By: ${actor}`,
      `Details: ${summary}`,
    ].join('\n');

    const html = buildBrandedEmailHtml(
      subject,
      'ADMIN ALERT',
      `
      <p style="margin:0 0 14px 0;font-size:13px;line-height:1.55;color:#1E293B;">${escapeHtml(summary)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:12px;background:#F8FAFC;border-radius:8px;">
        <tr><td style="padding:8px 12px;color:#64748B;width:110px;">Reference</td><td style="padding:8px 12px;font-family:monospace;font-weight:700;color:#0284C7;">${escapeHtml(refNo || '-')}</td></tr>
        <tr><td style="padding:8px 12px;color:#64748B;">Action By</td><td style="padding:8px 12px;font-weight:600;color:#0F172A;">${escapeHtml(actor)}</td></tr>
        <tr><td style="padding:8px 12px;color:#64748B;">Time</td><td style="padding:8px 12px;color:#0F172A;">${escapeHtml(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))}</td></tr>
      </table>
      `
    );

    try {
      const sent = await sendEmail({ to: recipients, subject: `[F&F Alert] ${subject}`, text, html });
      res.json({ ok: true, configured: true, sentTo: recipients, provider: sent.provider });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Alert email failed';
      console.error('Alert Email Error:', msg);
      res.status(502).json({ ok: false, configured: true, error: 'Could not deliver alert email.' });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const { provider } = getEmailProvider();
    console.log(`FASHION & FABRIC server listening on http://0.0.0.0:${PORT} (email: ${provider})`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
