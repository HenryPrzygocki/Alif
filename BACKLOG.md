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

1. **A second open tab silently erases progress.** Each tab saves its whole copy over what another tab saved; no `storage` listener. Case: tab B open; in tab A mark 112 "I already know this one", close A; one tap in old tab B, close B → 112 is no longer marked. On iPhone Safari every link from WhatsApp or Notes opens another tab.
   Done when: the two-tab case keeps 112 marked.

2. **Nothing protects progress if the phone loses its stored data, and nothing reminds to back up.** No `navigator.storage.persist()`, no last-backup date. Safari clears a site's data after 7 days without a visit (home-screen apps are exempt); a new phone starts empty.
   Done when: Setup shows "Last backup: <date>" (or never); Learn shows a one-line reminder when something is learned and no backup for 30 days; `persist()` is asked once where supported.

3. **A restart throws you back to row 1 of an Iqra page.** Iqra 3 p10 at "Row 3 of 6", reload → 1 / 6. iPhones reload tabs left in the background. Memorize keeps its place; Iqra does not.
   Done when: after a reload the page is at row 3, with the rows already marked still marked.

4. **The Quran search doesn't understand verse references; "kursi" opens Quraysh.** "2:255" → no match.
   Done when: "2:255", "2 255" and "kursi" offer "Al-Baqarah 2:255", opening at verse 255; "2:300" says the verse doesn't exist.

5. **Words and Iqra pages don't retry by themselves when the connection comes back** (the surah page does). Offline: "Could not load the words" / "Could not open the page" stay after going online until Try again.
   Done when: going back online shows the rows with no tap.

6. **Pushes in bursts cancel Pages deploys, and GitHub emails each cancelled run.** Of the last 81 runs: 72 success, 7 cancelled ("a higher priority waiting request exists"), 1 failed (deploy timeout during a burst), 1 stuck queued since 2026-12-13 19:48. Fix in how work is published: commit each item on its own, push once per batch, and let a run finish before the next push.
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
