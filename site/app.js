// Bible – Every Chapter: a small single-page Bible reader.
// Pages are chosen by the address's #hash:
//   #home  #mat (book)  #mat-5 (chapter)  #mat-5-reflection
//   #feel (feelings finder)  #feel-anxious (one feeling)
(() => {
  'use strict';

  const app = document.getElementById('app');
  const crumb = document.getElementById('crumb');
  const cache = new Map();
  let books = [];
  let feelings = [];

  // ---------- storage (optional: the app works without it) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('twt.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('twt.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
  };

  const getJSON = async (url) => {
    if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.json(); }));
    return cache.get(url);
  };
  const one = (b) => b.single || b.name; // name with a chapter number: "Psalm 23"
  const bookBy = (code) => books.find((b) => b.code.toLowerCase() === code.toLowerCase());
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // "LORD" and "GOD" in capitals stand for God's Hebrew name YHWH. Make them tappable.
  const markName = (html) =>
    html.replace(/\b(LORD|GOD)(’s)?\b/g, (m, w, s) => `<button type="button" class="name" data-w="${w}">${w}${s || ''}</button>`);

  // ---------- Bible versions ----------
  // Reflections always quote the WEB; readers can read the chapter in another version.
  const VERSIONS = [
    { id: 'web', dir: 'bible', name: 'World English Bible', short: 'WEB' },
    { id: 'bsb', dir: 'bible-bsb', name: 'Berean Standard Bible', short: 'BSB' },
    { id: 'kjv', dir: 'bible-kjv', name: 'King James Version', short: 'KJV' },
  ];
  const version = () => VERSIONS.find((v) => v.id === store.get('version', 'web')) || VERSIONS[0];

  // ---------- settings ----------
  function applySettings() {
    const root = document.documentElement;
    const theme = store.get('theme', 'system');
    if (theme === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', theme);
    root.setAttribute('data-size', store.get('size', 'm'));
  }

  // ---------- sheets ----------
  function openSheet(html) {
    closeSheet();
    const scrim = document.createElement('div');
    scrim.className = 'scrim';
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.innerHTML = `<div class="wrap">${html}<button type="button" class="close" id="sheet-close">Close</button></div>`;
    scrim.addEventListener('click', closeSheet);
    document.body.append(scrim, sheet);
    sheet.querySelector('#sheet-close').addEventListener('click', closeSheet);
    sheet.querySelector('#sheet-close').focus();
    return sheet;
  }
  function closeSheet() { document.querySelectorAll('.scrim, .sheet').forEach((el) => el.remove()); }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  function showName(word) {
    const which = word === 'GOD'
      ? '<p>Here “GOD” in capitals (usually in “Lord GOD”) stands for the same Hebrew name. Bibles write it this way so that it isn’t printed “Lord LORD”.</p>'
      : '';
    openSheet(`
      <h3>The LORD</h3>
      <div class="hebrew" lang="he">יהוה</div>
      <p>In Hebrew this is <strong>YHWH</strong>, usually pronounced <strong>Yahweh</strong>. It is God’s personal name, which he told Moses at the burning bush (Exodus 3:14-15). It means something like “I AM”: the God who always is, and who is always with his people.</p>
      ${which}
      <p>Out of deep respect, Jewish readers did not say the name aloud and read “the Lord” instead. Most English Bibles follow that custom and print it as “the LORD” in capital letters.</p>`);
  }

  function showSettings() {
    const size = store.get('size', 'm');
    const theme = store.get('theme', 'system');
    const opts = (name, current, list) => list.map(([v, label]) =>
      `<button type="button" data-${name}="${v}" aria-pressed="${v === current}">${label}</button>`).join('');
    const sheet = openSheet(`
      <h3>Reading settings</h3>
      <div class="row"><span>Bible version</span><div class="tabs" id="version-tabs">${opts('version', version().id, VERSIONS.map((v) => [v.id, v.short]))}</div></div>
      <p class="version-name" id="version-name">${esc(version().name)}</p>
      <div class="row"><span>Text size</span><div class="tabs" id="size-tabs">${opts('size', size, [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Extra large']])}</div></div>
      <div class="row"><span>Theme</span><div class="tabs" id="theme-tabs">${opts('theme', theme, [['system', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']])}</div></div>`);
    sheet.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-size],button[data-theme],button[data-version]');
      if (!b) return;
      if (b.dataset.version) {
        store.set('version', b.dataset.version);
        sheet.querySelector('#version-name').textContent = version().name;
        if (/^#[1-3]?[a-z]{2,3}-\d+$/i.test(location.hash)) { b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); route(true); return; }
      }
      if (b.dataset.size) store.set('size', b.dataset.size);
      if (b.dataset.theme) store.set('theme', b.dataset.theme);
      b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      applySettings();
    });
  }

  document.addEventListener('click', (e) => {
    const n = e.target.closest('.name');
    if (n) showName(n.dataset.w);
    const t = e.target.closest('[data-testament]');
    if (t) { store.set('testament', t.dataset.testament); renderHome(); }
  });
  document.getElementById('settings').addEventListener('click', showSettings);
  document.addEventListener('click', (e) => { if (e.target.closest('#trans')) showSettings(); });

  // ---------- pages ----------
  function setCrumb(html) { crumb.innerHTML = html; }

  function renderHome() {
    setCrumb('');
    document.title = 'Bible – Every Chapter';
    const last = store.get('last', null);
    const lastBook = last && bookBy(last.code);
    const cont = lastBook
      ? { href: `#${lastBook.code.toLowerCase()}-${last.ch}`, label: 'Continue reading', name: `${one(lastBook)} ${last.ch}` }
      : { href: '#mat-1', label: 'Start here', name: 'Matthew 1' };
    const testament = store.get('testament', 'NT');
    const withRefl = books.filter((b) => b.reflections.length);
    app.innerHTML = `
      <section class="intro">
        <div class="eyebrow">Free · No ads</div>
        <h1>The whole Bible, with a reflection on every chapter.</h1>
        <p>Read a chapter, then see what happened back then and what it means for life today, told through true stories.</p>
      </section>
      ${feelingsCard()}
      <section>
        <a class="continue" href="${cont.href}"><div><small>${cont.label}</small><strong>${esc(cont.name)}</strong></div><span class="arrow" aria-hidden="true">→</span></a>
      </section>
      <h2 class="label">Reflections ready</h2>
      <div class="ready">${withRefl.map((b) => `
        <a href="#${b.code.toLowerCase()}${b.reflections.length === 1 ? '-' + b.reflections[0] + '-reflection' : ''}">
          <strong>${esc(b.reflections.length === 1 ? one(b) + ' ' + b.reflections[0] : b.name)}</strong>
          <span>${b.reflections.length === b.chapters ? `All ${b.chapters} chapters` : b.reflections.length === 1 ? 'Sample' : `${b.reflections.length} of ${b.chapters} chapters`}</span>
        </a>`).join('')}
      </div>
      <h2 class="label">All books</h2>
      <div class="tabs" role="group" aria-label="Testament">
        <button type="button" data-testament="OT" aria-pressed="${testament === 'OT'}">Old Testament</button>
        <button type="button" data-testament="NT" aria-pressed="${testament === 'NT'}">New Testament</button>
      </div>
      <ul class="books">${books.filter((b) => b.testament === testament).map((b) => `
        <li><a href="#${b.code.toLowerCase()}">${esc(b.name)}${b.reflections.length ? '<span class="dot" title="Has reflections"></span>' : ''}</a></li>`).join('')}
      </ul>`;
  }

  function renderBook(book) {
    setCrumb(`<a href="#home">Books</a>`);
    document.title = `${book.name} · Every Chapter`;
    const has = new Set(book.reflections);
    app.innerHTML = `
      <div class="book-head">
        <div class="eyebrow">${book.testament === 'OT' ? 'Old Testament' : 'New Testament'}</div>
        <h1>${esc(book.name)}</h1>
        <p>${book.chapters} chapter${book.chapters > 1 ? 's' : ''}${book.reflections.length ? ` · ${book.reflections.length} with a reflection` : ''}</p>
      </div>
      <ul class="chapters">${Array.from({ length: book.chapters }, (_, i) => i + 1).map((c) => `
        <li><a href="#${book.code.toLowerCase()}-${c}" aria-label="Chapter ${c}${has.has(c) ? ', has a reflection' : ''}">${c}${has.has(c) ? '<span class="dot"></span>' : ''}</a></li>`).join('')}
      </ul>
      ${book.reflections.length ? '<div class="legend"><span class="dot"></span> Chapter has a reflection</div>' : ''}`;
  }

  // ---------- feelings finder ----------
  const feelLink = (f) => `<a class="chip" href="#feel-${f.slug}">${esc(f.label)}</a>`;
  const feelingsCard = () => `
      <section class="feel-card" aria-labelledby="feel-q">
        <h2 id="feel-q">How are you feeling today?</h2>
        <p>Choose what fits, and find chapters that speak to it.</p>
        <div class="chips">${feelings.map(feelLink).join('')}</div>
      </section>`;
  const feelNudge = () => `
      <a class="feel-nudge" href="#feel"><span>How are you feeling today?</span><strong>Find a chapter for it →</strong></a>`;
  const helpline = () => `
      <aside class="helpline" aria-label="Get help now">
        <strong>If you are thinking about ending your life, please talk to someone today.</strong>
        <p>In South Africa, the SADAG Suicide Crisis Helpline is free and open 24 hours: <a href="tel:0800567567">0800&nbsp;567&nbsp;567</a>. Anywhere else, call your local emergency number or go to your nearest hospital. You matter to God, and you matter to the people around you.</p>
      </aside>`;

  function renderFeelings() {
    setCrumb('');
    document.title = 'How are you feeling? · Every Chapter';
    app.innerHTML = `
      <div class="book-head">
        <div class="eyebrow">Feelings</div>
        <h1>How are you feeling today?</h1>
        <p>Whatever you are carrying, the Bible has been there. Choose what fits, and we’ll suggest a few chapters to read.</p>
      </div>
      <div class="chips big">${feelings.map(feelLink).join('')}</div>
      <p class="small-help">Feeling hopeless or unsafe? In South Africa, call the free 24-hour SADAG Suicide Crisis Helpline on <a href="tel:0800567567">0800&nbsp;567&nbsp;567</a>.</p>`;
  }

  async function renderFeeling(f) {
    setCrumb('');
    document.title = `${f.label} · Every Chapter`;
    const items = f.chapters.map((c) => {
      const [code, ch] = c.ref.split(' ');
      const book = bookBy(code);
      return { ...c, book, ch: +ch, has: book.reflections.includes(+ch) };
    }).sort((a, b) => b.has - a.has); // chapters with a reflection first
    const titles = await Promise.all(items.map((it) =>
      it.has ? getJSON(`data/reflections/${it.book.code}.json`).then((r) => r[it.ch]?.title).catch(() => null) : null));
    app.innerHTML = `
      <div class="book-head">
        <a class="back" href="#feel">← All feelings</a>
        <h1>${esc(f.label)}</h1>
        <p class="feel-intro">${esc(f.intro)}</p>
      </div>
      ${f.help ? helpline() : ''}
      <h2 class="label">Chapters to read</h2>
      <ul class="feel-list">${items.map((it, i) => `
        <li><a href="#${it.book.code.toLowerCase()}-${it.ch}">
          <span class="ref">${esc(one(it.book))} ${it.ch}</span>
          ${titles[i] ? `<strong>${esc(titles[i])}</strong>` : ''}
          <span class="why">${markName(esc(it.why))}</span>
          <span class="tag">${it.has ? 'Chapter + reflection' : 'Chapter'} →</span>
        </a></li>`).join('')}
      </ul>
      <h2 class="label">Something else?</h2>
      <div class="chips">${feelings.filter((x) => x !== f).map(feelLink).join('')}</div>`;
  }

  function neighbours(book, ch) {
    const i = books.indexOf(book);
    const prev = ch > 1 ? [book, ch - 1] : i > 0 ? [books[i - 1], books[i - 1].chapters] : null;
    const next = ch < book.chapters ? [book, ch + 1] : i < books.length - 1 ? [books[i + 1], 1] : null;
    return { prev, next };
  }
  const pager = (book, ch) => {
    const { prev, next } = neighbours(book, ch);
    const link = ([b, c], cls, label) => `<a class="${cls}" href="#${b.code.toLowerCase()}-${c}"><small>${label}</small>${esc(one(b))} ${c}</a>`;
    return `<nav class="pager" aria-label="Chapters">${prev ? link(prev, 'prev', '← Previous') : '<span></span>'}${next ? link(next, 'next', 'Next →') : ''}</nav>`;
  };

  async function renderChapter(book, ch) {
    setCrumb(`<a href="#home">Books</a> <span aria-hidden="true">/</span> <a href="#${book.code.toLowerCase()}">${esc(book.name)}</a>`);
    document.title = `${one(book)} ${ch} · Every Chapter`;
    const ver = version();
    const data = await getJSON(`data/${ver.dir}/${book.code}.json`);
    const verses = data.chapters[ch - 1] || [];
    store.set('last', { code: book.code, ch });
    current = { book, ch, ver, verses };
    clearSelection();
    let reflection = null;
    if (book.reflections.includes(ch)) reflection = (await getJSON(`data/reflections/${book.code}.json`))[ch];
    const text = verses.map(([v, t]) => `<span class="verse" id="v${v}"><sup>${v}</sup>${markName(esc(t))}</span>`).join(' ');
    app.innerHTML = `
      <div class="chapter-head">
        <div class="chapter-num">${ch}</div>
        <div><div class="book">${esc(book.name)}</div><button type="button" class="trans" id="trans" aria-label="Bible version: ${esc(ver.name)}. Change">${esc(ver.name)} ▾</button></div>
      </div>
      <div class="text"><p>${text}</p></div>
      ${reflection
        ? `<section class="after" aria-label="Reflection">
             <small>Reflection in one minute</small>
             ${ver.id !== 'web' ? '<p class="ver-note">Bible quotes in the reflections are from the World English Bible.</p>' : ''}
             <strong>${esc(reflection.title)}</strong>
             ${reflection.summary ? `<div class="mini">${markName(reflection.summary)}</div>` : ''}
             ${reflection.testimony ? `<div class="testimony"><small>In their own words</small>${reflection.testimony}</div>` : ''}
             <a class="go" href="#${book.code.toLowerCase()}-${ch}-reflection">Read the full reflection · ${reflection.minutes} min →</a>
           </section>`
        : `<div class="after"><small>Reflection</small><span>A reflection on this chapter is coming soon.</span></div>`}
      ${feelNudge()}
      ${pager(book, ch)}`;
  }

  async function renderReflection(book, ch) {
    const all = book.reflections.includes(ch) ? await getJSON(`data/reflections/${book.code}.json`) : {};
    const r = all[ch];
    if (!r) { location.hash = `#${book.code.toLowerCase()}-${ch}`; return; }
    setCrumb(`<a href="#home">Books</a> <span aria-hidden="true">/</span> <a href="#${book.code.toLowerCase()}-${ch}">${esc(one(book))} ${ch}</a>`);
    document.title = `${r.title} · ${one(book)} ${ch}`;
    app.innerHTML = `
      <article class="reflection">
        <div class="eyebrow">Reflection on ${esc(one(book))} ${ch}</div>
        <h1>${esc(r.title)}</h1>
        <div class="meta"><span>${r.minutes} min read</span><a href="#${book.code.toLowerCase()}-${ch}">← Back to the chapter</a></div>
        ${r.keyText ? `<blockquote class="key">${markName(esc(r.keyText))}<cite>${esc(one(book))} ${esc(r.keyRef)}</cite></blockquote>` : ''}
        <div class="body">${markName(r.html)}</div>
      </article>
      ${feelNudge()}
      ${pager(book, ch)}`;
  }

  // ---------- choosing verses (tap a verse to share it) ----------
  // Tap one or more verses on a chapter page; a bar appears at the bottom with what you can do with them.
  let current = null;           // the chapter on screen: { book, ch, ver, verses }
  const selected = new Set();   // verse numbers chosen

  // "John 3:16", "John 3:16-18", "John 3:16, 18-19"
  function verseRef(nums) {
    const n = [...nums].sort((a, b) => a - b);
    const parts = [];
    for (let i = 0; i < n.length; i++) {
      let j = i;
      while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++;
      parts.push(i === j ? `${n[i]}` : `${n[i]}-${n[j]}`);
      i = j;
    }
    return `${one(current.book)} ${current.ch}:${parts.join(', ')}`;
  }
  const selectedText = () => current.verses.filter(([v]) => selected.has(v)).map(([, t]) => t).join(' ');

  function clearSelection() {
    selected.clear();
    document.querySelectorAll('.verse.sel').forEach((el) => el.classList.remove('sel'));
    document.getElementById('versebar')?.remove();
  }

  function showVerseBar() {
    if (!selected.size) { clearSelection(); return; }
    let bar = document.getElementById('versebar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'versebar';
      bar.className = 'versebar';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', 'Chosen verses');
      bar.innerHTML = `<div class="wrap">
          <span class="ref" id="vb-ref"></span>
          <div class="actions">
            <button type="button" class="primary" data-act="share">Share picture</button>
            <button type="button" data-act="copy">Copy</button>
            <button type="button" data-act="clear" aria-label="Clear chosen verses">✕</button>
          </div>
        </div>`;
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-act]');
        if (!b) return;
        if (b.dataset.act === 'clear') clearSelection();
        if (b.dataset.act === 'copy') copyVerses(b);
        if (b.dataset.act === 'share') sharePicture(b);
      });
      document.body.append(bar);
    }
    bar.querySelector('#vb-ref').textContent = verseRef(selected);
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('.name, a, #versebar')) return;
    const v = e.target.closest('.text .verse');
    if (!v || !current) return;
    const n = +v.id.slice(1);
    if (selected.has(n)) { selected.delete(n); v.classList.remove('sel'); } else { selected.add(n); v.classList.add('sel'); }
    showVerseBar();
  });

  function flash(button, label) {
    const was = button.textContent;
    button.textContent = label;
    setTimeout(() => { button.textContent = was; }, 1600);
  }

  async function copyVerses(button) {
    const text = `“${selectedText()}”\n${verseRef(selected)} (${current.ver.short})`;
    try { await navigator.clipboard.writeText(text); flash(button, 'Copied'); } catch { flash(button, 'Couldn’t copy'); }
  }

  // ---------- verse picture ----------
  // A square picture (good for WhatsApp, status and Instagram) drawn on a canvas.
  function wrapLines(ctx, text, width) {
    const words = text.split(/\s+/);
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > width && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  async function drawVersePicture(text, ref) {
    const S = 1080, pad = 110;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    try { await Promise.all([document.fonts.load('500 60px Literata'), document.fonts.load('italic 500 40px Literata'), document.fonts.load('700 30px Figtree')]); } catch { /* use fallback fonts */ }

    // Background: deep olive-teal with a soft light from the top.
    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, '#2d5b4e'); g.addColorStop(1, '#173329');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    const glow = ctx.createRadialGradient(S * 0.5, -S * 0.1, 0, S * 0.5, -S * 0.1, S * 0.9);
    glow.addColorStop(0, 'rgba(255,240,200,0.22)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, S, S);

    // Verse text: shrink until it fits.
    const quote = `“${text}”`;
    const maxH = S - pad * 2 - 170;
    let size = 64, lines, lh;
    for (; size >= 26; size -= 2) {
      ctx.font = `500 ${size}px Literata, Georgia, serif`;
      lh = size * 1.38;
      lines = wrapLines(ctx, quote, S - pad * 2);
      if (lines.length * lh <= maxH) break;
    }
    if (lines.length * lh > maxH) { // very long passage: cut it off with an ellipsis
      const keep = Math.floor(maxH / lh);
      lines = lines.slice(0, keep);
      lines[keep - 1] = lines[keep - 1].replace(/[\s,;:.]*\S*$/, '') + '…”';
    }
    const blockH = lines.length * lh + 30 + 50;
    let y = (S - blockH) / 2 - 20 + size;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const l of lines) { ctx.fillText(l, S / 2, y); y += lh; }

    // Reference
    y += 30;
    ctx.fillStyle = '#d8b062';
    ctx.font = 'italic 500 40px Literata, Georgia, serif';
    ctx.fillText(ref, S / 2, y);

    // Footer
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '700 26px Figtree, system-ui, sans-serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    ctx.fillText('BIBLE · EVERY CHAPTER', S / 2, S - 70);
    return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
  }

  async function sharePicture(button) {
    const ref = `${verseRef(selected)} (${current.ver.short})`;
    const text = selectedText();
    button.disabled = true;
    try {
      const blob = await drawVersePicture(text, ref);
      const name = ref.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.png';
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], text: ref }); } catch (err) { if (err.name !== 'AbortError') throw err; }
      } else {
        showPicture(blob, name); // computers and older phones: show it to save
      }
    } catch (err) {
      console.error(err);
      flash(button, 'Couldn’t share');
    } finally {
      button.disabled = false;
    }
  }

  function showPicture(blob, name) {
    const url = URL.createObjectURL(blob);
    const sheet = openSheet(`
      <h3>Your verse picture</h3>
      <img class="verse-pic" src="${url}" alt="Picture of ${esc(verseRef(selected))}">
      <p class="small-help">Save it, then send it on WhatsApp or post it as your status.</p>
      <a class="save-pic" href="${url}" download="${esc(name)}">Save picture</a>`);
    sheet.querySelector('#sheet-close').addEventListener('click', () => URL.revokeObjectURL(url));
  }

  // ---------- router ----------
  // keep: re-draw the page in place (e.g. after changing Bible version) without closing the sheet or scrolling.
  async function route(keep = false) {
    if (!keep) closeSheet();
    if (!keep) { clearSelection(); current = null; }
    const h = decodeURIComponent(location.hash.slice(1)).toLowerCase();
    let m;
    try {
      if (h === 'feel') renderFeelings();
      else if ((m = h.match(/^feel-([a-z]+)$/)) && feelings.find((f) => f.slug === m[1])) await renderFeeling(feelings.find((f) => f.slug === m[1]));
      else if ((m = h.match(/^([1-3]?[a-z]{2,3})-(\d+)-reflection$/)) && bookBy(m[1])) await renderReflection(bookBy(m[1]), +m[2]);
      else if ((m = h.match(/^([1-3]?[a-z]{2,3})-(\d+)$/)) && bookBy(m[1])) {
        const b = bookBy(m[1]);
        await renderChapter(b, Math.min(Math.max(1, +m[2]), b.chapters));
      } else if ((m = h.match(/^([1-3]?[a-z]{2,3})$/)) && bookBy(m[1])) renderBook(bookBy(m[1]));
      else renderHome();
    } catch (err) {
      app.innerHTML = `<p class="loading">This page couldn’t load. Check your connection and try again.</p>`;
      console.error(err);
    }
    if (!keep) window.scrollTo(0, 0);
  }

  applySettings();
  Promise.all([getJSON('data/books.json'), getJSON('data/feelings.json').catch(() => [])]).then(([b, f]) => {
    books = b;
    feelings = f;
    window.addEventListener('hashchange', () => route());
    route();
  }).catch(() => { app.innerHTML = '<p class="loading">The Bible text couldn’t load. Check your connection and try again.</p>'; });
})();
