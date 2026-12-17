"""Builds data/iqra.json: real Quran examples for each lesson of the Iqra books (books 3 to 6).

Books 1 and 2 (single letters, joined letters, long ā) are generated in the browser. From book 3 on,
the books practise with real words and phrases, so this script finds them in the Quran text:

  words    one word read on its own, filtered by what the lesson allows and what it must contain
           (book 3: kasra, ḍamma, long ī / ū …  book 4: tanwīn, sukūn, qalqala …  book 5: al-, shadda …)
  phrases  two or three words read together, for rules that happen between words
           (idghām, iqlāb, ikhfāʾ, stopping at the end of a verse, the name Allah, pause signs …)

Usage: python3 tools/build_iqra.py   (reads data/quran/*.json, writes data/iqra.json)
Then: python3 tools/iqra_audio.py   (keeps a row's word place only where it sounds as the row teaches)
Note: the Quran data changed on Dec 14-15 after the last build, so a fresh build now changes some rows on
pages already read (it adds linking forms like قَدِ); compare before releasing one.
"""
import json, os, random, re, collections, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_words import units, alone, LETTER, FATHA, KASRA, DAMMA, TANWIN, SUKUN, SHADDA, DAGGER, PAUSE  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SILENT, MADDAH, SMALL_WAW, SMALL_YAA, IQLAB, IQLAB_LOW = 'ْ', 'ٓ', 'ۥ', 'ۦ', 'ۢ', 'ۭ'
FATHATAN, KASRATAN, DAMMATAN = 'ً', 'ٍ', 'ٌ'
OPEN = {'ٗ': FATHATAN, 'ٖ': KASRATAN, 'ٞ': DAMMATAN}
ALL_TANWIN = set(TANWIN)
VOWELS = (FATHA, KASRA, DAMMA)
QALQALA = {'baa', 'jeem', 'daal', 'Taa', 'qaaf'}
IKHFA = 'تثجدذزسشصضطظفقك'
SIGNS = {'ۘ': 'meem', 'ۗ': 'qila', 'ۚ': 'jeem', 'ۙ': 'la', 'ۖ': 'sila', 'ۛ': 'dots'}
DISJOINED = {'الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن'}
MARKS_RE = re.compile('[ً-ٰٟۖ-ۭ]')


def has_vowel(m):
    return any(c in m for c in VOWELS) or any(c in ALL_TANWIN for c in m)


def feats(w):
    """What a word (as read on its own) uses: vowels, long vowels, tanwīn, sukūn on which letters…"""
    U = units(w)
    f = set()
    for i, (b, m) in enumerate(U):
        prev = U[i - 1] if i else None
        nxt = U[i + 1] if i + 1 < len(U) else None
        lid = LETTER.get(b, '?')
        if FATHA in m: f.add('a')
        if KASRA in m: f.add('i')
        if DAMMA in m: f.add('u')
        if FATHATAN in m: f.add('an')
        if KASRATAN in m: f.add('in')
        if DAMMATAN in m: f.add('un')
        if SHADDA in m:
            f.add('shadda')
            if b in 'نم' and i > 0: f.add('ghunnah')
        if MADDAH in m: f.add('madd')
        if SUKUN in m:
            f.add('sukun'); f.add('sk:' + lid)
            if b == 'ي' and prev and FATHA in prev[1]: f.add('ay')
            if b == 'و' and prev and FATHA in prev[1]: f.add('aw')
            if b == 'ل' and prev and prev[0] == 'ٱ': f.add('qamar')
        if DAGGER in m:
            f.add('ā'); f.add('maqsura' if b == 'ى' else 'dagger')
        if SMALL_WAW in m: f.add('ū'); f.add('silah'); f.add('silah-u')
        if SMALL_YAA in m: f.add('ī'); f.add('silah'); f.add('silah-i')
        if SILENT in m:
            f.add('silentAlif' if b == 'ا' and prev and prev[0] == 'و' else 'other')
        if b == 'ة':
            f.add('taM')
            if KASRA in m or KASRATAN in m: f.add('taM-i')
        if b == 'ٱ': f.add('wasl')
        if b == 'ـ' or b == 'آ' or any(c in m for c in 'ٕٜۭٔ۠ۢۤۧۨ'):
            f.add('other')
        if not has_vowel(m) and not any(c in m for c in (SUKUN, SHADDA, DAGGER, MADDAH, SILENT, SMALL_WAW, SMALL_YAA)):
            if b == 'ا' and prev and FATHA in prev[1]: f.add('ā')
            elif b == 'ا' and prev and FATHATAN in prev[1] and i == len(U) - 1: pass
            elif b == 'ى' and prev and FATHA in prev[1]: f.add('ā'); f.add('maqsura')
            elif b == 'و' and prev and DAMMA in prev[1]: f.add('ū')
            elif b == 'ي' and prev and KASRA in prev[1]:
                f.add('ī')
                if i == len(U) - 1: f.add('end-ī')
            elif b == 'ل' and prev and prev[0] == 'ٱ' and nxt and SHADDA in nxt[1]: f.add('shams')
            elif b == 'ل' and nxt and nxt[0] == 'ل' and SHADDA in nxt[1]: f.add('allah')
            elif b == 'ٱ': pass
            else: f.add('other')
    bare = MARKS_RE.sub('', w)
    if re.search('(^|[وفب])?ٱ?لله', bare) and 'لله' in bare: f.add('allah')
    return f


BOOK3 = {'a', 'i', 'u', 'ā', 'ī', 'ū', 'maqsura', 'taM', 'taM-i', 'silah', 'silah-i', 'silah-u', 'silentAlif', 'end-ī'}
BOOK4 = BOOK3 | {'an', 'in', 'un', 'sukun', 'ay', 'aw', 'dagger', 'qamar-no'} | {'sk:' + l for l in set(LETTER.values())}
BOOK5 = BOOK4 | {'shadda', 'wasl', 'qamar', 'shams', 'allah', 'madd', 'ghunnah'}

# lesson → (allowed features, the lesson's own feature: at least one of these must be there)
WORD_RULES = {
    'b3-i-short': ({'a', 'i'}, {'i'}),
    'b3-i': ({'a', 'i', 'ā', 'maqsura'}, {'i'}),
    'b3-ii': ({'a', 'i', 'ā', 'maqsura', 'ī', 'end-ī'}, {'ī'}),
    'b3-hi': ({'a', 'i', 'ā', 'maqsura', 'ī', 'end-ī', 'silah', 'silah-i'}, {'silah-i'}),
    'b3-ti': ({'a', 'i', 'ā', 'maqsura', 'ī', 'end-ī', 'taM', 'taM-i', 'silah', 'silah-i'}, {'taM'}),
    'b3-fi': ({'a', 'i', 'ā', 'maqsura', 'ī', 'end-ī'}, {'end-ī'}),
    'b3-ai': ({'a', 'i', 'ā', 'maqsura', 'ī', 'end-ī', 'taM', 'taM-i', 'silah', 'silah-i'}, {'i'}),
    'b3-u-short': (BOOK3 - {'ū', 'silah-u', 'silentAlif'}, {'u'}),
    'b3-uu': (BOOK3 - {'silah-u', 'silentAlif'}, {'ū'}),
    'b3-wa': (BOOK3, {'silentAlif'}),
    'b3-hu': (BOOK3, {'silah-u'}),
    'b3-all': (BOOK3, {'a', 'i', 'u'}),
    'b4-an': (BOOK3 | {'an'}, {'an'}),
    'b4-in': (BOOK3 | {'an', 'in'}, {'in'}),
    'b4-un': (BOOK3 | {'an', 'in', 'un'}, {'un'}),
    'b4-tanwin': (BOOK3 | {'an', 'in', 'un', 'dagger'}, {'an', 'in', 'un'}),
    'b4-ay': (BOOK4 - {'aw'}, {'ay'}),
    'b4-aw': (BOOK4, {'aw'}),
    'b4-m': (BOOK4, {'sk:meem'}),
    'b4-n': (BOOK4, {'sk:noon'}),
    'b4-qalqala': (BOOK4, {'sk:' + l for l in QALQALA}),
    'b4-sukun': (BOOK4, {'sk:' + l for l in set(LETTER.values()) - QALQALA - {'meem', 'noon'}}),
    'b4-hamza-ayn': (BOOK4, {'sk:alif', 'sk:hamza', 'sk:ayn', 'sk:kaaf', 'sk:qaaf'}),
    'b4-all': (BOOK4, {'sukun', 'an', 'in', 'un'}),
    'b5-qamar': (BOOK5 - {'shams', 'shadda', 'allah', 'madd'}, {'qamar'}),
    'b5-madd': (BOOK5, {'madd'}),
    'b5-shams': (BOOK5 - {'madd'}, {'shams'}),
    'b5-ghunnah': (BOOK5 | {'ghunnah'}, {'ghunnah'}),
    'b5-shadda': (BOOK5, {'shadda'}),
    'b5-all': (BOOK5 | {'other', 'silah', 'silah-i', 'silah-u'}, {'shadda', 'qamar', 'shams', 'madd'}),
}


def pick(cands, n, seed, key=None):
    """up to n examples: no duplicates, short and common first, then a fixed shuffle"""
    seen, out = set(), []
    for c in cands:
        k = key(c) if key else c[0]
        if k in seen:
            continue
        seen.add(k)
        out.append(c)
    random.Random(seed).shuffle(out)
    return out[:n]


def end_vowel(w):
    U = units(w)
    while U and U[-1][0] in 'اىو' and not has_vowel(U[-1][1]) and SHADDA not in U[-1][1]:
        U = U[:-1]                      # skip long-vowel letters and tanwīn seats
    if not U: return None
    m = U[-1][1]
    if any(c in m for c in ALL_TANWIN) or any(c in m for c in OPEN): return 'n'
    if KASRA in m: return 'i'
    if FATHA in m or DAGGER in m: return 'a'
    if DAMMA in m: return 'u'
    if SUKUN in m: return 'o'
    return None


RARE_STOPS = {'waqf-nn', 'waqf-qalqala', 'waqf-2sukun', 'waqf-hamza-an'}


def stop_kind(clean):
    """how a word changes when you stop on it"""
    U = units(clean)
    lb, lm = U[-1]
    pb, pm = U[-2]
    tan_fath = lambda m: FATHATAN in m or '\u0657' in m
    if lb == 'ة':
        return 'waqf-taM'
    if lb == 'ء' and tan_fath(lm):
        return 'waqf-hamza-an'
    if lb == 'ا' and tan_fath(pm):
        return 'waqf-hamza-an' if pb == 'ء' else 'waqf-an'
    if SHADDA in lm and LETTER.get(lb) in QALQALA:
        return 'waqf-qalqala'
    if SHADDA in lm and lb in 'نم' and has_vowel(lm):
        return 'waqf-nn'
    if lb not in 'اوى' and has_vowel(lm) and not any(c in lm for c in ALL_TANWIN):
        return 'waqf-2sukun' if SUKUN in pm else 'waqf-sukun'
    return None


def ends_noon_or_tanwin(w):
    """the word ends in tanwīn or a noon without a vowel (the cases for idghām, iqlāb and ikhfāʾ)"""
    U = units(w)
    if not U: return False
    last = U[-1]
    if last[0] in 'اى' and len(U) > 1 and not has_vowel(last[1]):
        last = U[-2]
    m = last[1]
    if any(c in m for c in ALL_TANWIN) or any(c in m for c in OPEN): return True
    return last[0] == 'ن' and not has_vowel(m) and SHADDA not in m


def starts(w, letters, shadda=None):
    U = units(w)
    if not U: return False
    b, m = U[0]
    if b not in letters: return False
    if shadda is True: return SHADDA in m
    if shadda is False: return SHADDA not in m
    return True


def drop_first_shadda(w):
    i = 1
    while i < len(w) and MARKS_RE.match(w[i]):
        i += 1
    return w[0] + w[1:i].replace('\u0651', '') + w[i:]


def main():
    words = collections.defaultdict(list)      # rule → [[ar, ref, freq]]
    phrases = collections.defaultdict(list)    # rule → [[[w1, w2…], ref]]
    freq = collections.Counter()
    verses, qmaps = {}, {}
    for n in range(1, 115):
        doc = json.load(open(os.path.join(ROOT, 'data', 'quran', f'{n}.json')))
        verses[n] = [v.get('words') or v['ar'].split(' ') for v in doc['verses']]
        qmaps[n] = [v.get('qmap') for v in doc['verses']]
        for ws in verses[n]:
            for w in ws:
                if ' ' not in w:
                    freq[alone(w)] += 1

    # where a word is, as Quran.com numbers a verse's words (from 1): its recording of that word can then be played
    def at(n, vi, i):
        m = qmaps[n][vi]
        return f'{n}:{vi + 1}:{(m.index(i) if m and i in m else i) + 1}'

    # ---- single words ----
    seen = set()
    for n in range(1, 115):
        for vi, ws in enumerate(verses[n]):
            for wi, w in enumerate(ws):
                if ' ' in w:
                    continue
                a = alone(w)
                if a in seen:
                    continue
                seen.add(a)
                letters = [b for b, _ in units(a) if b in LETTER]
                if not 2 <= len(letters) <= 7:
                    continue
                if MARKS_RE.sub('', a) in DISJOINED:
                    continue
                f = feats(a)
                for rule, (allowed, need) in WORD_RULES.items():
                    used = f - {'wasl'} if 'wasl' in allowed else f
                    if used <= allowed and f & need:
                        words[rule].append([a, at(n, vi, wi), freq[a]])

    # ---- phrases: two words in a row inside a verse ----
    def add(rule, ws, n, v, i):    # i: where the first word is in the verse
        if rule.startswith('waqf-'):
            ws = [alone(x) for x in ws]
        elif rule.startswith('sign-'):
            ws = [PAUSE.sub('', x) for x in ws[:-1]] + [re.sub('[\u06DC\u06DD\u06DE\u06E9\u06EC]', '', ws[-1])]
        else:
            ws = [PAUSE.sub('', x) for x in ws]
        phrases[rule].append([ws, at(n, v - 1, i)])

    for n in range(1, 115):
        for vi, ws in enumerate(verses[n]):
            v = vi + 1
            last = len(ws) - 1
            for i, w in enumerate(ws):
                if ' ' in w:
                    continue
                clean = PAUSE.sub('', w)
                nxt = PAUSE.sub('', ws[i + 1]) if i < last and ' ' not in ws[i + 1] else None
                sign = next((SIGNS[c] for c in w if c in SIGNS), None)
                # stopping: at the end of a verse, or at a pause sign that allows it
                stop_here = i == last or any(c in w for c in '\u06D6\u06D7\u06D8\u06DA\u06DB')
                if stop_here and len(units(clean)) >= 2 and MARKS_RE.sub('', clean) not in DISJOINED:
                    kind = stop_kind(clean)
                    if kind and (i == last or kind in RARE_STOPS):
                        add(kind, [clean], n, v, i)
                # pause signs inside a verse
                if sign and i < last:
                    add('sign-' + sign, ws[max(0, i - 1):i + 1], n, v, max(0, i - 1))
                if not nxt:
                    continue
                if ends_noon_or_tanwin(clean):
                    if starts(nxt, 'نم', True): add('idgham-nm', [clean, nxt], n, v, i)
                    elif starts(nxt, 'و'): add('idgham-w', [clean, nxt], n, v, i)
                    elif starts(nxt, 'ي'): add('idgham-y', [clean, nxt], n, v, i)
                    elif starts(nxt, 'ر', True): add('idgham-r', [clean, nxt], n, v, i)
                    elif starts(nxt, 'ل', True): add('idgham-l', [clean, nxt], n, v, i)
                    elif starts(nxt, IKHFA, False):
                        add('ikhfa-' + units(nxt)[0][0], [clean, nxt], n, v, i)
                if (IQLAB in clean or IQLAB_LOW in clean) and starts(nxt, 'ب'):
                    add('iqlab', [clean, nxt], n, v, i)
                U = units(clean)
                if U and U[-1][0] == 'م' and not has_vowel(U[-1][1]) and SHADDA not in U[-1][1] and starts(nxt, 'ب'):
                    add('ikhfa-shafawi', [clean, nxt], n, v, i)
                # the name Allah after a vowel: heavy after a or u, light after i
                if re.match('^\u0671\u0644\u0644\u0651\u064e\u0647', nxt):
                    e = end_vowel(clean)
                    if e in ('a', 'u'): add('allah-heavy', [clean, nxt], n, v, i)
                    elif e in ('i', 'n'): add('allah-light', [clean, nxt], n, v, i)
            # ikhfāʾ and iqlāb inside one word: a noon with no mark before one of the letters
            for j, w in enumerate(ws):
                U = units(PAUSE.sub('', w))
                for k in range(len(U) - 1):
                    b, m = U[k]
                    if b == 'ن' and not has_vowel(m) and not any(c in m for c in (SUKUN, SHADDA, SILENT)):
                        nb = U[k + 1][0]
                        if IQLAB in m and nb == 'ب':
                            add('iqlab', [PAUSE.sub('', w)], n, v, j)
                        elif nb in IKHFA and SHADDA not in U[k + 1][1]:
                            add('ikhfa-' + nb, [PAUSE.sub('', w)], n, v, j)

    # single-word lessons that read better from a verse start (Allah heavy at the start, light words)
    for n in range(1, 115):
        for vi, ws in enumerate(verses[n]):
            for wi, w in enumerate(ws):
                c = PAUSE.sub('', w)
                bare = MARKS_RE.sub('', c).replace('ٱ', 'ا')
                if bare in ('بالله', 'لله', 'ولله', 'فلله', 'تالله'):
                    phrases['allah-light'].append([[c], at(n, vi, wi)])
                elif bare in ('والله', 'فالله'):
                    phrases['allah-heavy'].append([[c], at(n, vi, wi)])

    out = {'words': {}, 'phrases': {}}
    for rule, rows in words.items():
        rows.sort(key=lambda r: (-r[2], len(r[0])))
        common = rows[:400]
        out['words'][rule] = [r[:2] for r in pick(common, 120, rule)]
    madd_lazim = [r for r in words.get('b5-madd', []) if re.search('[اوي]ٓ[^ً-ٰٟ]*[ء-ي][ّۡ]', r[0])]
    out['words']['b5-madd-lazim'] = [r[:2] for r in pick(sorted(madd_lazim, key=lambda r: -r[2]), 80, 'lazim')]
    for rule, rows in phrases.items():
        rows.sort(key=lambda r: (sum(len(x) for x in r[0]), r[1].rsplit(':', 1)[0]))   # by surah:verse, as before positions
        out['phrases'][rule] = pick(rows[:600], 80, rule, key=lambda r: ' '.join(r[0]))

    # whole verses read at the end of books 5 and 6, and the letters that open some surahs
    out['verses'] = {}
    for key, (n, a, b) in {'23:1-11': (23, 1, 11), '31:12-19': (31, 12, 19), '2:285-286': (2, 285, 286)}.items():
        out['verses'][key] = [[[PAUSE.sub('', x) for x in verses[n][v - 1]], f'{n}:{v}'] for v in range(a, b + 1)]
    opening = []
    for n in range(1, 115):
        first = verses[n][0] + (verses[n][1] if n == 42 else [])     # عٓسٓقٓ is the second verse of Ash-Shūrā
        for k in range(len(first) if n == 42 else min(2, len(first))):
            if MARKS_RE.sub('', first[k]) in DISJOINED and '\u0653' in first[k] or MARKS_RE.sub('', first[k]) == 'طه' and k == 0:
                w = PAUSE.sub('', first[k])
                if w not in [o[0][0] for o in opening]:
                    v = 2 if n == 42 and k >= len(verses[n][0]) else 1   # the words of 42:2 come after those of 42:1
                    opening.append([[w], at(n, v - 1, k - (len(verses[n][0]) if v == 2 else 0))])
    out['phrases']['muqattaat'] = opening

    # linking forms alone (مَنِ, قَدِ): drop them when the plain form (مَنۡ) is among the words too
    forms = {row[0] for lst in out['words'].values() for row in lst}
    for k in out['words']:
        out['words'][k] = [row for row in out['words'][k] if not (row[0][-1:] in '\u064E\u064F\u0650' and row[0][:-1] + '\u06E1' in forms)]

    # a phrase never starts doubled: that shadda comes from the word before, which is not shown (مِّن → مِن)
    for lst in out['phrases'].values():
        for it in lst:
            it[0][0] = drop_first_shadda(it[0][0])

    path = os.path.join(ROOT, 'data', 'iqra.json')
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    print('words:', {k: len(v) for k, v in sorted(out['words'].items())})
    print('phrases:', {k: len(v) for k, v in sorted(out['phrases'].items())})
    print(os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    main()
