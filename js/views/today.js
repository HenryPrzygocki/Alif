/* Alif — Learn (home): the surah you are memorizing, your surahs, and what to learn next. */
(function (Q) {
  'use strict';
  const { h } = Q;
  Q.views = Q.views || {};

  /* Learn (home): the surah you are memorizing, front and centre; then your surahs and what comes next.
     The alphabet, reading and progress are one tap away underneath. */
  Q.views.today = function (root) {
    const st = Q.store.state;
    let alive = true;

    const head = h('div', { class: 'page-head learn-head' },
      h('div', null,
        h('p', { class: 'hello-line' }, h('span', { class: 'ar' }, 'السَّلَامُ عَلَيْكُمْ'), Q.SCHEME === 'pt' ? ' As-salámu ʿalaikum' : ' As-salāmu ʿalaykum'),
        h('h1', null, 'Learn a surah')));

    const hero = h('section', { class: 'card hero' }, h('p', { class: 'empty' }, 'Loading…'));
    const shelf = h('div', { class: 'slot' });
    const upNext = h('div', { class: 'slot' });

    // your Iqra page, when you are going through the books: right under the surah, not at the bottom
    const iq = iqraLink();
    const iqraCard = iq ? h('section', { class: 'card review-cta slim iqra-cta' }, iq.text,
      h('a', { class: 'btn sm', href: '#practice', onclick: iq.go }, 'Read the page')) : null;
    const knowsAny = () => Object.keys(Q.store.state.quran.v).some(k => Q.store.qStatus(k) === 'memorized');
    const tools = h('section', { class: 'card tools-row' },
      readLink(),
      iq ? null : h('a', { href: '#practice' }, h('b', null, 'Learn to read Arabic'), h('span', { class: 'small muted' }, 'Letters, then words, the Iqra way')),
      // Revise, a plain link (no count: reminders are yours to turn on): reciting, "Listen to all my surahs", "Keep my
      // surahs offline" and the verses that keep slipping live there, so it is here once a verse is memorized
      Q.store.remindOn() || knowsAny() || Q.store.qShaky().length ? h('a', { href: '#review' }, h('b', null, 'Revise'), h('span', { class: 'small muted' }, Q.store.remindOn() ? 'Recite surahs you know' : 'Recite, listen to or keep the surahs you know')) : null,
      h('a', { href: '#progress' }, h('b', null, 'Your progress'), h('span', { class: 'small muted' }, 'Surahs, verses and streak')));

    // revision reminders on and surahs waiting: say so here, where the Learn badge points
    const due = Q.store.qReviseList();
    const revise = due.length ? h('section', { class: 'card review-cta has-due slim' },
      h('b', null, `${due.length} ${due.length === 1 ? 'surah' : 'surahs'} to revise`),
      h('a', { class: 'btn sm', href: '#review' }, 'Revise')) : null;

    // progress lives only on this device: a nudge to back it up (Safari also clears a site left unvisited for a week)
    let backup = null;
    const snoozed = Number(Q.storage.get('alif.backupSnooze', 0)) > Date.now();
    if (!snoozed && Q.store.backupDue()) {
      backup = h('section', { class: 'card review-cta slim backup-cta' },
        h('span', { class: 'small' }, Q.store.state.backupAt ? 'Your last backup is over a month old.' : 'Your progress is only on this phone.'),
        h('span', { class: 'row', style: { gap: '6px', flexWrap: 'nowrap' } },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { Q.storage.set('alif.backupSnooze', Date.now() + 14 * 864e5); backup.remove(); } }, 'Not now'),
          h('button', { class: 'btn sm', type: 'button', onclick: async () => { if (await Q.saveBackup()) { backup.remove(); Q.toast('Backup saved'); } } }, 'Back up')));
    }

    // Alif as an app, once there is something to keep: on an iPhone in Safari, added to the Home Screen (Safari keeps
    // your progress and offline surahs); where Chrome offers it (Android, Linux), installed in one tap
    let homeHint = null;
    const worthKeeping = Q.store.learnedSomething() || (Q.offline && Q.offline.list().length);
    const snooze = () => { Q.storage.set('alif.homeHintSnooze', Date.now() + 30 * 864e5); if (homeHint) homeHint.remove(); };
    const installHint = () => {
      const el = h('section', { class: 'card review-cta slim home-hint' },
        h('span', { class: 'small' }, 'Install Alif as an app: full screen, its own icon, and your progress and offline surahs kept for good.'),
        h('span', { class: 'row', style: { gap: '6px', flexWrap: 'nowrap' } },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: snooze }, 'Not now'),
          h('button', { class: 'btn sm', type: 'button', onclick: async () => { el.remove(); if (await Q.install()) Q.toast('Installed: Alif is with your apps'); } }, 'Install')));
      return el;
    };
    if (worthKeeping && !(Number(Q.storage.get('alif.homeHintSnooze', 0)) > Date.now())) {
      if (Q.iosTab()) {
        homeHint = h('section', { class: 'card review-cta slim home-hint' },
          h('span', { class: 'small' }, 'Add Alif to your Home Screen (the Share button → Add to Home Screen), so Safari keeps your progress and offline surahs. In a Safari tab it clears them after a week away.'),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: snooze }, 'Not now'));
      } else if (Q.installOffer) homeHint = installHint();
      else {
        // Chrome makes its offer a moment after the page loads: the tip joins Learn when it comes
        const later = () => {
          window.removeEventListener('alif-installable', later);
          if (!hero.isConnected || homeHint || !Q.installOffer) return;
          homeHint = installHint(); hero.after(homeHint);
        };
        window.addEventListener('alif-installable', later);
      }
    }

    // the Home Screen tip right under the surah card: it is the one that keeps everything from being cleared
    root.append(h('div', { class: 'page learn-page' }, head, revise, hero, homeHint, iqraCard, shelf, upNext, tools, backup));

    const lib = () => Q.surahLib;
    const sumOf = m => Q.store.qSummary(m.n, m.verses);
    const firstNew = m => { for (let v = 1; v <= m.verses; v++) if (Q.store.qStatus(m.n + ':' + v) === 'new') return v; return 1; };
    const open = (n, tab) => () => { Q.store.qSetLast({ n, tab }); if (tab === 'listen') Q.autoPlay = n; };

    function draw(index) {
      if (!alive) return;
      const known = index.filter(m => lib().isKnown(m.n));
      // the surah you are on: the last one you opened to memorize, or the latest one started
      const started = m => { const x = sumOf(m); return x.mem + x.learning > 0; };
      const last = st.quran.last && index.find(m => m.n === st.quran.last.n);
      const touched = [...new Set([...st.quran.list, ...Object.keys(st.quran.v).map(k => Number(k.split(':')[0]))])];
      const going = touched.map(n => index.find(m => m.n === n)).filter(m => m && !lib().isKnown(m.n) && started(m));
      const cur = last && !lib().isKnown(last.n) && (started(last) || st.quran.last.tab === 'learn') ? last : going[0] || null;
      const next = cur ? null : lib().nextOnPath(index);
      hero.replaceChildren(...(cur ? currentHero(cur) : startHero(next, known.length, index)));

      // your surahs: the ones you know, and others you have started
      const others = going.filter(m => !cur || m.n !== cur.n);
      const hasShelf = !!(known.length || others.length);
      shelf.replaceChildren(...(hasShelf ? [h('section', { class: 'card shelf' },
        h('div', { class: 'card-head' },
          h('h2', null, 'Your surahs', known.length ? h('span', { class: 'shelf-count' }, `${known.length} by heart`) : null),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => lib().knownPicker(index, () => draw(index)) }, 'Add or remove')),
        h('div', { class: 'shelf-chips' },
          others.map(m => { const x = sumOf(m); return h('a', { class: 'schip going', href: '#surah-' + m.n, onclick: open(m.n, 'learn') }, h('b', null, m.name), h('span', { class: 'ar' }, m.ar), h('span', { class: 'schip-n num' }, `${x.mem}/${x.count}`)); }),
          known.map(m => h('a', { class: 'schip known', href: '#surah-' + m.n, onclick: open(m.n, 'listen') }, h('span', { class: 'tick', 'aria-hidden': 'true' }, '✓'), h('b', null, m.name), h('span', { class: 'ar' }, m.ar)))))] : []));
      const freshHero = !cur && !known.length && !Object.keys(st.quran.v).length;

      upNext.replaceChildren(lib().nextPanel(index, {
        title: cur ? 'After this one' : 'Or choose another', size: 4,
        skip: cur ? cur.n : next && next.n, knownBtn: !hasShelf && !freshHero,
        alive: () => alive, onChange: () => draw(index),
      }));
    }

    /* you are in the middle of a surah: where you are, and one button to carry on */
    function currentHero(m) {
      const x = sumOf(m);
      const v = firstNew(m);
      const info = Q.SURAH_INFO[m.n] || {};
      const dots = h('div', { class: 'vdots', role: 'img', 'aria-label': `${x.mem} of ${x.count} verses memorized` },
        Array.from({ length: m.verses }, (_, i) => {
          const s = Q.store.qStatus(m.n + ':' + (i + 1));
          return h('i', { class: s + (i + 1 === v && x.mem < x.count ? ' at' : '') });
        }));
      return [
        h('div', { class: 'eyebrow' }, 'Memorizing now'),
        h('div', { class: 'hero-title' }, h('h2', null, m.name), h('span', { class: 'ar sname' }, m.ar)),
        h('p', { class: 'muted' }, `${Q.quran.metaName(m)} · ${m.verses} verses`, info.about ? ' · ' + info.about : ''),
        m.verses <= 60 ? dots : h('div', { class: 'qbar' }, h('i', { class: 'mem', style: { width: (x.mem / x.count * 100) + '%' } }), h('i', { class: 'lrn', style: { width: (x.learning / x.count * 100) + '%' } })),
        h('p', { class: 'small' }, x.mem ? `${x.mem} of ${x.count} verses memorized` : 'Not started yet', paceText(m) ? h('span', { class: 'muted' }, ' · ' + paceText(m)) : null),
        h('div', { class: 'row' },
          h('a', { class: 'btn primary lg', href: '#surah-' + m.n, onclick: open(m.n, 'learn') }, x.mem || x.learning ? `Continue · verse ${v}` : 'Start memorizing'),
          learnedSpan(m) ? h('a', { class: 'btn', href: '#surah-' + m.n, onclick: () => { open(m.n, 'listen')(); Q.autoPlayRange = learnedSpan(m); } }, `Listen to ${learnedSpan(m)[0] === learnedSpan(m)[1] ? 'verse ' + learnedSpan(m)[0] : 'verses ' + learnedSpan(m).join('–')}`)
            : h('a', { class: 'btn', href: '#surah-' + m.n, onclick: open(m.n, 'listen') }, 'Listen to it')),
        offlineLine(m)];
    }
    /* "about 3 verses a week · done around 3 Jan": once you have learned verses on two days or more */
    function paceText(m) {
      const p = Q.store.qPace(m.n, m.verses);
      if (!p) return '';
      const w = Math.round(p.perWeek);
      const rate = w >= 1 ? `about ${w} ${w === 1 ? 'verse' : 'verses'} a week` : `about one verse every ${Math.round(7 / p.perWeek)} days`;
      return `${rate} · at this pace, done around ${Q.fmtDate(p.finish, p.finish.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }
    /* the surah you are memorizing, on the phone for when there is no signal: one tap, or a tick once it is */
    function offlineLine(m) {
      if (!Q.offline || !window.caches) return null;
      return h('div', { class: 'offline-line' }, Q.offlineControl(m.n, Q.store.qPrefs().reciter, { btnClass: 'btn ghost sm', label: '⤓ Keep offline' }));
    }
    /* the verses of a surah you have learned so far, to listen to them again */
    const learnedSpan = m => Q.store.qLearnedRun(m.n, m.verses);   // the same span the surah page offers

    /* nothing in progress: the next surah on the path, and for a first visit, how it works */
    function startHero(m, knownN, index) {
      if (!m) return [h('div', { class: 'eyebrow' }, 'Mā shāʾ Allāh'), h('h2', null, 'You know every surah you marked'), h('a', { class: 'btn primary lg', href: '#surahs' }, 'Choose a surah')];
      const info = Q.SURAH_INFO[m.n] || {};
      const fresh = !knownN && !Object.keys(st.quran.v).length;
      return [
        h('div', { class: 'eyebrow' }, fresh ? 'Start here' : 'Up next'),
        h('div', { class: 'hero-title' }, h('h2', null, m.name), h('span', { class: 'ar sname' }, m.ar)),
        h('p', { class: 'muted' }, `${Q.quran.metaName(m)} · ${m.verses} verses`, info.about ? ' · ' + info.about : ''),
        info.why ? h('p', { class: 'sugg-why' }, info.why) : null,
        h('div', { class: 'row' },
          h('a', { class: 'btn primary lg', href: '#surah-' + m.n, onclick: open(m.n, 'learn') }, 'Start memorizing'),
          h('a', { class: 'btn', href: '#surah-' + m.n, onclick: open(m.n, 'listen') }, 'Listen first'),
          fresh ? h('button', { class: 'btn ghost', type: 'button', onclick: () => Q.surahLib.knownPicker(index, () => draw(index)) }, 'I already know some surahs') : null),
        fresh ? null : offlineLine(m),   // the next surah too, so it can be started with no signal
        fresh ? h('div', { class: 'hero-how' }, h('span', { class: 'eyebrow' }, 'How it works'), h('ol', { class: 'hero-steps' },
          h('li', null, h('b', null, 'Listen and repeat'), h('span', null, 'one verse at a time, after the reciter')),
          h('li', null, h('b', null, 'Say it from memory'), h('span', null, 'as the words hide, round by round')),
          h('li', null, h('b', null, 'Join it up'), h('span', null, 'to the verses before, until the surah is whole')))) : null,
        fresh ? h('p', { class: 'small muted' }, 'No Arabic needed: every word has its transliteration and meaning. Free, no account; your progress stays on this device.') : null];
    }

    const tryIndex = () => Q.quran.loadIndex().then(draw).catch(() => {
      // usually the connection: say so, and try again when it is back
      hero.replaceChildren(h('p', { class: 'empty' }, navigator.onLine ? 'Could not load the surah list. ' : 'You are offline. '),
        h('button', { class: 'btn', type: 'button', onclick: tryIndex }, 'Try again'));
      window.addEventListener('online', () => { if (alive) tryIndex(); }, { once: true });
    });
    tryIndex();
    return () => { alive = false; document.querySelectorAll('dialog.known-sheet').forEach(d => d.remove()); };
  };
  /* where you stopped reading the Quran (filled in once the surah list has loaded) */
  function readLink() {
    const a = h('a', { href: '#surah-1' }, h('b', null, 'Read the Quran'), h('span', { class: 'small muted' }, 'From Al-Fātiḥah, in the mushaf view or word by word'));
    let at = null;
    a.addEventListener('click', () => { Q.store.qSetLast({ n: at ? at.n : 1, tab: 'listen' }); if (at) Q.readAt = { n: at.n, v: at.v }; });
    const fill = () => {
      const read = Q.store.state.quran.read;
      const meta = read && Q.quran.meta(read.n);
      if (!meta) return;
      at = read;
      a.href = '#surah-' + read.n;
      a.replaceChildren(h('b', null, 'Continue reading'), h('span', { class: 'small muted' }, `${meta.name}, verse ${read.v}`));
    };
    fill();
    if (!Q.quran.index) Q.quran.loadIndex().then(fill).catch(() => {});
    return a;
  }
  /* Your Iqra book and page, once you have used the Iqra pages (or noted a page in Setup) */
  function iqraLink() {
    const st = Q.store.state;
    const b = st.settings.iqraBook;
    const p = parseInt(st.settings.iqraPage, 10) || 0;
    if (!b || !Q.iqra || (!p && !((st.iqra || {}).log || []).length)) return null;
    const ls = Q.iqra.lesson(b, p || 1);
    return {
      go: () => { Q.store.setPractice('mode', 'i-read'); },
      text: h('div', { class: 'stack', style: { gap: '2px' } },
        h('b', null, `Iqra ${ls.book} · page ${ls.page}`), h('span', { class: 'small muted' }, `${ls.title}. Where your teacher left you`),
        Q.store.fixList().length ? h('a', { class: 'small', href: '#practice', onclick: () => { Q.openFix = true; Q.store.setPractice('mode', 'w-read'); } }, `${Q.store.fixList().length} ${Q.store.fixList().length === 1 ? 'word' : 'words'} to fix →`) : null),
    };
  }
})(window.Q = window.Q || {});
