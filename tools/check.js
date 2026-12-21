/* Checks that the Quran data and the readings still hold, and that tools/stamp.py was run. Run after it:
     node tools/check.js
   One line per check; exits with 1 if any fails. Plain Node, no browser: the site's own
   js/data.js, js/translit.js, js/quran-translit.js and js/words.js are loaded with a stand-in for window. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

globalThis.window = globalThis;
globalThis.Q = { asset: p => p };
globalThis.fetch = async p => ({ ok: true, json: async () => JSON.parse(rd(p)) });
for (const f of ['js/data.js', 'js/translit.js', 'js/quran-translit.js', 'js/words.js']) vm.runInThisContext(rd(f), { filename: f });

let failed = 0;
function check(name, problems) {
  const list = problems.filter(Boolean);
  if (list.length) { failed++; console.log(`FAIL ${name}: ${list.slice(0, 5).join('; ')}${list.length > 5 ? ` (+${list.length - 5} more)` : ''}`); }
  else console.log(`ok   ${name}`);
}

(async () => {
  const index = JSON.parse(rd('data/quran/index.json'));
  const docs = index.map(m => JSON.parse(rd(`data/quran/${m.n}.json`)));
  const verses = docs.flatMap(d => d.verses.map((v, i) => ({ key: `${d.n}:${i + 1}`, words: v.ar.split(' '), ar: v.ar })));

  check('114 surahs, 6236 verses', [
    index.length !== 114 && `${index.length} surahs`,
    verses.length !== 6236 && `${verses.length} verses`,
    ...index.map((m, i) => m.verses !== docs[i].verses.length && `${m.n}: index says ${m.verses} verses, file has ${docs[i].verses.length}`),
  ]);

  // mushaf pages: every surah has them, they run 1-604, and known page starts are where the printed mushaf has them
  const seen = new Set();
  const pageProblems = [];
  docs.forEach((d, i) => {
    const p = d.pages || [];
    if (!p.length || p[0][0] !== 1) pageProblems.push(`${d.n}: no page for verse 1`);
    p.forEach(([v, pg], k) => { seen.add(pg); if (k && (v <= p[k - 1][0] || pg < p[k - 1][1])) pageProblems.push(`${d.n}:${v} out of order`); });
    const m = index[i];
    if (!m.p || m.p[0] !== p[0][1] || m.p[1] !== p[p.length - 1][1]) pageProblems.push(`${d.n}: index pages ${m.p} differ from the file`);
  });
  for (let pg = 1; pg <= 604; pg++) if (!seen.has(pg)) pageProblems.push(`page ${pg} missing`);
  const pageOf = (n, v) => { let pg = 0; for (const [from, p] of docs[n - 1].pages || []) { if (from > v) break; pg = p; } return pg; };
  const KNOWN = [[1, 1, 1], [2, 1, 2], [2, 6, 3], [2, 142, 22], [2, 255, 42], [2, 286, 49], [3, 1, 50], [4, 1, 77], [5, 1, 106], [18, 1, 293], [18, 54, 300], [19, 1, 305], [36, 1, 440], [67, 1, 562], [78, 1, 582], [114, 1, 604]];
  KNOWN.forEach(([n, v, pg]) => { const got = pageOf(n, v); if (got !== pg) pageProblems.push(`${n}:${v} is on page ${got}, should be ${pg}`); });
  check('mushaf pages 1-604, known page starts', pageProblems);

  // juz: 30 starts, at the known places
  const juz = index.flatMap(m => (m.jz || []).map(([v, j]) => [j, m.n, v]));
  const JUZ = { 1: '1:1', 2: '2:142', 3: '2:253', 4: '3:93', 28: '58:1', 29: '67:1', 30: '78:1' };
  check('30 juz, known starts', [
    juz.length !== 30 && `${juz.length} juz starts`,
    ...Object.entries(JUZ).map(([j, at]) => { const f = juz.find(x => x[0] === Number(j)); return (!f || `${f[1]}:${f[2]}` !== at) && `juz ${j} at ${f ? f[1] + ':' + f[2] : 'nowhere'}, should be ${at}`; }),
  ]);

  check('15 places of prostration (۩)', [((verses.map(v => v.ar).join(' ').match(/۩/g) || []).length !== 15) && 'count is not 15']);

  // transliteration of every verse, both spellings
  const tr = {};
  for (const sc of ['en', 'pt']) tr[sc] = verses.map(v => ({ key: v.key, words: Q.verseTranslit(v.words, sc) }));
  const all = sc => tr[sc].flatMap(v => v.words.map(w => [v.key, w]));
  check('readings: no Arabic left, nothing empty or undefined', ['en', 'pt'].flatMap(sc => all(sc)
    .filter(([, w]) => !w || /undefined|[؀-ۿ]/.test(w)).map(([k, w]) => `${sc} ${k} "${w}"`)));
  check('readings: no letter three times', ['en', 'pt'].flatMap(sc => all(sc)
    .filter(([, w]) => /(\p{L})\1\1/u.test(w.normalize('NFC'))).map(([k, w]) => `${sc} ${k} "${w}"`)));
  // the flame (77:31) and amusement (62:11) are not the name Allah
  check('readings: ٱللَّهَبِ and ٱللَّهۡوِ are not read as Allah', ['en', 'pt'].flatMap(sc => [['77:31', 'ٱللَّهَبِ'], ['62:11', 'ٱللَّهۡوِ']].map(([key, word]) => {
    const v = verses.findIndex(x => x.key === key), k = verses[v].words.indexOf(word);
    const w = tr[sc][v].words[k];
    return /ll[āáó]h/.test(w) && `${sc} ${key} "${w}"`;
  })));

  // words whose hamzat al-waṣl is read with i though the next vowel is ḍamma: ٱسۡمُ is ismu, ٱبۡنُ ibnu
  check('readings: ٱسۡمُ is "ismu", alone and before ٱللَّهِ', ['en', 'pt'].flatMap(sc => {
    const alone = Q.words.read('ٱسۡمُ', sc).text, phrase = Q.verseTranslit(['ٱسۡمُ', 'ٱللَّهِ'], sc)[0];   // alone: as a practice word
    return [!/^ismu$/.test(alone) && `${sc} alone "${alone}"`, !/^ismu$/.test(phrase) && `${sc} before Allah "${phrase}"`];
  }));

  // every practice word, typed exactly as it is shown, is right
  const list = await Q.words.load();
  const rejected = [];
  for (const sc of ['en', 'pt']) {
    Q.SCHEME = sc;
    for (const w of list) { const text = Q.words.read(w.ar, sc).text; if (!Q.words.check(w.ar, text, { doubled: w.lv >= 5 }).ok) rejected.push(`${sc} ${w.ar} "${text}"`); }
  }
  // from level 5 (shadda) a doubled letter typed once is a mistake, as the books teach
  const plain = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const passedSingle = [];
  let doubledWords = 0;
  for (const sc of ['en', 'pt']) {
    Q.SCHEME = sc;
    for (const w of list.filter(x => x.lv >= 5)) {
      const t = plain(Q.words.read(w.ar, sc).text), m = t.match(/([b-df-hj-np-tv-z])\1/i);
      if (!m) continue;
      doubledWords++;
      const single = t.replace(m[0], m[1]);
      if (Q.words.check(w.ar, single, { doubled: true }).ok) passedSingle.push(`${sc} ${w.ar} "${single}"`);
    }
  }
  check(`practice words typed as shown are right (${list.length} words, en and pt)`, rejected);
  check(`practice words, level 5 on: a doubled letter typed once is wrong (${doubledWords} cases, en and pt)`, passedSingle);
  // Iqra pages that teach vowel length (book 2 from page 14, books 3 and 4): a short vowel typed long is as wrong
  // as a long one typed short; the reading as shown is right
  const lenWrong = [];
  let lenCases = 0;
  for (const sc of ['en', 'pt']) {
    Q.SCHEME = sc;
    for (const w of list.filter(x => !Q.words.read(x.ar, sc).tokens.some(t => t.long))) {
      const t = plain(Q.words.read(w.ar, sc).text), longer = t.replace(/a(?!a)/, 'aa');
      if (longer === t) continue;
      lenCases++;
      if (!Q.words.check(w.ar, t, { length: true }).ok) lenWrong.push(`${sc} ${w.ar} "${t}" refused`);
      if (Q.words.check(w.ar, longer, { length: true }).ok) lenWrong.push(`${sc} ${w.ar} "${longer}" accepted`);
    }
  }
  if (Q.words.check('قِبَلَ', 'qibaala', { length: true }).ok) lenWrong.push('قِبَلَ "qibaala" accepted');
  check(`length pages: a short vowel typed long is wrong (${lenCases} cases, en and pt)`, lenWrong);
  // and the other way: the first long vowel typed short (ā → a) is wrong, the reading as shown right
  const shortWrong = [];
  let shortCases = 0;
  const toShort = { ā: 'a', ī: 'i', ū: 'u', á: 'a', í: 'i', ú: 'u', ó: 'o' };
  for (const sc of ['en', 'pt']) {
    Q.SCHEME = sc;
    for (const w of list.filter(x => x.lv <= 4 && Q.words.read(x.ar, sc).tokens.some(t => t.long))) {   // levels 1–4: no shadda, as on Iqra 2–4
      const t = Q.words.read(w.ar, sc).text, shorter = t.replace(/[āīūáíúó]/, m => toShort[m]);
      if (shorter === t) continue;
      shortCases++;
      if (!Q.words.check(w.ar, t, { length: true }).ok) shortWrong.push(`${sc} ${w.ar} "${t}" refused`);
      if (Q.words.check(w.ar, shorter, { length: true }).ok) shortWrong.push(`${sc} ${w.ar} "${shorter}" accepted`);
    }
  }
  if (Q.words.check('كَالَ', 'kala', { length: true }).ok) shortWrong.push('كَالَ "kala" accepted');
  check(`length pages: a long vowel typed short is wrong (${shortCases} cases, en and pt)`, shortWrong);
  // the letters that open some surahs (حمٓ, الٓمٓ, الٓرۡ) have no short vowel and are read by name ("ḥā-mīm"),
  // so a word reading gets them wrong ("ḥm", "ālm"): none in the practice words
  check('practice words: none of the opening letters (every word has a short vowel)', list
    .filter(w => !/[\u064B-\u0650]/.test(w.ar)).map(w => `${w.ar} "${Q.words.read(w.ar, 'en').text}"`));

  // look-alike verses (tools/build_similar.py): a known pair is there, a verse with none has none
  const sim = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'data', 'similar.json'), 'utf8'));
  check('look-alike verses: 18:2 with 17:9 and 36:10 with 2:6, the closest first (59:1 → 61:1, 95:6 → 84:25), none for 112:1', [
    (sim['59:1'] || [])[0] !== '61:1' && '59:1 does not start with 61:1', (sim['95:6'] || [])[0] !== '84:25' && '95:6 does not start with 84:25',
    !(sim['18:2'] || []).includes('17:9') && '18:2 lacks 17:9', !(sim['36:10'] || []).includes('2:6') && '36:10 lacks 2:6', sim['112:1'] && '112:1 has some'].filter(Boolean));

  // the verse search keeps the verses with the word itself or a common ending, not a longer word that starts with it
  // (js/views/surahs.js wordRe, read from the page's code: "war" not "warn", "kin" not "kind", "ear" not "earn" or "early")
  const sv = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'views', 'surahs.js'), 'utf8'), wi = sv.indexOf('function wordRe(q) {');
  const wordRe = wi < 0 ? null : new Function(sv.slice(wi, sv.indexOf('\n      }\n', wi) + 8) + '; return wordRe;')();
  const finds = { war: ['war', 'wars', 'warred', 'warring'], kin: ['kin'], ear: ['ear', 'ears'], pray: ['prayer', 'prayed', 'prays', 'praying', 'prayers'],
    believe: ['believe', 'believed', 'believer', 'believers', 'believing'], forgive: ['forgiveness', 'forgiven', 'forgiving', 'forgiver'],
    know: ['known', 'knowing', 'knows'], see: ['see', 'seen', 'sees', 'seeing'], bee: ['bee', 'bees'], free: ['freed', 'freely'], man: ['man'], form: ['form', 'forms', 'formed'], seeds: ['seeds'], seed: ['seed', 'seeds'], hell: ['hell', 'hellfire'], star: ['star', 'stars', 'starred'], win: ['winning', 'winners'], rid: ['rid', 'ridding'], fire: ['fire', 'fires', 'hellfire'], 'ever-living': ['ever-living'], 'even if': ['even if'], 'former generations': ['former generations'], being: ['being'], been: ['been'], manners: ['manners'], ever: ['ever'], sin: ['sins', 'sinners', 'sinful'], kind: ['kindly', 'kinds'], ant: ['ants'],
    child: ['children'], punish: ['punishment', 'punishments'], judge: ['judgement', 'judgment'], prophet: ['prophethood'] };
  const misses = { die: ['disobedient'], patient: ['impatient'], war: ['warn', 'warned', 'ward'], kin: ['kind', 'kindred', 'king'], ear: ['earn', 'early', 'earth'], pray: ['spray'], ant: ['servant', 'anti'], sin: ['since', 'sing'],
    bee: ['been', 'be', 'being'], see: ['seed', 'seeds'], star: ['staring', 'stare', 'start'], rid: ['riding', 'ride', 'rider'], win: ['wine', 'wind'], man: ['manner', 'manners'], form: ['former'] };
  check('verse search: the word and its endings (child, children; punish, punishment), not a longer word ("war" not "warn", "kin" not "kind", "ear" not "early", "bee" not "been", "see" not "seed")', !wordRe ? ['wordRe not found in js/views/surahs.js'] : [
    ...Object.entries(finds).flatMap(([q, ws]) => ws.filter(w => !wordRe(q).test(`and the ${w} was`)).map(w => `${q} misses "${w}"`)),
    ...Object.entries(misses).flatMap(([q, ws]) => ws.filter(w => wordRe(q).test(`and the ${w} was`)).map(w => `${q} finds "${w}"`))]);
  // a plural not made by an ending is asked for as well ("wife" lists 33:28, which says "wives"): the table, and each form kept by its own filter
  const plm = sv.match(/const PLURALS = (\{[^}]*\});/), PLURALS = plm ? new Function('return ' + plm[1])() : null;
  const psm = sv.match(/const PASTS = (\{[^}]*\});/), PASTS = psm ? new Function('return ' + psm[1])() : null;
  check('verse search: "hear" asks for "heard" too, and know/knew', !PASTS || !wordRe ? ['PASTS or wordRe not found in js/views/surahs.js'] : [
    ...[['hear', 'heard'], ['know', 'knew'], ['see', 'saw']].filter(([a, b]) => PASTS[a] !== b).map(([a, b]) => `${a} does not ask for ${b}`),
    ...Object.entries(PASTS).flatMap(([a, b]) => [a, b].filter(w => !wordRe(w).test(`and the ${w} was`)).map(w => `${w} is dropped by its own filter`))]);
  check('verse search: "wife" asks for "wives" too, and man/men, woman/women, foot/feet, tooth/teeth', !PLURALS || !wordRe ? ['PLURALS or wordRe not found in js/views/surahs.js'] : [
    ...[['man', 'men'], ['woman', 'women'], ['wife', 'wives'], ['foot', 'feet'], ['tooth', 'teeth']].filter(([a, b]) => PLURALS[a] !== b).map(([a, b]) => `${a} does not ask for ${b}`),
    ...Object.entries(PLURALS).flatMap(([a, b]) => [a, b].filter(w => !wordRe(w).test(`and the ${w} was`)).map(w => `${w} is dropped by its own filter`))]);

  // a verse by its surah's name, as a teacher or a khuṭbah names it, spelled as the surah list forgives it (reviews 136, 137);
  // the search's own functions, read from the page's code, on the real surah list
  const qa = sv.indexOf('  /* a page of the 604-page mushaf'), qb = sv.indexOf('  function knownPicker');
  const vq = qa < 0 || qb < 0 ? null : new Function(sv.slice(qa, qb) + '; return verseQuery;')();
  const asked = { 'kahf 10': '18:10', 'al-kahf 10': '18:10', 'surat al-baqarah, verse 255': '2:255', 'yasin 58': '36:58', 'nas 3': '114:3', 'an-nasr 3': '110:3',
    'rehman 13': '55:13', 'yaseen 1': '36:1', 'anbiya 30': '21:30', 'kauthar 1': '108:1', 'kafiroon 6': '109:6', 'baqarah versículo 255': '2:255', 'surata al-mulk 1': '67:1', 'amma 1': '78:1', 'mumin 3': '40:3',
    '36 58': '36:58', '2:255': '2:255', '18:1-10': '18:1-10', '18:1–10': '18:1-10', 'kahf 1-10': '18:1-10', 'al-kahf 1–10': '18:1-10', 'surah 18 1-10': '18:1-10',
    'mulk 1 - 5': '67:1-5', '67:1-5': '67:1-5', 'al-kahf 10': '18:10', 'surah 18 10': '18:10', '18:10-1': '-', '18:10-10': '18:10',
    'al-kahf, verses 1-10': '18:1-10', 'kahf 1 to 10': '18:1-10', 'kahf 1 a 10': '18:1-10', 'kahf 1 até 10': '18:1-10', 'sura 2, 255': '2:255', '3:190-3:200': '3:190-200',
    'al-imran 190 to 200': '3:190-200', 'surah 18 verse 10': '18:10', '18, verses 1-10': '18:1-10', 'kahf versiculos 1-10': '18:1-10', 'kahf ayat 1-10': '18:1-10', 'nas aya 3': '114:3', '112 aya 3': '112:3', 'al-asr aya 2': '103:2', 'surah nas ayas 1-3': '114:1-3', 'aya 3': '-', '3:190-4:5': '-', 'nas a 3': '-', 'moses 5': '-', 'surah 18': '-', 'page 50': '-', 'juz 30': '-', 'mulk': '-', 'the 3': '-', 'there 3': '-', 'allah 5': '-' };
  check('verse search by name: "kahf 10", "rehman 13", "yaseen 1", "baqarah versículo 255" open the verse, "kahf 1-10" verses 1–10 (not 18:110), "nas aya 3" 114:3; "surah 18", "page 50", "moses 5", "there 3" do not', !vq ? ['verseQuery not found in js/views/surahs.js'] :
    Object.entries(asked).map(([q, want]) => { const r = vq(q, index), got = r ? r.n + ':' + r.v + (r.to ? '-' + r.to : '') : '-'; return got !== want && `"${q}" gives ${got}, not ${want}`; }));

  // a verse by how it sounds (review 146): what the imam recites, typed as heard, in either of the app's spellings or none;
  // English phrases and short words find nothing. And the file it searches is the verses as the app spells them now
  const [soundIndex, soundFind, soundAsked] = qa < 0 || qb < 0 ? [] : new Function(sv.slice(qa, qb) + '; return [soundIndex, soundFind, soundAsked];')();
  const soundFile = JSON.parse(rd('data/sound/verses.json')), soundNow = require('./build_sound.js').sound();
  const heardAs = { 'qul huwa allahu ahad': '112:1', "inna a'tayna": '108:1', 'inna ataynaka al kawthar': '108:1', 'alhakumu takathur': '102:1', bismillah: '1:1',
    "qul a'udhu bi rabbil falaq": '113:1', 'qul aʿúdhu birobbi l-falaq': '113:1', 'idha jaa nasrullah': '110:1', 'li ilafi quraysh': '106:1', 'qul huwa llāhu aḥad': '112:1', 'qul huwa llóhu ahad': '112:1', 'inna a’tayna': '108:1', 'Qul huwa Allahu ahad.': '112:1', 'قل هو الله احد': '-', 'inna anzalnahu fi laylatil qadr': '97:1',
    'maliki yawmiddin': '1:4', 'iyyaka nabudu': '1:5', 'sirat alladhina': '1:7', 'allahu la ilaha illa huwal hayyul qayyum': '2:255', 'tabarakalladhi biyadihil mulk': '67:1',
    'patience': '-', 'fear allah': '-', 'the day of judgement': '-', 'allah': '-', 'a man': '-', '112 3': '-' };
  check('verse search by sound: "qul huwa allahu ahad" 112:1, "inna a\'tayna" 108:1, "alhakumu takathur" 102:1; "patience", "fear allah", "allah" nothing; data/sound/verses.json as the app spells the verses now (else: node tools/build_sound.js)', !soundFind ? ['soundFind not found in js/views/surahs.js'] : [
    JSON.stringify(soundFile) !== JSON.stringify(soundNow) && 'data/sound/verses.json is out of date: node tools/build_sound.js, then python3 tools/stamp.py',
    ...(idx => Object.entries(heardAs).map(([q, want]) => { const r = soundAsked(q) && soundFind(idx, q)[0], got = r ? r.n + ':' + r.v : '-'; return got !== want && `"${q}" first gives ${got}, not ${want}`; }))(soundIndex(soundFile))]);

  // "What comes next?" after a verse that comes again (Al-Kāfirūn 3 and 5): the verses before it make the place one only,
  // so what follows its other copy is a wrong answer for a reason you can see (review 113: it was marked wrong with no clue)
  const ci = sv.indexOf('function placeCue(texts, v) {');
  const placeCue = ci < 0 ? null : new Function(sv.slice(ci, sv.indexOf('\n  }\n', ci) + 4) + '; return placeCue;')();
  const textsOf = d => d.verses.map(x => (x.words || x.ar.split(' ')).join(' '));
  check('What comes next?: a verse that comes again shows the verses before it, enough to be one place (3 at most), Al-Kāfirūn 3 and 5 one each, 112:1 none', !placeCue ? ['placeCue not found in js/views/surahs.js'] : [
    ...docs.flatMap((d, i) => { const t = textsOf(d), bad = []; for (let v = 1; v < t.length; v++) { const c = placeCue(t, v); if (c < 0 || c > 3) bad.push(`${index[i].n}:${v} ${c}`); } return bad; }),
    ...[[109, 3, 1], [109, 5, 1], [109, 4, 0], [112, 1, 0], [55, 13, 1]].filter(([n, v, c]) => placeCue(textsOf(docs[n - 1]), v) !== c).map(([n, v, c]) => `${n}:${v} shows ${placeCue(textsOf(docs[n - 1]), v)}, not ${c}`)]);

  // in Portuguese, on text without its accents: the word and its plural, typed with or without accents, not a longer word
  const pi = sv.indexOf('const plain = '), pj = sv.indexOf('async function ptMatches');
  const [unaccent, ptWordRe] = pi < 0 || pj < 0 ? [] : new Function(sv.slice(pi, pj) + '; return [plain, ptWordRe];')();
  const ptFinds = { paciência: ['paciência', 'Paciência'], paciencia: ['paciência'], oração: ['oração', 'orações'], oracao: ['orações'], homem: ['homens'], animal: ['animais'], pai: ['pai', 'pais'], mulher: ['mulheres'], 'boas obras': ['boas obras'] };
  const ptMisses = { mar: ['Maria', 'marido', 'amar'], pai: ['paixão'], paciência: ['pacientes'], fe: ['feito'] };
  check('verse search in Portuguese: with or without accents, the word and its plural, not a longer word (mar, not Maria)', !ptWordRe ? ['ptWordRe not found in js/views/surahs.js'] : [
    ...Object.entries(ptFinds).flatMap(([q, ws]) => ws.filter(w => !ptWordRe(q).test(unaccent(`e o ${w}, foi`))).map(w => `${q} misses "${w}"`)),
    ...Object.entries(ptMisses).flatMap(([q, ws]) => ws.filter(w => ptWordRe(q).test(unaccent(`e o ${w}, foi`))).map(w => `${q} finds "${w}"`))]);

  // only what the site uses is in the repository, so only that is published: test screenshots have slipped in three times
  // (learn-span.png, ux2/, ptsearch/more.png, 298 KB on the live site). Every tracked file sits where the site's files do
  const tracked = require('child_process').execFileSync('git', ['ls-files'], { cwd: require('path').join(__dirname, '..'), encoding: 'utf8' }).split('\n').filter(Boolean);
  const TOP = ['.gitignore', '.nojekyll', 'BACKLOG.md', 'BACKLOG-done.md', 'CLAUDE.md', 'README.md', 'index.html', 'manifest.webmanifest', 'sw.js', 'version.json'];
  const DIRS = /^(img|audio|fonts|data|js|css|tools|\.github)\//;
  check('the repository holds only the site and its tools: no screenshot or stray file anywhere (pictures only in img/)',
    tracked.filter(f => !(TOP.includes(f) || DIRS.test(f)) || (/\.(png|jpe?g|gif|webp|webm|mp4)$/i.test(f) && !/^img\//.test(f))).map(f => f + ' should not be in the repository'));

  // the phone keeps a script, the stylesheet or the keep-alive sound by its address and asks again only when the address
  // changes (sw.js): each address must carry the hash of the file as it is now, so a release never leaves an old copy
  const sha = f => require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 12);
  const idx = rd('index.html'), fvm = idx.match(/window\.FILE_VERSION = (\{[^}]*\})/), fv = fvm ? JSON.parse(fvm[1]) : {};
  const tags = [...idx.matchAll(/(?:href|src)="((?:css|js)\/[^"?]+)(?:\?v=(\w+))?"/g)].map(m => [m[1], m[2]]);
  // index.html's own small scripts (the versions, the early surah list): one slip and nothing else runs
  check("index.html's inline scripts parse", [...idx.matchAll(/<script>([\s\S]*?)<\/script>/g)].flatMap((m, i) => { try { new vm.Script(m[1]); return []; } catch (e) { return [`inline script ${i + 1}: ${e.message}`]; } }));
  check('every script, the stylesheet and the files loaded later carry the hash of their content (else: python3 tools/stamp.py)', [
    ...(fvm ? [] : ['index.html has no window.FILE_VERSION']),
    ...tags.filter(([f, v]) => v !== sha(f)).map(([f]) => f + ' has an old hash'),
    ...Object.entries(fv).filter(([f, v]) => !fs.existsSync(path.join(ROOT, f)) || v !== sha(f)).map(([f]) => f + ' in FILE_VERSION has an old hash'),
    ...tracked.filter(f => /^(js|css|audio)\//.test(f) && !tags.some(([t]) => t === f) && !(f in fv)).map(f => f + ' has no hash')]);

  console.log(failed ? `${failed} check${failed > 1 ? 's' : ''} failed` : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
