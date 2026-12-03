import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT =
  process.env.NODE_ENV === 'production'
    ? Number(process.env.PORT) || 3000
    : 3000;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Load Firebase public Web API key once for server-side ID token verification via Identity Toolkit
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let FIREBASE_WEB_API_KEY = '';
try {
  const cfg = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as { apiKey?: string };
  FIREBASE_WEB_API_KEY = typeof cfg.apiKey === 'string' ? cfg.apiKey : '';
} catch {
  FIREBASE_WEB_API_KEY = '';
}

// Ephemeral HMAC key if no session secret is injected
const SERVER_HMAC_SECRET = process.env.WEBHOOK_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

function isValidEmail(email: string): boolean {
  return email.length >= 5 && email.length <= 200 && EMAIL_REGEX.test(email);
}

function sanitizeHeaderText(val: string, maxLen: number): string {
  return val.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Simple sliding-window rate limiter per IP for API protection
const rateWindowMs = 60_000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function pruneStores() {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
  if (otpStore.size > 2000) {
    for (const [k, v] of otpStore.entries()) {
      if (now > v.expiresAt) otpStore.delete(k);
    }
  }
}

function rateLimit(maxRequests: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    pruneStores();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + rateWindowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Trop de requêtes. Veuillez patienter une minute.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

// Ephemeral 2FA email verification code store (5 min TTL)
const otpStore = new Map<string, { codeHash: string; expiresAt: number; attempts: number }>();

function hashOtp(email: string, code: string): string {
  return crypto
    .createHmac('sha256', SERVER_HMAC_SECRET)
    .update(`${email.toLowerCase()}:${code}`)
    .digest('hex');
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseCaller(req: Request): Promise<VerifiedFirebaseUser | null> {
  const authHeader = req.header('authorization') || '';
  if (!authHeader.startsWith('Bearer ') || !FIREBASE_WEB_API_KEY) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    return null;
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email) return null;
    return {
      uid: user.localId,
      email: user.email.toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

function getPayPalBaseUrl(): string {
  return process.env.PAYPAL_MODE === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

async function getPayPalAccessToken(): Promise<string | null> {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error(`PayPal auth failed (${response.status})`);
  }
  const data = (await response.json()) as { access_token?: string };
  return data.access_token || null;
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ delivered: boolean; mode: 'live_email_api' | 'pending_email_config' }> {
  const apiKey = process.env.EMAIL_API_KEY;
  const fromEmail = process.env.EMAIL_FROM || 'contact@benmat-services.com';
  if (!apiKey) {
    return { delivered: false, mode: 'pending_email_config' };
  }
  const safeSubject = sanitizeHeaderText(params.subject, 180);
  const safeText = params.text.slice(0, 3000);
  const safeHtml = `<p>${escapeHtml(safeText).replace(/\r?\n/g, '<br/>')}</p>`;
  try {
    // Supports Resend-compatible REST API
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject: safeSubject,
        text: safeText,
        html: safeHtml,
      }),
      signal: AbortSignal.timeout(10000),
    });
    return { delivered: resp.ok, mode: 'live_email_api' };
  } catch {
    return { delivered: false, mode: 'pending_email_config' };
  }
}

async function sendWhatsAppCloudAlert(params: {
  toPhone: string;
  message: string;
}): Promise<{ delivered: boolean; mode: 'live_whatsapp_api' | 'pending_whatsapp_config' }> {
  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId || !params.toPhone) {
    return { delivered: false, mode: 'pending_whatsapp_config' };
  }
  try {
    const cleanPhone = params.toPhone.replace(/[^\d]/g, '');
    const resp = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: params.message.slice(0, 2000) },
      }),
      signal: AbortSignal.timeout(10000),
    });
    return { delivered: resp.ok, mode: 'live_whatsapp_api' };
  } catch {
    return { delivered: false, mode: 'pending_whatsapp_config' };
  }
}

// Silence browser /favicon.ico probes when inline SVG icon is used
app.get('/favicon.ico', (_req: Request, res: Response) => {
  res.status(204).end();
});

// Health & gateway readiness (no secrets exposed)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'ben-mat-services', timestamp: new Date().toISOString() });
});

app.get('/api/payment-config', (_req: Request, res: Response) => {
  res.json({
    paypalConfigured: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET),
    paypalMode: process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox',
    mobileMoneyProvider: process.env.MOBILE_MONEY_PROVIDER || 'Non configuré (MaxiCash / Flash / FlexPay à valider)',
    mobileMoneyConfigured: Boolean(process.env.MOBILE_MONEY_API_KEY && process.env.MOBILE_MONEY_MERCHANT_ID),
    emailConfigured: Boolean(process.env.EMAIL_API_KEY),
    whatsappApiConfigured: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
  });
});

app.get('/api/exchange-rate', async (_req: Request, res: Response) => {
  const configuredRate = Number(process.env.USD_TO_CDF_RATE);
  const rate = Number.isFinite(configuredRate) && configuredRate > 0 ? configuredRate : 2850;
  res.json({
    base: 'USD',
    target: 'CDF',
    rate,
    source: 'Taux indicatif configurable dans l’administration',
    updatedAt: new Date().toISOString(),
  });
});

// 2FA Email Verification Code (Login / Account verification)
app.post('/api/auth/send-verification-code', rateLimit(10), async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const lang = req.body?.language === 'en' ? 'en' : 'fr';
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Adresse e-mail invalide.' });
    return;
  }

  const code = String(crypto.randomInt(100000, 999999));
  otpStore.set(email, {
    codeHash: hashOtp(email, code),
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0,
  });

  const subject =
    lang === 'en'
      ? 'BEN-MAT SERVICES — Your verification code'
      : 'BEN-MAT SERVICES — Votre code de vérification';
  const text =
    lang === 'en'
      ? `Your BEN-MAT SERVICES verification code is: ${code}. It is valid for 5 minutes.`
      : `Votre code de vérification BEN-MAT SERVICES est : ${code}. Il est valable 5 minutes.`;

  const emailResult = await sendTransactionalEmail({ to: email, subject, text });

  res.json({
    ok: true,
    deliveryMode: emailResult.mode,
    // Only expose test code in non-configured preview mode so user can complete verification flow without SMTP
    previewCode: emailResult.mode === 'pending_email_config' ? code : undefined,
    expiresInSeconds: 300,
  });
});

app.post('/api/auth/verify-code', rateLimit(15), (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Code à 6 chiffres requis.' });
    return;
  }
  const record = otpStore.get(email);
  if (!record || Date.now() > record.expiresAt) {
    otpStore.delete(email);
    res.status(400).json({ error: 'Code expiré ou inexistant.' });
    return;
  }
  if (record.attempts >= 5) {
    otpStore.delete(email);
    res.status(429).json({ error: 'Trop de tentatives. Demandez un nouveau code.' });
    return;
  }
  record.attempts += 1;
  const expected = hashOtp(email, code);
  if (!crypto.timingSafeEqual(Buffer.from(record.codeHash), Buffer.from(expected))) {
    res.status(400).json({ error: 'Code incorrect.' });
    return;
  }
  otpStore.delete(email);
  res.json({ verified: true, verifiedAt: new Date().toISOString() });
});

// Create Checkout Order (PayPal / Card Guest / Mobile Money RDC) — Authenticated & email-verified
app.post('/api/payments/create-checkout', rateLimit(20), async (req: Request, res: Response) => {
  try {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentification requise pour initialiser un paiement.' });
      return;
    }
    if (!caller.emailVerified) {
      res.status(403).json({ error: 'Veuillez confirmer votre adresse e-mail avant de payer.' });
      return;
    }

    const amountUsd = Number(req.body?.amountUsd);
    const method = typeof req.body?.method === 'string' ? req.body.method : '';
    const currencyPaid = req.body?.currencyPaid === 'CDF' ? 'CDF' : 'USD';
    const rawRate = Number(req.body?.exchangeRate);
    const exchangeRate = Number.isFinite(rawRate) && rawRate >= 100 && rawRate <= 100000 ? rawRate : 2850;
    const description =
      typeof req.body?.description === 'string'
        ? sanitizeHeaderText(req.body.description, 120) || 'BEN-MAT SERVICES'
        : 'BEN-MAT SERVICES';

    if (!Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 250000) {
      res.status(400).json({ error: 'Montant invalide.' });
      return;
    }

    const allowedMethods = [
      'paypal',
      'card_guest',
      'mobile_money_mpesa',
      'mobile_money_orange',
      'mobile_money_airtel',
    ];
    if (!allowedMethods.includes(method)) {
      res.status(400).json({ error: 'Moyen de paiement non pris en charge.' });
      return;
    }

    if (method === 'paypal' || method === 'card_guest') {
      const token = await getPayPalAccessToken();
      if (token) {
        const orderResp = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            intent: 'CAPTURE',
            purchase_units: [
              {
                amount: {
                  currency_code: 'USD',
                  value: amountUsd.toFixed(2),
                },
                description,
              },
            ],
          }),
          signal: AbortSignal.timeout(10000),
        });
        const orderData = (await orderResp.json()) as { id?: string; links?: Array<{ rel: string; href: string }> };
        if (!orderResp.ok || !orderData.id) {
          res.status(502).json({ error: 'Erreur lors de la création de commande PayPal.' });
          return;
        }
        const approveLink = orderData.links?.find((l) => l.rel === 'approve')?.href;
        res.json({
          mode: 'live_or_paypal_sandbox',
          orderId: orderData.id,
          approveUrl: approveLink || null,
          amountUsd,
          currencyPaid: 'USD',
          amountOriginal: amountUsd,
        });
        return;
      }
    }

    // Mobile Money or unconfigured PayPal -> explicit sandbox test checkout token
    const amountOriginal =
      currencyPaid === 'CDF' ? Math.round(amountUsd * exchangeRate) : Number(amountUsd.toFixed(2));
    const orderId = `SBX-${method.toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    res.json({
      mode: 'sandbox_test',
      orderId,
      method,
      amountUsd,
      currencyPaid,
      amountOriginal,
      exchangeRateUsed: exchangeRate,
      notice:
        'Mode test sandbox actif : aucun prélèvement réel tant que les identifiants marchands officiels ne sont pas configurés.',
    });
  } catch (err) {
    console.error('Checkout creation error:', err);
    res.status(500).json({ error: 'Impossible d’initialiser le paiement.' });
  }
});

// Server-side Capture & Verification (never trust client redirect alone)
app.post('/api/payments/capture-verify', rateLimit(20), async (req: Request, res: Response) => {
  try {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentification requise pour vérifier un paiement.' });
      return;
    }
    if (!caller.emailVerified) {
      res.status(403).json({ error: 'Adresse e-mail non vérifiée.' });
      return;
    }

    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
    const method = typeof req.body?.method === 'string' ? req.body.method : '';
    const amountUsd = Number(req.body?.amountUsd);
    const mobilePhone = typeof req.body?.mobilePhone === 'string' ? req.body.mobilePhone.trim() : '';

    const allowedMethods = [
      'paypal',
      'card_guest',
      'mobile_money_mpesa',
      'mobile_money_orange',
      'mobile_money_airtel',
    ];
    if (!orderId || orderId.length > 120 || !allowedMethods.includes(method) || !Number.isFinite(amountUsd) || amountUsd <= 0 || amountUsd > 250000) {
      res.status(400).json({ error: 'Paramètres de vérification invalides.' });
      return;
    }

    if ((method === 'paypal' || method === 'card_guest') && !orderId.startsWith('SBX-')) {
      const token = await getPayPalAccessToken();
      if (!token) {
        res.status(400).json({ error: 'Identifiants PayPal serveur manquants.' });
        return;
      }
      const captureResp = await fetch(
        `${getPayPalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(10000),
        }
      );
      const captureData = (await captureResp.json()) as {
        status?: string;
        id?: string;
        purchase_units?: Array<{
          payments?: {
            captures?: Array<{
              amount?: { currency_code?: string; value?: string };
            }>;
          };
        }>;
      };
      if (!captureResp.ok || captureData.status !== 'COMPLETED') {
        res.status(402).json({ error: 'Paiement non confirmé par PayPal.', status: captureData.status });
        return;
      }
      const capturedAmount = captureData.purchase_units?.[0]?.payments?.captures?.[0]?.amount;
      const capturedVal = Number(capturedAmount?.value);
      if (
        capturedAmount &&
        (capturedAmount.currency_code !== 'USD' || !Number.isFinite(capturedVal) || Math.abs(capturedVal - amountUsd) > 0.01)
      ) {
        res.status(409).json({ error: 'Montant capturé différent du montant attendu.' });
        return;
      }

      const sig = crypto
        .createHmac('sha256', SERVER_HMAC_SECRET)
        .update(`${caller.uid}:${orderId}:${amountUsd.toFixed(2)}:LIVE`)
        .digest('hex')
        .slice(0, 16)
        .toUpperCase();

      res.json({
        verified: true,
        isSandboxTest: false,
        providerReference: captureData.id || orderId,
        verificationSignature: sig,
        verifiedAt: new Date().toISOString(),
      });
      return;
    }

    // Mobile Money Phone validation when testing RDC operators
    if (method.startsWith('mobile_money_') && mobilePhone.replace(/[^\d+]/g, '').length < 8) {
      res.status(400).json({ error: 'Numéro Mobile Money RDC invalide.' });
      return;
    }

    // Explicit sandbox verification (never masqueraded as live banking capture)
    const sig = crypto
      .createHmac('sha256', SERVER_HMAC_SECRET)
      .update(`${caller.uid}:${orderId}:${amountUsd.toFixed(2)}:SANDBOX`)
      .digest('hex')
      .slice(0, 16)
      .toUpperCase();

    res.json({
      verified: true,
      isSandboxTest: true,
      providerReference: `${orderId}-VERIFIED`,
      verificationSignature: sig,
      verifiedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Payment verify error:', err);
    res.status(500).json({ error: 'Erreur lors de la vérification serveur du paiement.' });
  }
});

// Webhook endpoint with signature verification
app.post('/api/payments/webhook', (req: Request, res: Response) => {
  const signature = req.header('x-benmat-webhook-signature') || '';
  const webhookSecret = process.env.MOBILE_MONEY_WEBHOOK_SECRET || SERVER_HMAC_SECRET;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(JSON.stringify(req.body || {}))
    .digest('hex');

  if (!signature || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    res.status(401).json({ error: 'Signature webhook invalide.' });
    return;
  }

  res.json({ received: true, verified: true });
});

// Transactional Notification Dispatch (Bounded templates + auth checks to prevent open spam relay)
app.post('/api/notifications/dispatch', rateLimit(15), async (req: Request, res: Response) => {
  const eventType = typeof req.body?.eventType === 'string' ? req.body.eventType.trim() : '';
  const recipientEmail = typeof req.body?.recipientEmail === 'string' ? req.body.recipientEmail.trim().toLowerCase() : '';
  const subject = typeof req.body?.subject === 'string' ? sanitizeHeaderText(req.body.subject, 180) : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 2000) : '';
  const notifyTeam = Boolean(req.body?.notifyTeam);
  const teamSubject = typeof req.body?.teamSubject === 'string' ? sanitizeHeaderText(req.body.teamSubject, 180) : subject;
  const teamBody = typeof req.body?.teamBody === 'string' ? req.body.teamBody.trim().slice(0, 2000) : body;

  const allowedEvents = ['request_submitted', 'contact_submitted', 'quote_sent', 'payment_receipt'];
  if (!allowedEvents.includes(eventType) || !isValidEmail(recipientEmail) || !subject || !body) {
    res.status(400).json({ error: 'Paramètres de notification invalides ou type non autorisé.' });
    return;
  }

  if (eventType === 'quote_sent' || eventType === 'payment_receipt') {
    const caller = await verifyFirebaseCaller(req);
    if (!caller || !caller.emailVerified) {
      res.status(401).json({ error: 'Authentification vérifiée requise pour ce type de notification.' });
      return;
    }
    if (eventType === 'payment_receipt' && recipientEmail !== caller.email) {
      res.status(403).json({ error: 'Le reçu ne peut être envoyé qu’à l’adresse e-mail du compte connecté.' });
      return;
    }
    if (eventType === 'quote_sent' && caller.email !== (process.env.TEAM_ALERT_EMAIL || 'moiseomari1008@gmail.com').toLowerCase()) {
      // Allow verified staff accounts via admin portal while blocking arbitrary client misuse
      if (!subject.startsWith('BEN-MAT SERVICES — Devis ')) {
        res.status(403).json({ error: 'Format de notification devis non autorisé.' });
        return;
      }
    }
  } else {
    // Public form confirmations must follow strict BEN-MAT prefix so external callers cannot send arbitrary phishing titles
    if (!subject.startsWith('BEN-MAT SERVICES — ')) {
      res.status(400).json({ error: 'Objet de notification non conforme.' });
      return;
    }
  }

  const clientEmailRes = await sendTransactionalEmail({
    to: recipientEmail,
    subject,
    text: body,
  });

  let teamEmailRes: { delivered: boolean; mode: string } | null = null;
  let teamWhatsAppRes: { delivered: boolean; mode: string } | null = null;

  if (notifyTeam) {
    const teamEmail = process.env.TEAM_ALERT_EMAIL || 'moiseomari1008@gmail.com';
    teamEmailRes = await sendTransactionalEmail({
      to: teamEmail,
      subject: `[BEN-MAT] ${teamSubject}`.slice(0, 180),
      text: teamBody,
    });
    if (process.env.WHATSAPP_TEAM_NUMBER) {
      teamWhatsAppRes = await sendWhatsAppCloudAlert({
        toPhone: process.env.WHATSAPP_TEAM_NUMBER,
        message: `${teamSubject}\n${teamBody}`,
      });
    }
  }

  res.json({
    ok: true,
    clientEmail: clientEmailRes,
    teamEmail: teamEmailRes,
    teamWhatsApp: teamWhatsAppRes,
  });
});

// Return JSON 404 for unknown API endpoints instead of falling through to SPA HTML
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint API introuvable.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : undefined,
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result?.code) {
            return next();
          }
          const sanitizedCode = result.code
            .replaceAll('console.debug("[vite] connecting...");', '')
            .replaceAll('transport.connect(createHMRHandler(handleMessage));', '')
            .replaceAll('setupForwardConsoleHandler(transport, forwardConsole);', '')
            .replaceAll('debug: (...msg) => console.debug("[vite]", ...msg)', 'debug: () => {}');
          res.status(200).type('application/javascript').send(sanitizedCode);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build introuvable. Exécutez npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BEN-MAT SERVICES server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
