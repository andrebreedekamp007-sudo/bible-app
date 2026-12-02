// Daily verse sign-up.
//   GET    /api/push  → { key }  the public key phones need to sign up
//   POST   /api/push  { subscription, hour }  sign up (or change the time). hour is 0-23 in UTC.
//   DELETE /api/push  { endpoint }  stop
// Sign-ups are kept in Netlify Blobs (store "daily-verse"); nothing else about the reader is stored.
import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';

// Only real browser push services, so the list can't be filled with junk addresses.
const PUSH_HOSTS = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
const idFor = (endpoint) => createHash('sha256').update(endpoint).digest('hex').slice(0, 40);
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default async (req) => {
  if (req.method === 'GET') {
    const key = process.env.VAPID_PUBLIC_KEY;
    return key ? json({ key }) : json({ error: 'Daily verse is not set up yet' }, 503);
  }
  let body;
  try {
    const text = await req.text();
    if (text.length > 4000) return json({ error: 'Too large' }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ error: 'Bad request' }, 400);
  }
  const store = getStore('daily-verse');

  if (req.method === 'DELETE') {
    if (typeof body.endpoint !== 'string') return json({ error: 'Bad request' }, 400);
    await store.delete(idFor(body.endpoint));
    return json({ ok: true });
  }

  if (req.method === 'POST') {
    const sub = body.subscription;
    const hour = Number(body.hour);
    let host = '';
    try { host = new URL(sub.endpoint).hostname; } catch { /* checked below */ }
    const ok = sub && typeof sub.endpoint === 'string' && sub.endpoint.startsWith('https://') && PUSH_HOSTS.some((re) => re.test(host))
      && typeof sub.keys?.p256dh === 'string' && typeof sub.keys?.auth === 'string'
      && Number.isInteger(hour) && hour >= 0 && hour <= 23;
    if (!ok) return json({ error: 'Bad request' }, 400);
    await store.setJSON(idFor(sub.endpoint), {
      subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
      hour,
      since: new Date().toISOString().slice(0, 10),
    });
    return json({ ok: true });
  }
  return json({ error: 'Method not allowed' }, 405);
};

export const config = { path: '/api/push' };
