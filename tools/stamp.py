"""Stamp a new version before each release, so browsers fetch the new files instead of old cached ones.

Gives every script, the stylesheet and the data a ?v= that is a hash of its own content (a data file: of its
folder's), so a release fetches again only what changed, and sw.js can answer the rest from the phone at once;
and writes version.json, which open tabs check to offer a reload. Run from the repo root:  python3 tools/stamp.py

The version changes only when something the site serves has changed: a hash of those files is kept in
version.json, and while it is the same the version stays. A commit of notes alone (BACKLOG.md, README.md,
tools/) then offers no reload and makes no phone fetch the app and its data again.
"""
import re, json, datetime, hashlib, pathlib, subprocess

NOT_SERVED = re.compile(r'^(tools/|\.github/|[^/]+\.md$|version\.json$|\.gitignore$|\.nojekyll$)')


def data_hashes():
    """the data/ files, a hash for each folder (data/quran, data/timings/abkar…, '' for data/ itself): their URLs
    carry their folder's, so a change fetches again only that folder's files (a reciter's timings, not the texts).
    A folder, not a file: a dozen values in index.html rather than 700"""
    files = subprocess.run(['git', 'ls-files', '--cached', '--others', '--exclude-standard', 'data'],
                           capture_output=True, text=True, check=True).stdout.split('\n')
    hs = {}
    for f in sorted(set(files)):
        p = pathlib.Path(f)
        if f and p.is_file():
            d = str(p.parent.relative_to('data')).replace('.', '') if p.parent != pathlib.Path('data') else ''
            hs.setdefault(d, hashlib.sha256()).update(f.encode() + b'\0' + hashlib.sha256(p.read_bytes()).digest())
    return {d: h.hexdigest()[:12] for d, h in sorted(hs.items())}


def file_hash(f):
    return hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest()[:12]


def code_files():
    """the code and other files the page asks for by name: js/, css/, audio/"""
    files = subprocess.run(['git', 'ls-files', '--cached', '--others', '--exclude-standard', 'js', 'css', 'audio'],
                           capture_output=True, text=True, check=True).stdout.split('\n')
    return sorted(f for f in set(files) if f and pathlib.Path(f).is_file())


def served_hash():
    """the files the site serves (tracked or new, not ignored), index.html without its version strings"""
    files = subprocess.run(['git', 'ls-files', '--cached', '--others', '--exclude-standard'],
                           capture_output=True, text=True, check=True).stdout.split('\n')
    h = hashlib.sha256()
    for f in sorted(set(files)):
        p = pathlib.Path(f)
        if not f or NOT_SERVED.match(f) or not p.is_file():
            continue
        b = p.read_bytes()
        if f == 'index.html':
            b = re.sub(rb'\?v=\w+', b'?v=', b)
            b = re.sub(rb'window\.FILE_VERSION = \{[^}]*\}', b'window.FILE_VERSION = {}', b)
            b = re.sub(rb'window\.APP_VERSION = "\d*"', b'window.APP_VERSION = ""', b)
            b = re.sub(rb'window\.DATA_VERSION = (?:"\w*"|\{[^}]*\})', b'window.DATA_VERSION = ""', b)
            b = re.sub(rb'index\.json\?v=\w+', b'index.json?v=', b)
        h.update(f.encode() + b'\0' + hashlib.sha256(b).digest())
    return h.hexdigest()[:16]


ver = pathlib.Path('version.json')
old = json.loads(ver.read_text(encoding='utf8')) if ver.exists() else {}
h = served_hash()
if old.get('h') == h and old.get('v'):
    print('version', old['v'], '(nothing served has changed)')
    raise SystemExit(0)

v = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')
idx = pathlib.Path('index.html')
s = idx.read_text(encoding='utf8')
# each script and the stylesheet by its own content; the files loaded later (js/app.js's LATER, audio/) by FILE_VERSION
s = re.sub(r'((?:href|src)="((?:css|js)/[^"?]+))(\?v=\w+)?"', lambda m: f'{m.group(1)}?v={file_hash(m.group(2))}"', s)
tagged = set(re.findall(r'(?:href|src)="((?:css|js)/[^"?]+)\?', s))
fv = {f: file_hash(f) for f in code_files() if f not in tagged}
s = re.sub(r'window\.FILE_VERSION = \{[^}]*\}', 'window.FILE_VERSION = ' + json.dumps(fv, separators=(',', ':')), s)
d = data_hashes()
s = re.sub(r'("data/quran/index\.json)(\?v=\w+)?"', rf'\g<1>?v={d["quran"]}"', s)
s = re.sub(r'window\.APP_VERSION = "\d*"', f'window.APP_VERSION = "{v}"', s)
s = re.sub(r'window\.DATA_VERSION = (?:"\w*"|\{[^}]*\})', lambda m: 'window.DATA_VERSION = ' + json.dumps(d, separators=(',', ':')), s)
idx.write_text(s, encoding='utf8')
ver.write_text(json.dumps({'v': v, 'h': h}) + '\n', encoding='utf8')
print('version', v)
