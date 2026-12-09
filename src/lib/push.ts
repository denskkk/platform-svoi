/**
 * Push-сповіщення без сторонніх пакетів.
 *  iOS:     APNs HTTP/2 + JWT (.p8)           env: APNS_KEY_P8, APNS_KEY_ID, APPLE_TEAM_ID, APNS_BUNDLE_ID (опц.), APNS_SANDBOX=1 (опц.)
 *  Android: FCM HTTP v1 + service account     env: FIREBASE_SERVICE_ACCOUNT_JSON (повний JSON одним рядком)
 * Якщо змінних немає — тихо нічого не робимо. Помилка push ніколи не ламає основну дію.
 */
import crypto from 'node:crypto';
import http2 from 'node:http2';
import { prisma } from '@/lib/prisma';
import { mutedTypes } from '@/lib/notificationSettings';

export interface PushPayload { title: string; body?: string; url?: string; badge?: number }

const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

/* ---------- APNs ---------- */
let apnsJwt: { token: string; at: number } | null = null;
function apnsToken(): string | null {
  const key = process.env.APNS_KEY_P8, kid = process.env.APNS_KEY_ID, team = process.env.APPLE_TEAM_ID;
  if (!key || !kid || !team) return null;
  if (apnsJwt && Date.now() - apnsJwt.at < 40 * 60_000) return apnsJwt.token;
  const head = b64u(JSON.stringify({ alg: 'ES256', kid }));
  const claims = b64u(JSON.stringify({ iss: team, iat: Math.floor(Date.now() / 1000) }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${claims}`), { key: key.replace(/\\n/g, '\n'), dsaEncoding: 'ieee-p1363' });
  const token = `${head}.${claims}.${b64u(sig)}`;
  apnsJwt = { token, at: Date.now() };
  return token;
}

async function sendApns(tokens: string[], p: PushPayload): Promise<string[]> {
  const jwt = apnsToken();
  if (!jwt || !tokens.length) return [];
  const topic = process.env.APNS_BUNDLE_ID || 'com.sviy-dlya-svoih.ios';
  const host = process.env.APNS_SANDBOX === '1' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
  const dead: string[] = [];
  const client = http2.connect(host);
  client.on('error', () => undefined);
  try {
    await Promise.all(tokens.map((tk) => new Promise<void>((resolve) => {
      const req = client.request({ ':method': 'POST', ':path': `/3/device/${tk}`, authorization: `bearer ${jwt}`, 'apns-topic': topic, 'apns-push-type': 'alert', 'apns-priority': '10' });
      let status = 0; let body = '';
      req.setEncoding('utf8');
      req.on('response', (h) => { status = Number(h[':status']); });
      req.on('data', (c) => { body += c; });
      req.on('end', () => { if (status === 410 || (status === 400 && /BadDeviceToken|Unregistered/.test(body))) dead.push(tk); else if (status !== 200) console.warn('[push] apns', status, body.slice(0, 200)); resolve(); });
      req.on('error', () => resolve());
      req.setTimeout(8000, () => { req.close(); resolve(); });
      req.end(JSON.stringify({ aps: { alert: { title: p.title, body: p.body || '' }, sound: 'default', ...(typeof p.badge === 'number' ? { badge: p.badge } : {}) }, url: p.url || '' }));
    })));
  } finally { try { client.close(); } catch { /* ignore */ } }
  return dead;
}

/* ---------- FCM ---------- */
let fcmTok: { token: string; exp: number } | null = null;
function serviceAccount(): { client_email: string; private_key: string; project_id: string } | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try { const j = JSON.parse(raw); return j.client_email && j.private_key && j.project_id ? j : null; } catch { return null; }
}
async function fcmAccessToken(sa: { client_email: string; private_key: string }): Promise<string | null> {
  if (fcmTok && Date.now() < fcmTok.exp - 60_000) return fcmTok.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64u(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${head}.${claims}`), sa.private_key);
  const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${head}.${claims}.${b64u(sig)}` });
  if (!res.ok) { console.warn('[push] fcm token', res.status, (await res.text()).slice(0, 200)); return null; }
  const j: any = await res.json();
  fcmTok = { token: j.access_token, exp: Date.now() + Number(j.expires_in || 3600) * 1000 };
  return fcmTok.token;
}
async function sendFcm(tokens: string[], p: PushPayload): Promise<string[]> {
  const sa = serviceAccount();
  if (!sa || !tokens.length) return [];
  const at = await fcmAccessToken(sa);
  if (!at) return [];
  const dead: string[] = [];
  await Promise.all(tokens.map(async (tk) => {
    try {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST', headers: { authorization: `Bearer ${at}`, 'content-type': 'application/json' },
        body: JSON.stringify({ message: { token: tk, notification: { title: p.title, body: p.body || '' }, data: { url: p.url || '' }, android: { priority: 'HIGH', notification: { sound: 'default' } } } }),
      });
      if (!res.ok) { const t = await res.text(); if ((res.status === 404 || res.status === 400) && /UNREGISTERED|NOT_FOUND|registration token/i.test(t)) dead.push(tk); else console.warn('[push] fcm', res.status, t.slice(0, 200)); }
    } catch { /* мережа */ }
  }));
  return dead;
}

/** Надіслати push усім пристроям користувача. Не кидає помилок. */
export async function sendPushToUser(userId: number, p: PushPayload, type?: string): Promise<void> {
  try {
    if (!process.env.APNS_KEY_P8 && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return;
    if (type && (await mutedTypes(userId)).includes(type)) return;
    const devices = await prisma.pushDevice.findMany({ where: { userId }, select: { token: true, platform: true } });
    if (!devices.length) return;
    const ios = devices.filter((d: any) => d.platform === 'ios').map((d: any) => d.token);
    const android = devices.filter((d: any) => d.platform !== 'ios').map((d: any) => d.token);
    const dead = [...(await sendApns(ios, p)), ...(await sendFcm(android, p))];
    if (dead.length) await prisma.pushDevice.deleteMany({ where: { token: { in: dead } } });
  } catch (e) {
    console.error('Push error:', e);
  }
}

/** Куди вести людину по тапу на сповіщення. */
export function pushUrlFor(n: { type: string; relatedUserId?: number | null; relatedEntityType?: string | null; relatedEntityId?: number | null }): string {
  if (n.type === 'new_message' && n.relatedUserId) return `/chat?with=${n.relatedUserId}`;
  if (n.type === 'new_follower' && n.relatedUserId) return `/profile/${n.relatedUserId}`;
  if ((n.type === 'post_like' || n.type === 'post_comment' || n.type === 'mention') && n.relatedEntityId) return `/feed/${n.relatedEntityId}`;
  if (n.type === 'business_approved') return '/business/ad';
  if (n.type.startsWith('invoice_')) return '/invoices';
  return '/notifications';
}
