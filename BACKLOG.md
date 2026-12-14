# Backlog

Open items first, most useful first. Each one is fixed, tested and saved on its own.

## Review angles used

| Angle | Last used |
|---|---|
| (a) asked for, got only in part | 2026-12-14 |
| (b) wrong results | 2026-12-14 |
| (c) using it the owner's way, on the owner's screens | 2026-12-14 |
| (d) when something fails | 2026-12-14 |
| (e) are the texts, numbers and tests true | – |
| (f) what can go | – |
| (g) new things worth most | – |

## Open

1. **The Quran search doesn't understand verse references; "kursi" opens Quraysh.** "2:255" → no match.
   Done when: "2:255", "2 255" and "kursi" offer "Al-Baqarah 2:255", opening at verse 255; "2:300" says the verse doesn't exist.

2. **Words and Iqra pages don't retry by themselves when the connection comes back** (the surah page does). Offline: "Could not load the words" / "Could not open the page" stay after going online until Try again.
   Done when: going back online shows the rows with no tap.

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
