/* Alif — Surahs: memorize short surahs by ear and by heart.
   #surahs        library: your surahs, where to start, all surahs
   #surah-112     one surah: 1 Listen · 2 Learn · 3 Test
   #review        verses due today, from every surah you are learning */
(function (Q) {
  'use strict';
  const { h } = Q;
  Q.views = Q.views || {};

  const store = () => Q.store;
  const prefs = () => Q.store.qPrefs();

  /* ---------------- shared pieces ---------------- */

  function loading(root, text) { root.replaceChildren(h('div', { class: 'page' }, h('p', { class: 'empty' }, text || 'Loading…'))); }
  let onlineRetry = null;
  /* the surah text could not be fetched: almost always the connection. Try again, by hand or when it is back */
  function failed(root, err) {
    const fromDisk = location.protocol === 'file:';
    // try again by itself when the connection is back, but only if you are still on this page
    const here = location.hash;
    if (onlineRetry) window.removeEventListener('online', onlineRetry);
    const retry = () => {
      window.removeEventListener('online', retry); if (onlineRetry === retry) onlineRetry = null;
      if (location.hash === here) Q.go((here || '#today').slice(1));
    };
    if (!fromDisk) { onlineRetry = retry; window.addEventListener('online', retry); }
    root.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'card stack' },
      h('h2', null, fromDisk ? 'Could not load the surah data' : navigator.onLine ? 'Could not load this surah' : 'You are offline'),
      h('p', { class: 'muted' }, fromDisk
        ? 'Open the site from its web address (GitHub Pages) or a local server; browsers block these files when a page is opened straight from disk.'
        : navigator.onLine ? 'The connection may be slow or interrupted. Surahs you have opened before still work.' : 'This surah loads once you are back online (it will try again by itself). Surahs you have opened before still work.'),
      fromDisk ? null : h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: retry }, 'Try again')))));
  }

  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;   // a recording's time so far

  /* a run of steps that can be cancelled (playing, pausing for your turn…) */
  function makeRun() {
    const tok = { stopped: false, onCancel: null };
    tok.cancel = () => { tok.stopped = true; if (tok.onCancel) tok.onCancel(); Q.audio.stop(); };
    return tok;
  }
  const isStop = e => e && (e.message === 'stopped');
  function audioProblem(e) {
    if (isStop(e)) return;
    if (e && e.name === 'NotAllowedError') Q.toast('Press play again to allow sound');
    else if (e && e.code === 'word-offline') Q.toast('Single words need a connection; the verses are kept on this phone.');
    else Q.toast('Could not play the recitation. Check your connection.');
  }

  function segBar(sum) {
    const pct = x => (x / sum.count * 100) + '%';
    return h('div', { class: 'qbar', role: 'img', 'aria-label': `${sum.mem} memorized, ${sum.learning} learning, ${sum.fresh} new` },
      h('i', { class: 'mem', style: { width: pct(sum.mem) } }),
      h('i', { class: 'lrn', style: { width: pct(sum.learning) } }));
  }

  function verseBadge(n, attrs = {}) {
    return h('button', Object.assign({ class: 'vbadge', type: 'button', 'aria-label': 'Verse ' + n }, attrs), h('span', null, n));
  }

  /* one word's Arabic, in tajweed colours when they are on (v = 0 is the basmala) */
  // data/tajweed stores "s0.1,l6.2": rule letter, start and length in the word (see tools/build_tajweed.py)
  const TJ_CODE = { s: 's', a: 'm2', b: 'mp', c: 'mo', n: 'mn', g: 'g', k: 'k', d: 'd', e: 'dn', x: 'dx', q: 'q', l: 'l' };
  function unpackTj(word, packed) {
    const segs = []; let at = 0;
    for (const m of packed.matchAll(/([a-z])(\d+)\.(\d+)/g)) {
      const start = +m[2], len = +m[3];
      if (start > at) segs.push([word.slice(at, start), '']);
      segs.push([word.slice(start, start + len), TJ_CODE[m[1]] || '']);
      at = start + len;
    }
    if (at < word.length) segs.push([word.slice(at), '']);
    return segs;
  }
  function tjOf(doc, v, i) {
    if (!prefs().tajweed) return 0;
    if (v === 0) return Q.BASMALA_TJ[i];
    const t = doc && doc.tj && doc.tj[v - 1] && doc.tj[v - 1][i];
    if (!t) return 0;
    return typeof t === 'string' ? unpackTj(doc.verses[v - 1].words[i], t) : t;
  }
  function arWord(doc, v, i, text) {
    const t = tjOf(doc, v, i);
    return t ? t.map(([x, c]) => c ? h('span', { class: 'tj tj-' + c }, x) : x) : text;
  }

  /* what the colours mean: a key that opens on tap, each rule with an example colour */
  function tajweedKey() {
    return h('details', { class: 'tj-key' },
      h('summary', null, h('span', { class: 'tj-dots', 'aria-hidden': 'true' }, ['s', 'm2', 'mn', 'g', 'k', 'd', 'q', 'l'].map(c => h('i', { class: 'tj-' + c }))), 'What the colours mean'),
      h('ul', null, Q.TAJWEED.map(r => h('li', null,
        h('b', { class: 'tj' }, h('i', { class: 'tj-dot tj-' + r.c, 'aria-hidden': 'true' }), r.name), ' ', h('span', { class: 'ar' }, r.ar), h('span', { class: 'small muted' }, r.say)))),
      h('p', { class: 'small muted' }, `${Q.tapWord} a coloured word to hear it and see which rule it has. Your teacher’s way of reading always comes first.`));
  }
  /* the rules in one word, for the tapped-word card */
  function tajweedHere(doc, v, i) {
    const t = tjOf(doc, v, i);
    if (!t) return null;
    const rules = Q.TAJWEED.filter(r => t.some(([, c]) => c === r.c));
    if (!rules.length) return null;
    const say = h('p', { class: 'small tj-say' }, rules[0].say);
    const chips = rules.map((r, i) => h('button', { class: 'tj-chip tj-' + r.c, type: 'button', 'aria-pressed': String(i === 0), onclick: e => {
      say.textContent = r.say;
      chips.forEach(c => c.setAttribute('aria-pressed', String(c === e.currentTarget)));
    } }, h('span', null, r.name)));
    return h('div', { class: 'tj-here' }, h('div', { class: 'row' }, chips), say);
  }

  /* "What comes next?" after a verse whose words come again in the surah (Al-Kāfirūn 3 and 5, Ar-Raḥmān's refrain 31 times):
     how many verses before it to show, so the place is one only: 0 for most, 3 at most in the whole Quran; -1 if none do */
  function placeCue(texts, v) {
    for (let c = 0; c < v; c++) {
      const seq = texts.slice(v - 1 - c, v).join('|');
      let k = 0;
      for (let s = c; s < texts.length; s++) if (texts.slice(s - c, s + 1).join('|') === seq) k++;
      if (k === 1) return c;
    }
    return -1;
  }
  /* Words of one verse. hide(i) → 'show' | 'cue' | 'blank'. */
  function wordLine(doc, v, opt = {}) {
    const p = prefs();
    const mode = opt.mode || p.text;
    const verse = doc.verses[v - 1];
    const tr = Q.quran.translit(doc, v);
    const slips = opt.slips === false ? null : store().qSlips(doc.n + ':' + v);   // words you slipped on, or marked: underlined
    const line = h('div', { class: 'qline mode-' + mode + (opt.size ? ' size-' + opt.size : ''), dir: 'rtl' });   // words always run right to left, as in the mushaf
    verse.words.forEach((ar, i) => {
      const state = opt.hide ? opt.hide(i) : 'show';
      const showMeaning = opt.meaning != null ? opt.meaning : p.meaning;
      const cls = 'qw' + (state !== 'show' ? ' hidden ' + state : slips && slips[i] != null ? ' slip' : '');
      let arEl, trEl;
      if (state === 'show') {
        arEl = h('span', { class: 'qw-ar ar' }, arWord(doc, v, i, ar));
        trEl = h('span', { class: 'qw-tr' }, tr[i]);
      } else if (state === 'cue') {
        arEl = h('span', { class: 'qw-ar ar' }, Q.quran.cue(ar, true));
        trEl = h('span', { class: 'qw-tr' }, Q.quran.cue(tr[i], false));
      } else {
        arEl = h('span', { class: 'qw-ar ar' }, ' ');
        trEl = h('span', { class: 'qw-tr' }, ' ');
      }
      const kids = mode === 'arabic' ? [arEl] : [arEl, trEl];
      const btn = h('button', {
        class: cls, type: 'button', 'data-i': i,
        title: state === 'show' ? (verse.w[i] || '') : 'Tap to peek',
        onclick: () => opt.onWord && opt.onWord(i, btn),
      }, kids, showMeaning && state === 'show' ? h('span', { class: 'qw-m' }, verse.w[i]) : null);
      line.append(btn);
    });
    return line;
  }

  /* where a surah sits in the 604-page Madinah mushaf: "page 604" or "pages 2–49" */
  function pagesLabel(doc) {
    const p = doc.pages, m = Q.quran.meta(doc.n) || {};
    if (!p || !p.length) return '';
    const a = p[0][1], b = p[p.length - 1][1];
    const jz = m.jz || [], j1 = m.j, j2 = jz.length ? jz[jz.length - 1][1] : m.j;
    return (a === b ? `page ${a}` : `pages ${a}–${b}`) + (j1 ? (j1 === j2 ? ` · juz ${j1}` : ` · juz ${j1}–${j2}`) : '');
  }
  /* verse number -> the mushaf page it starts, for verses that begin a page (not the surah's first) */
  function pageStarts(doc) {
    return new Map((doc.pages || []).filter(([v]) => v > 1).map(([v, pg]) => [v, pg]));
  }
  /* the small pause signs over the text (Iqra book 6), listing only the ones this surah has */
  const PAUSE_SIGNS = [
    ['\u06D8', 'stop'], ['\u06D7', 'better to stop'], ['\u06DA', 'stop or go on'], ['\u06D6', 'better to go on'],
    ['\u06D9', 'do not stop'], ['\u06DB', 'stop at one of the two'], ['\u06DC', 'pause without a breath'],
  ];
  function pauseKey(doc) {
    // ۜ over a ص (يَبۡصُۜطُ) means read it as س, not a pause: leave those out
    const all = doc.verses.map(v => v.ar || '').join(' ').replace(/\u0635[\u064B-\u065F\u0670\u06E1]*\u06DC/g, '');
    const here = PAUSE_SIGNS.filter(([c]) => all.includes(c));
    if (!here.length) return null;
    return h('p', { class: 'pause-key' }, h('span', null, 'Pause signs:'),
      here.map(([c, say]) => h('span', { class: 'pk' }, h('b', { class: 'ar', lang: 'ar', 'aria-hidden': 'true' }, '\u0640' + c), ' ' + say)));
  }
  /* the 15 places of prostration, marked ۩ in the mushaf: say what the sign asks */
  const sajdahNote = verse => (verse.ar || '').includes('۩')
    ? h('p', { class: 'sajdah-note' }, h('span', { class: 'ar', 'aria-hidden': 'true' }, '۩'), ' Sajdah: after reciting or hearing this verse, one prostrates once (sujūd at-tilāwah).')
    : null;
  /* the mushaf page a verse is on */
  function pageOf(doc, v) {
    let pg = 0;
    for (const [from, p] of doc.pages || []) { if (from > v) break; pg = p; }
    return pg;
  }
  /* verse number -> the juz that begins there */
  const juzStarts = doc => new Map(((Q.quran.meta(doc.n) || {}).jz || []).filter(([v]) => v > 1));
  const pageMark = (pg, juz) => {
    const t = (juz ? `Juz ${juz} · ` : '') + 'Page ' + pg;
    return h('div', { class: 'page-mark' + (juz ? ' juz' : ''), role: 'separator', 'aria-label': t }, h('span', null, t));
  };

  /* bring a verse into view: centred in the room the player leaves free (measured: on a computer its options stay
     open and cover a third of the window), or from its first line when it is taller than that room */
  function showVerse(el, smooth) {
    const r = el.getBoundingClientRect(), top = 72;   // under the header
    const screenBottom = window.innerHeight - (window.innerWidth <= 760 ? 66 : 0);   // phones: above the tab bar
    const bar = document.querySelector('.qplayer, .laction'), b = bar && bar.getBoundingClientRect();
    const bottom = b && b.height && b.top > top ? Math.min(screenBottom, b.top) : screenBottom;
    const room = bottom - top, y = r.height > room ? r.top - top : r.top - top - (room - r.height) / 2;
    window.scrollTo({ top: Math.max(0, window.scrollY + y), behavior: smooth ? 'smooth' : 'auto' });
  }
  /* after a jump, verses above settle to their real height (they are laid out only near the screen,
     and fonts arrive late): keep the verse in place until then, or until you scroll yourself */
  function holdVerse(el) {
    let done = false;
    const evs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const stop = () => { done = true; ro.disconnect(); evs.forEach(e => removeEventListener(e, stop, true)); };
    const ro = new ResizeObserver(() => { if (!done && el.isConnected) showVerse(el, false); });   // before the frame is painted
    ro.observe(el.closest('.qverses') || el.parentNode);
    evs.forEach(e => addEventListener(e, stop, { capture: true, passive: true }));
    // the first jump aims at estimated heights: aim again once the verses around it are laid out
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!done && el.isConnected) showVerse(el, false); }));
    setTimeout(stop, 2500);
  }

  /* before a verse said again, a surah (or the verses you loop) starting over, or the next surah: a moment to breathe */
  const BREATH_MS = 1000;
  /* at the end of a surah or of the verses you loop, before it starts again or the next surah does: about two seconds of
     quiet in all, counting the quiet heard at the end of what played where it is known (a verse cut from the whole-surah
     recording before its last: none; its last: measured); a file not measured is taken to end in about a second */
  const endBreath = () => { const q = Q.audio.lastQuiet(); return Math.max(0, 2000 - (q != null ? q : 1000)); };

  /* The word you tapped: big, with its sound and meaning, and buttons to hear it again */
  function wordFocus(doc) {
    const el = h('div', { class: 'wfocus', hidden: true });
    let cur = null, tok = null;
    const stopW = () => { if (tok) { tok.cancel(); tok = null; } };
    async function say(times) {
      stopW();
      const t = tok = makeRun();
      try {
        for (let k = 0; k < times; k++) {
          await Q.audio.word(doc.n, cur.v, cur.i, prefs().reciter);
          if (t.stopped) return;
          if (k < times - 1) await Q.wait(Math.round(Q.audio.lastDuration() * 1000 * 1.6 + 900), t);
          if (t.stopped) return;
        }
      } catch (e) { audioProblem(e); }
      finally { if (tok === t) tok = null; }
    }
    function draw() {
      const verse = doc.verses[cur.v - 1];
      const tr = Q.quran.translit(doc, cur.v);
      el.hidden = false;
      el.replaceChildren(
        h('span', { class: 'qw static' }, h('span', { class: 'qw-ar ar' }, arWord(doc, cur.v, cur.i, verse.words[cur.i]))),
        h('div', null, h('div', { class: 'tr' }, tr[cur.i]), h('div', { class: 'm' }, `${verse.w[cur.i] || ''} · verse ${cur.v}, word ${cur.i + 1}`)),
        tajweedHere(doc, cur.v, cur.i),
        h('div', { class: 'row' },
          h('button', { class: 'btn sm', type: 'button', onclick: () => say(1) }, '▶ Again'),
          h('button', { class: 'btn sm', type: 'button', onclick: () => say(3), title: 'Plays it 3 times with a pause after each so you can repeat' }, 'Repeat ×3'),
          h('button', { class: 'btn sm', type: 'button', onclick: () => say(5) }, '×5'),
          markBtn(),
          h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': 'Close', onclick: () => { stopW(); el.hidden = true; } }, '✕')));
    }
    /* mark the word you got wrong, or your teacher corrected: underlined wherever the verse shows, and kept in
       Revise's "Verses that keep slipping" until you say the verse right on two later days */
    function markBtn() {
      const key = doc.n + ':' + cur.v, on = () => !!(store().qSlips(key) || {})[cur.i];
      return h('button', { class: 'btn sm mark-word' + (on() ? ' on' : ''), type: 'button', 'aria-pressed': String(on()),
        title: 'A word you got wrong, or your teacher corrected', onclick: () => {
          const now = store().qSlip(key, cur.i, doc.verses[cur.v - 1].words[cur.i]);
          document.querySelectorAll(`.qverse[data-verse="${cur.v}"] button.qw[data-i="${cur.i}"]`).forEach(w => w.classList.toggle('slip', now));
          if (now) Q.toast(store().qStatus(key) === 'new' ? 'Marked: underlined, and in Revise until the verse is learned and said right on two later days.'
            : 'Marked: underlined, and in Revise until you say the verse right on two later days.');
          draw();
        } }, on() ? '✓ Marked' : 'Mark');
    }
    return {
      el,
      show(v, i) { cur = { v, i }; draw(); say(1); },
      stop: stopW,
      redraw() { if (cur && !el.hidden) draw(); },
    };
  }

  /* keep this surah's recitation on the phone, to listen and memorize with no signal */
  function offlineRow(n) {
    const who = () => {   // a whole-surah reciter plays in Read; Memorize goes verse by verse with another
      const r = Q.RECITER[prefs().reciter] || {}, v = Q.RECITER[Q.verseReciter(prefs().reciter)] || {};
      return r.chapter && v.id !== r.id ? `${r.label} (Read) and ${v.label} (Memorize)` : (v.label || '');
    };
    return h('div', { class: 'field offline-row' }, h('span', { class: 'label' }, 'Offline'),
      h('div', { class: 'stack', style: { gap: '4px' } },
        Q.offlineControl(n, prefs().reciter, { remove: true, label: 'Keep this surah offline', keptLabel: 'Kept on this device · ' + who() }),
        h('span', { class: 'small muted' }, `Listen and memorize with no signal, recited by ${who()}.`)));
  }

  /* Text / translation / transliteration / reciter / speed controls */
  function displayBar(onChange, opts = {}) {
    const p = prefs();
    const seg = (label, key, items) => h('div', { class: 'field' }, h('span', { class: 'label' }, label),
      h('div', { class: 'seg' }, items.map(([val, text]) => h('button', {
        type: 'button', 'aria-pressed': String(p[key] === val),
        onclick: () => { store().setQPref(key, val); onChange(key); },
      }, text))));
    const toggle = (label, key) => h('label', { class: 'toggle' },
      h('input', { type: 'checkbox', id: 'qp-' + key, checked: !!p[key], onchange: e => { store().setQPref(key, e.target.checked); onChange(key); } }), label);
    const reciter = h('div', { class: 'field' }, h('label', { class: 'label', for: 'qp-reciter' }, 'Reciter'),
      h('select', { id: 'qp-reciter', class: 'input', onchange: e => {
        const id = e.target.value;
        store().setQPref('reciter', id);
        if (!Q.RECITER[id].chapter) store().setQPref('verseReciter', id);
        onChange('reciter');
      } },
        Q.RECITER_GROUPS.map(g => h('optgroup', { label: g.label },
          Q.RECITERS.filter(r => r.group === g.id).map(r => h('option', { value: r.id, selected: r.id === p.reciter }, r.label + ' — ' + r.sub))))),
      Q.RECITERS_ELSEWHERE && Q.RECITERS_ELSEWHERE.length ? h('p', { class: 'small muted elsewhere' }, 'Also a teacher’s pick, on YouTube: ',
        Q.RECITERS_ELSEWHERE.map((r, i) => [i ? ' · ' : '', h('a', { href: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(r.q), target: '_blank', rel: 'noopener', title: r.note }, r.name)])) : null);
    return h('div', { class: 'qbar-controls' },
      seg('Text', 'text', [['translit', 'With transliteration'], ['arabic', 'Arabic only']]),
      seg('Tajweed colours', 'tajweed', [[false, 'Off'], [true, 'On']]),
      h('div', { class: 'field' }, h('span', { class: 'label' }, 'Translation'),
        h('div', { class: 'seg' }, [['off', 'Off'], ['en', 'English'], ['pt', 'Português']].map(([val, text]) => h('button', {
          type: 'button', 'aria-pressed': String(val === 'off' ? !p.trans : (p.trans && p.transLang === val)),
          onclick: async () => { if (val === 'off') store().setQPref('trans', false); else { store().setQPref('trans', true); store().setQPref('transLang', val); if (val === 'pt') await Q.quran.usePt(); } onChange('trans'); },
        }, text)))),
      h('div', { class: 'field' }, h('span', { class: 'label', title: 'How the transliteration is spelled' }, 'Transliteration'), Q.schemeSwitch(() => onChange('scheme'))),
      opts.audio === false ? null : reciter,
      // slower to copy how a hard verse is said, faster to listen through surahs you know (the breaths follow the speed)
      opts.audio === false ? null : seg('Speed', 'speed', [[0.5, '0.5×'], [0.75, '0.75×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×']]),
      opts.audio === false || !opts.n ? null : offlineRow(opts.n),
      h('div', { class: 'stack', style: { gap: '4px' } },
        toggle('Word meanings', 'meaning')));
  }

  /* ---------------- library ---------------- */
  /* The usual path for a new Muslim: Al-Fātiḥah, the short surahs used most in prayer,
     then the rest of Juz ʿAmma from the end, then surahs many people love to know */
  const PATH = [...Q.STARTER_SURAHS, ...Array.from({ length: 27 }, (_, i) => 104 - i), 67, 36, 55, 56, 18, 32, 76, 62, 63];
  const isKnown = n => { const m = Q.quran.meta(n); if (!m) return false; const x = store().qSummary(n, m.verses); return !!store().qDone(n) || x.mem === x.count; };

  /* how much of a surah's wording you already know, from the surahs you have memorized */
  let vocab = null, vocabLoading = null;
  function loadVocab() {
    if (vocab) return Promise.resolve(vocab);
    if (!vocabLoading) {
      vocabLoading = fetch(Q.asset('data/quran/vocab.json')).then(r => { if (!r.ok) throw new Error('vocab'); return r.json(); }).then(json => {
        vocab = {};
        Object.entries(json.surahs).forEach(([n, str]) => {
          vocab[n] = str.split(' ').map(t => { const [id, c] = t.split('*'); return [parseInt(id, 36), Number(c || 1)]; });
        });
        return vocab;
      }).catch(e => { vocabLoading = null; throw e; });
    }
    return vocabLoading;
  }
  /* surahs you know → share of each other surah's words that you have met in them. Known as everywhere else (all its verses,
     or marked known): one half learned counted all its words, and so showed itself at 100% (review 120) */
  function familiarity(index) {
    const known = index.filter(m => isKnown(m.n));
    if (!known.length || !vocab) return null;
    const seen = new Set();
    known.forEach(m => (vocab[m.n] || []).forEach(([id]) => seen.add(id)));
    const out = {};
    index.forEach(m => {
      const rows = vocab[m.n] || [];
      let all = 0, got = 0;
      rows.forEach(([id, c]) => { all += c; if (seen.has(id)) got += c; });
      out[m.n] = all ? got / all : 0;
    });
    return { known, share: out };
  }

  /* "I already know some": tap the surahs you know by heart; they go straight to revision */
  /* a page of the 604-page mushaf asked for in the search: "page 50", "p 50", "pg. 50", "página 50", or a bare number */
  function pageQuery(f) {
    const m = String(f).trim().toLowerCase().match(/^(?:(?:p|pg|page|p[aá]gina|pag)\.?\s*)?(\d{1,3})$/);
    const n = m && Number(m[1]);
    return n >= 1 && n <= 604 ? n : 0;
  }
  /* a verse asked for: "2:255", "2 255", "2.255", a surah's name and the verse ("kahf 10", "surat al-baqarah 255", "cave 10",
     as a khuṭbah or a teacher names it: review 136), or a verse known by name */
  /* the words said before a surah and before a verse, in one place each (review 145: five copies had drifted, and "aya"
     was lost: "nas aya 3" found nothing); "surata?" covers "surat", "versiculo" is Portuguese */
  const SURAH_WORD = '(?:surah|sura|soorah|surata?)', VERSE_WORD = '(?:verses?|versiculos?|ayas?|ayahs?|ayat|v)';
  const SURAH_FIRST = new RegExp(`^${SURAH_WORD}\\.?\\s+(?=\\d)`), VERSE_AFTER = new RegExp(`^(\\d{1,3})\\s*,?\\s*${VERSE_WORD}\\.?\\s*(?=\\d)`);
  const NAME_VERSE = new RegExp(`^(?:${SURAH_WORD}\\.?\\s+)?(.*?[a-z].*?)[\\s:.,]+(?:${VERSE_WORD}\\.?\\s*)?(\\d{1,3})$`);
  const NOT_A_NAME = new RegExp(`^(?:p|pg|page|pagina|pag|juz|jus|para|parte|ajza|${VERSE_WORD}|${SURAH_WORD})\\.?$`);
  const SURAH_SAID = new RegExp(`^${SURAH_WORD}\\b\\.?\\s*`);
  const NAMED_VERSES = [[/^(ayat\s*)?((al|ul)\s*)?kursi$|^ayatulkursi$/, 2, 255, 'Āyat al-Kursī']];
  /* and a range, as a teacher gives it: "18:1-10", "kahf 1–10", "surah 18 1-10" (review 140: the hyphen was dropped with
     the name's, and "kahf 1-10" opened 18:110) */
  function verseQuery(f, index) {
    // a range said in words ("1 to 10", Portuguese "1 a 10", "1 até 10") or in full ("3:190-3:200") is the same range
    const raw = String(f).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–—]/g, '-')
      .replace(/(\d)\s+(?:to|a|ate|through)\s+(?=\d)/, '$1-').replace(/^(.*?)(\d{1,3})\s*:\s*(\d{1,3})\s*-\s*\2\s*:\s*(\d{1,3})$/, '$1$2:$3-$4');
    for (const [re, n, v, name] of NAMED_VERSES) if (re.test(raw.replace(/[-'’ʾ]/g, ''))) return { n, v, name };
    const r = raw.match(/^(.*\d)\s*-\s*(\d{1,3})$/), to = r ? Number(r[2]) : null;
    const q = (r ? r[1] : raw).replace(/[-'’ʾ]/g, '').replace(SURAH_FIRST, '')
      .replace(VERSE_AFTER, '$1 ');   // "18 verse 10", "18, verses 1-10"
    const m = q.match(/^(\d{1,3})\s*[:.,\s]\s*(\d{1,3})$/);
    const at = m ? (Number(m[1]) >= 1 && Number(m[1]) <= 114 && Number(m[2]) >= 1 ? { n: Number(m[1]), v: Number(m[2]) } : null) : index ? namedVerse(q, index) : null;
    if (!at || !to) return at;
    return to > at.v ? Object.assign(at, { to }) : to === at.v ? at : null;
  }
  /* a verse by how it sounds, as the imam recites it or a teacher names it: "qul huwa allahu ahad", "inna a'tayna",
     "alhakumu" (review 146). Both sides are brought to a skeleton that forgives how it is typed: no marks, ʿ or
     hyphens, doubled letters once, q as k, dh and z alike, th as s, ee and oo as i and u, and the app's Portuguese
     spelling (o for a heavy letter's a, rh, oi, ch, dj: "qul aʿúdhu birobbi l-falaq"), and no spaces ("alhamdu lillah", "al-hamdulillah"). A match where the verse starts comes first, then one where a
     word starts, then the rest, each in the Quran's order */
  const soundKey = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʿʾ'`’\-.,!?;:]/g, ' ')
    .replace(/dj/g, 'j').replace(/ch/g, 'sh').replace(/rh/g, 'kh').replace(/ee/g, 'i').replace(/oo|ou/g, 'u').replace(/oi|ay/g, 'ai').replace(/aw/g, 'au')
    .replace(/e/g, 'i').replace(/o/g, 'a').replace(/q/g, 'k').replace(/dh|z/g, 'z').replace(/th/g, 's').replace(/\s+/g, '').replace(/(.)\1+/g, '$1');
  const SOUND_LEAST = 7;   // letters: shorter ("allah", "man") is in too many verses to find one
  // what is searched by sound: letters only once the key has forgiven marks, accents, ’ and full stops ("qul huwa
  // llāhu aḥad", "llóhu", "inna a’tayna", "Qul huwa Allahu ahad."; review 147: only plain a–z was); no digits, no Arabic
  const soundAsked = q => { const k = soundKey(q); return k.length >= SOUND_LEAST && /^[a-z]+$/.test(k) && !/\d/.test(q); };
  function soundIndex(all) {   // all[n - 1][v - 1]: the verse's transliteration
    const idx = [], keyed = new Map();   // each word keyed once (77,000 words, 18,000 different)
    all.forEach((vs, i) => vs.forEach((t, j) => {
      const starts = new Set(); let key = '';   // and where each word starts in the verse's key
      for (const w of t.split(/\s+/)) {
        let kw = keyed.get(w); if (kw === undefined) keyed.set(w, kw = soundKey(w));
        if (!kw) continue;
        if (kw[0] === key[key.length - 1]) { starts.add(key.length - 1); key += kw.slice(1); }   // "fī l-" + "lawḥ": the doubled letter is one
        else { starts.add(key.length); key += kw; }
      }
      idx.push({ n: i + 1, v: j + 1, text: t, key, starts });
    }));
    return idx;
  }
  function soundFind(idx, q) {
    const k = soundKey(q);
    if (!soundAsked(q)) return [];
    const hits = [];
    for (const x of idx) {
      const at = x.key.indexOf(k);
      // a word that ends in the letter the next begins with is one letter here ("ṣirāṭa lladhīna": "alladhina" starts a word)
      if (at >= 0) hits.push({ n: x.n, v: x.v, text: x.text, rank: at === 0 ? 0 : x.starts.has(at) || x.starts.has(at + 1) ? 1 : 2 });
    }
    // from inside a word only when nothing starts a verse or a word ("inna a'tayna": 108:1, not eleven "…inna" inside words)
    return (hits.some(x => x.rank < 2) ? hits.filter(x => x.rank < 2) : hits).sort((a, b) => a.rank - b.rank || a.n - b.n || a.v - b.v);
  }
  // the name, as the list finds it (spelling forgiven: "rehman 13", "yaseen 1"), then the verse; "versículo" as in Portuguese
  function namedVerse(q, index) {   // q comes from verseQuery, its accents already gone
    const m = q.match(NAME_VERSE);
    if (!m || NOT_A_NAME.test(m[1])) return null;
    const one = surahNamed(index, m[1]), v = Number(m[2]);
    return one && v >= 1 ? { n: one.n, v } : null;
  }
  /* a juz asked for: "juz 30", "juz' 30", "para 30", "parte 30"; "juz amma" is 30 */
  function juzQuery(f) {
    const q = String(f).trim().toLowerCase();
    if (/^(juz|para)[\s'’]*amm?a$/.test(q)) return 30;
    const m = q.match(/^(?:juz|jus|para|parte|ajza)[\s'’.]*(\d{1,2})$/);
    const n = m && Number(m[1]);
    return n >= 1 && n <= 30 ? n : 0;
  }
  /* a saved verse's note (what the teacher said): written in a field that grows to show it whole, on the Quran page and at
     the verse, and shown under the verse where it is recited (review 136) */
  function noteBox(key) {
    const fit = () => { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = t.scrollHeight + 2 + 'px'; };
    const t = h('textarea', { class: 'input saved-note', rows: 1, maxlength: 500, placeholder: 'Add a note (what your teacher said…)', 'aria-label': `Note for ${key}`,
      oninput: () => { fit(); store().qSaveNote(key, t.value.trim()); showNotes(key); } });
    t.value = (store().qSaved(key) || {}).note || '';
    requestAnimationFrame(fit);  // its height is known once it is on the page
    t.fit = fit;
    return t;
  }
  function noteLine(key) {
    const s = store().qSaved(key);
    return h('p', { class: 'verse-note', 'data-key': key, hidden: !(s && s.note) }, h('span', { 'aria-hidden': 'true' }, '★ '), h('span', null, s ? s.note : ''));
  }
  function showNotes(key) {
    const s = store().qSaved(key), note = (s && s.note) || '';
    document.querySelectorAll(`.verse-note[data-key="${key}"]`).forEach(el => { el.hidden = !note; el.lastChild.textContent = note; });
  }
  /* search that forgives spelling: "yasin" finds Ya-Sin, "ikhlas" finds Al-Ikhlas */
  const norm = x => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u0600-\u06ff]/g, '');
  const matches = (m, f) => { const q = norm(f); return !q || [m.name, m.en, m.pt, m.ar, ...(ALIASES[m.n] || [])].some(t => norm(t).includes(q)) || String(m.n) === f.trim()
    || (q.length >= 4 && (SPELLED[m.n] || []).some(t => t.startsWith(q))); };
  /* other spellings, too short in consonants to be found like "rehman" (review 137); from their start and 4 letters only,
     as "you", "use" and "see" are inside them */
  const SPELLED = { 12: ['yousuf', 'yousef'], 21: ['anbiya'], 23: ['muminoon'], 36: ['yaseen'], 78: ['nabaa'] };
  // other names people use (the name's own spellings, "fatiha", "yasin", "dahr", are found from it)
  const ALIASES = { 1: ['alhamd'], 9: ['baraah'], 17: ['bani israil'], 40: ['mumin'], 67: ['tabarak'], 76: ['ad-dahr'], 78: ['amma'], 94: ['inshirah', 'alam nashrah'], 111: ['lahab', 'tabbat'], 112: ['tawhid', 'qul huwa'] };
  /* the same name spelled another way: "ikhlass", "falak", "kauthar", "rehman" (two-consonant ones, "yaseen", by SPELLED). Compare the consonants:
     no article, th/dh/kh/gh/sh/q folded, vowels and doubled letters dropped */
  const ARTICLE = /^(al|an|ar|as|ash|at|ad|az|adh)(?=[a-z]{3})/;
  const fold = x => x.replace(/th/g, 's').replace(/dh/g, 'z').replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/sh/g, 's').replace(/q/g, 'k').replace(/ph/g, 'f')
    .replace(/[aeiouwy]/g, '').replace(/(.)\1+/g, '$1');
  const skel = x => fold(norm(x).replace(ARTICLE, ''));
  const bare = x => norm(x).replace(ARTICLE, '');
  // a leading an-/as- may be the name's own letters ("anbiya", "ashams"), not the article: try both
  const skels = x => [...new Set([skel(x), fold(norm(x))])];
  const bares = x => [...new Set([bare(x), norm(x)])];
  // best first: the name itself or another name it goes by, whole ("amma": An-Naba before Muhammad, review 138), then a name
  // that contains it, then a meaning that does
  const rank = (m, f) => { const q = bare(f); return [m.name, ...(ALIASES[m.n] || []), ...(SPELLED[m.n] || [])].some(t => bare(t) === q) ? 0 : norm(m.name).includes(norm(f)) ? 1 : 2; };
  function lev(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return d[b.length];
  }
  const dist = (m, f) => Math.min(...[m.name, ...(ALIASES[m.n] || [])].flatMap(t => bares(t).flatMap(a => bares(f).map(b => lev(a, b)))));
  // two letters left of a long word ("Moses" → "ms") are too few to guess from: they matched Al-Masad
  const near = (m, f) => /[a-z]/.test(f) && skels(f).some(q => q.length >= 2 && (q.length >= 3 || norm(f).length <= 4) && [m.name, ...(ALIASES[m.n] || [])].some(t => skels(t).some(k => k.startsWith(q))));
  /* the surahs a search names, best first: as typed, then a name one letter away ("saff": As-Saffat, then As-Saf);
     or, with none as typed, the same name spelled another way */
  function findSurahs(items, f) {
    const exact = items.filter(x => matches(x, f)).sort((a, b) => rank(a, f) - rank(b, f));
    const close = items.filter(x => near(x, f)).sort((a, b) => dist(a, f) - dist(b, f));
    return exact.length ? [...exact, ...close.filter(x => !exact.includes(x) && dist(x, f) <= 1)] : close;
  }
  /* the one surah a name before a verse number means, or none if it could be several. The number makes it a surah's name,
     so two consonants that are a whole name are enough here ("yaseen 1": Ya-Sin; "moses 5" stays nothing) */
  function surahNamed(index, f) {
    const exact = index.filter(x => matches(x, f));
    if (exact.length) return exact.length === 1 ? exact[0] : exact.find(x => rank(x, f) === 0) || null;
    const whole = x => skels(f).some(q => q.length === 2 && [x.name, ...(ALIASES[x.n] || [])].some(t => skels(t).includes(q)));
    const close = index.filter(x => near(x, f) || whole(x)).sort((a, b) => dist(a, f) - dist(b, f));
    return close.length === 1 || (close.length > 1 && dist(close[0], f) < dist(close[1], f)) ? close[0] : null;
  }
  function knownPicker(index, onDone) {
    const list = [1, ...Array.from({ length: 37 }, (_, i) => 114 - i), 67, 36, 55, 56, 18, 32, 76, 62, 63, 2].map(n => index.find(m => m.n === n)).filter(Boolean);
    const others = index.filter(m => isKnown(m.n) && !list.includes(m));
    const chosen = new Set(index.filter(m => isKnown(m.n)).map(m => m.n));
    const before = new Set(chosen);
    const dlg = h('dialog', { class: 'sheet known-sheet', 'aria-label': 'Surahs you already know' });
    const chip = m => h('button', { type: 'button', class: 'kchip', 'aria-pressed': String(chosen.has(m.n)), onclick: e => {
      chosen.has(m.n) ? chosen.delete(m.n) : chosen.add(m.n);
      e.currentTarget.setAttribute('aria-pressed', String(chosen.has(m.n)));
      count.textContent = chosen.size ? `${chosen.size} selected` : 'None selected';
    } }, h('span', { class: 'snum' }, m.n), h('b', null, m.name), h('span', { class: 'ar' }, m.ar));
    const count = h('span', { class: 'small muted' }, chosen.size ? `${chosen.size} selected` : 'None selected');
    // the usual ones first; search finds any of the 114
    const usual = h('div', null,
      h('div', { class: 'kchips' }, list.map(chip)),
      others.length ? [h('div', { class: 'eyebrow', style: { marginTop: '14px' } }, 'Also marked'), h('div', { class: 'kchips' }, others.map(chip))] : null);
    const results = h('div', { class: 'kchips', hidden: true });
    const find = h('input', { class: 'input known-find', type: 'search', placeholder: 'Find another surah: name or number', oninput: e => {
      const f = e.target.value.trim().toLowerCase();
      usual.hidden = !!f; results.hidden = !f;
      if (!f) return;
      const hits = index.filter(m => matches(m, f));
      results.replaceChildren(...(hits.length ? hits.map(chip) : [h('p', { class: 'small muted' }, 'No surah matches.')]));
    } });
    const close = () => { dlg.close(); dlg.remove(); };
    const save = () => {
      const added = [...chosen].filter(n => !before.has(n));
      const removed = [...before].filter(n => !chosen.has(n));
      if (removed.length && !confirm(`Take ${removed.length === 1 ? Q.quran.meta(removed[0]).name : removed.length + ' surahs'} off your memorized list? Verses you learned line by line stay.`)) return;
      const snaps = {};
      added.forEach(n => { snaps[n] = store().qMemorizeSurah(n, Q.quran.meta(n).verses); });
      removed.forEach(n => store().qUnmemorizeSurah(n, Q.quran.meta(n).verses));
      close();
      onDone();
      if (added.length) Q.toast(`${added.length} ${added.length === 1 ? 'surah' : 'surahs'} marked as memorized`, { label: 'Undo', fn: () => {
        added.slice().reverse().forEach(n => store().qRestoreSurah(n, Q.quran.meta(n).verses, snaps[n])); onDone();
      } });
    };
    dlg.append(
      h('div', { class: 'sheet-head' },
        h('div', null, h('h2', null, 'Surahs you already know'), h('p', { class: 'small muted' }, `${Q.tapWord} the ones you can recite by heart; ${Q.tapWord.toLowerCase()} again to take one off. Suggestions use their words.`)),
        h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': 'Close', onclick: close }, '✕')),
      h('div', { class: 'sheet-body' }, find, results, usual),
      h('div', { class: 'sheet-foot' }, count, h('div', { class: 'row' },
        h('button', { class: 'btn ghost', type: 'button', onclick: close }, 'Cancel'),
        h('button', { class: 'btn primary', type: 'button', onclick: save }, 'Save'))));
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
    document.body.append(dlg);
    dlg.showModal();
  }

  /* one suggestion: name, what it is about, and why it is suggested */
  function suggestion(meta, why) {
    const info = Q.SURAH_INFO[meta.n] || {};
    return h('a', { class: 'sugg', href: '#surah-' + meta.n },
      h('span', { class: 'snum' }, meta.n),
      h('span', { class: 'sugg-main' },
        h('span', { class: 'sugg-title' }, h('b', null, meta.name), h('span', { class: 'small muted' }, `${Q.quran.metaName(meta)} · ${meta.verses} verses`)),
        info.about ? h('span', { class: 'sugg-about' }, info.about) : null,
        why ? h('span', { class: 'sugg-why' }, why) : null),
      h('span', { class: 'ar sname' }, meta.ar));
  }

  /* "Up next": what to memorize next, by path, length, familiar words or topic.
     opts: { alive() → bool, onChange() after marking known surahs, skip: surah shown elsewhere, title, size } */
  function nextPanel(index, opts = {}) {
    let pick = Q.storage.get('huruf.nextBy', 'suggested');
    let topic = Q.storage.get('huruf.nextTopic', 'tawhid');
    let more = 0;
    const alive = opts.alive || (() => true);
    const size = opts.size || 6;
    const render = () => (opts.onChange ? opts.onChange() : draw());
    const box = h('section', { class: 'card stack next-panel' });
    const draw = () => {
      const open = index.filter(m => !isKnown(m.n) && m.n !== opts.skip);
      const fam = familiarity(index);
      let items = [], note = null;
      if (pick === 'suggested') {
        const order = [...PATH, ...index.slice().sort((a, b) => a.words - b.words).map(m => m.n)];
        items = [...new Set(order)].map(n => index.find(m => m.n === n)).filter(m => m && !isKnown(m.n) && m.n !== opts.skip)
          .map(m => [m, (Q.SURAH_INFO[m.n] || {}).why || null]);
      } else if (pick === 'short') {
        items = open.slice().sort((a, b) => a.words - b.words).map(m => [m, `${m.words} words`]);
      } else if (pick === 'familiar') {
        if (!vocab) {
          note = h('p', { class: 'muted' }, 'Loading…');
          loadVocab().then(() => { if (alive) draw(); }).catch(() => { note.textContent = 'Could not load the word lists. Check your connection.'; });
        } else if (!fam) {
          note = h('div', { class: 'stack', style: { gap: '8px' } }, h('p', { class: 'muted' }, 'Once you know a surah or two, this shows which surahs use the most words you have already learned.'),
            h('button', { class: 'btn', type: 'button', onclick: () => knownPicker(index, render) }, 'Mark surahs you know'));
        } else {
          items = open.slice().sort((a, b) => (fam.share[b.n] - fam.share[a.n]) || a.words - b.words)
            .map(m => [m, `${Math.round(fam.share[m.n] * 100)}% of its words are in surahs you know`]);
        }
      } else {
        items = open.filter(m => ((Q.SURAH_INFO[m.n] || {}).t || []).includes(topic)).sort((a, b) => a.words - b.words).map(m => [m, null]);
        if (!items.length) note = h('p', { class: 'muted' }, 'You know every surah on this topic. Mā shāʾ Allāh.');
      }
      const shown = items.slice(0, size + more);
      const by = h('div', { class: 'seg', role: 'group', 'aria-label': 'Suggest by' }, [['suggested', 'Suggested'], ['short', 'Shortest'], ['familiar', 'Words you know'], ['topic', 'By topic']].map(([id, label]) =>
        h('button', { type: 'button', 'aria-pressed': String(pick === id), onclick: () => { pick = id; more = 0; Q.storage.set('huruf.nextBy', id); draw(); } }, label)));
      const topics = pick === 'topic' ? h('div', { class: 'chips topic-chips' }, Q.SURAH_TOPICS.map(t =>
        h('button', { type: 'button', class: 'chip', 'aria-pressed': String(topic === t.id), onclick: () => { topic = t.id; more = 0; Q.storage.set('huruf.nextTopic', t.id); draw(); } }, t.label))) : null;
      box.replaceChildren(
        h('div', { class: 'card-head' }, h('h2', null, opts.title || 'What to memorize next'),
          opts.knownBtn === false ? null : h('button', { class: 'btn sm', type: 'button', onclick: () => knownPicker(index, render) }, 'I already know some')),
        by, topics,
        note,
        shown.length ? h('div', { class: 'suggs' }, shown.map(([m, why]) => suggestion(m, why))) : null,
        items.length > shown.length ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { more += size; draw(); } }, `Show more (${items.length - shown.length})`) : null);
    };
    draw();
    return box;
  }

  /* the next surah to learn on the usual path, skipping ones you know */
  function nextOnPath(index, skip) {
    const order = [...PATH, ...index.slice().sort((a, b) => a.words - b.words).map(m => m.n)];
    const n = order.find(x => x !== skip && !isKnown(x));
    return n ? index.find(m => m.n === n) : null;
  }
  Q.surahLib = { PATH, isKnown, knownPicker, nextPanel, nextOnPath, loadVocab };

  /* Back from what a search found comes back to the search (review 140: the box was empty and the verses gone, each
     return asked the network again): what was searched, how many verses were shown and where the page was, kept for the
     tab and used once; and each search's answer kept for the visit */
  const vsCache = new Map();
  let soundIdx = null;   // the sound search's index, made once from data/sound/verses.json
  const BACK = 'alif.qsearch';
  const takeBack = () => { try { const b = JSON.parse(sessionStorage.getItem(BACK) || 'null'); sessionStorage.removeItem(BACK); return b; } catch (e) { return null; } };
  const keepBack = b => { try { sessionStorage.setItem(BACK, JSON.stringify(b)); } catch (e) { /* private mode */ } };
  // only while you are on what you opened from it (a surah's pages): gone anywhere else, the Quran tab opens on the list
  // (review 141: Learn, Progress, then Quran brought back "kahf 10")
  window.addEventListener('hashchange', () => { if (!/^#surahs?(-|$)/.test(location.hash)) { try { sessionStorage.removeItem(BACK); } catch (e) { /* private mode */ } } });

  Q.views.surahs = function (root) {
    loading(root);
    let alive = true;
    Q.quran.loadIndex().then(index => { if (alive) render(index); }).catch(e => alive && failed(root, e));
    let sort = Q.storage.get('huruf.surahSort2', 'mushaf');
    let backTo = takeBack();   // { q, shown, y }, coming back from a search
    let filter = backTo && backTo.q || '';
    let hideLearned = Q.storage.get('huruf.hideLearned', false);

    function render(index) {
      const revise = store().qReviseList();
      const memorizedAny = Object.keys(store().state.quran.v).length > 0;
      const reviewCard = !memorizedAny || !store().remindOn() ? null : h('section', { class: 'card review-cta' + (revise.length ? ' has-due' : '') },
        h('div', { class: 'stack', style: { gap: '4px' } },
          h('b', null, revise.length ? `${revise.length} ${revise.length === 1 ? 'surah' : 'surahs'} to revise` : 'Revise'),
          h('span', { class: 'small muted' }, 'Recite what you have memorized, so it stays.')),
        h('a', { class: 'btn' + (revise.length ? ' primary' : ''), href: '#review' }, 'Revise'));

      const knownCount = index.filter(m => isKnown(m.n)).length;

      const rows = h('div', { class: 'srows' });
      // leaving by something the search found: how to come back to it
      rows.addEventListener('click', e => { if (filter.trim() && e.target.closest('a')) keepBack({ q: filter, shown: rows.querySelectorAll('.verse-hit').length, y: window.scrollY }); }, true);
      const hiddenNote = h('p', { class: 'small muted hidden-note' });
      const renderRows = () => {
        let items = index.slice();
        if (sort === 'short') items.sort((a, b) => a.words - b.words);
        // "surah mulk", "sura 18", "sūrat al-kahf": the word surah itself is not part of the name
        const said = filter.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const named = SURAH_SAID.test(said);
        const f = named ? said.replace(SURAH_SAID, '') : filter.trim().toLowerCase();
        if (f) items = findSurahs(items, f);
        const learned = items.filter(m => isKnown(m.n)).length;
        if (hideLearned) items = items.filter(m => !isKnown(m.n));
        hiddenNote.textContent = hideLearned && learned ? `${learned} memorized ${learned === 1 ? 'surah' : 'surahs'} hidden` : '';
        rows.replaceChildren(...items.map(meta => {
          const sum = store().qSummary(meta.n, meta.verses);
          const known = isKnown(meta.n);
          const status = known ? 'memorized' : (sum.mem || sum.learning) ? 'learning' : 'new';
          return h('a', { class: 'srow' + (known ? ' learned' : ''), href: '#surah-' + meta.n },
            h('span', { class: 'snum' }, meta.n),
            h('span', { class: 'srow-name' }, h('b', null, meta.name), h('span', { class: 'small muted' }, Q.quran.metaName(meta))),
            h('span', { class: 'small muted num' }, meta.verses + ' verses'),
            status === 'new' ? h('span') : status === 'memorized' ? h('span', { class: 'qchip memorized' }, '✓ Memorized') : h('span', { class: 'qchip learning' }, `${sum.mem + sum.learning} of ${sum.count}`),
            h('span', { class: 'ar sname' }, meta.ar));
        }));
        // "page 50" (or just 50): the page of the printed mushaf, opened at its first verse
        // "2:255", "2 255" or "kursi": that verse, opened where it is
        const vq = verseQuery(filter, index);
        const vm = vq && index.find(m => m.n === vq.n);
        if (vm) {
          const ok = (vq.to || vq.v) <= vm.verses;
          rows.prepend(h('a', { class: 'srow page-row', href: '#surah-' + vm.n, onclick: e => {
            e.preventDefault(); if (!ok) return;
            // a range: those verses to play, for this visit, as from a link (your chosen verses left alone)
            Q.goAt(vm.n, vq.v, vq.to ? { to: vq.to, link: true, via: 'the search' } : undefined);
          } },
            h('span', { class: 'snum' }, '▤'),
            h('span', { class: 'srow-name' }, h('b', null, `${vm.name} ${vm.n}:${vq.v}${vq.to ? '–' + vq.to : ''}`),
              h('span', { class: 'small muted' }, ok ? (vq.name || (vq.to ? `Open with verses ${vq.v}–${vq.to} to play` : 'Open at this verse')) : `${vm.name} has ${vm.verses} verses`))));
        }
        // "juz 30" (or para 30): where that juz begins
        const jq = juzQuery(filter);
        const jm = jq && index.find(m => (m.jz || []).some(([, j]) => j === jq));
        if (jm) {
          const v = jm.jz.find(([, j]) => j === jq)[0];
          rows.prepend(h('a', { class: 'srow page-row', href: '#surah-' + jm.n, onclick: e => {
            e.preventDefault(); Q.goAt(jm.n, v);
          } },
            h('span', { class: 'snum' }, '▤'),
            h('span', { class: 'srow-name' }, h('b', null, 'Juz ' + jq), h('span', { class: 'small muted' }, `begins at ${jm.name}${v > 1 ? ' ' + jm.n + ':' + v : ''}`))));
        }
        const pg = named ? 0 : pageQuery(filter);   // "surah 18" is the surah, not page 18
        const pm = pg && index.find(m => m.p && m.p[0] <= pg && pg <= m.p[1]);
        if (pm) {
          const row = h('a', { class: 'srow page-row', href: '#surah-' + pm.n, onclick: async e => {
            e.preventDefault();
            let v = 1;
            try { const doc = await Q.quran.load(pm.n); const at = (doc.pages || []).find(([, p]) => p === pg); if (at) v = at[0]; } catch (err) { /* offline: the surah's start */ }
            Q.goAt(pm.n, v);
          } },
            h('span', { class: 'snum' }, '▤'),
            h('span', { class: 'srow-name' }, h('b', null, 'Page ' + pg), h('span', { class: 'small muted' }, 'of the mushaf, in ' + pm.name)));
          if (/^\d+$/.test(filter.trim())) rows.append(row); else rows.prepend(row);   // a bare number is a surah first
        }
        if (!items.length && !pm && !jm && !vm) rows.append(h('p', { class: 'empty' }, 'No surah matches “' + filter + '”.'));
        const searching = verseSearch(rows, pm || jm || vm ? '' : filter, items.length > 0);
        if (backTo && !searching) { const y = backTo.y; backTo = null; requestAnimationFrame(() => window.scrollTo(0, y)); }
      };
      /* a word or two ("patience", "parents"): the verses whose meaning mentions it, in the translation these pages show.
         English: alquran.cloud's search of Saheeh International. Português (or a word with accents, which can only be
         Portuguese): Helmi Nasr's meanings searched on the phone, with or without the accents ("paciencia" finds paciência),
         offline once they have been fetched. Asked only after you stop typing. */
      let vsTimer = null, vsAsked = 0;
      function wordRe(q) {
        const t = q.trim().toLowerCase().replace(/[^a-z' -]/g, '').replace(/\s+/g, '\\s+'), last = t.slice(-1);
        const stem = /[^e]e$/.test(t) ? t.slice(0, -1) + 'e?' : t + (/[bdgklmnprt]/.test(last) ? last + '?' : '');   // believ(e)ing, sin(n)ers; see, bee keep theirs
        // after a vowel only: (believ)ed, freed, believer(s), seen, known; "ly" on a longer word (kindly, not early from ear)
        // and the words made from it: children, punishment, judg(e)ment, prophethood (review 120: "child" found 12 verses of 107)
        const ends = ['s', 'es', 'ed', 'er', 'ers', 'ing', 'ings', 'ness', 'en', 'ful', 'ren', 'ment', 'ments', 'hood'].concat(/[aeiouwy]$/.test(t) ? ['d', 'r', 'rs', 'n'] : [], t.length > 3 ? ['ly'] : []);
        // and not a word of its own that only looks made from it (review 127: "bee" found 285 verses with been, being)
        const own = { be: ['been', 'being'], seed: ['seed', 'seeds'], manner: ['manner', 'manners'], former: ['former'], even: ['even'], ever: ['ever'], witness: ['witness'] };
        // a single word only: a phrase ("ever-living", "even if") is matched as written, so "been" can never pass for "bee of"
        const not = /^[a-z']+$/.test(t) ? Object.entries(own).filter(([w, ws]) => w !== t && !ws.includes(t)).flatMap(([, ws]) => ws) : [];   // never a form of the word asked for (review 130: "seeds", "being")
        // and the words the translation joins ("Hellfire", 30 verses that say neither hell nor fire alone: review 134)
        const joined = { hell: ['hellfire'], fire: ['hellfire'] }[t] || [];
        // one syllable ending in one vowel and one consonant doubles it before a vowel: starring, ridding, sinners; so
        // "star" must not find staring (from stare), nor "rid" riding (review 134)
        const core = /^[^aeiou]*[aeiou][bdgklmnprt]$/.test(t)
          ? `${t}(${ends.filter(e => !/^[aeiou]/.test(e)).join('|')})?|${t}${last}(${ends.filter(e => /^[aeiou]/.test(e)).join('|')})`
          : `${stem}(${ends.join('|')})?`;
        return new RegExp(`\\b(?:${not.length ? `(?!(?:${not.join('|')})\\b)` : ''}(?:${core})${joined.map(j => '|' + j).join('')})\\b`, 'i');
      }
      /* Portuguese, on text without its accents (plain()): the word and its plural (pai, pais; oração, orações; animal,
         animais; homem, homens; mulher, mulheres), not a longer word (mar, not Maria or marido) */
      const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      function ptWordRe(q) {
        const t = plain(q).trim().replace(/[^a-z' -]/g, '').replace(/\s+/g, '\\s+');
        const forms = [t + '(s|es)?'];
        if (/ao$/.test(t)) forms.push(t.slice(0, -2) + '(oes|aes)');
        if (/[aeiou]l$/.test(t)) forms.push(t.slice(0, -1) + 'is');
        if (/m$/.test(t)) forms.push(t.slice(0, -1) + 'ns');
        return new RegExp(`(^|[^a-z])(${forms.join('|')})(?![a-z])`);
      }
      async function ptMatches(q) {
        const all = await Q.quran.ptAll(), word = ptWordRe(q), m = [];
        all.forEach((vs, i) => { if (vs) vs.forEach((text, j) => { if (word.test(plain(text))) m.push({ n: i + 1, v: j + 1, text }); }); });
        return { m, missing: all.filter(vs => !vs).length };
      }
      /* a plural not made by an ending (the service matches letters, so "wife" never reaches "wives"): both are asked for */
      const PLURALS = { man: 'men', woman: 'women', wife: 'wives', foot: 'feet', tooth: 'teeth', life: 'lives', leaf: 'leaves', wolf: 'wolves', thief: 'thieves', brother: 'brethren', half: 'halves' };
      /* and a past not made by an ending ("hear": 16 verses say only "heard", 72:1; "know": 24 only "knew"; review 134) */
      const PASTS = { hear: 'heard', know: 'knew', see: 'saw', give: 'gave', come: 'came', forgive: 'forgave' };
      async function enMatches(q) {
        const ask = async q => {
          let d = null;
          try {
            const res = await fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(q)}/all/en.sahih`, { signal: window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });   // a service that never answers gets an answer from us
            d = res.ok ? await res.json() : (res.status === 404 ? { data: { count: 0, matches: [] } } : null);
          } catch (e) { d = null; }
          // the search matches inside words ("ant" in servant, "fig" in fight): keep the verses with the word itself, or with
          // a common ending ("pray": prayer, prayed; "believe": believers, believing; "forgive": forgiveness; "sin": sinners)
          const word = wordRe(q);
          return d && d.data && Array.isArray(d.data.matches) ? d.data.matches.filter(x => word.test(String(x.text || ''))).map(x => ({ n: x.surah && x.surah.number, v: x.numberInSurah, text: String(x.text || '') })) : null;
        };
        const w = q.trim().toLowerCase(), formIn = map => map[w] || Object.keys(map).find(k => map[k] === w), pl = formIn(PLURALS) || formIn(PASTS);
        const [one, other] = await Promise.all([ask(q), pl ? ask(pl) : null]);
        const m = one && other ? [...one] : one || other;
        if (one && other) {   // joined, each verse once, in the Quran's order
          const seen = new Set(one.map(x => x.n + ':' + x.v));
          other.forEach(x => { if (!seen.has(x.n + ':' + x.v)) m.push(x); });
          m.sort((a, b) => a.n - b.n || a.v - b.v);
        }
        // one of the two not answering (a weak signal): what came, and which form is missing, never a part shown as all
        const lacking = pl && m && !(one && other) ? (one ? pl : q.trim().toLowerCase()) : null;
        return { m, missing: m ? 0 : 114, lacking };
      }
      function verseSearch(rows, q, named) {
        clearTimeout(vsTimer); const my = ++vsAsked;
        q = q.trim();
        const latin = /^[a-z' -]+$/i.test(q), pt = Q.quran.lang() === 'pt' || (!latin && /^[a-zà-öø-ÿ' -]+$/i.test(q));
        const meant = latin || pt, soundy = !named && soundAsked(q);   // "qul huwa llāhu aḥad": by its sound only
        if (q.length < 3 || !(meant || soundy)) return false;
        const lang = pt ? 'Portuguese' : 'English';
        const looking = () => h('p', { class: 'small muted' }, `Looking for verses that mention “${q}”…`);
        // two parts, each filled when its own answer comes (review 147: the meaning's waited for the sound file, 20 s on a
        // slow one, for ever on a stalled one): what it sounds like, from the file on the phone; what it means, often online
        const soundBox = h('div'), meanBox = h('div', null, meant ? looking() : null);
        const box = h('div', { class: 'verse-hits' }, soundBox, meanBox);
        rows.append(box);
        let heard = [];
        // "no verse means it", "did not answer": no news once the verse was found by its sound
        const none = (...kids) => { const p = h('p', { class: 'small muted verse-none' }, ...kids); p.hidden = heard.length > 0; return p; };
        // a search that did not answer: Try again, and by itself once the phone is back online (review 140: only retyping did)
        const again = () => {
          const b = h('button', { class: 'btn ghost sm verse-again', type: 'button', onclick: () => { if (my !== vsAsked || !box.isConnected) return; if (meant) { meanBox.replaceChildren(looking()); go(); } else { meanBox.replaceChildren(); hear(); } } }, 'Try again');
          window.addEventListener('online', () => { if (b.isConnected) b.click(); }, { once: true });
          return b;
        };
        const key = (pt ? 'pt:' : 'en:') + q.toLowerCase();
        // and by how it sounds ("qul huwa allahu ahad"; review 146): on the phone once the file is there, so offline too
        const sounds = async () => {
          if (!soundy) return [];
          const all = await Q.quran.soundAll();
          if (all && !soundIdx) soundIdx = soundIndex(all);
          return soundIdx ? soundFind(soundIdx, q) : null;   // null: no file yet (no connection)
        };
        const name = n => (index.find(x => x.n === n) || {}).name || 'Surah ' + n;
        const row = ({ n, v, text }) => h('a', { class: 'srow page-row verse-hit', href: `#surah-${n}-${v}`, onclick: e => {
          e.preventDefault(); Q.goAt(n, v);
        } },
          h('span', { class: 'snum ayah', 'aria-hidden': 'true' }, Q.toArabicDigits(v)),   // the verse's number in its marker, as in the mushaf
          h('span', { class: 'srow-name' }, h('b', null, `${name(n)} ${n}:${v}`), h('span', { class: 'small muted' }, text)));
        // what it sounds like comes first: a phrase that long that starts a word in a verse is what was recited
        // (no English phrase tried does: "fear allah", "the day of judgement"); ten at most, a common one asks for more words
        const SHOWN = 10;
        const soundList = heard => !heard.length ? null : h('div', { class: 'stack sound-hits' }, h('p', { class: 'eyebrow' }, `Verses that sound like “${q}” · ${heard.length}`),
          ...heard.slice(0, SHOWN).map(row),
          heard.length > SHOWN ? h('p', { class: 'small muted' }, `and ${heard.length - SHOWN} more: a few more words find the one you mean.`) : null);
        const hear = () => sounds().catch(() => null).then(found => {
          if (my !== vsAsked || !box.isConnected) return;
          if (!meant && !(found && found.length)) {   // searched by its sound alone, and not found (or no file: no connection)
            meanBox.replaceChildren(h('p', { class: 'small muted' }, found ? `No verse sounds like “${q}”.` : 'Searching by sound needs a connection the first time. ', found ? null : again()));
            return;
          }
          if (!found || !found.length) return;
          heard = found; soundBox.replaceChildren(soundList(found));
          meanBox.querySelectorAll('.verse-none').forEach(p => { p.hidden = true; });
        });
        const go = async () => {
          const { m, missing, lacking } = vsCache.get(key) || await (pt ? ptMatches(q) : enMatches(q)).catch(() => ({ m: null, missing: 114 }));   // never a box left saying "Looking…"
          if (m && !missing && !lacking) vsCache.set(key, { m, missing, lacking });   // a whole answer only
          if (my !== vsAsked || !box.isConnected) return;
          const back = backTo; backTo = null;
          const offline = navigator.onLine === false;
          if (!m || (!m.length && (missing || lacking))) {
            meanBox.replaceChildren(none(offline ? 'Searching the verses needs a connection the first time: it searches again once you are back online. ' : 'The verse search did not answer. ', again()));
            return;
          }
          if (!m.length && named) { box.remove(); return; }   // a surah's name: no need to say no verse says it
          if (!m.length) { meanBox.replaceChildren(none(`No verse mentions “${q}” in the ${lang} meaning.`)); return; }
          // thirty at a time, in the Quran's order: a common word (misericórdia, 142) reaches the short surahs too
          let shown = 0;
          const moreBtn = h('button', { class: 'btn ghost sm verse-more', type: 'button', onclick: () => { more(); } });
          const more = () => {
            const next = m.slice(shown, shown + 30); shown += next.length;
            moreBtn.before(...next.map(row));
            const left = m.length - shown;
            if (left > 0) moreBtn.textContent = `Show ${Math.min(30, left)} more · ${left} left`; else moreBtn.remove();
          };
          const surahs = new Set(m.map(x => x.n)).size;
          meanBox.replaceChildren(h('p', { class: 'eyebrow' }, `Verses that mention “${q}” · ${m.length}${surahs > 1 ? ' in ' + surahs + ' surahs' : ''}`),
            lacking ? h('p', { class: 'small muted' }, `Not yet the verses that say “${lacking}”: the search did not answer for it. `, again()) : null,
            moreBtn,
            missing ? h('p', { class: 'small muted' }, `${missing} ${missing === 1 ? 'surah' : 'surahs'} could not be searched with no connection.`) : null);
          more();
          if (back) {   // back from one of them: as many shown as before, and the page where it was
            while (shown < back.shown && moreBtn.isConnected) more();
            requestAnimationFrame(() => window.scrollTo(0, back.y));
          }
        };
        vsTimer = setTimeout(() => { hear(); if (meant) go(); }, vsCache.has(key) ? 0 : 600);
        return true;
      }
      const search = h('input', { id: 'surah-search', class: 'input', type: 'search', placeholder: `Find a surah, a page (“page 50”) or a word (“${Q.quran.lang() === 'pt' ? 'paciência' : 'patience'}”)`, value: filter, oninput: e => { filter = e.target.value; renderRows(); } });
      const sortSeg = h('div', { class: 'seg' }, [['mushaf', 'Mushaf order'], ['short', 'Shortest first']].map(([val, label]) =>
        h('button', { type: 'button', 'aria-pressed': String(sort === val), onclick: e => { sort = val; Q.storage.set('huruf.surahSort2', val); sortSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); renderRows(); } }, label)));
      const hideToggle = knownCount ? h('label', { class: 'toggle hide-learned' },
        h('input', { type: 'checkbox', checked: hideLearned, onchange: e => { hideLearned = e.target.checked; Q.storage.set('huruf.hideLearned', hideLearned); renderRows(); } }),
        'Hide memorized') : null;
      renderRows();

      // carry on reading where you stopped (or start at the beginning)
      const read = store().state.quran.read;
      const readMeta = read && index.find(x => x.n === read.n);
      const atEnd = readMeta && read.v >= readMeta.verses && read.n < 114;
      const target = readMeta ? (atEnd ? read.n + 1 : read.n) : 1;
      const targetV = readMeta && !atEnd ? read.v : 1;
      const tMeta = index.find(x => x.n === target);
      // verses saved to come back to, the latest first, each with its note (written here)
      const savedList = store().qSavedList();
      const savedCard = !savedList.length ? null : h('section', { class: 'card stack saved-verses' },
        h('div', { class: 'card-head' }, h('h2', null, 'Saved verses'), h('span', { class: 'small muted' }, String(savedList.length))),
        h('div', { class: 'srows' }, savedList.map(({ key }) => {
          const [sn, sv] = key.split(':').map(Number), meta = index.find(x => x.n === sn);
          return h('div', { class: 'saved-row' },
            h('div', { class: 'saved-head' },
              h('a', { class: 'srow page-row', href: `#surah-${sn}-${sv}`, onclick: e => {
                e.preventDefault(); Q.goAt(sn, sv);
              } }, h('span', { class: 'snum' }, '★'), h('span', { class: 'srow-name' }, h('b', null, `${meta ? meta.name : 'Surah ' + sn} ${key}`))),
              h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': `Take ${key} out of Saved verses`, onclick: () => {
                const undo = store().qUnsave(key); Q.go('surahs');
                Q.toast('Taken out of Saved verses', { label: 'Undo', fn: () => { undo(); Q.go('surahs'); } });
              } }, '✕')),
            noteBox(key));
        })));
      const readCard = h('section', { class: 'card read-cta' },
        h('div', { class: 'stack', style: { gap: '2px' } },
          h('b', null, readMeta ? 'Continue reading' : 'Read the Quran'),
          h('span', { class: 'small muted' }, readMeta ? `${tMeta.name}${targetV > 1 ? ', verse ' + targetV : ''}${!atEnd && read.pg ? ' · page ' + read.pg : ''}` : 'From the beginning, in the plain mushaf view or word by word')),
        h('a', { class: 'btn' + (readMeta ? ' primary' : ''), href: '#surah-' + target, onclick: () => Q.openAt(target, targetV) }, readMeta ? 'Continue' : 'Start reading'));

      root.replaceChildren(h('div', { class: 'page quran-page' },
        h('div', { class: 'page-head' }, h('div', null,
          h('h1', null, 'Quran'),
          h('p', null, 'All 114 surahs, to read and listen to with transliteration and meaning. Open any one to memorize it.'))),
        readCard,
        savedCard,
        reviewCard,
        h('section', { class: 'card stack' },
          h('div', { class: 'card-head' }, h('h2', null, 'All 114 surahs'), hideToggle),
          h('div', { class: 'row', style: { justifyContent: 'space-between' } }, search, sortSeg),
          hiddenNote,
          rows)));
    }
    return () => { alive = false; document.querySelectorAll('dialog.known-sheet').forEach(d => d.remove()); };
  };

  /* ---------------- one surah ---------------- */
  Q.views.surah = function (root, n) {
    // a mistyped link (#surah-115): say so, rather than blame the connection
    if (!(n >= 1 && n <= 114)) {
      root.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'card stack' },
        h('h2', null, `There is no surah ${n}`),
        h('p', { class: 'muted' }, 'The Quran has 114 surahs. The link may have a typing mistake.'),
        h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#surahs' }, 'All surahs')))));
      return;
    }
    loading(root);
    let alive = true;
    let cleanup = [];
    Promise.all([Q.quran.loadIndex(), Q.quran.load(n)])
      .then(([, doc]) => prefs().tajweed ? Q.quran.tajweed(n).catch(() => { Q.toast('Tajweed colours could not load: showing the plain text.'); return doc; }) : doc)
      .then(doc => { if (alive) build(doc); }).catch(e => alive && failed(root, e));

    function build(doc) {
      const count = doc.verses.length;
      const last = store().state.quran.last;
      // a surah you are in the middle of memorizing opens on Memorize; others (new or already memorized) on Read
      const sum0 = store().qSummary(n, count);
      let tab = last && last.n === n && last.tab ? last.tab : ((sum0.learning || sum0.mem) && sum0.mem < count ? 'learn' : 'listen');
      let run = null;

      const head = h('div', { class: 'surah-head' });
      const tabsEl = h('div', { class: 'qtabs', role: 'tablist' });
      const bar = h('div', { class: 'card qdisplay' });
      const body = h('div', { class: 'qbody' });
      const barWrap = h('details', { class: 'qdisplay-details' }, h('summary', null, h('span', { class: 'lbl-long' }, 'Reciter, translation and more'), h('span', { class: 'lbl-short' }, 'More ▾')), bar);
      const tools = h('div', { class: 'qtools' }, Q.sizeTools({ translit: prefs().text !== 'arabic' }), barWrap);
      root.replaceChildren(h('div', { class: 'page quran-page' }, head, tabsEl, tools, body));

      /* your own recitation of a surah you memorized, kept in this browser */
      let recorder = null, recTimer = null, recStart = 0, hasKeep = false;
      const keepKey = 'surah:' + n;
      Q.voice.has(keepKey).then(x => { hasKeep = x; renderHead(); }).catch(() => {});
      async function toggleRecord() {
        if (recorder && recorder.recording) {
          const blob = await recorder.stop(); clearInterval(recTimer); recorder = null;
          if (blob && blob.size && hasKeep && !confirm('Keep this new recording instead of the one you saved before?')) { renderHead(); return; }
          if (blob && blob.size) { await Q.voice.save(keepKey, blob); hasKeep = true; const d = store().qDone(n); if (d) { d.rec = Date.now(); store().save(); } Q.toast('Saved. Mā shāʾ Allāh'); }
          renderHead(); return;
        }
        try { Q.audio.stop(); recorder = Q.voice.recorder(); await recorder.start(); }
        catch (e) { recorder = null; Q.toast('Microphone not allowed. Check the browser’s site settings.'); return; }
        recStart = Date.now(); renderHead();
        recTimer = setInterval(() => { const el = head.querySelector('.rec-time'); const s = Math.floor((Date.now() - recStart) / 1000); if (el) el.textContent = mmss(s); }, 500);
      }
      cleanup.push(() => { clearInterval(recTimer); if (recorder) recorder.dispose(); });

      function renderHead() {
        const sum = store().qSummary(n, count);
        const done = store().qDone(n) || (sum.mem === count ? { at: 0 } : null);
        const recording = !!(recorder && recorder.recording);
        const refresh = () => { if (!alive) return; renderHead(); if (tab === 'learn') renderBody(true); };
        const mark = () => {
          const sum = store().qSummary(n, count);
          // half-way through memorizing it: make sure this is meant (Undo is there too)
          if ((sum.mem + sum.learning) > 0 && !confirm(`Mark all ${count} verses of ${doc.name} as memorized? You have learned ${sum.mem + sum.learning} so far.`)) return;
          const before = store().qMemorizeSurah(n, count);
          refresh();
          window.scrollTo({ top: 0, behavior: 'smooth' });   // so you see the ✓ Memorized line
          Q.toast(`${doc.name} marked as memorized`, { label: 'Undo', fn: () => { store().qRestoreSurah(n, count, before); refresh(); Q.toast('Undone'); } });
        };
        const unmark = () => {
          if (!confirm(`Take ${doc.name} off your memorized surahs? Verses you learned line by line stay.`)) return;
          const before = { v: {}, done: store().qDone(n), list: store().state.quran.list.slice() };
          for (let v = 1; v <= count; v++) { const r = store().qVerse(n + ':' + v); before.v[v] = r ? JSON.parse(JSON.stringify(r)) : null; }
          store().qUnmemorizeSurah(n, count);
          refresh();
          Q.toast(`${doc.name} is no longer marked memorized`, { label: 'Undo', fn: () => { store().qRestoreSurah(n, count, before); refresh(); } });
        };
        const state = done
          ? h('div', { class: 'surah-progress done' },
            h('div', { class: 'row done-line' },
              h('span', { class: 'mem-badge' }, '✓ Memorized', done.at ? h('span', { class: 'small' }, ' · ' + Q.fmtDate(new Date(done.at), { month: 'short', day: 'numeric' })) : null),
              h('button', { class: 'btn ghost sm unmark-btn', type: 'button', onclick: unmark, title: 'Take it off your memorized surahs' }, 'Not memorized?')),
            h('div', { class: 'row done-actions' },
              nextLink(),
              Q.voice.canRecord ? [
                hasKeep && !recording ? h('button', { class: 'btn sm', type: 'button', onclick: () => { Q.audio.stop(); Q.voice.play(keepKey); } }, '▶ Your recitation') : null,
                hasKeep && !recording ? h('button', { class: 'btn sm ghost', type: 'button', onclick: async () => { Q.audio.stop(); Q.sendToTeacher(`${doc.name} (${n}), recited from memory`, await Q.voice.get(keepKey), `${Q.slug(doc.name)}-${n}`); } }, 'Send to my teacher') : null,
                h('button', { class: 'btn sm' + (recording ? ' danger' : ' ghost'), type: 'button', onclick: toggleRecord },
                  recording ? [h('i', { class: 'rec-dot', 'aria-hidden': 'true' }), '■ Stop · ', h('span', { class: 'rec-time num' }, '0:00')] : hasKeep ? '● Record again' : '● Record your recitation')] : null))
          : h('div', { class: 'surah-progress' + (sum.mem + sum.learning ? '' : ' fresh') },
            sum.mem + sum.learning ? segBar(sum) : null,
            h('div', { class: 'row prog-line' },
              sum.mem + sum.learning ? h('span', { class: 'small' }, `${sum.mem} of ${count} verses memorized`) : null,
              h('button', { class: 'btn ghost sm know-btn', type: 'button', onclick: mark }, 'I already know this one')));
        const info = Q.SURAH_INFO[n] || {};
        const fromLearn = Q.fromNav === 'today';
        head.replaceChildren(
          h('a', { class: 'back', href: fromLearn ? '#today' : '#surahs' }, fromLearn ? '← Learn' : '← Quran'),
          h('div', { class: 'surah-title' },
            h('div', null,
              h('h1', null, doc.name, h('span', { class: 'ar title-ar' }, doc.ar)),
              h('p', { class: 'muted' }, [Q.quran.name(doc), `${count} verses`, pagesLabel(doc)].filter(Boolean).join(' · ')),
              info.about ? h('p', { class: 'surah-about' }, info.about, info.why ? h('span', { class: 'sugg-why' }, ' · ' + info.why) : null) : null),
            state));
      }

      /* once a surah is memorized: the next one on the path, one tap away */
      function nextLink() {
        const next = Q.quran.index && Q.surahLib.nextOnPath(Q.quran.index, n);
        if (!next) return null;
        return h('a', { class: 'btn primary sm next-surah', href: '#surah-' + next.n, onclick: () => store().qSetLast({ n: next.n, tab: 'learn' }) }, `Next: learn ${next.name} →`);
      }

      function renderTabs() {
        const tabs = [['listen', '1', 'Read', 'Read and listen'], ['learn', '2', 'Memorize', 'One line at a time'], ['test', '3', 'Test', 'Check what stuck']];
        tabsEl.replaceChildren(...tabs.map(([id, num, label, sub]) => h('button', {
          type: 'button', role: 'tab', 'aria-selected': String(tab === id), class: 'qtab',
          onclick: () => { if (tab !== id) { tab = id; store().qSetLast({ n, tab }); renderTabs(); renderBody(); } },
        }, h('span', { class: 'qtab-num' }, num), h('span', null, h('b', null, label), h('span', null, sub)))));
      }

      async function onPref(key) {
        if (key === 'tajweed' && prefs().tajweed && !doc.tj) {
          try { await Q.quran.tajweed(n); } catch (e) { Q.toast('Could not load the tajweed colours. Check your connection.'); }
          if (!alive) return;
        }
        if (key === 'speed') { Q.audio.setRate(prefs().speed); }
        if (key === 'scheme') renderHead();
        const resume = key === 'reciter' && run && tab === 'listen';   // a new reciter carries on from the same verse
        if (key === 'reciter' && run) { run.cancel(); run = null; }
        // the panel is drawn again: keep keyboard focus on the same control
        const ctrls = () => [...bar.querySelectorAll('button, select, input, a[href]')];
        const at = ctrls().indexOf(document.activeElement);
        bar.replaceChildren(displayBar(onPref, { n }));
        if (at >= 0) { const c = ctrls()[at]; if (c) c.focus(); }
        if (key === 'text') tools.replaceChild(Q.sizeTools({ translit: prefs().text !== 'arabic' }), tools.firstChild);
        if (key !== 'speed') {
          if (tabCleanup && tabCleanup.redraw) tabCleanup.redraw(); else renderBody(true);
        }
        if (resume && tabCleanup && tabCleanup.resume) tabCleanup.resume();
      }

      let tabCleanup = null;
      function renderBody(keepState) {
        if (run) { run.cancel(); run = null; Q.audio.keepAlive(false); }
        if (tabCleanup) tabCleanup(keepState);
        tabCleanup = null;
        body.replaceChildren();
        // the screen stays on while you memorize or test yourself, and in Read while it recites
        Q.keepAwake(tab !== 'listen');
        // and while something plays, an unheard loop under it keeps a locked phone from putting the page to sleep
        if (tab === 'listen') tabCleanup = listenTab(doc, body, r => { run = r; Q.keepAwake(!!r); Q.audio.keepAlive(!!r); });
        else if (tab === 'learn') tabCleanup = learnTab(doc, body, r => { run = r; Q.audio.keepAlive(!!r); }, keepState, () => renderHead());
        else tabCleanup = testTab(doc, body, r => { run = r; Q.audio.keepAlive(!!r); }, () => { renderHead(); });
        renderHead();
      }

      Q.audio.setRate(prefs().speed);
      store().qSetLast({ n, tab });
      renderHead();
      renderTabs();
      bar.append(displayBar(onPref, { n }));
      renderBody();
      cleanup.push(() => { if (run) run.cancel(); if (tabCleanup) tabCleanup(); });
    }

    return () => { alive = false; cleanup.forEach(fn => fn()); Q.audio.stop(); Q.keepAwake(false); Q.audio.keepAlive(false); };
  };

  /* ---------- 1 Listen ---------- */
  const learnState = {};   // per surah: { v, step, level } kept while the page is open
  const readState = {};    // per surah: { pos, resumeAt } so Read → Memorize → Read keeps your place


  const linkRange = {};   // surah -> [from, to], opened from a link like #surah-67-1-5
  // whether that surah plays its link's verses: for this visit and this surah only, never the saved "Verses" choice, so a
  // link (yours to try, or one sent to you) leaves "Chosen 1–5" on the surah you memorize as it was (review 136)
  const linkOn = {};
  const linkVia = {};     // surah -> where its range came from: 'the link' or 'the search'
  function listenTab(doc, body, setRun) {
    const n = doc.n, count = doc.verses.length;
    const p = prefs();
    let pos = 1;
    let run = null;
    let turnEl = null;
    /* "When it ends: Start again": the time through (1, 2, …) while it loops, 0 otherwise; "How many times" stops it */
    let round = 0;
    const times = () => prefs().loopTimes | 0;
    // the times through so far, kept over a pause (a call, the headphones' button): Play goes on counting, until Done
    // or until the verses or the choices change
    let passes = 0, passKey = '';
    const countFor = key => { if (key !== passKey) { passKey = key; passes = 0; } };
    // "Build up" (verse 1, then 1–2, then 1–3…): the step playing (" · 1–3"), and where a pause left it, so Play goes on from it
    // kept per surah (a reload, Memorize and back), so a paused build goes on where it was, not from the verse it stopped on
    const keptBuilds = () => { const v = Q.storage.get('alif.built', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };   // odd data: none kept
    const saveBuilt = () => { const all = keptBuilds(); if (built) all[n] = built; else delete all[n]; Q.storage.set('alif.built', all); };
    let step = '', built = keptBuilds()[n] || null, breathing = false;
    // a build Play would go on with: your place inside the step it was on, the same verses chosen
    const buildKey = () => { const [a, b] = range(); return [a, b, b].join(); };
    const goesOn = () => prefs().build === true && built && built.key === buildKey() && startPos() >= built.first && startPos() <= built.upTo ? built : null;
    const building = () => prefs().build === true && built && built.key === buildKey();
    // ⏮ ⏭ (and the lock screen's) while building: the step before or after, not a verse; playing or paused
    function stepBy(d) {
      if (breathing && d > 0) d = 0;   // in the breath before a step: ⏭ starts it now
      const b = built;
      built = Object.assign({}, b, { upTo: Math.min(b.end, Math.max(b.first, b.upTo + d)) });
      pos = b.first;
      if (run) playFrom(b.first, undefined, false, true); else { saveBuilt(); mark(b.first, true); drawButton(); }
    }
    const roundNote = () => step + (!round ? '' : times() ? ` · time ${round} of ${times()}` : round > 1 ? ` · time ${round}` : '');
    const layout = () => (prefs().layout === 'mushaf' ? 'mushaf' : 'words');
    // "Continue reading" opens a surah at the verse where you stopped
    const at = Q.readAt && Q.readAt.n === n ? Q.readAt : null;
    let jumpTo = at ? at.v : null;
    Q.readAt = null;
    if (at && at.link) {
      // from a link: a verse past the end opens the surah's start and says so; a range becomes the verses played
      if (!(jumpTo >= 1 && jumpTo <= count)) { jumpTo = null; Q.toast(`${doc.name} has ${count} verses`); }
      else if (at.to && at.to >= jumpTo) { linkRange[n] = [jumpTo, Math.min(count, at.to)]; linkOn[n] = true; linkVia[n] = at.via || 'the link'; }
    }
    // a verse looked up ("mulk 20", a saved verse, a link) is the one Play starts at, even outside the verses you play
    // (a range opened earlier, "Chosen 1–5"): it plays on from there, as a tapped verse does (review 141)
    const askedAt = at && at.asked && jumpTo ? Math.min(count, Math.max(1, jumpTo)) : null;
    if (jumpTo) pos = Math.min(count, Math.max(1, jumpTo));
    else if (readState[n] && readState[n].pos > 1) { pos = readState[n].pos; jumpTo = pos; }
    else {
      // after a reload (a phone drops a page left in the background) the place saved for "Continue reading"
      const r = store().state.quran.read;
      if (r && r.n === n && r.v > 1 && r.v <= count) { pos = r.v; jumpTo = pos; }
    }

    const list = h('div', { class: 'qverses' });
    const status = h('span', { class: 'small muted', 'aria-live': 'polite' });
    const focus = wordFocus(doc);
    /* reciters with whole-surah recordings only: play the surah from start to end, with pause and resume */
    const whole = () => Q.RECITER[prefs().reciter] && Q.RECITER[prefs().reciter].chapter ? Q.RECITER[prefs().reciter] : null;
    let resumeAt = (readState[n] && readState[n].resumeAt) || 0;
    let runEnd = null;   // the verse this Play stops after
    const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    const playBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => run ? stopRun() : whole() ? playWhole() : playFrom(startPos(), undefined, false, true) });
    // phones: the open options cover half the screen, so fold them away once it plays
    const foldOptions = () => { if (window.innerWidth <= 760 && optsOpen) optsBtn.click(); };
    async function playWhole() {
      stopRun();
      run = makeRun(); setRun(run);
      const tok = run;
      drawButton();
      const tick = setInterval(() => { const q = Q.audio.position(); if (q.d && run === tok) status.textContent = `${clock(q.t)} / ${clock(q.d)}` + roundNote(); }, 400);
      let breath = false;
      if (prefs().loop === true) countFor(['whole', prefs().loop, times()].join());
      try {
        for (;;) {
          round = prefs().loop === true ? passes + 1 : 0;
          lockScreen();   // the count on the lock screen too
          await Q.audio.surah(n, prefs().reciter, resumeAt); resumeAt = 0;
          if (prefs().loop === true) passes++;
          if (prefs().loop === true && times() && passes >= times()) { round = 0; passes = 0; clearInterval(tick); status.textContent = `Done: ${times()} times`; break; }
          if (tok.stopped || (prefs().loop !== true && !nextSurahOf())) break;
          breath = true; await Q.wait(endBreath(), tok); breath = false;
          if (prefs().loop !== true) break;
        }
        if (!tok.stopped) setTimeout(nextSurah, 0);
      } catch (e) {
        if (isStop(e)) resumeAt = breath ? 0 : Q.audio.position().t; else audioProblem(e);
      } finally {
        clearInterval(tick); round = 0;
        if (run === tok) { run = null; setRun(null); }
        drawButton();
      }
    }

    /* the mushaf: plain Arabic flowing like a printed page, each verse ending in its numbered marker.
       Words are still separate spans, so a tapped word opens with its sound and meaning. */
    function drawMushaf() {
      const page = h('div', { class: 'mushaf' });
      page.append(h('div', { class: 'mushaf-title', lang: 'ar', dir: 'rtl' }, h('span', null, 'سُورَةُ ' + doc.ar)));
      if (n !== 1 && n !== 9) {
        page.append(h('div', { class: 'mushaf-basmala qverse', 'data-verse': '0', lang: 'ar', dir: 'rtl' },
          h('span', { class: 'qline' }, Q.BASMALA.split(' ').map((w, i) => [i ? ' ' : null, h('span', { class: 'qw', 'data-i': i }, arWord(doc, 0, i, w))]))));
      }
      // one block per page of the printed mushaf, so the page breaks match the one in your hands
      const starts = pageStarts(doc), juzAt = juzStarts(doc);
      let block = null;
      doc.verses.forEach(verse => {
        if (!block || starts.has(verse.n)) {
          if (block) page.append(pageMark(starts.get(verse.n), juzAt.get(verse.n)));
          block = h('div', { class: 'mushaf-text', lang: 'ar', dir: 'rtl' });
          page.append(block);
        }
        block.append(
          h('span', { class: 'qverse mv', 'data-verse': verse.n, onclick: () => tapVerse(verse.n) },
            h('span', { class: 'qline' }, verse.words.map((w, i) => [i ? ' ' : null, h('span', { class: 'qw', 'data-i': i }, arWord(doc, verse.n, i, w))])),
            ' ', h('span', { class: 'ayah', 'aria-label': 'verse ' + verse.n }, Q.toArabicDigits(verse.n))),
          ' ');
      });
      list.replaceChildren(page, surahNav());
      mark(pos, false);
    }
    /* the verse number in Word by word: play from there, or just that verse, or share it (a second tap closes the choice) */
    function verseChoice(el, v) {
      const open = el && el.querySelector('.vchoice');
      list.querySelectorAll('.vchoice').forEach(x => x.remove());
      if (!el || open) return;
      const go = to => () => { list.querySelectorAll('.vchoice').forEach(x => x.remove()); playFrom(v, to, to != null); };
      el.querySelector('.qverse-main').prepend(h('div', { class: 'row vchoice' },
        whole() ? h('span', { class: 'small muted' }, whole().label + ' is recorded as whole surahs only: press play.') : [
          h('button', { class: 'btn sm primary', type: 'button', onclick: go() }, '▶ Play from here'),
          h('button', { class: 'btn sm', type: 'button', onclick: go(v) }, '▶ Just this verse')],
        saveBtn(v, box => el.querySelector('.vchoice').append(box)),
        h('button', { class: 'btn sm ghost', type: 'button', onclick: () => { list.querySelectorAll('.vchoice').forEach(x => x.remove()); shareVerse(v); } }, 'Share')));
    }
    /* ☆ Save: a verse to come back to (the Quran page lists them, with a note) */
    /* place(box), if given, puts the note's field on the page while the verse is saved */
    function saveBtn(v, place) {
      const key = n + ':' + v, b = h('button', { class: 'btn ghost sm save-verse', type: 'button' });
      let box = null;
      const draw = () => {
        const on = !!store().qSaved(key); b.textContent = on ? '★ Saved' : '☆ Save'; b.setAttribute('aria-pressed', String(on));
        showNotes(key);
        if (!place || !b.parentNode) return;
        if (on && !box) { box = noteBox(key); place(box); box.fit(); } else if (!on && box) { box.remove(); box = null; }
      };
      b.onclick = () => {
        if (!store().qSaved(key)) { store().qSave(key, true); draw(); Q.toast(`Saved ${doc.name} ${key}: it is under Saved verses on the Quran page`); return; }
        const undo = store().qUnsave(key); draw();
        Q.toast('Taken out of Saved verses', { label: 'Undo', fn: () => { undo(); draw(); } });
      };
      draw();
      if (place) requestAnimationFrame(draw);  // once it is on the page
      return b;
    }
    /* one verse to send (WhatsApp, a message to the teacher): its Arabic, its meaning as this page shows it, where it is,
       and a link that opens it; where the browser can't share (Chrome on Linux), the same text copied */
    async function shareVerse(v) {
      const verse = doc.verses[v - 1], url = location.href.split('#')[0] + `#surah-${n}-${v}-${v}`;
      const text = [verse.ar, Q.quran.translation(verse), `${doc.name} ${n}:${v}`, url].filter(Boolean).join('\n\n');
      if (navigator.share) {
        try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      Q.copy(text);
    }
    /* tap a verse in the mushaf: its meaning, and play from there */
    function tapVerse(v) {
      const verse = doc.verses[v - 1];
      focus.stop();
      pos = v; mark(v, false); drawButton();
      store().qSetRead(n, v, pageOf(doc, v));
      vcard.hidden = false;
      vcard.replaceChildren(
        h('div', { class: 'vcard-head' }, h('b', null, `${doc.name} ${n}:${v}`),
          h('span', { class: 'vcard-acts' }, saveBtn(v, box => vcard.querySelector('.vcard-head').after(box)), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => shareVerse(v) }, 'Share'),
            h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': 'Close', onclick: () => { vcard.hidden = true; } }, '✕'))),
        // the buttons first: the card scrolls inside itself, and a long verse would push them out of sight
        whole() ? null : h('div', { class: 'row' },
          h('button', { class: 'btn sm primary', type: 'button', onclick: () => { vcard.hidden = true; playFrom(v); } }, '▶ Play from here'),
          h('button', { class: 'btn sm', type: 'button', onclick: () => { vcard.hidden = true; playFrom(v, v, true); } }, '▶ Just this verse')),
        h('p', { class: 'vcard-tr' }, Q.quran.translit(doc, v).join(' ')),
        h('p', { class: 'vcard-trans' }, Q.quran.translation(verse)),
        sajdahNote(verse));
    }
    /* the surahs before and after, to keep reading */
    function surahNav() {
      const prev = n > 1 ? Q.quran.meta(n - 1) : null, next = n < 114 ? Q.quran.meta(n + 1) : null;
      const go = m => () => { store().qSetLast({ n: m.n, tab: 'listen' }); };
      return h('nav', { class: 'surah-nav', 'aria-label': 'Next and previous surah' },
        prev ? h('a', { class: 'btn ghost', href: '#surah-' + prev.n, onclick: go(prev) }, '← ' + prev.name) : h('span'),
        next ? h('a', { class: 'btn', href: '#surah-' + next.n, onclick: go(next) }, 'Next: ' + next.name + ' →') : h('span'));
    }

    function drawVerses() {
      if (layout() === 'mushaf') { drawMushaf(); return; }
      list.replaceChildren();
      if (n !== 1 && n !== 9) {
        const tr = Q.quran.basmalaTranslit();
        list.append(h('div', { class: 'qverse basmala', 'data-verse': '0' },
          h('div', { class: 'qline mode-' + prefs().text, dir: 'rtl' },
            Q.BASMALA.split(' ').map((w, i) => h('span', { class: 'qw static', 'data-i': i }, h('span', { class: 'qw-ar ar' }, arWord(doc, 0, i, w)), prefs().text !== 'arabic' ? h('span', { class: 'qw-tr' }, tr[i]) : null)))));
      }
      const starts = pageStarts(doc), juzAt = juzStarts(doc);
      doc.verses.forEach(verse => {
        if (starts.has(verse.n)) list.append(pageMark(starts.get(verse.n), juzAt.get(verse.n)));
        list.append(h('div', { class: 'qverse', 'data-verse': verse.n },
          verseBadge(verse.n, { onclick: e => verseChoice(e.currentTarget.closest('.qverse'), verse.n), title: 'Play verse ' + verse.n }),
          h('div', { class: 'qverse-main' },
            wordLine(doc, verse.n, { onWord: i => { stopRun(); focus.show(verse.n, i); } }),
            prefs().trans ? h('p', { class: 'qtrans' }, Q.quran.translation(verse)) : null,
            noteLine(n + ':' + verse.n),
            sajdahNote(verse))));
      });
      list.append(surahNav());
      mark(pos, false);
    }

    function mark(v, scroll) {
      list.querySelectorAll('.qverse.current').forEach(x => x.classList.remove('current'));
      const el = list.querySelector(`[data-verse="${v}"]`);
      if (el) { el.classList.add('current'); if (scroll) showVerse(el, true); }
      if (run) lockScreen();
      if (run && v > 0) store().qSetRead(n, v, pageOf(doc, v));   // the verse being recited is where you are, screen on or off
      // and where it stops, when that is before the surah's end (review 144: the phone showed only "Verse 2 of 30" for 1–5)
      status.textContent = (v ? `Verse ${v} of ${count}` : 'Bismillah') + (run && runEnd && runEnd < count && v < runEnd ? ` · to ${runEnd}` : '') + roundNote();
    }
    function yourTurn(v, ms) {
      if (turnEl) turnEl.remove();
      // in the player, not at the end of the verse: a long verse would hide it, and the player would look stuck
      turnEl = h('div', { class: 'your-turn player-turn' }, h('span', null, `Your turn: say verse ${v}`), h('i', { style: { animationDuration: ms + 'ms' } }));
      player.insertBefore(turnEl, player.querySelector(':scope > .row'));
    }

    /* "Verses: what I've learned": half-way through memorizing, play (and loop) only those */
    const learnedRange = () => store().qLearnedRun(n, count);   // the same span Learn offers
    /* "Verses: from … to …": the stretch you are working on, to play and loop (kept per surah, on this phone) */
    const picks = Q.storage.get('alif.readPick', {}) || {};
    const pickOf = () => { const p = picks[n]; return Array.isArray(p) && p[0] >= 1 && p[1] <= count && p[0] <= p[1] ? p : null; };
    const range = () => (linkOn[n] && linkRange[n]) || (prefs().readRange === 'pick' && pickOf()) || (prefs().readRange === 'learned' && learnedRange()) || [1, count];
    // Play (not a tapped verse) starts inside the range: your place, or the range's first verse
    const startPos = () => { const [a, b] = range(); return (pos < a || pos > b) && pos !== askedAt ? a : pos; };
    const hearMeaning = () => (prefs().hearMeaning === 'en' || prefs().hearMeaning === 'pt' ? prefs().hearMeaning : null);
    /* once: "Just this verse", played once whatever "When it ends" says (on the surah's last verse, or the range's, it
       would otherwise start the surah again or go on to the next one) */
    async function playFrom(start, end, once = false, resume = false) {
      let [ra, rb] = range();
      // a verse outside the range you tapped: play on from there, through the surah
      if (end == null && (start < ra || start > rb)) [ra, rb] = [1, count];
      if (end == null) end = rb;
      const loops = () => !once && prefs().loop === true && end === rb;
      const again = () => loops() && (!times() || passes < times());
      if (loops()) countFor([ra, rb, prefs().loop, times()].join());
      // "Build up": each time through grows by a verse from where it starts; paused, Play goes on with the step it was on
      const buildOn = !once && prefs().build === true, bkey = [ra, rb, end].join();
      runEnd = once || buildOn ? null : end;   // Build up says its own step ("· 1–4"); one verse needs no end
      let resumeUpTo = 0;
      if (resume && buildOn && built && built.key === bkey && start >= built.first && start <= built.upTo) { start = built.first; resumeUpTo = built.upTo; }
      let pass = 0;   // passes in this Play: looping a few verses, the Bismillah only before the first
      stopRun();
      foldOptions();
      run = makeRun();
      setRun(run);
      const tok = run;
      drawButton();
      // the meaning after each verse, or a pause for you: each verse on its own, not one recording straight through
      const together = () => !prefs().gap && !hearMeaning();
      if (together()) await Q.audio.prepareFlow(n, prefs().reciter);
      if (tok.stopped) return;   // paused while the timings load: the build keeps its place
      built = null;
      let finished = false;
      // the breath before starting again: your place is already where it starts again, so a pause now resumes there
      const breathe = async (at, say) => {
        pos = at; mark(at, false); status.textContent = say; breathing = true;
        try { await Q.wait(endBreath(), tok); } finally { breathing = false; if (tok.stopped) mark(at, false); }
      };
      try {
        do {
          round = loops() ? passes + 1 : 0;
          const first = start, building = buildOn && end > first;   // per time through: a pass from the last verse alone doesn't build
          for (let upTo = building ? Math.max(first, resumeUpTo) : end; upTo <= end; upTo++) {
            resumeUpTo = 0;
            if (building) { step = upTo > first ? ` · ${first}–${upTo}` : ` · ${first}`; built = { key: bkey, first, upTo, end }; }
            for (let v = first; v <= upTo; v++) {
              pos = v;
              // looping a few verses: the Bismillah once; building up: once each time through
              if (v === 1 && n !== 1 && n !== 9 && prefs().basmala && (pass === 0 || end === count) && (!building || upTo === first)) {
                mark(0, true);
                const fromRecording = together() && await Q.audio.intro(n, prefs().reciter, null, { flow: true });
                if (!fromRecording) await Q.audio.basmala(prefs().reciter, null, { flow: together(), continuous: together(), next: [n, 1] });
                if (tok.stopped) return;
              }
              for (let r = 0; r < prefs().repeat; r++) {
                mark(v, r === 0);
                // no pause for you to repeat: the next verse is loaded ahead and follows without a gap
                const lastOne = r === prefs().repeat - 1;
                const nextV = !lastOne ? v : v < upTo ? v + 1 : upTo < end ? first : (again() ? ra : 0);
                const meaningNext = lastOne && hearMeaning();
                // straight on only into the next verse: a verse said again, or a pass starting over, stops for a breath first
                const flow = together() && !!nextV && lastOne && v !== upTo;
                const playing = Q.audio.verse(n, v, prefs().reciter, null, { flow, continuous: together(), next: nextV && !meaningNext ? [n, nextV] : null });
                if (meaningNext) Q.audio.loadMeaning(n, v, meaningNext);
                await playing;
                if (tok.stopped) return;
                if (prefs().gap) {
                  const ms = Math.round(Q.audio.lastDuration() * 1000 / prefs().speed * 1.1 + 700);
                  yourTurn(v, ms);
                  await Q.wait(ms, tok);
                  if (turnEl) { turnEl.remove(); turnEl = null; }
                  if (tok.stopped) return;
                } else if (!lastOne) await Q.wait(Math.max(0, BREATH_MS - (Q.audio.lastQuiet() || 0)), tok);   // the same verse again: a breath first (the surah's last verse ends in his own quiet)
                if (meaningNext && navigator.onLine !== false) {
                  // in English, then on to the next verse; no connection or a missing file: skipped quietly
                  status.textContent = `Verse ${v} of ${count}${step} · meaning`;
                  try { await Q.audio.meaning(n, v, { next: nextV ? [n, nextV] : null, reciter: prefs().reciter, lang: meaningNext }); } catch (e) { if (e && e.name === 'NotAllowedError') throw e; }
                  if (tok.stopped) return;
                }
              }
            }
            if (upTo < end) {   // the next step: a breath first (with "pause for you to repeat", that pause is the break)
              built = { key: bkey, first, upTo: upTo + 1, end };
              step = ` · ${first}–${upTo + 1}`;   // the lock screen names the step coming
              if (!prefs().gap) await breathe(first, `Next: ${first}–${upTo + 1}`);
              if (tok.stopped) return;
            }
          }
          built = null;
          start = ra; pass++; if (loops()) passes++;
          if (again() && !prefs().gap) {   // with "pause for you to repeat", that pause is the break
            if (buildOn && ra < end) built = { key: bkey, first: ra, upTo: ra, end };   // ⏭ or a pause now: the next time through, from its start
            await breathe(ra, 'Again in a moment');
          }
        } while (again() && !tok.stopped);
        step = '';
        finished = end === count && !once;
        if (finished && !tok.stopped && nextSurahOf()) await breathe(1, 'Next surah in a moment');
        if (finished) { pos = 1; mark(1, false); }
        else if (!tok.stopped && !once && end === rb && rb < count) { pos = ra; mark(ra, false); }   // the learned verses played: back to their start
        if (!tok.stopped && loops() && times() && passes >= times()) { round = 0; passes = 0; status.textContent = `Done: ${times()} times`; }
      } catch (e) { audioProblem(e); }
      finally { if (run === tok || !run) { round = 0; step = ''; saveBuilt(); } if (run === tok) { run = null; setRun(null); drawButton(); } if (turnEl) { turnEl.remove(); turnEl = null; } }
      if (finished && !tok.stopped) nextSurah();
    }
    /* "When it ends: next surah": carry on into the next one, playing */
    /* or "my surahs": the next one you have memorized, round to the first again */
    function nextSurahOf() {
      const loop = prefs().loop;
      if (loop === 'next' && n < 114) return n + 1;
      if (loop === 'mine') { const mine = mySurahs(); return mine.find(m => m > n) || mine[0] || 0; }
      return 0;
    }
    function nextSurah() {
      const to = nextSurahOf();
      if (!to) return;
      Q.autoPlay = to;
      store().qSetLast({ n: to, tab: 'listen' });
      Q.go('surah-' + to);
    }
    function stopRun() {
      if (run) { run.cancel(); run = null; setRun(null); }
      focus.stop();
      if (turnEl) { turnEl.remove(); turnEl = null; }
      drawButton();
    }
    /* what Play will do, as Play does it (startPos, playFrom): the verses chosen ("▶ Play 1–3"), or on through the surah
       (review 143: "▶ Play surah" played only the verses chosen and stopped) */
    function playsWhat() {
      const [a, b] = range(), st = startPos();
      if ((a === 1 && b === count) || st < a || st > b) return st > 1 ? `▶ Play from verse ${st}` : '▶ Play surah';
      return st === b ? `▶ Play verse ${st}` : `▶ Play ${st}–${b}`;
    }
    function drawButton() {
      const b = !run && !whole() && goesOn();
      const label = run ? '❚❚ Pause' : whole() ? (resumeAt ? '▶ Resume' : '▶ Play surah') : b ? `▶ Go on: ${b.upTo > b.first ? b.first + '–' + b.upTo : b.first}` : playsWhat();
      // phones: the verse number is already beside it; the verses chosen are not (review 144), so "▶ 1–5"
      const short = run ? '❚❚ Pause' : resumeAt || b ? '▶ Resume' : /^▶ Play \d+–\d+$/.test(label) ? label.replace('Play ', '') : '▶ Play';   // "▶ 190–200": as wide as "▶ Resume"
      playBtn.setAttribute('aria-label', label.replace(/^[▶❚ ]+/, ''));
      playBtn.replaceChildren(h('span', { class: 'lbl-long' }, label), h('span', { class: 'lbl-short', 'aria-hidden': 'true' }, short));
      lockScreen();
    }
    /* the phone's lock screen and headphones: what is playing, with play / pause and previous / next verse */
    function lockScreen() {
      const ms = navigator.mediaSession;
      if (!ms || !list.isConnected) return;
      try {
        if (run) {
          const r = Q.RECITER[prefs().reciter];
          ms.metadata = new MediaMetadata({ title: (whole() ? doc.name : `${doc.name} · verse ${pos}`) + roundNote(), artist: r ? r.label.split(' — ')[0] : '', album: 'Alif',
            artwork: [{ src: 'img/icon-512.png', sizes: '512x512', type: 'image/png' }] });
        }
        ms.playbackState = run ? 'playing' : 'paused';
        const set = Q.media.set;
        set('play', () => { if (!run) whole() ? playWhole() : playFrom(startPos(), undefined, false, true); });
        set('pause', () => { if (run) stopRun(); });
        set('previoustrack', whole() ? null : () => prevBtn.click());
        set('nexttrack', whole() ? null : () => nextBtn.click());
      } catch (e) { /* lock-screen controls are a nicety */ }
    }

    const opt = (label, key, values, picked) => h('div', { class: 'field' }, h('span', { class: 'label' }, label),
      h('div', { class: 'seg' }, values.map(([val, text]) => h('button', {
        type: 'button', 'aria-pressed': String(prefs()[key] === val),
        onclick: e => { store().setQPref(key, val); e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); if (picked) picked(val); },
      }, text))));

    // with "Start again": how many times through, then it stops (counting is how a surah is memorized: "20 times")
    const timesRow = opt('How many times', 'loopTimes', [[0, 'Always'], [3, '3×'], [5, '5×'], [10, '10×'], [20, '20×']]);
    timesRow.hidden = prefs().loop !== true;
    if (![0, 3, 5, 10, 20].includes(prefs().loopTimes)) timesRow.querySelector('button').setAttribute('aria-pressed', 'true');   // never chosen: Always

    // learning by ear: verse 1, then 1–2, then 1–3…, a verse more each time
    const buildRow = opt('Build up', 'build', [[false, 'Off'], [true, '1, 1–2, 1–3…']]);
    if (prefs().build !== true) buildRow.querySelector('button').setAttribute('aria-pressed', 'true');   // never chosen: Off

    /* the repeat options fold away (closed by default on phones, where the player covers the verses) */
    let optsOpen = Q.storage.get('huruf.playerOpts', window.innerWidth > 760);
    const optsBtn = h('button', { class: 'btn ghost sm qplayer-toggle', type: 'button', 'aria-expanded': String(optsOpen), onclick: () => {
      optsOpen = !optsOpen; Q.storage.set('huruf.playerOpts', optsOpen);
      optsBtn.setAttribute('aria-expanded', String(optsOpen)); optsBtn.textContent = optsOpen ? 'Hide ▾' : 'Options ▴';
      player.querySelector('.qplayer-opts').hidden = !optsOpen;
    } }, optsOpen ? 'Hide ▾' : 'Options ▴');
    const prevBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-label': 'Previous verse', onclick: () => { if (building()) return stepBy(-1); pos = Math.max(1, pos - 1); if (run) playFrom(pos); else { mark(pos, true); drawButton(); } } }, '⏮');
    const nextBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-label': 'Next verse', onclick: () => { if (building()) return stepBy(1); pos = Math.min(count, pos + 1); if (run) playFrom(pos); else { mark(pos, true); drawButton(); } } }, '⏭');
    const wholeNote = h('p', { class: 'player-note', hidden: true });
    /* a whole-surah reciter: no verse steps, no repeat options, and a word on the different reading */
    function drawMode() {
      const r = whole();
      prevBtn.hidden = nextBtn.hidden = !!r;
      optsBtn.hidden = !!r;
      player.querySelector('.qplayer-opts').hidden = !!r || !optsOpen;
      wholeNote.hidden = !r;
      if (r) {
        const v = Q.RECITER[Q.verseReciter(r.id)];
        wholeNote.replaceChildren(
          h('b', null, r.label + ': '), 'whole surahs',
          ...(r.riwaya ? [', in the ', h('b', null, r.riwaya), ' reading, so some words differ from the Ḥafṣ text shown'] : []),
          `. Memorize uses ${v.label}.`);
        status.textContent = resumeAt ? `Paused at ${clock(resumeAt)}` : 'Whole surah';
      } else { resumeAt = 0; mark(pos, false); }
      drawButton();
    }
    const vcard = h('div', { class: 'vcard', hidden: true });
    const versesField = h('div', { class: 'field' });
    const player = h('div', { class: 'qplayer' },
      focus.el,
      vcard,
      wholeNote,
      h('div', { class: 'row' }, prevBtn, playBtn, nextBtn, status, optsBtn),
      h('div', { class: 'row qplayer-opts', hidden: !optsOpen },
        count > 1 ? versesField : null,
        opt('Each verse', 'repeat', [[1, '1×'], [2, '2×'], [3, '3×'], [5, '5×']]),
        buildRow,
        opt('Pause for you to repeat', 'gap', [[false, 'Off'], [true, 'On']]),
        opt('Meaning after each verse', 'hearMeaning', [[false, 'Off'], ...(Q.quran.lang() === 'pt' ? [['pt', 'Português'], ['en', 'English']] : [['en', 'English'], ['pt', 'Português']])]),
        opt('When it ends', 'loop', [[false, 'Stop'], [true, 'Start again'], ['next', 'Next surah'], ...(mySurahs().length > 1 || prefs().loop === 'mine' ? [['mine', 'My surahs']] : [])], v => { timesRow.hidden = v !== true; }),
        timesRow,
        n !== 1 ? opt('Bismillah first', 'basmala', [[true, 'Yes'], [false, 'No']]) : null,
        h('div', { class: 'field' }, h('span', { class: 'label' }, 'Link'),
          h('button', { class: 'btn sm', type: 'button', onclick: sendLink }, 'Send a link'))));

    /* which verses Play and "Start again" go through: the whole surah, a link's, what you have learned, or ones you choose */
    function drawVersesField() {
      const [a, b] = range(), r = prefs().readRange;
      const on = linkOn[n] && linkRange[n] ? 'link' : r === 'pick' && pickOf() ? 'pick' : r === 'learned' && learnedRange() ? 'learned' : 'all';
      const choose = key => { linkOn[n] = key === 'link'; if (key !== 'link') store().setQPref('readRange', key); drawVersesField(); drawButton(); };
      const btn = (key, label) => h('button', { type: 'button', 'aria-pressed': String(on === key), onclick: () => {
        if (key === 'pick' && !pickOf()) { picks[n] = [pos, Math.min(count, pos + 4)]; Q.storage.set('alif.readPick', picks); }   // from your verse, five verses
        choose(key);
      } }, label);
      const pick = (val, label, set) => h('select', { class: 'input vpick', 'aria-label': label, onchange: e => { set(Number(e.target.value)); Q.storage.set('alif.readPick', picks); drawVersesField(); drawButton(); } },
        Array.from({ length: count }, (_, i) => h('option', { value: i + 1, selected: i + 1 === val }, i + 1)));
      versesField.replaceChildren(h('span', { class: 'label' }, 'Verses'),
        h('div', { class: 'seg' }, btn('all', 'Whole surah'),
          linkRange[n] ? btn('link', `${linkRange[n][0] === linkRange[n][1] ? 'verse ' + linkRange[n][0] : linkRange[n][0] + '–' + linkRange[n][1]} · from ${linkVia[n] || 'the link'}`) : null,
          learnedRange() ? btn('learned', `${learnedRange()[0]}–${learnedRange()[1]} · what I’ve learned`) : null,
          btn('pick', on === 'pick' ? 'Chosen' : 'Choose…')),
        on === 'pick' ? h('span', { class: 'vpick-row' }, 'from ', pick(a, 'From verse', v => { picks[n] = [v, Math.max(v, b)]; }),
          ' to ', pick(b, 'To verse', v => { picks[n] = [Math.min(a, v), v]; })) : null);
    }

    drawVersesField();

    /* a link to the verses chosen above (#surah-67-1-5), to send to a teacher or open on another phone */
    async function sendLink() {
      const [a, b] = range(), part = a === 1 && b === count ? '' : `-${a}-${b}`;   // one verse too (#surah-67-5-5): it opens as the verse to play, not the surah from there
      const url = location.href.split('#')[0] + `#surah-${n}${part}`;
      const text = part ? `${doc.name}, verse${a === b ? ' ' + a : `s ${a}–${b}`}` : doc.name;
      if (navigator.share) {
        try { await navigator.share({ title: text, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      Q.copy(`${text}: ${url}`);
    }

    const viewBar = h('div', { class: 'read-bar' });
    function drawViewBar() {
      const mush = layout() === 'mushaf';
      viewBar.replaceChildren(
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Layout' }, [['words', 'Word by word'], ['mushaf', 'Mushaf']].map(([id, label]) => h('button', {
          type: 'button', 'aria-pressed': String(layout() === id),
          onclick: () => { if (layout() === id) return; store().setQPref('layout', id); vcard.hidden = true; focus.stop(); drawViewBar(); drawVerses(); },
        }, label))),
        h('p', { class: 'hint-line' }, mush ? `${Q.tapWord} a verse for its meaning, or to play from there. ` : `${Q.tapWord} any word to hear it alone. ${Q.tapWord} a verse number to start there. `,
          h('span', { class: 'kb-only' }, h('kbd', { class: 'key' }, 'Space'), ' play or pause, ', h('kbd', { class: 'key' }, '↑'), h('kbd', { class: 'key' }, '↓'), ' change verse.')),
        pauseKey(doc),
        prefs().tajweed ? tajweedKey() : null);
    }
    body.append(viewBar, list, player);
    drawViewBar();
    drawVerses();
    drawMode();
    if (jumpTo) { store().qSetRead(n, pos, pageOf(doc, pos)); requestAnimationFrame(() => { const el = list.querySelector(`[data-verse="${pos}"]`); if (el) { showVerse(el, false); holdVerse(el); } }); }   // opened at a verse: you are there
    if (Q.autoPlay === n) {
      // from Learn: "Listen to verses 1–5" is Options' "what I've learned", so "Start again", the count and Build up go
      // through those verses as they do when it is chosen there, and Options shows what is playing
      const r = Q.autoPlayRange; Q.autoPlay = null; Q.autoPlayRange = null;
      const learned = r && learnedRange() && learnedRange().join() === r.join();
      if (learned && (prefs().readRange !== 'learned' || linkOn[n])) { linkOn[n] = false; store().setQPref('readRange', 'learned'); drawVersesField(); }
      setTimeout(() => { if (list.isConnected) whole() ? playWhole() : learned ? playFrom(r[0]) : r ? playFrom(r[0], r[1]) : playFrom(1); }, 400);
    }

    /* where you are reading, so "Continue reading" can bring you back. Only once you move: the page placed for you
       (opened at your verse) must not move your place. And it is the verse at the middle of the screen, where
       opening at a verse puts it, so leaving and coming back keeps the same verse */
    let readTimer = null, moved = false;
    const youMoved = () => { moved = true; };
    const moveEvents = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    moveEvents.forEach(e => window.addEventListener(e, youMoved, { capture: true, passive: true }));
    function onScroll() {
      if (readTimer || !moved) return;
      readTimer = setTimeout(() => {
        readTimer = null;
        if (!list.isConnected || run) return;   // while playing, the verse being recited is the place
        const mid = window.innerHeight / 2;
        for (const el of list.querySelectorAll('[data-verse]')) {
          const b = el.getBoundingClientRect();
          if (b.bottom > mid) { const v = Number(el.dataset.verse); if (v > 0) store().qSetRead(n, v, pageOf(doc, v)); break; }
        }
      }, 700);
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return; if (Q.keyForControl(e)) return;
      if (e.key === ' ') { e.preventDefault(); run ? stopRun() : whole() ? playWhole() : playFrom(startPos(), undefined, false, true); }
      else if (whole()) return;
      else if ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && building()) { e.preventDefault(); stepBy(1); }
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft') && building()) { e.preventDefault(); stepBy(-1); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); pos = Math.min(count, pos + 1); run ? playFrom(pos) : (mark(pos, true), drawButton()); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); pos = Math.max(1, pos - 1); run ? playFrom(pos) : (mark(pos, true), drawButton()); }
    }
    document.addEventListener('keydown', onKey);
    const cleanup = () => { document.removeEventListener('keydown', onKey); window.removeEventListener('scroll', onScroll); clearTimeout(readTimer);
      moveEvents.forEach(e => window.removeEventListener(e, youMoved, { capture: true }));
      if (run && whole()) resumeAt = Q.audio.position().t || resumeAt;
      stopRun(); readState[n] = { pos, resumeAt };
      for (const k of ['play', 'pause', 'previoustrack', 'nexttrack']) Q.media.set(k, null); };
    cleanup.redraw = () => { drawViewBar(); drawVerses(); focus.redraw(); drawMode(); drawVersesField(); };
    cleanup.resume = () => { resumeAt = 0; whole() ? playWhole() : playFrom(startPos(), undefined, false, true); };
    return cleanup;
  }

  /* ---------- 2 Memorize: one verse at a time, the way hifẓ is taught ----------
     1 Listen and repeat (talqīn): the reciter says it, you say it back in the pause, 3–20 times
     2 Say it from memory: three rounds, more words hidden each time you get it right
     3 Join it to the verses before, so the surah stays in one piece
     Then revision brings it back the next day, then after 3 days, a week, 2 weeks, a month and 2 months. */
  const FADE = [
    null,
    { label: 'some words hidden', hide: i => (i % 2 === 1 ? 'cue' : 'show') },
    { label: 'only first letters', hide: () => 'cue' },
    { label: 'all hidden', hide: () => 'blank' },
  ];
  const REPS = [3, 5, 10, 20];

  function learnTab(doc, body, setRun, keepState, onProgress) {
    const n = doc.n, count = doc.verses.length;
    // after a reload, come back to the same verse, step and round (not just the verse)
    if (!learnState[n]) {
      const at = Q.storage.get('huruf.learnAt', null);
      if (at && at.n === n && at.v >= 1 && at.v <= count && Date.now() - at.t < 12 * 3600000 && ['listen', 'recall', 'connect'].includes(at.step))
        learnState[n] = { v: at.v, step: at.step, level: at.level || 1, heard: 0, touched: true };
    }
    const st = learnState[n] || (learnState[n] = { v: firstUnlearned(), step: 'listen', level: 1, heard: 0 });
    if (!keepState && !st.touched) Object.assign(st, { v: firstUnlearned(), step: 'listen', level: 1, heard: 0 });
    let run = null;
    let peek = new Set();
    let checked = false;
    /* the lock screen's ▶ (and headphones'): it does what the screen offers now, or nothing.
       Left unset, the phone would just resume the bare recording, which runs on past the verse */
    let resume = null, resumeOnce = false;
    const rec = Q.recorder ? Q.recorder() : null;
    const reps = () => (REPS.includes(prefs().reps) ? prefs().reps : 3);
    const reciter = () => Q.RECITER[Q.verseReciter(prefs().reciter)];

    function firstUnlearned() {
      for (let v = 1; v <= count; v++) if (store().qStatus(n + ':' + v) === 'new') return v;
      return 1;
    }
    const focus = wordFocus(doc);
    function stopRun() { if (run) { run.cancel(); run = null; setRun(null); } focus.stop(); }
    function startRun() { stopRun(); run = makeRun(); setRun(run); return run; }

    const guide = h('details', { class: 'how-to' },
      h('summary', null, 'How memorizing works'),
      h('ol', null,
        h('li', null, h('b', null, 'Listen and repeat. '), 'The reciter says the verse, you say it back in the pause. Copy his sounds and rhythm, not only the words.'),
        h('li', null, h('b', null, 'Say it from memory. '), `Three rounds: each time you get it right, more words hide. ${Q.tapWord} a hidden word if you need a peek.`),
        h('li', null, h('b', null, 'Join it to the verses before, '), 'so the surah stays in one piece.'),
        store().remindOn() ? h('li', null, h('b', null, 'Revise. '), 'What you memorize comes back the next day, then after 3 days, a week, 2 weeks, a month and 2 months. Reciting it in your prayers is the best revision.') : null));
    const picker = h('div', { class: 'vpicker' });
    const steps = h('div', { class: 'lsteps' });
    const stage = h('div', { class: 'frame lstage' });
    const controls = h('div', { class: 'lcontrols' });
    /* the step's main buttons sit right under the verse, in a bar that stays in reach on phones */
    const actionBar = h('div', { class: 'laction' });
    function setControls(...kids) {
      controls.replaceChildren(...kids);
      const main = controls.querySelector(':scope > .row.lmain') || [...controls.querySelectorAll(':scope > .row')].find(r => r.querySelector(':scope > .btn.primary.lg'));
      // the short prompt for this step ("How did it go?") sits just above its buttons
      const prev = main && main.previousElementSibling;
      const hint = prev && prev.tagName === 'P' && prev.classList.contains('muted') && prev.textContent.length <= 80 ? prev : null;
      if (hint) hint.classList.add('laction-hint');
      actionBar.replaceChildren(...[hint, main].filter(Boolean));
    }
    body.append(guide, picker, steps, stage, focus.el, actionBar, controls);

    function go(v, step) {
      stopRun();
      if (rec && v !== st.v) rec.reset();
      if (v !== st.v || step === 'listen') st.heard = 0;
      if (v !== st.v) st.part = null;
      st.v = v; st.step = step || 'listen'; st.touched = true;
      peek = new Set(); checked = false;
      if (st.step === 'recall' && !(st.level >= 1 && st.level <= 3)) st.level = 1;
      draw();
      inView(true);
    }
    /* phones: the verse is what matters, so bring the verse row and the verse to the top of the screen */
    function inView(smooth) {
      if (window.innerWidth > 760) return;
      requestAnimationFrame(() => { if (picker.isConnected) picker.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' }); });
    }

    function draw() {
      if (st.step !== 'done') Q.storage.set('huruf.learnAt', { n, v: st.v, step: st.step, level: st.level, t: Date.now() });
      picker.replaceChildren(h('span', { class: 'small muted' }, 'Verse'), ...doc.verses.map(verse => {
        const s = store().qStatus(verse.key);
        return h('button', { type: 'button', class: 'vdot ' + s + (verse.n === st.v && st.step !== 'done' ? ' on' : ''), title: `Verse ${verse.n}: ${s}`, 'aria-label': `Verse ${verse.n}, ${s}`, onclick: () => go(verse.n, 'listen') }, verse.n);
      }));
      // long surahs: one scrolling row on phones, kept on the verse you are on
      requestAnimationFrame(() => { const on = picker.querySelector('.vdot.on'); if (on && picker.scrollWidth > picker.clientWidth) picker.scrollLeft = on.offsetLeft - picker.clientWidth / 2; });
      if (st.step === 'done') { resume = null; steps.replaceChildren(); drawDone(); return; }
      const list = [['listen', ['Listen', h('span', { class: 'lstep-more' }, ' and repeat')]], ['recall', 'From memory']];
      if (st.v > 1) list.push(['connect', 'Join']);
      const at = list.findIndex(x => x[0] === st.step);
      steps.replaceChildren(...list.map(([id, label], i) => h('button', {
        type: 'button', class: 'lstep' + (st.step === id ? ' on' : '') + (at > i ? ' done' : ''), 'aria-current': st.step === id ? 'step' : null,
        onclick: () => go(st.v, id),
      }, h('span', { class: 'lstep-num' }, at > i ? '✓' : i + 1), label)));
      if (st.step === 'listen') drawListen();
      else if (st.step === 'recall') drawRecall();
      else drawConnect();
    }

    function verseBlock(v, hide, size) {
      const verse = doc.verses[v - 1];
      return h('div', { class: 'qverse big', 'data-verse': v },
        verseBadge(v, { tabindex: -1 }),
        h('div', { class: 'qverse-main' },
          wordLine(doc, v, {
            size, hide,
            onWord: (i) => {
              if (hide && hide(i) !== 'show') { peek.add(v + ':' + i); draw(); return; }
              stopRun(); focus.show(v, i);
            },
          }),
          prefs().trans && (!hide || checked) ? h('p', { class: 'qtrans' }, Q.quran.translation(verse)) : null,
          !hide || checked ? noteLine(n + ':' + v) : null));
    }

    const turnCue = () => stage.querySelector('.your-turn-big') || actionBar.querySelector('.your-turn-big');
    /* play verses from → to; with gap, a pause after each for you to say it; onRep(k) before each round */
    async function playVerses(from, to, opts = {}) {
      const tok = startRun();
      const ms = navigator.mediaSession;
      if (ms) try {
        ms.metadata = new MediaMetadata({ title: `${doc.name} · ${from === to ? 'verse ' + from : 'verses ' + from + '–' + to}`, artist: 'Memorizing', album: 'Alif', artwork: [{ src: 'img/icon-512.png', sizes: '512x512', type: 'image/png' }] });
        ms.playbackState = 'playing';
        Q.media.set('pause', () => { stopRun(); draw(); ms.playbackState = 'paused'; });
        Q.media.set('play', () => { if (!run && resume) resume(); });
      } catch (e) { /* lock-screen controls are a nicety */ }
      const kids = !!reciter().repeats;
      try {
        for (let rep = 0; rep < (opts.times || 1); rep++) {
          if (opts.onRep) opts.onRep(rep);
          for (let v = from; v <= to; v++) {
            const pause = opts.gap && !kids;
            const nextV = v < to ? v + 1 : rep < (opts.times || 1) - 1 ? from : 0;
            await Q.audio.verse(n, v, prefs().reciter, null, opts.part ? { part: opts.part } : { flow: !pause && !!nextV && nextV === v + 1, next: nextV ? [n, nextV] : null });
            if (tok.stopped) return;
            if (pause) {
              const ms = Math.round(Q.audio.lastDuration() * 1000 / prefs().speed * 1.15 + 700);
              const t = turnCue();
              if (t) { t.hidden = false; const bar = t.querySelector('i'); bar.style.animationDuration = ms + 'ms'; bar.classList.remove('go'); void bar.offsetWidth; bar.classList.add('go'); }
              await Q.wait(ms, tok);
              if (t) t.hidden = true;
              if (tok.stopped) return;
            } else if (opts.gap) {
              await Q.wait(500, tok);
              if (tok.stopped) return;
            }
          }
          if (opts.onRepDone) opts.onRepDone(rep + 1);
        }
        if (opts.onDone) opts.onDone();
      } catch (e) { audioProblem(e); if (!isStop(e) && opts.onDone) opts.onDone(); }
      finally { if (run === tok) { run = null; setRun(null); if (ms) try { ms.playbackState = 'paused'; Q.media.set('pause', null); } catch (e) { /* */ } } const t = turnCue(); if (t) t.hidden = true; }
    }

    function reciterNote() {
      const chosen = Q.RECITER[prefs().reciter], used = reciter();
      if (chosen && chosen.chapter) return h('p', { class: 'small muted' }, `${chosen.label} is recorded as whole surahs, so verse by verse you hear ${used.label}.`);
      return null;
    }

    /* a long verse in parts, split at its pause marks, the way a teacher splits Ayat al-Kursi:
       [[first word, last word], …]; pieces under 4 words join the next, pieces over 16 are halved. null for a verse under 20 words */
    function partsOf(v) {
      const words = doc.verses[v - 1].words;
      if (words.length < 20) return null;
      const parts = [];
      let from = 0;
      words.forEach((w, i) => { if (/[\u06D6-\u06DB]/.test(w) || i === words.length - 1) { parts.push([from, i]); from = i + 1; } });
      const merged = [];
      parts.forEach(pt => { const last = merged[merged.length - 1]; if (last && last[1] - last[0] + 1 < 4) last[1] = pt[1]; else merged.push(pt.slice()); });
      const end = merged[merged.length - 1];
      if (merged.length > 1 && end[1] - end[0] + 1 < 4) { merged.pop(); merged[merged.length - 1][1] = end[1]; }
      // a stretch with no pause mark that is still too long to hold: halve it until each piece is 16 words at most
      const fine = [];
      const halve = ([a, b]) => { if (b - a + 1 <= 16) { fine.push([a, b]); return; } const mid = a + Math.floor((b - a + 1) / 2) - 1; halve([a, mid]); halve([mid + 1, b]); };
      merged.forEach(halve);
      return fine.length > 1 ? fine : null;
    }
    const timedParts = {};   // verse -> parts, once the reciter's word timings are known to be there
    function partsRow(v) {
      const parts = partsOf(v);
      if (!parts) return null;
      const box = h('div', { class: 'field parts-row' });
      const draw1 = () => box.replaceChildren(h('span', { class: 'label' }, 'In parts'),
        h('div', { class: 'seg' }, [['whole', 'Whole'], ...parts.map((pt, i) => [i, String(i + 1)])].map(([val, label]) =>
          h('button', { type: 'button', 'aria-pressed': String(val === 'whole' ? st.part == null : st.part === val), title: val === 'whole' ? 'The whole verse' : `Part ${val + 1}: words ${parts[val][0] + 1}–${parts[val][1] + 1}`,
            onclick: () => { stopRun(); st.part = val === 'whole' ? null : val; st.heard = 0; drawListen(); } }, label))),
        h('span', { class: 'small muted' }, 'A long verse: learn it part by part.'));
      if (timedParts[v]) draw1();
      else Q.audio.wordTimed(n, v, prefs().reciter).then(ok => { if (ok) { timedParts[v] = parts; if (box.isConnected) draw1(); } });
      return box;
    }

    function drawListen() {
      const v = st.v, N = reps();
      const parts = st.part != null ? partsOf(v) : null;
      const part = parts && parts[st.part] ? parts[st.part] : null;
      const counter = h('div', { class: 'rep-count', 'aria-live': 'polite' });
      const drawCount = (k, playing) => counter.replaceChildren(
        h('span', { class: 'rep-dots', 'aria-hidden': 'true' }, Array.from({ length: Math.min(N, 20) }, (_, i) => h('i', { class: i < k ? 'done' : i === k && playing ? 'now' : '' }))),
        h('span', { class: 'small muted' }, st.heard >= N ? `Done: ${N} times. Now try it from memory.` : playing ? `Time ${Math.min(k + 1, N)} of ${N}` : st.heard ? `${st.heard} of ${N} times` : `${N} times`));
      drawCount(st.heard, false);
      const turn = h('div', { class: 'your-turn-big', hidden: true }, h('span', null, 'Your turn: say it out loud'), h('i'));
      // phones: the count and the "your turn" cue sit in the sticky bar, so a long verse never hides them
      const phone = window.innerWidth <= 760;
      const block = verseBlock(v, null, 'xl');
      if (part) block.querySelectorAll('.qw[data-i]').forEach(el => { const i = Number(el.dataset.i); if (i < part[0] || i > part[1]) el.classList.add('off-part'); });
      stage.replaceChildren(
        h('div', { class: 'eyebrow' }, `Verse ${v} of ${count}` + (part ? ` · part ${st.part + 1} of ${parts.length}` : '')),
        block, similarNote(doc.n + ':' + v),
        phone ? null : turn, phone ? null : counter);
      const kids = !!reciter().repeats;
      const done = st.heard >= N;
      // one main button: start, then Stop while it plays; once heard enough, the main step is "from memory"
      const playing = btn => { btn.replaceChildren('■ Stop'); btn.classList.add('playing'); };
      const listenBtn = h('button', { class: 'btn lg' + (done ? '' : ' primary'), type: 'button', onclick: () => {
        if (run) { stopRun(); drawListen(); return; }
        resumeOnce = false;
        const startAt = st.heard >= N ? 0 : st.heard;
        if (startAt === 0) st.heard = 0;
        playing(listenBtn);
        playVerses(v, v, {
          times: N - startAt, gap: true, part,
          onRep: k => drawCount(startAt + k, true),
          onRepDone: k => { st.heard = startAt + k; drawCount(st.heard, true); },
          onDone: () => { drawCount(st.heard, false); drawListen(); },
        });
      } }, done ? `↻ Again ×${N}` : st.heard ? `▶ Keep going (${st.heard}/${N})` : `▶ Listen and repeat ×${N}`, done ? null : h('kbd', null, 'Space'));
      const onceBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
        if (run) { stopRun(); drawListen(); return; }
        resumeOnce = true;
        playing(onceBtn);
        playVerses(v, v, { part, onDone: () => drawListen() });
      } }, 'Play once');
      const nextBtn = h('button', { class: 'btn primary lg', type: 'button', onclick: () => go(v, 'recall') }, 'Next: from memory →');
      resume = () => (resumeOnce ? onceBtn : listenBtn).click();
      const times = h('div', { class: 'field inline' }, h('span', { class: 'label' }, 'Times'),
        h('div', { class: 'seg' }, REPS.map(x => h('button', { type: 'button', 'aria-pressed': String(N === x), onclick: () => { store().setQPref('reps', x); drawListen(); } }, x))));
      setControls(
        h('p', { class: 'muted' }, kids ? 'The children repeat each verse after the reciter. Say it together with them.' : 'Listen, then say it in the pause. Copy the reciter’s sounds and rhythm, not only the words.'),
        reciterNote(),
        done ? h('div', { class: 'row lmain' }, nextBtn, listenBtn) : h('div', { class: 'row lmain' }, listenBtn, onceBtn),
        times,
        partsRow(v),
        recorderBlock(v),
        done ? null : h('div', { class: 'row', style: { justifyContent: 'flex-end' } },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => go(v, 'recall') }, 'Skip to from memory →')));

      if (phone) actionBar.prepend(h('div', { class: 'laction-status' }, counter, turn));
    }

    function drawRecall() {
      const v = st.v;
      const lvl = FADE[st.level] || FADE[1];
      const hide = i => (checked || peek.has(v + ':' + i)) ? 'show' : lvl.hide(i);
      const rounds = h('div', { class: 'rep-count' },
        h('span', { class: 'rep-dots', 'aria-hidden': 'true' }, [1, 2, 3].map(k => h('i', { class: k < st.level ? 'done' : k === st.level ? 'now' : '' }))),
        h('span', { class: 'small muted' }, `Round ${st.level} of 3: ${lvl.label}`));
      stage.replaceChildren(h('div', { class: 'eyebrow' }, `Verse ${v} of ${count}`), rounds, verseBlock(v, hide, 'xl'));
      resume = checked ? () => playVerses(v, v) : null;
      setControls(
        h('p', { class: 'muted' }, checked ? 'How did it go?' : `Say the whole verse out loud. ${Q.tapWord} a hidden word if you need a peek.`),
        checked
          ? h('div', { class: 'row' },
            h('button', { class: 'btn', type: 'button', onclick: () => { stopRun(); checked = false; peek = new Set(); draw(); } , 'data-key': 'n' }, 'Not yet', h('span', { class: 'lbl-more' }, ', try again'), h('kbd', { class: 'kb-only' }, 'N')),
            h('button', { class: 'btn primary lg', type: 'button', onclick: () => {
              stopRun();   // the reciter must not read out the answer of the next round
              if (st.level < 3) { st.level++; checked = false; peek = new Set(); draw(); return; }
              store().qLearned(doc.verses[v - 1].key);
              if (onProgress) onProgress();
              st.level = 1;
              Q.toast(v < count ? `Verse ${v} memorized` : `Verse ${v} memorized: that was the last one`);
              if (v > 1) go(v, 'connect'); else if (v < count) go(v + 1, 'listen'); else go(v, 'done');
            } }, 'I said it right', st.level < 3 ? h('span', { class: 'lbl-more' }, ': hide more') : null, h('kbd', null, 'Space')))
          : h('div', { class: 'row' },
            h('button', { class: 'btn primary lg', type: 'button', onclick: () => { checked = true; draw(); playVerses(v, v); } }, 'Check: show and play', h('kbd', null, 'Space')),
            h('button', { class: 'btn ghost', type: 'button', onclick: () => go(v, 'listen') }, '← Listen again')),
        recorderBlock(v));
    }

    function drawConnect() {
      const v = st.v;
      const all = prefs().join === 'all';
      const from = all ? 1 : Math.max(1, v - 2);
      const blocks = [];
      resume = checked ? () => playVerses(from, v) : null;
      for (let x = from; x <= v; x++) blocks.push(verseBlock(x, i => (checked || peek.has(x + ':' + i)) ? 'show' : (i === 0 ? 'cue' : 'blank'), 'lg'));
      // the hidden words as short bars, so the first word of each verse (the cue) stays in view while you recite
      stage.replaceChildren(h('div', { class: 'eyebrow' }, from === v - 1 ? `Verses ${from} and ${v}, joined` : `Verses ${from} to ${v}, joined`), h('div', { class: 'join-blocks' }, ...blocks));
      const joinSeg = v > 3 ? h('div', { class: 'field inline' }, h('span', { class: 'label' }, 'Join with'),
        h('div', { class: 'seg' }, [['prev', 'the 2 verses before'], ['all', 'every verse so far']].map(([id, label]) => h('button', {
          type: 'button', 'aria-pressed': String((prefs().join === 'all' ? 'all' : 'prev') === id), onclick: () => { store().setQPref('join', id); checked = false; peek = new Set(); draw(); },
        }, label)))) : null;
      setControls(
        h('p', { class: 'muted' }, checked ? 'Did you get them all, in order?' : `Say verses ${from} to ${v} in one go, from memory.`),
        checked
          ? h('div', { class: 'row' },
            h('button', { class: 'btn', type: 'button', onclick: () => { stopRun(); checked = false; peek = new Set(); draw(); } , 'data-key': 'n' }, 'Not yet', h('span', { class: 'lbl-more' }, ', try again'), h('kbd', { class: 'kb-only' }, 'N')),
            h('button', { class: 'btn primary lg', type: 'button', onclick: () => { stopRun(); if (v < count) go(v + 1, 'listen'); else go(v, 'done'); } }, v < count ? `Yes. On to verse ${v + 1} →` : 'Yes. Finish', h('kbd', null, 'Space')))
          : h('div', { class: 'row' },
            h('button', { class: 'btn primary lg', type: 'button', onclick: () => { checked = true; draw(); playVerses(from, v); } }, 'Check: show and play', h('kbd', null, 'Space'))),
        checked ? null : joinSeg);
    }

    function drawDone() {
      store().qAdd(n);
      const sum = store().qSummary(n, count);
      stage.replaceChildren(h('div', { class: 'summary' },
        h('div', { class: 'big' }, 'Mā shāʾ Allāh'),
        h('p', null, sum.mem === count
          ? `All ${count} verses of ${doc.name} are memorized. Recite the whole surah once from memory to seal it.`
          : `You went through to the end. ${sum.mem} of ${count} verses are memorized; the others are marked in the verse row above.`)));
      const next = sum.mem === count && Q.quran.index ? Q.surahLib.nextOnPath(Q.quran.index, n) : null;
      const recite = primary => h('button', { class: 'btn' + (primary ? ' primary lg' : ''), type: 'button', onclick: () => { store().qSetLast({ n, tab: 'test' }); Q.go('surah-' + n); } }, 'Recite the whole surah', primary ? h('kbd', null, 'Space') : null);
      setControls(
        h('div', { class: 'row' }, next
          ? h('a', { class: 'btn primary lg', href: '#surah-' + next.n, onclick: () => store().qSetLast({ n: next.n, tab: 'learn' }) }, `Next: ${next.name} →`)
          : recite(true)),
        h('div', { class: 'row' },
          next ? recite(false) : null,
          h('button', { class: 'btn', type: 'button', onclick: () => go(1, 'listen') }, 'Go through it again')));
    }

    function recorderBlock(v) {
      if (!rec) return null;
      return rec.block(() => Q.audio.verse(n, v, prefs().reciter), { text: `${doc.name} ${n}:${v}, my recitation`, file: `${Q.slug(doc.name)}-${n}-${v}` }, stopRun);
    }

    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return; if (Q.keyForControl(e)) return;
      if (e.key === ' ') {
        e.preventDefault();
        const primary = actionBar.querySelector('.btn.primary.lg') || controls.querySelector('.btn.primary.lg');
        if (primary) primary.click();
      } else if (e.key === 'n' || e.key === 'N') {   // "Not yet": as easy to say from the keyboard as "I said it right"
        const b = actionBar.querySelector('[data-key="n"]') || controls.querySelector('[data-key="n"]');
        if (b) { e.preventDefault(); b.click(); }
      }
    }
    document.addEventListener('keydown', onKey);
    if (!store().state.quran.list.includes(n)) store().qAdd(n);
    draw();
    inView(false);
    const cleanup = () => { document.removeEventListener('keydown', onKey); stopRun(); if (rec) rec.dispose(); resume = null;
      for (const k of ['play', 'pause']) Q.media.set(k, null); };
    cleanup.redraw = () => { draw(); focus.redraw(); };
    return cleanup;
  }

  /* ---------- 3 Test ---------- */
  function testTab(doc, body, setRun, onProgress) {
    const n = doc.n, count = doc.verses.length;
    let run = null;
    let mode = null;
    function stopRun() { if (run) { run.cancel(); run = null; setRun(null); } }
    /* draw the test; on phones, bring it to the top of the screen */
    let shown = false;
    function show(...kids) {
      body.replaceChildren(...kids);
      if (window.innerWidth > 760 || !shown && !kids.length) return;
      const first = shown; shown = true;
      requestAnimationFrame(() => { if (body.isConnected) body.scrollIntoView({ block: 'start', behavior: first ? 'smooth' : 'auto' }); });
    }
    const scores = store().state.quran.tests || (store().state.quran.tests = {});
    let redrawActive = null;
    // half-way through a surah, test what you have learned (or choose the whole surah)
    const learnedVs = () => doc.verses.filter(v => store().qStatus(v.key) !== 'new').map(v => v.n);
    let scope = null;
    const partial = () => { const l = learnedVs().length; return l > 0 && l < count; };
    const vs = () => scope === 'learned' && partial() ? learnedVs() : doc.verses.map(v => v.n);
    const nextQs = () => { const set = new Set(vs()); return vs().filter(v => v < count && set.has(v + 1)); };
    /* word meanings, compared without case, the bracketed words or a leading "the", "and"…: "(of) mankind" is
       "mankind", "(to) the path" is "(The) path", "and not" is "Not". '' for a meaning that is only brackets ("[in it]"): never asked */
    const sameMeaning = m => String(m || '').toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
      .replace(/^((the|a|an|and|so|then) )+/, '');
    // one question per meaning, from the verses tested: [verse, word]
    const meaningQs = () => {
      const seen = new Set(), out = [];
      vs().forEach(v => doc.verses[v - 1].w.forEach((m, i) => { const k = sameMeaning(m); if (m && k && !seen.has(k)) { seen.add(k); out.push([v, i]); } }));
      return out;
    };
    const surahMeanings = () => [...new Map(doc.verses.flatMap(x => x.w).filter(m => sameMeaning(m)).map(m => [sameMeaning(m), m])).values()];

    function menu() {
      stopRun();
      redrawActive = null;
      mode = null;
      const best = scores[n] || {};
      if (scope == null) scope = partial() ? 'learned' : 'all';
      const lv = learnedVs();
      const span = lv.length && lv[lv.length - 1] - lv[0] + 1 === lv.length ? (lv.length === 1 ? `verse ${lv[0]}` : `verses ${lv[0]}–${lv[lv.length - 1]}`) : `${lv.length} verses`;
      const scopeSeg = partial() ? h('div', { class: 'field test-scope' }, h('span', { class: 'label' }, 'Test'),
        h('div', { class: 'seg' }, [['learned', 'What I’ve learned · ' + span], ['all', 'Whole surah']].map(([id, label]) => h('button', {
          type: 'button', 'aria-pressed': String(scope === id), onclick: () => { scope = id; menu(); },
        }, label)))) : null;
      const noNext = nextQs().length === 0;
      const card = (id, title, who, desc, disabled) => h('button', { type: 'button', class: 'tcard', disabled, onclick: () => start(id) },
        h('span', { class: 'qchip ' + (who === 'auto' ? 'auto' : '') }, who === 'auto' ? 'Checked for you' : 'You check'),
        h('b', null, title), h('span', { class: 'small muted' }, desc),
        best[id] ? h('span', { class: 'small' }, `Last time: ${Q.pct(best[id].score)} · ${Q.fmtDate(new Date(best[id].t), { month: 'short', day: 'numeric' })}`) : null);
      show(
        scopeSeg,
        h('div', { class: 'tcards' },
          card('recall', 'Say it from memory', 'self', 'Each verse starts hidden. Say it, reveal it, be honest.'),
          card('order', 'Put the words in order', 'auto', `The words of each verse are shuffled. ${Q.tapWord} them in the right order.`),
          card('next', 'What comes next?', 'auto', count < 3 ? 'Needs a surah with at least 3 verses.' : noNext ? 'Needs two verses in a row that you have learned.' : 'You see one verse. Pick how the next one starts.', count < 3 || noNext),
          card('meaning', 'What does it mean?', 'auto', 'A word in its verse is marked. Pick what it means.', surahMeanings().length < 4)));
    }

    function saveScore(id, score) {
      scores[n] = Object.assign({}, scores[n], { [id]: { score, t: Date.now() } });
      store().save();
    }

    function start(id) {
      mode = id;
      if (id === 'recall') { const sess = recallRun(vs().map(v => n + ':' + v), body, setRun, r => { run = r; }, res => { saveScore('recall', res.score); onProgress(); }, menu); redrawActive = sess.redraw; }
      if (id === 'recall' && window.innerWidth <= 760) requestAnimationFrame(() => body.scrollIntoView({ block: 'start', behavior: 'smooth' }));
      else if (id === 'order') orderRun();
      else if (id === 'meaning') meaningRun();
      else nextRun();
    }

    /* word order */
    function orderRun() {
      const list = vs();
      let at = 0, v = list[0], errors = 0, total = 0, perfect = 0;
      const p = prefs();
      function draw() {
        const verse = doc.verses[v - 1];
        const tr = Q.quran.translit(doc, v);
        const items = verse.words.map((ar, i) => ({ i, ar, tr: tr[i] }));
        const shuffled = items.length > 1 ? Q.shuffle(items) : items;
        if (items.length > 2 && shuffled.every((x, k) => x.i === k)) shuffled.reverse();
        let next = 0, mistakes = 0;
        const dir = 'rtl';   // build the verse in mushaf order, right to left
        const answer = h('div', { class: 'qline answer mode-' + p.text, dir, 'data-empty': `${Q.tapWord} the words in order${Q.touch ? '' : ' (or press 1–9)'}. The first word goes on the right.` });
        const pool = h('div', { class: 'qline pool mode-' + p.text, dir });
        const fb = h('div', { class: 'feedback' }, ' ');
        const label = x => [h('span', { class: 'qw-ar ar' }, x.ar), p.text === 'arabic' ? null : h('span', { class: 'qw-tr' }, x.tr)];
        shuffled.forEach(x => {
          const btn = h('button', { class: 'qw', type: 'button', onclick: () => {
            const want = items[next];
            if (x.ar === want.ar && x.tr === want.tr) {
              const hadFocus = document.activeElement === btn;
              btn.remove();
              if (hadFocus) { const nx = pool.querySelector('.qw'); if (nx) nx.focus(); }   // keyboard: on to the next word
              answer.append(h('span', { class: 'qw static placed' }, label(x)));
              next++;
              if (next === items.length) finishVerse(mistakes);
            } else {
              mistakes++; errors++;
              btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
              fb.className = 'feedback bad'; fb.replaceChildren(h('div', null, 'Not that one yet'));
            }
          } }, label(x));
          pool.append(btn);
        });
        show(
          h('div', { class: 'stage-top' }, h('span', { class: 'eyebrow' }, `Put the words in order · ${at + 1} of ${list.length}`), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { stopRun(); total ? done() : menu(); } }, 'End test')),
          h('div', { class: 'frame lstage' },
            h('div', { class: 'row' }, verseBadge(v, { tabindex: -1 }), h('span', { class: 'small muted' }, p.trans ? Q.quran.translation(verse) : '')),
            answer, h('hr', { class: 'soft' }), pool, fb));
        function finishVerse(m) {
          total++;
          if (!m) perfect++;
          fb.className = 'feedback good';
          fb.textContent = m ? `Done, with ${m} ${m === 1 ? 'slip' : 'slips'}` : 'Perfect';
          if (store().qStatus(verse.key) !== 'new') store().qGrade(verse.key, m === 0 ? 'good' : m <= 2 ? 'hard' : 'again');
          onProgress();
          const tok = makeRun(); stopRun(); run = tok; setRun(tok);
          answer.setAttribute('data-verse', v);
          Q.audio.verse(n, v, prefs().reciter).catch(audioProblem);
          const nextRow = h('div', { class: 'row test-next' },
            h('button', { class: 'btn primary lg', type: 'button', onclick: () => { stopRun(); if (at < list.length - 1) { v = list[++at]; draw(); } else done(); } }, at < list.length - 1 ? 'Next verse' : 'See result', h('kbd', null, 'Space')));
          body.append(nextRow);
          nextRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
      function done() {
        const score = total ? perfect / total : 0;
        saveScore('order', score);
        show(h('div', { class: 'frame lstage' }, h('div', { class: 'summary' },
          h('div', { class: 'big num' }, Q.pct(score)), h('p', null, `${perfect} of ${total} verses with no slips · ${errors} slips in total`))),
          h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: menu }, 'Back to tests'), h('button', { class: 'btn primary', type: 'button', onclick: orderRun }, 'Again')));
      }
      draw();
    }

    /* what a word means: 10 words from the verses tested, each with 4 meanings from the surah */
    function meaningRun() {
      const order = Q.shuffle(meaningQs()).slice(0, 10);
      const pool = surahMeanings();
      let k = 0, right = 0;
      function draw() {
        const [v, w] = order[k];
        const verse = doc.verses[v - 1];
        const target = verse.w[w];
        const seen = new Set([sameMeaning(target)]);
        const opts = [target];
        Q.shuffle(pool).forEach(m => { const t = sameMeaning(m); if (opts.length < 4 && !seen.has(t)) { seen.add(t); opts.push(m); } });
        const shuffled = Q.shuffle(opts);
        let answered = false;
        const fb = h('div', { class: 'feedback' }, ' ');
        const hear = i => { Q.audio.word(n, v, i, prefs().reciter).catch(() => {}); };
        const line = wordLine(doc, v, { meaning: false, slips: false, onWord: hear });
        // the word itself, large, above the choices (on a phone the whole verse would push them off the screen)
        const big = h('button', { class: 'ask-word', type: 'button', 'aria-label': 'Hear the word', onclick: () => hear(w) },
          h('span', { class: 'ar' }, arWord(doc, v, w, verse.words[w])),
          prefs().text !== 'arabic' ? h('span', { class: 'qw-tr' }, Q.quran.translit(doc, v)[w]) : null);
        line.querySelectorAll('.qw').forEach((b, i) => { b.removeAttribute('title'); if (i === w) b.classList.add('ask'); });
        const grid = h('div', { class: 'nopts' }, shuffled.map((m, i) => {
          const btn = h('button', { class: 'nopt', type: 'button', onclick: () => {
            if (answered) return;
            answered = true;
            const ok = m === target;
            if (ok) right++;
            grid.querySelectorAll('.nopt').forEach((b, j) => { if (shuffled[j] === target) b.classList.add('right'); else if (b === btn) b.classList.add('picked-wrong'); else b.classList.add('dim'); });
            fb.className = 'feedback ' + (ok ? 'good' : 'bad');
            fb.textContent = ok ? 'Right' : `It means “${target}”`;
            store()._day().q = (store()._day().q || 0) + 1; store().save();
            hear(w);
            const nextRow = h('div', { class: 'row test-next' },
              h('button', { class: 'btn primary lg', type: 'button', onclick: () => { stopRun(); k++; k < order.length ? draw() : done(); } }, k + 1 < order.length ? 'Next' : 'See result', h('kbd', null, 'Space')));
            fb.after(nextRow);
            nextRow.querySelector('button').focus({ preventScroll: true });
            nextRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          } }, h('span', { class: 'idx' }, i + 1), h('span', { class: 'nopt-m' }, m));
          return btn;
        }));
        show(
          h('div', { class: 'stage-top' }, h('span', { class: 'eyebrow' }, `What does it mean? · ${k + 1} of ${order.length}`), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { stopRun(); const asked = k + (answered ? 1 : 0); asked ? done(asked) : menu(); } }, 'End test')),
          h('div', { class: 'frame lstage' },
            h('div', { class: 'eyebrow' }, 'What does this word mean?'),
            big, grid, fb,
            h('div', { class: 'eyebrow' }, `In verse ${v}`),
            h('div', { class: 'qverse' }, verseBadge(v, { tabindex: -1 }), h('div', { class: 'qverse-main' }, line))));
      }
      function done(asked = order.length) {
        const score = asked ? right / asked : 0;
        saveScore('meaning', score);
        show(h('div', { class: 'frame lstage' }, h('div', { class: 'summary' },
          h('div', { class: 'big num' }, Q.pct(score)), h('p', null, `${right} of ${asked} right`))),
          h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: menu }, 'Back to tests'), h('button', { class: 'btn primary', type: 'button', onclick: meaningRun }, 'Again')));
      }
      draw();
    }

    /* what comes next */
    function nextRun() {
      const p = prefs();
      const order = Q.shuffle(nextQs());
      const texts = doc.verses.map(x => x.words.join(' '));
      let k = 0, right = 0;
      const opening = (v) => {
        const verse = doc.verses[v - 1];
        const tr = Q.quran.translit(doc, v);
        const take = Math.min(verse.words.length, 3);
        return { ar: verse.words.slice(0, take).join(' ') + (verse.words.length > take ? ' …' : ''), tr: tr.slice(0, take).join(' ') + (verse.words.length > take ? ' …' : '') };
      };
      function draw() {
        const v = order[k];
        const target = v + 1;
        // verse v's words come again: the verses before it say which time it is, and what follows it the other time stays
        // among the choices (the slip these surahs are known for); where nothing tells the place apart, it is left out
        const c = placeCue(texts, v), twin = x => x > 1 && x !== target && texts[x - 2] === texts[v - 1];
        const seen = new Set([opening(target).ar]);
        const opts = [target];
        Q.shuffle(doc.verses.map(x => x.n).filter(x => x !== target && x !== v && !(c < 0 && twin(x)))).forEach(x => {
          const o = opening(x).ar;
          if (opts.length < 4 && !seen.has(o)) { seen.add(o); opts.push(x); }
        });
        const shuffled = Q.shuffle(opts);
        let answered = false;
        const fb = h('div', { class: 'feedback' }, ' ');
        const grid = h('div', { class: 'nopts' }, shuffled.map((x, i) => {
          const o = opening(x);
          const btn = h('button', { class: 'nopt', type: 'button', onclick: () => {
            if (answered) return;
            answered = true;
            const ok = x === target;
            if (ok) right++;
            grid.querySelectorAll('.nopt').forEach((b, j) => { if (shuffled[j] === target) b.classList.add('right'); else if (b === btn) b.classList.add('picked-wrong'); else b.classList.add('dim'); });
            fb.className = 'feedback ' + (ok ? 'good' : 'bad');
            fb.textContent = ok ? 'Right' : twin(x) ? `That follows it at verse ${x - 1}. Here verse ${target} comes. Listen:` : `Verse ${target} starts differently. Listen:`;
            store()._day().q = (store()._day().q || 0) + 1; store().save();
            const tok = makeRun(); stopRun(); run = tok; setRun(tok);
            Q.audio.verse(n, target, prefs().reciter).catch(audioProblem);
            const nextRow = h('div', { class: 'row test-next' },
              h('button', { class: 'btn primary lg', type: 'button', onclick: () => { stopRun(); k++; k < order.length ? draw() : done(); } }, k + 1 < order.length ? 'Next' : 'See result', h('kbd', null, 'Space')));
            body.append(nextRow);
            nextRow.querySelector('button').focus({ preventScroll: true });   // Space: on to the next one (the clicked choice would take it)
            nextRow.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          } },
            h('span', { class: 'idx' }, i + 1),
            h('span', { class: 'ar' }, o.ar),
            p.text !== 'arabic' ? h('span', { class: 'qw-tr' }, o.tr) : null);
          return btn;
        }));
        show(
          h('div', { class: 'stage-top' }, h('span', { class: 'eyebrow' }, `What comes next? · ${k + 1} of ${order.length}`), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { stopRun(); const asked = k + (grid.querySelector('.right') ? 1 : 0); asked ? done(asked) : menu(); } }, 'End test')),
          h('div', { class: 'frame lstage' },
            c > 0 ? h('div', { class: 'qcue' }, h('span', { class: 'eyebrow' }, c === 1 ? `Verse ${v - 1}, and then` : `Verses ${v - c}–${v - 1}, and then`),
              ...Array.from({ length: c }, (_, i) => wordLine(doc, v - c + i, { size: 'sm', meaning: false }))) : null,
            h('div', { class: 'eyebrow' }, `After verse ${v}…`),
            h('div', { class: 'qverse' }, verseBadge(v, { tabindex: -1 }), h('div', { class: 'qverse-main' }, wordLine(doc, v, { size: 'lg', meaning: false }))),
            h('div', { class: 'eyebrow' }, `…verse ${target} begins with`),
            grid, fb));
      }
      // asked: how many were answered when you ended early (all of them otherwise)
      function done(asked = order.length) {
        const score = asked ? right / asked : 0;
        saveScore('next', score);
        show(h('div', { class: 'frame lstage' }, h('div', { class: 'summary' },
          h('div', { class: 'big num' }, Q.pct(score)), h('p', null, `${right} of ${asked} right`))),
          h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: menu }, 'Back to tests'), h('button', { class: 'btn primary', type: 'button', onclick: nextRun }, 'Again')));
      }
      draw();
    }

    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return; if (Q.keyForControl(e)) return;
      if ((mode === 'next' || mode === 'meaning') && /^[1-4]$/.test(e.key)) { const b = body.querySelectorAll('.nopt')[Number(e.key) - 1]; if (b) b.click(); }
      if (mode === 'order' && /^[1-9]$/.test(e.key)) { const b = body.querySelectorAll('.qline.pool .qw')[Number(e.key) - 1]; if (b) b.click(); }
      if (e.key === 'Escape' && mode) { const end = [...body.querySelectorAll('.stage-top button')].find(x => /End test/.test(x.textContent)); if (end) end.click(); }
      if (e.key === ' ' && mode !== 'recall') {
        const primary = body.querySelector('.btn.primary.lg');
        if (primary) { e.preventDefault(); primary.click(); }
      }
    }
    document.addEventListener('keydown', onKey);
    menu();
    const cleanup = () => { document.removeEventListener('keydown', onKey); stopRun(); if (recallCleanup) recallCleanup(); };
    cleanup.redraw = () => { if (redrawActive) redrawActive(); else if (!mode) menu(); };
    return cleanup;
  }

  /* ---------- recall: say it from memory (used by Test and Review) ---------- */
  let recallCleanup = null;
  /* look-alike verses (mutashābihāt) in other surahs: data/similar.json, built by tools/build_similar.py */
  let similarWait = null;
  const similarOf = key => (similarWait || (similarWait = fetch(Q.asset('data/similar.json')).then(r => r.ok ? r.json() : {}).catch(() => (similarWait = null, {}))))
    .then(d => (d && d[key]) || []);
  // a word's letters only, the way tools/build_similar.py compares them
  const bareAr = w => w.replace(/[^ء-غف-يٱ]/g, '').replace(/[ٱآأإ]/g, 'ا').replace(/ى/g, 'ي');
  /* which words of b are also in a, in order (longest common run of words): a Set of b's indexes */
  function sharedWords(a, b) {
    const A = a.map(bareAr), B = b.map(bareAr), L = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
    for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const same = new Set();
    for (let i = 0, j = 0; i < A.length && j < B.length;) { if (A[i] === B[j]) { same.add(j); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    return same;
  }
  /* the look-alike verse around the shared words, the words that differ marked; long shared stretches shortened to … */
  function similarLine(mine, other) {
    const same = sharedWords(mine, other);
    const idx = [...same];
    if (!idx.length) return null;
    const from = Math.max(0, Math.min(...idx) - 2), to = Math.min(other.length - 1, Math.max(...idx) + 3);
    const out = [];
    if (from > 0) out.push('… ');
    for (let j = from; j <= to; j++) {
      // inside a long run of shared words, keep its first two and last two
      const deep = j - 2 >= from && j + 2 <= to && [-2, -1, 0, 1, 2].every(d => same.has(j + d));
      if (deep) { if (out[out.length - 1] !== '… ') out.push('… '); continue; }
      out.push(same.has(j) ? h('span', null, other[j]) : h('mark', null, other[j]), ' ');
    }
    if (to < other.length - 1) out.push('…');
    return h('p', { class: 'ar similar-ar', dir: 'rtl', lang: 'ar' }, out);
  }
  function similarNote(key) {
    const el = h('div', { class: 'small muted similar-note' });
    const [n0, v0] = key.split(':').map(Number);
    similarOf(key).then(list => list.length && Q.quran.loadIndex().then(async index => {
      const name = k => { const [n, v] = k.split(':').map(Number); const m = index.find(x => x.n === n); return (m ? m.name : 'Surah ' + n) + ' ' + v; };
      el.append(h('p', null, 'Looks like ' + list.map(name).join(', ') + ': take care not to slip into it.'));
      // the first look-alike, with the words where the two verses part marked
      const [n1, v1] = list[0].split(':').map(Number);
      const [a, b] = await Promise.all([Q.quran.load(n0), Q.quran.load(n1)]);
      const mine = a.verses[v0 - 1].words, other = b.verses[v1 - 1].words;
      if (mine.map(bareAr).join(' ') === other.map(bareAr).join(' ')) {
        el.firstChild.textContent = 'Word for word the same as ' + name(list[0]) + (list.length > 1 ? '; also like ' + list.slice(1).map(name).join(', ') : '') + '.';
        return;
      }
      const line = similarLine(mine, other);
      if (line) el.append(h('p', { class: 'similar-label' }, name(list[0]) + ', the words that differ marked:'), line);
    })).catch(() => {});
    return el;
  }
  function recallRun(keys, body, setRun, setLocalRun, onDone, onExit, opts = {}) {
    if (recallCleanup) recallCleanup();
    const queue = keys.slice();
    const requeued = new Set();
    let i = 0, revealed = false;
    // each verse counts once, by its first answer (what memory gave); a missed one comes again, its last answer kept apart
    const first = new Map(), last = new Map(), marked = new Set();
    let run = null;
    function stopRun() { if (run) { run.cancel(); run = null; setRun(null); setLocalRun(null); } }

    async function draw() {
      const key = queue[i];
      const [n, v] = key.split(':').map(Number);
      const doc = await Q.quran.load(n);
      const verse = doc.verses[v - 1];
      const hide = () => revealed ? 'show' : 'blank';
      const cue = v > 1
        ? h('div', { class: 'qcue' }, h('span', { class: 'eyebrow' }, `After verse ${v - 1}`), wordLine(doc, v - 1, { size: 'sm', meaning: false }))
        : h('div', { class: 'qcue' }, h('span', { class: 'eyebrow' }, `Start of ${doc.name}`), n !== 1 ? h('span', { class: 'ar', style: { fontSize: '22px' } }, Q.BASMALA) : null);
      const firstHint = h('button', { class: 'btn ghost sm', type: 'button', onclick: () => {
        const el = body.querySelector('.recall-verse .qline');
        const first = el && el.querySelector('.qw');
        if (first) { const tr = Q.quran.translit(doc, v); first.classList.remove('blank'); first.classList.add('cue'); first.querySelector('.qw-ar').textContent = Q.quran.cue(verse.words[0], true); const t = first.querySelector('.qw-tr'); if (t) t.textContent = Q.quran.cue(tr[0], false); }
      } }, 'Hint: first letter');
      const verseEl = h('div', { class: 'qverse big recall-verse', 'data-verse': v }, verseBadge(v, { tabindex: -1 }),
        h('div', { class: 'qverse-main' }, wordLine(doc, v, { size: 'lg', hide, onWord: (w, btn) => {
          if (!revealed) return;
          // a word you slipped on: marked (tap again to unmark), and heard
          btn.classList.toggle('slip', store().qSlip(key, w, verse.words[w]));
          Q.audio.word(n, v, w, prefs().reciter).catch(audioProblem);
        } }),
          revealed && prefs().trans ? h('p', { class: 'qtrans' }, Q.quran.translation(verse)) : null,
          revealed ? similarNote(key) : null));
      const grade = g => {
        stopRun();
        if (store().qStatus(key) !== 'new') { store().qGrade(key, g); marked.add(key); }   // a test never marks a verse you have not learned yet
        if (!first.has(key)) first.set(key, g);
        last.set(key, g);
        if (g === 'again' && !requeued.has(key)) { requeued.add(key); queue.push(key); }
        i++; revealed = false;
        if (i < queue.length) draw(); else finish();
      };
      body.replaceChildren(
        h('div', { class: 'stage-top' },
          h('span', { class: 'eyebrow' }, `${opts.title || 'Say it from memory'} · ${Math.min(i + 1, queue.length)} of ${queue.length}`),
          h('div', { class: 'row' }, h('span', { class: 'small muted' }, `${doc.name} ${v}`), h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { stopRun(); onExit(); } }, opts.exitLabel || 'End test'))),
        h('div', { class: 'frame lstage' }, cue, verseEl,
          revealed ? null : h('p', { class: 'muted center' }, 'Say verse ' + v + ' out loud, then reveal it.')),
        revealed
          ? h('div', { class: 'row grade-row' },
            h('span', { class: 'muted' }, 'How did you do?'),
            h('button', { class: 'btn grade again', type: 'button', onclick: () => grade('again') }, h('kbd', null, '1'), 'Missed it'),
            h('button', { class: 'btn grade hard', type: 'button', onclick: () => grade('hard') }, h('kbd', null, '2'), 'Shaky'),
            h('button', { class: 'btn grade good', type: 'button', onclick: () => grade('good') }, h('kbd', null, '3'), 'Got it'),
            h('p', { class: 'small muted slip-hint' }, `${Q.tapWord} a word you slipped on to mark it.`))
          : h('div', { class: 'row grade-row' }, firstHint,
            h('button', { class: 'btn primary lg', type: 'button', onclick: reveal }, 'Reveal and listen', h('kbd', null, 'Space'))));
    }
    function reveal() {
      if (revealed) return;
      revealed = true;
      const [n, v] = queue[i].split(':').map(Number);
      draw().then(() => {
        stopRun(); run = makeRun(); setRun(run); setLocalRun(run);
        const tok = run;
        Q.audio.verse(n, v, prefs().reciter).catch(audioProblem).finally(() => { if (run === tok) { run = null; setRun(null); setLocalRun(null); } });
      });
    }
    function finish() {
      const f = [...first.values()], count = g => f.filter(x => x === g).length;
      const got = count('good'), shaky = count('hard'), missed = count('again');
      const fixed = [...requeued].filter(k => last.get(k) !== 'again').length;
      const score = f.length ? got / f.length : 0;
      const unmarked = f.length - [...first.keys()].filter(k => marked.has(k)).length;
      body.replaceChildren(h('div', { class: 'frame lstage' }, h('div', { class: 'summary' },
        h('div', { class: 'big num' }, Q.pct(score)),
        h('p', null, `${f.length} ${f.length === 1 ? 'verse' : 'verses'}: ${got} got it · ${shaky} shaky · ${missed} missed${fixed ? ` (${fixed} right the second time)` : ''}`),
        // only what will happen: verses come back only with revision reminders on, and only verses you have learned are marked
        marked.size && store().remindOn() ? h('p', { class: 'muted' }, 'Missed verses come back tomorrow, shaky ones soon, solid ones later.') : null,
        unmarked ? h('p', { class: 'muted' }, unmarked === f.length ? 'You have not learned these verses yet, so nothing was marked.' : `${unmarked} of them you have not learned yet, so they were not marked.`) : null)),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => onExit() }, opts.doneLabel || 'Back to tests')));
      onDone({ score });
    }
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return; if (Q.keyForControl(e)) return;
      if (e.key === ' ' && !revealed) { e.preventDefault(); reveal(); }
      if (revealed && /^[1-3]$/.test(e.key)) { const b = body.querySelectorAll('.grade')[Number(e.key) - 1]; if (b) b.click(); }
    }
    document.addEventListener('keydown', onKey);
    recallCleanup = () => { document.removeEventListener('keydown', onKey); stopRun(); recallCleanup = null; };
    draw();
    return { redraw: () => { if (i < queue.length) draw(); } };
  }

  /* the surahs you know by heart (every verse, or marked), in order: for "When it ends: my surahs";
     one you are still learning is not among them (its learned verses are on Learn's "Listen to verses 1–3") */
  function mySurahs() {
    const st = store().state.quran;
    return [...new Set(Object.keys(st.v).map(k => Number(k.split(':')[0])).concat(Object.keys(st.done).map(Number)))].filter(isKnown).sort((a, b) => a - b);
  }

  /* ---------------- review ---------------- */
  Q.views.review = function (root) {
    let alive = true;
    let run = null;
    loading(root);
    Q.quran.loadIndex().then(index => { if (alive) render(index); }).catch(e => alive && failed(root, e));

    /* Revise (murājaʿah): recite whole surahs you know, the way you would to a teacher */
    function render(index) {
      const body = h('div', { class: 'qbody' });
      const due = new Map(store().qReviseList().map(g => [g.n, g]));
      const mine = [...new Set(Object.keys(store().state.quran.v).map(k => Number(k.split(':')[0])))]
        .map(n => index.find(x => x.n === n)).filter(Boolean)
        .map(meta => ({ meta, sum: store().qSummary(meta.n, meta.verses), due: due.get(meta.n) }))
        .filter(x => x.sum.mem > 0)
        .sort((a, b) => (b.due ? 1 : 0) - (a.due ? 1 : 0) || a.meta.n - b.meta.n);
      const lastTime = n => {
        const t = Math.max(0, ...Object.entries(store().state.quran.v).filter(([k]) => k.startsWith(n + ':')).map(([, r]) => store().qRecitedAt(r)));
        if (!t) return '';
        const d = Q.daysBetween(new Date(t), new Date());
        return d <= 0 ? 'recited today' : d === 1 ? 'recited yesterday' : `recited ${d} days ago`;
      };
      const recite = (meta) => {
        Q.quran.load(meta.n).then(doc => {
          const known = doc.verses.filter(v => store().qStatus(v.key) !== 'new').map(v => v.key);   // revise what you have learned, not the rest
          session = recallRun(known.length ? known : doc.verses.map(v => v.key), body, r => { run = r; }, () => {}, () => { session = null; },
            () => { session = null; render(index); }, { title: 'Revise · ' + meta.name, exitLabel: 'Stop', doneLabel: 'Done' });
        });
      };
      // the verses that keep slipping: recite just those
      const shaky = store().qShaky();
      if (shaky.length) {
        const nameOf = n => { const m = index.find(x => x.n === n); return m ? m.name : 'Surah ' + n; };
        const shown = shaky.slice(0, 8);
        body.append(h('div', { class: 'card stack shaky-card' },
          h('div', { class: 'eyebrow' }, 'Verses that keep slipping'),
          h('p', { class: 'small muted' }, ...shown.flatMap((s, j) => { const [n, v] = s.key.split(':'); return [j ? ' · ' : '', `${nameOf(Number(n))} ${v}` + (s.miss > 1 ? ` (missed ${s.miss}×)` : ''),
            ...(s.words.length ? [': ', h('span', { class: 'ar slip-words', dir: 'rtl' }, s.words.join(' … '))] : [])]; }),
            shaky.length > shown.length ? ` · and ${shaky.length - shown.length} more` : ''),
          h('div', null, h('button', { class: 'btn primary', type: 'button', onclick: () => {
            session = recallRun(shaky.map(s => s.key), body, r => { run = r; }, () => {}, () => { session = null; },
              () => { session = null; render(index); }, { title: 'Revise · verses that slip', exitLabel: 'Stop', doneLabel: 'Done' });
          } }, shaky.length === 1 ? 'Recite this verse' : `Recite these ${shaky.length} verses`))));
      }
      body.append(mine.length
        ? h('div', { class: 'card stack revise-list' }, mine.map(({ meta, sum, due: d }) => h('div', { class: 'revise-row' + (d ? ' due' : '') },
          h('span', { class: 'srow-name' }, h('b', null, meta.name),
            h('span', { class: 'small muted' }, [sum.mem === sum.count ? 'Memorized' : `${sum.mem} of ${sum.count} verses`, lastTime(meta.n)].filter(Boolean).join(' · '))),
          d ? h('span', { class: 'qchip due' }, 'Time to revise') : null,
          h('span', { class: 'ar sname' }, meta.ar),
          h('button', { class: 'btn' + (d ? ' primary' : ''), type: 'button', onclick: () => recite(meta) }, 'Recite'))))
        : h('div', { class: 'frame lstage' }, h('div', { class: 'summary' },
          h('h2', null, 'Nothing to revise yet'),
          h('p', { class: 'muted' }, 'Surahs you memorize show up here, so you can recite them again now and then.'),
          h('a', { class: 'btn primary', href: '#surahs' }, 'Go to surahs'))));
      const byHeart = mine.filter(x => isKnown(x.meta.n));   // not a surah you are half-way through
      if (byHeart.length > 1) body.append(h('div', { class: 'card stack listen-all' },
        h('p', { class: 'small muted' }, `Hear the ${byHeart.length} surahs you know one after another, round and round, the way a teacher has you listen to your portion.`),
        h('div', null, h('button', { class: 'btn', type: 'button', onclick: () => {
          const first = mySurahs()[0];
          if (!first) return;
          store().setQPref('loop', 'mine');
          Q.autoPlay = first; store().qSetLast({ n: first, tab: 'listen' }); Q.go('surah-' + first);
        } }, '▶ Listen to all my surahs'))));
      const keepCard = keepMine(byHeart.map(x => x.meta));
      if (keepCard) body.append(keepCard);
      root.replaceChildren(h('div', { class: 'page quran-page' },
        h('div', { class: 'page-head' }, h('div', null,
          h('h1', null, 'Revise'),
          h('p', null, 'Recite a surah you know from memory, then check each verse. ' + (store().remindOn() ? 'Ones you have not recited for a while are marked.' : '')))),
        body));
    }
    /* the surahs you know, kept on this phone in one tap, so Revise works with no signal */
    function keepMine(metas) {
      if (!window.caches || !metas.length) return null;
      const rid = prefs().reciter, who = (Q.RECITER[rid] || {}).label || '';
      const todo = metas.filter(m => !Q.offline.isKept(m.n, rid));
      if (!todo.length) return h('p', { class: 'small muted keep-mine' }, `✓ All ${metas.length === 1 ? 'of it is' : metas.length + ' surahs are'} kept on this phone (${who}), to revise with no signal.`);
      if (!navigator.onLine) return null;
      const label = 'Keep my surahs offline';
      const btn = h('button', { class: 'btn', type: 'button', onclick: async () => {
        btn.disabled = true;
        let total = 0;
        for (let i = 0; i < todo.length; i++) {
          const m = todo[i], step = todo.length > 1 ? ` (${i + 1} of ${todo.length})` : '';
          btn.textContent = `Downloading ${m.name}${step}…`;
          try {
            total += await Q.offline.keep(m.n, rid, (got, of) => { if (btn.isConnected) btn.textContent = `Downloading ${m.name}${step} · ${Q.mbText(got)}${of && got <= of ? ' of ' + Q.mbText(of) : ''} MB…`; });
          } catch (err) {
            const full = err && (err.name === 'QuotaExceededError' || /quota/i.test(err.message || ''));
            Q.toast(full ? 'Not enough room on this phone. Remove surahs you kept in Setup, or free some space.'
              : navigator.onLine ? `Could not download ${m.name}. Try again later.` : 'You are offline: connect to download it.');
            break;
          }
        }
        if (total) Q.toast(`Kept on this phone · ${Q.mbText(total)} MB`);
        if (alive && location.hash === '#review') Q.go('review');
      } }, label);
      const others = metas.length - todo.length;
      Promise.all(todo.map(m => Q.offline.size(m.n, rid).catch(() => ({ bytes: 0 })))).then(sz => {
        const b = sz.reduce((a, x) => a + (x.bytes || 0), 0);
        if (b && btn.isConnected && !btn.disabled) btn.textContent = `${label} · about ${Q.mbText(b)} MB`;
      });
      return h('div', { class: 'card stack keep-mine' },
        h('p', { class: 'small muted' }, `To revise with no signal, keep the recitation (${who}) of ${todo.length === 1 ? todo[0].name : `the ${todo.length} surahs you know`} on this phone${others ? `; ${others} already kept` : ''}.`),
        h('div', null, btn));
    }
    let session = null;
    return () => { alive = false; if (run) run.cancel(); if (recallCleanup) recallCleanup(); Q.audio.stop(); };
  };

  /* ---------------- record yourself ---------------- */
  Q.recorder = function () {
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) return null;
    let media = null, url = null, tick = null, blob = null;
    const mine = new Audio();
    const playMine = () => new Promise(res => { if (!url) return res(); mine.src = url; mine.onended = res; mine.play().catch(res); });
    return {
      block(playReciter, label, stopOthers) {
        const wrap = h('div', { class: 'recorder' });
        const draw = (state) => {
          wrap.replaceChildren(...[
            h('span', { class: 'small muted' }, 'Pronunciation check: '),
            state === 'rec'
              ? h('button', { class: 'btn danger rec-on', type: 'button', 'aria-label': 'Stop recording', onclick: stopRec }, h('i', { class: 'rec-dot', 'aria-hidden': 'true' }), '■ Stop · ', h('span', { class: 'rec-time num' }, '0:00'))
              : h('button', { class: 'btn', type: 'button', onclick: startRec }, url ? '● Record again' : '● Record yourself'),
            url && state !== 'rec' ? h('button', { class: 'btn', type: 'button', onclick: () => { stopOthers(); playMine(); } }, '▶ Mine') : null,
            url && state !== 'rec' ? h('button', { class: 'btn', type: 'button', onclick: async () => { stopOthers(); try { await playReciter(); } catch (e) { if (!isStop(e)) audioProblem(e); return; } await playMine(); } }, '⇄ Reciter, then me') : null,
            url && state !== 'rec' && label ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { stopOthers(); Q.sendToTeacher(label.text, blob, label.file); } }, 'Send to my teacher') : null].filter(Boolean));
        };
        async function startRec() {
          stopOthers();
          const r = Q.voice.recorder();
          try { await r.start(); }
          catch (e) { r.dispose(); Q.toast('Microphone not allowed. Check the browser’s site settings.'); return; }
          media = r;
          draw('rec');
          // how long it has been recording; it stops on its own after 90 seconds, if you forget
          const t0 = Date.now();
          clearInterval(tick);
          tick = setInterval(() => {
            const s = Math.floor((Date.now() - t0) / 1000);
            const el = wrap.querySelector('.rec-time');
            if (el) el.textContent = mmss(s);
            if (s >= 90 || !wrap.isConnected) stopRec();
          }, 250);
        }
        async function stopRec() {
          clearInterval(tick);
          if (!media || !media.recording) return;
          const got = await media.stop(); media = null;
          if (got) { blob = got; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(got); }
          draw(url ? 'ready' : 'idle');
        }
        draw(url ? 'ready' : 'idle');
        return wrap;
      },
      reset() { mine.pause(); if (url) URL.revokeObjectURL(url); url = null; blob = null; },
      dispose() {
        clearInterval(tick);
        if (media) { media.dispose(); media = null; }   // stops the microphone too
        mine.pause();
        if (url) URL.revokeObjectURL(url);
      },
    };
  };
})(window.Q = window.Q || {});
