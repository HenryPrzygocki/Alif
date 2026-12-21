# Alif

Read, listen and memorize the Quran, even if you don't read Arabic yet: every word comes with its transliteration and meaning, and the verse being recited is marked as you listen. Made for new Muslims and anyone memorizing without speaking Arabic. Learning to read the letters (the **Iqra** method) is there too, for when you want it.

**Open it:** <https://henryprzygocki.github.io/Alif/>. Free, no account. Works on a computer or a phone (add it to your home screen and it opens like an app).

## What's in it

| Page | What it does |
|---|---|
| **Learn** (home) | The surah you are memorizing, with a dot per verse and one button to carry on from the next verse; **⤓ Keep offline** under it keeps that surah's recitation on the phone in one tap (its size shown first); a download the connection cuts carries on where it stopped, also after the page reloads, so Memorize plays with no signal. Below it, your surahs (the ones you know, ticked) and what to learn after: suggested path, shortest, most words you already know, or by topic. New here? It starts you on Al-Fātiḥah and explains the three steps. Finish a surah and the next one is a tap away |
| **Quran** | All 114 surahs, to read and listen to. **Continue reading** where you stopped; at the end of a surah, go on to the next one (the player can carry on into it too). Surahs you have memorized are marked ✓ Memorized in the list, and **Hide memorized** takes them out |
| **Text size** | Arabic and transliteration each have their own − / + (80% to 200%), above the verses on every surah page and in Setup. Kept for the whole site: both layouts, Memorize, Test and the Iqra pages |
| **Loop what you learned** | Read → Options → Verses: “1–5 · what I’ve learned” plays only the verses you have learned so far (Learn's “Listen to verses 1–5” chooses it and plays); with “Start again” they loop, with about two seconds of quiet before each start (recordings end in up to 16 s of their own quiet after the reciter's last sound, each its own: it is measured for every reciter, counted, and no more than a second of it played), counted on the player and the lock screen (“time 3 of 10”); **How many times** (Always, 3×, 5×, 10×, 20×) stops it after that many, for listening on repeat while you memorize; “Choose…” picks any stretch (from 10 to 15, say), kept per surah, to play or loop; **Speed** 0.5×, 0.75×, 1×, 1.25× or 1.5× (slower to copy a hard verse, faster to revise one known), kept for next time |
| **Tajweed colours** | Reciter, translation and more → Tajweed colours: On. Each rule in its colour (madd, ghunnah, ikhfāʾ, idghām, iqlāb, qalqalah, silent letters), in every layout, with a key, and the tapped word names its rules. Data: `tools/build_tajweed.py` |
| **On a phone** | The screen stays on while you memorize, test yourself, read Iqra or listen; once you have something to keep, Learn offers to **install Alif as an app** where the browser can (Chrome on Android or Linux: one tap; on an iPhone, the Home Screen tip), so it opens full screen and its storage is kept for good; the lock screen shows the surah and verse with play / pause and next / previous ; works offline for pages and surahs you have opened before (sw.js, network first: online you always get the latest). **Keep this surah offline** (Reciter, translation and more) stores its recitation on the phone, so Read and Memorize play with no signal |
| **A surah** | **Read**, in two layouts: **Mushaf**, plain Arabic flowing like a printed page with its verse markers, broken where the pages of the 604-page Madinah mushaf break, so "page 50" means the same as in yours, with each juz marked; type "page 50" or "juz 30" in the Quran search to open it, a verse by its numbers or its surah's name, however spelled ("2:255", "kahf 10", "rehman 13"), to open at it, or a word ("patience") for the verses whose meaning mentions it: in English by [alquran.cloud](https://alquran.cloud)'s search (needs a connection), with the word's endings and plurals ("wife" finds wives, not a longer word: "bee" not been); with the meaning in Português, or a word with accents, in Helmi Nasr's Portuguese on the phone, with or without the accents ("paciencia" finds paciência) and its plurals, offline once fetched (about 320 KB, once). A link can open one verse or a range: `#surah-2-255` opens Al-Baqarah at Āyat al-Kursī, `#surah-67-1-5` opens Al-Mulk with verses 1–5 to play (for a teacher to send); **Send a link** under the player's options shares or copies the link to the verses chosen there. The pause signs a surah uses are explained above it, and the 15 places of prostration (۩) under their verse (tap a verse for its meaning, to play from there, to share it or ☆ save it: the Quran page lists saved verses, each with a note, which shows under the verse in Word by word and Memorize; − and + beside ع and abc set the size of the Arabic and the transliteration), or **Word by word**, verse by verse with any reciter (tap a verse's number to play from there or just that verse, or **Share** it: its Arabic, meaning and a link, to WhatsApp or your teacher, or ☆ save it), the verse being recited marked, tap a word to hear it alone, repeat each verse (with a breath of a second before each repeat), **Build up** (verse 1, then 1–2, then 1–3…, a breath before each step, shown on the player and the lock screen, where ⏮ ⏭ go a step back or on; paused, Play goes on with the step: the way a surah is learned by ear, with the phone locked), pause for you to repeat, **Meaning after each verse: English or Português** (the translation the page shows, read aloud after each verse: Saheeh International from EveryAyah, Helmi Nasr from QuranEnc; streamed, skipped with no connection), loop. **Memorize**, one verse at a time (a long one, like Āyat al-Kursī, part by part, split at its pause marks, and pieces over 16 words halved), the way hifẓ is taught: listen and repeat 3–20 times, say it from memory in three rounds as the words fade, then join it to the verses before; record yourself and compare, and **Send to my teacher** (the recording as one audio file, through the share sheet: WhatsApp, Mail…; where the browser can't share files, as Chrome and Firefox on Linux, the recording is saved as a file and the message copied, to attach and paste). **Test**: say it from memory, put the words in order, what comes next, what does it mean (a word from the verses you learned, four meanings from the surah to pick from). **I already know this one** marks it in one tap (with Undo, and **Not memorized?** later), with a recording of yourself as a keepsake, which you can send to your teacher too. With no pause selected, verses play back to back from one continuous recording of the whole surah (Quran.com's, with word timings, or mp3quran.net's, with verse timings), so there is no gap between them; other reciters load the next verse ahead. Transliteration, both, or Arabic only |
| **Revise** | Recite whole surahs you know, verse by verse, and check yourself. With **revision reminders** on (Setup; off unless you turn them on), a surah comes back the next day, then after three days, a week, two weeks, a month and two months, and Learn says how many are waiting. After Reveal, tap a word you slipped on to mark it, or mark one your teacher corrected from Read or Memorize (tap the word, then **Mark** on its card; a verse not begun keeps its mark without starting its schedule): it is underlined in Read and Memorize and named under "Verses that keep slipping" until you get the verse right twice in a row, on later days. Only the first recall of a verse each day moves it on: a verse you missed and then got right in the same session still comes back tomorrow. **Listen to all my surahs** plays every surah you know one after another, round and round ("When it ends: My surahs" in the player). **Keep my surahs offline** keeps the recitation of every surah you know in one tap, so Revise works with no signal |
| **Reciters** | 29, grouped: **teacher's picks** (Māhir al-Muʿayqlī, Haytham ad-Dukhayn, Badr at-Turkī, Mishārī al-ʿAfāsī as easy to follow and good to copy; Muḥammad al-Luḥaydān and Bandar Balīlah with styles of their own; Idrīs Abkar; ad-Dukhayn, Balīlah and Abkar are cut verse by verse from their whole-surah recordings by mp3quran's verse timings, so they work everywhere; at-Turkī and al-Luḥaydān are whole surahs only and memorize verse by verse with Al-Muʿayqlī; Muḥammad ash-Shahāwī and ʿUmar Sildinskiy linked on YouTube), for learning (Al-Ḥuṣarī's teaching recitation, Al-Minshāwī with children repeating after him), murattal, mujawwad, and other readings: Noreen Muḥammad Ṣiddīq in the riwāyah of ad-Dūrī ʿan Abī ʿAmr (whole surahs; the text shown is Ḥafṣ, so some words differ) |
| **Alphabet → Practice** | Pick **Letters** or **Words**, then **Read aloud** (you say it, reveal, mark what you missed), **Pick the answer**, or **Type it**. Words are real words from the Quran, graded like the Iqra books: fatḥa only (Iqra 2), all vowels (3), tanwīn and sukūn (4), shadda and al- (5), any word (6), 2 to 6 letters long, each with its meaning and where it appears, and ▶ Hear once you have read or answered it (Quran.com's recording of that word). Typed answers are checked loosely on spelling (ḥ or h, ā, aa or a, ʿ or nothing) but strictly on letters and short vowels, and from level 5 (and Iqra book 5) a doubled letter (shadda) has to be typed twice. Letters: read the sounds, letter names, and quizzes with look-alike choices. Practice stays within the letters you select. Transliteration in **English** (the default) or **Português (Brasil)**, Iqra style |
| **Alphabet → Practice → Iqra book** | Your Iqra book, page by page, the way you read it with your teacher. Pick the book (1–6) and the page: the page shows its new letter or rule in red at the top, then rows to read from the right. Read a row aloud, check it, tap what you missed, and get the teacher's kind of hint (how the letter sounds, which letter it gets mixed up with). Finish the page fluently and go on to the next one, or read it again; bright readers can skip ahead. Every page you finish goes on your **performance card**, like the one at the back of the book. Pages follow the books' order (book 1: one new letter per page; book 2: joined letters, then long ā; book 3: kasra, ḍamma, long ī and ū; book 4: tanwīn, sukūn, qalqala; book 5: al-, stopping, shadda, ghunna; book 6: nūn rules, pause signs, Luqmān 12–19 and the end of Al-Baqarah). A page has the same rows every time you open it, like the printed page: drills for books 1–2 (with a few real Quran words in book 2), real Quran words and phrases from book 3 on (`tools/build_iqra.py`). Once a row is checked, ▶ Hear the row (when every word in it can be heard), or tap a word: a word by Quran.com's recording of it, words read together and a stop cut from al-Ḥuṣarī's recitation of the verse, so the joining and the pause are heard as they are read (a row where he reads otherwise has nothing to play: `tools/iqra_audio.py`). Pick and Type work on every page too |
| **Alphabet → All letters** | All 28 letters + hamza by shape, with name, sound, pronunciation tip, forms, vowels and look-alikes |
| **Alphabet → Keyboard** | Type Arabic with Latin keys on the [Lexilogos Quranic keyboard](https://www.lexilogos.com/keyboard/arabic_quranic.htm) layout. Every Latin letter types something Arabic |
| **Progress** | Surahs by heart and in progress first, with how far you are through Juz ʿAmma, then streak, calendar (tap a day to see it; letters read and time listening and repeating both count) and alphabet stats |
| **Setup** (gear) | Iqra book (or none), Ramadan countdown, a daily reminder in your phone’s calendar (an .ics file, or a Google Calendar link), revision reminders, font, theme, backup / restore |

Progress and every setting are saved in the browser (`localStorage`), per device: nothing is sent anywhere. Use **Setup → Download backup** (on a phone, **Save backup**, through the share sheet) to move to another device. **Restore from backup** then says what each side holds (saved verses and marked words too) and offers **Combine both**, which keeps what was done on both devices (each verse as last met, every day practised, marked words, saved verses, Iqra pages; settings as on this device; what was removed on either since stays removed), or **Replace with the backup**; either can be undone. Setup also lists the recitations kept on this phone for offline use, with their size and Remove.

On phones the four pages (Learn, Quran, Alphabet, Progress) sit in a bar at the bottom; the gear at the top opens Setup.

## Run it

No build step. Any static server works:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

### Releasing a change

First run `python3 tools/stamp.py` (below), then `node tools/check.js`: it checks the Quran data (114 surahs, 6,236 verses, mushaf pages
and juz where the printed mushaf has them) and the readings (none left with Arabic, no letter
written three times, every practice word accepted as it is shown, in both spellings), one line per
check, and fails if any does not hold.

A change to the player, Keep offline or saved progress also needs `node tools/play-check.js` (5 to 8
minutes; needs Playwright with Chromium and a connection). It serves the app itself, opens it as
an Android phone and checks: progress saved by eight earlier versions (`tools/fixtures/old-saves.json`)
opens with nothing lost; a kept surah plays with no connection, and one kept the way it no longer is (An-Naba
before Dec 19) is kept again by itself when opened online; a download cut halfway carries on where
it stopped; a verse that can't load with no connection, in a surah on repeat, waits for it and then plays; a long
verse's first and last parts (Memorize, In parts) keep its first and last word; a surah on repeat, or a stretch of
it, leaves about 2 s between his last word and the start again (measured from where his voice ends, not from the data
that sets the cut), keeps its count over a pause and stops after “How many times”; Build up goes 1, 1–2, 1–3, with
⏭, “Go on” and ⏭ in the breath; odd stored data doesn't stop a surah opening; Revise counts only the
day's first recall of a verse; with ʿAfāsī, “▶ Just this verse” on
113:5 plays all of it and nothing of verse 4 (cut from his surah recording, where the app plays it from), verse by
verse it plays his own verse file, An-Naba's verses play his files, and with Quran.com's API down the stand-in
recording plays to its end. Since Dec 20 also: Keep offline's size on a slow or flaky connection; a word marked from
Read and its save; Send to my teacher on Linux; Test's summary and "Words you know"; Learn's Revise link; the speeds
offered and the one chosen kept; Restore's Combine both (two phones, the same verse on both, a removal kept removed); the phone pausing the
sound (a call, headphones out) taken as a pause; a verse, page or juz found reading across the row; Share sending a
verse's Arabic, meaning and link; Saved verses kept through a reload, a backup and Combine, and a long note read whole
and shown under its verse; the plural search when one of its two searches does not answer (either one); Restore's box
naming saved verses and notes; a verse found by its surah's name; and a verse link leaving your chosen verses alone.

`python3 tools/stamp.py` gives every script, the stylesheet and the files loaded later (`window.FILE_VERSION`:
the other pages, the keep-alive sound) a hash of its own content in its address, which the service worker answers
from its copy at once, so a release downloads only the files it changed (check.js fails if one was changed without
it); and updates `version.json`, which open tabs check to show a "Reload now" bar. The data (`data/`) carries a hash of each folder's content instead (`window.DATA_VERSION`),
which the service worker answers from its copy at once: a release that changes only code makes no phone
download the texts again, and one that changes a reciter's timings fetches only that folder again.

### Share images and icons

`img/og.png` (the preview shown when the link is sent on WhatsApp and elsewhere) and the app icons are rendered from
`tools/make_images.js`. Change the name or tagline at the top of that file and run `node tools/make_images.js`.
The full web address in the `og:` tags in `index.html` must match where the site is published.

### Publish with GitHub Pages

Repository **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**. The site appears at `https://<username>.github.io/<repo>/`.

## How the code is laid out

```
index.html          shell + script tags
sw.js               offline: code and data by their content's hash from the phone's copy; the page network first, the last copy with no connection
css/app.css         all styles (colour tokens at the top, light + dark)
fonts/              Quran fonts (self-hosted)
js/core.js          helpers: element builder, dates, storage, random
js/data.js          ← the content: letters, groups, vowels, marks, modes, fonts
js/iqra.js          the Iqra books, page by page: each page's lesson, rows and checks
js/words.js         practice words: reading each word, checking a typed reading
js/voice.js         hearing single letters (switched off, see below)
js/store.js         saved progress + derived stats (mastery, streaks, weak letters)
js/ramadan.js       next Ramadan from the Umm al-Qura calendar (overridable)
js/translit.js      Latin → Arabic typing engine
js/quran-translit.js  Uthmani text → transliteration that follows recitation (waṣl, sun letters, idgham, iqlab, stops)
js/quran.js         surah data loading + recitation audio (repeat, pauses, word timings)
js/surah-info.js    what each surah is about, and when it is commonly recited
js/views/*.js       one file per page
js/app.js           navigation, theme, font
data/quran/         surah text, word meanings, the English translation, mushaf pages (tools/build_quran.py, tools/add_pages.py)
data/quran/pt/      the Portuguese translation, one list per surah, fetched only when Português is chosen
data/tajweed/       tajweed colours per word (tools/build_tajweed.py)
data/timings/       verse timings in the breath between verses, for reciters cut from whole surahs (tools/snap_timings.py);
                    <reciter>-tail.json, the quiet each recording a surah can end on ends in (tools/tails.js);
                    surahs whose Quran.com verse times miss his pauses play his verse files (tools/afasy_cuts.py)
data/words.json     practice words (tools/build_words.py)
data/similar.json   look-alike verses in other surahs, shown in Revise (tools/build_similar.py)
data/iqra.json      words for the Iqra pages of books 3-6, each with where it is (surah:verse:word) (tools/build_iqra.py)
tools/iqra_audio.py gives each Iqra row its word place, only where al-Ḥuṣarī reads it as the row teaches (after build_iqra.py)
tools/check.js      checks the data and readings (run before releasing)
tools/play-check.js checks playback, Keep offline and old saved progress in a browser (run before releasing)
tools/fixtures/     progress saved by earlier versions, for play-check.js
```

Plain JavaScript, no framework. New letter drills mostly mean new data in `js/data.js` plus a generator in `js/views/practice.js`; Iqra pages are defined in `js/iqra.js` (`add(book, from, to, …)`) with their words in `data/iqra.json`.

## Letter audio (switched off)

Hearing individual letters is built but turned off until there is a good recording of each letter on its own.
To turn it on, edit the top of `js/voice.js`: set `enabled: true` and either

- `source: 'files'` and add recordings to `audio/letters/` — `baa.mp3` (the name), `baa-a.mp3`, `baa-i.mp3`, `baa-u.mp3`, … (letter ids are in `js/data.js`), or
- `source: 'teacher'` to get a "Record your teacher" card on the Letters page (clips saved in the browser).

Then ▶ Hear buttons appear on the Letters page, after revealing a practice row, and in quiz feedback.

## Ideas for next modules

What comes next, and what each review found, is kept in [BACKLOG.md](BACKLOG.md).

## Credits

- Quran text: Uthmani script from [QuranEnc](https://quranenc.com) via the `quran-cloud` package (CC BY 4.0), English translation Saheeh International
- Word-by-word meanings: [Quran.com](https://quran.com) (via `@kmaslesa/holy-quran-word-by-word-full-data`)
- Portuguese translation: Helmi Nasr, via [fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api); read aloud per verse from [QuranEnc](https://quranenc.com)
- Recitations streamed from [Quran.com](https://quran.com) (with word timings), [EveryAyah](https://everyayah.com) and [QuranicAudio](https://quranicaudio.com) (Noreen Ṣiddīq, from Naqaa Studio), and [mp3quran.net](https://mp3quran.net) (whole-surah recordings with verse timings: for playing straight through, and for the teacher's picks cut verse by verse). For those cut-up reciters, `data/timings/` holds mp3quran's timings moved into the breath between verses, measured from the recordings by `tools/snap_timings.py` (theirs can be off by half a second, enough to clip a word when one verse is repeated); and where mp3quran's timings leave a verse out (the last verse of most of al-Ḥudhayfī's surahs), it is the stretch between the verses either side, the last to the end of the recording
- Tajweed colours: Quran.com's tajweed markup, carried onto this text letter by letter by `tools/build_tajweed.py`
- Mushaf page and juz numbers (the 604-page Madinah mushaf): Quran.com's API, added by `tools/add_pages.py`
- Practice words and the "words you know" lists are built from the same Quran text by `tools/build_words.py` and `tools/build_vocab.py`

- **KFGQPC Uthmanic Script Hafs** font by the King Fahd Glorious Quran Printing Complex, and the **IndoPak Nastaleeq** font, both as distributed by [Quran.com](https://github.com/quran/quran.com-frontend-next). For letter practice, `fonts/uthmanic-hafs-letters.woff2` is the same font with the two dots drawn under a final or lone ي (the mushaf leaves them off); made with `tools/make_letters_font.py`. The surah pages use the original
- Amiri Quran, Scheherazade New, Noto Naskh Arabic, Literata and Instrument Sans via Google Fonts (the phone's own monospace font for numbers in code style). `fonts/translit-marks-*.woff2` holds Literata's ʿ and ʾ with tighter spacing (SIL Open Font License), made with `tools/tighten_marks.py`
- Typing layout follows [Lexilogos](https://www.lexilogos.com/keyboard/arabic_quranic.htm)
- Lesson order follows *Iqra: Cara Cepat Belajar Membaca Al-Qur'an* by KH. As'ad Humam
