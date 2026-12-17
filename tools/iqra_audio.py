#!/usr/bin/env python3
"""Make sure every Iqra row that can be heard sounds the way the row teaches.

    python3 tools/iqra_audio.py          (after tools/build_iqra.py; fixes data/iqra.json in place)
    python3 tools/iqra_audio.py --check  (changes nothing; exits 1 if a row would change)

A row's ref is surah:verse:word (Quran.com's numbering). The page plays it by that place: a single word as
Quran.com's recording of it, and words read together, or a word read with a stop, cut from al-Husari's
recitation of the verse (js/quran.js Q.audio.span). So a place is kept only when
  - the words there are the row's words, vowels included (the mushaf's tanwin forms and Iqra's added sukun and
    dropped first shadda count as the same), and
  - for a cut, al-Husari reads them as the row teaches, by his word timings from Quran.com:
      joined (idgham, ikhfa, iqlab, Allah after a vowel): under 300 ms between the words;
      stopping (waqf-*, sign-*): the verse ends there, or he pauses at least 300 ms after the last word.
Otherwise another place in the Quran with the same words that passes is used (the row's verse first), and
if there is none the row keeps only surah:verse: it stays on its page, with nothing to play.
The rows themselves and their order are never changed. Timings are fetched once into a cache folder
(ALIF_TIMINGS, default: the system temp folder)."""
import json, os, re, subprocess, sys, tempfile, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.environ.get('ALIF_TIMINGS') or os.path.join(tempfile.gettempdir(), 'alif-husary-timings')
HUSARY = 6            # Quran.com's recitation id for al-Husari (js/quran.js RECITER husary.qcom)
GAP = 300             # ms: a pause you hear

TAN = {'\u065e': '\u064c', '\u0656': '\u064d', '\u0657': '\u064b', '\u08f0': '\u064b', '\u08f1': '\u064c', '\u08f2': '\u064d'}
WAQF = set(chr(c) for c in range(0x06D6, 0x06DD)) | {'\u06DE', '\u06E9'}


def same_text(w):
    """a word as the row compares it: pause signs off, one form of each tanwin, sukun in either form or none"""
    w = ''.join(TAN.get(c, c) for c in w if c not in WAQF)
    w = w.replace('\u064f\u06e2', '\u064c').replace('\u0650\u06ed', '\u064d').replace('\u064e\u06e2', '\u064b').replace('\u064b\u06e2', '\u064b')
    w = w.replace('\u0652', '').replace('\u06e1', '').replace('\u06e2', '').replace('\u06ed', '')
    return re.sub(r'^((?:[وفبل][\u064e\u0650])?.)\u0651', r'\1', w)   # a phrase never starts doubled


docs = {}
def verse(n, v):
    if n not in docs:
        docs[n] = json.load(open(os.path.join(ROOT, 'data', 'quran', f'{n}.json'), encoding='utf-8'))
    vd = docs[n]['verses'][v - 1]
    words, qmap = vd.get('words') or vd['ar'].split(' '), vd.get('qmap')
    return [words[qmap[i]] for i in range(len(qmap))] if qmap else words   # by Quran.com's numbering


timings = {}
def husary(n):
    """{verse: {word (from 1): (start, end) in ms}}"""
    if n in timings:
        return timings[n]
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, f'{n}.json')
    if not os.path.exists(path) or os.path.getsize(path) < 100:
        url = f'https://api.quran.com/api/v4/recitations/{HUSARY}/by_chapter/{n}?per_page=300&fields=segments'
        subprocess.run(['curl', '-sf', '--retry', '3', '-o', path, url], check=True)
    out = {}
    for f in json.load(open(path))['audio_files']:
        v = int(f['verse_key'].split(':')[1])
        out[v] = {}
        for s in f.get('segments') or []:
            if len(s) >= 4:
                out[v].setdefault(s[1], (s[2], s[3]))
    timings[n] = out
    return out


def gap_after(n, v, w):
    t = husary(n).get(v, {})
    return t[w + 1][0] - t[w][1] if w in t and w + 1 in t else None


def heard_right(n, v, w, count, stop):
    """al-Husari reads the count words from w as the row teaches"""
    for k in range(count - 1):                       # words shown together are read together
        g = gap_after(n, v, w + k)
        if g is None or g >= GAP:
            return False
    if not stop:
        return True
    last = w + count - 1
    if last >= len(verse(n, v)):
        return True                                  # the end of the verse
    g = gap_after(n, v, last)
    return g is not None and g >= GAP


places = None
def everywhere(key):
    global places
    if places is None:
        places = {}
        for n in range(1, 115):
            for v in range(1, len(json.load(open(os.path.join(ROOT, 'data', 'quran', f'{n}.json')))['verses']) + 1):
                seq = [same_text(x) for x in verse(n, v)]
                for i in range(len(seq)):
                    for L in (1, 2, 3):
                        if i + L <= len(seq):
                            places.setdefault(tuple(seq[i:i + L]), []).append((n, v, i + 1))
    return places.get(key, [])


def place(words, ref, rule, cut):
    """the ref to keep for a row: its own place if right, else another, else surah:verse alone"""
    n, v = map(int, ref.split(':')[:2])
    key = tuple(same_text(x) for x in words)
    stop = rule.startswith('waqf') or rule.startswith('sign')
    def fits(pn, pv, pw):
        return tuple(same_text(x) for x in verse(pn, pv)[pw - 1:pw - 1 + len(words)]) == key and \
            (not cut or heard_right(pn, pv, pw, len(words), stop))
    here = [p for p in everywhere(key) if p[:2] == (n, v)]
    for p in here + [p for p in everywhere(key) if p[:2] != (n, v)][:40]:
        if fits(*p):
            return '%d:%d:%d' % p
    return f'{n}:{v}'


def main():
    check = '--check' in sys.argv
    path = os.path.join(ROOT, 'data', 'iqra.json')
    d = json.load(open(path, encoding='utf-8'))
    changed, silent, total = [], 0, 0
    for sec in ('words', 'phrases'):
        for rule, rows in d[sec].items():
            stop = rule.startswith('waqf') or rule.startswith('sign')
            for row in rows:
                words = row[0] if isinstance(row[0], list) else [row[0]]
                cut = sec == 'phrases' and (len(words) > 1 or stop)       # js/views/practice.js hearIq
                new = place(words, row[1], rule, cut)
                total += 1
                if new.count(':') == 1:
                    silent += 1
                if new != row[1]:
                    changed.append((rule, ' '.join(words), row[1], new))
                    row[1] = new
    for c in changed:
        print('%-14s %-28s %-10s -> %s' % c)
    print(f'{total} rows; {len(changed)} changed; {silent} with nothing to play')
    if check:
        sys.exit(1 if changed else 0)
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(d, fh, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
