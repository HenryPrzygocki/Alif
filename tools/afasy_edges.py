"""Where Mishari al-Afasy's voice really starts and ends in each of his verse files, where Quran.com's word times
say otherwise. Their word times end some verses early (55:40 stops in the middle of tukadhdhiban, 67:17 1.9 s
before the end of nadhir) or start them late (78:32 skips hada'iqa), so a verse played alone, cut to its words,
loses a word. This measures once, in every verse file, the loud voice (within 12 dB of the file's loud level)
that runs on without a break past the last word's end or before the first word's start, and writes only the
verses that are 0.3 s or more off to tools/afasy-edges.json: {"55": {"40": [start_ms, end_ms]}}, a time
being null where Quran.com's is right. Then, for every verse, where his voice starts and ends in its file (Quran.com's
first and last word, widened by those edges) goes to data/timings/afasy-voice/N.json, [[start_ms, end_ms], ...] by verse:
the app trims a verse played alone by it, so it needs no answer from Quran.com (none on a bad connection, or offline).
Needs curl, ffmpeg and numpy.

  python3 tools/afasy_edges.py WORKDIR [CHAPTER...]     (WORKDIR keeps the downloaded word times)
  python3 tools/afasy_edges.py --voice WORKDIR          (only the voice files, from the word times and edges kept)
"""
import json, os, subprocess, sys, concurrent.futures as cf
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tools', 'afasy-edges.json')
VOICE = os.path.join(ROOT, 'data', 'timings', 'afasy-voice')
FR = 50      # ms per frame
LOUD = -12   # dB below the file's 95th-percentile level (softer runs on into the low edge of the next verse)
GAP = 3      # frames below LOUD that end the voice (150 ms)
MIN = 300    # ms off before a verse is written

def levels(url):
    mp3 = subprocess.run(['curl', '-s', '-f', '-m', '60', url], capture_output=True).stdout
    if len(mp3) < 1000: return None
    pcm = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', 'pipe:0', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'],
                         input=mp3, capture_output=True).stdout
    x = np.frombuffer(pcm, dtype=np.int16).astype(float) / 32768
    fr = 16 * FR; n = len(x) // fr
    if n < 4: return None
    l = 20 * np.log10(np.sqrt((x[:n * fr].reshape(n, fr) ** 2).mean(1)) + 1e-9)
    return l - np.percentile(l, 95)

def edges(l, first, last):
    """the loud run that goes on past the last word's end (forwards) and before the first word's start (backwards)"""
    def run(i, step):
        quiet, j, edge = 0, i, i
        while 0 <= j < len(l):
            if l[j] > LOUD: quiet, edge = 0, j
            else:
                quiet += 1
                if quiet >= GAP: break
            j += step
        return edge
    e = last // FR
    end = (run(e, 1) + 1) * FR if 0 <= e < len(l) and l[e] > LOUD else last
    s = first // FR - 1
    start = run(s, -1) * FR if 0 <= s < len(l) and l[s] > LOUD else first
    return start, end

def verse(f):
    seg = f.get('segments') or []
    seg = [x for x in seg if len(x) >= 4]
    if not seg: return None
    first, last = min(x[2] for x in seg), max(x[3] for x in seg)
    if not last > first: return None
    l = levels('https://verses.quran.com/' + f['url'])
    if l is None: return f['verse_key'], 'fail'
    if first >= len(l) * FR:   # word times past the end of the file (37:152): from where the voice starts
        loud = np.where(l > LOUD)[0]
        return (f['verse_key'], [int(loud[0]) * FR, None]) if len(loud) else None
    start, end = edges(l, first, last)
    s = start if first - start >= MIN else None
    e = end if end - last >= MIN else None
    return (f['verse_key'], [s, e]) if s is not None or e is not None else None

def voice(work):
    edges = json.load(open(OUT)); os.makedirs(VOICE, exist_ok=True)
    for n in range(1, 115):
        files = json.load(open(os.path.join(work, f'seg{n}.json')))['audio_files']
        out = {}
        for f in files:
            v = int(f['verse_key'].split(':')[1]); seg = [x for x in (f.get('segments') or []) if len(x) >= 4]
            if not seg: continue
            first, last = min(x[2] for x in seg), max(x[3] for x in seg)
            e = edges.get(str(n), {}).get(str(v))
            if e and e[0] is not None: first = min(first, e[0])
            if e and e[1] is not None: last = max(last, e[1])
            out[v] = [first, last]
        rows = [out.get(v) for v in range(1, max(out) + 1)] if out else []
        json.dump(rows, open(os.path.join(VOICE, f'{n}.json'), 'w'), separators=(',', ':'))

def main():
    if sys.argv[1] == '--voice': return voice(sys.argv[2])
    work = sys.argv[1]; chs = [int(c) for c in sys.argv[2:]] or range(1, 115)
    data = json.load(open(OUT)) if os.path.exists(OUT) else {}
    fails = []
    for n in chs:
        p = os.path.join(work, f'seg{n}.json')
        if not os.path.exists(p):
            subprocess.run(['curl', '-s', '-f', '-m', '30', '-o', p,
                            f'https://api.quran.com/api/v4/recitations/7/by_chapter/{n}?per_page=300&fields=segments'])
        files = json.load(open(p))['audio_files']
        with cf.ThreadPoolExecutor(16) as ex: got = [r for r in ex.map(verse, files) if r]
        data.pop(str(n), None)
        for k, r in got:
            if r == 'fail': fails.append(k); continue
            data.setdefault(str(n), {})[k.split(':')[1]] = r
        print(n, len(files), 'verses,', sum(1 for _, r in got if r != 'fail'), 'off', flush=True)
        data = {c: data[c] for c in sorted(data, key=int)}
        json.dump(data, open(OUT, 'w'), separators=(',', ':'))
    if fails: print('could not read:', ' '.join(fails))
    voice(work)

if __name__ == '__main__':
    main()
