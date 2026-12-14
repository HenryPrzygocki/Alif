# Backlog

Open items first, most useful first. Each one is fixed, tested and saved on its own.

## Review angles used

| Angle | Last used |
|---|---|
| (a) asked for, got only in part | 2026-12-14 |
| (b) wrong results | 2026-12-14 |
| (c) using it the owner's way, on the owner's screens | 2026-12-14 |
| (d) when something fails | 2026-12-14 |
| (e) are the texts, numbers and tests true | 2026-12-14 |
| (f) what can go | 2026-12-14 |
| (g) new things worth most | 2026-12-14 |

## Open

1. **The Iqra page remembers what you missed, to show your teacher.** Only the number of mistakes is saved (`iqLog({ b, p, n, w })`); the missed words are gone once you leave the summary, and the performance card says only "3 to fix". Save the missed items (Arabic + reading, up to 12 a page), show them on the card, and a "Send to my teacher" button (share sheet, or copy) with e.g. "Iqra 3, page 10: 2 to fix — زِ zī, …".
   Done when: finish Iqra 3 p10 with 2 tapped mistakes, reload, the card's row shows those 2 words; Send to my teacher gives that text; old entries still show "N to fix".

2. **Keep the audio of the surah you are memorizing for offline use.** `sw.js` sends all audio straight to the network, so without signal Memorize, Test and the learned-verses loop are silent. Similar apps (Tarteel, Hifz Musaa'id, Qurani, HeifzLoop) download surahs. A "Keep offline" button for the current surah: its per-verse clips for the memorize reciter into the Cache API, played from a blob URL (iOS Safari and media from a service worker), removed when the surah is marked learned.
   Done when: in WebKit, surah 112 → Keep offline → offline + reload → Memorize verse 1 plays; without it, it says the audio cannot load.

3. **Pushes in bursts cancel Pages deploys, and GitHub emails each cancelled run.** Of the last 81 runs: 72 success, 7 cancelled ("a higher priority waiting request exists"), 1 failed (deploy timeout during a burst), 1 stuck queued since 2026-12-13 19:48. Fix in how work is published: commit each item on its own, push once per batch, and let a run finish before the next push.
   Done when: runs after the next working session are all success, none left queued.
   In practice since 2026-12-14 13:46 (one push for two items, deployed with success); check again at the next session.

## Needs the owner

- **Cancel the stuck deploy run 49155497900** (queued since 2026-12-13 19:48) in the repository's Actions tab. The session was not allowed to cancel it.
- **Optional:** in GitHub → Settings → Notifications → Actions, choose "failed workflows only", so a cancelled run (replaced by a newer push) sends no email.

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
