/* Alif — words for reading practice: real words from the Quran, graded like the Iqra books.
   data/words.json is built by tools/build_words.py. Each word is read on its own, every vowel as
   written (كَتَبَ → kataba), the way the Iqra books are read before the lessons on stopping.

   Q.words.load()            → the word list (cached)
   Q.words.pool(opts)        → words for a level, a length and your selected letters
   Q.words.read(ar)          → { text, chunks: [{ text, letter }] } in the current spelling
   Q.words.check(ar, typed)  → is a typed reading right? Lenient about spelling, strict about letters and vowels
   Q.words.options(w, list)  → four readings to pick from: the right one and near misses */
(function (Q) {
  'use strict';

  Q.WORD_LEVELS = [
    { n: 2, label: 'Iqra 2', sub: 'fatḥa only', ex: 'كَتَبَ', desc: 'Joined letters with fatḥa, and the long ā of alif.' },
    { n: 3, label: 'Iqra 3', sub: 'all vowels', ex: 'يَقُولُ', desc: 'Kasra and ḍamma too, with long ī and ū.' },
    { n: 4, label: 'Iqra 4', sub: 'tanwīn, sukūn', ex: 'لَكُمۡ', desc: 'Tanwīn (an, in, un) and sukūn.' },
    { n: 5, label: 'Iqra 5', sub: 'shadda, al-', ex: 'ٱلرَّحِيمِ', desc: 'Shadda, al- before moon and sun letters, and the name Allah.' },
    { n: 6, label: 'Iqra 6', sub: 'any word', ex: 'ءَامَنُواْ', desc: 'Any word, as written in the mushaf.' },
  ];
  Q.WORD_LENGTHS = [['2-3', '2–3'], ['3-4', '3–4'], ['4-5', '4–5'], ['5-6', '5–6']];

  // the practice letter each written character belongs to (for your letter selection and stats)
  const LETTER = {
    'ا': 'alif', 'أ': 'alif', 'إ': 'alif', 'ٱ': 'alif', 'آ': 'alif',
    'ب': 'baa', 'ت': 'taa', 'ة': 'taa', 'ث': 'thaa', 'ج': 'jeem', 'ح': 'Haa', 'خ': 'khaa', 'د': 'daal',
    'ذ': 'dhaal', 'ر': 'raa', 'ز': 'zaay', 'س': 'seen', 'ش': 'sheen', 'ص': 'Saad', 'ض': 'Daad', 'ط': 'Taa',
    'ظ': 'Zaa', 'ع': 'ayn', 'غ': 'ghayn', 'ف': 'faa', 'ق': 'qaaf', 'ك': 'kaaf', 'ل': 'laam', 'م': 'meem',
    'ن': 'noon', 'ه': 'haa', 'و': 'waaw', 'ي': 'yaa', 'ى': 'yaa', 'ء': 'hamza', 'ؤ': 'hamza', 'ئ': 'hamza',
  };
  const isMark = ch => /[ً-ٰٟۖ-ۭ]/.test(ch);

  let list = null, loading = null;
  async function load() {
    if (list) return list;
    if (!loading) {
      loading = fetch(Q.asset('data/words.json')).then(r => { if (!r.ok) throw new Error('Could not load the word list'); return r.json(); })
        .then(json => {
          list = json.words.map(([ar, lv, ref, f, m]) => {
            const ids = [...ar].filter(ch => !isMark(ch) && LETTER[ch]).map(ch => LETTER[ch]);
            return { ar, lv, ref, f, m, n: ids.length, ids: new Set(ids) };
          });
          return list;
        }).catch(e => { loading = null; throw e; });
    }
    return loading;
  }

  /* a word as practice uses it: the one in the list (with its meaning and verse), or made from the Arabic alone */
  function wordOf(ar) {
    const hit = list && list.find(w => w.ar === ar);
    if (hit) return hit;
    const ids = [...ar].filter(ch => !isMark(ch) && LETTER[ch]).map(ch => LETTER[ch]);
    return { ar, lv: 6, ref: '', f: 0, m: '', n: ids.length, ids: new Set(ids) };
  }

  /* level: words up to this level, most of them from the level itself · len: '3-4' · allowed: Set of letter ids */
  function pool({ level = 3, len = '3-4', allowed = null } = {}) {
    if (!list) return [];
    const [lo, hi] = String(len).split('-').map(Number);
    return list.filter(w => w.lv <= level && w.n >= lo && w.n <= (hi || lo) && (!allowed || [...w.ids].every(id => allowed.has(id))));
  }

  /* ---------- reading ---------- */
  function letterOf(word, tok) {
    if (tok.c === 'taM') return 'taa';
    const U = Q.wordUnits(word);
    const b = tok.u != null && U[tok.u] ? U[tok.u].b : null;
    if (b && LETTER[b]) return LETTER[b];
    if (!tok.c) return 'alif';
    return Q.L[tok.c] ? tok.c : 'hamza';
  }
  /* sounds grouped the way you say them: a closed syllable keeps its last consonant (ḥam-du),
     and the helping vowel of al- goes with the l (al-) */
  function read(ar, scheme) {
    const sc = scheme || (Q.SCHEME === 'en' ? 'en' : 'pt');
    const r = Q.wordReading(ar, sc);
    const chunks = [];
    let helper = '';
    r.tokens.forEach((t, i) => {
      const text = r.parts[i];
      if (t.helper) { helper += text; return; }
      if (!t.v && chunks.length && !helper) { const c = chunks[chunks.length - 1]; c.text += text; c.toks.push(i); return; }
      chunks.push({ text: helper + text, toks: [i], letter: letterOf(ar, t), vowel: t.tan ? t.v + 'n' : t.v || null });
      helper = '';
    });
    if (helper && chunks.length) chunks[chunks.length - 1].text += helper;
    return { text: r.text, chunks, tokens: r.tokens };
  }

  /* ---------- checking a typed reading ----------
     Lenient: ḥ = h, ṣ = s, ā = a, doubled or single letters, ʿ and ' optional, Portuguese or English
     spelling. Strict about which letter and which vowel. */
  const CONS = {
    baa: ['b'], taa: ['t'], thaa: ['th'], jeem: ['j', 'dj', 'g'], Haa: ['h', '7'], khaa: ['kh', 'rh', 'x', '5'],
    daal: ['d'], dhaal: ['dh', 'th'], raa: ['r'], zaay: ['z'], seen: ['s'], sheen: ['sh', 'ch'], Saad: ['s', '9'],
    Daad: ['d', 'dh'], Taa: ['t', '6'], Zaa: ['z', 'dh', 'th'], ayn: [''], ghayn: ['gh', 'g'], faa: ['f', 'ph'],
    qaaf: ['q'], kaaf: ['k', 'c'], laam: ['l'], meem: ['m'], noon: ['n'], haa: ['h'], waaw: ['w', 'u'],
    yaa: ['y', 'i'], taM: ['t', 'h'], hamza: [''],
  };
  // the spelling you are expected to use, when spelling matters (the rest are accepted, with a note)
  const CONS_STRICT = { jeem: ['j', 'dj'], Haa: ['h'], khaa: ['kh', 'rh', 'x'], Saad: ['s'], Taa: ['t'], ghayn: ['gh'], qaaf: ['q'], kaaf: ['k'], faa: ['f'], taM: ['t'] };
  // in Portuguese x is the sound of ش (xícara, peixe), so there x means sh, not kh (Setup teaches ش as "cha")
  const CONS_PT = Object.assign({}, CONS, { khaa: CONS.khaa.filter(x => x !== 'x'), sheen: [...CONS.sheen, 'x'] });
  const CONS_STRICT_PT = Object.assign({}, CONS_STRICT, { khaa: CONS_STRICT.khaa.filter(x => x !== 'x') });
  const HEAVY = new Set(['khaa', 'Saad', 'Daad', 'Taa', 'Zaa', 'ghayn', 'qaaf', 'raa']);
  const alt = arr => arr.length === 1 ? arr[0] : '(?:' + arr.join('|') + ')';

  /* strict: true for everything, or { cons, len, dbl } to be strict on spelling, vowel length, doubled letters */
  function tokRe(t, strict, dropVowel) {
    const S = typeof strict === 'object' ? strict : { cons: strict, len: strict, dbl: strict };
    let re = '';
    if (t.c) {
      const pt = Q.SCHEME === 'pt';
      const c = alt((S.cons && (pt ? CONS_STRICT_PT : CONS_STRICT)[t.c]) || (pt ? CONS_PT : CONS)[t.c] || ['']);
      if (t.sun && !S.cons) re += 'l?';
      re += t.dbl ? (S.dbl ? c + c : c + c + '?') : c;
    }
    if (t.v && !dropVowel) {
      const heavy = t.c && HEAVY.has(t.c);
      const A = heavy ? '[ao]' : 'a';
      if (t.tan) re += { a: A, i: '[ie]', u: '[uo]' }[t.v] + 'n';
      else if (t.helper && !t.long) re += { a: '[ae]', i: '[ie]', u: '[uo]' }[t.v];   // a long one (ٱئۡتُونِي → ītūnī) is checked as a long vowel
      else if (S.len) re += t.long ? { a: heavy ? '(?:aa|oo)' : 'aa', i: '(?:ii|ee|iy)', u: '(?:uu|oo|ou|uw)' }[t.v] : { a: A, i: '[ie]', u: '[uo]' }[t.v];
      else re += { a: heavy ? '[ao]{1,2}' : 'a{1,2}', i: '[ie]{1,2}y?', u: '[uo]{1,2}w?' }[t.v];
    }
    return re;
  }
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[āáâ]/g, 'aa').replace(/[īíî]/g, 'ii').replace(/[ūúû]/g, 'uu').replace(/[óô]/g, 'oo')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[ʿʾ'’‘`´"\-\s.,·_23]/g, '');
  }
  /* opts.length: long and short vowels must be right (the Iqra books treat a wrong length as a real mistake) */
  function check(ar, typed, opts = {}) {
    const r = read(ar);
    const t = norm(typed);
    if (!t) return { ok: false, empty: true, reading: r };
    const T = r.tokens;
    // ʿain next to a hamza (or on the alphabet pages): "a" would be read as alif, so its mark is needed (ʿ, ' or 3)
    const ayns = (ar.match(/ع/g) || []).length;
    if (ayns && (opts.ayn || /[أإءؤئآ]/.test(ar)) && (String(typed).match(/[ʿʾ'’‘`3]/g) || []).length < ayns) {
      const at = r.chunks.findIndex(c => c.letter === 'ayn');
      return { ok: false, ayn: true, at: Math.max(0, at), reading: r };
    }
    const build = (strict, upto = T.length, dropLast = false) => T.slice(0, upto).map((tok, i) => tokRe(tok, strict, dropLast && i === T.length - 1)).join('');
    if (new RegExp('^' + build(true) + '$').test(t)) return { ok: true, exact: true, reading: r };
    if (new RegExp('^' + build(false) + '$').test(t)) {
      // opts.doubled: where shadda is taught (Iqra 5, word level 5 on), a doubled letter typed once is a mistake
      if (opts.doubled && T.some(x => x.dbl) && !new RegExp('^' + build({ cons: false, len: false, dbl: true }) + '$').test(t)) {
        let at = 0;
        for (let k = 1; k <= r.chunks.length; k++) {
          const upto = Math.max(...r.chunks[k - 1].toks) + 1;
          if (new RegExp('^' + build({ cons: false, len: false, dbl: true }, upto)).test(t)) at = k; else break;
        }
        return { ok: false, doubled: true, at: Math.min(at, r.chunks.length - 1), reading: r };
      }
      if (opts.length && !new RegExp('^' + build({ cons: false, len: true, dbl: false }) + '$').test(t)) {
        // which group of sounds has the wrong length: the first one that cannot be right with the rest read loosely
        // (a prefix test alone would pass "qiba" in "qibaala" and point past the slip)
        const lenRe = { cons: false, len: true, dbl: false };
        let at = 0;
        for (let k = 1; k <= r.chunks.length; k++) {
          const upto = Math.max(...r.chunks[k - 1].toks) + 1;
          if (new RegExp('^' + build(lenRe, upto) + T.slice(upto).map(tok => tokRe(tok, false, false)).join('') + '$').test(t)) at = k; else break;
        }
        return { ok: false, length: true, at: Math.min(at, r.chunks.length - 1), reading: r };
      }
      return { ok: true, exact: false, reading: r };
    }
    const last = T[T.length - 1];
    if (last && last.v && !last.long && new RegExp('^' + build(false, T.length, true) + '$').test(t)) return { ok: false, noLastVowel: true, reading: r };
    // the first group of sounds that did not match
    let at = 0;
    for (let k = 1; k <= r.chunks.length; k++) {
      const upto = Math.max(...r.chunks[k - 1].toks) + 1;
      if (new RegExp('^' + build(false, upto)).test(t)) at = k; else break;
    }
    return { ok: false, at: Math.min(at, r.chunks.length - 1), reading: r };
  }

  /* ---------- multiple choice ---------- */
  const plain = str => String(str).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ʿʾ'’]/g, '').replace(/([aiu])\1/g, '$1').toLowerCase();
  const VOWEL = { a: 'َ', i: 'ِ', u: 'ُ' };
  /* the word with one letter changed to a look-alike, or one vowel changed */
  function nearMisses(ar, level, allowed) {
    const U = Q.wordUnits(ar);
    const out = [];
    const article = U[0] && U[0].b === 'ٱ' && U[1] && U[1].b === 'ل';
    const voiced = m => /[ً-ّٖۡٗٞ]/.test(m);   // carries its own vowel, sukūn or shadda
    U.forEach((u, i) => {
      const id = LETTER[u.b];
      // only letters you actually read with a mark: not the long-vowel letters, not al-, not silent ones
      if (!id || /[اأإٱآءؤئةى]/.test(u.b) || !voiced(u.m) || (article && i <= 2)) return;
      (Q.L[id].like || []).forEach(other => {
        if (!Q.L[other] || other === 'alif' || other === 'hamza' || (allowed && !allowed.has(other))) return;
        out.push({ ar: U.map((x, j) => (j === i ? Q.L[other].ch : x.b) + x.m).join(''), at: i, letter: id, said: other });
      });
      const beforeLong = U[i + 1] && /[اوي]/.test(U[i + 1].b) && !voiced(U[i + 1].m);
      if (level >= 3 && !beforeLong) {
        const v = Object.keys(VOWEL).find(k => u.m.includes(VOWEL[k]));
        if (v) Object.keys(VOWEL).filter(k => k !== v).forEach(k => out.push({ ar: U.map((x, j) => x.b + (j === i ? x.m.replace(VOWEL[v], VOWEL[k]) : x.m)).join(''), at: i, letter: id, vowel: v, saidVowel: k }));
      }
    });
    return out;
  }
  function options(word, from, level, allowed) {
    const right = read(word.ar).text;
    const seen = new Set([plain(right)]);
    const opts = [{ ar: word.ar, text: right, right: true }];
    const add = o => { if (opts.length >= 4) return; const text = read(o.ar).text; const k = plain(text); if (!text || seen.has(k)) return; seen.add(k); opts.push(Object.assign({}, o, { text })); };
    const misses = Q.shuffle(nearMisses(word.ar, level, allowed));
    // one changed letter first, then a changed vowel, then whatever is left
    const firstLetter = misses.find(m => m.said), firstVowel = misses.find(m => m.saidVowel);
    if (firstLetter) add(firstLetter);
    if (firstVowel) add(firstVowel);
    misses.forEach(add);
    Q.shuffle(from.filter(w => w !== word && Math.abs(w.n - word.n) <= 1)).slice(0, 30).forEach(w => add({ ar: w.ar, other: true }));
    return Q.shuffle(opts);
  }

  Q.words = { load, pool, read, check, options, norm, wordOf, LETTER, get list() { return list; } };
})(window.Q = window.Q || {});
