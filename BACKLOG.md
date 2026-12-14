# Backlog

Open items first, most useful first. Each one is fixed, tested and saved on its own.

## Review angles used

| Angle | Last used |
|---|---|
| (a) asked for, got only in part | 2026-12-14 |
| (b) wrong results | 2026-12-14 |
| (c) using it the owner's way, on the owner's screens | 2026-12-14 |
| (d) when something fails | – |
| (e) are the texts, numbers and tests true | – |
| (f) what can go | – |
| (g) new things worth most | – |

## Open

1. **Browsing another Iqra page overwrites "where your teacher left you".** Setup book 3 page 10; tapping › twice on Practice to look ahead makes Learn say "Iqra 3 · page 12 … Where your teacher left you" and Setup read 12. `setIq()` in js/views/practice.js saves every page you look at.
   Done when: after browsing with ‹ › or the selects, Setup and Learn still say page 10; only a deliberate choice changes it.

2. **Books 3–6: a tapped mistake gets the page's rule as its hint, not a hint about that letter; the rule's Arabic and Latin come out in the wrong order.** Iqra 3 p10, tapping "zī" in زِينَةِ says "ة at the end of a word reads like ـةِ :ت is "ti"". `iqHint()` gives letter hints only for books 1–2; the hint is not wrapped in `Q.mixed()` as the page top is. 121 of 183 pages affected.
   Done when: on 3:10, tapping zī shows the Zaay tip, tapping the ة syllable shows the rule, and the rule reads in the same order as at the top of the page.

3. **Alphabet → All letters shows the keyboard key under each letter, which reads like its sound** ("ʿAyn g", "Ḥaa H"), from js/views/letters.js `h('span', { class: 'k' }, l.key)`.
   Done when: the grid shows the letter's sound (ʿ, gh, ḥ…) or nothing; keys only on the Keyboard page or with "Show keyboard keys" on.

4. **Pushes in bursts cancel Pages deploys, and GitHub emails each cancelled run.** Of the last 81 runs: 72 success, 7 cancelled ("a higher priority waiting request exists"), 1 failed (deploy timeout during a burst), 1 stuck queued since 2026-12-13 19:48. Fix in how work is published: commit each item on its own, push once per batch, and let a run finish before the next push.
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
