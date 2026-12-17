/* Alif — Practice.
   Read-aloud modes: you say it, reveal, and mark what you missed.
   Quiz modes: you pick an answer and the site checks it. */
(function (Q) {
  'use strict';
  const { h } = Q;
  /* lesson notes quote readings ("سَجَىٰ is “sajā”"); in Portuguese, give the Portuguese spelling,
     but only where the English one comes straight from the word (some quotes join it to the next word) */
  const SAY_RE = /([\u0600-\u06FF\u08D3-\u08FF]+) is “([^”]+)”/g;
  function sayText(s) {
    if (!s || Q.SCHEME !== 'pt' || !Q.words) return s;
    return s.replace(SAY_RE, (m, ar, tr) => (Q.words.read(ar, 'en').text === tr ? `${ar} is “${Q.words.read(ar, 'pt').text}”` : m));
  }

  Q.views = Q.views || {};

  const ROUND_CHOICES = [8, 12, 20, 30];
  const MARK_CHIPS = [
    { ids: ['a'], ar: 'بَ', label: 'Fatḥa' },
    { ids: ['i'], ar: 'بِ', label: 'Kasra' },
    { ids: ['u'], ar: 'بُ', label: 'Ḍamma' },
    { ids: ['an', 'in', 'un'], ar: 'بً بٍ بٌ', label: 'Tanwīn' },
  ];

  // the Iqra page you are looking at, when it is not the one saved as yours (your teacher's): for this visit only
  let iqView = null;

  Q.views.practice = function (root) {
    const store = Q.store;
    const cfg = store.state.practice;
    if (!Q.MODE[cfg.mode]) cfg.mode = 'sounds';
    let session = null;
    let round = null;
    let only = Q.practiceOnly || null;   // temporary letter list, e.g. one mix-up pair from Progress
    Q.practiceOnly = null;
    let advanceTimer = null;

    const mode = () => Q.MODE[cfg.mode];
    const isQuiz = () => mode().kind === 'quiz';
    const isWords = () => mode().uses.includes('level');     // real words from the Quran (not the letter drills)
    let onlyWords = null;                                    // "practise the missed words"
    let fixMode = !!Q.openFix && Q.store.fixList().length > 0;   // Words: only the words missed on Iqra pages (Learn's link opens it)
    Q.openFix = false;
    const fixWords = () => store.fixList().map(ar => Q.words.wordOf(ar));
    if (fixMode) onlyWords = fixWords();
    // from an Iqra page: to Words, just the words to fix
    function practiseFix() {
      fixMode = true; onlyWords = fixWords();
      if (mode().unit !== 'words') set('mode', Q.MODE_FOR.words.read, 'session');
      else { renderModeBar(); startSession(); }
    }
    // after an answer: what is left to fix; all done, back to the usual words, and say so
    function fixLeft() {
      if (!fixMode) return;
      onlyWords = fixWords();
      if (!onlyWords.length) { fixMode = false; onlyWords = null; Q.toast('All the Iqra words fixed · Mā shāʾ Allāh'); }
      renderModeBar();
    }
    Q.quran.loadIndex().catch(() => {});                     // surah names for "from Al-Baqarah 2:30"

    /* ---------------- layout ---------------- */
    const setupEl = h('aside', { class: 'setup card', id: 'practice-options' });
    const modeBar = h('div', { class: 'mode-bar' });
    const stageTop = h('div', { class: 'stage-top' });
    const stageEl = h('div', { class: 'frame stage' });
    const actionsEl = h('div', { class: 'stage-actions' });
    const layout = h('div', { class: 'practice' + (!cfg.showSetup ? ' focus' : '') }, setupEl, h('div', { class: 'stage-wrap' }, stageTop, stageEl, actionsEl));
    root.append(h('div', { class: 'page practice-page' },
      h('div', { class: 'page-head' }, h('h1', null, 'Alphabet'), Q.sectionTabs(Q.LETTER_TABS, 'practice')),
      modeBar,
      layout));

    /* What (letters or words) and how (read aloud, pick, type): always in view */
    function renderModeBar() {
      const m = mode();
      const units = [['letters', 'Letters'], ['words', 'Words']].concat(store.state.settings.iqraBook !== 0 || m.unit === 'iqra' ? [['iqra', 'Iqra book']] : []);
      const what = h('div', { class: 'seg seg-what', role: 'group', 'aria-label': 'What to practise' },
        units.map(([u, label]) => h('button', { type: 'button', 'aria-pressed': String(m.unit === u), onclick: () => switchTo(u, m.how) }, label)));
      const hows = [['read', 'Read aloud', 'Read'], ['pick', 'Pick the answer', 'Pick']].concat(m.unit !== 'letters' ? [['type', 'Type it', 'Type']] : []);
      const how = h('div', { class: 'seg', role: 'group', 'aria-label': 'How' },
        hows.map(([x, label, short]) => h('button', { type: 'button', 'aria-pressed': String(m.how === x), 'aria-label': label, onclick: () => switchTo(m.unit, x) },
          h('span', { class: 'lbl-long' }, label), h('span', { class: 'lbl-short', 'aria-hidden': 'true' }, short))));
      const level = isWords() ? h('label', { class: 'mode-level' }, h('span', { class: 'small muted' }, 'Level'),
        h('select', { class: 'input', 'aria-label': 'Word level', onchange: e => set('wLevel', Number(e.target.value), 'session') },
          Q.WORD_LEVELS.map(L => h('option', { value: L.n, selected: L.n === wordLevel() }, `${L.label} · ${L.sub}`)))) : null;
      // the words you missed on Iqra pages: practise just those until each is right twice in a row
      const nFix = m.unit === 'words' ? store.fixList().length : 0;
      const fixChip = nFix || fixMode ? h('button', { class: 'btn sm fix-chip', type: 'button', 'aria-pressed': String(fixMode),
        title: 'Words you missed on Iqra pages; each leaves the list after two right answers in a row',
        onclick: () => { fixMode = !fixMode; onlyWords = fixMode ? fixWords() : null; renderModeBar(); startSession(); } }, nFix ? `To fix (${nFix})` : 'To fix ✓') : null;
      modeBar.replaceChildren(what, how, level, fixChip, m.unit === 'iqra' ? iqraPicker() : null);
    }

    /* ---------------- Iqra book: page by page ---------------- */
    const isIqra = () => mode().unit === 'iqra';
    const savedBook = () => Math.min(6, Math.max(1, store.state.settings.iqraBook || 1));
    const savedPage = () => Math.min(Q.IQRA_BOOKS[savedBook()].pages, Math.max(1, parseInt(store.state.settings.iqraPage, 10) || 1));
    const iqBook = () => (iqView ? iqView.b : savedBook());
    const iqPage = () => (iqView ? iqView.p : savedPage());
    /* looking at another page does not move your page: Setup and Learn keep the one your teacher gave you */
    function setIq(b, p) {
      iqView = b === savedBook() && p === savedPage() ? null : { b, p };
      renderModeBar();
      renderSetup();
      startSession();
    }
    function makeMyPage() {
      store.setSetting('iqraBook', iqBook());
      store.setSetting('iqraPage', iqPage());
      iqView = null;
      renderModeBar();
      Q.toast(`Your page is now Iqra ${iqBook()}, page ${iqPage()}`);
    }
    function stepPage(d) {
      let b = iqBook(), p = iqPage() + d;
      if (p > Q.IQRA_BOOKS[b].pages) { if (b === 6) return; b++; p = 1; }
      if (p < 1) { if (b === 1) return; b--; p = Q.IQRA_BOOKS[b].pages; }
      setIq(b, p);
    }
    function iqraPicker() {
      const b = iqBook(), p = iqPage(), ls = Q.iqra.lesson(b, p);
      return h('div', { class: 'iq-picker' },
        h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': 'Previous page', disabled: b === 1 && p === 1, onclick: () => stepPage(-1) }, '‹'),
        h('select', { class: 'input', 'aria-label': 'Iqra book', onchange: e => setIq(Number(e.target.value), 1) },
          [1, 2, 3, 4, 5, 6].map(n => h('option', { value: n, selected: n === b }, 'Book ' + n))),
        h('select', { class: 'input', 'aria-label': 'Page', onchange: e => setIq(b, Number(e.target.value)) },
          Array.from({ length: ls.pages }, (_, i) => h('option', { value: i + 1, selected: i + 1 === p }, 'Page ' + (i + 1)))),
        h('button', { class: 'btn ghost sm', type: 'button', 'aria-label': 'Next page', disabled: b === 6 && p === ls.pages, onclick: () => stepPage(1) }, '›'),
        h('span', { class: 'iq-pick-title' }, ls.title),
        iqView ? h('span', { class: 'iq-mine' },
          h('span', { class: 'small muted' }, `Your page: Iqra ${savedBook()}, page ${savedPage()}`),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => setIq(savedBook(), savedPage()) }, 'Back to it'),
          h('button', { class: 'btn sm', type: 'button', onclick: makeMyPage }, 'Make this my page')) : null);
    }
    /* an Iqra item in the shape the pick and type rounds use */
    function iqWrap(it) {
      return {
        iq: it, w: { ar: it.ar, ref: it.ref || '', m: it.m || '', f: 0 },
        reading: { text: it.text, chunks: it.chunks.map(c => ({ text: c.text, letter: c.letter, vowel: c.vowel, toks: [] })), tokens: [] },
        units: it.chunks.map(c => ({ letter: c.letter, vowel: c.vowel, text: c.text, sound: c.text, wrong: false })),
      };
    }
    /* the teacher's word when something was read wrong: the letter's sound, and the one it gets mixed up with */
    function iqHint(u) {
      const ls = session.iq ? session.iq.lesson : session.iqLesson;
      const rule = ls.say ? Q.mixed(sayText(ls.say)) : null;   // mixed: Arabic and Latin in reading order, as at the top of the page
      if (u && u.letter && Q.L[u.letter]) {
        const l = Q.L[u.letter];
        const pair = Q.iqra.PAIRS.find(pp => pp.includes(u.letter));
        const other = pair ? Q.L[pair[0] === u.letter ? pair[1] : pair[0]] : null;
        const said = other && !l.tip.includes(other.ch) ? [' Not ', other.name + ' ', h('span', { class: 'ar inline' }, other.ch), '.'] : null;
        const tip = [h('b', null, l.name + ' '), h('span', { class: 'ar inline' }, l.ch), ': ', Q.mixed(l.tip), said];
        // books 3-6 teach a rule on each page: the letter you missed first, then the page's rule
        return ls.book <= 2 || !rule ? tip : [...tip, h('span', { class: 'iq-rule' }, 'This page: ', rule)];
      }
      return rule;
    }
    function iqLog(entry) {
      const st = store.state;
      st.iqra = st.iqra || { log: [] };
      st.iqra.log.push(Object.assign({ at: Date.now() }, entry));
      const pages = st.iqra.pages || (st.iqra.pages = {}), k = entry.b + ':' + entry.p;
      const e = pages[k] || (pages[k] = { n: 0, fluent: false, at: 0 });
      e.n++; e.fluent = e.fluent || !entry.w; e.at = Date.now();
      if (st.iqra.log.length > 300) st.iqra.log = st.iqra.log.slice(-300);
      store.save();
    }
    /* the page and what to fix, as a message for the teacher (WhatsApp and the rest from the share sheet) */
    const teacherText = e => `Iqra ${e.b}, page ${e.p}: ` + (e.w
      ? `${e.w} to fix` + ((e.miss || []).length ? ' — ' + e.miss.map(([ar, t]) => `${ar} ${t}`).join(', ') : '')
      : 'fluent and correct');
    // with the recording of the page, when there is one and the phone can share files (WhatsApp, Mail…)
    const sendToTeacher = (e, rec) => Q.sendToTeacher(teacherText(e), rec && rec.blob, `iqra-${e.b}-${e.p}`);
    /* reading the page aloud into the microphone, to send to the teacher with how it went.
       It belongs to the page, not to the screen: rows are drawn again as you go, the recording carries on. */
    const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
    let pageRec = null;   // { key, state: 'rec' | 'ready', media, stream, chunks, blob, url, t0, tick, player, onDone }
    const pageKey = () => session && session.iq ? session.iq.lesson.book + ':' + session.iq.lesson.page : '';
    function dropPageRec() {
      if (!pageRec) return;
      clearInterval(pageRec.tick);
      try { if (pageRec.media && pageRec.media.state === 'recording') { pageRec.media.onstop = null; pageRec.media.stop(); } } catch (e) { /* gone */ }
      if (pageRec.stream) pageRec.stream.getTracks().forEach(t => t.stop());
      if (pageRec.player) pageRec.player.pause();
      if (pageRec.url) URL.revokeObjectURL(pageRec.url);
      pageRec = null;
    }
    const stopPageRec = () => new Promise(res => {
      if (!pageRec || pageRec.state !== 'rec') return res();
      pageRec.onDone = res;
      clearInterval(pageRec.tick);
      try { pageRec.media.stop(); } catch (e) { res(); }
    });
    const refreshRec = () => document.querySelectorAll('.iq-rec').forEach(el => el.replaceWith(recBox()));
    async function startPageRec() {
      dropPageRec();
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { Q.toast('Microphone not allowed. Check the browser’s site settings.'); return; }
      const media = new MediaRecorder(stream);
      const rec = pageRec = { key: pageKey(), state: 'rec', media, stream, chunks: [], t0: Date.now() };
      media.ondataavailable = ev => { if (ev.data && ev.data.size) rec.chunks.push(ev.data); };
      media.onstop = () => {
        rec.blob = new Blob(rec.chunks, { type: media.mimeType || 'audio/webm' });
        rec.url = URL.createObjectURL(rec.blob);
        rec.state = 'ready';
        stream.getTracks().forEach(t => t.stop());
        if (rec.onDone) rec.onDone();
        if (pageRec === rec) refreshRec();
      };
      media.start(1000);
      // the time so far; it stops on its own after 5 minutes, if you forget
      rec.tick = setInterval(() => {
        const sec = Math.floor((Date.now() - rec.t0) / 1000);
        document.querySelectorAll('.iq-rec .rec-time').forEach(el => { el.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; });
        if (sec >= 300) stopPageRec();
      }, 250);
      refreshRec();
    }
    function recBox() {
      const box = h('div', { class: 'iq-rec' });
      if (!canRecord() || !session || !session.iq) return box;
      if (pageRec && pageRec.key !== pageKey()) dropPageRec();   // another page: that recording is not this one
      if (pageRec && pageRec.state === 'rec') {
        box.append(h('button', { class: 'btn danger sm rec-on', type: 'button', 'aria-label': 'Stop recording', onclick: () => stopPageRec() },
          '■ Stop · ', h('span', { class: 'rec-time num' }, (sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`)(Math.floor((Date.now() - pageRec.t0) / 1000)))));
      } else if (pageRec && pageRec.state === 'ready') {
        box.append(
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { const a = pageRec.player || (pageRec.player = new Audio(pageRec.url)); a.currentTime = 0; a.play().catch(() => {}); } }, '▶ Listen to yourself'),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: startPageRec }, '● Record again'),
          h('span', { class: 'small muted' }, 'It goes with “Send to my teacher”'));
      } else {
        box.append(h('button', { class: 'btn ghost sm', type: 'button', onclick: startPageRec }, '● Record yourself reading'),
          h('span', { class: 'small muted' }, 'to send to your teacher'));
      }
      return box;
    }
    function performanceCard(max = 8) {
      const log = ((store.state.iqra || {}).log || []).slice(-max).reverse();
      if (!log.length) return null;
      return h('div', { class: 'perf-card' },
        h('div', { class: 'eyebrow' }, 'Your performance card'),
        h('table', null, h('tbody', null, log.map(e => [h('tr', null,
          h('td', { class: 'num' }, Q.fmtDate(new Date(e.at), { month: 'short', day: 'numeric' })),
          h('td', null, `Book ${e.b}, page ${e.p}`),
          h('td', { class: e.w ? 'bad' : 'good' }, e.w ? `${e.w} to fix` : '✓ fluent'),
          h('td', null, h('button', { class: 'btn ghost sm', type: 'button', title: 'Send this page to your teacher', onclick: () => sendToTeacher(e) }, 'Send'))),
          // the words you missed on that page (older entries have only the count)
          (e.miss || []).length ? h('tr', { class: 'perf-miss' }, h('td'), h('td', { colspan: 3 },
            h('div', { class: 'missed' }, e.miss.map(([ar, t]) => h('span', { class: 'miss-chip word' }, h('span', { class: 'ar' }, ar), h('b', null, t)))))) : null]))));
    }
    function switchTo(unit, how) {
      const cur = mode();
      if (cur.unit === unit && cur.how === how) return;
      const table = Q.MODE_FOR[unit];
      set('mode', table[how] || table.read, 'session');
    }

    function toggleSetup() {
      store.setPractice('showSetup', !cfg.showSetup);
      layout.classList.toggle('focus', !cfg.showSetup);
      if (session && session.over) renderSummaryTop(); else if (round) renderTop();
      // phones: the settings open off screen otherwise, so the button seemed to do nothing
      if (cfg.showSetup && window.innerWidth <= 760) requestAnimationFrame(() => setupEl.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }

    /* ---------------- pool & generation ---------------- */
    /* The letters you selected below are the limit: nothing outside them is ever shown,
       not as a question, an option, a mix-up partner or a "said instead" choice. */
    function selected() {
      let ids = Q.LETTERS.filter(l => cfg.groups.includes(l.group)).map(l => l.id);
      if (mode().sound) ids = ids.filter(id => !Q.L[id].noSound);
      return ids;
    }
    /* a narrower focus inside the selection: a pair from Progress, or your weak spots */
    function focusIds() {
      if (only && only.length) return only;
      if (cfg.focus === 'weak' && session && session.focusIds && session.focusIds.length) return session.focusIds;
      return null;
    }
    function pool() {
      const sel = selected();
      const f = focusIds();
      return f ? f.filter(id => sel.includes(id)) : sel;
    }
    /* letters allowed as quiz options; falls back to all only if fewer than 2 are selected */
    function allowed() {
      const sel = selected();
      return new Set(sel.length >= 2 ? sel : Q.LETTERS.map(l => l.id));
    }
    const marks = () => cfg.marks && cfg.marks.length ? cfg.marks : ['a'];

    /* Picking letters: weak ones come up more often, but never back to back, and with surprises.
       - weak letters are at most about 2.5× as likely as strong ones
       - the last few letters you saw (about half the pool, up to 4) sit out
       - 1 pick in 4 is plain random; with a focus (weak spots, a pair), 1 in 4 comes from the rest of your selection */
    let recent = [];
    const remember = id => { recent.push(id); if (recent.length > 12) recent.shift(); };
    const widePool = selected;
    const weightOf = id => {
      if (!cfg.focusWeak) return 1;
      return 1 + 1.5 * Math.min(1, Math.max(0, (store.weight(id) - 0.8) / 4));
    };
    function choose(ids, avoid = []) {
      const k = Math.min(4, Math.floor(ids.length / 2));
      const resting = new Set(recent.slice(-k));
      let choices = ids.filter(x => !avoid.includes(x) && !resting.has(x));
      if (!choices.length) choices = ids.filter(x => !avoid.includes(x) && x !== recent[recent.length - 1]);
      if (!choices.length) choices = ids.filter(x => !avoid.includes(x));
      if (!choices.length) choices = ids;
      if (focusIds() && Math.random() < 0.25) {
        const wider = widePool().filter(x => !ids.includes(x) && !resting.has(x) && !avoid.includes(x));
        if (wider.length) return Q.pick(wider);
      }
      if (Math.random() < 0.25) return Q.pick(choices);
      return Q.weightedPick(choices, weightOf);
    }
    function nextLetter(ids, prev, avoid = []) {
      let id = null;
      // the letter you usually mix this one up with (your own mix-ups) comes right after it
      if (prev && !id) {
        const mine = store.partners(prev).map(p => p.id).filter(x => ids.includes(x) && x !== prev && !avoid.includes(x));
        if (mine.length && Math.random() < (focusIds() ? 0.45 : 0.25)) id = mine[0];
      }
      if (!id && cfg.lookalikes && prev && Math.random() < 0.3) {
        const like = (Q.L[prev].like || []).filter(x => ids.includes(x) && x !== prev && !avoid.includes(x) && !recent.slice(-3).includes(x));
        if (like.length) id = Q.pick(like);
      }
      if (!id) id = choose(ids, prev ? [...avoid, prev] : avoid);
      remember(id);
      return id;
    }

    function makeRow() {
      const ids = pool();
      const units = [];
      let prev = null;
      for (let i = 0; i < cfg.rowLen; i++) {
        const id = nextLetter(ids, prev, units.slice(-2).map(u => u.letter));
        prev = id;
        if (cfg.mode === 'names') units.push({ letter: id, text: Q.L[id].ch, wrong: false });
        else {
          const v = Q.pick(marks());
          const syl = Q.syllable(id, v);
          units.push({ letter: id, vowel: v, text: syl.text, sound: syl.sound, wrong: false });
        }
      }
      return { kind: 'row', units };
    }

    function makeJoined() {
      const ids = pool();
      const words = [];
      for (let w = 0; w < cfg.words; w++) {
        const len = Math.random() < 0.5 ? 2 : 3;
        const units = [];
        let prev = null;
        for (let i = 0; i < len; i++) {
          let cand = i === 0 ? ids : ids.filter(x => x !== 'alif');
          if (!cand.length) cand = ids;
          const id = nextLetter(cand, prev);
          prev = id;
          let vs = marks();                       // tanwīn only on the last letter of a word
          if (i < len - 1) { const inner = vs.filter(v => v.length === 1); vs = inner.length ? inner : ['a']; }
          const v = Q.pick(vs);
          const syl = Q.syllable(id, v);
          units.push({ letter: id, vowel: v, text: syl.text, sound: syl.sound, wrong: false });
        }
        words.push(units);
      }
      return { kind: 'joined', words, units: words.flat() };
    }

    /* ---------------- words ---------------- */
    /* the level follows your Iqra book until you pick one */
    function wordLevel() {
      if (cfg.wLevel >= 2 && cfg.wLevel <= 6) return cfg.wLevel;
      const book = store.state.settings.iqraBook;
      return book >= 2 && book <= 6 ? book : book === 1 ? 2 : 3;
    }
    const wordAllowed = () => new Set(Q.LETTERS.filter(l => cfg.groups.includes(l.group)).map(l => l.id));
    const wordPool = () => Q.words.pool({ level: wordLevel(), len: cfg.wLen, allowed: wordAllowed() });
    let recentWords = [];
    function wordWeight(w) {
      let wt = 1 + Math.log10(1 + w.f) / 2;                 // common words a little more often
      if (cfg.focusWeak) { const ids = [...w.ids]; wt *= ids.reduce((a, id) => a + weightOf(id), 0) / ids.length; }
      return wt;
    }
    /* mostly words of your level, some easier ones; never the same word twice in a row of sessions */
    function pickWords(k) {
      const all = wordPool();
      const top = all.filter(w => w.lv === wordLevel());
      const out = [];
      for (let i = 0; i < k; i++) {
        const src = onlyWords && onlyWords.length ? onlyWords : (top.length >= 8 && Math.random() < 0.7 ? top : all);
        const fresh = w => !out.includes(w) && !recentWords.includes(w.ar) && !(session && session.usedWords && session.usedWords.has(w.ar));
        let cand = src.filter(fresh);
        if (!cand.length) cand = src.filter(w => !out.includes(w));
        if (!cand.length) break;
        if (cand.length > 300) cand = Q.shuffle(cand.slice()).slice(0, 300);
        const w = Q.weightedPick(cand, wordWeight);
        out.push(w);
        recentWords.push(w.ar); if (recentWords.length > 80) recentWords.shift();
        if (session && session.usedWords) session.usedWords.add(w.ar);
      }
      return out;
    }
    function wordItem(w) {
      const r = Q.words.read(w.ar);
      return { w, reading: r, units: r.chunks.map(c => ({ letter: c.letter, vowel: c.vowel, text: c.text, sound: c.text, wrong: false })) };
    }
    function makeWordRead() {
      const words = pickWords(cfg.words).map(wordItem);
      return { kind: 'words', words, units: words.flatMap(x => x.units) };
    }
    function makeWordPick() {
      const item = wordItem(pickWords(1)[0]);
      return { kind: 'wpick', item, options: Q.words.options(item.w, wordPool(), wordLevel(), wordAllowed()), picked: null };
    }
    function makeWordType() {
      return { kind: 'wtype', item: wordItem(pickWords(1)[0]), typed: '', result: null };
    }
    /* the group of sounds that holds a given letter of the word */
    function chunkOf(item, unitIndex) {
      const r = item.reading;
      const j = r.chunks.findIndex(c => c.toks.some(t => r.tokens[t].u === unitIndex));
      return j < 0 ? 0 : j;
    }
    /* stats for a checked word: which sound was missed, and the letter you read instead */
    function recordWord(item, wrongIdx, said) {
      store.recordRound({
        mode: cfg.mode,
        units: item.units.map((u, j) => ({ letter: u.letter, vowel: u.vowel, wrong: wrongIdx.includes(j), said: wrongIdx.includes(j) ? said : undefined })).filter(u => u.letter && Q.L[u.letter]),
        revealMs: null, activeMs: performance.now() - round.shownAt,
      });
    }
    function scoreQuestion(wrong, item) {
      store.fixAnswer(item.w.ar, !wrong);
      fixLeft();
      const ms = performance.now() - round.shownAt;
      session.n++; session.ms += Math.min(ms, 60000);
      item.units.forEach(u => { if (u.letter) session.seen.add(u.letter); });
      if (wrong) {
        session.w++; session.streak = 0;
        if (!session.missedWords.includes(item.w)) session.missedWords.push(item.w);
      } else { session.streak++; session.bestStreak = Math.max(session.bestStreak, session.streak); }
      session.done.push(wrong ? 'miss' : 'done');
    }
    function answerWordPick(i) {
      if (!round || round.kind !== 'wpick' || round.picked) return;
      const o = round.options[i];
      if (!o) return;
      round.picked = o;
      const wrong = !o.right;
      if (wrong) {
        const at = o.at != null ? chunkOf(round.item, o.at) : round.iq ? Math.max(0, round.item.units.findIndex(u => u.letter && u.letter === o.letter)) : 0;
        recordWord(round.item, [at], o.said);
        if (o.said && round.item.units[at].letter) session.missed.set(round.item.units[at].letter, (session.missed.get(round.item.units[at].letter) || 0) + 1);
      } else recordWord(round.item, []);
      scoreQuestion(wrong, round.item);
      renderRound();
      showAnswer();
      if (!wrong) advanceTimer = setTimeout(advance, 1100);
    }
    /* phones: after checking, bring the answer and the Next button into view */
    function showAnswer() {
      if (window.innerWidth > 760) return;
      // the bottom tab bar covers the last ~80px of the screen
      requestAnimationFrame(() => { const b = actionsEl.getBoundingClientRect(); const room = window.innerHeight - 84; if (b.bottom > room) window.scrollBy({ top: b.bottom - room, behavior: 'smooth' }); });
    }
    function submitTyped(text) {
      if (!round || round.kind !== 'wtype' || round.result) return;
      round.typed = text;
      const res = round.iq ? Q.iqra.check(round.item.iq, text, session.iqLesson) : Q.words.check(round.item.w.ar, text, { doubled: (round.item.w.lv || 0) >= 5 });
      if (res.empty) {
        const inp = stageEl.querySelector('.wtype input');
        if (inp) { inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); inp.focus(); }
        return;
      }
      settleTyped(res);
    }
    function settleTyped(res) {
      round.result = res;
      const item = round.item;
      const wrong = !res.ok;
      const at = res.noLastVowel ? item.units.length - 1 : (res.at || 0);
      recordWord(item, wrong ? [at] : []);
      if (wrong && item.units[at] && item.units[at].letter) session.missed.set(item.units[at].letter, (session.missed.get(item.units[at].letter) || 0) + 1);
      scoreQuestion(wrong, item);
      renderRound();
      showAnswer();
    }

    /* Quiz options: the right answer plus look-alikes, sound-alikes and other vowels */
    /* Spellings that differ only by a dot, an accent or ʿ/' (ḥá/há, ṣa/sa, ʿá/á) look the same here,
       so two of them never appear as options together: the quiz tests the letter, not the dot. */
    const plain = str => String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʿʾ'’]/g, '').toLowerCase();

    function syllableOptions(target, v) {
      const opts = [];
      const ok = allowed();
      const seenKey = new Set(), seenSound = new Set();
      const add = (id, vv) => {
        if (opts.length >= 4 || !Q.L[id] || Q.L[id].noSound || (id !== target && !ok.has(id))) return;
        const sy = Q.syllable(id, vv);
        if (seenKey.has(id + ':' + vv) || seenSound.has(plain(sy.sound))) return;
        seenKey.add(id + ':' + vv); seenSound.add(plain(sy.sound));
        opts.push({ letter: id, vowel: vv, text: sy.text, sound: sy.sound });
      };
      add(target, v);
      store.partners(target).slice(0, 2).forEach(p => add(p.id, v));
      const l = Q.L[target];
      const like = Q.shuffle(l.like || []), soundLike = Q.shuffle(l.soundLike || []);
      const otherVowels = Q.shuffle(marks().filter(x => x !== v));
      if (like[0]) add(like[0], v);
      if (otherVowels[0]) add(target, otherVowels[0]);
      if (soundLike[0]) add(soundLike[0], v);
      like.slice(1).forEach(id => add(id, v));
      soundLike.slice(1).forEach(id => add(id, v));
      Q.shuffle(Q.LETTERS.map(x => x.id)).forEach(id => add(id, v));
      return Q.shuffle(opts);
    }

    function makeQuiz() {
      const ids = pool();
      const target = choose(ids);
      remember(target);
      const l = Q.L[target];
      if (cfg.mode === 'quiz') {
        const near = [...new Set([...(l.like || []), ...(l.soundLike || [])])].filter(x => x !== target);
        const set = new Set([target]);
        const names = new Set([plain(l.name)]);
        const ok = allowed();
        const tryAdd = x => { if (Q.L[x] && ok.has(x) && set.size < 4 && !set.has(x) && !names.has(plain(Q.L[x].name))) { set.add(x); names.add(plain(Q.L[x].name)); } };
        store.partners(target).slice(0, 2).forEach(p => tryAdd(p.id));
        Q.shuffle(near).forEach(tryAdd);
        Q.shuffle(Q.LETTERS.map(x => x.id)).forEach(tryAdd);
        const dir = Math.random() < 0.5 ? 'toLetter' : 'toName';
        return { kind: 'quiz', target, dir, options: Q.shuffle([...set]).map(id => ({ letter: id, text: Q.L[id].ch, label: Q.L[id].name })), picked: null };
      }
      const v = Q.pick(marks());
      const sy = Q.syllable(target, v);
      return {
        kind: 'quiz', target, vowel: v, text: sy.text, sound: sy.sound,
        dir: cfg.mode === 'q-sound' ? 'toSound' : 'toGlyph',
        options: syllableOptions(target, v), picked: null,
      };
    }

    /* ---------------- session flow ---------------- */
    function startSession() {
      finishSession(false);
      const before = {};
      Q.LETTERS.forEach(l => { before[l.id] = store.mastery(l.id); });
      session = { mode: cfg.mode, total: cfg.rounds, done: [], n: 0, w: 0, ms: 0, rMs: 0, rUnits: 0, streak: 0, bestStreak: 0, missed: new Map(), before, seen: new Set(), missedWords: [], usedWords: new Set() };
      if (cfg.focus === 'weak' && !only && mode().unit === 'letters') {
        const spots = store.weakSpots(12, selected());
        session.focusIds = spots.ids;
        session.why = spots.why;
        session.intro = true;
        round = null;
        renderIntro();
        return;
      }
      newRound();
    }
    function beginAfterIntro() {
      if (!session || !session.intro) return;
      session.intro = false;
      newRound();
    }
    function finishSession(show) {
      clearTimeout(advanceTimer);
      if (session && !session.recorded) {
        if (session.n) store.recordSession({ mode: session.mode, n: session.n, w: session.w, ms: session.ms });
        session.recorded = true;
      }
      if (show && session) renderSummary();
    }

    function newRound() {
      clearTimeout(advanceTimer);
      if (isIqra()) {
        const mine = session;
        if (!session.iqLesson) session.iqLesson = Q.iqra.lesson(iqBook(), iqPage());
        if (cfg.mode === 'i-read') {
          if (!session.iq) {
            round = null; renderLoading('Opening the page…');
            Q.iqra.pageFor(session.iqLesson).then(pg => {
              if (session !== mine) return;
              session.iq = pg; session.total = pg.rows.length; session.row = 0; session.iqWrong = pg.rows.map(() => new Set());
              // a phone may reload the tab while you were in another app: carry on at the row you reached
              const at = Q.storage.get('huruf.iqAt', null);
              if (at && at.b === pg.lesson.book && at.p === pg.lesson.page && Date.now() - at.t < 12 * 3600e3 && at.row > 0 && at.row < pg.rows.length) {
                session.row = at.row;
                (at.wrong || []).forEach((ks, r) => { if (session.iqWrong[r]) ks.forEach(k => session.iqWrong[r].add(k)); });
                for (let r = 0; r < at.row; r++) session.done.push(session.iqWrong[r].size ? 'miss' : 'done');   // the dots at the top
              }
              newRound();
            }).catch(() => { if (session === mine) renderEmpty('load'); });
            return;
          }
          const items = session.iq.rows[session.row];
          round = { kind: 'iqrow', r: session.row, items, units: items.flatMap((it, k) => it.chunks.map(c => ({ letter: c.letter, vowel: c.vowel, text: c.text, sound: c.text, wrong: false, k }))) };
        } else {
          if (!session.iqItems) {
            round = null; renderLoading('Opening the page…');
            Q.iqra.items(session.iqLesson, cfg.rounds + 8).then(list => {
              if (session !== mine) return;
              if (!list.length) { renderEmpty('load'); return; }
              session.iqItems = list; session.total = Math.min(cfg.rounds, list.length);
              newRound();
            }).catch(() => { if (session === mine) renderEmpty('load'); });
            return;
          }
          const it = session.iqItems[session.done.length % session.iqItems.length];
          const item = iqWrap(it);
          round = cfg.mode === 'i-pick'
            ? { kind: 'wpick', iq: true, item, options: Q.iqra.options(it, session.iqLesson, session.iqItems.filter(x => x !== it)), picked: null }
            : { kind: 'wtype', iq: true, item, typed: '', result: null };
        }
        round.shownAt = performance.now();
        round.revealed = false;
        renderRound();
        return;
      }
      if (isWords()) {
        if (!Q.words.list) {
          round = null; renderLoading();
          const mine = session;
          Q.words.load().then(() => { if (session === mine && !round) newRound(); }).catch(() => { if (session === mine) renderEmpty('load'); });
          return;
        }
        if (!wordPool().length) { round = null; renderEmpty(); return; }
        round = cfg.mode === 'w-read' ? makeWordRead() : cfg.mode === 'w-pick' ? makeWordPick() : makeWordType();
      } else {
        if (!pool().length) { round = null; renderEmpty(); return; }
        round = isQuiz() ? makeQuiz() : cfg.mode === 'joined' ? makeJoined() : makeRow();
      }
      round.shownAt = performance.now();
      round.revealed = false;
      renderRound();
    }

    const readKind = () => round && (round.kind === 'row' || round.kind === 'joined' || round.kind === 'words' || round.kind === 'iqrow');
    function reveal() {
      if (!round || round.revealed || !readKind()) return;
      round.revealed = true;
      round.revealMs = performance.now() - round.shownAt;
      renderRound();
    }

    function next() {
      if (!round) return;
      if (round.kind === 'quiz' || round.kind === 'wpick') { if (round.picked) advance(); return; }
      if (round.kind === 'wtype') { if (round.result) advance(); else submitTyped((stageEl.querySelector('.wtype input') || {}).value || ''); return; }
      if (!round.revealed) { reveal(); return; }
      const activeMs = performance.now() - round.shownAt;
      store.recordRound({
        mode: cfg.mode,
        units: round.units.filter(u => u.letter && Q.L[u.letter]).map(u => ({ letter: u.letter, vowel: u.vowel, wrong: u.wrong, said: u.said })),
        revealMs: round.revealMs, activeMs,
      });
      const wrong = round.units.filter(u => u.wrong);
      round.units.forEach(u => { if (u.letter) session.seen.add(u.letter); });
      if (round.kind === 'iqrow') {
        round.units.forEach(u => { if (u.wrong) session.iqWrong[round.r].add(u.k); }); session.row++;
        const ls = session.iq.lesson;
        Q.storage.set('huruf.iqAt', { b: ls.book, p: ls.page, row: session.row, wrong: session.iqWrong.map(x => [...x]), t: Date.now() });
      }
      session.n += round.units.length; session.w += wrong.length; session.ms += Math.min(activeMs, 90000);
      if (round.revealMs < 60000) { session.rMs += round.revealMs; session.rUnits += round.units.length; }
      wrong.forEach(u => { if (u.letter) session.missed.set(u.letter, (session.missed.get(u.letter) || 0) + 1); });
      if (round.kind === 'words') round.words.forEach(it => {
        if (it.units.some(u => u.wrong) && !session.missedWords.includes(it.w)) session.missedWords.push(it.w);
        store.fixAnswer(it.w.ar, !it.units.some(u => u.wrong));
      });
      fixLeft();
      session.done.push(wrong.length ? 'miss' : 'done');
      advance();
    }

    function advance() {
      clearTimeout(advanceTimer);
      if (session.done.length >= session.total) { finishSession(true); round = null; return; }
      newRound();
    }

    function toggleUnit(i) {
      if (!round || !round.revealed || !readKind()) return;
      const u = round.units[i];
      if (!u) return;
      u.wrong = !u.wrong;
      renderRound();
    }

    function answerQuiz(i) {
      if (!round || round.kind !== 'quiz' || round.picked) return;
      const o = round.options[i];
      if (!o) return;
      round.picked = o;
      const ms = performance.now() - round.shownAt;
      const wrong = store.recordQuiz({ mode: cfg.mode, target: round.target, picked: o.letter, vowel: round.vowel, pickedVowel: o.vowel, ms });
      round.wrong = wrong;
      session.seen.add(round.target);
      session.n++;
      session.ms += Math.min(ms, 60000);
      if (wrong) {
        session.w++; session.streak = 0;
        session.missed.set(round.target, (session.missed.get(round.target) || 0) + 1);
      } else {
        session.streak++; session.bestStreak = Math.max(session.bestStreak, session.streak);
      }
      session.done.push(wrong ? 'miss' : 'done');
      renderRound();
      if (!wrong) advanceTimer = setTimeout(advance, 700);
    }

    /* ---------------- rendering ---------------- */
    function glyphSize(n) {
      // the size the desktop stage wants, capped so a whole row fits across a phone screen
      const fit = (px, across) => `min(${px}px, calc((100vw - 96px) / ${across}))`;
      if (cfg.mode === 'joined') return cfg.words <= 2 ? fit(96, 2.6) : fit(76, 3.2);
      if (round && round.kind === 'words') return round.words.length <= 1 ? fit(110, 3) : round.words.length === 2 ? fit(84, 5.2) : fit(66, 7.5);
      if (n <= 1) return '150px';
      if (n <= 3) return fit(112, n * 1.35);
      if (n <= 5) return fit(90, n * 1.35);
      return fit(72, Math.min(n, 6) * 1.35);
    }

    function optionsButton() {
      return h('button', { class: 'btn ghost sm', type: 'button', 'aria-expanded': String(!!cfg.showSetup), 'aria-controls': 'practice-options', onclick: toggleSetup },
        cfg.showSetup ? 'Hide options' : 'Options', h('kbd', { class: 'kb-only' }, 'O'));
    }

    function renderTop() {
      const dots = h('div', { class: 'progress-dots', 'aria-hidden': 'true' });
      for (let i = 0; i < session.total; i++) {
        const st = session.done[i];
        dots.append(h('i', { class: st || (i === session.done.length ? 'now' : '') }));
      }
      const acc = session.n ? ' · ' + Q.pct(1 - session.w / session.n) + ' right' : '';
      const L = isWords() ? Q.WORD_LEVELS.find(x => x.n === wordLevel()) : null;
      stageTop.replaceChildren(
        h('div', { class: 'row' },
          h('span', { class: 'eyebrow' }, mode().label),
          h('span', { class: 'tag' + (isQuiz() ? ' auto' : '') }, isQuiz() ? 'Checked for you' : 'You mark yourself'),
          L ? h('span', { class: 'tag' }, L.label + ' · ' + cfg.wLen.replace('-', '–') + ' letters') : null,
          onlyWords ? h('span', { class: 'tag streak' }, fixMode ? 'To fix from Iqra' : 'Missed words') : null,
          isWords() ? null : only ? h('span', { class: 'tag' }, 'Only ' + pool().map(id => Q.L[id].ch).join(' ')) : cfg.focus === 'weak' && focusIds() ? h('span', { class: 'tag streak' }, 'Weak spots') : null),
        h('div', { class: 'row' },
          isQuiz() && session.streak >= 3 ? h('span', { class: 'tag streak' }, session.streak + ' in a row') : null,
          dots,
          h('span', { class: 'small muted num' }, `${Math.min(session.done.length + (round && ((round.kind === 'quiz' || round.kind === 'wpick') && round.picked || round.kind === 'wtype' && round.result) ? 0 : 1), session.total)} / ${session.total}${acc}`),
          optionsButton()));
    }

    function answerLabel(u) {
      const l = Q.L[u.letter];
      if (cfg.mode === 'names') {
        return [h('b', null, l.name), h('span', null, [l.alt || (l.tr ? 'sound: ' + l.tr : 'silent seat'), cfg.showKeys ? ' · key ' + l.key : ''].join(''))];
      }
      return [h('b', null, u.sound), h('span', null, l.name + (cfg.showKeys ? ' · key ' + l.key : ''))];   // "key", so g is not read as its sound
    }

    /* phones: a question's answers must not start hidden under the sticky action bar */
    function answersInView() {
      if (window.innerWidth > 760 || !round || round.picked) return;
      requestAnimationFrame(() => {
        const o = stageEl.querySelector('.quiz .options, .quiz .wtype');   // the answers, or the box you type in
        if (!o) return;
        const over = o.getBoundingClientRect().bottom - actionsEl.getBoundingClientRect().top + 10;
        if (over > 0) window.scrollBy({ top: over, behavior: 'auto' });
      });
    }
    function renderRound() {
      answersInView();
      renderTop();
      stageEl.style.setProperty('--glyph-size', glyphSize(round.units ? round.units.length : 1));
      if (round.kind === 'iqrow') { renderIqraPage(); renderActions(); return; }
      if (round.kind === 'row') {
        const wrap = h('div', { class: 'row-units' + (round.revealed ? ' revealed' : '') });
        round.units.forEach((u, i) => {
          wrap.append(h('div', { class: 'unit-wrap' },
            h('button', {
              class: 'unit' + (u.wrong ? ' wrong' : ''), type: 'button', tabindex: round.revealed ? 0 : -1,
              'aria-label': round.revealed ? `Item ${i + 1}: ${Q.L[u.letter].name}. ${u.wrong ? 'Marked wrong' : 'Marked right'}` : `Item ${i + 1}`,
              onclick: () => toggleUnit(i),
            },
              round.units.length > 1 ? h('span', { class: 'idx' }, i + 1) : null,
              h('span', { class: 'glyph' }, u.text),
              h('span', { class: 'ans' + (round.revealed ? ' show' : ' hide') }, answerLabel(u))),
            round.revealed && u.wrong ? saidChips(u) : null,
            round.revealed && Q.letterAudioOn() ? h('button', { class: 'hear', type: 'button', title: 'Hear it', 'aria-label': 'Hear ' + Q.L[u.letter].name, onclick: () => Q.hearLetter(u.letter, cfg.mode === 'names' ? null : u.vowel) }, '▶ Hear') : null));
        });
        stageEl.replaceChildren(wrap);
      } else if (round.kind === 'joined') {
        const wrap = h('div', { class: 'word-row' });
        let k = 0;
        round.words.forEach(word => {
          const start = k;
          const glyph = h('div', { class: 'glyph' }, word.map(u => h('span', { class: u.wrong ? 'wrong' : '' }, u.text)));
          const syls = h('div', { class: 'syls' + (round.revealed ? ' show' : ' hide') },
            word.map((u, j) => {
              const idx = start + j;
              return h('button', { class: 'syl' + (u.wrong ? ' wrong' : ''), type: 'button', tabindex: round.revealed ? 0 : -1, onclick: () => toggleUnit(idx) },
                h('b', null, u.sound), h('span', null, idx + 1));
            }));
          k += word.length;
          wrap.append(h('div', { class: 'word' }, glyph, syls));
        });
        stageEl.replaceChildren(wrap);
      } else if (round.kind === 'words') {
        const wrap = h('div', { class: 'word-row real' });
        let k = 0;
        round.words.forEach(item => {
          const start = k;
          const syls = h('div', { class: 'syls ltr' + (round.revealed ? ' show' : ' hide') }, item.units.map((u, j) => {
            const idx = start + j;
            return h('button', {
              class: 'syl' + (u.wrong ? ' wrong' : ''), type: 'button', tabindex: round.revealed ? 0 : -1, onclick: () => toggleUnit(idx),
              'aria-label': `${u.text}: ${u.wrong ? 'marked wrong' : 'marked right'}`,
            }, h('b', null, u.text), h('span', null, idx + 1));
          }));
          k += item.units.length;
          wrap.append(h('div', { class: 'word' }, h('div', { class: 'glyph', lang: 'ar' }, item.w.ar), syls, wordMeta(item, round.revealed)));
        });
        stageEl.replaceChildren(wrap);
      } else if (round.kind === 'wpick') {
        renderWordPick();
      } else if (round.kind === 'wtype') {
        renderWordType();
      } else {
        renderQuiz();
      }
      renderActions();
    }

    /* The Iqra page, like the book: the new letters in red at the top, then the rows.
       Rows you read keep their marks, the current one is open, the next ones wait. */
    function renderIqraPage() {
      const pg = session.iq, ls = pg.lesson;
      const head = h('div', { class: 'iq-head' },
        h('div', { class: 'iq-show', lang: 'ar', dir: 'rtl' }, ls.show),
        h('div', { class: 'iq-title' }, h('b', null, ls.title), h('span', { class: 'small muted' }, `Iqra ${ls.book} · page ${ls.page}`)),
        ls.say ? h('p', { class: 'iq-say' }, Q.mixed(sayText(ls.say))) : null,
        recBox());
      const rows = pg.rows.map((items, r) => {
        const state = r < round.r ? 'done' : r === round.r ? 'now' : 'later';
        const el = h('div', { class: 'iq-row ' + state, 'data-row': r },
          h('div', { class: 'iq-items', dir: 'rtl' }, items.map((it, k) => iqItemEl(it, r, k, state))));
        if (state === 'now' && round.revealed) {
          const firstWrong = round.units.find(u => u.wrong);
          el.append(h('div', { class: 'iq-hint' + (firstWrong ? ' on' : '') }, firstWrong ? iqHint(firstWrong) : `${Q.tapWord} what you read wrong, then go on.`));
          // the whole row only when every item in it can be heard; otherwise name the ones that can (book 2's few
          // real words among its drills, a row with a word al-Ḥuṣarī reads otherwise): nothing skipped without a word
          const can = items.filter(canHear);
          if (can.length === items.length) el.append(h('div', { class: 'iq-hear' }, h('button', { class: 'whear', type: 'button', onclick: () => hearRow(items) }, '▶ Hear the row'), h('span', { class: 'small muted' }, ' · or tap a word')));
          else if (can.length) el.append(h('div', { class: 'iq-hear small muted' }, 'Tap ', [...new Set(can.map(it => it.ar))].map((ar, i) => [i ? ' or ' : null, h('span', { lang: 'ar', class: 'ar-inline' }, ar)]), ' to hear it'));
        }
        return el;
      });
      stageEl.replaceChildren(h('div', { class: 'iq-page kind-' + ls.kind }, head, h('div', { class: 'iq-rows' }, rows)));
      // keep the row you are reading in view
      requestAnimationFrame(() => {
        const now = stageEl.querySelector('.iq-row.now');
        if (!now) return;
        const b = now.getBoundingClientRect();
        if (b.top < 70 || b.bottom > window.innerHeight - 160) now.scrollIntoView({ block: 'center', behavior: round.r ? 'smooth' : 'auto' });
      });
    }
    function iqItemEl(it, r, k, state) {
      // once the row is checked (never before: it would read it for you), tap a word to hear it
      const hearable = canHear(it) && (state === 'done' || (state === 'now' && round.revealed));
      const ar = h('span', hearable
        ? { class: 'iq-ar tap', lang: 'ar', role: 'button', tabindex: 0, title: 'Hear it', onclick: () => hearIq(it).catch(() => {}), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); hearIq(it).catch(() => {}); } } }
        : { class: 'iq-ar', lang: 'ar' }, it.segs.map(sg => (sg.hl ? h('span', { class: 'hl' }, sg.t) : sg.t)));
      let below = null;
      const missed = state === 'done' && session.iqWrong[r].has(k);
      if (state === 'now' && round.revealed) {
        // right to left like the Arabic, so each syllable sits under its own letter
        below = h('span', { class: 'iq-chips', dir: 'rtl' }, round.units.map((u, i) => (u.k === k
          ? h('button', { type: 'button', dir: 'ltr', class: 'syl' + (u.wrong ? ' wrong' : ''), 'aria-label': u.text, 'aria-pressed': String(!!u.wrong), title: 'Tap if you read it wrong', onclick: () => toggleUnit(i) }, h('b', null, u.text))
          : null)));
      } else if (state === 'done') {
        below = h('span', { class: 'iq-tr', dir: 'rtl' }, String(it.text).split(' ').map((w, i) => [i ? ' ' : null, h('bdi', null, w)]));
      }
      return h('div', { class: 'iq-item' + (missed ? ' missed' : '') + (it.verse ? ' verse' : '') }, ar, below);
    }

    /* meaning and where the word is from, under a revealed word */
    function wordMeta(item, show = true) {
      if (!show) return h('div', { class: 'wmeta hide', 'aria-hidden': 'true' }, h('span', { class: 'wm' }, ' '));
      if (!item.w.ref) return item.w.m ? h('div', { class: 'wmeta' }, h('span', { class: 'wm' }, '“' + item.w.m + '”')) : null;
      const [sn, vn, wn] = item.w.ref.split(':').map(Number);
      const meta = Q.quran.meta(sn);
      // the word read aloud: Quran.com's recording of it, only once it is revealed or answered (never a hint)
      const hear = wn ? h('button', { class: 'whear', type: 'button', 'aria-label': 'Hear ' + item.w.ar, onclick: e => { e.stopPropagation(); (item.iq ? hearIq(item.iq) : hearWord(sn, vn, wn)).catch(() => {}); } }, '▶ Hear') : null;
      return h('div', { class: 'wmeta' },
        item.w.m ? h('span', { class: 'wm' }, '“' + item.w.m + '”') : null,
        h('span', { class: 'wref' }, (meta ? meta.name + ' ' : '') + sn + ':' + vn + (item.w.f > 1 ? ` · ${Q.fmtInt(item.w.f)}× in the Quran` : ''), hear ? ' · ' : null, hear));
    }
    const heard = p => p.catch(e => {
      if (e && e.message === 'stopped') throw e;
      Q.toast(navigator.onLine === false ? 'Hearing a word needs a connection' : 'Could not play the word. Check your connection.');
      throw e;
    });
    const hearWord = (sn, vn, wn) => heard(Q.audio.wordAt(sn, vn, wn - 1, Q.store.qPrefs().reciter));
    /* an Iqra item read aloud: a word by Quran.com's recording of it; words read together, or a word read with
       the pause at a verse's end, as the reciter reads them in the verse (one at a time would lose the joining);
       a whole verse as a verse. Made-up syllables (books 1–2's drills) have nothing to play. */
    const canHear = it => !!(it && it.ref && (it.verse || it.ref.split(':').length === 3));
    function hearIq(it) {
      const [sn, vn, wn] = it.ref.split(':').map(Number);
      if (it.verse) return heard(Q.audio.verse(sn, vn, Q.store.qPrefs().reciter));
      const count = it.phrase ? it.chunks.length : 1;
      if (count === 1 && !it.stop) return hearWord(sn, vn, wn);
      return heard(Q.audio.span(sn, vn, wn - 1, wn + count - 2));
    }
    /* the whole row, one item after another, as a teacher reads it; a new row or another tap ends it */
    async function hearRow(items) {
      const mine = round;
      for (const it of items) {
        if (round !== mine) return;
        try { await hearIq(it); } catch (e) { return; }
        await new Promise(r => setTimeout(r, 350));
      }
    }
    function readingChips(item, badAt = -1) {
      return h('div', { class: 'syls ltr show static' }, item.units.map((u, j) => h('span', { class: 'syl' + (j === badAt ? ' wrong' : '') }, h('b', null, u.text))));
    }

    function renderWordPick() {
      const item = round.item;
      const opts = h('div', { class: 'options wopts' });
      round.options.forEach((o, i) => {
        let cls = 'option';
        if (round.picked) cls += o.right ? ' right' : o === round.picked ? ' picked-wrong' : ' dim';
        opts.append(h('button', { class: cls, type: 'button', onclick: () => answerWordPick(i), disabled: !!round.picked && !o.right && o !== round.picked },
          h('span', { class: 'idx' }, i + 1), h('span', { class: 'nm translit' }, o.text)));
      });
      stageEl.replaceChildren(h('div', { class: 'quiz' },
        h('div', { class: 'prompt' }, h('div', { class: 'eyebrow' }, 'How do you read this word?'), h('div', { class: 'glyph wglyph', lang: 'ar' }, item.w.ar)),
        opts, wordPickFeedback()));
    }
    function wordPickFeedback() {
      const item = round.item, p = round.picked;
      if (!p) return h('div', { class: 'feedback' }, ' ');
      if (p.right) return h('div', { class: 'feedback good' }, h('div', null, 'Right', session.streak >= 3 ? ` · ${session.streak} in a row` : ''), readingChips(item), wordMeta(item));
      const at = p.at != null ? chunkOf(item, p.at) : round.iq && p.letter ? item.units.findIndex(u => u.letter === p.letter) : -1;
      let why = null;
      if (round.iq && p.length) {
        why = 'Long or short: ' + (p.text.length > item.reading.text.length ? 'there is no long vowel there.' : 'a long vowel is held for two counts.');
      } else if (round.iq && p.why === 'rule') {
        why = Q.mixed(sayText(session.iqLesson.say));
      } else if (round.iq && p.other) {
        why = [`“${p.text}” is `, p.ar ? h('span', { class: 'ar inline' }, p.ar) : 'another one', '.'];
      } else if (p.said && at >= 0 && Q.L[item.units[at].letter]) {
        const a = Q.L[item.units[at].letter], b = Q.L[p.said];
        why = [`“${p.text}” would be `, h('span', { class: 'ar inline' }, p.ar), `, with ${b.name} `, h('span', { class: 'ar inline' }, b.ch), `. Here it is ${a.name} `, h('span', { class: 'ar inline' }, a.ch), '.'];
      } else if (p.saidVowel) {
        const V = { a: 'fatḥa (a)', i: 'kasra (i)', u: 'ḍamma (u)' };
        why = [`“${p.text}” would be `, h('span', { class: 'ar inline' }, p.ar), `. Check the vowel: it is a ${V[p.vowel]}, not a ${V[p.saidVowel]}.`];
      } else why = p.ar ? [`“${p.text}” is a different word: `, h('span', { class: 'ar inline' }, p.ar), '.'] : null;
      return h('div', { class: 'feedback bad' }, h('div', null, 'It reads “', item.reading.text, '”'), readingChips(item, at), h('div', { class: 'tip' }, why), wordMeta(item));
    }

    function renderWordType() {
      const item = round.item, res = round.result;
      const input = h('input', {
        class: 'input', type: 'text', value: round.typed, disabled: !!res, placeholder: 'Type how it sounds',
        autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'How the word reads',
        oninput: e => { round.typed = e.target.value; },
        onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); submitTyped(e.target.value); } },
      });
      const box = h('div', { class: 'wtype' + (res ? (res.ok ? ' good' : ' bad') : '') }, input,
        res ? null : h('button', { class: 'btn primary', type: 'button', onclick: () => submitTyped(input.value) }, 'Check'));
      stageEl.replaceChildren(h('div', { class: 'quiz' },
        h('div', { class: 'prompt' }, h('div', { class: 'eyebrow' }, 'Type how this word sounds'), h('div', { class: 'glyph wglyph', lang: 'ar' }, item.w.ar)),
        box, wordTypeFeedback()));
      if (!res && window.matchMedia('(hover: hover)').matches) setTimeout(() => { if (input.isConnected) input.focus(); }, 30);
    }
    function wordTypeFeedback() {
      const item = round.item, res = round.result;
      if (!res) return h('div', { class: 'feedback' }, h('div', { class: 'tip' }, 'Any common spelling works: ḥ or h, ā, aa or a. For ʿain type ʿ, \' or 3. The letters and short vowels need to be right' + ((round.item.w.lv || 0) >= 5 ? ', and a doubled letter (shadda) is typed twice.' : '.')));
      if (res.ok) {
        return h('div', { class: 'feedback good' },
          h('div', null, 'Right', session.streak >= 3 ? ` · ${session.streak} in a row` : ''),
          res.exact ? null : h('div', { class: 'tip' }, 'Spelled here: ', h('b', null, item.reading.text), '. Long vowels (ā, ī, ū) and doubled letters are held a little longer.'),
          readingChips(item), wordMeta(item));
      }
      if (res.gaveUp) return h('div', { class: 'feedback bad' }, h('div', null, 'It reads “', item.reading.text, '”'), readingChips(item), wordMeta(item));
      if (res.length) {
        return h('div', { class: 'feedback bad' }, h('div', null, 'Long or short?'),
          h('div', { class: 'tip' }, 'It reads ', h('b', null, item.reading.text), '. A long vowel (ā ī ū, type aa ii uu) is held for two counts; a short one is not. In the Iqra books, the wrong length counts as a mistake.'),
          readingChips(item, res.at), wordMeta(item));
      }
      if (res.doubled) {
        return h('div', { class: 'feedback bad' }, h('div', null, 'Read the shadda'),
          h('div', { class: 'tip' }, 'It reads ', h('b', null, item.reading.text), '. A letter with shadda (', h('span', { class: 'ar inline' }, 'ـّ'), ') is said twice: type it twice, like “kabbara”.'),
          readingChips(item, res.at), wordMeta(item));
      }
      if (res.ayn) {
        return h('div', { class: 'feedback bad' }, h('div', null, 'Mark the ʿain'),
          h('div', { class: 'tip' }, 'It reads ', h('b', null, item.reading.text), '. Type ʿ, \' or 3 for ', h('span', { class: 'ar inline' }, 'ع'), ', so it is not read as alif.'),
          readingChips(item, res.at), wordMeta(item));
      }
      if (round.iq && item.iq.phrase) {
        return h('div', { class: 'feedback bad' }, h('div', null, 'It reads “', item.reading.text, '”'),
          h('div', { class: 'tip' }, res.rule ? ['That is how it reads without this page’s rule. ', Q.mixed(sayText(session.iqLesson.say))] : Q.mixed(sayText(session.iqLesson.say))),
          wordMeta(item));
      }
      if (res.noLastVowel) {
        return h('div', { class: 'feedback bad' }, h('div', null, 'Almost: read the last vowel too'),
          h('div', { class: 'tip' }, 'It reads ', h('b', null, item.reading.text), '. Until the lessons on stopping, every vowel is read, the last one too.'),
          readingChips(item, item.units.length - 1), wordMeta(item));
      }
      const u = item.units[res.at] || item.units[0];
      if (!u) return h('div', { class: 'feedback bad' }, h('div', null, 'It reads “', item.reading.text, '”'));
      const V = { a: 'fatḥa', i: 'kasra', u: 'ḍamma', an: 'tanwīn', in: 'tanwīn', un: 'tanwīn' };
      const l = Q.L[u.letter];
      return h('div', { class: 'feedback bad' },
        h('div', null, 'It reads “', item.reading.text, '”'),
        readingChips(item, res.at),
        h('div', { class: 'tip' }, `Check sound ${res.at + 1}, “${u.text}”: `, l ? `${l.name} ` : '', l ? h('span', { class: 'ar inline' }, l.ch) : null, u.vowel ? ` with ${V[u.vowel] || u.vowel}.` : ' with sukūn (no vowel).'),
        wordMeta(item));
    }

    /* After marking a letter wrong: which letter did you say instead? (optional, one tap) */
    function saidChips(u) {
      const l = Q.L[u.letter];
      const cands = [...new Set([...store.partners(u.letter).map(p => p.id), ...(l.like || []), ...(l.soundLike || [])])]
        .filter(id => Q.L[id] && id !== u.letter && selected().includes(id)).slice(0, 5);
      if (!cands.length) return null;
      return h('div', { class: 'said' },
        h('span', null, 'Said instead?'),
        h('div', { class: 'said-opts' }, cands.map(id => {
          const text = cfg.mode === 'names' ? Q.L[id].ch : Q.syllable(id, u.vowel || 'a').text;
          return h('button', { type: 'button', class: 'said-opt' + (u.said === id ? ' on' : ''), title: Q.L[id].name, onclick: () => { u.said = u.said === id ? null : id; renderRound(); } }, text);
        })));
    }

    function renderQuiz() {
      const l = Q.L[round.target];
      let prompt;
      if (round.dir === 'toLetter') {
        prompt = h('div', { class: 'prompt' },
          h('div', { class: 'eyebrow' }, 'Which letter is'),
          h('div', { class: 'q' }, l.name + (l.alt ? ` (${l.alt})` : '')),
          h('div', { class: 'muted' }, l.tr ? `sound: ${l.tr}` : 'the silent seat for hamza and long a'));
      } else if (round.dir === 'toName') {
        prompt = h('div', { class: 'prompt' }, h('div', { class: 'eyebrow' }, 'What is this letter called?'), h('div', { class: 'glyph' }, l.ch));
      } else if (round.dir === 'toSound') {
        prompt = h('div', { class: 'prompt' }, h('div', { class: 'eyebrow' }, 'How does this sound?'), h('div', { class: 'glyph' }, round.text));
      } else {
        prompt = h('div', { class: 'prompt' },
          h('div', { class: 'eyebrow' }, 'Which one is'),
          h('div', { class: 'q translit' }, round.sound),
          l.alt ? h('div', { class: 'muted' }, l.alt) : h('div', { class: 'muted' }, ' '));
      }
      const glyphOptions = round.dir === 'toLetter' || round.dir === 'toGlyph';
      const opts = h('div', { class: 'options' });
      round.options.forEach((o, i) => {
        let cls = 'option';
        const isTarget = o.letter === round.target && (!round.vowel || o.vowel === round.vowel);
        if (round.picked) {
          if (isTarget) cls += ' right';
          else if (o === round.picked) cls += ' picked-wrong';
          else cls += ' dim';
        }
        opts.append(h('button', { class: cls, type: 'button', onclick: () => answerQuiz(i), disabled: !!round.picked && !isTarget && o !== round.picked },
          h('span', { class: 'idx' }, i + 1),
          glyphOptions ? h('span', { class: 'ar' }, o.text)
            : round.dir === 'toSound' ? h('span', { class: 'nm translit' }, o.sound)
              : h('span', { class: 'nm' }, o.label)));
      });
      stageEl.replaceChildren(h('div', { class: 'quiz' }, prompt, opts, feedback()));
    }

    function feedback() {
      if (!round.picked) return h('div', { class: 'feedback' }, ' ');
      const l = Q.L[round.target];
      const p = round.picked;
      if (!round.wrong) {
        return h('div', { class: 'feedback good' }, 'Right', session.streak >= 3 ? ` · ${session.streak} in a row` : '');
      }
      const pl = Q.L[p.letter];
      let msg;
      if (cfg.mode === 'quiz') msg = [`That was ${l.name} `, h('span', { class: 'ar inline' }, l.ch), `. You picked ${pl.name} `, h('span', { class: 'ar inline' }, pl.ch), '.'];
      else if (p.letter === round.target) {
        msg = [h('span', { class: 'ar inline' }, round.text), ` is “${round.sound}”. Right letter, but check the vowel: `, h('span', { class: 'ar inline' }, p.text), ` is “${p.sound}”.`];
      } else {
        msg = [h('span', { class: 'ar inline' }, round.text), ` is “${round.sound}” (${l.name}). `, h('span', { class: 'ar inline' }, p.text), ` is “${p.sound}” (${pl.name}).`];
      }
      return h('div', { class: 'feedback bad' }, h('div', null, msg), h('div', { class: 'tip' }, Q.mixed(l.tip)),
        Q.letterAudioOn() ? h('button', { class: 'btn sm', type: 'button', onclick: () => Q.hearLetter(l.id, cfg.mode === 'quiz' ? null : round.vowel) }, '▶ Hear ' + l.name) : null);
    }

    function renderActions() {
      let main, hint, extra = null;
      if (round.kind === 'wpick') {
        main = h('button', { class: 'btn primary lg', type: 'button', disabled: !round.picked, onclick: next }, 'Next', h('kbd', null, 'Space'));
        hint = round.picked
          ? [h('span', null, round.picked.right ? 'Moving on…' : Q.touch ? 'Take a look, then tap Next.' : 'Take a look, then press Next.')]
          : [h('span', null, 'Say it out loud first, then pick. ', h('span', { class: 'kb-only' }, 'Keys ', h('kbd', { class: 'key' }, '1'), '–', h('kbd', { class: 'key' }, String(round.options.length))))];
      } else if (round.kind === 'wtype') {
        main = round.result
          ? h('button', { class: 'btn primary lg', type: 'button', onclick: next }, 'Next', h('kbd', null, 'Enter'))
          : null;
        extra = round.result ? null : h('button', { class: 'btn ghost', type: 'button', onclick: () => settleTyped({ ok: false, gaveUp: true, at: 0 }) }, 'Show me');
        hint = [h('span', null, round.result ? (round.result.ok ? 'Mā shāʾ Allāh.' : 'Say it the right way once, out loud.') : 'Say it out loud, then type what you said.')];
      } else if (round.kind === 'quiz') {
        main = h('button', { class: 'btn primary lg', type: 'button', disabled: !round.picked, onclick: next }, 'Next', h('kbd', null, 'Space'));
        hint = round.picked
          ? [h('span', null, round.wrong ? (Q.touch ? 'Take a look, then tap Next.' : 'Take a look, then press Space for the next one.') : 'Moving on…')]
          : Q.touch ? [h('span', null, 'Tap the answer')]
          : [h('span', null, 'Press ', h('kbd', { class: 'key' }, '1'), '–', h('kbd', { class: 'key' }, String(round.options.length)), ' or click an answer')];
      } else if (round.kind === 'iqrow' && !round.revealed) {
        main = h('button', { class: 'btn primary lg', type: 'button', onclick: reveal }, 'Check the row', h('kbd', null, 'Space'));
        hint = [h('span', null, `Row ${round.r + 1} of ${session.total}: read it out loud, from the right.`)];
        extra = h('button', { class: 'btn ghost', type: 'button', title: 'Reading it well? Go on without finishing this page', onclick: () => { const was = [iqBook(), iqPage()]; finishSession(false); stepPage(1); Q.toast(`Now on Iqra ${iqBook()}, page ${iqPage()}`, { label: 'Back', fn: () => setIq(was[0], was[1]) }); } }, 'Skip to next page');
      } else if (round.kind === 'iqrow') {
        const wrongN = round.units.filter(u => u.wrong).length;
        const lastRow = round.r >= session.total - 1;
        main = h('button', { class: 'btn primary lg', type: 'button', onclick: next }, lastRow ? 'Finish the page' : wrongN ? `Next row · ${wrongN} to fix` : 'Next row', h('kbd', null, 'Space'));
        hint = [h('span', null, `Row ${round.r + 1} of ${session.total}`)];
      } else if (!round.revealed) {
        main = h('button', { class: 'btn primary lg', type: 'button', onclick: reveal }, 'Reveal', h('kbd', null, 'Space'));
        hint = [h('span', null, 'Say each one out loud, starting from the right.')];
      } else {
        const wrongN = round.units.filter(u => u.wrong).length;
        const secs = round.revealMs / 1000;
        main = h('button', { class: 'btn primary lg', type: 'button', onclick: next }, wrongN ? `Next · ${wrongN} wrong` : 'Next · all right', h('kbd', null, 'Space'));
        hint = [
          h('span', { class: 'tag', title: 'Time from showing the row to pressing Reveal' }, `read in ${secs.toFixed(1)} s` + (round.units.length > 1 ? ` · ${(secs / round.units.length).toFixed(1)} s a letter` : '')),
          Q.touch ? h('span', null, 'Tap what you missed')
            : h('span', null, 'Click what you missed, or press ', h('kbd', { class: 'key' }, '1'), '–', h('kbd', { class: 'key' }, String(Math.min(9, round.units.length)))),
        ];
      }
      actionsEl.replaceChildren(h('div', { class: 'hint' }, hint),
        h('div', { class: 'row' },
          round.kind === 'iqrow' ? null : h('button', { class: 'btn ghost', type: 'button', onclick: () => { finishSession(true); round = null; } }, 'End session'),
          extra, main));
    }

    /* The page is read: how it went, what to fix, and on to the next page (or the same one again) */
    function renderIqraSummary() {
      session.over = true;
      if (pageRec && pageRec.state === 'rec') stopPageRec();   // the page is read: the recording ends here
      const ls = session.iq.lesson;
      const all = session.iq.rows.flat();
      const missed = session.iq.rows.flatMap((items, r) => items.filter((it, k) => session.iqWrong[r].has(k)));
      if (!session.logged) {
        // what went wrong, kept with the page so it can go to the teacher: Arabic and its reading
        iqLog({ b: ls.book, p: ls.page, n: all.length, w: missed.length, miss: missed.slice(0, 12).map(it => [it.ar, it.text]) });
        store.fixAdd(missed.map(it => [it.ar, it.text]));   // to practise in Words: "To fix" 
        session.logged = true; Q.storage.set('huruf.iqAt', null);
      }
      const fluent = missed.length === 0, close = missed.length <= 2;
      const lastPage = ls.page >= ls.pages;
      const nextLabel = lastPage ? (ls.book < 6 ? `Start book ${ls.book + 1}` : 'Read the Quran') : 'Next page';
      const goNext = () => { if (lastPage && ls.book === 6) { Q.go('surahs'); return; } stepPage(1); };
      stageTop.replaceChildren(h('span', { class: 'eyebrow' }, `Iqra ${ls.book} · page ${ls.page} · done`), h('div', { class: 'row' }, optionsButton()));
      stageEl.style.removeProperty('--glyph-size');
      stageEl.replaceChildren(h('div', { class: 'summary iq-summary' },
        h('div', { class: 'big' }, fluent ? 'Fluent and correct' : `${missed.length} to fix`),
        h('p', null, fluent
          ? (ls.test ? (ls.book < 6 ? `Book ${ls.book} passed. Mā shāʾ Allāh! Go on to book ${ls.book + 1}.` : 'All six books done. Mā shāʾ Allāh! Now read juzʾ 1 and 2 with a teacher, and start learning tajwīd.') : 'Mā shāʾ Allāh. On to the next page.')
          : close ? 'Almost. Read the page again, slowly but correctly, then go on.' : 'Read the page again until it is fluent. Repeating is how it sticks.'),
        missed.length ? h('div', { class: 'missed' }, missed.slice(0, 12).map(it => h('span', { class: 'miss-chip word' }, h('span', { class: 'ar' }, it.ar), h('b', null, it.text)))) : null,
        recBox(),
        h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => {
          await stopPageRec();   // still recording: the page is read, so that is the recording
          sendToTeacher({ b: ls.book, p: ls.page, w: missed.length, miss: missed.slice(0, 12).map(it => [it.ar, it.text]) }, pageRec && pageRec.key === pageKey() ? pageRec : null);
        } }, 'Send to my teacher'),
        performanceCard(6)));
      actionsEl.replaceChildren(h('div', { class: 'hint' }, 'Saved to your performance card.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn' + (fluent ? '' : ' primary lg'), type: 'button', onclick: () => startSession() }, 'Read it again'),
          h('button', { class: 'btn' + (fluent ? ' primary lg' : ' ghost'), type: 'button', onclick: goNext }, nextLabel + ' →', fluent ? h('kbd', null, 'Space') : null),
          store.fixList().length ? h('button', { class: 'btn ghost', type: 'button', onclick: practiseFix }, `Practise the words to fix (${store.fixList().length})`) : null));
    }

    function renderSummaryTop() {
      stageTop.replaceChildren(h('span', { class: 'eyebrow' }, 'Session done · ' + Q.MODE[session.mode].label), h('div', { class: 'row' }, optionsButton()));
    }

    function renderSummary() {
      if (session.mode === 'i-read' && session.iq) { renderIqraSummary(); return; }
      session.over = true;
      const acc = session.n ? 1 - session.w / session.n : null;
      const missed = [...session.missed.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
      const avg = store.totals().secPer;
      const mine = session.rUnits ? session.rMs / session.rUnits / 1000 : null;
      renderSummaryTop();
      stageEl.style.removeProperty('--glyph-size');
      stageEl.replaceChildren(h('div', { class: 'summary' },
        h('div', null,
          h('div', { class: 'big num' }, Q.pct(acc)),
          h('div', { class: 'muted' }, `${session.n} answered · ${session.w} missed · ${Q.fmtDuration(session.ms)}`),
          recentAverage(acc)),
        h('div', { class: 'summary-facts' },
          mine != null ? h('div', { class: 'stat' }, h('span', { class: 'v' }, mine.toFixed(1), h('small', null, 's')), h('span', { class: 'k' }, `${Q.MODE[session.mode].uses.includes('level') ? 'per sound' : 'per letter'}${avg != null && !Q.MODE[session.mode].uses.includes('level') ? ` · your average ${avg.toFixed(1)} s` : ''}`)) : null,
          session.bestStreak ? h('div', { class: 'stat' }, h('span', { class: 'v' }, session.bestStreak), h('span', { class: 'k' }, 'best run in a row')) : null,
          h('div', { class: 'stat' }, h('span', { class: 'v' }, Q.fmtInt(store.today().n)), h('span', { class: 'k' }, `letters read today · daily goal ${store.state.settings.goal}`))),
        Q.MODE[session.mode].uses.includes('level') ? null : movement(),
        session.missedWords.length
          ? h('div', { class: 'stack' }, h('div', { class: 'eyebrow' }, 'Words to look at again'),
            h('div', { class: 'missed' }, session.missedWords.slice(0, 12).map(w => h('span', { class: 'miss-chip word' }, h('span', { class: 'ar' }, w.ar), h('b', null, Q.words.read(w.ar).text), h('span', null, w.m || '')))))
          : Q.MODE[session.mode].uses.includes('level') ? h('p', null, 'Every word read right. Mā shāʾ Allāh.')
          : missed.length
          ? h('div', { class: 'stack' }, h('div', { class: 'eyebrow' }, 'Missed this time'),
            h('div', { class: 'missed' }, missed.map(id => {
              const l = Q.L[id];
              return h('span', { class: 'miss-chip' }, h('span', { class: 'ar' }, l.ch), h('b', null, l.name), h('span', null, l.noSound ? l.tr : Q.sound(l.id, 'a')));
            })))
          : h('p', null, 'Nothing missed. Mā shāʾ Allāh.')));
      actionsEl.replaceChildren(h('div', { class: 'hint' }, 'Saved to your stats.'),
        h('div', { class: 'row' },
          session.missedWords.length ? h('button', { class: 'btn', type: 'button', onclick: () => { onlyWords = session.missedWords.slice(); renderSetup(); startSession(); } }, 'Practise these words again')
            : missed.length && !Q.MODE[session.mode].uses.includes('level') ? h('button', { class: 'btn', type: 'button', onclick: () => { only = missed; renderSetup(); startSession(); } }, 'Practise the missed ones') : null,
          h('button', { class: 'btn primary lg', type: 'button', onclick: () => { only = null; onlyWords = null; fixMode = false; renderModeBar(); renderSetup(); startSession(); } }, 'New session', h('kbd', null, 'Space'))));
    }

    /* accuracy this session compared with the last 7 days before today */
    function recentAverage(acc) {
      if (acc == null) return null;
      const past = store.series(8).slice(0, -1).filter(d => d.n);
      const n = past.reduce((a, d) => a + d.n, 0), w = past.reduce((a, d) => a + d.w, 0);
      if (n < 20) return null;
      const avg = 1 - w / n, diff = acc - avg;
      const cls = diff > 0.02 ? 'up' : diff < -0.02 ? 'down' : 'flat';
      const word = cls === 'up' ? `${Math.round(diff * 100)} points above` : cls === 'down' ? `${Math.round(-diff * 100)} points below` : 'about the same as';
      return h('div', { class: 'vs-avg ' + cls }, `${word} your recent average (${Q.pct(avg)})`);
    }
    /* which letters got stronger or weaker during this session */
    function movement() {
      const rows = [...session.seen].map(id => {
        const b = session.before[id], a = store.mastery(id);
        return { id, b, a, d: (a || 0) - (b || 0) };
      }).filter(x => x.a != null && Math.abs(x.d) >= 0.01).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 8);
      if (!rows.length) return null;
      const pct = x => x == null ? 'new' : Math.round(x * 100) + '%';
      return h('div', { class: 'stack movement-box' },
        h('div', { class: 'eyebrow' }, 'How your letters moved'),
        h('div', { class: 'movement' }, rows.map(x => h('div', { class: 'mv ' + (x.b == null ? 'first' : x.d > 0 ? 'up' : 'down') },
          h('span', { class: 'ar' }, Q.L[x.id].ch),
          h('span', { class: 'mv-name' }, Q.L[x.id].name),
          // a letter met for the first time has nothing to rise from: say where it starts, no arrow
          x.b == null ? h('span', { class: 'num' }, 'first tries') : h('span', { class: 'num' }, `${pct(x.b)} → ${pct(x.a)}`),
          h('b', { class: 'num' }, x.b == null ? pct(x.a) : (x.d > 0 ? '▲ ' : '▼ ') + Math.round(Math.abs(x.d) * 100))))),
        h('p', { class: 'small muted' }, 'Strength of each letter, from your last 12 tries.'));
    }

    /* before a weak-spots session: what will be practised and why */
    function renderIntro() {
      const ids = session.focusIds || [];
      const sel = selected();
      const pairs = store.mixups(6, 2).filter(p => sel.includes(p.a) && sel.includes(p.b));
      stageTop.replaceChildren(h('div', { class: 'row' }, h('span', { class: 'eyebrow' }, mode().label), h('span', { class: 'tag streak' }, 'Weak spots')), h('div', { class: 'row' }, optionsButton()));
      stageEl.style.removeProperty('--glyph-size');
      stageEl.replaceChildren(h('div', { class: 'summary intro' },
        ids.length
          ? [h('h2', null, 'Your weak spots'),
            h('div', { class: 'spot-list' }, ids.map(id => h('div', { class: 'spot' },
              h('span', { class: 'ar' }, Q.L[id].ch), h('b', null, Q.L[id].name), h('span', { class: 'small muted' }, (session.why || {})[id] || '')))),
            pairs.length ? h('p', { class: 'small' }, 'Mixed up most: ', pairs.map((p, i) => [i ? ' · ' : '', h('span', { class: 'ar inline' }, Q.L[p.a].ch + ' ⇄ ' + Q.L[p.b].ch), ` ${p.count}×`])) : null,
            h('p', { class: 'small muted' }, 'Only letters from your selection. The rest of your selected letters still come up now and then.')]
          : [h('h2', null, 'No weak spots yet'),
            h('p', { class: 'muted' }, 'None of your selected letters are weak right now, or there is not enough practice yet. This session uses all your selected letters; weak ones will show up here as you go.')]));
      actionsEl.replaceChildren(h('div', { class: 'hint' }, ''),
        h('div', { class: 'row' }, h('button', { class: 'btn primary lg', type: 'button', onclick: beginAfterIntro }, 'Start', h('kbd', null, 'Space'))));
    }

    function renderLoading(text) {
      stageTop.replaceChildren(h('span', { class: 'eyebrow' }, mode().label), h('div', { class: 'row' }, optionsButton()));
      stageEl.style.removeProperty('--glyph-size');
      stageEl.replaceChildren(h('p', { class: 'empty' }, text || 'Loading words from the Quran…'));
      actionsEl.replaceChildren();
    }
    /* a page or the word list could not load: try again by itself when the connection comes back */
    let onlineRetry = null;
    function retryWhenOnline() {
      if (onlineRetry) window.removeEventListener('online', onlineRetry);
      const mine = session;
      onlineRetry = () => {
        window.removeEventListener('online', onlineRetry); onlineRetry = null;
        if (session === mine && root.isConnected && !round) startSession();
      };
      window.addEventListener('online', onlineRetry);
    }
    function renderEmpty(why) {
      if (why === 'load') retryWhenOnline();
      stageTop.replaceChildren(h('span', { class: 'eyebrow' }, mode().label), h('div', { class: 'row' }, optionsButton()));
      const f = focusIds();
      if (isIqra()) {
        stageEl.replaceChildren(h('div', { class: 'summary' }, h('h2', null, 'Could not open the page'), h('p', { class: 'muted' }, 'Check your connection and try again.'),
          h('button', { class: 'btn', type: 'button', onclick: () => startSession() }, 'Try again')));
        actionsEl.replaceChildren();
        return;
      }
      if (isWords()) {
        stageEl.replaceChildren(h('div', { class: 'summary' }, why === 'load'
          ? [h('h2', null, 'Could not load the words'), h('p', { class: 'muted' }, 'Check your connection and try again.'), h('button', { class: 'btn', type: 'button', onclick: () => startSession() }, 'Try again')]
          : [h('h2', null, 'No words to show'), h('p', { class: 'muted' }, 'No word of this length uses only the letters you selected. Turn on more letter groups in the settings, or pick another length.'),
            h('button', { class: 'btn', type: 'button', onclick: () => { if (!cfg.showSetup) toggleSetup(); } }, 'Open settings')]));
        actionsEl.replaceChildren();
        return;
      }
      stageEl.replaceChildren(h('div', { class: 'summary' },
        f && selected().length
          ? [h('h2', null, 'These letters are not selected'), h('p', { class: 'muted' }, `${f.map(id => Q.L[id].name).join(' and ')} ${f.length === 1 ? 'is' : 'are'} outside the letter groups you selected. Turn their group on in the options, or clear the focus.`),
            h('button', { class: 'btn', type: 'button', onclick: () => { only = null; renderSetup(); startSession(); } }, 'Practise all selected letters')]
          : [h('h2', null, 'Pick some letters'), h('p', { class: 'muted' }, 'Choose at least one letter group in the options to start.')]));
      actionsEl.replaceChildren();
    }

    /* ---------------- options panel ---------------- */
    function set(k, v, restart) {
      store.setPractice(k, v);
      renderSetup();
      if (restart === 'session' || !session || session.over || session.intro || (k === 'groups' && cfg.focus === 'weak')) startSession();
      else newRound();
    }

    function renderSetup() {
      const m = mode();
      const modeBtn = x => h('button', { type: 'button', 'aria-pressed': String(cfg.mode === x.id), onclick: () => set('mode', x.id, 'session') },
        h('b', null, x.label), h('span', null, Q.mixed(Q.fill(x.desc))));
      const modeList = h('div', { class: 'mode-list' },
        h('div', { class: 'mode-group-label' }, 'Letters'),
        Q.MODES.filter(x => x.unit === 'letters').map(modeBtn),
        h('div', { class: 'mode-group-label' }, 'Words'),
        Q.MODES.filter(x => x.unit === 'words').map(modeBtn),
        h('div', { class: 'mode-group-label' }, 'Iqra book'),
        Q.MODES.filter(x => x.unit === 'iqra').map(modeBtn));

      const levelList = m.uses.includes('level') ? h('div', { class: 'field' },
        h('span', { class: 'label' }, 'Level'),
        h('div', { class: 'mode-list level-list' }, Q.WORD_LEVELS.map(L => h('button', { type: 'button', 'aria-pressed': String(wordLevel() === L.n), onclick: () => set('wLevel', L.n, 'session') },
          h('span', { class: 'ar lv-ex' }, L.ex), h('b', null, `${L.label} · ${L.sub}`), h('span', null, L.desc))))) : null;
      const lenSeg = m.uses.includes('wlen') ? h('div', { class: 'field' },
        h('span', { class: 'label' }, 'Letters in a word'),
        h('div', { class: 'seg' }, Q.WORD_LENGTHS.map(([v, label]) => h('button', { type: 'button', 'aria-pressed': String(cfg.wLen === v), onclick: () => set('wLen', v, 'session') }, label)))) : null;

      const markChips = m.uses.includes('marks') ? h('div', { class: 'field' },
        h('span', { class: 'label' }, 'Vowel marks'),
        h('div', { class: 'chips' }, MARK_CHIPS.map(c => {
          const on = c.ids.every(x => cfg.marks.includes(x));
          return h('button', {
            class: 'chip', type: 'button', 'aria-pressed': String(on),
            onclick: () => {
              let nextMarks = on ? cfg.marks.filter(x => !c.ids.includes(x)) : [...new Set([...cfg.marks, ...c.ids])];
              if (!nextMarks.length) nextMarks = ['a'];
              set('marks', nextMarks);
            },
          }, h('span', { class: 'ar' }, c.ar), c.label);
        }))) : null;

      const allOn = cfg.groups.length === Q.GROUPS.length;
      const small = { padding: '2px 8px', fontSize: '12.5px' };
      const groups = h('div', { class: 'field' },
        h('div', { class: 'row', style: { justifyContent: 'space-between' } },
          h('span', { class: 'label' }, 'Letters'),
          h('div', { class: 'row', style: { gap: '4px' } },
            h('button', { class: 'btn ghost', type: 'button', style: small, onclick: () => { only = null; set('groups', allOn ? [] : Q.GROUPS.map(g => g.id)); } }, allOn ? 'None' : 'All'),
            m.unit === 'words' ? null : h('button', {
              class: 'chip', type: 'button', 'aria-pressed': String(cfg.focus === 'weak'),
              title: 'Focus on your weak letters and the letters you mix them up with, within the groups below',
              onclick: () => { only = null; set('focus', cfg.focus === 'weak' ? 'all' : 'weak', 'session'); },
            }, 'Weak spots'))),
        only ? h('div', { class: 'row small' }, h('span', { class: 'muted' }, 'Only'), h('span', { class: 'ar', style: { fontSize: '20px' } }, only.map(id => Q.L[id].ch).join(' ')),
          h('button', { class: 'btn ghost', type: 'button', style: small, onclick: () => { only = null; renderSetup(); startSession(); } }, 'Clear')) : null,
        h('div', { class: 'chips' }, Q.GROUPS.map(g => {
          const on = cfg.groups.includes(g.id);
          return h('button', {
            class: 'chip', type: 'button', 'aria-pressed': String(on), title: g.letters.map(id => Q.L[id].name).join(', '),
            onclick: () => { only = null; set('groups', on ? cfg.groups.filter(x => x !== g.id) : [...cfg.groups, g.id]); },
          }, h('span', { class: 'ar' }, g.label));
        })));

      const stepper = (label, key, min, max) => h('div', { class: 'field' },
        h('span', { class: 'label' }, label),
        h('div', { class: 'stepper' },
          h('button', { type: 'button', 'aria-label': 'Fewer', onclick: () => set(key, Math.max(min, cfg[key] - 1)) }, '−'),
          h('span', { class: 'num' }, cfg[key]),
          h('button', { type: 'button', 'aria-label': 'More', onclick: () => set(key, Math.min(max, cfg[key] + 1)) }, '+')));

      const size = m.uses.includes('words') ? stepper(m.uses.includes('level') ? 'Words per row' : 'Groups per row', 'words', 1, 4)
        : m.uses.includes('len') ? stepper('Letters per row', 'rowLen', 1, 8) : null;

      const rounds = h('div', { class: 'field' },
        h('span', { class: 'label' }, isQuiz() ? (m.unit === 'words' ? 'Words per session' : 'Questions per session') : 'Rows per session'),
        h('div', { class: 'seg' }, ROUND_CHOICES.map(n => h('button', { type: 'button', 'aria-pressed': String(cfg.rounds === n), onclick: () => set('rounds', n, 'session') }, n))));

      const toggle = (label, key, title) => h('label', { class: 'toggle', title },
        h('input', { type: 'checkbox', id: 'pr-' + key, checked: !!cfg[key], onchange: e => { store.setPractice(key, e.target.checked); if (key === 'showKeys' && round && round.kind !== 'quiz') renderRound(); } }), label);

      const scheme = h('div', { class: 'field' },
        h('span', { class: 'label' }, 'Transliteration'),
        Q.schemeSwitch(() => { renderSetup(); if (session && session.over) renderSummary(); else newRound(); }));

      const letterRead = m.unit === 'letters' && !isQuiz();
      if (m.unit === 'iqra') {
        // an Iqra page brings its own letters and rules: just the length of pick and type rounds, the spelling, your card
        const b = iqBook();
        setupEl.replaceChildren(...[
          h('div', { class: 'field' }, h('span', { class: 'label' }, `Iqra ${b}`), h('p', { class: 'small muted' }, Q.IQRA_BOOKS[b].title + '. Pick the page your teacher is on: each page has the same letters and rules as the book, with fresh rows every time.')),
          isQuiz() ? rounds : null,
          scheme,
          performanceCard(12) || h('p', { class: 'small muted' }, 'Pages you finish show up here, like the performance card at the back of the book.'),
          h('div', { class: 'field' }, h('span', { class: 'label' }, 'All modes'), modeList),
        ].filter(Boolean));
        renderModeBar();
        return;
      }
      setupEl.replaceChildren(...[
        levelList, lenSeg,
        markChips, groups,
        h('div', { class: 'row', style: { gap: '18px', alignItems: 'flex-end' } }, size, rounds),
        scheme,
        h('div', { class: 'stack', style: { gap: '8px' } },
          toggle(isWords() ? 'Words with your weak letters more often' : 'Show weak letters more often', 'focusWeak', 'Letters you miss come up more'),
          letterRead ? toggle('Mix in look-alikes', 'lookalikes', 'e.g. ب next to ت and ث') : null,
          letterRead ? toggle('Show keyboard keys in answers', 'showKeys') : null),
        h('div', { class: 'field' }, h('span', { class: 'label' }, 'All modes'), modeList),
      ].filter(Boolean));
      renderModeBar();
    }

    /* ---------------- keyboard ---------------- */
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return; if (Q.keyForControl(e)) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (session && session.intro) { beginAfterIntro(); return; }
        if (!round && session && session.over && session.mode === 'i-read') { const b = actionsEl.querySelector('.btn.primary.lg'); if (b) b.click(); return; }
        if (!round) { startSession(); return; }
        next();
        return;
      }
      if (e.key === 'o' || e.key === 'O') { toggleSetup(); return; }
      if (/^[1-9]$/.test(e.key) && round) {
        const i = Number(e.key) - 1;
        if (round.kind === 'quiz') answerQuiz(i);
        else if (round.kind === 'wpick') answerWordPick(i);
        else toggleUnit(i);
      }
    }
    document.addEventListener('keydown', onKey);

    renderSetup();
    startSession();
    Q.keepAwake(true);   // reading aloud for minutes without touching the phone

    return () => {
      Q.keepAwake(false);
      document.removeEventListener('keydown', onKey);
      dropPageRec();   // leaving Practice: let the microphone go
      finishSession(false);
    };
  };
})(window.Q = window.Q || {});
