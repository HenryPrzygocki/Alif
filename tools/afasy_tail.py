#!/usr/bin/env python3
"""The quiet at the end of each of ʿAfāsī's whole-surah recordings (Quran.com's, which the player loops and keeps).

The breath before a surah on repeat starts again is waited once the recording ends; his files run on 0.5 to 2.3 s of
fade and silence after his last word, so the silence heard was that much longer than the breath. This measures that
quiet once (only the last 300 KB of each file is fetched) and writes data/timings/afasy-tail.json, {surah: ms}, which
the player takes off the breath. The audio itself is not cut.

  python3 tools/afasy_tail.py WORKDIR     (WORKDIR keeps the downloaded ends)
"""
import json, math, os, struct, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'timings', 'afasy-tail.json')
URL = 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/{n}.mp3'
LOUD_DB = -40.0    # louder than this, in 50 ms steps, is his voice (the fade after it falls past -45 within 0.4 s)

def quiet_ms(path):
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    n = len(pcm) // 2
    a = struct.unpack('<%dh' % n, pcm[:n * 2])
    step = 400
    last = None
    for i in range(0, n - step + 1, step):
        c = a[i:i + step]
        r = math.sqrt(sum(x * x for x in c) / step)
        if 20 * math.log10(r / 32768 + 1e-9) > LOUD_DB:
            last = i + step
    if last is None:
        return None
    return round((n - last) / 8)

def main():
    work = sys.argv[1]
    os.makedirs(work, exist_ok=True)
    out = {}
    for n in range(1, 115):
        f = os.path.join(work, '%d.mp3' % n)
        if not os.path.exists(f) or os.path.getsize(f) < 1000:
            subprocess.run(['curl', '-sf', '-r', '-300000', '-o', f, URL.format(n=n)], check=True)
        q = quiet_ms(f)
        if q is not None:
            out[str(n)] = q
        print(n, q, flush=True)
    with open(OUT, 'w') as fh:
        json.dump(out, fh, separators=(',', ':'))
    print('wrote', OUT, len(out), 'surahs')

if __name__ == '__main__':
    main()
