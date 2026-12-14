"""Builds data/words.json: real words from the Quran for reading practice, graded like the Iqra books.

Each word is taken as written in the Madani mushaf (pause signs removed) and given the lowest
level at which every mark in it has been taught:

  2  joined letters with fatḥa, and the long ā made by alif          كَتَبَ  قَالَ
  3  + kasra and ḍamma, long ī / ū, alif maqṣūra                      قُتِلَ  يَقُولُ  فِيهِ
  4  + tanwīn and sukūn (also a final letter with no mark)            لَكُمۡ  عَلِيمٌ
  5  + shadda, the article al- (moon and sun letters), the name Allah  ٱلۡحَمۡدُ  ٱلرَّحِيمِ
  6  everything else in the mushaf: madd signs, small letters, silent letters…

Usage: python3 tools/build_words.py   (reads data/quran/*.json, writes data/words.json)
"""
import json, re, collections, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

FATHA, DAMMA, KASRA = 'َ', 'ُ', 'ِ'
TANWIN = set('ًٌٍٖٗٞ')       # incl. the mushaf's open tanwīn forms
SUKUN = 'ۡ'
SHADDA = 'ّ'
DAGGER = 'ٰ'
PAUSE = re.compile('[ۖ-ۜ۝۞۩۬]')
LEVEL6_MARKS = set('ْٕٜٓٔ۠ۢۤۥۦۭۧۨ')
MARKS = set('ًٌٍَُِّْٰٕٖٜٓٔٗٞ') | set(chr(c) for c in range(0x06D6, 0x06EE))
LETTER = {
    'ا': 'alif', 'أ': 'alif', 'إ': 'alif', 'ٱ': 'alif', 'آ': 'alif',
    'ب': 'baa', 'ت': 'taa', 'ة': 'taa', 'ث': 'thaa', 'ج': 'jeem', 'ح': 'Haa', 'خ': 'khaa', 'د': 'daal',
    'ذ': 'dhaal', 'ر': 'raa', 'ز': 'zaay', 'س': 'seen', 'ش': 'sheen', 'ص': 'Saad', 'ض': 'Daad', 'ط': 'Taa',
    'ظ': 'Zaa', 'ع': 'ayn', 'غ': 'ghayn', 'ف': 'faa', 'ق': 'qaaf', 'ك': 'kaaf', 'ل': 'laam', 'م': 'meem',
    'ن': 'noon', 'ه': 'haa', 'و': 'waaw', 'ي': 'yaa', 'ى': 'yaa', 'ء': 'hamza', 'ؤ': 'hamza', 'ئ': 'hamza',
}
SUN = set('تثدذرزسشصضطظلن')


def units(word):
    out = []
    for ch in word:
        if ch in MARKS:
            if out:
                out[-1][1] += ch
        elif ch == 'ـ':                 # tatweel carries small letters: always level 6
            out.append(['ـ', ''])
        else:
            out.append([ch, ''])
    return out


def level(word):
    """lowest Iqra level that covers every mark in the word, or None if it should be skipped"""
    U = units(word)
    if not U or any(b not in LETTER and b != 'ـ' for b, _ in U):
        return None
    lv = 2
    for i, (b, m) in enumerate(U):
        prev = U[i - 1] if i else None
        nxt = U[i + 1] if i + 1 < len(U) else None
        if b == 'ـ' or any(c in LEVEL6_MARKS for c in m) or b == 'آ':
            return 6
        if b == 'ٱ':
            if i == 0 and nxt and nxt[0] == 'ل':
                lv = max(lv, 5); continue            # the article al-
            return 6
        if DAGGER in m:
            lv = max(lv, 4)
        if any(c in TANWIN for c in m) or SUKUN in m:
            lv = max(lv, 4)
        if SHADDA in m:
            lv = max(lv, 5)
        if KASRA in m or DAMMA in m:
            lv = max(lv, 3)
        has_vowel = any(c in m for c in (FATHA, DAMMA, KASRA, SUKUN, SHADDA, DAGGER)) or any(c in TANWIN for c in m)
        if has_vowel:
            continue
        # letters that carry no mark
        if b == 'ا':
            if prev and FATHA in prev[1]:
                continue                               # long ā
            if prev and any(c in TANWIN for c in prev[1]) and i == len(U) - 1:
                continue                               # seat of tanwīn fatḥ
            return 6
        if b == 'ى' and prev and (FATHA in prev[1]):
            lv = max(lv, 3); continue                  # long ā written with alif maqṣūra
        if b == 'و' and prev and DAMMA in prev[1]:
            lv = max(lv, 3); continue                  # long ū
        if b == 'ي' and prev and KASRA in prev[1]:
            lv = max(lv, 3); continue                  # long ī
        if b == 'ل' and prev and prev[0] == 'ٱ' and nxt and SHADDA in nxt[1] and nxt[0] in SUN:
            lv = max(lv, 5); continue                  # silent lam before a sun letter
        if b == 'ل' and nxt and SHADDA in nxt[1] and nxt[0] == 'ل':
            lv = max(lv, 5); continue                  # lillāh, allāh
        if i == len(U) - 1 and b not in 'اوىي':
            lv = max(lv, 4); continue                  # final letter read with sukūn
        return 6
    return lv


OPEN_TANWIN = {'ٗ': 'ً', 'ٖ': 'ٍ', 'ٞ': 'ٌ'}
VOWELLED = set('ًٌٍَُِّْٰۡ')


def alone(word):
    """The word as you read it on its own: marks that only matter next to the neighbouring words go.
    - a shadda on the first letter (it comes from the word before: مِّن → مِن)
    - the open tanwīn of idghām / ikhfāʾ becomes plain tanwīn
    - the small meem of iqlāb goes (after tanwīn), or becomes a sukūn (on a bare noon at the end; inside a word it stays)
    - a last letter with no mark is read with sukūn"""
    w = PAUSE.sub('', word).strip()
    w = ''.join(OPEN_TANWIN.get(c, c) for c in w)
    U = units(w)
    if not U:
        return w
    U[0][1] = U[0][1].replace(SHADDA, '')
    to_tanwin = {FATHA: 'ً', KASRA: 'ٍ', DAMMA: 'ٌ'}
    for k, u in enumerate(U):
        # inside the word the small meem stays: يَنۢبُوعًا is always read yambūʿan
        if u[0] == 'ن' and 'ۢ' in u[1] and k < len(U) - 1 and U[k + 1][0] == 'ب':
            continue
        if 'ۢ' in u[1] or 'ۭ' in u[1]:
            m = u[1].replace('ۢ', '').replace('ۭ', '')
            if any(c in TANWIN for c in m):
                pass                                    # tanwīn is already written
            elif any(c in m for c in to_tanwin):
                # one vowel with the small meem is tanwīn turned into m (iqlāb); on its own it is plain tanwīn
                m = ''.join(to_tanwin.get(c, c) for c in m)
            elif u[0] == 'ن':
                m += SUKUN                              # noon sākin turned into m: on its own, just sukūn
            u[1] = m
    last = U[-1]
    if last[0] in LETTER and last[0] not in 'اوىيٱ' and not any(c in VOWELLED for c in last[1]) and not any(c in LEVEL6_MARKS for c in last[1]):
        last[1] += SUKUN
    return ''.join(b + m for b, m in U)


PROPER = {'Allah', 'Lord', 'I', 'Musa', 'Isa', 'Ibrahim', 'Nuh', 'Firaun', 'Harun', 'Yusuf', 'Sulaiman', 'Dawud', 'Maryam',
          'Muhammad', 'Adam', 'Iblis', 'Quran', 'Ismail', 'Ishaq', 'Yaqub', 'Lut', 'Hud', 'Salih', 'Shuaib', 'Yunus', 'Ayyub',
          'Zakariya', 'Yahya', 'Ilyas', 'Jibreel', 'Pharaoh', 'Satan', 'Shaitaan', 'Makkah', 'Madinah', 'Torah', 'Injeel'}


def clean_gloss(g):
    g = (g or '').strip()
    g = re.sub(r'^\((?:is|are|was|were|will be|of|to|for|in|on|by|with|from|the|a|an|it|he|she|they|we|you|do|does|did|be)\)\s*', '', g)
    g = g.strip()
    first = re.split(r'[\s(,]', g, maxsplit=1)[0] if g else ''
    # "And not" → "and not", but "Allah", "Musa" keep their capital
    if g and g[0].isupper() and first not in PROPER and not (len(g) > 1 and g[1].isupper()):
        g = g[0].lower() + g[1:]
    return g


def main():
    found = {}
    for n in range(1, 115):
        doc = json.load(open(os.path.join(ROOT, 'data', 'quran', f'{n}.json')))
        for vi, v in enumerate(doc['verses']):
            words = v.get('words') or v['ar'].split(' ')
            glosses = v.get('w') or []
            qmap = v.get('qmap')
            for wi, w in enumerate(words):
                if ' ' in w:
                    continue
                ar = alone(w)
                if not ar:
                    continue
                lv = level(ar)
                if lv is None:
                    continue
                letters = [LETTER[b] for b, _ in units(ar) if b in LETTER]
                if not (2 <= len(letters) <= 7):
                    continue
                e = found.get(ar)
                if not e:
                    qw = qmap.index(wi) if qmap and wi in qmap else wi
                    e = found[ar] = {'ar': ar, 'lv': lv, 'n': len(letters), 'ids': sorted(set(letters)),
                                     'ref': f'{n}:{vi + 1}:{qw + 1}', 'f': 0, 'g': collections.Counter()}
                e['f'] += 1
                g = clean_gloss(glosses[wi] if wi < len(glosses) else '')
                if g:
                    e['g'][g] += 1
    rows = sorted(found.values(), key=lambda e: (-e['f'], e['ar']))
    by_level = collections.Counter(e['lv'] for e in rows)
    # every word of levels 2 and 3; the most frequent of the others (plenty for practice)
    CAP = {2: 10 ** 6, 3: 10 ** 6, 4: 1400, 5: 1400, 6: 700}
    keep, taken = [], collections.Counter()
    for e in rows:
        if e['n'] > 6 or taken[e['lv']] >= CAP[e['lv']]:
            continue
        taken[e['lv']] += 1
        keep.append(e)
    # a word that only ends in a vowel because the next one starts with hamzat al-waṣl (مَنِ, قَدِ, عَلَيۡكُمُ)
    # is not read that way on its own: drop it when its plain form (مَنۡ) is in the list too
    forms = {e['ar'] for e in keep}
    keep = [e for e in keep if not (e['ar'][-1:] in '\u064E\u064F\u0650' and e['ar'][:-1] + '\u06E1' in forms)]
    # the letters that open some surahs (حمٓ, الٓمٓ, الٓرۡ) carry no short vowel: they are read by their names,
    # which Iqra 6 teaches on their own page, not sounded out as a word
    keep = [e for e in keep if re.search('[\u064B-\u0650]', e['ar'])]
    out = []
    for e in keep:
        gloss = e['g'].most_common(1)[0][0] if e['g'] else ''
        out.append([e['ar'], e['lv'], e['ref'], e['f'], gloss])
    path = os.path.join(ROOT, 'data', 'words.json')
    with open(path, 'w', encoding='utf-8') as fh:   # one compact line: the smallest download
        json.dump({'fields': ['ar', 'level', 'ref', 'freq', 'meaning'], 'words': out}, fh, ensure_ascii=False, separators=(',', ':'))
    print('distinct words by level:', dict(sorted(by_level.items())))
    print('kept', len(out), 'words,', os.path.getsize(path) // 1024, 'KB')
    for lv in range(2, 7):
        sample = [e for e in keep if e['lv'] == lv][:14]
        print(lv, ' '.join(e['ar'] for e in sample))
        print('   letters:', collections.Counter(e['n'] for e in keep if e['lv'] == lv).most_common())


if __name__ == '__main__':
    main()
