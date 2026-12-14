# Backlog

Open items first, most useful first. Each one is fixed, tested and saved on its own.

## Review angles used

| Angle | Last used |
|---|---|
| (a) asked for, got only in part | 2026-12-14 |
| (b) wrong results | 2026-12-14 |
| (c) using it the owner's way, on the owner's screens | – |
| (d) when something fails | – |
| (e) are the texts, numbers and tests true | – |
| (f) what can go | – |
| (g) new things worth most | – |

## Open

1. **Type mode is too wide on every iPhone (Words → Type, Iqra book → Type).** The page scrolls sideways; "Options" is cut to "Op", "Show me" to "Show". WebKit `scrollWidth` 449 at 375, 390 and 430 px (all other modes and pages fit). The text box keeps its default 20-character width inside the centred `.stage` grid.
   Done when: Type modes measure page width = screen width at 375, 390 and 430 px, with the Check button, Options and Show me fully visible.

2. **Pushes in bursts cancel Pages deploys, and GitHub emails each cancelled run.** Of the last 81 runs: 72 success, 7 cancelled ("a higher priority waiting request exists"), 1 failed (deploy timeout during a burst), 1 stuck queued since 2026-12-13 19:48. Fix in how work is published: commit each item on its own, push once per batch, and let a run finish before the next push.
   Done when: runs after the next working session are all success, none left queued.

3. **README "Ideas for next modules" lists tajwīd colours and offline / installable**, both already built and described above it.
   Done when: the ideas list holds only things not built.

## Needs the owner

- **Cancel the stuck deploy run 49155497900** (queued since 2026-12-13 19:48) in the repository's Actions tab. The session was not allowed to cancel it.
- **Optional:** in GitHub → Settings → Notifications → Actions, choose "failed workflows only", so a cancelled run (replaced by a newer push) sends no email.

## Done

- 2026-12-14 · Iqra → Type in Portuguese accepts right answers without accents (masiro) and the English spelling; checked: 531 phrase items of books 3–6, 0 rejected in pt and en, typed plain or in the other spelling; rule mistakes and a changed vowel still rejected.
- 2026-12-14 · 77:31 ٱللَّهَبِ and 62:11 ٱللَّهۡوِ no longer read as the name Allah: now "mina llahab", "mina llahwi" (a doubled lām is written ll, as in wallayli). Checked: a scan of all verses lists llāh only for Allāh / lillāh / Allāhumma forms; against the saved baseline 4 of 154,848 words changed, these two in en and pt. Not done: in Chromium the Hafs font still draws its Allah ligature over ٱللَّهَبِ; compare with a printed mushaf on the iPhone.
- 2026-12-14 · No more tripled letters: 4:78 yudrikkumu, 16:76 yuwajjihhu, 24:33 yukrihhunna, 68:6 bi'ayyikumu. Checked: scan of all 12,472 verse transliterations (en + pt) finds none; against the published version exactly these 4 words changed, in en and pt.
- 2026-12-14 · Words → Type accepts ītūnī and ītinā (ٱئۡتُونِي, ٱئۡتِنَا): a long helping vowel is checked as long. Checked: all 4,993 practice words typed as shown are accepted in en, pt and plain letters; no wrong answer accepted.
- 2026-12-14 · README Revise row says revision comes back only with reminders on (Setup, off by default). Checked against `qReviseList()`, which returns nothing while reminders are off.
