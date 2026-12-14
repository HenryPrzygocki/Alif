# Backlog

Open items first, most useful first. Each one is fixed, tested and saved on its own.

## Review angles used

| Angle | Last used |
|---|---|
| (a) asked for, got only in part | – |
| (b) wrong results | 2026-12-14 |
| (c) using it the owner's way, on the owner's screens | – |
| (d) when something fails | – |
| (e) are the texts, numbers and tests true | – |
| (f) what can go | – |
| (g) new things worth most | – |

## Open

1. **Iqra → Type, Portuguese spelling: a right answer typed without the accent on ó is marked wrong.**
   Book 5 page 6, مَصِيرًا shows "maṣíró"; typing `masiro` says "It reads 'maṣíró'" and gives the tip the learner just followed. Over 531 phrase items of books 3–6 typed without accents, 80 are rejected in pt (0 in en); the English spelling typed in pt is rejected 278 times. Cause: `js/iqra.js` `sk()` turns ó → `oo` → `uu`, so long heavy ā is compared as ū.
   Done when: the review's `phrase.js` prints `rejectNoAccents: 0` for pt, and `masiro` is "Right".

2. **Two words are transliterated as the name Allah.** 77:31 ٱللَّهَبِ shows "mina llāhab" (should be "mina l-lahab", the flame, in Juz ʿAmma); 62:11 ٱللَّهۡوِ shows "mina llāhwi" (should be "l-lahwi"). Same function feeds Word by word, Memorize, Test and cues.
   Done when: a scan of all verses lists "llāh" only for real Allah / lillāh forms, and 77:31 reads "l-lahab".

3. **Four words show one letter three times:** 4:78 "yudrikkkumu", 16:76 "yuwajjihhhu", 24:33 "yukrihhhunna", 68:6 "bi'ayyyikumu". An unmarked letter before the same letter with shadda is written, then doubled again.
   Done when: a scan of all 12,472 verse transliterations (en + pt) finds no tripled letter.

4. **Words → Type rejects its own shown reading for two level-6 words:** ٱئۡتُونِي ("ītūnī") and ٱئۡتِنَا ("ītinā"), hamzat al-waṣl then hamza with sukūn.
   Done when: typing each of the 4,993 practice words as displayed is accepted (en and pt).

5. **README claims revision comes back by itself.** "A surah comes back the next day, then after a few days…" holds only with revision reminders switched on (they are opt-in). Reword to say so.
   Done when: the README Revise row matches the default behaviour.

## Needs the owner

(nothing yet)

## Done

