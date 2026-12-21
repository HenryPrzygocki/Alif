/* Alif — saved progress and the stats derived from it.
   Everything is stored in this browser (localStorage). Use Setup → Export to back it up. */
(function (Q) {
  'use strict';

  // The site was first called Huruf. The storage keys keep that name so saved progress carries over.
  const KEY = 'huruf.v1';
  const HIST_LEN = 12;      // how many recent attempts per letter feed "mastery"

  function fresh() {
    return {
      v: 1,
      createdAt: Date.now(),
      settings: { goal: 150, font: 'hafs', theme: 'system', ramadan: '', iqraBook: 1, iqraPage: '', translit: 'en' },
      practice: {
        mode: 'i-read', groups: Q.GROUPS.map(g => g.id), marks: ['a'], rowLen: 4, words: 2,
        rounds: 12, focusWeak: true, lookalikes: true, showKeys: false, showSetup: false, focus: 'all',
        wLevel: 0, wLen: '3-4',   // words: Iqra level (0 = follow your Iqra book) and letters per word
      },
      letters: {},     // id -> { n, w, last, hist }
      modes: {},       // mode -> { n, w }
      syl: {},         // "letter:vowel" -> [n, w]
      conf: {},        // "target>picked" -> count   (from Spot the letter)
      days: {},        // YYYY-MM-DD -> { n, w, ms, rounds, rMs, rUnits }
      sessions: [],    // { t, mode, n, w, ms }
      draft: '',
      quran: freshQuran(),
      iqra: { log: [] },   // pages read in Iqra mode: { b, p, n, w, at }
      gone: {},        // what was removed, and when ("v:112:1", "done:108", "fix:بَتَ", "mark:114:1:0"): so combining a
                       // backup from another device does not bring it back, unless it was added there again since
    };
  }
  function freshQuran() {
    return {
      list: [],        // surahs you are learning, most recent first
      v: {},           // "surah:verse" -> { s: stage 1-6, due: YYYY-MM-DD, n: reviews, miss: lapses, last }
      prefs: { text: 'translit', meaning: false, trans: true, reciter: 'husary', verseReciter: 'husary', speed: 1, repeat: 1, gap: false, hearMeaning: false, loop: false, basmala: true, transLang: 'en', remind: false, arK: 1, trK: 1, tajweed: false, readRange: 'all',
        reps: 3, join: 'prev' },   // memorize: times to listen and repeat, join with the 2 verses before or all
      marks: {},       // "surah:verse" -> { word index: Arabic }: words marked in a verse not begun yet (its slip once begun)
      saved: {},       // "surah:verse" -> { at, note, noteAt }: verses kept to come back to (one from a khuṭbah, the teacher's)
      markAt: {},      // "surah:verse:word" -> when it was marked (for combining with another device)
      done: {},        // surah -> { at } when you said "I've memorized this surah"
      last: null,      // { n, tab, verse }
    };
  }
  // days until the next review, by stage
  const INTERVALS = [0, 1, 3, 7, 14, 30, 60];

  // a damaged or hand-edited save must not stop the app: a part of the wrong shape becomes an empty one
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const objOr = x => (isObj(x) ? x : {});
  function merge(base, saved) {
    saved = objOr(saved);
    const f = fresh();
    const out = Object.assign(base, saved);
    Object.keys(f).forEach(k => { if (isObj(f[k]) && !isObj(out[k])) out[k] = f[k]; else if (Array.isArray(f[k]) && !Array.isArray(out[k])) out[k] = f[k]; });
    out.settings = Object.assign(fresh().settings, saved.settings || {});
    out.practice = Object.assign(fresh().practice, saved.practice || {});
    // and so does a single entry of the wrong shape inside the tallies (a day of null, a session of null)
    ['letters', 'modes', 'days'].forEach(k => Object.keys(out[k]).forEach(id => { if (!isObj(out[k][id])) delete out[k][id]; }));
    ['syl'].forEach(k => Object.keys(out[k]).forEach(id => { if (!Array.isArray(out[k][id])) delete out[k][id]; }));
    Object.keys(out.conf).forEach(id => { if (typeof out.conf[id] !== 'number') delete out.conf[id]; });
    out.sessions = out.sessions.filter(isObj).slice(-20);
    delete out.ml;   // per mode and letter: kept once, never read
    // keyboard keys in answers ("ʿAyn · g") read like sounds to a beginner: off once for everyone, on again in Settings
    if (/^i-/.test(out.practice.mode) && out.settings.iqraBook === 0) out.practice.mode = 'sounds';   // no Iqra book: letters
    if (!out.practice.keysOff1) { out.practice.showKeys = false; out.practice.keysOff1 = true; }
    const q = objOr(saved.quran);
    out.quran = Object.assign(freshQuran(), q);
    out.quran.prefs = Object.assign(freshQuran().prefs, objOr(q.prefs));
    out.quran.v = objOr(out.quran.v);
    Object.keys(out.quran.v).forEach(k => { if (!isObj(out.quran.v[k])) delete out.quran.v[k]; else if ('slip' in out.quran.v[k] && !isObj(out.quran.v[k].slip)) delete out.quran.v[k].slip; });
    out.quran.marks = objOr(out.quran.marks);
    out.quran.saved = objOr(out.quran.saved);
    Object.keys(out.quran.saved).forEach(k => { const e = out.quran.saved[k];
      if (!isObj(e) || !/^\d+:\d+$/.test(k)) delete out.quran.saved[k]; else { e.at = +e.at || 0; e.note = typeof e.note === 'string' ? e.note : ''; e.noteAt = +e.noteAt || 0; } });
    ['gone'].forEach(k => { out[k] = objOr(out[k]); Object.keys(out[k]).forEach(x => { if (typeof out[k][x] !== 'number') delete out[k][x]; }); });
    out.quran.markAt = objOr(out.quran.markAt); Object.keys(out.quran.markAt).forEach(x => { if (typeof out.quran.markAt[x] !== 'number') delete out.quran.markAt[x]; });
    Object.keys(out.quran.marks).forEach(k => { if (!isObj(out.quran.marks[k]) || !Object.keys(out.quran.marks[k]).length) delete out.quran.marks[k]; });
    // a verse with a record keeps its marks on it (a tab still on an older version may have begun a verse marked here)
    Object.keys(out.quran.marks).forEach(k => { const r = out.quran.v[k]; if (!r) return; r.slip = Object.assign({}, out.quran.marks[k], isObj(r.slip) ? r.slip : null); r.slipOk = 0; r.slipDay = r.slipDay || Q.dayKey(); delete out.quran.marks[k]; });
    if (!Array.isArray(out.quran.list)) out.quran.list = [];
    if (q.prefs && q.prefs.mushafScale && q.prefs.arK == null) out.quran.prefs.arK = q.prefs.mushafScale;
    if (out.quran.prefs.text === 'both') out.quran.prefs.text = 'translit';
    // a link once set the saved "Verses" choice to its own range (review 136); that choice lives for the visit now, so a
    // save left on it goes back to the verses you chose, on surahs that have some (the others play whole, as before)
    if (out.quran.prefs.readRange === 'link') out.quran.prefs.readRange = 'pick';
    delete out.quran.prefs.guideSeen;   // no longer used: the guide always starts folded
    // revision reminders are opt-in now: turn them off once for data saved before
    if (!out.quran.prefs.remindOptIn) { out.quran.prefs.remind = false; out.quran.prefs.remindOptIn = true; }
    out.quran.done = Object.assign({}, objOr(q.done));
    // the pages you have read, one entry each, kept apart from the log (which keeps only the last 300 readings):
    // "book:page" -> { n: times read, fluent: once with no mistakes, at }; built from the log the first time
    const si = objOr(saved.iqra), fullLog = (Array.isArray(si.log) ? si.log : []).filter(isObj);
    const pages = Object.assign({}, objOr(si.pages));
    if (!isObj(si.pages)) fullLog.forEach(x => { const k = x.b + ':' + x.p, e = pages[k] || (pages[k] = { n: 0, fluent: false, at: 0 }); e.n++; e.fluent = e.fluent || !x.w; e.at = Math.max(e.at, x.at || 0); });
    // words missed on Iqra pages, to practise until read right twice in a row: ar -> { t: reading, ok: right in a row }
    const fix = Object.assign({}, objOr(si.fix));
    if (!isObj(si.fix)) fullLog.forEach(x => (Array.isArray(x.miss) ? x.miss : []).filter(Array.isArray).forEach(([ar, t]) => { if (ar && !/\s/.test(ar)) fix[ar] = { t, ok: 0 }; }));
    [pages, fix].forEach(m => Object.keys(m).forEach(k => { if (!isObj(m[k])) delete m[k]; }));
    out.iqra = { log: fullLog.slice(-300), pages, fix };
    // before line-by-line memorizing, a verse only counted after two spaced reviews; count what you already learned
    if (!out.quran.memV1) { Object.values(out.quran.v).forEach(r => { if (!r.mem) r.mem = r.last || Date.now(); }); out.quran.memV1 = true; }
    // versions of Nov 7 – Dec 13 saved a verse missed in a test before it was learned as half-learned (no mem, low stage):
    // counted on some pages and not others, and skipped by Learn's Continue. It was never learned: back to not started
    if (!out.quran.memV2) { Object.keys(out.quran.v).forEach(k => { const r = out.quran.v[k]; if (!r.mem && !(r.s >= 3)) delete out.quran.v[k]; }); out.quran.memV2 = true; }
    return out;
  }

  let S;
  // read here, not with Q.storage.get, which would turn a damaged save into {} and let the next save write over it
  try { let text = null; try { text = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ } S = merge(fresh(), (text ? JSON.parse(text) : {}) || {}); }
  catch (e) {
    // a save this version cannot read: start fresh, but keep it aside (not lost) under a spare key
    try { localStorage.setItem(KEY + '.unread', localStorage.getItem(KEY) || ''); } catch (e2) { /* full */ }
    S = merge(fresh(), {});
    setTimeout(() => { if (Q.toast) Q.toast('Your saved progress could not be read. It is kept aside; a backup can be restored in Setup.'); }, 1200);
  }
  let saveTimer = null;
  // another tab may save too (on a phone, each link opened from a chat is a new tab): keep in step with it
  const raw = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  let lastRaw = raw();     // what was stored when this tab last read or wrote it
  let dirty = false;       // changes here not yet written
  let warned = false;
  const listeners = new Set();

  const store = Q.store = {
    get state() { return S; },
    save(now) {
      clearTimeout(saveTimer);
      dirty = true;
      const put = () => {
        if (Q.storage.set(KEY, S)) { warned = false; dirty = false; lastRaw = raw(); return; }
        // nothing could make room (private browsing, or storage switched off): say so once
        if (!warned && Q.toast) { warned = true; Q.toast('Could not save your progress on this device. Download a backup in Setup.'); }
      };
      if (now) put();
      else saveTimer = setTimeout(put, 150);
      listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setSetting(k, v) { S.settings[k] = v; store.save(); },
    setPractice(k, v) { S.practice[k] = v; store.save(); },

    /* ---------- recording ---------- */
    _day() {
      const k = Q.dayKey();
      return S.days[k] || (S.days[k] = { n: 0, w: 0, ms: 0, rounds: 0, rMs: 0, rUnits: 0 });
    },
    _letter(id, wrong) {
      const r = S.letters[id] || (S.letters[id] = { n: 0, w: 0, last: 0, hist: '' });
      r.n++; if (wrong) r.w++;
      r.last = Date.now();
      r.hist = (r.hist + (wrong ? '0' : '1')).slice(-HIST_LEN);
    },
    _bump(map, key, wrong) {
      const r = map[key] || (map[key] = [0, 0]);
      r[0]++; if (wrong) r[1]++;
    },

    /* One row read aloud and self-checked.
       units: [{ letter, vowel?, wrong }] · revealMs: time until reveal · activeMs: whole round */
    recordRound({ mode, units, revealMs, activeMs }) {
      const d = store._day();
      units.forEach(u => {
        store._letter(u.letter, u.wrong);
        if (u.wrong && u.said && u.said !== u.letter) S.conf[u.letter + '>' + u.said] = (S.conf[u.letter + '>' + u.said] || 0) + 1;
        if (u.vowel) store._bump(S.syl, u.letter + ':' + u.vowel, u.wrong);
        d.n++; if (u.wrong) d.w++;
      });
      const m = S.modes[mode] || (S.modes[mode] = { n: 0, w: 0 });
      m.n += units.length; m.w += units.filter(u => u.wrong).length;
      d.rounds++;
      d.ms += Math.min(activeMs || 0, 90000);
      if (revealMs && revealMs < 60000) { d.rMs += revealMs; d.rUnits += units.length; }
      store.save();
    },

    /* One quiz question checked by the site.
       A wrong vowel on the right letter counts against the syllable, not the letter. */
    recordQuiz({ mode = 'quiz', target, picked, vowel, pickedVowel, ms }) {
      const letterWrong = target !== picked;
      const wrong = letterWrong || (vowel && vowel !== pickedVowel);
      const d = store._day();
      store._letter(target, letterWrong);
      if (vowel) store._bump(S.syl, target + ':' + vowel, wrong);
      const m = S.modes[mode] || (S.modes[mode] = { n: 0, w: 0 });
      m.n++; if (wrong) m.w++;
      d.n++; if (wrong) d.w++;
      d.rounds++;
      d.ms += Math.min(ms || 0, 60000);
      if (letterWrong) S.conf[target + '>' + picked] = (S.conf[target + '>' + picked] || 0) + 1;
      store.save();
      return wrong;
    },

    recordSession(sess) {
      if (!sess.n) return;
      S.sessions.push(Object.assign({ t: Date.now() }, sess));
      if (S.sessions.length > 20) S.sessions = S.sessions.slice(-20);   // Progress lists the last 8
      store.save();
    },

    /* ---------- derived stats ---------- */
    mastery(id) {
      const r = S.letters[id];
      if (!r || !r.n) return null;
      const ok = [...r.hist].filter(c => c === '1').length;
      const recent = (ok + 1) / (r.hist.length + 2);           // smoothed recent accuracy
      const confidence = Math.min(1, 0.5 + r.n / 16);          // new letters can't be "solid" yet
      return recent * confidence;
    },
    level(id) {
      const m = store.mastery(id);
      if (m == null) return 0;
      if (m < 0.45) return 1;
      if (m < 0.65) return 2;
      if (m < 0.8) return 3;
      if (m < 0.9) return 4;
      return 5;
    },
    LEVELS: ['New', 'Struggling', 'Shaky', 'Getting there', 'Good', 'Solid'],

    /* Higher weight = shown more often */
    weight(id) {
      const r = S.letters[id];
      const m = store.mastery(id);
      let w = 0.5 + 3 * (1 - (m == null ? 0.35 : m));
      if (!r || !r.n) w += 1.2;
      else w += Math.min(1.5, ((Date.now() - r.last) / 86400000) * 0.3);
      return w;
    },

    weakest(n = 5, minSeen = 3) {
      return Q.LETTERS
        .filter(l => (S.letters[l.id] || {}).n >= minSeen)
        .map(l => ({ l, m: store.mastery(l.id), r: S.letters[l.id] }))
        .sort((a, b) => a.m - b.m)
        .slice(0, n);
    },

    totals() {
      let n = 0, w = 0, ms = 0, rMs = 0, rUnits = 0, days = 0;
      for (const d of Object.values(S.days)) {
        n += d.n; w += d.w; ms += d.ms; rMs += d.rMs || 0; rUnits += d.rUnits || 0;
        if (d.n) days++;
      }
      return { n, w, ms, days, acc: n ? 1 - w / n : null, secPer: rUnits ? rMs / rUnits / 1000 : null };
    },

    today() {
      return S.days[Q.dayKey()] || { n: 0, w: 0, ms: 0, rounds: 0, rMs: 0, rUnits: 0 };
    },

    /* ---------- Quran memorization ---------- */
    qPrefs() { return S.quran.prefs; },
    setQPref(k, v) { S.quran.prefs[k] = v; store.save(); },
    qAdd(n) {
      S.quran.list = [n, ...S.quran.list.filter(x => x !== n)];
      store.save();
    },
    qSetLast(last) { S.quran.last = Object.assign({}, S.quran.last, last); store.save(); },
    /* where you were reading (separate from what you are memorizing) */
    qSetRead(n, v, pg) {
      const r = S.quran.read;
      if (r && r.n === n && r.v === v) return;
      S.quran.read = { n, v, at: Date.now() };
      if (pg) S.quran.read.pg = pg;   // the mushaf page, to say where you are
      store.save();
    },
    qVerse(key) { return S.quran.v[key] || null; },
    /* something removed, or added again (see gone) */
    _gone(k) { S.gone[k] = Date.now(); },
    _back(k) { delete S.gone[k]; },
    /* a verse begun (a record made for it): words marked before move onto it, and clear the way a slip does */
    _adopt(key, r) {
      store._back('v:' + key);
      const m = S.quran.marks[key];
      if (!m) return r;
      r.slip = Object.assign({}, m, r.slip);
      r.slipOk = 0; r.slipDay = Q.dayKey();
      delete S.quran.marks[key];
      return r;
    },
    /* a verse back to not begun: its marked words stay */
    _drop(key) {
      const r = S.quran.v[key];
      if (r && r.slip && Object.keys(r.slip).length) S.quran.marks[key] = r.slip;
      if (r) store._gone('v:' + key);
      delete S.quran.v[key];
    },
    /* Memorized means you learned it (line by line) or said so. Revision keeps it fresh;
       a slip in revision brings the verse back sooner but never takes "memorized" away. */
    qStatus(key) {
      const r = S.quran.v[key];
      if (!r) return 'new';
      return r.mem || r.s >= 3 ? 'memorized' : 'learning';
    },
    /* a verse finished in the Learn coach */
    qLearned(key) {
      const r = S.quran.v[key] || (S.quran.v[key] = store._adopt(key, { s: 1, due: Q.dayKey(Q.addDays(new Date(), 1)), n: 0, miss: 0, last: Date.now() }));
      if (!r.mem) { r.mem = Date.now(); store._day().q = (store._day().q || 0) + 1; }
      S.quran.list = [Number(key.split(':')[0]), ...S.quran.list.filter(x => x !== Number(key.split(':')[0]))];
      store.save();
    },
    /* "I've memorized this surah": every verse counts, first revision in a few days.
       Returns how things were before, so a mistaken tap can be undone exactly (qRestoreSurah). */
    qMemorizeSurah(n, count) {
      const before = { v: {}, done: S.quran.done[n] || null, list: S.quran.list.slice() };
      for (let v = 1; v <= count; v++) { const r = S.quran.v[n + ':' + v]; before.v[v] = r ? JSON.parse(JSON.stringify(r)) : null; }
      for (let v = 1; v <= count; v++) {
        const key = n + ':' + v;
        const r = S.quran.v[key] || (S.quran.v[key] = store._adopt(key, { s: 2, due: Q.dayKey(Q.addDays(new Date(), 3)), n: 0, miss: 0, last: Date.now() }));
        if (!r.mem) { r.mem = Date.now(); r.marked = true; }   // marked in one tap, not learned here
      }
      S.quran.done[n] = { at: Date.now() }; store._back('done:' + n);
      S.quran.list = [n, ...S.quran.list.filter(x => x !== n)];
      store.save();
      return before;
    },
    qRestoreSurah(n, count, before) {
      for (let v = 1; v <= count; v++) { if (before.v[v]) S.quran.v[n + ':' + v] = before.v[v]; else store._drop(n + ':' + v); }
      if (before.done) { S.quran.done[n] = before.done; store._back('done:' + n); } else if (S.quran.done[n]) { delete S.quran.done[n]; store._gone('done:' + n); }
      S.quran.list = before.list;
      store.save();
    },
    /* take a surah off your memorized list: its verses go back to not started */
    qUnmemorizeSurah(n, count) {
      // verses you learned line by line stay; the ones only marked in one tap go back to not started
      for (let v = 1; v <= count; v++) { const r = S.quran.v[n + ':' + v]; if (r && (r.marked || !Object.keys(r).length || r.n === 0 && !r.miss && r.s === 2)) store._drop(n + ':' + v); }
      if (S.quran.done[n]) { delete S.quran.done[n]; store._gone('done:' + n); }
      store.save();
    },
    qDone(n) { return S.quran.done[n] || null; },
    remindOn() { return S.quran.prefs.remind === true; },
    /* your pace on a surah: verses learned here (not ticked in one tap) on 2 or more days -> { perWeek, finish: Date } */
    qPace(n, count) {
      const learned = [];
      for (let v = 1; v <= count; v++) { const r = S.quran.v[n + ':' + v]; if (r && r.mem && !r.marked) learned.push(r.mem); }
      const days = new Set(learned.map(t => Q.dayKey(new Date(t))));
      const left = store.qSummary(n, count).fresh + store.qSummary(n, count).learning;
      if (days.size < 2 || !left) return null;
      const span = Math.max(7, Q.daysBetween(new Date(Math.min(...learned)), new Date()) + 1);   // a week at least, so two busy days are not a pace
      const perDay = learned.length / span;
      return { perWeek: perDay * 7, finish: Q.addDays(new Date(), Math.ceil(left / perDay)) };
    },
    /* when a verse was last recited: a verse only marked as known ("I already know this one") never was */
    qRecitedAt(r) { return !r || (r.marked && !r.n) ? 0 : r.last || 0; },
    /* surahs with verses due for revision, with how many and when you last recited them */
    qReviseList(onDay = Q.dayKey()) {
      if (!store.remindOn()) return [];
      const by = {};
      for (const [k, r] of Object.entries(S.quran.v)) {
        const n = Number(k.split(':')[0]);
        const g = by[n] || (by[n] = { n, due: 0, last: 0 });
        if (r.due <= onDay) g.due++;
        g.last = Math.max(g.last, store.qRecitedAt(r));
      }
      return Object.values(by).filter(g => g.due > 0).sort((a, b) => a.last - b.last);
    },
    /* grade a recall: 'again' | 'hard' | 'good'. Only a recall on a later day than the verse was last met moves it on: said
       again the same day (just learned, a missed verse asked again in Revise, a second Test) right after hearing it, it may
       come back sooner, never later, and doesn't count toward a slipped word's "right twice" */
    qGrade(key, grade) {
      const r = S.quran.v[key] || (S.quran.v[key] = store._adopt(key, { s: 0, due: Q.dayKey(), n: 0, miss: 0, last: 0 }));
      const today = Q.dayKey(), sameDay = !!(r.last && Q.dayKey(new Date(r.last)) === today), was = { s: r.s, due: r.due };
      if (!sameDay || !r.n) r.n++;   // the day's first recall counts as one, even of a verse learned today
      r.last = Date.now();
      if (grade === 'again') { r.s = 1; r.miss++; r.due = Q.dayKey(Q.addDays(new Date(), 1)); }
      else if (grade === 'hard') { r.s = Math.max(1, r.s); r.due = Q.dayKey(Q.addDays(new Date(), Math.max(1, Math.floor(INTERVALS[r.s] / 2)))); }
      else { r.s = Math.min(6, r.s + 1); r.due = Q.dayKey(Q.addDays(new Date(), INTERVALS[r.s])); if (!r.mem) r.mem = Date.now(); }
      if (sameDay) { r.s = Math.min(r.s, was.s); if (was.due < r.due) r.due = was.due; }
      if (r.slip) {
        if (grade !== 'good') r.slipOk = 0;
        else if (!sameDay && r.slipDay !== today) r.slipOk = (r.slipOk || 0) + 1;   // not the sitting it was marked in
        if (r.slipOk >= 2) { Object.keys(r.slip).forEach(i => { store._gone(`mark:${key}:${i}`); delete S.quran.markAt[`${key}:${i}`]; }); delete r.slip; delete r.slipOk; delete r.slipDay; }
      }
      const d = store._day();
      d.q = (d.q || 0) + 1;
      if (grade === 'again') d.qw = (d.qw || 0) + 1;
      store.save();
    },
    /* verses missed in Revise and not yet steady again (stage under 3): most missed first */
    qShaky() {
      const slips = r => (r.slip ? Object.keys(r.slip).length : 0);
      const early = Object.entries(S.quran.marks).map(([k, slip]) => [k, { miss: 0, slip }]);   // marked in verses not begun
      return Object.entries(S.quran.v).concat(early).filter(([, r]) => r && ((r.miss > 0 && (r.s || 0) < 3) || slips(r)))
        .sort(([a, x], [b, y]) => y.miss - x.miss || slips(y) - slips(x) || (([p1, q1], [p2, q2]) => p1 - p2 || q1 - q2)(a.split(':').map(Number), b.split(':').map(Number)))
        .map(([k, r]) => ({ key: k, miss: r.miss, words: r.slip ? Object.keys(r.slip).map(Number).sort((p, q) => p - q).map(i => r.slip[i]) : [] }));
    },
    /* a word you slipped on, or your teacher corrected ("surah:verse", word index, its Arabic): marked, or unmarked
       if it was; it clears itself once the verse is graded Got it twice in a row, on later days. A verse not begun keeps
       its marks apart (S.quran.marks), so they leave its schedule alone. Returns whether it is marked now */
    qSlip(key, i, ar) {
      const r = S.quran.v[key];
      const sl = r ? r.slip || (r.slip = {}) : S.quran.marks[key] || (S.quran.marks[key] = {});
      const on = sl[i] == null;
      if (on) { sl[i] = String(ar); S.quran.markAt[`${key}:${i}`] = Date.now(); store._back(`mark:${key}:${i}`); }
      else { delete sl[i]; delete S.quran.markAt[`${key}:${i}`]; store._gone(`mark:${key}:${i}`); }
      if (r) {
        if (!Object.keys(sl).length) delete r.slip;
        r.slipOk = 0; r.slipDay = Q.dayKey();
      } else if (!Object.keys(sl).length) delete S.quran.marks[key];
      store.save();
      return on;
    },
    /* the words marked in a verse: { word index: Arabic } or null */
    /* verses saved to come back to, with a note: the latest saved first */
    qSaved(key) { return S.quran.saved[key] || null; },
    qSave(key, on) {
      if (on) { S.quran.saved[key] = S.quran.saved[key] || { at: Date.now(), note: '', noteAt: 0 }; store._back('save:' + key); }
      else if (S.quran.saved[key]) { delete S.quran.saved[key]; store._gone('save:' + key); }
      store.save();
    },
    // taken out, with what brings it back (Undo): saved again, with its note
    qUnsave(key) {
      const was = S.quran.saved[key]; store.qSave(key, false);
      return () => { store.qSave(key, true); if (was && was.note) store.qSaveNote(key, was.note); };
    },
    qSaveNote(key, note) { const e = S.quran.saved[key]; if (!e) return; e.note = String(note).slice(0, 500); e.noteAt = Date.now(); store.save(); },
    qSavedList() { return Object.entries(S.quran.saved).map(([key, e]) => Object.assign({ key }, e)).sort((a, b) => b.at - a.at); },
    qSlips(key) { const r = S.quran.v[key]; return (r ? r.slip : S.quran.marks[key]) || null; },
    qDue(onDay = Q.dayKey()) {
      return Object.entries(S.quran.v).filter(([, r]) => r.due <= onDay).map(([k]) => k)
        .sort((a, b) => { const [x1, y1] = a.split(':').map(Number), [x2, y2] = b.split(':').map(Number); return x1 - x2 || y1 - y2; });
    },
    qSummary(n, count) {
      let mem = 0, learning = 0, due = 0;
      const today = Q.dayKey();
      for (let v = 1; v <= count; v++) {
        const r = S.quran.v[n + ':' + v];
        if (!r) continue;
        if (r.mem || r.s >= 3) mem++; else learning++;
        if (r.due <= today) due++;
      }
      if (!store.remindOn()) due = 0;
      return { mem, learning, fresh: count - mem - learning, due, count };
    },
    qTotals() {
      const all = Object.values(S.quran.v);
      return { learned: all.length, memorized: all.filter(r => r.mem || r.s >= 3).length, due: store.remindOn() ? store.qDue().length : 0 };
    },

    /* the verses of a surah learned so far, to listen to or loop: the unbroken run from the first one
       learned ([1, 2] when 1, 2 and 5 are learned: 3 and 4 are not yet); null if none, or all of them */
    qLearnedRun(n, count) {
      const l = [];
      for (let v = 1; v <= count; v++) if (store.qStatus(n + ':' + v) !== 'new') l.push(v);
      if (!l.length || l.length === count) return null;
      let b = l[0];
      while (l.includes(b + 1)) b++;
      return [l[0], b];
    },
    /* words missed on Iqra pages: added when a page is finished, gone after two right answers in a row */
    fixList() { return Object.keys((S.iqra && S.iqra.fix) || {}); },
    fixAdd(items) {
      const fix = S.iqra.fix || (S.iqra.fix = {});
      items.forEach(([ar, t]) => { if (ar && !/\s/.test(ar)) { fix[ar] = { t, ok: 0, at: Date.now() }; store._back('fix:' + ar); } });   // single words: phrases are read on their page
      store.save();
    },
    fixAnswer(ar, right) {
      const fix = (S.iqra && S.iqra.fix) || {}, e = fix[ar];
      if (!e) return;
      if (!right) e.ok = 0; else if (++e.ok >= 2) { delete fix[ar]; store._gone('fix:' + ar); }
      store.save();
    },
    /* time with the recitation (listening, repeating aloud) */
    qTime(ms) { const d = store._day(); d.qms = (d.qms || 0) + Math.round(ms); store.save(); },
    // a day counts: letters read, a verse practised, or a minute of reciting
    dayActive(d) { return !!(d && (d.n > 0 || d.q > 0 || (d.qms || 0) >= 60e3)); },
    // the day against the goal: 150 letters is about 10 minutes, so a minute of reciting counts 15
    dayScore(d) { return d ? (d.n || 0) + 5 * (d.q || 0) + 15 * (d.qms || 0) / 60e3 : 0; },
    streak() {
      let cur = 0, best = 0, run = 0;
      const active = store.dayActive;
      const keys = Object.keys(S.days).filter(k => active(S.days[k])).sort();
      let prev = null;
      for (const k of keys) {
        const d = Q.parseDay(k);
        run = prev && Q.daysBetween(prev, d) === 1 ? run + 1 : 1;
        best = Math.max(best, run);
        prev = d;
      }
      // current streak: ends today, or yesterday if today isn't done yet
      let day = new Date();
      if (!active(S.days[Q.dayKey(day)])) day = Q.addDays(day, -1);
      while (active(S.days[Q.dayKey(day)])) { cur++; day = Q.addDays(day, -1); }
      return { cur, best: Math.max(best, cur) };
    },

    /* Last `n` days as [{ key, date, n, w, acc, secPer, ms }] */
    series(n = 30) {
      const out = [];
      const today = new Date();
      for (let i = n - 1; i >= 0; i--) {
        const date = Q.addDays(today, -i), key = Q.dayKey(date), d = S.days[key];
        out.push({
          key, date,
          n: d ? d.n : 0, w: d ? d.w : 0, ms: d ? d.ms : 0,
          acc: d && d.n ? 1 - d.w / d.n : null,
          secPer: d && d.rUnits ? d.rMs / d.rUnits / 1000 : null,
        });
      }
      return out;
    },

    /* Mix-ups as pairs, both directions together: ض→ص and ص→ض count as one pair */
    mixups(n = 8, min = 1) {
      const pairs = {};
      for (const [k, c] of Object.entries(S.conf)) {
        const [a, b] = k.split('>');
        if (!Q.L[a] || !Q.L[b]) continue;
        const [x, y] = Q.L[a].order < Q.L[b].order ? [a, b] : [b, a];
        const key = x + '|' + y;
        const p = pairs[key] || (pairs[key] = { a: x, b: y, count: 0, ab: 0, ba: 0 });
        p.count += c;
        if (a === x) p.ab += c; else p.ba += c;
      }
      return Object.values(pairs).filter(p => p.count >= min).sort((p, q) => q.count - p.count).slice(0, n);
    },
    /* letters you mix this one up with, most frequent first */
    partners(id) {
      return store.mixups(50).filter(p => p.a === id || p.b === id)
        .map(p => ({ id: p.a === id ? p.b : p.a, count: p.count }));
    },
    /* Your weak spots: struggling letters plus the letters you mix them up with.
       Returns { ids, why: { id: reason } }, or ids = [] when there is not enough practice yet. */
    weakSpots(max = 12, allowedIds = null) {
      const why = {};
      const ids = [];
      const ok = id => Q.L[id] && (!allowedIds || allowedIds.includes(id));
      const add = (id, reason) => { if (!ok(id) || ids.length >= max) return; if (!ids.includes(id)) ids.push(id); if (!why[id]) why[id] = reason; };
      const weak = store.weakest(29, 3).filter(x => x.m < 0.7 && ok(x.l.id)).slice(0, 10);
      weak.forEach(({ l }) => {
        add(l.id, store.LEVELS[store.level(l.id)].toLowerCase());
        store.partners(l.id).slice(0, 2).forEach(p => add(p.id, 'you mix it up with ' + l.name));
      });
      store.mixups(6, 2).forEach(p => { add(p.a, 'mixed up with ' + Q.L[p.b].name); add(p.b, 'mixed up with ' + Q.L[p.a].name); });
      return { ids: ids.length >= 2 ? ids : [], why };
    },

    /* ---------- data ---------- */
    exportJSON() { return JSON.stringify(S, null, 1); },
    /* what a backup holds, to show before it replaces anything: { verses, surahs, days, last, saved, notes, marked } */
    peekJSON(text) {
      let data;
      try { data = JSON.parse(text); } catch (e) { throw new Error('This file is not an Alif backup.'); }
      if (!data || typeof data !== 'object' || !data.v) throw new Error('This file is not an Alif backup.');
      const q = data.quran || {};
      const days = Object.keys(data.days || {}).filter(k => store.dayActive(data.days[k])).sort();   // days that count, as Setup counts them
      // and what you made yourself, which only you can make again: verses saved (with the teacher's notes), words marked
      const saved = Object.values(isObj(q.saved) ? q.saved : {}).filter(isObj), n = o => Object.keys(isObj(o) ? o : {}).length;
      const marked = Object.values(q.v || {}).reduce((t, r) => t + n(r && r.slip), 0) + Object.values(isObj(q.marks) ? q.marks : {}).reduce((t, m) => t + n(m), 0);
      return { verses: Object.keys(q.v || {}).length, surahs: Object.keys(q.done || {}).length, days: days.length, last: days[days.length - 1] || null,
        saved: saved.length, notes: saved.filter(e => typeof e.note === 'string' && e.note.trim()).length, marked };
    },
    importJSON(text) {
      store.peekJSON(text);   // throws a plain message for a wrong file
      S = merge(fresh(), JSON.parse(text));
      store.save(true);
    },
    /* a backup from another device (or browser) put together with the progress here, nothing lost on either side:
       a verse keeps the record met last (with the words marked on either), finished surahs, marked words, letters, Iqra
       pages and words to fix are joined, a day keeps the larger of each count (the same day practised on both is not
       counted twice), the readings and sessions are joined; settings, preferences and where you were stay as here.
       What one side removed (see gone) stays removed, unless it was added again later on either */
    combineJSON(text) {
      store.peekJSON(text);   // throws a plain message for a wrong file
      const o = merge(fresh(), JSON.parse(text)), here = merge(fresh(), JSON.parse(JSON.stringify(S))), c = JSON.parse(JSON.stringify(here));   // both in full shape
      const later = (a, b, t) => ((b[t] || 0) > (a[t] || 0) ? b : a);
      // verses: the record met last (learned or recited: a verse only ticked as known was never met, so it never wins
      // over one recited, as qRecitedAt has it); its first day learned, and the words marked on either
      const met = r => store.qRecitedAt(r);
      Object.entries(o.quran.v).forEach(([k, r]) => {
        const h = c.quran.v[k];
        if (!h) { c.quran.v[k] = r; return; }
        const win = met(r) > met(h) ? r : h, other = win === h ? r : h, w = JSON.parse(JSON.stringify(win));
        if (other.mem && (!w.mem || other.mem < w.mem)) w.mem = other.mem;
        if (other.slip) {
          const add = Object.keys(other.slip).filter(i => !(w.slip && i in w.slip));
          if (add.length) { w.slip = Object.assign({}, other.slip, w.slip); w.slipOk = 0; w.slipDay = w.slipDay || other.slipDay; }
        }
        c.quran.v[k] = w;
      });
      Object.entries(o.quran.marks).forEach(([k, m]) => { c.quran.marks[k] = Object.assign({}, m, c.quran.marks[k]); });
      Object.entries(o.quran.done).forEach(([n, d]) => { const h = c.quran.done[n]; c.quran.done[n] = !h || (d.at && d.at < h.at) ? d : h; });
      c.quran.list = [...new Set([...c.quran.list, ...o.quran.list])];
      // saved verses: both; the note written last
      Object.entries(o.quran.saved).forEach(([k, e]) => { const h = c.quran.saved[k];
        c.quran.saved[k] = !h ? e : { at: Math.min(h.at || e.at, e.at || h.at), note: (e.noteAt > h.noteAt ? e : h).note, noteAt: Math.max(h.noteAt, e.noteAt) }; });
      // days: the larger of each count
      Object.entries(o.days).forEach(([k, d]) => {
        const h = c.days[k] || (c.days[k] = {});
        Object.keys(d).forEach(f => { if (typeof d[f] === 'number' && !(h[f] >= d[f])) h[f] = d[f]; });
      });
      // letters: the one practised last; letter sounds, modes and mix-ups: the larger count
      Object.entries(o.letters).forEach(([id, r]) => { c.letters[id] = c.letters[id] ? later(c.letters[id], r, 'last') : r; });
      Object.entries(o.modes).forEach(([m, r]) => { if (!c.modes[m] || (r.n || 0) > (c.modes[m].n || 0)) c.modes[m] = r; });
      Object.entries(o.syl).forEach(([k, r]) => { if (!c.syl[k] || (r[0] || 0) > (c.syl[k][0] || 0)) c.syl[k] = r; });
      Object.entries(o.conf).forEach(([k, n]) => { if (!(c.conf[k] >= n)) c.conf[k] = n; });
      const join = (a, b, key) => { const seen = new Set(a.map(key)); return a.concat(b.filter(x => !seen.has(key(x)))).sort((x, y) => (x.t || x.at || 0) - (y.t || y.at || 0)); };
      c.sessions = join(c.sessions, o.sessions, x => x.t + ':' + x.mode).slice(-20);
      // Iqra: the readings joined; a page read more times or fluent on either; a word to fix kept, at the fewer right
      c.iqra.log = join(c.iqra.log, o.iqra.log, x => [x.b, x.p, x.at].join(':')).slice(-300);
      Object.entries(o.iqra.pages).forEach(([k, e]) => {
        const h = c.iqra.pages[k];
        c.iqra.pages[k] = !h ? e : { n: Math.max(h.n || 0, e.n || 0), fluent: !!(h.fluent || e.fluent), at: Math.max(h.at || 0, e.at || 0) };
      });
      Object.entries(o.iqra.fix).forEach(([ar, e]) => { const h = c.iqra.fix[ar]; c.iqra.fix[ar] = !h ? e : Object.assign({}, h, { ok: Math.min(h.ok || 0, e.ok || 0) }); });
      if (o.createdAt && o.createdAt < c.createdAt) c.createdAt = o.createdAt;
      // what either side removed stays removed, unless it was added (again) after that on one of them: a removal
      // leaves its time in gone; a verse, a surah, a word to fix or a marked word has the time it was added
      const gone = Object.assign({}, c.gone);
      Object.entries(o.gone).forEach(([k, t]) => { if (!(gone[k] >= t)) gone[k] = t; });
      Object.entries(o.quran.markAt).forEach(([k, t]) => { if (!(c.quran.markAt[k] >= t)) c.quran.markAt[k] = t; });
      const out = (k, ...ts) => gone[k] >= Math.max(0, ...ts.map(t => t || 0));   // removed at or after it was added (one device, one moment: removed after)
      const vAt = r => r ? Math.max(r.last || 0, r.mem || 0) : 0;
      Object.keys(c.quran.v).forEach(k => {
        if (!out('v:' + k, vAt(here.quran.v[k]), vAt(o.quran.v[k]))) return;
        const sl = c.quran.v[k].slip;
        if (sl && Object.keys(sl).length) c.quran.marks[k] = Object.assign({}, sl, c.quran.marks[k]);
        delete c.quran.v[k];
      });
      Object.keys(c.quran.done).forEach(n => { if (out('done:' + n, (here.quran.done[n] || {}).at, (o.quran.done[n] || {}).at)) delete c.quran.done[n]; });
      Object.keys(c.quran.saved).forEach(k => { if (out('save:' + k, (here.quran.saved[k] || {}).at, (o.quran.saved[k] || {}).at)) delete c.quran.saved[k]; });
      Object.keys(c.iqra.fix).forEach(ar => { if (out('fix:' + ar, (here.iqra.fix[ar] || {}).at, (o.iqra.fix[ar] || {}).at)) delete c.iqra.fix[ar]; });
      const unmark = (k, sl) => { Object.keys(sl).forEach(i => { if (out(`mark:${k}:${i}`, c.quran.markAt[`${k}:${i}`])) { delete sl[i]; delete c.quran.markAt[`${k}:${i}`]; } }); return Object.keys(sl).length; };
      Object.entries(c.quran.v).forEach(([k, r]) => { if (r.slip && !unmark(k, r.slip)) { delete r.slip; delete r.slipOk; delete r.slipDay; } });
      Object.entries(c.quran.marks).forEach(([k, m]) => { if (!unmark(k, m)) delete c.quran.marks[k]; });
      // a removal of what is there again is history: forget it
      Object.keys(gone).forEach(k => {
        const [kind, a, b, i] = k.split(':'), key = a + ':' + b;
        const here = kind === 'v' ? c.quran.v[key] : kind === 'save' ? c.quran.saved[key] : kind === 'done' ? c.quran.done[a] : kind === 'fix' ? c.iqra.fix[k.slice(4)]
          : kind === 'mark' ? ((c.quran.v[key] || {}).slip || c.quran.marks[key] || {})[i] : null;
        if (here) delete gone[k];
      });
      c.gone = gone;
      S = merge(fresh(), c);
      store.save(true);
    },
    reset() { S = fresh(); store.save(true); },

    /* backups: the date of the last one, and whether it is time for one */
    markBackup() { S.backupAt = Date.now(); store.save(true); },
    learnedSomething() { return !!(Object.keys(S.quran.v).length || Object.keys(S.quran.done).length || ((S.iqra || {}).log || []).length); },
    backupDue() {
      if (!store.learnedSomething()) return false;
      if (S.backupAt) return Date.now() - S.backupAt > 30 * 864e5;
      // never backed up: after a week of use (from the first practice day; old saves have no createdAt)
      const first = Object.keys(S.days).sort()[0];
      const start = Math.min(S.createdAt || Date.now(), first ? Q.parseDay(first).getTime() : Date.now());
      return Date.now() - start > 7 * 864e5;
    },
  };

  /* progress saved by another tab: take it, unless this tab has changes of its own still to write */
  function reload() {
    const now = raw();
    if (dirty || now === lastRaw || now == null) return;
    try { S = merge(fresh(), JSON.parse(now) || {}); } catch (e) { return; }
    lastRaw = now;
    listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }
  window.addEventListener('storage', e => { if (e.key === KEY) reload(); });
  // never lose the last few seconds of work when the tab closes, but never write an old copy over
  // what another tab saved since: only this tab's own changes, or when nothing else has written
  const flush = () => { if (dirty || raw() === lastRaw) { if (Q.storage.set(KEY, S)) { dirty = false; lastRaw = raw(); } } };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else reload(); });
  window.addEventListener('pageshow', reload);
})(window.Q = window.Q || {});
