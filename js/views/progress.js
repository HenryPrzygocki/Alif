/* Alif — Progress: where you are strong, where you slip, and how steady you have been. */
(function (Q) {
  'use strict';
  const { h, s } = Q;
  Q.views = Q.views || {};

  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  }
  const shortDate = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  /* Small single-series chart. kind: 'bar' | 'line' */
  function chart({ data, get, kind, yMax, minMax, fmtY, fmtTip, label }) {
    const W = 360, H = 170, L = 36, R = 10, T = 12, B = 24;
    const iw = W - L - R, ih = H - T - B;
    const vals = data.map(get);
    const max = yMax != null ? yMax : Math.max(minMax || 0, niceMax(Math.max(0, ...vals.filter(v => v != null)) * 1.1));
    const y = v => T + ih - (v / max) * ih;
    const n = data.length;
    const band = iw / n;
    const x = i => L + band * i + band / 2;

    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label });
    const grid = s('g', { class: 'grid' });
    [0, 0.5, 1].forEach(f => {
      const v = max * f;
      grid.append(s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v) }));
      svg.append(s('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, fmtY(v)));
    });
    svg.prepend(grid);
    [0, Math.floor((n - 1) / 2), n - 1].forEach(i => {
      svg.append(s('text', { x: x(i), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, shortDate(data[i].date)));
    });
    svg.append(s('line', { class: 'axis', x1: L, x2: W - R, y1: T + ih, y2: T + ih }));

    if (kind === 'bar') {
      const bw = Math.max(2, band - 2);
      vals.forEach((v, i) => {
        if (!v) return;
        const top = y(v), x0 = x(i) - bw / 2, base = T + ih, r = Math.min(2, bw / 2, base - top);
        svg.append(s('path', {
          d: `M${x0},${base} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${base} Z`,
          fill: 'var(--accent)',
        }));
      });
    } else {
      let d = '', pen = false;
      vals.forEach((v, i) => {
        if (v == null) { pen = false; return; }
        d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(Math.min(v, max)).toFixed(1);
        pen = true;
      });
      svg.append(s('path', { d, fill: 'none', stroke: 'var(--accent)', 'stroke-width': '2', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      vals.forEach((v, i) => {
        if (v == null) return;
        svg.append(s('circle', { cx: x(i), cy: y(Math.min(v, max)), r: '3.5', fill: 'var(--accent)', stroke: 'var(--sheet)', 'stroke-width': '2' }));
      });
    }

    // hover layer
    const cross = s('line', { y1: T, y2: T + ih, stroke: 'var(--ink-3)', 'stroke-width': '1', 'stroke-dasharray': '3 3', opacity: '0' });
    svg.append(cross);
    const hit = s('rect', { x: L, y: T, width: iw, height: ih, fill: 'transparent' });
    hit.addEventListener('pointermove', show);
    hit.addEventListener('pointerdown', show);   // a tap on a phone
    function show(e) {
      const pt = svg.getBoundingClientRect();
      const px = (e.clientX - pt.left) / pt.width * W;
      const i = Math.max(0, Math.min(n - 1, Math.floor((px - L) / band)));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('opacity', '1');
      Q.showTip(`<b>${Q.fmtDate(data[i].date, { weekday: 'short', month: 'short', day: 'numeric' })}</b><br>${fmtTip(data[i])}`, e.clientX, e.clientY);
    }
    hit.addEventListener('pointerleave', () => { cross.setAttribute('opacity', '0'); Q.hideTip(); });
    svg.append(hit);
    return h('div', { class: 'chart' }, svg);
  }

  /* Calendar of practice days, from a few weeks back up to Ramadan */
  function calendar(goal) {
    const st = Q.store.state;
    const today = Q.addDays(new Date(), 0);
    const r = Q.ramadan();
    const keys = Object.keys(st.days).sort();
    let start = keys.length ? Q.parseDay(keys[0]) : today;
    const minStart = Q.addDays(today, -7 * 8);
    if (start > minStart) start = minStart;
    if (Q.daysBetween(start, today) > 7 * 26) start = Q.addDays(today, -7 * 26);
    let end = r.inRamadan ? r.last : r.fast;
    if (Q.daysBetween(today, end) > 7 * 48) end = Q.addDays(today, 7 * 48);   // the grid scrolls sideways
    start = Q.addDays(start, -start.getDay());   // weeks start on Sunday

    const grid = h('div', { class: 'heat', role: 'img', tabindex: '0', 'aria-label': 'Practice calendar up to Ramadan' });   // focusable: it scrolls sideways on narrow screens
    grid.style.gridTemplateRows = '16px repeat(7, auto)';   // squares grow with the space, up to 26px
    let lastMonth = -1;
    const weeks = Math.ceil((Q.daysBetween(start, end) + 1) / 7);
    for (let w = 0; w < weeks; w++) {
      const first = Q.addDays(start, w * 7);
      const m = first.getMonth();
      grid.append(h('span', { class: 'small muted', style: { fontSize: '10.5px', width: '15px', whiteSpace: 'nowrap', overflow: 'visible' } }, m !== lastMonth ? first.toLocaleDateString(undefined, { month: 'short' }) : ''));
      lastMonth = m;
      for (let d = 0; d < 7; d++) {
        const date = Q.addDays(start, w * 7 + d);
        const key = Q.dayKey(date);
        const diff = Q.daysBetween(today, date);
        const rec = st.days[key];
        let cls = '';
        if (Q.daysBetween(end, date) > 0) cls = 'pad';
        else if (Q.store.dayActive(rec) && diff <= 0) {
          const f = Q.store.dayScore(rec) / goal;
          cls = f >= 1 ? 'h4' : f >= 0.5 ? 'h3' : f >= 0.25 ? 'h2' : 'h1';
        }
        else if (key === Q.dayKey(r.night) || key === Q.dayKey(r.fast)) cls = 'ramadan';   // a day you practised shows that, Ramadan or not
        else if (diff > 0) cls = 'future';
        if (diff === 0) cls += ' today';
        const cell = h('i', { class: cls });
        if (cls === 'pad') { grid.append(cell); continue; }   // filler after the end: no tooltip
        const show = e => {
          let txt = `<b>${Q.fmtDate(date, { weekday: 'short', month: 'short', day: 'numeric' })}</b><br>`;
          if (cls.includes('ramadan')) txt += key === Q.dayKey(r.night) ? 'Ramadan begins at sunset · first taraweeh' : 'First fast of Ramadan';
          else if (diff > 0) txt += `${diff} ${diff === 1 ? 'day' : 'days'} from now`;
          else txt += Q.store.dayActive(rec) ? [rec.n ? `${rec.n} letters · ${Q.pct(1 - rec.w / rec.n)} right` : '', rec.q ? `${rec.q} verse ${rec.q === 1 ? 'practice' : 'practices'}` : '', (rec.qms || 0) >= 60e3 ? `${Math.round(rec.qms / 60e3)} min with the recitation` : ''].filter(Boolean).join('<br>') : 'No practice';
          Q.showTip(txt, e.clientX, e.clientY);
        };
        cell.addEventListener('pointerenter', show);
        cell.addEventListener('pointerdown', show);   // a tap on a phone shows the day too
        cell.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') Q.hideTip(); });
        grid.append(cell);
      }
    }
    return grid;
  }

  /* Iqra: where you are in the books, and the pages you have read */
  function iqraCard() {
    const st = Q.store.state, log = (st.iqra || {}).log || [];
    const b = st.settings.iqraBook, p = parseInt(st.settings.iqraPage, 10) || 0;
    if (!b || (!log.length && !p)) return null;
    // every page read, from the per-page summary (the log keeps only the last 300 readings)
    const pages = new Map(Object.entries(st.iqra.pages || {}).map(([k, e]) => [k, !!e.fluent]));
    const fluent = [...pages.values()].filter(Boolean).length;
    return h('section', { class: 'card review-cta slim iqra-cta' },
      h('div', { class: 'stack', style: { gap: '2px' } },
        h('b', null, `Iqra ${b} · page ${p || 1}`),
        h('span', { class: 'small muted' }, pages.size ? `${pages.size} ${pages.size === 1 ? 'page' : 'pages'} read here, ${fluent} with no mistakes` : 'No page read here yet')),
      h('a', { class: 'btn sm', href: '#practice', onclick: () => Q.store.setPractice('mode', 'i-read') }, 'Read the page'));
  }

  /* one mix-up pair: both letters, how often each way, and a button to drill just the two */
  Q.mixPairRow = function (p) {
    const A = Q.L[p.a], B = Q.L[p.b];
    const dirs = [p.ab ? `${A.name} read as ${B.name} ${p.ab}×` : '', p.ba ? `${B.name} read as ${A.name} ${p.ba}×` : ''].filter(Boolean).join(' · ');
    return h('div', { class: 'mix-pair' },
      h('span', { class: 'pair' }, A.ch, h('i', null, '⇄'), B.ch),
      h('div', null, h('b', null, `${A.name} and ${B.name}`), h('div', { class: 'dir' }, dirs)),
      h('span', { class: 'small muted num' }, p.count + '×'),
      h('button', { class: 'btn sm', type: 'button', onclick: () => { Q.practiceOnly = [p.a, p.b]; Q.practiceWhy = { [p.a]: 'mixed up with ' + B.name, [p.b]: 'mixed up with ' + A.name }; Q.go('practice'); } }, 'Practise the pair'));
  };

  Q.views.progress = function (root) {
    const st = Q.store.state;
    const tot = Q.store.totals();
    const streak = Q.store.streak();
    const goal = st.settings.goal || 150;
    const series = Q.store.series(30);
    const any30 = series.some(d => d.n);

    const tile = (v, k, small) => h('div', { class: 'card stat' }, h('span', { class: 'v' }, v, small ? h('small', null, small) : null), h('span', { class: 'k' }, k));

    /* Quran memorization: the main thing, so it comes first */
    const qt = Q.store.qTotals();
    const qStats = h('div', { class: 'grid cols-3 qstats' }, h('p', { class: 'empty' }, ''));
    const quranSection = h('section', { class: 'card stack' },
      h('div', { class: 'card-head' }, h('h2', null, 'Surahs'), h('a', { class: 'small', href: '#surahs' }, 'All surahs')),
      qStats,
      h('div', { class: 'srows prog-srows', id: 'progress-surahs' }, h('p', { class: 'empty' }, qt.learned ? 'Loading…' : 'Surahs you learn, or mark as known, show up here.')));
    Q.quran.loadIndex().then(index => {
      const known = index.filter(m => Q.surahLib.isKnown(m.n));
      const going = index.filter(m => !Q.surahLib.isKnown(m.n)).map(meta => ({ meta, sum: Q.store.qSummary(meta.n, meta.verses) })).filter(x => x.sum.mem || x.sum.learning);
      const knownVerses = known.reduce((a, m) => a + m.verses, 0) + going.reduce((a, x) => a + x.sum.mem + x.sum.learning, 0);
      qStats.replaceChildren(
        h('div', { class: 'stat' }, h('span', { class: 'v' }, known.length), h('span', { class: 'k' }, known.length === 1 ? 'surah by heart' : 'surahs by heart')),
        h('div', { class: 'stat' }, h('span', { class: 'v' }, going.length), h('span', { class: 'k' }, 'being memorized')),
        h('div', { class: 'stat' }, h('span', { class: 'v' }, Q.fmtInt(knownVerses)), h('span', { class: 'k' }, 'verses you know')));
      if (!known.length && !going.length) return;
      // the usual first goal: Juz ʿAmma, the 37 short surahs of juz 30 (An-Naba to An-Nas)
      const amma = index.filter(m => m.n >= 78), have = amma.filter(m => Q.surahLib.isKnown(m.n)).length;
      if (have) qStats.after(h('div', { class: 'goal-line' },
        h('span', null, h('b', null, 'Juz ʿAmma'), ` · ${have} of ${amma.length} surahs`),
        h('div', { class: 'qbar' }, h('i', { class: 'mem', style: { width: (have / amma.length * 100) + '%' } }))));
      const el = quranSection.querySelector('#progress-surahs');
      const row = (meta, bar, note) => h('a', { class: 'srow', href: '#surah-' + meta.n },
        h('span', { class: 'srow-name' }, h('b', null, meta.name), h('span', { class: 'small muted' }, Q.quran.metaName(meta))),
        bar, h('span', { class: 'small prog-note' }, note));
      el.replaceChildren(
        ...going.map(({ meta, sum }) => row(meta,
          h('div', { class: 'qbar' }, h('i', { class: 'mem', style: { width: ((sum.mem + sum.learning) / sum.count * 100) + '%' } })),
          `${sum.mem + sum.learning} of ${sum.count} verses${sum.due ? ' · ' + sum.due + ' due' : ''}`)),
        ...known.map(meta => row(meta, h('div', { class: 'qbar' }, h('i', { class: 'mem', style: { width: '100%' } })), `✓ by heart · ${meta.verses} verses`)));
    }).catch(() => {});

    const tiles = h('div', { class: 'grid cols-3' },
      tile(Q.fmtInt(tot.n), 'letters read in total'),
      tile(Q.pct(tot.acc), 'right overall'),
      tile(tot.secPer == null ? '–' : tot.secPer.toFixed(1), 'seconds per letter before reveal', tot.secPer == null ? '' : 's'));

    const trends = any30
      ? h('div', { class: 'grid cols-3' },
        h('div', { class: 'stack' }, h('h3', null, 'Letters read per day'),
          chart({ data: series, get: d => d.n, kind: 'bar', fmtY: v => Math.round(v), fmtTip: d => `${d.n} reads`, label: 'Letters read per day, last 30 days' })),
        h('div', { class: 'stack' }, h('h3', null, 'Accuracy'),
          chart({ data: series, get: d => d.acc, kind: 'line', yMax: 1, fmtY: v => Math.round(v * 100) + '%', fmtTip: d => d.acc == null ? 'No practice' : `${Q.pct(d.acc)} right of ${d.n}`, label: 'Daily accuracy, last 30 days' })),
        h('div', { class: 'stack' }, h('h3', null, 'Seconds per letter'),
          chart({ data: series, get: d => d.secPer, kind: 'line', minMax: 2, fmtY: v => v.toFixed(v < 10 ? 1 : 0) + 's', fmtTip: d => d.secPer == null ? 'No timed rows' : `${d.secPer.toFixed(1)} s per letter`, label: 'Reading speed, seconds per letter, last 30 days' })))
      : h('p', { class: 'empty' }, 'Your daily charts will appear here after your first practice session.');

    /* mastery grid */
    const mastery = h('div', { class: 'mastery-grid' }, Q.LETTERS.map(l => {
      const lvl = Q.store.level(l.id);
      const rec = st.letters[l.id];
      return h('button', {
        class: 'mt l' + lvl, type: 'button',
        title: `${l.name}: ${Q.store.LEVELS[lvl]}${rec && rec.n ? ` · ${rec.n} reads` : ''}`,
        onclick: () => { Q.storage.set('huruf.letter', l.id); Q.go('letters'); },
      },
        h('span', { class: 'ar' }, l.ch),
        h('span', { class: 'p' }, rec && rec.n ? Q.pct(1 - rec.w / rec.n) : 'new'),
        h('span', { class: 'c' }, rec && rec.n ? rec.n + ' reads' : l.name));
    }));
    const legend = h('div', { class: 'legend' }, Q.store.LEVELS.map((name, i) => h('span', null, h('i', { class: 'l' + i, style: { background: i ? `var(--m${i})` : 'transparent' } }), name)));

    /* confusions */
    const mix = Q.store.mixups(8);
    const confEl = mix.length
      ? h('div', { class: 'conf-list' }, mix.map(Q.mixPairRow))
      : h('p', { class: 'empty' }, 'No mix-ups yet. They come from the quizzes, and from read-aloud practice when you tap which letter you said instead.');

    /* hardest sounds */
    const syl = Object.entries(st.syl)
      .filter(([, v]) => v[0] >= 3)
      .map(([k, v]) => { const [id, vow] = k.split(':'); return { id, vow, n: v[0], acc: 1 - v[1] / v[0] }; })
      .filter(x => Q.L[x.id] && Q.VOWELS[x.vow])
      .sort((a, b) => a.acc - b.acc).slice(0, 8);
    const sylEl = syl.length
      ? h('div', { class: 'mastery-grid' }, syl.map(x => {
        const sy = Q.syllable(x.id, x.vow);
        return h('div', { class: 'mt l0', style: { borderStyle: 'solid', color: 'var(--ink)' } },
          h('span', { class: 'ar' }, sy.text), h('span', { class: 'p' }, sy.sound), h('span', { class: 'c' }, `${Q.pct(x.acc)} of ${x.n}`));
      }))
      : h('p', { class: 'empty' }, 'Needs a few rounds of "Read the sounds" first.');

    /* by mode */
    const modeRows = Q.MODES.map(m => ({ m, r: st.modes[m.id] })).filter(x => x.r && x.r.n);
    const modeTable = modeRows.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'mode-table' },
        h('thead', null, h('tr', null, h('th', null, 'Mode'), h('th', { style: { textAlign: 'right' } }, 'Reads'), h('th', { style: { textAlign: 'right' } }, 'Right'))),
        h('tbody', null, modeRows.map(({ m, r }) => h('tr', null, h('td', null, m.label), h('td', { class: 'n' }, Q.fmtInt(r.n)), h('td', { class: 'n' }, Q.pct(1 - r.w / r.n)))))))
      : h('p', { class: 'empty' }, 'Nothing yet.');

    const sessions = st.sessions.slice(-8).reverse();
    const sessEl = sessions.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'mode-table' },
        h('thead', null, h('tr', null, h('th', null, 'When'), h('th', null, 'Mode'), h('th', { style: { textAlign: 'right' } }, 'Reads'), h('th', { style: { textAlign: 'right' } }, 'Right'), h('th', { style: { textAlign: 'right' } }, 'Time'))),
        h('tbody', null, sessions.map(x => h('tr', null,
          h('td', { class: 'when' }, new Date(x.t).toLocaleString(undefined, Q.dayKey(new Date(x.t)) === Q.dayKey() ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'short', hour: 'numeric', minute: '2-digit' })),
          h('td', null, (Q.MODE[x.mode] || { short: x.mode }).short),
          h('td', { class: 'n' }, x.n), h('td', { class: 'n' }, Q.pct(1 - x.w / x.n)), h('td', { class: 'n' }, x.ms < 30000 ? '<1 min' : Q.fmtDuration(x.ms)))))))
      : h('p', { class: 'empty' }, 'Finished sessions will be listed here.');

    root.append(h('div', { class: 'page' },
      h('div', { class: 'page-head' },
        h('div', null, h('h1', null, 'Progress'),
          h('p', null, streak.cur ? `${streak.cur} ${streak.cur === 1 ? 'day' : 'days'} in a row${streak.best > streak.cur ? ' · best ' + streak.best : ''}` : 'Every day you learn or practise counts toward your streak.'))),
      quranSection,
      h('section', { class: 'card stack' },
        h('div', { class: 'card-head' }, h('h2', null, 'Every day until Ramadan'),
          h('div', { class: 'legend' },
            h('span', null, h('i', { style: { background: 'var(--m0)' } }), 'none'),
            h('span', null, h('i', { style: { background: 'var(--m2)' } }), '< ¼ goal'),
            h('span', null, h('i', { style: { background: 'var(--m3)' } }), '< ½'),
            h('span', null, h('i', { style: { background: 'var(--m4)' } }), '< goal'),
            h('span', null, h('i', { style: { background: 'var(--m5)' } }), 'goal met'),
            h('span', null, h('i', { style: { background: 'var(--gold)' } }), 'Ramadan'))),
        calendar(goal)),
      h('h2', { class: 'prog-group' }, 'Reading Arabic'),
      iqraCard(),
      h('p', { class: 'small muted' }, `${tot.days} ${tot.days === 1 ? 'day' : 'days'} of alphabet practice, ${Q.fmtDuration(tot.ms)} in total.`),
      tiles,
      h('section', { class: 'card stack' }, h('div', { class: 'card-head' }, h('h2', null, 'Letters: last 30 days')), trends),
      h('section', { class: 'card stack' },
        h('div', { class: 'card-head' }, h('h2', null, 'Every letter'), legend),
        h('p', { class: 'small muted' }, `Based on your last 12 tries of each letter. A letter needs a few reads before it can count as solid. ${Q.tapWord} one to open it.`),
        mastery),
      h('div', { class: 'grid cols-2' },
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, 'Mix-ups')), confEl),
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, 'Trickiest sounds')), sylEl)),
      h('div', { class: 'grid cols-2' },
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, 'By mode')), modeTable),
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', null, 'Recent sessions')), sessEl))));
  };
})(window.Q = window.Q || {});
