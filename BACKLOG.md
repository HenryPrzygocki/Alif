# Backlog

Open items first, most useful first. Each one is fixed, tested and saved on its own.

## Review angles used

| Angle | Last used |
|---|---|
| (a) asked for, got only in part | 2026-12-15 03:48 UTC |
| (b) wrong results | 2026-12-15 03:32 UTC |
| (c) using it the owner's way, on the owner's screens | 2026-12-15 04:15 UTC |
| (d) when something fails | 2026-12-14 23:10 UTC |
| (e) are the texts, numbers and tests true | 2026-12-14 23:21 UTC |
| (f) what can go | 2026-12-14 23:29 UTC |
| (g) new things worth most | 2026-12-14 23:37 UTC |

## Open

1. **Learn's "Back up" lands 3½ screens above the Save backup button.**
   Done when: Back up on Learn saves the backup directly (the same share sheet as Setup) or lands with Save backup on screen.

2. **Words missed on an Iqra page lead nowhere from the page.** "To fix" is only under Alphabet → Words.
   Done when: a summary with missed single words offers "Practise these (N)", opening Words → To fix; Learn's Iqra card says "N words to fix" while any are left.

3. **The Home Screen hint is near the bottom of Learn** (about 3 screens down).
   Done when: in iPhone Safari with something learned, it appears right under the surah card; Not now still hides it.

4. **In Join, only the first verse's cue is in view** (cues at y=231, 655, 1078 on a 664 px screen; big blank tiles).
   Done when: joining Al-Mulk 4–6 at 390×664, all three cue words are above the action bar.

## Needs the owner

(nothing)

## Done

- 2026-12-14 · Iqra → Type in Portuguese accepts right answers without accents (masiro) and the English spelling; checked: 531 phrase items of books 3–6, 0 rejected in pt and en, typed plain or in the other spelling; rule mistakes and a changed vowel still rejected.
- 2026-12-14 · 77:31 ٱللَّهَبِ and 62:11 ٱللَّهۡوِ no longer read as the name Allah: now "mina llahab", "mina llahwi" (a doubled lām is written ll, as in wallayli). Checked: a scan of all verses lists llāh only for Allāh / lillāh / Allāhumma forms; against the saved baseline 4 of 154,848 words changed, these two in en and pt. Not done: in Chromium the Hafs font still draws its Allah ligature over ٱللَّهَبِ; compare with a printed mushaf on the iPhone.
- 2026-12-14 · No more tripled letters: 4:78 yudrikkumu, 16:76 yuwajjihhu, 24:33 yukrihhunna, 68:6 bi'ayyikumu. Checked: scan of all 12,472 verse transliterations (en + pt) finds none; against the published version exactly these 4 words changed, in en and pt.
- 2026-12-14 · Words → Type accepts ītūnī and ītinā (ٱئۡتُونِي, ٱئۡتِنَا): a long helping vowel is checked as long. Checked: all 4,993 practice words typed as shown are accepted in en, pt and plain letters; no wrong answer accepted.
- 2026-12-14 · README Revise row says revision comes back only with reminders on (Setup, off by default). Checked against `qReviseList()`, which returns nothing while reminders are off.
- 2026-12-14 · Type modes fit the iPhone: no sideways scroll, and the typing box starts above the action bar. Checked in WebKit at 320, 390 and 430 px for Words → Type and Iqra → Type (page width = screen width; box bottom above bar top); Pick and the page sweep unchanged.
- 2026-12-14 · README ideas list no longer names tajwīd colours and offline use (both built); only long verses in parts is left.
- 2026-12-14 · Looking at other Iqra pages no longer moves your page: Practice shows the page you browse to, with "Your page: Iqra 3, page 10 · Back to it · Make this my page"; Setup and Learn keep the saved page until you choose. Checked: › › then Learn and Setup still say page 10; Make this my page saves 12; no sideways scroll.
- 2026-12-14 · Iqra books 3–6: a tapped mistake shows the tip for that letter, then "This page: " and the page's rule, in the same reading order as at the top of the page. Checked on 3:10: zī → Zaay tip + rule; ti → Taa tip + rule.
- 2026-12-14 · Alphabet → All letters shows each letter's sound with fatḥa (ba, ṣa / ṣo, ʿa) in the chosen spelling, not its keyboard key. Checked in EN and PT for all 29; the labelled Key pill in the letter's detail stays.
- 2026-12-14 · A second tab no longer erases progress: a tab takes what another tab saved (storage event, and when it comes back into view), and on closing writes only its own changes, never an old copy over newer ones. Checked with the review's two-tab case (112 stays marked); saved data from 8 old versions and old backups still load.
- 2026-12-14 · Backups: Setup shows "Last backup: <date>" or "No backup yet."; Learn ends with a one-line reminder (Not now · Back up) once something is learned and there has been no backup for a week of use, or for 30 days; the browser is asked once to keep the site's storage. Checked: fresh and practice-only users see nothing; learned + 20 days → reminder; after Download backup the date shows and the reminder goes; 40-day-old backup → reminder; Not now holds over a reload.
- 2026-12-14 · An Iqra page survives a reload: it comes back at the row you reached (within 12 hours), with the rows read and their marked mistakes. Checked: book 3 p10, two rows with one mistake, reload → 3 / 6 with the mistake marked; a finished page and Read it again start at row 1.
- 2026-12-14 · Quran search finds verses: "2:255", "2 255", "2.255" and "kursi" / "ayatul kursi" offer "Al-Baqarah 2:255" and open at that verse; "2:300" says Al-Baqarah has 286 verses. Checked, including 36 58 → 36:58.
- 2026-12-14 · Words and Iqra pages that could not load try again by themselves when the connection comes back (as the surah page does). Checked: offline Iqra 3 shows "Could not open the page"; back online, the rows appear within 3 s with no tap.
- 2026-12-14 · `node tools/check.js` re-runs the checks behind this list: surahs and verses, mushaf pages and juz starts, ۩ count, readings (no Arabic left, no tripled letter, the flame not read as Allah), every practice word accepted as shown in en and pt. 8 checks, 1.6 s; README says to run it before stamp.py. Checked: all pass; page 51 for 3:1 fails naming 3:1; undoing the tripled-letter fix fails naming 4:78.
- 2026-12-14 · README code layout lists every file in js/ and entry in data/ (plus sw.js and tools/check.js), and says Iqra pages are defined in js/iqra.js with their words in data/iqra.json.
- 2026-12-14 · 62 CSS rules for screens that no longer exist removed (96.1 → 90.9 KB); 2 selector lists trimmed to their live part. Checked: the dead-class scan finds 0; full-page screenshots of 10 pages on phone, laptop and dark are pixel-identical to the published version.
- 2026-12-14 · Unused JS removed: start presets and ornament (today.js), Q.KEY_RULES / Q.KEY_ALIASES (translit.js); one Arabic-digits helper (Q.toArabicDigits) instead of two. Checked: grep finds none of the names; Mushaf verse numbers still ١ … ٢٨٦; 10 pages × phone, laptop, dark identical to before (Setup differs only in its version line); tools/check.js passes.
- 2026-12-14 · Iqra pages keep what you missed (up to 12 words, Arabic and reading) on the performance card, with Send / Send to my teacher (share sheet, or copied): "Iqra 3, page 10: 2 to fix — لِخَزَنَةِ likhazanati, وَعِمَارَةَ waʿimārata". Checked: 2 tapped mistakes on 3:10, reload, the card shows both words; older entries show only their count; no sideways scroll.
- 2026-12-14 · Keep this surah offline: one button in a surah's options stores its recitation (verse clips, the whole-surah recording, the Bismillah, and their timings) in the Cache API and plays it from blob URLs; Remove frees it (a Bismillah another kept surah uses stays). Checked in Chromium: Al-Ikhlas kept in 2 s (0.4 MB); offline after a reload, Read plays Bismillah and verses and Memorize plays, from the kept copy; a surah not kept says the audio is unavailable. WebKit: kept verses play from blob URLs (its test offline mode blocks blob: URLs, which Safari itself does not).
- 2026-12-14 · Pages deploys: pushes go out once per batch (9 deploys from 13:46 to 16:37, all success), and the owner cancelled the run stuck in queued since 2026-12-13 (49155497900: completed, cancelled). Checked: nothing queued or running; the live site serves the latest version.
- 2026-12-14 · Words practice no longer has the opening letters حمٓ, الٓمٓ, الٓرۡ (read "ḥm", "ālm", "ālr"); a word needs a short vowel to be a practice word (tools/build_words.py and data/words.json, 4,993 → 4,990); Iqra 6 still teaches them by name. عٓسٓقٓ now cites 42:2. tools/check.js gained a check that fails naming all three if they come back.
- 2026-12-14 · Quran search ignores a leading surah / sura / sūrat: "surah mulk" → Al-Mulk, "surah 18" / "sura 18" → Al-Kahf (not page 18), "surah 36" → Ya-Sin; "al kursi" and "alkursi" → 2:255. Checked with 23 queries, the earlier ones unchanged.
- 2026-12-14 · Portuguese spelling: x is sh (ش), not kh (خ), in Words → Type and Iqra → Type; the English spelling and the Keyboard page are unchanged. Checked: pt شَيۡءٍ "xai'in" right, خَلَقَ "xalaqa" wrong; en as before; an Iqra 6 phrase typed with x for ch accepted; tools/check.js and the Iqra phrase check pass.
- 2026-12-14 · Keep offline with a whole-surah reciter (Badr at-Turkī, al-Luḥaydān, Noreen Ṣiddīq) also keeps his recording, so Read plays offline; the row names both (Read and Memorize). Checked: Al-Ikhlas with at-Turkī, offline Read plays from the kept copy; Remove clears both.
- 2026-12-14 · A kept surah is stored once: with whole-surah timings each verse is cut from that recording instead of keeping its own file too. Checked: Al-Mulk with Al-Ḥuṣarī 10 MB → 5.1 MB; offline, verse 12 ×3 plays 242.9–262.3 s each time; Read plays straight through.
- 2026-12-14 · The Learn card of the surah being memorized has "⤓ Keep offline" (with download progress) or "✓ Kept offline · 0.2 MB", in step with the surah page. Checked: tap on Learn → kept; the surah page shows it kept; Remove there → Learn offers it again; no sideways scroll.
- 2026-12-14 · Keep offline remembers a download on its way: coming back shows it, a second tap joins it instead of fetching again, and the Learn card and the surah page show the same progress (one shared control). Checked at 2 Mbps: leave and come back mid-download → "Downloading 2.5 of 5.1 MB…", one request per file.
- 2026-12-14 · Keep offline shows the size before the tap ("Keep offline · 5.1 MB"; Al-Baqarah 91.4 MB; verse-by-verse reciters "about …") and counts MB as they arrive. Checked at 2 Mbps: 0.4 → 0.9 → 1.4 → 1.9 MB every 2 s.
- 2026-12-14 · Time with the recitation (listening, and the pauses to repeat aloud) counts for the day: 15 a minute against the goal (150 ≈ 10 minutes), and a minute of it keeps the streak; the calendar shows "N min with the recitation"; Setup explains the goal. Checked: 6 listen-and-repeats of 112:1 → 65 s, streak 1, today coloured; 15 min + 3 verses → goal met; saved data from 8 old versions still loads.
- 2026-12-14 · Offline with a reciter that is not kept, a surah kept with another reciter plays that copy and says so ("No connection: Al-Ḥuṣarī, kept on this phone"); the Keep offline control mentions it. Checked: Al-Fātiḥah kept with Al-Ḥuṣarī, al-ʿAfāsī chosen, offline Memorize verse 2 plays from the kept copy; a surah not kept still says the audio is unavailable.
- 2026-12-14 · Iqra pages keep counting past 300 readings: a per-page summary (times read, once fluent) is kept apart from the capped log, built from the log for existing progress, and goes into backups. Checked: 98 pages from an old save; 70 more readings past the cap add 10 new pages → 108, also after backup and restore; old saves of 8 versions still load.
- 2026-12-14 · On a phone, "Save backup" goes through the share sheet (Save to Files, WhatsApp…) and records the date only when sharing succeeds; cancelled, it stays "No backup yet". Laptops download as before. Checked with the share sheet cancelled, completed, and on a laptop.
- 2026-12-14 · Setup lists the recitations kept on this phone (surah, reciter, MB, Remove, total), and a full phone says so with the size ("Not enough room on this phone for this surah (5.1 MB)", with a way to Setup) instead of "try again later". Checked: 4 kept, one removed, total updated; with a 3 MB quota, keeping Al-Mulk gives that message.
- 2026-12-14 · Shadda counts where it is taught: from Iqra book 5 and word level 5, a doubled letter typed once is wrong ("Read the shadda: it reads jannatu…"); long vowels and accents stay optional. The hint and README say exactly that. Checked: books 5–6, 236 (en) and 240 (pt) items with a doubled letter typed once all rejected, and all typed as shown, with or without accents, accepted; tools/check.js gained the case (2,044 level-5 words) and fails naming them if the rule is removed.
- 2026-12-14 · Setup's Daily goal text names all three: a letter read 1, a verse learned or revised 5, a minute of recitation 15 (as dayScore counts).
- 2026-12-14 · Literata without its unused optical-size axis: Literata downloads on Learn, a surah and Setup 157 KB → 72 KB. Checked: heading sizes equal within a pixel; side-by-side screenshots indistinguishable.
- 2026-12-14 · Dead code removed (qRemove, qNextDue) and one parser (qdcChapter) for Quran.com's whole-surah timings instead of two. Checked: Dossary and Husary highlight every word of 112:1–2, verse by verse and back to back; gap test, Keep offline (Al-Mulk 5.1 MB, verse 12 cut) and regression pass.
- 2026-12-14 · JetBrains Mono no longer loaded (31 KB): the small index numbers and key labels use the phone's own monospace font (ui-monospace). Checked: no request for it; page sizes on Practice, All letters, Keyboard, Quran and Progress identical at 320 and 390 px.
- 2026-12-15 · An Iqra page can be recorded while you read it ("● Record yourself reading", up to 5 minutes, carries on row to row, stops when the page is done) and "Send to my teacher" shares the recording with the text (share sheet), the text alone where files cannot be shared. Checked with a fake microphone: recording through all 6 rows of 3:10, summary offers Listen / Record again, the share received iqra-3-10.webm with the text; letter Hear audio still off.
- 2026-12-15 · Words practice has "To fix (N)": the single words missed on Iqra pages (kept with progress, also from earlier pages), practised until each is right twice in a row; then "All the Iqra words fixed". Checked: 3 marked on 3:10 → To fix (3), the round asks only those, two right each empties it; an old save gives To fix (1) (phrases left out); nothing missed, no chip; 8 old saves still load.
- 2026-12-15 · Learn's "Listen to verses …" and the surah page's "what I've learned" use one function (the unbroken run from the first learned verse). Checked: 67:1, 2 and 5 learned → Learn offers 1–2 and playback stops at verse 2.
- 2026-12-15 · ٱسۡمُ reads "ismu" (ism joins ibn, imra' among the nouns whose hamzat al-waṣl is read with i): Words level 6 and Iqra 5:22 ("ismu llāh"); "ismu" accepted, "usmu" rejected; no verse reading changed; tools/check.js has the case and fails without the fix.
- 2026-12-15 · Quran search: a leading an-/as- is tried both as the article and as the name's own letters, a name one letter away follows the exact matches, and Al-Insan answers to "dahr". Checked: anbiya, ankaboot, anfaal, saff (As-Saffat, As-Saf), dahr, aal imran, ashams all right first; 34 earlier queries unchanged.
- 2026-12-15 · On an iPhone in a Safari tab, once something is learned or kept, Learn suggests adding Alif to the Home Screen (Safari clears a tab's data after a week away; Home Screen apps keep it), with Not now (30 days); kept surahs say they stay for good from the Home Screen. Checked in WebKit: iPhone Safari shows it, Not now holds over a reload; Home Screen app, laptop and Android show nothing.
- 2026-12-15 · Long verses in parts: in Memorize → Listen, a verse of 20+ words with pause marks offers "In parts: Whole · 1 · 2 …" (split at the marks, pieces under 4 words joined); a part plays from its first word to its last only, the other words faded. Shown only where the reciter has word timings. Checked on 2:255 with Al-Ḥuṣarī: 8 parts; part 2 highlights words 6–10 only, part 5 words 25–31 only; the whole verse all 50; verses under 20 words unchanged.
- 2026-12-15 · No field under 16 px on phones, so tapping the Quran search, the Iqra book/page pickers, the word level or Setup's fields no longer zooms the iPhone page. Checked in WebKit at iPhone size: 10 visible fields on Quran, Practice (Iqra and Words), Setup and a surah's options, none under 16 px; no sideways scroll.
