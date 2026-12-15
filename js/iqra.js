/* Alif — the Iqra books, page by page (Iqra’: The Quick Method of Learning to Read Al-Quran, by Ustaz
   Haji As’ad Humam, six books). Each page gets a lesson: what it introduces, how to read it, and fresh
   rows built from the same letters and rules. Books 1–2 are drills made up each time, the way the books
   are; from book 3 on, rows are real words and phrases from the Quran (data/iqra.json).

   Q.iqra.lesson(book, page)    → { book, page, title, kind, say, show, … }
   Q.iqra.page(book, page)      → Promise<{ lesson, rows: [[item…]…] }>
   Q.iqra.items(lesson, n)      → Promise<[item…]> for pick and type rounds
   Q.iqra.options(item, lesson) → four readings to choose from
   Q.iqra.check(item, typed)    → like Q.words.check
   item: { ar, segs: [{ t, hl }], text, chunks: [{ text, letter, vowel }], checkAr, ref, alt, stop } */
(function (Q) {
  'use strict';

  const F = 'َ', K = 'ِ', D = 'ُ', DAG = 'ٰ';
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const scheme = () => (Q.SCHEME === 'en' ? 'en' : 'pt');

  Q.IQRA_BOOKS = [
    null,
    { n: 1, pages: 32, title: 'Single letters with fatḥa' },
    { n: 2, pages: 30, title: 'Joined letters and long ā' },
    { n: 3, pages: 30, title: 'Kasra, ḍamma, long ī and ū' },
    { n: 4, pages: 30, title: 'Tanwīn, sukūn and qalqala' },
    { n: 5, pages: 30, title: 'Al-, stopping, shadda and ghunna' },
    { n: 6, pages: 31, title: 'Nūn rules, pause signs and verses' },
  ];

  /* ---------------- the lessons ---------------- */
  // book 1: the order the letters come in, one page each
  const B1 = [['alif', 'baa'], ['taa'], ['thaa'], ['jeem'], ['Haa'], ['khaa'], ['daal'], ['dhaal'], ['raa'], ['zaay'], ['seen'], ['sheen'],
    ['Saad'], ['Daad'], ['Taa'], ['Zaa'], ['ayn'], ['ghayn'], ['faa'], ['qaaf'], ['kaaf'], ['laam'], ['meem'], ['noon'], ['waaw'], ['haa'], ['yaa'], ['hamza']];
  // sounds people mix up (book 1, page 30)
  const PAIRS = [['alif', 'ayn'], ['thaa', 'seen'], ['Haa', 'haa'], ['thaa', 'sheen'], ['jeem', 'zaay'], ['seen', 'sheen'], ['dhaal', 'zaay'],
    ['seen', 'Saad'], ['khaa', 'ghayn'], ['taa', 'Taa'], ['khaa', 'qaaf'], ['dhaal', 'Zaa'], ['kaaf', 'qaaf'], ['Zaa', 'Daad']];
  const NONJOIN = ['daal', 'dhaal', 'raa', 'zaay', 'waaw'];
  const ALL = () => Q.LETTERS.map(l => l.id).filter(id => id !== 'hamza');
  const syl = id => Q.syllable(id, 'a').text;

  const SAY = {
    b1: 'Read each letter short, with its fatḥa, and don’t spell it: أَ is “a”, بَ is “ba”. Start from the right.',
    join: 'Joined letters read the same as on their own. Read it short.',
    syllable: 'If you keep stretching the sound, read it syllable by syllable, even when the letters are joined.',
    long: 'ـَا is long: hold it for two counts. Short stays short: mixing them up is a real mistake.',
  };

  const L = [];   // [{ b, from, to, … }]
  const add = (b, from, to, spec) => L.push(Object.assign({ b, from, to }, spec));

  // Book 1
  B1.forEach((ids, i) => add(1, i + 1, i + 1, {
    kind: 'letters', add: ids, title: i === 0 ? 'The first letters' : 'New letter',
    show: ids.map(syl).join('  '), say: i === 0 ? SAY.b1 : ids[0] === 'hamza' ? 'ءَ sounds the same as أَ: “a”. Read it short.' : 'Read it short. The new letter is in red.',
  }));
  add(1, 29, 29, { kind: 'letters', review: true, title: 'All the letters', show: 'أَ بَ تَ … يَ', say: 'Read every row short, without spelling.' });
  add(1, 30, 30, { kind: 'pairs', title: 'Tell them apart', show: 'أَ - عَ   ثَ - سَ', say: 'These sound alike. Say each one clearly, from its own place in the mouth or throat.' });
  add(1, 31, 31, { kind: 'letters', review: true, test: true, title: 'Book 1 test', show: 'أَ بَ تَ ثَ', say: 'If you read it fluently and correctly, go on to book 2. If not, read it again.' });
  add(1, 32, 32, { kind: 'names', title: 'The letter names', show: 'ا ب ت ث', say: 'The name of each letter. Helps you tell them apart and talk about them with your teacher.' });

  // Book 2: joined letters, family by family, then long ā
  const B2J = [[1, ['baa', 'taa', 'thaa'], 'بَتَ'], [2, ['noon'], 'نَبَ'], [3, ['yaa'], 'يَتَ'], [4, ['jeem', 'Haa', 'khaa'], 'حَجَرَ'],
    [5, ['seen', 'sheen', 'Saad', 'Daad'], 'سَدَ  صَدَ'], [6, ['ayn', 'ghayn', 'Taa', 'Zaa'], 'عَدَ  بَعَدَ'], [8, ['faa', 'qaaf'], 'نَفَقَ'],
    [10, ['kaaf'], 'كَتَبَ'], [11, ['laam'], 'لَبَدَ  لَأَ'], [12, ['meem'], 'جَمَعَ'], [13, ['haa'], 'نَهَرَ']];
  B2J.forEach(([p, focus, show]) => add(2, p, p, { kind: 'join', focus, title: 'Joined: ' + focus.map(id => Q.L[id].ch).join(' '), show, say: p === 1 ? SAY.join : 'Read it short. The letters of this page are in red.' }));
  add(2, 7, 7, { kind: 'join', title: 'Joined letters: practice', show: 'جَعَلَ', say: SAY.syllable });
  add(2, 9, 9, { kind: 'join', title: 'Joined letters: practice', show: 'فَتَحَ', say: SAY.syllable });
  add(2, 14, 14, { kind: 'long', title: 'Long ā: ـَا', show: 'بَا  مَا  لَا', say: SAY.long });
  add(2, 15, 16, { kind: 'long', title: 'Long or short', show: 'ثَابَتَ', say: 'Long and short must be clear. It helps to read with a gentle tune.' });
  add(2, 17, 17, { kind: 'long', focus: ['thaa', 'sheen', 'Haa', 'haa', 'qaaf', 'khaa', 'ghayn', 'dhaal', 'Taa', 'Daad'], title: 'Long ā with every letter', show: 'ثَا شَا حَا هَا قَا خَا', say: 'Keep each letter’s own sound when you stretch it.' });
  add(2, 18, 18, { kind: 'long', title: 'Long or short', show: 'قَاتَلَ', say: SAY.long });
  add(2, 19, 19, { kind: 'long', focus: ['jeem', 'Haa', 'khaa'], title: 'ج ح خ, long and short', show: 'نَجَحَ', say: SAY.long });
  add(2, 20, 20, { kind: 'long', title: 'Not too long, not too short', show: 'مَفَازَهَا', say: 'Two counts for a long vowel: not one, not four.' });
  add(2, 21, 21, { kind: 'long', hamza: true, title: 'ءَا: hamza with long ā', show: 'ءَا  ءَادَمَ', say: 'ءَا is a hamza with a long ā: ءَادَمَ is “ādama”.' });
  add(2, 22, 23, { kind: 'long', maqsura: true, title: 'Long ā written ى', show: 'سَجَىٰ  رَمَىٰ', say: 'ى with a small alif on it, at the end of a word, is also a long ā: سَجَىٰ is “sajā”.' });
  add(2, 24, 28, { kind: 'long', mix: true, title: 'Long and short practice', show: 'لَمَا', say: 'Read slowly but correctly.' });
  add(2, 29, 29, { kind: 'pairs', long: true, title: 'Tell the sounds apart', show: 'ثَا - سَا', say: 'The letter’s sound and its length both matter.' });
  add(2, 30, 30, { kind: 'long', mix: true, test: true, title: 'Book 2 test', show: 'ثَابَتَ', say: 'If every letter and every length is right, go on to book 3.' });

  // Books 3–5: real words, one rule at a time (rule = the list in data/iqra.json)
  const W = (b, from, to, rule, title, show, say, extra) => add(b, from, to, Object.assign({ kind: 'words', rule, title, show, say }, extra));
  W(3, 1, 1, 'b3-i-short', 'Kasra: بِ', 'بِ  تِ  دِ', 'Kasra is a short “i” under the letter: بِ is “bi”. All short on this page.');
  W(3, 2, 5, 'b3-i', 'Kasra, long and short', 'فَاعِلَ', 'Don’t mix up long (with alif) and short.', { long: true });
  W(3, 6, 7, 'b3-ii', 'Long ī: ـِي', 'بِي  جِي', 'ـِيـ is a long “ī”: hold it two counts. بِي is “bī”.', { long: true });
  W(3, 8, 9, 'b3-hi', 'ـهِۦ read long', 'بِهِۦ', 'ـهِۦ with a small yāʾ is read long: بِهِۦ is “bihī”. Read slowly but correctly.', { long: true });
  W(3, 10, 10, 'b3-ti', 'ة at the end', 'ـتِ = ـةِ', 'ة at the end of a word reads like ت: ـةِ is “ti”.', { long: true });
  W(3, 11, 11, 'b3-fi', 'Long ī at the end', 'فِي  نِي', 'ي at the end after a kasra is a long “ī”: فِي is “fī”.', { long: true });
  W(3, 12, 13, 'b3-ai', 'Practice', 'فِيهَا كَانَ', 'Repeat until there is no confusion.', { long: true });
  W(3, 14, 16, 'b3-u-short', 'Ḍamma: بُ', 'بَ بِ بُ', 'Ḍamma is a short “u” above the letter: بُ is “bu”.', { long: true });
  W(3, 17, 17, 'b3-uu', 'Long ū: ـُو', 'بُو', 'ـُو is a long “ū”: بُو is “bū”.', { long: true });
  W(3, 18, 18, 'b3-wa', 'Silent alif: ـُواْ', 'قَالُواْ', 'The alif after the wāw is not read: قَالُواْ is “qālū”. If long and short still get mixed up, don’t move on yet.', { long: true });
  W(3, 19, 19, 'b3-hu', 'ـهُۥ read long', 'لَهُۥ', 'ـهُۥ with a small wāw is read long: لَهُۥ is “lahū”.', { long: true });
  W(3, 20, 28, 'b3-all', 'Practice', 'يَقُولُونَ', 'Even when it is fluent, don’t move on until it is all correct.', { long: true });
  W(3, 29, 30, 'b3-all', 'Book 3 test', 'يَقُولُونَ', 'Confusing long and short is a serious mistake. If it still happens, read the book again before book 4.', { long: true, test: true });
  W(4, 1, 2, 'b4-an', 'Tanwīn fatḥ: ـًا', 'بًا', 'Two fatḥas read “an”, and the alif after them is not read: بًا is “ban”.', { long: true });
  W(4, 3, 3, 'b4-in', 'Tanwīn kasr: ـٍ', 'بٍ', 'Two kasras read “in”: بٍ is “bin”.', { long: true });
  W(4, 4, 4, 'b4-un', 'Tanwīn ḍamm: ـٌ', 'بٌ', 'Two ḍammas read “un”: بٌ is “bun”.', { long: true });
  W(4, 5, 6, 'b4-tanwin', 'Tanwīn practice', 'عَلِيمًا حَكِيمًا', 'Keep long and short apart.', { long: true });
  W(4, 7, 8, 'b4-ay', '“ay”: ـَيۡ', 'دَيۡنٌ  دِينٌ', 'A yāʾ with sukūn after a fatḥa makes “ay”: دَيۡنٌ is “daynun”, but دِينٌ is “dīnun”.', { long: true });
  W(4, 9, 10, 'b4-aw', '“aw”: ـَوۡ', 'بَوۡ  بُو', 'A wāw with sukūn after a fatḥa makes “aw”: بَوۡ is “baw”, but بُو is “bū”.', { long: true });
  W(4, 11, 13, 'b4-m', 'Mīm with sukūn: مۡ', 'لَمۡ', 'Mīm with sukūn has no vowel: close the lips. لَمۡ is “lam”.', { long: true });
  W(4, 14, 15, 'b4-n', 'Nūn with sukūn: نۡ', 'مَنۡ', 'Nūn with sukūn has no vowel: مَنۡ is “man”.', { long: true });
  W(4, 16, 17, 'b4-qalqala', 'Qalqala', 'أَبۡ أَجۡ أَدۡ أَطۡ أَقۡ', 'ق ط ب ج د with sukūn bounce a little (qalqala). Listen closely to your teacher.', { long: true });
  W(4, 18, 20, 'b4-sukun', 'Letters with sukūn', 'أَتۡ أَسۡ أَفۡ', 'A letter with sukūn closes the syllable: أَتۡ is “at”.', { long: true });
  W(4, 21, 22, 'b4-hamza-ayn', 'Tell them apart: أۡ عۡ كۡ قۡ', 'تَأۡ تَعۡ تَكۡ تَقۡ', 'أۡ is a catch in the throat, عۡ is squeezed from the throat, كۡ is light, قۡ is deep.', { long: true });
  W(4, 23, 28, 'b4-all', 'Practice', 'يَعۡلَمُونَ', 'Mixing up long and short can change the meaning.', { long: true });
  W(4, 29, 30, 'b4-all', 'Book 4 test', 'يَعۡلَمُونَ', 'Letters from the right place, long vowels, and qalqala. Don’t go on to book 5 until it is fluent and correct.', { long: true, test: true });

  // Book 5
  W(5, 1, 2, 'b5-qamar', 'Al- before moon letters', 'وَٱلۡحَمۡدُ', 'The alif of ٱل is silent after another letter, and the lām is read: وَٱلۡحَمۡدُ is “wal-ḥamdu”.');
  const P = (b, from, to, rule, title, show, say, extra) => add(b, from, to, Object.assign({ kind: 'phrases', rule, title, show, say }, extra));
  P(5, 3, 5, 'waqf-sukun', 'Stopping: no last vowel', 'ءَامِينَ ← ءَامِينۡ', 'When you stop at the end, the last letter loses its vowel: ءَامِينَ becomes “āmīn”.', { stop: true });
  P(5, 6, 6, 'waqf-an', 'Stopping on tanwīn fatḥ', 'أَبَدًا ← أَبَدَا', 'Stopping on ـًا: drop the n and read a long ā: أَبَدًا becomes “abadā”.', { stop: true });
  P(5, 7, 8, 'waqf-taM', 'Stopping on ة', 'رَاضِيَةٌ ← رَاضِيَهۡ', 'Stopping on ة turns it into a soft h: رَاضِيَةٌ becomes “rāḍiyah”.', { stop: true });
  W(5, 9, 9, 'b5-madd', 'The madd sign ـٓ', 'لَآ  أُوْلَٰٓئِكَ', 'The wavy sign ـٓ means stretch longer than two counts. In أُوْلَٰٓئِكَ the wāw is not read.');
  W(5, 10, 10, 'b5-ghunnah', 'نّ مّ: ghunna', 'إِنَّ  عَمَّ', 'Nūn or mīm with shadda: hum through the nose for two counts (ghunna).');
  P(5, 11, 11, 'idgham-nm', 'Merging into ن or م', 'مِن مَّآءٍ', 'Tanwīn or nūn before ن or م merges into it, with ghunna: مِن مَّآءٍ is “mim-māʾ”.');
  W(5, 12, 13, 'b5-shams', 'Al- before sun letters', 'وَٱلنَّاسِ', 'Before a sun letter, the lām of ٱل is silent and the next letter is doubled: ٱلنَّاسِ is “an-nās”.');
  W(5, 14, 17, 'b5-shadda', 'Shadda', 'كَبَّرَ  يُكَبِّرُ', 'Shadda doubles the letter: press on it. كَبَّرَ is “kabbara”.');
  W(5, 18, 19, 'b5-all', 'Practice', 'ٱلشَّمۡسِ', 'Read slowly but correctly.');
  P(5, 20, 20, 'ikhfa-shafawi', 'مۡ before ب', 'تَرۡمِيهِم بِحِجَارَةٖ', 'Mīm with sukūn before ب: keep the lips lightly together, with ghunna, two counts.');
  add(5, 21, 21, { kind: 'verses', verses: '23:1-11', title: 'Al-Muʾminūn 1–11', show: 'قَدۡ أَفۡلَحَ ٱلۡمُؤۡمِنُونَ', say: 'The qualities of the believers. Good to memorize, and to understand.' });
  P(5, 22, 22, 'allah-heavy', 'Allah, read heavy', 'رَسُولُ ٱللَّهِ', 'After a fatḥa or ḍamma, the name Allah is read full and heavy.');
  P(5, 23, 23, 'allah-light', 'Allah, read light', 'بِسۡمِ ٱللَّهِ', 'After a kasra, the name Allah is read light.');
  P(5, 24, 24, 'idgham-r', 'Merging into ر', 'مِن رَّبِّهِمۡ', 'Nūn or tanwīn before ر merges into it, without ghunna: مِن رَّبِّهِمۡ is “mir-rabbihim”.');
  P(5, 25, 25, 'idgham-l', 'Merging into ل', 'مِن لَّدُنۡهُ', 'Nūn or tanwīn before ل merges into it, without ghunna.');
  add(5, 26, 26, { kind: 'mix', rules: ['idgham-nm', 'idgham-r', 'idgham-l', 'ikhfa-shafawi', 'waqf-sukun', 'waqf-taM'], title: 'Practice', show: 'مِن لَّدُنۡهُ', say: 'Read slowly but correctly.' });
  W(5, 27, 27, 'b5-madd-lazim', 'Six-count madd', 'وَلَا ٱلضَّآلِّينَ', 'Madd before a shadda: stretch it six counts.');
  add(5, 28, 28, { kind: 'mix', rules: ['b5-madd-lazim', 'b5-madd', 'b5-ghunnah', 'allah-heavy', 'allah-light', 'waqf-an'], title: 'Practice', show: 'ٱلطَّآمَّةُ', say: 'Read slowly but correctly.' });
  add(5, 29, 30, { kind: 'mix', test: true, rules: ['b5-qamar', 'b5-shams', 'b5-shadda', 'b5-madd', 'waqf-sukun', 'waqf-an', 'waqf-taM', 'idgham-nm', 'idgham-r', 'allah-heavy'], title: 'Book 5 test', show: 'لَآ إِلَٰهَ إِلَّا ٱللَّهُ', say: 'When it is fluent and correct, go on to book 6.' });

  // Book 6
  P(6, 1, 3, 'idgham-w', 'Merging into و', 'مِن وَالٍ', 'Nūn or tanwīn before و: merge with ghunna, two counts.');
  P(6, 4, 6, 'idgham-y', 'Merging into ي', 'مَن يَقُولُ', 'Nūn or tanwīn before ي: merge with ghunna, two counts.');
  P(6, 7, 10, 'iqlab', 'Iqlāb: ن before ب', 'مِنۢ بَعۡدِ', 'Nūn or tanwīn before ب turns into a light m, with ghunna. The small م shows it. Check the sound with your teacher.');
  const IKH = [[11, 'تث'], [12, 'جد'], [13, 'ذز'], [14, 'سش'], [15, 'صض'], [16, 'طظ'], [17, 'فق'], [18, 'ك']];
  IKH.forEach(([p, letters]) => add(6, p, p, { kind: 'mix', rules: [...letters].map(c => 'ikhfa-' + c), title: 'Ikhfāʾ: ' + [...letters].join(' '), show: p === 11 ? 'أَنتَ  وَأَنتُمۡ' : [...letters].join(' '), say: 'Nūn or tanwīn before one of fifteen letters is hidden: a light nasal hum, two counts (ikhfāʾ). Check the sound with your teacher.' }));
  add(6, 19, 20, { kind: 'mix', rules: ['sign-meem', 'sign-qila', 'sign-jeem', 'sign-sila', 'sign-dots'], stop: true, title: 'Pause signs', show: 'ۘ  ۗ  ۚ  ۖ  ۛ', say: 'Small signs over the words: ۘ stop here · ۗ better to stop · ۚ stop or go on · ۖ better to go on · ۛ…ۛ stop at one of the two.' });
  P(6, 21, 21, 'waqf-nn', 'Stopping on نّ or مّ', 'لَّهُنَّ', 'Stopping on نّ or مّ: keep the ghunna, two counts.', { stop: true });
  P(6, 22, 22, 'waqf-hamza-an', 'Stopping on ءً', 'مَآءً ← مَآءَا', 'Stopping on ءً: drop the n and read a long ā.', { stop: true });
  P(6, 23, 23, 'waqf-2sukun', 'Stopping on two silent letters', 'وَٱلۡفَتۡحُ ← وَٱلۡفَتۡحۡ', 'When stopping leaves two letters without a vowel, say both clearly: “wal-fatḥ”.', { stop: true });
  P(6, 24, 24, 'waqf-qalqala', 'Stopping with qalqala', 'بِٱلۡحَقِّ', 'Stopping on a doubled qalqala letter: press and bounce. Check the sound with your teacher.', { stop: true });
  add(6, 25, 26, { kind: 'mix', rules: ['idgham-w', 'idgham-y', 'iqlab', 'ikhfa-ت', 'ikhfa-ك', 'ikhfa-ص', 'waqf-2sukun', 'waqf-nn'], title: 'Practice', show: 'مِن وَالٍ', say: 'Read slowly but correctly.' });
  P(6, 27, 27, 'muqattaat', 'The opening letters', 'الٓمٓ  كٓهيعٓصٓ  يسٓ', 'Some surahs open with letters read by their names: الٓمٓ is “alif-lām-mīm”.');
  add(6, 28, 30, { kind: 'verses', verses: '31:12-19', test: true, title: 'Book 6 test: Luqmān 12–19', show: 'وَلَقَدۡ ءَاتَيۡنَا لُقۡمَٰنَ ٱلۡحِكۡمَةَ', say: 'Luqmān’s advice to his son. Memorize it and learn what it means.' });
  add(6, 31, 31, { kind: 'verses', verses: '2:285-286', test: true, title: 'Book 6 test: Al-Baqarah 285–286', show: 'ءَامَنَ ٱلرَّسُولُ', say: 'After this: read juzʾ 1 and 2 fluently, and begin learning tajwīd.' });

  function lesson(book, page) {
    const b = Math.min(6, Math.max(1, book | 0 || 1));
    const max = Q.IQRA_BOOKS[b].pages;
    const p = Math.min(max, Math.max(1, page | 0 || 1));
    const spec = L.find(x => x.b === b && p >= x.from && p <= x.to) || L.find(x => x.b === b);
    const out = Object.assign({ book: b, page: p, pages: max }, spec);
    if (b === 1) {
      const upto = out.kind === 'letters' && !out.review ? Math.min(p, B1.length) : B1.length;
      out.pool = [...new Set(B1.slice(0, upto).flat())];
      out.fresh = out.add || [];
    } else if (b === 2 && out.kind === 'join') {
      const seen = B2J.filter(([pp]) => pp <= p).flatMap(([, f]) => f);
      out.pool = [...new Set(['alif', ...NONJOIN, ...seen])];   // only letters joined so far (practice pages too)
      out.fresh = out.focus || [];
    } else if (b === 2) {
      out.pool = ALL();
      out.fresh = out.focus || [];
    }
    out.teachesLength = (b === 2 && p >= 14) || b === 3 || b === 4;
    return out;
  }

  /* ---------------- items ---------------- */
  const LETTER_OF = ch => Q.words.LETTER[ch] || null;
  function unitsOf(ar) { return Q.wordUnits(ar).map(u => ({ b: u.b, m: u.m })); }
  function segsOf(ar, hl) { return unitsOf(ar).map((u, i, all) => ({ t: u.b + u.m, hl: hl ? hl(u, i, all) : false })); }

  // book 1: a few single letters, read one by one
  function groupItem(ids, fresh) {
    const parts = ids.map(id => Q.syllable(id, 'a'));
    const segs = [];
    ids.forEach((id, i) => { if (i) segs.push({ t: ' ', hl: false }); segs.push({ t: parts[i].text, hl: fresh.includes(id) }); });
    return {
      ar: parts.map(x => x.text).join(' '), segs, text: parts.map(x => x.sound).join(' '),
      chunks: ids.map((id, i) => ({ text: parts[i].sound, letter: id, vowel: 'a' })),
      checkAr: ids.map(id => (id === 'alif' ? 'أ' : Q.L[id].ch) + F).join(''), single: true,
    };
  }
  function pairItem(a, b, long) {
    // alif with a vowel is written with hamza: أَ short, ءَا long (أَا is not written)
    const s = id => (id === 'alif' ? (long ? 'ء' : 'أ') : Q.L[id].ch) + F + (long ? 'ا' : '');
    const tr = id => long ? Q.words.read(s(id)).text : Q.sound(id, 'a');
    return {
      ar: s(a) + ' - ' + s(b), segs: [{ t: s(a), hl: false }, { t: ' - ', hl: false }, { t: s(b), hl: true }],
      text: tr(a) + ' - ' + tr(b), chunks: [{ text: tr(a), letter: a, vowel: 'a' }, { text: tr(b), letter: b, vowel: 'a' }], single: true,
    };
  }
  function nameItem(id) {
    const l = Q.L[id];
    return { ar: l.ch, segs: [{ t: l.ch, hl: false }], text: l.name, chunks: [{ text: l.name, letter: id, vowel: null }], name: true };
  }
  // one word, read on its own with every vowel; hl = which letters to colour
  function wordItem(ar, hl, extra) {
    const r = Q.words.read(ar);
    return Object.assign({ ar, segs: segsOf(ar, hl), text: r.text, chunks: r.chunks.map(c => ({ text: c.text, letter: c.letter, vowel: c.vowel })), checkAr: ar }, extra);
  }
  // a few words read together: links between them, and a stop at the end
  function phraseItem(words, hl, extra) {
    const sc = scheme();
    const tr = Q.verseTranslit(words, sc);
    const segs = [];
    words.forEach((w, k) => { if (k) segs.push({ t: ' ', hl: false }); segsOf(w, hl ? (u, i, all) => hl(u, i, all, k, words.length) : null).forEach(s => segs.push(s)); });
    const loose = words.map(w => Q.wordReading(w, sc).text).join(' ');
    return Object.assign({
      ar: words.join(' '), segs, text: tr.join(' '),
      chunks: tr.map((t, k) => ({ text: t, letter: null, vowel: null, word: words[k] })),
      alt: loose !== tr.join(' ') ? loose : null, phrase: true,
      also: Q.verseTranslit(words, sc === 'pt' ? 'en' : 'pt').join(' '),   // the other spelling is right too
    }, extra);
  }

  /* which letters to colour red, per rule */
  const has = (m, c) => m.includes(c);
  const longAfter = (all, i, letter, vowel) => all[i + 1] && all[i + 1].b === letter && !/[ً-ْۡ]/.test(all[i + 1].m) && has(all[i].m, vowel);
  const SUK = m => has(m, 'ۡ');
  const HL = {
    'b3-i-short': u => has(u.m, K), 'b3-i': u => has(u.m, K),
    'b3-ii': (u, i, all) => longAfter(all, i, 'ي', K) || (u.b === 'ي' && !/[َُِ]/.test(u.m) && all[i - 1] && has(all[i - 1].m, K)),   // not a يَ with its own vowel
    'b3-hi': u => has(u.m, 'ۦ'), 'b3-hu': u => has(u.m, 'ۥ'), 'b3-ti': u => u.b === 'ة',
    'b3-fi': (u, i, all) => i >= all.length - 2 && (u.b === 'ي' || has(u.m, K)),
    'b3-ai': u => has(u.m, K), 'b3-u-short': u => has(u.m, D), 'b3-all': u => has(u.m, D) || has(u.m, K),
    'b3-uu': (u, i, all) => longAfter(all, i, 'و', D) || (u.b === 'و' && !/[َُِ]/.test(u.m) && all[i - 1] && has(all[i - 1].m, D)),
    'b3-wa': (u, i, all) => (u.b === 'ا' && has(u.m, 'ْ')) || (u.b === 'و' && all[i + 1] && has(all[i + 1].m, 'ْ')),
    'b4-an': u => /[ًٗ]/.test(u.m), 'b4-in': u => /[ٍٖ]/.test(u.m), 'b4-un': u => /[ٌٞ]/.test(u.m),
    'b4-tanwin': u => /[ً-ٍٖٗٞ]/.test(u.m),
    'b4-ay': u => u.b === 'ي' && SUK(u.m), 'b4-aw': u => u.b === 'و' && SUK(u.m),
    'b4-m': u => u.b === 'م' && SUK(u.m), 'b4-n': u => u.b === 'ن' && SUK(u.m),
    'b4-qalqala': u => 'بجدطق'.includes(u.b) && SUK(u.m), 'b4-sukun': u => SUK(u.m),
    'b4-hamza-ayn': u => 'أءؤئعكق'.includes(u.b) && SUK(u.m), 'b4-all': u => SUK(u.m) || /[ً-ٍ]/.test(u.m),
    'b5-qamar': (u, i, all) => (u.b === 'ٱ' || (u.b === 'ل' && all[i - 1] && all[i - 1].b === 'ٱ')),
    'b5-shams': (u, i, all) => u.b === 'ٱ' || (all[i - 1] && all[i - 1].b === 'ٱ') || (all[i - 2] && all[i - 2].b === 'ٱ' && has(u.m, 'ّ')),
    'b5-shadda': u => has(u.m, 'ّ'), 'b5-ghunnah': u => 'نم'.includes(u.b) && has(u.m, 'ّ'), 'b5-all': u => has(u.m, 'ّ'),
    'b5-madd': u => has(u.m, 'ٓ'), 'b5-madd-lazim': u => has(u.m, 'ٓ') || has(u.m, 'ّ'),
  };
  // the end of the first word (the letter with the nūn or tanwīn, not the alif after a tanwīn fatḥ) and the start of the next
  const lastSounded = all => { let j = all.length - 1; while (j > 0 && 'اى'.includes(all[j].b) && !/[ً-ْ]/.test(all[j].m)) j--; return j; };
  const ACROSS = (u, i, all, k, n) => (k === 0 && i === lastSounded(all)) || (k === 1 && i === 0);
  const LAST = (u, i, all, k, n) => k === n - 1 && i >= all.length - 1;
  function phraseHl(rule) {
    if (/^(idgham|ikhfa|iqlab)/.test(rule)) return (u, i, all, k, n) => (n === 1 ? (u.b === 'ن' && !/[ً-ّْۡ]/.test(u.m)) || (all[i - 1] && all[i - 1].b === 'ن' && !/[ً-ّْۡ]/.test(all[i - 1].m)) : ACROSS(u, i, all, k, n));
    if (/^waqf/.test(rule)) return LAST;
    if (/^sign/.test(rule)) return (u, i, all, k, n) => k === n - 1 && /[ۖ-ۛ]/.test(u.m);
    if (/^allah/.test(rule)) return (u, i, all, k, n) => k === n - 1;
    if (rule === 'muqattaat') return () => true;
    return null;
  }

  /* ---------------- data ---------------- */
  let data = null, loading = null;
  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch(Q.asset('data/iqra.json')).then(r => { if (!r.ok) throw new Error('Could not load the Iqra lessons'); return r.json(); })
      .then(j => (data = j)).catch(e => { loading = null; throw e; });
    return loading;
  }
  const shuffle = a => Q.shuffle(a.slice());

  /* ---------------- generated drills (books 1 and 2) ---------------- */
  function b1Group(lesson) {
    const { pool, fresh } = lesson;
    const p = lesson.page;
    const n = p <= 2 ? 2 + (Math.random() < 0.4 ? 1 : 0) : p <= 10 ? 3 : 3 + (Math.random() < 0.5 ? 1 : 0);
    const at = fresh.length && Math.random() < 0.8 ? Math.floor(Math.random() * n) : -1;
    const ids = [];
    for (let i = 0; i < n; i++) {
      if (i === at) { ids.push(pick(fresh)); continue; }
      const cand = pool.filter(x => x !== ids[i - 1]);
      ids.push(pick(cand.length ? cand : pool));
    }
    return groupItem(ids, fresh);
  }
  /* made-up joined groups, all with fatḥa; long: some letters followed by alif (ā) */
  function joined(lesson, long) {
    const pool = lesson.pool.filter(id => id !== 'hamza');
    const fresh = (lesson.fresh || []).filter(id => pool.includes(id));
    const n = 2 + Math.floor(Math.random() * (long ? 2 : 3));     // 2–4 letters (2–3 with long vowels)
    const at = fresh.length && Math.random() < 0.8 ? Math.floor(Math.random() * n) : -1;
    const ids = [];
    for (let i = 0; i < n; i++) {
      let cand = pool.filter(x => x !== ids[i - 1] && (i === 0 || x !== 'alif'));
      if (lesson.page === 11 && lesson.book === 2 && ids[i - 1] === 'laam' && Math.random() < 0.5) cand = ['alif'];   // لَأَ
      ids.push(i === at ? pick(fresh) : pick(cand.length ? cand : pool));
    }
    // long ā after one or two letters (never after alif, never two in a row)
    const longAt = new Set();
    if (long) {
      const spots = ids.map((id, i) => i).filter(i => ids[i] !== 'alif');
      longAt.add(pick(spots));
      if (n > 2 && Math.random() < 0.35) { const s2 = spots.find(i => !longAt.has(i) && !longAt.has(i - 1) && !longAt.has(i + 1)); if (s2 != null) longAt.add(s2); }
    }
    let ar = ids.map((id, i) => (id === 'alif' ? 'أ' : Q.L[id].ch) + F + (longAt.has(i) ? 'ا' : '')).join('');
    if (lesson.hamza && Math.random() < 0.6) ar = 'ءَا' + ar.slice(ar.startsWith('أ') ? 2 : 0);
    if (lesson.maqsura && Math.random() < 0.7) ar = ar.replace(/ا$/, '') + 'ىٰ';
    const hlIds = new Set(fresh);
    return wordItem(ar, (u, i, all) => hlIds.has(LETTER_OF(u.b)) || (long && (u.b === 'ا' || u.b === 'ى' || (all[i + 1] && 'اى'.includes(all[i + 1].b)))) || (lesson.hamza && u.b === 'ء'));
  }
  /* real Quran words that fit book 2 (fatḥa only, long ā) */
  function realB2(long, pool, fresh) {
    const focus = new Set(fresh || []);
    const ok = pool ? new Set([...pool, 'alif', 'hamza']) : null;
    const list = (Q.words.list || []).filter(w => w.lv === 2 && w.n >= 2 && w.n <= 4 && (long ? /َ[اى]/.test(w.ar) : !/َ[اى]/.test(w.ar)) && (!ok || [...w.ids].every(id => ok.has(id))));
    if (!list.length) return null;
    const w = pick(list);
    // the page's letters in red, as on the generated rows (and the long ā on the long pages)
    return wordItem(w.ar, (u, i, all) => focus.has(LETTER_OF(u.b)) || (long && (u.b === 'ا' || (all[i + 1] && all[i + 1].b === 'ا'))), { ref: w.ref, m: w.m });
  }

  /* nothing on a page that its book has not taught yet:
     book 4 brings sukūn letter by letter (ي و م ن, the qalqala letters, then all from page 18);
     the small (dagger) alif is left for book 5; book 5 brings the madd sign on page 9, shadda from page 10 */
  const SUKUN_MARK = 'ۡ', SHADDA_MARK = 'ّ', MADD_MARK = 'ٓ';
  function taught(lesson, ar) {
    const b = lesson.book, p = lesson.page;
    const U = Q.wordUnits(ar);
    if (b <= 4 && U.some((u, i) => u.m.includes(DAG) && u.b !== 'ى' && !(U[i + 1] && U[i + 1].b === 'ى'))) return false;
    if (b === 4 && p < 18) {
      const ok = new Set([...(p >= 7 ? ['ي'] : []), ...(p >= 9 ? ['و'] : []), ...(p >= 11 ? ['م'] : []), ...(p >= 14 ? ['ن'] : []), ...(p >= 16 ? [...'قطبجد'] : [])]);
      if (U.some(u => u.m.includes(SUKUN_MARK) && !ok.has(u.b))) return false;
    }
    if (b === 5) {
      if (p < 9 && ar.includes(MADD_MARK)) return false;
      if (p < 10 && ar.includes(SHADDA_MARK)) return false;
      if (p < 14 && U.some((u, i) => u.m.includes(SHADDA_MARK) && !'نم'.includes(u.b) && !(p >= 12 && U[i - 1] && U[i - 1].b === 'ل' && U[i - 2] && U[i - 2].b === 'ٱ'))) return false;
    }
    return true;
  }

  /* ---------------- items for a lesson ---------------- */
  async function items(lesson, count) {
    const k = lesson.kind;
    if (k === 'letters') return Array.from({ length: count }, () => b1Group(lesson));
    if (k === 'pairs') {
      const list = shuffle(PAIRS);
      return Array.from({ length: count }, (_, i) => { const [a, b] = list[i % list.length]; return Math.random() < 0.5 ? pairItem(a, b, lesson.long) : pairItem(b, a, lesson.long); });
    }
    if (k === 'names') return shuffle(B1.flat()).slice(0, count).map(nameItem);
    if (k === 'join' || k === 'long') {
      await Q.words.load().catch(() => null);
      const long = k === 'long';
      return Array.from({ length: count }, () => (Math.random() < (long ? 0.35 : 0.15) && realB2(long, lesson.pool, lesson.fresh)) || joined(lesson, long));
    }
    const d = await load();
    if (k === 'verses') return d.verses[lesson.verses].map(([words, ref]) => phraseItem(words, null, { ref, verse: true }));
    const rules = k === 'mix' ? lesson.rules : [lesson.rule];
    const pools = rules.map(rule => ({ rule, list: shuffle(d.words[rule] || d.phrases[rule] || []), phrase: !d.words[rule] }));
    const out = [];
    // first only items with nothing the books have not taught yet; then, if the page is not full, the rest
    for (const strict of [true, false]) {
      for (let i = 0; out.length < count && i < count * 6; i++) {
        const pool = pools[i % pools.length];
        const at = strict ? pool.list.findIndex(row => taught(lesson, Array.isArray(row[0]) ? row[0].join(' ') : row[0])) : pool.list.length - 1;
        if (at < 0) continue;
        const row = pool.list.splice(at, 1)[0];
        if (!row) continue;
        if (pool.phrase) out.push(phraseItem(row[0], phraseHl(pool.rule), { ref: row[1], rule: pool.rule, stop: !!lesson.stop || /^waqf|^sign/.test(pool.rule) }));
        else out.push(wordItem(row[0], HL[pool.rule], { ref: row[1], rule: pool.rule }));
      }
    }
    return out;
  }

  /* a page to read: rows like the book's (book 1 ends with the letters so far, in order) */
  async function page(book, p) {
    const ls = lesson(book, p);
    return pageFor(ls);
  }
  /* a page is the same every time you open it, like the printed page: reading it again means the same rows.
     The rows are drawn with a random generator seeded by the book and page. */
  function seeded(seed) {
    let t = seed >>> 0;
    return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  async function pageFor(lesson) {
    // load what the page draws from before the seeded draw starts (nothing left to wait for while seeded): book 1's
    // letters, pairs and names need no data, book 2's joined and long pages only the word list
    const k = lesson.kind;
    const need = k === 'letters' || k === 'pairs' || k === 'names' ? [] : k === 'join' || k === 'long' ? [Q.words.load()] : [load(), Q.words.load()];
    await Promise.all(need.map(x => x.catch(() => null)));
    const real = Math.random;
    Math.random = seeded(lesson.book * 1000 + lesson.page);
    try { return await pageRows(lesson); } finally { Math.random = real; }
  }
  async function pageRows(lesson) {
    const per = lesson.kind === 'verses' ? 1 : lesson.kind === 'phrases' || (lesson.kind === 'mix' && lesson.book >= 5) ? 2 : lesson.kind === 'pairs' ? 2 : lesson.kind === 'names' ? 5 : 3;
    const nRows = lesson.kind === 'verses' ? 0 : lesson.kind === 'names' ? 6 : lesson.kind === 'pairs' ? 7 : 6;
    let list = await items(lesson, lesson.kind === 'verses' ? 0 : nRows * per);
    const rows = [];
    if (lesson.kind === 'verses') list.forEach(it => rows.push([it]));
    else for (let r = 0; r < nRows && list.length; r++) rows.push(list.splice(0, per));
    if (lesson.kind === 'letters') {
      // the alphabet so far, in order, split into rows of up to 7 letters
      const order = lesson.pool;
      for (let i = 0; i < order.length; i += 7) {
        const chunk = order.slice(i, i + 7);
        rows.push([groupItem(chunk, lesson.fresh)]);
      }
    }
    return { lesson, rows };
  }

  /* ---------------- pick: the right reading and near misses ---------------- */
  const keyOf = (t, keepLength) => {
    let s = String(t).normalize('NFD').replace(/[̣̱̲̇]/g, '').replace(/[ʿʾ'’\-\s]/g, '').toLowerCase();
    if (!keepLength) s = s.replace(/[̀-ͯ]/g, '').replace(/([aiu])\1/g, '$1');
    return s.normalize('NFC');
  };
  const LIKE = id => [...new Set([...((Q.L[id] || {}).like || []), ...((Q.L[id] || {}).soundLike || []), ...PAIRS.filter(p => p.includes(id)).map(p => (p[0] === id ? p[1] : p[0]))])];
  function variants(item, lesson) {
    const out = [];
    if (item.name) {
      LIKE(item.chunks[0].letter).forEach(id => out.push({ text: Q.L[id].name, ar: Q.L[id].ch }));
      return out;
    }
    if (item.phrase) return item.alt ? [{ text: item.alt, why: 'rule' }] : [];
    if (lesson.kind === 'letters' || lesson.kind === 'pairs') {
      item.chunks.forEach((c, i) => LIKE(c.letter).filter(id => id !== 'hamza' && (!lesson.pool || lesson.pool.includes(id))).forEach(id => {
        const chunks = item.chunks.map((x, j) => (j === i ? { text: lesson.long ? Q.words.read(Q.L[id].ch + F + 'ا').text : Q.sound(id, 'a'), letter: id } : x));
        out.push({ text: chunks.map(x => x.text).join(item.text.includes(' - ') ? ' - ' : ' '), letter: c.letter, said: id });
      }));
      return out;
    }
    // words: change one letter, one vowel, or one length; read the changed Arabic
    const U = unitsOf(item.checkAr || item.ar);
    const rebuild = (fn) => U.map((u, j) => fn(u, j)).join('');
    U.forEach((u, i) => {
      const id = LETTER_OF(u.b);
      const voiced = /[ً-ّٖۡٗٞ]/.test(u.m);
      if (id && voiced && !/[اأإٱآءؤئةى]/.test(u.b)) {
        LIKE(id).filter(x => Q.L[x] && x !== 'alif' && x !== 'hamza').forEach(x => out.push({ ar: rebuild((v, j) => (j === i ? Q.L[x].ch : v.b) + v.m), letter: id, said: x }));
      }
      if (lesson.book >= 3) {
        const v = [F, K, D].find(c => u.m.includes(c));
        const before = U[i + 1] && /[اوي]/.test(U[i + 1].b) && !/[ً-ْۡ]/.test(U[i + 1].m);
        if (v && !before) [F, K, D].filter(c => c !== v).forEach(c => out.push({ ar: rebuild((w, j) => w.b + (j === i ? w.m.replace(v, c) : w.m)) }));
      }
      if (lesson.teachesLength) {
        // remove a long vowel letter, or add one
        if (/[اوي]/.test(u.b) && !/[ً-ْۡ]/.test(u.m) && i > 0) out.push({ ar: U.filter((w, j) => j !== i).map(w => w.b + w.m).join(''), length: true });
        if (u.m.includes(F) && !(U[i + 1] && U[i + 1].b === 'ا') && i < U.length - 1 && voiced) out.push({ ar: rebuild((w, j) => w.b + w.m + (j === i ? 'ا' : '')), length: true });
      }
    });
    return out.map(o => (o.text ? o : Object.assign(o, { text: Q.words.read(o.ar).text })));
  }
  function options(item, lesson, others = []) {
    const keep = !!lesson.teachesLength;
    const seen = new Set([keyOf(item.text, keep)]);
    const opts = [{ text: item.text, ar: item.ar, right: true }];
    const add = o => { if (opts.length >= 4 || !o || !o.text) return; const k = keyOf(o.text, keep); if (seen.has(k)) return; seen.add(k); opts.push(o); };
    const v = shuffle(variants(item, lesson));
    add(v.find(o => o.length));
    add(v.find(o => o.said));
    v.forEach(add);
    shuffle(others).forEach(o => add({ text: o.text, ar: o.ar, other: true }));
    return Q.shuffle(opts);
  }

  /* ---------------- type: is a typed reading right? ---------------- */
  function check(item, typed, lesson) {
    if (item.phrase || item.name) {
      // the Portuguese spelling writes a heavy a as o / ó (maṣíró): compare it as the a it is, so "masiro",
      // "maṣíró" and the English "maṣīrā" all match; an English "oo" still means ū
      // from book 5 (shadda) a doubled letter must be typed twice; long vowels and accents are never required
      const dbl = lesson && lesson.book >= 5;
      const sk = s => Q.words.norm(String(s || '').replace(/[óô]/g, 'á').replace(/[ÓÔ]/g, 'Á').replace(/x/gi, m => (Q.SCHEME === 'pt' ? 'ch' : m)))
        .replace(/ee/g, 'ii').replace(/oo/g, 'uu').replace(/o/g, 'a').replace(dbl ? /([aiu])\1+/g : /(.)\1+/g, '$1');
      const t = sk(typed);
      if (!t) return { ok: false, empty: true };
      if (t === sk(item.text)) return { ok: true, exact: Q.words.norm(typed) === Q.words.norm(item.text) };
      if (item.also && t === sk(item.also)) return { ok: true, exact: false };
      if (item.alt && t === sk(item.alt)) return { ok: false, rule: true, at: 0 };
      return { ok: false, at: 0 };
    }
    return Q.words.check(item.checkAr || item.ar, typed, { length: !!(lesson && lesson.teachesLength), ayn: !!(lesson && lesson.book === 1), doubled: !!(lesson && lesson.book >= 5) });
  }

  Q.iqra = { lesson, page, pageFor, items, options, check, load, PAIRS };
})(window.Q = window.Q || {});
