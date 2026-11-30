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

  // ---------- router ----------
  // keep: re-draw the page in place (e.g. after changing Bible version) without closing the sheet or scrolling.
  async function route(keep = false) {
    if (!keep) closeSheet();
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
