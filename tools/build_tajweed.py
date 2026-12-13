"""Build data/tajweed/*.json: tajweed colours for the site's own Quran text.

Source: Quran.com's tajweed markup (text_uthmani_tajweed), one file per surah, fetched with
  for c in $(seq 1 114); do curl -sf "https://api.qurancdn.com/api/qdc/verses/by_chapter/$c?per_page=300&fields=text_uthmani_tajweed" -o SRC/$c.json; done

Quran.com's text spells a few marks differently from ours (sukūn, open tanwīn, the ۞ marker),
so the colours are carried over letter by letter with a sequence alignment onto OUR words:
the text you see never changes, only its colour.

Output per surah: {"v": [verse, ...]}, verse = 0 or [word, ...], word = 0 (no rule) or "s0.1,l6.2":
a rule letter (see LETTER), where its colour starts in the word and how long it runs (UTF-16 units).

usage: python3 -I tools/build_tajweed.py SRC_DIR OUT_DIR   (run from the repository root)
"""
import json, os, re, sys, difflib, unicodedata

src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)

# Quran.com class → short code used by the site (css/app.css .tj-*)
CODE = {
    'ham_wasl': 's', 'laam_shamsiyah': 's', 'slnt': 's',            # not pronounced
    'madda_normal': 'm2', 'madda_permissible': 'mp', 'madda_obligatory': 'mo', 'madda_necessary': 'mn',
    'ghunnah': 'g', 'ikhafa': 'k', 'ikhafa_shafawi': 'k',
    'idgham_ghunnah': 'd', 'idgham_shafawi': 'd', 'idgham_wo_ghunnah': 'dn',
    'idgham_mutajanisayn': 'dx', 'idgham_mutaqaribayn': 'dx',
    'iqlab': 'q', 'qalaqah': 'l',
}
# characters spelled differently in the two texts, compared as one
SAME = {'ۡ': 'ْ', 'ٗ': 'ٌ', 'ٞ': 'ً', 'ٖ': 'ٍ', 'ۤ': 'ٓ',
        'ٲ': 'أ', 'ٮ': 'ى'}
DROP = {'‌', 'ـ', '۞'}   # zero-width non-joiner, tatweel, ۞


def parse(html):
    """→ list of words, each a list of (char, class or None)"""
    html = re.sub(r'<span class=end>.*?</span>', '', html)
    chars, cls = [], None
    for tok in re.split(r'(<tajweed class=[a-z_]+>|</tajweed>)', html):
        m = re.match(r'<tajweed class=([a-z_]+)>', tok)
        if m: cls = m.group(1); continue
        if tok == '</tajweed>': cls = None; continue
        chars += [(ch, cls) for ch in tok]
    words, cur = [], []
    for ch, c in chars:
        if ch.isspace():
            if cur: words.append(cur); cur = []
        elif ch not in DROP:
            cur.append((ch, c))
    if cur: words.append(cur)
    return [w for w in words if any(not unicodedata.category(ch).startswith('M') for ch, _ in w)]


def colour(word, theirs):
    """our word + their (char, class) list → segments over our word"""
    a = [SAME.get(ch, ch) for ch in word]
    b = [SAME.get(ch, ch) for ch, _ in theirs]
    got = [None] * len(word)
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            got[blk.a + k] = theirs[blk.b + k][1]
    mark = lambda ch: unicodedata.category(ch).startswith('M')
    # a mark we could not match takes the colour of the letter it sits on (not "silent": a dagger alif is read)
    for i, ch in enumerate(word):
        if got[i] is None and i and mark(ch) and CODE.get(got[i - 1]) != 's':
            got[i] = got[i - 1]
    codes = [CODE.get(c, '') if c else '' for c in got]
    # a colour on marks alone (the small alif of a madd) is drawn in its letter's colour by browsers,
    # so it would not show: colour the letter that carries it too
    i = 0
    while i < len(word):
        if codes[i] and mark(word[i]) and (i == 0 or codes[i - 1] != codes[i]):
            j = i
            while j < len(word) and codes[j] == codes[i] and mark(word[j]): j += 1
            if j == len(word) or codes[j] != codes[i] or mark(word[j]):   # the run is marks only
                b = i - 1
                while b > 0 and mark(word[b]): b -= 1
                if b >= 0 and all(not codes[k] for k in range(b, i)):
                    for k in range(b, i): codes[k] = codes[i]
            i = j
        else:
            i += 1
    if not any(codes): return 0
    segs = []
    for ch, c in zip(word, codes):
        if segs and segs[-1][1] == c: segs[-1][0] += ch
        else: segs.append([ch, c])
    return segs


# compact form for the site: the text is already in data/quran, so only say where each colour runs.
# word = 0 or "s0.1,l6.2" (rule letter, start, length in UTF-16 units of the word); verse = 0 or [word, ...]
LETTER = {'s': 's', 'm2': 'a', 'mp': 'b', 'mo': 'c', 'mn': 'n', 'g': 'g', 'k': 'k', 'd': 'd', 'dn': 'e', 'dx': 'x', 'q': 'q', 'l': 'l'}
def u16(t): return len(t.encode('utf-16-le')) // 2
def pack(verse):
    if not verse: return 0
    out = []
    for w in verse:
        if not w: out.append(0); continue
        at, runs = 0, []
        for text, code in w:
            if code: runs.append(f'{LETTER[code]}{at}.{u16(text)}')
            at += u16(text)
        out.append(','.join(runs) or 0)
    return out


skipped = 0
for c in range(1, 115):
    ours = json.load(open(f'data/quran/{c}.json', encoding='utf8'))['verses']
    theirs = json.load(open(os.path.join(src, f'{c}.json'), encoding='utf8'))['verses']
    assert len(ours) == len(theirs), c
    verses = []
    for o, t in zip(ours, theirs):
        words = o.get('words') or o['ar'].split(' ')   # the site's own word split (a few verses keep بَعۡدَ مَا together)
        tw = parse(t['text_uthmani_tajweed'])
        if len(tw) != len(words):
            # a different word split: align the whole verse as one run, then cut it back into our words
            flat_t = [x for w in tw for x in w + [(' ', None)]][:-1]
            joined = colour(' '.join(words), flat_t)
            if not joined: verses.append(0); continue
            # cut back by each word's length (a word may itself hold a space), skipping the joining spaces
            chars = [(ch, code) for text, code in joined for ch in text]
            per, at = [], 0
            for w in words:
                cur = []
                for ch, code in chars[at:at + len(w)]:
                    if cur and cur[-1][1] == code: cur[-1][0] += ch
                    else: cur.append([ch, code])
                per.append(cur); at += len(w) + 1
            per = [w if any(code for _, code in w) else 0 for w in per]
            assert len(per) == len(words), (c, o)
            verses.append(per if any(per) else 0)
            skipped += 1
            continue
        vw = [colour(w, x) for w, x in zip(words, tw)]
        verses.append(vw if any(vw) else 0)
    for v, o in zip(verses, ours):   # the text must come back exactly
        ws = o.get('words') or o['ar'].split(' ')
        if v: assert [''.join(s for s, _ in w) if w else x for w, x in zip(v, ws)] == ws
    json.dump({'v': [pack(v) for v in verses]}, open(os.path.join(out, f'{c}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('done;', skipped, 'verses aligned as a whole')
