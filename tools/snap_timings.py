"""Make mp3quran's verse timings land in the pauses of the recording.

mp3quran's timings for some reciters are a few tenths of a second off: a verse cut from the
whole-surah file then starts after its first sound, or ends inside the next verse. Fine when
the surah plays straight through; not when one verse is repeated for you to copy.

For every boundary between two verses, this looks at the loudness of the recording within
WINDOW seconds of mp3quran's time and moves the cut into the quietest stretch there (the breath
between verses). The audio is streamed through ffmpeg and never stored.

Output: OUT_DIR/<reciter id>/<surah>.json = {"i": [start, end] or null, "v": [[start, end], ...]}
in seconds, verse 1 first; "i" is the opening (isti'adha / basmala) before verse 1, if any.

usage: python3 -I tools/snap_timings.py RECITER_ID MP3QURAN_READ_ID FOLDER OUT_DIR [first last]
  e.g. python3 -I tools/snap_timings.py dukhain 273 haitham-dukhain/r1 data/timings
Needs ffmpeg, curl and numpy.
"""
import json, os, subprocess, sys
import numpy as np

rid, read, folder, out = sys.argv[1:5]
first, last = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (1, 114)
RATE, HOP = 8000, 0.02          # 20 ms frames
WINDOW = 0.9                    # look this far either side of mp3quran's time
os.makedirs(os.path.join(out, rid), exist_ok=True)


def curl_json(url):
    for _ in range(3):
        r = subprocess.run(['curl', '-sf', '--max-time', '60', url], capture_output=True)
        if r.returncode == 0 and r.stdout: return json.loads(r.stdout)
    return None


def loudness(url):
    """dB per 20 ms frame, smoothed over 100 ms"""
    for _ in range(3):
        r = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', url, '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'],
                           capture_output=True)
        if r.returncode == 0 and len(r.stdout) > RATE: break
    else:
        return None
    x = np.frombuffer(r.stdout, dtype='<i2').astype(np.float32)
    hop = int(RATE * HOP)
    n = len(x) // hop
    rms = np.sqrt(np.mean(x[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-9)
    db = 20 * np.log10(rms / 32768 + 1e-9)
    return np.convolve(db, np.ones(5) / 5, mode='same')


def snap(db, t):
    """→ (end of the sound before, start of the sound after) around time t, or (t, t)"""
    i0, i1 = max(0, int((t - WINDOW) / HOP)), min(len(db), int((t + WINDOW) / HOP) + 1)
    if i1 - i0 < 5: return t, t
    w = db[i0:i1]
    k = int(np.argmin(w))
    floor, peak = w[k], np.percentile(w, 90)
    if peak - floor < 10: return t, t          # no clear pause here: keep mp3quran's time
    quiet = floor + (peak - floor) * 0.25
    a = k
    while a > 0 and w[a - 1] < quiet: a -= 1
    b = k
    while b < len(w) - 1 and w[b + 1] < quiet: b += 1
    s, e = (i0 + a) * HOP, (i0 + b + 1) * HOP
    pad = min(0.08, (e - s) / 4)                 # keep a breath of the tail and lead-in
    return round(s + pad, 3), round(e - pad, 3)


for n in range(first, last + 1):
    path = os.path.join(out, rid, f'{n}.json')
    if os.path.exists(path): continue
    rows = curl_json(f'https://www.mp3quran.net/api/v3/ayat_timing?surah={n}&read={read}')
    db = loudness(f'https://cdn.mp3quran.net/audio/{folder}/{n:03d}.mp3')
    if not rows or db is None:
        print('skip', n, flush=True); continue
    dur = len(db) * HOP
    intro, v = None, {}
    for x in rows:
        a, st, en = int(x['ayah']), x['start_time'] / 1000, x['end_time'] / 1000
        if en <= st: continue
        if a == 0: intro = [st, en]
        else: v[a] = [st, min(en, dur)]
    count = max(v) if v else 0
    if not count or any(k not in v for k in range(1, count + 1)):
        print('gaps in timings', n, flush=True); continue
    # each boundary: between the opening and verse 1, and between verse k and k+1
    if intro or v[1][0] > 1.0:
        e, s = snap(db, v[1][0])
        if intro: intro[1] = min(intro[1], e) if e < v[1][0] + WINDOW else intro[1]
        v[1][0] = s
    for k in range(1, count):
        e, s = snap(db, v[k + 1][0])
        v[k][1], v[k + 1][0] = e, s
    # the last verse: on to the end of the sound (not the end of the file's silence)
    tail = np.where(db[int(v[count][0] / HOP):] > db.max() - 45)[0]
    if len(tail): v[count][1] = round(min(dur, v[count][0] + (tail[-1] + 1) * HOP + 0.15), 3)
    json.dump({'i': [round(intro[0], 3), round(intro[1], 3)] if intro else None, 'v': [[round(a, 3), round(b, 3)] for a, b in (v[k] for k in range(1, count + 1))]},
              open(path, 'w'), separators=(',', ':'))
    print('ok', n, count, flush=True)
