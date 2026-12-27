"""Opt-in binding change for the gevent version of openai-edge-tts. Restart it separately."""
from pathlib import Path
import argparse, os, tempfile
parser = argparse.ArgumentParser()
parser.add_argument('server', type=Path, help='path to openai-edge-tts/app/server.py')
parser.add_argument('--apply', action='store_true')
args = parser.parse_args()
p = args.server
if p.is_symlink() or p.name != 'server.py' or p.parent.name != 'app':
    raise SystemExit('Expected a regular app/server.py')
raw = p.read_bytes()
old = b"WSGIServer(('0.0.0.0', PORT), app)"
new = old.replace(b'0.0.0.0', b'127.0.0.1')
if raw.count(new) == 1 and old not in raw:
    raise SystemExit(0)
if raw.count(old) != 1 or new in raw or b'from gevent.pywsgi import WSGIServer' not in raw:
    raise SystemExit('Unknown server version')
if not args.apply:
    print('Would bind Edge TTS to 127.0.0.1 only. Use --apply to back up and modify.')
else:
    with p.with_suffix('.py.before-loopback').open('xb') as backup:
        backup.write(raw)
    new_raw = raw.replace(old, new)
    compile(new_raw, str(p), 'exec')
    with tempfile.NamedTemporaryFile(dir=p.parent, delete=False) as tmp:
        tmp.write(new_raw)
    try:
        if p.read_bytes() != raw or p.with_suffix('.py.before-loopback').read_bytes() != raw:
            raise SystemExit('Backup mismatch or concurrent edit')
        os.replace(tmp.name, p)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
