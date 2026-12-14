"""Add Madani mushaf page numbers to data/quran/N.json, as "pages": [[first verse, page], ...]
(the standard 604-page Madinah mushaf, from Quran.com's API). Run after build_quran.py.

usage: python3 tools/add_pages.py [CACHE_DIR]   (downloads with curl into CACHE_DIR, default /tmp/alif-pages)
"""
import json, os, subprocess, sys

cache = sys.argv[1] if len(sys.argv) > 1 else '/tmp/alif-pages'
os.makedirs(cache, exist_ok=True)
here = os.path.join(os.path.dirname(__file__), '..', 'data', 'quran')
seen = set()
for n in range(1, 115):
    raw = os.path.join(cache, f'{n}.json')
    if not os.path.exists(raw) or not os.path.getsize(raw):
        url = f'https://api.qurancdn.com/api/qdc/verses/by_chapter/{n}?fields=page_number&per_page=300&words=false'
        subprocess.run(['curl', '-sf', url, '-o', raw], check=True)
    verses = json.load(open(raw))['verses']
    starts, last = [], None
    for i, v in enumerate(verses, 1):
        assert v['verse_number'] == i, (n, i)
        if v['page_number'] != last:
            starts.append([i, v['page_number']]); last = v['page_number']
        seen.add(last)
    path = os.path.join(here, f'{n}.json')
    d = json.load(open(path, encoding='utf-8'))
    assert len(d['verses']) == len(verses), n
    out = {}
    for k, val in d.items():   # keep the key order, with pages after place
        if k == 'pages': continue
        out[k] = val
        if k == 'place': out['pages'] = starts
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
assert seen == set(range(1, 605)), 'expected pages 1-604'
# the index gets each surah's first and last page, so "page 50" finds its surah without loading all 114
ipath = os.path.join(here, 'index.json')
index = json.load(open(ipath, encoding='utf-8'))
for m in index:
    p = json.load(open(os.path.join(here, f"{m['n']}.json"), encoding='utf-8'))['pages']
    m['p'] = [p[0][1], p[-1][1]]
with open(ipath, 'w', encoding='utf-8') as f:
    json.dump(index, f, ensure_ascii=False, separators=(',', ':'))
print('pages added to 114 surahs')
