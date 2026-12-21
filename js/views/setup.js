/* Alif — Setup: your Iqra book, Ramadan date, goal, font, theme, and backups. */
(function (Q) {
  'use strict';
  const { h } = Q;
  Q.views = Q.views || {};

  Q.views.setup = function (root) {
    const st = Q.store.state;
    const set = Q.store.state.settings;
    const auto = (() => { const keep = set.ramadan; set.ramadan = ''; const r = Q.ramadan(); set.ramadan = keep; return r; })();
    const customLive = !!set.ramadan && Q.ramadan().source === 'custom';   // a date you set, still ahead or under way

    const field = (label, id, control, help) => h('div', { class: 'field' },
      h('label', { for: id }, label), control, help ? h('p', { class: 'small muted' }, help) : null);

    /* learning */
    // the page box allows as many pages as the chosen book has
    const pagesOf = () => { const b = Q.IQRA_BOOKS[Q.store.state.settings.iqraBook]; if (b) { page.max = b.pages; if (Number(page.value) > b.pages) { page.value = b.pages; Q.store.setSetting('iqraPage', b.pages); } } };
    const book = h('select', { id: 'set-book', class: 'input', onchange: e => { Q.store.setSetting('iqraBook', Number(e.target.value)); pagesOf(); } },
      Q.IQRA_BOOKS.filter(Boolean).map(b => h('option', { value: b.n, selected: b.n === set.iqraBook }, `Iqra ${b.n} · ${b.title}`)),
      h('option', { value: 0, selected: set.iqraBook === 0 }, 'Not using Iqra (hide the Iqra path)'));
    const page = h('input', { id: 'set-page', class: 'input num', type: 'number', min: 1, max: (Q.IQRA_BOOKS[set.iqraBook] || {}).pages || 32, value: parseInt(set.iqraPage, 10) || '', placeholder: 'e.g. 14', oninput: e => Q.store.setSetting('iqraPage', parseInt(e.target.value, 10) || '') });
    const goal = h('input', { id: 'set-goal', class: 'input num', type: 'number', min: 20, max: 2000, step: 10, value: set.goal, onchange: e => { const v = Math.max(20, Math.min(2000, Number(e.target.value) || 150)); e.target.value = v; Q.store.setSetting('goal', v); } });
    const ram = h('input', { id: 'set-ramadan', class: 'input', type: 'date', value: customLive ? set.ramadan : Q.dayKey(auto.fast), onchange: e => {
      // the calendar's own date typed back in is not an override
      const v = e.target.value === Q.dayKey(auto.fast) ? '' : e.target.value;
      Q.store.setSetting('ramadan', v); Q.toast(v ? 'Ramadan date saved' : 'Using the calendar date');
    } });

    const remind = h('div', { class: 'seg', role: 'group', 'aria-label': 'Revision reminders' }, [[true, 'On'], [false, 'Off']].map(([v, label]) =>
      h('button', { type: 'button', 'aria-pressed': String(Q.store.remindOn() === v), onclick: e => {
        Q.store.setQPref('remind', v);
        remind.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      } }, label)));

    const countdown = h('div', { class: 'seg', role: 'group', 'aria-label': 'Ramadan countdown' }, [[true, 'Show'], [false, 'Hide']].map(([v, label]) =>
      h('button', { type: 'button', 'aria-pressed': String((set.countdown !== false) === v), onclick: e => {
        Q.store.setSetting('countdown', v);
        countdown.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      } }, label)));

    /* look */
    const fontPreview = h('div', { class: 'frame', style: { padding: '8px 18px', textAlign: 'center' } });
    const renderPreview = () => {
      fontPreview.replaceChildren(h('span', { class: 'ar', style: { fontSize: '40px', lineHeight: '1.9', fontFamily: Q.quranFontCss(set.font) } }, 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'));
    };
    const font = h('select', { id: 'set-font', class: 'input', onchange: e => { Q.store.setSetting('font', e.target.value); renderPreview(); } },
      Q.FONTS.map(f => h('option', { value: f.id, selected: f.id === set.font }, f.label)));
    const theme = h('div', { class: 'seg', role: 'group', 'aria-label': 'Theme' }, ['system', 'light', 'dark'].map(t =>
      h('button', { type: 'button', 'aria-pressed': String(set.theme === t), onclick: e => {
        Q.store.setSetting('theme', t);
        theme.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      } }, t[0].toUpperCase() + t.slice(1))));

    /* data */
    /* restore: put the backup together with what is here (from another device: nothing lost on either side), or
       let it replace what is here; either way Undo brings back how it was */
    const restoreBox = h('div', { class: 'restore-box stack', hidden: true });
    const fileIn = h('input', { id: 'set-import', type: 'file', accept: 'application/json,.json', hidden: true, onchange: async e => {
      const f = e.target.files[0];
      if (!f) return;
      e.target.value = '';   // the same file can be picked again
      try {
        const text = await f.text();
        const got = Q.store.peekJSON(text), now = Q.store.peekJSON(Q.store.exportJSON());
        const pl = (k, one, many) => `${k} ${k === 1 ? one : many}`;
        // saved verses and marked words too, when either side has some: Replace would take them (review 133)
        const mine = (got.saved || now.saved || got.marked || now.marked);
        const say = x => `${pl(x.verses, 'verse', 'verses')} learned, ${pl(x.surahs, 'surah', 'surahs')} marked memorized, ${pl(x.days, 'day', 'days')} of practice${x.last ? ' (last on ' + Q.fmtDate(Q.parseDay(x.last), { day: 'numeric', month: 'short', year: 'numeric' }) + ')' : ''}` +
          (mine ? `, ${pl(x.saved, 'saved verse', 'saved verses')}${x.notes ? ` (${pl(x.notes, 'with a note', 'with notes')})` : ''}, ${pl(x.marked, 'word', 'words')} marked` : '');
        const run = (fn, done) => () => {
          const before = Q.store.exportJSON();
          try { fn(text); } catch (err) { Q.toast(err.message || 'Could not read that file'); return; }
          Q.go('setup');
          Q.toast(done, { label: 'Undo', fn: () => { Q.store.importJSON(before); Q.go('setup'); Q.toast('Back as it was'); } });
        };
        restoreBox.hidden = false;
        restoreBox.replaceChildren(
          h('p', { class: 'small' }, h('b', null, 'In the backup: '), say(got) + '.'),
          h('p', { class: 'small' }, h('b', null, 'On this device now: '), say(now) + '.'),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary', type: 'button', onclick: run(t => Q.store.combineJSON(t), 'Backup combined with this device') }, 'Combine both'),
            h('button', { class: 'btn', type: 'button', onclick: run(t => Q.store.importJSON(t), 'Backup restored') }, 'Replace with the backup'),
            h('button', { class: 'btn ghost', type: 'button', onclick: () => { restoreBox.hidden = true; } }, 'Cancel')),
          h('p', { class: 'small muted' }, 'Combine keeps what you did on both devices; your settings stay as on this one.'));
        restoreBox.scrollIntoView({ block: 'nearest' });
      } catch (err) { Q.toast(err.message || 'Could not read that file'); }
    } });
    let armed = false;
    const resetBtn = h('button', { class: 'btn danger', type: 'button', onclick: () => {
      if (!armed) { armed = true; resetBtn.textContent = (matchMedia('(hover: none)').matches ? 'Tap' : 'Click') + ' again to erase everything'; setTimeout(() => { armed = false; resetBtn.textContent = 'Reset all progress'; }, 4000); return; }
      const before = Q.store.exportJSON();
      Q.store.reset(); Q.go('setup');
      Q.toast('Progress erased', { label: 'Undo', fn: () => { Q.store.importJSON(before); Q.go('setup'); Q.toast('Back as it was'); } });
    } }, 'Reset all progress');

    /* a daily reminder: the site cannot send notifications (no server), so the phone's calendar does it,
       an event every day at the time you choose, with an alert and a link back here */
    function dailyReminder() {
      const time = h('input', { type: 'time', step: 60, class: 'input', value: Q.store.qPrefs().remindAt || '07:00', 'aria-label': 'Reminder time',
        onchange: () => { if (time.value) Q.store.setQPref('remindAt', time.value); } });
      const at = () => (time.value || '07:00').split(':').map(Number);
      const pad = x => String(x).padStart(2, '0');
      const stamp = (d, hh, mm) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(hh)}${pad(mm)}00`;
      const link = location.href.split('#')[0] + '#today';
      const title = 'Alif · a few verses today', about = 'Open Alif and carry on memorizing: ' + link;
      const ics = () => {
        const [hh, mm] = at(), d = Q.addDays(new Date(), 1), end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm + 15);
        const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
        return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Alif//Daily reminder//EN', 'BEGIN:VEVENT',
          `UID:alif-daily-${Date.now()}@alif`, `DTSTAMP:${now}`, `DTSTART:${stamp(d, hh, mm)}`, `DTEND:${stamp(end, end.getHours(), end.getMinutes())}`,
          'RRULE:FREQ=DAILY', `SUMMARY:${title}`, `DESCRIPTION:${about}`, `URL:${link}`,
          'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      };
      const addIcs = () => {
        Q.store.setQPref('remindAt', time.value || '07:00');
        const a = h('a', { href: URL.createObjectURL(new Blob([ics()], { type: 'text/calendar' })), download: 'alif-daily-reminder.ics' });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      };
      const google = () => {
        const [hh, mm] = at(), d = Q.addDays(new Date(), 1), end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm + 15);
        return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title)
          + '&dates=' + stamp(d, hh, mm) + '/' + stamp(end, end.getHours(), end.getMinutes())
          + '&recur=' + encodeURIComponent('RRULE:FREQ=DAILY') + '&details=' + encodeURIComponent(about);
      };
      const gBtn = h('a', { class: 'btn', href: google(), target: '_blank', rel: 'noopener', onclick: () => Q.store.setQPref('remindAt', time.value || '07:00') }, 'Google Calendar');
      time.addEventListener('input', () => { gBtn.href = google(); });
      return h('div', { class: 'field' }, h('span', { class: 'label' }, 'Daily reminder'),
        h('div', { class: 'row' }, time, h('button', { class: 'btn', type: 'button', onclick: addIcs }, 'Add to calendar'), gBtn),
        h('p', { class: 'small muted' }, 'A daily event in your phone’s calendar, with an alert and a link back here. On iPhone, Add to calendar opens Calendar; on Android, use Google Calendar.'));
    }
    /* recitations kept for offline use: what they take, and Remove */
    function keptList() {
      const box = h('div', { class: 'stack kept-list', style: { gap: '6px' } });
      const draw = async () => {
        const items = Q.offline ? Q.offline.list() : [];
        // a download that did not finish: its files take room but belong to no kept surah
        const stray = Q.offline ? await Q.offline.strays().catch(() => ({ urls: [], bytes: 0 })) : { urls: [], bytes: 0 };
        if (!items.length && !stray.urls.length) { box.replaceChildren(); return; }
        const index = await Q.quran.loadIndex().catch(() => []);
        const name = n => (index.find(m => m.n === n) || { name: 'Surah ' + n }).name;
        const total = items.reduce((a, x) => a + x.bytes, 0) + stray.bytes;
        box.replaceChildren(
          h('h3', { class: 'small', style: { margin: '8px 0 0' } }, `Recitations kept on this phone · ${Q.mbText(total)} MB`),
          ...items.map(x => h('div', { class: 'row kept-row' },
            h('span', { class: 'small' }, `${name(x.n)} · ${(Q.RECITER[x.rid] || {}).label || x.rid} · ${Q.mbText(x.bytes)} MB`),
            h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { await Q.offline.dropOne(x.n, x.rid); Q.toast('Removed from this phone'); draw(); } }, 'Remove'))),
          stray.urls.length ? h('div', { class: 'row kept-row' },
            h('span', { class: 'small' }, `Unfinished download · ${Q.mbText(stray.bytes)} MB (Keep offline again carries on from it)`),
            h('button', { class: 'btn ghost sm', type: 'button', onclick: async () => { await Q.offline.dropStrays(); Q.toast('Removed from this phone'); draw(); } }, 'Remove')) : null);
      };
      draw();
      return box;
    }
    const exportBtn = h('button', { class: 'btn', type: 'button', onclick: async () => {
      if (await Q.saveBackup()) lastBackup.textContent = backupLine();
    } }, Q.touch ? 'Save backup' : 'Download backup');
    const backupLine = () => { const t = st.backupAt; return t ? 'Last backup: ' + Q.fmtDate(new Date(t), { day: 'numeric', month: 'short', year: 'numeric' }) : 'No backup yet.'; };
    const lastBackup = h('p', { class: 'small' }, backupLine());

    root.append(h('div', { class: 'page' },
      h('div', { class: 'page-head' }, h('div', null, h('h1', null, 'Setup'), h('p', null, 'Changes save straight away.'))),
      h('div', { class: 'grid cols-2', style: { alignItems: 'start' } },
        h('section', { class: 'card stack' },
          h('h2', null, 'Your learning'),
          field('Iqra book you are on', 'set-book', book),
          field('Page', 'set-page', page, 'The page your teacher left you on. Alphabet → Practice → Iqra book opens it.'),
          field('Daily goal', 'set-goal', goal, 'A letter read counts 1 (a row of 4 counts 4), a verse learned or revised counts 5, and a minute listening to and repeating a surah counts 15. 150 is about 10 minutes.'),
          h('div', { class: 'field' }, h('span', { class: 'label' }, 'Ramadan countdown'), countdown,
            h('p', { class: 'small muted' }, 'Days until Ramadan, at the top of the page and in the menu.')),
          dailyReminder(),
          h('div', { class: 'field' }, h('span', { class: 'label' }, 'Revision reminders'), remind,
            h('p', { class: 'small muted' }, 'Off by default: nothing tells you to revise. On: suggests surahs to recite again the next day, then after 3 days, a week, 2 weeks, a month and 2 months.')),
          field('First day of fasting (optional)', 'set-ramadan', ram,
            customLive
              ? `You set this date. By the calendar, the first fast is ${Q.fmtDate(auto.fast, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}; clear the field to use that.`
              : `Filled in from the Umm al-Qura calendar: Ramadan begins at sunset on ${Q.fmtDate(auto.night, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} and the first fast is ${Q.fmtDate(auto.fast, { weekday: 'long', month: 'long', day: 'numeric' })}. Only change this if your mosque announces a different day.`)),
        h('section', { class: 'card stack' },
          h('h2', null, 'Look'),
          h('div', { class: 'field' }, h('span', { class: 'label' }, 'Text size'), Q.sizeTools(),
            h('div', { class: 'size-preview', 'aria-hidden': 'true' }, h('span', { class: 'qw-ar ar' }, 'بِسۡمِ ٱللَّهِ'), h('span', { class: 'qw-tr' }, Q.SCHEME === 'pt' ? 'bismi lláhi' : 'bismi llāhi')),
            h('p', { class: 'small muted' }, 'For every surah, in both layouts, and the Iqra pages. Also on each surah page, above the verses.')),
          h('div', { class: 'field' }, h('span', { class: 'label' }, 'Transliteration'), Q.schemeSwitch(),
            h('p', { class: 'small muted' }, 'Português writes the sounds the way you would read them in Portuguese, Iqra style: short fatḥa is a on light letters (sa, cha) and o on heavy ones (ṣo, ḍo, rho); an accent always means a long vowel (bá), as on the Iqra pages. Read s always as in “sapo” (never z), r always tapped, as in “caro”, and h always breathed out (lahá, not “laá”). A dot under a letter (ḥ ṣ ḍ ṭ ḍh) marks the throat or heavy letter; the alphabet pages show each one. It also gives you letter names and tips in Portuguese.')),
          field('Arabic font for practice', 'set-font', font, 'Uthmani matches the Madani mushaf, the most common print worldwide and the default on Quran.com.'),
          fontPreview,
          h('div', { class: 'field' }, h('span', { class: 'label' }, 'Theme'), theme))),
      h('section', { class: 'card stack' },
        h('h2', null, 'Your data'),
        h('p', { class: 'small', style: { color: 'var(--ink-2)', maxWidth: '70ch' } },
          'Your progress lives only in this browser on this device. Download a backup now and then, and use it to move your progress to another device or browser. Your own recordings and the recitations kept offline stay on this device; they are not in the backup.'),
        h('div', { class: 'row' }, exportBtn, h('button', { class: 'btn', type: 'button', onclick: () => fileIn.click() }, 'Restore from backup'), fileIn, resetBtn),
        restoreBox,
        lastBackup,
        keptList(),
        h('p', { class: 'small muted' }, (() => { const v = Q.store.qTotals().learned, d = Object.values(st.days).filter(Q.store.dayActive).length, n = Q.store.totals().n; return `Saved here: ${v} ${v === 1 ? 'verse' : 'verses'} you know, ${d} ${d === 1 ? 'day' : 'days'} of practice, ${Q.fmtInt(n)} letters read.`; })())),
      h('p', { class: 'small muted' }, 'Version ' + (Q.VERSION ? Q.VERSION.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2}).*/, '$1-$2-$3 $4:$5 UTC') : 'local'),
        matchMedia('(hover: none)').matches ? '. If something looks out of date, close the tab and open the site again.' : '. If something looks out of date, press Ctrl+Shift+R (Cmd+Shift+R on a Mac) to reload everything.')));
    renderPreview();
  };
})(window.Q = window.Q || {});
