"""Builds data/quran/vocab.json: which words each surah uses, so the app can tell you how many words of a
surah you already know from the surahs you have memorized.

Words are compared without vowel marks, and without a leading wa- / fa- ("and", "so") or the article al-,
so ٱلنَّاسِ, وَٱلنَّاسِ and نَاسَ all count as the same word.

Output: { "count": number of distinct words, "surahs": { "1": "id id*count …", … } } with word ids in base 36
(the most widespread words have the smallest ids), "*count" only when a word appears more than once in the surah.

Usage: python3 tools/build_vocab.py
"""
import json, os, re, collections

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
MARKS = re.compile('[ً-ٰٟۖ-ۭـ]')
FOLD = str.maketrans({'ٱ': 'ا', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'ء', 'ئ': 'ء'})


def key(word):
    w = MARKS.sub('', word).translate(FOLD)
    if len(w) > 3 and w[0] in 'وف':
        w = w[1:]
    if len(w) > 4 and w.startswith('ال'):
        w = w[2:]
    return w


def b36(n):
    s = ''
    while True:
        n, r = divmod(n, 36)
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[r] + s
        if not n:
            return s


def main():
    per = {}
    freq = collections.Counter()
    for n in range(1, 115):
        doc = json.load(open(os.path.join(ROOT, 'data', 'quran', f'{n}.json')))
        c = collections.Counter()
        for v in doc['verses']:
            for w in (v.get('words') or v['ar'].split(' ')):
                for part in w.split(' '):
                    k = key(part)
                    if k:
                        c[k] += 1
        per[n] = c
        freq.update(c.keys())
    # most widespread words get the shortest ids
    forms = [w for w, _ in freq.most_common()]
    ids = {w: i for i, w in enumerate(forms)}
    out = {'count': len(forms), 'surahs': {}}
    for n, c in per.items():
        out['surahs'][str(n)] = ' '.join(b36(ids[w]) + (f'*{k}' if k > 1 else '') for w, k in sorted(c.items(), key=lambda x: ids[x[0]]))
    path = os.path.join(ROOT, 'data', 'quran', 'vocab.json')
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    print(len(forms), 'distinct words,', os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    main()
