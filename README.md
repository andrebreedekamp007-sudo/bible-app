# Bible – Every Chapter

The whole Bible, with a sermon-style reflection on each chapter: the story in short,
what was happening then, what it means for us now, a true real-life story, a question
and a short prayer.

The site is plain HTML, CSS and JavaScript with no framework, so it can be hosted on any
static host and later wrapped as an Android app.

## Bible text

World English Bible, British Edition (public domain), in `source/`:
`webbe.txt` has one verse per line, lined up with the references in `vref.txt`.
This is the default, and the version the reflections quote.

Readers can switch the chapter text (in the "Aa" settings) to:

- **Berean Standard Bible**, public domain since 30 April 2023 ([licence](https://berean.bible/licensing.htm)):
  `bsb.txt`, lined up with `vref.txt` (from the BibleNLP eBible corpus).
- **King James Version**, public domain outside the UK ([details](https://ebible.org/kjv/copr.htm)):
  `kjv.json`, the 66 books in order, each a list of chapters of verses (from github.com/thiagobodruk/bible).
  Malachi 4 is renumbered as 3:19-24 to match the WEB.
Source: the eBible.org corpus (github.com/BibleNLP/ebible, `corpus/eng-engwebpb.txt`).

"LORD" and "GOD" in capitals stand for God's Hebrew name, YHWH (Yahweh). The site shows
them in small capitals; tapping one explains the Hebrew name.

## Reflections

One Markdown file per chapter in `content/reflections/<BOOK>/<chapter>.md`, for example
`content/reflections/MAT/005.md`. Front matter:

```
---
title: "Upside-Down Blessings"
key_verse: "5:44"
---
```

Use the same section headings as the existing files. When you quote the Bible, put the
reference straight after the quote, like `"Blessed are the merciful" (verse 7)` or
`"..." (John 3:16)`; `npm run check` then confirms every quote matches the Bible text.

## Feelings finder

`content/feelings.json` lists the feelings on the "How are you feeling today?" finder
(`#feel` on the site). Each feeling has a few comforting sentences and chapters to read,
written like `"MAT 6"`, each with one line on why it helps. `npm run check` confirms every
chapter exists. Chapters that have a reflection are shown first.

## Build and run

```
npm run check   # every quoted verse matches the text
npm run build   # writes site/data/
npm run serve   # http://localhost:8000
```

`site/` is the whole website. Publish that folder to any static host.

## Daily verse notification (one-time setup on Netlify)

The daily verse is sent by two small Netlify functions in `netlify/functions/`:
`push.mjs` keeps the sign-ups (in Netlify Blobs) and `daily-verse.mjs` runs every
hour and sends the day's verse to readers who chose that hour. The list of verses
is in `netlify/lib/verse-of-the-day.mjs`. Both are free on Netlify's free plan.

It needs three settings, added once in Netlify under
**Site configuration > Environment variables**:

1. On any computer with Node installed, run `npx web-push generate-vapid-keys`.
   It prints a public key and a private key.
2. Add `VAPID_PUBLIC_KEY` (the public key) and `VAPID_PRIVATE_KEY` (the private key).
   Keep the private key secret: never put it in GitHub.
3. Add `VAPID_SUBJECT` as `mailto:` followed by an email address push services
   can contact, for example `mailto:you@example.com`.
4. Redeploy the site (**Deploys > Trigger deploy**).

Until these are set, the Daily verse page tells readers it isn't switched on yet.
Never change the keys once readers have signed up, or their sign-ups stop working.
