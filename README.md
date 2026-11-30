# Bible – Every Chapter

The whole Bible, with a sermon-style reflection on each chapter: the story in short,
what was happening then, what it means for us now, a true real-life story, a question
and a short prayer.

The site is plain HTML, CSS and JavaScript with no framework, so it can be hosted on any
static host and later wrapped as an Android app.

## Bible text

World English Bible, British Edition (public domain), in `source/`:
`webbe.txt` has one verse per line, lined up with the references in `vref.txt`.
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
