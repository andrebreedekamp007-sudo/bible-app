// Builds the website's data files from the Bible text and the reflection Markdown files.
//
//   node scripts/build.mjs          build site/data/
//   node scripts/build.mjs --check  also fail if a quoted verse in a reflection doesn't match the Bible text
//
// Bible text: World English Bible, British Edition (public domain), one verse per line in
// source/webbe.txt, lined up with the references in source/vref.txt.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOKS } from './books.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'site', 'data');
const checkOnly = process.argv.includes('--check');

// ---------- Bible text ----------
const refs = fs.readFileSync(path.join(root, 'source/vref.txt'), 'utf8').split('\n');
const lines = fs.readFileSync(path.join(root, 'source/webbe.txt'), 'utf8').split('\n');
const bible = {}; // code -> chapter -> [[verse, text]]
refs.forEach((ref, i) => {
  const text = (lines[i] || '').trim();
  if (!ref || !text) return;
  const [code, cv] = ref.split(' ');
  const [c, v] = cv.split(':').map(Number);
  ((bible[code] ??= {})[c] ??= []).push([v, text]);
});

// ---------- Other versions (reader can switch; reflections always quote the WEB) ----------
// Berean Standard Bible (public domain since 30 April 2023): source/bsb.txt, lined up with vref.txt.
// King James Version (public domain outside the UK's printing patent): source/kjv.json,
// the 66 books in order, each a list of chapters of verse strings.
const versions = { bsb: {}, kjv: {} };
const bsbLines = fs.readFileSync(path.join(root, 'source/bsb.txt'), 'utf8').split('\n');
refs.forEach((ref, i) => {
  const text = (bsbLines[i] || '').trim();
  if (!ref || !text) return;
  const [code, cv] = ref.split(' ');
  const [c, v] = cv.split(':').map(Number);
  ((versions.bsb[code] ??= {})[c] ??= []).push([v, text]);
});
JSON.parse(fs.readFileSync(path.join(root, 'source/kjv.json'), 'utf8')).forEach((chs, i) => {
  versions.kjv[BOOKS[i].code] = Object.fromEntries(chs.map((vs, c) => [c + 1, vs.map((t, v) => [v + 1, t.trim()])]));
});
// The KJV ends Malachi with a 4th chapter; the WEB numbers those verses 3:19-24. Follow the WEB.
{
  const mal = versions.kjv.MAL;
  if (mal[4]) { mal[3].push(...mal[4].map(([v, t]) => [v + 18, t])); delete mal[4]; }
}
for (const [name, bible2] of Object.entries(versions)) {
  for (const b of BOOKS) {
    const want = Object.keys(bible[b.code] || {}).length;
    const got = Object.keys(bible2[b.code] || {}).length;
    if (want !== got) { console.error(`${name}: ${b.code} has ${got} chapters, expected ${want}`); process.exit(1); }
  }
}

// ---------- Reflections ----------
function parseFrontMatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return { meta: {}, body: src };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*"?(.*?)"?\s*$/);
    if (kv) meta[kv[1]] = kv[2];
  }
  return { meta, body: src.slice(m[0].length) };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Straight quotes to typographic ones: an opening quote follows a space, a bracket or a dash.
const smart = (s) =>
  s.replace(/(^|[\s(\[—-])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[—-])'/g, '$1‘').replace(/'/g, '’');
// [text](https://…) links open in a new tab. They are set aside first so the quote and
// emphasis rules can't touch the URL.
const inline = (s) => {
  const links = [];
  const held = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, text, url) => `\u0000${links.push([text, url]) - 1}\u0000`);
  return esc(smart(held))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\u0000(\d+)\u0000/g, (m, i) => {
      const [text, url] = links[i];
      const label = esc(smart(text)).replace(/\*(.+?)\*/g, '<em>$1</em>');
      return `<a href="${esc(url).replace(/"/g, '&quot;')}" target="_blank" rel="noopener">${label}</a>`;
    });
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Small Markdown subset: ## headings, paragraphs, > quotes, - lists, **bold**, *italic*, [links](url).
// Each "## " heading starts a <section> whose class is the heading's slug, so the page can
// style e.g. the real-life story and the prayer differently.
function markdownToHtml(md) {
  const blocks = md.trim().split(/\n\s*\n/);
  let html = '';
  let open = false;
  for (const raw of blocks) {
    const b = raw.trim();
    if (b.startsWith('# ')) continue; // title comes from front matter
    if (b.startsWith('## ')) {
      const h = b.slice(3).trim();
      if (open) html += '</section>';
      html += `<section class="r-${slug(h)}"><h2>${inline(h)}</h2>`;
      open = true;
    } else if (b.startsWith('>')) {
      html += `<blockquote>${inline(b.replace(/^>\s?/gm, ''))}</blockquote>`;
    } else if (/^- /.test(b)) {
      html += '<ul>' + b.split('\n').map((l) => `<li>${inline(l.replace(/^- /, ''))}</li>`).join('') + '</ul>';
    } else {
      html += `<p>${inline(b.replace(/\n/g, ' '))}</p>`;
    }
  }
  if (open) html += '</section>';
  return html;
}

// "5:3-10" or "5:3" or "Matthew 5:3" -> verses text
function versesText(code, ref) {
  const m = ref.match(/(\d+):(\d+)(?:-(\d+))?/);
  if (!m) return null;
  const [, c, a, b] = m.map(Number);
  const verses = (bible[code]?.[c] || []).filter(([v]) => v >= a && v <= (b || a));
  return verses.length ? verses.map(([, t]) => t).join(' ').replace(/[,;:]$/, '…') : null;
}

const norm = (s) =>
  s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”"]/g, '').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();

const nameToCode = Object.fromEntries(BOOKS.flatMap((b) => [[b.name.toLowerCase(), b.code], ...(b.alt || []).map((a) => [a.toLowerCase(), b.code])]));

// Finds every "quote" (Book C:V) / "quote" (verse N) / "quote" (verses N-M) and checks it against the text.
function checkQuotes(file, code, chapter, body) {
  const problems = [];
  const re = /[“"]([^”"]{12,}?)[”"]\s*\(([^)]+)\)/g;
  let m;
  while ((m = re.exec(body))) {
    const [, quote, cite] = m;
    let bookCode = code;
    let ref;
    const full = cite.match(/^((?:\d )?[A-Za-z ]+?)\s+(\d+:\d+(?:-\d+)?)(?:,.*)?$/);
    const vOnly = cite.match(/^verses? (\d+)(?:-(\d+))?/);
    if (full) {
      bookCode = nameToCode[full[1].toLowerCase()];
      ref = full[2];
      if (!bookCode) { problems.push(`unknown book "${full[1]}"`); continue; }
    } else if (vOnly) {
      ref = `${chapter}:${vOnly[1]}${vOnly[2] ? '-' + vOnly[2] : ''}`;
    } else continue;
    const text = versesText(bookCode, ref);
    if (!text) { problems.push(`no verse for (${cite})`); continue; }
    // allow "..." gaps in a quote
    const parts = quote.split(/\.\.\.|…/).map(norm).filter(Boolean);
    const t = norm(text);
    if (!parts.every((p) => t.includes(p))) problems.push(`(${cite}) quote doesn't match:\n    quoted: ${quote}\n    text:   ${text}`);
  }
  return problems.map((p) => `${file}: ${p}`);
}

const reflections = {}; // code -> { chapter: {...} }
const problems = [];
const storySources = new Map(); // story source URL -> first reflection that used it, so stories stay varied
const refDir = path.join(root, 'content/reflections');
for (const code of fs.existsSync(refDir) ? fs.readdirSync(refDir) : []) {
  for (const f of fs.readdirSync(path.join(refDir, code)).filter((f) => f.endsWith('.md')).sort()) {
    const chapter = parseInt(f, 10);
    const src = fs.readFileSync(path.join(refDir, code, f), 'utf8');
    const { meta, body } = parseFrontMatter(src);
    problems.push(...checkQuotes(`${code}/${f}`, code, chapter, body));
    const keyText = meta.key_verse ? versesText(code, meta.key_verse) : null;
    if (meta.key_verse && !keyText) problems.push(`${code}/${f}: key_verse ${meta.key_verse} not found`);
    const words = body.split(/\s+/).length;
    const html = markdownToHtml(body);
    // Every reflection opens with a one-minute version and backs its real-life story with a source.
    const summary = html.match(/<section class="r-in-one-minute"><h2>[^<]*<\/h2>([\s\S]*?)<\/section>/);
    if (!summary) problems.push(`${code}/${f}: missing "## In one minute" section`);
    const story = html.match(/<section class="r-a-real-life-story">([\s\S]*?)<\/section>/);
    if (story && !/<a href=/.test(story[1])) problems.push(`${code}/${f}: real-life story has no source link`);
    for (const [, url] of story ? story[1].matchAll(/<a href="([^"]+)"/g) : []) {
      if (storySources.has(url)) problems.push(`${code}/${f}: story source already used in ${storySources.get(url)}: ${url}`);
      else storySources.set(url, `${code}/${f}`);
    }
    const words2 = html.match(/<section class="r-in-their-own-words">([\s\S]*?)<\/section>/);
    if (words2 && !/<a href=/.test(words2[1])) problems.push(`${code}/${f}: testimony has no source link`);
    (reflections[code] ??= {})[chapter] = {
      title: meta.title,
      keyRef: meta.key_verse,
      keyText,
      minutes: Math.max(1, Math.round(words / 200)),
      summary: summary ? summary[1] : null,
      testimony: words2 ? words2[1].replace(/^<h2>[^<]*<\/h2>/, '') : null,
      html,
    };
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  if (checkOnly) process.exit(1);
}
// ---------- Feelings finder ----------
// content/feelings.json: a feeling, a few comforting sentences, and chapters that help ("MAT 6").
const feelings = JSON.parse(fs.readFileSync(path.join(root, 'content/feelings.json'), 'utf8'));
const feelingProblems = [];
for (const f of feelings) {
  if (!/^[a-z]+$/.test(f.slug) || !f.label || !f.intro || !f.chapters?.length) feelingProblems.push(`${f.slug}: needs slug, label, intro and chapters`);
  for (const c of f.chapters || []) {
    const [code, ch] = c.ref.split(' ');
    if (!bible[code]?.[+ch]) feelingProblems.push(`${f.slug}: ${c.ref} is not a chapter`);
    if (!c.why) feelingProblems.push(`${f.slug}: ${c.ref} needs a "why" line`);
  }
}
if (feelingProblems.length) {
  console.error('Feelings finder problems:\n  ' + feelingProblems.join('\n  '));
  process.exit(1);
}

if (checkOnly) {
  console.log('All quotes match the Bible text.');
  process.exit(0);
}

// ---------- Write ----------
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'bible'), { recursive: true });
fs.mkdirSync(path.join(out, 'reflections'), { recursive: true });

const index = BOOKS.filter((b) => bible[b.code]).map((b) => ({
  code: b.code,
  name: b.name,
  testament: b.testament,
  ...(b.single ? { single: b.single } : {}),
  chapters: Object.keys(bible[b.code]).length,
  reflections: Object.keys(reflections[b.code] || {}).map(Number),
}));
fs.writeFileSync(path.join(out, 'books.json'), JSON.stringify(index));

for (const b of index) {
  const chapters = Object.keys(bible[b.code]).sort((x, y) => x - y).map((c) => bible[b.code][c]);
  fs.writeFileSync(path.join(out, 'bible', `${b.code}.json`), JSON.stringify({ code: b.code, name: b.name, chapters }));
}
for (const [name, bible2] of Object.entries(versions)) {
  fs.mkdirSync(path.join(out, `bible-${name}`), { recursive: true });
  for (const b of index) {
    const chapters = Object.keys(bible2[b.code]).sort((x, y) => x - y).map((c) => bible2[b.code][c]);
    fs.writeFileSync(path.join(out, `bible-${name}`, `${b.code}.json`), JSON.stringify({ code: b.code, name: b.name, chapters }));
  }
}
for (const [code, chs] of Object.entries(reflections)) {
  fs.writeFileSync(path.join(out, 'reflections', `${code}.json`), JSON.stringify(chs));
}
fs.writeFileSync(path.join(out, 'feelings.json'), JSON.stringify(feelings));
console.log(`Built ${index.length} books, ${Object.values(reflections).reduce((n, r) => n + Object.keys(r).length, 0)} reflections.`);
