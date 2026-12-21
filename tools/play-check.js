#!/usr/bin/env node
/* The checks that need a browser: run before releasing a change to the player, Keep offline, saved progress or the Quran page.
     node tools/play-check.js
   Needs Playwright with its Chromium (npm i -g playwright && npx playwright install chromium), and a connection
   for the recitations. It serves this folder itself and opens the app as an Android phone (Pixel 7), as the owner uses it.
   Each case prints its own line: ok or FAIL, what it tried and what it saw, and in brackets what it should be; the
   comment above each case says why it is there (which review, or which of the owner's words). The cases are not listed
   here or in README, so that no list falls behind them (review 138).
   Takes 5 to 8 minutes. Prints ok / FAIL for each and exits 1 if any failed. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
let chromium, devices;
try { ({ chromium, devices } = require('playwright')); } catch (e) { console.error('Needs Playwright: npm i -g playwright && npx playwright install chromium'); process.exit(2); }

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
function serve(handler) { return new Promise(res => { const s = http.createServer(handler).listen(0, '127.0.0.1', () => res(s)); }); }
const site = (q, s) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (err, buf) => {
    if (err) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); s.end(buf);
  });
};

let failed = 0;
const report = (ok, what, detail) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`); };
const r2 = x => Math.round(x * 100) / 100;
const AFASY_113_END = 22.67;   // where ʿAfāsī's last word ends in his recording of Al-Falaq (murattal/113.mp3)

/* where a verse played alone starts and stops in its recording, at double speed */
async function playAlone(p, n, v, opts = {}) {
  return p.evaluate(async ([n, v, opts]) => {
    Q.audio.setRate(2);
    let first = null, last = 0, src = '';
    const iv = setInterval(() => { const a = Q.audio.el; if (a && a.src && !a.paused) { if (first === null) first = a.currentTime; last = a.currentTime; src = a.src; } }, 5);
    try { await Q.audio.verse(n, v, 'afasy', null, opts); } catch (e) { clearInterval(iv); return { error: e.message }; }
    clearInterval(iv);
    return { start: first, stop: last, src };
  }, [n, v, opts]);
}

(async () => {
  const app = await serve(site), base = `http://127.0.0.1:${app.address().port}/`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const phone = () => browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });

  // 1. progress saved by earlier versions: everything still there, and every page opens without an error
  console.log('Progress saved by earlier versions');
  {
    const saves = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'old-saves.json'), 'utf8'));
    for (const [version, saved] of Object.entries(saves)) {
      const ctx = await phone();
      await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); sessionStorage.setItem('seeded', 1); } }, saved);
      const p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await p.goto(base); await p.waitForFunction(() => window.Q && Q.store);
      for (const r of ['#today', '#practice', '#progress', '#surahs', '#surah-112', '#surah-1', '#letters', '#setup']) { await p.evaluate(h => { location.hash = h; }, r); await p.waitForTimeout(400); }
      const old = JSON.parse(saved['huruf.v1']);
      const now = await p.evaluate(() => { const s = Q.store.state; return { letters: Object.keys(s.letters || {}).length, days: Object.keys(s.days || {}).length, verses: Object.keys((s.quran || {}).v || {}).length, list: ((s.quran || {}).list || []).slice().sort() }; });
      const was = { letters: Object.keys(old.letters || {}).length, days: Object.keys(old.days || {}).length, verses: Object.values((old.quran || {}).v || {}).filter(r => !(old.quran || {}).memV1 || r.mem || r.s >= 3).length, list: ((old.quran || {}).list || []).slice().sort() };   // the verses learned (a verse only tried in a test, Nov 7 – Dec 13, was not)
      const kept = now.letters === was.letters && now.days === was.days && now.verses === was.verses && was.list.every(n => now.list.includes(n));
      report(kept && !errs.length, `saved by ${version}`, errs.length ? errs[0] : kept ? '' : `was ${JSON.stringify(was)}, now ${JSON.stringify(now)}`);
      await ctx.close();
    }
  }

  // 2. a kept surah, with no connection
  console.log('Keep offline');
  {
    const ctx = await phone(), p = await ctx.newPage();
    await p.goto(base + '#surah-113'); await p.waitForFunction(() => window.Q && Q.offline);
    const kept = await p.evaluate(() => Q.quran.load(113).then(() => Q.offline.keep(113, 'afasy')).then(b => b, e => 'failed: ' + e.message));
    if (typeof kept !== 'number') report(false, 'keeping Al-Falaq', kept);
    else {
      await ctx.setOffline(true);
      const r = await playAlone(p, 113, 2);
      report(!r.error && /^blob:/.test(r.src) && r.stop - r.start > 3.4 && r.stop - r.start < 3.8, `113:2 with no connection plays ${r.error || r2(r.stop - r.start) + ' s from the kept copy'}`, 'should play its 3.6 s from a kept copy');
      await p.evaluate(() => Q.offline.drop(113, 'afasy'));
    }
    // a copy kept the way it no longer is (Al-Infiṭār kept before Dec 19: cuts of his whole recording, by verse times
    // found off): opened online, it is kept again by itself, and with no connection a verse then plays his own file
    await ctx.setOffline(false);
    await p.evaluate(async () => {
      const old = 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/82.mp3', verses = {};
      for (let v = 1; v <= 19; v++) verses[v] = { src: old, start: v * 4, end: v * 4 + 4 };
      await (await caches.open('alif-audio')).put(new URL('offline/afasy/82.json', location.href).href, new Response(JSON.stringify({ n: 82, rid: 'afasy', at: 1, verses, ch: { url: old }, urls: [old] })));
      await (await caches.open('alif-audio')).put(old, new Response(new Blob([new Uint8Array(1000)]), { headers: { 'Content-Type': 'audio/mpeg' } }));
      Q.storage.set('alif.offline', { 'afasy:82': { at: 1, bytes: 1000 } });
      Q.store.setQPref('reciter', 'afasy');
    });
    await p.goto('about:blank'); await p.goto(base + '#surah-82');
    await p.waitForFunction(() => window.Q && Q.offline && /Kept on this device/.test((document.querySelector('.offline-control') || {}).textContent || '') && Q.offline.list()[0] && Q.offline.list()[0].at > 1, null, { timeout: 60000 }).catch(() => {});
    const re = await p.evaluate(async () => ({ kept: Q.offline.list().map(k => k.rid + ':' + k.n + (k.at > 1 ? ' again' : '')), strays: (await Q.offline.strays()).urls.length }));
    await ctx.setOffline(true);
    const own = await playAlone(p, 82, 3);
    report(re.kept.join() === 'afasy:82 again' && !re.strays && !own.error && /^blob:/.test(own.src) && own.start < 0.1, `82 kept before Dec 19, opened online: ${re.kept.join() === 'afasy:82' ? 'still the old copy' : re.kept.join() + ', ' + re.strays + ' files left over'}; then with no connection 82:3 plays ${own.error || (/^blob:/.test(own.src) ? 'from the phone' : own.src) + ' from ' + r2(own.start) + ' s'}`, 'should be kept again by itself, the old recording gone, and play his own verse file');
    await ctx.setOffline(false);
    await p.evaluate(() => Q.offline.drop(82, 'afasy'));
    await ctx.close();
  }

  // 3. a download cut halfway: a stand-in host sends three quarters of a file, then nothing
  console.log('A download the connection cuts');
  {
    const body = crypto.randomBytes(6 << 20), asked = [];
    let gets = 0;
    const host = await serve((q, s) => {
      const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Range', 'Access-Control-Expose-Headers': 'Content-Length, Content-Range', 'Content-Type': 'audio/mpeg' };
      if (q.method === 'OPTIONS') { s.writeHead(204, h); return s.end(); }
      if (q.method === 'HEAD') { s.writeHead(200, Object.assign(h, { 'Content-Length': body.length })); return s.end(); }
      asked.push(q.headers.range || 'all');
      const m = /bytes=(\d+)-/.exec(q.headers.range || '');
      if (m) { const a = +m[1]; s.writeHead(206, Object.assign(h, { 'Content-Length': body.length - a, 'Content-Range': `bytes ${a}-${body.length - 1}/${body.length}` })); return s.end(body.subarray(a)); }
      s.writeHead(200, Object.assign(h, { 'Content-Length': body.length }));
      if (gets++ === 0) { s.write(body.subarray(0, body.length * 3 / 4)); return; }   // and then nothing: a stalled connection
      s.end(body);
    });
    const ctx = await phone();
    await ctx.addInitScript(u => { const f = window.fetch; window.fetch = function (x, o) { if (typeof x === 'string' && /\/67\.mp3$/.test(x)) x = u; return f.call(this, x, o); }; }, `http://127.0.0.1:${host.address().port}/67.mp3`);
    const p = await ctx.newPage();
    await p.goto(base + '#surah-67'); await p.waitForFunction(() => window.Q && Q.offline);
    const kept = await p.evaluate(() => Q.quran.load(67).then(() => Q.offline.keep(67, 'afasy')).then(b => b, e => 'failed: ' + e.message));
    const got = await p.evaluate(async () => {
      const c = await caches.open((await caches.keys()).find(k => /audio/i.test(k)));
      const keys = (await c.keys()).map(r => r.url), file = keys.find(u => /\/67\.mp3$/.test(u));
      const hash = file ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', await (await c.match(file)).arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('') : null;
      return { hash, pieces: keys.filter(u => /alif-piece=/.test(u)).length };
    });
    const same = got.hash === crypto.createHash('sha256').update(body).digest('hex');
    report(typeof kept === 'number' && same && !got.pieces && asked[1] === `bytes=${body.length * 3 / 4}-`,
      `cut at 4.5 of 6 MB, it ${typeof kept === 'number' ? 'carried on' : kept}`, `asked ${asked.join(', ')}; ${same ? 'same bytes' : 'different bytes'}; ${got.pieces} pieces left`);
    await p.evaluate(() => Q.offline.drop(67, 'afasy'));
    await ctx.close(); host.close();
  }

  // 4. the connection lost while verses play one after another: the verse waits for it, then plays
  //    (the owner's complaint: "when i lock the screen the audio eventually stops")
  console.log('A lost connection');
  {
    const ctx = await phone(), p = await ctx.newPage();
    await p.goto(base + '#surah-112'); await p.waitForFunction(() => window.Q && Q.audio && Q.quran);
    await p.evaluate(() => Q.quran.load(112));
    await ctx.setOffline(true);
    const alone = await p.evaluate(() => Q.audio.verse(112, 3, 'afasy').then(() => 'played', e => e.message));
    report(alone === 'audio-unavailable', `a verse played alone with no connection: ${alone}`, 'should say at once it cannot play');
    await p.evaluate(() => { Q.audio.keepAlive(true); window.__got = 'waiting'; Q.audio.verse(112, 3, 'afasy').then(() => { window.__got = 'played'; }, e => { window.__got = e.message; }); });
    await p.waitForTimeout(5000);
    const during = await p.evaluate(() => window.__got);
    await ctx.setOffline(false);
    const t0 = Date.now();
    await p.waitForFunction(() => window.__got !== 'waiting', null, { timeout: 30000 }).catch(() => {});
    const after = await p.evaluate(() => window.__got), secs = r2((Date.now() - t0) / 1000);
    report(during === 'waiting' && after === 'played', `in a run, 112:3 ${during} with no connection, then ${after} ${secs} s after it came back`, 'should wait, then play');
    await p.evaluate(() => Q.audio.keepAlive(false));
    await ctx.close();
  }

  // 5. a long verse in parts (Memorize): the first part starts and the last part ends where the whole verse does, not
  // where Quran.com's word times put the edge (they cut "al-albāb" at the end of 2:197, "afaman" at the start of 9:109)
  console.log('A long verse in parts');
  {
    const ctx = await phone(), p = await ctx.newPage();
    await p.goto(base + '#surah-2'); await p.waitForFunction(() => window.Q && Q.audio && Q.quran);
    await p.evaluate(() => Promise.all([Q.quran.load(2), Q.quran.load(9)]));
    const last = await playAlone(p, 2, 197, { part: [26, 28] }), first = await playAlone(p, 9, 109, { part: [0, 2] }), mid = await playAlone(p, 2, 255, { part: [4, 8] });
    report(!last.error && last.stop > 32.1, `2:197's last part stops at ${last.error || r2(last.stop) + ' s'}`, 'should run to the end of the verse, 32.3 s');
    report(!first.error && first.start < 0.1, `9:109's first part starts at ${first.error || r2(first.start) + ' s'}`, 'should start with the verse, at 0');
    report(!mid.error && mid.start > 3.9 && mid.start < 4.5 && mid.stop > 9.2 && mid.stop < 9.8, `2:255's words 5–9 play ${mid.error || r2(mid.start) + '–' + r2(mid.stop) + ' s'}`, 'should be about 4.2–9.5 s, as before');
    await ctx.close();
  }

  // (the owner: "it finishes the last ayah and it instantly starts", then "like 2 seconds", "still too long"; "just revert")
  // 6. the owner's last asks of the player: a short breath before a surah on repeat starts again ("still too long" at 2 s
  // waited after his recording's own quiet): about 2 s heard in all, his last word whole and about a second of his quiet
  // played; and ʿAfāsī's verse played whole, none of the verse before ("just revert")
  console.log('A surah on repeat, a verse alone');
  {
    const ctx = await phone(), p = await ctx.newPage();
    await p.goto(base + '#surah-113'); await p.waitForFunction(() => window.Q && Q.store && Q.audio);
    await p.evaluate(() => { const s = Q.store; s.setQPref('reciter', 'afasy'); s.setQPref('loop', true); s.setQPref('gap', false); s.setQPref('repeat', 1); s.setQPref('hearMeaning', false); s.setQPref('speed', 2); });
    await p.evaluate(() => { location.hash = '#surahs'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#surah-113'; }); await p.waitForTimeout(1500);
    await p.evaluate(() => {
      window.__gap = null; let stopAt = 0, ct = 0, dur = 0;
      const iv = setInterval(() => {
        const a = Q.audio.el, say = (document.querySelector('.qplayer .small.muted') || {}).textContent || '';
        if (!stopAt && a.paused && say === 'Again in a moment') { stopAt = performance.now(); ct = a.currentTime; dur = a.duration; }
        else if (stopAt && !a.paused) { window.__gap = { wait: (performance.now() - stopAt) / 1000, ct, dur }; clearInterval(iv); }
      }, 20);
    });
    await p.locator('.qplayer button.btn.primary').first().click();
    await p.waitForFunction(() => window.__gap !== null, null, { timeout: 45000 }).catch(() => {});
    const gap = await p.evaluate(() => window.__gap);
    // measured from his voice, not from afasy-tail.json (tools/tails.js), so a wrong value there fails here: his last word in
    // murattal/113.mp3 ends at 22.67 s (ffmpeg silencedetect, -30 dB; after it only his echo fading, -42 dB and down)
    const inFile = gap ? gap.ct - AFASY_113_END : 0, heard = gap ? gap.wait + inFile / 2 : 0;   // played at speed 2
    report(gap && heard > 1.7 && heard < 2.4 && inFile > 0.5 && inFile < 1.2, `113 on repeat at speed 2: ${gap == null ? 'never started again' : `stopped ${r2(inFile)} s after his last word, ${r2(gap.wait)} s waited: ${r2(heard)} s heard`} between his last word and the start again`, 'should be about 2 s, his last word whole and about a second of his quiet');
    // a build kept in odd stored data (null) must not stop the surah opening
    await p.evaluate(() => { Q.audio.stop(); localStorage.setItem('alif.built', 'null'); location.hash = '#surahs'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#surah-112'; }); await p.waitForTimeout(1500);
    const odd = await p.evaluate(() => document.querySelectorAll('.qverse').length);
    report(odd >= 4, `112 with a stored build of null: ${odd} verse rows shown`, 'should open as ever: its 4 verses (and the Bismillah)');
    // Revise: only the day's first recall moves a verse on (a missed verse asked again and got right still comes back
    // tomorrow), and a slipped word needs two right recitations on later days
    const rev = await p.evaluate(() => {
      const s = Q.store, v = k => s.qVerse(k), tomorrow = Q.dayKey(Q.addDays(new Date(), 1));
      const nextDay = k => { const r = v(k); r.last -= 86400000; if (r.slipDay) r.slipDay = Q.dayKey(Q.addDays(new Date(), -1)); };
      s.qMemorizeSurah(112, 4);
      s.qGrade('112:1', 'again'); s.qGrade('112:1', 'good');
      s.qSlip('112:2', 1, 'x'); s.qGrade('112:2', 'good'); nextDay('112:2'); s.qGrade('112:2', 'good'); const kept = !!v('112:2').slip;
      nextDay('112:2'); s.qGrade('112:2', 'good');
      // learned in Learn, then Test's "Got it" the same day: it moved on to 3 days, skipping tomorrow (review 120)
      // (on 100:1, left as it was after, as the checks below open 113 and the list of surahs you are learning)
      const list = s.state.quran.list.slice();
      s.qLearned('100:1'); s.qGrade('100:1', 'good');
      const learned = (v('100:1').due === tomorrow ? 'tomorrow' : v('100:1').due) + ', stage ' + v('100:1').s;
      delete s.state.quran.v['100:1']; s.state.quran.list = list; s.save();
      return { missedDue: v('112:1').due === tomorrow ? 'tomorrow' : v('112:1').due, kept, cleared: !v('112:2').slip, learned };
    });
    report(rev.missedDue === 'tomorrow' && rev.kept && rev.cleared && rev.learned === 'tomorrow, stage 1', `Revise: missed then got it in the same session, due ${rev.missedDue}; a slipped word after one later Got it ${rev.kept ? 'still marked' : 'cleared'}, after two ${rev.cleared ? 'cleared' : 'still marked'}; learned then Got it the same day, due ${rev.learned}`, 'should come back tomorrow, clear only after two later days right, and a verse learned today come back tomorrow');
    await p.evaluate(() => localStorage.removeItem('alif.built'));
    // "Build up": verse 1, then 1–2, then 1–3, a breath before each step, the Bismillah once
    await p.evaluate(() => { Q.audio.stop(); const s = Q.store; s.setQPref('build', true); s.setQPref('loop', false); s.setQPref('speed', 2); });
    await p.evaluate(() => { location.hash = '#surahs'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#surah-113'; }); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__said = []; window.__iv = setInterval(() => { const t = (document.querySelector('.qplayer .small.muted') || {}).textContent; if (t !== window.__said[window.__said.length - 1]) window.__said.push(t); }, 20); });
    await p.locator('.qplayer button.btn.primary').first().click();
    await p.waitForFunction(() => window.__said.includes('Verse 3 of 5 · 1–3'), null, { timeout: 45000 }).catch(() => {});
    const built = await p.evaluate(() => window.__said.filter(x => /·|Next/.test(x)));
    const want = ['Bismillah · 1', 'Verse 1 of 5 · 1', 'Next: 1–2', 'Verse 1 of 5 · 1–2', 'Verse 2 of 5 · 1–2', 'Next: 1–3', 'Verse 1 of 5 · 1–3', 'Verse 2 of 5 · 1–3', 'Verse 3 of 5 · 1–3'];
    report(want.every((x, i) => built[i] === x), `113 built up: ${built.slice(0, 9).join(' → ')}`, 'should be 1, then 1–2, then 1–3, the Bismillah once');
    // ⏭ (the lock screen's too) goes to the next step, not the next verse; paused, Play says it goes on with the step; started
    // again on the last verse with "Start again", the next time through builds again
    const btn = p.locator('.qplayer button.btn.primary').first(), said = () => p.evaluate(() => window.__said.slice());
    await p.click('[aria-label="Next verse"]');
    await p.waitForFunction(() => window.__said.includes('Verse 1 of 5 · 1–4'), null, { timeout: 20000 }).catch(() => {});
    await btn.click(); await p.waitForTimeout(300);
    const goOn = (await btn.locator('.lbl-long').textContent()).trim();
    await p.click('[aria-label="Next verse"]'); await p.waitForTimeout(200);
    const goOn5 = (await btn.locator('.lbl-long').textContent()).trim();
    await p.evaluate(() => Q.store.setQPref('loop', true));
    await btn.click();
    await p.waitForFunction(() => window.__said.includes('Verse 5 of 5 · 1–5'), null, { timeout: 30000 }).catch(() => {});
    await btn.click(); await p.waitForTimeout(300); await btn.click();   // paused on the last verse, then Play
    await p.waitForFunction(() => window.__said.includes('Verse 1 of 5 · 1 · time 2'), null, { timeout: 45000 }).catch(() => {});
    const nav = await said();
    report(nav.includes('Verse 1 of 5 · 1–4') && goOn === '▶ Go on: 1–4' && goOn5 === '▶ Go on: 1–5' && nav.includes('Verse 1 of 5 · 1 · time 2'),
      `113 built up, ⏭ then pause: ${nav.includes('Verse 1 of 5 · 1–4') ? 'on to 1–4' : 'not on to 1–4'}, "${goOn}", ⏭ "${goOn5}", paused on verse 5 and played: ${nav.includes('Verse 1 of 5 · 1 · time 2') ? 'built again the next time' : 'not built again'}`, 'should step, say what Play does, and keep building');
    await p.evaluate(() => { clearInterval(window.__iv); Q.audio.stop(); });
    // ⏭ in the breath before the next time through (the lock screen's "skip the pause"): it starts now, from verse 1
    await p.evaluate(() => { location.hash = '#surahs'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#surah-113-1-2'; }); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__said = []; window.__iv = setInterval(() => { const t = (document.querySelector('.qplayer .small.muted') || {}).textContent; if (t !== window.__said[window.__said.length - 1]) window.__said.push(t); }, 20); });
    await btn.click();
    await p.waitForFunction(() => window.__said.includes('Again in a moment'), null, { timeout: 40000 }).catch(() => {});
    await p.click('[aria-label="Next verse"]');
    await p.waitForFunction(() => window.__said.some(x => /time 2/.test(x) && /^Verse/.test(x)), null, { timeout: 20000 }).catch(() => {});
    const skip = await p.evaluate(() => { clearInterval(window.__iv); Q.audio.stop(); return window.__said.find(x => /time 2/.test(x) && /^Verse/.test(x)) || ''; });
    report(skip === 'Verse 1 of 5 · 1 · time 2', `113:1–2 built up, ⏭ in "Again in a moment": ${skip || 'never went on'}`, 'should start the next time through now, from verse 1');
    await p.evaluate(() => { const s = Q.store; s.setQPref('build', false); s.setQPref('loop', true); });
    // a stretch that stops before the surah's end (what you have learned so far): the same, though its last verse is cut
    // from the middle of the recording and ends in only his short breath (113:3's voice ends at 11.91 s, the cut at 12.14 s)
    await p.evaluate(() => { Q.audio.stop(); Q.store.setQPref('speed', 1); });
    await p.evaluate(() => { location.hash = '#surahs'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#surah-113-1-3'; }); await p.waitForTimeout(1500);
    await p.evaluate(() => {
      window.__gap = null; let at = 0, ct = 0;
      const iv = setInterval(() => {
        const a = Q.audio.el, say = (document.querySelector('.qplayer .small.muted') || {}).textContent || '';
        if (!at && a.paused && say === 'Again in a moment') { at = performance.now(); ct = a.currentTime; }
        else if (at && !a.paused) { window.__gap = { wait: (performance.now() - at) / 1000, ct }; clearInterval(iv); }
      }, 10);
    });
    await p.locator('.qplayer button.btn.primary').first().click();
    await p.waitForFunction(() => window.__gap !== null, null, { timeout: 45000 }).catch(() => {});
    const sg = await p.evaluate(() => window.__gap), sHeard = sg ? sg.wait + (sg.ct - 11.91) : 0;
    report(sg && sHeard > 1.7 && sHeard < 2.5, `113:1–3 on repeat: ${sg == null ? 'never started again' : `${r2(sg.wait)} s waited after the cut at ${r2(sg.ct)} s: ${r2(sHeard)} s heard`}`, 'should be about 2 s too');
    await p.evaluate(() => { Q.audio.stop(); Q.store.setQPref('speed', 2); });
    await p.evaluate(() => { location.hash = '#surahs'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#surah-113'; }); await p.waitForTimeout(1500);
    // "How many times: 3×" (here 2×): counted on the player, and it stops after the last time, back at verse 1
    // (the verses 1–3 opened above stay chosen, so the player says where each time ends: "· to 3")
    await p.evaluate(() => { Q.audio.stop(); Q.store.setQPref('loopTimes', 2); });
    await p.evaluate(() => { location.hash = '#surahs'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#surah-113'; }); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__said = []; window.__iv = setInterval(() => { const t = (document.querySelector('.qplayer .small.muted') || {}).textContent; if (t !== window.__said[window.__said.length - 1]) window.__said.push(t); }, 100); });
    const playBtn = p.locator('.qplayer button.btn.primary').first();
    await playBtn.click();
    // paused in the middle of the second time (a call, the headphones' button), then played on: still the second time
    await p.waitForFunction(() => window.__said.includes('Verse 3 of 5 · time 2 of 2'), null, { timeout: 45000 }).catch(() => {});
    await playBtn.click(); await p.waitForTimeout(500); await playBtn.click();
    await p.waitForFunction(() => window.__said.includes('Done: 2 times'), null, { timeout: 45000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const counted = await p.evaluate(() => { clearInterval(window.__iv); return { said: window.__said, playing: Q.audio.playing, at: (document.querySelector('.qverse.current') || {}).dataset }; });
    const times = t => counted.said.filter(x => x && x.includes(t)).length;
    report(times('Verse 1 of 5 · to 3 · time 1 of 2') === 1 && times('Verse 1 of 5 · to 3 · time 2 of 2') === 1 && times('Done: 2 times') && !times('time 3') && !counted.playing && counted.at && counted.at.verse === '1',
      `113:1–3 twice, paused once: ${times('Done: 2 times') ? `verse 1 heard as time 1 ${times('Verse 1 of 5 · to 3 · time 1 of 2')}×, as time 2 ${times('Verse 1 of 5 · to 3 · time 2 of 2')}×, then stopped` : 'did not stop'}${counted.playing ? ', still playing' : ''}`, 'should count on over the pause and stop after the second time, at verse 1');
    await p.evaluate(() => Q.store.setQPref('loopTimes', 0));
    await p.evaluate(() => { Q.audio.stop(); Q.store.setQPref('speed', 1); });
    // 113:5 alone, as you play it: the verse's number, then "▶ Just this verse". It is cut from his surah recording,
    // where verse 4's voice ends at 17.96 s and verse 5's at 22.67 s
    await p.evaluate(() => { location.hash = '#surahs'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = '#surah-113'; }); await p.waitForTimeout(1500);
    await p.locator('.qverse[data-verse="5"] .vbadge').click();
    await p.evaluate(() => {
      window.__alone = { first: null, last: 0, src: '' };
      const iv = setInterval(() => { const a = Q.audio.el, w = window.__alone; if (a && a.src && !a.paused) { if (w.first === null) w.first = a.currentTime; w.last = a.currentTime; w.src = a.src; } else if (w.first !== null) { w.done = true; clearInterval(iv); } }, 5);
    });
    await p.getByRole('button', { name: '▶ Just this verse' }).click();
    await p.waitForFunction(() => window.__alone.done, null, { timeout: 30000 }).catch(() => {});
    const just = await p.evaluate(() => window.__alone), jname = just.src.split('/').slice(-2).join('/');
    const justOk = /murattal\/113\.mp3$/.test(just.src) ? just.first > 17.96 && just.first < 18.3 && just.last > AFASY_113_END + 0.3 : /\/113005\.mp3$/.test(just.src) && just.first < 0.1 && just.last > 5.4;
    report(just.done && justOk, `113:5, ▶ Just this verse: ${just.first == null ? 'never played' : jname + ' ' + r2(just.first) + '–' + r2(just.last) + ' s'}`, 'should be all of verse 5 and nothing of verse 4: in murattal/113.mp3 from after 17.96 s to past 22.97 s');
    // verse by verse (Pause for you to repeat, or the meaning after each verse), his own file
    const alone = await playAlone(p, 113, 5);
    report(!alone.error && /\/113005\.mp3$/.test(alone.src) && alone.start < 0.1 && alone.stop > 5.4, `113:5 verse by verse plays ${alone.error || alone.src.split('/').pop() + ' ' + r2(alone.start) + '–' + r2(alone.stop) + ' s'}`, 'should be his whole 113005.mp3, 0 to 5.5 s');
    // An-Naba: Quran.com's verse times for his whole recording are off by up to 2.7 s, so even back to back, his verse files
    const naba = await playAlone(p, 78, 2, { continuous: true });
    report(!naba.error && /\/078002\.mp3$/.test(naba.src) && naba.start < 0.1 && naba.stop > 4.9, `78:2 back to back plays ${naba.error || naba.src.split('/').pop() + ' ' + r2(naba.start) + '–' + r2(naba.stop) + ' s'}`, 'should be his whole 078002.mp3, not a cut of 78.mp3 at 6.43–11.55 s');
    await ctx.close();
    // Quran.com's API down: mp3quran's copy of his recording stands in, which ends differently: its last verse to a second
    // after his voice, which ends at 63.83 s of its 64.94 (ffmpeg silencedetect, -30 dB), by its own measured quiet
    const ctx2 = await phone(); await ctx2.route(/api\.qurancdn\.com/, r => r.abort());
    const p2 = await ctx2.newPage();
    await p2.goto(base + '#today'); await p2.waitForFunction(() => window.Q && Q.audio && Q.quran);
    const fb = await p2.evaluate(async () => {
      await Q.quran.load(95);
      try { await Q.audio.verse(95, 8, 'afasy', null, { flow: true }); } catch (e) { return { error: e.message }; }
      return { src: Q.audio.el.src, t: Q.audio.el.currentTime, d: Q.audio.el.duration, quiet: Q.audio.lastQuiet() };
    });
    report(!fb.error && /mp3quran/.test(fb.src) && fb.t > 63.83 + 0.5 && fb.t <= fb.d && fb.quiet > 500 && fb.quiet <= 1100, `95:8 with Quran.com's API down: ${fb.error || `${fb.src.split('/').slice(-3).join('/')} played to ${r2(fb.t)} of ${r2(fb.d)} s, ${r2((fb.quiet || 0) / 1000)} s of quiet told`}`, 'should play mp3quran\'s copy to about a second after his voice (63.83 s), none of its last words cut');
    await ctx2.close();
    // another reciter, his whole-surah files: al-Luḥaydān's 113 ends in about 4 s of his own quiet after his voice (24.15 s
    // of 28.03: 50 ms steps under -40 dB from there, measured with ffmpeg; only a faint echo, -43 dB and down, after it), so the start again also comes about 2 s after it
    const ctx3 = await phone(), p3 = await ctx3.newPage();
    await p3.goto(base + '#surah-113'); await p3.waitForFunction(() => window.Q && Q.store && Q.audio);
    await p3.evaluate(() => { const s = Q.store; s.setQPref('reciter', 'luhaidan'); s.setQPref('loop', true); s.setQPref('gap', false); s.setQPref('repeat', 1); s.setQPref('speed', 2); location.hash = '#surahs'; });
    await p3.waitForTimeout(300); await p3.evaluate(() => { location.hash = '#surah-113'; }); await p3.waitForTimeout(1500);
    await p3.evaluate(() => {
      window.__gap = null; let at = 0, ct = 0;
      const iv = setInterval(() => {
        const a = Q.audio.el;
        if (!at && a.src && !a.paused) ct = a.currentTime;
        if (!at && a.paused && ct > 3) at = performance.now();
        else if (at && !a.paused) { window.__gap = { wait: (performance.now() - at) / 1000, ct, src: a.src }; clearInterval(iv); }
      }, 10);
    });
    await p3.locator('.qplayer button.btn.primary').first().click();
    await p3.waitForFunction(() => window.__gap !== null, null, { timeout: 60000 }).catch(() => {});
    const lg = await p3.evaluate(() => window.__gap), lHeard = lg ? (lg.ct - 24.15) / 2 + lg.wait : 0;
    report(lg && /luhaidan/.test(lg.src) && lg.ct > 24.6 && lHeard > 1.7 && lHeard < 2.4, `al-Luḥaydān's 113 on repeat at speed 2: ${lg ? `stopped at ${r2(lg.ct)} s, ${r2(lg.wait)} s waited: ${r2(lHeard)} s heard` : 'never started again'} between his last sound and the start again`, 'should be about 2 s too (it was about 4 s), his voice whole');
    await ctx3.close();
    // mp3quran's timings for al-Ḥudhayfī leave out the last verse of 108 surahs: Al-Ikhlāṣ's rows stop at verse 3
    // (12.66–16.2 s of 23.06; his voice ends at about 20.5 s). Back to back, 112:3 then ends at 16.2 s and 112:4 follows on
    // in the same recording, so verse 4 is heard once (it played after 112:3 had run on to the end of the file)
    const ctx4 = await phone(), p4 = await ctx4.newPage();
    await p4.goto(base + '#today'); await p4.waitForFunction(() => window.Q && Q.audio && Q.quran);
    const hud = await p4.evaluate(async () => {
      await Q.quran.load(112); Q.audio.setRate(2);
      const out = [];
      for (const v of [3, 4]) {
        let first = null, last = 0, src = '';
        const iv = setInterval(() => { const a = Q.audio.el; if (a && a.src && !a.paused) { if (first === null) first = a.currentTime; last = a.currentTime; src = a.src; } }, 5);
        try { await Q.audio.verse(112, v, 'hudhaify', null, { flow: true }); } catch (e) { clearInterval(iv); return [{ error: e.message }]; }
        clearInterval(iv); out.push({ first, last, src: src.split('/').slice(-2).join('/') });
      }
      return out;
    });
    const [h3, h4] = hud, hs = h => h.error || `${h.src} ${r2(h.first)}–${r2(h.last)} s`;
    report(h3 && h4 && !h3.error && h3.src === 'r1/112.mp3' && h3.last < 16.6 && h4.src === 'r1/112.mp3' && h4.first > 15.9 && h4.first < 16.5 && h4.last > 20.6 && h4.last <= 23.06,
      `al-Ḥudhayfī's 112:3 then 112:4 back to back: ${hs(h3)}, then ${h4 ? hs(h4) : 'nothing'}`, 'should be verse 3 to 16.2 s, then verse 4 from there to past his voice: each once');
    await ctx4.close();
    // Learn's "Listen to verses 1–3", half-way through a surah, with "When it ends: Start again": it went through once and
    // stopped, and Options said "Whole surah" (review 108); now it is Options' "what I've learned", on repeat
    const ctx5 = await phone(), p5 = await ctx5.newPage();
    await p5.goto(base + '#today'); await p5.waitForFunction(() => window.Q && Q.store);
    await p5.evaluate(() => { const s = Q.store; s.qMemorizeSurah(113, 5); for (let v = 1; v <= 3; v++) s.qLearned('114:' + v);
      s.setQPref('reciter', 'afasy'); s.setQPref('verseReciter', 'afasy'); s.setQPref('loop', true); s.setQPref('speed', 2); });
    await p5.reload(); await p5.waitForFunction(() => window.Q && Q.store);
    const listen = p5.getByText(/Listen to verses 1–3/).first();
    const hasBtn = await listen.waitFor({ timeout: 10000 }).then(() => true, () => false);
    if (hasBtn) await listen.click();
    const twice = hasBtn && await p5.waitForFunction(() => /time 2/.test((document.querySelector('.qplayer') || {}).textContent || ''), null, { timeout: 40000 }).then(() => true, () => false);
    const chosen = await p5.evaluate(() => Q.store.qPrefs().readRange);
    report(twice && chosen === 'learned', `Learn's "Listen to verses 1–3" with Start again on: ${!hasBtn ? 'no such button' : twice ? 'a second time through' : 'once, then stopped'}, Verses "${chosen}"`, 'should go round again, as "what I\'ve learned"');
    await ctx5.close();
    // the verse search in Portuguese, its first download with one file cut short (the connection lost half-way): it said
    // "Looking for verses…" for ever, every later search too (review 112); now that surah counts as missing and is fetched again
    const ctx6 = await phone(), p6 = await ctx6.newPage();
    let cut = true;
    await p6.route(/data\/quran\/pt\/2\.json/, r => (cut ? r.fulfill({ status: 200, contentType: 'application/json', body: '["Alif, Lām' }) : r.continue()));
    await p6.goto(base + '#today'); await p6.waitForFunction(() => window.Q && Q.store);
    await p6.evaluate(() => { Q.store.setQPref('transLang', 'pt'); location.hash = '#surahs'; });
    await p6.waitForSelector('#surah-search');
    const hits = async w => { await p6.fill('#surah-search', w); await p6.waitForFunction(() => { const b = document.querySelector('.verse-hits'); return b && !/Looking for/.test(b.textContent); }, null, { timeout: 15000 }).catch(() => {}); return p6.evaluate(() => (document.querySelector('.verse-hits') || {}).textContent || ''); };
    const first = await hits('paciência'); cut = false;
    const second = await hits('paciencia');
    const n1 = (first.match(/· (\d+)/) || [])[1], n2 = (second.match(/· (\d+)/) || [])[1];
    report(/1 surah could not be searched/.test(first) && n2 === '20' && !/could not/.test(second), `Portuguese search with Al-Baqarah's file cut short: ${n1 ? n1 + ' verses' : first.slice(0, 40) || 'nothing'}${/1 surah could not/.test(first) ? ', one surah not searched' : ''}; the next search ${n2 ? n2 + ' verses' : second.slice(0, 40) || 'nothing'}`, 'should answer without that surah and say so, then find all 20 the next time');
    // a common word: thirty at a time, all of them reachable (review 115: the first 30 only, Al-Aʿrāf 7:63 the last)
    await p6.fill('#surah-search', 'misericórdia'); await p6.waitForSelector('.verse-more', { timeout: 15000 }).catch(() => {});
    for (let i = 0; i < 10 && await p6.locator('.verse-more').count(); i++) await p6.locator('.verse-more').click();
    const all = await p6.evaluate(() => [...document.querySelectorAll('.verse-hit b')].map(x => x.textContent));
    report(all.length === 142 && /90:17$/.test(all[all.length - 1]), `"misericórdia" in Portuguese: ${all.length} verses reached, the last ${all[all.length - 1] || 'none'}`, 'should reach all 142, to Al-Balad 90:17');
    await ctx6.close();
    // Revise (Listen to all my surahs, Keep my surahs offline, slipping verses) with reminders off, as they are unless turned on:
    // no way to it at all (review 116); now a plain link on Learn once a verse is memorized, none before
    const ctx7 = await phone(), p7 = await ctx7.newPage();
    await p7.goto(base + '#today'); await p7.waitForFunction(() => window.Q && Q.store); await p7.waitForTimeout(800);
    const links = () => p7.$$eval('a[href="#review"]', els => els.filter(e => e.offsetParent).length);
    const before = await links();
    await p7.evaluate(() => { Q.store.qMemorizeSurah(114, 6); location.hash = '#progress'; }); await p7.waitForTimeout(300);
    await p7.evaluate(() => { location.hash = '#today'; }); await p7.waitForTimeout(1200);
    const after = await links(), remind = await p7.evaluate(() => Q.store.remindOn());
    report(!remind && before === 0 && after === 1, `Learn with reminders ${remind ? 'on' : 'off'}: ${before} links to Revise with nothing memorized, ${after} with An-Nās known`, 'should be none, then one');
    await ctx7.close();
    // Test's summary: it promised "Missed verses come back tomorrow" when nothing would (a verse not learned is not marked;
    // reminders off schedule nothing) and counted tries, not verses (review 116); now verses, and the promise only when true
    const summary = async (setup, missTwice) => {
      const c = await phone(), pg = await c.newPage();
      await pg.goto(base + '#today'); await pg.waitForFunction(() => window.Q && Q.store);
      await pg.evaluate(`(${setup})(Q.store); Q.store.qSetLast({ n: 112, tab: 'test' }); Q.audio.verse = () => Promise.resolve(); location.hash = '#surah-112'`);
      await pg.waitForTimeout(1200); await pg.getByText('Say it from memory').first().click(); await pg.waitForTimeout(300);
      const seen = new Set();
      for (let k = 0; k < 12 && !(await pg.locator('.summary').count()); k++) {
        await pg.keyboard.press('Space'); await pg.waitForTimeout(200);
        const v = await pg.evaluate(() => document.querySelector('.stage-top .small.muted').textContent);
        await pg.keyboard.press(missTwice || !seen.has(v) ? '1' : '3'); seen.add(v); await pg.waitForTimeout(200);
      }
      const t = (await pg.locator('.summary').innerText().catch(() => '')).replace(/\n+/g, ' / '); await c.close(); return t;
    };
    const fresh = await summary('s => {}', true), known = await summary("s => { s.qMemorizeSurah(112, 4); s.setQPref('remind', true); }", false);
    report(/4 verses: .*4 missed/.test(fresh) && !/come back/.test(fresh) && /not learned/.test(fresh) && /4 verses: .*\(4 right the second time\)/.test(known) && /come back tomorrow/.test(known),
      `Test's summary, 112 not begun: "${fresh}"; known, reminders on: "${known}"`, 'should count verses, and promise they come back only when they will');
    // Keep offline's size for a surah kept as verse files: 8 sampled files scaled by letters said about 6.0 MB for An-Naba's
    // 4.75 (review 116); now every file's own size up to 50 of them, remembered so the next page asks nothing
    const ctx9 = await phone(), p9 = await ctx9.newPage();
    let heads = 0; p9.on('request', r => { if (r.method() === 'HEAD') heads++; });
    await p9.goto(base + '#today'); await p9.waitForFunction(() => window.Q && Q.offline);
    const s1 = await p9.evaluate(() => Q.offline.size(78, 'afasy')), h1 = heads; heads = 0;
    const s2 = await p9.evaluate(() => Q.offline.size(78, 'afasy')), h2 = heads;
    report(!s1.estimated && Math.abs(s1.bytes - 4749758) < 50000 && s2.bytes === s1.bytes && h2 === 0, `An-Naba with ʿAfāsī, Keep offline's size: ${s1.estimated ? 'about ' : ''}${r2(s1.bytes / 1e6)} MB (${h1} sizes asked), then ${h2} asked the next time`, 'should be what is kept, 4.75 MB, and asked once');
    await ctx9.close();
    // a word your teacher corrected, marked from Read (review 118): only "Say it from memory" could mark a word, and only
    // in a verse learned; now the tapped word's card marks it, in a verse not begun too, without starting its schedule
    const ctx10 = await phone(), p10 = await ctx10.newPage();
    await p10.goto(base + '#today'); await p10.waitForFunction(() => window.Q && Q.store);
    await p10.evaluate(() => { Q.store.qSetLast({ n: 114, tab: 'listen' }); Q.audio.word = () => Promise.resolve(); location.hash = '#surah-114'; });
    await p10.waitForTimeout(1200);
    const qul = () => p10.locator('.qverse[data-verse="1"] button.qw[data-i="0"]');
    await qul().click(); await p10.waitForTimeout(200);
    await p10.locator('.wfocus .mark-word').click(); await p10.waitForTimeout(200);
    const onRead = await qul().evaluate(e => e.classList.contains('slip'));
    const st = await p10.evaluate(() => [Q.store.qStatus('114:1'), Q.store.qShaky().map(s => s.key + ' ' + s.words.join(' ')).join(', ')]);
    await p10.locator('.qtab', { hasText: 'Memorize' }).click(); await p10.waitForTimeout(800);
    const onMem = await p10.locator('.qverse button.qw.slip').count();
    // begun, then undone: the mark goes with the verse and comes back with it
    const kept = await p10.evaluate(() => { const b = Q.store.qMemorizeSurah(114, 6), a = Object.values(Q.store.qSlips('114:1') || {}).join();
      Q.store.qRestoreSurah(114, 6, b); return a + ' / ' + Q.store.qStatus('114:1') + ' ' + Object.values(Q.store.qSlips('114:1') || {}).join(); });
    await p10.locator('.qtab', { hasText: 'Read' }).click(); await p10.waitForTimeout(600);
    await qul().click(); await p10.waitForTimeout(200); await p10.locator('.wfocus .mark-word').click(); await p10.waitForTimeout(200);
    const off = await p10.evaluate(() => [Q.store.qShaky().length, document.querySelectorAll('button.qw.slip').length].join());
    report(onRead && st[0] === 'new' && st[1] === '114:1 قُلۡ' && onMem === 1 && kept === 'قُلۡ / new قُلۡ' && off === '0,0',
      `قُلۡ in 114:1 marked from Read, An-Nās not begun: ${onRead ? 'underlined' : 'not underlined'}, verse ${st[0]}, slipping "${st[1]}", ${onMem} underlined in Memorize; begun then undone: ${kept}; pressed again: ${off} left`,
      'should be underlined in Read and Memorize, listed as slipping, the verse still not begun, and gone on the second press');
    await ctx10.close();
    // Send to my teacher where files can't be shared (Chrome or Firefox on Linux): only the text was copied and the recording
    // stayed behind (review 119); now it is saved as a file and the text copied. Where they can (Android), the share sheet as before
    const ctx11 = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
    const p11 = await ctx11.newPage(), saved = [];
    p11.on('download', d => saved.push(d.suggestedFilename()));
    await p11.goto(base + '#today'); await p11.waitForFunction(() => window.Q && Q.sendToTeacher);
    const send = () => p11.evaluate(() => Q.sendToTeacher('Al-Ikhlas 112:1, my recitation', new Blob(['x'], { type: 'audio/webm;codecs=opus' }), 'al-ikhlas-112-1'));
    await send(); await p11.waitForTimeout(500);
    const linux = [saved.join(), await p11.evaluate(() => navigator.clipboard.readText())].join(' + ');
    await p11.evaluate(() => { window.shared = []; navigator.canShare = () => true; navigator.share = d => { shared.push((d.files || []).map(f => f.name).join() + ' + ' + d.text); return Promise.resolve(); }; });
    saved.length = 0; await send(); await p11.waitForTimeout(500);
    const sheet = await p11.evaluate(() => shared.join()), savedToo = saved.length;
    report(linux === 'al-ikhlas-112-1.webm + Al-Ikhlas 112:1, my recitation' && sheet === 'al-ikhlas-112-1.webm + Al-Ikhlas 112:1, my recitation' && savedToo === 0,
      `Send to my teacher, no file sharing (Linux): saved and copied "${linux}"; with a share sheet: shared "${sheet}", ${savedToo} saved`, 'should save the recording and copy the text, and share both where files can be shared');
    await ctx11.close();
    // Keep offline's size when some files do not answer (one bar): it counted them as 0 and remembered that for good,
    // 3.6 MB for An-Naba's 4.75 with one in four failing (review 119); now those are scaled, "about", and asked again next time
    const ctx12 = await phone(), p12 = await ctx12.newPage();
    let n12 = 0, flaky = true;
    await ctx12.route(/verses\.quran\.com/, r => (r.request().method() === 'HEAD' && flaky && ++n12 % 4 === 0 ? r.abort('timedout') : r.continue()));
    await p12.goto(base + '#today'); await p12.waitForFunction(() => window.Q && Q.offline);
    const f1 = await p12.evaluate(() => Q.offline.size(78, 'afasy')), kept1 = await p12.evaluate(() => !!(Q.storage.get('alif.sizes', {}) || {})['afasy:78']);
    flaky = false;
    const f2 = await p12.evaluate(() => Q.offline.size(78, 'afasy')), kept2 = await p12.evaluate(() => !!(Q.storage.get('alif.sizes', {}) || {})['afasy:78']);
    report(f1.estimated && Math.abs(f1.bytes - 4749758) / 4749758 < 0.1 && !kept1 && !f2.estimated && f2.bytes === 4749758 && kept2,
      `An-Naba's size with one in four sizes not answering: ${f1.estimated ? 'about ' : ''}${r2(f1.bytes / 1e6)} MB, ${kept1 ? 'remembered' : 'not remembered'}; answered: ${r2(f2.bytes / 1e6)} MB, ${kept2 ? 'remembered' : 'not remembered'}`,
      'should be about 4.75 MB and asked again, then exact and remembered');
    await ctx12.close();
    // a save holding a verse's record and its marks apart (an open tab on the release before Mark learned a verse marked in
    // another, or such a backup): the mark was listed in Revise but not underlined, and nothing cleared it (review 119)
    const ctx13 = await phone(), p13 = await ctx13.newPage();
    await p13.goto(base + '#today'); await p13.waitForFunction(() => window.Q && Q.store);
    await p13.evaluate(() => { Q.store.save(true); const s = JSON.parse(localStorage.getItem('huruf.v1')); s.quran.v['112:2'] = { s: 1, due: '2099-01-01', n: 0, miss: 0, last: 1, mem: 1 };
      s.quran.marks = { '112:2': { 1: 'ٱلصَّمَدُ' } }; localStorage.setItem('huruf.v1', JSON.stringify(s)); });
    await p13.reload(); await p13.waitForFunction(() => window.Q && Q.store);
    const ghost = await p13.evaluate(() => { const a = [Object.keys(Q.store.state.quran.marks).length, Object.values(Q.store.qSlips('112:2') || {}).join(), Q.store.qShaky().length];
      Q.store.qSlip('112:2', 1, 'ٱلصَّمَدُ'); return a.concat(Q.store.qShaky().length).join(' · '); });
    report(ghost === '0 · ٱلصَّمَدُ · 1 · 0', `a save with 112:2 begun and its mark kept apart: marks apart, on the verse, listed, listed after Mark off: ${ghost}`, 'should be 0 · ٱلصَّمَدُ · 1 · 0 (on the verse, cleared by one press)');
    await ctx13.close();
    // "Words you know" took a surah half learned as known, so all its words counted and it showed itself first at 100% (review 120)
    const ctx14 = await phone(), p14 = await ctx14.newPage();
    await p14.goto(base + '#today'); await p14.waitForFunction(() => window.Q && Q.store);
    await p14.evaluate(() => { for (let v = 1; v <= 15; v++) Q.store.qLearned('67:' + v); Q.store.qLearned('36:1'); Q.store.qMemorizeSurah(112, 4); Q.storage.set('huruf.nextBy', 'familiar'); });
    await p14.reload(); await p14.waitForFunction(() => window.Q && Q.store); await p14.waitForTimeout(2500);
    const famText = (await p14.locator('.next-panel').first().innerText().catch(() => '')).replace(/\n+/g, ' / ');
    const mulk = (famText.match(/Al-Mulk[^%]*?(\d+)% of its words/) || [])[1], top = (famText.match(/(\d+)% of its words/) || [])[1];
    report(top != null && Number(top) < 100 && (mulk == null || Number(mulk) < 100), `"Words you know" with Al-Mulk half learned and Al-Ikhlāṣ known: first at ${top}%, Al-Mulk ${mulk == null ? 'not in the first rows' : mulk + '%'}`, 'should rank by surahs known in full: none at 100%');
    await ctx14.close();
    // Speed offered 0.75× and 1× only; the hifẓ apps go from 0.5× (to copy a hard verse) to faster (review 125)
    const ctx15 = await phone(), p15 = await ctx15.newPage();
    await p15.goto(base + '#today'); await p15.waitForFunction(() => window.Q && Q.store);
    await p15.evaluate(() => { Q.store.qSetLast({ n: 113, tab: 'listen' }); location.hash = '#surah-113'; }); await p15.waitForTimeout(1200);
    await p15.locator('.qdisplay-details > summary').first().click(); await p15.waitForTimeout(300);
    const speedRow = p15.locator('.field', { hasText: 'Speed' }).last();
    const speeds = (await speedRow.locator('button').allInnerTexts()).join(' '), wide = await p15.evaluate(() => document.documentElement.scrollWidth);
    await speedRow.locator('button', { hasText: '0.5×' }).click(); await p15.reload(); await p15.waitForFunction(() => window.Q && Q.store);
    const keptSpeed = await p15.evaluate(() => Q.store.state.quran.prefs.speed);
    report(speeds === '0.5× 0.75× 1× 1.25× 1.5×' && wide <= 412 && keptSpeed === 0.5, `Speed offers ${speeds}, page ${wide} px wide on a 412 px phone; 0.5× chosen, after a reload ${keptSpeed}`, 'should offer 0.5× to 1.5×, fit the phone, and keep the choice');
    // a verse, page or juz found sat in the surah rows' grid, its text in half the phone's width beside three empty columns (review 129)
    await p15.evaluate(() => { location.hash = '#surahs'; }); await p15.waitForSelector('#surah-search'); await p15.fill('#surah-search', 'page 50'); await p15.waitForTimeout(700);
    const across = await p15.evaluate(() => { const r = document.querySelector('.page-row'); return r ? Math.round(100 * r.querySelector('.srow-name').getBoundingClientRect().width / r.getBoundingClientRect().width) : 0; });
    report(across >= 80, `"page 50" found: its text takes ${across}% of the row on a 412 px phone`, 'should run across the row (it was about half), as a verse found does');
    // a verse named as a khuṭbah or a teacher names it, "kahf 10", found nothing; only "18:10" did (review 136)
    const named = [];
    for (const q of ['kahf 10', 'al-kahf 10', 'baqarah 255', 'yasin 58', 'mulk 15', 'nas 3', 'surah 18', 'juz 30', '36 58', 'mulk', 'kahf 1-10']) {
      await p15.fill('#surah-search', q); await p15.waitForTimeout(400);
      named.push(q + ' → ' + await p15.evaluate(() => { const r = document.querySelector('#surah-list .srow, .srow'); return r ? r.querySelector('b').innerText : 'none'; }));
    }
    report(named.join('; ') === 'kahf 10 → Al-Kahf 18:10; al-kahf 10 → Al-Kahf 18:10; baqarah 255 → Al-Baqarah 2:255; yasin 58 → Ya-Sin 36:58; mulk 15 → Al-Mulk 67:15; nas 3 → An-Nas 114:3; surah 18 → Al-Kahf; juz 30 → Juz 30; 36 58 → Ya-Sin 36:58; mulk → Al-Mulk; kahf 1-10 → Al-Kahf 18:1–10',
      `searched by a surah's name and a verse: ${named.join('; ')}`, 'each should open at that verse first, and "surah 18", "juz 30", "36 58" and "mulk" as before');
    await ctx15.close();
    // one verse could be sent only as a link to a range chosen in Options, with its name and no words (review 132): now
    // Share on the verse number (Word by word) and on the Mushaf card sends its Arabic, its meaning, where it is and a link
    const ctxS = await phone();
    await ctxS.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
    await ctxS.addInitScript(() => { window.__shared = []; navigator.share = async d => { window.__shared.push(d); }; });
    const pS = await ctxS.newPage();
    await pS.goto(base + '#today'); await pS.waitForFunction(() => window.Q && Q.store);
    await pS.evaluate(() => { Q.store.setQPref('layout', 'words'); Q.store.qSetLast({ n: 112, tab: 'listen' }); location.hash = '#surah-112'; }); await pS.waitForTimeout(1500);
    await pS.locator('.vbadge[aria-label="Verse 3"]').click(); await pS.locator('.vchoice button', { hasText: 'Share' }).click(); await pS.waitForTimeout(300);
    const sharedS = await pS.evaluate(() => window.__shared.map(d => d.text).join('|'));
    await pS.evaluate(() => Q.store.setQPref('layout', 'mushaf')); await pS.reload(); await pS.waitForFunction(() => window.Q && Q.store); await pS.waitForTimeout(1500);
    await pS.locator('.qverse.mv[data-verse="1"]').click(); await pS.evaluate(() => { navigator.share = undefined; });   // Chrome on Linux
    await pS.locator('.vcard button', { hasText: 'Share' }).click(); await pS.waitForTimeout(400);
    const copiedS = await pS.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    await pS.evaluate(() => Q.store.setQPref('layout', 'words'));
    const okS = (t, ar, en, v) => t.startsWith(ar) && t.includes(en) && t.includes('Al-Ikhlas 112:' + v) && t.endsWith(`#surah-112-${v}-${v}`);
    report(okS(sharedS, 'لَمۡ يَلِدۡ', 'He neither begets nor is born', 3) && okS(copiedS, 'قُلۡ هُوَ', 'He is Allah', 1),
      `Share: 112:3 from its number sends "${sharedS.replace(/\n+/g, ' / ').slice(0, 90)}…"; 112:1 from the Mushaf card with no share sheet copies "${copiedS.replace(/\n+/g, ' / ').slice(0, 40)}…"`,
      'should send the Arabic, the meaning, the surah and verse and a link to it; copy the same where the browser cannot share');
    await ctxS.close();
    // "wife" asks for "wives" too; when one of the two did not answer, the other's verses showed as if they were all (review 133)
    const plural = [];
    for (const fail of ['wives', 'wife']) {
      const ctxW = await phone(); await ctxW.route(`**/search/${fail}/**`, r => r.abort()); const pW = await ctxW.newPage();
      await pW.goto(base + '#surahs'); await pW.waitForSelector('#surah-search'); await pW.fill('#surah-search', 'wife');
      await pW.waitForSelector('.verse-hits .eyebrow, .verse-hits p:not(.eyebrow)', { timeout: 15000 }).catch(() => {}); await pW.waitForTimeout(2500);
      plural.push(fail + ' not answering: ' + (await pW.locator('.verse-hits').innerText().catch(() => '')).split('\n').filter(l => /Verses that|did not answer/i.test(l)).join(' / '));
      await ctxW.close();
    }
    report(/wives not answering: VERSES THAT MENTION “WIFE” · \d+.*Not yet the verses that say “wives”/i.test(plural[0]) && /wife not answering: VERSES THAT MENTION “WIFE” · \d+.*Not yet the verses that say “wife”/i.test(plural[1]),
      plural.join('; '), 'should show what came and say which form did not');
    // a search that did not answer said "Try again in a moment" with nothing to try again with; only retyping did (review 140)
    const ctxT = await phone(); let cutT = 1; await ctxT.route('**/api.alquran.cloud/**', r => cutT-- > 0 ? r.abort() : r.continue()); const pT = await ctxT.newPage();
    await pT.goto(base + '#surahs'); await pT.waitForSelector('#surah-search'); await pT.fill('#surah-search', 'patience');
    await pT.waitForSelector('.verse-again', { timeout: 15000 }).catch(() => {});
    const failedT = await pT.locator('.verse-hits').innerText().catch(() => '');
    await pT.locator('.verse-again').click().catch(() => {}); await pT.waitForSelector('.verse-hits .eyebrow', { timeout: 15000 }).catch(() => {});
    const afterT = (await pT.locator('.verse-hits .eyebrow').innerText().catch(() => 'nothing')).replace(/\s+/g, ' ');
    await ctxT.close();
    report(/did not answer/i.test(failedT) && /Try again/.test(failedT) && /PATIENCE.* · \d+/i.test(afterT), `"patience" with its first search cut: "${failedT.replace(/\s+/g, ' ')}"; then Try again: ${afterT}`,
      'should offer Try again, and list the verses when it answers');
    // a verse looked up after a range ("mulk 1-5", then "mulk 20") showed "Verse 20 of 30", but Play went back to the
    // range's first verse and played 1–5 (review 141): it starts at the verse looked up, as a tapped verse does
    const ctxLU = await phone(), pLU = await ctxLU.newPage();
    const openLU = async q => { await pLU.goto(base + '#surahs'); await pLU.waitForSelector('#surah-search'); await pLU.fill('#surah-search', q); await pLU.waitForTimeout(700); await pLU.click('.srow.page-row'); await pLU.waitForTimeout(2500); };
    // and the button says what Play will play (review 143: "Play surah" for the verses chosen)
    const ariaLU = () => pLU.evaluate(() => { const x = document.querySelector('button.btn.primary > .lbl-long'); return x ? x.closest('button').getAttribute('aria-label') : 'none'; });
    await openLU('112:1-2'); const label12 = await ariaLU(), short12 = await pLU.evaluate(() => (document.querySelector('button.btn.primary > .lbl-short') || {}).innerText);
    await openLU('mulk 1-5'); await openLU('mulk 20'); const label20 = await ariaLU();
    const beforeLU = (await pLU.evaluate(() => document.body.innerText.match(/Verse \d+ of 30/) || ['none']))[0];
    await pLU.locator('button', { hasText: /Play/ }).first().click(); await pLU.waitForTimeout(5000);
    const playsLU = (await pLU.evaluate(() => document.body.innerText.match(/Verse \d+ of 30|Bismillah/) || ['none']))[0];
    await pLU.evaluate(() => { if (Q.audio.stop) Q.audio.stop(); }).catch(() => {}); await ctxLU.close();
    report(beforeLU === 'Verse 20 of 30' && /^Verse (20|21) of 30$/.test(playsLU) && label12 === 'Play 1–2' && short12 === '▶ 1–2' && label20 === 'Play from verse 20',
      `after "mulk 1-5", "mulk 20" opened: ${beforeLU}, its button "${label20}"; Play: ${playsLU}; "112:1-2" opened: its button "${label12}", on the phone "${short12}"`, 'should play from verse 20, not the range opened before, and each button say what it plays');
    // a verse by how it sounds, as the imam recites it (review 146): found, and opened, with no connection once the file is there
    const ctxSD = await phone(), pSD = await ctxSD.newPage();
    await pSD.goto(base + '#surahs'); await pSD.waitForSelector('#surah-search');
    const heardSD = async q => { await pSD.fill('#surah-search', q); await pSD.waitForTimeout(2500); return pSD.evaluate(() => [...document.querySelectorAll('.sound-hits .verse-hit b')].map(b => b.textContent).join(', ') || 'none'); };
    const sd1 = await heardSD('qul huwa allahu ahad'), sd4 = await heardSD('qul aʿúdhu birobbi l-falaq'); await ctxSD.setOffline(true);   // marks and the Portuguese spelling too (review 147)
    const sd2 = await heardSD('alhakumu takathur'), sd3 = await heardSD('patience');
    await pSD.fill('#surah-search', 'alhakumu takathur'); await pSD.waitForTimeout(2500); await pSD.click('.sound-hits .verse-hit'); await pSD.waitForTimeout(2000);
    const sdAt = await pSD.evaluate(() => location.hash); await ctxSD.close();
    // and with the sound file stalled (one bar), the meaning's verses still come in their own time (review 147: never)
    const ctxSS = await phone(), pSS = await ctxSS.newPage(); await ctxSS.route('**/sound/verses.json*', () => {});
    await pSS.goto(base + '#surahs'); await pSS.waitForSelector('#surah-search'); const tSS = Date.now();
    await pSS.fill('#surah-search', 'patience');
    const okSS = await pSS.waitForFunction(() => /mention “patience” · \d+/i.test((document.querySelector('.verse-hits') || {}).innerText || ''), null, { timeout: 15000 }).then(() => true, () => false);
    const msSS = Date.now() - tSS; await ctxSS.close();
    report(okSS, `"patience" with the sound file stalled: ${okSS ? 'its verses after ' + (msSS / 1000).toFixed(1) + ' s' : 'still nothing after 15 s'}`, 'should not wait for the sound file');
    report(sd1 === 'Al-Ikhlas 112:1' && sd4 === 'Al-Falaq 113:1' && sd2 === 'At-Takathur 102:1' && sd3 === 'none' && sdAt === '#surah-102',
      `sounds like: "qul huwa allahu ahad" ${sd1}; "qul aʿúdhu birobbi l-falaq" ${sd4}; offline "alhakumu takathur" ${sd2}, opened ${sdAt}; "patience" ${sd3}`, 'should find each verse by its sound, offline too, and nothing for an English word');
    // Back from a verse the search found came back to an empty box, and each return asked the network again (review 140)
    const ctxK = await phone(), pK = await ctxK.newPage(); let callsK = 0; await ctxK.route('**/api.alquran.cloud/**', r => { callsK++; r.continue(); });
    await pK.goto(base + '#surahs'); await pK.waitForSelector('#surah-search'); await pK.fill('#surah-search', 'patience');
    await pK.waitForSelector('.verse-hit', { timeout: 15000 }).catch(() => {}); const hitsK = await pK.locator('.verse-hit').count();
    await pK.locator('.verse-hit').nth(5).click().catch(() => {}); await pK.waitForTimeout(2000); const atK = await pK.evaluate(() => location.hash);
    await ctxK.setOffline(true); const beforeK = callsK; await pK.goBack(); await pK.waitForTimeout(2000);
    const backK = await pK.evaluate(() => ({ q: (document.querySelector('#surah-search') || {}).value, hits: document.querySelectorAll('.verse-hit').length }));
    // only Back (or ← Quran): gone elsewhere, the Quran tab opens on the list (review 141: Learn, then Quran, brought it back)
    await ctxK.setOffline(false); await pK.locator('.verse-hit').first().click().catch(() => {}); await pK.waitForTimeout(1500);
    await pK.evaluate(() => { location.hash = '#today'; }); await pK.waitForTimeout(800); await pK.evaluate(() => { location.hash = '#surahs'; });
    await pK.waitForSelector('#surah-search'); await pK.waitForTimeout(800); const tabK = await pK.inputValue('#surah-search');
    await ctxK.close();
    report(hitsK > 5 && atK !== '#surahs' && backK.q === 'patience' && backK.hits === hitsK && callsK === beforeK && tabK === '',
      `"patience": ${hitsK} verses, the 6th opened (${atK}), then Back with no connection: "${backK.q}", ${backK.hits} verses, ${callsK - beforeK} new requests; a verse, Learn, then the Quran tab: "${tabK}"`,
      'should come back to the same search and verses, with no request, on Back only');
    // no verse could be kept to come back to, with what the teacher said about it (review 132): ☆ Save on the verse number
    // and on the Mushaf card; the Quran page lists them with a note; kept over a reload, a backup, and Combine's removals
    const ctxV = await phone(), pV = await ctxV.newPage(), errsV = []; pV.on('pageerror', e => errsV.push(e.message));
    await pV.goto(base + '#today'); await pV.waitForFunction(() => window.Q && Q.store);
    await pV.evaluate(() => { Q.store.setQPref('layout', 'words'); Q.store.qSetLast({ n: 112, tab: 'listen' }); location.hash = '#surah-112'; }); await pV.waitForTimeout(1500);
    await pV.locator('.vbadge[aria-label="Verse 3"]').click(); await pV.locator('.vchoice .save-verse').click();
    await pV.evaluate(() => { Q.store.setQPref('layout', 'mushaf'); Q.readAt = { n: 2, v: 255 }; Q.store.qSetLast({ n: 2, tab: 'listen' }); location.hash = '#surah-2'; }); await pV.waitForTimeout(2500);
    await pV.locator('.qverse.mv[data-verse="255"]').click(); await pV.locator('.vcard .save-verse').click();
    await pV.evaluate(() => { location.hash = '#surahs'; }); await pV.waitForTimeout(1200);
    await pV.locator('.saved-note').first().fill('read before sleep'); await pV.locator('h1').click();
    await pV.reload(); await pV.waitForFunction(() => window.Q && Q.store); await pV.waitForTimeout(1200);
    const listV = (await pV.locator('.saved-verses b').allInnerTexts()).join(', ') + ' · ' + await pV.locator('.saved-note').first().inputValue();
    const keptV = await pV.evaluate(() => { const s = Q.store, a = s.exportJSON(); s.reset(); s.importJSON(a);
      const old = s.exportJSON(); s.qSave('112:3', false); s.combineJSON(old); s.combineJSON(old); return s.qSavedList().map(x => x.key).join(','); });
    await pV.reload(); await pV.waitForFunction(() => window.Q && Q.store); await pV.waitForTimeout(1000);
    await pV.locator('.saved-verses a.srow').first().click(); await pV.waitForTimeout(2500);
    const openV = await pV.evaluate(() => location.hash + ' at ' + (document.querySelector('.qverse.current') || { dataset: {} }).dataset.verse);
    await pV.evaluate(() => Q.store.setQPref('layout', 'words'));
    report(listV === 'Al-Baqarah 2:255, Al-Ikhlas 112:3 · read before sleep' && keptV === '2:255' && openV === '#surah-2 at 255' && !errsV.length,
      `saved 112:3 from its number and 2:255 from the Mushaf card: listed ${listV}; after a backup, and 112:3 taken out then the older copy combined twice: ${keptV}; tapped: ${openV}`,
      'should list both, latest first, with the note; keep them through a backup, a removal through Combine; open at the verse');
    // a note was a one-line field (28 of 105 characters seen on the phone) and the verse page showed only ★ Saved (review 136)
    const longV = 'Teacher: hold the madd on al-qayyum for two counts, and do not stop before la ta\'khudhuhu; read it again tomorrow.';
    await pV.evaluate(() => { location.hash = '#surahs'; }); await pV.waitForTimeout(1200);
    await pV.locator('.saved-note').first().fill(longV); await pV.waitForTimeout(300);
    const fieldV = await pV.evaluate(() => { const t = document.querySelector('.saved-note'), r = t.closest('.saved-row'); return { whole: t.scrollHeight <= t.clientHeight + 2, across: Math.round(100 * t.offsetWidth / r.offsetWidth) }; });
    await pV.evaluate(() => { Q.store.qSetLast({ n: 2, tab: 'listen' }); Q.readAt = { n: 2, v: 255 }; location.hash = '#surah-2'; }); await pV.waitForTimeout(2500);
    const atV = await pV.evaluate(() => { const e = document.querySelector('.qverse[data-verse="255"] .verse-note'); return e && !e.hidden ? e.lastChild.textContent : 'nothing'; });
    report(fieldV.whole && fieldV.across >= 90 && atV === longV, `a ${longV.length}-character note: ${fieldV.whole ? 'read whole' : 'cut'} in a field ${fieldV.across}% of the row on a 412 px phone; under 2:255 in Word by word: ${atV === longV ? 'the note' : atV}`,
      'should read whole on the phone and show under its verse');
    await ctxV.close();
    // Restore's box counted verses, surahs and days only: two saved verses with the teacher's notes went with Replace unseen (review 133)
    const ctxR = await phone(), pR = await ctxR.newPage();
    await pR.goto(base + '#today'); await pR.waitForFunction(() => window.Q && Q.store);
    const oldBackup = await pR.evaluate(() => { const s = Q.store; s.reset(); const a = s.exportJSON();
      s.qSave('2:286', true); s.qSaveNote('2:286', 'stop at the second madd'); s.qSave('112:3', true); s.qSlip('114:1', 0, 'قُلۡ'); s.save(true); location.hash = '#setup'; return a; });
    await pR.waitForTimeout(1000);
    await pR.locator('#set-import').setInputFiles({ name: 'alif-backup.json', mimeType: 'application/json', buffer: Buffer.from(oldBackup) }); await pR.waitForTimeout(300);
    const boxR = (await pR.locator('.restore-box').innerText()).replace(/\s+/g, ' ');
    const nowLine = (boxR.match(/On this device now:[^.]*\./) || [''])[0];
    report(/2 saved verses \(1 with a note\), 1 word marked/.test(nowLine) && /In the backup:[^.]*0 saved verses, 0 words marked/.test(boxR),
      `Restore with an empty backup on a device with saved verses: "${nowLine}"`, 'should name the saved verses, their notes and the marked words that Replace would take');
    await ctxR.close();
    // a verse link (#surah-112-3-3, sent to you or your own Share) set the saved "Verses" choice to "from the link", so
    // Al-Mulk on "Chosen 1–5" then opened on Whole surah and played 30 verses (review 136)
    const ctxL = await phone(), pL = await ctxL.newPage();
    await pL.goto(base + '#today'); await pL.waitForFunction(() => window.Q && Q.store);
    await pL.evaluate(() => { Q.storage.set('alif.readPick', { 67: [1, 5] }); Q.store.setQPref('readRange', 'pick'); });
    await pL.goto(base + '#surah-112-3-3'); await pL.reload(); await pL.waitForFunction(() => window.Q && Q.store); await pL.waitForTimeout(1500);
    const versesL = async () => { await pL.locator('.qplayer button', { hasText: 'Options' }).click(); await pL.waitForTimeout(300);
      const t = await pL.evaluate(() => [...document.querySelectorAll('.qplayer [aria-pressed="true"]')].map(e => e.innerText)[0] || ''); await pL.locator('.qplayer button', { hasText: 'Hide' }).click(); return t; };
    const l112 = await versesL();
    await pL.evaluate(() => { location.hash = '#surah-67'; }); await pL.waitForTimeout(2000);
    const l67 = await versesL();
    await pL.reload(); await pL.waitForFunction(() => window.Q && Q.store); await pL.waitForTimeout(1500);
    const l67b = await versesL();
    report(l112 === 'verse 3 · from the link' && l67 === 'Chosen' && l67b === 'Chosen', `after #surah-112-3-3: 112 plays "${l112}"; Al-Mulk then "${l67}", after a reload "${l67b}"`,
      'should play the linked verse there and leave the verses chosen on Al-Mulk as they were');
    await pL.evaluate(() => { Q.storage.set('alif.readPick', {}); Q.store.setQPref('readRange', 'all'); });
    await ctxL.close();
    // Restore could only replace this device's progress with the backup's, so using Alif on two devices meant losing one
    // side (review 125); now "Combine both" keeps both, settings as here, Undo as before; combining a copy of itself adds nothing
    const ctxA = await phone(), pA = await ctxA.newPage();
    await pA.goto(base + '#today'); await pA.waitForFunction(() => window.Q && Q.store);
    const fromA = await pA.evaluate(() => { for (let v = 1; v <= 4; v++) Q.store.qLearned('112:' + v); Q.store.qSlip('114:1', 0, 'قُلۡ');
      Q.store.state.days[Q.dayKey(Q.addDays(new Date(), -1))] = { n: 40, w: 2, ms: 60000, rounds: 1, rMs: 0, rUnits: 0 }; Q.store.save(true); return Q.store.exportJSON(); });
    await ctxA.close();
    const ctxB = await phone(), pB = await ctxB.newPage();
    await pB.goto(base + '#today'); await pB.waitForFunction(() => window.Q && Q.store);
    await pB.evaluate(() => { for (let v = 1; v <= 5; v++) Q.store.qLearned('113:' + v); Q.store.setQPref('speed', 0.75); Q.store.save(true); location.hash = '#setup'; });
    await pB.waitForTimeout(1000);
    await pB.locator('#set-import').setInputFiles({ name: 'alif-backup.json', mimeType: 'application/json', buffer: Buffer.from(fromA) }); await pB.waitForTimeout(300);
    await pB.getByRole('button', { name: 'Combine both' }).click(); await pB.waitForTimeout(400);
    const stB = () => pB.evaluate(() => [Q.store.qStatus('112:4'), Q.store.qStatus('113:5'), Object.values(Q.store.qSlips('114:1') || {}).join() || '-', Object.values(Q.store.state.days).filter(Q.store.dayActive).length + ' days', Q.store.state.quran.prefs.speed + '×'].join(' · '));
    const both = await stB();
    const again = await pB.evaluate(() => { const a = Q.store.exportJSON(); Q.store.combineJSON(a); const x = JSON.parse(a), y = JSON.parse(Q.store.exportJSON());
      return Object.keys(x.quran.v).length === Object.keys(y.quran.v).length && JSON.stringify(x.days) === JSON.stringify(y.days) && JSON.stringify(x.iqra) === JSON.stringify(y.iqra) ? 'unchanged' : 'changed'; });
    await pB.locator('#toast .toast-btn').click().catch(() => {}); await pB.waitForTimeout(300);
    const undone = await stB();
    report(both === 'memorized · memorized · قُلۡ · 2 days · 0.75×' && again === 'unchanged' && undone === 'new · memorized · - · 1 days · 0.75×',
      `a backup with 112 learned combined into a device with 113: ${both}; combined with itself: ${again}; Undo: ${undone}`, 'should keep both surahs, the marked word and both days, the settings here; add nothing twice; and Undo to how it was');
    // the same verse on both devices (review 127): a word marked on the other side was dropped (the record kept was always
    // this side's), and a one-tap "I've memorized this surah" beat verses learned and revised; and Restore's box counted
    // a day of only a few seconds' listening as a day of practice, unlike the line under it
    const same = await pB.evaluate(() => {
      const s = Q.store; s.reset();
      for (let v = 1; v <= 4; v++) s.qLearned('112:' + v); s.qSlip('112:2', 1, 'ٱلصَّمَدُ');
      s.state.quran.v['113:1'] = { s: 4, due: '2099-01-01', n: 3, miss: 0, last: Date.now() - 864e5, mem: Date.now() - 5 * 864e5 }; s.save(true);
      const laptop = s.exportJSON();
      s.reset(); for (let v = 1; v <= 4; v++) s.qLearned('112:' + v); s.state.quran.v['112:2'].last = Date.now() + 1000;   // met here last
      s.qMemorizeSurah(113, 5); s.state.days[Q.dayKey(Q.addDays(new Date(), -3))] = { n: 0, w: 0, ms: 0, rounds: 0, rMs: 0, rUnits: 0, qms: 20000 }; s.save(true);
      const peek = s.peekJSON(s.exportJSON()).days;
      s.combineJSON(laptop);
      const r = s.qVerse('113:1');
      return [Object.values(s.qSlips('112:2') || {}).join() || '-', `113:1 stage ${r.s}, ${r.n} recited`, `${peek} day counted`].join(' · ');
    });
    report(same === 'ٱلصَّمَدُ · 113:1 stage 4, 3 recited · 1 day counted', `the same verses on both devices, combined: ${same}`, 'should keep the word marked on the other device, the revisions over a tick, and count only days that count');
    // what was removed since the backup came back with Combine: nothing recorded a removal (review 127). A word to fix
    // read right twice, a surah taken off, a mark taken away stay so, either way round; one added again later comes back
    const gone = await pB.evaluate(() => {
      const s = Q.store, st = () => [s.fixList().includes('بَتَ') ? 'fix' : '-', s.qDone(103) ? 'done' : '-', s.qStatus('103:1'),
        Object.values(s.qSlips('114:1') || {}).join() || '-'].join(' ');
      s.reset(); s.fixAdd([['بَتَ', 'bata']]); s.qMemorizeSurah(103, 3); s.qSlip('114:1', 0, 'قُلۡ'); s.save(true);
      const old = s.exportJSON(), had = st();
      s.fixAnswer('بَتَ', true); s.fixAnswer('بَتَ', true); s.qUnmemorizeSurah(103, 3); s.qSlip('114:1', 0, 'قُلۡ'); s.save(true);
      const after = s.exportJSON();
      s.combineJSON(old); const kept = st(); s.combineJSON(old); const twice = st();
      s.importJSON(old); s.combineJSON(after); const other = st();
      const re = JSON.parse(old); re.quran.markAt['114:1:0'] = Date.now() + 5000;
      s.importJSON(after); s.combineJSON(JSON.stringify(re)); const again = st();
      return [had, kept, twice, other, again].join(' / ');
    });
    report(gone === 'fix done memorized قُلۡ / - - new - / - - new - / - - new - / - - new قُلۡ',
      `fix word, surah 103, its verse, a mark: then ${gone.split(' / ')[0]}; removed, then the old backup combined: ${gone.split(' / ')[1]}; twice: ${gone.split(' / ')[2]}; the other way round: ${gone.split(' / ')[3]}; marked again there later: ${gone.split(' / ')[4]}`,
      'should keep each removal removed, either way round and twice, and bring back only what was added again after');
    await ctxB.close();
    // the phone taking the sound away (a call, a voice message, headphones pulled out: Chrome pauses the page's audio) went
    // unnoticed: mid-verse it stayed on Pause and the lock screen's Play did nothing; in the breath of "Start again" the next
    // time through began by itself a second later (review 126). Now it is Pause, and Play (or the phone giving it back) goes on
    const ctxP = await phone();
    await ctxP.addInitScript(() => { window.__els = []; const OA = window.Audio; window.Audio = function (...x) { const a = new OA(...x); window.__els.push(a); return a; }; });
    const pP = await ctxP.newPage();
    const takeAway = () => pP.evaluate(() => window.__els.forEach(a => { if (!a.paused) a.pause(); }));
    const reciting = () => pP.evaluate(() => window.__els.some(a => !a.paused && a.src && !/silence|^data:/.test(a.src)));
    const btnP = () => pP.locator('.qplayer button.btn.primary').first().innerText().then(t => t.replace(/\s+/g, ' ').trim());
    await pP.goto(base + '#today'); await pP.waitForFunction(() => window.Q && Q.store);
    await pP.evaluate(() => { Q.store.setQPref('loop', false); Q.store.setQPref('speed', 1); Q.store.qSetLast({ n: 112, tab: 'listen' }); location.hash = '#surah-112'; }); await pP.waitForTimeout(1200);
    await pP.locator('.qplayer button.btn.primary').first().click(); await pP.waitForTimeout(2500);
    await takeAway(); await pP.waitForTimeout(800);
    const mid = [await btnP(), await pP.evaluate(() => navigator.mediaSession.playbackState), await reciting() ? 'reciting' : 'quiet'].join(', ');
    await pP.evaluate(() => Q.media.handlers.play && Q.media.handlers.play()); await pP.waitForTimeout(2000);
    const back = await reciting() ? 'reciting' : 'quiet';
    await pP.evaluate(() => Q.media.handlers.pause && Q.media.handlers.pause()); await pP.waitForTimeout(300);
    // in the breath at the end of 112 on "Start again" (from verse 4)
    await pP.evaluate(() => { Q.store.setQPref('loop', true); Q.store.setQPref('loopTimes', 0); location.hash = '#surahs'; }); await pP.waitForTimeout(300);
    await pP.evaluate(() => { location.hash = '#surah-112-4'; }); await pP.waitForTimeout(1500);
    await pP.locator('.qplayer button.btn.primary').first().click();
    let saw = false; const t0 = Date.now();
    while (Date.now() - t0 < 40000) { const r = await reciting(); if (r) saw = true; else if (saw) break; await pP.waitForTimeout(100); }
    await takeAway(); await pP.waitForTimeout(5000);
    const breathAfter = (await reciting() ? 'reciting' : 'quiet') + ', ' + await btnP();
    report(/^▶[^,]*, paused, quiet$/.test(mid) && back === 'reciting' && saw && /^quiet, ▶/.test(breathAfter),
      `the phone taking the sound away: mid-verse "${mid}", the lock screen's Play then: ${back}; in the breath of Start again, 5 s later: ${breathAfter}`,
      'should show Play and paused, go on with Play, and never start again by itself');
    await pP.evaluate(() => Q.store.setQPref('loop', false));
    await ctxP.close();
  }

  await browser.close(); app.close();
  console.log(failed ? `\n${failed} failed` : '\nall play checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
