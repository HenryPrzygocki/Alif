#!/usr/bin/env python3
"""Look-alike verses (mutashabihat): verses in other surahs that share a run of 5 or more words.
Writes data/similar.json: { "18:2": ["17:9"], ... }  Run: python3 tools/build_similar.py"""
import json, os, re
from collections import defaultdict
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = 5
def bare(w):
    w = re.sub(r'[^ء-غف-يٱ]', '', w)
    return w.replace('ٱ', 'ا').replace('آ', 'ا').replace('أ', 'ا').replace('إ', 'ا').replace('ى', 'ي')
grams = defaultdict(set)
for n in range(1, 115):
    doc = json.load(open(os.path.join(ROOT, 'data/quran', f'{n}.json'), encoding='utf-8'))
    for i, v in enumerate(doc['verses']):
        ws = [b for b in (bare(w) for w in v['ar'].split()) if b]
        for j in range(len(ws) - N + 1):
            grams[' '.join(ws[j:j + N])].add((n, i + 1))
pairs = defaultdict(set)
for g, vs in grams.items():
    if len(vs) > 6: continue          # a stock phrase found everywhere says little about one verse
    for a in vs:
        for b in vs:
            if a[0] != b[0]: pairs[a].add(b)
out = {f'{a[0]}:{a[1]}': [f'{b[0]}:{b[1]}' for b in sorted(bs)][:3] for a, bs in sorted(pairs.items())}
json.dump(out, open(os.path.join(ROOT, 'data/similar.json'), 'w', encoding='utf-8'), separators=(',', ':'))
print(len(out), 'verses with a look-alike in another surah')
