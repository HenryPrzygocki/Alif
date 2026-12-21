/* Alif — Quran data and recitation audio.
   Text and translations ship with the site (data/quran). Audio streams from public Quran CDNs:
   per-verse files from Quran.com (with word timings, when its API answers) or EveryAyah. */
(function (Q) {
  'use strict';

  const pad = (n, l = 3) => String(n).padStart(l, '0');

  /* Reciters, in groups.
     qcom      = Quran.com recitation: has word timings, to cut a part of a long verse or a single word
     qdc       = only on Quran.com's newer audio service (skip the older API)
     everyayah = per-verse files on EveryAyah: a backup, or the only source
     mq        = [read id, folder] at mp3quran.net: a whole-surah file with verse timings, for playing verses back to back
     chapter   = whole-surah files only: no verse by verse, so line-by-line practice uses another reciter
     (a reciter with only mq has no per-verse files: each verse is cut from the whole-surah file by its timings)
     snapped   = those timings corrected to the pauses in the recording, in data/timings (tools/snap_timings.py)
     repeats   = children repeat each verse after the reciter (the old way of teaching: talqīn) */
  Q.RECITER_GROUPS = [
    { id: 'teacher', label: 'Teacher’s picks' },
    { id: 'learn', label: 'For learning' },
    { id: 'murattal', label: 'Murattal · steady pace' },
    { id: 'mujawwad', label: 'Mujawwad · melodic and slow' },
    { id: 'other', label: 'Other readings (not Ḥafṣ)' },
  ];
  Q.RECITERS = [
    /* recommended by an Iqra teacher: the first four are easy to follow and good to copy; the last two have a style of their own */
    /* his murattal, verse by verse, also when it plays straight through (the files are tight, so no gaps);
       mp3quran's timed recording of him is the mujawwad one, listed on its own below */
    { id: 'muaiqly', group: 'teacher', label: 'Māhir al-Muʿayqlī', sub: 'imam of the Grand Mosque, Makkah · easy to follow, good to copy', everyayah: 'MaherAlMuaiqly128kbps' },
    { id: 'dukhain', group: 'teacher', label: 'Haytham ad-Dukhayn', sub: 'easy to follow, good to copy', mq: [273, 'haitham-dukhain/r1'], snapped: true },
    { id: 'badr-turki', group: 'teacher', label: 'Badr at-Turkī', sub: 'easy to follow, deep voice · whole surahs', verse: 'muaiqly', chapter: ['https://cdn.mp3quran.net/audio/badr-turki/r1/{n}.mp3', 'https://download.quranicaudio.com/quran/badr_al_turki/mp3/{n}.mp3'] },
    { id: 'afasy', group: 'teacher', label: 'Mishārī al-ʿAfāsī', sub: 'easy to follow, good to copy', everyayah: 'Alafasy_128kbps', qcom: 7, mq: [123, 'mishary-alafasy/r1'], qdcChapter: true, qdcOff: [37, 60, 78, 82] },
    { id: 'luhaidan', group: 'teacher', label: 'Muḥammad al-Luḥaydān', sub: 'a style of his own, harder to copy · whole surahs', verse: 'muaiqly', chapter: ['https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1/{n}.mp3', 'https://download.quranicaudio.com/quran/muhammad_alhaidan/{n}.mp3'] },
    { id: 'baleela', group: 'teacher', label: 'Bandar Balīlah', sub: 'imam of the Grand Mosque, Makkah · a style of his own', mq: [217, 'bandar-baleela/r1'], snapped: true },
    { id: 'abkar', group: 'teacher', label: 'Idrīs Abkar', sub: 'murattal', mq: [12, 'idrees-abkar/r1'], snapped: true },
    { id: 'muallim', group: 'learn', label: 'Al-Ḥuṣarī · teaching', sub: 'slow, made for learners', everyayah: 'Husary_Muallim_128kbps', qcom: 12, qdcChapter: true },
    { id: 'minshawi-kids', group: 'learn', label: 'Al-Minshāwī · with children', sub: 'children repeat each verse after him', qcom: 168, qdc: true, everyayah: 'Minshawy_Murattal_128kbps', repeats: true, qdcChapter: true },
    { id: 'husary', group: 'learn', label: 'Al-Ḥuṣarī', sub: 'steady and clear', everyayah: 'Husary_128kbps', qcom: 6, mq: [118, 'mahmoud-husary/r1'], qdcChapter: true },
    { id: 'minshawi', group: 'murattal', label: 'Al-Minshāwī', sub: 'murattal', everyayah: 'Minshawy_Murattal_128kbps', qcom: 9, mq: [112, 'muhammad-minshawi/r1'], qdcChapter: true },
    { id: 'abdulbasit', group: 'murattal', label: 'ʿAbd al-Bāsiṭ ʿAbd aṣ-Ṣamad', sub: 'murattal', everyayah: 'Abdul_Basit_Murattal_192kbps', qcom: 2, mq: [53, 'abdulbasit-abdulsamad/r3'], qdcChapter: true },
    { id: 'sudais', group: 'murattal', label: 'ʿAbd ar-Raḥmān as-Sudais', sub: 'imam of the Grand Mosque, Makkah', everyayah: 'Abdurrahmaan_As-Sudais_192kbps', qcom: 3, mq: [54, 'abdulrahman-sudais/r1'], qdcChapter: true },
    { id: 'shuraym', group: 'murattal', label: 'Saʿūd ash-Shuraym', sub: 'imam of the Grand Mosque, Makkah', everyayah: 'Saood_ash-Shuraym_128kbps', qcom: 10, mq: [31, 'saud-shuraim/r1'], qdcChapter: true },
    { id: 'dossary', group: 'murattal', label: 'Yāsir ad-Dawsarī', sub: 'imam of the Grand Mosque, Makkah', everyayah: 'Yasser_Ad-Dussary_128kbps', qcom: 97, qdc: true, mq: [92, 'yasser-dosari/r1'], qdcChapter: true },
    { id: 'juhany', group: 'murattal', label: 'ʿAbdullāh al-Juhanī', sub: 'imam of the Grand Mosque, Makkah', everyayah: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps', mq: [62, 'abdullah-juhani/r1'] },
    { id: 'hudhaify', group: 'murattal', label: 'ʿAlī al-Ḥudhayfī', sub: 'imam of the Prophet’s Mosque, Madinah', everyayah: 'Hudhaify_128kbps', mq: [74, 'ali-hudhaifi/r1'] },
    { id: 'ayyub', group: 'murattal', label: 'Muḥammad Ayyūb', sub: 'former imam of the Prophet’s Mosque', everyayah: 'Muhammad_Ayyoub_128kbps', mq: [109, 'muhammad-ayyub/r1'] },
    { id: 'ghamdi', group: 'murattal', label: 'Saʿd al-Ghāmidī', sub: 'murattal', everyayah: 'Ghamadi_40kbps', mq: [30, 'saad-ghamdi/r1'] },
    { id: 'ajmi', group: 'murattal', label: 'Aḥmad al-ʿAjamī', sub: 'murattal', everyayah: 'ahmed_ibn_ali_al_ajamy_128kbps', mq: [5, 'ahmad-ajmi/r1'] },
    { id: 'qatami', group: 'murattal', label: 'Nāṣir al-Qaṭāmī', sub: 'murattal', everyayah: 'Nasser_Alqatami_128kbps', mq: [86, 'nasser-qatami/r1'] },
    { id: 'tunaiji', group: 'murattal', label: 'Khalīfah aṭ-Ṭunayjī', sub: 'murattal', everyayah: 'khalefa_al_tunaiji_64kbps', qcom: 161, qdc: true, qdcChapter: true },
    { id: 'shatri', group: 'murattal', label: 'Abū Bakr ash-Shāṭirī', sub: 'murattal', everyayah: 'Abu_Bakr_Ash-Shaatree_128kbps', qcom: 4, mq: [4, 'abubakr-shatri/r1'], qdcChapter: true },
    { id: 'rifai', group: 'murattal', label: 'Hānī ar-Rifāʿī', sub: 'murattal', everyayah: 'Hani_Rifai_192kbps', qcom: 5, qdcChapter: true },
    { id: 'tablawi', group: 'murattal', label: 'Muḥammad aṭ-Ṭablāwī', sub: 'murattal', everyayah: 'Mohammad_al_Tablaway_128kbps', qcom: 11 },
    { id: 'minshawi-mj', group: 'mujawwad', label: 'Al-Minshāwī', sub: 'mujawwad', everyayah: 'Minshawy_Mujawwad_192kbps', qcom: 8 },
    { id: 'muaiqly-mj', group: 'mujawwad', label: 'Māhir al-Muʿayqlī', sub: 'mujawwad', mq: [133, 'maher-muaiqly/r3'], snapped: true },
    { id: 'abdulbasit-mj', group: 'mujawwad', label: 'ʿAbd al-Bāsiṭ ʿAbd aṣ-Ṣamad', sub: 'mujawwad', everyayah: 'Abdul_Basit_Mujawwad_128kbps', qcom: 1, mq: [51, 'abdulbasit-abdulsamad/r1'], qdcChapter: true },
    { id: 'noreen', group: 'other', label: 'Noreen Muḥammad Ṣiddīq', sub: 'ad-Dūrī ʿan Abī ʿAmr · whole surahs', riwaya: 'ad-Dūrī ʿan Abī ʿAmr',
      chapter: ['https://download.quranicaudio.com/quran/noreen_siddiq/{n}.mp3', 'https://cdn.mp3quran.net/audio/noreen-siddiq/r1/{n}.mp3'] },
  ];
  /* also on the teacher's list, but not published as audio files: found on YouTube and Instagram */
  Q.RECITERS_ELSEWHERE = [
    { name: 'Muḥammad ash-Shahāwī', note: 'easy to follow, good to copy', q: 'Muhammad Shahawy Quran recitation' },
    { name: 'ʿUmar Sildinskiy', note: 'a style of his own', q: 'Umar Sildinskiy Quran recitation' },
  ];
  Q.RECITER = Object.fromEntries(Q.RECITERS.map(r => [r.id, r]));
  /* a reciter with whole-surah files can't play one verse: verse by verse, the last verse-by-verse reciter you chose plays */
  Q.verseReciter = function (id) {
    const r = Q.RECITER[id];
    if (r && !r.chapter) return r.id;
    if (r && r.verse) return r.verse;   // the teacher's picks: verse by verse, Al-Muʿayqlī, whose flow is closest
    const alt = Q.store && Q.store.qPrefs().verseReciter;
    return Q.RECITER[alt] && !Q.RECITER[alt].chapter ? alt : 'husary';
  };
  Q.BASMALA = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
  /* tajweed colours of the basmala above each surah (data/tajweed has the verses; see tools/build_tajweed.py) */
  Q.BASMALA_TJ = [0, [['ٱ', 's'], ['للَّهِ', '']], [['ٱل', 's'], ['رَّحۡمَ', ''], ['ٰ', 'm2'], ['نِ', '']], [['ٱل', 's'], ['رَّح', ''], ['ِي', 'mp'], ['مِ', '']]];
  /* the rules, by the code each coloured letter carries */
  Q.TAJWEED = [
    { c: 's', name: 'Not pronounced', ar: 'لا يُلفَظ', say: 'Written but silent here: hamzat al-waṣl in the middle of reading, the lām of al- before a sun letter, and silent letters.' },
    { c: 'm2', name: 'Madd ṭabīʿī', ar: 'مَدّ طَبِيعِي', say: 'A long vowel written with a small sign (the small alif, wāw or yāʾ): hold it 2 counts. Plain long vowels (ا و ي) are not coloured, but are 2 counts too.' },
    { c: 'mp', name: 'Madd where you stop: 2, 4 or 6', ar: 'مَدّ عَارِض', say: 'A long vowel just before the last letter when you stop, as at the end of a verse: stretch it 2, 4 or 6 counts. Keep it the same each time.' },
    { c: 'mo', name: 'Madd before a hamza: 4 or 5', ar: 'مَدّ مُتَّصِل وَمُنْفَصِل', say: 'A long vowel followed by a hamza, in the same word or at the start of the next: stretch it 4 or 5 counts.' },
    { c: 'mn', name: 'Madd: 6', ar: 'مَدّ لَازِم', say: 'A long vowel followed by a shadda or sukūn: stretch it the full 6 counts.' },
    { c: 'g', name: 'Ghunnah', ar: 'غُنَّة', say: 'Nūn or mīm with a shadda: hum it through the nose for 2 counts.' },
    { c: 'k', name: 'Ikhfāʾ', ar: 'إِخْفَاء', say: 'Hide the n (or m) sound: let it fade into a nasal hum before the next letter, 2 counts.' },
    { c: 'd', name: 'Idghām with ghunnah', ar: 'إِدْغَام بِغُنَّة', say: 'The n merges into the next letter (ي ن م و), with a nasal hum.' },
    { c: 'dn', name: 'Idghām without ghunnah', ar: 'إِدْغَام بِلَا غُنَّة', say: 'The n merges completely into a following ل or ر, no hum.' },
    { c: 'dx', name: 'Merged letters', ar: 'إِدْغَام', say: 'Two close letters meet: the first is not read, it merges into the second.' },
    { c: 'q', name: 'Iqlāb', ar: 'إِقْلَاب', say: 'N before ب turns into an m sound, with a nasal hum.' },
    { c: 'l', name: 'Qalqalah', ar: 'قَلْقَلَة', say: 'ق ط ب ج د with a sukūn: let the letter bounce with a small echo.' },
  ];

  /* Suggested first surahs for a new Muslim: needed for prayer, short, very common */
  Q.STARTER_SURAHS = [1, 112, 113, 114, 108, 103, 110, 109, 111, 106, 105, 107];

  const docs = {};
  let ptAllWait = null, soundWait = null;
  function addPt(doc) {
    if (doc.ptOk) return doc.ptOk;
    return (doc.ptOk = fetch(Q.asset(`data/quran/pt/${doc.n}.json`)).then(r => (r.ok ? r.json() : Promise.reject(new Error('pt'))))
      .then(pts => { doc.verses.forEach((v, i) => { v.pt = pts[i] || ''; }); })
      .catch(() => { doc.ptOk = null; }));   // offline and never fetched: the English shows, and the next load tries again
  }
  let indexWait = null;
  const quran = Q.quran = {
    index: null,
    /* one request, shared: the page itself starts it (window.ALIF_INDEX in index.html); a failure is retried next time */
    loadIndex() {
      if (quran.index) return Promise.resolve(quran.index);
      if (!indexWait) {
        const early = window.ALIF_INDEX; window.ALIF_INDEX = null;
        indexWait = (early || fetch(Q.asset('data/quran/index.json')).then(res => { if (!res.ok) throw new Error('Could not load the surah list'); return res.json(); }))
          .then(d => (quran.index = d))
          .catch(e => { indexWait = null; throw e; });
      }
      return indexWait;
    },
    meta(n) { return (quran.index || []).find(x => x.n === n) || null; },
    async load(n) {
      if (docs[n]) { if (quran.lang() === 'pt') await addPt(docs[n]); return docs[n]; }
      const res = await fetch(Q.asset(`data/quran/${n}.json`));
      if (!res.ok) throw new Error('Could not load this surah');
      const doc = await res.json();
      doc.verses.forEach((v, i) => { v.n = i + 1; v.key = n + ':' + (i + 1); v.words = v.words || v.ar.split(' '); });
      doc._tr = {};
      docs[n] = doc;
      if (quran.lang() === 'pt') await addPt(doc);
      return doc;
    },
    /* the Portuguese translation is a file of its own (data/quran/pt/N.json), fetched only by those who read it;
       call after switching to Português so the surahs already open have it */
    usePt() { return Promise.all(Object.values(docs).map(addPt)); },
    /* every surah's Portuguese meaning, to search them: [[verse, …] or null, …] for surahs 1–114. Fetched once (about 320 KB
       as sent), the phone's copy after that; a surah that could not load (no connection, or cut short) is tried again next time */
    ptAll() {
      if (!ptAllWait) ptAllWait = Promise.all(Array.from({ length: 114 }, (_, i) => fetch(Q.asset(`data/quran/pt/${i + 1}.json`)).then(r => (r.ok ? r.json() : null)).catch(() => null)))   // no connection, or a file cut short: missing
        .then(all => { if (all.some(x => !Array.isArray(x))) ptAllWait = null; return all; });
      return ptAllWait;
    },
    /* every verse as it sounds (data/sound/verses.json, the app's own transliteration): the search's "sounds like".
       One file, fetched on the first such search and kept offline; no connection, or none in 30 s: tried again next time */
    soundAll() {
      // a connection that stalls gives up after 30 s, so a later search asks again
      if (!soundWait) soundWait = fetch(Q.asset('data/sound/verses.json'), { signal: window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined }).then(r => (r.ok ? r.json() : null)).catch(() => null)
        .then(all => { if (!Array.isArray(all) || all.length !== 114) { soundWait = null; return null; } return all; });
      return soundWait;
    },
    /* tajweed colours for a loaded surah: doc.tj[v - 1][i] = [[text, code], …] or 0 */
    async tajweed(n) {
      const doc = await quran.load(n);
      if (doc.tj) return doc;
      const res = await fetch(Q.asset(`data/tajweed/${n}.json`));
      if (!res.ok) throw new Error('Could not load the tajweed colours');
      doc.tj = (await res.json()).v;
      return doc;
    },
    /* transliteration of one verse, per word, in the current scheme */
    translit(doc, v) {
      const sc = Q.SCHEME === 'en' ? 'en' : 'pt';
      const cache = doc._tr[sc] || (doc._tr[sc] = {});
      return cache[v] || (cache[v] = Q.verseTranslit(doc.verses[v - 1].words, sc));
    },
    basmalaTranslit() { return Q.verseTranslit(Q.BASMALA.split(' '), Q.SCHEME === 'en' ? 'en' : 'pt'); },
    /* translations follow their own language setting, separate from the transliteration spelling */
    lang() { return (Q.store.qPrefs().transLang === 'pt') ? 'pt' : 'en'; },
    name(doc) { return quran.lang() === 'pt' ? doc.pt : doc.en; },
    metaName(meta) { return quran.lang() === 'pt' ? meta.pt : meta.en; },
    translation(v) { return quran.lang() === 'pt' ? v.pt || v.en : v.en; },   // Portuguese not there (offline, never fetched): the English
    /* first-letter cue for a hidden word */
    cue(text, arabic) {
      if (arabic) {
        // first letter you actually hear: skip the silent alif of waṣl and the article's lam
        let letters = [...text].filter(ch => /[ء-يٱ]/.test(ch));
        if (letters[0] === 'ٱ') { letters = letters.slice(1); if (letters[0] === 'ل' && letters.length > 2) letters = letters.slice(1); }
        return (letters[0] || text[0]) + 'ـ';
      }
      const m = text.match(/^[^a-zA-Zʿ'ḥṣḍṭẓáíúāīū]*([a-zA-Zʿ'ḥṣḍṭẓáíúāīū])/);
      return (m ? m[0] : text[0]) + '…';
    },
  };

  /* ---------- word timings (Quran.com), cached per chapter ----------
     1. api.quran.com v4: per-verse files, sometimes with word segments
     2. api.qurancdn.com (what Quran.com's own player uses): whole-surah file + verse and word timings
     Whatever answers is used; without either, per-verse audio from EveryAyah still plays. */
  const timingMem = {};
  const timingWait = {};    // requests on their way, so two plays don't fetch the same timings twice
  const fetchJSON = async (url, ms = 5000) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally { clearTimeout(timer); }
  };
  const hasSeg = d => !!(d && Object.values(d).some(x => x.seg && x.seg.length));

  async function timings(n, reciter) {
    const r = Q.RECITER[reciter];
    if (!r || !r.qcom) return null;
    const key = `huruf.qt2.${r.qcom}.${n}`;
    if (timingMem[key] !== undefined) return timingMem[key];
    const cached = Q.storage.get(key, null);
    if (cached && Date.now() - cached.t < 30 * 86400000) return (timingMem[key] = cached.d);
    if (!timingWait[key]) timingWait[key] = fetchTimings(r, n, key).finally(() => { delete timingWait[key]; });
    return timingWait[key];
  }
  async function fetchTimings(r, n, key) {
    let d = null;
    // the newer service is asked too once the first is slow, and all the waiting ends after 5 s (one after the other,
    // a hanging connection kept a verse silent for 10 s)
    const until = Date.now() + 5000;
    let other = null;
    const ask = () => other || (other = qdcChapter(r, n).then(c => {
      if (!c) return null;
      const q = {}; Object.entries(c.v).forEach(([k, x]) => { q[k] = Object.assign({ url: c.url }, x); });
      return hasSeg(q) ? q : null;
    }, () => null));
    const slow = setTimeout(ask, 1200);
    try {
      if (r.qdc) throw new Error('newer service only');
      const json = await fetchJSON(`https://api.quran.com/api/v4/recitations/${r.qcom}/by_chapter/${n}?per_page=300&fields=segments`);
      d = {};
      (json.audio_files || []).forEach(f => {
        const v = Number(String(f.verse_key).split(':')[1]);
        let url = f.url || '';
        if (url.startsWith('//')) url = 'https:' + url;
        else if (url && !/^https?:/.test(url)) url = 'https://verses.quran.com/' + url;
        d[v] = { url, seg: normSegments(f.segments, 0) };
      });
      if (!Object.keys(d).length) d = null;
    } catch (e) { d = null; }
    clearTimeout(slow);
    if (!hasSeg(d)) {
      const q = await Promise.race([ask(), new Promise(res => setTimeout(res, Math.max(0, until - Date.now()), null))]);
      if (q) d = q;
    }
    timingMem[key] = d;
    if (hasSeg(d)) Q.storage.set(key, { t: Date.now(), d });
    // no word times (no connection, the APIs not answering): not for the rest of the session, or every verse played
    // alone would run on into the next one until a reload; for half a minute, so a hanging connection isn't waited on each verse
    else setTimeout(() => { if (timingMem[key] === d) delete timingMem[key]; }, 30000);
    return d;
  }
  /* ---------- one recording for the whole surah, with verse timings ----------
     Played back to back, verses from separate files always leave a small gap while the next file starts.
     A single recording has none: Quran.com's (with word timings) or mp3quran.net's (verse timings).
     → { url, intro: [start, end] | null, v: { 1: { start, end, seg } } } in seconds, or null */
  const chapMem = {}, chapWait = {};
  /* the quiet (ms) a recording ends in after the reciter's last sound, measured by tools/tails.js for every recording a
     surah can end on: data/timings/<reciter>-tail.json, { address ({n} / {nnn} the surah, {vvv} its last verse): { surah: ms } }.
     undefined when not measured (another address, or offline and never fetched) */
  const tailMem = {};
  const tailOf = rid => tailMem[rid] || (tailMem[rid] = fetch(Q.asset(`data/timings/${rid}-tail.json`)).then(r => r.ok ? r.json() : {}).catch(() => (delete tailMem[rid], {})));
  async function endQuiet(rid, src, n) {
    const t = await tailOf(rid), last = docs[n] ? docs[n].verses.length : 0, url = String(src).split('?')[0];
    for (const tpl in t) {
      if (tpl.includes('{vvv}') && !last) continue;
      if (tpl.replace('{nnn}', pad(n)).replace('{n}', n).replace('{vvv}', pad(last)) === url) return t[tpl][n];
    }
  }
  function chapterTimings(n, reciter) {
    const r = Q.RECITER[reciter];
    if (!r || (!r.qdcChapter && !r.mq)) return Promise.resolve(null);
    // Quran.com's verse times that don't fit the recording (ʿAfāsī's An-Naba and aṣ-Ṣāffāt drift up to 2.7 s from his pauses,
    // Al-Infiṭār's are for a recording 18 s shorter, one of al-Mumtaḥanah's cuts is in a word; tools/afasy_cuts.py):
    // his verse files instead, kept copies too
    if (r.qdcOff && r.qdcOff.includes(n)) return Promise.resolve(null);
    const rk = r.id + ':' + n;
    if (recMem[rk] && recMem[rk].ch) return Promise.resolve(gaps(recMem[rk].ch, n));
    const key = `huruf.ch3.${r.id}.${n}`;   // ch2: cuts snapped to the pauses (tools/snap_timings.py); ch3: mp3quran's marked
    if (chapMem[key] !== undefined) return Promise.resolve(chapMem[key]);
    const cached = Q.storage.get(key, null);
    // Quran.com's recording failed once and mp3quran's stood in: Quran.com's again tomorrow, not in a month
    const keep = cached && cached.d && cached.d.mq && r.qdcChapter ? 86400000 : 30 * 86400000;
    if (cached && Date.now() - cached.t < keep) return Promise.resolve(chapMem[key] = gaps(cached.d, n));
    // a failure is not remembered: the next try (back online, the API answering again) fetches anew
    if (!chapWait[key]) chapWait[key] = fetchChapter(r, n).then(d => { if (d) { chapMem[key] = gaps(d, n); Q.storage.set(key, { t: Date.now(), d }); } return d; })
      .catch(() => null).finally(() => { delete chapWait[key]; });
    return chapWait[key];
  }
  /* mp3quran leaves a verse out of some surahs' timings: the last of 108 surahs for al-Ḥudhayfī, the last eleven of
     An-Nisāʾ for al-Juhanī. Its times run on with no break, so a verse left out lies between the one before and the
     one after (the last: to the end of the recording); a longer run stays out and plays from his verse files */
  function gaps(d, n) {
    const N = (docs[n] && docs[n].verses.length) || (quran.meta(n) || {}).verses;
    if (!d || !d.mq || !N) return d;
    for (let k = 1; k <= N; k++) {
      if (d.v[k] || !d.v[k - 1]) continue;
      const from = d.v[k - 1].end;
      if (k === N) d.v[k] = { start: from, end: null, seg: null };
      else if (d.v[k + 1] && d.v[k + 1].start - from > 1) d.v[k] = { start: from, end: d.v[k + 1].start, seg: null };
    }
    return d;
  }
  /* Quran.com's whole-surah recording and its verse (and word) timings: { url, v: { 1: { start, end, seg } } } or null */
  async function qdcChapter(r, n) {
    const json = await fetchJSON(`https://api.qurancdn.com/api/qdc/audio/reciters/${r.qcom}/audio_files?chapter=${n}&segments=true`);
    const f = (json.audio_files || [])[0];
    if (!f || !f.audio_url || !Array.isArray(f.verse_timings) || !f.verse_timings.length) return null;
    const v = {};
    f.verse_timings.forEach(vt => {
      const k = Number(String(vt.verse_key).split(':')[1]);
      const from = Number(vt.timestamp_from) || 0, to = Number(vt.timestamp_to) || 0;
      v[k] = { start: from / 1000, end: to / 1000, seg: normSegments(vt.segments, from, to) || null };
    });
    return { url: f.audio_url, v };
  }
  async function fetchChapter(r, n) {
    if (r.qdcChapter) {
      try {
        const c = await qdcChapter(r, n);
        if (c) { const first = c.v[1] ? c.v[1].start : 0; return { url: c.url, intro: first > 1.5 ? [0, first] : null, v: c.v }; }
      } catch (e) { /* try the other source */ }
    }
    if (r.mq) {
      const url = `https://cdn.mp3quran.net/audio/${r.mq[1]}/${pad(n)}.mp3`;
      // our own copy, with each cut moved into the breath between verses (mp3quran's can be off by half a second)
      if (r.snapped) try {
        const res = await fetch(Q.asset(`data/timings/${r.id}/${n}.json`));
        if (res.ok) {
          const d = await res.json();
          const v = {};
          d.v.forEach(([st, en], i) => { v[i + 1] = { start: st, end: en, seg: null }; });
          if (v[1]) return { url, intro: d.i || (v[1].start > 1.5 ? [0, v[1].start] : null), v };
        }
      } catch (e) { /* use mp3quran's timings */ }
      const rows = await fetchJSON(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${n}&read=${r.mq[0]}`);
      if (!Array.isArray(rows) || !rows.length) return null;
      const v = {};
      let intro = null;
      rows.forEach(x => {
        const a = Number(x.ayah), st = Number(x.start_time) / 1000, en = Number(x.end_time) / 1000;
        if (!(en > st)) return;
        if (a === 0) intro = [st, en]; else v[a] = { start: st, end: en, seg: null };
      });
      if (!v[1]) return null;
      if (!intro && v[1].start > 1.5) intro = [0, v[1].start];
      return { url, intro, v, mq: true };   // mp3quran's own timings: its last verse ends before his voice does (37, 67)
    }
    return null;
  }

  /* → [{ w: 0-based word, start, end }] in milliseconds of the audio file */
  function normSegments(seg, from = 0, to = 0) {
    if (!Array.isArray(seg) || !seg.length) return null;
    const rows = seg.filter(s => Array.isArray(s) && s.length >= 3);
    if (!rows.length) return null;
    const four = rows[0].length >= 4;
    const zeroBased = rows.some(s => s[0] === 0);
    let out = rows.map(s => ({
      w: s[0] - (zeroBased ? 0 : 1),
      start: Number(four ? s[2] : s[1]),
      end: Number(four ? s[3] : s[2]),
    })).filter(s => s.w >= 0 && s.end > s.start);
    // timings given relative to the verse inside a whole-surah file: shift them
    if (from > 0 && out.length && Math.max(...out.map(s => s.end)) <= (to - from) + 80) out = out.map(s => ({ w: s.w, start: s.start + from, end: s.end + from }));
    return out.length ? out : null;
  }

  function everyAyah(r, n, v) { return `https://everyayah.com/data/${r.everyayah}/${pad(n)}${pad(v)}.mp3`; }

  /* rough length of each word, for spreading words over a clip that has no timings */
  function wordWeights(words) { return words.map(w => [...w].filter(ch => /[ء-يٱ]/.test(ch)).length + 1); }

  /* ---------- player ----------
     Two audio elements: one plays while the other loads the next verse, so verses follow each other
     without a gap. A clip is { src, start, end, seg }; play() takes a list of clips to try in order
     and resolves when the clip ends (rejects with 'stopped' if cut short).
     opts.flow: more verses follow straight on, so at the end of a clip the sound is not stopped;
     when the next verse is the next stretch of the same recording it simply carries on. */
  const els = [new Audio(), new Audio()];
  let audio = els[0];
  const spare = () => (audio === els[0] ? els[1] : els[0]);
  let current = null;
  let rate = 1;
  let lastClip = 0;
  let lastQuiet = null;   // ms of quiet heard at the end of what just played, when known (the end of a whole-surah recording)
  let holdTimer = 0;
  /* the player's own pauses, told apart from the phone's (a call, a voice message, headphones pulled out: Chrome on
     Android pauses the page's sound): a pause the player did not make stops the run as Pause does */
  const hush = a => { if (a && !a.paused) { a.ownPause = true; a.pause(); } };

  function finish(ok) {
    if (!current) return;
    const c = current;
    current = null;
    cancelAnimationFrame(c.raf);
    const heard = Math.max(0, (c.end != null ? Math.min(audio.currentTime, c.end) : audio.currentTime) - (c.start || 0));
    if (ok) lastClip = heard;
    lastQuiet = ok && c.quiet != null ? c.quiet / (rate || 1) : null;   // at speed 2 it passes in half the time
    practised(heard * 1000 / (rate || 1));
    if (c.onWord) c.onWord(-1, 0);
    ok ? c.resolve() : c.reject(new Error('stopped'));
  }
  /* the clip reached its end inside a longer file */
  function endClip() {
    const flow = current && current.flow;
    if (!flow) hush(audio);
    finish(true);
    if (flow) {
      // keep the sound running for the next verse; if none comes, stop shortly after
      clearTimeout(holdTimer);
      const a = audio;
      holdTimer = setTimeout(() => { if (!current && a === audio) hush(a); }, 450);
    }
  }
  els.forEach(a => {
    a.preload = 'auto';
    a.addEventListener('ended', () => { if (a === audio) finish(true); });
    a.addEventListener('timeupdate', () => { if (a === audio && current && current.end != null && a.currentTime >= current.end) endClip(); });
    // started by something other than the app (the lock screen's or headphones' ▶ with no handler of the page's):
    // it would run on from wherever it stopped, past the verse, so it stays quiet
    // the phone giving the sound back after a call or a voice message: carry on as Play does, from the verse's start
    a.addEventListener('play', () => { if (a.src !== SILENCE && (!current || a !== audio)) { hush(a); if (a === audio) gaveBack(); } });
    a.addEventListener('pause', () => {
      if (a.ownPause) { a.ownPause = false; return; }
      if (a.ended || a.src === SILENCE) return;   // the end of a file pauses it too
      setTimeout(() => { if (a === audio && current && a.paused && !a.ended && !a.ownPause) tookAway(); }, 150);
    });
  });
  /* the phone took the sound away: Pause, by the page's own handler (it keeps the place: the verse, or the time in a
     whole-surah recording), shown on the page and the lock screen */
  let takenAt = 0;
  function tookAway() {
    if (Date.now() - takenAt < 1000) return;   // every element is paused at once: once is enough
    takenAt = Date.now();
    const fn = Q.media.handlers.pause;
    if (fn) fn(); else stop();
    try { if (navigator.mediaSession) navigator.mediaSession.playbackState = 'paused'; } catch (e) { /* */ }
  }
  function gaveBack() {
    if (!takenAt || Date.now() - takenAt > 10 * 60e3) return;   // only straight after the phone took it
    takenAt = 0;
    const fn = Q.media.handlers.play;
    if (fn) setTimeout(fn, 0);
  }
  /* the lock screen's and headphones' buttons, set through here so the player can press them itself (above) */
  Q.media = {
    handlers: {},
    set(k, fn) { Q.media.handlers[k] = fn || null; try { if (navigator.mediaSession) navigator.mediaSession.setActionHandler(k, fn || null); } catch (e) { /* not supported here */ } },
  };

  /* phones only let an audio element play after a tap that started it: on the first tap, start both */
  const SILENCE = (() => {
    const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
    const str = (o, t) => [...t].forEach((ch, k) => b[o + k] = ch.charCodeAt(0));
    str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
    b.fill(128, 44);
    let bin = ''; b.forEach(x => bin += String.fromCharCode(x));
    return 'data:audio/wav;base64,' + btoa(bin);
  })();
  let unlocked = false;
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    els.forEach(a => { if (a.src || !a.paused) return; a.src = SILENCE; a.play().then(() => { if (a.src === SILENCE) hush(a); }).catch(() => {}); });
    ['pointerdown', 'touchend', 'keydown'].forEach(t => document.removeEventListener(t, unlock, true));
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(t => document.addEventListener(t, unlock, true));

  /* playing but not moving (a stream that froze on weak data): nudge it once, then give up on this source */
  const FROZEN_MS = 7000;
  function watchFrozen(c) {
    const now = Date.now(), ct = audio.currentTime;
    if (audio.paused || ct !== c.lastCT) { c.lastCT = ct; c.movedAt = now; return false; }
    if (now - (c.movedAt || now) < FROZEN_MS) return false;
    if (!c.nudged) { c.nudged = true; c.movedAt = now; try { audio.currentTime = ct + 0.01; } catch (e) { /* */ } return false; }
    if (c.onStall) { const f = c.onStall; c.onStall = null; f(); return true; }
    current = null; cancelAnimationFrame(c.raf);
    try { hush(audio); } catch (e) { /* */ }
    if (c.onWord) c.onWord(-1, 0);
    c.reject(new Error('audio-unavailable'));
    return true;
  }
  /* a plain timer, not animation frames (those stop while the screen is locked): it notices a frozen stream,
     and it ends the clip on time, waking right at the clip's end instead of on the next quarter-second timeupdate */
  let ticker = 0;
  function tick() {
    clearTimeout(ticker); ticker = 0;
    const c = current;
    if (!c || watchFrozen(c)) return;
    // a recording that runs on in quiet after his last sound (tail, measured): stop a second into it, and know how much
    // of it was heard, for the breath after (its length is known once it loads)
    if (c.tail != null && isFinite(audio.duration) && audio.duration > 0) {
      const voice = audio.duration - c.tail / 1000;
      c.end = Math.min(c.end != null ? c.end : Infinity, voice + 1);
      c.quiet = Math.max(0, Math.min(c.end, audio.duration) - voice) * 1000;
      c.tail = null;
    }
    let wait = 1000;
    if (c.end != null && !audio.paused) {
      const left = (c.end - audio.currentTime) * 1000 / (audio.playbackRate || 1);
      if (left <= 0) { endClip(); return; }
      wait = Math.max(10, Math.min(wait, left));
    }
    ticker = setTimeout(tick, wait);
  }
  /* start watching the clip: the word sweep on screen, the timer for the rest */
  function watch(c) { c.raf = requestAnimationFrame(track); tick(); }
  function track() {
    if (!current) return;
    const t = audio.currentTime * 1000;
    let seg = current.seg;
    // no timings: spread the words over the clip by their length, so the sweep still moves word by word
    if (!seg && current.est && current.onWord && isFinite(audio.duration) && audio.duration > 0) {
      const from = (current.start || 0) * 1000, to = (current.end != null ? current.end : audio.duration) * 1000;
      const total = current.est.reduce((a, b) => a + b, 0) || 1;
      let at = from;
      seg = current.seg = current.est.map((len, i) => { const d = (to - from) * len / total; const s = { w: i, start: at, end: at + d }; at += d; return s; });
    }
    if (seg && current.onWord) {
      let w = -1, p = 0;
      for (const s of seg) {
        if (t >= s.start - 30 && t < s.end) { w = s.w; p = Math.min(1, Math.max(0, (t - s.start) / (s.end - s.start))); break; }
      }
      if (w !== current.lastW || Math.abs(p - current.lastP) > 0.02) { current.lastW = w; current.lastP = p; current.onWord(w, p); }
    }
    current.raf = requestAnimationFrame(track);
  }

  const sameSrc = (a, src) => !!src && a.src === new URL(src, location.href).href;
  const newCurrent = (resolve, reject, onWord, opts) => ({ resolve, reject, onWord, lastW: -2, lastP: 0, raf: 0, start: 0, end: null, seg: null, est: null, flow: !!opts.flow });
  // time spent with the recitation counts for the day (the calendar and the streak), as letters read do
  const practised = ms => { if (ms > 300 && Q.store && Q.store.qTime) Q.store.qTime(Math.min(ms, 15 * 60e3)); };

  const STALL_MS = 9000, OFFLINE_WAIT_MS = 10 * 60e3;
  /* a host that failed to start a clip (it hung or refused) is tried last for 10 minutes,
     so a blocked or dead mirror costs one wait per session, not one per verse and per repeat */
  const badHost = new Map();          // host -> until (ms)
  const hostOf = src => { try { const u = new URL(src, location.href); return /^https?:$/.test(u.protocol) && u.host !== location.host ? u.host : null; } catch (e) { return null; } };
  const isBad = c => { const h = c && hostOf(c.src); return !!h && (badHost.get(h) || 0) > Date.now(); };
  // a "free" clip (the meaning in English) failing says nothing about the host's recitations
  const markBad = c => { const h = c && !c.free && hostOf(c.src); if (h && navigator.onLine !== false) badHost.set(h, Date.now() + 10 * 60e3); };
  const goodFirst = clips => clips.filter(c => !isBad(c)).concat(clips.filter(isBad));
  /* "Loading the recitation…": shown only if starting takes more than a moment (slow mobile data) */
  let loadTimer = null, loadEl = null;
  function loading(on) {
    clearTimeout(loadTimer);
    if (on) {
      loadTimer = setTimeout(() => {
        if (!loadEl) { loadEl = document.createElement('div'); loadEl.id = 'audio-loading'; loadEl.setAttribute('role', 'status'); loadEl.textContent = 'Loading the recitation…'; document.body.append(loadEl); }
        loadEl.classList.add('show');
      }, 900);
    } else if (loadEl) loadEl.classList.remove('show');
  }
  /* ---------- a surah kept for offline use ----------
     The recitation of one surah, for one reciter, in the Cache API ('alif-audio'), with the clips and their
     timings, so it plays with no signal. Played from blob URLs: iOS Safari does not play media a service
     worker serves whole. The list of kept surahs: localStorage 'alif.offline' -> { "rid:n": { at, bytes } } */
  const AUDIO_CACHE = 'alif-audio';
  const recUrl = (n, rid) => new URL(`offline/${rid}/${n}.json`, location.href).href;
  const blobs = new Map();          // original clip URL -> blob: URL
  const recMem = {};                // "rid:n" -> record, once loaded
  const kept = () => Q.storage.get('alif.offline', {}) || {};
  const asLocal = c => (c && blobs.has(c.src) ? Object.assign({}, c, { src: blobs.get(c.src) }) : c);
  /* a kept surah's record (its clips and the files they come from), or null when it is not kept */
  async function readRec(n, rid) {
    const key = rid + ':' + n;
    if (recMem[key] !== undefined) return recMem[key];
    if (!kept()[key] || !window.caches) return (recMem[key] = null);
    try {
      const res = await (await caches.open(AUDIO_CACHE)).match(recUrl(n, rid));
      return (recMem[key] = res ? await res.json() : null);
    } catch (e) { return (recMem[key] = null); }
  }
  /* ready to play: the record, and its files read from the cache into blob URLs (only when it is about to be played:
     Setup, keeping and removing need just the record, not megabytes of audio read into memory) */
  async function warm(n, rid) {
    const rec = await readRec(n, rid);
    if (rec && rec.urls.some(u => !blobs.has(u))) {
      try {
        const cache = await caches.open(AUDIO_CACHE);
        await Promise.all(rec.urls.map(async u => { if (blobs.has(u)) return; const r = await cache.match(u); if (r) blobs.set(u, URL.createObjectURL(await r.blob())); }));
      } catch (e) { /* played from the network then */ }
    }
    return rec;
  }

  /* a copy kept before its surah's verse times were found off (qdcOff): cuts of the whole recording, where his verse
     files are played now. Offline it still plays (better than nothing); online it is passed over and kept again */
  const outdated = (rec, r) => !!(rec && rec.ch && r && r.qdcOff && r.qdcOff.includes(rec.n));

  /* no connection, and this reciter is not kept: another reciter's copy of the surah, if there is one */
  const toldFallback = new Set();
  function keptOther(n, rid) {
    if (navigator.onLine || kept()[rid + ':' + n]) return null;
    const other = Object.keys(kept()).map(k => k.split(':')).find(([r, m]) => Number(m) === n && r !== rid && Q.RECITER[r] && !Q.RECITER[r].chapter);
    if (!other) return null;
    if (!toldFallback.has(n)) { toldFallback.add(n); if (Q.toast) Q.toast(`No connection: ${Q.RECITER[other[0]].label}, kept on this phone`); }
    return other[0];
  }

  function play(clips, onWord = null, opts = {}) {
    clearTimeout(holdTimer);
    clips = goodFirst(clips.map(asLocal));   // kept for offline: the copy on this device; a failing host last
    const first = clips[0];
    // carry straight on: this verse is the next stretch of the recording that is already playing
    if (!current && first && first.start != null && !audio.paused && sameSrc(audio, first.src) && Math.abs(audio.currentTime - first.start) < 0.4) {
      return new Promise((resolve, reject) => {
        current = Object.assign(newCurrent(resolve, reject, onWord, opts), { start: first.start, end: first.end != null ? first.end : null, seg: first.seg || null, est: first.est || null, quiet: first.quiet, tail: first.tail != null ? first.tail : null });
        watch(current);
      });
    }
    stop();
    return new Promise((resolve, reject) => {
      current = newCurrent(resolve, reject, onWord, opts);
      const mine = current;
      let i = 0, attempt = 0, stall = null, tried = null, waitFrom = 0;
      // a source given up on must not start later on its own (a slow host answering after all)
      const silence = el => { if (!el) return; try { el.onerror = null; hush(el); if (!el.currentTime) { el.removeAttribute('src'); el.load(); } } catch (e) { /* */ } };
      // one source failing moves on to the next exactly once (its error and its play() rejection both report it),
      // and a source that has not started after STALL_MS counts as failed: a host that never answers can't hang the player
      const done = () => { clearTimeout(stall); loading(false); };
      const tryNext = () => {
        if (current !== mine) { done(); return; }
        if (i >= clips.length) {
          done(); silence(tried);
          // the connection dropped while verses play one after another (a locked phone between networks): wait for it,
          // with the quiet track still running, and carry on from this verse; up to 10 minutes, and Pause still stops it
          if (keeping && (waitFrom || navigator.onLine === false) && Date.now() - (waitFrom || Date.now()) < OFFLINE_WAIT_MS) {
            if (!waitFrom) { waitFrom = Date.now(); if (Q.toast) Q.toast('No connection: the recitation carries on when it is back'); }
            const again = () => { window.removeEventListener('online', soon); clearTimeout(poll); if (current === mine) { i = 0; tryNext(); } };
            const soon = () => { clearTimeout(poll); poll = setTimeout(again, 1500); };   // give the network a moment to wake
            let poll = setTimeout(again, 15000);
            window.addEventListener('online', soon, { once: true });
            return;
          }
          current = null; reject(new Error('audio-unavailable')); return;
        }
        const my = ++attempt;
        let began = false;
        const fail = () => { if (my !== attempt || current !== mine) return; clearTimeout(stall); if (!began) markBad(clip); silence(tried); tryNext(); };
        clearTimeout(stall);
        stall = setTimeout(fail, document.hidden ? 3 * STALL_MS : STALL_MS);   // the screen locked: the network can be slower to wake
        loading(true);
        const clip = clips[i++];
        Object.assign(mine, { start: clip.start || 0, end: clip.end != null ? clip.end : null, seg: clip.seg || null, est: clip.est || null, quiet: clip.quiet, tail: clip.tail != null ? clip.tail : null, movedAt: Date.now(), lastCT: -1, nudged: false });
        els.forEach(a => { a.onerror = null; });
        // the next verse was loaded ahead on the other element: switch to it
        let swapped = false;
        if (!sameSrc(audio, clip.src) && sameSrc(spare(), clip.src)) { audio = spare(); swapped = true; }
        else if (!sameSrc(audio, clip.src)) { hush(audio); audio.src = clip.src; }
        const el = audio;
        tried = el;
        el.onerror = () => { if (el === audio) fail(); };
        el.playbackRate = rate;
        const go = () => {
          if (current !== mine) return;
          try { if (Math.abs(el.currentTime - mine.start) > 0.05) el.currentTime = mine.start; } catch (e) { /* not seekable yet */ }
          el.play().then(() => { began = true; if (my === attempt) { done(); mine.onStall = () => { if (current === mine) { mine.nudged = false; fail(); } }; } watch(mine); }).catch(err => {
            if (current !== mine || my !== attempt) return;
            if (err && err.name === 'NotAllowedError' && swapped) {
              // this phone won't start the second element: play it on the first one instead
              swapped = false; audio = spare(); tried = audio; hush(audio); audio.src = clip.src; audio.playbackRate = rate; audio.onerror = () => fail();
              audio.play().then(() => { if (my === attempt) done(); watch(mine); }).catch(e2 => { if (current !== mine || my !== attempt) return; done(); current = null; reject(e2); });
            } else if (err && err.name === 'NotAllowedError') { done(); current = null; reject(err); }
            else fail();
          });
        };
        if (mine.start && el.readyState < 1) el.addEventListener('loadedmetadata', go, { once: true }); else go();
      };
      tryNext();
    });
  }

  function stop() {
    clearTimeout(holdTimer);
    loading(false);
    els.forEach(a => { a.onerror = null; hush(a); });
    finish(false);
  }

  /* load a clip's file on the spare element while the current one plays */
  function preload(clips) {
    const c = clips && goodFirst(clips.map(asLocal))[0];
    if (!c || sameSrc(audio, c.src)) return;     // the same recording: nothing more to fetch
    const sp = spare();
    if (sameSrc(sp, c.src)) return;
    hush(sp);
    sp.src = c.src;
    sp.load();
  }

  async function verseClips(n, v, reciterId) {
    const r = Q.RECITER[Q.verseReciter(reciterId)] || Q.RECITER.husary;
    const rec = await warm(n, r.id);
    const stale = navigator.onLine !== false && outdated(rec, r);   // online: his verse files, not the old cuts
    if (rec && rec.verses[v] && !stale) return [Object.assign({}, rec.verses[v], { est: docs[n] && docs[n].verses[v - 1] ? wordWeights(docs[n].verses[v - 1].words) : null })];
    const t = await timings(n, r.id);
    const est = docs[n] && docs[n].verses[v - 1] ? wordWeights(docs[n].verses[v - 1].words) : null;
    const clips = [];
    if (t && t[v] && t[v].url) clips.push({ src: t[v].url, start: t[v].start, end: t[v].end, seg: t[v].seg, est });
    if (r.everyayah) clips.push({ src: everyAyah(r, n, v), est });
    else {   // no per-verse files: the verse cut from the whole-surah recording
      const ch = await chapterTimings(n, r.id);
      if (ch && ch.v[v]) clips.push({ src: ch.url, start: ch.v[v].start, end: ch.v[v].end, seg: ch.v[v].seg, est });
    }
    return clips;
  }

  /* a file's size from its server (Content-Length), without fetching it; null when it does not say (no answer in 8 s,
     an error, no length). Six asked at a time, so on a slow connection the wait for a turn does not count against them */
  const heads = { n: 0, q: [] };
  function head(u) {
    return new Promise(done => { heads.q.push([u, done]); headNext(); });
  }
  function headNext() {
    while (heads.n < 6 && heads.q.length) {
      const [u, done] = heads.q.shift();
      heads.n++;
      const ctl = window.AbortController ? new AbortController() : null, t = ctl && setTimeout(() => ctl.abort(), 8000);
      fetch(u, { method: 'HEAD', mode: 'cors', signal: ctl ? ctl.signal : undefined })
        .then(r => (r.ok && Number(r.headers.get('content-length'))) || null, () => null)
        .then(done).finally(() => { clearTimeout(t); heads.n--; headNext(); });
    }
  }
  /* what keeping a surah downloads, in bytes: each file's Content-Length; for a surah of more than 50 verse files, 24 of them
     spread over it and the rest scaled by the length of their text (within 4% for al-Muʿayqlī's 2, 26 and 55; 8 were 12–16%
     over, and ʿAfāsī's An-Naba 27%: how long a verse is recited does not follow its letters closely). A verse file that does
     not answer is scaled the same way; then it is "about" and partial (not remembered); a whole-surah file that does not
     answer leaves the size unknown (0) */
  async function measure(pl, n) {
    const sum = a => a.reduce((x, y) => x + y, 0);
    const own = Object.keys(pl.verses).map(Number).filter(v => pl.verses[v].src !== (pl.ch && pl.ch.url));
    const ownSrc = new Set(own.map(v => pl.verses[v].src));
    const pick = own.length > 50 ? [...new Set(Array.from({ length: 24 }, (_, i) => own[Math.round(i * (own.length - 1) / 23)]))] : own;
    const [others, got, whole] = await Promise.all([
      Promise.all(pl.urls.filter(u => !ownSrc.has(u)).map(u => (pl.parts[u] ? partBytes(pl.parts[u]) : head(u)))),
      Promise.all(pick.map(v => head(pl.verses[v].src))),
      pl.whole ? head(pl.whole[0]) : 0,
    ]);
    if (others.includes(null) || whole == null) return { bytes: 0, estimated: true, partial: true };
    const size = new Map(pick.map((v, i) => [v, got[i]]).filter(([, b]) => b != null));
    const partial = size.size < pick.length, rest = own.filter(v => !size.has(v));
    let bytes = sum(others) + whole + sum([...size.values()]);
    if (rest.length) {
      if (!size.size) return { bytes: 0, estimated: true, partial: true };
      // the files not asked (or not answered) by the length of their text, at what the answered ones weigh per letter
      const doc = await Q.quran.load(n);
      const len = v => (doc.verses[v - 1].ar.match(/[\u0621-\u064A]/g) || []).length + 4;
      bytes += sum([...size.values()]) / sum([...size.keys()].map(len)) * sum(rest.map(len));
    }
    return { bytes: Math.round(bytes), estimated: rest.length > 0, partial };
  }
  /* keep a surah's recitation on this device, or let it go: Q.offline.keep(n, reciter, (done, total) => …) */
  const jobs = {};
  /* how much of a file holds its first seconds: its share of the length, with room for the tags at its head */
  async function partBytes(part) {
    const size = await head(part.from);   // unknown (null): the whole file
    if (size == null) return null;
    if (!(part.dur > part.sec)) return 0;
    return Math.min(size, Math.ceil(32768 + size * (part.sec / part.dur) * 1.1));
  }
  /* fetch one file into the cache, counting its bytes as they arrive */
  async function fetchInto(cache, u, job, tell, part) {
    const hit = await cache.match(u);
    if (hit) { const b = await hit.blob(); job.got += b.size; tell(); return b.size; }
    if (!part) return fetchResuming(cache, u, job, tell);
    // only the start of a file (the Bismillah at the head of Al-Fātiḥah): asked for as a range, and read no further
    const want = await partBytes(part);
    // a file that sends nothing for 20 s is given up on (a stalled connection), so the download fails and says so
    const ctl = window.AbortController ? new AbortController() : null;
    let idle = null;
    const quiet = () => { clearTimeout(idle); if (ctl) idle = setTimeout(() => ctl.abort(), 20000); };
    quiet();
    const parts = [], got0 = job.got;
    let res;
    try {
      const opts = { mode: 'cors', signal: ctl ? ctl.signal : undefined };
      if (want) { try { res = await fetch(part.from, Object.assign({ headers: { Range: `bytes=0-${want - 1}` } }, opts)); } catch (e) { if (e && e.name === 'AbortError') throw e; } }
      if (!res) res = await fetch(part.from, opts);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      quiet();
      let size = 0;
      if (res.body && res.body.getReader) {
        const rd = res.body.getReader();
        for (;;) {
          const { done, value } = await rd.read(); if (done) break; quiet();
          const piece = want && size + value.length > want ? value.subarray(0, want - size) : value;
          parts.push(piece); size += piece.length; job.got += piece.length; tell();
          if (want && size >= want) { rd.cancel().catch(() => {}); break; }
        }
      } else { let b = await res.blob(); if (want && b.size > want) b = b.slice(0, want); parts.push(b); job.got += b.size; tell(); }
    } catch (e) { job.got = got0; tell(); throw e; }
    finally { clearTimeout(idle); }
    const blob = new Blob(parts, { type: res.headers.get('content-type') || 'audio/mpeg' });
    await cache.put(u, new Response(blob, { headers: { 'Content-Type': blob.type } }));
    return blob.size;
  }

  /* A whole surah can be one file of 100 MB and more, and mobile data drops. So what arrives is saved as it comes,
     in pieces of 4 MB (in the cache, beside the file: a reload keeps them), and a dropped or stalled connection
     carries on from there: by itself twice, then from the next tap on Keep offline. Once whole, the pieces become the file. */
  const PIECE = 4 << 20;
  const pieceKey = (u, at) => u + (u.includes('?') ? '&' : '?') + 'alif-piece=' + at;
  async function fetchResuming(cache, u, job, tell) {
    // what an earlier try saved: the pieces in a row from the first byte, of a file of the same length
    let saved = [], have = 0, total = 0;
    for (;;) {
      const key = pieceKey(u, have), r = await cache.match(key);
      if (!r) break;
      const t = Number(r.headers.get('X-Total')) || 0, size = (await r.blob()).size;
      if (!size || (saved.length && t !== total)) { await cache.delete(key); break; }
      saved.push(key); have += size; total = t;
    }
    const forget = async () => { for (const k of saved) await cache.delete(k); job.got -= have; saved = []; have = 0; total = 0; tell(); };
    job.got += have; tell();
    let type = 'audio/mpeg';
    const attempt = async () => {
      const ctl = window.AbortController ? new AbortController() : null;
      let idle = null;
      const quiet = () => { clearTimeout(idle); if (ctl) idle = setTimeout(() => ctl.abort(), 20000); };
      let buf = [], bufSize = 0;
      const save = async () => {
        if (!bufSize) return;
        const key = pieceKey(u, have);
        await cache.put(key, new Response(new Blob(buf), { headers: { 'Content-Type': 'application/octet-stream', 'X-Total': String(total) } }));
        saved.push(key); have += bufSize; buf = []; bufSize = 0;
      };
      quiet();
      try {
        const opts = { mode: 'cors', signal: ctl ? ctl.signal : undefined };
        const from = have;
        let res = await fetch(u, from ? Object.assign({ headers: { Range: `bytes=${from}-` } }, opts) : opts);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const range = /\/(\d+)\s*$/.exec(res.headers.get('content-range') || '');
        if (from && (res.status !== 206 || !range || (total && Number(range[1]) !== total))) {
          // the host sent the whole file after all, or the file changed: start again from its first byte
          if (res.status !== 206) { await forget(); } else { try { res.body && res.body.cancel(); } catch (e) { /* */ } await forget(); res = await fetch(u, opts); if (!res.ok) throw new Error('HTTP ' + res.status); }
        }
        if (!total) total = range ? Number(range[1]) : Number(res.headers.get('content-length')) || 0;
        type = res.headers.get('content-type') || type;
        quiet();
        if (res.body && res.body.getReader) {
          const rd = res.body.getReader();
          for (;;) {
            const { done, value } = await rd.read(); if (done) break; quiet();
            buf.push(value); bufSize += value.length; job.got += value.length; tell();
            if (bufSize >= PIECE) await save();
          }
        } else { const b = await res.blob(); buf.push(b); bufSize += b.size; job.got += b.size; tell(); }
        await save();
      } catch (e) {
        try { await save(); } catch (e2) { /* no room for it: the next try fetches it again */ }
        throw e;
      } finally { clearTimeout(idle); }
    };
    for (let tries = 0; ; tries++) {
      try { await attempt(); break; } catch (e) {
        const full = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));
        if (full || tries >= 2 || navigator.onLine === false) throw e;
        await new Promise(r => setTimeout(r, 2000));
      }
    }
    if (total && have !== total) { await forget(); throw new Error('The download came out the wrong size'); }
    const blobs = await Promise.all(saved.map(async k => (await cache.match(k)).blob()));
    const blob = new Blob(blobs, { type });
    await cache.put(u, new Response(blob, { headers: { 'Content-Type': type } }));
    for (const k of saved) await cache.delete(k);
    return blob.size;
  }
  async function keepNow(n, reciterId, job, tell) {
    if (!window.caches) throw new Error('This browser cannot keep files');
    const pl = await Q.offline.plan(n, reciterId);
    const { rid } = pl, key = rid + ':' + n;
    delete recMem[key];
    try { job.total = (await Q.offline.size(n, reciterId)).bytes; } catch (e) { job.total = 0; }
    tell();
    const cache = await caches.open(AUDIO_CACHE);
    // a file another kept surah already holds (the Bismillah) is not fetched or counted again
    const others = await Promise.all(Object.keys(kept()).filter(k => k !== key).map(k => { const [r, m] = k.split(':'); return readRec(Number(m), r); }));
    const shared = new Set(others.filter(Boolean).flatMap(x => x.urls));
    let bytes = 0;
    for (const u of pl.urls) {
      if (shared.has(u) && await cache.match(u)) continue;
      bytes += await fetchInto(cache, u, job, tell, pl.parts[u]);
    }
    const rec = { n, rid, at: Date.now(), verses: pl.verses, ch: pl.ch, basmala: pl.basmala, urls: pl.urls };
    await cache.put(recUrl(n, rid), new Response(JSON.stringify(rec), { headers: { 'Content-Type': 'application/json' } }));
    const all = kept(); all[key] = { at: rec.at, bytes }; Q.storage.set('alif.offline', all);
    delete recMem[key];   // looked up (as not kept) while the clips were gathered: read the record now
    await readRec(n, rid);
    if (pl.whole) {
      const wkey = reciterId + ':' + n;
      let got = null;
      for (const u of pl.whole) { try { got = [u, await fetchInto(cache, u, job, tell)]; break; } catch (e) { /* the next mirror */ } }
      if (!got) throw new Error('Could not download the whole-surah recording');
      await cache.put(recUrl(n, reciterId), new Response(JSON.stringify({ n, rid: reciterId, at: Date.now(), verses: {}, whole: got[0], urls: [got[0]] }), { headers: { 'Content-Type': 'application/json' } }));
      const a2 = kept(); a2[wkey] = { at: Date.now(), bytes: got[1] }; Q.storage.set('alif.offline', a2);
      delete recMem[wkey]; await readRec(n, reciterId);
      bytes += got[1];
    }
    Q.keepStorage();   // kept for offline: ask the browser to keep it
    // and the files the surah page needs that this browser may not have fetched yet (kept from Learn, page never opened)
    if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(reg => {
      const files = ['fonts/uthmanic-hafs.woff2', 'fonts/translit-marks-500.woff2', 'fonts/translit-marks-600.woff2', Q.asset('data/similar.json'), Q.asset(`data/quran/${n}.json`), Q.asset('audio/silence.mp3')]
        .concat([...new Set([reciterId, rid])].map(x => Q.asset(`data/timings/${x}-tail.json`)))
        .concat(Q.quran.lang() === 'pt' ? [Q.asset(`data/quran/pt/${n}.json`)] : []);
      if (reg.active) reg.active.postMessage({ cache: files.map(u => new URL(u, location.href).href) });
    }).catch(() => {});
    return bytes;
  }

  Q.offline = {
    // kept for this reciter: the verses, and for a whole-surah reciter his recording too ({ at, bytes } of both)
    isKept(n, reciterId) {
      const all = kept(), v = all[Q.verseReciter(reciterId) + ':' + n];
      const R = Q.RECITER[reciterId];
      if (!v || !(R && R.chapter)) return v || null;
      const w = all[reciterId + ':' + n];
      return w ? { at: w.at, bytes: v.bytes + w.bytes } : null;
    },
    /* kept, but no longer the way the surah is kept now (outdated, above): to be kept again */
    async outdated(n, reciterId) { const rid = Q.verseReciter(reciterId); return outdated(await readRec(n, rid), Q.RECITER[rid]); },
    /* what keeping a surah takes: the verses' clips, the files to fetch (with a mirror for a whole-surah file) */
    async plan(n, reciterId) {
      const rid = Q.verseReciter(reciterId);
      const doc = await Q.quran.load(n);
      const strip = c => ({ src: c.src, start: c.start, end: c.end, seg: c.seg });
      const verses = {}, urls = new Set();
      // with timings for the whole-surah recording, each verse is cut from it: one file, not that file plus
      // one per verse (the same recitation twice); without them, each verse's own file
      const ch = await chapterTimings(n, rid);
      if (ch) urls.add(ch.url);
      for (let v = 1; v <= doc.verses.length; v++) {
        if (ch && ch.v[v]) { verses[v] = { src: ch.url, start: ch.v[v].start, end: ch.v[v].end, seg: ch.v[v].seg }; continue; }
        const c = (await verseClips(n, v, rid))[0];
        if (!c) throw new Error('No recording for verse ' + v);
        verses[v] = strip(c); urls.add(c.src);
      }
      let basmala = null;
      const parts = {};
      if (n !== 1 && n !== 9) {
        const b0 = (await verseClips(1, 1, rid))[0];
        const ch1 = b0 && b0.end != null ? await chapterTimings(1, rid) : null;
        if (ch1 && ch1.url === b0.src) {
          // cut from the whole of Al-Fātiḥah: keep only its first seconds, under a name of its own
          // (so keeping Al-Fātiḥah itself later still fetches the whole file)
          const key = b0.src + (b0.src.includes('?') ? '&' : '?') + 'alif-part=bismillah';
          parts[key] = { from: b0.src, sec: b0.end + 1, dur: Math.max(...Object.values(ch1.v).map(x => x.end || 0)) };
          basmala = Object.assign(strip(b0), { src: key }); urls.add(key);
        } else if (b0) { basmala = strip(b0); urls.add(b0.src); }
      }
      // a reciter recorded as whole surahs only: Read plays his file (Memorize the verses above)
      const R = Q.RECITER[reciterId];
      const whole = R && R.chapter && reciterId !== rid ? R.chapter.map(x => x.replace('{n}', pad(n))) : null;
      return { n, rid, reciterId, verses, ch, basmala, urls: [...urls], whole, parts };
    },
    /* the download's size before it starts (from the servers' Content-Length; many small files: estimated). The files don't
       change, so it is remembered on the phone: asked once for each surah and reciter, not every time its page opens */
    async size(n, reciterId) {
      const pl = await Q.offline.plan(n, reciterId);
      // the files it fetches, as a short hash: a surah cut differently in a later version is measured again
      let sig = 5381; for (const ch of pl.urls.join(' ') + (pl.whole ? pl.whole[0] : '')) sig = (sig * 33 + ch.charCodeAt(0)) >>> 0;
      const sk = reciterId + ':' + n, had = (Q.storage.get('alif.sizes', {}) || {})[sk];
      if (had && had.sig === sig && had.bytes > 0) return { bytes: had.bytes, estimated: had.estimated };
      const sz = await measure(pl, n);
      if (sz.bytes > 0 && !sz.partial) { const all = Q.storage.get('alif.sizes', {}) || {}; all[sk] = { sig, bytes: sz.bytes, estimated: sz.estimated }; Q.storage.set('alif.sizes', all); }
      return sz;
    },
    /* everything kept on this phone: [{ rid, n, bytes, at }], newest first */
    list() { return Object.entries(kept()).map(([k, e]) => { const [rid, n] = k.split(':'); return { rid, n: Number(n), bytes: e.bytes || 0, at: e.at || 0 }; }).sort((a, b) => b.at - a.at); },
    /* a download on its way: { got, total } in bytes, and who is watching it */
    job(n, reciterId) { return jobs[reciterId + ':' + n] || null; },
    keep(n, reciterId, onProgress) {
      const jk = reciterId + ':' + n;
      // already downloading (the page was left and opened again, or the other button): the same download
      if (jobs[jk]) { if (onProgress) jobs[jk].watch.add(onProgress); return jobs[jk].promise; }
      const job = jobs[jk] = { got: 0, total: 0, watch: new Set(onProgress ? [onProgress] : []) };
      const tell = () => job.watch.forEach(fn => { try { fn(job.got, job.total); } catch (e) { /* a page gone */ } });
      job.promise = keepNow(n, reciterId, job, tell).finally(() => { delete jobs[jk]; });
      return job.promise;
    },
    async drop(n, reciterId) {
      const R = Q.RECITER[reciterId];
      if (R && R.chapter && Q.verseReciter(reciterId) !== reciterId) await Q.offline.dropOne(n, reciterId);
      return Q.offline.dropOne(n, Q.verseReciter(reciterId));
    },
    /* files a download that did not finish left behind (no kept surah uses them): { urls, bytes } */
    async strays() {
      if (!window.caches || Object.keys(jobs).length) return { urls: [], bytes: 0 };   // one downloading now: its files are not strays
      const cache = await caches.open(AUDIO_CACHE);
      const all = Object.keys(kept());
      const recs = await Promise.all(all.map(k => { const [r, m] = k.split(':'); return readRec(Number(m), r); }));
      const inUse = new Set(recs.filter(Boolean).flatMap(x => x.urls).concat(all.map(k => { const [r, m] = k.split(':'); return recUrl(Number(m), r); })));
      const urls = (await cache.keys()).map(r => r.url).filter(u => !inUse.has(u));
      let bytes = 0;
      for (const u of urls) { try { bytes += (await (await cache.match(u)).blob()).size; } catch (e) { /* gone */ } }
      return { urls, bytes };
    },
    async dropStrays() {
      const { urls } = await Q.offline.strays();
      const cache = await caches.open(AUDIO_CACHE);
      for (const u of urls) { await cache.delete(u); if (blobs.has(u)) { URL.revokeObjectURL(blobs.get(u)); blobs.delete(u); } }
      return urls.length;
    },
    async dropOne(n, rid) {
      const key = rid + ':' + n;
      const rec = await readRec(n, rid);
      const all = kept(); delete all[key]; Q.storage.set('alif.offline', all);
      recMem[key] = null;
      if (!window.caches) return;
      const cache = await caches.open(AUDIO_CACHE);
      // a file another kept surah still uses (the Bismillah) stays
      const others = await Promise.all(Object.keys(all).map(k => { const [r, m] = k.split(':'); return readRec(Number(m), r); }));
      const inUse = new Set(others.filter(Boolean).flatMap(x => x.urls));
      for (const u of (rec && rec.urls) || []) {
        if (inUse.has(u)) continue;
        await cache.delete(u);
        if (blobs.has(u)) { URL.revokeObjectURL(blobs.get(u)); blobs.delete(u); }
      }
      await cache.delete(recUrl(n, rid));
    },
  };

  /* the Keep offline control, the same on Learn and on the surah page: kept (✓, with Remove), downloading
     (MB so far of the total, also when you come back to the page), or the button with the size it will take */
  const mbText = Q.mbText = b => (b / 1048576 < 10 ? (b / 1048576).toFixed(1) : String(Math.round(b / 1048576)));
  Q.offlineControl = function (n, reciterId, opts = {}) {
    const h = Q.h;
    const box = h('span', { class: 'offline-control' });
    let again = false;   // keeping an outdated copy again
    const busy = (got, total) => `${again ? 'Updating' : 'Downloading'} ${mbText(got)}${total && got <= total ? ' of ' + mbText(total) : ''} MB…`;   // an estimate passed: no "of"
    const follow = () => {
      const btn = h('button', { class: opts.btnClass || 'btn sm', type: 'button', disabled: true }, busy(0, 0));
      box.replaceChildren(btn);
      let size = 0;
      Q.offline.keep(n, reciterId, (got, total) => { size = total || size; if (btn.isConnected) btn.textContent = busy(got, total); })
        .then(async bytes => {
          if (again) { again = false; await Q.offline.dropStrays().catch(() => {}); Q.toast('Kept copy updated: each verse now starts and ends where he does'); }   // the old recording goes
          if (opts.onKept) opts.onKept(bytes); draw();
        })
        .catch(err => {
          const full = err && (err.name === 'QuotaExceededError' || /quota/i.test(err.message || ''));
          Q.toast(full ? `Not enough room on this phone for this surah${size ? ' (' + mbText(size) + ' MB)' : ''}. Remove surahs you kept in Setup, or free some space.`
            : navigator.onLine ? 'Could not download the recitation. Try again later.' : 'You are offline: connect to download it.', full ? { label: 'Setup', fn: () => Q.go('setup') } : undefined);
          again = false; draw();
        });
    };
    function draw() {
      const k = Q.offline.isKept(n, reciterId);
      if (k) {
        box.replaceChildren(h('span', { class: 'small' + (opts.remove ? '' : ' muted') }, `✓ ${opts.keptLabel || 'Kept offline'} · ${mbText(k.bytes)} MB`,
            Q.iosTab && Q.iosTab() ? ' · kept for good once Alif is on your Home Screen' : Q.installOffer && Q.persisted === false ? ' · kept for good once Alif is installed' : ''),
          opts.remove ? h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { await Q.offline.drop(n, reciterId); Q.toast('Removed from this device'); draw(); } }, 'Remove') : null);
        // kept the way it is no longer kept: online, kept again by itself (what you asked for, as it is meant to be)
        if (navigator.onLine && !Q.offline.job(n, reciterId)) Q.offline.outdated(n, reciterId).then(o => { if (o && box.isConnected && !Q.offline.job(n, reciterId)) { again = true; follow(); } }).catch(() => {});
        return;
      }
      if (Q.offline.job(n, reciterId)) { follow(); return; }
      const btn = h('button', { class: opts.btnClass || 'btn sm', type: 'button', title: 'Keep its recitation on this phone, to listen and memorize with no signal', onclick: follow }, opts.label || 'Keep offline');
      const other = Object.keys(kept()).map(k => k.split(':')).find(([r, m]) => Number(m) === n && r !== Q.verseReciter(reciterId) && r !== reciterId && Q.RECITER[r] && !Q.RECITER[r].chapter);
      box.replaceChildren(btn, other ? h('span', { class: 'small muted' }, `✓ kept with ${Q.RECITER[other[0]].label}, played when offline`) : null);
      // its size, before you tap (it may be a lot on mobile data)
      if (navigator.onLine) Q.offline.size(n, reciterId).then(sz => { if (sz.bytes && btn.isConnected && !btn.disabled) btn.textContent = `${opts.label || 'Keep offline'} · ${sz.estimated ? 'about ' : ''}${mbText(sz.bytes)} MB`; }).catch(() => {});
    }
    draw();
    return box;
  };

  Q.audio = {
    get el() { return audio; },
    setRate(r) { rate = r; els.forEach(a => { a.playbackRate = r; }); if (current) tick(); },
    stop,
    get playing() { return !!current && !audio.paused; },
    /* play one verse; onWord(index, progress 0–1 inside the word) fires as words are recited.
       opts: { flow: another verse follows straight on, next: [n, v] to load ahead } */
    async verse(n, v, reciterId, onWord, opts = {}) {
      reciterId = keptOther(n, Q.verseReciter(reciterId)) || reciterId;
      await warm(n, Q.verseReciter(reciterId));
      let clips = await verseClips(n, v, reciterId);
      // a part of a long verse: [first word, last word], cut by the word timings (clips without them are left out)
      if (opts.part) {
        const vd = docs[n] && docs[n].verses[v - 1];
        // the timings count words as Quran.com does: where it splits one of ours in two (41:47), go through the map
        const map = vd && vd.qmap;
        const a = map ? map.indexOf(opts.part[0]) : opts.part[0], b = map ? map.lastIndexOf(opts.part[1]) : opts.part[1];
        const cut = clips.map(c => {
          const sa = a >= 0 && c.seg && c.seg.find(x => x.w === a), sb = b >= 0 && c.seg && [...c.seg].reverse().find(x => x.w === b);
          if (!sa || !sb) return null;
          // a little air either side, but never into the word before or after; the verse's first or last word from
          // where the whole verse starts or to where it ends (the word times can cut its edge off: 2:197, 9:109)
          const ws = c.seg.map(x => x.w), first = a <= Math.min(...ws), last = b >= Math.max(...ws);
          const before = c.seg.filter(x => x.w === a - 1).pop(), after = c.seg.find(x => x.w === b + 1);
          const start = first ? (c.start || 0) : Math.max(c.start || 0, Math.max(sa.start - 60, before ? before.end : 0) / 1000);
          const end = last ? c.end : Math.min(sb.end + 150, after ? after.start - 40 : Infinity) / 1000;
          return Object.assign({}, c, { start, end });
        }).filter(Boolean);
        if (cut.length) { clips = cut; opts = Object.assign({}, opts, { flow: false, continuous: false, next: null }); }
      }
      const rid = Q.verseReciter(reciterId);
      let whole = false;
      // verses back to back (or carrying on from them): the whole-surah recording, so there is no gap
      if (opts.flow || opts.continuous) {
        const ch = await chapterTimings(n, rid);
        if (ch && ch.v[v]) {
          const est = docs[n] && docs[n].verses[v - 1] ? wordWeights(docs[n].verses[v - 1].words) : null;
          const clip = { src: ch.url, start: ch.v[v].start, end: ch.v[v].end, seg: ch.v[v].seg, est };
          const lastV = v === (docs[n] ? docs[n].verses.length : Math.max(...Object.keys(ch.v).map(Number)));
          if (lastV && ch.mq) clip.end = null;   // mp3quran's timings end the surah too soon: to the end of the recording
          // a verse before the last ends where the next begins: only his short breath (about 0.2 s) after his voice
          if (!lastV) clip.quiet = 0;
          clips.unshift(clip);
          whole = true;
        }
      }
      // the surah's last verse runs to the end of its recording, and recordings end in up to 16 s of quiet (as measured) after his last
      // sound, each its own (tools/tails.js): a second of it is played, and what was heard is told, for the breath after
      if (!opts.part && docs[n] && v === docs[n].verses.length) for (const c of clips) if (c.tail == null) c.tail = await endQuiet(rid, c.src, n);
      // a few verses split words differently from Quran.com's timings: map its word numbers to ours
      const map = docs[n] && docs[n].verses[v - 1] && docs[n].verses[v - 1].qmap;
      // word numbers from Quran.com's per-verse timings need the map; the whole-surah ones too when they come from Quran.com
      const p = play(clips, map && onWord ? (w, q) => onWord(w >= 0 && map[w] != null ? map[w] : w, q) : onWord, opts);
      if (opts.next && !whole) Q.audio.ahead(opts.next[0], opts.next[1], reciterId);   // one recording: nothing to load ahead
      return p;
    },
    /* has this verse word timings with this reciter (so a part of it can be played on its own)? */
    async wordTimed(n, v, reciterId) {
      try { const c = await verseClips(n, v, reciterId); return c.some(x => x.seg && x.seg.length > 1); } catch (e) { return false; }
    },
    /* the Bismillah (and any opening) at the start of the whole-surah recording; false if there is none */
    async intro(n, reciterId, onWord, opts = {}) {
      reciterId = keptOther(n, Q.verseReciter(reciterId)) || reciterId;
      await warm(n, Q.verseReciter(reciterId));
      const ch = await chapterTimings(n, Q.verseReciter(reciterId)).catch(() => null);
      if (!ch || !ch.intro || !ch.v[1]) return false;
      await play([{ src: ch.url, start: ch.intro[0], end: ch.v[1].start, est: wordWeights(Q.BASMALA.split(' ')) }], onWord, opts);
      return true;
    },
    /* fetch the whole-surah timings ahead, so pressing play starts at once */
    /* the verse's meaning read aloud, in the translation the page shows: English (Saheeh International, read by
       Ibrahim Walk, from EveryAyah) or Portuguese (Helmi Nasr, from QuranEnc). Streamed, never kept: no space used */
    meaningUrl(n, v, lang = 'en') {
      return lang === 'pt' ? `https://d.quranenc.com/data/audio/portuguese_nasr/${pad(n)}${pad(v)}.mp3`
        : `https://everyayah.com/data/English/Sahih_Intnl_Ibrahim_Walk_192kbps/${pad(n)}${pad(v)}.mp3`;
    },
    loadMeaning(n, v, lang) { preload([{ src: Q.audio.meaningUrl(n, v, lang), free: true }]); },
    meaning(n, v, opts = {}) {
      const p = play([{ src: Q.audio.meaningUrl(n, v, opts.lang), free: true }]);
      if (opts.next) Q.audio.ahead(opts.next[0], opts.next[1], opts.reciter);
      return p;
    },
    prepareFlow(n, reciterId) { return chapterTimings(n, Q.verseReciter(reciterId)).catch(() => null); },
    /* load a verse ahead, so it starts the moment the one playing ends */
    ahead(n, v, reciterId, continuous) {
      if (!docs[n] || v < 1 || v > docs[n].verses.length) return;
      (async () => {
        const ch = continuous ? await chapterTimings(n, Q.verseReciter(reciterId)) : null;
        preload(ch && ch.v[v] ? [{ src: ch.url }] : await verseClips(n, v, reciterId));
      })().catch(() => {});
    },
    /* the Bismillah before a surah: Al-Fātiḥah's first verse, with its word timings */
    async basmala(reciterId, onWord, opts = {}) {
      const r = Q.RECITER[Q.verseReciter(reciterId)] || Q.RECITER.husary;
      const est = wordWeights(Q.BASMALA.split(' '));
      const keptB = Object.values(recMem).find(x => x && x.rid === r.id && x.basmala) || (!navigator.onLine && Object.values(recMem).find(x => x && x.basmala));
      if (keptB && !navigator.onLine) { const p = play([Object.assign({}, keptB.basmala, { est })], onWord, opts); if (opts.next) Q.audio.ahead(opts.next[0], opts.next[1], reciterId, opts.continuous); return p; }
      const t = await timings(1, r.id);
      const clips = [];
      if (t && t[1] && t[1].url) clips.push({ src: t[1].url, start: t[1].start, end: t[1].end, seg: t[1].seg, est });
      if (r.everyayah) clips.push({ src: everyAyah(r, 1, 1), est });
      else { const ch = await chapterTimings(1, r.id); if (ch && ch.v[1]) clips.push({ src: ch.url, start: ch.v[1].start, end: ch.v[1].end, est }); }
      const p = play(clips, onWord, opts);
      if (opts.next) Q.audio.ahead(opts.next[0], opts.next[1], reciterId, opts.continuous);
      return p;
    },
    /* one word: Quran.com's own recording of that word (clearer than a cut from the verse);
       a cut from the reciter's verse only if that recording is missing. No highlight sweep. */
    word(n, v, w, reciterId) {
      const map = docs[n] && docs[n].verses[v - 1] && docs[n].verses[v - 1].qmap;
      return Q.audio.wordAt(n, v, map ? Math.max(0, map.indexOf(w)) : w, reciterId);
    },
    /* words in a row as al-Ḥuṣarī reads them in the verse (how they join, the pause at a verse's end), cut from his
       recording by Quran.com's word timings: the slow, clear teaching voice, the same for every Iqra row.
       from and to: Quran.com's numbers of the first and last word, from 0 */
    async span(n, v, from, to) {
      const t = await timings(n, 'husary'), tv = t && t[v], seg = tv && tv.seg;
      const a = seg && seg.find(x => x.w === from), b = seg && seg.find(x => x.w === to);
      if (!a || !b || !tv.url) throw new Error('audio-unavailable');
      const before = seg.filter(x => x.w === from - 1).pop(), after = seg.find(x => x.w === to + 1);
      return play([{ src: tv.url, start: Math.max(0, a.start - 40, before ? before.end : 0) / 1000, end: Math.min(b.end + 60, after ? after.start - 20 : Infinity) / 1000 }]);
    },
    /* the same, by Quran.com's numbering of the verse's words from 0 (Practice's words carry it: no surah to load) */
    async wordAt(n, v, qw, reciterId) {
      const r = Q.RECITER[Q.verseReciter(reciterId)] || Q.RECITER.husary;
      const clips = [{ src: `https://audio.qurancdn.com/wbw/${pad(n)}_${pad(v)}_${pad(qw + 1)}.mp3` }];
      const t = await timings(n, r.id);
      const s = t && t[v] && t[v].seg && t[v].seg.find(x => x.w === qw);
      if (s && t[v].url) clips.push({ src: t[v].url, start: Math.max(0, s.start - 40) / 1000, end: (s.end + 60) / 1000 });
      // kept for offline: the word cut from the kept recording by its timings (no single-word files are kept: space)
      const rid = Q.verseReciter(reciterId), kr = keptOther(n, rid) || rid;
      const rec = await warm(n, kr), kv = rec && rec.verses && rec.verses[v];
      const ks = kv && kv.seg && kv.seg.find(x => x.w === qw);
      if (ks) {
        const before = kv.seg.filter(x => x.w === qw - 1).pop(), after = kv.seg.find(x => x.w === qw + 1);
        const kept = { src: kv.src, start: Math.max(0, ks.start - 40, before ? before.end : 0) / 1000, end: Math.min(ks.end + 60, after ? after.start - 20 : Infinity) / 1000 };
        if (navigator.onLine === false) clips.unshift(kept); else clips.push(kept);
      } else if (rec && navigator.onLine === false) {
        // the verses are kept, but this reciter has no word timings to cut a single word from
        const e = new Error('word-needs-connection'); e.code = 'word-offline'; throw e;
      }
      return play(clips);
    },
    /* a whole surah from one file (reciters without verse-by-verse audio); from = seconds to start at */
    async surah(n, reciterId, from = 0) {
      const r = Q.RECITER[reciterId];
      const rec = await warm(n, reciterId);
      // offline and his recording not kept: another reciter's whole-surah recording kept on the phone
      const alt = !rec && keptOther(n, reciterId);
      const altRec = alt && await warm(n, alt);
      if (altRec && altRec.ch) return play([{ src: altRec.ch.url, start: 0, tail: await endQuiet(alt, altRec.ch.url, n) }]);
      const files = ((r && r.chapter) || []).map(u => u.replace('{n}', pad(n)));
      if (rec && rec.whole) files.sort((a, b) => (b === rec.whole) - (a === rec.whole));   // the kept mirror first
      return play(await Promise.all(files.map(async src => ({ src, start: from, tail: await endQuiet(reciterId, src, n) }))));   // his quiet after the end: as a verse's
    },
    position() { return { t: audio.currentTime || 0, d: isFinite(audio.duration) ? audio.duration : 0 }; },
    lastDuration() { return lastClip || (isFinite(audio.duration) ? audio.duration : 0); },
    /* the quiet (ms) heard at the end of what just played, or null if not known */
    lastQuiet() { return lastQuiet; },
    /* while verses play one after another (a surah on repeat, Memorize's rounds): a silent recording runs underneath
       on a loop. With the screen locked, a phone keeps a page alive while it plays sound; between two short verse
       files, and in the pauses for you to repeat, nothing played, so the page could be put to sleep (or its timers
       slowed to once a minute) and the next verse never started. The recording is not digital silence: the browser
       counts a page as playing sound only above about -72 dB, so it is a 30 Hz hum at -57 dB, far below hearing
       (phone speakers can't make 30 Hz; earbuds at full volume, about 45 dB SPL against a threshold near 60). */
    keepAlive(on) {
      clearTimeout(keeperOff);
      keeping = !!on;
      if (on) {
        if (!keeper) {
          keeper = new Audio(Q.asset('audio/silence.mp3')); keeper.loop = true; keeper.preload = 'auto';
          // the phone pausing it in a breath or a pause to repeat (nothing else playing): Pause; giving it back: Play
          keeper.addEventListener('pause', () => { if (keeper.ownPause) { keeper.ownPause = false; return; } if (keeping) tookAway(); });
          keeper.addEventListener('play', () => { if (!keeping) { hush(keeper); gaveBack(); } });
        }
        if (keeper.paused) keeper.play().catch(() => { /* not allowed yet: the recitation itself still plays */ });
      // not at once: "My surahs" moves on to the next surah's page, which starts it again
      } else if (keeper && !keeper.paused) keeperOff = setTimeout(() => hush(keeper), 1500);
    },
  };
  let keeper = null, keeperOff = null, keeping = false;

  /* cancellable pause, e.g. "your turn to repeat" */
  Q.wait = function (ms, token) {   // the pauses to repeat aloud: practice time too
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { practised(ms); resolve(); }, ms);
      if (token) token.onCancel = () => { clearTimeout(t); reject(new Error('stopped')); };
    });
  };
})(window.Q = window.Q || {});
