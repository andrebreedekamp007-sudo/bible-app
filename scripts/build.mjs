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
const inline = (s) =>
  esc(smart(s))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Small Markdown subset: ## headings, paragraphs, > quotes, - lists, **bold**, *italic*.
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
    (reflections[code] ??= {})[chapter] = {
      title: meta.title,
      keyRef: meta.key_verse,
      keyText,
      minutes: Math.max(1, Math.round(words / 200)),
      html: markdownToHtml(body),
    };
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  if (checkOnly) process.exit(1);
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
for (const [code, chs] of Object.entries(reflections)) {
  fs.writeFileSync(path.join(out, 'reflections', `${code}.json`), JSON.stringify(chs));
}
console.log(`Built ${index.length} books, ${Object.values(reflections).reduce((n, r) => n + Object.keys(r).length, 0)} reflections.`);
