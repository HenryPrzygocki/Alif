/* data/sound/verses.json: every verse as it sounds, in the app's own transliteration (the English spelling), for the
   Quran search's "sounds like" ("qul huwa allahu ahad" finds 112:1). One array per surah, one string per verse.
   Built from data/quran with the site's own js/quran-translit.js, so it reads exactly as the verses do. Run after
   the texts or the transliteration change, then tools/stamp.py:
     node tools/build_sound.js
   check.js says when it is out of date. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
if (!globalThis.Q || !globalThis.Q.verseTranslit) {   // check.js has them loaded already: its Q is kept
  globalThis.window = globalThis;
  globalThis.Q = globalThis.Q || { asset: p => p };
  for (const f of ['js/data.js', 'js/translit.js', 'js/quran-translit.js']) vm.runInThisContext(rd(f), { filename: f });
}
const sound = () => Array.from({ length: 114 }, (_, i) => JSON.parse(rd(`data/quran/${i + 1}.json`)).verses.map(v => Q.verseTranslit(v.words || v.ar.split(' '), 'en').join(' ')));
module.exports = { sound };
if (require.main === module) {
  const out = JSON.stringify(sound());
  fs.writeFileSync(path.join(ROOT, 'data/sound/verses.json'), out);
  console.log('data/sound/verses.json', out.length, 'bytes');
}
