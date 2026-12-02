// The verse for each day: a list of well-loved verses, one per day, going round in order.
// The text comes from the site's own World English Bible data, so it always matches the app.
export const VERSES = [
  'JHN 3:16', 'PSA 23:1', 'PHP 4:6', 'ISA 41:10', 'MAT 11:28', 'ROM 8:28', 'JER 29:11', 'PRO 3:5',
  'JOS 1:9', 'PSA 46:1', 'MAT 6:33', 'ROM 15:13', '2CO 5:17', 'GAL 2:20', 'PHP 4:13', 'ISA 40:31',
  'PSA 119:105', 'LAM 3:22', 'MAT 5:16', 'JHN 14:27', 'ROM 5:8', 'EPH 2:8', 'HEB 11:1', 'JAS 1:5',
  '1PE 5:7', '1JN 4:19', 'PSA 34:18', 'MIC 6:8', 'MAT 22:37', 'JHN 15:12', 'ROM 12:2', '1CO 13:4',
  'COL 3:23', 'PSA 37:4', 'PRO 16:3', 'ISA 26:3', 'MAT 5:9', 'JHN 8:12', 'ROM 8:38', '2TI 1:7',
  'HEB 13:5', '1JN 1:9', 'PSA 27:1', 'PSA 139:14', 'ISA 43:2', 'ZEP 3:17', 'MAT 7:7', 'LUK 6:31',
  'JHN 10:10', 'JHN 11:25', 'ACT 1:8', 'ROM 10:9', '1CO 10:13', '2CO 12:9', 'GAL 5:22', 'EPH 4:32',
  'PHP 1:6', 'COL 3:13', '1TH 5:16', 'HEB 4:16', 'JAS 1:17', '1PE 2:9', '1JN 3:18', 'REV 21:4',
  'PSA 16:11', 'PSA 51:10', 'PSA 55:22', 'PSA 90:12', 'PSA 103:12', 'PSA 118:24', 'PSA 121:2', 'PRO 17:17',
  'PRO 18:10', 'ECC 3:1', 'ISA 9:6', 'ISA 53:5', 'ISA 55:8', 'JER 17:7', 'DEU 31:8', 'NUM 6:24',
  'NEH 8:10', 'MAT 5:44', 'MAT 6:34', 'MAT 18:20', 'MAT 28:20', 'MRK 10:27', 'LUK 1:37', 'LUK 15:7',
  'JHN 1:5', 'JHN 13:34', 'JHN 14:6', 'JHN 16:33', 'ROM 8:1', 'ROM 12:12', 'GAL 6:9', 'EPH 3:20',
  'PHP 4:8', 'HEB 12:1', 'JAS 4:8', '1JN 4:18',
];

const bookCache = new Map();

// Day number since 1 Jan 2025, by calendar date (UTC fields of the given date).
export function dayIndex(date) {
  const d = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.floor((d - Date.UTC(2025, 0, 1)) / 86400e3);
}

export async function verseFor(site, ref, fetchImpl = fetch) {
  const [code, cv] = ref.split(' ');
  const [ch, v] = cv.split(':').map(Number);
  if (!bookCache.has(code)) bookCache.set(code, fetchImpl(`${site}/data/bible/${code}.json`).then((r) => { if (!r.ok) throw new Error(`${code}: ${r.status}`); return r.json(); }));
  const data = await bookCache.get(code);
  const text = data.chapters[ch - 1].find(([n]) => n === v)[1];
  const books = await (bookCache.get('_books') || bookCache.set('_books', fetchImpl(`${site}/data/books.json`).then((r) => r.json())).get('_books'));
  const b = books.find((x) => x.code === code);
  return { ref: `${b.single || b.name} ${ch}:${v}`, text, url: `/#${code.toLowerCase()}-${ch}-${v}` };
}

export function todaysVerse(site, date, fetchImpl) {
  const i = ((dayIndex(date) % VERSES.length) + VERSES.length) % VERSES.length;
  return verseFor(site, VERSES[i], fetchImpl);
}
