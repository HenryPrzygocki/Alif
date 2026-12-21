#!/usr/bin/env node
/* The quiet each recording ends in, for every reciter and every recording a surah can end on, so the breath before a
   surah on repeat starts again is the same 2 s whatever plays ("like 2 seconds", then "still too long").

   A recording runs on after the reciter's last word: up to 16 s of fade and silence (as measured), different in every file. The player
   plays at most a second of it and waits the rest of the breath; it needs to know how much there is. This measures it
   once from the last 300 KB of each file and writes data/timings/<reciter>-tail.json:
     { "<address, with {n} or {nnn} for the surah and {vvv} for its last verse>": { "<surah>": ms, … }, … }
   The recordings a surah can end on: Quran.com's whole-surah recording (qdcChapter), mp3quran's (mq: verses back to
   back, and the stand-in when Quran.com's API fails), a reciter's whole-surah files (chapter, the first address), and
   his last verse's own file (everyayah). Fetched only for the reciter chosen, and kept offline with a surah.

     node tools/tails.js WORKDIR [reciter …]     (WORKDIR holds the downloaded ends; all reciters if none named)
   Needs ffmpeg and a connection. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
const RECITERS = new Function('return ' + src.slice(src.indexOf('Q.RECITERS = [') + 13, src.indexOf('];', src.indexOf('Q.RECITERS = [')) + 1))();
const COUNTS = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/quran/index.json'), 'utf8')).map(s => [s.n, s.ayahs || s.verses || s.count]));
const pad = n => String(n).padStart(3, '0');
const fill = (t, n) => t.replace('{nnn}', pad(n)).replace('{n}', n).replace('{vvv}', pad(COUNTS[n]));

/* ms from his last sound to the end: the last 50 ms louder than -40 dB, or than 30 dB under the loudest in a quiet recording.
   The line is only ever lowered, never raised (a line raised for a hiss took a soft voice for quiet, Juhanī 58:22): a
   recording whose quiet stays above it (a hiss) counts little or none, and the player waits as before. Under-measured,
   the breath is a little longer; over-measured, his voice would be cut */
function quietMs(file) {
  const pcm = execFileSync('ffmpeg', ['-v', 'quiet', '-f', 'mp3', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  const a = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1), step = 400, db = [];
  for (let i = 0; i + step <= a.length; i += step) { let s = 0; for (let j = i; j < i + step; j++) s += a[j] * a[j]; db.push(20 * Math.log10(Math.sqrt(s / step) / 32768 + 1e-9)); }
  if (db.length < 4) return null;
  const loud = Math.min(-40, Math.max(...db) - 30);   // a quiet recording (Juhanī 36:83, all of it under -40 dB): his own level
  let last = -1; db.forEach((d, i) => { if (d > loud) last = i; });
  return last < 0 ? null : Math.round((db.length - 1 - last) * 50);
}

async function sources(r) {
  const out = [];
  if (r.qdcChapter && r.qcom) {
    const res = await fetch(`https://api.qurancdn.com/api/qdc/audio/reciters/${r.qcom}/audio_files`);
    const files = (await res.json()).audio_files || [];
    const one = files.find(f => f.chapter_id === 1);
    if (one) out.push(one.audio_url.replace(/\/0*1\.mp3$/, m => m.includes('001') ? '/{nnn}.mp3' : '/{n}.mp3'));
  }
  if (r.mq) out.push(`https://cdn.mp3quran.net/audio/${r.mq[1]}/{nnn}.mp3`);
  if (r.chapter) out.push(r.chapter[0].replace('{n}', '{nnn}'));   // the player pads it
  if (r.everyayah) out.push(`https://everyayah.com/data/${r.everyayah}/{nnn}{vvv}.mp3`);
  return out;
}

async function measure(work, rid, tpl) {
  const dir = path.join(work, rid, tpl.replace(/[^a-z0-9]+/gi, '_').slice(-60)), by = {};
  fs.mkdirSync(dir, { recursive: true });
  for (let n = 1; n <= 114; n++) {
    const f = path.join(dir, n + '.mp3');
    try {
      if (!fs.existsSync(f) || fs.statSync(f).size < 1000) execFileSync('curl', ['-sfL', '--retry', '2', '-r', '-300000', '-o', f, fill(tpl, n)]);
      const q = quietMs(f);
      if (q != null) by[n] = q;
    } catch (e) { /* not there: left out, the player waits as before */ }
    try { fs.unlinkSync(f); } catch (e) { /* kept */ }
  }
  return by;
}

(async () => {
  const work = process.argv[2], only = process.argv.slice(3);
  if (!work) { console.error('node tools/tails.js WORKDIR [reciter …]'); process.exit(2); }
  for (const r of RECITERS.filter(x => !only.length || only.includes(x.id))) {
    const out = {};
    for (const tpl of await sources(r)) {
      const by = await measure(work, r.id, tpl);
      if (Object.keys(by).length) out[tpl] = by;
      const v = Object.values(by).sort((x, y) => x - y);
      console.log(r.id, tpl, Object.keys(by).length, 'surahs, median', v[v.length >> 1], 'ms, most', v[v.length - 1], 'ms');
    }
    if (Object.keys(out).length) fs.writeFileSync(path.join(ROOT, 'data/timings', r.id + '-tail.json'), JSON.stringify(out));
  }
})();
