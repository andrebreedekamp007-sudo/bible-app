// Runs every hour. Sends today's verse to everyone who chose this hour.
// Needs three environment variables in Netlify (Site configuration > Environment variables):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  (make them once with: npx web-push generate-vapid-keys)
//   VAPID_SUBJECT                        (mailto: address push services can contact, e.g. mailto:you@example.com)
import { getStore } from '@netlify/blobs';
import webpush from 'web-push';
import { todaysVerse } from '../lib/verse-of-the-day.mjs';

export default async () => {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, URL: SITE } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
    console.log('Daily verse: VAPID keys not set, nothing sent.');
    return;
  }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

  const now = new Date();
  const hour = now.getUTCHours();
  const store = getStore('daily-verse');
  const { blobs } = await store.list();
  const due = [];
  for (const { key } of blobs) {
    const s = await store.get(key, { type: 'json' });
    if (s && s.hour === hour) due.push([key, s]);
  }
  if (!due.length) return;

  // The verse is chosen by the reader's own date: at 22:00 UTC it is already tomorrow in South Africa.
  // Everyone at the same UTC hour gets the same verse, picked by the date two hours ahead of UTC (SAST),
  // which matches the local date for Africa and Europe.
  const verse = await todaysVerse(SITE, new Date(now.getTime() + 2 * 3600e3));
  const payload = JSON.stringify({ title: `Verse for today · ${verse.ref}`, body: verse.text, url: verse.url, tag: 'daily-verse' });

  let sent = 0, removed = 0;
  await Promise.all(due.map(async ([key, s]) => {
    try {
      await webpush.sendNotification(s.subscription, payload, { TTL: 6 * 3600, urgency: 'normal' });
      sent++;
    } catch (err) {
      // 404/410: the reader turned it off or uninstalled; forget them.
      if (err.statusCode === 404 || err.statusCode === 410) { await store.delete(key); removed++; } else console.error('Push failed', err.statusCode, err.body);
    }
  }));
  console.log(`Daily verse ${verse.ref}: sent ${sent}, removed ${removed}, hour ${hour} UTC`);
};

export const config = { schedule: '@hourly' };
