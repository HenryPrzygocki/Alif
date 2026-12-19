#!/usr/bin/env python3
"""Do Quran.com's verse times for ʿAfāsī's whole-surah recordings fall in his pauses?

A verse cut from the recording at a time that is off starts inside the verse before or stops before its last word.
For each surah given, this fetches the recording and Quran.com's verse times, finds his pauses (runs of 160 ms or more
quieter than the recording's 12th-percentile loudness + 6 dB) and counts the verse ends more than 0.25 s from any pause.
Surahs with such cuts go in js/quran.js, afasy's qdcOff: there his verse files play instead (review 99).

  python3 -I tools/afasy_cuts.py WORKDIR 78 82 ...     (WORKDIR keeps the downloads)

Scanned on 2026-12-19, all 114: off are 37 (90 of 181, worst 2.3 s), 60 (60:12, 0.4 s into the next verse's first word),
78 (24 of 39, worst 2.7 s) and 82 (8 of 18; its times end 18 s before the recording does). 2:50 is flagged but right: he
joins it to 2:51 with no pause, and the cut is on the dip between the words. Look at a flagged cut's loudness before
listing a surah; a long surah with many pauses inside words could also hide an off cut.
Needs ffmpeg, curl and numpy.
"""
import json, os, subprocess, sys
import numpy as np

SR, F = 8000, 160   # 20 ms frames
work = sys.argv[1]
os.makedirs(work, exist_ok=True)
for n in sys.argv[2:]:
    mp3, tj = os.path.join(work, f'{n}.mp3'), os.path.join(work, f'{n}.json')
    if not os.path.exists(tj):
        subprocess.run(['curl', '-sf', '-o', tj, f'https://api.qurancdn.com/api/qdc/audio/reciters/7/audio_files?chapter={n}&segments=true'], check=True)
    f = json.load(open(tj))['audio_files'][0]
    if not os.path.exists(mp3):
        subprocess.run(['curl', '-sf', '-o', mp3, f['audio_url']], check=True)
    b = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', mp3, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    x = np.frombuffer(b, dtype=np.int16).astype(np.float32) / 32768
    x = x[:len(x) // F * F]
    d = 20 * np.log10(np.sqrt((x.reshape(-1, F) ** 2).mean(1)) + 1e-9)
    q = d < np.percentile(d, 12) + 6
    runs, i = [], 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]: j += 1
            if j - i >= 8: runs.append((i * 0.02, j * 0.02))
            i = j
        else: i += 1
    offs = []
    for v in f['verse_timings'][:-1]:
        e = v['timestamp_to'] / 1000
        offs.append((min((0 if a <= e <= b else min(abs(e - a), abs(e - b))) for a, b in runs) if runs else 99, v['verse_key']))
    bad = [o for o in offs if o[0] > 0.25]
    worst = max(offs) if offs else (0, '')
    print(f'{n:>3}: {len(bad):3d} of {len(offs):3d} verse ends more than 0.25 s from a pause; worst {worst[0]:.2f} s at {worst[1]}; '
          f'times end at {f["verse_timings"][-1]["timestamp_to"] / 1000:.1f} s, the recording at {len(x) / SR:.1f} s', flush=True)
