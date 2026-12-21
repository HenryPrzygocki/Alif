/* Alif — small helpers shared by every view. */
(function (Q) {
  'use strict';

  /* h('div', {class:'x', onclick: fn}, child, 'text', [more]) → element */
  Q.h = function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'html') el.innerHTML = v;
        else if (k in el && typeof v !== 'string') el[k] = v;
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    // a key hint inside a button ("Space") is for sighted keyboard users, not part of the button's name
    if (tag === 'kbd' && !(attrs && /\bkey\b/.test(attrs.class || ''))) el.setAttribute('aria-hidden', 'true');
    appendKids(el, kids);
    return el;
  };
  function appendKids(el, kids) {
    for (const k of kids) {
      if (k == null || k === false) continue;
      if (Array.isArray(k)) appendKids(el, k);
      else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
  }

  /* append()/replaceChildren() turn null into the text "null". Views often pass
     `cond ? h(...) : null`, so drop empty values instead of printing them. */
  ['append', 'prepend', 'replaceChildren'].forEach(fn => {
    const orig = Element.prototype[fn];
    Element.prototype[fn] = function (...kids) { return orig.apply(this, kids.filter(k => k != null && k !== false)); };
  });

  /* SVG element builder */
  Q.s = function s(tag, attrs, ...kids) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    appendKids(el, kids);
    return el;
  };

  Q.$ = (sel, root = document) => root.querySelector(sel);

  /* Randomness */
  Q.pick = arr => arr[Math.floor(Math.random() * arr.length)];
  Q.shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  Q.weightedPick = (items, weightOf) => {
    let total = 0;
    const ws = items.map(it => { const w = Math.max(0.0001, weightOf(it)); total += w; return w; });
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  };

  /* Dates: everything is keyed by the learner's local calendar day. */
  Q.dayKey = (d = new Date()) => {
    const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };
  Q.parseDay = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  Q.addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
  Q.daysBetween = (a, b) => Math.round((Q.parseDay(Q.dayKey(b)) - Q.parseDay(Q.dayKey(a))) / 86400000);

  /* Formatting */
  Q.pct = (x) => (x == null || isNaN(x)) ? '–' : Math.round(x * 100) + '%';
  Q.fmtInt = n => Number(n || 0).toLocaleString();
  Q.fmtDuration = ms => {
    const min = Math.round((ms || 0) / 60000);
    if (min < 60) return min + ' min';
    const h = Math.floor(min / 60), m = min % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
  };
  Q.fmtDate = (d, opts = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) =>
    d.toLocaleDateString(undefined, opts);
  Q.toArabicDigits = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

  /* Safe localStorage */
  // "Tap" on phones, "Click" with a mouse
  Q.touch = !!(window.matchMedia && matchMedia('(hover: none)').matches);
  // an iPhone or iPad in a Safari tab, not the app added to the Home Screen: Safari clears what a site saved after
  // 7 days without a visit (Home Screen apps keep it)
  /* ask the browser not to clear this site's storage when space runs low (progress, kept recitations); once granted, not again */
  Q.keepStorage = () => {
    const ps = navigator.storage;
    if (!ps || !ps.persist || !ps.persisted) return Promise.resolve(false);
    return ps.persisted().then(yes => yes || ps.persist()).catch(() => false);
  };
  Q.iosTab = () => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const home = navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    return ios && !home;
  };
  /* Chrome (Android, Linux, desktop) offers to install the site as an app: full screen, its own icon, and its storage
     kept for good. Its offer is kept for Learn's Install button (Q.install), which comes back as 'alif-installable' */
  Q.installOffer = null;
  Q.persisted = null;   // the browser keeps this site's storage for good (null: not known yet)
  try { navigator.storage.persisted().then(v => { Q.persisted = v; }, () => {}); } catch (e) { /* not in this browser */ }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); Q.installOffer = e; window.dispatchEvent(new Event('alif-installable')); });
  window.addEventListener('appinstalled', () => { Q.installOffer = null; Q.keepStorage().then(v => { Q.persisted = v; }); window.dispatchEvent(new Event('alif-installable')); });
  Q.install = async () => {
    const e = Q.installOffer;
    if (!e) return false;
    Q.installOffer = null;   // an offer can be shown once
    try { e.prompt(); const c = await e.userChoice; return !!(c && c.outcome === 'accepted'); } catch (err) { return false; }
  };
  Q.tapWord = Q.touch ? 'Tap' : 'Click';
  /* Space or Enter on a control you reached with the keyboard (Tab) belongs to that control, not to a page shortcut */
  Q.keyForControl = e => {
    if (e.key !== ' ' && e.key !== 'Enter') return false;
    const t = e.target;
    if (!t || !t.closest) return false;
    const c = t.closest('button, a[href], summary, select, input, textarea, [role="button"], [contenteditable="true"]');
    if (!c) return false;
    try { return c.matches(':focus-visible'); } catch (err) { return true; }
  };
  Q.storage = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    /* Your progress shares the browser's small storage (about 5 MB) with cached recitation timings,
       which can be fetched again. When something does not fit, the oldest timings make room;
       the timings together are kept under CACHE_BUDGET so they never crowd out your progress. */
    set(key, value) {
      const text = JSON.stringify(value);
      for (let tries = 0; tries < 60; tries++) {
        try {
          localStorage.setItem(key, text);
          if (CACHE.test(key)) trimCache(key);
          return true;
        } catch (e) {
          if (!dropOldestCache(key)) return false;
        }
      }
      return false;
    },
    remove(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } },
  };
  const CACHE = /^huruf\.(qt|ch)\d+\./, CACHE_BUDGET = 1500000;   // characters
  function cacheKeys(except) {
    const out = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && CACHE.test(k) && k !== except) {
          const v = localStorage.getItem(k) || '';
          const m = v.match(/^\{"t":(\d+)/);   // stored as { t, d }: t is when it was fetched
          out.push({ k, t: m ? Number(m[1]) : 0, n: v.length });
        }
      }
    } catch (e) { /* storage unavailable */ }
    return out.sort((a, b) => a.t - b.t);
  }
  function dropOldestCache(except) {
    const all = cacheKeys(except);
    if (!all.length) return false;
    Q.storage.remove(all[0].k);
    return true;
  }
  function trimCache(keep) {
    const all = cacheKeys(keep);
    let total = all.reduce((a, x) => a + x.n, 0);
    try { total += (localStorage.getItem(keep) || '').length; } catch (e) { /* */ }
    for (const x of all) { if (total <= CACHE_BUDGET) break; Q.storage.remove(x.k); total -= x.n; }
  }
  // timings cached by older versions of the site, in a format no longer read
  try { Object.keys(localStorage).filter(k => /^huruf\.(ch1|ch2|qt)\./.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { /* */ }

  /* Toast */
  /* Text size: one factor for Arabic, one for transliteration, as CSS variables on the page */
  Q.TEXT_SIZES = [0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2];
  Q.applyTextSize = function () {
    const p = Q.store && Q.store.qPrefs ? Q.store.qPrefs() : {};
    document.documentElement.style.setProperty('--ar-k', p.arK || 1);
    document.documentElement.style.setProperty('--tr-k', p.trK || 1);
  };
  /* − size + for Arabic and transliteration. opts.translit=false leaves the second one out */
  Q.sizeTools = function (opts = {}) {
    const box = Q.h('div', { class: 'size-tools' });
    const one = (key, label, what) => {
      const val = Q.h('span', { class: 'st-val' });
      const cur = () => { const k = Q.store.qPrefs()[key] || 1; let i = Q.TEXT_SIZES.findIndex(x => Math.abs(x - k) < 0.01); return i < 0 ? 2 : i; };
      const minus = Q.h('button', { type: 'button', 'aria-label': `Smaller ${what}` }, '−');
      const plus = Q.h('button', { type: 'button', 'aria-label': `Larger ${what}` }, '+');
      const draw = () => { const i = cur(); val.textContent = Math.round(Q.TEXT_SIZES[i] * 100) + '%'; minus.disabled = i === 0; plus.disabled = i === Q.TEXT_SIZES.length - 1; };
      const step = d => {
        const i = Math.min(Q.TEXT_SIZES.length - 1, Math.max(0, cur() + d));
        Q.store.setQPref(key, Q.TEXT_SIZES[i]); Q.applyTextSize(); draw(); if (opts.onChange) opts.onChange();
        // phones hide the percentage beside the buttons: say it briefly
        if (getComputedStyle(val).display === 'none') Q.toast(`${what[0].toUpperCase() + what.slice(1)} ${Math.round(Q.TEXT_SIZES[i] * 100)}%`);
      };
      minus.onclick = () => step(-1); plus.onclick = () => step(1);
      draw();
      return Q.h('div', { class: 'stepper', role: 'group', 'aria-label': `${what} size` }, Q.h('span', { class: 'st-label' }, label), minus, val, plus);
    };
    box.append(one('arK', Q.h('span', null, Q.h('span', { class: 'lbl-long' }, 'Arabic '), Q.h('span', { class: 'ar' }, 'ع')), 'Arabic text'));
    if (opts.translit !== false) box.append(one('trK', Q.h('span', null, Q.h('span', { class: 'lbl-long' }, 'Transliteration'), Q.h('span', { class: 'lbl-short' }, 'abc')), 'transliteration'));
    return box;
  };

  /* a short message; action = { label, fn } adds a button (e.g. Undo) and keeps it up longer */
  /* Keep the screen on (phones lock after 30 s untouched, mid-verse). Q.keepAwake(true / false) */
  let wakeLock = null, wantAwake = false;
  async function lockNow() {
    if (!wantAwake || wakeLock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); if (!wantAwake) Q.keepAwake(false); } catch (e) { wakeLock = null; }
  }
  Q.keepAwake = function (on) {
    wantAwake = !!on;
    if (on) lockNow();
    else if (wakeLock) { const w = wakeLock; wakeLock = null; w.release().catch(() => {}); }
  };
  document.addEventListener('visibilitychange', lockNow);   // the lock is dropped when the tab is hidden; take it back on return

  Q.toast = function (msg, action) {
    let t = Q.$('#toast');
    if (!t) { t = Q.h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
    const hide = () => t.classList.remove('show');
    // Undo tapped on another page than the one it came from: redraw the page on screen, so it shows the undone state
    const at = location.hash;
    t.replaceChildren(Q.h('span', null, msg), action ? Q.h('button', { type: 'button', class: 'toast-btn', onclick: () => { hide(); action.fn(); if (location.hash !== at && Q.render) Q.render(); } }, action.label) : null);
    t.classList.toggle('has-action', !!action);
    t.classList.add('show');
    clearTimeout(Q.toast._t);
    // long enough to read: about 14 letters a second, 2.2 s at least, 7 s with a button or for the longest
    Q.toast._t = setTimeout(hide, action ? 7000 : Math.min(7000, Math.max(2200, (typeof msg === 'string' ? msg.length : 0) * 70)));
  };

  /* Send something to the teacher (WhatsApp, Mail… from the share sheet): the recording as an audio file with the
     text when the device can share files (Android); where it can't (Chrome or Firefox on Linux), the recording is
     saved as a file and the text copied, to attach and paste yourself; with no recording, the text shared or copied.
     name: the file name without its end */
  Q.sendToTeacher = async function (text, blob, name) {
    const copy = async () => { try { await navigator.clipboard.writeText(text); return true; } catch (err) { return false; } };
    if (blob) {
      const type = blob.type || 'audio/webm';
      const ext = /mp4|aac|m4a/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : /mpeg/.test(type) ? 'mp3' : 'webm';
      const fname = `${name || 'recitation'}.${ext}`;
      const file = typeof File === 'function' ? new File([blob], fname, { type }) : null;
      if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], text }); return; } catch (err) { if (err && err.name === 'AbortError') return; }
      }
      const a = Q.h('a', { href: URL.createObjectURL(blob), download: fname });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      Q.toast((await copy()) ? `Saved ${fname} and copied the message: send both to your teacher` : `Saved ${fname}: send it to your teacher`);
      return;
    }
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (err) { if (err && err.name === 'AbortError') return; }
    if (await copy()) Q.toast('Copied: paste it to your teacher'); else Q.toast(text);
  };
  /* a surah's name for a file: "Al-Ikhlas" → "al-ikhlas" */
  Q.slug = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  /* Save a backup of the progress: on a phone the share sheet (Save to Files, WhatsApp…), the date only once the
     file went somewhere (cancelled, nothing is recorded); elsewhere a download. Resolves true when saved. */
  Q.saveBackup = async function () {
    const name = `alif-backup-${Q.dayKey()}.json`;
    const blob = new Blob([Q.store.exportJSON()], { type: 'application/json' });
    const file = typeof File === 'function' ? new File([blob], name, { type: 'application/json' }) : null;
    if (Q.touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Alif backup' }); Q.store.markBackup(); return true; }
      catch (err) { if (!err || err.name !== 'AbortError') Q.toast('Could not share the backup.'); return false; }
    }
    const a = Q.h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    Q.store.markBackup();
    return true;
  };

  /* Copy to clipboard, with a select-text fallback */
  Q.copy = async function (text, fallbackEl) {
    try { await navigator.clipboard.writeText(text); Q.toast('Copied'); }
    catch (e) {
      if (fallbackEl) { fallbackEl.focus(); fallbackEl.select && fallbackEl.select(); }
      Q.toast('Press Ctrl+C to copy');
    }
  };

  /* Wrap Arabic runs inside English text so they use the Arabic font and read right-to-left */
  const AR = '؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿';
  const AR_RUN = new RegExp(`[${AR}]+(?:[\\s…]+[${AR}]+)*`, 'g');
  Q.mixed = function (str) {
    const out = [];
    let last = 0;
    String(str).replace(AR_RUN, (m, i) => {
      if (i > last) out.push(str.slice(last, i));
      out.push(Q.h('span', { class: 'ar inline' }, m));
      last = i + m.length;
      return m;
    });
    if (last < str.length) out.push(str.slice(last));
    return out;
  };

  /* Version stamp (tools/stamp.py): added to data URLs so updates are never stuck in the cache */
  Q.VERSION = window.APP_VERSION || '';
  // data/ carries a hash of the data itself (tools/stamp.py), so a release that changes only code fetches no data again
  // a hash for each data folder (tools/stamp.py): a data file's URL changes only when a file in its folder does
  Q.DATA_VERSION = window.DATA_VERSION || {};
  const dataVer = path => { const D = Q.DATA_VERSION; return typeof D === 'string' ? D : D[path.slice(5, Math.max(4, path.split('?')[0].lastIndexOf('/')))]; };
  // and the files loaded later (the other pages, the keep-alive sound) a hash of their own: fetched again only when changed
  Q.FILE_VERSION = window.FILE_VERSION || {};
  Q.asset = path => { const v = path.startsWith('data/') ? dataVer(path) || Q.VERSION : Q.FILE_VERSION[path] || Q.VERSION; return path + (v ? (path.includes('?') ? '&' : '?') + 'v=' + v : ''); };

  /* Arabic font helpers */
  Q.arabicFontCss = id => (Q.FONT[id] || Q.FONT.hafs).css;
  // for Quran text: the mushaf as printed (Uthmani leaves the dots off a final yaa)
  Q.quranFontCss = id => { const f = Q.FONT[id] || Q.FONT.hafs; return f.quran || f.css; };
})(window.Q = window.Q || {});
