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
      <div class="row"><span>Theme</span><div class="tabs" id="theme-tabs">${opts('theme', theme, [['system', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']])}</div></div>
      <div class="row"><span>Daily verse</span><a class="settings-link" href="#daily">${store.get('daily', {}).on ? `On, ${hourLabel(store.get('daily', {}).hour)}` : 'Off'} →</a></div>`);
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
        ${plansCard()}
        ${store.get('daily', {}).on ? '' : '<a class="plan-nudge" href="#daily"><span>Daily verse</span><strong>Get a verse on your phone each morning →</strong></a>'}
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
        <div><a class="book" href="#${book.code.toLowerCase()}">${esc(book.name)}</a><button type="button" class="trans" id="trans" aria-label="Bible version: ${esc(ver.name)}. Change">${esc(ver.name)} ▾</button></div>
        <div class="head-actions">${listenBtn('listen-chapter')}<button type="button" class="bookmark" id="bookmark" aria-pressed="false">☆ Save</button></div>
      </div>
      <p class="tap-hint">Tap a verse to share it as a picture, highlight it or add a note.</p>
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
      ${planBox(book, ch)}
      ${feelNudge()}
      ${pager(book, ch)}`;
    refreshMarks();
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
        <div class="meta"><span>${r.minutes} min read</span>${listenBtn('listen-reflection')}<a href="#${book.code.toLowerCase()}-${ch}">← Back to the chapter</a></div>
        ${r.keyText ? `<blockquote class="key">${markName(esc(r.keyText))}<cite>${esc(one(book))} ${esc(r.keyRef)}</cite></blockquote>` : ''}
        <div class="body">${markName(r.html)}</div>
      </article>
      ${feelNudge()}
      ${pager(book, ch)}`;
    // "Something to carry with you" and the short prayer can each be shared as their own picture,
    // with the book and chapter under them. The question to think about is not shared.
    const ref = `${one(book)} ${ch}`;
    const carryPs = [...app.querySelectorAll('.r-something-to-carry-with-you p')];
    const prayer = carryPs.find((p) => /short prayer/i.test(p.querySelector('strong')?.textContent || ''));
    const carry = carryPs.find((p) => !p.querySelector('strong'));
    const addShare = (el, label, getText, picRef = ref, quoted = false) => {
      if (!el) return;
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'share-carry'; btn.textContent = label;
      btn.addEventListener('click', () => sharePictureOf(btn, getText(), picRef, quoted));
      el.after(btn);
    };
    // The chapter's key verse at the top, shared in quotes with its verse number, like a verse from the chapter page.
    addShare(app.querySelector('blockquote.key'), 'Share verse as picture', () => r.keyText.trim(), `${one(book)} ${r.keyRef} (WEB)`, true);
    addShare(carry, 'Share as picture', () => carry.textContent.trim());
    addShare(prayer, 'Share prayer as picture', () => (prayer.querySelector('em')?.textContent || prayer.textContent.replace(/^[^:]*:\s*/, '')).trim());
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
          <div class="top"><span class="ref" id="vb-ref"></span><button type="button" class="x" data-act="clear" aria-label="Clear chosen verses">✕</button></div>
          <div class="swatches" role="group" aria-label="Highlight">
            ${HL.map((c) => `<button type="button" class="sw" data-hl="${c.id}" style="--sw:${c.css}" aria-label="Highlight ${c.label}"></button>`).join('')}
            <button type="button" class="sw none" data-hl="" aria-label="Remove highlight">⌀</button>
          </div>
          <div class="actions">
            <button type="button" class="primary" data-act="share">Share picture</button>
            <button type="button" data-act="note">Note</button>
            <button type="button" data-act="copy">Copy</button>
          </div>
        </div>`;
      bar.addEventListener('click', (e) => {
        const h = e.target.closest('button[data-hl]');
        if (h) { setHighlight(h.dataset.hl); clearSelection(); return; }
        const b = e.target.closest('button[data-act]');
        if (!b) return;
        if (b.dataset.act === 'note') editNote();
        if (b.dataset.act === 'clear') clearSelection();
        if (b.dataset.act === 'copy') copyVerses(b);
        if (b.dataset.act === 'share') sharePicture(b);
      });
      document.body.append(bar);
    }
    bar.querySelector('#vb-ref').textContent = verseRef(selected);
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('.name, a, button, #versebar')) return;
    const v = e.target.closest('.text .verse');
    if (!v || !current || listen) return;
    const n = +v.id.slice(1);
    if (selected.has(n)) { selected.delete(n); v.classList.remove('sel'); } else { selected.add(n); v.classList.add('sel'); }
    showVerseBar();
  });

  // Long-press on a verse (what many people try first on a phone) chooses it too, instead of the phone's text menu.
  document.addEventListener('contextmenu', (e) => {
    const v = e.target.closest('.text .verse');
    if (!v || !current || listen || e.target.closest('.name, a, button')) return;
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    const n = +v.id.slice(1);
    if (!selected.has(n)) { selected.add(n); v.classList.add('sel'); showVerseBar(); }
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

  // ---------- bookmarks, highlights and notes (kept on this phone only) ----------
  // marks: { "JHN.3.16": "yellow" }   notes: [{ id, code, ch, vs:[16,17], text, t }]   bookmarks: [{ code, ch, t }]
  const HL = [
    { id: 'yellow', label: 'yellow', css: '#f6d55c' },
    { id: 'green', label: 'green', css: '#8fd19e' },
    { id: 'blue', label: 'blue', css: '#8ec5f0' },
    { id: 'pink', label: 'pink', css: '#f2a7c3' },
  ];
  const mkey = (code, ch, v) => `${code}.${ch}.${v}`;
  const getMarks = () => store.get('marks', {});
  const getNotes = () => store.get('notes', []);
  const getBookmarks = () => store.get('bookmarks', []);

  function setHighlight(color) {
    const marks = getMarks();
    for (const v of selected) {
      const k = mkey(current.book.code, current.ch, v);
      if (color) marks[k] = color; else delete marks[k];
      const el = document.getElementById('v' + v);
      if (el) el.dataset.hl = color || '';
    }
    store.set('marks', marks);
  }

  function noteRef(n) {
    const b = bookBy(n.code);
    const saved = current;
    current = { book: b, ch: n.ch };
    const r = verseRef(n.vs);
    current = saved;
    return r;
  }

  // Write or change a note. With no note given, it is a new note on the chosen verses.
  function editNote(existing) {
    const note = existing || { id: Date.now().toString(36), code: current.book.code, ch: current.ch, vs: [...selected].sort((a, b) => a - b), text: '' };
    const sheet = openSheet(`
      <h3>Note on ${esc(noteRef(note))}</h3>
      <textarea id="note-text" rows="6" placeholder="What is God saying to you here?">${esc(note.text)}</textarea>
      <div class="note-actions">
        <button type="button" class="save" id="note-save">Save note</button>
        ${existing ? '<button type="button" class="del" id="note-del">Delete note</button>' : ''}
      </div>`);
    const ta = sheet.querySelector('#note-text');
    ta.focus();
    sheet.querySelector('#note-save').addEventListener('click', () => {
      const text = ta.value.trim();
      const notes = getNotes().filter((n) => n.id !== note.id);
      if (text) notes.unshift({ ...note, text, t: Date.now() });
      store.set('notes', notes);
      closeSheet(); clearSelection(); refreshMarks();
    });
    sheet.querySelector('#note-del')?.addEventListener('click', () => {
      store.set('notes', getNotes().filter((n) => n.id !== note.id));
      closeSheet(); refreshMarks();
    });
  }

  // Show highlights and note markers on the chapter on screen.
  function refreshMarks() {
    if (location.hash.slice(1).toLowerCase() === 'saved') { renderSaved(); return; }
    if (!current) return;
    const marks = getMarks();
    document.querySelectorAll('.text .verse').forEach((el) => { el.dataset.hl = marks[mkey(current.book.code, current.ch, el.id.slice(1))] || ''; });
    document.querySelectorAll('.text .note-mark').forEach((el) => el.remove());
    for (const n of getNotes().filter((x) => x.code === current.book.code && x.ch === current.ch)) {
      const el = document.getElementById('v' + n.vs[n.vs.length - 1]);
      if (!el) continue;
      el.insertAdjacentHTML('afterend', `<button type="button" class="note-mark" data-note="${n.id}" aria-label="Your note on ${esc(noteRef(n))}">✎</button>`);
    }
    const bm = document.getElementById('bookmark');
    if (bm) {
      const on = getBookmarks().some((x) => x.code === current.book.code && x.ch === current.ch);
      bm.setAttribute('aria-pressed', String(on));
      bm.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M6 3.5h12v17l-6-4.2-6 4.2z"/></svg> ${on ? 'Saved' : 'Save'}`;
    }
  }

  function toggleBookmark() {
    const list = getBookmarks();
    const i = list.findIndex((x) => x.code === current.book.code && x.ch === current.ch);
    if (i >= 0) list.splice(i, 1); else list.unshift({ code: current.book.code, ch: current.ch, t: Date.now() });
    store.set('bookmarks', list);
    refreshMarks();
  }

  document.addEventListener('click', (e) => {
    const nm = e.target.closest('[data-note]');
    if (nm) { const n = getNotes().find((x) => x.id === nm.dataset.note); if (n) editNote(n); return; }
    if (e.target.closest('#bookmark')) toggleBookmark();
  });

  async function renderSaved() {
    setCrumb('');
    document.title = 'Saved · Every Chapter';
    const tab = store.get('savedTab', 'bookmarks');
    const when = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    const chLink = (code, ch) => `#${code.toLowerCase()}-${ch}`;
    let list = '';
    if (tab === 'bookmarks') {
      const bms = getBookmarks();
      list = bms.length ? bms.map((x) => `<li><a href="${chLink(x.code, x.ch)}"><span class="ref">${esc(one(bookBy(x.code)))} ${x.ch}</span><span class="when">${when(x.t)}</span></a></li>`).join('')
        : '<p class="empty">No saved chapters yet. Tap <strong>Save</strong> at the top of a chapter to keep it here.</p>';
    } else if (tab === 'highlights') {
      const marks = getMarks();
      const keys = Object.keys(marks);
      // group by chapter so one fetch per book
      const rows = await Promise.all(keys.map(async (k) => {
        const [code, ch, v] = k.split('.');
        const data = await getJSON(`data/${version().dir}/${code}.json`).catch(() => null);
        const t = data?.chapters[+ch - 1]?.find(([n]) => n === +v)?.[1] || '';
        return { code, ch: +ch, v: +v, color: marks[k], t, order: books.findIndex((b) => b.code === code) };
      }));
      rows.sort((a, b) => a.order - b.order || a.ch - b.ch || a.v - b.v);
      list = rows.length ? rows.map((r) => `<li><a href="${chLink(r.code, r.ch)}"><span class="ref"><span class="swdot" data-hl="${r.color}"></span>${esc(one(bookBy(r.code)))} ${r.ch}:${r.v}</span><span class="txt">${markName(esc(r.t))}</span></a></li>`).join('')
        : '<p class="empty">No highlights yet. Tap a verse in any chapter, then pick a colour.</p>';
    } else {
      const notes = getNotes();
      list = notes.length ? notes.map((n) => `<li><a href="${chLink(n.code, n.ch)}"><span class="ref">${esc(noteRef(n))}</span><span class="txt">${esc(n.text)}</span><span class="when">${when(n.t)}</span></a></li>`).join('')
        : '<p class="empty">No notes yet. Tap a verse in any chapter, then tap <strong>Note</strong>.</p>';
    }
    app.innerHTML = `
      <div class="book-head">
        <div class="eyebrow">Saved on this phone</div>
        <h1>Your Bible</h1>
        <p>Your saved chapters, highlights and notes stay on this device. Nobody else can see them.</p>
      </div>
      <div class="tabs" role="group" aria-label="Show">
        ${[['bookmarks', 'Chapters'], ['highlights', 'Highlights'], ['notes', 'Notes']].map(([v, l]) => `<button type="button" data-saved="${v}" aria-pressed="${v === tab}">${l}</button>`).join('')}
      </div>
      <ul class="saved-list">${list}</ul>`;
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-saved]');
    if (t) { store.set('savedTab', t.dataset.saved); renderSaved(); }
  });

  // ---------- listen (read aloud with the phone's own voice, free and offline) ----------
  // Reads one verse (or paragraph) at a time so long chapters don't get cut off, and marks the part being read.
  const speech = 'speechSynthesis' in window ? window.speechSynthesis : null;
  let listen = null; // { parts: [{ el, text }], i, paused, title }
  const RATES = [0.85, 1, 1.2];

  function pickVoice() {
    const voices = speech.getVoices().filter((v) => /^en/i.test(v.lang));
    const pref = ['en-ZA', 'en-GB', 'en-AU', 'en-IE', 'en-US'];
    for (const lang of pref) {
      const v = voices.find((x) => x.lang.replace('_', '-') === lang && x.localService) || voices.find((x) => x.lang.replace('_', '-') === lang);
      if (v) return v;
    }
    return voices[0] || null;
  }
  // Say "Lord", not "L-O-R-D".
  const forSpeech = (t) => t.replace(/\bLORD\b/g, 'Lord').replace(/\bGOD\b/g, 'God');

  function startListening(parts, title) {
    if (!speech || !parts.length) return;
    clearSelection();
    stopListening();
    listen = { parts, i: 0, paused: false, title };
    showPlayer();
    speakNext();
  }
  function speakNext() {
    if (!listen) return;
    document.querySelectorAll('.reading').forEach((el) => el.classList.remove('reading'));
    if (listen.i >= listen.parts.length) { stopListening(); return; }
    const part = listen.parts[listen.i];
    part.el.classList.add('reading');
    const r = part.el.getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 120) part.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const u = new SpeechSynthesisUtterance(forSpeech(part.text));
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = store.get('rate', 1);
    const mine = listen;
    u.onend = () => { if (listen === mine && !listen.paused) { listen.i++; speakNext(); } };
    u.onerror = (e) => { if (listen === mine && e.error !== 'interrupted' && e.error !== 'canceled') { listen.i++; speakNext(); } };
    speech.speak(u);
    updatePlayer();
  }
  function stopListening() {
    listen = null;
    if (speech) speech.cancel();
    document.querySelectorAll('.reading').forEach((el) => el.classList.remove('reading'));
    document.getElementById('player')?.remove();
  }
  function togglePause() {
    if (!listen) return;
    // pause()/resume() is unreliable on Android, so pausing stops and resuming restarts the current verse.
    listen.paused = !listen.paused;
    if (listen.paused) speech.cancel(); else speakNext();
    updatePlayer();
  }
  function showPlayer() {
    let bar = document.getElementById('player');
    if (bar) return;
    bar = document.createElement('div');
    bar.id = 'player';
    bar.className = 'versebar player';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Listening');
    bar.innerHTML = `<div class="wrap">
        <div class="top"><span class="ref"><small>Listening</small> <span id="pl-title"></span></span>
          <div class="actions">
            <button type="button" data-pl="back" aria-label="Previous verse">⏮</button>
            <button type="button" class="primary" data-pl="pause" id="pl-pause">Pause</button>
            <button type="button" data-pl="next" aria-label="Next verse">⏭</button>
            <button type="button" data-pl="rate" id="pl-rate" aria-label="Reading speed"></button>
            <button type="button" class="x" data-pl="stop" aria-label="Stop listening">✕</button>
          </div>
        </div>
      </div>`;
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-pl]');
      if (!b || !listen) return;
      const a = b.dataset.pl;
      if (a === 'stop') stopListening();
      if (a === 'pause') togglePause();
      if (a === 'back' || a === 'next') {
        listen.i = Math.max(0, Math.min(listen.parts.length - 1, listen.i + (a === 'next' ? 1 : -1)));
        listen.paused = false; speech.cancel(); speakNext();
      }
      if (a === 'rate') {
        const r = RATES[(RATES.indexOf(store.get('rate', 1)) + 1) % RATES.length];
        store.set('rate', r);
        updatePlayer();
        if (!listen.paused) { speech.cancel(); speakNext(); }
      }
    });
    document.body.append(bar);
  }
  function updatePlayer() {
    const bar = document.getElementById('player');
    if (!bar || !listen) return;
    const part = listen.parts[listen.i];
    bar.querySelector('#pl-title').textContent = part?.label || listen.title;
    bar.querySelector('#pl-pause').textContent = listen.paused ? 'Play' : 'Pause';
    const r = store.get('rate', 1);
    bar.querySelector('#pl-rate').textContent = r === 1 ? '1×' : r < 1 ? 'Slow' : 'Fast';
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#listen-chapter') && current) {
      const fromVerse = selected.size ? Math.min(...selected) : 1;
      const parts = current.verses.filter(([v]) => v >= fromVerse).map(([v, t]) => ({ el: document.getElementById('v' + v), text: t, label: `${one(current.book)} ${current.ch}:${v}` }));
      startListening(parts, `${one(current.book)} ${current.ch}`);
    }
    if (e.target.closest('#listen-reflection')) {
      const els = [...document.querySelectorAll('.reflection h1, .reflection .key, .reflection .body :is(h2, h3, p, li)')];
      const say = (el) => { const c = el.querySelector('cite'); const t = el.textContent.trim(); return c ? t.replace(c.textContent, ` ${c.textContent}`) : t; };
      startListening(els.map((el) => ({ el, text: say(el) })).filter((x) => x.text), document.title.split(' · ')[0]);
    }
  });
  window.addEventListener('pagehide', () => stopListening());
  const listenBtn = (id) => (speech ? `<button type="button" class="listen" id="${id}">▶ Listen</button>` : '');

  // ---------- reading plans ----------
  // A plan splits a list of chapters evenly over a number of days. Progress is the chapters ticked off,
  // kept on this phone. "Today" is the first day not yet finished, so missing a day never leaves you behind.
  const PLANS = [
    { id: 'nt90', name: 'New Testament in 90 days', blurb: 'About 3 chapters a day, Matthew to Revelation.', days: 90, pick: (b) => b.testament === 'NT' },
    { id: 'gospels30', name: 'The four Gospels in 30 days', blurb: 'The life of Jesus, about 3 chapters a day.', days: 30, pick: (b) => ['MAT', 'MRK', 'LUK', 'JHN'].includes(b.code) },
    { id: 'psalms30', name: 'Psalms in 30 days', blurb: 'Five psalms a day for a month.', days: 30, pick: (b) => b.code === 'PSA' },
    { id: 'bible365', name: 'The whole Bible in a year', blurb: 'Genesis to Revelation, about 3 chapters a day.', days: 365, pick: () => true },
  ];
  const planBy = (id) => PLANS.find((p) => p.id === id);
  function planDays(plan) {
    const chs = books.filter(plan.pick).flatMap((b) => Array.from({ length: b.chapters }, (_, i) => ({ code: b.code, ch: i + 1 })));
    const days = [];
    for (let d = 0; d < plan.days; d++) days.push(chs.slice(Math.round((d * chs.length) / plan.days), Math.round(((d + 1) * chs.length) / plan.days)));
    return days;
  }
  const getPlans = () => store.get('plans', {}); // { nt90: { start: 1700000000000, read: ["MAT.1", ...] } }
  const ckey = (x) => `${x.code}.${x.ch}`;
  function planState(plan) {
    const st = getPlans()[plan.id];
    if (!st) return null;
    const read = new Set(st.read);
    const days = planDays(plan);
    const doneDays = days.filter((d) => d.every((x) => read.has(ckey(x)))).length;
    const today = days.findIndex((d) => !d.every((x) => read.has(ckey(x))));
    return { st, read, days, doneDays, today };
  }
  const chName = (x) => `${one(bookBy(x.code))} ${x.ch}`;
  // "Matthew 1-3", "Matthew 28, Mark 1-2"
  function dayLabel(day) {
    const groups = [];
    for (const x of day) {
      const g = groups[groups.length - 1];
      if (g && g.code === x.code && g.to === x.ch - 1) g.to = x.ch; else groups.push({ code: x.code, from: x.ch, to: x.ch });
    }
    return groups.map((g) => `${one(bookBy(g.code))} ${g.from}${g.to > g.from ? '-' + g.to : ''}`).join(', ');
  }
  function setRead(planId, key, on) {
    const plans = getPlans();
    if (!plans[planId]) return;
    const read = new Set(plans[planId].read);
    if (on) read.add(key); else read.delete(key);
    plans[planId].read = [...read];
    store.set('plans', plans);
  }

  // Card for the home page: today's reading in each plan you follow.
  function plansCard() {
    const active = PLANS.map((p) => ({ p, s: planState(p) })).filter((x) => x.s);
    if (!active.length) return `<a class="plan-nudge" href="#plans"><span>Reading plans</span><strong>Read the New Testament in 90 days →</strong></a>`;
    return active.map(({ p, s }) => {
      if (s.today < 0) return `<a class="plan-today" href="#plan-${p.id}"><small>${esc(p.name)}</small><strong>Finished! Well done.</strong></a>`;
      const day = s.days[s.today];
      const next = day.find((x) => !s.read.has(ckey(x))) || day[0];
      return `<a class="plan-today" href="#${next.code.toLowerCase()}-${next.ch}">
          <small>${esc(p.name)} · Day ${s.today + 1} of ${p.days}</small>
          <strong>${esc(dayLabel(day))}</strong>
          <span class="progress"><span style="width:${Math.round((s.doneDays / p.days) * 100)}%"></span></span>
        </a>`;
    }).join('');
  }

  function renderPlans() {
    setCrumb('');
    document.title = 'Reading plans · Every Chapter';
    app.innerHTML = `
      <div class="book-head">
        <div class="eyebrow">Reading plans</div>
        <h1>Read a little every day</h1>
        <p>Pick a plan and we’ll show you each day’s chapters. Miss a day? No problem: it simply waits for you.</p>
      </div>
      <ul class="plan-list">${PLANS.map((p) => {
        const s = planState(p);
        return `<li><a href="#plan-${p.id}">
          <strong>${esc(p.name)}</strong><span>${esc(p.blurb)}</span>
          ${s ? `<span class="tag">${s.today < 0 ? 'Finished' : `Day ${s.today + 1} of ${p.days}`}</span><span class="progress"><span style="width:${Math.round((s.doneDays / p.days) * 100)}%"></span></span>` : `<span class="tag">${p.days} days</span>`}
        </a></li>`;
      }).join('')}</ul>`;
  }

  function renderPlan(plan) {
    setCrumb('<a href="#plans">Plans</a>');
    document.title = `${plan.name} · Every Chapter`;
    const s = planState(plan);
    const days = s ? s.days : planDays(plan);
    const show = s ? Math.max(0, s.today < 0 ? 0 : s.today) : 0;
    app.innerHTML = `
      <div class="book-head">
        <a class="back" href="#plans">← All plans</a>
        <h1>${esc(plan.name)}</h1>
        <p>${esc(plan.blurb)}</p>
        ${s ? `<p class="plan-progress">${s.doneDays} of ${plan.days} days done</p><span class="progress"><span style="width:${Math.round((s.doneDays / plan.days) * 100)}%"></span></span>`
          : `<button type="button" class="start-plan" data-start="${plan.id}">Start this plan</button>`}
      </div>
      <ol class="plan-days">${days.map((d, i) => {
        const done = s && d.every((x) => s.read.has(ckey(x)));
        return `<li class="${done ? 'done' : ''}${s && i === s.today ? ' today' : ''}" ${i === show ? 'id="plan-now"' : ''}>
          <span class="day">${done ? '✓' : i + 1}</span>
          <div><strong>${s && i === s.today ? 'Today · ' : ''}Day ${i + 1}</strong>
          <div class="chs">${d.map((x) => `<label><input type="checkbox" data-read="${ckey(x)}" ${s ? '' : 'disabled'} ${s && s.read.has(ckey(x)) ? 'checked' : ''}><a href="#${x.code.toLowerCase()}-${x.ch}">${esc(chName(x))}</a></label>`).join('')}</div></div>
        </li>`;
      }).join('')}</ol>
      ${s ? `<button type="button" class="stop-plan" data-stop="${plan.id}">Stop this plan</button>` : ''}`;
    if (s && show > 2) document.getElementById('plan-now')?.scrollIntoView({ block: 'center' });
  }

  // On a chapter page: a "Mark as read" button for each plan the chapter is in.
  function planBox(book, ch) {
    const key = `${book.code}.${ch}`;
    return PLANS.map((p) => ({ p, s: planState(p) })).filter(({ p, s }) => s && p.pick(book)).map(({ p, s }) => {
      const done = s.read.has(key);
      return `<div class="plan-mark"><span>${esc(p.name)}</span>
        <button type="button" data-mark="${p.id}" data-key="${key}" aria-pressed="${done}">${done ? '✓ Read' : 'Mark as read'}</button></div>`;
    }).join('');
  }

  document.addEventListener('click', (e) => {
    const st = e.target.closest('[data-start]');
    if (st) { const plans = getPlans(); plans[st.dataset.start] = { start: Date.now(), read: [] }; store.set('plans', plans); renderPlan(planBy(st.dataset.start)); return; }
    const sp = e.target.closest('[data-stop]');
    if (sp) {
      if (!sp.dataset.sure) { sp.dataset.sure = '1'; sp.textContent = 'Tap again to stop and clear your progress'; return; }
      const plans = getPlans(); delete plans[sp.dataset.stop]; store.set('plans', plans); renderPlan(planBy(sp.dataset.stop)); return;
    }
    const mk = e.target.closest('[data-mark]');
    if (mk) {
      const on = mk.getAttribute('aria-pressed') !== 'true';
      setRead(mk.dataset.mark, mk.dataset.key, on);
      mk.setAttribute('aria-pressed', String(on));
      mk.textContent = on ? '✓ Read' : 'Mark as read';
    }
  });
  document.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-read]');
    if (!cb) return;
    const id = location.hash.slice(1).toLowerCase().replace(/^plan-/, '');
    setRead(id, cb.dataset.read, cb.checked);
    renderPlan(planBy(id));
  });

  // ---------- search ----------
  // Type a reference ("John 3:16", "1 cor 13") to go straight there, or words to find them in the Bible and the reflections.
  // The first search loads the whole Bible (about 1.3 MB); after that it is saved for offline use.
  const ALIASES = { jn: 'JHN', jhn: 'JHN', mk: 'MRK', mt: 'MAT', lk: 'LUK', ps: 'PSA', psa: 'PSA', pss: 'PSA', prov: 'PRO', song: 'SNG', sos: 'SNG', jas: 'JAS', phil: 'PHP', php: 'PHP', phm: 'PHM', jude: 'JUD', judg: 'JDG', ezek: 'EZK', rev: 'REV' };
  const squash = (t) => t.toLowerCase().replace(/[\s.]/g, '');
  function findBook(word) {
    const w = squash(word);
    if (!w) return null;
    if (ALIASES[w]) return bookBy(ALIASES[w]);
    return books.find((b) => squash(b.name) === w || squash(b.single || '') === w || b.code.toLowerCase() === w)
      || (w.length >= 2 ? books.find((b) => squash(b.name).startsWith(w)) : null);
  }
  function parseRef(q) {
    const m = q.trim().match(/^([1-3]?\s*[a-z][a-z .]*?)\s*(\d+)(?:\s*[:.v]\s*(\d+))?$/i);
    if (!m) return null;
    const book = findBook(m[1]);
    if (!book) return null;
    const ch = +m[2];
    if (ch < 1 || ch > book.chapters) return null;
    return { book, ch, v: m[3] ? +m[3] : null };
  }
  const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'");
  const words = (q) => norm(q).split(/[^a-z0-9']+/).filter((w) => w.length > 1 || /\d/.test(w));
  function markWords(html, ws) {
    if (!ws.length) return html;
    const re = new RegExp(`\\b(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, text) => tag || text.replace(re, '<mark>$1</mark>'));
  }

  let searchQ = '';
  let searchScope = 'all';
  let searchRun = 0;
  function renderSearch() {
    setCrumb('');
    document.title = 'Search · Every Chapter';
    app.innerHTML = `
      <div class="book-head">
        <div class="eyebrow">Search</div>
        <form class="search-form" id="search-form" role="search">
          <input type="search" id="search-q" placeholder="Words, or a verse like John 3:16" value="${esc(searchQ)}" autocomplete="off" enterkeyhint="search" aria-label="Search the Bible">
          <button type="submit">Search</button>
        </form>
        <div class="tabs" role="group" aria-label="Where to search">
          ${[['all', 'Whole Bible'], ['OT', 'Old'], ['NT', 'New']].map(([v, l]) => `<button type="button" data-scope="${v}" aria-pressed="${v === searchScope}">${l}</button>`).join('')}
        </div>
      </div>
      <div id="search-results"></div>`;
    const input = document.getElementById('search-q');
    if (!searchQ) input.focus();
    document.getElementById('search-form').addEventListener('submit', (e) => { e.preventDefault(); searchQ = input.value.trim(); input.blur(); runSearch(); });
    if (searchQ) runSearch();
  }

  async function runSearch() {
    const out = document.getElementById('search-results');
    if (!out) return;
    const run = ++searchRun;
    const q = searchQ;
    if (!q) { out.innerHTML = ''; return; }
    let html = '';
    const ref = parseRef(q);
    if (ref) {
      const href = `#${ref.book.code.toLowerCase()}-${ref.ch}${ref.v ? '-' + ref.v : ''}`;
      html += `<a class="go-ref" href="${href}"><small>Go to</small><strong>${esc(one(ref.book))} ${ref.ch}${ref.v ? ':' + ref.v : ''}</strong></a>`;
    }
    const ws = words(q);
    if (ref || !ws.length) { out.innerHTML = html; return; }
    out.innerHTML = html + '<p class="loading">Searching…</p>';

    const ver = version();
    const inScope = books.filter((b) => searchScope === 'all' || b.testament === searchScope);
    const LIMIT = 300;
    const hits = [];
    let total = 0;
    const has = (t) => { const n = norm(t); return ws.every((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(n)); };
    // Reflections first: they are few, and show what the chapter is about.
    const reflHits = [];
    for (const b of inScope.filter((x) => x.reflections.length)) {
      const all = await getJSON(`data/reflections/${b.code}.json`).catch(() => ({}));
      for (const [ch, r] of Object.entries(all)) {
        // A reflection matches when its title has all the words, or its text has them as a phrase.
        const plain = norm(r.html.replace(/<[^>]+>/g, ' ')).replace(/[^a-z0-9']+/g, ' ');
        if (has(r.title) || ` ${plain} `.includes(` ${ws.join(' ')} `)) reflHits.push({ b, ch: +ch, r });
      }
    }
    // Bible text, a few books at a time so the page stays responsive.
    for (let i = 0; i < inScope.length; i += 6) {
      const chunk = await Promise.all(inScope.slice(i, i + 6).map((b) => getJSON(`data/${ver.dir}/${b.code}.json`).then((d) => [b, d]).catch(() => [b, null])));
      if (run !== searchRun) return; // a newer search started
      for (const [b, d] of chunk) {
        if (!d) continue;
        d.chapters.forEach((vs, ci) => vs.forEach(([v, t]) => {
          if (has(t)) { total++; if (hits.length < LIMIT) hits.push({ b, ch: ci + 1, v, t }); }
        }));
      }
    }
    if (run !== searchRun) return;
    html += reflHits.length ? `<h2 class="label">Reflections (${reflHits.length})</h2><ul class="search-list">${reflHits.map(({ b, ch, r }) => `
        <li><a href="#${b.code.toLowerCase()}-${ch}-reflection"><span class="ref">${esc(one(b))} ${ch}</span><span class="txt">${markWords(esc(r.title), ws)}</span></a></li>`).join('')}</ul>` : '';
    html += `<h2 class="label">${total ? `${total.toLocaleString()} verse${total === 1 ? '' : 's'}` : 'No verses found'}${total > LIMIT ? ` · showing the first ${LIMIT}` : ''} <span class="ver">${esc(ver.short)}</span></h2>`;
    html += hits.length ? `<ul class="search-list">${hits.map((h) => `
        <li><a href="#${h.b.code.toLowerCase()}-${h.ch}-${h.v}"><span class="ref">${esc(one(h.b))} ${h.ch}:${h.v}</span><span class="txt">${markWords(markName(esc(h.t)), ws)}</span></a></li>`).join('')}</ul>`
      : '<p class="empty">Try fewer words, or a different spelling.</p>';
    out.innerHTML = html;
  }
  document.addEventListener('click', (e) => {
    const sc = e.target.closest('[data-scope]');
    if (!sc) return;
    searchScope = sc.dataset.scope;
    const input = document.getElementById('search-q');
    if (input) searchQ = input.value.trim();
    sc.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === sc)));
    runSearch();
  });

  // ---------- daily verse notification ----------
  // The phone signs up with our own Netlify function (/api/push); a scheduled function sends one verse a day
  // at the hour the reader picked. Only the phone's push address and the hour are stored, nothing else.
  const pushOK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const HOURS = [5, 6, 7, 8, 12, 17, 19, 21];
  const hourLabel = (h) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const utcHour = (h) => { const d = new Date(); d.setHours(h, 0, 0, 0); return d.getUTCHours(); };
  const b64ToBytes = (b64) => {
    const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  };

  async function dailyOn(hour) {
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') {
      throw new Error('Notifications are blocked for this site. Allow them in your phone’s settings, then try again.');
    }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const r = await fetch('/api/push');
      if (!r.ok) throw new Error('The daily verse isn’t switched on yet on the website. Please try again later.');
      const { key } = await r.json();
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
    }
    const r = await fetch('/api/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), hour: utcHour(hour) }) });
    if (!r.ok) throw new Error('Couldn’t sign up just now. Check your connection and try again.');
    store.set('daily', { on: true, hour });
  }
  async function dailyOff() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
      await sub.unsubscribe().catch(() => {});
    }
    store.set('daily', { on: false, hour: store.get('daily', {}).hour || 6 });
  }

  function renderDaily(msg = '') {
    setCrumb('');
    document.title = 'Daily verse · Every Chapter';
    const st = store.get('daily', { on: false, hour: 6 });
    const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    app.innerHTML = `
      <div class="book-head">
        <div class="eyebrow">Daily verse</div>
        <h1>A verse to start your day</h1>
        <p>Get one short Bible verse on your phone each day, at the time you choose. Tap it to read the whole chapter.</p>
      </div>
      ${!pushOK ? `<p class="daily-note">${isApple && !standalone
          ? 'On iPhone, first add this site to your Home Screen: tap the Share button, then <strong>Add to Home Screen</strong>. Open it from there and come back to this page.'
          : 'This browser can’t show notifications. Try Chrome, or install the app.'}</p>`
        : `<div class="daily-box">
          <div class="row"><span>Daily verse</span>
            <div class="tabs" id="daily-onoff"><button type="button" data-daily="on" aria-pressed="${st.on}">On</button><button type="button" data-daily="off" aria-pressed="${!st.on}">Off</button></div></div>
          <div class="row"><span>Time</span>
            <select id="daily-hour" aria-label="Time for the daily verse">${HOURS.map((h) => `<option value="${h}" ${h === st.hour ? 'selected' : ''}>${hourLabel(h)}</option>`).join('')}</select></div>
          <p class="daily-msg" id="daily-msg" role="status">${esc(msg)}</p>
        </div>`}
      <p class="small-help">We only keep your phone’s notification address and the time you chose, to send the verse. No name, no email, no tracking. Turn it off here at any time.</p>`;
  }

  async function setDaily(on, hour) {
    const msg = document.getElementById('daily-msg');
    if (msg) msg.textContent = on ? 'Switching on…' : 'Switching off…';
    try {
      if (on) await dailyOn(hour); else await dailyOff();
      renderDaily(on ? `Done. Your verse will come each day at ${hourLabel(hour)}.` : 'Daily verse is off.');
    } catch (err) {
      renderDaily(err.message || 'Something went wrong. Please try again.');
    }
  }
  document.addEventListener('click', (e) => {
    const d = e.target.closest('[data-daily]');
    if (!d) return;
    const hour = +(document.getElementById('daily-hour')?.value || 6);
    setDaily(d.dataset.daily === 'on', hour);
  });
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'daily-hour') return;
    const hour = +e.target.value;
    if (store.get('daily', {}).on) setDaily(true, hour); else store.set('daily', { on: false, hour });
  });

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

  // extra: an optional second paragraph (e.g. a prayer), drawn in italics under the first.
  // bg: a background from BACKGROUNDS, or { img } for the reader's own photo.
  // place: where the words go and how big. x and y are the centre of the words (0 to 1 across and down),
  // scale makes the words bigger or smaller than the size that fits. The words never go off the picture.
  // c: the canvas to draw on (the preview), or a new one. Returns the canvas and where the words ended up.
  async function drawVersePicture(text, ref, quoted = true, extra = '', bg = BACKGROUNDS[0], place = {}, c = document.createElement('canvas')) {
    const S = 1080, pad = 110;
    const { x: px = 0.5, y: py = 0.5, scale = 1, ink = '#ffffff' } = place;
    const darkInk = isDark(ink);
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    try { await Promise.all([document.fonts.load('500 60px Literata'), document.fonts.load('italic 500 40px Literata'), document.fonts.load('700 30px Figtree')]); } catch { /* use fallback fonts */ }

    if (bg.img) {
      // The reader's own photo, cropped to fill the square, darkened so the words stay readable.
      const { naturalWidth: w, naturalHeight: h } = bg.img;
      const k = Math.max(S / w, S / h);
      ctx.drawImage(bg.img, (S - w * k) / 2, (S - h * k) / 2, w * k, h * k);
      const shade = ctx.createLinearGradient(0, 0, 0, S);
      // bg.shade (0 to 0.8) is how dark the layer over the photo is; the reader sets it with the slider.
      const a = bg.shade ?? 0.45, dark = (k) => `rgba(0,0,0,${Math.min(1, a * k).toFixed(3)})`;
      shade.addColorStop(0, dark(0.85)); shade.addColorStop(0.5, dark(1.1)); shade.addColorStop(1, dark(0.93));
      ctx.fillStyle = shade; ctx.fillRect(0, 0, S, S);
    } else {
    // Background: a colour from top-left to bottom-right, with a soft light from the top.
    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, bg.from); g.addColorStop(1, bg.to);
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    const glow = ctx.createRadialGradient(S * 0.5, -S * 0.1, 0, S * 0.5, -S * 0.1, S * 0.9);
    glow.addColorStop(0, 'rgba(255,240,200,0.22)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, S, S);
    }
    // On a photo the words get a soft shadow so they stand out: dark behind light words, light behind dark words.
    if (bg.img) { ctx.shadowColor = darkInk ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; }

    // Text: shrink until it fits.
    const paras = [{ t: quoted ? `“${text}”` : text, it: false }];
    if (extra) paras.push({ t: extra, it: true });
    const maxH = S - pad * 2 - 120;
    let size = 64, lines, lh, gap, h;
    // Smaller words also take up less width, so the whole block shrinks together.
    let wrapW = S - pad * 2;
    const layout = () => {
      lines = [];
      paras.forEach((p, n) => {
        ctx.font = `${p.it ? 'italic ' : ''}500 ${size}px Literata, Georgia, serif`;
        wrapLines(ctx, p.t, wrapW).forEach((t, m) => lines.push({ t, it: p.it, gapBefore: n > 0 && m === 0 }));
      });
      lh = size * 1.38; gap = size * 0.7;
      h = lines.length * lh + gap * (paras.length - 1);
    };
    for (; size >= 24; size -= 2) { layout(); if (h <= maxH) break; }
    // The reader's size choice, kept small enough that the words and reference still fit on the picture.
    const limit = scale > 1 ? S - 200 : maxH;
    if (scale !== 1) {
      wrapW = Math.min(S - 160, (S - pad * 2) * scale);
      size = Math.max(20, Math.min(120, Math.round(size * scale)));
      layout();
      while (h > limit && size > 24) { size -= 2; layout(); }
    }
    if (h > limit) { // very long text: cut it off with an ellipsis
      while (lines.length && h > limit) { lines.pop(); h -= lh; }
      const last = lines[lines.length - 1];
      last.t = last.t.replace(/[\s,;:.]*\S*$/, '') + (quoted && !extra ? '…”' : '…');
    }
    const refSize = Math.round(40 * Math.min(1.3, Math.max(0.6, scale))), refGap = Math.round(refSize * 2.1);
    const blockH = h + refGap;
    // How wide the words are, so they can be kept inside the picture wherever they are dragged.
    let blockW = 0;
    for (const l of lines) { ctx.font = `${l.it ? 'italic ' : ''}500 ${size}px Literata, Georgia, serif`; blockW = Math.max(blockW, ctx.measureText(l.t).width); }
    ctx.font = `italic 500 ${refSize}px Literata, Georgia, serif`;
    blockW = Math.max(blockW, ctx.measureText(ref).width);
    const edge = 36, clamp = (v, lo, hi) => (lo > hi ? S / 2 : Math.min(hi, Math.max(lo, v)));
    const cx = clamp(px * S, blockW / 2 + edge, S - blockW / 2 - edge);
    const cy = clamp(py * S, blockH / 2 + edge, S - blockH / 2 - edge - 40);
    let y = cy - blockH / 2 + size;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const l of lines) {
      if (l.gapBefore) y += gap;
      ctx.font = `${l.it ? 'italic ' : ''}500 ${size}px Literata, Georgia, serif`;
      ctx.fillStyle = ink;
      ctx.globalAlpha = l.it ? 0.88 : 1;
      ctx.fillText(l.t, cx, y);
      ctx.globalAlpha = 1;
      y += lh;
    }
    y -= lh - 10;

    // Reference
    y += refGap;
    ctx.fillStyle = darkInk ? '#7a5512' : '#d8b062'; // a deeper gold next to dark words
    ctx.font = `italic 500 ${refSize}px Literata, Georgia, serif`;
    ctx.fillText(ref, cx, y);

    // The app's name, small in the bottom-right corner (the name, not the web address, which may change).
    ctx.textAlign = 'right';
    ctx.font = '600 26px Figtree, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText(APP_NAME, S - 48, S - 44);
    return { canvas: c, x: cx / S, y: cy / S, box: { x: cx - blockW / 2, y: cy - blockH / 2, w: blockW, h: blockH } };
  }
  const pictureBlob = (c) => new Promise((resolve) => c.toBlob(resolve, 'image/png'));

  const sharePicture = (button) => sharePictureOf(button, selectedText(), `${verseRef(selected)} (${current.ver.short})`, true);

  // Backgrounds for share pictures. The reader can also pick their own photo; it never leaves the phone.
  const APP_NAME = 'Bible – Every Chapter'; // shown on share pictures
  // Colours for the words on share pictures. The reference stays gold and the app name stays white.
  const INKS = [
    { id: 'white', label: 'White', c: '#ffffff' },
    { id: 'cream', label: 'Cream', c: '#f5e9cc' },
    { id: 'gold', label: 'Gold', c: '#e6c27a' },
    { id: 'sky', label: 'Light blue', c: '#c4e4ff' },
    { id: 'rose', label: 'Pink', c: '#f9cfd9' },
    { id: 'black', label: 'Black', c: '#1b1b1b' },
  ];
  const isDark = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 128; };
  const currentInk = () => (INKS.find((i) => i.id === store.get('ink', 'white')) || INKS[0]).c;
  const BACKGROUNDS = [
    { id: 'green', label: 'Green', from: '#2d5b4e', to: '#173329' },
    { id: 'navy', label: 'Navy', from: '#2b4a72', to: '#111f33' },
    { id: 'plum', label: 'Plum', from: '#5e3355', to: '#2a1426' },
    { id: 'clay', label: 'Clay', from: '#a4532f', to: '#4a1f10' },
    { id: 'slate', label: 'Slate', from: '#4a5560', to: '#1a1f24' },
    { id: 'gold', label: 'Gold', from: '#9a7426', to: '#3f2c08' },
  ];
  let ownPhoto = null; // the reader's photo for this visit (an Image)
  async function loadOwnPhoto(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }
  // Shrink a photo to at most 1600 px so it draws fast and can be remembered on the phone.
  async function readPhoto(file) {
    const raw = await loadOwnPhoto(URL.createObjectURL(file));
    const k = Math.min(1, 1600 / Math.max(raw.naturalWidth, raw.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(raw.naturalWidth * k); c.height = Math.round(raw.naturalHeight * k);
    c.getContext('2d').drawImage(raw, 0, 0, c.width, c.height);
    URL.revokeObjectURL(raw.src);
    const data = c.toDataURL('image/jpeg', 0.85);
    try { localStorage.setItem('twt.bgPhoto', data); } catch { /* too big or blocked: use it for this visit only */ }
    return loadOwnPhoto(data);
  }
  async function currentBg() {
    const id = store.get('bg', 'green');
    if (id === 'photo') {
      if (!ownPhoto) { try { const d = localStorage.getItem('twt.bgPhoto'); if (d) ownPhoto = await loadOwnPhoto(d); } catch { /* none */ } }
      if (ownPhoto) return { img: ownPhoto, shade: store.get('shade', 45) / 100 };
    }
    return BACKGROUNDS.find((b) => b.id === id) || BACKGROUNDS[0];
  }

  // Share a picture of some text with its reference under it: a verse (in quotes), a "something to carry
  // with you" paragraph or a prayer. Shows a preview first, where the reader can change the background.
  async function sharePictureOf(button, text, ref, quoted, extra) {
    const name = ref.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.png';
    const canShare = !!navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' })] });
    let blob = null, url = null;
    const sheet = openSheet(`
      <h3>Your picture</h3>
      <canvas class="verse-pic" id="pic-preview" role="img" aria-label="Picture of ${esc(ref)}"></canvas>
      <p class="small-help pic-hint">Drag the words to move them. Pinch to make them bigger or smaller.</p>
      <div class="bg-choices" role="group" aria-label="Background">
        ${BACKGROUNDS.map((b) => `<button type="button" class="bg-sw" data-bg="${b.id}" style="background:linear-gradient(135deg,${b.from},${b.to})" aria-label="${b.label} background"></button>`).join('')}
        <label class="bg-sw photo" data-bg="photo" aria-label="Use your own photo"><input type="file" accept="image/*" id="bg-file" hidden><span aria-hidden="true">+</span><small>Your photo</small></label>
      </div>
      <div class="ink-choices" role="group" aria-label="Text colour">
        <span>Text colour</span>
        ${INKS.map((i) => `<button type="button" class="ink-sw" data-ink="${i.id}" style="--ink-c:${i.c}" aria-label="${i.label} text"></button>`).join('')}
      </div>
      <label class="shade-ctl" id="shade-ctl" hidden>Photo brightness
        <input type="range" id="shade" min="0" max="80" step="5" aria-label="How dark the layer over your photo is">
      </label>
      <div class="pic-actions">
        ${canShare ? '<button type="button" class="save-pic" id="pic-share">Share</button>' : ''}
        <a class="save-pic ${canShare ? 'quiet' : ''}" id="pic-save" download="${esc(name)}">Save picture</a>
      </div>
      <p class="small-help" id="pic-msg">${canShare ? 'Tap Share, then choose WhatsApp or your status.' : 'Save it, then send it on WhatsApp or post it as your status.'}</p>`);
    const canvas = sheet.querySelector('#pic-preview');
    const place = { x: 0.5, y: 0.5, scale: 1, ink: currentInk() }; // position and size are fresh for every picture: each text is a different length
    const mark = () => {
      const id = store.get('bg', 'green');
      sheet.querySelectorAll('[data-bg]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.bg === id)));
      const ink = store.get('ink', 'white');
      sheet.querySelectorAll('[data-ink]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.ink === ink)));
      sheet.querySelector('#shade-ctl').hidden = !(id === 'photo' && ownPhoto);
    };
    // The slider runs from a dark photo (left) to the photo at full brightness (right); the words stay solid.
    const slider = sheet.querySelector('#shade');
    slider.value = 80 - store.get('shade', 45);
    let pending = null;
    slider.addEventListener('input', () => {
      store.set('shade', 80 - +slider.value);
      clearTimeout(pending); pending = setTimeout(redraw, 60);
    });
    // Drawing the preview is quick; making the file to share or save is slower, so it waits until the reader stops.
    let fileTimer = null, drawing = null, again = false;
    const makeFile = async () => {
      blob = await pictureBlob(canvas);
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      sheet.querySelector('#pic-save').href = url;
    };
    const redraw = async (soon = false) => {
      if (drawing) { again = true; return drawing; } // one drawing at a time; catch up with the latest after
      drawing = (async () => {
        do {
          again = false;
          const r = await drawVersePicture(text, ref, quoted, extra, await currentBg(), place, canvas);
          place.x = r.x; place.y = r.y;
        } while (again);
      })();
      await drawing; drawing = null;
      mark();
      clearTimeout(fileTimer);
      blob = null;
      if (soon) fileTimer = setTimeout(makeFile, 250); else await makeFile();
    };
    // Drag the words with one finger (or the mouse); pinch with two fingers (or use the mouse wheel) to size them.
    const fingers = new Map(); // pointerId -> where it is on the picture (0 to 1)
    let gesture = null;
    const toPicture = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    const setScale = (v) => { place.scale = Math.min(1.6, Math.max(0.5, v)); };
    const startGesture = () => {
      const pts = [...fingers.values()];
      if (pts.length === 1) gesture = { kind: 'drag', dx: place.x - pts[0].x, dy: place.y - pts[0].y };
      else if (pts.length >= 2) {
        const [a, b] = pts;
        gesture = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y) || 0.01, scale: place.scale,
          dx: place.x - (a.x + b.x) / 2, dy: place.y - (a.y + b.y) / 2 };
      } else gesture = null;
      canvas.classList.toggle('dragging', !!gesture);
    };
    canvas.addEventListener('pointerdown', (e) => {
      fingers.set(e.pointerId, toPicture(e));
      try { canvas.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ }
      startGesture();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId) || !gesture) return;
      fingers.set(e.pointerId, toPicture(e));
      const pts = [...fingers.values()];
      if (gesture.kind === 'drag') { place.x = pts[0].x + gesture.dx; place.y = pts[0].y + gesture.dy; }
      else {
        const [a, b] = pts;
        setScale(gesture.scale * Math.hypot(a.x - b.x, a.y - b.y) / gesture.dist);
        place.x = (a.x + b.x) / 2 + gesture.dx; place.y = (a.y + b.y) / 2 + gesture.dy;
      }
      redraw(true);
    });
    const lift = (e) => {
      if (!fingers.delete(e.pointerId)) return;
      startGesture(); // a pinch that loses a finger carries on as a drag
      redraw(true);
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); setScale(place.scale * Math.exp(-e.deltaY / 400)); redraw(true); }, { passive: false });
    sheet.querySelector('#sheet-close').addEventListener('click', () => { if (url) URL.revokeObjectURL(url); });
    sheet.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-bg]');
      if (b) { store.set('bg', b.dataset.bg); redraw(); }
      const k = e.target.closest('button[data-ink]');
      if (k) { store.set('ink', k.dataset.ink); place.ink = currentInk(); redraw(); }
    });
    // Tapping "Your photo" again when one is already chosen just uses it; choosing a new file replaces it.
    sheet.querySelector('#bg-file').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try { ownPhoto = await readPhoto(f); store.set('bg', 'photo'); await redraw(); } catch (err) { console.error(err); sheet.querySelector('#pic-msg').textContent = 'That photo couldn’t be opened. Try another one.'; }
    });
    sheet.querySelector('#pic-share')?.addEventListener('click', async (e) => {
      if (!blob) { clearTimeout(fileTimer); await makeFile(); }
      try {
        // Picture only, no text: otherwise WhatsApp puts the text under the picture as a caption.
        await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] });
      } catch (err) { if (err.name !== 'AbortError') flash(e.currentTarget, 'Couldn’t share'); }
    });
    await redraw();
  }

  // ---------- router ----------
  // keep: re-draw the page in place (e.g. after changing Bible version) without closing the sheet or scrolling.
  async function route(keep = false) {
    if (!keep) closeSheet();
    if (!keep) { clearSelection(); stopListening(); current = null; }
    const h = decodeURIComponent(location.hash.slice(1)).toLowerCase();
    let m;
    try {
      if (h === 'feel') renderFeelings();
      else if (h === 'saved') await renderSaved();
      else if (h === 'plans') renderPlans();
      else if (h === 'search') renderSearch();
      else if (h === 'daily') renderDaily();
      else if ((m = h.match(/^([1-3]?[a-z]{2,3})-(\d+)-(\d+)$/)) && bookBy(m[1])) {
        const b = bookBy(m[1]);
        await renderChapter(b, Math.min(Math.max(1, +m[2]), b.chapters));
        const el = document.getElementById('v' + m[3]);
        if (el) { el.classList.add('hl'); requestAnimationFrame(() => el.scrollIntoView({ block: 'center' })); return; }
      }
      else if ((m = h.match(/^plan-([a-z0-9]+)$/)) && planBy(m[1])) renderPlan(planBy(m[1]));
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
